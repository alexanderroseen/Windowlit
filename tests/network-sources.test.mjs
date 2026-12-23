import test from 'node:test';
import assert from 'node:assert/strict';

// Z-Wave, Matter/Thread and ASUS routers in the network layer, and readable Wi-Fi names.
// EVERY HOME BELOW IS INVENTED. The field names are not: they are read from Home Assistant's own code
// (components/zwave_js/api.py, matter/api.py, asuswrt/device_tracker.py and the frontend's data/zwave_js.ts and data/matter.ts, 2026-12-23).
const elements = {}, W = '../custom_components/windowlit/www/windowlit/', quiet = () => {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
globalThis.screen = { width: 1280, height: 800 }; globalThis.getComputedStyle = () => ({ getPropertyValue: () => '', display: 'block', visibility: 'visible' }); globalThis.fetch = async () => ({ ok: false, status: 404 });
globalThis.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 1); globalThis.cancelAnimationFrame = clearTimeout;
const listeners = { n: 0 }, add = () => { listeners.n++; }, rem = () => { listeners.n--; };
globalThis.addEventListener = add; globalThis.removeEventListener = rem;
const ctx = new Proxy({}, { get: (_, k) => (k === 'createImageData' || k === 'getImageData' ? (a, b, c, d) => ({ data: new Uint8ClampedArray((c ? c * d : a * b) * 4) }) : k === 'measureText' ? () => ({ width: 10 }) : () => ({ addColorStop() {} })), set: () => true });
function el(tag = 'div') {
  const own = { tagName: tag.toUpperCase(), style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' }, dataset: {}, children: [], hidden: false, innerHTML: '', textContent: '', width: 4, height: 256, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, getContext: () => ctx };
  const self = new Proxy(own, { get(o, k) { if (k in o) return o[k]; if (k === 'querySelector' || k === 'firstElementChild' || k === 'closest') return k === 'firstElementChild' ? (o.fe ||= el()) : k === 'closest' ? () => null : (q) => ((o.q ||= {})[q] ||= el());
    if (k === 'firstChild' || k === 'lastChild') return (o[k + '_'] ||= el()); if (k === 'ownerDocument') return globalThis.document; if (k === 'getRootNode') return () => globalThis.document; if (k === 'addEventListener' || k === 'removeEventListener') return () => {}; if (k === 'querySelectorAll') return () => []; if (k === 'getBoundingClientRect') return () => ({ left: 0, top: 0, width: 1280, height: 800, right: 1280, bottom: 800 }); if (k === 'getAttribute') return () => null; if (k === Symbol.toPrimitive) return () => '';
    if (typeof k === 'symbol' || k === 'then' || k === 'parentNode' || k === 'activeElement') return undefined; if (k === 'contains' || k === 'matches' || k === 'hasAttribute') return () => false; return () => undefined; }, set(o, k, v) { o[k] = v; return true; } });
  return self;
}
globalThis.document = el(); document.hidden = false; document.createElement = el; document.createElementNS = (_, t) => el(t); document.addEventListener = add; document.removeEventListener = rem;
globalThis.CSS ??= { escape: (s) => s }; globalThis.MutationObserver ??= class { observe() {} disconnect() {} };
const THREE = await import(W + 'three.module.min.js');
const { clientName, readableName, macIndex, meshKinds } = await import(W + 'fn/network-adapter-base.js');
const zwave = (await import(W + 'fn/network-adapter-zwave.js')).default, { nodeKey, rssi } = await import(W + 'fn/network-adapter-zwave.js');
const matter = (await import(W + 'fn/network-adapter-matter.js')).default, asus = (await import(W + 'fn/network-adapter-asus.js')).default;
const layer = (await import(W + 'fn/network.js')).default, mesh = await import(W + 'fn/network-mesh.js');
const by = (N, name) => N.noder.find((n) => n.nameLabel === name);

// ---- invented Z-Wave home: controller 1, plug 2 (router), lock 3 behind the plug, dead sensor 4, sleeping sensor 5 without statistics
const zDev = (id, node, name, more = {}) => ({ id, name, identifiers: [['zwave_js', `111-${node}`], ['zwave_js', `111-${node}-1:2:3`]], config_entries: ['z'], ...more });
const zStatus = (node_id, status, more = {}) => ({ node_id, status, is_routing: false, ready: true, is_controller_node: false, ...more });
const zStat = (lwr, more = {}) => ({ event: 'statistics updated', source: 'node', rtt: 31.6, rssi: -60, lwr, nlwr: null, ...more });
const zRoute = (repeaters, r, repeater_rssi, more = {}) => ({ protocol_data_rate: 3, repeaters, rssi: r, repeater_rssi, route_failed_between: null, ...more });
function zHome(over = {}) {
  const calls = [], stats = { d1: zStat(null), d2: zStat(zRoute([], -48, [])), d3: zStat(zRoute(['d2'], -48, [-81], { protocol_data_rate: 2 })), d4: zStat(null, { nlwr: zRoute([], 127, []) }), ...over.stats };
  const h = { states: {}, areas: {}, user: { is_admin: true },
    devices: { d1: zDev('d1', 1, 'Z-Stick'), d2: zDev('d2', 2, 'Plug', { name_by_user: 'Kitchen plug', manufacturer: 'Acme', model: 'P1', sw_version: '1.2' }), d3: zDev('d3', 3, 'Front door lock'), d4: zDev('d4', 4, 'Cellar sensor'), d5: zDev('d5', 5, 'Attic sensor'),
      dp: { id: 'dp', name: 'Waiting', identifiers: [['zwave_js', 'provision_12345-54321-11111-22222-33333-44444-55555-66666']] } },
    entities: { a: { entity_id: 'switch.plug', device_id: 'd2' }, b: { entity_id: 'lock.front', device_id: 'd3' } },
    callWS: async (m) => { calls.push(m.type); if (over.fail) throw over.fail; return { client: {}, controller: { nodes: [zStatus(1, 4, { is_controller_node: true }), zStatus(2, 4, { is_routing: true }), zStatus(3, 2), zStatus(4, 3), zStatus(5, 1)] } }; },
    connection: { subscribeMessage: async (cb, m) => { calls.push(m.type); if (!stats[m.device_id]) throw Object.assign(new Error('x'), { code: 'unknown_error' }); queueMicrotask(() => cb(stats[m.device_id])); return () => { calls.push('off'); }; } } };
  return { h, calls };
}

test('Z-Wave: nodes, the last hop, signal and who is dead', async () => {
  const { h, calls } = zHome(), N = zwave.build(await zwave.fetch(h), h);
  assert.equal(N.noder.length, 5);
  assert.equal(by(N, 'Z-Stick').roll, 'main');
  const plug = by(N, 'Kitchen plug'), lock = by(N, 'Front door lock');
  assert.deepEqual([plug.parentEl, plug.link.dbm, plug.link.quality, plug.link.rad, plug.modelRef], ['d1', -48, 1, '-48 dBm · 100 kbit/s', 'Acme P1']);
  assert.deepEqual([lock.parentEl, lock.link.dbm, lock.link.quality, lock.link.rad], ['d2', -81, 0.25, '-81 dBm · 40 kbit/s'], 'the repeater measures the last hop, not the controller');
  assert.equal(mesh.routeText(h, N, lock), 'Z-Stick → Kitchen plug → Front door lock');
  const dead = by(N, 'Cellar sensor');
  assert.deepEqual([dead.online, dead.link.dbm, dead.link.quality, dead.link.spare], [false, null, null, true], '127 is no measurement, and the reserve route says so');
  assert.deepEqual([by(N, 'Attic sensor').asleep, by(N, 'Attic sensor').online, by(N, 'Attic sensor').link], [true, true, null]);
  await new Promise((r) => setTimeout(r));
  assert.equal(calls.filter((c) => c === 'off').length, 4, 'every subscription is ended');
  assert.ok(!calls.includes('zwave_js/network_neighbors'), 'that one turns the radio off');
});

test('Z-Wave: a repeater nobody knows gives no invented link', async () => {
  const { h } = zHome({ stats: { d3: zStat(zRoute(['gone'], -48, [-70])) } }), N = zwave.build(await zwave.fetch(h), h), lock = by(N, 'Front door lock');
  assert.deepEqual([lock.parentEl, lock.link], [null, null]);
  assert.equal(nodeKey(h.devices.dp), null);
  assert.deepEqual([rssi(125), rssi(126), rssi(127), rssi(null), rssi(-90)], [null, null, null, null, -90]);
});

// ---- invented Matter home: border router, leader plug, bulb behind it (weak), sleepy sensor with a dead and an unmeasured link, Wi-Fi socket
const mTopology = () => ({ collected_at: 1767888000000, nodes: [
  { id: 'br', kind: 'border_router', network_type: 'thread', host_name: 'hall-speaker.local.', vendor_name: 'Acme', model_name: 'Speaker', network_name: 'home-thread' },
  { id: '1', kind: 'matter', network_type: 'thread', node_id: 1, ha_device_id: 'm1', role: 'leader', available: true, network_name: 'home-thread' },
  { id: '2', kind: 'matter', network_type: 'thread', node_id: 2, ha_device_id: 'm2', role: 'router', available: true },
  { id: '3', kind: 'matter', network_type: 'thread', node_id: 3, ha_device_id: null, role: 'sleepy_end_device', available: false },
  { id: 'ap', kind: 'wifi_ap', network_type: 'wifi', ssid: 'Home', bssid: '02:00:00:00:00:01' },
  { id: '4', kind: 'matter', network_type: 'wifi', node_id: 4, ha_device_id: 'm4', role: null, available: true },
], connections: [
  { source: 'br', target: '1', network: 'thread', strength: 'strong', source_to_target: { strength: 'strong', lqi: 3, rssi: -52 }, target_to_source: { strength: 'medium', lqi: 2, rssi: -66 } },
  { source: '2', target: '1', network: 'thread', strength: 'medium', source_to_target: { strength: 'medium', lqi: 2, rssi: null } },
  { source: '2', target: 'br', network: 'thread', strength: 'weak', source_to_target: { strength: 'weak', lqi: 1, rssi: -91 } },
  { source: '3', target: 'br', network: 'thread', strength: 'none' },
  { source: '3', target: '2', network: 'thread', strength: 'unknown', via_route_table: true },
  { source: '4', target: 'ap', network: 'wifi', strength: 'strong', source_to_target: { strength: 'strong', rssi: -44 } },
  { source: '4', target: 'nobody', network: 'wifi', strength: 'strong' },
] });
const mHome = (reply = async () => mTopology()) => ({ states: {}, areas: {}, user: { is_admin: true }, entities: {}, connection: {}, callWS: reply,
  devices: { m1: { id: 'm1', name: 'Hall plug', identifiers: [['matter', 'deviceid_A-1-MatterNodeDevice']] }, m2: { id: 'm2', name: 'Desk plug', identifiers: [['matter', 'deviceid_A-2-MatterNodeDevice']] }, m4: { id: 'm4', name: 'Garage socket', identifiers: [['matter', 'deviceid_A-4-MatterNodeDevice']] } } });

test('Matter: Thread and Wi-Fi in one map, by the strongest way', async () => {
  const asked = [], h = mHome(async (m) => { asked.push(m); return mTopology(); }), N = matter.build(await matter.fetch(h, true), h);
  assert.deepEqual(asked, [{ type: 'matter/network_topology', refresh: true }]);
  assert.equal(N.last, 1767888000000);
  assert.deepEqual(N.noder.filter((n) => n.roll === 'main').map((n) => n.nameLabel), ['hall-speaker', 'Home']);
  assert.deepEqual([by(N, 'Desk plug').parentEl, by(N, 'Desk plug').link.rad], ['m1', 'medium · LQI 2'], 'through the leader, not over the weak direct link');
  assert.deepEqual([by(N, 'Garage socket').link.quality, by(N, 'Garage socket').link.rad], [1, 'strong · -44 dBm']);
  const s = by(N, 'Matter node 3');
  assert.deepEqual([s.online, s.parentEl, s.link.quality, s.link.rad], [false, 'm2', null, 'signal not measured'], 'unmeasured is not called weak, and a dead link is left out');
  assert.equal(N.linkList.length, 5);
});

test('Matter: a mesh without a way out still ends, and shows no circle twice', () => {
  const T = mTopology(); T.nodes = T.nodes.filter((n) => n.id === '1' || n.id === '2'); T.connections = [T.connections[1]];
  const N = matter.build({ t: 1, ...T }, mHome());
  assert.equal(N.noder.filter((n) => n.link).length, 1);
  assert.equal(matter.build({ t: 1, nodes: [], connections: [] }, mHome()).noder.length, 0);
});

test('Matter: an answer in another shape is an error, not an empty home', async () => {
  await assert.rejects(matter.fetch(mHome(async () => ({}))), /shape/);
});

test('what went wrong is said in words', () => {
  const say = (net, code) => mesh.problem({ language: 'en' }, net, { code });
  assert.match(say('matter', 'unknown_command'), /2026\.9/); assert.match(say('matter', 'not_supported'), /too old/);
  assert.match(say('zwave', 'not_loaded'), /Z-Wave integration is not running/); assert.match(say('zwave', 'unauthorized'), /administrator/);
  assert.match(say('zwave'), /could not be read/);
});

// ---- invented ASUS home
const aHome = () => ({
  devices: { r: { id: 'r', name: '192.0.2.1', model: 'RT-X', sw_version: '9', identifiers: [['asuswrt', 'abc']], config_entries: ['one'] }, c: { id: 'c', name: 'espressif', manufacturer: 'Acme', connections: [['mac', '02:00:00:00:00:aa']], config_entries: ['one'] } },
  entities: { 'device_tracker.a': { entity_id: 'device_tracker.a', platform: 'asuswrt', device_id: 'c' }, 'device_tracker.b': { entity_id: 'device_tracker.b', platform: 'asuswrt' }, 'device_tracker.c': { entity_id: 'device_tracker.c', platform: 'asuswrt' } },
  states: {
    'device_tracker.a': { entity_id: 'device_tracker.a', state: 'home', attributes: { source_type: 'router', ip: '192.0.2.2', mac: '02:00:00:00:00:aa', host_name: 'espressif', friendly_name: 'espressif' } },
    'device_tracker.b': { entity_id: 'device_tracker.b', state: 'home', attributes: { source_type: 'router', ip: '192.0.2.3', mac: '02:00:00:00:00:bb', host_name: 'Annas_phone' } },
    'device_tracker.c': { entity_id: 'device_tracker.c', state: 'not_home', attributes: { source_type: 'router', mac: '02:00:00:00:00:cc' } } } });

test('ASUS: who is on the network, and nothing about access points, band or signal', () => {
  const h = aHome(), N = asus.build(h);
  assert.deepEqual(N.noder.map((n) => [n.nameLabel, n.roll, n.link]), [['ASUS RT-X', 'main', null]]);
  assert.equal(N.clients.length, 2); assert.equal(N.withoutAp, true);
  for (const c of N.clients) assert.deepEqual([c.band, c.signal, c.dbm], [null, null, null]);
  for (const s of Object.values(h.states)) s.gone = delete h.states[s.entity_id];
  assert.equal(asus.build(h).withoutTrackers, true, 'the router is there but its trackers are off');
  h.devices = {}; assert.equal(asus.build(h), null);
});

test('ASUS: two routers each get the clients they reported', () => {
  const h = aHome(); h.devices.r2 = { id: 'r2', name: 'x', model: 'AX', identifiers: [['asuswrt', 'def']], config_entries: ['two'] }; h.devices.c.config_entries = ['two'];
  const N = asus.build(h);
  assert.equal(N.clients.find((c) => c.ent === 'device_tracker.a').nod, 'asuswrt:r2'); assert.equal(N.noder.length, 2);
});

test('Wi-Fi names: the family\'s own first, then the router\'s, then what Home Assistant knows, never a bare address', () => {
  const mac = '02:00:00:00:12:ab', ix = (d) => macIndex({ devices: { a: { id: 'a', connections: [['mac', mac.toUpperCase()]], ...d } } });
  assert.equal(clientName('ESP_1A2B3C', mac, ix({ name: 'ESP_1A2B3C', name_by_user: 'Water meter' })), 'Water meter');
  assert.equal(clientName('Annas-phone' + '.local', mac, ix({ name: 'x' })), 'Annas-phone');
  assert.equal(clientName('espressif', mac, ix({ name: 'Garden pump' })), 'Garden pump');
  assert.equal(clientName('espressif', mac, ix({ name: 'espressif', manufacturer: 'Acme' })), 'Acme device …12AB');
  assert.equal(clientName('', mac, ix({ name: mac })), 'Unknown device …12AB');
  assert.equal(readableName('02_00_00_00_12_ab'), 'Unknown device …12AB');
  assert.equal(readableName('DESKTOP-AB12CD3'), 'Windows computer …2CD3');
  assert.equal(readableName('living_room_tv'), 'living room tv');
});

// ---- the layer itself, with a card made for the test
function card(h) {
  const said = [], k = { _hass: h, _data: {}, _scen: new THREE.Scene(), _panel: el(), shadowRoot: el(), _displayMode: 1, _fn: null, _undoList: [], isAdmin: () => true, _readOut: async () => ({}), _drawNow: quiet, _turnApply: quiet, _saverForget: quiet, _message: quiet, _undoClear: quiet,
    _withoutMotion: () => true, _closePanel() { k._panel.hidden = true; }, _multiIds: () => null, _isLast: () => false, _entPoint: (id) => (id === 'switch.plug' ? new THREE.Vector3(1, 0, 2) : null), _mode: { opens: (id) => said.push(id) } };
  k._panel.contains = () => false;
  const L = Object.create(layer); L.start({ card: k, rotation: el() });
  return { k, L, said };
}
const settle = () => new Promise((r) => setTimeout(r, 20));

test('the layer shows Z-Wave: lines, panel, a node, and back to Wi-Fi', async () => {
  const { h } = zHome(), { k, L, said } = card(h);
  assert.deepEqual(meshKinds(h), { zwave: true, matter: false });
  L.sync(); assert.deepEqual(L.meshButtons.map((b) => b.hidden), [false, true], 'only networks the home has');
  await L.pickNet('zwave'); await settle();
  assert.equal(said.at(-1), 'nat-zwave');
  assert.match(k._panel.innerHTML, /The Z-Wave network/); assert.match(k._panel.innerHTML, /One device cannot be reached/); assert.match(k._panel.innerHTML, /devices: 5 · weak links: 1/);
  assert.equal(L.mesh.size, 5); assert.equal(L.mesh.get('d2').userData.type, 'room');
  assert.equal(L.el.cover.hidden, true, 'coverage is about Wi-Fi');
  L.show('d3'); assert.match(k._panel.innerHTML, /Z-Stick → Kitchen plug → Front door lock/); assert.match(k._panel.innerHTML, /32 ms/);
  await L.pickNet('wifi'); assert.match(k._panel.innerHTML, /The Wi-Fi network/); assert.equal(L.network.type, 'wifi'); assert.equal(said.at(-1), 'nat-wifi');
  L.toggle(false);
});

test('the layer: a refused map says why, and a slow answer does not land in another network', async () => {
  const { L, k } = card(mHome(async () => { throw Object.assign(new Error('x'), { code: 'not_supported' }); })), warn = console.warn; console.warn = quiet;
  try { await L.pickNet('matter'); await settle(); } finally { console.warn = warn; }
  assert.match(k._panel.innerHTML, /role="alert">The Matter server/);
  let answer; const s = card(mHome(() => new Promise((r) => { answer = r; })));
  const p = s.L.pickNet('matter'); await settle(); assert.match(s.k._panel.innerHTML, /aria-busy="true" disabled/);
  await s.L.pickNet('wifi'); answer(mTopology()); await p; await settle();
  assert.equal(s.L.network.type, 'wifi'); assert.match(s.k._panel.innerHTML, /The Wi-Fi network/);
  await s.L.pickNet('matter'); assert.match(s.k._panel.innerHTML, /devices: 6/); s.L.show('m2'); assert.match(s.k._panel.innerHTML, /Hall plug/);
});

test('the layer: ASUS clients are not said to go through an access point', async () => {
  const { L, k } = card(aHome()); await L.pickNet('wifi');
  assert.match(k._panel.innerHTML, /does not say which access point/); assert.match(k._panel.innerHTML, /Annas phone/); assert.match(k._panel.innerHTML, /Acme device …00AA/); assert.doesNotMatch(k._panel.innerHTML, />espressif/);
  assert.doesNotMatch(k._panel.innerHTML, /class="kat">via /);
  L.showClient('02:00:00:00:00:bb'); assert.match(k._panel.innerHTML, /not reported by the router/);
});
