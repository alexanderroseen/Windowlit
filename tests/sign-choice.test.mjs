/* Which signs are shown in the 3D picture: a whole sort, or one thing. What was saved before there were single things means the same as it did. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const store = new Map(); let full = false;
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { if (full) throw new Error('full'); store.set(k, String(v)); }, removeItem: (k) => store.delete(k) } });
const W = '../custom_components/windowlit/www/windowlit/', json = async (path) => JSON.parse(await readFile(new URL(W + 'fn/' + path, import.meta.url), 'utf8'));
const THREE = await import(W + 'three.module.min.js'), O = await import(W + 'overview.js'), { TYPES, types } = await import(W + 'fn/kit.js'); await types(json);
const { signsOf, mount } = await import(W + 'fn/sign-choice.js'), { updateSign } = await import(W + 'fn/thing-signs.js'), { workOf } = await import(W + 'fn/item-state.js');
const KEY = 'sg_skyltar', saved = () => JSON.parse(store.get(KEY)), set = (l) => (l === null ? store.delete(KEY) : store.set(KEY, typeof l === 'string' ? l : JSON.stringify(l)));
const sign = (sort, one) => O.tagSign(new THREE.Object3D(), sort, one);

test('what was saved before means the same: a sort hides all its signs and no other', () => {
  for (const old of ['power', 'indoor', 'outdoor']) {
    set([old]); assert.deepEqual(O.signHidden(), [old]);
    for (const [sort] of O.SIGNS) { assert.equal(sign(sort).visible, sort !== old, sort); assert.equal(sign(sort, 'sensor.x').visible, sort !== old, sort); }
  }
  set(['power', 'indoor', 'outdoor']); for (const sort of ['work', 'robots', 'bus', 'sun']) assert.equal(sign(sort, 'a').visible, true, `${sort} is new: shown until somebody hides it`);
  assert.deepEqual(O.SIGNS.slice(0, 3).map(([id]) => id), ['power', 'indoor', 'outdoor']);
});
test('nothing saved, or something that is not a list, shows every sign', () => { for (const v of [null, '[]', 'null', '{}', '"power"', 'no', '[1,null]']) { set(v); assert.deepEqual(O.signHidden(), [], String(v)); assert.equal(sign('power', 'a').visible, true); } });
test('one thing is hidden by itself, and a sort that comes back brings its choices with it', () => {
  set(null); const s = new THREE.Scene(), a = sign('power', 'sensor.a'), b = sign('power', 'sensor.b'), room = sign('power'), bed = sign('indoor', 'sensor.a'); s.add(a, b, room, bed);
  const seen = () => { O.showSigns(s); return [a, b, room, bed].map((o) => o.visible); };
  O.setSign('power:sensor.a', false); assert.deepEqual(seen(), [false, true, true, true]);
  O.setSign('power', false); assert.deepEqual(seen(), [false, false, false, true]); assert.deepEqual(saved(), ['power:sensor.a', 'power']);
  O.setSign('power', true); assert.deepEqual(seen(), [false, true, true, true]); O.setSign('power:sensor.a', true); assert.deepEqual(saved(), []); assert.deepEqual(seen(), [true, true, true, true]);
});
test('a sign with nothing to say is not lit by a choice', () => {
  set(null); const s = new THREE.Scene(), o = sign('outdoor'); s.add(o); O.lightSign(o, false); O.showSigns(s); assert.equal(o.visible, false);
  O.lightSign(o); assert.equal(o.visible, true); set(['outdoor']); O.lightSign(o); assert.equal(o.visible, false); O.lightSign(o, false); set(null); O.showSigns(s); assert.equal(o.visible, false);
});
test('a machine at work can be hidden, a leak never', () => {
  const thing = (type, ent, state, attributes) => { const m = new THREE.Mesh(new THREE.BoxGeometry()), k = { _meshPerName: { fm_1: [m] }, _stat: () => ({ entity_id: ent, state, attributes }) }; assert.equal(updateSign(k, 'fm_1', { type, ent, m: TYPES[type].m }), true); return m.userData.sign; };
  const wash = Object.keys(TYPES).find((t) => workOf(t) === 'cycle'), leak = Object.keys(TYPES).find((t) => workOf(t) === 'leak'); assert.ok(wash && leak);
  set(['work']); assert.equal(thing(wash, 'sensor.w', 'running', {}).visible, false); const l = thing(leak, 'binary_sensor.l', 'on', { device_class: 'moisture' }), s = new THREE.Scene(); s.add(l); O.showSigns(s); assert.equal(l.visible, true);
  set(['work:fm_1']); assert.equal(thing(wash, 'sensor.w', 'running', {}).visible, false); set(['work:fm_2']); assert.equal(thing(wash, 'sensor.w', 'running', {}).visible, true);
});

const element = () => { const on = {}; return { innerHTML: '', on, addEventListener: (t, f) => { on[t] = f; }, querySelectorAll: () => [], tap(key, checked) { const target = { dataset: { skylt: key }, checked }; on.change({ target, stopPropagation() {} }); return target; } }; };
function home({ active = true } = {}) {
  const energy = { c: {}, meterPlace: () => new THREE.Vector3(), place: (id) => (id === 'sensor.nowhere' ? null : new THREE.Vector3()), appliances: [{ id: 'sensor.tv', nameLabel: 'TV <1>', w: 90 }, { id: 'sensor.fridge', nameLabel: 'Fridge', w: 0 }, { id: 'sensor.nowhere', nameLabel: 'Lost', w: 9 }] };
  const climate = { room: [{ gr: { id: 'hall', nameLabel: 'Hall' }, finns: true }, { gr: { id: 'attic', nameLabel: 'Attic' }, finns: false }] };
  return { _scen: new THREE.Scene(), drawn: 0, _drawNow() { this.drawn++; }, _name: (e) => e, _data: { roomGroups: [{ id: 'hall', nameLabel: 'Hall' }] }, _hass: { states: {} }, _fn: { activeOnes: new Map(active ? [['energy', energy], ['climate', climate]] : []) } };
}
test('the list has the sorts of the home, each with its things by name', () => {
  set(null); assert.deepEqual(signsOf(home()).map((s) => [s.sort, s.one.map((x) => x.id)]), [['power', ['meter', 'sensor.fridge', 'sensor.tv']], ['indoor', ['hall']], ['outdoor', []]]);
  assert.deepEqual(signsOf(home({ active: false })).map((s) => s.sort), ['power', 'indoor', 'outdoor'], 'the three that were always there');
});
test('what is hidden can always be shown again, also when its function is off', () => {
  set(['power:sensor.old', 'indoor:hall', 'robots:vacuum.x', 'bus']); const l = signsOf(home({ active: false }));
  assert.deepEqual(l.map((s) => [s.sort, s.one.map((x) => x.name)]), [['power', ['sensor.old']], ['indoor', ['Hall']], ['outdoor', []], ['robots', ['vacuum.x']], ['bus', []]]);
});
test('a tap saves, changes the picture and says so; without room to save nothing changes', () => {
  set(null); const k = home(), tv = sign('power', 'sensor.tv'), said = [], el = element(); k._scen.add(tv); mount({ k, isOpen: new Set(['skylt-power']), status: (t) => said.push(t) }, el);
  assert.match(el.innerHTML, /data-grp="skylt-power" open/); assert.match(el.innerHTML, /TV &lt;1&gt;/); assert.match(el.innerHTML, /3 of 3 shown/);
  el.tap('power:sensor.tv', false); assert.deepEqual(saved(), ['power:sensor.tv']); assert.equal(tv.visible, false); assert.equal(k.drawn, 1); assert.match(el.innerHTML, /2 of 3 shown/); assert.deepEqual(said, ['The sign is hidden.']);
  el.tap('power', false); assert.doesNotMatch(el.innerHTML, /skylt-power/, 'no single choices under a sort that is hidden'); el.tap('power', true); assert.match(el.innerHTML, /2 of 3 shown/);
  full = true; const t = el.tap('indoor', false); full = false; assert.equal(t.checked, true); assert.equal(said.at(-1), 'Cannot be saved in this browser.'); assert.deepEqual(saved(), ['power:sensor.tv']);
});
test('every sign of a function has a sort, and one that belongs to a thing says which', async () => {
  const src = (n) => readFile(new URL(W + 'fn/' + n, import.meta.url), 'utf8');
  for (const [file, end] of [['energy.js', '"power", x.id)'], ['energy-lines.js', '"power", "meter")'], ['climate.js', '"indoor", id)'], ['heat.js', '"indoor", x.gr.id)'], ['weather.js', '"outdoor")'], ['robots.js', '"robots", id)'], ['bus.js', '"bus")'], ['sun.js', '"sun")'], ['thing-signs.js', '"work", id)'], ['cameras.js', '"cameras", c.id)']]) assert.ok((await src(file)).includes(end), file);
  for (const file of ['energy.js', 'climate.js', 'weather.js', 'robots.js', 'bus.js', 'sun.js']) for (const line of (await src(file)).split('\n')) assert.ok(!/(?<!tagSign\()\btextSign\(\[/.test(line) && !/(?<!tagSign\()\btextSign\((rows|this)/.test(line), `${file}: ${line.trim().slice(0, 90)}`);
  assert.equal((await src('settings.js')).includes('sg_skyltar'), false, 'the choice is made in one place');
});
test('the symbol of a camera is hidden like any other sign, one by one or all of them, and cannot be pressed then', async () => {
  const k = home(); k._fn.activeOnes.set('cameras', { custom: [{ id: 'camera.yard', nameLabel: 'Yard' }, { id: 'camera.door', nameLabel: 'Door' }] });
  set(null); assert.deepEqual(signsOf(k).at(-1), { sort: 'cameras', name: 'Cameras', one: [{ id: 'camera.door', name: 'Door' }, { id: 'camera.yard', name: 'Yard' }] });
  const a = sign('cameras', 'camera.yard'), b = sign('cameras', 'camera.door'); k._scen.add(a, b);
  const el = element(); mount({ k, isOpen: new Set(['skylt-cameras']), status() {} }, el); el.tap('cameras:camera.yard', false); assert.deepEqual([a.visible, b.visible], [false, true]); el.tap('cameras', false); assert.equal(b.visible, false);
  assert.match(await readFile(new URL(W + 'fn/cameras.js', import.meta.url), 'utf8'), /pickUp\(e\)[\s\S]*?!sp\.visible/); set(null);
});
