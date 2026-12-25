import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// The care advice where the home is: written for northern Sweden, moved to the seasons of any other place.
const www = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
const { climate, careHere, monthsHere, lowestHere, placeHere } = await import(new URL('fn/plant-climate.js', www));
const { _om, ...care } = JSON.parse(await readFile(new URL('plants/care.json', www), 'utf8'));
const home = (latitude, longitude, elevation = 0, more = {}) => ({ config: { latitude, longitude, elevation, ...more } });
const at = (...a) => climate(home(...a));
const UMEA = [63.83, 20.26, 12], MALMO = [55.6, 13.0, 12], ATHENS = [37.98, 23.73, 70], MELBOURNE = [-37.81, 144.96, 31];
const when = (name, place, task) => +Object.entries(careHere(care[name], at(...place)).kalender).find(([, tasks]) => tasks.some((t) => t.startsWith(task)))?.[0];

test('a home in zone V–VI has exactly the months and texts of the table', () => {
  for (const place of [UMEA, [65.58, 22.15, 5], [64.75, 20.95, 20], [62.39, 17.31, 10], [63.18, 14.64, 330], [61.0, 14.54, 165], [65.59, 19.18, 380]]) {   // Umeå, Luleå, Skellefteå, Sundsvall, Östersund, Mora, Arvidsjaur
    const c = at(...place); assert.deepEqual([c.spring, c.autumn, c.mild], [0, 0, false], place.join());
    for (const [name, row] of Object.entries(care)) { assert.equal(careHere(row, c), row, name); assert.equal(monthsHere(row.gods, row, c), row.gods); }
  }
});
test('without a place everything is as before', () => {
  for (const h of [null, {}, { config: {} }, home(null, null), home(0, 0)]) { const c = climate(h); assert.equal(c.known, false); assert.equal(careHere(care.Apple, c), care.Apple); assert.equal(monthsHere('May–June.', care.Apple, c), 'May–June.'); assert.equal(placeHere(h, c), null); }
});
test('the rule: 44 km north a day and 32 m up a day', () => {
  assert.equal(at(64, 20).days, 0); assert.equal(Math.round((at(54, 20).days - at(58, 20).days) * 44), Math.round(4 * 111.2)); assert.equal(at(50, 10, 0).days - at(50, 10, 320).days, 10);
});

/* Apple in full bloom. Shepparton, Victoria (36.4° S): 1 October, the mean of 2012-2015 for all varieties (Queensland DAF, report AP12029).
   The others are the months the rule gives, checked against the day the mean temperature reaches 10 °C below. */
test('Umeå, Malmö, Athens and Melbourne get the months of their own spring and autumn', () => {
  const months = (place) => [careHere(care.Apple, at(...place)).blom[0], when('Apple', place, 'Shape-prune'), when('Apple', place, 'Fertilise'), when('Tulip', place, 'Plant bulbs'), when('Tomato', place, 'Plant deep'), when('Apple', place, 'Harvest')];
  assert.deepEqual(months(UMEA), [6, 3, 5, 9, 6, 9]); assert.deepEqual(months(MALMO), [5, 2, 4, 10, 5, 9]); assert.deepEqual(months(ATHENS), [4, 1, 3, 11, 4, 9]); assert.deepEqual(months(MELBOURNE), [10, 7, 9, 5, 10, 3]);
  assert.equal(careHere(care.Apple, at(-36.38, 145.4, 114)).blom[0], 10, 'Shepparton');
});

/* Days from Umeå to the day the 15-day mean passes 10 °C in spring, and leaves it in autumn. NASA POWER (MERRA-2), 2001-2020. */
const MEASURED = { Stockholm: [59.33, 18.07, 28, 17, 16], Malmo: [...MALMO, 21, 32], Berlin: [52.52, 13.4, 34, 40, 28], London: [51.51, -0.13, 11, 34, 44], Paris: [48.86, 2.35, 35, 46, 44], Rome: [41.9, 12.5, 21, 77, 79], Athens: [...ATHENS, 97, 101], Madrid: [40.42, -3.7, 667, 53, 51], Melbourne: [...MELBOURNE, 97, 97], Christchurch: [-43.53, 172.63, 20, 52, 58], Minneapolis: [44.98, -93.27, 250, 31, 25], Tokyo: [35.68, 139.69, 40, 66, 78] };
test('the moved months stay close to measured temperatures', () => {
  for (const [name, [lat, lon, m, spring, autumn]] of Object.entries(MEASURED)) { const c = at(lat, lon, m); assert.ok(Math.abs(c.spring * 30 - spring) <= 38, `${name} spring ${c.spring}: ${spring}`); assert.ok(Math.abs(c.autumn * 30 - autumn) <= 41, `${name} autumn ${c.autumn}: ${autumn}`); }
});
test('the Mälaren valley is a month earlier, as the table says itself, and Kiruna a month later', () => { assert.equal(at(59.33, 18.07, 28).spring, 1); assert.equal(at(59.61, 16.55, 20).spring, 1); assert.equal(at(67.86, 20.23, 450).spring, -1); });

/* The coldest night of a normal year, °C, from the same data. A place counted as mild must not be colder than about -8. */
const LOWS = { Athens: [...ATHENS, 1], Melbourne: [...MELBOURNE, 3], Marseille: [43.3, 5.37, 12, -4], Toulouse: [43.6, 1.44, 150, -6], Rome: [41.9, 12.5, 21, -3], 'Los Angeles': [34.05, -118.24, 90, 1], Houston: [29.76, -95.37, 15, -4], Sydney: [-33.87, 151.2, 20, 3], Santiago: [-33.45, -70.67, 570, -4], Johannesburg: [-26.2, 28.05, 1750, -3], Umea: [...UMEA, -23], Malmo: [...MALMO, -8.1], Minneapolis: [44.98, -93.27, 250, -31], Beijing: [39.9, 116.4, 44, -17], Skopje: [42, 21.43, 240, -17], Plovdiv: [42.14, 24.75, 164, -14], Reno: [39.53, -119.81, 1370, -16], Ankara: [39.93, 32.86, 890, -15], Sapporo: [43.06, 141.35, 29, -17], Atlanta: [33.75, -84.39, 320, -9] };
test('only places without hard winters count as mild', () => {
  for (const [name, [lat, lon, m, low]] of Object.entries(LOWS)) if (at(lat, lon, m).mild) assert.ok(low >= -8, name); for (const name of ['Athens', 'Melbourne', 'Marseille', 'Rome', 'Houston']) assert.ok(at(...LOWS[name].slice(0, 3)).mild, name);
});
/* A plant in a pot (pot in care.json) stays outside where it survives the winter. The coldest night of a normal year in more places, °C, from the same data (2001-2020), at the mean height of its square. */
const NIGHTS = { Lisbon: [38.72, -9.14, 24, 6.4], Seville: [37.39, -5.99, 188, -0.9], Barcelona: [41.39, 2.17, 302, -1.5], Rome: [41.9, 12.5, 198, -3], Naples: [40.85, 14.27, 264, -2], Bari: [41.12, 16.87, 141, 1.5], Milan: [45.46, 9.19, 209, -5.4], Split: [43.51, 16.44, 212, -3], Thessaloniki: [40.64, 22.94, 233, -5.3], Izmir: [38.42, 27.14, 127, -2.2], Istanbul: [41.01, 28.98, 60, -2.4], Copenhagen: [55.68, 12.57, 16, -6.4], Hamburg: [53.55, 9.99, 20, -10.3], Berlin: [52.52, 13.4, 49, -13.8], Gothenburg: [57.71, 11.97, 39, -8.2], Vienna: [48.21, 16.37, 373, -12.7], Belgrade: [44.79, 20.45, 150, -13.3], Bucharest: [44.43, 26.1, 80, -16.2], Stockholm: [59.33, 18.07, 27, -16.1], Fresno: [36.74, -119.79, 100, -1.7], Seattle: [47.61, -122.33, 110, -5.5], 'New York': [40.71, -74.01, 10, -10.7], Atlanta: [33.75, -84.39, 313, -8.9], Seoul: [37.57, 126.98, 40, -15], Hobart: [-42.88, 147.33, 100, 1.7], Canberra: [-35.28, 149.13, 792, -3.1] };
test('a place never counts as milder than its coldest night', () => {
  for (const [name, [lat, lon, m, low]] of Object.entries({ ...LOWS, ...NIGHTS })) { const c = at(lat, lon, m); assert.ok(low >= [-99, -13, -8, -4.5][c.winter], `${name}: ${low} counts as ${c.winter}`); if (c.mild) assert.ok(c.winter >= 2, name); }
  assert.deepEqual([UMEA, MALMO, ATHENS, MELBOURNE, [41.9, 12.5, 21], [38.72, -9.14, 24]].map((p) => at(...p).winter), [0, 1, 3, 3, 3, 3]); assert.equal(climate(home(...ATHENS), null, -1).winter, 0, 'colder than reckoned: everything comes in'); assert.equal(climate(null).winter, 0);
});
test('in Malmö the fig stays in the garden and the lemon comes in', () => {
  const comesIn = (name, place) => !!careHere(care[name], at(...place)).vinter, all = Object.keys(care).filter((name) => care[name].pot);
  assert.deepEqual(all.filter((name) => !comesIn(name, MALMO)).sort(), ['Almond tree', 'Common jasmine', 'Fig tree', 'Italian cypress', 'Windmill palm']); assert.equal(all.length, 19);
  assert.deepEqual(all.filter((name) => !comesIn(name, UMEA)), []); for (const place of [ATHENS, MELBOURNE]) assert.deepEqual(all.filter((name) => comesIn(name, place)), []);
  const TOULOUSE = [43.6, 1.44, 150], NAPLES = [40.85, 14.27, 264]; assert.equal(comesIn('Fig tree', TOULOUSE), false); assert.deepEqual(['Olive tree', 'Oleander', 'Lemon tree', 'Bougainvillea'].map((n) => comesIn(n, NAPLES)), [false, false, true, true]);
});
test('covering and snow are left out where the winter is mild, and nowhere else', () => {
  const words = (place) => Object.values(care).map((r) => { const x = careHere(r, at(...place)); return r.indoors ? '' : [x.vinter, ...Object.values(x.kalender).flat()].join(' '); }).join(' ');
  for (const place of [ATHENS, MELBOURNE]) assert.doesNotMatch(words(place), /spruce branches|snow|[Ss]hade young|jute|ground freezes|thawed|Heap soil/);
  assert.match(words(MALMO), /spruce branches/); assert.equal(careHere(care.Lavender, at(...MALMO)).vinter, care.Lavender.vinter); assert.equal(careHere(care.Hosta, at(...ATHENS)).vinter, 'Not needed.');
  for (const [name, r] of Object.entries(care)) for (const t of r.coldOnly || []) assert.ok(t === 'vinter' || Object.values(r.kalender).flat().includes(t), `${name}: ${t}`);
  for (const [name, r] of Object.entries(care)) for (const t of r.stays || []) assert.ok(t === 'beskar' || (r.kalender[9] || []).includes(t) || (r.kalender[7] || []).includes(t), `${name}: ${t}`);
});
test('house plants follow the half of the earth and nothing else', () => {
  assert.equal(careHere(care.Monstera, at(...ATHENS)), care.Monstera); assert.equal(monthsHere(care.Monstera.gods, care.Monstera, at(...ATHENS)), care.Monstera.gods);
  assert.deepEqual(careHere(care.Monstera, at(...MELBOURNE)).kalender, { 10: care.Monstera.kalender[4], 3: care.Monstera.kalender[9] }); assert.equal(monthsHere(care.Monstera.gods, care.Monstera, at(...MELBOURNE)), 'Liquid feed from October to March.');
  for (const [name, r] of Object.entries(care)) assert.equal(!!r.indoors, r.zon.startsWith('House plant'), name);
});
test('nothing is lost or slips over New Year, and flowering keeps together', () => {
  for (const lat of [70, 64, 59, 55, 50, 45, 40, 35, 25, 10, -10, -35, -45]) for (const e of [-1, 0, 1]) { const c = climate(home(lat, 20), null, e);
    for (const [name, r] of Object.entries(care)) { const x = careHere(r, c), all = (y) => Object.values(y.kalender).flat(); if (r.pot ? !c.winter : !c.mild) assert.equal(new Set(all(x)).size, new Set(all(r)).size, `${name} ${lat}`);
      assert.ok(Object.keys(x.kalender).every((m) => +m >= 1 && +m <= 12)); assert.ok(x.blom.every((m, i) => !i || m === (x.blom[i - 1] % 12) + 1 || m === x.blom[i - 1]), `${name} ${lat} ${x.blom}`); } }
});
test('the months in a text move with the calendar, in the language of the home', () => {
  const m = at(...MALMO), r = care.Apple; assert.equal(monthsHere(r.gods, r, m, 'en', 'gods'), 'Nitrogen-rich in April–May, never after mid-July (the shoots do not have time to ripen).');
  assert.equal(monthsHere('Maj–juni. Beskär i mars, aldrig i majs.', r, m, 'sv'), 'April–maj. Beskär i februari, aldrig i majs.'); assert.equal(monthsHere('It may drop its leaves in May.', r, m), 'It may drop its leaves in April.');
  assert.equal(monthsHere(care.Birch.beskar, care.Birch, at(...MELBOURNE), 'en', 'beskar').slice(0, 19), 'December–March only'); assert.equal(monthsHere('March–April', r, at(25, 20)), 'January', 'never a span from a month to itself');
});
test('somebody who knows better moves it a month: spring one way, autumn the other', () => {
  const c = (e) => climate(home(...UMEA), null, e), first = (e, t) => +Object.entries(careHere(care.Tulip, c(e)).kalender).find(([, l]) => l.some((x) => x.startsWith(t)))[0];
  assert.deepEqual([-1, 0, 1].map((e) => first(e, 'Cut off')), [7, 6, 5]); assert.deepEqual([-1, 0, 1].map((e) => first(e, 'Plant bulbs')), [8, 9, 10]); assert.equal(c(5).earlier, 1); assert.equal(c('x').earlier, 0);
  assert.equal(climate(home(...ATHENS), null, -1).mild, false, 'colder than reckoned: the covering comes back');
});
test('the place of the drawing goes first, as for the sun', () => { assert.equal(climate(home(...UMEA), { surroundings: { geo: { lat: -37.8, lon: 145 } } }).lat, -37.8); });
test('hardiness as a temperature and the place in the units of the home', () => {
  assert.equal(lowestHere(home(1, 1), care.Apple), '−34 °C'); const us = home(45, -93, 250, { unit_system: { temperature: '°F', length: 'mi' } }); assert.equal(lowestHere(us, care.Apple), '−30 °F'); assert.equal(lowestHere(us, care.Rose), null);
  assert.deepEqual(placeHere(us, climate(us)), { degree: '45.0', south: false, height: 820, unit: 'ft' }); assert.equal(placeHere(home(...MELBOURNE), at(...MELBOURNE)).south, true);
});
