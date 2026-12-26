import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Rules that go by what a thing is called: the same in a home with Swedish names, with English ones, and with things from the catalogue.
const W = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), els = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => els[n], define: (n, t) => { els[n] = t; } };
globalThis.document ??= { hidden: false, addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {}, getContext: () => ({}) }), querySelector: () => null };
const { Methods } = await import(new URL('lock.js', W)), { zbHeight } = await import(new URL('zigbee3d.js', W)), { thingIn } = await import(new URL('name-words.js', W));
const TYPES = JSON.parse(readFileSync(new URL('catalog.json', W), 'utf8')).types, shelf = (...s) => Object.keys(TYPES).filter((t) => s.includes(TYPES[t].shelf)), list = (s) => s.trim().split(/,\s*|\s+/);

/* Both stand in the same place, half a metre into each other. A name with an underscore is a thing of an imported house, the others are types of the catalogue. */
const box = { x1: -0.5, x2: 0.5, y1: 0, y2: 0.7, z1: -0.5, z2: 0.5 }, size = { x: 0.3, z: 0, b: 0.5, d: 0.5, y1: 0, y2: 0.8, aimDir: 0 };
function hits(mine, other, wall = null, how = 'layer') {
  const old = (n) => n.includes('_'), n = other && (old(other) ? other : 'fm_other01'), k = Object.create(Methods.prototype), things = other && !old(other) ? { [n]: { type: other } } : {};
  const draft = old(mine) ? { id: mine, type: 'modelRef', modelRef: mine } : { id: 'fm_mine0001', type: mine };
  return Object.assign(k, { _scen: {}, _data: { planItems: how === 'drawn' ? things : {} }, _fmActive: { draft, layer: () => (how === 'layer' ? things : {}), furnish: { measure: () => size } }, _handOthers: () => (n ? [{ n, ...box }] : []), _finStraight: () => wall })._collisions();
}
const free = (a, b) => { for (const how of ['layer', 'drawn']) { assert.deepEqual(hits(a, b, null, how), [], `${a} and ${b}`); assert.deepEqual(hits(b, a, null, how), [], `${b} and ${a}`); } };
const inWay = (a, b) => { assert.equal(hits(a, b).length, 1, `${a} and ${b}`); assert.equal(hits(b, a).length, 1, `${b} and ${a}`); };

test('a chair under the table and a curtain behind the sofa are not in the way', () => {
  free('chair', 'diningTable'); free('officechair', 'desk'); free('pouffe', 'coffeeTable'); free('wheelchair', 'roundLegTable'); free('foldingChair', 'plankGardenTable'); free('curtain', 'sofa'); free('rug', 'bed'); free('panelCurtainTrack', 'dresser');
  free('mobel_matsal_stol_0', 'diningTable'); free('chair', 'mobel_matsal_bord'); free('mobel_gardin_mio_v', 'sofa'); free('mobel_matta_kok', 'chair');
});
test('what is no seat, no table and no cloth is in the way as before', () => {
  for (const lamp of ['tableLamp', 'wallTablet', 'tableSpeaker', 'tableSaw', 'billiardTable', 'birdTable', 'changingtable']) inWay('chair', lamp);
  inWay('sofa', 'diningTable'); inWay('armchair', 'coffeeTable'); inWay('chair', 'chair'); inWay('diningTable', 'desk'); inWay('chair', 'sofa'); inWay('bed', 'dresser'); inWay('stairLiftLeft', 'desk'); inWay('toolBoard', 'chair');
});
test('a chair against the wall still says so, and a curtain by the wall does not', () => {
  assert.deepEqual(hits('chair', 'diningTable', 0.1), ['the wall']); assert.deepEqual(hits('chair', null, 0.1), ['the wall']); assert.deepEqual(hits('mobel_matsal_stol_0', null, 0.1), ['the wall']); assert.deepEqual(hits('chair', null, 0.25), []);
  assert.deepEqual(hits('curtain', null, 0.1), []); assert.deepEqual(hits('mobel_gardin_mio_v', null, 0.1), []);
});
test('the names of an imported Swedish house give the same answers as before', () => {
  const SIT = /stol|pall/, TABLE = /bord/, NOT = /matta|golvskydd|gardin|plattor|utekok_golv|stigplatta/;
  const names = list('mobel_matsal_stol_0 mobel_relax_pall_1 mobel_kontor_datorstol mobel_kontor_fotpall mobel_wc_stol mobel_matsal_bord mobel_kontor_skrivbord mobel_sovrum_nattduksbord mobel_mio_barnbord grill_bord mobel_tv_soffa_n dack_altan_mobel_lounge_fatolj_0 mobel_hall_byra mobel_kok_ugn mobel_golvlampa mobel_matta_kok mobel_kontor_golvskydd mobel_gardin_sovrum_rulle mobel_bad_draperi mobel_hall_puff mobel_entre_bank');
  for (const a of names) for (const b of names) if (a !== b) assert.equal(hits(a, b).length, NOT.test(a) || NOT.test(b) || (SIT.test(a) && TABLE.test(b)) || (TABLE.test(a) && SIT.test(b)) ? 0 : 1, `${a} and ${b}`);
});
/* A new thing on one of these shelves has to be one of the kinds in lock.js, or stand here. */
test('everything on the shelves for seats, tables and textiles has its kind', () => {
  const IN_WAY = list('sofa chaiseSofa looseCushionSofa familySofa cornerSofaLeft cornerSofaRight chaiseSofaLeft chaiseSofaRight sofaBed beanBag armchair ropeWingChair rockingChair massageChair');
  const kind = (t) => (!hits(t, 'bed').length ? 'cloth' : !hits(t, 'diningTable').length ? 'seat' : !hits(t, 'chair').length ? 'table' : 'in the way');
  for (const t of shelf('textiles')) assert.equal(kind(t), 'cloth', t);
  for (const t of shelf('sofas')) assert.equal(kind(t), IN_WAY.includes(t) ? 'in the way' : 'seat', t);
  for (const t of shelf('tables')) assert.equal(kind(t), /chair|stool|bench/i.test(t) ? 'seat' : 'table', t);
  for (const t of shelf('office', 'beds', 'gardenFurniture')) if (/desk$|desk[A-Z]|bureau|Table$/i.test(t) && !/^(kidsPicnicTable|drawerNightTable)$/.test(t)) assert.equal(kind(t), 'table', t);
  const lock = readFileSync(new URL('lock.js', W), 'utf8'), named = [...lock.matchAll(/= kinds\([^`]+`([^`]+)`/g)].flatMap((m) => list(m[1]));
  assert.ok(named.length > 55); assert.equal(new Set(named).size, named.length, 'nothing is two kinds'); for (const t of named) assert.ok(TYPES[t], `${t} is in the catalogue`);
});

const each = (type, want, by) => { for (const [lang, names] of Object.entries(by)) for (const n of names.split(', ')) { assert.equal(zbHeight(type, n), want, `${lang}: ${n}`); } };
test('a sensor on a freezer or a letter box, and a strip under a bed, sit where they do in every language', () => {
  each('magnet_large', 1.7, { sv: 'Frys, Frysen, Kylfrys', en: 'Freezer, Freezer door', de: 'Gefrierschrank, Gefriertruhe, Gefrierschranktür', nl: 'Vriezer, Diepvries, Vrieskist', da: 'Fryser, Kummefryser', no: 'Fryser, Fryseskap', fi: 'Pakastin, Pakastimen ovi', fr: 'Congélateur, Porte du congélateur', es: 'Congelador', it: 'Congelatore', pl: 'Zamrażarka' });
  each('magnet_aqara', 1, { sv: 'Postlåda, Postlådan', en: 'Mailbox, Mail box, Letterbox', de: 'Briefkasten, Briefkastenklappe', nl: 'Brievenbus', da: 'Postkasse', no: 'Postkasse, Postkassen', fi: 'Postilaatikko', fr: 'Boîte aux lettres', es: 'Buzón', it: 'Cassetta delle lettere', pl: 'Skrzynka na listy' });
  each('ledStrip', 0.2, { sv: 'Säng, Under sängen', en: 'Bed, Under the bed', de: 'Bett, Unter dem Bett, Doppelbett, Bettkasten', nl: 'Bed, Kinderbed, Tweepersoonsbed', da: 'Seng, Under sengen, Dobbeltseng', no: 'Seng, Køyeseng', fi: 'Sänky, Sängyn alla, Kerrossänky', fr: 'Lit, Sous le lit', es: 'Cama, Debajo de la cama', it: 'Letto, Sotto il letto, Lettino', pl: 'Łóżko, Pod łóżkiem, Łóżeczko' });
});
test('a word inside another word, a room and an outer door are none of them', () => {
  each('magnet_large', 2, { sv: 'Ytterdörr, Fönster, Kylskåp', en: 'Front door, Window, Fridge, Post office, Box room', de: 'Haustür, Kühlschrank, Gefrierraum, Haustür neben dem Gefrierschrank, Briefzentrum', nl: 'Voordeur, Voordeur De Vries, Brievenkamer', da: 'Hoveddør', fi: 'Ulko-ovi', fr: 'Porte à côté du congélateur, Boîte à outils', es: 'Puerta principal', it: 'Cassetta attrezzi', pl: 'Drzwi wejściowe' });
  each('ledStrip', 0.9, { sv: 'Köksbänk, Sovrum', en: 'Bedroom, Kitchen counter, Kids bedroom', de: 'Blumenbeet, Schlafzimmer, Bettina', nl: 'Slaapkamer', da: 'Soveværelse, Messeng', no: 'Soverom', fi: 'Makuuhuone, Sänkykamari', fr: 'Litière, Chambre, Élite', es: 'Camarote, Dormitorio, Camara', it: 'Camera da letto, Lettore, Zona letto', pl: 'Sypialnia, Łożysko' });
});
test('Swedish and English names keep their heights, and what somebody has placed is not moved', () => {
  for (const [type, name, h] of [['ledStrip', 'Bakom soffan', 0.45], ['ledStrip', 'TV bench', 0.45], ['ledStrip', 'Spegel', 1.6], ['ledStrip', 'Kitchen cabinet', 1.6], ['ledStrip', 'Slinga', 0.9], ['magnet_large', 'Garage', 2], ['motion_pir', 'Freezer', 2.2], ['plug_circular', 'Frys', 0.3], ['leak', 'Vriezer', 0.01]]) for (const placed of [false, true]) assert.equal(zbHeight(type, name, placed), h, name);
  for (const [type, name, h] of [['magnet_large', 'Frys', 1.7], ['magnet_large', 'Mailbox', 1], ['ledStrip', 'Säng', 0.2]]) assert.equal(zbHeight(type, name, true), h, name);
  for (const name of ['Brevlåda', 'Paketbox', 'Parcel box']) { assert.equal(zbHeight('magnet_large', name), 1, `${name}: a letter box too, since name-words.js is read`); assert.equal(zbHeight('magnet_large', name, true), 2, name); }
  for (const [type, name, h] of [['magnet_large', 'Gefrierschrank', 2], ['magnet_large', 'Briefkasten', 2], ['ledStrip', 'Bett', 0.9]]) assert.equal(zbHeight(type, name, true), h, `${name}, placed without a height of its own`);
});
test('a freezer is still one of the things that are cold', () => { for (const n of list('Freezer Frysen Kylfrys Gefrierschrank Vriezer Pakastin Congélateur Zamrażarka')) { assert.ok(thingIn(n), n); assert.ok(thingIn(n, 'fridge'), n); assert.ok(thingIn(n, 'freezer'), n); } assert.ok(!thingIn('Kühlschrank', 'freezer')); });
