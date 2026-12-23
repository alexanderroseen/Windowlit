import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self ??= globalThis; globalThis.location ??= new URL('http://ha.example:8123/'); globalThis.localStorage = {};
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { default: ok, STANDARD } = await import(W + 'all-ok.js');
const extra = await import(W + 'all-ok-extra.js');
const { climateNot, coolRooms } = await import(W + 'house-frame.js');

const FILE = { garage: 10 };
/** "Is everything OK?" in a home with three rooms, 8 degrees in all of them, and what is saved. */
function panel(saved = {}, file = FILE) {
  const rooms = ['garage', 'cellar', 'hall'], S = Object.fromEntries(rooms.map((r) => ['sensor.' + r, { state: '8', last_changed: new Date().toISOString(), attributes: { device_class: 'temperature' } }]));
  const d = { own: { coolRooms: file }, entityList: { garageDoor: {} }, room: [], surroundings: { climate_not: ['garage'] }, roomGroups: [...rooms.map((id) => ({ id, nameLabel: id.toUpperCase(), temp: 'sensor.' + id, light: [], room: [id] })), { id: 'closet', nameLabel: 'Closet', light: [], room: [] }] };
  const store = { value: structuredClone(saved) }, h = { states: S, entities: {}, devices: {}, connected: true, language: 'en' };
  const k = { isAdmin: () => true, getAttribute: () => null, _config: {}, _data: d, _entRoom: () => null, _roomGroup: {}, _hass: h, _scen: {}, _readOut: async () => structuredClone(store.value),
    _others: async (key, change, form) => { assert.equal(key, 'sg_oversikt'); const v = form(structuredClone(store.value)); change(v); return (store.value = JSON.parse(JSON.stringify(v))); } };
  const said = [], fields = {}, m = Object.assign(Object.create(ok), { k, h, X: extra, said, rad: { querySelector: (q) => fields[/name="(.+?)"/.exec(q)?.[1]] || null }, notify: (t) => said.push(t), update() {}, draw() {} });
  const cold = () => m.verification(h).filter((p) => p.keyName.startsWith('kallt:')).map((p) => p.keyName.slice(6)).sort();
  /** The form as a browser reads it, with some fields filled in anew. */
  const form = (changes = {}) => {
    for (const [, name, value] of extra.formHtml(m).matchAll(/<input[^>]*name="([^"]+)"[^>]*value="([^"]*)"/g)) fields[name] = { value, focus() {}, labels: [{ firstChild: { textContent: name } }], closest: () => null };
    for (const [n, v] of Object.entries(changes)) fields[n].value = v;
    return { elements: Object.assign(Object.values(fields), fields) };
  };
  return { m, d, store, said, cold, form, fields };
}
const save = async (p, changes) => { await extra.saveLimits(p.m, p.form(changes)); };

test('the file of the house counts until somebody changes it, and saving the other limits does not', async () => {
  const p = panel(); await p.m.readLimits(); assert.deepEqual(p.cold(), ['cellar', 'garage', 'hall']); assert.deepEqual(coolRooms(p.d), FILE);
  p.form(); assert.equal(p.fields['cool:garage'].value, '10'); assert.equal(p.fields['cool:cellar'].value, ''); assert.ok(!('cool:closet' in p.fields));
  await save(p, { battery: '20' }); assert.equal(p.store.value.battery, 20); assert.ok(!('coolRooms' in p.store.value));
  p.d.own.coolRooms = { garage: 5 }; assert.deepEqual(p.cold(), ['cellar', 'hall']);
});
test('a room can get a limit, another can lose it, and both count at once', async () => {
  const p = panel(); await p.m.readLimits(); await save(p, { 'cool:cellar': '6,5', 'cool:garage': '' });
  assert.deepEqual(p.store.value.coolRooms, { '-': { cellar: 6.5 } }); assert.deepEqual(p.cold(), ['hall']); // the garage is outside the climate again, as the house says
  assert.deepEqual([...climateNot(p.d, p.d.surroundings)], ['garage']);
  const later = panel(p.store.value); await later.m.readLimits(); assert.deepEqual(later.cold(), ['hall']); later.form(); assert.equal(later.fields['cool:cellar'].value, '6.5');
});
test('all rooms can lose their limits, and Standard goes back to the file of the house', async () => {
  const p = panel(); await p.m.readLimits(); await save(p, { 'cool:garage': '' }); assert.deepEqual(p.store.value.coolRooms, { '-': {} }); assert.deepEqual(p.cold(), ['cellar', 'hall']);
  const f = p.form(); extra.standard(p.m, STANDARD); assert.equal(p.fields['cool:garage'].value, '10'); await extra.saveLimits(p.m, f);
  assert.ok(!('coolRooms' in p.store.value)); assert.deepEqual(coolRooms(p.d), {}); p.cold(); assert.deepEqual(coolRooms(p.d), FILE);
});
test('a wrong limit is said and nothing is saved', async () => {
  for (const bad of ['31', '-1', 'cold']) { const p = panel(); await p.m.readLimits(); await save(p, { 'cool:cellar': bad }); assert.deepEqual(p.store.value, {}); assert.match(p.said.at(-1), /CELLAR.*0.*30/); }
});
test('another house in the same Home Assistant keeps its own rooms', async () => {
  const p = panel({ coolRooms: { cabin: { garage: 2 }, '-': { hall: 4 } } }); await p.m.readLimits(); p.cold(); assert.deepEqual(coolRooms(p.d), { hall: 4 });
  localStorage.sg_hus_id = 'cabin'; try { p.cold(); assert.deepEqual(coolRooms(p.d), { garage: 2 }); await save(p, { 'cool:garage': '3' }); } finally { delete localStorage.sg_hus_id; }
  assert.deepEqual(p.store.value.coolRooms, { cabin: { garage: 3 }, '-': { hall: 4 } });
});
test('a broken saved value is ignored', async () => {
  for (const v of [5, [], { '-': 5 }, { '-': [] }]) { const p = panel({ coolRooms: v }); await p.m.readLimits(); p.cold(); assert.deepEqual(coolRooms(p.d), FILE); }
});
