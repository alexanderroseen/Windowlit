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
  assert.deepEqual(wood(d, 'dack_d1').map(textureName), ['deck', 'wood']); for (const m of wood(d, 'dack_d1')) assert.equal(d.material[m].c, '#8a5f3c');
  for (const n of ['racke_d1', 'trappa_d1']) { const [m, more] = wood(d, n); assert.equal(more, undefined, n); assert.equal(d.material[m].c, '#8a5f3c', n); assert.equal(textureName(m), 'wood', n); }
});
test('without a colour, or with one that is not a colour, the deck is as before', async () => {
  const plain = await buildHouse(plan({}));
  for (const colour of [undefined, 'red', '#fff', 7, 'url(x)']) { const p = plan({ colour }), d = await buildHouse(p); assert.ok(!('colour' in normOutdoor(p).deck[0]), String(colour)); assert.deepEqual(d.object, plain.object); assert.deepEqual(d.material, plain.material); }
  assert.deepEqual(wood(plain, 'dack_d1'), ['deck', 'wood']);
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

test('a deck that lies high stands on posts in its own colour, from the ground up to the boards, and none at the wall', async () => {
  const build = (more) => buildHouse(plan({ colour: '#8A5F3C', ...more })), legs = (d) => d.object.find((o) => o.n === 'dackben_d1');
  for (const h of [0.3, 0.5]) assert.equal(legs(await build({ h })), undefined, `${h} m is a step up, not a platform`);
  const d = await build({ h: 1.2 }), l = legs(d), ys = l.d.flatMap((q) => q.p.filter((_, i) => i % 3 === 1)); assert.deepEqual(wood(d, 'dackben_d1'), wood(d, 'dack_d1').slice(1));
  assert.equal(Math.min(...ys), Math.round(d.mark.level * 100)); assert.equal(Math.max(...ys), Math.round((d.mark.level + 1.2 - 0.15) * 100)); assert.ok(l.d.length >= 5 && l.d.length <= 8, `${l.d.length} posts under 6 x 2.8 m`);
  const boards = d.object.find((o) => o.n === 'dack_d1').d[0].p, zs = boards.filter((_, i) => i % 3 === 2), wallSide = Math.min(...zs), xs = boards.filter((_, i) => i % 3 === 0);
  for (const q of l.d) { const x = q.p.filter((_, i) => i % 3 === 0), z = q.p.filter((_, i) => i % 3 === 2); assert.ok(Math.min(...x) >= Math.min(...xs) && Math.max(...x) <= Math.max(...xs) && Math.max(...z) <= Math.max(...zs), 'inside the edge'); assert.ok(Math.min(...z) > wallSide + 25, 'the house carries that side'); }
});

test('the boards lie along the longest side, only they have gaps and only they are white in snow; the shape is the same as before', async () => {
  for (const [p, m] of [[P, 'deck'], [[[0, 8.2], [2, 8.2], [2, 14], [0, 14]], 'deck_z']]) {
    const d = await buildHouse(plan({ p })), [top, rest, more] = d.object.find((o) => o.n === 'dack_d1').d, ys = (q) => [...new Set(q.p.filter((_, i) => i % 3 === 1))];
    assert.equal(more, undefined); assert.equal(top.m, m); assert.equal(top.snow, true); assert.ok(!rest.snow); assert.ok(!('dack_d1' in d.snow)); assert.ok(d.material[m].c);
    assert.equal(ys(top).length, 1); assert.deepEqual(ys(rest).sort((a, b) => b - a), [ys(top)[0], ys(top)[0] - 15]);
    for (let i = 0; i < rest.i.length; i += 3) assert.ok(!rest.i.slice(i, i + 3).every((k) => rest.p[3 * k + 1] === ys(top)[0]), 'the top is drawn once');
  }
});
