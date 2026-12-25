/* The pictures of a room in computed light, drawn from the 3D house itself: one picture per lamp in white light, and one of the evening through the windows.
   room-picture.js adds them in the lamps' own colours. Nothing in the house or in Home Assistant is changed: the shapes are read, and drawn in a canvas of their own.

   How the light is worked out: every point in the picture is kept with its place, direction and colour. From a lamp the room is looked at in all six directions, which
   tells what the lamp reaches (the rest is shadow) and where its light lands. What it lands on shines on in turn, three times over. */
import * as THREE from "../three.module.min.js";
import { roomView, roomLamps, innerBox, insideOut, openRooms, hidesRoom } from "./room-view.js";
import { textureName } from "./material-names.js";
import { photoOf } from "./photo-surface.js";
import { ceilOf, OF_ROOF } from "./room-at.js";
import { frame } from "./section-cut.js";

const REACH = 4, CEILING = 2.38, WHITE = [0.85, 0.84, 0.8], BIG = 150, NIGHT = [0.1, 0.17, 0.36].map((v) => v * 0.22);
const PATHS = 40, BOUNCES = 3, CUBE = 256, SCALE = 2;   // rays per lamp, how often the light is thrown back, the side of a shadow picture, points across per pixel
const GLOW = 2.2;                                       // what a lit shade shines with, against the light it throws
const SKIP = /^(roof_|gable|tak_|sno|himmel|sky|mark_|skog_|granne_)/, lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Numbers that are the same every time, so that the same room gives the same picture. */
export function dice(seed = 1) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** What kind of lamp a shape is, where its light comes from and how much: a strip is a row of small lights, a shade must not hide its own bulb. lo, hi: its corners; tri: its triangles, nine numbers each. */
export function lampKind(lo, hi, tri, floor = 0) {
  const size = Math.max(...hi.map((v, i) => v - lo[i])), mid = lo.map((v, i) => (v + hi[i]) / 2), low = lo[1] - floor;
  if (size > 0.8) {
    const cells = (step, side) => { const m = new Map(); for (let t = 0; t < tri.length; t += 9) for (let e = 0; e < 3; e++) for (let s = 0; s < 1; s += side) { const a = t + e * 3, b = t + ((e + 1) % 3) * 3, p = [0, 1, 2].map((i) => tri[a + i] + (tri[b + i] - tri[a + i]) * s), key = p.map((v) => Math.round(v / step)).join(); const c = m.get(key); if (c) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; c[3]++; } else m.set(key, [...p, 1]); } return [...m.values()].map((c) => [c[0] / c[3], c[1] / c[3], c[2] / c[3]]); };
    return { kind: "strip", watt: 1.1 * cells(0.4, 0.05).length, r: 0.03, pts: cells(0.15, 0.02) };
  }
  if (low > 1.9) return { kind: "ceiling", watt: 28, r: 0.09, pts: [[mid[0], lo[1] - 0.12, mid[2]]] };
  if (low > 1.5 && size > 0.3) return { kind: "pendant", watt: 24, r: 0.09, pts: [[mid[0], lo[1] - 0.08, mid[2]]] };
  return { kind: "small", watt: 8, r: 0.06, pts: [mid] };
}

/** The strength of a picture: nearly the brightest point in it. The picture holds the fourth root, so that dark corners keep their tones. a: red, green and blue in a row. */
export function levels(a, bins = 4096) {
  let top = 0, sum = 0; for (const v of a) { if (v > top) top = v; sum += v; }
  if (!(top > 0)) return { scale: 0.001, mean: 0 };
  const h = new Uint32Array(bins); for (const v of a) h[Math.min(bins - 1, Math.floor((v / top) ** 0.25 * bins))]++;
  let left = a.length * 0.003, i = bins - 1; while (i > 0 && (left -= h[i]) > 0) i--;
  return { scale: Math.max(0.001, ((i + 1) / bins) ** 4 * top), mean: sum / a.length };
}

/** How bright the room is shown, so that every room is as light as the others with its lamps on. a: what the lamps give together, one number per point. */
export function exposure(a) {
  const lit = Float32Array.from(a).filter((v) => v > 1e-6).sort(); return lit.length ? Math.round(Math.min(40, Math.max(0.8, 0.68 / Math.max(lit[Math.floor(lit.length * 0.6)], 1e-4))) * 100) / 100 : 2.3;
}

// ---- the shapes ----
const V = new THREE.Vector3(), N = new THREE.Vector3(), X = new THREE.Matrix4(), I = new THREE.Matrix4(), NM = new THREE.Matrix3();
const glassy = (m) => m.userData.baseTrans ?? m.transparent;   // a pane that shines at night is drawn as solid, but light goes through it
const drawn = (m) => m && !(m.userData.baseTrans && (m.userData.baseOp ?? 0) < 0.7) && m.visible && m.blending === THREE.NormalBlending && !m.isShaderMaterial && !(m.isMeshBasicMaterial && m.transparent) && !(m.transparent && (m.opacity < 0.5 || m.depthWrite === false));
/** The triangles of the house near the room, in metres, by surface. lamp(material): the entity whose lamp it is, or undefined. front: the side of the viewer; what stands there and hides the room gives shadow, but is not seen. */
export function shapes(scene, cut, y, top, lamp, front = null) {
  const lo = [cut[0] - REACH, cut[1] - REACH], hi = [cut[2] + REACH, cut[3] + REACH], parts = new Map(), glow = new Map(), box = new THREE.Box3(), size = new THREE.Vector3(), T = new Float32Array(9), M = new Float32Array(9);
  scene.updateMatrixWorld(true);
  scene.traverseVisible((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || SKIP.test(o.name || "")) return;
    const g = o.geometry, P = g.attributes.position, Q = g.attributes.normal, C = g.attributes.color, ms = [].concat(o.material), count = g.index ? g.index.count : P.count;
    if (!g.boundingBox) g.computeBoundingBox(); if (!o.isInstancedMesh) { box.copy(g.boundingBox).applyMatrix4(o.matrixWorld); box.getSize(size); if (Math.max(size.x, size.z) > BIG || box.max.x < lo[0] || box.min.x > hi[0] || box.max.z < lo[1] || box.min.z > hi[1] || box.min.y > top || box.max.y < y - 0.3) return; }
    const only = !!front && !o.isInstancedMesh && hidesRoom([box.min.x, box.min.y - y, box.min.z, box.max.x, box.max.y - y, box.max.z], front, cut);
    for (const G of Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count, materialIndex: 0 }]) {
      const m = ms[G.materialIndex || 0], ent = lamp(m); if (!drawn(m)) continue;
      const base = m.userData.baseColor || m.color || new THREE.Color(1, 1, 1), photo = m.map ? null : photoOf(textureName(m.userData.nameLabel || "")), key = (m.map ? m.map.uuid : photo ? photo.join() : "") + (only ? " only" : ""), end = Math.min(G.start + G.count, count);
      const to = parts.get(key) || parts.set(key, { only, map: m.map || null, photo, pos: [], nor: [], col: [], uv: [] }).get(key), id = ent ? (glow.get(ent) || glow.set(ent, { n: glow.size + 1, tri: [] }).get(ent)) : null, UV = m.map && g.attributes.uv, twoSided = m.side === THREE.DoubleSide;
      for (let q = 0; q < (o.isInstancedMesh ? o.count : 1); q++) {
        X.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(q, I); X.multiply(I); } NM.getNormalMatrix(X);
        for (let t = G.start; t + 2 < end; t += 3) {
          for (let j = 0; j < 3; j++) { const v = g.index ? g.index.getX(t + j) : t + j; V.fromBufferAttribute(P, v).applyMatrix4(X).toArray(T, j * 3); if (Q) N.fromBufferAttribute(Q, v).applyMatrix3(NM).normalize().toArray(M, j * 3); }
          if (Math.max(T[0], T[3], T[6]) < lo[0] || Math.min(T[0], T[3], T[6]) > hi[0] || Math.max(T[2], T[5], T[8]) < lo[1] || Math.min(T[2], T[5], T[8]) > hi[1] || Math.min(T[1], T[4], T[7]) > top || Math.max(T[1], T[4], T[7]) < y - 0.3) continue;
          if (!Q) { V.set(T[3] - T[0], T[4] - T[1], T[5] - T[2]).cross(N.set(T[6] - T[0], T[7] - T[1], T[8] - T[2])).normalize(); for (let j = 0; j < 3; j++) V.toArray(M, j * 3); }
          to.pos.push(...T); to.nor.push(...M); if (id) id.tri.push(...T);
          for (let j = 0; j < 3; j++) { const v = g.index ? g.index.getX(t + j) : t + j, k = C && m.vertexColors ? [C.getX(v), C.getY(v), C.getZ(v)] : [1, 1, 1]; to.col.push(base.r * k[0], base.g * k[1], base.b * k[2], id ? id.n : twoSided ? 0 : -1); if (UV) { V.set(UV.getX(v), UV.getY(v), 1).applyMatrix3(m.map.matrix); to.uv.push(V.x, V.y); } else to.uv.push(0, 0); }
        }
      }
    }
  });
  return { parts: [...parts.values()].filter((p) => p.pos.length), glow };
}
const geometry = (p) => { const g = new THREE.BufferGeometry(); for (const [n, k, s] of [["position", "pos", 3], ["normal", "nor", 3], ["tint", "col", 4], ["uv", "uv", 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(p[k], s)); return g; };

// ---- the drawing ----
const raw = (vertexShader, fragmentShader, uniforms, more) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, toneMapped: false, ...more });
const CORNER = "in vec4 tint; out vec3 vP; out vec3 vN; out vec4 vC; out vec2 vU; void main(){ vP = position; vN = normal; vC = tint; vU = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }";
// what the camera sees: place and which lamp, direction and red, and so on. A wall that is cut shows its inside, which is black; what is cut nearest the viewer is left out, or it would hide the room
const SEEN = `precision highp float; in vec3 vP, vN; in vec4 vC; in vec2 vU; layout(location=0) out vec4 a; layout(location=1) out vec4 b; layout(location=2) out vec4 c;
uniform vec4 cut; uniform vec3 front; uniform float top; uniform sampler2D map, col, nor; uniform int kind; uniform vec3 set;
void main(){ if (vP.x < cut.x || vP.z < cut.y || vP.x > cut.z || vP.z > cut.w || vP.y > top) discard;
 vec3 n = normalize(vN), k = vC.rgb; float id = vC.a;
 if (!gl_FrontFacing) { if (id < -0.5) { if (dot(front.xy, vP.xz) > front.z) discard; k = vec3(0.0); } n = -n; }
 if (kind == 1) { vec4 t = texture(map, vU); if (t.a < 0.5) discard; k *= t.rgb; }
 if (kind == 2) { vec3 w = pow(abs(n), vec3(6.0)); w /= w.x + w.y + w.z; vec3 p = vP * set.x, t = texture(col, p.zy).rgb * w.x + texture(col, p.xz).rgb * w.y + texture(col, p.xy).rgb * w.z; k *= mix(vec3(1.0), 2.0 * t * t, set.y);
  vec2 u = texture(nor, p.zy).rg * 2.0 - 1.0, v = texture(nor, p.xz).rg * 2.0 - 1.0, q = texture(nor, p.xy).rg * 2.0 - 1.0; n = normalize(n + set.z * (w.x * vec3(0.0, u.y, u.x) + w.y * vec3(v.x, 0.0, v.y) + w.z * vec3(q.x, q.y, 0.0))); }
 a = vec4(vP, 1.0); b = vec4(n, max(id, 0.0)); c = vec4(min(k, vec3(0.9)), 1.0); }`;
// what a lamp sees: place, and colour and direction in one number
const HIT = `precision highp float; in vec3 vP, vN; in vec4 vC; in vec2 vU; out vec4 o; uniform vec3 from; uniform float own;
void main(){ if (own > 0.5 && vC.a > 0.5) discard; vec3 n = normalize(vN); if (dot(n, from - vP) < 0.0) n = -n;
 vec3 k = floor(sqrt(clamp(vC.rgb, 0.0, 0.9)) * 15.0 + 0.5); n /= abs(n.x) + abs(n.y) + abs(n.z); vec2 e = n.y >= 0.0 ? n.xz : (1.0 - abs(n.zx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.z >= 0.0 ? 1.0 : -1.0); e = floor((e * 0.5 + 0.5) * 63.0 + 0.5);
 o = vec4(vP, (((k.r * 16.0 + k.g) * 16.0 + k.b) * 64.0 + e.x) * 64.0 + e.y); }`;
const FULL = "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }";
const LIGHT = `precision highp float; precision highp samplerCube; out vec4 o; uniform sampler2D a, b, c; uniform samplerCube hit; uniform vec3 at, dir, power; uniform float even, soft;
void main(){ ivec2 q = ivec2(gl_FragCoord.xy); vec4 p = texelFetch(a, q, 0); if (p.w < 0.5) discard; vec4 n = texelFetch(b, q, 0); vec3 P = p.xyz + n.xyz * 0.02, d = at - P; float r = length(d); d /= r;
 float e = max(0.0, dot(n.xyz, d)); if (e <= 0.0) discard; if (even < 0.5) { float s = dot(dir, -d); if (s <= 0.0) discard; e *= 4.0 * s; }
 vec4 h = textureLod(hit, -d, 0.0); if (h.w > 0.0 && distance(h.xyz, at) < r - 0.03 - 0.012 * r) discard;
 o = vec4(texelFetch(c, q, 0).rgb * power * e / (39.4784 * max(r * r, soft)), 1.0); }`;   // 4π for the lamp, π for the surface
const SHINE = "precision highp float; out vec4 o; uniform sampler2D b; uniform float id; uniform vec3 power; void main(){ if (abs(texelFetch(b, ivec2(gl_FragCoord.xy), 0).w - id) > 0.5) discard; o = vec4(power, 1.0); }";
const SMALL = `precision highp float; out vec4 o; uniform sampler2D a; void main(){ ivec2 q = ivec2(gl_FragCoord.xy) * ${SCALE}; vec3 s = vec3(0.0); for (int i = 0; i < ${SCALE}; i++) for (int j = 0; j < ${SCALE}; j++) s += min(texelFetch(a, q + ivec2(i, j), 0).rgb, vec3(8.0)); o = vec4(s / ${(SCALE * SCALE).toFixed(1)}, 1.0); }`;

class Drawer {
  constructor(w, h) {
    this.r = new THREE.WebGLRenderer({ canvas: document.createElement("canvas"), antialias: false, powerPreference: "high-performance" }); const r = this.r;
    if (!r.getContext().getExtension("EXT_color_buffer_float")) { this.stop(); throw new Error("The graphics of this screen cannot work out light"); }
    r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.setClearColor(0, 0); this.w = w; this.h = h;
    const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false };
    this.seen = new THREE.WebGLRenderTarget(w * SCALE, h * SCALE, { ...near, count: 3, type: THREE.FloatType }); this.sum = new THREE.WebGLRenderTarget(w * SCALE, h * SCALE, { ...near, type: THREE.HalfFloatType, depthBuffer: false });
    this.out = new THREE.WebGLRenderTarget(w, h, { ...near, type: THREE.FloatType, depthBuffer: false }); this.hit = new THREE.WebGLCubeRenderTarget(CUBE, { ...near, type: THREE.FloatType });
    this.cube = new THREE.CubeCamera(0.05, 40, this.hit); this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    const add = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true, depthTest: false, depthWrite: false }, [a, b, c] = this.seen.textures, u = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
    this.light = raw(FULL, LIGHT, u({ a, b, c, hit: this.hit.texture, at: new THREE.Vector3(), dir: new THREE.Vector3(), power: new THREE.Vector3(), even: 1, soft: 0.0004 }), add);
    this.shine = raw(FULL, SHINE, u({ b, id: 0, power: new THREE.Vector3() }), add); this.small = raw(FULL, SMALL, u({ a: this.sum.texture }), { depthTest: false, depthWrite: false });
    this.look = raw(CORNER, HIT, u({ from: new THREE.Vector3(), own: 1 }), { side: THREE.DoubleSide }); this.px = new Float32Array(CUBE * CUBE * 4); this.trash = [];
  }
  house(parts, files) {
    this.room = new THREE.Scene(); this.walls = new THREE.Scene();
    for (const p of parts) { const g = geometry(p), f = p.photo && files.get(p.photo[0]); this.trash.push(g);
      const m = raw(CORNER, SEEN, { cut: { value: new THREE.Vector4() }, front: { value: new THREE.Vector3() }, top: { value: 0 }, map: { value: p.map }, col: { value: f && f[0] }, nor: { value: f && f[1] }, kind: { value: p.map ? 1 : f ? 2 : 0 }, set: { value: new THREE.Vector3(...(p.photo ? [1 / p.photo[1], p.photo[2], p.photo[3]] : [1, 0, 0])) } }, { side: THREE.DoubleSide });
      const q = new THREE.Mesh(g, m), l = new THREE.Mesh(g, this.look); q.frustumCulled = l.frustumCulled = false; this.room.add(q); if (!p.only) this.walls.add(l); else this.room.remove(q), this.walls.add(l); this.trash.push(m); }
  }
  view(v, top) {
    const cam = new THREE.PerspectiveCamera(v.fov, v.w / v.h, 0.5, 100); cam.position.set(...v.pos); cam.lookAt(...v.goal); cam.updateMatrixWorld();
    for (const o of this.room.children) { o.material.uniforms.cut.value.set(...v.cut); o.material.uniforms.front.value.set(...v.front); o.material.uniforms.top.value = top; }
    this.r.setRenderTarget(this.seen); this.r.clear(); this.r.render(this.room, cam);
  }
  start() { this.r.setRenderTarget(this.sum); this.r.clear(); }
  full(m) { this.quad.material = m; this.r.setRenderTarget(this.sum); this.r.render(this.quad, this.flat); }
  /** Looks around from a point; light() then lights what it sees. */
  from(at) { this.look.uniforms.from.value.set(...at); this.cube.position.set(...at); const was = this.r.autoClear; this.r.autoClear = true; this.cube.update(this.r, this.walls); this.r.autoClear = was; }
  throw(at, dir, power, soft) { const u = this.light.uniforms; u.at.value.set(...at); u.even.value = dir ? 0 : 1; if (dir) u.dir.value.set(...dir); u.power.value.set(...power); u.soft.value = soft; this.full(this.light); }
  /** Where a ray from the point lands, drawn by lot over everything it sees: { at, dir, colour } or null (out through a window). */
  lands(rnd, dir) {
    for (let n = 0; n < 40; n++) {
      const u = 2 * rnd() - 1, v = 2 * rnd() - 1, face = Math.floor(rnd() * 6), len = 1 / Math.sqrt(1 + u * u + v * v); if (rnd() > len ** 3) continue;   // the corners of a cube are farther away
      const one = this.one ||= new Float32Array(4); this.r.readRenderTargetPixels(this.hit, Math.floor((u + 1) / 2 * CUBE * 0.9999), Math.floor((v + 1) / 2 * CUBE * 0.9999), 1, 1, one, face);
      const c = this.cube.position, d = [one[0] - c.x, one[1] - c.y, one[2] - c.z], l = Math.hypot(...d);
      if (!(one[3] > 0) || l < 1e-4) { if (!dir) return null; continue; }
      if (dir && rnd() > (d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2]) / l) continue;
      let q = one[3]; const e2 = q % 64; q = Math.floor(q / 64); const e1 = q % 64; q = Math.floor(q / 64); const k = [Math.floor(q / 256), Math.floor(q / 16) % 16, q % 16].map((x) => (x / 15) ** 2);
      let x = e1 / 63 * 2 - 1, z = e2 / 63 * 2 - 1; const y = 1 - Math.abs(x) - Math.abs(z); if (y < 0) [x, z] = [(1 - Math.abs(z)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (z >= 0 ? 1 : -1)]; const m = Math.hypot(x, y, z), nn = [x / m, y / m, z / m];
      return { at: [one[0] + nn[0] * 0.02, one[1] + nn[1] * 0.02, one[2] + nn[2] * 0.02], dir: nn, colour: k };
    }
    return null;
  }
  /** Reads the picture, from the top down: red, green and blue. */
  picture() {
    const { w, h } = this; this.quad.material = this.small; this.r.setRenderTarget(this.out); this.r.clear(); this.r.render(this.quad, this.flat);
    const p = new Float32Array(w * h * 4), a = new Float32Array(w * h * 3); this.r.readRenderTargetPixels(this.out, 0, 0, w, h, p);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let i = 0; i < 3; i++) a[(y * w + x) * 3 + i] = p[((h - 1 - y) * w + x) * 4 + i];
    return a;
  }
  stop() { for (const x of [...(this.trash || []), this.seen, this.sum, this.out, this.hit, this.light, this.shine, this.small, this.look, this.quad && this.quad.geometry]) if (x) x.dispose(); this.r.dispose(); this.r.forceContextLoss(); }
}

async function jpg({ w, h }, a, scale) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), d = x.createImageData(w, h);
  for (let i = 0, j = 0; i < a.length; i += 3, j += 4) { for (let k = 0; k < 3; k++) d.data[j + k] = Math.min(1, a[i + k] / scale) ** 0.25 * 255 + 0.5; d.data[j + 3] = 255; }
  x.putImageData(d, 0, 0); return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("the image could not be saved"))), "image/jpeg", 0.92));
}
const tile = (name) => new Promise((ok) => { const im = new Image(); im.onload = () => ok([0, 1].map((i) => { const n = im.height, c = document.createElement("canvas"); c.width = c.height = n; c.getContext("2d").drawImage(im, i * n, 0, n, n, 0, 0, n, n); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })); im.onerror = () => ok(null); im.src = new URL(`../surface/${name}.jpg`, import.meta.url).href; });

const calm = (signal) => new Promise((ok, no) => (signal && signal.aborted ? no(new DOMException("Cancelled", "AbortError")) : setTimeout(ok, 0)));
// a car or a bin that lights up on the screen is no lamp
const entityOf = (k) => { const lit = (e) => /^light\./.test(e) || (/^switch\./.test(e) && !!k._lampM?.has(e)), by = new Map((k._lamps || []).filter((l) => l.ent && l.m && lit(l.ent)).map((l) => [l.m, l.ent])); return (m) => by.get(m); };

/** The floors above the first lie in the group that is lifted off with the roof, and the walls are lowered when the house is seen from inside: while f runs it is whole, with nothing faded. Nothing is drawn meanwhile. */
function whole(k, f) {
  const g = k._roof, w = k._wall, low = w && w.scale.y, high = k._high, hung = high && high.visible, was = g && { v: g.visible, y: g.position.y }, faded = new Map(), roof = []; k._pSam?.apart();   // the parts that are drawn as one are looked at one by one: a curtain is hidden, the cupboard beside it is not
  if (w) w.scale.y = 1; if (high) high.visible = true;
  if (g) { g.visible = true; g.position.y = 0; for (const m of g.children) { if (OF_ROOF.test(m.name) || m.userData.roof) { if (m.visible) roof.push(m); m.visible = false; } else for (const c of [].concat(m.material || [])) if (!faded.has(c)) faded.set(c, [c.opacity, c.transparent, c.depthWrite]); } }
  for (const c of faded.keys()) { c.opacity = c.userData.baseOp ?? 1; c.transparent = !!c.userData.baseTrans; c.depthWrite = !c.transparent; }
  try { return f(); } finally {
    for (const [c, [opacity, transparent, depthWrite]] of faded) Object.assign(c, { opacity, transparent, depthWrite }); for (const m of roof) m.visible = true;
    if (w) w.scale.y = low; if (high) high.visible = hung; if (g) { g.visible = was.v; g.position.y = was.y; } k._scen.updateMatrixWorld(true); k._pSam?.together();
  }
}

/** Draws one room. ids: the rooms that make it up (one, or several that are one to the eye). open: the boxes of the rooms it is open to, worked out from the walls when it is left out.
    Gives { files: Map(name -> Blob), list, exposure, points: { entity: [x, y] }, w, h } or null for a room without lamps.
    o: signal, pixels, paths, step(done, all). */
export async function renderRoom(k, ids, o = {}) {
  const d = k._modelRefData || k._data, all = (d.room || []).filter((r) => r.box), mine = all.filter((r) => ids.includes(r.id)); if (!mine.length) return null;
  const y = Math.min(...mine.map((r) => r.y || 0)), storey = mine[0].storey || 0, level = all.filter((r) => (r.storey || 0) === storey), boxes = mine.map((r) => r.box), top = y + Math.min(CEILING, ceilOf(d, mine[0]) - 0.02);
  const next = level.filter((r) => !mine.includes(r)), lampOf = entityOf(k);
  const { S, panes, v, open } = whole(k, () => {
    k._scen.updateMatrixWorld(true); const faces = wallFaces(k, boxes, y), near = next.map((r) => r.box), open = o.open || openRooms(boxes, near, faces).map((i) => near[i]), v = roomView(boxes, near, { az: frame(all).az, y, pixels: o.pixels, inner: innerBox(boxes, faces) });
    return { v, open, S: shapes(k._scen, v.cut, y, top + 0.5, lampOf, v.front), panes: windows(k, boxes, y) };
  });
  const known = [...S.glow].map(([entity, g]) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; g.tri.forEach((q, i) => { lo[i % 3] = Math.min(lo[i % 3], q); hi[i % 3] = Math.max(hi[i % 3], q); }); return { entity, n: g.n, at: lo.map((q, i) => (q + hi[i]) / 2), ...lampKind(lo, hi, g.tri, y) }; });
  const lamps = roomLamps(boxes, known, { y, open }); if (!lamps.length) return null;
  const c = v.cut, H = top + 0.02, E = REACH;   // the ceiling is not seen, but it holds the light in and throws it back
  S.parts.push({ only: true, pos: [c[0] - E, H, c[1] - E, c[2] + E, H, c[1] - E, c[2] + E, H, c[3] + E, c[0] - E, H, c[1] - E, c[2] + E, H, c[3] + E, c[0] - E, H, c[3] + E], nor: Array(6).fill([0, -1, 0]).flat(), col: Array(6).fill([...WHITE, 0]).flat(), uv: Array(12).fill(0) });
  const names = [...new Set(S.parts.filter((p) => p.photo).map((p) => p.photo[0]))], files = new Map(await Promise.all(names.map(async (n) => [n, await tile(n)]))), D = new Drawer(v.w, v.h), out = new Map(), list = [], points = {}, given = new Float32Array(v.w * v.h);
  try {
    D.house(S.parts, files); D.view(v, top);
    const jobs = [...(panes.length ? [{ id: "W", panes }] : []), ...lamps.map((l) => ({ id: l.entity.replace(/^[^.]+\./, ""), l }))], paths = o.paths || PATHS;
    for (const [i, j] of jobs.entries()) {
      if (o.step) o.step(i, jobs.length); const rnd = dice(i + 1), L = j.l; D.start();
      const area = j.panes ? j.panes.reduce((s, p) => s + p.m2, 0) : 0, n = L ? Math.max(paths, Math.min(120, L.pts.length)) : paths, flux = L ? [1, 1, 1].map((q) => q * L.watt / n) : NIGHT.map((q) => q * Math.PI * area / n);
      for (let p = 0; p < n; p++) {
        let at, dir = null, power = flux;
        if (L) { const b = L.pts[Math.floor((p + rnd()) / n * L.pts.length) % L.pts.length], a = rnd() * 6.2832, z = 2 * rnd() - 1, s = Math.sqrt(1 - z * z) * L.r; at = [b[0] + Math.cos(a) * s, Math.min(H - 0.04, b[1] + z * L.r), b[2] + Math.sin(a) * s]; }
        else { let q = rnd() * area, w = j.panes[0]; for (w of j.panes) if ((q -= w.m2) <= 0) break; at = w.spot(rnd(), rnd()); dir = w.dir; }
        for (let b = 0; ; b++) {
          D.from(at); D.throw(at, dir, power, b ? 0.3 : 0.0025); if (b === BOUNCES) break;
          const hit = D.lands(rnd, dir); if (!hit) break;
          power = power.map((q, x) => q * hit.colour[x]); if (Math.max(...power) < flux[0] * 0.02) break; at = hit.at; dir = hit.dir;
        }
        if (p % 4 === 3) await calm(o.signal);
      }
      if (L) { const u = D.shine.uniforms; u.id.value = L.n; u.power.value.setScalar(GLOW); D.full(D.shine); const q = v.at(...L.at); if (q) points[L.entity] = q.map((x) => Math.round(x * 1e3) / 1e3); }
      const a = D.picture(), { scale, mean } = levels(a); if (L) for (let q = 0; q < given.length; q++) given[q] += (a[q * 3] + a[q * 3 + 1] + a[q * 3 + 2]) / 3; out.set(j.id + ".jpg", await jpg(v, a, scale)); list.push({ id: j.id, entity: L ? L.entity : null, scale: Math.round(scale * 1e5) / 1e5, mean: Math.round(mean * 1e5) / 1e5 });
    }
  } finally { D.stop(); for (const f of files.values()) if (f) for (const t of f) t.dispose(); }
  out.set("rum.json", new Blob([JSON.stringify(list)], { type: "application/json" }));
  return { files: out, list, points, exposure: exposure(given), w: v.w, h: v.h, open: next.filter((r) => open.includes(r.box)).map((r) => r.id) };
}

/** The faces of the walls that look into the house, for innerBox. */
function wallFaces(k, boxes, y) {
  const out = [], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), lo = [0, 1].map((i) => Math.min(...boxes.map((b) => b[i])) - 1), hi = [2, 3].map((i) => Math.max(...boxes.map((b) => b[i])) + 1);
  k._scen.traverseVisible((o) => {
    if (!o.isMesh || o.isInstancedMesh || !/vagg|wall/.test(o.name + " " + [].concat(o.material).map((m) => m.userData.surface || "").join(" "))) return; const g = o.geometry, P = g.attributes.position, n = g.index ? g.index.count : P.count, all = [];
    for (let t = 0; t + 2 < n; t += 3) {
      [A, B, C].forEach((v, j) => v.fromBufferAttribute(P, g.index ? g.index.getX(t + j) : t + j).applyMatrix4(o.matrixWorld));
      N.subVectors(C, A); V.subVectors(B, A).cross(N); const m2 = V.length() / 2; if (m2 < 0.01) continue; V.divideScalar(2 * m2); const axis = Math.abs(V.x) > 0.99 ? 0 : Math.abs(V.z) > 0.99 ? 1 : -1; if (axis < 0) continue;
      const at = axis ? A.z : A.x, s = axis ? [A.x, B.x, C.x] : [A.z, B.z, C.z], from = Math.min(...s), to = Math.max(...s), f = { axis, sign: Math.sign(axis ? V.z : V.x), at, from, to, m2 }; all.push(f);
      if (Math.max(A.y, B.y, C.y) < y + 0.3 || Math.min(A.y, B.y, C.y) > y + CEILING || at < lo[axis] || at > hi[axis] || to < lo[1 - axis] || from > hi[1 - axis]) continue;
      f.mine = true;
    }
    const turned = insideOut(all); for (const f of all) if (f.mine) { if (turned) f.sign = -f.sign; out.push(f); }
  });
  return out;
}

/** The panes in the outer walls of the room: where the evening comes in. Each has its size, the way in, and a place on it by lot. */
export function windows(k, boxes, y) {
  const glass = new Set((k._windowPane || []).map((w) => w.m)), out = [], mid = (p, q) => (p + q) / 2;
  k._scen.traverseVisible((o) => {
    if (!o.isMesh || ![].concat(o.material).some((m) => glass.has(m) && glassy(m))) return; const { min, max } = new THREE.Box3().setFromObject(o), c = [mid(min.x, max.x), mid(min.z, max.z)]; if (max.y < y + 0.1 || min.y > y + CEILING) return;
    const r = boxes.find((q) => c[0] > q[0] - 0.5 && c[0] < q[2] + 0.5 && c[1] > q[1] - 0.5 && c[1] < q[3] + 0.5); if (!r) return;
    const alongX = max.x - min.x > max.z - min.z, inward = alongX ? (c[1] < mid(r[1], r[3]) ? 1 : -1) : c[0] < mid(r[0], r[2]) ? 1 : -1, wide = alongX ? max.x - min.x : max.z - min.z, high = Math.min(max.y, y + CEILING) - Math.max(min.y, y); if (wide * high < 0.05) return;
    if (alongX ? (inward > 0 ? c[1] > r[1] + 0.6 : c[1] < r[3] - 0.6) : inward > 0 ? c[0] > r[0] + 0.6 : c[0] < r[2] - 0.6) return;   // glass in the middle of the room is not a window
    const off = 0.06 * inward; out.push({ m2: wide * high, dir: alongX ? [0, 0, inward] : [inward, 0, 0], spot: (s, t) => { const Y = Math.max(min.y, y) + t * high; return alongX ? [min.x + s * wide, Y, (inward > 0 ? max.z : min.z) + off] : [(inward > 0 ? max.x : min.x) + off, Y, min.z + s * wide]; } });
  });
  return out;
}
