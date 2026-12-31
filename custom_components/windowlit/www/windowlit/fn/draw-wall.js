

import { esc, number } from "../overview.js";
import { say } from "./lang.js";
import { touchOnly } from "./text.js";
import { bodyIn, ceilingOf } from "./storey-heights.js";
import { LINTEL, tallLimit, wantsUp } from "./tall-windows.js";
import { bodyOf } from "./planbuild.js";
import { outline } from "./drawer-tops.js";
import { THICK, roofOver } from "./roof-reach.js";

const VB = 300, PAD = 22, m2 = (v) => number(v, 2), FIELD = { pos: "rtop", height: "rtoh", sill: "rtos" };

export const RV_CSS = `
  .rvbox{margin:4px 0 6px}.rvbox .rthj{margin:2px 0}
  .rvvy svg{display:block;width:100%;height:auto;touch-action:none}
  .rvvy .vagg{fill:var(--sg-yta-rad);stroke:var(--sg-text-3);stroke-width:1.5}
  .rvvy .golv{stroke:var(--sg-text-2);stroke-width:2}
  .rvvy .opp{fill:var(--sg-bakgrund);stroke:var(--sg-text-2);stroke-width:1.5;cursor:move}
  .rvvy .opp.dold{stroke-dasharray:5 3}
  .rvvy .opp.vald{fill:var(--sg-aktiv);fill-opacity:.25;stroke:var(--sg-aktiv);stroke-width:3}
  .rvvy g[data-rvo]:focus,.rvvy g[data-rvh]:focus{outline:none}.rvvy g[data-rvo]:focus-visible .opp{stroke:var(--sg-fokus);stroke-width:4}
  .rvvy .rvyta{fill:transparent;cursor:ns-resize}.rvvy .rvgrep{fill:var(--sg-bakgrund);stroke:var(--sg-aktiv);stroke-width:3}
  .rvvy g[data-rvh]:focus-visible .rvgrep{stroke:var(--sg-fokus);stroke-width:4}
  .rvvy .matt{stroke:var(--sg-text);stroke-width:1}.rvvy text{fill:var(--sg-text);font-size:13px}.rvvy text.sv{fill:var(--sg-text-2)}
  @media (prefers-reduced-motion:no-preference){.rvvy .opp{transition:fill-opacity .15s}}
`;

export const rvMethods = {
  rvWall() {
    const v = this.selected, pl = this.plan; if (!v) return null;
    if (v.type === "wall") return pl.wallList.find((w) => w.id === v.id) || null;
    if (v.type === "opening") { const o = pl.openings.find((x) => x.id === v.id); return (o && pl.wallList.find((w) => w.id === o.wall)) || null; }
    return null;
  },
  rvRear(w) { return !!w && this.rvRearId === w.id; },
  rvHtml(w) {
    const rear = this.rvRear(w);
    return `<div class="rvbox"><p class="rthj" id="rvrub"><b>${esc(say(rear ? "The wall seen from the back" : "The wall seen from the front"))}</b> ${esc(say(rear ? "(starts on the right)" : "(starts on the left)"))}</p>
      <div class="rvvy">${this.rvSvg(w)}</div>
      <p class="rthj">${touchOnly() ? "Drag a door or window sideways, a window also up or down (sill). The selected one has handles: the top edge changes the height, the window's lower edge the sill." : "Drag a door or window sideways (Alt = 1 cm), a window also up or down (sill). The selected one has handles: the top edge changes the height, the window's lower edge the sill. With the keyboard: tab to it and use the arrow keys (Shift = 1 cm)."}</p>
      <button type="button" id="rvbak" data-rvbak aria-pressed="${rear}">Show the back</button></div>`;
  },
  rvSvg(w) {
    const pl = this.plan, L = this.lengthM(w), R = !w.arc && roofOver(pl, bodyOf(pl, w)), top = w.arc ? null : outline(pl, w, L, R && R.goesUp(w) ? R : null, THICK), own = ceilingOf(bodyIn(pl, w), w.storey), th = Math.max(own, ...pl.openings.filter((o) => o.wall === w.id && wantsUp(pl, o, w)).map((o) => tallLimit(pl, o, w).top), ...(top || []).map((q) => q[1])), v = this.selected, rear = this.rvRear(w);
    const k = Math.min((VB - 2 * PAD) / Math.max(L, 0.1), 130 / th), x0 = PAD + (VB - 2 * PAD - L * k) / 2, gy = 30 + th * k, H = gy + 44;
    this.rvGeo = { k, rear };
    const X = (s) => x0 + (rear ? L - s : s) * k, Y = (h) => gy - h * k;
    const op = pl.openings.filter((o) => o.wall === w.id).sort((a, b) => a.pos - b.pos);
    const nr = (o) => pl.openings.filter((x) => x.type === o.type).findIndex((x) => x.id === o.id) + 1;
    let s = `<svg viewBox="0 0 ${VB} ${H}" role="group" aria-labelledby="rvrub">
      ${top ? `<path class="vagg" d="M${[[0, 0], ...top, [L, 0]].map(([s, h]) => `${+X(s).toFixed(2)} ${+Y(h).toFixed(2)}`).join("L")}Z"/>` : `<rect class="vagg" x="${x0}" y="${Y(th)}" width="${L * k}" height="${th * k}"/>`}
      <line class="golv" x1="${x0 - 8}" y1="${gy}" x2="${x0 + L * k + 8}" y2="${gy}"/>
      <text x="${X(L / 2)}" y="${Y(th) - 6}" text-anchor="middle">${m2(L)} m</text>
      <text class="sv" x="${x0 - 4}" y="${Y(th / 2)}" text-anchor="end" dominant-baseline="middle">${m2(th)}</text>`;
    const chain = [0]; let grip = "";
    for (const o of op) {
      const fo = o.type === "windowPane", b0 = Math.max(0, o.pos - o.width / 2), b1 = Math.min(L, o.pos + o.width / 2);
      const y0 = fo ? o.sill : 0, y1 = Math.min(th, y0 + o.height), selected = v && v.type === "opening" && v.id === o.id;
      const nameLabel = say(fo ? "Window {n}" : "Door {n}", { n: nr(o) }), txt = `${m2(o.width)} × ${m2(o.height)}`;
      s += `<g data-rvo="${esc(o.id)}" id="rvo-${esc(o.id)}" tabindex="0" role="button" aria-pressed="${selected}"
        aria-label="${esc(say(selected ? "{a}, selected: {b} m from the start of the wall, {c} m" : "{a}: {b} m from the start of the wall, {c} m", { a: nameLabel, b: m2(o.pos), c: txt }) + (fo ? say(", sill {a} m", { a: m2(o.sill) }) : ""))}">
        <rect class="opp${fo && w.side === "neighbour" ? " dold" : ""}${selected ? " vald" : ""}" x="${Math.min(X(b0), X(b1))}" y="${Y(y1)}" width="${(b1 - b0) * k}" height="${(y1 - y0) * k}"/>
        ${(b1 - b0) * k >= 46 ? `<text x="${X(o.pos)}" y="${Y((y0 + y1) / 2)}" text-anchor="middle" dominant-baseline="middle" aria-hidden="true">${nameLabel}</text>` : ""}</g>`;
      if (selected) {
        const hand = (field, y, label, varde, max) => `<g data-rvh="${field}" id="rvh-${field}" tabindex="0" role="slider" aria-orientation="vertical"
          aria-label="${esc(`${label}, ${nameLabel}`)}" aria-valuemin="${field === "height" ? 0.3 : 0}" aria-valuemax="${m2(max).replace(",", ".")}" aria-valuenow="${varde}" aria-valuetext="${esc(`${m2(varde)} m`)}">
          <rect class="rvyta" x="${X(o.pos) - 28}" y="${y - 28}" width="56" height="56"/><rect class="rvgrep" x="${X(o.pos) - 12}" y="${y - 5}" width="24" height="10" rx="5"/></g>`;
        const { top: limit, why } = tallLimit(pl, o, w), most = limit - 0.05; grip += hand("height", Y(y1), "Height", o.height, most - (fo ? o.sill : 0));
        if (fo) grip += hand("sill", Y(y0), "Sill", o.sill, Math.max(0, Math.min(most - o.height, wantsUp(pl, o, w) && why !== "roof" && why !== "top" ? own - LINTEL : Infinity)));
      }
      chain.push(b0, b1);
    }
    chain.push(L);
    const my = gy + 20;
    s += `<line class="matt" x1="${x0}" y1="${my}" x2="${x0 + L * k}" y2="${my}"/>`;
    for (let i = 0; i < chain.length; i++) {
      s += `<line class="matt" x1="${X(chain[i])}" y1="${my - 5}" x2="${X(chain[i])}" y2="${my + 5}"/>`;
      const d = i ? chain[i] - chain[i - 1] : 0;
      if (i && d > 0.04 && d * k >= 28) s += `<text x="${X((chain[i] + chain[i - 1]) / 2)}" y="${my + 16}" text-anchor="middle">${m2(d)}</text>`;
    }
    return s + grip + "</svg>";
  },
  rvDraw(f) { const w = this.rvWall(), view = f.querySelector(".rvvy"); if (w && view) view.innerHTML = this.rvSvg(w); },
  rvChoose(id) {
    const o = this.plan.openings.find((x) => x.id === id); if (!o) return null;
    if (!(this.selected && this.selected.type === "opening" && this.selected.id === id)) { this.selected = { type: "opening", id }; this.drawSide(); this.draw(); this.modeKey(this.pickedText(this.selected), true); }
    return o;
  },
  /** start: the sizes it had when it was taken hold of. A window that is pulled along under a sloping roof gets them back where there is room for them. */
  rvAssign(o, field, varde, start = null) {
    const w = this.plan.wallList.find((x) => x.id === o.wall); if (!w) return false;
    const n = this.normOpening(Object.assign({}, o, field === "pos" && start ? { height: start.height, sill: start.sill } : {}, { [field]: Math.max(0, varde) }), w);
    if (!n || this.collision(n) || Math.abs(n[field] - o[field]) < 0.001) return false;
    Object.assign(o, n); return true;
  },
  /** Said after a window was moved along its wall to a place where the roof or the wall is lower. */
  rvLower(o, field, start) { return field === "pos" && (o.height < start.height - 0.005 || (o.sill || 0) < (start.sill || 0) - 0.005) ? " " + say("The wall is lower there, so it was moved down or made lower.") : ""; },
  rvText(o, field) {
    const nameLabel = this.openingName(o);
    return field === "pos" ? say("{a}: {b} m from the start of the wall.", { a: nameLabel, b: m2(o.pos) }) : field === "height" ? say("{a}: height {b} m.", { a: nameLabel, b: m2(o.height) }) : say("{a}: sill {b} m.", { a: nameLabel, b: m2(o.sill) });
  },
  rvField(f, o) { for (const [k, id] of Object.entries(FIELD)) { const p = f.querySelector("#" + id); if (p) p.value = m2(o[k]); } },
  rvConnect(f) {
    if (f._rv) return; f._rv = true;
    let dr = null;
    f.addEventListener("click", (e) => {
      if (!e.target.closest || !e.target.closest("[data-rvbak]")) return;
      const w = this.rvWall(); if (!w) return;
      this.rvRearId = this.rvRear(w) ? null : w.id; this.drawSide();
      this.modeKey(this.rvRear(w) ? "The wall is shown from the back, start on the right." : "The wall is shown from the front, starting on the left.", true);
    });
    f.addEventListener("pointerdown", (e) => {
      if (!e.target.closest || e.button > 0) return;
      const h = e.target.closest("[data-rvh]"), g = !h && e.target.closest("[data-rvo]"); if (!h && !g) return;
      const v = this.selected, id = h ? v && v.type === "opening" && v.id : g.getAttribute("data-rvo"), o = id && this.rvChoose(id); if (!o) return;
      const svg = f.querySelector(".rvvy svg"); if (!svg) return;
      dr = { id, x: e.clientX, y: e.clientY, field: h ? h.getAttribute("data-rvh") : null, fo: o.type === "windowPane", start: { pos: o.pos, height: o.height, sill: o.sill }, scale: VB / svg.getBoundingClientRect().width, move: false };
      try { f.setPointerCapture(e.pointerId); } catch {   } e.preventDefault();
      const ng = f.querySelector(h ? `#rvh-${dr.field}` : `#rvo-${CSS.escape(id)}`); if (ng) ng.focus({ preventScroll: true });
    });
    f.addEventListener("pointermove", (e) => {
      if (!dr) return;
      const o = this.plan.openings.find((x) => x.id === dr.id); if (!o || !this.rvGeo) return;
      const dx = (e.clientX - dr.x) * dr.scale, dy = (e.clientY - dr.y) * dr.scale;
      if (!dr.move) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 4) return;
        dr.move = true; this.before();
        dr.field ||= dr.fo && Math.abs(dy) > Math.abs(dx) ? "sill" : "pos";
      }
      const step = e.altKey ? 0.01 : 0.1, k = this.rvGeo.k, d = dr.field === "pos" ? (this.rvGeo.rear ? -dx : dx) / k : -dy / k;
      if (this.rvAssign(o, dr.field, Math.round((dr.start[dr.field] + d) / step) * step, dr.start)) {
        this.rvDraw(f); this.draw(); this.rvField(f, o); this.modeKey(this.rvText(o, dr.field));
        const ng = f.querySelector(dr.field === "pos" ? `#rvo-${CSS.escape(dr.id)}` : `#rvh-${dr.field}`); if (ng) ng.focus({ preventScroll: true });
      }
    });
    const end = () => {
      if (!dr) return; const d = dr; dr = null;
      if (!d.move) return;
      const o = this.plan.openings.find((x) => x.id === d.id);
      if (!o || ["pos", "height", "sill"].every((q) => Math.abs(o[q] - d.start[q]) < 0.005)) return this.undoQuiet();
      this.after(""); this.modeKey(this.rvText(o, d.field) + this.rvLower(o, d.field, d.start), true);
    };
    f.addEventListener("pointerup", end); f.addEventListener("pointercancel", end);
    f.addEventListener("keydown", (e) => {
      const h = e.target.closest && e.target.closest("[data-rvh]"), g = !h && e.target.closest && e.target.closest("[data-rvo]"); if (!h && !g) return;
      const v = this.selected, id = h ? v && v.type === "opening" && v.id : g.getAttribute("data-rvo"); if (!id) return;
      if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); this.rvChoose(id); return; }
      const sid = e.key === "ArrowLeft" || e.key === "ArrowRight", up = e.key === "ArrowUp" || e.key === "ArrowDown";
      if (!sid && !up) return;
      const o = this.rvChoose(id); if (!o) return;
      const field = h ? h.getAttribute("data-rvh") : sid ? "pos" : o.type === "windowPane" ? "sill" : null;
      if (!field || (h && sid)) { if (!field) { e.preventDefault(); this.modeKey("A door is on the floor. Change the height with the handle on the top edge.", true); } return; }
      e.preventDefault(); e.stopPropagation();
      const character = e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 1, mirror = field === "pos" && this.rvGeo && this.rvGeo.rear ? -1 : 1;
      this.before(); const was = { height: o.height, sill: o.sill };
      if (!this.rvAssign(o, field, o[field] + character * mirror * (e.shiftKey ? 0.01 : 0.1))) { this.hist.pop(); return this.modeKey(say("{a} cannot be changed any further in that direction.", { a: this.openingName(o) }), true); }
      this.after(""); this.modeKey(this.rvText(o, field) + this.rvLower(o, field, was), true);
    });
  },
};
