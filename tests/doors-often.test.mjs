// Drawn doors that stand open for days: seven days of history, asked for at most once a day for each house. The browser keeps the answer.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map(); let full = false; globalThis.localStorage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => { if (full) throw new Error('QuotaExceeded'); memory.set(k, String(v)); }, removeItem: (k) => memory.delete(k) };
const { doorsOftenOpen } = await import('../custom_components/windowlit/www/windowlit/fn/door-type.js');
const H = 3600e3, DAY = 24 * H, NOW = new Date(2026, 11, 20, 18).getTime(), KEY = 'windowlit-doors-often'; beforeEach(() => { memory.clear(); full = false; });
/** office stands open for five days, front is opened now and then. */
const history = (now) => ({ 'binary_sensor.office': [{ s: 'off', lu: (now - 7 * DAY) / 1000 }, { s: 'on', lu: (now - 5 * DAY) / 1000 }], 'binary_sensor.front': [{ s: 'off', lu: (now - 7 * DAY) / 1000 }, { s: 'on', lu: (now - 9 * H) / 1000 }, { s: 'off', lu: (now - 8 * H) / 1000 }], 'binary_sensor.new': [{ s: 'on', lu: (now - 7 * DAY) / 1000 }] });
const FRONT = ['binary_sensor.office', 'binary_sensor.front'];
function home(doors = FRONT, answer = (m) => { const all = history(Date.parse(m.end_time)); return Object.fromEntries(m.entity_ids.map((e) => [e, all[e]])); }) {
  const asked = [], k = { _doorType: {}, _data: { openings: doors.map((ent) => ({ ent })) } }, h = { states: Object.fromEntries(doors.map((id) => [id, { attributes: { device_class: 'door' } }])), callWS: async (m) => { asked.push(m); return answer(m); } };
  return { k, h, asked, often: async (now = NOW, house = '-', ask = doorsOftenOpen) => [...(await ask(k, h, now, house))] };
}
test('the second time the same day nothing is asked for, also on a new page and with the entities in another order', async () => {
  const a = home(); assert.deepEqual(await a.often(), ['binary_sensor.office']); assert.equal(a.asked.length, 1); assert.deepEqual(await a.often(NOW + 5 * H), ['binary_sensor.office']); assert.equal(a.asked.length, 1);
  const b = home(['binary_sensor.front', 'binary_sensor.office']); assert.deepEqual(await b.often(NOW + H), ['binary_sensor.office']); assert.equal(b.asked.length, 0);
});
test('"none of them" is an answer too, and is kept', async () => {
  const a = home(['binary_sensor.front']); assert.deepEqual(await a.often(), []); assert.deepEqual(await a.often(NOW + H), []); assert.equal(a.asked.length, 1);
});
test('a new day asks once more, and so does a clock that has gone back a day', async () => {
  const a = home(); await a.often(); await a.often(NOW + 7 * H); assert.equal(a.asked.length, 2); await a.often(NOW + 8 * H); assert.equal(a.asked.length, 2); await a.often(NOW - DAY); assert.equal(a.asked.length, 3);
});
test('a new door, a removed one and a changed door type make the answer old', async () => {
  const a = home(); await a.often(); const b = home(['binary_sensor.office', 'binary_sensor.front', 'binary_sensor.new']); assert.deepEqual((await b.often()).sort(), ['binary_sensor.new', 'binary_sensor.office']); assert.equal(b.asked.length, 1);
  b.k._doorType = { 'binary_sensor.office': 'indoor' }; assert.deepEqual(await b.often(), ['binary_sensor.new']); assert.equal(b.asked.length, 2); assert.ok(!b.asked[1].entity_ids.includes('binary_sensor.office'));
  b.k._doorType = {}; assert.deepEqual((await b.often()).sort(), ['binary_sensor.new', 'binary_sensor.office']); assert.equal(b.asked.length, 3); const c = home(['binary_sensor.office']); await c.often(); assert.equal(c.asked.length, 1);
});
test('each house has its own answer, and going back and forth between them asks for nothing', async () => {
  const a = home(), b = home(['binary_sensor.new']); await a.often(NOW, '-'); assert.deepEqual(await b.often(NOW, 'cabin'), ['binary_sensor.new']); assert.deepEqual([a.asked.length, b.asked.length], [1, 1]);
  await a.often(NOW + H, '-'); await b.often(NOW + H, 'cabin'); assert.deepEqual([a.asked.length, b.asked.length], [1, 1]); const same = home(); await same.often(NOW, 'cabin2'); assert.equal(same.asked.length, 1, 'the same doors in a new house');
  await a.often(NOW + DAY, '-'); assert.deepEqual(Object.keys(JSON.parse(memory.get(KEY))), ['-'], 'what is a day old is not kept');
});
test('a failure and a home without history are never kept as "no door"', async () => {
  let how = () => { throw new Error('Connection lost'); }; const good = home(), a = home(undefined, (m) => how(m)); assert.deepEqual(await a.often(), []); assert.equal(memory.size, 0);
  for (const nothing of [null, {}, { 'binary_sensor.office': [] }]) { how = () => nothing; assert.deepEqual(await a.often(), []); assert.equal(memory.size, 0); }
  how = (m) => good.h.callWS(m); assert.deepEqual(await a.often(), ['binary_sensor.office']); assert.equal(a.asked.length, 5); await a.often(); assert.equal(a.asked.length, 5);
});
test('two cards at the same time ask once', async () => {
  const a = home(), l = await Promise.all([a.often(), a.often()]); assert.deepEqual(l, [['binary_sensor.office'], ['binary_sensor.office']]); assert.equal(a.asked.length, 1);
});
test('what is kept is damaged, or the browser keeps nothing: it is asked for, and nothing breaks', async () => {
  let n = 0; const anew = async () => (await import(`../custom_components/windowlit/www/windowlit/fn/door-type.js?page=${++n}`)).doorsOftenOpen;   // a page of its own remembers nothing
  for (const bad of ['{', '[]', '7', 'null', '{"-":7}', `{"-":{"day":${JSON.stringify(new Date(NOW).toDateString())}}}`, `{"-":{"day":${JSON.stringify(new Date(NOW).toDateString())},"ids":"x","often":3}}`]) { memory.set(KEY, bad); const a = home(); assert.deepEqual(await a.often(NOW, '-', await anew()), ['binary_sensor.office'], bad); assert.equal(a.asked.length, 1); }
  memory.clear(); full = true; const a = home(), ask = await anew(); assert.deepEqual(await a.often(NOW, '-', ask), ['binary_sensor.office']); assert.equal(memory.size, 0); assert.equal(a.asked.length, 1);
});
