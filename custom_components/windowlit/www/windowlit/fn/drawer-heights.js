/* The Height tool on the plot: one point, along a line, or a level area. The points are drawn as before (drawer-green.js); this is the line and the area, and the list of all three. */
import { esc, number } from "../overview.js";
import { DRAWING_COLOR as RF } from "./style.js";
import { OUTDOOR, surface } from "./planbuild.js";
import { say } from "./lang.js";
import { HEIGHT_CORNERS, HEIGHT_MAX, kindOf } from "./ground-levels.js";
import { lengthM, num, r2, readLine, text } from "./drawer-numbers.js";
import { proposal, terrainHtml } from "./terrain-file.js";

const FORMS = [["point", "One point"], ["line", "Along a line"], ["area", "A level area"]];
const HINT = {
  point: "Type the height, then tap the point. Lower ground is written with minus.",
  line: "Type the height and tap along the line, for a ridge, a ditch or the edge of a slope. Finish with Enter or tap the last point again.",
  area: "Type the height and tap the corners of a terrace, a hollow or a bed that lies low. Close on the first one. Between two areas the ground slopes. An area inside another one counts there.",
};
const NAMES = { point: "Height point {n}", line: "Height line {n}", area: "Level area {n}" };
export const signed = (h) => `${h > 0 ? "+" : ""}${number(h, 2)} m`;
/** "Level area 2": counted among its own kind, as they stand in the list. */
export const heightName = (list, i) => { const k = kindOf(list[i]); return say(NAMES[k], { n: k === "point" ? i + 1 : list.slice(0, i + 1).filter((h) => kindOf(h) === k).length }); };

export const heightMethods = {
  heightForm() { return this._heightForm || "point"; },
  /** What the drawn corners become: "line", "area" or "" when this tool has nothing half drawn. */
  heightShape() { return this.tools === "thojd" && this.heightForm() !== "point" ? this.heightForm() : ""; },
  heightPanel() {
    const now = this.heightForm();
    return `<div class="rtsorter" role="group" aria-label="Kind of height">${FORMS.map(([f, t]) => `<button type="button" class="rtk" data-kr="outdoor:hform:${f}" aria-pressed="${f === now}">${t}</button>`).join("")}</div>
      <label for="rtug-h">The ground here is (metres above the house)<input id="rtug-h" data-ute="gmark:" inputmode="decimal" value="${esc(number(this._groundH == null ? 0.5 : this._groundH, 2))}" autocomplete="off"></label>
      <p class="rthj">${HINT[now]}</p>${terrainHtml(this)}`;
  },
  heightFresh() {
    const f = this.heightShape();
    return `<label for="rtug-ny">${f === "line" ? "New height line: points (x; y in metres, one per line)" : "New level area: corners (x; y in metres, one per line)"}<textarea id="rtug-ny" rows="4"></textarea></label><button type="button" class="rtk" data-kr="outdoor:fresh">${f === "line" ? "Add the height line" : "Add the level area"}</button>`;
  },
  /** The field with how high it is. It stands in the list and, while the height is selected, beside its sides. */
  heightHow(i, at = "rtug") {
    const all = this.plan.height || [], h = all[i], kind = kindOf(h), a = heightName(all, i), where = kind === "point" ? `${number(h.x, 1)}; ${number(h.z, 1)}` : kind === "area" ? `${number(Math.abs(surface(h.p)), 0)} m²` : `${number(h.p.slice(1).reduce((n, q, k) => n + lengthM(h.p[k], q), 0), 1)} m`;
    return `<label for="${at}-hh-${i}">${esc(say("{a} ({b}): metres above the house", { a, b: where }))}<input id="${at}-hh-${i}" data-ute="ghh:${i}" inputmode="decimal" value="${esc(number(h.h, 2))}" autocomplete="off"></label>`;
  },
  heightList() {
    const all = this.plan.height || [];
    return all.map((h, i) => {
      const kind = kindOf(h), a = heightName(all, i);
      return `<div class="rtpost" role="group" aria-label="${esc(a)}">${this.heightHow(i)}
        ${kind === "point" ? "" : `<details class="rthorn"${this.fold(`p-height${i}`)}><summary>${kind === "line" ? "Points" : "Corners"}</summary><textarea id="rtug-hp-${i}" data-unit="points" aria-label="${esc(say("{a}: points", { a }))}" data-ute="ghp:${i}" rows="4">${esc(text(h.p))}</textarea></details>`}
        <button type="button" class="rtk" data-kr="outdoor:gbort:height.${i}">${esc(say("Remove {a}", { a: a.toLowerCase() }))}</button></div>`;
    }).join("");
  },
  heightChoose(f) { this._heightForm = f; this.roomP = null; this.drawSide(); this.draw(); this.updFinish?.(); const b = this.dlg.querySelector(`[data-kr="outdoor:hform:${f}"]`); if (b) b.focus(); return true; },
  heightAdd(p, kind = this.heightShape()) {
    const pl = this.plan, list = pl.height || [], h = this._groundH == null ? 0.5 : this._groundH, line = kind === "line";
    if (p.length < (line ? 2 : 3)) { this.modeKey(line ? "A line needs at least two points." : "An area needs at least three corners.", true); return false; }
    if (!line && Math.abs(surface(p)) < 0.25) { this.modeKey("The area is too small. Put the corners further apart.", true); return false; }
    if (list.length >= OUTDOOR.height) { this.modeKey(say("At most {n} heights.", { n: OUTDOOR.height }), true); return false; }
    this.before(); this.roomP = null; pl.height = [...list, { h, p, ...(line ? { line: true } : {}) }]; this.plotPick = { kind: "height", id: String(list.length) };
    this.outdoorNewItem(); this.modeKey(say("{a}: {b}.", { a: heightName(pl.height, pl.height.length - 1), b: signed(h) }), true); return true;
  },
  /** The finger on the plot, for a line and an area. */
  heightPoint(p) {
    const kind = this.heightShape(), R = this.roomP, own = (this.plan.height || []).flatMap((h) => h.p || []), beside = [...own, ...((this.plan.plot && this.plan.plot.p) || []), ...(this.plan.mark || []).flatMap((m) => m.p), ...(this.plan.deck || []).flatMap((m) => m.p)].find((q) => lengthM(q, p) < 0.3);
    const q = (kind === "area" && R && R.length >= 3 && lengthM(p, R[0]) < 0.3 ? R[0] : beside || p).map(r2);   // two terraces that meet share their edge
    if (R && R.length >= (kind === "line" ? 2 : 3) && (lengthM(q, R[R.length - 1]) < 0.15 || (kind === "area" && lengthM(q, R[0]) < 0.01))) { this.heightAdd(R, kind); return true; }
    if (R && R.length >= HEIGHT_CORNERS) { this.modeKey(say("At most {n} corners.", { n: HEIGHT_CORNERS }), true); return true; }
    if (R && R.some((c) => lengthM(c, q) < 0.01)) return true;
    (this.roomP ||= []).push(q); this.drawSide(); this.draw();
    this.modeKey(say("Point {n}: {a}.", { n: this.roomP.length, a: `${number(q[0], 2)}; ${number(q[1], 2)}` }), true); return true;
  },
  heightField(a, x, t) {   // null = not a field of this tool, a text = what is wrong, else what is new
    if (a === "ghh") { const n = num(t.value); return n >= -HEIGHT_MAX && n <= HEIGHT_MAX ? { h: r2(n) } : "The height must be between −10 and 10 metres."; }
    if (a !== "ghp") return null;
    const line = x.line === true, p = readLine(t.value, line ? 2 : 3); return p ? { p } : line ? "Enter at least two points, one per line, as x; y in metres." : "Enter at least three corners, one per line, as x; y in metres.";
  },
  heightDraw(x, label) {
    const s = this.view.s, T = this.tools === "thojd" && proposal(this), ink = T ? RF.green : RF.text;   // green: heights from a file that are only shown
    ((T ? T.height : this.plan.height) || []).forEach((h, i) => {
      const named = this.tools === "tchoose" && this.plotPick?.kind === "height" && this.plotPick.id === String(i);   // its height stands at the round handle
      if (!h.p) {
        const [a, b] = this.toSk([h.x, h.z]);
        x.strokeStyle = ink; x.lineWidth = 2; x.beginPath(); x.moveTo(a - 6, b); x.lineTo(a + 6, b); x.moveTo(a, b - 6); x.lineTo(a, b + 6); x.stroke();
        label(signed(h.h), [[h.x, h.z + 16 / s]]); return;
      }
      const q = h.p.map((c) => this.toSk(c)), track = () => { x.beginPath(); q.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); if (!h.line) x.closePath(); };
      if (!h.line) { x.save(); track(); x.clip(); x.globalAlpha = 0.5; x.strokeStyle = RF.text; x.lineWidth = 1; const xs = q.map((c) => c[0]), ys = q.map((c) => c[1]), x0 = Math.max(-2000, Math.min(...xs)), x1 = Math.min(4000, Math.max(...xs)), y0 = Math.max(-2000, Math.min(...ys)), y1 = Math.min(4000, Math.max(...ys)); x.beginPath(); for (let k = x0 - (y1 - y0); k < x1; k += 18) { x.moveTo(k, y1); x.lineTo(k + (y1 - y0), y0); } x.stroke(); x.restore(); }
      x.strokeStyle = ink; x.lineWidth = h.line ? 3 : 2; x.setLineDash([3, 4]); track(); x.stroke(); x.setLineDash([]);
      if (!named) label(signed(h.h), h.line ? h.p.slice(0, 2) : h.p);
    });
  },
};
