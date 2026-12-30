// "While you were away": the rules, the history that is asked for once, the line on Home and the list in Control. One promise above all:
// it never says that nothing has happened when the history does not cover the whole time.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { page, home as house, later, ticks, clean, body, base as things, El } from './dashboard-page.mjs';
const FN = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), get = (f) => import(FN.href + f);
const M = await get('away.js'), { AwaySection } = await get('away-section.js');

const H = 3600e3, MIN = 60e3, N = Date.now() - 6 * MIN, F = N - 9 * H, iso = (x) => new Date(x).toISOString(), at = (h) => F + h * H;   // away for nine hours, home six minutes ago
const DOORS = [{ id: 'lock.front', kind: 'lock' }, { id: 'binary_sensor.door', kind: 'door' }, { id: 'binary_sensor.win', kind: 'window' }];
const base = { 'lock.front': [['locked', -1]], 'binary_sensor.door': [['off', -1]], 'binary_sensor.win': [['off', -1]], 'binary_sensor.leak': [['off', -1]], 'light.a': [['off', -1]], 'vacuum.v': [['docked', -1]],
  'person.me': [['home', -1], ['not_home', 0], ['home', 9]], 'person.kim': [['home', -1], ['not_home', 0.1], ['home', 8]] };
// each list begins one hour before the period, and the live state began when Home Assistant did, in the middle of the period: only the history knows more
const restarted = iso(at(1)), report = (hist = {}, live = {}, o = {}) => {
  const L = new Map(), S = {};
  for (const [id, l] of Object.entries({ ...base, ...hist })) { if (l) { L.set(id, l.map(([s, h]) => ({ s, t: at(h) }))); const e = l.at(-1); S[id] = { state: e[0], last_changed: e[1] < 0 ? restarted : iso(at(e[1])), attributes: {} }; } else S[id] = { state: 'off', last_changed: restarted, attributes: {} }; }
  S['binary_sensor.leak'].attributes.device_class = 'moisture'; for (const [id, v] of Object.entries(live)) S[id] = { attributes: {}, ...S[id], ...v };
  const { watch = {}, hist: also, ...more } = o;
  return M.report({ hist: L, states: S, from: F, to: N, now: N, admin: true, me: 'person.me', persons: ['person.me', 'person.kim'], guests: false, conf: {}, entrance: 'lock.front', name: (x) => x,
    watch: { doors: DOORS, alarms: ['binary_sensor.leak'], lamps: [{ room: 'Office', ids: ['light.a'] }], robots: ['vacuum.v'], bells: [], parcels: [], ...watch }, ...more });
};
const keys = (r) => r.rows.map((x) => x.key), level = (r, e, cut) => M.headline(r, e, cut).level;
const HOME = { 'person.kim': [['home', -1]] }, OPENED = { 'binary_sensor.door': [['off', -1], ['on', 4], ['off', 4.1]] };

// ---------- the rules ----------
test('nothing happened: calm, and only an administrator sees who came home', () => {
  const r = report(); assert.deepEqual(keys(r), ['person.kim']); assert.equal(level(r), 'calm'); assert.equal(r.covered, 4);
  const g = report({}, {}, { admin: false }); assert.deepEqual(keys(g), []); assert.equal(level(g), 'calm');
});
test('the order: alarm, door, window, lamp, robot, machine; at most five rows, the rest is counted', () => {
  const r = report({ 'binary_sensor.leak': [['off', -1], ['on', 3], ['off', 3.2]], ...OPENED, 'binary_sensor.win': [['on', -1]], 'light.a': [['on', -1]], 'vacuum.v': [['docked', -1], ['cleaning', 2], ['docked', 3]] }, { 'sensor.washer': { state: 'finished', last_changed: iso(at(5)) } });
  assert.deepEqual(keys(r), ['binary_sensor.leak', 'binary_sensor.door', 'windows', 'lit', 'vacuum.v']); assert.equal(r.more, 2); assert.equal(r.need, 4); assert.equal(level(r), 'need');
});
test('several at home, a guest, or somebody coming: a door they used is everyday life', () => {
  const kim = report({ ...HOME, ...OPENED }); assert.deepEqual(keys(kim), []); assert.equal(kim.ordinary, 1); assert.equal(level(kim), 'calm');
  const coming = report({ 'binary_sensor.door': [['off', -1], ['on', 7.9], ['off', 8]] }); assert.deepEqual(keys(coming), ['person.kim']); assert.equal(coming.ordinary, 1);
  assert.equal(report(OPENED, {}, { guests: true }).need, 0); const none = report(OPENED, {}, { persons: [] }); assert.equal(none.need, 0); assert.equal(none.ordinary, 1);
});
test('several openings are one row with a number; without the rights there is no word about who was at home', () => {
  const l = { 'lock.front': [['locked', -1], ['unlocked', 2], ['locked', 2.1], ['unlocked', 4], ['locked', 4.1]] }, a = report(l).rows[0], g = report(l, {}, { admin: false }).rows[0];
  assert.equal(a.n, 2); assert.equal(a.t, at(4)); assert.equal(a.note, 'nobody was home'); assert.equal(g.note, '');
});
test('still open: since when it really began; opened by the one who came home: no row', () => {
  const r = report({ 'binary_sensor.door': [['on', -1]] }, { 'binary_sensor.door': { state: 'on', last_changed: iso(at(-30)) } }); assert.equal(r.rows[0].t, at(-30)); assert.equal(r.rows[0].word, 'Open now');
  assert.equal(report({ 'binary_sensor.door': [['off', -1], ['on', 8.95]] }).need, 0);
});
test('a group or a helper that says the same thing once more is no row of its own; what only it knows is', () => {
  const watch = { doors: [...DOORS, { id: 'binary_sensor.any', kind: 'door' }], alarms: ['binary_sensor.leak', 'binary_sensor.wet'], sums: new Set(['binary_sensor.any', 'binary_sensor.wet']) }, wet = { 'binary_sensor.wet': { attributes: { device_class: 'moisture' } } };
  const both = { ...OPENED, 'binary_sensor.any': [['off', -1], ['on', 4.001], ['off', 4.1]], 'binary_sensor.leak': [['off', -1], ['on', 3], ['off', 3.2]], 'binary_sensor.wet': [['off', -1], ['on', 3.001], ['off', 3.2]] };
  assert.deepEqual(keys(report(both, wet, { watch })).slice(0, 2), ['binary_sensor.leak', 'binary_sensor.door']); assert.equal(report(both, wet, { watch }).need, 2);
  const alone = { 'binary_sensor.any': [['off', -1], ['on', 4], ['off', 4.1]], 'binary_sensor.wet': [['off', -1], ['on', 3], ['off', 3.2]] };
  assert.deepEqual(keys(report(alone, wet, { watch })).slice(0, 2), ['binary_sensor.wet', 'binary_sensor.any']);
  const still = report({ 'binary_sensor.any': [['on', -1]], 'binary_sensor.door': [['on', -1]], 'binary_sensor.leak': [['off', -1], ['on', 3]], 'binary_sensor.wet': [['off', -1], ['on', 3]] }, wet, { watch }); assert.deepEqual(keys(still).slice(0, 2), ['binary_sensor.leak', 'binary_sensor.door']); assert.equal(still.need, 2);
  const h = { states: { 'binary_sensor.any': { state: 'off', attributes: { device_class: 'door' } }, 'binary_sensor.door': { state: 'off', attributes: { device_class: 'door' } } }, entities: { 'binary_sensor.any': { platform: 'template' }, 'binary_sensor.door': { platform: 'mqtt', device_id: 'd' } } };
  assert.deepEqual([...M.watch(h).sums], ['binary_sensor.any']);
});
test('a hole in the history is never calm', () => {
  assert.equal(level(null, true), 'unknown'); assert.equal(level(null), 'unknown');
  const all = { 'lock.front': null, 'binary_sensor.door': null, 'binary_sensor.win': null, 'binary_sensor.leak': null }; assert.equal(level(report(all)), 'unknown');
  const p = report({ 'lock.front': null }); assert.equal(level(p), 'partly'); assert.deepEqual(p.silent, ['lock.front']);
  assert.equal(level(report({ 'binary_sensor.door': [['off', 3]] })), 'partly', 'it begins later than the period');
  assert.equal(level(report({ 'binary_sensor.door': [['off', -1], ['unavailable', 2], ['off', 5]] })), 'partly', 'silent for three hours');
  assert.equal(level(report({ 'binary_sensor.door': [['off', -1], ['unavailable', 2], ['off', 2.1]] })), 'calm', 'a restart is neither a hole nor an opening');
  assert.equal(level(report(), false, true), 'partly', 'you left before the history begins');
});
test('the same state ever since before you left is known without a history', () => {
  const r = report({ 'lock.front': null }, { 'lock.front': { state: 'locked', last_changed: iso(at(-3)) } }); assert.equal(r.covered, 4); assert.equal(level(r), 'calm');
  assert.equal(level(report({ 'lock.front': null }, { 'lock.front': { state: 'unavailable', last_changed: iso(at(-3)) } })), 'partly');
});
test('a lamp: long in an empty house, or eight hours; not an evening with somebody at home', () => {
  assert.deepEqual(keys(report({ 'light.a': [['off', -1], ['on', 5]] })), ['lit', 'person.kim']);
  assert.equal(report({ ...HOME, 'light.a': [['off', -1], ['on', 5]] }).need, 0); assert.equal(report({ ...HOME, 'light.a': [['on', -1]] }).need, 1);
});

// ---------- visits and parcels ----------
const BELL = 'event.bell', ring = (hist, o = {}, live = {}) => report({ [BELL]: hist, ...(o.hist || {}) }, live, { ...o, watch: { bells: [{ id: BELL, mixed: !!o.mixed }], ...o.watch } });
test('a visit: missed when nobody was at home, one visit however often the bell is pressed, and not a word when somebody was there to open', () => {
  const pressed = (h) => [iso(at(h)), h], l = [['unknown', -1], pressed(3), pressed(3.01), pressed(5)], r = ring(l);
  assert.deepEqual(r.rows[0].text, ['{n} missed visits', { n: 2 }]); assert.equal(r.rows[0].visit, at(5)); assert.equal(r.need, 1); assert.equal(r.covered, 5);
  assert.deepEqual(ring([['unknown', -1], pressed(3)]).rows[0].text, ['Missed visit']); assert.equal(ring(l, { hist: HOME }).need, 0); assert.equal(ring(l, { guests: true }).need, 0);
  assert.equal(ring(l, { hist: HOME, visits: [at(5) + 4000] }).rows[0].n, 1, 'this screen saw that nobody answered');
  assert.deepEqual(ring([['unknown', -1], pressed(3)], { hist: { 'person.kim': null } }).rows[0].text, ['Somebody rang the bell'], 'nobody knows whether anyone was at home');
  assert.equal(ring([[iso(at(-2)), -1]]).need, 0, 'pressed before you left'); assert.equal(ring([['unknown', -1]]).covered, 5, 'never pressed is an answer');
});
test('a doorbell that is on and off; and one whose history does not say what it tells of is not called calm', () => {
  const id = 'binary_sensor.visitor', r = report({ [id]: [['off', -1], ['on', 2], ['off', 2.01]] }, {}, { watch: { bells: [{ id }] } }); assert.equal(r.rows[0].key, id); assert.equal(r.rows[0].t, at(2));
  const m = ring([['unknown', -1], [iso(at(3)), 3]], { mixed: true }); assert.equal(m.need, 0); assert.deepEqual(m.silent, [BELL]); assert.equal(level(m), 'partly');
});
test('the bells and the parcels of a home are found, and the settings go first', () => {
  const s = (state, attributes = {}) => ({ state, attributes }), states = { 'event.door': s('unknown', { device_class: 'doorbell', event_types: ['ring'] }), 'event.other': s('unknown', { device_class: 'doorbell', event_types: ['ring', 'motion'] }), 'event.remote': s('unknown', { device_class: 'button' }),
    'binary_sensor.entry_visitor': s('off'), 'binary_sensor.doorbell_motion': s('off', { device_class: 'motion' }), 'sensor.paket_pa_vag': s('2'), 'binary_sensor.porch_package_detected': s('off', { device_class: 'occupancy' }), 'binary_sensor.package_battery': s('off', { device_class: 'battery' }) };
  assert.deepEqual(M.bells({ states }), [{ id: 'event.door', mixed: false }, { id: 'event.other', mixed: true }, { id: 'binary_sensor.entry_visitor', mixed: false }]); assert.deepEqual(M.bells({ states }, 'event.remote').map((x) => x.id), ['event.remote']);
  assert.deepEqual(M.parcels({ states }), [{ id: 'sensor.paket_pa_vag', kind: 'count' }, { id: 'binary_sensor.porch_package_detected', kind: 'seen' }]);
});
test('parcels: a counter that goes down, a camera that sees one; more on the way, silence and a restart are nothing', () => {
  const id = 'sensor.parcels', r = (l, kind = 'count') => report({ [id]: l }, {}, { watch: { parcels: [{ id, kind }] } }).rows.find((x) => x.key === id);
  assert.deepEqual(r([['3', -1], ['2', 2], ['unavailable', 3], ['1', 4], ['2', 5]]).text, ['{n} parcels have probably come', { n: 2 }]); assert.deepEqual(r([['1', -1], ['0', 2]]).text, ['A parcel has probably come']);
  for (const l of [[['1', -1], ['2', 3]], [['1', -1], ['unknown', 2], ['1', 3]], [['unavailable', -1], ['1', 2]], [['3', -1], ['2', -0.5]]]) assert.equal(r(l), undefined);
  const seen = r([['off', -1], ['on', 6]], 'seen'); assert.deepEqual(seen.text, ['A parcel was seen']); assert.equal(seen.word, 'Still there'); assert.equal(r([['on', -1]], 'seen'), undefined);
});

// ---------- the period ----------
test('the period: home again, last looked, kept for half an hour, closed, and nobody known', () => {
  const S = (s, h) => ({ 'person.me': { state: s, last_changed: iso(N - h * H) } }), d = (o) => M.decide({ me: 'person.me', now: N, closed: 0, ...o });
  assert.equal(d({ states: S('home', 0.2), seen: N - H }).kind, 'home'); assert.equal(d({ states: S('home', 0.2), closed: N - MIN }), null); assert.equal(d({ states: S('home', 20), seen: N - 4 * H }).from, N - 4 * H); assert.equal(d({ states: S('home', 20), seen: N - 2 * H }), null);
  assert.equal(d({ states: S('home', 20) }), null); assert.equal(d({ states: S('not_home', 5) }).kind, 'away'); assert.equal(d({ states: S('home', 20), seen: N, open: { kind: 'seen', from: F, to: N - MIN, at: N - MIN } }).from, F);
  assert.equal(d({ states: S('home', 1), open: { kind: 'home', from: F, to: N - H, at: N - 40 * MIN } }), null, 'shown once');
  for (const o of [{ states: S('home', 20), seen: N - 4 * H }, { states: S('not_home', 5) }, { states: S('home', 0.2), me: null, seen: N - 9 * H }]) assert.equal(d({ homeOnly: true, ...o }), null, 'on Home only for who has just come home');
  const l = (x) => x.map(([s, h]) => ({ s, t: at(h) })); assert.deepEqual(M.absence(l([['home', -1], ['Work', 1], ['not_home', 3], ['home', 9]]), N), { from: at(1), to: at(9), cut: false }); assert.equal(M.absence(l([['not_home', 0], ['home', 9]]), N).cut, true);
  assert.equal(M.personOf({ states: { 'person.me': { attributes: { user_id: 'u' } } }, user: { id: 'tablet' } }), null);
});

// ---------- Home ----------
const memory = new Map(); globalThis.localStorage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, String(v)) };
El.prototype.before ||= function (n) { this.parentNode.put(n, this.parentNode.childNodes.indexOf(this)); };
for (const [n, f] of [['firstElementChild', (l) => l[0]], ['lastElementChild', (l) => l.at(-1)]]) if (!(n in El.prototype)) Object.defineProperty(El.prototype, n, { get() { return f(this.childNodes.filter((x) => x.nodeType === 1)) || null; } });
const push = history.pushState; history.pushState = (s, t, url) => { history.state = s; if (url) push(s, t, url); }; history.replaceState = history.pushState;   // an open sheet has an entry without an address
let card, no = 0; afterEach(() => { clean(); card = null; memory.clear(); history.state = null; });
const HIST = (o = {}) => ({ 'person.me': [['home', -1], ['not_home', 0], ['home', 9]], 'person.kim': [['home', -1], ['not_home', 0.1]], ...Object.fromEntries(Object.entries(things).filter(([e]) => /^(lock|binary_sensor)\./.test(e)).map(([e, v]) => [e, [[v[0], -1]]])), 'binary_sensor.d': [['off', -1]], ...o });
const rowsOf = (hist, from) => Object.fromEntries(Object.entries(hist).filter(([, l]) => l).map(([id, l]) => [id, l.map(([s, h]) => ({ s, lu: Math.max(at(h), from) / 1000 }))]));
async function open({ hist = HIST(), admin = true, user = 'u' + ++no, over = {}, config = {}, fail = false, person = true, came = 9 } = {}) {
  const asked = [], rest = [], h = house({ 'person.me': ['home', { friendly_name: 'Robin', ...(person ? { user_id: user } : {}) }], 'person.kim': ['not_home', { friendly_name: 'Kim' }], ...over });
  h.user = { id: user, name: 'x', is_admin: admin }; const was = h.callWS; const set = (id, h0) => { if (h.states[id]) h.states[id] = { ...h.states[id], last_changed: iso(at(h0)) }; }; for (const [id, l] of Object.entries(hist)) set(id, !l || l.at(-1)[1] < 0 ? 1 : l.at(-1)[1]); set('person.me', came);
  h.callWS = async (m) => { if (m.type !== 'history/history_during_period' || !m.significant_changes_only) return was ? was(m) : {}; if (m.entity_ids.includes('person.me')) asked.push(m); else rest.push(m); if (typeof fail === 'function' ? fail() : fail) throw new Error('down'); return rowsOf(hist, Date.parse(m.start_time)); };
  card = await page(h, config); await ticks(80); card.redraw(); await ticks(80); return { k: card, asked, rest, h };
}
const line = (k) => k.$('.back [data-away=open]'), sheet = (k) => k.$('.eve.away');
test('Home: one line when you come home, a sheet with what happened, and when it has been read it does not come back', async () => {
  const { k, asked, h } = await open({ hist: HIST({ 'binary_sensor.d': [['off', -1], ['on', 4], ['off', 4.1]] }) });
  assert.match(line(k).textContent, /While you were away1 thing to know about/); assert.equal(asked.length, 1); assert.equal(line(k).getAttribute('aria-haspopup'), 'dialog');
  line(k).click(); await ticks(); assert.equal(sheet(k).open, true); assert.match(sheet(k).textContent, /was opened/); assert.match(sheet(k).textContent, /nobody was home/);
  k.$('.eve.away [data-close]').click(); await ticks(); assert.equal(sheet(k).open, false); assert.equal(line(k), null); await k.next(later(h, { 'light.k1': ['on', {}] })); assert.equal(line(k), null); assert.equal(asked.length, 1);
});
test('Home: the cross closes it, and a new card on the same page neither asks again nor shows it again', async () => {
  const user = 'again', a = await open({ user }); assert.match(line(a.k).textContent, /Nothing you need to worry about/); clean();
  const b = await open({ user }); assert.ok(line(b.k), 'still there within half an hour'); assert.equal(b.asked.length, 0); b.k.$('.back [data-away=close]').click(); await ticks(); assert.equal(line(b.k), null); clean();
  const c = await open({ user }); assert.equal(line(c.k), null); assert.equal(c.asked.length, 0);
});
test('Home: a short walk, a home long since, a wall tablet and "away: false" show nothing', async () => {
  const short = await open({ hist: HIST({ 'person.me': [['home', -1], ['not_home', 8.7], ['home', 9]] }) }); assert.equal(line(short.k), null); assert.equal(short.asked.length, 1); await short.k.redraw(); await ticks(40); assert.equal(short.asked.length, 1); clean();
  const long = await open({ came: 2 }); assert.equal(line(long.k), null); assert.equal(long.asked.length, 0); clean();
  const wall = await open({ person: false }); assert.equal(line(wall.k), null); assert.equal(wall.asked.length, 0); assert.equal(wall.k._views.home.back, undefined); clean();
  const off = await open({ config: { away: false } }); assert.equal(line(off.k), null); assert.equal(off.asked.length, 0);
});
test('Home: a hole in the history is said, and a history that cannot be fetched is asked for again only by a press', async () => {
  const p = await open({ hist: HIST({ 'binary_sensor.d': null }) }); assert.match(line(p.k).textContent, /Nothing has happened according to \d+ of \d+ sensors/); line(p.k).click(); assert.match(sheet(p.k).textContent, /Did not answer the whole time|Not known for the whole time/); clean();
  const cut = await open({ hist: HIST({ 'person.me': [['not_home', -1], ['home', 9]] }) }); assert.doesNotMatch(line(cut.k).textContent, /worry/); clean();
  let down = true; const e = await open({ fail: () => down }); assert.match(line(e.k).textContent, /Cannot tell whether anything has happened/); await e.k.next(later(e.h, {})); assert.equal(e.asked.length, 1);
  down = false; line(e.k).click(); e.k.$('[data-away=again]').click(); await ticks(80); assert.equal(e.asked.length, 2); assert.match(sheet(e.k).textContent, /Nothing/);
});
test('Home: without the rights nobody else is named, in the line, the sheet or a label', async () => {
  const hist = HIST({ 'binary_sensor.d': [['off', -1], ['on', 4], ['off', 4.1]], 'person.kim': [['home', -1], ['not_home', 2]] }), text = (k) => { line(k).click(); return sheet(k).textContent + line(k).textContent; };
  assert.match(text((await open({ hist })).k), /Kim left/); clean(); assert.doesNotMatch(text((await open({ hist, admin: false })).k), /Kim|nobody|left/);
});
test('the next time the history need not go further back than when this page last saw you at home', async () => {
  const user = 'seen'; memory.set('windowlit-away:seen', JSON.stringify({ home: at(-0.5) })); const a = await open({ user }); assert.equal(Date.parse(a.asked[0].start_time), Math.floor(at(-1.5))); clean(); memory.clear();
  const b = await open({}); assert.ok(Math.abs(Date.now() - 10 * 24 * H - Date.parse(b.asked[0].start_time)) < MIN); assert.equal(b.asked[0].significant_changes_only, true); assert.equal(b.asked[0].no_attributes, true);
});

// ---------- the 3D card ----------
test('Control: the list stands above the panel, uses the history of Time travel, and a press flies there', async () => {
  const el = (c) => Object.assign(document.createElement('div'), { className: c }), root = document.createElement('div').attachShadow(), before = el('sgber'), flown = [], states = {}; root.append(before); let calls = 0;
  for (const [id, l] of Object.entries(HIST({ 'binary_sensor.d': [['off', -1], ['on', 4], ['off', 4.1]] }))) states[id] = { entity_id: id, state: l.at(-1)[0], last_changed: l.at(-1)[1] < 0 ? restarted : iso(at(l.at(-1)[1])), attributes: { friendly_name: id, ...(things[id] ? things[id][1] : id === 'person.me' ? { user_id: '3d' } : {}) } };
  const h = { states, user: { id: '3d', is_admin: true }, callWS: async () => { calls++; return {}; } }, k = { dataset: { design: '2' }, _hass: h, _hassLive: h, _config: {}, _data: { roomGroups: [], entityList: {}, room: [], regions: {} }, shadowRoot: root, _controlPanel: { el: before }, _card: { hasAttribute: () => true }, isAdmin: () => true, _readOut: async () => ({}), _entPoint: () => ({}), _displayMode: 1, _withoutMotion: () => true, _flyToEnt: (e) => { flown.push(e); return false; } };
  const hist = new Map(Object.entries(HIST({ 'binary_sensor.d': [['off', -1], ['on', 4], ['off', 4.1]] })).map(([id, l]) => [id, l.map(([s, x]) => ({ s, t: at(x) }))])), s = new AwaySection({ k, hist, histFrom: at(-1), histTo: Date.now() }, Promise.resolve());
  s.start(); await ticks(80); const box = root.querySelector('.sgaway'); assert.equal(root.childNodes.indexOf(box) < root.childNodes.indexOf(before), true); assert.match(box.textContent, /1 thing to know about/); assert.equal(calls, 0);
  box.querySelector('[data-aw=fly]').click(); assert.deepEqual(flown, ['binary_sensor.d']); box.querySelector('[data-aw=close]').click(); assert.equal(root.querySelector('.sgaway'), null); s.stop(); s.start(); await ticks(80); assert.equal(root.querySelector('.sgaway'), null); s.stop();
});

// ---------- a room's day in Time travel ----------
const V = await get('room-day-view.js'), R = await get('room-day.js');
const T0 = new Date(2026, 11, 20).getTime(), c = (h, m = 0) => new Date(2026, 11, 20, h, m).getTime(), later1 = new Date(2026, 11, 22).getTime();
const day = (hist, o = {}, now = later1) => { const x = (entity) => ({ entity, name: entity, on: false, changed: T0 - H }); const src = { lights: [x('light.a')], motion: [x('binary_sensor.m')], openings: [], temperature: null, power: null, ...o };
  const L = new Map(Object.entries(hist).map(([id, l]) => [id, l.map(([t, s], i) => ({ t, s, ...(i === 0 && t <= T0 ? { start: true } : {}) }))])); return V.dayHtml({ language: 'en', states: {}, locale: { time_format: '24' } }, { ...R.roomDay(L, src, T0, T0 + 24 * H, now), motion: src.motion.map((m) => m.entity) }, (id) => id).replace(/<svg.*?<\/svg>/g, (s) => (s.includes('<path') ? ' [striped] ' : ' ')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); };
test('a room: when it was used, when it was lit, and that nothing is missing', () => {
  const s = day({ 'light.a': [[T0, 'off'], [c(18), 'on'], [c(21, 30), 'off']], 'binary_sensor.m': [[T0, 'off'], [c(7), 'on'], [c(7, 20), 'off']] });
  assert.match(s, /The room was used 20 min 07:00–07:20/); assert.match(s, /The lights were on 3 h 30 min 18:00–21:30/); assert.match(s, /Nothing is missing/); assert.doesNotMatch(s, /striped/i);
});
test('a room: not used, not known and no such sensor are three different answers', () => {
  const off = [[T0, 'off']], none = day({ 'light.a': off, 'binary_sensor.m': off }); assert.match(none, /No motion/); assert.match(none, /Not lit/);
  const gone = day({ 'light.a': off }); assert.match(gone, /The room was used Not known \[striped\]/); assert.match(gone, /binary_sensor.m: the whole time/); assert.match(gone, /Striped = not known/); assert.doesNotMatch(gone, /No motion/);
  const part = day({ 'light.a': [[T0, 'on'], [c(2), 'unavailable'], [c(8), 'off']], 'binary_sensor.m': off }); assert.match(part, /At least 2 h/); assert.match(part, /light.a: 6 h/);
  assert.match(day({ 'light.a': off }, { motion: [] }), /There is no motion sensor in the room/); assert.match(day({}, { motion: [], lights: [] }), /no motion sensor and no lights/);
});
test('a room: the day of Time travel, and of seven days the one it stands on', () => {
  assert.deepEqual(V.interval({ modeKey: '24h', from: 1, to: 2 }), { from: 1, to: 2 }); assert.deepEqual(V.interval({ modeKey: '7d', from: 0, to: 9, t: c(15), histFrom: 0 }), { from: T0, to: T0 + 24 * H }); assert.equal(V.interval({ modeKey: '7d', t: c(15), histFrom: c(9) }).from, c(9));
});
test('a room: a lamp that stands in the room in the model counts, also without an area in Home Assistant; a group of lamps does not', () => {
  const h = { states: { 'light.a': { state: 'off', attributes: {} }, 'light.all': { state: 'off', attributes: { entity_id: ['light.a'] } } }, entities: {}, devices: {}, areas: {} };
  const view = Object.assign(Object.create(V.RoomDayView.prototype), { k: { _data: { regions: { office: 'office' } }, _name: (id) => id } });
  assert.deepEqual(view.sources(h, { room: ['office'], light: ['light.a', 'light.all', 'light.gone'] }).lights.map((l) => l.entity), ['light.a']);
});
