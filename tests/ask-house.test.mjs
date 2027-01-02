// A question in plain words goes to the home's own assistant, once, and the house turns to the one room it is about (SEN-FRAGA).
import test from 'node:test';
import assert from 'node:assert/strict';
const { ask, canAsk, chosen, named, roomOf } = await import('../custom_components/windowlit/www/windowlit/fn/ask-house.js');
const H = (o = {}) => ({ language: 'sv', config: { components: ['conversation', 'assist_pipeline'] }, callWS: async () => ({}), ...o });
const ROOMS = [{ id: 'k', name: 'Kitchen' }, { id: 'b', name: 'Bath' }, { id: 'g', name: 'Guest bath' }, { id: 's', name: 'Kök' }];
test('it is asked only where there is an assistant, and never with guests, in the time travel or without contact', () => {
  assert.equal(canAsk(H()), true);
  for (const [h, why] of [[H(), 'guest'], [H({ timeTravel: 5 })], [H({ connected: false })], [H({ config: { components: [] } })], [H({ callWS: undefined })], [null], [{}]]) assert.equal(canAsk(h, why), false);
});
test('the preferred assistant answers, in its own language', async () => {
  const sent = [], h = H({ callWS: async (m) => { sent.push(m); return m.type.startsWith('assist') ? { preferred_pipeline: 'p', pipelines: [{ id: 'o', conversation_engine: 'x' }, { id: 'p', conversation_engine: 'conversation.home_assistant', conversation_language: 'en' }] }
    : { conversation_id: 'c1', response: { response_type: 'action_done', speech: { plain: { speech: ' Turned on ' } }, data: { success: [{ type: 'area', id: 'koket' }, { type: 'entity', id: 'light.a' }] } } }; } });
  const a = await ask(h, 'tänd i köket', { id: 'c0' });
  assert.deepEqual(a, { text: 'Turned on', error: false, id: 'c1', rooms: ['koket'], ents: ['light.a'] });
  assert.deepEqual(sent[1], { type: 'conversation/process', text: 'tänd i köket', language: 'en', agent_id: 'conversation.home_assistant', conversation_id: 'c0' });
  assert.equal(chosen({ pipelines: [] }), null); assert.deepEqual(chosen({ preferred_pipeline: 1, pipelines: [{ id: 1, conversation_engine: 'a', conversation_language: '*' }] }), { agent_id: 'a' });
});
test('no answer is told as late, and nothing is sent twice', async () => {
  let n = 0; const h = H({ config: { components: ['conversation'] }, callWS: () => { n++; return new Promise(() => {}); } });
  await assert.rejects(ask(h, 'lock the door', { wait: 20 }), { code: 'late' }); assert.equal(n, 1);
  await assert.rejects(ask(H({ config: { components: ['conversation'] }, callWS: () => Promise.reject(new Error('no')) }), 'x'), /no/);
});
test('the assistant list may fail: then Home Assistant chooses', async () => {
  const sent = []; await ask(H({ callWS: async (m) => { if (m.type.startsWith('assist')) throw new Error('old'); sent.push(m); return {}; } }), 'hi');
  assert.deepEqual(sent, [{ type: 'conversation/process', text: 'hi', language: 'sv' }]);
});
test('a room is named as whole words, the longest name first', () => {
  assert.deepEqual(named(ROOMS, 'The light in the guest bath is on.'), ['g']); assert.deepEqual(named(ROOMS, 'Bathing, kitchenette'), []);
  assert.deepEqual(named(ROOMS, 'Kitchen, Bath and Guest bath'), ['g', 'k', 'b']); assert.deepEqual(named(ROOMS, 'i kök'), ['s']);
});
test('the house turns only when there is one room', () => {
  const f = { ofArea: (x) => x, ofEntity: (x) => ({ 'light.a': 'k', 'light.b': 'b' })[x] }, a = (o) => ({ text: '', rooms: [], ents: [], ...o });
  assert.equal(roomOf(a({ ents: ['light.a'] }), 'bath', ROOMS, f), 'k'); assert.equal(roomOf(a({ ents: ['light.a', 'light.b'] }), 'kitchen', ROOMS, f), null);
  assert.equal(roomOf(a({ text: 'Yes' }), 'Is it on in the kitchen?', ROOMS, f), 'k'); assert.equal(roomOf(a({ text: 'Kitchen and bath' }), 'kitchen', ROOMS, f), null); assert.equal(roomOf(a({}), 'hi', ROOMS, f), null);
});
test('a room upstairs is shown on its own floor, and nothing is changed for a room that is already seen', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../custom_components/windowlit/www/windowlit/fn/floors.js', import.meta.url), 'utf8'), body = /\n  toRoom\(r\) \{[\s\S]*?\n  \}/.exec(src)[0];
  const F = new Function(`return class {${body}}`)(), at = (o) => Object.assign(new F(), { selected: -1, apart: null, went: [], info: () => ({ n: 2, ground: 0 }), choose(i) { this.went.push(i); this.selected = i; } }, o);
  let f = at(); assert.equal(f.toRoom({ storey: 1, y: 2.7 }), 2.7); assert.deepEqual(f.went, [1]); assert.equal(f.toRoom({ storey: 1, y: 2.7 }), 2.7); assert.deepEqual(f.went, [1]); assert.equal(f.toRoom({ y: 0 }), 0); assert.deepEqual(f.went, [1, 0]);
  f = at(); f.toRoom({ y: 0 }); f.toRoom(undefined); assert.deepEqual(f.went, []); f = at({ apart: {} }); assert.equal(f.toRoom({ storey: 1, y: 2.7 }), 0); assert.deepEqual(f.went, []); f = at({ info: () => null }); assert.equal(f.toRoom({ storey: 0 }), 0);
});

test("closing the panel while reading the pipeline cancels the command", async () => {
  const sent = [], h = H({ callWS: async m => { sent.push(m.type); return {}; } });
  let open = true;
  const p = ask(h, "change the light", { current: () => open }); open = false;
  await assert.rejects(p); assert.deepEqual(sent, ["assist_pipeline/pipeline/list"]);
});
test("an empty reply is not a successful command", async () => assert.equal((await ask(H(), "lights")).error, true));
