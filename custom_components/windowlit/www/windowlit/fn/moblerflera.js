// R4c (PLAN-3D fas R): flera möbler på en gång i Inred. Den man håller i är huvudmöbeln; de andra följer stelt med när den flyttas och vrids.
// - Skift eller Ctrl + tryck på en möbel tar med den eller släpper den. "Ta med fler" ger samma sak med finger, och en lista att kryssa i.
// - Inget sparas förrän Spara: då skrivs alla i en skrivning och blir ett ångersteg (fn/foremal.js spara/sparaModell).
// - Låsta möbler kan inte följa med. Ta bort, Dölj, Byt ut och Lås gäller en möbel i taget.
// Metoderna blandas in i modulen i fn/foremal.js (this = Inred, this.k = kortet).
import { esc, THREE } from "../oversikt.js";
import { FM_ID, TYPES, family, furnitureOf, furnitureMeasure, canBeMoved, validItems } from "./byggsats.js";
import { surfaceUnder } from "./placering.js";

const ROW = 8;   // meter: möblerna i listan
export const WITH = {
  withIds() { return (this.including || []).map((q) => q.id); },
  withName(id) { const f = this.layer()[id]; return (f && f.nameLabel) || this.k._itemsName(id); },
  withPlace(id) { const f = this.layer()[id]; return FM_ID.test(id) ? f && { x: f.x, z: f.z, y: f.y || 0, aimDir: f.aimDir || 0 } : this.place(id); },
  withCan(id) {   // "" = kan följa med, annars varför inte
    const u = this.draft, f = this.layer()[id];
    if (!u || !u.type || u.replaces) return "Byt ut en möbel i taget.";
    if (id === u.id) return "Den håller du redan i.";
    if (this.k._isLast("fm", id)) return `${this.withName(id)} är låst och kan inte följa med.`;
    return (FM_ID.test(id) ? f && !f.hidden : canBeMoved(this.k._data, id) && !(f && f.hidden)) && this.withPlace(id) ? "" : "Den går inte att flytta.";
  },
  withToggle(id) {
    const i = (this.including || []).findIndex((q) => q.id === id);
    if (i >= 0) this.withRelease(this.including.splice(i, 1)[0]);
    else { const no = this.withCan(id); if (no) return this.notify(no); this.withAdd(id); }
    this.withShow(); this.draw(); this.k._drawNow();
    const n = this.including.length; this.notify(`${this.withName(id)} ${i >= 0 ? "släppt" : "följer med"}. ${n ? `${n + 1} möbler flyttas tillsammans.` : "Bara en möbel flyttas."}`);
  },
  withAdd(id) {
    const k = this.k, f = this.layer()[id], g = FM_ID.test(id) ? f.copyOf : id, u = this.draft, p0 = this.withPlace(id), q = { id, g, copyOf: FM_ID.test(id), p0, base: { x: u.x, z: u.z, aimDir: u.aimDir || 0 } };
    const surface = surfaceUnder(k, p0.x, p0.z, { floor: true, deck: true }); q.over = p0.y - (surface ? surface.y : 0); q.roof = !g && TYPES[f.type] && TYPES[f.type].modeKey === "roof";
    q.ratio = g ? this.modelRefRatio({ id, modelRef: g, m0: furnitureMeasure(k._data, g) }) : this.buildRatio({ ...f, id, x: 0, z: 0, y: 0, aimDir: 0 }, null);
    const b = new THREE.Box3Helper(new THREE.Box3().setFromObject(q.ratio).expandByScalar(0.02), 0xffd27a); b.material.depthTest = false; b.renderOrder = 998; q.ratio.add(b);
    q.concealed = q.copyOf ? k._meshPerName[id] || [] : [...family(k._data, id).flatMap((n) => k._meshPerName[n] || []), ...k._armNetwork(id)]; for (const m of q.concealed) m.visible = false;
    if (!q.copyOf && k._mobHide) k._mobHide(id, true);
    k._scen.add(q.ratio); (this.including ||= []).push(q);
  },
  withRelease(q) {
    this.hose(q.ratio); if (!q.concealed) return;
    for (const m of q.concealed) m.visible = true; if (!q.copyOf && this.k._mobHide) this.k._mobHide(q.id, false);
  },
  withClear() { for (const q of this.including || []) this.withRelease(q); this.including = []; },
  withMode(q) {   // läget nu: stelt mot huvudmöbeln, samma höjd över golvet som förut
    const u = this.draft, v = (((u.aimDir || 0) - q.base.aimDir) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v), lx = q.p0.x - q.base.x, lz = q.p0.z - q.base.z;
    const x = u.x + lx * c + lz * s, z = u.z - lx * s + lz * c, surface = q.roof ? null : surfaceUnder(this.k, x, z, { floor: true, deck: true });
    return { x, z, y: q.roof ? q.p0.y : (surface ? surface.y : 0) + q.over, aimDir: ((Math.round(q.p0.aimDir + (u.aimDir || 0) - q.base.aimDir) % 360) + 360) % 360 };
  },
  withShow() {   // körs av visaForh
    for (const q of this.including || []) { const p = this.withMode(q); q.ratio.position.set(p.x, q.roof ? 0 : p.y, p.z); q.ratio.rotation.y = (p.aimDir * Math.PI) / 180; q.ratio.updateMatrixWorld(true); }
  },
  withPress(e) {   // Skift/Ctrl + tryck, eller "Ta med fler": möbeln under fingret
    const k = this.k, s = this.furnish.theRay(e), own = (this.including || []).find((q) => s.intersectObject(q.ratio, true).some((t) => t.object.isMesh)); if (own) return this.withToggle(own.id);
    const tr = k._pickUp(e); if (!tr) return this.notify("Ingen möbel där.");
    const nm = tr.object.name || "", n0 = FM_ID.test(nm) ? nm : k._isItems(nm) ? nm : k._itemsAtPoint(tr.point), n = n0 && (FM_ID.test(n0) ? n0 : furnitureOf(k._data, n0));
    if (!n) return this.notify("Ingen möbel där."); this.withToggle(n);
  },
  withEntries() {   // det som ska skrivas: { poster, fore, folj } eller { fel }
    const out = { poster: {}, before: {}, follow: [] }, r2 = (v) => Math.round(v * 100) / 100, L = this.layer();
    for (const q of this.including || []) {
      const p = this.withMode(q), to = { x: r2(p.x), z: r2(p.z), y: Math.round(p.y * 1000) / 1000, aimDir: p.aimDir }, m0 = !q.copyOf && furnitureMeasure(this.k._data, q.id);
      const entry = q.copyOf ? { ...JSON.parse(JSON.stringify(L[q.id])), ...to } : Math.abs(to.x - m0.x) < 0.006 && Math.abs(to.z - m0.z) < 0.006 && Math.abs(to.y - m0.y) < 0.006 && !to.aimDir ? null : to;
      const ok = entry ? validItems(q.id, entry) : true; if (ok !== true) return { error: `${this.withName(q.id)}: ${ok}` };
      out.poster[q.id] = entry; out.before[q.id] = L[q.id] ? JSON.parse(JSON.stringify(L[q.id])) : null; if (!q.copyOf) out.follow.push({ g: q.id, from: this.place(q.id), to });
    }
    return out;
  },
  withWrite(v, M) { for (const [id, p] of Object.entries(M.poster)) { if (p) v[id] = p; else delete v[id]; } },
  withDone() { for (const q of this.including || []) q.concealed = null; this.withOn = false; },   // sparat: originalen visas av ombyggnaden, inte på sin gamla plats
  withStop() { if (!(this.including || []).length) return false; this.notify("Det gäller en möbel i taget. Släpp de andra först."); return true; },
  withText(M) { const n = Object.keys(M.poster).length; return n ? ` och ${n} till` : ""; },
  withHtml() {
    const u = this.draft, including = this.including || []; if (!u || u.replaces) return "";
    let h = `${this.vv ? `<div class="fmk"><button type="button" data-fm="wall" aria-pressed="${!!this.vv.turnedOn}">Väggvy</button></div>` : ""}${including.length ? `<p><strong>${including.length + 1} möbler flyttas tillsammans:</strong> ${esc([u.nameLabel, ...including.map((q) => this.withName(q.id))].join(", "))}.</p>` : ""}<div class="fmk"><button type="button" data-fm="including" aria-pressed="${!!this.withOn}">Ta med fler</button>${including.length ? `<button type="button" data-fm="medslapp">Släpp de andra</button>` : ""}</div>`;
    if (this.blk) h += this.blk.toolsHtml();   // I48: Kopiera gruppen, Spara som block
    if (!this.withOn) return h;
    const L = this.layer(), ids = new Set([...Object.keys(this.k._data.furnishings || {}), ...Object.keys(L).filter((i) => FM_ID.test(i))]), hasKey = new Set(this.withIds());
    const rad = [...ids].filter((i) => i !== u.id && (hasKey.has(i) || !/^(Den går|Den håller)/.test(this.withCan(i)))).map((i) => { const p = this.withPlace(i); return { i, n: this.withName(i), a: Math.hypot(p.x - u.x, p.z - u.z), l: this.k._isLast("fm", i) }; }).filter((x) => hasKey.has(x.i) || x.a < ROW).sort((a, b) => a.a - b.a);
    return `${h}<fieldset class="fllista"><legend>Tryck på möbler i bilden eller kryssa här (närmast först)</legend><div>${rad.map((x) => `<label><input type="checkbox" data-med="${esc(x.i)}"${hasKey.has(x.i) ? " checked" : ""}${x.l ? " disabled" : ""}> ${esc(x.n)}${x.l ? " (låst)" : ""}</label>`).join("")}</div></fieldset>`;
  },
  withCrosshair(el) {
    const id = el.dataset.med, cell = () => this.panel.querySelector(".fllista div"), y = cell().scrollTop; this.withToggle(id);
    const fresh = [...this.panel.querySelectorAll("[data-med]")].find((x) => x.dataset.med === id); if (fresh) { cell().scrollTop = y; fresh.focus({ preventScroll: true }); }
  },
};
