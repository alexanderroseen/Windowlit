/* What makes an open window matter right now: rain, or the heating in the same room (SEN-REGN, SEN-VARME), and the sentence made of parts (SEN-MENING). */
import test from "node:test";
import assert from "node:assert/strict";
globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const fn = "../custom_components/windowlit/www/windowlit/fn/";
const { openNews, rainsNow, heats } = await import(fn + "house-news.js"), { story } = await import(fn + "summary.js"), { homeStatus } = await import(fn + "home-status.js"), { homeNow, Few } = await import(fn + "dashboard-state.js"), { stripHtml } = await import(fn + "quick-warnings.js");
const now = Date.parse("2027-01-02T12:00:00Z"), ago = (min) => new Date(now - min * 60000).toISOString();
const s = (state, attributes = {}, min = 30) => ({ state, attributes, last_changed: ago(min), last_updated: ago(min) });
const home = (more = {}, areas = {}) => ({ language: "en", locale: { language: "en" }, connected: true, config: { state: "RUNNING", unit_system: { temperature: "°C" } }, devices: {},
  entities: Object.fromEntries(Object.entries({ "binary_sensor.win": "kid", "binary_sensor.door": "hall", "climate.kid": "kid", ...areas }).map(([e, area_id]) => [e, { area_id }])),
  states: { "weather.home": s("rainy", { temperature: 4, temperature_unit: "°C" }), "binary_sensor.win": s("on", { device_class: "window", friendly_name: "Kid window" }), "binary_sensor.door": s("off", { device_class: "door", friendly_name: "Back door" }),
    "climate.kid": s("heat", { hvac_action: "heating", current_temperature: 20, temperature: 21, friendly_name: "Kid radiator" }), ...more } });
const news = (h, open = ["binary_sensor.win"]) => Object.fromEntries(openNews(h, open, { now }));
const dry = { "weather.home": s("cloudy", { temperature: 4, temperature_unit: "°C" }) };

test("rain is about windows, and a rain sensor of the home's own knows best", () => {
  const h = home({ "binary_sensor.door": s("on", { device_class: "door", friendly_name: "Back door" }) });
  assert.deepEqual(news(h, ["binary_sensor.win", "binary_sensor.door"]), { "binary_sensor.win": "rain" });
  assert.equal(rainsNow(home({ "binary_sensor.r": s("off", { device_class: "precipitation" }) }), "weather.home"), false);
  assert.equal(rainsNow(home({ ...dry, "binary_sensor.r": s("on", { device_class: "precipitation" }) }), "weather.home"), true);
  assert.equal(rainsNow(home({ "binary_sensor.r": s("unavailable", { device_class: "precipitation" }) }), "weather.home"), true);
  assert.equal(rainsNow(home({ "weather.home": s("snowy") }), "weather.home"), false);
});
test("heat goes out of a room that is being heated, after two minutes, and not when it is warmer outside", () => {
  assert.deepEqual(news(home(dry)), { "binary_sensor.win": "heat" });
  assert.deepEqual(news(home({ ...dry, "binary_sensor.win": s("on", { device_class: "window" }, 1) })), {});
  assert.deepEqual(news(home({ "weather.home": s("sunny", { temperature: 25, temperature_unit: "°C" }) })), {});
  assert.deepEqual(news(home({ "weather.home": s("sunny", { temperature: 77, temperature_unit: "°F" }) })), {});
  assert.deepEqual(news(home({ ...dry, "climate.kid": s("heat", { hvac_action: "idle", current_temperature: 20, temperature: 21 }) })), {});
  assert.deepEqual(news(home(dry, { "climate.kid": "hall" })), {});
  assert.deepEqual(news(home(dry, { "climate.kid": null, "binary_sensor.win": null })), {});
});
test("a thermostat that does not say what it does is judged by its goal", () => {
  const t = (state, a) => heats({ states: { "climate.a": s(state, a) }, entities: {} }, "climate.a");
  assert.equal(t("heat", { current_temperature: 19, temperature: 21 }), true); assert.equal(t("heat", { current_temperature: 22, temperature: 21 }), false);
  assert.equal(t("cool", { current_temperature: 19, temperature: 21 }), false); assert.equal(t("heat", { temperature: 21 }), false); assert.equal(t("unavailable", { hvac_action: "heating" }), false);
});
test("nothing is said of now while the view shows another time", () => assert.deepEqual(news({ ...home(), timeTravel: 1 }), {}));

const say = (poster, o = {}) => story({ h: home(), poster, give: { read: 1, opened: 2, tot: 3, responding: 3 }, now, ...o }), bare = (t) => t.replace(/<[^>]*>/g, "");
const row = (keyName, nameLabel, more) => ({ keyName, ent: keyName, nameLabel, type: "windowPane", t: ago(10), ...more });
test("the sentence has one part for each place, rain first, and names are made safe", () => {
  const b = say([row("a", "Hall", { news: "heat" }), row("b", "<b>Kid</b>", { news: "rain" }), row("c", "Front door", { type: "read" })]);
  assert.deepEqual(b.parts.map((p) => p.ents), [["b"], ["a"], ["c"]]); assert.doesNotMatch(b.sentence, /<b>/);
  assert.equal(bare(b.parts[1].html), "The heating is on, and Hall is open."); assert.equal(bare(b.parts[2].html), "1 unlocked lock.");
  assert.equal(bare(say([row("a", "A", { news: "rain" }), row("b", "B", { news: "rain" })]).sentence), "It is raining, and 2 windows are open.");
});
test("an alarm goes first, a snoozed window is not told, and without news the sentence is as before", () => {
  assert.equal(say([row("a", "A", { news: "rain" })], { alarm: [{ type: "Smoke", nameLabel: "Hall", t: ago(1) }] }).level, "alarm");
  assert.equal(say([row("a", "A", { news: "rain" })], { idling: new Set(["a"]) }).parts, undefined);
  assert.equal(bare(say([row("a", "Kid window")]).sentence), "Kid window stands open.");
});
test("Home and the quick card say the same, rain before a door that is unlocked", () => {
  const h = home({ "lock.front": s("unlocked", { friendly_name: "Front door" }) }), secure = homeStatus(h, {}, now).find((x) => x.id === "sakert");
  assert.match(secure.text, /^It is raining, and Kid window is open/); assert.equal(secure.ents[0], "binary_sensor.win"); assert.match(bare(stripHtml(h, [secure])), /It is raining, and Kid window is open/);
  const n = homeNow(h, {}, { now }); assert.equal(n.title, "It is raining, and Kid window is open"); assert.equal(n.urgent[0].id, "binary_sensor.win"); assert.match(n.urgent[0].text, /^It is raining · /);
  const warm = homeNow(home(dry), {}, { now }); assert.equal(warm.title, "The heating is on, and Kid window is open");
});
test("Home reads the thermostats and the home's own rain sensor: it only looks at a few of all entities", () => {
  const h = home(dry), f = new Few({}), one = f.take(h, now); assert.equal(homeNow(one.h, {}, { now }).title, "The heating is on, and Kid window is open");
  const off = { ...h, states: { ...h.states, "climate.kid": s("off", { current_temperature: 20 }) } }, two = f.take(off, now + 1000); assert.equal(two.own, true); assert.equal(homeNow(two.h, {}, { now }).title, "Kid window is open");
  const own = new Few({}).take(home({ ...dry, "binary_sensor.r": s("on", { device_class: "precipitation" }) }), now); assert.match(homeNow(own.h, {}, { now }).title, /^It is raining/);
});
test("the quick card says once that it rains, with the number of windows", () => {
  const h = home({ "binary_sensor.two": s("on", { device_class: "window", friendly_name: "Attic window" }), "lock.front": s("unlocked", { friendly_name: "Front door" }) }), secure = homeStatus(h, {}, now).find((x) => x.id === "sakert"), t = bare(stripHtml(h, [secure]));
  assert.match(t, /It is raining, and 2 windows are open/); assert.equal(t.match(/It is raining/g).length, 1); assert.equal(secure.text.match(/It is raining/g).length, 1); assert.match(secure.text, /2 windows are open.*Front door unlocked/);
});

test("offline and unavailable windows are not current rain news", () => {
  assert.deepEqual(news({ ...home(), connected: false }), {});
  assert.deepEqual(news(home({ "binary_sensor.win": s("unavailable", { device_class: "window" }) })), {});
  const h = home(dry); h.config.unit_system = { temperature: "°F", length: "ft" };
  Object.assign(h.states["climate.kid"].attributes, { current_temperature: 68, temperature: 70 });
  assert.deepEqual(news(h), { "binary_sensor.win": "heat" });
});
