// Fotoläget (PLAN-3D fas 7d): "vy för forumbild".
// - Fri kamera: kontrollernas gränser lyfts (in i huset, under marken, långt bort), WASD/pilar + Q/E flyger, brännvidd i mm.
// - Skärpedjup: eget pass i composern. En markör direkt efter RenderPass fångar scenens djuptextur (samma som Ultra-AO läser);
//   oskärpan räknas i andel av bildhöjden så att den blir lika i skärmen, i 4K-bilden och i filmen. Fokus följer vyns mitt,
//   en punkt man trycker på eller ett avstånd i meter.
// - Spara bild: en rendering i målstorlek (≤ 3840 px dator, ≤ 2048 px pekskärm, alltid ≤ grafikkortets gränser) → PNG.
// - Film: kameraflygning (Runt huset, Inflygning eller egna vyer) som förhandsvisas eller spelas in med canvas.captureStream +
//   MediaRecorder (mp4 där webbläsaren kan, annars webm). Bufferten höjs till Full HD under inspelningen.
// Knappar och symboler göms i bilden medan fotoläget är på. Inget styrs och inget skickas till HA; filerna laddas ner lokalt.
import { occupied } from "./inifran.js";
import { THREE, esc, number, styleEl } from "../oversikt.js";
import { Pass, FullScreenQuad } from "../Pass.js";

const CAMERA = `<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 7.2 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.2L15 4zm3 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9m0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5"/></svg>`;
const CSS = `.fotopanel{flex:1 1 100%;box-sizing:border-box;padding:4px 0 6px;color:var(--sg-text);font-size:var(--sg-fs)}
  .fotopanel[hidden],.fotofokus[hidden]{display:none}
  .fotopanel .fh{display:flex;align-items:center;gap:8px;margin-bottom:4px}
  .fotopanel h2{font-size:var(--sg-fs);margin:0;flex:1}
  .fotopanel .fg{display:flex;flex-wrap:wrap;gap:8px 14px}
  .fotopanel fieldset{border:1px solid var(--sg-kant-svag);border-radius:var(--sg-r);margin:0;padding:4px 8px 8px;display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;flex:1 1 260px}
  .fotopanel legend{padding:0 4px;color:#d6def5}
  .fotopanel button{min-height:44px;min-width:44px;padding:0 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .fotopanel button[aria-pressed=true]{border:2px solid var(--sg-aktiv);background:#3a3420}
  .fotopanel button[aria-pressed=true]::before{content:"✓ " / ""}
  .fotopanel button:disabled{opacity:.55;cursor:default}
  .fotopanel button:focus-visible,.fotopanel input:focus-visible,.fotopanel select:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .fotopanel label{display:flex;align-items:center;gap:6px;min-height:44px}
  .fotopanel input[type=range]{width:130px;min-height:44px;accent-color:var(--sg-aktiv)}
  .fotopanel input[type=checkbox]{width:22px;height:22px;accent-color:var(--sg-aktiv)}
  .fotopanel select{min-height:44px;border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);border:1px solid var(--sg-kant);font:inherit;padding:0 8px}
  .fotopanel .fs{margin:6px 0 0;min-height:1.3em;color:#e6ecff}
  .fotofokus{position:absolute;inset:0;z-index:4;cursor:crosshair;background:transparent}
  .fotodolj{visibility:hidden!important}
  @media (prefers-reduced-motion:reduce){.fotopanel *{transition:none!important}}`;

// djuposkärpa: insamling längs en guldvinkelspiral; prover bakom mittpunkten begränsas av mittens oskärpa (ingen blödning bakåt)
const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const DOF_FRAG = `#include <packing>
uniform sampler2D tDiffuse; uniform sampler2D tDjup; uniform float uNear, uFar, uFokus, uMax; uniform vec2 uPx; varying vec2 vUv;
const int N = 64;
float zv(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDjup, uv).x, uNear, uFar); }
float coc(float z) { return uMax * clamp(abs(1.0 - uFokus / max(z, 1e-3)), 0.0, 1.0); }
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

class CursorPass extends Pass {   // ritar inget: minns djuptexturen som RenderPass just skrev
  constructor(part) { super(); this.part = part; this.needsSwap = false; }
  render(r, w, read) { this.part.depth = read.depthTexture || null; }
}
class DofPass extends Pass {
  constructor(part) {
    super(); this.part = part;
    this.m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: DOF_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uNear: { value: 1 }, uFar: { value: 300 }, uFocus: { value: 10 }, uMax: { value: 8 }, uPx: { value: new THREE.Vector2() } } });
    this.q = new FullScreenQuad(this.m);
    // egen buffert: write kan vara bufferten vars djup vi läser (Ultra-AO byter buffert) – rita här och kopiera sedan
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

const mmToFov = (mm) => 2 * Math.atan(12 / mm) * 180 / Math.PI;     // 35 mm-ekvivalent (24 mm bildhöjd)
const fovToMm = (f) => 12 / Math.tan(f * Math.PI / 360);
const ease = (t) => t * t * (3 - 2 * t);
const nowText = () => new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", "");
// V7-17: symboler som inte är sprites; täckning/värme-/ljuskartor är lagrets innehåll och visas
const SYMBOL = /^(kameror|energi|energi_rum|oppet_ytor|givare|zigbee|zigbee_natt|natet|natet_lankar|sensorplanering|markering)$|^sensor_|skylt|^robot/;
const TRACKS ={ around: "Runt huset", in: "Inflygning", custom: "Mina vyer" };

export default {
  start(ctx) {
    this.k = ctx.card; this.turnedOn = false; this.views = [];
    this.rad = this.k._ovRow("photo");
    this.rad.innerHTML = `${CAMERA}<span class="ovt"><b>Fotoläge</b> – fri kamera, skärpedjup, bild i hög upplösning och film.</span><div class="ovk"><button type="button" data-foto="toggle" aria-pressed="false">Fotoläge</button></div>`;
    this.rowButton = this.rad.querySelector("button");
    this.rowButton.addEventListener("click", () => (this.turnedOn ? this.of() : this.onKind()));
  },

  // ---------- in och ur fotoläget ----------
  onKind() {
    const k = this.k; if (this.turnedOn || !k._scen || !k._controls) return;
    if (k._gaOn) { occupied(this.rad); return; }
    this.turnedOn = true; this.rowButton.setAttribute("aria-pressed", "true"); this.rowButton.textContent = "Avsluta fotoläge";
    const c = k._controls;
    this.before = { min: c.minDistance, max: c.maxDistance, pmin: c.minPolarAngle, pmax: c.maxPolarAngle, fov: k._cam.fov, gr: k._panLimit };
    this.free = false; this.dof = false; this.opening = 0.5; this.autoFocus = true; this.focusM = 12; this.symbols = false;
    this.mm = Math.round(fovToMm(k._cam.fov));
    // _storlek sätter tillbaka fov vid varje storleksändring: brännvidden ska gälla så länge fotoläget är på
    const org = Object.getPrototypeOf(k)._size;
    k._size = function () { org.call(this); if (this._photoFov) { this._cam.fov = this._photoFov; this._cam.updateProjectionMatrix(); } };
    this.hide(true);
    this.symbolsShow(false);
    this.buildPanel();
    this.tangent = (e) => this.tangentDownward(e);
    k._canvas.addEventListener("keydown", this.tangent);
    this.status("Fotoläget är på. Knapparna syns inte i bilden.");
    k._drawNow();
  },
  of(silent) {
    const k = this.k; if (!this.turnedOn) return;
    this.haltFilm(true);
    this.turnedOn = false; this.rowButton.setAttribute("aria-pressed", "false"); this.rowButton.textContent = "Fotoläge";
    this.assignFree(false); this.assignDof(false);
    delete k._size; k._photoFov = null;
    if (k._cam) { k._size(); }
    this.symbolsShow(true);
    this.hide(false);
    k._canvas.removeEventListener("keydown", this.tangent);
    for (const e of [this.panel, this.focusSurface, this.style]) if (e) e.remove();
    this.panel = this.focusSurface = this.style = null;
    if (!silent) this.rowButton.focus();
    k._drawNow();
  },
  hide(turnedOn) {   // allt ovanpå canvasen utom fotopanelen göms (och blir oåtkomligt) medan fotoläget är på
    const k = this.k;
    if (turnedOn) {
      this.hiddenOnes = [...k._frame_el.children].filter((e) => e !== k._canvas && e.tagName !== "STYLE" && !e.classList.contains("fotodolj"));
      for (const e of this.hiddenOnes) { e.classList.add("fotodolj"); e.inert = true; }
    } else {
      for (const e of this.hiddenOnes || []) { e.classList.remove("fotodolj"); e.inert = false; }
      this.hiddenOnes = null;
    }
  },
  symbolsShow(turnedOn) {   // symboler, etiketter och skyltar (sprites) i 3D
    const k = this.k; if (!k._scen) return;
    k._symbHiddenOnes = !turnedOn;   // YT-4b-F1: kod som sätter synlighet varje bildruta (robotspåret) respekterar det
    if (turnedOn) { for (const o of this.stowed || []) o.visible = true; this.stowed = null; return; }
    const g = this.stowed = this.stowed || new Set();
    k._scen.traverse((o) => { if (o.visible && (o.isSprite || SYMBOL.test(o.name || ""))) { o.visible = false; g.add(o); } });
    if (k._darkMesh && k._darkMesh.visible) { k._darkMesh.visible = false; g.add(k._darkMesh); }
  },

  // ---------- panelen ----------
  buildPanel() {
    const k = this.k, el = k._frame_el;
    this.style = styleEl(CSS);
    const p = document.createElement("section"); p.className = "fotopanel"; p.setAttribute("aria-labelledby", "fotorubrik");
    const rec = this.filmType();
    p.innerHTML = `<h2 id="fotorubrik" class="visually-hidden" tabindex="-1" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Fotoläge</h2>
      <div class="fg">
      <fieldset><legend>Kamera</legend>
        <button type="button" data-f="free" aria-pressed="false">Fri kamera</button>
        <label>Brännvidd <input type="range" data-f="mm" min="14" max="200" step="1" value="${this.mm}" aria-valuetext="${this.mm} mm"><span id="fotomm">${this.mm} mm</span></label>
        <button type="button" data-f="symb" aria-pressed="false">Symboler i bilden</button></fieldset>
      <fieldset><legend>Skärpedjup</legend>
        <button type="button" data-f="dof" aria-pressed="false">Skärpedjup</button>
        <label>Oskärpa <input type="range" data-f="opening" min="5" max="100" step="5" value="50" disabled aria-valuetext="50 %"></label>
        <button type="button" data-f="choose" disabled>Tryck för fokus</button>
        <label><input type="checkbox" data-f="auto" checked disabled> Fokus på vyns mitt</label>
        <label>Fokus <input type="range" data-f="fok" min="0" max="100" step="1" value="${this.mToReg(this.focusM)}" disabled aria-valuetext="${number(this.focusM)} meter"><span id="fotofm">${number(this.focusM)} m</span></label></fieldset>
      <fieldset><legend>Bild</legend>
        <label>Storlek <select data-f="stl">${this.sizes().map((s, i) => `<option value="${i}">${esc(s.nameLabel)} – ${s.w}×${s.h}</option>`).join("")}</select></label>
        ${this.k.getAttribute("data-design") === "2" ? `<label><input type="checkbox" data-f="word" checked> Husets namn och datum i hörnet</label>` : ""}
        <button type="button" data-f="image">Spara bild</button></fieldset>
      <fieldset><legend>Film med kameraflygning</legend>
        <label>Bana <select data-f="track">${Object.entries(TRACKS).map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</select></label>
        <button type="button" data-f="view">Lägg till vy</button><button type="button" data-f="clear" disabled>Rensa vyer</button>
        <button type="button" data-f="play">Förhandsvisa</button>
        <button type="button" data-f="spela-in"${rec ? "" : " disabled"}>Spela in film</button></fieldset>
      </div>
      <p class="fs" role="status" aria-live="polite"></p>`;
    this.panel = p;
    this.focusSurface = document.createElement("div"); this.focusSurface.className = "fotofokus"; this.focusSurface.hidden = true;
    this.focusSurface.addEventListener("click", (e) => this.focusClick(e));
    el.append(this.focusSurface);
    this.rad.append(this.style, p);   // reglagen ligger i fotoraden under bilden, så att inget täcker motivet
    p.addEventListener("click", (e) => { const b = e.target.closest("button[data-f]"); if (b && !b.disabled) this.button(b.dataset.f, b); });
    p.addEventListener("input", (e) => this.others(e.target));
    p.addEventListener("change", (e) => this.others(e.target));
    p.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); if (!this.focusSurface.hidden) { this.focusSurface.hidden = true; this.status("Fokusval avbrutet."); } else this.film ? this.haltFilm() : this.of(); } });
    if (!rec) this.status("Den här webbläsaren kan inte spela in film. Förhandsvisningen fungerar.");
    p.querySelector("h2").focus();
  },
  q(f) { return this.panel && this.panel.querySelector(`[data-f="${f}"]`); },
  status(t) { const s = this.panel && this.panel.querySelector(".fs"); if (s) s.textContent = t; },
  button(f, b) {
    if (f === "free") { this.assignFree(!this.free); return this.status(this.free ? "Fri kamera: dra för att vrida, scrolla för att komma nära – även in i huset. Tangentbord i bilden: W/S fram och bak, A/D åt sidan, Q/E ner och upp (Skift = snabbare)." : "Fri kamera av. Kameran håller sig ovanför tomten igen."); }
    if (f === "symb") { this.symbols = !this.symbols; b.setAttribute("aria-pressed", String(this.symbols)); this.symbolsShow(this.symbols); this.k._drawNow(); return this.status(this.symbols ? "Symboler och etiketter syns i bilden." : "Symboler och etiketter är gömda i bilden."); }
    if (f === "dof") { this.assignDof(!this.dof); return; }
    if (f === "choose") { this.focusSurface.hidden = false; return this.status("Tryck i bilden på det som ska vara skarpt. Esc avbryter. Med tangentbord: använd reglaget Fokus."); }
    if (f === "image") return this.saveImage();
    if (f === "view") { this.views.push({ p: this.k._cam.position.clone(), t: this.k._controls.target.clone() }); this.q("track").value = "custom"; this.q("clear").disabled = false; return this.status(`Vy ${this.views.length} tillagd. Filmen åker genom vyerna i ordning${this.views.length < 2 ? " – lägg till minst en till" : ""}.`); }
    if (f === "clear") { this.views = []; this.q("clear").disabled = true; this.q("view").focus(); return this.status("Mina vyer är rensade."); }
    if (f === "play" || f === "spela-in") return this.film ? this.haltFilm() : this.play(f === "spela-in");
  },
  others(t) {
    const f = t.dataset.f, k = this.k;
    if (f === "mm") { this.mm = +t.value; k._photoFov = mmToFov(this.mm); k._cam.fov = k._photoFov; k._cam.updateProjectionMatrix(); this.panel.querySelector("#fotomm").textContent = `${this.mm} mm`; t.setAttribute("aria-valuetext", `${this.mm} mm`); k._drawNow(); }
    if (f === "opening") { this.opening = t.value / 100; t.setAttribute("aria-valuetext", `${t.value} %`); k._drawNow(); }
    if (f === "auto") { this.autoFocus = t.checked; k._drawNow(); }
    if (f === "fok") { this.focusM = this.regToM(+t.value); this.assignAutoFocus(false); this.panel.querySelector("#fotofm").textContent = `${number(this.focusM)} m`; t.setAttribute("aria-valuetext", `${number(this.focusM)} meter`); k._drawNow(); }
  },
  mToReg(m) { return Math.round(Math.log(m / 0.5) / Math.log(300) * 100); },   // 0,5–150 m logaritmiskt
  regToM(v) { return 0.5 * Math.pow(300, v / 100); },
  assignAutoFocus(turnedOn) { this.autoFocus = turnedOn; this.q("auto").checked = turnedOn; },

  // ---------- fri kamera ----------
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
    if (e.key === "Escape") { e.preventDefault(); if (!this.focusSurface.hidden) { this.focusSurface.hidden = true; this.status("Fokusval avbrutet."); } else if (this.film) this.haltFilm(); else this.of(); return; }
    if (!this.free || this.film || e.ctrlKey || e.metaKey || e.altKey) return;
    const tang = { w: [0, 0, 1], s: [0, 0, -1], a: [-1, 0, 0], d: [1, 0, 0], q: [0, -1, 0], e: [0, 1, 0] }[e.key.toLowerCase()];
    if (!tang) return;
    e.preventDefault();
    const k = this.k, step = e.shiftKey ? 2 : 0.5, forward = new THREE.Vector3(); k._cam.getWorldDirection(forward);
    const right = new THREE.Vector3().crossVectors(forward, k._cam.up).normalize();
    const d = new THREE.Vector3().addScaledVector(right, tang[0]).addScaledVector(k._cam.up, tang[1]).addScaledVector(forward, tang[2]).multiplyScalar(step);
    k._cam.position.add(d); k._controls.target.add(d); k._drawNow();
  },

  // ---------- skärpedjup ----------
  assignDof(turnedOn) {
    const k = this.k;
    this.dof = turnedOn;
    const b = this.q("dof"); if (b) b.setAttribute("aria-pressed", String(turnedOn));
    for (const f of ["opening", "choose", "auto", "fok"]) { const e = this.q(f); if (e) e.disabled = !turnedOn; }
    if (turnedOn && this.dofPass && !(k._composer && k._composer.passes.includes(this.dofPass))) { this.dofPass.dispose(); this.dofPass = this.cursor = null; this.customDepth = null; this.ownComposer = false; }   // composern byggdes om
    if (turnedOn && !this.dofPass) {
      if (!k._composer) { k._buildComposer(); this.ownComposer = true; }
      const c = k._composer;
      for (const rt of [c.renderTarget1, c.renderTarget2]) if (!rt.depthTexture) { rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height); rt.dispose(); this.customDepth = (this.customDepth || []).concat(rt); }
      const self = this;
      this.part = { depth: null, get opening() { return self.opening; }, cam: () => k._cam, focus: () => self.focusDistance() };
      this.cursor = new CursorPass(this.part); this.dofPass = new DofPass(this.part);
      const i = c.passes.findIndex((p) => p.scene !== undefined && p.camera !== undefined);   // RenderPass
      c.insertPass(this.cursor, i + 1);   // AO (Ultra) läser själv djupet efter RenderPass – oskärpan läggs efter AO, före glöden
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
    if (this.panel) this.status(turnedOn ? "Skärpedjup på: det som är längre bort eller närmare än fokus blir mjukt. Tryck för fokus för att välja vad som ska vara skarpt." : "Skärpedjup av.");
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
    if (!t) { this.status("Där fanns inget att fokusera på. Försök igen."); return this.q("choose").focus(); }
    const forward = new THREE.Vector3(); k._cam.getWorldDirection(forward);
    this.focusM = Math.max(0.3, forward.dot(t.point.clone().sub(k._cam.position)));
    this.assignAutoFocus(false);
    this.q("fok").value = this.mToReg(this.focusM); this.panel.querySelector("#fotofm").textContent = `${number(this.focusM)} m`;
    this.status(`Fokus på ${number(this.focusM)} m.`); this.q("choose").focus();
    k._drawNow();
  },

  // ---------- bild i hög upplösning ----------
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
    out.push(mk("Hög", Math.min(2560, g)), mk("Full HD", 1920), mk("Skärmens storlek", Math.round(Math.max(w, h) * Math.min(2, window.devicePixelRatio || 1))));
    return out.filter((s, i) => out.findIndex((x) => x.w === s.w) === i);   // på pekskärm kan flera storlekar bli samma
  },
  async saveImage() {
    const k = this.k, r = k._renderer, s = this.sizes()[+this.q("stl").value || 0], b = this.q("image");
    b.disabled = true; b.setAttribute("aria-busy", "true"); this.status(`Ritar bilden i ${s.w}×${s.h} …`);
    await new Promise((ok) => setTimeout(ok, 30));
    if (!this.turnedOn || this.film) return;
    let out = null;
    try {
      if (!this.symbols) this.symbolsShow(false);
      r.setPixelRatio(1); r.setSize(s.w, s.h, false);
      if (k._composer) { k._composer.setPixelRatio(1); k._composer.setSize(s.w, s.h); k._composer.render(); } else r.render(k._scen, k._cam);
      out = document.createElement("canvas"); out.width = s.w; out.height = s.h; out.getContext("2d").drawImage(k._canvas, 0, 0);
    } catch (e) { console.error("sg-hus-3d foto: bild", e); out = null; }
    finally { k._size(); k._drawNow(); }
    const word = this.q("word"); if (out && word && word.checked) await this.wordImage(out);
    const blob = out && await new Promise((ok) => out.toBlob(ok, "image/png"));
    if (!this.turnedOn) return blob && this.load(blob, this.k.fileName(`${nowText()}.png`));
    b.disabled = false; b.removeAttribute("aria-busy");
    if (!blob) return this.status("Bilden kunde inte ritas i den storleken. Prova en mindre storlek.");
    this.load(blob, this.k.fileName(`${nowText()}.png`));
    this.status(`Bilden är sparad (${s.w}×${s.h}, ${number(blob.size / 1048576)} MB).`);
  },
  // V7-13 (PLAN-PRODUKT §5:6 Forumbilden): husets namn i rubriktypsnittet och datum nere till vänster, storlek efter bildhöjden.
  // Vit text med mjuk skugga syns mot både himmel och snö; ritas efter renderingen så att den aldrig hamnar i 3D-scenen.
  async wordImage(cv) {
    const c = cv.getContext("2d"), H = cv.height, s = Math.round(H * 0.036), m = Math.round(H * 0.035), d = Math.round(s * 0.46);
    const nameLabel = String((this.k._data && this.k._data.nameLabel) || "Huset"), day = new Date().toLocaleDateString(globalThis.sgLoc || "sv-SE", { day: "numeric", month: "long", year: "numeric" });
    try { await Promise.all([document.fonts.load(`${s}px "SG Instrument Serif"`), document.fonts.load(`${d}px "SG Geist"`)]); } catch (e) { /* reservtypsnitt räcker */ }
    c.save(); c.fillStyle = "rgba(255,255,255,.94)"; c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = Math.round(s * 0.35); c.textBaseline = "alphabetic";
    c.font = `400 ${s}px "SG Instrument Serif",Georgia,serif`; c.fillText(nameLabel, m, H - m - d * 1.5);
    c.font = `400 ${d}px "SG Geist",system-ui,sans-serif`; c.fillText(day, m + Math.round(s * 0.04), H - m);
    c.restore();
  },
  load(blob, nameLabel) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nameLabel;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
  },

  // ---------- film ----------
  filmType() {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null;
    for (const t of ["video/mp4;codecs=avc1.640028", "video/mp4", "video/webm;codecs=vp9", "video/webm"]) if (MediaRecorder.isTypeSupported(t)) return t;
    return null;
  },
  track() {   // funktion t (0–1) → { p, t } och längd i ms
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
    if (!b) return this.status("Lägg till minst två vyer först: ställ kameran och tryck Lägg till vy.");
    const type = playIn ? this.filmType() : null;
    if (playIn && !type) return this.status("Den här webbläsaren kan inte spela in film.");
    this.film = { b, t0: 0, start: { p: k._cam.position.clone(), t: k._controls.target.clone() }, rec: null, pieces: [], type };
    k._controls.enabled = false; this.freeLimits(true);
    if (!this.symbols) this.symbolsShow(false);
    for (const f of ["play", "spela-in", "image", "stl", "track", "view", "clear"]) { const e = this.q(f); e.disabled = f !== (playIn ? "spela-in" : "play"); }
    const button = this.q(playIn ? "spela-in" : "play"); button.textContent = "Stoppa"; button.focus();
    if (playIn) {
      // Full HD i bufferten under inspelningen (CSS-storleken är oförändrad)
      const el = k._frame_el, w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), lang = Math.min(1920, this.limit());
      const pr = lang / Math.max(w, h); k._renderer.setPixelRatio(pr); k._renderer.setSize(w, h, false);
      if (k._composer) { k._composer.setPixelRatio(pr); k._composer.setSize(w, h); }
      const F = this.film;
      try {
        const rec = new MediaRecorder(k._canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 16e6 });
        rec.ondataavailable = (e) => { if (e.data && e.data.size) F.pieces.push(e.data); };
        rec.onerror = () => { if (this.film === F) { this.haltFilm(true); this.status("Inspelningen misslyckades. Ingen film sparades."); } };
        F.rec = rec; rec.start(500);
      } catch (e) {
        console.error("sg-hus-3d foto: film", e); F.rec = null; this.haltFilm(true);
        return this.status("Den här webbläsaren kunde inte starta inspelningen. Förhandsvisningen fungerar.");
      }
    }
    this.status(playIn ? `Spelar in ${TRACKS[this.q("track").value].toLowerCase()} (${Math.round(b.dur / 1000)} s) …` : `Förhandsvisar ${TRACKS[this.q("track").value].toLowerCase()} (${Math.round(b.dur / 1000)} s). Esc eller Stoppa avbryter.`);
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
    const back = () => { k._cam.position.copy(F.start.p); k._controls.target.copy(F.start.t); k._controls.update(); k._size(); k._drawNow(); };   // alltid tillbaka till vyn man startade från
    if (F.rec) {
      F.rec.onstop = () => {
        for (const t of F.rec.stream.getTracks()) t.stop();
        back();
        if (silent || !done) { this.status("Inspelningen avbröts. Ingen film sparades."); return; }
        const blob = new Blob(F.pieces, { type: F.type.split(";")[0] });
        if (blob.size < 20000) { this.status("Filmen blev tom: webbläsaren ritade inga bilder (fliken var dold eller i bakgrunden). Låt kortet synas under inspelningen och försök igen."); return; }
        this.load(blob, this.k.fileName(`flygning-${nowText()}.${F.type.includes("mp4") ? "mp4" : "webm"}`));
        this.status(`Filmen är sparad (${number(blob.size / 1048576)} MB).`);
      };
      F.rec.stop();
    } else { back(); if (!silent) this.status(done ? "Förhandsvisningen är klar." : "Förhandsvisningen stoppades."); }
    if (this.panel) {
      this.q("play").textContent = "Förhandsvisa"; this.q("spela-in").textContent = "Spela in film";
      this.q("play").disabled = false; this.q("spela-in").disabled = !this.filmType();
      for (const f of ["image", "stl", "track", "view"]) this.q(f).disabled = false;
      this.q("clear").disabled = !this.views.length;
      if (!silent) this.q(F.rec ? "spela-in" : "play").focus();
    }
  },

  update() {},
  stop() {
    this.of(true);
    this.k && this.k._ovTakeAway("photo");
  },
};
