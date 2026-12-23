import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
globalThis.location = { pathname: '/lovelace/house' };
const gone = []; globalThis.history = { pushState: (_, __, url) => gone.push(url) }; globalThis.window = new EventTarget(); globalThis.CustomEvent ??= class extends Event {};
const { linkText, openWaiting, waitingGroups } = await import('../custom_components/windowlit/www/windowlit/fn/lamps-waiting.js');

const lamp = (ent, o) => ({ ent, lampName: ent.slice(6), waits: true, meshes: [], ...o });
function card(admin = true) {
  const opened = [], info = [];
  return { opened, info, isAdmin: () => admin, _moreInfo: (e) => info.push(e), _twinHelp: () => ({ esc: (s) => String(s).replaceAll('<', '&lt;') }), _fn: { activeOnes: new Map([['designer', { openUp: (...a) => opened.push(a) }]]) },
    _hass: { areas: { hall: { area_id: 'hall', name: 'Hall <1>' } }, devices: { d1: { area_id: 'hall' }, d2: {} }, entities: { 'light.a': { area_id: 'hall' }, 'light.b': { device_id: 'd1' }, 'light.c': { device_id: 'd2' }, 'light.e': {} } },
    _newerL: Object.fromEntries([lamp('light.a'), lamp('light.b'), lamp('light.c'), lamp('light.e'), lamp('light.garden', { garden: true }), lamp('light.placed', { waits: false })].map((L) => [L.ent, L])) };
}
/** Opens the list and presses the button named in choice. */
async function run(c, choice) {
  const page = { closed: 0 }, button = {};
  await openWaiting(c, button, () => ({ content: (html, buttons) => { Object.assign(page, { html, buttons }); return Promise.resolve(choice); }, close: () => page.closed++ })); return { ...page, button };
}

test('lamps are grouped by what they lack: a drawn room for their area, or an area', () => {
  assert.deepEqual(waitingGroups(card()).map((g) => [g.area, g.name, g.lamps.map((l) => [l.ent, l.device])]), [['hall', 'Hall <1>', [['light.a', null], ['light.b', 'd1']]], [null, '', [['light.c', 'd2'], ['light.e', null]]]]);
  assert.deepEqual(waitingGroups({}), []);
});
test('an area without a room leads to the rooms in the house planner', async () => {
  const c = card(), r = await run(c, 'rooms'); assert.match(r.html, /Hall &lt;1>/); assert.equal(r.html.match(/data-tv="rooms"/g).length, 1);
  assert.equal(r.closed, 1); assert.deepEqual(c.opened, [['room', r.button]]);
});
test('a lamp without an area leads to its device in Home Assistant, or to its own dialog', async () => {
  gone.length = 0; await run(card(), 'area:light.c'); assert.deepEqual(gone, ['/config/devices/device/d2']);
  const c = card(); await run(c, 'area:light.e'); assert.deepEqual(c.info, ['light.e']); assert.equal(gone.length, 1);
});
test('somebody who is not an administrator sees which lamps it is, but no way that is closed to them', async () => {
  const r = await run(card(false), 'close'); assert.match(r.html, /light\.c|>c</); assert.doesNotMatch(r.html, /<button/); assert.match(r.html, /administrator/);
});

class Node_ { constructor(type, text = '') { this.nodeType = type; this.textContent = text; } }
test('only the part of the line that is about lamps without a room becomes a button', () => {
  const parts = []; const note = { childNodes: [new Node_(3, '2 lights · 5 lights without a room · 1 not responding')], replaceChildren: (...l) => parts.push(...l) }, make = (t) => ({ button: t });
  assert.equal(linkText(note, '5 lights without a room', make), true);
  assert.deepEqual(parts, ['2 lights · ', { button: '5 lights without a room' }, ' · 1 not responding']);
  assert.equal(linkText({ childNodes: [new Node_(3, '2 lights')] }, '5 lights without a room', make), false); assert.equal(linkText(null, 'x', make), false);
});
