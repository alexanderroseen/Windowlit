import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// The panel in Control with the buttons from hand-rows.js. Goes in together with panel.patch.
process.env.TZ = 'Europe/Stockholm';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); (globalThis.CSS ??= {}).escape ??= (x) => x;
const kept = new Map(); globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
const W = '../custom_components/windowlit/www/windowlit/fn/', { ControlPanel } = await import(W + 'ui/styrpanel.js');
const row = (o) => ({ keyName: 'lock.front', ent: 'lock.front', type: 'read', order: 1, important: true, nameLabel: 'Front door', heading: 'Front door', modeKey: 'Unlocked', text: 'Unlocked: Front door', t: new Date(Date.now() - 7200e3).toISOString(), ...o });
const light = (name, n) => ({ id: name.toLowerCase(), nameLabel: name, light: Array.from({ length: n }, (_, i) => `light.${name.toLowerCase()}_${i}`) });
function panel({ poster = [row()], rooms = [], on = [] } = {}) {
  const states = { 'lock.front': { state: 'unlocked', attributes: {} } }; for (const g of rooms) for (const e of g.light) states[e] = { state: on.includes(e) ? 'on' : 'off', attributes: {} };
  const ok = { poster, hiddenOnes: [], give: { tot: 2, responding: 2, read: 1, opened: 1, latest: 0 } }, went = [];
  const k = { getAttribute: () => '2', _chipsEl: { classList: { toggle() {}, contains: () => false } }, _on: (e) => states[e]?.state === 'on', _stat: (e) => states[e], _name: (e) => e, isAdmin: () => false, profileAllows: () => true, shadowRoot: { activeElement: null },
    _data: { roomGroups: rooms }, _hass: { language: 'en', user: { is_admin: false }, states }, _fn: { only: () => false, activeOnes: new Map([['everythingOk', ok]]) }, _chooseGroup: (id) => went.push(id), _control: { timeTravel: () => false, sourceInterlock: () => '', receipt() {} } };
  const p = new ControlPanel(k); p.el = { setAttribute() {}, removeAttribute() {}, hasAttribute: () => false, contains: () => false, innerHTML: '', querySelector: () => null };
  return { p, k, ok, states, went, html: () => p.el.innerHTML, async ready() { p.update(); for (let i = 0; i < 100 && !p.hand; i++) await new Promise((r) => setTimeout(r, 5)); p.update(); } };
}
test('an unlocked door has Lock and Remind me later, once each, also for an ordinary user', async () => {
  kept.clear(); const x = panel(); await x.ready(); clearTimeout(x.p.wakeT);
  assert.equal(x.html().match(/data-b="hand"/g).length, 1); assert.equal(x.html().match(/data-b="paminn"/g).length, 1); assert.doesNotMatch(x.html(), /Remind in 1 h/); assert.match(x.html(), /is <em>unlocked<\/em>/);
});
test('a calm house does not fetch the buttons', async () => {
  const x = panel({ poster: [] }); x.p.update(); await new Promise((r) => setTimeout(r, 30)); assert.equal(x.p.handAsked, undefined); assert.equal(x.p.hand, undefined); clearTimeout(x.p.wakeT);
});
test('a stored reminder rests from the first drawing, before the buttons are here, and an alarm never does', async () => {
  kept.set('sg_paminn', JSON.stringify({ 'lock.front': Date.now() + 1800e3, 'binary_sensor.leak': Date.now() + 1800e3 }));
  const x = panel({ poster: [row(), row({ keyName: 'binary_sensor.leak', ent: 'binary_sensor.leak', type: undefined, order: 0, text: 'Leak: Cellar', heading: 'Cellar', nameLabel: 'Cellar' })] }); x.p.update();
  assert.deepEqual(x.p.L.need.map((p) => p.keyName), ['binary_sensor.leak']); await x.ready(); assert.deepEqual(x.p.L.need.map((p) => p.keyName), ['binary_sensor.leak']); assert.deepEqual(x.p.L.idling.map((p) => p.keyName), ['lock.front']); assert.match(x.html(), /1 reminder/); assert.ok(x.p.wakeT_ > 0);
  x.ok.poster = []; x.states['lock.front'].state = 'locked'; x.p.update(); assert.equal(kept.get('sg_paminn'), '{}', 'both are solved'); clearTimeout(x.p.wakeT); kept.clear();
});
test('if the buttons cannot be fetched, nothing is hidden by a reminder', () => {
  kept.set('sg_paminn', JSON.stringify({ 'lock.front': Date.now() + 1800e3 })); const x = panel(); x.p.handAsked = x.p.handErr = true; x.p.update(); assert.equal(x.p.L.need.length, 1); assert.match(x.html(), /Unlocked/); clearTimeout(x.p.wakeT); kept.clear();
});
test('smoke, gas and water stand first', async () => {
  const x = panel({ poster: [row(), row({ keyName: 'b', ent: 'binary_sensor.b', order: 0, type: undefined, text: 'Smoke: Hall', heading: 'Hall' })] }); await x.ready(); clearTimeout(x.p.wakeT); assert.deepEqual(x.p.L.need.map((p) => p.order), [0, 1]);
});
test('the light in one room leads to the room; with several rooms each has its row', () => {
  const rooms = [light('Kitchen', 2), light('Hall', 1)], one = panel({ poster: [], rooms, on: ['light.kitchen_0'] }); one.p.update();
  assert.match(one.html(), /<p class="mening" data-niva="lamps"><button type="button" class="txt" data-b="room" data-g="kitchen"[^>]*>[^<]*(<[^>]+>[^<]*)*in kitchen\./); one.p.click({ target: { closest: () => ({ dataset: { b: 'room', g: 'kitchen' } }) } }); assert.deepEqual(one.went, ['kitchen']);
  const two = panel({ poster: [], rooms, on: ['light.kitchen_0', 'light.hall_0'] }); two.p.update(); assert.doesNotMatch(two.html(), /class="mening"[^>]*><button/); for (const g of ['kitchen', 'hall']) assert.match(two.html(), new RegExp(`data-b="room" data-g="${g}"`)); for (const x of [one, two]) clearTimeout(x.p.wakeT);
});
test('one source: the panel reads no reminder and works out no time by itself', () => { const s = readFileSync(new URL(W + 'ui/styrpanel.js', import.meta.url), 'utf8'); assert.doesNotMatch(s, /readRemind|saveRemind|3600e3/); });
test('the panel follows the list in Is everything OK? also when no entity of the card has changed', (t) => {
  const eyes = []; globalThis.MutationObserver = class { constructor(f) { this.f = f; eyes.push(this); } observe(el) { this.el = el; } disconnect() { this.off = true; } }; t.after(() => { delete globalThis.MutationObserver; });
  const x = panel({ poster: [] }); x.p.handAsked = true; x.ok.indoor = {}; x.p.update(); x.p.update(); assert.equal(eyes.length, 1, 'one is enough'); assert.equal(eyes[0].el, x.ok.indoor); assert.doesNotMatch(x.html(), /Unlocked/);
  x.ok.poster = [row()]; eyes[0].f(); assert.match(x.html(), /Unlocked/); x.ok.indoor = {}; x.p.update(); assert.equal(eyes[0].off, true); assert.equal(eyes.length, 2); clearTimeout(x.p.wakeT);
});
