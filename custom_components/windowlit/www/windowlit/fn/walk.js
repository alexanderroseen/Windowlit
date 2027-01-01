import { drawFloor, inReach, roomsLit } from "./walk-map.js";
import { shutDoors } from "./outer-doors.js";
import { hushText, secret } from "./private-find.js";
import { icon } from "./icons.js";















import { THREE, esc, number, styleEl } from "../overview.js";
import { Inside, occupied } from "./indoor-camera.js";
import { t as tr, say, byName } from "./lang.js";
import { tempHome, tempUnit, tempWords } from "./home-units.js";
import { cardWeather } from "./weather-state.js";
import { inRing, ceilingY, OF_ROOF, roomAt } from "./room-at.js";
import { roomUses } from "./room-use.js";
import { carsAway, withoutAway } from "./movable.js";
import { groundStorey, storeyFigure } from "./storey-name.js";

const CELL = 0.1, ROW = 0.18, ROW_TIGHT = 0.1, ROW_M = 0.1, KNEE_LOW = 0.3, KNEE_HIGH = 1.2, STEP = 0.5, GROUND = -0.45, SILL = 7;
const NOT = /^(lampa_|kronan_|takarm_|armatur_|sno|trad_\d+_krona|tak_|altantak|veranda_tak|glas|ytterdorr|altandorr_|vagg_bastudorr_(glas|handtag)|dorr_ute_|garageport|bilg?_|mobel_vaxt_\w+_(blad|stam)(_\d+)?$)/;
// a curtain is pushed aside: it may hang in an opening without closing it
const CLOTH = /gardin|draperi|curtain|drape/i;
// what the feet stand on whatever its thickness: ground, drawn surfaces, decks, steps and the plinth under a doorway
const TREAD = /^(ground_plot$|mark_|dack_[^_]+$|trappa_|sockel_)|_steg(_\w+)?$/, TREAD_TOP = 1.6;
const STAIRS = new Set(["stairs", "stairPost", "returnStairs"]);
const WATER = /^mark_(pool|water)_/, TRUNK = 0.15;
const EYES = { adult: [1.6, "Adult (1.6 m)"], barn: [1.1, "Child (1.1 m)"] };
const VISION = { narrowly: [55, "Narrow"], normal: [70, "Normal"], widely: [85, "Wide"] };
const SPEED = 1.3, QUICK = 3, TRIP_S = 12;
// A long way, such as from the kitchen to the end of the garden, is walked faster: at most a run, and never slower than an ordinary walk (m/s).
export const tripSpeed = (x, z, way) => { let L = 0; for (const [a, b] of way) { L += Math.hypot(a - x, b - z); x = a; z = b; } return Math.min(QUICK * 1.2, Math.max(SPEED * 1.2, L / TRIP_S)); };
const LAMP_M = 7, REPLY_MS = 6000;
const GA_ICON = `<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4M9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3A7.3 7.3 0 0 0 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6z"/></svg>`;
const CSS = `.garad{position:absolute;top:8px;left:8px;right:8px;z-index:7;display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;
    padding:6px 8px;border-radius:var(--sg-r-stor);background:var(--sg-yta-panel);color:var(--sg-text);font-size:var(--sg-fs);box-shadow:0 2px 10px rgba(0,0,0,.35)}
  .garad p{margin:0;flex:1 1 120px;min-width:0;line-height:1.3}
  .garad button,.gatips button{min-height:44px;min-width:44px;padding:0 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .gavrid{display:flex;gap:6px}.garad [data-g=vv],.garad [data-g=vh]{padding:0;font-size:24px;line-height:1}
  .garad label,.gatips label{display:flex;align-items:center;gap:6px;min-height:44px}
  .garad select,.gatips select{min-height:44px;max-width:62vw;border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);border:1px solid var(--sg-kant);font:inherit;padding:0 8px}
  .garad :focus-visible,.gatips :focus-visible,.gayta:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .gayta{position:absolute;inset:0;z-index:6;touch-action:none;cursor:grab;background:transparent}
  .gayta.drar{cursor:grabbing}
  .gakors{position:absolute;left:50%;top:50%;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;border:2px solid rgba(255,255,255,.85);box-shadow:0 0 0 1px rgba(0,0,0,.6);z-index:6;pointer-events:none}
  .gatips{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:8;width:min(460px,calc(100% - 20px));box-sizing:border-box;
    padding:10px 14px 12px;border-radius:var(--sg-r-stor);background:var(--sg-yta-panel);color:var(--sg-text);font-size:var(--sg-fs);line-height:1.4;box-shadow:0 2px 14px rgba(0,0,0,.45)}
  .gatips{max-height:calc(100% - 128px);overflow:auto}
  .kort.smal .garad{top:4px;left:4px;right:4px;padding:4px 6px;gap:4px 8px;font-size:var(--sg-fs)}
  .kort.smal .garad p{flex-basis:calc(100% - 130px)}.kort.smal .garad select{flex:1 1 120px}
  .kort.smal .gatips{bottom:4px;font-size:var(--sg-fs);padding:8px 10px}
  .gasikte{position:absolute;left:50%;top:calc(50% + 18px);transform:translateX(-50%);z-index:7;min-height:44px;max-width:calc(100% - 24px);padding:0 14px;
    border:1px solid var(--sg-aktiv);border-radius:var(--sg-r-pill,22px);background:var(--sg-yta-panel);color:var(--sg-text);font:inherit;font-size:var(--sg-fs);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .gasikte kbd{margin-left:6px;padding:1px 6px;border:1px solid var(--sg-kant);border-radius:var(--sg-r-xs);font:inherit;font-size:var(--sg-fs-s)}
  .kort.smal .gasikte kbd,.kort.smal .gatb{display:none}
  .gasikte:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .gakarta{position:absolute;inset:auto 8px 8px auto;z-index:7;width:180px;height:180px;border-radius:var(--sg-r-stor);border:1px solid var(--sg-kant);background:var(--sg-rityta);cursor:pointer;touch-action:manipulation}
  .kort.smal .gakarta{width:116px;height:116px;inset:auto 4px 4px auto}
  .gatips input[type=checkbox]{width:22px;height:22px;accent-color:var(--sg-aktiv)}
  .gatips[hidden],.garad [hidden],.gasikte[hidden],.gakarta[hidden]{display:none}
  .gatips h3{margin:0 0 4px;font-size:var(--sg-fs)}
  .gatips ul{margin:0 0 6px;padding-left:20px}
  .gatips .gainst{display:flex;flex-wrap:wrap;gap:4px 14px}
  .gaton{position:absolute;inset:0;z-index:6;background:#000;opacity:0;pointer-events:none;transition:opacity .18s}
  @media (prefers-reduced-motion:reduce){.gaton{transition:none}}`;

const rent = (n) => String(n || "").replace(/\s*\(.*\)$/, "");


const drawnRing = (d) => (Array.isArray(d.plotBoundary) && d.plotBoundary.length > 2 && d.plotBoundary.every((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])) ? d.plotBoundary : null);

// where the garden ends: the boundary of the home, or the edge of its ground. A line that leaves the whole house outside is not used.
export function plotRing(d) {
  const t = d.mark && d.mark.plot, edge = Array.isArray(t) && t.length === 4 && t.every(Number.isFinite) ? [[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]]] : null;
  const room = (d.room || []).filter((r) => r.box);
  return [drawnRing(d), edge].find((P) => P && (!room.length || room.some((r) => inRing(P, (r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2)))) || null;
}

/* One layer of cells for every floor, after one another in the same arrays: cell k on floor s is s * N.P + k, and a home on one floor has one layer.
   A stair lies in the layer of both floors it joins, at the same height, and N.up says where one may go from the one layer to the other.
   N.ground0 is the layer of the ground floor, which has the garden. A floor under it (or over it, in a slope) that has the ground right outside gets that ground in
   its own layer too, and N.out says where: there one goes over to the garden. */
export function buildNetwork(d, gr, items = d.planItems, row = ROW, parked = "") {
  const levels = Math.max(0, ...(d.room || []).map((r) => r.storey || 0)) + 1, stairs = [];
  if (levels > 1) for (const [n, f] of Object.entries(items || {})) if (f && !f.hidden && STAIRS.has(f.type)) { const r = roomAt(d.room, f.x, f.z, { y: f.y }); if (r && (r.storey || 0) + 1 < levels) stairs.push({ n, from: r.storey || 0 }); }
  const ground0 = Math.min(groundStorey(d), levels - 1), N = oneFloor(d, gr, ground0, stairs, row, parked, ground0), P = N.W * N.H;
  if (levels === 1) return Object.assign(N, { levels, P, ground0 });
  const L = Array.from({ length: levels }, (_, s) => (s === ground0 ? N : oneFloor(d, gr, s, stairs, row, parked, ground0, N)));
  const join = (key, A) => { const all = new A(P * levels); L.forEach((q, s) => all.set(q[key], s * P)); return all; };
  return { ...N, levels, P, ground0, out: join("out", Uint8Array), floor: join("floor", Float32Array), interlock: join("interlock", Uint8Array), up: join("up", Uint8Array) };
}
/** The network to walk on and the part of it the home hangs together in. One keeps a little away from the walls, but where that closes a narrow
    opening and leaves a room behind, one walks closer to them. The car that stands at home (parked: how its name begins) is walked round, if there is room. */
export function networkFor(d, gr, items = d.planItems, parked = "") {
  const of = (row, car = parked) => { const N = buildNetwork(d, gr, items, row, car), main = largestThePart(N, d.room || []); return { N, main, rooms: (d.room || []).filter((r) => r.box && main && nearestReachable(N, main, 0, 0, r.box, undefined, levelOf(N, r)) >= 0).length }; };
  const wide = of(ROW); if (wide.rooms >= (d.room || []).filter((r) => r.box).length) return wide;
  const all = [wide, of(ROW_TIGHT), ...(parked ? [of(ROW, ""), of(ROW_TIGHT, "")] : [])]; return all.reduce((a, b) => (b.rooms > a.rooms ? b : a));
}
/** The layer a room is walked on. */
export const levelOf = (N, r) => Math.min((r && r.storey) || 0, N.levels - 1);
/** The layer a point is walked on: that of its room, and outdoors that of the garden. */
export const layerOf = (N, r) => (r ? levelOf(N, r) : N.ground0);

/* garden = the finished layer of the ground floor, for the floors that are not on it. */
function oneFloor(d, gr, storey, stairs, row, parked, ground0, garden) {
  const [gx0, gz0, gx1, gz1] = gr, W = Math.ceil((gx1 - gx0) / CELL), H = Math.ceil((gz1 - gz0) / CELL);
  const ground = Number.isFinite(d.mark?.level) ? d.mark.level : GROUND;
  const own = (d.room || []).filter((r) => (r.storey || 0) === storey), inner = storey !== ground0, dug = !inner && ground0 > 0, base = own.length && (inner || dug) ? Math.min(...own.map((r) => r.y || 0)) : 0;
  const floor = new Float32Array(W * H).fill(inner ? base : ground), interlock = new Uint8Array(W * H), up = new Uint8Array(W * H), out = new Uint8Array(W * H);
  const slabs = new Set(inner ? own.map((r) => r.floor) : []), others = new Set(inner || dug ? (d.room || []).filter((r) => (r.storey || 0) !== storey).map((r) => r.floor) : []);
  const steps = stairs.filter((t) => t.from === storey || t.from + 1 === storey), isStep = new Set(steps.map((t) => t.n));
  const not = inner || dug ? { has: (n) => OF_ROOF.test(n) || others.has(n) } : new Set([...((d.groups && d.groups.roof) || [])]), wall = new Set((d.groups && d.groups.wall) || []);
  const parts = [], treads = [];
  for (const o of d.object || []) {
    if (not.has(o.n) || inner && /^(ground_plot$|mark_)/.test(o.n) || (NOT.test(o.n) && !(parked && o.n.startsWith(parked))) || CLOTH.test(o.n) || (d.drawn && /^dorr_/.test(o.n))) continue;
    for (const part of o.d || []) {
      const p = part.p || []; if (p.length < 9) continue;
      let x1 = Infinity, y1 = Infinity, z1 = Infinity, x2 = -Infinity, y2 = -Infinity, z2 = -Infinity;
      for (let i = 0; i + 2 < p.length; i += 3) {
        const x = p[i] / 100, y = p[i + 1] / 100, z = p[i + 2] / 100;
        if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; if (z < z1) z1 = z; if (z > z2) z2 = z;
      }
      if (/^(fonster_|altandorr_)/.test(o.n) && y1 < base + 0.2) continue;
      if (isStep.has(o.n)) { treads.push({ n: o.n, part }); continue; }
      const tread = slabs.has(o.n) || !inner && TREAD.test(o.n) && (y2 < TREAD_TOP || /^(ground_plot$|mark_)/.test(o.n));
      parts.push({ n: o.n, tread, part, x1, y1, z1, x2, y2, z2, times: tread || y2 < base + 0.35 && (!inner || y1 > base - 0.3) && (!dug || y1 > base - 1) && (y2 - y1 < 0.15 || (x2 - x1) * (z2 - z1) >= 2), rad: (wall.has(o.n) || (inner || dug) && /^vagg_/.test(o.n)) && !/stolpe/.test(o.n) ? row : ROW_M });
    }
  }
  const ix = (x) => Math.floor((x - gx0) / CELL), iz = (z) => Math.floor((z - gz0) / CELL);

  const rectangle = (x1, z1, x2, z2, f, mid) => {
    const h = mid ? CELL / 2 : 0;
    const a = Math.max(0, ix(x1 + h)), b = Math.min(W - 1, ix(x2 - h)), c = Math.max(0, iz(z1 + h)), e = Math.min(H - 1, iz(z2 - h));
    for (let j = c; j <= e; j++) for (let i = a; i <= b; i++) f(j * W + i);
  };
  // the upward faces of a part, cell by cell: a slope keeps its height and a slanted deck its shape
  const faces = (q, f, flat) => {
    const p = q.part.p, ind = q.part.i || [...Array(p.length / 3).keys()], at = (n) => [p[n * 3] / 100, p[n * 3 + 1] / 100, p[n * 3 + 2] / 100];
    let hit = false;
    for (let t = 0; t + 2 < ind.length; t += 3) {
      const a = at(ind[t]), b = at(ind[t + 1]), c = at(ind[t + 2]);
      const ux = b[0] - a[0], uz = b[2] - a[2], wx = c[0] - a[0], wz = c[2] - a[2], D = ux * wz - uz * wx, uy = b[1] - a[1], wy = c[1] - a[1];
      if (Math.abs(D) < 1e-6 || Math.abs(D) < 0.7 * Math.hypot(uy * wz - uz * wy, D, ux * wy - uy * wx)) continue;
      const lo = Math.min(a[1], b[1], c[1]), hi = Math.max(a[1], b[1], c[1]); if (flat && (hi - lo > 0.005 || Math.abs(D) < 0.03)) continue;   // the handrail is no step
      const slack = CELL / 2 / Math.abs(D);
      const eu = slack * Math.hypot(wx, wz), ew = slack * Math.hypot(ux, uz), es = slack * Math.hypot(wx - ux, wz - uz);
      rectangle(Math.min(a[0], b[0], c[0]), Math.min(a[2], b[2], c[2]), Math.max(a[0], b[0], c[0]), Math.max(a[2], b[2], c[2]), (k) => {
        const x = (k % W + 0.5) * CELL + gx0 - a[0], z = (Math.floor(k / W) + 0.5) * CELL + gz0 - a[2], u = (x * wz - z * wx) / D, w = (ux * z - uz * x) / D;
        if (u < -eu || w < -ew || u + w > 1 + es) return;
        hit = true; f(k, Math.min(hi, Math.max(lo, a[1] + u * uy + w * wy)));
      });
    }
    return hit;
  };
  const wet = new Uint8Array(W * H), laid = new Uint8Array(W * H);
  const lay = (q, f) => { if (inner && q.tread) return faces(q, f); if (!(q.tread && faces(q, f)) && (!q.tread || (q.x2 - q.x1) * (q.z2 - q.z1) < 1)) rectangle(q.x1, q.z1, q.x2, q.z2, (k) => f(k, q.y2)); };
  const order = (q) => (q.n === "ground_plot" ? 0 : WATER.test(q.n) ? 2 : /^mark_(?!kant_)/.test(q.n) ? 1 : 3);
  for (const q of parts.filter((x) => x.times).sort((a, b) => order(a) - order(b))) {
    const o = order(q);
    lay(q, (k, y) => {
      if (inner && q.tread) laid[k] = 1;
      if (o === 0 && !laid[k]) { laid[k] = 1; floor[k] = y; } else if (y > floor[k]) { floor[k] = y; if (o === 3) wet[k] = 0; }   // a bridge or a deck over the water carries
      if (o === 2) wet[k] = 1;
    });
  }
  const step = new Uint8Array(W * H);
  for (const q of treads) faces(q, (k, y) => { if (!step[k] || y > floor[k]) floor[k] = y; step[k] = laid[k] = 1; if (steps.some((t) => t.n === q.n && t.from === storey)) up[k] = 1; }, true);
  if (inner) for (let k = 0; k < W * H; k++) {
    if (laid[k]) continue;
    if (d.type !== "apartment" && !garden.interlock[k] && Math.abs(garden.floor[k] - base) <= STEP) { floor[k] = garden.floor[k]; out[k] = 1; } else interlock[k] = 1;
  }
  // the sill of a door out: what lies between the floor and the ground outside, in the thickness of the wall. The wall itself closes the rest below.
  if (inner && out.includes(1)) for (let k = 0; k < W * H; k++) if (interlock[k] && !laid[k]) for (const d of [1, W]) {
    const meets = (a, b) => { const to = (l, s) => { for (let n = 1; n <= SILL; n++) if (l[k + n * s]) return n; return SILL; }; return to(a, d) + to(b, -d) <= SILL; };
    if (meets(laid, out) || meets(out, laid)) { interlock[k] = 0; floor[k] = base + 0.04; }
  }
  // the opening over the stair from below: beside its steps there is no floor to stand on
  if (dug) for (const r of own) if (r.box) rectangle(r.box[0], r.box[1], r.box[2], r.box[3], (k) => {
    if (step[k] || floor[k] >= base - 0.1) return; const x = (k % W + 0.5) * CELL + gx0, z = (Math.floor(k / W) + 0.5) * CELL + gz0; if (!r.poly || inRing(r.poly, x, z)) interlock[k] = 1;
  }, true);
  const iBand = (k, y1, y2) => y1 < floor[k] + KNEE_HIGH && y2 > floor[k] + KNEE_LOW;
  const stampIt = (x, z, y1, y2, RD) => {
    const r = Math.ceil(RD / CELL);
    const ci = ix(x), cj = iz(z);
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || j < 0 || i >= W || j >= H) continue;
      const dx = (i + 0.5) * CELL + gx0 - x, dz = (j + 0.5) * CELL + gz0 - z;
      if (dx * dx + dz * dz > (RD + CELL * 0.71) ** 2) continue;
      const k = j * W + i; if (iBand(k, y1, y2)) interlock[k] = 1;
    }
  };
  for (const q of parts) {
    if (q.times) continue;
    const dx = q.x2 - q.x1, dz = q.z2 - q.z1;
    if (dx * dz <= 3 || Math.min(dx, dz) < 0.5) { rectangle(q.x1 - q.rad, q.z1 - q.rad, q.x2 + q.rad, q.z2 + q.rad, (k) => { if (iBand(k, q.y1, q.y2)) interlock[k] = 1; }, q.rad === ROW_M); continue; }
    const p = q.part.p, ind = q.part.i || [...Array(p.length / 3).keys()];
    for (let t = 0; t + 2 < ind.length; t += 3) {
      const v = [ind[t], ind[t + 1], ind[t + 2]].map((n) => [p[n * 3] / 100, p[n * 3 + 1] / 100, p[n * 3 + 2] / 100]);
      const ty1 = Math.min(v[0][1], v[1][1], v[2][1]), ty2 = Math.max(v[0][1], v[1][1], v[2][1]);
      const ux = v[1][0] - v[0][0], uy = v[1][1] - v[0][1], uz = v[1][2] - v[0][2], wx = v[2][0] - v[0][0], wy = v[2][1] - v[0][1], wz = v[2][2] - v[0][2];
      const nx = uy * wz - uz * wy, fresh = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      if (Math.abs(fresh) > 0.7 * Math.hypot(nx, fresh, nz)) continue;
      for (let e = 0; e < 3; e++) {
        const A = v[e], B = v[(e + 1) % 3], L = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.max(1, Math.ceil(L / (CELL / 2)));
        for (let s = 0; s <= n; s++) stampIt(A[0] + (B[0] - A[0]) * s / n, A[2] + (B[2] - A[2]) * s / n, ty1, ty2, q.rad);
      }
    }
  }
  if (inner) return { W, H, gx0, gz0, floor, interlock, up, out, ix, iz, ground };
  if (d.type === "apartment") for (let k = 0; k < W * H; k++) if (floor[k] === Math.fround(ground)) interlock[k] = 1;
  if (d.type !== "apartment") {
    for (let k = 0; k < W * H; k++) if (wet[k]) interlock[k] = 1;
    for (const t of d.tree || []) if (Number.isFinite(t.x) && Number.isFinite(t.z)) rectangle(t.x - TRUNK - ROW_M, t.z - TRUNK - ROW_M, t.x + TRUNK + ROW_M, t.z + TRUNK + ROW_M, (k) => { interlock[k] = 1; }, true);
    const ring = plotRing(d), indoors = (d.room || []).map((r) => r.box).filter(Boolean);
    if (ring) for (let k = 0; k < W * H; k++) {
      const x = (k % W + 0.5) * CELL + gx0, z = (Math.floor(k / W) + 0.5) * CELL + gz0;
      if (!inRing(ring, x, z) && !indoors.some((b) => x > b[0] - 0.4 && x < b[2] + 0.4 && z > b[1] - 0.4 && z < b[3] + 0.4)) interlock[k] = 1;
    }
  }
  return { W, H, gx0, gz0, floor, interlock, up, out, ix, iz, ground };
}

const free = (N, k) => k >= 0 && k < N.interlock.length && !N.interlock[k];
const kAt = (N, x, z, s = 0) => { const i = N.ix(x), j = N.iz(z); return i < 0 || j < 0 || i >= N.W || j >= N.H ? -1 : s * N.P + j * N.W + i; };
const middle = (N, k) => [(k % N.W + 0.5) * CELL + N.gx0, (Math.floor((k % N.P) / N.W) + 0.5) * CELL + N.gz0];
/* The same place on the other floor, when k is on a stair or on the ground outside a floor that is not the ground floor. */
const across = (N, k) => {
  if (N.levels < 2) return []; const l = [N.up[k] ? k + N.P : -1, k >= N.P && N.up[k - N.P] ? k - N.P : -1], c = k % N.P, garden = N.ground0 * N.P + c;
  if (N.out[k]) l.push(garden); else if (k === garden) for (let s = 0; s < N.levels; s++) if (N.out[s * N.P + c]) l.push(s * N.P + c);
  return l.filter((m) => m >= 0 && free(N, m));
};

export function nearestFree(N, x, z, box, level = 0) {
  const s = kAt(N, x, z, level), first = level * N.P; if (s < 0) return -1;
  const within = (k) => { if (!box) return true; const [mx, mz] = middle(N, k); return mx >= box[0] && mx <= box[2] && mz >= box[1] && mz <= box[3]; };
  const sett = new Set([s]), ko = [s];
  for (let h = 0; h < ko.length && h < 3000; h++) {
    const k = ko[h]; if (free(N, k) && within(k)) return k;
    for (const d of [1, -1, N.W, -N.W]) { const n = k + d; if (n >= first && n < first + N.P && !sett.has(n)) { sett.add(n); ko.push(n); } }
  }
  return -1;
}

const canGa = (N, a, b) => free(N, b) && Math.abs(N.floor[a] - N.floor[b]) <= STEP;


export function reachable(N, start) {
  const n = new Uint8Array(N.interlock.length); if (start < 0) return n;
  const ko = new Int32Array(n.length); let h = 0, t = 0; ko[t++] = start; n[start] = 1;
  while (h < t) {
    const c = ko[h++], x = c % N.W, first = c - c % N.P;
    for (const m of across(N, c)) if (!n[m]) { n[m] = 1; ko[t++] = m; }
    for (const d of [1, -1, N.W, -N.W]) {
      const m = c + d; if (m < first || m >= first + N.P || n[m] || (d === 1 && x === N.W - 1) || (d === -1 && x === 0) || !canGa(N, c, m)) continue;
      n[m] = 1; ko[t++] = m;
    }
  }
  return n;
}

export function nearestReachable(N, reached, x, z, box, maxM = 1.5, level = 0, poly) {
  const [a, b, c, e] = box || [x - maxM, z - maxM, x + maxM, z + maxM];
  const i1 = Math.max(0, N.ix(a)), i2 = Math.min(N.W - 1, N.ix(c)), j1 = Math.max(0, N.iz(b)), j2 = Math.min(N.H - 1, N.iz(e));
  let bestOf = -1, bd = Infinity;
  for (let j = j1; j <= j2; j++) for (let i = i1; i <= i2; i++) {
    const k = level * N.P + j * N.W + i; if (!reached[k]) continue;
    const [mx, mz] = middle(N, k); if (poly?.length && !inRing(poly,mx,mz)) continue;
      const dd = (mx - x) ** 2 + (mz - z) ** 2; if (dd < bd) { bd = dd; bestOf = k; }
  }
  return bestOf;
}


export function road(N, start, goal) {
  if (start < 0 || goal < 0) return null;
  if (start === goal) return [goal];
  const W = N.W, n = N.interlock.length, g = new Float32Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), closed = new Uint8Array(n);
  const row = (k) => Math.floor((k % N.P) / W), mx = goal % W, mz = row(goal);
  const h = (k) => { const dx = Math.abs(k % W - mx), dz = Math.abs(row(k) - mz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
  const hp = [], f = [];
  const push = (k, v) => { hp.push(k); f.push(v); let i = hp.length - 1; while (i) { const p = (i - 1) >> 1; if (f[p] <= f[i]) break; [hp[p], hp[i]] = [hp[i], hp[p]]; [f[p], f[i]] = [f[i], f[p]]; i = p; } };
  const pop = () => { const k = hp[0], lk = hp.pop(), lf = f.pop(); if (hp.length) { hp[0] = lk; f[0] = lf; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < hp.length && f[a] < f[m]) m = a; if (b < hp.length && f[b] < f[m]) m = b; if (m === i) break; [hp[m], hp[i]] = [hp[i], hp[m]]; [f[m], f[i]] = [f[i], f[m]]; i = m; } } return k; };
  g[start] = 0; push(start, h(start));
  const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  let lap = 0;
  while (hp.length && lap++ < 400000) {
    const k = pop(); if (closed[k]) continue; closed[k] = 1;
    if (k === goal) { const l = [k]; let c = k; while (from[c] >= 0) { c = from[c]; l.push(c); } return l.reverse(); }
    const x = k % W, z = row(k), first = k - k % N.P;
    for (const m of across(N, k)) if (!closed[m] && g[k] < g[m]) { g[m] = g[k]; from[m] = k; push(m, g[m] + h(m)); }
    for (const [dx, dz, c] of D) {
      const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= N.H) continue;
      const m = first + nz * W + nx; if (closed[m] || !canGa(N, k, m)) continue;
      if (dx && dz && (!free(N, first + z * W + nx) || !free(N, first + nz * W + x))) continue;
      const ng = g[k] + c; if (ng < g[m]) { g[m] = ng; from[m] = k; push(m, ng + h(m)); }
    }
  }
  return null;
}


export function sight(N, a, b, level = 0) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / (CELL / 2)));
  let before = kAt(N, a[0], a[1], level);
  for (let s = 1; s <= n; s++) {
    const k = kAt(N, a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n, level);
    if (k !== before) { if (!canGa(N, before, k)) return false; before = k; }
  }
  return true;
}

/** Where to look first: where one sees farthest over the furniture, through openings but not through walls. Outside: down the longest free ground.
    Of two that are about as long, the one nearest to the way the view looked before. */
/** The room a walk begins in. Seen from afar the middle of the view is only the middle of the house, which may be a toilet or a store:
 *  then the walk begins in the largest room people live in on that floor. Whoever has gone close to a room begins there. */
const PASSED = new Set(["bath", "laundry", "storage", "sauna", "stairs", "garage"]), LIVED = ["living", "relax", "kitchen"];
export function firstRoom(rooms, seen, uses, afar) {
  if (!seen || !afar || !PASSED.has((uses[seen.id] || {}).use)) return seen;
  const area = (r) => (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]), storey = (r) => r.storey || 0;
  for (const use of LIVED) { const l = rooms.filter((r) => r.box && storey(r) === storey(seen) && (uses[r.id] || {}).use === use).sort((a, z) => area(z) - area(a)); if (l.length) return l[0]; }
  return seen;
}
export function openView(N, x, z, yaw = 0, level = 0, room = [], shut = [], sight = 9) {
  const upTo = (dx, dz) => { let l = sight; for (const o of shut) { const c = dx * o.nx + dz * o.nz, t = ((o.x - x) * o.nx + (o.z - z) * o.nz) / c; if (t > 0 && t < l && Math.abs((x + dx * t - o.x) * o.nz - (z + dz * t - o.z) * o.nx) < o.half) l = t; } return l; };
  const boxes = room.filter((r) => r.box && levelOf(N, r) === level), at = (u, v) => boxes.find(({ box: b }) => u >= b[0] && u <= b[2] && v >= b[1] && v <= b[3]);
  const wall = (u, v) => { const k = kAt(N, u, v, level); return k < 0 || !!N.interlock[k]; }, here = at(x, z);
  const over = (dx, dz, far) => { let r = here, d = 0;
    for (let l = CELL / 2; l <= far; l += CELL / 2) {
      const q = at(x + dx * l, z + dz * l);
      if (q !== r) { for (let s = -0.15; s <= 0.15; s += CELL / 2) if (wall(x + dx * (l + s), z + dz * (l + s))) return d; if (!q) return d; r = q; }
      d = l;
    }
    return d; };
  let best = yaw, most = -Infinity;
  for (let i = 0; i < 24; i++) {
    const a = yaw + i * Math.PI / 12, dx = -Math.sin(a), dz = -Math.cos(a), far = upTo(dx, dz); let d = here ? over(dx, dz, far) : 0, before = kAt(N, x, z, level);
    if (!here) for (let l = CELL / 2; l <= far; l += CELL / 2) { const k = kAt(N, x + dx * l, z + dz * l, level); if (k < 0 || (k !== before && !canGa(N, before, k))) break; before = k; d = l; }
    const points = d + 0.25 * Math.cos(a - yaw); if (points > most + 1e-6) { most = points; best = a; }
  }
  return Math.atan2(Math.sin(best), Math.cos(best));
}

/** The way to a place outdoors ends a step inside its edge, so that one sees the swing or the deck instead of standing in the middle of it.
    here(x, z) says whether a point is that place: not a room the place reaches into, nor a smaller place inside it. */
export function toTheEdge(N, cells, box, here = () => true) {
  const [a, b, c, e] = box, mx = Math.min(0.5, (c - a) / 4), mz = Math.min(0.5, (e - b) / 4);
  const i = cells.findIndex((k) => { const [x, z] = middle(N, k); return x >= a + mx && x <= c - mx && z >= b + mz && z <= e - mz && here(x, z); });
  return i > 0 ? cells.slice(0, i + 1) : cells;
}

/** The corners of a way. With several floors each corner also says its floor: [x, z, floor]. */
export function even(N, cells) {
  if (N.levels < 2) return evenOn(N, cells);
  const out = []; let run = [];
  cells.forEach((k, i) => { run.push(k); const s = Math.floor(k / N.P); if (i + 1 === cells.length || Math.floor(cells[i + 1] / N.P) !== s) { for (const q of evenOn(N, run, s)) out.push([...q, s]); run = []; } });
  return out;
}
function evenOn(N, cells, level) {
  const p = cells.map((k) => middle(N, k)); if (p.length < 3) return p.slice(1);
  const out = []; let a = p[0], i = 1;
  while (i < p.length) {
    let j = i; while (j + 1 < p.length && sight(N, a, p[j + 1], level)) j++;
    out.push(p[j]); a = p[j]; i = j + 1;
  }
  return out;
}


export function largestThePart(N, room) {
  let bestOf = new Uint8Array(N.interlock.length), most = 0; const seenOnes = [];
  for (const r of room) {
    if (!r.box) continue;
    const s = nearestFree(N, (r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2, r.box, levelOf(N, r)); if (s < 0 || seenOnes.some((q) => q[s])) continue;
    const n = reachable(N, s); let a = 0; for (let i = 0; i < n.length; i++) a += n[i];
    seenOnes.push(n); if (a > most) { most = a; bestOf = n; }
  }
  return bestOf;
}


export function limits(d) {
  const b = (d.room || []).map((r) => r.box).filter(Boolean), ring = drawnRing(d), m = d.mark && d.mark.plot;
  const all = [...(m && m.length === 4 ? [[m[0], m[1]], [m[2], m[3]]] : []), ...(ring || [])], t = all.length ? [Math.min(...all.map((q) => q[0])), Math.min(...all.map((q) => q[1])), Math.max(...all.map((q) => q[0])), Math.max(...all.map((q) => q[1]))] : null;
  const h = b.length ? [Math.min(...b.map((q) => q[0])), Math.min(...b.map((q) => q[1])), Math.max(...b.map((q) => q[2])), Math.max(...b.map((q) => q[3]))] : t || [-10, -10, 10, 10];
  const u = t && t.length === 4 ? [Math.min(h[0], t[0]), Math.min(h[1], t[1]), Math.max(h[2], t[2]), Math.max(h[3], t[3])] : h;
  return [Math.max(u[0] - 6, h[0] - 60), Math.max(u[1] - 6, h[1] - 60), Math.min(u[2] + 6, h[2] + 60), Math.min(u[3] + 6, h[3] + 60)];
}


export function mapWalls(N, room, level = 0) {
  const out = [], sett = new Set();
  for (const r of room) {
    if (!r.box || levelOf(N, r) !== level) continue;
    const [a, b, c, e] = r.box;
    for (const [x1, z1, x2, z2] of [[a, b, c, b], [a, e, c, e], [a, b, a, e], [c, b, c, e]]) {
      const n = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / CELL)); let from = null;
      for (let s = 0; s <= n; s++) {
        const x = x1 + (x2 - x1) * s / n, z = z1 + (z2 - z1) * s / n, k = kAt(N, x, z, level), v = s < n && k >= 0 && !!N.interlock[k];
        if (v && !from) from = [x, z];
        if (!v && from) { const l = [...from, x, z], id = l.map((q) => q.toFixed(1)).join(); if (!sett.has(id)) { sett.add(id); out.push(l); } from = null; }
      }
    }
  }
  return out;
}

const SMALL = 1.5;
const SURFACE = { grass: "Lawn", asphalt: "Driveway", tiles: "Paving", gravel: "Gravel", wood: "Deck" }, ON = { grass: "on the lawn", asphalt: "on the driveway", tiles: "on the paving", gravel: "on the gravel", wood: "on the deck" };
// outdoor places to walk to: the named ones of the home, otherwise the decks and surfaces that somebody has drawn
export function outdoorPlaces(d, say = (t) => t) {
  const own = ((d && d.patios) || []).filter((u) => u && u.id && u.nameLabel && Array.isArray(u.box) && u.box.length === 4);
  if (own.length || !d || !d.drawn || d.type === "apartment") return own;
  const out = [], count = {};
  for (const o of d.object || []) {
    const m = /^(?:dack_([A-Za-z0-9-]+)|mark_(grass|asphalt|tiles|gravel)_.+)$/.exec(o.n); if (!m) continue;
    let b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const { p = [] } of o.d || []) for (let i = 0; i + 2 < p.length; i += 3) b = [Math.min(b[0], p[i] / 100), Math.min(b[1], p[i + 2] / 100), Math.max(b[2], p[i] / 100), Math.max(b[3], p[i + 2] / 100)];
    if (!(b[2] > b[0]) || (b[2] - b[0]) * (b[3] - b[1]) < SMALL) continue;   // one stepping stone is not a place to go to
    const kind = m[1] ? "wood" : m[2], n = (count[kind] = (count[kind] || 0) + 1);
    out.push({ id: o.n, nameLabel: say(SURFACE[kind]) + (n > 1 ? " " + n : ""), ...(n > 1 ? {} : { var: ON[kind] }), box: b, area: (b[2] - b[0]) * (b[3] - b[1]) });
  }
  return out.sort((a, b) => a.area - b.area);   // a deck on the lawn is the deck
}

export default {
  start(ctx) {
    this.ctx = ctx; this.k = ctx.card; this.turnedOn = false; this.stopped = false;
    let ins = {}; try { ins = JSON.parse(localStorage.getItem("sg_ga") || "{}"); } catch (e) {   }
    if (ins.ogon || ins.syn) ins = { eyes: ins.ogon === "vuxen" ? "adult" : ins.ogon, vision: { "smalt": "narrowly", "normalt": "normal", "brett": "widely" }[ins.syn], tips: ins.tips, mapData: ins["karta"] };
    this.eyes = EYES[ins.eyes] ? ins.eyes : "adult"; this.vision = VISION[ins.vision] ? ins.vision : "normal"; this.settTips = !!ins.tips; this.mapOn = ins.mapData !== false; this.panelOn = ins.panel !== false;
    this.rad = this.k._ovRow("ga");
    this.rad.innerHTML = `${GA_ICON}<span class="ovt"><b>Walk around</b> – stand in the house at eye level and walk between the rooms.</span><div class="ovk"><button type="button">Walk around</button><span class="gapagar" role="status" hidden>In progress – finish at the top left of the view</span></div>`;
    this.ongoing = this.rad.querySelector(".gapagar");
    this.rowButton = this.rad.querySelector("button");
    this.rowButton.addEventListener("click", () => (this.turnedOn ? this.of() : this.onKind()));
    this.link();
  },

  link() {
    const l = window.location, q = new URLSearchParams((l.hash.split("?")[1] || "") + "&" + l.search.slice(1)).get("ga");
    if (q == null || this.linkDone === l.href) return;
    this.linkDone = l.href;
    const attempt = (n) => { this.linkT = 0; if (this.stopped) return; if (this.k._scen && this.k._data) this.onKind(q || null); else if (n < 40) this.linkT = setTimeout(() => attempt(n + 1), 250); };
    attempt(0);
  },
  save() { try { localStorage.setItem("sg_ga", JSON.stringify({ eyes: this.eyes, vision: this.vision, tips: this.settTips, mapData: this.mapOn, panel: this.panelOn })); } catch (e) {   } },


  onKind(roomId) {
    const k = this.k, shown = k._storey ?? undefined; if (this.turnedOn || !k._scen || !k._controls || !k._data) return;
    if (k._gaOn) { occupied(this.rad); return; }
    if (k._photoFov) { k._message("Exit photo mode first."); setTimeout(() => k._message(""), 3000); return; }
    const parked = k._carG && k._carG.visible ? "bilg_" : k._carU && k._carU.visible ? "bil_" : "", away = carsAway(k).join();
    if (!this.network || this.networkData !== k._data || this.parked !== parked || this.away !== away || this.turn !== k._placesTurn) {
      this.parked = parked; this.away = away; this.turn = k._placesTurn;
      const t0 = performance.now();
      const { N, main } = networkFor(withoutAway(k), limits(k._data), { ...k._data.planItems, ...k._fmStorage }, parked); this.network = N; this.networkData = k._data; this.main = main; this.wallL = Array.from({ length: this.network.levels }, (_, s) => mapWalls(this.network, k._data.room || [], s));
      this.buildTime = Math.round(performance.now() - t0);
    }
    this.turnedOn = true; this.rowButton.hidden = true; this.ongoing.hidden = false;
    this.inside = new Inside(k); this.before = this.inside.take({ whenMin: 0.08, fov: () => this.turnedOn && VISION[this.vision][0] });
    k._assignDisplayMode(0, false);
    this.inside.ceiling(true); this.roof = this.inside.roof; this.ceilings(); this.inside.depth(true);
    this.keypad = new Set();

    const room = k._room || [], t = this.before.t;
    const r = (roomId && (room.find((x) => x.id === roomId) || this.places().find((x) => x.id === roomId))) || firstRoom(room, roomAt(k._data.room, t.x, t.z, { storey: shown }), roomUses(k), this.before.p.distanceTo(t) > 8) || room.find((x) => x.id === "entrance") || room[0];
    const box = r && r.box, cx = box ? (box[0] + box[2]) / 2 : t.x, cz = box ? (box[1] + box[3]) / 2 : t.z;
    this.s = room.includes(r) ? levelOf(this.network, r) : this.network.ground0;
    let s = nearestReachable(this.network, this.main, cx, cz, box, undefined, this.s); if (s < 0) s = nearestFree(this.network, cx, cz, box, this.s);
    const [x, z] = s >= 0 ? middle(this.network, s) : [cx, cz];
    this.p = { x, z }; this.yaw = openView(this.network, x, z, Math.atan2(-(x - this.before.p.x), -(z - this.before.p.z)), this.s, room, shutDoors(k, this.floorAt(x, z))); this.pitch = -0.05;
    this.y = this.floorAt(x, z) + EYES[this.eyes][0];
    this.roadL = null; this.turnTo = null; this.arrive = false; this.latest = 0; this.roomId = undefined; this.waiting = null; this.sightlineE = null; this.mapF = null; this.lGoal = null; this.lampLater = null; this.placeId = null; this.varLater = null;
    const P = k._sheet, beside = P?.v;   // Back in the browser ends the walk, as Escape does. The arrow in a panel beside it is for the panel, and one that was opened on the way is closed first
    P?.step?.("walk", { open: () => this.turnedOn, close: () => this.of(), behind: (browser) => !browser || P.v !== beside }); P?.history?.entry();
    this.buildUi();
    k._size(); this.camera(); this.roomCheck(true);
    if (!this.settTips) this.showTips(true); else this.surface.focus();
    k._drawNow();
    // The walk goes on in Control and Check, where the room you stand in is what you want to see, but its help does not lie over the house there.
    // Design changes the house from above, so the walk ends there.
    const part = () => { const c = k.shadowRoot && k.shadowRoot.querySelector(".kort"); return c && c.dataset.lage; }, first = part();
    if (k.addEventListener) k.addEventListener("sg-lage", this.partSwap = () => { if (part() === "planera") return this.of(true); if (part() !== first && this.tipsEl && !this.tipsEl.hidden) { this.tipsEl.hidden = true; this.helpButton.setAttribute("aria-expanded", "false"); } });
  },
  of(silent) {
    const k = this.k; if (!this.turnedOn) return;
    this.turnedOn = false; this.roadL = null; this.rowButton.hidden = false; this.ongoing.hidden = true;
    clearTimeout(this.sightlineT); this.sightlineT = 0; clearTimeout(this.waitT); this.waiting = null; this.roof = null; if (k._storeys) k._storeys.clip.dig(false);
    k._sheet?.step?.("help", null); k._sheet?.step?.("walk", null); this.teardownUi(); this.inside.release();
    if (!silent) this.rowButton.focus();
    k._drawNow();
  },
  stop() { this.stopped = true; clearTimeout(this.linkT); clearTimeout(this.sightlineT); clearTimeout(this.waitT); if (!this.k) return; this.of(true); this.k._ovTakeAway("ga"); },


  buildUi() {
    const k = this.k, el = k._frame_el;
    this.inside.hideTheCard(() => this.of());
    const style = styleEl(CSS);
    const room = []; const sett = new Set(), N = this.network, reached = reachable(N, nearestFree(N, this.p.x, this.p.z, undefined, this.s)), first = new Map();
    for (const r of k._room || []) { const s = levelOf(N, r), name = rent(r.nameLabel); if (!first.has(name)) first.set(name, s); const n = first.get(name) === s ? name : say("{a} (floor {n})", { a: name, n: storeyFigure(k._data, s, k._hass) }); if (!r.box || sett.has(n) || nearestReachable(N, reached, 0, 0, r.box, undefined, s, r.poly) < 0) continue; sett.add(n); room.push([r.id, n]); }
    room.sort((a, b) => byName(a[1], b[1]));
    const outdoor = []; for (const u of this.places()) { const n = rent(u.nameLabel); if (sett.has(n) || nearestReachable(N, reached, 0, 0, u.box, undefined, N.ground0) < 0) continue; sett.add(n); outdoor.push([u.id, n]); }
    const choice = (l) => l.map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join("");
    const rad = document.createElement("div"); rad.className = "garad";
    rad.innerHTML = `<button type="button" data-g="of" aria-label="${say("Exit Walk around")}">${icon("x")} ${say("Exit")}</button>
      <p role="status" aria-live="polite"></p>
      <select data-g="to" aria-label="Go to"><option value="">${outdoor.length ? "Choose place …" : "Choose room …"}</option>${outdoor.length ? `<optgroup label="Inside">${choice(room)}</optgroup><optgroup label="Outside">${choice(outdoor)}</optgroup>` : choice(room)}</select>
      <span class="gavrid"><button type="button" data-g="vv" aria-label="Turn left">↶</button><button type="button" data-g="vh" aria-label="Turn right">↷</button>
      <button type="button" data-g="help" aria-expanded="false" aria-controls="gatips">Help</button></span>`;
    const surface = document.createElement("div"); surface.className = "gayta"; surface.tabIndex = 0;
    surface.setAttribute("role", "application");
    surface.setAttribute("aria-label", "Walk around the house. W A S D or the arrows walk, Q and E turn, Page Up and Page Down look up and down, Shift walks faster. L looks at the next light, F turns it on or off. Esc exits.");
    const cross = document.createElement("div"); cross.className = "gakors";
    const tone = document.createElement("div"); tone.className = "gaton";
    const tips = document.createElement("section"); tips.className = "gatips"; tips.id = "gatips"; tips.hidden = true; tips.setAttribute("aria-labelledby", "gatipsr");
    tips.innerHTML = `<h3 id="gatipsr" tabindex="-1">How to walk around</h3>
      <ul><li><b>Tap where you want to go</b> – on the floor or against a door.</li><li><b>Drag</b> to look in another direction.</li>
      <li class="gatb">Keyboard: <b>W A S D</b> or the arrow keys to move, <b>Q/E</b> to turn, <b>Shift</b> to move faster.</li><li><b>Lights:</b> look at one and tap the button that appears, or tap the lamp.<span class="gatb"> Keyboard: <b>L</b> next lamp, <b>F</b> on/off.</span></li><li><b>Things:</b> stand by a camera, a robot, a plant or a car to see how it is.</li>
      <li><b>Go to</b> selects a room or an outdoor spot, or tap <b>the map</b>. <b>Esc</b> or Exit takes you back.</li></ul>
      <div class="gainst"><label>Eye height <select data-g="eyes">${Object.entries(EYES).map(([v, [, n]]) => `<option value="${v}"${v === this.eyes ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <label>Field of view <select data-g="vision">${Object.entries(VISION).map(([v, [, n]]) => `<option value="${v}"${v === this.vision ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <label><input type="checkbox" data-g="mapData"${this.mapOn ? " checked" : ""}> Show the map</label>
      <label><input type="checkbox" data-g="panel"${this.panelOn ? " checked" : ""}> Show a panel by what you stand at</label>
      <button type="button" data-g="ok">Got it</button></div>`;
    const sightline = document.createElement("button"); sightline.type = "button"; sightline.className = "gasikte"; sightline.hidden = true;
    const mapData = document.createElement("div"); mapData.className = "gakarta"; mapData.hidden = !this.mapOn; mapData.setAttribute("role", "img"); mapData.setAttribute("aria-label", "Map");
    el.append(style, surface, cross, tone, sightline, mapData, rad, tips);
    this.ui = [style, surface, cross, tone, sightline, mapData, rad, tips]; this.sightlineEl = sightline; this.mapEl = mapData; this.rad2 = rad;
    import("./walk-panel.js").then((m) => { if (this.ui?.[1] !== surface || this.panel) return; this.panel = new m.WalkPanel(this); const own = this.panel.mount(); sightline.after(...own); this.ui.push(...own); this.aimAtSoon(); }).catch((e) => console.error("sg-hus-3d: walk panel", e));
    sightline.addEventListener("click", () => { this.aimAt(); if (this.sightlineE) this.toggle(this.sightlineE); });
    mapData.addEventListener("click", (e) => this.mapPress(e)); this.surface = surface; this.tone = tone; this.tipsEl = tips; this.status = rad.querySelector("p"); this.to = rad.querySelector("select");
    this.helpButton = rad.querySelector('[data-g="help"]');
    const click = (e) => { const b = e.target.closest("button[data-g]"); if (!b) return; const g = b.dataset.g;
      if (g === "vv" || g === "vh") { this.yaw += g === "vv" ? Math.PI / 6 : -Math.PI / 6; this.roadL = null; this.turnTo = null; this.camera(); this.k._drawNow(); return; }
      if (g === "of") this.of(); else if (g === "help") this.showTips(this.tipsEl.hidden); else if (g === "ok") { this.settTips = true; this.save(); this.showTips(false); } };
    rad.addEventListener("click", click); tips.addEventListener("click", click);
    this.to.addEventListener("change", () => { const v = this.to.value; if (v) this.gaToRoom(v); });
    tips.addEventListener("change", (e) => {
      const s = e.target; if (s.dataset.g === "eyes") { this.eyes = s.value; this.save(); this.y = this.floorAt(this.p.x, this.p.z) + EYES[this.eyes][0]; this.camera(); }
      if (s.dataset.g === "mapData") { this.mapOn = s.checked; this.save(); this.mapEl.hidden = !s.checked; this.mapIsDrawn = true; k._drawNow(); }
      if (s.dataset.g === "panel") { this.panelOn = s.checked; this.save(); this.aimAtSoon(); }
      if (s.dataset.g === "vision") { this.vision = s.value; this.save(); k._size(); k._drawNow(); }
    });
    const esc_ = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (!this.tipsEl.hidden) this.showTips(false); else this.of(); } };
    rad.addEventListener("keydown", esc_);
    this.panelKey = (e) => {
      if (e.key === "Enter" || e.key === " ") { if (e.repeat) e.preventDefault(); return; }
      if (e.key === "Tab" || e.key === "Shift" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") return esc_(e);
      this.surface.focus({ preventScroll: true }); this.tangentDownward(e);
    }; sightline.addEventListener("keydown", this.panelKey); tips.addEventListener("keydown", esc_);
    surface.addEventListener("keydown", (e) => this.tangentDownward(e));
    surface.addEventListener("keyup", (e) => { this.keypad.delete(this.tangentName(e)); });
    surface.addEventListener("blur", () => this.keypad.clear());
    surface.addEventListener("pointerdown", (e) => this.downward(e));
    surface.addEventListener("pointermove", (e) => this.drag(e));
    surface.addEventListener("pointerup", (e) => this.up(e));
    surface.addEventListener("pointercancel", () => { this.ptr = null; surface.classList.remove("drar"); });
    surface.addEventListener("wheel", (e) => { e.preventDefault(); const n = performance.now(); if (n - (this.wheelT || 0) < 60) return; this.wheelT = n; this.relocate(0, -Math.sign(e.deltaY) * Math.min(0.4, Math.abs(e.deltaY) / 250)); }, { passive: false });
  },
  teardownUi() {
    if (this.partSwap) { this.k.removeEventListener("sg-lage", this.partSwap); this.partSwap = null; }
    for (const e of this.ui || []) e.remove();
    this.panel?.stop(); this.panel = null; this.rad2 = null; this.ui = null; this.sightlineEl = this.mapEl = null; this.surface = this.status = this.to = this.tipsEl = this.tone = null;
  },
  showTips(turnedOn) {
    if (!this.tipsEl) return;
    const P = this.k._sheet, a = this.k.shadowRoot?.activeElement; if (turnedOn && this.tipsEl.hidden) this.tipsFrom = a === this.helpButton ? a : null;
    this.tipsEl.hidden = !turnedOn; this.helpButton.setAttribute("aria-expanded", String(turnedOn));
    if (turnedOn) { P?.step?.("help", { open: () => !!this.tipsEl && !this.tipsEl.hidden, close: () => this.showTips(false) }); P?.history?.entry(); this.tipsEl.querySelector("h3").focus(); } else (this.tipsFrom || this.surface).focus();
  },


  tangentName(e) { return ({ ArrowUp: "w", ArrowDown: "s", ArrowLeft: "q", ArrowRight: "e" })[e.key] || e.key.toLowerCase(); },
  tangentDownward(e) {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (this.tipsEl && !this.tipsEl.hidden) this.showTips(false); else this.of(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "PageUp" || e.key === "PageDown") { e.preventDefault(); this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch + (e.key === "PageUp" ? 0.15 : -0.15))); this.camera(); return; }
    const t = this.tangentName(e);
    if (t === "f" || t === "l") {
      e.preventDefault(); if (e.repeat) return;
      if (t === "l") return this.nextLampItem();
      this.aimAt(); if (this.sightlineE) this.toggle(this.sightlineE); else if (!this.panel?.main()) this.said("No lamp in view. Press L to look at the next lamp.");
      return;
    }
    if (!"wasdqe".includes(t) || t.length !== 1) return;
    e.preventDefault(); this.quick = e.shiftKey; this.roadL = null;
    if (!this.keypad.has(t)) { this.keypad.add(t); this.latest = 0; this.k._drawNow(); }
  },
  downward(e) {
    if (e.button > 0) return;
    this.surface.setPointerCapture(e.pointerId); this.surface.focus({ preventScroll: true });
    this.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), dragged: false };
  },
  drag(e) {
    const p = this.ptr; if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (!p.dragged && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) { p.dragged = true; this.surface.classList.add("drar"); }
    if (!p.dragged) return; this.turnTo = null; this.arrive = false;
    const s = 2.2 / Math.max(300, this.surface.clientHeight);
    this.yaw += dx * s; this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch + dy * s));
    this.camera(); this.k._drawNow();
  },
  up(e) {
    const p = this.ptr; this.ptr = null; this.surface.classList.remove("drar"); if (!p || p.id !== e.pointerId) return;
    if (!p.dragged && performance.now() - p.t < 700) this.press(e.clientX, e.clientY);
  },
  press(cx, cy) {
    const k = this.k, r = this.surface.getBoundingClientRect();
    const lampItem = k._pickUpEntity({ clientX: cx, clientY: cy }, { light: true, max: LAMP_M, notSling: true });
    if (lampItem) return this.toggle(lampItem);
    const ray = (this.ray ||= new THREE.Raycaster());
    ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), k._cam);
    const goal = k._pickGoal.filter((m) => m.visible && m.parent && m.parent.visible).concat(this.roof ? this.roof.children : []);
    const t = ray.intersectObjects(goal, false)[0];
    if (!t || t.object.parent === this.roof) return this.said("Tap the floor where you want to walk.");
    const p = t.point.clone().addScaledVector(ray.ray.direction, -0.3);
    this.gaTo(p.x, p.z, null, null, this.layerAt(roomAt(k._data.room, p.x, p.z, { y: t.point.y + 0.1 }), t.point.y));
  },
  gaToRoom(id) {
    const inside = (this.k._room || []).find((x) => x.id === id), r = inside || this.places().find((x) => x.id === id); if (!r || !r.box) return;
    const b = r.box; this.gaTo((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, b, rent(r.nameLabel), layerOf(this.network, inside), inside ? null : id, undefined, r.poly); this.arrive = !!this.roadL || this.arrive === "soon";
  },
  // a point far under the floor of the room over it is the ground of a slope, not that room
  layerAt(r, y) { return layerOf(this.network, r && y > (r.y || 0) - 1 ? r : null); },
  // Who asked for a room wants to see it, not the wall the way ended at. Only a small turn is left out.
  lookIn() {
    this.arrive = false;
    if (this.placeGoal) { const dx = this.placeGoal[0] - this.p.x, dz = this.placeGoal[1] - this.p.z; this.placeGoal = null; if (Math.hypot(dx, dz) > 0.3) return Math.atan2(-dx, -dz); }
    const all = this.k._room || [], here = this.roomHere(), name = (r) => rent(r.nameLabel), a = openView(this.network, this.p.x, this.p.z, this.yaw, this.s, here ? all.filter((r) => name(r) === name(here)) : all, shutDoors(this.k, this.floorAt(this.p.x, this.p.z))); if (Math.abs(Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw))) < 0.2) return null; return a; },
  gaTo(x, z, box, nameLabel, level = 0, outdoors = null, radius, poly) {
    this.arrive = false; this.turnTo = null; this.placeGoal = outdoors ? [x, z] : null;
    const N = this.network, start = nearestFree(N, this.p.x, this.p.z, undefined, this.s), aim = nearestReachable(N, reachable(N, start), x, z, box, radius, level, poly);
    let l = aim < 0 ? null : road(N, start, aim); if (l && outdoors) l = toTheEdge(N, l, box, (u, v) => !roomAt(this.k._data && this.k._data.room, u, v, { storey: N.ground0 }) && (this.placeAt(u, v) || {}).id === outdoors);
    if (this.to) this.to.value = "";
    if (!l) return this.said(nameLabel ? say("Cannot find a way to {a} from here.", { a: nameLabel }) : say("You cannot walk there from here."));
    const roadL = even(N, l), goal = l.length ? l[l.length - 1] : aim;
    if (nameLabel) this.said(say("Goes to {a} …", { a: nameLabel }));
    if (this.k._withoutMotion() || !roadL.length) {
      this.arrive = "soon";
      const [mx, mz] = middle(N, goal), last = roadL.length > 1 ? roadL[roadL.length - 2] : [this.p.x, this.p.z];
      this.fade(() => { this.yaw = Math.atan2(-(mx - last[0]), -(mz - last[1])) || this.yaw; this.p = { x: mx, z: mz }; this.s = Math.floor(goal / N.P); this.y = this.floorAt(mx, mz) + EYES[this.eyes][0]; if (this.arrive) this.yaw = this.lookIn() ?? this.yaw; this.camera(); this.roomCheck(true); });
      return;
    }
    this.roadL = roadL; this.pace = tripSpeed(this.p.x, this.p.z, roadL); this.latest = 0; this.k._drawNow();
  },
  fade(f) {
    const t = this.tone, k = this.k;
    if (!t) { f(); return; }
    t.style.opacity = "1";
    setTimeout(() => { if (!this.turnedOn) return; f(); k._drawNow(); requestAnimationFrame(() => { if (this.tone) this.tone.style.opacity = "0"; }); }, 190);
  },

  places() {
    const d = this.k._data; if (this.placesOf !== d) { this.placesOf = d; this.placeList = outdoorPlaces(d, (t) => tr(this.k._hass, t)); }
    return this.placeList;
  },
  placeAt(x, z) { return this.places().find((u) => x >= u.box[0] && x <= u.box[2] && z >= u.box[1] && z <= u.box[3]) || null; },



  controllable(e) {
    const k = this.k; if (!e || k.profileAllows(e)) return e || null;
    for (const r of roomsLit(k)) for (const g of r.light || []) {
      const a = k._stat(g), m = a && a.attributes && a.attributes.entity_id;
      if (k.profileAllows(g) && a && ((Array.isArray(m) && m.includes(e)) || e.replace(/_\d+$/, "") === g)) return g;
    }
    return null;
  },
  gaze() { return [this.p.x, this.p.z, this.yaw, this.pitch].map((q) => q.toFixed(3)).join(); },
  aimAtSoon() { if (!this.sightlineT) this.sightlineT = setTimeout(() => { this.sightlineT = 0; if (this.turnedOn) this.aimAt(); }, 200); },
  aimAt() {
    this.aimLamp(); const P = this.panel, was = this.sightlineE; if (!P) return; P.aim();
    if (!was || was.startsWith("light.") || !P.q) return;
    this.sightlineE = null; const b = this.sightlineEl, f = b.matches(":focus"); b.hidden = true; if (f) this.surface.focus(); P.aim();   // the panel has the button for it, and one F is enough
  },
  aimLamp() {
    const k = this.k, b = this.sightlineEl; if (!b) return;
    const r = k._canvas.getBoundingClientRect();
    let e = inReach(k,{clientX:r.left+r.width/2,clientY:r.top+r.height/2},LAMP_M);
    e = this.controllable(e); const s = e && k._stat(e);
    if (!s || s.state === "unavailable" || s.state === "unknown" || !k.profileAllows(e) || k._control.timeTravel()) e = null;
    this.sightlineE = e;
    if (!e) { if (!b.hidden) { const f = b.matches(":focus"); b.hidden = true; if (f) this.surface.focus(); } return; }
    const n = k._name(e), on = k._on(e), t = !e.startsWith("light.") ? say("Open {a}", {a:n}) : /lamp|ljus|led|spot|belys|lykt|strålk|light/i.test(n) ? (on ? say("Turn off {n}", { n }) : say("Turn on {n}", { n })) : on ? say("Turn off the light {n}", { n }) : say("Turn on the light {n}", { n });
    if (b.dataset.t !== t) { b.dataset.t = t; b.innerHTML = `${esc(t)}<kbd aria-hidden="true">F</kbd>`; }
    b.hidden = false;
  },
  toggle(e) {
    e = this.controllable(e) || e; if (secret(this.k, e)) return this.said(hushText());   // it was in view before the guests came
    const k = this.k, s = k._stat(e), n = k._name(e);
    if (k._control.timeTravel()) return this.said("You are viewing another time. Exit and press Now to control lamps.");
    if ((k._fn && k._fn.only()) || !k.profileAllows(e)) return this.said(say("You cannot control {a} here.", { a: n }));
    if (!s || s.state === "unavailable" || s.state === "unknown") return this.said(say("{a} is not responding right now.", { a: n }));
    if (!e.startsWith("light.")) {
      if (/^(cover|lock)\./.test(e)) return k._control.press(e);
      return k._control.open(e);
    }
    const now = performance.now();
    if ((this.waiting && this.waiting.e === e) || (this.toggled && this.toggled.e === e && now - this.toggled.t < 700)) return;
    this.toggled = { e, t: now };
    const turnedOn = !k._on(e);
    this.said(say(turnedOn ? "Turning on {n} …" : "Turning off {n} …", { n }));
    this.waiting = { e, turnedOn, n }; clearTimeout(this.waitT);
    this.waitT = setTimeout(() => { if (this.turnedOn && this.waiting) { this.said(say("{a} did not respond.", { a: this.waiting.n })); this.waiting = null; } }, REPLY_MS);
    k._call("light", turnedOn ? "turn_on" : "turn_off", e);
    this.reply();
  },
  reply() {
    const v = this.waiting; if (!v || this.k._on(v.e) !== v.turnedOn) return;
    this.waiting = null; clearTimeout(this.waitT);
    this.said(say(v.turnedOn ? "{n} is on." : "{n} is off.", { n: v.n })); this.aimAtSoon();
  },

  nextLampItem() {
    const k = this.k, rn = (q) => (q ? rent(q.nameLabel) : null), here = this.roomHere(), hasKey = rn(here), l = []; k._lampInit();
    for (const [e0, L] of [...k._lampM, ...k._lampFm]) {
      const e = (L.spot && L.spot.ent) || L.base || this.controllable(e0) || e0, m = L.meshes[0], s = k._stat(e); if (l.some((q) => q.e === e)) continue;
      if (!m || (!m.visible && !L.outdoor) || !e.startsWith("light.") || !s || s.state === "unavailable" || s.state === "unknown" || !k.profileAllows(e)) continue;
      let c = L.c0;
      if (L.outdoor) {
        const P = m.isPoints ? m.geometry.attributes.position : null, pts = P ? Array.from({ length: P.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(P, i)) : m.children.map((q) => q.position);
        const of = (q) => Math.hypot(q.x + m.position.x - this.p.x, q.z + m.position.z - this.p.z);
        if (pts.length) c = pts.reduce((a, q) => (of(q) < of(a) ? q : a));
      }
      const x = c.x + m.position.x, y = c.y + m.position.y, z = c.z + m.position.z, d = Math.hypot(x - this.p.x, y - this.y, z - this.p.z);
      const there = k._roomAt(x, z, y); if (d > LAMP_M || rn(there) !== hasKey || (here && there && (here.storey || 0) !== (there.storey || 0))) continue;
      l.push({ e, yaw: Math.atan2(-(x - this.p.x), -(z - this.p.z)), pitch: Math.atan2(y - this.y, Math.hypot(x - this.p.x, z - this.p.z)) });
    }
    if (!l.length) return this.said("No lamp to control here.");
    l.sort((a, b) => b.yaw - a.yaw);
    const i = l.findIndex((q) => q.e === this.lampLater), q = l[(i + 1) % l.length];
    this.lampLater = q.e; this.roadL = null; this.turnTo = null; this.yaw = q.yaw; this.pitch = Math.max(-1.2, Math.min(1.2, q.pitch)); this.lGoal = { e: q.e, v: this.gaze() }; this.camera(); k._cam.updateMatrixWorld();
    this.said(say(k._on(q.e) ? "{n}, on. F turns it off." : "{n}, off. F turns it on.", { n: k._name(q.e) }));
  },



  mapWindowPane() {
    const b = (this.k._data.room || []).map((r) => r.box).filter(Boolean);
    if (!this.mapF) {
      const [a, c, e, f] = b.length ? [Math.min(...b.map((q) => q[0])), Math.min(...b.map((q) => q[1])), Math.max(...b.map((q) => q[2])), Math.max(...b.map((q) => q[3]))] : [this.p.x - 10, this.p.z - 10, this.p.x + 10, this.p.z + 10];
      const s = Math.min(40, Math.max(e - a, f - c) + 2);
      this.mapHome = { x: (a + e) / 2, z: (c + f) / 2, s }; this.mapF = { ...this.mapHome };
    }
    const h = this.mapHome, m = h.s / 2 - 3, F = this.mapF;
    F.x = Math.max(this.p.x - m, Math.min(this.p.x + m, h.x)); F.z = Math.max(this.p.z - m, Math.min(this.p.z + m, h.z)); F.s = h.s;
    return F;
  },
  drawMap() {
    const el = this.mapEl, k = this.k; this.mapIsDrawn = false; if (!el || el.hidden) return;
    drawFloor(this);
    const v = Math.atan2(-Math.cos(this.yaw), -Math.sin(this.yaw));
    const what = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"][Math.round(((v + Math.PI / 2 + 4 * Math.PI) % (2 * Math.PI)) / (Math.PI / 4)) % 8];
    const nameLabel = tr(k._hass, "Map. {a}, you are looking {b}.", { a: this.varText(this.roomHere()), b: tr(k._hass, what) });
    if (el.getAttribute("aria-label") !== nameLabel) el.setAttribute("aria-label", nameLabel);
  },
  mapPress(e) {
    const r = this.mapEl.getBoundingClientRect(), F = this.mapWindowPane();
    const x = ((e.clientX - r.left) / r.width - 0.5) * F.s + F.x, z = ((e.clientY - r.top) / r.height - 0.5) * F.s + F.z;
    this.surface.focus({ preventScroll: true }); this.gaTo(x, z, null, null, this.s, null, Infinity);
  },

  said(t) { if (this.status) { this.status.textContent = t; this.statusTime = performance.now(); } },

  /* The room the feet are in: on a stair the floor above begins just below its top. */
  roomHere() { return this.k._roomAt(this.p.x, this.p.z, this.floorAt(this.p.x, this.p.z)); },
  /* fn/indoor-camera.js lays every ceiling at the height of the lowest floor. Upstairs it follows the room, and over a stair the opening is left open. */
  ceilings() {
    const k = this.k, N = this.network; if (N.levels < 2 || !this.roof) return;
    this.roof.children.forEach((m) => {
      const { room: r, ring, level } = m.userData, s = levelOf(N, r), b = r.box;
      if ((s || N.ground0) && !ring) m.position.y = ceilingY(k._data, r) - 0.005;
      for (let x = b[0] + CELL / 2; x < b[2] && m.visible; x += CELL) for (let z = b[1] + CELL / 2; z < b[3]; z += CELL) if (N.up[kAt(N, x, z, s)] && (!ring || level && inRing(ring, x, z))) { m.visible = false; break; }
    });
  },
  floorAt(x, z) { const k = kAt(this.network, x, z, this.s); return k < 0 ? this.network.ground : this.network.floor[k]; },

  relocate(sid, forward) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const dx = -s * forward + c * sid, dz = -c * forward - s * sid;
    return this.step(dx, dz);
  },
  step(dx, dz) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (CELL / 2)));
    let gick = false;
    for (let i = 0; i < n; i++) if (this.substep(dx / n, dz / n)) gick = true; else break;
    if (gick) { this.camera(); this.roomCheck(); this.k._drawNow(); }
    return gick;
  },
  substep(dx, dz) {
    const N = this.network, a = kAt(N, this.p.x, this.p.z, this.s);
    const on = a < 0 ? [a] : [a, ...across(N, a)], was = this.s;
    for (const slide of [false, true]) for (const b of on) { this.s = b < 0 ? was : Math.floor(b / N.P); if (this.substepOn(b, dx, dz, slide)) return true; }   // straight on, also off the stair on the other floor, before along the wall
    this.s = was; return false;
  },
  substepOn(a, dx, dz, slide) {
    const N = this.network;
    const ok = (x, z) => { const b = kAt(N, x, z, this.s); return b >= 0 && (b === a || (free(N, b) && (a < 0 || Math.abs(N.floor[a] - N.floor[b]) <= STEP))); };
    let gick = false;
    if (!slide) { if (ok(this.p.x + dx, this.p.z + dz)) { this.p.x += dx; this.p.z += dz; gick = true; } }
    else if (dx && ok(this.p.x + dx, this.p.z)) { this.p.x += dx; gick = true; }
    else if (dz && ok(this.p.x, this.p.z + dz)) { this.p.z += dz; gick = true; }
    return gick;
  },


  instant(now) {
    if (!this.turnedOn) return;
    if (this.mapIsDrawn) this.drawMap();
    this.panel?.place();
    const dt = this.latest ? Math.min(0.1, (now - this.latest) / 1000) : 0; this.latest = now;
    let more = false;
    const T = this.keypad;
    if (T && T.size) {
      this.turnTo = null; this.arrive = false;
      const v = (this.quick ? QUICK : SPEED) * dt;
      if (T.has("q")) this.yaw += 1.6 * dt; if (T.has("e")) this.yaw -= 1.6 * dt;
      const forward = (T.has("w") ? 1 : 0) - (T.has("s") ? 1 : 0), sid = (T.has("d") ? 1 : 0) - (T.has("a") ? 1 : 0);
      if (forward || sid) this.relocate(sid * v * 0.8, forward * v); else this.camera();
      more = true;
    } else if (this.roadL && this.roadL.length) {
      const [mx, mz, level] = this.roadL[0]; if (level != null) this.s = level;
      const dx = mx - this.p.x, dz = mz - this.p.z, L = Math.hypot(dx, dz), v = (this.pace || SPEED * 1.2) * dt;
      const goal = Math.atan2(-dx, -dz); let d = goal - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 5); this.pitch += (-0.05 - this.pitch) * Math.min(1, dt * 3);
      if (L <= v) { this.p.x = mx; this.p.z = mz; this.roadL.shift(); } else { this.p.x += dx / L * v; this.p.z += dz / L * v; }
      this.camera(); this.roomCheck();
      if (!this.roadL.length) { this.roadL = null; this.roomCheck(true); if (this.arrive) { this.turnTo = this.lookIn(); more = this.turnTo != null; } } else more = true;
    } else if (this.turnTo != null) {
      const d = Math.atan2(Math.sin(this.turnTo - this.yaw), Math.cos(this.turnTo - this.yaw));
      if (Math.abs(d) < 0.01) this.turnTo = null; else { this.yaw += d * Math.min(1, dt * 4); more = true; }
      this.camera();
    }
    const yGoal = this.floorAt(this.p.x, this.p.z) + EYES[this.eyes][0];
    if (Math.abs(yGoal - this.y) > 0.005) { this.y += (yGoal - this.y) * Math.min(1, dt ? dt * 8 : 1); this.camera(); more = true; }
    if (more) this.k._drawNow();
  },
  camera() {
    const k = this.k, cp = Math.cos(this.pitch);
    const f = new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
    k._cam.position.set(this.p.x, this.y, this.p.z);
    k._controls.target.copy(k._cam.position).add(f);
    k._cam.lookAt(k._controls.target);
    this.mapIsDrawn = true; this.aimAtSoon(); k._drawNow();
  },

  roomCheck(force) {
    const k = this.k, r = this.roomHere();
    this.inside.light(this.p.x, this.p.z, force); if ((this.s || this.network.ground0) && k._gaNear) k._gaNear.y = this.floorAt(this.p.x, this.p.z) + 1.5;

    if (this.network.ground0 && k._storeys) k._storeys.clip.dig(r || this.s !== this.network.ground0 ? "in" : this.floorAt(this.p.x, this.p.z) < this.network.ground - 1 ? "out" : false);   // the lawn does not go through the rooms of a cellar, also seen from the low side of a slope, but on the high side it reaches the wall

    const u = r ? null : this.placeAt(this.p.x, this.p.z);
    if (!r && !u && this.floorAt(this.p.x, this.p.z) > -0.05 && this.roomId) { if (force) this.said(this.roomText((k._room || []).find((q) => q.id === this.roomId))); return; }
    const id = r ? r.id : null, pid = u ? u.id : null;
    if (id === this.roomId && pid === this.placeId && !force) return;
    const sameText = !force && this.varText(r) === this.varLater;
    this.roomId = id; this.placeId = pid; this.mapIsDrawn = true; this.varLater = this.varText(r);
    if (sameText) return;
    this.said(this.roomText(r));
  },
  varText(r) { const h = this.k._hass; if (r) return tr(h, "You are in {a}", { a: tr(h, rent(r.nameLabel)) }); const u = this.placeAt(this.p.x, this.p.z); return u ? (u.var ? tr(h, "You are {a}", { a: tr(h, u.var) }) : tr(h, "You are at {a}", { a: tr(h, rent(u.nameLabel)) })) : tr(h, "You are outside"); },
  roomText(r) {
    const k = this.k;
    let t = this.varText(r);
    if (!r) {
      const v = cardWeather(k, k._hass), w = v && k._stat(v), g = w ? tempHome(k._hass, w, w.attributes && w.attributes.temperature) : NaN;
      return t + (Number.isFinite(g) ? " · " + tempWords(k._hass, tr(k._hass, "{g} °C outside", { g: number(g) })) : "") + ".";
    }
    const g = ((k._data && k._data.roomGroups) || []).find((q) => q.room.includes(r.id));
    const ts = g && g.temp && k._stat(g.temp);
    if (ts && ts.state !== "unavailable" && ts.state !== "unknown" && Number.isFinite(+ts.state)) t += ` · ${number(tempHome(k._hass, ts))} ${tempUnit(k._hass)}`;
    const light = (roomsLit(k).find((q) => q.id === r.id) || r).light || [];
    if (light.length) { const n = light.filter((e) => k._on(e)).length; t += " · " + (n ? tr(k._hass, light.length === 1 ? "{n} of 1 light on" : "{n} of {m} lights on", { n, m: light.length }) : tr(k._hass, "the lights are off")); }
    return t + ".";
  },
  update() {
    if (!this.turnedOn || !this.status) return;
    this.reply();
    const k0 = this.k, s = roomsLit(k0).map((r) => (r.light || []).some((e) => k0._on(e)) ? 1 : 0).join("") + (this.sightlineE ? (k0._stat(this.sightlineE) || {}).state : "");
    if (s !== this.lightSig) { this.lightSig = s; this.aimAtSoon(); this.mapIsDrawn = true; k0._drawNow(); }
    if (this.roadL || this.waiting || performance.now() - (this.statusTime || 0) < 4000) return;
    const t = this.roomText(this.roomHere());
    if (t !== this.status.textContent) this.status.textContent = t;
  },
};
