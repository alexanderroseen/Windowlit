/* A light strip, a string and a long fitting shine along their whole shape in the quick card, not as a dot in their middle (LIST-GARAGE). The garage of an example home gets the strips, for no example home has one. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { THREE, lampHome } = await import('./lamp-home.mjs'), { pictures } = await import('./picture-home.mjs');
const W = '../custom_components/windowlit/www/windowlit/', F = W + 'fn/', Q = await import(F + 'quick-lamp-sheet.js'), R = await import(F + 'quick-render.js'), A = await import(F + 'quick-auto.js'), O = await import(F + 'quick-outside.js');
const { demoSource } = await import(W + 'datasource/demo.js'), { buildHouseEverything, readPlan } = await import(F + 'planbuild.js');
const name = 'villa-1-storey', demo = await demoSource({ plan: JSON.parse(fs.readFileSync(new URL(W + 'demo_homes/' + name + '.json', import.meta.url), 'utf8')), planName: name, language: 'en', permanent: false, guest: true }), geo = demo.hass.config;
const built = await buildHouseEverything(await readPlan(await demo.readOut('sg_planritning')), { lat: geo.latitude, lon: geo.longitude }), house = () => structuredClone(built);
const [x0, z0, x1, z1] = house().room.find((r) => r.id === 'garage').box, ENDS = 0.1;
const strip = (o = {}) => ({ type: 'lm_list', nameLabel: 'Strip', x: (x0 + x1) / 2, z: z0 + ENDS, y: 2.2, aimDir: 0, m: [400, 1.6, 0.5], f: ['#efeadb', '#1b1c1e'], entity: 'light.strip', ...o });
const BACK = [[x0 + ENDS, 2.2, z0 + ENDS], [x1 - ENDS, 2.2, z0 + ENDS]], SIDE = [[x1 - ENDS, 2.2, z0 + ENDS], [x1 - ENDS, 2.2, z1 - ENDS]], FRONT = [[x0 + ENDS, 2.2, z1 - ENDS], [x1 - ENDS, 2.2, z1 - ENDS]];
/* The canvas of picture-home.mjs draws no shapes: here it fills polygons and cuts with them, so that the walls cut the masks as in a browser. */
const bare = document.createElement, inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
document.createElement = (n) => {
  const c = bare(n); if (n !== 'canvas') return c; const get = c.getContext.bind(c), set = {}; let P = [];
  const own = { beginPath() { P = []; }, moveTo(...q) { P.push(q); }, lineTo(...q) { P.push(q); }, fill() { const p = c.px, a = Math.round(255 * Number(/,([\d.]+)\)$/.exec(set.fillStyle)?.[1] ?? 1)); for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (inside(P, x + 0.5, y + 0.5)) p.fill(255, (y * c.width + x) * 4, (y * c.width + x) * 4 + 3)[(y * c.width + x) * 4 + 3] = a; },
    drawImage(s, ...a) { const m = /^destination-(in|out)$/.exec(set.globalCompositeOperation); if (!m) return get().drawImage(s, ...a); const p = c.px, q = s.px; for (let i = 3; i < p.length; i += 4) p[i] = p[i] * (m[1] === 'in' ? q[i] : 255 - q[i]) / 255; } };
  c.getContext = () => new Proxy(own, { get: (o, k) => o[k] || get()[k], set: (o, k, v) => { set[k] = v; return true; } }); return c;
};
/** The villa with lamps. items: from the catalogue. drawn: strips from Home Assistant with corners, { entity: [line, …] }. */
async function villa({ items = {}, drawn = {} } = {}) {
  const ents = [...Object.keys(drawn)], k = await lampHome(house(), { items, entities: Object.fromEntries(ents.map((e) => [e, { entity_id: e, area_id: 'garage', name: 'LED strip' }])), outdoor: Object.fromEntries(ents.map((e) => [e, [x0 + 3, z0 + 1, { form: { d: drawn[e], cc: 0.2, s: 0, f: 'own' } }]])) });
  const g = k._data.roomGroups.find((q) => q.id === 'garage'); g.light = [...new Set([...g.light, ...Object.values(items).map((i) => i.entity), ...ents])]; return k;
}
const garage = async (k, set = 'plan') => { const p = (await pictures(W, THREE, k, [], [set]))[set]; return { ...p, room: p.room.room.find((r) => r.id === 'garage') }; };
const lampOf = (r, e = 'light.strip') => r.lamps.find((l) => l.entity === e), S = (o) => ({ states: Object.fromEntries(Object.entries(o).map(([e, p]) => ['light.' + e, { state: p ? 'on' : 'off', attributes: p ? { brightness: Math.round(p * 2.55) } : {} }])) });
const isStraight = (P) => P.length === 2, near = (a, b, off = 0.002) => a.every((v, i) => Math.abs(v - b[i]) < off);

/** How much of the picture with every lamp lit gets through the layers on top of the room's mask in one point, as a browser lays them. */
function through(css, [x, y], fa) {
  const s = css.split(';mask-image')[0]; let dark = 1, any = false; const add = (a) => { dark *= 1 - a; any = true; };
  for (const [, rx, ry, px, py, a] of s.matchAll(/radial-gradient\(ellipse ([\d.]+)% ([\d.]+)% at ([\d.]+)% ([\d.]+)%,rgba\(0,0,0,([\d.]+)\) 25%/g)) add(a * Math.max(0, Math.min(1, (1 - Math.hypot((x * 100 - px) / rx, (y * 100 - py) / ry)) / 0.75)));
  const flat = /linear-gradient\(rgba\(0,0,0,([\d.]+)\)/.exec(s); if (flat) add(Number(flat[1]));
  for (const [, u] of s.matchAll(/url\('data:image\/svg\+xml,([^']+)'\)/g)) {
    const svg = decodeURIComponent(u), w = Number(/viewBox='0 0 (\d+) 1000'/.exec(svg)[1]), legs = Object.fromEntries([...svg.matchAll(/<path id='(p\d+)' d='([^']+)'\/>/g)].map(([, id, d]) => [id, [...d.matchAll(/M(-?\d+) (-?\d+)L(-?\d+) (-?\d+)/g)].map((m) => m.slice(1).map(Number))])); assert.ok(Math.abs(w - 1000 * fa) < 1);
    for (const [, o, uses] of svg.matchAll(/<g opacity='([\d.]+)'>(.*?)<\/g>/g)) add([...uses.matchAll(/<use href='#(p\d+)' stroke-width='(\d+)'\/>/g)].some(([, id, b]) => legs[id].some(([a, c, d, e]) => { const X = x * w - a, Y = y * 1000 - c, dx = d - a, dy = e - c, t = Math.max(0, Math.min(1, (X * dx + Y * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(X - t * dx, Y - t * dy) <= b / 2; })) ? Number(o) : 0);
  }
  return any ? 1 - dark : 1;
}
const layers = (css) => css.split(';mask-image')[0].match(/radial-gradient|linear-gradient|url\('data:/g)?.length || 0;
const room = (lamps, o = {}) => ({ id: 'r', lights: lamps.map((l) => l.entity), box: [0.1, 0.1, 0.5, 0.5], mask: 'm.png', lamps, ...o }), FA = 4 / 3;
const mask = (h, r) => Q.maskCss(h, r, FA, 'm.png'), on = (h, r, q) => through(mask(h, r), q, FA), CEILING = { entity: 'light.ceiling', xy: [0.3, 0.3] };

test('the picture saves where a straight strip runs beside its middle, in the section and in the plan', async () => {
  const k = await villa({ items: { fm_strip001: strip() } });
  for (const set of ['plan', 'house']) { const l = lampOf((await garage(k, set)).room); assert.equal(l.xy.length, 2); assert.equal(l.line.length, 1); assert.ok(isStraight(l.line[0]), set); const [a, b] = l.line[0]; assert.ok(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 0.05, `${set}: ${JSON.stringify(l.line)}`); assert.ok(near([0, 1].map((i) => (a[i] + b[i]) / 2), l.xy, 0.01), 'and the middle is where it was'); }
});
test('a strip turned in the room lies turned in the picture', async () => {
  const [a, b] = lampOf((await garage(await villa({ items: { fm_strip001: strip({ aimDir: 90, x: x0 + ENDS, z: (z0 + z1) / 2 }) } }))).room).line[0], [c, d] = lampOf((await garage(await villa({ items: { fm_strip001: strip() } }))).room).line[0];
  assert.ok(Math.abs((b[0] - a[0]) * (d[0] - c[0]) * FA * FA + (b[1] - a[1]) * (d[1] - c[1])) < 1e-3, 'at right angles to the other one');
});
test('a strip round a corner, from the catalogue and from Home Assistant, is one line with its corner', async () => {
  const f = strip({ x: 0, z: 0, y: 0, corner: [...BACK, SIDE[1]].map(([x, y, z]) => [x, y, z]) }), one = lampOf((await garage(await villa({ items: { fm_strip001: f } }))).room), two = lampOf((await garage(await villa({ drawn: { 'light.strip': [[...BACK, SIDE[1]]] } }))).room);
  for (const l of [one, two]) { assert.equal(l.line.length, 1); assert.equal(l.line[0].length, 3); } one.line[0].forEach((q, i) => assert.ok(near(q, two.line[0][i], 0.005), 'the same place both ways'));
});
test('a strip on two walls that do not meet is two lines, beside the place it had', async () => {
  const l = lampOf((await garage(await villa({ drawn: { 'light.strip': [BACK, FRONT] } }))).room); assert.equal(l.line.length, 2); assert.ok(l.line.every(isStraight)); assert.ok(l.xy.every((v) => v > 0 && v < 1));
});
test('a strip that the house draws, round all four walls, and a long fitting', () => {
  const box = (w, d, x, z) => new THREE.BoxGeometry(w, 0.01, d).toNonIndexed().translate(x, 2.3, z), join = (l) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l.flatMap((q) => [...q.attributes.position.array]), 3)); return g; };
  const lines = (g) => R.lampLines({ _lampM: new Map([['light.x', { meshes: [new THREE.Mesh(g)] }]]) })['light.x'];
  const ring = lines(join([box(6, 0.01, 3, 0), box(6, 0.01, 3, 4), box(0.01, 4, 0, 2), box(0.01, 4, 6, 2)])); assert.equal(ring.length, 4); assert.deepEqual(ring.map((P) => Math.round(Math.hypot(P[0][0] - P[1][0], P[0][2] - P[1][2]))).sort(), [4, 4, 6, 6]);
  assert.equal(lines(box(1.2, 0.2, 1, 1)).length > 0, true, 'a long fitting'); assert.equal(lines(new THREE.SphereGeometry(0.5, 16, 12)), undefined, 'a globe'); assert.equal(lines(box(0.4, 0.02, 0, 0)), undefined, 'a short lamp');
  assert.equal(R.lampLines({ _lampFm: [['light.y', { fm: true, item: { type: 'lm_floorLamp', x: 1, z: 1, m: [90, 80, 160] } }]] })['light.y'], undefined); assert.equal(R.lampLines({ _lampFm: [['light.y', { fm: true, item: { type: 'lm_lightBar', x: 1, z: 1, m: [120, 8, 6] } }]] })['light.y'].length, 1);
  assert.deepEqual(R.lampLines({ _lampFm: [['light.y', { fm: true, item: { type: 'lm_lightBar', x: 1, z: 1, y: 2, m: [8, 120, 6] } }]] })['light.y'].map((P) => P.map((q) => q.map((v) => Math.round(v * 10) / 10))), [[[1, 2, 0.4], [1, 2, 1.6]]], 'deeper than it is wide');
  assert.deepEqual(R.lampLines({}), {});
});
test('a long string has few points in the picture, and a strip that is a dot there has no line', () => {
  const at = ([x, y]) => [x / 10, y / 10], wave = Array.from({ length: 200 }, (_, i) => [i / 25, 5 + Math.sin(i)]); assert.ok(R.lineIn([wave], at).flat().length <= 24); assert.deepEqual(R.lineIn([Array.from({ length: 50 }, (_, i) => [i / 10, 2])], at), [[[0, 0.2], [0.49, 0.2]]]);
  assert.equal(R.lineIn([[[1, 1], [1.1, 1]]], at), null); assert.equal(R.lineIn([[[1, 1], [5, 1]]], () => null), null); assert.equal(R.lineIn(undefined, at), null);
});

const LINE = [[[0.12, 0.12], [0.48, 0.12]]], STRIP = { entity: 'light.strip', xy: [0.3, 0.12], line: LINE };
test('the light follows a straight strip to both of its ends, and leaves the rest of the room dark', () => {
  const h = S({ strip: 100, ceiling: 0 }), r = room([STRIP, { entity: 'light.ceiling', xy: [0.3, 0.42] }]); for (const x of [0.13, 0.2, 0.3, 0.4, 0.47]) assert.ok(on(h, r, [x, 0.125]) > 0.95, `at ${x}`); assert.ok(on(h, r, [0.3, 0.42]) < 0.15); assert.equal(on(h, r, [0.3, 0.49]), 0);
  assert.ok(on(h, room([{ ...STRIP, line: undefined }, r.lamps[1]]), [0.13, 0.125]) < 0.5, 'the round pool did not reach them');
});
test('the light goes round the corner and along both walls', () => {
  const h = S({ strip: 60, ceiling: 0 }), L = room([{ ...STRIP, line: [[[0.12, 0.12], [0.48, 0.12], [0.48, 0.48]]] }, { entity: 'light.ceiling', xy: [0.2, 0.42] }]), two = room([{ ...STRIP, xy: [0.3, 0.3], line: [LINE[0], [[0.12, 0.48], [0.48, 0.48]]] }, CEILING]);
  for (const q of [[0.13, 0.12], [0.48, 0.12], [0.48, 0.3], [0.48, 0.47]]) assert.ok(on(h, L, q) > 0.95, String(q)); assert.ok(on(h, L, [0.2, 0.42]) < 0.15);
  for (const q of [[0.13, 0.12], [0.47, 0.12], [0.13, 0.48], [0.47, 0.48]]) assert.ok(on(h, two, q) > 0.95, String(q)); assert.ok(on(h, two, [0.3, 0.3]) < 0.15, 'nothing in the middle, where the dot is');
});
test('a strip beside a lamp that is off ends before it, only where that lamp stands, and a lamp ends before a dark strip', () => {
  const r = room([{ ...STRIP, line: [[[0.12, 0.12], [0.48, 0.12], [0.48, 0.48]]] }, { entity: 'light.ceiling', xy: [0.2, 0.2] }]), h = S({ strip: 100, ceiling: 0 }); assert.ok(on(h, r, [0.2, 0.2]) < 0.15); assert.ok(on(h, r, [0.41, 0.4]) > 0.5, 'the other wall keeps its light'); assert.ok(on(h, r, [0.13, 0.12]) > 0.95);
  const off = S({ strip: 0, ceiling: 100 }), c = room([STRIP, { entity: 'light.ceiling', xy: [0.3, 0.3] }]); assert.ok(on(off, c, [0.3, 0.3]) > 0.95); for (const x of [0.15, 0.3, 0.45]) assert.ok(on(off, c, [x, 0.12]) < 0.15, `the dark strip at ${x}`);
});
test('a strip round the room has its middle where the ceiling lamp hangs: they are still two lamps', () => {
  const P = [[0.12, 0.12], [0.48, 0.12], [0.48, 0.48], [0.12, 0.48], [0.12, 0.12]], r = room([{ entity: 'light.strip', xy: [0.3, 0.3], line: [P] }, CEILING]);
  const middle = on(S({ strip: 100, ceiling: 0 }), r, [0.3, 0.3]); assert.ok(middle > 0.3 && middle < 0.4, `a strip all the way round lights the middle a little, not as the lamp that hangs there: ${middle}`); assert.ok(on(S({ strip: 100, ceiling: 0 }), r, [0.12, 0.3]) > 0.95); assert.ok(on(S({ strip: 0, ceiling: 100 }), r, [0.12, 0.3]) < 0.15);
});
test('a mirror with a lamp of its own on the same wall does not take the light of a strip round the room, also on the other walls', () => {
  const P = [[0.12, 0.12], [0.48, 0.12], [0.48, 0.48], [0.12, 0.48], [0.12, 0.12]], mirror = { entity: 'light.mirror', xy: [0.3, 0.126], line: [[[0.2, 0.126], [0.4, 0.126]]] }, r = room([{ entity: 'light.strip', xy: [0.3, 0.3], line: [P] }, CEILING, mirror]);
  const h = S({ strip: 100, ceiling: 0, mirror: 0 }); for (const q of [[0.14, 0.3], [0.46, 0.3], [0.3, 0.46]]) assert.ok(on(h, r, q) > 0.8, `beside the strip at ${q}: ${on(h, r, q)}`);
  assert.ok(on(h, r, [0.3, 0.3]) < 0.4, 'the ceiling lamp still looks off'); assert.ok(on(S({ strip: 0, ceiling: 0, mirror: 100 }), r, [0.3, 0.3]) < 0.1, 'the lamp of the mirror does not light the room');
});
test('a weak strip and a strong one: the strength follows the rule for every other lamp, and there is one layer for each lamp', () => {
  const other = { entity: 'light.other', xy: [0.3, 0.48], line: [[[0.12, 0.48], [0.48, 0.48]]] }, off = { entity: 'light.off', xy: [0.3, 0.3] }, r = room([STRIP, other, off]), h = S({ strip: 5, other: 100, off: 0 }), v = on(h, r, [0.2, 0.12]);
  assert.ok(Math.abs(v - Q.strengthOf(5)) < 0.03, String(v)); assert.equal(layers(mask(h, r)), 2); const all = room([STRIP, other]); assert.equal(layers(mask(S({ strip: 5, other: 100 }), all)), 2, 'the room as the weak one, and the strong one on top'); assert.ok(on(S({ strip: 5, other: 100 }), all, [0.2, 0.12]) < 0.6);
  const many = room([{ ...STRIP, line: Array.from({ length: 12 }, (_, i) => [[0.12, 0.12 + i / 40], [0.48, 0.12 + i / 40]]) }, off]); assert.equal(layers(mask(S({ strip: 100, off: 0 }), many)), 1);
});
test('the light fades evenly from the strip, without steps that show', () => {
  const h = S({ strip: 100, ceiling: 0 }), r = room([STRIP, { entity: 'light.ceiling', xy: [0.3, 0.48] }]), v = Array.from({ length: 80 }, (_, i) => on(h, r, [0.3, 0.12 + i / 250])); for (let i = 1; i < v.length; i++) { assert.ok(v[i] <= v[i - 1] + 1e-9); assert.ok(v[i - 1] - v[i] < 0.09, `a step of ${(v[i - 1] - v[i]).toFixed(2)}`); } assert.ok(v[0] > 0.99 && v.at(-1) < 0.01);
});
test('a picture from before the lines, or with one that cannot be read, is shown as before', () => {
  const plain = { entity: 'light.strip', xy: [0.3, 0.12] }, h = S({ strip: 100, ceiling: 0 }), was = mask(h, room([plain, CEILING])); assert.match(was, /radial-gradient\(ellipse /); assert.ok(!was.includes('svg'));
  for (const line of [[], null, 'x', [[]], [[[0.1, 0.1]]], [[[0.1, null], [0.2, 0.3]]], [[1, 2]]]) assert.equal(mask(h, room([{ ...plain, line }, CEILING])), was, JSON.stringify(line));
});

const alpha = (a, w, x, y) => a[(y * w + x) * 4 + 3];
test('on an almost black floor the mask is opened along the strip, and is as before away from it', () => {
  const w = 60, h = 45, was = 77, a = new Uint8ClampedArray(w * h * 4).fill(was); R.openAlong(a, w, h, [[[0.1, 0.5], [0.6, 0.5]]], 0.1);   // 77 of 255 is the 0.3 that was measured
  for (const x of [7, 20, 35]) assert.ok(alpha(a, w, x, 22) > 240, String(alpha(a, w, x, 22))); assert.equal(alpha(a, w, 20, 35), was); assert.equal(alpha(a, w, 55, 22), was); assert.ok(a.every((v) => v >= was)); assert.ok([0, 1, 2].every((i) => a.every((v, j) => j % 4 !== i || v === was)), 'only the alpha');
});
test('only the mask of the room with the strip is another, and its light is let through although the lamps change nothing in the picture', async () => {
  const items = { fm_strip001: strip() }, k = await villa({ items }), bare = await villa({ items: { fm_lamp0001: { ...strip(), m: [10, 10, 10] } } }); for (const q of [k, bare]) q._data.roomGroups.find((g) => g.id === 'kitchen').light = ['light.kitchen'];
  const [a, b] = [await garage(k), await garage(bare)], of = (p, id) => { const f = p.files[Object.keys(p.files).find((n) => n.endsWith(`-${id}.png`))]; return f; };
  assert.equal(lampOf(b.room).line, undefined); assert.equal(of(a, 'kitchen').hash, of(b, 'kitchen').hash); const m = of(a, 'garage'), [p, q] = lampOf(a.room).line[0], at = (f) => alpha(f.px, f.width, Math.floor((p[0] + q[0]) / 2 * f.width), Math.floor((p[1] + q[1]) / 2 * f.height)); assert.equal(at(of(b, 'garage')), 0); assert.ok(at(m) > 200, String(at(m)));
  const w = b.room.poly.map((q) => q[0]), out = m.px.filter((v, i) => i % 4 === 3 && v && ((i >> 2) % m.width + 0.5) / m.width > Math.max(...w) + 0.01).length; assert.equal(out, 0, 'nothing on the other side of the wall');
});
test('a strip outside is drawn from its own light, along all of its points, and gets no line in a room', async () => {
  const P = Array.from({ length: 30 }, (_, i) => [i / 10, 2, -8]), u = { ent: ['light.out'], p: P }, [l] = O.outsideLamps({ outdoorLamps: [u] }, [], (x) => [0.2 + x / 10, 0.9], {}); assert.equal(l.points, 30); assert.equal(l.line, undefined);
  assert.match(O.outsideLayers(S({ out: 100 }), [{ ...l, mask: 'o.png' }], (m) => m)[0][2], /o\.png/); assert.deepEqual(R.lampLines({ _lampM: new Map([['light.out', { outdoor: u, meshes: [] }]]) }), {});
  const k = await villa({ items: { fm_strip001: strip({ x: x1 + 1.5, z: z1 + 2, entity: 'light.out', y: 0.3 }) } }); k._data.roomGroups.forEach((g) => { g.light = []; }); assert.equal(R.hasLines(k), false, 'the pictures of that home are not drawn again');
});

test('a home with a strip in a room is drawn once more by itself, and no other home is', async () => {
  const sign = async (k) => { k._readOut = async () => null; return A.signature(k); }, none = await villa(), k = await villa({ items: { fm_strip001: strip() } }); assert.equal(R.hasLines(none), false); assert.equal(R.hasLines(k), true);
  const plain = Object.assign(Object.create(null), { _data: none._data, _readOut: async () => null }); assert.equal(await sign(none), await A.signature(plain), 'the word for a home without strips is the one it had');
  const now = await sign(k), { _lampM, _lampFm } = k; Object.assign(k, { _lampM: null, _lampFm: null }); const before = await A.signature(k); Object.assign(k, { _lampM, _lampFm }); assert.notEqual(now, before); assert.equal(await A.signature(k), now, 'and the same every time after that');
  const j = { done: { sign: before }, pending: [], trash: [], runs: [] }; assert.equal(A.due(j, now, 1e9, false, true), 'yes'); assert.equal(A.due({ ...j, done: { sign: now } }, now, 1e9, false, true), 'no');
});
