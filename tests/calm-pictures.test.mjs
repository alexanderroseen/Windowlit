import test from 'node:test';
import assert from 'node:assert/strict';
// The 3D card: how often what moves by itself is drawn (overview.js), and settings and saved choices with the names of before. Nothing is drawn.
const elements = {}, box = new Map(); globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => { box.set(k, v); }, removeItem() {} }; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} }); globalThis.screen ??= { width: 1280, height: 800 };
const W = '../custom_components/windowlit/www/windowlit/'; await import(W + 'windowlit-card.js'); const { nextCell } = await import(W + 'overview.js'), Card = elements['windowlit-card'].prototype;

/** Ten seconds on a made-up screen, a tenth of a millisecond at a time. turned: somebody turns the house, which asks for every picture. */
function pictures(quality, hz, turned = false) {
  let at = 0, n = 0, due = false, timer = null; const now = performance.now, later = globalThis.setTimeout, card = { _scen: {}, _q: quality, _latest: 0, _withoutMotion: () => false, _drawNow() { due = true; } };
  performance.now = () => at; globalThis.setTimeout = (f, ms) => { timer = { f, at: at + Math.max(1, ms) }; return 1; };
  try { nextCell(card); for (let i = 1; i <= 1e5; i++) { const beat = Math.floor(i * hz / 1e4) > Math.floor((i - 1) * hz / 1e4); at = i / 10; if (timer && timer.at <= at) { const { f } = timer; timer = null; f(); } if (due && beat) { due = false; n++; at += 0.05; card._latest = at; nextCell(card); if (turned) card._drawNow(); } } } finally { performance.now = now; globalThis.setTimeout = later; }
  return n / 10;
}
test('rain, pets and the bus: at most 30 pictures a second in every quality', () => {
  for (const q of ['low', 'medium', 'high']) for (const hz of [60, 75, 90, 120, 144, 165, 240]) { const n = pictures(q, hz); assert.ok(n <= 30.1 && n >= 24, `${q} ${hz} Hz: ${n}`); }
});
test('whoever turns the house gets every picture of the screen, also in the rain', () => { for (const hz of [60, 120]) { const n = pictures('high', hz, true); assert.ok(n > hz * 0.98, `${hz} Hz: ${n}`); } });
test('nothing is asked for without a house or when motion is unwanted', () => { let n = 0; const k = { _latest: 0, _drawNow() { n++; }, _withoutMotion: () => true }; nextCell(k); nextCell({ ...k, _scen: {} }); assert.equal(k._ovTm, undefined); assert.equal(n, 0); });

test('settings with the names of before: the card waits with everything, then starts once with the home it was given', async () => {
  const k = Object.create(Card), did = []; Object.defineProperty(k, 'isConnected', { value: true }); Object.defineProperty(k, 'shadowRoot', { value: null }); k._sourceStart = () => did.push('source'); k._start = () => did.push('start'); k._build = () => did.push('build'); k._teardown = () => did.push('teardown');
  const plain = Object.create(Card); plain._sourceStart = () => {}; Object.defineProperty(plain, 'shadowRoot', { value: null }); plain.setConfig({ quality: 'high', vila_weather: false }); assert.equal(plain._config.quality, 'high'); assert.equal(plain._config.aspect, '16/10');
  k.setConfig({ quality: 'high', vila_fonster: false }); assert.equal(k._config, undefined); const heard = []; Object.defineProperty(k, 'hass', { set(h) { if (this._unknown) Object.getOwnPropertyDescriptor(Card, 'hass').set.call(this, h); else heard.push(h); } });
  const h = { states: {} }; k.hass = { states: {} }; k.hass = h; k.connectedCallback(); k.disconnectedCallback(); assert.deepEqual([did, heard], [[], []]); k.connectedCallback = () => did.push('connected');
  for (let i = 0; i < 200 && !k._config; i++) await new Promise((r) => setTimeout(r, 5)); assert.equal(k._config.quality, 'high'); assert.equal(k._config.vila_windowPane, false); assert.equal(k._config.idle_windowPane, false); assert.equal(heard.length, 1); assert.equal(heard[0], h); assert.deepEqual(did, ['source', 'connected']);
});
test('what this display saved long ago is read before the first features', async () => {
  const { OLD } = await import(W + 'fn/field-names.js'), old = (n) => [...OLD].find(([, x]) => x === n)[0]; box.set('sg_hus_skarm_typ', old('tile')); box.set('sg_hus_skarmar_cache', JSON.stringify({ standard: {}, [old('displays')]: { a: { [old('nameLabel')]: 'Hall' } } }));
  const L = await Card._fnFetch(0), F = new L.Features({}); assert.equal(F.display.type, 'tile'); assert.deepEqual(F.data.displays, { a: { nameLabel: 'Hall' } });
});
