// Who gets the first view of a new home (plot-fit.js), when it comes, and that everybody else keeps the view they had, number for number.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const store = {}; globalThis.self = globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (n) => store[n] ?? null, setItem(n, v) { store[n] = String(v); }, removeItem(n) { delete store[n]; } } });
const W = '../custom_components/windowlit/www/windowlit/', on = async (n) => import(W + 'fn/' + n), { planForm, planToStorage } = await on('planbuild-format.js'), { buildHouse, normPlan, readPlan } = await on('planbuild.js'), { startView } = await on('house-frame.js');
const { ROOMS_FIRST, isNew, markNew, refit, roomsFirst, startFor } = await on('plot-fit.js'), { views } = await on('quick-render.js'), { default: designer } = await on('drawer.js'), text = (f) => fs.readFileSync(new URL(W + f, import.meta.url), 'utf8');
const raw = (n) => JSON.parse(fs.readFileSync(new URL(`${W}demo_homes/${n}.json`, import.meta.url), 'utf8')), MARK = { _firstView: 'rooms' }, far = (p, q) => Math.hypot(...p.map((v, i) => v - q[i]));
/** A card as the real one goes: the house is read, roomsFirst() is asked, the house is built, and it gets its size when it is ready. */
function card(n, { plan = MARK, own, lit = true, ...more } = {}) {
  const h = raw(n), k = { _config: {}, _startId: 1, _t0: performance.now(), _plan: plan, _displayMode: 0, _e: 0, steps: [], _isLgh: () => k._data.type === 'apartment', _data: { ...buildHouse(planForm(h)), ...(own && { own }) }, _hass: { devices: {}, entities: {}, states: {} }, _frame_el: { clientWidth: 1024, clientHeight: 700 }, ...more };
  if (lit) for (const [e, , , , area, state] of h.devices || []) { k._hass.entities[e] = { area_id: area }; k._hass.states[e] = { state }; }
  const at = []; k._put = (p) => { at.splice(0, 3, ...p); }; const position = { get x() { return at[0]; }, get y() { return at[1]; }, get z() { return at[2]; }, getComponent: (i) => at[i] }; k.at = at;
  k._restoreView = () => { k._startAt = startFor(k, !k._displayMode).pos; k._put(k._startAt); k.steps.push('view'); };
  k._assignDisplayMode = (m) => { const still = far(k.at, startFor(k, !k._displayMode).pos) < 0.05; k._displayMode = k._e = m; if (still) k._restoreView(true); k.steps.push('mode ' + m); };
  k.build = () => { k._scen = { children: [] }; k._cam = { position, aspect: 1.6, fov: 30 }; k._restoreView(true); }; k.size = (w = 1024, h2 = 700) => { Object.assign(k._frame_el, { clientWidth: w, clientHeight: h2 }); k._cam.aspect = w / h2; k._cam.fov = w / h2 < 1.1 ? 40 : 30; refit(k); };
  if (k._isLgh()) k._displayMode = k._e = 1; return k;
}
const fresh = () => { for (const n of Object.keys(store)) delete store[n]; };

test('a new home opens with the roof off and the rooms in the picture, also when the file comes after the house', async () => {
  const early = card('show-home'); await roomsFirst(early); assert.equal(early._displayMode, 1); early.build(); early.size(); const v = early._firstView.view(); assert.ok(far(early.at, v.pos) < 1e-9); assert.ok(far(v.pos, startView(early._data, true).pos) > 5);
  const late = card('show-home'), came = roomsFirst(late); late.build(); assert.ok(far(late.at, startView(late._data, true).pos) < 1e-9, 'nobody waits for it'); late.size(); await came; assert.equal(late._displayMode, 1); late.size(); assert.ok(far(late.at, v.pos) < 1e-9);
});
test('nobody who has looked round, pressed a button or waited long is moved', async () => {
  for (const f of [(k) => k._put([1, 2, 3]), (k) => { k._displayModeNr = 1; }, (k) => { k._readyMs = 10; k._t0 -= 9000; }]) { const k = card('show-home'), came = roomsFirst(k); k.build(); f(k); const at = [...k.at]; await came; assert.equal(k._displayMode, 0); assert.deepEqual(k.at, at); }
});
test('everybody else keeps the view they had, number for number, and does not fetch the file', async () => {
  const mine = { startView: { pos: [30, 20, 10], goal: [5, 1, 0] } }, all = [['an old home', { plan: { kept: null } }], ['a home that is a file', { plan: null }], ['a view in the house file', { own: mine }], ['chosen: outside', { _config: { start: 'utomhus' } }], ['chosen: inside', { _config: { start: 'inomhus' }, _displayMode: 1 }], ['the house in the quick card', { _firstView: false }]];
  for (const n of ['show-home', 'villa-1-storey', 'flat-2-rooms', 'flat-two-levels', 'studio-stairs']) for (const [what, o] of all) {
    const k = card(n, o), d = k._data, mode = k._displayMode; assert.equal(await roomsFirst(k), null, what); k.build(); for (const [w, h] of [[1024, 700], [1600, 800], [390, 620]]) { k.size(w, h); assert.equal(k._displayMode, mode); assert.ok(!k._firstView, what); assert.deepEqual(startFor(k, false), startView(d, false), `${n}, ${what}`); if (w > 600) assert.deepEqual(startFor(k, true), startView(d, true), `${n}, ${what}`); }
    if (o.own) { assert.deepEqual(startFor(k, true), mine.startView); assert.deepEqual(k.at, mine.startView.pos); }
  }
});
test('turned off in one place: a new home opens as before', async () => { assert.equal(ROOMS_FIRST, true); const k = card('show-home'); assert.equal(await roomsFirst(k, false), null); k.build(); k.size(); assert.equal(k._displayMode, 0); assert.deepEqual(startFor(k, true), startView(k._data, true)); assert.deepEqual(startFor(k, false), startView(k._data, false)); const p = { wallList: [] }; markNew(p, true, false); assert.deepEqual(p, { wallList: [] }); });
test('no lamps: as before, and as soon as one is known the rooms are shown', async () => {
  const k = card('show-home', { lit: false }); await roomsFirst(k); k.build(); k.size(); assert.equal(k._displayMode, 0); assert.deepEqual(startFor(k, false), startView(k._data, false));
  k._hass.entities['light.a'] = { area_id: 'kitchen' }; k._hass.states['light.a'] = { state: 'off' }; k.size(); assert.equal(k._displayMode, 1); assert.ok(far(k.at, k._firstView.view().pos) < 1e-9);
});
test('Outside leads to the house from outside, Inside and Reset view back to the same rooms, and a house that is built again stays as it was', async () => {
  const k = card('show-home'); await roomsFirst(k); k.build(); k.size(); const rooms = [...k.at]; k._assignDisplayMode(0); assert.deepEqual(k.at, startView(k._data, true).pos); k._assignDisplayMode(1); assert.deepEqual(k.at, rooms);
  for (const e of Object.keys(k._hass.states)) k._hass.states[e].state = 'off'; k._put([0, 9, 9]); k._restoreView(); assert.deepEqual(k.at, rooms, 'whatever is lit');
  k._assignDisplayMode(0); k._startId++; await roomsFirst(k); k.build(); k.size(); assert.equal(k._displayMode, 0, 'somebody chose to see it from outside'); k._firstView.back(); assert.equal(k._displayMode, 1); assert.deepEqual(k.at, rooms);
});
test('an example home: new on a screen that has never shown the card, and it is remembered', () => {
  const k = card('show-home', { plan: null }); k._data.exampleHouse = true; fresh(); assert.equal(isNew(k), true); store.sg_vaknat = '2026-12-30'; assert.equal(isNew(k), true, 'the next day too');
  fresh(); store.sg_skelett = '[]'; assert.equal(isNew(k), false); delete store.sg_skelett; assert.equal(isNew(k), false); fresh(); const own = card('show-home', { plan: { kept: null } }); assert.equal(isNew(own), false, 'a new screen in an old home is as the others in it'); assert.deepEqual(store, {});
});
test('the mark is set the first time a home is drawn, is saved and read again, and is no part of the drawing', async () => {
  const saved = normPlan(null); markNew(saved, true); assert.equal(saved._firstView, 'rooms'); const v = Object.assign(saved, planForm(raw('villa-1-storey'))), back = await readPlan(JSON.parse(JSON.stringify(planToStorage(normPlan(v)))));
  assert.equal(back._firstView, 'rooms'); assert.deepEqual(back.kept, planForm(raw('villa-1-storey')).kept, 'nobody is told of a field they do not know'); assert.ok(!('_firstView' in designer.drawingPart(back)), 'neither Undo nor a file has it');
  const again = Object.assign(back, designer.drawingPart(planForm(raw('show-home')))); markNew(again, false); assert.equal(normPlan(again)._firstView, 'rooms', 'it stays when the drawing is changed');
  const old = planForm(raw('show-home')), text = JSON.stringify(planToStorage(normPlan(old))); markNew(old, false); markNew(old, true); assert.equal(JSON.stringify(planToStorage(normPlan(old))), text, 'an old home is saved as it was, letter for letter');
});
test('the saved pictures of the quick card and the screensaver are taken as before', () => {
  const { _data: d } = card('show-home'); assert.deepEqual(views(d).plot, startView(d)); assert.ok(!/plot-fit|first-view/.test(text('fn/quick-render.js') + text('fn/idle-board.js') + text('fn/idle-card.js')));
  assert.match(text('fn/idle.js'), /this\.inspect && k\._firstView\?\.on/); assert.match(text('fn/idle-card.js'), /const k = this\.k, ctx = \{ k, unsaved: IDLE\.unsaved \}/, 'no inspect: the house is seen from outside under the screensaver');
});
test('the card asks for it once the house is read, waits for nothing, and never for the screensaver card', () => {
  const c = text('windowlit-card.js'); assert.match(c, /if \(!idleMode\(this\._config\)\) roomsFirst\(this\);/); assert.ok(!/await roomsFirst/.test(c)); assert.ok(!/from "\.\/(fn\/)?first-view\.js"/.test(c + text('fn/plot-fit.js')), 'nothing more to fetch before the first picture');
  assert.match(text('fn/drawer.js'), /markNew\(v, example\); Object\.assign\(v, part, \{ use: want \}\);/); assert.match(text('fn/live-picture.js'), /k\._firstView = false;/);
});

test('the card does not choose a start view by itself: then no home would ever count as new', () => {
  const set = text('windowlit-card.js').match(/this\._config = Object\.assign\(\{([^}]*)\}, mirrorParts/); assert.ok(set, 'the usual settings of the card'); assert.ok(!/\bstart:/.test(set[1]));
});
