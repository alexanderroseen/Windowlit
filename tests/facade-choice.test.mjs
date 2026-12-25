import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const F = '../custom_components/windowlit/www/windowlit/fn/', M = await import(F + 'planbuild-materials.js'), P = await import(F + 'planbuild.js'), D = await import(F + 'drawer-materials.js'), { textureName } = await import(F + 'material-names.js'), { planForm, planToStorage } = await import(F + 'planbuild-format.js');

const wall = (id, a, b, o = {}) => ({ id, a, b, t: 0.3, storey: 0, ...o }), room = (id, p) => ({ id, nameLabel: id, storey: 0, p });
// two rooms beside each other: four outer walls, one between the rooms, one free in the garden
const plan = (o = {}) => P.normPlan({ wallList: [wall('n', [0, 0], [8, 0], o), wall('e', [8, 0], [8, 5], o), wall('s', [8, 5], [0, 5], o), wall('w', [0, 5], [0, 0], o), wall('mid', [4, 0], [4, 5]), wall('garden', [12, 0], [12, 4])],
  room: [room('a', [[0, 0], [4, 0], [4, 5], [0, 5]]), room('b', [[4, 0], [8, 0], [8, 5], [4, 5]])], openings: [{ id: 'o', wall: 'n', type: 'windowPane', pos: 2, width: 1.2, sill: 0.9, height: 1.2 }] });

test('the outer walls are those with a room on one side only', () => {
  const p = plan(); assert.deepEqual(M.outerWalls(p).map((w) => w.id), ['n', 'e', 's', 'w']); assert.equal(M.outerSide(p.wallList[4], p.room), 0); assert.equal(M.outerSide(p.wallList[5], p.room), 0);
  p.wallList[0].side = 'neighbour'; p.wallList[1].side = 'indoor'; assert.deepEqual(M.outerWalls(p).map((w) => w.id), ['s', 'w']);
});

test('a facade is seen outdoors and never in the room', async () => {
  for (const facade of ['lap', 'brick', 'puts', 'stone', 'panel']) for (const flip of [false, true]) {
    const p = plan({ facade }); if (flip) for (const w of p.wallList) [w.a, w.b] = [w.b, w.a]; if (flip) p.openings[0].pos = 6;
    const d = await P.buildHouseEverything(p), n = d.object.find((x) => x.n === 'vagg_n'), skins = n.d.filter((x) => /^fasad_/.test(x.m)), inner = n.d.filter((x) => x.m === 'wall');
    assert.ok(skins.length >= 4 && inner.length === skins.length, facade); assert.equal(textureName(skins[0].m), { lap: 'lap', brick: 'brick', puts: 'wall', stone: 'stone', panel: 'shed' }[facade]); assert.ok(d.material[skins[0].m]);
    const z = (part) => part.p.filter((_, i) => i % 3 === 2), all = n.d.filter((x) => !/^fasadlakt/.test(x.m)).flatMap(z), out = Math.min(...all), inn = Math.max(...all);
    for (const s of skins) { assert.ok(Math.min(...z(s)) === out && Math.max(...z(s)) <= out + 3.1, `${facade} ${flip}`); } for (const s of inner) assert.ok(Math.min(...z(s)) >= out + 2.9 && Math.max(...z(s)) === inn);
    const x = (part) => part.p.filter((_, i) => i % 3 === 0); assert.ok(Math.min(...inner.flatMap(x)) >= Math.min(...skins.flatMap(x)) + 2.9, 'the inner part stops short of the corner');
  }
});

test('a wall between two rooms, or in the garden, has its facade all the way through', async () => {
  const p = plan(); p.wallList[4].facade = p.wallList[5].facade = 'brick'; const d = await P.buildHouseEverything(p);
  for (const n of ['vagg_mid', 'vagg_garden']) assert.ok(d.object.find((x) => x.n === n).d.every((x) => /^fasad_brick/.test(x.m)), n);
});

test('lying boards are kept in the file and back, and an unknown word is a regular wall', () => {
  const p = plan({ facade: 'lap', colour: '#8b2f24' }), back = planForm(planToStorage(p)); assert.equal(back.wallList[0].facade, 'lap'); assert.equal(back.wallList[0].colour, '#8b2f24'); assert.equal(plan({ facade: 'gold' }).wallList[0].facade, undefined);
});

function drawer(p) {
  const said = [], rt = { plan: p, selected: null, facadePick: null, dlg: { querySelector: () => null }, undo: 0, before() { this.undo++; }, after() {}, drawSide() {}, draw() {}, notify: (m) => said.push(m), modeKey: (m) => said.push(m), chooseTools() {}, said }; return rt;
}
test('one wall, several marked, or the whole house', () => {
  const p = plan(), rt = drawer(p), of = () => p.wallList.map((w) => w.facade || '-').join();
  assert.match(D.facadePanel(rt), /Facade of the whole house/); D.facadeClick(rt, 'kind:brick'); assert.equal(of(), 'brick,brick,brick,brick,-,-'); assert.equal(rt.undo, 1, 'one step to undo');
  rt.selected = { type: 'wall', id: 'n' }; D.facadeClick(rt, 'kind:lap'); D.facadeClick(rt, 'colour:#3a4a44'); assert.equal(of(), 'lap,brick,brick,brick,-,-'); assert.equal(p.wallList[0].colour, '#3a4a44');
  assert.match(D.facadePanel(rt, p.wallList[0]), /data-fas="kind:lap" aria-pressed="true"/); D.facadeClick(rt, 'all'); assert.equal(of(), 'lap,lap,lap,lap,-,-'); assert.ok(p.wallList.slice(0, 4).every((w) => w.colour === '#3a4a44'));
  D.facadeClick(rt, 'pick'); assert.deepEqual([...rt.facadePick], ['n']); D.facadeMark(rt, { type: 'wall', id: 'e' }); D.facadeMark(rt, { type: 'opening', id: 'o' }); assert.deepEqual([...rt.facadePick], ['e'], 'a window counts as its wall');
  D.facadeClick(rt, 'kind:stone'); assert.equal(of(), 'lap,stone,lap,lap,-,-'); D.facadeClick(rt, 'done'); assert.equal(rt.facadePick, null);
  D.facadeClick(rt, 'kind:'); assert.equal(of(), '-,-,-,-,-,-'); assert.ok(p.wallList.every((w) => !w.colour));
});
test('nothing marked changes nothing, and an apartment has no facade of the whole house', () => {
  const rt = drawer(plan()); rt.facadePick = new Set(); D.facadeClick(rt, 'kind:brick'); assert.equal(rt.undo, 0); assert.match(D.facadePanel(rt), /aria-disabled="true"/);
  const l = plan(); l.building = { type: 'apartment', tr: 0 }; assert.equal(D.facadePanel(drawer(l)), '');
});
test('the gable under the roof goes on with the facade of the wall below it', async () => {
  for (const [form, n] of [['gableRoof', 2], ['monoPitch', 3]]) {
    const q = plan({ facade: 'brick' }); q.wallList.pop(); q.bodyList[0].roof.form = form; q.wallList[1].facade = 'lap'; const p = P.normPlan({ ...q, roof: form }); const d = await P.buildHouseEverything(p), g = d.object.filter((x) => /^tak_gavel_/.test(x.n)); assert.equal(g.length, n, form);
    const at = (x) => Math.min(...x.d[0].p.filter((_, i) => i % 3 === 0)), east = g.reduce((a, b) => (at(b) > at(a) ? b : a)); assert.match(east.d[0].m, /^fasad_lap/, form); assert.ok(g.filter((x) => x !== east).every((x) => /^fasad_brick/.test(x.d[0].m)), form);
  }
});
