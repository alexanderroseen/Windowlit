import test from 'node:test';
import assert from 'node:assert/strict';
// Changes in Home Assistant are gathered: the first at once, then at most one every 250 ms and always the last. An alarm, someone at the door, the contact and the answer to a press never wait.
const { El, home, later, kinds, body, page, clean, ticks } = await import('./dashboard-page.mjs');
const W = '../custom_components/windowlit/www/windowlit/', F = W + 'fn/', { Gather, GATHER_MS, OWN_MS, press, cannotWait } = await import(F + 'gather.js'), { Readings } = await import(F + 'weak-screen.js'), { changed, Kind } = await import(F + 'quick-changes.js');
const { hidesNow, lookAgain } = await import(F + 'dashboard-state.js'), { Adjust } = await import(F + 'adjust.js'), { deviceRows } = await import(F + 'zigbee-rows.js');
delete kinds['windowlit-quick-card']; await import(F + 'quick-card.js'); await import(F + 'adjust-card.js'); await import(W + 'windowlit-zigbee-map.js');
Object.defineProperty(Object.prototype, 'getPropertyValue', { value(k) { return (this.v || {})[k] || ''; }, configurable: true }); Object.defineProperty(El.prototype, 'firstElementChild', { configurable: true, get() { return this.childNodes.find((c) => c.nodeType === 1) || null; } });
El.prototype.insertAdjacentHTML ??= function (w, html) { const e = document.createElement('div'); e.innerHTML = html; for (const c of [...e.childNodes]) this.appendChild(c); }; globalThis.getComputedStyle ??= () => ({ fontSize: '16px' }); window.CSS ??= { escape: (s) => s }; globalThis.fetch = async () => ({ ok: false, json: async () => null });
const quiet = () => press(-Infinity), wait = (ms) => new Promise((r) => setTimeout(r, ms)); test.beforeEach(quiet); test.after(() => { clean(); body.replaceChildren(); });

const P = { device_class: 'power', unit_of_measurement: 'W' }, HOME = { 'sensor.meter': ['400', P], 'sensor.temp': ['21', { device_class: 'temperature' }], 'light.a': ['off'], 'lock.a': ['locked'], 'cover.a': ['closed'], 'alarm_control_panel.a': ['disarmed'], 'binary_sensor.leak': ['off', { device_class: 'moisture' }],
  'binary_sensor.co': ['off', { device_class: 'carbon_monoxide' }], 'binary_sensor.move': ['off', { device_class: 'motion' }], 'event.front': ['2026-12-23T20:00:00Z', { device_class: 'doorbell' }], 'binary_sensor.ytterdorr_dorrklocka': ['off'], 'button.x': ['unknown', { friendly_name: 'Front doorbell' }] };
/** A card that keeps what it is told. at: the clock. */
function card(t, o = {}, brake = false) {
  t.mock.timers.reset(); t.mock.timers.enable({ apis: ['setTimeout'] }); const s = { at: 1e6, told: [], h: home(HOME) }, clock = () => s.at;
  const k = { set hass(h) { if (g.later(h) || (r && r.later(h))) return; k._hassLive = h; s.told.push([s.at, h]); } }, g = new Gather((h) => { k.hass = h; }, () => k._hassLive, { clock, ...o }), r = brake ? new Readings(k, clock) : null;
  Object.assign(s, { k, g, go(ms) { for (let i = 0; i < ms; i += 10) { s.at += 10; t.mock.timers.tick(10); } }, put(id, state, a) { s.h = later(s.h, { [id]: [String(state), a || s.h.states[id]?.attributes] }); k.hass = s.h; }, more(o) { s.h = { ...s.h, ...o }; k.hass = s.h; }, seen: (id) => k._hassLive.states[id]?.state});
  Object.defineProperty(s, 'n', { get: () => s.told.length });
  k.hass = s.h; s.go(1000); return s;
}

test('the first change at once, then at most one every 250 ms, and always the last', (t) => {
  const s = card(t); s.put('light.a', 'on'); assert.equal(s.seen('light.a'), 'on', 'after a quiet while: at once');
  const from = s.n; for (let i = 0; i < 200; i++) { s.go(10); s.put('sensor.temp', String(i)); } s.go(250); assert.equal(s.seen('sensor.temp'), '199');
  const at = s.told.slice(from - 1).map((x) => x[0]); assert.ok(at.length <= 10, String(at.length)); for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= GATHER_MS); const n = s.n; s.go(5000); assert.equal(s.n, n, 'nothing is left');
  s.put('light.a', 'off'); s.go(10); s.put('light.a', 'on'); s.go(10); s.put('light.a', 'off'); s.go(230); assert.equal(s.seen('light.a'), 'off');
});
test('an alarm and someone at the door go through at once, with the newest values, and nothing older comes after', (t) => {
  const s = card(t); let w = 0;
  for (const [id, v] of [['binary_sensor.co', 'on'], ['binary_sensor.leak', 'on'], ['alarm_control_panel.a', 'triggered'], ['binary_sensor.co', 'off'], ['event.front', '2026-12-23T21:00:00Z'], ['binary_sensor.ytterdorr_dorrklocka', 'on'], ['button.x', '2026-12-23T21:00:00Z']]) {
    s.go(1000); s.put('light.a', 'on'); s.go(20); s.put('sensor.meter', ++w); const n = s.n; assert.notEqual(s.seen('sensor.meter'), String(w), 'waits'); s.put(id, v); assert.equal(s.seen(id), v, id); assert.equal(s.seen('sensor.meter'), String(w)); assert.equal(s.n, n + 1); s.go(1000); assert.equal(s.n, n + 1); assert.equal(s.seen(id), v);
  }
  assert.ok(!cannotWait('binary_sensor.move', { attributes: { device_class: 'motion' } })); assert.ok(!cannotWait('light.a', { attributes: {} }));
});
test('an alarm that is added while the card is open does not wait the next time', (t) => {
  const s = card(t); s.put('binary_sensor.new_smoke', 'off', { device_class: 'smoke' }); s.go(300); s.put('sensor.temp', '1'); s.go(10); s.put('binary_sensor.new_smoke', 'on'); assert.equal(s.seen('binary_sensor.new_smoke'), 'on');
  const late = card(t); late.put('binary_sensor.late', 'off', {}); late.go(300); late.put('binary_sensor.late', 'off', { device_class: 'gas' }); late.go(300); late.put('light.a', 'on'); late.go(10); late.put('binary_sensor.late', 'on'); assert.equal(late.seen('binary_sensor.late'), 'on', 'its kind came later');
});
test('the contact, the user, the language, the colours and the names of the home go through at once', (t) => {
  const s = card(t); for (const o of [{ connected: false }, { connected: true }, { user: { id: 'b' } }, { language: 'sv' }, { locale: { language: 'sv' } }, { themes: { darkMode: true } }, { entities: {} }]) { s.go(1000); s.put('sensor.temp', '1'); s.go(10); const n = s.n; s.more(o); assert.equal(s.n, n + 1, JSON.stringify(o)); assert.equal(s.k._hassLive, s.h); }
  const line = { connected: true }; s.more({ connection: line }); s.go(10); const n = s.n; line.connected = false; s.put('sensor.temp', '2'); assert.equal(s.n, n + 1, 'the same connection, now without contact');
  s.go(10); const m = s.n; s.more({ callWS() {} }); assert.equal(s.n, m, 'a new function is no news'); s.go(300); assert.equal(s.k._hassLive, s.h);
});
test('the answer to a press never waits, and what only happens by itself does', (t) => {
  const s = card(t); s.put('sensor.temp', '1'); s.go(10); press(performance.now() - OWN_MS * 2); s.put('light.a', 'on'); assert.equal(s.seen('light.a'), 'off', 'nobody has pressed anything');
  s.go(300); const real = card(t, { clock: () => performance.now() }); real.put('sensor.temp', '5'); window.dispatchEvent({ type: 'click' }); real.put('lock.a', 'unlocked'); assert.equal(real.seen('lock.a'), 'unlocked'); real.put('cover.a', 'open'); assert.equal(real.seen('cover.a'), 'open', 'every answer');
  real.put('binary_sensor.move', 'on'); assert.equal(real.seen('binary_sensor.move'), 'off'); quiet(); let asks = true; const b = card(t, { busy: () => asks }); b.put('sensor.temp', '1'); b.go(10); b.put('light.a', 'on'); assert.equal(b.seen('light.a'), 'on', 'a slow lamp: the card still waits for it'); asks = false;
});
test('drawn again with what it has: what waits goes on waiting, but nothing from another home comes after a change of home', (t) => {
  const s = card(t); s.put('light.a', 'on'); s.go(10); s.put('light.a', 'off'); s.k.hass = s.k._hassLive; assert.equal(s.seen('light.a'), 'on'); s.go(250); assert.equal(s.seen('light.a'), 'off');
  s.put('sensor.temp', '7'); s.go(10); s.put('sensor.temp', '8'); const other = home({}, { demo: true }); s.k._hassLive = other; s.k.hass = other; s.go(1000); assert.equal(s.k._hassLive, other);
});
test('a page that sleeps: a late timer does not hold back the next change', (t) => {
  const s = card(t); s.put('sensor.temp', '1'); s.at += 10; s.put('sensor.temp', '2'); s.at += 60e3; s.put('sensor.temp', '3'); assert.equal(s.seen('sensor.temp'), '3'); const n = s.n; t.mock.timers.tick(5000); assert.equal(s.n, n);
});
test('hidden: nothing is given, and once when it is seen again; gathered already: nothing waits', (t) => {
  let hidden = false; const s = card(t, { still: () => hidden }); s.put('light.a', 'on'); s.go(10); s.put('sensor.temp', '1'); hidden = true; const n = s.n; for (let i = 0; i < 50; i++) { s.go(100); s.put('sensor.temp', String(i)); } s.put('binary_sensor.co', 'on'); assert.equal(s.n, n);
  hidden = false; assert.equal(s.g.wake(), true); assert.equal(s.n, n + 1); assert.equal(s.seen('sensor.temp'), '49'); assert.equal(s.seen('binary_sensor.co'), 'on'); assert.equal(s.g.wake(), false); s.go(1000); assert.equal(s.n, n + 1);
  const d = card(t, { through: () => true }), m = d.n; for (let i = 0; i < 5; i++) d.put('sensor.temp', String(100 + i)); assert.equal(d.n, m + 5);
});
test('the brake of measured values works inside it, and the last value still comes', (t) => {
  const s = card(t, {}, true); s.go(3000); const from = s.n; for (let i = 0; i < 300; i++) { s.go(10); s.put('sensor.meter', String(i)); } assert.ok(s.n - from <= 3, String(s.n - from)); s.go(2300); assert.equal(s.seen('sensor.meter'), '299');
  s.put('sensor.meter', '1'); s.go(10); s.put('sensor.meter', '2'); s.put('binary_sensor.co', 'on'); assert.equal(s.seen('binary_sensor.co'), 'on'); assert.equal(s.seen('sensor.meter'), '2');
});
test('the home is compared once for each time the card is told, not for each change', (t) => {
  const s = card(t); let read = 0; const seen = (h) => ({ ...h, states: new Proxy(h.states, { ownKeys(o) { read++; return Reflect.ownKeys(o); } }) }); s.k.hass = s.h = seen(s.h); s.go(300); read = 0; const from = s.n;
  for (let i = 0; i < 100; i++) { s.go(10); s.h = seen({ ...s.h, states: { ...s.h.states, 'sensor.temp': { state: String(i), attributes: {} } } }); read = i ? read - 1 : 0; s.k.hass = s.h; }   // the copy above reads it once
  assert.ok(read <= (s.n - from) * 2, `${read} for ${s.n - from}`);
});

// ---------- the cards ----------
const quick = (h, conf = {}) => { const k = Object.assign(new kinds['windowlit-quick-card'](), { tag: 'quick' }); k.setConfig({ type: 'x', image: false, actions: [{ entity: 'light.a' }], ...conf }); body.append(k); k.hass = h; return k; };
const lamp = (k) => k.shadowRoot.querySelector('.ac .h')?.getAttribute('aria-pressed'), drawn = (k) => { const was = k._draw, c = { n: 0 }; k._draw = function () { const missed = document.hidden; was.call(this); if (!missed) c.n++; }; return c; };
test('the quick card: gathered, the last one comes, an own press does not wait', async () => {
  let h = home(HOME); const k = quick(h); await ticks(); k.hass = h = later(h, { 'sensor.temp': ['1'] }); const c = drawn(k); for (let i = 0; i < 20; i++) k.hass = h = later(h, { 'light.a': [i % 2 ? 'off' : 'on'] }); k.hass = h = later(h, { 'light.a': ['on'] });
  assert.equal(c.n, 0); assert.equal(lamp(k), 'false'); await wait(300); assert.equal(lamp(k), 'true'); assert.equal(c.n, 1);
  k.hass = h = later(h, { 'sensor.temp': ['2'] }); window.dispatchEvent({ type: 'pointerdown' }); k.hass = h = later(h, { 'light.a': ['off'] }); assert.equal(lamp(k), 'false'); k.remove();
});
test('the quick card on a hidden page draws nothing, and once when it is seen', async () => {
  let h = home(HOME); const k = quick(h), listeners = () => document.on.visibilitychange?.size || 0, before = listeners(); await ticks(); await wait(260); const c = drawn(k), see = (hidden) => { document.hidden = hidden; document.dispatchEvent({ type: 'visibilitychange' }); };
  see(true); for (let i = 0; i < 10; i++) k.hass = h = later(h, { 'light.a': [i % 2 ? 'on' : 'off'] }); k._about(); await wait(300); assert.equal(c.n, 0); assert.equal(lamp(k), 'false'); see(false); assert.equal(c.n, 1); assert.equal(lamp(k), 'true'); see(false); assert.equal(c.n, 1);
  see(true); k._about(); see(false); assert.equal(c.n, 2, 'the clock of the card has moved on'); k.remove(); assert.equal(listeners(), before - 1);
});
test('in the dashboard the quick card does not wait a second time', async () => {
  let h = home(HOME); const d = await page(h, { house: {} }), k = d._views.home.house; assert.equal(k.tagName.toLowerCase(), 'windowlit-quick-card'); const c = drawn(k); for (let i = 0; i < 4; i++) k.hass = h = later(h, { 'light.a': [i % 2 ? 'on' : 'off'] }); assert.equal(c.n, 4); clean();
});
test('guest mode: hidden at once when the switch goes on, when it comes, and after a restart', () => {
  lookAgain(); const G = 'input_boolean.guest_mode', reg = { entities: { [G]: { entity_id: G } }, config: { state: 'RUNNING' } }; let h = home({}, reg); assert.equal(hidesNow(h, {}), ''); h = later(h, { 'sensor.x': ['1'] }); assert.equal(hidesNow(h, {}), '');
  assert.equal(hidesNow(later(h, { [G]: ['on'] }), {}), 'guest', 'it comes in the same moment, on'); assert.equal(hidesNow(later(h, { 'input_boolean.party': ['on'] }), { guest: 'input_boolean.party' }), 'guest', 'chosen in the settings');
  const on = later(h, { [G]: ['on'] }); assert.equal(hidesNow(later(on, { [G]: ['off'] }), {}, 'guest'), ''); assert.equal(hidesNow(later(on, { [G]: ['unavailable'] }), {}, 'guest'), 'guest'); assert.equal(hidesNow(later(on, { [G]: null }), {}, 'guest'), '', 'taken away: as before');
  const start = { config: { state: 'STARTING' } }, empty = later(on, { [G]: null }, start); assert.equal(hidesNow(empty, {}, 'guest'), 'guest', 'a restart is no reason to show anything'); assert.equal(hidesNow(later(empty, { [G]: ['on'] }, start), {}, 'guest'), 'guest');
  const bare = home(); assert.equal(hidesNow(bare, {}), ''); const added = later(bare, { [G]: ['on'] }, { entities: { ...reg.entities } }); assert.equal(hidesNow(added, {}), 'guest', 'a new helper'); lookAgain(); assert.equal(hidesNow(later(bare, { [G]: ['on'] }), {}), 'guest', 'not in the registry');
});
test('guest mode: a switch no registry knows is found with the first change a quarter of a second later', async () => {
  lookAgain(); const h = home(); hidesNow(h, {}); const on = later(h, { 'input_boolean.guests': ['on'] }); await wait(260); assert.equal(hidesNow(later(on, { 'sensor.x': ['1'] }), {}), 'guest');
});
test('guest mode does not go through the home at each change', () => {
  lookAgain(); let n = 0; const count = (h) => ({ ...h, states: new Proxy(h.states, { ownKeys(o) { n++; return Reflect.ownKeys(o); } }) }), h = home(); for (let i = 0; i < 50; i++) hidesNow(count(h), {}); assert.ok(n <= 2, String(n));
});
test('the light level card reads the newest scene and new groups, and goes through the home only when something comes or goes', () => {
  const G = (l) => ({ entity_id: l, brightness: 100 }); let h = home({ 'light.a': ['on', { brightness: 100 }], 'light.g': ['on', G(['light.a'])], 'scene.x': ['2026-12-01'] }); const k = { _hass: h }, a = new Adjust(k); a.koll(); assert.equal(a.sc, '2026-12-01'); a.eo = { 'light.a': 10 };
  k._hass = h = later(h, { 'light.a': ['on', { brightness: 50 }] }); a.koll(); assert.equal(a.eo['light.a'], 10); k._hass = h = later(h, { 'scene.y': ['2026-12-05'] }); a.koll(); assert.equal(a.sc, '2026-12-05'); assert.deepEqual(a.eo, {}); k._hass = h = later(h, { 'scene.x': ['2026-12-09'] }); a.koll(); assert.equal(a.sc, '2026-12-09');
  const l = new Kind('light'); assert.deepEqual(l.of(h.states), ['light.a', 'light.g']); assert.equal(l.of(later(h, { 'light.a': ['off'] }).states), l.ids); assert.deepEqual(l.of(later(h, { 'light.a': null, 'light.n': ['on'] }).states), ['light.g', 'light.n'], 'as many as before, but others');
});
test('the light level card: the last change comes, and a press is answered at once', async () => {
  let h = home({ 'light.a': ['on', { brightness: 100 }], 'light.g': ['on', { entity_id: ['light.a'], brightness: 100 }] }); const k = Object.assign(new kinds['windowlit-adjust-card'](), { tag: 'x' }); k.setConfig({ type: 'x' }); body.append(k); k.hass = h; const off = () => k.shadowRoot.querySelector('input').hasAttribute('disabled'); assert.equal(off(), false);
  k.hass = h = later(h, { 'light.a': ['off'], 'light.g': ['off', { entity_id: ['light.a'] }] }); assert.equal(off(), false); await wait(300); assert.equal(off(), true); k.hass = h = later(h, { 'sensor.x': ['1'] }); press(); k.hass = h = later(h, { 'light.a': ['on', { brightness: 9 }], 'light.g': ['on', { entity_id: ['light.a'], brightness: 9 }] }); assert.equal(off(), false); k.remove();
});
test('the Zigbee map: the same rows when nothing in them has changed, and a new link quality or name is seen', () => {
  const h = home({ 'sensor.p_lqi': ['80'] }, { devices: { d: { id: 'd', name: 'Plug', area_id: 'k', identifiers: [['zha', '1']] }, o: { id: 'o', identifiers: [['x', '1']] } }, entities: { 'sensor.p_lqi': { entity_id: 'sensor.p_lqi', device_id: 'd' } }, areas: { k: { name: 'Kitchen' } } }), a = deviceRows(h);
  assert.deepEqual(a, [['Kitchen', 'Plug', 'd', '80']]); assert.equal(deviceRows(later(h, { 'light.a': ['on'] })), a); assert.equal(deviceRows(later(h, { 'sensor.p_lqi': ['12'] }))[0][3], '12'); assert.equal(deviceRows({ ...h, devices: { d: { ...h.devices.d, name: 'Lamp' } } })[0][1], 'Lamp'); assert.equal(deviceRows({ ...h, areas: { k: { name: 'Kök' } } })[0][0], 'Kök');
  const k = Object.assign(new kinds['windowlit-zigbee-map'](), { tag: 'x' }); k.setConfig({}); k.hass = h; const text = () => k.shadowRoot.querySelector('p').textContent; k.shadowRoot.querySelector('button').onclick(); assert.match(text(), /80/); k.hass = later(h, { 'sensor.p_lqi': ['12'] }); assert.match(text(), /12/); k.hass = { ...h, connected: false }; assert.match(text(), /Reconnect/); k.hass = h; assert.ok(k.shadowRoot.querySelector('button'));
});
test('the quick card: a room where a sensor of the class "moving" is on is marked as one with motion', async () => {
  const active = (dc) => { const h = home({ ...HOME, 'binary_sensor.move': ['on', { device_class: dc }] }); h.areas = { a: { area_id: 'a', name: 'A' } }; h.entities = { ...h.entities, 'light.a': { entity_id: 'light.a', area_id: 'a' }, 'binary_sensor.move': { entity_id: 'binary_sensor.move', area_id: 'a' } };
    const k = quick(h); let mode = null; k._drawImage = (m) => { mode = m; }; k._fa = 2; k._room = [{ id: 'r', nameLabel: 'R', light: ['light.a'], poly: [[0, 0], [1, 0], [1, 1]] }]; k._sig = ''; k._draw(); k.remove(); return mode.room[0].active; };
  assert.deepEqual(['motion', 'moving', 'vibration'].map(active), [true, true, false]);
});
