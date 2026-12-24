/* Catalogue drawings: what stands high up on a house or a mast. */
import { N, model } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  /* Satellite dish on a wall bracket: it looks out from the wall and a little upwards, with its receiver on an arm in front. */
  satelliteDish: model((f, b, d, h) => {
    const u = b / 2, y = h / 2, R = y * 0.95, c = h - R, w0 = d * 0.66, dep = d * 0.17, lean = d * 0.2, at = (k, j) => { const g = 2 * PI * j / 24, r = k / 4; return [u + u * r * cos(g), w0 - dep * r * r + lean * r * sin(g), c + R * r * sin(g)]; }; f.sheet("a", N(4, (k) => k).flatMap((k) => N(24, (j) => (k ? [at(k, j), at(k, j + 1), at(k + 1, j + 1), at(k + 1, j)] : [at(0, 0), at(1, j), at(1, j + 1)]))), [0, 1]); f.pipe("a", N(24, (j) => at(3.97, j)), 0.007, 4, true);
    f.box("b", u - 0.07, u + 0.07, d - 0.012, d, y - 0.13, y + 0.13); f.pipe("b", [[u, d - 0.01, y - 0.05], [u, d - 0.07, y - 0.05], [u, d - 0.07, y + 0.12]], 0.02, 8); f.loft("b", [u - 0.05, u + 0.05].map((v) => [[v, w0 - 0.006, c - 0.05], [v, d - 0.05, c - 0.05], [v, d - 0.05, c + 0.05], [v, w0 + 0.024, c + 0.05]]));
    f.pipe("b", [[u, w0 + 0.05, c - 0.04], [u, w0 + 0.035 - dep * 0.25 - lean * 0.5, c - R * 0.5], [u, w0 + 0.05 - dep - lean, 0.012], [u, w0 - 0.03 - dep - lean, 0.012], [u, d * 0.1, y * 0.34]], 0.011, 6); f.pipe("lens", [[u, d * 0.16, y * 0.46], [u, d * 0.07, y * 0.3]], 0.026, 10); f.box("b", u - 0.02, u + 0.02, 0, d * 0.13, y * 0.18, y * 0.36);
  }),
  /* Aerial for television on a mast that is fixed to the wall: a long bar with many short rods, and a grid behind them. It points away from the wall. */
  tvAntenna: model((f, b, d, h) => {
    const u = b / 2, y = h - 0.17, n = 13, W = d - 0.1, w = W - 0.06; f.pipe("b", [[u, w, 0], [u, w, h]], 0.019, 8); f.box("a", u - 0.009, u + 0.009, 0, W - 0.03, y - 0.009, y + 0.009); for (const k of N(n, (k) => k)) { const v = 0.01 + (W - 0.24) * k / (n - 1), l = b * (0.24 + 0.1 * k / n); for (const e of [-1, 1]) f.pipe("a", [[u - l, v, y + e * 0.022], [u + l, v, y + e * 0.022]], 0.004, 4); f.box("dark", u - 0.012, u + 0.012, v - 0.008, v + 0.008, y - 0.028, y + 0.028); }
    f.box("dark", u - 0.045, u + 0.045, W - 0.2, W - 0.13, y - 0.035, y + 0.02); for (const e of [-1, 1]) { for (const [v, z] of [[0.03, 0.04], [0.005, 0.09], [0.018, 0.14]]) f.pipe("a", [[0.004, W - v, y + e * z], [b - 0.004, W - v, y + e * z]], 0.004, 4); for (const x of [0.12, 0.5, 0.88]) f.pipe("a", [[b * x, W - 0.034, y + e * 0.02], [b * x, W - 0.004, y + e * 0.09], [b * x, W - 0.018, y + e * 0.145]], 0.004, 4); }
    f.box("b", u - 0.03, u + 0.03, w - 0.03, w + 0.03, y - 0.035, y + 0.035); f.pipe("dark", [[u, W - 0.165, y - 0.03], [u + 0.012, w - 0.03, y - 0.14], [u + 0.026, w, y - 0.3], [u + 0.024, w, 0.04]], 0.004, 4);
    for (const v of [h * 0.1, h * 0.55]) { f.box("b", u - 0.06, u + 0.06, d - 0.006, d, v - 0.05, v + 0.05); f.box("b", u - 0.015, u + 0.015, w, d - 0.005, v - 0.015, v + 0.015); f.box("b", u - 0.03, u + 0.03, w - 0.026, w + 0.026, v - 0.02, v + 0.02); }
  }),
  /* Small wind turbine on a tapered mast: three blades, one of them straight up. The width is what the three blades fill, 0.866 of the diameter of the rotor. */
  homeWindTurbine: model((f, b, d, h) => {
    const u = b / 2, R = min(b / 2 / cos(PI / 6), h * 0.45), y = h - R, w = 0.2, k = min(1.2, R / 1.86), m = max(d * 0.5, w + 0.3), foot = min(d / 2, 0.36); f.rings("base", [[u, m, foot, foot, 0], [u, m, foot, foot, 0.06]], 16); f.rings("a", [[u, m, 0.16 * k, 0.16 * k, 0.06], [u, m, 0.14 * k, 0.14 * k, h * 0.3], [u, m, 0.075 * k, 0.075 * k, y - 0.1 * k]], 16); f.rings("base", [[u, m, foot * 0.8, foot * 0.8, 0.06], [u, m, foot * 0.8, foot * 0.8, 0.09]], 16);
    f.loft("b", [[0.03, 0.1], [0.1, 0.16], [0.4, 0.17], [0.72, 0.13], [1, 0.05]].map(([v, r]) => N(14, (j) => [u + r * k * cos(PI * j / 7), w + 0.06 + v * (d - w - 0.06), y + r * k * sin(PI * j / 7)]))); f.loft("b", [[0, 0.012], [0.05, 0.08], [w, 0.125]].map(([v, r]) => N(14, (j) => [u + r * k * cos(PI * j / 7), v, y + r * k * sin(PI * j / 7)])));
    for (const g of [PI / 2, PI * 7 / 6, PI * 11 / 6]) { const [c, s] = [cos(g), sin(g)]; f.loft("a", [[0.05, 0.05, 0.05, 0.03], [0.16, 0.13, 0.075, 0.026], [0.4, 0.105, 0.035, 0.018], [0.75, 0.075, 0.014, 0.011], [0.97, 0.05, 0.004, 0.006], [1, 0.022, 0.002, 0.004]].map(([r, l, t, e]) => [[-l * 0.35, -t], [0, -t * 0.5 - e], [l * 0.65, t - e * 0.5], [l * 0.65, t + e * 0.5], [0, e], [-l * 0.35, -t + e]].map(([x, z]) => [u + r * R * c - x * k * s, 0.13 + z * k, y + r * R * s + x * k * c]))); }
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  satelliteDish: {"group":"Outdoor","m":[73,60,80],"f":["#c9cdd0","#6b7176"],"modeKey":"floor","mount":"wall","up":220,"pal":{"lens":"#e6e8e9"},"template":"satelliteDish"},
  tvAntenna: {"group":"Outdoor","m":[50,90,150],"f":["#c3c7cb","#8f959c"],"modeKey":"floor","mount":"wall","up":300,"pal":{"dark":"#26282b"},"template":"tvAntenna"},
  homeWindTurbine: {"group":"Outdoor","m":[322,150,1200],"f":["#eceeee","#b9bec3"],"modeKey":"floor","pal":{"base":"#9b9c98"},"template":"homeWindTurbine"},
};
