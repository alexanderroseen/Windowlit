/* Catalogue drawings: sofas, armchairs and what lies in front of them. */
import { N, curve, model, ref } from "./home-templates-base.js";

const { PI, sin, cos, abs, min, max, round } = Math;

/* The point on a line where one coordinate has the value v. */
const at = (line, axis, v) => {
  for (let k = 1; k < line.length; k++) { const a = line[k - 1], b = line[k], w = b[axis] - a[axis]; if (abs(w) > 1e-6 && (v - a[axis]) * (v - b[axis]) <= 0) return a.map((q, j) => q + (b[j] - q) * (v - a[axis]) / w); }
  return line.reduce((m, q) => abs(q[axis] - v) < abs(m[axis] - v) ? q : m);
};
/* Places a point (sideways, forward, up) drawn in a W x D x H box in a model with another size; mid = how far forward the middle is. */
const place = (b, d, h, W, D, H, mid = 0) => (u, w, y) => [b / 2 + u * b / W, d / 2 - (w - mid) * d / D, y * h / H];
/* Four splayed round legs with stretchers at two heights; S places a point (sideways, forward, up) in the model. */
const splayedLegs = (f, S, u, front, rear, h) => {
  const legs = [-1, 1].map((s) => [[rear, -.1], [front, .1]].map(([w, e]) => [[s * u, w, h], [s * (u + .09), w + e, 0]])), on = ([a, b], y) => S(...a.map((v, k) => b[k] + (v - b[k]) * y / h));
  for (const l of legs.flat()) f.pipe("b", l.map((q) => S(...q)), [.022, .016], 8);
  for (const y of [h - .03, h - .11]) for (const [p, q] of [[legs[0][0], legs[1][0]], [legs[0][1], legs[1][1]], [legs[0][0], legs[0][1]], [legs[1][0], legs[1][1]]]) f.pipe("b", [on(p, y), on(q, y)], .011, 5);
};
/* The same drawing with left and right swapped, seen from the front. */
const mirrored = (f, b) => ({ ...f, box: (c, p, q, ...r) => f.box(c, b - q, b - p, ...r), soft: (c, p, q, ...r) => f.soft(c, b - q, b - p, ...r),
  loft: (c, o) => f.loft(c, o.map((l) => l.map(([u, ...r]) => [b - u, ...r]))), sheet: (c, q, s) => f.sheet(c, q.map((l) => l.map(([u, ...r]) => [b - u, ...r])), s) });
/* end: "" straight, "corner" or "chaise" on the right side; left moves it to the left side. */
const familySofa = (end, left) => model((F, b, d, h) => {
  const f = left ? mirrored(F, b) : F, arm = min(.2, b * .1), back = .14, w0 = end ? d - min(1, d * .62) : 0, e = end ? b - min(.96, b * .4) : b - arm;
  const seat = min(.44, h * .53), base = seat - .15, side = min(.62, h * .75), front = end === "chaise" ? b - arm : b, rear = d - back, corner = end === "corner";
  for (const [u, w] of [[.05, w0 + .05], [.05, d - .1], [b - .1, d - .1], ...(end ? [[e + .04, .05], [front - .1, .05]] : [[b - .1, .05]])]) f.box("leg", u, u + .05, w, w + .05, 0, .06);
  f.box("a", arm - .04, end ? e + .02 : e + .04, w0 + .02, d - .05, .06, base); if (end) f.box("a", e, corner ? b - .05 : front, corner ? .05 : .01, d - .05, .06, base);
  f.soft("a", 0, arm, w0, d, .05, side, .05); f.soft("a", 0, b, rear, d, .05, h - .07, .05);
  if (corner) { f.soft("a", b - back, b, 0, d, .05, h - .07, .05); f.soft("a", e, b, 0, arm, .05, side, .05); } else f.soft("a", b - arm, b, w0, d, .05, side, .05);
  const pad = (p, q, r, s) => f.soft("b", p + .004, q - .004, r + .004, s - .004, base - .01, seat, .04), n = max(1, round((e - arm) / .75)), s = (e - arm) / n;
  const lean = (p, q) => f.soft("b", p + .008, q - .008, rear - .17, rear + .01, seat - .02, h, .06);
  N(n, (k) => { pad(arm + k * s, arm + (k + 1) * s, w0, rear); lean(arm + k * s, arm + (k + 1) * s); });
  if (end === "chaise") { pad(e, b - arm, 0, rear); lean(e, b - arm); }
  if (corner) {
    const m = max(1, round((w0 - arm) / .75)), t = (w0 - arm) / m, r = max(1, round((rear - arm) / .75)), v = (rear - arm) / r;
    N(m, (k) => pad(e, b - back, arm + k * t, arm + (k + 1) * t)); pad(e, b - back, w0, rear); lean(e, b - back - .17);
    N(r, (k) => f.soft("b", b - back - .17, b - back + .01, arm + k * v + .008, arm + (k + 1) * v - .008, seat - .02, h, .06));
  }
});

export const drawings = () => ({
  /* U-shaped sofa seen from its open side: armrest and chaise on the left, an open end on the right. */
  chaiseSofa: model((f, b, d, h) => {
    const arm = min(.25, b * .09), D = min(.95, d * .45), long = min(1.6, d * .75), wide = min(.85, b * .26), corner = b - min(.95, b * .3), seat = min(.42, h * .52), base = seat - .17, top = h - .2, r = .2;
    const end = d - D, chaise = d - long, stop = min(.6, d * .28), n = max(1, round((corner - arm - wide) / .7)), s = (corner - arm - wide) / n, edge = [arm, arm + wide, ...N(n, (k) => arm + wide + (k + 1) * s)];
    for (const [u, w] of [[.06, d - .08], [.06, end + .12], [arm + .06, chaise + .12], [arm + wide - .1, chaise + .12], [corner - .1, end + .12], [corner + .06, .12], [b - .1, .12], [b - .1, d - .08]]) f.box("leg", u, u + .05, w - .05, w, 0, .06);
    f.box("a", 0, b, end, d, .06, base); f.box("a", arm, arm + wide, chaise, end, .06, base); f.box("a", corner, b, 0, end, .06, base);
    f.box("a", 0, b, d - .1, d, base, top); f.box("a", b - .1, b, stop, d - .1, base, top); f.soft("a", 0, arm, end - .06, d - .02, base - .02, min(.6, h * .74), .07);
    const pad = (u1, u2, w1, w2) => f.soft("b", u1 + .005, u2 - .005, w1 + .005, w2 - .005, base - .01, seat, .035);
    pad(arm, arm + wide, chaise, d - .12); N(n, (k) => pad(edge[k + 1], edge[k + 2], end, d - .12)); pad(corner, b - .12, end, d - .12); pad(corner, b - .02, 0, end);
    [...edge, b - .1 - r].slice(1).forEach((u, k) => f.soft("b", edge[k] + .008, u - .008, d - .1 - r, d - .1, seat - .02, h, .06));
    const m = max(1, round((d - .1 - stop) / .75)), t = (d - .1 - stop) / m; N(m, (k) => f.soft("b", b - .1 - r, b - .1, stop + k * t + .008, stop + (k + 1) * t - .008, seat - .02, h, .06));
  }),
  /* Wing chair with a rope-wound frame in one piece, stretched ropes, a seat cushion and splayed legs. */
  ropeWingChair: model((f, b, d, h) => {
    const S = place(b, d, h, .82, .83, 1.09, .36), span = (l) => l.map((q) => S(...q)), rear = (y) => .22 - .25 * (y - .42) / .6, half = (y) => .12 + .06 * (y - .4) / .6;
    const low = curve([[0, .74, .36], [.18, .73, .36], [.28, .69, .385], [.35, .62, .45], [.385, .54, .55], [.39, .44, .62], [.36, .36, .625], [.31, .31, .58], [.275, .285, .53]]);
    const high = curve([[.275, .285, .53], [.285, .25, .62], [.315, .19, .76], [.345, .12, .9], [.355, .07, 1], [.33, .03, 1.05], [.27, 0, 1.065], [.15, -.025, 1.045], [0, -.035, 1.035]]);
    const line = [...low, ...high.slice(1)], side = high.filter(([u, , y]) => u > .2 && y <= 1.051), arm = low.filter(([u, w]) => w >= .31 || u < .32);
    f.pipe("a", span([...line, ...line.slice(1, -1).reverse().map(([u, w, y]) => [-u, w, y])]), .02, 5, true);
    const across = ([u, w, y], r, w2, y2) => span([[u, w, y], [r, w2, y2], [-r, w2, y2], [-u, w, y]]);
    f.bands("a", N(44, (k) => .4 + .0145 * k).map((y) => across(y > .53 ? at(side, 2, y) : [.275, .285 + .15 * (.53 - y), .53 - .5 * (.53 - y)], half(y), rear(y), y)), [0, 0, .007]);
    f.bands("a", N(33, (k) => .25 + .0145 * k).map((w) => { const q = at(arm, 1, max(w, .29)); return across(q, min(.23, q[0] * .62), w, .345 + .015 * (.7 - w)); }), [0, .007, 0]);
    f.bands("a", [-1, 1].flatMap((s) => [...[[1, 0], [1.45, .045]].map(([k, e]) => span([.38, .6, .8, 1.035].map((y) => [s * k * half(y), rear(y) + e - .004, y]))), span([[s * .215, .24, .348], [s * .215, .62, .342]])]), [.024, 0, 0]);
    const pad = (i, y) => [[-.16, .25], [.16, .25], [.21, .3], [.21, .63], [.15, .68], [-.15, .68], [-.21, .63], [-.21, .3]].map(([u, w]) => S(u - Math.sign(u) * i, w + (w < .46 ? i : -i), y));
    f.loft("cushion", [pad(0, .355), pad(0, .375), pad(.025, .4)]); splayedLegs(f, S, .19, .6, .24, .335);
  }),
  /* Footstool to the rope wing chair: a rounded rope-wound frame with raised sides. */
  ropeFootstool: model((f, b, d, h) => {
    const S = place(b, d, h, .66, .54, .456), B = .31, D = .25, e = .55, pot = (t) => Math.sign(t) * abs(t) ** e, rise = (u) => .36 + .075 * (abs(u) / B) ** 2.6;
    f.pipe("a", N(40, (k) => { const u = B * pot(cos(PI * k / 20)); return S(u, D * pot(sin(PI * k / 20)), rise(u)); }), .019, 6, true);
    f.bands("a", N(33, (k) => -D + .02 + .0145 * k).map((w) => { const u = B * max(0, 1 - (abs(w) / D) ** (2 / e)) ** (e / 2), r = min(.17, u * .6); return [[u, w, rise(u)], [r, w, .345], [-r, w, .345], [-u, w, rise(u)]].map((q) => S(...q)); }), [0, .007, 0]);
    f.bands("a", [-.225, -.165, .165, .225].map((u) => [S(u, -D + .015, rise(u) - .02), S(u, D - .015, rise(u) - .02)]), [.02, 0, 0]); splayedLegs(f, S, .16, .13, -.13, .335);
  }),
  /* Deep sofa with loose seat and back cushions on four legs; more width gives more cushions. */
  looseCushionSofa: model((f, b, d, h) => {
    const leg = min(.12, h * .15), seat = min(.45, h * .55), base = seat - .15, arm = min(.2, b * .12), n = max(1, round((b - 2 * arm) / .62)), s = (b - 2 * arm) / n, back = d - .18;
    for (const u of [.06, b - .1]) for (const w of [.06, d - .1]) f.box("leg", u, u + .04, w, w + .04, 0, leg);
    f.box("a", 0, b, 0, d, leg, base); f.box("a", 0, b, back, d, base, h - .14); for (const u of [0, b - arm]) f.box("a", u, u + arm, 0, d, base, h - .22);
    for (const k of N(n, (k) => arm + k * s)) { f.box("b", k + .005, k + s - .005, .01, back, base, seat); f.box("b", k + .01, k + s - .01, back - .18, back, seat, h); }
  }),
  /* Shaggy rug: an uneven pile in two close tones. */
  shaggyRug: model((f, b, d, h) => {
    const cells = (l) => max(4, min(25, round(l / .1))), nx = cells(b), nd = cells(d), rnd = (i, k) => { const v = sin(i * 12.99 + k * 78.23) * 43758.55; return v - Math.floor(v); }, parts = { a: [], b: [] };
    const q = (i, k) => { const rim = !i || !k || i === nx || k === nd; return [b * (rim ? i : i + (rnd(k, i) - .5) * .5) / nx, d * (rim ? k : k + (rnd(i + 5, k) - .5) * .5) / nd, h * (rim ? .45 : .55 + .45 * rnd(i, k))]; };
    N(nx, (i) => { N(nd, (k) => parts[rnd(i + 3, k + 7) < .6 ? "a" : "b"].push([q(i, k), q(i + 1, k), q(i + 1, k + 1), q(i, k + 1)])); });
    f.box("b", 0, b, 0, d, 0, h * .44); for (const [c, quads] of Object.entries(parts)) f.sheet(c, quads, [0]);
  }),
  /* Round pouffe with a loose lid. */
  lidPouffe: model((f, b, d, h) => { const r = (q, y) => [b / 2, d / 2, b / 2 * q, d / 2 * q, y]; f.rings("a", [r(.947, 0), r(.947, h * .79)], 16); f.rings("b", [r(1, h * .803), r(1, h * .97), r(.96, h)], 16); }),
  /* Families: seats, mattresses, leaves, doors and shelves follow the size. */
  familySofa: familySofa(""),
  cornerSofaLeft: familySofa("corner", true),
  cornerSofaRight: familySofa("corner"),
  chaiseSofaLeft: familySofa("chaise", true),
  chaiseSofaRight: familySofa("chaise"),
  /* Square pouffe: a soft cube with piping along the edges. */
  squarePouffe: model((f, b, d, h) => {
    const r = min(.03, b * .1, h * .12), i = r * .32, k = r * .75, ring = (y) => [[k, i], [b - k, i], [b - i, k], [b - i, d - k], [b - k, d - i], [k, d - i], [i, d - k], [i, k]].map(([u, w]) => [u, w, y]); f.plump("a", 0, b, 0, d, 0, h, r);
    for (const y of [i, h - i]) f.pipe("b", ring(y), .005, 6, true); for (const u of [i, b - i]) for (const w of [i, d - i]) f.pipe("b", [[u, w, i], [u, w, h - i]], .005, 6);
  }),
  /* Bean bag: a soft sack that is wide at the floor, low in front and high behind, with seams that run up to a handle. */
  beanBag: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 94, 94, 70), L = [[34, 0, 0, 0], [44, 4, 0, 0], [47, 14, 0, 0], [46, 26, 1, 0], [41, 38, 4, 1], [33, 47, 9, 4], [24, 54, 9, 8], [14, 61, 5, 13], [6, 66, 1, 17]], at = ([r, y, lean, back], v, o = 0) => [47 + (r + o) * cos(v), 47 + back - (r + o) * sin(v), y - lean * sin(v)];
    R.loft("a", L.map((l) => N(20, (k) => at(l, PI * k / 10)))); for (const v of N(6, (k) => PI * (k + 0.5) / 3)) R.pipe("b", L.slice(1).map((l) => at(l, v, 0.1)), 0.005, 4); R.pipe("b", [[42, 64, 65], [44, 64, 69], [50, 64, 69], [52, 64, 65]], 0.01, 6);
  }),
  /* Sofa bed: deep, with the bed as a drawer under the seat and three loose back cushions. */
  sofaBed: model((f, b, d, h) => {
    const a = min(.2, b * .1), y = h * .53, n = max(2, round((b - 2 * a) / .65)), s = (b - 2 * a) / n;
    for (const u of [0, b - a]) f.soft("a", u, u + a, 0, d, .04, h * .74, .03); for (const u of [.05, b - .11]) for (const w of [.06, d - .12]) f.box("leg", u, u + .06, w, w + .06, 0, .04);
    f.box("a", a, b - a, d - .16, d, .04, h * .88); f.box("a", a, b - a, .05, d - .16, .04, y - .15); f.box("a", a + .006, b - a - .006, .015, .05, .05, y - .17); f.box("leg", b / 2 - .1, b / 2 + .1, .008, .016, y - .22, y - .2);
    N(2, (k) => { const w = (b - 2 * a) / 2; f.soft("b", a + k * w + .004, a + (k + 1) * w - .004, .01, d - .16, y - .15, y, .03); });
    N(n, (k) => f.plump("b", a + k * s + .01, a + (k + 1) * s - .01, d - .4, d - .14, y - .01, h, .07));
  }),
  /* Massage chair: thick segments in the back, padded arms, a leg rest that is folded down and a remote control on the arm. */
  massageChair: model((f, b, d, h) => {
    const a = b * .2, y = h * .44, back = (t, w) => [d * (.62 + .24 * t) + w, y - .06 + (h - y + .06) * t];
    f.rings("leg", [[b / 2, d * .52, b * .36, d * .34, 0], [b / 2, d * .52, b * .34, d * .32, .05]], 20); f.box("leg", b * .3, b * .7, d * .3, d * .7, .05, y * .4);
    f.soft("a", a, b - a, d * .12, d * .72, y * .4, y, .05); f.soft("a", a + .01, b - a - .01, .0, d * .14, .1, y - .03, .04);
    for (const u of [0, b - a]) { f.plump("a", u, u + a, d * .08, d * .82, y * .34, h * .62, .06); }
    N(4, (k) => { const [w1, y1] = back(k / 4, 0), [w2, y2] = back((k + 1) / 4, 0), e = a * (k === 3 ? 1.15 : .85), t = .14; f.loft(k === 3 ? "b" : "a", [e, b - e].map((u) => [[u, w1, y1 + .008], [u, w1 + t, y1 + .008], [u, min(d, w2 + t), y2], [u, w2, y2]])); });
    f.box("leg", b - a * .75, b - a * .25, d * .2, d * .38, h * .62, h * .62 + .015);
  }),
});

/* Copied from catalog.json by: node tests/check-catalogue.mjs --write */
export const rows = {
  looseCushionSofa: {"group":"Furniture","m":[224,105,82],"f":["#bdab8c","#cdbc9e"],"modeKey":"floor","template":"looseCushionSofa","pal":{"leg":"#2f3033"}},
  chaiseSofa: {"group":"Furniture","m":[340,220,82],"f":["#66686d","#75777d"],"modeKey":"floor","template":"chaiseSofa","pal":{"leg":"#2f3033"}},
  ropeWingChair: {"group":"Furniture","m":[82,83,109],"f":["#24252a","#97806a"],"modeKey":"floor","template":"ropeWingChair","pal":{"cushion":"#4a4c52"}},
  ropeFootstool: {"group":"Furniture","m":[66,54,45],"f":["#24252a","#97806a"],"modeKey":"floor","template":"ropeFootstool"},
  shaggyRug: {"group":"Furniture","m":[200,250,2],"f":["#bdbab5","#b1aea9"],"modeKey":"floor","template":"shaggyRug"},
  lidPouffe: {"group":"Furniture","m":[45,45,42],"f":["#a9a69f","#8a6a48"],"modeKey":"floor","template":"lidPouffe"},
  familySofa: {"group":"Furniture","m":[218,88,88],"f":["#8b8f96","#a3a7ad"],"modeKey":"floor","template":"familySofa","pal":{"leg":"#2f3033"}},
  cornerSofaLeft: {"group":"Furniture","m":[275,203,90],"f":["#8b8f96","#a3a7ad"],"modeKey":"floor","template":"cornerSofaLeft","pal":{"leg":"#2f3033"}},
  cornerSofaRight: {"group":"Furniture","m":[275,203,90],"f":["#8b8f96","#a3a7ad"],"modeKey":"floor","template":"cornerSofaRight","pal":{"leg":"#2f3033"}},
  chaiseSofaLeft: {"group":"Furniture","m":[250,160,83],"f":["#8b8f96","#a3a7ad"],"modeKey":"floor","template":"chaiseSofaLeft","pal":{"leg":"#2f3033"}},
  chaiseSofaRight: {"group":"Furniture","m":[250,160,83],"f":["#8b8f96","#a3a7ad"],"modeKey":"floor","template":"chaiseSofaRight","pal":{"leg":"#2f3033"}},
  squarePouffe: {"group":"Furniture","m":[45,45,45],"f":["#c9bfae","#8f8472"],"modeKey":"floor","template":"squarePouffe"},
  beanBag: {"group":"Furniture","m":[94,94,70],"f":["#8a9a8c","#6c7c70"],"modeKey":"floor","template":"beanBag"},
  sofaBed: {"group":"Furniture","m":[225,105,83],"f":["#8b8f96","#a3a7ad"],"modeKey":"floor","pal":{"leg":"#2f3033"},"template":"sofaBed"},
  massageChair: {"group":"Furniture","m":[75,92,101],"f":["#3a3d42","#55595f"],"modeKey":"floor","pal":{"leg":"#1f2124"},"template":"massageChair"},
};
