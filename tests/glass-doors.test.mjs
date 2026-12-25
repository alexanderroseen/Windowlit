/* Glass in a drawn home: a sliding door lets the daylight in as a window does, wherever it stands, and a door without glass never does. What an opening is called, and the
   size of what stands on the roof, whichever name the file gives it. The card itself: glass-doors-card.test.mjs. No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', { THREE, drawn } = await import('./lamp-home.mjs'); await import('./dashboard-page.mjs');
const { buildHouse, daylightGlass, isGlass, normPlan, nameOfOpening } = await import(W + 'fn/planbuild.js'), { planForm, planToStorage } = await import(W + 'fn/planbuild-format.js'), { translateData } = await import(W + 'fn/field-names.js');
const { Balans, normal } = await import(W + 'fn/heat.js'), { sunITheRooms } = await import(W + 'fn/sun-in.js'), { roomAt } = await import(W + 'fn/room-at.js'), { roofMethods } = await import(W + 'fn/drawer-roof.js');

const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], ring = (p, s, storey, more) => p.map((a, i) => ({ id: s + i, a, b: p[(i + 1) % 4], t: 0.2, storey, ...more }));
/* Two rooms side by side, 5 x 4 m each, on one or two floors; b2 is a balcony outside the living room upstairs. The long wall v2 faces south (z = 4) and starts at x = 10. */
const HOME = (openings, more = {}) => ({ v: 1, use: true, ceilHeight: 2.4, storeys: 2, building: { type: 'villa' }, roof: 'flat', bodyList: [{ id: 'k1', storeys: 2, ceilHeight: 2.4, roof: { form: 'flat' } }],
  wallList: [0, 1].flatMap((s) => [...ring(rect(0, 0, 10, 4), s ? 'u' : 'v', s), { id: s ? 'ui' : 'vi', a: [5, 0], b: [5, 4], t: 0.1, storey: s }]),
  room: [0, 1].flatMap((s) => [{ id: 'a' + s, nameLabel: s ? 'Bedroom' : 'Living room', p: rect(0, 0, 5, 4), storey: s }, { id: 'b' + s, nameLabel: s ? 'Study' : 'Hall', p: rect(5, 0, 10, 4), storey: s }]), openings, ...more });
const op = (id, type, wall, pos, more = {}) => ({ id, type, wall, pos, ...more }), panes = (d) => Object.fromEntries(d.room.map((r) => [r.id, r.windowPane]).filter(([, l]) => l.length));

test('a sliding door is glass of the room inside, on both floors, as a window is', async () => {
  const d = await drawn(HOME([op('g', 'slidingDoor', 'v2', 7.5), op('w', 'windowPane', 'v2', 2.5), op('h', 'slidingDoor', 'u2', 7.5), op('x', 'windowPane', 'u2', 2.5)]));
  assert.deepEqual(panes(d), { a0: ['glas_g', 'dorr_g'], b0: ['fonster_w'], a1: ['glas_h', 'dorr_h'], b1: ['fonster_x'] });
  for (const n of daylightGlass(d)) assert.ok(d.object.find((o) => o.n === n).d.some((p) => isGlass(d.material, p)), n);
});
test('the material decides: a glazed section and a shape of its own count, a door and a garage door never do', async () => {
  const d = await drawn(HOME([op('p', 'glazing', 'v2', 7), op('f', 'free', 'v2', 2.5), op('d', 'door', 'v0', 2), op('port', 'garageDoor', 'v0', 7), op('i', 'door', 'vi', 2)]));
  assert.deepEqual(panes(d), { a0: ['fonster_p'], b0: ['fonster_f'] }); assert.ok(!isGlass(d.material, { m: 'frame' }) && !isGlass(d.material, { m: 'door' }) && !isGlass(d.material, { m: 'unknown' }) && !isGlass(null, { m: 'glass' }));
});
test('glass between two rooms lets no daylight in; a balcony door belongs to the room inside, whichever side it is drawn from', async () => {
  const inner = await drawn(HOME([op('i', 'slidingDoor', 'vi', 2), op('j', 'windowPane', 'ui', 2)])); assert.deepEqual(panes(inner), {}); assert.equal(daylightGlass(inner).size, 0);
  for (const turned of [false, true]) {
    const p = HOME([op('g', 'slidingDoor', 'u2', turned ? 2.5 : 7.5)]); p.room.push({ id: 'balcony', nameLabel: 'Balcony', type: 'balcony', p: rect(0, 4, 5, 6), storey: 1 });
    if (turned) { const w = p.wallList.find((q) => q.id === 'u2'); [w.a, w.b] = [w.b, w.a]; }
    const d = await drawn(p); assert.deepEqual(panes(d), { a1: ['glas_g', 'dorr_g'] }); assert.equal(nameOfOpening(d, 'dorr_g'), 'Door between Bedroom and Balcony');
  }
});
test('a room on posts is outdoors: the glass towards it belongs to the house', async () => {
  const p = HOME([op('g', 'slidingDoor', 'v2', 7.5), op('w', 'windowPane', 'v2', 6)]); p.bodyList.push({ id: 'k2', type: 'patioRoof', open: true, storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } });
  p.wallList.push(...ring(rect(0, 4, 5, 7), 'c', 0, { body: 'k2' }).slice(1)); p.room.push({ id: 'patio', nameLabel: 'Patio', p: rect(0, 4, 5, 7), storey: 0, body: 'k2' });
  assert.deepEqual(panes(await drawn(p)), { a0: ['fonster_w', 'glas_g', 'dorr_g'] });
});
test('a drawing that was saved before, in either form, gives the same glass', async () => {
  const p = HOME([op('g', 'slidingDoor', 'v2', 7.5), op('w', 'windowPane', 'v2', 2.5)]), now = panes(await drawn(p)), v2 = JSON.parse(JSON.stringify(planToStorage({ ...p, bodyList: [{ ...p.bodyList[0], roof: { form: 'gableRoof', slope: 30, parts: [{ id: 's', type: 'chimney', x: 4, z: 2, b: 0.6, d: 0.6 }] } }], roof: 'gableRoof' })));
  assert.ok(v2.walls); assert.deepEqual(panes(await drawn(planForm(v2))), now);
  const old = { v: 1, anvand: true, takhojd: 2.4, vaningar: 2, tak: 'platt', vaggar: p.wallList.map(({ storey, ...w }) => ({ ...w, van: storey })), rum: p.room.map((r) => ({ id: r.id, namn: r.nameLabel, p: r.p, van: r.storey })), oppningar: [{ id: 'w', typ: 'fonster', vagg: 'v2', pos: 2.5 }, { id: 'd', typ: 'dorr', vagg: 'v0', pos: 2 }] };
  assert.deepEqual(panes(await drawn(translateData(old))), { b0: ['fonster_w'] });
});

// ---------- the sun ----------
const GEO = { lat: 59.3, lon: 18.1 }, DAY = new Date(2026, 5, 21, 12);
async function card(openings) {
  const d = await drawn(HOME(openings)), box = new Map(), v = new THREE.Vector3();
  for (const o of d.object) { const b = new THREE.Box3(); for (const { p } of o.d) for (let i = 0; i < p.length; i += 3) b.expandByPoint(v.set(p[i] / 100, p[i + 1] / 100, p[i + 2] / 100)); box.set(o.n, b); }
  return { _data: d, _room: d.room, _roomGroup: Object.fromEntries(d.roomGroups.flatMap((g) => g.room.map((r) => [r, g]))), _fmStorage: {}, _config: {}, _entMesh: new Map(), _pickGoal: [], _meshPerName: {}, _entConn: {}, shadowRoot: { activeElement: null }, isAdmin: () => true, _hass: { language: 'en', states: {} },
    _objBox: () => box, _roomAt: (x, z, y) => roomAt(d.room, x, z, { y }), _itemsMiddle: () => null, _entRoom: () => null, _entRegion: () => null };
}
const heat = async (openings) => { const b = new Balans({ k: await card(openings), notify() {}, middle: () => null }); b.show = b.showStatus = () => {}; b.active = true; b.v = normal({}); b.tally(); await b.simulate1(b.simNr = 1); assert.equal(b.simError, undefined); return b.sim.filter((q) => q.room === 'a0'); };
const SIZE = { width: 2.4, height: 2.1, sill: 0 };
test('the heat balance counts the sun through a sliding door as through a window of that size, and none through a door', async () => {
  const [door, slides, pane, inner] = [await heat([op('g', 'door', 'v2', 7.5, SIZE)]), await heat([op('g', 'slidingDoor', 'v2', 7.5, SIZE)]), await heat([op('g', 'windowPane', 'v2', 7.5, SIZE)]), await heat([op('g', 'slidingDoor', 'vi', 2)])], sum = (l) => l.reduce((s, q) => s + q.sun, 0);
  assert.equal(sum(door), 0); assert.ok(sum(pane) > 100, String(sum(pane))); assert.ok(sum(slides) > sum(pane) * 0.7 && sum(slides) <= sum(pane), `${sum(slides)} of ${sum(pane)}: only the frame is in the way`);
  assert.ok(door.every((q) => q.fonDist === Infinity)); assert.ok(inner.every((q) => q.fonDist === Infinity && q.sun === 0)); slides.forEach((q, i) => assert.ok(Math.abs(q.fonDist - pane[i].fonDist) < 0.15, `${q.fonDist} ${pane[i].fonDist}`));
});
test('Sun in the rooms: the same hours through a sliding door as through a window, and a door adds none', async () => {
  const hours = async (...o) => (await sunITheRooms(await card(o.map((type) => op('g', type, 'v2', 7.5, SIZE))), DAY, GEO, async () => true)).find((q) => q.id === 'a0').per.map((p) => `${p.start.toISOString()} ${p.end.toISOString()}`), sum = (l) => l.reduce((s, q) => s + (new Date(q.split(' ')[1]) - new Date(q.split(' ')[0])) / 36e5, 0);
  // Between two floors there is a joint of 4 cm in the drawn walls, so a room without any opening is not quite dark: what counts is what the opening adds.
  const [none, door, slides, pane] = [await hours(), await hours('door'), await hours('slidingDoor'), await hours('windowPane')]; assert.deepEqual(door, none); assert.ok(sum(pane) - sum(none) > 3, `${sum(pane)} ${sum(none)}`); assert.deepEqual(slides, pane);
});

// ---------- names ----------
test('an opening is called by its rooms', async () => {
  const d = await drawn(HOME([op('i', 'door', 'vi', 2), op('d', 'door', 'v0', 7), op('g', 'slidingDoor', 'v2', 7.5), op('w', 'windowPane', 'v2', 2.5), op('port', 'garageDoor', 'u0', 2)]));
  assert.deepEqual(['dorr_i', 'dorr_d', 'dorr_g', 'glas_g', 'fonster_w', 'garageport_port'].map((n) => nameOfOpening(d, n)), ['Door between Living room and Hall', 'Door in Hall', 'Door in Living room', 'Door in Living room', 'Window in Hall', 'Garage door in Bedroom']);
  for (const n of ['vagg_v0', 'dorr_nowhere', 'constructor', 'toString']) assert.equal(nameOfOpening(d, n), ''); assert.equal(nameOfOpening(null, 'dorr_i'), ''); assert.equal(nameOfOpening({ room: [] }, 'dorr_1'), '');
  assert.equal(nameOfOpening(buildHouse(HOME([op('i', 'door', 'vi', 2)], { room: [] })), 'dorr_i'), 'Door', 'walls without rooms');
});

// ---------- what stands on the roof ----------
const field = (part) => { // the panel The roof with this part on it: what its two fields say
  const plan = normPlan(HOME([], { roof: 'gableRoof', bodyList: [{ id: 'k1', storeys: 2, ceilHeight: 2.4, roof: { form: 'gableRoof', slope: 27, parts: [part] } }] })), k = plan.bodyList[0], el = {};
  roofMethods.krRoofPanel.call({ plan, krActive: () => k, krValues: () => k, krDrawer: () => [0, 0, 10, 4], krName: () => 'House', krRow: () => '' }, el); assert.ok(!/NaN|undefined/.test(el.innerHTML), JSON.stringify(part));
  return [...el.innerHTML.matchAll(/data-krf="d-([bd])-s1" inputmode="decimal" value="([^"]*)"/g)].map((q) => Number(q[2].replace(',', '.')));
};
test('a chimney, a dormer and a roof window keep their size with either name for the width, and never show NaN', () => {
  for (const [type, std] of [['chimney', [0.6, 0.6]], ['skylight', [0.8, 1.2]], ['dormer', [1.5, 1.2]]]) {
    const at = { id: 's1', type, x: 4, z: 2 };
    assert.deepEqual(field({ ...at, b: 0.9, d: 1.1 }), [0.9, 1.1]); assert.deepEqual(field({ ...at, w: 0.9, d: 1.1 }), [0.9, 1.1]); assert.deepEqual(field({ ...at, w: 2, b: 0.9, d: 1.1 }), [0.9, 1.1]);
    assert.deepEqual(field(at), std); for (const bad of [null, '', 'wide', NaN, {}]) assert.deepEqual(field({ ...at, b: bad, d: bad }), std, String(bad));
  }
});
test('the villa among the example homes, and a file saved from it, have a chimney of 0.6 m', () => {
  const villa = JSON.parse(fs.readFileSync(new URL(W + 'demo_homes/villa-1-storey.json', import.meta.url), 'utf8')), part = (p) => p.bodyList[0].roof.parts[0], whole = { id: 's1', type: 'chimney', x: 4, z: 3, d: 0.6, b: 0.6 };
  assert.deepEqual(part(normPlan(villa)), whole); const saved = JSON.parse(JSON.stringify(planToStorage(villa))); assert.deepEqual([part({ bodyList: saved.bodies }).w, part({ bodyList: saved.bodies }).b], [0.6, undefined]); assert.deepEqual(part(planForm(saved)), whole);
  assert.deepEqual(planForm(JSON.parse(JSON.stringify(planToStorage(planForm(saved))))), planForm(saved), 'and nothing changes the next time');
});
