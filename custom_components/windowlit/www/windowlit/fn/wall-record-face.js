/* One side of a wall as a picture, with what is hidden in it, and the same in words: for the home binder (wall-record-view.js) and for the paper (wall-record-sheet.js).
   Every picture says itself that a line in it is not a promise about the rest of the wall, so the words are there also when somebody saves only the picture. */
import { inFeet, lengthText } from "./dimensions.js";
import { esc, r2, width } from "./plan-sheet.js";
import { HOWS, KINDS, LAYERS, heightAt, misfit, pointsOf, sumOf } from "./wall-record.js";
import { number } from "../overview.js";
import { say } from "./lang.js";

export const WARNING = "A line here does not mean that the rest of the wall is free to drill in. There can be more that nobody has written down.";
export const CARE = "Look for wires and pipes with a detector, and switch off the power, before you drill.";

// ---- lengths
/** A length on the wall: 38 cm, 1.42 m, or feet and inches. */
export const long = (h, m) => (inFeet(h) ? lengthText(h, m) : abs(m) < 0.995 ? `${Math.round(m * 100)} cm` : `${number(m, 2)} m`);
const abs = Math.abs, part = (n, d) => { while (n % 2 === 0 && d > 1) { n /= 2; d /= 2; } return [n, d]; };
/** Millimetres as inches in sixteenths: 5 1/2. */
export function inch(mm) { const n = Math.round(mm / 25.4 * 16), w = Math.floor(n / 16), [a, b] = part(n % 16, 16); return n % 16 ? `${w ? w + " " : ""}${a}/${b}` : String(w); }
/** How thick something is: 13 mm, or 1/2″. */
export const thick = (h, mm) => (inFeet(h) ? `${inch(mm)}″` : `${number(mm, 1)} mm`);

// ---- words
const PLACE = { left: "{a} from the left corner, {b} above the floor", right: "{a} from the right corner, {b} above the floor", leftEnd: "{a} from the left end of the wall, {b} above the floor", rightEnd: "{a} from the right end of the wall, {b} above the floor" };
const WHY = { beyond: "This is past the end of the wall as it is drawn now.", above: "This is higher than the wall as it is drawn now.", opening: "This goes through a door or a window as the wall is drawn now." };
export const kindOf = (m) => say(KINDS[m.kind] || KINDS.other), howOf = (m) => say(HOWS[m.how] || HOWS.guess), layerOf = (l) => say(LAYERS[l.kind] || LAYERS.other);
/** Where a mark is, seen by somebody who stands in front of the wall. */
export function whereOf(h, f, m) {
  const place = PLACE[(m.from === f.left ? "left" : "right") + (f.corner[m.from] ? "" : "End")];
  return m.p.map(([x, y]) => say(place, { a: long(h, x), b: long(h, y) })).reduce((a, b) => say("{a}, and on to {b}", { a, b }));
}
/** A mark in one line: Wire, to the lamp · Measured · 38 cm from the left corner, 1.10 m above the floor, and on to … */
export const markText = (h, f, m) => [m.text ? `${kindOf(m)}, ${m.text}` : kindOf(m), howOf(m), whereOf(h, f, m)].join(" · ");
export const whyText = (f, m) => { const x = misfit(f, m); return x ? say(WHY[x.why]) : ""; };
/** The layers in words, from the outside: Panel 22 mm. */
export const layerText = (h, l) => [l.text ? `${layerOf(l)}, ${l.text}` : layerOf(l), l.mm && thick(h, l.mm)].filter(Boolean).join(" · ");
/** The layers together against the drawing: what to say, or "". */
export function sumText(h, layers, t) {
  if (!layers?.length) return ""; const s = sumOf(layers, t), a = thick(h, s.mm), b = thick(h, s.drawn); if (!s.mm) return say("The wall is drawn {b} thick.", { b });
  const said = abs(s.off) < 1 ? say("Together {a}, as the wall is drawn.", { a }) : say(s.off > 0 ? "Together {a}. The wall is drawn {b} thick, which is {c} more." : "Together {a}. The wall is drawn {b} thick, which is {c} less.", { a, b, c: thick(h, abs(s.off)) });
  return s.unknown ? `${said} ${say(s.unknown === 1 ? "One layer has no thickness." : "{n} layers have no thickness.", { n: s.unknown })}` : said;
}
/** The rooms on one side, or outdoors. */
export const sideName = (f) => (f.rooms.length ? [...new Set(f.rooms.map((r) => say(r.nameLabel || "a room without a name")))].slice(0, 3).join(", ") : say("outdoors"));

// ---- the picture
export const SCREEN = { ink: "var(--sg-text)", soft: "var(--sg-text-2)", ground: "var(--sg-kontroll)", wall: "none", wire: "var(--sg-text)", light: "var(--sg-yta)" }, PAPER_INK = { ink: "#111", soft: "#555", ground: "#fff", wall: "#fff", wire: "#111", light: "#fff" };
const DASH = { measured: "", photo: "4 2", guess: "1 2" };
/** What is drawn, in units of the picture. X, Y: from metres on the wall. z: the size of the text. Each kind has a form of its own, and each way of knowing a line of its own, so nothing hangs on a colour. */
export function drawFace(h, f, marks, { X, Y, z, C, chosen = null }) {
  const top = (x) => heightAt(f, x), P = (l) => l.map(([x, y]) => `${r2(X(x))} ${r2(Y(y))}`).join("L"), s = [], w = z / 11, k = X(1) - X(0), text = (x, y, t, more = "") => `<text x="${r2(x)}" y="${r2(y)}" font-size="${r2(z)}" fill="${C.ink}" ${more}>${esc(t)}</text>`;
  s.push(`<path d="M${P([[0, 0], [f.length, 0], [f.length, top(f.length)], [0, top(0)]])}Z" fill="${C.wall}" stroke="${C.ink}" stroke-width="${r2(w * 2)}"/>`);
  for (const q of f.holes) { const a = Math.max(0, q.x0), b = Math.min(f.length, q.x1); if (b > a) s.push(`<path d="M${P([[a, q.y0], [b, q.y0], [b, q.y1], [a, q.y1]])}Z" fill="${C.ground}" stroke="${C.soft}" stroke-width="${r2(w)}"/><path d="M${P([[a, q.y0], [b, q.y1]])}M${P([[a, q.y1], [b, q.y0]])}" stroke="${C.soft}" stroke-width="${r2(w / 2)}" fill="none"/>`); }
  marks.forEach((m, i) => {
    const l = pointsOf(f, m), d = `M${P(l)}`, on = chosen === m.id ? 1.8 : 1, dash = (DASH[m.how] ?? DASH.guess).split(" ").filter(Boolean).map((v) => r2(v * z / 3)).join(" "), a = `fill="none" stroke="${C.wire}" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ""}`;
    const one = l.length === 1, q = z * 0.55 * on, [x, y] = [X(l[0][0]), Y(l[0][1])], body = one ? `<path d="M${r2(x - q)} ${r2(y - q)}h${r2(2 * q)}v${r2(2 * q)}h${r2(-2 * q)}z" ${a} stroke-width="${r2(w * 2 * on)}"/>${m.kind === "box" ? `<path d="M${r2(x - q)} ${r2(y - q)}l${r2(2 * q)} ${r2(2 * q)}m0 ${r2(-2 * q)}l${r2(-2 * q)} ${r2(2 * q)}" fill="none" stroke="${C.wire}" stroke-width="${r2(w)}"/>` : ""}`
      : m.kind === "pipe" ? `<path d="${d}" ${a} stroke-width="${r2(w * 7 * on)}"/><path d="${d}" fill="none" stroke="${C.light}" stroke-width="${r2(w * 3.5 * on)}" stroke-linejoin="round"/>`
        : m.kind === "batten" ? `<path d="${d}" fill="none" stroke="${C.soft}" stroke-opacity=".35" stroke-width="${r2(Math.max(w * 8, 0.095 * k))}"/><path d="${d}" ${a} stroke-width="${r2(w * 1.5 * on)}"/>` : `<path d="${d}" ${a} stroke-width="${r2(w * 2.6 * on)}"/>`;
    const nr = `${i + 1}${m.how === "guess" ? "?" : ""}${misfit(f, m) ? "!" : ""}`, lx = x + z * 0.8, ly = y - z * 0.7;
    s.push(`<g data-mark="${esc(m.id)}">${body}${text(lx, ly, nr, `font-weight="600" paint-order="stroke" stroke="${C.light}" stroke-width="${r2(z / 4)}" stroke-linejoin="round"`)}</g>`);
  });
  return s.join("");
}
/** A text in lines that are not wider than wide. */
export function rowsOf(t, wide, z) { const out = [""]; for (const q of String(t).split(/\s+/)) { const next = out.at(-1) ? `${out.at(-1)} ${q}` : q; if (width(next, z) > wide && out.at(-1)) out.push(q); else out[out.length - 1] = next; } return out; }
/** The picture on the screen. One unit is a centimetre. data-wr-at says where the wall is in it: the left edge, the floor, and how large the whole is, so that a tap can be read as a place. */
export function faceSvg(h, f, marks, { chosen, name, tap = false } = {}) {
  const L = f.length * 100, H = Math.max(...f.heights) * 100, z = Math.max(L, 260) / 26, pad = z * 1.6, W = Math.max(L, 260) + 2 * pad, x0 = (W - L) / 2, floor = H + pad, warn = rowsOf(`⚠ ${say(WARNING)}`, W - 2 * z, z * 0.95), tall = floor + z * 2 + warn.length * z * 1.3 + z * 0.6;
  const picture = drawFace(h, f, marks, { X: (x) => x0 + x * 100, Y: (y) => floor - y * 100, z, C: SCREEN, chosen }), label = `${say(marks.length === 1 ? "The wall seen from {a}, {b} long, with one thing in it. The list below says the same." : "The wall seen from {a}, {b} long, with {n} things in it. The list below says the same.", { a: name || sideName(f), b: long(h, f.length), n: marks.length })} ${say(WARNING)}`;   // a screen reader says only this about the picture
  return `<svg class="wrface" role="img" aria-label="${esc(label)}"${tap ? " data-wr-tap" : ""} viewBox="0 0 ${r2(W)} ${r2(tall)}" data-wr-face="${f.side}" data-wr-at="${[x0, floor, W, tall].map(r2).join(" ")}" font-family="inherit">${picture}<text x="${r2(W / 2)}" y="${r2(floor + z * 1.4)}" font-size="${r2(z)}" text-anchor="middle" fill="var(--sg-text)">${esc(long(h, f.length))}</text>${warn.map((t, i) => `<text x="${r2(z)}" y="${r2(floor + z * 3 + i * z * 1.3)}" font-size="${r2(z * 0.95)}" font-weight="600" fill="var(--sg-text)">${esc(t)}</text>`).join("")}</svg>`;
}
/** Where on the wall a tap in the picture is: [metres from the left edge, metres up], whole centimetres on the wall, or null beside it. box: the picture on the screen. */
export function tapped(f, at, box, x, y) {
  const [x0, floor, W, H] = at.split(" ").map(Number); if (!(box.width > 0 && box.height > 0)) return null; const s = Math.max(W / box.width, H / box.height), px = (x - box.left - (box.width - W / s) / 2) * s, py = (y - box.top - (box.height - H / s) / 2) * s;
  const a = Math.round(px - x0) / 100, b = Math.round(floor - py) / 100; return a < -0.1 || a > f.length + 0.1 || b < -0.1 || b > heightAt(f, a) + 0.1 ? null : [r2(Math.min(f.length, Math.max(0, a))), r2(Math.min(heightAt(f, a), Math.max(0, b)))];
}
