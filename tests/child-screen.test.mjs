import test from 'node:test';
import assert from 'node:assert/strict';
// A child's screen shows no control that the child may not use, and no way out of the card. Tried without a browser: which controls
// the room sheet, the lamp menu, the lamp rows of a tree and Good night write. The real page in the Child profile is not tried here.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
const elements = {}; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.screen ??= { width: 1280, height: 800 };
globalThis.document ??= { hidden: false, addEventListener() {}, createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
const W = '../custom_components/windowlit/www/windowlit/';
const { StatusRow } = await import(W + 'fn/mode-bar.js');
const { QuickMenu } = await import(W + 'fn/quick-menu.js');
const goodnight = (await import(W + 'fn/goodnight.js')).default;
await import(W + 'windowlit-card.js');
const Card = elements['windowlit-card'].prototype;

const states = {}; for (const e of ['light.mine', 'light.hall', 'climate.room', 'lock.door', 'cover.blind', 'media_player.tv', 'scene.cosy', 'sensor.co2']) states[e] = { state: 'on', attributes: e === 'sensor.co2' ? { device_class: 'carbon_dioxide' } : {} };
const room = { id: 'g', nameLabel: "Mira's room", room: ['r'], light: ['light.mine'] };
function card(child) {
  const k = Object.create(Card);
  return Object.assign(k, { _hass: { states }, _data: { regions: { a: 'r' }, roomGroups: [room] }, _entRegion: () => 'a', _name: (e) => e, _on: () => true, _stat: (e) => states[e],
    _childMode: () => child, profileAllows: (e) => !child || e === 'light.mine', _groupData: () => room });
}

test('the room sheet has only the lights of the child, and the air values stay', () => {
  const sheet = (child) => StatusRow.prototype.iTheRoom.call(Object.assign(Object.create(StatusRow.prototype), { k: card(child) }), room);
  assert.deepEqual(sheet(true), { scener: [], climate: [], more: [], air: ['sensor.co2'] });
  const all = sheet(false); assert.deepEqual(all.scener, ['scene.cosy']); assert.deepEqual(all.climate, ['climate.room']); assert.ok(all.more.includes('lock.door') && all.more.includes('cover.blind'));
});
test('lamp rows leave out lights in other rooms', () => {
  assert.doesNotMatch(card(true)._lampRows(['light.mine', 'light.hall']), /light\.hall/); assert.match(card(true)._lampRows(['light.mine']), /light\.mine/);
  assert.match(card(false)._lampRows(['light.mine', 'light.hall']), /light\.hall/);
});
test('the menu of a light has no way out to Home Assistant on a child screen', () => {
  const menu = (child) => { const k = card(child); k.isAdmin = () => false; k._control = { turnedOn: () => true, responding: () => true, controllable: () => true, breaker: () => '', modeText: () => '', waiting: new Set() };
    return Object.assign(Object.create(QuickMenu.prototype), { k, ent: 'light.mine', ents: ['light.mine'], own: 0 }).html(); };
  assert.doesNotMatch(menu(true), /data-m="more"/); assert.match(menu(false), /data-m="more"/);
});
test('Good night offers the house check to adults only', () => {
  const need = [{ keyName: 'x', important: true, order: 1 }];
  const run = (child) => {
    const box = {}, el = () => ({ dataset: {}, append() {}, set innerHTML(x) {} }), g = Object.assign(Object.create(goodnight), {
      txt: el(), button: el(), check: box, rad: { classList: { toggle() {} } }, done: true, running: false,
      k: { _fn: { profile: () => (child ? 'barn' : 'alla'), kidGroups: () => [room] }, _groupData: () => room, shadowRoot: {}, _controlPanel: { el: {}, modeKey: () => ({ poster: need }), update() {} } } });
    g.draw('x'); clearTimeout(g.silentT); return box.hidden;
  };
  assert.equal(run(true), true); assert.equal(run(false), false);
});
