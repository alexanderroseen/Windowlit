import test from 'node:test';
import assert from 'node:assert/strict';
// Lock, close and remind me later in the rows of Control. No browser and no real lock: the question is a stand-in dialog, the lock a stand-in that answers when it is told to.
process.env.TZ = 'Europe/Stockholm';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const kept = new Map(); globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
const made = []; let answer = () => 0;          // which button of the question is pressed
const node = () => ({ dataset: {}, style: {}, on: {}, setAttribute() {}, append() {}, appendChild() {}, remove() {}, focus() {}, classList: { add() {}, toggle() {} }, querySelector: () => node(), querySelectorAll: () => [], getAnimations: () => [],
  addEventListener(n, f) { (this.on[n] ||= []).push(f); }, dispatchEvent(e) { for (const f of this.on[e.type] || []) f(e); }, close() {}, getRootNode() { return this; },
  showModal() { made.push(this.innerHTML.replace(/<style>.*?<\/style>/s, '')); queueMicrotask(() => { const i = answer(); this.on.click[0]({ target: { closest: () => ({ dataset: { i: String(i) } }) } }); }); } });
globalThis.document = { hidden: false, addEventListener() {}, body: node(), createElement: node, querySelectorAll: () => [] };
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { HandRows, ANSWER_MS, MOVE_MS } = await import(W + 'ui/hand-rows.js'), { Control } = await import(W + 'control.js');
const NOW = new Date('2026-12-23T23:30:00').getTime(), settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

const DOOR = { keyName: 'lock.front', ent: 'lock.front', type: 'read', order: 1, important: true, nameLabel: 'Front door', heading: 'Front door', modeKey: 'Unlocked', text: 'Unlocked: Front door', t: '2026-12-23T20:00:00Z' };
const GATE = { keyName: 'cover.g', ent: 'cover.g', type: 'port', order: 1, important: true, nameLabel: 'Garage', heading: 'Garage', modeKey: 'Open', text: 'Open: Garage', t: '2026-12-23T20:00:00Z' };
function run(t, { profile = 'alla', only = false, time = false, can, code, fails, connected = true } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: NOW }); made.length = 0; answer = () => 0;
  const states = { 'lock.front': { state: 'unlocked', attributes: { friendly_name: 'Front door lock', ...(code ? { code_format: 'number' } : {}) } }, 'cover.g': { state: 'open', attributes: { friendly_name: 'Garage', supported_features: 3 } } };
  const calls = [], said = [], drawn = [], k = { isConnected: true, isAdmin: () => false, _name: (e) => states[e].attributes.friendly_name, _stat: (e) => states[e], _interlockMedd() { said.push('not here'); },
    profileAllows: (e) => profile === 'alla' || (profile === 'barnvakt' && /^(light|fan|media_player)\./.test(e)), _fn: { only: () => only, profile: () => profile }, shadowRoot: { nodeType: 11, activeElement: null, appendChild() {}, querySelectorAll: () => [] } };
  k._hass = k._hassLive = { states, connected, can, callService: async (d, s, data) => { calls.push(`${d}.${s} ${data.entity_id}`); if (fails) throw fails; } };
  k._control = new Control(k); k._control.timeTravel = () => time; k._control.timeModule = () => null; k._control.receipt = (x, o = {}) => said.push(o.error ? '! ' + x : x) && (k.undo = o.undo);
  const r = new HandRows(k, (key) => drawn.push(key)), set = (id, state) => { states[id] = { ...states[id], state }; };
  return { r, k, calls, said, drawn, set, states };
}
const pass = (t, ms) => { for (; ms > 0; ms -= 500) t.mock.timers.tick(Math.min(ms, 500)); };   // timers that start new ones: half a second at a time
const has = (html, what) => new RegExp(`data-b="${what}"`).test(html);

test('yes locks the door with one question; the button works until the lock answers', async (t) => {
  const x = run(t); assert.ok(has(x.r.html(DOOR), 'hand')); assert.match(x.r.html(DOOR), /aria-label="Lock Front door"/);
  await x.r.press(DOOR); assert.equal(made.length, 1); assert.match(made[0], /Lock Front door\?/); assert.deepEqual(x.calls, ['lock.lock lock.front']);
  const busy = x.r.html(DOOR); assert.match(busy, /aria-busy="true"/); assert.match(busy, /aria-disabled="true"/); assert.match(busy, /Locking …/); assert.ok(!has(busy, 'paminn'));
  await x.r.press(DOOR); assert.equal(made.length, 1, 'a second press does nothing');
  x.set('lock.front', 'locking'); assert.deepEqual(x.r.keep([]).map((p) => [p.keyName, p.modeKey]), [['lock.front', 'Locking']], 'the row stays while it turns');
  x.set('lock.front', 'locked'); pass(t, 500); assert.deepEqual(x.said, ['Front door: Locked'], 'seen without the card drawing the panel'); assert.deepEqual(x.r.keep([DOOR]), []);
  pass(t, MOVE_MS * 2); assert.equal(x.said.length, 1);
});

test('no, Cancel and a door that was locked meanwhile send nothing', async (t) => {
  const x = run(t); answer = () => 1; await x.r.press(DOOR); assert.deepEqual(x.calls, []); assert.deepEqual(x.said, []); assert.deepEqual(x.drawn, ['h-lock.front']);
  answer = () => { x.set('lock.front', 'locked'); return 0; }; await x.r.press(DOOR); assert.deepEqual(x.calls, []); assert.deepEqual(x.said, ['Front door: Locked']);
  x.set('lock.front', 'unlocked'); answer = () => { x.set('lock.front', 'unavailable'); return 0; }; await x.r.press(DOOR); assert.deepEqual(x.calls, []); assert.equal(x.said.at(-1), 'Front door is not responding');
});

test('a lock that wants a code has no button of its own', async (t) => {
  const x = run(t, { code: true }); assert.ok(!has(x.r.html(DOOR), 'hand')); assert.ok(has(x.r.html(DOOR), 'paminn')); await x.r.press(DOOR); assert.equal(made.length, 0); assert.deepEqual(x.calls, []);
});

test('a lock that does not answer is told about after a quarter of a minute, and can be tried again', async (t) => {
  const x = run(t); await x.r.press(DOOR); pass(t, ANSWER_MS - 500); assert.deepEqual(x.said, []);
  pass(t, 500); assert.deepEqual(x.said, ['! Front door did not answer. It is not locked.']); assert.ok(has(x.r.html(DOOR), 'hand')); assert.doesNotMatch(x.r.html(DOOR), /aria-busy/);
  await x.r.press(DOOR); assert.equal(x.calls.length, 2); x.set('lock.front', 'unavailable'); pass(t, ANSWER_MS); assert.equal(x.said.at(-1), '! Front door is not responding');
});

test('a lock that says no, jams, or loses contact', async (t) => {
  const x = run(t, { fails: { code: 1, message: 'busy' } }); await x.r.press(DOOR); await settle(); assert.equal(x.said.length, 1); assert.match(x.said[0], /^! .*could not be controlled/); pass(t, MOVE_MS); assert.equal(x.said.length, 1, 'told once');
  t.mock.timers.reset(); const y = run(t); await y.r.press(DOOR); y.set('lock.front', 'jammed'); y.r.keep([DOOR]); assert.deepEqual(y.said, ['! Front door is jammed']);
  t.mock.timers.reset(); const z = run(t); await z.r.press(DOOR); z.k._hassLive.connected = false; pass(t, ANSWER_MS); assert.match(z.said[0], /Connection lost/);
});

test('a door that is unlocked again after it was locked is shown at once, with its button', async (t) => {
  const x = run(t); await x.r.press(DOOR); x.set('lock.front', 'locked'); x.r.keep([]); x.set('lock.front', 'unlocked');
  const again = { ...DOOR, t: new Date(NOW + 60e3).toISOString() }; assert.deepEqual(x.r.keep([again]), [again]); assert.ok(has(x.r.html(again), 'hand')); assert.equal(x.r.resting([again]).size, 0);
});

test('a gate may take its time, and one that turns back is not called silent', async (t) => {
  const x = run(t); await x.r.press(GATE); assert.deepEqual(x.calls, ['cover.close_cover cover.g']); x.set('cover.g', 'closing'); pass(t, ANSWER_MS + 20e3); assert.deepEqual(x.said, []);
  x.set('cover.g', 'closed'); assert.deepEqual(x.r.keep([GATE]), [], 'a list that is two seconds old does not bring it back'); pass(t, 1000); assert.deepEqual(x.said, ['Garage: Closed']);
  x.set('cover.g', 'open'); await x.r.press(GATE); x.set('cover.g', 'closing'); x.r.keep([]); x.set('cover.g', 'open'); pass(t, ANSWER_MS); assert.equal(x.said.at(-1), '! Garage is not closed. Check that the way is clear.');
  await x.r.press(GATE); x.set('cover.g', 'closing'); pass(t, MOVE_MS + 1000); assert.match(x.said.at(-1), /is not closed/, 'it does not wait for ever');
});

test('an ordinary user may lock; a child, the babysitter and a screen that only shows may not', async (t) => {
  const user = run(t); assert.equal(user.k.isAdmin(), false); assert.ok(has(user.r.html(DOOR), 'hand'));
  for (const o of [{ profile: 'barn' }, { profile: 'barnvakt' }, { only: true }, { time: true }, { can: { control: false } }, { connected: false }]) {
    t.mock.timers.reset(); const x = run(t, o); assert.ok(!has(x.r.html(DOOR), 'hand'), JSON.stringify(o)); assert.ok(!has(x.r.html(GATE), 'hand')); await x.r.press(DOOR); assert.equal(made.length, 0); assert.deepEqual(x.calls, []);
  }
  t.mock.timers.reset(); const x = run(t); answer = () => { x.k.profileAllows = () => false; return 0; }; await x.r.press(DOOR); assert.deepEqual(x.calls, [], 'the profile changed while the question was open'); assert.deepEqual(x.said, ['not here']);
  assert.ok(!has(x.r.html({ ...DOOR, other: true }), 'hand'), 'the car');
});

test('remind me later: the choices with their times, kept past midnight, taken back with Undo', async (t) => {
  kept.clear(); const x = run(t); await x.r.remind(DOOR); assert.match(made[0], /Remind me later/); assert.match(made[0], /In 1 hour · 00:30/); assert.match(made[0], /Tomorrow morning · 07:00/); assert.doesNotMatch(made[0], /This evening/);
  assert.equal(x.said[0], 'Reminds tomorrow at 00:30: Unlocked: Front door'); assert.deepEqual([...x.r.resting([DOOR])], ['lock.front']); assert.equal(x.r.note(['lock.front']), ' · 1 reminder tomorrow at 00:30');
  pass(t, 45 * 60e3); assert.equal(x.r.resting([DOOR]).size, 1); assert.equal(x.r.note(['lock.front']), ' · 1 reminder at 00:30'); assert.deepEqual(x.r.times(), [NOW + 3600e3]);
  x.k.undo(); assert.equal(x.r.resting([DOOR]).size, 0); answer = () => 0; await x.r.remind(DOOR); pass(t, 3600e3); assert.equal(x.r.resting([DOOR]).size, 0, 'the time has come');
});

test('Cancel sets no reminder, a locked door forgets it, and an alarm has no such button', async (t) => {
  kept.clear(); const x = run(t); answer = () => 2; await x.r.remind(DOOR); assert.equal(kept.size, 0); assert.deepEqual(x.said, []);
  answer = () => 1; await x.r.remind(DOOR); assert.equal(x.r.resting([DOOR]).size, 1); x.set('lock.front', 'locked'); assert.equal(x.r.resting([]).size, 0); assert.equal(kept.get('sg_paminn'), '{}');
  assert.equal(x.r.html({ keyName: 'binary_sensor.leak', ent: 'binary_sensor.leak', order: 0, text: 'Leak', nameLabel: 'Leak' }), '');
});

test('a reminder from before there were choices rests as it did', (t) => {
  const x = run(t); kept.set('sg_paminn', JSON.stringify({ 'lock.front': NOW + 1800e3, 'cover.g': NOW - 1 })); assert.deepEqual([...x.r.resting([DOOR, GATE])], ['lock.front']);
});
