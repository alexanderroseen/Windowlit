/* Catalogue drawings: beds and what stands beside them. */
import { N, model } from "./home-templates-base.js";

const { PI, sin, cos, abs, min, max, round, sqrt } = Math;

/* kind: "slats" with a slatted headboard, "drawers" with storage under, "box" without a headboard. One wide or two narrow mattresses. */
const familyBed = (kind) => model((f, b, d, h) => {
  const box = kind === "box", head = box ? 0 : .05, D = d - head, top = box ? h - .12 : min(.54, h * .55), low = top - .2, n = b > 1.5 ? 2 : 1, m = b > 1.25 ? 2 : 1, i = box ? 0 : .03;
  if (box) N(n, (k) => { const s = b / n; f.box("a", k * s + .004, (k + 1) * s - .004, 0, D, min(.12, h * .2), low); for (const u of [k * s + .05, (k + 1) * s - .1]) for (const w of [.05, D - .1]) f.box("leg", u, u + .05, w, w + .05, 0, min(.12, h * .2)); });
  else if (kind === "drawers") {
    f.box("gap", .02, b - .02, .02, D, .03, low); f.box("a", 0, b, 0, .02, 0, low + .05); for (const u of [0, b - .02]) { f.box("a", u, u + .02, 0, D, low, low + .05); f.box("a", u, u + .02, 0, D, 0, .05); N(2, (k) => f.box("a", u, u + .02, .024 + k * (D - .024) / 2, .016 + (k + 1) * (D - .024) / 2, .055, low - .03)); }
  } else {
    for (const u of [0, b - .03]) f.box("a", u, u + .03, .03, D, low - .09, low + .05); f.box("a", 0, b, 0, .03, low - .09, low + .05); f.box("a", .03, b - .03, .03, D, low - .03, low);
    for (const u of [.01, b - .07]) f.box("a", u, u + .06, .01, .07, 0, low); if (n > 1) f.box("a", b / 2 - .03, b / 2 + .03, D / 2, D / 2 + .06, 0, low);
  }
  N(n, (k) => { const s = (b - 2 * i) / n; f.soft("linen", i + k * s + .003, i + (k + 1) * s - .003, i, D, low, top, .04); });
  f.soft("b", i, b - i, i ? .035 : .005, D * .66, top - .1, top + .05, .05); f.soft("linen", i + .005, b - i - .005, D * .6, D * .69, top - .02, top + .065, .03);
  N(m, (k) => { const s = (b - 2 * i) / m, u = i + (k + .5) * s, r = min(.33, s / 2 - .04); f.soft("pillow", u - r, u + r, D - .5, D - .05, top - .01, top + .12, .05); });
  if (kind === "drawers") f.box("a", 0, b, D, d, 0, h);
  if (kind === "slats") { for (const u of [0, b - .06]) f.box("a", u, u + .06, D, d, 0, h); f.box("a", .06, b - .06, D, d, h - .08, h - .01); f.box("a", .06, b - .06, D, d, top - .08, top); const c = max(3, round((b - .12) / .11)); N(c - 1, (k) => { const u = .06 + (b - .12) * (k + 1) / c; f.box("a", u - .014, u + .014, D + .012, d - .012, top, h - .08); }); }
});
/* Beds up high for children. levels = how many beds, desk = a table top under the bed. */
const familyLoftBed = (levels, desk) => model((f, b, d, h) => {
  const p = .055, Y = levels > 1 ? [h * .2, h * .67] : [h * .74], ladder = min(.4, b * .22), u0 = b - p - ladder;
  for (const u of [0, b - p]) for (const w of [0, d - p]) f.box("a", u, u + p, w, w + p, 0, h);
  Y.forEach((y, k) => {
    const up = k === Y.length - 1, m = min(.13, h * .08);
    for (const w of [.012, d - .037]) f.box("a", p, b - p, w, w + .025, y - .07, y + .05); f.box("a", p, b - p, .037, d - .037, y - .02, y);
    f.soft("linen", p, b - p, .045, d - .045, y, y + m, .03); f.soft(desk ? "cover" : "b", p + (b - 2 * p) * .36, b - p - .01, .04, d - .04, y + m - .05, y + m + .035, .035); f.soft("pillow", p + .04, p + min(.45, b * .22), .15, d - .15, y + m - .01, y + m + .08, .04);
    for (const u of [.012, b - .037]) { f.box("a", u, u + .025, p, d - p, y - .07, y + .05); f.box("a", u, u + .025, p, d - p, y + m + .04, y + m + .12); }
    if (up) { const g = (h - y - m) / 2; for (const v of [y + m + g * .55, h - .075]) { f.box("a", p, u0, .012, .032, v, v + .07); f.box("a", p, b - p, d - .032, d - .012, v, v + .07); } f.box("a", u0 - .04, u0, 0, .045, y - .07, h); }
  });
  const top = Y[Y.length - 1], n = max(3, round(top / .27)); f.box("a", u0 - .04, u0, 0, .035, 0, top); N(n, (k) => f.box("a", u0, b - p, .004, .034, top * (k + .75) / n - .02, top * (k + .75) / n + .02));
  if (desk) { const y = min(.72, h * .41); f.box("b", p, b - p, d * .36, d - .04, y - .025, y); f.box("a", p, b - p, d - .06, d - .04, y - .14, y - .025); }
});

export const drawings = () => ({
  /* The duvet hangs over the edge, and b and d are measured outside it. */
  boxSpringBed: model((f, b, d, h) => {
    const g = .13, D = d - g, e = .02, n = b > 1.3 ? 2 : 1, s = (b - 2 * e) / n, top = min(.58, h * .5);
    N(n, (k) => {
      const p = e + k * s + .006, q = e + (k + 1) * s - .006;
      f.box("a", p, q, e + .012, D, .09, top * .52); f.box("a", p, q, e + .012, D, top * .53, top * .86);
      for (const u of [p + .06, q - .1]) for (const w of [.1, D - .12]) f.box("leg", u, u + .04, w, w + .04, 0, .09);
    });
    f.box("linen", e, b - e, e, D, top * .86, top);
    const nu = 12, nd = 9, L = .7 * D, t = (i, k) => [b * i / nu, L * k / nd, min(i, nu - i, k) === 0 ? top - .18 : top + .075 + .018 * sin(i * 1.7 + k * .9) + .014 * cos(k * 1.9 - i * .6) - (k === nd ? .05 : 0)];
    f.sheet("linen", N(nu * nd, (q) => { const i = q % nu, k = (q / nu) | 0; return [t(i, k), t(i + 1, k), t(i + 1, k + 1), t(i, k + 1)]; }), [0]);
    N(n, (k) => { const u = e + (k + .5) * s, w = D - .27, r = min(.36, s * .42); f.rings("pillow", [[u, w, r * .9, .2, top], [u, w, r, .24, top + .06], [u, w, r * .9, .2, top + .12], [u, w, r * .5, .1, top + .15]]); });
    const c = .18, nx = 2 * min(18, round(b / .09)), rows = 10, arch = (u) => h - .13 * (1 - min(1, min(u, b - u) / .42)) ** 2, low = top - .06;
    const tuft = (i, k) => { const u = b * i / nx, y = low + (arch(u) - low) * k / rows, p = u / c, q = y / c, e = k % rows === 0 || i % nx === 0 ? .4 : 1; return [u, D + .055 - .045 * e * sqrt(abs(sin(PI * (p + q) / 2) * sin(PI * (p - q) / 2))), y]; };
    f.sheet("b", N(nx * rows, (q) => { const i = q % nx, k = (q / nx) | 0; return [tuft(i, k), tuft(i + 1, k), tuft(i + 1, k + 1), tuft(i, k + 1)]; }), [0]);
    N(nx, (i) => { const p = b * i / nx, q = b * (i + 1) / nx, y = [arch(p), arch(q)]; f.sheet("b", [[[p, D + .05, y[0]], [q, D + .05, y[1]], [q, d, y[1]], [p, d, y[0]]], [[q, d, h - .14], [p, d, h - .14], [p, d, y[0]], [q, d, y[1]]]], [0]); });
    f.box("b", 0, b, D + .056, d, 0, h - .13);
  }),
  /* Bedside table: one drawer with a round knob under an overhanging top, on four slim legs. */
  drawerNightTable: model((f, b, d, h) => {
    const o = .015, t = .018, y = h - t, low = y - min(.15, h * .3), g = .034, slim = (u, w) => f.loft("a", [[0, .007], [low, 0]].map(([v, i]) => [[u + i, w + i, v], [u + g - i, w + i, v], [u + g - i, w + g - i, v], [u + i, w + g - i, v]]));
    f.box("a", 0, b, 0, d, y, h); for (const u of [o, b - o - g]) for (const w of [o, d - o - g]) { slim(u, w); f.box("a", u, u + g, w, w + g, low, y); }
    for (const u of [o + .006, b - o - .021]) f.box("a", u, u + .015, o + g, d - o - g, low, y); f.box("a", o + g, b - o - g, d - o - .02, d - o - .005, low, y); f.box("a", o + g, b - o - g, o + .004, d - o - .02, low, low + .018);
    f.box("gap", o + g, b - o - g, o + .014, o + .018, low + .018, y); f.box("a", o + g + .004, b - o - g - .004, o + .004, o + .014, low + .023, y - .005);
    const c = (low + y) / 2 + .008; f.pipe("b", [[b / 2, o + .004, c], [b / 2, o - .008, c], [b / 2, o - .012, c], [b / 2, o - .022, c]], [.006, .006, .015, .012], 10);
  }),
  /* Low bed on a closed base with a quilted cover and pillows in a row. */
  lowPlatformBed: model((f, b, d, h) => {
    const y = h * .4, n = max(1, round(b / .4)), s = (b - .12) / n; f.box("a", 0, b, 0, d, 0, y); f.box("a", 0, b, d - .04, d, y, h); f.box("b", .02, b - .02, .02, d - .04, y, h * .69); f.soft("b", 0, b, 0, d * .73, h * .545, h * .765, .02);
    for (const k of N(20, (k) => k + 1)) f.box("line", .015, b - .015, d * .73 * k / 21 - .004, d * .73 * k / 21 + .004, h * .765, h * .765 + .003); N(n, (k) => f.soft("b", .06 + k * s + .01, .06 + (k + 1) * s - .01, d - .42, d - .07, h * .69, h * .91, .05));
  }),
  slatHeadBed: familyBed("slats"),
  drawerBed: familyBed("drawers"),
  boxBed: familyBed("box"),
  bunkbed: familyLoftBed(2),
  loftBed: familyLoftBed(1, true),
  /* Upholstered headboard that stands behind a bed: a cushion for every 20 cm in front of a board on two legs. */
  headboard: model((f, b, d, h) => {
    const n = max(3, round(b / 0.2)), y = h * 0.16, t = d * 0.3; f.box("b", 0.005, b - 0.005, d - t, d, y, h - 0.005); for (const u of [b * 0.12, b * 0.88 - 0.06]) f.box("b", u, u + 0.06, d - t, d, 0, y); N(n, (k) => f.soft("a", b * k / n, b * (k + 1) / n, 0, d - t, y, h, 0.035));
  }),
  /* Day bed: a low frame on three sides, three drawers in the front, a mattress and cushions along the back. */
  daybed: model((f, b, d, h) => {
    const t = .045, y = min(.42, h * .5), m = min(.14, h * .18), n = max(2, round(b / .7)), s = (b - 2 * t) / n;
    for (const u of [0, b - t]) { f.box("a", u, u + t, 0, d, 0, h * .9); f.box("a", u, u + t, 0, d, h * .9 + .012, h); f.box("a", u + .008, u + t - .008, .02, d - .02, h * .9, h * .9 + .012); } f.box("a", t, b - t, d - t, d, 0, h);
    f.box("a", t, b - t, .03, d - t, .04, y - .02); N(n, (k) => { const u = t + k * s; f.box("a", u + .005, u + s - .005, .008, .03, .05, y - .06); for (const v of [.3, .7]) f.rings("knob", [[u + s * v, .004, .014, .004, y * .5 - .014], [u + s * v, .004, .014, .004, y * .5 + .014]], 8); });
    f.soft("linen", t + .005, b - t - .005, .012, d - t - .005, y - .02, y + m, .04); f.soft("b", t + .003, b - t - .003, .004, d - t - .003, y + m - .03, y + m + .02, .025);
    N(3, (k) => { const w = (b - 2 * t) / 3; f.plump(k === 1 ? "b" : "linen", t + k * w + .04, t + (k + 1) * w - .04, d - t - .2, d - t - .01, y + m + .015, min(h * 1, y + m + .3), .06); });
  }),
});

/* Copied from catalog.json by: node tests/check-catalogue.mjs --write */
export const rows = {
  boxSpringBed: {"group":"Furniture","m":[180,220,125],"f":["#6b6d72","#66686d"],"modeKey":"floor","template":"boxSpringBed","pal":{"linen":"#f3f3ef","pillow":"#b4b5b7","leg":"#2f3033"}},
  drawerNightTable: {"group":"Furniture","m":[46,38,60],"f":["#fdfbf6","#b9bbbf"],"modeKey":"floor","template":"drawerNightTable","pal":{"gap":"#a9a69f"}},
  lowPlatformBed: {"group":"Furniture","m":[121,202,55],"f":["#8c8f94","#e9e6df"],"modeKey":"floor","template":"lowPlatformBed","pal":{"line":"#f0f0ee"}},
  bunkbed: {"group":"Furniture","m":[210,100,165],"f":["#f2f0ea","#8fb3b0"],"modeKey":"floor","template":"bunkbed","pal":{"linen":"#f4f3ef","pillow":"#ffffff"}},
  slatHeadBed: {"group":"Furniture","m":[160,208,100],"f":["#c9a77c","#8a97a5"],"modeKey":"floor","template":"slatHeadBed","pal":{"linen":"#f4f3ef","pillow":"#ffffff"}},
  drawerBed: {"group":"Furniture","m":[156,209,100],"f":["#f2f0ea","#8a97a5"],"modeKey":"floor","template":"drawerBed","pal":{"linen":"#f4f3ef","pillow":"#ffffff","gap":"#8d8a83"}},
  boxBed: {"group":"Furniture","m":[90,200,58],"f":["#8b8f96","#d8d4c8"],"modeKey":"floor","template":"boxBed","pal":{"linen":"#f4f3ef","pillow":"#ffffff","leg":"#2f3033"}},
  loftBed: {"group":"Furniture","m":[208,98,185],"f":["#f2f0ea","#c9a77c"],"modeKey":"floor","template":"loftBed","pal":{"linen":"#f4f3ef","pillow":"#ffffff","cover":"#8fb3b0"}},
  headboard: {"group":"Furniture","m":[160,10,110],"f":["#b9b2a6","#6f675c"],"modeKey":"floor","template":"headboard"},
  daybed: {"group":"Furniture","m":[209,89,83],"f":["#f2f0ea","#8fa3b0"],"modeKey":"floor","pal":{"linen":"#f4f3ef","knob":"#9aa0a8"},"template":"daybed"},
};
