/* A lamp that is lit shows in the quick card however weak it is: beside a strong one, by day, in the evening, in the room sheet and outside, and not by its colour alone. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { El, home, kinds, body } = await import('./dashboard-page.mjs');
const F = '../custom_components/windowlit/www/windowlit/fn/', Q = await import(F + 'quick-lamp-sheet.js'), D = await import(F + 'quick-daylight.js'), O = await import(F + 'quick-outside.js'), R = await import(F + 'quick-room-state.js');
const { press } = await import(F + 'gather.js'); delete kinds['windowlit-quick-card']; await import(F + 'quick-card.js'); const Card = kinds['windowlit-quick-card'];   // the page has a stand-in for the card
test.after(() => body.replaceChildren());
const PCT = [1, 5, 19, 100], LEAST = 0.3, bri = (p) => Math.max(1, Math.round(p * 2.55));
const S = (o) => ({ states: Object.fromEntries(Object.entries(o).map(([e, p]) => ['light.' + e, typeof p === 'object' ? p : { state: p ? 'on' : 'off', attributes: p ? { brightness: bri(p) } : {} }])) });
const XY = { a: [0.22, 0.25], b: [0.38, 0.45], c: [0.3, 0.35] };
const room = (names = 'abc', o = {}) => ({ id: 'r', lights: [...names].map((n) => 'light.' + n), box: [0.2, 0.2, 0.4, 0.5], area: '0.2,0.2 0.4,0.2 0.4,0.5 0.2,0.5', mask: 'm.png', lamps: [...names].map((n) => ({ entity: 'light.' + n, xy: XY[n] })), ...o });
/** How much of the picture where every lamp is lit gets through the mask in one point, as a browser lays the gradients. */
function through(css, [x, y]) {
  const s = css.split(';mask-image')[0]; let dark = 1; const pools = [...s.matchAll(/radial-gradient\(ellipse ([\d.]+)% ([\d.]+)% at ([\d.]+)% ([\d.]+)%,rgba\(0,0,0,([\d.]+)\) 25%/g)].map((m) => m.slice(1).map(Number)), flat = /linear-gradient\(rgba\(0,0,0,([\d.]+)\)/.exec(s);
  if (!pools.length && !flat) return 1; if (flat) dark *= 1 - Number(flat[1]);
  for (const [rx, ry, px, py, a] of pools) dark *= 1 - a * Math.max(0, Math.min(1, (1 - Math.hypot((x * 100 - px) / rx, (y * 100 - py) / ry)) / 0.75)); return 1 - dark;
}
const mask = (h, r, fa = 1.6) => Q.maskCss(h, r, fa, 'm.png'), at = (h, r, n) => through(mask(h, r), XY[n]);
const file = (css) => decodeURIComponent((/svg\+xml,([^"&]+)/.exec(css) || ['', ''])[1]), opacity = (s) => Number(/opacity:([\d.]+)/.exec(s)[1]);

test('one rule for how strongly a lamp shows: never less than a third, and more for a stronger lamp', () => {
  assert.deepEqual(PCT.map(Q.strengthOf), [0.36, 0.38, 0.47, 1]); assert.equal(Q.strengthOf(0), 0); assert.equal(R.DIMMEST, Q.DIMMEST);
  const g = (p) => R.roomStates(S({ a: p, b: 0, c: 0 }), [{ ...room(), nameLabel: 'R' }], { evening: true }).rooms[0].glow.pools[0].strength; assert.deepEqual(PCT.map(g), PCT.map(Q.strengthOf));
  assert.deepEqual(PCT.map((p) => Number(O.outsideLayers(S({ a: p }), [{ light: ['light.a'], mask: 'a' }], (m) => m)[0][1])), [25, 25, 25, 100].map(Q.strengthOf));
});
test('a weak lamp beside a strong one is seen at its place, and the order from weak to strong is kept', () => {
  const l = PCT.map((p) => at(S({ a: 100, b: p, c: 0 }), room(), 'b')); for (const [i, v] of l.entries()) assert.ok(v > LEAST, `${PCT[i]} % gives ${v.toFixed(2)}`); assert.ok(l[0] < l[1] && l[1] < l[2] && l[2] < l[3], String(l));
  assert.ok(at(S({ a: 100, b: 5, c: 0 }), room(), 'a') > 0.95); assert.ok(at(S({ a: 100, b: 0, c: 0 }), room(), 'b') < 0.15, 'one that is off stays dark');
});
test('a weak lamp close to a strong one is not drowned by it', () => {
  const near = [0.25, 0.27], r = room('abc', { lamps: [{ entity: 'light.a', xy: XY.a }, { entity: 'light.b', xy: near }] }), v = through(mask(S({ a: 100, b: 5, c: 0 }), r), near); assert.ok(v > LEAST && v < 0.6, v.toFixed(2));
});
test('several weak lamps beside a strong one are each seen', () => { const h = S({ a: 100, b: 1, c: 5 }), r = room('abc', { lights: ['light.a', 'light.b', 'light.c', 'light.d'] }); for (const n of 'bc') assert.ok(at(h, r, n) > LEAST, n); });
test('lamps of different strength look different also when all of them are lit, and the weakest still lights the room', () => {
  const h = S({ a: 100, b: 5, c: 5 }), r = room(); assert.ok(at(h, r, 'a') > 0.95); for (const n of 'bc') { const v = at(h, r, n); assert.ok(v > LEAST && v < 0.75, `${n}: ${v.toFixed(2)}`); }
  assert.ok(through(mask(h, r), [0.39, 0.21]) > LEAST, 'between the lamps the room is lit too');
});
test('all lit alike, one without a dimmer among them, or one without a place: the whole room, as before', () => {
  const whole = "-webkit-mask-image:url('m.png');mask-image:url('m.png')", plain = { state: 'on', attributes: { supported_color_modes: ['onoff'] } };
  assert.equal(mask(S({ a: 50, b: 50, c: 55 }), room()), whole); assert.equal(mask(S({ a: 100, b: plain, c: 100 }), room()), whole); assert.equal(mask(S({ a: 5, b: 100, c: 0 }), room('abc', { lamps: [] })), whole); assert.equal(mask(S({ a: 5, b: 100, c: 0 }), room('abc', { lamps: room('a').lamps })), whole, 'one of two has a place'); assert.equal(mask(S({ a: 5 }), room('a')), whole); assert.equal(mask(S({ a: 0 }), room('a')), whole);
  assert.ok(at(S({ a: plain, b: 5, c: 0 }), room(), 'a') > 0.95, 'a lamp without a dimmer is at full'); assert.ok(at(S({ a: plain, b: 5, c: 0 }), room(), 'b') > LEAST);
});
test('the lamps of a group stand where the group does', () => {
  const h = S({ g: { state: 'on', attributes: { entity_id: ['light.x', 'light.y'] } }, x: 5, y: 0, b: 100, c: 0 }), r = { ...room(), lights: ['light.x', 'light.y', 'light.b', 'light.c'], lamps: [{ entity: 'light.g', xy: XY.a }, { entity: 'light.b', xy: XY.b }, { entity: 'light.c', xy: XY.c }] };
  assert.ok(at(h, r, 'a') > LEAST); assert.ok(at(h, r, 'a') < 0.6); assert.ok(at(h, r, 'b') > 0.95);
});

const draw = (h, rooms, out) => D.dayLayers(h, rooms, 1.5, (w, css) => `${w}|${css}`, (r) => r.mask, false, out), lit = (p, o) => room('a', { turnedOn: p > 0, level: p, ...o });
test('by day the light of a room is never less than a third of what a full one has', () => {
  const l = PCT.map((p) => opacity(draw(S({ a: p }), [lit(p)]).find((x) => x[0] === 'day r')[1])); assert.ok(l[0] >= 0.2 && l[0] < l[1] && l[1] < l[2] && l[2] < l[3], String(l)); assert.equal(l[3], 0.6);
});
test('the lamps outside are seen by day too, as light and not as a piece of the evening picture', () => {
  const list = [{ light: ['light.a'], mask: 'a.png', at: [0.1, 0.2] }, { light: ['light.b'], mask: 'b.png', at: [0.3, 0.2] }], out = (h) => O.outsideLayers(h, list, (m) => m), l = draw(S({ a: 1, b: 0 }), [], out(S({ a: 1, b: 0 })));
  assert.deepEqual(l.map((x) => x[0]), ['veil', 'day outside 1']); assert.match(l[1][1], /^<i [^>]*rgba\(255,190,96/); assert.match(l[1][1], /a\.png/); assert.ok(opacity(l[1][1]) > LEAST); assert.deepEqual(draw(S({ a: 0 }), [], out(S({ a: 0 }))), []);
  assert.deepEqual(O.outsideSpots(S({ a: 1, b: 0 }), list), [[0.1, 0.2]]); assert.deepEqual(O.outsideSpots(S({}), undefined), []);
});

const lum = (c) => { const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
test('a line round the lit rooms tells them without the colour, on a black floor, on snow and on everything between', () => {
  const s = file(Q.litEdge([lit(1), { ...lit(0), area: '0.6,0.6 0.7,0.6 0.7,0.7' }])), col = [...s.matchAll(/stroke='#(\w{6})' stroke-width='(\d+)'/g)].map((m) => [m[1].match(/../g).map((x) => parseInt(x, 16)), Number(m[2])]); assert.equal(col.length, 2);
  assert.ok(col[0][1] > col[1][1], 'the dark one is wider, or it would not be seen'); assert.ok(contrast(col[0][0], col[1][0]) >= 3);
  for (let v = 0; v < 256; v++) assert.ok(Math.max(...col.map((c) => contrast(c[0], [v, v, v]))) >= 3, `a floor of ${v}`);
  assert.ok(s.includes('M200 200L400 200L400 500L200 500Z')); assert.ok(!s.includes('600'), 'none round a dark room'); assert.equal(Q.litEdge([lit(0)]), ''); assert.equal(Q.litEdge([]), '');
});
test('the line is thin also in a browser that lets it grow with the picture: it never covers the house', () => {
  const s = file(Q.litEdge([lit(5)], [[0.95, 0.9]])), side = Number(/viewBox='0 0 (\d+) \1'/.exec(s)[1]); for (const [, w] of s.matchAll(/stroke-width='(\d+)'/g)) assert.ok(w / side < 0.02, `${w} of ${side}`);
});
test('an open floor: two lit rooms side by side get one line round both, and the line is one layer', () => {
  const e = Q.litEdge([lit(5), { ...lit(100), area: '0.4,0.2 0.6,0.2 0.6,0.5 0.4,0.5' }]), s = file(e); assert.equal(e.match(/<i /g).length, 1);
  const inside = /<mask [^>]*>.*?<path d='([^']+)' fill='#000'\/><\/mask>/.exec(s)[1]; assert.equal(inside.split('Z').length - 1, 2, 'what lies inside either room is taken out of the line'); assert.match(s, /<g mask='url\(#m\)'>/);
});

// ---------- the card ----------
const wait = (ms = 5) => new Promise((r) => setTimeout(r, ms)), rect = (w, h) => ({ left: 0, top: 0, right: w, bottom: h, width: w, height: h, x: 0, y: 0 });
Object.defineProperty(Object.prototype, 'getPropertyValue', { value(k) { return (this.v || {})[k] || ''; }, configurable: true });
El.prototype.insertAdjacentHTML ??= function (w, html) { const e = document.createElement('div'); e.innerHTML = html; for (const c of [...e.childNodes]) this.appendChild(c); };
globalThis.getComputedStyle ??= () => ({ fontSize: '16px' }); window.CSS ??= { escape: (s) => s };
const fits = El.prototype.fits; El.prototype.fits = function (sel) { return sel.split(',').some((q) => { const no = /:not\((.+)\)$/.exec(q); return fits.call(this, no ? q.slice(0, no.index) : q) && !(no && fits.call(this, no[1])); }); };
const box = (x0, y0, x1, y1) => ({ area: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], poly: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], box: [x0, y0, x1, y1], middle: [(x0 + x1) / 2, (y0 + y1) / 2], surface: (x1 - x0) * (y1 - y0) });
const KITCHEN = { id: 'kitchen', nameLabel: 'Kitchen', light: ['light.a', 'light.b', 'light.c'], lamps: [['a', 0.15, 0.4], ['b', 0.45, 0.6], ['c', 0.3, 0.5]].map(([n, ...xy]) => ({ entity: 'light.' + n, xy })), mask: 'k.png', ...box(0.1, 0.3, 0.5, 0.7) }, HALL = { id: 'hall', nameLabel: 'Hall', light: ['light.h'], lamps: [{ entity: 'light.h', xy: [0.7, 0.5] }], mask: 'h.png', ...box(0.5, 0.3, 0.9, 0.7) };
let turn = 0;
async function card(on, { evening = false, hide = [], size = [1400, 500] } = {}) {
  const data = { format: 2, fitted: true, section: 1, modelRef: null, image: { width: 4, height: 3 }, room: [KITCHEN, HALL], outside: [{ light: ['light.o'], mask: 'o.png', at: [0.95, 0.9] }] };
  const h = home({ ...Object.fromEntries([...'abcho'].map((n) => ['light.' + n, on[n] ? ['on', { brightness: bri(on[n]), friendly_name: n }] : ['off', { friendly_name: n }]])), 'sun.sun': [evening ? 'below_horizon' : 'above_horizon', { elevation: evening ? -8 : 30 }] });
  body.replaceChildren(); globalThis.fetch = async (u) => { const ok = /-rooms\.json/.test(String(u)) && !/portrait/.test(String(u)); return { ok, json: async () => structuredClone(data) }; };
  const k = Object.assign(new Card(), { tag: 'quick' }), go = El.prototype.getBoundingClientRect; El.prototype.getBoundingClientRect = function () { return this.className.startsWith('bild') || (this.tag === 'svg' && this.parentNode?.className.startsWith('bild')) ? rect(...size) : rect(0, 0); };
  try {
    k.setConfig({ type: 'x', model: `/dim${++turn}/house.json`, layout: 'image_only', image: { view: 'section', photo: 'photo', aspect: 'fill', fit: 'contain', room_sheet: 'picture', ...(hide.length ? { hide } : {}) } }); body.append(k); k.hass = h; clearInterval(k._tick);
    for (let i = 0; i < 4; i++) { await wait(); const b = k.shadowRoot.querySelector('.bild'); if (b) { b.clientWidth = size[0]; b.clientHeight = size[1]; } k._about(); }
    k.light = () => k.shadowRoot.querySelector('.ljus').childNodes.map((c) => c.getAttribute('style') || ''); k.sheet = (id) => { k._open({ id }); k._sig = ''; k._draw(); return k.shadowRoot.querySelector('.rl'); };
    return k;
  } finally { k.undo = () => { El.prototype.getBoundingClientRect = go; }; }
}
const run = async (on, o, f) => { const k = await card(on, o); try { return f(k); } finally { k.undo(); } };
const pool = (css) => /ellipse [\d.]+% [\d.]+% at ([\d.]+)% ([\d.]+)%/.exec(css)?.slice(1).map(Number);

for (const evening of [false, true]) test(`${evening ? 'evening' : 'day'}: the light lies on its lamp also when the picture does not fill its frame`, () => run({ a: 5 }, { evening }, (k) => {
  assert.ok(Math.abs(k._bestF.oy) > 0.05 || Math.abs(k._bestF.ox) > 0.05, 'the picture has a margin in this frame'); const l = k.light(); assert.deepEqual(l.map(pool).find(Boolean), [15, 40]); assert.ok(l.map(file).some((s) => s.includes('M100 300L500 300L500 700L100 700Z')), 'and so does the line');
}));
for (const evening of [false, true]) test(`${evening ? 'evening' : 'day'}: a lamp at one per cent gives light, a warm tone and a line; more lit rooms cost one picture each and nothing more`, async () => {
  const count = async (on) => run(on, { evening }, (k) => { const l = k.light(); assert.ok(l.some((s) => (evening ? /^opacity:0\.\d+;/.test(s) && !/[kh]\.png/.test(s) && file(s).includes('M133 300') : /rgba\(255,176,72/.test(s))), 'all of the floor has some light'); assert.ok(l.some((s) => file(s).includes('non-scaling-stroke'))); const lit = l.filter((s) => /[kh]\.png/.test(s)); for (const s of lit) assert.ok(opacity(s) >= 0.2); return [l.length, lit.length]; });
  const [one, p1] = await count({ a: 1 }), [two, p2] = await count({ a: 1, h: 1 }); assert.deepEqual([p1, p2, two - one], [1, 2, 1]); assert.equal((await run({}, { evening }, (k) => k.light())).length, 0, 'dark: nothing at all');
});
for (const evening of [false, true]) test(`${evening ? 'evening' : 'day'}: the room sheet shows a weak lamp as the picture of the house does`, () => run({ a: 100, b: 5 }, { evening }, (k) => {
  const s = k.sheet('kitchen'); assert.ok(s, 'there is light in the sheet'); const l = s.childNodes.map((c) => c.getAttribute('style')), m = l.find((x) => /k\.png/.test(x)); assert.ok(through(m.replace(/^.*?-webkit-mask/, '-webkit-mask'), [0.45, 0.6]) > LEAST); assert.deepEqual(pool(m), [15, 40]); assert.ok(l.some((x) => file(x).includes('non-scaling-stroke')));
}));
for (const evening of [false, true]) test(`${evening ? 'evening' : 'day'}: a lamp that is dimmed changes the picture at once, also when another lamp in the room is stronger`, () => run({ a: 5, b: 100 }, { evening }, (k) => {
  const was = k.light().join(), h = k.hass || k._h, s = h.states['light.a'], dim = (p) => { press(); k.hass = { ...h, states: { ...k._h.states, 'light.a': { ...s, attributes: { ...s.attributes, brightness: bri(p) } } } }; return k.light().join(); };
  const up = dim(60); assert.notEqual(up, was, 'from 5 to 60 %'); assert.notEqual(dim(20), up, 'and down to 20 %');
}));
test('the light goes out softly where the picture ends inside its frame, never over a room, and only in the evening', async () => {
  const { edgeFade } = await import(F + 'quick-edge.js'), f = { ox: 0.1, oy: 0, w: 0.8, h: 1 };
  assert.match(edgeFade(f, [0.2, 0.1, 0.98, 0.9]), /^-webkit-mask-image:linear-gradient\(90deg,transparent 0%,#000 6\.0%,#000 98\.0%,transparent 100%\);mask-image/, 'as far as the nearest room on the right');
  assert.equal(edgeFade({ ox: 0, oy: 0, w: 1, h: 1 }, [0.2, 0.1, 0.9, 0.9]), '', 'the picture fills the frame'); assert.equal(edgeFade(f, [0, 0, 1, 1]), '', 'the rooms go all the way'); assert.equal(edgeFade(f, null), '');
  assert.match(edgeFade({ ox: 0.1, oy: 0.1, w: 0.8, h: 0.8 }, [0.2, 0.2, 0.8, 0.8]), /180deg.*mask-composite:intersect/);
  const own = (k) => k.shadowRoot.querySelector('.ljus').style.cssText; const size = [3000, 300]; await run({ a: 5 }, { evening: true, size }, (k) => assert.match(own(k), /^left:.*mask-image:linear-gradient/)); await run({ a: 5 }, { size }, (k) => assert.doesNotMatch(own(k), /mask/, 'the veil of the day covers the frame outside the picture too'));
});
test('a dark room has no light in its sheet', () => run({ h: 5 }, {}, (k) => assert.equal(k.sheet('kitchen'), null)));
test('the line is no button and lies under the dots, which are the same as before', () => run({ a: 5, o: 5 }, { evening: true }, (k) => {
  const p = k.shadowRoot.querySelector('.bild'), c = p.childNodes.filter((x) => x.nodeType === 1).map((x) => x.className || x.tag), e = k.shadowRoot.querySelector('.edge'); assert.ok(c.indexOf('ljus') < c.indexOf('prick')); assert.equal(e.tag, 'i'); assert.equal(e.parentNode.getAttribute('aria-hidden'), 'true');
  assert.equal(k.shadowRoot.querySelectorAll('.prick button').length, 5); assert.ok(!file(e.getAttribute('style')).includes('h0'), 'a lamp outside that has its dot gets no second one');
}));
test('without the dots a lit lamp outside still has a point where it stands', () => run({ o: 1 }, { hide: ['lamp_dots'] }, (k) => assert.match(file(k.shadowRoot.querySelector('.edge').getAttribute('style')), /M950 900h0/)));
test('the plan that is drawn when there are no pictures: a weak room is paler than a strong one, and has a thicker line', async () => {
  const plan = { format: 2, box: [0, 0, 10, 5], groups: ['a', 'b', 'c'].map((n, i) => ({ id: n, nameLabel: n, light: ['light.' + n], room: [[i * 3, 0, i * 3 + 3, 5]] })) }; body.replaceChildren(); globalThis.fetch = async (u) => ({ ok: /quick-plan\.json|plan\.json/.test(String(u)), json: async () => structuredClone(plan) });
  const k = Object.assign(new Card(), { tag: 'quick' }); k.setConfig({ type: 'x', model: `/dim${++turn}/house.json`, layout: 'image_only' }); body.append(k); k.hass = home({ 'light.a': ['on', { brightness: 3 }], 'light.b': ['on', { brightness: 255 }], 'light.c': ['off', {}] }); clearInterval(k._tick); for (let i = 0; i < 6; i++) { await wait(); k._about(); }
  const p = Object.fromEntries(k.shadowRoot.querySelectorAll('polygon').map((x) => [x.dataset.r, x])), o = (n) => Number(/fill-opacity:([\d.]+)/.exec(p[n].getAttribute('style') || '')?.[1] || 0); assert.deepEqual(Object.keys(p).sort(), ['a', 'b', 'c']);
  assert.ok(o('a') >= 0.2 && o('a') < o('b') && o('c') === 0); assert.deepEqual(['a', 'b', 'c'].map((n) => p[n].classList.contains('pa')), [true, true, false]); assert.match(fs.readFileSync(new URL(F + 'quick-card.js', import.meta.url), 'utf8'), /polygon\.pa:not\(\.val,:focus-visible\)\{stroke:var\(--sg-tand-kant\);stroke-width:4px/);
});
