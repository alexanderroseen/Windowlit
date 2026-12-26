/* How a door looks, the colour of a frame and a wall of glass with posts: kept in the file, built as closed shapes, and chosen in the drawing tool. A drawing without them stays as it is. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const P = await import(F + 'planbuild.js'), { planForm, planToStorage } = await import(F + 'planbuild-format.js'), K = await import(F + 'opening-look.js'), B = await import(F + 'door-build.js'), D = await import(F + 'drawer-doors.js');
const M = await import(F + 'drawer-materials.js'), { default: planner } = await import(F + 'drawer.js'), { openingMethods } = await import(F + 'drawer-openings.js'), { check } = await import(F + 'plan-check.js');
const copy = (v) => JSON.parse(JSON.stringify(v));
// two rooms beside each other, 4 x 4 m each, 2.4 m to the ceiling
const file = (change = () => {}) => { const p = { v: 2, use: true, name: 'T', bodies: [{ id: 'k1', floors: 1, ceiling: 2.4, base: 0, roof: { shape: 'flat' } }],
  walls: [['n', [0, 0], [8, 0]], ['e', [8, 0], [8, 4]], ['s', [8, 4], [0, 4]], ['w', [0, 4], [0, 0]], ['mid', [4, 0], [4, 4]]].map(([id, a, b]) => ({ id, a, b, t: id === 'mid' ? 0.1 : 0.2, floor: 0 })),
  rooms: [{ id: 'a', name: 'Kitchen', floor: 0, p: [[0, 0], [4, 0], [4, 4], [0, 4]] }, { id: 'b', name: 'Hall', floor: 0, p: [[4, 0], [8, 0], [8, 4], [4, 4]] }],
  openings: [{ id: 'd', wall: 's', type: 'door', pos: 2, width: 0.9, height: 2.1, sill: 0 }, { id: 'i', wall: 'mid', type: 'door', pos: 2, width: 0.8, height: 2, sill: 0 }, { id: 'o', wall: 'n', type: 'window', pos: 2, width: 1.2, sill: 0.9, height: 1.2 }] };
  change(p, Object.fromEntries([...p.walls, ...p.openings].map((x) => [x.id, x]))); return p; };
const build = (p) => P.buildHouseEverything(planForm(copy(p))), kept = (p) => copy(planToStorage(planForm(copy(p)))), named = (d, n) => d.object.find((o) => o.n === n);
const pts = (o) => o.d.flatMap((q) => Array.from({ length: q.p.length / 3 }, (_, i) => q.p.slice(i * 3, i * 3 + 3))), range = (o, k) => { const v = pts(o).map((q) => q[k]); return [Math.min(...v), Math.max(...v)]; };
const near = (a, b, e = 0.2, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} is not ${b}`), colours = (d, o) => o.d.map((q) => d.material[q.m]?.c || q.m);
const volume = (q) => { let v = 0; for (let k = 0; k < q.i.length; k += 3) { const [a, b, c] = [0, 1, 2].map((j) => q.p.slice(q.i[k + j] * 3, q.i[k + j] * 3 + 3)); v += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); } return v / 6e6; };
const closed = (q, m) => { const n = new Map(), key = (i) => q.p.slice(i * 3, i * 3 + 3).join(); for (let k = 0; k < q.i.length; k += 3) for (let j = 0; j < 3; j++) { const a = key(q.i[k + j]), b = key(q.i[k + (j + 1) % 3]); if (a !== b) n.set(a + '|' + b, (n.get(a + '|' + b) || 0) + 1); } for (const [k, v] of n) assert.equal(n.get(k.split('|').reverse().join('|')), v, `${m} is open at ${k}`); };
const HOMES = ['villa-1-storey', 'show-home', 'flat-2-rooms', 'flat-two-levels', 'studio-stairs'], home = (n) => JSON.parse(readFileSync(new URL(`../demo_homes/${n}.json`, import.meta.url), 'utf8'));

test('a drawing without any of it has none of it when it is built and saved', async () => {
  for (const n of HOMES) {
    const p = home(n), plan = planForm(copy(p)); assert.ok(!K.hasLooks(P.normPlan(plan)), n); assert.equal(JSON.stringify(planToStorage(plan)).match(/"look"|"frame_color"|"header_color"|"grip"/), null, n);
    const d = await P.buildHouseEverything(copy(p)); assert.deepEqual(d.object.filter((o) => /^(glas_karm_|vagg_glas_)/.test(o.n)).map((o) => o.n), [], n); assert.ok(!('glass_dark' in d.material), n);
  }
});

test('what is chosen is in the saved file and comes back the same, and what is not possible is put right', () => {
  const p = file((q, x) => { Object.assign(x.d, { look: 'half', color: '#5C4232', frame_color: '#FFFFFF', handle: 'start', thickness: 0.06 }); Object.assign(x.i, { look: 'full', grip: 'bar', tint: 'dark' }); x.o.frame_color = '#112233'; x.e.glass = { post: 0.12, header: 0.3, posts: 2, color: '#B88C60', header_color: '#FDFBF6' }; });
  const one = kept(p), of = (l, id) => one[l].find((x) => x.id === id); assert.deepEqual(kept(one), one);
  const pick = (o, L) => Object.fromEntries(L.filter((k) => k in o).map((k) => [k, o[k]])), L = ['look', 'color', 'frame_color', 'handle', 'grip', 'tint', 'thickness'];
  assert.deepEqual(pick(of('openings', 'd'), L), { look: 'half', color: '#5c4232', frame_color: '#ffffff', handle: 'start', thickness: 0.06 }); assert.deepEqual(pick(of('openings', 'i'), L), { look: 'full', grip: 'bar', tint: 'dark' }); assert.deepEqual(pick(of('openings', 'o'), L), { frame_color: '#112233' });
  assert.deepEqual(of('walls', 'e').glass, { post: 0.12, header: 0.3, posts: 2, color: '#b88c60', header_color: '#fdfbf6' }); assert.ok(!('glass' in of('walls', 'n')));
  for (const v of [null, undefined, 1, 'x', []]) assert.equal(K.glassFields(v), null); assert.deepEqual(K.glassFields({ post: 9, header: -1, posts: 99, colour: 'red' }), { post: 0.4, header: 0, posts: 12, colour: K.GLASS.colour, header_colour: K.GLASS.header_colour });
  const to = (type, o) => { const t = { type }; K.lookFields(o, t); return t; }; assert.deepEqual(to('door', { look: 'odd', handle: 'x', thickness: 'x', colour: 'red' }), { type: 'door' }); assert.deepEqual(to('door', { colour: '#ABCDEF', thickness: 7 }), { type: 'door', colour: '#abcdef', thickness: 0.2, look: 'flat' }); assert.deepEqual(to('garageDoor', { frame_colour: '#112233', look: 'half' }), { type: 'garageDoor' }); assert.deepEqual(to('windowPane', { look: 'half', colour: '#112233' }), { type: 'windowPane' });
  assert.ok(!check(kept(p)).found?.some((x) => /look|glass|frame_color|handle|grip|tint|thickness/.test(JSON.stringify(x))), 'the check of a drawing knows the words');
});

test('every look is made of closed shapes turned outwards, inside the opening and under the limit', async () => {
  for (const look of K.LOOKS) for (const frame of [null, '#334455']) for (const grip of ['', 'bar']) for (const handle of ['', 'start', 'none']) for (const width of [0.5, 0.9, 1.4]) for (const out of [1, -1]) {
    const m = [look, frame, grip, handle, width, out].join(' '), o = { type: 'door', look, ...(frame ? { frame_colour: frame } : {}), ...(grip ? { grip } : {}), ...(handle ? { handle } : {}) }, x = B.openingPieces(o, { s0: 1, s1: 1 + width, y0: 0, y1: 205, t: 0.2, out, outer: true });
    let n = 0; for (const q of [...x.leaf, ...x.frame]) { closed(q, m); assert.ok(volume(q) > 0, `${m} is inside out`); n += q.i.length / 3; for (let k = 0; k < q.p.length; k += 3) assert.ok(q.p[k] > 99.9 && q.p[k] < 100.1 + width * 100 && q.p[k + 1] > -0.1 && q.p[k + 1] < 205.1 && Math.abs(q.p[k + 2]) < 15, `${m} ${q.p.slice(k, k + 3)}`); }
    assert.ok(n < 1500, m); assert.equal(x.leaf.some((q) => /^glass/.test(q.m)), look !== 'flat', m); assert.equal(x.frame.length > 0, !!frame, m);
  }
});

test('the door in the house gets its look, and a frame that stays when it opens', async () => {
  const before = await build(file((q, x) => { x.d.entity = 'binary_sensor.d'; })), d = await build(file((q, x) => { Object.assign(x.d, { entity: 'binary_sensor.d', look: 'half', color: '#5c4232', frame_color: '#ffffff' }); }));
  const leaf = named(d, 'dorr_d'), frame = named(d, 'glas_karm_d'); assert.ok(leaf && frame); assert.ok(colours(d, leaf).includes('#5c4232') && leaf.d.some((q) => q.m === 'glass')); assert.deepEqual(colours(d, frame), ['#ffffff']);
  const led = (h, id) => h.openings.find((o) => o.led && o.names?.includes?.('dorr_' + id) || JSON.stringify(o).includes('dorr_' + id)); assert.deepEqual(led(d, 'd'), led(before, 'd'), 'it opens as before'); assert.ok(!JSON.stringify(d.openings).includes('glas_karm_')); assert.ok(d.groups.wall.includes('glas_karm_d'));
  const other = (h) => h.object.filter((o) => !/_d$/.test(o.n)).map((o) => JSON.stringify(o)); assert.deepEqual(other(d), other(before), 'the rest of the house is as it was');
  const turned = await build(file((q, x) => { Object.assign(x.d, { entity: 'binary_sensor.d', look: 'flat', handle: 'start' }); })), a = led(before, 'd').led, b = led(turned, 'd').led; near(Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]), 0.9, 0.02); near(a.u[0], -b.u[0], 0.001); near(a.u[1], -b.u[1], 0.001); assert.deepEqual(a.n, b.n);
});

test('the glass of a door lets in daylight, and a door without glass does not', async () => {
  const light = async (look) => { const d = await build(file((q, x) => { x.e.id = 'e'; q.openings = [{ id: 'd', wall: 'e', type: 'door', pos: 2, width: 0.9, height: 2.1, sill: 0, ...(look ? { look } : {}) }]; })); return JSON.stringify(d.room.find((r) => r.id === 'b' || r.nameLabel === 'Hall' || r.n === 'Hall')?.windowPane ?? null); };
  const none = await light(''); assert.equal(await light('flat'), none); assert.notEqual(await light('full'), none); assert.notEqual(await light('half'), none);
});

test('a wall of glass has posts, a header and panes, is seen through, and goes away with the walls', async () => {
  const plain = await build(file()), d = await build(file((q, x) => { x.e.glass = { post: 0.1, header: 0.3, posts: 1, color: '#b88c60', header_color: '#ffffff' }; })), w = named(d, 'vagg_e'), g = named(d, 'vagg_glas_e');
  assert.deepEqual(colours(d, w), ['#b88c60', '#ffffff']); assert.ok(d.groups.wall.includes('vagg_glas_e') && d.groups.wall.includes('vagg_e')); for (const q of [...w.d, ...g.d]) assert.ok(volume(q) > 0); const [lo, hi] = range(g, 1); near(lo, 5); near(hi, 210); near(range(w, 1)[1], 239.8, 0.3);
  const header = w.d[1]; near(Math.min(...header.p.filter((_, k) => k % 3 === 1)), 210); assert.equal(w.d[0].p.length / 24, 3, 'a post at each end and one between');
  const hall = (h) => JSON.stringify(h.room.find((r) => JSON.stringify(r).includes('Hall')).windowPane ?? null); assert.notEqual(hall(d), hall(plain), 'daylight in the room beside it');
  const kitchen = (h) => JSON.stringify(h.room.find((r) => JSON.stringify(r).includes('Kitchen')).windowPane ?? null); assert.equal(kitchen(d), kitchen(plain));
});

test('two walls of glass share the post in the corner at any angle, and a door in one stands between posts', async () => {
  for (const [x, z] of [[9, 1], [8.6, 2.2], [9.5, -1]]) {
    const plan = planForm(file((q, w) => { w.e.b = [x, z]; w.e.glass = {}; q.walls.push({ id: 'e2', a: [x, z], b: [8, 4], t: 0.2, floor: 0, glass: {} }); q.rooms[1].p = [[4, 0], [8, 0], [x, z], [8, 4], [4, 4]]; q.openings.push({ id: 'g', wall: 'e2', type: 'door', pos: 1.2, width: 0.8, height: 2, sill: 0, look: 'full' }); })), own = P.normPlan(plan);
    const wall = (id) => own.wallList.find((w) => w.id === id), posts = (id) => B.wallPieces(own, wall(id), own.openings.filter((o) => o.wall === id), 240).body[0].p.length / 24; assert.equal(posts('e'), 2, `${x} ${z}`); assert.equal(posts('e2'), 3, 'its far end and one on each side of the door');
    const d = await P.buildHouseEverything(plan); for (const n of ['vagg_e', 'vagg_e2', 'vagg_glas_e', 'vagg_glas_e2']) for (const q of named(d, n).d) assert.ok(volume(q) > 0 && q.p.every(Number.isFinite), n); assert.ok(named(d, 'dorr_g'));
    const glass = B.wallPieces(own, wall('e2'), own.openings.filter((o) => o.wall === 'e2'), 240).glass[0].p; for (let k = 0; k < glass.length; k += 3) assert.ok(!(glass[k] > 80.5 && glass[k] < 159.5 && glass[k + 1] < 199), 'no pane in the doorway');
  }
});

test('a wall of glass upstairs goes away with its floor, and one towards a neighbour stays a wall', async () => {
  const d = await build(file((q) => { q.bodies[0].floors = 2; for (const w of [...q.walls]) q.walls.push({ ...w, id: w.id + 'u', floor: 1, ...(w.id === 'e' ? { glass: {} } : {}) }); for (const r of [...q.rooms]) q.rooms.push({ ...r, id: r.id + 'u', name: r.name + ' up', floor: 1 }); }));
  assert.ok(d.groups.roof.includes('vagg_glas_eu') && !d.groups.wall.includes('vagg_glas_eu')); near(range(named(d, 'vagg_glas_eu'), 1)[0], 275, 1);
  const n = await build(file((q, x) => { x.e.glass = {}; x.e.side = 'neighbour'; })), m = await build(file((q, x) => { x.e.side = 'neighbour'; })); assert.ok(!named(n, 'vagg_glas_e')); assert.deepEqual(n.object, m.object);
});

const hand = (plan) => { const said = []; return Object.assign(Object.create(planner), openingMethods, { said, _mat: M, k: { _hass: { areas: {}, states: {} } }, dlg: { querySelector: () => null, querySelectorAll: () => [] }, plan: planForm(plan), hist: [], folds: {}, selected: null, facadePick: null, storey: 0, drawSide() {}, draw() {}, notify(s) { said.push(s); }, modeKey(s) { said.push(s); }, before() { this.hist.push(JSON.stringify(this.plan)); }, after() {} }); };
const field = (data, value) => { const t = { id: 'x', value, dataset: data, wrong: false, setAttribute(k) { if (k === 'aria-invalid') t.wrong = true; }, removeAttribute() { t.wrong = false; } }; return t; };

test('the look of a door and the colour of a frame are chosen in the drawing tool', () => {
  const m = hand(file()), o = (id) => m.plan.openings.find((x) => x.id === id), put = (id, what, v) => { const t = field({ ov: what }, v), n = m.hist.length; m.openingOthers(t, id); return t.wrong ? 'no' : m.hist.length - n; }, own = (id) => Object.fromEntries(['look', 'colour', 'frame_colour', 'handle', 'grip', 'tint', 'thickness'].filter((k) => k in o(id)).map((k) => [k, o(id)[k]]));
  assert.equal(put('d', 'look:look', 'half'), 1); assert.equal(put('d', 'look:colour', '#5C4232'), 1); assert.equal(put('d', 'look:frame', 'own'), 1); assert.equal(put('d', 'look:frame_colour', '#112233'), 1); assert.equal(put('d', 'look:thickness', '6,5'), 1); assert.equal(put('d', 'look:tint', 'dark'), 1); assert.equal(put('d', 'look:grip', 'bar'), 1);
  assert.deepEqual(own('d'), { look: 'half', colour: '#5c4232', frame_colour: '#112233', grip: 'bar', tint: 'dark', thickness: 0.065 });
  for (const v of ['1', '21', 'x', '']) assert.equal(put('d', 'look:thickness', v), 'no', v); assert.equal(o('d').thickness, 0.065);
  for (const v of ['left', 'right', 'none']) { put('d', 'look:handle', v); const html = D.lookHtml(m, o('d'), m.plan.wallList.find((x) => x.id === 's')); assert.match(html, new RegExp(`value="${v}" selected`), v); assert.match(html, /seen from Hall/); }
  put('d', 'width', '0,8'); assert.equal(o('d').look, 'half', 'a new size keeps the look'); put('d', 'type', 'windowPane'); assert.deepEqual(own('d'), { frame_colour: '#112233' }); put('d', 'type', 'garageDoor'); assert.deepEqual(own('d'), {});
  assert.equal(put('i', 'look:look', 'round'), 1); assert.equal(put('i', 'look:look', ''), 1); assert.deepEqual(own('i'), {}); assert.equal(put('o', 'look:frame', 'own'), 1); assert.deepEqual(own('o'), { frame_colour: '#fdfbf6' }); assert.equal(put('o', 'look:frame', ''), 1); assert.deepEqual(own('o'), {});
  assert.ok(m.said.every((s) => s && !/[{}]|undefined|NaN/.test(s)), m.said.join(' / '));
});

test('the handle is on the side that was chosen, seen from the room that is named', () => {
  for (const [id, wall] of [['d', 's'], ['i', 'mid']]) for (const flip of [false, true]) for (const v of ['left', 'right']) {
    const m = hand(file((q, x) => { if (flip) { const w = x[wall]; [w.a, w.b] = [w.b, w.a]; } })), o = m.plan.openings.find((x) => x.id === id), w = m.plan.wallList.find((x) => x.id === wall); m.openingOthers(field({ ov: 'look:look' }, 'flat'), id); m.openingOthers(field({ ov: 'look:handle' }, v), id);
    const room = m.plan.room.find((r) => r.id === (m.roomBeside(o, w, 1) || m.roomBeside(o, w, -1)).id), eye = [0, 1].map((k) => room.p.reduce((s, q) => s + q[k], 0) / room.p.length), L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L];
    const at = o.pos + (o.handle === 'start' ? -1 : 1) * o.width * 0.4, h = [w.a[0] + u[0] * at, w.a[1] + u[1] * at], c = [w.a[0] + u[0] * o.pos, w.a[1] + u[1] * o.pos], look = [c[0] - eye[0], c[1] - eye[1]], right = [-look[1], look[0]], side = (h[0] - c[0]) * right[0] + (h[1] - c[1]) * right[1];
    assert.equal(side > 0 ? 'right' : 'left', v, `${id} ${flip}`);   // x to the right and y down the page: a quarter turn clockwise is to the right
  }
});

test('a wall becomes glass in the drawing tool, and solid again', () => {
  const m = hand(file()), w = () => m.plan.wallList.find((x) => x.id === 'e'), put = (what, v) => { const t = field({ fasc: 'glass:' + what }, v), n = m.hist.length; M.facadeColour(m, v, t); return t.wrong ? 'no' : m.hist.length - n; }; m.selected = { type: 'wall', id: 'e' };
  assert.match(M.facadePanel(m, w()), /rtvw/); assert.equal(put('on', 'glass'), 1); assert.deepEqual(w().glass, { post: 0.1, header: 0.2, colour: K.GLASS.colour, header_colour: K.GLASS.header_colour }); assert.ok(!/rtfas-panel/.test(M.facadePanel(m, w())), 'glass has no facade');
  assert.equal(put('post', '12'), 1); assert.equal(put('posts', '2'), 1); assert.equal(put('header', '35'), 1); assert.equal(put('colour', '#B88C60'), 1); assert.equal(put('header_colour', '#FFFFFF'), 1); assert.deepEqual(w().glass, { post: 0.12, header: 0.35, posts: 2, colour: '#b88c60', header_colour: '#ffffff' });
  for (const [k, v] of [['post', '2'], ['post', '41'], ['posts', '1,5'], ['posts', '13'], ['header', '151'], ['header', '']]) assert.equal(put(k, v), 'no', `${k} ${v}`); assert.equal(put('posts', '0'), 1); assert.ok(!('posts' in w().glass)); assert.equal(put('on', ''), 1); assert.ok(!('glass' in w()));
  assert.ok(m.said.every((s) => s && !/[{}]|undefined|NaN/.test(s)), m.said.join(' / '));
});

test('every field has a label of its own and is large enough to press', () => {
  const m = hand(file((q, x) => { Object.assign(x.d, { look: 'half', frame_color: '#112233' }); x.o.frame_color = '#112233'; x.e.glass = {}; q.rooms[1].name = 'K <1>'; })), o = (id) => m.plan.openings.find((x) => x.id === id), w = (id) => m.plan.wallList.find((x) => x.id === id);
  for (const [html, n] of [[D.lookHtml(m, o('d'), w('s')), 8], [D.lookHtml(m, o('o'), w('n')), 2], [D.glassHtml(w('e')), 6]]) {
    const ids = [...html.matchAll(/<(?:input|select) id="([^"]+)"/g)].map((x) => x[1]); assert.equal(ids.length, n, ids.join()); assert.equal(new Set(ids).size, n); for (const id of ids) assert.ok(html.includes(`<label for="${id}">`), id); for (const [, s] of html.matchAll(/type="color"([^>]*)>/g)) assert.match(s, /min-height:44px/); assert.ok(!html.includes('<1>'));
  }
  o('d').passage = 'wall'; assert.equal(D.lookHtml(m, o('d'), w('s')), ''); w('e').side = 'neighbour'; assert.equal(D.glassHtml(w('e')), '');
});

test('the preview shows the same shapes where they stand', () => {
  const plan = planForm(file((q, x) => { x.d.look = 'half'; x.e.glass = {}; })), L = D.lookPieces(plan, 0, 2.7); assert.ok(L.some((s) => s.id === 'd' && s.glass) && L.some((s) => s.id === null && s.colour === K.GLASS.colour)); for (const s of L) for (let k = 0; k < s.p.length; k += 3) assert.ok(s.p[k] > -0.4 && s.p[k] < 8.4 && s.p[k + 2] > -0.4 && s.p[k + 2] < 4.4 && s.p[k + 1] < 2.41);
  assert.deepEqual(D.lookPieces(planForm(file()), 0, 2.7), []); assert.deepEqual(D.lookPieces(plan, 1, 2.7), []);
});

test('a selected door is framed in the preview and not covered: nothing of the mark lies in the opening', async () => {
  const { choiceFrame } = await import('../custom_components/windowlit/www/windowlit/fn/draw3d.js');
  for (const [y0, y1, parts] of [[0, 2.1, 6], [0.9, 2.1, 8]]) {
    const L = choiceFrame(1, 2, y0, y1); assert.equal(L.length, parts); assert.ok(L.some((q) => q[4]) && L.some((q) => !q[4]));
    for (const [a, b, low, high] of L) { assert.ok(b > a && high > low && low >= 0); assert.ok(b <= 1 + 1e-9 || a >= 2 - 1e-9 || low >= y1 - 1e-9 || high <= y0 + 1e-9, JSON.stringify([a, b, low, high])); }
  }
});
