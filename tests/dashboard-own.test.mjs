// A Home of one's own on the phone, guest mode, and the state of the home read from across the room.
import test from 'node:test';
import assert from 'node:assert/strict';
import { page, home, later, clean, ticks, body, count } from './dashboard-page.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { blocks, common } = await import(F + 'dashboard-own.js'), { choiceOf } = await import(F + 'dashboard-home.js');
const { hidesNow, hiddenHome, hiddenConf, hiddenOnes, homeNow, sentence, Says, share } = await import(F + 'dashboard-state.js');
const { theMode } = await import(F + 'idle-row.js');

const box = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, m }; };
/** Home Assistant's own store: one for each account, as in frontend/storage.py. */
const server = () => { const users = new Map(), asked = []; return { users, asked, down: false, ws(uid) { return async (m) => { asked.push([uid, m]); if (this.down) throw new Error('down'); if (m.type === 'frontend/set_user_data') { if (!users.has(uid)) users.set(uid, {}); users.get(uid)[m.key] = JSON.parse(JSON.stringify(m.value)); return null; } if (m.type === 'frontend/get_user_data') return { value: (users.get(uid) || {})[m.key] ?? null }; return {}; }; } }; };
const LAMPS = { 'light.k1': ['on', { friendly_name: 'Ceiling', brightness: 128, supported_color_modes: ['brightness'] }], 'light.k2': ['off', { friendly_name: 'Counter' }], 'light.b1': ['off', { friendly_name: 'Mirror' }], 'scene.cosy': ['2026-12-20T10:00:00Z', { friendly_name: 'Cosy', entity_id: ['light.k1'] }] };
const phone = (on = true) => { globalThis.innerWidth = on ? 390 : 1024; globalThis.innerHeight = on ? 844 : 768; };
const house = (S, uid, over = {}, more = {}) => home({ ...LAMPS, ...over }, { user: { id: uid, is_admin: false }, callWS: S.ws(uid), ...more });
const begin = (on = true) => { phone(on); globalThis.localStorage = box(); globalThis.sessionStorage = box(); return server(); };
const order = (k) => [...k._views.home.el.querySelector('.mine').childNodes].map((n) => n.className.split(' ').find((c) => ['house', 'state', 'agenda', 'people', 'cam', 'grp', 'tiles'].includes(c)));
const settle = async (k) => { for (let i = 0; i < 100 && !k._views.home.own; i++) await ticks(5); await ticks(); };
const press = async (k, own, id) => { const b = k._views.home.el.querySelectorAll('button').find((x) => x.dataset.own === own && (id === undefined || x.dataset.id === id)); assert.ok(b, `${own} ${id}`); b.click(); await ticks(); return b; };
const choose = async (k) => { await press(k, 'pick'); await settle(k); return k._views.home.own; };
const end = () => { clean(); phone(false); };
const view = async (k) => { for (let i = 0; i < 100 && !(k._views.home && k._views.home.house); i++) await ticks(5); await ticks(); };
test.afterEach((c) => { c.mock?.timers?.reset?.(); end(); });

test('the parts stand in the chosen order, and rows that follow each other share a card', () => {
  assert.deepEqual(blocks([{ id: 'house' }, { id: 'state' }, { id: 'locks' }, { id: 'light.a' }, { id: 'music' }, { id: 'bus' }, { id: 'room:x' }, { id: 'vacuum.q' }]).map((b) => b.k), ['house', 'state', 'tiles', 'rows']);
  assert.equal(blocks([{ id: 'house' }])[0].k, 'state', 'the state of the home cannot be left out');
  assert.equal(choiceOf(null), null); assert.equal(choiceOf({ items: 'x' }), null); assert.deepEqual(choiceOf({ items: ['house', { id: 'house' }, 4, { id: 'light.a', name: 'A' }] }), [{ id: 'house' }, { id: 'light.a', name: 'A' }]);
});

test('a home where nobody has chosen is as before, and fetches nothing more', async () => {
  const S = begin(), k = await page(house(S, 'a')); await ticks(50); const v = k._views.home;
  assert.equal(v.own, undefined); assert.equal(v.el.querySelector('.mine'), null); assert.equal(S.asked.filter(([, m]) => m.type === 'frontend/get_user_data').length, 1); assert.ok(v.el.querySelector('.pick')); assert.equal(v.el.querySelector('.left').querySelector('.house'), v.$('.house')); end();
  const T = begin(false), w = await page(house(T, 'wall')); await ticks(50); assert.equal(T.asked.filter(([, m]) => /user_data/.test(m.type)).length, 0, 'the tablet never asks'); assert.equal(w._views.home.el.querySelector('.pick'), null); end();
});

test('a choice is saved for the account, moves with the buttons, and is there on the next phone but not on the wall', async () => {
  const S = begin(); let k = await page(house(S, 'a')); const own = await choose(k); assert.equal(own.open, true); assert.equal(k._views.home.el.querySelector('.mine'), null, 'nothing has been chosen yet');
  await press(k, 'add', 'light.k1'); await press(k, 'add', 'room:bath'); await press(k, 'add', 'scene.cosy'); for (let i = 0; i < 30; i++) await press(k, 'up', 'light.k1'); await press(k, 'away', 'house');
  const saved = S.users.get('a').windowlit_home.items; assert.equal(saved[0].id, 'light.k1'); assert.equal(saved[0].name, 'Ceiling'); assert.ok(!saved.some((x) => x.id === 'house')); assert.ok(saved.some((x) => x.id === 'scene.cosy'));
  assert.equal(order(k)[0], 'grp'); assert.match(k.text('.mine'), /Ceiling.*50\s?%/); const at = k.shadowRoot.activeElement; assert.ok(at && at.dataset.own, 'the keyboard keeps a place in the list'); end();
  globalThis.localStorage = box(); phone(); k = await page(house(S, 'a')); await settle(k); assert.equal(order(k)[0], 'grp', 'another phone'); assert.ok(!order(k).includes('house')); assert.ok(k._views.home.$('.left').querySelector('.house'), 'the house is still there for the rooms'); end();
  phone(false); k = await page(house(S, 'a')); await ticks(50); assert.equal(k._views.home.el.querySelector('.mine'), null, 'the wall keeps everyone\'s Home'); end();
});

test('the way back to the standard, with Undo', async () => {
  const S = begin(); S.users.set('a', { windowlit_home: { v: 1, items: ['state', 'light.k1'] } }); const k = await page(house(S, 'a')); await settle(k); assert.deepEqual(order(k), ['state']); await choose(k);
  await press(k, 'reset'); assert.equal(S.users.get('a').windowlit_home, null); assert.equal(k._views.home.el.querySelector('.mine'), null); const l = k._views.home.$('.left').childNodes.map((n) => n.className), r = k._views.home.$('.right').childNodes.map((n) => n.className.split(' ').at(-1)); assert.deepEqual(l, ['time', 'house', 'modes', 'clean', 'agenda', 'tiles']); assert.deepEqual(r.slice(0, 6), ['back', 'state', 'visit', 'people', 'hides', 'cam']);
  k._views.home.el.querySelector('.told').querySelector('button').onclick(); await ticks(); assert.equal(S.users.get('a').windowlit_home.items.length, 2); assert.deepEqual(order(k), ['state']); end();
});

test('two accounts on the same screen: each has its own, and nothing is saved for the other', async () => {
  const S = begin(); S.users.set('a', { windowlit_home: { v: 1, items: ['light.k1', 'state'] } }); S.users.set('b', { windowlit_home: { v: 1, items: ['state', 'house', 'scene.cosy'] } });
  const k = await page(house(S, 'a')); await settle(k); assert.deepEqual(order(k), ['grp', 'state']); const own = await choose(k); assert.equal(own.open, true);
  await k.next(house(S, 'b')); await ticks(50); assert.equal(own.open, false, 'the other one\'s list is closed'); assert.deepEqual(order(k), ['state', 'house', 'grp']); assert.doesNotMatch(k.text('.mine'), /Ceiling/);
  let release; const h = house(S, 'b'), ws = h.callWS; h.callWS = (m) => (m.type === 'frontend/set_user_data' ? new Promise((r) => { release = () => r(ws(m)); }) : ws(m)); await k.next(h); await choose(k); await press(k, 'away', 'scene.cosy');
  await k.next(house(S, 'c')); await ticks(50); assert.equal(k._views.home.el.querySelector('.mine'), null, 'c has chosen nothing'); release(); await ticks(50); assert.equal(k._views.home.el.querySelector('.mine'), null, 'a late answer to b changes nothing for c');
  assert.equal(S.users.get('c'), undefined); assert.equal(S.users.get('a').windowlit_home.items[0], 'light.k1'); assert.equal(JSON.parse(localStorage.getItem('windowlit-home:a')).items[0].id, 'light.k1'); assert.equal(localStorage.getItem('windowlit-home:c'), null); end();
});

test('what has been removed from Home Assistant says so, and stays until someone takes it away', async () => {
  const S = begin(); S.users.set('a', { windowlit_home: { v: 1, items: ['state', { id: 'light.gone', name: 'Old lamp' }, { id: 'room:cellar', name: 'Cellar' }, 'light.k2'] } }); const k = await page(house(S, 'a')); await settle(k);
  assert.match(k.text('.state'), /Old lamp\s*Not in Home Assistant/); assert.match(k.text('.state'), /Cellar\s*Not in the home any more/); assert.equal(k._views.home.el.querySelectorAll('[data-id="light.gone"]').length, 0, 'nothing to press');
  await k.next(later(k.hass, { 'light.k2': null })); assert.match(k.text('.state'), /light k2|k2/); assert.equal(S.users.get('a').windowlit_home.items.length, 4, 'nothing is taken away by itself');
  await choose(k); await press(k, 'away', 'light.gone'); assert.equal(S.users.get('a').windowlit_home.items.length, 3); assert.doesNotMatch(k.text('.state'), /Old lamp/); end();
});

test('a save that fails is said, stays on the screen, and can be tried again', async () => {
  const S = begin(), k = await page(house(S, 'fails')); const own = await choose(k); S.down = true; await press(k, 'add', 'light.k1'); assert.equal(own.failed, true); assert.match(own.dialog.querySelector('.told').textContent, /Could not be saved/); assert.match(k.text('.mine'), /Ceiling/); assert.equal(localStorage.getItem('windowlit-home:fails'), null, 'not kept as if it had been saved');
  k.shown = Date.now() + 1e6; k.redraw(); await ticks(); assert.match(k.text('.mine'), /Ceiling/, 'the old answer does not take it away'); own.dialog.close(); await ticks(); assert.match(k.text('.say'), /Could not be saved/);
  S.down = false; k.$('.say').querySelector('button').onclick(); await ticks(); assert.equal(own.failed, false); assert.ok(S.users.get('fails').windowlit_home.items.some((x) => x.id === 'light.k1')); assert.ok(localStorage.getItem('windowlit-home:fails')); k.say(''); end();
});

test('a lamp, a room and a scene do what they say; what needs someone goes first and cannot be left out', async () => {
  const S = begin(); S.users.set('a', { windowlit_home: { v: 1, items: ['light.k2', 'house', 'state', 'scene.cosy', 'room:bath'] } }); const k = await page(house(S, 'a')); await settle(k); assert.deepEqual(order(k), ['grp', 'house', 'state']);
  await press(k, 'sw', 'light.k2'); await press(k, 'scene', 'scene.cosy'); const c = k.hass.calls; assert.deepEqual(c[0].slice(0, 2), ['light', 'turn_on']); assert.deepEqual(c[0][3].entity_id, ['light.k2']); assert.deepEqual(c[1].slice(0, 2), ['scene', 'turn_on']);
  let opened = ''; k._views.home.house.openRoom = (id) => { opened = id; }; await press(k, 'room', 'room:bath'); assert.equal(opened, 'bath');
  const pic = k._views.home.$('.house'); let moved = 0; const put = pic.parentNode.removeChild; pic.parentNode.removeChild = function (n) { if (n === pic) moved++; return put.call(this, n); };
  await k.next(later(k.hass, { 'lock.front': ['unlocked', { friendly_name: 'Front door' }], 'light.k2': ['on', { friendly_name: 'Counter' }] })); assert.deepEqual(order(k), ['state', 'grp', 'house']); assert.equal(moved, 0, 'the picture of the house stays where it is'); assert.match(k.text('.state'), /Front door is unlocked/); assert.ok(k._views.home.el.querySelector('[data-act=lock]')); k.say(''); end();
});

const GUEST = { 'input_boolean.guest_mode': ['on', { friendly_name: 'Guest mode' }] }, PRIVATE = { 'camera.yard': ['idle', { friendly_name: 'Yard camera', entity_picture: '/c' }], 'person.eva': ['home', { friendly_name: 'Eva', user_id: 'eva' }], 'calendar.family': ['off', { friendly_name: 'Family' }], 'sensor.lock_b': ['4', { device_class: 'battery', unit_of_measurement: '%', friendly_name: 'Front door lock battery' }] };
const REG = { entities: { 'lock.front': { device_id: 'L' }, 'sensor.lock_b': { device_id: 'L' } }, devices: { L: { name: 'Front door lock' } } }, CONF = { camera: 'camera.yard', calendars: ['calendar.family'], locks: [{ entity: 'lock.front', name: 'Front door' }], persons: ['person.eva'], energy: { power: 'sensor.w' } };

test('guest mode: no locks, cameras, calendars, people or history; the switch is the home\'s own', async () => {
  const S = begin(false), h = house(S, 'wall', { ...GUEST, ...PRIVATE, 'lock.front': ['unlocked', { friendly_name: 'Front door' }], 'sensor.w': ['300', { unit_of_measurement: 'W' }] }, REG), k = await page(h, CONF);
  const all = k.text('.dash'); assert.doesNotMatch(all, /Front door|Yard|Eva|Family|Lock now|unlocked/); assert.match(all, /Nothing to take care of/); assert.match(all, /Locks are not shown in guest mode/); assert.doesNotMatch(all, /Everything is calm/); assert.match(all, /does not protect/);
  assert.equal(k.shadowRoot.querySelectorAll('[data-tab]').length, 3, 'More has the history'); assert.equal(k.$('[data-act=electricity]'), null); assert.equal(k.$('.cam').hidden, true); assert.ok(k._views.home.house.config.image.hide.includes('open_3d'), 'the 3D view has the locks'); assert.equal(k.hass.states['lock.front'], undefined); assert.equal(k.$('.ham').hidden, false, 'the way out'); assert.equal(k.$('[data-hides]'), null, 'nobody lives behind the account of the wall');
  let out = 0; const on = (ev) => { out++; }; body.addEventListener('hass-more-info', on); k.go('more'); await ticks(); assert.equal(k.tab, 'home');
  await k.next(later(h, { 'input_boolean.guest_mode': ['off'] })); await view(k); assert.match(k.text('.dash'), /Front door is unlocked/); assert.equal(k.shadowRoot.querySelectorAll('[data-tab]').length, 4); assert.equal(k.$('.hides').textContent, ''); body.removeEventListener('hass-more-info', on); end();
});

test('an alarm is always shown to guests, on every tab', async () => {
  const S = begin(false), h = house(S, 'wall', { ...GUEST, ...PRIVATE }, REG), k = await page(h, CONF, '#rooms'); await k.next(later(h, { 'binary_sensor.smoke': ['on', { device_class: 'smoke', friendly_name: 'Smoke alarm' }] })); for (let i = 0; i < 50 && !k._views.home; i++) await ticks(5); await ticks();
  assert.equal(k.tab, 'home'); assert.match(k.text('.state'), /Alarm: Smoke alarm/); assert.equal(k.$('.state').querySelector('[data-more]'), null, 'and it does not lead to the history'); assert.match(k.text('nav'), /!/); end();
});

test('an alarm on the device of a camera is still an alarm, and a silent one is still told about', () => {
  const h = home({ ...GUEST, 'camera.x': ['idle'], 'binary_sensor.co': ['unavailable', { device_class: 'carbon_monoxide', friendly_name: 'CO alarm' }], 'binary_sensor.seen': ['on', { device_class: 'motion' }] }, { entities: { 'camera.x': { device_id: 'c' }, 'binary_sensor.co': { device_id: 'c' }, 'binary_sensor.seen': { device_id: 'c' } } });
  const gone = hiddenOnes(h); assert.ok(gone.has('binary_sensor.seen')); assert.ok(!gone.has('binary_sensor.co')); assert.equal(homeNow(hiddenHome(h, 'guest'), hiddenConf(h, {}, 'guest')).urgent[0].name, 'CO alarm');
});

test('one who lives in the home can see everything on their own phone, until the mode is turned on the next time', async () => {
  const S = begin(), h = house(S, 'eva', { ...GUEST, ...PRIVATE }, REG), k = await page(h, CONF); assert.doesNotMatch(k.text('.state'), /Front door/); assert.equal(k._views.home.el.querySelector('.pick'), null);
  k.$('[data-hides]').click(); await view(k); assert.match(k.text('.state'), /Front door/); assert.match(k.text('.hides'), /because you live here/);
  await k.next(later(h, { 'input_boolean.guest_mode': ['on', {}, '2026-12-23T22:00:00.000Z'] })); await view(k); assert.doesNotMatch(k.text('.state'), /Front door/, 'a new evening'); end();
});

test('babysitter mode: whether it is locked is seen, and nothing can be changed', async () => {
  const S = begin(false), h = house(S, 'wall', { ...PRIVATE, 'input_boolean.barnvaktslage': ['on'], 'lock.front': ['unlocked', { friendly_name: 'Front door' }] }, REG), k = await page(h, CONF);
  assert.match(k.text('.state'), /Front door is unlocked/); assert.equal(k.$('[data-act=lock]'), null); assert.equal(k.$('.state').querySelector('[data-more]'), null); assert.equal(k.hass.states['lock.front'], undefined, 'the rooms do not get it'); assert.doesNotMatch(k.text('.dash'), /Eva|Family|Yard/); assert.match(k.text('.hides'), /Babysitter/); end();
});

test('a switch that gives no answer does not end guest mode', () => {
  const on = home(GUEST), gone = home({ 'input_boolean.guest_mode': ['unavailable'] }), off = home({ 'input_boolean.guest_mode': ['off'] }); assert.equal(hidesNow(on, {}), 'guest'); assert.equal(hidesNow(gone, {}, 'guest'), 'guest'); assert.equal(hidesNow(gone, {}), ''); assert.equal(hidesNow(off, {}, 'guest'), '');
  assert.equal(hidesNow(home({ 'binary_sensor.party': ['on'] }), { guest: 'binary_sensor.party' }), 'guest'); assert.equal(hidesNow(home({ 'input_boolean.party': ['on'] }), {}), '');
});

const coarse = (on) => { const was = globalThis.matchMedia; globalThis.matchMedia = (q) => ({ matches: on && /coarse/.test(q), addEventListener() {} }); return () => { globalThis.matchMedia = was; }; };
async function wall(c, h, conf = {}) { const k = await page(h, conf); c.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: Date.now() }); k.touched = k.woke = 0; k.born = Date.now(); k._look(); return k; }

test('a minute without a touch: one headline and one line; a press brings the page back and does nothing else', async (c) => {
  const back = coarse(true), S = begin(false), k = await wall(c, house(S, 'wall')); c.mock.timers.tick(50e3); assert.ok(!k.asleep); c.mock.timers.tick(11e3); assert.equal(k.asleep, true); assert.equal(k.far.open, true); assert.equal(k.far.querySelector('b').textContent, 'Everything is calm'); assert.match(k.far.querySelector('.l').textContent, /^\d\d:\d\d · All 2 locks and doors answer\.$/); assert.equal(k.far.querySelectorAll('b,.l').length, 2);
  const n = k.hass.calls.length, tab = k.tab; k.far.querySelector('button').click(); assert.equal(k.asleep, false); assert.equal(k.far.open, false); assert.equal(k.hass.calls.length, n); assert.equal(k.tab, tab);
  let stopped = 0; k._still({ detail: 1, stopPropagation: () => stopped++, preventDefault() {} }); assert.equal(stopped, 1, 'a second press of the same hand hits nothing'); c.mock.timers.tick(500); k._still({ detail: 1, stopPropagation: () => stopped++, preventDefault() {} }); assert.equal(stopped, 1);
  c.mock.timers.tick(58e3); assert.equal(k.asleep, false); c.mock.timers.tick(3e3); assert.equal(k.asleep, true, 'a new minute'); let key = 0; k.far.dispatchEvent({ type: 'keydown', key: 'a', preventDefault: () => key++ }); assert.equal(k.asleep, false); assert.equal(key, 1); c.mock.timers.reset(); end(); back();
});

test('from across the room: an alarm is said at once, lost contact too, and the screensaver has the same sentence', async (c) => {
  const back = coarse(true), S = begin(false), h = house(S, 'wall'), k = await wall(c, h); c.mock.timers.tick(61e3); const open = later(h, { 'binary_sensor.d': ['on', { device_class: 'door', friendly_name: 'Terrace door' }] }); k.hass = open; k.redraw(false); const at = k.far.querySelector('b').textContent, line = k.far.querySelector('.l').textContent; assert.equal(at, 'Terrace door is open');
  share({}); const V = { k: { _config: {}, _fn: null }, cctvList: [] }; V.k._hass = open; V.say = new Says().take(open); let m = theMode(V); assert.equal(m.text, at); assert.ok(line.endsWith(m.more)); assert.equal(m.level, 'warning');
  const fire = later(open, { 'binary_sensor.smoke': ['on', { device_class: 'smoke', friendly_name: 'Smoke alarm' }] }); k.hass = fire; k.redraw(false); assert.equal(k.asleep, true); assert.equal(k.far.querySelector('b').textContent, 'Alarm: Smoke alarm'); assert.ok(k.far.classList.contains('alert')); assert.match(k.far.querySelector('.told').textContent, /Alarm/);
  V.k._hass = fire; V.k._alarm = { now: [{ id: 'binary_sensor.smoke', type: 'Smoke' }] }; V.say = new Says().take(fire); m = theMode(V); assert.equal(m.text, 'Alarm: Smoke alarm'); assert.equal(m.level, 'alarm'); k.hass = { connected: false }; assert.equal(k.far.querySelector('b').textContent, 'No connection to Home Assistant'); c.mock.timers.reset(); end(); back();
});

test('never on a phone, not with a mouse, and not when it is turned off', async (c) => {
  let back = coarse(true); const S = begin(true); let k = await wall(c, house(S, 'a'), { far: true }); c.mock.timers.tick(200e3); assert.ok(!k.asleep); c.mock.timers.reset(); clean(); globalThis.innerWidth = 844; globalThis.innerHeight = 390; k = await wall(c, house(S, 'a')); c.mock.timers.tick(200e3); assert.ok(!k.asleep, 'lying down'); c.mock.timers.reset(); clean();
  phone(false); k = await wall(c, house(S, 'a'), { far: false }); c.mock.timers.tick(200e3); assert.ok(!k.asleep); c.mock.timers.reset(); clean(); back(); back = coarse(false); k = await wall(c, house(S, 'a')); c.mock.timers.tick(200e3); assert.ok(!k.asleep, 'a mouse'); c.mock.timers.reset(); end(); back();
});

test('the screensaver in guest mode names no lock, and says nothing of doors when that is turned off by hand', () => {
  begin(false); const h = home({ ...GUEST, 'lock.front': ['unlocked', { friendly_name: 'Front door' }] }), V = { k: { _hass: h, _config: {}, _fn: null }, cctvList: [{ type: 'person', nameLabel: 'Yard' }], say: new Says().take(h) }; const m = theMode(V); assert.equal(m.text, 'Nothing to take care of'); assert.doesNotMatch(m.text + m.more, /Front door|Yard/);
  const o = home({ 'lock.front': ['unlocked', { friendly_name: 'Front door' }] }); assert.equal(theMode({ k: { _hass: o, _config: { vila_isOpen: false }, _fn: null }, say: new Says().take(o) }), null);
});

test('nothing is left behind when the card goes away', async () => { const n = count.on, S = begin(); S.users.set('a', { windowlit_home: { v: 1, items: ['state', 'light.k1'] } }); const w = globalThis.on ? Object.values(globalThis.on).reduce((a, s) => a + s.size, 0) : 0; const k = await page(house(S, 'a')); await settle(k); clean(); assert.equal(Object.values(globalThis.on).reduce((a, s) => a + s.size, 0), w); assert.ok(count.on >= n); end(); });

test('the settings: guest mode, babysitter mode and the large text are chosen there, and empty takes them away', async () => {
  begin(false); await import(F + 'dashboard-editor.js'); const e = document.createElement('windowlit-dashboard-editor'); let got = null; e.addEventListener('config-changed', (ev) => { got = ev.detail.config; }); e.setConfig({ type: 'x' }); e.hass = home(GUEST); body.appendChild(e); await ticks();
  const far = e.shadowRoot.querySelectorAll('select').find((s) => s.dataset.k === 'far'), change = (v) => { far.value = v; for (const f of far.on.change) f({ target: far }); }; change('no'); assert.deepEqual(got, { type: 'x', far: false }); change('yes'); assert.equal(got.far, true); change(''); assert.ok(!('far' in got));
  for (const k of ['guest', 'childGuard_entity']) { const f = e.forms.get(k); assert.ok(f, k); f._heard({ stopPropagation() {}, detail: { value: { v: 'input_boolean.party' } } }); assert.equal(got[k], 'input_boolean.party'); e.forms.get(k)._heard({ stopPropagation() {}, detail: { value: {} } }); assert.ok(!(k in got)); }
});
