import test from 'node:test';
import assert from 'node:assert/strict';
// The picture of the house is cut one metre up. In a home on two floors the rooms upstairs are not in it: no sign, no floor to tap and no place in the
// frame for them, but a button each below the picture (SNABB-PLAN). A home on one floor is drawn as it always was.
const { El, home, kinds, body } = await import('./dashboard-page.mjs');
const F = '../custom_components/windowlit/www/windowlit/fn/', { seenRooms, splitGroups, roomsOf } = await import(F + 'quick-areas.js'), { planOutOfDrawing } = await import(F + 'quick-plan.js');
delete kinds['windowlit-quick-card']; await import(F + 'quick-card.js'); const Card = kinds['windowlit-quick-card'];   // the page has a stand-in for the card
const wait = (ms = 5) => new Promise((r) => setTimeout(r, ms)), rect = (x, y, w, h) => ({ left: x, top: y, right: x + w, bottom: y + h, width: w, height: h, x, y });
test.after(() => body.replaceChildren());
// what the small page lacks: styles read from the markup, :not() and the element below
Object.defineProperty(Object.prototype, 'getPropertyValue', { value(k) { return (this.v || {})[k] || ''; }, configurable: true });
Object.defineProperty(El.prototype, 'firstElementChild', { configurable: true, get() { return this.childNodes.find((c) => c.nodeType === 1) || null; } });
El.prototype.insertAdjacentHTML ??= function (w, html) { const e = document.createElement('div'); e.innerHTML = html; for (const c of [...e.childNodes]) { for (const m of (c.getAttribute('style') || '').matchAll(/(left|top):([^;]+)/g)) c.style[m[1]] = m[2]; this.appendChild(c); } };
El.prototype.clientHeight = 500; globalThis.getComputedStyle ??= () => ({ fontSize: '16px' }); window.CSS ??= { escape: (s) => s };
const fits = El.prototype.fits; El.prototype.fits = function (sel) { return sel.split(',').some((q) => { const no = /:not\((.+)\)$/.exec(q); return fits.call(this, no ? q.slice(0, no.index) : q) && !(no && fits.call(this, no[1])); }); };

// ---------- which rooms are seen ----------
const R = (id, box, o = {}) => ({ id, box, ...o }), ids = (l) => [...l];
test('the rooms that are seen are those the cut goes through', () => {
  const low = [R('kitchen', [0, 0, 6, 4], { y: 0 }), R('garage', [6, 0, 10, 4], { y: -0.3 })], up = [R('bedroom', [0, 0, 6, 4], { y: 2.7, storey: 1 })];
  assert.deepEqual(ids(seenRooms(low)), ['kitchen', 'garage']); assert.deepEqual(ids(seenRooms([...up, ...low])), ['kitchen', 'garage']);
  assert.deepEqual(ids(seenRooms([R('a', [0, 0, 4, 4]), R('b', [0, 0, 4, 4], { storey: 1 })])), ['a'], 'without a height the storey decides');
});
test('a cellar below the ground floor is not seen, but one beside it is', () => {
  const l = [R('hall', [0, 0, 4, 4], { y: 0 }), R('living', [4, 0, 8, 4], { y: 0 }), R('cellar', [1, 0, 7, 4], { y: -2.5 }), R('below', [9, 0, 12, 4], { y: -2.5 })]; assert.deepEqual(ids(seenRooms(l)), ['hall', 'living', 'below']);
});
test('a flat high up, where the cut meets nothing, keeps all its rooms', () => { assert.deepEqual(ids(seenRooms([R('a', [0, 0, 4, 4], { y: 8 }), R('b', [4, 0, 8, 4], { y: 8 })])), ['a', 'b']); });
test('groups follow their rooms: one on both floors is seen with the room downstairs, and one floor gives the same list', () => {
  const rooms = [R('hall', [0, 0, 4, 4], { y: 0 }), R('landing', [0, 0, 4, 4], { y: 2.7 }), R('bed', [4, 0, 8, 4], { y: 2.7 })], g = [{ id: 'stairs', room: ['hall', 'landing'], light: ['light.s'] }, { id: 'bed', room: ['bed'], light: [] }, { id: 'loose', light: [] }];
  const s = splitGroups(g, rooms); assert.deepEqual(s.seen.map((x) => [x.id, x.room]), [['stairs', ['hall']], ['loose', undefined]]); assert.deepEqual(s.elsewhere.map((x) => x.id), ['bed']);
  const one = g.slice(0, 1); assert.equal(splitGroups(one, rooms.slice(0, 1).concat(R('landing', [4, 0, 6, 4], { y: 0 }))).seen, one);
});

// ---------- the card ----------
const at = (x0, y0, x1, y1) => ({ area: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], poly: [[x0, Math.max(0, y0)], [x1, Math.max(0, y0)], [x1, Math.max(0, y1)], [x0, Math.max(0, y1)]], box: [x0, Math.max(0, y0), x1, Math.max(0, y1)], middle: [(x0 + x1) / 2, (y0 + y1) / 2], surface: (x1 - x0) * Math.max(0, y1 - Math.max(0, y0)) });
const room = (id, o) => ({ id, nameLabel: id[0].toUpperCase() + id.slice(1), light: ['light.' + id], lamps: [{ entity: 'light.' + id, xy: [0.5, 0.5] }], mask: null, ...o });
const DOWN = [room('kitchen', at(0.05, 0.3, 0.5, 0.7)), room('hall', at(0.5, 0.3, 0.95, 0.7))], UP = [room('bedroom', at(0.05, -0.2, 0.5, 0.16)), room('landing', at(0.5, -0.2, 0.95, 0.16))];
const data = (o) => ({ format: 2, fitted: true, section: 1, modelRef: null, image: { width: 4, height: 3 }, ...o });
const OLD = data({ room: [...DOWN, ...UP] }), NEW = data({ room: DOWN, elsewhere: UP.map(({ id, nameLabel, light }) => ({ id, nameLabel, light })) }), ONE = data({ room: DOWN });
const all = ['kitchen', 'hall', 'bedroom', 'landing'], temp = { kitchen: '22.1', hall: '20.4', bedroom: '19.4', landing: '20.5' };
const hass = (over = {}, more = {}) => home({ ...Object.fromEntries(all.flatMap((a) => [['light.' + a, ['off', { friendly_name: a + ' lamp' }]], ['sensor.' + a, [temp[a], { device_class: 'temperature', unit_of_measurement: '°C', state_class: 'measurement' }]]])), ...over },
  { areas: Object.fromEntries(all.map((a) => [a, { area_id: a, name: a }])), entities: Object.fromEntries(all.flatMap((a) => ['light.', 'sensor.'].map((d) => [d + a, { entity_id: d + a, area_id: a }]))), ...more });
let turn = 0;   // each card reads its pictures from a folder of its own: what has been fetched is kept by its address
async function draw(d, h = hass(), image = {}, size = [800, 500]) {
  body.replaceChildren(); globalThis.fetch = async (u) => { const v = /-rooms\.json/.test(String(u)) && !/portrait/.test(String(u)) ? d : null; return { ok: !!v, json: async () => structuredClone(v) }; };
  const k = Object.assign(new Card(), { tag: 'quick' }), go = El.prototype.getBoundingClientRect;
  // the frame of the picture, and the drawing in it where the card has put it
  El.prototype.getBoundingClientRect = function () { if (this.className.startsWith('bild')) return rect(0, 0, ...size); if (this.tag === 'svg' && this.parentNode?.className.startsWith('bild')) return rect(0, 0, ...size); return this.className === 'tb' ? rect(parseFloat(this.style.left) - 20, parseFloat(this.style.top) - 10, 40, 20) : go ? go.call(this) : rect(0, 0, 0, 0); };
  k.setConfig({ type: 'x', model: `/home${++turn}/house.json`, layout: 'image_only', image: { view: 'section', photo: 'photo', aspect: 'fill', fit: 'contain', room_sheet: 'picture', ...image } }); body.append(k); k.hass = h; clearInterval(k._tick);
  k.undo = () => { El.prototype.getBoundingClientRect = go; };
  for (let i = 0; i < 4; i++) { await wait(); const b = k.shadowRoot.querySelector('.bild'); if (b) { b.clientWidth = size[0]; b.clientHeight = size[1]; } k._about(); if (k._z) k._tags(b); }
  return k;
}
const $ = (k, s) => [...k.shadowRoot.querySelectorAll(s)], buttons = (k) => $(k, '.els button'), signs = (k) => $(k, '.tb').map((x) => x.textContent);

for (const [name, d] of [['drawn now', NEW], ['drawn before this was known', OLD]]) test(`two floors, ${name}: only what is in the picture has a sign, a floor to tap and a dot`, async () => {
  const k = await draw(d); try {
    assert.deepEqual($(k, 'polygon').map((x) => x.dataset.r).sort(), ['hall', 'kitchen']); assert.deepEqual(signs(k).sort(), ['20.4°', '22.1°']);
    assert.deepEqual(k._L.room.map((r) => r.id).sort(), ['hall', 'kitchen']); assert.ok(!k.shadowRoot.querySelector('.prick').innerHTML?.includes('bedroom'));
    for (const e of $(k, '.tb')) { const y = parseFloat(e.style.top); assert.ok(y > 0 && y < 500); }
    assert.deepEqual(buttons(k).map((x) => x.textContent), ['Bedroom19.4°', 'Landing20.5°']); assert.equal(buttons(k)[0].getAttribute('aria-label'), 'Bedroom, off, 19.4°');
  } finally { k.undo(); }
});
test('the frame is filled by what is drawn: the same placement as for the ground floor alone, and a larger house than with the empty air', async () => {
  const f = async (d) => { const k = await draw(d); try { return k._bestF; } finally { k.undo(); } }, two = await f(OLD), one = await f(ONE), now = await f(NEW);
  assert.ok(one); assert.deepEqual(two, one); assert.deepEqual(now, one); const mid = one.oy + 0.5 * one.h; assert.ok(Math.abs(mid - 0.5) < 0.2, 'the house is in the middle of the frame: ' + mid);
});
test('one floor: no row, and nothing in it', async () => {
  const k = await draw(ONE); try { const e = k.shadowRoot.querySelector('.els'); assert.equal(e.childNodes.length, 0); assert.deepEqual(k.rooms, k._L.room); assert.equal(k._L.elsewhere, undefined); assert.equal(signs(k).length, 2); } finally { k.undo(); }
  assert.equal(roomsOf(ONE), ONE.room);   // the very same list: nothing about a home on one floor is worked out anew
});
test('a room upstairs opens from its button, its lamp is switched there, and closing gives focus back', async () => {
  const h = hass(), k = await draw(NEW, h); try {
    const b = buttons(k)[0]; b.focus(); k._click({ target: b }); await wait(); const ark = k.shadowRoot.querySelector('.ark'); assert.equal(ark.hidden, false); assert.equal(ark.getAttribute('aria-label'), 'Bedroom'); assert.match(ark.textContent, /bedroom lamp|Lamp/i);
    assert.equal(ark.querySelector('.rs-b'), null, 'no part of the picture is shown as if it were the room'); k._sheetAct('toggle', {}); assert.deepEqual(h.calls.at(-1), ['light', 'turn_on', { entity_id: ['light.bedroom'] }]);
    k._sheetAct('close'); assert.equal(ark.hidden, true); assert.equal(k.shadowRoot.activeElement?.dataset.else, 'bedroom');
  } finally { k.undo(); }
});
test('the lamps upstairs are counted, listed and followed', async () => {
  const k = await draw(NEW, hass({ 'light.bedroom': ['on', { friendly_name: 'Lamp', brightness: 255 }] })); try {
    assert.equal(k.shadowRoot.querySelector('button.lk b').textContent, '1'); assert.deepEqual(k.rooms.map((r) => r.id).sort(), [...all].sort()); assert.equal(k.rooms, k.rooms);
    const b = buttons(k)[0]; assert.equal(b.className, 'lit'); assert.match(b.getAttribute('aria-label'), /^Bedroom, lit/); k._sheetAct('list', {}); assert.match(k.shadowRoot.querySelector('.ark').textContent, /Bedroom/); k._sheetAct('close');
    k.hass = hass(); assert.equal(buttons(k)[0].className, 'dark'); assert.equal(buttons(k)[0], b, 'the button is kept, or it would lose focus');
  } finally { k.undo(); }
});
test('a card without temperatures has none in the row either', async () => { const k = await draw(NEW, hass(), { hide: ['temperatures'] }); try { assert.deepEqual(buttons(k).map((x) => x.textContent), ['Bedroom', 'Landing']); } finally { k.undo(); } });

// ---------- the drawing, before there are pictures ----------
test('the drawn plan names the rooms of the other floors too, and a drawing of one floor is as before', async () => {
  const { readFileSync } = await import('node:fs'), show = JSON.parse(readFileSync(new URL('../custom_components/windowlit/www/windowlit/demo_homes/show-home.json', import.meta.url), 'utf8')), low = { ...show, room: show.room.filter((r) => !r.storey) };
  const h = home(), two = planOutOfDrawing(show, h), one = planOutOfDrawing(low, h); assert.deepEqual(two.groups.map((g) => g.id), low.room.map((r) => r.id)); assert.deepEqual(two.elsewhere.map((r) => r.id), show.room.filter((r) => r.storey).map((r) => r.id)); assert.ok(two.elsewhere.every((r) => r.nameLabel && Array.isArray(r.light)));
  assert.ok(!('elsewhere' in one)); assert.deepEqual(one.groups, two.groups); assert.deepEqual(one.box, two.box);
});
test('the pictures of a home on two floors are drawn once more, those of a home on one floor are not', async () => {
  const { signature } = await import(F + 'quick-auto.js'), k = (room) => ({ _data: { room }, _readOut: async () => null }), low = R('a', [0, 0, 4, 4], { y: 0 });
  const { readFileSync } = await import('node:fs'), src = readFileSync(new URL(F + 'quick-auto.js', import.meta.url), 'utf8'); assert.match(src, /hash\(LOOK \+ cut \+ canonical/);
  assert.equal(await signature(k([low])), await signature(k([low]))); assert.notEqual(await signature(k([low, R('b', [0, 0, 4, 4], { y: 2.7 })])), await signature(k([low, R('b', [0, 0, 4, 4], { y: 0 })])));
});

test('a room that found its area by name has its lights in the quick card too, and one set to no area has none', () => {
  const at = (x) => [[x, 0], [x + 4, 0], [x + 4, 4], [x, 4]], h = { areas: { l: { area_id: 'l', name: 'Living room' }, k: { area_id: 'k', name: 'Kitchen' } }, devices: { d: { area_id: 'l' } }, entities: { 'light.a': { entity_id: 'light.a', device_id: 'd' }, 'light.b': { entity_id: 'light.b', area_id: 'k' } } };
  const plan = { use: true, wallList: [{ id: 'v1', a: [0, 0], b: [8, 0], t: 0.15 }], room: [{ id: 'r1', nameLabel: 'Living room', area_id: null, p: at(0) }, { id: 'r2', nameLabel: 'Kitchen', area_id: null, noArea: true, p: at(4) }] };
  assert.deepEqual(planOutOfDrawing(plan, h).groups.map((g) => [g.id, g.area_id, g.light]), [['r1', 'l', ['light.a']], ['r2', null, []]]);
});
