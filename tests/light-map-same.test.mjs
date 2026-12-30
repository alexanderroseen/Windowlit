// The maps under the light of the lamps skip what cannot change anything. The plain way, every point of every triangle, has to give the same numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const W = '../custom_components/windowlit/www/windowlit/', { obstacleMap, deckMap } = await import(W + 'fn/light-map.js'), { floorShare, share } = await import(W + 'fn/floor-share.js');
let s = 11; const r = (a, b) => a + (b - a) * ((s = s * 16807 % 2147483647) / 2147483647);
const K = { x0: -1, z0: -2, step: 0.13, nx: 70, nz: 61 }, ROOMS = [[0, 0, 3, 2.5]], M = { oak: { c: '#a07040' }, glass: { c: '#ffffff', o: 0.3 } };
const things = Array.from({ length: 60 }, (_, n) => {   // small and large, inside, outside and across the edge, flat and standing
  const p = [], i = [], size = n % 3 ? 40 : 600, x = r(-500, 1200), z = r(-500, 1000), y = r(-20, 130);
  for (let t = 0; t < 12; t++) { const flat = t % 2 || n % 4 === 0, h = n % 5 ? y : r(-2, 6); for (let c = 0; c < 3; c++) { i.push(p.length / 3); p.push(x + r(-size, size), flat ? h : h + r(0, 60), z + r(-size, size)); } }
  return { n: n % 7 ? 'thing_' + n : 'deck_' + n, d: [{ m: n % 11 ? 'oak' : 'glass', p, i }] };
});
const DATA = { object: things, material: M };
function each(floor, f) { for (const o of things) for (const { m, p, i } of o.d) for (let t = 0; t < i.length; t += 3) f(o, m, [0, 1, 2].map((c) => i[t + c] * 3).map((v) => [p[v] / 100, p[v + 1] / 100 - floor, p[v + 2] / 100])); }
const longest = ([a, b, c]) => Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), Math.hypot(c[0] - a[0], c[2] - a[2]), Math.hypot(c[0] - b[0], c[2] - b[2]));
function points([a, b, c], most, f) { const n = Math.min(most, Math.max(1, Math.ceil(longest([a, b, c]) / (K.step * 0.7)))); for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const w = n - u - v, x = (a[0] * u + b[0] * v + c[0] * w) / n, z = (a[2] * u + b[2] * v + c[2] * w) / n, i = Math.floor((x - K.x0) / K.step), j = Math.floor((z - K.z0) / K.step); if (i >= 0 && j >= 0 && i < K.nx && j < K.nz) f(j * K.nx + i, x, z); } }

test('what stands in the way of the light is the same map', () => {
  const h = new Float32Array(K.nx * K.nz);
  each(0.1, (o, m, T) => { const y = T.map((v) => v[1]), high = Math.max(...y); if (m === 'glass' || Math.min(...y) > 1.2 || high < 0.12) return; points(T, 80, (q) => { if (high > h[q]) h[q] = high; }); });
  assert.ok(h.filter(Boolean).length > 500); assert.deepEqual(obstacleMap(DATA, K, 0.1), h);
});
test('the decks outside are the same map, with the rooms left out', () => {
  const h = new Float32Array(K.nx * K.nz), k = { ...K, except: ROOMS };
  for (const o of things) for (const { p, i } of o.d) {
    const flat = new Map(); for (let t = 0; t < i.length; t += 3) { const T = [0, 1, 2].map((c) => i[t + c] * 3).map((v) => [p[v] / 100, p[v + 1] / 100, p[v + 2] / 100]), y = Math.max(...T.map((v) => v[1])); if (y < 0.04 || y > 1.2 || y - Math.min(...T.map((v) => v[1])) > 0.02) continue;
      const [a, b, c] = T, m2 = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2; if (m2 < 1e-5) continue; const key = Math.round(y * 20), f = flat.get(key) || flat.set(key, { m2: 0, l: [] }).get(key); f.m2 += m2; f.l.push([T, y]); }
    for (const f of flat.values()) if (f.m2 >= (/^deck/.test(o.n) ? 0.3 : 3)) for (const [T, y] of f.l) points(T, 200, (q, x, z) => { if (ROOMS.some((m) => x > m[0] - 0.02 && x < m[2] + 0.02 && z > m[1] - 0.02 && z < m[3] + 0.02)) return; if (!h[q] || y > h[q]) h[q] = y; });
  }
  assert.ok(h.filter(Boolean).length > 200); assert.deepEqual(deckMap(DATA, k, 0), h);
});
test('a floor gives back the same share: the highest flat thing that is no higher than a rug', () => {
  const out = floorShare(DATA, K, 0), oak = share('#a07040'); let lit = 0; for (let q = 0; q < out.length; q += 3) if (Math.abs(out[q] - oak[0]) < 1e-6) lit++; assert.ok(lit > 50 && lit < K.nx * K.nz);
});
