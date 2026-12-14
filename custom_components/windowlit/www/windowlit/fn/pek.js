import { ikon } from "./ikoner.js";   // PR3-14: ✕ som ikon
// R5 (PLAN-3D fas R): pekskärm. Ett finger på det valda flyttar (fn/valj.js, fn/inred.js). Här: två fingrar och långtryck.
// - Två fingrar med det första på saken: vrider man fingrarna minst 10° vrids saken (15°-steg, fritt när Fäst är av), annars nyp och panorering.
// - Långtryck, högerklick, Skift+F10 eller menytangenten på det valda: meny med samma val som panelens knappar.
// Metoder på kortets klass (this = kortet).
import { THREE } from "../oversikt.js";

const HALL_MS = 500, VRID_GR = 10, KAM_PX = 24, G = 180 / Math.PI, klamp = (v, a, b) => Math.min(b, Math.max(a, v));
const CSS = `.pekm{position:absolute;z-index:6;min-width:min(190px,calc(100% - 16px));max-width:calc(100% - 16px);max-height:calc(100% - 16px);overflow:auto;box-sizing:border-box;padding:6px;display:grid;gap:4px;background:var(--sg-yta);color:var(--sg-text);border:1px solid var(--sg-kant);border-radius:var(--sg-r-stor);box-shadow:0 6px 24px rgba(0,0,0,.45)}
  .pekm .pekh{position:sticky;top:-6px;z-index:1;display:flex;align-items:center;gap:8px;margin:-6px -6px 0;padding:4px 4px 4px 14px;background:linear-gradient(var(--sg-yta-panel),var(--sg-yta-panel)),var(--sg-bakgrund);border-bottom:1px solid var(--sg-linje);border-radius:var(--sg-r-stor) var(--sg-r-stor) 0 0}
  .pekm .pekh span{flex:1;min-width:0;font-weight:700;overflow-wrap:anywhere}.pekm .pekh button{flex:none;min-width:44px;padding:0;text-align:center}.pekm{scroll-padding:64px 0 6px}   /* PNL-7: namnet och ✕ står kvar när menyn rullas */
  .pekm button{min-height:44px;padding:0 14px;text-align:left;font:inherit;color:inherit;background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r);cursor:pointer}
  .pekm button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-1px}`;
export function beroenden() {}

class Pek {
  _pekInit(c) {   // en gång per canvas
    let h = null; c.addEventListener("pointerdown", (e) => { h = e.button === 2 ? { x: e.clientX, y: e.clientY } : null; if (h) return; this._pekLast(e); }, { capture: true });
    c.addEventListener("contextmenu", (e) => {
      const n = h; h = null; if (n && Math.hypot(e.clientX - n.x, e.clientY - n.y) >= 8) { e.preventDefault(); return; }   // högerdrag flyttar vyn
      const fm = this._fmAktiv, iFm = fm && fm.pa && fm.utkast && fm.inred.traffar(e, true), v = this._valtNu(), q = !iFm && v && this._handSkarm(this._finPlats(v.typ, v.id) || new THREE.Vector3()), r = c.getBoundingClientRect();
      if (!iFm && !(q && Math.hypot(q[0] - e.clientX + r.left, q[1] - e.clientY + r.top) < 30)) return;
      e.preventDefault(); e.stopImmediatePropagation(); if (e.pointerType === "mouse" || !e.pointerType) this._pekMeny(e.clientX, e.clientY);   // finger: hålltimern öppnar
    }, { capture: true });
    c.addEventListener("keydown", (e) => { if ((e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) && this._pekMeny()) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true });
  }
  _pekLast(e) {   // en låst möbel dras inte, men håll ska ändå ge menyn (Lås upp)
    const fm = this._fmAktiv; if (e.pointerType === "mouse" || !(fm && fm.pa && fm.utkast && fm.last() && fm.inred.traffar(e, true))) return;
    const ac = new AbortController(), o = { capture: true, signal: ac.signal }; let ligger = true; const av = () => { ligger = false; ac.abort(); };
    document.addEventListener("pointermove", (x) => { if (x.pointerId === e.pointerId && Math.hypot(x.clientX - e.clientX, x.clientY - e.clientY) >= 8) av(); }, o);
    for (const t of ["pointerup", "pointercancel", "pointerdown"]) document.addEventListener(t, av, o);
    this._pekHall(e, () => ligger && this._fmAktiv === fm && !!fm.utkast, av);
  }
  _pekHall(e, kvar, slut) {   // finger som ligger still på saken: kvar() = draget har inte börjat, slut() = släpp det
    if (e.pointerType === "mouse") return; const { clientX, clientY } = e;
    setTimeout(() => { if (kvar()) { slut(); this._pekMeny(clientX, clientY); } }, HALL_MS);
  }

  // ---------- menyn ----------
  _pekVal() {   // [[text, gör]] för det valda
    const fm = this._fmAktiv, u = fm && fm.pa && fm.utkast, L = [];
    if (fm && fm.pa) {
      if (!u || !u.typ || fm.sparar) return L; const en = !fm.medIds().length, last = fm.last();
      if (!last) { L.push(["Vrid 90°", () => fm.vrid(90)]); if (!u.ersatter && !fm.medPa) L.push(["Ta med fler", () => { fm.medPa = true; fm.rita(); fm.meddela("Tryck på de möbler som ska följa med."); }]); if (!en || fm.medPa) L.push(["Släpp de andra", () => { fm.medRensa(); fm.medPa = false; fm.rita(); this._ritaNu(); fm.meddela("Bara en möbel flyttas."); }]); }
      if (en && !u.ny) { L.push(["Duplicera", () => fm.dubblera()]); if (this.arAdmin()) L.push([last ? "Lås upp läget" : "Lås läget", () => this._lasVaxla("fm", u.id)]); }
      if (en && !last && (u.ny || u.typ !== "modell" || u.kopia || fm.kanDoljas(u.modell))) L.push([u.typ === "modell" && !u.kopia ? "Dölj" : "Ta bort", () => this._redTaBort()]);
      return L;
    }
    const v = this._valtNu(); if (!v) return L; const ids = this._flerIds(), last = this._arLast(v.typ, v.id), n = ids ? ` alla ${ids.length}` : "";
    if (!last && (ids || this._valjVrids(v.typ, v.id))) L.push(["Vrid 90°", () => this._valjVrid(90)]);
    if (!last) L.push([this._flerPa ? "Sluta välja flera" : "Välj flera", () => { const b = this._panel.querySelector("[data-fler=pa]"); if (b) b.click(); }]);
    if (ids) L.push(["Släpp gruppen", () => { this._flerPa = false; this._flerSlapp("Bara en är vald."); }]);
    if (this.arAdmin()) L.push([ids ? `Lås${n}` : last ? "Lås upp läget" : "Lås läget", () => (ids ? this._flerLas() : this._lasVaxla(v.typ, v.id))]);
    if (ids ? v.typ !== "nat" && this.arAdmin() : this._panel.querySelector('[data-act="dolj"],[data-act="vbort"],[data-n="bort"]')) L.push([v.typ === "vaxt" || v.typ === "nat" ? `Ta bort${n}` : `Dölj${n}${ids ? "" : " i 3D"}`, () => this._redTaBort()]);
    return L;
  }
  _pekMeny(x, y) {   // x, y = pekaren; utan dem bredvid saken (tangentbord). Svarar om menyn öppnades
    this._pekStang(); const L = this._pekVal(); if (!L.length) return false;
    const ram = this._canvas.parentElement, r = ram.getBoundingClientRect(), c = this._canvas.getBoundingClientRect(), fm = this._fmAktiv, v = fm && fm.pa ? { typ: "fm", id: fm.utkast.id } : this._valtNu();
    if (x == null) { const p = this._finPlats(v.typ, v.id), q = (p && this._handSkarm(p)) || [c.width / 2, c.height / 2]; x = c.left + q[0]; y = c.top + q[1]; }
    const el = document.createElement("div"), st = document.createElement("style"), ac = new AbortController(), o = { signal: ac.signal }; st.textContent = CSS;
    el.className = "pekm"; el.setAttribute("role", "menu"); el.setAttribute("aria-label", v.typ === "fm" ? fm.utkast.namn || "Möbeln" : this._flerIds() ? `${this._flerIds().length} valda` : this._flerNamn(v.typ, v.id));
    const hu = document.createElement("div"), hn = document.createElement("span"), hx = document.createElement("button"); hu.className = "pekh"; hu.setAttribute("role", "none"); hn.setAttribute("aria-hidden", "true"); hn.textContent = el.getAttribute("aria-label");
    hx.type = "button"; hx.tabIndex = -1; hx.setAttribute("role", "menuitem"); hx.setAttribute("aria-label", "Stäng menyn"); hx.innerHTML = ikon("x"); hx.addEventListener("click", (e) => { e.stopPropagation(); this._pekStang(true); }); hu.append(hn, hx); el.append(hu);
    for (const [t, gor] of L) { const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "menuitem"); b.tabIndex = -1; b.textContent = t; b.addEventListener("click", (e) => { e.stopPropagation(); this._pekStang(true); gor(); }); el.append(b); }
    el.append(st); ram.append(el); this._pekM = { el, ac };
    el.style.left = `${klamp(x - r.left + 8, 8, Math.max(8, r.width - el.offsetWidth - 8))}px`; el.style.top = `${klamp(y - r.top + 8, 8, Math.max(8, r.height - el.offsetHeight - 8))}px`;
    const B = [...el.querySelectorAll("button")]; B.push(B.shift()); B[0].focus({ preventScroll: true });   // första valet får fokus, ✕ sist i pilordningen
    el.addEventListener("keydown", (e) => {
      const i = B.indexOf(this.shadowRoot.activeElement), n = { ArrowDown: (i + 1) % B.length, ArrowUp: (i - 1 + B.length) % B.length, Home: 0, End: B.length - 1 }[e.key];
      if (n != null) { e.preventDefault(); B[n].focus({ preventScroll: true }); B[n].scrollIntoView({ block: "nearest" }); } else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); this._pekStang(true); } else if (e.key !== "Enter" && e.key !== " ") return;
      e.stopPropagation();
    }, o);
    document.addEventListener("pointerdown", (e) => { 
      if (e.composedPath().includes(el)) return;
      this._pekStang(); if (!e.composedPath().includes(this._canvas)) return;
      e.stopImmediatePropagation(); e.preventDefault();   // trycket som stänger menyn flyttar eller avmarkerar ingenting
    }, { capture: true, signal: ac.signal });
    el.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); }, o);   // menytangenten på Windows: webbläsarens egen meny öppnas inte ovanpå
    return true;
  }
  _pekStang(fokus) { const m = this._pekM; if (!m) return; this._pekM = null; m.ac.abort(); m.el.remove(); if (fokus) this._canvas.focus({ preventScroll: true }); }

  // ---------- två fingrar ----------
  _pekTva(a, b, y, klar) {   // a, b = { id, x, y } (det första fingret höll i saken), y = planet som panoreras. Svarar med { ac }
    const ac = new AbortController(), o = { capture: true, signal: ac.signal }, p = new Map([[a.id, [a.x, a.y]], [b.id, [b.x, b.y]]]), grupp = !(this._fmAktiv && this._fmAktiv.pa) && this._flerIds(), mal = grupp ? null : this._handMal(), kan = !!grupp || !!(mal && mal.vrid);
    const lage = () => { const [q, w] = [...p.values()]; return { l: Math.max(20, Math.hypot(q[0] - w[0], q[1] - w[1])), v: Math.atan2(w[1] - q[1], w[0] - q[0]) * G, m: { clientX: (q[0] + w[0]) / 2, clientY: (q[1] + w[1]) / 2 } }; };
    const punkt = (e) => { const r = this._canvas.getBoundingClientRect(), s = new THREE.Raycaster(); s.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this._cam); return s.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3()); };
    const start = lage(); let f = start, tw = 0, gor = null, gg = 0;
    document.addEventListener("pointermove", (e) => {
      if (!p.has(e.pointerId) || !this._controls || !this._cam) return; p.set(e.pointerId, [e.clientX, e.clientY]);
      const n = lage(); tw += ((n.v - f.v + 540) % 360) - 180;
      if (!gor) {
        if (kan && Math.abs(tw) >= VRID_GR) { gor = "vrid"; if (mal) this._handDrag = { slag: "vrid", mal, i: document.createElement("i"), ac: new AbortController(), pid: -1, fore: mal.typ === "fm" ? null : this._angraPos(mal.typ, mal.id), vant: this._sparVanta(mal.id), rord: false }; }
        else if (Math.abs(n.l - start.l) > KAM_PX || Math.hypot(n.m.clientX - start.m.clientX, n.m.clientY - start.m.clientY) > KAM_PX) gor = "kamera";
      }
      if (gor === "vrid") {
        const s = this._snappNu() ? 15 : 1, d = this._handDrag, t = (mal ? mal.typ : this._fler && this._fler.typ) === "ent" ? tw : -tw;   // skärmens medurs: symboler räknar åt det hållet
        if (grupp) { const g = Math.round(t / s) * s; if (g !== gg) { gg = g; this._finSag(`Vrid alla ${g}°. Släpp för att vrida.`); } }
        else if (d) { const ny = (((Math.round((mal.rikt + t) / s) * s) % 360) + 360) % 360; if (ny !== (d.ny == null ? mal.rikt : d.ny)) { d.ny = ny; d.rord = true; this._handVridTill(mal.typ, mal.id, ny); this._finSag(`Vinkel ${ny}°.`); this._ritaNu(); } }
      } else if (gor === "kamera") {
        const c = this._controls, fore = punkt(f.m), off = this._cam.position.clone().sub(c.target);
        off.setLength(klamp((off.length() * f.l) / n.l, c.minDistance, c.maxDistance)); this._cam.position.copy(c.target).add(off); this._cam.updateMatrixWorld();
        const efter = punkt(n.m); if (fore && efter && fore.distanceTo(efter) < 30) { const w = fore.sub(efter); w.y = 0; c.target.add(w); this._cam.position.add(w); this._begransa(); this._cam.updateMatrixWorld(); }
        this._ritaNu();
      }
      f = n;
    }, o);
    const slut = (avbryt) => { ac.abort(); if (this._pekT === t) this._pekT = null; if (this._handDrag && gor === "vrid" && mal) this._handSlut(avbryt); else if (grupp && gg && !avbryt) this._flerVrid(gg); if (klar) klar(); }, t = { ac, slut };
    for (const n of ["pointerup", "pointercancel"]) document.addEventListener(n, (e) => { if (p.has(e.pointerId)) slut(n === "pointercancel"); }, o);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); slut(true); } }, o);
    return (this._pekT = t);
  }
}
export { Pek as Metoder };   // kortet lägger metoderna på sin klass
