// A garden spotlight shines up into the tree or shrub it stands by. The tree is drawn once more on top of itself, with only the light the lamp adds:
// from below. How far it gets is told by the tree itself: a spruce stops it at its lowest branches, a crown with leaves is lit underneath, and a bare one is
// lit all through, but softly. Nothing is drawn while the lamp is off. Loaded the first time such a lamp is lit.
//   spotsOf(k)                    the garden spotlights of a home: [{ key, ent, p: [x, y, z], dir }], dir in degrees or null
//   nearestTree(p, dir, trees)    the tree a lamp shines on, or null when none stands close enough
import { THREE } from "../overview.js";
import { partOf } from "./home-templates-parts.js";
import { TYPES } from "./kit.js";

export const REACH = 3, LOW = 0.5, WOOD = 18;   // metres from the lamp to the crown at most; what is lower than this is not worth a beam; what is wider is a wood drawn in one piece, and no tree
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
  // a lamp from Home Assistant that was put beside a plant (plant-lamp.js) is that plant's spotlight too
  for (const [ent, f] of Object.entries(k._followPlant || {})) { const L = f && "a" in f && k._lampM && k._lampM.get(ent); if (L && !L.follow) { const c = L.c0, m = L.meshes[0].position; out.push({ key: `${ent}@plant`, ent: L.spot ? L.spot.ent : ent, p: [c.x + m.x, c.y + m.y, c.z + m.z], dir: k._lfL?.aimOf(k, ent) ?? null }); } }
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

const WHITE = new THREE.Color(1, 0.9, 0.74), MOST = 0.32;   // MOST: the light added is never more than this, or snow and pale bark would be plain white
/** The colour of the light in the tree. The eye takes warm lamp light for white, and as it is green leaves would swallow it: that light is made paler. A lamp that is set to a colour keeps it. */
export function treeTint(colour, out = new THREE.Color()) {
  const { r, g, b } = colour, hi = Math.max(r, g, b, 1e-6), warm = r >= g && g >= b * 0.8 && g / hi > 0.2;   // from candle light to daylight
  return out.setRGB(r / hi, g / hi, b / hi).lerp(WHITE, warm ? 0.5 : 0.12);
}
/** How a tree takes the light, from its own surfaces: { base: where the crown begins, thick: how much of the light is gone after a metre in it }. No list of species: leaves that have fallen are not there. */
export function crownOf(parts, box) {
  const N = 24, high = box.max.y - box.min.y || 1, by = new Float64Array(N), wide = new Float64Array(N), cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m4 = new THREE.Matrix4(); let all = 0;
  const put = (x, y, z, s) => { const i = Math.min(N - 1, Math.max(0, Math.floor((y - box.min.y) / high * N))); by[i] += s; all += s; wide[i] = Math.max(wide[i], Math.hypot(x - cx, z - cz)); };
  for (const m of parts) {
    const P = m.geometry.attributes.position, I = m.geometry.index, n = Math.floor((I ? I.count : P.count) / 3), step = Math.max(1, Math.floor(n / 6000)), at = (i, v) => v.fromBufferAttribute(P, I ? I.getX(i) : i);
    const walk = (M, by1, each) => { for (let i = 0; i < n; i += by1) { at(i * 3, a).applyMatrix4(M); at(i * 3 + 1, b).applyMatrix4(M); at(i * 3 + 2, c).applyMatrix4(M); const x = (a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3, z = (a.z + b.z + c.z) / 3; each(x, y, z, Math.abs(b.sub(a).cross(c.sub(a)).y) / 2 * by1); } };
    if (!m.isInstancedMesh) { walk(m.matrixWorld, step, put); continue; }
    const many = Math.max(1, Math.floor(m.count / 400)), few = Math.max(1, Math.floor(n / 40));
    for (let i = 0; i < m.count; i += many) { m.getMatrixAt(i, m4); m4.premultiply(m.matrixWorld); walk(m4, few, (x, y, z, s) => put(x, y, z, s * many)); }
  }
  let low = 0, sum = by[0]; while (low < N - 1 && sum < all * 0.05) sum += by[++low];
  let room = 0; for (let i = low; i < N; i++) room += Math.PI * Math.max(wide[i], 0.05) ** 2 * high / N;   // the crown is as wide as it is at each height: a spruce is a cone
  return { base: box.min.y + low / N * high, thick: Math.min(0.9, all / 2 / Math.max(room, 0.02)) };   // what is seen from below, where the light comes from. A leaf has two sides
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
const FRAG = `uniform vec3 lamp, axis, tint, own, low, top; uniform float strength, most, thick, shows; varying vec3 vAt; varying vec3 vOwn;
void main(){
  vec3 way = vAt - lamp; float far = length(way); way /= max(far, 0.001);
  vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)));   // a leaf is lit through: both its sides are as light, wherever it is looked at from
  float open = exp(-thick * 1.5), aim = dot(way, axis), beam = mix(smoothstep(-0.3, 0.4, aim), smoothstep(0.45, 0.9, aim), open), side = mix(0.55 + 0.45 * abs(dot(n, way)), 0.25 + 0.3 * abs(dot(n, way)), open);   // thin branches catch little of it
  vec3 dir = way + vec3(0.00001), one = (low - lamp) / dir, two = (top - lamp) / dir, near = min(one, two);   // the way the light has gone inside the crown
  float inCrown = max(far - max(max(near.x, max(near.y, near.z)), 0.0), 0.0), through = exp(-thick * inCrown * (abs(way.y) + 0.3 * length(way.xz)));   // a dense tree throws the light out to the sides under its lowest branches; upwards every storey of branches takes its share
  vec3 c = (own * vOwn * 0.75 + 0.06) * tint * strength * beam * side * through / (0.8 + far * far * 0.06);
  float hi = max(max(c.r, c.g), max(c.b, 0.0001));   // it levels off towards the most, all three alike: a green light on snow stays green
  gl_FragColor = vec4(c * most * (1.0 - exp(-hi / most)) / hi * mix(1.0, 0.7, open) * shows, 1.0);
  #include <colorspace_fragment>
}`;

const seen = (m) => [].concat(m.material).some((o) => o && (o.visible !== false || o.userData?.joined) && o.colorWrite !== false && !(o.transparent && o.opacity < 0.05));   // not the box round a plant that is only there to be tapped. A part that is drawn together with others (merged-meshes.js) is unseen itself, but the tree is there
const meshesOf = (l) => { const out = []; for (const o of l) o.traverse((m) => { if (m.isMesh && (m.visible || m.userData.idleHidden) && seen(m) && m.geometry.attributes.position && m.name !== "tree_light") out.push(m); }); return out; };
/** Is it seen right now, itself and all it is part of? A tree in front of the house steps aside when one looks in, and the screensaver hides it: it still stands there, so the lamp shines on no other tree. */
function shown(k, m) {
  for (let o = m; o; o = o.parent) if (!o.visible) return o === k._alwaysGroup && !!k._plantGroup?.visible && !!k._plantMesh?.get(m.userData.always)?.visible;   // with the plants on, the same tree is drawn among them instead
  return true;
}
/** c is drawn only while m is. Asked for every picture, as a tree goes and comes when the camera moves, without the lamps being looked at again. */
const follow = (k, c, m) => { let own = true; Object.defineProperty(c, "visible", { get: () => own && shown(k, m), set: (v) => { own = v; } }); };
const signOf = (l) => l.map((m) => m.id + ":" + m.geometry.id).join();

export class TreeLight {
  constructor(k) { this.k = k; this.lit = new Map(); this.scene = null; }

  trees() {
    const k = this.k, groups = [], add = (get) => { if (meshesOf(get()).length) groups.push(get); };
    const shapes = k._scen.getObjectByName("trad_former"); if (shapes) for (const g of shapes.children) add(() => [g]);
    for (const grp of [k._plantGroup, k._alwaysGroup]) if (grp) for (const g of grp.children) add(() => [g]);
    const types = { ...((k._data || {}).planItems || {}), ...(k._fmStorage || {}) };
    for (const n of Object.keys(k._meshPerName || {})) { const t = types[n] && TYPES[types[n].type]; if (/^trad_\d/.test(n) || grows(t) || (t && partOf.get(types[n].type) === "potted")) add(() => (k._meshPerName || {})[n] || []); }
    return groups.map((get) => { const parts = meshesOf(get()), box = new THREE.Box3(); for (const m of parts) { m.updateWorldMatrix(true, false); box.expandByObject(m); } return { get, parts, box }; }).filter((t) => !t.box.isEmpty() && Math.max(t.box.max.x - t.box.min.x, t.box.max.z - t.box.min.z) < WOOD);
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
      for (const m of x.mats) { m.uniforms.shows.value = k._lookIs?.paper ? 0 : 1; treeTint(f.colour, m.uniforms.tint.value); m.uniforms.most.value = MOST * (0.5 + 0.5 * f.br) * (0.25 + 0.75 * night);
        m.uniforms.strength.value = (0.4 + 0.6 * f.br) * (0.1 + 0.9 * night) * 4; }
    }
  }
  make(s, tree) {
    const x = { p: s.p, dir: s.dir, g: null, mats: [] }; if (!tree) return x;
    x.get = tree.get; x.sign = signOf(tree.parts);
    const lamp = new THREE.Vector3(...s.p), { min, max } = tree.box, { base, thick } = crownOf(tree.parts, tree.box), low = new THREE.Vector3(min.x, base, min.z), axis = new THREE.Vector3((min.x + max.x) / 2, min.y + (max.y - min.y) * 0.62, (min.z + max.z) / 2).sub(lamp).normalize();
    x.g = new THREE.Group(); x.g.name = "tree_light";
    for (const m of tree.parts) {
      const mats = [].concat(m.material).map((o) => {
        const colours = !!(o.vertexColors && m.geometry.attributes.color);
        const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: colours ? { OWN_COLOURS: 1 } : {}, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
          uniforms: { lamp: { value: lamp }, axis: { value: axis }, tint: { value: new THREE.Color() }, own: { value: (o.color || new THREE.Color(0x808080)).clone() }, strength: { value: 0 }, shows: { value: 1 }, most: { value: MOST }, low: { value: low }, top: { value: max.clone() }, thick: { value: thick } } });
        x.mats.push(mat); return mat;
      });
      const own = Array.isArray(m.material) ? mats : mats[0], c = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, own, 0) : new THREE.Mesh(m.geometry, own);
      if (m.isInstancedMesh) { c.instanceMatrix = m.instanceMatrix; c.instanceColor = m.instanceColor; c.count = m.count; c.frustumCulled = false; }
      c.name = "tree_light"; c.matrixAutoUpdate = false; c.matrix.copy(m.matrixWorld); c.renderOrder = 4; c.raycast = () => {}; follow(this.k, c, m); x.g.add(c);
    }
    this.k._scen.add(x.g); return x;
  }
  drop(key) { const x = this.lit.get(key); this.lit.delete(key); if (!x) return; if (x.g) x.g.removeFromParent(); for (const m of x.mats) m.dispose(); }   // the shapes belong to the tree
  clear() { for (const key of [...this.lit.keys()]) this.drop(key); }
}
