// Steam in a bathroom while its air is very damp (fn/bath-steam.js): when it is there, in which room, and that it costs nothing when nobody sees it.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.document ??= { hidden: false, createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
const F = '../custom_components/windowlit/www/windowlit/fn/', { THREE } = await import('../custom_components/windowlit/www/windowlit/overview.js'), { default: layer, FROM, dampBaths, steamAt } = await import(F + 'bath-steam.js'), { LIMITS } = await import(F + 'system/day.js'), { workState } = await import(F + 'item-state.js');
const rooms = [{ id: 'bath', nameLabel: 'Bathroom', box: [0, 0, 3, 2], storey: 0 }, { id: 'loft', nameLabel: 'Attic', box: [0, 0, 9, 9], y: 3, storey: 1 }, { id: 'wc', nameLabel: 'Bathroom upstairs', box: [4, 0, 6, 2], y: 3, storey: 1 }];
const wet = (v) => ({ state: String(v), attributes: { device_class: 'humidity' } }), hass = (s) => ({ states: Object.fromEntries(Object.entries(s).map(([r, v]) => ['sensor.' + r, wet(v)])), entities: {} });
function card(h) { const k = { _data: { room: rooms, planItems: {} }, _fmStorage: {}, _scen: new THREE.Scene(), _hass: h, _storey: null, drawn: 0, _entRoom: (e) => e.slice(7).replace(/_2$/, ''), _drawNow() { k.drawn++; } }; return k; }
function open(s) { const k = card(hass(s)), x = Object.create(layer); x.start({ card: k }); return { k, x, now: (s2) => x.update(hass(s2), true), rooms: () => [...x.on.keys()], drawn: () => k._scen.children.length }; }

test('from the limit of the air view, a little below it before it goes, and never from a silent sensor', () => {
  assert.equal(FROM, LIMITS.humidity.wet); assert.deepEqual([69, 70, 90, 100].map((v) => steamAt(v) > 0), [false, true, true, true]); assert.ok(steamAt(90) > steamAt(70)); assert.equal(steamAt(90), steamAt(100));
  assert.ok(steamAt(66, true) > 0); assert.equal(steamAt(64, true), 0); for (const v of [NaN, undefined, null, 140]) assert.equal(steamAt(v, true), 0, String(v));
});
test('only bathrooms: a damp attic has no steam, and the dampest sensor of the room counts', () => {
  assert.deepEqual(dampBaths(card(), hass({ bath: 72, bath_2: 81, loft: 95, wc: 'unavailable' })), { bath: 81 });
  const h = hass({ bath: 90 }); h.entities['sensor.bath'] = { entity_category: 'diagnostic' }; assert.deepEqual(dampBaths(card(), h), {}); const k = card(); k._isHidden = () => true; assert.deepEqual(dampBaths(k, hass({ bath: 90 })), {}, 'hidden by somebody');
});
test('it comes, stays down to 65 % and goes without a trace, one draw call for each room', () => {
  const a = open({ bath: 48, loft: 95 }); assert.equal(a.drawn(), 0); a.now({ bath: 78 }); assert.deepEqual(a.rooms(), ['bath']); assert.equal(a.drawn(), 1); assert.equal(a.k._scen.children[0].children.length, 1);
  a.now({ bath: 67 }); assert.equal(a.drawn(), 1); a.now({ bath: 64 }); assert.equal(a.drawn(), 0); a.now({ bath: 67 }); assert.equal(a.drawn(), 0, 'on the way up it waits for 70'); a.now({ bath: 80 }); a.now({ bath: 'unavailable' }); assert.equal(a.drawn(), 0); a.x.stop();
});
test('the steam stays in its room and under the ceiling', () => {
  const a = open({ bath: 95 }), g = a.k._scen.children[0], p = g.children[0].geometry.attributes.position; for (const s of [0, 3.3, 8.9, 100]) { a.x.on.get('bath').at(s); for (let i = 0; i < p.count; i++) { assert.ok(Math.abs(p.getX(i)) <= 1.5 && Math.abs(p.getZ(i)) <= 1, 'inside the walls'); const y = g.position.y + p.getY(i); assert.ok(y >= 0 && y <= 2.5); } } a.x.stop(); assert.equal(a.k._scen.children.length, 0);
});
test('a floor that is not shown has none, and then nothing is drawn for it', () => {
  const a = open({ wc: 90 }), s = a.x.on.get('wc'); a.k._storey = 0; assert.equal(s.seen(), false); assert.equal(s.group.visible, false); const n = a.k.drawn; s.tick(); assert.equal(a.k.drawn, n); a.k._storey = 1; assert.equal(s.seen(), true); a.k._storey = null; assert.equal(s.seen(), true); a.x.stop();
});
test('a scene that is built again gets new steam, and the old is taken away', () => {
  const a = open({ bath: 90 }); a.k._scen = new THREE.Scene(); a.now({ bath: 90 }); assert.equal(a.k._scen.children.length, 1); assert.equal(a.x.on.size, 1); a.x.stop();
});
test('the fan of the bathroom has a sign of its own when it runs', () => {
  const at = (state) => workState('bathroomFan', { entity_id: 'fan.bath', state, attributes: {} }); assert.ok(at('on').sign); assert.equal(at('off').sign, '');
});
