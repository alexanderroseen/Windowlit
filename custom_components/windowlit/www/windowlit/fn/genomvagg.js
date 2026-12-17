// U9 p4 Genomskinliga väggar mot kameran (REGISTER NP-2.8-4). Inomhus, nära och i låg vinkel glesas väggarna mellan kameran och det man
// tittar på ut, så att rummet syns. Gles prickning i stället för halvgenomskinlighet: ingen sortering och ingen extra ritning.
// Tonas på 300 ms, direkt vid reducerad rörelse. Aldrig när ett verktyg är öppet (Placera, Inred): där kan väggen vara målet.
// En låg sockel står kvar och visar var väggen går.
import { THREE } from "../oversikt.js";

const TONE_MS = 300, NEAR = 15, SLOPE = 0.82;   // m från målet, sinus för högsta kameravinkel (ca 55°)
const VERT = "varying vec3 vSgV;\n", FRAG = `varying vec3 vSgV; uniform vec3 uSgK; uniform vec3 uSgM; uniform float uSgTon;
float sgBrus(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;
const THROW = `
if (uSgTon > 0.0) { vec2 d = normalize(uSgK.xz - uSgM.xz + vec2(1e-4)), r = vSgV.xz - uSgM.xz; float f = dot(r, d), s = abs(dot(r, vec2(-d.y, d.x)));
  float g = smoothstep(0.6, 0.9, f) * (1.0 - smoothstep(8.0, 9.0, s)) * smoothstep(0.1, 0.14, vSgV.y); if (g * uSgTon > sgBrus(gl_FragCoord.xy) * 0.98 + 0.01) discard; }`;

export default {
  start(ctx) {
    const k = (this.k = ctx.card); this.u = { uSgK: { value: new THREE.Vector3() }, uSgM: { value: new THREE.Vector3() }, uSgTone: { value: 0 } };
    this.tone = 0; this.later = 0; this.back = []; this.connect(); k._drawNow();
  },
  stop() {
    for (const [mesh, outOf, fresh] of this.swaps || []) { if (mesh.material === fresh) mesh.material = outOf; }
    const custom = new Set((this.swaps || []).map((b) => b[2])), k = this.k; if (k._allMat) k._allMat = k._allMat.filter((m) => !custom.has(m));
    for (const m of custom) m.dispose(); this.swaps = null;
    for (const [m, f, n] of this.back) { m.onBeforeCompile = f; m.customProgramCacheKey = n; m.needsUpdate = true; }
    this.back = []; if (k._scen) k._drawNow();
  },
  connect() {
    const k = this.k, pair = new Map(), shared = new Set(); this.group = k._wall; this.swaps = [];
    const iWall = new Set(); k._wall.traverse((m) => iWall.add(m));
    k._scen.traverse((m) => { if (m.isMesh && !iWall.has(m)) for (const x of [].concat(m.material)) shared.add(x); });
    for (const mesh of iWall) {
      const outOf = mesh.material; if (!mesh.isMesh || Array.isArray(outOf) || !(outOf.isMeshLambertMaterial || outOf.isMeshStandardMaterial)) continue;
      let fresh = pair.get(outOf);
      if (!fresh) {
        const before = outOf.onBeforeCompile, keyF = outOf.customProgramCacheKey, keyName = "sg-vagg|" + (keyF ? keyF.call(outOf) : ""), u = this.u;
        // delas materialet med resten av huset får väggen en kopia, annars (fönster, dörrar) ändras det på plats: kortet håller i just det materialet
        if (shared.has(outOf)) { fresh = outOf.clone(); fresh.userData = Object.assign({}, outOf.userData); if (outOf.userData.baseColor) fresh.userData.baseColor = outOf.userData.baseColor.clone(); k._allMat.push(fresh); } else { fresh = outOf; this.back.push([outOf, before, keyF]); }
        fresh.onBeforeCompile = (sh, r) => {
          if (before) before.call(outOf, sh, r); Object.assign(sh.uniforms, u);
          sh.vertexShader = VERT + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvSgV = (modelMatrix * vec4(transformed, 1.0)).xyz;");
          sh.fragmentShader = FRAG + sh.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>" + THROW);
        };
        fresh.customProgramCacheKey = () => keyName; fresh.needsUpdate = true; pair.set(outOf, fresh);
      }
      if (fresh !== outOf) { mesh.material = fresh; this.swaps.push([mesh, outOf, fresh]); }
    }
  },
  // träffen (THREE:s intersection) ligger på en bit vägg som inte syns: samma villkor som i KAST
  gone(x) {
    if (this.tone < 0.5) return false;
    let o = x.object; while (o && o !== this.k._wall) o = o.parent; if (!o) return false;
    const K = this.u.uSgK.value, M = this.u.uSgM.value, dx = K.x - M.x, dz = K.z - M.z, l = Math.hypot(dx, dz) || 1, rx = x.point.x - M.x, rz = x.point.z - M.z;
    return (rx * dx + rz * dz) / l > 0.75 && Math.abs((rz * dx - rx * dz) / l) < 8.5 && x.point.y > 0.12;
  },
  should() {
    const k = this.k; if (k._displayMode !== 1 || k._gaOn || k._mode.activeOnes().length || !k._controls) return false;
    const f = k._fn.activeOnes.get("items"); if (f && f.turnedOn) return false;
    const c = k._cam.position, m = k._controls.target, d = c.distanceTo(m);
    return d < NEAR && (c.y - m.y) / d < SLOPE;
  },
  instant() {   // efter varje bild: nästa bild får det nya värdet, och ritas bara om något ändras
    const k = this.k; if (!k._scen || !this.swaps) return; if (k._wall !== this.group) { this.back = []; this.connect(); }   // huset byggdes om
    const goal = this.should() ? 1 : 0, now = performance.now(), dt = Math.min(100, now - (this.later || now)); this.later = now;
    this.u.uSgK.value.copy(k._cam.position); this.u.uSgM.value.copy(k._controls.target);
    if (this.tone === goal) { this.later = 0; return; }
    this.tone = k._withoutMotion() ? goal : goal > this.tone ? Math.min(goal, this.tone + Math.max(dt, 1) / TONE_MS) : Math.max(goal, this.tone - Math.max(dt, 1) / TONE_MS);
    this.u.uSgTone.value = this.tone; k._drawNow();
  },
};
