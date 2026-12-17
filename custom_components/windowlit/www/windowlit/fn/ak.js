import { icon } from "./ikoner.js";   // PR3-14: ✕ som ikon
// Åk med roboten (PLAN-3D "Åk med roboten"): kameran sitter på dammsugaren och följer den genom huset. Startas i robotens panel (fn/robotar.js). Bara visning, inget styrs.
// - Läget kommer ur fn/robotar.js (glider mellan lästa lägen, några sekunder efter verkligheten). Här rundas hörnen, och väggarna i hus.json håller roboten på
//   rätt sida (robotens karta stämmer på ±0,3 m). Hamnar läget bakom en vägg tonas bilden över. Uteblir läget stannar kameran: den gissar aldrig vidare.
// - Roboten man ser är en egen, finare kåpa (_huv): den vanliga är gjord för att ses uppifrån och döljs under åkturen.
// - Strålkastare: riktigt ljus på Hög/Ultra, annars en ljus fläck på golvet. Dämpas nära väggar.
// - Golvet roboten har kört över är ljusare (fn/akgolv.js). Under möbler dämpas rummet, och det som saknar fri höjd blir genomskinligt (fn/akmobler.js).
// - Raden tonas bort efter 4 s (inte Kliv av) och kommer tillbaka vid tryck, mus, tangent, fokus, nytt rum och nytt läge. Den ligger kvar så länge något är fel.
// - this.insp: en sparad städning spelas upp i stället (fn/akspela.js). Då kommer läge, stråk och text därifrån.
// - Reducerad rörelse: ingen åkning, ingen lutning, bilden tonas över till varje läst läge.
import { THREE, esc, kl, character, cloth } from "../oversikt.js";
import { Inside } from "./inifran.js";
import { assign as assignE } from "./sprak.js";   // HX-3d3
import { FloorPath } from "./akgolv.js";
import { Furnishings } from "./akmobler.js";
import { TimeSpan } from "./akspela.js";

const G = 0.04, ROW = 0.19;                       // golvets ovansida, så nära en vägg robotens mitt får komma
const DOWNWARD_MS = 2200, UP_MS = 1500, TONE_MS = 200;
const JUMP_M = 1.5, FIXED_M = 0.5, FIXED_S = 0.6;   // längre hopp än så, eller fast bakom en vägg så länge: tona över
const SPOT = 7, LATER_MS = 13e3, ROW_MS = 4000;
const TILT = 2 * Math.PI / 180, TRAILING = 2.5 * Math.PI / 180, BACKREST = 0.012;   // störst lutning i svängar, hur långt blicken släpar efter fronten, och hur långt man trycks bakåt när den startar (m)
const DAMPER = 0.5;                                 // så mycket mörkare rummet blir helt under en möbel
// lampan på fronten: färg och längd. Samma sak står i raden
const LAMP_ITEM = { cleaning: [0xbfeaff, 1], home: [0xffb52e, 0.55], waiting: [0xffffff, 0.2], error: [0xff5a48, 0.2], done: [0x7dffa0, 0.2] };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), soft = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const blue = (a, b, t) => a + (b - a) * t, lap = (d) => Math.atan2(Math.sin(d), Math.cos(d));
const large = (t) => String(t || "").replace(/^./, (c) => c.toUpperCase());
const rent = (n) => String(n || "").replace(/\s*\(.*\)$/, "");

const CSS = `.akrad{position:absolute;top:8px;left:8px;right:8px;z-index:8;display:flex;align-items:center;gap:6px 10px;padding:6px 8px;border-radius:var(--sg-r-stor);background:rgba(15,26,51,.9);color:var(--sg-text);font-size:var(--sg-fs);box-shadow:0 2px 10px rgba(0,0,0,.35)}
  .akrad p{margin:0;flex:1 1 0;min-width:0;line-height:1.3}
  .akrad p span{display:block}
  .akrad,.akrad p,.akrad [data-a=bakom],.akrad [data-a=lugn]{transition:opacity .5s,background-color .5s,box-shadow .5s}
  .akrad.ned{background:transparent;box-shadow:none;pointer-events:none}
  .akrad.ned p,.akrad.ned [data-a=bakom]{opacity:0}
  .akrad.ned [data-a=of]{pointer-events:auto}
  .akrad button{flex:none;min-height:44px;min-width:44px;padding:0 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .akrad button[aria-pressed=true]{background:var(--sg-aktiv);border-color:var(--sg-aktiv);color:#14203f}
  .akrad :focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .akinsp{position:absolute;top:60px;left:0;padding:4px 10px;border-radius:var(--sg-r);background:rgba(15,26,51,.9);color:var(--sg-text);font-size:var(--sg-fs);opacity:0;pointer-events:none;transition:opacity .5s}
  .akrad.ned .akinsp{opacity:1}
  .akrad.ned [data-a=pause]{pointer-events:auto}
  .akrad.ned [data-a=lugn]{opacity:0}
  .akyta{position:absolute;inset:0;z-index:6;touch-action:none;cursor:grab}
  .akyta:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:-4px}
  .akyta.drar{cursor:grabbing}
  .akton{position:absolute;inset:0;z-index:7;background:#05070d;opacity:0;pointer-events:none;transition:opacity ${TONE_MS}ms!important}
  @media (prefers-reduced-motion:reduce){.akton{transition:none!important}}
  .aksr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .kort.smal .akrad{top:4px;left:4px;right:4px;flex-wrap:wrap;justify-content:space-between;padding:4px 6px;font-size:var(--sg-fs)}
  .kort.smal .akrad p{order:5;flex-basis:100%}
  .kort.smal .akrad.spelar{column-gap:4px}
  .kort.smal .akrad.spelar button{padding:0 6px}
  .kort.smal .akinsp{top:56px}`;

// väggar och möbler som lådor [x1, y1, z1, x2, y2, z2] (m) ur hus.json
export function drawers(d) {
  const roof = new Set((d.groups && d.groups.roof) || []), vg = new Set((d.groups && d.groups.wall) || []), wall = [], other = [];
  for (const o of d.object || []) {
    if (roof.has(o.n) || /^(lampa_|sno|trad_|glas)/.test(o.n)) continue;
    for (const { p = [] } of o.d || []) {
      const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let i = 0; i < p.length; i++) { const k = i % 3, v = p[i] / 100; if (v < b[k]) b[k] = v; if (v > b[k + 3]) b[k + 3] = v; }
      if (!(b[4] > G + 0.06) || b[1] > 2.3) continue;
      const w = b[3] - b[0], e = b[5] - b[2]; b.n = o.n;
      if (vg.has(o.n)) { if (Math.min(w, e) < 0.45) wall.push(b); } else if (w * e < 6) other.push(b);   // sneda glas och stora markytor har en låda som säger för mycket
    }
  }
  return { wall, other };
}
// hur stor del (0–1) av sträckan a→b som är fri från lådorna. En låda som a redan står i räknas inte
export function freePart(L, a, b) {
  let bestOf = 1;
  for (const q of L) {
    let t0 = 0, t1 = 1, indoor = true;
    for (let i = 0; i < 3 && t0 <= t1; i++) {
      const d = b[i] - a[i]; if (a[i] < q[i] || a[i] > q[i + 3]) indoor = false;
      if (Math.abs(d) < 1e-9) { if (a[i] < q[i] || a[i] > q[i + 3]) t1 = -1; continue; }
      const u = (q[i] - a[i]) / d, v = (q[i + 3] - a[i]) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
    }
    if (!indoor && t0 <= t1 && t0 < bestOf) bestOf = t0;
  }
  return bestOf;
}
// håller punkten minst r från väggarna som står på golvet
export function nudge(V, x, z, r = ROW) {
  for (let n = 0; n < 3; n++) {
    let touch = false;
    for (const q of V) {
      if (q[1] > 0.3 || x < q[0] - r || x > q[3] + r || z < q[2] - r || z > q[5] + r) continue;
      const cx = clamp(x, q[0], q[3]), cz = clamp(z, q[2], q[5]), dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz);
      if (l >= r - 1e-6) continue;
      if (l > 1e-6) { x = cx + dx / l * r; z = cz + dz / l * r; } else {   // mitt i väggen: ut genom närmaste sida
        const s = [[x - q[0], q[0] - r, null], [q[3] - x, q[3] + r, null], [z - q[2], null, q[2] - r], [q[5] - z, null, q[5] + r]].sort((a, b) => a[0] - b[0])[0];
        if (s[1] != null) x = s[1]; else z = s[2];
      }
      touch = true;
    }
    if (!touch) break;
  }
  return [x, z];
}

const mat = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
// roboten sedd på nära håll. Lokalt +x är framåt. Saros: svart utan kupa. Dreame: vit med laserkupa
function hood(sort) {
  const g = new THREE.Group(), white = sort !== "roborock", H = white ? 0.10 : 0.08, R = 0.175, b = G + 0.008, t = G + H + 0.005; g.name = "ak_robot";
  const leak = white ? mat(0xf0f0ec, 0.55) : mat(0x24262d, 0.45), edge = white ? mat(0xc4c6c6, 0.4) : mat(0x6b7180, 0.35);
  const prof = [[0.001, b], [R - 0.006, b], [R, b + 0.01], [R, t - 0.016], [R - 0.004, t - 0.006], [R - 0.012, t]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), edge);
  const lock = new THREE.Mesh(new THREE.CircleGeometry(R - 0.0115, 96), leak); lock.rotation.x = -Math.PI / 2; lock.position.y = t;
  const fog = new THREE.Mesh(new THREE.RingGeometry(R - 0.026, R - 0.0245, 96), edge); fog.rotation.x = -Math.PI / 2; fog.position.y = t + 0.0012;
  const lampItem = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.044), new THREE.MeshBasicMaterial({ color: 0xbfeaff, toneMapped: false })); lampItem.rotation.x = -Math.PI / 2; lampItem.position.set(0.128, t + 0.0025, 0);
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(0.014, 0.05), new THREE.MeshBasicMaterial({ color: 0x0b0d12 })); frame.rotation.x = -Math.PI / 2; frame.position.set(0.128, t + 0.0018, 0);   // mörk ram: lampan syns även på den vita roboten
  g.add(body, lock, fog, frame, lampItem); g.userData.lampItem = lampItem;
  if (white) { const ku = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.03, 48), mat(0xdcdcd8, 0.5)); ku.position.set(-0.04, t + 0.015, 0); g.add(ku); }
  return g;
}
// Låg/Medel: strålkastaren som en ljus fläck på golvet. Lokalt +x framåt, 1 m lång (skalas)
function patch() {
  const c = cloth(); const x = c.getContext("2d"), im = x.createImageData(128, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
    const u = i / 127, v = (j / 127 - 0.5) * 2, b = 0.22 + 0.78 * u, s = Math.max(0, 1 - (v / b) ** 2), l = soft(u / 0.12) * (1 - soft(u)), k = (j * 128 + i) * 4;
    im.data[k] = 255; im.data[k + 1] = 208; im.data[k + 2] = 146; im.data[k + 3] = 255 * s * s * l;
  }
  x.putImageData(im, 0, 0); const t = character(c);
  const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0.5, 0, 0); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.renderOrder = 23; return m;
}

export class Ak {
  constructor(layer) { this.R = layer; this.k = layer.k; this.id = null; this.behind = false; try { this.behind = localStorage.getItem("sg_ak_vy") === "bakom"; } catch (e) { /* privat läge */ } }

  // ---------- in och ur ----------
  start(id, sort, nameLabel, insp = null) {
    const k = this.k; let q = insp ? { exact: true } : this.R.modeKey(id); if (this.id || !q || !q.exact || !k._controls || !k._data) return false;
    if (k._gaOn || k._photoFov) { k._message(k._photoFov ? "Avsluta fotoläget först." : "Avsluta Gå runt först."); setTimeout(() => k._message(""), 3000); return false; }
    if (this.chargeData !== k._data) { this.charge = drawers(k._data); this.everything = this.charge.wall.concat(this.charge.other); this.chargeData = k._data; }
    this.id = id; this.nameLabel = nameLabel; this.motionless = k._withoutMotion();
    this.mob = new Furnishings(k); this.wall = this.charge.wall.concat(this.mob.fixedOnes); this.obstacle = this.everything;
    if (insp) { q = insp.start(this, (x, z) => nudge(this.wall, x, z)); if (!q) { this.mob.away(); this.id = this.mob = null; return false; } } this.insp = insp;
    const [x, z] = nudge(this.wall, q.x, q.z), v = q.angle ?? Math.atan2(z - k._cam.position.z, x - k._cam.position.x);
    this.p = { x, z, v, vv: 0, fx: 0, fz: 0 }; this.seen = { x: q.x, z: q.z };
    this.peek = { y: 0, p: 0, t: 0 }; this.tang = new Set(); this.u = 0; this.fixedT = 0; this.latest = 0; this.roomId = undefined; this.spoken = ""; this.lj = 0; this.feeling = { rollSofa: 0, trailing: 0, backrest: 0, speed: 0 }; this.expo = k._renderer.toneMappingExposure; this.rowSig = this.lampSpoken = null; this.isDark = 0; this.immediately = false;
    this.fov0 = k._cam.fov; this.fov = this.fov0;
    this.ini = new Inside(k);
    const shown = k._displayMode; if (shown !== 1 && !this.motionless) k._assignDisplayMode(1, true);   // taket lyfts så att man kan åka ned genom det
    this.ini.take({ whenMin: 0.03, fov: () => this.id && this.fov }); this.ini.before.shown = shown;
    this.hood = hood(sort); k._scen.add(this.hood);
    this.floor = insp ? new TimeSpan(k, G + 0.0335, insp.pieces, insp.lengthM) : new FloorPath(k, G + 0.0335); k._scen.add(this.floor.mesh); this.path(); if (!insp) this.R.retrieveImages();
    if (k._level.point) { this.spot = new THREE.SpotLight(0xffe6c4, 0, 7, 0.7, 0.9, 1.6); this.spot.castShadow = false; k._scen.add(this.spot, this.spot.target); } else { this.patch = patch(); k._scen.add(this.patch); }
    this.buildUi(); this.ini.light(x, z, true); if (k._frame_el.getBoundingClientRect().top < 0) k._frame_el.scrollIntoView({ block: "start" });   // telefon: man kan ha rullat ned till knappen
    this.phase = this.motionless ? "fade" : "downward"; this.t0 = 0;
    if (this.motionless) this.fade(() => this.arrived()); 
    this.text(); this.said(insp ? `Inspelning av städningen ${insp.when}. Du åker med ${nameLabel}. ${this.nameOfRoom()}.` : `Du åker med ${nameLabel}. ${this.nameOfRoom()}.`); k._drawNow();
    return true;
  }
  arrived() {
    this.phase = "ak"; this.ini.ceiling(true); this.ini.depth(true);
    if (this.k._displayMode !== 0) this.k._assignDisplayMode(0, false);
    this.fov = this.view().fov; this.showRow();
  }
  of() {
    if (!this.id || this.phase === "up") return;
    if (this.phase === "fade" || this.k._withoutMotion()) { this.fade(() => this.end()); return; }
    const k = this.k; this.phase = "up"; this.t0 = 0; this.from = this.nowView(); this.ini.ceiling(false); k._cam.up.set(0, 1, 0);
    k._gaOn = false; k._assignDisplayMode(1, true); k._gaOn = true;
    this.surface.focus({ preventScroll: true }); this.rad.inert = true; k._drawNow();
  }
  end(silent) {
    if (!this.id) return;
    const k = this.k, id = this.id, insp = this.insp; this.id = this.insp = null; clearTimeout(this.toneT); this.toneT = 0; if (insp) insp.away();
    for (const m of [this.hood, this.spot, this.spot && this.spot.target, this.patch]) if (m) { k._scen.remove(m); m.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); if (m.isLight) m.dispose(); }
    this.hood = this.spot = this.patch = null;
    this.floor.away(); this.mob.away(); this.floor = this.mob = null; k._cam.up.set(0, 1, 0); k._renderer.toneMappingExposure = this.expo; clearTimeout(this.rowT);
    for (const e of this.ui) e.remove(); this.ui = [];
    const shown = this.ini.before.shown; this.ini.release(); this.ini = null;
    if (shown === 0 && !silent && !k._withoutMotion()) { k._assignDisplayMode(1, false); k._assignDisplayMode(0, true); }   // taket sänks igen
    this.R.afterAk(id, silent, !!insp); k._drawNow();
  }
  // mörk övergång: byt medan bilden är mörk
  fade(f) {
    if (this.toneT) { this.toneF = f; return; }
    this.toneF = f; this.tone.style.opacity = 1;
    this.toneT = setTimeout(() => { this.toneT = 0; const g = this.toneF; this.toneF = null; if (!this.id) return; g(); if (this.id) { this.tone.style.opacity = 0; this.k._drawNow(); } }, TONE_MS + 20);
  }

  // ---------- gränssnittet ----------
  buildUi() {
    const k = this.k; this.ini.hideTheCard(() => this.of());
    const fresh = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
    const style = fresh("style"); style.textContent = CSS;
    const surface = this.surface = fresh("div", "akyta"); surface.tabIndex = 0; surface.setAttribute("role", "application");
    surface.setAttribute("aria-label", `Åker med ${this.nameLabel}. Håll in en piltangent för att titta åt sidan, uppåt eller nedåt, släpp för att titta framåt. B byter mellan att sitta på och bakom roboten. ${this.insp ? "Mellanslag pausar och spelar. " : ""}Esc kliver av.`);
    this.tone = fresh("div", "akton");
    const rad = this.rad = fresh("div", this.insp ? "akrad spelar" : "akrad");
    rad.innerHTML = `<button type="button" data-a="of">${icon("x")} Kliv av</button>${this.insp ? `<button type="button" data-a="pause">Paus</button>` : ""}<p></p>${this.insp ? `<button type="button" data-a="lugn" aria-pressed="false">Lugnare</button>` : ""}<button type="button" data-a="bakom" aria-pressed="${this.behind}">Bakom roboten</button>${this.insp ? `<span class="akinsp" aria-hidden="true"></span>` : ""}`;
    this.txt = rad.querySelector("p"); this.sr = fresh("div", "aksr"); this.sr.setAttribute("role", "status"); this.sr.setAttribute("aria-live", "polite");
    k._frame_el.append(style, surface, this.tone, rad, this.sr); this.ui = [style, surface, this.tone, rad, this.sr];
    rad.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.a === "of") return this.of(); if (b.dataset.a === "pause") this.doPause(); else if (b.dataset.a === "lugn") this.calmer(b); else this.swapView(); if (e.detail) surface.focus({ preventScroll: true }); });   // mus och finger: fokus tillbaka till bilden, så att raden kan tonas bort
    rad.addEventListener("focusin", () => this.showRow()); rad.addEventListener("focusout", () => this.showRow()); 
    rad.addEventListener("pointerenter", (e) => { this.mouseOn = e.pointerType === "mouse"; }); rad.addEventListener("pointerleave", () => { this.mouseOn = false; this.showRow(); });
    const ARROW = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
    const downward = (e) => {
      this.showRow();
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return this.of(); }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (ARROW.includes(e.key)) { e.preventDefault(); this.tang.add(e.key); k._drawNow(); } else if (e.key === " " && this.insp && e.currentTarget === surface) { e.preventDefault(); if (!e.repeat) this.doPause(); } else if (e.key.toLowerCase() === "b" && !e.repeat) this.swapView();
    };
    for (const el of [surface, rad]) { el.addEventListener("keydown", downward); el.addEventListener("keyup", (e) => this.tang.delete(e.key)); el.addEventListener("focusout", () => this.tang.clear()); }
    surface.addEventListener("pointerdown", (e) => { this.showRow(); if (this.ptr) return; this.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { surface.setPointerCapture(e.pointerId); } catch (f) { /* redan släppt */ } surface.classList.add("drar"); });
    surface.addEventListener("pointermove", (e) => {
      if (e.movementX || e.movementY || this.ptr) this.showRow();
      const q = this.ptr; if (!q || q.id !== e.pointerId || this.phase !== "ak") return;
      const s = this.fov * Math.PI / 180 / Math.max(200, surface.clientHeight) * 1.6;
      this.turn((e.clientX - q.x) * s, (e.clientY - q.y) * s); q.x = e.clientX; q.y = e.clientY; k._drawNow();
    });
    const release = (e) => { if (this.ptr && this.ptr.id === e.pointerId) { this.ptr = null; surface.classList.remove("drar"); k._drawNow(); } };
    surface.addEventListener("pointerup", release); surface.addEventListener("pointercancel", release);
    this.ptr = null; this.mouseOn = false; surface.focus({ preventScroll: true });
  }
  turn(dy, dp) { const t = this.peek; t.y = clamp(t.y + dy, -Math.PI, Math.PI); t.p = clamp(t.p + dp, -0.7, 0.9); t.t = 0; }
  swapView() {
    this.behind = !this.behind; try { localStorage.setItem("sg_ak_vy", this.behind ? "bakom" : "turnedOn"); } catch (e) { /* privat läge */ }
    this.rad.querySelector("[data-a=bakom]").setAttribute("aria-pressed", String(this.behind)); this.k._drawNow();
  }
  doPause() { if (this.phase === "ak" && !this.toneT) this.insp.toggle(); }
  calmer(b) { this.insp.calm = !this.insp.calm; b.setAttribute("aria-pressed", String(this.insp.calm)); this.k._drawNow(); }
  // raden syns i 4 s till. Tonas inte bort medan den har fokus, musen är över den eller något är fel
  showRow() {
    if (!this.id || !this.rad) return; this.rad.classList.remove("ned"); clearTimeout(this.rowT);
    this.rowT = setTimeout(() => { if (!this.id || this.phase !== "ak") return; if (this.weightSpoken || this.ptr || this.rad.matches(":focus-within") || this.mouseOn) return this.showRow(); this.rad.classList.add("ned"); }, ROW_MS);
  }
  said(t) { if (this.sr && t !== this.spoken) { this.spoken = t; this.sr.textContent = t; } }
  nameOfRoom() { const r = this.k._roomAt(this.p.x, this.p.z); if (r) this.roomId = r.id; const s = r || (this.k._data.room || []).find((x) => x.id === this.roomId); return s ? rent(s.nameLabel) : ""; }   // i en dörröppning behålls rummet
  // raden: varje sekund (fn/robotar.js tick) och när HA skickar något nytt
  text() {
    if (!this.id || !this.txt) return;
    if (this.insp) return this.textInsp();
    const s = this.R.akInfo(this.id), room = this.nameOfRoom();
    let modeKey = "", matters = "", lampItem = s.st === "returning" ? "home" : "cleaning"; const doIt = large(s.desc);
    if (!s.touch) { modeKey = matters = `${this.nameLabel}: ${s.desc}`; lampItem = s.st === "docked" ? "done" : s.st === "error" || s.st === "unavailable" ? "error" : "waiting"; }
    else if (!s.exact) modeKey = matters = s.t ? `Läget går inte att läsa. Senast känt ${s.kl}` : "Läget går inte att läsa";
    else if (Date.now() - s.t > LATER_MS) { modeKey = `Väntar på nytt läge, det senaste är ${Math.round((Date.now() - s.t) / 1000)} s gammalt`; matters = "Väntar på nytt läge"; }
    else modeKey = `${doIt} · ${this.settTips ? "några sekunder efter" : "dra för att titta runt"}`;
    if (matters && s.touch) lampItem = "waiting";
    const L = this.hood.userData.lampItem, [colour, lengthM] = LAMP_ITEM[lampItem]; if (this.lampItem !== lampItem || L.scale.y !== lengthM) { this.lampItem = lampItem; L.material.color.setHex(colour); L.scale.y = lengthM; this.k._drawNow(); }
    if (!this.settTips) { if (!this.tipsT) this.tipsT = Date.now(); if (Date.now() - this.tipsT > 8000) this.settTips = true; }
    const html = `<b>${esc(room || this.nameLabel)}</b>${s.boat != null ? ` · batteri ${s.boat} %` : ""}${s.surface ? ` · ${s.surface} städat` : ""}<span>${esc(modeKey)}</span>`;
    assignE(this.txt, html, "html");
    if (this.phase !== "up") { const t = matters ? `${matters}.` : this.weightSpoken ? `Åkturen fortsätter. ${room}` : lampItem !== this.lampSpoken && this.lampSpoken ? `${doIt}. ${room}` : room && room !== this.roomSpoken ? room : null; this.weightSpoken = !!matters; this.lampSpoken = lampItem; if (t) this.said(t); this.roomSpoken = room; }
    const sig = `${room}|${lampItem}|${matters}`; if (sig !== this.rowSig) { this.rowSig = sig; this.showRow(); }
  }

  // en inspelning: rummet och klockslaget då, vilka tider den täcker. Inget om batteri eller läge nu
  textInsp() {
    const i = this.insp, room = this.nameOfRoom(), da = kl(new Date(i.time())), modeKey = i.modeKey(), now = Date.now(), assign = (e, t) => assignE(e, t);
    const html = `<b>${esc(room || this.nameLabel)}</b> · kl ${da}<span>${esc(`Inspelning från ${i.when}${modeKey ? ` · ${modeKey}` : ""}`)}</span>`;
    if (html !== this.txtH || !this.txt.firstChild) { this.txtH = html; this.txt.innerHTML = html; }
    assign(this.rad.querySelector("[data-a=pause]"), i.button()); assign(this.rad.querySelector(".akinsp"), `Inspelning · kl ${da}`);
    if (this.phase === "up") return;
    const t = modeKey !== this.modeSpoken ? modeKey && `${large(modeKey)}.` || (this.modeSpoken === "pausad" ? "Spelar." : "") : "";   // rummen byts fort: läs upp högst ett var 5:e sekund
    if (t) { this.said(t); this.roomT = now; } else if (room && room !== this.roomSpoken && now - (this.roomT || 0) > 5000) { if (this.roomSpoken) this.said(room); this.roomSpoken = room; this.roomT = now; }
    this.modeSpoken = modeKey; this.weightSpoken = i.pause || i.done; if (modeKey !== this.rowSig) { this.rowSig = modeKey; this.showRow(); }
  }

  // ---------- kameran ----------
  // platsen på roboten och platsen bakom, för bildens form (liggande ↔ stående)
  view() {
    const s = soft((1.35 - this.k._cam.aspect) / 0.65);   // 0 = liggande, 1 = stående
    return { turnedOn: { rear: 0.10, y: G + 0.20, tilt: blue(-0.03, -0.13, s), fov: blue(68, 78, s) }, ba: { rear: blue(0.8, 0.95, s), y: G + blue(0.5, 0.6, s), tilt: blue(-0.32, -0.3, s), fov: blue(58, 70, s) }, get fov() { return this.turnedOn.fov; } };
  }
  nowView() { const c = this.k._cam; return { p: c.position.clone(), t: c.position.clone().add(new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion).multiplyScalar(0.3)), fov: c.fov }; }
  akView() {
    const { turnedOn, ba } = this.view(), q = this.p, u = this.u, cx = Math.cos(q.v), cz = Math.sin(q.v), K = this.feeling, rear = blue(turnedOn.rear, ba.rear, u) + K.backrest * (1 - u), y = blue(turnedOn.y, ba.y, u);
    const p = new THREE.Vector3(q.x - cx * rear, y, q.z - cz * rear), a = q.v - this.peek.y - K.trailing * (1 - u), l = clamp(blue(turnedOn.tilt, ba.tilt, u) + this.peek.p, -1.2, 1.2);
    return { p, t: p.clone().add(new THREE.Vector3(Math.cos(a) * Math.cos(l), Math.sin(l), Math.sin(a) * Math.cos(l)).multiplyScalar(0.3)), fov: blue(turnedOn.fov, ba.fov, u), rollSofa: K.rollSofa * (1 - u) };
  }
  assign(v) {
    const k = this.k, c = k._cam, fresh = c.position.distanceTo(v.p) + k._controls.target.distanceTo(v.t) > 1e-4; c.position.copy(v.p); k._controls.target.copy(v.t);
    c.up.set(0, 1, 0); if (v.rollSofa) c.up.applyAxisAngle(v.t.clone().sub(v.p).normalize(), v.rollSofa);   // lutningen ligger i kamerans uppåt: kontrollerna riktar om kameran före varje bild
    c.lookAt(v.t);
    if (Math.abs(v.fov - c.fov) > 0.01) { c.fov = v.fov; c.updateProjectionMatrix(); } this.fov = v.fov; return fresh;   // bilden är redan ritad när vi räknar: en till behövs om kameran flyttats
  }

  // ---------- varje bild (fn/robotar.js tidpunkt) ----------
  step(now) {
    if (!this.id) return;
    const dt = this.latest ? Math.min(0.1, (now - this.latest) / 1000) : 0; this.latest = now; if (!this.t0) this.t0 = now;
    let more = this.follow(dt);
    this.hood.position.set(this.p.x, 0, this.p.z); this.hood.rotation.y = -this.p.v;
    if (this.phase === "downward" || this.phase === "up") { this.fly(now, dt); if (this.id) this.k._drawNow(); return; }
    if (this.gaze(dt)) more = true;
    if (this.feel(dt)) more = true;
    if (this.path()) more = true;
    if (this.phase === "ak" && this.assign(this.akView())) more = true;
    if (this.under(dt)) more = true;
    if (this.light(dt, 1)) more = true;
    this.ini.light(this.p.x, this.p.z);
    const r = this.k._roomAt(this.p.x, this.p.z); if (r && r.id !== this.roomId) this.text();
    if (more) this.k._drawNow();
  }
  // roboten: rundade hörn, rätt sida av väggarna. Svarar om något rör sig
  follow(dt) {
    if (this.insp) return this.insp.follow(dt);
    const q = this.R.modeKey(this.id), p = this.p; if (!q || !q.exact || this.toneT) return !!this.toneT;   // inget läge: stanna där vi är
    const V = this.wall, dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz);
    const jump = () => { const [x, z] = nudge(V, q.x, q.z); Object.assign(p, { x, z, vv: 0, fx: 0, fz: 0 }); if (q.angle != null) p.v = lap(q.angle); this.fixedT = 0; this.immediately = true; };
    if (this.k._withoutMotion()) { const newItem = Math.hypot(q.x - this.seen.x, q.z - this.seen.z) > 0.05; if (newItem && this.phase === "ak") { this.seen = { x: q.x, z: q.z }; this.fade(jump); } return false; }
    this.fixedT = l > FIXED_M && freePart(V, [p.x, 0.15, p.z], [q.x, 0.15, q.z]) < 1 ? this.fixedT + dt : 0;
    if (l > JUMP_M || this.fixedT > FIXED_S) { if (this.phase === "ak") this.fade(jump); else jump(); return true; }
    const fx0 = p.x, fz0 = p.z, s = 1 - Math.exp(-dt / 0.5), [x, z] = nudge(V, p.x + dx * s, p.z + dz * s);
    if (dt) { const g = 1 - Math.exp(-dt / 0.25); p.fx += ((x - p.x) / dt - p.fx) * g; p.fz += ((z - p.z) / dt - p.fz) * g; }
    p.x = x; p.z = z;
    const speed = Math.hypot(p.fx, p.fz), goal = speed > 0.05 ? Math.atan2(p.fz, p.fx) : p.v, d = lap(goal - p.v);
    p.vv = clamp(p.vv + (14 * d - 7.5 * p.vv) * dt, -1.7, 1.7); p.v = lap(p.v + p.vv * dt);
    return Math.hypot(x - fx0, z - fz0) > 1e-4 || speed > 0.01 || Math.abs(p.vv) > 0.005;
  }
  // känsla av fart: lutar in i svängen, fronten vrider sig strax före blicken och man trycks en aning bakåt när den startar. Inget vid reducerad rörelse eller bakom roboten
  feel(dt) {
    const K = this.feeling, p = this.p; if (!dt) return false;
    if (this.k._withoutMotion() || this.toneT) { const var_ = K.rollSofa || K.trailing || K.backrest; K.rollSofa = K.trailing = K.backrest = K.speed = 0; return !!var_; }
    const speed = Math.hypot(p.fx, p.fz), acc = (speed - K.speed) / dt; K.speed = speed;
    const against = (n, v, T) => { const d = v - K[n]; if (Math.abs(d) < 1e-5) { K[n] = v; return false; } K[n] += d * (1 - Math.exp(-dt / T)); return true; };
    const a = against("rollSofa", TILT * Math.tanh(p.vv * 1.2) * clamp(speed / 0.2, 0, 1), 0.35), b = against("trailing", TRAILING * Math.tanh(p.vv), 0.2), c = against("backrest", clamp(acc * 0.04, -BACKREST, BACKREST), 0.3);
    return a || b || c;
  }
  path(jump) { if (this.insp) return this.floor.show(this.insp.share()); const o = this.R.robot.get(this.id); return !!o && this.floor.draw(o, (this.R.saver.get(this.id) || {}).pkt || [], this.p, jump || this.k._withoutMotion()); }
  // möblerna ovanför: genomskinliga om kameran inte får plats, och rummet mörkare medan strålkastaren lyser som förut
  under(dt, w = 1) {   // w: 0 = översikten, 1 = på roboten
    const k = this.k, u = this.mob.step(dt, this.p, k._cam.position, this.view().turnedOn.y, k._withoutMotion() || this.immediately); this.immediately = false; this.isDark = DAMPER * this.mob.roof * w;
    if (u.swapped) this.obstacle = this.mob.isConcealed.size ? this.everything.filter((b) => !this.mob.isConcealed.has(b.n)) : this.everything;
    k._renderer.toneMappingExposure = this.expo * (1 - this.isDark); return u.more;
  }
  // titta runt: släpper man vrids blicken tillbaka framåt. Platsen bakom roboten går närmare om något är i vägen
  gaze(dt) {
    const t = this.peek, T = this.tang; let more = false;
    if (T.size) { const v = 1.7 * dt; this.turn((T.has("ArrowLeft") - T.has("ArrowRight")) * v, (T.has("ArrowUp") - T.has("ArrowDown")) * v); more = true; }
    else if (!this.ptr && (t.y || t.p)) { t.t += dt; if (t.t > 0.5) { const s = Math.exp(-dt / 0.35); t.y *= s; t.p *= s; if (Math.abs(t.y) + Math.abs(t.p) < 0.002) t.y = t.p = 0; } more = true; }
    let goal = 0;
    if (this.behind) {
      const { turnedOn, ba } = this.view(), q = this.p, c = Math.cos(q.v), s = Math.sin(q.v), a = [q.x - c * turnedOn.rear, turnedOn.y, q.z - s * turnedOn.rear], b = [q.x - c * (ba.rear + 0.12), ba.y + 0.03, q.z - s * (ba.rear + 0.12)];
      goal = clamp(freePart(this.obstacle, a, b) - 0.12, 0, 1); if (goal > 0.87) goal = 1;
    }
    if (Math.abs(goal - this.u) > 0.002) { this.u = this.k._withoutMotion() ? goal : this.u + (goal - this.u) * (1 - Math.exp(-dt / (goal < this.u ? 0.1 : 0.5))); more = true; } else this.u = goal;
    return more;
  }
  // strålkastaren. styrka 0–1 (tänds under nedstigningen)
  light(dt, strength) {
    const q = this.p, y = G + 0.09; let free = 4;
    for (const v of [-0.3, 0, 0.3]) { const c = Math.cos(q.v + v), s = Math.sin(q.v + v); free = Math.min(free, 4 * freePart(this.obstacle, [q.x + c * 0.1, y, q.z + s * 0.1], [q.x + c * 4.1, y, q.z + s * 4.1])); }
    const goal = strength * clamp((free / 1.5) ** 1.6, 0.07, 1), before = this.lj; this.lj += (goal - this.lj) * (dt ? 1 - Math.exp(-dt / 0.15) : 1);
    const c = Math.cos(q.v), s = Math.sin(q.v);
    if (this.spot) { this.spot.intensity = SPOT * this.lj / (1 - this.isDark); this.spot.position.set(q.x + c * 0.185, G + 0.08, q.z + s * 0.185);   // strax under lockets kant, annars lyser den upp roboten själv
      const m = clamp(free * 0.8, 0.45, 1.8); this.spot.target.position.set(q.x + c * m, G, q.z + s * m); }
    if (this.patch) { const L = clamp(free - 0.06, 0.1, 1.9); this.patch.position.set(q.x + c * 0.17, G + 0.012, q.z + s * 0.17); this.patch.rotation.y = -q.v; this.patch.scale.set(L, 1, L * 1.1); this.patch.material.opacity = (0.55 + 0.5 * this.isDark) * strength; }
    return Math.abs(this.lj - before) > 0.002;
  }
  // ned till roboten och upp igen: först in över den, sedan ned. Taket stängs när kameran är under det
  fly(now, dt) {
    const k = this.k, downward = this.phase === "downward", s = clamp((now - this.t0) / (downward ? DOWNWARD_MS : UP_MS), 0, 1), f = this.ini.before;
    const a = downward ? { p: f.p, t: f.t, fov: this.fov0 } : { p: f.p, t: f.t, fov: this.fov0 }, h = downward ? this.akView() : this.from, w = downward ? s : 1 - s;   // w: 0 = översikten, 1 = på roboten
    const side = soft(w / 0.8), height = soft((w - 0.08) / 0.92), q = this.p, rob = new THREE.Vector3(q.x + Math.cos(q.v) * 0.6, 0.15, q.z + Math.sin(q.v) * 0.6);
    const p = new THREE.Vector3(blue(a.p.x, h.p.x, side), blue(a.p.y, h.p.y, height), blue(a.p.z, h.p.z, side));
    const t = a.t.clone().lerp(rob, soft(w / 0.45)), b = soft((w - 0.6) / 0.4), r1 = t.sub(p).normalize(), r2 = h.t.clone().sub(h.p).normalize(), r = r1.lerp(r2, b).normalize();
    this.assign({ p, t: p.clone().addScaledVector(r, blue(Math.max(0.3, a.p.distanceTo(a.t)), 0.3, soft(w / 0.7))), fov: blue(a.fov, h.fov, soft((w - 0.35) / 0.65)) });
    this.under(dt, soft((w - 0.6) / 0.4)); this.light(0, soft((w - 0.7) / 0.3));
    if (downward && p.y < 1.9 && k._displayMode !== 0) { k._assignDisplayMode(0, true); this.ini.ceiling(true); this.ini.depth(true); }
    if (s >= 1) { if (downward) this.arrived(); else this.end(); }
  }
}
