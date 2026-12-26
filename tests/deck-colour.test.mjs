/* A deck has a colour of its own: chosen in the drawing tool, kept in the file, and drawn on the boards, the railing and the stairs. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self = globalThis;
const W = '../custom_components/windowlit/www/windowlit/';
const { outdoorMethods } = await import(W + 'fn/drawer-outdoor.js'), { normPlan, buildHouseEverything: buildHouse } = await import(W + 'fn/planbuild.js'), { planToStorage, planForm } = await import(W + 'fn/planbuild-format.js');
const { normOutdoor } = await import(W + 'fn/planbuild-ground.js'), { textureName } = await import(W + 'fn/material-names.js');

const wall = (id, a, b) => ({ id, a, b, t: 0.2 }), P = [[0, 8.2], [6, 8.2], [6, 11], [0, 11]];
const plan = (deck) => normPlan({ v: 1, use: true, wallList: [wall('w1', [0, 0], [10, 0]), wall('w2', [10, 0], [10, 8]), wall('w3', [10, 8], [0, 8]), wall('w4', [0, 8], [0, 0])], room: [{ id: 'r', nameLabel: 'Room', p: [[0, 0], [10, 0], [10, 8], [0, 8]] }], openings: [],
  plot: { p: [[-8, -8], [18, -8], [18, 16], [-8, 16]] }, deck: [{ id: 'd1', p: P, h: 0.6, railing: 'alla', stairs: { edge: 2, pos: 1, width: 1.2 }, ...deck }] });
const wood = (d, n) => [...new Set(d.object.find((o) => o.n === n).d.map((q) => q.m))];

test('the boards, the railing and the stairs have the colour of the deck, and are still wood', async () => {
  const d = await buildHouse(plan({ colour: '#8A5F3C' }));
  for (const n of ['dack_d1', 'racke_d1', 'trappa_d1']) { const [m, more] = wood(d, n); assert.equal(more, undefined, n); assert.equal(d.material[m].c, '#8a5f3c', n); assert.equal(textureName(m), 'wood', n); }
});
test('without a colour, or with one that is not a colour, the deck is as before', async () => {
  const plain = await buildHouse(plan({}));
  for (const colour of [undefined, 'red', '#fff', 7, 'url(x)']) { const p = plan({ colour }), d = await buildHouse(p); assert.ok(!('colour' in normOutdoor(p).deck[0]), String(colour)); assert.deepEqual(d.object, plain.object); assert.deepEqual(d.material, plain.material); }
  assert.deepEqual(wood(plain, 'dack_d1'), ['wood']);
});
test('the colour is in the saved file and comes back', () => {
  const p = plan({ colour: '#335577' }), kept = JSON.parse(JSON.stringify(planToStorage(p)));
  assert.equal(kept.decks[0].color, '#335577'); assert.equal(normPlan(planForm(kept)).deck[0].colour, '#335577');
});
test('the field in the drawing tool changes the colour, and the change can be undone', () => {
  let before = 0, drawn = 0; const t = { ...outdoorMethods, plan: plan({}), before() { before++; }, outdoorNewItem() { drawn++; } };
  assert.equal(t.outdoorOthers({ dataset: { ute: 'colour:d1' }, value: '#445566' }), true);
  assert.equal(t.plan.deck[0].colour, '#445566'); assert.deepEqual([before, drawn], [1, 1]);
});
