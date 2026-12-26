// "While you were away" in the 3D card asks for what it needs and no more, and the answer is the one that a whole day's history gives.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const memory = new Map(); globalThis.localStorage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, String(v)), removeItem: (k) => memory.delete(k) };
const M = await import('../custom_components/windowlit/www/windowlit/fn/away.js');
const H = 3600e3, MIN = 60e3, DAY = 24 * H, NOW = Date.UTC(2026, 11, 20, 18), iso = (x) => new Date(x).toISOString(), real = Date.now;
const frozen = async (f) => { Date.now = () => NOW; try { return await f(); } finally { Date.now = real; } };
const wait = () => new Promise((r) => setTimeout(r, 0));

/** A recorder like the one in Home Assistant: the state at the start, dated to the start, and then every change. full: id -> [[state, time]] */
const recorder = (full, asked, fail = () => false) => async (m) => {
  asked.push(m); await wait(); if (fail(m)) throw new Error('connection lost'); const from = Date.parse(m.start_time), to = Date.parse(m.end_time), out = {};
  for (const id of m.entity_ids) { const l = full[id]; if (!l) continue; const before = l.filter(([, t]) => t <= from).at(-1), rows = l.filter(([, t]) => t > from && t <= to); const r = [...(before ? [[before[0], from]] : []), ...rows].map(([s, t]) => ({ s, lu: t / 1000 })); if (r.length) out[id] = r; }
  return out;
};
const DC = { 'binary_sensor.door': 'door', 'binary_sensor.door2': 'door', 'binary_sensor.win': 'window', 'binary_sensor.leak': 'moisture', 'binary_sensor.any': 'door' };
const live = (full, over = {}, restart = 0) => { const S = {}; for (const [id, l] of Object.entries(full)) S[id] = { entity_id: id, state: l.at(-1)[0], last_changed: iso(Math.max(l.at(-1)[1], restart)), attributes: { friendly_name: id, ...(DC[id] ? { device_class: DC[id] } : {}), ...(id === 'person.me' ? { user_id: 'u' } : {}), ...(id === 'event.bell' ? { device_class: 'doorbell', event_types: ['ring'] } : {}) } }; return Object.assign(S, over); };
function away(full, o = {}) {
  const asked = [], h = { user: { id: 'u', is_admin: o.admin !== false }, language: 'en', states: live(full, {}, o.restart), callWS: recorder(full, asked, o.fail) };
  const doors = ['binary_sensor.door', 'binary_sensor.door2', 'binary_sensor.any'].filter((e) => full[e]).map((id) => ({ id, kind: 'door' })), only = (l) => l.filter((e) => full[e]);
  const W = { doors: [...doors, ...only(['binary_sensor.win']).map((id) => ({ id, kind: 'window' })), ...only(['lock.front']).map((id) => ({ id, kind: 'lock' }))], alarms: only(['binary_sensor.leak']), robots: only(['vacuum.v']),
    lamps: [{ room: 'Office', ids: only(['light.a', 'light.b']) }, { room: 'Hall', ids: only(['light.c']) }], bells: only(['event.bell']).map((id) => ({ id, mixed: false })), parcels: only(['sensor.parcels_on_the_way']).map((id) => ({ id, kind: 'count' })), sums: new Set(only(['binary_sensor.any'])) };
  const a = new M.Away({ hass: () => h, admin: () => o.admin !== false, conf: () => ({}), persons: () => only(['person.kim', 'person.me']), watch: () => W, name: (id) => id, changed() {}, seen: () => o.seen || 0, ...o.how });
  return { a, asked, h };
}
// as it was until 1.0: a day's history of everything was there already, and only a longer period was asked for
const whole = (full) => ({ reuse: async (from, ids) => { if (from != null && from < NOW - DAY) return null; const v = await M.changes({ callWS: recorder(full, []) }, ids, NOW - DAY, NOW); return v; } });
const answer = async (full, o, how) => { memory.clear(); for (const [k, v] of Object.entries(o.store || {})) memory.set('windowlit-away:' + k, JSON.stringify(v)); const x = away(full, { ...o, how }); await x.a.run(); const p = x.a.p; return { asked: x.asked, a: x.a, said: JSON.parse(JSON.stringify({ p, r: x.a.r, words: x.a.words() }, (k, v) => (typeof v === 'number' && v > 1e12 ? Math.round(v) : v))) }; };
const both = (full, o = {}) => frozen(async () => ({ was: await answer(full, o, whole(full)), now: await answer(full, o, { least: true }) }));

let seed = +(process.env.AWAY_SEED || 11); const rnd = () => { let t = (seed += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, HOMES = +(process.env.AWAY_HOMES || 120), pick = (l) => l[Math.floor(rnd() * l.length)];
const KINDS = { 'binary_sensor.door': ['on', 'off'], 'binary_sensor.door2': ['on', 'off'], 'binary_sensor.any': ['on', 'off'], 'binary_sensor.win': ['on', 'off'], 'lock.front': ['locked', 'unlocked', 'jammed'], 'binary_sensor.leak': ['on', 'off', 'off'], 'light.a': ['on', 'off'], 'light.b': ['on', 'off'], 'light.c': ['on', 'off'], 'vacuum.v': ['docked', 'cleaning', 'error'], 'person.kim': ['home', 'not_home', 'School'] };
/** Twelve days in a made-up home; came: when the person came home, gone: when they left. */
function madeUp(came, gone) {
  const full = {};
  for (const [id, states] of Object.entries(KINDS)) {
    if (rnd() < .1) continue; const l = [[pick(states), NOW - 12 * DAY]]; let t = NOW - 12 * DAY;
    for (;;) { t += Math.round((rnd() < .3 ? .2 * H : rnd() < .7 ? 5 * H : 60 * H) * (rnd() + .05)); if (t > NOW - 5e3) break; const s = rnd() < .08 ? 'unavailable' : pick(states); if (s !== l.at(-1)[0]) l.push([s, t]); }
    full[id] = l;
  }
  full['event.bell'] = [['unknown', NOW - 12 * DAY]]; for (let t = NOW - 11 * DAY; t < NOW; t += Math.round(rnd() * 20 * H)) full['event.bell'].push([iso(t), t]);
  full['sensor.parcels_on_the_way'] = [['1', NOW - 12 * DAY]]; for (let t = NOW - 11 * DAY; t < NOW; t += Math.round(rnd() * 30 * H) + 1) full['sensor.parcels_on_the_way'].push([pick(['0', '1', '2', 'unavailable']), t]);
  full['person.me'] = [['home', NOW - 12 * DAY], ...(gone ? [['not_home', gone]] : []), ...(came ? [['home', came]] : [])]; return full;
}

test('made-up homes: the same period, the same rows and the same words as with a whole day of history', async () => {
  const seenKinds = new Set(); let rows = 0, askedLess = 0;
  for (let i = 0; i < HOMES; i++) {
    const came = NOW - Math.round((.02 + rnd() * 1.8) * H), long = pick([.2, 1, 2, 5, 9, 15, 30, 60, 100]) * H, still = rnd() < .15;
    const left = NOW - (still ? 3.1 * H : NOW - came) - Math.round(long * (.9 + rnd() * .2)), full = madeUp(still ? 0 : came, left);
    const o = { restart: rnd() < .4 ? NOW - Math.round(rnd() * 12 * H) : 0, admin: rnd() < .8, seen: rnd() < .3 ? NOW - Math.round((1 + rnd() * 40) * H) : 0, store: rnd() < .4 ? { u: { home: left - 10 * MIN } } : {} };
    const { was, now } = await both(full, o); assert.deepEqual(now.said, was.said, `home ${i}`);
    seenKinds.add(now.said.p ? now.said.p.kind : 'none'); rows += now.said.r ? now.said.r.rows.length : 0; if (now.said.p) askedLess += now.asked.every((m) => m.no_attributes && m.minimal_response);
  }
  assert.deepEqual([...seenKinds].sort(), ['away', 'home', 'none', 'seen']); assert.ok(rows > HOMES, `${rows} rows`); assert.ok(askedLess > HOMES / 2);
});
test('away for two hours: the people first, then the rest from when you left, without the lamps that are off', async () => {
  const left = NOW - 2.5 * H, full = { ...madeUp(NOW - .5 * H, left), 'light.a': [['on', NOW - 5 * DAY], ['off', NOW - 3 * H]], 'light.b': [['off', NOW - 5 * DAY], ['on', NOW - 2 * H]] };
  for (const id of ['binary_sensor.door', 'binary_sensor.door2', 'binary_sensor.any', 'binary_sensor.win', 'binary_sensor.leak']) full[id] = [['off', NOW - 5 * DAY]]; full['lock.front'] = [['locked', NOW - 5 * DAY]]; full['vacuum.v'] = [['docked', NOW - 5 * DAY]]; full['light.c'] = [['off', NOW - 5 * DAY]]; full['sensor.parcels_on_the_way'] = [['1', NOW - 5 * DAY]];
  const { now } = await both(full); assert.equal(now.asked.length, 2); const [who, rest] = now.asked;
  assert.deepEqual(who.entity_ids.sort(), ['person.kim', 'person.me']); assert.ok(!rest.entity_ids.some((e) => e.startsWith('person.') || e === 'light.a' || e === 'light.c')); assert.ok(rest.entity_ids.includes('light.b'));
  assert.equal(Date.parse(rest.start_time), left - MIN);
  const twice = new Set(); for (const m of now.asked) for (const e of m.entity_ids) { assert.ok(!twice.has(e), e); twice.add(e); }
});
test('since when: only what was open or lit already when you left is looked up further back, and only that far', async () => {
  const left = NOW - 2.5 * H, full = { 'person.me': [['home', NOW - 12 * DAY], ['not_home', left], ['home', NOW - .5 * H]], 'person.kim': [['not_home', NOW - 12 * DAY]], 'binary_sensor.door': [['off', NOW - 12 * DAY], ['on', NOW - 4 * H]], 'binary_sensor.win': [['off', NOW - 12 * DAY]], 'lock.front': [['locked', NOW - 12 * DAY]] };
  const { was, now } = await both(full, { restart: NOW - H }); assert.equal(now.asked.length, 3); assert.deepEqual(now.asked[2].entity_ids, ['binary_sensor.door']); assert.equal(Date.parse(now.asked[2].end_time), left - MIN);
  assert.equal(now.said.r.rows[0].t, NOW - 4 * H); assert.deepEqual(now.said, was.said);
});
test('at home all day, or looked a moment ago: nothing is asked for', async () => {
  const full = madeUp(0, 0); full['person.me'] = [['home', NOW - 12 * DAY]];
  for (const o of [{}, { seen: NOW - H }]) { const { now } = await both(full, o); assert.equal(now.asked.length, 0); assert.equal(now.said.p, null); }
});
test('no history at all is said, not taken for "nothing has happened"', async () => {
  const full = madeUp(NOW - .5 * H, NOW - 5 * H), { was, now } = await frozen(async () => { const states = full, none = async () => ({}); const go = async (how) => { memory.clear(); const x = away(states, { how }); x.h.callWS = none; await x.a.run(); return x.a.words(); }; return { was: await go({}), now: await go({ least: true }) }; });
  assert.deepEqual(now, was); assert.equal(now.level, 'unknown'); assert.match(now.lines.join(' '), /no history/);
});
test('the connection is lost in the middle: each of the questions can fail, it is said, and Try again gives the answer', async () => {
  const left = NOW - 2.5 * H, full = { ...madeUp(NOW - .5 * H, left), 'binary_sensor.door': [['off', NOW - 12 * DAY], ['on', NOW - 4 * H]] };
  await frozen(async () => {
    for (const at of [1, 2, 3]) {
      memory.clear(); let n = 0, down = true; const x = away(full, { restart: NOW - H, how: { least: true }, fail: () => down && ++n === at }), warn = console.warn; console.warn = () => {}; try { await x.a.run(); } finally { console.warn = warn; }
      const w = x.a.words(); assert.equal(w.level, 'unknown', `question ${at}`); assert.equal(w.retry, true); assert.equal(w.rows.length, 0); assert.match(w.lines[0], /could not be fetched/);
      down = false; await x.a.run({ ...x.a.p, at: NOW }); const again = x.a.words(); assert.equal(again.retry, false); assert.ok(again.rows.some((r) => /door/.test(r.text)));
    }
  });
});
test('closed in the middle of the question: the late answer is not drawn, and nothing more is asked', async () => {
  await frozen(async () => { memory.clear(); const x = away(madeUp(NOW - .5 * H, NOW - 5 * H), { how: { least: true } }), going = x.a.run(); await Promise.resolve(); x.a.clear(); await going; for (let i = 0; i < 5; i++) await wait(); assert.ok(x.asked.length <= 1); assert.equal(x.a.words(), null); });
});

// ---------- Home on the dashboard: only for who has just come home, and "since when" as far back as the history goes ----------
let account = 0;   // an account of its own each time: a page remembers its last answer for each
const atHome = async (full, o, least, id = 'h' + ++account) => { if (!o.stay) memory.clear(); if (o.store) memory.set('windowlit-away:' + id, JSON.stringify(o.store)); const x = away(full, { ...o, how: { homeOnly: true, least } }); x.h.user.id = id; if (x.h.states['person.me']) x.h.states['person.me'].attributes.user_id = id; await x.a.run();
  return { ...x, id, said: JSON.parse(JSON.stringify({ p: x.a.p && { ...x.a.p, seen: 0 }, r: x.a.r, words: x.a.words() }, (k, v) => (typeof v === 'number' && v > 1e12 ? Math.round(v) : v))) }; };
test('Home, made-up homes: the same period, the same rows and the same words as with the whole history', async () => {
  let shown = 0, none = 0, rows = 0, old = 0, wasValues = 0, nowValues = 0;
  await frozen(async () => { for (let i = 0; i < HOMES; i++) {
    const came = NOW - Math.round((.02 + rnd() * 1.8) * H), left = came - Math.round(pick([.1, .2, 1, 2, 5, 9, 15, 30, 60, 100, 230, 260]) * H * (.9 + rnd() * .2)), full = madeUp(came, left);
    const o = { restart: rnd() < .4 ? NOW - Math.round(rnd() * 1.9 * H) : 0, admin: rnd() < .8, store: rnd() < .5 ? { home: left - 10 * MIN } : undefined }; if (rnd() < .1) o.store = { ...o.store, open: { kind: 'home', from: left, to: came, at: NOW - 5 * MIN, cut: false } };
    const was = await atHome(full, o, false), now = await atHome(full, o, true); assert.deepEqual(now.said, was.said, `home ${i}`); assert.ok(was.asked.length <= 1);
    const values = (l) => l.reduce((a, m) => a + m.entity_ids.length * (Date.parse(m.end_time) - Date.parse(m.start_time)), 0); wasValues += values(was.asked); nowValues += values(now.asked);
    if (now.said.p) shown++; else none++; for (const r of now.said.r ? now.said.r.rows : []) { rows++; if (r.t < NOW - DAY) old++; }
  } });
  assert.ok(shown > HOMES / 2 && none > HOMES / 20, `${shown} shown, ${none} not`); assert.ok(rows > HOMES); assert.ok(old > HOMES / 10, `${old} rows older than a day`); assert.ok(nowValues < wasValues * .8, `${(nowValues / wasValues).toFixed(2)} of the history`);
});
test('Home: ten days are asked for about the people alone; the rest from when you left, and longer only for what was open already', async () => {
  const left = NOW - 2.5 * H, full = { 'person.me': [['home', NOW - 12 * DAY], ['not_home', left], ['home', NOW - .5 * H]], 'person.kim': [['not_home', NOW - 12 * DAY]], 'binary_sensor.door': [['off', NOW - 12 * DAY], ['on', NOW - 4 * DAY]], 'binary_sensor.win': [['off', NOW - 12 * DAY]], 'lock.front': [['locked', NOW - 12 * DAY]], 'light.a': [['off', NOW - 12 * DAY]] };
  await frozen(async () => { const { asked, said } = await atHome(full, { restart: NOW - H }, true), days = (m) => (Date.parse(m.end_time) - Date.parse(m.start_time)) / DAY; assert.equal(asked.length, 3);
    assert.deepEqual(asked[0].entity_ids.sort(), ['person.kim', 'person.me']); assert.equal(days(asked[0]), 10); assert.equal(Date.parse(asked[1].start_time), left - MIN); assert.ok(!asked[1].entity_ids.includes('light.a')); assert.deepEqual(asked[2].entity_ids, ['binary_sensor.door']); assert.equal(said.r.rows[0].t, NOW - 4 * DAY); });
});
test('Home, not away after all: one small question, and not the same one again on the page or after a reload', async () => {
  const full = madeUp(NOW - .5 * H, NOW - .6 * H), fresh = async () => (await import('../custom_components/windowlit/www/windowlit/fn/away.js?reload=' + ++account)).Away;
  await frozen(async () => {
    const x = await atHome(full, {}, true); assert.equal(x.a.words(), null); assert.equal(x.asked.length, 1); assert.deepEqual(x.asked[0].entity_ids.sort(), Object.keys(full).filter((e) => e.startsWith('person.')).sort());
    for (let i = 0; i < 3; i++) await x.a.run(); assert.equal(x.asked.length, 1); const again = await atHome(full, { stay: true }, true, x.id); assert.equal(again.asked.length, 0);
    const page = new (await fresh())(x.a.o); await page.run(); assert.equal(x.asked.length, 1, 'after a reload'); assert.equal(page.words(), null);
    const later = { ...full, 'person.me': [['home', NOW - 12 * DAY], ['not_home', NOW - 4 * H], ['home', NOW - .2 * H]] }, next = await atHome(later, { stay: true }, true, x.id); assert.ok(next.asked.length > 1); assert.equal(next.a.words().title, 'While you were away', 'the next time you come home is another question');
  });
});
test('Home: without any history nothing is shown, as before, and that is not remembered after a reload', async () => {
  await frozen(async () => { for (const least of [false, true]) { memory.clear(); const x = away(madeUp(NOW - .5 * H, NOW - 5 * H), { how: { homeOnly: true, least } }); let n = 0; x.h.user.id = 'n' + ++account; x.h.states['person.me'].attributes.user_id = x.h.user.id; x.h.callWS = async () => { n++; return {}; }; await x.a.run(); await x.a.run(); assert.equal(x.a.words(), null); assert.equal(n, 1); assert.equal(x.a.store().none, undefined); } });
});
test('Home: each of the questions can fail; it is said, nothing is remembered, and Try again gives the answer', async () => {
  const left = NOW - 2.5 * H, full = { ...madeUp(NOW - .5 * H, left), 'binary_sensor.door': [['off', NOW - 12 * DAY], ['on', NOW - 4 * DAY]] };
  await frozen(async () => { for (const at of [1, 2, 3]) {
    let n = 0, down = true; const warn = console.warn; console.warn = () => {}; let x; try { x = await atHome(full, { restart: NOW - H, fail: () => down && ++n === at }, true); } finally { console.warn = warn; }
    const w = x.a.words(); assert.equal(w.retry, true, `question ${at}`); assert.equal(w.level, 'unknown'); assert.equal(x.a.store().none, undefined); down = false; await x.a.run({ ...x.a.p, at: NOW }); const said = x.a.words(); assert.equal(said.retry, false); assert.ok(said.rows.some((r) => /door/.test(r.text)));
  } });
});
