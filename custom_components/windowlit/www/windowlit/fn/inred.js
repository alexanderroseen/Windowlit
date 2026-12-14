// #29a Inred (GENOMGANG #29): dra föremålet direkt i 3D, dra i hörn/kanter för storlek med måtten synliga, snäpp mot vägg och en
// vy rakt uppifrån. Används av fn/foremal.js (this.m = modulen med utkastet); inget sparas här – allt ändrar bara utkastet.
// - Handtagen är vanliga element ovanpå bilden (44 px tryckyta, samma storlek oavsett avstånd). De är dolda för skärmläsare:
//   samma sak görs med siffrorna, pilarna, vridningen och "Mot närmaste vägg" i panelen.
// - Väggarna läses ur modellens trianglar, så snedställda väggar, ritade hus och importerade hus fungerar också (ett vägg-
//   nät per vägg; är alla ytterväggar ett enda nät kan insidan sakna snäpp – då gäller siffror och pilar).
// - Vyn uppifrån: kameran låses rakt ned (dra = flytta vyn). k._fmVy = vyn före, k._fmUpp = låst nu, k._fmUppVal = användarens val;
//   de ligger på kortet eftersom modulen startas om när huset byggs om efter Spara.
import { THREE } from "../oversikt.js";
import { satt } from "./sprak.js";   // HX-3d3
import { TYPER } from "./byggsats.js";
import { hornMatt, hornNara, hornVarld } from "./lampbojd.js";   // LM-12

const HALV = 44;            // px: minsta avstånd från mitten till ett handtag (handtagen överlappar aldrig varandra eller mitten)
const KANT_MIN = 132;       // px: kanthandtag visas bara när kanten är så lång att tre handtag får plats
const DRA_PX = { mouse: 4, pen: 6, touch: 8 };   // som valj.js: ett finger som darrar räknas som håll
const SNAPP_MIN = 0.1, SNAPP_PX = 14, SNAPP_MAX = 0.25;
const POL_UPP = 0.0012, POL_SLAPP = 0.15, POL_SNED = 0.75;
const RUND = new Set(["lampa", "pendel", "plafond", "vaxt"]);   // formerna är runda: bredd och djup följs åt
const EJ_VAGG = /^(fonster|altandorr|dorr|ytterdorr|garageport|glas)/;
const klamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const INRED_CSS = `.inr{position:absolute;inset:0;overflow:hidden;pointer-events:none}
  .inr[hidden],.inrbar[hidden],.inrh[hidden],.inrm[hidden]{display:none}
  .inr svg{position:absolute;inset:0;width:100%;height:100%}
  .inrh{position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;pointer-events:auto;touch-action:none;display:grid;place-items:center}
  .inrh::before{content:"";box-sizing:border-box;width:20px;height:20px;border-radius:50%;background:var(--sg-aktiv);border:3px solid var(--sg-aktiv-text);box-shadow:0 0 0 1.5px #fff}
  .inrh.kant::before{width:26px;height:12px;border-radius:6px;transform:rotate(var(--v,0deg))}
  .inrh.tar::before{background:#fff}
  .inrm{position:absolute;left:0;top:0;padding:2px 8px;border-radius:var(--sg-r);background:var(--sg-aktiv-text);color:var(--sg-text);border:1px solid var(--sg-aktiv);font-size:var(--sg-fs);font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}
  .inrbar{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:2;width:max-content;max-width:calc(100% - 12px);box-sizing:border-box;padding:6px;border-radius:var(--sg-r-stor);background:var(--sg-yta);border:1px solid var(--sg-kant-yta);color:var(--sg-text);font-size:var(--sg-fs)}
  .inrbar p{margin:0 4px 6px;line-height:1.3;max-width:34em}
  .inrbar p:empty{display:none}
  .inrbar div{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
  .inrbar button{min-height:44px;min-width:44px;padding:0 10px;font:inherit;color:var(--sg-text);cursor:pointer;border-radius:var(--sg-r);border:1px solid var(--sg-kant-yta);background:rgba(255,255,255,.06)}
  .inrbar button:disabled{opacity:.55;cursor:default}
  .inrbar button.hu{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv);font-weight:700}
  .inrbar button[aria-pressed="true"]{background:#3a3420;border:2px solid var(--sg-aktiv)}
  .inrbar button:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .kort.smal.inred .topp{display:none}
  .angra:not([hidden])~.inrbar,.tidmarke:not([hidden])~.inrbar{bottom:68px}`;

// ---------- ren geometri (meter) ----------
export const axlar = (rikt) => { const v = ((rikt || 0) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v); return { ax: [c, -s], az: [s, c] }; };   // bredd- och djupaxeln i planet (x, z), som byggObjekt

// väggytorna i planet: { a: [x, z], b: [x, z], n: utåt från väggen [x, z], y1, y2 }
export function vaggYtor(d) {
  if (!d) return [];
  if (d._inrVagg) return d._inrVagg;
  const vagg = new Set((d.grupper && d.grupper.vagg) || []), ut = [];
  for (const o of d.objekt || []) {
    if (!vagg.has(o.n) || EJ_VAGG.test(o.n)) continue;
    for (const del of o.d || []) {
      const p = del.p || [], ix = del.i || [], n = p.length / 3; if (!n) continue;
      let mx = 0, mz = 0; for (let i = 0; i < p.length; i += 3) { mx += p[i]; mz += p[i + 2]; } mx /= n; mz /= n;
      const linjer = new Map();
      for (let i = 0; i + 2 < ix.length; i += 3) {
        const [A, B, C] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3];
        const ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2];
        let nx = uy * vz - uz * vy, nz = ux * vy - uy * vx; const ny = uz * vx - ux * vz, l = Math.hypot(nx, nz);
        if (l < 1e-6 || Math.abs(ny) > l * 0.2) continue;
        nx /= l; nz /= l;
        if ((p[A] - mx) * nx + (p[A + 2] - mz) * nz < 0) { nx = -nx; nz = -nz; }   // lindningen är inte alltid utåt: bort från väggens mitt
        const off = p[A] * nx + p[A + 2] * nz, nyckel = `${Math.round(nx * 200)},${Math.round(nz * 200)},${Math.round(off * 2)}`;
        const L = linjer.get(nyckel) || { nx, nz, off, t1: Infinity, t2: -Infinity, y1: Infinity, y2: -Infinity };
        for (const q of [A, B, C]) { const t = -p[q] * nz + p[q + 2] * nx; L.t1 = Math.min(L.t1, t); L.t2 = Math.max(L.t2, t); L.y1 = Math.min(L.y1, p[q + 1]); L.y2 = Math.max(L.y2, p[q + 1]); }
        linjer.set(nyckel, L);
      }
      for (const L of linjer.values()) {
        if (L.t2 - L.t1 < 20) continue;   // ändar, stolpar och foder
        const q = (t) => [(L.off * L.nx - t * L.nz) / 100, (L.off * L.nz + t * L.nx) / 100];
        ut.push({ a: q(L.t1), b: q(L.t2), n: [L.nx, L.nz], y1: L.y1 / 100, y2: L.y2 / 100 });
      }
    }
  }
  Object.defineProperty(d, "_inrVagg", { value: ut, enumerable: false });
  return ut;
}

// närmaste vägg per axel för föremålets sidor. u: {x, z, rikt, b, d, y1} (m); sidor: [["b"|"d", ±1]]. -> { b?: {s, g}, d?: {s, g} }, g = meter till väggen (utåt +)
export function vaggSnapp(ytor, u, sidor, trosk) {
  const { ax, az } = axlar(u.rikt), ut = {};
  for (const [axel, s] of sidor) {
    const n = axel === "b" ? [ax[0] * s, ax[1] * s] : [az[0] * s, az[1] * s], t = axel === "b" ? az : ax, h = (axel === "b" ? u.b : u.d) / 2, ht = (axel === "b" ? u.d : u.b) / 2;
    for (const v of ytor) {
      if (n[0] * v.n[0] + n[1] * v.n[1] > -0.9995) continue;   // sidan ska vara parallell med väggen (inom knappt 2°) och vänd mot den
      if (v.y1 > u.y1 + 0.3 || v.y2 < u.y1 + 0.02) continue;    // över dörrar, under föremålet
      const g = (v.a[0] - u.x) * n[0] + (v.a[1] - u.z) * n[1] - h;
      if (Math.abs(g) > trosk || (ut[axel] && Math.abs(ut[axel].g) <= Math.abs(g))) continue;
      const ta = (v.a[0] - u.x) * t[0] + (v.a[1] - u.z) * t[1], tb = (v.b[0] - u.x) * t[0] + (v.b[1] - u.z) * t[1];
      if (Math.min(Math.max(ta, tb), ht) - Math.max(Math.min(ta, tb), -ht) < Math.min(0.05, ht)) continue;   // väggen ligger inte framför sidan
      ut[axel] = { s, g };
    }
  }
  return ut;
}

// ny storlek när handtaget (hx, hz) dras till (px, pz): motsatta sidan står stilla. fore: {x, z, rikt, b, d} (m) -> {x, z, b, d}
export function nyStorlek(fore, hx, hz, px, pz, rund, max = 20) {
  const { ax, az } = axlar(fore.rikt), min = (v) => Math.min(0.1, v), runda = (v) => (v >= 0.4 ? Math.round(v * 20) / 20 : Math.round(v * 100) / 100);
  const ox = fore.x - (hx * ax[0] * fore.b + hz * az[0] * fore.d) / 2, oz = fore.z - (hx * ax[1] * fore.b + hz * az[1] * fore.d) / 2;
  let b = hx ? klamp(runda(hx * ((px - ox) * ax[0] + (pz - oz) * ax[1])), min(fore.b), max) : fore.b;
  let d = hz ? klamp(runda(hz * ((px - ox) * az[0] + (pz - oz) * az[1])), min(fore.d), 20) : fore.d;
  if (rund) b = d = Math.max(b, d);
  return { b, d, x: ox + (hx * ax[0] * b + hz * az[0] * d) / 2, z: oz + (hx * ax[1] * b + hz * az[1] * d) / 2 };
}

const HANDTAG = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]];
const cm = (v) => `${Math.round(v * 100)} cm`;

export class Inred {
  constructor(m) {
    this.m = m; this.k = m.k; this.drag = null; this.snappad = null; this.text = "";
    const ram = this.k._ram_el, el = document.createElement("div"), bar = document.createElement("div");
    el.className = "inr"; el.hidden = true; el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<svg><polygon fill="none" stroke="#14171f" stroke-width="4" stroke-linejoin="round"/><polygon fill="none" stroke="#ffd27a" stroke-width="2" stroke-linejoin="round"/><path fill="none" stroke="#14171f" stroke-width="10" stroke-linecap="round"/><path fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>`
      + HANDTAG.map(([x, z], i) => `<div class="inrh${x && z ? "" : " kant"}" data-i="${i}"></div>`).join("") + `<div class="inrm" data-a="b"></div><div class="inrm" data-a="d"></div>`;
    bar.className = "inrbar"; bar.hidden = true; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Inred");
    bar.innerHTML = `<p aria-hidden="true"></p><div></div>`;
    this.k._canvas.after(el); ram.append(bar);
    this.el = el; this.bar = bar; this.poly = [...el.querySelectorAll("polygon")]; this.linje = [...el.querySelectorAll("path")];
    this.h = [...el.querySelectorAll(".inrh")]; this.lb = el.querySelector("[data-a=b]"); this.ld = el.querySelector("[data-a=d]");
    for (const h of this.h) {
      h.addEventListener("pointerdown", (e) => {
        if (this.klarFlyg() || this.drag || this.nyp) { e.preventDefault(); this.tvaFingrar(e); return; }
        if (!this.fri(e)) return; const [x, z] = HANDTAG[+h.dataset.i]; this.borjaDra(e, h, x, z);
      });
      h.addEventListener("wheel", (e) => { e.preventDefault(); this.k._canvas.dispatchEvent(new WheelEvent("wheel", e)); }, { passive: false });   // zooma även med musen över ett handtag
    }
    bar.addEventListener("click", (e) => m.klick(e));
    bar.addEventListener("keydown", (e) => { if (e.key === "Escape" && m.pa) { e.stopPropagation(); e.preventDefault(); m.esc(); } });
    this.avbrytL = null;
  }
  riv() { this.lyssna(false); this.slut(null, true); this.k._kort.classList.remove("inred"); this.el.remove(); this.bar.remove(); }

  // verktyget på/av: lyssna på bilden (före OrbitControls, som Placera-läget)
  lyssna(pa) {
    const c = this.k._canvas;
    if (this.avbrytL) { this.avbrytL.abort(); this.avbrytL = null; }
    if (this.nyp) this.nyp.slut(true);
    if (!pa) { this.el.hidden = true; return; }
    this.avbrytL = new AbortController(); this.efterGa = false;
    const o = { capture: true, signal: this.avbrytL.signal };
    c.addEventListener("pointerdown", (e) => {
      if (this.klarFlyg()) { e.stopImmediatePropagation(); return; }   // tryck mitt i inflygningen: hoppa till slutet i stället för att fastna halvvägs
      if (this.drag || this.nyp) { e.stopImmediatePropagation(); this.tvaFingrar(e); return; }
      if (!this.fri(e) || !this.traffar(e)) return;
      this.borjaDra(e, c, 0, 0);
    }, o);
    c.addEventListener("pointermove", (e) => {
      if (this.drag || e.pointerType !== "mouse" || e.buttons || !this.aktiv()) return;
      if (this.traffar(e)) { e.stopImmediatePropagation(); c.style.cursor = "move"; this.over = true; }
      else if (this.over) { c.style.cursor = ""; this.over = false; }
    }, o);
    c.addEventListener("wheel", () => { this.klarFlyg(); }, Object.assign({ passive: true }, o));
    c.addEventListener("keydown", (e) => {
      const m = this.m; if (e.ctrlKey || e.metaKey || e.altKey || this.k._gaPa || this.k._tryckKrok !== m.krok) return;   // ett annat verktyg (Egna ytor, Planera) äger trycken och Esc
      this.klarFlyg();
      if (e.key === "Escape") { e.stopImmediatePropagation(); e.preventDefault(); return m.esc(); }
      const r = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      if (r && m.hornEd) { e.stopImmediatePropagation(); e.preventDefault(); return m.hornEd._slingSteg(r[0] ? (r[0] > 0 ? "fram" : "bak") : r[1] > 0 ? "hoger" : "vanster"); }
      if (!r || !this.aktiv()) return;
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.shiftKey && r[1]) m.vrid(r[1] < 0 ? 15 : -15); else m.flytta(...r);
    }, o);
  }
  get snappa() { return !this.k._snappAv; }   // samma val som i Placera (fn/valj.js)
  aktiv() { const m = this.m; return !!(m.pa && m.utkast && m.utkast.typ && !m.last() && !m.sparar && !m.hornEd && !this.k._gaPa && this.k._tryckKrok === m.krok); }
  fri(e) { return !this.drag && this.aktiv() && (e.pointerType !== "mouse" || e.button === 0) && e.isPrimary !== false && !this.k._kam; }

  // ---------- mått och projektion ----------
  matt() {   // utkastets mått i meter och höjderna (taklampor hänger: botten = tak − nedhäng); modellens möbel (#29a2): lådan runt den
    const u = this.m.utkast, H = u.horn && hornMatt(u.horn), [b, d, h] = H ? [H[0] + u.m[1] / 100, H[2] + u.m[1] / 100, H[1] + u.m[2] / 100] : u.m.map((v) => v / 100), tak = (this.k._data && this.k._data.takhojd) || 2.5, t = TYPER[u.typ], hang = !!t && t.lage === "tak";
    const y1 = hang ? u.y + tak - h : u.y;
    return { x: u.x, z: u.z, rikt: u.rikt, b, d, h, y1, y2: y1 + h, rund: !!t && (RUND.has(t.mall) || !!t.rund), modell: !t || (!!t.lm && (!!H || !this.m.lampLang(u))), lang: !H && this.m.lampLang(u) };   // lang: avlång lampa, bara längden dras
  }
  hojd(q) { return this.k._fmUpp ? q.y2 : q.y1; }   // uppifrån syns överkanten, snett framifrån står ramen på golvet
  rutan() { const r = this.k._canvas.getBoundingClientRect(); return r; }
  stralen(e) {
    const k = this.k, r = this.rutan(); k._ray = k._ray || new THREE.Raycaster();
    k._ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), k._cam);
    return k._ray;
  }
  punkt(e, y) { return this.stralen(e).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3()); }
  skarm(x, y, z) {   // -> [px, py] i bilden eller null (bakom kameran)
    const v = new THREE.Vector3(x, y, z).project(this.k._cam), w = this.rw, h = this.rh;
    return v.z > 1 || v.z < -1 ? null : [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
  }
  traffar(e, last) {   // last: även en låst möbel (menyn)
    if (last && this.m.last() && this.m.forh) { const t = this.stralen(e).intersectObject(this.m.forh, true)[0]; return t ? t.point : null; }
    return this.traffar0(e);
  }
  traffar0(e) {   // utkastet (även under ett bord), eller inom 22 px från mitten för små saker
    const m = this.m; if (!this.aktiv() || !m.forh) return null;
    const t = this.stralen(e).intersectObject(m.forh, true)[0];
    if (t) return t.point;
    const r = this.rutan(), q = this.matt(); this.rw = r.width; this.rh = r.height;
    if (m.utkast.horn) { const n = hornNara(hornVarld(m.utkast), (...p) => this.skarm(...p), e.clientX - r.left, e.clientY - r.top); return n.a < 22 ? new THREE.Vector3(...n.v) : null; }
    const c = this.skarm(q.x, this.hojd(q), q.z);
    return c && Math.hypot(c[0] - (e.clientX - r.left), c[1] - (e.clientY - r.top)) < 22 ? new THREE.Vector3(q.x, this.hojd(q), q.z) : null;
  }

  klarFlyg() {   // egen inflygning pågår: ställ kameran i slutläget nu
    const k = this.k; if (!k._kam || k._kam !== this.kam) return false;
    k._kam.steg(1); k._kam = null; k._controls.update(); k._cam.updateMatrixWorld(); k._ritaNu(); return true;
  }
  // ett andra finger medan man drar: man ville nypa. Dragningen ångras och vyn zoomas och flyttas med fingrarna (OrbitControls såg
  // aldrig det första fingret). Behövs när en stor matta fyller bilden.
  tvaFingrar(e) {
    const d = this.drag, k = this.k; if (!d || e.pointerType !== "touch" || e.pointerId === d.id) return;
    const a = { id: d.id, x: d.nx, y: d.ny }; this.slut(null, true);
    this.nyp = k._pekTva(a, { id: e.pointerId, x: e.clientX, y: e.clientY }, this.m.utkast.y || 0, () => { this.nyp = null; });   // vrid, eller nyp och panorera (fn/pek.js)
  }

  // ---------- dra ----------
  borjaDra(e, el, hx, hz) {
    const u = this.m.utkast, q = this.matt(), y = hx || hz ? this.hojd(q) : this.traffar(e).y, p = this.punkt(e, y); if (!p) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const { ax, az } = axlar(q.rikt), gx = q.x + (hx * ax[0] * q.b + hz * az[0] * q.d) / 2 - p.x, gz = q.z + (hx * ax[1] * q.b + hz * az[1] * q.d) / 2 - p.z;
    const ac = new AbortController(), o = { signal: ac.signal, capture: true };
    this.drag = { id: e.pointerId, el, hx, hz, y, gx, gz, q, sx: e.clientX, sy: e.clientY, nx: e.clientX, ny: e.clientY, igang: false, e: null, raf: 0, ac, fore: { x: u.x, z: u.z, y: u.y, pa: u.pa, m: u.m.slice() } };
    try { el.setPointerCapture(e.pointerId); } catch (x) {}
    if (el !== this.k._canvas) el.classList.add("tar");
    if (el === this.k._canvas) { const d = this.drag; this.k._pekHall(e, () => this.drag === d && !d.igang, () => this.slut(null, true)); }
    el.addEventListener("pointermove", (ev) => {
      const d = this.drag; if (!d) return; ev.stopImmediatePropagation(); if (ev.pointerId !== d.id) return;
      d.nx = ev.clientX; d.ny = ev.clientY;
      if (!d.igang && Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < (DRA_PX[ev.pointerType] || 4)) return;   // ett tryck flyttar ingenting
      d.igang = true; d.e = { clientX: ev.clientX, clientY: ev.clientY }; d.fritt = ev.altKey;
      if (el === this.k._canvas) el.style.cursor = "grabbing";
      if (!d.raf) d.raf = requestAnimationFrame(() => { d.raf = 0; if (this.drag === d) this.utfor(); });   // högst en ombyggnad per bild
    }, o);
    el.addEventListener("pointerup", (ev) => { if (this.drag && ev.pointerId === this.drag.id) { ev.stopImmediatePropagation(); this.slut(ev); } }, o);
    el.addEventListener("pointercancel", (ev) => { if (this.drag && ev.pointerId === this.drag.id) { ev.stopImmediatePropagation(); this.slut(null, true); } }, o);
    el.addEventListener("lostpointercapture", (ev) => { if (this.drag && ev.pointerId === this.drag.id) this.slut(null, true); }, o);
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.stopImmediatePropagation(); ev.preventDefault(); this.slut(null, true); this.m.meddela("Dragningen avbruten."); } }, o);
  }
  troskel(q) {   // 14 px, minst 10 cm och högst 25 cm
    const a = this.k._cam.position.distanceTo(new THREE.Vector3(q.x, q.y1, q.z)), perPx = (2 * a * Math.tan((this.k._cam.fov * Math.PI) / 360)) / Math.max(1, this.rutan().height);
    return klamp(SNAPP_PX * perPx, SNAPP_MIN, SNAPP_MAX);
  }
  utfor() {
    const d = this.drag, u = this.m.utkast; if (!d || !d.e || !u) return;
    const p = this.punkt(d.e, d.y); d.e = null;
    if (!p || Math.hypot(p.x - d.q.x, p.z - d.q.z) > 60) return;   // mot horisonten
    const px = p.x + d.gx, pz = p.z + d.gz, ytor = this.snappa && !d.fritt ? vaggYtor(this.k._data) : [], { ax, az } = axlar(d.q.rikt);
    this.snappad = null;
    if (!d.hx && !d.hz) {
      const q = Object.assign({}, d.q, { x: px, z: pz }), s = vaggSnapp(ytor, q, [["b", 1], ["b", -1], ["d", 1], ["d", -1]], this.troskel(q));
      const gb = s.b ? s.b.s * s.b.g : 0, gd = s.d ? s.d.s * s.d.g : 0;
      u.x = px + ax[0] * gb + az[0] * gd; u.z = pz + ax[1] * gb + az[1] * gd;
      if (s.b || s.d) this.snappad = s;
      const vx = (s.b && Math.abs(ax[0]) > 0.5) || (s.d && Math.abs(az[0]) > 0.5), vz = (s.b && Math.abs(ax[1]) > 0.5) || (s.d && Math.abs(az[1]) > 0.5);   // väggen går före grannen
      if (this.snappa && !d.fritt) this.k._handLinjera(u, q, this.troskel(q) * 0.6, vx, vz); else this.k._finLin = [];
      this.m.landa(true);
    } else {
      let n = nyStorlek(d.q, d.hx, d.hz, px, pz, d.q.rund, d.q.lang ? 50 : 20);
      const s = d.q.rund ? {} : vaggSnapp(ytor, Object.assign({}, d.q, n), [...(d.hx ? [["b", d.hx]] : []), ...(d.hz ? [["d", d.hz]] : [])], this.troskel(d.q));
      if (s.b || s.d) {   // dra ut till väggen: måttet blir exakt, motsatta sidan står kvar
        const b = s.b ? Math.round((n.b + s.b.g) * 100) / 100 : n.b, dj = s.d ? Math.round((n.d + s.d.g) * 100) / 100 : n.d;
        if (b >= 0.05 && (dj >= 0.05 || d.q.lang)) {
          const ox = n.x - (d.hx * ax[0] * n.b + d.hz * az[0] * n.d) / 2, oz = n.z - (d.hx * ax[1] * n.b + d.hz * az[1] * n.d) / 2;
          n = { b, d: dj, x: ox + (d.hx * ax[0] * b + d.hz * az[0] * dj) / 2, z: oz + (d.hx * ax[1] * b + d.hz * az[1] * dj) / 2 };
          this.snappad = s;
        }
      }
      u.x = n.x; u.z = n.z; if (d.hx || d.q.rund) u.m[0] = Math.round(n.b * 100); if (d.hz || d.q.rund) u.m[1] = Math.round(n.d * 100);
      for (const i of [0, 1]) { const f = this.m.panel.querySelector(`[data-f=m${i}]`); if (f) f.value = u.m[i]; }
      if (d.q.lang) { const f = this.m.panel.querySelector("[data-f=len]"); if (f) f.value = Math.round(u.m[0]) / 100; }
    }
    this.m.visaForh(); this.k._finVisa("fm", u.id);
  }
  slut(ev, avbryt) {
    const d = this.drag; if (!d) return;
    if (ev && d.igang) { d.e = { clientX: ev.clientX, clientY: ev.clientY }; this.utfor(); }
    this.drag = null; this.k._finLin = []; d.ac.abort(); cancelAnimationFrame(d.raf);
    try { d.el.releasePointerCapture(d.id); } catch (x) {}
    d.el.classList.remove("tar"); if (d.el === this.k._canvas) d.el.style.cursor = "";
    const u = this.m.utkast, mot = this.snappad ? " Mot väggen." : ""; this.snappad = null;
    if (!u || !d.igang) return;
    if (avbryt) { if (this.k._finEl) this.k._finEl.hidden = true; Object.assign(u, d.fore); if (this.k._scen) this.m.visaForh(); this.m.rita(); return; }
    this.m.visaForh(); this.m.rita();
    this.m.meddela((d.hx && d.q.lang ? `${this.m.lampText(u)}.` : d.hx || d.hz ? `Bredd ${u.m[0]} cm, djup ${u.m[1]} cm.` : this.m.platsText()) + (d.hx || d.hz ? this.k._krockText() : "") + mot);
  }
  motVagg() {   // tangentbordets och skärmläsarens väg till samma sak: närmaste vägg inom 5 m, i taget en sida
    const u = this.m.utkast; if (!this.aktiv()) return;
    const q = this.matt(), s = vaggSnapp(vaggYtor(this.k._data), q, [["b", 1], ["b", -1], ["d", 1], ["d", -1]], 5), { ax, az } = axlar(q.rikt);
    const val = Object.entries(s).filter(([, v]) => Math.abs(v.g) > 0.006).sort((a, b) => Math.abs(a[1].g) - Math.abs(b[1].g))[0];
    if (!val) return this.m.meddela(Object.keys(s).length ? "Står redan mot väggen." : "Ingen vägg i närheten som är parallell med föremålet. Vrid det först.");
    const [axel, v] = val, r = axel === "b" ? ax : az;
    u.x += r[0] * v.s * v.g; u.z += r[1] * v.s * v.g;
    this.m.landa(true); this.m.visaForh(); this.m.rita(); this.iBild();
    this.m.meddela(`Flyttad ${cm(Math.abs(v.g))} till väggen. ${this.m.platsText()}`);
  }

  // ---------- ritas efter varje bild ----------
  synk() {
    const k = this.k, m = this.m; if (!k._cam || !k._controls) return;
    if (this.efterGa) { if (k._gaPa) return; this.efterGa = false; if (!m.pa) return this.lamna(); }   // verktyget stängdes i gåläget: vyn före först nu
    if (k._tryckKrok !== m.krok && !k._gaPa && !m.sparar && !k._fmBygger) {
      if (!k._tryckKrok) k._tryckKrok = m.krok;   // det andra verktyget är klart: trycken är våra igen
      else if (!m.utkast && !m.bas) { k._fmVy = null; m.satt(false, true); return; }   // ett annat verktyg har tagit över (Egna ytor på den nya möbeln): stäng, men låt vyn stå kvar
    }
    this.vyKoll();   // gåläget (fn/ga.js) ställer själv tillbaka kameran; raden i bilden göms under tiden
    if (this.bar.hidden !== !!k._gaPa) this.ritaBar();
    if (m.hornEd) m.hornEd._slingSynk();
    const visa = this.aktiv() && !!this.m.forh; if (this.el.hidden === visa) this.el.hidden = !visa;
    if (!visa) return;
    const w = this.rw = k._ram_el.clientWidth, h = this.rh = k._ram_el.clientHeight, q = this.matt(), y = this.hojd(q), { ax, az } = axlar(q.rikt);
    const P = (sx, sz) => this.skarm(q.x + (sx * ax[0] * q.b + sz * az[0] * q.d) / 2, y, q.z + (sx * ax[1] * q.b + sz * az[1] * q.d) / 2);
    const c = P(0, 0), horn = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], eb = P(1, 0), ed = P(0, 1);
    if (!c || !eb || !ed || horn.some((x) => !x)) { this.el.hidden = true; return; }
    const pts = horn.map((x) => x.map((v) => v.toFixed(1)).join(",")).join(" "); for (const x of this.poly) x.setAttribute("points", pts);
    let bana = "";
    if (this.snappad) for (const [axel, v] of Object.entries(this.snappad)) {
      const [i, j] = axel === "b" ? (v.s > 0 ? [1, 2] : [0, 3]) : (v.s > 0 ? [2, 3] : [0, 1]);
      bana += `M${horn[i].join(" ")}L${horn[j].join(" ")}`;
    }
    for (const x of this.linje) x.setAttribute("d", bana);
    // handtagen: i hörnen och kanterna, men aldrig närmare mitten än HALV px längs varje axel (små saker)
    const vb = [eb[0] - c[0], eb[1] - c[1]], vd = [ed[0] - c[0], ed[1] - c[1]], lb = Math.hypot(...vb), ld = Math.hypot(...vd);
    const eB = lb > 0.5 ? [vb[0] / lb, vb[1] / lb] : [1, 0], eD = ld > 0.5 ? [vd[0] / ld, vd[1] / ld] : [0, 1];
    HANDTAG.forEach(([hx, hz], i) => {
      const el = this.h[i], kant = !hx || !hz, dras = this.drag && this.drag.el === el;
      const dolj = !dras && (q.modell || (q.lang ? !hx || !!hz : kant && (q.rund || (hx ? ld : lb) * 2 < KANT_MIN)));   // modellens möbel: flyttas och vrids, storleken står fast
      if (el.hidden !== dolj) el.hidden = dolj; if (dolj) return;
      const bas = kant ? P(hx, hz) : horn[i], mb = Math.max(0, HALV - lb) * hx, md = Math.max(0, HALV - ld) * hz;
      const x = bas[0] + eB[0] * mb + eD[0] * md, yy = bas[1] + eB[1] * mb + eD[1] * md;
      el.style.transform = `translate(${x.toFixed(1)}px,${yy.toFixed(1)}px)`;
      const r = kant ? (hx ? eB : eD) : [x - c[0], yy - c[1]], g = ((Math.atan2(r[1], r[0]) * 180) / Math.PI + 360) % 180;
      el.style.cursor = g < 22.5 || g >= 157.5 ? "ew-resize" : g < 67.5 ? "nwse-resize" : g < 112.5 ? "ns-resize" : "nesw-resize";
      if (kant) { const t = hx ? eD : eB; el.style.setProperty("--v", `${((Math.atan2(t[1], t[0]) * 180) / Math.PI).toFixed(1)}deg`); }
    });
    // måtten utanför den kant de gäller: bredden på kanten överst i bilden, djupet på kanten till höger
    const etikett = (el, txt, e, l, s) => {
      satt(el, txt);
      const bw = el.offsetWidth, bh = el.offsetHeight, a = Math.max(l, HALV) + 28 + (Math.abs(e[0]) * bw + Math.abs(e[1]) * bh) / 2;
      el.style.transform = `translate(${klamp(c[0] + e[0] * s * a - bw / 2, 4, Math.max(4, w - bw - 4)).toFixed(1)}px,${klamp(c[1] + e[1] * s * a - bh / 2, 4, Math.max(4, h - bh - 4)).toFixed(1)}px)`;
    };
    this.lb.hidden = !!q.modell; this.ld.hidden = !!q.lang || !!q.modell;   // FLY-ROR-1
    if (!q.modell) etikett(this.lb, cm(q.b), eD, ld, Math.abs(eD[1]) > 0.3 ? (eD[1] < 0 ? 1 : -1) : (eD[0] > 0 ? 1 : -1));
    if (!q.lang && !q.modell) etikett(this.ld, cm(q.d), eB, lb, Math.abs(eB[0]) > 0.3 ? (eB[0] > 0 ? 1 : -1) : (eB[1] < 0 ? 1 : -1));
  }

  // ---------- raden i bilden (telefon: allt utan att rulla ned till panelen) ----------
  ritaBar() {
    const m = this.m, u = m.utkast, k = this.k, bar = this.bar; bar.hidden = !m.pa || !!k._gaPa;
    k._kort.classList.toggle("inred", !bar.hidden && !!(u && u.typ));   // telefon: lagerknapparna göms medan man har ett föremål i handen
    if (bar.hidden) return;
    const fok = k.shadowRoot.activeElement, f = fok && bar.contains(fok) ? fok.dataset.fm : null, dis = m.sparar ? " disabled" : "";
    const upp = `<button type="button" data-fm="upp" aria-pressed="${!!k._fmUpp}">Uppifrån</button>`;
    let h;
    const klistra = m.urklipp ? `<button type="button" data-fm="klistra"${dis}>Klistra in</button>` : "";
    if (m.last()) h = `${upp}<button type="button" data-las="fm" data-id="${u.id}" data-fm="las">Lås upp</button><button type="button" data-fm="kopiera"${dis}>Kopiera</button><button type="button" data-fm="avbryt"${dis}>Stäng</button>`;
    else if (m.hornEd) h = `${upp}<button type="button" data-fm="horndela">Nytt hörn</button><button type="button" class="hu" data-fm="hornklar">Klar</button>`;   // LM-12: Ändra formen
    else if (u && u.typ) h = `${upp}<button type="button" data-fm="vr" data-v="90"${dis}>Vrid 90°</button><button type="button" data-fm="kopiera"${dis}>Kopiera</button>${!u.ny && !m.medIds().length && (u.typ !== "modell" || u.kopia || m.kanDoljas(u.modell)) ? `<button type="button" data-fm="bortval"${dis}>${u.typ === "modell" && !u.kopia ? "Dölj" : "Ta bort"}</button>` : ""}<button type="button" data-fm="avbryt"${dis}>Avbryt</button><button type="button" class="hu" data-fm="spara"${dis}>${u.ny ? (u.ersatter ? "Byt ut" : "Lägg till") : "Spara"}</button>`;
    else if (u || m.bas) h = `${upp}<button type="button" data-fm="avbryt"${dis}>Avbryt</button>${m.bas ? `<button type="button" data-fm="dolj"${dis}>Dölj</button><button type="button" class="hu" data-fm="bytut"${dis}>Byt ut</button>` : ""}`;
    else h = `${upp}<button type="button" data-fm="ny"${dis}>Lägg till</button>${klistra}<button type="button" class="hu" data-fm="klar"${dis}>Klar</button>`;
    bar.lastElementChild.innerHTML = h;
    if (f) { const b = bar.querySelector(`[data-fm="${f}"]:not(:disabled)`) || bar.querySelector("button:not(:disabled)"); if (b) b.focus({ preventScroll: true }); }
  }
  sag(t) { this.bar.firstElementChild.textContent = t || ""; }
  iBarFokus() { const a = this.k.shadowRoot.activeElement; return !!(a && this.bar.contains(a)); }
  rullaTill(el) {   // telefon: bilden (eller panelen) fram när den är utanför skärmen
    const r = el.getBoundingClientRect(), syns = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
    if (syns < Math.min(r.height, innerHeight) * 0.75) el.scrollIntoView({ block: "start", behavior: this.k._utanRorelse() ? "auto" : "smooth" });
  }

  // ---------- vyn uppifrån ----------
  las(pa) {
    const c = this.k._controls; if (!c) return;
    c.enableRotate = !pa;
    if (!this.k._gaPa) c.minPolarAngle = pa ? 0.001 : 0.08;
    c.mouseButtons.LEFT = THREE.MOUSE.PAN; c.touches.ONE = THREE.TOUCH.PAN;   // FX-e: dra flyttar vyn
  }
  sfar() { const k = this.k, o = k._cam.position.clone().sub(k._controls.target), r = o.length(); return { t: k._controls.target.clone(), r, p: Math.acos(klamp(o.y / r, -1, 1)), a: Math.atan2(o.x, o.z) }; }
  flyg(till) {   // runt målet (vinklar, inte en rak linje): ingen snurr när kameran hamnar rakt ovanför
    const k = this.k, f = this.sfar(); let da = till.a - f.a; da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI;
    const steg = (s) => {
      const r = f.r + (till.r - f.r) * s, p = f.p + (till.p - f.p) * s, a = f.a + da * s;
      k._controls.target.lerpVectors(f.t, till.t, s);
      k._cam.position.set(Math.sin(p) * Math.sin(a), Math.cos(p), Math.sin(p) * Math.cos(a)).multiplyScalar(r).add(k._controls.target);
    };
    if (k._utanRorelse()) { k._kam = null; steg(1); k._controls.update(); k._ritaNu(); return; }
    this.kam = k._kam = { t0: performance.now(), dur: 650, steg }; k._ritaNu();
  }
  andar() {   // en lång lampa: rutan runt båda ändarna (där handtagen sitter), annars null
    const u = this.m.utkast; if (!u || !this.m.lampLang(u)) return null;
    const P = hornVarld(u), X = P.map((p) => p[0]), Z = P.map((p) => p[2]);
    return [Math.min(...X) - 1, Math.min(...Z) - 1, Math.max(...X) + 1, Math.max(...Z) + 1];
  }
  mal(x, z, pa) {   // rummet runt punkten (annars 8 × 8 m), så stort att det får plats mellan knapparna
    const k = this.k, L = this.andar(), r = k._rumVid(x, z), b = L || (r && r.box), h = k._ram_el.clientHeight || 400, w = k._ram_el.clientWidth || 600, bh = this.bar.offsetHeight || 60;
    const topp = k.shadowRoot.querySelector(".topp"), th = Math.max(60, topp && topp.offsetHeight ? topp.offsetTop + topp.offsetHeight : 0), fri = Math.max(0.35, (h - th - bh - 20) / h);
    const a = Math.round(this.sfar().a / (Math.PI / 2)) * (Math.PI / 2), tvar = Math.abs(Math.sin(a)) > 0.5;   // väggarna raka i bilden, närmast den riktning man tittade
    let bx = b ? b[2] - b[0] : 8, bz = b ? b[3] - b[1] : 8; if (tvar) [bx, bz] = [bz, bx];
    const langd = klamp(Math.max((bz + 0.6) / fri, ((bx + 0.6) * h) / (w * 0.94)), 4, L ? 40 : 26), y = this.m.utkast ? this.m.utkast.y : 0;
    const t = b ? new THREE.Vector3((b[0] + b[2]) / 2, Math.max(0, y), (b[1] + b[3]) / 2) : new THREE.Vector3(x, Math.max(0, y), z), ner = (((bh + 20 - th) / 2 / h) * langd) / (L && !pa ? Math.cos(POL_SNED) : 1);
    t.x += Math.sin(a) * ner; t.z += Math.cos(a) * ner;   // mitt i den fria ytan mellan knapparna, inte mitt i bilden
    return { a, r: langd / (2 * Math.tan((k._cam.fov * Math.PI) / 360)), t };
  }
  inomhus() { const k = this.k; if (k._visning !== 1) { k._visningNr = (k._visningNr || 0) + 1; k._sattVisning(1, !k._utanRorelse()); } }
  uppifran(pa, behallTak) {
    const k = this.k, u = this.m.utkast; if (k._gaPa || !k._controls) return;
    this.ritaBar();   // höjden behövs för att få plats med rummet
    const f2 = k._vy2d && k._vy2dAv(1);   // VY2D-1-F1: lämna 2D, tillbaka till vyn före 2D
    k._fmVy ||= f2 || { p: k._cam.position.clone(), t: k._controls.target.clone(), vis: k._visning };
    const x = u && u.typ ? u.x : k._controls.target.x, z = u && u.typ ? u.z : k._controls.target.z, m = this.mal(x, z, pa);
    k._fmUpp = !!pa; if (!behallTak) this.inomhus(); this.las(pa);
    this.flyg(Object.assign(m, { p: pa ? POL_UPP : POL_SNED }, pa ? {} : { r: m.r * 1.1 }));
    this.ritaBar();
  }
  vaxlaVy() { const k = this.k; k._fmUppVal = !k._fmUpp; this.uppifran(k._fmUppVal); this.m.meddela(k._fmUpp ? "Vyn är rakt uppifrån. Dra bredvid föremålet för att flytta vyn." : "Vyn är snett uppifrån. Dra bredvid föremålet för att vrida vyn."); }
  iBild() {   // utkastet utanför bilden (eller under taket): visa rummet det står i
    const k = this.k, u = this.m.utkast; if (!u || !u.typ || k._gaPa) return;
    const r = this.rutan(); this.rw = r.width; this.rh = r.height;
    const ned = this.m.lampLang(u) ? Math.min(r.height * 0.85, r.height - this.bar.offsetHeight - 20) : r.height * 0.85;
    const syns = (x, z) => { const c = this.skarm(x, u.y, z); return c && c[0] > r.width * 0.08 && c[0] < r.width * 0.92 && c[1] > r.height * 0.1 && c[1] < ned; };
    const inne = this.m.lampLang(u) ? hornVarld(u).every((p) => syns(p[0], p[2])) : syns(u.x, u.z);
    const iRum = !!k._rumVid(u.x, u.z);   // ute (altanen) får taket ligga kvar om man valt Utomhus
    if (!inne || (iRum && k._visning !== 1)) this.uppifran(!!k._fmUpp, !iRum);
  }
  borja() {   // ett utkast börjar: uppifrån som standard, annars som användaren valde senast
    const k = this.k; if (!k._fmUpp && k._fmUppVal === true) this.uppifran(true); else this.iBild();   // DD-5: kameran flyttas bara om man själv valt vyn uppifrån
  }
  vyKoll() {   // Återställ vy, en rumsknapp eller Tillbaka har lämnat vyn uppifrån: lås upp, och gå inte tillbaka till den gamla vyn sedan
    const k = this.k; if (!k._fmUpp || k._fmBygger || k._gaPa || (k._kam && k._kam === this.kam)) return;
    if (this.sfar().p > POL_SLAPP) { k._fmUpp = false; k._fmVy = null; this.las(false); this.ritaBar(); }
  }
  lamna(direkt) {   // verktyget stängs: tillbaka till vyn före
    const k = this.k; if (k._gaPa && !direkt) { this.efterGa = true; return; }
    const v = k._fmVy; k._fmVy = null;
    if (k._fmUpp) { k._fmUpp = false; this.las(false); }
    if (!v || !k._controls || k._gaPa) return;
    if (v.vis !== 1 && k._visning === 1) k._sattVisning(v.vis, !direkt && !k._utanRorelse());
    if (direkt) { k._kam = null; k._cam.position.copy(v.p); k._controls.target.copy(v.t); k._controls.update(); k._ritaNu(); return; }
    const o = v.p.clone().sub(v.t), r = o.length(); this.flyg({ t: v.t, r, p: Math.acos(klamp(o.y / r, -1, 1)), a: Math.atan2(o.x, o.z) });
  }
}
