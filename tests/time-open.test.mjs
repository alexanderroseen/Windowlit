// Time travel asks for the history when somebody opens it, asks for each thing once, says when it goes wrong, and works out only what is new.
// TIME_MODULE: run the comparison against another build of the card
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { El } from './dashboard-page.mjs';
El.prototype.before ||= function (n) { this.parentNode.put(n, this.parentNode.childNodes.indexOf(this)); };
for (const [n, f] of [['firstElementChild', (l) => l[0]], ['lastElementChild', (l) => l.at(-1)]]) if (!(n in El.prototype)) Object.defineProperty(El.prototype, n, { get() { return f(this.childNodes.filter((x) => x.nodeType === 1)) || null; } });
const watchers = new Set(); globalThis.MutationObserver = class { constructor(f) { this.f = f; } observe() { watchers.add(this.f); } disconnect() { watchers.delete(this.f); } };
globalThis.requestAnimationFrame = (f) => { queueMicrotask(f); return 0; }; globalThis.cancelAnimationFrame = () => {};
const FN = '../custom_components/windowlit/www/windowlit/fn/', { default: time, stateRows, packRows } = await import(FN + 'time.js');
const MIN = 60e3, H = 60 * MIN, iso = (x) => new Date(x).toISOString(), tick = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); }, realNow = Date.now;
const open = []; afterEach(() => { Date.now = realNow; for (const t of open.splice(0)) t.stop(); });
const DC = { 'binary_sensor.door': 'door', 'binary_sensor.hall': 'motion', 'binary_sensor.leak': 'moisture', 'sensor.temp': 'temperature' };
const home = () => ({ 'light.a': ['off', 'on'], 'light.b': ['on', 'off'], 'binary_sensor.door': ['off', 'on'], 'binary_sensor.hall': ['off', 'on'], 'binary_sensor.leak': ['off', 'on'], 'lock.front': ['locked', 'unlocked'], 'cover.gate': ['closed', 'open'], 'vacuum.v': ['docked', 'cleaning'], 'person.kim': ['home', 'not_home'], 'weather.home': ['cloudy', 'rainy', 'sunny'], 'sensor.temp': ['20', '21'] });

/** A 3D card with only Time travel in it. answer(m): the recorder. */
function card(answer, { module = time, admin = true } = {}) {
  const asked = [], states = {}, now = Date.now();
  for (const [id, l] of Object.entries(home())) states[id] = { entity_id: id, state: l[0], attributes: { friendly_name: id.split('.')[1], ...(DC[id] ? { device_class: DC[id] } : {}), ...(id.startsWith('light.') ? { brightness: 100 } : {}) }, last_changed: iso(now - 30 * H), last_updated: iso(now - 30 * H) };
  const h = { user: { id: 'u', is_admin: admin }, language: 'en', locale: { language: 'en', time_format: '24' }, states, callWS: async (m) => { asked.push(m); return answer(m, asked.length); } };
  const root = document.createElement('div').attachShadow(), frame = document.createElement('div'); let row = null;
  const k = { _hass: h, _hassLive: h, _config: {}, _data: { roomGroups: [{ id: 'g1', nameLabel: 'Office', room: ['r1'], light: ['light.a', 'light.b'] }], surroundings: {}, entityList: {} }, _room: [], _cctvMode: true, dataset: {}, shadowRoot: root, _frame_el: frame, _fn: { activeOnes: new Map() }, isAdmin: () => admin, _entRoom: () => null, _readOut: async () => null, _error() {}, _message() {}, _apply() {}, _timeRedraw() {}, _name: (id) => id,
    _ovRow: () => { row = document.createElement('div'); root.append(row); return row; }, _ovTakeAway() { row.remove(); }, _ovFold: (r, n, inner) => { inner.hidden = true; return (o) => { if (o) inner.hidden = false; }; } };
  const t = Object.assign(Object.create(module), {}); t.start({ card: k }); clearInterval(t.tm); open.push(t);
  return { t, k, h, asked, row, live(over) { const s = { ...k._hassLive.states }; for (const [id, state] of Object.entries(over)) s[id] = { ...s[id], state, last_changed: iso(Date.now()), last_updated: iso(Date.now()) }; k._hass = k._hassLive = { ...k._hassLive, states: s }; t.follow(k._hassLive); },
    fold(shown) { t.rad.querySelector('.tidstyr').hidden = !shown; for (const f of watchers) f(); } };
}
/** What Home Assistant's recorder says: the state at the start and then the changes; with attributes also each new brightness. */
let seed = 5; const rnd = () => { let t = (seed += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function record(end, hours = 30, step = 1.5) {
  const full = {}; for (const [id, l] of Object.entries(home())) { const r = [{ s: l[0], t: end - hours * H, a: { brightness: 100 } }]; for (let t = end - hours * H; (t += Math.round(rnd() * step * H) + 1) < end - 1000;) { const s = l[Math.floor(rnd() * l.length)]; r.push({ s, t, lc: s === r.at(-1).s ? r.at(-1).lc ?? r.at(-1).t : t, a: { brightness: Math.round(rnd() * 255) } }); } full[id] = r; }
  return (m) => { const from = Date.parse(m.start_time), to = Date.parse(m.end_time), out = {};
    for (const id of m.entity_ids) { const l = full[id]; if (!l) continue; const b = l.filter((x) => x.t <= from).at(-1); let r = [...(b ? [{ ...b, t: from, lc: undefined }] : []), ...l.filter((x) => x.t > from && x.t <= to)]; if (m.no_attributes) r = r.filter((x, i) => !i || x.s !== r[i - 1].s); out[id] = r.map((x) => ({ s: x.s, lu: x.t / 1000, ...(x.lc && x.lc !== x.t && !m.no_attributes ? { lc: x.lc / 1000 } : {}), ...(m.no_attributes ? {} : { a: x.a }) })); }
    return out; };
}
const said = (t) => t.events.map((e) => [Math.round(e.t), e.end == null ? e.end : Math.round(e.end), e.saver, e.text, e.ent, e.room, e.endText].join('|')).sort();

test('closed: the row is there and says now, and nothing is asked for or worked out', async () => {
  const c = card(record(Date.now())); await tick(); assert.match(c.row.querySelector('.tidst').textContent, /Time travel.*now/); const did = []; for (const n of ['tallyEvents', 'drawSaver', 'drawList', 'mow']) c.t[n] = () => did.push(n);
  for (let i = 0; i < 5; i++) { c.live({ 'light.a': i % 2 ? 'on' : 'off' }); c.t.minut(); } c.t.retrieve(); await tick(); assert.deepEqual([c.asked.length, did.length], [0, 0]);
});
test('opened: it says that it is loading, asks for each thing once, and a second opening asks for nothing', async () => {
  let go; const gate = new Promise((r) => (go = r)), rec = record(Date.now()), c = card(async (m) => { await gate; return rec(m); }); c.fold(true); await tick();
  assert.match(c.row.querySelector('.tidlista summary').textContent, /loading/); assert.match(c.row.querySelector('.tidlista ul').textContent, /Loading/); assert.match(c.row.querySelector('.ovstatus').textContent, /Fetching history/); assert.equal(c.row.querySelector('.tidspar').getAttribute('aria-busy'), 'true');
  const all = c.asked.flatMap((m) => m.entity_ids); assert.equal(new Set(all).size, all.length); assert.equal(all.length, Object.keys(home()).length); for (const m of c.asked) assert.equal(m.entity_ids.some((e) => /^(light|weather)\./.test(e)), !m.no_attributes);
  const n = c.asked.length; go(); await tick(); assert.ok(c.t.events.length > 10); assert.match(c.row.querySelector('.tidlista summary').textContent, /Events \(\d+\)/); assert.equal(c.row.querySelector('.tidspar').getAttribute('aria-busy'), null); assert.ok(c.row.querySelectorAll('.tidspar rect').length > 10);
  c.fold(false); c.fold(true); c.t.chooseMode('24h'); await tick(); assert.equal(c.asked.length, n);
});
test('a time chosen before the history is there: it is fetched, and then the house stands at that time', async () => {
  const c = card(record(Date.now())); c.t.assign(Date.now() - 5 * H); assert.equal(c.k._timeT, null); await tick(); assert.ok(c.asked.length); assert.equal(c.k._timeT, c.t.t); const past = c.k._timeFilter(c.k._hassLive).states['light.a']; assert.equal(typeof past.attributes.brightness, 'number');
});
test('it cannot be fetched: that is said in the row, and Try again or a new opening asks again', async () => {
  const warn = console.warn; console.warn = () => {}; try {
    let down = true; const rec = record(Date.now()), c = card(async (m) => { if (down) throw new Error('Connection lost'); return rec(m); }); c.fold(true); await tick();
    const again = c.row.querySelector('[data-act=again]'); assert.match(c.row.querySelector('.tidst').textContent, /Could not fetch the history/); assert.match(c.row.querySelector('.tidlista ul').textContent, /Could not fetch the history/); assert.match(c.row.querySelector('.ovstatus').textContent, /Could not fetch the history/); assert.equal(again.hidden, false); assert.doesNotMatch(c.row.querySelector('.tidlista summary').textContent, /\d|loading/);
    const n = c.asked.length; for (let i = 0; i < 3; i++) c.t.minut(); await tick(); assert.equal(c.asked.length, n, 'not by itself every minute'); down = false; again.click(); await tick(); assert.ok(c.t.events.length > 10); assert.equal(again.hidden, true); assert.doesNotMatch(c.row.querySelector('.tidst').textContent, /Could not/);
    down = true; c.t.chooseMode('7d'); await tick(); assert.ok(c.t.errorText); down = false; c.fold(false); c.fold(true); await tick(); assert.equal(c.t.errorText, ''); assert.ok(c.t.events.length > 10);
  } finally { console.warn = warn; }
});
test('only the lamps with their colours fail: they are asked for without, and are still in the list', async () => {
  const rec = record(Date.now()), c = card(async (m) => { if (!m.no_attributes) throw new Error('too much'); return rec(m); }); c.fold(true); await tick(); assert.equal(c.t.errorText, ''); assert.ok(c.t.events.some((e) => e.saver === 'light')); assert.equal(c.t.attr.size, 0);
});
test('broken off in the middle: another period, a closed row and a stopped card; a late answer never takes over', async () => {
  const gates = [], rec = record(Date.now(), 200), c = card((m) => new Promise((ok, no) => gates.push({ m, ok: () => ok(rec(m)), no }))); c.fold(true); await tick(); const first = gates.splice(0); c.t.chooseMode('7d'); await tick(); const second = gates.splice(0);
  for (const g of second) g.ok(); await tick(); const have = said(c.t); assert.ok(have.length); for (const g of first) g.ok(); await tick(); assert.deepEqual(said(c.t), have); assert.equal(c.t.modeKey, '7d');
  c.t.chooseMode('24h'); await tick(); c.fold(false); for (const g of gates.splice(0)) g.ok(); await tick(); assert.ok(c.t.hist.size, 'closed while it came: it is there the next time'); assert.equal(c.t.loading, null);
  const d = card(() => new Promise((ok, no) => gates.push({ ok: () => ok({}), no }))); d.fold(true); await tick(); d.t.stop(); open.splice(open.indexOf(d.t), 1); let bad = 0; const warn = console.warn; console.warn = () => bad++; for (const g of gates.splice(0)) g.no(new Error('Connection lost')); await tick(); console.warn = warn; assert.equal(bad, 0);
});
test('closed for half an hour: the memory is given back, and the next opening asks again', async () => {
  const c = card(record(Date.now())); c.fold(true); await tick(); const n = c.asked.length; c.fold(false); for (let i = 0; i < 29; i++) c.t.minut(); assert.ok(c.t.hist); c.t.minut(); assert.equal(c.t.hist, null); assert.equal(c.t.events.length, 0); c.fold(true); await tick(); assert.equal(c.asked.length, 2 * n); assert.ok(c.t.events.length > 10);
});
test('three hours open, minute by minute: the list and the tracks are those that everything worked out anew gives', async () => {
  const t0 = realNow(); let now = t0; Date.now = () => now; const c = card(record(t0, 30, .6)); c.fold(true); await tick(); const L = home();
  for (let i = 0; i < 180; i++) {
    for (let j = 0; j < 3; j++) { now += 20e3; if (rnd() < .3) { const id = Object.keys(L)[Math.floor(rnd() * 11)]; const s = L[id][Math.floor(rnd() * L[id].length)]; if (s !== c.k._hassLive.states[id].state) c.live({ [id]: s }); } }
    if (i === 90) { const s = { ...c.k._hassLive.states }; s['binary_sensor.door'] = { ...s['binary_sensor.door'], attributes: { ...s['binary_sensor.door'].attributes, friendly_name: 'Back door' } }; c.k._hass = c.k._hassLive = { ...c.k._hassLive, states: s }; c.t.modified = true; }
    c.t.modified = true; c.t.minut(); const have = said(c.t), html = c.t.drawn.map((x) => x.s.id + x.html).join('\n');
    c.t.made = null; c.t.tallyEvents(); assert.deepEqual(have, said(c.t), `minute ${i}`); c.t.drawn = null; c.t.drawSaver(); assert.equal(html, c.t.drawn.map((x) => x.s.id + x.html).join('\n'), `tracks, minute ${i}`);
  }
  assert.ok(c.t.events.some((e) => /Back door/.test(e.text)));
});
test('a track where nothing is new is left as it is: only its window moves', async () => {
  const t0 = realNow(); let now = t0; Date.now = () => now; const c = card(record(t0 - 10 * MIN)); c.fold(true); await tick(); const svg = c.row.querySelectorAll('.tidspar svg'), box = svg.map((s) => s.getAttribute('viewBox')), rect = svg.map((s) => s.childNodes[0]);
  now += MIN; c.t.minut(); const after = c.row.querySelectorAll('.tidspar svg'); assert.ok(after.length > 3); assert.equal(after[0], svg[0]); assert.ok(after.filter((s, i) => s.childNodes[0] === rect[i]).length >= after.length - 2); assert.notEqual(after[0].getAttribute('viewBox'), box[0]);
});
test('rows with attributes are put together to the same states as without; the packing is the old one', () => {
  assert.deepEqual(stateRows([{ s: 'on', lu: 1 }, { s: 'on', lu: 2 }, { s: 'off', lu: 3 }, { s: 'on', lu: 4 }, { s: 'on', lu: 5 }]).map((x) => x.lu), [1, 3, 4]); assert.deepEqual(packRows([[0, 10], [5, 6], [6, 8], [10, 12]]), { row: [0, 1, 1, 0], rows: 2 });
});
test('the same history gives the same events as before', { skip: !process.env.TIME_MODULE }, async () => {
  const { default: old } = await import(process.env.TIME_MODULE), t0 = realNow(); Date.now = () => t0;
  for (let i = 0; i < 60; i++) for (const mode of ['24h', '7d', 'day']) {
    const rec = record(t0, 200, .3 + rnd() * 6), a = card(rec), b = card(rec, { module: old }); for (const x of [a, b]) { x.t.modeKey = mode; if (mode === 'day') x.t.el.day.value = x.t.dateValue(new Date(t0 - 36 * H)); x.t.interval(); } a.fold(true); if (mode !== '24h') b.t.retrieve(); await tick(20);
    assert.ok(a.t.events.length); assert.deepEqual(said(a.t), said(b.t)); for (const h of [1, 7, 30]) { const at = a.t.to - h * H; if (at < a.t.from) continue; const p = (x) => JSON.parse(JSON.stringify(x.t.over(x.k._hassLive, at))); assert.deepEqual(p(a), p(b)); }
    const cells = (x) => x.t.el.ul.textContent; assert.equal(cells(a), cells(b)); a.t.stop(); b.t.stop(); open.length = 0;
  }
});
test('a sensor of the class "moving" is in the history as motion', async () => {
  const count = async (dc) => { const was = DC['binary_sensor.hall']; DC['binary_sensor.hall'] = dc; try { const on = [{ s: 'off', t: Date.now() - 9 * H }, { s: 'on', t: Date.now() - 5 * H }, { s: 'off', t: Date.now() - 4 * H }]; const c = card((m) => Object.fromEntries(m.entity_ids.filter((e) => e === 'binary_sensor.hall').map((e) => [e, on.map((x) => ({ s: x.s, lu: x.t / 1000 }))]))); c.fold(true); await tick(); return c.t.events.filter((e) => e.saver === 'motion').length; } finally { DC['binary_sensor.hall'] = was; } };
  assert.deepEqual([await count('motion'), await count('moving'), await count('vibration')], [1, 1, 0]);
});
