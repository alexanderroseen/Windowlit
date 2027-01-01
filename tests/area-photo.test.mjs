import test from 'node:test';
import assert from 'node:assert/strict';

// The satellite picture under the map: which pictures are drawn, how they are put beside the home, and that the names can be read on them.
const WWW = process.env.CARD_WWW || new URL('../custom_components/windowlit/www/windowlit/', import.meta.url).href;
const { AreaPhoto, blank, chooseLight, evenSea, lightChosen, nearIn, photoColours, picturesIn, toneOf } = await import(WWW + 'fn/area-photo.js'), M = await import(WWW + 'fn/area-math.js');
const LEVELS = [3, 5, 6, 7, 8, 9, 10, 11, 12], HOME = M.worldOf(59, 15);
const around = (p) => LEVELS.map((z) => { const n = 2 ** z; return { z, x: Math.floor(p.x * n) - 1, y: Math.floor(p.y * n) - 1, wide: 3, high: 3, name: String(z) }; });
const view = (km, w) => ({ ...HOME, s: w * M.kmAcross(HOME.y) / km });

test('the pictures fill the window at every distance, and few are open at a time', () => {
  for (const [w, h, dpr] of [[390, 760, 2], [1024, 768, 1], [1900, 1000, 2]]) for (const km of [0.6, 2, 4, 9, 30, 100, 400, 1500]) {
    const v = view(km, w), l = picturesIn(around(HOME), v, w, h, dpr), n = (p) => 2 ** p.z, c = l[0];
    assert.ok(l.length >= 1 && l.length <= 4, `${km} km: ${l.map((p) => p.z)}`); assert.deepEqual(l.map((p) => p.z), l.map((p) => p.z).sort((a, b) => a - b));
    if (km <= 400) assert.ok(c.x / n(c) <= v.x - w / 2 / v.s && (c.x + 3) / n(c) >= v.x + w / 2 / v.s, `${w} px, ${km} km: the coarsest leaves an edge`);
    const fine = l.at(-1); if (fine.z < 12 && fine.z > 5) assert.ok(v.s / n(fine) * dpr < 2 * 360 * 1.001, `${km} km: a sharper one was there`);
  }
});
test('a home beside the date line has both pieces beside it', async () => {
  const home = M.worldOf(-41, 174.8), pictures = [{ z: 3, x: 6, y: 4, wide: 2, high: 3, name: 'a' }, { z: 3, x: 0, y: 4, wide: 1, high: 3, name: 'b' }];
  const P = new AreaPhoto({ _hass: { callWS: async () => ({ exists: true, source: 'S', pictures }) } }, home, () => {}); assert.equal(await P.read(), true); assert.deepEqual(P.list.map((p) => p.x), [6, 8]); assert.ok(P.there);
  const none = new AreaPhoto({ _hass: { callWS: async () => ({ exists: false }) } }, home, () => {}); assert.equal(await none.read(), false); assert.ok(!none.there);
});
test('what is not seen any more is closed when the new picture is there, and everything when the map closes', async () => {
  let closed = 0, drawn = 0, redrawn = 0; globalThis.createImageBitmap = async () => ({ close() { closed++; } });
  const P = new AreaPhoto({ _hass: { callWS: async (m) => (m.name ? { picture: btoa('x') } : { exists: true, source: 'S', pictures: around(HOME) }) } }, HOME, () => redrawn++); await P.read();
  const ctx = { setTransform() {}, drawImage() { drawn++; }, fillRect() {} }, wait = () => new Promise((r) => setTimeout(r, 20));
  assert.equal(P.draw(ctx, view(4, 390), 390, 760, 2, 0), false); await wait(); assert.ok(redrawn >= 1); assert.equal(P.draw(ctx, view(4, 390), 390, 760, 2, 1), true); const near = P.open.size;
  P.draw(ctx, view(400, 390), 390, 760, 2, 0); assert.equal(closed, 0, 'the old one stays until the new one has come'); await wait(); P.draw(ctx, view(400, 390), 390, 760, 2, 0); assert.equal(closed, near); assert.ok(drawn);
  P.close(); assert.equal(P.open.size, 0);
});
test('a picture that does not come leaves the drawn map, without asking for ever', async () => {
  let asked = 0; const P = new AreaPhoto({ _hass: { callWS: async (m) => { if (!m.name) return { exists: true, source: 'S', pictures: around(HOME) }; asked++; return { picture: null }; } } }, HOME, () => {}); await P.read();
  const ctx = { setTransform() {}, drawImage() { assert.fail('nothing to draw'); }, fillRect() {} }; for (let i = 0; i < 3; i++) { assert.equal(P.draw(ctx, view(4, 390), 390, 760, 2, 0), false); await new Promise((r) => setTimeout(r, 10)); }
  assert.ok(asked <= 4, String(asked));
});
test('the names have an edge that is dark enough whatever the picture shows, day and night', () => {
  const lum = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  for (const n of [0, 0.5, 1]) { const C = photoColours(n); assert.ok((lum(C.text) + 0.05) / (lum(C.halo) + 0.05) >= 7); assert.match(C.road, /^rgba\(\d+,\d+,\d+,0\.\d+\)$/); }
});
test('the painted sea far out gets the colour of the real one, and land and real sea stay as they are', () => {
  assert.deepEqual([...evenSea(new Uint8ClampedArray([24, 44, 77, 255, 23, 43, 76, 255]))], [10, 26, 42, 255, 10, 26, 42, 255]);
  for (const c of [[10, 26, 42], [70, 90, 60], [255, 255, 255], [60, 62, 75], [20, 40, 30]]) assert.deepEqual([...evenSea(new Uint8ClampedArray([...c, 255]))], [...c, 255]);
});
test('at night the picture is still light enough to tell a road from the wood beside it, and no lighter than in the day', () => {
  const show = (v, night) => { const { lift, over } = toneOf(night); return over.map((o) => Math.min(255, v * 255 / (255 - lift)) * o / 255); }, sum = (v, n) => show(v, n).reduce((a, b) => a + b);
  const WOOD = 24, ROAD = 70; for (const n of [0, 0.5, 1]) assert.ok(show(ROAD, n)[1] - show(WOOD, n)[1] > 40, `${n}: ${show(ROAD, n)} beside ${show(WOOD, n)}`);
  assert.ok(sum(ROAD, 1) < sum(ROAD, 0.5) && sum(ROAD, 0.5) < sum(ROAD, 0)); assert.ok(show(ROAD, 1)[2] > show(ROAD, 1)[0], 'the night is blue');
});
test('a lighter map is a choice of this screen, and off from the start', () => {
  const kept = new Map(); globalThis.localStorage = { getItem: (n) => kept.get(n) ?? null, setItem: (n, v) => kept.set(n, v), removeItem: (n) => kept.delete(n) };
  assert.equal(lightChosen(), false); chooseLight(true); assert.equal(lightChosen(), true); chooseLight(false); assert.equal(lightChosen(), false); assert.equal(kept.size, 0);
});
test('aerial photos lie over the satellite picture close to the home, softly, and a place without them keeps the picture', async () => {
  const home = M.worldOf(52.09, 5.12), tiles = [14, 15].flatMap((z) => { const n = 2 ** z, c = Math.floor(home.x * 2 ** 14) - 1, r = Math.floor(home.y * 2 ** 14) - 1, m = z - 13; return Array.from({ length: 9 * m * m }, (_, i) => ({ z, x: c * m + i % (3 * m), y: r * m + Math.floor(i / (3 * m)), wide: 1, high: 1, px: 1024, name: `near-${z}-${i}` })); });
  const at = (km, w) => ({ ...home, s: w * M.kmAcross(home.y) / km });
  for (const [w, h, dpr, km, z] of [[1280, 800, 1, 2.2, 14], [1280, 800, 1, 0.7, 15], [390, 844, 3, 0.6, 15]]) { const l = nearIn(tiles, at(km, w), w, h, dpr); assert.ok(l.length && l.every((p) => p.z === z) && l.length <= 16, `${km} km, ${w} px: ${l.map((p) => p.z)}`); }
  let size = [], lost = new Set(); globalThis.createImageBitmap = async () => ({ close() {} });
  const P = new AreaPhoto({ _hass: { callWS: async (m) => (m.name ? { picture: lost.has(m.name) ? null : btoa('x') } : { exists: true, source: 'S', pictures: around(home), near: true, near_source: 'N', near_pictures: tiles }) } }, home, () => {}); await P.read(); assert.equal(P.source, 'S \u00b7 N'); assert.equal(P.offered, false);
  const ctx = { setTransform() {}, drawImage() { size.push(this.globalAlpha); }, fillRect() {} }, wait = () => new Promise((r) => setTimeout(r, 20)), show = async (km) => { P.draw(ctx, at(km, 800), 800, 600, 1, 0); await wait(); size = []; P.draw(ctx, at(km, 800), 800, 600, 1, 0); return size; };
  assert.ok((await show(6)).every((a) => a === 1)); assert.equal(P.sharp, 0); const half = await show(2.9); assert.ok(half.some((a) => a > 0.1 && a < 0.9) && P.sharp > 0.1 && P.sharp < 0.9); await show(1); assert.equal(P.sharp, 1);
  P.close(); for (const t of tiles) lost.add(t.name); await show(1); assert.equal(P.sharp, 0, 'the streets and the houses stay where a photo is missing'); assert.ok(size.length, 'the satellite picture is there');
  const no = new AreaPhoto({ _hass: { callWS: async () => ({ exists: true, source: 'S', pictures: [], near: false }) } }, home, () => {}); await no.read(); assert.equal(no.offered, true);
});
test('an aerial photo that is partly white paper is not drawn, and white roofs are no paper', () => {
  const of = (white) => new Uint8ClampedArray(Array.from({ length: 1024 }, (_, i) => (i < white ? [255, 255, 255, 255] : [90, 110, 80, 255])).flat());
  assert.equal(blank(of(1024)), true); assert.equal(blank(of(100)), true); assert.equal(blank(of(8)), false); assert.equal(blank(of(0)), false);
});
