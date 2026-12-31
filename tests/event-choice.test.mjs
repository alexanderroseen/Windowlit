// Settings, "Your home", When something happens: what can be chosen, the camera that is suggested, and that only an administrator chooses. The page is made here (dashboard-page.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { El, body } from './dashboard-page.mjs';
globalThis.screen ??= { width: 1280, height: 800 }; El.prototype.matches ??= El.prototype.fits; globalThis.CSS ??= { escape: (s) => s };
const W = '../custom_components/windowlit/www/windowlit/', load = (f) => import(W + f);
const C = await load('fn/event-choice.js'), { MOST } = await load('fn/event-list.js'), { Settings } = await load('fn/settings.js'), LIB = await load('functions.js');
const ticks = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
const st = (e, state, a = {}) => ({ entity_id: e, state, attributes: a, last_changed: '2027-01-04T12:00:00Z' });
let nr = 0;
/** cams: { name: { at, to } }, places: { entity: [x, z] } */
function home({ states = {}, cams = {}, places = {}, events, admin = true, entityList = {}, entities = {}, refuse } = {}) {
  const tag = 'c' + ++nr, S = {}, saved = {}; for (const [e, [s, a]] of Object.entries(states)) S[e] = st(e, s, a);
  for (const [n, c] of Object.entries(cams)) { const e = `camera.${tag}${n}`; S[e] = st(e, 'idle', { friendly_name: n }); if (c.at) saved[tag + n] = { modeKey: c.at, goal: c.to, fov: 90, range: 14, height: 2.4 }; }
  const h = { language: 'en', states: S, entities, devices: {}, user: { is_admin: admin } }, said = [];
  const F = { admin, data: { standard: { telefon: { tips: true } }, displays: {}, ...(events && { events }) }, applied: 0, async write(f) { if (refuse) throw refuse; const d = JSON.parse(JSON.stringify(F.server || F.data)); f(d); F.data = d; }, async apply() { F.applied++; } };
  const k = { _hass: h, _hassLive: h, _config: {}, _fn: F, _cctvMode: { cameras: saved, hiddenOnes: [] }, _data: { entityList, room: [], openings: [] }, _entPoint: (id) => (places[id] ? { x: places[id][0], y: 1, z: places[id][1] } : null), shadowRoot: { activeElement: null }, isAdmin: () => admin };
  const el = new El(); el.tag = 'div'; body.append(el); C.panel({ k, status: (t) => said.push(t) }, el);
  const sel = (id) => el.querySelectorAll('select').find((x) => x.dataset.event.endsWith(':' + id)), options = (id) => sel(id).querySelectorAll('option').map((o) => o.textContent), now = (id) => sel(id).querySelectorAll('option').find((o) => o.hasAttribute('selected')).textContent;
  const pick = async (id, v) => { const s = sel(id); s.value = v; let kept = false; s.dispatchEvent({ type: 'change', target: s, stopPropagation() { kept = true; } }); await ticks(); assert.ok(kept, 'Settings does not hear it as one of its own'); };
  return { k, F, el, said, sel, options, now, pick, cam: (n) => `camera.${tag}${n}`, ids: () => el.querySelectorAll('select').map((x) => x.dataset.event), text: () => el.textContent };
}
const GARAGE = { 'cover.garage': ['closed', { friendly_name: 'Garage', device_class: 'garage' }] };

test('nothing is chosen from the start, and what can be chosen is gates, cars and sensors that see a parcel', () => {
  const x = home({ states: { ...GARAGE, 'cover.blind': ['open', { device_class: 'blind' }], 'binary_sensor.garage_contact': ['off', { device_class: 'garage_door' }], 'binary_sensor.barn_door': ['off', { device_class: 'garage_door', friendly_name: 'Barn' }],
    'device_tracker.volvo': ['home', { friendly_name: 'Volvo' }], 'device_tracker.phone': ['home', {}], 'binary_sensor.porch_package': ['off', { friendly_name: 'Porch' }], 'sensor.packages_in_transit': ['2', {}], 'lock.front': ['locked', {}] },
    entities: { 'cover.garage': { device_id: 'g' }, 'binary_sensor.garage_contact': { device_id: 'g' } }, entityList: { car_place: 'device_tracker.volvo' }, cams: { drive: {} } });
  assert.deepEqual(x.ids(), ['gate:binary_sensor.barn_door', 'gate:cover.garage', 'car:device_tracker.volvo', 'parcel:binary_sensor.porch_package'], 'one gate once, and a counter of what is on its way is no parcel on the doorstep');
  for (const id of ['cover.garage', 'device_tracker.volvo', 'binary_sensor.porch_package']) assert.equal(x.now(id), 'Nothing is shown'); assert.deepEqual(x.options('cover.garage'), ['Nothing is shown', 'Only a line of text', 'drive']);
  assert.match(x.text(), /When Garage opens/); assert.match(x.text(), /When Volvo comes home/); assert.match(x.text(), /When Porch sees a parcel/);
});

test('the camera that the drawing has near the gate is suggested, and never a guess', () => {
  const at = { states: GARAGE, places: { 'cover.garage': [5, 7] } }, best = (cams) => { const x = home({ ...at, cams }); return x.options('cover.garage')[2]; };
  assert.equal(best({ a_far: { at: [5, 19], to: [5, 7] }, b_near: { at: [5, 12], to: [5, 7] } }), 'b_near – suggested, it is nearest in the drawing'); assert.equal(best({ a: { at: [5, 40], to: [5, 7] } }), 'a', 'too far away'); assert.equal(best({ a: { at: [5, 12], to: [5, 20] } }), 'a', 'looks the other way');
  assert.equal(best({ a: {} }), 'a', 'never placed'); const no = home({ states: GARAGE, cams: { a: { at: [5, 12], to: [5, 7] } } }); assert.equal(no.options('cover.garage')[2], 'a', 'the gate has no place in the drawing');
  const x = home({ ...at, cams: { a: { at: [5, 12], to: [5, 7] } } }); assert.equal(x.now('cover.garage'), 'Nothing is shown', 'a suggestion is not a choice');
});

test('a choice is saved for the home beside the choices of the screens, holds at once, and can be taken away', async () => {
  const x = home({ states: GARAGE, cams: { drive: {} } }), cam = x.cam('drive'); await x.pick('cover.garage', cam);
  assert.deepEqual(x.F.data, { standard: { telefon: { tips: true } }, displays: {}, events: [{ kind: 'gate', id: 'cover.garage', camera: cam }] }); assert.equal(x.F.applied, 1); assert.equal(x.said.at(-1), 'Saved in HA. Applies to every screen.'); assert.equal(x.now('cover.garage'), 'drive');
  await x.pick('cover.garage', 'text'); assert.equal(x.F.data.events[0].camera, null); assert.equal(x.now('cover.garage'), 'Only a line of text');
  await x.pick('cover.garage', ''); assert.equal('events' in x.F.data, false, 'as before it was ever chosen');
});

test('what another screen chose meanwhile is kept, and a refusal is said and changes nothing', async () => {
  const x = home({ states: GARAGE }); x.F.server = { standard: {}, displays: {}, events: [{ kind: 'car', id: 'device_tracker.a', camera: null }] }; await x.pick('cover.garage', 'text'); assert.deepEqual(x.F.data.events.map((e) => e.id), ['device_tracker.a', 'cover.garage']);
  const no = home({ states: GARAGE, refuse: Object.assign(new Error('Unauthorized'), { code: 'unauthorized' }) }), was = console.error; console.error = () => {}; await no.pick('cover.garage', 'text'); assert.equal(no.said.at(-1), 'Only an administrator can change this.'); assert.equal(no.now('cover.garage'), 'Nothing is shown');
  const full = home({ states: GARAGE, events: Array.from({ length: MOST }, (_, i) => ({ kind: 'gate', id: 'cover.g' + i, camera: null })) }); await full.pick('cover.garage', 'text'); console.error = was; assert.equal(full.said.at(-1), `At most ${MOST} can be chosen.`); assert.equal(full.F.data.events.length, MOST);
});

test('what was chosen and is no longer in Home Assistant can be seen and taken away', async () => {
  const x = home({ events: [{ kind: 'gate', id: 'cover.old', camera: 'camera.old' }] }); assert.match(x.text(), /When old opens Not found in Home Assistant\./); assert.equal(x.now('cover.old'), 'camera.old (not found)'); await x.pick('cover.old', ''); assert.equal('events' in x.F.data, false);
  assert.match(x.text(), /No gate, no car with a tracker and no sensor for parcels was found/); assert.match(home({ states: GARAGE }).text(), /No camera was found/);
});

test('names from the home are written as text', () => { const x = home({ states: { 'cover.garage': ['closed', { friendly_name: '<img src=x>"&', device_class: 'gate' }] } }); assert.ok(!x.el.querySelector('img')); assert.match(x.text(), /When <img src=x>"& opens/); });

test('Settings: a folded row for an administrator that fetches nothing, and one sentence for the others', () => {
  const card = (admin, events) => { const k = { _hass: { states: {} }, _config: {}, _fnLib: LIB, _fn: { admin, data: { displays: {}, events } } }; return new Settings(k, {}).eventHtml(); };
  const a = card(true); assert.match(a, /<details class="fngrp" data-grp="events"><summary>/); assert.match(a, /Nothing chosen/); assert.match(a, /<div class="inevents"><\/div>/); assert.match(card(true, [{}, {}]), /2 chosen/);
  const u = card(false); assert.match(u, /When something happens/); assert.match(u, /Only an administrator can change this\./); assert.doesNotMatch(u, /<select|inevents/);
  assert.doesNotMatch(readFileSync(new URL(W + 'fn/settings.js', import.meta.url), 'utf8'), /^import .*event-/m, 'the file comes when the row is opened'); const el = new El(); C.panel({ k: { _fn: { admin: false }, _hassLive: { states: {} } } }, el); assert.equal(el.childNodes.length, 0);
});
