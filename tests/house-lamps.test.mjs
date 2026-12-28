/* Which lamps are outside, and that everybody who counts the lamps of the home says the same: Whole house, the number beside Control, the screensaver, Good night and Home on the dashboard.
   Every example home is built as the card builds it, with the furniture and the entities of the demo. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { drawn, lampHome } from './lamp-home.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), at = (f) => import(new URL(f, W));
const { demoSource } = await at('datasource/demo.js'), { Common } = await at('fn/favorites.js'), bar = await at('fn/mode-bar.js'), idle = (await at('fn/idle-info.js')).default, goodnight = (await at('fn/goodnight.js')).default;
const walk = (await at('fn/walk.js')).default, atHome = (await at('fn/home.js')).default, { outdoorLamps } = await at('fn/dashboard-lamps.js'), { looseLamps } = await at('fn/quick-outside.js'), { roomAt } = await at('fn/room-at.js'), { asNew } = await at('fn/old-words.js');
const HOMES = fs.readdirSync(new URL('demo_homes/', W)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
const node = () => ({ style: {}, dataset: {}, hidden: false, innerHTML: '', textContent: '', lastChild: {}, setAttribute() {}, append() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], classList: { toggle() {}, add() {}, remove() {} } });

/** What each of them says about the lamps of the home k. */
const whole = (k) => Object.assign(Object.create(Common.prototype), { k });
const beside = (k) => { const mark = { ...node(), querySelector: () => node(), lastChild: {} }; Object.assign(Object.create(bar.ModeBar?.prototype || Object.values(bar).find((x) => x.prototype?.arrange).prototype), { k, lr: { querySelector: () => mark }, profile() {}, arrange() {} }).update(); return mark.hidden ? 0 : mark.lastChild.textContent; };
const deep = () => new Proxy(function () {}, { get: (o, n) => (n === Symbol.toPrimitive ? () => '' : n === Symbol.iterator ? [][Symbol.iterator] : n in o && n !== 'length' && n !== 'name' ? o[n] : (o[n] = deep())), set: (o, n, v) => ((o[n] = v), true), apply: () => deep() });   // the screen that the saver draws on: nothing on it is looked at here
const saver = (k) => { const o = Object.assign(Object.create(idle), { k: Object.assign(Object.create(k), { _config: {} }), el: deep(), rowDone: 1 }); o.rad(true); return o.room; };
async function night(k, { kid = false } = {}) {
  const said = [], kk = Object.assign(Object.create(k), { _config: {}, _fn: { profile: () => (kid ? 'barn' : 'alla'), kidGroups: () => [] }, _control: null });
  await Object.assign(Object.create(goodnight), { k: kk, run: 0, running: false, rad: node(), sign: {}, draw(x) { if (x) said.push(x); } }).startUp(); return said.at(-1);
}
/** What Home on the dashboard calls outside, from the picture of the plot that is drawn from the same home. */
function onDashboard(k) {
  const rooms = k._data.roomGroups.map((g) => ({ id: g.id, nameLabel: g.nameLabel, lights: g.light })), known = [...rooms.flatMap((r) => r.lights), ...k._data.outdoorLamps.flatMap((u) => u.ent)];
  const centres = Object.fromEntries(k._lampFm.map(([e, l]) => [e, l.c0.toArray()])), loose = looseLamps(k._lamps.map((l) => l.ent), known, centres, k._data.room.map((r) => r.box));
  return outdoorLamps(k._hass, rooms, { drawn: [...k._data.outdoorLamps.flatMap((u) => u.ent), ...loose.outside.flatMap((u) => u.ent)] });
}
const light = (k, ...on) => { for (const [e, s] of Object.entries(k._hass.states)) if (/^(light|switch)\./.test(e)) s.state = on.includes(e) ? 'on' : 'off'; };
const sorted = (l) => [...l].sort();

/** An example home with everything that is in it, as the card has it when the demo has started. */
async function example(name) {
  const plan = await asNew(JSON.parse(fs.readFileSync(new URL(`demo_homes/${name}.json`, W), 'utf8'))), h = (await demoSource({ plan, planName: name, language: 'en', permanent: false })).hass;
  const items = (await h.callWS({ type: 'frontend/get_system_data', key: 'sg_foremal' })).value || {}, d = await drawn(plan);
  const k = await lampHome(d, { items, entities: h.entities, states: Object.fromEntries(Object.entries(h.states).map(([e, s]) => [e, s.state])) }); Object.assign(k._hass, { areas: h.areas, devices: h.devices });
  await k._newerLamps(); return { k, plan, h, items };
}
const homes = {}; for (const n of HOMES) homes[n] = await example(n);

test('there are five example homes, and those with a plot have lamps outside', () => {
  assert.deepEqual(sorted(HOMES), ['flat-2-rooms', 'flat-two-levels', 'show-home', 'studio-stairs', 'villa-1-storey']);
  for (const n of HOMES) assert.equal((homes[n].plan.furniture || []).some((f) => /^light\.demo_outdoor/.test(f.entity || '')), !!homes[n].plan.plot, n);
});
for (const name of HOMES) {
  const { k, plan, items } = homes[name], put = [...new Set(Object.values(items).map((f) => f.entity || f.ent).filter((e) => /^light\./.test(e || '')))];
  const out = [...new Set(Object.values(items).filter((f) => /^light\./.test(f.entity || f.ent || '') && !roomAt(k._data.room, f.x, f.z, { y: f.y || 0 })).map((f) => f.entity || f.ent).concat(k._data.outdoorLamps.flatMap((u) => u.ent)))];   // a string of lights is a line on the plot
  test(`${name}: Turn off the whole house reaches every lamp in the drawing, each once, and nothing that is no lamp`, () => {
    const all = whole(k).lamps(); assert.deepEqual(put.filter((e) => !all.includes(e)), []); assert.equal(new Set(all).size, all.length); assert.deepEqual(all.filter((e) => !/^light\./.test(e)), []);
    assert.deepEqual(sorted(whole(k).outdoor()), sorted(out)); if (plan.plot) assert.ok(out.length > 3);
  });
  test(`${name}: Home on the dashboard has the same lamps outside`, () => assert.deepEqual(sorted(whole(k).outdoor()), sorted(onDashboard(k))));
  test(`${name}: only the lamps outside are lit, and nobody says that everything is off`, async () => {
    light(k, ...out); assert.equal(Number(beside(k)), out.length);
    const inside = k._data.roomGroups.some((g) => g.light.length), said = await night(k);
    if (inside) assert.equal(saver(k), out.length ? `Off indoors, ${out.length} outside` : 'All lights are off');
    if (out.length) assert.equal(said, `Off indoors. Outdoor lighting: ${out.length} of ${out.length} lit.`); else assert.equal(said, 'Everything is already off. Sleep well!');
    light(k); assert.equal(Number(beside(k)), 0); if (inside) assert.equal(saver(k), 'All lights are off'); assert.equal(await night(k), 'Everything is already off. Sleep well!');
  });
  test(`${name}: outside on a walk the temperature is said`, () => {
    k._hass.states[Object.keys(k._hass.states).find((e) => e.startsWith('weather.')) || 'weather.home'] = { state: 'cloudy', attributes: { temperature: 7, temperature_unit: '°C' } };
    const o = Object.assign(Object.create(walk), { k: Object.assign(Object.create(k), { _config: {} }), p: { x: 900, z: 900 } }); assert.match(o.roomText(null), /7 °C outside/);
  });
}

/* A house of two storeys with a balcony on the upper one, over the porch. plot: false = no plot is drawn. */
const wall = (id, a, b, storey) => ({ id, a, b, t: 0.2, storey }), ring = (s, o) => { const P = [[0, 0], [6, 0], [6, 5], [0, 5]]; return P.map((p, i) => wall(`${s}${i}`, p, P[(i + 1) % 4], o)); };
const HOUSE = (plot = true) => ({ v: 1, nameLabel: 'Two', use: 'house', north: 0, ceilHeight: 2.5, storeys: 2, wallList: [...ring('a', 0), ...ring('b', 1)], openings: [], devices: [],
  room: [{ id: 'hall', nameLabel: 'Hall', p: [[0, 0], [6, 0], [6, 5], [0, 5]], storey: 0 }, { id: 'loft', nameLabel: 'Loft', p: [[0, 0], [6, 0], [6, 5], [0, 5]], storey: 1 }, { id: 'balcony', nameLabel: 'Balcony', p: [[1, 5], [5, 5], [5, 7], [1, 7]], storey: 1, type: 'balcony' }],
  ...(plot ? { plot: { p: [[-8, -8], [14, -8], [14, 14], [-8, 14]] } } : {}) });
const thing = (type, ent, x, z, y, more = {}) => ({ type, nameLabel: type, x, z, y, aimDir: 0, m: TYPE[type].m, f: TYPE[type].f, ent, ...more }), { TYPES: TYPE } = await at('fn/kit.js');
/** list: [type, entity, x, z, y] in the metres of the drawing. */
async function built(list, { plot = true, groups = {}, entities = {}, light: own = {} } = {}) {
  const d = await drawn(HOUSE(plot)), b = d.room.find((r) => r.id === 'hall').box, items = Object.fromEntries(list.map(([type, ent, x, z, y = 0, more], i) => [`fm_lamp${String(i).padStart(3, '0')}`, thing(type, ent, x + b[0], z + b[1], y, more)]));
  for (const [id, l] of Object.entries(own)) d.roomGroups.find((g) => g.room.includes(id)).light = l;
  const all = [...new Set([...list.map((x) => x[1]), ...Object.keys(groups), ...Object.values(groups).flat()])], k = await lampHome(d, { items, entities: Object.fromEntries(all.map((e) => [e, { entity_id: e, ...entities[e] }])), states: Object.fromEntries(all.map((e) => [e, 'on'])) });
  for (const [g, l] of Object.entries(groups)) k._hass.states[g].attributes.entity_id = l;
  await k._newerLamps(); return k;
}
const DECK = 2.8;
test('two storeys: a lamp on the balcony belongs to the balcony, the one on the porch below is outside', async () => {
  const k = await built([['postLantern', 'light.porch', 3, 6], ['postLantern', 'light.balcony', 3, 6, DECK], ['floorLamp', 'light.hall', 2, 2], ['floorLamp', 'light.loft', 2, 2, DECK]]), g = (id) => k._data.roomGroups.find((x) => x.room.includes(id)).light;
  assert.deepEqual([g('hall'), g('loft'), g('balcony')], [['light.hall'], ['light.loft'], ['light.balcony']]); assert.deepEqual(whole(k).outdoor(), ['light.porch']); assert.equal(whole(k).lamps().length, 4); assert.deepEqual([...onDashboard(k)].filter((e) => e !== 'light.porch'), []);
  light(k, 'light.balcony'); assert.equal(saver(k), 'Lights on in 1 of 3 rooms'); light(k, 'light.balcony', 'light.porch'); assert.equal(saver(k), 'Lights on in 1 of 3 rooms, 1 outside'); assert.equal(Number(beside(k)), 2);
});
test('a lamp on the wall outside that Home Assistant has in the hall is a lamp of the hall, and is not counted outside as well', async () => {
  const k = await built([['postLantern', 'light.door', 9, 9], ['floorLamp', 'light.hall', 2, 2]], { entities: { 'light.door': { area_id: 'the_hall' } } }); k._data.regions = { ...k._data.regions, the_hall: 'hall' }; await k._newerLamps();
  assert.deepEqual(sorted(k._data.roomGroups.find((g) => g.room.includes('hall')).light), ['light.door', 'light.hall']); assert.deepEqual(whole(k).outdoor(), []); assert.equal(whole(k).lamps().length, 2); assert.deepEqual([...onDashboard(k)], []);
});
test('a home without a plot has its lamps outside too', async () => {
  const k = await built([['postLantern', 'light.path', 9, 9], ['floorLamp', 'light.hall', 2, 2]], { plot: false }); assert.deepEqual(whole(k).outdoor(), ['light.path']); assert.deepEqual(sorted(whole(k).lamps()), ['light.hall', 'light.path']); assert.deepEqual([...onDashboard(k)], ['light.path']);
});
test('a group and the lamps in it are counted once, inside and outside', async () => {
  const k = await built([['postLantern', 'light.garden', 9, 9], ['postLantern', 'light.path_1', 9, 10], ['floorLamp', 'light.hall_1', 2, 2]], { groups: { 'light.garden': ['light.path_1', 'light.path_2'], 'light.hall': ['light.hall_1', 'light.hall_2'] }, light: { hall: ['light.hall', 'light.hall_1'] } });
  assert.deepEqual(sorted(whole(k).outdoor()), ['light.path_1', 'light.path_2']); assert.deepEqual(sorted(whole(k).lamps()), ['light.hall_1', 'light.hall_2', 'light.path_1', 'light.path_2']); assert.deepEqual(sorted(onDashboard(k)), ['light.path_1', 'light.path_2']); assert.equal(Number(beside(k)), 4);
});
test('a grill, an outlet and a charger are no lamps, a lamp on a wall switch is', async () => {
  const k = await built([['grill', 'switch.grill', 9, 9], ['evCharger', 'binary_sensor.charger', 9, 10], ['smartPlug', 'switch.outlet', 9, 11], ['postLantern', 'switch.post', 9, 12]]); assert.deepEqual(whole(k).outdoor(), ['switch.post']); assert.deepEqual(whole(k).lamps(), ['switch.post']); assert.equal(Number(beside(k)), 1);
});
test('a lamp hidden in Home Assistant is counted when it is drawn, one hidden in the drawing is not drawn and not counted, one that does not exist is left out', async () => {
  const k = await built([['postLantern', 'light.quiet', 9, 9], ['postLantern', 'light.gone', 9, 10], ['postLantern', 'light.away', 9, 11, 0, { hidden: true }]], { entities: { 'light.quiet': { hidden: true }, 'light.away': { hidden: true } } }); delete k._hass.states['light.gone'];
  assert.deepEqual(whole(k).outdoor(), ['light.quiet']); assert.deepEqual([...onDashboard(k)], ['light.quiet']);
});
test('Good night leaves the lamps outside on and says so; a child is told nothing about them', async () => {
  const k = await built([['postLantern', 'light.path', 9, 9], ['floorLamp', 'light.hall', 2, 2]]); light(k, 'light.path'); assert.match(await night(k), /Outdoor lighting: 1 of 1 lit\.$/); assert.doesNotMatch(await night(k, { kid: true }), /Outdoor|outside/);
});

/* ---- the car on the row of who is home ---- */
const row = (cars, states, { house = {}, limited = false, admin = false, user } = {}) => {
  const st = Object.fromEntries(Object.entries({ 'person.eva': 'home', ...states }).map(([e, state]) => [e, { entity_id: e, state, attributes: { friendly_name: e.split('.')[1], ...(e === 'person.eva' ? { user_id: 'eva' } : {}) } }])), h = { states: st, entities: {}, user: { id: user || 'eva' } };
  const k = { _config: {}, _hass: h, _hassLive: h, _scen: {}, dataset: { design: '1' }, shadowRoot: null, isAdmin: () => admin, _ovRow: node, _entRoom: () => null, _roomGroup: {}, _floorAssign() {}, _now: () => Date.now(), _fn: { limited: () => limited }, _fmStorage: Object.fromEntries(cars.map((c, i) => [`fm_car${i}`, { type: 'car', x: 0, z: 0, y: 0, ...c }])), _meshPerName: Object.fromEntries(cars.map((c, i) => [`fm_car${i}`, [{}]])), _data: { entityList: house, roomGroups: [], room: [], openings: [], planItems: {} } };
  const o = Object.assign(Object.create(atHome), { k, rad: node(), left() {}, glow() {} }); o.update(h); return o.html.replace(/<[^>]*>/g, '');
};
const T = 'device_tracker.a', T2 = 'device_tracker.b';
test('a car that is put out and has a tracker is said to be home or away', () => {
  assert.match(row([{ ent: T }], { [T]: 'home' }), /The car: home/); assert.match(row([{ ent: T }], { [T]: 'not_home' }), /The car: away$/); assert.doesNotMatch(row([{ ent: T }], { [T]: 'unavailable' }), /car/); assert.doesNotMatch(row([{}], {}), /car/);
  assert.match(row([{ ent: T }], { [T]: 'Work' }, { admin: true }), /away \(Work\)/); assert.doesNotMatch(row([{ ent: T }], { [T]: 'Work' }), /Work/);
});
test('several cars are said by name, each once, and two with the same name by their trackers', () => {
  assert.match(row([{ ent: T, nameLabel: 'Volvo' }, { ent: T2, nameLabel: 'Fiat' }], { [T]: 'home', [T2]: 'not_home' }), /Volvo: home · Fiat: away/); assert.match(row([{ ent: T, nameLabel: 'Car' }, { ent: T2, nameLabel: 'Car' }], { [T]: 'home', [T2]: 'home' }), /a: home · b: home/);
  const both = row([{ ent: T, nameLabel: 'Volvo' }, { ent: T2, nameLabel: 'Fiat' }], { [T]: 'home', [T2]: 'home' }, { house: { car_place: T } }); assert.match(both, /The car: home · Fiat: home/); assert.doesNotMatch(both, /Volvo/);
});
test('a boat, a caravan and a bicycle with a tracker are said by their names, also when there is only one', () => {
  for (const [type, nameLabel] of [['boatOnTrailer', 'Buster'], ['caravan', 'Kabe'], ['electricBicycle', 'Bike'], ['motorhome', 'Camper']]) { const said = row([{ type, nameLabel, ent: T }], { [T]: 'not_home' }); assert.match(said, new RegExp(`${nameLabel}: away`)); assert.doesNotMatch(said, /The car/); }
  assert.match(row([{ nameLabel: 'Volvo', ent: T }, { type: 'boatOnTrailer', nameLabel: 'Buster', ent: T2 }], { [T]: 'home', [T2]: 'not_home' }), /Volvo: home · Buster: away/); assert.doesNotMatch(row([{ type: 'boatOnTrailer', nameLabel: 'Buster', ent: T }], { [T]: 'home', 'input_boolean.guest_mode': 'on' }, { user: 'tablet' }), /Buster/);
});
test('a guest, a babysitter and a child see no more than before', () => {
  const cars = [{ ent: T, nameLabel: 'Volvo' }]; assert.doesNotMatch(row(cars, { [T]: 'home' }, { limited: true }), /car|Volvo/); for (const mode of ['input_boolean.guest_mode', 'input_boolean.babysitter']) assert.doesNotMatch(row(cars, { [T]: 'home', [mode]: 'on' }, { user: 'tablet' }), /The car|Volvo/, mode);
});
test('every word that is said is in the Swedish file', () => {
  const file = new URL('../../lang/sv.json', import.meta.url); if (!fs.existsSync(file)) return; const sv = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const s of ['Off indoors', '{n} outside', 'Outdoor lighting', '{n} of {m} lit', 'The car: home', 'The car: away', 'home', 'away', '{g} °C outside']) assert.ok(sv[s], s);
});

/* The panel under Control says what is lit in words, beside the number. */
const { ControlPanel } = await at('fn/ui/styrpanel.js');
const panel = (k, ok = null) => { const p = Object.assign(new ControlPanel(k), { follow() {}, wake() {} }); if (ok) k._fn = { activeOnes: new Map([['everythingOk', ok]]) }; const L = p.modeKey(); return { ...L, page: p.html(L).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ') }; };
for (const name of HOMES) test(`${name}: the panel under Control counts the same lamps as the number beside it`, () => {
  const { k } = homes[name], all = whole(k).lamps(), out = whole(k).outdoor(), before = k._fn; light(k, ...all);
  try {
    const L = panel(k); assert.equal(L.lit + L.out, Number(beside(k))); assert.equal(L.out, out.length); assert.equal(/\d+ outdoors/.test(L.page), !!out.length);
    light(k, ...out); const o = panel(k); assert.equal(o.lit, 0);
    if (out.length) { assert.match(o.page, new RegExp(`Off indoors · ${out.length} outdoors`)); assert.doesNotMatch(o.page, /All off|no lights on/); }
    light(k); assert.doesNotMatch(panel(k).page, /outdoors|Off indoors/);
  } finally { k._fn = before; light(k); }
});
test('when no sensor answers the panel says that the state is unknown, not that all is calm', () => {
  const { k } = homes['villa-1-storey'], before = k._fn; light(k);
  try { assert.match(panel(k, { poster: [], give: { tot: 3, responding: 0, read: 0, opened: 0, latest: 0 } }).page, /The state is unknown/);
    const calm = panel(k, { poster: [], give: { tot: 3, responding: 3, read: 1, opened: 2, latest: 0 } });
    assert.equal(calm.B.sentence, 'Everything is locked and closed.');
    assert.match(calm.page, /On now.*All off/); } finally { k._fn = before; }
});
