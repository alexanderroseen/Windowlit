// The dashboard on a phone: Back closes what is open and then goes one tab back, More leads to the phone's own views, and a missing large picture is not a missing house.
import test from 'node:test';
import assert from 'node:assert/strict';
import { page, home, clean, ticks, body, El } from './dashboard-page.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/';

// A history that can go back. Like the browser's, it says so a moment later.
const stack = []; let at = 0;
const put = (s, url) => { const [p, h] = String(url ?? location.pathname + location.hash).split('#'); return { s, p, h: h ? '#' + h : '' }; };
const go = (e) => { location.pathname = e.p; location.hash = e.h; history.state = e.s; };
Object.assign(history, {
  pushState(s, t, url) { const e = put(s, url); stack.splice(++at, Infinity, e); go(e); }, replaceState(s, t, url) { stack[at] = put(s, url); go(stack[at]); },
  back() { if (!at) return; at--; setImmediate(() => { go(stack[at]); dispatchEvent({ type: 'popstate' }); }); },
});
const begin = () => { stack.length = 0; at = 0; location.pathname = '/board/home'; location.hash = ''; stack.push(put(null)); history.state = null; };
const GROUPS = [{ title: 'House', rows: [{ name: 'Cleaning', path: 'clean-tablet', phone_path: 'clean-phone' }, { name: 'Plants', path: 'plants' }, { name: 'Lamps', path: 'lamps', phone_path: '#lighting' }, { name: 'Doors', entity: ['lock.front', 'binary_sensor.d'] }, { name: 'Only phone', phone_path: 'tiny' }] }];
const press = (k, name) => k._views.more.el.querySelectorAll('.r').find((b) => b.querySelector('.n').textContent === name).click();
const back = async () => { history.back(); await ticks(); };
async function card() { begin(); const k = await page(home(), { groups: GROUPS }); return k; }
async function tab(k, id) { k.go(id); for (let i = 0; i < 200 && !k._views[id]; i++) await ticks(5); await ticks(); }
/** A room in the picture of the house, open until someone closes it. */
function room(k, id = 'rooms') { const h = k._views[id].house; let open = false; Object.defineProperty(h, 'sheetOpen', { configurable: true, get: () => open }); h._sheetAct = (a) => { if (a === 'close') open = false; }; return () => { open = true; k.dispatchEvent({ type: 'windowlit-sheet' }); }; }

test('More leads to the phone\'s own view on a narrow card, and to the tablet\'s on a wide one, asked at the press', async () => {
  const k = await card(); await tab(k, 'more');
  k.clientWidth = 390; press(k, 'Cleaning'); assert.equal(location.pathname, '/board/clean-phone'); await back(); assert.equal(k.tab, 'more');
  k.clientWidth = 1024; press(k, 'Cleaning'); assert.equal(location.pathname, '/board/clean-tablet'); await back();
  k.clientWidth = 390; press(k, 'Plants'); assert.equal(location.pathname, '/board/plants', 'without phone_path the path is used'); await back();
  k.clientWidth = 839; press(k, 'Only phone'); assert.equal(location.pathname, '/board/tiny'); await back();
  press(k, 'Lamps'); await ticks(); assert.equal(k.tab, 'lighting', 'a tab is a way too'); clean();
});

test('Back closes an open room first, and then goes one tab back', async () => {
  const k = await card(); await tab(k, 'rooms'); const open = room(k); open(); assert.equal(at, 2);
  await back(); assert.equal(k._views.rooms.house.sheetOpen, false); assert.equal(k.tab, 'rooms'); await back(); assert.equal(k.tab, 'home'); clean();
});

test('a room closed in another way costs no press of its own', async () => {
  const k = await card(); await tab(k, 'rooms'); const open = room(k); open(); k._views.rooms.house._sheetAct('close'); await back(); await ticks(); assert.equal(k.tab, 'home');
  await tab(k, 'rooms'); open(); k._views.rooms.house._sheetAct('close'); open(); assert.equal(at, 2, 'opened again: the same entry'); k._views.rooms.house._sheetAct('close');
  await tab(k, 'more'); assert.equal(at, 2, 'the next tab is written over it'); await back(); assert.equal(k.tab, 'rooms'); clean();
});

test('a list in More: Back closes it, also after a dialog of Home Assistant has been over it', async () => {
  const k = await card(); await tab(k, 'more'); const v = k._views.more; press(k, 'Doors'); assert.equal(v.dialog.open, true);
  await back(); assert.equal(v.dialog.open, false); assert.equal(k.tab, 'more');
  press(k, 'Doors'); v.dialog.close(); history.pushState({ dialog: 'more-info' }, ''); await back(); assert.equal(k.tab, 'more', 'their dialog, their entry'); await back(); await ticks(); assert.equal(k.tab, 'home'); clean();
});

test('an alarm closes the room and shows Home', async () => {
  const k = await card(); await tab(k, 'rooms'); const open = room(k); open(); await k.next(home({ 'binary_sensor.smoke': ['on', { device_class: 'smoke', friendly_name: 'Smoke alarm' }] }));
  assert.equal(k.tab, 'home'); assert.equal(k._views.rooms.house.sheetOpen, false); assert.equal(at, 2); clean();
});

test('a phone lying down has two columns; the notch and the edges of the page are measured', async () => {
  const k = await card(), d = k.$('.dash'), size = (w, h, top = 0) => { k.clientWidth = w; globalThis.innerHeight = h; globalThis.innerWidth = w; k.getBoundingClientRect = () => ({ top, left: 0, right: w }); k._size(); return ['narrow', 'low'].filter((c) => d.classList.contains(c)).join(); };
  assert.equal(size(390, 844), 'narrow'); assert.equal(size(844, 390), 'low'); assert.equal(size(750, 390), 'low'); assert.equal(k.narrow, true, 'the views follow the width alone'); assert.equal(size(1024, 768), ''); assert.equal(size(568, 320), 'narrow');
  size(390, 844, 47); assert.equal(k.style.v['--d-top'], '47px'); assert.equal(k.style.v['--d-h'], '797px');
  k.setConfig({}); assert.ok(k.$('.dash').classList.contains('narrow'), 'a new setting builds a new frame, for the same phone'); await ticks(); clean(); globalThis.innerHeight = 768; globalThis.innerWidth = 1024;
});

test('a missing large picture: the smaller one is asked for, and only then is the picture missing', async () => {
  const k = await card(); clean(); const H = await import(F + 'dashboard-home.js'), v = new H.HomeView(k), kind = globalThis.document.createElement; let root = null;
  globalThis.document.createElement = (n) => { const e = kind(n); if (n === H.HOUSE) { root = e.attachShadow(); } return e; }; await v.load(); globalThis.document.createElement = kind;
  const img = new El(); img.tag = 'img'; img.setAttribute('srcset', 'a-960.webp 960w, a-1920.webp 1920w'); let stopped = 0; const err = () => { for (const f of root.on.error) f({ type: 'error', target: img, stopPropagation() { stopped++; } }); };
  err(); assert.equal(stopped, 1); assert.equal(img.hasAttribute('srcset'), false); err(); assert.equal(stopped, 1, 'the second time the house hears of it'); clearInterval(v.camT);
});
