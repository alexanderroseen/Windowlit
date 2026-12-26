// Which entities are persons, doors, machines and so on is found once (fn/home-lists.js). The answers are to be the same as when the whole home is gone through at every change.
// BEFORE=<file url of another windowlit folder, with a slash last> compares with that code instead of with lists made from nothing at each step.
import test from 'node:test';
import assert from 'node:assert/strict';
const el = () => ({ style: {}, dataset: {}, hidden: false, setAttribute() {}, append() {}, addEventListener() {}, appendChild() {}, getContext: () => null, querySelector: () => null, querySelectorAll: () => [], classList: { toggle() {}, add() {}, remove() {} } });
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document ??= { createElement: el, head: el(), body: el(), documentElement: el(), addEventListener() {} };
const HERE = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url).href, BEFORE = process.env.BEFORE;
async function parts(w) {
  const at = (f) => import(w + 'fn/' + f), [home, ok, robots, needles, cams, bath, state, done, floors] = await Promise.all(['home.js', 'all-ok.js', 'robots.js', 'ui/nalar.js', 'camera-data.js', 'bath-cools.js', 'home-state.js', 'done.js', 'floors.js'].map(at));
  return { home: home.default, ok: ok.default, robots: robots.default, playing: needles.playingGroups, cams, bath, state, done, floors: floors.Storeys };
}
const { listsOf, HomeLists, PERSONS, ROBOTS, PLAYERS, MOTION, OPENINGS } = await import(HERE + 'fn/home-lists.js'), NEW = await parts(HERE), OLD = BEFORE ? await parts(BEFORE) : NEW;
const { GUESTS, ENTRANCES } = NEW.state, { DONE_NOW } = NEW.done;

let seed = 11; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), pick = (l) => l[Math.floor(rnd() * l.length)];
const T0 = Date.now(), AREAS = ['hall', 'kitchen', 'bath', 'garage'], SORTS = {
  person: [[undefined], ['home', 'not_home', 'unknown', 'Work']], input_boolean: [[undefined], ['on', 'off']], lock: [[undefined], ['locked', 'unlocked', 'jammed']], cover: [['garage', 'door', 'blind'], ['open', 'closed', 'opening']],
  binary_sensor: [['door', 'window', 'opening', 'garage_door', 'motion', 'occupancy', 'presence', 'moving', 'smoke', 'moisture', 'battery', 'connectivity', undefined], ['on', 'off']], light: [[undefined], ['on', 'off']], media_player: [[undefined], ['playing', 'idle']],
  vacuum: [[undefined], ['cleaning', 'docked', 'error']], lawn_mower: [[undefined], ['mowing', 'docked', 'error']], camera: [[undefined], ['idle']], climate: [[undefined], ['heat', 'off']], sensor: [['temperature', 'humidity', 'battery', 'power', undefined], ['3', '18', '95', 'Finished', 'run', 'end']] };
const NAMES = { input_boolean: ['guest_mode', 'hemma_gast', 'gastlage', 'party', 'guesswork'], sensor: ['washer_state', 'dishwasher_operation', 'tvattmaskin', 'torktumlare_status', 'printer', 'meter', 'climate'], binary_sensor: ['front_door', 'fridge_door', 'hall_motion', 'car_door', 'any_window', 'cellar'] };
class Home {
  constructor() { this.n = 0; this.t = T0 - 3e6; this.connection = {}; this.states = {}; this.entities = {}; this.devices = Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map((i) => ['d' + i, { id: 'd' + i, name: pick(['Volvo', 'Fridge', 'Hall', 'Miele', 'Sensor ' + i]) }])); this.config = {}; for (let i = 0; i < 45; i++) this.come(); }
  state(k, dc = pick(SORTS[k][0]), name = pick(['Front door', 'Kylskåp', 'Tvättmaskin', 'Window', 'Garden', 'Badrum']) + ' ' + this.n) { const at = new Date(this.t += Math.floor(rnd() * 4e4)).toISOString(); return { state: pick(SORTS[k][1]), last_changed: at, last_updated: at, attributes: { friendly_name: name, ...(dc ? { device_class: dc } : {}), ...(k === 'climate' ? { temperature: 38, current_temperature: 5 } : {}) } }; }
  come() { const k = pick([...Object.keys(SORTS), 'binary_sensor', 'binary_sensor', 'sensor', 'sensor']), e = `${k}.${pick(NAMES[k] || ['one', 'garden', 'hall'])}_${++this.n}`; this.states = { ...this.states, [e]: this.state(k) }; if (rnd() < .9) this.entities = { ...this.entities, [e]: { entity_id: e, area_id: pick(AREAS), device_id: pick([null, 'd' + Math.floor(rnd() * 8)]), platform: pick(['x', 'miele', 'template', 'mobile_app']), translation_key: pick([undefined, undefined, 'washer', 'dryer_state']), ...(rnd() < .1 ? { hidden: true } : {}) } }; return e; }
  any() { return pick(Object.keys(this.states)); }
  put(e, more) { this.states = { ...this.states, [e]: { ...this.states[e], ...more } }; }
  go(e = this.any()) { const { [e]: gone, ...rest } = this.states; this.states = rest; return [e, gone]; }
  step() {
    const e = this.any(), k = e.split('.')[0], s = this.states[e]; switch (Math.floor(rnd() * 13)) {
      case 0: this.come(); break; case 1: this.go(); break; case 2: this.go(); this.come(); break;
      case 3: this.put(e, { attributes: { ...s.attributes, device_class: pick(SORTS[k][0]) } }); break;
      case 4: this.put(e, { attributes: { ...s.attributes, friendly_name: pick(['Freezer door', 'Front door', 'Dishwasher', 'Bil']) + ' ' + this.n } }); break;
      case 5: this.put(e, { state: 'unavailable', attributes: rnd() < .3 ? { friendly_name: 'Lost' } : s.attributes }); break;
      case 6: for (const x of Object.keys(this.states)) if (this.states[x].state === 'unavailable') this.put(x, this.state(x.split('.')[0], this.states[x].attributes.device_class)); break;
      case 7: if (this.entities[e]) this.entities = { ...this.entities, [e]: { ...this.entities[e], area_id: pick(AREAS), translation_key: pick([undefined, 'dishwasher']), hidden: rnd() < .2 } }; break;
      case 8: { const [x, was] = this.go(); this.states = { ...this.states, [x.replace(/_\d+$/, '_') + ++this.n]: was }; break; }   // another entity id
      case 9: this.states = Object.fromEntries(Object.entries(this.states).sort(() => rnd() - .5).map(([x, v]) => [x, { ...v }])); break;   // a new connection
      case 10: this.config = { ...pick([{}, {}, { guest: 'input_boolean.party_1' }, { persons_not: [e] }, { parts: { guest: false } }]) }; break;
      default: for (let i = 0; i < 4; i++) { const x = this.any(); this.put(x, this.state(x.split('.')[0], this.states[x].attributes.device_class, this.states[x].attributes.friendly_name)); }
    }
  }
  hass(over = {}) { return { states: this.states, entities: this.entities, devices: this.devices, areas: {}, connection: this.connection, language: 'en', locale: { language: 'en' }, ...over }; }
}
/** What the parts of the card say about a home: everything that is read with lists. */
function said(P, h, config) {
  const out = {}, groups = AREAS.map((a) => ({ id: a, nameLabel: a, light: Object.keys(h.states).filter((e) => e.startsWith('light.') && h.entities[e]?.area_id === a), room: [a], temp: Object.keys(h.states).find((e) => h.states[e].attributes.device_class === 'temperature' && h.entities[e]?.area_id === a) }));
  const k = { _config: config, _hass: h, _hassLive: h, _scen: {}, _ambient: {}, dataset: { design: '1' }, shadowRoot: null, isAdmin: () => true, getAttribute: () => null, _now: () => T0, _ovRow: el, _entRoom: (e) => h.entities[e]?.area_id || null, _roomGroup: Object.fromEntries(groups.map((g) => [g.id, g])), _floorAssign: (n, o) => { out.floor = JSON.stringify(o); }, _doorType: {}, _touchControl: {}, _touchAlways: [],
    _data: { entityList: { garageDoor: {} }, roomGroups: groups, openings: [], room: AREAS.map((id, i) => ({ id, storey: i % 2 })), clickable: {}, planItems: {} } };
  const A = Object.assign(Object.create(P.home), { k, rad: el(), waves: { assign: (l) => { out.waves = JSON.stringify(l); } }, left() {} }); A.update(h); out.home = A.html;
  const O = Object.assign(Object.create(P.ok), { k, B: P.bath, g: { battery: 15, minutes: 30, moisture: 70, tmin: 16, tmax: 28, hiddenOnes: [], hiddenOnesTo: {} } }); out.list = JSON.stringify(O.verification(h)); out.give = JSON.stringify(O.give);
  out.storeys = JSON.stringify(Object.entries(P.floors.prototype.events.call({ k }, h)).map(([v, x]) => [v, ...x]));
  out.robots = P.robots.find.call({ k }, h).map((r) => r.id + r.st.state).join(); out.playing = [...P.playing(k)].join(); if (BEFORE) out.cams = P.cams.customCameras(h).map((c) => c.image + c.nameLabel).join(); return out;
}
/* The same questions as the parts asked before, with the whole home gone through. */
const cls = (s) => s.attributes.device_class, PLAIN = [[PERSONS, (e) => e.startsWith('person.')], [ROBOTS, (e) => e.startsWith('vacuum.') || e.startsWith('lawn_mower.')], [PLAYERS, (e) => e.startsWith('media_player.')], [MOTION, (e, s) => e.startsWith('binary_sensor.') && ['motion', 'occupancy', 'presence', 'moving'].includes(cls(s))],
  [OPENINGS, (e, s) => e.startsWith('binary_sensor.') && ['door', 'window', 'opening', 'garage_door'].includes(cls(s))], [ENTRANCES, (e, s) => (e.startsWith('binary_sensor.') && ['door', 'garage_door'].includes(cls(s))) || e.startsWith('lock.')], [GUESTS, (e) => e.startsWith('input_boolean.')], [DONE_NOW, (e, s) => e.startsWith('sensor.') && /^(finished|end)$/i.test(s.state)]];
function right(h, note) { const L = listsOf(h); assert.equal(L.size, Object.keys(h.states).length, note); for (const [i, [rule, f]] of PLAIN.entries()) assert.deepEqual([...L.of(rule)], Object.keys(h.states).filter((e) => f(e, h.states[e])), `${note}, list ${i}`); }

test('eighty made-up homes: the same answers as when everything is gone through, while entities come, go, change and fall silent', () => {
  const D = Date.now; Date.now = () => T0; const met = { home: new Set(), list: new Set(), robots: new Set(), playing: new Set(), floor: new Set(), storeys: new Set() };
  try {
    for (let n = 0; n < 80; n++) { const H = new Home();
      for (let i = 0; i < 25; i++) {
        if (i) H.step(); const h = H.hass(), note = `home ${n}, step ${i}`; right(h, note);
        const now = said(NEW, h, H.config), was = said(OLD, BEFORE ? h : { ...h, connection: {} }, H.config); assert.deepEqual(now, was, note); for (const x in met) met[x].add(now[x]);
      } }
  } finally { Date.now = D; }
  for (const x in met) assert.ok(met[x].size > (x === 'storeys' ? 5 : 15), `${x}: only ${met[x].size} different answers, the homes try too little`);
  assert.ok([...met.home].some((x) => /guests/i.test(x)) && [...met.home].some((x) => /is done|are done/.test(x)) && [...met.home].some((x) => /Since you left/.test(x)), 'guests, a machine that is done and a door since you left were all seen');
  assert.ok([...met.list].some((x) => /Not responding/.test(x)) && [...met.list].some((x) => /Smoke/.test(x)));
});
test('an alarm, a guest and a machine that is done are seen at the first change, also when the entity is new', () => {
  const H = new Home(); H.states = Object.fromEntries(Object.entries(H.states).filter(([e]) => /^(light|cover)\./.test(e)).concat(Array.from({ length: 40 }, (_, i) => ['sensor.power_' + i, { state: '4', attributes: { device_class: 'power' } }]))); said(NEW, H.hass(), {}); right(H.hass(), 'before'); const S = (state, attributes = {}) => ({ state, attributes, last_changed: new Date().toISOString() });
  H.states = { ...H.states, 'binary_sensor.new_smoke': S('on', { device_class: 'smoke' }), 'input_boolean.guest_new': S('on'), 'sensor.new_washer': S('finished'), 'person.new': S('home') };
  const x = said(NEW, H.hass(), {}); assert.match(x.list, /binary_sensor\.new_smoke/); assert.match(x.home, /guests/); assert.match(x.home, /washing is done/i); assert.match(x.home, /new/);
  H.put('sensor.new_washer', { state: 'run' }); H.put('binary_sensor.new_smoke', { state: 'off' }); const y = said(NEW, H.hass(), {}); assert.doesNotMatch(y.home, /washing is done/i); assert.doesNotMatch(y.list, /new_smoke/);
});
test('what is found once is not looked for again: a hundred measured values, and nobody can change a list', () => {
  const H = new Home(), e = 'sensor.meter_x', L = listsOf((H.states = { ...H.states, [e]: { state: '1', attributes: { device_class: 'power' } } }, H.hass())), first = PLAIN.map(([r]) => L.of(r));
  for (let i = 0; i < 100; i++) { H.put(e, { state: String(i) }); const l = listsOf(H.hass()); PLAIN.forEach(([r], j) => assert.equal(l.of(r), first[j])); }
  assert.throws(() => first[0].push('person.x'));
});
test('time travel has lists of its own: those of now are neither read nor changed', () => {
  const H = new Home(), h = H.hass(), now = PLAIN.map(([r]) => listsOf(h).of(r));
  for (let i = 0; i < 20; i++) {
    const P = new Home(), then = { ...P.states, 'person.once': { state: 'home', attributes: {} } }, v = { ...h, states: then, connection: i % 2 ? H.connection : new Proxy(H.connection, {}), timeTravel: T0 - i * 1e6 }; right(v, `then ${i}`);
    assert.ok(listsOf(v).of(PERSONS).includes('person.once')); assert.notEqual(listsOf(v), listsOf(h)); PLAIN.forEach(([r], j) => assert.equal(listsOf(h).of(r), now[j]));
  }
  right(h, 'back to now'); assert.ok(!listsOf(h).of(PERSONS).includes('person.once'));
});
test('two homes on one page, and a home without a connection, keep apart', () => {
  const A = new Home(), B = new Home(); B.connection = undefined; for (let i = 0; i < 30; i++) { A.step(); B.step(); right(A.hass(), `a ${i}`); right(B.hass(), `b ${i}`); }
  assert.equal(new HomeLists().take({}).of(PERSONS).length, 0); assert.equal(listsOf(null).size, 0);
});
test('a sensor of the class "moving" says the same as one for motion in the home, the check and the storeys, and nothing when the device itself moves', () => {
  const D = Date.now; Date.now = () => T0; try {
    const ago = (m) => new Date(T0 - m * 6e4).toISOString(), say = (dc, state, m, mate) => { const h = new Home().hass(); h.states = { 'light.k': { state: 'on', last_changed: ago(300), attributes: { friendly_name: 'Lamp' } }, 'binary_sensor.s': { state, last_changed: ago(m), attributes: { friendly_name: 'Sensor', device_class: dc } }, ...(mate ? { [mate]: { state: 'idle', last_changed: ago(300), attributes: { friendly_name: 'Mate' } } } : {}) };
      h.devices = { d: { id: 'd', area_id: 'kitchen' } }; h.entities = Object.fromEntries(Object.keys(h.states).map((e) => [e, { entity_id: e, area_id: 'kitchen', device_id: e === 'light.k' ? null : 'd' }])); return said(NEW, h, {}); };
    for (const [state, m, parts] of [['on', 1, ['waves', 'storeys']], ['off', 90, ['waves', 'list']]]) { const motion = say('motion', state, m), moving = say('moving', state, m), other = say('vibration', state, m); assert.deepEqual(moving, motion, state); for (const x of parts) assert.notEqual(motion[x], other[x], `${x}: a sensor that is ${state} is seen there`);
      for (const mate of ['cover.gate', 'device_tracker.car']) { const by = say('moving', state, m, mate), none = say('vibration', state, m, mate); for (const x of parts) assert.equal(by[x], none[x], `${mate}, ${x}`); } }
  } finally { Date.now = D; }
});
