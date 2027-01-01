import test from 'node:test';
import assert from 'node:assert/strict';
import snowLayer, { updateIdleWeather, SHEETS, OVER, FLAKES, flake, flakeAt } from '../custom_components/windowlit/www/windowlit/fn/idle-snow.js';
import { skyDome, CSS } from '../custom_components/windowlit/www/windowlit/fn/idle-sky.js';

const MOST = 3;   // sheets per kind of weather: every one is a layer over the whole screen
const sheetsOf = (layer) => [...layer.innerHTML.matchAll(/<i style="([^"]*)">(.*?)<\/i>/gs)].map(([, style, body]) => ({
  style: Object.fromEntries(style.split(';').filter(Boolean).map((s) => s.split(':'))), pictures: body.match(/<svg[ >].*?<\/svg>/gs),
  drops: [...body.slice(0, body.indexOf('</svg>')).matchAll(/x="([\d.]+)%" y="([\d.]+)%" width="([\d.]+)" height="([\d.]+)" rx="([\d.]+)" opacity="([\d.]+)"/g)].map((m) => { const [x, y, w, h, r, o] = m.slice(1).map(Number); return { x, y, w, h, r, o }; }) }));
function home(...names) {
  const layers = new Set(), heard = new Set(), scene = Object.fromEntries(names.map((n) => [n, { visible: true }]));
  let made = 0;
  globalThis.document = { hidden: false, addEventListener: (n, f) => { assert.equal(n, 'visibilitychange'); heard.add(f); }, removeEventListener: (n, f) => heard.delete(f),
    createElement: () => { made++; return { style: {}, setAttribute() {}, remove() { layers.delete(this); } }; } };
  const board = { k: { _rest: { el: { prepend: (node) => layers.add(node) } }, _scen: { getObjectByName: (name) => scene[name] } } };
  return { layers, heard, scene, board, made: () => made, see: (hidden) => { document.hidden = hidden; for (const f of [...heard]) f(); } };
}
const count = (layers) => [...layers].reduce((n, l) => n + sheetsOf(l).length, 0);

test('idle weather replaces scene precipitation once and restores visibility', () => {
  const h = home('vader_regn'), rain = h.scene.vader_regn, snow = { visible: true };
  updateIdleWeather(h.board);
  const layer = [...h.layers][0];
  for (let i = 0; i < 100; i++) updateIdleWeather(h.board);
  assert.equal(rain.visible, false);
  assert.deepEqual([...h.layers], [layer]);
  delete h.scene.vader_regn; h.scene.vader_sno = snow;
  updateIdleWeather(h.board);
  assert.equal(rain.visible, true); assert.equal(snow.visible, false); assert.equal(h.layers.size, 1);
  updateIdleWeather(h.board, false);
  assert.equal(snow.visible, true); assert.equal(h.layers.size, 0);
});

test('rain: at most three moving layers, and a hundred updates make no more', () => {
  assert.ok(SHEETS <= MOST);
  for (const names of [['vader_regn']]) {
    const h = home(...names); updateIdleWeather(h.board);
    const n = count(h.layers); assert.ok(n >= names.length && n <= MOST * names.length, `${names}: ${n} layers`);
    for (let i = 0; i < 100; i++) updateIdleWeather(h.board);
    assert.equal(count(h.layers), n); assert.equal(h.made(), names.length); assert.equal(h.heard.size, 1);
    for (const l of h.layers) {
      const css = l.innerHTML.slice(0, l.innerHTML.indexOf('</style>')), body = l.innerHTML.slice(css.length);
      assert.equal(css.match(/will-change/g).length, 1); assert.equal(css.match(/[;{]animation:/g).length, 1); assert.match(css, / i\{[^}]*will-change:transform;animation:/);
      assert.doesNotMatch(body, /will-change|animat|filter/);   // the drops themselves stand still in their sheet
      for (const [, step] of css.matchAll(/(?:from|to)\{([^}]*)\}/g)) assert.match(step, /^(transform|opacity):[^;]*$/);
      assert.match(css, /prefers-reduced-motion:reduce\)\{\.[\w-]+\{display:none\}\}/);
    }
  }
});

test('the snow is drawn picture by picture, never by animations of the browser: they stood still on an iPad', () => {
  const h = home('vader_regn', 'vader_sno'); updateIdleWeather(h.board);
  for (let i = 0; i < 100; i++) updateIdleWeather(h.board);
  assert.equal(h.layers.size, 2); assert.equal(h.made(), 2);
  const html = [...h.layers][0].innerHTML; assert.doesNotMatch(html, /animation|@keyframes|will-change/); assert.match(html, /<canvas aria-hidden="true">/); assert.match(html, /prefers-reduced-motion:reduce\)\{\.vilo-sno\{display:none\}\}/);
  for (let i = 0; i < 500; i++) {
    const q = flake(); assert.ok(q.s >= 1.6 && q.s <= 4 && q.t >= 9 && q.t <= 19 && q.d >= 20);
    for (const [w, h] of [[1180, 820], [820, 1180]]) for (const t of [0, 7.3, 86400]) { const a = flakeAt(q, t, w, h), b = flakeAt(q, t + 0.05, w, h); assert.ok(a[1] >= -q.s && a[1] <= h + q.s); assert.ok(b[1] > a[1] || b[1] < 1.2 * h * 0.05, 'it falls, or begins again at the top'); }
  }
});

test('the layer draws while it is in the page, at the size of the screen, and stops when it is taken away', () => {
  const was = [globalThis.document, globalThis.requestAnimationFrame, globalThis.getComputedStyle], frames = [], drawn = [], g = { setTransform() {}, clearRect() { drawn.push([]); }, beginPath() {}, fill() {}, arc(x, y) { drawn.at(-1).push(y); } }, c = { getContext: () => g, width: 0, height: 0 };
  const d = { isConnected: true, clientWidth: 1180, clientHeight: 820, setAttribute() {}, querySelector: () => c }; globalThis.document = { createElement: () => d }; globalThis.requestAnimationFrame = (f) => frames.push(f); globalThis.getComputedStyle = () => ({ color: 'rgb(1, 2, 3)' });
  try {
    snowLayer({ prepend() {} }); for (let t = 1000; t < 2000; t += 16) frames.shift()(t);
    assert.ok(drawn.length >= 20 && drawn.length <= 31, `${drawn.length} pictures a second`); assert.equal(c.width, 1180); assert.equal(g.fillStyle, 'rgb(1, 2, 3)'); assert.equal(drawn[0].length, FLAKES);
    assert.ok(drawn[5].every((y, i) => y !== drawn[4][i]), 'every flake moves'); d.isConnected = false; frames.shift()(3000); assert.equal(frames.length, 0);
  } finally { [globalThis.document, globalThis.requestAnimationFrame, globalThis.getComputedStyle] = was; }
});

test('snow put aside by the still picture still falls in front of it', () => {
  const h = home('vader_sno'); h.scene.vader_sno = { visible: false, userData: { still: true } }; updateIdleWeather(h.board); assert.equal(h.layers.size, 1);
  updateIdleWeather(h.board, false); assert.equal(h.scene.vader_sno.visible, true);
  const k = home('vader_sno'); k.scene.vader_sno = { visible: false, userData: {} }; updateIdleWeather(k.board); assert.equal(k.layers.size, 0, 'the layer Weather is off');
});

test('a sheet scrolls one whole picture, so the seam cannot be seen', () => {
  const h = home('vader_regn'); updateIdleWeather(h.board);
  for (const l of h.layers) {
    const html = l.innerHTML;
    // the lower picture is half the sheet down and one drift to the right; the sheet moves exactly that far
    assert.match(html, /svg\+svg\{left:var\(--d\);top:50%\}/); assert.match(html, /svg\{[^}]*width:calc\(100% - var\(--d\)\);height:50%;overflow:visible/);
    assert.match(html, /from\{transform:translate3d\(calc\(-1\*var\(--d\)\),-50%,0\)\}to\{transform:translate3d\(0,0,0\)\}/);
    assert.match(html, new RegExp(`top:-${OVER}px;left:calc\\(-1\\*var\\(--d\\)\\);width:calc\\(100% \\+ 3\\*var\\(--d\\)\\);height:calc\\(200% \\+ ${2 * OVER}px\\)`));
    for (const s of sheetsOf(l)) {
      assert.equal(s.pictures.length, 2); assert.equal(s.pictures[0], s.pictures[1]);
      for (const d of s.drops) assert.ok(d.h < OVER && d.x >= 0 && d.x <= 100 && d.y >= 0 && d.y <= 100);
      for (let i = 0; i < 4; i++) assert.ok(s.drops.some((d) => d.y >= i * 25 && d.y < (i + 1) * 25), 'no empty stripe comes by');
    }
  }
});

test('it looks as before: near is larger, faster and clearer, with the same density, slant and colours', () => {
  const h = home('vader_regn'); updateIdleWeather(h.board);
  // on the screen at once, when every drop was a layer of its own (90, spread over 108 % of the width)
  for (const [l, colour, before, slant] of [[[...h.layers][0], '--sg-vila-regn,#b4c6e6', 80, 21]]) {
    assert.ok(l.innerHTML.includes(`var(${colour})`));
    const s = sheetsOf(l), px = s.map((x) => parseFloat(x.style['--d'])), mean = (f) => s.map((x) => x.drops.reduce((n, d) => n + f(d), 0) / x.drops.length);
    for (const row of [mean((d) => d.w), mean((d) => d.h), mean((d) => d.o), s.map((x) => -parseFloat(x.style['--t']))]) for (let i = 1; i < row.length; i++) assert.ok(row[i] > row[i - 1]);
    const seen = s.reduce((n, x, i) => n + x.drops.length * 1280 / (1280 + 2 * px[i]), 0);
    assert.ok(Math.abs(seen / before - 1) < 0.05, `${colour}: ${seen}`);
    assert.ok(Math.abs(px.reduce((a, b) => a + b) / px.length - slant) <= 1);
  }
});

test('the three sheets do not come back in step for five minutes', () => {
  const h = home('vader_regn'); updateIdleWeather(h.board);
  for (const l of h.layers) {
    const [a, b, c] = sheetsOf(l).map((s) => parseFloat(s.style['--t'])), off = (t, p) => Math.abs(t / p - Math.round(t / p));
    for (let t = c; t < 300; t += c) assert.ok(Math.max(off(t, a), off(t, b)) > 0.03, `in step after ${t} s`);
  }
});

test('a hidden page shows no sheets, and nothing is left when the screensaver closes', () => {
  const h = home('vader_regn', 'vader_sno'); updateIdleWeather(h.board);
  const shown = () => [...h.layers].filter((l) => l.style.display !== 'none').length;
  assert.equal(shown(), 2);
  h.see(true); assert.equal(shown(), 0); updateIdleWeather(h.board); assert.equal(shown(), 0);
  h.see(false); assert.equal(shown(), 2);
  h.see(true); delete h.scene.vader_regn; updateIdleWeather(h.board); assert.equal(h.layers.size, 1); assert.equal(h.heard.size, 1);
  updateIdleWeather(h.board, false); assert.equal(h.layers.size, 0); assert.equal(h.heard.size, 0);
  updateIdleWeather(h.board, false); assert.equal(h.heard.size, 0);
  updateIdleWeather(h.board); assert.equal(shown(), 0, 'weather that comes while the page is hidden waits too');
  h.see(false); assert.equal(shown(), 1); assert.equal(h.heard.size, 1);
});

test('the clouds drift in at most two layers, and every cloud is still there', () => {
  const sky = (cover) => skyDome({ state: 'below_horizon', attributes: { elevation: -20 } }, { state: 'cloudy', attributes: { cloud_coverage: cover } }, false).backdrop;
  for (const [cover, clouds] of [[0, 0], [20, 1], [50, 3], [100, 6]]) {
    const html = sky(cover); assert.equal((html.match(/class="vmo"/g) || []).length, clouds);
    assert.equal((html.match(/class="vmd"/g) || []).length, Math.min(2, clouds));
  }
  assert.equal(CSS.match(/[;{]animation:sg-moln/g).length, 1); assert.match(CSS, /\.vmd\{[^}]*animation:sg-moln/); assert.match(CSS, /reduce\)\{\.vilo-himmel \.vmd\{animation:none\}\}/);
});

test('the snow falls in a thread of its own, and in the page when that thread fails', () => {
  const was = { document: globalThis.document, Worker: globalThis.Worker, style: globalThis.getComputedStyle, raf: globalThis.requestAnimationFrame }, workers = [], frames = [];
  const canvas = (given) => ({ setAttribute() {}, remove() {}, getContext: () => ({ setTransform() {} }), ...(given ? { transferControlToOffscreen: () => ({ off: true }) } : {}) });
  let c = canvas(true); const d = { isConnected: true, clientWidth: 100, clientHeight: 50, setAttribute() {}, querySelector: () => c, append(x) { c = x; } };
  try {
    globalThis.document = { hidden: false, createElement: (n) => (n === 'div' ? d : canvas(false)) };
    globalThis.getComputedStyle = () => ({ color: 'white' }); globalThis.requestAnimationFrame = (f) => frames.push(f);
    globalThis.Worker = class { constructor(url) { this.url = String(url); this.sent = []; workers.push(this); } postMessage(m) { this.sent.push(m); } terminate() { this.ended = true; } };
    snowLayer({ prepend() {} });
    assert.equal(workers.length, 1); assert.match(workers[0].url, /snow-worker\.js$/); assert.deepEqual([workers[0].sent[0].w, workers[0].sent[0].h], [100, 50]); assert.equal(frames.length, 0);
    workers[0].onerror(); assert.ok(workers[0].ended); assert.equal(frames.length, 1, 'drawn in the page instead');
  } finally { globalThis.document = was.document; globalThis.Worker = was.Worker; globalThis.getComputedStyle = was.style; globalThis.requestAnimationFrame = was.raf; }
});
