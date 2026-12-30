import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
/* A room keeps its area in the drawing tool: the tool's own functions on a page that is not there, all the way from a change to the lights and the contacts of the house that is built. */
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.fetch = async (u) => new Response(fs.readFileSync(new URL(String(u).split('?')[0])));
const W = '../custom_components/windowlit/www/windowlit/', F = W + 'fn/';
const { default: designer } = await import(F + 'drawer.js'), { linkedPlan } = await import(F + 'room-areas.js'), { PLAN_KEY, buildHouseEverything } = await import(F + 'planbuild.js'), { planForm, planToStorage } = await import(F + 'planbuild-format.js'), { asNew } = await import(F + 'old-words.js');

const clone = (x) => JSON.parse(JSON.stringify(x)), tick = () => new Promise((r) => setTimeout(r, 0));
const box = (x, z, w = 4, d = 3) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
const areasOf = (...l) => Object.fromEntries(l.map(([area_id, name]) => [area_id, { area_id, name }]));
const HOME = areasOf(['hall', 'Hall'], ['kitchen', 'Kitchen'], ['bed', 'Bedroom']);
// Hall and Kitchen side by side with an outer wall each and one between them
const HOUSE = { v: 1, use: true, wallList: [['v1', [0, 0], [4, 0]], ['v2', [4, 0], [8, 0]], ['v3', [8, 0], [8, 3]], ['v4', [8, 3], [4, 3]], ['v5', [4, 3], [0, 3]], ['v6', [0, 3], [0, 0]], ['v7', [4, 0], [4, 3]]].map(([id, a, b]) => ({ id, a, b, t: 0.15 })),
  room: [{ id: 'r1', nameLabel: 'Hall', area_id: null, p: box(0, 0) }, { id: 'r2', nameLabel: 'Kitchen', area_id: null, p: box(4, 0) }], openings: [] };

/** Home Assistant: one saved drawing for every screen. */
class Store {
  constructor(plan) { this.text = JSON.stringify(planToStorage(planForm(plan))); this.writes = 0; }
  read() { return this.now; }
  async load() { this.now = await asNew(JSON.parse(this.text)); return this; }   // as datasource.js: a small drawing is saved with the older names
  async others(key, f, form) { if (key !== PLAN_KEY) return {}; const v = form(clone(this.now)), r = f(v); if (r && r.write === null) return v; const w = r && r.write ? r.write : v; this.text = JSON.stringify(form.persist(form(w))); this.writes++; return (await this.load()).now; }
}
const store = (plan) => new Store(plan).load();
class Screen {
  constructor(S, areas = HOME) {
    this.k = { _hass: { areas, states: {}, config: {} }, _data: { drawn: true, type: 'villa', room: [], roomGroups: [], regions: {} }, _others: (...a) => S.others(...a), _readOut: async () => S.read(), _buildAbout: async () => {}, _message() {}, _error: (w, e) => { throw e; }, _roomNameUpd() {}, _source: async () => ({}) };
    this.said = []; const rt = this.rt = Object.assign(Object.create(designer), { k: this.k, hist: [], forward: [], cameWith: {}, folds: {}, storey: 0, want: true, view: { s: 40, cx: 0, cz: 0 }, activeTab: 'draw', fieldBack: [], fieldAgain: [], modeEl: {}, dlg: { open: false, dispatchEvent() {}, querySelector: () => null, querySelectorAll: () => [] } });
    for (const f of ['draw', 'drawSide', 'updTools', 'updStorey', 'updHouse', 'updNorth', 'collisionAway', 'ulAfterSave', 'drawRoom', 'ulCancel', 'modeKey', 'adapt', 'toSelected', 'ul', 'keepDraft']) rt[f] = () => {};
    rt.statusEl = { classList: { toggle() {} }, set textContent(t) { if (t) screen.said.push(t); } }; const screen = this;
    this.load(S.read());
  }
  load(v) { const rt = this.rt; rt.plan = planForm(v); rt.base = rt.cannon(rt.plan); rt.saved = JSON.stringify(rt.drawingPart(rt.plan)); rt.hist = []; rt.forward = []; return this; }
  room(id) { return this.rt.plan.room.find((r) => r.id === id); }
  name(id, n) { this.rt.nameRoom(this.room(id), n); return this; }
  choose(id, area) { const t = { value: area, setAttribute() {}, removeAttribute() {} }; this.rt.linkArea(this.room(id), t); return t.value; }
  add(p, n) { this.rt.before(); const r = this.rt.addRoom(p, n); this.rt.after(''); return r; }
  async save() { this.rt.storey = 0; const b = { setAttribute() {}, removeAttribute() {}, classList: { toggle() {}, add() {}, remove() {} }, dataset: {}, style: {} }; await this.rt.save(b); return this; }
  get last() { return this.said.at(-1); }
}
/** { room name: area } as everything that shows the house sees it. */
const seen = (plan, areas = HOME) => Object.fromEntries(linkedPlan(planForm(clone(plan)), areas).room.map((r) => [r.nameLabel, r.area_id || null]));
/** { area: room name } in the house that is built. This is what puts lamps and contacts in rooms. */
const built = async (plan, areas = HOME) => { const d = await buildHouseEverything(linkedPlan(planForm(clone(plan)), areas), {}); return Object.fromEntries(Object.entries(d.regions).map(([a, r]) => [a, d.room.find((q) => q.id === r).nameLabel])); };

test('a drawing that is only opened is not changed, and one that is saved untouched is written as before', async () => {
  const S = await store(HOUSE), was = S.text, A = new Screen(S); assert.equal(A.rt.changed(), false); assert.deepEqual(A.rt.roomArea(A.room('r1')), { id: 'hall', by: true });
  await A.save(); assert.equal(S.text, was); assert.ok(!was.includes('areaByName'));
});
test('a room that gets another name keeps its area, it is said, and undo takes both back', async () => {
  const S = await store(HOUSE), A = new Screen(S).name('r1', 'Entrance');
  assert.equal(A.room('r1').area_id, 'hall'); assert.match(A.last, /Room name: Entrance\. .*Entrance keeps the lights in the area Hall\./); assert.match(A.last, /same name: 1\./);
  assert.deepEqual(await built(A.rt.plan), { hall: 'Entrance', kitchen: 'Kitchen' });
  A.rt.undo(); assert.equal(A.rt.changed(), false); assert.deepEqual(seen(A.rt.plan), { Hall: 'hall', Kitchen: 'kitchen' });
  A.rt.doAbout(); assert.deepEqual(seen(A.rt.plan), { Entrance: 'hall', Kitchen: 'kitchen' });
  await A.save(); assert.deepEqual(seen(S.read()), { Entrance: 'hall', Kitchen: 'kitchen' });   // loaded again
  assert.deepEqual(A.rt.roomArea(new Screen(S).room('r1')), { id: 'hall', by: true });
});
test('a second room with the name leaves the first one its area, and whose it is is said', async () => {
  const S = await store(HOUSE), A = new Screen(S), r = A.add(box(0, 5), 'Hall'); await tick();
  assert.equal(A.room('r1').area_id, 'hall'); assert.equal(r.area_id, null); assert.match(A.last, /already linked to Hall/);
  await A.save(); assert.equal((await built(S.read())).hall, 'Hall'); assert.equal(planForm(S.read()).room.filter((q) => q.area_id === 'hall').length, 1);
});
test('a new room that is given the name of an area gets it, and undo takes it away', async () => {
  const A = new Screen(await store(HOUSE)), r = A.add(box(0, 5)); await tick(); assert.equal(r.area_id, null);
  A.name(r.id, 'Bedroom'); assert.equal(A.room(r.id).area_id, 'bed'); assert.match(A.last, /Bedroom gets the lights in the area Bedroom/);
  A.rt.undo(); assert.equal(A.room(r.id).area_id, null);
});
test('two rooms that change names with each other change areas too, but not one that somebody chose', async () => {
  const A = new Screen(await store(HOUSE)).name('r1', 'Kitchen'); assert.equal(A.room('r1').area_id, 'hall'); A.name('r2', 'Hall');
  assert.deepEqual([A.room('r1').area_id, A.room('r2').area_id], ['kitchen', 'hall']);
  const B = new Screen(await store({ ...HOUSE, room: HOUSE.room.map((r, i) => ({ ...r, area_id: ['hall', 'kitchen'][i] })) })).name('r1', 'Kitchen').name('r2', 'Hall');
  assert.deepEqual([B.room('r1').area_id, B.room('r2').area_id], ['hall', 'kitchen']);
});
test('"No area" and an area that is chosen stay through names, saving and loading', async () => {
  const S = await store(HOUSE), A = new Screen(S); A.choose('r1', ''); A.name('r1', 'Entrance').name('r1', 'Hall'); await A.save();
  assert.deepEqual(seen(S.read()), { Hall: null, Kitchen: 'kitchen' }); assert.ok(!('hall' in (await built(S.read()))));
  const B = new Screen(S); B.choose('r1', 'bed'); B.name('r1', 'Kitchen'); assert.equal(B.room('r1').area_id, 'bed'); assert.equal(B.rt.roomArea(B.room('r1')).by, false);
});
test('an area that another room has found by its name is not taken from it in silence', async () => {
  const A = new Screen(await store(HOUSE)); assert.equal(A.choose('r2', 'hall'), 'kitchen'); assert.match(A.last, /already linked to Hall/); assert.equal(A.rt.changed(), false);
});
test('a wall that is moved, a room that is split and a floor that is copied: every area is still in one room, the right one', async () => {
  const S = await store({ ...HOUSE, storeys: 1 }), A = new Screen(S), rt = A.rt;
  rt.before(); assert.ok(Math.abs(rt.slideBy(rt.slideFrom('v7'), 0.5)) > 0.4); rt.after(''); await tick();
  assert.match(A.last, /same name: 2\./); assert.deepEqual(await built(rt.plan), { hall: 'Hall', kitchen: 'Kitchen' });
  const x = rt.plan.wallList.find((w) => w.id === 'v7').a[0]; rt.before(); rt.addWall([x + 1.5, 0], [x + 1.5, 3]); rt.after(''); assert.equal(rt.sharing.length, 1); rt.shareRoom(0);
  assert.equal(rt.plan.room.length, 3); assert.deepEqual(await built(rt.plan), { hall: 'Hall', kitchen: 'Kitchen' });
  rt.newStorey(true); rt.suggestionRoom(rt.suggestion.slice()); assert.ok(rt.plan.room.filter((r) => r.storey === 1).length >= 2);
  const up = rt.plan.room.find((r) => r.storey === 1); A.name(up.id, 'Hall'); assert.equal(A.room(up.id).area_id, null);
  await A.save(); assert.deepEqual(await built(S.read()), { hall: 'Hall', kitchen: 'Kitchen' }); assert.equal(planForm(S.read()).room.find((r) => r.area_id === 'hall').storey, 0);
});
test('a drawing that takes the place of another does not get its areas by the ids of the rooms', async () => {
  const A = new Screen(await store(HOUSE)), rt = A.rt; rt.before(); rt.plan.room = [{ id: 'r1', nameLabel: 'Attic', area_id: null, p: box(20, 20), storey: 0 }, { id: 'r2', nameLabel: 'Hall', area_id: null, p: box(24, 20), storey: 0 }]; rt.after('');
  assert.deepEqual(seen(rt.plan), { Attic: null, Hall: 'hall' });
});
test('two screens: what somebody chose on the other one is not lost to a link that was found here', async () => {
  const S = await store(HOUSE), A = new Screen(S), B = new Screen(S); A.name('r2', 'Cooking'); B.choose('r1', ''); await B.save(); await A.save();
  assert.deepEqual(seen(S.read()), { Hall: null, Cooking: 'kitchen' });
  const S2 = await store(HOUSE), C = new Screen(S2), D = new Screen(S2); C.name('r2', 'Cooking'); D.choose('r1', 'bed'); D.choose('r2', 'hall'); await D.save(); await C.save();
  assert.deepEqual(seen(S2.read()), { Hall: 'bed', Cooking: 'hall' });
  // a room with a ceiling height of its own: "No area" on the other screen is not another house
  const S4 = await store({ ...HOUSE, room: HOUSE.room.map((r) => ({ ...r, ceilHeight: 2.7 })) }), I = new Screen(S4), J = new Screen(S4); J.choose('r1', ''); await J.save(); I.name('r2', 'Cooking'); await I.save(); assert.deepEqual(seen(S4.read()), { Hall: null, Cooking: 'kitchen' });
  const S3 = await store(HOUSE), E = new Screen(S3), G = new Screen(S3); E.name('r1', 'Entrance'); G.name('r2', 'Cooking'); await G.save(); await E.save();
  assert.deepEqual(seen(S3.read()), { Entrance: 'hall', Cooking: 'kitchen' });
});
test('an area with another name in Home Assistant is the same area; one that is gone and made again is found', async () => {
  const S = await store(HOUSE), A = new Screen(S).name('r2', 'Cooking'); await A.save();
  const renamed = areasOf(['hall', 'Lobby'], ['kitchen', 'Kitchen']); assert.deepEqual(await built(S.read(), renamed), { hall: 'Hall', kitchen: 'Cooking' });
  const gone = areasOf(['kitchen', 'Kitchen']); assert.deepEqual(await built(S.read(), gone), { hall: 'Hall', kitchen: 'Cooking' });   // no lamp says that area any more
  const again = areasOf(['hall_2', 'Hall'], ['kitchen', 'Kitchen']); assert.deepEqual(await built(S.read(), again), { hall_2: 'Hall', kitchen: 'Cooking' });
  const B = new Screen(S, again).name('r2', 'Food'); assert.equal(B.room('r1').area_id, 'hall_2'); await B.save(); assert.deepEqual(await built(S.read(), {}), { hall_2: 'Hall', kitchen: 'Food' });   // Home Assistant has not answered yet
});
test('two doors with one contact: both show it, and each stays in its own rooms', async () => {
  const doors = [{ id: 'o1', wall: 'v1', type: 'door', pos: 2, width: 0.9, height: 2.1, sill: 0, ent: 'binary_sensor.door' }, { id: 'o2', wall: 'v2', type: 'door', pos: 2, width: 0.9, height: 2.1, sill: 0, ent: 'binary_sensor.door' }];
  const S = await store({ ...HOUSE, openings: doors }), at = async () => { const d = await buildHouseEverything(linkedPlan(planForm(S.read()), HOME), {}), l = d.openings.filter((o) => o.ent === 'binary_sensor.door'); return l.map((o) => d.openingRooms[o.object[0]].room.map((id) => d.room.find((r) => r.id === id).nameLabel).join()); };
  assert.deepEqual(await at(), ['Hall', 'Kitchen']);
  const A = new Screen(S).name('r1', 'Entrance'); A.rt.before(); A.rt.slideBy(A.rt.slideFrom('v7'), 0.3); A.rt.after(''); await A.save();
  assert.deepEqual(await at(), ['Entrance', 'Kitchen']); assert.equal(planForm(S.read()).openings.filter((o) => o.ent === 'binary_sensor.door').length, 2);
  assert.deepEqual(await built(S.read()), { hall: 'Entrance', kitchen: 'Kitchen' });
});
test('the names in the tab Rooms, for the house that is shown, keep the areas too', async () => {
  const S = await store(HOUSE), A = new Screen(S), rt = A.rt, d = A.k._data; d.room = [{ id: 'r1' }, { id: 'r2' }]; d.roomGroups = HOUSE.room.map((r) => ({ id: r.id, nameLabel: r.nameLabel, room: [r.id] }));
  const button = { setAttribute() {}, removeAttribute() {}, classList: { toggle() {}, add() {}, remove() {} }, dataset: {}, style: {}, focus() {} }, input = { value: 'Entrance', defaultValue: 'Hall', dataset: { namn: 'r1' } };
  const page = { querySelector: () => button, querySelectorAll: (s) => (s === '[data-namn]' ? [input] : []) }; rt.dlg = { open: false, querySelector: (s) => (s === '#rtp-rum' ? page : button), querySelectorAll: () => [] };
  await rt.roomSave(false);
  assert.deepEqual(d.regions, { hall: 'r1', kitchen: 'r2' }); assert.deepEqual(await built(S.read()), { hall: 'Entrance', kitchen: 'Kitchen' }); assert.equal(rt.changed(), false); assert.match(A.last, /The rooms are saved.*Entrance keeps the lights in the area Hall/);
});
test('several walls moved in one step write down the areas in that same step, a copy gets none, and undo takes it all back', async () => {
  const S = await store({ ...HOUSE, room: HOUSE.room.map((r, i) => (i ? r : { ...r, measured: [{ what: 'width', m: 3.8 }] })) }), A = new Screen(S), rt = A.rt, M = rt._many = await import(F + 'drawer-many.js'), was = JSON.stringify(rt.drawingPart(rt.plan));
  rt.many = new Set(rt.plan.wallList.map((w) => w.id)); assert.equal(M.step(rt, [1, 0]), true); assert.deepEqual(A.room('r1').p[0], [1, 0]); assert.deepEqual(rt.plan.room.map((r) => r.areaByName), ['hall', 'kitchen']); assert.match(A.last, /^Moved: 7 walls\. Rooms linked to the area with the same name: 2\./);
  rt.undo(); assert.equal(JSON.stringify(rt.drawingPart(rt.plan)), was); assert.equal(rt.many.size, 7, 'still selected');
  rt.dlg.querySelector = (s) => (/^#rtmn-[xz]$/.test(s) ? { value: s === '#rtmn-x' ? '20' : '0', setAttribute() {}, removeAttribute() {} } : null); M.click(rt, 'copy');
  assert.equal(rt.plan.room.length, 4); assert.deepEqual(rt.plan.room.map((r) => r.area_id), ['hall', 'kitchen', null, null]); assert.deepEqual(rt.plan.room.map((r) => !!r.measured), [true, false, false, false]);
  A.rt.dlg.querySelector = () => null; await A.save(); assert.deepEqual(await built(S.read()), { hall: 'Hall', kitchen: 'Kitchen' }); assert.deepEqual(planForm(S.read()).room[0].measured, [{ what: 'width', m: 3.8 }]);
});
