import { ikon } from "./ikoner.js";   // PR3-14: ✕ som ikon
// Åk med roboten (PLAN-3D "Åk med roboten"): kameran sitter på dammsugaren och följer den genom huset. Startas i robotens panel (fn/robotar.js). Bara visning, inget styrs.
// - Läget kommer ur fn/robotar.js (glider mellan lästa lägen, några sekunder efter verkligheten). Här rundas hörnen, och väggarna i hus.json håller roboten på
//   rätt sida (robotens karta stämmer på ±0,3 m). Hamnar läget bakom en vägg tonas bilden över. Uteblir läget stannar kameran: den gissar aldrig vidare.
// - Roboten man ser är en egen, finare kåpa (_huv): den vanliga är gjord för att ses uppifrån och döljs under åkturen.
// - Strålkastare: riktigt ljus på Hög/Ultra, annars en ljus fläck på golvet. Dämpas nära väggar.
// - Golvet roboten har kört över är ljusare (fn/akgolv.js). Under möbler dämpas rummet, och det som saknar fri höjd blir genomskinligt (fn/akmobler.js).
// - Raden tonas bort efter 4 s (inte Kliv av) och kommer tillbaka vid tryck, mus, tangent, fokus, nytt rum och nytt läge. Den ligger kvar så länge något är fel.
// - this.insp: en sparad städning spelas upp i stället (fn/akspela.js). Då kommer läge, stråk och text därifrån.
// - Reducerad rörelse: ingen åkning, ingen lutning, bilden tonas över till varje läst läge.
import { THREE, esc, kl, tecken, duk } from "../oversikt.js";
import { Inifran } from "./inifran.js";
import { satt as sattE } from "./sprak.js";   // HX-3d3
import { Golvstrak } from "./akgolv.js";
import { Mobler } from "./akmobler.js";
import { Tidsstrak } from "./akspela.js";

const G = 0.04, RAD = 0.19;                       // golvets ovansida, så nära en vägg robotens mitt får komma
const NER_MS = 2200, UPP_MS = 1500, TON_MS = 200;
const HOPP_M = 1.5, FAST_M = 0.5, FAST_S = 0.6;   // längre hopp än så, eller fast bakom en vägg så länge: tona över
const SPOT = 7, SEN_MS = 13e3, RAD_MS = 4000;
const LUT = 2 * Math.PI / 180, SLAP = 2.5 * Math.PI / 180, RYGG = 0.012;   // störst lutning i svängar, hur långt blicken släpar efter fronten, och hur långt man trycks bakåt när den startar (m)
const DAMP = 0.5;                                 // så mycket mörkare rummet blir helt under en möbel
// lampan på fronten: färg och längd. Samma sak står i raden
const LAMPA = { stadar: [0xbfeaff, 1], hem: [0xffb52e, 0.55], vantar: [0xffffff, 0.2], fel: [0xff5a48, 0.2], klar: [0x7dffa0, 0.2] };
const klamp = (v, a, b) => Math.min(b, Math.max(a, v)), mjuk = (t) => { t = klamp(t, 0, 1); return t * t * (3 - 2 * t); };
const bla = (a, b, t) => a + (b - a) * t, varv = (d) => Math.atan2(Math.sin(d), Math.cos(d));
const stor = (t) => String(t || "").replace(/^./, (c) => c.toUpperCase());
const rent = (n) => String(n || "").replace(/\s*\(.*\)$/, "");

const CSS = `.akrad{position:absolute;top:8px;left:8px;right:8px;z-index:8;display:flex;align-items:center;gap:6px 10px;padding:6px 8px;border-radius:var(--sg-r-stor);background:rgba(15,26,51,.9);color:var(--sg-text);font-size:var(--sg-fs);box-shadow:0 2px 10px rgba(0,0,0,.35)}
  .akrad p{margin:0;flex:1 1 0;min-width:0;line-height:1.3}
  .akrad p span{display:block}
  .akrad,.akrad p,.akrad [data-a=bakom],.akrad [data-a=lugn]{transition:opacity .5s,background-color .5s,box-shadow .5s}
  .akrad.ned{background:transparent;box-shadow:none;pointer-events:none}
  .akrad.ned p,.akrad.ned [data-a=bakom]{opacity:0}
  .akrad.ned [data-a=av]{pointer-events:auto}
  .akrad button{flex:none;min-height:44px;min-width:44px;padding:0 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .akrad button[aria-pressed=true]{background:var(--sg-aktiv);border-color:var(--sg-aktiv);color:#14203f}
  .akrad :focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .akinsp{position:absolute;top:60px;left:0;padding:4px 10px;border-radius:var(--sg-r);background:rgba(15,26,51,.9);color:var(--sg-text);font-size:var(--sg-fs);opacity:0;pointer-events:none;transition:opacity .5s}
  .akrad.ned .akinsp{opacity:1}
  .akrad.ned [data-a=paus]{pointer-events:auto}
  .akrad.ned [data-a=lugn]{opacity:0}
  .akyta{position:absolute;inset:0;z-index:6;touch-action:none;cursor:grab}
  .akyta:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:-4px}
  .akyta.drar{cursor:grabbing}
  .akton{position:absolute;inset:0;z-index:7;background:#05070d;opacity:0;pointer-events:none;transition:opacity ${TON_MS}ms!important}
  .aksr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .kort.smal .akrad{top:4px;left:4px;right:4px;flex-wrap:wrap;justify-content:space-between;padding:4px 6px;font-size:var(--sg-fs)}
  .kort.smal .akrad p{order:5;flex-basis:100%}
  .kort.smal .akrad.spelar{column-gap:4px}
  .kort.smal .akrad.spelar button{padding:0 6px}
  .kort.smal .akinsp{top:56px}`;

// väggar och möbler som lådor [x1, y1, z1, x2, y2, z2] (m) ur hus.json
export function lador(d) {
  const tak = new Set((d.grupper && d.grupper.tak) || []), vg = new Set((d.grupper && d.grupper.vagg) || []), vagg = [], ovr = [];
  for (const o of d.objekt || []) {
    if (tak.has(o.n) || /^(lampa_|sno|trad_|glas)/.test(o.n)) continue;
    for (const { p = [] } of o.d || []) {
      const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let i = 0; i < p.length; i++) { const k = i % 3, v = p[i] / 100; if (v < b[k]) b[k] = v; if (v > b[k + 3]) b[k + 3] = v; }
      if (!(b[4] > G + 0.06) || b[1] > 2.3) continue;
      const w = b[3] - b[0], e = b[5] - b[2]; b.n = o.n;
      if (vg.has(o.n)) { if (Math.min(w, e) < 0.45) vagg.push(b); } else if (w * e < 6) ovr.push(b);   // sneda glas och stora markytor har en låda som säger för mycket
    }
  }
  return { vagg, ovr };
}
// hur stor del (0–1) av sträckan a→b som är fri från lådorna. En låda som a redan står i räknas inte
export function friDel(L, a, b) {
  let bast = 1;
  for (const q of L) {
    let t0 = 0, t1 = 1, inne = true;
    for (let i = 0; i < 3 && t0 <= t1; i++) {
      const d = b[i] - a[i]; if (a[i] < q[i] || a[i] > q[i + 3]) inne = false;
      if (Math.abs(d) < 1e-9) { if (a[i] < q[i] || a[i] > q[i + 3]) t1 = -1; continue; }
      const u = (q[i] - a[i]) / d, v = (q[i + 3] - a[i]) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
    }
    if (!inne && t0 <= t1 && t0 < bast) bast = t0;
  }
  return bast;
}
// håller punkten minst r från väggarna som står på golvet
export function knuff(V, x, z, r = RAD) {
  for (let n = 0; n < 3; n++) {
    let ror = false;
    for (const q of V) {
      if (q[1] > 0.3 || x < q[0] - r || x > q[3] + r || z < q[2] - r || z > q[5] + r) continue;
      const cx = klamp(x, q[0], q[3]), cz = klamp(z, q[2], q[5]), dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz);
      if (l >= r - 1e-6) continue;
      if (l > 1e-6) { x = cx + dx / l * r; z = cz + dz / l * r; } else {   // mitt i väggen: ut genom närmaste sida
        const s = [[x - q[0], q[0] - r, null], [q[3] - x, q[3] + r, null], [z - q[2], null, q[2] - r], [q[5] - z, null, q[5] + r]].sort((a, b) => a[0] - b[0])[0];
        if (s[1] != null) x = s[1]; else z = s[2];
      }
      ror = true;
    }
    if (!ror) break;
  }
  return [x, z];
}

const mat = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
// roboten sedd på nära håll. Lokalt +x är framåt. Saros: svart utan kupa. Dreame: vit med laserkupa
function huv(sort) {
  const g = new THREE.Group(), vit = sort !== "roborock", H = vit ? 0.10 : 0.08, R = 0.175, b = G + 0.008, t = G + H + 0.005; g.name = "ak_robot";
  const lack = vit ? mat(0xf0f0ec, 0.55) : mat(0x24262d, 0.45), kant = vit ? mat(0xc4c6c6, 0.4) : mat(0x6b7180, 0.35);
  const prof = [[0.001, b], [R - 0.006, b], [R, b + 0.01], [R, t - 0.016], [R - 0.004, t - 0.006], [R - 0.012, t]].map(([x, y]) => new THREE.Vector2(x, y));
  const kropp = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), kant);
  const lock = new THREE.Mesh(new THREE.CircleGeometry(R - 0.0115, 96), lack); lock.rotation.x = -Math.PI / 2; lock.position.y = t;
  const fog = new THREE.Mesh(new THREE.RingGeometry(R - 0.026, R - 0.0245, 96), kant); fog.rotation.x = -Math.PI / 2; fog.position.y = t + 0.0012;
  const lampa = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.044), new THREE.MeshBasicMaterial({ color: 0xbfeaff, toneMapped: false })); lampa.rotation.x = -Math.PI / 2; lampa.position.set(0.128, t + 0.0025, 0);
  const ram = new THREE.Mesh(new THREE.PlaneGeometry(0.014, 0.05), new THREE.MeshBasicMaterial({ color: 0x0b0d12 })); ram.rotation.x = -Math.PI / 2; ram.position.set(0.128, t + 0.0018, 0);   // mörk ram: lampan syns även på den vita roboten
  g.add(kropp, lock, fog, ram, lampa); g.userData.lampa = lampa;
  if (vit) { const ku = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.03, 48), mat(0xdcdcd8, 0.5)); ku.position.set(-0.04, t + 0.015, 0); g.add(ku); }
  return g;
}
// Låg/Medel: strålkastaren som en ljus fläck på golvet. Lokalt +x framåt, 1 m lång (skalas)
function flack() {
  const c = duk(); const x = c.getContext("2d"), im = x.createImageData(128, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
    const u = i / 127, v = (j / 127 - 0.5) * 2, b = 0.22 + 0.78 * u, s = Math.max(0, 1 - (v / b) ** 2), l = mjuk(u / 0.12) * (1 - mjuk(u)), k = (j * 128 + i) * 4;
    im.data[k] = 255; im.data[k + 1] = 208; im.data[k + 2] = 146; im.data[k + 3] = 255 * s * s * l;
  }
  x.putImageData(im, 0, 0); const t = tecken(c);
  const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0.5, 0, 0); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.renderOrder = 23; return m;
}

export class Ak {
  constructor(lager) { this.R = lager; this.k = lager.k; this.id = null; this.bakom = false; try { this.bakom = localStorage.getItem("sg_ak_vy") === "bakom"; } catch (e) { /* privat läge */ } }

  // ---------- in och ur ----------
  start(id, sort, namn, insp = null) {
    const k = this.k; let q = insp ? { exakt: true } : this.R.lage(id); if (this.id || !q || !q.exakt || !k._controls || !k._data) return false;
    if (k._gaPa || k._fotoFov) { k._meddelande(k._fotoFov ? "Avsluta fotoläget först." : "Avsluta Gå runt först."); setTimeout(() => k._meddelande(""), 3000); return false; }
    if (this.ladData !== k._data) { this.lad = lador(k._data); this.allt = this.lad.vagg.concat(this.lad.ovr); this.ladData = k._data; }
    this.id = id; this.namn = namn; this.stilla = k._utanRorelse();
    this.mob = new Mobler(k); this.vagg = this.lad.vagg.concat(this.mob.fasta); this.hinder = this.allt;
    if (insp) { q = insp.start(this, (x, z) => knuff(this.vagg, x, z)); if (!q) { this.mob.bort(); this.id = this.mob = null; return false; } } this.insp = insp;
    const [x, z] = knuff(this.vagg, q.x, q.z), v = q.vinkel ?? Math.atan2(z - k._cam.position.z, x - k._cam.position.x);
    this.p = { x, z, v, vv: 0, fx: 0, fz: 0 }; this.sedd = { x: q.x, z: q.z };
    this.titt = { y: 0, p: 0, t: 0 }; this.tang = new Set(); this.u = 0; this.fastT = 0; this.senast = 0; this.rumId = undefined; this.sagt = ""; this.lj = 0; this.kansla = { rull: 0, slap: 0, rygg: 0, fart: 0 }; this.expo = k._renderer.toneMappingExposure; this.radSig = this.lampSagt = null; this.morkt = 0; this.genast = false;
    this.fov0 = k._cam.fov; this.fov = this.fov0;
    this.ini = new Inifran(k);
    const vis = k._visning; if (vis !== 1 && !this.stilla) k._sattVisning(1, true);   // taket lyfts så att man kan åka ned genom det
    this.ini.ta({ narMin: 0.03, fov: () => this.id && this.fov }); this.ini.fore.vis = vis;
    this.huv = huv(sort); k._scen.add(this.huv);
    this.golv = insp ? new Tidsstrak(k, G + 0.0335, insp.bitar, insp.langd) : new Golvstrak(k, G + 0.0335); k._scen.add(this.golv.mesh); this.strak(); if (!insp) this.R.hamtaBilder();
    if (k._niva.punkt) { this.spot = new THREE.SpotLight(0xffe6c4, 0, 7, 0.7, 0.9, 1.6); this.spot.castShadow = false; k._scen.add(this.spot, this.spot.target); } else { this.flack = flack(); k._scen.add(this.flack); }
    this.byggUi(); this.ini.ljus(x, z, true); if (k._ram_el.getBoundingClientRect().top < 0) k._ram_el.scrollIntoView({ block: "start" });   // telefon: man kan ha rullat ned till knappen
    this.fas = this.stilla ? "tona" : "ner"; this.t0 = 0;
    if (this.stilla) this.tona(() => this.framme()); 
    this.text(); this.sag(insp ? `Inspelning av städningen ${insp.nar}. Du åker med ${namn}. ${this.rumNamn()}.` : `Du åker med ${namn}. ${this.rumNamn()}.`); k._ritaNu();
    return true;
  }
  framme() {
    this.fas = "ak"; this.ini.innertak(true); this.ini.djup(true);
    if (this.k._visning !== 0) this.k._sattVisning(0, false);
    this.fov = this.vy().fov; this.visaRad();
  }
  av() {
    if (!this.id || this.fas === "upp") return;
    if (this.fas === "tona" || this.k._utanRorelse()) { this.tona(() => this.slut()); return; }
    const k = this.k; this.fas = "upp"; this.t0 = 0; this.fran = this.nuVy(); this.ini.innertak(false); k._cam.up.set(0, 1, 0);
    k._gaPa = false; k._sattVisning(1, true); k._gaPa = true;
    this.yta.focus({ preventScroll: true }); this.rad.inert = true; k._ritaNu();
  }
  slut(tyst) {
    if (!this.id) return;
    const k = this.k, id = this.id, insp = this.insp; this.id = this.insp = null; clearTimeout(this.tonT); this.tonT = 0; if (insp) insp.bort();
    for (const m of [this.huv, this.spot, this.spot && this.spot.target, this.flack]) if (m) { k._scen.remove(m); m.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); if (m.isLight) m.dispose(); }
    this.huv = this.spot = this.flack = null;
    this.golv.bort(); this.mob.bort(); this.golv = this.mob = null; k._cam.up.set(0, 1, 0); k._renderer.toneMappingExposure = this.expo; clearTimeout(this.radT);
    for (const e of this.ui) e.remove(); this.ui = [];
    const vis = this.ini.fore.vis; this.ini.slapp(); this.ini = null;
    if (vis === 0 && !tyst && !k._utanRorelse()) { k._sattVisning(1, false); k._sattVisning(0, true); }   // taket sänks igen
    this.R.efterAk(id, tyst, !!insp); k._ritaNu();
  }
  // mörk övergång: byt medan bilden är mörk
  tona(f) {
    if (this.tonT) { this.tonF = f; return; }
    this.tonF = f; this.ton.style.opacity = 1;
    this.tonT = setTimeout(() => { this.tonT = 0; const g = this.tonF; this.tonF = null; if (!this.id) return; g(); if (this.id) { this.ton.style.opacity = 0; this.k._ritaNu(); } }, TON_MS + 20);
  }

  // ---------- gränssnittet ----------
  byggUi() {
    const k = this.k; this.ini.doljKortet(() => this.av());
    const ny = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
    const stil = ny("style"); stil.textContent = CSS;
    const yta = this.yta = ny("div", "akyta"); yta.tabIndex = 0; yta.setAttribute("role", "application");
    yta.setAttribute("aria-label", `Åker med ${this.namn}. Håll in en piltangent för att titta åt sidan, uppåt eller nedåt, släpp för att titta framåt. B byter mellan att sitta på och bakom roboten. ${this.insp ? "Mellanslag pausar och spelar. " : ""}Esc kliver av.`);
    this.ton = ny("div", "akton");
    const rad = this.rad = ny("div", this.insp ? "akrad spelar" : "akrad");
    rad.innerHTML = `<button type="button" data-a="av">${ikon("x")} Kliv av</button>${this.insp ? `<button type="button" data-a="paus">Paus</button>` : ""}<p></p>${this.insp ? `<button type="button" data-a="lugn" aria-pressed="false">Lugnare</button>` : ""}<button type="button" data-a="bakom" aria-pressed="${this.bakom}">Bakom roboten</button>${this.insp ? `<span class="akinsp" aria-hidden="true"></span>` : ""}`;
    this.txt = rad.querySelector("p"); this.sr = ny("div", "aksr"); this.sr.setAttribute("role", "status"); this.sr.setAttribute("aria-live", "polite");
    k._ram_el.append(stil, yta, this.ton, rad, this.sr); this.ui = [stil, yta, this.ton, rad, this.sr];
    rad.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.a === "av") return this.av(); if (b.dataset.a === "paus") this.pausa(); else if (b.dataset.a === "lugn") this.lugnare(b); else this.bytVy(); if (e.detail) yta.focus({ preventScroll: true }); });   // mus och finger: fokus tillbaka till bilden, så att raden kan tonas bort
    rad.addEventListener("focusin", () => this.visaRad()); rad.addEventListener("focusout", () => this.visaRad()); 
    rad.addEventListener("pointerenter", (e) => { this.musPa = e.pointerType === "mouse"; }); rad.addEventListener("pointerleave", () => { this.musPa = false; this.visaRad(); });
    const PIL = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
    const ner = (e) => {
      this.visaRad();
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return this.av(); }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (PIL.includes(e.key)) { e.preventDefault(); this.tang.add(e.key); k._ritaNu(); } else if (e.key === " " && this.insp && e.currentTarget === yta) { e.preventDefault(); if (!e.repeat) this.pausa(); } else if (e.key.toLowerCase() === "b" && !e.repeat) this.bytVy();
    };
    for (const el of [yta, rad]) { el.addEventListener("keydown", ner); el.addEventListener("keyup", (e) => this.tang.delete(e.key)); el.addEventListener("focusout", () => this.tang.clear()); }
    yta.addEventListener("pointerdown", (e) => { this.visaRad(); if (this.ptr) return; this.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { yta.setPointerCapture(e.pointerId); } catch (f) { /* redan släppt */ } yta.classList.add("drar"); });
    yta.addEventListener("pointermove", (e) => {
      if (e.movementX || e.movementY || this.ptr) this.visaRad();
      const q = this.ptr; if (!q || q.id !== e.pointerId || this.fas !== "ak") return;
      const s = this.fov * Math.PI / 180 / Math.max(200, yta.clientHeight) * 1.6;
      this.vrid((e.clientX - q.x) * s, (e.clientY - q.y) * s); q.x = e.clientX; q.y = e.clientY; k._ritaNu();
    });
    const slapp = (e) => { if (this.ptr && this.ptr.id === e.pointerId) { this.ptr = null; yta.classList.remove("drar"); k._ritaNu(); } };
    yta.addEventListener("pointerup", slapp); yta.addEventListener("pointercancel", slapp);
    this.ptr = null; this.musPa = false; yta.focus({ preventScroll: true });
  }
  vrid(dy, dp) { const t = this.titt; t.y = klamp(t.y + dy, -Math.PI, Math.PI); t.p = klamp(t.p + dp, -0.7, 0.9); t.t = 0; }
  bytVy() {
    this.bakom = !this.bakom; try { localStorage.setItem("sg_ak_vy", this.bakom ? "bakom" : "pa"); } catch (e) { /* privat läge */ }
    this.rad.querySelector("[data-a=bakom]").setAttribute("aria-pressed", String(this.bakom)); this.k._ritaNu();
  }
  pausa() { if (this.fas === "ak" && !this.tonT) this.insp.vaxla(); }
  lugnare(b) { this.insp.lugn = !this.insp.lugn; b.setAttribute("aria-pressed", String(this.insp.lugn)); this.k._ritaNu(); }
  // raden syns i 4 s till. Tonas inte bort medan den har fokus, musen är över den eller något är fel
  visaRad() {
    if (!this.id || !this.rad) return; this.rad.classList.remove("ned"); clearTimeout(this.radT);
    this.radT = setTimeout(() => { if (!this.id || this.fas !== "ak") return; if (this.viktSagt || this.ptr || this.rad.matches(":focus-within") || this.musPa) return this.visaRad(); this.rad.classList.add("ned"); }, RAD_MS);
  }
  sag(t) { if (this.sr && t !== this.sagt) { this.sagt = t; this.sr.textContent = t; } }
  rumNamn() { const r = this.k._rumVid(this.p.x, this.p.z); if (r) this.rumId = r.id; const s = r || (this.k._data.rum || []).find((x) => x.id === this.rumId); return s ? rent(s.namn) : ""; }   // i en dörröppning behålls rummet
  // raden: varje sekund (fn/robotar.js tick) och när HA skickar något nytt
  text() {
    if (!this.id || !this.txt) return;
    if (this.insp) return this.textInsp();
    const s = this.R.akInfo(this.id), rum = this.rumNamn();
    let lage = "", viktigt = "", lampa = s.st === "returning" ? "hem" : "stadar"; const gor = stor(s.beskr);
    if (!s.ror) { lage = viktigt = `${this.namn}: ${s.beskr}`; lampa = s.st === "docked" ? "klar" : s.st === "error" || s.st === "unavailable" ? "fel" : "vantar"; }
    else if (!s.exakt) lage = viktigt = s.t ? `Läget går inte att läsa. Senast känt ${s.kl}` : "Läget går inte att läsa";
    else if (Date.now() - s.t > SEN_MS) { lage = `Väntar på nytt läge, det senaste är ${Math.round((Date.now() - s.t) / 1000)} s gammalt`; viktigt = "Väntar på nytt läge"; }
    else lage = `${gor} · ${this.settTips ? "några sekunder efter" : "dra för att titta runt"}`;
    if (viktigt && s.ror) lampa = "vantar";
    const L = this.huv.userData.lampa, [farg, langd] = LAMPA[lampa]; if (this.lampa !== lampa || L.scale.y !== langd) { this.lampa = lampa; L.material.color.setHex(farg); L.scale.y = langd; this.k._ritaNu(); }
    if (!this.settTips) { if (!this.tipsT) this.tipsT = Date.now(); if (Date.now() - this.tipsT > 8000) this.settTips = true; }
    const html = `<b>${esc(rum || this.namn)}</b>${s.bat != null ? ` · batteri ${s.bat} %` : ""}${s.yta ? ` · ${s.yta} städat` : ""}<span>${esc(lage)}</span>`;
    sattE(this.txt, html, "html");
    if (this.fas !== "upp") { const t = viktigt ? `${viktigt}.` : this.viktSagt ? `Åkturen fortsätter. ${rum}` : lampa !== this.lampSagt && this.lampSagt ? `${gor}. ${rum}` : rum && rum !== this.rumSagt ? rum : null; this.viktSagt = !!viktigt; this.lampSagt = lampa; if (t) this.sag(t); this.rumSagt = rum; }
    const sig = `${rum}|${lampa}|${viktigt}`; if (sig !== this.radSig) { this.radSig = sig; this.visaRad(); }
  }

  // en inspelning: rummet och klockslaget då, vilka tider den täcker. Inget om batteri eller läge nu
  textInsp() {
    const i = this.insp, rum = this.rumNamn(), da = kl(new Date(i.tid())), lage = i.lage(), nu = Date.now(), satt = (e, t) => sattE(e, t);
    const html = `<b>${esc(rum || this.namn)}</b> · kl ${da}<span>${esc(`Inspelning från ${i.nar}${lage ? ` · ${lage}` : ""}`)}</span>`;
    if (html !== this.txtH || !this.txt.firstChild) { this.txtH = html; this.txt.innerHTML = html; }
    satt(this.rad.querySelector("[data-a=paus]"), i.knapp()); satt(this.rad.querySelector(".akinsp"), `Inspelning · kl ${da}`);
    if (this.fas === "upp") return;
    const t = lage !== this.lageSagt ? lage && `${stor(lage)}.` || (this.lageSagt === "pausad" ? "Spelar." : "") : "";   // rummen byts fort: läs upp högst ett var 5:e sekund
    if (t) { this.sag(t); this.rumT = nu; } else if (rum && rum !== this.rumSagt && nu - (this.rumT || 0) > 5000) { if (this.rumSagt) this.sag(rum); this.rumSagt = rum; this.rumT = nu; }
    this.lageSagt = lage; this.viktSagt = i.paus || i.klar; if (lage !== this.radSig) { this.radSig = lage; this.visaRad(); }
  }

  // ---------- kameran ----------
  // platsen på roboten och platsen bakom, för bildens form (liggande ↔ stående)
  vy() {
    const s = mjuk((1.35 - this.k._cam.aspect) / 0.65);   // 0 = liggande, 1 = stående
    return { pa: { bak: 0.10, y: G + 0.20, lut: bla(-0.03, -0.13, s), fov: bla(68, 78, s) }, ba: { bak: bla(0.8, 0.95, s), y: G + bla(0.5, 0.6, s), lut: bla(-0.32, -0.3, s), fov: bla(58, 70, s) }, get fov() { return this.pa.fov; } };
  }
  nuVy() { const c = this.k._cam; return { p: c.position.clone(), t: c.position.clone().add(new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion).multiplyScalar(0.3)), fov: c.fov }; }
  akVy() {
    const { pa, ba } = this.vy(), q = this.p, u = this.u, cx = Math.cos(q.v), cz = Math.sin(q.v), K = this.kansla, bak = bla(pa.bak, ba.bak, u) + K.rygg * (1 - u), y = bla(pa.y, ba.y, u);
    const p = new THREE.Vector3(q.x - cx * bak, y, q.z - cz * bak), a = q.v - this.titt.y - K.slap * (1 - u), l = klamp(bla(pa.lut, ba.lut, u) + this.titt.p, -1.2, 1.2);
    return { p, t: p.clone().add(new THREE.Vector3(Math.cos(a) * Math.cos(l), Math.sin(l), Math.sin(a) * Math.cos(l)).multiplyScalar(0.3)), fov: bla(pa.fov, ba.fov, u), rull: K.rull * (1 - u) };
  }
  satt(v) {
    const k = this.k, c = k._cam, ny = c.position.distanceTo(v.p) + k._controls.target.distanceTo(v.t) > 1e-4; c.position.copy(v.p); k._controls.target.copy(v.t);
    c.up.set(0, 1, 0); if (v.rull) c.up.applyAxisAngle(v.t.clone().sub(v.p).normalize(), v.rull);   // lutningen ligger i kamerans uppåt: kontrollerna riktar om kameran före varje bild
    c.lookAt(v.t);
    if (Math.abs(v.fov - c.fov) > 0.01) { c.fov = v.fov; c.updateProjectionMatrix(); } this.fov = v.fov; return ny;   // bilden är redan ritad när vi räknar: en till behövs om kameran flyttats
  }

  // ---------- varje bild (fn/robotar.js tidpunkt) ----------
  steg(nu) {
    if (!this.id) return;
    const dt = this.senast ? Math.min(0.1, (nu - this.senast) / 1000) : 0; this.senast = nu; if (!this.t0) this.t0 = nu;
    let mer = this.folj(dt);
    this.huv.position.set(this.p.x, 0, this.p.z); this.huv.rotation.y = -this.p.v;
    if (this.fas === "ner" || this.fas === "upp") { this.flyg(nu, dt); if (this.id) this.k._ritaNu(); return; }
    if (this.blick(dt)) mer = true;
    if (this.kann(dt)) mer = true;
    if (this.strak()) mer = true;
    if (this.fas === "ak" && this.satt(this.akVy())) mer = true;
    if (this.under(dt)) mer = true;
    if (this.ljus(dt, 1)) mer = true;
    this.ini.ljus(this.p.x, this.p.z);
    const r = this.k._rumVid(this.p.x, this.p.z); if (r && r.id !== this.rumId) this.text();
    if (mer) this.k._ritaNu();
  }
  // roboten: rundade hörn, rätt sida av väggarna. Svarar om något rör sig
  folj(dt) {
    if (this.insp) return this.insp.folj(dt);
    const q = this.R.lage(this.id), p = this.p; if (!q || !q.exakt || this.tonT) return !!this.tonT;   // inget läge: stanna där vi är
    const V = this.vagg, dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz);
    const hopp = () => { const [x, z] = knuff(V, q.x, q.z); Object.assign(p, { x, z, vv: 0, fx: 0, fz: 0 }); if (q.vinkel != null) p.v = varv(q.vinkel); this.fastT = 0; this.genast = true; };
    if (this.k._utanRorelse()) { const nytt = Math.hypot(q.x - this.sedd.x, q.z - this.sedd.z) > 0.05; if (nytt && this.fas === "ak") { this.sedd = { x: q.x, z: q.z }; this.tona(hopp); } return false; }
    this.fastT = l > FAST_M && friDel(V, [p.x, 0.15, p.z], [q.x, 0.15, q.z]) < 1 ? this.fastT + dt : 0;
    if (l > HOPP_M || this.fastT > FAST_S) { if (this.fas === "ak") this.tona(hopp); else hopp(); return true; }
    const fx0 = p.x, fz0 = p.z, s = 1 - Math.exp(-dt / 0.5), [x, z] = knuff(V, p.x + dx * s, p.z + dz * s);
    if (dt) { const g = 1 - Math.exp(-dt / 0.25); p.fx += ((x - p.x) / dt - p.fx) * g; p.fz += ((z - p.z) / dt - p.fz) * g; }
    p.x = x; p.z = z;
    const fart = Math.hypot(p.fx, p.fz), mal = fart > 0.05 ? Math.atan2(p.fz, p.fx) : p.v, d = varv(mal - p.v);
    p.vv = klamp(p.vv + (14 * d - 7.5 * p.vv) * dt, -1.7, 1.7); p.v = varv(p.v + p.vv * dt);
    return Math.hypot(x - fx0, z - fz0) > 1e-4 || fart > 0.01 || Math.abs(p.vv) > 0.005;
  }
  // känsla av fart: lutar in i svängen, fronten vrider sig strax före blicken och man trycks en aning bakåt när den startar. Inget vid reducerad rörelse eller bakom roboten
  kann(dt) {
    const K = this.kansla, p = this.p; if (!dt) return false;
    if (this.k._utanRorelse() || this.tonT) { const var_ = K.rull || K.slap || K.rygg; K.rull = K.slap = K.rygg = K.fart = 0; return !!var_; }
    const fart = Math.hypot(p.fx, p.fz), acc = (fart - K.fart) / dt; K.fart = fart;
    const mot = (n, v, T) => { const d = v - K[n]; if (Math.abs(d) < 1e-5) { K[n] = v; return false; } K[n] += d * (1 - Math.exp(-dt / T)); return true; };
    const a = mot("rull", LUT * Math.tanh(p.vv * 1.2) * klamp(fart / 0.2, 0, 1), 0.35), b = mot("slap", SLAP * Math.tanh(p.vv), 0.2), c = mot("rygg", klamp(acc * 0.04, -RYGG, RYGG), 0.3);
    return a || b || c;
  }
  strak(hopp) { if (this.insp) return this.golv.visa(this.insp.andel()); const o = this.R.robot.get(this.id); return !!o && this.golv.rita(o, (this.R.spar.get(this.id) || {}).pkt || [], this.p, hopp || this.k._utanRorelse()); }
  // möblerna ovanför: genomskinliga om kameran inte får plats, och rummet mörkare medan strålkastaren lyser som förut
  under(dt, w = 1) {   // w: 0 = översikten, 1 = på roboten
    const k = this.k, u = this.mob.steg(dt, this.p, k._cam.position, this.vy().pa.y, k._utanRorelse() || this.genast); this.genast = false; this.morkt = DAMP * this.mob.tak * w;
    if (u.bytt) this.hinder = this.mob.goms.size ? this.allt.filter((b) => !this.mob.goms.has(b.n)) : this.allt;
    k._renderer.toneMappingExposure = this.expo * (1 - this.morkt); return u.mer;
  }
  // titta runt: släpper man vrids blicken tillbaka framåt. Platsen bakom roboten går närmare om något är i vägen
  blick(dt) {
    const t = this.titt, T = this.tang; let mer = false;
    if (T.size) { const v = 1.7 * dt; this.vrid((T.has("ArrowLeft") - T.has("ArrowRight")) * v, (T.has("ArrowUp") - T.has("ArrowDown")) * v); mer = true; }
    else if (!this.ptr && (t.y || t.p)) { t.t += dt; if (t.t > 0.5) { const s = Math.exp(-dt / 0.35); t.y *= s; t.p *= s; if (Math.abs(t.y) + Math.abs(t.p) < 0.002) t.y = t.p = 0; } mer = true; }
    let mal = 0;
    if (this.bakom) {
      const { pa, ba } = this.vy(), q = this.p, c = Math.cos(q.v), s = Math.sin(q.v), a = [q.x - c * pa.bak, pa.y, q.z - s * pa.bak], b = [q.x - c * (ba.bak + 0.12), ba.y + 0.03, q.z - s * (ba.bak + 0.12)];
      mal = klamp(friDel(this.hinder, a, b) - 0.12, 0, 1); if (mal > 0.87) mal = 1;
    }
    if (Math.abs(mal - this.u) > 0.002) { this.u = this.k._utanRorelse() ? mal : this.u + (mal - this.u) * (1 - Math.exp(-dt / (mal < this.u ? 0.1 : 0.5))); mer = true; } else this.u = mal;
    return mer;
  }
  // strålkastaren. styrka 0–1 (tänds under nedstigningen)
  ljus(dt, styrka) {
    const q = this.p, y = G + 0.09; let fri = 4;
    for (const v of [-0.3, 0, 0.3]) { const c = Math.cos(q.v + v), s = Math.sin(q.v + v); fri = Math.min(fri, 4 * friDel(this.hinder, [q.x + c * 0.1, y, q.z + s * 0.1], [q.x + c * 4.1, y, q.z + s * 4.1])); }
    const mal = styrka * klamp((fri / 1.5) ** 1.6, 0.07, 1), fore = this.lj; this.lj += (mal - this.lj) * (dt ? 1 - Math.exp(-dt / 0.15) : 1);
    const c = Math.cos(q.v), s = Math.sin(q.v);
    if (this.spot) { this.spot.intensity = SPOT * this.lj / (1 - this.morkt); this.spot.position.set(q.x + c * 0.185, G + 0.08, q.z + s * 0.185);   // strax under lockets kant, annars lyser den upp roboten själv
      const m = klamp(fri * 0.8, 0.45, 1.8); this.spot.target.position.set(q.x + c * m, G, q.z + s * m); }
    if (this.flack) { const L = klamp(fri - 0.06, 0.1, 1.9); this.flack.position.set(q.x + c * 0.17, G + 0.012, q.z + s * 0.17); this.flack.rotation.y = -q.v; this.flack.scale.set(L, 1, L * 1.1); this.flack.material.opacity = (0.55 + 0.5 * this.morkt) * styrka; }
    return Math.abs(this.lj - fore) > 0.002;
  }
  // ned till roboten och upp igen: först in över den, sedan ned. Taket stängs när kameran är under det
  flyg(nu, dt) {
    const k = this.k, ner = this.fas === "ner", s = klamp((nu - this.t0) / (ner ? NER_MS : UPP_MS), 0, 1), f = this.ini.fore;
    const a = ner ? { p: f.p, t: f.t, fov: this.fov0 } : { p: f.p, t: f.t, fov: this.fov0 }, h = ner ? this.akVy() : this.fran, w = ner ? s : 1 - s;   // w: 0 = översikten, 1 = på roboten
    const sida = mjuk(w / 0.8), hojd = mjuk((w - 0.08) / 0.92), q = this.p, rob = new THREE.Vector3(q.x + Math.cos(q.v) * 0.6, 0.15, q.z + Math.sin(q.v) * 0.6);
    const p = new THREE.Vector3(bla(a.p.x, h.p.x, sida), bla(a.p.y, h.p.y, hojd), bla(a.p.z, h.p.z, sida));
    const t = a.t.clone().lerp(rob, mjuk(w / 0.45)), b = mjuk((w - 0.6) / 0.4), r1 = t.sub(p).normalize(), r2 = h.t.clone().sub(h.p).normalize(), r = r1.lerp(r2, b).normalize();
    this.satt({ p, t: p.clone().addScaledVector(r, bla(Math.max(0.3, a.p.distanceTo(a.t)), 0.3, mjuk(w / 0.7))), fov: bla(a.fov, h.fov, mjuk((w - 0.35) / 0.65)) });
    this.under(dt, mjuk((w - 0.6) / 0.4)); this.ljus(0, mjuk((w - 0.7) / 0.3));
    if (ner && p.y < 1.9 && k._visning !== 0) { k._sattVisning(0, true); this.ini.innertak(true); this.ini.djup(true); }
    if (s >= 1) { if (ner) this.framme(); else this.slut(); }
  }
}
