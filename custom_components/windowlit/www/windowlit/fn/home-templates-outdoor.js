/* Catalogue drawings: garden furniture, parasols and grills. */
import { N, model, ref, wheel } from "./home-templates-base.js";

const { PI, sin, cos, abs, floor, min, max, round, sqrt } = Math;

/* Garden seat of woven plastic: closed sides down to the ground, a leaning back that is higher than the arms, and the weave as lines. */
const wickerSeat = model((f, b, d, h) => {
  const arm = min(.12, b * .18), y0 = .045, s = h * .47, top = h * .72, lean = d * .2, t = .06, foot = .05, back = d * .94 - t - lean, pitch = .055;
  const lines = (from, to, u1, u2, w) => f.bands("b", N(max(1, floor((to - from) / pitch)), (k) => from + (k + .5) * pitch).map((y) => [[u1, w, y], [u2, w, y]]), [0, 0, .014]);
  for (const u of [.01, b - foot - .01]) for (const w of [.02, d - foot - .02]) f.box("a", u, u + foot, w, w + foot, 0, y0);
  for (const u of [0, b - arm]) { f.box("a", u, u + arm, 0, d * .94, y0, top - .02); f.soft("a", u - .004, u + arm + .004, 0, d * .94, top - .05, top, .018); lines(y0, top - .05, u + .006, u + arm - .006, -.002); }
  for (const [u, side] of [[-.002, 0], [b + .002, 1]]) f.sheet("b", N(max(1, floor((top - .05 - y0) / pitch)), (k) => y0 + (k + .5) * pitch).map((y) => [[u, .01, y - .007], [u, d * .93, y - .007], [u, d * .93, y + .007], [u, .01, y + .007]]), [side]);
  f.box("a", arm, b - arm, .03, d * .94, y0 + .03, s - .02); f.soft("a", arm, b - arm, .012, back + t, s - .05, s, .018); lines(y0 + .03, s - .05, arm, b - arm, .028);
  /* The back: its lower edge is behind the seat, its upper edge is the rear edge of the model. */
  const at = (y) => back + lean * max(0, (y - s + .06) / (h - s + .06)) ** 1.15, Y = [s - .06, s + (h - s) * .35, s + (h - s) * .7, h - .02, h], thin = [0, 0, 0, 0, .018];
  f.loft("a", Y.map((y, k) => [[.03, at(y) + thin[k], y], [b - .03, at(y) + thin[k], y], [b - .03, at(y) + t + d * .06 - thin[k], y], [.03, at(y) + t + d * .06 - thin[k], y]]));
  f.bands("b", N(max(1, floor((h - s - .04) / pitch)), (k) => s + .02 + k * pitch).map((y) => [[arm * .5, at(y) - .004, y], [b - arm * .5, at(y) - .004, y]]), [0, 0, .014]);
});

export const drawings = () => ({
  /* Quilted hammock with pointed ends on a straight steel stand; the long side is b. */
  quiltedHammock: model((f, b, d, h) => {
    const e = b / 2, c = .855 * d / 2, foot = e - .31 * e, top = h - .03, tip = e - .2, V = (x, y, z) => [e + y, d / 2 + x, z], T = (k, pts, r, n) => f.tube(k, pts.map((q) => V(...q)), r, n), half = c * .9;
    T("b", [[0, -foot, .045], [0, foot, .045]], .03, 8);
    for (const s of [-1, 1]) {
      T("b", [[0, s * foot, .045], [0, s * (foot + .09), .17], [0, s * (e - .03), top]], .03, 8); T("b", [[-half, s * foot, .045], [half, s * foot, .045]], .03, 8);
      for (const k of [-1, 1]) T("b", [[k * (half - .04), s * foot, .045], [k * c, s * foot, .045]], .043, 10);
      T("metal", [[0, s * (e - .03), top], [0, s * (tip + .05), top - .11]], .008, 5); T("trim", [[0, s * (tip + .06), top - .1], [0, s * (tip - .03), top - .16]], .026, 6);
    }
    const R = min(10, max(4, round(b / .32))), S = 3, M = 8, L = R * S, side = c * 1.06, wide = (t) => { t = abs(t); return t > .6 ? .04 + (side - .04) * (1 - t) / .4 : side + .05 * cos(PI / 2 * t / .6); };
    const pt = (i, k, puff = 1, down = 0) => { const t = -1 + 2 * i / L, v = -1 + 2 * k / M, a = sin(PI * (i % S) / S) * sqrt(max(0, 1 - v * v)) * (k === M / 2 ? .55 : 1) * min(1, 3 * (1 - abs(t))); return V(v * wide(t), t * tip, top - .15 - h * .49 * (1 - t * t) + .2 * v * v * (1 - t * t) + .045 * puff * a - down); };
    f.sheet("a", N(L * M, (q) => { const i = (q / M) | 0, k = q % M; return [pt(i, k), pt(i, k + 1), pt(i + 1, k + 1), pt(i + 1, k)]; }), [0]);
    for (let i = S; i < L; i += S) f.sheet("trim", N(M, (k) => { const p = pt(i, k, 0, -.004), q = pt(i, k + 1, 0, -.004); return [[p[0] - .006, p[1], p[2]], [p[0] + .006, p[1], p[2]], [q[0] + .006, q[1], q[2]], [q[0] - .006, q[1], q[2]]]; }), [0]);
    for (const k of [0, M]) f.tube("trim", N((L / 2 | 0) + 1, (i) => pt(min(L, i * 2), k)), .02, 6);
    f.sheet("red", [[V(.03, -tip + .1, top - .13), V(.11, -tip + .16, top - .1), V(.11, -tip + .12, top - .07), V(.03, -tip + .06, top - .1)]]);
  }),
  /* Picnic table for children: a plank top and two fixed benches on splayed legs. */
  kidsPicnicTable: model((f, b, d, h) => {
    const c = d / 2, T = d * .29, t = .022, y = h - t, s = d * .19, bh = h * .58, planks = (w1, w2, n, v) => N(n, (k) => f.box("a", 0, b, w1 + (w2 - w1) * k / n + .003, w1 + (w2 - w1) * (k + 1) / n - .003, v - t, v));
    planks(c - T, c + T, 4, h); planks(0, s, 2, bh); planks(d - s, d, 2, bh);
    for (const u of [b * .13, b * .87]) {
      const g = .011; f.box("b", u - g, u + g, c - T * .85, c + T * .85, y - .05, y); f.box("b", u - g, u + g, d * .02, d * .98, bh - t - .055, bh - t);
      for (const z of [-1, 1]) { const x = u + (u < b / 2 ? 1 : -1) * 2 * g; f.loft("b", [x - g, x + g].map((v) => [[c + z * T * .5, y], [c + z * (T * .5 + .055), y], [c + z * (d * .42 + .028), 0], [c + z * (d * .42 - .028), 0]].map(([w, e]) => [v, w, e]))); }
    }
  }),
  /* Garden table of thick planks on square posts with steel brackets. */
  plankGardenTable: model((f, b, d, h) => {
    const t = min(.045, h * .08), y = h - t, n = max(3, round(d / .16)), p = .095, i = .05;
    N(n, (k) => f.box("a", 0, b, d * k / n + .003, d * (k + 1) / n - .003, y, h)); for (const u of [i, b / 2 - p / 2, b - i - p]) f.box("a", u, u + p, .02, d - .02, y - t, y);
    for (const u of [i, b - i - p]) for (const w of [i, d - i - p]) { f.box("a", u, u + p, w, w + p, 0, y - t); f.box("b", u - .003, u + p + .003, w - .003, w + p + .003, y - t - .1, y - t); }
  }),
  /* Steel prep table for an outdoor kitchen with a gas bottle on the lower shelf. */
  gasPrepTable: model((f, b, d, h) => {
    const p = .035, s = min(.1, h * .14), r = min(.15, d * .36, b * .24), u = b - p - r - .03, w = d / 2, l = min(.55, (h - s) * .78), at = (k, y) => [u, w, r * k, r * k, s + l * y];
    for (const x of [0, b - p]) { for (const z of [0, d - p]) f.box("a", x, x + p, z, z + p, 0, h - .03); f.box("a", x + .004, x + p - .004, p, d - p, h * .52, h * .52 + .03); }
    f.box("b", 0, b, 0, d, h - .03, h); f.box("a", p, b - p, .004, .02, h - .07, h - .03); f.box("a", p, b - p, d - .02, d - .004, h - .07, h - .03); f.box("a", .004, b - .004, .004, d - .004, s - .04, s);
    f.rings("bottle", [at(.95, 0), at(.95, .1), at(1, .13), at(1, .68), at(.9, .77), at(.45, .82), at(.2, .83)], 18); f.rings("valve", [at(.12, .82), at(.12, .93), at(.3, .95), at(.3, 1)], 8); for (const z of [-1, 1]) f.box("bottle", u + z * r * .6 - .02, u + z * r * .6 + .02, w - .004, w + .004, s + l * .76, s + l * .92);
  }),
  /* Folded parasol: cloth round the pole; a wide size also gets a round base. */
  foldedParasol: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, base = b > .5, r = base ? .18 : u, q = base ? .17 : w, ring = (c, l, n) => f.rings(c, l.map(([k, y]) => [u, w, r * k, q * k, y]), n); if (base) f.rings("a", [[u, w, u, w, 0], [u, w, u, w, min(.1, h * .05)]], 16); f.rings("a", [[u, w, .03, .03, 0], [u, w, .03, .03, h]], 8);
    ring("b", [[1, h * (base ? .042 : .397)], [1, h * (base ? .4 : .6)], [.9, h * .93], [.3, h * (base ? 1 : .935)]], 10);
  }),
  /* Outdoor sofa or armchair: a dark frame, ropes across the back and the sides, wooden armrests and thick cushions. */
  ropeLoungeSeat: model((f, b, d, h) => {
    const t = .04, e = .03, y = h * .42, D = d - .02; for (const u of [e - t / 2, b - e - t / 2]) for (const w of [.02, D - t]) f.box("a", u, u + t, w, w + t, 0, h * .765); f.box("a", e, b - e, .04, D, h * .37, y); f.box("b", e + .04, b - e - .04, .04, D - .1, y, h * .568); f.box("b", e + .05, b - e - .05, D - .15, D - .03, h * .568, h * .963); f.box("a", e, b - e, D - .02, d, h * .963, h);
    for (const u of [0, b - .06]) f.box("arm", u, u + .06, 0, D, h * .765, h * .802); for (const k of N(9, (k) => h * (.469 + .0617 * k))) f.tube("a", [[e, D - .02, k], [b - e, D - .02, k]], .006, 4); for (const u of [e, b - e]) for (const k of N(4, (k) => h * (.469 + .074 * k))) f.tube("a", [[u, .04, k], [u, D, k]], .006, 4);
  }),
  /* Round lounge chair with a bowl of bands, a cushion and three thin legs. */
  bandedBowlChair: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, R = (r, y) => [u, w, u * r, w * r, y * h], n = 18; const shell = [R(.02, .33), R(.49, .35), R(.878, .55), R(.976, .985)]; f.sheet("a", shell.slice(1).flatMap((q, i) => N(n, (k) => { const V = (s, j) => [s[0] + s[2] * cos(2 * PI * j / n), s[1] + s[3] * sin(2 * PI * j / n), s[4]]; return [V(shell[i], k), V(shell[i], k + 1), V(q, k + 1), V(q, k)]; })));
    f.pipe("a", N(16, (k) => [u + (u - .012) * cos(PI * k / 8), w + (w - .012) * sin(PI * k / 8), h - .012]), .012, 5, true); f.rings("b", [R(.63, .43), R(.63, .52)], 16); for (const k of [0, 1, 2]) { const a = 2 * PI * k / 3; f.pipe("a", [[u, w, h * .33], [u + u * .8 * cos(a), w + w * .8 * sin(a), 0]], .012, 5); }
  }),
  /* Outdoor sofa or armchair of square tubes with loose cushions. */
  squareTubeSofa: model((f, b, d, h) => {
    const t = .04, y = h * .827; for (const u of [0, b - t]) { f.box("a", u, u + t, 0, t, 0, y); f.box("a", u, u + t, d - t, d, 0, h); f.box("a", u, u + t, t, d - t, y - t, y); f.box("a", u, u + t, t, d - t, h * .053, h * .053 + t); } f.box("a", t, b - t, d - t, d, h - t, h); f.box("a", t, b - t, 0, d, h * .267, h * .32);
    f.soft("b", t, b - t, 0, d - .14, h * .32, h * .533, .02); f.soft("b", t, b - t, d - .16, d - t, h * .32, h * .96, .02);
  }),
  /* Wheeled steel table with a shelf below and a gas bottle on it. */
  wheeledPrepCart: model((f, b, d, h) => {
    const { B, ring } = ref(f, b, d, h, 92, 57, 82); B("a", 0, 92, 0, 57, 80, 82); B("b", 0, 92, 0, 57, 76, 80); B("b", 2, 90, 2, 55, 16, 18); for (const u of [1, 88]) for (const w of [1, 53]) { B("b", u, u + 3, w, w + 3, 8, 76); B("wheel", u - .5, u + 3.5, w - 1, w + 4, 0, 8); } ring("bottle", 24, 28.5, [[13, 18], [15, 21], [15, 60], [9, 69], [6, 70]], 14); ring("a", 24, 28.5, [[4, 70], [4, 76]], 10);
  }),
  /* Kettle grill on three splayed legs, with two wheels at the back, an ash tray and a bracket for tools on the left. */
  tripodKettleGrill: model((f, b, d, h) => {
    const r = min(b / 2, d * .452), k = r / .285, Y = h, u = b / 2, w = d - .02 - r - .02, y = .725 * Y, ring = (c, l, n = 20) => f.rings(c, l.map(([q, z]) => [u, w, q * b / .57, q * k, z * Y]), n);
    ring("a", [[.05, .49], [.13, .508], [.205, .552], [.255, .612], [.277, .675], [.28, .725]]); ring("a", [[.285, .725], [.285, .745]]); ring("a", [[.28, .745], [.268, .795], [.232, .848], [.17, .893], [.09, .92], [.02, .927]]);
    ring("grip", [[.012, .925], [.012, .965]], 6); f.box("grip", u - .06, u + .06, w - .016, w + .016, .965 * Y, Y); f.rings("b", [[u + .1 * k, w + .11 * k, .045, .045, .885 * Y], [u + .1 * k, w + .11 * k, .04, .04, .907 * Y]], 10);
    const foot = [[0, -1], [-.86, .72], [.86, .72]].map(([p, q]) => [[u + p * .17 * k, w + q * .17 * k, .545 * Y], [u + p * (b / 2 - .02), q < 0 ? .045 : d - .09, q < 0 ? .012 : .085]]); for (const l of foot) f.pipe("b", l, .013, 6);
    const [, L, R] = foot.map((l) => l[1]), mix = (l, v) => l[0].map((q, i) => q + (l[1][i] - q) * v); f.pipe("b", [L, R], .008, 5); for (const [s, p] of [[-1, L], [1, R]]) wheel(f, "grip", p[0] - .018 * (s > 0 ? 1 : 0) - .004, p[0] + .018 * (s > 0 ? 0 : 1) + .004, p[1], .085, .085, .085, 14);
    f.pipe("b", foot.map((l) => mix(l, .55)), .006, 4, true); f.rings("b", [[u, w, .05, .05, .36 * Y], [u, w, .14 * k, .14 * k, .375 * Y], [u, w, .145 * k, .145 * k, .39 * Y]], 14); f.rings("b", [[u, w, .022, .022, .385 * Y], [u, w, .022, .022, .5 * Y]], 8);
    f.pipe("grip", [[u - .07, w - r * .99, y - .06], [u - .07, .015, y - .045], [u + .07, .015, y - .045], [u + .07, w - r * .99, y - .06]], .013, 6); f.pipe("b", [[u - r * .8, w - r * .55, y - .02], [u - r * .9, w - r * .7, y - .03], [u - r * .9, w + r * .1, y - .06]], .006, 4);
  }),
  wickerSofa: wickerSeat,
  wickerArmchair: wickerSeat,
  /* Low garden table of the same weave: two closed sides, a thick shelf between them and a sheet of glass on top. */
  wickerTable: model((f, b, d, h) => {
    const t = min(.08, b * .1), y0 = .04, g = .008, top = h - g, low = h * .2, high = h * .46, lines = (from, to, draw) => N(max(1, floor((to - from) / .05)), (k) => draw(from + (k + .5) * .05));
    for (const u of [0, b - t]) { f.box("a", u, u + t, .002, d - .002, y0, top); for (const w of [.01, d - .05]) f.box("a", u + t / 2 - .02, u + t / 2 + .02, w, w + .04, 0, y0); }
    f.box("a", t, b - t, .01, d - .01, low, high); f.box("a", t, b - t, .01, .03, top - .03, top); f.box("a", t, b - t, d - .03, d - .01, top - .03, top); f.box("glass", .004, b - .004, .004, d - .004, top, h);
    for (const w of [0, d]) f.sheet("b", [...lines(low, high, (y) => [[t, w ? d - .008 : .008, y - .006], [b - t, w ? d - .008 : .008, y - .006], [b - t, w ? d - .008 : .008, y + .006], [t, w ? d - .008 : .008, y + .006]]), ...[0, b - t].flatMap((u) => lines(y0, top, (y) => [[u + .006, w, y - .006], [u + t - .006, w, y - .006], [u + t - .006, w, y + .006], [u + .006, w, y + .006]]))], [w ? 1 : 0]);
    for (const [u, side] of [[-.001, 0], [b + .001, 1]]) f.sheet("b", lines(y0, top, (y) => [[u, .01, y - .006], [u, d - .01, y - .006], [u, d - .01, y + .006], [u, .01, y + .006]]), [side]);
  }),
});

/* Copied from catalog.json by: node tests/check-catalogue.mjs --write */
export const rows = {
  quiltedHammock: {"group":"Outdoor","m":[330,125,119],"f":["#6a6373","#50525b"],"modeKey":"floor","template":"quiltedHammock","pal":{"trim":"#2f3033","metal":"#9aa0a8","red":"#8a2a30"}},
  kidsPicnicTable: {"group":"Outdoor","m":[90,104,50],"f":["#fdfbf6","#f2f2ed"],"modeKey":"floor","template":"kidsPicnicTable"},
  plankGardenTable: {"group":"Outdoor","m":[180,90,74],"f":["#5c4232","#9aa0a8"],"modeKey":"floor","template":"plankGardenTable"},
  gasPrepTable: {"group":"Outdoor","m":[80,50,85],"f":["#2f3033","#9aa0a8"],"modeKey":"floor","template":"gasPrepTable","pal":{"bottle":"#dfe1da","valve":"#8a2a30"}},
  foldedParasol: {"group":"Outdoor","m":[90,90,240],"f":["#4d5056","#d8d2c4"],"modeKey":"floor","template":"foldedParasol"},
  ropeLoungeSeat: {"group":"Outdoor","m":[180,80,81],"f":["#3a3d42","#b9b5aa"],"modeKey":"floor","template":"ropeLoungeSeat","pal":{"arm":"#b88c60"}},
  bandedBowlChair: {"group":"Outdoor","m":[82,82,92],"f":["#3a3d42","#b9b5aa"],"modeKey":"floor","template":"bandedBowlChair"},
  squareTubeSofa: {"group":"Outdoor","m":[180,75,75],"f":["#3a3d42","#b9b5aa"],"modeKey":"floor","template":"squareTubeSofa"},
  wheeledPrepCart: {"group":"Outdoor","m":[92,57,82],"f":["#b9bdc2","#6d7075"],"modeKey":"floor","template":"wheeledPrepCart","pal":{"wheel":"#2a2b30","bottle":"#8d8983"}},
  tripodKettleGrill: {"group":"Outdoor","m":[57,63.5,100],"f":["#1d1e20","#b4b9bd"],"modeKey":"floor","pal":{"grip":"#2b2c2f"},"template":"tripodKettleGrill"},
  wickerSofa: {"group":"Outdoor","m":[170,75,78],"f":["#2f3033","#45474c"],"modeKey":"floor","template":"wickerSofa"},
  wickerArmchair: {"group":"Outdoor","m":[70,72,78],"f":["#2f3033","#45474c"],"modeKey":"floor","template":"wickerArmchair"},
  wickerTable: {"group":"Outdoor","m":[95,52,40],"f":["#2f3033","#45474c"],"modeKey":"floor","template":"wickerTable"},
};
