/* One row for a lamp in every view (lamp-row.js): the name, how bright it is and the switch, in that order, with the same words and the same surface for the finger. And a scene is not taken for a lamp. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('./dashboard-page.mjs');
const FN = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), get = (f) => import(new URL(f, FN));
const M = await get('lamp-row.js'), Lit = await get('dashboard-lighting.js'), Rooms = await get('dashboard-rooms.js'), Own = await get('dashboard-own.js'), Tile = await get('quick-lamp-sheet.js'), List = await get('quick-room-list.js'), Room = await get('quick-room-sheet.js'), Scene = await get('dashboard-scene.js');
const { ControlPanel } = await get('ui/styrpanel.js'), { Control } = await get('control.js'), { STYLE_PARTS } = await get('style.js');

const DIM = { supported_color_modes: ['brightness'] }, lamp = (state, name, a = {}) => ({ state, attributes: { friendly_name: name, ...a } });
const home = (states, more = {}) => ({ language: 'en', connected: true, entities: {}, devices: {}, areas: {}, user: {}, ...more, states: Object.fromEntries(Object.entries(states).map(([e, s]) => [e, { entity_id: e, last_changed: '2026-12-31T10:00:00Z', ...s }])) });
const HALF = { 'light.a': lamp('on', 'Reading', { ...DIM, brightness: 102 }) }, PLAIN = { 'light.b': lamp('on', 'Fridge', { supported_color_modes: ['onoff'] }) }, OFF = { 'light.c': lamp('off', 'Window', DIM) }, GONE = { 'light.d': lamp('unavailable', 'Hall', DIM) };
const plain = (s) => s.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/&quot;/g, '"');
/** The row of what is called name: its name, its level and whether it has a switch, in the order they are drawn. */
function read(html, name) {
  const s = plain(html), at = s.search(new RegExp(`<(b|span class="sg-br-namn")>${name}<`)); assert.ok(at >= 0, `${name} is not in ${s.slice(0, 300)}`);
  const end = Math.min(...['</li>', 'class="sg-br-namn"', '<b>'].map((x) => s.indexOf(x, at + 25)).filter((i) => i > 0), s.length), row = s.slice(at, end), v = /class="(?:v|sg-br-lage)">([^<]*)</.exec(row), own = /<button[^>]*role="switch"[^>]*>$/.exec(s.slice(0, at)), sw = own ? row.indexOf('sg-br-spar') : row.indexOf('role="switch"');
  if (v && sw >= 0) assert.ok(v.index < sw, 'the switch is last'); const sign = own ? own[0] : row.slice(sw); return [v ? v[1] : '', sw < 0 || /aria-disabled="true"/.test(sign) ? null : /aria-checked="true"/.test(sign)];
}
const ROOM = (h) => ({ id: 'r', nameLabel: 'Den', lights: Object.keys(h.states) }), on = { hass: () => null, lost: () => false, say() {}, redraw() {} };
const list = (Kind, h) => { const S = new Kind({ ...on, hass: () => h }); S.read(h, [ROOM(h)]); return S; };
/** The lamps of the room one by one, in the views that have them. */
const EACH = {
  'the room': (h) => Room.sheet(h, ROOM(h), {}, null, [390, 844]).html, 'the quick card, a room': (h) => Tile.tiles(h, ROOM(h).lights, 'Den'), 'the quick card, the house': (h) => List.listSheet(h, [ROOM(h)], new Set(['r']), () => null),
  'the room in 3D': (h) => { const k = { _hass: h, _stat: (e) => h.states[e], _name: (e) => h.states[e].attributes.friendly_name }, c = Object.assign(Object.create(Control.prototype), { k, waiting: new Map() }); return ROOM(h).lights.map((e) => c.breaker(e)).join(''); },
  'My Home': (h) => { const o = Object.create(Own.Own.prototype); Object.assign(o, { view: { list: [] }, S: list(Lit.LightList, h) }); const l = ROOM(h).lights.map((id) => ({ id })); o.feed(l, { full: h }); return l.map((i) => o.rowHtml(i, { full: h, lost: 0 }).replace(/<\/div>$/, '</li>')).join(''); },
};
/** The room as one row. */
const WHOLE = {
  Rooms: (h) => Rooms.listHtml(h, list(Rooms.RoomList, h), () => null), Lighting: (h) => Lit.listHtml(h, list(Lit.LightList, h), { open: true }),
  Control: (h) => { const st = (e) => h.states[e], lit = Object.keys(h.states).filter((e) => st(e).state === 'on'), p = Object.assign(Object.create(ControlPanel.prototype), { k: { _hass: h, _stat: st, _name: (e) => e, isAdmin: () => false, _data: {}, _fn: null }, came: { upcomingHtml: () => '' } });
    return p.html({ need: [], idling: [], isLit: lit.length ? [{ g: { id: 'r', nameLabel: 'Den', light: Object.keys(h.states) }, p: lit }] : [], status: [], poster: [], lamps: 2, silent: 0, lit: 1, out: 0, outside: 0, waits: 0, not: 0, B: { level: 'lugnt', sentence: 'x', under: '' }, came: [] }); },
};

test('the same lamp has the same name, the same level and a switch in every view', () => {
  const h = home({ ...HALF, ...PLAIN, ...OFF, ...GONE });
  for (const [view, html] of Object.entries(EACH)) { const s = html(h); assert.deepEqual(['Reading', 'Fridge', 'Window', 'Hall'].map((n) => read(s, n)), [['40 %', true], ['On', true], ['Off', false], ['Not responding', null]], view); }
});
test('and so has the room as one row: the strongest lamp, On when none of the lit ones can be dimmed, and no switch where nothing answers', () => {
  for (const [view, html] of Object.entries(WHOLE)) {
    assert.deepEqual(read(html(home({ ...HALF, 'light.e': lamp('on', 'E', { ...DIM, brightness: 204 }) })), 'Den'), ['80 %', true], view); assert.deepEqual(read(html(home({ ...PLAIN, ...OFF })), 'Den'), ['On', true], view); assert.deepEqual(read(html(home({ ...HALF, ...GONE })), 'Den'), ['40 %', true], view);
    if (view === 'Control') continue; assert.deepEqual(read(html(home(OFF)), 'Den'), ['Off', false], view); assert.deepEqual(read(html(home(GONE)), 'Den'), ['', null], view); }
});
test('with twelve lamps and with two: each has one row and one switch', () => {
  for (const n of [2, 12]) { const h = home(Object.fromEntries(Array.from({ length: n }, (_, i) => [`light.n${i}`, lamp(i % 2 ? 'on' : 'off', `Lamp ${i}x`, i % 2 ? { ...DIM, brightness: 20 + i } : DIM)])));
    for (const [view, html] of Object.entries(EACH)) { const s = html(h); assert.equal((s.match(/role="switch"/g) || []).length, n, view); for (let i = 0; i < n; i++) assert.equal(read(s, `Lamp ${i}x`)[1], !!(i % 2), view); } }
});
test('a group is one row with its lamps to unfold between the level and the switch', () => {
  const h = home({ ...HALF, ...OFF, 'light.g': lamp('on', 'Ceiling', { ...DIM, brightness: 128, entity_id: ['light.a', 'light.c'] }) }), room = { id: 'r', nameLabel: 'Den', lights: ['light.g'] }, U = { rows: [{ entity: 'light.g', members: ['light.a', 'light.c'] }], rest: [] };
  for (const s of [Tile.tiles(h, room.lights, 'Den', null, U, new Set()), Room.sheet(h, room, {}, null, [390, 844], { lamps: { rows: () => U } }).html]) { const x = plain(s); assert.deepEqual(read(x, 'Ceiling'), ['50 %', true]); assert.ok(x.indexOf('>50 %<') < x.indexOf('data-sheet="unfold"') && x.indexOf('data-sheet="unfold"') < x.indexOf('role="switch"')); }
});
test('no view draws a row or a switch of its own, and the finger has 44 pixels', () => {
  const files = ['dashboard-lighting', 'dashboard-rooms', 'dashboard-own', 'quick-room-sheet', 'quick-lamp-sheet', 'control', 'ui/styrpanel']; for (const f of files) { const s = fs.readFileSync(new URL(f + '.js', FN), 'utf8'); assert.match(s, /from "\.\.?\/lamp-row\.js"/, f); assert.doesNotMatch(s, /role="switch"/, f); }
  assert.equal(M.TOUCH, 44); const css = M.rowCss('.x', M.DASH); assert.match(css, /\.x \.ln \.sw\{[^}]*min-width:52px;height:44px;min-height:44px/); assert.match(css, /\.x \.ln \.to\{[^}]*min-height:44px/);
  for (const s of [Rooms.CSS, Lit.CSS, Own.CSS, Tile.CSS, Room.CSS]) assert.match(s, /\.ln \.sw\{[^}]*height:44px/); assert.match(STYLE_PARTS, /button\.sg-brytare\{[^}]*min-height:48px/);
});
test('the switch waits and is shut the same way everywhere', () => {
  assert.match(M.lampSwitch(true, 'data-x', 'A "lamp"', { busy: true, off: true }), /^<button type="button" class="sw" role="switch" data-x aria-checked="true" aria-label="A &quot;lamp&quot;" aria-busy="true" aria-disabled="true"><i><\/i><\/button>$/);
  assert.equal(M.levelWord({ language: 'en' }, true, 0, true), 'On', 'a lamp that is on is never said to be at 0 %'); assert.equal(M.lampLevel(home({}), 'light.none'), 'Not responding');
});
test('the scene has a heading of its own, and its level is said to be that of the scene', () => {
  const s = plain(Scene.sceneHtml(home(HALF), { x: { name: 'Cosy', on: 4, dim: ['light.a'] }, level: () => 80 })); assert.match(s, /<h2>Scene: Cosy<\/h2>/); assert.match(s, /All the lamps in the scene<\/span><span class="v">80 %</);
  assert.doesNotMatch(s, /class="ln|class="sw|role="switch"/); assert.match(s, /aria-label="Brightness of the whole scene, Cosy"/); assert.ok(s.indexOf('80 %') > s.indexOf('All the lamps'));
});
test('the button that unfolds a group keeps its 44 pixels in every list', async () => assert.match((await get('lamp-view.js')).CSS, /\.ark \.ln \.lv-u\{flex:none;width:44px;min-width:44px;min-height:44px/));   // the quick card gives a button in a list the whole width
test('no older rule of a view lays the row out in another way', () => {   // one that was left in the quick card stacked the level and the switch under the name
  for (const f of fs.readdirSync(FN).filter((x) => x.endsWith('.js') && x !== 'lamp-row.js')) assert.doesNotMatch(fs.readFileSync(new URL(f, FN), 'utf8'), /\.ln\{[^}]*flex-direction:column/, f);
});
