// U9 Rumsnamn i 3D (UX-DJUP U9 p1–p3, p6; REGISTER NP-2.8-3). Namn och läge ("2 tända · 21 °C") som text över rummen inomhus,
// utomhus en enda rad för hela huset. Högst 8 åt gången och aldrig ovanpå varandra: valt rum först, sedan tända, sedan de största.
// DOM-etiketter i stället för bilder i scenen: de följer temat och textstorleken. Bara visning (pointer-events av) och dolda för
// skärmläsare: samma uppgifter står i rumsknapparna och i rummets ark. Göms när något annat skriver i rummen (värmekarta m.m.).
import { THREE, data, stilEl } from "../oversikt.js";
import { Nalar } from "./ui/nalar.js";   // PR-4 del 2: med designflaggan blir namnen nålar som väljer rummet
const d2 = (k) => k.getAttribute("data-design") === "2";

export const MAX = 8;
const CSS = `
  .sgrn{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:1}
  .sgrn[hidden]{display:none}
  .sgrn div{position:absolute;left:0;top:0;box-sizing:border-box;max-width:14em;padding:3px 8px;border-radius:var(--sg-r,10px);background:var(--sg-yta-panel);color:var(--sg-text);border:1px solid var(--sg-kant-yta);font-size:max(13px,var(--sg-fs-s));line-height:1.25;text-align:center;white-space:nowrap;visibility:hidden}
  .sgrn div.syns{visibility:visible}
  .sgrn div.vald{border:2px solid var(--sg-aktiv)}
  .kort.smal .sgrn div:not(.vald):not(.hus) span{display:none}   /* telefon: namnen får plats, läget står i rumsknappen */
  .sgrn b{display:block;font-weight:700}
  .sgrn span{display:block;color:var(--sg-text-2)}`;
const tal = (v) => String(Math.round(v * 10) / 10).replace(".", ",").replace("-", "−");

export default {
  start(ctx) {
    const k = (this.k = ctx.kort);
    this.stil = stilEl(CSS); ctx.rot.appendChild(this.stil);
    this.el = document.createElement("div"); this.el.className = "sgrn"; this.el.setAttribute("aria-hidden", "true");
    k._canvas.after(this.el);
    this.nalar = k._nalar = new Nalar(k, k._canvas);
    this.p = new THREE.Vector3(); this.poster = []; this.sig = "";
    this.bygg(); this.uppdatera(); k._ritaNu();
  },
  stopp() { this.el.remove(); this.stil.remove(); this.nalar.stopp(); if (this.k._nalar === this.nalar) this.k._nalar = null; },

  bygg() {
    const k = this.k; this.data = k._data; this.el.replaceChildren(); this.poster = [];
    const rum = new Map((k._rum || []).filter((r) => r.box).map((r) => [r.id, r])), yta = (r) => (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    const ny = (o) => { const e = document.createElement("div"); if (o.hus) e.className = "hus"; e.innerHTML = "<b></b><span></span>"; this.el.appendChild(e); this.poster.push(Object.assign(o, { e, w: 0, h: 0 })); };
    for (const g of (k._data && k._data.rumgrupper) || []) {
      const r = g.rum.map((id) => rum.get(id)).filter(Boolean).sort((a, b) => yta(b) - yta(a))[0]; if (!r) continue;
      const [a, b, c, d] = r.box; x0 = Math.min(x0, a); x1 = Math.max(x1, c); z0 = Math.min(z0, b); z1 = Math.max(z1, d);
      ny({ g, yta: yta(r), pos: new THREE.Vector3((a + c) / 2, 0.4, (b + d) / 2) });
    }
    if (x1 > x0) ny({ hus: true, yta: 0, pos: new THREE.Vector3((x0 + x1) / 2, 5.2, (z0 + z1) / 2) });
  },

  uppdatera() {
    const k = this.k; if (k._data !== this.data) this.bygg();
    if (d2(k)) { this.el.hidden = true; return this.nalar.uppdatera(); }
    const ej = data(k).klimat_ej || [], grader = [];   // garaget och bastun räknas inte i snittet, samma som Klimat inne
    const alla = new Set(); let andrat = false;
    for (const p of this.poster) {
      let namn, rad;
      if (p.hus) {
        const n = [...alla].filter((e) => k._pa(e)).length, t = grader.length ? grader.reduce((a, b) => a + b, 0) / grader.length : null;
        namn = "Hela huset"; rad = [n ? `${n} ${n === 1 ? "tänd" : "tända"}` : "allt släckt", t != null ? `${tal(t)} °C i snitt` : ""].filter(Boolean).join(" · ");
      } else {
        const n = p.g.ljus.filter((e) => k._pa(e)).length, s = p.g.temp && k._stat(p.g.temp), t = s ? parseFloat(s.state) : NaN;
        for (const e of p.g.ljus) alla.add(e); if (isFinite(t) && !ej.includes(p.g.id)) grader.push(t);
        p.tand = n; namn = p.g.namn; rad = [n ? `${n} ${n === 1 ? "tänd" : "tända"}` : "", isFinite(t) ? `${tal(t)} °C` : ""].filter(Boolean).join(" · ");
      }
      const sig = namn + "|" + rad; if (sig === p.sig) continue;
      p.sig = sig; p.w = 0; andrat = true;
      p.e.firstChild.textContent = namn; p.e.lastChild.textContent = rad; p.e.lastChild.hidden = !rad;
    }
    if (andrat) this.placera();
  },

  // något annat skriver eller styr i bilden: rumsnamnen väntar
  upptaget() {
    const k = this.k, f = k._fn && k._fn.aktiva, kl = f && f.get("klimat"), en = f && f.get("energi"), fo = f && f.get("foto");
    return !!(k._gaPa || (kl && (kl.karta || kl.balans)) || (en && en.karta) || (fo && fo.pa) || k._lage.aktiva().length || k._kort.classList.contains("sgbild") || k._bildlagePa);
  },
  tidpunkt() { this.placera(); },

  placera() {
    const k = this.k; if (!k._cam || !this.el.isConnected) return;
    if (d2(k)) { if (!this.el.hidden) this.el.hidden = true; return this.nalar.placera(this.upptaget()); }
    if (!this.nalar.el.hidden) this.nalar.el.hidden = true;
    const inne = k._visning === 1, dolj = this.upptaget() || !!k._anim; if (this.el.hidden !== dolj) this.el.hidden = dolj; if (dolj) return;
    const W = k._ram_el.clientWidth, H = k._ram_el.clientHeight, tagna = [];
    // knapparna i bilden: etiketter läggs aldrig under dem
    const R = k._ram_el.getBoundingClientRect();
    for (const q of k.shadowRoot.querySelectorAll(".topp button,.hem,.fnk")) { const r = q.getBoundingClientRect(); if (r.width) tagna.push([r.left - R.left, r.top - R.top, r.right - R.left, r.bottom - R.top]); }
    // skyltar som redan står i scenen (utetemperatur, effekt): rumsnamnen väjer för dem. Avlånga bilder är skyltar, runda är ljussken och symboler
    const nu = performance.now(); if (!this.skyltT || nu - this.skyltT > 3000) { this.skyltT = nu; this.skyltar = []; k._scen.traverse((o) => { if (o.isSprite && o.material.map && o.scale.x > 1.3 * o.scale.y) this.skyltar.push(o); }); }
    const px = H / (2 * Math.tan(k._cam.fov * Math.PI / 360));
    for (const o of this.skyltar) {
      let syns = o.material.opacity > 0.05; for (let q = o; q && syns; q = q.parent) syns = q.visible; if (!syns) continue;
      const v = o.getWorldPosition(this.p), d = v.distanceTo(k._cam.position), w = o.scale.x * px / d / 2, h = o.scale.y * px / d / 2; if (w > W / 3) continue;
      v.project(k._cam); if (v.z > 1) continue; const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H; tagna.push([x - w, y - h, x + w, y + h]);
    }
    const ord = this.poster.filter((p) => !!p.hus === !inne).sort((a, b) => (b.g && b.g.id === k._vald) - (a.g && a.g.id === k._vald) || (b.tand > 0) - (a.tand > 0) || b.yta - a.yta);
    const visa = new Set(), smal = k._kort.classList.contains("smal"), fri = (r) => r[0] >= 0 && r[1] >= 0 && r[2] <= W && r[3] <= H && !tagna.some((t) => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]);
    k._cam.updateMatrixWorld();
    for (const p of ord) {
      if (visa.size >= MAX) break;
      const v = this.p.copy(p.pos).project(k._cam); if (v.z > 1 || v.z < -1) continue;
      const vald = !!p.g && p.g.id === k._vald;
      if (p.vald !== vald || p.smal !== smal) { p.vald = vald; p.smal = smal; p.w = 0; p.e.classList.toggle("vald", vald); }
      if (!p.w) { p.w = p.e.offsetWidth; p.h = p.e.offsetHeight; if (!p.w) continue; }
      const x = Math.round((v.x + 1) / 2 * W - p.w / 2), y0 = Math.round((1 - v.y) / 2 * H - p.h / 2);
      // rummets namn får flytta sig en halv höjd, husets rad mer: den hör inte till en viss punkt
      let y = null, r; for (const st of p.hus ? [0, -1, 1, -2, 2, -3, 3] : [0, -0.5, 0.5]) { const q = Math.round(y0 + st * p.h); r = [x - 3, q - 3, x + p.w + 3, q + p.h + 3]; if (fri(r)) { y = q; break; } }
      if (y === null) continue;
      tagna.push(r); visa.add(p);
      const tr = `translate(${x}px,${y}px)`; if (p.tr !== tr) { p.tr = tr; p.e.style.transform = tr; }
    }
    for (const p of this.poster) { const s = visa.has(p); if (s !== p.syns) { p.syns = s; p.e.classList.toggle("syns", s); } }
  },
};
