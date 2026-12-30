/* Is the picture that is drawn on right both ways? The measure that sets the scale cannot also prove it. A second one, the other way, tells how much the two differ, and whether the picture is stretched or slanted.
   Only counts, and only tells: the picture and the drawing are never changed here.

   The measures are kept on the picture: u.measures = [{ a: [x, y], b: [x, y], m: 4.05, near: 3 }], the one that set the scale first. a and b: pixels from the middle of the picture, as in underlay.js.
   m: metres. near: how many pixels of the picture a tap can be off. A picture without the field is an old one, and is saved as it was. */
import { limitOf } from "./measure-check.js";

const { abs, atan2, hypot, max, min, PI, sqrt } = Math, NEAR = 3, SURE = 0.02, ALONG = 15, ACROSS = 70, SQUARE = 1, r1 = (v) => Math.round(v * 10) / 10 + 0, r3 = (v) => Math.round(v * 1000) / 1000 + 0;
export const MOST = 8;
const point = (p) => Array.isArray(p) && p.length === 2 && p.every((v) => Number.isFinite(v) && abs(v) <= 4096), px = (x) => hypot(x.b[0] - x.a[0], x.b[1] - x.a[1]);

/** The measures on a picture that can be read. */
export function readScale(u) {
  return (Array.isArray(u?.measures) ? u.measures : []).filter((x) => x && point(x.a) && point(x.b) && typeof x.m === "number" && x.m >= 0.1 && x.m <= 400 && px(x) >= 5).slice(0, MOST).map((x) => ({ a: [...x.a], b: [...x.b], m: x.m, near: x.near >= 0 && x.near <= 100 ? x.near : NEAR }));
}
const one = (a, b, m, near = NEAR) => ({ a: a.map(r1), b: b.map(r1), m: r3(m), near: r1(min(100, max(0, near))) });
/** The list when the scale is set: it begins again. */
export const firstScale = (a, b, m, near) => [one(a, b, m, near)];
/** The list when the scale is set by the width of the whole picture. */
export const widthScale = (u, m) => firstScale([-u.b / 2, 0], [u.b / 2, 0], m, 0);
/** The list with one more measure to check with. The first one stays, and the oldest of the others goes when there are too many. */
export const moreScale = (u, a, b, m, near) => { const l = readScale(u); return [...l.slice(0, 1), ...l.slice(1).slice(-(MOST - 2)), one(a, b, m, near)]; };
/** The list for the same picture in another size, f times as many pixels. */
export const resized = (u, f) => readScale(u).map((x) => ({ ...x, a: x.a.map((v) => r1(v * f)), b: x.b.map((v) => r1(v * f)) }));

/** How much a measure can be off by itself, as a share: what is read off the tape or the drawing, and a tap at each end. */
const doubt = (x) => hypot(limitOf(x.m) / x.m, sqrt(2) * x.near / px(x));
const scale = (x) => x.m / px(x), along = (x) => [x.b[0] - x.a[0], x.b[1] - x.a[1]];
/** The angle between two lines, 0–90°. */
const between = (v, w) => { const a = abs(atan2(v[0] * w[1] - v[1] * w[0], v[0] * w[0] + v[1] * w[1])) * 180 / PI; return min(a, 180 - a); };
/** How far from square two lines are that should be, in degrees, when a stretch along the sides of the picture is taken away. That one is not a slant. */
function slant(x, y) {
  const v = along(x), w = along(y), D = (v[0] * w[1]) ** 2 - (w[0] * v[1]) ** 2, k = D / (px(x) * px(y)) ** 2; let s = [1, 1];
  if (abs(k) > 0.3) { const X = (x.m ** 2 * w[1] ** 2 - y.m ** 2 * v[1] ** 2) / D, Y = (y.m ** 2 * v[0] ** 2 - x.m ** 2 * w[0] ** 2) / D; if (X > 0 && Y > 0) s = [sqrt(X), sqrt(Y)]; }
  return 90 - between([v[0] * s[0], v[1] * s[1]], [w[0] * s[0], w[1] * s[1]]);
}
/** What the measures say about the picture u. on: the length that the difference is told for, 4 m when it is left out.
    state: "none" nothing to go by · "one" one measure, and it is the scale · "scale" one measure, and the scale is another one · "other" every measure goes the same way or slants: take one the other way
      · "right" the same scale both ways · "unsure" no difference that can be seen, but the measures are too short in the picture to tell · "stretched" one way has another scale · "slanted" the picture was taken at an angle or is pushed over
    percent, cm: how much longer (+) or shorter (−) what is drawn along the second measure becomes, when what is drawn along the first is right. cm: whole centimetres on `on` metres.
    way: "flat" | "upright", how the second measure lies on the screen. lean: degrees from square, 0 when it cannot be told from a tap. off: the most the percent can be off. pair: the two measures, by their number. */
export function checkPicture(u, on = 4) {
  const L = readScale(u); if (!L.length) return { state: "none" };
  const told = (e, x, more) => ({ percent: r1(e * 100), cm: Math.round(e * on * 100) + 0, on, way: wayOf(u, x), lean: 0, ...more });
  if (L.length === 1) { const e = u.mpp / scale(L[0]) - 1, off = doubt(L[0]); return { state: abs(e) > off ? "scale" : "one", ...told(e, L[0], { off: r1(off * 100), pair: [0] }) }; }
  const pairs = L.flatMap((x, i) => L.slice(i + 1).map((y, k) => ({ i, j: i + 1 + k, x, y, angle: between(along(x), along(y)), off: hypot(doubt(x), doubt(y)), e: scale(x) / scale(y) - 1 })));
  const uneven = pairs.filter((p) => p.angle <= ALONG && abs(p.e) > p.off).sort((a, b) => abs(b.e) / b.off - abs(a.e) / a.off)[0];   // the same way and another scale: it is farther from the camera there
  if (uneven) return { state: "slanted", uneven: true, ...told(uneven.e, uneven.y, { off: r1(uneven.off * 100), pair: [uneven.i, uneven.j] }) };
  const across = pairs.filter((p) => p.angle >= ACROSS).sort((a, b) => (a.i ? 1 : 0) - (b.i ? 1 : 0) || a.off - b.off)[0]; if (!across) return { state: "other", pair: [0, L.length - 1] };
  const { x, y, e, off } = across, lean = abs(slant(x, y)), least = max(SQUARE, 2 * hypot(sqrt(2) * x.near / px(x), sqrt(2) * y.near / px(y)) * 180 / PI), more = { off: r1(off * 100), pair: [across.i, across.j] };
  if (lean > least) return { state: "slanted", uneven: false, ...told(e, y, { ...more, lean: r1(lean) }) };
  return { state: abs(e) > off ? "stretched" : off > SURE ? "unsure" : "right", ...told(e, y, more) };
}
/** How a measure lies on the screen, with the picture turned as it is. */
export function wayOf(u, x) { const [a, b] = along(x), g = (u.rotation || 0) * PI / 180, X = a * Math.cos(g) - b * Math.sin(g), Y = a * Math.sin(g) + b * Math.cos(g); return abs(X) >= abs(Y) ? "flat" : "upright"; }
