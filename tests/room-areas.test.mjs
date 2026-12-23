import test from 'node:test';
import assert from 'node:assert/strict';
import { areasByName, chooseArea, linkedPlan, outdoorAreas } from '../custom_components/windowlit/www/windowlit/fn/room-areas.js';
import { planForm, planToStorage } from '../custom_components/windowlit/www/windowlit/fn/planbuild-format.js';
import { normPlan } from '../custom_components/windowlit/www/windowlit/fn/planbuild.js';

const room = (id, nameLabel, o = {}) => ({ id, nameLabel, area_id: null, ...o });
const areas = (...l) => Object.fromEntries(l.map(([area_id, name, aliases]) => [area_id, { area_id, name, aliases }]));

test('a room finds the area with the same name, whatever the case, spaces and accents', () => {
  const plan = { room: [room('r1', 'Kitchen'), room('r2', "Children's room"), room('r3', 'Kök'), room('r4', 'Shed')] };
  assert.deepEqual(areasByName(plan, areas(['k', 'kitchen'], ['c', 'Childrens Room'], ['ko', 'KÖK'], ['o', 'Office'])), { r1: 'k', r2: 'c', r3: 'ko' });
  assert.deepEqual(areasByName({ room: [room('r1', 'Lounge')] }, areas(['l', 'Living room', ['Lounge']])), { r1: 'l' });
});
test('an unsure match is left alone', () => {
  assert.deepEqual(areasByName({ room: [room('r1', 'Bedroom'), room('r2', 'bedroom')] }, areas(['b', 'Bedroom'])), {});
  assert.deepEqual(areasByName({ room: [room('r1', 'Bedroom')] }, areas(['b', 'Bedroom'], ['b2', 'bed room'])), {});
  assert.deepEqual(areasByName({ room: [room('r1', ''), room('r2', '!')] }, areas(['b', ''], ['c', '?'])), {});
  assert.deepEqual(areasByName(null, undefined), {});
});
test('what somebody chose is never changed', () => {
  const by = areas(['k', 'Kitchen'], ['h', 'Hall']);
  assert.deepEqual(areasByName({ room: [room('r1', 'Kitchen', { area_id: 'h' }), room('r2', 'Hall')] }, by), {});
  const r = room('r1', 'Kitchen'); chooseArea(r, ''); assert.deepEqual(areasByName({ room: [r] }, by), {});
  chooseArea(r, 'h'); assert.equal(r.area_id, 'h'); assert.ok(!('noArea' in r));
});
test('the saved drawing is not changed, and "No area" survives a save', () => {
  const plan = { room: [room('r1', 'Kitchen'), room('r2', 'Attic')] }, by = areas(['k', 'Kitchen']), linked = linkedPlan(plan, by);
  assert.equal(linked.room[0].area_id, 'k'); assert.equal(plan.room[0].area_id, null); assert.equal(linkedPlan({ room: [] }, by).room.length, 0);
  const p = [[0, 0], [4, 0], [4, 3], [0, 3]], saved = normPlan({ v: 1, room: [{ id: 'r1', nameLabel: 'Kitchen', p, noArea: true }, { id: 'r2', nameLabel: 'Hall', p, area_id: 'hall', noArea: true }] });
  assert.equal(saved.room[0].noArea, true); assert.ok(!('noArea' in saved.room[1]));
});
test('the garden is found by its name, unless it is a drawn room or somebody chose something else', () => {
  const by = areas(['g', 'Garden'], ['t', 'Trädgården'], ['k', 'Kitchen'], ['b', 'Behind', ['Backyard']]), none = { room: [] };
  assert.deepEqual(outdoorAreas(none, by), ['g', 't', 'b']);
  assert.deepEqual(outdoorAreas({ room: [room('r1', 'Garden')] }, by), ['t', 'b']);
  const plot = { p: [[0, 0], [9, 0], [9, 9]] }; chooseArea(plot, 'k'); assert.deepEqual(outdoorAreas({ room: [], plot }, by), ['k']);
  assert.deepEqual(outdoorAreas({ room: [room('r1', 'X', { area_id: 'k' })], plot }, by), []);
  chooseArea(plot, ''); assert.deepEqual(outdoorAreas({ room: [], plot }, by), []); assert.deepEqual(outdoorAreas(null, undefined), []);
});
test('the area of the plot survives a save', () => {
  const p = [[0, 0], [9, 0], [9, 9]], store = (plot) => planForm(JSON.parse(JSON.stringify(planToStorage(normPlan({ v: 1, room: [{ id: 'r1', nameLabel: 'Hall', p }], plot }))))).plot;
  assert.equal(store({ p, area_id: 'garden' }).area_id, 'garden'); assert.equal(store({ p, area_id: null, noArea: true }).noArea, true);
});
