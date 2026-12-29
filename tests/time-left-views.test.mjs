/* Where the time left is shown: the row and the panel of the 3D card, the screensaver, the feed, the quick card and the dashboard. A home without such a machine looks as before. */
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'Europe/Stockholm';
await import('./dashboard-page.mjs');
const F = '../custom_components/windowlit/www/windowlit/fn/', load = (f) => import(F + f);
const START = Date.parse('2026-12-24T18:15:00+01:00'), MIN = 60e3, iso = (ms) => new Date(ms).toISOString();
mock.timers.enable({ apis: ['Date', 'setInterval'], now: START });
const TEXT = '25 min left, done 18:40';
/* A dishwasher that runs, and an oven whose door sensor is all that is connected in 3D. */
function home({ state = 'run', end = START + 25 * MIN, oven = 'ready', more = {} } = {}) {
  const e = (id, device_id, translation_key, s, attributes = {}) => [id, { entity_id: id, device_id, translation_key, platform: 'home_connect' }, { entity_id: id, state: s, attributes, last_changed: iso(START - 60 * MIN), last_updated: iso(START - 60 * MIN) }];
  const l = [e('sensor.dw_end', 'dw', 'program_finish_time', iso(end), { device_class: 'timestamp', friendly_name: 'Program finish time' }), e('sensor.dw_state', 'dw', 'operation_state', state, { device_class: 'enum', options: ['run', 'finished'], friendly_name: 'Dishwasher' }), e('binary_sensor.dw_door', 'dw', 'door', 'off', { device_class: 'door', friendly_name: 'Dishwasher door' }),
    e('sensor.ov_end', 'ov', 'program_finish_time', iso(START + 5 * MIN), { device_class: 'timestamp' }), e('sensor.ov_state', 'ov', 'operation_state', oven, { device_class: 'enum' }), e('binary_sensor.ov_door', 'ov', 'door', 'off', { device_class: 'door' })];
  return { connected: true, language: 'en', locale: { language: 'en', time_format: '24' }, user: {}, devices: { dw: { name: 'Dishwasher' }, ov: { name: 'Oven' } }, entities: Object.fromEntries(l.map(([id, r]) => [id, r])), states: { ...Object.fromEntries(l.map(([id, , s]) => [id, s])), ...more } };
}
const reset = () => mock.timers.setTime(START), pass = (ms) => { for (let n = 0; n < ms; n += 10e3) mock.timers.tick(10e3); };

test('a tap in 3D: the time for the oven through its door sensor, and Home Assistant\'s own dialog when it has none', async () => {
  reset(); const { showThing, updateThing } = await load('thing-signs.js'), { Control } = await load('control.js'); let dd = null, more = 0, writes = 0;
  const panel = { hidden: true, setAttribute() {}, set innerHTML(v) { let text = /data-thing="[^"]+">([^<]*)</.exec(v)[1]; dd = { dataset: { thing: /data-thing="([^"]+)"/.exec(v)[1] }, get textContent() { return text; }, set textContent(x) { text = x; writes++; } }; }, querySelector: (s) => (s === '[data-thing]' ? dd : null) };
  const k = { _data: { planItems: { a: { type: 'ugn', nameLabel: 'Oven', ent: 'binary_sensor.ov_door' }, b: { type: 'dishwasher', nameLabel: 'Dishwasher', ent: 'sensor.dw_state' } } }, _fmStorage: {}, _panel: panel, _closePanel() { panel.hidden = true; }, _moreInfo() { more++; }, profileAllows: () => true, _hass: home({ oven: 'run' }), _stat(e) { return this._hass.states[e]; } };
  const c = Object.assign(Object.create(Control.prototype), { k, timeTravel: () => false, controllable: () => false });
  assert.equal(c.tells('binary_sensor.ov_door'), true); assert.equal(showThing(k, 'binary_sensor.ov_door'), true); assert.equal(dd.textContent, '5 min left, done 18:20');
  assert.equal(showThing(k, 'sensor.dw_state'), true); assert.equal(dd.textContent, 'Running · ' + TEXT);
  writes = 0; pass(5 * MIN); assert.equal(dd.textContent, 'Running · 20 min left, done 18:40'); assert.equal(writes, 5, 'once a minute, by itself'); updateThing(k); assert.equal(writes, 5);
  panel.hidden = true; pass(MIN); assert.equal(writes, 5, 'a closed panel is left alone');
  k._hass = home(); assert.equal(c.tells('binary_sensor.ov_door'), false, 'an oven at rest opens the dialog as before'); assert.equal(showThing(k, 'binary_sensor.ov_door'), false);
});
test('the row Home on the 3D card: only the text is written when a minute has gone', async () => {
  reset(); const { default: row } = await load('home.js'); let drawn = 0, h = home();
  const rad = document.createElement('div'), set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(rad), 'innerHTML') || Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Object.getPrototypeOf(rad)), 'innerHTML');
  Object.defineProperty(rad, 'innerHTML', { set(v) { drawn++; set.set.call(this, v.replace(/<svg.*?<\/svg>/gs, '')); } });
  const k = { _config: {}, _data: { entityList: {}, roomGroups: [] }, _scen: {}, _hass: h, dataset: {}, shadowRoot: document.createElement('div'), isAdmin: () => false, _ovRow: () => rad, _ovTakeAway() {}, _floorAssign() {} }, m = Object.assign(Object.create(row), {});
  m.start({ card: k }); assert.match(rad.textContent, new RegExp('Dishes: ' + TEXT)); assert.equal(drawn, 1);
  pass(3 * MIN); assert.match(rad.textContent, /Dishes: 22 min left, done 18:40/); m.update(h); assert.equal(drawn, 1, 'the row itself is not drawn again');
  k._hass = home({ state: 'finished' }); pass(MIN); assert.doesNotMatch(rad.textContent, /left/); assert.equal(drawn, 2); k._config = { idle_done: false }; m.stop();
});
test('the screensaver says it, after what has to be done', async () => {
  reset(); const { current } = await load('idle-row.js'), V = (h) => ({ k: { _hass: h, _config: {}, _fn: null } });
  const show = (h) => current({ ...V(h), k: { ...V(h).k, _data: {} } }, () => null, new Date(Date.now())).map((x) => x.t); assert.deepEqual(show(home()), ['Dishes: ' + TEXT]); assert.deepEqual(show(home({ state: 'ready' })), []);
});
test('the quick card: one pill for the machine that is done first', async () => {
  reset(); const { leftPill } = await load('quick-badges.js'), text = (h) => leftPill(h).replace(/<svg.*?<\/svg>/gs, '').replace(/<[^>]+>/g, '');
  assert.equal(text(home()), 'Dishes: ' + TEXT); assert.equal(text(home({ oven: 'run' })), 'Oven: 5 min left, done 18:20 and 1 more'); assert.equal(leftPill(home({ state: 'pause' })), '');
});
test('the quick card writes only that text when only the minutes have changed', async () => {
  reset(); const own = { ...customElements }; let K; Object.assign(customElements, { get: () => undefined, define: (n, c) => { K = c; } }); await load('quick-card.js?own'); Object.assign(customElements, own);   // the page has a stand-in for the card
  const k = new K(); k.setConfig({ layout: 'image_only' }); k.hass = home(); document.body.append(k);
  const box = document.createElement('div'); box.className = 'bild'; box.innerHTML = '<div class="sk-ov top"></div><div class="sk-ov bot"></div>'; const old = k.shadowRoot.querySelector('.bild'); if (old) old.remove(); k.shadowRoot.append(box); k._L = { room: [], ai: 1 };
  clearInterval(k._tick); let images = 0; k._drawImage = () => { images++; }; k._sig = ''; k._draw(); k._overlay(k._L); const bot = box.querySelector('.bot'), pill = bot.childNodes[0]; assert.match(bot.textContent, new RegExp(TEXT)); const sig = k._sig;
  k._wx = () => {}; const keep = k._sig; pass(20e3); k._draw(); assert.equal(k._sig, keep); images = 0;
  pass(40e3); k._draw(); assert.match(bot.textContent, /24 min left, done 18:40/); assert.equal(images, 0, 'the picture is not drawn'); assert.equal(k._sig, sig); assert.equal(bot.childNodes[0], pill, 'the same pill, a new text'); k.remove();
});
test('the dashboard: a row on Home, a line under More, and a machine is followed among the few that Home reads', async () => {
  reset(); const S = await load('dashboard-state.js'), H = await load('dashboard-home.js'), M = await load('dashboard-more.js'), few = new S.Few({}), h = home(), f = few.take(h, START);
  assert.ok(f.h.states['sensor.dw_end'] && f.h.states['sensor.dw_state']); const s = S.homeNow(f.h, {}, { now: START }), r = s.extra.find((x) => x.id === 'left:dw'); assert.deepEqual([r.name, r.value, r.ent], ['Dishes', TEXT, 'sensor.dw_end']); assert.match(H.stateHtml(f.h, s, null), /Dishes/);
  const st = { ...h.states, 'sensor.dw_state': { ...h.states['sensor.dw_state'], state: 'finished' } }, g = few.take({ ...h, states: st }, START + 5e3); assert.equal(g.own, true, 'a machine that stops is seen at once'); assert.equal(S.homeNow(g.h, {}, { now: START + 5e3 }).extra.length, 0);
  const row = { kind: 'appliances', name: 'Appliances', ents: [{ entity: 'sensor.dw_state' }] }; assert.match(M.stateOf(h, row, START).value, new RegExp(`^Running: .*, ${TEXT}$`)); assert.match(M.listHtml(h, row, 0, START), /18:40/);
  const rest = home({ state: 'ready' }); assert.equal(M.stateOf(rest, row, START).value, 'Nothing running'); assert.doesNotMatch(M.listHtml(rest, row, 0, START), /left/); assert.deepEqual(S.homeNow(rest, {}, { now: START }).extra, []);
});
test('Home: what runs goes first, also when something needs someone, and in a Home of one\'s own', async () => {
  reset(); const S = await load('dashboard-state.js'), H = await load('dashboard-home.js'), O = await load('dashboard-own.js'), names = (html) => [...html.matchAll(/<span class="n">([^<]*)/g)].map((m) => m[1]);
  const h = home(), s = S.homeNow(h, {}, { now: START }); assert.equal(names(H.stateHtml(h, s, 2))[0], 'Dishes'); assert.equal(names(H.stateHtml(h, s, 2)).filter((n) => n === 'Dishes').length, 1);
  const bad = { ...s, tone: 'todo', urgent: [{ id: 'x', icon: 'door', name: 'Door', text: 'Open', ent: 'lock.x' }], calm: [{ id: 'locks', icon: 'read', name: 'Locks', value: 'Locked', ok: true }] }, html = H.stateHtml(h, bad, 2);
  assert.ok(html.indexOf('Door') < html.indexOf('Dishes')); assert.equal(names(html)[0], 'Dishes'); assert.equal(html.split('Dishes').length, 2, 'not once more in the row that says that the rest is calm');
  assert.deepEqual(H.rowsOf(s, {}).running.map((r) => r.name), ['Dishes']); assert.ok(O.common(h, {}).some((x) => x.id === 'running')); assert.ok(!O.common({ ...h, entities: {} }, {}).some((x) => x.id === 'running'));
});
