// U9 Rumsnamn i 3D (UX-DJUP U9 p1–p3, p6; REGISTER NP-2.8-3). Namn och läge ("2 tända · 21 °C") som text över rummen inomhus,
// utomhus en enda rad för hela huset. Högst 8 åt gången och aldrig ovanpå varandra: valt rum först, sedan tända, sedan de största.
// DOM-etiketter i stället för bilder i scenen: de följer temat och textstorleken. Bara visning (pointer-events av) och dolda för
// skärmläsare: samma uppgifter står i rumsknapparna och i rummets ark. Göms när något annat skriver i rummen (värmekarta m.m.).
import { THREE, data, styleEl } from "../oversikt.js";
import { Needles } from "./ui/nalar.js";   // PR-4 del 2: med designflaggan blir namnen nålar som väljer rummet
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
const number = (v) => String(Math.round(v * 10) / 10).replace(".", ",").replace("-", "−");

export default {
  start(ctx) {
    const k = (this.k = ctx.card);
    this.style = styleEl(CSS); ctx.rotation.appendChild(this.style);
    this.el = document.createElement("div"); this.el.className = "sgrn"; this.el.setAttribute("aria-hidden", "true");
    k._canvas.after(this.el);
    this.needles = k._needles = new Needles(k, k._canvas);
    this.p = new THREE.Vector3(); this.poster = []; this.sig = "";
    this.build(); this.update(); k._drawNow();
  },
  stop() { this.el.remove(); this.style.remove(); this.needles.stop(); if (this.k._needles === this.needles) this.k._needles = null; },

  build() {
    const k = this.k; this.data = k._data; this.el.replaceChildren(); this.poster = [];
    const room = new Map((k._room || []).filter((r) => r.box).map((r) => [r.id, r])), surface = (r) => (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    const fresh = (o) => { const e = document.createElement("div"); if (o.house) e.className = "hus"; e.innerHTML = "<b></b><span></span>"; this.el.appendChild(e); this.poster.push(Object.assign(o, { e, w: 0, h: 0 })); };
    for (const g of (k._data && k._data.roomGroups) || []) {
      const r = g.room.map((id) => room.get(id)).filter(Boolean).sort((a, b) => surface(b) - surface(a))[0]; if (!r) continue;
      const [a, b, c, d] = r.box; x0 = Math.min(x0, a); x1 = Math.max(x1, c); z0 = Math.min(z0, b); z1 = Math.max(z1, d);
      fresh({ g, surface: surface(r), pos: new THREE.Vector3((a + c) / 2, 0.4, (b + d) / 2) });
    }
    if (x1 > x0) {   // husmarkören ligger en meter över högsta byggdelen (tak, nock), aldrig på taket; marken räknas inte med
      let top = 4.2; const box = new THREE.Box3(), mp = k._meshPerName || {};
      for (const n in mp) { if (n === "ground_plot" || /^mark_/.test(n)) continue; for (const m of mp[n] || []) { if (!m.geometry) continue; box.setFromObject(m); if (isFinite(box.max.y) && box.max.y < 40) top = Math.max(top, box.max.y); } }
      fresh({ house: true, surface: 0, pos: new THREE.Vector3((x0 + x1) / 2, top + 1, (z0 + z1) / 2) });
    }
  },

  update() {
    const k = this.k; if (k._data !== this.data) this.build();
    if (d2(k)) { this.el.hidden = true; return this.needles.update(); }
    const not = data(k).climate_not || [], degrees = [];   // garaget och bastun räknas inte i snittet, samma som Klimat inne
    const alla = new Set(); let modified = false;
    for (const p of this.poster) {
      let nameLabel, rad;
      if (p.house) {
        const n = [...alla].filter((e) => k._on(e)).length, t = degrees.length ? degrees.reduce((a, b) => a + b, 0) / degrees.length : null;
        nameLabel = "Hela huset"; rad = [n ? `${n} ${n === 1 ? "tänd" : "tända"}` : "allt släckt", t != null ? `${number(t)} °C i snitt` : ""].filter(Boolean).join(" · ");
      } else {
        const n = p.g.light.filter((e) => k._on(e)).length, s = p.g.temp && k._stat(p.g.temp), t = s ? parseFloat(s.state) : NaN;
        for (const e of p.g.light) alla.add(e); if (isFinite(t) && !not.includes(p.g.id)) degrees.push(t);
        p.turnOn = n; nameLabel = p.g.nameLabel; rad = [n ? `${n} ${n === 1 ? "tänd" : "tända"}` : "", isFinite(t) ? `${number(t)} °C` : ""].filter(Boolean).join(" · ");
      }
      const sig = nameLabel + "|" + rad; if (sig === p.sig) continue;
      p.sig = sig; p.w = 0; modified = true;
      p.e.firstChild.textContent = nameLabel; p.e.lastChild.textContent = rad; p.e.lastChild.hidden = !rad;
    }
    if (modified) this.putAt();
  },

  // något annat skriver eller styr i bilden: rumsnamnen väntar
  occupied() {
    const k = this.k, f = k._fn && k._fn.activeOnes, kl = f && f.get("climate"), en = f && f.get("energy"), fo = f && f.get("photo");
    return !!(k._gaOn || (kl && (kl.mapData || kl.balans)) || (en && en.mapData) || (fo && fo.turnedOn) || k._mode.activeOnes().length || k._card.classList.contains("sgbild") || k._imageModeOn);
  },
  instant() { this.putAt(); },

  putAt() {
    const k = this.k; if (!k._cam || !this.el.isConnected) return;
    if (d2(k)) { if (!this.el.hidden) this.el.hidden = true; return this.needles.putAt(this.occupied()); }
    if (!this.needles.el.hidden) this.needles.el.hidden = true;
    const indoor = k._displayMode === 1, hide = this.occupied() || !!k._anim; if (this.el.hidden !== hide) this.el.hidden = hide; if (hide) return;
    const W = k._frame_el.clientWidth, H = k._frame_el.clientHeight, taken = [];
    // knapparna i bilden: etiketter läggs aldrig under dem
    const R = k._frame_el.getBoundingClientRect();
    for (const q of k.shadowRoot.querySelectorAll(".topp button,.hem,.fnk")) { const r = q.getBoundingClientRect(); if (r.width) taken.push([r.left - R.left, r.top - R.top, r.right - R.left, r.bottom - R.top]); }
    // skyltar som redan står i scenen (utetemperatur, effekt): rumsnamnen väjer för dem. Avlånga bilder är skyltar, runda är ljussken och symboler
    const now = performance.now(); if (!this.signT || now - this.signT > 3000) { this.signT = now; this.signs = []; k._scen.traverse((o) => { if (o.isSprite && o.material.map && o.scale.x > 1.3 * o.scale.y) this.signs.push(o); }); }
    const px = H / (2 * Math.tan(k._cam.fov * Math.PI / 360));
    for (const o of this.signs) {
      let isVisible = o.material.opacity > 0.05; for (let q = o; q && isVisible; q = q.parent) isVisible = q.visible; if (!isVisible) continue;
      const v = o.getWorldPosition(this.p), d = v.distanceTo(k._cam.position), w = o.scale.x * px / d / 2, h = o.scale.y * px / d / 2; if (w > W / 3) continue;
      v.project(k._cam); if (v.z > 1) continue; const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H; taken.push([x - w, y - h, x + w, y + h]);
    }
    const word = this.poster.filter((p) => !!p.house === !indoor).sort((a, b) => (b.g && b.g.id === k._selected) - (a.g && a.g.id === k._selected) || (b.turnOn > 0) - (a.turnOn > 0) || b.surface - a.surface);
    const show = new Set(), narrow = k._card.classList.contains("smal"), free = (r) => r[0] >= 0 && r[1] >= 0 && r[2] <= W && r[3] <= H && !taken.some((t) => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]);
    k._cam.updateMatrixWorld();
    for (const p of word) {
      if (show.size >= MAX) break;
      const v = this.p.copy(p.pos).project(k._cam); if (v.z > 1 || v.z < -1) continue;
      const selected = !!p.g && p.g.id === k._selected;
      if (p.selected !== selected || p.narrow !== narrow) { p.selected = selected; p.narrow = narrow; p.w = 0; p.e.classList.toggle("vald", selected); }
      if (!p.w) { p.w = p.e.offsetWidth; p.h = p.e.offsetHeight; if (!p.w) continue; }
      const x = Math.round((v.x + 1) / 2 * W - p.w / 2), y0 = Math.round((1 - v.y) / 2 * H - p.h / 2);
      // rummets namn får flytta sig en halv höjd, husets rad mer: den hör inte till en viss punkt
      let y = null, r; for (const st of p.house ? [0, -1, 1, -2, 2, -3, 3] : [0, -0.5, 0.5]) { const q = Math.round(y0 + st * p.h); r = [x - 3, q - 3, x + p.w + 3, q + p.h + 3]; if (free(r)) { y = q; break; } }
      if (y === null) continue;
      taken.push(r); show.add(p);
      const tr = `translate(${x}px,${y}px)`; if (p.tr !== tr) { p.tr = tr; p.e.style.transform = tr; }
    }
    for (const p of this.poster) { const s = show.has(p); if (s !== p.isVisible) { p.isVisible = s; p.e.classList.toggle("syns", s); } }
  },
};
