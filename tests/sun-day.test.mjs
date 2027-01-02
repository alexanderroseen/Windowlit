import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
// Local hours in these solar fixtures are those at the chosen coordinates.
process.env.TZ = 'Europe/Stockholm';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true }), style: {} }) };
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), load = (f) => import(new URL(f, W));
const { sunHours, placeOf, hoursMesh, stepOf, heaps, SunDay } = await load('fn/sun-day.js'), { default: SUN } = await load('fn/sun.js'), { solpos } = await load('plants/plant-sun.js'), { buildHouseEverything } = await load('fn/planbuild.js');
const G = { lat: 59.33, lon: 18.07 }, JUNE = new Date(2026, 5, 21, 12), DEC = new Date(2026, 11, 21, 12), PLOT = [[-15, -15], [15, -15], [15, 15], [-15, 15]];
const box = (n, x0, z0, x1, z1, y0, y1) => ({ n, d: [{ m: 'wall', p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].flatMap(([x, z]) => [x, y0, z, x, y1, z]).map((v) => v * 100), i: [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6, 5, 7, 6, 6, 7, 0, 7, 1, 0, 1, 3, 5, 1, 5, 7, 0, 2, 4, 0, 4, 6] }] });
const home = (object = [], more = {}) => ({ mark: { level: 0 }, plotBoundary: PLOT, object, ...more });
const at = (r, x, z) => r.cells.reduce((a, c) => (Math.hypot(c[0] - x, c[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? c : a))[3];

test('an open plot has sun all day, more in June than in December', async () => {
  const j = await sunHours(home(), JUNE, G), d = await sunHours(home(), DEC, G);
  assert.equal(at(j, 0, 0), j.light); assert.ok(j.light > 17 && j.light < 19, j.light); assert.ok(d.light > 5 && d.light < 6.5, d.light); assert.equal(j.cells.length, 3600);
});
test('north of a wall there is less sun than south of it, and north is where the drawing says', async () => {
  const wall = [box('vagg_a', -6, -0.2, 6, 0.2, 0, 3)], r = await sunHours(home(wall), new Date(2026, 8, 20, 12), G); assert.ok(at(r, 0, -1.5) < at(r, 0, 1.5) - 3, [at(r, 0, -1.5), at(r, 0, 1.5)].join());
  const turned = await sunHours(home(wall, { surroundings: { geo: { north: [0, 1] } } }), new Date(2026, 8, 20, 12), G); assert.ok(turned && at(turned, 0, -1.5) > at(turned, 0, 1.5) + 3);
  const p = placeOf(home(), G); assert.equal(Math.abs(p.rot), 0); assert.ok(solpos(new Date(Date.UTC(2026, 5, 21, 11)), G.lat, G.lon).hojd > 50);
});
test('indoors and in walls nothing is counted, a deck is stood on and not shade, and under a roof the sun comes in from the side', async () => {
  const deck = box('dack_a', 2, 2, 6, 6, 0, 0.4), r = await sunHours(home([deck, box('golv_a', -8, -8, -2, -2, -0.1, 0), box('vagg_a', -10, 5, -9.5, 10, 0, 3)]), JUNE, G);
  assert.ok(!r.cells.some((c) => c[0] > -7.5 && c[0] < -2.5 && c[1] > -7.5 && c[1] < -2.5)); const on = r.cells.find((c) => c[0] === 4.25 && c[1] === 4.25); assert.ok(Math.abs(on[2] - 0.4) < 1e-6); assert.equal(on[3], r.light);
  assert.equal(heaps(home([deck])).decks.length, 1); const roof = await sunHours(home([deck, box('tak_a', 1, 1, 7, 7, 2.5, 2.7)]), JUNE, G), under = at(roof, 4.25, 4.25); assert.ok(under > 0 && under < roof.light - 3, under);
});
test('the places of the home are said with the time they have sun, the sunniest first', async () => {
  const r = await sunHours(home([box('vagg_a', -6, -0.2, 6, 0.2, 0, 4)], { patios: [{ id: 'n', nameLabel: 'North', box: [-3, -3, 3, -0.5] }, { id: 's', nameLabel: 'South', box: [-3, 0.5, 3, 3] }] }), JUNE, G);
  assert.deepEqual(r.places.map((p) => p.name), ['South', 'North']); assert.ok(r.places[0].from < 12 * 60 && r.places[0].to > 14 * 60);
});
test('the surface lies on the ground, and the scale has five equal steps', async () => {
  const r = await sunHours(home([], { mark: { level: 0.2 } }), JUNE, G), m = hoursMesh(home([], { mark: { level: 0.2 } }), r), y = m.geometry.attributes.position.array.filter((_, i) => i % 3 === 1);
  assert.ok(y.every((v) => Math.abs(v - 0.23) < 1e-6)); assert.equal(stepOf([[0, 0, 0, 18]]), 4); assert.equal(stepOf([[0, 0, 0, 0]]), 0.5);
});
test('it can be stopped, a flat has no plot, and the show home is counted in a moment', async () => {
  assert.equal(await sunHours(home(), JUNE, G, { going: () => false }), null); assert.equal(await sunHours({ object: [] }, JUNE, G), null);
  const d = await buildHouseEverything(JSON.parse(await readFile(new URL('demo_homes/show-home.json', W), 'utf8')), G), r = await sunHours(d, JUNE, G); assert.ok(r.cells.length > 1500); assert.ok(r.places.length);
});

/** A card and a row with just what the tool touches. */
function card(more = {}) {
  const els = {}, el = (s) => (els[s] ||= { dataset: {}, setAttribute(k, v) { this[k] = v; }, value: '' }), boxEl = { querySelector: el, setAttribute() {}, set innerHTML(v) { this.html = v; }, get innerHTML() { return this.html; } };
  const k = { _sunTime: undefined, _season: null, _data: { type: 'apartment' }, _seasonMonth() { return new Date(this._sunTime ?? Date.now()).getMonth() + 1; }, _assignSeason(s) { this.seasons = (this.seasons || 0) + 1; this._season = s; }, _apply() {}, _drawNow() {}, _withoutMotion: () => false, ...more };
  const sun = { g: G, now: () => new Date(k._sunTime ?? Date.now()), tick() { k._sunDay?.follow(); } }; return { k, sun, el, boxEl };
}
test('a chosen day moves the clock, takes the snow away and gives everything back when it closes', () => {
  const { k, sun, el, boxEl } = card(); let shut = 0; const s = new SunDay(k, sun, boxEl, () => shut++);
  const far = new Date().getMonth() === 6 ? '2026-01-15' : '2026-07-15'; s.choose(far); s.go(15 * 60); const t = new Date(k._sunTime); assert.deepEqual([t.getMonth() + 1, t.getDate(), t.getHours()], [Number(far.slice(5, 7)), 15, 15]); assert.equal(k._pictureSnow, false);
  assert.ok(el('[data-sd=time]')['aria-valuetext']); const seasons = k.seasons; assert.ok(seasons >= 1); s.close(); assert.equal(k._sunTime, undefined); assert.equal(k._sunDay, null); assert.equal(k._pictureSnow, null); assert.equal(shut, 1); s.close(); assert.equal(shut, 1);
});
test('the day is played to sunset, and Time travel takes the clock over', async (c) => {
  c.mock.timers.enable({ apis: ['setInterval'] }); const { k, sun, boxEl } = card(), s = new SunDay(k, sun, boxEl); s.choose('2026-06-21'); s.go(s.to - 10); s.play(true); c.mock.timers.tick(100); assert.equal(s.min, s.to - 5); c.mock.timers.tick(300); assert.equal(s.min, s.to); assert.equal(s.timer, 0);
  s.play(true); assert.equal(s.min, s.from); k._sunTime = 5; sun.tick(); assert.equal(k._sunDay, null); assert.equal(k._sunTime, 5, 'the clock is left to the one who took it'); assert.equal(s.timer, 0);
});
test('the longest day is in December south of the equator', () => {
  const { k, sun, boxEl } = card({ _hass: { config: { latitude: -37.8, longitude: 145 }, states: {} } }), s = new SunDay(k, { ...sun, g: { lat: -37.8, lon: 145 } }, boxEl); s.press('long'); assert.match(s.day, /-12-21$/); s.press('short'); assert.match(s.day, /-06-21$/); s.close();
});
test('the row closes the day when it stops, and a chosen season does not change the day', async () => {
  let closed = 0; const S = Object.assign(Object.create(SUN), { k: { _sunDay: { close() { closed++; } }, _ovTakeAway() {} }, floorAway() {} }); S.stop(); assert.equal(closed, 1);
  assert.match(await readFile(new URL('windowlit-card.js', W), 'utf8'), /a = this\._sunDay \? null : SEASON/);
});
