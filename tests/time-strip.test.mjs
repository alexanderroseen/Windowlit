import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { travel, sunDay } from "./home-clock-asks.mjs";
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }) }), style: {} }) };
const web = new URL("../custom_components/windowlit/www/windowlit/", import.meta.url);
const load = name => import(new URL("fn/" + name + ".js", web));
const { timeSpan, momentAt, lightBands, bindStrip, timeWords } = await load("time-strip");
const { isoTime } = await load("home-date"), { lang } = await load("lang");
const { SunDay } = await load("sun-day"), { default: sun, sunMode } = await load("sun"), { default: time } = await load("time");
const home = zone => ({ language: "en", locale: { language: "en", time_zone: "server", time_format: "12" }, config: { time_zone: zone, country: "US" } });

test("one minute per arrow, one hour per page and no jump past either end", () => {
  const r = { value: "30", step: 1, max: 1379 }, seen = [];
  bindStrip(r, min => seen.push(min));
  for (const key of ["ArrowRight", "PageUp", "Home", "ArrowLeft", "End", "PageDown", "Tab"]) {
    let used = false;
    r.onkeydown({ key, preventDefault() { used = true; }, stopPropagation() {} });
    assert.equal(used, key !== "Tab");
  }
  r.value = "250"; r.oninput();
  assert.deepEqual(seen, [31, 91, 0, 0, 1379, 1319, 250]);
});

test("the two occurrences of 1:30 am differ and March skips the missing hour in New York", () => {
  const zone = "America/New_York", h = home(zone); lang(h);
  const a = timeSpan("2026-03-08", zone), b = timeSpan("2026-11-01", zone);
  assert.deepEqual([a.minutes, b.minutes], [1380, 1500]);
  const { s, el } = sunDay(SunDay, sun, h);
  s.choose("2026-03-08"); s.go(120);
  assert.equal(s.at, a.from + 7200000);
  assert.match(el("output").textContent, /3:00\s*am/i);
  s.choose("2026-11-01"); s.go(90);
  const first = el(".sdphase").textContent;
  s.go(150);
  assert.equal(s.at, momentAt(b.from, 150));
  assert.notEqual(el(".sdphase").textContent, first);
  assert.match(timeWords(h, s.at).clock, /1:30\s*am/i);
  assert.equal(s.timer, 0); s.close();
});

test("the sun can stay above, below, or cross both horizons", () => {
  const phases = (day, lat) => {
    const { from, to } = timeSpan(day, "UTC");
    return lightBands(from, to, { lat, lon: 0 }).map(b => b.phase);
  };
  assert.deepEqual(phases("2026-06-21", 85), ["Day"]);
  assert.deepEqual(phases("2026-12-21", 85), ["Night"]);
  assert.deepEqual(phases("2026-03-20", 0), ["Night", "Dawn", "Day", "Dusk", "Night"]);
  assert.deepEqual(lightBands(0, 86400000, null), []);
});

test("both strips give the previous instant and sun angle every hour in five homes", async () => {
  const { readPlan, buildHouseEverything } = await load("planbuild");
  for (const [file, zone, lat, lon] of [
    ["flat-2-rooms", "Europe/Paris", 48.86, 2.35], ["flat-two-levels", "Asia/Tokyo", 35.68, 139.69],
    ["show-home", "Australia/Sydney", -33.87, 151.21], ["studio-stairs", "Asia/Kathmandu", 27.72, 85.32],
    ["villa-1-storey", "America/Chicago", 41.88, -87.63],
  ]) {
    const plan = JSON.parse(await readFile(new URL("demo_homes/" + file + ".json", web), "utf8"));
    const data = await buildHouseEverything(await readPlan(plan)), h = home(zone), day = "2026-06-21"; lang(h);
    const { k, s } = sunDay(SunDay, sun, h), v = travel(time, h, day);
    k._data = data; s.count = () => {}; s.sun.g = { lat, lon }; s.choose(day);
    v.k._data = data; v.interval(); v.assign = t => { v.t = t; };
    for (let hour = 0; hour < 24; ++hour) {
      const min = hour * 60, expected = isoTime(day, { min }, zone);
      s.go(min); v.el.reg.value = min; v.fromSlider();
      assert.equal(v.t, expected); assert.equal(k._sunTime, expected);
      assert.deepEqual(sunMode(new Date(k._sunTime), lat, lon), sunMode(new Date(expected), lat, lon));
    }
    s.close();
  }
});

test("price and camera stops preserve every elapsed hour on short, normal and long days", async () => {
  const { priceTrack } = await load("ui/price-bars"), { eventKey } = await load("clip");
  const { priceHours } = await load("system/price-list");
  const h = { language:"en", config:{ time_zone:"America/New_York" } };
  for (const [day, count] of [["2026-03-08",23],["2026-10-10",24],["2026-11-01",25]]) {
    const { from, to } = timeSpan(day, h.config.time_zone), now = from + 7200000;
    const raw_today = Array.from({ length:count * 4 }, (_, i) => ({ start:from + i * 900000, value:i - 2 }));
    const sensor = { attributes:{ raw_today } };
    const track = priceTrack(h, sensor, "today", now, String);
    assert.deepEqual(track.slots, priceHours(h, sensor, "today", now));
    assert.equal(track.slots.length, count);
    assert.equal(track.labels.length, count * 4);
    const d = { start:from, end:to, events:track.slots.map(q => ({ start:q.t })) };
    for (const [i, q] of track.slots.entries()) {
      assert.equal(q.v, i * 4 - .5);
      assert.equal(eventKey(d, "ArrowRight", q.t - from), q.to - from);
      assert.equal(eventKey(d, "PageUp", q.t - from), q.to - from);
      assert.equal(eventKey(d, "PageDown", q.to - from), q.t - from);
      for (let j = 0; j < 4; j++) assert.ok(track.labels[4 * i + j].includes(" · " + (4 * i + j - 2)));
    }
    raw_today.splice(4,4);
    const gap = priceTrack(h, sensor, "today", now, String);
    assert.equal(gap.slots[1].v, null);
    assert.match(gap.labels[4], /no value/);
  }
});
test("a replay seeks by recorded time and skips a break in the path", async () => {
  const { Playback } = await load("ride-replay");
  const ride = new Playback({ from:0, to:60000 }, "");
  ride.ak = { insp:ride, phase:"ak", k:{ _drawNow() {} } };
  ride.pieces = [[[0,0,0,0],[1,1,10000,1]],[[2,2,30000,1],[3,3,60000,4]]];
  ride.jump = (i,s) => { ride.nr=i; ride.s=s; };
  ride.slider(); ride.seek(5); assert.equal(ride.time(),5000);
  ride.seek(15); assert.equal(ride.time(),30000); assert.ok(ride.pause);
  assert.equal(ride.modeKey(), "paused");
  ride.seek(60); assert.ok(ride.done); assert.equal(ride.modeKey(), "the end");
});

test("under a drawing with one column per step the handle stands under the middle of its column", async () => {
  const { stripHtml, stripStyle } = await load("time-strip");
  const html = stripHtml(home("Europe/Stockholm"), "Price", 23, 18, "18:00", 0, 86400000, [], 1, true);
  assert.match(html, /class="daytrack columns" style="--columns:24/);
  const [, width] = stripStyle.match(/columns input\.daystrip\{[^}]*width:calc\(100% \+ (\d+)px - 100%\/var\(--columns\)\)/), [, margin] = stripStyle.match(/columns input\.daystrip\{[^}]*margin:0 calc\(50%\/var\(--columns\) - (\d+)px\)/);
  const handle = Number(stripStyle.match(/slider-thumb\{[^}]*width:(\d+)px/)[1]);
  for (const [n, W] of [[24, 334], [96, 282], [25, 640]]) for (const i of [0, 7, n - 1]) {
    const wide = W + Number(width) - W / n, left = W / 2 / n - Number(margin);
    const middle = left + handle / 2 + (wide - handle) * i / (n - 1);
    assert.ok(Math.abs(middle - W * (i + .5) / n) < .01, `${n} columns, column ${i}`);
  }
  for (const f of ["dashboard-energy", "ui/price-bars"]) assert.match(await readFile(new URL("fn/" + f + ".js", web), "utf8"), /stripHtml\([^\n]*, \[\], 1, true\)/);
  assert.doesNotMatch(stripHtml(home("Europe/Stockholm"), "Day", 1440, 0, "00:00", 0, 86400000), /class="daytrack columns"/);
});
