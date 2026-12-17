// Husritarens "Dela åt mig" (L-format hus → huset och en tillbyggnad) och dra ut en ny byggnads rektangel
// (DESIGN-HUSBYGGE-P1 5.2). Del av ritare-kropp.js.
import { esc, number } from "../oversikt.js";
import { LIMIT, bodyOf, normBody, inside } from "./planbygge.js";

const r2 = (x) => Math.round(x * 100) / 100;

export const shareMethods = {
  // ---------- L-format hus: dela i huset och en tillbyggnad ----------
  krL(k) {   // { axel, c, sida }: skärningslinjen och vilken sida som blir tillbyggnad; null = inte L-format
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
        // lodrätt snitt: [W − nw, D] och [nw, D − nd]; vågrätt: [W, D − nd] och [W − nw, nd]
        const lod = [[W - nw, D], [nw, D - nd]], road = [[W, D - nd], [W - nw, nd]], diff = (s) => Math.abs(2 * (s[0][0] + s[0][1]) - 2 * (s[1][0] + s[1][1]));
        const axisLine = diff(lod) <= diff(road) ? 0 : 1, s = axisLine ? road : lod, firstLargest = s[0][0] * s[0][1] >= s[1][0] * s[1][1];
        const against = axisLine ? (j === 0 ? -1 : 1) : (i === 0 ? -1 : 1);   // hackets sida om snittet
        // lodrätt: den andra delen ligger på hackets sida; vågrätt: den andra delen ligger också där
        return { axisLine, c: q[axisLine], side: firstLargest ? against : -against };
      }
    }
    return null;
  },
  krRow(k) {
    const f = this.krValues(k).roof.form;
    if ((f !== "gableRoof" && f !== "hipRoof") || this.krNot === k.id || this.plan.bodyList.length >= LIMIT.bodyList || !this.krL(k)) return "";
    return `<div class="rtdela"><p class="rthj">Taket blir bäst om ${esc(this.krName(k).toLowerCase())} delas i två byggnader.</p>
      <div class="rtrad"><button type="button" class="rtk" data-kr="share">Dela åt mig</button><button type="button" class="rtk" data-kr="inte">Inte nu</button></div></div>`;
  },
  krShare(k) {
    const L = this.krL(k), pl = this.plan; if (!L) return;
    const { axisLine: a, c, side } = L, v = this.krValues(k), fresh = (p) => (p[a] - c) * side > 0.05;
    this.before();
    const id = this.newItemId("k", pl.bodyList), parts = v.roof.parts || [];
    const nyk = normBody({ type: "extension", storeys: v.storeys, ceilHeight: v.ceilHeight, floor: k.floor, roof: { ...v.roof, ridge: "auto", parts: parts.filter((d) => fresh([d.x, d.z])) } }, id);
    this.krAssignRoof(k, "ridge", "auto"); if (parts.length) this.krAssignRoof(k, "parts", parts.filter((d) => !fresh([d.x, d.z])));
    for (const w of this.krMin(k)) {   // väggar över snittet delas; öppningarna följer med sin bit
      if ((w.a[a] - c) * (w.b[a] - c) >= -0.0025) continue;
      const t = (c - w.a[a]) / (w.b[a] - w.a[a]), middle = [r2(w.a[0] + t * (w.b[0] - w.a[0])), r2(w.a[1] + t * (w.b[1] - w.a[1]))], s = t * this.lengthM(w);
      const w2 = { ...w, id: this.newItemId("v", pl.wallList), a: middle, b: w.b.slice() }; w.b = middle.slice(); pl.wallList.push(w2);
      for (const o of pl.openings) if (o.wall === w.id && o.pos > s) { o.wall = w2.id; o.pos = r2(o.pos - s); }
    }
    const wallList = this.krMin(k).filter((w) => fresh([(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]));
    const room = pl.room.filter((r) => bodyOf(pl, r) === k && r.p.every((p) => (p[a] - c) * side > -0.3));
    pl.bodyList = [...pl.bodyList, nyk];
    for (const x of [...wallList, ...room]) x.body = id;
    this.selected = null; this.kr = k.id;
    this.after(`Delat: ${this.krName(k).toLowerCase()} och ${this.krName(nyk).toLowerCase()}. Går att ångra.`);
  },
  // ---------- dra ut en ny byggnads rektangel ----------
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
      if (B < 1 || D < 1) { this.draw(); return this.notify("Dra en rektangel som är minst 1 × 1 meter.", true); }
      const fb = this.dlg.querySelector("#rtkb"), fd = this.dlg.querySelector("#rtkd"); if (fb) fb.value = number(B, 2); if (fd) fd.value = number(D, 2);
      this.krPutAt([Math.min(p[0], q[0]), Math.min(p[1], q[1])]);
    };
    c.addEventListener("pointerup", end, true); c.addEventListener("pointercancel", end, true);
  },
};
