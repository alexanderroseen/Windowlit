import test from 'node:test';
import assert from 'node:assert/strict';

const elements = {};
globalThis.self = globalThis;
globalThis.window ??= globalThis;
globalThis.HTMLElement ??= class { getAttribute(k) { return this.at?.[k] ?? null; } setAttribute(k, v) { (this.at ??= {})[k] = v; } };
globalThis.customElements ??= {get: name => elements[name], define: (name, type) => { elements[name] = type; }};
const base = '../custom_components/windowlit/www/windowlit/';
const {canControl} = await import(base + 'fn/quick-model.js');
const {actionMode} = await import(base + 'fn/quick-card.js');
const {tile} = await import(base + 'fn/quick-lamp-sheet.js');
const {Adjust} = await import(base + 'fn/adjust.js');
const {ControlPanel} = await import(base + 'fn/ui/styrpanel.js');
await import(base + 'plants/windowlit-plant-map.js');
const QuickCard = elements['windowlit-quick-card'];
const PlantMap = Object.values(elements).find(type => type.prototype._sparaPos);
const settle = () => new Promise(resolve => setTimeout(resolve, 5));
const HELPER = 'input_text.sg_justera';

test('scenes and buttons that never ran can be used, lost ones cannot', () => {
  const h = {states: {
    'scene.evening': {state: 'unknown', attributes: {}}, 'button.bell': {state: 'unknown', attributes: {}},
    'scene.gone': {state: 'unavailable', attributes: {}}, 'lock.door': {state: 'unknown', attributes: {}}}};
  assert.equal(canControl(h, 'scene.evening'), true);
  assert.equal(canControl(h, 'button.bell'), true);
  assert.equal(canControl(h, 'scene.gone'), false);
  assert.equal(canControl(h, 'lock.door'), false);
  const mode = actionMode(h, 'scene.evening');
  assert.equal(mode.dead, false);
  assert.equal(mode.run, true);
});

test('lights with an unknown state can be used and say so, unavailable ones stay blocked', () => {
  const h = {states: {'light.new': {state: 'unknown', attributes: {}}, 'light.gone': {state: 'unavailable', attributes: {}}, 'switch.new': {state: 'unknown', attributes: {}}}};
  assert.equal(canControl(h, 'light.new'), true);
  assert.equal(canControl(h, 'light.gone'), false);
  assert.equal(canControl(h, 'switch.new'), false);
  const mode = actionMode(h, 'light.new');
  assert.deepEqual([mode.dead, mode.toggle, mode.text], [false, true, 'Unknown state']);
  assert.equal(actionMode(h, 'light.gone').dead, true);
  assert.match(tile(h, 'light.new', ''), /<span class="v">Unknown state<\/span>/);
});

test('a light that never reports its state gives a notice instead of a failure', t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const h = {states: {'light.new': {state: 'unknown', attributes: {}}}, calls: [],
    async callService(...call) { this.calls.push(call); }};
  const card = Object.assign(new QuickCard(), {_h: h, _about() {}, _receipt(text, error) { this.last = [text, !!error]; }});
  card._act({entity: 'light.new'}, actionMode(h, 'light.new'), 'New');
  assert.deepEqual(h.calls, [['light', 'turn_on', {entity_id: 'light.new'}, undefined, false]]);
  t.mock.timers.tick(5000);
  assert.match(card.last[0], /does not report/);
  assert.equal(card.last[1], false);
  assert.equal(card._over, null);
});

test('a quick action does not stay busy after the card is removed and shown again', () => {
  const card = new QuickCard();
  card._over = {e: 'light.desk', want: true};
  card.disconnectedCallback();
  assert.equal(card._over, null);
});

test('a failed adjustment keeps the last level the light accepted', async () => {
  const id = 'light.desk', states = {[id]: {state: 'on', attributes: {brightness: 100}}}, sent = [];
  let fail = false;
  const a = new Adjust({_hass: {states}, _call: async (d, s, e, x) => { sent.push(x.brightness); return !fail; }});
  a.assign({light: [id]}, 10);
  await settle();
  states[id].attributes.brightness = 110;
  fail = true;
  a.assign({light: [id]}, 20);
  a.assign({light: [id]}, 30);
  await settle();
  assert.equal(a.of({light: [id]}), 10);
  fail = false;
  a.assign({light: [id]}, 0);
  assert.equal(sent.at(-1), 100);
});

test('late echoes of our own saves do not undo the newest adjustment', () => {
  const id = 'light.desk', saved = [];
  const states = {[id]: {state: 'on', attributes: {brightness: 100}}, [HELPER]: {state: ''}};
  const a = new Adjust({_call: async () => true,
    _hass: {states, callService: async (d, s, x) => { saved.push(x.value); }}});
  a.assign({light: [id]}, 10);
  a.assign({light: [id]}, 20);
  for (const state of saved) { states[HELPER] = {state}; a.koll(); }
  assert.equal(a.eo[id], 20);
  states[HELPER] = {state: saved[0]};
  a.koll();
  assert.equal(a.eo[id], 10, 'another screen can still go back to an earlier value');
});

test('a home without rooms still shows lock and alarm warnings', () => {
  const k = {getAttribute: () => '2', _chipsEl: {classList: {toggle() {}, contains() { return false; }}}, _on: () => false,
    shadowRoot: {activeElement: null}, _data: {roomGroups: []}, _hass: {user: {is_admin: true}, states: {
      'lock.front': {entity_id: 'lock.front', state: 'unlocked', attributes: {}}}}};
  const panel = new ControlPanel(k);
  panel.el = {setAttribute() {}, removeAttribute() {}, hasAttribute: () => false, contains: () => false, innerHTML: ''};
  panel.update();
  assert.match(panel.el.innerHTML, /Draw the house/);
  assert.match(panel.el.innerHTML, /unlocked/);
});

const plantView = extra => Object.assign(new PlantMap(), {_rita() {}, _visaInfo() {}, _hjalp() {}, _startaFolj() {},
  _laddaAnalys() {}, _gpsStopp() {}, _status(text) { this.message = text; }}, extra);

test('a short connection loss keeps the plant form open, lost admin rights close it', () => {
  let closed = 0;
  const view = plantView({_hass: {user: {is_admin: true}}, _E: {}, _ladda() {},
    shadowRoot: {getElementById: id => id === 'dlg' ? {close() { closed++; }} : {}}});
  view.hass = {connected: false};
  assert.equal(closed, 0);
  view.hass = {states: {}, user: {is_admin: false}};
  assert.equal(closed, 1);
});

test('a connection loss does not redraw a plant while it is dragged', () => {
  let draws = 0;
  const view = plantView({_hass: {user: {is_admin: true}}, _drar: true, _rita() { draws++; },
    shadowRoot: {getElementById: () => ({close() {}})}});
  view.hass = {connected: false};
  assert.equal(draws, 0);
  assert.equal(view._vantar, true);
});

test('an unsaved keyboard move is put back when the connection is lost', async () => {
  const view = plantView({_hass: {user: {is_admin: true}}, _offline: true, _pos: {a: [4, 5]}});
  await view._sparaPos('a', [4, 5], {finns: true, p: [1, 2]});
  assert.deepEqual(view._pos.a, [1, 2]);
});

test('a failed reload keeps the plants and positions already shown', async () => {
  const view = plantView({_hass: {user: {is_admin: true}}, _data: [{id: 'V001'}], _reg: {plants: {}}, _pos: {V001: [1, 2]}});
  view._D = {ladda: async () => { throw Error('offline'); }};
  await view._ladda();
  assert.equal(view._data.length, 1);
  assert.deepEqual(view._pos, {V001: [1, 2]});
  view._D = {ladda: async () => ({fil: {}, reg: null, plants: [], pos: {}, posFel: true, regFel: 'timeout'})};
  await view._ladda();
  assert.equal(view._data.length, 1);
  assert.deepEqual(view._pos, {V001: [1, 2]});
  assert.match(view.message, /last loaded/);
});

test('unnamed rooms get the same name in the 3D view as in the house planner', async () => {
  const {buildHouse, normPlan} = await import(base + 'fn/planbuild.js');
  const plan = normPlan({wallList: [{id: 'v1', a: [0, 0], b: [4, 0], t: .15, storey: 0}],
    room: [{id: 'r1', nameLabel: '', p: [[0, 0], [4, 0], [4, 3], [0, 3]], storey: 0}]});
  assert.equal(buildHouse(plan).roomGroups[0].nameLabel, 'Room 1');
});
