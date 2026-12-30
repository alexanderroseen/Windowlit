/* A drawing that begins with the house on the map, in the drawing tool: the box (map-start.js), what is put in the drawing (drawer-file.js), Undo, saving, and one measure for all of the outline (drawer-known.js). Nothing is fetched: the outlines are drawn here. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Tool } from './drawing-promises.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/', { start, SENT, mapPicture, nameOf, WHY } = await import(F + 'map-start.js'), { perDegree, buildingsNear, keptOutline } = await import(F + 'map-outline.js'), { filMethods } = await import(F + 'drawer-file.js'), K = await import(F + 'drawer-known.js'), { planForm, planToStorage } = await import(F + 'planbuild-format.js'), { normPlan, buildHouseEverything } = await import(F + 'planbuild.js'), { drawnLength } = await import(F + 'measure-check.js');

const at = { lat: -36.85, lon: 174.76 }, m = perDegree(at.lat), on = (P) => [...P, P[0]].map(([x, y]) => [Number((at.lat - y / m.n).toFixed(7)), Number((at.lon + x / m.e).toFixed(7))]), rect = (x, y, w, d) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
const MAP = { v: 1, house: '#', fetched: '2026-12-30', own: { id: 5, type: 'house', p: on(rect(-6, -4, 12, 8)) }, buildings: [{ id: 6, type: 'house', p: on(rect(-6, 20, 10, 8)) }, { id: 7, type: 'garage', p: on(rect(10, 0, 4, 6)) }], roads: [], woods: [] };

/** The box without a page: every part that the box asks for is one object, and is the same one each time. */
function box() {
  const part = () => { const on = {}; return { on, dataset: {}, style: {}, value: '', textContent: '', innerHTML: '', hidden: false, disabled: false, open: false, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, removeAttribute() {}, addEventListener(k, f) { (on[k] ||= []).push(f); }, removeEventListener() {}, focus() {}, closest: () => null, matches: () => false, fire(k, e = {}) { for (const f of on[k] || []) f({ target: this, preventDefault() {}, stopPropagation() {}, ...e }); } }; };
  const parts = new Map(), d = Object.assign(part(), { isConnected: true, dispatchEvent(e) { this.fire(e.type); }, querySelector: (s) => { if (!parts.has(s)) parts.set(s, part()); return parts.get(s); }, querySelectorAll: () => [], showModal() { this.open = true; }, close() { this.open = false; }, remove() { this.isConnected = false; }, animate: () => ({ finished: Promise.resolve(), addEventListener() {} }) });
  return { d, get: d.querySelector, press: (n) => { const b = d.querySelector(`[data-pp="${n}"]`); b.dataset.pp = n; b.closest = (s) => (s.startsWith('button') ? b : null); d.fire('click', { target: b }); }, set: (n, v) => { const f = d.querySelector(`[data-pk="${n}"]`); f.dataset.pk = n; f.value = v; d.fire('change', { target: f }); } };
}
const wait = async (f) => { for (let i = 0; i < 100 && !f(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(f(), String(f)); };
function page() { const B = box(), had = globalThis.document; globalThis.document = { createElement: () => B.d, activeElement: null, addEventListener() {}, removeEventListener() {} }; return { B, end: () => { if (had === undefined) delete globalThis.document; else globalThis.document = had; } }; }
const root = { getRootNode: () => ({ activeElement: null }), appendChild() {} };
function opened(o = {}) { const P = page(), calls = []; return { ...P, calls, answer: start({ root, at, osm: MAP, fetch: async () => { calls.push(1); return MAP; }, ...o }), status: () => P.B.get('.pps').textContent, use: P.B.get('[data-pp="use"]'), get: P.B.get('[data-pp="fetch"]') }; }

test('it says what is sent and where, and nothing is fetched before yes', async () => {
  const X = opened({ osm: null }); assert.match(X.B.d.innerHTML, /This is sent/); assert.match(X.B.d.innerHTML, /overpass-api\.de/); assert.match(X.B.d.innerHTML, /© OpenStreetMap contributors/); assert.equal(SENT.length, 3); assert.match(X.status(), /Nothing is fetched until you say yes/); assert.equal(X.B.get('.ppsand').hidden, false); assert.equal(X.use.hidden, true); assert.equal(X.get.textContent, 'Yes, fetch from the map');
  await new Promise((r) => setTimeout(r, 30)); assert.equal(X.calls.length, 0); X.B.press('fetch'); await wait(() => !X.use.hidden); assert.equal(X.calls.length, 1); assert.match(X.status(), /12 × 8 m on the outside\. The walls are where the map has them\..*Every size is a guess/); X.B.press('no'); assert.equal(await X.answer, null); X.end();
});
test('what is there already is used without sending anything, and fetching again asks again', async () => {
  const X = opened(); assert.equal(X.use.hidden, false); assert.equal(X.B.get('.ppsand').hidden, true); assert.match(X.B.get('.ppnar').textContent, /2026-12-30/); X.B.press('fetch'); assert.equal(X.calls.length, 0, 'the first press shows what is sent'); assert.equal(X.B.get('.ppsand').hidden, false); X.B.set('side', ''); assert.equal(X.B.get('.ppsand').hidden, true); X.B.press('fetch'); X.B.press('fetch'); await wait(() => X.calls.length === 1); X.B.press('use'); const r = await X.answer; assert.equal(r.plan.wallList.length, 4); assert.equal(r.replace, false); X.end();
});
test('a map that cannot be read says so, and leaves the way open', async () => {
  for (const [code, text] of [['too_early', /Wait a few minutes/], ['unauthorized', /administrator/], ['fetch_failed', /Could not read the map/]]) { const X = opened({ osm: null, fetch: async () => { throw { code }; } }); X.B.press('fetch'); await wait(() => text.test(X.status())); assert.equal(X.use.hidden, true); assert.equal(X.get.disabled, false); X.B.press('no'); assert.equal(await X.answer, null); X.end(); }
});
test('a flat, another house and a home without a place cannot begin this way, and nothing can be fetched', () => { for (const o of [{ apartment: true }, { other: true }, { at: { lat: NaN, lon: NaN } }]) { const X = opened({ osm: null, ...o }); assert.equal(X.get.hidden, true); assert.equal(X.use.hidden, true); assert.match(X.status(), /Start another way|no place in Home Assistant/); X.B.press('fetch'); assert.equal(X.calls.length, 0); X.B.press('no'); X.end(); } });
test('when it is not certain which building it is, somebody chooses it', async () => {
  const X = opened({ osm: { ...MAP, own: undefined } }); assert.equal(X.use.hidden, true); assert.match(X.status(), /Choose the right one/); assert.match(X.B.get('[data-pk="key"]').innerHTML, /Choose a building.*to the south/); X.B.d.fire('click', { target: { closest: (s) => (s.startsWith('polygon') ? { dataset: { key: '0' } } : null) } }); assert.equal(X.use.hidden, false); assert.match(X.status(), /10 × 8 m/); X.B.press('use'); assert.ok((await X.answer).plan.origin[1] > 15); X.end();
  const none = opened({ osm: { ...MAP, own: undefined, buildings: [] } }); assert.match(none.status(), /no building within 80 m/); assert.equal(none.use.hidden, true); none.B.press('no'); none.end();
  const L = buildingsNear(MAP, at).list; assert.match(nameOf(L[0]), /where your home is/); assert.equal((mapPicture(L, 'own').match(/<polygon/g) || []).length, 3); assert.doesNotMatch(mapPicture(L, 'own'), /NaN|undefined/);
});
test('one home of several, a garage and a measured side', async () => {
  const osm = { ...MAP, own: { ...MAP.own, type: 'terrace', p: on(rect(-6, -4, 24, 8)) } }, X = opened({ osm }); assert.match(X.status(), /several homes/); assert.equal(X.B.get('.ppflera').open, true); X.B.set('homes', '4'); X.B.set('mine', '2'); assert.match(X.status(), /6 × 8 m/); X.B.set('mine', '9'); assert.equal(X.B.get('[data-pk="mine"]').value, '4'); X.B.press('use'); const r = await X.answer; assert.equal(r.plan.wallList.filter((w) => w.side === 'neighbour').length, 1); X.end();
  const G = opened({ osm: { ...MAP, own: { ...MAP.own, p: on([[-6, -4], [9, -4], [9, 2], [4, 2], [4, 7], [-6, 7]]) } } }); assert.match(G.B.get('[data-pk="wing"]').innerHTML, /The part of 6 × 5 m is my garage/); G.B.set('wing', '0'); G.B.set('m', '14,2'); assert.match(G.status(), /edge of the roof.*40 cm/); G.B.press('use'); const g = await G.answer; assert.deepEqual(g.plan.room.map((q) => q.nameLabel), ['', 'Garage']); G.end();
  const bad = opened(); bad.B.set('m', '4'); assert.match(bad.status(), /too far from the map: 12 m/); assert.equal(bad.use.hidden, true); bad.B.set('m', 'abc'); assert.match(bad.status(), /between 1 and 120/); bad.B.set('m', ''); assert.equal(bad.use.hidden, false); bad.B.press('no'); bad.end();
});

/** The drawing tool with an answer from the box, as fromMap uses it. */
async function drawn(T, how) {
  const { rt } = T, P = page(), k = rt.k, asked = []; k._hassLive = { ...k._hass, config: { ...(k._hass?.config || {}), latitude: at.lat, longitude: at.lon }, callWS: async (x) => { asked.push(x.type); return { fetched: '2026-12-30' }; } }; k._readOut = async () => structuredClone(MAP); rt.dlg.getRootNode ||= root.getRootNode; rt.dlg.appendChild ||= root.appendChild; const had = [rt.adapt, rt.chooseTools]; rt.adapt ||= () => {}; rt.chooseTools ||= () => {};
  const p = filMethods.fromMap.call(rt); await wait(() => P.B.d.open); const button = P.B.get('[data-pp="use"]'), text = P.B.d.innerHTML; how(P.B); await p; P.end(); [rt.adapt, rt.chooseTools] = had; T.stop(); return { button, text, asked };
}
test('something drawn is replaced only by the button that says so, and Undo takes it back with its place', async () => {
  const T = new Tool('flat-2-rooms'), { rt } = T; rt.plan.building = { type: 'villa', tr: 0 }; const was = T.text(), no = await drawn(T, (B) => B.press('no')); assert.match(no.text, /Replace the drawing/); assert.equal(T.text(), was); assert.deepEqual(no.asked, [], 'nothing was sent');
  const steps = rt.hist.length; await drawn(T, (B) => B.press('use')); assert.equal(rt.hist.length, steps + 1); assert.equal(rt.plan.wallList.length, 4); assert.ok(rt.plan.origin); assert.ok(keptOutline(rt.plan)); const now = T.text(), origin = [...rt.plan.origin];
  rt.undo(); assert.equal(T.text(), was); assert.equal(rt.plan.origin, undefined); rt.doAbout(); assert.equal(T.text(), now); assert.deepEqual(rt.plan.origin, origin); T.stop();
  const saved = planForm(JSON.parse(JSON.stringify(planToStorage(normPlan({ ...rt.drawingPart(rt.plan) }))))); assert.deepEqual(saved.origin, origin, 'the place is saved'); assert.ok(keptOutline(saved)); assert.deepEqual(rt.emptied().origin, origin);
});
test('a measure inside offers to correct the whole outline, and one press does it', async () => {
  const T = new Tool('flat-2-rooms'), { rt } = T; rt.plan.building = { type: 'villa', tr: 0 }; await drawn(T, (B) => B.press('use')); const r = rt.plan.room[0]; rt.plan.room = [{ ...r, measured: [{ what: 'width', m: 10.4 }] }];
  K.answersHtml(rt, rt.plan.room[0], 'width'); await wait(() => /Correct the whole outline/.test(K.answersHtml(rt, rt.plan.room[0], 'width'))); const html = K.answersHtml(rt, rt.plan.room[0], 'width'); assert.match(html, /show the roof\. Every outside wall is moved in 50 cm/);
  const steps = rt.hist.length, b = { dataset: { mcb: 'outline', what: 'width' } }; assert.equal(K.click(rt, b, rt.plan.room[0]), true); assert.equal(rt.hist.length, steps + 1); assert.equal(drawnLength(rt.plan.room[0], rt.plan.wallList, 'width'), 10.4); assert.equal(drawnLength(rt.plan.room[0], rt.plan.wallList, 'depth'), 6.4); rt.undo(); assert.equal(drawnLength(rt.plan.room[0], rt.plan.wallList, 'width'), 11.4); T.stop();
});
test('the building that somebody chose is not a neighbour as well, and the others stand where the map has them', async () => {
  const osm = { ...MAP, own: undefined, buildings: [...MAP.buildings, MAP.own] }, X = opened({ osm }); X.B.set('key', '0'); X.B.press('use'); const plan = normPlan((await X.answer).plan); X.end(); const d = await buildHouseEverything(plan, { ...at, neighbourhood: osm }); assert.deepEqual(d.surroundings.neighbours.map((n) => n.id).sort(), ['5', '7']);
  const box = d.room[0].box, mid = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]; assert.ok(Math.hypot(mid[0] + 1, mid[1] - 24) < 0.05, 'the house is where the map has it: ' + mid); const n = d.surroundings.neighbours.find((x) => x.id === '5').parts[0]; assert.ok(Math.hypot(n[0], n[1]) < 0.1);
});
test('every reason has a text', () => { for (const w of ['unfetched', 'none', 'outside', 'other', 'several', 'shape', 'small', 'large', 'thin', 'split', 'hole', 'range', 'far']) assert.ok(WHY[w], w); });
test('two quick taps open one box', async () => { assert.equal(await start({ root: { ...root, querySelector: (s) => (s === '#pk-h' ? {} : null) }, at, osm: MAP, fetch: async () => MAP }), null); });
