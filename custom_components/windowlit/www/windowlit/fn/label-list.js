/* Writes the texts of the drawing tool where label-order.js has put them, and lists those that had no room: finish(rt, x, label, size, colours, host) is called at the end of every drawing.
   rt = the drawing tool, x = the canvas, colours: { bg }, host = the place of the list in the side panel. A row in the list chooses the wall or the room, so that a measure that had no room is shown first. */
import { leftRows } from "./label-order.js";
import { say } from "./lang.js";
import { flat } from "./wall-arc.js";

const PART = 0.6, CLOSEST = 400;   // a room that is chosen in the list takes up this much of the drawing, and pixels per metre as in zoomTo of drawer.js

export function finish(rt, x, label, size, colours, host) {
  const { shown, left } = label.place(size); x.save(); x.textAlign = "center"; x.textBaseline = "middle"; x.lineWidth = 4; x.strokeStyle = colours.bg;
  for (const { rows, text, at: [a, b], colour, draw } of shown) if (draw) draw(x, a, b); else for (const r of rows || [{ text, px: 13, y: 0 }]) { x.font = `600 ${r.px}px system-ui, sans-serif`; x.strokeText(r.text, a, b + r.y); x.fillStyle = colour || "#fff"; x.fillText(r.text, a, b + r.y); }
  x.restore(); list(rt, leftRows(left), host); return left;
}
/** Chooses the thing of a row and puts it in the middle. A room comes closer when it is small on the screen, so that its name and area have room: the measure of a chosen wall is always shown. */
export function choose(rt, row) {
  const wall = row.type === "wall" && rt.plan.wallList.find((w) => w.id === row.id), room = row.type === "room" && rt.plan.room.find((r) => r.id === row.id), P = wall ? flat(wall).flatMap((w) => [w.a, w.b]) : room ? room.p : null; if (!P) return;
  rt.r3Aside?.(); rt.selected = { type: row.type, id: row.id }; const v = rt.view, [x, z] = [0, 1].map((k) => { const l = P.map((p) => p[k]); return [Math.min(...l), Math.max(...l)]; });
  if (v) {
    v.cx = (x[0] + x[1]) / 2; v.cz = (z[0] + z[1]) / 2;
    if (room) { const s = rt.size(); v.s = Math.max(v.s, Math.min(CLOSEST, (PART * s.w) / Math.max(x[1] - x[0], 0.5), (PART * s.h) / Math.max(z[1] - z[0], 0.5))); }
  }
  rt.drawSide(); rt.draw();
}
export function list(rt, rows, host) {
  if (!host?.ownerDocument || rt.pull) return;
  const key = JSON.stringify(rows); if (host.dataset.key === key) return; host.dataset.key = key; host.hidden = !rows.length;
  const doc = host.ownerDocument, active = rt.k?.shadowRoot?.activeElement, held = !!active && host.contains(active), make = (into, tag, text, more = {}) => { const e = doc.createElement(tag); if (text) e.textContent = text; Object.assign(e, more); into.append(e); return e; };
  host.replaceChildren(); if (!rows.length) return; const fold = make(host, "details", "", { className: "rtlv", open: !!rt.folds?.left }); fold.dataset.fall = "left"; const head = make(fold, "summary", say("Not shown in the drawing")); make(head, "small", String(rows.length)); const all = make(fold, "div", "", { className: "rtfas" });
  make(all, "p", say("There was no room for these texts. Zoom in, or tap one to see it."), { className: "rthj" }); const ul = make(all, "ul", "", { className: "rtlista" });
  for (const r of rows) {
    const text = r.texts.length ? say("{a}: {b}", { a: r.title, b: r.texts.join(", ") }) : r.title, li = make(ul, "li", ""); if (!r.type) { li.textContent = text; continue; }
    make(li, "button", text, { type: "button", className: "rtk", onclick: (e) => { e.stopPropagation(); choose(rt, r); } }).style.cssText = "max-width:100%;white-space:normal;overflow-wrap:anywhere;text-align:start;padding:6px 12px";
  }
  if (held) head.focus();
}
