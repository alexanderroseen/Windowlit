import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

globalThis.self ??= globalThis;
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { suggestion, text, automation } = await import("../custom_components/windowlit/www/windowlit/fn/patterns.js");

const TZ = "Europe/Stockholm", MIN = 60e3, DAY = 1440 * MIN;
const NOW = Date.UTC(2026, 0, 19, 11);   // a Monday, noon in Stockholm
const states = Object.fromEntries([["light.hall", "Hall"], ["light.porch", "Porch"], ["cover.garage", "Garage"]].map(([id, n]) => [id, { entity_id: id, state: "off", attributes: { friendly_name: n } }]));
/** Two weeks where it goes from `from` to `to` at 06:40, on the days that `on` accepts, and back an hour later at a time of its own. */
function log(from, to, on = () => true) {
  const row = [{ s: from, lu: (NOW - 14 * DAY) / 1000 }];
  for (let i = 13; i > 0; i--) {
    const day = NOW - i * DAY, wd = new Date(day).getUTCDay(); if (!on(wd)) continue;
    const at = day - 380 * MIN + 60 * MIN; row.push({ s: to, lu: at / 1000 }, { s: from, lu: (at + (30 + i * 37) * MIN) / 1000 });
  }
  return row;
}
const workday = (d) => d > 0 && d < 6;

test("a habit on weekdays becomes an automation with day names that Home Assistant knows", () => {
  const [f] = suggestion({ "light.hall": log("off", "on", workday) }, states, NOW, TZ);
  assert.equal(f.group, "weekday");
  const c = automation(f, "2026.1").conditions[0];
  assert.deepEqual(c, { condition: "time", weekday: ["mon", "tue", "wed", "thu", "fri"] });
  assert.match(text(f), /^Hall turns on at \d\d:\d\d on weekdays$/);
});

test("one device and several devices get their own verb, and the clock in the automation is always with a colon", () => {
  const all = suggestion({ "light.hall": log("off", "on"), "light.porch": log("off", "on"), "cover.garage": log("closed", "open") }, states, NOW, TZ);
  const lamps = all.find((f) => f.ents.length === 2), door = all.find((f) => f.ent === "cover.garage" && f.type === "turnedOn");
  assert.match(text(lamps), /and 1 more light turn on at \d\d:\d\d every day$/);
  assert.match(text(door), /^Garage opens at \d\d:\d\d every day$/);
  const a = automation(lamps, "2026.1");
  assert.match(a.triggers[0].at, /^\d\d:\d\d:00$/);
  assert.match(a.description, /(at least )?\d+ of \d+ days/);
});

test("the Swedish pack has every sentence", () => {
  const file = [new URL("../custom_components/windowlit/lang/sv.json", import.meta.url), new URL("../../../hus/ut/sg-hus/lang/sv.json", import.meta.url)].find((f) => fs.existsSync(f));
  assert.ok(file, "lang/sv.json");
  const sv = JSON.parse(fs.readFileSync(file, "utf8")), code = fs.readFileSync(new URL("../custom_components/windowlit/www/windowlit/fn/patterns.js", import.meta.url), "utf8");
  const wanted = [...code.matchAll(/"((?:[^"\\\n]|\\.)*\{[abnm]\}(?:[^"\\\n]|\\.)*)"/g)].map((m) => m[1]);
  assert.ok(wanted.length > 20);
  assert.deepEqual(wanted.filter((k) => !Object.hasOwn(sv, k)), []);
});
