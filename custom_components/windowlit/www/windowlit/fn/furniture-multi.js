




import { esc, THREE } from "../overview.js";
import { FM_ID, TYPES, family, furnitureOf, furnitureMeasure, canBeMoved, validItems } from "./kit.js";
import { surfaceUnder } from "./placement.js";

const ROW = 8;
export const WITH = {
  withIds() { return (this.including || []).map((q) => q.id); },
  withName(id) { const f = this.layer()[id]; return (f && f.nameLabel) || this.k._itemsName(id); },
  withPlace(id) { const f = this.layer()[id]; return FM_ID.test(id) ? f && { x: f.x, z: f.z, y: f.y || 0, aimDir: f.aimDir || 0 } : this.place(id); },
  withCan(id) {
    const u = this.draft, f = this.layer()[id];
    if (!u || !u.type || u.replaces) return "Replace one piece of furniture at a time.";
    if (id === u.id) return "You are already holding it.";
    if (this.k._isLast("fm", id)) return `${this.withName(id)} is locked and cannot come along.`;
    return (FM_ID.test(id) ? f && !f.hidden : canBeMoved(this.k._data, id) && !(f && f.hidden)) && this.withPlace(id) ? "" : "It cannot be moved.";
  },
  withToggle(id) {
    const i = (this.including || []).findIndex((q) => q.id === id);
    if (i >= 0) this.withRelease(this.including.splice(i, 1)[0]);
    else { const no = this.withCan(id); if (no) return this.notify(no); this.withAdd(id); }
    this.withShow(); this.draw(); this.k._drawNow();
    const n = this.including.length; this.notify(`${this.withName(id)} ${i >= 0 ? "dropped" : "comes along"}. ${n ? `${n + 1} furniture pieces are moved together.` : "Only one piece of furniture is moved."}`);
  },
  withAdd(id) {
    const k = this.k, f = this.layer()[id], g = FM_ID.test(id) ? f.copyOf : id, u = this.draft, p0 = this.withPlace(id), q = { id, g, copyOf: FM_ID.test(id), p0, base: { x: u.x, z: u.z, aimDir: u.aimDir || 0 } };
    const surface = surfaceUnder(k, p0.x, p0.z, { floor: true, deck: true }); q.over = p0.y - (surface ? surface.y : 0); q.roof = !g && TYPES[f.type] && TYPES[f.type].modeKey === "roof";
    q.ratio = g ? this.modelRefRatio({ id, modelRef: g, m0: furnitureMeasure(k._data, g) }) : this.buildRatio({ ...f, id, x: 0, z: 0, y: 0, aimDir: 0 }, null);
    const b = new THREE.Box3Helper(new THREE.Box3().setFromObject(q.ratio).expandByScalar(0.02), 0xefe4d0); b.material.depthTest = false; b.renderOrder = 998; q.ratio.add(b);
    q.concealed = q.copyOf ? k._meshPerName[id] || [] : [...family(k._data, id).flatMap((n) => k._meshPerName[n] || []), ...k._armNetwork(id)]; for (const m of q.concealed) m.visible = false;
    if (!q.copyOf && k._mobHide) k._mobHide(id, true);
    k._scen.add(q.ratio); (this.including ||= []).push(q);
  },
  withRelease(q) {
    this.hose(q.ratio); if (!q.concealed) return;
    for (const m of q.concealed) m.visible = true; if (!q.copyOf && this.k._mobHide) this.k._mobHide(q.id, false);
  },
  withClear() { for (const q of this.including || []) this.withRelease(q); this.including = []; },
  withMode(q) {
    const u = this.draft, v = (((u.aimDir || 0) - q.base.aimDir) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v), lx = q.p0.x - q.base.x, lz = q.p0.z - q.base.z;
    const x = u.x + lx * c + lz * s, z = u.z - lx * s + lz * c, surface = q.roof ? null : surfaceUnder(this.k, x, z, { floor: true, deck: true });
    return { x, z, y: q.roof ? q.p0.y : (surface ? surface.y : 0) + q.over, aimDir: ((Math.round(q.p0.aimDir + (u.aimDir || 0) - q.base.aimDir) % 360) + 360) % 360 };
  },
  withShow() {
    for (const q of this.including || []) { const p = this.withMode(q); q.ratio.position.set(p.x, q.roof ? 0 : p.y, p.z); q.ratio.rotation.y = (p.aimDir * Math.PI) / 180; q.ratio.updateMatrixWorld(true); }
  },
  withPress(e) {
    const k = this.k, s = this.furnish.theRay(e), own = (this.including || []).find((q) => s.intersectObject(q.ratio, true).some((t) => t.object.isMesh)); if (own) return this.withToggle(own.id);
    const tr = k._pickUp(e); if (!tr) return this.notify("No furniture there.");
    const nm = tr.object.name || "", n0 = FM_ID.test(nm) ? nm : k._isItems(nm) ? nm : k._itemsAtPoint(tr.point), n = n0 && (FM_ID.test(n0) ? n0 : furnitureOf(k._data, n0));
    if (!n) return this.notify("No furniture there."); this.withToggle(n);
  },
  withEntries() {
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
  withDone() { for (const q of this.including || []) q.concealed = null; this.withOn = false; },
  withStop() { if (!(this.including || []).length) return false; this.notify("This works on one piece of furniture at a time. Release the others first."); return true; },
  withText(M) { const n = Object.keys(M.poster).length; return n ? ` and ${n} to` : ""; },
  withHtml() {
    const u = this.draft, including = this.including || []; if (!u || u.replaces) return "";
    let h = `${this.vv ? `<div class="fmk"><button type="button" data-fm="wall" aria-pressed="${!!this.vv.turnedOn}">Wall view</button></div>` : ""}${including.length ? `<p><strong>${including.length + 1} furniture items are moved together:</strong> ${esc([u.nameLabel, ...including.map((q) => this.withName(q.id))].join(", "))}.</p>` : ""}<div class="fmk"><button type="button" data-fm="including" aria-pressed="${!!this.withOn}">Include more</button>${including.length ? `<button type="button" data-fm="medslapp">Release the others</button>` : ""}</div>`;
    if (this.blk) h += this.blk.toolsHtml();
    if (!this.withOn) return h;
    const L = this.layer(), ids = new Set([...Object.keys(this.k._data.furnishings || {}), ...Object.keys(L).filter((i) => FM_ID.test(i))]), hasKey = new Set(this.withIds());
    const rad = [...ids].filter((i) => i !== u.id && (hasKey.has(i) || !/^(Den går|Den håller)/.test(this.withCan(i)))).map((i) => { const p = this.withPlace(i); return { i, n: this.withName(i), a: Math.hypot(p.x - u.x, p.z - u.z), l: this.k._isLast("fm", i) }; }).filter((x) => hasKey.has(x.i) || x.a < ROW).sort((a, b) => a.a - b.a);
    return `${h}<fieldset class="fllista"><legend>Tap furniture in the image or tick here (nearest first)</legend><div>${rad.map((x) => `<label><input type="checkbox" data-med="${esc(x.i)}"${hasKey.has(x.i) ? " checked" : ""}${x.l ? " disabled" : ""}> ${esc(x.n)}${x.l ? " (locked)" : ""}</label>`).join("")}</div></fieldset>`;
  },
  withCrosshair(el) {
    const id = el.dataset.med, cell = () => this.panel.querySelector(".fllista div"), y = cell().scrollTop; this.withToggle(id);
    const fresh = [...this.panel.querySelectorAll("[data-med]")].find((x) => x.dataset.med === id); if (fresh) { cell().scrollTop = y; fresh.focus({ preventScroll: true }); }
  },
};
