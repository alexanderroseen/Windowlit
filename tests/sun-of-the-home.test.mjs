import test from 'node:test';
import assert from 'node:assert/strict';
// Real sun is off and nobody has chosen a sun: the light in 3D follows the sun that Home Assistant has, and does not stand 35 degrees up all night.
import './lamp-home.mjs';
const Card = customElements.get('windowlit-card').prototype;
const at = (elevation, { chosen, own = 'sun.sun', ext = null } = {}) => {
  const k = Object.create(Card); Object.assign(k, { _scen: {}, _tvMusic() {}, _sunExt: ext, _data: { entityList: { garageDoor: {}, ...(chosen ? { sun: chosen } : {}) }, roomGroups: [], outdoorLamps: [], hooks: { lampObject: {} }, openings: [] }, _hass: { states: elevation === null ? {} : { [own]: { state: elevation > 0 ? 'above_horizon' : 'below_horizon', attributes: { elevation, azimuth: 200 } } } } });
  try { k._apply(); } catch (e) { if (k._elev === undefined) throw e; }   // the height of the sun is worked out first, the rest needs a picture
  return { elev: k._elev, asks: k._entities(), says: k._signatur() };
};
test('no sun is chosen: the sun of Home Assistant is used, by day and by night', () => { assert.equal(at(-20).elev, -20); assert.equal(at(51).elev, 51); });
test('the picture is drawn again when the sun has moved', () => { assert.ok(at(3).asks.includes('sun.sun')); assert.notEqual(at(3).says, at(4).says); });
test('a chosen sun and Real sun go first, and without any sun it is day as before', () => {
  assert.equal(at(12, { chosen: 'sun.other', own: 'sun.other' }).elev, 12); assert.equal(at(-20, { ext: { elev: 8, az: 90 } }).elev, 8); assert.equal(at(null).elev, 35);
});
