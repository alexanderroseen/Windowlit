import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
globalThis.document ??= { hidden: false, documentElement: {}, querySelector: () => null, addEventListener() {} };
const P = '../custom_components/windowlit/www/windowlit/fn/';
const F = await import(P + 'quick-files.js'), R = await import(P + 'quick-render.js'), VY = await import(P + 'sk-vy.js');
const SAVED = (ref, id, files) => ({ format: 1, modelRef: ref, room: { format: 2, modelRef: ref, room: [], compassDegrees: 7 }, filer: Object.fromEntries(files.map((f) => [f, id + '/' + f])) });
const reader = (store) => async (h, key) => store[key] ?? null, url = async (h, folder, id) => 'signed:' + id;

test('the plan and the standing pictures are read from what was saved', async () => {
  const store = { sg_snabbkort_plan: SAVED('m1', 'a', ['snabbkort-plan-dag-960.webp']), sg_snabbkort_plan_portrait: SAVED('m1', 'b', ['snabbkort-plan-portrait-dag-960.webp']) };
  const d = await F.readSaved({}, 'plan', reader(store), url);
  assert.equal(d.set, 'plan'); assert.ok(d.alt); assert.equal(d.room.compassDegrees, 7);
  assert.equal(d.url.get('snabbkort-plan-portrait-dag-960.webp'), 'signed:b/snabbkort-plan-portrait-dag-960.webp');
});
test('nothing saved gives null, and a standing set of another home is left out', async () => {
  assert.equal(await F.readSaved({}, 'house', reader({}), url), null);
  assert.equal(await F.readSaved({}, 'house', async () => { throw new Error('no contact'); }, url), null);
  const d = await F.readSaved({}, 'house', reader({ sg_snabbkort_hus: SAVED('m2', 'a', ['x-960.webp']), sg_snabbkort_hus_portrait: SAVED('m1', 'b', ['y-960.webp']) }), url);
  assert.equal(d.alt, null); assert.equal(d.url.has('y-960.webp'), false);
});
test('new pictures have a new stamp', async () => {
  const one = SAVED('m', 'a', ['p-960.webp']), two = SAVED('m', 'b', ['p-960.webp']);
  assert.notEqual(F.stampOf(one), F.stampOf(two)); assert.equal(F.stampOf(null), '');
});
test('a saved set without a night picture says so; published files are always asked for', async () => {
  const d = await F.readSaved({}, 'house', reader({ sg_snabbkort_hus: SAVED('m', 'a', ['snabbkort-hus-dag-960.png']) }), url);
  assert.ok(F.hasPicture(d, 'snabbkort-hus-dag')); assert.equal(F.hasPicture(d, 'snabbkort-hus-natt'), false); assert.ok(F.hasPicture(null, 'whatever'));
});
test('the pictures are saved under the names the card asks for, in every view and at every time of day', () => {
  for (const [set, view] of [['house', 'section'], ['plan', 'plan'], ['plot', 'section']]) for (const orient of ['landscape', 'portrait']) for (const mode of ['skymning', 'natt', 'dag']) {
    const stem = VY.prefix(view, F.imageSet(set)) + (orient === 'portrait' ? '-portrait' : '');
    assert.equal(F.pictureName(set, orient, mode), VY.file(stem, mode, view));
    assert.equal(F.pictureName(set, orient, mode, true), VY.file(stem, mode, view) + '-sno');
  }
});
test('dusk follows the sun where the home is', () => {
  const at = (lat, lon) => R.duskTime('2026-06-21', { lat, lon });
  assert.match(at(59, 18), /^2026-06-21T/); assert.notEqual(at(59, 18), at(35, 18)); assert.equal(R.duskTime('2026-06-21', null), '2026-06-21T21:20');
});
test('snow is drawn for the house only, and not where it does not snow', () => {
  const names = (set, lat) => R.moods(set, { lat, lon: 18 }).map((m) => m[0]);
  assert.deepEqual(names('house', 65), ['skymning', 'natt', 'dag-sno', 'skymning-sno', 'natt-sno']);
  assert.deepEqual(names('house', 10), ['skymning', 'natt']); assert.deepEqual(names('plan', 65), ['skymning', 'natt']); assert.deepEqual(R.moods('house', null).length, 2);
});
