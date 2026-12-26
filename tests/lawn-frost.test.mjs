import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self ??= globalThis;
const pen = () => new Proxy({}, { get: (o, p) => o[p] ?? (() => {}), set: (o, p, v) => ((o[p] = v), true) });
const part = () => ({ dataset: {}, style: {}, width: 0, height: 0, getContext: pen, addEventListener() {}, setAttribute() {}, querySelectorAll: () => [], querySelector: () => null, after() {}, remove() {}, contains: () => false, classList: { toggle() {} } });
globalThis.document ??= { createElement: part }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const www = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), load = (path) => import(new URL(path, www));
const THREE = await load('three.module.min.js'), { BOX, roofMap, roofAt } = await load('fn/weather.js'), { layer } = await load('fn/weather-layer.js'), lawn = (await load('fn/lawn.js')).default;

/* How the card itself paints what turns white, read from its own code: the colours and the loop over _snow. */
const code = await readFile(new URL('windowlit-card.js', www), 'utf8'), colours = /const NIGHT_SNOW = .*?;/.exec(code)[0], loop = /const nightSnow = [\s\S]*?\n {4}\}\r?\n/.exec(code)[0];
const shovel = { on: false };   // the button Cleared surfaces, and here every surface with a name is one that is cleared
const paint = new Function('THREE', 'clearing', 'clearedOnes', `${colours} return function () { ${loop} };`)(THREE, () => shovel.on, (k, names) => new Set(names));

const MAP = { source: 'test', surface_m2: 24, zones: [[[0, 0], [6, 0], [6, 4], [0, 4]]], hole: [], obstacle: [{ id: 'bed', outline: [[1, 1], [2, 1], [2, 2]], middle: [1.5, 1.3], r: 0.5 }] };
function garden() {
  const mark = new THREE.MeshLambertMaterial({ color: '#7fa05a' }); mark.userData = { nameLabel: 'mark', baseColor: mark.color.clone() };
  const k = { _data: { object: [], mark: { level: 0 } }, _hass: { states: {} }, _night: 0, _snow_on: false, _snow: [{ m: mark, snow: new THREE.Color('#f4f8fd'), gray: false }], _scen: new THREE.Scene(), painted: 0, _drawNow() {}, _ovTakeAway() {}, _apply() { this.painted++; paint.call(this); } };
  return { k, mark, weather: layer({ k, indoor: part(), tryOut: part(), rad: part() }, { BOX, roofMap, roofAt }) };
}
const mow = (k) => { const l = Object.create(lawn); Object.assign(l, { k, d: MAP, ac: new AbortController(), away: {}, showUnder: true }); l.build(); return l; };
const area = (k) => { let m = null; k._scen.traverse((o) => { if (o.name === 'grasmatta_yta') m = o; }); return m.material; };
const drawn = (k) => { let n = 0; k._scen.traverse((o) => { if (o.isMesh || o.isLine) n++; }); return n; };
const whiter = (c) => Math.min(c.r, c.b);   // green has little red and blue; white and frost have as much of them

test('the lawn turns whiter the colder it is, as far as the ground, and green again when it thaws', () => {
  const { k, mark, weather } = garden(), start = k.painted; mow(k); const before = area(k).color.getHex(), ground = mark.color.getHex(), calls = drawn(k); assert.equal(before, 0x9cf09c); assert.equal(k.painted, start, 'nothing is painted again when it is warm');
  let last = whiter(area(k).color);
  for (const t of [0, -1, -2, -3.5, -5]) { weather.frost(t); const now = whiter(area(k).color); assert.ok(now > last, `${t} degrees: ${now} after ${last}`); last = now; }
  const share = (m, base) => { const a = new THREE.Color(base), f = new THREE.Color(0xd3dde8); return (m.color.r - a.r) / (f.r - a.r); };
  assert.ok(Math.abs(share(area(k), before) - k._frostF) < 0.01 && Math.abs(share(mark, ground) - k._frostF) < 0.01, 'the same share of frost as the ground');
  weather.frost(-20); assert.ok(Math.abs(whiter(area(k).color) - last) < 1e-6, 'not whiter than that');
  weather.frost(4); assert.equal(area(k).color.getHex(), before); assert.equal(mark.color.getHex(), ground); assert.equal(drawn(k), calls, 'no more to draw');
});

test('snow goes before frost, and the lawn is dimmed at night like the snow round it', () => {
  const { k, mark, weather } = garden(); mow(k); weather.frost(-5); const frosty = area(k).color.getHex();
  k._snow_on = true; k._apply(); assert.equal(area(k).color.getHex(), 0xf4f8fd); assert.equal(area(k).color.getHex(), mark.color.getHex());
  k._night = 1; k._apply(); assert.equal(area(k).color.getHex(), mark.color.getHex()); assert.ok(area(k).color.r < 0.6);
  k._night = 0; k._snow_on = false; k._apply(); assert.equal(area(k).color.getHex(), frosty);
});

test('a layer that is turned on in the cold is white at once, and leaves nothing behind when it is turned off or drawn again', () => {
  const { k, weather } = garden(); weather.frost(-5); const l = mow(k); assert.notEqual(area(k).color.getHex(), 0x9cf09c); assert.equal(k._snow.length, 2);
  l.stop(); assert.equal(k._snow.length, 1); weather.frost(3); assert.equal(k._snow.length, 1);
  const again = mow(k); assert.equal(area(k).color.getHex(), 0x9cf09c); again.stop(); assert.equal(k._scen.children.length, 0);
});

test('a home without a lawn is painted as before', () => {
  const { k, mark, weather } = garden(), list = k._snow; weather.frost(-5); const a = mark.color.getHex(), n = k.painted; const l = Object.create(lawn); Object.assign(l, { k, d: null }); l.build();
  assert.equal(k._snow, list); assert.equal(list.length, 1); assert.equal(k._scen.children.length, 0); assert.equal(k.painted, n); assert.equal(mark.color.getHex(), a);
});

test('a surface that is cleared keeps its own colour in the snow, and is white when the button is off', () => {
  const { k, mark } = garden(), own = mark.color.getHex(); k._snow[0].n = 'mark_asphalt_d'; k._snow_on = true;
  k._apply(); assert.notEqual(mark.color.getHex(), own); shovel.on = true;
  try { k._apply(); assert.equal(mark.color.getHex(), own); k._snow[0].n = null; k._apply(); assert.notEqual(mark.color.getHex(), own, 'a lawn stays white'); } finally { shovel.on = false; }
});
