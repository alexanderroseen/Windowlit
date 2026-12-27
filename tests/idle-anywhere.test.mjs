// The house over whichever page is open (fn/idle-anywhere.js): when it starts and when it must not, that a press ends in it, and that nothing is left behind.
// The page is a small one for Node: which element is on top, the focus of a real browser and the graphics card are not measured here.
import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { El, body, kinds } from './dashboard-page.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/', file = (f) => readFileSync(new URL(F + f, import.meta.url), 'utf8');
const store = {}; let full = false;
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { if (full) throw new Error('full'); store[k] = String(v); }, removeItem: (k) => { if (full) throw new Error('full'); delete store[k]; } };
globalThis.cancelAnimationFrame ??= () => {};
// The page: Home Assistant with one view, everything in shadow roots.
const make = (n) => document.createElement(n), doc = {}; for (const k of ['addEventListener', 'removeEventListener']) doc[k] = El.prototype[k];
Object.assign(document, { nodeType: 9, childNodes: [body], body, documentElement: make('html'), hidden: false, on: {}, addEventListener: doc.addEventListener, removeEventListener: doc.removeEventListener });
document.querySelector = (s) => body.querySelector(s); document.createElement ??= make;
Object.defineProperty(document, 'activeElement', { configurable: true, get: () => { let a = document.focusedOn; while (a) { const r = a.getRootNode(); if (r.host) a = r.host; else break; } return a && a.isConnected ? a : body; } });
El.prototype.focus = function () { document.focusedOn = this; const r = this.getRootNode(); if (r.host) r.activeElement = this; };
const lose = [];   // contexts that were made and given back
class Card extends El {
  constructor() { super(); this.tag = 'windowlit-card'; this.attachShadow(); this._scen = {}; this._visible = true; this._mode = { ongoing: false, activeOnes: () => [], unsaved: () => false }; this._sheet = {}; this.drawn = 0; }
  setConfig(c) { this.config = c; } set hass(h) { this.h = h; } get hass() { return this.h; } _drawNow() { this.drawn++; }
  connectedCallback() { this.gl = { lost: false }; lose.push(this.gl); } disconnectedCallback() { if (this.gl) this.gl.lost = true; }
}
const make0 = document.createElement; document.createElement = (n) => (n === 'windowlit-card' ? new Card() : make0.call(document, n));
const known = { 'windowlit-card': Card }; Object.defineProperty(globalThis, 'customElements', { configurable: true, value: { get: (n) => known[n] || kinds[n], define: (n, t) => { known[n] = t; }, whenDefined: async () => {} } });
El.prototype.showModal = function () { this.open = true; this.before = document.focusedOn; }; El.prototype.close = function () { if (!this.open) return; this.open = false; this.before?.focus(); this.dispatchEvent({ type: 'close', target: this }); };
const A = await import(F + 'idle-anywhere.js');

let ha, view, given;
beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k]; full = false; given = []; Object.assign(location, { pathname: '/lovelace/0', search: '', hash: '' }); document.hidden = false; document.focusedOn = null; document.fullscreenElement = document.pictureInPictureElement = null;
  delete globalThis.__sgIdle; delete globalThis.__windowlitIdle;
  ha = make('home-assistant'); ha.attachShadow(); ha.hass = { states: {}, language: 'en', user: { name: 'x' } }; ha.provideHass = (el) => { given.push(el); el.hass = ha.hass; }; view = make('hui-view'); ha.shadowRoot.append(view); body.append(ha);
});
afterEach(() => { saver()?.dispatchEvent({ type: 'close' }); A.choose(0); for (const n of [...body.childNodes]) n.remove(); });
/** Listeners on what outlives the dialog. */
const ears = () => [window, document].reduce((n, x) => n + Object.values(x.on).reduce((m, l) => m + l.size, 0), 0);
const saver = () => body.querySelector('dialog'), up = () => !!globalThis.__windowlitSaver.showing;
const ev = (type, o = {}) => ({ type, preventDefault() { this.stopped = true; }, stopPropagation() { this.held = true; }, stopImmediatePropagation() { this.held = true; }, ...o });
const settle = async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); };
const going = new WeakSet(), clock = (c) => { if (!going.has(c)) c.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1e12 }); going.add(c); }, wait = async (c, ms) => { c.mock.timers.tick(ms); await settle(); };
/** Chosen for two minutes, and nobody has touched the screen since. */
async function rested(c, n = 2) { clock(c); A.choose(n); await wait(c, n * 60e3 + 1); }
const hit = (type, o) => window.dispatchEvent(ev(type, o));

test('off from the start: nothing listens, nothing is timed, and nothing ever starts', async (c) => {
  clock(c); const on = ears(); A.start(); assert.equal(A.minutes(), 0); assert.equal(ears(), on); await wait(c, 3600e3); assert.ok(!up()); assert.equal(globalThis.__windowlitSaver.on, false);
  A.choose(2); assert.ok(ears() > on); A.choose(0); assert.equal(ears(), on, 'and off again'); assert.deepEqual(store, {});
});
test('it comes over a page without Windowlit after the chosen time, and the page is the same afterwards', async (c) => {
  for (const n of A.MINUTES) { clock(c); A.choose(n); await wait(c, n * 60e3 - 1000); assert.ok(!up(), n + ' minutes'); await wait(c, 1001); assert.ok(up(), n + ' minutes'); saver().dispatchEvent({ type: 'close' }); assert.ok(!up()); }
  await rested(c); const d = saver(), k = d.querySelector('windowlit-card'); assert.ok(d.open && k.isConnected); assert.equal(k.config.modeKey, 'idle'); assert.equal(k.hass, ha.hass); assert.ok(view.isConnected); assert.equal(location.pathname, '/lovelace/0'); assert.equal(d.getAttribute('aria-label'), 'Screensaver');
});
test('every touch begins the time again; a mouse that lies still does not', async (c) => {
  clock(c); A.choose(2);
  for (const t of ['pointerdown', 'keydown', 'wheel', 'touchstart']) { await wait(c, 100e3); hit(t); } await wait(c, 119e3); assert.ok(!up());
  hit('pointermove', { screenX: 5, screenY: 5 }); await wait(c, 100e3); assert.ok(!up()); hit('pointermove', { screenX: 5, screenY: 5 }); await wait(c, 21e3); assert.ok(up());
});
test('another page begins the time again, and closes it when it is shown', async (c) => {
  clock(c); A.choose(2); await wait(c, 100e3); location.pathname = '/lovelace/1'; hit('location-changed'); await wait(c, 100e3); assert.ok(!up()); await wait(c, 21e3); assert.ok(up());
  hit('location-changed'); assert.ok(up(), 'the same page'); location.pathname = '/lovelace/2'; hit('location-changed'); assert.ok(!up()); assert.equal(saver(), null); await wait(c, 121e3); assert.ok(up(), 'and it comes back there');
});
test('a press closes it, and what is left of the press stays in it', async (c) => {
  await rested(c); let behind = 0; for (const n of ['click', 'pointerup']) view.addEventListener(n, () => behind++);
  const d = saver(), k = d.querySelector('windowlit-card'); d.dispatchEvent(ev('pointerup', { target: k })); assert.ok(d.open, 'still over the page'); assert.ok(d.classList.contains('away')); d.dispatchEvent(ev('click', { target: k })); d.dispatchEvent(ev('click', { target: k })); await wait(c, 300); assert.ok(d.open);
  await wait(c, 100); assert.ok(!up() && !d.open && !d.isConnected && !k.isConnected); assert.equal(behind, 0); await wait(c, 100e3); assert.ok(!up()); await wait(c, 21e3); assert.ok(up(), 'again after the whole time');
});
test('the picture is a button that leads back; the buttons of the doorbell are pressed as usual', async (c) => {
  await rested(c); const d = saver(), b = make('button'), vk = make('button'); vk.className = 'vk'; const at = (n) => ({ composedPath: () => [n, d] });
  d.dispatchEvent(ev('pointerup', at(b))); d.dispatchEvent(ev('click', at(b))); const e = ev('keydown', { key: 'Enter', ...at(b) }); d.dispatchEvent(e); assert.ok(!e.stopped); await wait(c, 1000); assert.ok(up()); d.dispatchEvent(ev('click', at(vk))); await wait(c, 400); assert.ok(!up());
});
test('a key closes it, does nothing below, and its repeats do not either; Tab and Shift are left alone', async (c) => {
  const field = make('button'); view.append(field); field.focus();
  for (const key of ['Escape', 'Enter', ' ', 'e']) {
    await rested(c); const d = saver(); d.focus(); for (const quiet of ['Tab', 'Shift', 'Control']) d.dispatchEvent(ev('keydown', { key: quiet })); await wait(c, 1000); assert.ok(up());
    const e = ev('keydown', { key }); d.dispatchEvent(e); assert.ok(e.stopped && e.held, key); await wait(c, 400); assert.ok(!up(), key); assert.equal(document.focusedOn, field, 'the focus is back');
    const again = ev('keydown', { key, repeat: true }); window.dispatchEvent(again); assert.ok(again.stopped, 'held down'); window.dispatchEvent(ev('keyup', { key })); const next = ev('keydown', { key, repeat: true }); window.dispatchEvent(next); assert.ok(!next.stopped);
  }
  await rested(c); const back = ev('cancel'); saver().dispatchEvent(back); assert.ok(back.stopped); await wait(c, 400); assert.ok(!up(), 'the Back button of a tablet');
});

const BLOCKS = {
  'a dialog of Home Assistant': () => { const e = make('ha-dialog'); e.open = true; ha.shadowRoot.append(e); }, 'a dialog deep in a card': () => { const c = make('some-card'); c.attachShadow(); const e = make('dialog'); e.open = true; c.shadowRoot.append(e); view.append(c); },
  'a menu': () => { const e = make('ha-dropdown'); e.open = true; view.append(e); }, 'the menu beside the page, on a narrow screen': () => { const e = make('ha-drawer'); e.open = true; e.type = 'modal'; view.append(e); },
  'somebody writes': () => { const e = make('input'); e.type = 'text'; view.append(e); e.focus(); }, 'a long text': () => { const e = make('textarea'); view.append(e); e.focus(); }, 'a code editor': () => { const e = make('div'); e.isContentEditable = true; view.append(e); e.focus(); }, 'a frame in use': () => { const e = make('iframe'); view.append(e); e.focus(); },
  'a film': () => { const e = make('video'); Object.assign(e, { paused: false, ended: false, readyState: 4, muted: false, duration: 5400 }); view.append(e); }, 'a film without sound': () => { const e = make('video'); Object.assign(e, { paused: false, ended: false, readyState: 4, muted: true, duration: 5400 }); view.append(e); },
  'something over the whole screen': () => { document.fullscreenElement = view; }, 'a picture in the picture': () => { document.pictureInPictureElement = view; },
  'the page is edited': () => { location.search = '?edit=1'; }, 'the settings of Home Assistant': () => { location.pathname = '/config/automation/edit/1'; }, 'a form that is not saved': () => { const e = make('some-form'); e._dirty = true; view.append(e); },
  'a drawing that is not saved': () => { const k = new Card(); k._mode.ongoing = true; view.append(k); }, 'a sheet with changes': () => { const k = new Card(); k._sheet = { v: { unsavedCount: 2 } }; view.append(k); }, 'the settings of the 3D card': () => { const k = new Card(); k._setting = { open: true }; view.append(k); }, 'a card that cannot say': () => { const k = new Card(); k._mode = null; view.append(k); },
  'a hidden tab': () => { document.hidden = true; }, 'the script of the home': () => { globalThis.__sgIdle = true; }, 'a page with modeKey: idle': () => { const k = new Card(); view.append(k); globalThis.__windowlitIdle = new Set([{ k }]); },
};
for (const [name, put] of Object.entries(BLOCKS)) test('it never starts: ' + name, async (c) => {
  clock(c); A.choose(1); put(); await wait(c, 61e3); assert.ok(!up()); await wait(c, 600e3); assert.ok(!up(), 'not later either');
  assert.ok(!body.childNodes.some((n) => n.className === 'windowlit-saver'));
});
test('what may be covered does not stop it: a camera, a picture that goes round, the menu beside the page, a button with the focus, a full screen browser', async (c) => {
  const cam = make('ha-camera-stream'); cam.attachShadow(); const v = (o, to = view) => { const e = make('video'); Object.assign(e, { paused: false, ended: false, readyState: 4, muted: true, duration: 30, ...o }); to.append(e); };
  v({}, cam.shadowRoot); view.append(cam); v({ loop: true }); v({ srcObject: {} }); v({ duration: Infinity }); v({ paused: true, muted: false }); const m = make('ha-drawer'); m.open = true; m.type = ''; view.append(m); const b = make('input'); b.type = 'checkbox'; view.append(b); b.focus(); document.fullscreenElement = document.documentElement;
  await rested(c, 1); assert.ok(up());
});
test('it starts when what stopped it is gone, after the whole time and not at once', async (c) => {
  clock(c); A.choose(1); BLOCKS['a film'](); await wait(c, 61e3); view.childNodes.at(-1).paused = true; await wait(c, 30e3); assert.ok(!up()); await wait(c, 31e3); assert.ok(up());
});
test('somebody who touches the screen while the code is fetched keeps the page', async (c) => {
  clock(c); A.choose(1); const real = known['windowlit-card']; delete known['windowlit-card']; const get = customElements.get; customElements.get = (n) => { if (n === 'windowlit-card') { c.mock.timers.tick(5); hit('pointerdown'); customElements.get = get; known[n] = real; return real; } return get(n); };
  await wait(c, 60e3 + 1); assert.ok(!up()); await wait(c, 61e3); assert.ok(up());
});
test('two never at the same time: asked for twice there is one, and the large text of the dashboard waits', async (c) => {
  await rested(c); await globalThis.__windowlitSaver.show(); await settle(); assert.equal(body.querySelectorAll('dialog').length, 1); assert.equal(globalThis.__windowlitSaver.on, true);
  const D = file('dashboard-card.js'); assert.match(D, /this\.asked \|\| globalThis\.__windowlitSaver\?\.showing\) return;/); assert.match(D, /this\.farLocked \? this\.config\.far : this\.house \? false/);
  globalThis.__sgIdle = true; assert.equal(globalThis.__windowlitSaver.on, false, 'the script of the home goes first'); assert.match(A.control(ha.hass), /Another script on this page/);
});
test('shown at once when somebody asks for it, whatever is open', async (c) => { clock(c); A.choose(5); BLOCKS['a dialog of Home Assistant'](); await globalThis.__windowlitSaver.show(); assert.ok(up()); });
test('the doorbell of the dashboard, a dialog and a pop-up are seen: it goes away for them and leaves them the focus', async (c) => {
  for (const n of ['windowlit-sheet', 'show-dialog', 'hass-more-info']) { await rested(c); const b = make('button'); view.append(b); b.focus(); hit(n, { composedPath: () => [view] }); assert.ok(!up(), n); assert.equal(document.focusedOn, b); }
  await rested(c); const d = saver(); hit('windowlit-sheet', { composedPath: () => [d.querySelector('windowlit-card'), d] }); assert.ok(up(), 'its own'); const e = make('browser-mod-popup'); e.open = true; body.append(e); await wait(c, 5000); assert.ok(!up(), 'one that says nothing');
});
test('it follows the home while it is shown, and Home Assistant is given one receiver however often it is shown', async (c) => {
  for (let i = 0; i < 3; i++) { await rested(c); const k = saver().querySelector('windowlit-card'), h = { ...ha.hass }; ha.hass = h; await wait(c, 1000); assert.equal(k.hass, h); saver().dispatchEvent({ type: 'close' }); } assert.ok(given.length <= 1);
});
test('a 3D card in the page below stands still meanwhile, and draws again afterwards', async (c) => {
  const k = new Card(), away = new Card(); away._visible = false; view.append(k, away); await rested(c); assert.equal(k._visible, false); const n = k.drawn; saver().dispatchEvent({ type: 'close' }); assert.equal(k._visible, true); assert.equal(k.drawn, n + 1); assert.equal(away._visible, false);
});
test('fifty rounds leave no dialog, no listener, no timer and no graphics context', async (c) => {
  await rested(c); saver().dispatchEvent(ev('click')); await wait(c, 400); const on = ears(), nodes = body.childNodes.length; lose.length = 0;
  for (let i = 0; i < 50; i++) { await wait(c, 121e3); assert.ok(up(), 'round ' + i); assert.equal(lose.filter((g) => !g.lost).length, 1); if (i % 2) saver().dispatchEvent(ev('click')); else { saver().dispatchEvent(ev('keydown', { key: 'Enter' })); window.dispatchEvent(ev('keyup')); } await wait(c, 400); assert.ok(!up()); }
  assert.equal(lose.length, 50); assert.ok(lose.every((g) => g.lost)); assert.equal(ears(), on); assert.equal(body.childNodes.length, nodes); assert.ok(given.length <= 1);
});
test('the card itself: over a page its picture leads back to the page, and it is no screensaver of that page; with modeKey: idle it is as before', async () => {
  const { IdleCard } = await import(F + 'idle-card.js'), quiet = () => {}, was = console.error; console.error = quiet;
  try {
    for (const over of [true, false]) {
      let back = 0, woke = 0; const frame = make('div'); view.append(frame); const own = { _frame_el: frame, _config: {}, _hass: ha.hass, isConnected: true, shadowRoot: null, _fn: null, _storeys: null, _controls: null, _scen: null, _canvas: null };
      if (over) own.leaveSaver = () => back++; const k = new Proxy(own, { get: (o, n) => (n in o ? o[n] : typeof n === 'string' && !/^(leaveSaver|then|_rest\w*|_skyBodies|_hassLive|_themeForce)$/.test(n) ? quiet : undefined) });
      const p = new IdleCard(k); p.enterIdle = async () => {}; p.wakeUp = () => woke++; p.start(); assert.ok(globalThis.__windowlitIdle.has(p)); assert.equal((await A.look()).why, over ? '' : 'another screensaver');
      frame.querySelector('.vk').click(); assert.deepEqual([back, woke], over ? [1, 0] : [0, 1]); p.tidy(); assert.equal(globalThis.__windowlitIdle.size, 0); assert.equal((await A.look()).why, ''); frame.remove();
    }
  } finally { console.error = was; }
  assert.match(file('idle-card.js'), /if \(!this\.park && !k\.leaveSaver\) import\("\.\/idle-park\.js"\)/, 'a card that is parked keeps its graphics context for half an hour');
});
test('less motion: it neither fades in nor out, and still takes the whole press', () => {
  const css = file('idle-anywhere.js').match(/const CSS = `([\s\S]*?)`;/)[1], calm = css.replace(/@media \(prefers-reduced-motion:no-preference\)\{.*\}\}\}?/s, ''); assert.doesNotMatch(calm, /animation|transition/); assert.match(css, /no-preference\)\{[^@]*animation[\s\S]*transition/);
});
test('the choice: the time in words, kept in this browser, and said when it cannot be kept', () => {
  const h = ha.hass; assert.match(A.control(h), /<option value="0" selected>Never</); assert.ok(A.choose('10')); assert.equal(store['windowlit-saver'], '10'); assert.match(A.control(h), /<option value="10" selected>After 10 minutes</); assert.match(A.control(h), /<option value="1">After a minute</); assert.match(A.control(h), /<label for="wl-saver">/);
  store['windowlit-saver'] = 'rubbish'; assert.equal(A.minutes(), 0); full = true; assert.equal(A.choose(2), false); assert.equal(A.minutes(), 2, 'as long as the page lives'); full = false; A.choose(0);
});
test('the 3D code is only asked for when it starts', () => {
  const s = file('idle-anywhere.js'), still = [...s.matchAll(/^import .* from "([^"]+)"/gm)].map((m) => m[1]); assert.deepEqual(still, ['./lang.js', './text.js']); assert.match(s, /await import\("\.\.\/windowlit-card\.js"\)/);
});
test('the scrollbar of the page is not seen beside the house, and the clock is never broken in the middle on a phone', () => {
  assert.match(file('idle-anywhere.js'), /html:has\(>body>dialog\.windowlit-saver\[open\]\)\{overflow:hidden\}/);
  assert.match(file('idle-info.js'), /\.vilo-info \.vt\{[^}]*overflow-wrap:normal\}\s*@media \(max-width:640px\)\{\.vilo-info \.vt\{font-size:min\(8rem,18cqw\)\}\}/);
});
