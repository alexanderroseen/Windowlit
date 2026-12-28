// When a door was really used: the browser keeps the answer, so a card that is shown again asks only about what has moved since.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
const memory = new Map(); let full = false; globalThis.localStorage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => { if (full) throw new Error('QuotaExceeded'); memory.set(k, String(v)); } }; beforeEach(() => { memory.clear(); full = false; });
const H = 3600e3, DAY = 24 * H, NOW = Date.now(), iso = (t) => new Date(t).toISOString(), tick = () => new Promise((r) => setTimeout(r, 5)); let page = 0;
const load = () => import(`../custom_components/windowlit/www/windowlit/fn/last-move.js?page=${++page}`);
/** The front door was used five hours ago and lost contact an hour ago; the gate was used two hours ago. */
const home = (over = {}) => { const asked = [], rows = { 'lock.front': [['locked', 5]], 'cover.gate': [['closed', 2]], ...over }, h = { connection: {}, states: Object.fromEntries(Object.entries(rows).map(([id, l]) => [id, { state: l.at(-1)[0], last_changed: iso(NOW - (id === 'lock.front' && l.length === 1 ? 1 : l.at(-1)[1]) * H) }])),
  callWS: async (m) => { asked.push(m.entity_ids); return Object.fromEntries(m.entity_ids.map((id) => [id, [{ s: 'other', lu: (NOW - 6 * DAY) / 1000 }, ...rows[id].map(([s, t]) => ({ s, lu: (NOW - t * H) / 1000 }))]])); } }; return { h, asked }; };
const ask = async (M, h) => { for (const id of Object.keys(h.states)) M.movedAt(h, id, null, NOW); for (let i = 0; i < 400 && Object.keys(h.states).some((id) => !M.movedAt(h, id, null, NOW)); i++) await tick(); return Object.fromEntries(Object.keys(h.states).map((id) => [id, Math.round((NOW - M.movedAt(h, id, null, NOW)) / H)])); };
test('a new page asks for nothing that has not moved, and says the same', async () => {
  const a = home(); assert.deepEqual(await ask(await load(), a.h), { 'lock.front': 5, 'cover.gate': 2 }); assert.deepEqual(a.asked, [['lock.front', 'cover.gate']]);
  const b = home(); b.h.states['lock.front'].last_changed = a.h.states['lock.front'].last_changed; assert.deepEqual(await ask(await load(), b.h), { 'lock.front': 5, 'cover.gate': 2 }); assert.equal(b.asked.length, 0);
});
test('only what has moved, or has another state, is asked about again', async () => {
  await ask(await load(), home().h); const b = home({ 'cover.gate': [['closed', 2], ['open', 1.5], ['closed', 1]] }); assert.deepEqual(await ask(await load(), b.h), { 'lock.front': 5, 'cover.gate': 1 }); assert.deepEqual(b.asked, [['cover.gate']]);
});
test('a failure is not kept, damaged memory and a full browser break nothing', async () => {
  const a = home(), was = a.h.callWS; a.h.callWS = async () => { throw new Error('lost'); }; for (const id of Object.keys(a.h.states)) (await load()).movedAt(a.h, id); await tick(); assert.equal(memory.size, 0);
  for (const bad of ['{', '{}', '[1,null,["x"],["y",{}]]', 'null']) { memory.set('windowlit-last-move', bad); assert.deepEqual(await ask(await load(), home().h), { 'lock.front': 5, 'cover.gate': 2 }, bad); }
  memory.clear(); full = true; assert.deepEqual(await ask(await load(), home().h), { 'lock.front': 5, 'cover.gate': 2 }); assert.ok(was);
});
test('a change between two visits was not seen, so the recorder is asked: the sensor can have lost contact after it', async () => {
  await ask(await load(), home().h); const b = home({ 'cover.gate': [['open', 4], ['unavailable', 2], ['open', 1]] }); b.h.states['cover.gate'].last_changed = iso(NOW - H);
  assert.deepEqual(await ask(await load(), b.h), { 'lock.front': 5, 'cover.gate': 4 }); assert.deepEqual(b.asked, [['cover.gate']]);
});
