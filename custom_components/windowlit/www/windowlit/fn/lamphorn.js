// LM-12: hörn på en tillagd slinga eller list. Samma läge "Ändra formen" som husets egna slingor (fn/slinga.js), men det ändrar utkastet i Inred:
// inget sparas förrän man trycker Spara. Redigeraren är ett skal runt kortet (Object.create) där bara läsa, rita, spara och ångra är utbytt.
// LM-15: var en ny avlång lampa börjar. Metoder i fn/foremal.js (this = modulen).
import { TYPER } from "./byggsats.js";
import { vaggYtor } from "./inred.js";
import { MAX_LANGD } from "./lampbygge.js";
import { MAX_HORN, hornFalt, hornLangd, hornVarld } from "./lampbojd.js";

const m1 = (m) => (Math.round(m * 100) / 100).toString().replace(".", ",") + " m", TAK = /^(tak|kant)$/;

function redigerare(m) {
  const k = m.k, u = m.utkast, id = u.id, plan = TYPER[u.typ].lage !== "hojd", ac = new AbortController(), ed = Object.create(k);
  let fast = "egen";
  const upp = (f) => (TAK.test(f) ? u.m[2] / 100 : 0);   // under tak och i takkanten är det överkanten som sitter fast, annars räknas underkanten
  const inat = ([x, y, z]) => {   // fäst i väggen: ett hörn som hamnat inne i grannväggen flyttas ut till dess yta
    const r = k._rumVid(x, z) || k._rumVid(u.x, u.z), d = u.m[1] / 200 + 0.02; if (!r || !r.box) return [x, y, z];
    const b = vaggBox(k._data, r.box, true), j = (v, a, c) => (v < a + d && v > a - 0.2 ? a + d : v > c - d && v < c + 0.2 ? c - d : v); return [j(x, b[0], b[2]), y, j(z, b[1], b[3])];
  };
  const falt = (f) => { const o = TAK.test(f.f) ? upp(f.f) : upp(fast), n = hornFalt(u, (f.f === "vagg" ? f.d[0].map(inat) : f.d[0]).map(([x, y, z]) => [x, plan ? u.y : y - o, z])); if (!plan) n.hojd = Math.round((n.y - m.golvUnder({ ...u, ...n })) * 1000) / 10; return n; };
  const fel = (f) => {
    const P = f.d[0]; if (P.length > MAX_HORN) return `Lampan får ha högst ${MAX_HORN - 2} hörn.`;
    if (hornLangd(P) > MAX_LANGD) return `Lampan får vara högst ${MAX_LANGD} meter.`;
    const h = falt(f).hojd; return h < -0.5 ? `Lampan skulle hamna under ${m.underlag(u)}.` : h > 2000 ? "Lampan skulle sitta högre än 20 meter." : null;
  };
  Object.defineProperty(ed, "shadowRoot", { value: k.shadowRoot });   // elementets egna fält går inte att läsa genom skalet
  Object.assign(ed, {
    _panel: m.panel, _lampFlytt: true, _lampVald: id, _lampM: new Map([[id, {}]]), _slingEl: null,
    _slingE: { ent: id, d: 0, i: 0, rita: false, ny: null, start: null, inne: false },
    _ritaNu: () => k._ritaNu(), _namn: () => u.namn, _arLast: () => m.last(), _slingGar: () => m.pa && m.utkast === u && !!u.typ && !m.sparar,
    _angraPos: () => ({}), _angraNotera() {}, _angraSteg() {}, _sparSen() {}, _sparVanta: () => () => {},
    _slingNu: () => ({ d: [hornVarld(u).map(([x, y, z]) => [x, y + upp(fast), z])], cc: 1, s: 0, f: fast }),
    _slingSatt(_, f) { const n = falt(f); if (n.hojd < 0) n.hojd = 0; Object.assign(u, n); fast = f.f; m.landa(true); m.visaForh(); },
    _slingAndra(f, gjort, text, samla, bara) {
      const e = fel(f); if (e) { this._slingFalt(); this._finSag(e); return false; }
      this._slingSatt(id, f); if (bara) this._slingFalt(); else { this._slingPanel(text); if (!samla) this._slingSyns(); } this._finSag(text + k._krockText()); return true;
    },
    _slingVisa(D, f) { const e = f !== D.f0 && fel(f); if (e) return this._finSag(e); this._slingSatt(id, f); this._slingFalt(); },
    _slingAter(D) { this._slingSatt(id, D.f0); },
    _lampSpara: () => m.meddela(`${m.lampText(u)}. ${m.platsText()}`),
    _slingSumma: (f) => `${m1(hornLangd(f.d[0]))} lång${u.seg ? `, ${u.seg} lampor` : ""}. Sparas när du trycker ${u.ny ? "Lägg till" : "Spara"}.`,
    _slingPanel(text) {
      const iBild = m.inred.iBarFokus() && k.shadowRoot.activeElement; k._slingPanel.call(this, text); if (iBild) iBild.focus({ preventScroll: true });   // den som använder knapparna i bilden är kvar där
      const p = m.panel, bort = (s) => p.querySelectorAll(s).forEach((x) => x.remove()), inne = !!k._rumVid(u.x, u.z);
      bort(".ph .x,[data-sling=del]"); for (const n of ["cc", "s", ...(plan ? ["h1", "h2"] : [])]) { const i = p.querySelector(`[data-slf=${n}]`); if (i) i.closest("label").remove(); }
      if (plan) bort("[data-sling=niva]"); if (plan || inne) bort("[data-sling=fast][data-v=tak],[data-sling=fast][data-v=kant]");   // inne finns bara väggarna att fästa i: modellens tak är yttertaket
      p.querySelector("legend + .slsum").parentElement.querySelector("legend").textContent = "Hela lampan";
    },
    _flyg: (...a) => k._flyg(...a),
    _slingSyns() {   // hörnen utanför bilden, bakom knappraden eller för tätt för ett finger: flyg närmare, som för husets egna slingor
      if (k._fmUpp || k._gaPa) return m.inred.iBild(); if (k._rumVid(u.x, u.z)) m.inred.inomhus();
      k._fmVy ||= { p: k._cam.position.clone(), t: k._controls.target.clone(), vis: k._visning };
      k._cam.updateMatrixWorld(); k._slingSyns.call(Object.create(this, { _panel: { value: { getBoundingClientRect: () => { const r = k._canvas.getBoundingClientRect(), b = m.inred.bar.getBoundingClientRect(); return { width: r.width, top: b.height ? b.top : r.bottom }; } } } }));
    },
    _visaLamp() { const iBild = m.inred.iBarFokus(); m.hornStang(); m.rita(); const b = iBild ? m.inred.bar.querySelector(".hu") : m.panel.querySelector("[data-fm=horn]"); if (b) b.focus({ preventScroll: true }); },
    riv() { this._slingAv(); ac.abort(); if (this._slingEl) this._slingEl.remove(); m.panel.removeAttribute("aria-label"); },
  });
  const o = { signal: ac.signal }, pa = (t, f) => m.panel.addEventListener(t, f, o);
  pa("click", (e) => { const b = e.target.closest("[data-sling]"); if (b) { e.stopPropagation(); ed._slingKlick(b.dataset.sling, b.dataset.v); } });
  pa("change", (e) => { if (e.target.dataset.slf) { e.stopPropagation(); ed._slingSkriv(e.target); } });
  pa("keydown", (e) => { if (e.key === "Enter" && e.target.dataset.slf) { e.preventDefault(); e.stopPropagation(); ed._slingSkriv(e.target); } });
  k._canvas.addEventListener("pointerdown", (e) => { if (!k._kam && !k._gaPa) ed._slingTryck(e); }, { capture: true, signal: ac.signal });
  return ed;
}

// rummets ruta går in i väggarna: flytta varje sida till väggens yta (en öppen sida står kvar)
function vaggBox(d, box, oppen) {
  return box.map((v, i) => {
    const j = i % 2, s = i < 2 ? 1 : -1, [o1, o2] = [box[1 - j], box[3 - j]];
    const L = vaggYtor(d).filter((w) => w.n[j] * s > 0.99 && w.y1 < 1 && Math.abs(w.a[j] - v) < 0.25 && Math.min(Math.max(w.a[1 - j], w.b[1 - j]), o2) - Math.max(Math.min(w.a[1 - j], w.b[1 - j]), o1) > 0.2).map((w) => w.a[j] * s);
    return L.length ? Math.max(...L) * s : oppen ? -s * Infinity : v;
  });
}

export const HORN = {
  hornOppna() {
    const u = this.utkast; if (!u || !this.lampLang(u) || this.upptagen() || this.k._lasStopp("fm", u.id) || this.medStopp()) return;
    this.hornEd = redigerare(this); this.visaForh(); this.rita(); this.hornEd._slingSyns();
    const b = this.panel.querySelector("[data-sling=rita]"); if (b) b.focus({ preventScroll: true });
    this.meddela("Dra i de runda handtagen, eller tryck Dela på mitten för att få ett hörn.");
  },
  hornStang() { const e = this.hornEd; if (!e) return; this.hornEd = null; e.riv(); if (this.utkast && this.utkast.typ) this.visaForh(); },
  hornRat() {   // rak igen, lika lång, med mitten kvar
    const u = this.utkast; if (!u || !u.horn) return; u.horn = undefined; this.visaForh(); this.rita(); this.inred.iBild(); this.meddela(`Lampan är rak. ${this.platsText()}`);
    const b = this.panel.querySelector("[data-fm=horn]"); if (b) b.focus({ preventScroll: true });
  },
  hornHtml(u) {
    return `<p>${u.horn ? `${this.lampText(u)}.` : "Går lampan runt ett hörn eller upp och ned? Ändra formen."}</p><div class="fmk"><button type="button" data-fm="horn">Ändra formen</button>${u.horn ? `<button type="button" data-fm="hornrat">Gör rak</button>` : ""}</div>`;
  },
  // LM-15: en ny avlång lampa inne börjar där den får plats: mitt i rummet (en list längs en vägg), annars längs väggarna runt hörnen
  lampStart(u) {
    const r = this.k._rumVid(u.x, u.z), b = r && r.box && vaggBox(this.k._data, r.box); if (!b || u.horn || !this.lampLang(u)) return;
    const L = u.m[0] / 100, d = u.m[1] / 200 + 0.02, W = b[2] - b[0], D = b[3] - b[1], x = (b[0] + b[2]) / 2, z = (b[1] + b[3]) / 2, list = u.typ === "lm_list", fore = { x: u.x, z: u.z, rikt: u.rikt, m: u.m, horn: undefined }, F = [];
    const langsX = (zz) => L < W - 0.1 && F.push({ x, z: zz, rikt: 0 }), langsZ = (xx) => L < D - 0.1 && F.push({ x: xx, z, rikt: 90 });
    const mitt = () => { if (W >= D) { langsX(z); langsZ(x); } else { langsZ(x); langsX(z); } }, vagg = () => { langsX(b[1] + d); langsX(b[3] - d); langsZ(b[0] + d); langsZ(b[2] - d); };
    if (list) { vagg(); mitt(); } else { mitt(); vagg(); }
    const R = [[b[0] + d, b[1] + d], [b[2] - d, b[1] + d], [b[2] - d, b[3] - d], [b[0] + d, b[3] - d]];
    for (let s = 0; s < 4; s++) {   // från vart och ett av rummets hörn, längs väggarna tills längden är slut
      const P = [[R[s][0], 0, R[s][1]]]; let kvar = L;
      for (let i = 1; i < 5 && kvar > 0.02; i++) { const a = P[P.length - 1], q = R[(s + i) % 4], l = Math.hypot(q[0] - a[0], q[1] - a[2]), t = Math.min(1, (i === 4 ? Math.min(kvar, l - 0.05) : kvar) / l); P.push([a[0] + (q[0] - a[0]) * t, 0, a[2] + (q[1] - a[2]) * t]); kvar -= l * t; }
      if (kvar <= 0.02) { const { y, m, ...n } = hornFalt({ ...u, rikt: 0 }, P); F.push(n); }
    }
    let bast = null;
    for (const f of F) { Object.assign(u, fore, f); this.landa(true); const n = this.k._krockar().length; if (!bast || n < bast.n) bast = { n, f }; if (!n) break; }
    Object.assign(u, fore, bast ? bast.f : {}); this.landa(true);
  },
};
