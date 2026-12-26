import test from 'node:test';
import assert from 'node:assert/strict';

// What may not happen when something fails in the middle: a restore that cannot be undone (G-004), a route that is written over unseen (G-005), a save in the wrong place (G-007).
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.document ??= { addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {}, getContext: () => null }) };
const W = '../custom_components/windowlit/www/windowlit/', S = await import(W + 'datasource.js'), B = await import(W + 'fn/bus-draw.js'), H = await import(W + 'fn/ha-storage.js');
const quiet = async (f) => { const { warn, error } = console; console.warn = console.error = () => {}; try { return await f(); } finally { Object.assign(console, { warn, error }); } };

// ---------- restore ----------
const store = (v, fails = () => false) => { const at = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, structuredClone(x)])), ver = {}, writes = []; let n = 0;
  return { at, writes, readOut: async (k) => structuredClone(at[k] ?? null), readVersion: async (k) => ({ value: structuredClone(at[k] ?? null), version: String(ver[k] || 0) }),
    writeTo: async (k, x, version) => { if (fails(k, ++n, writes)) throw Object.assign(new Error('Home Assistant is busy'), { code: 'unknown_error' }); if (version !== undefined && version !== String(ver[k] || 0)) throw Object.assign(new Error('changed'), { code: 'conflict' }); at[k] = structuredClone(x); ver[k] = (ver[k] || 0) + 1; writes.push(k); } }; };
const NOW = { sg_foremal: { a: { v: 2 } }, sg_lampor_pos: { b: { v: 2 } } }, THEN = { sg_foremal: { a: { v: 1 } }, sg_lampor_pos: { b: { v: 1 } } };
const point = { id: 'p', t: 1, keyName: 'sg_foremal', before: true, house: '#', parts: Object.entries(THEN).map(([keyName, before]) => ({ keyName, before })) };
const parts = (s) => ({ sg_foremal: s.at.sg_foremal, sg_lampor_pos: s.at.sg_lampor_pos });
const newest = (s) => (s.at[S.POINT_KEY]?.points || [])[0];
test('a restore of several parts can be undone, and how is saved before anything is changed', async () => {
  const s = store(NOW); await S.restorePoint(s, point); assert.deepEqual(parts(s), THEN); assert.equal(s.writes[0], S.POINT_KEY, 'first the way back');
  await S.restorePoint(s, newest(s)); assert.deepEqual(parts(s), NOW, 'and it leads back');
});
test('the second part fails: the first is put back, and "nothing has been changed" is true', () => quiet(async () => {
  let failed = false; const s = store(NOW, (k) => k === 'sg_lampor_pos' && !failed && (failed = true));
  await assert.rejects(S.restorePoint(s, point), (e) => !e.partly && /busy/.test(e.message)); assert.deepEqual(parts(s), NOW); assert.equal(newest(s), undefined, 'no point about nothing');
}));
test('the way back fails too: it says so, and the newest point undoes it', () => quiet(async () => {
  let down = false; const s = store(NOW, (k) => { if (k === 'sg_lampor_pos') down = true; return down; });
  await assert.rejects(S.restorePoint(s, point), (e) => e.undo === true && e.partly.join() === 'sg_foremal'); assert.deepEqual(parts(s), { sg_foremal: THEN.sg_foremal, sg_lampor_pos: NOW.sg_lampor_pos });
  down = false; const again = store(s.at); await S.restorePoint(again, newest(s)); assert.deepEqual(parts(again), NOW);
}));
test('without a way back nothing is changed', () => quiet(async () => {
  const s = store(NOW, (k) => k === S.POINT_KEY); await assert.rejects(S.restorePoint(s, point), (e) => !e.partly); assert.deepEqual(parts(s), NOW); assert.deepEqual(s.writes, []);
}));
test('another screen saves in the middle of a restore: its work is not lost', () => quiet(async () => {
  const s = store(NOW), write = s.writeTo; s.writeTo = async (k, ...a) => { await write(k, ...a); if (k === 'sg_foremal' && !s.other) { s.other = 1; await write('sg_lampor_pos', { b: { v: 2 }, c: { v: 9 } }); } };
  await assert.rejects(S.restorePoint(s, point), /Another screen/); assert.deepEqual(parts(s), { sg_foremal: NOW.sg_foremal, sg_lampor_pos: { b: { v: 2 }, c: { v: 9 } } });
}));

// ---------- the bus route ----------
function home(saved, { down = 0, version = true } = {}) {
  const h = { config: { state: 'RUNNING' }, calls: [], at: { value: saved, v: 1 }, down, callWS: async (m) => { h.calls.push(m);
    if (m.type === 'get_config') return { state: 'RUNNING' }; if (m.type === 'frontend/get_system_data') return { value: null }; if (m.type === 'windowlit/read' && m.key === 'sg_version') return { value: null, version: '0', exists: false };
    if (m.type === 'windowlit/read') { if (h.down-- > 0) throw { code: 3 }; return { value: h.at.value, exists: h.at.value != null, ...(version && { version: String(h.at.v) }) }; }
    if (m.type === 'windowlit/write') { if (m.version !== undefined && m.version !== String(h.at.v)) throw { code: 'conflict' }; h.at = { value: m.value, v: h.at.v + 1 }; return {}; } throw { code: 'unknown_command' }; } }; return h;
}
const OTHER = { route: [[9, 9], [8, 8]], hold: 0 };
async function draw(h) {
  const said = [], mod = { k: { _hass: h, _data: {}, _scen: { add() {}, remove() {} }, _drawNow() {}, _canvas: {} }, o: {}, text: () => { if (mod.drawing) said.push(mod.drawing.text); }, assign: (v) => { mod.assigned = v; }, show() {} };
  try { B.begin(mod); } catch (e) { if (!mod.drawing?.seen) throw e; } await mod.drawing.seen; mod.drawing.p = [[0, 0], [5, 5]]; mod.drawing.hold = 1; return { mod, said, save: () => B.click(mod, 'rit-spara') };
}
const written = (h) => h.calls.filter((m) => m.type === 'windowlit/write');
test('the route could not be read at first: nobody else’s route is written over unseen, and the drawing is kept', () => quiet(async () => {
  const h = home(OTHER, { down: 1 }), x = await draw(h); await x.save(); assert.deepEqual(written(h), []); assert.deepEqual(h.at.value, OTHER); assert.match(x.said.at(-1), /could not be read/); assert.equal(x.mod.drawing.p.length, 2, 'the draft is still there');
  await x.save(); assert.equal(written(h).length, 1); assert.notEqual(written(h)[0].version, undefined, 'with the protection'); assert.deepEqual(h.at.value.route, [[0, 0], [5, 5]]);
}));
test('no route to lose: it is saved at once; still no contact: nothing is sent', () => quiet(async () => {
  const h = home(null, { down: 1 }), x = await draw(h); await x.save(); assert.equal(written(h).length, 1); assert.notEqual(written(h)[0].version, undefined);
  const g = home(OTHER, { down: 9 }), y = await draw(g); await y.save(); assert.deepEqual(written(g), []); assert.match(y.said.at(-1), /Could not save/);
}));

// ---------- the place where it is saved ----------
const answers = (first) => { const calls = []; let n = 0; const h = { config: { state: 'RUNNING' }, connection: {}, calls, callWS: async (m) => { calls.push(m.type); if (m.type === 'get_config') return { state: 'RUNNING' }; if (m.key === 'sg_version' && n++ < first.length) throw first[n - 1]; if (/^frontend/.test(m.type)) return {}; return { value: null, version: '1', exists: true }; } }; return h; };
test('a server that is busy does not move what is saved to another place', async () => {
  const h = answers([{ code: 'unknown_error' }]); await assert.rejects(H.write(h, 'sg_x', 1), (e) => e.code === 'unknown_error'); await H.write(h, 'sg_x', 2); assert.ok(!h.calls.some((t) => /^frontend/.test(t)), h.calls.join()); assert.equal(h.calls.at(-1), 'windowlit/write');
});
test('without Windowlit in Home Assistant, and in a demo, the other place is used as before', async () => {
  const none = answers([{ code: 'unknown_command' }, { code: 'unknown_command' }, { code: 'unknown_command' }, { code: 'unknown_command' }]); await H.write(none, 'sg_x', 1); assert.equal(none.calls.at(-1), 'frontend/set_system_data');
  const demo = answers([new Error('no such thing')]); delete demo.config; await H.write(demo, 'sg_x', 1); assert.equal(demo.calls.at(-1), 'frontend/set_system_data');
  for (const kind of ['demo', 'mqtt']) { const own = answers([new Error('needs Home Assistant')]); own[kind] = true; await H.write(own, 'sg_x', 1); assert.equal(own.calls.at(-1), 'frontend/set_system_data', kind + ' with settings of its own'); }
  const early = answers([{ code: 3 }]); delete early.config; await assert.rejects(H.write(early, 'sg_x', 1)); await H.write(early, 'sg_x', 1); assert.equal(early.calls.at(-1), 'windowlit/write', 'a page that has just been opened and lost contact');
});
