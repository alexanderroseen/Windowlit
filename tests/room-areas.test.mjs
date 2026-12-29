import test from 'node:test';
import assert from 'node:assert/strict';
import { areasBefore, areasByName, chooseArea, isByName, isPlotName, linkedPlan, mergeRooms, outdoorAreas, PLOT_WORDS, settleAreas } from '../custom_components/windowlit/www/windowlit/fn/room-areas.js';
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

/* ---------- an area that was found is saved with the next change ---------- */
const box = (x) => [[x, 0], [x + 4, 0], [x + 4, 3], [x, 3]], HOME = areas(['hall', 'Hall'], ['kitchen', 'Kitchen']);
const home = () => ({ room: [room('r1', 'Hall', { p: box(0) }), room('r2', 'Kitchen', { p: box(4) })] });
/** One change in the drawing tool, and what is said about it. */
const step = (plan, f, by = HOME) => { const b = areasBefore(plan, by); f(plan); return settleAreas(plan, by, b).map((x) => [x.sort, x.room.id, x.area]); }, linked = (plan) => plan.room.map((r) => r.area_id), found = (id) => ({ area_id: id, areaByName: id });

test('a room that is renamed, moved or gets a double keeps its area', () => {
  const p = home(); assert.deepEqual(step(p, () => { p.room[0].nameLabel = 'Entrance'; }), [['kept', 'r1', 'hall'], ['saved', 'r2', 'kitchen']]); assert.deepEqual(linked(p), ['hall', 'kitchen']); assert.ok(p.room.every(isByName));
  assert.deepEqual(step(p, () => p.room.push(room('r3', 'Hall', { p: box(9) }))), [['taken', 'r3', 'hall']]); assert.deepEqual(linked(p), ['hall', 'kitchen', null]);
  const q = home(); step(q, () => { q.room[0].p = box(1); q.room.push(room('r3', 'Hall', { p: box(9) })); }); assert.deepEqual(linked(q), ['hall', 'kitchen', null]);
  assert.deepEqual(step(q, () => { q.room[2].p = box(12); }), [], 'said once');
});
test('a copy of a room does not take the lights, and a room with an id that is used again does not get them', () => {
  const p = home(); step(p, () => {}); step(p, () => p.room.push({ ...p.room[0], id: 'r3', p: box(9) }, { ...p.room[1], id: 'r4', nameLabel: 'Other', p: box(13) })); assert.deepEqual(linked(p), ['hall', 'kitchen', null, null]);
  const c = { room: [room('r1', 'Den', { p: box(0), area_id: 'hall' })] }; step(c, () => c.room.unshift({ ...c.room[0], id: 'r9', p: box(9) })); assert.deepEqual(linked(c), [null, 'hall'], 'one that was chosen, copied in front');
  const q = home(); step(q, () => { q.room = [room('r1', 'Attic', { p: box(20) }), room('r2', 'Cellar', { p: box(24) })]; }); assert.deepEqual(linked(q), [null, null]);
});
test('the names decide when both rooms say so, and never over what somebody chose', () => {
  const p = home(); step(p, () => { p.room[0].nameLabel = 'Kitchen'; }); assert.deepEqual(linked(p), ['hall', 'kitchen'], 'two kitchens: nothing is sure');
  assert.deepEqual(step(p, () => { p.room[1].nameLabel = 'Hall'; }), [['found', 'r1', 'kitchen'], ['found', 'r2', 'hall']]); assert.deepEqual(linked(p), ['kitchen', 'hall']);
  const q = { room: [room('r1', 'Hall', { p: box(0), area_id: 'hall' }), room('r2', 'Room 2', { p: box(4) })] }; step(q, () => { q.room[0].nameLabel = 'Kitchen'; }); assert.deepEqual(linked(q), ['hall', null]);
  const n = home(); step(n, () => chooseArea(n.room[0], '')); step(n, () => { n.room[0].nameLabel = 'Entrance'; }); step(n, () => { n.room[0].nameLabel = 'Hall'; }); assert.deepEqual([n.room[0].area_id, n.room[0].noArea], [null, true]);
  const o = home(); step(o, () => {}); chooseArea(o.room[0], 'kitchen'); assert.ok(!isByName(o.room[0])); assert.deepEqual(linked(linkedPlan(o, HOME)), ['kitchen', null], 'chosen for another room: the one that found it gives it up');
  assert.ok(!isByName({ area_id: 'hall', areaByName: 'attic' }), 'an older version has chosen since');
});
test('an area that is renamed, removed or made again in Home Assistant', () => {
  const p = home(); step(p, () => {}); const at = (...l) => linked(linkedPlan(p, areas(...l)));
  assert.deepEqual(at(['hall', 'Lobby'], ['kitchen', 'Kitchen']), ['hall', 'kitchen']);
  assert.deepEqual(at(['hall', 'Kitchen'], ['kitchen', 'Hall']), ['kitchen', 'hall'], 'they changed names with each other');
  assert.deepEqual(at(['kitchen', 'Kitchen'], ['hall_2', 'Hall']), ['hall_2', 'kitchen']);
  assert.deepEqual(at(['kitchen', 'Kitchen']), ['hall', 'kitchen']); assert.deepEqual(at(), ['hall', 'kitchen']);
  assert.deepEqual(step(p, () => { p.room[0].nameLabel = 'Entrance'; }, {}), []); assert.deepEqual(linked(p), ['hall', 'kitchen'], 'no answer from Home Assistant changes nothing');
  const c = { room: [room('r1', 'Hall', { area_id: 'gone' })] }; assert.equal(linkedPlan(c, HOME), c, 'one that somebody chose is left as it is');
});
test('two screens: a choice goes before what was found, and an area is in one room', () => {
  const base = home().room, r = (i, o) => ({ ...base[i], ...o }), M = (mine, theirs) => mergeRooms(mine, base, theirs).map((x) => [x.nameLabel, x.area_id, !!x.noArea]);
  assert.deepEqual(M([r(0, found('hall')), r(1, found('kitchen'))], [r(0, { noArea: true }), base[1]]), [['Hall', null, true], ['Kitchen', 'kitchen', false]]);
  assert.deepEqual(M([r(0, found('hall')), r(1, found('kitchen'))], [base[0], r(1, { area_id: 'hall' })]), [['Hall', null, false], ['Kitchen', 'hall', false]]);
  assert.deepEqual(M([r(0, { area_id: 'kitchen' }), base[1]], [base[0], r(1, { area_id: 'kitchen' })]), [['Hall', 'kitchen', false], ['Kitchen', null, false]], 'the last one who chose');
  assert.deepEqual(M([r(0, found('hall')), base[1]], [r(0, { nameLabel: 'Den' }), base[1]]), [['Den', 'hall', false], ['Kitchen', null, false]]);
  const old = [r(0, { area_id: 'hall' }), r(1, { area_id: 'hall' })]; assert.deepEqual(mergeRooms(old, old, old), old, 'nobody has touched it');
});

/* ---------- the garden in 24 languages ---------- */
const GARDEN = { en: 'Garden', sv: 'Trädgård', de: 'Garten', fr: 'Jardin', es: 'Jardín', nl: 'Tuin', nb: 'Hage', da: 'Have', fi: 'Puutarha', it: 'Giardino', pt: 'Jardim', pl: 'Ogród', cs: 'Zahrada', sk: 'Záhrada', hu: 'Kert', ro: 'Grădină', tr: 'Bahçe', ru: 'Сад', uk: 'Сад', el: 'Κήπος', ca: 'Jardí', hr: 'Vrt', et: 'Aed', he: 'גינה' };
globalThis.self ??= globalThis; globalThis.location ??= new URL('http://localhost/');
const { useByName } = await import('../custom_components/windowlit/www/windowlit/fn/room-use.js'), { areaRows } = await import('../custom_components/windowlit/www/windowlit/fn/plan-from-areas.js');
test('the garden is the plot in every language, and never a room when the house is drawn from the areas', () => {
  assert.deepEqual(Object.keys(GARDEN).sort(), Object.keys(PLOT_WORDS).sort());
  for (const [l, name] of Object.entries(GARDEN)) for (const n of [name, name.toUpperCase()]) {
    if (l === 'tr' && n !== name) continue;   // İ and I are two letters
    const h = { areas: areas(['k', 'Kitchen'], ['g', n]), floors: {}, devices: {}, states: {}, entities: { 'light.g': { entity_id: 'light.g', area_id: 'g' } } };
    assert.deepEqual(outdoorAreas({ room: [] }, h.areas), ['g'], l); assert.equal(useByName(n), 'outdoors', l);
    assert.deepEqual(areaRows(h).rows.filter((r) => r.room).map((r) => r.id), ['k'], l);
  }
  for (const [l, words] of Object.entries(PLOT_WORDS)) for (const w of words.split('|')) assert.ok(isPlotName(w), `${l} ${w}`);
});
test('what only has a garden in its name is not the plot', () => {
  for (const n of ['Garden room', 'Winter garden', 'Garden shed', 'Vinterträdgård', 'Trädgårdsrum', 'Gartenhaus', 'Wintergarten', 'Gartenzimmer', "Jardin d'hiver", 'Tuinkamer', 'Tuinhuis', 'Hagestue', 'Havestue', 'Puutarhahuone', 'Kindergarten', 'Giardino d’inverno', 'Zimní zahrada', 'Télikert', 'Kış bahçesi', 'Зимний сад', 'Outside toilet', 'Utekök', 'Balcony', 'Terrace', 'Hall', 'Hof van Holland', '', null]) assert.equal(isPlotName(n), false, String(n));
});
