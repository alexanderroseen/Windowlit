import test from 'node:test';
import assert from 'node:assert/strict';
const made = []; globalThis.document = { createElement: () => { const c = { style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, getContext: () => ({ drawImage(...a) { c.drawn = a; } }), remove() { this.gone = true; } }; made.push(c); return c; } };
globalThis.location = { pathname: '/house' }; globalThis.requestAnimationFrame = (f) => f();
const { remember, carryOn, stay, forget, WIDEST } = await import('../custom_components/windowlit/www/windowlit/fn/last-picture.js');
const card = (o = {}) => { const on = {}; return { _config: { type: 'x' }, _scen: {}, _cam: { position: { toArray: () => [1, 2, 3] } }, _controls: { target: { toArray: () => [4, 5, 6] } }, _displayMode: 1, _renderer: { domElement: { width: 3200, height: 1600 }, render() { this.n = (this.n || 0) + 1; } },
  _canvas: { after(x) { this.next = x; } }, get shadowRoot() { return { querySelector: () => ({}) }; }, addEventListener(n, f) { on[n] = f; }, removeEventListener(n) { delete on[n]; }, say: (n) => on[n] && on[n](), assignView(...a) { this.view = a; }, ...o }; };

test('a new card in the same place shows the last picture and stands in the same view until its own is drawn', () => {
  const a = card(), b = card({ _scen: null, _displayMode: 0 }); assert.ok(remember(a)); assert.equal(a._renderer.n, 1); assert.ok(carryOn(b));
  const cv = b._canvas.next; assert.equal(cv.width, WIDEST); assert.equal(cv.attrs['aria-hidden'], 'true'); assert.equal(b._displayMode, 1); assert.ok(!cv.gone);
  assert.deepEqual(b._carried, [[1, 2, 3], [4, 5, 6]]); b.say('sg-hus-klar'); assert.ok(cv.gone); assert.equal(carryOn(card()), false, 'only once');
});
test('not the same card again, not another card, and not a picture that was never drawn', () => {
  const a = card(); remember(a); assert.equal(carryOn(a), false); assert.equal(carryOn(card({ _config: { type: 'y' } })), false); forget(); assert.equal(carryOn(card()), false);
  assert.equal(remember(card({ _scen: null })), false); assert.equal(remember(card({ _glIsLost: true })), false); assert.equal(remember(card({ _renderer: { domElement: { width: 9, height: 9 }, render() { throw new Error('lost'); } } })), false);
});
test('walking about keeps the picture but not the view, and a parked scene is let go', () => {
  let left = 0; const a = card({ _gaOn: true, _rest: { leave: () => left++ } }), b = card({ _displayMode: 0 }); remember(a); assert.ok(carryOn(b)); assert.equal(left, 1); assert.equal(b._displayMode, 0); b.say('sg-hus-klar'); assert.equal(b._carried, undefined);
});
test('a house that is built again after something was saved is covered by its last picture, by one only, until the new one is there', () => {
  let over = null; const k = card({ shadowRoot: { querySelector: (s) => s === '.sglast' ? over : {} } }), after = k._canvas.after; k._canvas.after = function (x) { after.call(this, x); over = x; };
  assert.equal(stay(k), true); assert.equal(stay(k), false, 'the one that lies there stays'); assert.equal(k._carried, undefined); assert.ok(!over.gone); k.say('sg-hus-klar'); assert.ok(over.gone);
  assert.equal(stay(card({ _scen: null })), false); assert.equal(carryOn(card()), false, 'nothing for another card');
});

// ---- the first picture of a page that is opened
function browser() {   // as little of the database of a browser as is used
  const rows = new Map(); globalThis.indexedDB = { rows, open() {
    const q = {}, store = {
      get(k) { const r = {}; queueMicrotask(() => { r.result = rows.get(k); }); return r; }, put(v, k) { rows.set(k, v); }, delete(k) { rows.delete(k); },
      openCursor() { const r = {}, all = [...rows]; let i = 0; const next = () => { r.result = i < all.length ? { key: all[i][0], value: all[i][1], continue() { i++; queueMicrotask(next); } } : null; r.onsuccess(); }; queueMicrotask(next); return r; } };
    q.result = { close() {}, transaction() { const tx = { objectStore: () => store }; setTimeout(() => tx.oncomplete(), 5); return tx; } }; queueMicrotask(() => q.onsuccess()); return q;
  } };
  globalThis.innerWidth = 1280; globalThis.innerHeight = 900; globalThis.createImageBitmap = async (b) => ({ width: b.w, height: b.h, close() {} }); return rows;
}
const live = (o = {}) => { const c = card({ isConnected: true, _hass: { user: { id: 'anna' }, states: { 'sun.sun': { state: 'above_horizon' } } }, _drawNow() { this.drawn = (this.drawn || 0) + 1; }, parts: [], ...o });
  c._cam = o._cam || { position: { toArray: () => c.at || [1, 2, 3] } }; c._scen = o._scen === null ? null : { traverse: (f) => c.parts.forEach(f) }; let over = null; c._canvas = { after(x) { this.next = over = x; const r = x.remove; x.remove = () => { r.call(x); over = null; }; } };
  Object.defineProperty(c, 'shadowRoot', { get: () => ({ querySelector: (s) => s === '.sglast' ? over : {} }) }); return c; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { firstPicture, slot } = await import('../custom_components/windowlit/www/windowlit/fn/last-picture.js');
const make = document.createElement; document.createElement = (t) => { const c = make(t); c.toBlob = (f) => f({ w: c.width, h: c.height }); return c; };
/** Opens a page and lets it become ready and settle. */
async function visit(t, c, between = () => {}) {
  const real = globalThis.setTimeout; globalThis.setTimeout = (f, ms, ...a) => real(f, ms === 5e3 ? 20 : ms, ...a); t.after(() => { globalThis.setTimeout = real; });
  const shown = await firstPicture(c); c.say('sg-hus-klar'); between(); await sleep(60); globalThis.setTimeout = real; return shown;
}

/** Is there a picture? The card is ready after that, so that nothing waits. */
const shows = async (c) => { const v = await firstPicture(c); c.say('sg-hus-klar'); return v; };

test('the house of the last visit is there at once, without signs, until its own is drawn', async (t) => {
  const rows = browser(); forget(); const sign = { isSprite: true, visible: true, name: '' }, robot = { visible: true, name: 'robot_1' }, wall = { visible: true, name: 'wall' }; let seen;
  const a = live({ parts: [sign, robot, wall] }); a._renderer.render = () => { seen = [sign.visible, robot.visible, wall.visible]; };
  assert.equal(await visit(t, a), false, 'the first time there is none'); assert.deepEqual(seen, [false, false, true]); assert.ok(sign.visible && robot.visible && a.drawn); assert.equal(rows.size, 1); assert.equal([...rows.values()][0].blob.w, 1280);
  let gone = 0; const b = live({ _touch6: { takeAway: () => gone++ } }); assert.equal(await firstPicture(b), true); assert.equal(gone, 1); const cv = b._canvas.next; assert.ok(!cv.gone); assert.equal(b._carried, undefined, 'the view is its own'); b.say('sg-hus-klar'); assert.ok(cv.gone);
});
test('each person, day and night, and each shape of the window has its own picture', async (t) => {
  browser(); await visit(t, live()); assert.equal(await shows(live({ _hass: { user: { id: 'bo' }, states: {} } })), false);
  assert.equal(await shows(live({ _hass: { user: { id: 'anna' }, states: { 'sun.sun': { state: 'below_horizon' } } } })), false);
  innerWidth = 390; assert.equal(await shows(live()), false); innerWidth = 1300; assert.equal(await shows(live()), true); assert.equal(slot(live({ _hass: { demo: true } })), null);
});
test('a view that somebody has moved, walking about, an example home and a link are not kept', async (t) => {
  const rows = browser(), moved = live(); await visit(t, moved, () => { moved.at = [9, 2, 3]; }); await visit(t, live({ _gaOn: true })); await visit(t, live({ _data: { exampleHouse: true } })); await visit(t, live({ _carried: [[1, 2, 3], [4, 5, 6]] }));
  location.hash = '#kitchen'; await visit(t, live()); location.hash = ''; assert.equal(rows.size, 0);
});
test('an old picture is not shown, only a few are kept, and a browser that keeps nothing starts as before', async (t) => {
  const rows = browser(); for (let i = 0; i < 12; i++) rows.set('p' + i, { at: Date.now() - i * 1000 }); rows.set('old', { at: 0 }); await visit(t, live()); assert.equal(rows.size, 8); assert.ok(!rows.has('old'));
  for (const v of rows.values()) v.at = Date.now() - 40 * 864e5; assert.equal(await shows(live()), false);
  globalThis.indexedDB = { open() { throw new Error('private window'); } }; assert.equal(await visit(t, live()), false); delete globalThis.indexedDB; assert.equal(await shows(live()), false);
});
test('in the same window the picture has the size the view had, and in another it fills the card', async (t) => {
  browser(); const a = live(); Object.assign(a._canvas, { clientWidth: 600, clientHeight: 800 }); await visit(t, a);
  const b = live({ _frame_el: { style: {} } }); await firstPicture(b); assert.equal(b._canvas.next.style.width, '600px'); assert.equal(b._frame_el.style.minHeight, '800px'); b.say('sg-hus-klar'); assert.equal(b._frame_el.style.minHeight, '');
  innerWidth = 1300; const c = live({ _frame_el: { style: {} } }); await shows(c); assert.equal(c._canvas.next.style.width, '100%'); assert.equal(c._frame_el.style.minHeight, undefined);
});
test('a house that is ready before the picture has been read is not covered', async (t) => {
  browser(); await visit(t, live()); const b = live(), p = firstPicture(b); b.say('sg-hus-klar'); assert.equal(await p, false); assert.equal(b._canvas.next, undefined);
});
test('the picture goes away when the house is shown, before everything else in the card is there, and is not laid on top of it later', async (t) => {
  browser(); await visit(t, live()); const b = live(), on = {}; b.addEventListener = (n, f) => { (on[n] ||= []).push(f); }; b.removeEventListener = (n, f) => { on[n] = (on[n] || []).filter((x) => x !== f); };
  assert.equal(await firstPicture(b), true); on['sg-hus-syns'].slice().forEach((f) => f()); assert.ok(b._canvas.next.gone);
  const c = live(), late = {}; c.addEventListener = (n, f) => { (late[n] ||= []).push(f); }; const p = firstPicture(c); late['sg-hus-syns'].forEach((f) => f()); assert.equal(await p, false);
});
