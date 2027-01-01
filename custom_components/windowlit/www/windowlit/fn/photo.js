








import { say, shortDate } from "./lang.js";
import { occupied } from "./indoor-camera.js";
import { THREE, esc, number, styleEl } from "../overview.js";
import { Pass, FullScreenQuad } from "../Pass.js";

const CAMERA = `<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 7.2 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.2L15 4zm3 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9m0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5"/></svg>`;
const CSS = `.fotopanel{flex:1 1 100%;box-sizing:border-box;padding:4px 0 6px;color:var(--sg-text);font-size:var(--sg-fs)}
  .fotopanel[hidden],.fotofokus[hidden]{display:none}
  .fotopanel .fh{display:flex;align-items:center;gap:8px;margin-bottom:4px}
  .fotopanel h2{font-size:var(--sg-fs);margin:0;flex:1}
  .fotopanel .fg{display:flex;flex-wrap:wrap;gap:8px 14px}
  .fotopanel fieldset{border:1px solid var(--sg-kant-svag);border-radius:var(--sg-r);margin:0;padding:4px 8px 8px;display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;flex:1 1 260px}
  .fotopanel legend{padding:0 4px;color:var(--sg-text-2)}
  .fotopanel button{min-height:44px;min-width:44px;padding:0 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .fotopanel button[aria-pressed=true]{border:2px solid var(--sg-aktiv);background:var(--sg-kontroll)}
  .fotopanel button[aria-pressed=true]::before{content:"✓ " / ""}
  .fotopanel button:disabled{opacity:.55;cursor:default}
  .fotopanel button:focus-visible,.fotopanel input:focus-visible,.fotopanel select:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .fotopanel label{display:flex;align-items:center;gap:6px;min-height:44px}
  .fotopanel input[type=range]{width:130px;min-height:44px;accent-color:var(--sg-aktiv)}
  .fotopanel input[type=checkbox]{width:22px;height:22px;accent-color:var(--sg-aktiv)}
  .fotopanel select{min-height:44px;border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);border:1px solid var(--sg-kant);font:inherit;padding:0 8px}
  .fotopanel .fs{margin:6px 0 0;min-height:1.3em;color:var(--sg-text)}
  .fotoljus{position:absolute;pointer-events:none}
  .fotoljus[hidden]{display:none}
  .fotofokus{position:absolute;inset:0;z-index:4;cursor:crosshair;background:transparent}
  .fotodolj{visibility:hidden!important}
  @media (prefers-reduced-motion:reduce){.fotopanel *{transition:none!important}}`;


const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const DOF_FRAG = `#include <packing>
uniform sampler2D tDiffuse; uniform sampler2D tDepth; uniform float uNear, uFar, uFocus, uMax; uniform vec2 uPx; varying vec2 vUv;
const int N = 64;
float zv(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar); }
float coc(float z) { return uMax * clamp(abs(1.0 - uFocus / max(z, 1e-3)), 0.0, 1.0); }
void main() {
  vec4 c0 = texture2D(tDiffuse, vUv); float z0 = zv(vUv), r0 = coc(z0);
  vec3 s = c0.rgb; float w = 1.0;
  for (int i = 0; i < N; i++) {
    float fi = float(i), rr = sqrt((fi + 0.5) / float(N)) * uMax, a = fi * 2.39996323;
    vec2 o = vec2(cos(a), sin(a)) * rr * uPx;
    float zs = zv(vUv + o), rs = coc(zs);
    float r = zs > z0 ? min(rs, r0) : rs;
    float k = smoothstep(rr - 1.0, rr + 1.0, r);
    s += texture2D(tDiffuse, vUv + o).rgb * k; w += k;
  }
  gl_FragColor = vec4(s / w, c0.a);
}`;

class CursorPass extends Pass {
  constructor(part) { super(); this.part = part; this.needsSwap = false; this.photo = true; }
  render(r, w, read) { this.part.depth = read.depthTexture || null; }
}
class DofPass extends Pass {
  constructor(part) {
    super(); this.part = part; this.photo = true;   // photo: left out where the light is worked out, there the lens is real
    this.m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: DOF_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uNear: { value: 1 }, uFar: { value: 300 }, uFocus: { value: 10 }, uMax: { value: 8 }, uPx: { value: new THREE.Vector2() } } });
    this.q = new FullScreenQuad(this.m);

    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.copyOfM = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }`,
      depthTest: false, depthWrite: false, uniforms: { t: { value: this.rt.texture } } });
    this.copyOf = new FullScreenQuad(this.copyOfM);
  }
  setSize(w, h) { this.m.uniforms.uPx.value.set(1 / w, 1 / h); this.h = h; this.rt.setSize(w, h); }
  render(r, write, read) {
    const u = this.m.uniforms, d = this.part, cam = d.cam();
    u.tDiffuse.value = read.texture; u.tDepth.value = d.depth;
    u.uNear.value = cam.near; u.uFar.value = cam.far; u.uFocus.value = d.focus(); u.uMax.value = d.depth ? d.opening * 0.018 * (this.h || 1) : 0;
    r.setRenderTarget(this.rt); this.q.render(r);
    r.setRenderTarget(this.renderToScreen ? null : write); this.copyOf.render(r);
  }
  dispose() { this.m.dispose(); this.q.dispose(); this.rt.dispose(); this.copyOfM.dispose(); this.copyOf.dispose(); }
}

const mmToFov = (mm) => 2 * Math.atan(12 / mm) * 180 / Math.PI;
const fovToMm = (f) => 12 / Math.tan(f * Math.PI / 360);
const ease = (t) => t * t * (3 - 2 * t);
/** The date written in the picture: 3 Apr 2026, Apr 3, 2026 or 3.4.2026. */
export const withYear = (h, d) => { const s = shortDate(h, d); return s + (/^\d+\.\d+\.$/.test(s) ? "" : /\d$/.test(s) ? ", " : " ") + d.getFullYear(); };
const nowText = () => new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", "");

const SYMBOL = /^(cameras|energy|kameror|energi|energi_rum|oppet_ytor|givare|zigbee|zigbee_natt|natet|natet_lankar|sensorplanering|markering)$|^sensor_|skylt|_sign$|^robot/;
const TRACKS ={ around: "Around the house", in: "Fly-in", custom: "My views" };

export default {
  start(ctx) {
    this.k = ctx.card; this.turnedOn = false; this.views = [];
    this.rad = this.k._ovRow("photo");
    this.rad.innerHTML = `${CAMERA}<span class="ovt"><b>Photo mode</b> – free camera, depth of field, high-resolution image and video.</span><div class="ovk"><button type="button" data-foto="toggle" aria-pressed="false">Photo mode</button></div>`;
    this.rowButton = this.rad.querySelector("button");
    this.rowButton.addEventListener("click", () => (this.turnedOn ? this.of() : this.onKind()));
    this.unmode = this.k._mode?.register?.({ id: "photo", nameLabel: "Photo mode", active: () => this.turnedOn, close: () => this.of(true) });   // leaving its page ends it: the buttons in the picture of the house come back
  },


  onKind() {
    const k = this.k; if (this.turnedOn || !k._scen || !k._controls) return;
    if (k._gaOn) { occupied(this.rad); return; }
    this.turnedOn = true; this.light = false; this.saving = null; this.rowButton.setAttribute("aria-pressed", "true"); this.rowButton.textContent = "Exit photo mode";
    const c = k._controls;
    this.before = { min: c.minDistance, max: c.maxDistance, pmin: c.minPolarAngle, pmax: c.maxPolarAngle, fov: k._cam.fov, gr: k._panLimit };
    this.free = false; this.dof = false; this.opening = 0.5; this.autoFocus = true; this.focusM = 12; this.symbols = false;
    this.mm = Math.round(fovToMm(k._cam.fov));

    const org = Object.getPrototypeOf(k)._size;
    k._size = function () { org.call(this); if (this._photoFov) { this._cam.fov = this._photoFov; this._cam.updateProjectionMatrix(); } };
    const self = this, before = Object.getPrototypeOf(k)._hiddenOnesBefore;   // some symbols are shown again when they are scaled, just before the house is drawn
    k._hiddenOnesBefore = function () { before.call(this); if (!self.symbols) self.symbolsShow(false); };
    this.hide(true);
    this.symbolsShow(false);
    this.buildPanel();
    this.tangent = (e) => this.tangentDownward(e);
    k._canvas.addEventListener("keydown", this.tangent);
    this.status("Photo mode is on. The buttons are not shown in the image.");
    k._sheet?.step?.("photo", { open: () => this.turnedOn && (!this.focusSurface.hidden || !!this.film || !!this.saving), close: () => this.inward() });
    k._drawNow();
  },
  /** Choosing the focus, a film that plays or an image that is being saved is stopped first. True when there was one. */
  inward() {
    if (!this.focusSurface.hidden) { this.focusSurface.hidden = true; this.status("Focus selection cancelled."); this.q("choose").focus(); return true; }
    if (this.film) { this.haltFilm(); return true; }
    if (this.saving) { this.haltSaving(); return true; }
    return false;
  },
  /** Escape in the photo panel and in the picture: the same step as the arrow in the panel. */
  back() { const P = this.k._sheet; if (P?.back && P.v?.returnTo && this.rad.closest?.(".sgark")) return P.back(); if (!this.inward()) this.of(); },
  of(silent) {
    const k = this.k; if (!this.turnedOn) return;
    k._sheet?.step?.("photo", null);
    this.haltFilm(true); this.haltSaving(); this.assignLight(false, true);
    this.turnedOn = false; this.rowButton.setAttribute("aria-pressed", "false"); this.rowButton.textContent = "Photo mode";
    this.assignFree(false); this.assignDof(false);
    delete k._size; delete k._hiddenOnesBefore; k._photoFov = null;
    if (k._cam) { k._size(); }
    this.symbolsShow(true);
    this.hide(false);
    k._canvas.removeEventListener("keydown", this.tangent);
    for (const e of [this.panel, this.focusSurface, this.style]) if (e) e.remove();
    this.panel = this.focusSurface = this.style = null;
    if (!silent) this.rowButton.focus();
    k._drawNow();
  },
  hide(turnedOn) {
    const k = this.k;
    if (turnedOn) {
      this.hiddenOnes = [...k._frame_el.children].filter((e) => e !== k._canvas && e.tagName !== "STYLE" && !e.classList.contains("fotodolj"));
      for (const e of this.hiddenOnes) { e.classList.add("fotodolj"); e.inert = true; }
    } else {
      for (const e of this.hiddenOnes || []) { e.classList.remove("fotodolj"); e.inert = false; }
      this.hiddenOnes = null;
    }
  },
  symbolsShow(turnedOn) {
    const k = this.k; if (!k._scen) return;
    k._symbHiddenOnes = !turnedOn;
    if (turnedOn) { for (const o of this.stowed || []) o.visible = true; this.stowed = null; return; }
    const g = this.stowed = this.stowed || new Set();   // userData.dir: the sun and the moon (fn/sky-bodies.js) are sky, not symbols
    k._scen.traverse((o) => { if (o.visible && !o.userData.dir && (o.isSprite || SYMBOL.test(o.name || ""))) { o.visible = false; g.add(o); } });
    if (k._darkMesh && k._darkMesh.visible) { k._darkMesh.visible = false; g.add(k._darkMesh); }
  },


  buildPanel() {
    const k = this.k, el = k._frame_el;
    this.style = styleEl(CSS);
    const p = document.createElement("section"); p.className = "fotopanel"; p.setAttribute("aria-labelledby", "fotorubrik");
    const rec = this.filmType();
    p.innerHTML = `<h2 id="fotorubrik" class="visually-hidden" tabindex="-1" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Photo mode</h2>
      <div class="fg">
      <fieldset><legend>Camera</legend>
        <button type="button" data-f="free" aria-pressed="false">Free camera</button>
        <label>Focal length <input type="range" data-f="mm" min="14" max="200" step="1" value="${this.mm}" aria-valuetext="${this.mm} mm"><span id="fotomm">${this.mm} mm</span></label>
        <button type="button" data-f="symb" aria-pressed="false">Show symbols</button></fieldset>
      <fieldset><legend>Depth of field</legend>
        <button type="button" data-f="dof" aria-pressed="false">Depth of field</button>
        <label>Blur <input type="range" data-f="opening" min="5" max="100" step="5" value="50" disabled aria-valuetext="50 %"></label>
        <button type="button" data-f="choose" disabled>Tap to focus</button>
        <label><input type="checkbox" data-f="auto" checked disabled> Focus on the centre of the view</label>
        <label>Focus <input type="range" data-f="fok" min="0" max="100" step="1" value="${this.mToReg(this.focusM)}" disabled aria-valuetext="${esc(say("{a} metres", { a: number(this.focusM) }))}"><span id="fotofm">${number(this.focusM)} m</span></label></fieldset>
      <fieldset><legend>Image</legend>
        <label>Size <select data-f="stl">${this.sizes().map((s, i) => `<option value="${i}">${esc(s.nameLabel)} – ${s.w}×${s.h}</option>`).join("")}</select></label>
        ${this.k.getAttribute("data-design") === "2" ? `<label><input type="checkbox" data-f="word" checked> The house name and date in the corner</label>` : ""}
        <button type="button" data-f="light" aria-pressed="false">Photo-like light</button>
        <button type="button" data-f="image">Save image</button></fieldset>
      <fieldset><legend>Film with camera flight</legend>
        <label>Path <select data-f="track">${Object.entries(TRACKS).map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</select></label>
        <button type="button" data-f="view">Add view</button><button type="button" data-f="clear" disabled>Clear views</button>
        <button type="button" data-f="play">Preview</button>
        <button type="button" data-f="spela-in"${rec ? "" : " disabled"}>Record video</button></fieldset>
      </div>
      <p class="fs" role="status" aria-live="polite"></p>`;
    this.panel = p;
    this.focusSurface = document.createElement("div"); this.focusSurface.className = "fotofokus"; this.focusSurface.hidden = true;
    this.focusSurface.addEventListener("click", (e) => this.focusClick(e));
    el.append(this.focusSurface);
    this.rad.append(this.style, p);
    p.addEventListener("click", (e) => { const b = e.target.closest("button[data-f]"); if (b && !b.disabled) this.button(b.dataset.f, b); });
    p.addEventListener("input", (e) => this.others(e.target));
    p.addEventListener("change", (e) => this.others(e.target));
    p.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); this.back(); } });
    if (!rec) this.status("This browser cannot record video. The preview works.");
    p.querySelector("h2").focus();
  },
  q(f) { return this.panel && this.panel.querySelector(`[data-f="${f}"]`); },
  status(t) { const s = this.panel && this.panel.querySelector(".fs"); if (s) s.textContent = t; },
  button(f, b) {
    if (f === "free") { this.assignFree(!this.free); return this.status(this.free ? "Free camera: drag to rotate, scroll to get closer – even into the house. Keyboard in the view: W/S forward and back, A/D sideways, Q/E down and up (Shift = faster)." : "Free camera off. The camera stays above the plot again."); }
    if (f === "symb") { this.symbols = !this.symbols; b.setAttribute("aria-pressed", String(this.symbols)); this.symbolsShow(this.symbols); this.k._drawNow(); return this.status(this.symbols ? "Symbols and labels are shown in the image." : "Symbols and labels are hidden in the image."); }
    if (f === "dof") { this.assignDof(!this.dof); return; }
    if (f === "choose") { this.focusSurface.hidden = false; return this.status("Tap the image on what should be in focus. Esc cancels. With keyboard: use the Focus slider."); }
    if (f === "light") return this.assignLight(!this.light);
    if (f === "image") return this.saving ? this.haltSaving() : this.saveImage();
    if (f === "view") { this.views.push({ p: this.k._cam.position.clone(), t: this.k._controls.target.clone() }); this.q("track").value = "custom"; this.q("clear").disabled = false; return this.status(say(this.views.length < 2 ? "View {n} added. The film travels through the views in order – add at least one more." : "View {n} added. The film travels through the views in order.", { n: this.views.length })); }
    if (f === "clear") { this.views = []; this.q("clear").disabled = true; this.q("view").focus(); return this.status("My views are cleared."); }
    if ((f === "play" || f === "spela-in") && !this.saving) return this.film ? this.haltFilm() : this.play(f === "spela-in");
  },
  others(t) {
    const f = t.dataset.f, k = this.k;
    if (f === "mm") { this.mm = +t.value; k._photoFov = mmToFov(this.mm); k._cam.fov = k._photoFov; k._cam.updateProjectionMatrix(); this.panel.querySelector("#fotomm").textContent = `${this.mm} mm`; t.setAttribute("aria-valuetext", `${this.mm} mm`); k._drawNow(); }
    if (f === "opening") { this.opening = t.value / 100; t.setAttribute("aria-valuetext", `${t.value} %`); k._drawNow(); }
    if (f === "auto") { this.autoFocus = t.checked; k._drawNow(); }
    if (f === "fok") { this.focusM = this.regToM(+t.value); this.assignAutoFocus(false); this.panel.querySelector("#fotofm").textContent = `${number(this.focusM)} m`; t.setAttribute("aria-valuetext", say("{a} metres", { a: number(this.focusM) })); k._drawNow(); }
  },
  mToReg(m) { return Math.round(Math.log(m / 0.5) / Math.log(300) * 100); },
  regToM(v) { return 0.5 * Math.pow(300, v / 100); },
  assignAutoFocus(turnedOn) { this.autoFocus = turnedOn; this.q("auto").checked = turnedOn; },


  assignFree(turnedOn) {
    const k = this.k, c = k._controls, f = this.before; if (!c || !f) return;
    this.free = turnedOn; const b = this.q("free"); if (b) b.setAttribute("aria-pressed", String(turnedOn));
    this.freeLimits(turnedOn || !!this.film);
  },
  freeLimits(turnedOn) {
    const k = this.k, c = k._controls, f = this.before;
    if (turnedOn) { c.minDistance = 0.2; c.maxDistance = 600; c.minPolarAngle = 0.001; c.maxPolarAngle = Math.PI - 0.001; k._limit = () => {}; }
    else { c.minDistance = f.min; c.maxDistance = f.max; c.minPolarAngle = f.pmin; c.maxPolarAngle = f.pmax; delete k._limit; k._limit(); c.update(); }
    k._drawNow();
  },
  tangentDownward(e) {
    if (e.key === "Escape") { e.preventDefault(); this.back(); return; }
    if (!this.free || this.film || e.ctrlKey || e.metaKey || e.altKey) return;
    const tang = { w: [0, 0, 1], s: [0, 0, -1], a: [-1, 0, 0], d: [1, 0, 0], q: [0, -1, 0], e: [0, 1, 0] }[e.key.toLowerCase()];
    if (!tang) return;
    e.preventDefault();
    const k = this.k, step = e.shiftKey ? 2 : 0.5, forward = new THREE.Vector3(); k._cam.getWorldDirection(forward);
    const right = new THREE.Vector3().crossVectors(forward, k._cam.up).normalize();
    const d = new THREE.Vector3().addScaledVector(right, tang[0]).addScaledVector(k._cam.up, tang[1]).addScaledVector(forward, tang[2]).multiplyScalar(step);
    k._cam.position.add(d); k._controls.target.add(d); k._drawNow();
  },


  assignDof(turnedOn) {
    const k = this.k;
    this.dof = turnedOn;
    const b = this.q("dof"); if (b) b.setAttribute("aria-pressed", String(turnedOn));
    for (const f of ["opening", "choose", "auto", "fok"]) { const e = this.q(f); if (e) e.disabled = !turnedOn; }
    if (turnedOn && this.dofPass && !(k._composer && k._composer.passes.includes(this.dofPass))) { this.dofPass.dispose(); this.dofPass = this.cursor = null; this.customDepth = null; this.ownComposer = false; }
    if (turnedOn && !this.dofPass) {
      if (!k._composer) { k._buildComposer(); this.ownComposer = true; }
      const c = k._composer;
      for (const rt of [c.renderTarget1, c.renderTarget2]) if (!rt.depthTexture) { rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height); rt.dispose(); this.customDepth = (this.customDepth || []).concat(rt); }
      const self = this;
      this.part = { depth: null, get opening() { return self.opening; }, cam: () => k._cam, focus: () => self.focusDistance() };
      this.cursor = new CursorPass(this.part); this.dofPass = new DofPass(this.part);
      const i = c.passes.findIndex((p) => p.scene !== undefined && p.camera !== undefined);
      c.insertPass(this.cursor, i + 1);
      const j = c.passes.indexOf(k._bloom); c.insertPass(this.dofPass, j < 0 ? c.passes.length - 1 : j);
      k._size();
    } else if (!turnedOn && this.dofPass) {
      const c = k._composer && k._composer.passes.includes(this.dofPass) ? k._composer : null;
      if (c) { c.removePass(this.cursor); c.removePass(this.dofPass); }
      this.dofPass.dispose(); this.dofPass = this.cursor = null;
      for (const rt of this.customDepth || []) { rt.depthTexture.dispose(); rt.depthTexture = null; rt.dispose(); }
      this.customDepth = null;
      if (this.ownComposer && c) { for (const x of c.passes) if (x.dispose) x.dispose(); c.dispose(); k._composer = null; k._bloom = null; this.ownComposer = false; }
      k._size();
    }
    if (this.panel) this.status(turnedOn ? "Depth of field on: what is further away or closer than the focus becomes soft. Tap to focus to choose what should be sharp." : "Depth of field off.");
    k._drawNow();
  },
  focusDistance() {
    const k = this.k;
    if (this.autoFocus) { const forward = new THREE.Vector3(); k._cam.getWorldDirection(forward); return Math.max(0.3, forward.dot(k._controls.target.clone().sub(k._cam.position))); }
    return this.focusM;
  },
  focusClick(e) {
    const k = this.k, r = k._canvas.getBoundingClientRect();
    this.focusSurface.hidden = true;
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, k._cam);
    const t = rc.intersectObjects(k._scen.children, true).find((x) => x.object.visible && !x.object.isSprite && x.object.material && !x.object.material.transparent);
    if (!t) { this.status("There was nothing to focus on there. Try again."); return this.q("choose").focus(); }
    const forward = new THREE.Vector3(); k._cam.getWorldDirection(forward);
    this.focusM = Math.max(0.3, forward.dot(t.point.clone().sub(k._cam.position)));
    this.assignAutoFocus(false);
    this.q("fok").value = this.mToReg(this.focusM); this.panel.querySelector("#fotofm").textContent = `${number(this.focusM)} m`;
    this.status(say("Focus on {a} m.", { a: number(this.focusM) })); this.q("choose").focus();
    k._drawNow();
  },


  limit() {
    const r = this.k._renderer, gl = r.getContext();
    const hw = Math.min(r.capabilities.maxTextureSize || 4096, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 4096);
    return Math.min(hw, matchMedia("(pointer:coarse)").matches ? 2048 : 3840);
  },
  sizes() {
    const el = this.k._frame_el, w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), a = w / h, g = this.limit();
    const mk = (nameLabel, lang) => { lang = Math.min(lang, g); return a >= 1 ? { nameLabel, w: lang, h: Math.round(lang / a) } : { nameLabel, w: Math.round(lang * a), h: lang }; };
    const out = [];
    if (g >= 3840) out.push(mk("4K", 3840));
    out.push(mk("High", Math.min(2560, g)), mk("Full HD", 1920), mk("Screen size", Math.round(Math.max(w, h) * Math.min(2, window.devicePixelRatio || 1))));
    return out.filter((s, i) => out.findIndex((x) => x.w === s.w) === i);
  },
  /** The photo-like light: while the camera is still the view is worked out, over the house in the picture, better and better. When the camera moves the ordinary picture is back. */
  async assignLight(turnedOn, silent) {
    const k = this.k; if (!!this.light === turnedOn) return; this.light = turnedOn; this.q("light")?.setAttribute("aria-pressed", String(turnedOn)); clearTimeout(this.lightT);
    if (!turnedOn) { this.lightAway(); this.shown?.remove(); this.shown = null; this.sig = null; if (!silent) this.status("Photo-like light off."); k._drawNow(); return; }
    this.status("Photo-like light is on. Hold the camera still while the light is worked out.");
    try { this.Light ||= (await import(new URL("./photo-light.js" + new URL(import.meta.url).search, import.meta.url).href)).PhotoLight; } catch (e) { return this.noLight(e); }
    if (!this.light || !this.turnedOn || this.shown) return;
    this.shown = document.createElement("canvas"); this.shown.className = "fotoljus"; this.shown.hidden = true; this.shown.setAttribute("aria-hidden", "true"); k._canvas.after(this.shown); this.lightStep();
  },
  noLight(e) { console.error("windowlit: photo light", e); this.assignLight(false, true); this.status("The light could not be worked out on this screen."); },
  lightAway() { this.work?.stop(); this.work = null; },
  lens() { return this.dof ? { opening: this.opening, focus: this.focusDistance() } : null; },
  lightStep() {
    const k = this.k; if (!this.light || !this.shown || !this.turnedOn) return; const next = (ms) => { clearTimeout(this.lightT); this.lightT = setTimeout(() => this.lightStep(), ms); };
    if (this.film || this.saving) { this.shown.hidden = true; this.lightAway(); this.sig = null; }
    if (document.hidden || this.film || this.saving || !k._scen || !k._cam) return next(300);
    const c = k._canvas, l = this.lens(), sig = [...[...k._cam.matrixWorld.elements, ...k._cam.projectionMatrix.elements].map((v) => v.toFixed(4)), c.width, c.height, this.symbols, l?.opening, l?.focus.toFixed(2)].join();
    if (sig !== this.sig) { this.sig = sig; this.shown.hidden = true; this.lightAway(); this.ready = false; return next(350); }
    if (this.ready) return next(200);
    try {
      this.work ||= new this.Light(k, { w: c.width, h: c.height, n: 96, lens: l });
      if (!this.symbols) this.symbolsShow(false);
      const done = this.work.step(40), now = performance.now(), s = this.shown;
      if (done || (this.work.i >= 12 && now - (this.painted || 0) > 400)) {
        this.work.show(); if (s.width !== c.width || s.height !== c.height) { s.width = c.width; s.height = c.height; }
        Object.assign(s.style, { left: c.offsetLeft + "px", top: c.offsetTop + "px", width: c.offsetWidth + "px", height: c.offsetHeight + "px" }); s.getContext("2d").drawImage(c, 0, 0); s.hidden = false; this.painted = now; k._drawNow();
      }
      if (done) { this.lightAway(); this.ready = true; this.status("The light is worked out. Save image gives the same picture in the size you choose."); }
    } catch (e) { return this.noLight(e); }
    next(0);
  },
  haltSaving() { if (this.saving) this.saving.stop = true; },
  /** Works the light out in the size that is being saved. False when it was stopped. */
  async lightImage(s) {
    const job = this.saving = { stop: false }, b = this.q("image"), k = this.k, lens = this.lens(); this.lightAway(); b.disabled = false; b.textContent = "Stop"; let W = null, told = 0;
    try {
      W = new this.Light(k, { w: s.w, h: s.h, n: 128, lens });
      for (;;) {
        if (job.stop || !this.turnedOn) return false; if (!this.symbols) this.symbolsShow(false); const done = W.step(60), p = Math.floor(W.part * 10) * 10; if (done) break;
        if (p > told) { told = p; this.status(say("Working out the light: {a} %", { a: p })); }
        await new Promise((ok) => setTimeout(ok, 0));
      }
      const r = k._renderer; r.setPixelRatio(1); r.setSize(s.w, s.h, false); if (k._composer) { k._composer.setPixelRatio(1); k._composer.setSize(s.w, s.h); } W.show(); return true;
    } finally { W?.stop(); this.saving = null; if (b.isConnected) b.textContent = "Save image"; }
  },
  async saveImage() {
    const k = this.k, r = k._renderer, s = this.sizes()[+this.q("stl").value || 0], b = this.q("image");
    b.disabled = true; b.setAttribute("aria-busy", "true"); this.status(say("Rendering image at {a} …", { a: `${s.w}×${s.h}` }));
    await new Promise((ok) => setTimeout(ok, 30));
    if (!this.turnedOn || this.film) return;
    let out = null;
    try {
      if (!this.symbols) this.symbolsShow(false);
      if (this.light && this.Light) { if (!(await this.lightImage(s))) { if (this.turnedOn) { b.disabled = false; b.removeAttribute("aria-busy"); this.status("Saving was stopped. No image was saved."); } return; } }
      else {
        r.setPixelRatio(1); r.setSize(s.w, s.h, false);
        if (k._composer) { k._composer.setPixelRatio(1); k._composer.setSize(s.w, s.h); k._composer.render(); } else r.render(k._scen, k._cam);
      }
      out = document.createElement("canvas"); out.width = s.w; out.height = s.h; out.getContext("2d").drawImage(k._canvas, 0, 0);
    } catch (e) { console.error("sg-hus-3d photo: image", e); out = null; }
    finally { k._size(); k._drawNow(); }
    const word = this.q("word"); if (out && word && word.checked) await this.wordImage(out);
    const blob = out && await new Promise((ok) => out.toBlob(ok, "image/png"));
    if (!this.turnedOn) return blob && this.load(blob, this.k.fileName(`${nowText()}.png`));
    b.disabled = false; b.removeAttribute("aria-busy");
    if (!blob) return this.status("The image could not be drawn at that size. Try a smaller size.");
    this.load(blob, this.k.fileName(`${nowText()}.png`));
    this.status(say("The image is saved ({a}, {b} MB).", { a: `${s.w}×${s.h}`, b: number(blob.size / 1048576) }));
  },


  async wordImage(cv) {
    const c = cv.getContext("2d"), H = cv.height, s = Math.round(H * 0.036), m = Math.round(H * 0.035), d = Math.round(s * 0.46);
    const nameLabel = String((this.k._data && this.k._data.nameLabel) || "The house"), day = withYear(this.k._hass, new Date());
    try { await Promise.all([document.fonts.load(`${s}px "SG Instrument Serif"`), document.fonts.load(`${d}px "SG Geist"`)]); } catch (e) {   }
    c.save(); c.fillStyle = "rgba(255,255,255,.94)"; c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = Math.round(s * 0.35); c.textBaseline = "alphabetic"; c.direction = "ltr";   // the page may go from the right
    c.font = `400 ${s}px "SG Instrument Serif",Georgia,serif`; c.fillText(nameLabel, m, H - m - d * 1.5);
    c.font = `400 ${d}px "SG Geist",system-ui,sans-serif`; c.fillText(day, m + Math.round(s * 0.04), H - m);
    c.restore();
  },
  load(blob, nameLabel) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nameLabel;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
  },


  filmType() {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null;
    for (const t of ["video/mp4;codecs=avc1.640028", "video/mp4", "video/webm;codecs=vp9", "video/webm"]) if (MediaRecorder.isTypeSupported(t)) return t;
    return null;
  },
  track() {
    const k = this.k, choice = this.q("track").value, p0 = k._cam.position.clone(), t0 = k._controls.target.clone();
    if (choice === "custom") {
      if (this.views.length < 2) return null;
      const P = this.views.map((v) => v.p), T = this.views.map((v) => v.t);
      const cp = new THREE.CatmullRomCurve3(P, false, "centripetal"), ct = new THREE.CatmullRomCurve3(T, false, "centripetal");
      return { dur: 3500 * (P.length - 1), f: (t) => { const s = ease(t); return { p: cp.getPoint(s), t: ct.getPoint(s) }; } };
    }
    if (choice === "in") {
      const d = p0.clone().sub(t0), start = t0.clone().add(d.clone().multiplyScalar(3.2)); start.y = Math.max(start.y, t0.y) + 35;
      return { dur: 8000, f: (t) => { const s = ease(t); return { p: start.clone().lerp(p0, s), t: t0.clone() }; } };
    }
    const d = p0.clone().sub(t0), R = Math.hypot(d.x, d.z), a0 = Math.atan2(d.z, d.x);
    return { dur: 14000, f: (t) => { const a = a0 + Math.PI * 2 * t, y = d.y * (1 + 0.25 * Math.sin(Math.PI * t)); return { p: new THREE.Vector3(t0.x + R * Math.cos(a), t0.y + y, t0.z + R * Math.sin(a)), t: t0.clone() }; } };
  },
  play(playIn) {
    const k = this.k, b = this.track();
    if (!b) return this.status("Add at least two views first: set the camera and press Add view.");
    const type = playIn ? this.filmType() : null;
    if (playIn && !type) return this.status("This browser cannot record video.");
    this.film = { b, t0: 0, start: { p: k._cam.position.clone(), t: k._controls.target.clone() }, rec: null, pieces: [], type };
    k._controls.enabled = false; this.freeLimits(true);
    if (!this.symbols) this.symbolsShow(false);
    for (const f of ["play", "spela-in", "image", "stl", "track", "view", "clear"]) { const e = this.q(f); e.disabled = f !== (playIn ? "spela-in" : "play"); }
    const button = this.q(playIn ? "spela-in" : "play"); button.textContent = "Stop"; button.focus();
    if (playIn) {

      const el = k._frame_el, w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), lang = Math.min(1920, this.limit());
      const pr = lang / Math.max(w, h); k._renderer.setPixelRatio(pr); k._renderer.setSize(w, h, false);
      if (k._composer) { k._composer.setPixelRatio(pr); k._composer.setSize(w, h); }
      const F = this.film;
      try {
        const rec = new MediaRecorder(k._canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 16e6 });
        rec.ondataavailable = (e) => { if (e.data && e.data.size) F.pieces.push(e.data); };
        rec.onerror = () => { if (this.film === F) { this.haltFilm(true); this.status("The recording failed. No video was saved."); } };
        F.rec = rec; rec.start(500);
      } catch (e) {
        console.error("sg-hus-3d foto: film", e); F.rec = null; this.haltFilm(true);
        return this.status("This browser could not start the recording. The preview works.");
      }
    }
    this.status(say(playIn ? "Recording {a} ({b} s) …" : "Previewing {a} ({b} s). Esc or Stop cancels.", { a: say(TRACKS[this.q("track").value]).toLowerCase(), b: Math.round(b.dur / 1000) }));
    const step = (now) => {
      const F = this.film; if (!F) return;
      if (!F.t0) F.t0 = now;
      const t = Math.min(1, (now - F.t0) / F.b.dur), v = F.b.f(t);
      k._cam.position.copy(v.p); k._controls.target.copy(v.t); k._cam.lookAt(v.t); k._drawNow();
      if (t >= 1) return this.haltFilm(false, true);
      F.raf = requestAnimationFrame(step);
    };
    this.film.raf = requestAnimationFrame(step);
  },
  haltFilm(silent, done) {
    const F = this.film, k = this.k; if (!F) return;
    this.film = null; cancelAnimationFrame(F.raf);
    k._controls.enabled = true; this.freeLimits(this.free);
    const back = () => { k._cam.position.copy(F.start.p); k._controls.target.copy(F.start.t); k._controls.update(); k._size(); k._drawNow(); };
    if (F.rec) {
      F.rec.onstop = () => {
        for (const t of F.rec.stream.getTracks()) t.stop();
        back();
        if (silent || !done) { this.status("The recording was stopped. No video was saved."); return; }
        const blob = new Blob(F.pieces, { type: F.type.split(";")[0] });
        if (blob.size < 20000) { this.status("The video is empty: the browser drew no frames (the tab was hidden or in the background). Keep the card visible while recording and try again."); return; }
        this.load(blob, this.k.fileName(`flygning-${nowText()}.${F.type.includes("mp4") ? "mp4" : "webm"}`));
        this.status(say("The film is saved ({a} MB).", { a: number(blob.size / 1048576) }));
      };
      F.rec.stop();
    } else { back(); if (!silent) this.status(done ? "The preview is finished." : "The preview was stopped."); }
    if (this.panel) {
      this.q("play").textContent = "Preview"; this.q("spela-in").textContent = "Record video";
      this.q("play").disabled = false; this.q("spela-in").disabled = !this.filmType();
      for (const f of ["image", "stl", "track", "view"]) this.q(f).disabled = false;
      this.q("clear").disabled = !this.views.length;
      if (!silent) this.q(F.rec ? "spela-in" : "play").focus();
    }
  },

  update() {},
  stop() {
    this.of(true); this.unmode?.();
    this.k && this.k._ovTakeAway("photo");
  },
};
