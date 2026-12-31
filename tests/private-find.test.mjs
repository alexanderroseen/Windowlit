// With guests, a child or a babysitter in the home, search, links and the key F tell nothing about people, locks or cameras. Fire and water are always told.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/");
const elements = {}; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.screen ??= { width: 1280, height: 800 };
globalThis.document ??= { hidden: false, addEventListener() {}, createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
const W = "../custom_components/windowlit/www/windowlit/", { candidates, search, ga, FindField, default: feature } = await import(W + "fn/find.js"), { hushed, secret, hidden, hushText } = await import(W + "fn/private-find.js");
const { nearestTarget } = await import(W + "fn/walk-map.js"), walk = (await import(W + "fn/walk.js")).default; await import(W + "windowlit-card.js"); const Card = elements["windowlit-card"].prototype;

const PRIVATE = ["person.ada", "lock.front", "camera.hall", "binary_sensor.front_lock", "sensor.camera_temperature", "cover.garage", "alarm_control_panel.home"], OPEN = ["binary_sensor.smoke", "binary_sensor.leak", "light.hall", "cover.blind", "climate.hall"];
const S = (state, friendly_name, more = {}) => ({ state, attributes: { friendly_name, ...more }, last_changed: "2026-12-30T10:00:00Z" });
function home() {
  return { language: "en", config: {}, devices: {}, entities: { "camera.hall": { device_id: "cam" }, "sensor.camera_temperature": { device_id: "cam" } }, user: { id: "u1", is_admin: true }, states: {
    "person.ada": S("home", "Ada Secret", { user_id: "u1" }), "lock.front": S("locked", "Bolt Secret"), "camera.hall": S("idle", "Eye Secret"), "binary_sensor.front_lock": S("off", "Latch Secret", { device_class: "lock" }), "sensor.camera_temperature": S("30", "Eye Secret temperature", { device_class: "temperature" }),
    "cover.garage": S("closed", "Gate Secret", { device_class: "garage" }), "alarm_control_panel.home": S("armed_home", "Panel Secret"),
    "binary_sensor.smoke": S("off", "Smoke warner", { device_class: "smoke" }), "binary_sensor.leak": S("off", "Leak warner", { device_class: "moisture" }), "light.hall": S("on", "Ceiling light"), "cover.blind": S("open", "Blind", { device_class: "blind" }), "climate.hall": S("heat", "Radiator"),
    "input_boolean.guest_mode": S("off", "Guest mode"), "input_boolean.babysitter": S("off", "Babysitter") } };
}
// The six roles of the privacy table, and those between them.
const ROLES = { user: "", admin: "", guest: "guest", child: "screen", sitter: "screen", wall: "", "wall with guests": "guest", "babysitter mode of the home": "sitter" };
function card(role) {
  const h = home(), said = [], k = Object.create(Card), on = (e) => { h.states[e] = { ...h.states[e], state: "on" }; }; if (/guest/.test(role)) on("input_boolean.guest_mode"); if (/babysitter/.test(role)) on("input_boolean.babysitter");
  h.user.is_admin = role !== "user"; const limited = { child: "barn", sitter: "barnvakt" }[role], sees = { child: ["light"], sitter: ["light", "media_player", "fan"] }[role], box = new Map([["fm_cam", 1], ["fm_chair", 1]]), at = { x: 1, y: 1, z: 1 };
  Object.assign(k, { _hass: h, _hassLive: h, _config: /wall/.test(role) ? { panel: "wall" } : {}, _fn: { fullTo: 0, profile() { return this.fullTo > Date.now() ? "alla" : limited || "alla"; }, only: () => false, isAllowed: (e) => !sees || sees.includes(e.split(".")[0]), activeOnes: new Map() }, _scen: {}, _data: { roomGroups: [{ id: "g", nameLabel: "Hall" }], object: [], furnishings: {} }, _meshPerName: {},
    _fmStorage: { fm_cam: { type: "bulletCamera", x: 1, z: 1 }, fm_chair: { type: "armchair", x: 1, z: 1 } }, _objBox: () => box, _isItems: (n) => box.has(n), _plotItem: () => null, _itemsName: (n) => ({ fm_cam: "Drawn Secret camera", fm_chair: "Armchair" })[n], _entAnchor: () => Object.fromEntries(Object.keys(h.states).map((e) => [e, at])), _error(a, e) { throw e; },
    _message: (t) => { if (t) said.push(t); }, _entPoint: () => ({ ...at, clone: () => at }), _roomAt: () => null, _flyTo: () => said.push("flew"), _flyToEnt: (id) => said.push("flew " + id), _chooseGroup: (id) => said.push("room " + id), _highlightLampItem() {}, _drawNow() {}, _highlight() {}, _entWithT: 0, said });
  return k;
}
const link = async (k, id) => { k.said.length = 0; k._flyLink = null; globalThis.location = window.location = new URL("http://localhost/house?flyg=" + encodeURIComponent(id)); k._flyFromLink(); await import(W + "fn/private-find.js"); await new Promise((r) => setTimeout(r, 0)); clearTimeout(k._entWithT); return k.said.join("|"); };

for (const [role, why] of Object.entries(ROLES)) test(`${role}: search, a link and the key F`, async () => {
  const k = card(role); assert.equal(hushed(k), why); const list = candidates(k), ids = list.map((x) => x.id), all = JSON.stringify(list);
  if (why) { assert.doesNotMatch(all, /Secret/); assert.equal(search(k, "secret", 20).length, 0); } else for (const e of ["person.ada", "lock.front", "camera.hall", "fm_cam"]) assert.ok(ids.includes(e), e);
  for (const e of ["binary_sensor.smoke", "binary_sensor.leak", "light.hall", "climate.hall", "fm_chair", "g"]) assert.ok(ids.includes(e), role + " finds " + e);
  for (const e of PRIVATE) {
    assert.equal(secret(k, e), !!why, e); const said = await link(k, e); assert.equal(said, why ? hushText() : "flew " + e);
    if (!k.profileAllows(e)) continue; const near = nearestTarget([{ distance: 1, entity: e }, { distance: 2, entity: "light.hall" }], 4, (id) => !secret(k, id)); assert.equal(near, why ? "light.hall" : e);
  }
  for (const e of OPEN) { assert.equal(secret(k, e), false, e); assert.equal(await link(k, e), "flew " + e); }
});
test("what was found before the guests came is not told, and the open list is drawn again", () => {
  const k = card("admin"), x = search(k, "secret", 20); assert.ok(x.length >= 6); k._hass.states["input_boolean.guest_mode"] = S("on", "Guest mode");
  for (const y of x) assert.equal(ga(k, y), hushText(), y.id); assert.deepEqual(k.said, []);
  let drawn = 0; const f = Object.assign(Object.create(FindField.prototype), { k, why: "", draw() { drawn++; this.why = hushed(k); } }); k._searchPanel = { open: true, field: f }; const m = Object.assign(Object.create(feature), { k });
  m.update(); m.update(); assert.equal(drawn, 1); k._hass.states["input_boolean.guest_mode"] = S("off", "Guest mode"); m.update(); assert.equal(drawn, 2); assert.equal(search(k, "ada").length, 1);
});
test("the key F says nothing about a lock that was in view", () => {
  const k = card("guest"), said = [], w = Object.assign(Object.create(walk), { k, said: (t) => said.push(t) }); w.toggle("lock.front"); assert.deepEqual(said, [hushText()]);
});
test("an alarm that has gone off is for everybody, an adult can ask for everything, and a restart shows nothing", async () => {
  const k = card("guest"); k._hass.states["alarm_control_panel.home"] = S("triggered", "Panel"); assert.equal(secret(k, "alarm_control_panel.home"), false); assert.equal(await link(k, "alarm_control_panel.home"), "flew alarm_control_panel.home");
  k._hass.states["input_boolean.guest_mode"] = S("unavailable", "Guest mode"); assert.equal(hushed(k), "guest"); assert.equal(secret(k, "lock.gone_from_ha"), true);
  for (const role of ["guest", "child", "sitter"]) { const q = card(role); q._fn.fullTo = Date.now() + 6e4; assert.equal(hushed(q), ""); assert.equal(secret(q, "person.ada"), false); }
});
test("a drawn camera is a camera, a chair is a chair", () => { const k = card("guest"); assert.deepEqual([hidden(k, "fm_cam"), hidden(k, "fm_chair"), hidden(card("user"), "fm_cam")], [true, false, false]); });
