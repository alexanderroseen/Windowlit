import test from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
const elements = {};
Object.assign(globalThis, {
  self: globalThis, window: globalThis, location: new URL("http://localhost/"),
  HTMLElement: class {}, customElements: { get: n => elements[n], define(n, c) { elements[n] = c; } },
  localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
  matchMedia: () => ({ matches: false, addEventListener() {} })
});
const get = name => import("../custom_components/windowlit/www/windowlit/fn/" + name + ".js");
const { default: ok, STANDARD } = await get("all-ok"), { story } = await get("summary");
const { statusProblem } = await get("quick-model"), { homeStatus } = await get("home-status");
const { sentence, homeNow } = await get("dashboard-state"), { IdleCard } = await get("idle-card");
const { workState, workText } = await get("item-state"), { cardFor } = await get("thing-card");
await get("dashboard-card");
const desk = elements["windowlit-dashboard-card"].prototype;
const setHome = Object.getOwnPropertyDescriptor(desk, "hass").set;
const washer = "sensor.cycle";
function home() {
  const states = {}, entities = {};
  const add = (id, state, attributes = {}) => {
    states[id] = { entity_id: id, state, attributes, last_changed: new Date(Date.now() - 3600000).toISOString() };
    entities[id] = { area_id: "room" };
  };
  add("lock.front", "locked"); add("binary_sensor.door", "off", { device_class: "door" });
  add(washer, "finished"); add("weather.home", "cloudy", { temperature: 9 }); add("sun.sun", "below_horizon");
  return { language: "en", states, entities, devices: {}, areas: { room: { name: "Room" } },
    user: { id: "one", is_admin: true }, config: { state: "RUNNING", components: ["recorder", "energy", "weather", "sun"], unit_system: { temperature: "°C" } },
    connection: { connected: true }, connected: true };
}
const clean = x => x.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
function screen() {
  const check = { innerHTML: "", querySelector: () => null, contains: () => false };
  const k = { _withoutMotion: () => true, isAdmin: () => !!k._hass.user.is_admin, getAttribute: () => null, _config: { idle_night: false },
    _data: { planItems: { one: { type: "washer", ent: washer, nameLabel: "Laundry" } }, entityList: { garageDoor: {} }, roomGroups: [], room: [], surroundings: {} },
    _entRoom: () => null, _roomGroup: {}, _themeForce: null, _scen: {}, _doorType: {},
    shadowRoot: { activeElement: null, querySelector: () => null }, _readOut: async () => null };
  const o = Object.assign(Object.create(ok), { k, g: { ...STANDARD, hiddenOnesTo: {} }, indoor: check, statusEl: {},
    rad: { classList: { toggle() {} }, querySelector: () => null, querySelectorAll: () => [] } });
  const rows = {}, idle = Object.assign(new IdleCard(k), { symb() {},
    el: { classList: { toggle() {} }, querySelector: s => s === ".vilo-info" ? { querySelector: n => n === ".vrader" ? rows : null } : null },
    i: { camera: () => [], day: () => "", rows: () => [], rad() {}, aside() {} } });
  const dashboard = { _h: home(), _code: "en", _t: 1, _hiding: () => "", redraw() {}, say() {} };
  return h => {
    k._hass = h;
    o.update(h, true);
    idle.update();
    setHome.call(dashboard, h);
    const s = story({ h, give: o.give, poster: o.poster });
    const data = dashboard._h, now = homeNow(data, { locks: ["lock.front"], openings: ["binary_sensor.door"] });
    const item = cardFor(k, washer);
    return [clean(s.sentence), workState("washer", h.states[washer], undefined, h).sign || "—",
      item?.state || workText(h, "washer", h.states[washer]), sentence(data, now, dashboard.lost).title,
      statusProblem(h) || homeStatus(h, { read: ["lock.front"], openings: ["binary_sensor.door"] })[1].text,
      clean(rows.innerHTML || "") || "—", clean(check.innerHTML)];
  };
}
const faults = {
  "offline 5s": h => { h.connected = false; },
  "socket 2m": h => { h.connection.connected = false; },
  "socket 3h": h => { h.connection.connected = false; h.states["lock.front"].state = "unlocked"; },
  empty: h => { h.states = {}; h.config.state = "STARTING"; },
  unknown: h => { for (const s of Object.values(h.states)) s.state = "unknown"; },
  partial: h => { delete h.states["lock.front"]; h.config.state = "STARTING"; },
  removed: h => { delete h.states["binary_sensor.door"]; delete h.entities["binary_sensor.door"]; delete h.areas.room; },
  renamed: h => { h.states["lock.new"] = { ...h.states["lock.front"], entity_id: "lock.new" }; delete h.states["lock.front"]; h.areas.room.name = "Study"; },
  slow: h => { h.callWS = () => new Promise(resolve => setTimeout(() => resolve({}), 3000)); },
  error: h => { h.callWS = async () => { throw Error("offline"); }; },
  never: h => { h.callWS = () => new Promise(() => {}); },
  late: h => { let n = 0; h.callWS = () => new Promise(resolve => { const i = ++n; setTimeout(() => resolve(i), i === 1 ? 5000 : 1); }); },
  ...Object.fromEntries(["recorder", "energy", "weather", "sun", "sun.sun"].map(key => [key, h => {
    h.config.components = h.config.components.filter(x => x !== key);
    if (key === "weather") delete h.states["weather.home"];
    if (key.startsWith("sun")) delete h.states["sun.sun"];
  }])),
  member: h => { h.user.is_admin = false; }
};
test("every disruption is followed by a fresh state on the same screen", async t => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: Date.UTC(2026, 8, 1, 10) });
  const matrix = [], errors = [];
  for (const [name, change] of Object.entries(faults)) {
    const see = screen(), h = home();
    see(home());
    change(h);
    const during = see(h);
    if (h.callWS) {
      const pair = [h.callWS(), h.callWS()].map(p => p.catch(() => null));
      t.mock.timers.tick(5001);
      if (name !== "never") await Promise.all(pair);
    }
    t.mock.timers.tick(name.endsWith("3h") ? 10800000 : name.endsWith("2m") ? 120000 : 5000);
    const after = see(home());
    assert.deepEqual(after, screen()(home()), name);
    matrix.push([name, ...during, "OK"]);
    if (/^(offline|socket)/.test(name)) {
      for (const i of [0, 2, 3, 4, 5, 6]) if (!/connection/i.test(during[i])) errors.push([name, i, during[i]]);
      if (during[1] !== "—") errors.push([name, "sign"]);
    }
  }
  if (process.env.WINDOWLIT_MATRIX) writeFileSync(process.env.WINDOWLIT_MATRIX, matrix.map(row => row.join("\t")).join("\n"));
  assert.deepEqual(errors, []);
});

test("Check drops stale details and notices a renamed lock during a partial restart", () => {
  const see = screen(), h = home(); see(home()); faults.renamed(h);
  assert.doesNotMatch(see(h)[6], /Everything looks good/);
  const lost = home(); faults["socket 3h"](lost);
  assert.doesNotMatch(see(lost)[6], /Details|Limits|Show all|unlocked/);
});
