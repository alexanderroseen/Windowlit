// Tap a sensor and then a light (fn/point-automation.js): what the editor of Home Assistant is filled in with, what can never be chosen, and how it is left in the middle.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { body } from './dashboard-page.mjs';
const FILE = '../custom_components/windowlit/www/windowlit/fn/point-automation.js', M = await import(FILE), { default: feature, sensors, lights, sensorKind, lightKind, onePress, fill, ID } = M;
const { Mode } = await import('../custom_components/windowlit/www/windowlit/fn/mode.js');
const tick = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

const S = {
  'binary_sensor.hall': ['off', { device_class: 'motion', friendly_name: 'Hall motion' }], 'binary_sensor.desk': ['off', { device_class: 'occupancy', friendly_name: 'Desk' }], 'binary_sensor.front': ['off', { device_class: 'door', friendly_name: 'Front door' }],
  'binary_sensor.pane': ['off', { device_class: 'window', friendly_name: 'Window' }], 'event.remote_action': ['unknown', { event_types: ['double', 'single', 'hold'], friendly_name: 'Remote' }], 'event.wall': ['unknown', { device_class: 'button', event_types: ['on', 'off'], friendly_name: 'Wall switch' }],
  'light.lamp': ['off', { friendly_name: 'Floor lamp' }], 'light.all': ['off', { friendly_name: 'Ceiling', entity_id: ['light.a', 'light.b'] }], 'group.evening': ['off', { friendly_name: 'Evening', entity_id: ['light.lamp', 'light.a'] }],
  // never
  'lock.front': ['locked', {}], 'alarm_control_panel.home': ['disarmed', {}], 'cover.garage': ['closed', { device_class: 'garage' }], 'cover.gate': ['closed', { device_class: 'gate' }], 'siren.s': ['off', {}], 'binary_sensor.garage': ['off', { device_class: 'garage_door' }],
  'binary_sensor.bolt': ['off', { device_class: 'lock' }], 'binary_sensor.smoke': ['off', { device_class: 'smoke' }], 'binary_sensor.co': ['off', { device_class: 'carbon_monoxide' }], 'group.mixed': ['off', { entity_id: ['light.lamp', 'lock.front'] }], 'group.locks': ['off', { entity_id: ['lock.front'] }],
  'switch.pump': ['off', {}], 'cover.blind': ['open', { device_class: 'blind' }], 'sensor.temp': ['20', { device_class: 'temperature' }], 'event.update': ['unknown', {}], 'light.setting': ['off', {}], 'binary_sensor.hiddenone': ['off', { device_class: 'motion' }],
};
const NEVER = ['lock.front', 'alarm_control_panel.home', 'cover.garage', 'cover.gate', 'siren.s', 'binary_sensor.garage', 'binary_sensor.bolt', 'binary_sensor.smoke', 'binary_sensor.co'];
const home = (o = {}) => ({ language: 'en', locale: { language: 'en' }, config: { version: '2026.12.3' }, user: { is_admin: true }, areas: { hall: { name: 'Hall' } }, devices: {}, calls: [], callService(...a) { this.calls.push(a); }, callWS(m) { this.calls.push(m); return Promise.resolve(null); }, callApi(...a) { this.calls.push(a); return Promise.resolve(null); },
  entities: { 'light.setting': { entity_category: 'config' }, 'binary_sensor.hiddenone': { hidden: true }, 'light.lamp': { area_id: 'hall' }, 'binary_sensor.hall': { area_id: 'hall' } }, states: Object.fromEntries(Object.entries(S).map(([id, [state, attributes]]) => [id, { entity_id: id, state, attributes }])), ...o });

document.querySelector = (s) => body.querySelector(s);
const open = [], copied = [], said = [];
globalThis.addEventListener ??= () => {}; Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async (t) => { copied.push(t); } } } });
/** The card, with one thing under the finger: { sign, thing, mesh, light }. */
function card({ admin = true, h = home(), limited = false, opener, start = true } = {}) {
  const opened = [], host = document.createElement('div'); body.append(host); const root = host.attachShadow(), marks = []; const ha = document.createElement('home-assistant'); if (!h.demo) body.append(ha);
  const k = { isAdmin: () => admin, _hass: h, _fn: { limited: () => limited }, shadowRoot: root, _displayMode: 0, _assignDisplayMode(m) { this._displayMode = m; }, _withoutMotion: () => true, _data: { openings: [{ ent: 'binary_sensor.front', object: ['door_leaf'] }] },
    _entChoice: new Set(['lamps', 'motion']), shown: [], async _entShow() { this.shown.push([...this._entChoice]); }, _entPoint: () => ({ x: 1, y: 2, z: 3 }), _highlight: (...a) => marks.push(a[2] ? 'on' : 'off'), dispatchEvent() {},
    _pickUp: (e) => (e.mesh ? { object: { name: e.mesh } } : null), _pickUpEnt: (e) => e.sign || null, _pickUpEntity: (e, c) => (c && c.light ? e.light : e.thing) || null, _ovRow() { const r = document.createElement('div'); r.className = 'ovrad'; root.append(r); this.row = r; return r; }, _ovTakeAway() { this.row.remove(); this.gone = true; } };
  k._mode = new Mode(k); const p = Object.create(feature); p.opener = opener || (async (c) => { opened.push(c); return 'ok'; }); p.toast = (t) => said.push(t); p.start({ card: k }); open.push(() => { if (!k.gone) p.stop(); host.remove(); ha.remove(); });
  const c = { k, p, h, opened, marks, $: (s) => k.row.querySelector(s), text: () => c.$('.pasagt').textContent, press: async (e) => { assert.equal(k._pressHook(e), true, 'the press goes no further'); await tick(); }, act: async (a) => { c.$(`[data-act="${a}"]`).click(); await tick(); },
    pick: (key, id) => { const s = c.$(`[data-pick="${key}"]`); s.value = id; s.dispatchEvent({ type: 'change', target: s, stopPropagation() {} }); }, esc: async (path) => { const e = { type: 'keydown', key: 'Escape', composedPath: () => path || [k], preventDefault() { this.stopped = true; }, stopPropagation() {} }; globalThis.dispatchEvent(e); await tick(); return !!e.stopped; } };
  return start ? c.act('start').then(() => c) : c;
}
afterEach(() => { for (const f of open.splice(0)) f(); copied.length = said.length = 0; });

// ---------- what is filled in ----------
const parts = (c) => [c.triggers, c.conditions, c.actions];
for (const to of ['light.lamp', 'light.all', 'group.evening']) {
  test(`motion, a door and a button with ${to}`, async () => {
    const act = (action) => [{ action, target: { entity_id: to } }];
    for (const [from, trigger, conditions, action] of [
      ['binary_sensor.hall', { from: 'off', to: 'on' }, [], 'light.turn_on'], ['binary_sensor.front', { from: 'off', to: 'on' }, [], 'light.turn_on'],
      ['event.remote_action', { not_from: ['unavailable'], not_to: ['unavailable', 'unknown'] }, [{ condition: 'state', entity_id: 'event.remote_action', attribute: 'event_type', state: 'single' }], 'light.toggle']]) {
      const c = await card(); await c.press({ sign: from }); assert.equal(c.opened.length, 0); await c.press({ thing: to }); assert.equal(c.opened.length, 1, from);
      assert.deepEqual(parts(c.opened[0]), [[{ trigger: 'state', entity_id: from, ...trigger }], conditions, act(action)]); assert.equal(c.opened[0].mode, 'single'); assert.ok(c.opened[0].alias);
      assert.deepEqual(c.h.calls, [], 'nothing is saved and nothing is controlled'); assert.equal(c.k._pressHook, null); assert.match(said.at(-1), /Check it and press Save/); assert.match(copied.at(-1), /entity_id: "/);
    }
  });
}
test('the name says what happens, and an older Home Assistant gets its own words', () => {
  const h = home(); assert.equal(fill(h, 'binary_sensor.hall', 'light.lamp').alias, 'Hall motion notices somebody: turn on Floor lamp'); assert.equal(fill(h, 'binary_sensor.front', 'light.all').alias, 'Front door is opened: turn on Ceiling'); assert.equal(fill(h, 'event.remote_action', 'light.lamp').alias, 'Remote is pressed: turn Floor lamp on or off');
  const on = fill(h, 'event.wall', 'light.lamp'); assert.equal(on.actions[0].action, 'light.turn_on'); assert.equal(on.conditions[0].state, 'on');
  const old = fill(home({ config: { version: '2024.9.1' } }), 'binary_sensor.hall', 'light.lamp'); assert.deepEqual([old.trigger[0].platform, old.action[0].service, old.condition], ['state', 'light.turn_on', []]); assert.equal(old.triggers, undefined);
});
test('one press of a button, whatever its maker calls it', () => {
  for (const [types, want] of [[['initial_press', 'repeat', 'short_release', 'long_release'], 'short_release'], [['double_left', 'single_left', 'single_right'], 'single_left'], [['brightness_move_up', 'on', 'off'], 'on'], [['multi_press_1', 'multi_press_2', 'long_press'], 'multi_press_1'], [['ring', 'motion'], 'ring'], [['off', 'toggle', 'on'], 'toggle'], [['hold'], 'hold'], [[], null], [undefined, null]]) assert.equal(onePress(types), want, String(types));
  const h = home(); delete h.states['event.wall'].attributes.event_types; assert.deepEqual(fill(h, 'event.wall', 'light.lamp').conditions, []);
});

// ---------- what can be chosen ----------
test('locks, alarms and garage doors are in no list, and neither is a group with a lock in it', () => {
  const h = home(), l = [...sensors(h), ...lights(h)].map((x) => x.id);
  assert.deepEqual(l.sort(), ['binary_sensor.desk', 'binary_sensor.front', 'binary_sensor.hall', 'binary_sensor.pane', 'event.remote_action', 'event.wall', 'group.evening', 'light.all', 'light.lamp']);
  for (const id of [...NEVER, 'group.mixed', 'group.locks', 'light.setting', 'binary_sensor.hiddenone', 'nothing.here']) { assert.equal(sensorKind(h, id), null, id); assert.equal(lightKind(h, id), null, id); }
  assert.equal(lights(h).find((x) => x.id === 'light.lamp').name, 'Floor lamp · Hall'); assert.equal(sensors(h).find((x) => x.id === 'binary_sensor.hall').name, 'Hall motion', 'the room is not said twice');
});
test('a press on a lock, an alarm or a garage door chooses nothing, opens nothing and controls nothing, first or second', async () => {
  const c = await card();
  for (const step of [0, 1]) { for (const id of NEVER) { await c.press({ thing: id }); assert.match(c.text(), /^Locks, alarms and garage doors cannot be chosen/, id); assert.equal(c.p.from, step ? 'binary_sensor.hall' : null); assert.equal(c.p.to, null); } await c.press({ sign: 'binary_sensor.hall' }); }
  for (const id of [...NEVER, 'group.mixed']) { c.pick('to', id); assert.equal(c.p.to, null, id); c.pick('from', id); assert.equal(c.p.from, null, id); c.pick('from', 'binary_sensor.hall'); }
  c.p.to = 'lock.front'; await c.p.openUp(); assert.equal(c.p.to, null); assert.deepEqual([c.opened, c.h.calls], [[], []]);
});
test('a door with a lock: the press finds the sensor of the door', async () => { const c = await card(); await c.press({ thing: 'lock.front', mesh: 'door_leaf' }); assert.equal(c.p.from, 'binary_sensor.front'); });
test('in the wrong order or beside: it says what to do. A second sensor takes the place of the first, and a spot is its lamp', async () => {
  const c = await card(); await c.press({ thing: 'light.lamp' }); assert.match(c.text(), /^Tap the sensor first/); await c.press({}); assert.match(c.text(), /^No sensor there/); await c.press({ sign: 'binary_sensor.hall' }); assert.match(c.text(), /^Hall motion is chosen\. Now tap a light/);
  await c.press({}); assert.match(c.text(), /^No light there/); await c.press({ sign: 'binary_sensor.desk' }); assert.equal(c.p.from, 'binary_sensor.desk'); assert.equal(c.$('[data-pick="from"]').value, 'binary_sensor.desk'); await c.press({ sign: 'binary_sensor.hall', light: 'light.lamp#2' }); assert.equal(c.opened[0].actions[0].target.entity_id, 'light.lamp');
});
test('what is hidden in Windowlit is not in the lists and cannot be tapped', async () => { const c = await card({ start: false }); c.k._isHidden = (kind, id) => kind + id === 'entbinary_sensor.hall' || kind + id === 'lamplight.lamp'; await c.act('start'); const l = c.k.row.querySelectorAll('option').map((o) => o.getAttribute('value')); assert.ok(l.includes('light.all') && !l.includes('light.lamp') && !l.includes('binary_sensor.hall')); await c.press({ sign: 'binary_sensor.hall' }); assert.equal(c.p.from, null); });

// ---------- the keyboard ----------
test('with the keyboard: two lists with names and a button. A choice in a list never leaves the page by itself', async () => {
  const c = await card(); assert.equal(c.k.shadowRoot.activeElement, c.$('[data-pick="from"]')); for (const s of c.k.row.querySelectorAll('select')) assert.ok(s.closest('label').textContent.length > 3); assert.equal(c.$('.pasagt').getAttribute('role'), 'status');
  await c.act('open'); assert.equal(c.opened.length, 0); assert.equal(c.k.shadowRoot.activeElement, c.$('[data-pick="from"]'), 'what is missing gets the focus'); c.pick('from', 'binary_sensor.front'); assert.match(c.text(), /^Front door is chosen/);
  await c.act('open'); assert.equal(c.k.shadowRoot.activeElement, c.$('[data-pick="to"]')); c.pick('to', 'light.all'); await tick(); assert.equal(c.opened.length, 0); assert.match(c.text(), /Press Open in Home Assistant/); await c.act('open'); assert.equal(c.opened.length, 1);
});

// ---------- cancelled in the middle ----------
const isOff = (c) => { assert.equal(c.p.turnedOn, false); assert.equal(globalThis.on.keydown?.size || 0, 0, 'no key is listened for'); assert.equal(c.k._pressHook, null); assert.deepEqual([...c.k._entChoice], ['lamps', 'motion'], 'the layers are as they were'); assert.equal(c.k._entLent.size, 0); assert.equal(c.marks.at(-1), 'off'); assert.deepEqual([c.p.from, c.p.to, c.opened.length], [null, null, 0]); assert.ok(c.$('[data-act="start"]')); };
test('Escape takes one step back at a time, and Cancel all of it', async () => {
  const c = await card(); assert.deepEqual([...c.k._entChoice], ['lamps', 'motion', 'opening', 'button']); await c.press({ sign: 'binary_sensor.hall' }); assert.equal(c.marks.at(-1), 'on'); assert.equal(await c.esc(), true); assert.equal(c.p.from, null); assert.equal(c.p.turnedOn, true); assert.equal(c.$('[data-pick="from"]').value, '');
  assert.equal(await c.esc([{ localName: 'ha-dialog' }]), false, 'Escape in a dialog of Home Assistant is for the dialog'); assert.equal(c.p.turnedOn, true); await c.esc(); isOff(c); assert.match(c.text(), /^Cancelled/); assert.equal(await c.esc(), false, 'nothing listens any more');
  await c.act('start'); await c.press({ sign: 'binary_sensor.hall' }); c.$('[data-act="cancel"]').focus(); await c.act('cancel'); isOff(c); assert.equal(c.k.shadowRoot.activeElement, c.$('[data-act="start"]'));
});
test('another tool, another part of the menu, a card that is taken away and a right that is taken away all end it', async () => {
  let c = await card(); await c.press({ sign: 'binary_sensor.hall' }); c.k._mode.register({ id: 'furnish', active: () => false, close() {} }); await c.k._mode.opens('furnish'); isOff(c); c = await card(); await c.k._mode.swap('styr'); isOff(c);
  c = await card(); await c.press({ sign: 'binary_sensor.hall' }); const { k } = c; c.p.stop(); assert.equal(k._pressHook, null); assert.equal(k.gone, true); assert.equal(k._mode.tools.size, 0); assert.deepEqual([...k._entChoice], ['lamps', 'motion']);
  c = await card(); c.k.isAdmin = () => false; c.p.update(); isOff(c);
});
test('cancelled while the text is being copied: the editor does not open', async () => {
  for (const way of ['cancel', 'esc']) { let go; const c = await card(), was = navigator.clipboard.writeText; navigator.clipboard.writeText = () => new Promise((r) => { go = r; }); await c.press({ sign: 'binary_sensor.hall' }); await c.press({ thing: 'light.lamp' }); if (way === 'esc') await c.esc(); else await c.act('cancel'); go(); await tick(); navigator.clipboard.writeText = was; isOff(c); }
});
test('a drawing that is not saved: whoever goes on with it stays there', async () => { const c = await card({ start: false }); c.k._mode.opens = async () => false; await c.act('start'); assert.equal(c.p.turnedOn, false); assert.equal(c.k._pressHook, undefined); });

// ---------- who, and when it does not work ----------
test('only an administrator, and not on the screen of a child or a babysitter', async () => {
  for (const o of [{ admin: false }, { limited: true }]) { const c = await card(o); assert.equal(c.p.turnedOn, false); assert.match(c.text(), /Only an administrator/); }
  const c = await card(); await c.press({ sign: 'binary_sensor.hall' }); c.k.isAdmin = () => false; await c.press({ thing: 'light.lamp' }); assert.equal(c.opened.length, 0); assert.equal(c.p.turnedOn, false);
});
test('a home without a sensor or without a light says so', async () => { for (const [d, re] of [[/^(binary_sensor|event)/, /no motion sensor/], [/^(light|group)/, /no light/]]) { const h = home(); for (const id of Object.keys(h.states)) if (d.test(id)) delete h.states[id]; const c = await card({ h }); assert.match(c.text(), re); assert.equal(c.p.turnedOn, false); } });
test('the sensor is taken out of Home Assistant in the middle: it is asked for again', async () => { const c = await card(); await c.press({ sign: 'binary_sensor.hall' }); delete c.h.states['binary_sensor.hall']; await c.press({ thing: 'light.lamp' }); assert.equal(c.opened.length, 0); assert.equal(c.p.from, null); assert.match(c.text(), /^Tap a motion sensor/); });
test('the editor cannot be filled in: the text is copied, or shown when the page may not copy', async () => {
  const fails = async () => 'error'; let c = await card({ opener: fails }); await c.press({ sign: 'binary_sensor.hall' }); await c.press({ thing: 'light.lamp' }); assert.match(said.at(-1), /The YAML is copied/); assert.equal(c.$('textarea'), null);
  const was = navigator.clipboard; navigator.clipboard = undefined; c = await card({ opener: fails }); await c.press({ sign: 'binary_sensor.hall' }); await c.press({ thing: 'light.lamp' }); assert.match(said.at(-1), /The YAML is under Design/); assert.match(c.$('textarea').textContent, /entity_id: "light\.lamp"/);
  c = await card({ opener: async () => { c.p.stop(); return 'error'; } }); await c.press({ sign: 'event.wall' }); await c.press({ thing: 'light.lamp' }); const next = await card({ start: false }); assert.match(next.$('textarea').textContent, /event\.wall/, 'the card that comes after it has the text'); assert.equal((await card({ start: false })).$('textarea'), null, 'once');
  navigator.clipboard = was;
});
test('in a demo home the text is shown, since there is no Home Assistant to open', async () => { const c = await card({ h: home({ demo: true }) }); await c.press({ sign: 'binary_sensor.hall' }); await c.press({ thing: 'light.lamp' }); assert.equal(c.opened.length, 0); assert.match(c.$('textarea').textContent, /light\.turn_on/); assert.equal(c.k.shadowRoot.activeElement, c.$('textarea')); assert.ok(c.$('label[for="sgpakod"]')); });
test('the file itself calls no action and writes nothing to Home Assistant', () => { const s = readFileSync(new URL(FILE, import.meta.url), 'utf8'); assert.doesNotMatch(s, /callService|callWS|callApi|sendMessage|fetch\(|_others|_writeTo|localStorage/); assert.equal(ID, 'point-automation'); });
