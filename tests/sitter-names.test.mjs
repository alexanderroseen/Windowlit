// Which switch is the home's own babysitter mode, in the eleven languages of the guest mode (guest-names.test.mjs), by the same rules; what is only named after the babysitter is not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { home } from './dashboard-page.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/', at = (f) => import(F + f);
const { isSitter, sitterOn, isGuest, GUESTS } = await at('home-state.js'), { hidesNow, hidesSince, lookAgain, Says } = await at('dashboard-state.js'), { listsOf } = await at('home-lists.js');
const list = (s) => s.split(', '), each = (table, f) => { for (const [lang, names] of Object.entries(table)) for (const n of list(names)) f(n, `${lang}: ${n}`); };
/** Home Assistant's own id for a name, as python-slugify writes it. */
const slug = (s) => s.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const S = (friendly_name, state = 'on') => ({ state, attributes: friendly_name ? { friendly_name } : {}, last_changed: '2026-12-26T08:00:00.000Z' }), E = 'input_boolean.helper_7';
const hides = (states, c = {}, was = '', more) => { lookAgain(); return hidesNow({ ...home({}, more), states }, c, was); };

const YES = {
  sv: 'Barnvaktsläge, Barnvaktsläget, Barnvakt, Barnvakt hemma', en: 'Babysitter mode, Babysitter, Baby sitter mode, Babysitting mode, Babysitter here, Nanny mode, Childminder mode',
  de: 'Babysittermodus, Babysitter-Modus, Kindersitter Modus, Babysitter im Haus, Kinderbetreuungsmodus', nl: 'Oppasmodus, Oppas, Babysittermodus, Oppas aanwezig, Kinderoppas modus', da: 'Babysittertilstand, Barnepigemodus, Babysitter hjemme', no: 'Barnevaktmodus, Barnevakt, Barnevakt hjemme, Barnepiketilstand',
  fi: 'Lapsenvahtitila, Lapsenvahti, Lapsenvahti kotona, Lastenvahtitila', fr: "Mode baby-sitter, Mode babysitter, Mode nounou, Mode garde d'enfants, Nounou à la maison", es: 'Modo niñera, Niñera, Modo canguro, Niñera en casa', it: 'Modalità babysitter, Modalità baby sitter, Modo tata, Babysitter in casa', pl: 'Tryb opiekunki, Opiekunka, Tryb niani, Opiekunka w domu',
};
const NO = {
  sv: 'Barnvaktslampa, Barnvaktens rum lampa, Barnvakt wifi, Barnkammare', en: 'Babysitter lamp, Babysitter room light, Babysitter wifi, Baby monitor, Baby mode', de: 'Babysitter Lampe, Babysitterzimmer Licht, Babyphone', nl: 'Oppas lamp, Oppaskamer licht, Oppassen', da: 'Babysitter lampe, Barneværelse', no: 'Barnevakt lampe, Barnerom',
  fi: 'Lapsenvahti valo, Lastenhuone', fr: 'Lampe nounou, Chambre nounou lumière', es: 'Lámpara niñera, Cuarto de la niñera', it: 'Lampada babysitter, Camera tata, Patata', pl: 'Lampa opiekunki, Pokój niani',
};

test('the babysitter mode is found in eleven languages, by its id and by the name it shows, in the 3D card and in the dashboard', () => {
  assert.equal(Object.keys(YES).length, 11);
  each(YES, (n, note) => {
    for (const [e, name] of [['input_boolean.' + slug(n), ''], [E, n]]) { const st = { [e]: S(name) }; assert.ok(sitterOn(st, {}), `${e} of ${note}`); assert.equal(hides(st), 'sitter', note); st[e] = S(name, 'off'); assert.ok(!sitterOn(st, {}), note); assert.equal(hides(st), '', note); }
    assert.ok(!isGuest(E, n), 'not the guests: ' + note);
  });
  for (const n of ['barnvaktslage', 'babysitter', 'babysitter_mode', 'babysittermodus', 'mode_baby_sitter', 'oppasmodus', 'babysitter_mode_2']) assert.equal(hides({ ['input_boolean.' + n]: S('') }), 'sitter', n);
});
test('a lamp, a wifi or a room named after the babysitter is not the mode', () => {
  assert.equal(Object.keys(NO).length, 11);
  each(NO, (n, note) => { for (const st of [{ ['input_boolean.' + slug(n)]: S('') }, { [E]: S(n) }]) { assert.ok(!sitterOn(st, {}), note); assert.equal(hides(st), '', note); } });
});
test('a lamp, a sensor or a switch with the whole word is not the mode either', () => {
  for (const e of ['light.babysitter', 'binary_sensor.babysitter', 'switch.babysitter_mode', 'sensor.barnvaktslage', 'person.nanny']) { assert.ok(!isSitter(e, 'Babysitter mode'), e); assert.ok(!sitterOn({ [e]: S('Babysitter mode') }, {}), e); assert.equal(hides({ [e]: S('Babysitter mode') }), '', e); }
});
test('the guests are not the babysitter, and with both on the babysitter decides', () => {
  assert.ok(!isSitter(E, 'Guest mode')); assert.ok(!isSitter(E, 'Gäster')); assert.equal(hides({ 'input_boolean.guest_mode': S('') }), 'guest'); assert.equal(hides({ 'input_boolean.guest_mode': S(''), [E]: S('Nanny mode') }), 'sitter');
});
test('one that somebody has chosen goes before every name', () => {
  const st = { 'input_boolean.party': S('Party', 'off'), 'input_boolean.babysitter_mode': S('') }, c = { childGuard_entity: 'input_boolean.party' }; assert.equal(sitterOn(st, c), false); assert.equal(hides(st, c), ''); st['input_boolean.party'] = S('Party'); assert.equal(sitterOn(st, c), true); assert.equal(hides(st, c), 'sitter');
  assert.equal(hides({ 'binary_sensor.nanny': S('Nanny') }, { childGuard_entity: 'binary_sensor.nanny' }), 'sitter'); assert.equal(hides({}, c, 'sitter'), 'sitter', 'the chosen one gives no answer'); assert.equal(hides({ 'input_boolean.party': S('Party', 'off') }, c, 'sitter'), '');
});
test('no answer does not end the mode, turned off does, and one that is gone for good does not hold it', () => {
  const e = 'input_boolean.oppasmodus', REG = { entities: { [e]: { entity_id: e } } };
  assert.equal(hides({ [e]: S('', 'unavailable') }, {}, 'sitter'), 'sitter'); assert.equal(hides({ [e]: S('', 'unavailable') }), ''); assert.equal(hides({ [e]: S('', 'off') }, {}, 'sitter'), ''); assert.equal(hides({}, {}, 'sitter', REG), 'sitter', 'only the registry knows it'); assert.equal(hides({}, {}, 'sitter'), '');
  assert.equal(hides({ 'input_boolean.barnvaktslage': S('', 'off') }, {}, 'sitter', REG), '', 'another one without a state does not keep it on');
});
test('it is heard at the first change, and when it gets another name', () => {
  const h0 = home({ [E]: ['on', { friendly_name: 'Party' }] }), h = (n) => ({ ...h0, states: { ...h0.states, [E]: S(n) } }), on = (x) => sitterOn(x.states, {}, listsOf(x).of(GUESTS)); assert.equal(on(h0), false); assert.equal(on(h('Tata')), true); assert.equal(on(h('Party')), false);
  lookAgain(); const base = home({}); assert.equal(hidesNow(base, {}), ''); assert.equal(hidesNow({ ...base, states: { 'input_boolean.barnvaktslage': S('') } }, {}), 'sitter');
});
test('the screensaver and "show everything here" follow the same switch', () => {
  const h = home({ 'input_boolean.oppasmodus': ['on'] }); lookAgain(); const T = new Says(); T.take(h); assert.equal(T.hides, 'sitter'); lookAgain(); assert.match(hidesSince(h, {}), /^input_boolean\.oppasmodus/);
});
