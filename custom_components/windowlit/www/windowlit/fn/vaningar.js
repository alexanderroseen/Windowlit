// N15 / REGISTER PRODUKT-I37 (förebild bild 41): våningsminiatyrer i bildens vänstra kant som våningsväljare.
// - Syns bara när huset har mer än en våning (rum med `van` > 0, t.ex. husritarens hus). originalhusets modell har en våning → inget visas (N13-3).
// - Varje miniatyr är våningens planritning (rummens konturer) och en knapp: tryck = visa den våningen inifrån (taket lyfts,
//   våningarna ovanför göms, kameran glider upp till våningen). Tryck igen eller "Hela huset" = tillbaka.
// - Prick + text när något händer på våningen: rörelse just nu eller en dörr/ett fönster som står öppet (färg aldrig ensam).
// - Bara bilden ändras; inget i HA. Laddas av fn/visanar.js först när huset har flera våningar (startvikten, KS-1d).
import { esc } from "./text.js";
import { styleEl, THREE } from "../oversikt.js";

const CSS = `
  .sgvn{position:absolute;left:8px;top:50%;transform:translateY(-50%);z-index:1;display:flex;flex-direction:column;gap:6px;pointer-events:none}
  .sgvn[hidden]{display:none}
  .sgvn button{pointer-events:auto;position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:56px;min-height:56px;padding:4px 6px;
    border:1px solid var(--sg-kant-svag);border-radius:var(--sg-r-m,10px);background:var(--sg-yta-panel);color:var(--sg-text);font:inherit;font-size:max(12px,var(--sg-fs-s));cursor:pointer;box-shadow:var(--sg-skugga-1)}
  .sgvn button[aria-pressed=true]{border:2px solid var(--sg-aktiv);font-weight:var(--sg-vikt-halv,600)}
  .sgvn button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgvn svg{width:48px;height:36px;display:block}
  .sgvn svg path{fill:var(--sg-yta-2,transparent);stroke:var(--sg-text-2);stroke-width:1.5;vector-effect:non-scaling-stroke}
  .sgvn button[aria-pressed=true] svg path{stroke:var(--sg-aktiv)}
  .sgvn .pr{position:absolute;right:3px;top:3px;width:10px;height:10px;border-radius:50%;background:var(--sg-varning,#c77700);border:2px solid var(--sg-yta-panel)}
  .sgvn .hv{font-size:max(11px,calc(var(--sg-fs-s) * .9));color:var(--sg-text-2);line-height:1.1}
  .sgvn .alla{min-height:44px}
  @media (prefers-reduced-motion: no-preference){.sgvn button{transition:border-color .15s}}`;

const nameLabel = (i) => `Plan ${i + 1}`;
const OPEN_UP = ["door", "window", "garage_door", "opening"], TOUCH = ["motion", "occupancy", "presence"];

export class Storeys {
  constructor(k) {
    this.k = k; this.selected = -1; this.relocated = []; this.html_ = "";
    this.st = styleEl(CSS); k.shadowRoot.appendChild(this.st);
    const sv = (this.sv = k._assignDisplayMode); k._assignDisplayMode = (m, a) => { sv.call(k, m, a); this.displayMode(); };   // taket sänks (Ute) → hela huset
    const el = (this.el = document.createElement("div")); el.className = "sgvn"; el.hidden = true;
    el.setAttribute("role", "group"); el.setAttribute("aria-label", "Våningar");
    (k._canvas || k.shadowRoot.firstChild).after(el);
    el.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) this.choose(+b.dataset.v); });
    el.addEventListener("keydown", (e) => {   // pil upp/ned mellan miniatyrerna
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      const L = [...el.querySelectorAll("button")], i = L.indexOf(e.target); if (i < 0) return;
      e.preventDefault(); (L[i + (e.key === "ArrowDown" ? 1 : -1)] || L[i]).focus();
    });
  }
  // antal våningar och våningshöjd ur rummen (rum.van, rum.y = golvets höjd i m)
  info() {
    const R = (this.k._data && this.k._data.room) || [], n = Math.max(0, ...R.map((r) => r.storey || 0)) + 1; if (n < 2) return null;
    const r1 = R.find((r) => r.storey > 0 && r.y > 0); return { n, h: r1 ? r1.y / r1.storey : 2.7 };
  }
  // våning för en del i takgruppen ur dess höjd (golv ligger 26 cm under våningsplanet); taken räknas inte
  storeyOf(m) {
    if (/^tak/.test(m.name)) return -1;
    const g = m.geometry; if (!g) return -1; if (!g.boundingBox) g.computeBoundingBox();
    return Math.floor((g.boundingBox.min.y + m.position.y + 0.5) / this.info().h);
  }

  // händelser per våning ur kortets hass (Tidsresan ger läget vid vald tid)
  events(h) {
    const k = this.k, out = {}, rv = new Map((k._data.room || []).map((r) => [r.id, r.storey || 0]));
    for (const [id, s] of Object.entries((h && h.states) || {})) {
      if (!id.startsWith("binary_sensor.") || s.state !== "on") continue;
      const dc = s.attributes.device_class, type = TOUCH.includes(dc) ? "Rörelse" : OPEN_UP.includes(dc) ? "Öppet" : null; if (!type) continue;
      const room = k._entRoom && k._entRoom(id); if (!room || !rv.has(room)) continue;
      const v = rv.get(room); (out[v] ||= new Set()).add(type);
    }
    return out;
  }

  // våningens planritning som SVG (rummens konturer, x åt höger, z nedåt som i ritaren)
  svg(v) {
    const R = (this.k._data.room || []).filter((r) => (r.storey || 0) === v && r.poly && r.poly.length > 2);
    const alla = (this.k._data.room || []).filter((r) => r.poly).flatMap((r) => r.poly); if (!alla.length) return "";
    const xs = alla.map((p) => p[0]), zs = alla.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs);
    const b = Math.max(Math.max(...xs) - x0, 0.1), d = Math.max(Math.max(...zs) - z0, 0.1);
    const f = (p) => `${((p[0] - x0) / b * 44 + 2).toFixed(1)},${((p[1] - z0) / d * 32 + 2).toFixed(1)}`;
    return `<svg viewBox="0 0 48 36" aria-hidden="true">${R.map((r) => `<path d="M${r.poly.map(f).join("L")}Z"/>`).join("")}</svg>`;
  }

  update(h) {
    const v = this.info();
    if (!v) { if (this.selected >= 0) this.choose(-1); this.el.hidden = true; return; }
    const H = this.events(h);
    let s = "";
    for (let i = v.n - 1; i >= 0; i--) {   // översta våningen överst, som i huset
      const hv = H[i] ? [...H[i]].join(" · ") : "", n = nameLabel(i, v.n);
      s += `<button type="button" data-v="${i}" aria-pressed="${this.selected === i}" aria-label="${esc(n)}${hv ? `, ${esc(hv.toLowerCase())}` : ""}. ${this.selected === i ? "Visas nu, tryck för hela huset" : "Visa våningen inifrån"}">`
        + `${this.svg(i)}<span>${esc(n)}</span>${hv ? `<span class="hv">${esc(hv)}</span><span class="pr" aria-hidden="true"></span>` : ""}</button>`;
    }
    if (this.selected >= 0) s += `<button type="button" class="alla" data-v="-1" aria-pressed="false">Hela huset</button>`;
    if (s !== this.html_) {
      const f = this.k.shadowRoot.activeElement, fv = f && this.el.contains(f) ? f.dataset.v : null;
      this.el.innerHTML = this.html_ = s;
      if (fv != null) (this.el.querySelector(`[data-v="${fv}"]`) || this.el.querySelector("button")).focus();
    }
    this.el.hidden = false;
  }

  // visa våning i (−1 = hela huset). Övre våningars delar ligger i takgruppen; den valda våningens och de under flyttas
  // till en egen grupp som står kvar när taket lyfts.
  choose(i) {
    const k = this.k, v = this.info(); if (!k._scen) return;
    if (i === this.selected) i = -1;
    this.returnTo();
    this.relocated = [];
    if (i > 0 && v) {
      const g = (this.grp ||= new THREE.Group()); if (!g.parent) k._scen.add(g);
      for (const m of [...k._roof.children]) {
        const storey = this.storeyOf(m); if (storey <= 0 || storey > i) continue;
        // takets material tonas bort i Inne-läget → egen kopia med full täckning medan våningen visas
        const mat = m.material, eg = (x) => { const c = x.clone(); c.opacity = x.userData.baseOp ?? 1; c.transparent = !!x.userData.baseTrans; c.depthWrite = true; return c; };
        m.material = Array.isArray(mat) ? mat.map(eg) : eg(mat);
        this.relocated.push([m, k._roof, mat, m.scale.y, m.position.y]); g.add(m);
        const sk = 0.5;   // = kortets VAGG_INNE. Väggar på den valda våningen sänks som bottenvåningens i Inne-läget (basen står kvar)
        if (storey === i && /^(vagg|dorr|fonster)_/.test(m.name)) { m.scale.y = sk; m.position.y = storey * this.info().h * (1 - sk); }
      }
    }
    const before = this.selected; this.selected = i;
    k._storeyBelow = i > 0 && v ? i * v.h - 0.1 : null;   // N15-13: nålar under den visade våningen tonas
    if (i >= 0 && k._displayMode !== 1) k._assignDisplayMode(1, !k._withoutMotion());
    // kameran glider upp/ned till våningens golv (bara höjden ändras)
    const dy = ((i < 0 ? 0 : i) - (before < 0 ? 0 : before)) * ((v && v.h) || 2.7);
    if (dy && k._controls) k._fly(k._controls.target.clone().setY(k._controls.target.y + dy), k._cam.position.clone().setY(k._cam.position.y + dy));
    k._message && k._message(i < 0 ? "Hela huset visas." : `${nameLabel(i, v.n)} visas inifrån.`);
    this.html_ = ""; this.update(k._hass); k._drawNow();
  }
  // taket sänktes (Ute) → hela huset igen
  displayMode() { if (this.selected >= 0 && this.k._displayMode !== 1) this.choose(-1); }
  returnTo() {
    for (const [m, g, mat, sy, py] of this.relocated) { for (const c of [].concat(m.material)) c.dispose(); m.material = mat; m.scale.y = sy; m.position.y = py; g.add(m); }
    this.relocated = [];
  }
  stop() { delete this.k._assignDisplayMode; this.k._storeyBelow = null; this.returnTo(); this.relocated = []; this.grp && this.grp.removeFromParent(); this.el.remove(); this.st.remove(); }
}
export default Storeys;
