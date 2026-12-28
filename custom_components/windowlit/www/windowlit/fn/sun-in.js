

import { direction, esc, THREE, kl } from "../overview.js";
import { say } from "./lang.js";
import { midnight } from "./night-hours.js";
import { obstacle, isObscured } from "./rays.js";
import { sunMode, compassPoint } from "./sun.js";

const STEP = 10, JOINT = 30, MIN_HEIGHT = 2, PKT_MAX = 16, HEIGHTS = [0.3, 0.9, 1.5];
const lengthM = (min) => (min < 60 ? say("{n} min", { n: min }) : min % 60 ? say("{a} h {b} min", { a: Math.floor(min / 60), b: min % 60 }) : say("{n} h", { n: min / 60 }));

const inside = (x, z, P) => { let i = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if ((P[a][1] > z) !== (P[b][1] > z) && x < (P[b][0] - P[a][0]) * (z - P[a][1]) / (P[b][1] - P[a][1]) + P[a][0]) i = !i; return i; };
function points(r) {
  const [x0, z0, x1, z1] = r.box, nx = Math.max(1, Math.min(4, Math.round((x1 - x0) / 1.2))), nz = Math.max(1, Math.min(4, Math.round((z1 - z0) / 1.2))), out = [];
  const P = polyOf(r);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = x0 + (i + 0.5) * (x1 - x0) / nx, z = z0 + (j + 0.5) * (z1 - z0) / nz;
    if (!P || inside(x, z, P)) out.push([x, z]);
  }
  return out.slice(0, PKT_MAX).flatMap(([x, z]) => HEIGHTS.map((h) => new THREE.Vector3(x, (r.y || 0) + h, z)));
}

function underRoof(p, d, box, roof) {
  let s = Infinity;
  if (d.x > 1e-6) s = Math.min(s, (box[2] + 0.35 - p.x) / d.x); else if (d.x < -1e-6) s = Math.min(s, (box[0] - 0.35 - p.x) / d.x);
  if (d.z > 1e-6) s = Math.min(s, (box[3] + 0.35 - p.z) / d.z); else if (d.z < -1e-6) s = Math.min(s, (box[1] - 0.35 - p.z) / d.z);
  return p.y + s * d.y < roof;
}

const polyOf = (r) => (Array.isArray(r.poly) && r.poly.length > 2 && Array.isArray(r.poly[0]) ? r.poly : null);
const iRoom = (x, z, r) => { const P = polyOf(r), b = r.box; return P ? inside(x, z, P) : x > b[0] && x < b[2] && z > b[1] && z < b[3]; };
const aboveOf = (k, r) => (k._room || []).filter((q) => q.box && (q.y || 0) > (r.y || 0) + 1);
const underFloor = (p, d, above) => d.y > 1e-6 && above.some((q) => { const s = (q.y - p.y) / d.y; return iRoom(p.x + d.x * s, p.z + d.z * s, q); });

const when = (p, d, r, o) => {
  if (o.lgh && !underRoof(p, d, r.box, (r.y || 0) + o.th - 0.05)) return false;
  if (underFloor(p, d, o.above)) return false;
  o.ray.set(p, d); return !isObscured(o.occ, o.ray, 0.05);
};
/** How high the light comes in from: the ceiling of the room, or the top of a window that goes up through the floor above it. */
const ceilingIn = (k, r, usual) => Math.max(r.ceilHeight || usual, ...(r.windowPane || []).flatMap((n) => (k._meshPerName && k._meshPerName[n]) || []).map((m) => { const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox.max.y + 0.05 - (r.y || 0); }));
const underlay = (k) => ({ occ: obstacle(k), lgh: !!(k._isLgh && k._isLgh()), th: k._data.ceilHeight || 2.4, ray: new THREE.Ray() });
const innerRoom = (k) => (k._room || []).filter((r) => r.box && !r.outdoor && r.type !== "balcony");
const againstTheSun = (k, s) => { const [rx, rz] = direction(k, s.az), c = Math.cos(s.elev * Math.PI / 180); return new THREE.Vector3(rx * c, Math.sin(s.elev * Math.PI / 180), rz * c); };

export async function sunITheRooms(k, day, geo, waiting) {
  const t0 = new Date(midnight(day));   // the day that sun.js names above the list
  const times = [];
  for (let m = 0; m < 1440; m += STEP) {
    const t = new Date(t0.getTime() + m * 60000), s = sunMode(t, geo.lat, geo.lon);
    if (s.elev < MIN_HEIGHT) continue;
    times.push({ m, az: s.az, d: againstTheSun(k, s) });
  }
  const res = [], u = underlay(k);
  let time = performance.now();
  for (const r of innerRoom(k)) {
    const pts = points(r), sun = [], o = { ...u, th: u.lgh ? ceilingIn(k, r, u.th) : u.th, above: aboveOf(k, r) };
    for (const t of times) {
      if (pts.some((p) => when(p, t.d, r, o))) sun.push(t);
      if (performance.now() - time > 12) { if (!(await waiting())) return null; time = performance.now(); }
    }

    const per = [];
    for (const t of sun) { const s = per[per.length - 1]; if (s && t.m - s.end <= JOINT) { s.end = t.m; s.az.push(t.az); } else per.push({ start: t.m, end: t.m, az: [t.az] }); }
    res.push({ id: r.id, nameLabel: r.nameLabel || r.id, per: per.map((p) => ({ start: new Date(t0.getTime() + p.start * 60000), end: new Date(t0.getTime() + (p.end + STEP) * 60000), from: compassPoint(p.az[Math.floor(p.az.length / 2)]) })) });
  }
  return res;
}

export function sunHtml(res, now) {
  const including = res.filter((r) => r.per.length).sort((a, b) => a.per[0].start - b.per[0].start), without = res.filter((r) => !r.per.length);
  const rad = (r) => {
    const tot = r.per.reduce((s, p) => s + Math.round((p.end - p.start) / 60000), 0), nowSun = r.per.some((p) => now >= p.start && now < p.end);
    const times = r.per.map((p) => `${kl(+p.start)}–${kl(+p.end)} <span class="ovs">${say("from {a}", { a: say(p.from) })}</span>`).join(", ");
    return `<li><b>${esc(r.nameLabel)}</b>${nowSun ? ` <span class="solnu">${say("sun now")}</span>` : ""}<br>${times} <span class="ovs">· ${lengthM(tot)}</span></li>`;
  };
  return (including.length ? `<ul class="solin">${including.map(rad).join("")}</ul>` : `<p>${say("No room gets direct sun through the windows this day.")}</p>`) +
    (without.length ? `<p class="ovs">${say("No direct sun: {a}.", { a: without.map((r) => esc(r.nameLabel)).join(", ") })}</p>` : "");
}

const CELL = 0.2;
export async function sunOnTheFloor(k, t, geo, waiting) {
  const s = sunMode(t, geo.lat, geo.lon), out = [];
  if (s.elev < MIN_HEIGHT) return out;
  const d = againstTheSun(k, s), u = underlay(k), p = new THREE.Vector3();
  let time = performance.now();
  for (const r of innerRoom(k)) {
    const [x0, z0, x1, z1] = r.box, nx = Math.max(1, Math.round((x1 - x0) / CELL)), nz = Math.max(1, Math.round((z1 - z0) / CELL)), dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
    const o = { ...u, th: u.lgh ? ceilingIn(k, r, u.th) : u.th, above: aboveOf(k, r) }, cells = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      p.set(x0 + (i + 0.5) * dx, (r.y || 0) + 0.06, z0 + (j + 0.5) * dz);
      if (iRoom(p.x, p.z, r) && when(p, d, r, o)) cells.push([i, j]);
      if (performance.now() - time > 12) { if (!(await waiting())) return null; time = performance.now(); }
    }
    if (cells.length) out.push({ id: r.id, nameLabel: r.nameLabel || r.id, floor: r.floor, y: r.y || 0, x0, z0, dx, dz, surface: cells.length * dx * dz, cells });
  }
  return out.sort((a, b) => b.surface - a.surface);
}

export function drawFloor(k, res) {
  return res.map((r) => {
    const g = new THREE.Group(), pos = [], edge = [], hasKey = new Set(r.cells.map(([i, j]) => i + "," + j)), floor = ((k._meshPerName || {})[r.floor || "golv_" + r.id] || [])[0];
    let y = r.y + 0.04;
    if (floor) { if (!floor.geometry.boundingBox) floor.geometry.computeBoundingBox(); y = floor.geometry.boundingBox.max.y; }
    y += 0.02;
    for (const [i, j] of r.cells) {
      const a = r.x0 + i * r.dx, b = a + r.dx, c = r.z0 + j * r.dz, e = c + r.dz;
      pos.push(a, y, c, a, y, e, b, y, e, a, y, c, b, y, e, b, y, c);
      if (!hasKey.has(i - 1 + "," + j)) edge.push(a, y, c, a, y, e);
      if (!hasKey.has(i + 1 + "," + j)) edge.push(b, y, c, b, y, e);
      if (!hasKey.has(i + "," + (j - 1))) edge.push(a, y, c, b, y, c);
      if (!hasKey.has(i + "," + (j + 1))) edge.push(a, y, e, b, y, e);
    }
    const geo = (l) => new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(l, 3));
    const surface = new THREE.Mesh(geo(pos), new THREE.MeshBasicMaterial({ color: 0xffc93c, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    const line = new THREE.LineSegments(geo(edge), new THREE.LineBasicMaterial({ color: 0x6b3f00, toneMapped: false }));
    surface.renderOrder = 6; line.renderOrder = 7;
    for (const m of [surface, line]) { m.raycast = () => {}; g.add(m); }
    g.name = "sol_golv"; (floor || k._scen).add(g);
    return g;
  });
}

const m2 = (v) => (v < 0.1 ? say("less than 0.1") : v.toLocaleString(globalThis.sgLoc || "sv-SE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })) + " m²";
export function floorHtml(res, t) {
  if (!res.length) return say("<b>{k}:</b> no direct sun on the floors.", { k: kl(t) });
  return `<b>${say("{k}, sun on the floor:", { k: kl(t) })}</b> ${res.map((r) => `${esc(r.nameLabel)} ${m2(r.surface)}`).join(", ")}. <span class="ovs">${say("Yellow on the floor in 3D, visible indoors. Applies in clear weather.")}</span>`;
}
