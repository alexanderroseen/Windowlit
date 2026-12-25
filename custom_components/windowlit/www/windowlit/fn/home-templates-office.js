/* Catalogue drawings: desks and what stands by them. */
import { N, curve, model, wheel, bar, ell } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

/* The four outlines of a bevelled box, for cushions that lean. */
const bevel = (u1, w1, y1, u2, w2, y2, r) => { const q = min(r, (u2 - u1) / 3, (w2 - w1) / 3, (y2 - y1) / 3); return [[q, y1], [0, y1 + q], [0, y2 - q], [q, y2]].map(([i, y]) => { const [a, e, g, h] = [u1 + i, w1 + i, u2 - i, w2 - i]; return [[a + q, e, y], [g - q, e, y], [g, e + q, y], [g, h - q, y], [g - q, h, y], [a + q, h, y], [a, h - q, y], [a, e + q, y]]; }); };
/* right: the same desk turned over. */
const familyCornerDesk = (right) => model((F, b, d, h) => {
  const f = right ? { box: (c, p, q, ...r) => F.box(c, b - q, b - p, ...r), loft: (c, o) => F.loft(c, o.map((l) => l.map(([u, ...r]) => [b - u, ...r]))) } : F, s = min(.7, b * .5, d * .5), t = .028, y = h - t; ell(f, "a", b, d, s, 0, y, h);
  for (const [u, w] of [[.03, .03], [s - .08, .03], [.03, d - .08], [b - .08, d - .08], [b - .08, d - s + .03]]) f.box("b", u, u + .05, w, w + .05, 0, y);
  f.box("b", .08, b - .08, d - .065, d - .045, y - .06, y); f.box("b", .045, .065, .08, d - .08, y - .06, y); f.box("b", .08, s - .08, .045, .065, y - .06, y); f.box("b", b - .065, b - .045, d - s + .08, d - .08, y - .06, y);
});

export const drawings = () => ({
  /* Gaming chair: five-star base on castors, winged seat, high waisted back with two pillows, bent armrests and a footrest. */
  gamingChair: model((f, b, d, h) => {
    const S = (u, w, y) => [b / 2 + u * b / .702, d / 2 - (w + .062) * d / .812, y * h / 1.27], span = (l) => l.map((q) => S(...q)), lean = 13 * PI / 180, T = ([u, w, y]) => [u, -.235 - y * sin(lean) + w * cos(lean), .46 + y * cos(lean) + w * sin(lean)], pad = (c, l, t = (q) => q) => f.loft(c, l.map((o) => o.map((q) => S(...t(q)))));
    N(5, (k) => {
      const a = (160 - 72 * k) * PI / 180, c = cos(a), s = sin(a); f.pipe("b", span([[.03 * c, .03 * s, .125], [.17 * c, .17 * s, .11], [.31 * c, .31 * s, .07]]), [.026, .02, .015]);
      for (const e of [-.017, .017]) { const [u, w] = [.315 * c - s * e, .315 * s + c * e]; f.pipe("castor", span([[u + s * .011, w - c * .011, .028], [u - s * .011, w + c * .011, .028]]), .028, 8); }
    });
    f.pipe("b", span([[0, 0, .1], [0, 0, .4]]), .027, 10); pad("a", bevel(-.205, -.24, .4, .205, .28, .5, .04)); pad("side", bevel(-.15, .02, .335, .15, .31, .385, .015));
    for (const u of [-.275, .19]) pad("side", bevel(u, -.22, .395, u + .085, .25, .525, .035));
    const edge = curve([[.195, 0], [.235, .09], [.225, .22], [.25, .36], [.262, .47], [.235, .56], [.175, .645], [.15, .72], [.128, .785], [.075, .825]]), layers = [[-.05, .84], [-.03, 1], [.02, 1], [.045, .86]], last = edge.length - 1;
    const Q = (i, j, s) => { const [e, k] = layers[j]; return S(...T([s * edge[i][0] * k, e, k === 1 ? edge[i][1] : edge[i][1] * .985 + .005])); }, rows = N(last, (i) => i);
    f.sheet("a", rows.map((i) => [Q(i, 3, -1), Q(i, 3, 1), Q(i + 1, 3, 1), Q(i + 1, 3, -1)]), [0]);
    f.sheet("side", [...rows.flatMap((i) => [[Q(i, 0, 1), Q(i, 0, -1), Q(i + 1, 0, -1), Q(i + 1, 0, 1)], ...[-1, 1].flatMap((s) => [0, 1, 2].map((j) => [Q(i, j, s), Q(i + 1, j, s), Q(i + 1, j + 1, s), Q(i, j + 1, s)]))]), ...[0, last].flatMap((i) => [0, 1, 2].map((j) => [Q(i, j, -1), Q(i, j, 1), Q(i, j + 1, 1), Q(i, j + 1, -1)]))], [0]);
    for (const [c, u, e, y, t] of [["castor", .135, .047, [.02, .2, .4, .55], .005], ["band", .06, .049, [.16, .5], .018]]) f.bands(c, [-1, 1].map((s) => y.map((v) => S(...T([s * u, e, v])))), [t, 0, 0]);
    pad("a", bevel(-.125, .035, .47, .125, .115, .61, .03), T); pad("a", bevel(-.15, .035, .06, .15, .125, .19, .035), T);
    for (const s of [-1, 1]) {
      f.pipe("a", span(curve([[s * .275, -.25, .655], [s * .31, -.12, .7], [s * .315, .03, .7], [s * .305, .15, .655]])), [.018, .026, .034, .036, .036, .034, .028], 8);
      f.pipe("b", span([[s * .308, .1, .66], [s * .315, .09, .57], [s * .28, .02, .45], [s * .18, 0, .395]]), .016);
    }
  }),
  /* Standing desk with two monitors on one arm, a mat, a keyboard, a mouse and a closed laptop. */
  monitorDesk: model((f, b, d, h) => {
    const y = h * .528, m = b / 2 + .08, w = d - .2, s = min(.61, b * .38), H = min(.365, h * .27), z = y + min(.16, h * .12); f.box("a", 0, b, 0, d, y - .025, y); for (const u of [.24, b - .24]) { f.box("b", u - .035, u + .035, d / 2 - .05, d / 2 + .05, .03, y - .025); f.box("b", u - .035, u + .035, .04, d - .06, 0, .03); } f.box("b", .2, b - .2, d / 2 - .03, d / 2 + .03, y - .07, y - .026);
    f.box("mat", b - .96 * b / 1.6, b - .08, .05, .37, y, y + .004); f.box("a", b - .82 * b / 1.6, b - .38 * b / 1.6, .13, .27, y + .004, y + .022); f.box("a", b - .29 * b / 1.6, b - .22 * b / 1.6, .14, .25, y + .004, y + .035); f.box("a", .12, .12 + b * .225, d - .38, d - .14, y, y + .02);
    f.rings("b", [[m, w + .07, .02, .02, y], [m, w + .07, .02, .02, y + .42]], 10); f.box("b", m - .06, m + .06, w + .02, w + .13, y, y + .012); f.box("b", m - s / 2, m + s / 2, w + .02, w + .05, y + .35, y + .38); f.box("camera", m + s * .44, m + s * .54, w - .03, w + .01, h - .063, h); f.box("camera", m + s * .48, m + s * .5, w - .015, w - .003, z + H - .03, h - .063);
    for (const k of [-1, 1]) { const Q = (e, g, v) => [m + k * s * .515 + e * .9925 - k * g * .122, w - .01 + k * e * .122 * k * k + g * .9925, v], face = (g, i) => [Q(-s / 2 + i, g, z + i), Q(s / 2 - i, g, z + i), Q(s / 2 - i, g, z + H - i), Q(-s / 2 + i, g, z + H - i)]; f.loft("b", [face(-.012, 0), face(.02, 0)]); f.sheet("screen", [face(-.0135, .01)], [0]); }
  }),
  sitStandDesk: model((f, b, d, h) => {
    const t = .025, y = h - t, i = min(.22, b * .16); f.box("a", 0, b, 0, d, y, h); f.box("b", i, b - i, d / 2 - .03, d / 2 + .03, y - .045, y - .005);
    for (const u of [i, b - i]) { f.box("b", u - .035, u + .035, .05, d - .05, 0, .03); f.box("b", u - .04, u + .04, d / 2 - .03, d / 2 + .03, .03, y * .55); f.box("b", u - .032, u + .032, d / 2 - .022, d / 2 + .022, y * .55, y - .04); f.box("b", u - .025, u + .025, .08, d - .08, y - .03, y); }
    f.box("panel", b - i - .02, b - i + .08, .004, .05, y - .022, y);
  }),
  cornerDeskLeft: familyCornerDesk(false),
  cornerDeskRight: familyCornerDesk(true),
  drawerDesk: model((f, b, d, h) => {
    const t = .028, y = h - t, c = min(.42, b * .36), e = .025, v = (y - .05) / 3; f.box("a", 0, b, 0, d, y, h); f.box("a", .01, .035, .03, d - .02, 0, y); f.box("a", .035, b - c, d - .06, d - .04, y * .45, y);
    f.box("a", b - c, b - .01, e + .016, d - .02, .05, y); f.box("a", b - c + .02, b - .03, .07, d - .04, 0, .05); N(3, (k) => { f.box("b", b - c + .003, b - .013, e, e + .018, .05 + k * v + .003, .05 + (k + 1) * v - .003); bar(f, "metal", b - c / 2 - .005, .05 + (k + 1) * v - .05, min(.16, c * .45), e); });
  }),
  officechair: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, seat = min(.48, h * .44), R = [(u - .023) / .951, w - .03], half = min(.25, max(b * .2, b / 2 - .075)), dep = min(.24, d * .4), top = h - .02;
    for (const k of N(5, (k) => 2 * PI * k / 5 - PI / 2)) { const p = [u + R[0] * cos(k), w + R[1] * sin(k)]; f.pipe("b", [[u, w, .115], [...p, .075]], [.026, .016], 6); wheel(f, "b", p[0] - .022, p[0] + .022, p[1], .03, .03, .03, 10); }
    f.rings("b", [[u, w, .035, .035, .08], [u, w, .035, .035, .17], [u, w, .02, .02, .175], [u, w, .02, .02, seat - .08]], 10); f.box("b", u - .09, u + .09, w - .1, w + .12, seat - .09, seat - .06);
    f.soft("a", u - half, u + half, w - dep, max(w + dep * .92, d - .1), seat - .065, seat + .02, .035); const r = [[seat + .09, .82, 0], [seat + .2, .9, .012], [seat + (top - seat) * .6, .92, .03], [top, .76, .05]], W = max(w + dep * .78, d - .13);
    f.loft("a", r.map(([y, k, q]) => N(8, (j) => { const x = -1 + 2 * (j % 4) / 3, s = j < 4 ? 1 : -1; return [u + s * x * half * k, W + q - .03 * (1 - x * x) + (j < 4 ? .03 : .075), y]; }))); f.pipe("b", [[u, w + dep * .5, seat - .07], [u, W + .1, seat - .02], [u, W + .095, seat + .3]], .018, 6);
    for (const s of [-1, 1]) { f.pipe("b", [[u + s * half * .8, w, seat - .07], [u + s * (half + .04), w, seat - .05], [u + s * (half + .04), w + .02, seat + .17]], .014, 6); f.soft("b", u + s * (half + .04) - .035, u + s * (half + .04) + .035, w - .13, w + .12, seat + .165, seat + .195, .012); }
  }),
  drawerPedestal: model((f, b, d, h) => {
    const e = .025, r = .05, n = max(2, round((h - r) / .18)), v = (h - r - .02) / n; f.box("a", 0, b, e + .016, d, r, h - .02); f.box("a", 0, b, e - .005, d, h - .02, h);
    N(n, (k) => { f.box("b", .003, b - .003, e, e + .018, r + k * v + .002, r + (k + 1) * v - .003); bar(f, "metal", b / 2, r + (k + 1) * v - .045, min(.16, b * .4), e); }); for (const u of [.05, b - .05]) for (const w of [.08, d - .06]) wheel(f, "metal", u - .014, u + .014, w, r / 2, r / 2, r / 2, 10);
  }),
});

/* Copied from catalog.json by: node tests/check-catalogue.mjs --write */
export const rows = {
  gamingChair: {"group":"Furniture","m":[70,81,127],"f":["#2c2e36","#3a3b3f"],"modeKey":"floor","template":"gamingChair","pal":{"castor":"#2f3033","band":"#54565c"}},
  monitorDesk: {"group":"Furniture","m":[160,80,137],"f":["#d8d2c4","#2f3033"],"modeKey":"floor","template":"monitorDesk","pal":{"mat":"#54565c","screen":"#141518","camera":"#ebe7e2"}},
  officechair: {"group":"Furniture","m":[59,65,108],"f":["#2f2f33","#555a60"],"modeKey":"floor","template":"officechair"},
  sitStandDesk: {"group":"Furniture","m":[160,80,74],"f":["#c9a77c","#3a3c41"],"modeKey":"floor","linking":["cover","sensor"],"template":"sitStandDesk","pal":{"panel":"#1d1e21"}},
  cornerDeskLeft: {"group":"Furniture","m":[160,140,74],"f":["#f2f0ea","#3a3c41"],"modeKey":"floor","template":"cornerDeskLeft"},
  cornerDeskRight: {"group":"Furniture","m":[160,140,74],"f":["#f2f0ea","#3a3c41"],"modeKey":"floor","template":"cornerDeskRight"},
  drawerDesk: {"group":"Furniture","m":[140,60,73],"f":["#c9a77c","#f2f0ea"],"modeKey":"floor","template":"drawerDesk","pal":{"metal":"#9aa0a8"}},
  drawerPedestal: {"group":"Furniture","m":[45,60,55],"f":["#f2f0ea","#e2ded5"],"modeKey":"floor","template":"drawerPedestal","pal":{"metal":"#9aa0a8"}},
};
