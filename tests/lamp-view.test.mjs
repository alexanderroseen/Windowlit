import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const F = '../custom_components/windowlit/www/windowlit/fn/', V = await import(F + 'lamp-view.js'), S = await import(F + 'quick-room-sheet.js'), T = await import(F + 'quick-lamp-sheet.js'), L = await import(F + 'quick-room-list.js');

const NAMES = { 'light.c1': 'Ceiling lamp 1', 'light.c2': 'Ceiling lamp 2', 'light.c3': 'Ceiling lamp 3', 'light.tv': 'TV shelf', 'light.w': 'Window', 'light.x': 'Hall lamp' };
function home(groups = { 'light.ceiling': ['Ceiling lamp', ['light.c1', 'light.c2', 'light.c3']] }, on = ['light.c1']) {
  const states = {}, entities = {}, dim = { supported_color_modes: ['brightness'] };
  for (const [e, n] of Object.entries(NAMES)) { states[e] = { entity_id: e, state: on.includes(e) ? 'on' : 'off', attributes: { friendly_name: n, brightness: 128, ...dim } }; entities[e] = { entity_id: e, area_id: e === 'light.x' ? 'hall' : 'living' }; }
  for (const [e, [n, m, more]] of Object.entries(groups)) { states[e] = { entity_id: e, state: m.some((x) => on.includes(x)) ? 'on' : 'off', attributes: { friendly_name: n, entity_id: m, brightness: 128, ...dim, ...more } }; entities[e] = { entity_id: e }; }
  return { connected: true, user: { is_admin: true }, states, entities, devices: {}, areas: { living: { name: 'Living room' }, hall: { name: 'Hall' } } };
}
const room = { id: 'r', nameLabel: 'Living room', lights: ['light.c1', 'light.c2', 'light.c3', 'light.tv', 'light.w'] };
const shown = (h, v, r = room) => V.units(h, r, v).rows.map((x) => x.entity).sort();

test('three bulbs with a group in Home Assistant are one row, and the choice can say otherwise', () => {
  const h = home(); assert.deepEqual(shown(h, null), ['light.ceiling', 'light.tv', 'light.w']);
  assert.deepEqual(shown(h, { home: 'each' }), [...room.lights].sort());
  assert.deepEqual(shown(h, { home: 'each', rooms: { r: { show: 'groups' } } }), ['light.ceiling', 'light.tv', 'light.w'], 'the room goes before the home');
  assert.deepEqual(shown(h, { home: 'groups', rooms: { r: { show: 'each' } } }), [...room.lights].sort());
});

test('a dimmer group that holds a fitting and one more lamp does not swallow the fitting', () => {
  const h = home({ 'light.ceiling': ['Ceiling lamp', ['light.c1', 'light.c2', 'light.c3']], 'light.dimmer': ['Dimmer', ['light.ceiling', 'light.tv']] });
  assert.deepEqual(shown(h, null), ['light.ceiling', 'light.tv', 'light.w']); assert.deepEqual(V.groupsIn(h, room.lights).map((g) => g.entity), ['light.dimmer', 'light.ceiling'], 'both can be chosen');
});

test('a group that is the whole room, reaches into another room, is hidden or does not answer is no row', () => {
  const all = [...room.lights], same = (g) => assert.deepEqual(shown(home(g), null), [...all].sort(), JSON.stringify(g));
  same({ 'light.living': ['Living room', all] }); same({ 'light.all': ['Everything', all] }); same({ 'light.hue': ['Sofa', ['light.tv', 'light.w'], { is_hue_group: true }] });
  same({ 'light.both': ['Two rooms', ['light.w', 'light.x']] }); same({ 'light.one': ['One', ['light.w']] });
  const h = home(); h.entities['light.ceiling'].hidden = true; assert.deepEqual(shown(h, null), [...all].sort());
  const g = home(); g.states['light.ceiling'].state = 'unavailable'; assert.deepEqual(shown(g, null), [...all].sort());
  const only = { ...room, lights: ['light.c1', 'light.c2', 'light.c3'] }; assert.deepEqual(shown(home(), null, only), ['light.ceiling'], 'one fitting is all the room has');
});

test('no lamp is lost or shown twice, whatever the groups are', () => {
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 200; k++) {
    const g = {}; for (let i = 0; i < 4; i++) { const m = room.lights.filter(() => rnd() < 0.5); if (m.length) g['light.g' + i] = ['G' + 'abcd'[i], rnd() < 0.3 && i ? [...m, 'light.g0'] : m]; }
    const h = home(g), list = [...Object.keys(g), ...room.lights].filter(() => rnd() < 0.4);
    for (const v of [null, { home: 'each' }]) { const u = V.units(h, room, v), all = u.rows.flatMap((x) => x.members || [x.entity]); assert.deepEqual([...all].sort(), [...room.lights].sort()); assert.equal(u.rest.length, 0); }
    const o = V.units(h, room, { rooms: { r: { show: 'own', list } } }); assert.deepEqual([...new Set([...o.rows.flatMap((x) => x.members || [x.entity]), ...o.rest])].sort(), [...room.lights].sort());
  }
});

test('a list of one\'s own starts with what is shown, and what it leaves out is told', () => {
  const h = home(undefined, ['light.w']); let v = V.change(null, h, room, 'room', 'own'); assert.deepEqual([...v.rooms.r.list].sort(), ['light.ceiling', 'light.tv', 'light.w']);
  v = V.change(v, h, room, 'pick', 'light.w'); const U = V.units(h, room, v); assert.deepEqual(U.rest, ['light.w']);
  const html = S.sheet(h, room, {}, null, [390, 844], { lamps: { v, rows: () => U } }).html; assert.match(html, /Other lights: 1, 1 on/); assert.ok(!html.includes('data-lamp="light.w"'));
  assert.match(S.sheet(h, room, { unfolded: ['rest'] }, null, [390, 844], { lamps: { v, rows: () => U } }).html, /data-lamp="light\.w"/); assert.match(html, /1 of 5 on/, 'the count is every lamp');
  v = V.change(v, h, room, 'room', 'each'); assert.equal(V.change(v, h, room, 'room', 'own').rooms.r.list.length, 2, 'the list is remembered');
  assert.deepEqual(V.change(v, h, room, 'room', 'home').rooms, {}); assert.equal(V.change(v, h, room, 'home', 'each').home, 'each');
  assert.deepEqual(V.units(h, room, { rooms: { r: { show: 'own', list: ['light.gone'] } } }).rest.length, 5, 'a lamp that is gone leaves no empty row');
});

test('the sheet: a group unfolds, a dot in the picture finds its lamp, and only an administrator chooses', () => {
  const h = home(), lamps = { v: null, rows: (x, r) => V.units(x, r, null) }, draw = (st = {}, x = h) => S.sheet(x, room, st, null, [390, 844], { lamps }).html;
  assert.match(draw(), /data-sheet="unfold" data-e="light\.ceiling" aria-expanded="false" aria-label="Ceiling lamp: 3 lights one by one"/); assert.ok(!draw().includes('data-lamp="light.c2"'));
  assert.match(draw({ unfolded: ['light.ceiling'] }), /class="lv-in">.*data-lamp="light\.c2"/s); assert.equal(S.foldOf(lamps.rows(h, room), 'light.c2'), 'light.ceiling'); assert.equal(S.foldOf(lamps.rows(h, room), 'light.tv'), '');
  assert.match(draw({ choose: true }), /name="lv-room"[^>]*data-v="home" checked/); assert.match(draw(), /data-sheet="choose" aria-expanded="false"/);
  assert.ok(!draw({}, { ...h, user: { is_admin: false } }).includes('data-sheet="choose"'));
  for (const m of draw({ choose: true }).matchAll(/<input[^>]*data-sheet="lv"[^>]*>/g)) assert.match(m[0], /data-w="(room|home|pick)"/);
});

test('the lists with tiles follow the same choice', () => {
  const h = home(), U = V.units(h, room, null), n = (s) => (s.match(/class="lb-t"/g) || []).length;
  assert.equal(n(T.tiles(h, room.lights, 'Living room', null, U)), 3); assert.equal(n(T.tiles(h, room.lights, 'Living room', null, U, new Set(['light.ceiling']))), 6); assert.equal(n(T.tiles(h, room.lights, 'Living room')), 5);
  const html = L.listSheet(h, [room], new Set(['r']), () => null, false, null, { rows: (x, r) => V.units(x, r, null) }); assert.equal(n(html), 3); assert.match(html, /1 of 5 on/);
});

test('quick taps are saved one after the other, each on top of the one before', async () => {
  let saved = null; const h = { ...home(), callWS: async (m) => { await new Promise((r) => setTimeout(r, 1)); if (/write/.test(m.type)) { saved = m.value; return {}; } if (m.key === 'sg_version') return { exists: true, value: 1 }; return { exists: !!saved, value: saved }; } }, W = new V.LampView();
  await Promise.all([W.set(h, room, 'room', 'own'), W.set(h, room, 'pick', 'light.tv'), W.set(h, room, 'pick', 'light.w')]); assert.deepEqual(saved.rooms.r.list, ['light.ceiling']); assert.equal(W.v, saved);
});
