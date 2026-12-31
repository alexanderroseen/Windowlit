import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Sockets, switches and LED strips before they are bought (EL-PLAN). The kitchen "by hand": twelve sockets and a strip that goes 2.40 m along one wall, round the corner and 1.95 m along the next: 4.35 m.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.sgD = '.';
const kept = new Map(); globalThis.localStorage ??= { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), F = W + 'fn/';
const E = await import(F + 'electric-amounts.js'), S = await import(F + 'sockets.js'), { symbolsOf } = await import(F + 'electric-symbols.js'), { planSheet, floorsOf } = await import(F + 'plan-sheet.js'), B = await import(F + 'planbuild.js'), { planForm } = await import(F + 'planbuild-format.js'), kit = await import(F + 'kit.js');
const { cornerField } = await import(F + 'lamp-bend.js'), { standardMeasure } = await import(F + 'lamp-build.js'), { esc } = await import(W + 'overview.js');
await kit.types(async (p) => JSON.parse(readFileSync(new URL(p, F), 'utf8')));
const MILES = { config: { unit_system: { length: 'mi' } } }, near = (a, b, by = 1e-6, m = '') => assert.ok(Math.abs(a - b) <= by, `${m}: ${a} is not ${b}`);
const demo = async (n) => ({ _data: await B.buildHouseEverything(await B.readPlan(JSON.parse(readFileSync(new URL('demo_homes/' + n + '.json', W), 'utf8')))) });
// a kitchen of 5 x 4 and a hall beside it, and the same again upstairs
const wall = (s) => [[0, 0], [8, 0], [8, 4], [0, 4]].map((a, i, l) => ({ id: `w${s}${i}`, a, b: l[(i + 1) % 4], t: 0.3, floor: s })), rooms = (s) => [{ id: 'kitchen' + s, name: 'Kitchen ' + s, floor: s, p: [[0, 0], [5, 0], [5, 4], [0, 4]] }, { id: 'hall' + s, name: 'Hall ' + s, floor: s, p: [[5, 0], [8, 0], [8, 4], [5, 4]] }];
const house = async (floors = 1) => { const l = Array.from({ length: floors }, (_, i) => i); return B.buildHouseEverything(planForm({ v: 2, use: true, bodies: [{ id: 'k1', floors, ceiling: 2.4, roof: { shape: 'flat' } }], walls: l.flatMap((s) => [...wall(s), { id: 'm' + s, a: [5, 0], b: [5, 4], t: 0.1, floor: s }]), rooms: l.flatMap(rooms), openings: [] })); };
const data = await house(), two = await house(2), [X, Z] = data.room.find((q) => q.id === 'kitchen0').box;   // the house is put in the middle of its plot
const item = (type, x, z, more = {}) => ({ type, nameLabel: type, x: X + x, z: Z + z, y: 0.2, aimDir: 0, m: [...kit.TYPES[type].m], f: [...kit.TYPES[type].f], ...more });
const strip = (P, more = {}) => ({ type: 'lm_list', nameLabel: 'Strip', f: ['#efeadb', '#1b1c1e'], level: 'selected', ...cornerField({ m: standardMeasure('lm_list').m, aimDir: 0 }, P.map(([x, y, z]) => [X + x, y, Z + z])), ...more });
const twelve = (type, more) => Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['fm_socket' + (10 + i), item(type, 0.4 + i * 0.35, 0.16, more)]));
const kitchen = (type = 'wallSocket') => ({ ...twelve(type), fm_strip01: strip([[0.4, 0.9, 0.2], [2.8, 0.9, 0.2], [2.8, 0.9, 2.15]]) });
const again = (layer) => kit.normLayer(JSON.parse(JSON.stringify(layer)));   // saved and read
const O = { watts: 14.4, floorName: (s) => 'Floor ' + s, name: 'Home <1>', date: 'today' }, k = (layer, d = data, more = {}) => ({ _data: d, _fmStorage: layer, ...more });
const said = (T) => [...T.rows, ...T.sums].map((r) => r.heading ?? [r.name, r.small, ...r.cells].filter(Boolean).join(' | '));

test('by hand: a kitchen with twelve sockets and 4.35 m of strip, saved and read again, in metres', () => {
  const layer = again(kitchen()); assert.equal(Object.keys(layer).length, 13); assert.deepEqual(layer.fm_strip01.corner.length, 3);
  const r = E.electricRooms(k(layer)); assert.equal(r.length, 1); near(r[0].length, 4.35, 1e-3, 'length'); assert.equal(r[0].corners, 1);
  // 4.35 x 14.4 = 62.64 W, and 20 % more is 75.17
  assert.deepEqual(said(E.electricTable(null, r, O)), ['Kitchen 0', 'Wall socket | 12', 'LED strip | 1 corner | 1 | 4.35 m | 63 W | ≥ 76 W', 'All rooms', 'Wall socket | 12', 'LED strip | 1 corner | 1 | 4.35 m | 63 W | –']);
});
test('by hand: the same kitchen in feet, with the watts per foot', () => {
  const r = E.electricRooms(k(again(kitchen('americanSocket')))), T = E.electricTable(MILES, r, { ...O, watts: 4.4 });
  // 4.35 m is 171.26 inches: 14 feet and 3 inches. 14.272 ft x 4.4 = 62.8 W, and 20 % more is 75.4
  assert.deepEqual(said(T).slice(0, 3), ['Kitchen 0', 'American wall socket | 12', 'LED strip | 1 corner | 1 | 14′ 3″ | 63 W | ≥ 76 W']); assert.ok(T.notes.some((n) => /4\.4 W per foot/.test(n)));
  const svg = E.electricSheets(MILES, r, { ...O, watts: 4.4 })[0].svg; for (const t of ['>12<', '>14′ 3″<', '>63 W<', '>≥ 76 W<', 'American wall socket', 'Kitchen 0', 'Home &lt;1&gt;']) assert.ok(svg.includes(t), t); assert.doesNotMatch(svg, /NaN|undefined/);
});
test('the screen and the paper say the same, in the same form as areas and paint', () => {
  const r = E.electricRooms(k(kitchen())), T = E.electricTable(null, r, O), html = E.electricHtml(T, esc), svg = E.electricSheets(null, r, O).map((s) => s.svg).join('');
  for (const row of [...T.rows, ...T.sums]) for (const t of row.heading ? [row.heading] : [row.name, ...row.cells].filter(Boolean)) { assert.ok(html.includes(t), t); assert.ok(svg.includes(t), t); }
  assert.equal(html.split('scope="col"').length, 6); assert.equal(E.electricHtml(E.electricTable(null, [{ ...r[0], name: '<b>' }], O), esc).includes('<b>'), false);
});
test('it says nothing of prices, where cables go or what is allowed', () => {
  const T = E.electricTable(null, E.electricRooms(k(kitchen())), O), all = JSON.stringify(T); assert.doesNotMatch(all, /price|cost|€|\$|allowed|must|code|regulation/i); assert.match(all, /does not say where cables go or what the rules are/);
});
test('without watts no power is told, and nothing is guessed', () => {
  const T = E.electricTable(null, E.electricRooms(k(kitchen())), { ...O, watts: 0 }); assert.equal(said(T)[2], 'LED strip | 1 corner | 1 | 4.35 m | – | –'); assert.ok(T.notes.some((n) => /Type how many watts/.test(n)));
  const none = E.electricTable(null, E.electricRooms(k(twelve('wallSocket'))), O); assert.ok(!none.notes.some((n) => /strip|watts/i.test(n)), 'no strip, no word of it');
});
test('a supply is at least a fifth larger than what it feeds, in whole watts', () => { for (const [w, want] of [[10, 12], [62.64, 76], [50, 60], [0.5, 1], [100, 120]]) assert.equal(E.supply(w), want); });
test('the watts are kept on this screen in the unit that is read on the packet', () => {
  E.keepWatts(null, 14.4); assert.equal(E.wattsKept(null), 14.4); near(E.wattsKept(MILES), 4.39, 0.001); E.keepWatts(MILES, 4.4); assert.equal(E.wattsKept(MILES), 4.4); E.keepWatts(null, 0); assert.equal(E.wattsKept(null), 0);
  localStorage.setItem('sg_led_watts', 'x'); assert.equal(E.wattsKept(null), 0); localStorage.removeItem('sg_led_watts');
});
test('a strip through two rooms is shared between them, and the sum is the whole of it', () => {
  const r = E.electricRooms(k({ a: strip([[3, 1, 1], [7, 1, 1]]) })); assert.deepEqual(r.map((q) => q.id), ['kitchen0', 'hall0']); near(r[0].length, 2, 0.06); near(r[0].length + r[1].length, 4, 1e-6);
  const one = E.electricRooms(k({ a: strip([[1, 1, 1], [5.04, 1, 1]]) })); assert.equal(one.length, 1); near(one[0].length, 4.04, 1e-6);   // a few centimetres past the wall are no strip in the hall
});
test('corners are where the strip turns: none on a straight one, four round a table, and a bend up a wall is one too', () => {
  const n = (P) => E.turns(P).length; assert.equal(n([[0, 0, 0], [1, 0, 0]]), 0); assert.equal(n([[0, 0, 0], [1, 0, 0], [2, 0, 0.01]]), 0); assert.equal(n([[0, 0, 0], [1, 0, 0], [1, 1, 0]]), 1);
  assert.equal(n([[0, 0, 0], [2, 0, 0], [2, 0, 1], [0, 0, 1], [0, 0, 0]]), 4); const r = E.electricRooms(k({ a: strip([[1, 0.9, 1], [3, 0.9, 1], [3, 0.9, 2], [1, 0.9, 2], [1, 0.9, 1]]) }))[0]; near(r.length, 6, 0.001); assert.equal(r.corners, 4);
});
test('what sits under the ceiling, upstairs and outdoors is counted where it is', () => {
  const up = Math.max(...two.room.map((r) => r.y || 0)); assert.ok(up > 2);
  const r = E.electricRooms(k({ a: strip([[1, 2.38, 1], [3, 2.38, 1]]), b: item('networkSocket', 6, 2, { y: up + 0.3 }), c: item('wallSocket', 2, 6), d: item('rockerSwitch', 2, 0.2, { y: 1 }) }, two)); assert.deepEqual(r.map((q) => [q.id, q.strips, q.things.length]), [['kitchen0', 1, 1], ['hall1', 0, 1], [null, 0, 1]]);
  assert.deepEqual(said(E.electricTable(null, r, O)).filter((t) => !t.includes('|')), ['Floor 0 · Kitchen 0', 'Floor 1 · Hall 1', 'Outdoors', 'All rooms']);
});
test('a plate with two places is a row of its own, and what is hidden, replaced or something else is not counted', () => {
  const m = [8.5, 2, 17], r = E.electricRooms({ _data: { ...data, planItems: { old: item('wallSocket', 1, 1) } }, _fmStorage: { a: item('wallSocket', 1, 1, { m }), b: item('wallSocket', 2, 1), c: item('wallSocket', 3, 1, { hidden: true }), d: item('sofa', 3, 1), e: item('britishSocket', 1, 1, { m: [14.6, 1, 8.6], replaces: 'old' }) } });
  assert.deepEqual(said(E.electricTable(null, r, O)).slice(1, 4), ['British wall socket, 2 in one plate | 1', 'Wall socket | 1', 'Wall socket, 2 in one plate | 1']);
  assert.deepEqual(['americanSocket', 'italianSocket', 'australianSocket', 'frenchSocket', 'swissSocket', 'danishSocket', 'britishSocket', 'wallSocket'].map((t) => S.placesIn(t, kit.TYPES[t].m).n), Array(8).fill(1));
});
test('a strip of Home Assistant is counted when its shape is drawn, and one of the furniture is not counted twice', () => {
  const list = { modelRef: { fam: 'list' } }, lamps = new Map([['light.drawn', { form: { d: [] }, newL: list }], ['light.model', { ...list }], ['light.string', { form: {}, newL: { modelRef: { fam: 'lightString' } } }], ['light.fm', { fm: 'x', form: {}, ...list }]]);
  const r = E.electricRooms(k({}, data, { _lampM: lamps, _slingGoes: () => true, _slingNow: () => ({ d: [[[1, 1, 1], [2, 1, 1]], [[1, 1, 2], [2.5, 1, 2]]].map((l) => l.map(([x, y, z]) => [X + x, y, Z + z])) }) })); assert.equal(r[0].strips, 2); near(r[0].length, 2.5);
});
test('a home without anything electrical has no list, no signs and the same drawing as before', async () => {
  assert.deepEqual(E.electricRooms(k({})), []); assert.deepEqual(E.electricOf(null), []); assert.deepEqual(E.electricSheets(null, [], O), []); assert.equal(symbolsOf([], 0), null);
  for (const n of ['show-home', 'flat-2-rooms', 'flat-two-levels', 'villa-1-storey', 'studio-stairs']) { const c = await demo(n); assert.deepEqual(E.electricOf(c), [], n); for (const s of floorsOf(c._data)) assert.equal(planSheet(c._data, s, { symbols: symbolsOf(E.electricOf(c), s) }).svg, planSheet(c._data, s, {}).svg, n); }
});
test('the drawing has a sign for each thing and says what they mean, and can be without', () => {
  const layer = { ...kitchen(), n: item('networkSocket', 6, 0.16), s: item('rockerSwitch', 6.5, 0.16, { y: 1 }), d: item('wallDimmer', 7, 0.16, { y: 1 }), p: item('powerStrip', 6, 3) }, list = E.electricOf(k(layer));
  for (const [paper, h] of [['a4'], ['a3'], [undefined, MILES]]) {
    const plain = planSheet(data, 0, { h, paper }), s = planSheet(data, 0, { h, paper, symbols: symbolsOf(list, 0) }); assert.equal(s.scale, plain.scale); assert.doesNotMatch(s.svg, /NaN|undefined/);
    const marks = s.svg.match(/<g data-electric="">.*?<g data-legend="">/s)[0], legend = s.svg.slice(s.svg.indexOf('<g data-legend="">')), count = [...marks.matchAll(/data-el="socket"/g)].length, more = [...marks.matchAll(/>×(\d+)</g)].reduce((a, m) => a + Number(m[1]) - 1, 0);
    assert.equal(count + more, 12, 'every socket is in a sign'); for (const sort of ['network', 'switch', 'dimmer', 'powerStrip', 'strip']) { assert.equal(marks.split(`data-el="${sort}"`).length, 2, sort); }
    for (const t of ['Wall socket', 'Network socket', 'Light switch', 'Wall dimmer', 'Power strip', 'LED strip']) assert.ok(legend.includes(`>${t}<`), t);
    for (const [, x, y] of legend.matchAll(/<text x="([\d.]+)" y="([\d.]+)"/g)) assert.ok(+x < s.page[0] - 10 && +y < s.page[1] - 5, `${x} ${y}`); assert.equal(s.svg.replace(/<g data-electric="">.*?<\/g>(?=<g text-anchor)/s, '').replace(/<g data-legend="">.*(?=<\/svg>)/s, ''), plain.svg, 'nothing else is changed');
  }
});
test('a sign stands on the wall the thing hangs on, and points into the room, also in a house that is turned', () => {
  for (const turn of [0, 0.5]) {
    const c = Math.cos(turn), s = Math.sin(turn), M = ([x, z]) => [100 + 20 * (x * c - z * s), 100 + 20 * (x * s + z * c)], S1 = symbolsOf(E.electricOf(k({ a: item('wallSocket', 2, 0.16), b: item('wallSocket', 2, 3.84, { aimDir: 180 }), c: item('wallSocket', 0.16, 2, { aimDir: 90 }) })), 0).marks(M);
    const got = [...S1.matchAll(/translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\)/g)].map((m) => m.slice(1).map(Number)), want = [[2, 0.15, [0, 1]], [2, 3.85, [0, -1]], [0.15, 2, [1, 0]]];
    got.forEach(([x, y, r], i) => { const [a, b, n] = want[i], p = M([X + a, Z + b]), v = r * Math.PI / 180, u = M(n), o = M([0, 0]); near(x, p[0], 0.02); near(y, p[1], 0.02); near(Math.sin(v), (u[0] - o[0]) / 20, 0.001); near(-Math.cos(v), (u[1] - o[1]) / 20, 0.001); });
  }
});
test('two sorts in one place stand in front of each other, and three sockets there are one with a number', () => {
  const s = symbolsOf(E.electricOf(k({ a: item('wallSocket', 2, 0.16), b: item('wallSocket', 2.02, 0.16), c: item('wallSocket', 2, 0.16, { y: 1 }), d: item('rockerSwitch', 2, 0.16, { y: 1 }) })), 0).marks((p) => p.map((v) => v * 20)); assert.match(s, />×3</);
  const at = [...s.matchAll(/translate\(([-\d.]+) ([-\d.]+)\)/g)].map((m) => +m[2]); assert.equal(at.length, 2); assert.ok(at[1] - at[0] >= 3);
});

/* ---- the country ---- */
const land = (country, more) => ({ config: { country, ...more } });
test('a new socket has the shape of the country, and an unknown one gets the one of before', () => {
  for (const [c, t] of Object.entries({ GB: 'britishSocket', IE: 'britishSocket', US: 'americanSocket', CA: 'americanSocket', FR: 'frenchSocket', BE: 'frenchSocket', IT: 'italianSocket', CH: 'swissSocket', DK: 'danishSocket', AU: 'australianSocket', NZ: 'australianSocket', SE: 'wallSocket', DE: 'wallSocket', NO: 'wallSocket', BR: 'wallSocket' })) assert.equal(S.socketHere(land(c)), t, c);
  for (const h of [null, {}, { config: {} }, land(null), land('')]) assert.equal(S.socketHere(h), 'wallSocket'); assert.equal(S.socketHere(land('gb')), 'britishSocket');
  const u = { fresh: true, type: null }; assert.equal(S.firstSocket(land('GB'), 'wallSocket', u), 'britishSocket'); assert.equal(S.firstSocket(land('GB'), 'frenchSocket', u), 'frenchSocket', 'another one is what was pressed'); assert.equal(S.firstSocket(land('GB'), 'sofa', u), 'sofa');
  assert.equal(S.firstSocket(land('GB'), 'wallSocket', { fresh: false, type: null, previousType: 'britishSocket' }), 'wallSocket'); assert.equal(S.firstSocket(land('GB'), 'wallSocket', { fresh: true, type: null, previousType: 'britishSocket' }), 'wallSocket', 'somebody wants the round one'); assert.equal(S.firstSocket(land('GB'), 'wallSocket', { fresh: true, type: null, previousType: 'sofa' }), 'britishSocket');
});
test('every shape is in the catalogue, says where its measures come from and holds its size', () => {
  for (const t of [...S.SHAPES, 'networkSocket']) { const row = kit.TYPES[t]; assert.ok(row, t); assert.equal(row.mount, 'wall'); assert.equal(row.up, 20); assert.equal(row.shelf, 'sockets'); if (t !== 'wallSocket') assert.ok(row.source.some((s) => s.startsWith('https://')), t); const n = kit.buildObject('t', { type: t, m: row.m, x: 0, y: 0, z: 0 }).o.d.reduce((s, q) => s + q.i.length / 3, 0); assert.ok(n > 40 && n < 500, `${t}: ${n}`); }
});
test('the height it starts at is the usual one where a source tells it, and otherwise that of before', () => {
  const up = (c, t) => S.startUp(land(c), kit.TYPES[t]), mid = (c, t) => up(c, t) + kit.TYPES[t].m[2] / 2;
  assert.equal(up('GB', 'britishSocket'), 45); assert.equal(up('US', 'americanSocket'), 30.5); for (const [c, t, m] of [['FR', 'frenchSocket', 25], ['IT', 'italianSocket', 30], ['AU', 'australianSocket', 30]]) near(mid(c, t), m, 0.051, c); assert.equal(up('GB', 'networkSocket'), 45, 'a network socket sits beside them');
  for (const c of ['SE', 'DE', 'CH', 'DK', 'IE', 'CA', null]) for (const t of [...S.SHAPES, 'networkSocket']) assert.equal(up(c, t), 20, `${c} ${t}`); for (const t of ['rockerSwitch', 'wallDimmer', 'wallart', 'smartPlug']) assert.equal(up('GB', t), kit.TYPES[t].up, t);
});
const { HANG } = await import(F + 'wall-items.js');
test('in the box for a new thing: the height, the choice of shape, and what is there already is left alone', () => {
  const at = (h) => ({ ...HANG, hangBase: () => 0, k: { _hass: h, _data: {}, _roomAt: () => ({ ceilHeight: 2.4 }) } }), T = kit.TYPES, gb = at(land('GB')), u = { fresh: true, type: 'britishSocket', m: [...T.britishSocket.m], x: 0, z: 0 };
  gb.hangStart(u, T.britishSocket, null); assert.equal(u.height, 45); u.type = 'wallSocket'; gb.hangStart(u, T.wallSocket, T.britishSocket); assert.equal(u.height, 45);
  u.height = 110; u.type = 'frenchSocket'; gb.hangStart(u, T.frenchSocket, T.wallSocket); assert.equal(u.height, 110, 'a height somebody chose is kept');
  const old = { fresh: false, type: 'wallSocket', m: [8.5, 2, 8.5], y: 0.2, height: undefined }; gb.hangFill(old, T.wallSocket); assert.equal(old.height, 20); gb.hangStart(old, T.wallSocket, T.wallSocket); assert.equal(old.height, 20);
  const html = gb.hangHtml({ ...old }, T.wallSocket); assert.equal(html.split('<option').length, 9); assert.match(html, /value="wallSocket" selected/); assert.match(html, /not advice on rules/); assert.doesNotMatch(gb.hangHtml({ type: 'wallart', height: 1 }, T.wallart), /<select/);
});

/* ---- the box, as in room-amounts.test.mjs ---- */
function box() {
  const parts = {}, listen = {}, part = (q) => (parts[q] ??= { hidden: false, dataset: {}, innerHTML: '', textContent: '', focus() {} }); let html = '', reply;
  const el = { querySelector: (q) => (q.startsWith('.') && !html.includes(`class="${q.slice(1)}`) ? null : part(q)), querySelectorAll: (q) => (q === '[data-ps-in]' ? [part('d'), part('t')] : []), addEventListener: (n, f) => { listen[n] = f; } }; part('d').dataset.psIn = 'drawing'; part('t').dataset.psIn = 'table';
  return { part, html: () => html, press: async (v) => { reply(v); await new Promise((r) => setTimeout(r)); }, set: async (ps, value) => { const target = Object.assign(part(`[data-ps=${ps}]`), { dataset: { ps }, value }); const event = { target }, done = listen.change(event); event.target = null; await done; return target.value;   /* as in a browser: inside the card an event has no target once it has been sent */ }, dlg: { el, onClose() {}, content: (s) => { html = s; return new Promise((ok) => { reply = ok; }); } } };
}
const quiet = async (f) => { const was = [URL.createObjectURL, URL.revokeObjectURL], svg = []; URL.createObjectURL = (v) => { svg.push(v); return 'blob:x'; }; URL.revokeObjectURL = () => {}; try { await f(svg); } finally { [URL.createObjectURL, URL.revokeObjectURL] = was; } };
const { open } = await import(F + 'plan-sheet-view.js');
test('the box: the list, the watts that are kept, and the signs that can be hidden', () => quiet(async (svg) => {
  const b = box(); open(k(kitchen()), null, () => b.dlg); await new Promise((r) => setTimeout(r)); assert.match(b.html(), /value="electric"/); assert.match(await svg.at(-1).text(), /data-electric/, 'the signs are there from the start');
  await b.set('symbols', 'no'); assert.doesNotMatch(await svg.at(-1).text(), /data-electric|data-legend/); await b.set('symbols', 'yes'); assert.match(await svg.at(-1).text(), /data-legend/);
  await b.set('view', 'electric'); assert.match(b.part('.pstabell').innerHTML, /4\.35 m/); assert.match(b.part('.pstabell').innerHTML, /Type how many watts/);
  assert.equal(await b.set('watts', '14.4'), 14.4); assert.match(b.part('.pstabell').innerHTML, /63 W.*76 W/s); assert.equal(E.wattsKept(null), 14.4); assert.equal(await b.set('watts', '999'), 100); assert.equal(await b.set('watts', ''), ''); assert.equal(E.wattsKept(null), 0);
}));
test('the box of a home without anything electrical is as it was', () => quiet(async () => {
  const b = box(); open(k({}), null, () => b.dlg); await new Promise((r) => setTimeout(r)); assert.doesNotMatch(b.html(), /electric|symbols|watts|Sockets/i);
}));
