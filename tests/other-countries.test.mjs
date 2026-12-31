/* A home in another country from the start (assignment 239): what the floors are called, what a new bed, machine and door measure, the ceiling of a new drawing, the clock, the price, and a doorbell, the waste and a hall
   that only their name or icon tells. Ten countries, and Sweden as it always was. No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('./lamp-home.mjs');
const W = '../custom_components/windowlit/www/windowlit/', F = new URL(W + 'fn/', import.meta.url), at = (f) => import(W + 'fn/' + f), was = globalThis.fetch;
globalThis.fetch = async (u) => (String(u).includes('/names/') ? new Response(fs.readFileSync(new URL('names/' + String(u).split('/names/')[1].split('?')[0], F))) : was(u));
const L = await at('land-sizes.js'), { groundNumber } = await at('land.js'), N = await at('storey-name.js'), { hhmm, lang } = await at('lang.js'), { tim } = await at('ui/kurva.js'), P = await at('system/price-list.js'), { kronor } = await at('lang-terms.js');
const { loadNames } = await at('home-words.js'), { ringsByName, wasteByName } = await at('signs-by-name.js'), { bells } = await at('away.js'), { wasteDay } = await at('idle-bin.js'), { NEEDS } = await at('feature-needs.js'), { frontDoor } = await at('outer-doors.js');
const { OPENING_STD } = await at('opening-type.js'), B = await at('planbuild.js'), { betweenRooms } = await at('opening-styles.js'), { startPlan } = await at('multi-house.js'), { rows } = await at('measure-guide.js'), { areaRows, planOf } = await at('plan-from-areas.js');
const T = JSON.parse(fs.readFileSync(new URL('catalog.json', F), 'utf8')).types, door = OPENING_STD.door;
const home = (country, language = 'en', currency = 'EUR', more = {}) => ({ language, locale: { language, time_format: 'language' }, config: { country, currency, unit_system: {} }, states: {}, entities: {}, devices: {}, areas: {}, ...more });
const size = (h, k) => L.sizeHere(h, k, T[k].m).join('x'), out = (h, between) => { const s = L.openingHere(h, 'door', door, between); return `${s.width}x${s.height}`; };

//        language, currency, floors,  figures, clock,     bed,              door between rooms, outer door, ceiling, price sensor -> what one kWh is counted in
const TEN = {
  US: ['en', 'USD', 2, '1 2', '02:05 pm', '152x213x100', '0.81x2.03', '0.91x2.03', 2.44, 'USD/kWh', 'USD'],
  CA: ['en', 'CAD', 2, '1 2', '02:05 pm', '152x213x100', '0.81x2.03', '0.91x2.03', 2.44, '¢/kWh', 'CAD'],
  GB: ['en-GB', 'GBP', 1, '0 1', '14:05', '135x200x100', '0.76x1.98', '0.9x2.1', 2.4, 'p/kWh', 'GBP'],
  DE: ['de', 'EUR', 1, '0 1', '14:05', '180x210x100', '0.86x1.99', '0.9x2.1', 2.4, 'ct/kWh', 'EUR'],
  FR: ['fr', 'EUR', 1, '0 1', '14:05', '140x200x100', '0.73x2.04', '0.9x2.1', 2.5, '€/kWh', 'EUR'],
  ES: ['es', 'EUR', 1, '0 1', '14:05', '150x200x100', '0.83x2.03', '0.9x2.1', 2.5, '€/kWh', 'EUR'],
  IT: ['it', 'EUR', 1, '0 1', '14:05', '160x200x100', '0.8x2.1', '0.9x2.1', 2.7, '€/kWh', 'EUR'],
  NL: ['nl', 'EUR', 1, '0 1', '14:05', '160x210x100', '0.9x2.1', '0.9x2.1', 2.6, 'EUR/kWh', 'EUR'],
  NO: ['nb', 'NOK', 2, '1 2', '14:05', '180x210x100', '0.9x2.1', '0.9x2.1', 2.4, 'NOK/kWh', 'NOK'],
  AU: ['en', 'AUD', 1, '0 1', '02:05 pm', '153x213x100', '0.82x2.04', '0.9x2.1', 2.4, 'AUD/kWh', 'AUD'],
  SE: ['sv', 'SEK', 2, '1 2', '14.05', '160x210x100', '0.9x2.1', '0.9x2.1', 2.4, 'öre/kWh', 'SEK'],
};
const two = { room: [0, 1].map((s) => ({ id: 'r' + s, storey: s, y: s * 2.7, box: [0, 0, 1, 1] })) };
for (const [land, [l, cur, above, figures, clock, bed, between, outer, ceiling, unit, money]] of Object.entries(TEN)) test(`${land}: floors, clock, sizes and price`, () => {
  const h = home(land, l, cur), name = N.storeyNames(two, h, (s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => v[k])); lang(h);
  assert.deepEqual([name(0), name(1)], ['Ground floor', 'Floor ' + above]); assert.equal([0, 1].map((i) => N.storeyFigure(two, i, h)).join(' '), figures);
  assert.equal(hhmm(h, new Date(2026, 11, 30, 14, 5)).replace(/\u202f|\u00a0/g, ' ').toLowerCase(), clock);
  assert.match(tim(new Date(2026, 11, 30, 14).getTime()), clock.endsWith('pm') ? /^2.pm$/i : /^14$/);   // the hours of the prices and of the cheapest electricity
  assert.equal(size(h, 'bed'), bed); assert.equal(out(h, true), between); assert.equal(out(h, false), outer); assert.equal(L.ceilingHere(h), ceiling);
  assert.equal(P.priceUnit(h, { entity_id: 'sensor.p', state: '1', attributes: { unit_of_measurement: unit } }).unit, money);
  assert.equal(kronor(unit, cur)?.minor, { NO: 'øre' }[land]);   // öre and øre are never said of pounds
});

test('the machines are larger in North America, and only the listed things differ', () => {
  for (const c of ['US', 'CA']) assert.deepEqual(['stove', 'fridge', 'washer', 'dryer', 'dishwasher'].map((k) => size(home(c), k)), ['76x68.5x91', '76x73.5x170', '68.5x84x99', '68.5x84x99', '61x61x89']);
  const as = (h) => Object.keys(T).filter((k) => T[k].m && L.sizeHere(h, k, T[k].m).join() !== T[k].m.join());
  assert.deepEqual(as(home('US')).sort(), ['bed', 'dishwasher', 'dryer', 'fridge', 'stove', 'washer']); assert.deepEqual(as(home('DE')), ['bed']);
  for (const h of [home('SE', 'sv'), home(undefined), home('XX'), {}, null]) { L.sizeHere(home('SE', 'sv'), 'bed', T.bed.m); lang(home('SE', 'sv')); assert.deepEqual(as(h), []); }
});
test('a size is a list of its own, and the catalogue is never changed', () => {
  const before = JSON.stringify(T), h = home('US'), a = L.sizeHere(h, 'bed', T.bed.m); a[0] = 1; assert.equal(size(h, 'bed'), '152x213x100');
  const t = L.typesHere(h, T); assert.notEqual(t, T); assert.equal(L.typesHere(h, T), t); assert.deepEqual(t.bed.m, [152, 213, 100]); assert.equal(t.sofa, T.sofa); assert.equal(L.typesHere(home('SE'), T), T); assert.equal(JSON.stringify(T), before);
});
test('a door between two rooms and an outer door', () => {
  const p = B.normPlan({ wallList: [...[[0, 0], [8, 0], [8, 6], [0, 6]].map((a, i, l) => ({ id: 'v' + i, a, b: l[(i + 1) % 4], t: 0.2, storey: 0 })), { id: 'i', a: [4, 0], b: [4, 6], t: 0.12, storey: 0 }], room: [['a', 0], ['b', 4]].map(([id, x]) => ({ id, nameLabel: id, storey: 0, p: [[x, 0], [x + 4, 0], [x + 4, 6], [x, 6]] })) }), w = (id) => p.wallList.find((q) => q.id === id);
  assert.equal(betweenRooms(p, w('i'), 3), true); assert.equal(betweenRooms(p, w('v0'), 2), false); assert.equal(betweenRooms({ ...p, room: [] }, w('i'), 3), false);
  for (const t of Object.keys(OPENING_STD)) if (t !== 'door') for (const c of Object.keys(TEN)) assert.equal(L.openingHere(home(c), t, OPENING_STD[t], true), OPENING_STD[t], t + c);
});
test('what is read keeps its size: a door and a drawing without measures are as before in every country', () => {
  for (const c of Object.keys(TEN)) { lang(home(c)); const p = B.normPlan({ wallList: [{ id: 'a', a: [0, 0], b: [5, 0], t: 0.1, storey: 0 }], openings: [{ id: 'o', wall: 'a', type: 'door', pos: 2 }] }), o = p.openings[0]; assert.deepEqual([o.width, o.height, p.ceilHeight, B.normPlan(null).ceilHeight], [0.9, 2.1, 2.4, 2.4], c); }
});
test('only a drawing that nobody has begun gets the ceiling of the country', () => {
  const it = home('IT', 'it'), empty = B.normPlan(null), p = L.beginHere(it, empty, null); assert.equal(p.ceilHeight, 2.7); assert.equal(p.bodyList[0].ceilHeight, 2.7); assert.equal(empty.ceilHeight, 2.4);
  assert.deepEqual(B.normPlan(JSON.parse(JSON.stringify(p))).bodyList[0].ceilHeight, 2.7);
  assert.equal(L.beginHere(it, empty, { v: 1, north: 10 }), empty); assert.equal(L.beginHere(home('SE', 'sv'), empty, null), empty); assert.equal(L.beginHere(it, empty, {}).ceilHeight, 2.7);
  const drawn = { ...empty, wallList: [{}] }; assert.equal(L.beginHere(it, drawn, null), drawn);
  assert.equal(startPlan('Cabin', home('US')).ceilHeight, 2.44); assert.deepEqual([startPlan('Cabin', home('US')).openings[0].width, startPlan('Stuga', home('SE', 'sv')).openings[0].width, startPlan('Stuga', home('SE', 'sv')).ceilHeight], [0.91, 0.9, 2.4]);
});
test('the first drawing out of the areas has the ceiling of the country, and still says that it is a guess', () => {
  const h = { ...home('IT', 'it'), floors: { g: { floor_id: 'g', name: 'Terra', level: 0 } }, areas: Object.fromEntries(['Kitchen', 'Bedroom', 'Hall'].map((name, i) => ['a' + i, { area_id: 'a' + i, name, floor_id: 'g' }])) }, r = areaRows(h);
  const d = planOf(r.rows, { ceiling: L.ceilingHere(h) }).bodies[0]; assert.equal(d.ceiling, 2.7); assert.equal(d.ceiling_from, 'guess'); assert.equal(planOf(r.rows, {}).bodies[0].ceiling, 2.4);
});
test('the measuring guide asks for a door with the size of the country too', () => {
  const p = (width, height) => ({ ...B.normPlan({ wallList: [{ id: 'a', a: [0, 0], b: [5, 0], t: 0.1, storey: 0 }], openings: [{ id: 'o', wall: 'a', type: 'door', pos: 2, width, height }] }), plot: null }), asks = (h, a, b) => rows(p(a, b), h).some(([id]) => id === 'opp:o');
  assert.ok(asks(home('US'), 0.81, 2.03)); assert.ok(asks(home('US'), 0.9, 2.1)); assert.ok(!asks(home('US'), 0.8, 2)); assert.ok(!asks(home('SE', 'sv'), 0.81, 2.03)); assert.ok(asks(home('SE', 'sv'), 0.9, 2.1));
});

test('a name in Home Assistant goes first, a flat counts its own floors, and a cellar is under the ground', () => {
  const tell = (s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]), h = { ...home('GB', 'en-GB'), floors: { u: { name: 'Floor 2' } }, areas: { x: { area_id: 'x', floor_id: 'u' } } }, d = { ...two, regions: { x: 'r1' } };
  assert.equal(N.storeyNames(d, h, tell)(1), 'Floor 2'); assert.equal(N.storeyNames(d, h, tell)(0), 'Ground floor');
  const flat = { ...two, type: 'apartment', building: { type: 'apartment', tr: 3 } }; assert.deepEqual([N.storeyNames(flat, home('GB'), tell)(0), N.storeyFigure(flat, 0, home('GB')), N.storeyFigure(flat, 1, home('GB'))], ['Floor 1', '1', '2']);
  assert.deepEqual([-2, -1, 0, 1, 2].map((n) => N.plainName(n, tell, home('DE'))), ['Basement 2', 'Basement', 'Ground floor', 'Floor 1', 'Floor 2']);
  assert.deepEqual(['US', 'CA', 'SE', 'NO', 'FI', 'IS', 'JP', 'CL', 'SG', '', 'XX'].map((c) => groundNumber(home(c))), Array(11).fill(1)); assert.equal(groundNumber(home('gb')), 0);
});

// ---------- a doorbell and the waste, by name ----------
const SIGNS = {   // [doorbells], [what is none], [waste], [what is none]
  en: ['US', ['Doorbell', 'Front Door Bell', 'Doorbell pressed'], ['Doorbell battery', 'Silent doorbell', 'Bike bell', 'Doorbell volume', 'Barbell', 'School doorbell', 'Doorbell chime muted'], ['Waste collection', 'Bin day', 'Trash pickup tomorrow'], ['Garbage disposal', 'Waste water pump', 'Trash can lid', 'Missed waste collection', 'Bin full', 'Trash folder']],
  de: ['DE', ['Türklingel', 'Haustürklingel', 'Klingel'], ['Fahrradklingel', 'Klingel Batterie', 'Stumme Klingel', 'Telefon Klingel', 'Klingelton', 'Türkontakt'], ['Müllabfuhr', 'Papierabfuhr morgen', 'Müllabholung'], ['Mülleimer voll', 'Müllbeutel', 'Mühle', 'Abfluss', 'Müllabfuhr verpasst', 'Müllraum Tür']],
  nl: ['NL', ['Deurbel', 'Voordeurbel'], ['Deurbel batterij', 'Fietsbel', 'Stille deurbel', 'Deurbel volume', 'Deur', 'Telefoon deurbel'], ['Afvalinzameling', 'Vuilnisophaaldienst'], ['Afvalbak vol', 'Afvalwater', 'Afvoer', 'Vuil filter', 'Afvalinzameling gemist']],
  da: ['DK', ['Dørklokke', 'Dørklokken'], ['Dørklokke batteri', 'Lydløs dørklokke', 'Cykelklokke', 'Vækkeklokke', 'Dør', 'Telefon dørklokke'], ['Affaldstømning', 'Skraldedag'], ['Affaldsspand fuld', 'Affaldskværn', 'Skraldespand', 'Tømning af pool', 'Affaldstømning aflyst']],
  nb: ['NO', ['Ringeklokke', 'Dørklokke'], ['Ringeklokke batteri', 'Stille ringeklokke', 'Sykkel ringeklokke', 'Vekkerklokke', 'Klokke', 'Ringeklokke volum'], ['Søppeltømming', 'Avfallshenting'], ['Søppelbøtte full', 'Avfallskvern', 'Søppelkasse', 'Avløp', 'Søppeltømming avlyst']],
  fi: ['FI', ['Ovikello'], ['Ovikello paristo', 'Äänetön ovikello', 'Herätyskello', 'Kello', 'Ovi', 'Puhelin ovikello'], ['Jätehuolto', 'Roskien tyhjennys'], ['Roskakori täynnä', 'Jätevesi', 'Jäteastia', 'Roskakaappi', 'Jätehuolto peruttu']],
  fr: ['FR', ['Sonnette', 'Sonnette de la porte', "Sonnette d'entrée"], ['Sonnette batterie', 'Sonnette de vélo', 'Sonnette silencieuse', 'Sonde', 'Timbre', 'Sans sonnette'], ['Collecte des déchets', 'Ramassage des poubelles', 'Collecte du verre'], ['Poubelle pleine', 'Broyeur de déchets', 'Poubelle cuisine', 'Collecte de données', 'Eaux usées']],
  es: ['ES', ['Timbre', 'Timbre de la puerta'], ['Timbre batería', 'Timbre silenciado', 'Sin timbre', 'Teléfono timbre', 'Volumen del timbre bajo', 'Timbre del colegio'], ['Recogida de basura', 'Recogida de papel'], ['Cubo de basura lleno', 'Triturador de basura', 'Aguas residuales', 'Basura cocina', 'Recogida de datos']],
  it: ['IT', ['Campanello', 'Campanello della porta'], ['Campanello batteria', 'Campanello silenzioso', 'Senza campanello', 'Telefono campanello', 'Campana', 'Campanello bicicletta'], ['Raccolta rifiuti', 'Raccolta differenziata', 'Ritiro dei rifiuti'], ['Bidone rifiuti pieno', 'Tritarifiuti', 'Raccolta dati', 'Acque reflue', 'Raccolta rifiuti annullata']],
  pl: ['PL', ['Dzwonek', 'Dzwonek do drzwi'], ['Dzwonek bateria', 'Cichy dzwonek', 'Telefon dzwonek', 'Rowerowy dzwonek', 'Dzwonek głośność', 'Bez dzwonek'], ['Wywóz śmieci', 'Odbiór odpadów'], ['Kosz na śmieci pełny', 'Rozdrabniacz odpadów', 'Śmieci', 'Odbiór paczki', 'Brak wywóz śmieci']],
  sv: ['FI', ['Dörrklocka', 'Ringklocka'], ['Dörrklocka batteri', 'Tyst dörrklocka', 'Väckarklocka', 'Cykel ringklocka', 'Klocka', 'Dörr'], ['Sophämtning', 'Soptömning i morgon'], ['Sopkärl fullt', 'Sopsäck', 'Soptunna', 'Sopkvarn', 'Missad sophämtning']],
  pt: ['PT', ['Campainha'], ['Campainha sem som', 'Telefone campainha', 'Bateria', 'Campainha volume', 'Porta', 'Campainha silenciosa'], ['Recolha de lixo'], ['Lixo cheio', 'Tampa do lixo', 'Lixo aberto', 'Spam', 'Porta']],
};
for (const [l, [land, ring, noRing, waste, noWaste]] of Object.entries(SIGNS)) test(`${l}: a doorbell and the waste by name, and what only looks like them`, async () => {
  const h = home(land, l), e = 'binary_sensor.shelly_input_0', put = (friendly_name, state = 'on', more = {}) => ({ ...h, states: { [e]: { entity_id: e, state, attributes: { friendly_name, ...more } } } }); lang(h); await loadNames(h);
  assert.ok(noRing.length > 4 && noWaste.length > 4);
  for (const n of ring) assert.deepEqual(bells(put(n)).map((b) => b.id), [e], n); for (const n of [...noRing, ...waste]) assert.deepEqual(bells(put(n)), [], n);
  for (const n of waste) { const x = put(n, 'on', { when: '0' }); assert.ok(wasteByName(x, e), n); assert.equal(wasteDay(x, {}, () => 0)?.day, 0, n); assert.ok(NEEDS.bins.has(x), n); }
  for (const n of [...noWaste, ...ring]) { assert.ok(!wasteByName(put(n), e), n); assert.ok(!NEEDS.bins.has(put(n)), n); }
  assert.equal(wasteDay(put(waste[0], 'off'), {}, () => 0), null);
});
test('a word of another language, a class, a key or a setting is no doorbell', () => {
  const e = 'binary_sensor.x', put = (h, friendly_name, a = {}, r = {}) => ({ ...h, entities: { [e]: { entity_id: e, ...r } }, states: { [e]: { state: 'off', attributes: { friendly_name, ...a } } } }), us = home('US'); lang(us);
  assert.ok(ringsByName(put(us, 'Doorbell'), e)); assert.ok(!ringsByName(put(us, 'Timbre'), e)); assert.ok(!ringsByName(put(us, 'Doorbell', { device_class: 'connectivity' }), e));
  assert.ok(!ringsByName(put(us, 'Doorbell', {}, { translation_key: 'online' }), e)); assert.ok(!ringsByName(put(us, 'Doorbell', {}, { entity_category: 'diagnostic' }), e)); assert.ok(ringsByName(put(home('DE'), 'Türklingel'), e));   // English, in Germany
});

// ---------- the hall, by its icon ----------
const wall = (id, a, b) => ({ id, a, b, t: 0.2, storey: 0 }), SQ = [[0, 0], [8, 0], [8, 6], [0, 6]];
const twoDoors = (left, right) => B.buildHouseEverything(B.normPlan({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, roof: 'flat', wallList: [...SQ.map((a, i) => wall('v' + i, a, SQ[(i + 1) % 4])), wall('i', [4, 0], [4, 6])],
  room: [[left, 0, 'a'], [right, 4, 'b']].map(([nameLabel, x, id]) => ({ id, nameLabel, storey: 0, area_id: 'area_' + id, p: [[x, 0], [x + 4, 0], [x + 4, 6], [x, 6]] })), openings: [['d1', 'v3', 3], ['d2', 'v1', 3]].map(([id, w, pos]) => ({ id, wall: w, type: 'door', pos, width: 0.9, height: 2.1 })) }), {});
const front = (d, h, icons) => frontDoor({ _data: d, _config: {}, _hass: { ...h, areas: Object.fromEntries(Object.entries(icons).map(([a, icon]) => ['area_' + a, { area_id: 'area_' + a, icon }])) } });
test('the front door is the one in the room with the icon of a hall, when no name says it', async () => {
  const h = home('HR', 'hr'), d = await twoDoors('Predsoblje', 'Dnevni boravak'); lang(h); await loadNames(h);
  for (const [a, n] of [['a', 'dorr_d1'], ['b', 'dorr_d2']]) { const o = front(d, h, { [a]: 'mdi:coat-rack' }); assert.equal(o.n, n); assert.equal(o.sure, true); }
  assert.equal(front(d, h, {}).sure, false); assert.equal(front(d, h, { a: 'mdi:door' }).sure, false); assert.equal(front(d, h, { a: 'mdi:coat-rack', b: 'mdi:coat-rack' }).sure, false);
  assert.equal(front(await twoDoors('Entrance', 'X'), h, { b: 'mdi:coat-rack' }).n, 'dorr_d1');   // a name goes first
});

test('a Swedish home reads names and icons as it always did', async () => {
  for (const h of [home('SE', 'sv'), home('SE', 'en'), home(undefined, 'sv')]) {
    lang(h); await loadNames(h); const e = 'binary_sensor.shelly_input_0', x = (friendly_name) => ({ ...h, states: { [e]: { state: 'on', attributes: { friendly_name } } } });
    assert.deepEqual(bells(x('Dörrklocka')), []); assert.equal(wasteDay(x('Sophämtning'), {}, () => 0), null); assert.equal(front(await twoDoors('Rum 1', 'Rum 2'), h, { b: 'mdi:coat-rack' }).sure, false);
    assert.deepEqual(bells({ ...h, states: { 'binary_sensor.front_doorbell': { state: 'off', attributes: {} } } }).map((b) => b.id), ['binary_sensor.front_doorbell']);
  }
});
