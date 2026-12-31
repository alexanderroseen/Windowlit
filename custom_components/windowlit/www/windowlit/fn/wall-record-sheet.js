/* What is written about the walls, on paper: one page for each wall that has something, with its date, and the code of the drawing (drawing-code.js) beside the date of the paper.
   A page is as wide as the paper and the wall is to scale. A long list goes on on one more sheet. plan-sheet-view.js shows it and prints it. Only reads. */
import { inFeet } from "./dimensions.js";
import { MARGIN, PAPER, esc, r2, sheetSvg } from "./plan-sheet.js";
import { CARE, PAPER_INK, WARNING, drawFace, layerText, long, markText, rowsOf, sideName, sumText, whyText } from "./wall-record-face.js";
import { SIDES, faceOf } from "./wall-record.js";
import { say } from "./lang.js";

const SCALES = [20, 25, 50, 75, 100, 125, 150, 200, 250, 400, 500], FEET = [16, 24, 32, 48, 64, 96, 128, 192, 384], SIZE = 3.2, LINE = 4.6, NOTE = 2.8;
/** What is said about a wall, in rows: { head } or { text }. The same on the paper and in the list on the screen, so that a screen reader gets all of it. */
export function wallRows(h, plan, w, e, { day = (d) => d } = {}) {
  const out = [], say1 = (text) => out.push({ text }), F = SIDES.map((s) => faceOf(plan, w, s));
  if (e.layers?.length) {
    const first = F.find((f) => f.side === (e.from || "plus")); out.push({ head: say("What the wall is made of, from the side towards {a}", { a: sideName(first) }) });
    e.layers.forEach((l, i) => say1(`${i + 1}. ${layerText(h, l)}`)); say1(sumText(h, e.layers, w.t));
  }
  const more = [e.studs && say("{a} between the studs, from centre to centre", { a: long(h, e.studs) }), ...F.filter((f) => e.paint?.[f.side]).map((f) => say("Paint towards {a}: {b}", { a: sideName(f), b: e.paint[f.side] })), e.date && say("Date: {a}", { a: day(e.date) }), e.note].filter(Boolean);
  if (more.length) { out.push({ head: say("About the wall") }); more.forEach(say1); }
  for (const f of F) { const l = (e.marks || []).filter((m) => m.side === f.side); if (!l.length) continue; out.push({ head: say("Hidden in the wall, seen from {a}", { a: sideName(f) }) }); l.forEach((m, i) => say1([`${i + 1}. ${markText(h, f, m)}`, whyText(f, m)].filter(Boolean).join(". "))); }
  if (e.photos?.length) { out.push({ head: say("Photos in the media folder of Home Assistant") }); for (const p of e.photos) say1([p.media.replace(/^media-source:\/\/media_source\//, ""), p.text].filter(Boolean).join(" · ")); }
  return out;
}
/** list: [{ w, e, name }]. o: { paper, date: with the code, name: of the home, day }. Gives [{ svg, page, wall }]. */
export function wallSheets(h, plan, list, o = {}) {
  const [H, W] = PAPER[o.paper] || (inFeet(h) ? PAPER.letter : PAPER.a4), wide = W - 2 * MARGIN, bottom = H - MARGIN;
  const text = (x, y, t, z = SIZE, more = "") => `<text x="${r2(x)}" y="${r2(y)}" font-size="${z}" ${more}>${esc(t)}</text>`, bold = 'font-weight="600"';
  return list.flatMap(({ w, e, name }) => {
    const F = SIDES.map((s) => faceOf(plan, w, s)), shown = F.filter((f) => (e.marks || []).some((m) => m.side === f.side)), room = shown.length > 1 ? 72 : 110, longest = Math.max(0.1, ...shown.map((f) => f.length)), highest = Math.max(0.1, ...shown.map((f) => Math.max(...f.heights)));
    const n = (inFeet(h) ? FEET : SCALES).find((s) => longest * 1000 / s <= wide && highest * 1000 / s <= room) || Math.ceil(Math.max(longest * 1000 / wide, highest * 1000 / room) / 100) * 100, k = 1000 / n, title = [o.name, name].filter(Boolean).join(" · "), sheets = [[]]; let y = MARGIN + 18;
    const add = (high, draw) => { if (y + high > bottom && sheets.at(-1).length) { sheets.push([]); y = MARGIN + 18; } sheets.at(-1).push(draw(y)); y += high; };
    const warn = rowsOf(`⚠ ${say(WARNING)} ${say(CARE)}`, wide - 6, SIZE); add(warn.length * LINE + 5, (t) => `<rect x="${MARGIN}" y="${r2(t)}" width="${r2(wide)}" height="${r2(warn.length * LINE + 2)}" fill="none" stroke="#111" stroke-width=".5"/>${warn.map((q, i) => text(MARGIN + 3, t + 4.3 + i * LINE, q, SIZE, bold)).join("")}`);
    for (const f of shown) { const high = Math.max(...f.heights) * k; add(high + 14, (t) => text(MARGIN, t + 4, say("Seen from {a}, {b} long. Scale 1:{n}", { a: sideName(f), b: long(h, f.length), n }), NOTE, 'fill="#444"') + drawFace(h, f, e.marks.filter((m) => m.side === f.side), { X: (x) => MARGIN + x * k, Y: (v) => t + 8 + high - v * k, z: SIZE, C: PAPER_INK })); }
    const rows = wallRows(h, plan, w, e, o); rows.forEach((r, i) => { const l = rowsOf(r.head || r.text, wide - (r.head ? 0 : 3), SIZE), next = r.head ? LINE * 2 : 0, high = l.length * LINE + (r.head ? 2.5 : 0); if (next && y + high + next > bottom && sheets.at(-1).length) { sheets.push([]); y = MARGIN + 18; } add(high, (t) => l.map((q, j) => text(MARGIN + (r.head ? 0 : 3), t + (r.head ? 6 : 3.6) + j * LINE, q, SIZE, r.head ? bold : "")).join("")); });
    for (const q of rowsOf(say("Worked out from the model of the home. Measure on site before you order or build."), wide, NOTE)) add(LINE, (t) => text(MARGIN, t + 4, q, NOTE, 'fill="#444"'));
    const head = rowsOf(title, wide, 4.6);
    return sheets.map((s, i) => ({ page: [W, H], wall: w.id, svg: sheetSvg([W, H], title, text(MARGIN, MARGIN + 5, head.length > 1 ? head[0] + "…" : head[0], 4.6, bold) + text(MARGIN, MARGIN + 10.5, [o.date, sheets.length > 1 && say("Sheet {a} of {b}", { a: i + 1, b: sheets.length })].filter(Boolean).join(" · "), NOTE) + s.join("")) }));
  });
}
