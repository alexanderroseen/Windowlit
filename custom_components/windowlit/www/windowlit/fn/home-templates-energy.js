/* Catalogue drawings: car charger, solar panels, heat pump and meter cabinet. */
import { N, curve, model, disc } from "./home-templates-base.js";

const { PI, sin, cos, abs, min, max, round } = Math;

/* A flat body that leans: its length, angle and thickness from the depth and the height it fills. Low side at the front. */
const slope = (d, h, thick) => {
  const t = min(thick, d, h); if (h <= t * 1.001) return { t, a: 0, l: d }; if (d <= t * 1.001) return { t, a: PI / 2, l: h };
  let lo = 0, hi = PI / 2 - 1e-6; const high = (a) => (d - t * sin(a)) * sin(a) / cos(a) + t * cos(a);
  for (let k = 0; k < 50; k++) { const a = (lo + hi) / 2; if (high(a) < h) lo = a; else hi = a; }
  return { t, a: lo, l: (d - t * sin(lo)) / cos(lo) };
};
/* s runs up along the slope and n out from it. */
const leaning = (f, { t, a }, y0 = 0) => {
  const S = (u, s, n) => [u, t * sin(a) + s * cos(a) - n * sin(a), y0 + s * sin(a) + n * cos(a)];
  return { S, slab: (c, u1, u2, s1, s2, n1, n2) => f.loft(c, [u1, u2].map((u) => [S(u, s1, n1), S(u, s2, n1), S(u, s2, n2), S(u, s1, n2)])), face: (u1, u2, s1, s2, n) => [S(u1, s1, n), S(u2, s1, n), S(u2, s2, n), S(u1, s2, n)] };
};
/* Solar panels of about 113 x 176 cm with 2 cm between them. The width decides how many side by side, the length of the slope how many
   above each other, and depth with height the angle: a height of 10 cm lies flat. They lie down when that fits the size better. */
const solarPanels = (ground) => model((f, b, d, h) => {
  const c = ground ? max(0, min(.7, h - .1)) : 0, tilt = slope(d, h - c, .1), { t, l } = tilt, { S, slab, face } = leaning(f, tilt, c), gap = .02, one = [1.134, 1.762];
  const many = (size, side) => max(1, round((size + gap) / (side + gap))), part = (size, side) => (size + gap) / many(size, side) - gap, off = (size, side) => abs(Math.log(part(size, side) / side));
  const lying = off(b, one[1]) + off(l, one[0]) + .03 < off(b, one[0]) + off(l, one[1]), [pb, pl] = lying ? [one[1], one[0]] : one, nb = many(b, pb), nl = many(l, pl), w = part(b, pb), v = part(l, pl), n = nb * nl, e = .014;
  const U = (k) => k * (w + gap), V = (k) => k * (v + gap), top = t + .002, glass = [], cells = [], few = n <= 40; if (!few) slab("a", 0, b, 0, l, t * .7, t);
  const cut = n <= 8 ? [6, 18] : n <= 24 ? [6, 2] : [1, 2], [cu, cs] = lying ? [cut[1], cut[0]] : cut;
  N(nb, (i) => N(nl, (j) => {
    const u1 = U(i) + e, u2 = U(i) + w - e, s1 = V(j) + e, s2 = V(j) + v - e; if (few) slab("a", U(i), U(i) + w, V(j), V(j) + v, t * .7, t); glass.push(face(u1, u2, s1, s2, top));
    N(cu - 1, (k) => { const u = u1 + (u2 - u1) * (k + 1) / cu, r = lying && 2 * (k + 1) === cu ? .007 : .002; cells.push(face(u - r, u + r, s1, s2, top + .002)); }); N(cs - 1, (k) => { const s = s1 + (s2 - s1) * (k + 1) / cs, r = !lying && 2 * (k + 1) === cs ? .007 : .002; cells.push(face(u1, u2, s - r, s + r, top + .002)); });
  }));
  f.sheet("b", glass, [0]); f.sheet("line", cells, [0]);
  N(nl, (j) => { for (const q of [.22, .78]) slab("rail", .01, b - .01, V(j) + v * q - .02, V(j) + v * q + .02, t * .35, t * .7); });
  const m = max(2, round(b / (ground ? 2.3 : 1.3)) + 1), r = ground ? .03 : .02;
  for (const u of N(m, (k) => .12 + (b - .24) * k / (m - 1))) { slab("rail", u - r, u + r, 0, l, 0, t * .35); if (ground) for (const q of [.2, .8]) { const [, z, y] = S(u, l * q, 0); f.box("rail", u - r, u + r, z - .03, z + .03, 0, y + .01); } }
});
/* Flat ring that faces the front. */
const hoop = (f, c, u, w, y, r1, r2, n = 20) => f.sheet(c, N(n, (k) => [k, k + 1].flatMap((q, j) => (j ? [r2, r1] : [r1, r2]).map((r) => [u + r * cos(2 * PI * q / n), w, y + r * sin(2 * PI * q / n)]))), [0]);
/* A rounded square that faces the front, as an outline. */
const softSquare = (u, w, y, ru, ry, n = 20, p = .55) => N(n, (k) => { const a = 2 * PI * (k + .5) / n, g = (v) => Math.sign(v) * abs(v) ** p; return [u + ru * g(cos(a)), w, y + ry * g(sin(a))]; });

export const drawings = () => ({
  solarRoofPanels: solarPanels(false),
  solarGroundPanels: solarPanels(true),
  /* Car charger on the wall with its cable wound around it and the plug in a holder below. */
  evCharger: model((f, b, d, h) => {
    const r = min(.008, b * .03), U = min(b * .28, h * .2), u = b / 2, y = h - 2 * r - .004 - U, w = d * .38, sq = (z, k) => softSquare(u, z, y, U * k, U * k), v = y - U - h * .17;
    f.loft("a", [sq(d, .94), sq(d * .8, 1), sq(w + .02, 1), sq(w, .9)]); f.loft("b", [sq(w + .004, .74), sq(w - .004, .7)]); f.part("led", () => f.box("led", u - U * .16, u + U * .16, w - .006, w, y + U * .6, y + U * .66));
    N(3, (k) => { const o = [0, .05, .1][k] * h, ru = b / 2 - r - k * .004, ry = (h - o) / 2 - r, z = d - r - .004 - k * 2.2 * r; f.pipe("cable", N(22, (j) => { const a = 2 * PI * j / 22, g = (q) => Math.sign(q) * abs(q) ** .72; return [u + ru * g(sin(a)), z, o + r + ry + ry * g(cos(a))]; }), r, 5, true); });
    f.box("b", u - .04, u + .04, d * .62, d, v - .045, v + .045); f.pipe("b", [[u, d * .62, v], [u, d * .34, v - .004], [u, d * .16, v - .04], [u, .02, v - .1]], [.034, .03, .022, .018], 10); f.pipe("cable", curve([[u, .022, v - .095], [u + b * .04, d * .2, v - .17], [u + b * .2, d * .5, v - .2], [u + b * .34, d - .02, v - .1]], 2), r, 5); f.pipe("cable", [[u - U * .5, d * .7, y - U * .8], [u - b * .3, d - .02, y - U * 1.6], [u - b * .42, d - .02, y - U * 2.1]], r, 5);
  }),
  /* Outdoor part of a heat pump: a fan behind a guard, or two above each other when it is tall, and the pipe valves on the right. */
  heatPumpOutdoorUnit: model((f, b, d, h) => {
    const y = min(.04, h * .08), n = h / b > 1.2 ? 2 : 1, s = (h - y) / n, r = min(b * .34, s * .44), u = min(b * .41, r + b * .05), e = .014, x = b - .028; for (const q of [.14, .78]) f.box("b", b * q, b * q + .05, 0, d, 0, y);
    f.soft("a", 0, x, e, d - .02, y, h, .012); f.box("b", .03, x - .03, d - .021, d - .012, y + .05, h - .05); f.box("b", b * .8, b * .8 + .004, e - .002, e + .004, y + .01, h - .01);
    N(n, (k) => { const v = y + (k + .5) * s; disc(f, "dark", u, e - .002, e + .004, v, r, 22); N(3, (j) => { const a = 2 * PI * j / 3 + .4; f.sheet("b", [[[u, e - .004, v], [u + r * .86 * cos(a), e - .004, v + r * .86 * sin(a)], [u + r * .9 * cos(a + .5), e - .004, v + r * .9 * sin(a + .5)], [u + r * .5 * cos(a + .8), e - .004, v + r * .5 * sin(a + .8)]]], [0]); }); for (const q of [.3, .52, .74, .97]) hoop(f, "guard", u, .002, v, r * q - .004, r * q + .004); N(6, (j) => { const a = PI * j / 6 + .2, p = [r * cos(a), r * sin(a)]; f.sheet("guard", [[[u - p[0] - p[1] / r * .003, .001, v - p[1] + p[0] / r * .003], [u - p[0] + p[1] / r * .003, .001, v - p[1] - p[0] / r * .003], [u + p[0] + p[1] / r * .003, .001, v + p[1] - p[0] / r * .003], [u + p[0] - p[1] / r * .003, .001, v + p[1] + p[0] / r * .003]]], [0]); }); disc(f, "b", u, 0, e, v, r * .14, 12); });
    f.box("a", x, b - .006, d * .35, d * .85, y + .06, y + .06 + min(.2, h * .3)); for (const q of [.5, .7]) f.rings("copper", [[b - .016, d * q, .012, .012, y + .005], [b - .016, d * q, .012, .012, y + .065]], 8);
  }),
  /* Heat pump for a pool: a low case with a lid, the fan on the left of the front, and a dark band that ends in the panel with the display. */
  poolHeater: model((f, b, d, h) => {
    const y = min(.035, h * .06), e = .012, t = h * .06, r = min(b * .27, (h - y) * .37), u = max(b * .375, r + .03), v = y + (h - y) * .45, x = b * .8, top = h - t; for (const q of [.12, .78]) f.box("b", b * q, b * q + .07, 0, d, 0, y);
    f.box("a", .006, b - .006, e, d - .006, y, top); f.soft("a", 0, b, 0, d, top, h, .01);
    f.box("b", b * .08, b * .97, e - .004, e, top - h * .13, top - h * .03); f.box("b", x, b * .97, e - .006, e, top - h * .33, top - h * .03); f.sheet("screen", [[[b * .85, e - .007, top - h * .2], [b * .92, e - .007, top - h * .2], [b * .92, e - .007, top - h * .13], [b * .85, e - .007, top - h * .13]]], [0]);
    disc(f, "dark", u, e - .002, e + .004, v, r, 28); N(4, (j) => { const a = PI * j / 2 + .5, at = (q, w) => [u + r * q * cos(a + w), e - .003, v + r * q * sin(a + w)]; f.sheet("b", [[at(.18, 0), at(.92, .05), at(.9, .62), at(.5, .8)]], [0]); });
    for (const q of [.28, .46, .64, .82, .99]) hoop(f, "guard", u, .004, v, r * q - .003, r * q + .003, 24); N(4, (j) => { const a = PI * j / 4 + .4, p = [r * cos(a), r * sin(a)], n = [-.003 * sin(a), .003 * cos(a)]; f.sheet("guard", [[[u - p[0] - n[0], .003, v - p[1] - n[1]], [u + p[0] - n[0], .003, v + p[1] - n[1]], [u + p[0] + n[0], .003, v + p[1] + n[1]], [u - p[0] + n[0], .003, v - p[1] + n[1]]]], [0]); }); disc(f, "b", u, .002, e, v, r * .16, 14);
    N(9, (k) => { const q = y + .02 + (top - y - .04) * k / 9; f.box("guard", .001, .006, d * .1, d * .92, q, q + (top - y) * .05); });
  }),
  /* Meter cabinet on the outside wall: a steel box with a plain door, hinges on the left and a lock. */
  electricityMeterCabinet: model((f, b, d, h) => {
    const e = .02, i = min(.035, b * .07); f.box("a", i * .4, b - i * .4, e, d, 0, h - .012); f.box("a", 0, b, 0, d, h - .012, h); f.box("b", i - .004, b - i + .004, e - .003, e, i - .004, h - i + .004 - .012); f.box("a", i, b - i, .006, e - .002, i, h - i - .012);
    for (const q of [.17, .83]) f.box("b", i - .012, i + .004, .002, e, h * q - .03, h * q + .03); disc(f, "b", b - i - .04, 0, .008, h * .5, .014, 12); f.box("dark", b - i - .043, b - i - .037, -.001, .002, h * .5 - .007, h * .5 + .007); f.box("b", b * .42, b * .58, d * .35, d * .65, -.001, .003);
  }),
});

/* Copied from catalog.json by: node tests/check-catalogue.mjs --write */
export const rows = {
  solarRoofPanels: {"group":"Outdoor","m":[460,320,170],"f":["#23262b","#16202e"],"modeKey":"floor","linking":"sensor","mount":"roof","template":"solarRoofPanels","pal":{"line":"#4a5a70","rail":"#a9aeb4"}},
  solarGroundPanels: {"group":"Outdoor","m":[460,312,256],"f":["#a9aeb4","#16202e"],"modeKey":"floor","linking":"sensor","template":"solarGroundPanels","pal":{"line":"#4a5a70","rail":"#8a9097"}},
  evCharger: {"group":"Outdoor","m":[36,16,70],"f":["#f0f1f2","#2f3338"],"modeKey":"floor","mount":"wall","up":90,"template":"evCharger","pal":{"cable":"#26292d","led":"#6fc6d8"},"linking":["binary_sensor","sensor"]},
  heatPumpOutdoorUnit: {"group":"Outdoor","m":[79,28.5,55],"f":["#ecebe6","#8b9096"],"linking":["climate","water_heater","binary_sensor","sensor"],"modeKey":"floor","template":"heatPumpOutdoorUnit","pal":{"dark":"#2b2e32","guard":"#c9ccd0","copper":"#b98a5e"}},
  poolHeater: {"linking":["climate","water_heater","binary_sensor","sensor"],"group":"Outdoor","m":[86.4,35.9,64.8],"f":["#4b535c","#1d1f22"],"modeKey":"floor","pal":{"dark":"#141517","guard":"#3a3f45","screen":"#cfe3ea"},"template":"poolHeater"},
  electricityMeterCabinet: {"group":"Outdoor","m":[58.5,22,81],"f":["#f1efe6","#8b9096"],"modeKey":"floor","mount":"wall","up":100,"template":"electricityMeterCabinet","linking":"sensor","pal":{"dark":"#33373c"}},
};
