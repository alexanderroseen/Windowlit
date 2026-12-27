/* The roofs with a break: gambrel, mansard and half-hip. Built on a straight house, an L and two floors, and measured with vertical lines through what is drawn, against heights that are worked out here.
 * Then everything that reads a roof: the edge, a string of lights, dormers, windows and chimneys, solar panels, snow, the ceiling inside, the printed drawing, the file, an assistant's words and the drawing tool. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
const elements = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.localStorage ??= { getItem: () => null, setItem() {} };
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
const W = '../custom_components/windowlit/www/windowlit/', F = W + 'fn/', json = async (p) => JSON.parse(readFileSync(new URL(F + p, import.meta.url), 'utf8'));
const P = await import(F + 'planbuild.js'), { planForm, planToStorage } = await import(F + 'planbuild-format.js'), { krMethods } = await import(F + 'drawer-body.js'), S = await import(F + 'string-edges.js'), C = await import(F + 'plan-check.js'), { goneText } = await import(F + 'plan-kept.js');
const { roofAt } = await import(F + 'roof-items.js'), { ROOF, roofStart } = await import(F + 'roof-place.js'), { TYPES, types } = await import(F + 'kit.js'), { planSheet } = await import(F + 'plan-sheet.js'), { rows } = await import(F + 'measure-guide.js'); await types(json);

const tan = (a) => Math.tan(a * Math.PI / 180), near = (a, b, by = 0.02, m = '') => assert.ok(Math.abs(a - b) <= by, `${m}: ${a} is not ${b}`), T = 0.3, CEIL = 2.4;
/* Corners of the middle of the walls. The outside is 15 cm further out. */
const HOUSES = { 'a straight house': [[0, 0], [11, 0], [11, 8], [0, 8]], 'a house on end': [[0, 0], [7, 0], [7, 12], [0, 12]], 'an L': [[0, 0], [12, 0], [12, 4], [7, 4], [7, 9], [0, 9]], 'an L the other way': [[0, 0], [5, 0], [5, 6], [9, 6], [9, 12], [0, 12]] };
const file = (R, floors, roof, more = {}) => { const at = [...Array(floors).keys()]; return { v: 2, use: true, bodies: [{ id: 'k1', floors, ceiling: CEIL, roof }], walls: at.flatMap((s) => R.map((a, i) => ({ id: `w${s}${i}`, a, b: R[(i + 1) % R.length], t: T, floor: s, ...more.wall }))), rooms: at.map((s) => ({ id: 'r' + s, name: 'R' + s, floor: s, p: R, ...more.room })), openings: more.openings || [] }; };
const ROOFS = {
  gambrel: { shape: 'gambrel' }, mansard: { shape: 'mansard' }, 'half-hip': { shape: 'half_hip' }, 'steep gambrel': { shape: 'gambrel', pitch: 20, lower_pitch: 75, break: 1.2, eaves: 0.6 }, 'flat mansard': { shape: 'mansard', pitch: 5, lower_pitch: 75, break: 3, eaves: 0 },
  'half-hip with steep ends': { shape: 'half_hip', pitch: 35, hip_pitch: 60, break: 1.2, eaves: 0.5 }, 'gambrel across': { shape: 'gambrel', ridge: 'z' },
};
/* The height over the walls at a point, by hand: a and b are how far it is in from the long sides, c and d from the ends. */
const by = (R, r) => {
  const x = R.map((q) => q[0]), z = R.map((q) => q[1]), B = [Math.min(...x) - T / 2, Math.min(...z) - T / 2, Math.max(...x) + T / 2, Math.max(...z) + T / 2], lx = r.ridge ? r.ridge === 'x' : B[2] - B[0] >= B[3] - B[1], half = Math.min(r.shape === 'mansard' ? Math.min(B[2] - B[0], B[3] - B[1]) : lx ? B[3] - B[1] : B[2] - B[0]) / 2;
  const up = tan(r.pitch ?? { gambrel: 30, mansard: 25, half_hip: 45 }[r.shape]), low = tan(r.lower_pitch ?? (r.shape === 'mansard' ? 70 : 65)), at = r.break ?? (r.shape === 'half_hip' ? Math.round(half * up * 6) / 10 : 2.2), side = (v) => Math.min(v * low, at + (v - at / low) * up);
  return { B, lx, half, at, ridge: r.shape === 'half_hip' ? half * up : at + (half - at / low) * up, h: (px, pz) => {
    const s = [px - B[0], B[2] - px], t = [pz - B[1], B[3] - pz], [long, end] = lx ? [Math.min(...t), Math.min(...s)] : [Math.min(...s), Math.min(...t)];
    return r.shape === 'half_hip' ? Math.min(long * up, at + end * (r.hip_pitch ? tan(r.hip_pitch) : up)) : r.shape === 'mansard' ? Math.min(side(long), side(end)) : side(long);
  } };
};
const build = (p) => P.buildHouseEverything(planForm(structuredClone(p))), moved = (p) => { const { dx, dz } = P.planMode(P.normPlan(planForm(structuredClone(p)))); return [dx, dz]; };
const corners = (q, k) => [0, 1, 2].map((j) => q.p.slice(q.i[k + j] * 3, q.i[k + j] * 3 + 3).map((v) => v / 100)), triangles = (d, re) => d.object.filter((o) => re.test(o.n)).flatMap((o) => o.d.flatMap((q) => Array.from({ length: q.i.length / 3 }, (_, k) => corners(q, 3 * k))));
/* Where a vertical line goes through the triangles. */
const through = (L, x, z) => L.flatMap(([a, b, c]) => { const D = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(D) < 1e-7) return []; const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / D, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / D; return u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6 ? [] : [u * a[1] + v * b[1] + (1 - u - v) * c[1]]; });
const COVER = /^tak_(sadel|valm)_/, closed = (q, m) => { const n = new Map(), key = (i) => q.p.slice(i * 3, i * 3 + 3).join(); for (let k = 0; k < q.i.length; k += 3) for (let j = 0; j < 3; j++) { const s = [key(q.i[k + j]), key(q.i[k + (j + 1) % 3])].sort().join('|'); n.set(s, (n.get(s) || 0) + 1); } for (const [k, v] of n) assert.equal(v % 2, 0, `${m} is open at ${k}`); };

for (const [house, R] of Object.entries(HOUSES)) for (const floors of [1, 2]) test(`${house} on ${floors} floor${floors > 1 ? 's' : ''}: the roof is where it should be, and no wall ends below it or goes through it`, async () => {
  for (const [name, roof] of Object.entries(ROOFS)) {
    const p = file(R, floors, roof), d = await build(p), [dx, dz] = moved(p), { B, h, ridge } = by(R, roof), top = floors * CEIL + (floors - 1) * 0.3, cover = triangles(d, COVER), wall = triangles(d, new RegExp(`^vagg_w${floors - 1}|^tak_gavel_`)), m = `${house}, ${floors}, ${name}`; let most = 0;
    for (let x = B[0] + 0.013; x < B[2]; x += 0.31) for (let z = B[1] + 0.017; z < B[3]; z += 0.31) { const l = through(cover, x + dx, z + dz); assert.ok(l.length, `${m}: a hole in the roof at ${x}, ${z}`); near(Math.max(...l), top + h(x, z), 0.012, `${m} at ${x.toFixed(2)}, ${z.toFixed(2)}`); most = Math.max(most, ...l); }
    assert.ok(most <= top + ridge + 0.01 && most > top + ridge - 0.3, m);
    R.forEach((a, i) => { const b = R[(i + 1) % R.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; for (const o of [0.145, 0, -0.145]) for (let t = 0.02; t < L; t += 0.17) {
      const x = a[0] + u[0] * t + u[1] * o + dx, z = a[1] + u[1] * t - u[0] * o + dz, r = through(cover, x, z), w = through(wall, x, z); assert.ok(r.length && w.length, `${m}: nothing over wall ${i}`); const end = Math.max(...w);
      assert.ok(end > Math.min(...r) + 0.1, `${m}: ${(Math.min(...r) - end).toFixed(2)} m of air over wall ${i} at ${t.toFixed(1)}`); assert.ok(end < Math.max(...r) - 0.01, `${m}: wall ${i} is seen on the roof`); } });
    for (const o of d.object) if (/^tak_/.test(o.n)) { assert.ok(d.groups.roof.includes(o.n), o.n); for (const q of o.d) { closed(q, `${m}: ${o.n}`); assert.ok(q.p.every(Number.isFinite)); } }
  }
});

test('gable, hip and shed roofs: the walls of an L go up into the roof too, and a straight house has no more walls than before', async () => {
  const roofs = [{ shape: 'gable' }, { shape: 'gable', ridge: 'z', pitch: 45 }, { shape: 'hip' }, { shape: 'hip', pitch: 40 }, ...[0, 90, 180, 270].map((slope_dir) => ({ shape: 'shed', pitch: 15, slope_dir }))];
  for (const [house, R] of Object.entries(HOUSES)) for (const floors of [1, 2]) for (const roof of roofs) {
    const p = file(R, floors, roof), d = await build(p), [dx, dz] = moved(p), cover = triangles(d, /^tak_(sadel|valm|pulpet)_/), wall = triangles(d, new RegExp(`^vagg_w${floors - 1}|^tak_gavel_`)), m = `${house}, ${floors}, ${JSON.stringify(roof)}`, own = d.object.filter((o) => /^tak_gavel_/.test(o.n));
    if (R.length === 4) assert.equal(own.length, { gable: 2, hip: 0, shed: 3 }[roof.shape], m);
    assert.equal(new Set(own.map((o) => o.n)).size, own.length, m); for (const o of own) { assert.ok(d.groups.roof.includes(o.n), o.n); for (const q of o.d) closed(q, `${m}: ${o.n}`); }
    R.forEach((a, i) => { const b = R[(i + 1) % R.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; for (const o of [0.14, 0]) for (let t = 0.2; t < L - 0.2; t += 0.17) {
      const x = a[0] + u[0] * t + u[1] * o + dx, z = a[1] + u[1] * t - u[0] * o + dz, r = through(cover, x, z), w = through(wall, x, z); assert.ok(r.length && w.length, `${m}: nothing over wall ${i}`); const end = Math.max(...w);
      assert.ok(end > Math.min(...r) - 0.02, `${m}: ${(Math.min(...r) - end).toFixed(2)} m of air over wall ${i} at ${t.toFixed(1)}`); assert.ok(end < Math.max(...r) - 0.01, `${m}: wall ${i} is seen on the roof`); } });
  }
});

test('no gable hangs in the air over the corner where an L goes in', async () => {
  for (const [house, notch] of [['an L', [7.2, 4.2, 12.2, 9.2]], ['an L the other way', [5.2, -0.2, 9.2, 5.8]]]) for (const floors of [1, 2]) for (const roof of [...Object.values(ROOFS), { shape: 'gable' }, { shape: 'gable', ridge: 'z' }, { shape: 'hip' }, ...[0, 90, 180, 270].map((slope_dir) => ({ shape: 'shed', pitch: 15, slope_dir }))]) {
    const p = file(HOUSES[house], floors, roof), d = await build(p), [dx, dz] = moved(p), [x0, z0, x1, z1] = notch, m = `${house}, ${floors}, ${JSON.stringify(roof)}`;
    for (const o of d.object) if (/^tak_gavel_/.test(o.n)) for (const q of o.d) for (let i = 0; i < q.p.length; i += 3) { const x = q.p[i] / 100 - dx, z = q.p[i + 2] / 100 - dz; assert.ok(!(x > x0 && x < x1 && z > z0 && z < z1), `${m}: ${o.n} at ${x.toFixed(2)}, ${z.toFixed(2)}`); }
  }
});

test('an L that the drawing tool splits in two has a roof of the same kind on both, without a gap to the walls', async () => {
  for (const shape of ['gambrel', 'mansard', 'half_hip']) {
    const plan = planForm(file(HOUSES['an L'], 1, { shape })), m = tool(plan); assert.match(m.krRow(plan.bodyList[0]), /data-kr="share"/, shape); m.krShare(plan.bodyList[0]);
    assert.deepEqual(plan.bodyList.map((k) => planToStorage(plan).bodies[plan.bodyList.indexOf(k)].roof.shape), [shape, shape]); const d = await P.buildHouseEverything(plan), { m: at } = P.planMode(P.normPlan(plan)), cover = triangles(d, COVER), wall = triangles(d, /^vagg_|^tak_gavel_/);
    for (const w of plan.wallList) for (const t of [0.05, 0.3, 0.5, 0.7, 0.95]) { const [x, z] = at([0, 1].map((i) => w.a[i] + (w.b[i] - w.a[i]) * t)), r = through(cover, x, z), l = through(wall, x, z); assert.ok(Math.max(...l) > Math.min(...r) + 0.1, `${shape} ${w.id} ${t}`); }
    for (const r of plan.room) for (const c of [[0.2, 0.2], [0.5, 0.2], [0.2, 0.8]]) { const xs = r.p.map((q) => q[0]), zs = r.p.map((q) => q[1]), q = [Math.min(...xs) + c[0] * (Math.max(...xs) - Math.min(...xs)), Math.min(...zs) + c[1] * (Math.max(...zs) - Math.min(...zs))]; if (P.inside(q, r.p)) assert.ok(through(cover, ...at(q)).length, `${shape}: no roof over ${r.id}`); }
  }
});

test('a small building has a break that fits it, and slopes that meet early become a plain roof', async () => {
  for (const shape of ['gambrel', 'mansard', 'half_hip']) for (const [w, h] of [[2, 1.6], [3.5, 6]]) { const d = await build(file([[0, 0], [w, 0], [w, h], [0, h]], 1, { shape })), n = d.object.filter((o) => COVER.test(o.n)).length; assert.equal(n, { gambrel: 4, mansard: 8, half_hip: 4 }[shape], `${shape} ${w}`); }
  const plain = async (roof) => (await build(file(HOUSES['a straight house'], 1, roof))).object.filter((o) => COVER.test(o.n)).length; assert.equal(await plain({ shape: 'half_hip', break: 6 }), 2); assert.equal(await plain({ shape: 'gambrel', pitch: 50, lower_pitch: 50 }), 2);
  const d = await build(file([[0, 0], [2, 0], [2, 6], [0, 6]], 1, { shape: 'gambrel', break: 5 })); assert.equal(d.object.filter((o) => COVER.test(o.n)).length, 2);
});

test('the eaves of a steep side do not hang before the windows, and the gable has the facade of the wall below', async () => {
  for (const eaves of [0.3, 1]) for (const shape of ['gambrel', 'mansard']) { const d = await build(file(HOUSES['a straight house'], 1, { shape, eaves })), y = Math.min(...triangles(d, COVER).flat().map((q) => q[1])); near(y, CEIL - 0.15 - 0.18, 0.011, shape); }
  const d = await build(file(HOUSES['an L'], 1, { shape: 'gambrel' }, { wall: { facade: 'brick', color: '#aa5544' } })), g = d.object.filter((o) => /^tak_gavel_/.test(o.n)); assert.ok(g.length > 3); for (const o of g) for (const q of o.d) assert.equal(d.material[q.m].c, '#aa5544');
  const open = await P.buildHouseEverything(planForm({ ...file(HOUSES['a straight house'], 1, { shape: 'gambrel' }), bodies: [{ id: 'k1', type: 'carport', open: true, floors: 1, ceiling: CEIL, roof: { shape: 'gambrel' } }] })); assert.equal(open.object.filter((o) => /^tak_gavel_/.test(o.n)).length, 0, 'a carport has no gables');
});

test('colour and covering are on every surface, the seams go down each slope, and snow does not stay on what is steeper than 60 degrees', async () => {
  for (const [shape, steep] of [['gambrel', 2], ['mansard', 4], ['half_hip', 0]]) {
    const d = await build(file(HOUSES['a straight house'], 1, { shape, cover: 'sheet', color: '#445566' })), l = d.object.filter((o) => COVER.test(o.n)); assert.equal(l.filter((o) => !d.snow[o.n]).length, steep, shape);
    for (const o of l) { const [a, b, c] = corners(o.d[0], 0), n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), 0, (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])]; assert.equal(d.material[o.d[0].m].c, '#445566'); assert.equal(/_x$/.test(o.d[0].m), Math.abs(n[0]) > Math.abs(n[2]), `${shape} ${o.n}`); }
  }
  const low = await build(file(HOUSES['a straight house'], 1, { shape: 'gambrel', lower_pitch: 55 })); assert.ok(low.object.filter((o) => COVER.test(o.n)).every((o) => low.snow[o.n]));
});

test('the edge follows the outline and not the break, and a string of lights goes all the way round', async () => {
  for (const [name, R] of Object.entries(HOUSES)) for (const shape of ['gambrel', 'mansard', 'half_hip']) for (const more of [{}, { lower_pitch: 75, break: 1.5 }]) {
    if (shape === 'half_hip' && more.break) continue;
    const roof = { shape, eaves: 0.3, ...more, edge: { h: 0.2, out: 0.05, color: '#ffffff' } }, p = file(R, 1, roof), d = await build(p), [dx, dz] = moved(p), { B } = by(R, roof), board = triangles(d, /^tak_fasad_kant_/), m = `${name} ${shape}`; assert.ok(board.length, m);
    const all = triangles(d, COVER).flat(), box = [0, 2].map((k) => [Math.min(...all.map((q) => q[k])), Math.max(...all.map((q) => q[k]))]); for (const q of board.flat()) assert.ok([0, 1].some((k) => box[k].some((v) => Math.abs(v - q[k * 2]) < 0.09)), `${m}: a board in the middle of the roof at ${q.map((v) => v.toFixed(2))}`);
    for (const [k, i] of [[0, 0], [0, 1], [1, 0], [1, 1]]) assert.ok(board.flat().some((q) => Math.abs(q[k * 2] - box[k][i]) < 0.09), `${m}: no board on side ${k}${i}`);
    const plain = await build(file(R, 1, { ...roof, edge: undefined })), ways = S.around(plain, 'edge', [(B[0] + B[2]) / 2 + dx, 3, B[1] + dz]); assert.equal(ways.length, 1, m); const l = ways[0], a = l[0], b = l.at(-1); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.05, `${m}: the string is not closed`);
    const xs = l.map((q) => q[0]), zs = l.map((q) => q[2]); assert.ok(Math.max(...xs) - Math.min(...xs) > B[2] - B[0] && Math.max(...zs) - Math.min(...zs) > B[3] - B[1], `${m}: it goes round the whole house`);
    for (const q of l) assert.ok(box.some(([lo, hi], k) => q[k * 2] < lo + 0.01 || q[k * 2] > hi - 0.01), `${m}: it crosses the roof`);
  }
});

test('a chimney, a dormer and a roof window stand in the roof on both sides of the break, and a dormer at the ridge does not reach out on the other side', async () => {
  const R = [[0, 0], [16, 0], [16, 8], [0, 8]], at = { steep: 7.55, upper: 5.8, 'at the break': 7.1, 'by the ridge': 4.3 };
  for (const shape of ['gambrel', 'mansard', 'half_hip']) for (const [where, z] of Object.entries(at)) {
    const roof = { shape, parts: [{ id: 'a', type: 'chimney', x: 8, z }, { id: 'b', type: 'dormer', x: 5.5, z }, { id: 'c', type: 'skylight', x: 10.5, z, w: 0.9, d: 1.2 }] }, p = file(R, 1, roof), d = await build(p), [dx, dz] = moved(p), { h } = by(R, roof), m = `${shape}, ${where}`, roofY = (x, y) => CEIL + h(x - dx, y - dz);
    const chimney = triangles(d, /^chimney_/).flat(); for (const q of chimney) assert.ok(q[1] > CEIL + by(R, roof).ridge + 0.9 || q[1] < roofY(q[0], q[2]) - 0.05, `${m}: the chimney hangs in the air`);
    const glass = d.object.find((o) => /^skylight_/.test(o.n)).d[0].p, g = Array.from({ length: glass.length / 3 }, (_, i) => glass.slice(i * 3, i * 3 + 3).map((v) => v / 100)), [a, b, c, e] = g; near(Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]), 1.2, 0.04, `${m}: its length along the slope`); near(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), 0.9, 0.03, m);
    const mid = [0, 1, 2].map((i) => (a[i] + b[i] + c[i] + e[i]) / 4), out = mid[1] - roofY(mid[0], mid[2]); assert.ok(out > 0.03 && out < 0.22, `${m}: the window is ${out} m above the roof`); for (const q of g.slice(4)) near(q[1], roofY(q[0], q[2]), 0.03, m);
    // the dormer: over its walls there is a roof, its cheeks go down into the roof, and it ends in it, or with a wall at the ridge
    const D = d.object.find((o) => /^dormer_/.test(o.n)), wall = D.d.filter((q) => q.m === 'wall'), T3 = (l) => l.flatMap((q) => Array.from({ length: q.i.length / 3 }, (_, k) => corners(q, 3 * k))), cheeks = T3(wall), zs = T3(D.d).flat().map((q) => q[2] - dz); assert.ok(Math.min(...zs) > 3.9, `${m}: the dormer reaches out over the other side`);
    for (const x of [5.5 - 0.7, 5.5 + 0.7]) for (let v = Math.min(...cheeks.flat().map((q) => q[2])) + 0.05; v < Math.max(...cheeks.flat().map((q) => q[2])) - 0.02; v += 0.07) { const l = through(cheeks, x + dx, v); if (l.length) assert.ok(Math.min(...l) < roofY(x + dx, v) + 0.01, `${m}: air under the cheek at ${(v - dz).toFixed(2)}`); }
  }
});

test('solar panels and what else belongs on a roof lie on both slopes, and start on the one that is a roof', async () => {
  const p = file(HOUSES['a straight house'], 1, { shape: 'gambrel' }), d = await build(p), [dx, dz] = moved(p), k = { _data: d }, type = 'solarRoofPanels', t = TYPES[type];
  for (const [z, a] of [[7.7, 65], [5.8, 30], [0.3, 65]]) { const r = roofAt(d, 5 + dx, z + dz); near(Math.atan(r.fall) * 180 / Math.PI, a, 0.2); near(Math.abs(r.turn), z > 4 ? 0 : 180, 0.5); const u = ROOF.roofPlace.call(Object.assign(Object.create(ROOF), { k }), type, t, { x: 5 + dx, z: z + dz, m: [170, 60, 40], aimDir: 0 }); assert.ok(u, `${z}`); near(Math.abs(u.aimDir) % 360, z > 4 ? 0 : 180, 0.5); near(Math.atan((u.m[2] - 10 * Math.cos(a * Math.PI / 180)) / (u.m[1] - 10 * Math.sin(a * Math.PI / 180))) * 180 / Math.PI, a, 3); }
  for (const shape of ['gambrel', 'mansard']) { const e = await build(file(HOUSES['a straight house'], 1, { shape })), s = roofStart(e, 5 + dx, 20 + dz, 6); assert.ok(roofAt(e, s.x, s.z).fall < 1, `${shape}: it starts on the steep side`); }
});

test('inside: a room that is higher than the walls goes up under the roof, and the line round the ceiling follows both slopes', async () => {
  const { indoorPaths } = await import(F + 'indoor-edges.js'), { roofAbove } = await import(F + 'lamps3d.js'), R = [[0, 0], [9, 0], [9, 7], [0, 7]];
  for (const [shape, more] of [['gambrel', { lower_pitch: 60, break: 1 }], ['mansard', { lower_pitch: 60, break: 1 }], ['half_hip', { break: 1.2 }]]) {
    const roof = { shape, ...more }, p = file(R, 1, roof, { room: { ceiling: 5 } }), d = await build(p), [dx, dz] = moved(p), { h } = by(R, roof), [line] = indoorPaths(d, {}, d.room[0]).filter((q) => q.kind === 'ceiling'); assert.ok(line, shape);
    const ys = line.l.map((q) => q[1]); assert.ok(shape === 'mansard' ? Math.max(...ys) - Math.min(...ys) < 0.02 : Math.max(...ys) - Math.min(...ys) > 0.8, `${shape}: ${Math.min(...ys)}–${Math.max(...ys)}`); for (const [x, y, z] of line.l) assert.ok(y < CEIL + h(x - dx, z - dz), `${shape}: it goes through the roof`);
    for (const [x, z] of [[4.5, 3.5], [4.5, 0.5], [1, 3]]) near(roofAbove(d, x + dx, 1, z + dz), CEIL + h(x, z) - 0.18, 0.02, `${shape}: how high it is under the roof`);
  }
});

test('the printed drawing and its measures are those of the rooms, whatever the roof is', async () => {
  for (const R of Object.values(HOUSES)) { const sheet = async (shape) => planSheet(await build(file(R, 2, { shape })), 1).svg, plain = await sheet('gable'); for (const shape of ['gambrel', 'mansard', 'half_hip']) assert.equal(await sheet(shape), plain, shape); }
});

test('the drawing keeps the shape and what is chosen, by the words of the file, and other roofs get nothing new', () => {
  const kept = (roof) => planToStorage(planForm(structuredClone(file(HOUSES['a straight house'], 1, roof)))).bodies[0].roof;
  for (const [shape, pitch] of [['gambrel', 30], ['mansard', 25], ['half_hip', 45]]) { const one = kept({ shape }); assert.deepEqual(one, { shape, pitch, ridge: 'auto', slope_dir: 0, eaves: 0.3 }); assert.deepEqual(kept(one), one); }
  const all = { shape: 'gambrel', pitch: 22, lower_pitch: 71, break: 1.85, ridge: 'z', slope_dir: 0, eaves: 0.2 }; assert.deepEqual(kept(all), all); assert.deepEqual(kept({ shape: 'half_hip', hip_pitch: 52, break: 2.1, pitch: 40 }), { shape: 'half_hip', pitch: 40, hip_pitch: 52, break: 2.1, ridge: 'auto', slope_dir: 0, eaves: 0.3 });
  assert.deepEqual([kept({ shape: 'mansard', lower_pitch: 90, break: 99 }), kept({ shape: 'mansard', lower_pitch: 'x', break: null })].map((r) => [r.lower_pitch, r.break]), [[75, 6], [undefined, undefined]]);
  assert.equal(JSON.stringify(planToStorage(planForm(file(HOUSES['a straight house'], 1, { shape: 'gable', pitch: 27 })))).match(/lower|hip_|break/), null);
  for (const n of ['villa-1-storey', 'show-home', 'flat-2-rooms', 'flat-two-levels', 'studio-stairs']) { const p = JSON.parse(readFileSync(new URL(`../demo_homes/${n}.json`, import.meta.url), 'utf8')); assert.equal(JSON.stringify(planToStorage(planForm(p))).match(/lower_pitch|hip_pitch|"break"/), null, n); }
});

test('an assistant can use the shapes, what is impossible is told, and a shape nobody knows does not become a flat roof without a word', () => {
  const read = (roof) => { const r = C.check(file(HOUSES['a straight house'], 1, roof)); return { roof: r.plan.bodyList[0].roof, wrong: C.told(r.wrong, C.english), fixed: C.told(r.fixed, C.english) }; };
  for (const [word, form] of [['gambrel', 'gambrel'], ['Gambrel roof', 'gambrel'], ['barn', 'gambrel'], ['mansard', 'mansard'], ['mansard-roof', 'mansard'], ['half-hip', 'halfHip'], ['halfHip', 'halfHip'], ['half hipped', 'halfHip'], ['jerkinhead', 'halfHip'], ['clipped gable', 'halfHip']]) { const r = read({ shape: word }); assert.equal(r.roof.form, form, word); assert.deepEqual(r.wrong, [], word); assert.equal(read(word).roof.form, form, word); }
  const r = read({ shape: 'gambrel', upper_pitch: 25, lower_pitch: '65°', break: 220 }); assert.deepEqual([r.roof.slope, r.roof.lower, r.roof.breakAt, r.wrong], [25, 65, 2.2, []]); assert.equal(r.fixed.length, 2);
  const told = (roof, ...res) => { const { wrong } = read(roof); assert.equal(wrong.length, res.length, wrong.join(' / ')); res.forEach((re, i) => assert.match(wrong[i], re)); };
  told({ shape: 'mansard', pitch: 70, lower_pitch: 90, break: 12 }, /pitch is 70.*between 5 and 50 degrees/, /lower_pitch is 90.*between 50 and 75 degrees/, /break is 12.*between 0\.3 and 6 m/); told({ shape: 'gable', break: 2 }, /break is only for a roof with the shape gambrel, mansard, half_hip/); told({ shape: 'half_hip', hip_pitch: 'steep' }, /hip_pitch is \?/); told({ shape: 'gable', pitch: 60 });
  told({ shape: 'saltbox' }, /saltbox is not a word for shape.*gambrel, mansard, half_hip/); told({ form: 'butterfly' }, /butterfly is not a word for shape/);
  // a drawing that is opened as it was saved, by the names in the drawing or in the file
  const say = (s, v = {}) => C.english(s, v), own = (form) => ({ v: 1, wallList: [], room: [], bodyList: [{ id: 'k1', roof: { form } }, { id: 'k2', roof: { form: 'gableRoof' } }] });
  assert.match(goneText(own('butterfly'), P.normPlan(own('butterfly')), say), /the roof shape butterfly/); for (const form of P.ROOF_SHAPES) assert.equal(goneText(own(form), P.normPlan(own(form)), say), '', form); for (const shape of ['flat', 'gable', 'hip', 'shed', 'gambrel', 'mansard', 'half_hip', 'none']) { const p = file(HOUSES['a straight house'], 1, { shape }); assert.equal(goneText(p, planForm(p), say), '', shape); }
  const texts = [new URL('../custom_components/windowlit/lang/sv.json', import.meta.url), new URL('../../lang/sv.json', import.meta.url)].find((f) => existsSync(f)), sv = JSON.parse(readFileSync(texts, 'utf8'));   // in the published repository, and where it is written for (const s of ['the roof shape {a}', '{a}: {b} is {c}. It has to be between {d} and {e} degrees.', '{a}: {b} is only for a roof with the shape {c}.', 'Gambrel', 'Mansard', 'Half-hip']) assert.ok(sv[s], s);
});

function tool(plan) {
  const said = [], hist = []; let n = 0;
  return Object.assign(Object.create(krMethods), { plan, storey: 0, kr: 'k1', krMode: 'roof', said, hist, view: { s: 40 }, dlg: { querySelector: () => null }, before() { hist.push(JSON.stringify(plan)); }, after(t) { if (t) said.push(t); }, notify(t) { said.push(t); }, adapt() {}, drawSide() {}, draw() {}, updStorey() {}, newItemId: (p) => p + 'n' + ++n, lengthM: (w) => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), toSk: ([x, z]) => [x * 40 + 100, z * 40 + 100] });
}
test('the drawing tool: the shape begins with its usual slopes, keeps the ones that are chosen, and shows how high the ridge is', () => {
  const m = tool(planForm(file(HOUSES['a straight house'], 1, { shape: 'gable' }))), k = () => m.plan.bodyList[0], roof = () => m.krValues(k()).roof, form = (f) => m.krClick({ dataset: { kr: 'form:' + f } }), put = (f, v) => { const t = { id: 'x', value: v, dataset: { krf: f }, setAttribute() { t.wrong = true; } }; m.krOthers(t); return t.wrong ? t.value : 'ok'; }, panel = () => { const el = { innerHTML: '' }; m.krRoofPanel(el); assert.ok(!/undefined|NaN|\{[a-z]\}/.test(el.innerHTML)); return el.innerHTML; };
  for (const [f, s] of [['gambrel', 30], ['mansard', 25], ['halfHip', 45], ['gableRoof', 27], ['flat', 27], ['gambrel', 30]]) { form(f); assert.equal(roof().slope, s, f); assert.equal(m.plan.roofPitch, s, f); }
  let h = panel(); assert.match(h, /data-kr="form:gambrel" aria-pressed="true"/); assert.match(h, /Slope above the break: 30°/); assert.match(h, /Slope below the break: 65°/); assert.match(h, /id="rtkbreak"[^>]*value="220"/); near(Number(/The ridge is ([\d.,]+) m/.exec(h)[1].replace(',', '.')), by(HOUSES['a straight house'], { shape: 'gambrel' }).ridge, 0.01);
  assert.equal(put('lower', '70'), 'ok'); assert.equal(put('breakAt', '180'), 'ok'); assert.equal(put('slope', '35'), 'ok'); assert.deepEqual([roof().lower, roof().breakAt, roof().slope], [70, 1.8, 35]); assert.equal(put('breakAt', '10'), '180'); assert.equal(put('breakAt', 'x'), '180'); assert.equal(roof().breakAt, 1.8);
  form('gableRoof'); assert.equal(roof().slope, 35, 'a slope that is chosen stays'); assert.ok(!/rtkbreak|rtklower/.test(panel())); form('gambrel'); assert.equal(roof().lower, 70); assert.equal(planToStorage(P.normPlan(m.plan)).bodies[0].roof.break, 1.8);
  form('halfHip'); assert.equal(put('hip', '55'), 'ok'); h = panel(); assert.match(h, /Slope at the ends: 55°/); assert.match(h, /The gables go up \(cm\)/); put('breakAt', '600'); assert.match(panel(), /there is no hip/); form('gambrel'); put('breakAt', '600'); put('lower', '50'); assert.match(panel(), /meet before the break/);
  const ids = [...panel().matchAll(/<(?:input|select)[^>]* id="([^"]+)"/g)].map((x) => x[1]); assert.equal(new Set(ids).size, ids.length); for (const id of ids) assert.ok(panel().includes(`<label for="${id}">`), id);
  m.krPart = 'dormer'; m.krPoint([4, 6]); assert.equal(roof().parts.length, 1); form('flat'); m.krPart = 'dormer'; m.krPoint([4, 6]); assert.equal(m.said.at(-1), 'Choose a roof that slopes first.');
});
test('the plan in the drawing tool shows the lines of the roof', () => {
  for (const [shape, lines] of [['gambrel', 4], ['mansard', 8], ['half_hip', 4]]) for (const R of [HOUSES['a straight house'], HOUSES['a house on end']]) {
    const m = tool(planForm(file(R, 1, { shape }))), rings = [], box = []; let now = []; const x = new Proxy({ canvas: { clientWidth: 900 }, measureText: () => ({ width: 40 }), beginPath() { now = []; }, moveTo(...p) { now.push(p); }, lineTo(...p) { now.push(p); }, closePath() { rings.push(now); }, strokeRect(...r) { box.push(r); } }, { get: (o, k) => o[k] ?? (() => {}), set: (o, k, v) => { o[k] = v; return true; } });
    m.drawKrGround(x); assert.equal(rings.length, lines, shape); const [x0, z0, w, h] = box[0]; for (const [a, b] of rings.flat()) assert.ok(a >= x0 - 0.01 && a <= x0 + w + 0.01 && b >= z0 - 0.01 && b <= z0 + h + 0.01, shape); const size = (r) => Math.abs(r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2; near(rings.reduce((s, r) => s + size(r), 0), w * h, 1, `${shape}: together they are the whole roof`);
  }
});
test('the measuring guide asks for the slopes until they are chosen', () => {
  const asks = (roof) => rows(planForm(file(HOUSES['a straight house'], 1, roof))).filter(([id]) => id === 'tak:k1').length;
  for (const shape of ['gambrel', 'mansard', 'half_hip']) { assert.equal(asks({ shape }), 1, shape); assert.equal(asks({ shape, break: 2 }), 0); assert.equal(asks({ shape, pitch: 33 }), 0); } assert.equal(asks({ shape: 'gable' }), 1); assert.equal(asks({ shape: 'gable', pitch: 30 }), 0);
});
