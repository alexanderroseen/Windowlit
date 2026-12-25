import test from 'node:test';
import assert from 'node:assert/strict';

// A mower that tells metres from its station on a map of its own: the turn of that map is learnt from where it has driven.
globalThis.self = globalThis; globalThis.location ??= new URL('http://localhost/');
const kept = new Map(); Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) } });
const base = '../custom_components/windowlit/www/windowlit/fn/', M = await import(base + 'mower.js'), T = await import(base + 'mower-turn.js');
const id = 'lawn_mower.robo', tracker = 'device_tracker.robo_position', at = { x: 1, z: 1 }, apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180), quick = async () => {};
const LAT = 59, LON = 18, L = [[0, 0], [20, 0], [20, 8], [9, 8], [9, 18], [0, 18]], bed = [[12, 2], [16, 2], [16, 5], [12, 5]], map = { zones: [L], obstacle: [{ id: 'bed', outline: bed }] };
// what the mower says when it stands at (x, z) in the house and its map is turned a degrees
const says = (x, z, a) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), dx = x - at.x, dz = z - at.z; return [dx * c + dz * s, dx * s - dz * c]; };
const track = (a, { rows = 18, wide = 20 } = {}) => { const out = []; for (let z = 0.3; z < rows; z += 0.6) for (let x = 0.3; x < wide; x += 0.6) if ((z < 8 || x < 9) && !(x > 12 && x < 16 && z > 2 && z < 5)) out.push(says(x, z, a)); return out; };
const near = (p, x, z) => assert.ok(Math.hypot(p.x - x, p.z - z) < 0.6, JSON.stringify(p));

test('a place there and back is the same', () => { for (const a of [0, 37, 200]) { const [x, z] = T.toHouse(...says(7, 5, a), a, at); assert.ok(Math.hypot(x - 7, z - 5) < 1e-9); } });

test('the turn is found from the track, whichever way the map points', async () => {
  for (const a of [0, 47.5, 133, 251, 359]) { const got = await T.turnOf(track(a), map, at, quick); assert.ok(got != null && apart(got, a) < 2, `${a} became ${got}`); }
});

test('a short track, a lawn that fits several ways and a track that fits nowhere give nothing', async () => {
  assert.equal(await T.turnOf(track(30, { rows: 2.5, wide: 3 }), map, at, quick), null);
  const round = { zones: [Array.from({ length: 40 }, (_, i) => [1 + 9 * Math.cos(i * Math.PI / 20), 1 + 9 * Math.sin(i * Math.PI / 20)])] }, all = []; for (let x = -8; x < 9; x += 0.6) for (let z = -8; z < 9; z += 0.6) if (Math.hypot(x, z) < 8) all.push([x, z]);
  assert.equal(await T.turnOf(all, round, at, quick), null);
  assert.equal(await T.turnOf(track(30).map(([x, y]) => [x * 3, y * 3]), map, at, quick), null);
  assert.equal(await T.turnOf(track(30), { zones: [] }, at, quick), null);
});

test('the mower is shown by its metres once the turn is learnt, the history is asked once, and other homes ask nothing', async () => {
  const A = 133, [x, y] = says(6, 12, A), asked = [], now = Date.now();
  const hass = (state, attributes = { local_x: x, local_y: y, mowing_progress: 42 }) => ({ config: { latitude: LAT, longitude: LON }, entities: { [id]: { device_id: 'd' }, [tracker]: { device_id: 'd' } },
    states: { [id]: { state, attributes: { mowing_zones: [L] } }, [tracker]: { state: 'home', attributes: { latitude: LAT + 1e-4, longitude: LON + 1e-4, ...attributes }, last_updated: new Date(now).toISOString() } },
    callWS: async (m) => { asked.push(m); return { [tracker]: track(A).map(([a, b]) => ({ s: 'home', a: { local_x: a, local_y: b } })) }; } });
  const d = { room: [], plotBoundary: [[-5, -5], [25, -5], [25, 25], [-5, 25]] }, h = hass('mowing');
  assert.equal(M.keepTurn(hass('docked'), id, at, undefined, now), null); assert.equal(asked.length, 0, 'a docked mower has no track to ask for');
  assert.equal(M.keepTurn(hass('mowing', {}), id, at, undefined, now), null); assert.equal(asked.length, 0, 'a mower that tells no metres');
  await new Promise((ok) => { assert.equal(M.keepTurn(h, id, at, ok, now), null); });
  const turn = M.keepTurn(h, id, at, undefined, now); assert.equal(asked.length, 1); assert.deepEqual(asked[0].entity_ids, [tracker]);
  const p = M.mowerPlace(h, id, d, { turn, now }); near(p, 6, 12); assert.equal(p.exact, true); assert.equal(M.mownShare(h, id), 42);
  const near2 = M.idleMower(h, { vila_mower: true }, d, { turn, now }); near(near2.position, 6, 12);
  const saved = JSON.parse(kept.get('sg_mower_turn')); assert.deepEqual(Object.keys(saved[id]).sort(), ['a', 't'], 'only the turn is kept, no places');
  assert.equal(M.mowerPlace(hass('mowing', { local_x: 90, local_y: 0 }), id, d, { turn, now }).why, 'outside');
  assert.equal(M.mowerPlace(h, id, d, { turn, now: now + 3600e3 }).why, 'old');
  M.keepTurn(h, id, at, undefined, now + 2 * 864e5); await new Promise((ok) => setTimeout(ok, 50)); assert.equal(asked.length, 2, 'learnt anew after a day');
});
