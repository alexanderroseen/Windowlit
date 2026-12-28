// The saved picture of the plan as the floor of the 2D view (fn/plan-floor.js).
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const W = '../custom_components/windowlit/www/windowlit/fn/', { goodAt, needsLive, placeOf, shownIn } = await import(W + 'plan-floor.js'), { half, planView } = await import(W + 'plan-camera.js');
const near = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) < e, `${a} against ${b}`);
const boxes = { hall: [[0, 0, 12, 2]], kitchen: [[0, 2, 5, 9]], study: [[5, 2, 12, 6], [5, 6, 9, 9]] };
/** The rooms as they lie in a picture drawn from that view. */
function drawn(view, aspect, all = boxes) {
  const [ux, uz] = view.up, high = 2 * view.pos[1] * half(20), at = (x, z) => { const dx = x - view.goal[0], dz = z - view.goal[2]; return [0.5 + (dx * -uz + dz * ux) / (high * aspect), 0.5 - (dx * ux + dz * uz) / high]; };
  return { at, rooms: Object.entries(all).map(([id, b]) => ({ id, area: b.flatMap(([x0, z0, x1, z1]) => [at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1)]).map((q) => q.map((v) => v.toFixed(4)).join()).join(' ') })) };
}
test('the picture is found whatever margin and way up it was drawn with, and its rooms lie on those of the house', () => {
  for (const az of [0, 90, 180, 270]) for (const [aspect, margin] of [[4 / 3, 0.04], [3 / 4, 0.46], [3 / 4, 0.04]]) {
    const v = planView(Object.values(boxes).flat(), az, null, aspect, margin), d = drawn(v, aspect), pic = shownIn(d.rooms, boxes, v.up, aspect); assert.ok(pic);
    near(pic.high, 2 * v.pos[1] * half(20), 0.02);
    const goal = [4, 3], high = 9, asp = 1.6, f = placeOf(pic, v.up, goal, high, asp, aspect), p = d.at(7, 5), [ux, uz] = v.up, dx = 7 - goal[0], dz = 5 - goal[1];
    near(f.ox + p[0] * f.w, 0.5 + (dx * -uz + dz * ux) / (high * asp), 0.003); near(f.oy + p[1] * f.h, 0.5 - (dx * ux + dz * uz) / high, 0.003);
  }
});
test('a picture of another house, or one without rooms, is not used', () => {
  const v = planView(Object.values(boxes).flat(), 0, null, 4 / 3), d = drawn(v, 4 / 3);
  assert.equal(shownIn(d.rooms, { ...boxes, kitchen: [[0, 2, 9, 9]] }, v.up, 4 / 3), null); assert.equal(shownIn([], boxes, v.up, 4 / 3), null); assert.equal(shownIn([{ id: 'hall' }], boxes, v.up, 4 / 3), null);
});
test('close up and beside the house the plan is live', () => {
  assert.ok(goodAt({ ox: 0, oy: 0, w: 1, h: 1 }, 1000, 1, 1920)); assert.ok(!goodAt({ ox: -2, oy: -2, w: 5, h: 5 }, 1000, 1, 1920)); assert.ok(!goodAt({ ox: 0.75, oy: 0, w: 1, h: 1 }, 1000, 1, 1920));
});
test('a tool, a journey in time and a layer that colours the rooms need the live plan', () => {
  const k = { _displayMode: 1 }; assert.ok(!needsLive(k)); assert.ok(needsLive({ _displayMode: 0 })); assert.ok(needsLive({ ...k, _fmUp: true }));
  assert.ok(needsLive({ ...k, _mode: { activeOnes: () => [1] } })); assert.ok(needsLive({ ...k, _control: { timeTravel: () => true } }));
  assert.ok(needsLive({ ...k, _floorExtra: { a: { over: true, i: 0.5 } } })); assert.ok(!needsLive({ ...k, _floorExtra: { a: { soft: true, i: 0.5 } } }));
});
