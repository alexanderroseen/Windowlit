/* The pictures of the house in Home and on the quick card, with cars that somebody has put out: each connected car is a picture of its own on top, and one that is not connected is part of the house. No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', { THREE, TYPES, drawn } = await import('./lamp-home.mjs'), load = (f) => import(W + 'fn/' + f), DATA = new URL(W, import.meta.url);
const { pictures } = await import('./picture-home.mjs'), kit = await load('kit.js'), Q = await load('quick-car.js'), R = await load('quick-render.js'), { itemState } = await load('item-state.js'), { trackedCars } = await load('movable.js');
const { demoSource } = await import(W + 'datasource/demo.js'), { buildHouseEverything, readPlan } = await load('planbuild.js');
const h = (s) => ({ states: Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined).map(([e, state]) => [e, { entity_id: e, state, attributes: {} }])) }), A = 'device_tracker.a', B = 'device_tracker.b';

/** A home with its things as meshes. */
async function home(d, items) {
  await kit.templates(items); const layer = kit.normLayer(items), data = kit.layerOn(d, layer).d, scene = new THREE.Scene(), k = { _data: data, _fmStorage: layer, _scen: scene, _meshPerName: {}, _hass: { states: {} }, _stat: (e) => k._hass.states[e], _drawNow() {}, _config: {} };
  for (const q of data.object) if (q.n in items || /^golv_/.test(q.n)) for (const part of q.d) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(part.p.map((v) => v / 100), 3)); g.setIndex([...part.i]); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial()); m.name = q.n; scene.add(m); (k._meshPerName[q.n] ||= []).push(m); }
  const cars = Object.keys(items).filter((id) => /car/i.test(items[id].type)).map((id, i) => ({ name: id, colour: [[220, 40, 40], [40, 40, 220], [40, 200, 40]][i], meshes: () => k._meshPerName[id] })); return { k, cars, d: data };
}
async function example(name) {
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
  const { default: movable } = await load('movable.js'), wait = () => new Promise((ok) => setTimeout(ok));
  for (const [second, own] of [[{ ent: LIST, when: 'is:Garage' }, true], [{ ent: LIST, when: 'is:Garage' }, false], [{ ent: A, when: 'away' }, true], [{ ent: A, when: 'home' }, true], [{ ent: A, when: 'home' }, false], [{ ent: B, when: 'home' }, true]]) {
    const { k, id, where, first } = await twoPlaces({ entity: A }, second); if (!own) for (const l of [k._fmStorage, k._data.planItems || {}]) if (l[id]) { delete l[id].ent; delete l[id].entity; }
    k._withoutMotion = () => true; const M = Object.assign(Object.create(movable), { k }), drawn = R.carsPutOut(k), C = Q.placesOf(k, (g) => new THREE.Box3().setFromObject(g), drawn).map(({ group, ...c }) => JSON.parse(JSON.stringify(c))); drawn.forEach((c) => c.back()); assert.equal(C.length, 2);
    const asked = (e, answers) => (second.ent === e || (own && e === A) ? answers : [undefined]);   // only what this car listens to
    for (const g of ['off', 'on']) for (const l of asked(LIST, ['Garage', 'Driveway', undefined])) for (const b of asked(B, ['home', 'not_home'])) for (const a of asked(A, ['home', 'not_home', 'unavailable', undefined])) {
      const now = h({ [A]: a, [B]: b, [LIST]: l, [GUEST]: g }); k._hass = now; M.update(); for (let i = 0; i < 4; i++) await wait(); const seen = k._meshPerName[id].some((m) => m.visible) ? (Math.abs(where() - first) < 1 ? id : id + '-second') : null; const c = Q.carAt(now, C); assert.equal(c && c.at, seen, JSON.stringify([second, own, a, b, l, g]));
    }
  }
});
