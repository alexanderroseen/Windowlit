// What a drawing can say about the ground, a garage door and a roof on posts beyond the usual: its own colour, its own height, its panels.   node --test tests/drawn-as-it-is.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.self = globalThis;
const base = '../custom_components/windowlit/www/windowlit/';
const { buildHouseEverything, normPlan } = await import(base + 'fn/planbuild.js');
const { planForm, planToStorage } = await import(base + 'fn/planbuild-format.js');
const { surfaceHeight } = await import(base + 'fn/planbuild-ground.js');
const kit = await import(base + 'fn/kit.js'); await kit.types(async (p) => JSON.parse(readFileSync(new URL(base + 'fn/' + p, import.meta.url), 'utf8')));
const file = (more) => ({ v: 2, name: 'Test', bodies: [{ id: 'k1', type: 'house', floors: 1, ceiling: 2.5 }], walls: [['w1', [0, 0], [8, 0]], ['w2', [8, 0], [8, 6]], ['w3', [8, 6], [0, 6]], ['w4', [0, 6], [0, 0]]].map(([id, a, b]) => ({ id, a, b, t: 0.2, floor: 0, body: 'k1' })),
  rooms: [{ id: 'r1', name: 'Garage', p: [[0, 0], [8, 0], [8, 6], [0, 6]], floor: 0, body: 'k1' }], ...more });
const SQUARE = [[10, 0], [14, 0], [14, 4], [10, 4]], built = (more) => buildHouseEverything(planForm(file(more)));
const span = (o, k, m = () => true) => { const v = o.d.filter(m).flatMap((q) => q.p.filter((_, i) => i % 3 === k)); return [v.reduce((a, b) => Math.min(a, b)), v.reduce((a, b) => Math.max(a, b))]; }, find = (d, n) => d.object.find((o) => o.n === n);

test('a ground surface keeps its own colour and height, and its texture', async () => {
  const d = await built({ ground: [{ id: 'a', kind: 'asphalt', p: SQUARE }, { id: 'b', kind: 'paving', p: SQUARE, color: '#8C4A3E', h: 0.035 }, { id: 'c', kind: 'gravel', p: SQUARE, h: 0.3 }] });
  const a = find(d, 'mark_asphalt_a'), b = find(d, 'mark_tiles_b'), c = find(d, 'mark_gravel_c');
  assert.equal(a.d[0].m, 'asphalt'); assert.deepEqual(span(a, 1), [-45, -43], 'one centimetre over the grass');
  assert.equal(b.d[0].m, 'fm_8c4a3e__tiles'); assert.deepEqual(d.material[b.d[0].m], { c: '#8c4a3e' }); assert.deepEqual(span(b, 1), [-46, -41.5], 'to the millimetre');
  assert.equal(c.d[0].m, 'gravel'); assert.deepEqual(span(c, 1), [-46, -15], 'a high one has an edge all the way down to the ground');
  const { textureName } = await import(base + 'fn/material-names.js'); assert.equal(textureName(b.d[0].m), 'tiles');
});
test('what is not a colour or a height is left out, and water has neither', async () => {
  const d = await built({ ground: [{ id: 'a', kind: 'paving', p: SQUARE, color: 'red', h: 'high' }, { id: 'b', kind: 'water', p: SQUARE, color: '#ffffff', h: 0.4 }, { id: 'c', kind: 'paving', p: SQUARE, h: 9 }] });
  assert.equal(find(d, 'mark_tiles_a').d[0].m, 'tiles'); assert.equal(span(find(d, 'mark_tiles_a'), 1)[1], -45 + 100 * surfaceHeight('tiles')); assert.equal(find(d, 'mark_water_b').d[0].m, 'water'); assert.equal(span(find(d, 'mark_water_b'), 1)[1], -38); assert.equal(span(find(d, 'mark_tiles_c'), 1)[1], 5);
});
test('a home without any of this is drawn and saved exactly as before', async () => {
  const plain = file({ ground: [{ id: 'a', kind: 'asphalt', p: SQUARE, depth: 1.4 }], openings: [{ id: 'g', wall: 'w2', type: 'garage_door', pos: 3, width: 2.5, height: 2.1, sill: 0, hinge: 'top', out: -1 }] }), saved = planToStorage(planForm(plain));
  assert.deepEqual(saved.ground, plain.ground); assert.deepEqual(Object.keys(saved.openings[0]).filter((k) => ['panels', 'flush', 'down'].includes(k)), []);
  const g = find(await built(plain), 'garageport_g'); assert.deepEqual(span(g, 1), [0, 210]); assert.equal(g.d.length, 2); assert.deepEqual(g.d.map((q) => q.i.length / 36), [4, 3], 'four panels and three joints');
});
test('a garage door: its panels, flush with the outside whichever way it opens, and down past the floor', async () => {
  const gate = { id: 'g', wall: 'w2', type: 'garage_door', pos: 3, width: 2.5, height: 2, panels: 16, flush: true, down: 0.4 };
  for (const [a, b] of [[[8, 0], [8, 6]], [[8, 6], [8, 0]]]) for (const out of [1, -1]) {
    const more = file({ openings: [{ ...gate, out }] }); Object.assign(more.walls[1], { a, b }); const d = await buildHouseEverything(planForm(more)), g = find(d, 'garageport_g'), wall = find(d, 'vagg_w2'), [, face] = span(wall, 0);
    assert.deepEqual(span(g, 1), [-40, 200]); assert.deepEqual(g.d.map((q) => q.i.length / 36), [16, 15]); const [x1, x2] = span(g, 0); assert.ok(Math.abs(face - 1 - x2) <= 1 && Math.abs(x2 - x1 - 5) <= 1, `${x1}-${x2} in a wall to ${face}`);
    const joint = span(g, 0, (q) => q.m === 'gate_fog'); assert.ok(joint[1] < x2, 'the joints lie deeper than the panels');
  }
  const saved = planToStorage(planForm(file({ openings: [gate] }))).openings[0]; assert.deepEqual([saved.panels, saved.flush, saved.down], [16, true, 0.4]); assert.deepEqual(planToStorage(planForm(planToStorage(planForm(file({ openings: [gate] }))))).openings[0], saved);
  const door = normPlan(planForm(file({ openings: [{ ...gate, type: 'door', width: 0.9 }] }))).openings[0]; assert.deepEqual(['panels', 'flush', 'down'].filter((k) => k in door), [], 'only a garage door has them');
  const wild = normPlan(planForm(file({ openings: [{ ...gate, panels: 900, down: 7 }] }))).openings[0]; assert.deepEqual([wild.panels, wild.down], [24, 1]);
});
test('a garage door has a lock at the end of the wall that is chosen, on the outside, and left and right are as seen from there', async () => {
  const gate = { id: 'g', wall: 'w2', type: 'garage_door', pos: 3, width: 2.5, height: 2, panels: 16, flush: true };
  for (const lock of ['start', 'end']) for (const out of [1, -1]) {
    const g = find(await built({ openings: [{ ...gate, lock, out }] }), 'garageport_g'), [z1, z2] = span(g, 2, (q) => q.m === 'gate_lock'), [, x] = span(g, 0, (q) => q.m === 'gate_lock'), [, y] = span(g, 1, (q) => q.m === 'gate_lock');
    const door = span(g, 2, (q) => q.m === 'garageDoor'), middle = (door[0] + door[1]) / 2; assert.ok(lock === 'start' ? z2 < middle && z1 > door[0] : z1 > middle && z2 < door[1], `${lock}: ${z1}-${z2}`); assert.ok(x > span(g, 0, (q) => q.m === 'garageDoor')[1] - 0.01, 'outside the panels'); assert.ok(span(g, 0, (q) => q.m === 'gate_keyhole')[1] >= x); assert.ok(y > 100 && y < 120);
    const saved = planToStorage(planForm(file({ openings: [{ ...gate, lock }] }))).openings[0]; assert.equal(saved.lock, lock);
  }
  assert.ok(!('lock' in normPlan(planForm(file({ openings: [{ ...gate, lock: 'middle' }] }))).openings[0])); assert.ok(!('lock' in normPlan(planForm(file({ openings: [{ ...gate, type: 'door', width: 0.9, lock: 'end' }] }))).openings[0]));
  const { lockHtml, lockValue } = await import(new URL('../custom_components/windowlit/www/windowlit/fn/drawer-doors.js', import.meta.url).href);
  for (const [front, back] of [[1, 0], [0, 1], [0, 0]]) {
    const rt = { roomBeside: (o, w, d) => ((d > 0 ? front : back) ? { nameLabel: 'Garage' } : null) }, start = front ? 'right' : 'left';   // a room in front of the wall: from outside its start is to the right
    assert.equal(lockValue(rt, start, {}, {}), 'start'); assert.equal(lockValue(rt, start === 'left' ? 'right' : 'left', {}, {}), 'end'); assert.equal(lockValue(rt, '', {}, {}), '');
    assert.match(lockHtml(rt, { lock: 'start' }, {}), new RegExp(`value="${start}" selected`)); assert.match(lockHtml(rt, {}, {}), /value="" selected/);
  }
});
test('a roof on posts: what hangs above goes with the roof of the house, and the posts stay', () => {
  for (const type of ['sheetPatioRoof', 'cornerPatioRoofLeft', 'cornerPatioRoofRight', 'entrancePorch']) {
    const { o, material } = kit.buildObject('fm_t', { type, m: kit.TYPES[type].m, x: 0, y: 0, z: 0 }), over = o.d.filter((q) => q.over), rest = o.d.filter((q) => !q.over);
    assert.ok(over.length && rest.length, type); assert.ok(over.every((q) => span({ d: [q] }, 1)[0] > 0.8 * kit.TYPES[type].m[2]), type + ': only what is high'); assert.ok(span({ d: rest }, 1)[0] < 1, type + ': the rest stands on the ground');
    if (type !== 'entrancePorch') { const sheet = over.find((q) => /__channelPlastic$/.test(q.m)); assert.equal(material[sheet.m].o, 0.9); assert.ok(sheet.snow, 'and turns white in winter'); }
  }
});
test('the two corner roofs are each other in a mirror, and the last post stands at the wall', () => {
  const at = (type) => { const { o } = kit.buildObject('fm_t', { type, m: [434, 320, 269], x: 0, y: 0, z: 0 }), p = o.d.filter((q) => !q.over).flatMap((q) => q.p); return [...new Set(p.filter((_, i) => i % 3 === 0).map((v) => Math.round(v)))].sort((a, b) => a - b); };
  const left = at('cornerPatioRoofLeft'), right = at('cornerPatioRoofRight'); assert.deepEqual(left.map((v) => -v + 0).sort((a, b) => a - b), right); assert.equal(left[0], -217, 'at the wall'); assert.equal(right[0], -187, '30 cm in from the free end');
});

// In wall coordinates the gap is 2.5 m wide, centred at z=0.
const covers = (part, x, z) => {
  const values = j => part.p.filter((_, i) => i % 3 === j);
  return [x, z].every((v, i) => Math.min(...values(i * 2)) <= v && Math.max(...values(i * 2)) >= v);
};
for (const drop of [0, 10, 40]) test('continuous garage approach and supported corners, drop ' + drop + ' cm', async () => {
  const plan = planForm(file({ openings: [{ id: 'g', wall: 'w2', type: 'garage_door', pos: 3, width: 2.5, height: 2.1 }] }));
  const d = await buildHouseEverything({ ...plan, groundLevel: -drop / 100 });
  const door = find(d, 'garageport_g'), wall = find(d, 'vagg_w2'), x = span(wall, 0)[1], z = span(door, 2).reduce((a,b) => a+b) / 2;
  const concrete = d.object.filter(o => o.n.startsWith('sockel_')).flatMap(o => o.d);
  if (drop) {
    for (const end of [1, -1]) for (const along of [126, 309])
      assert.ok(concrete.some(q => covers(q, x - 1, z + end * along)), 'plinth ends at jamb and outside corner');
    assert.ok(!concrete.some(q => covers(q, x - 11, z)), 'no plinth in the opening');
  }
  const lip = find(d, 'golv_threshold_g'), slope = find(d, 'sockel_ramp_g');
  const ramp = lip && { d: [...lip.d, ...(slope?.d || [])] };
  assert.ok(ramp, 'a solid approach to the garage floor');
  assert.equal(span(ramp, 1)[0], drop ? -drop : 0);
  assert.equal(span(ramp, 1)[1], span(find(d, 'golv_r1'), 1)[1]);
  assert.ok(span(ramp, 0)[1] >= x + drop * 3);
  assert.deepEqual(span(ramp, 2), [z - 125, z + 125]);
  assert.ok(ramp.d.some(q => covers(q, x, z)));
  const toe = span(ramp, 0)[1];
  for (const q of ramp.d) for (let i = 0; i < q.p.length; i += 3)
    if (q.p[i] === toe) assert.equal(q.p[i+1], drop ? -drop : 0);
});

for (const flush of [true, false]) test('a garage door that goes down to the drive has no ramp outside it, ' + (flush ? 'flush' : 'in the middle of the wall'), async () => {
  const gate = down => file({ openings: [{ id: 'g', wall: 'w2', type: 'garage_door', pos: 3, width: 2.5, height: 2.1, flush, down }] });
  const d = await buildHouseEverything({ ...planForm(gate(0.4)), groundLevel: -0.45 });
  const wall = span(find(d, 'vagg_w2'), 0), leaf = { d: find(d, 'garageport_g').d.filter(p => p.m === 'garageDoor') }, sill = find(d, 'sockel_sill_g');
  assert.ok(!find(d, 'sockel_ramp_g'));
  for (const o of d.object.filter(o => /^(sockel|golv_threshold)_/.test(o.n) && o.n.endsWith('_g'))) assert.ok(span(o, 0)[1] <= span(leaf, 0)[0], o.n + ' stays behind the door');
  assert.deepEqual(span(sill, 1), [-45, 0]);
  assert.equal(span(find(d, 'sockel_wall_w2'), 0)[1], wall[1], 'the foundation beside the door is flush with the wall');
  const short = await buildHouseEverything({ ...planForm(gate(0.2)), groundLevel: -0.45 });
  assert.ok(find(short, 'sockel_ramp_g'), 'a door that ends above the drive still has its ramp');
});

test('every outer wall stands on a foundation out to its facade, and an inner wall on none', async () => {
  const plan = planForm(file()), d = await buildHouseEverything({ ...plan, groundLevel: -0.45 });
  const feet = d.object.filter((o) => o.n.startsWith('sockel_wall_')).map((o) => [0, 2].map((axis) => span(o, axis)));
  let outer = 0;
  for (const w of plan.wallList.filter(w => !w.storey)) {
    const foot = find(d, 'sockel_wall_' + w.id), wall = find(d, 'vagg_' + w.id); if (!foot) continue;
    outer++; const [[x0, x1], [z0, z1]] = [0, 2].map((axis) => span(wall, axis));   // in a corner the wall stands on the foundation of its neighbour: two in the same place would flicker
    for (let x = x0 + 2; x < x1; x += 4) for (let z = z0 + 2; z < z1; z += 4) assert.ok(feet.some((f) => x > f[0][0] && x < f[0][1] && z > f[1][0] && z < f[1][1]), `${w.id}: nothing under ${x}, ${z}`);
    for (const axis of [0, 2]) { const f = span(foot, axis), v = span(wall, axis); assert.ok(f[0] >= v[0] && f[1] <= v[1], `${w.id}: outside its wall`); }
    assert.deepEqual(span(foot, 1), [-45, 0]);
  }
  assert.ok(outer >= 4);
  const flat = await buildHouseEverything({ ...plan, groundLevel: 0 });
  assert.ok(!flat.object.some(o => o.n.startsWith('sockel_wall_')), 'none where the floor lies on the ground');
});
