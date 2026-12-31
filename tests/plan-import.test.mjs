/* Files from other programs: a right one becomes a house with the right measurements, and one that is broken, empty, locked or too large says why and what to do. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { deflateRawSync } from 'node:zlib';
import { zip, homeXml, sh3d, wallXml, elXml, pdf, obj } from './plan-import-files.mjs';

globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.document ??= { createElement: () => ({ getContext: () => ({}), style: {}, setAttribute() {}, append() {} }), head: { append() {} }, addEventListener() {}, baseURI: 'http://localhost/' };
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } };
const F = '../custom_components/windowlit/www/windowlit/fn/', K = await import(F + 'kit.js'), types = await K.types(async (p) => JSON.parse(await readFile(new URL(F + p, import.meta.url), 'utf8'))), kinds = { types, shelves: K.SHELVES };
const S = await import(F + 'plan-import-sh3d.js'), P = await import(F + 'plan-import-pdf.js'), O = await import(F + 'plan-import-obj.js'), I = await import(F + 'plan-import.js'), { convert } = await import(F + 'glb-house.js'), { english, told } = await import(F + 'plan-check.js');
const file = (b, name) => new File([b], name), r2 = (n) => Math.round(n * 100) / 100, near = (a, b, by = 0.011) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const refuse = (p, re) => assert.rejects(p, (e) => { assert.match(e.message, re); assert.ok(!/undefined|TypeError|\{\w\}/.test(e.message), e.message); return true; });

// ---- Sweet Home 3D
const home = (o, z, h = {}) => I.readHome(file(sh3d(o, z), 'home.sh3d'), { areas: { k: { area_id: 'koket', name: 'kitchen' } }, ...h }, kinds);
test('a home from Sweet Home 3D: walls, rooms, doors, windows, floors and north in metres', async () => {
  const r = await home(), p = r.plan, xs = p.wallList.flatMap((w) => [w.a[0], w.b[0]]), zs = p.wallList.flatMap((w) => [w.a[1], w.b[1]]);
  assert.deepEqual([Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)], [10, 8]); assert.deepEqual(r.wrong, []); assert.equal(p.north, 90); assert.equal(p.storeys, 2); assert.equal(p.ceilHeight, 2.5);
  assert.deepEqual(p.wallList.map((w) => [w.storey, w.t]), [[0, 0.2], [0, 0.2], [0, 0.2], [0, 0.2], [0, 0.1], [1, 0.2], [1, 0.2], [1, 0.2], [1, 0.2]]);
  assert.deepEqual(p.room.slice(0, 2).map((q) => [q.nameLabel, q.area_id || '', q.p]), [['Living room', '', [[0, 0], [6, 0], [6, 8], [0, 8]]], ['Kitchen', 'koket', [[6, 0], [10, 0], [10, 8], [6, 8]]]]);
  const at = (o) => { const w = p.wallList.find((q) => q.id === o.wall), l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); return [0, 1].map((i) => r2(w.a[i] + (w.b[i] - w.a[i]) * o.pos / l)); };
  assert.deepEqual(p.openings.map((o) => [o.type, ...at(o), o.width, o.height, o.sill, o.passage || '']), [['door', 3, 8, 1, 2.1, 0, ''], ['windowPane', 3, 0, 1.6, 1.2, 0.9, ''], ['door', 6, 4, 0.9, 2.08, 0, 'wall'], ['door', 8, 8, 1, 2.085, 0, '']], 'the open door stands out from its wall, and its hole is in the wall');
});
test('a floor without rooms gets the ones its walls close in, and it is told', async () => {
  const r = await home(), up = r.plan.room.filter((q) => q.storey === 1); assert.equal(up.length, 1); const x = up[0].p.map((q) => q[0]), z = up[0].p.map((q) => q[1]); near(Math.max(...x) - Math.min(...x), 9.8, 0.11); near(Math.max(...z) - Math.min(...z), 7.8, 0.11);
  assert.match(told(r.notes, english).join(), /No rooms were drawn on floor Upstairs\. 1 were found/);
});
test('furniture: found by name and size, turned the right way, also out of a group and with a name in French; the rest is listed', async () => {
  const r = await home(); assert.deepEqual(r.furniture.map((q) => [q.type, q.x, q.z, q.storey, q.aimDir, q.m]), [['bed', 1.5, 6, 0, 90, [160, 200, 60]], ['sofa', 3, 0.6, 0, 0, [210, 90, 85]]]); assert.deepEqual(r.unfit, [['Zorblax & co', 1]]);
  const m = S.matcher(kinds); assert.equal(m(['Books'], [0.2, 0.15, 0.25]), null); assert.equal(m(['Box'], [0.4, 0.4, 0.4]), null); assert.equal(m(['Sofa'], [0.2, 0.1, 0.1]), null, 'a sofa for a doll'); assert.equal(m(['Table'], [1.6, 0.9, 0.75]).id, 'diningTable'); assert.equal(m(['Modern toilet'], [0.36, 0.54, 0.3], 0.12).id, 'toilet');
  const none = await I.readHome(file(sh3d(), 'home.sh3d'), {}, null); assert.equal(none.furniture, undefined); assert.equal(none.count.walls, 9);
});
test('a railing, a foundation, a curved wall, a layer on the same height and a window in the air', async () => {
  const lev = (id, name, y) => elXml('level', { id, name, elevation: y, floorThickness: 12, height: 250 });
  const r = await home({ upstairs: false, extra: lev('B', 'Base', -100) + lev('E', 'Layer', 0) + wallXml('B', [0, 0, 1000, 0], { height: 90 }) + wallXml('L0', [100, 300, 300, 300], { height: 100 }) + wallXml('E', [1200, 0, 1200, 400], { arcExtent: 3.1415927 }) + elXml('doorOrWindow', { id: 'x', level: 'L0', name: 'Lost window', x: 300, y: 300, width: 80, depth: 10, height: 100, elevation: 90 }) }), all = told([...r.left, ...r.notes], english).join('|');
  assert.equal(r.plan.storeys, 1); assert.match(all, /Floor Base: its walls are only 0\.9 m high/); assert.match(all, /Walls lower than 1\.5 m: 1\./); assert.match(all, /stand in no wall \(1\): Lost window/); assert.doesNotMatch(all, /Curved walls/); assert.match(all, /Ground and Layer are on the same height/);
  const [arc, ...rest] = r.plan.wallList.slice(5), bow = (await import(F + 'round-wall.js')).pieces(arc); assert.deepEqual([rest.length, arc.a, arc.b, Math.abs(arc.arc)], [0, [12, 0], [12, 4], 180], 'one round wall'); for (const w of bow) { near(Math.hypot(w.a[0] - 12, w.a[1] - 2), 2); assert.ok(w.a[0] >= 12 - 1e-9, 'a turn above 0 is clockwise: down the page it stands out to the right'); } });
const curved = (e, extra = '', o = {}) => S.toDrawing(S.parseXml(homeXml({ upstairs: false, extra: wallXml('L0', [2000, 200, 2300, 600], { arcExtent: e }) + extra })), o);
/* Where Sweet Home 3D itself has the middle of the circle and of the wall: getArcCircleCenter and getUnjoinedShapePoints in its Wall.java, in centimetres. */
const theirs = ([x1, y1], [x2, y2], e) => { const k = Math.abs(e) > Math.PI ? -(Math.PI + e) / 2 : (Math.PI - e) / 2, d = -(Math.tan(k) * Math.hypot(x2 - x1, y2 - y1) / 2), v = Math.atan2(x1 - x2, y2 - y1), c = [(x1 + x2) / 2 + d * Math.cos(v), (y1 + y2) / 2 + d * Math.sin(v)], R = Math.hypot(c[0] - x1, c[1] - y1), from = Math.atan2(c[1] - y1, c[0] - x1) + 2 * Math.atan2(y1 - y2, x2 - x1); return { c, R, mid: [c[0] + R * Math.cos(from + e / 2), c[1] - R * Math.sin(from + e / 2)] }; };
test('a curved wall lies where Sweet Home 3D has it, whichever way and how far it turns, as pieces and as round walls', async () => {
  const { lengthOf, pointAt } = await import(F + 'round-wall.js');
  for (const e of [-6, -4, -3.1415927, -1, -0.2, 0.2, 1, 3.1415927, 4, 6]) {
    const t = theirs([2000, 200], [2300, 600], e), p = curved(e).drawing.walls.slice(5), P = [p[0].a, ...p.map((w) => w.b)], len = p.reduce((s, w) => s + Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), 0);
    assert.deepEqual([P[0], P.at(-1)], [[20, 2], [23, 6]]); for (const q of P) near(Math.hypot(q[0] - t.c[0] / 100, q[1] - t.c[1] / 100), t.R / 100, 0.003); near(len, t.R / 100 * Math.abs(e), 0.02 * t.R / 100 * Math.abs(e)); near(Math.min(...P.slice(1).map((q, i) => Math.hypot((q[0] + P[i][0]) / 2 - t.mid[0] / 100, (q[1] + P[i][1]) / 2 - t.mid[1] / 100)).concat(P.map((q) => Math.hypot(q[0] - t.mid[0] / 100, q[1] - t.mid[1] / 100)))), 0, 0.03);
    const w = curved(e, '', { round: true }).drawing.walls.slice(5); assert.equal(w.length, Math.abs(e) > 3.15 ? 2 : 1); assert.ok(w.every((x) => x.arc * e > 0 && Math.abs(x.arc) <= 180)); near(w.reduce((s, x) => s + Math.abs(x.arc), 0), Math.abs(e) * 180 / Math.PI, 0.01); const mid = w.length > 1 ? w[0].b : pointAt(w[0], lengthOf(w[0]) / 2).p; near(mid[0], t.mid[0] / 100, 0.002); near(mid[1], t.mid[1] / 100, 0.002);
  }
});
test('a door in a curved wall keeps its width and its place, as pieces and as a round wall', async () => {
  const { lengthOf } = await import(F + 'round-wall.js');
  const t = theirs([2000, 200], [2300, 600], 2.2), door = elXml('doorOrWindow', { id: 'q', level: 'L0', name: 'Door', x: t.mid[0], y: t.mid[1], angle: Math.atan2(4, 3), width: 100, depth: 20, height: 210 });
  for (const round of [false, true]) { const r = curved(2.2, door, { round }), o = r.drawing.openings.at(-1), w = r.drawing.walls.find((x) => x.id === o.wall); assert.equal(r.left.length, 0); assert.equal(o.width, 1); assert.equal(!!w.arc, round); if (round) { near(o.along, lengthOf(w) / 2, 0.002); near(o.pos, 2.5, 0.002); } else { const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); assert.ok(L >= 1.099); near(w.a[0] + (w.b[0] - w.a[0]) * o.pos / L, t.mid[0] / 100, 0.08); near(w.a[1] + (w.b[1] - w.a[1]) * o.pos / L, t.mid[1] / 100, 0.08); } assert.ok(r.drawing.walls.every((x) => !('of' in x) && !('storey' in x) && x.floor === 0)); }
});
test('a room along a curved wall has no more corners than a room may have, and keeps its size', () => {
  const p = Array.from({ length: 90 }, (_, i) => [4 * Math.cos(i * Math.PI / 45), 4 * Math.sin(i * Math.PI / 45)]), q = S.thin(p), size = (P) => Math.abs(P.reduce((s, [a, b], i) => { const [c, d] = P[(i + 1) % P.length]; return s + a * d - c * b; }, 0)) / 2; assert.equal(q.length, 64); near(size(q), size(p), 0.2); assert.deepEqual(S.thin(p.slice(0, 5)), p.slice(0, 5));
});
test('a file that is not packed is read as well, and the biggest file says how large it may be', async () => {
  assert.equal((await home({}, { store: true })).count.walls, 9); await refuse(S.read(file(sh3d(), 'a'), {}, { file: 1000, xml: 1e6 }), /larger than 0 MB/); await refuse(S.read(file(sh3d(), 'a'), {}, { ...S.LIMITS, xml: 500 }), /larger than/);
  const big = { size: 600 * 1048576, slice() { throw new Error('it was read'); } }; await refuse(S.read(big), /larger than 500 MB/);
  const bomb = zip({ 'Home.xml': '<home>' + ' '.repeat(3e6) + '</home>' }, { lie: 100 }); await refuse(S.read(file(bomb, 'a'), {}, { ...S.LIMITS, xml: 1e6 }), /larger than 1 MB/);
});
test('broken, empty, locked, old and other files from Sweet Home 3D are refused with what to do', async () => {
  const b = sh3d(), read = (x) => S.read(file(x, 'a.sh3d')); await refuse(read(''), /file is empty/); await refuse(read('hello'), /damaged/); for (const n of [20, 400, b.length - 30]) await refuse(read(b.subarray(0, n)), /damaged/);
  const bent = Buffer.from(b); bent.fill(0xff, b.indexOf('Home.xml') + 40, b.indexOf('Home.xml') + 90); await refuse(read(bent), /damaged/); await refuse(read(sh3d({}, { locked: true })), /password/);
  await refuse(read(zip({ Home: 'java', '1/a.obj': 'v' })), /older Sweet Home 3D\. Open it in version 5\.3 or later, save it again/); await refuse(read(zip({ 'a.txt': 'x' })), /no Sweet Home 3D home/);
  for (const x of ['', '<home>', '<home></hom>', '<other/>', '<home/><home/>', homeXml().replace('</home>', '')]) await refuse(read(zip({ 'Home.xml': x })), /damaged/); await refuse(read(zip({ 'Home.xml': "<home version='7'/>" })), /no walls and no rooms/);
  await refuse(I.readHome(file(zip({ 'Home.xml': "<home version='7'><wall xStart='x'/></home>" }), 'a'), {}, null), /no walls/);
});
test('what the box says: the picture, what did not come, and names cannot be code', async () => {
  const r = await home({ extra: elXml('pieceOfFurniture', { id: 'z', level: 'L0', name: '&lt;img src=x>', x: 200, y: 200, width: 50, depth: 50, height: 50 }) }), html = I.reviewHtml(r, { file: '<b>.sh3d', replaces: true, own: 3 });
  assert.equal(html.match(/<figure>/g).length, 2); assert.match(html, /<figcaption>Upstairs/); assert.doesNotMatch(html, /<img|<b>/); assert.match(html, /not in the catalogue \(2\)/); assert.match(html, /Walls: 9, rooms: 3, doors and windows: 4\. Pieces of furniture: 2\./); assert.match(html, /Replace the drawing</); assert.match(html, /already has furniture \(3\)/); assert.match(I.reviewHtml(r), /Use the drawing</);
});

// ---- PDF. A canvas that only remembers where lines go: 1:100 on the page, so a metre is 28.35 points.
const PT = 72 / 2.54, plan = [[0, 0, 10, 0], [10, 0, 10, 8], [10, 8, 0, 8], [0, 8, 0, 0], [6, 0, 6, 8]].map(([a, b, c, d]) => `${50 + a * PT} ${700 - b * PT} m ${50 + c * PT} ${700 - d * PT} l S`).join('\n');
class Matrix { constructor(m = [1, 0, 0, 1, 0, 0]) { [this.a, this.b, this.c, this.d, this.e, this.f] = m; } }
globalThis.DOMMatrix ??= Matrix; globalThis.Path2D ??= class {}; globalThis.ImageData ??= class {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
function canvas() {
  const lines = [], stack = []; let m = [1, 0, 0, 1, 0, 0], last = null; const mul = (p, q) => [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3], p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5]], at = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const own = { save: () => stack.push(m), restore: () => { m = stack.pop() || m; }, transform: (...q) => { m = mul(m, q); }, setTransform: (...q) => { m = q.length === 6 ? q : [q[0].a, q[0].b, q[0].c, q[0].d, q[0].e, q[0].f]; }, resetTransform: () => { m = [1, 0, 0, 1, 0, 0]; }, scale: (x, y) => { m = mul(m, [x, 0, 0, y, 0, 0]); }, translate: (x, y) => { m = mul(m, [1, 0, 0, 1, x, y]); },
    getTransform: () => new Matrix(m), moveTo: (x, y) => { last = at(x, y); }, lineTo: (x, y) => { const p = at(x, y); lines.push([...last, ...p]); last = p; } };
  const c = { width: 1, height: 1, lines }; const ctx = new Proxy({ canvas: c }, { get: (o, k) => (k in o ? o[k] : own[k] || (() => {})), set: (o, k, v) => { o[k] = v; return true; } }); c.getContext = () => ctx; c.toBlob = (ok, type) => ok(new Blob(['x'], { type })); return c;
}
test('a page of a PDF becomes the picture, and the lines keep their proportions: a house of 10 x 8 m', async () => {
  const d = await P.open(file(pdf(['', plan]), 'plan.pdf')), c = canvas(); assert.equal(d.pages, 2); await d.picture(2, 2000, c); assert.deepEqual([c.height, c.width], [2000, Math.round(2000 * 595 / 842)]);
  const l = c.lines.slice(-5), metre = Math.hypot(l[0][2] - l[0][0], l[0][3] - l[0][1]) / 10; near(metre, 2000 / 842 * PT, 0.01); const xs = l.flatMap((q) => [q[0], q[2]]), ys = l.flatMap((q) => [q[1], q[3]]); near((Math.max(...xs) - Math.min(...xs)) / metre, 10); near((Math.max(...ys) - Math.min(...ys)) / metre, 8); near((l[4][0] - l[0][0]) / metre, 6);
  assert.ok(l[0][1] < l[2][1], 'the right way up'); const empty = canvas(); await d.picture(1, 500, empty); assert.equal(empty.lines.length, 0);
  const was = document.createElement; document.createElement = canvas; try { const f = await P.pageFile(d, 2, 'My plan.PDF'); assert.deepEqual([f.name, f.type], ['My plan.png', 'image/png']); } finally { document.createElement = was; } d.close();
});
test('a PDF with one page asks nothing', async () => { const was = document.createElement; document.createElement = canvas; try { assert.equal((await I.askPage(file(pdf([plan]), 'plan.pdf'), { root: null })).name, 'plan.png'); } finally { document.createElement = was; } });
test('broken, empty, locked and too large PDF files are refused with what to do', async () => {
  const b = pdf([plan]); await refuse(P.open(file('', 'a.pdf')), /file is empty/); await refuse(P.open(file('hello', 'a.pdf')), /PDF is damaged/); await refuse(P.open(file(b.subarray(0, 60), 'a.pdf')), /PDF is damaged/); await refuse(P.open(file(pdf([plan], { locked: true }), 'a.pdf')), /locked with a password.*print it to a new PDF/);
  await refuse(P.open(file(b, 'a.pdf'), { file: 100 }), /larger than/); await refuse(P.open({ size: 200 * 1048576, arrayBuffer() { throw new Error('it was read'); } }), /larger than 100 MB/); assert.match(P.refusal(Object.assign(new TypeError('Failed to fetch dynamically imported module: x'), {})), /could not be loaded/); assert.match(P.refusal(new TypeError('x is undefined')), /save the page as a picture/);
});

// ---- .obj
const house = async (text) => { const o = await O.toGlb(file(text, 'house.obj')); return { ...o, r: await convert(await o.file.arrayBuffer()) }; };
test('a house as .obj goes the way of a .glb: the right size in metres, centimetres and with Z up, two rooms, and a door that is open', async () => {
  for (const [o, turned] of [[{}, false], [{ s: 100 }, false], [{ lying: true }, true], [{ s: 1000, lying: true }, true]]) {
    const h = await house(obj(o)), p = h.r.plan, xs = p.walls.flatMap((w) => [w.a[0], w.b[0]]), zs = p.walls.flatMap((w) => [w.a[1], w.b[1]]); assert.equal(h.turned, turned, JSON.stringify(o)); assert.equal(h.file.name, 'house.obj');
    near(Math.max(...xs) - Math.min(...xs), 10, 0.21); near(Math.max(...zs) - Math.min(...zs), 8, 0.21); assert.equal(p.storeys, 1); near(p.ceiling, 2.6, 0.05); assert.equal(p.rooms.length, 2, 'rooms'); near(h.r.top, 2.7, 0.02);
    const wide = p.rooms.map((q) => r2(Math.max(...q.p.map((c) => c[0])) - Math.min(...q.p.map((c) => c[0])))).sort((a, b) => a - b); near(wide[0], 3.7, 0.11); near(wide[1], 5.8, 0.11);
  }
});
test('a wall that is one face round a door leaves the door open', () => {
  const m = O.parse(obj()), south = m.parts.find((p) => p.name === 'South'); assert.equal(south.faces[0].length, 8); assert.equal(m.parts.find((p) => p.name === 'Pane').material, 'Window_Glass');
  return O.toGlb(file(obj(), 'h.obj')).then(async ({ file: g }) => { const { interpret } = await import(F + 'glb-view.js'), s = await interpret(await g.arrayBuffer()); let area = 0; s.traverse((o) => { if (o.name !== 'South') return; const P = o.geometry.attributes.position, X = o.geometry.index; for (let i = 0; i < X.count; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => [P.getX(X.getX(i + k)), P.getY(X.getX(i + k)), P.getZ(X.getX(i + k))]); if ([a, b, c].every((q) => Math.abs(q[2] - 8) < 1e-4)) area += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2; } }); near(area, 10 * 2.6 - 2.1, 0.001); });
});
test('counted backwards, with normals, lines that go on, and names with spaces', () => {
  const m = O.parse('v 0 0 0\r\nv 1 0 0\r\nv 1 1 0\r\nvn 0 0 1\r\ng Room: Living room\r\nf -3//-1 \\\r\n -2//-1 -1//-1\r\n'); assert.deepEqual(m.parts, [{ name: 'Room: Living room', material: '', faces: [[[0, 0], [1, 0], [2, 0]]] }]);
});
test('broken, empty and too large .obj files are refused with what to do', async () => {
  const t = obj(); await refuse(O.toGlb(file('', 'a.obj')), /file is empty/); await refuse(O.toGlb(file('hello\nworld', 'a.obj')), /not a 3D model in OBJ/); await refuse(O.toGlb(file('v 0 0 0\nv 1 0 0\n', 'a.obj')), /no shape/); await refuse(O.toGlb(file('v 0 0\nf 1 1 1', 'a.obj')), /damaged: a point/); await refuse(O.toGlb(file(t + 'f 1 2 9999\n', 'a.obj')), /damaged: a surface/); await refuse(O.toGlb(file(t.slice(0, t.indexOf('o South') - 400) + '\nf 900 901 902', 'a.obj')), /damaged/);
  await refuse(O.toGlb(file(t, 'a.obj'), { file: 100, triangles: 9 }), /larger than/); await refuse(O.toGlb(file(t, 'a.obj'), { ...O.LIMITS, triangles: 9 }), /1\.5 million triangles/); await refuse(O.toGlb({ size: 200 * 1048576, text() { throw new Error('it was read'); } }), /larger than 128 MB/);
});
