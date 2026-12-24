/* Catalogue drawings: a jetty and small boats without an engine. */
import { N, model, disc, curve } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  /* Sea kayak on the ground: a slender hull with raised ends, a cockpit with a seat, two round hatches and lines on the deck. The bow is to the left. */
  kayak: model((f, b, d, h) => {
    const m = d / 2, Y = h / 0.4, S = curve([[0, 0.012, 0.36, 0.4], [0.05, 0.07, 0.19, 0.37], [0.14, 0.3, 0.06, 0.335], [0.28, 0.72, 0.008, 0.335], [0.42, 0.97, 0, 0.35], [0.54, 1, 0, 0.33], [0.68, 0.85, 0.004, 0.29], [0.82, 0.48, 0.03, 0.28], [0.93, 0.13, 0.12, 0.295], [1, 0.012, 0.29, 0.32]], 2), at = (k) => { const x = max(0, S.findIndex((s) => s[0] >= k) - 1), [p, q] = [S[x], S[x + 1]], v = (k - p[0]) / (q[0] - p[0]); return p.map((a, i) => a + (q[i] - a) * v); };
    const half = (s) => s[1] * m, seam = (s) => s[2] + (s[3] - s[2]) * 0.6, low = (s) => [[-1, seam(s)], [-0.88, s[2] + (s[3] - s[2]) * 0.22], [-0.4, s[2]], [0.4, s[2]], [0.88, s[2] + (s[3] - s[2]) * 0.22], [1, seam(s)]], up = (s) => [[1, seam(s)], [0.6, s[3] - (s[3] - s[2]) * 0.1], [0, s[3]], [-0.6, s[3] - (s[3] - s[2]) * 0.1], [-1, seam(s)]], pt = (s, [x, y]) => [s[0] * b, m + x * half(s), y * Y];
    for (const [c, l] of [["b", low], ["a", up]]) f.sheet(c, S.slice(1).flatMap((s, k) => { const [p, q] = [l(S[k]), l(s)]; return N(p.length - 1, (j) => [pt(S[k], p[j]), pt(S[k], p[j + 1]), pt(s, q[j + 1]), pt(s, q[j])]); }), [0]);
    const top = (k, x = 0) => { const s = at(k); return (s[3] - (s[3] - s[2]) * 0.1 * min(1, Math.abs(x) / 0.6)) * Y; }, C = 0.5, L = 0.42 / b, oval = (r, e) => N(20, (k) => { const g = PI * k / 10, u = C + L * r * cos(g); return [u * b, m + 0.21 * d / 0.6 * r * sin(g), top(u, 0.5) + e]; }); f.sheet("dark", [oval(1, 0.012)], [0]); f.pipe("dark", oval(1, 0.02), 0.014, 5, true); f.plump("dark", (C + L * 0.45) * b, (C + L * 0.62) * b, m - 0.13, m + 0.13, top(C) - 0.05, min(h, top(C) + 0.055), 0.015);
    for (const k of [0.27, 0.74]) { const s = at(k), r = min(0.12, half(s) * 0.72), y = s[3] * Y; f.rings("dark", [[k * b, m, r, r, y - 0.02], [k * b, m, r, r, min(h, y + 0.012)], [k * b, m, r * 0.8, r * 0.8, min(h, y + 0.018)]], 14); }
    const cord = (l) => f.pipe("line", l.map(([k, x]) => [k * b, m + x * half(at(k)), top(k, x) + 0.004]), 0.004, 4); cord([[0.33, -0.55], [0.38, 0.5]]); cord([[0.33, 0.55], [0.38, -0.5]]); cord([[0.63, -0.5], [0.68, 0.5]]); cord([[0.63, 0.5], [0.68, -0.5]]); for (const e of [-1, 1]) cord([[0.1, e * 0.6], [0.2, e * 0.72], [0.33, e * 0.72]]); for (const k of [0.035, 0.965]) f.pipe("line", [[k * b, m - 0.04, top(k) - 0.005], [k * b, m + 0.04, top(k) - 0.005]], 0.009, 5);
  }),
  /* Open canoe: two raised ends, two seats, a yoke in the middle and a rail along the edge. */
  canoe: model((f, b, d, h) => {
    const m = d / 2, Y = h / 0.546, n = 14, M = 5, sec = (k) => { const x = 2 * k - 1, a = Math.abs(x), wide = max(0.012, (1 - a ** 2.3) ** 0.9), y1 = 0.02 * a + 0.16 * max(0, a - 0.86) / 0.14 * a, y2 = 0.343 + 0.203 * a ** 3.2, keel = a > 0.99 ? y1 + 0.02 : y1; return { u: k * b, wide, y1: keel - 0.02 * a, y2 }; }, K = N(n + 1, (i) => 0.5 - 0.5 * cos(PI * i / n)), pt = (s, j) => { const g = j / M, x = Math.abs(g) < 1e-9 ? 0 : Math.sign(g) * min(1, Math.abs(g) ** 0.45 * 1.0), v = Math.abs(g) ** 2.2; return [s.u, m + x * s.wide * (m - 0.012), (s.y1 + (s.y2 - s.y1) * v) * Y]; };
    f.sheet("a", K.slice(1).flatMap((k, i) => { const [s, t] = [sec(K[i]), sec(k)]; return N(2 * M, (j) => j - M).map((j) => [pt(s, j), pt(s, j + 1), pt(t, j + 1), pt(t, j)]); }), [0]);
    for (const e of [-1, 1]) f.pipe("b", K.map((k) => { const s = sec(k); return [min(b - 0.004, max(0.004, s.u)), m + e * (s.wide * (m - 0.012)), min(h - 0.012, s.y2 * Y - 0.004)]; }), 0.012, 5); const w = (k) => sec(k).wide * (m - 0.012), y = (k) => sec(k).y2 * Y;
    for (const [k, l] of [[0.24, 0.24], [0.76, 0.22]]) { const v = w(k) * 0.93; for (const e of [-1, 1]) f.box("b", k * b + e * l / 2 - 0.015, k * b + e * l / 2 + 0.015, m - v, m + v, y(k) - 0.09, y(k) - 0.065); f.box("seat", k * b - l / 2, k * b + l / 2, m - v * 0.72, m + v * 0.72, y(k) - 0.068, y(k) - 0.058); }
    f.loft("b", [0, 0.022].map((o) => [[0.5, -1], [0.515, -0.4], [0.525, 0], [0.515, 0.4], [0.5, 1], [0.488, 1], [0.488, 0.4], [0.5, 0], [0.488, -0.4], [0.488, -1]].map(([k, x]) => [k * b, m + x * w(0.5) * 0.97, y(0.5) - 0.04 + o]))); f.box("b", 0.63 * b, 0.63 * b + 0.05, m - w(0.63) * 0.95, m + w(0.63) * 0.95, y(0.63) - 0.04, y(0.63) - 0.018);
    for (const e of [0, 1]) { const k = (v) => (e ? 1 - v : v) * b; f.sheet("b", [[[k(0.002), m, h - 0.004], [k(0.06), m - w(0.06), y(0.06)], [k(0.06), m + w(0.06), y(0.06)]]], [0, 1]); }
  }),
  /* Floating jetty: boards along its length on a frame with floats, and iron rings to tie a boat to. */
  jetty: model((f, b, d, h) => {
    const n = min(40, max(4, round(b / 0.125))), s = b / n, y = h - 0.028, g = 0.045; for (const k of N(n, (k) => k * s)) f.box("a", k + 0.004, k + s - 0.004, 0, d, y, h); for (const u of [0.01, b - g - 0.01]) f.box("b", u, u + g, 0.01, d - 0.01, y - 0.145, y); const c = max(2, round(d / 1.2)); for (const k of N(c + 1, (k) => 0.012 + k * (d - 0.07) / c)) f.box("b", g, b - g, k, k + g, y - 0.145, y);
    const p = min(6, max(2, round(d / 2))), l = d / p; for (const k of N(p, (k) => k * l)) for (const u of [0.1, b - 0.1 - min(0.55, b * 0.32)]) f.soft("float", u, u + min(0.55, b * 0.32), k + l * 0.1, k + l * 0.9, 0, y - 0.1, 0.05);
    for (const u of [0.09, b - 0.09]) for (const w of [0.35, d - 0.35]) { f.box("metal", u - 0.035, u + 0.035, w - 0.05, w + 0.05, h - 0.004, h + 0.003); f.pipe("metal", N(10, (k) => [u + 0.05 * cos(PI * k / 5), w + 0.05 * sin(PI * k / 5), h + 0.009]), 0.006, 4, true); }
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  kayak: {"group":"Outdoor","m":[430,60,40],"f":["#d97a2b","#f1efe8"],"modeKey":"floor","pal":{"dark":"#1f2124","line":"#2f3236"},"template":"kayak"},
  canoe: {"group":"Outdoor","m":[480,90,54.6],"f":["#3f6b4f","#a57f55"],"modeKey":"floor","pal":{"seat":"#d9c08f"},"template":"canoe"},
  jetty: {"group":"Outdoor","m":[240,600,42],"f":["#b59a6a","#8a6a48"],"modeKey":"floor","pal":{"float":"#3f4347","metal":"#a9afb4"},"template":"jetty"},
};
