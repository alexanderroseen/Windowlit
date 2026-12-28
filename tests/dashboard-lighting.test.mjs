import test from 'node:test';
import assert from 'node:assert/strict';
const made = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define(n, c) { made[n] = c; } }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const L = await import(F + 'dashboard-lighting.js'), R = await import(F + 'dashboard-rooms.js');

const light = (state, a = {}) => ({ state, attributes: { supported_color_modes: ['brightness'], color_mode: 'brightness', ...a } }), plain = (state) => ({ state, attributes: { supported_color_modes: ['onoff'], color_mode: 'onoff' } });
const AREA = { k: 'kitchen', l: 'living', b: 'bath', h: 'hall', g: 'garage', d: 'deck', y: 'yard' };
function home(over = {}) {
  const S = { 'light.k1': light('on', { brightness: 102 }), 'light.k2': light('off'), 'light.l1': light('on', { brightness: 255 }), 'light.l2': light('on', { brightness: 26 }), 'light.b1': light('off'), 'light.h1': plain('on'), 'light.g1': light('unavailable'),
    'light.k_wall': light('on', { brightness: 200 }), 'light.d1': light('on', { brightness: 128 }), 'light.y1': light('off'), ...over };
  return { connected: true, language: 'en', states: Object.fromEntries(Object.entries(S).map(([e, s]) => [e, { entity_id: e, ...s }])), entities: Object.fromEntries(Object.keys(S).filter((e) => e.startsWith('light.')).map((e) => [e, { entity_id: e, area_id: AREA[e.split('.')[1][0]] }])), devices: {}, areas: Object.fromEntries(Object.values(AREA).map((a) => [a, { area_id: a, name: a[0].toUpperCase() + a.slice(1) }])) };
}
const ROOMS = [['bath', 'Bathroom', ['light.b1']], ['garage', 'Garage', ['light.g1']], ['hall', 'Hall', ['light.h1']], ['kitchen', 'Kitchen', ['light.k1', 'light.k2', 'light.k_wall']], ['living', 'Living room', ['light.l1', 'light.l2']], ['pantry', 'Pantry', []]].map(([id, nameLabel, lights]) => ({ id, nameLabel, lights, raw: '0.2,0.2 0.5,0.2 0.5,0.5', lamps: [], box: null }));
const DRAWN = ['light.k_wall', 'light.d1'];
function screen(h = home()) {
  const o = { h, calls: [], at: [], said: [], drawn: 0, lost: false, fail: null };
  h.callService = async (...a) => { o.calls.push(a); o.at.push(Date.now()); if (o.fail) throw new Error('nope'); };
  o.S = new L.LightList({ hass: () => o.h, lost: () => o.lost, say: (text, undo) => o.said.push({ text, undo }), redraw: () => { o.drawn++; o.read(); }, rooms: () => o.rooms }, () => Date.now());
  o.S.send = (c) => o.h.callService(c.domain, c.service, c.data, c.target);   // at once: the promises would not follow the clock of the test
  o.set = (e, state, a) => { o.h = { ...o.h, states: { ...o.h.states, [e]: { ...o.h.states[e], state, attributes: { ...o.h.states[e].attributes, ...a } } } }; };
  o.read = () => { o.out ||= L.outdoorLamps(o.h, ROOMS, { drawn: DRAWN }); o.S.read(o.h, ROOMS, o.out); return o.S; }; o.line = (id) => o.S.list.find((l) => l.id === id); o.level = (id) => o.S.level(o.line(id));
  o.html = (x) => { o.read(); return L.listHtml(o.h, o.S, x); }; o.read(); return o;
}
const sent = (o) => o.calls.map((c) => c[2].brightness_pct), row = (html, name) => html.split('<li').find((x) => x.includes(`<b>${name}</b>`))?.split('</li>')[0];
const clock = (c) => { c.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e9 }); return (ms) => c.mock.timers.tick(ms); };

test('the slider: at most four values a second while it is dragged, and the last one when the finger is lifted', (c) => {
  const tick = clock(c), o = screen(); o.S.hold('living', true);
  for (let i = 0; i < 100; i++) { o.S.dim('living', 100 - i * 0.6); tick(20); }   // two seconds of dragging
  assert.ok(o.calls.length >= 8 && o.calls.length <= 9, String(o.calls.length)); assert.ok(o.at.every((x, i) => !i || x - o.at[i - 1] >= 250), o.at.join());
  const n = o.calls.length; o.S.dim('living', 33); o.S.hold('living', false); o.S.dim('living', 33, true); assert.equal(o.calls.length, n + 1); assert.equal(sent(o).at(-1), 33);
  tick(1000); assert.equal(o.calls.length, n + 1, 'nothing is sent after the last value'); assert.deepEqual(o.calls.at(-1), ['light', 'turn_on', { brightness_pct: 33 }, { entity_id: ['light.l1', 'light.l2'] }]); o.S.clear(); o.S.closed();
});

test('a finger that rests, and an arrow key held down, also end on the right value', (c) => {
  const tick = clock(c), o = screen(); o.S.hold('living', true); o.S.dim('living', 80); tick(50); o.S.dim('living', 70); assert.deepEqual(sent(o), [80]); tick(250); assert.deepEqual(sent(o), [80, 70], 'without lifting the finger'); o.S.hold('living', false); o.S.clear();
  o.calls.length = o.at.length = 0; tick(1000); for (let i = 0; i < 30; i++) { o.S.dim('living', 60 - i, false); tick(33); } tick(300);
  assert.ok(o.at.every((x, i) => !i || x - o.at[i - 1] >= 250)); assert.equal(sent(o).at(-1), 31); o.S.clear(); o.S.closed();
});

test('the value does not jump back while the lamp is answering', (c) => {
  const tick = clock(c), o = screen(); assert.equal(o.level('living'), 100); o.S.hold('living', true); o.S.dim('living', 60); o.S.dim('living', 40); o.S.hold('living', false); o.S.dim('living', 40, true);
  const seen = []; const look = () => { o.read(); seen.push(o.level('living')); };
  look(); tick(200); o.set('light.l1', 'on', { brightness: 153 }); look(); tick(200); o.set('light.l2', 'on', { brightness: 153 }); look(); tick(400); o.set('light.l1', 'on', { brightness: 102 }); look(); o.set('light.l2', 'on', { brightness: 102 }); look(); tick(3000); look();
  assert.deepEqual([...new Set(seen)], [40]); assert.equal(o.S.dims.size, 0, 'the lamps have answered'); o.set('light.l1', 'on', { brightness: 230 }); o.read(); assert.equal(o.level('living'), 90, 'and then they are followed again'); o.S.closed();
});

test('back to where it began: an old answer on its way is not shown', (c) => {
  const tick = clock(c), o = screen(); o.S.dim('living', 50, true); tick(300); o.S.dim('living', 100, true); o.read(); assert.equal(o.S.dims.size, 1, 'the lamps still say 100, but they are not believed yet');
  tick(100); o.set('light.l1', 'on', { brightness: 128 }); o.set('light.l2', 'on', { brightness: 128 }); o.read(); assert.equal(o.level('living'), 100); tick(200); o.set('light.l1', 'on', { brightness: 255 }); o.read(); assert.equal(o.level('living'), 100); tick(2000); assert.equal(o.S.dims.size, 0); assert.equal(o.said.length, 0); o.S.closed();
});

test('a lamp that never answers: the truth comes back, with a word about it', async (c) => {
  const tick = clock(c), o = screen(); o.S.dim('living', 20, true); tick(7000); o.read(); assert.equal(o.level('living'), 20); assert.equal(o.said.length, 0); tick(1500); assert.equal(o.level('living'), 100); assert.equal(o.said.at(-1).text, 'The lights in Living room did not answer');
  o.fail = true; o.S.dim('living', 30, true); for (let i = 0; i < 5; i++) await Promise.resolve(); assert.equal(o.S.dims.size, 0); assert.match(o.said.at(-1).text, /Could not change Living room: nope/); o.S.closed();
});

test('lamps that can only be on or off: a switch and no slider', () => {
  const o = screen(), hall = row(o.html(), 'Hall'); assert.ok(hall.includes('role="switch"') && !hall.includes('type="range"') && hall.includes('<span class="v">On</span>'), hall);
  o.S.dim('hall', 50, true); assert.equal(o.calls.length, 0); const kitchen = row(o.html(), 'Kitchen'); assert.ok(kitchen.includes('type="range"') && kitchen.includes('value="40"') && kitchen.includes('aria-label="Brightness, Kitchen"') && kitchen.includes('40 %'), kitchen);
  o.set('light.k1', 'off'); const mixed = home({ 'light.h2': light('on', { brightness: 51 }) }), l = L.rows(mixed, ROOMS.map((r) => (r.id === 'hall' ? { ...r, lights: ['light.h1', 'light.h2'] } : r)), new Set()).find((x) => x.id === 'hall'); assert.deepEqual([l.dim, l.level], [['light.h2'], 20], 'in a mixed room the slider is about the lamps that can be dimmed'); o.S.closed();
});

test('the slider only moves lamps that are lit', () => { const o = screen(); o.S.dim('kitchen', 70, true); assert.deepEqual(o.calls[0][3].entity_id, ['light.k1']); o.S.clear(); o.S.closed(); });

test('"Turn everything off" is for indoors: no lamp outside is touched, not even one on the wall of a room', () => {
  const o = screen(); o.S.allOff(); assert.equal(o.calls.length, 1); assert.deepEqual([...o.calls[0][3].entity_id].sort(), ['light.h1', 'light.k1', 'light.l1', 'light.l2']); assert.equal(o.calls[0][1], 'turn_off');
  assert.ok(o.S.list.some((l) => l.outside), 'the list is whole afterwards'); assert.ok(o.line('kitchen').usable.every((e) => e !== 'light.k_wall')); o.S.toggle('kitchen'); assert.ok(!o.calls[1][3].entity_id.includes('light.k_wall')); o.S.clear(); o.S.closed();
});

test('a value on its way does not light a room that has been turned off', (c) => {
  const tick = clock(c), o = screen(); for (const off of [() => o.S.allOff(), () => o.S.toggle('living'), () => o.S.scene({ entity: 'scene.x', name: 'X' })]) {
    o.h.states['scene.x'] = { entity_id: 'scene.x', state: 'unknown', attributes: {} }; tick(1000); o.S.dim('living', 60); o.S.dim('living', 50); off(); const n = o.calls.length; tick(2000); assert.equal(o.calls.filter((x) => x[2].brightness_pct === 50).length, 0); assert.equal(o.calls.length, n); o.S.clear(); }
  o.S.closed();
});

test('Undo gives the same light back, and is shared with the Rooms view', async () => {
  const o = screen(), rooms = new R.RoomList({ hass: () => o.h, lost: () => false, say: (text, undo) => o.said.push({ text, undo }), redraw() {} }); o.S.allOff(); const u = o.S.undo; assert.equal(o.said[0].text, '4 lights turned off.'); assert.equal(o.said[0].undo.label, 'Undo');
  o.rooms = rooms; o.S.store(); assert.equal(rooms.undo, u, 'the Rooms view takes it over'); rooms.tell('Something else'); assert.ok(o.said.at(-1).undo); o.S.tell('More'); assert.ok(o.said.at(-1).undo);
  o.calls.length = 0; await o.said[0].undo.run(); assert.deepEqual(o.calls.flatMap((x) => x[3].entity_id).sort(), ['light.h1', 'light.k1', 'light.l1', 'light.l2']); assert.equal(o.calls.find((x) => x[3].entity_id.includes('light.k1'))[2].brightness, 102); assert.equal(rooms.undo, null); assert.equal(o.S.undo, null); o.S.closed();
});

test('the order: lit rooms, the ones that are off folded away, those that do not answer, and outside last', () => {
  const o = screen(), shut = o.html(), open = o.html({ open: true }), at = (html, l) => l.map((x) => html.indexOf(x));
  assert.ok(!shut.includes('Bathroom') && shut.includes('aria-expanded="false"') && shut.includes('1 room<')); const p = at(open, ['Living room', '<b>Off</b>', 'Bathroom', 'Not responding', '<b>Garage', 'Outdoor lighting', '<b>Deck']); assert.ok(p.every((x, i) => x >= 0 && (!i || x > p[i - 1])), p.join());
  assert.ok(!open.includes('Pantry'), 'a room without lamps has nothing to do here'); assert.match(L.headHtml(o.h, o.S), /4 lights on indoors, 2 outside/); assert.ok(!row(open, 'Garage').includes('role="switch"')); o.S.closed();
});

test('a room just turned off stays where it is, and keeps its height', () => {
  const o = screen(); o.S.touch(); for (const e of ['light.l1', 'light.l2']) o.set(e, 'off', { brightness: null }); const r = row(o.html(), 'Living room'); assert.ok(r.includes('type="range"') && r.includes(' disabled') && r.includes('aria-checked="false"'), r); o.S.opened(); assert.equal(row(o.html(), 'Living room'), undefined); o.S.closed();
});

test('what is outside: the setting, or the picture of the plot and the areas that are called so', () => {
  const h = home(); h.areas.yard.name = 'Garden'; assert.deepEqual([...L.outdoorLamps(h, ROOMS, { drawn: DRAWN })].sort(), ['light.d1', 'light.k_wall', 'light.y1']); assert.deepEqual([...L.outdoorLamps(h, ROOMS, {})], ['light.y1']);
  assert.deepEqual([...L.outdoorLamps(h, ROOMS, { drawn: DRAWN, chosen: ['deck', 'light.k_wall'] })].sort(), ['light.d1', 'light.k_wall'], 'a setting is not added to');
  h.states['light.all_out'] = { entity_id: 'light.all_out', state: 'on', attributes: { entity_id: ['light.d1', 'light.y1'] } }; assert.deepEqual([...L.outdoorLamps(h, ROOMS, { drawn: ['light.all_out'] })].sort(), ['light.d1', 'light.y1'], 'a group is its lamps');
});

const SCENES = { 'scene.normal': { state: '2026-12-20T10:00:00+00:00', attributes: { friendly_name: 'Normal', entity_id: ['light.k1', 'light.l1'] } }, 'scene.cosy': { state: '2026-12-22T10:00:00+00:00', attributes: { friendly_name: 'Cosy', entity_id: ['light.l1'] } }, 'scene.clean': { state: 'unknown', attributes: { friendly_name: 'Cleaning', entity_id: ['light.l1', 'switch.x'] } }, 'scene.heat': { state: '2026-12-23T10:00:00+00:00', attributes: { friendly_name: 'Heat', entity_id: ['light.l1', 'climate.a'] } }, 'scene.gone': { state: 'unavailable', attributes: { entity_id: ['light.l1'] } } };
test('the scenes: only light, the setting first, else the two that are used the most', async () => {
  const h = home(SCENES), all = L.lightScenes(h); assert.deepEqual(all.rest.map((x) => x.name), ['Cleaning', 'Cosy', 'Normal']); assert.deepEqual(L.firstScenes(h, all).map((x) => x.name), ['Cosy', 'Normal'], 'without history: the last ones run');
  const now = Date.parse('2026-12-23T12:00:00Z'), run = (n) => Array.from({ length: n }, (_, i) => ({ s: new Date(now - (i + 1) * 36e5).toISOString() })); let asked; h.callWS = async (m) => { asked = m; return { 'scene.normal': [...run(5), run(1)[0]], 'scene.clean': run(3), 'scene.cosy': [{ s: '2026-01-01T00:00:00Z' }, { s: 'unavailable' }, ...run(1)] }; };
  const use = await L.sceneUse(h, all.rest.map((x) => x.entity), now); assert.equal(asked.type, 'history/history_during_period'); assert.deepEqual([...use].sort(), [['scene.clean', 3], ['scene.cosy', 1], ['scene.normal', 5]]); assert.deepEqual(L.firstScenes(h, all, use).map((x) => x.name), ['Normal', 'Cleaning']);
  const own = L.lightScenes(h, ['scene.cosy', { entity: 'scene.heat', name: 'Warm' }, 'scene.none']); assert.deepEqual(L.firstScenes(h, own, use).map((x) => x.name), ['Cosy', 'Warm']); assert.deepEqual(own.rest.map((x) => x.name), ['Cleaning', 'Normal']);
});

test('one press runs the scene, and nothing is sent without contact', async () => {
  const o = screen(home(SCENES)); await o.S.scene({ entity: 'scene.cosy', name: 'Cosy' }); assert.deepEqual(o.calls[0], ['scene', 'turn_on', {}, { entity_id: 'scene.cosy' }]); assert.equal(o.said.at(-1).text, 'Cosy started.');
  o.lost = true; o.calls.length = 0; o.S.scene({ entity: 'scene.cosy', name: 'Cosy' }); o.S.dim('living', 40, true); o.S.allOff(); o.S.toggle('living'); assert.equal(o.calls.length, 0); assert.equal(o.S.dims.size, 0); assert.equal(o.said.at(-1).text, 'No connection to Home Assistant');
  const html = L.listHtml(o.h, o.S, { lost: 1 }); assert.ok(!/<input(?![^>]* disabled)/.test(html)); assert.ok(!/class="sw"(?![^>]*aria-disabled)/.test(html)); o.S.closed();
});

test('the buttons: the explanation belongs to "Turn everything off", and it waits until it is known what is outside', () => {
  const h = home(SCENES), first = [{ entity: 'scene.cosy', name: 'Cosy' }], a = L.scenesHtml(h, { first, more: true, off: true, note: 'x' }); assert.match(a, /data-all aria-describedby="lights-note">Turn everything off/); assert.match(a, /data-scene="scene.cosy">Cosy/); assert.match(a, /aria-haspopup="dialog">More scenes/);
  const b = L.scenesHtml(h, { first: null, more: false, off: false }); assert.match(b, /data-all aria-disabled="true"/); assert.ok(!b.includes('data-scene') && !b.includes('More scenes'));
});

test('a home with 40 rooms, 60 lamps outside and 3000 entities is read fast enough for a tablet', () => {
  const over = {}, rooms = [], out = []; for (let i = 0; i < 40; i++) { const l = Array.from({ length: 6 }, (_, j) => `light.r${i}_${j}`); l.forEach((e, j) => { over[e] = light(j % 2 ? 'on' : 'off', { brightness: 90 }); }); rooms.push({ id: 'r' + i, nameLabel: 'Room ' + i, lights: l, raw: '' }); }
  for (let i = 0; i < 60; i++) { over['light.d_' + i] = light('on', { brightness: 90 }); out.push('light.d_' + i); } for (let i = 0; i < 2700; i++) over['sensor.s' + i] = { state: '1', attributes: {}, last_changed: '2026-12-20T10:00:00Z' };
  const h = home(over), outside = new Set(out), split = new L.Split(), ms = []; for (let i = 0; i < 15; i++) { const t0 = performance.now(); L.rows(h, rooms, outside, split); ms.push(performance.now() - t0); } ms.sort((a, b) => a - b); assert.ok(ms[7] < 60, `${ms[7]} ms`); console.log(`    40 rooms: ${ms[7].toFixed(1)} ms`);
});

test('a row says its level once, and the name of a scene is not split in the middle of a word', () => {
  const o = screen(home()); const rows = L.listHtml(o.h, o.S).split('<li').slice(1).map((x) => x.replace(/^[^>]*>|<[^>]*>/g, '')); assert.ok(rows.some((x) => x.includes('%'))); assert.ok(rows.every((x) => (x.match(/%/g) || []).length < 2)); o.S.closed();
  assert.ok(!/anywhere/.test(L.CSS.slice(L.CSS.indexOf('.lights .scenes')))); assert.match(L.scenesHtml(home({ 'scene.x': { state: 'unknown', attributes: {} } }), { first: [{ entity: 'scene.x', name: 'Loungebelysning' }] }), /<span class="wd">Loun\u00adge\u00adbe\u00adlys\u00adning<\/span>/);
});
