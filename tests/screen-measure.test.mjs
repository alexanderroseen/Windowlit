import test from 'node:test';
import assert from 'node:assert/strict';

// How well a screen manages: what is counted, that a page loaded again goes on with the same numbers, and that nothing but numbers is saved.
const store = new Map();
globalThis.window ??= globalThis; globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.screen = { width: 1080, height: 810 }; globalThis.matchMedia = () => ({ matches: true }); globalThis.location ??= new URL('http://localhost/');
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { Meter, add, fewest, isOn, join, halt, RUN, RESULT, DAY_MS } = await import(W + 'screen-measure.js');
const { rowsOf, listHtml } = await import(W + 'screen-measure-list.js');
const { measureGuard } = await import(W + 'version.js');
const tick = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const card = (o = {}) => ({ _q: 'medium', _renderer: { info: { memory: { geometries: 700, textures: 40 } } }, ...o });

/** Home Assistant with one place to save in, and versions like Windowlit's. */
function home(v = {}) {
  const heard = {}, s = { type: 'ha', saved: v, writes: 0, fail: false,
    readOut: async (k) => structuredClone(v[k] ?? null), readVersion: async (k) => ({ value: structuredClone(v[k] ?? null), version: JSON.stringify(v[k] ?? null) }),
    writeTo: async (k, x, ver) => { if (s.fail) throw new Error('no contact'); if (ver && ver !== JSON.stringify(v[k] ?? null)) throw Object.assign(new Error('x'), { code: 'conflict' }); s.writes++; v[k] = structuredClone(x); heard[k]?.forEach((f) => f(v[k])); },
    follow(k, cb) { (heard[k] ||= new Set()).add(cb); cb(v[k] ?? null); return () => heard[k].delete(cb); }, count: (k) => heard[k]?.size || 0 };
  return s;
}

test('turning, the screensaver and the house on its own are counted apart, and a rest is not a slow picture', () => {
  let now = 0; const m = new Meter(() => now + 4), k = card({ _touch: true });
  for (let i = 0; i <= 50; i++) { now = i * 40; m.frame(k, now, i > 0); }
  k._touch = false; now += 40; m.frame(k, now, true); now += 700; m.frame(k, now, false); now += 40; m.frame(k, now, true);
  k._rest = { idling: true }; for (let i = 0; i <= 10; i++) { now += 100; m.frame(k, now, false); } now += 60e3; m.frame(k, now, false);
  const { parts } = m.take(); assert.deepEqual(parts['turn.medium'], { n: 50, ms: 2000, cpu: 200 }); assert.equal(parts['house.medium'].n, 1, 'a lamp that is lit after a pause is one picture, not a slow one');
  assert.deepEqual([parts['saver.medium'].n, parts['saver.medium'].ms], [10, 1000]); assert.deepEqual(m.take().parts, {}, 'counted once');
});
test('a timer that comes late is a busy page; a screen that has slept is not', () => {
  let now = 0; const m = new Meter(() => now); for (const step of [0, 500, 500, 1700, 500, 3600e3, 500]) { now += step; m.beat(); }
  assert.deepEqual(m.take().busy, { ms: 3700, late: 1200, worst: 1200 });
  globalThis.document = { hidden: true }; now += 900; m.beat(); globalThis.document = { hidden: false }; now += 900; m.beat(); delete globalThis.document; assert.equal(m.take().busy.ms, 0);
});
test('a page that is loaded again goes on, a new measurement starts from nothing, and what could not be saved is not lost', () => {
  const d = (n, worst) => ({ parts: { 'turn.low': { n, ms: n * 50, cpu: n } }, starts: [{ ms: 5000, q: 'low' }], lost: 1, busy: { ms: 1000, late: 100, worst }, mem: { geo: n, tex: 1 } });
  let r = add(null, 7, d(10, 300), { at: 1 }); r = add(r, 7, d(20, 200), { at: 2 });
  assert.deepEqual([r.parts['turn.low'].n, r.starts.length, r.lost, r.busy, r.mem, r.at], [30, 2, 2, { ms: 2000, late: 200, worst: 300 }, { first: { geo: 10, tex: 1 }, last: { geo: 20, tex: 1 } }, 2]);
  assert.equal(add(r, 8, d(5, 1), {}).parts['turn.low'].n, 5);
  const m = new Meter(() => 0); m.lostGraphics(); m.giveBack(d(10, 300)); const b = m.take(); assert.deepEqual([b.lost, b.parts['turn.low'].n, b.busy.worst], [2, 10, 300]);
  assert.equal(Object.keys(fewest(Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['s' + i, { at: i }])))).length, 20); assert.ok(fewest({ a: { at: 1 }, b: null }).a);
});
test('a screen joins when an administrator starts it, saves its own row beside the others, and stops', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1e12 });
  const s = home({ [RESULT]: { other: { run: 1, at: 5 } } }), k = card({ _source: async () => s, _readyMs: 7200 }); let fetched = 0;
  const of = await measureGuard(k, () => { fetched++; return import(W + 'screen-measure.js'); }); await tick(); assert.equal(fetched, 0, 'nothing is fetched in a home that is not measured'); assert.equal(k._meter, undefined);
  await s.writeTo(RUN, { t: 1e12, until: 1e12 + DAY_MS }); await tick(); assert.ok(k._meter);
  for (let i = 0; i < 60; i++) k._meter.frame({ ...k }, i, false);
  s.fail = true; t.mock.method(console, 'warn', () => {}); t.mock.timers.tick(60e3); await tick(); assert.equal(Object.keys(s.saved[RESULT]).length, 1);
  s.fail = false; t.mock.timers.tick(15 * 60e3); await tick(); const [id] = Object.keys(s.saved[RESULT]).filter((x) => x !== 'other'), r = s.saved[RESULT][id];
  assert.deepEqual(r.starts, [{ ms: 7200, q: 'medium' }], 'also what could not be saved the first time'); assert.deepEqual(r.px, [1080, 810, 1]); assert.ok(s.saved[RESULT].other);
  assert.deepEqual(Object.keys(r).sort(), ['at', 'busy', 'lost', 'mem', 'parts', 'px', 'run', 'starts', 'v'], 'numbers and nothing else');
  const n = s.writes; await s.writeTo(RUN, { t: 1e12, until: 0 }); await tick(); assert.equal(k._meter, null); assert.equal(s.writes, n + 2, 'what was left is saved'); t.mock.timers.tick(3600e3); await tick(); assert.equal(s.writes, n + 2);
  of(); assert.equal(s.count(RUN), 0);
});
test('it ends by itself after a day, also without a card on the page', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 2e12 }); const run = { t: 2e12, until: 2e12 + DAY_MS }, s = home({ [RUN]: run }), k = card(), leave = join(k, run, s); leave(); assert.equal(k._meter, null);
  for (let i = 0; i < 97; i++) { t.mock.timers.tick(15 * 60e3); await tick(3); } const n = s.writes; assert.ok(n > 90); t.mock.timers.tick(5 * 3600e3); await tick(); assert.equal(s.writes, n); await halt(); assert.equal(s.writes, n);
  assert.equal(isOn(run, 2e12 + DAY_MS), false); assert.equal(isOn({ t: 1, until: 9e15 }, 2), false, 'never for ever'); assert.equal(isOn(null), false);
});
test('the answer is in words, and a name cannot bring markup', () => {
  const r = (n) => ({ at: 3, px: [1080, 810, 2], parts: { 'turn.medium': { n, ms: 2000, cpu: 9 }, 'saver.medium': { n: 100, ms: 10000, cpu: 9 } }, starts: [{ ms: 9000 }, { ms: 7000 }, { ms: 8000 }], lost: 0, busy: { ms: 1000, late: 80, worst: 1240 } });
  assert.deepEqual(rowsOf(r(80), () => 'Medium'), ['Turning the house is smooth: 40 frames/s in Medium.', 'The screensaver draws 10 frames/s in Medium.', 'The house opens in 8.0 s.', 'Busy 8 % of the time. The longest stop was 1.2 s.']);
  assert.match(rowsOf(r(40))[0], /a little jerky: 20/); assert.match(rowsOf({ ...r(80), parts: { 'turn.low': { n: 50, ms: 5000 } } })[0], /slow: 10/); assert.match(rowsOf(r(12))[0], /Nobody has turned/);
  const h = listHtml({ a: r(80), b: r(80), bad: null }, { a: '<b>x' }, () => 'now'); assert.ok(!h.includes('<b>x')); assert.match(h, /Screen without a name, 1080 × 810/); assert.match(listHtml({}, {}), /No screen has answered/);
});

test('a start tells when the home was read, when it stood built and when everything was there', () => {
  const m = new Meter(() => 0); m.opened(card({ _houseMs: 812.4, _builtMs: 2204.6, _readyMs: 7011.2 })); m.opened(card({ _readyMs: 900 }));
  assert.deepEqual(m.take().starts, [{ ms: 7011, q: 'medium', house: 812, built: 2205 }, { ms: 900, q: 'medium' }]);
});

test('the flakes of the screensaver are counted by the thread that draws them, and a sleeping page is not', () => {
  const m = new Meter(() => 0); m.flakes('apart', { n: 30, ms: 1000, late: 0 }); m.flakes('apart', { n: 10, ms: 1000, late: 400 }); m.flakes('apart', { n: 1, ms: 9e5, late: 9e5 }); m.flakes('page', { n: 0, ms: 1000, late: 0 });
  assert.deepEqual(m.take().parts, { 'flakes.apart': { n: 40, ms: 2000, cpu: 400 } });
});
