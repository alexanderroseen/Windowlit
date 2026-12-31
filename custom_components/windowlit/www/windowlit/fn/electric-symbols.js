// The signs for sockets, switches and LED strips on the drawing with measures, and what they mean at the foot of the sheet. plan-sheet.js asks for them; what is drawn comes from electric-amounts.js.
import { MARGIN, esc, r2, width } from "./plan-sheet.js";
import { say } from "./lang.js";

const NAME = { socket: "Wall socket", network: "Network socket", switch: "Light switch", dimmer: "Wall dimmer", powerStrip: "Power strip", strip: "LED strip" }, WIDE = 2.9, NEXT = 3.1;   // mm: how wide a sign is, and how far out from the wall the next one stands
/* Each sign stands on the wall at 0, 0 and goes up into the room. mm on the paper. */
const knob = '<path d="M0 0V-.6M.42 -1.62L1.5 -2.9"/><circle cy="-1.2" r=".6" fill="#fff"/>';
const SIGN = {
  socket: '<path d="M0 0V-.7M-1.3 -2A1.3 1.3 0 0 0 1.3 -2Z" fill="#fff"/>',
  network: '<path d="M0 0V-.6M-1.3 -.6H1.3L0 -2.7Z" fill="#fff"/>',
  switch: knob, dimmer: knob + '<path d="M-1.5 -2.1H-.5V-2.9Z" fill="#111"/>',
  powerStrip: '<rect x="-1.4" y="-1.5" width="2.8" height="1.1" fill="#fff"/><path d="M-.7 -.95H-.69M0 -.95H.01M.7 -.95H.71" stroke-width=".4" stroke-linecap="round"/>',
};
const LINE = 'fill="none" stroke="#111" stroke-width=".45" stroke-dasharray="1.6 .5 .3 .5"';
const sign = (sort, x, y, turn) => `<g data-el="${sort}" transform="translate(${r2(x)} ${r2(y)}) rotate(${r2(turn)})" fill="none" stroke="#111" stroke-width=".2">${SIGN[sort]}</g>`;

/** For planSheet: (list of electricOf, storey) -> null when the floor has nothing, else { marks(M), legend(page, y) } as SVG. M: from metres to the paper. */
export function symbolsOf(list, storey) {
  const mine = list.filter((q) => q.storey === storey); if (!mine.length) return null;
  const marks = (M) => {
    const out = mine.filter((q) => q.sort === "strip").map((q) => `<path data-el="strip" d="M${q.line.map((p) => M([p[0], p[2]]).join(" ")).join("L")}" ${LINE}/>`), set = [];
    for (const q of mine) {
      if (q.sort === "strip") continue;
      const v = q.aim * Math.PI / 180, n = [Math.sin(v), Math.cos(v)], p = M([q.at[0] - n[0] * q.deep / 2, q.at[2] - n[1] * q.deep / 2]), e = M([q.at[0] + n[0], q.at[2] + n[1]]), l = Math.hypot(e[0] - p[0], e[1] - p[1]) || 1, u = [(e[0] - p[0]) / l, (e[1] - p[1]) / l];
      // several of a sort at the same place are one sign with a number, and another sort there stands in front of it
      const same = set.find((s) => s.sort === q.sort && s.u[0] * u[0] + s.u[1] * u[1] > 0.9 && Math.hypot(s.p[0] - p[0], s.p[1] - p[1]) < WIDE); if (same) { same.n++; continue; }
      set.push({ sort: q.sort, p, u, n: 1 });
    }
    const placed = [];
    for (const s of set) {
      const at = [...s.p]; while (placed.some((q) => Math.hypot(q[0] - at[0], q[1] - at[1]) < WIDE - 0.4)) { at[0] += s.u[0] * NEXT; at[1] += s.u[1] * NEXT; } placed.push(at);
      out.push(sign(s.sort, at[0], at[1], Math.atan2(s.u[0], -s.u[1]) * 180 / Math.PI)); if (s.n < 2) continue;
      const t = `×${s.n}`, c = [at[0] + s.u[0] * 4.2, at[1] + s.u[1] * 4.2]; placed.push(c); out.push(`<text x="${r2(c[0])}" y="${r2(c[1] + 0.75)}" font-size="2.1" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width=".7">${t}</text>`);
    }
    return `<g data-electric="">${out.join("")}</g>`;
  };
  const legend = (page, y) => {
    const has = Object.keys(NAME).filter((s) => mine.some((q) => q.sort === s)), right = page[0] - MARGIN, names = has.map((s) => say(NAME[s]));
    const lay = (size) => { let x = MARGIN, row = 0; const at = names.map((t) => { const w = 6 + width(t, size) + 4; if (x > MARGIN && x + w > right) { x = MARGIN; row++; } const p = [x, row]; x += w; return p; }); return { size, at, rows: row + 1 }; };
    const L = [2.4, 2.1, 1.8].map(lay).find((l) => l.rows <= 2) || lay(1.6);
    return `<g data-legend="">${has.map((s, i) => { const [x, row] = L.at[i], b = y + row * 3.6; return (s === "strip" ? `<path d="M${r2(x)} ${r2(b - 0.9)}h4.6" ${LINE}/>` : sign(s, x + 1.6, b, 0)) + `<text x="${r2(x + 6)}" y="${r2(b)}" font-size="${L.size}">${esc(names[i])}</text>`; }).join("")}</g>`;
  };
  return { marks, legend };
}
