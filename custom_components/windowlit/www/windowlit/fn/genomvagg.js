// U9 p4 Genomskinliga väggar mot kameran (REGISTER NP-2.8-4). Inomhus, nära och i låg vinkel glesas väggarna mellan kameran och det man
// tittar på ut, så att rummet syns. Gles prickning i stället för halvgenomskinlighet: ingen sortering och ingen extra ritning.
// Tonas på 300 ms, direkt vid reducerad rörelse. Aldrig när ett verktyg är öppet (Placera, Inred): där kan väggen vara målet.
// En låg sockel står kvar och visar var väggen går.
import { THREE } from "../oversikt.js";

const TON_MS = 300, NARA = 15, LUTNING = 0.82;   // m från målet, sinus för högsta kameravinkel (ca 55°)
const VERT = "varying vec3 vSgV;\n", FRAG = `varying vec3 vSgV; uniform vec3 uSgK; uniform vec3 uSgM; uniform float uSgTon;
float sgBrus(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;
const KAST = `
if (uSgTon > 0.0) { vec2 d = normalize(uSgK.xz - uSgM.xz + vec2(1e-4)), r = vSgV.xz - uSgM.xz; float f = dot(r, d), s = abs(dot(r, vec2(-d.y, d.x)));
  float g = smoothstep(0.6, 0.9, f) * (1.0 - smoothstep(8.0, 9.0, s)) * smoothstep(0.1, 0.14, vSgV.y); if (g * uSgTon > sgBrus(gl_FragCoord.xy) * 0.98 + 0.01) discard; }`;

export default {
  start(ctx) {
    const k = (this.k = ctx.kort); this.u = { uSgK: { value: new THREE.Vector3() }, uSgM: { value: new THREE.Vector3() }, uSgTon: { value: 0 } };
    this.ton = 0; this.sen = 0; this.ater = []; this.koppla(); k._ritaNu();
  },
  stopp() {
    for (const [mesh, ur, ny] of this.byten || []) { if (mesh.material === ny) mesh.material = ur; }
    const egna = new Set((this.byten || []).map((b) => b[2])), k = this.k; if (k._allaMat) k._allaMat = k._allaMat.filter((m) => !egna.has(m));
    for (const m of egna) m.dispose(); this.byten = null;
    for (const [m, f, n] of this.ater) { m.onBeforeCompile = f; m.customProgramCacheKey = n; m.needsUpdate = true; }
    this.ater = []; if (k._scen) k._ritaNu();
  },
  koppla() {
    const k = this.k, par = new Map(), delade = new Set(); this.grupp = k._vagg; this.byten = [];
    const iVagg = new Set(); k._vagg.traverse((m) => iVagg.add(m));
    k._scen.traverse((m) => { if (m.isMesh && !iVagg.has(m)) for (const x of [].concat(m.material)) delade.add(x); });
    for (const mesh of iVagg) {
      const ur = mesh.material; if (!mesh.isMesh || Array.isArray(ur) || !(ur.isMeshLambertMaterial || ur.isMeshStandardMaterial)) continue;
      let ny = par.get(ur);
      if (!ny) {
        const fore = ur.onBeforeCompile, nyckelF = ur.customProgramCacheKey, nyckel = "sg-vagg|" + (nyckelF ? nyckelF.call(ur) : ""), u = this.u;
        // delas materialet med resten av huset får väggen en kopia, annars (fönster, dörrar) ändras det på plats: kortet håller i just det materialet
        if (delade.has(ur)) { ny = ur.clone(); ny.userData = Object.assign({}, ur.userData); if (ur.userData.basFarg) ny.userData.basFarg = ur.userData.basFarg.clone(); k._allaMat.push(ny); } else { ny = ur; this.ater.push([ur, fore, nyckelF]); }
        ny.onBeforeCompile = (sh, r) => {
          if (fore) fore.call(ur, sh, r); Object.assign(sh.uniforms, u);
          sh.vertexShader = VERT + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvSgV = (modelMatrix * vec4(transformed, 1.0)).xyz;");
          sh.fragmentShader = FRAG + sh.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>" + KAST);
        };
        ny.customProgramCacheKey = () => nyckel; ny.needsUpdate = true; par.set(ur, ny);
      }
      if (ny !== ur) { mesh.material = ny; this.byten.push([mesh, ur, ny]); }
    }
  },
  // träffen (THREE:s intersection) ligger på en bit vägg som inte syns: samma villkor som i KAST
  borta(x) {
    if (this.ton < 0.5) return false;
    let o = x.object; while (o && o !== this.k._vagg) o = o.parent; if (!o) return false;
    const K = this.u.uSgK.value, M = this.u.uSgM.value, dx = K.x - M.x, dz = K.z - M.z, l = Math.hypot(dx, dz) || 1, rx = x.point.x - M.x, rz = x.point.z - M.z;
    return (rx * dx + rz * dz) / l > 0.75 && Math.abs((rz * dx - rx * dz) / l) < 8.5 && x.point.y > 0.12;
  },
  ska() {
    const k = this.k; if (k._visning !== 1 || k._gaPa || k._lage.aktiva().length || !k._controls) return false;
    const f = k._fn.aktiva.get("foremal"); if (f && f.pa) return false;
    const c = k._cam.position, m = k._controls.target, d = c.distanceTo(m);
    return d < NARA && (c.y - m.y) / d < LUTNING;
  },
  tidpunkt() {   // efter varje bild: nästa bild får det nya värdet, och ritas bara om något ändras
    const k = this.k; if (!k._scen || !this.byten) return; if (k._vagg !== this.grupp) { this.ater = []; this.koppla(); }   // huset byggdes om
    const mal = this.ska() ? 1 : 0, nu = performance.now(), dt = Math.min(100, nu - (this.sen || nu)); this.sen = nu;
    this.u.uSgK.value.copy(k._cam.position); this.u.uSgM.value.copy(k._controls.target);
    if (this.ton === mal) { this.sen = 0; return; }
    this.ton = k._utanRorelse() ? mal : mal > this.ton ? Math.min(mal, this.ton + Math.max(dt, 1) / TON_MS) : Math.max(mal, this.ton - Math.max(dt, 1) / TON_MS);
    this.u.uSgTon.value = this.ton; k._ritaNu();
  },
};
