/* Catalogue drawings: a child's room. */
import { N, few, curve, model } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  slattedCot: model((f, b, d, h) => {
    const t = h - .04, n = max(6, round((b - .06) / .095));
    for (const u of [0, b - .03]) { f.box("a", u, u + .03, .04, d - .04, .12, t - .02); for (const w of [0, d - .045]) f.box("a", u - .004, u + .041, w, w + .045, 0, t); }
    for (const w of [.008, d - .036]) {
      f.box("a", .03, b - .03, w, w + .028, t - .06, t - .02); f.box("a", .03, b - .03, w, w + .028, .22, .27);
      for (let i = 1; i < n; i++) { const u = .03 + (b - .06) * i / n; f.box("a", u - .014, u + .014, w + .008, w + .02, .27, t - .06); }
    }
    f.box("b", .035, b - .035, .04, d - .04, .27, min(.42, t - .1));
    const y = min(.42, t - .1); f.box("b", .035, b - .035, .04, .055, y, y + .17); for (const u of [.035, b - .05]) f.box("b", u, u + .015, .055, d * .75, y, y + .17);   // padded bumper on the wall side
  }),
  /* School desk: a shallow box with a lid that slopes towards the one who sits there, a groove for pens and four legs with a bar between them. */
  schoolDesk: model((f, b, d, h) => {
    const t = min(.05, b * .08), y = h - min(.16, h * .3), lip = h - min(.05, h * .1), W = d * .8;
    for (const u of [.01, b - .01 - t]) { for (const w of [.01, d - .01 - t]) f.box("a", u, u + t, w, w + t, 0, y); f.box("a", u + t * .25, u + t * .75, .01 + t, d - .01 - t, h * .14, h * .14 + t); } f.box("a", .01 + t, b - .01 - t, d * .5 - t / 2, d * .5 + t / 2, h * .14 + t * .2, h * .14 + t * .8);
    f.loft("b", [.01, b - .01].map((u) => [[u, .01, y], [u, d - .01, y], [u, d - .01, h - .018], [u, W, h - .018], [u, .01, lip - .018]])); f.loft("a", [0, b].map((u) => [[u, 0, lip - .018], [u, W - .003, h - .018], [u, W - .003, h], [u, 0, lip]])); f.box("a", 0, b, W + .003, d, h - .018, h); f.box("dark", b * .1, b * .9, W + (d - W) * .35, W + (d - W) * .65, h - .002, h + .001);
  }),
  /* Toy kitchen: hob, sink and tap on a wooden top, an oven with three knobs, a small microwave over an open shelf, and a patterned back with a window, a shelf and hooks. */
  playKitchen: model((f, b, d, h) => {
    const t = h * .5, p = h * .07, s = .012, c = b * .49, y = t - h * .08, m = p + (y - p) * .44, top = t + .014, k = max(d * .6, d - .13), sink = [c + b * .06, b - b * .08, d * .2, d * .62], g = t - .05;
    for (const u of [0, b - s]) { f.box("a", u, u + s, .012, d, 0, t); f.box("a", u, u + s, k, d, t, h); } f.box("base", s, b - s, .02, .03, 0, p); f.box("base", s, b - s, d - .012, d - .004, p, t);
    f.box("a", s, c, .02, d - .012, p, t); f.box("a", c, b - s, .02, d - .012, m, g); f.box("b", c, b - s, .016, d - .012, p - .01, p); f.box("a", 0, b, .002, .02, y, t);
    for (const [u1, u2, w1, w2] of [[-.006, sink[0], -.008, d - .003], [sink[1], b + .006, -.008, d - .003], [sink[0], sink[1], -.008, sink[2]], [sink[0], sink[1], sink[3], d - .003]]) f.box("b", u1, u2, w1, w2, t, top);
    const [q, r, v, w] = sink, i = .02, rim = [[q, v], [r, v], [r, w], [q, w]], low = [[q + i, v + i], [r - i, v + i], [r - i, w - i], [q + i, w - i]];
    f.sheet("metal", [...N(4, (n) => { const e = (n + 1) % 4; return [[...rim[n], top + .002], [...rim[e], top + .002], [...low[e], g + .006], [...low[n], g + .006]]; }), low.map((e) => [...e, g + .006])]);
    for (const u of [b * .14, b * .36]) { const e = [u, d * .4], z = min(.058, b * .1); f.rings("metal", [[...e, z, z, top], [...e, z * .92, z * .92, top + .006]], 8); f.rings("dark", [[...e, z * .62, z * .62, top + .006], [...e, z * .62, z * .62, top + .008]], 12); f.rings("metal", [[...e, z * .28, z * .28, top + .008], [...e, z * .24, z * .24, top + .014]], 8); }
    for (const u of [.1, .23, .36]) f.tube("metal", [[b * u, .002, (y + t) / 2], [b * u, -.016, (y + t) / 2]], h * .021, 10);
    f.box("metal", b * .67, b * .82, -.002, .002, y + h * .018, t - h * .016); f.box("dark", b * .69, b * .8, -.004, -.002, y + h * .026, t - h * .024);
    f.box("a", s + .003, c - .003, 0, .018, p + .003, y - .004); f.pull("metal", (s + c) / 2, y - h * .045, b * .36, true, .016, .008); const o = [p + (y - p) * .33, p + (y - p) * .68]; f.box("metal", b * .075, b * .435, -.003, 0, o[0], o[1]); f.box("dark", b * .09, b * .42, -.005, -.003, o[0] + .007, o[1] - .007);
    f.box("a", c + .003, b - s - .003, 0, .018, m + .003, y - .004); f.pull("metal", c + b * .05, (m + y) / 2, (y - m) * .7, false, .012, .009); f.box("metal", c + b * .1, b - b * .09, -.003, 0, m + (y - m) * .36, y - (y - m) * .18); f.box("dark", c + b * .115, b - b * .105, -.005, -.003, m + (y - m) * .4, y - (y - m) * .22); f.box("metal", c + b * .1, b - b * .09, -.003, 0, m + (y - m) * .16, m + (y - m) * .27);
    /* The back: tiles in a diamond pattern on both sides of the post in the middle. */
    const z1 = h * .94, e = d - .012; f.box("tile", s, b - s, e, d - .004, top, h - .006); f.box("a", c - s / 2, c + s / 2, k + .01, e, top, h); f.box("a", 0, b, k + .004, k + .018, z1, h); f.box("a", 0, b, k, d, h - .008, h);
    for (const [u1, u2] of [[s, c - s / 2], [c + s / 2, b - s]]) {
      const gap = h * .075, lines = []; for (let a = -(z1 - top); a < u2 - u1; a += gap) for (const turn of [0, 1]) { const from = max(0, a), to = min(u2 - u1, a + z1 - top); if (to - from > .01) lines.push([from, to].map((x) => [turn ? u2 - x : u1 + x, e - .002, top + x - a])); }
      f.bands("a", lines, [.006, 0, 0]);
    }
    const x1 = c + b * .09, x2 = b - b * .09, n1 = top + (z1 - top) * .24, n2 = top + (z1 - top) * .86, xm = (x1 + x2) / 2, nm = (n1 + n2) / 2, l = .012; f.box("pane", x1, x2, e - .008, e - .003, n1, n2); f.box("a", x1 - l, x2 + l, e - .022, e, n1 - l, n1); f.box("a", x1 - l, x2 + l, e - .022, e, n2, n2 + l);
    for (const u of [x1, xm - l / 2, x2 - l]) f.box("a", u, u + l, e - .014, e, n1, n2); f.box("a", x1, x2, e - .014, e, nm - l / 2, nm + l / 2);
    f.box("b", s, c - s / 2, k + .02, e, h * .875, h * .888); f.box("metal", s, c - s / 2, e - .01, e, h * .815, h * .86); for (const u of [.1, .24, .38]) f.box("a", b * u - .006, b * u + .006, e - .028, e - .01, h * .822, h * .838);
    const u = (q + r) / 2 - b * .02, tap = sink[3] + .018; f.rings("metal", [[u, tap, .017, .017, top], [u, tap, .014, .014, top + h * .13]], 10); f.pipe("dark", curve([[u, tap, top + h * .12], [u + .012, tap - .012, top + h * .165], [u + .045, tap - .035, top + h * .15], [u + .055, tap - .06, top + h * .06]], 3), .0075, 6);
  }),
  /* Table with rounded corners and one or two chairs on its right side: posts that kick back under the seat, one wide board as the back, and a stretcher on every side. */
  kidsTableSet: model((f, b, d, H) => {
    const h = H / 1.12, p = b - .32, t = .028, e = .28;
    const board = (c, u1, u2, w1, w2, y1, y2, left, right) => f.loft(c, [y1, y2].map((y) => [[u2, w1, right, -1, 1], [u2, w2, right, 0, 0], [u1, w2, left, 1, 0], [u1, w1, left, 2, 1]].flatMap(([u, w, r, q, near]) => N(4, (k) => { const a = q * PI / 2 + k * PI / 6; return [u + (u === u2 ? -r : r) + r * cos(a), w + (near ? r : -r) + r * sin(a), y]; }))));
    board("a", 0, p, 0, d, h - .022, h, .035, .035); f.box("a", .05, p - .05, .05, d - .05, h - .075, h - .022); for (const u of [.018, p - .058]) for (const w of [.018, d - .058]) f.box("a", u, u + .04, w, w + .04, 0, h - .022);
    for (const w0 of d > .62 ? [d * .25 - e / 2, d * .75 - e / 2] : [d / 2 - e / 2]) {
      const u0 = p + .02, u1 = b - .04, s = h * .58, foot = .018, leg = (u, w, k) => f.loft("b", [[0, k], [s, 0]].map(([y, o]) => [[u + o, w, y], [u + t + o, w, y], [u + t + o, w + t, y], [u + o, w + t, y]]));
      for (const w of [w0, w0 + e - t]) { leg(u0 + .012, w, -foot); leg(u1 - t, w, .04); f.box("b", u1 - t, u1, w, w + t, s, H); f.box("b", u0 + .02, u1 - .008, w + .006, w + t - .006, s * .4, s * .4 + .03); }
      f.box("b", u0 + .006, u0 + .022, w0 + t, w0 + e - t, s * .5, s * .5 + .03); f.box("b", u1 - .006, u1 + .01, w0 + t, w0 + e - t, s * .4, s * .4 + .03);
      board("b", u0 - .008, u1 - t, w0 - .004, w0 + e + .004, s, s + .018, .035, .002); f.box("b", u1 - t + .006, u1 - .008, w0 + t, w0 + e - t, h * .79, h * 1.07);
    }
  }),
  /* High chair that grows with the child: leaning sides on runners, seat, footplate and two bent back rails. */
  growingHighChair: model((f, b, d, h) => {
    const S = (u, w, y) => [b / 2 + u * b / .46, d / 2 - w * d / .54, y * h / .79], F = (y) => .2 - .4 * y / .79, slab = (c, u1, u2, o) => f.loft(c, [u1, u2].map((u) => o.map(([w, y]) => S(u, w, y))));
    for (const u of [-.23, .195]) { slab("a", u, u + .035, [[.22, 0], [F(.79) + .03, .79], [F(.79) - .05, .79], [.12, 0]]); slab("a", u, u + .035, [[.22, 0], [.22, .035], [-.27, .035], [-.27, 0]]); }
    for (const [y, w] of [[.53, .24], [.27, .27]]) slab("b", -.195, .195, [[F(y) - .09, y], [w, y], [w, y + .018], [F(y) - .09, y + .018]]);
    slab("a", -.195, .195, [[-.22, .01], [-.18, .01], [-.18, .04], [-.22, .04]]);
    for (const y of [.64, .735]) f.loft("a", N(9, (k) => { const u = -.195 + .39 * k / 8, w = F(y) - .01 - .055 * (1 - (u / .195) ** 2); return [[w, y], [w, y + .055], [w - .012, y + .055], [w - .012, y]].map(([e, z]) => S(u, e, z)); }));
  }),
  /* Narrow ledges above each other for picture books, each with an edge that holds the books. */
  pictureLedges: model((f, b, d, h) => { const e = .06, n = max(2, round((h - e) / .35) + 1); for (const k of N(n, (k) => k * (h - e) / (n - 1))) { f.box("a", 0, b, 0, d, k, k + .02); f.box("b", 0, b, 0, .012, k + .02, k + e); } }),
  juniorBed: model((f, b, d, h) => {
    const y = h * .36, m = .1, r = .05, p = .03, end = (u, k) => f.loft("a", [u, u + p].map((v) => [[v, 0, 0], [v, d, 0], [v, d, h * k - r], [v, d - r, h * k], [v, r, h * k], [v, 0, h * k - r]])); end(0, 1); end(b - p, .8);
    for (const w of [.01, d - .03]) f.box("a", p, b - p, w, w + .02, y - .1, y + .03); f.box("a", p, b - p, .03, d - .03, y - .02, y); f.soft("linen", p, b - p, .03, d - .03, y, y + m, .03);
    f.soft("b", p + (b - 2 * p) * .38, b - p - .01, .03, d - .03, y + m - .05, y + m + .04, .035); f.soft("pillow", p + .04, p + min(.42, b * .26), .12, d - .12, y + m - .01, y + m + .07, .035);
    for (const w of [.01, d - .03]) { const q = w < .02 ? b * .5 : b - p; f.box("a", p, q, w, w + .02, h * .68, h * .76); f.box("a", q - .05, q, w, w + .02, y + .03, h * .68); }
  }),
  toyStorage: model((f, b, d, h) => {
    const p = .022, [m, n] = few(600, max(2, round(h / .31)), max(2, round((b - 2 * p) / .3))), s = (b - 2 * p) / n, v = (h - .05) / m, tones = ["b", "binA", "binB"];
    for (const u of [0, b - p]) f.box("a", u, u + p, 0, d, 0, h); f.box("a", p, b - p, d - .012, d, .05, h); f.box("a", p, b - p, 0, d, h - p, h); f.box("a", p, b - p, .03, d, .02, .04);
    N(m, (j) => { const y = .05 + j * v; for (const [w, q] of [[.05, 0], [d * .72, .07]]) f.box("a", p, b - p, w, w + .02, y + q, y + q + .02); N(n, (k) => {
      const u = p + k * s, g = .012, c = tones[(j + k * 2) % 3], H = min(.17, v * .6), w2 = d - .03, i = .018, low = y + .02, back = y + .09;
      f.loft(c, [[g + .02, 0], [g, 1]].map(([x, t]) => [[u + x, .02 + .02 * (1 - t), low + H * t], [u + s - x, .02 + .02 * (1 - t), low + H * t], [u + s - x, w2 - .02 * (1 - t), back + H * t], [u + x, w2 - .02 * (1 - t), back + H * t]]));
      const z = (w) => low + H + (back - low) * (w - .02) / (w2 - .02) + .001; f.sheet("shade", [[[u + g + i, .02 + i, z(.02 + i)], [u + s - g - i, .02 + i, z(.02 + i)], [u + s - g - i, w2 - i, z(w2 - i)], [u + g + i, w2 - i, z(w2 - i)]]], [0]); }); });
  }),
});

/* Copied from catalog.json by: node tests/check-catalogue.mjs --write */
export const rows = {
  slattedCot: {"group":"Furniture","m":[125,66,90],"f":["#fdfbf6","#f3f3ef"],"modeKey":"floor","template":"slattedCot"},
  playKitchen: {"group":"Furniture","m":[56,34,100],"f":["#fdfbf6","#cfb595"],"modeKey":"floor","template":"playKitchen","pal":{"metal":"#9aa0a8","dark":"#141518","tile":"#cfc8bb","pane":"#a9b9c0","base":"#a8a196"}},
  kidsTableSet: {"group":"Furniture","m":[98,67,50],"f":["#fdfbf6","#fdfbf6"],"modeKey":"floor","template":"kidsTableSet"},
  schoolDesk: {"group":"Furniture","m":[60,45,55],"f":["#fdfbf6","#e9e6df"],"modeKey":"floor","template":"schoolDesk","pal":{"dark":"#8f8a80"}},
  growingHighChair: {"group":"Furniture","m":[46,54,79],"f":["#ebe7e2","#ebe7e2"],"modeKey":"floor","template":"growingHighChair"},
  pictureLedges: {"group":"Furniture","m":[55,12,76],"f":["#fdfbf6","#e9e6df"],"modeKey":"floor","mount":"wall","up":95,"template":"pictureLedges"},
  juniorBed: {"group":"Furniture","m":[165,75,68],"f":["#f2f0ea","#8fb3b0"],"modeKey":"floor","template":"juniorBed","pal":{"linen":"#f4f3ef","pillow":"#ffffff"}},
  toyStorage: {"group":"Furniture","m":[99,44,94],"f":["#e3cfae","#f2f0ea"],"modeKey":"floor","template":"toyStorage","pal":{"binA":"#d98f6b","binB":"#7fa7b8","shade":"#6b6a66"}},
};
