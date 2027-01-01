// Something happens at home, in the corner of the 3D view: event-view.js together with the real choice of features (functions.js) and the real doorbell (idle.js).
// Elements are compared as true or false: a failing test would otherwise write out the whole page for minutes.
// The clock, the page and the pictures are made here. How it looks is not tried: no layout.
import test, { afterEach, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { El, body, count } from './dashboard-page.mjs';
const store = new Map(); globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.screen ??= { width: 1280, height: 800 }; El.prototype.matches = function (s) { return s !== ':hover' && this.fits(s); };
globalThis.Image = class extends El { constructor() { super(); this.tag = 'img'; count.images.push(this); } };
const W = '../custom_components/windowlit/www/windowlit/', load = (f) => import(W + f);
const { Features, FEATURES } = await load('functions.js'), V = await load('fn/event-view.js'), { chosenEvents, MOST } = await load('fn/event-list.js'), { alarmList } = await load('fn/alarm.js');

const GATE = 'cover.garage', CAR = 'device_tracker.car', BOX = 'binary_sensor.porch_parcel', BELL = 'binary_sensor.door_visitor', NOW = new Date(2027, 0, 4, 14, 0, 0).getTime();
const CAMS = ['camera.garage', 'camera.drive', 'camera.porch', 'camera.door'], EVENTS = [{ kind: 'gate', id: GATE, camera: CAMS[0] }, { kind: 'car', id: CAR, camera: CAMS[1] }, { kind: 'parcel', id: BOX, camera: CAMS[2] }];
const st = (e, state, a = {}) => ({ entity_id: e, state, attributes: a, last_changed: new Date(NOW - 6e4).toISOString() });
const home = (over = {}) => {
  const s = { [GATE]: st(GATE, 'closed', { friendly_name: 'Garage', device_class: 'garage' }), [CAR]: st(CAR, 'not_home', { friendly_name: 'The Volvo' }), [BOX]: st(BOX, 'off', { friendly_name: 'Porch parcel' }), [BELL]: st(BELL, 'off') };
  for (const c of CAMS) s[c] = st(c, 'idle', { friendly_name: c.slice(7), entity_picture: `/api/camera_proxy/${c}?token=1` });
  for (const [e, v] of Object.entries(over)) if (v === null) delete s[e]; else s[e] = typeof v === 'string' ? { ...(s[e] || st(e, v)), state: v } : { ...st(e, 'on'), ...s[e], ...v };
  return { language: 'en', locale: { language: 'en' }, states: s, entities: { [CAMS[3]]: { entity_id: CAMS[3], device_id: 'd' }, [BELL]: { entity_id: BELL, device_id: 'd', translation_key: 'visitor' } }, devices: {}, user: { id: 'u', is_admin: false } };
};
const open = [];
/** A card on one screen: the parts of it that the view asks, and nothing else. Not an administrator: a tablet has an account of its own. */
async function card({ events = EVENTS, over = {}, config = {}, features = { idle: true }, admin = false, profile } = {}) {
  const k = new El(); k.tag = 'windowlit-card'; body.append(k); const root = k.attachShadow(), kort = new El(), ram = new El(), panel = new El(); kort.className = 'kort'; ram.className = 'ram'; panel.className = 'panel'; panel.hidden = true; root.append(kort); kort.append(ram); ram.append(panel);
  const canvas = new El(); ram.append(canvas); const h = home(over);
  Object.assign(k, { _hass: h, _hassLive: h, _config: { features, ...config, ...(profile && { profile }) }, _data: { roomGroups: [], room: [], openings: [], entityList: {} }, _scen: {}, _card: kort, _frame_el: ram, _panel: panel, _canvas: canvas, _sheet: { v: null }, _timeT: null, _visible: true, _alarm: { now: [] }, _mode: { activeOnes: () => [], swap: async () => false },
    isAdmin: () => admin, _name: (e) => e, _withoutMotion: () => true, _drawNow() {}, _entPoint: () => null, _flyToEnt() {}, isConnectedNow: true, _childMode: () => k._fn.profile() === 'barn', _sitterMode: () => k._fn.profile() === 'barnvakt', profileAllows: (e) => k._fn.isAllowed(e) });
  store.clear(); if (events) store.set('sg_hus_skarmar_cache', JSON.stringify({ standard: {}, displays: {}, events })); store.set('sg_hus_skarm_id', 'screen1'); store.set('sg_hus_skarm_typ', 'computer');
  const F = (k._fn = new Features(k)), get = F._fetch.bind(F); F.sysLib = { shows: () => true }; F.files = []; F._fetch = (id) => { F.files.push(id); return get(id); };
  F.active = ((was) => (id) => ['event-view', 'idle'].includes(id) && was(id))(F.active.bind(F));   // the other features draw a house that is not here
  F.floors = () => {}; await F.apply(); open.push(k);
  k.next = async (more) => { const n = { ...k._hassLive, states: { ...k._hassLive.states } }; for (const [e, v] of Object.entries(more)) n.states[e] = typeof v === 'string' ? { ...(n.states[e] || st(e, v)), state: v } : v; k._hass = k._hassLive = n; k._alarm.now = alarmList(n); F.update(n); await tick(); };
  k.el = () => root.querySelector('.sgev'); k.rows = () => (!k.el() || k.el().hidden ? [] : k.el().querySelectorAll('li').map((x) => x.textContent)); k.shown = () => { const b = k.el()?.querySelector('button'); return b && !k.el().hidden && !b.hidden ? b : null; };
  k.note = () => k.shown()?.querySelector('.sgev-n').textContent; k.close = () => k.el().querySelector('button').click();
  return k;
}
const tick = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); }, pass = async (s) => { for (let i = 0; i < s; i++) { mock.timers.tick(1000); await tick(); } };
const asked = () => count.images.filter((x) => x.src).map((x) => /camera\.\w+/.exec(x.src)[0]), last = () => count.images.at(-1), arrives = async (img = last()) => { img.onload(); await tick(); };
const hide = async (on) => { document.hidden = on; document.dispatchEvent({ type: 'visibilitychange' }); await tick(); };
beforeEach(() => { count.images.length = 0; document.hidden = false; mock.timers.enable({ apis: ['Date', 'setInterval', 'setTimeout'], now: NOW }); });
afterEach(() => { for (const k of open.splice(0)) { k._fn.haltAll(); k.remove(); } mock.timers.reset(); document.hidden = false; });

test('three things at once: one picture, the gate first, and a line for each for as long as it is so', async () => {
  const k = await card(); assert.deepEqual([!!k.shown(), k.rows()], [false, []]);
  await k.next({ [GATE]: 'open', [CAR]: 'home', [BOX]: 'on' });
  assert.deepEqual(asked(), ['camera.garage'], 'one camera and one picture'); assert.equal(k.note(), 'Loading …'); assert.deepEqual(k.rows(), ['Garage is open', 'The Volvo came home', 'A parcel lies outside']);
  await arrives(); assert.equal(k.note(), ''); assert.ok(k.shown().querySelector('img') === last(), 'the picture that was fetched is the one that is shown'); assert.equal(last().alt, 'Camera image from garage');
  await pass(14); assert.ok(k.shown()); await pass(1); assert.equal(!!k.shown(), false, '15 seconds'); assert.equal(k.rows().length, 3, 'the lines stay'); assert.ok(asked().every((x) => x === 'camera.garage'), 'the other two do not come afterwards');
  const n = count.images.length; await pass(60); assert.equal(count.images.length, n, 'nothing more is fetched');
  await k.next({ [BOX]: 'off' }); assert.deepEqual(k.rows(), ['Garage is open', 'The Volvo came home']); await k.next({ [GATE]: 'closed' }); assert.deepEqual(k.rows(), ['The Volvo came home']);
  await pass(9 * 60); assert.deepEqual(k.rows(), [], 'a car that stands at home is no news after ten minutes'); assert.equal(k.el().hidden, true);
});

test('the house is drawn once more when a line or the picture comes or goes, so that its signs make room, and not every second', async () => {
  const k = await card(); let n = 0; k._drawNow = () => n++; await pass(3); assert.equal(n, 0); await k.next({ [GATE]: 'open' }); assert.equal(n, 1); await pass(5); assert.equal(n, 1);
  k.close(); assert.equal(n, 2, 'the picture is gone and the line is left'); await k.next({ [GATE]: 'closed' }); assert.equal(n, 3); await pass(5); assert.equal(n, 3);
});

test('a more important thing takes over the picture, a less important one does not', async () => {
  const k = await card(); await k.next({ [BOX]: 'on' }); await pass(5); await k.next({ [GATE]: 'open' }); assert.equal(asked().at(-1), 'camera.garage'); assert.equal(k.shown().getAttribute('aria-label'), 'Close the picture from garage');
  await k.next({ [CAR]: 'home' }); assert.equal(asked().at(-1), 'camera.garage'); await pass(14); assert.ok(k.shown()); await pass(1); assert.equal(!!k.shown(), false);
});

test('one tap closes the picture, the line stays, and the same thing does not open it again', async () => {
  const k = await card(); await k.next({ [GATE]: 'open' }); const b = k.shown(); b.focus(); k.close(); assert.equal(!!k.shown(), false); assert.deepEqual(k.rows(), ['Garage is open']);
  assert.ok(k.shadowRoot.activeElement === k._canvas, 'the keyboard goes back to the house'); assert.equal(count.images[0].src, '', 'what was being fetched is dropped');
  await k.next({ [GATE]: 'open' }); await pass(20); assert.equal(!!k.shown(), false); await k.next({ [GATE]: 'closed' }); await k.next({ [GATE]: 'open' }); assert.ok(k.shown(), 'the next time it opens');
});

test('the doorbell in the middle: it has the screen to itself, and the picture does not come back', async () => {
  const k = await card(); await k.next({ [GATE]: 'open' }); await arrives(); assert.ok(k.shown());
  await k.next({ [BELL]: 'on' }); assert.ok(k._fn.activeOnes.get('idle').ring, 'the real doorbell is shown'); assert.equal(k.el().hidden, true); assert.deepEqual([!!k.shown(), k.rows()], [false, []]);
  await k.next({ [CAR]: 'home' }); assert.equal(!!k.shown(), false, 'nothing new over it either'); const n = asked().filter((x) => x !== 'camera.door').length; await pass(5); assert.equal(asked().filter((x) => x !== 'camera.door').length, n);
  k._fn.activeOnes.get('idle').closeRing(); await pass(1); assert.deepEqual(k.rows(), ['Garage is open', 'The Volvo came home'], 'the lines are back'); assert.equal(!!k.shown(), false);
  const both = await card(); await both.next({ [BELL]: 'on', [GATE]: 'open' }); assert.equal(!!both.shown(), false, 'at the same moment the doorbell goes first');
});

test('a warning, an open sheet or panel, a question, Time travel, a walk, a photo and work in the house go first', async () => {
  const set = { sheet: [(k) => { k._sheet.v = { id: 'x' }; }, (k) => { k._sheet.v = null; }], panel: [(k) => { k._panel.hidden = false; }, (k) => { k._panel.hidden = true; }], time: [(k) => { k._timeT = NOW; }, (k) => { k._timeT = null; }], walk: [(k) => { k._gaOn = true; }, (k) => { k._gaOn = false; }],
    move: [(k) => { k._mode.activeOnes = () => [{ id: 'placera-lampor' }]; }, (k) => { k._mode.activeOnes = () => []; }], rest: [(k) => { k._rest = {}; }, (k) => { k._rest = null; }], photo: [(k) => { k._fn.activeOnes.set('photo', { hiddenOnes: [] }); }, (k) => { k._fn.activeOnes.delete('photo'); }], question: [(k) => { const d = document.createElement('dialog'); d.setAttribute('open', ''); k.shadowRoot.append(d); }, (k) => k.shadowRoot.querySelector('dialog').remove()] };
  for (const [what, [on, off]] of Object.entries(set)) {
    const k = await card(); await k.next({ [GATE]: 'open' }); assert.ok(k.shown(), what); on(k); await pass(1); assert.deepEqual([!!k.shown(), k.rows()], [false, []], what); await k.next({ [CAR]: 'home' }); assert.equal(!!k.shown(), false, what);
    off(k); await pass(1); assert.equal(!!k.shown(), false, `${what}: not afterwards`); await k.next({}); assert.ok(k.rows().includes('Garage is open'), what);
  }
  const k = await card(); await k.next({ [GATE]: 'open' }); await k.next({ 'binary_sensor.smoke': st('binary_sensor.smoke', 'on', { device_class: 'smoke' }) }); assert.equal(k._alarm.now.length, 1); assert.deepEqual([!!k.shown(), k.rows()], [false, []]);
  const wide = await card(); wide._card.className = 'kort sgdator'; wide._sheet.v = { id: 'koll' }; await wide.next({ [GATE]: 'open' }); assert.ok(wide.shown(), 'on a computer the list stands beside the picture'); wide._panel.hidden = false; await pass(1); assert.equal(!!wide.shown(), false, 'but a box over the house does not');
  const layer = await card(); layer._mode.activeOnes = () => [{ id: 'nat-wifi' }]; await layer.next({ [GATE]: 'open' }); assert.ok(layer.shown(), 'a layer is no work');
});

test('a guest in the middle: it is gone at once, and says nothing when the guest has left', async () => {
  for (const mode of ['input_boolean.guest_mode', 'input_boolean.babysitter']) {
    const k = await card(); await k.next({ [GATE]: 'open' }); await arrives(); await k.next({ [mode]: 'on' }); assert.deepEqual([!!k.shown(), k.rows(), !!k.el().querySelector('img')], [false, [], false], mode);
    const n = count.images.length; await k.next({ [CAR]: 'home', [BOX]: 'on' }); await pass(20); assert.equal(count.images.length, n, 'nothing is fetched'); assert.deepEqual(k.rows(), []);
    await k.next({ [mode]: 'off' }); assert.equal(!!k.shown(), false); assert.deepEqual(k.rows(), ['Garage is open', 'A parcel lies outside'], 'what is so now, and not who came while the guest was here');
  }
});

test('a child and a babysitter have none of it, and a shared screen is as at the doorbell', async () => {
  for (const profile of ['barn', 'barnvakt']) { const k = await card({ profile }); await k.next({ [GATE]: 'open' }); assert.equal(!!k.el(), false, profile); assert.ok(!k._fn.files.includes('event-view'), 'not even the file'); }
  const wall = await card({ config: { panel: 'wall' } }); await wall.next({ [GATE]: 'open' }); assert.ok(wall.shown()); await wall.next({ [BELL]: 'on' }); assert.ok(wall._fn.activeOnes.get('idle').ringEl.querySelector('img'), 'the doorbell shows its picture there too');
});

test('a camera that does not answer: it says so, asks again calmly, and the line is there all the time', async () => {
  const k = await card(); await k.next({ [GATE]: 'open' }); assert.equal(k.note(), 'Loading …'); last().onerror(); assert.equal(k.note(), 'The camera is not responding'); assert.equal(count.images.length, 1);
  await pass(2); assert.equal(count.images.length, 1); await pass(1); assert.equal(count.images.length, 2); await arrives(); assert.equal(k.note(), '', 'it came back');
  await pass(3); assert.equal(count.images.length, 3); assert.ok(k.shown().querySelector('img'), 'the last picture stays while the next is on its way'); last().onerror(); assert.equal(!!k.shown().querySelector('img'), false, 'but not when the camera has stopped'); assert.equal(k.note(), 'The camera is not responding');
  k._fn.haltAll(); const slow = await card(); count.images.length = 0; await slow.next({ [GATE]: 'open' }); const first = last(); await pass(7); assert.equal(count.images.length, 1, 'one at a time'); await pass(1); assert.equal(slow.note(), 'The camera is not responding'); assert.equal(first.src, ''); assert.equal(first.onload, null, 'an answer that comes too late changes nothing'); assert.deepEqual(slow.rows(), ['Garage is open']);
  slow._fn.haltAll(); const dead = await card({ over: { 'camera.garage': 'unavailable' } }); count.images.length = 0; await dead.next({ [GATE]: 'open' }); assert.equal(dead.note(), 'The camera is not responding'); await pass(20); assert.equal(count.images.length, 0); assert.equal(!!dead.shown(), false);
});

test('a page that is loaded again shows what is so, and no picture', async () => {
  const k = await card({ over: { [GATE]: 'open', [CAR]: 'home', [BOX]: 'on' } }); assert.equal(!!k.shown(), false); assert.deepEqual(k.rows(), ['Garage is open', 'A parcel lies outside'], 'nobody here saw the car come'); await k.next({}); await pass(20); assert.equal(count.images.length, 0);
  await k.next({ [GATE]: 'unavailable' }); assert.deepEqual(k.rows(), ['A parcel lies outside']); await k.next({ [GATE]: 'open' }); assert.equal(!!k.shown(), false, 'back from silence is not that it opened'); await k.next({ [GATE]: 'closed' }); await k.next({ [GATE]: 'open' }); assert.ok(k.shown());
});

test('nothing is fetched while the page is hidden or the card is out of sight, and nothing is played afterwards', async () => {
  const k = await card(); await k.next({ [GATE]: 'open' }); await arrives(); await hide(true); assert.equal(!!k.shown(), false); const n = count.images.length; await pass(30); await k.next({ [CAR]: 'home' }); assert.equal(count.images.length, n);
  await hide(false); assert.equal(!!k.shown(), false); assert.deepEqual(k.rows(), ['Garage is open']); k._visible = false; await k.next({ [GATE]: 'closed' }); await k.next({ [GATE]: 'open' }); assert.equal(count.images.length, n); assert.equal(!!k.shown(), false);
});

test('when the card is closed nothing is left', async () => {
  const ears = () => document.on.visibilitychange?.size || 0, before = ears(), k = await card({ features: { idle: false } }); await k.next({ [GATE]: 'open' }); const img = last(); k._fn.haltAll(); assert.equal(!!k.el(), false); assert.ok(!k.shadowRoot.querySelector('style')); assert.equal(img.src, ''); assert.equal(img.onload, null);
  const n = count.images.length; await pass(60); await hide(true); await hide(false); assert.equal(count.images.length, n, 'no clock and no ear is left'); assert.equal(ears(), before);
  const late = await card(); const v = late._fn.activeOnes.get('event-view'); v.update(); late._fn.haltAll(); await tick(); assert.equal(!!late.el(), false, 'an update that was under way'); assert.equal(v.timer, 0);
});

test('a home without the choice fetches no new file and has nothing new on the page', async () => {
  for (const events of [null, [], 'x', {}]) {
    const k = await card({ events }); await k.next({ [GATE]: 'open', [CAR]: 'home', [BOX]: 'on' }); assert.deepEqual(k._fn.files, ['idle'], JSON.stringify(events)); assert.equal(!!k.el(), false); assert.equal(count.images.length, 0); assert.equal(k._fn.finns('event-view'), false, 'no switch for it either');
  }
  const k = await card(); assert.deepEqual(k._fn.files.sort(), ['event-view', 'idle']); k._fn.data.events = []; await k._fn.apply(); assert.equal(!!k.el(), false, 'the choice is taken away');
  const off = await card({ features: { 'event-view': false, idle: true } }); await off.next({ [GATE]: 'open' }); assert.equal(!!off.el(), false, 'one screen can leave it out'); assert.ok(FEATURES.find((f) => f.id === 'event-view'));
});

test('without a camera there is only the line, and what is written is as the home says it', async () => {
  const k = await card({ events: EVENTS.map((x) => ({ ...x, camera: null })) }); await k.next({ [GATE]: 'open' }); assert.equal(!!k.shown(), false); assert.deepEqual(k.rows(), ['Garage is open']); await pass(5); assert.equal(count.images.length, 0);
  const gone = await card({ over: { 'camera.garage': null, [GATE]: { attributes: { friendly_name: '<b>Port & "co"' } } } }); await gone.next({ [GATE]: 'open' }); assert.equal(!!gone.shown(), false, 'a camera that is no longer there'); assert.deepEqual(gone.rows(), ['<b>Port & "co" is open']);
  const not = await card(); not.profileAllows = (e) => e !== CAMS[0]; await not.next({ [GATE]: 'open' }); assert.equal(!!not.shown(), false, 'a camera that this screen may not see'); assert.deepEqual(not.rows(), ['Garage is open']);
  const many = await card({ events: [1, 2, 3, 4].map((n) => ({ kind: 'gate', id: `cover.g${n}` })), over: Object.fromEntries([1, 2, 3, 4].map((n) => [`cover.g${n}`, st(`cover.g${n}`, 'open', { friendly_name: 'Gate ' + n })])) }); await many.next({}); assert.deepEqual(many.rows(), ['Gate 1 is open', 'Gate 2 is open', '2 more']);
});

test('a tracker in another zone is away, a contact on a gate opens, and what is unknown is neither', () => {
  const r = (kind, id, state) => V.reading(kind, id, state && { state });
  assert.deepEqual([r('car', CAR, 'Work'), r('car', CAR, 'home'), r('car', CAR, 'unknown'), r('car', CAR)], ['not_home', 'home', 'unknown', 'unknown']);
  assert.deepEqual([r('gate', 'binary_sensor.g', 'on'), r('gate', 'binary_sensor.g', 'off'), r('gate', GATE, 'opening'), r('gate', GATE, 'unavailable')], ['open', 'closed', 'opening', 'unknown']);
});

test('what is read from Home Assistant is checked: only things that can be a gate, a car or a parcel, once each', () => {
  const bad = [null, 7, { kind: 'x', id: GATE }, { kind: '__proto__', id: GATE }, { kind: 'gate', id: 'lock.front' }, { kind: 'gate', id: 'cover.a b' }, { kind: 'gate', id: GATE, camera: 'javascript:1' }, { kind: 'gate', id: GATE, camera: CAMS[1] }];
  assert.deepEqual(chosenEvents({ events: bad }), [{ kind: 'gate', id: GATE, camera: null }]); assert.deepEqual(chosenEvents(null), []); assert.equal(chosenEvents({ events: Array.from({ length: 40 }, (_, i) => ({ kind: 'gate', id: 'cover.g' + i })) }).length, MOST);
});
