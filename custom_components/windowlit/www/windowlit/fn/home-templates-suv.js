/* Catalogue drawings: a large car, on its own because it is large. */
import { N, model, disc } from "./home-templates-base.js";

const { PI, sin, cos, min, max } = Math;

export const drawings = () => ({
  /* Large family car (SUV) with windows, lamps, mirrors, roof rails and five-spoke wheels. The nose points to the left. */
  suvCar: model((f, b, d, h) => {
    const L = 4.63, P = (u, v, y) => [v * b / L, d / 2 - u * d / 1.98, y * h / 1.75], S = (l) => (v) => { for (let k = 0; k + 1 < l.length; k++) { const [p, a] = l[k], [q, e] = l[k + 1]; if (v <= q) { let t = max(0, (v - p) / (q - p)); t = t * t * (3 - 2 * t); return a + (e - a) * t; } } return l[l.length - 1][1]; };
    const roof = S([[0, .76], [.12, .88], [.55, .97], [1.12, 1.03], [1.55, 1.38], [1.98, 1.66], [2.35, 1.71], [3.3, 1.68], [3.85, 1.58], [4.25, 1.36], [4.5, 1.14], [L, 1.06]]), waist = S([[0, .84], [1.15, 1], [3.2, 1.06], [4.05, 1.2], [4.4, 1.12], [L, 1.06]]), low = S([[0, .44], [.35, .36], [4.33, .36], [L, .46]]), half = S([[0, .74], [.18, .9], [.5, .95], [4.2, .95], [L, .88]]), belt = (v) => min(waist(v), roof(v));
    const cut = (v) => { const w = half(v), a = low(v), z = belt(v), g = max(0, roof(v) - z), t = S([[0, 0], [1, 1]])(min(1, g / .2)), e = .12 + .12 * min(1, min(v, L - v) / .6), i = .95 * w - g * .255, o = min(.758 * w, i - .03), H = [[.88 * w, z + .018], [.5 * w, z + .035]], G = [[i, z + g * .85], [o, roof(v)]]; return { t, p: [[.86 * w, a], [w, a + e], [w, max(a + e + .02, z - .17)], [.95 * w, z], ...H.map((q, k) => q.map((x, j) => x + (G[k][j] - x) * t))] }; };
    const V = [0, .05, .18, .55, 1.12, 1.3, 1.55, 1.98, 2.45, 3.2, 3.85, 4.05, 4.22, 4.35, 4.5, 4.58, L], C = V.map(cut), F = {}, put = (c, ...q) => (F[c] ||= []).push(q); const side = (v, y) => { const p = cut(v).p; for (let k = 0; k + 1 < p.length; k++) if (y <= p[k + 1][1]) return p[k][0] + (p[k + 1][0] - p[k][0]) * max(0, (y - p[k][1]) / (p[k + 1][1] - p[k][1] || 1)); return p[p.length - 1][0]; };
    for (let k = 0; k + 1 < V.length; k++) {
      const m = (V[k] + V[k + 1]) / 2, A = C[k].p, B = C[k + 1].p, glazed = min(C[k].t, C[k + 1].t) > .6, slope = (m > 1.12 && m < 1.98) || (m > 3.85 && m < 4.5);
      for (let j = 0; j < 5; j++) { const c = j < 1 ? "b" : m > 4.5 && j > 1 && j < 4 ? "tail" : j === 3 && glazed && m > 1.3 && m < 4.22 ? "pane" : "a"; for (const s of [-1, 1]) put(c, P(s * A[j][0], V[k], A[j][1]), P(s * A[j + 1][0], V[k], A[j + 1][1]), P(s * B[j + 1][0], V[k + 1], B[j + 1][1]), P(s * B[j][0], V[k + 1], B[j][1])); }
      for (const [j, c] of [[5, slope ? "pane" : "a"], [0, "b"]]) put(c, P(-A[j][0], V[k], A[j][1]), P(A[j][0], V[k], A[j][1]), P(B[j][0], V[k + 1], B[j][1]), P(-B[j][0], V[k + 1], B[j][1]));
    }
    for (const k of [0, V.length - 1]) put("a", ...C[k].p.map(([u, y]) => P(u, V[k], y)), ...C[k].p.slice().reverse().map(([u, y]) => P(-u, V[k], y)));
    const plate = (c, back, pts, both, o = .006) => { for (const s of both ? [-1, 1] : [1]) put(c, ...pts.map(([u, y]) => P(s * u, back ? L + o : -o, y))); }; plate("b", 0, [[-.36, .56], [.36, .56], [.38, .75], [-.38, .75]]); plate("b", 0, [[-.42, .46], [.42, .46], [.4, .53], [-.4, .53]]); plate("head", 0, [[.4, .665], [.69, .69], [.7, .745], [.42, .755]], 1); plate("tail", 1, [[.6, .8], [.86, .8], [.85, 1.03], [.64, 1.04]], 1); plate("b", 1, [[-.8, .465], [.8, .465], [.84, .58], [-.84, .58]]); for (const e of [0, 1]) plate("head", e, e ? [[-.26, .72], [.26, .72], [.26, .83], [-.26, .83]] : [[-.26, .5], [.26, .5], [.26, .61], [-.26, .61]], 0, .012);
    for (const s of [-1, 1]) { for (const v of [2.41, 3.5]) put("b", ...[[v, .01], [v + .08, .01], [v + .08, .8], [v, .8]].map(([x, k]) => { const y = belt(x) + k * (roof(x) - belt(x)) * .95; return P(s * (side(x, y) + .008), x, y); })); for (const v of [1.4, 2.455, 3.42]) put("b", ...[[v - .006, .25], [v + .006, .25], [v + .006, 1], [v - .006, 1]].map(([x, k]) => { const y = k < 1 ? low(x) + k : belt(x) - .02; return P(s * (side(x, y) + .005), x, y); })); }
    for (const [c, q] of Object.entries(F)) f.sheet(c, q);
    for (const s of [-1, 1]) {
      f.pipe("rim", [2.05, 2.8, 3.55, 3.85].map((v) => P(s * .625, v, roof(v) + .02)), .018, 4); const M = P(s * .92, 1.5, belt(1.43) + .06), e = [.065 * b / L, .07 * d / 1.98, .06 * h / 1.75]; f.box("a", M[0] - e[0], M[0] + e[0], M[1] - e[1], M[1] + e[1], M[2] - e[2], M[2] + e[2]);
      for (const v of [.92, 3.694]) { const [u, , y] = P(0, v, .37), r = .37 * h / 1.75, W = (x) => P(s * x, 0, 0)[1]; disc(f, "b", u, W(.74), W(.945), y, r, 16); disc(f, "rim", u, W(.945), W(.955), y, r * .66, 14); for (const k of N(5, (k) => 2 * PI * k / 5 + .2)) f.sheet("b", [[[.2, k + .12], [.58, k], [.58, k + .85], [.2, k + .73]].map(([q, a]) => [u + q * r * cos(a), W(.957), y + q * r * sin(a)])]); }
    }
  }),
});

/* Copied from catalog.json by: node tests/check-catalogue.mjs --write */
export const rows = {
  suvCar: {"group":"Outdoor","m":[463,198,175],"f":["#4a4e55","#1f2023"],"modeKey":"floor","template":"suvCar","pal":{"pane":"#26303a","head":"#e8ebee","tail":"#8f2a2a","rim":"#aeb3b9"},"linking":"device_tracker"},
};
