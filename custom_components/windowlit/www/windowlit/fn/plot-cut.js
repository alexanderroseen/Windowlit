/* The plot as a piece cut out of the ground: turf on top and soil down the sides, where no neighbourhood is shown. With the neighbourhood on, the ground goes on as far as one sees.
   One mesh, one small texture that is worked out here, and the wide ground is not drawn meanwhile: no picture costs more than before. */
import { THREE } from "../overview.js";
import { along, within } from "./ground-height.js";

const DEEP = 2.1, TURF = 0.1, TILE = 4, REACH = 1, W = 256, H = 128;   // metres: how deep the piece is, the turf, one turn of the texture, and how far outside the boundary something may lie
const LAYERS = [[0, 74, 55, 38], [0.4, 92, 70, 50], [0.5, 133, 122, 107], [0.64, 117, 107, 96], [0.72, 90, 83, 75], [1, 58, 53, 48]];   // from the turf down: topsoil, a stony layer, clay

function toEdge(x, z, ring) {
  let best = Infinity;
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  });
  return best;
}
/** The boundary to cut along, or null: a flat, a home without a drawn boundary, or one where a room or a surface on the ground lies outside it and would hang in the air. */
export function cutLine(d) {
  const ring = d?.plotBoundary; if (d?.type === "apartment" || !Array.isArray(ring) || ring.length < 3 || !ring.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))) return null;
  const out = (x, z) => !within(x, z, ring) && toEdge(x, z, ring) > REACH;
  for (const { box: b } of d.room || []) if (b && (out(b[0], b[1]) || out(b[2], b[1]) || out(b[2], b[3]) || out(b[0], b[3]))) return null;
  for (const o of d.object || []) if (/^mark_/.test(o.n)) for (const { p } of o.d || []) for (let i = 0; i + 2 < (p || []).length; i += 3) if (out(p[i] / 100, p[i + 2] / 100)) return null;
  return ring;
}
function soil() {
  const px = new Uint8Array(W * H * 4); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < H; y++) {
    const s = 1 - y / (H - 1), n = Math.max(1, LAYERS.findIndex((l) => l[0] >= s)), a = LAYERS[n - 1], b = LAYERS[n], t = (s - a[0]) / (b[0] - a[0]);
    for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, g = 0.94 + 0.12 * rnd(); for (let c = 0; c < 3; c++) px[i + c] = (a[c + 1] + (b[c + 1] - a[c + 1]) * t) * g; px[i + 3] = 255; }
  }
  for (let k = 0; k < 230; k++) {   // stones, most and largest in the stony layer
    const cx = rnd() * W, s = rnd(), stony = s > 0.42 && s < 0.7, cy = (1 - s) * H, rx = (stony ? 1.5 : 0.7) + rnd() * (stony ? 4 : 1.4), ry = rx * (0.5 + 0.3 * rnd()), f = rnd() < 0.5 ? 1.22 : 0.76;
    for (let y = Math.max(0, Math.ceil(cy - ry)); y <= Math.min(H - 1, cy + ry); y++) for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1) continue; const i = (y * W + (x + W) % W) * 4; for (let c = 0; c < 3; c++) px[i + c] = Math.min(255, px[i + c] * f);
    }
  }
  const t = new THREE.DataTexture(px, W, H); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** The sides of the piece. level: the height of the ground at the house. */
export function plotCut(d, level) {
  let ring = cutLine(d); if (!ring) return null;
  if (ring.reduce((s, [x, z], i) => { const [a, b] = ring[(i + 1) % ring.length]; return s + x * b - a * z; }, 0) < 0) ring = ring.slice().reverse();   // the outside is the front
  const edge = along(d, ring, { closed: true }), floor = Math.min(...(d.room || []).map((r) => (Number.isFinite(r.y) ? r.y : 0)), level), low = Math.min(level + Math.min(0, ...edge.map((p) => p[2])) - DEEP, floor - 0.4);
  const pos = [], uv = [], nor = [], idx = []; let run = 0;
  edge.forEach(([x, z, h], i) => {
    const [a, b, g] = edge[(i + 1) % edge.length], l = Math.hypot(a - x, b - z); if (l < 0.001) return;
    const n = pos.length / 3, nx = (b - z) / l, nz = -(a - x) / l;
    for (const [px, pz, up, s] of [[x, z, level + h, run], [a, b, level + g, run + l]]) {
      for (const [y, v] of [[up, 0.98], [up - TURF, 0.98], [up - TURF, 0.98], [low, 0.02]]) { pos.push(px, y, pz); uv.push(s / TILE, v); nor.push(nx, 0, nz); }
    }
    idx.push(n, n + 4, n + 1, n + 4, n + 5, n + 1, n + 2, n + 6, n + 3, n + 6, n + 7, n + 3); run += l;
  });
  const geo = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute;
  geo.setAttribute("position", new F(pos, 3)); geo.setAttribute("normal", new F(nor, 3)); geo.setAttribute("uv", new F(uv, 2)); geo.setAttribute("color", new F(new Array(pos.length).fill(1), 3)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: soil(), vertexColors: true }));
  m.name = "scen_plot_cut"; m.raycast = () => {}; m.visible = false; return m;
}
/** The turf follows the lawn, also under snow. The texture lies under it, so its colour is divided away. */
export function paintTurf(m, colour) {
  const key = colour.getHexString(); if (!m || m.userData.turf === key) return; m.userData.turf = key;
  const top = new THREE.Color(74 / 255, 55 / 255, 38 / 255).convertSRGBToLinear(), c = m.geometry.attributes.color;
  for (let i = 0; i < c.count; i++) if (i % 4 < 2) c.setXYZ(i, 0.8 * colour.r / top.r, 0.8 * colour.g / top.g, 0.8 * colour.b / top.b);
  c.needsUpdate = true;
}
/** Is the piece what is shown now? Not where the ground has to go on: with the neighbourhood or its streets, in the plan from above, on a walk, in the screensaver, in the saved pictures, with the storeys apart or in a theme that draws a ground of its own. */
export const isCut = (k, streets) => !streets && !k._fn?.active?.("surroundings") && !k._plan2d && !k._view2d && !k._gaOn && !k._rest?.idling && k._lookPause == null && !k._pictureMoon && !k._lookOn && !k._storeys?.apart;
