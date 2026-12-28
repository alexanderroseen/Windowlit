import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// What the plant map says about care, in homes in different parts of the world.
let PlantMap;
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.location = new URL('http://localhost/');
globalThis.HTMLElement = class {}; globalThis.customElements = { get() {}, define(n, t) { if (n === 'windowlit-plant-map') PlantMap = t; } }; globalThis.localStorage = { getItem: () => null, setItem() {} };
const www = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url); await import(new URL('plants/windowlit-plant-map.js', www));
const D = await import(new URL('plants/plantdata.js', www)), K = await import(new URL('fn/plant-climate.js', www)), care = JSON.parse(await readFile(new URL('plants/care.json', www), 'utf8'));
const PLACES = { umea: [63.83, 20.26], malmo: [55.6, 13], athens: [37.98, 23.73], melbourne: [-37.81, 144.96] }, RealDate = Date;
const inMonth = (m, run) => { globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [2026, m - 1, 15, 12])); } }; try { return run(); } finally { globalThis.Date = RealDate; } };
const map = (place, more = {}) => { const [latitude, longitude] = PLACES[place] || [], box = {};
  return Object.assign(new PlantMap(), { shadowRoot: { querySelector: () => box }, _box: box, _D: D, _K: K, _sk: care, _data: [{ id: 'V001', type: 'Apple', nameLabel: 'A' }, { id: 'V002', type: 'Tulip', nameLabel: 'T' }], _pos: {}, _hass: { states: {}, user: { is_admin: true }, config: { latitude, longitude, elevation: 10 } } }, more); };
const card = (place, m, type = 'Apple', more) => inMonth(m, () => map(place, more)._infoAnalys({ id: 'V001', type }));
const todo = (place, m) => inMonth(m, () => { const v = map(place); v._vader(); return v._box.innerHTML; });

test('the card of a plant and the list of things to do say the same month', () => {
  for (const [place, m] of [['umea', 5], ['malmo', 4], ['athens', 3], ['melbourne', 9]]) { assert.match(card(place, m), /<\/b> Fertilise ·/, place); assert.match(todo(place, m), /<b>Fertilise:<\/b> Apple A/, place); }
  assert.doesNotMatch(card('malmo', 5), /<\/b> Fertilise/); assert.match(todo('athens', 11), /Plant bulbs/); assert.doesNotMatch(todo('athens', 12), /autumn leaves/);
});
test('frost risk warns for what flowers here now', () => {
  const warned = (place, m) => inMonth(m, () => { const v = map(place); v._hass.states['sensor.garden_weather_state'] = { state: 'Frost risk' }; v._vader(); return v._box.innerHTML; });
  assert.match(warned('malmo', 5), /<li>Apple A/); assert.match(warned('umea', 6), /<li>Apple A/); assert.doesNotMatch(warned('malmo', 6), /<li>Apple A/); assert.match(warned('melbourne', 10), /<li>Apple A/);
});
test('the line under the advice names the place, and without one it is the old line', () => {
  assert.match(card('malmo', 4), /worked out for your home at 55\.6° north, 10 m above the sea\./); assert.match(card('melbourne', 4), /37\.8° south/); assert.match(card('none', 4), /northern Sweden \(growing zone V–VI\)/); assert.doesNotMatch(card('none', 4), /data-earlier/);
  assert.match(card('umea', 4), /<dt>Survives down to<\/dt><dd>−34 °C/); assert.match(card('umea', 4), /May–June, never after mid-July/); assert.match(card('malmo', 4), /April–May, never after mid-July/);
  assert.doesNotMatch(card('athens', 11, 'Lavender'), /spruce/); assert.match(card('malmo', 11, 'Lavender'), /spruce/);
});
test('before the climate module has come the table is shown as it is', () => { assert.match(card('malmo', 5, 'Apple', { _K: null }), /<\/b> Fertilise/); });
test('in Swedish the months are moved in the Swedish text, and a text without a translation is left alone', () => {
  const sv = { 'May–June.': 'Maj–juni.', Fertilise: 'Gödsla' }, L = { lang: () => 'sv', t: (h, s, v) => (sv[s] || s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)) };
  const html = card('malmo', 4, 'Plum', { _L: L }); assert.match(html, /April–maj\./); assert.match(html, /<\/b> Gödsla/); assert.match(html, /55,6°/); assert.match(card('malmo', 4, 'Apple', { _L: L }), /May–June, never/);
});
test('an administrator can move the months one step each way, and gets them back when saving fails', async () => {
  const saved = [], said = []; let broken = false, reads = 0;
  const v = map('umea', { _vader() { reads++; }, _status(t) { said.push(t); } }); v._hass.connection = {}; v._hass.callWS = async (m) => { if (/write|set/.test(m.type)) { if (broken) throw new Error('no'); saved.push([m.key, m.value]); } return { exists: false, value: null }; };
  await v._moveMonths(1); await v._moveMonths(1); assert.deepEqual(saved, [['sg_plant_months', { earlier: 1 }]]); assert.match(v._placeLine(), /moved spring one month earlier/); assert.match(v._placeLine(), /data-earlier="1" aria-disabled/);
  await v._moveMonths(-1); assert.equal(v._earlier, 0); broken = true; await v._moveMonths(-1); assert.equal(v._earlier, 0); assert.match(said.at(-1), /could not be saved/); assert.ok(reads >= 4);
  v._hass.user.is_admin = false; await v._moveMonths(1); assert.equal(v._earlier, 0); assert.doesNotMatch(v._placeLine(), /<button/);
});
test('all care strings keep metric wording and convert each measurement independently', () => {
  const home = (temperature, length) => ({ config: { unit_system: { temperature, length } } });
  const metric = home('°C', 'km'), imperial = home('°F', 'mi');
  const { _om, ...plants } = care;
  let count = 0;
  function check(value) {
    if (value && typeof value === 'object') return Object.values(value).forEach(check);
    if (typeof value !== 'string') return;
    assert.equal(K.careUnits(metric, value), value);
    const converted = K.careUnits(imperial, value);
    const measures = [...value.matchAll(/\d\s*(cm|°C)\b/g)];
    count += measures.length;
    assert.doesNotMatch(converted, /\d\s*(cm|°C)\b/);
    if (!measures.length) assert.equal(converted, value);
    for (const [, unit] of measures) assert.ok(converted.includes(unit === 'cm' ? ' in' : '°F'), converted);
  }
  check(plants);
  assert.ok(count >= 67);
  assert.equal(K.careUnits(imperial, 'April 5, 5–10 °C, 10 cm, 1–2 cm'), 'April 5, 41–50 °F, 4 in, 0.4–0.8 in');
  assert.equal(K.careUnits(home('°C', 'mi'), '5 °C, 10 cm'), '5 °C, 4 in');
  assert.equal(K.careUnits(home('°F', 'km'), '−5 °C, 10 cm'), '23 °F, 10 cm');
});

test('both plant detail and monthly tasks convert after translation, including fallback advice', () => inMonth(5, () => {
  const v = map('umea');
  v._hass.config.unit_system = { temperature: '°F', length: 'mi' };
  v._sk = { Apple: { ...care.Apple, vatten: 'Water at 5 cm', vinter: 'Above 5 °C', kalender: { 5: ['Plant 10 cm apart'] } } };
  v._L = { lang: () => 'sv', t: (_, s) => s === 'Water at 5 cm' ? 'Vattna vid 5 cm' : s };
  const detail = v._infoAnalys(v._data[0]);
  assert.match(detail, /Vattna vid 2 in/);
  assert.match(detail, /Above 41 °F/);
  assert.match(detail, /Plant 4 in apart/);
  v._vader();
  assert.match(v._box.innerHTML, /Plant 4 in apart/);
}));
