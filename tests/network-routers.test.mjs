import test from 'node:test';
import assert from 'node:assert/strict';

// UniFi, Omada, FRITZ!Box and OpenWrt in the network layer. EVERY HOME BELOW IS INVENTED. The field names are not: they are read from Home Assistant's own code
// (components/unifi, tplink_omada, fritz, luci and ubus: device_tracker.py, and device_tracker/entity.py, 2026-12-25). None of it is tried with a real router.
const W = '../custom_components/windowlit/www/windowlit/fn/';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const load = async (n) => (await import(W + `network-adapter-${n}.js`)).default;
const unifi = await load('unifi'), omada = await load('omada'), fritz = await load('fritz'), openwrt = await load('openwrt'), asus = await load('asus');

const mac = (n) => '02:00:00:00:00:' + n;
/** One tracker as Home Assistant writes it: ScannerEntity gives source_type, in_zones, ip, mac and host_name, the integration the rest. */
function home(platform, list, devices = {}) {
  const h = { language: 'en', states: {}, entities: {}, devices: { ...devices } };
  for (const [id, state, attributes, device, entry = 'e1'] of list) {
    const e = 'device_tracker.' + id;
    h.entities[e] = { entity_id: e, platform, device_id: 'd_' + id }; h.devices['d_' + id] ??= { id: 'd_' + id, name: id, connections: [['mac', attributes.mac]], config_entries: [entry], identifiers: [], ...device };
    h.states[e] = { entity_id: e, state, last_updated: '2026-12-25T10:00:00Z', attributes: { source_type: 'router', in_zones: state === 'home' ? ['zone.home'] : [], friendly_name: h.devices['d_' + id].name, ...attributes } };
  }
  return h;
}
const names = (N) => N.clients.map((c) => c.nameLabel).sort(), nodes = (N) => N.noder.map((n) => n.nameLabel);

// ---- UniFi
const box = (model, name) => ({ name, model, sw_version: '6.6', manufacturer: 'Ubiquiti Networks' });
const AP = ['ap', 'home', { mac: mac('a1'), ip: '192.0.2.2' }, box('U6', 'Hall AP')], SWITCH = ['sw', 'home', { mac: mac('a2'), ip: '192.0.2.3' }, box('US8', 'Switch')];
const uPhone = (more = {}, state = 'home') => ['phone', state, { mac: mac('01'), name: 'My phone', oui: 'Acme', host_name: 'phone-x', ...(state === 'home' ? { ip: '192.0.2.9', ap_mac: mac('a1'), essid: 'Home', radio: 'na', radio_proto: 'ax', is_guest: false, authorized: true, vlan: 1 } : {}), ...more }];
const uCable = ['nas', 'home', { mac: mac('02'), host_name: 'nas', oui: 'Acme', ip: '192.0.2.8' }], uGone = ['pad', 'not_home', { mac: mac('03'), name: 'Pad', oui: 'Acme', host_name: 'pad' }];

test('UniFi: a client at its access point, with the band and no invented signal; cable and away are left out', () => {
  const N = unifi.build(home('unifi', [AP, SWITCH, uPhone(), uCable, uGone]));
  assert.deepEqual(nodes(N), ['Hall AP'], 'a switch is no access point');
  assert.deepEqual([N.noder[0].id, N.noder[0].modelRef, N.noder[0].fw, N.noder[0].online, N.noder[0].ent], [mac('a1'), 'U6', '6.6', true, 'device_tracker.ap']);
  assert.deepEqual(names(N), ['My phone'], 'the name given in UniFi goes before the host name');
  assert.deepEqual([N.clients[0].nod, N.clients[0].band, N.clients[0].signal, N.clients[0].dbm], [mac('a1'), 'band5', null, null]);
  assert.ok(!N.withoutAp && !N.withoutTrackers);
  assert.deepEqual(['ng', '6e', 'x'].map((radio) => unifi.build(home('unifi', [uPhone({ radio })])).clients[0].band), ['band2_4', 'band6', null]);
  assert.equal(unifi.build(home('unifi', [[...AP.slice(0, 1), 'not_home', ...AP.slice(2)], uPhone()])).noder[0].online, false);
});
test('UniFi: only the boxes have trackers, as from the start in Home Assistant: they are shown and the panel can say what to turn on', () => {
  const N = unifi.build(home('unifi', [AP, SWITCH]));
  assert.deepEqual([nodes(N), N.clients.length, N.withoutTrackers], [['Hall AP', 'Switch'], 0, true]);
  const h = home('unifi', [AP]), o = home('asuswrt', [['x', 'home', { mac: mac('09') }]]);
  for (const k of ['states', 'entities', 'devices']) Object.assign(h[k], o[k]);
  assert.equal(unifi.build(h), null, 'a router that knows clients goes first'); assert.equal(asus.build(h).clients.length, 1);
});
test('UniFi: everybody away or on cable is an empty network, not an unknown shape', () => {
  for (const list of [[uCable, uGone], [AP, uCable, uGone]]) { const N = unifi.build(home('unifi', list)); assert.equal(N.clients.length, 0); assert.equal(N.noder.length, 1); assert.ok(!N.withoutTrackers); }
  assert.equal(unifi.build(home('unifi', [])), null);
});

// ---- Omada: ip, mac and host_name, for Wi-Fi clients only
const oBox = (id) => ({ [id]: { id, name: 'EAP ' + id, model: 'EAP', identifiers: [['tplink_omada', id]], connections: [], config_entries: ['e1'] } });
test('Omada: who is on Wi-Fi, and that nobody says at which access point', () => {
  const N = omada.build(home('tplink_omada', [['a', 'home', { mac: mac('01'), ip: '192.0.2.9', host_name: 'phone' }], ['b', 'not_home', { mac: mac('02') }]], { ...oBox('x'), ...oBox('y') }));
  assert.deepEqual([nodes(N), names(N), N.withoutAp], [['TP-Link Omada'], ['phone'], true], 'no access point is shown with 0 clients');
  assert.deepEqual([N.clients[0].band, N.clients[0].signal, N.noder[0].roll], [null, null, 'main']);
  assert.equal(omada.build(home('tplink_omada', [['b', 'not_home', { mac: mac('02') }]])).clients.length, 0);
});
test('Omada: found but its trackers are off, as from the start', () => {
  const N = omada.build(home('tplink_omada', [], oBox('x'))); assert.deepEqual([N.withoutTrackers, N.noder.length], [true, 1]);
  assert.equal(omada.build(home('tplink_omada', [])), null);
});

// ---- FRITZ!Box
const fBox = (id, name, entry = 'e1') => ({ [id]: { id, name, model: 'FRITZ!Box 7590', sw_version: '8', identifiers: [['fritz', id]], connections: [], config_entries: [entry] } });
const fc = (n, more, state = 'home', entry) => ['c' + n, state, { mac: mac('0' + n), ip: '192.0.2.' + n, host_name: 'client-' + n, ...more }, {}, entry];
test('FRITZ!Box with a mesh overview: each client at the box it uses; cable and away are left out', () => {
  const N = fritz.build(home('fritz', [fc(1, { connected_to: 'fritz.box', connection_type: 'WLAN', ssid: 'Home' }), fc(2, { connected_to: 'fritz.repeater', connection_type: 'WLAN', ssid: 'Home' }), fc(3, { connected_to: 'fritz.box', connection_type: 'LAN' }),
    fc(4, { connected_to: 'fritz.box', connection_type: 'WLAN', last_time_reachable: '2026-12-25T08:00:00' }, 'not_home'), fc(5, {})], fBox('b', 'fritz.box')));
  assert.deepEqual([nodes(N), names(N), N.clientsWithoutNod, !!N.withoutAp], [['fritz.box', 'fritz.repeater'], ['client-1', 'client-2'], 1, false]);
  assert.deepEqual(N.clients.map((c) => [c.band, c.signal]), [[null, null], [null, null]]);
});
test('FRITZ!Box without a mesh overview: the clients are shown at the box and the reason is told', () => {
  const N = fritz.build(home('fritz', [fc(1, {}), fc(2, {})], fBox('b', 'fritz.box')));
  assert.deepEqual([nodes(N), names(N), N.withoutAp, N.noder[0].roll], [['fritz.box'], ['client-1', 'client-2'], true, 'main']);
  const two = fritz.build(home('fritz', [fc(1, {}), fc(2, {}, 'home', 'e2')], { ...fBox('b', 'House'), ...fBox('c', 'Garage', 'e2') }));
  assert.deepEqual(two.clients.map((c) => c.nod), ['fritz:House', 'fritz:Garage'], 'each at the box that reported it');
});
test('FRITZ!Box: everybody on cable or away is an empty network; without trackers the panel can say so', () => {
  const cable = fritz.build(home('fritz', [fc(3, { connected_to: 'fritz.box', connection_type: 'LAN' })], fBox('b', 'fritz.box')));
  assert.deepEqual([nodes(cable), cable.clients.length, !!cable.withoutAp], [['fritz.box'], 0, false]);
  assert.equal(fritz.build(home('fritz', [fc(4, {}, 'not_home')])).noder.length, 1);
  assert.equal(fritz.build(home('fritz', [], fBox('b', 'fritz.box'))).withoutTrackers, true); assert.equal(fritz.build(home('fritz', [])), null);
});

// ---- OpenWrt
test('OpenWrt: who is connected, one node per router, and nothing about access point, band or signal', () => {
  const N = openwrt.build(home('luci', [['a', 'home', { mac: mac('01'), ip: '192.0.2.9', host_name: 'phone' }], ['b', 'not_home', { mac: mac('02'), host_name: 'tv' }]]));
  assert.deepEqual([nodes(N), names(N), N.withoutAp, N.noder[0].roll], [['The OpenWrt router'], ['phone'], true, 'main']);
  assert.deepEqual([N.clients[0].band, N.clients[0].signal], [null, null]);
  const u = openwrt.build(home('ubus', [['a', 'home', { mac: mac('01') }, {}, 'e1'], ['b', 'home', { mac: mac('02') }, {}, 'e2']]));
  assert.deepEqual([nodes(u), u.clients.map((c) => c.nod)], [['The OpenWrt router', 'The OpenWrt router 2'], ['openwrt:ubus:e1', 'openwrt:ubus:e2']]);
  assert.equal(openwrt.build(home('luci', [])), null);
});

test('no adapter reads a field that is not in Home Assistant\'s code', async () => {
  const fs = await import('node:fs'), base = ['mac', 'ip', 'host_name', 'friendly_name'];
  const real = { unifi: ['ap_mac', 'radio', 'name', 'oui'], omada: [], fritz: ['connected_to', 'connection_type'], openwrt: [] };
  for (const [n, own] of Object.entries(real)) {
    const src = fs.readFileSync(new URL(W + `network-adapter-${n}.js`, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    const read = [...src.matchAll(/(?:\ba|attributes)\.([a-z_]+)/g), ...src.matchAll(/"([a-z_]+)" in a\b/g)].map((m) => m[1]);
    assert.ok(read.length); assert.deepEqual(read.filter((f) => ![...base, ...own].includes(f)), [], n);
  }
});
