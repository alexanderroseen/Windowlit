

import { esc, number } from "../overview.js";
import { LIMIT, bodyOf, normBody, inside } from "./planbuild.js";
import { say } from "./lang.js";
import { isBroken } from "./roof-form.js";
import { arcOf, lengthOf, pieces } from "./round-wall.js";
import { splitWall } from "./wall-split.js";

const r2 = (x) => Math.round(x * 100) / 100;
/** How far along a wall it goes over the line where coordinate a is c. Its ends are on either side of it. */
function crossing(w, a, c) {
  if (!arcOf(w)) return (c - w.a[a]) / (w.b[a] - w.a[a]) * lengthOf(w);
  const p = pieces(w, { mm: 1 }).find((q) => (q.a[a] - c) * (q.b[a] - c) <= 0); return p.s0 + (c - p.a[a]) / (p.b[a] - p.a[a] || 1) * (p.s1 - p.s0);
}

export const shareMethods = {

  krL(k) {
    const alla = this.krMin(k); if (!alla.length) return null;
    const peak = Math.max(...alla.map((w) => w.storey)), V = alla.filter((w) => w.storey === peak), P = V.flatMap((w) => [w.a, w.b]);
    const R = this.plan.room.filter((r) => r.storey === peak && bodyOf(this.plan, r) === k); if (!R.length) return null;
    const X = [Math.min(...P.map((q) => q[0])), Math.max(...P.map((q) => q[0]))], Z = [Math.min(...P.map((q) => q[1])), Math.max(...P.map((q) => q[1]))];
    for (const q of P) {
      if (!(q[0] > X[0] + 0.5 && q[0] < X[1] - 0.5 && q[1] > Z[0] + 0.5 && q[1] < Z[1] - 0.5)) continue;
      for (const i of [0, 1]) for (const j of [0, 1]) {
        const x0 = Math.min(q[0], X[i]), x1 = Math.max(q[0], X[i]), z0 = Math.min(q[1], Z[j]), z1 = Math.max(q[1], Z[j]);
        if (P.some((s) => s[0] > x0 + 0.3 && s[0] < x1 - 0.3 && s[1] > z0 + 0.3 && s[1] < z1 - 0.3)) continue;
        if ([0.2, 0.5, 0.8].some((u) => [0.2, 0.5, 0.8].some((v) => R.some((r) => inside([x0 + u * (x1 - x0), z0 + v * (z1 - z0)], r.p))))) continue;
        const W = X[1] - X[0], D = Z[1] - Z[0], nw = x1 - x0, nd = z1 - z0;

        const lod = [[W - nw, D], [nw, D - nd]], road = [[W, D - nd], [W - nw, nd]], diff = (s) => Math.abs(2 * (s[0][0] + s[0][1]) - 2 * (s[1][0] + s[1][1]));
        const axisLine = diff(lod) <= diff(road) ? 0 : 1, s = axisLine ? road : lod, firstLargest = s[0][0] * s[0][1] >= s[1][0] * s[1][1];
        const against = axisLine ? (j === 0 ? -1 : 1) : (i === 0 ? -1 : 1);

        return { axisLine, c: q[axisLine], side: firstLargest ? against : -against };
      }
    }
    return null;
  },
  krRow(k) {
    const f = this.krValues(k).roof.form;
    if ((f !== "gableRoof" && f !== "hipRoof" && !isBroken(f)) || this.krNot === k.id || this.plan.bodyList.length >= LIMIT.bodyList || !this.krL(k)) return "";
    return `<div class="rtdela"><p class="rthj">${esc(say("The roof works best if {a} is split into two buildings.", { a: this.krName(k).toLowerCase() }))}</p>
      <div class="rtrad"><button type="button" class="rtk" data-kr="share">Split it for me</button><button type="button" class="rtk" data-kr="inte">Not now</button></div></div>`;
  },
  krShare(k) {
    const L = this.krL(k), pl = this.plan; if (!L) return;
    const { axisLine: a, c, side } = L, v = this.krValues(k), fresh = (p) => (p[a] - c) * side > 0.05;
    // First every wall over the line is cut beside the drawing. When a door or a window stands there nothing is done, and it is said which one and how far it has to go.
    let cutUp = { walls: pl.wallList, openings: pl.openings, rooms: pl.room };
    for (const w of this.krMin(k)) {
      if ((w.a[a] - c) * (w.b[a] - c) >= -0.0025) continue;
      const at = crossing(w, a, c), x = splitWall(cutUp, w.id, at, this.newItemId("v", cutUp.walls)); if (x.ok) { cutUp = x; continue; } if (x.why !== "opening") continue;   // so near its end that all of it goes to one side
      const n = Math.ceil(Math.min(...x.near.map((q) => Math.abs(q - at))) * 100 - 0.01), name = x.openings.map((q) => this.openingName(pl.openings.find((o) => o.id === q))).join(", ");
      return this.notify(Number.isFinite(n) ? say("Not split: {a} is where the house would be divided. Move it at least {n} cm along the wall and try again.", { a: name, n }) : say("Not split: {a} is where the house would be divided. Move it and try again.", { a: name }), true);
    }
    this.before(); pl.wallList = cutUp.walls; pl.openings = cutUp.openings; pl.room = cutUp.rooms;
    const id = this.newItemId("k", pl.bodyList), parts = v.roof.parts || [];
    const nyk = normBody({ type: "extension", storeys: v.storeys, ceilHeight: v.ceilHeight, ceilings: v.ceilings, floor: k.floor, roof: { ...v.roof, ridge: "auto", parts: parts.filter((d) => fresh([d.x, d.z])) } }, id);
    this.krAssignRoof(k, "ridge", "auto"); if (parts.length) this.krAssignRoof(k, "parts", parts.filter((d) => !fresh([d.x, d.z])));
    const wallList = this.krMin(k).filter((w) => fresh([(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]));
    const room = pl.room.filter((r) => bodyOf(pl, r) === k && r.p.every((p) => (p[a] - c) * side > -0.3));
    pl.bodyList = [...pl.bodyList, nyk];
    for (const x of [...wallList, ...room]) x.body = id;
    this.selected = null; this.kr = k.id;
    this.after(say("Split: {a} and {b}. Can be undone.", { a: this.krName(k).toLowerCase(), b: this.krName(nyk).toLowerCase() }));
  },

  krConnect() {
    const c = this.cv; if (!c || c.krLinked) return; c.krLinked = true;
    const pos = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let down = null;
    const stop = (e) => { e.stopImmediatePropagation(); e.preventDefault(); };
    c.addEventListener("pointerdown", (e) => {
      if (!(this.krNew && this.krNew.type) || (e.button !== 0 && e.pointerType === "mouse")) return;
      stop(e); c.focus({ preventScroll: true }); c.setPointerCapture(e.pointerId);
      const [x, y] = pos(e); down = { x, y, p: this.snap(x, y).p };
    }, true);
    c.addEventListener("pointermove", (e) => {
      if (!down) return; stop(e);
      const [x, y] = pos(e); if (Math.hypot(x - down.x, y - down.y) > 12) { this.krDrag = [down.p, this.snap(x, y).p]; this.draw(); }
    }, true);
    const end = (e) => {
      if (!down) return; stop(e);
      const n = down, drag = this.krDrag; down = null; this.krDrag = null;
      if (e.type === "pointercancel") return this.draw();
      if (!drag) return this.krPutAt(n.p);
      const [p, q] = drag, B = r2(Math.abs(q[0] - p[0])), D = r2(Math.abs(q[1] - p[1]));
      if (B < 1 || D < 1) { this.draw(); return this.notify("Drag a rectangle of at least 1 × 1 metre.", true); }
      const fb = this.dlg.querySelector("#rtkb"), fd = this.dlg.querySelector("#rtkd"); if (fb) fb.value = number(B, 2); if (fd) fd.value = number(D, 2);
      this.krPutAt([Math.min(p[0], q[0]), Math.min(p[1], q[1])]);
    };
    c.addEventListener("pointerup", end, true); c.addEventListener("pointercancel", end, true);
  },
};
