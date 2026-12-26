/* Catalogue drawings: aids for people who need them, to see that they have room. */
import { N, model, ref } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

/* A wheel that rolls forwards: a tyre, a hub and thin spokes. All in the measurements of R. */
const spoked = (R, c, rim, u, w, y, r, t, spokes) => {
  R.pipe(c, N(18, (k) => [u, w + (r - t) * cos(PI * k / 9), y + (r - t) * sin(PI * k / 9)]), t / 100, 5, true); R.loft(rim, [u - 2, u + 2].map((q) => N(8, (k) => [q, w + 2.6 * cos(PI * k / 4), y + 2.6 * sin(PI * k / 4)])));
  R.sheet(rim, N(spokes, (k) => k * PI / spokes).map((a) => [[u, w - (r - t) * cos(a) - 0.3 * sin(a), y - (r - t) * sin(a) + 0.3 * cos(a)], [u, w - (r - t) * cos(a) + 0.3 * sin(a), y - (r - t) * sin(a) - 0.3 * cos(a)], [u, w + (r - t) * cos(a) + 0.3 * sin(a), y + (r - t) * sin(a) - 0.3 * cos(a)], [u, w + (r - t) * cos(a) - 0.3 * sin(a), y + (r - t) * sin(a) + 0.3 * cos(a)]]), [0]);
};
const solidWheel = (R, c, u, w, r, s, n = 14) => R.loft(c, [u - s, u + s].map((q) => N(n, (k) => [q, w + r * cos(2 * PI * k / n), r + r * sin(2 * PI * k / n)])));
/* A stairlift seen from the room: the rail climbs to the right with its back to the wall, and the chair waits at the bottom. left turns it over. */
const stairLift = (left) => model((F, b, d, h) => {
  const f = left ? { ...F, loft: (c, o) => F.loft(c, o.map((l) => l.map(([u, w, y]) => [b - u, w, y]))), pipe: (c, p, ...r) => F.pipe(c, p.map(([u, w, y]) => [b - u, w, y]), ...r) } : F;
  const slope = max(0.05, h - 0.12) / (b - 0.1), rail = (u) => (u - 0.05) * slope, bar = (c, w1, w2, y1, y2, u1 = 0.05, u2 = b - 0.05) => f.loft(c, [u1, u2].map((u) => [[u, w1, rail(u) + y1], [u, w2, rail(u) + y1], [u, w2, rail(u) + y2], [u, w1, rail(u) + y2]])), box = (c, u1, u2, w1, w2, y1, y2) => f.loft(c, [y1, y2].map((y) => [[u1, w1, y], [u2, w1, y], [u2, w2, y], [u1, w2, y]]));
  const soft = (c, u1, u2, w1, w2, y1, y2, q) => f.loft(c, [[q, y1], [0, y1 + q], [0, y2 - q], [q, y2]].map(([i, y]) => [[u1 + i + q, w1 + i], [u2 - i - q, w1 + i], [u2 - i, w1 + i + q], [u2 - i, w2 - i - q], [u2 - i - q, w2 - i], [u1 + i + q, w2 - i], [u1 + i, w2 - i - q], [u1 + i, w1 + i + q]].map(([u, w]) => [u, w, y])));
  bar("rail", d - 0.13, d - 0.06, 0, 0.12); bar("dark", d - 0.134, d - 0.13, 0.03, 0.05); for (const k of N(max(2, round(b / 1)), (k) => k)) { const n = max(2, round(b / 1)), u = 0.2 + (b - 0.4) * k / (n - 1), y = rail(u); box("rail", u - 0.03, u + 0.03, d - 0.11, d - 0.08, max(0, y - 0.09), y + 0.02); box("rail", u - 0.05, u + 0.05, d - 0.16, d - 0.02, max(0, y - 0.09), max(0.01, y - 0.08)); }
  const m = 0.42, y = rail(m) + 0.02, w = d - 0.14, seat = y + 0.42, z = min(1, w / 0.43); soft("a", m - 0.13, m + 0.13, w - 0.12, w, y - 0.03, y + 0.3, 0.03); box("a", m - 0.05, m + 0.05, w - 0.1, w - 0.03, y + 0.28, seat); soft("a", m - 0.17, m + 0.17, 0, w - 0.08, y - 0.075, y - 0.045, 0.012); box("dark", m - 0.14, m + 0.14, 0.02, w - 0.14, y - 0.046, y - 0.042);
  soft("b", m - 0.23, m + 0.23, w - 0.43 * z, w - 0.02, seat, seat + 0.07, 0.025); soft("b", m - 0.21, m + 0.21, w - 0.05, w + 0.03, seat + 0.1, seat + 0.48, 0.03); for (const s of [-1, 1]) { f.pipe("a", [[m + s * 0.24, w + 0.01, seat + 0.16], [m + s * 0.27, w - 0.02, seat + 0.25], [m + s * 0.27, w - 0.36 * z, seat + 0.25]], [0.018, 0.02, 0.016], 8); soft("dark", m + s * 0.27 - 0.025, m + s * 0.27 + 0.025, w - 0.36 * z, w - 0.08, seat + 0.26, seat + 0.285, 0.008); }
  box("dark", m + 0.255, m + 0.285, w - 0.4 * z, w - 0.36 * z, seat + 0.25, seat + 0.28); box("knob", m + 0.262, m + 0.278, w - 0.41 * z, w - 0.4 * z, seat + 0.258, seat + 0.272);
});

export const drawings = () => ({
  /* Wheelchair that you push yourself in, seen from the front: large wheels with a ring for the hands, small wheels, foot plates, arms and handles at the back. */
  wheelchair: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 63, 103, 93), { B } = R;
    for (const s of [0, 1]) {
      const X = (u) => (s ? 63 - u : u), pipe = (c, p, r, n = 5) => R.pipe(c, p.map(([u, w, y]) => [X(u), w, y]), r, n), box = (c, u1, u2, ...r) => B(c, min(X(u1), X(u2)), max(X(u1), X(u2)), ...r);
      spoked(R, "dark", "rim", X(4.2), 72.6, 30.4, 30.4, 1.6, 8); R.pipe("rim", N(16, (k) => [X(0.9), 72.6 + 26 * cos(PI * k / 8), 30.4 + 26 * sin(PI * k / 8)]), 0.009, 4, true);
      solidWheel(R, "dark", X(11), 28, 9.5, 1.6); pipe("a", [[8.6, 28, 9.5], [8.6, 30, 20], [9, 32, 24]], 0.013); pipe("a", [[9, 84, 90], [9, 80, 50], [9, 79, 20]], 0.013); pipe("a", [[9, 96, 90.6], [9, 84, 90.6]], 0.011); pipe("dark", [[9, 103, 90.6], [9, 92, 90.6]], 0.016, 8);
      pipe("a", [[9, 79, 22], [9, 34, 22], [9, 32, 48], [9, 80, 48]], 0.013); pipe("a", [[9, 80, 70], [9, 44, 70], [9, 40, 66], [9, 40, 48]], 0.011); box("b", 6.4, 11.6, 44, 74, 70.6, 73.4); box("b", 9.6, 10.2, 42, 78, 50, 68); pipe("a", [[10, 33, 46], [11, 24, 40], [12, 14, 12]], 0.012); box("dark", 12, 29.5, 1, 18, 9.6, 11.2); pipe("a", [[9, 79, 24], [31.5, 60, 34], [54, 45, 46]], 0.011, 6);
    }
    R.soft("b", 10, 53, 34, 78, 47, 51.5, 0.015); R.loft("b", [[79, 51], [83.5, 88]].map(([w, y]) => [[9.6, w - 1.4, y], [53.4, w - 1.4, y], [53.4, w + 0.8, y], [9.6, w + 0.8, y]])); R.B("dark", 12, 51, 20, 21, 22, 30);
  }),
  /* Walker with four wheels: you walk behind it, so the handles with their brakes are at the back. A seat, a strap and a basket. */
  rollator: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 60, 65, 92);
    for (const s of [0, 1]) {
      const X = (u) => (s ? 60 - u : u), pipe = (c, p, r, n = 8) => R.pipe(c, p.map(([u, w, y]) => [X(u), w, y]), r, n); for (const w of [10, 55]) { solidWheel(R, "dark", X(3.5), w, 10, 1.8, 18); R.loft("a", [X(3.5) - 2, X(3.5) + 2].map((q) => N(10, (k) => [q, w + 5 * cos(PI * k / 5), 10 + 5 * sin(PI * k / 5)]))); }
      pipe("a", [[6.6, 10, 10], [6.8, 14, 24], [7, 36, 60], [7, 41, 70]], 0.016); pipe("a", [[6.6, 55, 10], [6.8, 52, 24], [7, 40, 62]], 0.016); pipe("a", [[7, 38, 60], [7, 45, 88], [7, 49, 90.4]], 0.012); pipe("dark", [[7, 47, 90.4], [7, 63.4, 90.4]], 0.017, 10); pipe("a", [[7, 50, 86], [7, 62, 85]], 0.006, 6); pipe("a", [[7, 15.6, 26], [7, 51, 26]], 0.009, 6); pipe("dark", [[7, 44, 86], [5, 38, 62], [6.4, 50, 22]], 0.003, 4);
    }
    R.soft("b", 9, 51, 20, 44, 60.5, 63, 0.01); R.pipe("a", [[7, 24, 40], [53, 24, 40]], 0.01, 6); R.pipe("b", [[7, 41, 82], [16, 35, 83], [44, 35, 83], [53, 41, 82]], 0.014, 8);
    const net = [[[12, 16, 32], [48, 16, 32], [48, 40, 32], [12, 40, 32]], [[10, 14, 52], [50, 14, 52], [50, 42, 52], [10, 42, 52]]]; R.sheet("net", [net[0], ...N(4, (k) => [net[0][k], net[0][(k + 1) % 4], net[1][(k + 1) % 4], net[1][k]])]); R.pipe("a", net[1], 0.006, 5, true);
  }),
  /* Ramp over a step, the low end in front: two halves with a joint in the middle, edges at the sides and rough strips. Depth and height give the slope. */
  accessRamp: model((f, b, d, h) => {
    const e = 0.035, t = 0.012, lip = min(0.12, d * 0.1), top = h - e, y = (w) => t + (top - t) * min(1, w / (d - lip)), n = max(4, round(d / 0.12)), slab = (c, u1, u2, w1, w2, up, down) => f.loft(c, [u1, u2].map((u) => [[u, w1, max(0, y(w1) - down)], [u, w1, y(w1) + up], [u, w2, y(w2) + up], [u, w2, max(0, y(w2) - down)]])), m = (d - lip) / 2;
    slab("a", 0, b, 0, m - 0.003, 0, 0.03); slab("a", 0, b, m + 0.003, d - lip, 0, 0.03); f.box("a", 0, b, d - lip, d, top - t, top); for (const u of [0, b - 0.012]) { slab("a", u, u + 0.012, 0.05, m - 0.004, e, 0.03); slab("a", u, u + 0.012, m + 0.004, d - lip, e, 0.03); } slab("a", b / 2 - 0.004, b / 2 + 0.004, 0.02, d - lip, 0.003, 0.02);
    for (const k of N(n, (k) => (d - lip) * (k + 0.5) / n)) for (const [p, q] of [[0.03, b / 2 - 0.02], [b / 2 + 0.02, b - 0.03]]) if (Math.abs(k - m) > 0.03) slab("b", p, q, k - 0.028, k + 0.028, 0.002, 0.001); for (const u of [0.03, b - 0.07]) slab("a", u, u + 0.04, m * 0.3, d - lip - 0.02, 0, min(0.05, h * 0.3));
  }),
  stairLiftRight: stairLift(false),
  stairLiftLeft: stairLift(true),
  /* Shower stool: a moulded seat that is a little hollow, slots for the water and four legs with rubber feet. */
  showerStool: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 46, 42, 46), O = (i, y, dip = 0) => N(24, (k) => { const e = (v) => Math.sign(v) * Math.abs(v) ** 0.6, v = PI * k / 12; return [23 + (21.5 - i) * e(cos(v)), 21 - (19 - i) * e(sin(v)), y + dip * Math.abs(cos(v)) ** 2]; }); R.loft("a", [O(2, 40.6), O(0, 42), O(0, 44, 1), O(1.6, 44.8, 1.2), O(7, 43.8, 0.8), O(16, 43.2)]);
    for (const k of N(5, (k) => k - 2)) R.B("b", 23 + k * 3.4 - 0.6, 23 + k * 3.4 + 0.6, 15, 27, 43, 43.7); for (const s of [-1, 1]) for (const q of [-1, 1]) { const at = (t, y) => [23 + s * t, 21 + q * (t - 2), y]; R.pipe("metal", [at(14, 41), at(17, 28), at(20.4, 5)], 0.0125, 8); R.ring("b", ...at(20.6, 0).slice(0, 2), [[2.4, 0], [1.9, 6]], 10); }
  }),
  /* Grab rail: a steel bar that stands out from the wall on two plates. */
  grabRail: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 45, 8.2, 3.2), r = min(0.0135, h * 0.42); for (const u of [0, 40]) R.soft("b", u, u + 5, 7.3, 8.2, 0, 3.2, 0.006); f.pipe("a", [[2.5, 7.6], [2.5, 3.4], [3, 2.2], [4, 1.6], [5.4, 1.36], [39.6, 1.36], [41, 1.6], [42, 2.2], [42.5, 3.4], [42.5, 7.6]].map(([u, w]) => R.P(u, w, 1.6)), r, 10);
  }),
  /* Hospital bed: a mattress in two parts with the back raised, boards at both ends, rails on the sides and four castors with brakes. */
  hospitalBed: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 102, 224, 100), B = R.B, back = (w) => 52 + max(0, w - 118) * 0.36, slab = (c, u1, u2, w1, w2, y, t) => R.loft(c, [w1, w2].map((w) => [[u1, w, back(w) + y], [u2, w, back(w) + y], [u2, w, back(w) + y + t], [u1, w, back(w) + y + t]])); B("wood", 2, 100, 0.5, 3.4, 34, 82); B("wood", 2, 100, 220.6, 224, 34, 100); for (const w of [3.4, 219.8]) B("b", 8, 94, w, w + 0.8, 44, 72);
    for (const u of [8, 90]) { B("b", u, u + 4, 3, 221, 36, 42); for (const w of [18, 206]) { B("b", u, u + 4, w - 2, w + 2, 14, 37); for (const q of [-2.4, 0.8]) R.roll("dark", u + 2 + q, u + 3.6 + q, w, 7, 7, 16); } } for (const w of [40, 180]) B("b", 12, 90, w - 3, w + 3, 24, 30); for (const s of [0, 1]) R.pipe("b", [[24 + 54 * s, 40, 28], [24 + 54 * s, 112, 40]], 0.022, 6);
    slab("b", 8, 94, 4, 118, -7, 4); slab("b", 8, 94, 118, 214, -7, 4); slab("a", 7, 95, 4, 118, -3, 13); slab("a", 7, 95, 118, 214, -3, 13); R.loft("white", [[190, 0], [193, 4], [208, 4], [212, 0]].map(([w, t]) => [[24, w, back(w) + 9], [78, w, back(w) + 9], [76, w, back(w) + 11 + t * 1.6], [26, w, back(w) + 11 + t * 1.6]]));
    for (const u of [1.6, 100.4]) { for (const y of [62, 72, 82]) R.pipe("b", [[u, 62, y], [u, 168, y]], 0.012, 6); for (const w of [62, 97, 133, 168]) R.pipe("b", [[u, w, 40], [u, w, 83]], 0.012, 6); } B("dark", 45, 57, 0, 1, 40, 46);
  }),
  /* Patient lift on wheels: two legs that go in under a bed, a mast, an arm that an electric piston lifts, and a bar with four hooks for the sling. */
  patientLift: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 64, 122, 180), B = R.B; for (const s of [-1, 1]) { R.pipe("a", [[32 + s * 29.4, 8, 9], [32 + s * 29.4, 92, 9], [32 + s * 14, 104, 9], [32, 104, 9]], 0.022, 8); for (const [w, r] of [[5, 4], [98, 5]]) R.roll("dark", 32 + s * 30 - 2, 32 + s * 30 + 2, w + (r - 4), r, r, 14); R.pipe("b", [[32 + s * 3, 106, 88], [32 + s * 16, 118, 98], [32 + s * 16, 120, 108]], 0.013, 8); R.pipe("b", [[32, 118, 98], [32 + s * 16, 118, 98]], 0.011, 6); }
    B("a", 28, 36, 100, 108, 8, 134); R.loft("a", [29, 35].map((u) => [[u, 108, 130], [u, 108, 139], [u, 32, 180], [u, 28, 176]])); B("b", 25, 39, 107, 114, 52, 84); R.pipe("b", [[32, 98, 62], [32, 85, 104]], 0.03, 10); R.pipe("metal", [[32, 86, 102], [32, 71, 150]], 0.014, 8); B("b", 29.5, 34.5, 96, 101, 58, 66); R.pipe("metal", [[32, 31, 175], [32, 31, 160]], 0.012, 8);
    R.pipe("a", [[8, 31, 150], [14, 31, 157], [32, 31, 160], [50, 31, 157], [56, 31, 150]], 0.016, 8); for (const u of [8, 56]) for (const q of [-1, 1]) R.pipe("a", [[u, 31, 150], [u, 31 + q * 9, 146], [u, 31 + q * 10, 151]], 0.008, 6);
  }),
  /* Home elevator without a shaft: a cabin with windows and a half-height door that runs between two posts from the floor to the ceiling. */
  homeElevator: model((f, b, d, h) => {
    const p = min(0.09, b * 0.09), u1 = p + 0.005, u2 = b - u1, w = d * 0.5, t = 0.03, y0 = 0.05, y1 = min(1.1, h * 0.46), y2 = h * 0.83, k = 0.035, m = (u1 + u2) / 2;
    for (const u of [0, b - p]) { f.box("steel", u, u + p, w - 0.06, w + 0.06, 0, h); f.box("dark", u ? u - 0.004 : u + p, u ? u : u + p + 0.004, w - 0.02, w + 0.02, 0, h); }
    f.soft("a", u1, u2, 0, d, 0, y0, 0.012); f.box("b", u1 + t, u2 - t, 0.02, d - t, y0, y0 + 0.006); f.soft("a", u1, u2, 0, d, y2, h * 0.985, 0.05); f.box("glow", m - 0.18, m + 0.18, w - 0.1, w + 0.1, y2 - 0.004, y2);
    f.box("a", u1, u2, d - t, d, y0, y1); f.box("glass", u1 + k, u2 - k, d - t * 0.6, d - t * 0.4, y1, y2); for (const u of [u1, u2 - t]) { f.box("a", u, u + t, k, d - t, y0, y1); f.box("glass", u + t * 0.4, u + t * 0.6, k, d - k, y1, y2); for (const v of [0, d - k]) f.box("a", u, u + k * (u === u1 ? 1 : 0.86), v, v + k, y0, y2); }
    f.box("a", u1 + k, u2 - k, 0.008, 0.03, y0 + 0.006, y1); f.box("b", u1 + k + 0.03, u2 - k - 0.03, 0.004, 0.009, y0 + 0.06, y1 - 0.06); f.box("steel", u2 - k - 0.09, u2 - k - 0.07, -0.02, 0.006, y1 * 0.62, y1 * 0.86); for (const y of [0.62, 0.84]) f.box("steel", u2 - k - 0.09, u2 - k - 0.07, -0.02, 0.008, y1 * y, y1 * (y + 0.02));
    f.pipe("steel", [[u1 + t, d * 0.3, y1 * 0.88], [u1 + t + 0.05, d * 0.34, y1 * 0.88], [u1 + t + 0.05, d * 0.8, y1 * 0.88], [u1 + t, d * 0.84, y1 * 0.88]], 0.014, 8); f.box("steel", u2 - t - 0.02, u2 - t, w - 0.06, w + 0.06, y1 * 0.96, y1 * 0.96 + 0.26); for (const v of [0, 1, 2]) f.box(v ? "glow" : "stop", u2 - t - 0.026, u2 - t - 0.02, w - 0.018, w + 0.018, y1 * 0.96 + 0.03 + 0.075 * v, y1 * 0.96 + 0.066 + 0.075 * v);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  wheelchair: {"group":"Other","m":[63,103,93],"f":["#8f959c","#2f3a48"],"modeKey":"floor","pal":{"dark":"#1f2023","rim":"#b9bec3"},"template":"wheelchair"},
  rollator: {"group":"Other","m":[60,65,92],"f":["#a5abb1","#2b2d31"],"modeKey":"floor","pal":{"dark":"#1f2023","net":"#5a6068"},"template":"rollator"},
  accessRamp: {"group":"Other","m":[73,183,15],"f":["#b9bec3","#4a4d52"],"modeKey":"floor","template":"accessRamp"},
  stairLiftRight: {"group":"Other","m":[300,65,290],"f":["#e6e4dd","#7b6a58"],"modeKey":"floor","pal":{"rail":"#b9bec3","dark":"#2b2d31","knob":"#c8483a"},"template":"stairLiftRight"},
  stairLiftLeft: {"group":"Other","m":[300,65,290],"f":["#e6e4dd","#7b6a58"],"modeKey":"floor","pal":{"rail":"#b9bec3","dark":"#2b2d31","knob":"#c8483a"},"template":"stairLiftLeft"},
  showerStool: {"group":"Other","m":[46,42,46],"f":["#f2f3f1","#7f8a90"],"modeKey":"floor","pal":{"metal":"#b9bec3"},"template":"showerStool"},
  grabRail: {"group":"Other","m":[45,8.2,3.2],"f":["#c3c7cb","#a9aeb4"],"modeKey":"floor","mount":"wall","up":90,"template":"grabRail"},
  hospitalBed: {"group":"Other","m":[102,224,100],"f":["#dfe7ea","#a9b2b8"],"modeKey":"floor","pal":{"wood":"#c9a271","dark":"#33363a","white":"#f6f7f6"},"template":"hospitalBed"},
  patientLift: {"group":"Other","m":[64,122,180],"f":["#e9ecee","#3f6f8a"],"modeKey":"floor","pal":{"dark":"#33363a","metal":"#b9bec3"},"template":"patientLift"},
  homeElevator: {"group":"Other","m":[105,76.5,239],"f":["#eceae4","#9a9f9d"],"modeKey":"floor","pal":{"steel":"#b9bec3","dark":"#2b2d31","glow":"#f4e8c8","stop":"#c8483a"},"template":"homeElevator"},
};
