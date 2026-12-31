/* Catalogue drawings: tables and chairs. */
import { N, curve, model, disc } from "./home-templates-base.js";

const { PI, sin, cos, abs, min, max, round } = Math;

/* Round or oval, whichever the size says. base: "pedestal" or "legs"; shelf adds a board underneath. */
const familyRoundTable = (base, shelf) => model((f, b, d, h) => {
  const t = min(.035, h * .08), u = b / 2, w = d / 2, y = h - t; f.rings("a", [[u, w, u * .97, w * .97, y], [u, w, u, w, y + t * .5], [u, w, u, w, h]], 36);
  if (base === "pedestal") { const r = min(.05, u * .12), q = .52; f.rings("b", [[u, w, u * q, w * q, 0], [u, w, u * q, w * q, .02], [u, w, r * 2, r * 2, .05], [u, w, r, r, h * .2], [u, w, r, r, h * .8], [u, w, u * .4, w * .4, y]], 24); return; }
  f.rings("b", [[u, w, u * .62, w * .62, y - min(.07, h * .12)], [u, w, u * .62, w * .62, y]], 28); if (shelf) f.rings("a", [[u, w, u * .62, w * .62, h * .34], [u, w, u * .62, w * .62, h * .34 + .018]], 28);
  for (const p of [-1, 1]) for (const q of [-1, 1]) f.pipe("b", [[u + p * u * .46, w + q * w * .46, y], [u + p * u * .62, w + q * w * .62, .002]], [.026, .016], 8);
});
/* A table that grows with leaves: one more for every half metre of length. round = half circles at the ends. */
const familyExtendingTable = (rounded) => model((f, b, d, h) => {
  const t = min(.035, h * .08), y = h - t, g = .003, R = rounded ? min(d / 2, b / 2) : 0, w = d / 2, n = max(0, round(rounded ? (b - d) / .5 : (b - 1.4) / .5)), leaf = n ? min(.5, (b - 2 * R) / n) : 0, s = (b - n * leaf) / 2;
  if (rounded) for (const q of [0, 1]) { const arc = N(17, (k) => { const a = PI / 2 + PI * k / 16; return [R + R * cos(a), w + w * sin(a)]; }), l = [[s - g, 0], ...arc.reverse(), [s - g, d]].map(([u, v]) => [q ? b - u : u, v]); f.loft("a", [y, h].map((v) => l.map((p) => [...p, v]))); }
  else { f.box("a", 0, s - g, 0, d, y, h); f.box("a", b - s + g, b, 0, d, y, h); }
  N(n, (k) => f.box("a", s + k * leaf + g, s + (k + 1) * leaf - g, 0, d, y, h));
  const i = rounded ? min(.3, R * .55) : .05, j = rounded ? d * .2 : .05, a = min(.09, h * .14), l = min(.07, d * .1); f.box("b", i, b - i, j, d - j, y - .012, y - .001);
  for (const [p, q, r, e] of [[i, b - i, j, j + .022], [i, b - i, d - j - .022, d - j], [i, i + .022, j, d - j], [b - i - .022, b - i, j, d - j]]) f.box("b", p, q, r, e, y - a, y);
  for (const u of [i - .01, b - i - l + .01]) for (const v of [j - .01, d - j - l + .01]) f.box("b", u, u + l, v, v + l, 0, y);
});

export const drawings = () => ({
  /* Low Japanese table with a heater under its top: a quilt hangs from it on all sides and lies out on the floor, with folds at the corners. The size is that of the quilt. */
  kotatsu: model((f, b, d, h) => {
    const q = min(0.35, b * 0.2, d * 0.24), t = min(0.035, h * 0.1), ring = (i, y, r, fold) => { const A = b / 2 - i, D = d / 2 - i, c = min(r, A * 0.9, D * 0.9); return [[1, -1], [1, 1], [-1, 1], [-1, -1]].flatMap(([s, v], k) => N(9, (j) => { const a = (k - 1) * PI / 2 + j * PI / 16, l = c - fold * (1 - cos(j * PI / 2)) / 2; return [b / 2 + s * (A - c) + l * cos(a), d / 2 + v * (D - c) + l * sin(a), y]; })); };
    f.loft("a", [ring(q + 0.008, h - t, 0.04, 0), ring(q, h - t * 0.6, 0.045, 0), ring(q, h - t * 0.3, 0.045, 0), ring(q + 0.012, h, 0.04, 0)]);
    f.loft("b", [ring(q + 0.012, h - t, 0.04, 0), ring(q * 0.94, h * 0.84, 0.05, 0.006), ring(q * 0.66, h * 0.36, 0.11, 0.03)]); f.loft("band", [ring(q * 0.66, h * 0.36, 0.11, 0.03), ring(q * 0.4, h * 0.1, 0.16, 0.045), ring(q * 0.1, h * 0.075, 0.2, 0.035), ring(0, h * 0.03, 0.2, 0.03), ring(0, 0, 0.2, 0.03)]);
  }),
  ladderBackChair: model((f, b, d, h) => {
    const t = .035, s = min(.46, h * .55);
    for (const u of [0, b - t]) { f.box("b", u, u + t, .02, .02 + t, 0, s - .04); f.box("b", u, u + t, d - t, d, 0, h); }
    f.box("a", .003, b - .003, 0, d - .003, s - .04, s); for (const k of [.36, .63, .9]) f.box("a", t, b - t, d - .028, d - .008, s + (h - s) * k - .025, s + (h - s) * k + .025);
  }),
  /* Small round table on three splayed legs. */
  tripodSideTable: model((f, b, d, h) => {
    const t = min(.022, h * .1), P = (k, r, y) => { const a = PI / 2 + 2 * PI * k / 3; return [b / 2 + r * b / 2 * cos(a), d / 2 - r * d / 2 * sin(a), y]; };
    f.rings("a", [[b / 2, d / 2, b / 2, d / 2, h - t], [b / 2, d / 2, b / 2, d / 2, h]], 28); for (const k of [0, 1, 2]) f.pipe("b", [P(k, .5, h - t), P(k, .88, 0)], [.019, .013], 8);
  }),
  /* Round coffee table: a slim ring around a glass top, four thin legs and a shelf below. */
  roundGlassTable: model((f, b, d, h) => {
    const P = (e, k, y) => { const a = PI * k / 16; return [b / 2 + (b / 2 - e) * cos(a), d / 2 - (d / 2 - e) * sin(a), y]; }, disc = (c, e, y1, y2) => f.rings(c, [y1, y2].map((y) => [b / 2, d / 2, b / 2 - e, d / 2 - e, y]), 32), low = h * .26;
    f.sheet("b", N(32, (k) => k).flatMap((k) => [[0, h - .025], [0, h], [.02, h], [.02, h - .025]].map(([e, y], j, q) => { const [g, z] = q[(j + 1) % 4]; return [P(e, k, y), P(e, k + 1, y), P(g, k + 1, z), P(g, k, z)]; })), [0]);
    disc("glass", .02, h - .018, h - .008); disc("b", .03, low, low + .015);
    for (const k of [4, 12, 20, 28]) { const [u, w] = P(.012, k, 0); f.box("b", u - .01, u + .01, w - .01, w + .01, 0, h - .02); }
  }),
  /* Dining chair with a curved back rail and a rounded upholstered seat. */
  curvedBackChair: model((f, b, d, h) => {
    const S = (u, w, y) => [b / 2 + u * b / .48, d / 2 - (w + .027) * d / .524, y * h / .768], span = (l) => l.map((q) => S(...q)), half = curve([[0, .235], [.13, .225], [.205, .165], [.228, .06], [.195, -.08], [.125, -.18], [0, -.215]]), rim = [...half, ...half.slice(1, -1).reverse().map(([u, w]) => [-u, w])];
    f.loft("a", [[.93, .402], [1, .412], [1, .428], [.86, .441]].map(([k, y]) => rim.map(([u, w]) => S(u * k, w * k, y))));
    for (const s of [-1, 1]) { f.pipe("b", span([[s * .165, .145, .41], [s * .195, .195, 0]]), [.023, .014], 4); f.pipe("b", span([[s * .205, -.275, 0], [s * .175, -.175, .4], [s * .16, -.245, .73]]), [.014, .025, .014], 4); f.pipe("b", span([[s * .172, -.165, .385], [s * .165, .145, .388]]), .014, 4); }
    f.loft("b", N(13, (k) => { const u = -.24 + .04 * k, q = abs(u) / .24, w = -.262 + 1.35 * u * u, e = .073 - .034 * q ** 3, m = .695 + .012 * q * q, t = .01 * (1 - .35 * q ** 4); return span([[u, w - t + .012, m - e], [u, w + t + .012, m - e], [u, w + t - .012, m + e], [u, w - t - .012, m + e]]); }));
  }),
  /* Solid wood dining table: a thick top of glued staves on a dark apron and four sturdy legs. */
  solidWoodTable: model((f, b, d, h) => {
    const t = min(.045, h * .1), low = h - t, tones = ["a", "a+4", "a", "a-5"], n = max(4, round(d / .0475)), s = (d - .004) / n, m = max(1, round(b / 1.15)), parts = {}, leg = min(.09, b * .2, d * .2);
    f.box("a-16", 0, b, 0, d, low, h - .001);
    N(n, (k) => { const cuts = [.002, ...N(m - 1, (j) => b * (j + .5 + ((k * 7) % 11) / 11) / m), b - .002], w = .002 + k * s; cuts.slice(1).forEach((u, j) => (parts[tones[(k * 5 + j * 3 + ((k * k) % 7)) % 4]] ||= []).push([[cuts[j], w, h], [cuts[j], w + s, h], [u, w + s, h], [u, w, h]])); });
    for (const [c, quads] of Object.entries(parts)) f.sheet(c, quads, [0]);
    for (const [p, q, r, e] of [[.03, b - .03, .03, .06], [.03, b - .03, d - .06, d - .03], [.03, .06, .03, d - .03], [b - .06, b - .03, .03, d - .03]]) f.box("b", p, q, r, e, low - .09, low);
    for (const u of [.01, b - leg - .01]) for (const w of [.01, d - leg - .01]) f.box("b", u, u + leg, w, w + leg, 0, low);
  }),
  /* Low bench of wooden slats on two plain ends. */
  slattedBench: model((f, b, d, h) => { const n = max(2, round(d / .078)), s = d / n; N(n, (k) => f.box("a", 0, b, k * s + .005, (k + 1) * s - .005, h - .03, h)); for (const u of [b * .045, b * .955 - .04]) f.box("b", u, u + .04, .02, d - .02, 0, h - .035); f.box("b", b * .045 + .04, b * .955 - .04, d * .77, d * .77 + .02, h * .7, h * .88); }),
  roundPedestalTable: familyRoundTable("pedestal"),
  roundLegTable: familyRoundTable("legs"),
  ovalDiningTable: familyRoundTable("legs"),
  ovalCoffeeTable: familyRoundTable("legs", true),
  extendingTable: familyExtendingTable(false),
  roundExtendingTable: familyExtendingTable(true),
  /* Dressing table: a wide drawer under the top, a small one below the mirror, and the mirror fixed at the back. */
  dressingTable: model((f, b, d, h) => {
    const y = h * .47, t = .022, low = y - .13, o = .03, g = .05, W = b * .62, box = min(.1, h * .07), w = d - .17; f.box("b", 0, b, 0, d, y - t, y); f.box("a", o, b - o, o, d - .015, low, y - t);
    for (const u of [o, b - o - g]) for (const v of [o, d - .015 - g]) f.loft("a", [[0, .01], [low, 0]].map(([z, i]) => [[u + i, v + i, z], [u + g - i, v + i, z], [u + g - i, v + g - i, z], [u + i, v + g - i, z]]));
    const front = (u1, u2, v, y1, y2, k) => { f.box("gap", u1, u2, v - .002, v, y1, y2); f.box("a", u1 + .003, u2 - .003, v - .014, v - .002, y1 + .003, y2 - .003); for (const p of k) disc(f, "metal", u1 + (u2 - u1) * p, v - .032, v - .014, (y1 + y2) / 2, .012, 10); };
    front(o + g, b - o - g, o, low + .012, y - t - .006, [.22, .78]); const u1 = (b - W) / 2, u2 = u1 + W; f.box("a", u1, u2, w, d - .02, y, y + box); front(u1 + .02, u2 - .02, w, y + .01, y + box - .008, [.5]);
    const k = .055, z = y + box, H = h - .02, e = d - .05; for (const u of [u1, u2 - k]) f.box("a", u, u + k, e, d - .02, z, H); f.box("a", u1, u2, e, d - .02, z, z + k); f.box("a", u1, u2, e, d - .02, H - k, H); f.box("a", u1 - .015, u2 + .015, e - .012, d, H, h); f.box("mirror", u1 + k, u2 - k, e + .01, e + .014, z + k, H - k); f.box("a", u1 + k, u2 - k, e + .014, d - .02, z + k, H - k);
  }),
  /* Gateleg table: drawers in a narrow middle and a leaf on each side. The width says how many leaves are up: none, one or both. */
  gatelegTable: model((f, b, d, h) => {
    const up = b < .5 ? 0 : b < 1.2 ? 1 : 2, c = up === 2 ? b * .17 : up ? b * .292 : b, L = up ? (b - c) / up : min(.63, h * .85), u0 = up === 2 ? L : 0, t = .02, e = .022, y = h - t;
    f.box("a", u0, u0 + c, 0, d, y, h); for (const w of [.012, d - .032]) for (const u of [u0 + e, u0 + c - e - .035]) f.box("a", u, u + .035, w, w + .02, 0, y); f.box("a", u0 + e, u0 + c - e, .032, d - .032, y - .42, y);
    N(3, (k) => { const v = y - .14 * (k + 1), m = u0 + c / 2; f.box("a", u0 + e + .038, u0 + c - e - .038, .014, .032, v + .006, v + .134); f.box("b", m - .02, m + .02, .004, .014, v + .064, v + .076); });
    for (const side of [0, 1]) {
      const open = up === 2 || (up === 1 && side), p = side ? u0 + c : u0 - L;
      if (open) { f.box("a", p + .002, p + L - .002, 0, d, y, h); const g = side ? p + L * .7 : p + L * .3; for (const w of [d * .3, d * .62]) f.box("a", g - .018, g + .018, w, w + .03, 0, y); for (const v of [.08, y - .06]) f.box("a", g - .012, g + .012, d * .3 + .03, d * .62, v, v + .04); f.box("a", min(g, side ? p : p + L), max(g, side ? p : p + L), d * .62 + .003, d * .62 + .027, y - .06, y - .02); }
      else f.box("a", side ? b - t : 0, side ? b : t, 0, d, y - min(.63, h * .85), y);
    }
  }),
});

/* Copied from catalog.json by: node tests/check-catalogue.mjs --write */
export const rows = {
  ladderBackChair: {"group":"Furniture","m":[42,42,85],"f":["#2f3033","#2f3033"],"modeKey":"floor","template":"ladderBackChair"},
  kotatsu: {"group":"Furniture","m":[175,145,37],"f":["#6e4a30","#c7ab84"],"linking":["climate","binary_sensor","sensor"],"modeKey":"floor","template":"kotatsu","pal":{"band":"#4b423d"}},
  roundGlassTable: {"group":"Furniture","m":[75,75,46],"f":["#5c666e","#f0f0ee"],"modeKey":"floor","template":"roundGlassTable"},
  curvedBackChair: {"group":"Furniture","m":[48,52,77],"f":["#3f424a","#cfb595"],"modeKey":"floor","template":"curvedBackChair"},
  solidWoodTable: {"group":"Furniture","m":[230,100,72],"f":["#d2a871","#2f3033"],"modeKey":"floor","template":"solidWoodTable"},
  tripodSideTable: {"group":"Furniture","m":[52,52,46],"f":["#7c8187","#5f3b26"],"modeKey":"floor","template":"tripodSideTable"},
  slattedBench: {"group":"Furniture","m":[62,33,42],"f":["#b98d5e","#8a6a48"],"modeKey":"floor","template":"slattedBench"},
  roundPedestalTable: {"group":"Furniture","m":[110,110,74],"f":["#f2f0ea","#2f3033"],"modeKey":"floor","template":"roundPedestalTable"},
  roundLegTable: {"group":"Furniture","m":[120,120,74],"f":["#c9a77c","#c9a77c"],"modeKey":"floor","template":"roundLegTable"},
  ovalDiningTable: {"group":"Furniture","m":[200,105,74],"f":["#b98d5e","#2f3033"],"modeKey":"floor","template":"ovalDiningTable"},
  ovalCoffeeTable: {"group":"Furniture","m":[120,65,42],"f":["#b98d5e","#6f5238"],"modeKey":"floor","template":"ovalCoffeeTable"},
  extendingTable: {"group":"Furniture","m":[180,100,75],"f":["#c9a77c","#f2f0ea"],"modeKey":"floor","template":"extendingTable"},
  roundExtendingTable: {"group":"Furniture","m":[160,110,74],"f":["#f2f0ea","#c9a77c"],"modeKey":"floor","template":"roundExtendingTable"},
  dressingTable: {"group":"Furniture","m":[100,50,159],"f":["#f7f5f0","#e6e9ea"],"modeKey":"floor","pal":{"mirror":"#b9cdd8","metal":"#9aa0a8","gap":"#a9a69f"},"template":"dressingTable"},
  gatelegTable: {"group":"Furniture","m":[89,80,74],"f":["#f2f0ea","#9aa0a8"],"modeKey":"floor","template":"gatelegTable"},
};
