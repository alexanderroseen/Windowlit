/* Lights under the picture of the house: a press on a room turns its lamps on or off, and Undo leads back to each lamp as it was. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { HouseLights, wayBack } = await import(F + 'dashboard-mode.js'), { holdRoom, dragRoom } = await import(F + 'house-mode.js');
const light = (state, a = {}) => ({ state, attributes: { supported_color_modes: ['rgb'], ...a } });
const ROOMS = [['kitchen', 'Kitchen', ['light.a', 'light.b']], ['bath', 'Bathroom', ['light.c']], ['garage', 'Garage', ['light.gone']], ['pantry', 'Pantry', []]].map(([id, nameLabel, lights]) => ({ id, nameLabel, lights, lamps: [], box: null }));
function screen() {
  const S = { 'light.a': light('on', { brightness: 40, color_mode: 'rgb', rgb_color: [255, 0, 0] }), 'light.b': light('off'), 'light.c': light('off'), 'light.gone': light('unavailable') };
  const o = { calls: [], said: [], lost: false, h: { connected: true, language: 'en', states: Object.fromEntries(Object.entries(S).map(([e, s]) => [e, { entity_id: e, ...s }])), entities: {}, devices: {}, areas: {} } };
  o.S = new HouseLights({ hass: () => o.h, lost: () => o.lost, say: (text, undo) => o.said.push({ text, undo }), redraw: () => o.S.read(o.h, ROOMS) }); o.S.send = async (c) => { o.calls.push([c.service, c.data, [...c.target.entity_id].sort()]); };
  o.set = (e, state, a = {}) => { o.h = { ...o.h, states: { ...o.h.states, [e]: { ...o.h.states[e], state, attributes: { ...o.h.states[e].attributes, ...a } } } }; }; o.end = () => { for (const id of [...o.S.pending.keys()]) o.S.settle(id); clearTimeout(o.S.rest); }; return o;
}
test('a lit room goes dark, and Undo gives the lamp its strength and colour back', async () => {
  const o = screen(); assert.equal(o.S.press(ROOMS, 'kitchen'), true); assert.deepEqual(o.calls, [['turn_off', o.calls[0][1], ['light.a']]]); const s = o.said.at(-1); assert.equal(s.text, 'Kitchen off.'); assert.equal(s.undo.label, 'Undo');
  o.set('light.a', 'off'); o.calls.length = 0; await s.undo.run(); assert.deepEqual(o.calls[0], ['turn_on', { brightness: 40, rgb_color: [255, 0, 0] }, ['light.a']]); o.end();
});
test('a dark room is lit, and Undo makes it dark', async () => {
  const o = screen(); o.S.press(ROOMS, 'bath'); assert.deepEqual(o.calls, [['turn_on', {}, ['light.c']]]); assert.equal(o.said.at(-1).text, 'Bathroom on.'); o.calls.length = 0; await o.said.at(-1).undo.run(); assert.deepEqual(o.calls, [['turn_off', {}, ['light.c']]]); o.end();
});
test('pressed twice before the lamps answer: Undo leads back to how it was from the start', async () => {
  const o = screen(); o.S.press(ROOMS, 'kitchen'); o.S.press(ROOMS, 'kitchen'); assert.deepEqual(o.calls.map((c) => c[0]), ['turn_off', 'turn_on']); o.set('light.a', 'on', { brightness: 255 }); o.calls.length = 0;
  await o.said.at(-1).undo.run(); assert.equal(o.calls[0][1].brightness, 40); assert.deepEqual(o.calls[1], ['turn_off', {}, ['light.b']]); o.end();
});
test('a room without lamps is not a matter for the lamps, and one where nothing answers says so', () => {
  const o = screen(); assert.equal(o.S.press(ROOMS, 'pantry'), false); assert.equal(o.S.press(ROOMS, 'no such'), false); assert.equal(o.S.press(ROOMS, 'garage'), true); assert.equal(o.calls.length, 0); assert.match(o.said.at(-1).text, /not responding/); o.end();
});
test('without contact nothing is sent, and it is said', () => {
  const o = screen(); o.lost = true; assert.equal(o.S.press(ROOMS, 'kitchen'), true); assert.equal(o.calls.length, 0); assert.equal(o.said.at(-1).text, 'No connection to Home Assistant'); assert.ok(!o.said.at(-1).undo); o.end();
});
test('the way back leaves out lamps that are gone', () => { const o = screen(); assert.deepEqual(wayBack(o.h, ['light.x']), []); o.end(); });

test('a finger that stays opens the room and is no press; one that moves or lifts does not', (c) => {
  c.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e9 });
  const on = {}, root = { addEventListener: (e, f) => { (on[e] ||= []).push(f); } }, opened = []; let mode = true;
  holdRoom(root, { on: () => mode, moved: () => false, open: (id) => opened.push(id) });
  const p = { dataset: { r: 'kitchen' } }, ev = (more = {}) => ({ target: { closest: () => p }, clientX: 10, clientY: 10, button: 0, detail: 1, stopPropagation() { this.stopped = true; }, preventDefault() {}, ...more }), go = (e, x) => { const v = ev(x); on[e].forEach((f) => f(v)); return v; };
  go('pointerdown'); c.mock.timers.tick(600); assert.deepEqual(opened, ['kitchen']); go('pointerup'); assert.ok(go('click').stopped); assert.ok(!go('click').stopped, 'the next press counts');
  go('pointerdown'); c.mock.timers.tick(200); go('pointerup'); c.mock.timers.tick(600); go('pointerdown'); go('pointermove', { clientX: 60 }); c.mock.timers.tick(600); assert.equal(opened.length, 1);
  mode = false; go('pointerdown'); c.mock.timers.tick(600); assert.equal(opened.length, 1);
});
test('a drag gives the lit lamps the strength, and Undo gives each of them its own back', async () => {
  const o = screen(); o.S.dim(ROOMS, 'kitchen', 70); assert.deepEqual(o.calls, [['turn_on', { brightness_pct: 70 }, ['light.a']]]); assert.equal(o.said.at(-1).text, 'Kitchen: 70 %');
  o.set('light.a', 'on', { brightness: 178 }); o.calls.length = 0; await o.said.at(-1).undo.run(); assert.deepEqual(o.calls, [['turn_on', { brightness: 40, rgb_color: [255, 0, 0] }, ['light.a']]]); o.end();
});
test('a drag in a dark room lights it, one down to nothing turns it off, and without contact nothing is sent', async () => {
  const o = screen(); o.S.dim(ROOMS, 'bath', 30); assert.deepEqual(o.calls, [['turn_on', { brightness_pct: 30 }, ['light.c']]]); o.calls.length = 0; await o.said.at(-1).undo.run(); assert.deepEqual(o.calls, [['turn_off', {}, ['light.c']]]);
  o.calls.length = 0; o.S.dim(ROOMS, 'bath', 0); assert.equal(o.calls.length, 0); o.S.dim(ROOMS, 'kitchen', 0); assert.equal(o.calls[0][0], 'turn_off');
  o.calls.length = 0; o.lost = true; o.S.dim(ROOMS, 'kitchen', 50); o.S.dim(ROOMS, 'pantry', 50); assert.equal(o.calls.length, 0); o.end();
});
test('only a finger that goes sideways dims: up and down is the page, two fingers zoom, and the click after it is no press', () => {
  const on = {}, root = { addEventListener: (e, f) => { (on[e] ||= []).push(f); } }, set = [], shown = []; let can = 40;
  dragRoom(root, { on: () => true, from: () => can, show: (id, pct) => shown.push(pct), set: (id, pct) => set.push([id, pct]) });
  const pic = { setPointerCapture() {} }, p = { dataset: { r: 'kitchen' }, closest: () => pic }, go = (e, x = 0, y = 0, more = {}) => { const v = { target: { closest: () => p }, pointerId: 1, clientX: x, clientY: y, button: 0, detail: 1, stopPropagation() { this.stopped = true; }, preventDefault() {}, ...more }; on[e].forEach((f) => f(v)); return v; };
  go('pointerdown'); go('pointermove', 20, 2); go('pointermove', 86, 2); go('pointerup', 86, 2); assert.deepEqual(set, [['kitchen', 70]]); assert.equal(shown.at(-1), null); assert.ok(go('click').stopped); assert.ok(!go('click').stopped);
  go('pointerdown'); go('pointermove', 5, 30); go('pointermove', 90, 30); go('pointerup', 90, 30); assert.equal(set.length, 1);
  go('pointerdown'); go('pointermove', 20, 0); go('pointerdown', 50, 0, { pointerId: 2 }); go('pointermove', 90, 0); go('pointerup', 90, 0); assert.equal(set.length, 1);
  go('pointerdown'); go('pointermove', 20, 0); go('pointercancel', 20, 0); assert.equal(set.length, 1); can = null; go('pointerdown'); go('pointermove', 60, 0); go('pointerup', 60, 0); assert.equal(set.length, 1);
  can = 40; go('pointerdown'); go('pointermove', 20, 0); go('pointermove', 900, 0); go('pointerup', 900, 0); assert.deepEqual(set.at(-1), ['kitchen', 100]);
});
