import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self = globalThis;
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { slice, closed, storeys, planOf, unit, tells, pile, refusal } = await import(F + 'glb-house.js');
const { normPlan, buildHouseEverything } = await import(F + 'planbuild.js');
const { planToStorage, planForm } = await import(F + 'planbuild-format.js');

/* A house as triangles: boxes [x0, y0, z0, x1, y1, z1]. */
const box = ([a, b, c, d, e, f]) => { const q = [[a, b, c], [d, b, c], [d, e, c], [a, e, c], [a, b, f], [d, b, f], [d, e, f], [a, e, f]]; return [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5]].flatMap((t) => t.flatMap((i) => q[i])); };
const wall = (x0, z0, x1, z1, y, h, door) => (door ? [box([x0, y, z0, door[0], y + h, z1]), box([door[1], y, z0, x1, y + h, z1]), box([door[0], y + 2.05, z0, door[1], y + h, z1])].flat() : box([x0, y, z0, x1, y + h, z1]));
/** 8 x 6 m with a wall in the middle, doors in two walls, furniture, a lawn below, and the same again above. */
const floor = (y, h = 2.5) => [box([0, y - 0.2, 0, 8, y, 6]), wall(0, 0, 8, 0.3, y, h, [1, 2]), wall(0, 5.7, 8, 6, y, h), box([0, y, 0, 0.3, y + h, 6]), box([7.7, y, 0, 8, y + h, 6]), box([4.9, y, 0.3, 5.05, y + h, 2]), box([4.9, y, 2.9, 5.05, y + h, 5.7]), box([4.9, y + 2.05, 2, 5.05, y + h, 2.9]), box([1, y, 3, 2.6, y + 0.75, 4])].flat();
const lawn = box([-10, -0.6, -10, 20, -0.5, 16]), one = new Float32Array([...lawn, ...floor(0), ...box([0, 2.5, 0, 8, 2.7, 6])]), two = new Float32Array([...lawn, ...floor(0), ...floor(2.8), ...box([0, 5.3, 0, 8, 5.5, 6])]);

test('rooms are found over the doors, and the lawn, a table and the space inside a wall are none', () => {
  const S = storeys(one); assert.equal(S.length, 1); assert.ok(Math.abs(S[0].floor) < 0.03, 'the floor, not the lawn: ' + S[0].floor); assert.ok(Math.abs(S[0].ceil - 2.5) < 0.03);
  const p = planOf(one); assert.equal(p.rooms.length, 2); const area = (q) => Math.abs(q.reduce((s, [x, z], i) => { const [a, b] = q[(i + 1) % q.length]; return s + x * b - a * z; }, 0) / 2);
  assert.ok(Math.abs(area(p.rooms[0].p) - 4.6 * 5.4) < 1.2 && Math.abs(area(p.rooms[1].p) - 2.65 * 5.4) < 0.9, p.rooms.map((r) => area(r.p)).join()); assert.equal(p.rooms[0].p.length, 4, JSON.stringify(p.rooms[0].p));
  assert.equal(p.walls.length, 5); assert.ok(p.walls.some((w) => Math.abs(w.t - 0.3) < 0.02) && p.walls.some((w) => Math.abs(w.t - 0.15) < 0.02));
});

test('two storeys, each with its rooms and walls', () => {
  const p = planOf(two); assert.equal(p.storeys, 2); assert.deepEqual(p.rooms.map((r) => r.storey).sort(), [0, 0, 1, 1]); assert.ok(Math.abs(p.levels[1].y - 2.8) < 0.03); assert.ok(Math.abs(p.ceiling - 2.5) < 0.06); assert.equal(new Set(p.rooms.map((r) => r.id)).size, 4);
});

test('a large plot under the house hides no storey', () => {
  const plot = box([-40, -0.8, -40, 48, -0.7, 46]), S = storeys(new Float32Array([...plot, ...floor(0), ...floor(2.8), ...box([0, 5.3, 0, 8, 5.5, 6])])); assert.deepEqual(S.map((s) => [Math.round(s.floor * 10) / 10, s.rooms.length]), [[0, 2], [2.8, 2]]);
});

test('solid steps are a stair, as parts of their own or as one part; a shelf, a pile of boxes and a whole house are none', async () => {
  const { steps } = await import(F + 'glb-stairs.js'), step = (i, turn = 0) => new Float32Array(turn ? box([5 - 0.25 * i, 0, 1, 5.25 - 0.25 * i, 0.19 * (i + 1), 2]) : box([4, 0, 1 + 0.25 * i, 4.9, 0.19 * (i + 1), 1.25 + 0.25 * i]));
  const flight = Array.from({ length: 13 }, (_, i) => step(i)), room = new Float32Array(floor(0)), shelf = Array.from({ length: 8 }, (_, i) => new Float32Array(box([1, 0.2 * i, 1, 2, 0.2 * i + 0.02, 1.3]))), one = Float32Array.from(flight.flatMap((p) => [...p]));
  assert.deepEqual(steps([room, ...flight, ...shelf]), new Set(flight)); assert.deepEqual(steps([room, one]), new Set([one])); assert.equal(steps(Array.from({ length: 13 }, (_, i) => step(i, 1))).size, 13);
  assert.equal(steps(flight.slice(0, 4)).size, 0, 'a few steps up to a door'); assert.equal(steps([Float32Array.from([...room, ...one])]).size, 0, 'the house in one part keeps its walls'); assert.equal(steps([]).size, 0);
});

test('an attic under a sloping roof is no storey', () => {
  const A = [-0.4, 5.4, -0.4], B = [8.4, 5.4, -0.4], C = [8.4, 5.4, 6.4], D = [-0.4, 5.4, 6.4], E = [-0.4, 8, 3], G = [8.4, 8, 3], roof = [[A, B, G], [A, G, E], [C, D, E], [C, E, G], [D, A, E], [B, C, G]].flat(2);
  assert.equal(storeys(new Float32Array([...two, ...roof])).length, 2);
});

test('what the file says about a room is used: its name and its area, only inside that room', () => {
  const p = planOf(one, [{ ...tells('floor', { room: 'kitchen', ha_area: 'kok' }), x: 2, y: 0, z: 3 }, { ...tells('Room_Living_room.001'), x: 6.5, y: 0, z: 3 }, { ...tells('Room_Garden'), x: 15, y: 0, z: 3 }, { ...tells('lamp', { ha_entity: 'light.a' }), x: 2, y: 2, z: 3 }]);
  assert.deepEqual(p.rooms.map((r) => [r.nameLabel, r.area_id]), [['Kitchen', 'kok'], ['Living room', undefined]]); assert.equal(p.lights.length, 1);
  assert.equal(tells('Wall.003').room, ''); assert.equal(tells('Floor.001').room, ''); assert.equal(tells('x', { ha_entity: '<img>' }).ent, ''); assert.equal(tells('x', { ha_area: '../a' }).area, '');
});

test('an open shape, no shape and an endless one give no rooms and no error', () => {
  assert.deepEqual(closed([]), []); assert.deepEqual(closed([[0, 0, 5, 0], [5, 0, 5, 5]]), []); assert.deepEqual(closed([[0, 0, 1e5, 0], [0, 1, 1e5, 1e5]]), []); assert.deepEqual(planOf(new Float32Array(0)).rooms, []); assert.deepEqual(planOf(new Float32Array(box([0, 0, 0, 1, 1, 1]))).rooms, []); assert.equal(slice(one, 50).length, 0);
});

test('centimetres, millimetres, inches and feet are understood by the height of the house', () => { assert.deepEqual([6, 600, 6000, 236, 30].map(unit), [1, 0.01, 0.001, 0.0254, 0.3048]); assert.equal(unit(0), 1); });

test('roof and ceiling lamps are put away, a sofa stays whole, walls are cut', () => {
  const L = [{ y: 0, h: 2.5 }, { y: 2.8, h: 2.5 }]; assert.equal(pile([0, 5.2, 0, 8, 8, 6], L), 't'); assert.equal(pile([1, 0, 1, 3, 0.8, 2], L), 's0'); assert.equal(pile([1, 2.8, 1, 3, 3.6, 2], L), 's1'); assert.equal(pile([0, 0, 0, 8, 2.5, 0.3], L), 'c'); assert.equal(pile([0, -3, 0, 8, 6, 6], L), 'c');
});

test('the drawing keeps the model, hides what was drawn, and refuses a file name from outside', async () => {
  const p = planOf(one), shell = { file: 'glb_abcdef12.glb', x: 0, y: 0, z: 0, top: 2.7, levels: p.levels }, plan = normPlan({ use: true, wallList: p.walls, room: p.rooms, roof: 'gableRoof', shell });
  assert.deepEqual(planForm(planToStorage(plan)).shell, plan.shell); assert.equal(normPlan({ shell: { ...shell, file: '../../x.glb' } }).shell, undefined); assert.equal(normPlan({ shell: { ...shell, levels: [] } }).shell, undefined);
  const d = await buildHouseEverything(plan); assert.equal(d.room.length, 2); assert.ok(d.object.length > 4); assert.ok(d.object.every((o) => o.n === 'ground_plot' || o.d.every((q) => q.m === 'shell'))); assert.ok(d.material.shell.hide); assert.ok(!d.object.some((o) => /^(tak|sockel)_/.test(o.n))); assert.equal(d.shell.walls.length, 5);
  const w = d.shell.walls[0], mid = p.walls[0]; assert.ok(Math.abs(w[0] - mid.a[0] - d.shell.x) < 1e-6, 'the model moves with the drawing');
  assert.equal((await buildHouseEverything({ ...plan, shell: undefined })).shell, undefined);
});

test('a room keeps its storey and its height above the floor when the drawing is saved, and what was saved wrong is mended', () => {
  const p = normPlan({ storeys: 2, bodyList: [{ id: 'k1', storeys: 2 }], wallList: [{ a: [0, 0], b: [4, 0], storey: 1 }], room: [{ id: 'a', p: [[0, 0], [4, 0], [4, 4]], storey: 1, floor: 0.3 }, { id: 'b', p: [[0, 0], [4, 0], [4, 4]], storey: 0 }] }), s = planToStorage(p);
  assert.deepEqual(s.rooms.map((r) => [r.floor, r.base]), [[1, 0.3], [0, undefined]]); assert.deepEqual(planForm(s), p);
  const old = { ...s, rooms: s.rooms.map(({ floor, base, ...r }) => ({ ...r, base: floor })) }; assert.deepEqual(planForm(old).room.map((r) => r.storey), [1, 0]); assert.equal(planForm({ ...s, rooms: [{ ...s.rooms[0], floor: undefined, base: 0.5 }] }).room[0].floor, 0.5);
});

test('a packed file says how to unpack it', () => { assert.match(refusal(new Error('THREE.GLTFLoader: No DRACOLoader instance provided.')), /without compression/); assert.equal(refusal(new Error('x')), 'x'); });

/* From here on whole files: made with the exporter, read with convert(), shown with the class the card uses. Nothing is drawn. */
const ctx = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? (s) => ({ width: String(s).length * 20 }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; const elements = {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, c) => { elements[n] = c; } }; globalThis.location ??= new URL('http://localhost/'); globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.localStorage ??= { getItem: () => null, setItem() {} };
globalThis.document ??= { createElement: () => { const x = ctx(); return { width: 0, height: 0, getContext: () => x, style: {}, setAttribute() {}, append() {} }; }, head: { append() {} }, addEventListener() {} };
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } };
const W = '../custom_components/windowlit/www/windowlit/', { THREE } = await import(W + 'overview.js'), { GLTFExporter } = await import(W + 'GLTFExporter.js'), { convert, hang, leafLike } = await import(F + 'glb-house.js'), { Shell, leafState } = await import(F + 'glb-shell.js'), { linkedText } = await import(F + 'lamps-in-file.js');
await import(W + 'windowlit-card.js'); const Card = elements['windowlit-card'].prototype;

const mesh = (tri, colour = 0xffffff, at = [0, 0, 0], extras = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tri.map((v, i) => v - at[i % 3]), 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: colour })); m.position.set(...at); Object.assign(m.userData, extras); return m; };
const LEAF = [1, 0, 0.13, 2, 2.05, 0.17], door = (ent, extras = {}, at = [1, 0, 0.15], b = LEAF) => mesh(box(b), 0x884422, at, { ha_entity: ent, ...extras });
const house = async (...parts) => { const s = new THREE.Scene(); s.add(mesh([...floor(0), ...box([0, 2.5, 0, 8, 2.7, 6])]), ...parts); return new GLTFExporter().parseAsync(s, { binary: true }); };
const st = (ent, state, attributes = {}) => ({ [ent]: { entity_id: ent, state, attributes } });
/** The parts of the card that a door meets, with the card's own way of moving an opening. */
async function show(bytes, states, plan) {
  const file = 'glb_abcdef12.glb', shell = { file, x: 10, y: 0, z: -5, top: 3, levels: plan.levels, walls: [] }, scene = new THREE.Scene();
  const k = { _data: { shell, openings: [], clickable: {} }, _scen: scene, _e: 0, _level: {}, _allMat: [], _meshPerName: {}, _pickGoal: [], _opening: [], _hass: { states }, _glbMemory: new Map([[file, bytes]]), _stat(e) { return this._hass.states[e]; }, _entities() { return (this.ents ||= []); }, _drawNow() {}, _error(w, e) { throw new Error(w + e); }, _message(t) { throw new Error(t); },
    _setOpening: Card._setOpening,
    _apply() { for (const o of this._opening) { o.goal = this._stat(o.ent)?.state === 'on' ? 1 : 0; o.k = o.goal; this._setOpening(o); } } };
  const s = new Shell(k, 0.4); await s.ready; k.s = s; k.set = (x) => { k._hass = { states: { ...k._hass.states, ...x } }; k._apply(); scene.updateMatrixWorld(true); return s.leaves; }; k.set({});
  k.size = (l = s.leaves[0]) => { scene.updateMatrixWorld(true); const b = new THREE.Box3(); for (const m of l.meshes) b.union(new THREE.Box3().setFromObject(m)); return [b.min.x - 10, b.min.y, b.min.z + 5, b.max.x - 10, b.max.y, b.max.z + 5].map((v) => Math.round(v * 100) / 100); };
  return k;
}
const D = 'binary_sensor.front', isDoor = { device_class: 'door' };

test('a door with its origin on the hinge edge swings when the sensor says open, and back', async () => {
  const r = await convert(await house(door(D, { hinge: 'left' }))); assert.deepEqual(r.plan.doors, [{ ent: D, swings: true }]);
  const k = await show(r.bytes, st(D, 'off', isDoor), r.plan), closed = k.size(); assert.deepEqual(closed, LEAF);
  k.set(st(D, 'on', isDoor)); const open = k.size(); assert.ok(open[5] > 1.1 && open[2] > 0.1, 'towards the one who has the hinge to the left: ' + open); assert.ok(open[3] < 1.3); assert.equal(k.s.leaves[0].text || '', '', 'the leaf shows it, no sign');
  k.set(st(D, 'off', isDoor)); assert.deepEqual(k.size(), closed);
});

test('left and right, from the origin or from the front of the part, and a window hung at the top', async () => {
  const to = async (part, c = 'door') => { const r = await convert(await house(part)), k = await show(r.bytes, st(D, 'on', { device_class: c }), r.plan); return k.size(); };
  const right = await to(door(D, { hinge: 'right' })); assert.ok(right[2] < -0.7 && right[3] < 1.3, 'hinge at x 1, seen from the other side: ' + right);
  const front = await to(door(D)); assert.ok(front[5] > 1.1 && front[3] < 1.3, 'only the origin: towards its front, +Z: ' + front);
  const middle = await to(door(D, { hinge: 'right' }, [1.5, 1, 0.15])); assert.ok(middle[5] > 1.1 && middle[0] > 1.7, 'only the side: ' + middle);
  const top = await to(door(D, { hinge: 'top' }, [1.5, 1, 0.15]), 'window'); assert.ok(top[5] > 1 && top[4] > 2 && top[1] > 0.2, 'out at the bottom: ' + top);
  const p = Float32Array.from(box(LEAF)), X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  assert.equal(hang(p, [1.5, 1, 0.15], [X, Y, Z]), null, 'in the middle and nothing said'); assert.equal(hang(p, [1, 0, 0.15], [X, Y, Z], 'none'), null); assert.equal(hang(p, [1, 0, 0.15], [Z, Y, X]), null, 'its front looks along the leaf: which way is not told');
  assert.deepEqual(hang(p, [1, 0, 0.15], [X, [0, 0, -1], Y]), hang(p, [1, 0, 0.15], [X, Y, Z]), 'a file with Z up inside'); assert.equal(hang(Float32Array.from(box([0, 0, 0, 1, 2, 1])), [0, 0, 0], [X, Y, Z]), null, 'not a leaf');
});

test('a door without a hinge stands still, and shows open with colour and a sign', async () => {
  const r = await convert(await house(door(D, {}, [1.5, 1, 0.15]))); assert.deepEqual(r.plan.doors, [{ ent: D, swings: false }]);
  const k = await show(r.bytes, st(D, 'off', isDoor), r.plan), l = k.s.leaves[0], grey = l.meshes[0].material.color.getHex(); assert.equal(l.sign, undefined);
  k.set(st(D, 'on', isDoor)); assert.deepEqual(k.size(), LEAF); assert.equal(l.text, 'Open'); assert.ok(l.sign.visible); assert.notEqual(l.meshes[0].material.color.getHex(), grey);
  k.set(st(D, 'off', isDoor)); assert.equal(l.sign.visible, false); assert.equal(l.meshes[0].material.color.getHex(), grey);
});

test('an open door has one sign: over it when it swings, on it when it stands still, and never wider than its text', async () => {
  const { IsOpenSurfaces } = await import('../custom_components/windowlit/www/windowlit/fn/open-surface.js');
  for (const [extras, at, over] of [[{ hinge: 'left' }, undefined, 1], [{ hinge: 'none' }, [1.5, 1, 0.15], 0]]) {
    const r = await convert(await house(at ? door(D, extras, at) : door(D, extras))), k = await show(r.bytes, st(D, 'unavailable', isDoor), r.plan), l = k.s.leaves[0], far = l.sign; assert.equal(l.text, 'Not responding');
    k.getAttribute = () => '2'; k.set(st(D, 'on', isDoor)); const o = new IsOpenSurfaces(k); o.update(k._hass); assert.equal(o.surfaces.size, over); assert.equal(!!l.text, !over);
    if (!over) { assert.notEqual(l.sign, far, 'a new sign for a shorter text'); assert.equal(l.plate.parent, k.s.g); assert.equal(far.parent.parent, null); }
  }
});

test('a garage door and a blind go up as far as they are open', async () => {
  const G = 'cover.gate', a = { device_class: 'garage' }, r = await convert(await house(door(G, {}, [1.5, 1, 0.15]))), k = await show(r.bytes, st(G, 'closed', { ...a, current_position: 0 }), r.plan); assert.deepEqual(k.size(), LEAF);
  k.set(st(G, 'open', { ...a, current_position: 50 })); const half = k.size(); assert.equal(half[4], 2.05, 'its upper edge stays'); assert.ok(Math.abs(half[1] - 2.05 * 0.93 / 2) < 0.02, String(half));
  k.set(st(G, 'opening', a)); assert.ok(k.size()[1] > 1.85); k.set(st(G, 'closed', a)); assert.deepEqual(k.size(), LEAF);
  k.set(st(G, 'open', { device_class: 'curtain' })); assert.deepEqual(k.size(), LEAF, 'a curtain does not go up'); assert.equal(k.s.leaves[0].text, 'Open');
});

test('a sensor that does not answer or is not in the home is shown as unknown, never as closed', async () => {
  const r = await convert(await house(door(D, { hinge: 'left' }))), k = await show(r.bytes, {}, r.plan), l = k.s.leaves[0], own = l.meshes[0].userData.baseColor.getHex(); assert.equal(l.text, 'Not in Home Assistant'); assert.ok(l.sign.visible); assert.notEqual(l.meshes[0].material.color.getHex(), own);
  k.set(st(D, 'on', isDoor)); const open = k.size(); assert.equal(l.text, ''); assert.equal(l.meshes[0].material.color.getHex(), own);
  k.set(st(D, 'unavailable', isDoor)); assert.deepEqual(k.size(), open, 'left as it was last seen'); assert.equal(l.text, 'Not responding'); k.set(st(D, 'unknown', isDoor)); assert.equal(l.text, 'Unknown state');
  for (const e of ['binary_sensor.a', 'cover.a', 'lock.a']) for (const s of ['unavailable', 'unknown']) assert.equal(leafState(e, { state: s, attributes: { current_position: 0 } }).open, null);
  assert.deepEqual(leafState('lock.a', { state: 'unlocked' }), { open: 0, word: 'Unlocked' }); assert.deepEqual(leafState('lock.a', { state: 'locked' }), { open: 0, word: '' }); assert.deepEqual(leafState('binary_sensor.a', { state: 'on', attributes: { device_class: 'motion' } }), { open: 0, word: '' });
});

test('a tap finds the door before the unseen drawn wall in front of it, not above the cut, and nothing is left when the house goes', async () => {
  const r = await convert(await house(door(D, { hinge: 'left' }))), k = await show(r.bytes, st(D, 'off', isDoor), r.plan), l = k.s.leaves[0], d = k._data; assert.equal(d.clickable[l.name], D); assert.deepEqual(d.openings, [{ ent: D, object: [l.name] }]); assert.deepEqual(k.ents, [D]);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 2.5, 0.3), new THREE.MeshBasicMaterial()); wall.position.set(14, 1.25, -4.85); wall.updateMatrixWorld(true); const hit = (y) => new THREE.Raycaster(new THREE.Vector3(11.5, y, 5), new THREE.Vector3(0, 0, -1)).intersectObjects([wall, ...k._pickGoal], false)[0].object;
  assert.equal(hit(1.5).name, l.name); assert.equal(hit(2.3), wall); k._e = 1; k.s.step(); assert.equal(hit(1.5), wall, 'cut away'); assert.equal(hit(0.5).name, l.name);
  k.s.away(); assert.deepEqual([d.openings, d.clickable, k._opening, k._pickGoal, k._meshPerName], [[], {}, [], [], {}]);
});

test('a file without ha_entity becomes what it was, and a house from before the change has no doors and no errors', async () => {
  const plain = await convert(await house(mesh(box(LEAF), 0x884422, [1, 0, 0.15]))), json = (b) => { const v = new DataView(b); return JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, v.getUint32(12, true)))); }, J = json(plain.bytes);
  assert.deepEqual(plain.plan.doors, []); assert.ok(J.nodes.every((n) => !n.extras)); assert.ok(J.nodes.every((n) => !n.name || /^shell\|(c|t|s0)$/.test(n.name))); assert.equal(linkedText({}, plain.plan), '');
  const k = await show(plain.bytes, {}, plain.plan); assert.deepEqual([k.s.leaves, k._opening, k._pickGoal, k._data.openings, k._data.clickable], [[], [], [], [], {}]); assert.ok(k.s.g.children.length >= 1);
  const sensor = await convert(await house(mesh(box([1, 1, 1, 1.05, 1.05, 1.05]), 1, [1, 1, 1], { ha_entity: 'binary_sensor.motion' }))); assert.deepEqual(sensor.plan.doors, [], 'too small for a door'); assert.equal(leafLike([0, 0, 0, 9, 3, 9], D), false, 'nor a whole house');
});

test('the box says what was linked and what is not in the home', () => {
  const doors = [{ ent: D, swings: true }, { ent: 'binary_sensor.side', swings: false }, { ent: 'cover.gate', swings: false }, { ent: 'binary_sensor.gone', swings: true }], lights = [{ ent: 'light.a' }, { ent: 'light.gone' }], h = { states: { ...st(D, 'off'), ...st('binary_sensor.side', 'on'), ...st('cover.gate', 'closed', { device_class: 'garage' }), ...st('light.a', 'on') } };
  const text = linkedText(h, { doors, lights }); assert.match(text, /doors 3, lamps 1\./); assert.match(text, /Not in Home Assistant: binary_sensor\.gone and light\.gone\./); assert.match(text, /show open with colour and text: 1\./); assert.match(linkedText(null, { doors, lights }), /doors 4, lamps 2\.(?! Not)/);
});
