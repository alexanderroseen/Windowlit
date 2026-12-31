/* Catalogue drawings: what is fixed to the outside of the house. */
import { N, model, ref } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round, sqrt } = Math;

/* A flat board between two points in the front plane, t wide. */
const plank = (f, c, [u1, y1], [u2, y2], t, w1, w2) => { const l = Math.hypot(u2 - u1, y2 - y1), x = -(y2 - y1) / l * t / 2, y = (u2 - u1) / l * t / 2; f.loft(c, [w1, w2].map((w) => [[u1 + x, w, y1 + y], [u1 - x, w, y1 - y], [u2 - x, w, y2 - y], [u2 + x, w, y2 + y]])); };
const cross = (f, c, u1, u2, y1, y2, t, w1, w2) => { plank(f, c, [u1 + t / 2, y1], [u2 - t / 2, y2], t, w1, w2); plank(f, c, [u2 - t / 2, y1], [u1 + t / 2, y2], t, w1, w2); };

/* What hangs above the posts is marked "roof", so that it is hidden with the roof of the house. */
const sheetRoof = (f, b, d, h, t, posts, rafters, joints) => {
  const y = h * .967; for (const u of posts) f.box("a", u - t / 2, u + t / 2, d * .094, d * .094 + t, 0, y);
  f.part("roof", () => { f.box("a", 0, b, d * .094, d * .094 + .1, y - .16, y); f.box("b", 0, b, 0, d, y, y + .06); for (const u of rafters) f.box("a", u - .025, u + .025, 0, d, y - .12, y); for (const u of joints) f.box("metal", u - .025, u + .025, 0, d, y + .06, h); });
};
/* at: from the distance to the free end to the place along the front. A last rafter or joint closer than 20 cm to the wall is left out. */
const cornerRoof = (f, b, d, h, at) => {
  const t = min(.12, b * .04), free = min(.3, b * .15) + t / 2, n = max(2, round((b - free) / 1.45) + 1), steps = (first, by) => N(max(1, Math.floor((b - .2 - first) / by) + 1), (k) => at(first + k * by));
  sheetRoof(f, b, d, h, t, N(n, (k) => at(free + k * (b - t / 2 - free) / (n - 1))), steps(min(.1, b * .1), .6), steps(min(1.05, b / 2), 1.05));
};

export const drawings = () => ({
  /* Shed or stable door: a frame, a plain leaf and two crossed boards. */
  crossBracedDoor: model((f, b, d, h) => { const t = min(.09, b * .1), e = d * .35; f.box("a", 0, t, e, d, 0, h - t); f.box("a", b - t, b, e, d, 0, h - t); f.box("a", 0, b, e, d, h - t, h); f.box("a", t, b - t, e, d, .005, h - t); cross(f, "b", t, b - t, .06, h - t - .02, .09, 0, e); }),
  /* Wall clad with lying boards: a thin surface with a joint every 21 cm. */
  lyingBoardCladding: model((f, b, d, h) => { const n = max(1, round(h / .21)), t = min(.004, d * .4), e = .015; f.box("a", 0, b, t, d, 0, h); f.sheet("b", N(n + 1, (k) => k * (h - e) / n).map((y) => [[0, 0, y], [b, 0, y], [b, 0, y + e], [0, 0, y + e]]), [0]); }),
  /* Entrance porch: a floor with steps, two posts, railings with balusters that end a little above the floor, and a flat roof. The posts stand on the floor. The steps are in the left part of the front, equally wide, and the upper one is closed up to the floor. */
  entrancePorch: model((f, b, d, h) => {
    const { B } = ref(f, b, d, h, 270.4, 214, 279); B("b", 17.7, 234.3, 60.4, 214, 32, 44); B("b", 24.7, 157.3, 30, 60, 0, 30); B("b", 29.3, 157.3, 60, 62, 29, 32.5); B("step", 24.7, 157.3, 0, 30, 0, 16); for (const u of [17.9, 221]) B("a", u, u + 12, 61, 73, 44, 259); f.part("roof", () => B("a", 0, 270.4, 30, 214, 259, 279));
    for (const u of [19, 219]) B("step", u, u + 14, 64, 78, 0, 32);
    for (const [u, out, back] of [[17.9, 17.9, 20.9], [228.1, 231.1, 228.1]]) { B("a", u, u + 6, 61, 209, 129, 137); B("a", back, back + 3, 73, 209, 54, 59); const n = max(4, round(d * .7 / .12)); for (const k of N(n, (k) => 75 + 127 * k / (n - 1))) B("a", out, out + 3, k, k + 7, 49, 129); }
    B("a", 149.3, 221, 61, 67, 129, 137); B("a", 149.3, 156.3, 61, 67, 44, 129); B("a", 156.3, 221, 64, 67, 54, 59); const m = max(3, round(b * .23 / .12)); for (const k of N(m, (k) => 160 + 53 * k / (m - 1))) B("a", k, k + 7, 61, 64, 49, 129);
  }),
  /* Flat patio roof of translucent sheets on rafters, a beam and posts along the front. */
  sheetPatioRoof: model((f, b, d, h) => { const t = min(.12, b * .04), n = max(2, round(b / 1.45) + 1), m = max(2, round(b / .6)), q = max(1, round(b / 1.05) - 1); sheetRoof(f, b, d, h, t, N(n, (k) => k * (b - t) / (n - 1) + t / 2), N(m, (k) => (k + .5) * b / m), N(q, (k) => (k + 1) * b / (q + 1))); }),
  /* The same roof in a corner of the house: a wall on the left or on the right. The posts, the rafters and the joints are measured from the free end. */
  cornerPatioRoofLeft: model((f, b, d, h) => cornerRoof(f, b, d, h, (u) => b - u)),
  cornerPatioRoofRight: model((f, b, d, h) => cornerRoof(f, b, d, h, (u) => u)),
  /* Chimney clad with sheet metal: the stack, a wider cover, a short pipe and a low hat with two sloping sides. */
  coveredChimney: model((f, b, d, h) => {
    const e = min(.03, b * .06), H = min(.255, h * .5), y = h - H, r = min(.1, b * .2, d * .2), Y = (q) => y + H * q; f.box("a", e, b - e, e, d - e, 0, y); f.box("b", 0, b, 0, d, y - H * .02, Y(.22)); f.rings("a", [[b / 2, d / 2, r, r, Y(.22)], [b / 2, d / 2, r, r, Y(.75)]], 14);
    f.sheet("b", [[[b * .17, d * .21, Y(.63)], [b * .83, d * .21, Y(.63)], [b * .83, d / 2, h], [b * .17, d / 2, h]], [[b * .17, d * .79, Y(.63)], [b * .83, d * .79, Y(.63)], [b * .83, d / 2, h], [b * .17, d / 2, h]]]);
  }),
  /* Ventilation pipe with a round cap. */
  roofVentPipe: model((f, b, d, h) => { const R = (r, y) => [b / 2, d / 2, b / 2 * r, d / 2 * r, h * y]; f.rings("a", [R(.75, 0), R(.75, .88)], 12); f.rings("b", [R(1, .84), R(1, .97), R(.7, 1)], 14); }),
  /* Hatch in a sloping roof: a frame and a raised lid. The low side is the front; depth and height give the pitch, and a height of 13 cm lies flat. */
  roofHatch: model((f, b, d, h) => {
    const t = min(.13, max(h * .3, min(h, .26 - h))), e = min(.07, b * .1, d * .1), s = (h - t) / d, part = (c, u1, u2, w1, w2, o1, o2) => f.loft(c, [u1, u2].map((u) => [[u, w1, w1 * s + o1], [u, w2, w2 * s + o1], [u, w2, w2 * s + o2], [u, w1, w1 * s + o2]])); part("a", 0, b, 0, d, 0, t * .9); part("b", e, b - e, e, d - e, t * .9, t);
  }),
  /* Ladder that lies on the roof. The size follows the slope: depth and height give the pitch. */
  roofLadder: model((f, b, d, h) => { const t = .04, y = .05, bar = (u) => f.loft("a", [u, u + t].map((v) => [[v, 0, 0], [v, d, h - y], [v, d, h], [v, 0, y]])), n = max(2, round(Math.hypot(d, h) / .36)); bar(0); bar(b - t); for (const k of N(n, (k) => (k + .5) / n)) f.box("b", t, b - t, k * d - .015, k * d + .015, k * (h - y), k * (h - y) + .04); }),
  /* Snow guard along the eaves: two pipes on brackets that are screwed to the roof. The size follows the slope, as for the ladder. */
  snowGuard: model((f, b, d, h) => {
    const H = min(.2, h), s = (h - H) / d, n = max(2, round(b / .9) + 1), t = .03;
    for (const k of N(n, (k) => .12 * min(1, b / 2) + k * (b - t - .24 * min(1, b / 2)) / (n - 1))) { f.loft("b", [k, k + t].map((u) => [[u, 0, 0], [u, d, d * s], [u, d, d * s + .012], [u, 0, .012]])); f.loft("b", [k, k + t].map((u) => [[u, d - .05, (d - .05) * s + .006], [u, d, d * s + .006], [u, d, h], [u, d - .05, h]])); f.loft("b", [k, k + t].map((u) => [[u, d * .1, d * .1 * s + .008], [u, d * .1 + .03, (d * .1 + .03) * s + .008], [u, d - .02, h - H * .25], [u, d - .05, h - H * .25]])); }
    for (const q of [.3, .78]) f.pipe("a", [[0, d - .025, h - H + H * q], [b, d - .025, h - H + H * q]], .016, 8);
  }),
  /* Folding arm awning. The size is the whole awning when it is out: the height decides how much it slopes. */
  awningOpen: model((f, b, d, h) => {
    const H = min(.155, h * .6), D = min(.24, d * .3), y = h - H, w0 = d - D, rail = [min(.054, d * .1), min(.089, h * .4)], s = b / max(2, round(b / 2.6)), fall = (w) => rail[1] + (y + H * .35 - rail[1]) * (w - rail[0] / 2) / (w0 - rail[0] / 2);
    f.soft("b", 0, b, w0, d, y, h, .035); f.soft("b", .02, b - .02, 0, rail[0], 0, rail[1], .014); f.loft("a", [.05, b - .05].map((u) => [[rail[0] * .5, .008], [w0 + .02, .008], [w0 + .02, 0], [rail[0] * .5, 0]].map(([w, o]) => [u, w, fall(w) + o])));
    for (const k of [0, 1]) { const g = (u) => (k ? b - u : u), arm = min(1.6, d * .55), out = min(b * .3, sqrt(max(.01, arm ** 2 - ((w0 - rail[0]) / 2) ** 2)) + .1), mid = (w0 + rail[0]) / 2, low = (w) => max(.03, fall(w) - .06); f.pipe("b", [[g(b * .08), w0 + .03, low(w0)], [g(b * .08 + out), mid, low(mid)]], .024, 6); f.pipe("b", [[g(b * .08 + out), mid, low(mid)], [g(b * .1), rail[0] * .8, min(rail[1] * .7, low(rail[0]))]], .019, 6); f.rings("b", [[g(b * .08 + out), mid, .034, .034, max(0, low(mid) - .032)], [g(b * .08 + out), mid, .034, .034, low(mid) + .032]], 10); }
    N(round(b / s) - 1, (k) => f.sheet("seam", [[[(k + 1) * s - .004, rail[0], fall(rail[0]) + .01], [(k + 1) * s + .004, rail[0], fall(rail[0]) + .01], [(k + 1) * s + .004, w0, fall(w0) + .01], [(k + 1) * s - .004, w0, fall(w0) + .01]]], [0]));
  }),
  /* The same awning rolled in: the case with the front rail closing it. */
  awningClosed: model((f, b, d, h) => {
    const r = min(.054, d * .22), t = min(.089, h * .6); f.soft("b", 0, b, r * .7, d, 0, h, .035); f.soft("b", .02, b - .02, 0, r, h * .12, h * .12 + t, .014); f.box("a", .05, b - .05, r * .45, r + .004, h * .12 + t - .002, h * .12 + t + min(.012, h * .08));
    for (const u of [.02, b - .17]) f.box("b", u, u + .15, d - .012, d, 0, h);
  }),
  /* Outside venetian blind, lowered: a case above the window, rails at the sides and wide slats. The height decides the number of slats and the size of the case. */
  externalBlind: model((f, b, d, h) => {
    const H = min(h < 2.12 ? .22 : h < 2.86 ? .26 : .3, h * .25), y = h - H, w = d * .62, q = min(.045, d * .32), foot = .03, n = max(3, round((y - foot) / .08)), s = (y - foot) / n; f.box("b", 0, b, 0, d, y, h);
    for (const u of [0, b - .025]) f.box("b", u, u + .025, w - .02, w + .02, 0, y); f.part("up", () => { f.box("b", .03, b - .03, w - q * .9, w + q * .9, .004, foot); N(n, (k) => { const v = foot + (k + .5) * s, a = s * .2; f.loft("a", [.028, b - .028].map((u) => [[u, w - q, v - a - .008], [u, w - q, v - a + .004], [u, w, v + .008], [u, w + q, v + a], [u, w, v + .002]])); }); });
  }),
  /* Downpipe: it leaves the gutter in front, bends in to the wall, is held by a clip for every metre and throws the water out at the bottom. */
  downpipe: model((f, b, d, h) => {
    const u = b / 2, r = min(b * 0.4, d * 0.19), wall = d - r - 0.012, n = max(2, round(h / 1)), y = min(0.3, h * 0.2); f.pipe("a", [[u, r, h], [u, r, h - y * 0.35], [u, r + (wall - r) * 0.1, h - y * 0.45], [u, wall - (wall - r) * 0.1, h - y * 0.9], [u, wall, h - y], [u, wall, r * 4.4], [u, wall - r * 0.5, r * 2.8], [u, r * 0.9, r * 0.86]], [r, r, r, r, r, r, r, r * 0.94], 14);
    for (const v of [h - 0.03, r * 5.4, ...N(n - 1, (k) => h * (k + 1) / n)]) f.rings("a", [[u, v > h - 0.1 ? r : wall, r * 1.1, r * 1.1, v - 0.02], [u, v > h - 0.1 ? r : wall, r * 1.1, r * 1.1, v + 0.03]], 14); N(n, (k) => { const v = r * 6.6 + (h - y - r * 9) * k / max(1, n - 1); f.rings("b", [[u, wall, b / 2, r * 1.14, v], [u, wall, b / 2, r * 1.14, v + 0.022]], 14); f.box("b", u - 0.012, u + 0.012, wall, d, v, v + 0.022); });
  }),
  /* Half-round gutter with ends, seen from the garden, and a hook for every 60 cm. */
  gutter: model((f, b, d, h) => {
    const n = max(2, round(b / 0.6) + 1), g = d - 0.012, arc = (o, m = 10) => N(m + 1, (k) => { const v = PI * k / m; return [g / 2 - (g / 2 - o) * cos(v), h - 0.006 - (h - 0.008 - o) * sin(v)]; }), A = arc(0.004), H = arc(0); f.sheet("a", A.slice(1).map((q, k) => [[0, ...A[k]], [b, ...A[k]], [b, ...q], [0, ...q]])); f.sheet("a", [0.002, b - 0.002].map((u) => A.map((q) => [u, ...q])));
    f.pipe("a", [[0, 0.008, h - 0.008], [b, 0.008, h - 0.008]], 0.008, 6); N(n, (k) => { const u = min(b - 0.04, max(0.015, 0.1 + (b - 0.225) * k / (n - 1))); f.sheet("b", H.slice(1).map((q, j) => [[u, ...H[j]], [u + 0.025, ...H[j]], [u + 0.025, ...q], [u, ...q]])); f.box("b", u, u + 0.025, 0.012, d, h - 0.006, h - 0.001); });
  }),
  /* Window shutter that stands open against the wall beside a window: a frame with slats that lean. One on each side of the window. */
  windowShutter: model((f, b, d, h) => {
    const s = min(0.055, b * 0.16), e = s * 1.3, m = h * 0.46, slats = (y1, y2) => { const n = max(2, round((y2 - y1) / 0.042)), t = (y2 - y1) / n; N(n, (k) => f.loft("b", [s, b - s].map((u) => [[u, d * 0.08, y1 + t * k], [u, d * 0.08, y1 + t * (k + 0.36)], [u, d * 0.92, y1 + t * (k + 1.15)], [u, d * 0.92, y1 + t * (k + 0.8)]].map(([p, w, y]) => [p, w, min(y, y2 + 0.002)])))); };
    for (const u of [0, b - s]) f.box("a", u, u + s, 0, d, 0, h); for (const [y1, y2] of [[0, e], [m, m + s], [h - e, h]]) f.box("a", s, b - s, 0, d, y1, y2); slats(e, m); slats(m + s, h - e);
  }),
  /* Roller shutter, lowered: a case above the window, rails at the sides and narrow slats that close tightly. The height decides how many. */
  rollerShutter: model((f, b, d, h) => {
    const H = min(d, h * .25), y = h - H, w = d * .8, q = .007, foot = .035, n = min(44, max(4, round((y - foot) / .045))), s = (y - foot) / n;
    f.loft("b", [0, b].map((u) => [[u, 0, y + H * .42], [u, d * .42, y], [u, d, y], [u, d, h], [u, 0, h]])); for (const u of [0, b - .05]) f.box("b", u, u + .05, w - .016, d, 0, y); f.box("b", 0, b, w - .016, d, 0, .006);
    f.part("up", () => { f.box("b", .046, b - .046, w - q, w + q, .006, foot); N(n, (k) => { const v = foot + k * s; f.loft("a", [.046, b - .046].map((u) => [[u, w + .002, v], [u, w - q * .4, v + s * .1], [u, w - q, v + s * .5], [u, w - q * .4, v + s * .92], [u, w + .002, v + s]])); }); });
  }),
  /* Garage door opener under the ceiling: a rail from the wall above the door to the motor, a trolley with its arm on the rail, and two straps that carry the motor. The rail follows the depth. */
  garageDoorOpener: model((f, b, d, h) => {
    const u = b / 2, L = min(0.36, d * 0.3), w = d - L, y = min(0.125, h * 0.62), r = min(0.02, b * 0.12), m = y * 0.62, t = w * 0.3;
    f.plump("a", 0, b, w, d - 0.003, 0, y, 0.02); f.soft("b", b * 0.14, b * 0.86, w - 0.004, w + L * 0.42, 0.004, y * 0.5, 0.012); f.box("dark", b * 0.2, b * 0.8, d - 0.002, d, y * 0.25, y * 0.7);
    f.box("steel", u - r, u + r, 0.012, w + 0.02, m, m + 0.03); f.box("dark", u - 0.004, u + 0.004, 0.02, w, m - 0.002, m); f.box("steel", u - 0.05, u + 0.05, 0, 0.012, m - 0.03, m + 0.06); f.box("steel", u - r * 1.4, u + r * 1.4, 0.004, 0.05, m - 0.006, m + 0.036);
    f.box("dark", u - r * 1.5, u + r * 1.5, t, t + 0.14, m - 0.012, m + 0.036); f.loft("steel", [u - 0.012, u + 0.012].map((v) => [[v, t + 0.09, m - 0.01], [v, t + 0.055, m - 0.01], [v, t - 0.2, 0], [v, t - 0.165, 0]]));
    for (const s of [0.14, 0.86]) { const v = b * s; f.box("steel", v - 0.012, v + 0.012, w + L * 0.5, w + L * 0.5 + 0.004, y * 0.8, h); f.box("steel", v - 0.012, v + 0.012, w + L * 0.5 - 0.03, w + L * 0.5 + 0.034, h - 0.004, h); }
    f.pipe("dark", [[b * 0.72, d - 0.03, y - 0.002], [b * 0.76, d - 0.02, y + (h - y) * 0.6], [b * 0.7, d - 0.03, h]], 0.004, 5);
  }),
});

/* Copied from catalog.json by: node tests/check-catalogue.mjs --write */
export const rows = {
  crossBracedDoor: {"group":"Outdoor","m":[100,8,205],"f":["#8a3b34","#fdfbf6"],"modeKey":"floor","template":"crossBracedDoor"},
  lyingBoardCladding: {"group":"Outdoor","m":[411,1.5,170],"f":["#8a3b34","#a3a39d"],"modeKey":"floor","template":"lyingBoardCladding"},
  entrancePorch: {"group":"Outdoor","m":[270.4,214,279],"f":["#fdfbf6","#8f8b84"],"modeKey":"floor","template":"entrancePorch","pal":{"step":"#c8c5bc"}},
  sheetPatioRoof: {"group":"Outdoor","m":[435,320,269],"f":["#fdfbf6","#cfd6da"],"modeKey":"floor","carries":"roof","template":"sheetPatioRoof","pal":{"metal":"#9aa0a8"}},
  cornerPatioRoofLeft: {"group":"Outdoor","m":[435,320,269],"f":["#fdfbf6","#cfd6da"],"modeKey":"floor","carries":"roof","template":"cornerPatioRoofLeft","pal":{"metal":"#9aa0a8"}},
  cornerPatioRoofRight: {"group":"Outdoor","m":[435,320,269],"f":["#fdfbf6","#cfd6da"],"modeKey":"floor","carries":"roof","template":"cornerPatioRoofRight","pal":{"metal":"#9aa0a8"}},
  coveredChimney: {"group":"Outdoor","m":[51,51,188],"f":["#50525b","#3a3d42"],"modeKey":"floor","mount":"roof","template":"coveredChimney"},
  roofVentPipe: {"group":"Outdoor","m":[30,30,45],"f":["#4d5056","#3a3d42"],"modeKey":"floor","mount":"roof","template":"roofVentPipe"},
  roofHatch: {"group":"Outdoor","m":[95,72,44.6],"f":["#2f3033","#4d5056"],"modeKey":"floor","mount":"roof","template":"roofHatch"},
  roofLadder: {"group":"Outdoor","m":[40,300,150],"f":["#4d5056","#8f959c"],"modeKey":"floor","mount":"roof","template":"roofLadder"},
  snowGuard: {"group":"Outdoor","m":[240,25,33],"f":["#2f3033","#4d5056"],"modeKey":"floor","mount":"roof","template":"snowGuard"},
  awningOpen: {"group":"Outdoor","m":[400,300,95],"f":["#d9cdb4","#e9e9e6"],"modeKey":"floor","mount":"wall","up":180,"template":"awningOpen","pal":{"seam":"#c2b598"},"linking":"cover"},
  awningClosed: {"group":"Outdoor","m":[400,27,15.5],"f":["#d9cdb4","#e9e9e6"],"modeKey":"floor","mount":"wall","up":260,"template":"awningClosed","linking":"cover"},
  externalBlind: {"group":"Outdoor","m":[120,14,160],"f":["#b9bdc1","#5a5f66"],"modeKey":"floor","mount":"wall","up":60,"template":"externalBlind","linking":"cover"},
  downpipe: {"group":"Outdoor","m":[10,22,260],"f":["#4d5056","#8f959c"],"modeKey":"floor","place":"outdoor","mount":"wall","up":5,"template":"downpipe"},
  gutter: {"group":"Outdoor","m":[300,13,9],"f":["#4d5056","#8f959c"],"modeKey":"floor","place":"outdoor","mount":"wall","up":250,"template":"gutter"},
  windowShutter: {"group":"Outdoor","m":[38,2.5,132],"f":["#4f6b5c","#5f7d6c"],"modeKey":"floor","place":"outdoor","mount":"wall","up":90,"template":"windowShutter"},
  rollerShutter: {"linking":"cover","group":"Outdoor","m":[120,16.5,150],"f":["#d7d9da","#8b9096"],"modeKey":"floor","mount":"wall","up":80,"template":"rollerShutter"},
  garageDoorOpener: {"linking":["cover","binary_sensor"],"group":"Other","m":[19,325,22],"f":["#8d9298","#eef0f0"],"modeKey":"roof","upDrawn":0,"mount":"ceiling","pal":{"steel":"#b4b9bd","dark":"#2b2e32"},"template":"garageDoorOpener"},
};
