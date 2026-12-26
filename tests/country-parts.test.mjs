/* What the screensaver shows from the start in different countries, and the side of the street the bus keeps to.
   Advent is on where a source says that homes in general light the candles:
   SE https://sv.wikipedia.org/wiki/Adventsljusstake · FI, AX the same page, "en prydnad i många finländska hem" · NO https://snl.no/adventslys · DK https://lex.dk/adventskrans · IS https://is.wikipedia.org/wiki/Aðventukrans
   DE, CH https://ch.wetter.com/news/beliebte-weihnachtsbraeuche-in-deutschland-oesterreich-und-der-schweiz_aid_6afc3a17c51ecc987c0c7a60.html · AT https://www.vienna.at/advent-wreath-christmas-tree-co-the-christmas-habits-of-the-austrians/9105796 (42 % of the homes)
   LU https://luxembourg.public.lu/en/society-and-culture/festivals-and-traditions/christmas-tradition-luxembourg.html · CZ https://www.expats.cz/czech-news/article/candles-cherry-branches-and-devils-a-guide-to-czech-advent-traditions
   SK https://sita.sk/byvaniehrou/prekvapivy-zaciatok-znamej-tradicie-prvy-adventny-veniec-vznikol-z-kolesa-voza-poznate-jeho-pribeh/ · SI https://www.24ur.com/novice/slovenija/na-adventnih-vencih-bo-zagorela-prva-od-stirih-svec.html
   HR https://tportal.hr/vijesti/clanak/od-sadnje-psenice-do-posta-evo-hrvatskih-bozicnih-obicaja-20261224 · HU https://www.hungarianconservative.com/articles/culture_society/advent_history_tradition_coming-of-the-lord_christianity_symbolism/
   PL https://www.se.pl/warszawa/protestanckie-korzenie-polskich-tradycji-adwentowych-skad-wziely-sie-choinka-wieniec-i-kalendarz-aa-geDi-JqQK-wMS8.html · EE https://estonianworld.com/life/christmas-customs-estonia/ */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), load = (f) => import(new URL(f, base));
const { ON, USUAL, partOn } = await load('part-on.js'), { partField } = await load('parts.js'), { default: I } = await load('idle-info.js'), { default: BUS, keepsTo } = await load('bus.js');
const home = (country, language = 'en') => ({ config: { country }, language, states: {} });
const day = (h, c = {}, d = new Date(2026, 11, 6, 12)) => I.day.call({ iC: 1, k: { _config: c, _hass: h } }, d, {});
const COMMON = ['AT', 'AX', 'CH', 'CZ', 'DE', 'DK', 'EE', 'FI', 'HR', 'HU', 'IS', 'LU', 'NO', 'PL', 'SE', 'SI', 'SK'], NOT = ['US', 'JP', 'TR', 'AU', 'SA', 'IL', 'IN', 'GB', 'GR', 'FR'];

test('Advent is on from the start only where homes light the candles', () => {
  assert.deepEqual([...USUAL.advent].sort(), COMMON);
  for (const land of COMMON) assert.match(day(home(land)), /2nd Sunday of Advent/, land);
  for (const land of NOT) assert.doesNotMatch(day(home(land)), /Advent/, land);
  assert.equal(partOn({}, 'advent', home('se')), true, 'small letters too');
});
test('what somebody has chosen always applies, in every country', () => {
  for (const land of [...COMMON, ...NOT, null]) {
    assert.match(day(home(land), { vila_advent: true }), /Advent/, land); assert.doesNotMatch(day(home(land), { vila_advent: false }), /Advent/, land);
  }
});
test('a home without a country is as before', () => {
  for (const h of [home(null), home(undefined, 'sv'), home(''), { states: {} }, undefined]) assert.equal(partOn({}, 'advent', h), true);
});
test('no other part goes by the country, and Sweden has all it had', () => {
  assert.deepEqual(Object.keys(USUAL), ['advent']);
  for (const id of ON) { assert.equal(partOn({}, id, home('SE')), true, id); assert.equal(partOn({}, id), true, id); if (id !== 'advent') assert.equal(partOn({}, id, home('JP')), true, id); }
});
test('the settings do not say that Advent is on by default', () => {
  const help = Object.fromEntries(partField().turnedOn.map((f) => [f[0], f[5]]));
  assert.doesNotMatch(help.vila_advent, /Default/); assert.match(help.vila_advent, /countries/); assert.match(help.vila_weather, /Default: on\.$/); assert.match(help.vila_vecka, /Default: off\.$/);
});
test('the bus keeps to the side of the street that the country drives on', () => {
  const at = (land) => { const bus = { position: { set(...p) { this.p = p; } }, rotation: {}, userData: { lamps: [], nm: [] } }; BUS.putAt.call({ way: keepsTo(home(land)), k: { _data: {}, _config: {} } }, 5, { p: [{ x: 0, y: 0 }, { x: 10, y: 0 }], s: [0, 10], bus }); return bus.position.p; };
  for (const land of ['SE', 'US', 'TR', 'DE', null]) assert.deepEqual(at(land), [5, -0.12, 1.7], String(land));   // it drives along x: z is to the right
  for (const land of ['JP', 'AU', 'GB', 'IE', 'NZ', 'IN', 'ZA']) assert.deepEqual(at(land), [5, -0.12, -1.7], land);
});
test('the doors of the bus are towards the pavement', () => {
  globalThis.document ??= {}; document.createElement = () => ({ getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) });
  const doors = (land) => BUS.buildBus.call({ way: keepsTo(home(land)), k: { _config: {}, _level: {} } }).children.filter((o) => o.geometry.parameters.height === 2.35).map((o) => Math.sign(o.position.z));
  assert.deepEqual(doors('SE'), [1, 1]); assert.deepEqual(doors('JP'), [-1, -1]);
});
