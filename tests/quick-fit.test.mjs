import test from 'node:test';
import assert from 'node:assert/strict';
import { fitRooms, hasRound } from '../custom_components/windowlit/www/windowlit/fn/quick-fit.js';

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
test('a phone: with the plot round the house nothing of the frame is empty, and the house is as large as before', async () => {
  const { roundOf, maskWidth } = await import('../custom_components/windowlit/www/windowlit/fn/quick-render.js'), g = (1 - roundOf('portrait')) / 0.96;
  const old = [box(0.12, 0.04, 0.88, 0.33), box(0.12, 0.33, 0.88, 0.62), box(0.12, 0.62, 0.88, 0.98)], now = old.map((r) => r.map(([x, y]) => [0.5 + (x - 0.5) * g, 0.5 + (y - 0.5) * g]));
  for (const [W, H] of [[357, 420], [340, 460], [390, 520]]) {
    const taken = [[12, 12, 132, 56], [13, H - 60, 141, H - 12]], a = fitRooms(old, 3 / 4, W, H, taken), b = fitRooms(now, 3 / 4, W, H, taken), left = (f) => [f.ox * W, f.oy * H, (1 - f.ox - f.w) * W, (1 - f.oy - f.h) * H];
    assert.ok(Math.max(...left(a)) > 40, 'before: an empty side'); assert.ok(Math.max(...left(b)) < 4, `${W}x${H}: ${left(b).map(Math.round)}`);
    assert.ok(b.h * g > a.h * 0.96, 'as large');
  }
  assert.equal(hasRound(now), true); assert.equal(hasRound(old), false, 'pictures from before stay as they were'); assert.equal(hasRound([]), false);
  assert.equal(maskWidth(240, 'landscape'), 240); assert.equal(maskWidth(240, 'portrait'), 427);
});
