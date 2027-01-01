import * as THREE from "../three.module.min.js";
import { roomAt, ceilOf } from "./room-at.js";

const SLOTS = 16, EDGES = 64, SIDES = 8, GRID = 64, ACROSS = 4, WIDTH = GRID*ACROSS, HEAD = 3;
// The texture has a map of the room for each lamp, 4 x 4 of them, and under them a row with three numbers per lamp: [low, high, has a map, fade], the box, [is a strip, its length].
// A map holds in every point how far it is to the wall (less than nothing outside) and where on the strip the light comes from. It is worked out once here and not in the shader.
// The shader is written once for every lamp in every material, and Direct3D takes long to compile it: no loops, no branches, and as few reads as possible.
// A strip is one light. It shines from halfway between the place beside you along it and its middle, with a soft core that grows with its length:
// the floor gets as much light as from a lamp in the middle, but nothing under the middle burns out.
const INWARD = 0.5, CORE = 16;
const CALL = "getPointLightInfo( pointLight, geometryPosition, directLight );";
const include = "#include <lights_fragment_begin>";
const glsl = `
uniform highp sampler2D wlRooms;
float wlStripShare(float d, float span) {
  float core = span / ${CORE.toFixed(1)};
  return d * d / (d * d + core * core);
}
void wlPoint(const in PointLight source, const in vec3 pos, out IncidentLight hit) {
  PointLight light = source;
  int row = clamp(int(floor((source.decay - 2.01) * 10000.0 + 0.5)) - 1, 0, ${SLOTS-1});
  float on = step(2.01005, source.decay);
  vec4 meta = texelFetch(wlRooms, ivec2(row * ${HEAD}, ${WIDTH}), 0), box = texelFetch(wlRooms, ivec2(row * ${HEAD} + 1, ${WIDTH}), 0), strip = texelFetch(wlRooms, ivec2(row * ${HEAD} + 2, ${WIDTH}), 0) * on;
  vec3 here = cameraPosition + pos * mat3(viewMatrix);
  vec2 gaps = min(here.xz - box.xy, box.zw - here.xz), part = clamp((here.xz - box.xy) / (box.zw - box.xy), 0.0, 1.0) * ${(GRID-1).toFixed(1)} + 0.5;
  vec4 there = textureLod(wlRooms, (vec2(ivec2(row % ${ACROSS}, row / ${ACROSS}) * ${GRID}) + part) / vec2(${WIDTH.toFixed(1)}, ${(WIDTH+1).toFixed(1)}), 0.0);
  float d = min(min(gaps.x, gaps.y), min(here.y - meta.x, meta.y - here.y) * 1000.0);
  d = min(d, mix(d, there.x, meta.z));
  vec3 middle = cameraPosition + light.position * mat3(viewMatrix);
  vec3 from = vec3(mix(there.yz, middle.xz, ${INWARD}), middle.y).xzy;
  light.position = mix(light.position, (viewMatrix * vec4(from, 1.0)).xyz, strip.x);
  float share = mix(1.0, wlStripShare(distance(here, from), strip.y), strip.x);
  getPointLightInfo(light, pos, hit);
  hit.color *= share * mix(1.0, smoothstep(0.0, meta.w, d), on);
}
`;

/** How much of the light of a strip is left at distance d by its soft core. The shader has the same formula. */
export const stripShare = (d, span) => d*d / (d*d + (span/CORE)**2);

/** How far it is from a point to the wall of the region, in metres. Less than nothing outside. */
export function wallDistance({ box, edges }, x, z) {
  if (!edges.length) return Math.min(x - box[0], z - box[1], box[2] - x, box[3] - z);
  let odd = false, best = Infinity;
  for (const [a,b,c,e] of edges) {
    const vx = c-a, vz = e-b, ux = x-a, uz = z-b;
    if ((b > z) !== (e > z) && ux < vx * uz / vz) odd = !odd;
    const t = Math.max(0, Math.min(1, (ux*vx+uz*vz) / Math.max(vx*vx+vz*vz, 1e-12)));
    best = Math.min(best, (ux-vx*t)**2 + (uz-vz*t)**2);
  }
  return (odd ? 1 : -1) * Math.sqrt(best);
}
// Shared by the worker and the CPU checks. All distances in metres.
export function roomWeight(region, x, y, z) {
  const { low, high, fade } = region;
  if (y < low || y > high) return 0;
  const t = Math.max(0, Math.min(1, wallDistance(region, x, z)/fade));
  return t*t*(3-2*t);
}

/** Where along a strip the light of a point comes from: all sides count, the nearest most, so that there is no crease where another side comes nearer. */
export function nearestOnStrip(sides, x, z) {
  let ax = 0, az = 0, sum = 0;
  for (const [a,b,c,d] of sides) {
    const vx = c-a, vz = d-b, t = Math.max(0, Math.min(1, ((x-a)*vx+(z-b)*vz) / Math.max(vx*vx+vz*vz, 1e-6))), qx = a+vx*t, qz = b+vz*t;
    const gap = (x-qx)**2 + (z-qz)**2 + 0.01, near = 1/(gap*gap);
    ax += qx*near; az += qz*near; sum += near;
  }
  return [ax/sum, az/sum];
}

const maps = new WeakMap();
/** The map of a region for a lamp. Made once for every shape of strip in it. */
export function mapOf(region, sides = []) {
  if (!maps.has(region)) maps.set(region, new Map());
  const made = maps.get(region), key = sides.map(s => s.map(v => v.toFixed(3)).join()).join(";");
  if (!made.has(key)) {
    const out = new Uint16Array(GRID*GRID*4), put = THREE.DataUtils.toHalfFloat, [a,b,c,d] = region.box;
    for (let j = 0, p = 0; j < GRID; j++) for (let i = 0; i < GRID; i++, p += 4) {
      const x = a + (c-a)*i/(GRID-1), z = b + (d-b)*j/(GRID-1);
      out[p] = put(wallDistance(region, x, z));
      if (sides.length) [out[p+1], out[p+2]] = nearestOnStrip(sides, x, z).map(put);
    }
    if (made.size > 7) made.clear();   // a strip that is being moved
    made.set(key, out);
  }
  return made.get(key);
}

/** Where in the texture the three numbers of a lamp begin. */
export const headAt = (index) => (WIDTH*WIDTH + index*HEAD)*4;

const SAME = 0.02, ARCH = 1.2;   // metres: edges this near lie on one line; a gap narrower than this is a doorway
const ringOf = ({ box: [a,b,c,d], poly, whole = poly }) => whole?.length > 2 ? whole : [[a,b],[c,b],[c,d],[a,d]];
const edgesOf = r => ringOf(r).map((p,i,all) => [...p, ...all[(i+1)%all.length]]);

/** Where segment q lies along segment e, as a part [from, to] of e. Null when they are not on one line. */
function along(e, q) {
  const dx = e[2]-e[0], dz = e[3]-e[1], length = Math.hypot(dx,dz);
  if (length < SAME) return null;
  const at = (x,z) => ((x-e[0])*dx + (z-e[1])*dz) / length, off = (x,z) => Math.abs((x-e[0])*dz - (z-e[1])*dx) / length;
  if (off(q[0],q[1]) > SAME || off(q[2],q[3]) > SAME) return null;
  const a = at(q[0],q[1]), b = at(q[2],q[3]), from = Math.max(0, Math.min(a,b)), to = Math.min(length, Math.max(a,b));
  return to - from > SAME ? [from/length, to/length, length] : null;
}

/** What is left of the pieces of an edge when the parts in cuts are taken away. */
const without = (cuts) => cuts.reduce((left, [a,b]) => left.flatMap(([c,d]) => [[c, Math.min(d,a)], [Math.max(c,b), d]].filter(([p,q]) => q-p > 1e-4)), [[0,1]]);

/** Two rooms with no wall between them, as an open plan: the border is mostly bare and the gap is wider than a door. */
function isOpen(a, b, walls) {
  let shared = 0, bare = 0, widest = 0;
  for (const e of edgesOf(a)) for (const q of edgesOf(b)) {
    const part = along(e, q); if (!part) continue;
    const [from,to,length] = part, covers = walls.map(w => along(e, w)).filter(Boolean);
    shared += (to-from)*length;
    for (const [c,d] of without(covers)) { const gap = (Math.min(d,to) - Math.max(c,from))*length; if (gap > 0) { bare += gap; widest = Math.max(widest, gap); } }
  }
  return widest >= ARCH && bare > shared/2;
}

/** The room and every room that is open to it. Light does not stop at a border that nobody can see. */
export function openPlan(data, rooms, room) {
  const floor = room.y || 0, all = data.lightWalls, group = [room];
  if (!all) return group;
  const walls = all.filter(w => w[4] <= floor+.3 && w[5] > floor+1.2);
  const near = rooms.filter(r => r.box && r !== room && (r.storey || 0) === (room.storey || 0) && Math.abs((r.y || 0)-floor) <= .3);
  for (const a of group) for (const b of near) if (!group.includes(b) && isOpen(a, b, walls)) group.push(b);
  return group;
}

/** The outline round all of them. A border they share is in neither, so the way across it is even. */
function outline(group) {
  const own = group.map(edgesOf);
  return own.flatMap((edges, i) => edges.flatMap(e => {
    const cuts = own.flatMap((other, j) => j === i ? [] : other.map(q => along(e, q)).filter(Boolean));
    const at = t => [e[0]+(e[2]-e[0])*t, e[1]+(e[3]-e[1])*t];
    return without(cuts).map(([a,b]) => [...at(a), ...at(b)]);
  }));
}

const known = new WeakMap();
export function regionOf(card, lamp) {
  const data = card._data;
  if (lamp.outdoor || !data?.drawn) return null;
  const { x, y, z } = lamp.pos, rooms = card._room;
  const r = lamp.sourceRoom || roomAt(rooms, x, z, { y, hangs: true });
  if (!r?.box) return null;
  let kept = known.get(data);
  if (kept?.rooms !== rooms) known.set(data, kept = { rooms, of: new Map() });
  if (!kept.of.has(r)) kept.of.set(r, build(data, rooms, r));
  return kept.of.get(r);
}

function build(data, rooms, r) {
  const group = openPlan(data, rooms, r), low = Math.min(...group.map(q => q.y || 0)), high = Math.max(...group.map(q => (q.y || 0) + ceilOf(data,q)));
  const side = (i, pick) => pick(...group.map(q => q.box[i])), box = [side(0,Math.min), side(1,Math.min), side(2,Math.max), side(3,Math.max)], poly = r.poly || [];
  // Most rooms, and most open plans, fill their box: then the box alone is enough, and the shader has no edges to go through.
  const all = group.length < 2 && poly.length < 3 ? [] : outline(group), on = (v, i) => Math.abs(v - box[i]) < 1e-3;
  const edges = all.every(([a,b,c,d]) => on(a,0) && on(c,0) || on(a,2) && on(c,2) || on(b,1) && on(d,1) || on(b,3) && on(d,3)) ? [] : all;
  if (edges.length > EDGES) return null;
  return { box, low: low - .015, high, edges, fade: .12 };
}

const wrapped = new WeakMap(), LIT = ["isMeshStandardMaterial", "isMeshLambertMaterial", "isMeshPhongMaterial"];
const half = (list) => Uint16Array.from(list, THREE.DataUtils.toHalfFloat);

/** The surfaces with the limit in them, compiled beside the picture: the house is seen and turned meanwhile, and nothing stands still when they come in.
 *  They are stand-ins that read everything from the real material. The real ones find the programs ready afterwards, so the stand-ins are kept as long as the scene. */
async function warm(card, scene, texture, target) {
  const r = card._renderer, stand = new Map(), list = [];
  const other = (m) => {
    if (!m || !LIT.some(n => m[n])) return m;
    if (!stand.has(m)) { const c = Object.create(m); c._listeners = undefined; c.version = 0; hook(c, texture); stand.set(m, c); }
    return stand.get(m);
  };
  scene.traverse(o => {
    if (!o.isMesh || !o.material || !seen(o)) return;
    const c = Object.create(o); Object.defineProperty(c, "material", { value: Array.isArray(o.material) ? o.material.map(other) : other(o.material) }); list.push(c);
  });
  const was = r.getRenderTarget(); let ready;
  r.setRenderTarget(target);
  try { ready = r.compileAsync({ traverse: f => list.forEach(f), traverseVisible() {} }, card._cam, scene); } finally { r.setRenderTarget(was); }
  await Promise.race([ready, new Promise(done => setTimeout(done, LONGEST))]);
  return stand;
}
const seen = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
const LONGEST = 30000, wait = (ms) => new Promise(done => setTimeout(done, ms));

/** Puts the limit in when the house has loaded and the surfaces are ready for it. data-room-light tells those who take pictures when that is. */
async function comeIn(card, scene, texture) {
  let target = null, drawn = false; const gone = () => card._scen !== scene;
  while (card._calm?.on?.()) { await wait(100); if (gone()) return; }
  scene.wlRoomHook = () => { drawn = true; target = card._renderer.getRenderTarget(); };   // with effects on top the picture goes somewhere else first, and that is another program
  card._drawNow?.(); for (let i = 0; i < 20 && !drawn; i++) { await wait(50); if (gone()) return; }
  let stand = new Map();
  try { stand = await warm(card, scene, texture, target); } catch (e) { console.warn("Windowlit room light: the surfaces are compiled as they are drawn", e); }
  const free = () => { for (const c of stand.values()) c.dispose(); };
  if (gone()) { free(); return; }
  card._textures.push({ dispose: free });
  scene.wlRoomHook = m => hook(m, texture); for (const m of stand.keys()) hook(m, texture);
  card.setAttribute?.("data-room-light", "ready"); card._drawNow?.();
}
export function hook(m, texture) {
  const before = m.onBeforeCompile;
  if (wrapped.get(m) === before) return;
  const key = m.customProgramCacheKey();
  const next = function(sh, renderer) {
    before.call(this, sh, renderer);
    if (sh.uniforms.wlRooms) return;
    const source = sh.fragmentShader.replace(include, THREE.ShaderChunk.lights_fragment_begin);
    if (!source.includes(CALL) || !source.includes("void main()")) return;
    sh.uniforms.wlRooms = { value: texture };
    sh.fragmentShader = source.replace("void main()", "#if NUM_POINT_LIGHTS > 0\n" + glsl + "\n#endif\nvoid main()")
      .replace(CALL, "wlPoint( pointLight, geometryPosition, directLight );");
  };
  next.wlOriginal = before;
  wrapped.set(m, next);
  m.onBeforeCompile = next;
  m.customProgramCacheKey = () => "room-light|" + key;
  m.needsUpdate = true;
}

let installed = false;
function listen() {
  if (installed) return;
  installed = true;
  for (const Type of [THREE.MeshPhysicalMaterial, THREE.MeshStandardMaterial, THREE.MeshLambertMaterial, THREE.MeshPhongMaterial]) {
    const proto = Type.prototype, prior = proto.onBeforeRender;
    proto.onBeforeRender = function(renderer, scene, ...args) {
      prior.call(this, renderer, scene, ...args);
      scene?.wlRoomHook?.(this);
    };
  }
}

export function install(card, scene) {
  const caps = card._renderer?.capabilities;
  if (!card._data?.drawn || !card._room?.length || card._roomLightMask === false ||
      !(caps?.maxFragmentUniforms >= 256 && caps.maxTextures >= 16) ||
      !THREE.ShaderChunk.lights_fragment_begin.includes(CALL)) return;
  const pixels = new Uint16Array(WIDTH*(WIDTH+1)*4), shown = [];
  const texture = new THREE.DataTexture(pixels, WIDTH, WIDTH+1, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  card._textures.push(texture);
  listen();
  card.setAttribute?.("data-room-light", "working"); comeIn(card, scene, texture);
  card._roomMask = (light, lamp) => {
    const index = card._point.indexOf(light);
    if (index < 0 || index >= SLOTS) return;
    const region = regionOf(card, lamp);
    if (!region) return;
    const { box, low, high, edges, fade } = region;
    const sides = lamp.sides?.length <= SIDES ? lamp.sides : [], map = edges.length || sides.length ? mapOf(region, sides) : null;
    const head = half([low, high, edges.length ? 1 : 0, fade, ...box, sides.length ? 1 : 0, sides.reduce((sum, [a,b,c,d]) => sum + Math.hypot(c-a, d-b), 0), 0, 0]), at = headAt(index);
    if (map && shown[index] !== map) {
      const left = (index % ACROSS)*GRID, top = Math.floor(index/ACROSS)*GRID;
      for (let j = 0; j < GRID; j++) pixels.set(map.subarray(j*GRID*4, (j+1)*GRID*4), ((top+j)*WIDTH + left)*4);
      shown[index] = map; texture.needsUpdate = true;
    }
    if (head.some((v, i) => pixels[at+i] !== v)) { pixels.set(head, at); texture.needsUpdate = true; }
    light.decay = 2.01 + (index+1)/10000;
    lamp.region = region;
  };
}

export const roomWorker = () => `${wallDistance.toString()}\n${roomWeight.toString()}`;
