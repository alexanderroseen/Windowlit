import test from 'node:test';
import assert from 'node:assert/strict';

// Furniture is drawn as one mesh per colour. The picture must be the same as when every part was drawn by itself: here every triangle that
// reaches the graphics card is compared, with its place, normal, material and shadow, before and after.
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
globalThis.location ??= new URL('http://localhost/');
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const W = '../custom_components/windowlit/www/windowlit/';
const THREE = await import(W + 'three.module.min.js');
const { buildObject } = await import(W + 'fn/kit.js');
const { collect } = await import(W + 'fn/merged-meshes.js');
const { StoreyClip } = await import(W + 'fn/floors.js');
const { snitt, snittAv } = await import(W + 'fn/section-cut.js');

const CHAIR = { type: 'chair', nameLabel: 'Chair', y: 0, m: [45, 50, 85], f: ['#8a6a4a', '#d8d2c4'] };
const ITEMS = { fm_chair1: { ...CHAIR, x: 1, z: 1 }, fm_chair2: { ...CHAIR, x: 2, z: 1, aimDir: 90 }, fm_chair3: { ...CHAIR, x: 3, z: 1, aimDir: 180 }, fm_table1: { type: 'diningTable', nameLabel: 'Table', x: 2, z: 2, y: 0, m: [140, 80, 74], f: ['#8a6a4a', '#8a6a4a'] },
  fm_upper1: { ...CHAIR, x: 1, z: 1, y: 2.8 } };

function home() {
  const scen = new THREE.Scene(), house = new THREE.Group(); scen.add(house);
  const k = { _scen: scen, _allMat: [], _pickGoal: [], _meshPerName: {}, _displayMode: 1, _renderer: {}, _cam: new THREE.PerspectiveCamera(), _room: [{ box: [0, 0, 6, 5] }], frames: 0, _drawNow() { this.frames++; } };
  for (const [id, f] of Object.entries(ITEMS)) {
    const { o, material } = buildObject(id, f);
    for (const part of o.d) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(part.p.map((v) => v / 100), 3)); g.setIndex(part.i);
      const flat = g.toNonIndexed(); flat.computeVertexNormals();
      const m = new THREE.MeshLambertMaterial({ color: material[part.m].c, side: THREE.DoubleSide });
      m.userData.nameLabel = part.m; m.userData.baseColor = new THREE.Color(material[part.m].c);
      m.onBeforeCompile = () => {}; m.customProgramCacheKey = () => 'structure'; m.surfaceHook = [m.onBeforeCompile, m.customProgramCacheKey];
      const mesh = new THREE.Mesh(flat, m); mesh.name = id; mesh.castShadow = mesh.receiveShadow = true;
      house.add(mesh); k._allMat.push(m); k._pickGoal.push(mesh); (k._meshPerName[id] ||= []).push(mesh);
    }
  }
  return k;
}
/** What is drawn: { triangle with its look: how many times }, and how many draw calls it takes. */
function picture(k) {
  const triangles = new Map(), v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(); let calls = 0;
  k._scen.updateMatrixWorld(true);
  k._scen.traverseVisible((o) => {
    if (!o.isMesh || !o.material.visible) return;
    calls++; nm.getNormalMatrix(o.matrixWorld);
    const m = o.material, p = o.geometry.attributes.position, q = o.geometry.attributes.normal;
    const kind = [m.type, m.color.getHex(), m.opacity, m.side, m.polygonOffsetFactor, m.customProgramCacheKey(), (m.clippingPlanes || []).map((c) => [...c.normal, c.constant].join()).join(';'), o.castShadow, o.receiveShadow, o.renderOrder].join('|');
    for (let i = 0; i < p.count; i += 3) {
      const at = [0, 1, 2].map((j) => { v.fromBufferAttribute(p, i + j).applyMatrix4(o.matrixWorld); n.fromBufferAttribute(q, i + j).applyMatrix3(nm); return [...v, ...n].map((x) => (Math.round(x * 1e4) / 1e4 + 0).toFixed(4)).join(); });
      if (at[0] === at[1] && at[1] === at[2]) continue;   // no surface: never seen
      const key = kind + '#' + at.join('/'); triangles.set(key, (triangles.get(key) || 0) + 1);
    }
  });
  return { triangles: Object.fromEntries([...triangles].sort()), calls };
}
function alike(a, b, why) {
  const differ = [...new Set([...Object.keys(a.triangles), ...Object.keys(b.triangles)])].filter((k) => a.triangles[k] !== b.triangles[k]);
  assert.equal(differ.length, 0, `${why || 'the picture'}: ${differ.length} triangles differ, for example ${differ[0]}`);
}

test('the same triangles in far fewer draw calls', () => {
  const k = home(), before = picture(k); collect(k); const after = picture(k);
  alike(after, before); assert.ok(Object.keys(before.triangles).length > 300);
  assert.equal(before.calls, k._pickGoal.length); assert.equal(after.calls, 2, 'one per colour');
});
test('a tap still reaches the piece itself', () => {
  const k = home(); collect(k); k._scen.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(2, 5, 2), new THREE.Vector3(0, -1, 0));
  assert.deepEqual([...new Set(ray.intersectObjects(k._scen.children, true).map((h) => h.object.name))], ['fm_table1']);
});
for (const [what, change] of Object.entries({
  moved: (ms) => ms.forEach((m) => { m.position.x += 0.5; }), turned: (ms) => ms.forEach((m) => { m.rotation.y = 0.4; }), hidden: (ms) => ms.forEach((m) => { m.visible = false; }),
  recoloured: (ms) => ms.forEach((m) => { m.material.color.set(0x123456); }), 'given another material': (ms) => ms.forEach((m) => { m.material = m.material.clone(); m.material.color.set(0x654321); }),
  'lifted off a rug': (ms) => ms.forEach((m) => { m.material.polygonOffsetFactor = -3; }), 'taken away': (ms) => ms.forEach((m) => m.removeFromParent()),
})) test(`a piece that is ${what} is right in the very next frame and when it has joined the others again`, async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const k = home(), plain = home(); collect(k); k._drawNow();
  change(k._meshPerName.fm_chair2); change(plain._meshPerName.fm_chair2);
  k._drawNow(); alike(picture(k), picture(plain), 'next frame');
  t.mock.timers.tick(600); alike(picture(k), picture(plain), 'joined again');
  assert.ok(picture(k).calls <= 4);
});
test('one storey at a time cuts the furniture as before, also after a piece has moved, and leaves no cut behind', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const k = home(), plain = home(); collect(k); const clips = [k, plain].map((x) => new StoreyClip(x));
  for (const c of clips) c.update({ n: 2, h: 2.7 }, 0);
  k._drawNow(); alike(picture(k), picture(plain), 'cut');
  t.mock.timers.tick(600); alike(picture(k), picture(plain), 'cut and joined'); assert.equal(picture(k).calls, 2);
  for (const x of [k, plain]) { x._meshPerName.fm_chair1.forEach((m) => { m.position.z += 1; }); x._drawNow(); }
  t.mock.timers.tick(600); for (const c of clips) c.update(null, -1);
  k._drawNow(); alike(picture(k), picture(plain), 'whole house'); t.mock.timers.tick(600); alike(picture(k), picture(plain), 'whole house, joined');
});
test('the cut-open picture and the 3D file get every piece by itself', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const k = home(), plain = home(); collect(k);
  for (const x of [k, plain]) snitt(x, { h: 0.6, hus: [0, 0, 6, 5] });
  alike(picture(k), picture(plain), 'cut open'); assert.equal(k._snitt.caps.length, plain._snitt.caps.length);
  t.mock.timers.tick(600); alike(picture(k), picture(plain), 'stays apart while the pictures are taken');
  for (const x of [k, plain]) snittAv(x);
  t.mock.timers.tick(600); alike(picture(k), picture(plain), 'joined again'); assert.equal(picture(k).calls, 2);
});
test('glass and curtains are left alone, and a hundred changes leave nothing behind', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const k = home(); k._meshPerName.fm_chair1[0].material.transparent = true; k._meshPerName.fm_chair2[0].userData.r = 'q2';
  collect(k); assert.ok(k._meshPerName.fm_chair1[0].material.visible && k._meshPerName.fm_chair2[0].material.visible);
  const count = () => [k._allMat.length, k._scen.children[0].children.length], first = count();
  for (let i = 0; i < 100; i++) { k._meshPerName.fm_chair3[0].position.x = i % 2; k._drawNow(); t.mock.timers.tick(600); }
  assert.deepEqual(count(), first);
});
