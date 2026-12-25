import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
globalThis.matchMedia ||= () => ({ matches: true });
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { lampLight, roomLight, drop } = await import(W + 'room-picture.js');
const RS = await import(W + 'quick-room-sheet.js');

const lamp = (state, a = {}) => ({ state, attributes: { friendly_name: 'Lamp', supported_color_modes: ['xy'], ...a } });
const H = { states: { 'light.a': lamp('on', { brightness: 255, rgb_color: [255, 160, 80] }), 'light.b': lamp('off'), 'light.c': lamp('on') }, entities: {}, devices: {}, areas: {}, services: { light: { turn_on: {}, turn_off: {}, toggle: {} } }, user: { is_admin: true }, language: 'en', locale: {} };
const ROOM = { id: 'tv', nameLabel: 'Living room', lights: ['light.a', 'light.b', 'light.c'], lamps: [], raw: [[0.1, 0.1], [0.4, 0.1], [0.4, 0.4], [0.1, 0.4]], poly: [[0.1, 0.1], [0.4, 0.1], [0.4, 0.4], [0.1, 0.4]] };
const LIGHT = { src: '/local/rum/tv', aspect: 1.5, points: { 'light.a': [0.5, 0.5], 'light.b': [0.2, 0.6], 'light.other': [0.5, 0.2] } };

test('a lamp gives its colour and strength; one that is off or does not answer gives no light', () => {
  assert.deepEqual(lampLight(H.states['light.b']), [0, 0, 0]); assert.deepEqual(lampLight({ state: 'unavailable', attributes: {} }), [0, 0, 0]); assert.deepEqual(lampLight(undefined), [0, 0, 0]);
  const full = lampLight(H.states['light.a']), half = lampLight(lamp('on', { brightness: 128, rgb_color: [255, 160, 80] }));
  assert.ok(full[0] > full[1] && full[1] > full[2]); assert.ok(half[0] > full[0] * 0.25 && half[0] < full[0] * 0.5);
  assert.ok(lampLight(lamp('on')).every((v) => v > 0), 'a lamp without colour or brightness still shines');
});

test('a room with a computed picture shows that, with a dot on the lamps that are in it, and every lamp in the list', () => {
  for (const pic of [null, { fa: 1.4, img: () => '<img class="house">' }]) {
    const { html } = RS.sheet(H, ROOM, {}, pic, [1024, 768], { light: LIGHT });
    assert.match(html, /data-light="\/local\/rum\/tv"/); assert.doesNotMatch(html, /class="house"|<svg viewBox="0 0 1 1"/);
    assert.equal(html.match(/data-sheet="dot"/g).length, 2); assert.doesNotMatch(html, /light\.other/); assert.equal(html.match(/data-lamp="/g).length, 3);
  }
  assert.doesNotMatch(RS.sheet(H, ROOM, {}, { fa: 1.4, img: () => '<img class="house">' }, [1024, 768]).html, /data-light/);
});

test('a picture that is shown whole has its dots where the lamps are, with room above and below', () => {
  const [d] = RS.dotsOn(H, ROOM, { ...LIGHT, fit: 'contain', points: { 'light.a': [0.5, 0] } }, 600, 600); assert.equal(d.x, 300); assert.equal(Math.round(d.y), 100);
  assert.match(RS.sheet(H, ROOM, {}, null, [1024, 768], { light: { ...LIGHT, fit: 'contain' } }).html, /class="rs-lj whole"/);
});

test('every dot stays inside the picture area, also where the picture is cut', () => {
  for (const [w, h] of [[390, 260], [700, 700], [900, 300]]) for (const d of RS.dotsOn(H, ROOM, LIGHT, w, h)) assert.ok(d.x >= 22 && d.x <= w - 22 && d.y >= 22 && d.y <= h - 22);
});

test('a picture that cannot be shown is told once, and closing gives the memory back', async () => {
  const el = () => ({ dataset: {}, className: '', classList: { add() {} }, setAttribute() {}, remove() {}, parentNode: null, getContext: () => null });
  globalThis.document = { createElement: el }; globalThis.fetch = async () => ({ ok: false, status: 404 });
  const spot = { dataset: { light: '/x' }, appendChild(c) { c.parentNode = spot; } }, ark = { querySelector: () => spot }, gone = [], err = console.error; console.error = () => {};
  roomLight(ark, {}, (s) => gone.push(s)); await new Promise((r) => setTimeout(r, 20)); console.error = err;
  assert.deepEqual(gone, ['/x']); assert.equal(ark._light, null);
  let stopped = 0; ark._light = { src: '/x', cv: el(), pic: { stop: () => stopped++ } }; drop(ark); assert.equal(stopped, 1); assert.equal(ark._light, null); drop(ark);
});
test('a room with every lamp off is dark, not black, and a lamp that is lit is far brighter', async () => {
  const { RoomPicture } = await import('../custom_components/windowlit/www/windowlit/fn/room-picture.js'), old = globalThis.matchMedia; globalThis.matchMedia = () => ({ matches: true });
  const at = (state, ex) => { const p = Object.assign(Object.create(RoomPicture.prototype), { list: [{ id: 'a', entity: 'light.a', scale: 1 }], ex, draw() {} }); p.show({ 'light.a': { state, attributes: {} } }); return p.now[0]; };
  for (const s of ['off', 'unavailable']) assert.ok(at(s, 2).every((v) => v > 0.004 && v < 0.03), s); assert.ok(at('on', 2)[1] > 20 * at('off', 2)[1]); assert.ok(at('off', 11)[1] < at('off', 2)[1], 'a room that is lifted much gets less');
  globalThis.matchMedia = old;
});

test('the eye gets used to a small lamp that shines alone, and not to one that is off or lights the room anyway', async () => {
  const { eye, lampLight } = await import('../custom_components/windowlit/www/windowlit/fn/room-picture.js'), list = [{ entity: 'light.bench', mean: 0.0102 }, { entity: 'light.ceiling', mean: 0.146 }, { entity: null, mean: 0.5 }], on = (b) => lampLight({ state: 'on', attributes: { brightness: b, rgb_color: [255, 200, 140] } }), off = [0, 0, 0];
  const alone = eye(list, [on(255), off, off]); assert.ok(alone > 2.5 && alone <= 4, String(alone)); assert.equal(eye(list, [on(40), off, off]), 4);
  assert.equal(eye(list, [on(255), on(255), off]), 1); assert.equal(eye(list, [off, off, off]), 1); assert.equal(eye([{ entity: 'light.next_door', mean: 0.00003 }], [on(255)]), 1);
});

test('the rooms a home has drawn by itself are fetched when one is opened, and never shown for another home', async () => {
  const { OwnRooms } = await import(W + 'room-picture.js'), calm = () => new Promise((r) => setTimeout(r, 5)), asked = []; let reads = 0, ready = 0;
  const saved = (stamp) => ({ format: 1, modelRef: 'm1', filer: { 'rum-tv-W.jpg': stamp + '-W', 'rum-tv-a.jpg': stamp + '-a' }, room: { rooms: { tv: { aspect: 1.5, exposure: 2, points: { 'light.a': [0.5, 0.5] }, list: [{ id: 'W', entity: null, scale: 1, file: 'rum-tv-W.jpg' }, { id: 'a', entity: 'light.a', scale: 1, file: 'rum-tv-a.jpg' }] } } } });
  let v = saved('one'); const O = new OwnRooms(async () => { reads++; return v; }, async (h, id) => { asked.push(id); return 'signed:' + id; }, () => ready++);
  assert.equal(O.get({}, 'tv', 'm1', 1e12), null); await calm(); assert.equal(ready, 1); assert.deepEqual(asked, []);
  assert.equal(O.get({}, 'tv', 'm2', 1e12), null); assert.equal(O.get({}, 'attic', 'm1', 1e12), null); assert.deepEqual(asked, []);
  assert.equal(O.get({}, 'tv', 'm1', 1e12), null); await calm(); assert.equal(ready, 2);
  const l = O.get({}, 'tv', 'm1', 1e12); assert.equal(l.src, 'own:one-W'); assert.deepEqual(l.list.map((x) => x.url), ['signed:one-W', 'signed:one-a']); assert.equal(l.exposure, 2); assert.equal(reads, 1);
  assert.match(RS.sheet(H, ROOM, {}, null, [1024, 768], { light: l }).html, /data-light="own:one-W" data-ex="2"/);
  v = saved('two'); O.forget(); assert.equal(O.get({}, 'tv', 'm1', 1e12 + 1).src, 'own:one-W', 'the old picture stays until the new one is here'); await calm(); O.get({}, 'tv', 'm1', 1e12 + 2); await calm();
  assert.equal(O.get({}, 'tv', 'm1', 1e12 + 3).src, 'own:two-W');
  const none = new OwnRooms(async () => { throw new Error('no contact'); }, null, () => { throw new Error('nothing is ready'); }); assert.equal(none.get({}, 'tv', 'm1', 1e12), null); await calm(); assert.equal(none.get({}, 'tv', 'm1', 1e12), null);
});
