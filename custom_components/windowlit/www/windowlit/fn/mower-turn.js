// How a mower that tells its place in metres from the charging station, on a map of its own, is turned against the house. Its map points any way,
// so the turn is learnt: the one where the track of the last hours lies on the lawn. Only for homes with a lawn map; nothing is guessed without one.
import { inRing } from "./room-at.js";
import { fromRing, mowerLocal, savedLawn } from "./mower.js";
import { mowerMap } from "./device-maps.js";

const CELL_M = 0.5, NEAR_M = 3, FAR_M = 5, FEWEST = 60, MOST = 240, CAP_M = 3, GOOD_M = 0.25, RIVAL_M = 0.1, RIVAL_DEG = 6, HOURS = 3, RAD = Math.PI / 180;

/** Metres on the mower's map (x, y) to the house, with the station at { x, z } and the map turned a degrees. */
export const toHouse = (x, y, a, at) => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD); return [at.x + x * c + y * s, at.z + x * s - y * c]; };

// one point per half metre, evenly picked, without those beside the station: they lie on the lawn whichever way the map is turned
function thinned(points) {
  const cells = new Map();
  for (const [x, y] of points) if (Math.hypot(x, y) > NEAR_M) cells.set(Math.round(x / CELL_M) + "," + Math.round(y / CELL_M), [x, y]);
  const all = [...cells.values()], step = Math.max(1, all.length / MOST), out = []; for (let i = 0; i < all.length; i += step) out.push(all[Math.floor(i)]);
  return out;
}

/** The turn in degrees, or null when the track is too short, does not fit or fits more than one way. */
export async function turnOf(points, map, station, rest = () => new Promise((ok) => setTimeout(ok))) {
  const P = thinned(points), zones = map?.zones || [], bans = [...(map?.hole || []), ...(map?.obstacle || []).map((o) => o.outline)].filter((r) => Array.isArray(r) && r.length > 2);
  if (!zones.length || !station || P.length < FEWEST || Math.max(...P.map((p) => Math.hypot(...p))) < FAR_M) return null;
  const off = (x, z) => {
    if (!zones.some((r) => inRing(r, x, z))) return Math.min(CAP_M, ...zones.map((r) => fromRing(r, x, z)));
    const b = bans.find((r) => inRing(r, x, z)); return b ? Math.min(CAP_M, fromRing(b, x, z)) : 0;
  };
  const cost = (a, how, list) => list.reduce((s, [x, y]) => s + how(...toHouse(x, y, a, station)), 0) / list.length;
  // all the way round with a third of the points and the answers of each quarter of a metre kept, then exactly beside the best one
  const known = new Map(), rough = (x, z) => { const i = Math.round(x * 4), j = Math.round(z * 4), key = i * 100003 + j; let v = known.get(key); if (v === undefined) known.set(key, (v = off(i / 4, j / 4))); return v; };
  const few = P.filter((_, i) => i % 3 === 0 || P.length < 3 * FEWEST), tried = []; for (let a = 0; a < 360; a += 3) { tried.push([a, cost(a, rough, few)]); if (a % 6 === 0) await rest(); }
  const best = tried.reduce((m, t) => (t[1] < m[1] ? t : m)), apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  if (tried.some(([a, c]) => c <= best[1] + RIVAL_M && apart(a, best[0]) > RIVAL_DEG)) return null;
  const fine = []; for (let q = -RIVAL_DEG; q <= RIVAL_DEG; q++) { fine.push([q, cost(best[0] + q, off, P)]); await rest(); }
  const low = Math.min(...fine.map((f) => f[1])); if (low > GOOD_M) return null;
  const same = fine.filter((f) => f[1] <= low + 0.005);   // a lawn with room to spare fits a few degrees either way: the middle of them
  return (best[0] + same.reduce((s, f) => s + f[0], 0) / same.length + 360) % 360;
}

/** Reads the track of the last hours and gives the turn, or null. */
export async function learnTurn(hass, id, station, now = Date.now()) {
  const l = mowerLocal(hass, id), map = l && (mowerMap(hass, id) || (await savedLawn(hass).catch(() => null))); if (!map || !station) return null;
  const r = await hass.callWS({ type: "history/history_during_period", start_time: new Date(now - HOURS * 36e5).toISOString(), end_time: new Date(now).toISOString(), entity_ids: [l.entity], minimal_response: false, no_attributes: false, significant_changes_only: false });
  const track = (r?.[l.entity] || []).map((s) => [Number(s.a?.local_x ?? NaN), Number(s.a?.local_y ?? NaN)]).filter((p) => p.every(Number.isFinite));
  return turnOf(track, map, station);
}
