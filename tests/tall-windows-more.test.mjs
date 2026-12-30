/* A window through two storeys in the files that code.patch changes: drawing it, Undo, what is said, what a checked file says, an open one, a blind on it, the hours of sun, the floors and the preview. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn, THREE } from './lamp-home.mjs';
const W = '../custom_components/windowlit/www/windowlit/', F = W + 'fn/', fn = (n) => import(F + n + '.js');
globalThis.document.createElement = ((make) => (t) => Object.assign(make(t), { width: 1, height: 1 }))(globalThis.document.createElement);
const { normPlan } = await fn('planbuild'), { default: planner } = await fn('drawer'), { openingMethods } = await fn('drawer-openings'), { check } = await fn('plan-check'), { IsOpenSurfaces } = await fn('open-surface'), { openGlass } = await fn('open-glass'), { WallFollow } = await fn('wall-follow'), { Storeys } = await fn('floors'), { sunITheRooms } = await fn('sun-in'), D3 = await fn('draw3d'), kit = await fn('kit');
const { readFile } = await import('node:fs/promises'); await kit.types(async (p) => JSON.parse(await readFile(new URL(F + p, import.meta.url), 'utf8')));
const Card = customElements.get('windowlit-card').prototype, E = 'binary_sensor.w', near = (a, b, why, by = 0.02) => assert.ok(Math.abs(a - b) <= by, `${why}: ${a} is not ${b}`);
const walls = (s, pre) => [[[0, 0], [8, 0]], [[8, 0], [8, 6]], [[8, 6], [0, 6]], [[0, 6], [0, 0]]].map(([a, b], i) => ({ id: pre + i, a, b, t: 0.2, storey: s }));
const LOFT = (openings = [], more = {}) => ({ use: true, ceilHeight: 2.4, storeys: 2, roof: 'gableRoof', ridge: 'x', wallList: [...walls(0, 'n'), ...walls(1, 'u')],
  room: [{ id: 'hall', nameLabel: 'Hall', p: [[0, 0], [8, 0], [8, 6], [0, 6]], storey: 0 }, { id: 'loft', nameLabel: 'Loft', p: [[0, 0], [4, 0], [4, 6], [0, 6]], storey: 1 }], openings, ...more });
const win = (more = {}) => ({ id: 'w', wall: 'n0', type: 'windowPane', pos: 6, width: 1.6, height: 4, sill: 0.4, ent: E, ...more });

// ---------- drawing it ----------
function hand(plan) {
  const m = Object.assign(Object.create(planner), openingMethods, { said: [], k: { _hass: { areas: {}, states: {} } }, dlg: { querySelector: () => null, querySelectorAll: () => [] }, plan: normPlan(plan), hist: [], forward: [], chain: null, roomP: null, selected: null, storey: 0, modeEl: {}, rvHtml: () => '',
    draw() {}, drawSide() {}, updTools() {}, updStorey() {}, updHouse() {}, tallySuggestion() {}, ulCancel() {}, ul: () => true, notify(t) { if (t) this.said.push(t); }, modeKey() {} });
  m.o = (id = 'w') => { const o = m.plan.openings.find((x) => x.id === id); return o && [o.sill, o.height]; }; m.type = (field, value, id = 'w') => { m.said.length = 0; m.openingOthers({ dataset: { ov: field }, value: String(value), setAttribute() {}, removeAttribute() {} }, id); return m.said.join(' '); };
  m.panel = () => { const f = { innerHTML: '', querySelectorAll: () => [] }, o = m.plan.openings[0]; m.openingPanel(f, o, m.plan.wallList.find((w) => w.id === o.wall)); return f.innerHTML; }; return m;
}
const LOW = win({ height: 1.2, sill: 0.4 });
test('the height is written in the panel, which says how far up it can go, and Undo takes it back', () => {
  const m = hand(LOFT([LOW])); assert.match(m.panel(), /can reach 5\.05 m above the floor/); assert.ok(!/adjusted|stops/.test(m.type('height', 4))); assert.deepEqual(m.o(), [0.4, 4]); m.type('width', 2); assert.deepEqual(m.o(), [0.4, 4], 'another field leaves it as high');
  m.undo(); m.undo(); assert.deepEqual(m.o(), [0.4, 1.2]); m.doAbout(); assert.deepEqual(m.o(), [0.4, 4], 'and Redo'); assert.match(m.type('height', 9), /adjusted/); assert.deepEqual(m.o(), [0, 5.05]);
});
test('where it cannot go up the reason is said', () => {
  const under = hand(LOFT([{ ...LOW, pos: 2 }])); assert.ok(!/can reach/.test(under.panel())); assert.match(under.type('height', 4), /not open to the floor above/); assert.ok(under.o()[1] <= 2.35);
  const up = { id: 'u', wall: 'u0', type: 'windowPane', pos: 6, width: 1, height: 1, sill: 0.8 }; assert.match(hand(LOFT([LOW, up])).type('height', 4), /a door or a window in the wall above/);
  const p = LOFT([LOW]); p.wallList[4] = { ...p.wallList[4], a: [0, 1], b: [8, 1] }; p.wallList[5] = { ...p.wallList[5], a: [8, 1] }; p.wallList[7] = { ...p.wallList[7], b: [0, 1] }; const said = hand(p).type('height', 4); assert.match(said, /no wall stands straight above|not open to the floor above/);
  const one = LOFT([LOW], { storeys: 1, wallList: walls(0, 'n') }); one.room.length = 1; assert.match(hand(one).type('height', 4), /below the ceiling/, 'a house of one floor hears nothing about the floor above');
});
test('nothing can be put in its way upstairs, and when the wall or the opening above goes it is said and can be undone', () => {
  const m = hand(LOFT([win(), { id: 'u', wall: 'u0', type: 'windowPane', pos: 2, width: 1, height: 1, sill: 0.8 }])); assert.match(m.type('pos', 6, 'u'), /run into another/); assert.equal(m.plan.openings.find((o) => o.id === 'u').pos, 2); assert.equal(m.type('pos', 3, 'u').includes('run into'), false);
  m.before(); m.plan.wallList = m.plan.wallList.filter((w) => w.id !== 'u0'); m.said.length = 0; m.after('Wall removed.'); assert.match(m.said.join(' '), /can no longer go up/); assert.ok(m.o()[1] <= 2.35); m.undo(); assert.deepEqual(m.o(), [0.4, 4]);
});
test('a file with such a window is not called wrong, and one that does not fit still is', () => {
  const file = (pos) => JSON.stringify({ v: 2, use: true, bodies: [{ id: 'k1', ceiling: 2.4, floors: 2, roof: { shape: 'gable' } }], walls: [...walls(0, 'n'), ...walls(1, 'u')].map(({ storey, ...w }) => ({ ...w, floor: storey })), openings: [{ id: 'w', wall: 'n0', type: 'window', pos, width: 1.6, height: 4, sill: 0.4 }], rooms: LOFT().room.map((r) => ({ id: r.id, name: r.nameLabel, floor: r.storey, p: r.p })) });
  assert.ok(!/higher than the ceiling/.test(JSON.stringify(check(file(6)).wrong))); assert.match(JSON.stringify(check(file(2)).wrong), /higher than the ceiling/);
});
test('seen from the front the wall is as high as its own floor, or as the room a window goes up in, and the handles go as far as the fields', async () => {
  const { wallMethods } = await fn('draw-wall').then((M) => ({ wallMethods: Object.values(M).find((x) => x && x.rvSvg) })), svg = (openings, wall, more, sel = 'w') => { const t = Object.assign(hand(LOFT(openings, more)), wallMethods, { selected: { type: 'opening', id: sel } }); return t.rvSvg(t.plan.wallList.find((w) => w.id === wall)); };
  const label = (s) => Number(s.match(/dominant-baseline="middle">([\d.,]+)<\/text>/)[1].replace(',', '.')), max = (s, f) => Number(s.match(new RegExp(`data-rvh="${f}"[^]*?aria-valuemax="([\\d.]+)"`))[1]);
  const high = { bodyList: [{ id: 'k1', ceilHeight: 2.4, storeys: 2, ceilings: [null, 3] }] }; assert.equal(label(svg([LOW], 'u0', high)), 3); assert.equal(label(svg([LOW], 'n0', high)), 2.4); assert.equal(label(svg([win()], 'n0')), 5.1);
  const s = svg([win()], 'n0'); near(max(s, 'height'), 4.65, 'height'); near(max(s, 'sill'), 1.05, 'sill'); near(max(svg([{ ...LOW, pos: 2 }], 'n0'), 'height'), 1.95, 'under the loft');
});
test('the preview has the window whole, and no wall in front of its upper half', async () => {
  const group = new THREE.Group(), mat = new Proxy({}, { get: (o, n) => (o[n] ||= Object.assign(new THREE.MeshBasicMaterial(), { name: String(n) })) }), t = hand(LOFT([win()])), r3 = D3.r3Methods || Object.values(D3).find((x) => x && x.r3Build);
  Object.assign(t, r3, { storey: 1, r3on: true, _mat: { doors: await fn('drawer-doors'), surf: await fn('drawer-surfaces'), edges: { preview() {} } }, r3Button() {}, r3Option: () => ({ roof: false, plot: false }), selected: { type: null }, r3: { group, mat, middle: new THREE.Vector3(), frame: 1, cv: { closest: () => ({ querySelector: () => null }), parentElement: { querySelector: () => null }, setAttribute() {} } } }); t.r3Build(); group.updateMatrixWorld(true);
  const at = (x, y) => group.children.filter((c) => { const b = new THREE.Box3().setFromObject(c); return b.min.x < x && b.max.x > x && b.min.y < y && b.max.y > y && b.max.z < 0.5; }); assert.equal(at(6, 3.6).length, 0, 'the glass downstairs is only drawn on the floor one draws on'); assert.ok(at(6, 4.6).length > 0); assert.ok(at(4.5, 3.6).length > 0);
  t.storey = 0; t.selected = { type: null }; t.r3Build(); group.updateMatrixWorld(true); assert.ok(at(6, 3.6).length > 0, 'drawn on its own floor it is as high as it is');
  const none = group.children.length; for (const [type, id, more] of [['wall', 'n0', 0], ['opening', 'w', 8]]) { t.selected = { type, id }; t.r3Build(); assert.equal(group.children.length, none + more, `the house is whole with a ${type} chosen, and an opening has its frame`); }
});

// ---------- the finished house in the card ----------
function build(d, layer = {}) {
  const { d: D } = kit.layerOn(d, layer), k = Object.create(Card), stop = new Error('built'), nothing = { value: () => {} };
  Object.assign(k, { _data: D, _room: D.room, _fmStorage: layer, _level: { shadows: false }, _e: 0, _roofMat: [], _stat: () => null, _hass: { states: {} }, getAttribute: () => '2' });
  Object.defineProperties(k, { _neighbourVision: { value: () => { throw stop; } }, _poleVision: nothing, _drawNow: { value: () => {}, writable: true } });
  const scenes = [], add = THREE.Scene.prototype.add; THREE.Scene.prototype.add = function (...l) { scenes.push(this); return add.apply(this, l); };
  try { assert.throws(() => k._buildScen(D), (e) => e === stop); } finally { THREE.Scene.prototype.add = add; } k._scen ||= scenes[0]; k._buildOpenings(D);
  k.lower = (e) => { k._e = e; k._applyE(); k._wallFollow?.frame(); k._scen.updateMatrixWorld(true); }; k.lower(0);
  k.seen = (n, only = () => true) => { const b = new THREE.Box3(); for (const m of k._meshPerName[n]) { let on = only(m); for (let p = m; p; p = p.parent) on &&= p.visible; if (on) b.expandByObject(m, true); } return [b.min.y, b.max.y]; }; return k;
}
test('indoors the wall is lowered: the upper part goes away with the roof, the lower one goes down with the wall', async () => {
  const k = build(await drawn(LOFT([win({ ent: null })]))); let [a, b] = k.seen('fonster_w'); near(a, 0.4, 'its sill'); near(b, 4.39, 'its top'); k.lower(1); [a, b] = k.seen('fonster_w'); assert.ok(b < 1.3, 'nothing is left in the air: ' + b);
});
test('so do its casing, a frame with a colour, muntins, and a window between two rooms', async () => {
  const inner = LOFT([win({ wall: 'mid', ent: null, pos: 2 })]); inner.wallList.push({ id: 'mid', a: [4, 3], b: [8, 3], t: 0.15, storey: 0 }, { id: 'mid2', a: [4, 3], b: [8, 3], t: 0.15, storey: 1 }); inner.room[0].p = [[0, 0], [8, 0], [8, 3], [0, 3]]; inner.room.push({ id: 'south', nameLabel: 'South', p: [[0, 3], [8, 3], [8, 6], [0, 6]], storey: 0 });
  for (const [why, p] of [['casing', LOFT([win({ ent: null })], { trim: { casing: 0.1, sides: 'both' } })], ['frame', LOFT([win({ ent: null, frame_colour: '#223344' })])], ['muntins', LOFT([win({ ent: null, type: 'glazing', muntins: [1, 2] })])], ['inner', inner]]) {
    const d = await drawn(p), k = build(d); assert.ok(d.object.some((o) => o.d.some((q) => q.over)), why); k.lower(1); const left = []; k._scen.traverseVisible((m) => { if (m.isMesh && !/^(ground|mark|tak)/.test(m.name)) { const b = new THREE.Box3().setFromObject(m, true); if (b.max.y > 1.5) left.push(m.name + ' ' + b.max.y.toFixed(2)); } }); assert.deepEqual(left, [], why);
  }
});
test('an open window: both parts swing round the same hinge, with one sash and one red pane as high as the window', async () => {
  for (const hingeSide of ['peak', 'side']) {
    const k = build(await drawn(LOFT([win({ hingeSide })]))), [o] = k._opening, S = new IsOpenSurfaces(k); assert.equal(k._opening.length, 1); assert.equal(o.more.length, 1); assert.equal(o.more[0].parent, k._roof); assert.notEqual(o.pivot.parent, k._roof);
    const glass = openGlass(k._opening, () => true); assert.equal(glass.size, new Set(k._meshPerName.fonster_w.map((m) => m.material)).size, 'all of its glass'); o.k = 1; k._setOpening(o); S.update({ states: { [E]: { state: 'on' } } }); k._scen.updateMatrixWorld(true); assert.ok(o.pivot.quaternion.angleTo(o.more[0].quaternion) < 1e-6 && o.pivot.quaternion.w < 0.99);
    const sash = [], red = []; k._scen.traverseVisible((m) => { if (m.name === 'window_sash') sash.push(m); if (m.isMesh && m.material.color?.getHex() === 0xff7d5c) red.push(m); }); assert.deepEqual([sash.length, red.length], [1, 1]); sash[0].geometry.computeBoundingBox(); const h = sash[0].geometry.boundingBox; near(h.max.y - h.min.y, 3.99, hingeSide + ': as high as the glass', 0.03);
    const L = k._meshPerName.fonster_w.map((m) => new THREE.Box3().setFromObject(m, true)).sort((p, q) => p.min.y - q.min.y); if (hingeSide === 'side') { near(L[0].min.x, L[1].min.x, 'the halves in line'); near(L[0].max.z, L[1].max.z, 'and swung as far'); } o.k = 0; k._setOpening(o);
  }
});
test('the sash of a window with a shape of its own is as high as the window', async () => {
  const d = await drawn(LOFT([win({ type: 'free', form: [[0, 0.4], [1.6, 0.4], [1.6, 3.4], [0.8, 4.4], [0, 3.4]] })])), ys = d.openings[0].sash.form.map((q) => q[1]); assert.deepEqual([Math.min(...ys), Math.max(...ys)], [0.4, 4.4]);
});
test('a window on one floor has one part, as before', async () => { const k = build(await drawn(LOFT([win({ height: 1.2 })]))); assert.equal(k._opening[0].more, undefined); assert.equal(k._meshPerName.fonster_w.length, 1); });
test('a blind over all of it goes down with the wall, and what is over the edge is not drawn', async () => {
  const d = await drawn(LOFT([win()])), g = d.object.find((o) => o.n === 'fonster_w').d[0].p, x = (Math.min(...g.filter((_, i) => i % 3 === 0)) + Math.max(...g.filter((_, i) => i % 3 === 0))) / 200, z = g[2] / 100;
  const k = build(d, { fm_blind001: { type: 'rollerShutter', nameLabel: 'Blind', x, z: z + 0.12, y: 0.4, aimDir: 0, m: [160, 16, 400], f: ['#aaaaaa', '#999999'], ent: 'cover.a' } }); near(k.seen('fm_blind001')[1], 4.4, 'whole', 0.06);
  const f = (k._wallFollow = new WallFollow(k)); k.lower(1); const t = f.by.get('fm_blind001'); assert.ok(t && t.on === 'covers' && t.tall, JSON.stringify(t && [t.on, t.tall])); const [, top] = k.seen('fm_blind001'); assert.ok(top < 1.3, 'the blind ends with the wall: ' + top); k.lower(0); near(k.seen('fm_blind001')[1], 4.4, 'and comes back', 0.06);
});
test('the upper part belongs to the floor it is on, not to the roof', async () => {
  const k = build(await drawn(LOFT([win({ ent: null })], { trim: { casing: 0.1 } }))), s = Object.assign(Object.create(Storeys.prototype), { k }); assert.deepEqual(k._meshPerName.fonster_w.map((m) => s.storeyOf(m)).sort(), [0, 1]); assert.deepEqual([...new Set(k._meshPerName.vagg_foder_n0.map((m) => s.storeyOf(m)))], [1], 'the casing: its lower part is drawn with the rest of the ground floor');
});
test('it is drawn with no more meshes than a window on each floor in the same place', async () => {
  const n = async (...l) => { const k = build(await drawn(LOFT(l.map((o) => ({ ...o, ent: null }))))); let all = 0; k._scen.traverse((m) => { if (m.isMesh) all++; }); return all; };
  const high = await n(win()), two = await n(win({ height: 1.2 }), win({ id: 'u', wall: 'u0', height: 1.2 })); assert.ok(high <= two, `${high} and ${two}`);
});

test('one who walks about has the ceiling of the room over the head, on every floor', async () => {
  const M = await fn('indoor-camera'), C = Object.values(M).find((x) => x?.prototype?.ceiling), p = LOFT([], { roof: 'flat', bodyList: [{ id: 'k1', ceilHeight: 2.4, storeys: 2, ceilings: [3] }] }); p.room[1].p = p.room[0].p; const d = await drawn(p), t = Object.assign(Object.create(C.prototype), { k: { _data: d, _room: d.room, _scen: new THREE.Group() } }); t.ceiling(true);
  assert.deepEqual(t.roof.children.map((m) => Math.round(m.position.y * 1000) / 1000), [2.995, 5.695]);
});

// ---------- the sun ----------
test('the sun comes in through the upper half too, in a house and in an apartment on two levels', async () => {
  const GEO = { lat: 59.3, lon: 18.1 }, DAY = new Date(2026, 5, 21, 12), hours = async (o, more) => {
    const d = await drawn(LOFT([{ ...o, wall: 'n2', pos: 2 }], more)), box = new Map(), v = new THREE.Vector3(); for (const q of d.object) { const b = new THREE.Box3(); for (const { p } of q.d) for (let i = 0; i < p.length; i += 3) b.expandByPoint(v.set(p[i] / 100, p[i + 1] / 100, p[i + 2] / 100)); box.set(q.n, b); }
    const mesh = {}; for (const q of d.object) mesh[q.n] = q.d.map((part) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(part.p.map((w) => w / 100), 3)); return { geometry: g }; });
    const k = { _data: d, _room: d.room, _fmStorage: {}, _config: {}, _entMesh: new Map(), _pickGoal: [], _meshPerName: mesh, _entConn: {}, shadowRoot: { activeElement: null }, _hass: { language: 'en', states: {} }, _objBox: () => box, _isLgh: () => d.type === 'apartment' };
    return ((await sunITheRooms(k, DAY, GEO, async () => true)).find((q) => q.id === 'hall')?.per || []).reduce((s, p) => s + (p.end - p.start) / 36e5, 0); };
  for (const more of [{}, { building: { type: 'apartment', tr: 2 } }]) { const a = await hours(win({ height: 1.2 }), more), c = await hours(win({ height: 1.95 }), more), b = await hours(win(), more); assert.ok(b > a + 0.4 && b > c + 0.3, `${JSON.stringify(more)}: ${a}, ${c} and ${b} hours`); }
});
