/* The list of changes in the drawing tool (drawer-log.js): what each step did, going back and forward in it, and that it agrees with Undo and Redo. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Tool } from './drawing-promises.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/', L = await import(F + 'drawer-log.js');
/** A tool with three changes in it: a name, a name and a wall's thickness. */
function three() {
  const T = new Tool('flat-2-rooms'), { rt } = T, texts = [T.text()], step = (f) => { rt.before(); f(rt.plan); rt.after(''); texts.push(T.text()); };
  step((p) => { p.room[0].nameLabel = 'Den'; }); step((p) => { p.room[1].nameLabel = 'Snug'; }); step((p) => { p.ceilHeight = 2.9; }); return { T, rt, texts };
}
test('each step is a row with what it did and when, the newest first, and the start last', () => {
  const { T, rt } = three(), t0 = Date.now(), { rows, left, start } = L.steps(rt); assert.deepEqual(rows.map((r) => r.to), [3, 2, 1]); assert.match(rows[1].text, /Snug/); assert.match(rows[2].text, /Den/); assert.ok(rows.every((r) => Math.abs(r.at - t0) < 6e4)); assert.ok(rows.every((r) => /^\p{Lu}/u.test(r.text)));
  assert.deepEqual(rows.map((r) => r.here), [true, false, false]); assert.ok(rows.every((r) => !r.undone)); assert.equal(left, 0); assert.deepEqual(start, { here: false, whole: true }); T.stop();
});
test('going back gives the drawing of then, and every step forward is there until something else is changed', () => {
  const { T, rt, texts } = three(); assert.equal(L.goTo(rt, 1), true); assert.equal(T.text(), texts[1]); assert.deepEqual([rt.hist.length, rt.forward.length], [1, 2]);
  const r = L.steps(rt).rows; assert.deepEqual(r.map((x) => [x.undone, x.here]), [[true, false], [true, false], [false, true]]); assert.ok(r.every((x) => x.at));
  rt.doAbout(); assert.equal(T.text(), texts[2]); rt.undo(); rt.undo(); assert.equal(T.text(), texts[0]); assert.equal(L.steps(rt).start.here, true);
  L.goTo(rt, 3); assert.equal(T.text(), texts[3]); assert.equal(rt.forward.length, 0); L.goTo(rt, 0); assert.equal(T.text(), texts[0]); L.goTo(rt, 2); assert.equal(T.text(), texts[2]);
  rt.before(); rt.plan.room[0].nameLabel = 'Other'; rt.after(''); assert.equal(rt.forward.length, 0); assert.deepEqual(L.steps(rt).rows.map((x) => x.to), [3, 2, 1]); assert.match(L.steps(rt).rows[0].text, /Other/); T.stop();
});
test('nothing happens for the drawing of now or one that is not there', () => {
  const { T, rt, texts } = three(); for (const n of [3, -1, 9, NaN]) assert.equal(L.goTo(rt, n), false); assert.equal(T.text(), texts[3]); assert.equal(rt.hist.length, 3); T.stop();
});
test('a step that changed nothing is not a row, and the one of now is still marked', () => {
  const { T, rt } = three(); rt.before(); const { rows } = L.steps(rt); assert.deepEqual(rows.map((r) => r.to), [3, 2, 1]); assert.ok(rows[0].here); T.stop();
});
test('a long list comes in parts, no row twice, and the times do not pile up', () => {
  const T = new Tool('flat-2-rooms'), { rt } = T; for (let i = 0; i < 130; i++) { rt.before(); rt.plan.room[0].nameLabel = 'N' + i; } assert.equal(rt.hist.length, 100); assert.ok(rt.stepTimes.size <= 100);
  const seen = []; let from = Infinity, x; do { x = L.steps(rt, { from }); seen.push(...x.rows.map((r) => r.to)); from = x.left; } while (x.left > 0); assert.deepEqual(seen, Array.from({ length: 100 }, (_, i) => 100 - i)); assert.equal(x.start.whole, false); T.stop();
});
test('names are words and not tags, and the row of now is marked for a screen reader', () => {
  const { T, rt } = three(); rt.before(); rt.plan.room[0].nameLabel = '<img src=x>'; const s = L.steps(rt), h = L.html(s.rows, { time: () => '12.00', more: false, start: s.start }); assert.doesNotMatch(h, /<img/); assert.equal(h.match(/aria-current="step"/g).length, 1); assert.match(h, /12\.00/); T.stop();
});
