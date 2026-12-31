/* Light does not stop at a border that nobody can see: between rooms that are open to each other the light of a lit room runs out over FAR metres, on the floor and on the walls.
   How far each point is from each lit room is measured on foot, round the walls and never through them. Rooms that are open to no other are not touched, and cost nothing. */
import { THREE } from "../overview.js";
import { openPlan } from "./room-light-mask.js";
import { glowShare } from "./floor-share.js";

export const FAR = 2.5, STEP = 0.1;   // metres
export const ASIDE = { gray: new THREE.Color(0x3a3631), tint: 0.6, light: 0.7, dim: 0.45 };   // what the other rooms lose when one is chosen
const NEAR = [[1, 0], [1, 1], [0, 1], [-1, 1], [2, 1], [1, 2], [-1, 2], [-2, 1]], WAYS = NEAR.flatMap(([i, j]) => [[i, j], [-i, -j]]);
const inside = (r, x, z) => {
  const [a, b, c, d] = r.box, p = r.poly; if (x < a || x > c || z < b || z > d) return false; if (!p || p.length < 3) return true;
  let odd = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) odd = !odd;
  return odd;
};
const side = (ax, az, bx, bz, x, z) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
const cross = (x, z, X, Z, w) => side(x, z, X, Z, w[0], w[1]) * side(x, z, X, Z, w[2], w[3]) <= 0 && side(w[0], w[1], w[2], w[3], x, z) * side(w[0], w[1], w[2], w[3], X, Z) <= 0;
export const share = (metres) => { const t = Math.max(0, 1 - metres / FAR); return t * t * (3 - 2 * t); };

/** The rooms of one open plan as a grid. */
export class Field {
  constructor(group, lightWalls) {
    this.group = group; const lo = (i) => Math.min(...group.map((r) => r.box[i])), hi = (i) => Math.max(...group.map((r) => r.box[i])), floor = group[0].y || 0;
    this.x0 = lo(0); this.z0 = lo(1); this.nx = Math.max(1, Math.ceil((hi(2) - this.x0) / STEP - 1e-6)); this.nz = Math.max(1, Math.ceil((hi(3) - this.z0) / STEP - 1e-6));
    this.room = new Int16Array(this.nx * this.nz).fill(-1); this.of = new Map(); this.walls = (lightWalls || []).filter((w) => w[4] <= floor + 0.3 && w[5] > floor + 1.2);
    for (let q = 0; q < this.room.length; q++) this.room[q] = group.findIndex((r) => inside(r, this.x(q), this.z(q)));
  }
  x(q) { return this.x0 + (q % this.nx + 0.5) * STEP; }
  z(q) { return this.z0 + (Math.floor(q / this.nx) + 0.5) * STEP; }
  /** Which steps a wall stands in the way of: one bit for each way. Only the cells beside a wall are asked. */
  shut() {
    if (this.stops) return this.stops; const s = (this.stops = new Uint16Array(this.room.length)), { nx, nz } = this;
    for (const w of this.walls) {
      const at = (v, o) => Math.floor((v - o) / STEP), i0 = Math.max(0, at(Math.min(w[0], w[2]), this.x0) - 2), i1 = Math.min(nx - 1, at(Math.max(w[0], w[2]), this.x0) + 2), j0 = Math.max(0, at(Math.min(w[1], w[3]), this.z0) - 2), j1 = Math.min(nz - 1, at(Math.max(w[1], w[3]), this.z0) + 2);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * nx + i, x = this.x(q), z = this.z(q); WAYS.forEach(([a, b], n) => { if (cross(x, z, x + a * STEP, z + b * STEP, w)) s[q] |= 1 << n; }); }
    }
    return s;
  }
  /** How much of the light of a room reaches each cell: 1 in the room itself. */
  from(id) {
    let out = this.of.get(id); if (out) return out;
    const own = this.group.findIndex((r) => r.id === id), { nx, nz, room } = this, stops = this.shut(), far = new Float32Array(room.length).fill(Infinity), rings = Array.from({ length: Math.ceil(FAR / STEP) + 4 }, () => []);
    for (let q = 0; q < room.length; q++) if (room[q] === own) { far[q] = 0; rings[0].push(q); }
    for (let n = 0; n < rings.length; n++) for (const q of rings[n]) {   // a ring grows while it is walked
      if (Math.floor(far[q] / STEP + 1e-4) !== n) continue; const i = q % nx, j = (q - i) / nx;
      WAYS.forEach(([a, b], w) => {
        const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= nx || J >= nz || stops[q] >> w & 1) return;
        const t = J * nx + I, d = far[q] + Math.hypot(a, b) * STEP; if (room[t] < 0 || d >= far[t] - 1e-5 || d > FAR + STEP) return;
        far[t] = d; rings[Math.floor(d / STEP + 1e-4)]?.push(t);
      });
    }
    out = far.map((d) => share(Math.max(0, d - STEP / 2))); this.of.set(id, out); return out;
  }
  /** What the lit rooms give together in every cell. values: room id -> numbers, the same count for all. Where many meet they share, so nothing gets brighter than the rooms themselves. */
  mix(values, n) {
    const out = new Float32Array(this.room.length * n), sum = new Float32Array(this.room.length);
    for (const r of this.group) { const v = values.get(r.id); if (!v) continue; const W = this.from(r.id); for (let q = 0; q < W.length; q++) if (W[q]) { sum[q] += W[q]; for (let c = 0; c < n; c++) out[q * n + c] += W[q] * v[c]; } }
    for (let q = 0; q < sum.length; q++) if (sum[q] > 1) for (let c = 0; c < n; c++) out[q * n + c] /= sum[q];
    return out;
  }
  /** The value at a point in a room, evened out between its cells. Cells of other rooms count too, but not what is behind a wall. */
  at(mixed, n, x, z) {
    const { nx, nz, room } = this, u = Math.min(nx - 1, Math.max(0, (x - this.x0) / STEP - 0.5)), v = Math.min(nz - 1, Math.max(0, (z - this.z0) / STEP - 0.5)), i = Math.floor(u), j = Math.floor(v), out = new Array(n).fill(0); let all = 0;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      if (i + a >= nx || j + b >= nz) continue; const q = (j + b) * nx + i + a, w = (a ? u - i : 1 - u + i) * (b ? v - j : 1 - v + j); if (room[q] < 0 || !(w > 0)) continue;
      if (this.walls.some((s) => cross(x, z, this.x(q), this.z(q), s))) continue; all += w; for (let c = 0; c < n; c++) out[c] += w * mixed[q * n + c];
    }
    return all > 0 ? out.map((s) => s / all) : null;
  }
}

const known = new WeakMap();
/** room id -> its Field, for the rooms that are open to another. Worked out once for a model. */
export function fieldsOf(data, rooms) {
  let of = known.get(data); if (of) return of; known.set(data, (of = new Map()));
  for (const r of rooms) {
    if (!r.box || r.outdoor || of.has(r.id)) continue; const group = openPlan(data, rooms, r).filter((q) => !q.outdoor); if (group.length < 2) continue;
    const f = new Field(group, data.lightWalls); for (const q of group) if (!of.has(q.id)) of.set(q.id, f);
  }
  return of;
}

/** The values as a picture for the shader. Outside the rooms it takes after the nearest cell, so no edge gets darker along a wall. */
function picture(F, mixed) {
  const { nx, nz, room } = F, out = Float32Array.from(mixed); let have = Uint8Array.from(room, (r) => (r < 0 ? 0 : 1));
  for (let turn = 0; turn < 3; turn++) {
    const next = have.slice();
    for (let q = 0; q < room.length; q++) { if (have[q]) continue; const i = q % nx, j = (q - i) / nx, s = [0, 0, 0, 0]; let n = 0;
      for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const I = i + a, J = j + b, t = J * nx + I; if (I < 0 || J < 0 || I >= nx || J >= nz || !have[t]) continue; n++; for (let c = 0; c < 4; c++) s[c] += out[t * 4 + c]; }
      if (n) { next[q] = 1; for (let c = 0; c < 4; c++) out[q * 4 + c] = s[c] / n; } }
    have = next;
  }
  return Uint16Array.from(out, THREE.DataUtils.toHalfFloat);
}

/** The floors of a card. The card says what each floor would have had by itself (own), and this decides where the field is used instead. */
export class FloorFlow {
  constructor(k) {
    this.k = k; this.of = new Map(); this.maps = new Map(); const fields = fieldsOf(k._data, k._room || []);
    for (const g of k._floor || []) { const F = !g.m.transparent && fields.get(g.room.id); if (F) this.of.set(g, this.hook(g, F)); }
  }
  map(F) {
    let t = this.maps.get(F); if (t) return t;
    const tex = new THREE.DataTexture(new Uint16Array(F.nx * F.nz * 4), F.nx, F.nz, THREE.RGBAFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; this.k._textures?.push(tex);
    this.maps.set(F, (t = { tex, key: "", box: new THREE.Vector4(F.x0, F.z0, 1 / (F.nx * STEP), 1 / (F.nz * STEP)) })); return t;
  }
  hook(g, F) {
    const m = g.m, t = this.map(F), u = { wlFlow: { value: t.tex }, wlFlowBox: { value: t.box }, wlFlowOn: { value: new THREE.Vector3() }, wlFlowShare: { value: new THREE.Color(1, 1, 1) }, wlFlowGray: { value: ASIDE.gray } }, before = m.onBeforeCompile, key = m.customProgramCacheKey.call(m);
    m.onBeforeCompile = function (sh, r) {
      before?.call(this, sh, r); if (sh.uniforms.wlFlow) return; Object.assign(sh.uniforms, u);
      sh.vertexShader = "varying vec2 vWlFlow;\nuniform vec4 wlFlowBox;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvWlFlow = ((modelMatrix * vec4(transformed, 1.0)).xz - wlFlowBox.xy) * wlFlowBox.zw;");
      sh.fragmentShader = "varying vec2 vWlFlow;\nuniform sampler2D wlFlow;\nuniform vec3 wlFlowOn, wlFlowShare, wlFlowGray;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
if (wlFlowOn.x > 0.0) { vec4 wlF = texture2D(wlFlow, vWlFlow); float wlTop = max(wlF.r, max(wlF.g, wlF.b)); diffuseColor.rgb *= 1.0 - wlF.a; totalEmissiveRadiance += mix(wlF.rgb * wlFlowShare, wlFlowGray * wlTop, wlFlowOn.y) * wlFlowOn.z; }`);
    };
    m.customProgramCacheKey = () => "flow|" + key; m.needsUpdate = true; return { F, u };
  }
  /** own: [{ g, light: the light of the lamps on a pale floor, i, dim, plain }] for every floor, aside 0..1: how far the others step back for the chosen room. */
  update(own, aside, night, map) {
    const values = new Map(); for (const o of own) if (o.i > 0) { const c = new THREE.Color(o.light); values.set(o.g.room.id, [c.r * o.i, c.g * o.i, c.b * o.i, 1 - o.dim]); }
    for (const [F, t] of this.maps) {
      const key = F.group.map((r) => (values.get(r.id) || []).map((v) => v.toFixed(3)).join()).join("|"); t.lit = F.group.some((r) => values.has(r.id)); if (key === t.key || !t.lit) continue;
      t.key = key; t.tex.image.data = picture(F, F.mix(values, 4)); t.tex.needsUpdate = true;
    }
    for (const o of own) {
      const w = this.of.get(o.g); if (!w) continue; const on = !o.plain && this.maps.get(w.F).lit; w.u.wlFlowOn.value.set(on ? 1 : 0, ASIDE.tint * aside, 1 - ASIDE.light * aside); if (!on) continue;
      const m = o.g.m, b = m.userData.baseColor; if (b) { w.u.wlFlowShare.value.setRGB(...glowShare("#" + b.getHexString(), night, map), THREE.SRGBColorSpace); m.color.copy(b).multiplyScalar(1 - ASIDE.dim * aside); }
      if (o.i > 0) m.emissiveIntensity = 0;   // what an unlit room is marked with stays under the light that reaches it
    }
  }
}
