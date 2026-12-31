// The depth sensor is optional. A switch, a percentage and an unlabelled
// number still answer the older yes/no question, never a depth in centimetres.
const CM = new Map([["cm", 1], ["mm", 0.1], ["m", 100], ["in", 2.54], ['"', 2.54]]);
export function snowDepth(state) {
  const scale = CM.get(String(state?.attributes?.unit_of_measurement ?? "").trim());
  const s = String(state?.state ?? "").trim(), n = Number(s);
  return scale && s && Number.isFinite(n) && n >= 0 ? n * scale : null;
}

export function snowFraction(k) {
  if (!k._snow_on || k._pictureSnow != null || k._snowTest != null || k._season) return null;
  const depth = snowDepth(k._hass?.states?.[k._data?.entityList?.snow]);
  if (depth == null || depth >= 5) return null;
  const t = depth / 5;
  return t * t * (3 - 2 * t);
}

// One repeating, single-channel height field for all homes and all depths.
// Rank the heights so the fraction covered is independent of the noise scales.
const SIZE = 128;
export function snowField() {
  let seed = 41;
  const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  const values = new Float32Array(SIZE * SIZE);
  for (const n of [8, 16, 32, 64]) {
    const grid = Float32Array.from({ length: n * n }, rand);
    const at = (x, y) => grid[(y % n) * n + x % n];
    const blend = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
    for (let j = 0; j < values.length; j++) {
      const x = (j % SIZE) * n / SIZE, z = Math.floor(j / SIZE) * n / SIZE;
      const a = Math.floor(x), b = Math.floor(z);
      const row = y => blend(at(a, y), at(a + 1, y), x - a);
      values[j] += blend(row(b), row(b + 1), z - b) / n;
    }
  }
  const bytes = new Uint8Array(values.length);
  const order = Uint16Array.from(values, (_, i) => i).sort((a, b) => values[a] - values[b]);
  order.forEach((j, rank) => { bytes[j] = Math.floor(256 * rank / values.length); });
  return bytes;
}

let field;
function texture(T) {
  if (!field) {
    field = new T.DataTexture(snowField(), SIZE, SIZE, T.RedFormat);
    field.wrapS = field.wrapT = T.RepeatWrapping;
    field.magFilter = field.minFilter = T.LinearFilter;
    field.needsUpdate = true;
  }
  return field;
}

const active = new WeakMap();
function apply(T, m, fraction, dry, joined = false) {
  let u = active.get(m);
  if (!u && fraction == null) return;
  if (!u) {
    u = { wlSnow: { value: texture(T) }, wlCover: { value: 0 }, wlDry: { value: dry } };
    active.set(m, u);
    const before = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.snowBefore = before;
    m.onBeforeCompile = function(shader, renderer) {
      before.call(this, shader, renderer);
      Object.assign(shader.uniforms, u);
      const common = "varying vec2 wlGround;\n" + (joined ? "varying vec4 wlBase;\n" : "");
      shader.vertexShader = common + (joined ? "attribute vec4 wlSurface;\n" : "") +
        shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
          wlGround = (modelMatrix * vec4(transformed, 1.0)).xz / 16.0;
          ${joined ? "wlBase = wlSurface;" : ""}`);
      shader.fragmentShader = common + "uniform sampler2D wlSnow; uniform float wlCover; uniform vec3 wlDry;\n" +
        shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
          if (wlCover >= 0.0${joined ? " && wlBase.a > 0.5" : ""}) {
            float h = texture2D(wlSnow, wlGround).r;
            diffuseColor.rgb = mix(${joined ? "wlBase.rgb" : "wlDry"}, diffuseColor.rgb, smoothstep(h - 0.035, h + 0.035, wlCover));
          }`);
    };
    m.customProgramCacheKey = () => key + (joined ? "|snow-batch" : "|snow-ground");
    m.needsUpdate = true;
  }
  u.wlCover.value = fraction ?? -1;
  u.wlDry.value = dry;
}

// A merged mesh can contain a lawn, a cleared path and water in one draw.
// Its dry colour and eligibility therefore belong to each vertex.
export function mergedSnow(T, group, fraction) {
  const { me, it } = group;
  if (!me.userData.ground) return;
  if (fraction == null) { apply(T, me.material, null, null, true); return; }
  const geo = me.geometry;
  let attr = geo.getAttribute("wlSurface");
  if (!attr) {
    attr = new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 4), 4);
    geo.setAttribute("wlSurface", attr);
  }
  let changed = false;
  for (const part of it) {
    const u = active.get(part.mat), dry = u?.wlDry.value;
    const on = dry && u.wlCover.value >= 0 ? 1 : 0;
    const rgb = on ? dry.getHex() : -1;
    if (part.snowRGB === rgb) continue;
    part.snowRGB = rgb;
    changed = true;
    for (let i = part.from / 3; i < part.to / 3; i++) attr.setXYZW(i, dry?.r || 0, dry?.g || 0, dry?.b || 0, on);
  }
  if (changed) attr.needsUpdate = true;
  apply(T, me.material, fraction, me.material.color, true);
}

// Snow evens out the edge of a paving stone, a path or a bed of gravel: its sides are not drawn. They are a few centimetres high and stood out as dark
// lines in the snow. A kerb keeps its sides, and so does what is cleared.
const FLAT_MARK = /^mark_(?!kerb_)/;
export function coverSides(k, cleared) {
  for (const { m, n } of k._snow || []) {
    if (!n || !FLAT_MARK.test(n)) continue;
    const on = !!k._snow_on && !cleared?.has(n), mesh = (k._meshPerName?.[n] || []).find((x) => x.material === m), at = mesh?.geometry.getAttribute("position"), normal = mesh?.geometry.getAttribute("normal");
    if (!at || !normal || !!mesh.userData.withSides === on) continue;
    if (on) {
      mesh.userData.withSides = at.array.slice(); let first = -1;
      for (let i = 0; i < at.count; i++) if (Math.abs(normal.getY(i)) < 0.5) { if (first < 0) first = i; at.setXYZ(i, at.getX(first), at.getY(first), at.getZ(first)); }   // all corners in one point: nothing to draw
    } else { at.array.set(mesh.userData.withSides); delete mesh.userData.withSides; }
    at.needsUpdate = true;
    for (const { me, it } of k._pSam?.groups.values() || []) {   // the copy that is drawn together with others, unless the part has left it
      const part = it.find((x) => x.m === mesh); if (!part || k._pSam.resolve?.has(part)) continue;
      const flat = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone(), all = me.geometry.getAttribute("position"); flat.applyMatrix4(mesh.matrix);
      all.array.set(flat.getAttribute("position").array, part.from); all.needsUpdate = true; flat.dispose();
    }
  }
}

export function paintGroundSnow(T, k, cleared) {
  coverSides(k, cleared);
  const fraction = snowFraction(k);
  if (fraction == null && k._snowFraction == null) return;
  k._snowFraction = fraction;
  let ground;
  for (const { m, n, lawn } of k._snow || []) {
    if (m.userData.nameLabel === "mark") ground = m.userData.baseColor;
    else if (!n && !lawn) continue;
    apply(T, m, cleared?.has(n) ? null : fraction, m.userData.baseColor);
  }
  for (const name of ["soft", "far"]) {
    const m = k._scen5?.[name]?.material;
    if (m) apply(T, m, ground ? fraction : null, ground);
  }
  for (const group of k._pSam?.groups.values() || []) mergedSnow(T, group, fraction);
}
