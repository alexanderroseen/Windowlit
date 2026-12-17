// LM-12: hörn på en tillagd slinga eller list. Samma läge "Ändra formen" som husets egna slingor (fn/slinga.js), men det ändrar utkastet i Inred:
// inget sparas förrän man trycker Spara. Redigeraren är ett skal runt kortet (Object.create) där bara läsa, rita, spara och ångra är utbytt.
// LM-15: var en ny avlång lampa börjar. Metoder i fn/foremal.js (this = modulen).
import { TYPES } from "./byggsats.js";
import { wallSurfaces } from "./inred.js";
import { MAX_LENGTH } from "./lampbygge.js";
import { MAX_CORNER, cornerField, cornerLength, cornerWorld } from "./lampbojd.js";

const m1 = (m) => (Math.round(m * 100) / 100).toString().replace(".", ",") + " m", ROOF = /^(roof|edge)$/;

function editor(m) {
  const k = m.k, u = m.draft, id = u.id, plan = TYPES[u.type].modeKey !== "height", ac = new AbortController(), ed = Object.create(k);
  let fixed = "own";
  const up = (f) => (ROOF.test(f) ? u.m[2] / 100 : 0);   // under tak och i takkanten är det överkanten som sitter fast, annars räknas underkanten
  const tonight = ([x, y, z]) => {   // fäst i väggen: ett hörn som hamnat inne i grannväggen flyttas ut till dess yta
    const r = k._roomAt(x, z) || k._roomAt(u.x, u.z), d = u.m[1] / 200 + 0.02; if (!r || !r.box) return [x, y, z];
    const b = wallBox(k._data, r.box, true), j = (v, a, c) => (v < a + d && v > a - 0.2 ? a + d : v > c - d && v < c + 0.2 ? c - d : v); return [j(x, b[0], b[2]), y, j(z, b[1], b[3])];
  };
  const field = (f) => { const o = ROOF.test(f.f) ? up(f.f) : up(fixed), n = cornerField(u, (f.f === "wall" ? f.d[0].map(tonight) : f.d[0]).map(([x, y, z]) => [x, plan ? u.y : y - o, z])); if (!plan) n.height = Math.round((n.y - m.floorUnder({ ...u, ...n })) * 1000) / 10; return n; };
  const error = (f) => {
    const P = f.d[0]; if (P.length > MAX_CORNER) return `Lampan får ha högst ${MAX_CORNER - 2} hörn.`;
    if (cornerLength(P) > MAX_LENGTH) return `Lampan får vara högst ${MAX_LENGTH} meter.`;
    const h = field(f).height; return h < -0.5 ? `Lampan skulle hamna under ${m.underlay(u)}.` : h > 2000 ? "Lampan skulle sitta högre än 20 meter." : null;
  };
  Object.defineProperty(ed, "shadowRoot", { value: k.shadowRoot });   // elementets egna fält går inte att läsa genom skalet
  Object.assign(ed, {
    _panel: m.panel, _lampMove: true, _lampSelected: id, _lampM: new Map([[id, {}]]), _slingEl: null,
    _slingE: { ent: id, d: 0, i: 0, draw: false, fresh: null, start: null, indoor: false },
    _drawNow: () => k._drawNow(), _name: () => u.nameLabel, _isLast: () => m.last(), _slingGoes: () => m.turnedOn && m.draft === u && !!u.type && !m.saving,
    _undoPos: () => ({}), _undoNote() {}, _undoStep() {}, _saverLater() {}, _saverWait: () => () => {},
    _slingNow: () => ({ d: [cornerWorld(u).map(([x, y, z]) => [x, y + up(fixed), z])], cc: 1, s: 0, f: fixed }),
    _slingAssign(_, f) { const n = field(f); if (n.height < 0) n.height = 0; Object.assign(u, n); fixed = f.f; m.land(true); m.showRatio(); },
    _slingOthers(f, performed, text, collect, only) {
      const e = error(f); if (e) { this._slingField(); this._finSaid(e); return false; }
      this._slingAssign(id, f); if (only) this._slingField(); else { this._slingPanel(text); if (!collect) this._slingIsVisible(); } this._finSaid(text + k._collisionText()); return true;
    },
    _slingShow(D, f) { const e = f !== D.f0 && error(f); if (e) return this._finSaid(e); this._slingAssign(id, f); this._slingField(); },
    _slingBack(D) { this._slingAssign(id, D.f0); },
    _lampSave: () => m.notify(`${m.lampText(u)}. ${m.placeText()}`),
    _slingSum: (f) => `${m1(cornerLength(f.d[0]))} lång${u.seg ? `, ${u.seg} lampor` : ""}. Sparas när du trycker ${u.fresh ? "Lägg till" : "Spara"}.`,
    _slingPanel(text) {
      const iImage = m.furnish.iBarsFocus() && k.shadowRoot.activeElement; k._slingPanel.call(this, text); if (iImage) iImage.focus({ preventScroll: true });   // den som använder knapparna i bilden är kvar där
      const p = m.panel, away = (s) => p.querySelectorAll(s).forEach((x) => x.remove()), indoor = !!k._roomAt(u.x, u.z);
      away(".ph .x,[data-sling=part]"); for (const n of ["cc", "s", ...(plan ? ["h1", "h2"] : [])]) { const i = p.querySelector(`[data-slf=${n}]`); if (i) i.closest("label").remove(); }
      if (plan) away("[data-sling=level]"); if (plan || indoor) away("[data-sling=fixed][data-v=roof],[data-sling=fixed][data-v=edge]");   // inne finns bara väggarna att fästa i: modellens tak är yttertaket
      p.querySelector("legend + .slsum").parentElement.querySelector("legend").textContent = "Hela lampan";
    },
    _fly: (...a) => k._fly(...a),
    _slingIsVisible() {   // hörnen utanför bilden, bakom knappraden eller för tätt för ett finger: flyg närmare, som för husets egna slingor
      if (k._fmUp || k._gaOn) return m.furnish.iImage(); if (k._roomAt(u.x, u.z)) m.furnish.indoors();
      k._fmView ||= { p: k._cam.position.clone(), t: k._controls.target.clone(), shown: k._displayMode };
      k._cam.updateMatrixWorld(); k._slingIsVisible.call(Object.create(this, { _panel: { value: { getBoundingClientRect: () => { const r = k._canvas.getBoundingClientRect(), b = m.furnish.bars.getBoundingClientRect(); return { width: r.width, top: b.height ? b.top : r.bottom }; } } } }));
    },
    _showLamp() { const iImage = m.furnish.iBarsFocus(); m.cornerClose(); m.draw(); const b = iImage ? m.furnish.bars.querySelector(".hu") : m.panel.querySelector("[data-fm=corner]"); if (b) b.focus({ preventScroll: true }); },
    teardown() { this._slingOf(); ac.abort(); if (this._slingEl) this._slingEl.remove(); m.panel.removeAttribute("aria-label"); },
  });
  const o = { signal: ac.signal }, turnedOn = (t, f) => m.panel.addEventListener(t, f, o);
  turnedOn("click", (e) => { const b = e.target.closest("[data-sling]"); if (b) { e.stopPropagation(); ed._slingClick(b.dataset.sling, b.dataset.v); } });
  turnedOn("change", (e) => { if (e.target.dataset.slf) { e.stopPropagation(); ed._slingWrite(e.target); } });
  turnedOn("keydown", (e) => { if (e.key === "Enter" && e.target.dataset.slf) { e.preventDefault(); e.stopPropagation(); ed._slingWrite(e.target); } });
  k._canvas.addEventListener("pointerdown", (e) => { if (!k._cctv && !k._gaOn) ed._slingPress(e); }, { capture: true, signal: ac.signal });
  return ed;
}

// rummets ruta går in i väggarna: flytta varje sida till väggens yta (en öppen sida står kvar)
function wallBox(d, box, open) {
  return box.map((v, i) => {
    const j = i % 2, s = i < 2 ? 1 : -1, [o1, o2] = [box[1 - j], box[3 - j]];
    const L = wallSurfaces(d).filter((w) => w.n[j] * s > 0.99 && w.y1 < 1 && Math.abs(w.a[j] - v) < 0.25 && Math.min(Math.max(w.a[1 - j], w.b[1 - j]), o2) - Math.max(Math.min(w.a[1 - j], w.b[1 - j]), o1) > 0.2).map((w) => w.a[j] * s);
    return L.length ? Math.max(...L) * s : open ? -s * Infinity : v;
  });
}

export const CORNER = {
  cornerOpenUp() {
    const u = this.draft; if (!u || !this.lampLong(u) || this.busy() || this.k._readStop("fm", u.id) || this.withStop()) return;
    this.cornerEd = editor(this); this.showRatio(); this.draw(); this.cornerEd._slingIsVisible();
    const b = this.panel.querySelector("[data-sling=draw]"); if (b) b.focus({ preventScroll: true });
    this.notify("Dra i de runda handtagen, eller tryck Dela på mitten för att få ett hörn.");
  },
  cornerClose() { const e = this.cornerEd; if (!e) return; this.cornerEd = null; e.teardown(); if (this.draft && this.draft.type) this.showRatio(); },
  cornerRat() {   // rak igen, lika lång, med mitten kvar
    const u = this.draft; if (!u || !u.corner) return; u.corner = undefined; this.showRatio(); this.draw(); this.furnish.iImage(); this.notify(`Lampan är rak. ${this.placeText()}`);
    const b = this.panel.querySelector("[data-fm=corner]"); if (b) b.focus({ preventScroll: true });
  },
  cornerHtml(u) {
    return `<p>${u.corner ? `${this.lampText(u)}.` : "Går lampan runt ett hörn eller upp och ned? Ändra formen."}</p><div class="fmk"><button type="button" data-fm="corner">Ändra formen</button>${u.corner ? `<button type="button" data-fm="hornrat">Gör rak</button>` : ""}</div>`;
  },
  // LM-15: en ny avlång lampa inne börjar där den får plats: mitt i rummet (en list längs en vägg), annars längs väggarna runt hörnen
  lampStart(u) {
    const r = this.k._roomAt(u.x, u.z), b = r && r.box && wallBox(this.k._data, r.box); if (!b || u.corner || !this.lampLong(u)) return;
    const L = u.m[0] / 100, d = u.m[1] / 200 + 0.02, W = b[2] - b[0], D = b[3] - b[1], x = (b[0] + b[2]) / 2, z = (b[1] + b[3]) / 2, list = u.type === "lm_list", before = { x: u.x, z: u.z, aimDir: u.aimDir, m: u.m, corner: undefined }, F = [];
    const alongX = (zz) => L < W - 0.1 && F.push({ x, z: zz, aimDir: 0 }), alongZ = (xx) => L < D - 0.1 && F.push({ x: xx, z, aimDir: 90 });
    const middle = () => { if (W >= D) { alongX(z); alongZ(x); } else { alongZ(x); alongX(z); } }, wall = () => { alongX(b[1] + d); alongX(b[3] - d); alongZ(b[0] + d); alongZ(b[2] - d); };
    if (list) { wall(); middle(); } else { middle(); wall(); }
    const R = [[b[0] + d, b[1] + d], [b[2] - d, b[1] + d], [b[2] - d, b[3] - d], [b[0] + d, b[3] - d]];
    for (let s = 0; s < 4; s++) {   // från vart och ett av rummets hörn, längs väggarna tills längden är slut
      const P = [[R[s][0], 0, R[s][1]]]; let remaining = L;
      for (let i = 1; i < 5 && remaining > 0.02; i++) { const a = P[P.length - 1], q = R[(s + i) % 4], l = Math.hypot(q[0] - a[0], q[1] - a[2]), t = Math.min(1, (i === 4 ? Math.min(remaining, l - 0.05) : remaining) / l); P.push([a[0] + (q[0] - a[0]) * t, 0, a[2] + (q[1] - a[2]) * t]); remaining -= l * t; }
      if (remaining <= 0.02) { const { y, m, ...n } = cornerField({ ...u, aimDir: 0 }, P); F.push(n); }
    }
    let bestOf = null;
    for (const f of F) { Object.assign(u, before, f); this.land(true); const n = this.k._collisions().length; if (!bestOf || n < bestOf.n) bestOf = { n, f }; if (!n) break; }
    Object.assign(u, before, bestOf ? bestOf.f : {}); this.land(true);
  },
};
