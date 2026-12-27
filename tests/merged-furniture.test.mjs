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
    const m = o.material, p = o.geometry.attributes.position, q = o.geometry.attributes.normal, paint = o.material.vertexColors && o.geometry.attributes.color, tone = new THREE.Color();
    const kind = [m.type, m.opacity, m.side, m.polygonOffsetFactor, m.customProgramCacheKey(), (m.clippingPlanes || []).map((c) => [...c.normal, c.constant].join()).join(';'), o.castShadow, o.receiveShadow, o.renderOrder].join('|');
    for (let i = 0; i < p.count; i += 3) {
      const at = [0, 1, 2].map((j) => { v.fromBufferAttribute(p, i + j).applyMatrix4(o.matrixWorld); n.fromBufferAttribute(q, i + j).applyMatrix3(nm); return [...v, ...n].map((x) => (Math.round(x * 1e4) / 1e4 + 0).toFixed(4)).join(); });
      if (at[0] === at[1] && at[1] === at[2]) continue;   // no surface: never seen
      tone.copy(m.color); if (paint) { const c = [0, 1, 2].map((j) => [paint.getX(i + j), paint.getY(i + j), paint.getZ(i + j)].join()); assert.ok(c[0] === c[1] && c[1] === c[2], 'one colour in each triangle'); tone.multiply(new THREE.Color().fromBufferAttribute(paint, i)); }
      const key = kind + '|' + tone.getHex() + '#' + at.join('/'); triangles.set(key, (triangles.get(key) || 0) + 1);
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
  assert.equal(before.calls, k._pickGoal.length); assert.equal(after.calls, 2, 'one per structure');
});
const smooth = (k) => { for (const m of k._allMat) { delete m.surfaceHook; delete m.onBeforeCompile; delete m.customProgramCacheKey; } return k; };
test('without a structure all colours share one mesh, and each part keeps its colour', () => {
  const k = smooth(home()), before = picture(k); assert.ok(new Set(k._allMat.map((m) => m.color.getHex())).size > 1);
  collect(k); const after = picture(k); alike(after, before); assert.equal(after.calls, 1);
});
test('a lamp that is lit is drawn by itself, and the furniture is not built again for it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const lamps = (k) => { for (let i = 0; i < 4; i++) { const m = new THREE.MeshLambertMaterial({ color: 0xf4eccb, side: THREE.DoubleSide }), o = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2).toNonIndexed(), m); o.name = `lampa_${i}`; o.position.set(i, 2, 1); k._scen.children[0].add(o); k._allMat.push(m); k._pickGoal.push(o); (k._lamps ||= []).push({ m }); } return k; };
  const k = lamps(smooth(home())), plain = lamps(smooth(home())); collect(k); assert.equal(picture(k).calls, 2);
  const mesh = (x) => x._scen.children[0].children.filter((o) => o.name === 'samlat_' && o.geometry.attributes.position.count > 1000)[0], big = mesh(k); assert.ok(big);
  for (const x of [k, plain]) { const m = x._lamps[1].m; m.emissive.set(0xffcc88); m.emissiveIntensity = 0.8; x._drawNow(); }
  alike(picture(k), picture(plain), 'next frame'); assert.equal(picture(k).calls, 3);
  t.mock.timers.tick(600); alike(picture(k), picture(plain), 'joined'); assert.equal(picture(k).calls, 3); assert.equal(mesh(k), big, 'the furniture is the same mesh');
  for (const x of [k, plain]) { const m = x._lamps[1].m; m.emissive.set(0); m.emissiveIntensity = 1; x._drawNow(); }
  t.mock.timers.tick(600); alike(picture(k), picture(plain), 'off again'); assert.equal(picture(k).calls, 2);
});
test('a material that two things share, or one drawn in a way of its own, stays as it is', () => {
  const k = smooth(home()), [a, b] = [k._meshPerName.fm_chair1[0], k._meshPerName.fm_chair2[0]], own = k._meshPerName.fm_chair3[0]; b.material = a.material; own.material.onBeforeCompile = () => {};
  collect(k); assert.ok(a.material.visible && own.material.visible);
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
test('the screensaver fades what is outside the plot, and the furniture is still drawn as one', async () => {
  const { fade } = await import(W + 'fn/idle-board.js');
  const dress = (k, all, U) => { k._scen.traverse((o) => { if (o.isMesh && !all.has(o.material)) all.set(o.material, fade(o.material, U, 0.6, false, false, o.name === 'fm_table1', all)); }); };
  const k = home(), plain = home(), U = { sgN: { value: 0 } }, all = new Map(), all2 = new Map(), first = picture(plain);
  collect(k); dress(k, all, U); collect(k); dress(plain, all2, U);
  alike(picture(k), picture(plain), 'faded'); assert.ok(picture(k).calls <= 4, picture(k).calls + ' calls');
  const joined = () => { const l = []; k._scen.traverse((o) => { if (/^samlat_/.test(o.name)) l.push(o.material); }); return l; }, had = joined().length;
  assert.ok(had && joined().every((m) => m.faded && all.has(m)));
  const s = { uniforms: {}, vertexShader: '', fragmentShader: '' }; joined()[0].onBeforeCompile(s); assert.equal(s.uniforms.sgN, U.sgN, 'the copy follows the same plot');
  k._pSam.apart(); assert.equal([...all.keys()].length, k._allMat.length, 'nothing is kept of what was taken away'); alike(picture(k), picture(plain), 'apart'); k._pSam.off = false; collect(k);
  for (const undo of all.values()) undo(); alike(picture(k), first, 'awake'); collect(k); alike(picture(k), first, 'awake and joined'); assert.equal(picture(k).calls, 2);
});
test('the lines a theme draws on the furniture do not make every part a draw call of its own', () => {
  const k = home(), lines = () => { for (const m of k._pickGoal) { const l = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial()); l.name = 'look_edge'; m.add(l); } };
  collect(k); const joined = picture(k); lines(); collect(k); alike(picture(k), joined, 'with lines'); assert.equal(picture(k).calls, joined.calls);
  const own = new THREE.Object3D(); own.name = 'something else'; k._pickGoal[0].add(own); collect(k); assert.equal(k._pickGoal[0].material.visible, true, 'a part that carries something else is by itself, as before');
});
test('the lines of a drawing go on the parts of the furniture and not on the joined mesh as well', async () => {
  const { drawnTwice } = await import(W + 'fn/scene-look.js'), k = home(); assert.equal(drawnTwice(k).size, 0, 'nothing is joined yet');
  collect(k); const joined = [...k._pSam.groups.values()]; assert.ok(joined.length); assert.deepEqual([...drawnTwice(k)], joined.map((g) => g.me));
  joined[0].it[0].m.name = 'dack_1'; assert.ok(!drawnTwice(k).has(joined[0].me), 'a deck gets its lines from the joined mesh only');
});
