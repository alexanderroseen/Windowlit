/* The pictures of the house in Home and on the quick card, with cars that somebody has put out: each connected car is a picture of its own on top, and one that is not connected is part of the house. No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', { THREE, TYPES, drawn, cachedDrawing } = await import('./lamp-home.mjs'), load = (f) => import(W + 'fn/' + f), DATA = new URL(W, import.meta.url);
const { pictures } = await import('./picture-home.mjs'), kit = await load('kit.js'), Q = await load('quick-car.js'), R = await load('quick-render.js'), { itemState } = await load('item-state.js'), { trackedCars } = await load('movable.js');
const { demoSource } = await import(W + 'datasource/demo.js'), { buildHouseEverything, readPlan } = await load('planbuild.js');
const h = (s) => ({ states: Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined).map(([e, state]) => [e, { entity_id: e, state, attributes: {} }])) }), A = 'device_tracker.a', B = 'device_tracker.b';

/** A home with its things as meshes. */
async function home(d, items) {
  await kit.templates(items); const layer = kit.normLayer(items), data = kit.layerOn(d, layer).d, scene = new THREE.Scene(), k = { _data: data, _fmStorage: layer, _scen: scene, _meshPerName: {}, _hass: { states: {} }, _stat: (e) => k._hass.states[e], _drawNow() {}, _config: {} };
  for (const q of data.object) if (q.n in items || /^golv_/.test(q.n)) for (const part of q.d) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(part.p.map((v) => v / 100), 3)); g.setIndex([...part.i]); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial()); m.name = q.n; scene.add(m); (k._meshPerName[q.n] ||= []).push(m); }
  const cars = Object.keys(items).filter((id) => /car/i.test(items[id].type)).map((id, i) => ({ name: id, colour: [[220, 40, 40], [40, 40, 220], [40, 200, 40]][i], meshes: () => k._meshPerName[id] })); return { k, cars, d: data };
}
// Wait for the lazy update and the redraw it queues when a place changes.
async function settled() {
  await load('movable-thing.js');
  await new Promise(resolve => setImmediate(resolve));
}
const example = cachedDrawing(buildExample);
async function buildExample(name) {
  const s = await demoSource({ plan: JSON.parse(fs.readFileSync(new URL('demo_homes/' + name + '.json', DATA), 'utf8')), planName: name, language: 'en', permanent: false, guest: true }), c = s.hass.config || {};
  return { d: await buildHouseEverything(await readPlan(await s.readOut('sg_planritning')), { lat: c.latitude, lon: c.longitude }), items: Object.fromEntries(Object.entries((await s.readOut('sg_foremal')) || {}).filter(([, x]) => /car/i.test(x.type))) };
}
const names = (set) => Object.keys(set.files).filter((n) => /-car-/.test(n)), uncar = (set) => set.shown.slice(0, 2);

test('the example homes: a car with a tracker is a picture of its own, and never in the picture of the house', async () => {
  for (const name of ['show-home', 'villa-1-storey']) {
    const e = await example(name), [id, f] = Object.entries(e.items)[0], { k, cars } = await home(e.d, e.items); assert.match(f.entity, /^device_tracker\./);
    for (const v of [1, 0]) {   // the same whether it is at home or away while they are drawn
      for (const m of k._meshPerName[id]) { m.visible = !!v; m.userData.v = v; } const sets = name === 'show-home' && v ? ['plan', 'plot'] : ['house'], p = await pictures(W, THREE, k, cars, sets);
      for (const set of sets.filter((x) => x !== 'plot')) { assert.deepEqual(p[set].room.cars.map((c) => [c.at, c.place, c.drawn]), [[id, f.entity, true]], `${name} ${set}`); assert.ok(p[set].room.cars[0].room, 'it stands in the garage'); assert.deepEqual([...new Set(names(p[set]).map((n) => n.replace(/-\d+\.\w+$/, '').replace(/^.*-car-/, '')))].sort(), ['dag', 'kvall-av', 'kvall-pa'].map((x) => `${id}-${x}`)); assert.deepEqual(uncar(p[set]), ['', ''], 'the house without it'); assert.deepEqual(p[set].room.tracked, [`${id} ${f.entity}`]); }
      if (p.plot) { assert.equal(p.plot.room.cars, undefined); assert.ok(p.plot.shown.every((x) => !x), 'as in a ready-made house'); } assert.ok(k._meshPerName[id].every((m) => m.visible === !!v), 'back as it was');
    }
    const cars2 = (await pictures(W, THREE, k, cars)).house.room.cars; assert.equal(Q.carAt(h({ [f.entity]: 'home' }), cars2).at, id); assert.equal(Q.carAt(h({ [f.entity]: 'not_home' }), cars2), null);
  }
});
test('several cars: each comes and goes by itself, the nearest on top, and one without a tracker stands in the picture of the house', async () => {
  const e = await example('villa-1-storey'), [, f] = Object.entries(e.items)[0], { entity: _, ...bare } = f, { k, cars } = await home(e.d, { fm_car000a: { ...f, entity: A }, fm_car000b: { ...f, x: f.x - 6, entity: B }, fm_car000c: { ...bare, x: f.x - 3 } });
  const p = (await pictures(W, THREE, k, cars)).house; assert.deepEqual(p.shown[0], 'fm_car000c'); assert.deepEqual(p.room.cars.map((c) => c.at).sort(), ['fm_car000a', 'fm_car000b']); assert.ok(p.shown.every((x) => /fm_car000c/.test(x) && !/a.*b/.test(x.replaceAll('fm_car', ''))), 'never two at once'); assert.equal(names(p).filter((n) => /-96\./.test(n)).length, 6);
  const at = (a, b) => { const c = Q.carAt(h({ [A]: a, [B]: b }), p.room.cars); return c ? (c.cars || [c]).map((x) => x.at.slice(-1)).sort().join('') : ''; }, L = { mode: 'day', evening: false, room: [] };
  assert.equal(at('home', 'home'), 'ab'); assert.equal(at('home', 'not_home'), 'a'); assert.equal(at('work', 'home'), 'b'); assert.equal(at('not_home', 'not_home'), '');
  assert.deepEqual(Q.carLayers(Q.carAt(h({ [A]: 'home', [B]: 'home' }), p.room.cars), 'p', L).map((x) => x[1]), p.room.cars.map((c) => `p-car-${c.at}-dag`)); assert.deepEqual(Q.carReads(p.room.cars).sort(), [A, B]);
  const all = Q.carAt(h({ [A]: 'home', [B]: 'home' }), p.room.cars), keys = Q.carLayers(all, 'p', L).map((x) => x[0]); assert.equal(new Set(keys).size, 2); assert.notEqual(all.at, p.room.cars[0].at, 'one that leaves is a change');
});
test('the light is not worked out again when only the car differs', async () => {
  const e = await example('villa-1-storey'), [, f] = Object.entries(e.items)[0], drawn = async (items) => { const { k, cars } = await home(e.d, items); let n = 0, now; Object.defineProperty(k, '_sunTime', { get: () => now, set(v) { n++; now = v; } }); const p = await pictures(W, THREE, k, cars); return { n, shown: p.house.shown.length }; };
  const one = await drawn({ fm_car000a: { ...f, entity: A } }), two = await drawn({ fm_car000a: { ...f, entity: A }, fm_car000b: { ...f, x: f.x - 6, entity: B } }); assert.equal(two.shown, one.shown + 4); assert.equal(two.n, one.n, 'the second car stands in the light of the first');
});
test('no answer: in the pictures as in 3D, there it stands where it was put. The car of a ready-made house is only shown when it is said to be at home', () => {
  const put = [{ at: 'fm_x', place: A, choice: '', value: '', room: '', drawn: true }], own = [{ at: 'out', place: A, choice: '', value: '', room: '' }];
  for (const s of ['home', 'not_home', 'work', 'unknown', 'unavailable', '', 'none', undefined]) { const e = s === undefined ? undefined : { entity_id: A, state: s, attributes: {} }; assert.equal(!!Q.carAt(h({ [A]: s }), put), !!itemState('suvCar', e).v, String(s)); assert.equal(!!Q.carAt(h({ [A]: s }), own), s === 'home', String(s)); }
  assert.equal(Q.carAt(null, put), null);
});
test('pictures saved before this say that they should be drawn again, and so do those of a car that was connected or taken away since', async () => {
  const e = await example('show-home'), { k } = await home(e.d, e.items), saved = (room) => { k._readOut = async (n) => (n === 'sg_snabbkort_hus' ? room && { format: 1, room, filer: {} } : null); return R.carsChanged(k); }, now = trackedCars(k).map((c) => `${c.id} ${c.f.ent}`); assert.equal(now.length, 1);
  assert.equal(await saved({ format: 2 }), true); assert.equal(await saved({ format: 2, tracked: now }), false); assert.equal(await saved({ format: 2, tracked: [...now, 'fm_old device_tracker.x'] }), true); assert.equal(await saved(null), false, 'nothing is drawn yet');
  k._fmStorage = {}; k._data = { ...k._data, planItems: {} }; assert.equal(await saved({ format: 2 }), false, 'a home without cars is never asked to draw them'); assert.equal(Q.carAt(h({ [A]: 'home' }), undefined), null, 'old pictures are shown as before');
});

/* ---- a car with two places: a picture for each ---- */
const LIST = 'input_select.car_place', GUEST = 'input_boolean.guest_mode';
async function twoPlaces(more = {}, second = { ent: LIST, when: 'is:Garage' }) {
  const e = await example('villa-1-storey'), [id, f] = Object.entries(e.items)[0], at = { x: f.x, z: f.z, y: f.y || 0, aimDir: f.aimDir || 0 }, { k } = await home(e.d, { [id]: { ...f, x: f.x, z: f.z + 8, second: { ...at, ...second }, ...more } });
  const box = () => new THREE.Box3().setFromObject({ updateWorldMatrix() {}, children: k._meshPerName[id] }), where = () => { const b = box(); return (b.min.z + b.max.z) / 2; }, first = where();
  // the renderer paints it in the colour of the place it stands in
  const cars = [['first', [220, 40, 40], 0], ['second', [40, 200, 40], 1]].map(([name, colour, n]) => ({ name, colour, meshes: () => (Math.abs(where() - first) < 1 === !n ? k._meshPerName[id] : []) })); return { k, id, f, cars, where, first };
}
const colour = (blob) => { let r = 0, g = 0; for (let i = 0; i < blob.px.length; i += 4) if (blob.px[i + 3] > 200) { if (blob.px[i] > blob.px[i + 1] + 40) r++; if (blob.px[i + 1] > blob.px[i] + 40) g++; } return r > g ? 'red' : g > r ? 'green' : ''; };
test('a car with two places has a picture for each of them, whichever it stands in while they are drawn, and is never in the picture of the house', async () => {
  for (const now of ['Garage', 'Driveway']) {
    const { k, id, f, cars, where, first } = await twoPlaces(); k._hass.states = h({ [LIST]: now, [f.entity]: 'home' }).states; if (now === 'Garage') { const { moveThings } = await load('two-places-draw.js'); assert.ok(moveThings(k, k._fmStorage)); } const stood = where(); assert.equal(Math.abs(stood - first) > 5, now === 'Garage');
    const p = (await pictures(W, THREE, k, cars)).house, C = p.room.cars; assert.deepEqual(C.map((c) => [c.at, c.place, c.two]).sort((a, b) => a[2].place - b[2].place), [0, 1].map((place) => [place ? id + '-second' : id, f.entity, { place, ent: LIST, when: 'is:Garage' }])); assert.equal(C.find((c) => c.two.place).room !== '', true, 'the second is in the garage'); assert.equal(C.find((c) => !c.two.place).room, '');
    const by = (at, kind) => colour(Object.entries(p.files).find(([n]) => n.includes(`-car-${at}-${kind}-96.`))[1]); assert.equal(by(id, 'dag'), 'red'); assert.equal(by(id + '-second', 'dag'), 'green'); assert.equal(by(id + '-second', 'kvall-pa'), 'green'); assert.equal(names(p).filter((n) => /-96\./.test(n)).length, 6);
    assert.deepEqual(uncar(p), ['', ''], 'the house without it'); assert.ok(p.shown.every((s) => s !== 'first,second')); assert.deepEqual(p.room.tracked, [`${id} ${f.entity} ${LIST} is:Garage`]);
    assert.ok(Math.abs(where() - stood) < 0.01, 'back where it stood'); assert.ok(k._meshPerName[id].every((m) => m.visible));
    const at = (place, tracker, more = {}, config) => { const c = Q.carAt(h({ [LIST]: place, [f.entity]: tracker, ...more }), C, config); return c && c.at; };
    assert.equal(at('Garage', 'home'), id + '-second'); assert.equal(at('Driveway', 'home'), id); assert.equal(at('unavailable', 'home'), id, 'no answer: the first place'); assert.equal(at('Garage', 'not_home'), null); assert.equal(at('Driveway', 'not_home'), null);
    assert.equal(at('Garage', 'home', { [GUEST]: 'on' }), id, 'guests see the first'); assert.equal(at('Garage', 'home', { 'switch.visit': 'on' }, { guest: 'switch.visit' }), id);
    const asks = Q.carAsks(C, { guest: 'switch.visit' }); assert.deepEqual([LIST, f.entity, GUEST, 'switch.visit', 'light.a', 'switch.other'].map(asks), [true, true, true, true, false, false]); assert.equal(Q.carAsks([{ place: A }], {})(GUEST), false, 'a car with one place is the same for guests');
    assert.deepEqual(Q.carLayers(Q.carAt(h({ [LIST]: 'Garage', [f.entity]: 'home' }), C), 'p', { mode: 'day', evening: false, room: [] }).map((q) => q[1]), [`p-car-${id}-second-dag`]);
  }
});
test('a car with two places in the pictures is where it is in 3D, for every answer', async () => {
  const { default: movable } = await load('movable.js');
  for (const [second, own] of [[{ ent: LIST, when: 'is:Garage' }, true], [{ ent: LIST, when: 'is:Garage' }, false], [{ ent: A, when: 'away' }, true], [{ ent: A, when: 'home' }, true], [{ ent: A, when: 'home' }, false], [{ ent: B, when: 'home' }, true]]) {
    const { k, id, where, first } = await twoPlaces({ entity: A }, second); if (!own) for (const l of [k._fmStorage, k._data.planItems || {}]) if (l[id]) { delete l[id].ent; delete l[id].entity; }
    k._withoutMotion = () => true; const M = Object.assign(Object.create(movable), { k }), drawn = R.carsPutOut(k), C = Q.placesOf(k, (g) => new THREE.Box3().setFromObject(g), drawn).map(({ group, ...c }) => JSON.parse(JSON.stringify(c))); drawn.forEach((c) => c.back()); assert.equal(C.length, 2);
    const asked = (e, answers) => (second.ent === e || (own && e === A) ? answers : [undefined]);   // only what this car listens to
    for (const g of ['off', 'on']) for (const l of asked(LIST, ['Garage', 'Driveway', undefined])) for (const b of asked(B, ['home', 'not_home'])) for (const a of asked(A, ['home', 'not_home', 'unavailable', undefined])) {
      const now = h({ [A]: a, [B]: b, [LIST]: l, [GUEST]: g }); k._hass = now; M.update(); await settled(); const seen = k._meshPerName[id].some((m) => m.visible) ? (Math.abs(where() - first) < 1 ? id : id + '-second') : null; const c = Q.carAt(now, C); assert.equal(c && c.at, seen, JSON.stringify([second, own, a, b, l, g]));
    }
  }
});

/* ---- a boat, a trailer and other things with two places ---- */
const { looseThings, carsAway, withoutAway } = await load('movable.js'), { moveThings } = await load('two-places-draw.js'), DOOR = 'binary_sensor.boathouse';
/** A thing of the type on the driveway of the villa, 8 m in front of its other place in the garage. */
const thingAt = (f, type, more = {}, { ent = LIST, when = 'is:Garage', dx = 0 } = {}) => ({ type, nameLabel: type, x: f.x + dx, z: f.z + 8, y: f.y || 0, aimDir: f.aimDir || 0, m: TYPES[type].m.slice(), f: TYPES[type].f.slice(), second: { x: f.x + dx, z: f.z, y: f.y || 0, aimDir: f.aimDir || 0, ent, when }, ...more });
const middle = (k, id) => { const b = new THREE.Box3(); for (const m of k._meshPerName[id]) b.expandByObject(m); return (b.min.z + b.max.z) / 2; };
/** The painter gives each thing a colour for each place. */
const inColours = (k, ids) => ids.flatMap((id) => { const first = middle(k, id) - (k._data.object.find((o) => o.n === id).at ? -8 : 0); return [[220, 40, 40], [40, 200, 40]].map((colour, n) => ({ name: `${id} ${n}`, colour, meshes: () => (+(Math.abs(middle(k, id) - first) > 4) === n ? k._meshPerName[id] : []) })); });
test('a boat, a caravan, a trailer and a kayak with two places have a picture for each of them, whichever they stand in while they are drawn', async () => {
  const e = await example('villa-1-storey'), [, f] = Object.entries(e.items)[0], id = 'fm_thing001';
  for (const [type, tracker] of [['boatOnTrailer', 'device_tracker.boat'], ['boatOnTrailer', ''], ['caravan', ''], ['utilityTrailer', ''], ['kayak', '']]) for (const now of ['Garage', 'Driveway']) {
    const { k } = await home(e.d, { [id]: thingAt(f, type, tracker ? { entity: tracker } : {}) }), cars = inColours(k, [id]); k._hass.states = h({ [LIST]: now, ...(tracker ? { [tracker]: 'home' } : {}) }).states; moveThings(k, k._fmStorage); const stood = middle(k, id), text = `${type} ${tracker} ${now}`;
    const p = (await pictures(W, THREE, k, cars)).house, C = p.room.cars; assert.deepEqual(C.map((c) => c.at).sort(), [id, id + '-second'], text); assert.deepEqual([...new Set(C.map((c) => c.place))], [tracker], text); assert.ok(C.every((c) => c.two.ent === LIST && !!c.thing === /Trailer$|kayak/.test(type.replace('boatOnTrailer', ''))), text);
    for (const [at, want] of [[id, 'red'], [id + '-second', 'green']]) for (const kind of ['dag', 'kvall-av', 'kvall-pa']) assert.equal(colour(Object.entries(p.files).find(([n]) => n.includes(`-car-${at}-${kind}-96.`))[1]), want, `${text} ${at} ${kind}`);
    assert.deepEqual(uncar(p), ['', ''], `${text}: the house without it`); assert.deepEqual(p.room.tracked, [[id, tracker, LIST, 'is:Garage'].filter(Boolean).join(' ')]); assert.ok(Math.abs(middle(k, id) - stood) < 0.01 && k._meshPerName[id].every((m) => m.visible), `${text}: back`);
    const at = (place, more = {}) => Q.carAt(h({ [LIST]: place, ...(tracker ? { [tracker]: 'home' } : {}), ...more }), C)?.at; assert.equal(at('Garage'), id + '-second'); assert.equal(at('Driveway'), id); assert.equal(at('unavailable'), id, 'no answer: the first place'); assert.equal(at(undefined), id); assert.equal(at('Garage', { [GUEST]: 'on' }), id, 'guests see the first');
    if (tracker) assert.equal(at('Garage', { [tracker]: 'not_home' }), undefined, 'the boat is at sea');
  }
});
test('a trailer in the pictures is where it is in 3D, for every answer, for guests and after a restart', async () => {
  const { default: movable } = await load('movable.js'), e = await example('villa-1-storey'), [, f] = Object.entries(e.items)[0], id = 'fm_thing001';
  for (const [type, ent, when] of [['utilityTrailer', DOOR, 'open'], ['utilityTrailer', LIST, 'is:Garage'], ['boatOnTrailer', DOOR, 'closed'], ['kayak', A, 'away']]) {
    const { k } = await home(e.d, { [id]: thingAt(f, type, {}, { ent, when }) }), M = Object.assign(Object.create(movable), { k }), first = middle(k, id), put = R.carsPutOut(k), C = Q.placesOf(k, (g) => new THREE.Box3().setFromObject(g), put).map(({ group, ...c }) => JSON.parse(JSON.stringify(c))); put.forEach((c) => c.back()); assert.equal(C.length, 2);
    for (const answer of ['on', 'off', 'open', 'home', 'not_home', 'Garage', 'Driveway', 'unknown', 'unavailable', undefined, 'on', 'Garage', 'not_home']) for (const who of [{}, { [GUEST]: 'on' }, { 'input_boolean.babysitter': 'on' }]) { const now = h({ [ent]: answer, ...who }); k._hass = now; M.update(); await settled(); assert.ok(k._meshPerName[id].every((m) => m.visible)); assert.equal(Q.carAt(now, C)?.at, Math.abs(middle(k, id) - first) < 1 ? id : id + '-second', JSON.stringify([type, ent, answer, who])); }
  }
});
test('at most four things have pictures of their own, the cars first. A car more is in no picture, and a trailer more stands in its first place', async () => {
  const e = await example('villa-1-storey'), [, f] = Object.entries(e.items)[0], { entity: _, second: __, ...bare } = f, one = (n) => ({ ...bare, z: f.z + 8, x: f.x - 6 + n * 2.4, entity: 'device_tracker.c' + n }), own = (k) => looseThings(k).filter((c) => c.own).map((c) => c.id);
  const many = { fm_trailer1: thingAt(f, 'utilityTrailer'), fm_boat0001: thingAt(f, 'boatOnTrailer', { entity: 'device_tracker.boat' }, { dx: 3 }), fm_car00001: one(0), fm_car00002: one(1), fm_kayak001: thingAt(f, 'kayak', {}, { dx: -3 }) }, { k } = await home(e.d, many); assert.deepEqual(own(k), ['fm_car00001', 'fm_car00002', 'fm_boat0001', 'fm_trailer1']);
  k._data.entityList = { ...k._data.entityList, car_place: 'device_tracker.own' }; assert.deepEqual(own(k), ['fm_car00001', 'fm_car00002', 'fm_boat0001'], 'the car of the house is one of them'); delete k._data.entityList.car_place;
  k._hass.states = h({ [LIST]: 'Garage' }).states; moveThings(k, k._fmStorage); const whole = ['fm_car00001', 'fm_car00002'].map((id) => ({ name: id, colour: [220, 40, 40], meshes: () => k._meshPerName[id] })), p = (await pictures(W, THREE, k, [...whole, ...inColours(k, ['fm_boat0001', 'fm_trailer1', 'fm_kayak001'])])).house; assert.deepEqual([...new Set(p.room.cars.map((c) => c.at.replace('-second', '')))].sort(), own(k).sort()); assert.ok(p.shown.every((s) => s.split(',').includes('fm_kayak001 0') && s.split(',').length < 3), 'in its first place in every picture'); assert.equal(k._data.object.find((o) => o.n === 'fm_kayak001').at, 1, 'and back where it stands');
  const five = await home(e.d, Object.fromEntries([0, 1, 2, 3, 4].map((n) => ['fm_car0000' + n, one(n)]))), last = [0, 1, 2, 3, 4].map((n) => ({ name: String(n), colour: [220, 40, 40], meshes: () => five.k._meshPerName['fm_car0000' + n] })), q = (await pictures(W, THREE, five.k, last)).house; assert.equal(q.room.cars.length, 4); assert.ok(q.shown.every((s) => !s.includes('4') && s.length < 2), 'nobody knows if it is there'); assert.ok(five.k._meshPerName.fm_car00004.every((m) => m.visible)); assert.ok(q.room.tracked.some((s) => /fm_car00004 .* in the house$/.test(s)));
});
test('the plot and the rooms: a trailer stands in its first place there, and a car that can be away is left out as before', async () => {
  const e = await example('villa-1-storey'), [, f] = Object.entries(e.items)[0], { k } = await home(e.d, { fm_trailer1: thingAt(f, 'utilityTrailer'), fm_boat0001: thingAt(f, 'boatOnTrailer', {}, { dx: 3 }) }); k._hass.states = h({ [LIST]: 'Garage' }).states; moveThings(k, k._fmStorage);
  const p = await pictures(W, THREE, k, inColours(k, ['fm_trailer1', 'fm_boat0001']), ['plot']); assert.equal(p.plot.room.cars, undefined); assert.ok(p.plot.shown.every((s) => s === 'fm_trailer1 0'), JSON.stringify([...new Set(p.plot.shown)])); assert.ok(['fm_trailer1', 'fm_boat0001'].every((id) => k._data.object.find((o) => o.n === id).at === 1));
  const seen = []; await R.renderRooms(k, { room: async () => { seen.push([k._data.object.find((o) => o.n === 'fm_trailer1').at, k._meshPerName.fm_boat0001.some((m) => m.visible)]); return null; } }); assert.ok(seen.length && seen.every(([at, boat]) => at === 0 && !boat)); assert.equal(k._data.object.find((o) => o.n === 'fm_trailer1').at, 1);
});
test('a part of a thing that is not seen stays so in its pictures, and is as it was afterwards', async () => {
  const e = await example('villa-1-storey'), [, f] = Object.entries(e.items)[0], id = 'fm_bin00001', { k } = await home(e.d, { [id]: thingAt(f, 'utilityTrailer') }), l = k._meshPerName[id]; l[0].visible = false; const put = R.carsPutOut(k); for (const c of put) { c.group.visible = true; assert.deepEqual(l.map((m) => m.visible), l.map((_, i) => i > 0)); c.group.visible = false; assert.ok(l.every((m) => !m.visible)); } put.forEach((c) => c.back()); assert.deepEqual(l.map((m) => m.visible), l.map((_, i) => i > 0));
});
test('the pictures are not drawn again because something has moved to its other place, and a home without such things is what it was', async () => {
  const A2 = await load('quick-auto.js'), e = await example('villa-1-storey'), [, f] = Object.entries(e.items)[0], read = (k) => { k._readOut = async () => null; return A2.signature(k); };
  for (const items of [{ fm_trailer1: thingAt(f, 'utilityTrailer') }, { fm_car00001: { ...f, second: { x: f.x, z: f.z + 8, y: 0, aimDir: 0, ent: LIST, when: 'is:Garage' } } }]) { const { k } = await home(e.d, items), a = await read(k); for (const now of ['Garage', 'Driveway', 'Garage']) { k._hass.states = h({ [LIST]: now }).states; assert.ok(moveThings(k, k._fmStorage)); assert.equal(await read(k), a, now); } }
  const bare = await home(e.d, {}); assert.deepEqual(looseThings(bare.k), []); assert.deepEqual(R.carsPutOut(bare.k), []); const p = (await pictures(W, THREE, bare.k, [])).house; assert.ok(!('cars' in p.room) && !('tracked' in p.room)); assert.ok(!names(p).length);
  const sofa = await home(e.d, { fm_trailer1: (({ second, ...x }) => x)(thingAt(f, 'utilityTrailer')) }); assert.deepEqual(looseThings(sofa.k), [], 'one place: part of the house');
});
test('a walk goes where a car that is away usually stands, and round one that is at home', async () => {
  const V = await load('walk.js'), e = await example('villa-1-storey'), [id, f] = Object.entries(e.items)[0], { k } = await home(e.d, { [id]: { ...f, z: f.z + 8, entity: A } }), blocked = () => { const { N } = V.networkFor(withoutAway(k), V.limits(k._data), k._fmStorage); let n = 0; for (let x = f.x - 1; x < f.x + 1; x += 0.1) for (let z = f.z + 5.8; z < f.z + 10.2; z += 0.1) n += N.interlock[N.iz(z) * N.W + N.ix(x)]; return n; };
  k._hass = h({ [A]: 'home' }); assert.equal(withoutAway(k), k._data, 'the same home when nothing is away'); const there = blocked(); assert.ok(there > 50, String(there)); k._hass = h({ [A]: 'unavailable' }); assert.equal(blocked(), there, 'it stands there in 3D too'); k._hass = h({ [A]: 'not_home' }); assert.ok(blocked() < there / 10, `${blocked()} of ${there}`);
});
test('a car that is away is no longer in the way: which ones are, is the same answer as in the pictures', async () => {
  const e = await example('villa-1-storey'), [id, f] = Object.entries(e.items)[0], { k } = await home(e.d, { [id]: { ...f, entity: A } }); for (const s of ['home', 'not_home', 'work', 'unavailable', undefined]) { k._hass = h({ [A]: s }); const away = !Q.carAt(k._hass, [{ at: id, place: A, drawn: true }]); assert.deepEqual(carsAway(k), away ? [id] : [], String(s)); }
  const lent = await home(e.d, { [id]: { ...f, entity: A, second: { x: f.x, z: f.z + 8, y: 0, aimDir: 0, ent: A, when: 'away' } } }); lent.k._hass = h({ [A]: 'not_home' }); assert.deepEqual(carsAway(lent.k), [], 'away is a place in the picture too');
});
test('the glow of a lamp is in the picture of the plan, as when the 3D card draws it live, and a sign is not', async () => {
  const e = await example('villa-1-storey'), { k } = await home(e.d, {}), sprite = () => { const s = new THREE.Sprite(); s.position.set(3, 1, 3); k._scen.add(s); return s; }, halo = sprite(), sign = sprite(); k._glowL = [{ halo }];
  const p = await pictures(W, THREE, k, [['halo', halo], ['sign', sign]].map(([name, s]) => ({ name, colour: [200, 200, 200], meshes: () => [s] })), ['plan', 'house']);
  assert.ok(p.plan.shown.length && p.plan.shown.every((x) => x === 'halo'), p.plan.shown.join('|')); assert.ok(p.house.shown.every((x) => !x)); assert.ok(sign.visible && halo.visible, 'back as it was');
});
test('the weather of the hour is in no saved picture, and lies where it lay afterwards', async () => {
  const e = await example('villa-1-storey'), { k } = await home(e.d, {}), box = () => new THREE.BoxGeometry(4, 1, 4);
  const there = ['vader_drivor', 'vader_yr', 'vader_sno', 'vader_regn', 'weather_wall_snow', 'ground_plot'].map((name) => { const m = new THREE.Mesh(box(), new THREE.MeshLambertMaterial()); m.name = name; k._scen.add(m); return m; }), melted = new THREE.Mesh(box()); melted.name = 'vader_drivor'; melted.visible = false; k._scen.add(melted);
  const p = await pictures(W, THREE, k, there.map((m) => ({ name: m.name, colour: [200, 200, 220], meshes: () => [m] })), ['house', 'plan', 'plot']);
  for (const set of ['house', 'plan', 'plot']) { assert.ok(p[set].shown.length > 2); assert.deepEqual([...new Set(p[set].shown)], ['ground_plot'], set); }
  assert.ok(there.every((m) => m.visible)); assert.equal(melted.visible, false);
});
