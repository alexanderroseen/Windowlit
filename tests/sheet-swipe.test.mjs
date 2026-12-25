import test from 'node:test';
import assert from 'node:assert/strict';
import { closes, mayPull, swipeAway } from '../custom_components/windowlit/www/windowlit/fn/sheet-swipe.js';

/* A sheet is pulled away with a finger, and a list in it can still be scrolled. */
const look = () => ({ v: {}, setProperty(n, x) { this.v[n] = x; }, removeProperty(n) { delete this.v[n]; } });
const el = (kind = '', scrollTop = 0) => ({ scrollTop, offsetHeight: 400, style: look(), matches: (q) => q.split(',').some((s) => s === kind) });
const HEAD = '.topp,.top', sheet = el('.panel');

test('long or quick enough closes, a small slip does not', () => {
  assert.ok(closes(110, 900, 400)); assert.ok(closes(45, 60, 400), 'quick'); assert.ok(closes(60, 900, 150), 'a low sheet needs less'); assert.ok(!closes(60, 900, 400)); assert.ok(!closes(30, 10, 400));
});

test('a scrolled list keeps the finger, its title row does not, and a slider always does', () => {
  assert.ok(mayPull([el('li'), el('.rs-in', 0), sheet], sheet, HEAD)); assert.ok(!mayPull([el('li'), el('.rs-in', 40), sheet], sheet, HEAD));
  assert.ok(mayPull([el('.topp'), el('.rs-in', 40), sheet], sheet, HEAD)); assert.ok(!mayPull([el('input'), sheet], sheet, HEAD)); assert.ok(!mayPull([el('li')], sheet, HEAD), 'outside');
});

const after = (ms) => new Promise((r) => setTimeout(r, ms));
const hand = (path = [sheet]) => {
  const on = {}, said = []; let kept = 0; sheet.style = look();
  const stop = swipeAway({ addEventListener: (n, f) => { on[n] = f; }, removeEventListener: (n) => { delete on[n]; } }, { box: (p) => p.find((n) => n === sheet) || null, shut: () => said.push('shut'), busy: (v) => said.push(v) });
  const at = (n, x, y, t, more = {}) => on[n]({ touches: n === 'touchend' ? [] : [{ clientX: x, clientY: y }], timeStamp: t, cancelable: true, composedPath: () => path, preventDefault: () => { kept++; }, ...more });
  return { at, said, on, stop, kept: () => kept };
};

test('a part with its own pull is left alone, and a page that is scrolled is scrolled back first', () => {
  const page = el('body', 0); assert.ok(mayPull([el('li'), sheet, page], sheet, HEAD, '', true)); page.scrollTop = 80; assert.ok(!mayPull([el('li'), sheet, page], sheet, HEAD, '', true)); assert.ok(mayPull([el('li'), sheet, page], sheet, HEAD), 'a sheet over the page does not care');
  assert.ok(!mayPull([el('.grip'), sheet], sheet, HEAD, '.grip'));
});

test('down closes, and the sheet follows the finger on the way', async () => {
  const h = hand(); h.at('touchstart', 50, 100, 0); h.at('touchmove', 52, 160, 100); assert.equal(sheet.style.transform, 'translateY(60px)'); assert.equal(sheet.style.v['--veil'], '0.85'); h.at('touchmove', 52, 260, 400); h.at('touchend', 0, 0, 410);
  assert.equal(sheet.style.transform, 'translateY(440px)', 'out of the screen'); await after(200); assert.deepEqual(h.said, [true, false, 'shut']); assert.equal(sheet.style.transform, ''); assert.deepEqual(sheet.style.v, {}); assert.equal(h.kept(), 2);
});

test('a short pull goes back, and up, sideways or a scroll that has begun is left to the page', () => {
  let h = hand(); h.at('touchstart', 50, 100, 0); h.at('touchmove', 50, 130, 600); h.at('touchend', 0, 0, 610); assert.deepEqual(h.said, [true, false]);
  for (const [x, y, more] of [[50, 40], [200, 130], [50, 200, { cancelable: false }]]) { h = hand(); h.at('touchstart', 50, 100, 0); h.at('touchmove', x, y, 50, more); h.at('touchmove', 50, 400, 100); h.at('touchend', 0, 0, 110); assert.deepEqual(h.said, []); assert.equal(h.kept(), 0); }
});

test('a second finger or a cancelled touch never closes, and it can be taken away', () => {
  let h = hand(); h.at('touchstart', 50, 100, 0); h.at('touchmove', 50, 300, 50); h.on.touchstart({ touches: [1, 2] }); h.at('touchend', 0, 0, 60); assert.deepEqual(h.said, [true, false]);
  h = hand(); h.at('touchstart', 50, 100, 0); h.at('touchmove', 50, 300, 50); h.on.touchcancel({}); assert.deepEqual(h.said, [true, false]); h.stop(); assert.deepEqual(Object.keys(h.on), []);
});
