// Every tree is drawn as wide and as high as it is counted (LONN-BREDD): near, on Low, far away and in winter, and the light, the shade and the hours of sun use the same crown.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const W = '../custom_components/windowlit/www/windowlit/', THREE = await import(W + 'three.module.min.js'), shapes = await import(W + 'fn/tree-shapes.js'), plants = await import(W + 'fn/garden-plants.js'), { default: trees } = await import(W + 'fn/trees.js');
const { plantHeights, plantSize } = await import(W + 'fn/plant-heights.js'), { strand } = await import(W + 'fn/plant-strings.js'), { treeGeo, crownRadius } = shapes;
const GROWN = ['birch', 'rowan', 'maple', 'young', 'pine', 'spruce', 'thuja', 'nobody knows'], LISTED = 'oak beech ash elm linden birdCherry cherryTree appleTree pearTree plumTree crabApple juniper yew deciduous'.split(' ');
/* Half the width along both sides, how far out the farthest corner is, and the top. */
function size(...list) {
  const b = new THREE.Box3(), v = new THREE.Vector3(); let far = 0;
  for (const p of list) for (let i = 0; i < p.length; i += 3) { v.set(p[i], p[i + 1], p[i + 2]); b.expandByPoint(v); far = Math.max(far, Math.hypot(v.x, v.z)); }
  return { x: (b.max.x - b.min.x) / 2, z: (b.max.z - b.min.z) / 2, far, top: b.max.y };
}
const arr = (g) => g.attributes.position.array, near = (a, b, part, name) => assert.ok(Math.abs(a - b) <= b * part, `${name}: ${a.toFixed(2)}, not ${b.toFixed(2)}`);
const TREES = (use) => { for (const type of GROWN) for (const [h, own] of [[3], [6], [12], [6, 1], [6, 4]]) for (const seed of [31, 38, 45, 52]) use(type, h, own || crownRadius(type, h), seed, `${type} ${h} m, ${own || 'usual'} wide, seed ${seed}`); };

test('a crown is 2r wide both ways, stands over its trunk and is as high as the tree: near, on Low and far away', () => TREES((type, h, r, seed, name) => {
  for (const [how, detail, low] of [['near', 1, false], ['on Low', 1, true], ['far away', 0, false]]) {
    const g = treeGeo(THREE, type, h, r, seed, detail, low), s = size(arr(g.lov)); near(s.x, r, 0.08, `${name} ${how}, across`); near(s.z, r, 0.08, `${name} ${how}, deep`); assert.ok(s.far < r * 1.45, `${name} ${how}: ${s.far} from the trunk, r ${r}`);
    near(Math.max(s.top, g.trunk ? size(arr(g.trunk)).top : 0), h, 0.05, `${name} ${how}, high`);
  }
}));
test('the bare branches and the snow are inside the same width', () => TREES((type, h, r, seed, name) => {
  const g = treeGeo(THREE, type, h, r, seed, 1); for (const part of ['trunk', 'twig', 'snow']) if (g[part]) { const s = size(arr(g[part])); assert.ok(Math.max(s.x, s.z) < r * 1.2 + 0.1 && s.top < h * 1.06, `${name}, ${part}: ${JSON.stringify(s)}`); }
}));
function garden(tree) {
  const k = { _data: { tree, object: [], mark: { level: 0 } }, _level: { shadows: false }, _q: 'high', _meshPerName: {}, _pickGoal: [], _scen: new THREE.Scene(), _seasonMonth: () => 7, _displayMode: 0, _drawNow() {} }, T = Object.assign(Object.create(trees), { k, f: shapes, plants });
  T.build(); T.instant(); return { k, groups: T.grp.children };
}
const drawn = (tg) => { tg.position.set(0, 0, 0); tg.rotation.y = 0; tg.updateMatrixWorld(true); return size(...tg.children.filter((m) => m.isMesh && m.visible).map((m) => arr(m.geometry.clone().applyMatrix4(m.matrixWorld)))); };
test('every species in the garden is drawn as wide as the shade and the hours of sun count it, also when it borrows a form', () => {
  for (const species of [...GROWN.slice(0, 7), ...LISTED]) for (const more of [{}, { r: 2.4 }]) {
    const tree = Array.from({ length: 5 }, (_, n) => ({ n, species, height: 6 + n * 0.3, x: n * 9, z: 0, y: 0, ...more })), { k, groups } = garden(tree), counted = plantHeights(k._data, { month: 7 }); assert.equal(counted.length, 5, species);
    counted.forEach((c, i) => { const s = drawn(groups[i]); near((s.x + s.z) / 2, c.r, 0.06, `${species} ${i}`); near(s.top, c.h, 0.06, `${species} ${i}, high`); });
  }
});
test('the forest far away is as wide as its list says', () => {
  for (const type of ['pine', 'spruce']) for (const [H, R] of [[16, 2.6], [14, 2.6]]) for (let vi = 0; vi < 6; vi++) { const s = size(arr(treeGeo(THREE, type, H, R, 1000 + vi * 13 + (type === 'spruce' ? 500 : 0), 0).lov)); near(s.x, R, 0.08, type); near(s.z, R, 0.08, type); }
});
test('a tree in the plant list is drawn as wide as it is counted', () => {
  for (const nameLabel of ['Birch', 'Maple', 'Rowan', 'Oak', 'Linden']) { const v = { id: 'A', type: 'Tree', category: 'Tree', nameLabel, heightCm: 600 }, { h, w } = plantSize(v), s = size(...plants.listedTree(nameLabel.toLowerCase(), w, h, 7, false).parts.map(({ p }) => p)); near((s.x + s.z) / 2, w / 2, 0.03, nameLabel); }
});
test('a string of lights lies in the crown that is seen', () => {
  for (const species of ['birch', 'maple', 'spruce']) { const r = crownRadius(species, 6), g = treeGeo(THREE, species, 6, r, 31), group = new THREE.Group(); for (const x of [g.trunk, g.lov]) group.add(new THREE.Mesh(x)); const far = Math.max(...strand(group, { species, height: 6 }).wire.map((p) => Math.hypot(p.x, p.z))); assert.ok(far > r * 0.7 && far < r * 1.45, `${species}: ${far}, r ${r}`); }
  const bare = strand(null, { species: 'maple', height: 6 }); assert.ok(Math.max(...bare.wire.map((p) => Math.hypot(p.x, p.z))) < crownRadius('maple', 6) * 1.15);
});
/* Width against height of a full-grown tree that stands alone, lowest and highest of van den Berk (vdberk.co.uk/trees/<name>/) and NC State Extension (plants.ces.ncsu.edu/plants/<name>/), read 2026-12-27.
 * The species of the catalogue have their sources in catalog.json. */
const REAL = { maple: [0.70, 0.89], birch: [0.50, 0.57], rowan: [0.55, 0.56], spruce: [0.30, 0.55], pine: [0.63, 0.78] };
test('the usual widths are those of real trees', () => { for (const [species, [low, high]] of Object.entries(REAL)) { const w = 2 * crownRadius(species, 10) / 10; assert.ok(w >= low - 0.005 && w <= high + 0.005, `${species}: ${w}`); } });
