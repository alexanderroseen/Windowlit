/* The photo-like light of Photo mode: the view that is on the screen is drawn many times over, and the mean is the picture. Each time the one light with a shadow stands somewhere else:
   on the disc of the sun or the moon, or somewhere on the sky. That gives shadows with soft edges, and corners and the ground under a table get the less light the less sky they see.
   The lamps take turns in the same way, each with a shadow and from all over its shade, so that their light ends at the walls and a table stands on its own shadow.
   Each time the camera is also moved by less than a point, which gives smooth edges, and with depth of field over the opening of the lens.
   The surfaces, lamps and looks of the home are the ordinary ones, and everything is put back after each step, so the house can be drawn as usual in between. */
import { THREE } from "../overview.js";
import { FullScreenQuad } from "../Pass.js";

const TURN = 2.399963229728653, SUN_WIDE = 0.022, BULB = 0.1, PAINTED = 0.5, MORE = 1.5, FILL = 0.3, NO_SHADOW = /^(himmel|sky|scen_|vader_|sol_|snitt)/;   // FILL: the part of the sky that reaches everywhere, as light thrown back by walls and floors does

/** Where the light stands in each of n pictures. sun, moon: their strength; the sky gets the rest. Every kind is spread evenly over the row, so that a picture that is not finished is right too.
    Gives [{ kind, u, v, share }]: u and v say where on the disc or the sky, share how much stronger the light is for being there only now and then. */
export function plan(n, { sun = 0, moon = 0 } = {}) {
  const s = sun > 0.05 ? Math.max(1, Math.round(n * 0.3)) : 0, m = moon > 0.05 ? Math.max(1, Math.round(n * 0.12)) : 0, count = { sun: s, moon: m, sky: n - s - m }, done = { sun: 0, moon: 0, sky: 0 }, out = [];
  for (let i = 0; i < n; i++) {
    const kind = Object.keys(count).filter((k) => done[k] < count[k]).sort((a, b) => (done[a] + 0.5) / count[a] - (done[b] + 0.5) / count[b])[0], j = done[kind]++, c = count[kind];
    out.push({ kind, u: kind === "sky" ? halton(j + 1, 2) : (j + 0.5) / c, v: kind === "sky" ? halton(j + 1, 3) : (j * TURN / (2 * Math.PI)) % 1, share: n / c });
  }
  return out;
}
/** Which of the lamps is lit in each of n pictures, and how much stronger it is for that: [[lamp, share]]. Every lamp gets as many pictures as the others, or one more. */
export function turns(n, lamps) { const c = Array.from({ length: lamps }, (_, l) => Math.ceil((n - l) / lamps)); return Array.from({ length: n }, (_, i) => (lamps ? [i % lamps, n / c[i % lamps]] : null)); }
/** Numbers between 0 and 1 that fill the gaps between those before them. */
export function halton(i, base) { let f = 1, r = 0; while (i > 0) { f /= base; r += f * (i % base); i = Math.floor(i / base); } return r; }
/** A direction on the sky, [x, y, z] with y up, everywhere as likely. */
export function onSky(u, v) { const y = 0.03 + 0.97 * u, s = Math.sqrt(1 - y * y), a = 2 * Math.PI * v; return [Math.cos(a) * s, y, Math.sin(a) * s]; }
/** A point on a disc with the radius one, everywhere as likely. */
export function onDisc(u, v) { const r = Math.sqrt(u), a = 2 * Math.PI * v; return [Math.cos(a) * r, Math.sin(a) * r]; }

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const quad = (fragmentShader, uniforms, more) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...more }));
const casts = (m) => m && m.visible && !m.transparent && m.depthWrite !== false && m.blending === THREE.NormalBlending && !m.isMeshBasicMaterial && !m.isShaderMaterial;

export class PhotoLight {
  /** w, h: points; n: how many times; lens: { opening, focus } or null for everything sharp. */
  constructor(card, { w, h, n = 96, lens = null }) {
    this.k = card; this.r = card._renderer; this.w = w; this.h = h; this.n = n; this.lens = lens; this.i = 0;
    const gl = this.r.getContext(), sharp = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false };
    const fine = gl.getExtension("EXT_color_buffer_float") && gl.getExtension("EXT_float_blend");
    this.one = new THREE.WebGLRenderTarget(w, h, { ...sharp, type: THREE.HalfFloatType });
    this.sum = new THREE.WebGLRenderTarget(w, h, { ...sharp, type: fine ? THREE.FloatType : THREE.HalfFloatType, depthBuffer: false });
    this.add = quad("uniform sampler2D t; uniform float f; varying vec2 vUv; void main(){ gl_FragColor = clamp(texture2D(t, vUv), -60.0, 60.0) * f; }", { t: { value: this.one.texture }, f: { value: 1 / n } },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true, toneMapped: false });
    const show = "uniform sampler2D t; uniform float f; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv) * f;";
    this.raw = quad(show + " }", { t: { value: this.sum.texture }, f: { value: 1 } }, { toneMapped: false });
    this.seen = quad(show + "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }", { t: { value: this.sum.texture }, f: { value: 1 } });
    const k = card; this.plan = plan(n, { sun: k._sun.intensity, moon: k._moon.intensity });
    const lit = (k._point || []).filter((l) => l.visible && l.intensity > 0); this.turns = turns(n, Math.min(lit.length, n)); this.bulb = lit.length ? lit[0] : null;
    if (this.bulb) { const q = this.bulb.shadow; q.mapSize.set(512, 512); Object.assign(q, { bias: -0.004, normalBias: 0.03, radius: 2, intensity: 1 - FILL }); q.camera.near = 0.25; }
    this.lent = this.r.shadowMap.enabled ? null : this.lend();
    const was = this.r.getRenderTarget(); this.r.setRenderTarget(this.sum); this.r.clear(); this.r.setRenderTarget(was);
  }
  get part() { return this.i / this.n; }
  /** On Low and Medium nothing has a shadow: what is solid gets one while the picture is made. */
  lend() {
    const k = this.k, s = k._sun.shadow, was = [], side = Math.min(2048, k._maxTex || 2048), c = s.camera;
    k._scen.traverse((o) => {
      if (!o.isMesh || NO_SHADOW.test(o.name || "")) return; const ms = [].concat(o.material), solid = ms.some(casts); if (!solid) return;
      was.push([o, o.castShadow, o.receiveShadow]); o.castShadow = true; o.receiveShadow = true;
    });
    const old = { size: s.mapSize.clone(), bias: s.bias, normalBias: s.normalBias, radius: s.radius, box: [c.left, c.right, c.top, c.bottom, c.near, c.far] };
    s.mapSize.set(side, side); Object.assign(c, { left: -28, right: 28, top: 28, bottom: -28, near: 5, far: 180 }); c.updateProjectionMatrix(); Object.assign(s, { bias: -0.0015, normalBias: 0.05, radius: 2 });
    return () => { for (const [o, a, b] of was) { o.castShadow = a; o.receiveShadow = b; } s.mapSize.copy(old.size); Object.assign(s, { bias: old.bias, normalBias: old.normalBias, radius: old.radius }); [c.left, c.right, c.top, c.bottom, c.near, c.far] = old.box; c.updateProjectionMatrix(); if (s.map) { s.map.dispose(); s.map = null; } };
  }
  /** What is painted on for the eye and is no light is taken down meanwhile: the floor that glows in a lit room, and the light on it that knows no shadow. Gives the way back. */
  plain() {
    const k = this.k, back = [];
    for (const g of k._floor || []) {
      const m = g.m, on = k._flow?.of.get(g)?.u.wlFlowOn.value, c = m.color.clone(), e = m.emissiveIntensity, x = on?.x; back.push(() => { m.color.copy(c); m.emissiveIntensity = e; if (on) on.x = x; });
      if (m.userData.baseColor) m.color.copy(m.userData.baseColor); m.emissiveIntensity = e * 0.15; if (on) on.x = 0;
    }
    if (this.bulb) for (const n of ["indoor", "tables"]) { const m = k._ljk?.mesh[n]?.material; if (m?.color) { const c = m.color.clone(); back.push(() => m.color.copy(c)); m.color.multiplyScalar(PAINTED); } }
    return () => { for (const f of back) f(); };
  }
  /** Draws the next ones until ms have gone, at least one. True when all are drawn. */
  step(ms = 30) {
    const t0 = performance.now(), { k, r } = this, { _sun: sun, _moon: moon, _hemi: hemi, _cam: cam, _scen: scene } = k, px = new Float32Array(4);
    const L = { sun: { dir: sun.position.clone().sub(sun.target.position).normalize(), colour: sun.color.clone(), I: sun.intensity }, moon: { dir: moon.position.clone().sub(moon.target.position).normalize(), colour: moon.color.clone(), I: moon.intensity }, sky: { colour: hemi.color.clone(), I: hemi.intensity } };
    const was = { at: sun.position.clone(), cast: sun.castShadow, enabled: r.shadowMap.enabled, auto: r.shadowMap.autoUpdate, clear: r.autoClear, goal: r.getRenderTarget(), env: scene.environmentIntensity, eye: cam.position.clone(), P: cam.projectionMatrix.clone(), Pi: cam.projectionMatrixInverse.clone() };
    const lit = this.bulb ? k._point.filter((l) => l.visible && l.intensity > 0).map((l) => ({ l, at: l.position.clone(), colour: l.color.clone(), I: l.intensity, far: l.distance, decay: l.decay })) : [], bulb = this.bulb;
    const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), D2 = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
    cam.updateMatrixWorld(); right.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1);
    const back = this.plain();
    try {
      r.shadowMap.enabled = true; r.shadowMap.autoUpdate = true; sun.castShadow = true; moon.intensity = 0; hemi.color.multiplyScalar(FILL); if (was.env != null) scene.environmentIntensity = was.env * (FILL + 0.15);
      for (const q of lit) q.l.intensity = 0; if (bulb) bulb.castShadow = true;
      do {
        const q = this.plan[this.i], S = L[q.kind], i = this.i;
        if (q.kind === "sky") { D.set(...onSky(q.u, q.v)); sun.intensity = 2 * S.I * (1 - FILL) * q.share; }   // from the whole sky a level floor gets what the light of the sky gave it: half of 2
        else { A.set(0, 1, 0).cross(S.dir); if (A.lengthSq() < 1e-6) A.set(1, 0, 0); A.normalize(); B.crossVectors(S.dir, A); const [x, y] = onDisc(q.u, q.v); D.copy(S.dir).addScaledVector(A, x * SUN_WIDE).addScaledVector(B, y * SUN_WIDE).normalize(); sun.intensity = S.I * q.share; }
        const [l, share] = this.turns[i] || [], lamp = lit[l];
        if (lamp) { const d = onSky(halton(i + 1, 5), halton(i + 1, 7)); bulb.position.copy(lamp.at).addScaledVector(D2.set(d[0], i & 1 ? d[1] : -d[1], d[2]), BULB * Math.cbrt(halton(i + 1, 11))); bulb.color.copy(lamp.colour); bulb.distance = lamp.far; bulb.decay = lamp.decay; bulb.intensity = lamp.I * share * MORE; } else if (bulb) bulb.intensity = 0;
        sun.color.copy(S.colour); sun.position.copy(sun.target.position).addScaledVector(D, 90);
        const E = cam.projectionMatrix.copy(was.P).elements; cam.position.copy(was.eye);
        E[8] += (halton(i + 1, 2) - 0.5) * 2 / this.w; E[9] += (halton(i + 1, 3) - 0.5) * 2 / this.h;
        if (this.lens) { const F = this.lens.focus, R = this.lens.opening * 0.036 * F / E[5], [x, y] = onDisc(halton(i + 1, 5), halton(i + 1, 7)); cam.position.addScaledVector(right, x * R).addScaledVector(up, y * R); E[8] -= E[0] * x * R / F; E[9] -= E[5] * y * R / F; }
        cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
        r.autoClear = true; r.setRenderTarget(this.one); r.render(scene, cam);
        r.autoClear = false; r.setRenderTarget(this.sum); this.add.render(r); this.i++;
        r.readRenderTargetPixels(this.sum, 0, 0, 1, 1, px);   // waits for the graphics, or the time would be that of asking only
      } while (this.i < this.n && performance.now() - t0 < ms);
    } finally {
      back(); if (bulb) bulb.castShadow = false; for (const q of lit) { q.l.position.copy(q.at); q.l.color.copy(q.colour); Object.assign(q.l, { intensity: q.I, distance: q.far, decay: q.decay }); }
      sun.position.copy(was.at); sun.color.copy(L.sun.colour); sun.intensity = L.sun.I; sun.castShadow = was.cast; moon.intensity = L.moon.I; hemi.color.copy(L.sky.colour); if (was.env != null) scene.environmentIntensity = was.env;
      cam.position.copy(was.eye); cam.projectionMatrix.copy(was.P); cam.projectionMatrixInverse.copy(was.Pi); cam.updateMatrixWorld();
      Object.assign(r.shadowMap, { enabled: was.enabled, autoUpdate: was.auto, needsUpdate: true }); r.autoClear = was.clear; r.setRenderTarget(was.goal);
    }
    return this.i >= this.n;
  }
  /** Shows what is drawn so far on the canvas of the house, through the same last steps as every picture of it: glow, and the colours of the look. */
  show() {
    const { r, k } = this, c = k._composer, f = this.n / Math.max(1, this.i);
    if (!c) { this.seen.material.uniforms.f.value = f; r.setRenderTarget(null); this.seen.render(r); return; }
    const first = c.passes[0], off = c.passes.filter((p) => p.photo || p === k._real?.ao).filter((p) => p.enabled); this.raw.material.uniforms.f.value = f;
    first.render = (q, write, read) => { q.setRenderTarget(first.renderToScreen ? null : read); this.raw.render(q); };
    for (const p of off) p.enabled = false;
    try { c.render(); } finally { delete first.render; for (const p of off) p.enabled = true; }
  }
  stop() {
    if (this.stopped) return; this.stopped = true; this.lent?.(); const q = this.bulb?.shadow; if (q?.map) { q.map.dispose(); q.map = null; } for (const t of [this.one, this.sum]) t.dispose(); 
    for (const q of [this.add, this.raw, this.seen]) { q.material.dispose(); q.dispose(); }
  }
}
