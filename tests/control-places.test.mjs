import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
// Who may control what from a screen: every place that calls Home Assistant, what stops a guest, a child, a babysitter and a screen that only shows, and a no from Home Assistant in words.
// What Home Assistant itself refuses an account is asked of the real thing in produkt/prov/prov_roles.py.
const { El, home, kinds } = await import('./dashboard-page.mjs');
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), F = W.href + 'fn/', store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
delete kinds['windowlit-quick-card']; await import(F + 'quick-card.js'); const Quick = kinds['windowlit-quick-card'];
const S = await import(F + 'send.js'), { Control } = await import(F + 'control.js'), { RoomList } = await import(F + 'dashboard-rooms.js'), { SceneDim } = await import(F + 'dashboard-scene.js'), { Adjust } = await import(F + 'adjust.js'), { why } = await import(F + 'lang.js'), HOME = await import(F + 'dashboard-home.js');
const wait = (ms = 5) => new Promise((r) => setTimeout(r, ms));

// ---------- the list of places ----------
// Every place where a service, a script or an event can go out, and what stands before it. A new one makes this red: send it through send.js or control.js instead, or write here what stops it.
const PLACES = {
  'fn/send.js': [2, 'the guard of the quick card, the dashboard and the light card'],
  'fn/control.js': [2, 'the guard of the 3D card: blocked() first, and callService is looked for before it is used'],
  'fn/house-proposals.js': [1, 'the card while a proposal is open: takes the way out away'],
  'fn/adjust.js': [2, 'the text helper with the adjusted light: only from assign(), which asks the guard about the lamps first'],
  'fn/time.js': [4, 'time travel: takes the way out away'],
  'fn/quick-render.js': [2, 'a picture is drawn: takes the way out away'],
  'fn/idle-row.js': [1, 'the forecast: asks for an answer, moves nothing'],
  'fn/robots.js': [1, 'where the vacuum is: asks for an answer, moves nothing'],
  'fn/system/price-list.js': [1, 'the prices: asks for an answer, moves nothing'],
  'fn/plan-ask.js': [1, 'a wish and the drawing for the AI the person chose: only an administrator gets the button, and the words above it say what is sent. Asks for an answer, moves nothing'],
  'fn/plan-photo.js': [1, 'a picture of the floor plan for the AI the person chose: only an administrator gets the button, and only after a yes. Asks for an answer, moves nothing'],
  'fn/security.js': [1, 'reads the word in the history of a lock'],
  'datasource.js': [1, 'the Zigbee map: only an administrator gets the button'],
  'datasource/demo.js': [2, 'the example home: nothing real'],
  'datasource/mqtt.js': [1, 'a home without Home Assistant: has a switch of its own for control'],
  'plants/windowlit-plant-map.js': [1, "asks the user's own phone where it is"],
};
const WAY = /\bcallService\b|["']call_service["']|["'](?:execute_script|fire_event)["']|callApi\(\s*["'](?:post|put|delete)["']\s*,\s*["'`](?:services|events)/gi;
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}])\/\/.*$/gm, '$1');
const files = (dir = '') => readdirSync(new URL(dir, W), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(dir + d.name + '/') : /\.m?js$/.test(d.name) && !/\.min\.js$/.test(d.name) ? [dir + d.name] : []));
const places = (all) => Object.fromEntries(Object.entries(all).map(([f, s]) => [f, (strip(s).match(WAY) || []).length]).filter(([, n]) => n));
const code = Object.fromEntries(files().map((f) => [f, readFileSync(new URL(f, W), 'utf8')]));

test('every place that can send something to Home Assistant is on the list, with what stands before it', () => {
  assert.ok(Object.keys(code).length > 250); assert.deepEqual(places(code), Object.fromEntries(Object.entries(PLACES).map(([f, [n]]) => [f, n])));
});
test('a new place without a guard is seen, also one in the 3D card, in a new file and in another way of writing', () => {
  const before = places(code), add = (f, s) => assert.notDeepEqual(places({ ...code, [f]: (code[f] || '') + '\n' + s }), before, s);
  add('windowlit-card.js', 'this._hass.callService("lock", "unlock", {});'); add('fn/new-view.js', 'const { callService } = h;'); add('fn/dashboard-more.js', 'h.callWS({ type: "call_service", domain: "lock" });');
  add('fn/quick-card.js', 'h["callService"]("lock", "unlock");'); add('fn/quick-card.js', 'h.callApi("POST", "services/lock/unlock");'); add('fn/clip.js', "h.callWS({ type: 'execute_script' });");
});
test('the places that only ask do ask for an answer, and the lists of kinds are those of the 3D card', () => {
  for (const f of ['fn/idle-row.js', 'fn/robots.js', 'fn/system/price-list.js']) assert.match(code[f], /type: "call_service"[^\n]*return_response: true/, f);
  const of = (n) => JSON.parse(new RegExp(`const ${n} = (\\[.*?\\]);`).exec(code['functions.js'])[1]); assert.deepEqual(S.SITTER_DOMAINS, of('CHILD_GUARD_DOMAINS')); assert.deepEqual(S.CHILD_DOMAINS, of('KID_DOMAINS'));
});

// ---------- the table: screen by thing ----------
const THINGS = { 'lock.door': ['locked'], 'cover.garage': ['closed', { device_class: 'garage' }], 'cover.what': ['closed'], 'alarm_control_panel.home': ['armed_away'], 'scene.leave': ['unknown', { entity_id: ['light.k1', 'lock.door'] }],
  'cover.blind': ['open', { device_class: 'blind' }], 'climate.hall': ['heat'], 'scene.cosy': ['unknown', { entity_id: ['light.k1'] }], 'fan.hall': ['off'], 'light.k1': ['on', { brightness: 100 }], 'light.kid': ['on', { brightness: 100 }] };
const GUARDED = Object.keys(THINGS).slice(0, 5), ROOMS = [{ id: 'kitchen', nameLabel: 'Kitchen', lights: ['light.k1'] }, { id: 'kid', nameLabel: 'Nursery', lights: ['light.kid'] }];
/** screen: what is saved for this screen; null = a screen that has never shown the 3D card. */
function hass(screen, over = {}, more = {}) {
  if (screen) store.sg_hus_skarm_id = 'sabcdefg1'; else delete store.sg_hus_skarm_id; delete store.sg_hus_skarmar_cache;
  const h = home({ ...THINGS, ...over }, { user: { id: 'wall' } }); h.connection = { addEventListener() {}, removeEventListener() {}, subscribeMessage: async () => () => {} }; h.asked = 0;
  h.callWS = async (m) => { if (!/read|get_system_data/.test(m.type)) return null; if (m.key === 'sg_hus_skarmar') h.asked++; const value = { standard: {}, displays: { sabcdefg1: screen } }; return { exists: true, value }; };
  return Object.assign(h, more);
}
const GUEST = { 'input_boolean.guest_mode': ['on', { friendly_name: 'Guest mode' }] }, SITTER = { 'input_boolean.barnvaktslage': ['on', { friendly_name: 'Babysitter mode' }] };
const SCREENS = {
  'an ordinary screen': [null, {}, Object.keys(THINGS)],
  'only shows': [{ read: { only: true } }, {}, []],
  Child: [{ profile: 'barn', room: ['kid'] }, {}, ['light.kid']],
  Babysitter: [{ profile: 'barnvakt' }, {}, ['fan.hall', 'light.k1', 'light.kid']],
  'guest mode': [null, GUEST, Object.keys(THINGS).filter((e) => !GUARDED.includes(e))],
  'babysitter mode': [null, SITTER, Object.keys(THINGS).filter((e) => !GUARDED.includes(e))],
};
for (const [name, [screen, over, may]] of Object.entries(SCREENS)) test(`${name}: what goes out from the views without the 3D card`, async () => {
  const h = hass(screen, over), got = [];
  for (const e of Object.keys(THINGS)) {
    h.calls.length = 0; let no = ''; try { await S.send(h, e.split('.')[0], 'turn_on', { entity_id: e }, undefined, { rooms: ROOMS }); } catch (err) { no = err.message; assert.equal(err.code, 'this_screen'); }
    assert.equal(h.calls.length, no ? 0 : 1, e); if (no) assert.match(no, /^(This screen only shows the house|An adult controls this|Locks, cameras and gates are not|Guest mode is on|Babysitter mode is on)/); else got.push(e);
  }
  assert.deepEqual(got, may); assert.ok(h.asked <= 1, 'the settings are asked for once');
});
test('an ordinary screen asks nothing first: the call goes out in the same moment', () => { const h = hass(null); S.send(h, 'light', 'turn_on', { entity_id: 'light.k1' }); assert.equal(h.calls.length, 1); assert.equal(h.asked, 0); });
test('one thing that is not allowed stops the whole call, also when it stands in the target', async () => {
  await assert.rejects(S.send(hass({ profile: 'barn', room: ['kid'] }), 'light', 'turn_off', {}, { entity_id: ['light.kid', 'light.k1'] }, { rooms: ROOMS }), /An adult/);
  await assert.rejects(S.send(hass({ profile: 'barn', room: ['kid'] }), 'light', 'turn_off', { entity_id: 'light.kid' }), /An adult/, 'the rooms are not known: nothing is let through');
});
test('guest mode does not stop somebody who lives there, and what the dashboard already knows counts', async () => {
  const mine = { 'person.a': ['home', { user_id: 'wall' }] }, h = hass(null, { ...GUEST, ...mine }); await S.send(h, 'lock', 'lock', { entity_id: 'lock.door' }); assert.equal(h.calls.length, 1);
  assert.match(S.mayNot(h, ['lock.door'], { hides: 'guest' }), /Guest mode/); assert.equal(S.mayNot(hass(null, GUEST), ['lock.door'], { hides: '' }), '');
});
test('settings that cannot be read: what the 3D card last read on this screen counts', async () => {
  const h = hass({ read: { only: true } }); store.sg_hus_skarmar_cache = JSON.stringify({ displays: { sabcdefg1: { read: { only: true } } } }); h.callWS = async () => { throw new Error('gone'); };
  await assert.rejects(S.send(h, 'light', 'turn_on', { entity_id: 'light.k1' }), /only shows/); assert.equal(h.calls.length, 0);
});

// ---------- the views ----------
const NO = () => Promise.reject(Object.assign(new Error('Unauthorized'), { code: 'home_assistant_error' }));   // word for word what 2026.12.3 answers a read-only account
const quick = (h) => { const said = [], k = Object.create(Quick.prototype), ark = { hidden: true }; Object.defineProperty(k, 'shadowRoot', { value: { querySelector: () => ark } });
  return Object.assign(k, { _h: h, _c: { actions: [] }, said, ark, drawn: 0, _receipt: (x) => { if (x) said.push(x); }, _about() {}, _draw() { this.drawn++; }, _sureOff: (e, n, f, go) => go(true), _every: () => ROOMS, _L: {} }); };
test('the words of a no', () => { assert.equal(why(new Error('Unauthorized')), 'your Home Assistant account may not do this'); });
test('quick card: a no to a button, a lamp, a slider and a room is told, and nothing is shown as done', async () => {
  const h = hass(null, {}, { callService: NO }), k = quick(h);
  k._act({ entity: 'fan.hall' }, { toggle: true, turnedOn: false }, 'Fan', true); assert.equal(k._over.want, true); await wait(); clearTimeout(k._replyT); assert.equal(k._over, null, 'the button goes back'); assert.match(k.said.at(-1), /Fan: your Home Assistant account may not/);
  await k._lampAct('light.k1', false, null, true); assert.match(k.said.at(-1), /account may not/); assert.equal(k.ark._again, true); k.ark._again = false;
  await k._lampAct('light.k1', true, 40); assert.match(k.said.at(-1), /Could not dim/); assert.equal(k.ark._again, true, 'the slider is drawn from the state again');
  k._act({ entity: 'lock.door', direct: true, confirm: false }, {}, 'Door', true, undefined, 'unlock'); await wait(); assert.match(k.said.at(-1), /Could not change Door: your Home/);
});
test('quick card: a script that the account may not run is not called started, and one that may is', async () => {
  const run = async (h) => { const k = quick(h); k._act({ entity: 'script.evening' }, { run: true }, 'Evening', true); await wait(20); return k.said.at(-1); }, own = { services: { script: { evening: {} } } }, st = { 'script.evening': ['off'] };
  assert.match(await run(hass(null, st, { ...own, callService: NO })), /Could not run Evening: your Home/); const h = hass(null, st, own); assert.equal(await run(h), 'Evening started.'); assert.deepEqual(h.calls[0].slice(0, 2), ['script', 'evening']);
  const older = hass(null, st); await run(older); assert.deepEqual(older.calls[0].slice(0, 2), ['script', 'turn_on'], 'a script with another id than its service');
  const long = hass(null, st, { ...own, callService: () => new Promise(() => {}) }); await S.runScript(long, 'script.evening', {}, 10);
  await assert.rejects(S.runScript(hass({ read: { only: true } }, st, own), 'script.evening'), /only shows/);
});
test('dashboard: a no to a room, a scene slider and a lock is told, and the button goes back', async () => {
  const h = hass(null, {}, { callService: NO }), said = [], on = { hass: () => h, hides: () => '', lost: () => false, say: (x) => said.push(x), redraw() {}, before() {} };
  const L = new RoomList(on); L.list = [{ id: 'kitchen', name: 'Kitchen', on: 0, usable: ['light.k1'] }]; await L.toggle('kitchen'); assert.equal(L.pending.size, 0); assert.match(said.at(-1), /Kitchen: your Home/); L.closed(); L.leave();
  const D = new SceneDim(on); D.x = { entity: 'scene.cosy', at: 1, name: 'Cosy', dim: ['light.k1'], level: 40 }; D.d = { key: D.key(), v: 80, sent: 0 }; await D.push(); assert.equal(D.d, null); assert.match(said.at(-1), /Cosy: your Home/);
  const V = Object.create(HOME.open({ config: {}, hass: h, addEventListener() {} }).constructor.prototype); Object.assign(V, { card: { hass: h, hides: '', redraw() {} }, pending: new Map([['lock.door', { timer: 0 }]]), say: (x) => said.push(x) });
  await V.call('lock', 'lock', 'lock.door'); assert.equal(V.pending.size, 0); assert.match(said.at(-1), /said no: your Home/);
});

// ---------- the 3D card ----------
function threeD(h, extra = {}) {
  const said = [], k = { _hass: h, _hassLive: h, isConnected: true, _config: {}, _data: {}, _name: (e) => e, _stat: (e) => h.states[e], profileAllows: () => true, _interlockMedd: () => said.push('blocked'), ...extra };
  const C = k._control = new Control(k); C.receipt = (x) => said.push(x); k._call = (d, s, e, x) => C.service(d, s, e, x); return { k, C, said };
}
test('3D card: a lamp that Home Assistant refuses says why and not that it did not answer', async (t) => {
  t.mock.method(console, 'warn', () => {}); const { C, said } = threeD(hass(null, {}, { callService: NO })); await C.toggle('fan.hall'); assert.equal(C.waiting.size, 0); assert.match(said.at(-1), /^fan\.hall could not be controlled: your Home Assistant account may not do this\.$/);
});
test('3D card: guest mode leaves locks, gates, alarms and scenes with them alone; not for those who live there, nor with everything shown', async () => {
  for (const e of GUARDED) { const h = hass(null, GUEST), { C, said } = threeD(h); assert.equal(await C.service(e.split('.')[0], 'x', e, undefined, { asked: true }), false, e); assert.equal(h.calls.length, 0); assert.equal(said.at(-1), 'Guest mode is on'); }
  const go = async (h, extra) => { await threeD(h, extra).C.service('lock', 'lock', 'lock.door', undefined, { asked: true }); return h.calls.length; };
  assert.equal(await go(hass(null, { ...GUEST, 'person.a': ['home', { user_id: 'wall' }] })), 1); assert.equal(await go(hass(null, GUEST), { _fn: { only: () => false, fullTo: Date.now() + 1e4 } }), 1);
  assert.equal(await go(hass(null, GUEST), { _config: { guest: 'input_boolean.other' } }), 1, 'another switch is chosen'); const l = hass(null, GUEST); await threeD(l).C.service('light', 'turn_on', 'light.k1'); assert.equal(l.calls.length, 1);
});
test('3D card: the adjusted light writes nothing on a screen that only shows or on a child\'s', () => {
  const of = (extra) => { const h = hass(null, { 'input_text.sg_justera': ['{}'] }), { k, said } = threeD(h, extra); new Adjust(k).assign({ light: ['light.k1'] }, 10); return [h.calls.length, said.length]; };
  assert.deepEqual(of({ _fn: { only: () => true } }), [0, 1]); assert.deepEqual(of({ profileAllows: () => false }), [0, 1]); assert.ok(of({})[0] >= 1);
});
