/* Windows with a shape of their own (FORM-SPETS): every shape goes from the choice to the hole in the wall in 3D and back from the saved drawing, and a shape that is not in the list is never replaced. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const { default: planner } = await import(new URL('drawer.js', base)), { openingMethods, SHAPES, formName } = await import(new URL('drawer-openings.js', base));
const { normPlan, buildHouseEverything } = await import(new URL('planbuild.js', base)), { formScale } = await import(new URL('opening-type.js', base));
const J = JSON.stringify, copy = (x) => JSON.parse(J(x)), near = (a, b, m, e = 0.02) => assert.ok(Math.abs(a - b) < e, `${m}: ${a} and ${b}`);
const P = [[0, 0], [6, 0], [6, 4], [0, 4]];
const home = (o) => ({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, roof: 'flat', wallList: P.map((a, i) => ({ id: 'v' + i, a, b: P[(i + 1) % 4], t: 0.2, storey: 0 })), room: [{ id: 'r1', nameLabel: 'Hall', p: P, storey: 0 }],
  openings: [{ id: 'o1', wall: 'v0', type: 'free', pos: 3, width: 1.6, height: 0.8, sill: 1.2, ...o }] });
const OWN = [[0, 1.5], [0.4, 1.2], [1.2, 1.2], [1.6, 1.5], [0.8, 2]];   // five corners: a house upside down
/** The planner with a drawing in its hand; what the panel writes is kept in panel.html, and its shape buttons can be pressed. */
function hand(plan) {
  const panel = { html: '', set innerHTML(v) { this.html = v; this.buttons = [...v.matchAll(/data-shape="(\w+)" aria-pressed="(\w+)"/g)].map(([, shape, on]) => ({ dataset: { shape }, on: on === 'true' })); }, querySelectorAll() { return this.buttons; } };
  const m = Object.assign(Object.create(planner), openingMethods, { said: [], panel, k: { _hass: { areas: {}, states: {} } }, dlg: { querySelector: () => null, querySelectorAll: () => [] }, plan: normPlan(plan), hist: [], forward: [], chain: null, roomP: null, selected: { type: 'opening', id: 'o1' }, storey: 0, modeEl: {}, rvHtml: () => '',
    draw() {}, drawSide() { this.openingPanel(panel, this.o, this.plan.wallList[0]); }, updTools() {}, updStorey() {}, updHouse() {}, tallySuggestion() {}, ulCancel() {}, ul: () => true, notify(t) { if (t) this.said.push(t); }, modeKey() {} });
  Object.defineProperty(m, 'o', { get() { return this.plan.openings[0]; } }); m.drawSide(); return m;
}
const press = (m, key) => m.panel.buttons.find((b) => b.dataset.shape === key).onclick(), chosen = (m) => m.panel.buttons.filter((b) => b.on).map((b) => b.dataset.shape);
const size = (m, field, value) => m.openingOthers({ dataset: { ov: field }, value: String(value), setAttribute() {}, removeAttribute() {} }, 'o1');
/** The glass in the built house as seen on the wall: its area, and how wide it is at a height in metres. Wall v0 runs along x. */
async function glass(plan) {
  const d = await buildHouseEverything(plan), parts = d.object.find((o) => o.n === 'fonster_o1').d.filter((x) => x.m === 'glass'), x0 = Math.min(...parts.flatMap((g) => g.p.filter((_, i) => i % 3 === 0)));
  const quads = parts.map(({ p }) => { const c = (i) => [(p[i * 3] - x0) / 100, p[i * 3 + 1] / 100], a = [0, 1, 2, 3, 4, 5, 6, 7].map(c), xs = [...new Set(a.map((q) => q[0]))].sort((q, r) => q - r), at = (x) => { const y = a.filter((q) => q[0] === x).map((q) => q[1]); return [Math.min(...y), Math.max(...y)]; }; return [xs[0], xs.at(-1), at(xs[0]), at(xs.at(-1))]; });
  return { area: quads.reduce((s, [a, b, l, r]) => s + (b - a) * (l[1] - l[0] + r[1] - r[0]) / 2, 0), wide: (y) => { let n = 0; for (let x = 0.005; x < 6; x += 0.01) if (quads.some(([a, b, l, r]) => { const t = (x - a) / (b - a); return t >= 0 && t <= 1 && y > l[0] + t * (r[0] - l[0]) && y < l[1] + t * (r[1] - l[1]); })) n++; return n / 100; },
    side: (y) => { const X = []; for (let x = 0.005; x < 6; x += 0.01) if (quads.some(([a, b, l, r]) => { const t = (x - a) / (b - a); return t >= 0 && t <= 1 && y > l[0] + t * (r[0] - l[0]) && y < l[1] + t * (r[1] - l[1]); })) X.push(x); return [X[0], X.at(-1)]; } };
}
// how wide the glass is 10 cm from its bottom and 10 cm from its top, and which end of the wall it leans to: 0 = the start, 1 = the end
const LOOKS = { triangle: [1.4, 0.2, 0.5], down: [0.2, 1.4, 0.5], right: [1.4, 0.2, 1], left: [1.4, 0.2, 0], underRight: [0.2, 1.4, 1], underLeft: [0.2, 1.4, 0] };

for (const key of Object.keys(SHAPES)) test(`${key}: from the choice to 3D and back`, async () => {
  const m = hand(home({ form: OWN })); press(m, key); assert.deepEqual(chosen(m), [key]); assert.equal(m.o.form.length, 3);
  const g = await glass(copy(m.plan)), [low, high, lean] = LOOKS[key]; near(g.area, 0.64, 'half of 1.6 × 0.8'); near(g.wide(1.3), low, 'near the bottom', 0.03); near(g.wide(1.9), high, 'near the top', 0.03);
  const thin = g.side(low < high ? 1.25 : 1.95); near((thin[0] + thin[1]) / 2 / 1.6, lean, 'the point', 0.06);
  const saved = J(m.plan), again = hand(JSON.parse(saved)); assert.equal(J(again.plan), saved, 'the same byte for byte after saving and opening'); assert.deepEqual(chosen(again), [key]);
  for (const [field, v] of [['width', 0.31], ['height', 0.47], ['width', 2.03], ['sill', 0.9]]) size(again, field, v); assert.deepEqual(chosen(again), [key], 'other sizes');
  const back = hand(copy(again.plan)); size(back, 'width', 1.6); size(back, 'height', 0.8); size(back, 'sill', 1.2); assert.deepEqual(chosen(back), [key]); near((await glass(back.plan)).area, 0.64, 'and back');
});
test('the wall round the glass is whole: glass and wall together fill the opening', async () => {
  for (const key of Object.keys(SHAPES)) {
    const plan = normPlan(home({ form: formScale(SHAPES[key][1], 1.6, 0.8, 1.2) })), volume = (d, re) => d.object.filter((o) => re.test(o.n)).flatMap((o) => o.d).reduce((s, { p, i }) => { for (let j = 0; j < i.length; j += 3) { const [a, b, c] = [0, 1, 2].map((n) => p.slice(i[j + n] * 3, i[j + n] * 3 + 3)); s += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6e6; } return s; }, 0);
    const wall = /^(wall|vagg)/, whole = Math.abs(volume(await buildHouseEverything({ ...plan, openings: [] }), wall)), cut = Math.abs(volume(await buildHouseEverything(plan), wall)); assert.ok(whole > 1, 'the walls are found'); near(whole - cut, 0.64 * 0.2, key, 0.004);
  }
});
test('the corners may start anywhere and go either way round; what differs by a centimetre is a shape of its own', () => {
  for (const [key, [, S]] of Object.entries(SHAPES)) for (const w of [0.33, 1.6, 2.47]) { const f = formScale(S, w, 0.8, 1.5); for (const q of [f, [f[1], f[2], f[0]], f.slice().reverse()]) assert.equal(formName(copy(q)), key, key + w); }
  assert.equal(formName([[0, 1.2], [1.6, 1.2], [0.79, 2]]), 'own'); assert.equal(formName(OWN), 'own');
});
test('a shape of its own stays through other sizes, also when it was very small, and after another shape was tried', () => {
  const m = hand(home({ form: OWN })); assert.deepEqual(chosen(m), ['own']); assert.match(m.panel.html, /Custom shape/); const before = J(m.o.form);
  size(m, 'width', 0.3); size(m, 'height', 0.3); assert.deepEqual(chosen(m), ['own']); assert.equal(m.o.form.length, 5); size(m, 'width', 1.6); size(m, 'height', 0.8); assert.equal(J(m.o.form), before);
  press(m, 'down'); assert.deepEqual(chosen(m), ['down']); press(m, 'own'); assert.equal(J(m.o.form), before); size(m, 'type', 'windowPane'); assert.equal(m.o.form, undefined); size(m, 'type', 'free'); press(m, 'own'); assert.deepEqual(chosen(m), ['own']); assert.equal(m.o.form.length, 5);
  const n = hand(home({ form: SHAPES.down[1] })); assert.ok(!n.panel.buttons.some((b) => b.dataset.shape === 'own'), 'not offered where there is none');
  press(n, 'left'); n.undo(); assert.equal(formName(n.o.form), 'down');
});
test('an older drawing is the same byte for byte after opening and saving, whatever its shape', () => {
  for (const form of [OWN, [[0.8, 1.2], [0, 2], [1.6, 2]], [[1.6, 2], [0, 1.2], [1.6, 1.2]], [[0, 1.2], [1.6, 1.2], [1.6, 1.7], [0.7, 2]]]) {
    const file = J(normPlan(home({ form }))); assert.deepEqual(JSON.parse(file).openings[0].form, form, 'the corners as they were'); const m = hand(JSON.parse(file)); m.after(''); assert.equal(J(normPlan(m.plan)), file);
  }
});
test('every choice has a picture of its own and a name', () => {
  const m = hand(home({ form: OWN })), d = [...m.panel.html.matchAll(/<path d="([^"]+)"/g)].map((x) => x[1]); assert.equal(d.length, 7); assert.equal(new Set(d).size, 7); assert.ok(!/NaN|Infinity/.test(d.join()));
  assert.match(m.panel.html, /as seen from inside Hall/); const n = hand({ ...home({ form: OWN }), wallList: home({}).wallList.map((w) => (w.id === 'v0' ? { ...w, a: w.b, b: w.a } : w)) }); assert.match(n.panel.html, /as seen from outside/, 'a wall drawn the other way');
  assert.match(m.panel.html, /role="group" aria-labelledby="rtofo"/); assert.match(m.panel.html, /Triangle, point down<\/button>/);
});
