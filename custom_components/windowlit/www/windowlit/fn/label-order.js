/* Which texts get a place when a drawing is crowded, and which have to stand in a list instead.
   The order: what somebody has chosen, the names of the rooms, the measures over a building (drawer-outside.js), a question ("Area 2 – room?"), the mark where a door hits something (clash-marks.js), the areas, all other measures. A text never lies on another one: it goes to the first of its spots that is
   free and whole on the screen, or it is left over. Only counts: nothing here knows about the page. drawer.js fills it, label-list.js writes it.

   A text: { kind, text, w, h, spots: [[x, y]] of its middle, or (box of the text called after, or undefined) => spots,
     rows: [{ text, px, y }] when it is more than one row, y from the middle · colour · key: its name for after · after: the key of a text it follows · near: the point it belongs to
     cut: it is shown, but not all of it · small: there is no room for it whatever else is there · of: { type, id, title }, the thing it tells about } */
import { freeSpot } from "./drawer-numbers.js";

export const ORDER = ["chosen", "name", "outside", "question", "clash", "area", "measure"];
const LINE = 16, AIR = 6, AWAY = [0, 18, -18, 36, -36, 54, -54];

/** texts on a screen of w × h pixels. taken: boxes [x0, y0, x1, y1] that something else has.
    { shown: the texts with at: [x, y], left: those without a place or with only a part of it }, both in ORDER. A text that belongs to something outside the screen is in neither, unless it was chosen. */
export function place(texts, { w, h, taken = [] }) {
  const busy = [...taken], boxes = new Map(), shown = [], left = [], seen = ([x, y]) => x >= 0 && x <= w && y >= 0 && y <= h;
  const rank = (t) => { const i = ORDER.indexOf(t.kind); return i < 0 ? ORDER.length : i; };
  for (const t of [...texts].sort((a, b) => rank(a) - rank(b) || (b.first || 0) - (a.first || 0))) {
    const spots = typeof t.spots === "function" ? t.spots(boxes.get(t.after)) : t.spots;
    const whole = (wide) => (t.small ? [] : spots.filter(([x, y]) => x >= wide / 2 && x <= w - wide / 2 && y >= t.h / 2 && y <= h - t.h / 2)), free = (wide) => { const l = whole(wide); return l.length ? freeSpot(busy, l, wide, t.h) : null; }, full = free(t.w), at = full || (t.short ? free(t.short.w) : null);
    if (at) { shown.push({ ...t, ...(full ? {} : t.short), at }); if (t.key) boxes.set(t.key, busy[busy.length - 1]); }
    if (at ? t.cut || !full : t.kind === "chosen" || (t.near ? [t.near] : spots).some(seen)) left.push(t);
  }
  return { shown, left };
}

/** Gathers the texts of one drawing while it is drawn, since the last one to be drawn may be the first to get a place. width(text, px): how wide a text is. */
export function gather(width) {
  const texts = [], taken = [], wide = (t, px = 13) => width(t, px) + AIR, add = (t) => { texts.push(t); };
  /** One row about a point. A letter or a number that names the point never moves away from it. */
  const label = (text, x, y, colour, kind = "question") => { text = String(text); const mark = text.length < 3; add({ kind: mark ? "chosen" : kind, mark, text, colour, w: wide(text), h: LINE, spots: mark ? [[x, y]] : AWAY.map((d) => [x, y + d]) }); };
  label.add = add;
  label.keep = (box) => { if (box) taken.push(box); };
  label.place = (size) => place(texts, { ...size, taken });
  /** The name of a room and its area. rows: roomLabel() in drawer.js. box: [width, height] of the room on the screen. inside(x, y): the point is in the room, so that no name wanders into the next one. */
  label.room = ({ id, name, area, rows, at: [cx, cy], box: [, high], inside = () => true, colours = [] }) => {
    const N = rows.filter((r) => !r.area), px = N[0].px, step = px + 4, h = N.length * step, both = rows.length > N.length, y0 = both ? cy - step / 2 : cy, of = { type: "room", id, title: name };
    const fits = (y, tall) => Math.abs(y - cy) + tall / 2 <= high / 2 && inside(cx, y), spots = [y0]; for (let d = step / 2; d < high / 2; d += step / 2) for (const y of [y0 + d, y0 - d]) if (fits(y, h)) spots.push(y);
    add({ kind: "name", key: `room/${id}`, text: name, of, near: [cx, cy], w: Math.max(...N.map((r) => width(r.text, px))) + AIR, h, rows: N.map((r, i) => ({ text: r.text, px, y: (i - (N.length - 1) / 2) * step })), cut: N.some((r) => r.text.endsWith("…")) && !name.endsWith("…"), spots: spots.map((y) => [cx, y]), colour: colours[0] });
    // An area without a name beside it would be read as the area of something else, so it goes where the name went: under it, or in the list. Over it, it would be read as the area of the room above.
    add({ kind: "area", text: area, of, near: [cx, cy], w: width(area, px) + AIR, h: step, rows: [{ text: area, px, y: 0 }], small: !both, after: `room/${id}`, spots: (b) => (b ? [b[3] + step / 2].filter((y) => fits(y, step - 0.5)).map((y) => [cx, y]) : []), colour: colours[1] });
  };
  /** short: what is written when there is no room for all of it, and then all of it is in the list.
      curve(q): { p, n } of the place q of the way along a round wall, on the screen.
      The measure of a wall from a to b on the screen, t pixels thick: along one side of it, and for the chosen one along the other side too. small: the drawing is too small for the measures of walls. */
  label.wall = ({ id, title, text, a, b, t, chosen, small, colour, curve = null, short = "" }) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]], w = wide(text), off = t / 2 + 3 + Math.abs(n[0]) * w / 2 + Math.abs(n[1]) * 8;
    const on = (q, side) => { if (!curve) return [a[0] + (b[0] - a[0]) * q + n[0] * off * side, a[1] + (b[1] - a[1]) * q + n[1] * off * side]; const c = curve(q), o = t / 2 + 3 + Math.abs(c.n[0]) * w / 2 + Math.abs(c.n[1]) * 8; return [c.p[0] + c.n[0] * o * side, c.p[1] + c.n[1] * o * side]; }, S = [0.5, 0.36, 0.64, 0.22, 0.78], spots = S.map((q) => on(q, 1));
    if (chosen) spots.push(...S.map((q) => on(q, -1)), ...S.flatMap((q) => [2, -2, 3, -3].map((k) => on(q, k))));
    add({ kind: chosen ? "chosen" : "measure", text, of: { type: "wall", id, title }, near: on(0.5, 0), first: L, w, h: LINE, spots, small: small && !chosen, colour, ...(short ? { short: { text: short, w: wide(short) } } : {}) });
  };
  /** The canvas x, but the texts that are written on it are gathered here. For the parts of the drawing that write their own: buildings, roofs, the plot, the letters of corners. */
  label.canvas = (x, kind) => new Proxy(x, {
    get: (_, k) => (k === "strokeText" ? () => {} : k === "fillText" ? (t, a, b) => label(t, a, b, x.fillStyle, kind || (/^[+−-]?\d[\d.,]* ?(m|cm)?$/.test(t) ? "measure" : "name")) : typeof x[k] === "function" ? x[k].bind(x) : x[k]),
    set: (_, k, v) => { x[k] = v; return true; } });
  return label;
}

/** What is left over as rows for a list: [{ type, id, title, texts }], everything about one thing together, in the order it was left. A letter that names a point says nothing in a list. */
export function leftRows(left) {
  const rows = new Map();
  for (const t of left) {
    if (t.mark) continue; const key = t.of ? `${t.of.type}/${t.of.id}` : `text/${t.text}`; if (!rows.has(key)) rows.set(key, { type: t.of?.type || "", id: t.of?.id ?? "", title: t.of ? t.of.title : t.text, texts: [] });
    if (t.of && t.kind !== "name" && !rows.get(key).texts.includes(t.text)) rows.get(key).texts.push(t.text);
  }
  return [...rows.values()];
}
