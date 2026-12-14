// R3b (PLAN-3D fas R): handtag i bilden för det valda, mått till andra saker och linjering mot grannar.
// - ↻ dras runt saken: 15°-steg, fritt med Alt eller när Fäst är av. Möbler, rörelsesensorer och avlånga lampor.
// - ↕ ändrar höjden (5 cm-steg, fritt 1 cm) på lampor och sensorer som sitter på vägg eller egen höjd.
// - Handtagen är dolda för skärmläsare: samma sak görs med R, fälten för vinkel och höjd i panelen.
// - Linjering: en möbel som dras fastnar kant mot kant eller mitt mot mitt med en annan möbel, och en hjälplinje visar vilken.
// Metoder på kortets klass (this = kortet).
import { THREE, stilEl } from "../oversikt.js";
import { familj } from "./byggsats.js";
import { axlar } from "./inred.js";

const G = 180 / Math.PI, STEG = 15;
export function beroenden() {}
const CSS = `.hand{position:absolute;inset:0;overflow:hidden;pointer-events:none}.hand i[hidden],.hand[hidden]{display:none}
  .hand i{position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;pointer-events:auto;touch-action:none;display:grid;place-items:center;cursor:grab;font:700 20px/1 system-ui,sans-serif}
  .hand i::before{content:attr(data-t);box-sizing:border-box;width:34px;height:34px;display:grid;place-items:center;border-radius:50%;background:var(--sg-aktiv);color:var(--sg-aktiv-text);border:2px solid var(--sg-aktiv-text);box-shadow:0 0 0 1.5px #fff}
  .hand i.tar{cursor:grabbing}.hand i.tar::before{background:#fff;color:#111}`;

class Handtag {
  _handEl() {
    if (this._handE && this._handE.isConnected) return this._handE;
    const st = stilEl(CSS);
    const el = this._handE = document.createElement("div"); el.className = "hand"; el.hidden = true; el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<i data-t="↻" data-h="vrid" title="Dra för att vrida"></i><i data-t="↕" data-h="hojd" title="Dra för att ändra höjden"></i>';
    el.append(st); this._canvas.after(el);
    for (const i of el.querySelectorAll("i")) i.addEventListener("pointerdown", (e) => this._handTa(e, i));
    return el;
  }
  _handMal() {   // det som har handtag nu: { typ, id, p, rikt, r (halva storleken), hojd }
    const m = this._fmAktiv;
    if (m && m.pa) {
      if (!m.inred || !m.inred.aktiv() || !m.forh) return null;
      const q = m.inred.matt(); return { typ: "fm", id: m.utkast.id, p: new THREE.Vector3(q.x, m.inred.hojd(q), q.z), rikt: q.rikt, r: q.d / 2, vrid: !q.rund, hojd: false };
    }
    const v = this._valtNu(); if (!v || this._gaPa || this._vaxtDrag || this._arLast(v.typ, v.id) || this._flerIds()) return null;
    const p = this._finPlats(v.typ, v.id), vrid = this._valjVrids(v.typ, v.id), hojd = this._handHojd(v) != null;
    return p && (vrid || hojd) ? { ...v, p, rikt: vrid ? this._valjRikt() : 0, r: 0.2, vrid, hojd } : null;
  }
  _handHojd({ typ, id }) {   // höjden nu (m i modellen) om den går att dra i, annars null
    if (typ === "lamp") { const L = this._lampM.get(id); return L && !L.ute && (L.lage === "vagg" || L.lage === "egen") && Number.isFinite(L.h) ? L.h : null; }
    if (typ === "ent") { const m = this._redMesh("ent", id), u = m && m.userData; return u && u.plats !== "kopplad" && u.p && (u.p.lage === "vagg" || u.p.lage === "egen") ? u.y : null; }
    return null;
  }
  _handSkarm(p) { const v = p.clone().project(this._cam); return v.z > 1 ? null : [((v.x + 1) / 2) * this._canvas.clientWidth, ((1 - v.y) / 2) * this._canvas.clientHeight]; }
  // vinkeln i planet (x mot z) för vridningen: sensorer räknar åt det hållet, möbler och lampor åt andra
  _handBotten() {   // bildens nederkant, eller panelens överkant när den ligger över bilden (telefon)
    const h = this._canvas.clientHeight, fm = this._fmAktiv, p = fm && fm.pa && fm.inred && fm.inred.bar ? fm.inred.bar : this._panel;   // Inreds knapprad ligger också över bilden
    if (!p || p.hidden || !p.offsetHeight) return h;
    const r = p.getBoundingClientRect(), c = this._canvas.getBoundingClientRect(), y = r.top - c.top;
    return r.width > c.width * 0.7 && y > 92 && y < h ? y : h;
  }
  _handVinkel(typ, rikt) { return typ === "ent" ? rikt / G : (90 - rikt) / G; }
  _handSynk() {   // efter varje bild
    if (this._cam && this._canvas) this._tipsSynk();   // fn/redtips.js
    const mal = this._cam && this._canvas && this._handMal(); if (!mal) { if (this._handE) this._handE.hidden = true; return; }
    const el = this._handEl(), [vr, ho] = el.querySelectorAll("i"), c = this._handSkarm(mal.p); el.hidden = !c; if (!c) return;
    const w = this._canvas.clientWidth, h = this._handBotten(), inom = (x, y) => `translate(${Math.min(w - 24, Math.max(24, x)).toFixed(1)}px,${Math.min(h - 24, Math.max(24, y)).toFixed(1)}px)`;
    vr.hidden = !mal.vrid;
    if (mal.vrid) {
      const a = this._handVinkel(mal.typ, mal.rikt), ut = (s) => this._handSkarm(mal.p.clone().add(new THREE.Vector3(Math.cos(a) * s, 0, Math.sin(a) * s)));
      const A = ut(mal.r || 0.2), B = ut(-(mal.r || 0.2)), d = this._handDrag;
      if (A && B) {
        const ned = A[1] >= B[1] ? 1 : -1, vill = mal.typ === "ent" ? 1 : ned, sida = d && d.slag === "vrid" ? d.sida : vill === ned && c[1] + 92 > h ? -ned : vill, K = sida > 0 ? A : B; this._handSida = sida;   // möbler: kanten närmast dig, måtten står på den andra
        const dx = K[0] - c[0], dy = K[1] - c[1], l = Math.hypot(dx, dy) || 1, f = (Math.max(l, 44) + 48) / l;
        vr.style.transform = inom(c[0] + dx * f, c[1] + dy * f);
      }
    }
    const upp = this._cam.position.clone().sub(this._controls.target).normalize().y > 0.95;   // rakt uppifrån syns ingen höjd
    ho.hidden = !mal.hojd || upp; if (!ho.hidden) ho.style.transform = inom(c[0], c[1] - 70);
  }

  // ---------- dra ----------
  _handTa(e, i) {
    const mal = this._handMal(); if (!mal || this._handDrag || (e.pointerType === "mouse" && e.button)) return;
    e.preventDefault(); e.stopPropagation();
    const d = this._handDrag = { slag: i.dataset.h, mal, i, sida: this._handSida || 1, sx: e.clientX, sy: e.clientY, fore: mal.typ === "fm" ? null : this._angraPos(mal.typ, mal.id), h0: mal.typ === "fm" ? 0 : this._handHojd(mal), v: 0, rord: false };
    d.a0 = this._handPek(e, mal.p);
    d.vant = this._sparVanta(mal.id);   // pilar eller R som inte hunnit sparas
    d.perPx = (2 * this._cam.position.distanceTo(mal.p) * Math.tan((this._cam.fov * Math.PI) / 360)) / Math.max(1, this._canvas.clientHeight);
    i.classList.add("tar"); try { i.setPointerCapture(e.pointerId); } catch (x) {}
    const ac = new AbortController(), o = { signal: ac.signal }; d.ac = ac; d.pid = e.pointerId;
    i.addEventListener("pointermove", (ev) => { if (ev.pointerId === d.pid) this._handDra(ev); }, o);
    i.addEventListener("pointerup", (ev) => { if (ev.pointerId === d.pid) this._handSlut(false); }, o);
    for (const n of ["pointercancel", "lostpointercapture"]) i.addEventListener(n, (ev) => { if (ev.pointerId === d.pid) this._handSlut(true); }, o);
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); this._handSlut(true); this._finSag("Avbrutet."); } else if (!["Alt", "Shift", "Control", "Meta"].includes(ev.key)) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, { signal: ac.signal, capture: true });
  }
  _handPek(e, p) {   // pekarens vinkel runt saken, i sakens eget plan
    const r = this._canvas.getBoundingClientRect(), s = new THREE.Raycaster();
    s.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this._cam);
    const q = s.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -p.y), new THREE.Vector3());
    return q && Math.hypot(q.x - p.x, q.z - p.z) > 0.01 ? Math.atan2(q.z - p.z, q.x - p.x) * G : null;
  }
  _handDra(e) {
    const d = this._handDrag; if (!d || !this._valjRort(d, e)) return;   // ett tryck ändrar ingenting
    const fritt = !this._snappNu(e), { typ, id, p, rikt } = d.mal;
    if (d.slag === "vrid") {
      const a = this._handPek(e, p); if (a == null || d.a0 == null) return;
      let ny = rikt + (typ === "ent" ? a - d.a0 : d.a0 - a); ny = fritt ? Math.round(ny) : Math.round(ny / STEG) * STEG; ny = ((ny % 360) + 360) % 360;
      if (ny === (d.ny == null ? rikt : d.ny)) return;
      d.ny = ny; d.rord = true; this._handVridTill(typ, id, ny); this._finSag(`Vinkel ${ny}°.`);
    } else {
      const m = (d.sy - e.clientY) * d.perPx, s = fritt ? 0.01 : 0.05, golv = typ === "ent" ? this._redMesh("ent", id).userData.golv || 0 : 0;
      const h = Math.min(golv + 6, Math.max(golv, golv + Math.round((d.h0 + m - golv) / s) * s)); if (Math.abs(m) < s / 2 && !d.rord) return;
      d.rord = true; this._handHojdTill(typ, id, h); this._finSag(`Höjd ${Math.round((h - golv) * 100)} cm.`);
    }
    this._ritaNu();
  }
  _handVridTill(typ, id, rikt) {   // bara i bilden; sparas i _handSlut
    if (typ === "fm") { this._fmAktiv.utkast.rikt = rikt; this._fmAktiv.visaForh(); }
    else if (typ === "ent") { const m = this._redMesh("ent", id); m.userData.p.rikt = rikt; this._entPlacera(m, false); }
    else if (typ !== "lamp") this._vridSatt(typ, id, rikt);
    else { const p = this._finPlats("lamp", id), v = { ...this._lampModVal[id] }; if (rikt) v.rikt = rikt; else delete v.rikt; this._lampModBygg(id, v, false); this._lampSatt(id, p.x, p.z); }
    for (const i of this.shadowRoot.querySelectorAll("[data-valj-grad],[data-f=rikt]")) { if (i.dataset.valjGrad) { delete i.dataset.borjad; i.defaultValue = rikt; } i.value = rikt; }
  }
  _handHojdTill(typ, id, h) {
    const p = this._finPlats(typ, id);
    if (typ === "lamp") { this._lampM.get(id).h = h; this._lampSatt(id, p.x, p.z); } else { const m = this._redMesh("ent", id); m.userData.p.h = h; this._entPlacera(m, false); }
  }
  async _handSlut(avbryt) {
    const d = this._handDrag; if (!d) return;
    this._handDrag = null; d.ac.abort(); d.i.classList.remove("tar"); try { d.i.releasePointerCapture(d.pid); } catch (x) {}
    const { typ, id, rikt } = d.mal; if (!d.rord) return d.vant();
    if (avbryt) { if (d.slag === "vrid") this._handVridTill(typ, id, rikt); else this._handHojdTill(typ, id, d.h0); if (typ === "fm") this._fmAktiv.rita(); this._ritaNu(); return d.vant(); }
    if (typ === "fm") { this._fmAktiv.rita(); this._fmAktiv.meddela(`Vriden ${d.ny}°.${this._krockText()}`); return; }
    this._angraNotera(typ, id, d.fore, d.slag === "vrid" ? "Vred" : "Ändrade höjden på");
    d.vant(typ === "ent" ? ["ent", "entvrid"] : [d.slag === "vrid" ? "lampvrid" : "lamp"]);
    if (typ === "ent") return this._entSparaLage(id, "Sparat.");
    let ok = true;
    if (typ !== "lamp") ok = await this._vridSpara(typ, id); else if (d.slag === "vrid") { try { await this._lampModSkriv(id, this._lampModVal[id]); } catch (e) { ok = false; } } else ok = await this._lampSpara(id);
    if (this._lampVald === id) this._visaLamp(id);
    this._finSag(ok ? "Sparat." : "Kunde inte spara. Försök igen.");
  }

  // ---------- andra saker: mått och linjering ----------
  _handLador() {   // möblernas och föremålens lådor [{ n, x1, x2, y1, y2, z1, z2 }] (inte mattor)
    const d = this._data, B = this._objBox(); if (this._handLad && this._handLad.B === B) return this._handLad.l;
    const l = [], lagg = (n, namn) => { const b = new THREE.Box3(); for (const x of namn) if (B.has(x)) b.union(B.get(x)); if (!b.isEmpty() && b.max.y - b.min.y > 0.06) l.push({ n, x1: b.min.x, x2: b.max.x, y1: b.min.y, y2: b.max.y, z1: b.min.z, z2: b.max.z }); };
    for (const g of Object.keys(d.mobler || {})) lagg(g, familj(d, g));
    for (const n of B.keys()) if (n.startsWith("fm_")) lagg(n, [n]);
    this._handLad = { B, l }; return l;
  }
  _handAndra(typ, id) { const u = typ === "fm" && this._fmAktiv.utkast, med = u ? this._fmAktiv.medIds() : []; return this._handLador().filter((b) => b.n !== id && !med.includes(b.n) && !(u && ((u.modell === b.n && !u.kopia) || u.ersatter === b.n))); }
  _handSak(typ, id, p, r) {   // närmaste sak åt hållet r, mätt från p: { t, n } eller null
    let y1 = p.y - 0.05, y2 = p.y + 0.05, bredd = 0.01;
    if (typ === "fm") { const q = this._fmAktiv.inred.matt(); y1 = q.y1 + 0.02; y2 = q.y2 - 0.02; bredd = Math.max(0.01, this._finKant("fm", { x: -r.z, z: r.x }) - 0.02); }
    let b = null;
    for (const o of this._handAndra(typ, id)) {
      if (o.y1 > y2 || o.y2 < y1 || (p.x > o.x1 && p.x < o.x2 && p.z > o.z1 && p.z < o.z2)) continue;
      const mx = (o.x1 + o.x2) / 2 - p.x, mz = (o.z1 + o.z2) / 2 - p.z, hx = (o.x2 - o.x1) / 2, hz = (o.z2 - o.z1) / 2;
      const fram = mx * r.x + mz * r.z, sid = Math.abs(-mx * r.z + mz * r.x), t = fram - Math.abs(r.x) * hx - Math.abs(r.z) * hz;
      if (t < 0 || sid > Math.abs(r.z) * hx + Math.abs(r.x) * hz + bredd) continue;
      if (!b || t < b.t) b = { t, n: o.n };
    }
    return b;
  }
  _handLinjera(u, q, trosk, lasX, lasZ) {   // möbeln u dras: flytta den i linje med en granne; linjerna ritas av _finVisa
    this._finLin = []; if (q.rikt % 90) return;
    const { ax, az } = axlar(q.rikt), hx = (Math.abs(ax[0]) * q.b + Math.abs(az[0]) * q.d) / 2, hz = (Math.abs(ax[1]) * q.b + Math.abs(az[1]) * q.d) / 2, nara = this._handAndra("fm", u.id).filter((o) => o.y1 < q.y2 && o.y2 > q.y1 && u.x + hx > o.x1 - 2.5 && u.x - hx < o.x2 + 2.5 && u.z + hz > o.z1 - 2.5 && u.z - hz < o.z2 + 2.5);
    for (const [a, h, las, n1, n2] of [["x", hx, lasX, "x1", "x2"], ["z", hz, lasZ, "z1", "z2"]]) {
      if (las) continue;
      let b = null;
      for (const o of nara) for (const [min, din] of [[-h, o[n1]], [h, o[n2]], [0, (o[n1] + o[n2]) / 2], [-h, o[n2]], [h, o[n1]]]) { const s = din - (u[a] + min); if (Math.abs(s) < trosk && (!b || Math.abs(s) < Math.abs(b.s))) b = { s, din, o }; }
      if (!b) continue;
      u[a] += b.s; this._finLin.push({ a, v: b.din, o: b.o });
    }
    this._finLin = this._finLin.map(({ a, v, o }) => (a === "x" ? [v, Math.min(o.z1, u.z - hz), v, Math.max(o.z2, u.z + hz)] : [Math.min(o.x1, u.x - hx), v, Math.max(o.x2, u.x + hx), v]));
  }
}
export { Handtag as Metoder };   // kortet lägger metoderna på sin klass
