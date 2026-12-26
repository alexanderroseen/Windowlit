/* Casings, drip sills, window sills and passages in the drawing tool (HUS-GUI, assignment 124): one choice for the whole house, a change for one opening, the same pieces in the
   drawing, the preview and the finished house, and an old drawing that is not touched. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), F = new URL('fn/', W), load = (n) => import(new URL(n, F));
const { default: planner } = await load('drawer.js'), { openingMethods } = await load('drawer-openings.js'), { normPlan, normTrim, buildHouseEverything, buildHouse, nameOfOpening } = await load('planbuild.js');
const { planForm, planToStorage } = await load('planbuild-format.js'), { translateData } = await load('field-names.js'), S = await load('opening-styles.js'), { r3Methods } = await load('draw3d.js'), THREE = await import(new URL('three.module.min.js', W));
const J = JSON.stringify, copy = (x) => JSON.parse(J(x)), near = (a, b, m = '', e = 0.0011) => assert.ok(Math.abs(a - b) < e, `${m}: ${a} and ${b}`);
const wall = (id, a, b, o = {}) => ({ id, a, b, t: 0.3, storey: 0, ...o }), room = (id, p, o = {}) => ({ id, nameLabel: id, storey: 0, p, ...o });
const win = (id, w, pos, o = {}) => ({ id, wall: w, type: 'windowPane', pos, width: 1.2, height: 1.2, sill: 0.9, ...o }), door = (id, w, pos, o = {}) => ({ id, wall: w, type: 'door', pos, width: 0.9, height: 2.1, ...o });
// two rooms beside each other. Outdoors is up in the drawing (z below 0) along the wall n.
const plan = (openings, trim, more = {}) => normPlan({ wallList: [wall('n', [0, 0], [8, 0]), wall('e', [8, 0], [8, 5]), wall('s', [8, 5], [0, 5]), wall('w', [0, 5], [0, 0]), wall('mid', [4, 0], [4, 5])], room: [room('Hall', [[0, 0], [4, 0], [4, 5], [0, 5]]), room('Den', [[4, 0], [8, 0], [8, 5], [4, 5]])], openings, trim, ...more });
const ALL = { casing: 0.09, color: '#5c4232', ledge: true, board: 0.125 };
const pieces = (p, id) => { const o = p.openings.find((x) => x.id === id), w = p.wallList.find((x) => x.id === o.wall); return S.trimPieces(p, w, o, p.openings.filter((x) => x.wall === w.id), 2.4); };
const span = (L, k) => { const v = L.flatMap((x) => x.q.map((q) => q[k])); return [Math.min(...v), Math.max(...v)]; }, of = (L, kind, side) => L.filter((x) => x.kind === kind && (side == null || x.side === side));
const AROUND = /^(vagg_foder_|fonsterbrada_)/, around = (d) => d.object.filter((o) => AROUND.test(o.n));
const volume = ({ p, i }) => { let v = 0; for (let k = 0; k < i.length; k += 3) { const [a, b, c] = [0, 1, 2].map((n) => p.slice(i[k + n] * 3, i[k + n] * 3 + 3)); v += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); } return v / 6; };

test('nothing is chosen: nothing is saved and nothing is drawn, in every example home', async () => {
  for (const f of readdirSync(new URL('demo_homes/', W)).filter((x) => x.endsWith('.json'))) {
    const raw = JSON.parse(readFileSync(new URL('demo_homes/' + f, W), 'utf8')), p = planForm(copy(raw)); if (!p.wallList.length) continue;
    assert.ok(!('trim' in p) && p.openings.every((o) => !('trim' in o) && !('passage' in o)), f); assert.equal(around(await buildHouseEverything(p)).length, 0, f);
  }
  for (const v of [null, 7, 'x', [], {}, { casing: 0 }, { casing: 'x', color: 'red', sides: 'up', ledge: 1, boardMaterial: 'gold' }, { color: '#112233' }]) assert.equal(normTrim(v, true), null, J(v));
  assert.deepEqual(normTrim({ casing: 9, color: '#ABCDEF', board: -1, junk: 1 }), { casing: 0.3, color: '#abcdef', board: 0 });
});
test('the whole house: outdoors round the windows and the outer doors, a sill indoors, nothing between two rooms', () => {
  const p = plan([win('a', 'n', 2), door('b', 'n', 6), door('c', 'mid', 2)], ALL), a = pieces(p, 'a'), b = pieces(p, 'b');
  assert.deepEqual(pieces(p, 'c'), []); assert.deepEqual([...new Set([...a, ...b].filter((x) => x.kind !== 'board').map((x) => x.side))], [-1], 'the side without a room');
  const c = of(a, 'casing'); near(span(c, 0)[0], 1.31); near(span(c, 0)[1], 2.69); near(span(c, 1)[0], 0.87); near(span(c, 1)[1], 2.19); assert.ok(c.every((x) => x.c === '#5c4232' && Math.abs(x.d1 - x.d0 - 0.025) < 1e-9 && x.d0 === 0.15));
  const [l] = of(a, 'ledge'); near(span([l], 0)[0], 1.29); near(span([l], 0)[1], 2.71); near(l.d1, 0.21);
  const [s] = of(a, 'board'); assert.equal(s.side, 1, 'in the room'); near(s.d1, 0.275); near(span([s], 0)[0], 1.35); assert.equal(s.c, '#fdfbf6');
  assert.equal(of(b, 'ledge').length + of(b, 'board').length, 0, 'a door has no sills'); near(span(b, 1)[0], 0); assert.equal(b.length, 3);
});
test('one opening is different, and only the difference is saved', () => {
  const p = plan([win('a', 'n', 2, { trim: { color: '#ffffff', board: 0.2, boardMaterial: 'stone' } }), win('b', 'n', 6, { trim: { casing: 0, ledge: false, board: 0 } }), door('c', 'mid', 2, { trim: { sides: 'both' } })], ALL);
  assert.deepEqual(p.openings[0].trim, { color: '#ffffff', board: 0.2, boardMaterial: 'stone' }); assert.ok(of(pieces(p, 'a'), 'casing').every((x) => x.c === '#ffffff')); near(of(pieces(p, 'a'), 'board')[0].d1, 0.35);
  assert.deepEqual(pieces(p, 'b'), []); assert.deepEqual([...new Set(pieces(p, 'c').map((x) => x.side))].sort(), [-1, 1]); assert.ok(pieces(p, 'c').every((x) => x.kind === 'casing'));
  assert.equal(pieces(plan([win('a', 'n', 2, { trim: { casing: 0.07 } })]), 'a').length, 4, 'one opening alone, with nothing for the house: all four sides when there is no drip sill');
});
test('both sides: a drip sill indoors too, but not where there is a window sill', () => {
  const L = (trim) => of(pieces(plan([win('a', 'n', 2, { trim })], ALL), 'a'), 'ledge').map((x) => x.side).sort(); assert.deepEqual(L({ sides: 'both', board: 0 }), [-1, 1]); assert.deepEqual(L({ sides: 'both' }), [-1]);
});
test('openings close to each other share the wall between them', () => {
  const p = plan([win('a', 'n', 1.5), win('b', 'n', 2.8), win('c', 'n', 5), door('d', 'n', 6.08)], ALL), [a, b, c] = ['a', 'b', 'c'].map((id) => pieces(p, id)), kind = (L, k) => span(of(L, k), 0);
  assert.ok(kind(a, 'casing')[1] <= kind(b, 'casing')[0] && kind(b, 'casing')[0] - kind(a, 'casing')[1] < 0.005); assert.ok(kind(a, 'ledge')[1] <= kind(b, 'ledge')[0] + 1e-9); assert.ok(kind(a, 'board')[1] <= kind(b, 'board')[0]);
  assert.ok(kind(c, 'board')[1] <= 5.63 + 1e-9, 'never into a doorway'); near(kind(c, 'board')[0], 4.35);
  const q = plan([win('a', 'n', 1.5), win('b', 'n', 2.9)], ALL); near(kind(pieces(q, 'a'), 'ledge')[1], 2.2, 'two drip sills meet in the middle'); near(kind(pieces(q, 'b'), 'ledge')[0], 2.2);
});
test('a wall drawn the other way, a slanting wall and a shape of its own: outside is still outside and every body is whole', async () => {
  const P = [[0, 0], [6, -2], [7, 3], [1, 5]], shape = [[0, 0.9], [1.2, 0.9], [1.2, 1.6], [0.6, 2.1], [0, 1.6]];
  for (const flip of [false, true]) for (const form of [null, shape, shape.slice().reverse(), [[0.6, 0.9], [1.2, 2.1], [0, 2.1]]]) {
    const ends = P.map((a, i) => [a, P[(i + 1) % 4]]).map((e) => (flip ? e.slice().reverse() : e)), p = normPlan({ wallList: ends.map(([a, b], i) => wall('v' + i, a, b)), room: [room('r', P)], openings: ends.map((_, i) => win('o' + i, 'v' + i, 2.2, form ? { type: 'free', form } : {})), trim: ALL });
    const d = await buildHouseEverything(p), L = around(d), mid = [d.room[0].box[0] + d.room[0].box[2], d.room[0].box[1] + d.room[0].box[3]].map((v) => v * 50); assert.ok(L.length >= 4);
    for (const o of L) for (const part of o.d) { assert.ok(volume(part) > 1, `${o.n} ${flip}: the sides face out`); assert.ok(part.p.every(Number.isFinite)); assert.ok(d.material[part.m]); }
    const dist = (L) => { let s = 0, n = 0; for (const o of L) for (const { p } of o.d) for (let i = 0; i < p.length; i += 3) { s += Math.hypot(p[i] - mid[0], p[i + 2] - mid[1]); n++; } return s / n; };
    for (let i = 0; i < 4; i++) { const wallD = dist(d.object.filter((o) => o.n === 'fonster_o' + i)); assert.ok(dist(L.filter((o) => o.n === 'vagg_foder_v' + i)) > wallD, 'the casing is farther out than the glass'); const b = L.filter((o) => o.n === 'fonsterbrada_o' + i); if (b.length) assert.ok(dist(b) < wallD, 'the sill is in the room'); }
    if (form && form.length === 3) assert.ok(!L.some((o) => /^fonsterbrada/.test(o.n)), 'no flat bottom, no sill');
  }
});
test('few draw calls: one per colour on the ground floor, one per wall upstairs, and a doorway upstairs is not filled', async () => {
  const up = (o) => ({ ...o, storey: 1 }), base = plan([], ALL), two = normPlan({ ...base, storeys: 2, wallList: [...base.wallList, ...base.wallList.map((w) => up({ ...w, id: 'u' + w.id }))], room: [...base.room, ...base.room.map((r) => up({ ...r, id: 'u' + r.id }))],
    openings: [win('a', 'n', 1.5), win('b', 'n', 6), win('c', 's', 2), win('d', 'un', 1.5), win('e', 'un', 6), door('f', 'us', 2), win('g', 'us', 6)] }), d = await buildHouseEverything(two), L = around(d), G = (x) => (d.groups.roof.includes(x.n) ? 'up' : d.groups.wall.includes(x.n) ? 'wall' : 'house');
  assert.deepEqual([...new Set(L.filter((o) => G(o) !== 'up').flatMap((o) => o.d.map((x) => G(o) + x.m)))].sort(), ['housefm_fdfbf6', 'wallfoder_5c4232']);
  assert.equal(L.find((o) => o.n === 'vagg_foder_un').d.length, 1); assert.equal(G(L.find((o) => o.n === 'vagg_foder_un')), 'up'); assert.equal(G(L.find((o) => o.n === 'fonsterbrada_d')), 'up');
  assert.equal(L.find((o) => o.n === 'vagg_foder_n').d.length, 8, 'on the ground floor each piece is by itself, for the one who walks and looks');
  const s = L.find((o) => o.n === 'vagg_foder_us').d; assert.equal(s.length, 4, 'three round the door and the window as one');
  assert.equal(nameOfOpening(d, 'fonsterbrada_a'), 'Window sill in Hall'); assert.equal(new Set(d.object.map((o) => o.n)).size, d.object.length);
});
test('a passage has no door in it: the wall above stays, or it is open to the ceiling', async () => {
  const high = (d) => d.object.find((o) => o.n === 'vagg_mid').d.filter((x) => Math.min(...x.p.filter((_, i) => i % 3 === 1)) > 150).length;
  for (const [passage, above] of [['wall', 1], ['ceiling', 0], ['x', 1]]) {
    const p = plan([door('c', 'mid', 2, { passage, ent: 'binary_sensor.c' })]), d = await buildHouseEverything(p), leaf = d.object.some((o) => o.n === 'dorr_c');
    assert.equal(high(d), above, passage); assert.equal(leaf, passage === 'x'); assert.equal(d.openings.length, passage === 'x' ? 1 : 0); assert.equal(p.openings[0].ent, 'binary_sensor.c', 'the sensor is still there when the door comes back');
    assert.equal(buildHouse(p).object.some((o) => o.n === 'dorr_c'), leaf);
  }
  assert.ok(!('passage' in plan([win('a', 'n', 2, { passage: 'wall' })]).openings[0]));
});
test('the choices are still there after saving and reading, in both formats, and a file goes out and in', () => {
  const openings = [win('a', 'n', 2, { trim: { casing: 0, ledge: false, sides: 'both', board: 0.3, boardMaterial: 'wood' } }), door('c', 'mid', 2, { passage: 'ceiling' })];
  for (const more of [{}, { wallList: plan([]).wallList.map((w) => ({ ...w, facade: 'brick' })) }]) {
    const p = plan(openings, { ...ALL, sides: 'both', boardMaterial: 'stone' }, more), s = copy(planToStorage(p)); assert.equal(s.v === 2, !!more.wallList, 'both ways of saving are tried');
    for (const back of [planForm(copy(s)), planForm(translateData(copy(s)))]) { if (!back.wallList.length) continue; assert.deepEqual(back.trim, p.trim); assert.deepEqual(back.openings, p.openings); }
    assert.ok(planForm(translateData(copy(s))).wallList.length, 'read as the card reads it');
  }
  const p = plan(openings, ALL); assert.equal(J(planForm(copy(p))), J(p));
});

/** The planner with a drawing in its hand; everything goes through the same doors as in the browser. */
function hand(p, selected = null) {
  const panel = { html: '', set innerHTML(v) { this.html = v; this.again = /data-trhouse/.test(v) ? { dataset: { trhouse: '1' } } : null; }, get innerHTML() { return this.html; }, querySelectorAll(q) { return q.includes('[data-trhouse]') && this.again ? [this.again] : []; } };
  const m = Object.assign(Object.create(planner), openingMethods, { said: [], panel, k: { _hass: { areas: {}, states: {} }, shadowRoot: {} }, dlg: { querySelector: () => null, querySelectorAll: () => [] }, plan: normPlan(p), hist: [], forward: [], chain: null, roomP: null, selected, storey: 0, modeEl: {}, folds: {}, rvHtml: () => '', ulOthers() {}, vfOthers() {}, dkOthers() {}, viOthers() {}, krOthers() {},
    draw() {}, drawSide() { const o = this.selected && this.plan.openings.find((x) => x.id === this.selected.id); if (o) this.openingPanel(panel, o, this.plan.wallList.find((w) => w.id === o.wall)); else panel.innerHTML = this.trimPanel(); }, updTools() {}, updStorey() {}, updHouse() {}, tallySuggestion() {}, ulCancel() {}, ul: () => true, notify(t) { if (t) this.said.push(t); }, modeKey() {} });
  m.drawSide(); return m;
}
const change = (m, key, field, value) => m.others({ target: { id: '', value: String(value), dataset: { [key]: field }, closest: () => null, setAttribute() {}, removeAttribute() {} } });
const chosen = (m, id) => new RegExp(`id="${id}"[^]*?<option value="([^"]*)" selected`).exec(m.panel.html)?.[1];
test('for the whole house in the panel: chosen, taken back and taken away', () => {
  const m = hand(plan([win('a', 'n', 2)])), before = J(m.plan); assert.equal(chosen(m, 'rthtcasing'), '0'); assert.doesNotMatch(m.panel.html, /type="color"/);
  change(m, 'tr', 'casing', 0.09); assert.deepEqual(m.plan.trim, { casing: 0.09 }); assert.equal(chosen(m, 'rthtcasing'), '0.09'); assert.match(m.panel.html, /type="color"/); assert.equal(m.said.at(-1), 'Casing: 9 cm.');
  change(m, 'tr', 'color', '#5c4232'); change(m, 'tr', 'ledge', 'yes'); change(m, 'tr', 'board', 0.125); change(m, 'tr', 'boardMaterial', 'wood'); assert.deepEqual(m.plan.trim, { ...ALL, boardMaterial: 'wood' }); assert.equal(m.said.at(-1), 'Material of the window sill: Wood.');
  assert.equal(J(normPlan(m.plan).trim), J(m.plan.trim)); assert.ok(m.changed() !== undefined); for (let i = 0; i < 5; i++) m.undo(); assert.equal(m.plan.trim, null); assert.equal(J(normPlan(m.plan)), before); m.doAbout(); assert.deepEqual(m.plan.trim, { casing: 0.09 });
  change(m, 'tr', 'casing', 0); assert.equal(m.plan.trim, null); assert.equal(hand(plan([])).panel.html, '', 'nothing to choose without an opening');
});
test('for one opening in the panel: as the house, something else, and back', () => {
  const m = hand(plan([win('a', 'n', 2), door('c', 'mid', 2)], ALL), { type: 'opening', id: 'a' }), o = () => m.plan.openings[0]; assert.match(m.panel.html, /As the house \(9 cm\)/); assert.equal(chosen(m, 'rtot-casing'), ''); assert.doesNotMatch(m.panel.html, /data-trhouse/);
  change(m, 'trone', 'casing', 0.12); change(m, 'trone', 'ledge', 'no'); assert.deepEqual(o().trim, { casing: 0.12, ledge: false }); assert.equal(chosen(m, 'rtot-casing'), '0.12'); assert.equal(chosen(m, 'rtot-ledge'), 'no');
  change(m, 'ov', 'width', 1.4); assert.deepEqual(o().trim, { casing: 0.12, ledge: false }, 'a new size keeps the choice'); change(m, 'trone', 'casing', ''); assert.deepEqual(o().trim, { ledge: false });
  m.panel.again.onclick(); assert.ok(!('trim' in o())); assert.deepEqual(m.plan.trim, ALL);
  m.selected = { type: 'opening', id: 'c' }; m.drawSide(); assert.match(m.panel.html, /a room on both sides/); assert.doesNotMatch(m.panel.html, /rtot-ledge/);
  change(m, 'ov', 'passage', 'wall'); const c = () => m.plan.openings[1]; assert.equal(c().passage, 'wall'); assert.match(m.openingText(c()), /^Passage/); assert.doesNotMatch(m.panel.html, /id="rto[ue]"/); assert.equal(chosen(m, 'rtopa'), 'wall'); change(m, 'ov', 'passage', ''); assert.ok(!('passage' in c())); assert.match(m.panel.html, /id="rtou"/);
  change(m, 'ov', 'passage', 'ceiling'); change(m, 'ov', 'type', 'windowPane'); assert.ok(!('passage' in c()));
});
test('every field has a label of its own and an id that is used once, and what is pressed is 44 px', () => {
  const css = readFileSync(new URL('drawer.js', F), 'utf8'); assert.match(css, /\.rtdlg button\{min-height:44px;min-width:44px\}/); assert.match(css, /\.rtdlg select,\.rtdlg input,\.rtdlg textarea\{min-height:44px/); assert.match(css, /\.rtlv>summary\{min-height:44px/);
  for (const selected of [null, { type: 'opening', id: 'a' }, { type: 'opening', id: 'c' }]) {
    const html = hand(plan([win('a', 'n', 2, { trim: { casing: 0.1 } }), door('c', 'mid', 2)], ALL), selected).panel.html, ids = [...html.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]), fields = [...html.matchAll(/<(?:select|input)[^>]* id="([^"]+)"|<(?:select|input) id="([^"]+)"/g)].map((x) => x[1] || x[2]);
    assert.equal(new Set(ids).size, ids.length); assert.ok(fields.length >= 4); for (const id of fields) assert.match(html, new RegExp(`<label for="${id}">[^<]+`), id); assert.doesNotMatch(html, /undefined|NaN/);
    assert.equal((html.match(/<details/g) || []).length, (html.match(/<\/details>/g) || []).length);
  }
});
test('the preview has the same pieces as the finished house, in one mesh of each colour, and a tap goes through them', async () => {
  const p = plan([win('a', 'n', 2), win('b', 'n', 6, { trim: { color: '#ffffff' } }), door('c', 'e', 2)], ALL), d = await buildHouseEverything(p), group = new THREE.Group(), mat = Object.fromEntries(['wall', 'neighbour', 'floor', 'balcony', 'glass', 'choice', 'under', 'roof', 'gable', 'mark'].map((k) => [k, new THREE.MeshLambertMaterial()]));
  const me = Object.assign(Object.create(r3Methods), { plan: p, storey: 0, selected: null, r3: { group, mat, middle: new THREE.Vector3(), auto: true, cv: { closest: () => ({ querySelector: () => null }), parentElement: { querySelector: () => null }, setAttribute() {} } }, r3Button() {} });
  me.r3Build(); const count = group.children.length, L = group.children.filter((x) => /^trim/.test(Object.keys(mat).find((k) => mat[k] === x.material))); assert.equal(L.length, 3, 'brown, white and the white sills'); assert.ok(L.every((x) => x.userData.v === null));
  const box = new THREE.Box3(); for (const x of L) box.expandByObject(x); const all = around(d).flatMap((o) => o.d.flatMap((x) => x.p)), lo = (k) => Math.min(...all.filter((_, i) => i % 3 === k)) / 100, hi = (k) => Math.max(...all.filter((_, i) => i % 3 === k)) / 100;
  ['x', 'y', 'z'].forEach((a, k) => near(box.max[a] - box.min[a], hi(k) - lo(k), a, 0.003));
  me.plan = plan(p.openings.map(({ trim, ...o }) => o)); me.r3Build(); assert.equal(count - group.children.length, 3);
});
test('seen from above, the casing and the sills are drawn beside the opening', () => {
  const m = hand(plan([win('a', 'n', 2), door('c', 'mid', 2, { passage: 'wall' })], ALL)), draw = (o, A, B) => { const pts = [], x = new Proxy({}, { get: (t, k) => t[k] ?? ((...a) => { if (k === 'moveTo' || k === 'lineTo') pts.push(a); }), set: (t, k, v) => { t[k] = v; return true; } }); m.openingDraw(x, o, A, B, 30, false, { bg: '#000', current: '#fff' }); return pts; };
  const [a, c] = m.plan.openings, y = draw(a, [140, 0], [260, 0]).map((q) => q[1]); near(Math.min(...y), -21, 'the drip sill', 0.1); near(Math.max(...y), 27.5, 'the window sill', 0.1); assert.ok(draw(c, [400, 155], [400, 245]).flat().every(Number.isFinite));
  m.plan.trim = null; assert.ok(Math.max(...draw(a, [140, 0], [260, 0]).map((q) => q[1])) < 16);
});
