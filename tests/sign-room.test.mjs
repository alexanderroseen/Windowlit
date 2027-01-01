/* The signs with a text in the 3D picture do not cover each other, and nobody's choice of signs is changed by it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const store = new Map();
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) } });
const W = '../custom_components/windowlit/www/windowlit/', THREE = await import(W + 'three.module.min.js'), O = await import(W + 'overview.js'), { buttonsOn, makeRoom, places, rankOf, SignRoom } = await import(W + 'fn/sign-room.js');
const one = (x, y, sort = 'power', o = {}) => ({ x, y, w: 80, h: 30, rank: rankOf(sort), stays: false, ...o });
const box = (s) => [s.x + s.at[0] - s.w / 2, s.y + s.at[1] - s.h / 2, s.x + s.at[0] + s.w / 2, s.y + s.at[1] + s.h / 2], apart = (a, b) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1];
const clear = (l, fixed = []) => { const q = [...l.filter((s) => s.at).map(box), ...fixed]; for (let i = 0; i < q.length; i++) for (let j = 0; j < i; j++) assert.ok(apart(q[i], q[j]), `${j} and ${i}`); };

test('signs with room stay where they belong', () => { for (const s of makeRoom([one(100, 100), one(300, 100), one(100, 200)])) assert.deepEqual(s.at, [0, 0]); });
test('two at the same place both show, and the one that matters most stays', () => {
  const [p, r] = makeRoom([one(200, 200), one(205, 204, 'indoor')]); assert.deepEqual(r.at, [0, 0]); assert.ok(p.at); clear([p, r]);
});
test('no sign covers another, however many there are, and what is alone of its sort is never hidden', () => {
  const l = Array.from({ length: 40 }, (_, i) => one(300 + (i * 37) % 120, 300 + (i * 23) % 70, i % 3 ? 'power' : 'indoor')); l.push(one(330, 320, 'outdoor', { stays: true }), one(340, 325, 'robots', { stays: true }));
  makeRoom(l); clear(l); assert.ok(l.some((s) => !s.at), 'forty do not fit'); assert.ok(l.at(-1).at && l.at(-2).at);
});
test('a mark for something wrong is not covered', () => { const mark = [180, 180, 220, 220], l = makeRoom([one(200, 200), one(210, 190, 'robots', { stays: true })], [mark]); clear(l, [mark]); });
test('at the limit a sign does not jump to and fro', () => {
  const a = one(200, 200, 'indoor'), b = one(200, 215); makeRoom([a, b]); const spot = b.spot; assert.ok(spot > 0);
  let jumps = 0, last = spot; for (let i = 0; i < 20; i++) { b.y = 230 + (i % 2 ? 1 : 3); makeRoom([a, b]); if (b.spot !== last) { jumps++; last = b.spot; } } assert.ok(jumps <= 1, String(jumps));
  b.y = 260; makeRoom([a, b]); assert.equal(b.spot, 0, 'home when there is room');
});
test('nearer places come first', () => { const l = places(80, 30, true).map(([x, y]) => Math.hypot(x / 80, y / 30)); assert.equal(l[0], 0); assert.ok(l[1] < l.at(-1)); assert.ok(places(80, 30).length < l.length); });

const cardOf = () => {
  const cam = new THREE.PerspectiveCamera(45, 4 / 3, 0.1, 500); cam.position.set(0, 0, 20); cam.updateMatrixWorld();
  return { _cam: cam, _scen: new THREE.Scene(), _frame_el: { clientWidth: 800, clientHeight: 600 } };
};
const sprite = (card, x, y, sort, id) => { const s = O.tagSign(O.sprite(new THREE.Texture()), sort, id); s.scale.set(3, 1, 1); s.position.set(x, y, 0); card._scen.add(s); return s; };
const seen = (card, s) => { const v = s.position.clone().project(card._cam), px = 600 / (2 * Math.tan(Math.PI / 8) * 20), w = 3 * px, h = px, x = (v.x + 1) * 400 + (0.5 - s.center.x) * w, y = (1 - v.y) * 300 - (0.5 - s.center.y) * h; return [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; };
test('in the picture: the sign moves, its place in the house does not, and only the signs of this card count', () => {
  store.clear(); const k = cardOf(), other = cardOf(), a = sprite(k, 0, 0, 'indoor', 'a'), b = sprite(k, 0.2, 0.1, 'power', 'b'); sprite(other, 0, 0, 'robots', 'c');
  const r = new SignRoom(k); r.frame(); assert.deepEqual(a.center.toArray(), [0.5, 0.5]); assert.notDeepEqual(b.center.toArray(), [0.5, 0.5]); assert.ok(apart(seen(k, a), seen(k, b)));
  assert.deepEqual(b.position.toArray(), [0.2, 0.1, 0]); assert.equal(b.visible, true);
  O.setSign('indoor', false); O.showSigns(k._scen); r.frame(); assert.deepEqual(b.center.toArray(), [0.5, 0.5], 'the other one is hidden by choice: back home');
});
test('a sign without room is hidden without touching what is chosen, and comes back when there is room', () => {
  store.clear(); const k = cardOf(), l = Array.from({ length: 30 }, (_, i) => sprite(k, 0, 0, 'power', `p${i}`)), r = new SignRoom(k); r.frame();
  const gone = l.filter((s) => !s.material.visible); assert.ok(gone.length); assert.ok(l.every((s) => s.visible));
  for (const s of l) if (!gone.includes(s) || s !== gone[0]) k._scen.remove(s); r.frame(); assert.equal(gone[0].material.visible, true); assert.deepEqual(gone[0].center.toArray(), [0.5, 0.5]);
});
test('a sign goes out from under a button and no further, the others stay, and the page is not asked for every picture', () => {
  store.clear(); const k = cardOf(), px = 600 / (2 * Math.tan(Math.PI / 8) * 20), pet = sprite(k, 0, 6, 'pets', 'cat'), far = sprite(k, -6, 0, 'indoor', 'far'), beside = sprite(k, 3.2, 6, 'power', 'beside'); let asked = 0;
  const Y = 300 - 6 * px, button = { left: 385, right: 415, top: Y - 8, bottom: Y + 8, width: 30, height: 16 }, gone = { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
  k._frame_el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 }); k.shadowRoot = { querySelectorAll: () => { asked++; return [button, gone].map((r) => ({ getBoundingClientRect: () => r })); } };
  const r = new SignRoom(k); r.frame(); assert.ok(apart(seen(k, pet), [button.left, button.top, button.right, button.bottom])); assert.ok(Math.abs(pet.center.y - 0.5) < 2.5);
  for (const s of [far, beside]) assert.deepEqual(s.center.toArray(), [0.5, 0.5], s.userData.one); r.frame(); r.frame(); assert.equal(asked, 1);
});
test('a sign makes room for the dot of a pin that is seen, and not for the wide ring round it or for a pin that is not shown', () => {
  const rect = (left, top, w, h = w) => ({ left, top, right: left + w, bottom: top + h, width: w, height: h }), pin = (on, x, y) => ({ matches: (s) => s === '.nl' || (s === '.syns' && on), querySelector: () => ({ getBoundingClientRect: () => rect(x + 18, y + 18, 12) }), getBoundingClientRect: () => rect(x, y, 48) });
  const frame = { clientWidth: 400, clientHeight: 400, getBoundingClientRect: () => rect(0, 0, 400) }, button = { getBoundingClientRect: () => rect(10, 10, 60, 40) };
  assert.deepEqual(buttonsOn({ querySelectorAll: () => [pin(true, 100, 100), pin(false, 200, 200), button] }, frame), [[118, 118, 130, 130], [10, 10, 70, 50]]);
});
test('the signs, the pins and the aircraft all make room for the camera picture and the lines of text when something happens', async () => {
  const { readFileSync } = await import('node:fs'), ask = (f) => readFileSync(new URL(W + 'fn/' + f, import.meta.url), 'utf8').split('\n').filter((l) => l.includes('querySelectorAll(')).join('\n');
  for (const f of ['sign-room.js', 'plan-signs.js', 'ui/nalar.js', 'room-names.js', 'aircraft.js']) assert.match(ask(f), /\.sgev li/, f);
});
test('two cameras at the same place are both seen and pressed where they are seen; one alone does not move', async () => {
  store.clear(); const k = cardOf(), cam = (x, id) => { const s = sprite(k, x, 0, 'cameras', id); s.scale.set(1, 1, 1); s.name = 'kamera_' + id; return s; }, a = cam(0, 'a'), b = cam(0.1, 'b'), c = cam(4, 'c'), d = cam(4.9, 'd'), r = new SignRoom(k); r.frame();
  for (const s of [a, c, d]) assert.deepEqual(s.center.toArray(), [0.5, 0.5], s.name); assert.ok(Math.abs(b.center.y - 0.5) >= 1, 'whole beside it'); assert.ok(a.material.visible && b.material.visible);
  const { default: cameras } = await import(W + 'fn/cameras.js'); k._canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) }; const px = 600 / (2 * Math.tan(Math.PI / 8) * 20), me = { k, grp: { children: [a, b, c, d] } };
  const at = (s) => { const v = s.position.clone().project(k._cam); return { clientX: (v.x + 1) * 400 + (0.5 - s.center.x) * px, clientY: (1 - v.y) * 300 - (0.5 - s.center.y) * px }; }; for (const s of [a, b, c]) assert.equal(cameras.pickUp.call(me, at(s)), s.name.slice(7));
  b.position.x = 2; r.frame(); assert.deepEqual(b.center.toArray(), [0.5, 0.5], 'home when there is room');
});
test('the same picture is not counted twice, and storeys apart are counted where they are drawn', () => {
  store.clear(); const k = cardOf(), a = sprite(k, 0, 0, 'indoor', 'a'), b = sprite(k, 0, 0.1, 'power', 'b'), r = new SignRoom(k); r.frame(); const c = b.center.clone(); b.center.set(9, 9); r.frame(); assert.equal(b.center.x, 9);
  k._inPicture = (p) => { if (p.y > 0.05) p.y += 5; return p; }; r.frame(); assert.deepEqual(b.center.toArray(), [0.5, 0.5]); assert.ok(a && c);
});
test('the meter, the solar panels and the battery make room for each other and are never hidden; one that is not wanted is', async () => {
  globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({ measureText: () => ({ width: 50 }) }, { get: (o, n) => o[n] ?? (() => {}), set: () => true }) }) };
  const { EnergyLines, sourcesFor } = await import(W + 'fn/energy-lines.js');
  store.clear(); const k = cardOf(), group = new THREE.Group(), r = new SignRoom(k), meter = { x: 0, y: 0, z: 0 }, places = { s: { x: 0.4, y: -0.3, z: 0 }, b: { x: 0.6, y: -0.2, z: 0 } }; k._scen.add(group);
  const lines = new EnergyLines(k, group, { color: () => new THREE.Color(1, 0, 0), chosen() {}, say: () => 'Charges 1.2 kW' });
  lines.update(sourcesFor({ sun: { w: 5700 }, battery: { w: -1200 } }, { sun: 's', battery: 'b' }, (id) => places[id], meter, { sun: 'Solar panels', battery: 'Home battery' }), meter, 4300, 'Sells 291 W');
  const all = [lines.hub, ...lines.tags]; assert.equal(all.length, 3); for (let i = 0; i < 60; i++) sprite(k, 0.3, 0, 'indoor', 'r' + i); r.frame();
  assert.ok(all.every((s) => s.material.visible), 'there is only one of each'); assert.ok(all.filter((s) => s.center.x !== 0.5 || s.center.y !== 0.5).length >= 2, 'they have moved apart');
  O.setSign('power:b', false); O.showSigns(k._scen); assert.deepEqual(all.map((s) => s.visible), [true, true, false]);
});
test('what stands open warns: its sign stays, and the temperature outdoors moves away from it', async () => {
  globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({ measureText: () => ({ width: 50 }) }, { get: (o, n) => o[n] ?? (() => {}), set: () => true }) }) };
  store.clear(); const k = cardOf(), out = sprite(k, 0, 0, 'outdoor', 't'), open = O.heedSign(O.textSign(['Open'], { width: 240, height: 96, scale: 0.9 })); k._scen.add(open); new SignRoom(k).frame();
  assert.deepEqual(open.center.toArray(), [0.5, 0.5]); assert.notDeepEqual(out.center.toArray(), [0.5, 0.5]); assert.equal(out.material.visible, true);
  assert.match(readFileSync(new URL(W + 'fn/open-surface.js', import.meta.url), 'utf8'), /heedSign\(textSign\(\(\) => \[openWord\(/);
});
