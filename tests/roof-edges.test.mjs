/* The edge round a roof, the joints of a facade and a kerb on the plot: kept in the file, built on every shape of roof and on a slope, and chosen in the drawing tool. A drawing without them stays as it is. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const W = '../custom_components/windowlit/www/windowlit/', F = W + 'fn/';
const P = await import(F + 'planbuild.js'), { planForm, planToStorage } = await import(F + 'planbuild-format.js'), E = await import(F + 'drawer-edges.js'), { hasEdges, kerbFields, roofEdge, wallJoints } = await import(F + 'edge-fields.js');
const { groundAt } = await import(F + 'ground-height.js'), M = await import(F + 'drawer-materials.js'), { default: planner } = await import(F + 'drawer.js'), G = await import(F + 'planbuild-ground.js');
const { greeneryMethods } = await import(F + 'drawer-green.js'), body = Object.values(await import(F + 'drawer-body.js')).find((x) => x?.krOthers);

const copy = (v) => JSON.parse(JSON.stringify(v)), EDGE = { h: 0.3, out: 0.1, color: '#ffffff' }, SHAPES = ['flat', 'gable', 'hip', 'shed'];
// an L of 8 x 6 m with a corner that goes in, 2.4 m to the ceiling
const file = (roof = {}, change = () => {}) => { const p = { v: 2, use: true, name: 'T', bodies: [{ id: 'k1', floors: 1, ceiling: 2.4, base: 0, roof: { shape: 'gable', pitch: 27, ridge: 'x', eaves: 0.3, ...roof } }],
  walls: [['n', [0, 0], [8, 0]], ['e', [8, 0], [8, 3]], ['e2', [8, 3], [5, 3]], ['e3', [5, 3], [5, 6]], ['s', [5, 6], [0, 6]], ['w', [0, 6], [0, 0]]].map(([id, a, b]) => ({ id, a, b, t: 0.2, floor: 0 })),
  rooms: [{ id: 'a', name: 'A', floor: 0, p: [[0, 0], [8, 0], [8, 3], [5, 3], [5, 6], [0, 6]] }], openings: [{ id: 'o', wall: 'n', type: 'window', pos: 2, width: 1.2, sill: 0.9, height: 1.2 }] }; change(p, Object.fromEntries(p.walls.map((w) => [w.id, w]))); return p; };
const build = (p) => P.buildHouseEverything(planForm(copy(p))), kept = (p) => copy(planToStorage(planForm(copy(p)))), named = (d, re) => d.object.filter((o) => re.test(o.n));
const pts = (l) => l.flatMap((o) => o.d).flatMap((q) => Array.from({ length: q.p.length / 3 }, (_, i) => q.p.slice(i * 3, i * 3 + 3))), range = (l, k) => { const v = pts(l).map((q) => q[k]); return [Math.min(...v), Math.max(...v)]; };
const near = (a, b, e = 0.2, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} is not ${b}`);
/** Cubic metres of a closed shape: above nothing when every side is turned outwards. */
const volume = (q) => { let v = 0; for (let k = 0; k < q.i.length; k += 3) { const [a, b, c] = [0, 1, 2].map((j) => q.p.slice(q.i[k + j] * 3, q.i[k + j] * 3 + 3)); v += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); } return v / 6e6; };
const closed = (q, m, below = null) => { const n = new Map(), key = (i) => q.p.slice(i * 3, i * 3 + 3).join(); for (let k = 0; k < q.i.length; k += 3) for (let j = 0; j < 3; j++) { const a = key(q.i[k + j]), b = key(q.i[k + (j + 1) % 3]); if (a === b) continue; n.set(a + '|' + b, (n.get(a + '|' + b) || 0) + 1); }
  for (const [k, v] of n) if (below == null || k.split('|').some((s) => Math.abs(+s.split(',')[1] - below(s.split(',').map(Number))) > 4)) assert.equal(n.get(k.split('|').reverse().join('|')), v, `${m} is open at ${k}`); };

test('a drawing without any of it is built and saved as before, and fetches nothing', async () => {
  for (const n of ['villa-1-storey', 'show-home', 'flat-2-rooms', 'flat-two-levels', 'studio-stairs']) {
    const p = JSON.parse(readFileSync(new URL(`../demo_homes/${n}.json`, import.meta.url), 'utf8')), plan = planForm(p); assert.ok(!hasEdges(P.normPlan(plan)), n); assert.equal(JSON.stringify(planToStorage(plan)).match(/"edge":\{|"joints"|"kerb"/), null, n);   // the stairs of a deck have the number of its edge
    const d = await P.buildHouseEverything(p); assert.deepEqual(named(d, /^(tak_fasad_|yta_fog_|mark_kerb_)/), [], n);
  }
  for (const shape of SHAPES) assert.deepEqual(named(await build(file({ shape })), /^(tak_fasad_|yta_fog_|mark_kerb_)/), [], shape);
});

test('what is chosen is in the saved file and comes back the same, and what is not possible is put right', () => {
  const p = file({ edge: { h: 0.25, out: 0, color: '#FDFBF6' } }, (q, x) => { x.n.joints = { step: 0.15, from: 2.2, color: '#A3AAB3' }; x.e.joints = { step: 0.2 }; q.lines = [{ id: 'l1', kind: 'kerb', p: [[0, 9], [6, 9]], w: 0.15, h: 0.07, color: '#ACA395' }, { id: 'l2', kind: 'kerb', p: [[0, 10], [6, 10]] }]; });
  const one = kept(p), two = kept(one); assert.deepEqual(one, two); assert.deepEqual(one.bodies[0].roof.edge, { h: 0.25, out: 0, color: '#fdfbf6' });
  const of = (id) => one.walls.find((w) => w.id === id).joints; assert.deepEqual([of('n'), of('e'), of('s')], [{ step: 0.15, from: 2.2, color: '#a3aab3' }, { step: 0.2 }, undefined]);
  const { normOutdoor } = G; assert.deepEqual(planToStorage({ ...planForm(p), ...normOutdoor(planForm(p)) }).lines.map(({ kind, w, h, color }) => [kind, w, h, color]), [['kerb', 0.15, 0.07, '#aca395'], ['kerb', 0.12, 0.1, undefined]]);
  for (const v of [null, undefined, 1, 'x', []]) assert.equal(roofEdge(v), null); for (const v of [null, {}, [], { step: 'x' }, { step: true }]) assert.equal(wallJoints(v), null);
  assert.deepEqual(roofEdge({ h: 9, out: -1, colour: 'red' }), { h: 1, out: 0, colour: '#fdfbf6' }); assert.deepEqual(roofEdge({}), { h: 0.2, out: 0.05, colour: '#fdfbf6' }); assert.deepEqual(wallJoints({ step: 0, from: 99, colour: 7 }), { step: 0.05, from: 5 }); assert.deepEqual(kerbFields({ w: 'x', h: 7 }), { h: 0.5, w: 0.12 });
});

test('the edge goes all round a flat roof, along the eaves and up the gables of the others, and is put away with the roof', async () => {
  for (const shape of SHAPES) {
    const without = await build(file({ shape })), d = await build(file({ shape, edge: EDGE })), l = named(d, /^tak_fasad_kant_/), roof = named(without, /^tak_(platt|sadel|valm|pulpet)/), m = shape; assert.ok(l.length, m);
    for (const o of l) { assert.ok(d.groups.roof.includes(o.n), o.n); for (const q of o.d) { assert.equal(d.material[q.m].c, '#ffffff'); assert.ok(volume(q) > 0.001, `${m} is inside out`); closed(q, m); } }
    // ten centimetres outside the roof on every side
    for (const k of [0, 2]) { const [a, b] = range(l, k), [c, e] = range(shape === 'flat' ? named(without, /^vagg_|^yttervagg|^wall_/).length ? named(without, /^vagg_|^yttervagg|^wall_/) : roof : roof, k); near(a, c - 10, 2.5, m); near(b, e + 10, 2.5, m); }
    assert.deepEqual(without.object.map((o) => JSON.stringify(o)).filter((s) => !d.object.some((o) => JSON.stringify(o) === s)), [], `${m}: the rest of the house is as it was`);
  }
  const [low, high] = range(named(await build(file({ shape: 'gable', edge: EDGE })), /^tak_fasad_kant_/), 1); assert.ok(high - low > 140, 'the bargeboards go all the way up to the ridge');
  const [a, b] = range(named(await build(file({ shape: 'flat', edge: EDGE })), /^tak_fasad_kant_/), 1); near(b - a, 30, 1, 'the edge of a flat roof');
});

test('the joints lie outside the facade, at the distance that was chosen, and not over a window', async () => {
  const d = await build(file({ shape: 'flat' }, (q, x) => { x.n.joints = { step: 0.3, from: 0.6, color: '#223344' }; })), [o] = named(d, /^yta_fog_/); assert.equal(o.n, 'yta_fog_n'); assert.equal(d.material[o.d[0].m].c, '#223344');
  const y = [...new Set(pts([o]).map((q) => Math.round(q[1])))].sort((p, q) => p - q); assert.ok(y[0] >= 60 && y.length >= 8, y.join()); for (let i = 2; i < y.length; i += 2) near(y[i] - y[i - 2], 30, 1.1);
  const [x0] = range(named(d, /^golv_a$/), 0), tris = o.d.flatMap((q) => Array.from({ length: q.i.length / 3 }, (_, k) => q.i.slice(3 * k, 3 * k + 3).map((v) => q.p.slice(3 * v, 3 * v + 3))));
  for (const t of tris) { const mid = [0, 1].map((k) => (t[0][k] + t[1][k] + t[2][k]) / 3); assert.ok(!(mid[0] > x0 + 145 && mid[0] < x0 + 255 && mid[1] > 95 && mid[1] < 205), `a joint over the window at ${mid}`); }
  assert.ok(!d.groups.roof.includes('yta_fog_n'));
});

test('a joint is in front of its wall whatever the wall measures: the two never lie in the same plane', async () => {
  for (const t of [0.1, 0.15, 0.2, 0.23, 0.29, 0.31, 0.375]) for (const at of [0, 0.005, -0.42]) {
    const d = await build(file({}, (q) => { for (const w of q.walls) { w.t = t; w.joints = { step: 0.5 }; w.a = w.a.map((v) => v + at); w.b = w.b.map((v) => v + at); } q.rooms[0].p = q.rooms[0].p.map((c) => c.map((v) => v + at)); }));
    for (const [id, k, out] of [['n', 2, -1], ['e', 0, 1], ['s', 2, 1], ['w', 0, -1]]) { const face = (re) => range(named(d, re), k)[out > 0 ? 1 : 0] * out, gap = face(new RegExp(`^yta_fog_${id}$`)) - face(new RegExp(`^vagg_${id}$`)); assert.ok(gap >= 0.4 && gap <= 2.1, `${id} ${t} ${at}: ${gap} cm`); }
  }
});

test('a kerb follows the ground on a plot that slopes, goes down into it, and is level on a flat one', async () => {
  const line = { id: 'l1', kind: 'kerb', p: [[-2, 9], [6, 9], [6, 12]], w: 0.2, h: 0.1, color: '#aca395' };
  for (const slope of [false, true]) {
    const p = file({}, (q) => { q.plot = { p: [[-6, -4], [14, -4], [14, 14], [-6, 14]] }; q.lines = [line]; if (slope) q.heights = [{ x: -6, z: 9, h: 0 }, { x: 14, z: 9, h: 2 }, { x: 6, z: 14, h: 1.5 }]; });
    const plan = planForm(copy(p)); if (slope) assert.equal((plan.height || []).length, 3); const d = await P.buildHouseEverything(plan), [o] = named(d, /^mark_kerb_/); assert.equal(o.n, 'mark_kerb_l1'); assert.equal(d.material[o.d[0].m].c, '#aca395');
    closed(o.d[0], 'the kerb', ([x, , z]) => groundAt(d, x / 100, z / 100) * 100 - 10); const q = pts([o]); let most = -1e9, least = 1e9;
    for (let i = 0; i < q.length; i += 4) { const [a, b, c, e] = q.slice(i, i + 4), g = groundAt(d, (a[0] + b[0]) / 200, (a[2] + b[2]) / 200) * 100; near(a[1] - g, 10, 0.2, 'over the ground'); near(b[1], a[1]); near(c[1] - g, -10, 0.2, 'down in it'); near(e[1], c[1]); most = Math.max(most, g); least = Math.min(least, g); }
    assert.ok(slope ? most - least > 20 : most - least < 0.1, `${most} ${least}`);
  }
});

const hand = (plan) => { const said = []; return Object.assign(Object.create(planner), greeneryMethods, body, { said, _mat: M, k: { _hass: { areas: {}, states: {} } }, dlg: { querySelector: () => null, querySelectorAll: () => [] }, plan: planForm(plan), hist: [], forward: [], fieldBack: [], fieldAgain: [], cameWith: {}, departure: new Set(), folds: {}, chain: null, roomP: null, selected: null, facadePick: null, storey: 0,
  krMode: 'house', tools: 'choose', kr: 'k1', drawSide() {}, draw() {}, updStorey() {}, buttonDrawer() {}, notify(s) { said.push(s); }, modeKey(s) { said.push(s); }, before() { this.hist.push(JSON.stringify(this.plan)); }, after() {}, outdoorNewItem() {} }); };
const field = (data, value) => { const t = { id: 'x', value, dataset: data, wrong: false, setAttribute(k) { if (k === 'aria-invalid') t.wrong = true; } }; return t; };

test('the edge is chosen in the panel of the roof', () => {
  const m = hand(file()), put = (what, v) => { const t = field({ krf: 'edge-' + what }, v), n = m.hist.length; assert.equal(m.krOthers(t), true); return t.wrong ? 'no' : m.hist.length - n; }, edge = () => m.plan.bodyList[0].roof.edge;
  assert.match(E.edgeHtml(m.krValues(m.plan.bodyList[0]).roof), /value="0"/); assert.equal(put('h', '25'), 1); assert.deepEqual(edge(), { h: 0.25, out: 0.05, colour: '#fdfbf6' }); assert.equal(put('out', '7,5'), 1); assert.equal(put('colour', '#112233'), 1); assert.deepEqual(edge(), { h: 0.25, out: 0.075, colour: '#112233' });
  for (const [k, v] of [['h', '3'], ['h', '101'], ['h', 'x'], ['h', ''], ['out', '-1'], ['out', '101']]) assert.equal(put(k, v), 'no', `${k} ${v}`); assert.equal(put('h', '0'), 1); assert.ok(!('edge' in m.plan.bodyList[0].roof)); assert.equal(m.plan.bodyList[0].roof.form, 'gableRoof');
  const flat = hand(file({ shape: 'flat' })), high = (v) => { const t = field({ krf: 'up' }, v); flat.krOthers(t); return flat.plan.bodyList[0].roof.up; }; assert.equal(high('55'), 0.55); assert.equal(high('5'), 0.55, 'too low is refused'); assert.equal(high('201'), 0.55);
  assert.equal(E.edgeHtml({ form: 'none' }), ''); assert.ok(m.said.every((s) => s && !/[{}]|undefined|NaN/.test(s)), m.said.join(' / '));
});

test('the joints are chosen for a wall and for the whole house, and never for a wall between rooms', () => {
  const m = hand(file({}, (q) => { q.walls.push({ id: 'mid', a: [3, 0], b: [3, 6], t: 0.1, floor: 0 }); })), put = (what, v) => { const t = field({ fasc: 'joints:' + what }, v), n = m.hist.length; M.facadeColour(m, null, t); return t.wrong ? 'no' : m.hist.length - n; }, of = (id) => m.plan.wallList.find((w) => w.id === id).joints;
  m.selected = { type: 'wall', id: 'n' }; assert.equal(put('step', '15'), 1); assert.deepEqual(of('n'), { step: 0.15 }); assert.equal(put('from', '2,2'), 1); assert.equal(put('colour', '#A3AAB3'), 1); assert.deepEqual(of('n'), { step: 0.15, from: 2.2, colour: '#a3aab3' }); assert.ok(!of('e'));
  for (const [k, v] of [['step', '2'], ['step', 'x'], ['from', '6'], ['from', '']]) assert.equal(put(k, v), 'no', `${k} ${v}`);
  m.selected = null; assert.equal(put('step', '20'), 1); assert.deepEqual(m.plan.wallList.filter((w) => w.joints).map((w) => w.id), ['n', 'e', 'e2', 'e3', 's', 'w']); assert.equal(put('step', '0'), 1); assert.ok(m.plan.wallList.every((w) => !('joints' in w)));
  assert.equal(E.jointsHtml(m.plan, m.plan.wallList.filter((w) => w.id === 'mid')), ''); assert.ok(m.said.every((s) => s && !/[{}]|undefined|NaN/.test(s)), m.said.join(' / '));
});

test('a kerb is drawn as a line and has a width, a height and a colour', () => {
  const m = hand(file()); m.krMode = 'plot'; m.greeneryLine = () => 'kerb'; m.greeneryAddLine([[0, 9], [6, 9]]); const l = () => m.plan.lines[0]; assert.equal(l().sort, 'kerb'); assert.equal(l().h, 0.1);
  const put = (a, v) => { const t = field({ ute: `${a}:0` }, v), n = m.hist.length; m.greeneryOthers(a, 0, t); return t.wrong || m.hist.length === n ? 'no' : 1; };
  assert.equal(put('glh', '0,07'), 1); assert.equal(put('glw', '0.2'), 1); assert.equal(put('glc', '#ACA395'), 1); assert.deepEqual([l().h, l().w, l().colour], [0.07, 0.2, '#aca395']); for (const [k, v] of [['glh', '0.6'], ['glh', '0'], ['glw', '0.01'], ['glw', 'x']]) assert.equal(put(k, v), 'no', `${k} ${v}`);
  assert.deepEqual(kept(planToStorage(m.plan)).lines[0].kind, 'kerb');
});

test('every field has a label of its own and is large enough to press', () => {
  const plan = planForm(file({ edge: EDGE }, (q, x) => { x.n.joints = { step: 0.2 }; })), html = [E.edgeHtml(plan.bodyList[0].roof), E.jointsHtml(plan, plan.wallList), E.kerbHtml({ sort: 'kerb', p: [], h: 0.1 }, 0, 'Kerb <1>')].join('');
  const ids = [...html.matchAll(/<input id="([^"]+)"/g)].map((x) => x[1]); assert.equal(ids.length, 9); assert.equal(new Set(ids).size, 9); for (const id of ids) assert.ok(html.includes(`<label for="${id}">`), id); for (const [, s] of html.matchAll(/type="color"([^>]*)>/g)) assert.match(s, /min-height:44px/); assert.ok(!html.includes('<1>'));
});

test('the preview shows the same shapes, without what goes away with the roof when it is off', () => {
  const plan = planForm(file({ shape: 'flat', edge: EDGE }, (q, x) => { x.n.joints = { step: 0.3 }; })), all = E.edgePieces(plan, true), low = E.edgePieces(plan, false); assert.ok(all.some((s) => /^tak_fasad_kant_/.test(s.n) && s.colour === '#ffffff')); assert.deepEqual([...new Set(low.map((s) => s.n))], ['yta_fog_n']);
  for (const s of all) for (let i = 0; i < s.p.length; i += 3) assert.ok(s.p[i] > -0.6 && s.p[i] < 8.6 && s.p[i + 2] > -0.6 && s.p[i + 2] < 6.6, `${s.n} ${s.p.slice(i, i + 3)}`); assert.deepEqual(E.edgePieces(planForm(file()), true), []);
});
test('a flat roof can lie higher above the ceiling: the walls go up to it, with and without an edge, and the chimney stands on it', async () => {
  const low = await build(file({ shape: 'flat' })), high = file({ shape: 'flat', height: 0.55, parts: [{ id: 'c', type: 'chimney', x: 2, z: 2, w: 0.6, d: 0.6 }] });
  near(range(named(low, /^tak_a$/), 1)[1], 260); assert.equal(kept(high).bodies[0].roof.height, 0.55); const up_ = (height) => planForm(file({ shape: 'flat', height })).bodyList[0].roof.up; assert.equal(up_(0.2), undefined, 'the usual height is not saved');
  assert.deepEqual([9, 0, 'x', null, true].map(up_), [2, 0.1, undefined, undefined, undefined]);
  for (const edge of [undefined, EDGE]) {
    const d = await build({ ...high, bodies: [{ ...high.bodies[0], roof: { ...high.bodies[0].roof, ...(edge ? { edge } : {}) } }], walls: high.walls.map((w) => ({ ...w, joints: { step: 0.15, from: 2.2 } })) }), up = named(d, /^tak_fasad_(n|e|e2|e3|s|w)$/), kant = named(d, /^tak_fasad_kant/);
    near(range(named(d, /^tak_a$/), 1)[1], 295); assert.equal(up.length, 6); near(range(up, 1)[0], 240); near(range(up, 1)[1], edge ? 265 : 295); assert.equal(kant.length, edge ? 1 : 0); if (edge) near(range(kant, 1)[1], 295.5);
    for (const q of up.flatMap((o) => o.d)) { closed(q, 'the wall above'); assert.ok(volume(q) > 0); }
    assert.ok(range(named(d, /^tak_fasad_fog/), 1)[1] > 250, 'the joints go on up there'); assert.ok(up.every((o) => d.groups.roof.includes(o.n)), 'put away with the roof');
    const c = range(named(d, /^chimney_/), 1); near(c[0], 285); near(c[1], 395);
  }
  const gable = await build(file({ height: 0.55 })); assert.deepEqual(named(gable, /^tak_fasad_/), [], 'only a flat one');
});
