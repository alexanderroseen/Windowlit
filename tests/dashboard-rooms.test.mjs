import test from 'node:test';
import assert from 'node:assert/strict';
const made = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define(n, c) { made[n] = c; } }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const R = await import(F + 'dashboard-rooms.js'), RS = await import(F + 'quick-room-sheet.js'); await import(F + 'quick-card.js');

const light = (state, a = {}) => ({ state, attributes: { supported_color_modes: ['brightness'], color_mode: 'brightness', ...a } });
function home(over = {}) {
  const S = { 'light.k1': light('on', { brightness: 102 }), 'light.k2': light('off'), 'light.l1': light('on', { brightness: 255 }), 'light.l2': light('on', { brightness: 10 }), 'light.b1': light('off'), 'light.g1': light('unavailable'), 'light.s1': light('off'), 'light.s2': light('unavailable'),
    'sensor.k': { state: '21.44', attributes: { device_class: 'temperature', unit_of_measurement: '\u00b0C' } }, 'sensor.p': { state: '-3', attributes: { device_class: 'temperature', unit_of_measurement: '\u00b0C' } }, ...over };
  const area = { k: 'kitchen', l: 'living', b: 'bath', g: 'garage', s: 'study', p: 'pantry' };
  return { connected: true, states: Object.fromEntries(Object.entries(S).filter((x) => x[1]).map(([e, s]) => [e, { entity_id: e, ...s }])), entities: Object.fromEntries(Object.keys(S).map((e) => [e, { entity_id: e, area_id: area[e.split('.')[1][0]] }])), devices: {}, areas: Object.fromEntries(Object.values(area).map((a) => [a, { area_id: a, name: a }])) };
}
const raw = '0.2,0.2 0.5,0.2 0.5,0.5 0.2,0.5';
const ROOMS = [['bath', 'Bathroom', ['light.b1']], ['garage', 'Garage', ['light.g1']], ['kitchen', 'Kitchen', ['light.k1', 'light.k2']], ['living', 'Living room', ['light.l1', 'light.l2']], ['pantry', 'Pantry', []], ['study', 'Study', ['light.s1', 'light.s2']]].map(([id, nameLabel, lights]) => ({ id, nameLabel, lights, raw, area_id: id, lamps: [], box: null }));
function screen(h = home()) {
  const o = { h, calls: [], said: [], drawn: 0, time: 1e6, lost: false, fail: null };
  h.callService = async (...a) => { o.calls.push(a.slice(0, a[3] ? 4 : 3)); if (o.fail && o.fail(...a)) throw new Error('nope'); };
  o.S = new R.RoomList({ hass: () => o.h, lost: () => o.lost, say: (text, undo) => o.said.push({ text, undo }), redraw: () => o.drawn++ }, () => o.time);
  o.set = (e, state, a) => { o.h = { ...o.h, states: { ...o.h.states, [e]: { ...o.h.states[e], state, attributes: { ...o.h.states[e].attributes, ...a } } } }; };
  o.read = () => { o.S.read(o.h, ROOMS); return o.S.order; }; o.html = (pic) => { o.read(); return R.listHtml(o.h, o.S, pic); };
  o.end = () => { o.S.closed(); [...o.S.pending.keys()].forEach((id) => o.S.settle(id)); };
  return o;
}
const li = (html, id) => html.split(/<li(?: class="quiet")?>/).find((x) => x.includes(`data-room="${id}"`)).split('</li>')[0].replace(/<span class="ph">(.*?)<\/span>/g, '$1');   // what is said, without where the line may break

test('lit rooms first, then the ones that are off, and last those that cannot be said to be either', () => {
  const o = screen(); assert.deepEqual(o.read(), { lit: ['living', 'kitchen'], off: ['bath', 'study'], other: ['garage', 'pantry'] });
  const html = o.html(), at = ['Lit now', 'data-room="living"', 'data-room="kitchen"', '>Off<', 'data-room="bath"', 'Other rooms', 'data-room="garage"'].map((x) => html.indexOf(x)); assert.ok(at.every((x, i) => x >= 0 && (!i || x > at[i - 1])), at.join());
  assert.match(R.headHtml(o.h, o.S), /Lit in 2 of 5 rooms/);
});

test('no room moves while someone presses; after three quiet seconds, or when the tab is opened, they are put in order', () => {
  const o = screen(), first = o.read(); o.time += 60e3; o.S.touch();
  o.set('light.k1', 'off'); o.set('light.b1', 'on'); assert.deepEqual(o.read(), first); assert.match(li(o.html(), 'kitchen'), /aria-checked="false"/, 'the switch still tells the truth');
  o.time += 2e3; o.S.touch(); o.time += 2e3; assert.deepEqual(o.read(), first, 'every press starts the three seconds again');
  o.time += 1e3; assert.deepEqual(o.read(), { lit: ['living', 'bath'], off: ['kitchen', 'study'], other: ['garage', 'pantry'] });
  o.S.touch(); o.set('light.b1', 'off'); o.S.opened(); assert.deepEqual(o.read().lit, ['living']); o.end();
});

test('a room that appears or disappears while someone presses does not move the others', () => {
  const list = [{ id: 'a', on: 1 }, { id: 'b', on: 0, off: 1 }, { id: 'c', on: 2 }]; assert.deepEqual(R.arrange(list, { lit: ['x', 'b'], off: ['a'], other: [] }), { lit: ['b', 'c'], off: ['a'], other: [] });
});

test('a room without lamps has no switch, and says so', () => {
  const o = screen(), r = li(o.html(), 'pantry'); assert.ok(!r.includes('role="switch"') && r.includes('−3°, no lights')); assert.match(li(o.html(), 'bath'), /role="switch"/);
});

test('a lamp that does not answer is never counted as off', () => {
  const o = screen(), html = o.html(), g = li(html, 'garage'), s = li(html, 'study');
  assert.ok(g.includes('<small>1 light is not responding</small>') && !g.includes('role="switch"')); assert.ok(s.includes('<small>1 off, 1 not responding</small>'), s); assert.ok(li(html, 'bath').includes('Bathroom</b></span><span class="v">Off</span>'));
  o.set('light.l2', 'unavailable'); assert.ok(li(o.html(), 'living').includes('1 on, 1 not responding'));
  o.set('light.s1', 'unknown'); assert.ok(li(o.html(), 'study').includes('<small>2 lights are not responding</small>')); assert.ok(o.S.order.other.includes('study'));
});

test('a lamp the picture does not know is still counted when it stops answering', () => {
  const o = screen(home({ 'light.b2': light('unavailable'), 'light.p1': light('unavailable') })), html = o.html(); assert.ok(li(html, 'bath').includes('<small>1 off, 1 not responding</small>'), li(html, 'bath'));
  const p = li(html, 'pantry'); assert.ok(p.includes('1 light is not responding') && !p.includes('no lights') && !p.includes('role="switch"'));
  o.h.entities['light.b2'].hidden = true; o.read(); assert.ok(li(o.html(), 'bath').includes('Bathroom</b></span><span class="v">Off</span>'), 'a lamp hidden in Home Assistant is not mentioned');
  delete o.h.entities['light.b2'].hidden; const two = [...ROOMS, { ...ROOMS[0], id: 'bath2', nameLabel: 'Shower', lights: [] }]; o.S.read(o.h, two); assert.ok(o.S.list.filter((l) => /^bath/.test(l.id)).every((l) => !l.quiet), 'an area shared by two rooms says nothing about either');
});

test('the row: temperature, number of lit lamps, and a lit picture only for a lit room', () => {
  const o = screen(), html = o.html((id) => ({ fa: 1.5, src: 'dark.webp', lit: id === 'kitchen' ? { src: 'lit.webp', css: 'opacity:1' } : null })); assert.ok(li(html, 'kitchen').includes('21.4°, 1 light on') && li(html, 'kitchen').includes('lit.webp')); assert.ok(li(html, 'bath').includes('dark.webp'));
  assert.ok(!o.html().includes('<img'), 'a home without a picture gets a drawn symbol');
  const evil = screen(); evil.S.read(evil.h, [{ ...ROOMS[2], nameLabel: '<img src=x>' }]); assert.ok(!R.listHtml(evil.h, evil.S).includes('<img src=x>'));
});

test('the switch: the lamps that answer, shown at once, and taken back when nothing happens', async (c) => {
  c.mock.timers.enable({ apis: ['setTimeout'] }); const o = screen(); o.read();
  await o.S.toggle('study'); assert.deepEqual(o.calls.at(-1), ['light', 'turn_on', {}, { entity_id: ['light.s1'] }]); assert.match(li(o.html(), 'study'), /aria-checked="true"[^>]*aria-busy="true"/);
  c.mock.timers.tick(R.ANSWER_MS); assert.match(o.said.at(-1).text, /Study did not answer/); assert.match(li(o.html(), 'study'), /aria-checked="false"/);
  await o.S.toggle('kitchen'); assert.deepEqual(o.calls.at(-1), ['light', 'turn_off', {}, { entity_id: ['light.k1'] }]); o.set('light.k1', 'off'); o.read(); assert.equal(o.S.pending.size, 0);
  o.fail = () => true; await o.S.toggle('bath'); assert.match(o.said.at(-1).text, /Bathroom: nope/); assert.equal(o.S.pending.size, 0);
  assert.match(R.headHtml(o.h, o.S, Date.now()), /No connection. Last known[^<]*<.*data-all aria-disabled="true"/); assert.match(R.listHtml(o.h, o.S, null, 1), /role="switch"[^>]*aria-disabled="true"/);
  o.fail = null; const n = o.calls.length; o.lost = true; o.S.toggle('bath'); assert.equal(o.calls.length, n); assert.match(o.said.at(-1).text, /No connection/); o.end();
});

test('everything off happens at once, and Undo gives every lamp its brightness and colour back', async () => {
  const o = screen(home({ 'light.k1': light('on', { brightness: 102, color_mode: 'color_temp', color_temp_kelvin: 2700, rgb_color: [255, 180, 90] }), 'light.l1': light('on', { brightness: 200, color_mode: 'hs', hs_color: [240, 80], rgb_color: [51, 51, 255] }), 'light.l2': light('on', { color_mode: 'onoff', brightness: null }) })); o.read();
  await o.S.allOff(); assert.equal(o.calls.length, 1); assert.deepEqual(o.calls[0].slice(0, 3), ['light', 'turn_off', {}]); assert.deepEqual([...o.calls[0][3].entity_id].sort(), ['light.k1', 'light.l1', 'light.l2']);
  const { text, undo } = o.said.at(-1); assert.match(text, /3 lights turned off/); assert.ok(undo.ms >= 10e3 && undo.label === 'Undo');
  for (const e of ['light.k1', 'light.l1', 'light.l2']) o.set(e, 'off', { brightness: null, color_temp_kelvin: null, hs_color: null }); o.read(); assert.deepEqual(o.S.order.lit, ['living', 'kitchen'], 'the rooms stay in place');
  o.calls.length = 0; await undo.run(); const back = Object.fromEntries(o.calls.map(([d, s, data, to]) => [to.entity_id.join(), [d, s, data]]));
  assert.deepEqual(back, { 'light.k1': ['light', 'turn_on', { brightness: 102, color_temp_kelvin: 2700 }], 'light.l1': ['light', 'turn_on', { brightness: 200, hs_color: [240, 80] }], 'light.l2': ['light', 'turn_on', {}] }); o.end();
});

test('Undo: every kind of colour, effects, white, and lamps that shone alike in one call', () => {
  const h = home({ 'light.a': light('on', { brightness: 5, color_mode: 'xy', xy_color: [0.3, 0.4] }), 'light.b': light('on', { brightness: 5, color_mode: 'rgbw', rgbw_color: [1, 2, 3, 4], effect: 'Candle', effect_list: ['Candle'] }), 'light.c': light('on', { brightness: 7, color_mode: 'white', effect: 'none', effect_list: ['none'] }), 'light.d': light('on', { brightness: 9 }), 'light.e': light('on', { brightness: 9 }), 'switch.f': { state: 'on', attributes: {} } });
  assert.deepEqual(R.asItWas(h, ['light.a', 'light.b', 'light.c', 'light.d', 'light.e', 'switch.f']).map((c) => [c.domain, c.data, c.target.entity_id]), [['light', { brightness: 5, xy_color: [0.3, 0.4] }, ['light.a']], ['light', { brightness: 5, rgbw_color: [1, 2, 3, 4], effect: 'Candle' }, ['light.b']], ['light', { white: 7 }, ['light.c']], ['light', { brightness: 9 }, ['light.d', 'light.e']], ['homeassistant', {}, ['switch.f']]]);
});

test('Undo is still offered when something else has to be said, and is not lost without contact', async (c) => {
  c.mock.timers.enable({ apis: ['setTimeout'] }); const o = screen(); o.read(); await o.S.allOff(); const { undo } = o.said.at(-1); o.time += 4e3; o.S.tell('Something'); assert.equal(o.said.at(-1).undo.ms, R.UNDO_MS - 4e3);
  o.calls.length = 0; o.lost = true; undo.run(); assert.equal(o.calls.length, 0); assert.ok(o.said.at(-1).undo.ms >= 10e3); o.lost = false;
  o.fail = (d, s, data) => data.brightness === 10; await o.said.at(-1).undo.run(); assert.equal(o.calls.length, 3); assert.match(o.said.at(-1).text, /could not be turned on again: nope/); assert.equal(o.said.at(-1).undo, undefined);
  for (const e of ['light.k1', 'light.l1', 'light.l2']) o.set(e, 'off'); o.read(); o.calls.length = 0; o.S.allOff(); assert.equal(o.calls.length, 0); assert.match(R.headHtml(o.h, o.S), /data-all aria-disabled="true"/); o.end();
});

test('the quick card lends its rooms, its pictures and its room sheet', () => {
  const Q = made['windowlit-quick-card']?.prototype; if (!Q) return assert.fail('the quick card is not there');
  const k = Object.create(Q); Object.assign(k, { _p: 'snabbkort-hus', _fa: 1.5, _room: [], _base: (f) => 'x/' + f, _L: { room: ROOMS } }); assert.equal(k.rooms, ROOMS); assert.equal(k.roomImage(true).src, 'x/snabbkort-hus-kvall-pa-960.webp'); assert.equal(k.roomImage(false).src, 'x/snabbkort-hus-kvall-av-960.webp');
  k._noPic = true; assert.equal(k.roomImage(true), null); k._open = function (s) { this._sheet = s; this._opener = {}; }; const from = {}; assert.equal(k.sheetOpen, false); k.openRoom('kitchen', from); assert.deepEqual(k._sheet, { id: 'kitchen' }); assert.equal(k._opener.el, from); assert.ok(k.sheetOpen);
  const tiny = '0.1,0.1 0.12,0.1 0.12,0.2'; assert.equal(RS.crop(tiny, 1.5, 60, 46).own, false); assert.equal(RS.crop(tiny, 1.5, 60, 46, 0).own, true);
});

test('the small picture of a room shows its own light, and never that of its neighbours', () => {
  const Q = made['windowlit-quick-card'].prototype, room = (id, x, lights) => ({ id, raw: `${x},0.1 ${x + 0.2},0.1 ${x + 0.2},0.5 ${x},0.5`, poly: `${x},0.1 ${x + 0.2},0.1 ${x + 0.2},0.5 ${x},0.5`, box: [x, 0.1, x + 0.2, 0.5], mask: `m-${id}.png`, lights, lamps: lights.map((entity, i) => ({ entity, xy: [x + 0.05 + 0.1 * i, 0.3] })) });
  const rooms = [room('hall', 0.1, ['light.h1', 'light.h2']), room('den', 0.4, ['light.d'])], states = { 'light.h1': light('on', { brightness: 255 }), 'light.h2': light('off'), 'light.d': light('off') };
  const k = Object.create(Q); Object.assign(k, { _p: 'snabbkort-hus', _fa: 1.5, _room: [], _base: (f) => 'x/' + f, _L: { room: rooms }, _h: home(states) });
  const hall = k.roomPicture('hall'), den = k.roomPicture('den');
  assert.match(hall.src, /-kvall-av-/); assert.match(hall.lit.src, /-kvall-pa-/); assert.match(hall.lit.css, /x\/m-hall\.png/); assert.match(hall.lit.css, /radial-gradient/, 'one lamp of two: its own pool, not the whole room');
  assert.match(den.src, /-kvall-av-/); assert.equal(den.lit, null, 'a dark room beside a lit one is dark');
  const html = (id) => R.thumb({ id, raw: rooms.find((r) => r.id === id).raw }, (x) => k.roomPicture(x)); assert.equal(html('hall').match(/<img/g).length, 2); assert.equal(html('den').match(/<img/g).length, 1); assert.doesNotMatch(html('den'), /-kvall-pa-/);
  const strong = Number(/opacity:([\d.]+)/.exec(hall.lit.css)[1]); k._h = home({ ...states, 'light.h1': light('on', { brightness: 20 }) }); assert.ok(Number(/opacity:([\d.]+)/.exec(k.roomPicture('hall').lit.css)[1]) < strong, 'a weak lamp is weak here too');
  assert.match(R.CSS, /\.pic img\{[^}]*[^-]mask-size:100% 100%/, 'the mask lies over the whole picture of the house, as in the quick card');
  k._noPic = true; assert.equal(k.roomPicture('hall'), null);
});

test('the view: what is drawn, what a press does, and Back from a dialog keeps the order', () => {
  const parts = {}, el = { className: '', dataset: {}, addEventListener() {}, set innerHTML(v) {}, querySelector: (q) => (parts[q] ||= { dataset: {}, addEventListener() {}, contains: () => true, set innerHTML(v) {} }), getRootNode: () => ({ activeElement: null }) };
  globalThis.document ??= {}; const before = document.createElement; document.createElement = () => el;
  const h = home(), said = [], card = { config: {}, hass: h, lost: 0, say: (x) => said.push(x), redraw() {}, go() {} }, v = R.open(card); document.createElement = before;
  const html = {}; v.put = (q, x) => { html[q] = x; v.html[q] = x; }; v.show(); v.draw(h, 0); assert.match(html['.rooms-l'], /Loading the rooms/);
  const opened = [], house = v.house = { rooms: ROOMS, sheetOpen: false, roomPicture: () => null, openRoom: (id, from) => opened.push([id, from]) }; v.draw(h, 0); assert.equal(house.hass, h); assert.ok(html['.rooms-l'].includes('Living room') && html['.rooms-h'].includes('Turn everything off'));
  const press = (dataset) => { const b = { dataset, getAttribute: () => null }; v.click({ target: { closest: () => b } }); return b; }; const b = press({ room: 'bath' }); assert.deepEqual(opened, [['bath', b]]);
  const order = v.S.order; v.show(); v.draw(h, 0); assert.deepEqual(v.S.order, order); card.lost = 1; press({ room: 'bath' }); press({ sw: 'bath' }); press({ all: '' }); assert.equal(opened.length, 1); assert.equal(said.length, 3); v.draw(h, Date.now()); assert.equal(parts['.house'].inert, true); assert.match(html['.rooms-h'], /No connection. Last known/);
  v.hide();
});

test('a home with 40 rooms and 3000 entities is read fast enough for a tablet', () => {
  const over = {}, rooms = []; for (let i = 0; i < 40; i++) { const l = Array.from({ length: 6 }, (_, j) => `light.r${i}_${j}`); l.forEach((e, j) => { over[e] = light(j % 2 ? 'on' : 'off', { brightness: 90 }); }); rooms.push({ id: 'r' + i, nameLabel: 'Room ' + i, lights: l, raw }); }
  for (let i = 0; i < 2760; i++) over['sensor.x' + i] = { state: String(i), attributes: {} };
  const h = home(over), o = screen(h); o.S.read(h, rooms); let ms = Infinity; const end = performance.now() + 20000;
  // The quickest round, and more rounds while the computer is busy with something else: code that needs longer than the limit never gets under it.
  for (let i = 0; i < 10 || (ms >= 60 && performance.now() < end); i++) { const t0 = performance.now(); o.S.read(h, rooms); R.listHtml(h, o.S); ms = Math.min(ms, performance.now() - t0); } console.log(`read and markup: ${ms.toFixed(1)} ms`); assert.ok(ms < 60, `${ms}`);
});

test('the line of a room: each part is kept together, so that it takes two rows beside the picture and not three', () => {
  const o = screen(); o.set('light.l2', 'unavailable'); const html = o.html().split(/<li(?: class="quiet")?>/).find((x) => x.includes('data-room="living"')), parts = [...html.matchAll(/<span class="ph">(.*?)<\/span>/g)].map((m) => m[1]);
  assert.equal(parts.at(-1), '1 not responding'); assert.equal(parts.at(-2), '1 on,'); assert.ok(li(o.html(), 'garage').includes('<small>1 light is not responding</small>'), 'alone it says what does not respond');
});
