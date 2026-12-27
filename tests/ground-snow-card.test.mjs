import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// The card itself asks the rule for snow on the ground (fn/ground-snow.js), and turns the ground white and green again without building the house anew.
import './lamp-home.mjs';
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), Card = customElements.get('windowlit-card').prototype, { connect } = await import(new URL('fn/ground-snow.js', W));
const own = globalThis.setInterval; globalThis.setInterval = (...a) => { const t = own(...a); t.unref?.(); return t; };   // the module looks every five minutes, and node would wait for it
const settle = () => new Promise((done) => setTimeout(done, 5)), ago = (h) => (Date.now() - h * 36e5) / 1e3;
const SNOW = [{ s: 'snowy', a: { temperature: -6 }, lu: ago(30) }, { s: 'cloudy', a: { temperature: -6 }, lu: ago(10) }], BARE = [{ s: 'cloudy', a: { temperature: 6 }, lu: ago(90) }];
function card(rows, { snow, state, weather = true } = {}) {
  const k = Object.create(Card), built = []; let asked = 0;
  const states = { 'sun.sun': { state: 'above_horizon', attributes: { elevation: 20, azimuth: 180 } }, ...(weather ? { 'weather.home': { state: 'cloudy', attributes: { temperature: -6, temperature_unit: '°C' } } } : {}), ...(snow ? { [snow]: { state, attributes: { unit_of_measurement: snow.startsWith('sensor.') ? 'cm' : undefined } } } : {}) };
  Object.assign(k, { _scen: {}, _config: {}, _statics: {}, _alwaysGroup: {}, _tvMusic() {}, _staticsBuild() { built.push(k._snow_on); }, _alwaysBuildModels() {}, _alwaysUpdate() {},
    _data: { entityList: { sun: 'sun.sun', garageDoor: {}, ...(snow ? { snow } : {}) }, roomGroups: [], outdoorLamps: [], hooks: { lampObject: {} }, openings: [] },
    _hass: { connection: {}, config: { unit_system: { temperature: '°C' } }, states, callWS: async (q) => { asked++; if (!rows) throw new Error('no recorder'); return { [q.entity_ids[0]]: rows }; } } });
  const real = Card._apply; k._apply = function () { try { real.call(this); } catch (e) { if (this._snow_on === undefined) throw e; } };   // the snow is worked out first, the rest needs a picture
  return { k, built, asked: () => asked };
}
const started = async (...a) => { const c = card(...a); c.k._apply(); c.first = c.k._snow_on; connect(c.k); await settle(); return c; };
const end = (c) => { c.k._scen = null; };

test('nothing is chosen: the snow comes from the weather after the house has been drawn, and what stands on the plot is changed once', async () => {
  const c = await started(SNOW); assert.equal(c.first, false); assert.equal(c.k._snow_on, true); assert.deepEqual(c.built, [true]); assert.equal(c.asked(), 1); c.k._apply(); assert.deepEqual(c.built, [true]); end(c);
  const d = await started(BARE); assert.equal(d.k._snow_on, false); assert.deepEqual(d.built, []); end(d);
});
test('no recorder and no weather: green as before', async () => {
  const c = await started(null); assert.equal(c.k._snow_on, false); assert.deepEqual(c.built, []); end(c); const d = await started(SNOW, { weather: false }); assert.equal(d.k._snow_on, false); assert.equal(d.asked(), 0); end(d);
});
test('a home with an on/off entity for snow is as it was, and its history is never asked for', async () => {
  for (const [state, on] of [['on', true], ['off', false]]) { const c = await started(on ? BARE : SNOW, { snow: 'input_boolean.snow_on_the_ground', state }); assert.equal(c.first, on); assert.equal(c.k._snow_on, on); assert.deepEqual(c.built, []); assert.equal(c.asked(), 0); end(c); }
});
test('a depth in cm is read, and seen by the card when it changes', async () => {
  const c = await started(BARE, { snow: 'sensor.depth', state: '7' }); assert.equal(c.k._snow_on, true); const before = c.k._signatur(); c.k._hass.states['sensor.depth'] = { state: '0', attributes: { unit_of_measurement: 'cm' } };
  assert.notEqual(c.k._signatur(), before); c.k._apply(); assert.equal(c.k._snow_on, false); end(c);
});
test('Season, weather that is tried out and a chosen day go first', async () => {
  const c = await started(SNOW), k = c.k; for (const [name, value, snow] of [['_season', 'summer', false], ['_season', 'winter', true], ['_snowTest', false, false], ['_pictureSnow', false, false]]) { k[name] = value; k._apply(); assert.equal(k._snow_on, snow, name); k[name] = null; } end(c);
});
test('the card fetches the rule after its house is drawn, and by the same address as the quick card', () => {
  const s = fs.readFileSync(new URL('windowlit-card.js', W), 'utf8'), at = s.indexOf('import("./fn/ground-snow.js")'); assert.ok(at > s.indexOf('new CustomEvent("sg-hus-klar")')); assert.equal(s.split('ground-snow.js").then').length, 2); assert.ok(!/^import .*ground-snow/m.test(s));
  assert.match(fs.readFileSync(new URL('fn/quick-weather.js', W), 'utf8'), /from "\.\/ground-snow\.js"/);
});
