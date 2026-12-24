/* The light of the lamps in a room, worked out beforehand (ULTRA-BAKAT): how much each lamp gives on the floor and the walls, and in the air in six directions.
   Ultra adds the lamps that are on, in their colours, and draws the room with that instead of with point lights: soft shadows and light that has bounced, and the
   model can still be turned. A thing that is moved gets the light of its new place; its old shadow stays until the light is worked out again. */
import * as THREE from "../three.module.min.js";

const POWER = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 4);

/** A file as bak_packa.py writes it, unpacked. null when it is something else. */
export function unpack(j) {
  if (!j || j.v !== 1 || !Array.isArray(j.dim) || !Array.isArray(j.face) || !Array.isArray(j.lights) || typeof j.data !== "string") return null;
  const bytes = Uint8Array.from(atob(j.data), (c) => c.charCodeAt(0)), air = 6 * j.dim[0] * j.dim[1] * j.dim[2], skin = j.face.reduce((s, f) => s + f[1] * f[2], 0);
  if (bytes.length !== j.lights.length * (air + skin)) return null;
  const width = Math.max(...j.face.map((f) => f[1])), rows = j.face.reduce((s, f) => s + f[2], 0);
  const mean = j.lights.map((l, i) => { const at = i * (air + skin) + air; let s = 0; for (let k = 0; k < skin; k++) s += POWER[bytes[at + k]]; return (s * l.skin) / skin; });
  return { ...j, data: null, bytes, mean, air, skin, width, rows };
}

const SAME_ROOM = 0.1, SAME_PLACE = 0.3;   // m
/** Is the room still as large as when its light was worked out? boxes = the rooms of the home now, [x0, z0, x1, z1]. If not, it gets ordinary light until it is worked out again. */
export const fits = (b, boxes) => !Array.isArray(b.parts) || !boxes || b.parts.every((p) => boxes.some((q) => q.every((v, i) => Math.abs(v - p[i]) <= SAME_ROOM)));
/** Does the lamp hang where it did? One that has been moved shines as a point light, from its new place. pos = { x, z } */
export const inPlace = (l, pos) => !Array.isArray(l.at) || !pos || l.at.some(([x, z]) => Math.hypot(pos.x - x, pos.z - z) <= SAME_PLACE);

/** The lamps behind a light group in Home Assistant that are on, also of a group in a group. A lamp stands for itself. */
export function lampsOf(st, ent, seenOnes = new Set()) {
  const s = st[ent], ids = s && s.attributes && s.attributes.entity_id; if (seenOnes.has(ent) || !s || s.state !== "on") return []; seenOnes.add(ent);
  return Array.isArray(ids) && ids.length ? ids.flatMap((e) => lampsOf(st, e, seenOnes)) : [ent];
}

/** Adds the light of lamp i, in the colour c, to the light of its room. acc = { air, skin }: four numbers per point, as the graphics card reads them.
    A lamp that is dimmed or turned off adds the difference, which may be negative: the other lamps are not counted again. */
export function add(b, acc, i, c) {
  const [nx, high, nz] = b.dim, at = i * (b.air + b.skin), l = b.lights[i], put = (out, o, byte, r, g, bl) => { const v = POWER[byte]; out[o] += v * r; out[o + 1] += v * g; out[o + 2] += v * bl; };
  let k = at, a = c.map((v) => v * l.air);
  for (let side = 0; side < 6; side++) for (let z = 0; z < nz; z++) for (let y = 0; y < high; y++) for (let x = 0, o = 4 * nx * ((z * 6 + side) * high + y); x < nx; x++, k++, o += 4) put(acc.air, o, b.bytes[k], a[0], a[1], a[2]);
  a = c.map((v) => v * l.skin); let row = 0;
  for (const [, w, h] of b.face) for (let y = 0; y < h; y++, row++) for (let x = 0, o = 4 * row * b.width; x < w; x++, k++, o += 4) put(acc.skin, o, b.bytes[k], a[0], a[1], a[2]);
}

/** The eye gets used to the light: the more there is, the less each lamp adds. mean = the light on floor and walls, in the units of the point lights. */
export const adapt = (mean) => EYE_FULL / (mean + EYE_HALF);
const EYE_FULL = 1.1, EYE_HALF = 1.6;
/** One eye for the whole home, or the light would jump in every doorway. It looks where there is light: dark rooms do not make a lit one brighter. */
export const seen = (rooms) => { let a = 0, b = 0; for (const { mean, size } of rooms) { a += mean * mean * size; b += mean * size; } return b > 0 ? a / b : 0; };

/** Rectangles w x h laid in rows without lying on each other: where each one goes, and how large the whole is. */
export function shelves(sizes) {
  const width = Math.max(...sizes.map((q) => q[0]), Math.ceil(Math.sqrt(sizes.reduce((s, q) => s + q[0] * q[1], 0)))), at = []; let x = 0, y = 0, deep = 0;
  for (const i of sizes.map((_, n) => n).sort((a, b) => sizes[b][1] - sizes[a][1])) {
    const [w, h] = sizes[i]; if (x + w > width) { x = 0; y += deep; deep = 0; }
    at[i] = [x, y]; x += w; deep = Math.max(deep, h);
  }
  return { at, width, height: y + deep };
}

const CELL = 0.05, EDGE = 0.08;
/** Which room lies where, seen from above: a picture with one point per 5 cm, 0 = none, otherwise the number of the room + 1. Where two meet, the one that reaches furthest in wins. */
export function floorPlan(boxes) {
  const x0 = Math.min(...boxes.map((b) => b[0])) - 0.2, z0 = Math.min(...boxes.map((b) => b[1])) - 0.2, w = Math.ceil((Math.max(...boxes.map((b) => b[2])) + 0.2 - x0) / CELL), h = Math.ceil((Math.max(...boxes.map((b) => b[3])) + 0.2 - z0) / CELL), data = new Uint8Array(w * h);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
    const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL; let best = -EDGE;
    boxes.forEach((b, n) => { const d = Math.min(x - b[0], b[2] - x, z - b[1], b[3] - z); if (d > best) { best = d; data[k] = n + 1; } });
  }
  return { x0, z0, w, h, data };
}

const VERT = "varying vec3 vBkP;\n", FRAG = `varying vec3 vBkP;
uniform float uBkOn, uBkShare, uBkEye; uniform vec4 uBkMap; uniform highp sampler2D uBkPlan, uBkRoom, uBkSkin; uniform highp sampler3D uBkAir;
vec3 bkFace(int room, int i, vec2 at, vec2 t) { vec4 f = texelFetch(uBkRoom, ivec2(5 + i, room), 0); return texture(uBkSkin, (at + vec2(0.0, f.x) + clamp(t * f.yz, vec2(0.5), f.yz - 0.5)) / vec2(textureSize(uBkSkin, 0))).rgb; }
vec3 bkSide(vec3 q, float side, float high, vec3 size) { return texture(uBkAir, vec3(q.x, q.y + side * high, q.z) / size).rgb; }
vec3 bkLight(vec3 p, vec3 n) {
  if (uBkOn < 0.5) return vec3(0.0);
  vec2 m = (p.xz + n.xz * 0.06 - uBkMap.xy) * uBkMap.zw; if (any(lessThan(m, vec2(0.0))) || any(greaterThanEqual(m, vec2(1.0)))) return vec3(0.0);
  int room = int(texture(uBkPlan, m).r * 255.0 + 0.5) - 1; if (room < 0) return vec3(0.0);
  vec4 box = texelFetch(uBkRoom, ivec2(0, room), 0), wall = texelFetch(uBkRoom, ivec2(1, room), 0), level = texelFetch(uBkRoom, ivec2(2, room), 0), air = texelFetch(uBkRoom, ivec2(3, room), 0), skin = texelFetch(uBkRoom, ivec2(4, room), 0);
  if (p.y < -0.08 || p.y > level.y + 0.08) return vec3(0.0);
  vec3 low = vec3(box.x, 0.0, box.y), t = (p - low) / (vec3(box.z, level.y, box.w) - low);
  if (n.y > 0.8 && p.y < level.x + 0.03) return bkFace(room, 0, skin.xy, t.xz);
  if (n.z > 0.9 && abs(p.z - wall.x) < 0.06) return bkFace(room, 1, skin.xy, t.xy);
  if (n.z < -0.9 && abs(p.z - wall.y) < 0.06) return bkFace(room, 2, skin.xy, t.xy);
  if (n.x > 0.9 && abs(p.x - wall.z) < 0.06) return bkFace(room, 3, skin.xy, t.zy);
  if (n.x < -0.9 && abs(p.x - wall.w) < 0.06) return bkFace(room, 4, skin.xy, t.zy);
  vec3 dim = vec3(air.z, level.z, air.w), size = vec3(textureSize(uBkAir, 0)), q = clamp((p + n * 0.125 - low) / (vec3(box.z, level.y, box.w) - low) * dim, vec3(0.5), dim - 0.5) + vec3(air.x, 0.0, air.y), w = n * n, s = step(n, vec3(0.0));
  return w.x * bkSide(q, s.x, dim.y, size) + w.y * bkSide(q, 2.0 + s.y, dim.y, size) + w.z * bkSide(q, 4.0 + s.z, dim.y, size);
}
vec3 bkTaken(vec3 p, vec3 n) {
  vec3 l = bkLight(p, n) * uBkEye; float m = max(max(l.r, max(l.g, l.b)), 1e-4);
  if (uBkShare < 0.0) return l * min(1.0, -uBkShare / m);
  return l * mix(1.0, uBkShare, smoothstep(1.5, 5.0, m)) / (1.0 + max(0.0, m - 1.0) * 0.2);   // right beside a lamp the light levels off, or the wall would be one white spot
}
`;

const GLASS = -2.2;   // the most light a lamp takes from the lamps: inside its own shade it is so near that it would burn white, without any it would look dull
const picture = (T, type, format, data, ...size) => { const t = new T(data, ...size); t.type = type; t.format = format; t.needsUpdate = true; return t; };
/** Numbers of 32 bits here, 16 bits on the graphics card: it does the conversion, and only the room that changed is sent. */
const large = (T, data, ...size) => { const t = picture(T, THREE.FloatType, THREE.RGBAFormat, data, ...size); t.internalFormat = "RGBA16F"; t.minFilter = t.magFilter = THREE.LinearFilter; if (!data) t.source.dataReady = false; return t; };

export class BakedLight {
  constructor(card) {
    this.k = card; this.rooms = [];
    this.u = { uBkOn: { value: 0 }, uBkEye: { value: 1 }, uBkMap: { value: new THREE.Vector4() }, uBkPlan: { value: null }, uBkRoom: { value: null }, uBkAir: { value: null }, uBkSkin: { value: null } };
  }

  /** A material of Ultra that also takes this light. Clear glass right beside a lamp lights up with it. */
  hook(m) {
    const before = m.onBeforeCompile, key = m.customProgramCacheKey.call(m), u = this.u, share = (m.bakedShare = { value: m.transparent && m.opacity < 0.8 ? 4 : 1 });
    m.onBeforeCompile = (sh, r) => {
      before.call(m, sh, r); Object.assign(sh.uniforms, u, { uBkShare: share });
      sh.vertexShader = VERT + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
vec4 bkP = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
bkP = instanceMatrix * bkP;
#endif
vBkP = (modelMatrix * bkP).xyz;`);
      sh.fragmentShader = FRAG + sh.fragmentShader.replace("#include <lights_fragment_maps>", "#include <lights_fragment_maps>\nirradiance += bkTaken(vBkP, inverseTransformDirection(normal, viewMatrix));");
    };
    m.customProgramCacheKey = () => "bk|" + key;
    m.surfaceHook = [m.onBeforeCompile, m.customProgramCacheKey];
    return m;
  }

  /** files = one per room, as bak_packa.py writes them. Those that are something else, or of a room that has changed, are left out. boxes = the rooms of the home. */
  load(files, boxes) {
    const all = files.map(unpack).filter((b) => b && fits(b, boxes)); if (!all.length) return false;
    this.away(); const u = this.u, high = Math.max(...all.map((b) => b.dim[1])), air = shelves(all.map((b) => [b.dim[0], b.dim[2]])), skin = shelves(all.map((b) => [b.width, b.rows])), plan = floorPlan(all.map((b) => b.box)), facts = new Float32Array(40 * all.length);
    this.rooms = all.map((b, n) => {
      const acc = { air: new Float32Array(24 * b.dim[0] * b.dim[1] * b.dim[2]), skin: new Float32Array(4 * b.width * b.rows) }; let row = 0;
      facts.set([...b.box, ...b.walls, b.floor, b.height, b.dim[1], 0, ...air.at[n], b.dim[0], b.dim[2], ...skin.at[n], 0, 0, ...b.face.flatMap(([, w, h]) => { row += h; return [row - h, w, h, 0]; })], 40 * n);
      return { b, acc, on: new Map(), air: large(THREE.Data3DTexture, acc.air, b.dim[0], 6 * b.dim[1], b.dim[2]), skin: large(THREE.DataTexture, acc.skin, b.width, b.rows), airAt: new THREE.Vector3(air.at[n][0], 0, air.at[n][1]), skinAt: new THREE.Vector2(...skin.at[n]) };
    });
    u.uBkAir.value = large(THREE.Data3DTexture, null, air.width, 6 * high, air.height); u.uBkSkin.value = large(THREE.DataTexture, null, skin.width, skin.height);
    u.uBkRoom.value = picture(THREE.DataTexture, THREE.FloatType, THREE.RGBAFormat, facts, 10, all.length); u.uBkPlan.value = picture(THREE.DataTexture, THREE.UnsignedByteType, THREE.RedFormat, plan.data, plan.w, plan.h);
    u.uBkMap.value.set(plan.x0, plan.z0, 1 / (plan.w * CELL), 1 / (plan.h * CELL));
    return true;
  }

  /** Does the light of some room know this lamp? */
  knows(ent) { return this.rooms.some((r) => r.b.lights.some((l) => l.entity.includes(ent))); }

  /** The lamps that are on: lit = [{ ent, I: strength in candela, colour, pos }]. Gives back the ones this light stands for. */
  show(lit) {
    const covered = new Set(), means = []; if (!this.rooms.length) return covered;
    for (const room of this.rooms) {
      const { b } = room, now = new Map(); let mean = 0;
      for (const q of lit) {
        const i = b.lights.findIndex((l) => l.entity.includes(q.ent) && inPlace(l, q.pos)); if (i < 0) continue;
        covered.add(q); const f = (Math.PI * 4 * Math.PI * q.I) / b.lights[i].watt, c = now.get(i) || [0, 0, 0];
        now.set(i, [c[0] + q.colour.r * f, c[1] + q.colour.g * f, c[2] + q.colour.b * f]);
      }
      for (const [i, c] of now) { now.set(i, c.map((v) => +v.toPrecision(3))); mean += b.mean[i] * (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]); }
      means.push({ mean, size: b.skin }); this._change(room, now);
    }
    this._lampsOwn(); this.u.uBkEye.value = adapt(seen(means)); this.u.uBkOn.value = covered.size ? 1 : 0;
    return covered;
  }

  /** Only the lamps that changed are counted, and only a room where one did is sent. */
  _change(room, now) {
    const { b, acc, on } = room; let changed = false;
    for (const i of new Set([...on.keys(), ...now.keys()])) {
      const a = on.get(i) || [0, 0, 0], c = now.get(i) || [0, 0, 0], d = c.map((v, n) => v - a[n]);
      if (d.some((v) => v)) { changed = true; if (now.size) add(b, acc, i, d); }
    }
    room.on = now; if (!changed) return;
    if (!now.size) { acc.air.fill(0); acc.skin.fill(0); }
    const r = this.k._renderer; if (r) { r.copyTextureToTexture(room.air, this.u.uBkAir.value, null, room.airAt); r.copyTextureToTexture(room.skin, this.u.uBkSkin.value, null, room.skinAt); }
  }

  /** A lamp has its own glow, and takes only so much of the light. */
  _lampsOwn() {
    const own = [...(this.k._lamps || []).map((l) => l.m), ...(this.k._glowL || []).flatMap((G) => (G.L && G.L.meshes) || []).flatMap((m) => m.material || [])];
    for (const m of own) if (m && m.bakedShare) m.bakedShare.value = GLASS;
  }

  away() { const u = this.u; for (const t of [u.uBkAir, u.uBkSkin, u.uBkRoom, u.uBkPlan]) if (t.value) { t.value.dispose(); t.value = null; } u.uBkOn.value = 0; this.rooms = []; }
}
