/* The heat balance in any home: what a room is used for, the best wall for the sensor along the real outline and on every floor, the first sensor, which rooms the
   average counts, and what is said when nobody knows what heats a room. Every example home, an L, a slanting wall, two floors, °F. No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', { THREE, cachedDrawing } = await import('./lamp-home.mjs'), drawn = cachedDrawing(); await import('./dashboard-page.mjs');
const { Balans, edgesOf, heatFor, middleOf, normal } = await import(W + 'fn/heat.js'), { isLivedIn, roomUses } = await import(W + 'fn/room-use.js'), sensors = (await import(W + 'fn/sensors.js')).default, kit = await import(W + 'fn/kit.js');
const { translateData } = await import(W + 'fn/field-names.js'), { roomAt } = await import(W + 'fn/room-at.js'), { check } = await import(W + 'fn/plan-check.js'), { DRAWN_CENTRE } = await import(W + 'fn/planbuild.js'), { within } = await import(W + 'fn/ground-height.js');
const file = (f) => JSON.parse(fs.readFileSync(new URL(W + 'demo_homes/' + f + '.json', import.meta.url), 'utf8'));
const shift = (p) => { const pts = [...p.wallList.flatMap((w) => [w.a, w.b]), ...p.room.flatMap((r) => r.p)], mid = (c) => (Math.min(...pts.map((q) => q[c])) + Math.max(...pts.map((q) => q[c]))) / 2; return [DRAWN_CENTRE[0] - mid(0), DRAWN_CENTRE[1] - mid(1)]; };

/** The heat balance on a home. means: { room: °C over a week }, about: the home's own file, saved: what is stored, items: furniture in the coordinates of the drawing. */
async function balance(plan, { means = {}, about = null, saved = {}, items = {}, unit = '°C' } = {}) {
  const [dx, dz] = plan.wallList && plan.wallList.length ? shift(plan) : [0, 0], layer = kit.normLayer(Object.fromEntries(Object.entries(items).map(([id, f]) => [id, { ...f, x: f.x + dx, z: f.z + dz }]))); await kit.templates(layer);
  let d = await drawn(plan); d = kit.layerOn(d, layer).d; if (about) Object.assign(d.surroundings, about);
  for (const g of d.roomGroups) if (g.id in means) g.temp = 'sensor.' + g.id;
  const box = new Map(), v = new THREE.Vector3(); for (const o of d.object) { const b = new THREE.Box3(); for (const { p } of o.d || []) for (let i = 0; i < p.length; i += 3) b.expandByPoint(v.set(p[i] / 100, p[i + 1] / 100, p[i + 2] / 100)); if (!b.isEmpty()) box.set(o.n, b); }
  const store = { ...saved }, said = [], flights = [];
  const k = { _data: d, _room: d.room.map((r) => ({ ...r })), _roomGroup: Object.fromEntries(d.roomGroups.flatMap((g) => g.room.map((r) => [r, g]))), _fmStorage: layer, _config: {}, _entMesh: new Map(), _pickGoal: [], _meshPerName: {}, _entConn: {}, shadowRoot: { activeElement: null }, isAdmin: () => true,
    _hass: { language: 'en', locale: { language: 'en' }, states: {}, config: { unit_system: { temperature: unit } } }, _objBox: () => box, _roomAt: (x, z, y) => roomAt(d.room, x, z, { y }), _itemsMiddle: (n) => (box.has(n) ? box.get(n).getCenter(new THREE.Vector3()) : null), _entRoom: () => null, _entRegion: () => null, _flyTo: (...a) => flights.push(a), _others: async (_, f) => { f(store); return store; } };
  const b = new Balans({ k, notify: (t) => said.push(t), middle: () => null }); b.show = () => b.draw(); b.showStatus = () => {}; b.active = true; b.status = 'ok'; b.v = normal(structuredClone(saved));
  const now = Date.now(); b.st = Object.fromEntries(Object.entries(means).map(([id, m]) => [id, Array.from({ length: 24 * 7 }, (_, h) => ({ t: now - h * 36e5, m }))])); b.tally(); b.draw();
  const press = (act, i = 0) => { const el = document.createElement('button'); el.dataset.act = act; el.dataset.i = String(i); b.el.appendChild(el); return b.click({ target: { closest: () => el } }); };
  return { b, k, d, store, said, flights, press, dx, dz, sun: async () => { await b.simulate1(b.simNr = (b.simNr || 0) + 1); assert.equal(b.simError, undefined); return b; }, x: (id) => b.room.find((r) => r.gr.id === id), use: () => Object.fromEntries(Object.entries(roomUses(k)).map(([id, u]) => [id, u.use])) };
}
const example = (f, o = {}) => { const p = file(f), x = translateData(structuredClone(p)), plan = Array.isArray(x.wallList) ? x : check(x).plan; return balance(plan, { items: Object.fromEntries((p.furniture || []).map((u, i) => ['fm_demo' + String(i).padStart(3, '0'), { type: u.type, nameLabel: u.name, x: u.x, z: u.z, y: u.y || 0, aimDir: u.aimDir || 0, m: u.m, f: u.f }])), ...o }); };
const CATALOG = JSON.parse(fs.readFileSync(new URL(W + 'fn/catalog.json', import.meta.url), 'utf8')).types, thing = (type, x, z, more = {}) => ({ type, nameLabel: type, x, z, y: 0, aimDir: 0, m: CATALOG[type].m, f: CATALOG[type].f, ...more });

const wall = (id, a, b, storey = 0, t = 0.2) => ({ id, a, b, t, storey }), ring = (p, s, storey) => p.map((a, i) => wall(s + i, a, p[(i + 1) % p.length], storey)), room = (id, nameLabel, p, more = {}) => ({ id, nameLabel, p, storey: 0, ...more }), rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
const HOME = (o) => ({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, roof: 'flat', bodyList: [{ id: 'k1', storeys: o.storeys || 1, ceilHeight: 2.4, roof: { form: 'flat' } }], openings: [], ...o });
/* An L: the living room goes round the study. */
const L = [[0, 0], [10, 0], [10, 4], [5, 4], [5, 9], [0, 9]], STUDY = rect(5, 4, 10, 9), ELL = (o = {}) => HOME({ wallList: [...ring(rect(0, 0, 10, 9), 'v', 0), wall('i1', [5, 4], [10, 4]), wall('i2', [5, 4], [5, 9])], room: [room('a', 'Living room', L), room('b', 'Hall', STUDY)], ...o });
const inRoom = (d, q) => within(q.x, q.z, d.room.find((r) => r.id === q.room).poly);

// ---------- what a room is used for ----------
test('the example homes: every room has its use', async () => {
  assert.deepEqual((await example('flat-2-rooms')).use(), { living_room_kitchen: 'living', bedroom: 'bedroom', bathroom: 'bath', hall: 'hall', balcony: 'outdoors' });
  assert.deepEqual((await example('flat-two-levels')).use(), { stairs_0: 'stairs', stairs_1: 'stairs', living_room_kitchen: 'living', bedroom: 'bedroom', balcony: 'outdoors' });
  const v = (await example('villa-1-storey')).use(); assert.deepEqual([v.living_room, v.kitchen, v.bathroom, v.hall, v.bedroom, v.garage, v.shed], ['living', 'kitchen', 'bath', 'hall', 'bedroom', 'garage', 'storage']); assert.ok(!isLivedIn({ use: v.children_room }));
});
test('names: whole rooms, two rooms in one, and words that only look alike', async () => {
  const names = { 'Vardagsrum med kök': 'living', 'Kök och matplats': 'kitchen', 'Kök/matsal': 'living', 'Kök och tvätt': 'kitchen', Tvättstuga: 'laundry', Matsal: 'living', Allrum: 'living', 'TV-rum': 'living', Relax: 'relax', Kontor: 'office', Förråd: 'storage', Cykelbod: 'storage', Shed: 'storage', Workshop: 'storage', Garage: 'garage', Carport: 'outdoors', Terrace: 'outdoors', Bastu: 'sauna', Trapphus: 'stairs', WC: 'bath', 'Room 7': null };
  const { k } = await balance(HOME({ wallList: ring(rect(0, 0, 8, 6), 'v', 0), room: [room('a', 'A', rect(0, 0, 8, 6))] })), r = k._data.room[0];
  for (const [name, use] of Object.entries(names)) { r.nameLabel = name; assert.equal(roomUses(k).a.use, use, name); }
});
test('a name goes before the furniture, the furniture answers when the name does not, and only in its own room', async () => {
  const plan = (n) => HOME({ wallList: [...ring(rect(0, 0, 8, 6), 'v', 0), wall('i', [4, 0], [4, 6])], room: [room('a', n, rect(0, 0, 4, 6)), room('b', 'Room 2', rect(4, 0, 8, 6))] });
  const items = { fm_sofa1: thing('sofa', 2, 3), fm_bed01: thing('bed', 6, 3) };
  assert.deepEqual((await balance(plan('Room 1'), { items })).use(), { a: 'living', b: 'bedroom' }); assert.deepEqual((await balance(plan('Hall'), { items })).use(), { a: 'hall', b: 'bedroom' }); assert.deepEqual((await balance(plan('Room 1'))).use(), { a: null, b: null });
  const u = roomUses((await balance(plan('Room 1'), { items: { ...items, fm_cook1: thing('stove', 3, 0.5) } })).k); assert.deepEqual(u.a, { use: 'living', kitchen: true }, 'a studio with a sofa and a cooker');
});
test('a garage door makes a garage of a room without a telling name', async () => {
  const p = HOME({ wallList: [...ring(rect(0, 0, 8, 6), 'v', 0), wall('i', [4, 0], [4, 6])], room: [room('a', 'Room 1', rect(0, 0, 4, 6)), room('b', 'Room 2', rect(4, 0, 8, 6))], openings: [{ id: 'g', wall: 'v0', type: 'garageDoor', pos: 6, width: 2.4 }] });
  assert.deepEqual((await balance(p)).use(), { a: null, b: 'garage' });
});

// ---------- the walls ----------
test('the example homes: points on the inner walls of the rooms people live in, and a best place', async () => {
  for (const [f, lived] of [['flat-2-rooms', 'living_room_kitchen'], ['flat-two-levels', 'living_room_kitchen'], ['villa-1-storey', 'living_room']]) {
    const h = await example(f), b = await h.sun(); assert.ok(b.sim.length > 4, f); assert.ok(b.bestOf.length, f + ' has a best place');
    for (const q of b.sim) { assert.equal(q.room, lived); assert.ok(inRoom(h.d, q), f + ': the point is in the room, not in the wall'); assert.notEqual(h.b.uses[q.against].use, 'outdoors'); }
    for (const q of b.bestOf) { assert.ok(q.fonDist >= 1.2 && q.cookerDist >= 2.5 && q.fireplaceDist >= 2.5); assert.notEqual(b.uses[q.against].use, 'garage'); }
  }
});
test('an L: the points follow the outline, also the two walls inside the corner', async () => {
  const h = await balance(ELL()), b = await h.sun(), at = (q) => [q.x - h.dx, q.z - h.dz], P = b.sim.map(at); assert.ok(P.length > 10);
  assert.ok(P.every(([x, z]) => (Math.abs(z - 3.85) < 0.02 && x > 5) || (Math.abs(x - 4.85) < 0.02 && z > 4)), JSON.stringify(P)); assert.ok(P.some(([x]) => x > 5) && P.some(([, z]) => z > 4)); assert.ok(b.sim.every((q) => q.against === 'b' && inRoom(h.d, q)));
});
test('the outline may be drawn either way round', async () => {
  const p = ELL(), one = (await (await balance(p)).sun()).sim.map((q) => `${(q.x + 1e-6).toFixed(2)},${(q.z + 1e-6).toFixed(2)}`).sort(); p.room[0].p = [...L].reverse(); assert.deepEqual((await (await balance(p)).sun()).sim.map((q) => `${(q.x + 1e-6).toFixed(2)},${(q.z + 1e-6).toFixed(2)}`).sort(), one);
  for (const P of [L, [...L].reverse()]) for (const [ax, az, bx, bz, nx, nz] of edgesOf({ box: [0, 0, 10, 9], poly: P })) assert.ok(!within((ax + bx) / 2 + nx * 0.1, (az + bz) / 2 + nz * 0.1, P), 'n points out');
});
test('a slanting wall: the points lie along it, and a thick one is not entered', async () => {
  for (const t of [0.1, 0.4]) {
    const p = HOME({ wallList: [...ring(rect(0, 0, 10, 6), 'v', 0), wall('i', [4, 0], [7, 6], 0, t)], room: [room('a', 'Living room', [[0, 0], [4, 0], [7, 6], [0, 6]]), room('b', 'Hall', [[4, 0], [10, 0], [10, 6], [7, 6]])] }), h = await balance(p), b = await h.sun(); assert.ok(b.sim.length > 5);
    for (const q of b.sim) { const x = q.x - h.dx, z = q.z - h.dz, off = ((x - 4) * 6 - z * 3) / Math.hypot(3, 6); assert.ok(Math.abs(off + t / 2 + 0.05) < 0.03, `${t}: ${off}`); }
  }
});
test('a door and an opening between two rooms are no wall', async () => {
  const whole = (await (await balance(ELL())).sun()).sim.length, h = await balance(ELL({ openings: [{ id: 'o', wall: 'i1', type: 'door', pos: 2.5, width: 1.6 }] })), less = (await h.sun()).sim; assert.ok(less.length < whole && less.length > 0);
  assert.ok(less.every((q) => !(q.z - h.dz < 3.9 && q.x - h.dx > 6.8 && q.x - h.dx < 8.2)));
  assert.equal((await (await balance(ELL({ wallList: ring(rect(0, 0, 10, 9), 'v', 0) }))).sun()).sim.length, 0, 'two rooms without a wall between them');
});
test('the wall to a cold garage is not among the best places, to a heated one it is', async () => {
  const p = ELL(); p.room[1].nameLabel = 'Garage'; const cold = await (await balance(p)).sun(), warm = await (await balance(p, { saved: { heat: { b: 'element' } } })).sun();
  assert.ok(cold.sim.length); assert.equal(cold.bestOf.length, 0); assert.match(cold.html, /No wall fits/); assert.equal(warm.bestOf.length, 1);
});
const UP = (up, extra = {}) => HOME({ storeys: 2, wallList: [...ring(rect(0, 0, 10, 6), 'v', 0), wall('i', [6, 0], [6, 6]), ...ring(rect(0, 0, 10, 6), 'w', 1), wall('j', [4, 0], [4, 6], 1)], room: [room('a', 'Kitchen', rect(0, 0, 6, 6)), room('b', 'Hall', rect(6, 0, 10, 6)), ...up], ...extra });
test('two floors: the wall, the height, the neighbour, the windows and the sensor belong to the floor of the room', async () => {
  const h = await balance(UP([room('ua', 'Bedroom', rect(0, 0, 4, 6), { storey: 1 }), room('ub', 'Living room', rect(4, 0, 10, 6), { storey: 1 })], { openings: [{ id: 'f', wall: 'v0', type: 'windowPane', pos: 5, width: 1.4 }] })), b = await h.sun(), floor = h.d.room.find((r) => r.id === 'ub').y;
  assert.ok(floor > 2.4 && b.sim.length > 5); assert.ok(b.sim.every((q) => q.room === 'ub' && q.against === 'ua' && Math.abs(q.y - floor - 1.6) < 1e-9 && q.fonDist === Infinity && q.sun === 0), 'the window downstairs is not near and gives no sun up here');
  await h.press('hit'); assert.equal(h.store.sensor[0].room, 'ub'); b.v = normal(h.store); assert.equal(b.sensor()[0].room, 'ub', 'not the kitchen under it'); await h.press('bast'); assert.ok(h.flights.at(-1)[3] > floor);
});
test('upstairs the wall to a lower roof or a balcony is an outer wall', async () => {
  const p = UP([room('ub', 'Living room', rect(0, 0, 4, 6), { storey: 1 })]); p.wallList = [...p.wallList.filter((w) => !w.id.startsWith('w')), ...ring(rect(0, 0, 4, 6), 'w', 1).filter((w) => w.id !== 'w1')];
  assert.deepEqual((await (await balance(p)).sun()).sim, []); p.room.push(room('c', 'Out', rect(4, 0, 6, 6), { storey: 1, type: 'balcony' })); assert.deepEqual((await (await balance(p)).sun()).sim, []);
});
test('a cooker and a stove keep the sensor away, and a kitchen without a drawn cooker is told about', async () => {
  const p = ELL(); p.room[0].nameLabel = 'Living room and kitchen'; const none = await (await balance(p)).sun(); assert.match(none.html, /No cooker is drawn in Living room and kitchen: keep at least 2\.5 m from it/);
  const h = await balance(p, { items: { fm_cook1: thing('stove', 9, 3.4), fm_fire1: thing('fireplace', 4.5, 8) } }), b = await h.sun(); assert.doesNotMatch(b.html, /No cooker is drawn/); assert.match(b.html, /m from the cooker/);
  for (const q of b.bestOf) { assert.ok(Math.hypot(q.x - h.dx - 9, q.z - h.dz - 3.4) > 2.5); assert.ok(Math.hypot(q.x - h.dx - 4.5, q.z - h.dz - 8) > 2.5); } assert.ok(b.sim.some((q) => q.cookerDist < 1) && b.sim.some((q) => q.fireplaceDist < 1));
});

// ---------- Add sensor ----------
test('Add sensor with no sensor before: the middle of the largest room people live in, then the best wall when the sun is counted', async () => {
  const h = await example('villa-1-storey'); await h.press('fresh'); const s = h.store.sensor[0], r = h.d.room.find((q) => q.id === 'living_room'); assert.equal(s.room, 'living_room'); assert.ok(within(...s.modeKey, r.poly));
  assert.match(h.said[0], /^Sensor added in the middle of Living room\. Move it to where it sits\. Living room has no thermometer/);
  const w = await example('villa-1-storey', { means: { living_room: 21 } }); await w.sun(); await w.press('fresh'); assert.deepEqual(w.store.sensor[0].modeKey, [w.b.bestOf[0].x, w.b.bestOf[0].z].map((x) => Math.round(x * 100) / 100)); assert.match(w.said[0], /^Sensor added in Living room, on the wall facing /); assert.doesNotMatch(w.said[0], /no thermometer/);
  await w.press('fresh'); assert.equal(w.store.sensor.length, 2); assert.equal(w.said[1], 'Sensor added – move it to where it sits.');
});
test('Add sensor in every example home', async () => { for (const f of ['flat-2-rooms', 'flat-two-levels']) { const h = await example(f); await h.press('fresh'); assert.equal(h.store.sensor[0].room, 'living_room_kitchen'); } });
test('the middle of an L is in the L, away from the corner', () => { const [x, z] = middleOf({ box: [0, 0, 10, 9], poly: L }); assert.ok(within(x, z, L)); assert.ok(Math.hypot(x - 5, z - 4) > 1); assert.deepEqual(middleOf({ box: [0, 0, 4, 6] }), [2, 3]); });
test('no room people live in: it is said, and nothing is saved', async () => {
  const p = ELL(); p.room[0].nameLabel = 'Garage'; const h = await balance(p); await h.press('fresh'); assert.equal(h.store.sensor, undefined); assert.match(h.said[0], /^No room for a sensor/); assert.match(h.b.html, /No room for a sensor/); await h.sun(); assert.match(h.b.html, /No room for a sensor/); assert.doesNotMatch(h.b.html, /0 points/);
});
test('a home without rooms: nothing breaks', async () => { const h = await balance(HOME({ wallList: ring(rect(0, 0, 8, 6), 'v', 0), room: [] })); await h.sun(); await h.press('fresh'); assert.equal(h.store.sensor, undefined); assert.match(h.said[0], /^No room for a sensor/); });
test('no wall fits: said, and the sensor goes to the middle', async () => {
  const h = await balance(HOME({ wallList: ring(rect(0, 0, 8, 6), 'v', 0), room: [room('a', 'Living room', rect(0, 0, 8, 6))] })); await h.sun(); assert.match(h.b.html, /No wall fits/); await h.press('fresh'); assert.match(h.said[0], /^No wall fits, so the sensor is in the middle of Living room\./); assert.equal(h.store.sensor[0].room, 'a');
});

// ---------- the average and the advice ----------
const MEANS = { living_room: 22, kitchen: 22, bathroom: 22, hall: 22, bedroom: 22, children_room: 22, garage: 5, shed: 1 };
test('a garage and a shed do not count until somebody has said what heats them, and a balcony never does', async () => {
  const h = await example('villa-1-storey', { means: MEANS }); assert.equal(h.b.section, 22); assert.equal(h.b.rad(h.x('garage')).text, 'not counted (sauna/unheated)');
  const w = await example('villa-1-storey', { means: MEANS, saved: { heat: { garage: 'element' } } }); assert.ok(Math.abs(w.b.section - (22 * 6 + 5) / 7) < 1e-9); assert.match(w.b.rad(w.x('garage')).text, /radiators/);
  const f = await example('flat-2-rooms', { means: { bedroom: 21, balcony: -5 } }); assert.equal(f.b.section, 21); assert.equal(f.b.rad(f.x('balcony')).text, 'not counted (sauna/unheated)'); assert.ok(!f.b.sourcesForm().includes('v_balcony'));
});
test('nobody knows what heats the room: no word about a radiator before it is chosen', async () => {
  const h = await example('villa-1-storey', { means: { ...MEANS, living_room: 25, bedroom: 18 } }); assert.equal(heatFor(h.k, h.b.v, 'living_room'), 'unknown');
  for (const id of ['living_room', 'bedroom']) assert.match(h.b.rad(h.x(id)).text, /choose what heats the room under Heat sources/); assert.doesNotMatch(h.b.html, /radiator/i); assert.match(h.b.html, /heat source not chosen/); assert.match(h.b.html, /House average \(heated rooms\)/);
  const w = await example('villa-1-storey', { means: { ...MEANS, living_room: 25 }, saved: { heat: { living_room: 'element' } } }); assert.equal(w.b.rad(w.x('living_room')).text, 'radiator: turn the thermostat down one step');
});
test('the form: "Don\'t know" until something is chosen, a chosen radiator is saved, and it can be taken back', async () => {
  const h = await example('villa-1-storey'), form = document.createElement('form'); const fill = () => { form.innerHTML = h.b.sourcesForm(); return (id) => form.querySelector(`select[name="v_${id}"]`); };
  assert.match(h.b.sourcesForm(), /name="v_living_room"><option value="">Don't know<\/option>/); assert.match(h.b.sourcesForm(), /name="v_garage"><option value="floor">/); assert.match(h.b.sourcesForm(), /value="none" selected/);
  const of = fill(); for (const s of form.querySelectorAll('select')) s.value = s.getAttribute('name') === 'source' ? '' : h.b.asModel(s.getAttribute('name').slice(2)); for (const s of form.querySelectorAll('select')) s.name = s.getAttribute('name');
  of('living_room').value = 'element'; await h.b.saveSources(form); assert.deepEqual(h.store.heat, { living_room: 'element' }); assert.match(h.b.sourcesForm(), /value="element" selected/);
  of('living_room').value = ''; await h.b.saveSources(form); assert.deepEqual(h.store.heat, {});
});
test('°F: the same rooms and places, the numbers in the unit of the home', async () => {
  const means = { ...MEANS, living_room: 25 }, c = await example('villa-1-storey', { means }), f = await example('villa-1-storey', { means, unit: '°F' }); await c.sun(); await f.sun();
  assert.deepEqual(f.b.bestOf.map((q) => [q.room, q.x, q.z]), c.b.bestOf.map((q) => [q.room, q.x, q.z])); assert.equal(f.b.section, c.b.section); assert.match(c.b.html, /House average \(heated rooms\) 22\.5°/); assert.match(f.b.html, /House average \(heated rooms\) 72\.5°/); assert.match(f.b.html, /Living room \+4\.5°/);
});
test('what the home itself says goes first', async () => {
  const about = { heat: { stay: ['bedroom'], not_source: ['hall'], not_sensor: ['living_room'] }, climate_not: ['kitchen'] }, h = await example('villa-1-storey', { means: MEANS, about }); await h.sun();
  assert.deepEqual([...h.b.livedIn], ['bedroom']); assert.ok(h.b.sim.length && h.b.sim.every((q) => q.room === 'bedroom')); assert.ok(!h.b.sourcesForm().includes('v_hall') && h.b.sourcesForm().includes('v_garage')); assert.ok(h.x('kitchen').not); const c = h.b.candidates().map((q) => q.x.gr.id); assert.ok(!c.includes('living_room') && c.includes('hall'));
  assert.deepEqual([...(await example('flat-2-rooms', { about: { heat: { not_sensor: ['living_room_kitchen'] } } })).b.livedIn], []);
});

// ---------- the sensor plan ----------
const missing = (k) => Object.assign(Object.create(sensors), { k, v: normal(null) }).verification(k._hass).filter((p) => p.type === 'thermo');
test('nobody misses a thermometer on a balcony, and the decided place comes from the home', async () => {
  const f = await example('flat-2-rooms'); assert.deepEqual(missing(f.k).map((p) => p.room), ['living_room_kitchen', 'bedroom', 'bathroom', 'hall']); assert.ok(missing(f.k).every((p) => p.cat === 'no thermometer'));
  const g = await example('flat-2-rooms', { about: { heat: { suggestion: { nameLabel: 'x', modeKey: [0, 0], room: 'hall' } } } }); assert.deepEqual(missing(g.k).filter((p) => /decided location/.test(p.cat)).map((p) => p.room), ['hall']);
  const p = ELL(); p.room[0].id = 'matsal'; assert.ok(missing((await balance(p)).k).every((q) => q.cat === 'no thermometer'), 'a room that happens to be called matsal');
});
