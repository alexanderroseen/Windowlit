

import { THREE } from "../overview.js";

const TONE_MS = 300, NEAR = 15, SLOPE = 0.82, CUT = 0.12;   // CUT: so much of an open wall is left, in metres above the ground floor
const VERT = "varying vec3 vSgV;\n", FRAG = `varying vec3 vSgV; uniform vec3 uSgK; uniform vec3 uSgM; uniform float uSgTone;
float sgBrus(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;
const THROW = `
if (uSgTone > 0.0) { vec2 d = normalize(uSgK.xz - uSgM.xz + vec2(1e-4)), r = vSgV.xz - uSgM.xz; float f = dot(r, d), s = abs(dot(r, vec2(-d.y, d.x)));
  if (f > 0.75 && s < 8.5 && vSgV.y > ${CUT} && uSgTone > sgBrus(gl_FragCoord.xy) * 0.98 + 0.01) discard; }`;   // a clean cut where openAt() says, dots only while it opens: a soft edge of dots flickers when the camera turns

const OPENING = /^(dorr|fonster|garageport)_/;
/* What is left of a wall gets a top: its underside goes up to the cut. Otherwise one looks down into a hollow box, where the underside lies in the same place as the top of the foundation, and the two take turns when the camera moves.
   In a wall that is whole there it is inside the wall, and is not seen. */
const TOP = `
if (uSgTone > 0.0 && normal.y < -0.9) { float y = (modelMatrix * vec4(transformed, 1.0)).y; if (y < ${CUT}) transformed.y += (${CUT} - 0.001 - y) / modelMatrix[1][1]; }`;

const through = (sh, u, top = false) => {
  Object.assign(sh.uniforms, u);
  if (top) sh.vertexShader = "uniform float uSgTone;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>" + TOP);
  sh.vertexShader = VERT + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvSgV = (modelMatrix * vec4(transformed, 1.0)).xyz;");
  sh.fragmentShader = FRAG + sh.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>" + THROW);
};
/* Where the walls are open, one for the whole card. Whoever asks first makes it: what lies on a wall can be there before this file has started. */
const opening = (k) => (k._throughWalls ||= { uSgK: { value: new THREE.Vector3() }, uSgM: { value: new THREE.Vector3() }, uSgTone: { value: 0 } });
/* What lies on a wall opens where the wall does, or it would hang in the air: a glow as a pane of glass, the lines along its top as two threads. */
export function openWithWalls(k, material) {
  const u = opening(k);
  material.onBeforeCompile = (sh) => through(sh, u); material.customProgramCacheKey = () => "sg-on-wall"; return material;
}
/* Is the wall open at this point? */
export function openAt(u, p) {
  if (!u || u.uSgTone.value < 0.5) return false;
  const K = u.uSgK.value, M = u.uSgM.value, dx = K.x - M.x, dz = K.z - M.z, l = Math.hypot(dx, dz) || 1, rx = p.x - M.x, rz = p.z - M.z;
  return (rx * dx + rz * dz) / l > 0.75 && Math.abs((rz * dx - rx * dz) / l) < 8.5 && p.y > CUT;
}

export default {
  start(ctx) {
    const k = (this.k = ctx.card); this.u = opening(k);
    this.tone = 0; this.later = 0; this.back = []; this.connect(); k._drawNow();
  },
  stop() {
    this.u.uSgTone.value = 0;
    for (const [mesh, outOf, fresh] of this.swaps || []) { if (mesh.material === fresh) mesh.material = outOf; }
    const custom = new Set((this.swaps || []).map((b) => b[2])), k = this.k; if (k._allMat) k._allMat = k._allMat.filter((m) => !custom.has(m));
    for (const m of custom) m.dispose(); this.swaps = null;
    for (const [m, f, n] of this.back) { m.onBeforeCompile = f; m.customProgramCacheKey = n; m.needsUpdate = true; }
    this.back = []; if (k._scen) k._drawNow();
  },
  connect() {
    const k = this.k, pair = new Map(), shared = new Set(); this.group = k._wall; this.swaps = [];
    const iWall = new Set(), hollow = new Set(); k._wall.traverse((m) => { iWall.add(m); if (m.isMesh && OPENING.test(m.name)) for (const x of [].concat(m.material)) hollow.add(x); });   // a door and a window have frame, sash and glass inside each other: tops of them all would lie in the same place
    k._scen.traverse((m) => { if (m.isMesh && !iWall.has(m)) for (const x of [].concat(m.material)) shared.add(x); });
    for (const mesh of iWall) {
      const outOf = mesh.material; if (!mesh.isMesh || Array.isArray(outOf) || !(outOf.isMeshLambertMaterial || outOf.isMeshStandardMaterial)) continue;
      let fresh = pair.get(outOf);
      if (!fresh) {
        const before = outOf.onBeforeCompile, keyF = outOf.customProgramCacheKey, top = !hollow.has(outOf), keyName = `sg-vagg|${top ? "top|" : ""}` + (keyF ? keyF.call(outOf) : ""), u = this.u;

        if (shared.has(outOf)) { fresh = outOf.clone(); fresh.userData = Object.assign({}, outOf.userData); if (outOf.userData.baseColor) fresh.userData.baseColor = outOf.userData.baseColor.clone(); k._allMat.push(fresh); } else { fresh = outOf; this.back.push([outOf, before, keyF]); }
        fresh.onBeforeCompile = (sh, r) => {
          if (before) before.call(outOf, sh, r); through(sh, u, top);
        };
        fresh.customProgramCacheKey = () => keyName; fresh.needsUpdate = true; pair.set(outOf, fresh);
      }
      if (fresh !== outOf) { mesh.material = fresh; this.swaps.push([mesh, outOf, fresh]); }
    }
  },

  gone(x) {
    if (this.tone < 0.5) return false;
    let o = x.object; while (o && o !== this.k._wall) o = o.parent; if (!o) return false;
    return openAt(this.u, x.point);
  },
  should() {
    const k = this.k; if (k._displayMode !== 1 || k._gaOn || k._mode.activeOnes().length || !k._controls) return false;
    const f = k._fn.activeOnes.get("items"); if (f && f.turnedOn) return false;
    const c = k._cam.position, m = k._controls.target, d = c.distanceTo(m);
    const more = this.tone > 0 ? 1.04 : 1;   // a wall that has begun to open stays so a little longer: a hand that trembles at the limit would open and close it again and again
    return d < NEAR * more && (c.y - m.y) / d < SLOPE * more;
  },
  instant() {
    const k = this.k; if (!k._scen || !this.swaps) return; if (k._wall !== this.group) { this.back = []; this.connect(); }
    const goal = this.should() ? 1 : 0, now = performance.now(), dt = Math.min(100, now - (this.later || now)); this.later = now;
    this.u.uSgK.value.copy(k._cam.position); this.u.uSgM.value.copy(k._controls.target);
    if (this.tone === goal) { this.later = 0; return; }
    this.tone = k._withoutMotion() ? goal : goal > this.tone ? Math.min(goal, this.tone + Math.max(dt, 1) / TONE_MS) : Math.max(goal, this.tone - Math.max(dt, 1) / TONE_MS);
    this.u.uSgTone.value = this.tone; k._drawNow();
  },
};
