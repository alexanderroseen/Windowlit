// The door in the hall is the front door, whatever language the hall has its name in, and a kitchen never takes its place (ENTRE-SPRAK).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', { THREE, drawn } = await import('./lamp-home.mjs'), load = (n) => import(W + 'fn/' + n);
const net = globalThis.fetch; globalThis.fetch = async (u) => (String(u).startsWith('file:') ? new Response(fs.readFileSync(new URL(String(u).split('?')[0]))) : net(u));
const { frontDoor, frontLock, outdoorSpot, readOpenings } = await load('outer-doors.js'), { loadNames } = await load('home-words.js'), { autoView } = await load('idle-board.js'), { surfaceKind } = await load('yard-surfaces.js'), { TARGET_VALUES } = await load('light-level.js');

const wall = (id, a, b) => ({ id, a, b, t: 0.2 }), room = (id, nameLabel, x) => ({ id, nameLabel, p: [[x, 0], [x + 4, 0], [x + 4, 6], [x, 6]], storey: 0 }), door = (id, w) => ({ id, wall: w, type: 'door', pos: 2, width: 0.9, height: 2.1, sill: 0 });
const plan = (left, right) => ({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }],
  wallList: [wall('v1', [0, 0], [4, 0]), wall('v2', [4, 0], [8, 0]), wall('v3', [8, 0], [8, 6]), wall('v4', [8, 6], [0, 6]), wall('v5', [0, 6], [0, 0]), wall('i', [4, 0], [4, 6])], room: [room('r1', left, 0), room('r2', right, 4)], openings: [door('d1', 'v1'), door('d2', 'v2')] });
const home = await drawn(plan('A', 'B')), named = (left, right) => { const d = structuredClone(home); for (const r of d.room) r.nameLabel = r.id === 'r1' ? left : right; return d; };
const card = (d, more = {}) => ({ _cam: { position: new THREE.Vector3(5, 20, 30) }, _controls: { target: new THREE.Vector3() }, _data: d, _room: d.room, _config: {}, _hass: { states: {}, entities: {}, devices: {} }, _objBox: () => new Map(), _name: (e) => e, ...more });
const speak = async (language) => { await loadNames({ language }); };
const inside = (left, right) => { const o = frontDoor(card(named(left, right))); return o.sure ? o.room.nameLabel : null; };

const HALLS = { en: ['Entrance hall', 'Vestibule', 'Corridor'], sv: ['Hall', 'Entré', 'Groventré'], de: ['Flur', 'Eingang', 'Korridor'], nl: ['Gang', 'Inkomhal'], nb: ['Gang', 'Inngang'], da: ['Bryggers', 'Entré'], fi: ['Eteinen'], fr: ['Entrée', 'Couloir'], es: ['Recibidor', 'Entrada'], it: ['Ingresso', 'Corridoio'],
  pt: ['Corredor'], pl: ['Przedpokój', 'Wejście'], cs: ['Předsíň'], hu: ['Előszoba'], tr: ['Antre'], ru: ['Прихожая'] };
const KITCHENS = { en: 'Kitchen', sv: 'Kök', de: 'Küche', nl: 'Keuken', nb: 'Kjøkken', da: 'Køkken', fi: 'Keittiö', fr: 'Cuisine', es: 'Cocina', it: 'Cucina', pt: 'Cozinha', pl: 'Kuchnia', cs: 'Kuchyň', hu: 'Konyha', tr: 'Mutfak', ru: 'Кухня' };
for (const [l, halls] of Object.entries(HALLS)) test(`the hall is found and the kitchen is not it: ${l}`, async () => {
  await speak(l);
  for (const h of halls) for (const k of [KITCHENS[l], 'Kitchen']) { assert.equal(inside(k, h), h, `${k} | ${h}`); assert.equal(inside(h, k), h, `${h} | ${k}`); }
  for (const other of ['Living room', 'Office']) assert.notEqual(inside(KITCHENS[l], other), KITCHENS[l]);
});
test('the hall goes before a passage, and a passage before the room for the washing', async () => {
  await speak('en');
  for (const [a, b] of [['Entré', 'Passage'], ['Eingang', 'Gang'], ['Entrée', 'Couloir'], ['Hall', 'Groventré'], ['Entré', 'Bryggers'], ['Gang', 'Bryggers']]) { assert.equal(inside(a, b), a); assert.equal(inside(b, a), a); }
  assert.equal(inside('Hall', 'Entré'), null, 'two halls: the street decides'); for (const no of ['Entrepôt', 'Entresol', 'Upstairs', 'Media centre']) assert.equal(inside('Kitchen', no), null, no);
});
test('the lock, the pause picture and the sign go to the door in the hall', async () => {
  await speak('de'); const d = named('Küche', 'Eingang'), k = card(d), o = readOpenings(d).doors.find((x) => x.room.id === 'r2'), s = outdoorSpot(k); assert.ok(Math.hypot(s.x - o.x, s.z - o.z) < 0.31);
  const from = autoView(k), way = o.angle * Math.PI / 180;
  assert.ok(Math.abs(Math.sin(from.a) - Math.cos(way)) < 1e-6 && Math.abs(Math.cos(from.a) - Math.sin(way)) < 1e-6, 'the pause picture is taken from in front of it');
  const lock = (area) => { const c = card({ ...d, regions: { hall: 'r2', cook: 'r1' } }); c._hass = { states: { 'lock.a': { state: 'unlocked', attributes: {} } }, entities: { 'lock.a': { area_id: area } }, devices: {} }; return frontLock(c); };
  assert.equal(lock('hall').sure, true); assert.equal(lock('hall').door, o.n); assert.equal(lock('cook').sure, false, 'the lock of the kitchen is not the one of the front door');
});
test('the stones before the door in the hall are the way in, and those before the kitchen are a patio', async () => {
  await speak('nl'); const at = (id, x) => ({ id, sort: 'tiles', p: [[x, -2.6], [x + 2.4, -2.6], [x + 2.4, -0.2], [x, -0.2]] }), d = await drawn({ ...plan('Keuken', 'Gang'), mark: [at('cook', 0.8), at('hall', 4.8)] }), k = card(d);
  assert.equal(surfaceKind(k, 'mark_tiles_hall'), 'path'); assert.equal(surfaceKind(k, 'mark_tiles_cook'), 'patio');
});
test('the words for the way in through the washing room are in the list of rooms too', () => { const wash = TARGET_VALUES.find((r) => r[1] === 'laundry room')[0]; for (const n of ['Bryggers', 'Bijkeuken', 'Grovkjøkken', 'Groventré']) assert.ok(wash.test(n), n); });
