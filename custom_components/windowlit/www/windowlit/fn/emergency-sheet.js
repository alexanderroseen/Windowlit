// Keep the plan's projection, walls, openings and stairs. Replace dimensions with a numbered key.
import { MARGIN, planSheet, sheetSvg } from "./plan-sheet.js";
import { legend } from "./emergency.js";
import { say } from "./lang.js";

export function emergencySheet(data, storey, items, options) {
  const here = items.filter((p) => p.storey === storey);
  if (!here.length) return null;
  const key = legend(here), heading = [say("Emergency sheet"), options.floorName].filter(Boolean).join(" · ");
  const alt = [heading, ...key.map((p) => p.number + ". " + p.title + ": " + p.rooms)].join(" · ");
  function guide({ page, M, drawing, text, names, foot }) {
    const [w, h] = page, width = (w - 2 * MARGIN) / key.length, used = [];
    const badge = (x, y, n) => `<circle cx="${x}" cy="${y}" r="4" fill="#143c52" stroke="white" stroke-width=".6"/>` + text(x, y + 1.4, n, 4, 'text-anchor="middle" fill="white" font-weight="700"');
    // Keep nearby markers and the names of the rooms legible. A leader points back to the exact position, and the marker stays in its own room when there is a place for it.
    const free = (u, v) => !used.some(([a, b]) => Math.hypot(a - u, b - v) < 8) && !names.some(([a, b, across, down]) => Math.hypot(Math.max(0, Math.abs(u - a) - across), Math.max(0, Math.abs(v - b) - down)) < 4.6);
    const inside = (ring, u, v) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > v !== ring[j][1] > v && u < (ring[j][0] - ring[i][0]) * (v - ring[i][1]) / (ring[j][1] - ring[i][1]) + ring[i][0]) c = !c; return c; };
    const marks = here.map((p) => {
      const [x, y] = M([p.x, p.z]);
      const ring = p.room.poly?.map((q) => M(q)), near = [[x, y]];
      for (let i = 0; i < 256; i++) {
        const d = 6 + 3 * Math.floor(i / 16), t = i * Math.PI / 8;
        near.push([Math.min(w - 5, Math.max(5, x + Math.round(d * Math.cos(t)))), Math.min(foot - 5, Math.max(5, y + Math.round(d * Math.sin(t))))]);
      }
      const open = near.filter(([u, v]) => free(u, v)), home = (q) => !ring || inside(ring, ...q);
      const [a, b] = (open[0] === near[0] && near[0]) || open.find((q) => home(q) && Math.hypot(q[0] - x, q[1] - y) < 40) || open[0] || near[0];
      used.push([a, b]);
      return (x === a && y === b ? "" : `<path d="M${x} ${y}L${a} ${b}" stroke="#143c52" stroke-width=".6"/>`) + badge(a, b, p.number);
    }).join("");
    const fit = (s, max, size) => Math.min(size, max / (0.62 * Math.max(1, s.length)));
    const labels = key.map(({ number, title, rooms }, i) => {
      const x = MARGIN + width * i;
      return badge(x + 5, foot + 16, number) + text(x + 11, foot + 15, title, fit(title, width - 14, 4.5), 'font-weight="700"') + text(x + 11, foot + 21, rooms, fit(rooms, width - 14, 4));
    }).join("");
    const title = text(MARGIN, foot + 7, heading, fit(heading, w - 2 * MARGIN, 5.5), 'font-weight="700"');
    const svg = sheetSvg(page, alt, `${drawing}${marks}<path d="M${MARGIN} ${foot}H${w - MARGIN}" stroke="#143c52" stroke-width=".5"/>${title}${labels}`);
    return { page, svg, alt };
  }
  return planSheet(data, storey, { ...options, guide });
}
