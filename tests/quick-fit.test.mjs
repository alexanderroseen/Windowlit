import test from 'node:test';
import assert from 'node:assert/strict';
import { fitRooms } from '../custom_components/windowlit/www/windowlit/fn/quick-fit.js';

const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], house = [box(0.02, 0.4, 0.98, 0.91), box(0.6, 0.1, 0.9, 0.4)];
const px = (f, W, H) => house.map((r) => r.map(([x, y]) => [(f.ox + x * f.w) * W, (f.oy + y * f.h) * H]));

test('fills more of a wide frame than the whole picture would', () => {
  const f = fitRooms(house, 4 / 3, 948, 400);
  assert.ok(f.h > 1.1, 'taller than the frame: only empty edges are cut');
  for (const [x, y] of px(f, 948, 400).flat()) assert.ok(x >= 0 && x <= 948 && y >= 0 && y <= 400);
});
test('no room under a button or a text', () => {
  for (const [W, H] of [[948, 400], [600, 260], [360, 480]]) {
    const taken = [[12, 12, 130, 56], [W - 320, 12, W - 12, 40], [W - 56, H - 210, W - 12, H - 12], [12, H - 60, 150, H - 12]], f = fitRooms(house, 4 / 3, W, H, taken);
    if (!f) continue;
    for (const r of px(f, W, H)) for (const t of taken) assert.ok(r[2][0] <= t[0] || r[0][0] >= t[2] || r[2][1] <= t[1] || r[0][1] >= t[3], `${W}x${H}`);
  }
});
test('proportions are kept, and nothing to place gives nothing', () => {
  const f = fitRooms(house, 4 / 3, 948, 400); assert.ok(Math.abs(f.w * 948 / (f.h * 400) - 4 / 3) < 1e-9);
  assert.equal(fitRooms([], 4 / 3, 948, 400), null); assert.equal(fitRooms(house, 4 / 3, 0, 0), null);
});
