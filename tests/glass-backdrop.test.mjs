// Glass: a photo or the camera behind the house. Everything on it can be read, no page asks for the camera by itself, and it is off as soon as nobody looks.
import test from 'node:test';
import assert from 'node:assert/strict';
const kept = new Map(), listeners = {}, made = [];
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const node = (tag) => { const n = { tagName: tag.toUpperCase(), style: {}, children: [], parentElement: null, on: {}, setAttribute() {}, addEventListener(t, f) { n.on[t] = f; }, play: async () => {}, get firstElementChild() { return n.children[0]; },
  append(c) { c.parentElement?.drop(c); n.children.push(c); c.parentElement = n; }, prepend(c) { n.children.unshift(c); c.parentElement = n; }, drop(c) { n.children = n.children.filter((x) => x !== c); }, remove() { n.parentElement?.drop(n); n.parentElement = null; } }; made.push(n); return n; };
globalThis.document = { hidden: false, createElement: node, addEventListener: (t, f) => (listeners[t] = f) };
let state = 'prompt', asked = 0, tracks = [], refuse = null;
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { permissions: { query: async () => ({ state }) }, mediaDevices: { getUserMedia: async (w) => { asked++; assert.equal(w.audio, false); if (refuse) throw Object.assign(new Error('no'), { name: refuse }); const t = { on: true, stop() { t.on = false; }, addEventListener() {} }; tracks.push(t); return { getTracks: () => [t], getVideoTracks: () => [t] }; } } } });
const W = '../custom_components/windowlit/www/windowlit/fn/', G = await import(W + 'glass-backdrop.js'), { DASH_SHAPES, SMOKE, SMOKED, THEMES } = await import(W + 'themes.js'), later = () => new Promise((r) => setTimeout(r, 5));
function card(look = 'glass') { const host = node('div'), canvas = node('canvas'), a = { 'data-look': look }; host.append(canvas); return { host, canvas, a, isConnected: true, shadowRoot: { querySelector: (q) => (q.startsWith('canvas') ? canvas : null) }, getAttribute: (k) => a[k] ?? null, toggleAttribute: (k, on) => { if (on) a[k] = ''; else delete a[k]; } }; }
const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]), ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
const live = () => tracks.filter((t) => t.on).length;

test('text and edges can be seen on a white wall behind the glass, and so can what is on a card over it', () => {
  const c = THEMES.glass.dark, wall = [1, 1, 1].map(() => 255 * G.BRIGHT), over = rgb(c.card).map((v, i) => v * SMOKE + wall[i] * (1 - SMOKE)); assert.ok(DASH_SHAPES.includes(`[data-glass]) :is(.card,.house):not(dialog,dialog *){background-color:${SMOKED}}`) && /^#[0-9a-f]{8}$/.test(SMOKED));
  for (const f of ['text', 'dim', 'lit', 'alert', 'ok']) for (const b of [wall, over]) assert.ok(ratio(rgb(c[f]), b) >= 4.5, `${f} ${ratio(rgb(c[f]), b)}`); for (const b of [wall, over]) assert.ok(ratio(rgb(c.edge), b) >= 3);
});
test('a photo lies behind the house in Glass only, and goes with the theme', () => {
  const k = card(); kept.set('sg_glass', 'photo'); G.sync(k); assert.equal(k.host.children.length, 1, 'no photo yet'); kept.set('sg_glass_photo', 'data:image/jpeg;base64,AA'); G.sync(k);
  assert.equal(k.host.children[0].children[0].tagName, 'IMG'); assert.equal(k.canvas.style.mixBlendMode, 'screen'); assert.ok('data-glass' in k.a);
  k.a['data-look'] = 'neon'; G.sync(k); assert.deepEqual([k.host.children, k.canvas.style.mixBlendMode, 'data-glass' in k.a], [[k.canvas], '', false]); k.isConnected = false;
});
test('no page asks for the camera by itself: there is a button, and a press starts it', async () => {
  kept.set('sg_glass', 'camera'); const k = card(); G.sync(k); await later(); assert.equal(asked, 0); G.sync(k); const b = k.host.children.find((n) => n.tagName === 'BUTTON'); assert.ok(b); assert.match(b.style.cssText, /min-height:44px/);
  b.on.click({ stopPropagation() {} }); await later(); assert.deepEqual([asked, live()], [1, 1]); assert.equal(k.host.children[0].children[0].tagName, 'VIDEO'); assert.ok(!k.host.children.includes(b));
  k._rest = { idling: true }; G.sync(k); assert.equal(live(), 0, 'off in the screensaver'); state = 'granted'; k._rest.idling = false; G.sync(k); await later(); assert.equal(live(), 1, 'allowed before: it comes back by itself');
  document.hidden = true; listeners.visibilitychange(); assert.equal(live(), 0, 'off when the page is hidden'); document.hidden = false; listeners.visibilitychange(); await later(); assert.equal(live(), 1);
  k.a['data-look'] = 'focus'; G.sync(k); assert.equal(live(), 0, 'off in another theme'); k.isConnected = false;
});
test('a camera that is refused is told, and the house is as without', async () => {
  const k = card(); state = 'prompt'; refuse = 'NotAllowedError'; G.sync(k); await G.choose('camera'); assert.match(G.problem(), /not allowed here/); assert.equal(k.canvas.style.mixBlendMode, ''); refuse = 'NotReadableError'; await G.choose('camera'); assert.match(G.problem(), /could not be started/);
  refuse = null; await G.choose('none'); assert.equal(G.problem(), ''); assert.equal(live(), 0); assert.equal(kept.has('sg_glass'), false);
});
