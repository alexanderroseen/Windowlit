// Fotoläget (PLAN-3D fas 7d): "vy för forumbild".
// - Fri kamera: kontrollernas gränser lyfts (in i huset, under marken, långt bort), WASD/pilar + Q/E flyger, brännvidd i mm.
// - Skärpedjup: eget pass i composern. En markör direkt efter RenderPass fångar scenens djuptextur (samma som Ultra-AO läser);
//   oskärpan räknas i andel av bildhöjden så att den blir lika i skärmen, i 4K-bilden och i filmen. Fokus följer vyns mitt,
//   en punkt man trycker på eller ett avstånd i meter.
// - Spara bild: en rendering i målstorlek (≤ 3840 px dator, ≤ 2048 px pekskärm, alltid ≤ grafikkortets gränser) → PNG.
// - Film: kameraflygning (Runt huset, Inflygning eller egna vyer) som förhandsvisas eller spelas in med canvas.captureStream +
//   MediaRecorder (mp4 där webbläsaren kan, annars webm). Bufferten höjs till Full HD under inspelningen.
// Knappar och symboler göms i bilden medan fotoläget är på. Inget styrs och inget skickas till HA; filerna laddas ner lokalt.
import { upptaget } from "./inifran.js";
import { THREE, esc, tal, stilEl } from "../oversikt.js";
import { Pass, FullScreenQuad } from "../Pass.js";

const KAMERA = `<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 7.2 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.2L15 4zm3 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9m0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5"/></svg>`;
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

class MarkorPass extends Pass {   // ritar inget: minns djuptexturen som RenderPass just skrev
  constructor(del) { super(); this.del = del; this.needsSwap = false; }
  render(r, w, read) { this.del.djup = read.depthTexture || null; }
}
class DofPass extends Pass {
  constructor(del) {
    super(); this.del = del;
    this.m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: DOF_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tDiffuse: { value: null }, tDjup: { value: null }, uNear: { value: 1 }, uFar: { value: 300 }, uFokus: { value: 10 }, uMax: { value: 8 }, uPx: { value: new THREE.Vector2() } } });
    this.q = new FullScreenQuad(this.m);
    // egen buffert: write kan vara bufferten vars djup vi läser (Ultra-AO byter buffert) – rita här och kopiera sedan
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.kopiaM = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }`,
      depthTest: false, depthWrite: false, uniforms: { t: { value: this.rt.texture } } });
    this.kopia = new FullScreenQuad(this.kopiaM);
  }
  setSize(w, h) { this.m.uniforms.uPx.value.set(1 / w, 1 / h); this.h = h; this.rt.setSize(w, h); }
  render(r, write, read) {
    const u = this.m.uniforms, d = this.del, cam = d.cam();
    u.tDiffuse.value = read.texture; u.tDjup.value = d.djup;
    u.uNear.value = cam.near; u.uFar.value = cam.far; u.uFokus.value = d.fokus(); u.uMax.value = d.djup ? d.oppning * 0.018 * (this.h || 1) : 0;
    r.setRenderTarget(this.rt); this.q.render(r);
    r.setRenderTarget(this.renderToScreen ? null : write); this.kopia.render(r);
  }
  dispose() { this.m.dispose(); this.q.dispose(); this.rt.dispose(); this.kopiaM.dispose(); this.kopia.dispose(); }
}

const mmTillFov = (mm) => 2 * Math.atan(12 / mm) * 180 / Math.PI;     // 35 mm-ekvivalent (24 mm bildhöjd)
const fovTillMm = (f) => 12 / Math.tan(f * Math.PI / 360);
const ease = (t) => t * t * (3 - 2 * t);
const nuText = () => new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", "");
// V7-17: symboler som inte är sprites; täckning/värme-/ljuskartor är lagrets innehåll och visas
const SYMBOL = /^(kameror|energi|energi_rum|oppet_ytor|givare|zigbee|zigbee_natt|natet|natet_lankar|sensorplanering|markering)$|^sensor_|skylt|^robot/;
const BANOR ={ runt: "Runt huset", in: "Inflygning", egna: "Mina vyer" };

export default {
  start(ctx) {
    this.k = ctx.kort; this.pa = false; this.vyer = [];
    this.rad = this.k._ovRad("foto");
    this.rad.innerHTML = `${KAMERA}<span class="ovt"><b>Fotoläge</b> – fri kamera, skärpedjup, bild i hög upplösning och film.</span><div class="ovk"><button type="button" data-foto="vaxla" aria-pressed="false">Fotoläge</button></div>`;
    this.radKnapp = this.rad.querySelector("button");
    this.radKnapp.addEventListener("click", () => (this.pa ? this.av() : this.paSlag()));
  },

  // ---------- in och ur fotoläget ----------
  paSlag() {
    const k = this.k; if (this.pa || !k._scen || !k._controls) return;
    if (k._gaPa) { upptaget(this.rad); return; }
    this.pa = true; this.radKnapp.setAttribute("aria-pressed", "true"); this.radKnapp.textContent = "Avsluta fotoläge";
    const c = k._controls;
    this.fore = { min: c.minDistance, max: c.maxDistance, pmin: c.minPolarAngle, pmax: c.maxPolarAngle, fov: k._cam.fov, gr: k._panGrans };
    this.fri = false; this.dof = false; this.oppning = 0.5; this.autoFokus = true; this.fokusM = 12; this.symboler = false;
    this.mm = Math.round(fovTillMm(k._cam.fov));
    // _storlek sätter tillbaka fov vid varje storleksändring: brännvidden ska gälla så länge fotoläget är på
    const org = Object.getPrototypeOf(k)._storlek;
    k._storlek = function () { org.call(this); if (this._fotoFov) { this._cam.fov = this._fotoFov; this._cam.updateProjectionMatrix(); } };
    this.dolj(true);
    this.symbolerVisa(false);
    this.byggPanel();
    this.tangent = (e) => this.tangentNer(e);
    k._canvas.addEventListener("keydown", this.tangent);
    this.status("Fotoläget är på. Knapparna syns inte i bilden.");
    k._ritaNu();
  },
  av(tyst) {
    const k = this.k; if (!this.pa) return;
    this.stoppaFilm(true);
    this.pa = false; this.radKnapp.setAttribute("aria-pressed", "false"); this.radKnapp.textContent = "Fotoläge";
    this.sattFri(false); this.sattDof(false);
    delete k._storlek; k._fotoFov = null;
    if (k._cam) { k._storlek(); }
    this.symbolerVisa(true);
    this.dolj(false);
    k._canvas.removeEventListener("keydown", this.tangent);
    for (const e of [this.panel, this.fokusYta, this.stil]) if (e) e.remove();
    this.panel = this.fokusYta = this.stil = null;
    if (!tyst) this.radKnapp.focus();
    k._ritaNu();
  },
  dolj(pa) {   // allt ovanpå canvasen utom fotopanelen göms (och blir oåtkomligt) medan fotoläget är på
    const k = this.k;
    if (pa) {
      this.dolda = [...k._ram_el.children].filter((e) => e !== k._canvas && e.tagName !== "STYLE" && !e.classList.contains("fotodolj"));
      for (const e of this.dolda) { e.classList.add("fotodolj"); e.inert = true; }
    } else {
      for (const e of this.dolda || []) { e.classList.remove("fotodolj"); e.inert = false; }
      this.dolda = null;
    }
  },
  symbolerVisa(pa) {   // symboler, etiketter och skyltar (sprites) i 3D
    const k = this.k; if (!k._scen) return;
    k._symbDolda = !pa;   // YT-4b-F1: kod som sätter synlighet varje bildruta (robotspåret) respekterar det
    if (pa) { for (const o of this.gomda || []) o.visible = true; this.gomda = null; return; }
    const g = this.gomda = this.gomda || new Set();
    k._scen.traverse((o) => { if (o.visible && (o.isSprite || SYMBOL.test(o.name || ""))) { o.visible = false; g.add(o); } });
    if (k._morkMesh && k._morkMesh.visible) { k._morkMesh.visible = false; g.add(k._morkMesh); }
  },

  // ---------- panelen ----------
  byggPanel() {
    const k = this.k, el = k._ram_el;
    this.stil = stilEl(CSS);
    const p = document.createElement("section"); p.className = "fotopanel"; p.setAttribute("aria-labelledby", "fotorubrik");
    const rec = this.filmTyp();
    p.innerHTML = `<h2 id="fotorubrik" class="visually-hidden" tabindex="-1" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Fotoläge</h2>
      <div class="fg">
      <fieldset><legend>Kamera</legend>
        <button type="button" data-f="fri" aria-pressed="false">Fri kamera</button>
        <label>Brännvidd <input type="range" data-f="mm" min="14" max="200" step="1" value="${this.mm}" aria-valuetext="${this.mm} mm"><span id="fotomm">${this.mm} mm</span></label>
        <button type="button" data-f="symb" aria-pressed="false">Symboler i bilden</button></fieldset>
      <fieldset><legend>Skärpedjup</legend>
        <button type="button" data-f="dof" aria-pressed="false">Skärpedjup</button>
        <label>Oskärpa <input type="range" data-f="opp" min="5" max="100" step="5" value="50" disabled aria-valuetext="50 %"></label>
        <button type="button" data-f="valj" disabled>Tryck för fokus</button>
        <label><input type="checkbox" data-f="auto" checked disabled> Fokus på vyns mitt</label>
        <label>Fokus <input type="range" data-f="fok" min="0" max="100" step="1" value="${this.mTillReg(this.fokusM)}" disabled aria-valuetext="${tal(this.fokusM)} meter"><span id="fotofm">${tal(this.fokusM)} m</span></label></fieldset>
      <fieldset><legend>Bild</legend>
        <label>Storlek <select data-f="stl">${this.storlekar().map((s, i) => `<option value="${i}">${esc(s.namn)} – ${s.w}×${s.h}</option>`).join("")}</select></label>
        ${this.k.getAttribute("data-design") === "2" ? `<label><input type="checkbox" data-f="ord" checked> Husets namn och datum i hörnet</label>` : ""}
        <button type="button" data-f="bild">Spara bild</button></fieldset>
      <fieldset><legend>Film med kameraflygning</legend>
        <label>Bana <select data-f="bana">${Object.entries(BANOR).map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</select></label>
        <button type="button" data-f="vy">Lägg till vy</button><button type="button" data-f="rensa" disabled>Rensa vyer</button>
        <button type="button" data-f="spela">Förhandsvisa</button>
        <button type="button" data-f="spela-in"${rec ? "" : " disabled"}>Spela in film</button></fieldset>
      </div>
      <p class="fs" role="status" aria-live="polite"></p>`;
    this.panel = p;
    this.fokusYta = document.createElement("div"); this.fokusYta.className = "fotofokus"; this.fokusYta.hidden = true;
    this.fokusYta.addEventListener("click", (e) => this.fokusKlick(e));
    el.append(this.fokusYta);
    this.rad.append(this.stil, p);   // reglagen ligger i fotoraden under bilden, så att inget täcker motivet
    p.addEventListener("click", (e) => { const b = e.target.closest("button[data-f]"); if (b && !b.disabled) this.knapp(b.dataset.f, b); });
    p.addEventListener("input", (e) => this.andra(e.target));
    p.addEventListener("change", (e) => this.andra(e.target));
    p.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); if (!this.fokusYta.hidden) { this.fokusYta.hidden = true; this.status("Fokusval avbrutet."); } else this.film ? this.stoppaFilm() : this.av(); } });
    if (!rec) this.status("Den här webbläsaren kan inte spela in film. Förhandsvisningen fungerar.");
    p.querySelector("h2").focus();
  },
  q(f) { return this.panel && this.panel.querySelector(`[data-f="${f}"]`); },
  status(t) { const s = this.panel && this.panel.querySelector(".fs"); if (s) s.textContent = t; },
  knapp(f, b) {
    if (f === "fri") { this.sattFri(!this.fri); return this.status(this.fri ? "Fri kamera: dra för att vrida, scrolla för att komma nära – även in i huset. Tangentbord i bilden: W/S fram och bak, A/D åt sidan, Q/E ner och upp (Skift = snabbare)." : "Fri kamera av. Kameran håller sig ovanför tomten igen."); }
    if (f === "symb") { this.symboler = !this.symboler; b.setAttribute("aria-pressed", String(this.symboler)); this.symbolerVisa(this.symboler); this.k._ritaNu(); return this.status(this.symboler ? "Symboler och etiketter syns i bilden." : "Symboler och etiketter är gömda i bilden."); }
    if (f === "dof") { this.sattDof(!this.dof); return; }
    if (f === "valj") { this.fokusYta.hidden = false; return this.status("Tryck i bilden på det som ska vara skarpt. Esc avbryter. Med tangentbord: använd reglaget Fokus."); }
    if (f === "bild") return this.sparaBild();
    if (f === "vy") { this.vyer.push({ p: this.k._cam.position.clone(), t: this.k._controls.target.clone() }); this.q("bana").value = "egna"; this.q("rensa").disabled = false; return this.status(`Vy ${this.vyer.length} tillagd. Filmen åker genom vyerna i ordning${this.vyer.length < 2 ? " – lägg till minst en till" : ""}.`); }
    if (f === "rensa") { this.vyer = []; this.q("rensa").disabled = true; this.q("vy").focus(); return this.status("Mina vyer är rensade."); }
    if (f === "spela" || f === "spela-in") return this.film ? this.stoppaFilm() : this.spela(f === "spela-in");
  },
  andra(t) {
    const f = t.dataset.f, k = this.k;
    if (f === "mm") { this.mm = +t.value; k._fotoFov = mmTillFov(this.mm); k._cam.fov = k._fotoFov; k._cam.updateProjectionMatrix(); this.panel.querySelector("#fotomm").textContent = `${this.mm} mm`; t.setAttribute("aria-valuetext", `${this.mm} mm`); k._ritaNu(); }
    if (f === "opp") { this.oppning = t.value / 100; t.setAttribute("aria-valuetext", `${t.value} %`); k._ritaNu(); }
    if (f === "auto") { this.autoFokus = t.checked; k._ritaNu(); }
    if (f === "fok") { this.fokusM = this.regTillM(+t.value); this.sattAutoFokus(false); this.panel.querySelector("#fotofm").textContent = `${tal(this.fokusM)} m`; t.setAttribute("aria-valuetext", `${tal(this.fokusM)} meter`); k._ritaNu(); }
  },
  mTillReg(m) { return Math.round(Math.log(m / 0.5) / Math.log(300) * 100); },   // 0,5–150 m logaritmiskt
  regTillM(v) { return 0.5 * Math.pow(300, v / 100); },
  sattAutoFokus(pa) { this.autoFokus = pa; this.q("auto").checked = pa; },

  // ---------- fri kamera ----------
  sattFri(pa) {
    const k = this.k, c = k._controls, f = this.fore; if (!c || !f) return;
    this.fri = pa; const b = this.q("fri"); if (b) b.setAttribute("aria-pressed", String(pa));
    this.friGranser(pa || !!this.film);
  },
  friGranser(pa) {
    const k = this.k, c = k._controls, f = this.fore;
    if (pa) { c.minDistance = 0.2; c.maxDistance = 600; c.minPolarAngle = 0.001; c.maxPolarAngle = Math.PI - 0.001; k._begransa = () => {}; }
    else { c.minDistance = f.min; c.maxDistance = f.max; c.minPolarAngle = f.pmin; c.maxPolarAngle = f.pmax; delete k._begransa; k._begransa(); c.update(); }
    k._ritaNu();
  },
  tangentNer(e) {
    if (e.key === "Escape") { e.preventDefault(); if (!this.fokusYta.hidden) { this.fokusYta.hidden = true; this.status("Fokusval avbrutet."); } else if (this.film) this.stoppaFilm(); else this.av(); return; }
    if (!this.fri || this.film || e.ctrlKey || e.metaKey || e.altKey) return;
    const tang = { w: [0, 0, 1], s: [0, 0, -1], a: [-1, 0, 0], d: [1, 0, 0], q: [0, -1, 0], e: [0, 1, 0] }[e.key.toLowerCase()];
    if (!tang) return;
    e.preventDefault();
    const k = this.k, steg = e.shiftKey ? 2 : 0.5, fram = new THREE.Vector3(); k._cam.getWorldDirection(fram);
    const hoger = new THREE.Vector3().crossVectors(fram, k._cam.up).normalize();
    const d = new THREE.Vector3().addScaledVector(hoger, tang[0]).addScaledVector(k._cam.up, tang[1]).addScaledVector(fram, tang[2]).multiplyScalar(steg);
    k._cam.position.add(d); k._controls.target.add(d); k._ritaNu();
  },

  // ---------- skärpedjup ----------
  sattDof(pa) {
    const k = this.k;
    this.dof = pa;
    const b = this.q("dof"); if (b) b.setAttribute("aria-pressed", String(pa));
    for (const f of ["opp", "valj", "auto", "fok"]) { const e = this.q(f); if (e) e.disabled = !pa; }
    if (pa && this.dofPass && !(k._composer && k._composer.passes.includes(this.dofPass))) { this.dofPass.dispose(); this.dofPass = this.markor = null; this.egnaDjup = null; this.egenComposer = false; }   // composern byggdes om
    if (pa && !this.dofPass) {
      if (!k._composer) { k._byggComposer(); this.egenComposer = true; }
      const c = k._composer;
      for (const rt of [c.renderTarget1, c.renderTarget2]) if (!rt.depthTexture) { rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height); rt.dispose(); this.egnaDjup = (this.egnaDjup || []).concat(rt); }
      const self = this;
      this.del = { djup: null, get oppning() { return self.oppning; }, cam: () => k._cam, fokus: () => self.fokusAvstand() };
      this.markor = new MarkorPass(this.del); this.dofPass = new DofPass(this.del);
      const i = c.passes.findIndex((p) => p.scene !== undefined && p.camera !== undefined);   // RenderPass
      c.insertPass(this.markor, i + 1);   // AO (Ultra) läser själv djupet efter RenderPass – oskärpan läggs efter AO, före glöden
      const j = c.passes.indexOf(k._bloom); c.insertPass(this.dofPass, j < 0 ? c.passes.length - 1 : j);
      k._storlek();
    } else if (!pa && this.dofPass) {
      const c = k._composer && k._composer.passes.includes(this.dofPass) ? k._composer : null;
      if (c) { c.removePass(this.markor); c.removePass(this.dofPass); }
      this.dofPass.dispose(); this.dofPass = this.markor = null;
      for (const rt of this.egnaDjup || []) { rt.depthTexture.dispose(); rt.depthTexture = null; rt.dispose(); }
      this.egnaDjup = null;
      if (this.egenComposer && c) { for (const x of c.passes) if (x.dispose) x.dispose(); c.dispose(); k._composer = null; k._bloom = null; this.egenComposer = false; }
      k._storlek();
    }
    if (this.panel) this.status(pa ? "Skärpedjup på: det som är längre bort eller närmare än fokus blir mjukt. Tryck för fokus för att välja vad som ska vara skarpt." : "Skärpedjup av.");
    k._ritaNu();
  },
  fokusAvstand() {
    const k = this.k;
    if (this.autoFokus) { const fram = new THREE.Vector3(); k._cam.getWorldDirection(fram); return Math.max(0.3, fram.dot(k._controls.target.clone().sub(k._cam.position))); }
    return this.fokusM;
  },
  fokusKlick(e) {
    const k = this.k, r = k._canvas.getBoundingClientRect();
    this.fokusYta.hidden = true;
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, k._cam);
    const t = rc.intersectObjects(k._scen.children, true).find((x) => x.object.visible && !x.object.isSprite && x.object.material && !x.object.material.transparent);
    if (!t) { this.status("Där fanns inget att fokusera på. Försök igen."); return this.q("valj").focus(); }
    const fram = new THREE.Vector3(); k._cam.getWorldDirection(fram);
    this.fokusM = Math.max(0.3, fram.dot(t.point.clone().sub(k._cam.position)));
    this.sattAutoFokus(false);
    this.q("fok").value = this.mTillReg(this.fokusM); this.panel.querySelector("#fotofm").textContent = `${tal(this.fokusM)} m`;
    this.status(`Fokus på ${tal(this.fokusM)} m.`); this.q("valj").focus();
    k._ritaNu();
  },

  // ---------- bild i hög upplösning ----------
  grans() {
    const r = this.k._renderer, gl = r.getContext();
    const hw = Math.min(r.capabilities.maxTextureSize || 4096, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 4096);
    return Math.min(hw, matchMedia("(pointer:coarse)").matches ? 2048 : 3840);
  },
  storlekar() {
    const el = this.k._ram_el, w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), a = w / h, g = this.grans();
    const mk = (namn, lang) => { lang = Math.min(lang, g); return a >= 1 ? { namn, w: lang, h: Math.round(lang / a) } : { namn, w: Math.round(lang * a), h: lang }; };
    const ut = [];
    if (g >= 3840) ut.push(mk("4K", 3840));
    ut.push(mk("Hög", Math.min(2560, g)), mk("Full HD", 1920), mk("Skärmens storlek", Math.round(Math.max(w, h) * Math.min(2, window.devicePixelRatio || 1))));
    return ut.filter((s, i) => ut.findIndex((x) => x.w === s.w) === i);   // på pekskärm kan flera storlekar bli samma
  },
  async sparaBild() {
    const k = this.k, r = k._renderer, s = this.storlekar()[+this.q("stl").value || 0], b = this.q("bild");
    b.disabled = true; b.setAttribute("aria-busy", "true"); this.status(`Ritar bilden i ${s.w}×${s.h} …`);
    await new Promise((ok) => setTimeout(ok, 30));
    if (!this.pa || this.film) return;
    let ut = null;
    try {
      if (!this.symboler) this.symbolerVisa(false);
      r.setPixelRatio(1); r.setSize(s.w, s.h, false);
      if (k._composer) { k._composer.setPixelRatio(1); k._composer.setSize(s.w, s.h); k._composer.render(); } else r.render(k._scen, k._cam);
      ut = document.createElement("canvas"); ut.width = s.w; ut.height = s.h; ut.getContext("2d").drawImage(k._canvas, 0, 0);
    } catch (e) { console.error("sg-hus-3d foto: bild", e); ut = null; }
    finally { k._storlek(); k._ritaNu(); }
    const ord = this.q("ord"); if (ut && ord && ord.checked) await this.ordbild(ut);
    const blob = ut && await new Promise((ok) => ut.toBlob(ok, "image/png"));
    if (!this.pa) return blob && this.ladda(blob, this.k.filnamn(`${nuText()}.png`));
    b.disabled = false; b.removeAttribute("aria-busy");
    if (!blob) return this.status("Bilden kunde inte ritas i den storleken. Prova en mindre storlek.");
    this.ladda(blob, this.k.filnamn(`${nuText()}.png`));
    this.status(`Bilden är sparad (${s.w}×${s.h}, ${tal(blob.size / 1048576)} MB).`);
  },
  // V7-13 (PLAN-PRODUKT §5:6 Forumbilden): husets namn i rubriktypsnittet och datum nere till vänster, storlek efter bildhöjden.
  // Vit text med mjuk skugga syns mot både himmel och snö; ritas efter renderingen så att den aldrig hamnar i 3D-scenen.
  async ordbild(cv) {
    const c = cv.getContext("2d"), H = cv.height, s = Math.round(H * 0.036), m = Math.round(H * 0.035), d = Math.round(s * 0.46);
    const namn = String((this.k._data && this.k._data.namn) || "Huset"), dag = new Date().toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric" });
    try { await Promise.all([document.fonts.load(`${s}px "SG Instrument Serif"`), document.fonts.load(`${d}px "SG Geist"`)]); } catch (e) { /* reservtypsnitt räcker */ }
    c.save(); c.fillStyle = "rgba(255,255,255,.94)"; c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = Math.round(s * 0.35); c.textBaseline = "alphabetic";
    c.font = `400 ${s}px "SG Instrument Serif",Georgia,serif`; c.fillText(namn, m, H - m - d * 1.5);
    c.font = `400 ${d}px "SG Geist",system-ui,sans-serif`; c.fillText(dag, m + Math.round(s * 0.04), H - m);
    c.restore();
  },
  ladda(blob, namn) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = namn;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
  },

  // ---------- film ----------
  filmTyp() {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null;
    for (const t of ["video/mp4;codecs=avc1.640028", "video/mp4", "video/webm;codecs=vp9", "video/webm"]) if (MediaRecorder.isTypeSupported(t)) return t;
    return null;
  },
  bana() {   // funktion t (0–1) → { p, t } och längd i ms
    const k = this.k, val = this.q("bana").value, p0 = k._cam.position.clone(), t0 = k._controls.target.clone();
    if (val === "egna") {
      if (this.vyer.length < 2) return null;
      const P = this.vyer.map((v) => v.p), T = this.vyer.map((v) => v.t);
      const cp = new THREE.CatmullRomCurve3(P, false, "centripetal"), ct = new THREE.CatmullRomCurve3(T, false, "centripetal");
      return { dur: 3500 * (P.length - 1), f: (t) => { const s = ease(t); return { p: cp.getPoint(s), t: ct.getPoint(s) }; } };
    }
    if (val === "in") {
      const d = p0.clone().sub(t0), start = t0.clone().add(d.clone().multiplyScalar(3.2)); start.y = Math.max(start.y, t0.y) + 35;
      return { dur: 8000, f: (t) => { const s = ease(t); return { p: start.clone().lerp(p0, s), t: t0.clone() }; } };
    }
    const d = p0.clone().sub(t0), R = Math.hypot(d.x, d.z), a0 = Math.atan2(d.z, d.x);
    return { dur: 14000, f: (t) => { const a = a0 + Math.PI * 2 * t, y = d.y * (1 + 0.25 * Math.sin(Math.PI * t)); return { p: new THREE.Vector3(t0.x + R * Math.cos(a), t0.y + y, t0.z + R * Math.sin(a)), t: t0.clone() }; } };
  },
  spela(spelaIn) {
    const k = this.k, b = this.bana();
    if (!b) return this.status("Lägg till minst två vyer först: ställ kameran och tryck Lägg till vy.");
    const typ = spelaIn ? this.filmTyp() : null;
    if (spelaIn && !typ) return this.status("Den här webbläsaren kan inte spela in film.");
    this.film = { b, t0: 0, start: { p: k._cam.position.clone(), t: k._controls.target.clone() }, rec: null, bitar: [], typ };
    k._controls.enabled = false; this.friGranser(true);
    if (!this.symboler) this.symbolerVisa(false);
    for (const f of ["spela", "spela-in", "bild", "stl", "bana", "vy", "rensa"]) { const e = this.q(f); e.disabled = f !== (spelaIn ? "spela-in" : "spela"); }
    const knapp = this.q(spelaIn ? "spela-in" : "spela"); knapp.textContent = "Stoppa"; knapp.focus();
    if (spelaIn) {
      // Full HD i bufferten under inspelningen (CSS-storleken är oförändrad)
      const el = k._ram_el, w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), lang = Math.min(1920, this.grans());
      const pr = lang / Math.max(w, h); k._renderer.setPixelRatio(pr); k._renderer.setSize(w, h, false);
      if (k._composer) { k._composer.setPixelRatio(pr); k._composer.setSize(w, h); }
      const F = this.film;
      try {
        const rec = new MediaRecorder(k._canvas.captureStream(30), { mimeType: typ, videoBitsPerSecond: 16e6 });
        rec.ondataavailable = (e) => { if (e.data && e.data.size) F.bitar.push(e.data); };
        rec.onerror = () => { if (this.film === F) { this.stoppaFilm(true); this.status("Inspelningen misslyckades. Ingen film sparades."); } };
        F.rec = rec; rec.start(500);
      } catch (e) {
        console.error("sg-hus-3d foto: film", e); F.rec = null; this.stoppaFilm(true);
        return this.status("Den här webbläsaren kunde inte starta inspelningen. Förhandsvisningen fungerar.");
      }
    }
    this.status(spelaIn ? `Spelar in ${BANOR[this.q("bana").value].toLowerCase()} (${Math.round(b.dur / 1000)} s) …` : `Förhandsvisar ${BANOR[this.q("bana").value].toLowerCase()} (${Math.round(b.dur / 1000)} s). Esc eller Stoppa avbryter.`);
    const steg = (nu) => {
      const F = this.film; if (!F) return;
      if (!F.t0) F.t0 = nu;
      const t = Math.min(1, (nu - F.t0) / F.b.dur), v = F.b.f(t);
      k._cam.position.copy(v.p); k._controls.target.copy(v.t); k._cam.lookAt(v.t); k._ritaNu();
      if (t >= 1) return this.stoppaFilm(false, true);
      F.raf = requestAnimationFrame(steg);
    };
    this.film.raf = requestAnimationFrame(steg);
  },
  stoppaFilm(tyst, klar) {
    const F = this.film, k = this.k; if (!F) return;
    this.film = null; cancelAnimationFrame(F.raf);
    k._controls.enabled = true; this.friGranser(this.fri);
    const ater = () => { k._cam.position.copy(F.start.p); k._controls.target.copy(F.start.t); k._controls.update(); k._storlek(); k._ritaNu(); };   // alltid tillbaka till vyn man startade från
    if (F.rec) {
      F.rec.onstop = () => {
        for (const t of F.rec.stream.getTracks()) t.stop();
        ater();
        if (tyst || !klar) { this.status("Inspelningen avbröts. Ingen film sparades."); return; }
        const blob = new Blob(F.bitar, { type: F.typ.split(";")[0] });
        if (blob.size < 20000) { this.status("Filmen blev tom: webbläsaren ritade inga bilder (fliken var dold eller i bakgrunden). Låt kortet synas under inspelningen och försök igen."); return; }
        this.ladda(blob, this.k.filnamn(`flygning-${nuText()}.${F.typ.includes("mp4") ? "mp4" : "webm"}`));
        this.status(`Filmen är sparad (${tal(blob.size / 1048576)} MB).`);
      };
      F.rec.stop();
    } else { ater(); if (!tyst) this.status(klar ? "Förhandsvisningen är klar." : "Förhandsvisningen stoppades."); }
    if (this.panel) {
      this.q("spela").textContent = "Förhandsvisa"; this.q("spela-in").textContent = "Spela in film";
      this.q("spela").disabled = false; this.q("spela-in").disabled = !this.filmTyp();
      for (const f of ["bild", "stl", "bana", "vy"]) this.q(f).disabled = false;
      this.q("rensa").disabled = !this.vyer.length;
      if (!tyst) this.q(F.rec ? "spela-in" : "spela").focus();
    }
  },

  uppdatera() {},
  stopp() {
    this.av(true);
    this.k && this.k._ovTaBort("foto");
  },
};
