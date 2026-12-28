// Patterns in the 3D card: two weeks of history are asked for when somebody opens the row, not each time the card is shown. What it finds is what it always found.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { El } from './dashboard-page.mjs';

El.prototype.getClientRects ||= function () { return [1]; };
const watchers = new Set(); globalThis.MutationObserver = class { constructor(f) { this.f = f; } observe() { watchers.add(this.f); } disconnect() { watchers.delete(this.f); } };
const { default: patterns, suggestion, text } = await import('../custom_components/windowlit/www/windowlit/fn/patterns.js');
const MIN = 60e3, DAY = 1440 * MIN, TZ = 'Europe/Stockholm', tick = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); }, realNow = Date.now, realWarn = console.warn, START = Date.UTC(2026, 0, 19, 11);
const open = []; let now = START; afterEach(() => { Date.now = realNow; console.warn = realWarn; for (const p of open.splice(0)) p.stop(); assert.equal(watchers.size, 0, 'nothing listens after stop'); });
/** Three weeks in a home where the hall is lit at 06:40, the porch at 17:05 and the office at any time. */
const full = {}; for (const [id, at, jump] of [['light.hall', 340, 3], ['light.porch', 965, 5], ['light.office', 200, 777]]) { full[id] = [{ s: 'off', lu: (START - 22 * DAY) / 1000 }]; for (let i = 21; i > -3; i--) { const t = Date.UTC(2026, 0, 19) - i * DAY + (at + (i * jump) % (jump > 99 ? 900 : 9)) * MIN; full[id].push({ s: 'on', lu: t / 1000 }, { s: 'off', lu: (t + (40 + (i * 53) % 170) * MIN) / 1000 }); } }
const recorder = (m) => { const a = Date.parse(m.start_time) / 1000, b = Date.parse(m.end_time) / 1000; return Object.fromEntries(m.entity_ids.map((id) => { const l = full[id], was = l.filter((x) => x.lu <= a).at(-1); return [id, [...(was ? [{ s: was.s, lu: a }] : []), ...l.filter((x) => x.lu > a && x.lu <= b)]]; })); };
function card(answer = recorder, { live = true } = {}) {
  now = START; Date.now = () => now; const asked = [], all = [], states = Object.fromEntries(Object.keys(full).map((id) => [id, { entity_id: id, state: 'off', attributes: { friendly_name: id.split('.')[1] } }]));
  const h = { language: 'en', locale: { language: 'en', time_format: '24' }, config: { time_zone: TZ, version: '2026.1' }, states, callWS: async (m) => { all.push(m); if (m.type === 'search/related') return {}; asked.push(m); return answer(m, asked.length); } };
  const root = document.createElement('div').attachShadow(); let row = null, list = null;
  const k = { _hass: live ? h : null, shadowRoot: root, _ovRow: () => { row = document.createElement('div'); root.append(row); return row; }, _ovTakeAway() { row.remove(); }, _ovFold: (r, n, inner) => { list = inner; inner.hidden = true; return (o) => { if (o) inner.hidden = false; }; } };
  const p = Object.assign(Object.create(patterns), {}); p.start({ card: k }); open.push(p);
  return { p, k, h, asked, all, row, said: () => row.querySelector('.ovt').textContent, again: () => row.querySelector('[data-act=seek]'), found: () => p.itemList.map((f) => [f.keyName, text(f), f.n, f.of]), fold(shown) { list.hidden = !shown; for (const f of [...watchers]) f(); }, busy: () => list.getAttribute('aria-busy') };
}
const wanted = (h, at) => suggestion(recorder({ start_time: new Date(new Date(at - 14 * DAY).setHours(0, 0, 0, 0)).toISOString(), end_time: new Date(at).toISOString(), entity_ids: Object.keys(full) }), h.states, at, TZ).map((f) => [f.keyName, text(f), f.n, f.of]);

test('closed: nothing is asked for, and the row says what it does, not that there are no habits', async () => {
  const c = card(); await tick(); now += 3 * DAY; await tick(); assert.equal(c.all.length, 0); assert.match(c.said(), /looks for habits in the last two weeks when you open/); assert.doesNotMatch(c.said(), /no clear habits/); assert.equal(c.again().hidden, true);
});
test('opened: it says that it is looking, asks once, and finds what the same history always gave', async () => {
  let go; const gate = new Promise((r) => (go = r)), c = card(async (m) => { await gate; return recorder(m); }); c.fold(true); await tick();
  assert.match(c.said(), /Looking for habits/); assert.equal(c.busy(), 'true'); assert.equal(c.again().disabled, true); c.fold(false); c.fold(true); assert.equal(c.asked.length, 1, 'one question while it is on its way');
  go(); await tick(); const want = wanted(c.h, START); assert.ok(want.length >= 2); assert.deepEqual(c.found(), want); assert.match(c.said(), /habits that could become automations/); assert.equal(c.busy(), null); assert.equal(c.again().hidden, false); assert.equal(c.again().disabled, false);
  assert.deepEqual(c.asked[0].entity_ids, Object.keys(full)); assert.ok(START - Date.parse(c.asked[0].start_time) >= 14 * DAY);
  c.fold(false); assert.match(c.said(), /habits that could/, 'the answer stays in the closed row'); c.fold(true); await tick(); assert.equal(c.asked.length, 1);
});
test('a new day: the next opening searches again, an open or a closed row does not by itself', async () => {
  const c = card(); c.fold(true); await tick(); now += DAY; await tick(); assert.equal(c.asked.length, 1); c.fold(false); await tick(); assert.equal(c.asked.length, 1);
  c.fold(true); await tick(); assert.equal(c.asked.length, 2); assert.deepEqual(c.found(), wanted(c.h, START + DAY)); c.fold(false); c.fold(true); await tick(); assert.equal(c.asked.length, 2);
});
test('it cannot be fetched: that is said, and both the button and a new opening ask again', async () => {
  console.warn = () => {}; let down = true; const c = card((m) => { if (down) throw new Error('Connection lost'); return recorder(m); }); c.fold(true); await tick();
  assert.match(c.said(), /Could not fetch the history/); assert.doesNotMatch(c.said(), /no clear habits/); assert.equal(c.again().disabled, false); assert.equal(c.busy(), null); assert.equal(c.asked.length, 1);
  c.again().click(); await tick(); assert.equal(c.asked.length, 2); assert.match(c.said(), /Could not fetch the history/);
  c.fold(false); assert.match(c.said(), /Could not fetch the history/); down = false; c.fold(true); await tick(); assert.equal(c.asked.length, 3); assert.deepEqual(c.found(), wanted(c.h, START));
  down = true; c.again().click(); await tick(); assert.match(c.said(), /Could not fetch the history/); down = false; c.again().click(); await tick(); assert.deepEqual(c.found(), wanted(c.h, START));
});
test('the card is closed in the middle: the late answer changes nothing, and no more is asked', async () => {
  let go; const gate = new Promise((r) => (go = r)), c = card(async (m) => { await gate; return recorder(m); }); c.fold(true); await tick(); const before = c.said(); c.p.stop(); go(); await tick(); c.fold(false); c.fold(true); await tick();
  assert.equal(c.all.length, 1, 'not which automations there are either'); assert.deepEqual(c.p.itemList, []); assert.equal(c.said(), before); assert.equal(watchers.size, 0);
});
test('no connection yet: it waits as long as the row is open, and a closed row asks for nothing when the connection comes', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const c = card(recorder, { live: false }); c.fold(true); assert.match(c.said(), /Looking for habits/); t.mock.timers.tick(1000); c.fold(false); assert.match(c.said(), /looks for habits/); c.k._hass = c.h; t.mock.timers.tick(5000); await tick(); assert.equal(c.asked.length, 0);
  c.k._hass = null; c.fold(true); c.k._hass = c.h; t.mock.timers.tick(1000); await tick(); assert.equal(c.asked.length, 1); assert.deepEqual(c.found(), wanted(c.h, START));
});
test('many habits: the five surest first, the others with one button that hands the focus on, and never a button for a single one', async () => {
  const c = card(); c.fold(true); await tick(); const one = c.p.itemList[0], many = (n) => { c.p.itemList = Array.from({ length: n }, (_, i) => ({ ...one, keyName: 'h' + i })); c.p.showAll = false; c.p.draw(); }, shown = () => c.row.querySelectorAll('[data-act=show]').length, more = () => c.row.querySelector('[data-act=more]');
  many(6); assert.equal(shown(), 6); assert.equal(more(), null);
  many(9); assert.equal(shown(), 5); assert.match(more().textContent, /Show 4 more/); assert.match(c.said(), /9 habits/, 'the row says how many there are');
  await c.p.click({ target: more(), stopPropagation() {} }); assert.equal(shown(), 9); assert.equal(more(), null); assert.equal(c.k.shadowRoot.activeElement?.dataset?.n, 'h5');
});
