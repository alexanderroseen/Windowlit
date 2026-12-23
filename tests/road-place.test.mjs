import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const WWW = '../custom_components/windowlit/www/windowlit/';
const { placeRoads, roadGap, placesOf, toEN, PLACE } = await import(WWW + 'fn/road-place.js');

const plot = [[0, 0], [30, 0], [30, 25], [0, 25]];
const road = (nameLabel, p, width = 6, type = 'residential') => ({ nameLabel, type, width, p });
const along = (z, name = 'Main Street') => road(name, [[-120, z], [150, z]]);
const near = (a, b, e = 0.05) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
const gaps = (roads, ring = plot) => roads.map((v) => roadGap(v.p, v.width, ring));
const zAt = (v, x) => { for (let i = 1; i < v.p.length; i++) { const [a, b] = [v.p[i - 1], v.p[i]]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return NaN; };
const sharpest = (p) => Math.max(0, ...p.slice(1, -1).map((q, i) => { const a = Math.atan2(q[1] - p[i][1], q[0] - p[i][0]), b = Math.atan2(p[i + 2][1] - q[1], p[i + 2][0] - q[0]); return Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) * 180 / Math.PI; }));
const place = (name, d, at = [15, 0]) => [{ name, at, d }];

test('without a drawn plot, or without a road near it, nothing changes', () => {
  const roads = [along(10), along(200, 'Far Road')];
  assert.equal(placeRoads(roads, undefined).roads, roads);
  const r = placeRoads([roads[1]], plot);
  assert.equal(r.roads[0], roads[1]); assert.deepEqual(r.near, []);
  assert.deepEqual(placeRoads([], plot), { roads: [], near: [] });
});

test('a road beside the plot stays exactly where the map has it', () => {
  const roads = [along(29)], r = placeRoads(roads, plot);
  assert.equal(r.roads[0], roads[0]); near(r.near[0].gap, 1); assert.equal(r.near[0].moved, false);
});

test('a road that cuts the plot moves out to the boundary; the rest stays, with a soft transition', () => {
  const [v] = placeRoads([along(26.5)], plot).roads;   // half the width is 3 m: the edge runs 1.5 m in on the plot
  near(roadGap(v.p, v.width, plot), 0.03, 0.03);
  near(zAt(v, 15), 28.03); near(zAt(v, -60), 26.5, 0.001); near(zAt(v, 100), 26.5, 0.001);
  assert.deepEqual([v.p[0], v.p.at(-1)], [[-120, 26.5], [150, 26.5]]);
  assert.ok(sharpest(v.p) < 20, `bend ${sharpest(v.p)}`);
  assert.ok(v.p.length < 60, `${v.p.length} corners`);
});

test('the direction of the boundary and of the road does not matter', () => {
  for (const ring of [plot, [...plot].reverse()]) for (const p of [[[-120, 27], [150, 27]], [[150, 27], [-120, 27]]]) {
    const [v] = placeRoads([road('A', p)], ring).roads;
    assert.ok(roadGap(v.p, v.width, ring) >= 0); near(zAt(v, 15), 28.03);
  }
});

test('a corner plot with two streets: both are put right, and they still meet', () => {
  const south = road('South Street', [[-100, 27], [34, 27], [140, 27]]), east = road('East Street', [[34, 27], [32, 10], [32, -100]]);
  const { roads, near: list } = placeRoads([south, east], plot);
  assert.ok(gaps(roads).every((g) => g >= 0), String(gaps(roads)));
  const end = roads[1].p[0], d = Math.abs(zAt(roads[0], end[0]) - end[1]);
  assert.ok(d < 0.1, `the crossing has a gap of ${d} m`);
  assert.deepEqual(list.map((v) => v.nameLabel).sort(), ['East Street', 'South Street']);
  const both = placeRoads([south, east], plot, [...place('South Street', 0.3), ...place('East Street', 1.5, [30, 10])]);
  near(both.near.find((v) => v.nameLabel === 'South Street').gap, 0.3); near(both.near.find((v) => v.nameLabel === 'East Street').gap, 1.5);
  assert.deepEqual(both.near.map((v) => v.d).sort(), [0.3, 1.5]);
});

test('a street round the corner of the plot keeps clear of both sides', () => {
  const [v] = placeRoads([road('Bend', [[-80, 26], [31, 26], [31, -80]])], plot).roads;
  assert.ok(roadGap(v.p, v.width, plot) >= 0);
});

test('a measured distance puts the edge there, nearer or further away, and the street elsewhere stays', () => {
  for (const z of [26.5, 29, 33]) for (const d of [0, 0.25, 2, 6]) {
    const r = placeRoads([along(z)], plot, place('Main Street', d)), v = r.roads[0];
    near(roadGap(v.p, v.width, plot), d); near(r.near[0].gap, d); assert.equal(r.near[0].d, d);
    assert.deepEqual([v.p[0], v.p.at(-1)], [[-120, z], [150, z]]);
    assert.ok(sharpest(v.p) < 20, `z ${z}, ${d} m: bend ${sharpest(v.p)}`);
  }
});

test('taking the distance away gives the map back, but never a road on the plot', () => {
  const roads = [along(29)], cut = [along(26)];
  assert.notDeepEqual(placeRoads(roads, plot, place('Main Street', 3)).roads, roads);
  assert.deepEqual(placeRoads(roads, plot, []).roads, roads);
  near(placeRoads(cut, plot, []).near[0].gap, 0.03, 0.03);
});

test('one street in several pieces moves as one, and a side street comes along', () => {
  const r = placeRoads([road('A', [[-120, 26], [10, 26]]), road('A', [[150, 26], [10, 26]]), road('B', [[10, 26], [10, 120]])], plot);
  assert.equal(r.near.filter((v) => v.nameLabel === 'A').length, 1);
  const a = r.roads.find((v) => v.nameLabel === 'A'), b = r.roads.find((v) => v.nameLabel === 'B');
  near(zAt(a, 10), 28.03); near(b.p[0][1], 28.03, 0.1); assert.deepEqual(b.p.at(-1), [10, 120]);
});

test('a driveway stops at the boundary, a path that lies on the plot is left out', () => {
  const drive = placeRoads([road('', [[15, 60], [15, 12]], 3.5, 'service')], plot).roads;
  assert.equal(drive.length, 1); near(drive[0].p.at(-1)[1], 25.03); assert.equal(drive[0].p.at(-1)[0], 15);
  assert.deepEqual(placeRoads([road('', [[8, 8], [20, 18]], 2, 'footway')], plot).roads, []);
});

test('the distance finds its street again after a new fetch, a turned drawing and another order', () => {
  const north = [0.6, -0.8], a = along(29), b = along(-4, 'Back Lane'), at = placeRoads([a, b], plot, [], north).near.find((v) => v.nameLabel === 'Back Lane').at;
  const r = placeRoads([along(-4.4, 'Back Lane'), road('New', [[60, -50], [60, 80]]), a], plot, [{ name: 'Back Lane', at, d: 0.5 }], north);
  near(r.near.find((v) => v.nameLabel === 'Back Lane').gap, 0.5); assert.equal(r.roads.at(-1), a);
  // two paths without a name: the one at the same place
  const paths = [road('', [[-50, 28], [80, 28]], 2, 'footway'), road('', [[-50, -3], [80, -3]], 2, 'footway')];
  const p = placeRoads(paths, plot, [{ name: '', at: toEN([15, -3]), d: 1 }]);
  assert.equal(p.roads[0], paths[0]); near(roadGap(p.roads[1].p, 2, plot), 1);
  assert.deepEqual(placeRoads([along(200)], plot, place('Main Street', 1)).roads, [along(200)], 'a street far away is left alone');
});

test('saved distances are checked', () => {
  assert.deepEqual(placesOf([{ name: 'A', at: [1, 2], d: 99 }, { name: 'B', at: [1], d: 1 }, { name: 'C', at: [0, 0], d: NaN }, null, { at: [0, 0], d: 1 }, { name: 'D', at: [0, 0], d: -3 }]), [{ name: 'A', at: [1, 2], d: PLACE.max }, { name: 'D', at: [0, 0], d: 0 }]);
  for (const v of [undefined, null, {}, 'x']) assert.deepEqual(placesOf(v), []);
});

test('no road on the plot, whatever the plot and the road look like', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 150; n++) {
    const k = 3 + Math.floor(rnd() * 6), ring = Array.from({ length: k }, (_, i) => { const a = (i + rnd() * 0.7) / k * 2 * Math.PI, r = 8 + rnd() * 22; return [r * Math.cos(a), r * Math.sin(a)]; });
    const roads = Array.from({ length: 1 + Math.floor(rnd() * 3) }, (_, i) => { let q = [-70 + rnd() * 140, -70 + rnd() * 140], a = rnd() * 7; return road('R' + i, [q, ...Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => { a += rnd() - 0.5; q = [q[0] + 30 * Math.cos(a), q[1] + 30 * Math.sin(a)]; return q; })], 2 + rnd() * 6); });
    for (const places of [[], roads.map((v) => ({ name: v.nameLabel, at: [0, 0], d: rnd() * 3 }))]) for (const v of placeRoads(roads, ring, places).roads) {
      assert.ok(roadGap(v.p, v.width, ring) >= -0.02, `case ${n}: ${roadGap(v.p, v.width, ring)}`);
      assert.ok(v.p.flat().every(Number.isFinite));
    }
  }
});
