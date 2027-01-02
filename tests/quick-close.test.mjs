/* The quick card's picture is sharp when somebody zooms in: the pieces the picture is drawn in, which of them are seen, and when they come and go (quick-close.js, quick-render.js). No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', { THREE, cachedDrawing } = await import('./lamp-home.mjs'), load = (f) => import(W + 'fn/' + f);
const { pictures } = await import('./picture-home.mjs'), C = await load('quick-close.js'), F = await load('quick-files.js'), DATA = new URL(W, import.meta.url);
const { demoSource } = await import(W + 'datasource/demo.js'), { buildHouseEverything, readPlan } = await load('planbuild.js');
const GRID = { cols: 2, rows: 3, box: [0.2, 0.1, 0.8, 0.7] }, ALL = { ox: 0, oy: 0, w: 1, h: 1 }, at = (s, x, y) => ({ s, x, y });

test('the pieces cover the house, and each reaches a little into the next', () => {
  const p = [0, 1, 2, 3, 4, 5].map((i) => C.pieceAt(GRID, i, 0.75)), near = (a, b) => Math.abs(a - b) < 0.003;
  assert.ok(near(p[0][0], 0.2) && near(p[0][1], 0.1) && near(p[5][0] + p[5][2], 0.8) && near(p[5][1] + p[5][3], 0.7));
  assert.ok(p[0][0] + p[0][2] > p[1][0], 'side by side'); assert.ok(p[0][1] + p[0][3] > p[2][1], 'above each other');
  assert.equal(C.gridOf([[[0, 0], [1, 1]]], 'landscape').cols, 3); assert.deepEqual(C.gridOf([[[0, 0], [1, 1]]], 'landscape').box, [0, 0, 1, 1]); assert.equal(C.gridOf([], 'portrait'), null);
});
test('walls of glass have no dots close up: every point is the mean of one that is glass and three that are not', async () => {
  const { DOTTED } = await load('quick-render.js'), look = fs.readFileSync(new URL('fn/scene-look.js', DATA), 'utf8'); assert.match(look.slice(look.indexOf('#ifdef LOOK_GLASS')), /mod\( floor\( gl_FragCoord\.xy \), 2\.0 \); if \( dot4\.x \+ dot4\.y > 0\.5 \) discard/);
  const glass = (x, y) => x % 2 + y % 2 < 0.5, edge = 448;
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1], [7, 12]]) assert.equal(DOTTED.glass.filter(([dx, dy]) => glass(x + edge + dx, y + edge + dy)).length, 1);
  // the whole picture too: made smaller, the points became a pattern of squares
  assert.match(fs.readFileSync(new URL('fn/quick-render.js', DATA), 'utf8'), /else if \(dx \|\| dy\) cam\.setViewOffset\(W, H, -dx, -dy, W, H\);/);
});
test('the garden that is seen round the house is as sharp as the rooms (SKARP-TEMA)', () => {
  const tub = [0.5, 0.25], g = C.gridOf([[[0.23, 0.357], [0.77, 0.357], [0.77, 0.642]]], 'portrait'), has = (q, [x, y]) => x > q.box[0] && x < q.box[2] && y > q.box[1] && y < q.box[3];
  assert.ok(has(g, tub), 'a hot tub above the house'); assert.deepEqual([g.cols, g.rows], [2, 7]); const size = (q, i) => (q.box[i + 2] - q.box[i]) / (i ? q.rows : q.cols);
  assert.ok(size(g, 0) < 0.285 * 1.15 && size(g, 1) < 0.105 * 1.15, 'nearly as many points to the metre as for the house alone');
  const wide = C.gridOf([[[0.13, 0.03], [0.87, 0.03], [0.87, 0.97]]], 'landscape'); assert.deepEqual([wide.cols, wide.rows, wide.box], [4, 2, [0, 0, 1, 1]], 'lying: all of the picture');
  const small = C.gridOf([[[0.48, 0.48], [0.52, 0.48], [0.52, 0.52]]], 'landscape'); assert.deepEqual([small.cols, small.rows], [3, 2], 'a house that is small in its picture: the house alone, never a hundred files');
});
test('a screen never holds more than eight pieces of a picture, and those in the middle go first', () => {
  const g = { cols: 2, rows: 7, box: [0.19, 0.15, 0.81, 0.85] }, z = at(1.5, -100, -150), all = C.seen(g, ALL, z, 400, 600, 0.75), few = C.nearest(g, all, ALL, z, 400, 600, 0.75);
  assert.ok(all.length > C.MOST); assert.equal(few.length, C.MOST); assert.ok([6, 7].every((i) => few.includes(i)), 'the middle row'); assert.ok(few.every((i) => all.includes(i))); assert.deepEqual(few, [...few].sort((a, b) => a - b));
  const two = C.seen(g, ALL, at(4, -600, -900), 400, 600, 0.75); assert.equal(C.nearest(g, two, ALL, at(4, -600, -900), 400, 600, 0.75), two, 'close up: all that is seen');
});
test('only the pieces that are in the frame are asked for', () => {
  assert.deepEqual(C.seen(GRID, ALL, at(1, 0, 0), 400, 600, 0.75), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(C.seen(GRID, ALL, at(4, 0, 0), 400, 600, 0.75), [0], 'the upper left corner'); assert.deepEqual(C.seen(GRID, ALL, at(4, -1200, -1800), 400, 600, 0.75), [], 'the garden in the other corner');
  assert.deepEqual(C.seen(GRID, { ox: -0.45, oy: 0.1, w: 2, h: 1 }, at(2, 0, 0), 400, 600, 0.75), [0, 2], 'where the picture lies in the frame counts');
});
const card = (o = {}) => { const s = { zoom: at(2, 0, 0), asked: [], read: [], changes: 0, stems: ['a', 'x'], close: { ...GRID, pictures: ['a', 'b'] }, ...o }, now = () => ({ close: s.close, stems: s.stems, frame: ALL, zoom: s.zoom, W: 400, H: 600, aspect: 0.75, busy: s.busy, address: (n) => { s.asked.push(n); return n; } });
  s.c = new C.Close(now, () => s.changes++, o.load || (async (u) => { s.read.push(u); return u; }), o.allowed ?? true); return s; };
test('they come when somebody has zoomed in, are asked for once, and go when the zoom is over', async () => {
  const s = card({ zoom: at(1.2, 0, 0) }); await s.c.look(); assert.deepEqual([s.asked.length, s.changes], [0, 0], 'not before');
  s.zoom = at(4, 0, 0); s.busy = true; await s.c.look(); assert.equal(s.asked.length, 0, 'not under the fingers'); s.busy = false;
  await s.c.look(); assert.deepEqual(s.asked, ['a-t1-1280.webp'], 'x has no pieces'); assert.equal(s.changes, 1); assert.match(s.c.of('a'), /^<img [^>]*src="a-t1-1280\.webp"/); assert.equal(s.c.of('x'), '');
  await s.c.look(); assert.equal(s.asked.length, 1); assert.equal(s.changes, 1, 'the card is not drawn again for nothing');
  s.stems = ['b']; await s.c.look(); assert.equal(s.c.of('a'), ''); assert.ok(s.c.of('b'), 'the evening has come');
  s.zoom = at(1, 0, 0); await s.c.look(); assert.equal(s.c.of('b'), ''); assert.equal(s.changes, 3);
});
test('a piece that cannot be read, a screen with little memory: the ordinary picture is left', async () => {
  const s = card({ zoom: at(4, 0, 0), load: async () => { throw new Error('gone'); } }); await s.c.look(); assert.equal(s.c.of('a'), ''); assert.equal(s.changes, 0);
  const weak = card({ zoom: at(4, 0, 0), allowed: false }); await weak.c.look(); assert.equal(weak.asked.length, 0);
  assert.equal(C.may({ deviceMemory: 2 }), false); assert.equal(C.may({ deviceMemory: 8, connection: { saveData: true } }), false); assert.equal(C.may({ deviceMemory: 8 }), true);
});
test('what is late is thrown away', async () => {
  let go; const s = card({ zoom: at(4, 0, 0), load: () => new Promise((ok) => { go = ok; }) }), first = s.c.look(); await new Promise((r) => setImmediate(r));
  s.zoom = at(1, 0, 0); await s.c.look(); go(); await first; assert.equal(s.c.of('a'), ''); assert.equal(s.changes, 0);
});
test('a piece that is still seen is not read again when the view moves, and pictures drawn anew are', async () => {
  const s = card({ zoom: at(4, 0, 0), stems: ['a'] }); await s.c.look(); const first = [...s.read]; assert.equal(first.length, 1);
  s.zoom = at(2, 0, 0); await s.c.look(); assert.ok(s.read.length > 1); assert.equal(s.read.filter((u) => u === first[0]).length, 1, 'it was there already'); assert.equal(s.c.kept.size, s.read.length);
  const n = s.changes; s.close = { ...s.close }; await s.c.look(); assert.equal(s.changes, n + 1, 'the same names, another drawing');
});
test('a card that is taken away lets go of the pieces, without drawing itself', async () => {
  const s = card({ zoom: at(4, 0, 0) }); await s.c.look(); const n = s.changes; s.c.clear(false); assert.equal(s.changes, n); assert.equal(s.c.of('a'), ''); assert.equal(s.c.kept, null);
  await s.c.look(); assert.ok(s.c.of('a'), 'and they come back with the card');
  let go; const late = card({ zoom: at(4, 0, 0), load: () => new Promise((ok) => { go = ok; }) }), run = late.c.look(); await new Promise((r) => setImmediate(r)); late.c.clear(false); go(); await run; assert.equal(late.c.of('a'), ''); assert.equal(late.changes, 0);
});
test('saved pieces get an address only when they are asked for', async () => {
  const asked = [], saved = { format: 1, modelRef: 'm', room: { room: [] }, filer: { 'p-dag-960.webp': 1, 'p-dag-t1-1280.webp': 2, 'p-dag-t2-1280.png': 3 } };
  const d = await F.readSaved({}, 'house', async (h, k) => (/portrait/.test(k) ? null : saved), async (h, f, m) => { asked.push(m); return 'u' + m; });
  assert.deepEqual(asked, [1]); assert.deepEqual([...d.url.keys()], ['p-dag-960.webp']); assert.equal(await d.piece('p-dag-t1-1280.webp'), 'u2'); assert.equal(await d.piece('p-dag-t2-1280.webp'), 'u3'); assert.equal(await d.piece('p-dag-t9-1280.webp'), null);
});

const house = cachedDrawing(async (name) => { const s = await demoSource({ plan: JSON.parse(fs.readFileSync(new URL('demo_homes/' + name + '.json', DATA), 'utf8')), planName: name, language: 'en', permanent: false, guest: true }); return buildHouseEverything(await readPlan(await s.readOut('sg_planritning')), { lat: 65, lon: 21 }); });
/** A red box in the middle of the largest room, drawn whole and in pieces. */
async function drawnHouse(set, more, card = {}) {
  const d = await house('villa-1-storey'), scene = new THREE.Scene(), b = d.room.filter((r) => r.box).map((r) => r.box).sort((p, q) => (q[2] - q[0]) * (q[3] - q[1]) - (p[2] - p[0]) * (p[3] - p[1]))[0];
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 1.6), new THREE.MeshLambertMaterial()); m.position.set((b[0] + b[2]) / 2, 0.2, (b[1] + b[3]) / 2); scene.add(m);
  const k = { _data: d, _fmStorage: {}, _scen: scene, _meshPerName: {}, _hass: { states: {} }, _stat: () => null, _drawNow() {}, _config: {}, ...card }; return { k, p: (await pictures(W, THREE, k, [{ name: 'box', colour: [220, 40, 40], meshes: () => [m] }], [set], more))[set] };
}
const red = (b) => { let x = 0, y = 0, n = 0; for (let j = 0; j < b.height; j++) for (let i = 0; i < b.width; i++) { const q = (j * b.width + i) * 4; if (b.px[q] > b.px[q + 1] * 2 && b.px[q] > 40) { x += i + 0.5; y += j + 0.5; n++; } } return n ? { x: x / n / b.width, y: y / n / b.height, n } : null; };
for (const set of ['house portrait', 'plan']) test(`a thing lies in the same place in the pieces as in the whole picture: ${set}`, async () => {
  const { k, p } = await drawnHouse(set, { close: 160 }), c = p.room.close, stem = c.pictures[0]; assert.match(stem, /-dag$/); assert.ok(['kvall-av', 'kvall-pa', 'natt', 'skymning', 'dag-sno'].every((x) => c.pictures.some((q) => q.endsWith('-' + x))), c.pictures.join());
  for (const q of c.pictures) for (let i = 0; i < c.cols * c.rows; i++) assert.ok(p.files[C.pieceName(q, i)], q + i);
  const whole = red(p.files[stem + '-96.webp']), aspect = p.room.image.width / p.room.image.height; let x = 0, y = 0, n = 0;
  for (let i = 0; i < c.cols * c.rows; i++) { const r = red(p.files[C.pieceName(stem, i)]), [px, py, w, h] = C.pieceAt(c, i, aspect); if (r) { x += (px + r.x * w) * r.n; y += (py + r.y * h) * r.n; n += r.n; } }
  assert.ok(whole && n > whole.n * 4, 'larger in the pieces'); assert.ok(Math.abs(x / n - whole.x) < 0.012 && Math.abs(y / n - whole.y) < 0.012, `${x / n},${y / n} and ${whole.x},${whole.y}`);
  assert.ok(!k._cam.view || !k._cam.view.enabled, 'the camera sees the whole picture again');
});
test('the themes in use are drawn in pieces too, in the dark and lit, and no other theme (SKARP-TEMA)', async () => {
  const T = await load('themes.js'); assert.deepEqual(T.picturesOf(['glass', 'graphite', '', undefined]), ['glass']); assert.deepEqual(T.picturesOf(['birch']), ['birch', 'birch-dark']); assert.deepEqual(T.picturesOf(['focus-green']), ['focus']);
  assert.deepEqual(T.homeThemes({ look: 'glass', evening: { look: 'neon' } }), ['glass', 'neon']); assert.deepEqual(T.homeThemes(null), []); assert.deepEqual(T.homeThemes({ look: 'gone' }), []);
  const themed = { _sceneLook() { this._lookOn = this._lookPause; this._lookIs = { was: true }; }, _readOut: async (n) => (n === 'sg_look' ? { look: 'glass', evening: { look: 'neon' } } : null) };
  const { p } = await drawnHouse('house portrait', { close: 32 }, themed), c = p.room.close, looks = c.pictures.filter((q) => T.PICTURE_LOOKS.some((l) => q.includes(`-${l}-`)));
  assert.ok(p.room.looks.length > 10, 'every theme has its ordinary pictures'); assert.deepEqual(looks.sort(), ['glass-kvall-av', 'glass-kvall-pa', 'neon-kvall-av', 'neon-kvall-pa'].map((x) => 'snabbkort-hus-portrait-' + x));
  for (const q of looks) for (let i = 0; i < c.cols * c.rows; i++) assert.ok(p.files[C.pieceName(q, i)], q + i);
  const none = (await drawnHouse('house portrait', {}, themed)).p; assert.ok(!Object.keys(none.files).some((n) => /-t\d/.test(n)), 'a job without pieces');
});
test('the ordinary pictures are the same with and without pieces, and nothing is drawn in pieces unless asked for', async () => {
  const a = (await drawnHouse('house', {})).p, b = (await drawnHouse('house', { close: 64 })).p; assert.equal(a.room.close, undefined); assert.ok(!Object.keys(a.files).some((n) => /-t\d/.test(n)));
  for (const [n, f] of Object.entries(a.files)) assert.equal(b.files[n].hash, f.hash, n);
});
test('nothing goes dark on the way in: a larger file is read before it is shown, and the lit layer stays the same element', async () => {
  let kind; const was = customElements.define; customElements.define = (n, c) => { if (c.prototype?._zoomInit) kind = c; }; await import(W + 'fn/quick-card.js?close'); customElements.define = was; assert.ok(kind);
  const pic = { sizes: '320px', decoding: 'async' }, box = { clientWidth: 400, clientHeight: 500, style: { getPropertyValue: () => '', setProperty() {} }, classList: { toggle() {} }, querySelector: () => null, querySelectorAll: (q) => (/img\.grund/.test(q) ? [pic] : []) };
  const k = Object.create(kind.prototype); Object.defineProperty(k, 'shadowRoot', { value: { querySelector: (q) => (q === '.bild' ? box : null) } }); Object.assign(k, { _z: { s: 1, x: 0, y: 0 }, _zb: () => 0, _zbL: 0, _closer() {}, _sizes: () => '320px' });
  assert.equal(k._dec(), 'async', 'the start is as before'); k._z = { s: 3, x: 0, y: 0 }; k._sizes = () => '960px';
  try { k._zApply(); } catch (e) { if (pic.sizes !== '960px') throw e; }   // what comes after the pictures needs a whole page
  assert.deepEqual(pic, { sizes: '960px', decoding: 'sync' }); assert.equal(k._dec(), 'sync'); k._z = { s: 1, x: 0, y: 0 }; assert.equal(k._dec(), 'sync', 'also on the way out');
  const src = fs.readFileSync(new URL('fn/quick-card.js', DATA), 'utf8'); assert.match(src, /return \[k, this\._parts \?/, 'one key and one element, with and without pieces');
});

test('the browser is told how wide the picture really is, so that it takes the large file where the small one would be stretched (HEM-BILDSKARPA)', async () => {
  let kind; const was = customElements.define, wide = globalThis.innerWidth; customElements.define = (n, c) => { if (c.prototype?._zoomInit) kind = c; }; await import(W + 'fn/quick-card.js?wide'); customElements.define = was;
  const sizes = (width, layout, z) => parseInt(kind.prototype._sizes.call({ _width: width, _m: { layout }, _z: z }));
  try {
    globalThis.innerWidth = 430; assert.equal(sizes(379, 'image_only'), 379, 'Home on a phone: all of the card'); assert.ok(sizes(379, 'image_only') * 3 > 960, 'three pixels a point: the small file is too small');
    assert.equal(sizes(379, 'below'), 379); assert.equal(sizes(379, 'beside'), 320, 'never less'); assert.equal(sizes(379, 'image_only', { s: 4 }), 1100, 'a phone has a limit for its memory');
    globalThis.innerWidth = 1024; assert.equal(sizes(1000, 'beside'), 560, 'beside the buttons'); assert.equal(sizes(1000, 'image_only'), 1000);
    globalThis.innerWidth = 430; assert.equal(parseInt(kind.prototype._sizes.call({ _width: 430, _m: { layout: 'image_only' }, _across: 1.64 })), 705, 'a picture that is wider than the card says so');
  } finally { globalThis.innerWidth = wide; }
});

test('a standing picture has a third, sharper file, and only a home that was drawn with it is asked for it (HEM-BILDSKARPA)', async () => {
  const { imageSources } = await import(W + 'fn/quick-files.js'), base = (f) => f, widths = (...a) => imageSources(base, ...a).split(', ').map((s) => s.split(' ')[1]).join(' ');
  const up = 'snabbkort-hus-portrait-dag', lying = 'snabbkort-hus-dag';
  assert.equal(widths(up), '960w 1280w', 'pictures from before'); assert.equal(widths(up, [960, 1280, 2048]), '960w 1280w 2048w');
  assert.equal(widths(up, [960, 1280, 2048], 1280), '960w 1280w', 'a screen with little memory'); assert.equal(widths(lying, [960, 1280, 2048]), '960w 1920w', 'the lying ones never have it');
  assert.equal(imageSources(base, up, [960, 2048]), `${up}-960.webp 960w, ${up}-2048.webp 2048w`);
  const { cell } = await import(W + 'fn/quick-render.js'); assert.deepEqual([cell('house', 'portrait', true).w, cell('house', 'landscape', true).w], [2048, 1920]);
});
