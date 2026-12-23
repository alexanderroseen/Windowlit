/* Catalogue drawings: gym. */
import { N, model, ref, disc, wheel } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  /* Large wall mirror that stands on a rail, with thin edge strips. */
  railMirror: model((f, b, d, h) => {
    const r = min(0.055, h * 0.08), e = 0.012; f.box("a", 0, b, 0, d, 0, r); f.box("b", e, b - e, d * 0.6, d - 0.002, r, h - e);
    for (const u of [0, b - e]) f.box("edge", u, u + e, d * 0.45, d, r, h); f.box("edge", e, b - e, d * 0.45, d, h - e, h);
  }),
  /* Rubber floor for a gym: large tiles with a visible joint. */
  rubberTiles: model((f, b, d, h) => {
    const n = max(1, min(12, round(b))), m = max(1, min(8, round(d))), g = 0.003;
    f.box("b", 0, b, 0, d, 0, h * 0.6); for (const i of N(n, (i) => i)) for (const k of N(m, (k) => k)) f.box("a", b * i / n + (i ? g : 0), b * (i + 1) / n - (i < n - 1 ? g : 0), d * k / m + (k ? g : 0), d * (k + 1) / m - (k < m - 1 ? g : 0), h * 0.6, h);
  }),
  /* Training board on the wall with hooks, resistance bands and handles. */
  resistanceBandBoard: model((f, b, d, h) => {
    const w = d * 0.5, n = max(2, round(b / 0.18)), y = h * 0.86; f.box("a", 0, b, w, d, 0, h); const rope = (c, u, low) => f.pipe(c, [[u - 0.025, w * 0.6, y], [u - 0.025, w * 0.6, low + 0.02], [u, w * 0.6, low], [u + 0.025, w * 0.6, low + 0.02], [u + 0.025, w * 0.6, y]], 0.011, 5);
    for (const k of N(n, (k) => k)) { const u = (k + 0.5) * b / n; f.box("b", u - 0.006, u + 0.006, 0, w, y, y + 0.012); if (k % 3 === 1) { wheel(f, "b", u - 0.06, u + 0.06, w * 0.5, h * 0.47, min(0.014, w * 0.5), 0.014, 8); f.box("dark", u - 0.006, u + 0.006, w * 0.35, w * 0.65, h * 0.49, y); } else rope(k % 6 === 3 || k % 6 === 5 ? "dark" : "rope", u, h * (k % 6 === 3 || k % 6 === 5 ? 0.17 : 0.27)); }
  }),
  /* Strength rack with a loaded bar, a bench in front, a weight stack and spare plates at the back. */
  rackWithBench: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 220, 175, 219.5), pole = (u, w, y1, y2, r) => f.rings("b", [y1, y2].map((y) => { const q = P(u, w, y); return [q[0], q[1], r, r, q[2]]; }), 8), disk = (c, u1, u2, w, y, r) => { const [a, v, z] = P(u1, w, y), e = P(u2, w, y)[0]; wheel(f, c, a, e, v, z, r * d / 1.75, r * h / 2.195, 18); };
    for (const u of [47, 165.5]) { B("a", u, u + 7.5, 52.5, 60, 0, 219.5); B("a", u, u + 7.5, 167.5, 175, 0, 219.5); B("a", u, u + 7.5, 15, 167.5, 0, 7.5); B("a", u, u + 7.5, 60, 167.5, 212, 219.5); B("a", u + 1, u + 6.5, 15, 52.5, 66.5, 73.5); B("a", u, u + 7.5, 45, 53, 139.5, 143); }
    for (const w of [52.5, 167.5]) B("a", 54.5, 165.5, w, w + 7.5, 212, 219.5); B("a", 54.5, 165.5, 167.5, 175, 0, 7.5); B("stack", 100, 120, 155, 173, 5, 99.5); for (const k of N(11, (k) => 13 + 8 * k)) B("line", 99.9, 120.1, 154.9, 173.1, k, k + 0.4); for (const u of [103, 117]) pole(u, 164, 99.5, 212, 0.009);
    disk("b", 0, 220, 48, 144.5, 0.014); for (const [u1, u2, w, y] of [[34, 40, 48, 144.5], [180, 186, 48, 144.5], [30, 46, 145, 36.5], [174, 190, 145, 36.5]]) disk("plate", u1, u2, w, y, 0.225);
    B("pad", 96, 124, 0, 43.5, 32.5, 40.5); B("pad", 96, 124, 46.5, 133, 32.5, 40.5); B("a", 107, 113, 10, 123, 24.5, 32.5); for (const w of [12, 115]) { B("a", 107, 113, w, w + 6, 5, 24.5); B("a", 85, 135, w, w + 6, 0, 5); }
  }),
  /* Seated leg machine: a padded seat and back on a frame, two foot rollers and a pin for plates. */
  seatedLegMachine: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 85, 107, 96.5), roll = (c, u1, u2, w, y, q) => { const [a, v, z] = P(u1, w, y); wheel(f, c, a, P(u2, w, y)[0], v, z, q * d / 1.07, q * h / 0.965, 12); }; B("a", 37, 43, 0, 107, 0, 6); for (const w of [10, 95]) { B("a", 0, 37, w, w + 6, 0, 5); B("a", 43, 80, w, w + 6, 0, 5); } B("a", 37, 43, 28, 34, 6, 40.5); B("a", 37, 43, 85, 91, 6, 69.5);
    B("b", 23, 57, 22, 81, 40.5, 48.5); f.loft("b", [24, 56].map((u) => [P(u, 79, 48.5), P(u, 88, 48.5), P(u, 101, 95), P(u, 92, 96.5)])); roll("b", 15, 65, 8, 16.5, 0.055); roll("b", 15, 65, 20, 36.5, 0.055); roll("metal", 43, 85, 25, 24.5, 0.024); B("a", 38, 42, 6, 24, 15, 38);
  }),
  /* Treadmill seen from behind: a long belt, a motor cover, leaning posts with handrails and a tilted panel. */
  leaningTreadmill: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 77, 183, 126.5); B("a", 0.5, 76.5, 0, 183, 0, 10.5); B("belt", 12.5, 64.5, 3, 143, 10.5, 11); f.loft("b", [6.5, 70.5].map((u) => [P(u, 143, 10.5), P(u, 178, 10.5), P(u, 178, 14), P(u, 150, 19.5), P(u, 143, 18)]));
    for (const u of [0, 70]) { f.loft("b", [u, u + 7].map((v) => [P(v, 166, 6), P(v, 174.4, 6), P(v, 165, 62), P(v, 150, 113.4), P(v, 143.6, 112), P(v, 157, 60)])); B("a", u + 1.7, u + 5.3, 111, 149, 105.5, 110.5); }
    f.loft("panel", [0.5, 76.5].map((u) => [P(u, 137, 107), P(u, 141, 105.5), P(u, 164, 125), P(u, 160, 126.5)]));
  }),
  /* Training bench with a long and a short pad with piping, on two feet. */
  twoPadBench: model((f, b, d, h) => {
    const { B } = ref(f, b, d, h, 126, 50, 40.8); for (const [p, q] of [[0, 84.5], [87.5, 126]]) { B("a", p, q, 9, 41, 32.5, 40.5); for (const w of [9, 40]) B("piping", p, q, w, w + 1, 40.5, 40.8); for (const u of [p, q - 1]) B("piping", u, u + 1, 10, 40, 40.5, 40.8); } B("b", 10, 116, 22, 28, 24.5, 32.5); for (const u of [12, 108]) { B("b", u, u + 6, 22, 28, 5, 24.5); B("b", u, u + 6, 0, 50, 0, 5); }
  }),
  /* Two wooden rings hanging in straps with buckles. The height covers rings and straps. */
  hangingRings: model((f, b, d, h) => {
    const R = d / 2 - 0.012, t = min(0.03, b * 0.05), n = 20; for (const u of [t, b - t]) { f.pipe("a", N(n, (k) => [u, d / 2 + R * cos(2 * PI * k / n), d / 2 + R * sin(2 * PI * k / n)]), 0.012, 6, true); f.box("b", u - t / 2, u + t / 2, d / 2 - 0.002, d / 2 + 0.002, d * 0.91, h); f.box("b", u - t, u + t, d / 2 - 0.02, d / 2 + 0.02, d + (h - d) * 0.05, d + (h - d) * 0.32); }
  }),
  /* Low stand with a pair of dumbbells on top. */
  dumbbellStand: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 75, 44, 73.5), disk = (c, u, w1, w2, y, q, m) => { const [a, v, z] = P(u, w1, y), e = P(u, w2, y)[1]; f.loft(c, [v, e].map((w) => N(m, (k) => [a + q * b / 0.75 * cos(2 * PI * k / m), w, z + q * h / 0.735 * sin(2 * PI * k / m)]))); }; for (const u of [8, 62]) { B("a", u, u + 5, 0, 44, 0, 5); B("a", u, u + 5, 19, 25, 5, 49.5); } B("a", 0, 75, 8, 36, 49.5, 53.5);
    for (const u of [17, 58]) { disk("metal", u, 0, 44, 63.5, 0.017, 8); for (const w of [0, 30]) disk("b", u, w + 0.2, w + 13.8, 63.5, 0.1, 16); }
  }),
  /* Weight plates of three sizes on pins on the wall. */
  wallPlateHolder: model((f, b, d, h) => { const D = [[0.16, 0.5], [0.555, 0.42], [0.916, 0.263]]; for (const [y, q] of D) { disc(f, "a", b / 2, 0, d * 0.56, y * h, q * b, 20); disc(f, "b", b / 2, d * 0.56, d, y * h, b * 0.065, 10); } }),
  /* Exercise machine under a fabric cover. */
  coveredMachine: model((f, b, d, h) => {
    const n = 9, side = (q, y, e) => { const c = [[0, 0], [1, 0], [1, 1], [0, 1]], i = (1 - q) / 2; return c.flatMap(([u1, w1], k) => { const [u2, w2] = c[(k + 1) % 4]; return N(n, (j) => { const t = j / n, o = j % 2 ? e : 0, u = u1 + (u2 - u1) * t, w = w1 + (w2 - w1) * t; return [i * b + (1 - 2 * i) * b * u + (u2 === u1 ? (u ? -o : o) : 0), i * d + (1 - 2 * i) * d * w + (w2 === w1 ? (w ? -o : o) : 0), y]; }); }); };
    f.loft("a", [side(1, 0, 0.045), side(0.985, h * 0.5, 0.025), side(0.95, h * 0.97, 0.004), side(0.93, h, 0)]); f.sheet("b", [[[b * 0.04, d * 0.04, h - 0.002], [b * 0.96, d * 0.04, h - 0.002], [b * 0.96, d * 0.96, h - 0.002], [b * 0.04, d * 0.96, h - 0.002]].map(([u, w]) => [u, w, h + 0.0005])], [0]);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  railMirror: {"group":"Fitness","m":[200,5,155],"f":["#50525b","#b9cdd8"],"modeKey":"floor","template":"railMirror","pal":{"edge":"#f6f6f2"}},
  rubberTiles: {"group":"Fitness","m":[300,200,2],"f":["#2a2b30","#17181b"],"modeKey":"floor","template":"rubberTiles"},
  resistanceBandBoard: {"group":"Fitness","m":[110,6,73],"f":["#b98d5e","#8f959c"],"modeKey":"floor","template":"resistanceBandBoard","pal":{"dark":"#8a2a30","rope":"#17181b"}},
  rackWithBench: {"group":"Fitness","m":[220,175,219.5],"f":["#2f3033","#b9bbbf"],"modeKey":"floor","template":"rackWithBench","pal":{"plate":"#2a2b30","stack":"#141518","line":"#54565c","pad":"#2c2e36"}},
  seatedLegMachine: {"group":"Fitness","m":[85,107,96.5],"f":["#2f3033","#2c2e36"],"modeKey":"floor","template":"seatedLegMachine","pal":{"metal":"#b9bbbf"}},
  hangingRings: {"group":"Fitness","m":[61,26,55.5],"f":["#cfb595","#17181b"],"modeKey":"floor","template":"hangingRings"},
  dumbbellStand: {"group":"Fitness","m":[75,44,73.5],"f":["#2f3033","#2a2b30"],"modeKey":"floor","template":"dumbbellStand","pal":{"metal":"#b9bbbf"}},
  wallPlateHolder: {"group":"Fitness","m":[38,9,119],"f":["#2a2b30","#b9bbbf"],"modeKey":"floor","template":"wallPlateHolder"},
  leaningTreadmill: {"group":"Fitness","m":[77,183,126.5],"f":["#2f3033","#4a4c52"],"modeKey":"floor","template":"leaningTreadmill","pal":{"belt":"#17181b","panel":"#141518"}},
  twoPadBench: {"group":"Fitness","m":[126,50,40.8],"f":["#2c2e36","#2f3033"],"modeKey":"floor","template":"twoPadBench","pal":{"piping":"#f8f7f3"}},
  coveredMachine: {"group":"Fitness","m":[100,88,165],"f":["#3a3d42","#4d5056"],"modeKey":"floor","template":"coveredMachine"},
};
