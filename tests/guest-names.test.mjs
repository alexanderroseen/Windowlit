// Which switch is the home's own guest mode, in the eleven languages homes are named in, and that the quick card, the 3D card, the screensaver and the dashboard all give the same answer.
// The last test is about the other list of words that was in two places: what tells a presence sensor from a motion sensor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { home, page, clean, ticks, body } from './dashboard-page.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/', at = (f) => import(F + f);
const { guestOn, guestSwitches, guestNote, isGuest, GUESTS } = await at('home-state.js'), { hidesNow, lookAgain, Says } = await at('dashboard-state.js'), { homeStatus } = await at('home-status.js'), { listsOf } = await at('home-lists.js'), atHome = (await at('home.js')).default, { theMode } = await at('idle-row.js');

const list = (s) => s.split(', '), each = (table, f) => { for (const [lang, names] of Object.entries(table)) for (const n of list(names)) f(n, `${lang}: ${n}`); };
/** Home Assistant's own id for a name, as python-slugify writes it. */
const slug = (s) => s.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const S = (friendly_name, state = 'on') => ({ state, attributes: { friendly_name }, last_changed: '2026-12-26T08:00:00.000Z', last_updated: '2026-12-26T08:00:00.000Z' });

const YES = {
  sv: 'Gästläge, Gästläget, Gäster, Gäster hemma, Vi har gäster', en: 'Guest mode, Guests, Guest mode active, Visitor mode, We have guests',
  de: 'Gästemodus, Gäste, Gast-Modus, Gästemodus aktiv, Haus Gästemodus, Gäste im Haus, Besuchsmodus', nl: 'Gastenmodus, Gasten, Logeermodus, Gastenstand, Gasten aanwezig',
  da: 'Gæstetilstand, Gæster, Gæstemodus, Gæster på besøg', no: 'Gjestemodus, Gjester, Gjestemodus på, Gjester hjemme', fi: 'Vierastila, Vieraat, Vieraita kylässä', fr: "Mode invité, Invités, Mode invités activé, Mode visiteurs, Invités à la maison",
  es: 'Modo invitados, Invitados, Modo huéspedes, Huéspedes en casa', it: 'Modalità ospiti, Ospiti, Ospiti in casa, Modo ospite', pl: 'Tryb gościa, Goście, Tryb dla gości, Goście w domu',
};
const NO = {
  sv: 'Gästrum lampa, Gästrummets lampa, Gästtoalettens fläkt, Gästnätets wifi, Gästhus värme', en: 'Guestroom lamp, Guesthouse heating, Guestbook, Gusts, Gust of wind',
  de: 'Gästezimmer Lampe, Gäste-WC Lüfter, Gäste-WLAN, Gästebad Licht, Gast WLAN, Gast Zimmer, Gästehaus, Gäste Haus, Gästemodus WLAN', nl: 'Logeerkamer lamp, Gastentoilet ventilator, Gasten wifi, Gastnetwerk, Gast netwerk, Gastenverblijf',
  da: 'Gæsteværelse lampe, Gæstetoilet ventilator, Gæstenetværk, Gæstehus', no: 'Gjesterom lampe, Gjestetoalett vifte, Gjestenett, Gjester wifi', fi: 'Vierashuone valo, Vieras-WC tuuletin, Vierasverkko, Vierailu lääkärissä',
  fr: "Chambre d'amis lampe, Toilettes invités ventilateur, Wifi invités, Réseau invité, Maison invités", es: 'Cuarto de invitados lámpara, Baño de invitados ventilador, Wifi invitados, Casa de invitados', it: 'Camera ospiti lampada, Bagno ospiti ventola, Wifi ospiti, Rete ospiti, Casa ospiti',
  pl: 'Pokój gościnny lampa, Toaleta dla gości wentylator, Wifi dla gości, Sieć dla gości, Dom gości',
};

test('the guest mode is found in eleven languages, by its id and by the name it shows', () => {
  assert.equal(Object.keys(YES).length, 11);
  each(YES, (n, note) => { assert.ok(guestOn({ ['input_boolean.' + slug(n)]: { state: 'on', attributes: {} } }, {}), 'id of ' + note); assert.ok(guestOn({ 'input_boolean.helper_7': S(n) }, {}), note); assert.ok(!guestOn({ 'input_boolean.helper_7': S(n, 'off') }, {}), 'off: ' + note); });
  assert.ok(isGuest('input_boolean.gastemodus_2')); for (const e of ['light.guest_mode', 'switch.gaste', 'binary_sensor.gasten', 'sensor.guests']) assert.ok(!isGuest(e, 'Guest mode'), e);
});
test('the light, the fan and the wifi of the guests are not the guest mode', () => {
  for (const [lang, names] of Object.entries(NO)) assert.ok(list(names).length >= 2, lang);
  each(NO, (n, note) => { assert.ok(!guestOn({ ['input_boolean.' + slug(n)]: S(n) }, {}), 'id of ' + note); assert.ok(!guestOn({ 'input_boolean.helper_7': S(n) }, {}), note); });
});
/* The Swedish and English ids that were found before the other languages came, also those that are doubtful: somebody can rely on them. */
const WAS = /^input_boolean\.(.*_)?(gast|gaster|gastlage|guest|guests|guest_mode)(_.*)?$/;
test('a Swedish or English id gives the same answer as before', () => {
  const words = 'gast gaster gastlage gastlaget gasten gastrum gastrummet gasttoalett gastnat guest guests guest_mode guestroom guesthouse guesswork party lage'.split(' '), more = ['', 'hemma', 'home', 'wifi', 'lampa', 'rum', 'room_lamp', 'toalett_flakt', 'toilet_fan', 'mode', 'active', 'pa', '2'];
  let n = 0; for (const w of words) for (const m of more) for (const id of new Set([[w, m], [m, w]].map((x) => x.filter(Boolean).join('_')))) { const e = 'input_boolean.' + id; n++; if (WAS.test(e)) assert.ok(isGuest(e), e); else if (isGuest(e)) assert.match(id, /^(hemma_|pa_|home_|active_)?(gastlaget|gasten)(_|$)/, 'found now and not before: ' + e); }
  assert.ok(n > 300); for (const id of ['gast_wifi', 'gast_lampa', 'gast_rum', 'gaster_wifi', 'guest_wifi', 'guest_room_lamp', 'guest_toilet_fan', 'wifi_guest']) assert.ok(isGuest('input_boolean.' + id), 'doubtful, but as before: ' + id);
});

const el = () => ({ style: {}, dataset: {}, hidden: false, innerHTML: '', setAttribute() {}, append() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], classList: { toggle() {}, add() {}, remove() {} } });
/** The 3D card's own row about who is home. */
function row3d(h, c = {}) {
  const k = { _config: c, _hass: h, _hassLive: h, _scen: {}, _ambient: {}, dataset: { design: '1' }, shadowRoot: null, isAdmin: () => true, _ovRow: el, _entRoom: () => null, _roomGroup: {}, _floorAssign() {}, _now: () => Date.now(), _data: { entityList: {}, roomGroups: [], room: [], openings: [], planItems: {} } };
  const o = Object.assign(Object.create(atHome), { k, rad: el(), left() {}, glow() {} }); o.update(h); return /guests/i.test(o.html);
}
const LOCK = { 'lock.front': ['unlocked', { friendly_name: 'Front door' }], 'person.eva': ['home', { friendly_name: 'Eva' }] };
const saver = (h, V = {}) => { const v = Object.assign(V, { k: { _hass: h, _config: {}, _fn: null }, cctvList: [] }); v.say = (v.teller ||= new Says()).take(h); return !/Front door/.test(JSON.stringify(theMode(v) || {})); };
const all = (h, was = '') => ({ quick: / \+ guests/.test(homeStatus(h, {})[0].text), card3d: row3d(h), saver: saver(h), dashboard: hidesNow(h, {}, was) === 'guest' });
const SAME = (on) => ({ quick: on, card3d: on, saver: on, dashboard: on });

test('the quick card, the 3D card, the screensaver and the dashboard give the same answer', () => {
  each(YES, (n, note) => { lookAgain(); assert.deepEqual(all(home({ ...LOCK, 'input_boolean.helper_7': ['on', { friendly_name: n }] })), SAME(true), note); lookAgain(); assert.deepEqual(all(home({ ...LOCK, 'input_boolean.helper_7': ['off', { friendly_name: n }] })), SAME(false), 'off: ' + note); });
  each(NO, (n, note) => { lookAgain(); assert.deepEqual(all(home({ ...LOCK, ['input_boolean.' + slug(n)]: ['on', { friendly_name: n }] })), SAME(false), note); });
});
test('it is seen at the first change, also after a restart when only the registry has the name', () => {
  const REG = { entities: { 'input_boolean.helper_7': { entity_id: 'input_boolean.helper_7', name: 'Gästemodus' } } }, base = home({ ...LOCK }, REG), next = (states) => ({ ...base, states: { ...base.states, ...states } }), e = 'input_boolean.helper_7';
  lookAgain(); assert.deepEqual(all(next({ [e]: S('Gästemodus', 'off') })), SAME(false)); assert.deepEqual(all(next({ [e]: S('Gästemodus') })), SAME(true), 'the first change');
  const V = {}; assert.ok(saver(next({ [e]: S('Gästemodus') }), V)); const quiet = next({ [e]: { state: 'unavailable', attributes: {} } });
  assert.equal(hidesNow(quiet, {}, 'guest'), 'guest', 'no answer yet: nothing is shown'); assert.ok(saver(quiet, V)); assert.deepEqual(all(next({ [e]: S('Gästemodus') }), 'guest'), SAME(true), 'back');
  lookAgain(); assert.equal(hidesNow(base, {}), ''); assert.equal(hidesNow(next({ [e]: S('Gästemodus') }), {}), 'guest', 'the switch came after everything else, at the same moment');
});
test('a switch that gets another name is heard, or is not heard any more, at once in the 3D card', () => {
  const h0 = home({ 'input_boolean.helper_7': ['on', { friendly_name: 'Party' }] }), h = (n) => ({ ...h0, states: { ...h0.states, 'input_boolean.helper_7': S(n) } }), on = (x) => guestOn(x.states, {}, listsOf(x).of(GUESTS));
  assert.equal(on(h0), false); assert.equal(on(h('Ospiti')), true); assert.equal(on(h('Party')), false);
});
test('one that somebody has chosen goes before every name, and turned off is turned off', () => {
  const st = { 'input_boolean.party': S('Party', 'off'), 'input_boolean.guest_mode': S('Guest mode') };
  assert.equal(guestOn(st, { guest: 'input_boolean.party' }), false); assert.equal(guestOn(st, { guest_ent: 'input_boolean.party' }), false); assert.equal(guestOn(st, { vila_guest: false }), false); assert.equal(guestOn(st, {}), true); assert.deepEqual(guestSwitches(st), ['input_boolean.guest_mode']);
});

test('the settings say which switch was found, or that there is none, and follow the home', async () => {
  const none = home(), gast = home({ 'input_boolean.helper_7': ['off', { friendly_name: 'Gästemodus' }] });
  assert.match(guestNote(none, {}), /^No switch for guests was found/); assert.equal(guestNote(gast, {}), 'Found in your home: Gästemodus'); assert.equal(guestNote(gast, { guest: 'input_boolean.party' }), ''); assert.match(guestNote(gast, { vila_guest: false }), /turned off/); assert.match(guestNote(null, null), /^No switch/);
  await at('dashboard-editor.js'); const e = document.createElement('windowlit-dashboard-editor'); let got = null; e.addEventListener('config-changed', (ev) => { got = ev.detail.config; }); e.setConfig({ type: 'x' }); e.hass = none; body.appendChild(e); await ticks();
  const line = () => e.shadowRoot.querySelectorAll('[role=status]').find((p) => /switch for guests|Found in|turned off/.test(p.textContent) && !p.hidden); assert.match(line().textContent, /^No switch for guests was found, so nothing is hidden/);
  e.hass = gast; assert.equal(line().textContent, 'Found in your home: Gästemodus', 'made while the settings are open');
  e.forms.get('guest')._heard({ stopPropagation() {}, detail: { value: { v: 'input_boolean.party' } } }); assert.equal(got.guest, 'input_boolean.party'); assert.equal(line(), undefined, 'chosen: the field says it'); clean();
});

test('a presence sensor reaches equally far in the picture and in the coverage, in eleven languages', async () => {
  const { coneFor } = await at('sensor-places.js'), { touchSensors } = await at('motion-coverage.js');
  const k = (mesh) => ({ _entRoom: () => 'r', _entPoint: () => null, _entMesh: new Map(mesh ? [mesh] : []) }), cover = (id, dc, model, mesh) => touchSensors(k(mesh), { states: { [id]: { state: 'on', attributes: { device_class: dc } } }, entities: { [id]: { device_id: 'd' } }, devices: { d: { model } } })[0];
  const RADAR = 'hall_narvaro, kitchen_presence, kitchen_radar, flur_prasenz, flur_anwesenheit, hal_aanwezigheid, gang_tilstedevaerelse, gang_tilstedevaerelse_2, stue_tilstedevarelse, eteinen_lasnaolo, salon_presence, salon_presencia, salone_presenza, salon_obecnosc, hall_mmwave, hall_fp2';
  for (const n of list(RADAR)) { const id = 'binary_sensor.' + n, a = coneFor(id, 'occupancy'), b = cover(id, 'occupancy'); assert.deepEqual(a, { angle: 120, range: 5, type: 'presence' }, n); assert.deepEqual({ angle: b.angle, range: b.range, type: b.type }, a, n); }
  for (const n of ['hall_rorelse', 'hall_motion', 'flur_bewegung', 'gang_beweging', 'gang_bevaegelse', 'gang_bevegelse', 'eteinen_liike', 'salon_mouvement', 'salon_movimiento', 'salone_movimento', 'salon_ruch']) { const id = 'binary_sensor.' + n, a = coneFor(id, 'motion'), b = cover(id, 'motion'); assert.deepEqual(a, { angle: 110, range: 7, type: 'motion' }, n); assert.deepEqual({ angle: b.angle, range: b.range, type: b.type }, a, n); }
  assert.equal(cover('binary_sensor.hall', 'occupancy', 'mmWave Sensor').range, 5, 'the model says it'); assert.equal(coneFor('binary_sensor.hall', 'occupancy', 'mmWave Sensor').range, 5); assert.equal(cover('binary_sensor.hall', 'presence').range, 5);
  const own = cover('binary_sensor.hall_radar', 'occupancy', '', ['binary_sensor.hall_radar', { userData: { p: { aimDir: 90 }, place: 'saved', cone: { range: 3, angle: 60 } } }]); assert.deepEqual([own.range, own.angle, own.aimDir], [3, 60, 90], 'what somebody has set stays');
});

test('the settings of the 3D card say which switch for guests was found', async () => {
  const { panel } = await at('idle-choice.js'), draw = async (states, saved = {}) => { const el = { innerHTML: '', addEventListener() {}, querySelector: () => null }; await panel({ k: { isAdmin: () => true, _hass: { language: 'en', states, config: {}, entities: {} }, _config: {}, _readOut: async () => saved }, slopeDir: (id, name, html) => html }, el); return el.innerHTML; };
  const S = { 'input_boolean.guest_mode': { entity_id: 'input_boolean.guest_mode', state: 'off', attributes: { friendly_name: 'Gästemodus <b>' } } };
  assert.match(await draw(S), /Found in your home: Gästemodus &lt;b&gt;/); assert.match(await draw({}), /No switch for guests was found/);
});
