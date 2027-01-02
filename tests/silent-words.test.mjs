/* How many locks and doors a sentence rests on is said only when the sentence is about them, and what does not answer is always said, and what it is: in Home, Control, Check and the quick card. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { speakSwedish } from './speak-swedish.mjs';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://ha.example:8123/'); globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), get = (f) => import(new URL('fn/' + f, W));
const { default: ok, STANDARD } = await get('all-ok.js'), { homeStatus } = await get('home-status.js'), D = await get('dashboard-state.js'), { story } = await get('summary.js');

const st = (state, device_class, name, unit) => ({ state, attributes: { ...(device_class ? { device_class } : {}), friendly_name: name, ...(unit ? { unit_of_measurement: unit } : {}) }, last_changed: new Date(Date.now() - 36e5).toISOString() });
const HOUSE = { 'lock.front': st('locked', '', 'Front lock'), 'lock.back': st('locked', '', 'Back lock'), 'binary_sensor.patio': st('off', 'door', 'Patio door'), 'binary_sensor.win': st('off', 'window', 'Kitchen window'), 'binary_sensor.smoke': st('off', 'smoke', 'Smoke hall') };
const LOW = { 'sensor.dimmer': st('1', 'battery', 'Dimmer bathroom', '%') };
/** What each view says under its headline. */
function said(more, base = {}) {
  const S = { ...HOUSE, ...more }; for (const e in S) S[e].entity_id = e;
  const h = { language: 'en', states: S, entities: {}, devices: {}, connected: true, user: { id: 'u' }, config: { state: 'RUNNING', latitude: 58, unit_system: { temperature: '°C' } }, ...base, ...(base.states ? { states: S } : {}) };
  const el = { innerHTML: '', querySelector: () => null, contains: () => false };
  const k = { isAdmin: () => false, getAttribute: () => null, _config: {}, _data: { entityList: { garageDoor: {} }, roomGroups: [], room: [], surroundings: {} }, _entRoom: () => null, _roomGroup: {}, _hass: h, _scen: {}, _doorType: {}, shadowRoot: { activeElement: null, querySelector: () => null }, _readOut: async () => null };
  const o = Object.assign(Object.create(ok), { k, h, g: { ...STANDARD, hiddenOnesTo: {} }, indoor: el, statusEl: {}, rad: { classList: { toggle() {} }, querySelector: () => null, querySelectorAll: () => [] } }); o.update(h, true);
  const s = story({ poster: o.poster, give: o.give, h });
  return { control: s.under, headline: s.sentence.replace(/<[^>]+>/g, ''), check: el.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), quick: homeStatus(h, {})[1].under, home: homeSays(D.homeNow(h, {}, { indoor: new Set() })) };
}
/** Home has a row for each thing that needs somebody, with its name. */
const homeSays = (H) => [H.title, H.under, ...H.urgent.map((u) => u.name)].join(' · ');
const ABOUT = /lock|door|sensors|lås|dörr/i;

test('a battery is not according to the locks and the doors', () => {
  const r = said(LOW); assert.match(r.headline, /battery needs/i); assert.match(r.control, /Dimmer bathroom/); assert.doesNotMatch(r.control, ABOUT); assert.doesNotMatch(r.control, /\b(4|12)\b/);
});
test('that everything is locked and closed says what it rests on, in the same words in Control and Home', () => {
  const r = said({}); assert.match(r.headline, /Everything is locked and closed/); assert.match(r.control, /All 4 locks and doors answer$/i); assert.match(r.home, /All 4 locks and doors answer\.?$/); assert.doesNotMatch(r.control + r.home, /ccording to/);
});
test('an open door says how many answer', () => { const r = said({ 'binary_sensor.patio': st('on', 'door', 'Patio door') }); assert.match(r.headline, /Patio door/); assert.match(r.control, /All 4 locks and doors answer/i); });
test('one that does not answer is called by its name, in every view, and beside a battery too', () => {
  for (const more of [{}, LOW]) { const r = said({ ...more, 'lock.back': st('unavailable', '', 'Back lock') }); for (const v of ['control', 'check', 'quick', 'home']) assert.match(r[v], v === 'home' ? /is not responding.*Back lock/ : /Back lock is not responding/i, v); }
});
test('several are told as what they are, in every view', () => {
  const r = said({ 'lock.back': st('unavailable', '', 'Back lock'), 'lock.front': st('unknown', '', 'Front lock'), 'binary_sensor.win': st('unavailable', 'window', 'Kitchen window') });
  for (const v of ['control', 'check', 'quick']) assert.match(r[v], /not responding: 2 locks, 1 door or window/i, v);
  assert.match(r.home, /2 locks are not responding/); for (const n of ['Front lock', 'Back lock', 'Kitchen window']) assert.match(r.home, new RegExp(n), 'Home has a row for each');
});
test('a silent smoke alarm is an alarm, not a sensor', () => { const r = said({ 'binary_sensor.smoke': st('unavailable', 'smoke', 'Smoke hall'), 'lock.back': st('unavailable', '', 'Back lock') }); assert.match(r.control, /not responding: 1 lock, 1 alarm/i); });
test('one of something is said as one', async () => {
  const { kinds, allAnswer } = await get('silent-words.js'), h = { language: 'en', states: { 'sensor.a': st('unavailable', 'temperature', 'A'), 'cover.port': st('unavailable', '', 'Port') } };
  assert.equal(kinds(h, ['sensor.a', 'cover.port']), '1 door or window, 1 other sensor'); assert.equal(allAnswer(h, 1), 'According to 1 sensor');
});
test('nothing of it is in English in a Swedish home', async () => {
  const sv = await speakSwedish(W), EN = /responding|answer|lock|door|window|sensors\b|other|alarms/i;
  const all = said({}, sv); for (const v of ['control', 'home']) assert.match(all[v], /alla 4 lås och dörrar svarar/i, v);
  const some = said({ 'lock.back': st('unavailable', '', 'Baksidan'), 'binary_sensor.win': st('unavailable', 'window', 'Köket') }, sv), one = said({ 'lock.back': st('unavailable', '', 'Baksidan') }, sv);
  for (const v of ['control', 'quick', 'home']) { assert.match(some[v], v === 'home' ? /Baksidan.*Köket|Köket.*Baksidan/ : /svarar inte: 1 lås, 1 dörr eller fönster/i, v); assert.match(one[v], v === 'home' ? /svarar inte.*Baksidan/ : /Baksidan svarar inte/i, v); }
  for (const r of [all, some, one]) for (const v of ['control', 'quick', 'home']) assert.doesNotMatch(r[v].replace(/Baksidan|Köket/g, ''), EN, v);
});

test("a missing door after restart cannot turn the remaining locks into an all clear", () => {
  const view = Object.assign(Object.create(ok), { update() {}, k: { isAdmin: () => false, _config: {}, _data: { entityList: { garageDoor: {} }, roomGroups: [], room: [], surroundings: {} }, _entRoom: () => null, _roomGroup: {}, _scen: {}, _doorType: {}, _readOut: async () => null },
    g: { ...STANDARD, hiddenOnesTo: {} } });
  const h = { language: "en", states: { ...HOUSE }, entities: {}, devices: {}, user: { id: "one" }, config: { state: "RUNNING", unit_system: {} } };
  const show = states => {
    const next = { ...h, states };
    const poster = view.verification(next);
    return story({ poster, give: view.give, h: next }).sentence;
  };
  assert.match(show(HOUSE), /Everything is locked/);
  show({});
  const { "binary_sensor.win": missing, ...rest } = HOUSE;
  assert.doesNotMatch(show(rest), /Everything is/);
  assert.match(show(HOUSE), /Everything is locked/);
});

test("a door that is set to indoor, hidden or removed on purpose is not told to be silent", () => {
  const view = Object.assign(Object.create(ok), { update() {}, k: { isAdmin: () => false, _config: {}, _data: { entityList: { garageDoor: {} }, roomGroups: [], room: [], surroundings: {} }, _entRoom: () => null, _roomGroup: {}, _scen: {}, _doorType: {}, _readOut: async () => null },
    g: { ...STANDARD, hiddenOnesTo: {} } });
  const win = "binary_sensor.win", all = Object.fromEntries(Object.keys(HOUSE).map((id) => [id, { entity_id: id }]));
  const h = { language: "en", states: { ...HOUSE }, entities: all, devices: {}, user: { id: "one" }, config: { state: "RUNNING", unit_system: {} } };
  const { [win]: gone, ...rest } = HOUSE, { [win]: row, ...fewer } = all;
  const absent = (more) => { view.verification({ ...h, ...more }); return view.give.absent; };
  assert.equal(absent({}), 0);
  view.k._doorType = { [win]: "indoor" }; assert.equal(absent({}), 0, "set to indoor"); view.k._doorType = {};
  assert.equal(absent({ entities: { ...all, [win]: { entity_id: win, hidden: true } } }), 0, "hidden");
  assert.equal(absent({}), 0);
  assert.equal(absent({ states: rest }), 1, "no state after a restart");
  assert.equal(absent({ states: rest }), 1, "still missing the next time");
  assert.equal(absent({ states: rest, entities: fewer }), 0, "removed");
});
