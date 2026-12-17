import { icon } from "./ikoner.js";   // PR3-14: ✕ som ikon
// R5 (PLAN-3D fas R): pekskärm. Ett finger på det valda flyttar (fn/valj.js, fn/inred.js). Här: två fingrar och långtryck.
// - Två fingrar med det första på saken: vrider man fingrarna minst 10° vrids saken (15°-steg, fritt när Fäst är av), annars nyp och panorering.
// - Långtryck, högerklick, Skift+F10 eller menytangenten på det valda: meny med samma val som panelens knappar.
// Metoder på kortets klass (this = kortet).
import { THREE } from "../oversikt.js";

const HOLD_MS = 500, TURN_GR = 10, CCTV_PX = 24, G = 180 / Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const CSS = `.pekm{position:absolute;z-index:6;min-width:min(190px,calc(100% - 16px));max-width:calc(100% - 16px);max-height:calc(100% - 16px);overflow:auto;box-sizing:border-box;padding:6px;display:grid;gap:4px;background:var(--sg-yta);color:var(--sg-text);border:1px solid var(--sg-kant);border-radius:var(--sg-r-stor);box-shadow:0 6px 24px rgba(0,0,0,.45)}
  .pekm .pekh{position:sticky;top:-6px;z-index:1;display:flex;align-items:center;gap:8px;margin:-6px -6px 0;padding:4px 4px 4px 14px;background:linear-gradient(var(--sg-yta-panel),var(--sg-yta-panel)),var(--sg-bakgrund);border-bottom:1px solid var(--sg-linje);border-radius:var(--sg-r-stor) var(--sg-r-stor) 0 0}
  .pekm .pekh span{flex:1;min-width:0;font-weight:700;overflow-wrap:anywhere}.pekm .pekh button{flex:none;min-width:44px;padding:0;text-align:center}.pekm{scroll-padding:64px 0 6px}   /* PNL-7: namnet och ✕ står kvar när menyn rullas */
  .pekm button{min-height:44px;padding:0 14px;text-align:left;font:inherit;color:inherit;background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r);cursor:pointer}
  .pekm button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-1px}`;
export function dependencies() {}

class PointAt {
  _pointAtInit(c) {   // en gång per canvas
    let h = null; c.addEventListener("pointerdown", (e) => { h = e.button === 2 ? { x: e.clientX, y: e.clientY } : null; if (h) return; this._pointAtLast(e); }, { capture: true });
    c.addEventListener("contextmenu", (e) => {
      const n = h; h = null; if (n && Math.hypot(e.clientX - n.x, e.clientY - n.y) >= 8) { e.preventDefault(); return; }   // högerdrag flyttar vyn
      const fm = this._fmActive, iFm = fm && fm.turnedOn && fm.draft && fm.furnish.hits(e, true), v = this._pickedNow(), q = !iFm && v && this._handDisplay(this._finPlace(v.type, v.id) || new THREE.Vector3()), r = c.getBoundingClientRect();
      if (!iFm && !(q && Math.hypot(q[0] - e.clientX + r.left, q[1] - e.clientY + r.top) < 30)) return;
      e.preventDefault(); e.stopImmediatePropagation(); if (e.pointerType === "mouse" || !e.pointerType) this._pointAtMenu(e.clientX, e.clientY);   // finger: hålltimern öppnar
    }, { capture: true });
    c.addEventListener("keydown", (e) => { if ((e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) && this._pointAtMenu()) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true });
  }
  _pointAtLast(e) {   // en låst möbel dras inte, men håll ska ändå ge menyn (Lås upp)
    const fm = this._fmActive; if (e.pointerType === "mouse" || !(fm && fm.turnedOn && fm.draft && fm.last() && fm.furnish.hits(e, true))) return;
    const ac = new AbortController(), o = { capture: true, signal: ac.signal }; let lies = true; const of = () => { lies = false; ac.abort(); };
    document.addEventListener("pointermove", (x) => { if (x.pointerId === e.pointerId && Math.hypot(x.clientX - e.clientX, x.clientY - e.clientY) >= 8) of(); }, o);
    for (const t of ["pointerup", "pointercancel", "pointerdown"]) document.addEventListener(t, of, o);
    this._pointAtHold(e, () => lies && this._fmActive === fm && !!fm.draft, of);
  }
  _pointAtHold(e, remaining, end) {   // finger som ligger still på saken: kvar() = draget har inte börjat, slut() = släpp det
    if (e.pointerType === "mouse") return; const { clientX, clientY } = e;
    setTimeout(() => { if (remaining()) { end(); this._pointAtMenu(clientX, clientY); } }, HOLD_MS);
  }

  // ---------- menyn ----------
  _pointAtChoice() {   // [[text, gör]] för det valda
    const fm = this._fmActive, u = fm && fm.turnedOn && fm.draft, L = [];
    if (fm && fm.turnedOn) {
      if (!u || !u.type || fm.saving) return L; const en = !fm.withIds().length, last = fm.last();
      if (!last) { L.push(["Vrid 90°", () => fm.turn(90)]); if (!u.replaces && !fm.withOn) L.push(["Ta med fler", () => { fm.withOn = true; fm.draw(); fm.notify("Tryck på de möbler som ska följa med."); }]); if (!en || fm.withOn) L.push(["Släpp de andra", () => { fm.withClear(); fm.withOn = false; fm.draw(); this._drawNow(); fm.notify("Bara en möbel flyttas."); }]); }
      if (en && !u.fresh) { L.push(["Duplicera", () => fm.duplicate()]); if (this.isAdmin()) L.push([last ? "Lås upp läget" : "Lås läget", () => this._readToggle("fm", u.id)]); }
      if (en && !last && (u.fresh || u.type !== "modelRef" || u.copyOf || fm.canBeHidden(u.modelRef))) L.push([u.type === "modelRef" && !u.copyOf ? "Dölj" : "Ta bort", () => this._redTakeAway()]);
      return L;
    }
    const v = this._pickedNow(); if (!v) return L; const ids = this._multiIds(), last = this._isLast(v.type, v.id), n = ids ? ` alla ${ids.length}` : "";
    if (!last && (ids || this._chooseIsTurned(v.type, v.id))) L.push(["Vrid 90°", () => this._chooseTurn(90)]);
    if (!last) L.push([this._multiOn ? "Sluta välja flera" : "Välj flera", () => { const b = this._panel.querySelector("[data-fler=turnedOn]"); if (b) b.click(); }]);
    if (ids) L.push(["Släpp gruppen", () => { this._multiOn = false; this._multiRelease("Bara en är vald."); }]);
    if (this.isAdmin()) L.push([ids ? `Lås${n}` : last ? "Lås upp läget" : "Lås läget", () => (ids ? this._multiRead() : this._readToggle(v.type, v.id))]);
    if (ids ? v.type !== "network" && this.isAdmin() : this._panel.querySelector('[data-act="hide"],[data-act="vbort"],[data-n="away"]')) L.push([v.type === "plantItem" || v.type === "network" ? `Ta bort${n}` : `Dölj${n}${ids ? "" : " i 3D"}`, () => this._redTakeAway()]);
    return L;
  }
  _pointAtMenu(x, y) {   // x, y = pekaren; utan dem bredvid saken (tangentbord). Svarar om menyn öppnades
    this._pointAtClose(); const L = this._pointAtChoice(); if (!L.length) return false;
    const frame = this._canvas.parentElement, r = frame.getBoundingClientRect(), c = this._canvas.getBoundingClientRect(), fm = this._fmActive, v = fm && fm.turnedOn ? { type: "fm", id: fm.draft.id } : this._pickedNow();
    if (x == null) { const p = this._finPlace(v.type, v.id), q = (p && this._handDisplay(p)) || [c.width / 2, c.height / 2]; x = c.left + q[0]; y = c.top + q[1]; }
    const el = document.createElement("div"), st = document.createElement("style"), ac = new AbortController(), o = { signal: ac.signal }; st.textContent = CSS;
    el.className = "pekm"; el.setAttribute("role", "menu"); el.setAttribute("aria-label", v.type === "fm" ? fm.draft.nameLabel || "Möbeln" : this._multiIds() ? `${this._multiIds().length} valda` : this._multiName(v.type, v.id));
    const hu = document.createElement("div"), hn = document.createElement("span"), hx = document.createElement("button"); hu.className = "pekh"; hu.setAttribute("role", "none"); hn.setAttribute("aria-hidden", "true"); hn.textContent = el.getAttribute("aria-label");
    hx.type = "button"; hx.tabIndex = -1; hx.setAttribute("role", "menuitem"); hx.setAttribute("aria-label", "Stäng menyn"); hx.innerHTML = icon("x"); hx.addEventListener("click", (e) => { e.stopPropagation(); this._pointAtClose(true); }); hu.append(hn, hx); el.append(hu);
    for (const [t, doIt] of L) { const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "menuitem"); b.tabIndex = -1; b.textContent = t; b.addEventListener("click", (e) => { e.stopPropagation(); this._pointAtClose(true); doIt(); }); el.append(b); }
    el.append(st); frame.append(el); this._pointAtM = { el, ac };
    el.style.left = `${clamp(x - r.left + 8, 8, Math.max(8, r.width - el.offsetWidth - 8))}px`; el.style.top = `${clamp(y - r.top + 8, 8, Math.max(8, r.height - el.offsetHeight - 8))}px`;
    const B = [...el.querySelectorAll("button")]; B.push(B.shift()); B[0].focus({ preventScroll: true });   // första valet får fokus, ✕ sist i pilordningen
    el.addEventListener("keydown", (e) => {
      const i = B.indexOf(this.shadowRoot.activeElement), n = { ArrowDown: (i + 1) % B.length, ArrowUp: (i - 1 + B.length) % B.length, Home: 0, End: B.length - 1 }[e.key];
      if (n != null) { e.preventDefault(); B[n].focus({ preventScroll: true }); B[n].scrollIntoView({ block: "nearest" }); } else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); this._pointAtClose(true); } else if (e.key !== "Enter" && e.key !== " ") return;
      e.stopPropagation();
    }, o);
    document.addEventListener("pointerdown", (e) => { 
      if (e.composedPath().includes(el)) return;
      this._pointAtClose(); if (!e.composedPath().includes(this._canvas)) return;
      e.stopImmediatePropagation(); e.preventDefault();   // trycket som stänger menyn flyttar eller avmarkerar ingenting
    }, { capture: true, signal: ac.signal });
    el.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); }, o);   // menytangenten på Windows: webbläsarens egen meny öppnas inte ovanpå
    return true;
  }
  _pointAtClose(focus) { const m = this._pointAtM; if (!m) return; this._pointAtM = null; m.ac.abort(); m.el.remove(); if (focus) this._canvas.focus({ preventScroll: true }); }

  // ---------- två fingrar ----------
  _pointAtTwo(a, b, y, done) {   // a, b = { id, x, y } (det första fingret höll i saken), y = planet som panoreras. Svarar med { ac }
    const ac = new AbortController(), o = { capture: true, signal: ac.signal }, p = new Map([[a.id, [a.x, a.y]], [b.id, [b.x, b.y]]]), group = !(this._fmActive && this._fmActive.turnedOn) && this._multiIds(), goal = group ? null : this._handGoal(), can = !!group || !!(goal && goal.turn);
    const modeKey = () => { const [q, w] = [...p.values()]; return { l: Math.max(20, Math.hypot(q[0] - w[0], q[1] - w[1])), v: Math.atan2(w[1] - q[1], w[0] - q[0]) * G, m: { clientX: (q[0] + w[0]) / 2, clientY: (q[1] + w[1]) / 2 } }; };
    const point = (e) => { const r = this._canvas.getBoundingClientRect(), s = new THREE.Raycaster(); s.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this._cam); return s.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3()); };
    const start = modeKey(); let f = start, tw = 0, doIt = null, gg = 0;
    document.addEventListener("pointermove", (e) => {
      if (!p.has(e.pointerId) || !this._controls || !this._cam) return; p.set(e.pointerId, [e.clientX, e.clientY]);
      const n = modeKey(); tw += ((n.v - f.v + 540) % 360) - 180;
      if (!doIt) {
        if (can && Math.abs(tw) >= TURN_GR) { doIt = "turn"; if (goal) this._handDrag = { kind: "turn", goal, i: document.createElement("i"), ac: new AbortController(), pid: -1, before: goal.type === "fm" ? null : this._undoPos(goal.type, goal.id), wait: this._saverWait(goal.id), touched: false }; }
        else if (Math.abs(n.l - start.l) > CCTV_PX || Math.hypot(n.m.clientX - start.m.clientX, n.m.clientY - start.m.clientY) > CCTV_PX) doIt = "camera";
      }
      if (doIt === "turn") {
        const s = this._snapNow() ? 15 : 1, d = this._handDrag, t = (goal ? goal.type : this._multi && this._multi.type) === "ent" ? tw : -tw;   // skärmens medurs: symboler räknar åt det hållet
        if (group) { const g = Math.round(t / s) * s; if (g !== gg) { gg = g; this._finSaid(`Vrid alla ${g}°. Släpp för att vrida.`); } }
        else if (d) { const fresh = (((Math.round((goal.aimDir + t) / s) * s) % 360) + 360) % 360; if (fresh !== (d.fresh == null ? goal.aimDir : d.fresh)) { d.fresh = fresh; d.touched = true; this._handTurnTo(goal.type, goal.id, fresh); this._finSaid(`Vinkel ${fresh}°.`); this._drawNow(); } }
      } else if (doIt === "camera") {
        const c = this._controls, before = point(f.m), off = this._cam.position.clone().sub(c.target);
        off.setLength(clamp((off.length() * f.l) / n.l, c.minDistance, c.maxDistance)); this._cam.position.copy(c.target).add(off); this._cam.updateMatrixWorld();
        const after = point(n.m); if (before && after && before.distanceTo(after) < 30) { const w = before.sub(after); w.y = 0; c.target.add(w); this._cam.position.add(w); this._limit(); this._cam.updateMatrixWorld(); }
        this._drawNow();
      }
      f = n;
    }, o);
    const end = (cancel) => { ac.abort(); if (this._pointAtT === t) this._pointAtT = null; if (this._handDrag && doIt === "turn" && goal) this._handEnd(cancel); else if (group && gg && !cancel) this._multiTurn(gg); if (done) done(); }, t = { ac, end };
    for (const n of ["pointerup", "pointercancel"]) document.addEventListener(n, (e) => { if (p.has(e.pointerId)) end(n === "pointercancel"); }, o);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); end(true); } }, o);
    return (this._pointAtT = t);
  }
}
export { PointAt as Methods };   // kortet lägger metoderna på sin klass
