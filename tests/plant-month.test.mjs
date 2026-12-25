/* Plants look as they do where the home is: the picture moves by the same months as the care advice, and never in northern Sweden or in a home without a place. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { THREE } from './lamp-home.mjs';

const www = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), mod = (path) => import(new URL(path, www));
const { climate, careHere, lookMonth, plantMonth } = await mod('fn/plant-climate.js'), { northMonth } = await mod('fn/home-units.js'), { Methods } = await mod('fn/plant-static.js'), Card = customElements.get('windowlit-card').prototype;
const { _om, ...care } = JSON.parse(await readFile(new URL('plants/care.json', www), 'utf8'));
const YEAR = Array.from({ length: 12 }, (_, k) => k + 1), home = (latitude, longitude, elevation = 0) => ({ config: { latitude, longitude, elevation } }), on = (m) => new Date(2026, m - 1, 15), BARE = [11, 12, 1, 2, 3, 4];
const PLACES = { Umea: [63.83, 20.26, 12], Malmo: [55.6, 13, 12], London: [51.51, -0.13, 11], Athens: [37.98, 23.73, 70], 'Los Angeles': [34.05, -118.24, 90], Miami: [25.76, -80.19, 2], Singapore: [1.35, 103.82, 15], Quito: [-0.18, -78.47, 2850], Melbourne: [-37.81, 144.96, 31] };
const months = (name, earlier = 0) => { const c = climate(home(...PLACES[name]), null, earlier); return YEAR.map((m) => lookMonth(c, m)); }, bare = (list) => YEAR.filter((m) => BARE.includes(list[m - 1]));

test('which month of the tables every month looks like, in nine places', () => {
  assert.deepEqual(Object.fromEntries(Object.keys(PLACES).map((name) => [name, months(name).join(' ')])), {
    Umea: '1 2 3 4 5 6 7 8 9 10 11 12', Malmo: '2 3 4 5 6 6 7 8 8 9 10 11', London: '2 3 4 5 6 6 7 8 8 9 10 11', Athens: '3 4 5 6 6 7 8 8 8 8 9 10', 'Los Angeles': '4 5 6 6 6 7 8 8 8 8 9 10',
    Miami: '4 5 6 6 6 7 8 8 8 8 8 9', Singapore: '6 6 6 6 7 8 8 8 8 8 8 8', Quito: '8 8 8 8 8 8 5 5 6 6 6 7', Melbourne: '8 8 8 8 9 10 3 4 5 6 6 7' });
});
test('bare trees: six months in Umeå, two in Athens, one in Los Angeles and Miami, half a year away in Melbourne and none near the equator', () => {
  assert.deepEqual(Object.fromEntries(Object.keys(PLACES).map((name) => [name, bare(months(name))])), { Umea: [1, 2, 3, 4, 11, 12], Malmo: [1, 2, 3, 12], London: [1, 2, 3, 12], Athens: [1, 2], 'Los Angeles': [1], Miami: [1], Singapore: [], Quito: [], Melbourne: [7, 8] });
  for (let lat = -23; lat <= 23; lat++) for (const height of [0, 1500, 3800]) for (const e of [-1, 0, 1]) { const c = climate(home(lat || 0.1, 30, height), null, e); for (const m of YEAR) assert.ok(!BARE.includes(lookMonth(c, m)), `${lat} ${height} ${m}`); }
});
test('zone V–VI, and a home without a place, look exactly as before', () => {
  for (const place of [PLACES.Umea, [65.58, 22.15, 5], [64.75, 20.95, 20], [62.39, 17.31, 10], [63.18, 14.64, 330], [61.0, 14.54, 165]]) for (const m of YEAR) assert.equal(plantMonth({ _hass: home(...place) }, on(m)), m, place.join());
  for (const h of [null, {}, { config: {} }, home(0, 0), { config: { latitude: -30 } }]) for (const m of YEAR) assert.equal(plantMonth({ _hass: h }, on(m)), northMonth(h, null, m));
});
test('the first flower opens in the picture in the month the advice tells, everywhere', () => {
  for (const [name, place] of Object.entries(PLACES)) { if (Math.abs(place[0]) < 24) continue; const c = climate(home(...place)); let n = 0;
    for (const [plant, row] of Object.entries(care)) { const first = row.blom?.[0]; if (!first || first > 8 || row.indoors) continue; const here = careHere(row, c).blom[0]; if (first - c.spring < 1) continue; n++; assert.equal(lookMonth(c, here), first, `${plant} in ${name}: ${here}`); }
    assert.ok(n > 40, `${name}: ${n}`); }
  assert.equal(careHere(care['Almond tree'], climate(home(...PLACES.Athens))).blom[0], 2); assert.equal(months('Athens')[1], 4);
});
test('the year never runs backwards: from the first leaves to the last the month only grows', () => {
  for (let lat = -65; lat <= 72; lat++) for (const height of [0, 700, 2000]) for (const e of [-1, 0, 1]) { const c = climate(home(lat || 0.1, 20, height), null, e), list = YEAR.map((m) => lookMonth(c, c.turn(m))); for (let k = 2; k < 12; k++) assert.ok(list[k] >= list[k - 1] && list[k] <= 12, `${lat} ${height} ${e}: ${list}`); }
});
test('a month moved by hand in the plant map moves the picture too', () => { assert.deepEqual([-1, 0, 1].map((e) => months('Umea', e)[4]), [4, 5, 6]); assert.deepEqual([-1, 0, 1].map((e) => months('Umea', e)[8]), [10, 9, 8]); });

const card = (place, more = {}) => Object.assign(Object.create(Card), { _hass: place && home(...place), _data: {} }, more);
test('the card, its lawn, trees and catalogue plants ask the same rule', () => {
  for (const [name, place] of Object.entries(PLACES)) assert.deepEqual(YEAR.map((m) => card(place)._plantMonth(on(m))), months(name)); const k = card(PLACES.Athens); k._sunTime = +on(3); assert.equal(k._seasonMonth(), 5);
});
test('a season chosen in the menu looks as it always did, wherever the home is', () => {
  for (const [name, place] of [...Object.entries(PLACES), ['nowhere', null]]) for (const [season, month] of Object.entries({ var: 5, summer: 6, host: 9, winter: 12 })) assert.equal(card(place, { _season: season })._seasonMonth(), month, `${name} ${season}`);
});
test('the picture is drawn again when the months are moved by hand, and only then', () => {
  let say; const drawn = [], off = []; const k = card(PLACES.Athens, { _season: null, _assignSeason: (s) => drawn.push(s), _D: { KEY_POS: 'pos', follow: (h, key, f) => { if (key === 'sg_plant_months') say = f; return () => off.push(key); } } });
  k._followPlantPositions(); say(null); say({ earlier: 0 }); assert.equal(drawn.length, 0); say({ earlier: 1 }); assert.equal(drawn.length, 1); assert.equal(k._plantMonth(on(1)), 4); say({ earlier: 1 }); assert.equal(drawn.length, 1);
});

/* The ground: a stake and bare soil where something has died down. */
const stakes = (place, month, more = {}) => {
  const view = Object.assign(new Methods(), { _scen: new THREE.Scene(), _hass: place && home(...place), _data: {}, _allMat: [], _alwaysReg: { plants: [{ id: 'a', nameLabel: 'Funkia', guess: [0, 0] }] }, _seasonDate: () => on(month), _turnOf: () => 0, _apply() {} }, more);
  view._staticsBuild(); return view._statics.children.some((mesh) => mesh.material === view._plantCache.mulch);
};
test('the ground is marked where perennials are down, in the months they are down here', () => {
  for (const [name, place] of Object.entries(PLACES)) assert.deepEqual(YEAR.filter((m) => stakes(place, m)), bare(months(name)), name); assert.deepEqual(YEAR.filter((m) => stakes(null, m)), [1, 2, 3, 4, 11, 12]);
  assert.equal(stakes(PLACES.Singapore, 12, { _season: 'winter' }), true);
});
