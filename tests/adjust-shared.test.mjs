// "Adjust light" in a home without the helper input_text.sg_justera: every screen shows the same, also after a reload. Two screens at once, a new scene, and a storage that is silent or says no.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'test' }, configurable: true });   // each screen is a browser of its own: no lock is shared
const { Adjust } = await import('../custom_components/windowlit/www/windowlit/fn/adjust.js');
const KEY = 'fam_adjusted_light', HELPER = 'input_text.sg_justera', T1 = '2026-12-26T10:00:00+00:00', T2 = '2026-12-26T18:30:00+00:00';
const copy = (v) => (v == null ? null : structuredClone(v)), DESK = { id: 'a', light: ['light.desk'] }, SOFA = { id: 'b', light: ['light.sofa'] };
// Advance both the store's debounce clock and its timers. Let pending imports
// and promise continuations finish before the next timer becomes eligible.
await import('../custom_components/windowlit/www/windowlit/datasource.js');
let timers;
test.beforeEach(t => {
  timers = t.mock.timers;
  timers.enable({ apis: ['Date', 'setTimeout'], now: Date.UTC(2026, 11, 26, 12) });
});
const turn = () => new Promise(resolve => setImmediate(resolve));
async function wait(ms) {
  await turn();
  for (let left = ms; left > 0; left -= 5) { timers.tick(Math.min(5, left)); await turn(); }
}
async function until(f, what) {
  for (let n = 0; n < 500; n++) { if (f()) return; await wait(5); }
  assert.fail('never: ' + what);
}
const quiet = async (f) => { const { warn } = console; console.warn = () => {}; try { return await f(); } finally { console.warn = warn; } };

/** Home Assistant with Windowlit, as websocket.py and store.py answer: the lamps, the scene, one saved value with a version, and who follows it. */
class Home {
  constructor(extra = {}) {
    this.states = { 'light.desk': { state: 'on', attributes: { brightness: 100 } }, 'light.sofa': { state: 'on', attributes: { brightness: 200 } }, 'scene.cosy': { state: T1, attributes: {} }, ...extra };
    this.value = null; this.n = 0; this.writes = 0; this.conflicts = 0; this.follows = new Set(); this.services = [];
  }
  answer() { return { value: copy(this.value), exists: this.value !== null, version: String(this.n) }; }
  put(v) { this.value = copy(v); this.n++; this.writes++; for (const cb of [...this.follows]) setTimeout(() => this.follows.has(cb) && cb(this.answer()), 1); }
  scene(t) { this.states = { ...this.states, 'scene.cosy': { state: t, attributes: {} } }; for (const s of Object.values(this.states)) if (s.attributes.brightness) s.attributes.brightness = 100; }
  async ask(m, user) {
    await this.before?.(m);
    if (m.type === 'windowlit/read') return m.key === KEY ? this.answer() : { value: null, exists: false, version: '0' };
    if (m.type === 'frontend/get_system_data') return { value: null };
    if (m.type !== 'windowlit/write') throw Object.assign(new Error('?'), { code: 'unknown_command' });
    assert.equal(m.key, KEY);
    if (this.full) throw Object.assign(new Error('the disk is full'), { code: 'not_saved' });
    if (user === 'looks') throw Object.assign(new Error('This account may only read'), { code: 'unauthorized' });
    if (m.version !== String(this.n)) { this.conflicts++; throw Object.assign(new Error('changed'), { code: 'conflict' }); }
    this.put(m.value); return {};
  }
  screen(user = 'family') {
    const home = this, s = { said: [], drawn: 0 };
    const h = { get states() { return s.late || home.states; }, config: { state: 'RUNNING' }, callWS: (m) => home.ask(copy(m), user), callService: async (d, a, x) => { home.services.push([d, a, x]); home.states[x.entity_id] = { state: x.value, attributes: {} }; },
      connection: { addEventListener() {}, removeEventListener() {}, subscribeMessage: async (cb, m) => { assert.equal(m.key, KEY); home.follows.add(cb); setTimeout(() => home.follows.has(cb) && cb(home.answer()), 1); return () => home.follows.delete(cb); } } };
    s.k = { _hass: h, _data: { roomGroups: [] }, _message: (t) => s.said.push(t), _call: async (d, a, e, x) => { if (user === 'looks') return false; home.states[e].attributes.brightness = x.brightness; return true; } };
    s.a = new Adjust(s.k, { changed: () => { s.drawn++; } }); s.of = (g) => { s.a.koll(); return s.a.of(g); }; s.of(DESK); return s;
  }
}

test('what the phone chose is on the tablet too, and is still there when the page is loaded again', async () => {
  const home = new Home(), phone = home.screen(), tablet = home.screen(); await until(() => home.follows.size === 2 && tablet.drawn, 'both subscribed'); const drawn = tablet.drawn;
  phone.a.assign(DESK, 10); phone.a.assign(DESK, 20); assert.equal(home.states['light.desk'].attributes.brightness, 120);
  await until(() => tablet.of(DESK) === 20, 'the tablet says 20 %'); assert.ok(tablet.drawn > drawn, 'and draws it without waiting for a lamp to change'); assert.equal(home.writes, 1, 'a slider that is pulled is saved once');
  const again = home.screen(); await until(() => again.of(DESK) === 20, 'after a reload'); assert.deepEqual(phone.said, []);
  tablet.a.assign(DESK, 0); assert.equal(home.states['light.desk'].attributes.brightness, 100, 'back to what the scene gave'); await until(() => phone.of(DESK) === 0, 'reset'); assert.deepEqual(home.value, { t: T1, v: {} });
});
test('two screens at the same moment: both rooms are kept, also when one saves in the middle of the other', async () => {
  const home = new Home(), phone = home.screen(), tablet = home.screen(); await wait(10);
  phone.a.assign(DESK, 20); tablet.a.assign(SOFA, -30); await until(() => [phone, tablet].every((s) => s.of(DESK) === 20 && s.of(SOFA) === -30), 'both on both');
  let once = true; home.before = (m) => { if (m.type === 'windowlit/write' && once) { once = false; home.put({ t: T1, v: { ...home.value.v, 'light.sofa': 40 } }); } };   // a third screen, between the reading and the saving
  phone.a.assign(DESK, -10); await until(() => home.value.v['light.desk'] === -10, 'saved'); assert.equal(home.conflicts, 1); assert.deepEqual(home.value.v, { 'light.desk': -10, 'light.sofa': 40 });
  await until(() => [phone, tablet].every((s) => s.of(DESK) === -10 && s.of(SOFA) === 40), 'and all screens agree');
});
test('the same lamp from two screens: they agree on the last one', async () => {
  const home = new Home(), phone = home.screen(), tablet = home.screen(); await wait(10);
  phone.a.assign(DESK, 20); await wait(20); tablet.a.assign(DESK, -20); await until(() => home.writes === 2, 'both saved'); await wait(10);
  assert.deepEqual([phone.of(DESK), tablet.of(DESK), home.value.v['light.desk']], [-20, -20, -20]); assert.equal(home.states['light.desk'].attributes.brightness, 80, 'from the 100 of the scene');
});
test('another scene: what was chosen before it no longer counts, saved or on its way', async () => {
  const home = new Home(), phone = home.screen(), tablet = home.screen(); await wait(10);
  phone.a.assign(DESK, 20); await until(() => tablet.of(DESK) === 20, 'shared');
  home.scene(T2); assert.deepEqual([phone.of(DESK), tablet.of(DESK)], [0, 0]); const again = home.screen(); await wait(20); assert.equal(again.of(DESK), 0, 'after a reload too');
  phone.a.assign(SOFA, 10); await until(() => tablet.of(SOFA) === 10, 'the new scene is adjusted'); assert.deepEqual(home.value, { t: T2, v: { 'light.sofa': 10 } });
  const writes = home.writes; tablet.a.assign(DESK, 30); home.scene('2026-12-26T19:00:00+00:00'); await wait(320); assert.equal(home.writes, writes, 'the scene came first: nothing about the one before is saved'); assert.equal(tablet.of(DESK), 0);
});
test('a screen that hears of the choice before it hears of the scene shows it when the scene comes', async () => {
  const home = new Home(), tablet = home.screen(); await wait(10); tablet.late = { ...home.states };
  home.scene(T2); const phone = home.screen(); await wait(10); phone.a.assign(DESK, 20); await until(() => home.value, 'saved'); await wait(10); assert.equal(tablet.of(DESK), 0);
  tablet.late = null; assert.equal(tablet.of(DESK), 20);
});
test('a storage that never answers: the lamp follows, the choice stays on the screen, it is said once and saved when there is an answer', (t) => quiet(async () => {
  const home = new Home(), phone = home.screen(); await wait(10);
  const pending = []; home.before = () => new Promise(resolve => pending.push(resolve));
  phone.a.assign(DESK, 20); assert.equal(home.states['light.desk'].attributes.brightness, 120); assert.equal(phone.of(DESK), 20);
  t.mock.timers.tick(250); await turn(); assert.ok(pending.length, 'it was asked'); assert.deepEqual(phone.said, []); t.mock.timers.tick(10e3); await turn(); assert.deepEqual(phone.said, ['Could not save in HA. Try again.']); assert.equal(phone.of(DESK), 20);
  t.mock.timers.tick(30e3); await turn(); t.mock.timers.tick(10e3); await turn(); assert.equal(phone.said.length, 1, 'said once'); phone.a.assign(DESK, 30); assert.equal(home.states['light.desk'].attributes.brightness, 130);
  home.before = null; for (const resolve of pending) resolve(); await until(() => home.value?.v['light.desk'] === 30 && !phone.a.shared.saving, 'recovered'); assert.deepEqual(home.value, { t: T1, v: { 'light.desk': 30 } }); assert.equal(phone.of(DESK), 30);
}));
test('a full disk is told; an account that may only look saves nothing and is asked no more', () => quiet(async () => {
  const home = new Home(), phone = home.screen(); home.full = true; phone.a.assign(DESK, 20); await until(() => phone.said.length, 'told'); assert.equal(phone.of(DESK), 20); assert.equal(home.value, null);
  home.full = false; phone.a.assign(DESK, 10); await until(() => home.value, 'saved with the next'); assert.deepEqual(home.value.v, { 'light.desk': 10 });
  const other = new Home(), guest = other.screen('looks'); let asked = 0; other.before = (m) => { if (m.type === 'windowlit/write') asked++; }; guest.a.assign(DESK, 20); await wait(320); guest.a.assign(DESK, 30); await wait(320);
  assert.equal(other.value, null); assert.ok(asked <= 1); assert.equal(guest.of(DESK), 0, 'the lamp said no, so nothing is adjusted'); assert.ok(!guest.said.includes('Could not save in HA. Try again.'));
}));
test('damaged or foreign values never reach a lamp', async () => {
  for (const v of [5, 'x', [], { t: T1 }, { t: T1, v: null }, { t: T1, v: [30] }, { t: T1, v: { 'light.desk': 200, 'light.sofa': '20', 'lock.door': 20 } }, { t: T1, v: { 'light.desk': 15 } }]) {
    const home = new Home(); home.value = v; const s = home.screen(); await wait(5); assert.deepEqual([s.of(DESK), s.of(SOFA), s.a.eo], [0, 0, {}], JSON.stringify(v));
  }
});
test('the helper goes first: with it nothing is read from or saved in the storage', async () => {
  const home = new Home({ [HELPER]: { state: '', attributes: {} } }); home.value = { t: T1, v: { 'light.desk': 50 } }; home.before = () => assert.fail('asked');
  const phone = home.screen(), tablet = home.screen(); phone.a.assign(DESK, 20); await wait(320); assert.equal(tablet.of(DESK), 20); assert.equal(home.follows.size, 0); assert.equal(home.services.length, 1); assert.equal(home.services[0][2].entity_id, HELPER);
});
test('a card that is taken away stops listening, but what was just chosen is saved', async () => {
  const home = new Home(), phone = home.screen(); await wait(10); assert.equal(home.follows.size, 1); phone.a.assign(DESK, 20); phone.a.stop(); assert.equal(home.follows.size, 0); await until(() => home.value, 'saved');
  phone.of(DESK); await wait(10); assert.equal(home.follows.size, 1, 'shown again'); assert.equal(phone.of(DESK), 20);
});
test('an example home asks for nothing, and everybody in the home may save the key', () => {
  const home = new Home(), s = home.screen(); home.before = () => assert.fail('asked'); s.a.stop(); s.k._hass = { demo: true, states: home.states, callWS: () => assert.fail('asked') }; s.a.shared = null; s.a.assign(DESK, 20); assert.equal(s.of(DESK), 20);
  const rules = readFileSync(new URL('../custom_components/windowlit/const.py', import.meta.url), 'utf8'), open = [...rules.matchAll(/\("(\w+)", "alla"\)/g)].map((m) => m[1]); assert.ok(open.some((p) => KEY.startsWith(p)));
  assert.match(readFileSync(new URL('../custom_components/windowlit/websocket.py', import.meta.url), 'utf8'), /async def _write[\s\S]{0,120}if _only_looks\(connection\.user\):\s+raise NotAllowed/);
});
