import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self ??= globalThis;
const part = () => ({ setAttribute() {}, querySelectorAll: () => [], querySelector: () => null, after() {}, classList: { toggle() {} } });
globalThis.document ??= { createElement: part }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const load = (path) => import(new URL(`../custom_components/windowlit/www/windowlit/${path}`, import.meta.url));
const { BOX, roofMap, roofAt } = await load('fn/weather.js'), { layer } = await load('fn/weather-layer.js'), THREE = await load('three.module.min.js');
const HEDGE = { hedge: { type: 'beechHedge', m: [800, 60, 180], x: 30, y: 0, z: 15, aimDir: 0 } };

/** A home with an empty plot, and the drifts the card draws there. The wind bearing is where the wind comes from. */
function home(set = {}) {
  let drawn = 0;
  const k = { _data: { north: 0, object: [], ...set.data }, _snow_on: true, _snow: [], _meshPerName: {}, _scen: new THREE.Scene(), _drawNow: () => drawn++, _seasonMonth: () => set.month ?? 1, _fmStorage: set.items, _alwaysReg: set.plants ? { plants: set.plants } : null, _plantPos: set.positions };
  const l = layer({ k, indoor: part(), tryOut: part(), rad: part() }, { BOX, roofMap, roofAt });
  return { k, l, wind: (b = 0) => { l.drifts({ snowH: 9, b }, null); return l.drive; }, builds: () => drawn };
}
/** Where the snow lies, weighted by how deep it is, around the hedge at 30, 15. */
function middle(mesh) {
  const p = mesh.geometry.attributes.position; let x = 0, z = 0, sum = 0, top = 0;
  for (let i = 0; i < p.count; i++) { const h = p.getY(i); top = Math.max(top, h); if (h > 0.03) { x += (p.getX(i) - 30) * h; z += (p.getZ(i) - 15) * h; sum += h; } }
  return { x: x / sum, z: z / sum, top };
}

test('an empty plot has no drifts, and a hedge gives one on the side away from the wind', () => {
  assert.ok(!home().wind());
  const { wind } = home({ items: HEDGE }), north = middle(wind(0)), south = middle(wind(180));
  assert.ok(Math.abs(north.z) > 0.8 && Math.sign(north.z) === -Math.sign(south.z), `${north.z} and ${south.z}`); assert.ok(north.top > 0.08 && north.top < 0.45, `${north.top} m deep`);
});

test('a tree gives a smaller drift than a hedge, and a withered plant none', () => {
  const top = (set) => { const mesh = home(set).wind(); return mesh ? middle(mesh).top : 0; };
  const tree = top({ data: { tree: [{ n: 0, type: 'lov', species: 'birch', height: 7, x: 30, z: 15 }] } }); assert.ok(tree > 0.03 && tree < top({ items: HEDGE }), `${tree}`);
  const peony = [{ id: 'P', type: 'Peony', heightCm: 90, widthCm: 90, guess: [30, 15] }]; assert.equal(top({ plants: peony }), 0); assert.ok(top({ plants: peony, month: 7 }) > 0);
});

test('the drifts are drawn again when a plant arrives or is moved, and only then', () => {
  const h = home(); h.wind(); assert.equal(h.builds(), 0); h.k._fmStorage = HEDGE; const first = middle(h.wind()); assert.equal(h.builds(), 1); h.wind(); assert.equal(h.builds(), 1);
  h.k._fmStorage = { hedge: { ...HEDGE.hedge, x: 34 } }; assert.ok(middle(h.wind()).x - first.x > 3); assert.equal(h.builds(), 2);
  h.k._fmStorage = {}; assert.ok(!h.wind());
});

test('a polytunnel and a party tent give a drift like a greenhouse, on the side away from the wind', () => {
  const drift = (type, m, b) => { const mesh = home({ items: { a: { type, m, x: 30, y: 0, z: 15, aimDir: 90 } } }).wind(b); return mesh && middle(mesh); }, glass = drift('greenhouse', [193, 319, 196], 0);
  for (const [type, m] of [['growTunnel', [192, 285, 194]], ['partyTent', [300, 600, 255]]]) {
    const north = drift(type, m, 0), south = drift(type, m, 180); assert.ok(north && south, type);
    assert.ok(Math.sign(north.z) === Math.sign(glass.z) && Math.sign(south.z) === -Math.sign(north.z), `${type} ${north.z} ${south.z}`); assert.ok(north.top > glass.top * 0.7 && north.top < 0.45, `${type} ${north.top}, a greenhouse ${glass.top}`);
  }
});

test('while pictures are drawn the snow at home is left as it is, whatever snow the picture has', () => {
  const { k, l, wind } = home({ items: HEDGE }), drive = wind(0), s = { state: 'snowy', attributes: { wind_bearing: 0 } }; k._withoutMotion = () => true; k._apply = () => {}; k._hass = { states: {} }; l.asksTo = 0; l.text = () => {}; l.moon = () => {};
  k._lookPause = ''; k._snow_on = false; l.update(null, null, s); assert.equal(l.drive, drive); assert.equal(drive.visible, true, 'a green picture does not take the drifts away');
  k._lookPause = null; l.update(null, null, s); assert.equal(l.drive.visible, false, 'at home they go when the snow does');
});
