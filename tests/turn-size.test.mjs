import test from 'node:test';
import assert from 'node:assert/strict';

const { FRAMES, GLIDE, SETTLE, TurnSize } = await import(new URL('../custom_components/windowlit/www/windowlit/fn/turn-size.js', import.meta.url));
/** Turns the house for n frames. ms(on) is what a frame takes with and without fewer pixels. Returns the frames where the size changed. */
const turn = (t, s, n, ms, pr = 1.5) => { const did = []; for (let i = 0; i < n; i++) { s.now += ms(t.on); if (t.frame(s.now, true, true, pr)) did.push(i); } return did; };
const stop = (t, s) => { const moves = t.frame(s.now += 50, false, true, 1.5), still = t.frame(s.now += 50, false, false, 1.5); return [moves, still]; };

test('a slow screen turns the house in fewer pixels, and it is sharp when it stands still', () => {
  const t = new TurnSize(), s = { now: 1000 }; assert.equal(t.limit(1.5), 1.5);
  assert.deepEqual(turn(t, s, 60, (on) => on ? 30 : 50), [FRAMES], 'changed once and kept'); assert.equal(t.helps, true); assert.equal(t.limit(2), 1.5); assert.equal(t.limit(1.2), 1, 'never under one');
  assert.deepEqual(stop(t, s), [false, true], 'not while it still glides'); assert.equal(t.limit(1.5), 1.5); assert.equal(t.frame(s.now += 50, false, false, 1.5), false, 'only once');
  assert.deepEqual(turn(t, s, 60, (on) => on ? 30 : 50), [FRAMES], 'the next turn too');
});
test('the glide after it is let go is not waited out', () => {
  const t = new TurnSize(), s = { now: 1000 }; turn(t, s, 30, (on) => on ? 30 : 50); const from = s.now; let sharp = 0;
  for (let i = 0; i < 40 && !sharp; i++) if (t.frame(s.now += 30, false, true, 1.5)) sharp = s.now - from;
  assert.ok(sharp >= GLIDE && sharp <= GLIDE + 60, `${sharp} ms`); assert.equal(t.limit(1.5), 1.5);
  turn(t, s, 30, (on) => on ? 30 : 50); t.frame(s.now += 50, false, true, 1.5); assert.deepEqual(turn(t, s, 5, () => 30), [], 'taken hold of again while it glides'); assert.equal(t.on, true);
});
test('where fewer pixels do not help, the picture stays sharp from then on', () => {
  const t = new TurnSize(), s = { now: 1000 };
  assert.deepEqual(turn(t, s, 60, () => 50), [FRAMES, FRAMES * 2 + SETTLE]); assert.equal(t.on, false); assert.equal(t.helps, null, 'it is tried once more, the next time');
  stop(t, s); assert.equal(turn(t, s, 60, () => 50).length, 2); assert.equal(t.helps, false); stop(t, s); assert.deepEqual(turn(t, s, 60, () => 50), []);
});
test('one frame that waits for something else does not decide', () => {
  const t = new TurnSize(), s = { now: 1000 }; let i = 0; turn(t, s, 60, (on) => on && ++i === 5 ? 600 : on ? 30 : 50); assert.equal(t.helps, true);
  const fast = new TurnSize(); let j = 0; assert.deepEqual(turn(fast, s, 60, () => ++j % 6 ? 17 : 400), []);
});
test('a fast screen, a tap and a picture with few pixels change nothing', () => {
  const s = { now: 1000 }; assert.deepEqual(turn(new TurnSize(), s, 200, () => 17), []);
  const tap = new TurnSize(); assert.deepEqual(turn(tap, s, 4, () => 50), []); assert.deepEqual(stop(tap, s), [false, false]); assert.deepEqual(turn(tap, s, 4, () => 50), [], 'taps are not added up');
  assert.deepEqual(turn(new TurnSize(), s, 60, () => 50, 1), []);
});
test('a pause in the drawing is not a slow frame', () => {
  const t = new TurnSize(), s = { now: 1000 }; let i = 0; assert.deepEqual(turn(t, s, 40, () => ++i % 5 ? 17 : 4000), []);
});
test('one pixel per point is only for a screen that still jerks a lot after the small step', () => {
  const t = new TurnSize(), s = { now: 1000 }, by = [90, 60, 30]; const ms = () => by[t.step];
  assert.deepEqual(turn(t, s, 60, ms, 2), [FRAMES, FRAMES * 2 + SETTLE]); assert.equal(t.limit(2), 1); assert.equal(t.deep, true);
  assert.deepEqual(stop(t, s), [false, true]); assert.equal(t.limit(2), 2); assert.deepEqual(turn(t, s, 60, ms, 2), [FRAMES], 'straight there the next time'); assert.equal(t.step, 2);
});
test('a second step that does not help is taken back, and not tried again', () => {
  const t = new TurnSize(), s = { now: 1000 }, by = [90, 60, 58]; const ms = () => by[t.step];
  assert.equal(turn(t, s, 80, ms, 2).length, 3); assert.equal(t.step, 1); assert.equal(t.deep, false);
  stop(t, s); assert.deepEqual(turn(t, s, 80, ms, 2), [FRAMES]); assert.equal(t.step, 1);
});
