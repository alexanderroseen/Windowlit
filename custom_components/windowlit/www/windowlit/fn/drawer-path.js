/* A path in the Ground surface tool: a line with a width, tapped point by point or dragged piece by piece. Its outline is counted in plot-path.js. */
import { esc, number } from "../overview.js";
import { OUTDOOR } from "./planbuild.js";
import { say } from "./lang.js";
import { lengthM, num, r2, readLine } from "./drawer-numbers.js";
import { PATH, lengthOf, pathOf, pathOutline } from "./plot-path.js";

const SHAPES = [["area", "An area"], ["path", "A path with a width"]], WIDTH = () => say("The width must be between {a} and {b} metres.", { a: number(PATH.least, 1), b: PATH.most });
const SHARP = "The path turns too sharply for its width. Make it narrower, or put the points further apart.";
const width = (v) => { const n = num(v); return n >= PATH.least && n <= PATH.most ? r2(n) : null; };
/** "Path 2" or "Ground surface 2": counted among its own kind, as they stand in the list. */
export const markName = (list, i) => { const path = !!pathOf(list[i]); return say(path ? "Path {n}" : "Ground surface {n}", { n: list.slice(0, i + 1).filter((m) => !!pathOf(m) === path).length }); };

export const pathMethods = {
  /** Is the Ground surface tool drawing a path? A pool is always an area. */
  markPath() { return this.tools === "tmark" && this._markShape === "path" && this.outdoorSort() !== "pool"; },
  /** Does the tool draw a line, point by point? */
  lineTool() { return this.krMode === "plot" && (this.tools === "tlinje" || this.heightShape?.() === "line" || this.markPath()); },
  /** Where the next piece of a half-drawn line begins, or null. */
  lineLast() { return this.pull?.kind === "line" ? this.pull.from : this.roomP?.length && this.lineTool?.() ? this.roomP[this.roomP.length - 1] : null; },
  pathWidth() { return this._pathW || PATH.usual; },
  pathPanel() {
    if (this.outdoorSort() === "pool") return ""; const now = this.markPath() ? "path" : "area";
    return `<div class="rtsorter" role="group" aria-label="${esc(say("Shape of the surface"))}">${SHAPES.map(([s, t]) => `<button type="button" class="rtk" data-kr="outdoor:mform:${s}" aria-pressed="${s === now}">${esc(say(t))}</button>`).join("")}</div>
      ${now === "path" ? `<label for="rtu-pathw">${esc(say("Width of the path (m)"))}<input id="rtu-pathw" data-ute="pathw:" inputmode="decimal" autocomplete="off" value="${esc(number(this.pathWidth(), 2))}"></label>` : ""}`;
  },
  pathChoose(s) { this._markShape = s; this.roomP = null; this.drawSide(); this.draw(); this.updFinish?.(); this.notify(""); this.dlg.querySelector(`[data-kr="outdoor:mform:${s}"]`)?.focus(); return true; },
  /** The width of the next path (the field in the tool), or of one that is drawn. */
  pathWide(t, m) {
    const w = width(t.value); if (w == null) { this.notify(WIDTH(), true); this.drawSide(); return true; }
    if (!m) { this._pathW = w; this.draw(); return true; }
    const p = pathOutline(m.way.p, w); if (!p) { this.notify(say(SHARP), true); this.drawSide(); return true; }
    this.before(); m.way = { ...m.way, w }; m.p = p; this.outdoorNewItem(); return true;
  },
  /** The points of a path that are written as text. */
  pathWrite(m, text) {
    const q = readLine(text, 2), p = q && pathOutline(q, m.way.w); if (!p) { this.notify(say(q ? SHARP : "Enter at least two points, one per line, as x; y in metres."), true); this.drawSide(); return true; }
    this.before(); m.way = { ...m.way, p: q }; m.p = p; this.outdoorNewItem(); return true;
  },
  pathPoint(p) {
    const R = this.roomP, q = (this.outdoorCorner(p) || p).map(r2);
    if (R && R.length >= 2 && lengthM(q, R[R.length - 1]) < 0.15) { this.pathAdd(R); return true; }
    if (R && lengthM(q, R[R.length - 1]) < 0.1) return true;
    if (R && R.length >= PATH.points) { this.modeKey(say("At most {n} corners.", { n: PATH.points }), true); return true; }
    if (R && !pathOutline([...R, q], this.pathWidth())) { this.modeKey(say(SHARP), true); return true; }
    (this.roomP ||= []).push(q); this.drawSide(); this.draw();
    this.modeKey(say("Point {n}: {a}.", { n: this.roomP.length, a: `${number(q[0], 2)}; ${number(q[1], 2)}` }) + (this.roomP.length > 1 ? " " + say("Go on, or choose Finish the line.") : ""), true); return true;
  },
  pathAdd(R) {
    const pl = this.plan, list = pl.mark || [], w = this.pathWidth(); if (!R || R.length < 2) { this.modeKey("A line needs at least two points.", true); return; }
    if (list.length >= OUTDOOR.mark) { this.modeKey(say("At most {n} ground surfaces.", { n: OUTDOOR.mark }), true); return; }
    const p = pathOutline(R, w); if (!p) { this.modeKey(say(SHARP), true); return; }
    this.before(); this.roomP = null; const m = { id: this.newItemId("m", list), sort: this.outdoorSort(), p, depth: 1.4, way: { p: R, w } }; pl.mark = [...list, m]; this.plotPick = { kind: "mark", id: m.id };
    this.outdoorNewItem(); this.modeKey(`${markName(pl.mark, list.length)}: ${number(lengthOf(R), 2)} × ${number(w, 2)} m.`, true);
  },
  /** The width of a path that is being drawn, under its dashed line. */
  pathDraw(x, route) {
    if (!this.markPath() || route.length < 2) return; x.save(); x.globalAlpha = 0.35; x.lineJoin = "miter"; x.lineCap = "butt"; x.lineWidth = this.pathWidth() * this.view.s; x.strokeStyle = "#8fb7ff"; x.beginPath();
    route.forEach((q, i) => { const [a, b] = this.toSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.stroke(); x.restore();
  },
};
