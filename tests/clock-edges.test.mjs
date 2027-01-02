import test from "node:test";
import assert from "node:assert/strict";
const fn = "../custom_components/windowlit/www/windowlit/fn/";
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
const { sinceTxt } = await import(fn + "summary.js");
const { midnight, daysFrom, minutesIn } = await import(fn + "night-hours.js");
const { hoursOf } = await import(fn + "system/day.js");
const { endOf } = await import(fn + "time-left.js");
const { solpos } = await import(fn + "../plants/plant-sun.js");
const home = zone => ({ language: "en", locale: { time_zone: "server", time_format: "24" }, config: { time_zone: zone } });
const H = 3600000;

test("yesterday at 19:52 follows the home calendar across short and long nights", () => {
  for (const [zone, then, now] of [
    ["Europe/Stockholm", "2026-03-29T19:52+02:00", "2026-03-30T00:03+02:00"],
    ["Europe/Stockholm", "2026-03-28T19:52+01:00", "2026-03-30T00:03+02:00"],
    ["Europe/Stockholm", "2026-10-24T19:52+02:00", "2026-10-25T23:59+01:00"],
    ["America/New_York", "2026-11-01T19:52-05:00", "2026-11-02T00:03-05:00"],
    ["Australia/Lord_Howe", "2026-04-04T19:52+11:00", "2026-04-05T23:59+10:30"]
  ]) {
    const expected = then.startsWith("2026-03-28") ? "for 2 days" : "since yesterday 19:52";
    assert.equal(sinceTxt(Date.parse(then), Date.parse(now), home(zone)), expected, zone + " " + now);
  }
  assert.equal(sinceTxt(Date.parse("2026-03-28T19:52+01:00"), Date.parse("2026-03-29T23:59+02:00"), home("Europe/Stockholm")), "since yesterday 19:52");
});

test("elapsed machine time, calendar days and electricity slots use different clocks", () => {
  const z = "Europe/Stockholm";
  for (const [date, count] of [["2026-03-29", 23], ["2026-10-25", 25], ["2024-02-29", 24]]) {
    const at = Date.parse(date + "T12:00Z");
    const slots = hoursOf(at, 0, z);
    assert.equal(slots.length, count);
    assert.equal(slots[0].t, midnight(at, 0, z));
    assert.equal(slots.at(-1).to, midnight(at, 1, z));
    assert.equal(daysFrom(at, midnight(at, 21, z), z), 21);
    const start = slots[1].t;
    assert.equal(endOf({ state: "1:30", last_updated: new Date(start).toISOString() }, "left"), start + 1.5 * H);
  }
  assert.equal(minutesIn(Date.parse("2026-12-31T18:18Z"), "Asia/Kathmandu"), 3);
});

test("a day without sunrise and a southern June", () => {
  const peak = (month, latitude) => Math.max(...Array.from({ length: 96 }, (_, i) =>
    solpos(new Date(Date.UTC(2026, month, 21, 0, 15 * i)), latitude, 0).hojd));
  assert.ok(peak(11, 72) < 0);
  assert.ok(peak(5, -35) < peak(11, -35));
});

test("the preloaded screen clock crosses a local date without a reload", () => {
  if (!globalThis.advanceClock) return;
  const start = Date.now(), shifted = start + 21 * 24 * H;
  globalThis.advanceClock(21 * 24 * H);
  assert.equal(midnight(Date.now()), midnight(shifted));
  assert.equal(new Date().getTime() >= shifted, true);
});
