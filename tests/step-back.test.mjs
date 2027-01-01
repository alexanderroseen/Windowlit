/* The arrow in a panel, Escape and Back in the browser take the same step in settings, layers, photo and help, and focus comes back to where it was. A real Panel on a small page. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { El, body } from './dashboard-page.mjs';
import { speakSwedish } from './speak-swedish.mjs';
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), get = (f) => import(new URL('fn/' + f, W));
const { Panel } = await get('panel.js'), { PhoneView } = await get('phone-view.js'), { drawList, listMain } = await get('tool-list.js'), photo = (await get('photo.js')).default, walk = (await get('walk.js')).default;
const tick = () => new Promise((r) => setTimeout(r, 5));
globalThis.scrollBy = globalThis.scrollTo = () => {}; globalThis.scrollY = 0; globalThis.CSS ??= {}; CSS.escape ??= (s) => s; globalThis.getComputedStyle ??= () => ({ getPropertyValue: () => '' }); El.prototype.getClientRects ??= () => [1]; El.prototype.scrollIntoView ??= () => {};
globalThis.addEventListener = globalThis.addEventListener.bind(globalThis); globalThis.removeEventListener = globalThis.removeEventListener.bind(globalThis);
globalThis.MutationObserver ??= class { observe() {} disconnect() {} };

/** The history of a browser: Back tells the page, and leaving the page is counted. */
function browser() {
  const list = [{ page: 'before' }, { state: { root: true } }]; let i = 1; const H = { left: 0, list, get length() { return list.length; }, get state() { return list[i].state ?? null; }, pushState(s) { list.splice(++i, 9, { state: s }); }, replaceState(s) { list[i] = { state: s }; },
    back() { i--; if (list[i].page) { H.left++; return; } globalThis.dispatchEvent({ type: 'popstate', state: H.state }); } };
  Object.defineProperty(globalThis, 'history', { value: H, configurable: true, writable: true }); return H;
}
function house({ phone = false } = {}) {
  const H = browser(), host = document.createElement('div'); body.appendChild(host); const root = host.attachShadow(); root.innerHTML = `<div class="kort${phone ? ' smal' : ''}"><div class="ram"><canvas tabindex="0"></canvas><div class="hoger"><button class="sgk">s</button><button class="lgk">l</button><button class="fnk">f</button></div></div></div>`;
  const card = root.querySelector('.kort'), k = Object.assign(host, { _card: card, _canvas: root.querySelector('canvas'), _hass: { language: 'en', states: {} } }); root.getElementById = () => null; k._sheet = new Panel(k); k._sheet.mount();
  if (phone) { k._phoneView = new PhoneView(k); k._phoneView.mount(); k._phoneView.touch = { matches: true }; }
  const P = k._sheet; return { H, k, P, root, el: P.el, title: () => P.el.querySelector('h2').textContent, focus: () => root.activeElement, end: () => { P.history.stop(); host.remove(); } };
}
const key = (el, k) => el.dispatchEvent({ type: 'keydown', key: k, target: el, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} });
const WAYS = { 'the arrow': (h) => h.el.querySelector('.sgark-tbk').click(), Escape: (h) => key(h.el.querySelector('.sgark-inre'), 'Escape'), 'Back in the browser': (h) => h.H.back() };
/** A panel with a list and pages, as the settings and the tools have. */
function listed(h, id, title, tabs) {
  const button = h.root.querySelector('.fnk'); button.focus();
  return h.P.openUpOver(button, { id, title, itemList: true, tabs: [{ id: 'itemList', nameLabel: title }, ...tabs], tab: 'itemList', draw: (el, tab) => { el.replaceChildren(); if (tab === 'itemList') drawList(h.P, h.k._hass, tabs, el, title); listMain(h.P, h.k._hass, tab, title, title); } });
}

for (const [way, go] of Object.entries(WAYS)) {
  test(`${way}: from a page in the settings to the list, on the row that was pressed, and then to the house, on the button`, async (c) => {
    const h = house(); c.after(h.end); await listed(h, 'settings', 'Settings', [{ id: 'appearance', nameLabel: 'Appearance' }, { id: 'home', nameLabel: 'Your home' }]);
    const arrow = h.el.querySelector('.sgark-tbk'); assert.equal(arrow.hidden, false); assert.equal(arrow.getAttribute('aria-label'), 'Back to the house');
    h.P.chooseTab('home'); assert.equal(h.title(), 'Your home'); assert.equal(arrow.getAttribute('aria-label'), 'Back to settings');
    go(h); await tick(); assert.equal(h.title(), 'Settings'); assert.equal(h.focus().dataset.flik, 'home'); assert.equal(h.H.left, 0);
    go(h); await tick(); assert.equal(h.P.v, null); assert.equal(h.focus(), h.root.querySelector('.fnk')); assert.equal(h.H.left, 0);
    h.H.back(); await tick(); assert.equal(h.H.left, 1, 'with nothing open Back leaves the page, at once');
  });
  test(`${way}: from the layers on a phone to More, on the same row, and then to the house`, async (c) => {
    const h = house({ phone: true }); c.after(h.end); h.root.querySelector('.lgk').addEventListener('click', () => h.P.openUpOver(h.root.querySelector('.lgk'), { id: 'layer', title: 'Layers', draw: (el) => { el.innerHTML = '<p>x</p>'; } }));
    h.k._phoneView.button.focus(); h.k._phoneView.button.click(); await tick(); const row = h.el.querySelector('[data-key="lgk"]'); row.focus(); row.click(); await tick(); assert.equal(h.title(), 'Layers'); assert.equal(h.el.querySelector('.sgark-tbk').getAttribute('aria-label'), 'Back to More');
    go(h); await tick(); assert.equal(h.title(), 'More'); assert.equal(h.focus().dataset.key, 'lgk'); assert.equal(h.H.left, 0);
    go(h); await tick(); assert.equal(h.P.v, null); assert.equal(h.focus(), h.k._phoneView.button);
  });
  test(`${way}: a film in photo mode is stopped first, then photo mode ends and the list of tools comes back`, async (c) => {
    const h = house(); c.after(h.end); await listed(h, 'planera', 'Design', [{ id: 'photo', nameLabel: 'Photo mode' }]); h.P.chooseTab('photo');
    const m = Object.assign(Object.create(photo), { k: h.k, turnedOn: true, film: {}, focusSurface: { hidden: true }, haltFilm() { this.film = null; } }); h.P.step('photo', { open: () => m.turnedOn && (!m.focusSurface.hidden || !!m.film), close: () => m.inward() });
    go(h); await tick(); assert.equal(m.film, null); assert.equal(h.title(), 'Photo mode'); go(h); await tick(); assert.equal(h.title(), 'Design'); assert.equal(h.focus().dataset.flik, 'photo'); assert.equal(h.H.left, 0);
  });
}
test('photo mode is one of the tools that are on: leaving its page ends it, and the buttons of the house come back', async () => {
  const { Mode } = await get('mode.js'), row = document.createElement('div'), button = document.createElement('button'), frame = { children: [button] };
  const k = { _ovRow: () => row, _ovTakeAway() {}, _hass: { language: 'en' }, _frame_el: frame, _canvas: document.createElement('canvas'), _drawNow() {}, dispatchEvent() {} }; k._mode = new Mode(k);
  const m = Object.create(photo); m.start({ card: k }); assert.deepEqual(k._mode.condition.tools, []);
  Object.assign(m, { turnedOn: true, haltFilm() {}, assignFree() {}, assignDof() {} }); m.hide(true); assert.equal(button.inert, true); assert.deepEqual(k._mode.condition.tools, ['photo']);
  await k._mode.closeAll(); assert.equal(m.turnedOn, false); assert.equal(button.inert, false); assert.equal(button.classList.contains('fotodolj'), false); assert.deepEqual(k._mode.condition.tools, []);
  m.stop(); assert.equal(k._mode.tools.size, 0);
});
test('Escape in the photo panel and in the picture goes the same way as the arrow', () => {
  let back = 0, off = 0; const rad = { closest: () => ({}) }, m = Object.assign(Object.create(photo), { rad, focusSurface: { hidden: true }, film: null, of: () => off++, k: { _sheet: { v: { returnTo() {} }, back: () => back++ } } });
  m.tangentDownward({ key: 'Escape', preventDefault() {} }); assert.deepEqual([back, off], [1, 0]); m.k._sheet.v = null; m.tangentDownward({ key: 'Escape', preventDefault() {} }); assert.deepEqual([back, off], [1, 1]);
});
test('the help of the walk: Escape in the picture and Back close it and not the walk, and focus is on Help again', async (c) => {
  const h = house(); c.after(h.end); const helpButton = document.createElement('button'), tips = document.createElement('div'); tips.innerHTML = '<h3 tabindex="-1">Help</h3>'; tips.hidden = true; h.root.append(helpButton, tips); let off = 0;
  const m = Object.assign(Object.create(walk), { k: h.k, tipsEl: tips, helpButton, surface: h.k._canvas, of: () => off++ }), esc = { key: 'Escape', preventDefault() {}, stopPropagation() {} };
  helpButton.focus(); m.showTips(true); assert.equal(h.focus().nodeName, 'H3'); m.tangentDownward(esc); assert.equal(tips.hidden, true); assert.equal(off, 0); assert.equal(h.focus(), helpButton);
  m.showTips(true); h.H.back(); await tick(); assert.equal(tips.hidden, true); assert.equal(h.focus(), helpButton); assert.equal(h.H.left, 0); m.tangentDownward(esc); assert.equal(off, 1, 'the next one ends the walk');
});
test('what is not saved: the question comes, keep editing stays, and the next Back asks again', async (c) => {
  const h = house(); c.after(h.end); await h.P.openUp({ id: 'x', title: 'X', draw() {}, unsaved: () => true }); let asked = 0; h.P.close = async () => { asked++; return false; };
  h.H.back(); await tick(); assert.equal(asked, 1); assert.ok(h.P.v); assert.equal(h.H.left, 0); h.H.back(); await tick(); assert.equal(asked, 2); assert.equal(h.H.left, 0);
});
test('a dialog of Home Assistant over the panel is closed by itself, and an address that changed is not ours', async (c) => {
  const h = house(); c.after(h.end); await h.P.openUp({ id: 'x', title: 'X', draw() {} });
  h.H.replaceState({ opensDialog: true }); h.H.pushState({ dialog: 'more-info', open: true }); h.H.back(); await tick(); assert.ok(h.P.v, 'the panel is still there'); h.H.back(); await tick(); assert.equal(h.P.v, null); assert.equal(h.H.left, 0);
});
test('in the editor of the card, a dialog of Home Assistant, Back is left alone', async (c) => {
  const h = house(); c.after(h.end); h.H.pushState({ dialog: 'hui-dialog-edit-card', open: true }); const n = h.H.length; await h.P.openUp({ id: 'x', title: 'X', draw() {} }); assert.equal(h.H.length, n);
});
test('panels opened one after the other leave one step in the history', async (c) => {
  const h = house(); c.after(h.end); for (const id of ['a', 'b', 'c']) { await h.P.openUp({ id, title: id, draw() {} }); await h.P.close(); } assert.equal(h.H.length, 3); await h.P.openUp({ id: 'd', title: 'd', draw() {} }); assert.equal(h.H.length, 3); h.H.back(); await tick(); assert.equal(h.P.v, null); assert.equal(h.H.left, 0);
});
test('the arrow says where it leads in Swedish', async (c) => {
  const h = house(); c.after(h.end); h.k._hass = await speakSwedish(W); await listed(h, 'settings', 'Settings', [{ id: 'home', nameLabel: 'Your home' }]); const said = () => h.el.querySelector('.sgark-tbk').getAttribute('aria-label');
  assert.equal(said(), 'Tillbaka till huset'); h.P.chooseTab('home'); assert.equal(said(), 'Tillbaka till inställningar'); assert.equal((await get('lang.js')).say('Back to More'), 'Tillbaka till Mer');
});
/** A walk with the real start and end, in a house without rooms: what it takes from the picture is given. */
async function walking(h) {
  const V = { x: 0, y: 0, z: 0, distanceTo: () => 0 }, { Inside } = await get('indoor-camera.js'), P = Inside.prototype, own = Object.getOwnPropertyDescriptors(P);
  Object.assign(h.k, { _scen: {}, _controls: {}, _data: { room: [], planItems: {} }, _room: [], _assignDisplayMode() {}, _size() {}, _drawNow() {} });
  const m = Object.assign(Object.create(walk), { k: h.k, settTips: true, eyes: 'adult', vision: 'normal', ended: 0, rowButton: document.createElement('button'), ongoing: { hidden: true }, tipsEl: null, buildUi() { this.surface = h.k._canvas; }, teardownUi() {}, camera() {}, roomCheck() {}, ceilings() {}, floorAt: () => 0, places: () => [],
    main: new Uint8Array(1), network: { levels: 1, ground0: 0, W: 1, H: 1, P: 1, floor: new Float32Array(1), interlock: new Uint8Array(1), gx0: 0, gz0: 0, ix: () => 0, iz: () => 0 }, networkData: h.k._data, parked: '', away: '', turn: h.k._placesTurn, of(...a) { if (this.turnedOn) this.ended++; return walk.of.apply(this, a); } }); h.root.append(m.rowButton);
  Object.assign(P, { take: () => ({ p: V, t: V }), ceiling() {}, depth() {} }); try { m.onKind(); } finally { Object.defineProperties(P, own); } m.inside.release = () => {}; assert.equal(m.turnedOn, true); return m;
}
test('Back in the browser ends the walk and stays on the page, and the next one leaves it', async (c) => {
  const h = house(); c.after(h.end); const m = await walking(h); assert.equal(h.H.length, 3, 'one step in the history'); h.H.back(); await tick(); assert.equal(m.turnedOn, false); assert.equal(m.ended, 1); assert.equal(h.H.left, 0); h.H.back(); await tick(); assert.equal(h.H.left, 1);
});
test('a walk with its help and a panel on the way: each Back takes one of them, and there is one step in the history', async (c) => {
  const h = house(); c.after(h.end); const m = await walking(h), tips = document.createElement('div'); tips.innerHTML = '<h3 tabindex="-1">Help</h3>'; tips.hidden = true; h.root.append(tips); Object.assign(m, { tipsEl: tips, helpButton: document.createElement('button') });
  m.showTips(true); assert.equal(h.H.length, 3); h.H.back(); await tick(); assert.equal(tips.hidden, true); assert.equal(m.turnedOn, true); await h.P.openUp({ id: 'x', title: 'X', draw() {} }); assert.equal(h.H.length, 3);
  h.H.back(); await tick(); assert.equal(h.P.v, null); assert.equal(m.turnedOn, true, 'the panel was opened on the way'); h.H.back(); await tick(); assert.equal(m.turnedOn, false); assert.equal(h.H.left, 0); assert.equal(h.H.length, 3);
});
test('a walk that was started beside an open panel: Back ends the walk first, and the arrow and Escape in the panel are for the panel', async (c) => {
  const h = house(); c.after(h.end); await h.P.openUp({ id: 'x', title: 'X', draw() {} }); const m = await walking(h); assert.equal(h.H.length, 3); h.H.back(); await tick(); assert.equal(m.turnedOn, false); assert.ok(h.P.v); h.H.back(); await tick(); assert.equal(h.P.v, null); assert.equal(h.H.left, 0);
  await h.P.openUp({ id: 'x', title: 'X', draw() {} }); const n = await walking(h); h.el.querySelector('.sgark-tbk').click(); await tick(); assert.equal(h.P.v, null); assert.equal(n.turnedOn, true); h.H.back(); await tick(); assert.equal(n.turnedOn, false); assert.equal(h.H.left, 0);
});
test('a walk that was ended with Escape leaves nothing behind: Back leaves the page', async (c) => { const h = house(); c.after(h.end); const m = await walking(h); m.of(); assert.equal(h.P.inside(true), null); h.H.back(); await tick(); assert.equal(h.H.left, 1); assert.equal(m.ended, 1); });
