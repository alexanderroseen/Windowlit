// A drawing of one floor on a sheet of paper, to a true scale, with the measures of dimensions.js: for a joiner, an electrician or a furniture shop.
// Everything here is worked out from the house file, so it is the same for a drawn home and one from a file. No screen is needed; plan-sheet-view.js shows it.
import { dimensionsOf, areaText, inFeet, lengthText, outsideSides } from "./dimensions.js";
import { say } from "./lang.js";

const WALL = /^(vagg|wall)/, WINDOW = /^(fonster|window)/, DOOR = /^(dorr|door)/, STAIRS = /^(trapp|stair)/;
const LOW = 0.4, CUT = 1.5, FOOT = 24, CHAIN = 7, FIRST = 6;   // the height of the cut in metres, the rest in mm on the paper
export const MARGIN = 10, PAPER = { a4: [297, 210], a3: [420, 297], letter: [279.4, 215.9] };
const HALO = 'paint-order="stroke" stroke="#fff" stroke-width=".9" stroke-linejoin="round"';   // white round a text that the arc of a door goes through
const SCALES = [20, 25, 50, 75, 100, 125, 150, 200, 250, 400, 500, 1000], FEET = [24, 32, 48, 64, 96, 128, 192, 384, 768, 1536];
export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const r2 = (v) => Math.round(v * 100) / 100;

/** Where the plane at height y (metres) goes through one mesh: closed outlines where the mesh is closed, else loose lines. Points in metres [x, z]. */
export function slice({ p, i }, y) {
  const at = y * 100 + 0.013, next = new Map(), key = (a) => `${Math.round(a[0] * 1000)},${Math.round(a[1] * 1000)}`;   // a hair beside the corners, so that no corner lies in the plane
  const segments = [];
  for (let q = 0; q < i.length; q += 3) {
    const cut = [];
    for (const [s, t] of [[0, 1], [1, 2], [2, 0]]) {
      const a = i[q + s] * 3, b = i[q + t] * 3, ya = p[a + 1], yb = p[b + 1]; if ((ya < at) === (yb < at)) continue;
      const f = (at - ya) / (yb - ya); cut.push([(p[a] + (p[b] - p[a]) * f) / 100, (p[a + 2] + (p[b + 2] - p[a + 2]) * f) / 100]);
    }
    if (cut.length === 2 && key(cut[0]) !== key(cut[1])) segments.push(cut);
  }
  for (const s of segments) for (const e of s) { const k = key(e); if (!next.has(k)) next.set(k, []); next.get(k).push(s); }
  const used = new Set(), out = [];
  for (const first of segments) {
    if (used.has(first)) continue; used.add(first); const line = [first[0], first[1]], start = key(first[0]); let closed = false;
    for (;;) {
      const end = key(line[line.length - 1]); if (end === start) { line.pop(); closed = true; break; }
      const s = next.get(end).find((x) => !used.has(x)); if (!s) break; used.add(s); line.push(key(s[0]) === end ? s[1] : s[0]);
    }
    out.push({ line: straight(line, closed), closed });
  }
  return out;
}
/** The same outline without the points that lie on a straight line between their neighbours. */
function straight(P, closed) {
  return P.filter((b, i) => { if (!closed && (!i || i === P.length - 1)) return true; const a = P[(i + P.length - 1) % P.length], c = P[(i + 1) % P.length]; return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) > 1e-5; });
}

/** The floors that have rooms, from the ground up. */
export const floorsOf = (data) => [...new Set((data?.room || []).filter((r) => r.box).map((r) => r.storey || 0))].sort((a, b) => a - b);

/** The outlines of the things with such names at height y, one list per mesh. */
const cuts = (data, which, y) => (data.object || []).filter((o) => which.test(o.n || "")).flatMap((o) => whole((o.d || []).filter((d) => d.p && d.i).map((d) => slice(d, y)))).filter((l) => l.length);
const keyOf = (p) => p.map((v) => Math.round(v * 1000)).join();
/** Loose lines put together end to end, in both directions. */
function chained(lines) {
  const rest = new Set(lines), out = [];
  for (const first of lines) {
    if (!rest.delete(first)) continue; let line = [...first.line], turned = false;
    for (;;) {
      const end = keyOf(line.at(-1)); if (line.length > 2 && end === keyOf(line[0])) { line.pop(); out.push({ line: straight(line, true), closed: true }); line = null; break; }
      const x = [...rest].find((q) => keyOf(q.line[0]) === end || keyOf(q.line.at(-1)) === end); if (x) { rest.delete(x); line.push(...(keyOf(x.line[0]) === end ? x.line : [...x.line].reverse()).slice(1)); continue; }
      if (turned) break; turned = true; line.reverse();
    }
    if (line) out.push({ line: straight(line, false), closed: false });
  }
  return out;
}
/** Both points on one edge of an outline, to the millimetre. */
const along = (a, b, line) => line.some((p, i) => { const q = line[(i + 1) % line.length], x = q[0] - p[0], z = q[1] - p[1], l = Math.hypot(x, z); return l > 0 && [a, b].every((e) => { const u = e[0] - p[0], v = e[1] - p[1], t = (u * x + v * z) / l; return Math.abs(u * z - v * x) / l < 0.001 && t > -0.001 && t < l + 0.001; }); });
/** A wall with a facade has a thin slab outside, and its own side towards the slab is left out of the model, since nobody sees it there (planbuild-materials.js). On paper that side is closed again, or the wall would be hollow. parts: what slice() gave for each mesh of one thing. */
export function whole(parts) {
  const own = parts.map((l) => (l.some((x) => !x.closed) ? [...l.filter((x) => x.closed), ...chained(l.filter((x) => !x.closed))] : l)), slabs = own.flat().filter((x) => x.closed);
  const shut = own.map((l) => l.map((x) => (!x.closed && slabs.some((c) => along(x.line[0], x.line.at(-1), c.line)) ? { line: straight(x.line, true), closed: true } : x))), loose = shut.flat().filter((x) => !x.closed);
  return loose.length < 2 ? shut : [...shut.map((l) => l.filter((x) => x.closed)), ...chained(loose).map((x) => [x])];
}
export const width = (s, size) => String(s).length * size * 0.56;   // near enough for a sans-serif: a little too wide rather than too narrow

/** How the doors of a floor open, for those the house file knows it for: a home from a 3D file may not say, and then nothing is drawn. Nothing is guessed. */
const point = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const swingsOf = (data, storey) => (Array.isArray(data.doorSwings) ? data.doorSwings : []).filter((q) => q && (q.storey || 0) === storey && point(q.a) && point(q.b) && point(q.n) && Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) > 0.1);
/** One door on the paper. M: from metres to the paper, k: mm for a metre. at: points along what is drawn, svg: the leaf at a right angle to the wall and the arc it goes along, an arrow beside a sliding door, a dashed line for a gate that goes up. */
function doorMark(q, M, k) {
  const { a, b, n } = q, w = Math.hypot(b[0] - a[0], b[1] - a[1]), on = (s, d = 0) => [a[0] + (b[0] - a[0]) * s + n[0] * d, a[1] + (b[1] - a[1]) * s + n[1] * d], along = (f) => Array.from({ length: 17 }, (_, i) => M(f(i / 16)));
  const lineTo = (p, r, more) => `<path d="M${p.join(" ")}L${r.join(" ")}" ${more}/>`, g = (s) => `<g data-door="${esc(q.id)}" fill="none" stroke="#111" stroke-width=".18">${s}</g>`;
  if (q.type === "garageDoor") return { at: along((s) => on(s)), svg: g(lineTo(M(a), M(b), 'stroke-width=".3" stroke-dasharray="1.6 1"')) };
  if (q.type === "slidingDoor") {   // the half near b is the one that moves
    const d = (q.t || 0) / 2 + 1.4 / k, p = M(on(0.75, d)), r = M(on(0.25, d)), l = Math.hypot(r[0] - p[0], r[1] - p[1]), u = [(r[0] - p[0]) / l, (r[1] - p[1]) / l], barb = (s) => [r2(r[0] - u[0] * 1.4 - u[1] * s), r2(r[1] - u[1] * 1.4 + u[0] * s)].join(" ");
    return { at: along((s) => on(0.75 - s / 2, d)), svg: g(lineTo(M(a), M(on(0.5)), "") + lineTo(p, r, "") + `<path d="M${barb(0.6)}L${r.join(" ")}L${barb(-0.6)}"/>`) };
  }
  const p = M(a), e = M(b), tip = M(on(0, w)), r = r2(w * k), way = (e[0] - p[0]) * (tip[1] - p[1]) - (e[1] - p[1]) * (tip[0] - p[0]) > 0 ? 1 : 0;
  return { at: [...along((s) => on(0, w * s)), ...along((s) => on(Math.cos(s * Math.PI / 2), w * Math.sin(s * Math.PI / 2)))], svg: g(lineTo(p, tip, 'stroke-width=".4"') + `<path d="M${e.join(" ")}A${r} ${r} 0 0 ${way} ${tip.join(" ")}" stroke-width=".13"/>`) };
}

/** The sheet as an SVG text in millimetres. o: { h (Home Assistant: feet or metres), paper, date, floorName, name, symbols (electric-symbols.js) }. null when the floor has no rooms. */
export function planSheet(data, storey, o = {}) {
  const nameOf = o.nameOf || ((n) => n);   // on the screen a name follows the language by itself, on paper it has to be asked for
  const D = dimensionsOf(data, storey); if (!D.rooms.length) return null;
  const h = o.h, paper = PAPER[o.paper] || (inFeet(h) ? PAPER.letter : PAPER.a4), y = Math.min(...D.rooms.map((r) => r.y));
  // The drawing is turned so that the largest building lies straight on the paper.
  const big = [...D.bodies].sort((a, b) => b.w * b.d - a.w * a.d)[0], ux = big.x, uz = big.z, T = ([x, z]) => [x * ux[0] + z * ux[1], x * uz[0] + z * uz[1]];
  const sides = outsideSides(D.bodies);
  const corners = D.bodies.flatMap((b) => b.corners.map(T)), low = [0, 1].map((n) => Math.min(...corners.map((c) => c[n]))), high = [0, 1].map((n) => Math.max(...corners.map((c) => c[n])));
  const size = [high[0] - low[0], high[1] - low[1]], around = FIRST + 2 * CHAIN + 3, askew = sides.some(([b]) => Math.abs(b.x[0] * ux[0] + b.x[1] * ux[1]) < 0.999), space = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([axis, side]) => (askew || sides.some((s) => s[1] === axis && s[2] === side) ? around : 3)), wide = size[0] >= size[1], page = wide ? [paper[0], paper[1]] : [paper[1], paper[0]];
  const room = [page[0] - 2 * MARGIN - space[0] - space[2], page[1] - 2 * MARGIN - FOOT - space[1] - space[3]];
  const scale = (inFeet(h) ? FEET : SCALES).find((s) => size[0] * 1000 / s <= room[0] && size[1] * 1000 / s <= room[1]) || Math.ceil(Math.max(size[0] * 1000 / room[0], size[1] * 1000 / room[1]) / 100) * 100;
  const k = 1000 / scale, off = [MARGIN + space[0] + (room[0] - size[0] * k) / 2, MARGIN + space[1] + (room[1] - size[1] * k) / 2], M = (p) => { const t = T(p); return [r2(off[0] + (t[0] - low[0]) * k), r2(off[1] + (t[1] - low[1]) * k)]; };
  // The doors do not change the scale. One that opens out over the edge of the sheet moves the drawing as far as there is empty paper, and what is still outside is cut off.
  const swings = swingsOf(data, storey), doors = () => swings.map((q) => doorMark(q, M, k)), over = (list, lo, hi) => [0, 1].map((n) => { const v = list.flatMap((m) => m.at.map((p) => p[n])); return [Math.max(0, lo[n] - Math.min(...v)), Math.max(0, Math.max(...v) - hi[n])]; });
  const ends = [page[0] - MARGIN, page[1] - MARGIN - FOOT]; let marks = doors();
  over(marks, [MARGIN, MARGIN], ends).forEach(([less, more], n) => { const spare = Math.max(0, (room[n] - size[n] * k) / 2); if (!less !== !more) off[n] += less ? Math.min(less, spare) : -Math.min(more, spare); }); marks = doors();
  const half = MARGIN / 2, edge = [page[0] - half, ends[1] + 1], cut = over(marks, [half, half], edge).flat().some((v) => v > 0);
  const crossed = (x, z, w, d, turn = 0) => { const c = Math.cos(turn * Math.PI / 180), q = Math.sin(turn * Math.PI / 180); return marks.some((m) => m.at.some(([a, b]) => Math.abs((a - x) * c + (b - z) * q) < w / 2 + 0.6 && Math.abs((b - z) * c - (a - x) * q) < d / 2 + 0.6)); };
  const path = (l) => l.map(({ line, closed }) => "M" + line.map((p) => M(p).join(" ")).join("L") + (closed ? "Z" : "")).join("");
  const only = (list, closed) => list.map((l) => l.filter((x) => x.closed === closed)).filter((l) => l.length);
  const draw = (list, a) => (list.length ? `<g ${a}>${list.map((l) => `<path d="${path(l)}"/>`).join("")}</g>` : "");   // a path per mesh: two walls that overlap in a corner are both filled
  const low1 = cuts(data, WALL, y + LOW), wall = cuts(data, WALL, y + CUT), glass = cuts(data, WINDOW, y + CUT), open = new Set(swings.filter((q) => q.type === "door").map((q) => q.name)), door = cuts({ object: (data.object || []).filter((q) => !open.has(q.n)) }, DOOR, y + 1), stairs = [0.1, 0.3, 0.5, 0.7, 0.9, 1.1, 1.3].flatMap((s) => cuts(data, STAIRS, y + s));
  const s = [
    draw(D.rooms.map((r) => (r.loops || [r.ring]).map((line) => ({ line, closed: true }))), 'fill="none" stroke="#888" stroke-width=".15" stroke-dasharray="1.2 .8"'),   // seen where there is no wall: a balcony, or between two open rooms
    draw(stairs, 'fill="none" stroke="#777" stroke-width=".15"'), draw(only(low1, true), 'fill="#fff" stroke="#111" stroke-width=".18"'),
    draw(only(wall, true), 'fill="#111" fill-rule="evenodd" stroke="#111" stroke-width=".1"'), draw(only(wall, false), 'fill="none" stroke="#111" stroke-width=".25"'),
    draw(glass, 'fill="none" stroke="#111" stroke-width=".18"'), draw(door, 'fill="#fff" stroke="#111" stroke-width=".18"'),
    cut ? `<svg aria-hidden="true" x="${half}" y="${half}" width="${r2(edge[0] - half)}" height="${r2(edge[1] - half)}" viewBox="${half} ${half} ${r2(edge[0] - half)} ${r2(edge[1] - half)}">${marks.map((m) => m.svg).join("")}</svg>` : marks.map((m) => m.svg).join(""),
  ];
  const text = (x, z, t, z0 = 2.6, more = "") => `<text x="${r2(x)}" y="${r2(z)}" font-size="${r2(z0)}" ${more}>${esc(t)}</text>`;
  if (o.symbols) s.push(o.symbols.marks(M));   // the names of the rooms are written over them
  // The rooms: name, area and the measures between the walls, as large as there is room for, upright where the room is narrow.
  const names = [];   // where they stand on the paper: [x, z, half the width, half the height]
  for (const r of D.rooms) {
    const c = inmost((r.floor || r.ring).map(M)), rows = o.guide ? [nameOf(r.name)] : [nameOf(r.name), areaText(h, r.area), `${lengthText(h, r.w)} × ${lengthText(h, r.d)}`], fits = (w, d, n) => { const z = Math.min(3.2, d / (n * 1.35), ...rows.slice(0, n).map((t) => w / width(t, 1))); return z >= 1.7 ? z : 0; };
    let n = 0, z = 0, turn = false;
    for (n = rows.length; n > 0 && !z; n--) { z = fits(c.w, c.d, n); if (!z && (z = fits(c.d, c.w, n))) turn = true; if (z) break; }
    if (!z) { n = 1; z = 1.7; }   // a cupboard: the name may go over its walls, but it is there
    const hit = crossed(c.x, c.z, Math.max(...rows.slice(0, n).map((t) => width(t, z))), n * z * 1.35, turn ? -90 : 0);
    const half = [Math.max(...rows.slice(0, n).map((t) => width(t, z))) / 2, n * z * 0.675]; names.push([c.x, c.z, ...(turn ? half.reverse() : half)]);
    s.push(`<g text-anchor="middle"${hit ? " " + HALO : ""}${turn ? ` transform="rotate(-90 ${r2(c.x)} ${r2(c.z)})"` : ""}>` + rows.slice(0, n).map((t, i) => text(c.x, c.z + (i - (n - 1) / 2) * z * 1.35 + z * 0.35, t, z, i ? 'fill="#444"' : 'font-weight="600"')).join("") + "</g>");
  }
  if (o.guide) return o.guide({ page, M, text, names, drawing: s.join(""), foot: page[1] - MARGIN - FOOT });
  // The measures outside: over the whole building, and the rooms along that side nearest to the wall.
  const line = (a, b, n, t) => {   // a, b on the paper, n the way outwards
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 0.5) return ""; const u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], q = (p) => `<path d="M${r2(p[0] - (u[0] + n[0]) * 0.9)} ${r2(p[1] - (u[1] + n[1]) * 0.9)}L${r2(p[0] + (u[0] + n[0]) * 0.9)} ${r2(p[1] + (u[1] + n[1]) * 0.9)}" stroke-width=".3"/>`;
    let w = Math.atan2(u[1], u[0]) * 180 / Math.PI; if (w > 89.99) w -= 180; else if (w <= -90.01) w += 180;   // upright measures are read from the right
    const z = Math.min(2.6, (d - 1) / width(t, 1)), up = [Math.sin(w * Math.PI / 180), -Math.cos(w * Math.PI / 180)], m = [(a[0] + b[0]) / 2 + up[0] * 0.9, (a[1] + b[1]) / 2 + up[1] * 0.9];
    return `<g stroke="#111" stroke-width=".15" fill="none"><path d="M${a.map(r2).join(" ")}L${b.map(r2).join(" ")}"/>${q(a)}${q(b)}</g>` + (z >= 1.5 ? text(m[0], m[1], t, z, `${crossed(m[0] + up[0] * z * 0.35, m[1] + up[1] * z * 0.35, width(t, z), z, w) ? HALO + " " : ""}text-anchor="middle" transform="rotate(${r2(w)} ${r2(m[0])} ${r2(m[1])})"`) : "");
  };
  for (const [b, axis, side] of sides) {
    const at = axis ? b.box[side ? 3 : 1] : b.box[side ? 2 : 0], P = (along, mm) => { const v = at + (side ? 1 : -1) * mm / k, u = axis ? [along, v] : [v, along]; return M([b.x[0] * u[0] + b.z[0] * u[1], b.x[1] * u[0] + b.z[1] * u[1]]); };
    const n0 = P(0, 0), n1 = P(0, 1), n = [n1[0] - n0[0], n1[1] - n0[1]], from = b.box[axis ? 0 : 1], to = b.box[axis ? 2 : 3];
    const near = D.rooms.filter((r) => r.body === b.id && Math.abs((axis ? r.box[side ? 3 : 1] : r.box[side ? 2 : 0]) - at) < 0.6).map((r) => (axis ? [r.box[0], r.box[2]] : [r.box[1], r.box[3]])).sort((p, q) => p[0] - q[0]);
    const chain = near.length > 1 && near.every((q, i) => !i || q[0] > near[i - 1][1] - 0.02);
    if (chain) for (const [p, q] of near) s.push(line(P(p, FIRST), P(q, FIRST), n, lengthText(h, q - p)));
    const mm = FIRST + (chain ? CHAIN : 0), ends = [from, to].map((v) => `M${P(v, 1.5).join(" ")}L${P(v, mm + 1.5).join(" ")}`).join("");
    s.push(`<path d="${ends}" stroke="#999" stroke-width=".12"/>`, line(P(from, mm), P(to, mm), n, lengthText(h, to - from)));
  }
  // The foot: what it is, the scale, a ruler that is right whatever size it is printed in, and north.
  const Y = page[1] - MARGIN - FOOT + 6, total = D.rooms.reduce((a, r) => a + r.area, 0), feet = inFeet(h), unit = feet ? 0.3048 : 1, steps = [1, 2, 5, 10, 20, 50].find((v) => v * unit * k >= 25) || 50, ruler = steps * unit * k, X = page[0] - MARGIN - 16 - ruler;
  const heading = [nameOf(o.name || data.nameLabel || ""), o.floorName].filter(Boolean).join(" · "), g = data.surroundings?.geo?.north, north = T(Array.isArray(g) && g.every(Number.isFinite) ? g : [0, -1]), turn = Math.atan2(north[0], -north[1]) * 180 / Math.PI;
  s.push(`<path d="M${MARGIN} ${r2(Y - 5)}H${r2(page[0] - MARGIN)}" stroke="#111" stroke-width=".25"/>`, text(MARGIN, Y + 1, heading, Math.min(4.6, (X - MARGIN - 8) / width(heading, 1)), 'font-weight="600"'),
    text(MARGIN, Y + 6.5, [say("Scale 1:{n} on {paper}", { n: scale, paper: { a3: "A3", letter: "Letter" }[o.paper] || (feet && !o.paper ? "Letter" : "A4") }), say("{a} between the walls", { a: areaText(h, total) }), o.date].filter(Boolean).join(" · "), 2.8),
    text(MARGIN, Y + 11, say("Worked out from the model of the home. Measure on site before you order or build."), 2.3, 'fill="#555"'),
    `<g stroke="#111" stroke-width=".2"><rect x="${r2(X)}" y="${r2(Y + 2)}" width="${r2(ruler / 2)}" height="1.6" fill="#111"/><rect x="${r2(X + ruler / 2)}" y="${r2(Y + 2)}" width="${r2(ruler / 2)}" height="1.6" fill="#fff"/></g>`,
    text(X, Y + 0.6, "0", 2.3, 'text-anchor="middle"'), text(X + ruler, Y + 0.6, `${steps} ${feet ? "ft" : "m"}`, 2.3, 'text-anchor="middle"'),
    `<g transform="translate(${r2(page[0] - MARGIN - 5)} ${r2(Y + 4)}) rotate(${r2(turn)})"><path d="M0 -5L2.2 4L0 2.6L-2.2 4Z" fill="#111"/>${text(0, -5.8, say("N"), 2.6, 'text-anchor="middle" font-weight="600"')}</g>`);
  if (o.symbols) s.push(o.symbols.legend(page, Y + 15.4));
  return { svg: sheetSvg(page, heading, s.join("")), page, scale, area: total, rooms: D.rooms.length };
}

export function sheetSvg(page, heading, content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${page[0]}mm" height="${page[1]}mm" viewBox="0 0 ${page[0]} ${page[1]}" font-family="Geist,Roboto,Helvetica,Arial,sans-serif" fill="#111"><title>${esc(heading)}</title><rect width="${page[0]}" height="${page[1]}" fill="#fff"/>${content}</svg>`;
}

/** The place in an outline where a name has most room: the largest upright box around a point inside. */
function inmost(P) {
  const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); let best = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: 0, d: 0, v: -1 };
  const crossings = (v, a) => { const o = 1 - a, l = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if ((p[a] <= v) !== (q[a] <= v)) l.push(p[o] + (q[o] - p[o]) * (v - p[a]) / (q[a] - p[a])); }); return l.sort((s, t) => s - t); };
  const span = (l, v) => { for (let i = 0; i + 1 < l.length; i += 2) if (v > l[i] && v < l[i + 1]) return [l[i], l[i + 1]]; return null; };
  for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
    const x = x0 + (x1 - x0) * i / 12, z = z0 + (z1 - z0) * j / 12, a = span(crossings(z, 1), x), b = span(crossings(x, 0), z); if (!a || !b) continue;
    const w = 2 * Math.min(x - a[0], a[1] - x) - 1.5, d = 2 * Math.min(z - b[0], b[1] - z) - 1.5, v = Math.min(w, d * 3) + 0.01 * Math.min(w * 3, d);
    if (v > best.v) best = { x, z, w, d, v };
  }
  return best;
}
