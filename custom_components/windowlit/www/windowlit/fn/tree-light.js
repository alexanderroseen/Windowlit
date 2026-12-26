// A garden spotlight shines up into the tree or shrub it stands by. The tree is drawn once more on top of itself, with only the light the lamp adds:
// strongest low down and towards the lamp, gone where the beam ends. Nothing is drawn while the lamp is off. Loaded the first time such a lamp is lit.
//   spotsOf(k)                    the garden spotlights of a home: [{ key, ent, p: [x, y, z], dir }], dir in degrees or null
//   nearestTree(p, dir, trees)    the tree a lamp shines on, or null when none stands close enough
import { THREE } from "../overview.js";
import { TYPES } from "./kit.js";

export const REACH = 3, LOW = 0.5;   // metres from the lamp to the crown at most; what is lower than this is not worth a beam
const SPOT = new Set(["lm_outdoorSpot", "groundSpotlight"]);
/** Something that grows outdoors. The shelves of the catalogue are not known in every home, but what grows has leaves or a trunk among its colours, or follows the seasons. */
export const grows = (t) => !!t && t.group === "Outdoor" && (!!t.seasons || Object.keys(t.pal || {}).some((n) => /^(leaf|trunk|needle|bark)/.test(n)));

export function spotsOf(k) {
  const out = [], rows = new Set();
  for (const [ent, L] of k._lampFm || []) {
    if (!L.item || !SPOT.has(L.item.type) || L.waits) continue;
    if (L.row && L.row.p) { rows.add(L.row); const o = L.row.pts ? L.row.pts.position : { x: 0, y: 0, z: 0 }; L.row.p.forEach((q, i) => out.push({ key: `${ent} ${i}`, ent, p: [q[0] + o.x, q[1] + o.y, q[2] + o.z], dir: null })); continue; }
    const c = L.c0, m = L.meshes && L.meshes[0] ? L.meshes[0].position : { x: 0, y: 0, z: 0 };
    out.push({ key: `${ent}#item`, ent, p: [c.x + m.x, c.y + m.y, c.z + m.z], dir: L.item.aimDir ?? null });
  }
  // a lamp in the house file that follows a plant is that plant's spotlight
  (k._outdoor || []).forEach((u, n) => { if (u.follow && !rows.has(u) && u.p) { const o = u.pts ? u.pts.position : { x: 0, y: 0, z: 0 }; u.p.forEach((q, i) => out.push({ key: `row#${n}#${i}`, ent: u.ent[0], p: [q[0] + o.x, q[1] + o.y, q[2] + o.z], dir: null })); } });
  return out;
}

/** trees: [{ box: { min, max } }]. Of two trees equally near, the one the lamp points at. */
export function nearestTree(p, dir, trees) {
  let best = null, least = Infinity;
  for (const t of trees) {
    const { min, max } = t.box; if (max.y - min.y < LOW || max.y < p[1]) continue;
    const dx = Math.max(min.x - p[0], 0, p[0] - max.x), dz = Math.max(min.z - p[2], 0, p[2] - max.z), far = Math.hypot(dx, dz); if (far > REACH) continue;
    const cx = (min.x + max.x) / 2 - p[0], cz = (min.z + max.z) / 2 - p[2], l = Math.hypot(cx, cz);
    const off = dir == null || l < 0.05 ? 0 : 1 - (cx * Math.sin(dir * Math.PI / 180) + cz * Math.cos(dir * Math.PI / 180)) / l, cost = far + l * 0.2 + off;
    if (cost < least) { least = cost; best = t; }
  }
  return best;
}

const WHITE = new THREE.Color(1, 0.9, 0.74), MOST = 0.42;   // MOST: the light added is never more than this, or snow and pale bark would be plain white
/** The colour of the light in the tree. The eye takes warm lamp light for white, and as it is green leaves would swallow it: that light is made paler. A lamp that is set to a colour keeps it. */
export function treeTint(colour, out = new THREE.Color()) {
  const { r, g, b } = colour, hi = Math.max(r, g, b, 1e-6), warm = r >= g && g >= b * 0.8 && g / hi > 0.2;   // from candle light to daylight
  return out.setRGB(r / hi, g / hi, b / hi).lerp(WHITE, warm ? 0.5 : 0.12);
}
const VERT = `varying vec3 vAt; varying vec3 vOwn;
#ifdef OWN_COLOURS
attribute vec3 color;
#endif
void main(){
  vec4 here = vec4(position, 1.0); vOwn = vec3(1.0);
  #ifdef USE_INSTANCING
  here = instanceMatrix * here;
  #endif
  vec4 w = modelMatrix * here; vAt = w.xyz;
  #ifdef OWN_COLOURS
  vOwn = color;
  #endif
  #ifdef USE_INSTANCING_COLOR
  vOwn *= instanceColor;
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = `uniform vec3 lamp, axis, tint, own; uniform float strength, most; varying vec3 vAt; varying vec3 vOwn;
void main(){
  vec3 way = vAt - lamp; float far = length(way); way /= max(far, 0.001);
  vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt))); if (dot(n, cameraPosition - vAt) < 0.0) n = -n;
  float beam = smoothstep(0.45, 0.9, dot(way, axis)), side = 0.6 + 0.4 * max(dot(n, -way), 0.0);
  vec3 c = (own * vOwn * 0.75 + 0.06) * tint * strength * beam * side / (0.8 + far * far * 0.06);
  float hi = max(max(c.r, c.g), max(c.b, 0.0001));   // it levels off towards the most, all three alike: a green light on snow stays green
  gl_FragColor = vec4(c * most * (1.0 - exp(-hi / most)) / hi, 1.0);
  #include <colorspace_fragment>
}`;

const seen = (m) => [].concat(m.material).some((o) => o && o.visible !== false && o.colorWrite !== false && !(o.transparent && o.opacity < 0.05));   // not the box round a plant that is only there to be tapped
const meshesOf = (l) => { const out = []; for (const o of l) o.traverse((m) => { if (m.isMesh && m.visible && seen(m) && m.geometry.attributes.position && m.name !== "tree_light") out.push(m); }); return out; };
const signOf = (l) => l.map((m) => m.id + ":" + m.geometry.id).join();

export class TreeLight {
  constructor(k) { this.k = k; this.lit = new Map(); this.scene = null; }

  trees() {
    const k = this.k, groups = [], add = (get) => { if (meshesOf(get()).length) groups.push(get); };
    const shapes = k._scen.getObjectByName("trad_former"); if (shapes) for (const g of shapes.children) add(() => [g]);
    for (const grp of [k._plantGroup, k._alwaysGroup]) if (grp) for (const g of grp.children) add(() => [g]);
    const types = { ...((k._data || {}).planItems || {}), ...(k._fmStorage || {}) };
    for (const n of Object.keys(k._meshPerName || {})) { const t = types[n] && TYPES[types[n].type]; if (/^trad_\d/.test(n) || grows(t)) add(() => (k._meshPerName || {})[n] || []); }
    return groups.map((get) => { const parts = meshesOf(get()), box = new THREE.Box3(); for (const m of parts) { m.updateWorldMatrix(true, false); box.expandByObject(m); } return { get, parts, box }; }).filter((t) => !t.box.isEmpty());
  }

  /** colourOf(ent) -> { colour, br } while the lamp is on, otherwise null. */
  update(night, colourOf) {
    const k = this.k; if (this.scene !== k._scen) { this.clear(); this.scene = k._scen; }
    const grown = [k._scen.getObjectByName("trad_former"), k._plantGroup, k._alwaysGroup].map((g) => (g ? g.children.length : 0)).join() + "," + Object.keys(k._meshPerName || {}).length;
    const on = new Map(); for (const s of spotsOf(k)) { const f = colourOf(s.ent); if (f) on.set(s.key, { s, f }); }
    for (const [key, x] of this.lit) { const now = on.get(key); if (!now || now.s.p.some((v, i) => Math.abs(v - x.p[i]) > 0.02) || x.dir !== now.s.dir || (x.get ? signOf(meshesOf(x.get())) !== x.sign : x.grown !== grown)) this.drop(key); }   // a tree that gets its leaves, or snow, is another shape. No tree: the plants may come after the lamp is lit
    let trees = null;
    for (const [key, { s, f }] of on) {
      let x = this.lit.get(key);
      if (!x) { trees ||= this.trees(); x = this.make(s, nearestTree(s.p, s.dir, trees)); x.grown = grown; this.lit.set(key, x); }
      for (const m of x.mats) { treeTint(f.colour, m.uniforms.tint.value); m.uniforms.most.value = MOST * (0.5 + 0.5 * f.br) * (0.25 + 0.75 * night);
        m.uniforms.strength.value = (0.4 + 0.6 * f.br) * (0.1 + 0.9 * night) * 5; }
    }
  }
  make(s, tree) {
    const x = { p: s.p, dir: s.dir, g: null, mats: [] }; if (!tree) return x;
    x.get = tree.get; x.sign = signOf(tree.parts);
    const lamp = new THREE.Vector3(...s.p), { min, max } = tree.box, axis = new THREE.Vector3((min.x + max.x) / 2, min.y + (max.y - min.y) * 0.62, (min.z + max.z) / 2).sub(lamp).normalize();
    x.g = new THREE.Group(); x.g.name = "tree_light";
    for (const m of tree.parts) {
      const mats = [].concat(m.material).map((o) => {
        const colours = !!(o.vertexColors && m.geometry.attributes.color);
        const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: colours ? { OWN_COLOURS: 1 } : {}, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
          uniforms: { lamp: { value: lamp }, axis: { value: axis }, tint: { value: new THREE.Color() }, own: { value: (o.color || new THREE.Color(0x808080)).clone() }, strength: { value: 0 }, most: { value: MOST } } });
        x.mats.push(mat); return mat;
      });
      const own = Array.isArray(m.material) ? mats : mats[0], c = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, own, 0) : new THREE.Mesh(m.geometry, own);
      if (m.isInstancedMesh) { c.instanceMatrix = m.instanceMatrix; c.instanceColor = m.instanceColor; c.count = m.count; c.frustumCulled = false; }
      c.name = "tree_light"; c.matrixAutoUpdate = false; c.matrix.copy(m.matrixWorld); c.renderOrder = 4; c.raycast = () => {}; x.g.add(c);
    }
    this.k._scen.add(x.g); return x;
  }
  drop(key) { const x = this.lit.get(key); this.lit.delete(key); if (!x) return; if (x.g) x.g.removeFromParent(); for (const m of x.mats) m.dispose(); }   // the shapes belong to the tree
  clear() { for (const key of [...this.lit.keys()]) this.drop(key); }
}
