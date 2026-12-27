// What automations show on a screen (fn/screen-actions.js): off until the screen has a name, two screens, a room, a message and the screensaver, and that nothing unsaved is touched.
// The page is a small one for Node: what is on top, a real screen reader and the 3D house are not measured here. The actions themselves: produkt/prov/prov_actions.py, in Home Assistant's own code.
import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { El, body, kinds } from './dashboard-page.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/', source = readFileSync(new URL(F + 'screen-actions.js', import.meta.url), 'utf8');
const store = {}; let full = false;
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { if (full) throw new Error('full'); store[k] = String(v); }, removeItem: (k) => { if (full) throw new Error('full'); delete store[k]; } };
globalThis.cancelAnimationFrame ??= () => {};
const make = (n) => document.createElement(n);
Object.assign(document, { nodeType: 9, childNodes: [body], body, documentElement: make('html'), hidden: false }); document.querySelector = (s) => body.querySelector(s);
Object.defineProperty(document, 'activeElement', { configurable: true, get: () => { let a = document.focusedOn; while (a) { const r = a.getRootNode(); if (r.host) a = r.host; else break; } return a && a.isConnected ? a : body; } });
El.prototype.focus = function () { document.focusedOn = this; };
Object.defineProperty(El.prototype, 'activeElement', { configurable: true, get() { let a = document.focusedOn; if (this.nodeType !== 11 || !a || !a.isConnected) return null; while (a) { const r = a.getRootNode(); if (r === this) return a; a = r.host; } return null; }, set() {} });
El.prototype.showModal = function () { this.open = true; }; El.prototype.close = function () { if (!this.open) return; this.open = false; this.dispatchEvent({ type: 'close', target: this }); };
const tools = (o) => ({ modeKey: 'styr', ongoing: false, activeOnes: () => [], unsaved: () => false, ...o });
class Card extends El {
  constructor() { super(); this.tag = 'windowlit-card'; this.attachShadow(); this._scen = {}; this._visible = true; this._mode = tools(); this._sheet = {}; this.shown = []; this._data = { regions: { kitchen_area: 'r1' }, roomGroups: [{ id: 'g1', nameLabel: 'Köket', room: ['r1'] }, { id: 'g2', nameLabel: 'Hall', room: ['r2'] }] }; }
  setConfig(c) { this.config = c; } set hass(h) { this.h = h; } get hass() { return this.h; } _drawNow() {} _chooseGroup(id) { this.shown.push(id); if (!this.childOnly) this._selected = id; }
}
const make0 = document.createElement; document.createElement = (n) => (n === 'windowlit-card' ? new Card() : make0.call(document, n));
Object.defineProperty(globalThis, 'customElements', { configurable: true, value: { get: (n) => (n === 'windowlit-card' ? Card : kinds[n]), define() {}, whenDefined: async () => {} } });
const S = await import(F + 'screen-actions.js'), A = await import(F + 'idle-anywhere.js');

let ha, view, conn;
const connection = () => ({ subs: [], subscribeMessage(cb, msg) { if (this.no) return Promise.reject(this.no); const s = { cb, msg }; this.subs.push(s); return Promise.resolve(() => { this.subs.splice(this.subs.indexOf(s), 1); }); } });
const hass = () => ({ states: {}, entities: {}, devices: {}, areas: {}, language: 'en', user: {}, connection: conn, callService() { throw new Error('nothing is controlled from here'); }, callWS: async () => { throw { code: 'unknown_command' }; } });
beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k]; full = false; Object.assign(location, { pathname: '/lovelace/0', search: '', hash: '' }); document.hidden = false; document.focusedOn = null; delete globalThis.__sgIdle; delete globalThis.__windowlitIdle;
  conn = connection(); ha = make('home-assistant'); ha.attachShadow(); ha.hass = hass(); view = make('hui-view'); ha.shadowRoot.append(view); body.append(ha);
});
afterEach(() => {
  if (popup() && !rows().length) conn.subs[0]?.cb(message('the last one'));   // closing the last message stops the clock, which belongs to the test that is over
  for (const b of popup()?.shadowRoot.querySelectorAll('button') || []) b.click(); body.querySelector('dialog')?.dispatchEvent({ type: 'close' }); S.choose(''); A.choose(0); for (const n of [...body.childNodes]) n.remove(); });
const settle = async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); };
const going = new WeakSet(), clock = (c) => { if (!going.has(c)) c.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1e12 }); going.add(c); }, wait = async (c, ms, step = 1000) => { for (let n = 0; n < ms; n += step) { c.mock.timers.tick(Math.min(step, ms - n)); await settle(); } };
const find = (test, n = body) => { for (const e of n.childNodes || []) { if (e.nodeType === 1 && test(e)) return e; const x = (e.shadowRoot && find(test, e.shadowRoot)) || find(test, e); if (x) return x; } return null; };
const popup = () => find((e) => e.tag === 'windowlit-message-popup');
const rows = () => popup()?.shadowRoot.querySelectorAll('li') || [], texts = () => [...rows()].map((r) => r.querySelector('p').textContent), said = () => (popup()?.shadowRoot.childNodes[2].childNodes || []).map((p) => p.textContent);
const saver = () => body.querySelector('dialog');
/** The screen has a name and is connected; send() is what Home Assistant says to it. */
async function named(c, name = 'Kitchen') { clock(c); S.choose(name); await settle(); assert.equal(conn.subs.length, 1); }
const send = async (o) => { for (const s of [...conn.subs]) s.cb(o); await settle(); };
const ROOM = { action: 'show_room', area: 'kitchen_area', name: 'Kitchen' }, message = (text, o = {}) => ({ action: 'show_message', message: text, ...o });
const add = (n, o = {}) => { const e = typeof n === 'string' ? make(n) : n; Object.assign(e, o); view.append(e); return e; };

test('off from the start: a screen without a name asks for nothing and hears nothing', async (c) => {
  clock(c); const on = Object.keys(window.on).length; S.start(); await wait(c, 5000); assert.equal(conn.subs.length, 0); assert.equal(Object.keys(window.on).length, on); assert.deepEqual(store, {});
  await named(c, '  Kitchen   tablet '); assert.deepEqual(conn.subs[0].msg, { type: 'windowlit/screen', name: 'Kitchen tablet' }); S.start(); S.start(); await settle(); assert.equal(conn.subs.length, 1, 'once');
  S.choose('Hall'); await settle(); assert.deepEqual(conn.subs.map((s) => s.msg.name), ['Hall']); S.choose(''); await settle(); assert.equal(conn.subs.length, 0); assert.deepEqual(store, {});
});
test('it controls nothing: no action of Home Assistant is called', () => { assert.doesNotMatch(source, /callService|call_service|callApi|fetchWithAuth/); });
test('a browser that cannot save says so, and the name lasts as long as the page', async (c) => { clock(c); full = true; assert.equal(S.choose('Hall'), false); await settle(); assert.equal(S.name(), 'Hall'); assert.equal(conn.subs.length, 1); full = false; });
test('Home Assistant is not there yet, or still runs the earlier version: it is asked again', async (c) => {
  clock(c); ha.hass = null; S.choose('Hall'); await wait(c, 3000); assert.equal(conn.subs.length, 0); ha.hass = hass(); await wait(c, 1000); assert.equal(conn.subs.length, 1); S.choose('');
  await settle(); conn.no = { code: 'unknown_command' }; const warn = c.mock.method(console, 'warn', () => {}); S.choose('Hall'); await settle(); assert.equal(warn.mock.callCount(), 1); conn.no = null; await wait(c, 60e3, 10e3); assert.equal(conn.subs.length, 1);
});
test('the name in the settings is escaped, and its explanation belongs to the field', () => { S.choose('"><b>x'); const s = S.control({ language: 'en' }); assert.doesNotMatch(s, /<b>x/); assert.match(s, /<label for="wl-screen">/); assert.match(s, /aria-describedby="wl-screen-om"/); assert.match(s, /id="wl-screen-om"/); });

test('a message lies over the page, is read aloud once and stays until somebody closes it', async (c) => {
  await named(c); const field = add('input', { type: 'text' }); field.focus(); await send(message('Dinner is ready', { title: 'Kitchen' }));
  assert.deepEqual(texts(), ['Dinner is ready']); assert.equal(popup().getAttribute('popover'), 'manual'); assert.equal(document.focusedOn, field, 'the one who writes goes on'); const log = popup().shadowRoot.childNodes[2]; assert.equal(log.getAttribute('aria-live'), 'polite'); assert.deepEqual(said(), [], 'the region is there before its text');
  await wait(c, 1000); assert.deepEqual(said(), ['Kitchen. Dinner is ready']); await wait(c, 12e3); assert.deepEqual(said(), []); await wait(c, 3600e3, 60e3); assert.deepEqual(texts(), ['Dinner is ready']);
  const b = rows()[0].querySelector('button'); assert.equal(b.getAttribute('aria-label'), 'Close: Kitchen'); assert.equal(b.textContent, 'Close'); b.click(); assert.equal(popup(), null);
});
test('a message is text and never markup', async (c) => { await named(c); await send(message('<img src=x onerror=y>', { title: '<b>x</b>' })); assert.deepEqual(texts(), ['<img src=x onerror=y>']); assert.equal(find((e) => e.tag === 'img' || e.tag === 'b'), null); });
test('one with a time goes away by itself, but not before it can be read, and not while nobody sees it or somebody is at it', async (c) => {
  await named(c); await send(message('Short', { duration: 10 })); await wait(c, 9000); assert.equal(rows().length, 1); await wait(c, 1000); assert.equal(rows().length, 0);
  await send(message('word '.repeat(50), { duration: 10 })); await wait(c, 34e3); assert.equal(rows().length, 1, 'fifty words take 35 seconds'); await wait(c, 1000); assert.equal(rows().length, 0);
  document.hidden = true; await send(message('Seen by nobody', { duration: 10 })); await wait(c, 600e3, 10e3); assert.equal(rows().length, 1); assert.deepEqual(said(), []); document.hidden = false; await wait(c, 1000); assert.deepEqual(said(), ['Seen by nobody']);
  rows()[0].querySelector('button').focus(); await wait(c, 60e3); assert.equal(rows().length, 1, 'the focus is in it'); document.focusedOn = null; popup().dispatchEvent({ type: 'pointerenter', pointerType: 'mouse' }); await wait(c, 60e3); assert.equal(rows().length, 1, 'the mouse is over it');
  popup().dispatchEvent({ type: 'pointerleave' }); await wait(c, 10e3); assert.equal(rows().length, 0);
});
test('several: the newest first, the same one only once, and Escape closes the one that has the focus', async (c) => {
  await named(c); for (const x of ['a', 'b', 'c', 'a']) await send(message(x)); assert.deepEqual(texts(), ['a', 'c', 'b']); await wait(c, 1000); assert.deepEqual(said(), ['a', 'b', 'c', 'a'], 'every one is read');
  const from = add('button'), box = popup(); box.dispatchEvent({ type: 'focusin', relatedTarget: from }); rows()[1].querySelector('button').focus(); const key = () => { const e = { type: 'keydown', key: 'Escape', preventDefault() {}, stopPropagation() { this.held = true; } }; box.dispatchEvent(e); return e; };
  assert.ok(key().held); assert.deepEqual(texts(), ['a', 'b']); assert.equal(document.focusedOn, rows()[1].querySelector('button'), 'the next one has the focus'); key(); key(); assert.equal(popup(), null); assert.equal(document.focusedOn, from, 'and then what had it before');
  for (let i = 0; i < 25; i++) await send(message('m' + i)); assert.equal(rows().length, S.KEPT);
});
test('a dialog is open: the message lies in it, and stays when the dialog goes away', async (c) => {
  await named(c); const d = add('dialog'); d.open = true; await send(message('x')); assert.equal(popup().parentNode, d); d.remove(); await wait(c, 1000); assert.equal(popup().parentNode, body); assert.deepEqual(texts(), ['x']);
});

test('a room: the drawn room of the area, or the one with the same name', async (c) => {
  await named(c); const k = add(new Card()); await send(ROOM); assert.deepEqual(k.shown, ['g1']); await wait(c, 2000); assert.deepEqual(said(), ['Showing Köket.']); await send({ ...ROOM, area: 'x', name: 'hall' }); assert.deepEqual(k.shown, ['g1', 'g2']); assert.equal(location.pathname, '/lovelace/0'); assert.equal(rows().length, 0);
});
test('a room this house does not have is said on the screen, and nothing else happens', async (c) => {
  await named(c); const k = add(new Card()); await send({ ...ROOM, area: 'attic', name: 'Attic' }); assert.deepEqual(k.shown, []); assert.match(texts()[0], /show Attic, but this screen has no such room/); await wait(c, 15e3); assert.equal(rows().length, 0);
});
test('a page without Windowlit: the 3D view is opened, waited for, and left alone when somebody goes on', async (c) => {
  await named(c); await send(ROOM); assert.equal(location.pathname, '/windowlit'); const k = add(new Card()); k._scen = null; await wait(c, 2000, 250); assert.deepEqual(k.shown, []); k._scen = {}; await wait(c, 500, 250); assert.deepEqual(k.shown, ['g1']);
  k.remove(); location.pathname = '/lovelace/0'; await send(ROOM); location.pathname = '/energy'; await wait(c, 1000, 250); const other = add(new Card()); await wait(c, 31e3, 250); assert.deepEqual(other.shown, []);
});
test('the dashboard opens its Rooms page and the sheet of the room; the quick card the sheet', async (c) => {
  await named(c); const opened = [], house = { rooms: [{ id: 'k', nameLabel: 'Köket', lights: ['light.k'] }, { id: 'h', nameLabel: 'Hall', area_id: 'hall' }], openRoom: (id) => opened.push(id) }; ha.hass.entities = { 'light.k': { area_id: 'kitchen_area' } };
  const d = add('windowlit-dashboard-card', { asleep: true, tab: 'home', _views: {}, wake() { this.asleep = false; }, go(id) { this.tab = id; } }); await send(ROOM); assert.equal(d.asleep, false); assert.equal(d.tab, 'rooms'); d._views = { rooms: { house } }; await wait(c, 500, 250); assert.deepEqual(opened, ['k']);
  d.remove(); const q = add('windowlit-quick-card', { openRoom: house.openRoom }); q._L = { room: house.rooms }; await send({ ...ROOM, area: 'hall', name: 'Hall' }); assert.deepEqual(opened, ['k', 'h']);
});
test('a child sees only what a press would show', async (c) => { await named(c); const info = c.mock.method(console, 'info', () => {}), k = add(new Card()); k.childOnly = true; await send(ROOM); await wait(c, 4000, 250); assert.equal(k._selected, undefined); assert.deepEqual(said(), []); assert.equal(info.mock.callCount(), 1); });

const BLOCKS = {
  'a drawing that is not saved': () => add(new Card())._mode = tools({ ongoing: true }), 'a drawing before the house is there': () => { const k = add(new Card()); k._scen = null; k._mode = tools({ ongoing: true }); }, 'a tool for drawing that is open': () => add(new Card())._mode = tools({ modeKey: 'planera', activeOnes: () => [{ id: 'drawer' }] }),
  'a sheet with changes': () => { add(new Card())._sheet = { v: { unsavedCount: 1 } }; }, 'a card that cannot say': () => { add(new Card())._mode = {}; }, 'a form that is not saved': () => add('some-form', { _dirty: true }), 'a dialog': () => add('ha-dialog', { open: true }), 'somebody writes': () => add('input', { type: 'text' }).focus(),
  'the page is edited': () => { location.search = '?edit=1'; }, 'a hidden page': () => { document.hidden = true; },
};
for (const [what, set] of Object.entries(BLOCKS)) for (const own of [false, true]) test(`nothing is interrupted: ${what}${own ? ', on a page with a screensaver of its own' : ''}`, async (c) => {
  await named(c); c.mock.method(console, 'info', () => {}); set(); let slept = 0; const k = find((e) => e.tag === 'windowlit-card'); if (own) globalThis.__windowlitIdle = new Set([{ k: { isConnected: true }, idling: false, fallAsleep: () => slept++ }]);
  const at = location.pathname, focus = document.focusedOn; await send(ROOM); await wait(c, 2000, 250); await send({ action: 'start_screensaver' }); await wait(c, 1000); assert.deepEqual(k ? k.shown : [], []); assert.equal(location.pathname, at); assert.equal(saver(), null); assert.equal(slept, 0);
  await send(message('A message comes all the same')); assert.equal(rows().length, 1); assert.equal(document.focusedOn, focus, 'and takes no focus'); assert.equal(k ? k.isConnected : true, true);
});
test('the screensaver starts, also on a screen that has not chosen a time, and a message or a room comes through it', async (c) => {
  await named(c); await send({ action: 'start_screensaver' }); assert.ok(globalThis.__windowlitSaver.showing); assert.equal(A.minutes(), 0); await send({ action: 'start_screensaver' }); assert.equal(body.querySelectorAll('dialog').length, 1);
  await send(message('x')); assert.equal(popup().parentNode, saver()); await wait(c, 6000); assert.ok(globalThis.__windowlitSaver.showing, 'its own message does not end it'); const k = add(new Card()); await send(ROOM); assert.equal(saver(), null); assert.deepEqual(k.shown, ['g1']); await wait(c, 1000); assert.equal(popup().parentNode, body); assert.deepEqual(texts(), ['x']);
});
test('the screensaver of the screen waits for a message, and comes when it is closed', async (c) => {
  await named(c); A.choose(1); await send(message('x')); await wait(c, 185e3, 5000); assert.ok(!globalThis.__windowlitSaver.showing); assert.equal(rows().length, 1); rows()[0].querySelector('button').click(); await wait(c, 65e3, 5000); assert.ok(globalThis.__windowlitSaver.showing);
});
test('a page that is a screensaver itself goes to rest, and a room wakes it', async (c) => {
  await named(c); const k = add(new Card()), rest = { k, idling: false, fallAsleep() { this.idling = true; }, wakeUp() { this.idling = false; } }; k._rest = rest; globalThis.__windowlitIdle = new Set([rest]); await send({ action: 'start_screensaver' }); assert.ok(rest.idling); assert.equal(saver(), null); await send(ROOM); assert.ok(!rest.idling); assert.deepEqual(k.shown, ['g1']);
});
test('the newest room counts, and a screen that has lost its name shows nothing more', async (c) => {
  await named(c); await send(ROOM); await send({ ...ROOM, area: 'x', name: 'Hall' }); const k = add(new Card()); await wait(c, 1000, 250); assert.deepEqual(k.shown, ['g2']); const old = conn.subs[0]; S.choose(''); await settle(); old.cb(message('late')); await settle(); assert.equal(rows().length, 0);
});
// Last: the address is read once for each page that is loaded, and this file is one page.
test('a name in the address is kept, once', async (c) => {
  clock(c); const { start, name, choose } = await import(F + 'screen-actions.js?again'); location.search = '?windowlit_screen=Wall%20tablet'; start(); await settle(); assert.equal(store[S.KEY], 'Wall tablet'); choose(''); start(); assert.equal(name(), '');
});
