// R3b (PLAN-3D fas R): handtag i bilden för det valda, mått till andra saker och linjering mot grannar.
// - ↻ dras runt saken: 15°-steg, fritt med Alt eller när Fäst är av. Möbler, rörelsesensorer och avlånga lampor.
// - ↕ ändrar höjden (5 cm-steg, fritt 1 cm) på lampor och sensorer som sitter på vägg eller egen höjd.
// - Handtagen är dolda för skärmläsare: samma sak görs med R, fälten för vinkel och höjd i panelen.
// - Linjering: en möbel som dras fastnar kant mot kant eller mitt mot mitt med en annan möbel, och en hjälplinje visar vilken.
// Metoder på kortets klass (this = kortet).
import { THREE, styleEl } from "../oversikt.js";
import { family } from "./byggsats.js";
import { axes } from "./inred.js";

const G = 180 / Math.PI, STEP = 15;
export function dependencies() {}
const CSS = `.hand{position:absolute;inset:0;overflow:hidden;pointer-events:none}.hand i[hidden],.hand[hidden]{display:none}
  .hand i{position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;pointer-events:auto;touch-action:none;display:grid;place-items:center;cursor:grab;font:700 20px/1 system-ui,sans-serif}
  .hand i::before{content:attr(data-t);box-sizing:border-box;width:34px;height:34px;display:grid;place-items:center;border-radius:50%;background:var(--sg-aktiv);color:var(--sg-aktiv-text);border:2px solid var(--sg-aktiv-text);box-shadow:0 0 0 1.5px #fff}
  .hand i.tar{cursor:grabbing}.hand i.tar::before{background:#fff;color:#111}`;

class DoorHandle {
  _handEl() {
    if (this._handE && this._handE.isConnected) return this._handE;
    const st = styleEl(CSS);
    const el = this._handE = document.createElement("div"); el.className = "hand"; el.hidden = true; el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<i data-t="↻" data-h="turn" title="Dra för att vrida"></i><i data-t="↕" data-h="height" title="Dra för att ändra höjden"></i>';
    el.append(st); this._canvas.after(el);
    for (const i of el.querySelectorAll("i")) i.addEventListener("pointerdown", (e) => this._handTake(e, i));
    return el;
  }
  _handGoal() {   // det som har handtag nu: { typ, id, p, rikt, r (halva storleken), hojd }
    const m = this._fmActive;
    if (m && m.turnedOn) {
      if (!m.furnish || !m.furnish.active() || !m.ratio) return null;
      const q = m.furnish.measure(); return { type: "fm", id: m.draft.id, p: new THREE.Vector3(q.x, m.furnish.height(q), q.z), aimDir: q.aimDir, r: q.d / 2, turn: !q.circular, height: false };
    }
    const v = this._pickedNow(); if (!v || this._gaOn || this._plantDrag || this._isLast(v.type, v.id) || this._multiIds()) return null;
    const p = this._finPlace(v.type, v.id), turn = this._chooseIsTurned(v.type, v.id), height = this._handHeight(v) != null;
    return p && (turn || height) ? { ...v, p, aimDir: turn ? this._chooseAimDir() : 0, r: 0.2, turn, height } : null;
  }
  _handHeight({ type, id }) {   // höjden nu (m i modellen) om den går att dra i, annars null
    if (type === "lamp") { const L = this._lampM.get(id); return L && !L.outdoor && (L.modeKey === "wall" || L.modeKey === "own") && Number.isFinite(L.h) ? L.h : null; }
    if (type === "ent") { const m = this._redMesh("ent", id), u = m && m.userData; return u && u.place !== "linked" && u.p && (u.p.modeKey === "wall" || u.p.modeKey === "own") ? u.y : null; }
    return null;
  }
  _handDisplay(p) { const v = p.clone().project(this._cam); return v.z > 1 ? null : [((v.x + 1) / 2) * this._canvas.clientWidth, ((1 - v.y) / 2) * this._canvas.clientHeight]; }
  // vinkeln i planet (x mot z) för vridningen: sensorer räknar åt det hållet, möbler och lampor åt andra
  _handBottom() {   // bildens nederkant, eller panelens överkant när den ligger över bilden (telefon)
    const h = this._canvas.clientHeight, fm = this._fmActive, p = fm && fm.turnedOn && fm.furnish && fm.furnish.bars ? fm.furnish.bars : this._panel;   // Inreds knapprad ligger också över bilden
    if (!p || p.hidden || !p.offsetHeight) return h;
    const r = p.getBoundingClientRect(), c = this._canvas.getBoundingClientRect(), y = r.top - c.top;
    return r.width > c.width * 0.7 && y > 92 && y < h ? y : h;
  }
  _handAngle(type, aimDir) { return type === "ent" ? aimDir / G : (90 - aimDir) / G; }
  _handSync() {   // efter varje bild
    if (this._cam && this._canvas) this._tipsSync();   // fn/redtips.js
    const goal = this._cam && this._canvas && this._handGoal(); if (!goal) { if (this._handE) this._handE.hidden = true; return; }
    const el = this._handEl(), [vr, ho] = el.querySelectorAll("i"), c = this._handDisplay(goal.p); el.hidden = !c; if (!c) return;
    const w = this._canvas.clientWidth, h = this._handBottom(), within = (x, y) => `translate(${Math.min(w - 24, Math.max(24, x)).toFixed(1)}px,${Math.min(h - 24, Math.max(24, y)).toFixed(1)}px)`;
    vr.hidden = !goal.turn;
    if (goal.turn) {
      const a = this._handAngle(goal.type, goal.aimDir), out = (s) => this._handDisplay(goal.p.clone().add(new THREE.Vector3(Math.cos(a) * s, 0, Math.sin(a) * s)));
      const A = out(goal.r || 0.2), B = out(-(goal.r || 0.2)), d = this._handDrag;
      if (A && B) {
        const down = A[1] >= B[1] ? 1 : -1, want = goal.type === "ent" ? 1 : down, side = d && d.kind === "turn" ? d.side : want === down && c[1] + 92 > h ? -down : want, K = side > 0 ? A : B; this._handSide = side;   // möbler: kanten närmast dig, måtten står på den andra
        const dx = K[0] - c[0], dy = K[1] - c[1], l = Math.hypot(dx, dy) || 1, f = (Math.max(l, 44) + 48) / l;
        vr.style.transform = within(c[0] + dx * f, c[1] + dy * f);
      }
    }
    const up = this._cam.position.clone().sub(this._controls.target).normalize().y > 0.95;   // rakt uppifrån syns ingen höjd
    ho.hidden = !goal.height || up; if (!ho.hidden) ho.style.transform = within(c[0], c[1] - 70);
  }

  // ---------- dra ----------
  _handTake(e, i) {
    const goal = this._handGoal(); if (!goal || this._handDrag || (e.pointerType === "mouse" && e.button)) return;
    e.preventDefault(); e.stopPropagation();
    const d = this._handDrag = { kind: i.dataset.h, goal, i, side: this._handSide || 1, sx: e.clientX, sy: e.clientY, before: goal.type === "fm" ? null : this._undoPos(goal.type, goal.id), h0: goal.type === "fm" ? 0 : this._handHeight(goal), v: 0, touched: false };
    d.a0 = this._handPointAt(e, goal.p);
    d.wait = this._saverWait(goal.id);   // pilar eller R som inte hunnit sparas
    d.perPx = (2 * this._cam.position.distanceTo(goal.p) * Math.tan((this._cam.fov * Math.PI) / 360)) / Math.max(1, this._canvas.clientHeight);
    i.classList.add("tar"); try { i.setPointerCapture(e.pointerId); } catch (x) {}
    const ac = new AbortController(), o = { signal: ac.signal }; d.ac = ac; d.pid = e.pointerId;
    i.addEventListener("pointermove", (ev) => { if (ev.pointerId === d.pid) this._handPull(ev); }, o);
    i.addEventListener("pointerup", (ev) => { if (ev.pointerId === d.pid) this._handEnd(false); }, o);
    for (const n of ["pointercancel", "lostpointercapture"]) i.addEventListener(n, (ev) => { if (ev.pointerId === d.pid) this._handEnd(true); }, o);
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); this._handEnd(true); this._finSaid("Avbrutet."); } else if (!["Alt", "Shift", "Control", "Meta"].includes(ev.key)) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, { signal: ac.signal, capture: true });
  }
  _handPointAt(e, p) {   // pekarens vinkel runt saken, i sakens eget plan
    const r = this._canvas.getBoundingClientRect(), s = new THREE.Raycaster();
    s.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this._cam);
    const q = s.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -p.y), new THREE.Vector3());
    return q && Math.hypot(q.x - p.x, q.z - p.z) > 0.01 ? Math.atan2(q.z - p.z, q.x - p.x) * G : null;
  }
  _handPull(e) {
    const d = this._handDrag; if (!d || !this._chooseWasTouched(d, e)) return;   // ett tryck ändrar ingenting
    const freely = !this._snapNow(e), { type, id, p, aimDir } = d.goal;
    if (d.kind === "turn") {
      const a = this._handPointAt(e, p); if (a == null || d.a0 == null) return;
      let fresh = aimDir + (type === "ent" ? a - d.a0 : d.a0 - a); fresh = freely ? Math.round(fresh) : Math.round(fresh / STEP) * STEP; fresh = ((fresh % 360) + 360) % 360;
      if (fresh === (d.fresh == null ? aimDir : d.fresh)) return;
      d.fresh = fresh; d.touched = true; this._handTurnTo(type, id, fresh); this._finSaid(`Vinkel ${fresh}°.`);
    } else {
      const m = (d.sy - e.clientY) * d.perPx, s = freely ? 0.01 : 0.05, floor = type === "ent" ? this._redMesh("ent", id).userData.floor || 0 : 0;
      const h = Math.min(floor + 6, Math.max(floor, floor + Math.round((d.h0 + m - floor) / s) * s)); if (Math.abs(m) < s / 2 && !d.touched) return;
      d.touched = true; this._handHeightTo(type, id, h); this._finSaid(`Höjd ${Math.round((h - floor) * 100)} cm.`);
    }
    this._drawNow();
  }
  _handTurnTo(type, id, aimDir) {   // bara i bilden; sparas i _handSlut
    if (type === "fm") { this._fmActive.draft.aimDir = aimDir; this._fmActive.showRatio(); }
    else if (type === "ent") { const m = this._redMesh("ent", id); m.userData.p.aimDir = aimDir; this._entPutAt(m, false); }
    else if (type !== "lamp") this._turnAssign(type, id, aimDir);
    else { const p = this._finPlace("lamp", id), v = { ...this._lampModChoice[id] }; if (aimDir) v.aimDir = aimDir; else delete v.aimDir; this._lampModBuild(id, v, false); this._lampAssign(id, p.x, p.z); }
    for (const i of this.shadowRoot.querySelectorAll("[data-valj-grad],[data-f=aimDir]")) { if (i.dataset.valjGrad) { delete i.dataset.borjad; i.defaultValue = aimDir; } i.value = aimDir; }
  }
  _handHeightTo(type, id, h) {
    const p = this._finPlace(type, id);
    if (type === "lamp") { this._lampM.get(id).h = h; this._lampAssign(id, p.x, p.z); } else { const m = this._redMesh("ent", id); m.userData.p.h = h; this._entPutAt(m, false); }
  }
  async _handEnd(cancel) {
    const d = this._handDrag; if (!d) return;
    this._handDrag = null; d.ac.abort(); d.i.classList.remove("tar"); try { d.i.releasePointerCapture(d.pid); } catch (x) {}
    const { type, id, aimDir } = d.goal; if (!d.touched) return d.wait();
    if (cancel) { if (d.kind === "turn") this._handTurnTo(type, id, aimDir); else this._handHeightTo(type, id, d.h0); if (type === "fm") this._fmActive.draw(); this._drawNow(); return d.wait(); }
    if (type === "fm") { this._fmActive.draw(); this._fmActive.notify(`Vriden ${d.fresh}°.${this._collisionText()}`); return; }
    this._undoNote(type, id, d.before, d.kind === "turn" ? "Vred" : "Ändrade höjden på");
    d.wait(type === "ent" ? ["ent", "entvrid"] : [d.kind === "turn" ? "lampvrid" : "lamp"]);
    if (type === "ent") return this._entSaveMode(id, "Sparat.");
    let ok = true;
    if (type !== "lamp") ok = await this._turnSave(type, id); else if (d.kind === "turn") { try { await this._lampModWrite(id, this._lampModChoice[id]); } catch (e) { ok = false; } } else ok = await this._lampSave(id);
    if (this._lampSelected === id) this._showLamp(id);
    this._finSaid(ok ? "Sparat." : "Kunde inte spara. Försök igen.");
  }

  // ---------- andra saker: mått och linjering ----------
  _handDrawers() {   // möblernas och föremålens lådor [{ n, x1, x2, y1, y2, z1, z2 }] (inte mattor)
    const d = this._data, B = this._objBox(); if (this._handCharge && this._handCharge.B === B) return this._handCharge.l;
    const l = [], add = (n, nameLabel) => { const b = new THREE.Box3(); for (const x of nameLabel) if (B.has(x)) b.union(B.get(x)); if (!b.isEmpty() && b.max.y - b.min.y > 0.06) l.push({ n, x1: b.min.x, x2: b.max.x, y1: b.min.y, y2: b.max.y, z1: b.min.z, z2: b.max.z }); };
    for (const g of Object.keys(d.furnishings || {})) add(g, family(d, g));
    for (const n of B.keys()) if (n.startsWith("fm_")) add(n, [n]);
    this._handCharge = { B, l }; return l;
  }
  _handOthers(type, id) { const u = type === "fm" && this._fmActive.draft, including = u ? this._fmActive.withIds() : []; return this._handDrawers().filter((b) => b.n !== id && !including.includes(b.n) && !(u && ((u.modelRef === b.n && !u.copyOf) || u.replaces === b.n))); }
  _handThing(type, id, p, r) {   // närmaste sak åt hållet r, mätt från p: { t, n } eller null
    let y1 = p.y - 0.05, y2 = p.y + 0.05, width = 0.01;
    if (type === "fm") { const q = this._fmActive.furnish.measure(); y1 = q.y1 + 0.02; y2 = q.y2 - 0.02; width = Math.max(0.01, this._finEdge("fm", { x: -r.z, z: r.x }) - 0.02); }
    let b = null;
    for (const o of this._handOthers(type, id)) {
      if (o.y1 > y2 || o.y2 < y1 || (p.x > o.x1 && p.x < o.x2 && p.z > o.z1 && p.z < o.z2)) continue;
      const mx = (o.x1 + o.x2) / 2 - p.x, mz = (o.z1 + o.z2) / 2 - p.z, hx = (o.x2 - o.x1) / 2, hz = (o.z2 - o.z1) / 2;
      const forward = mx * r.x + mz * r.z, sid = Math.abs(-mx * r.z + mz * r.x), t = forward - Math.abs(r.x) * hx - Math.abs(r.z) * hz;
      if (t < 0 || sid > Math.abs(r.z) * hx + Math.abs(r.x) * hz + width) continue;
      if (!b || t < b.t) b = { t, n: o.n };
    }
    return b;
  }
  _handAlign(u, q, threshold, readX, readZ) {   // möbeln u dras: flytta den i linje med en granne; linjerna ritas av _finVisa
    this._finLin = []; if (q.aimDir % 90) return;
    const { ax, az } = axes(q.aimDir), hx = (Math.abs(ax[0]) * q.b + Math.abs(az[0]) * q.d) / 2, hz = (Math.abs(ax[1]) * q.b + Math.abs(az[1]) * q.d) / 2, near = this._handOthers("fm", u.id).filter((o) => o.y1 < q.y2 && o.y2 > q.y1 && u.x + hx > o.x1 - 2.5 && u.x - hx < o.x2 + 2.5 && u.z + hz > o.z1 - 2.5 && u.z - hz < o.z2 + 2.5);
    for (const [a, h, read, n1, n2] of [["x", hx, readX, "x1", "x2"], ["z", hz, readZ, "z1", "z2"]]) {
      if (read) continue;
      let b = null;
      for (const o of near) for (const [min, din] of [[-h, o[n1]], [h, o[n2]], [0, (o[n1] + o[n2]) / 2], [-h, o[n2]], [h, o[n1]]]) { const s = din - (u[a] + min); if (Math.abs(s) < threshold && (!b || Math.abs(s) < Math.abs(b.s))) b = { s, din, o }; }
      if (!b) continue;
      u[a] += b.s; this._finLin.push({ a, v: b.din, o: b.o });
    }
    this._finLin = this._finLin.map(({ a, v, o }) => (a === "x" ? [v, Math.min(o.z1, u.z - hz), v, Math.max(o.z2, u.z + hz)] : [Math.min(o.x1, u.x - hx), v, Math.max(o.x2, u.x + hx), v]));
  }
}
export { DoorHandle as Methods };   // kortet lägger metoderna på sin klass
