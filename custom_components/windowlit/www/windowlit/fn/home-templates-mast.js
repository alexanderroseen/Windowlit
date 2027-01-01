/* Catalogue drawings: what stands high up on a house or a mast. */
import { N, model, disc, wheel } from "./home-templates-base.js";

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
    const u = b / 2, y = h - 0.17, n = 13, W = d - 0.1, w = W - 0.06; f.pipe("b", [[u, w, 0], [u, w, h]], 0.019, 8); f.box("a", u - 0.009, u + 0.009, 0, W - 0.034, y - 0.009, y + 0.009); for (const k of N(n, (k) => k)) { const v = 0.01 + (W - 0.24) * k / (n - 1), l = b * (0.24 + 0.1 * k / n); for (const e of [-1, 1]) f.pipe("a", [[u - l, v, y + e * 0.022], [u + l, v, y + e * 0.022]], 0.004, 4); f.box("dark", u - 0.012, u + 0.012, v - 0.008, v + 0.008, y - 0.028, y + 0.028); }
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
  /* Solar water heater: glass tubes that lean up to a lying tank, a small tank for cold water above it, all on a stand of its own. The width decides how many tubes. */
  solarWaterHeater: model((f, b, d, h) => {
    const r = min(d * .119, h * .157), y = h * .741 - r, w = d - r, n = max(4, round(b * .9 / .085)), g = b * .05, q = .023, A = [.05, h * .045], B = [w - r * .72, y - r * .35], P = (t, up = 0) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t + up];
    wheel(f, "a", .02, b - .02, w, y, r, r, 24); for (const [u1, u2] of [[0, .022], [b - .022, b]]) wheel(f, "b", u1, u2, w, y, r * .97, r * .97, 24);
    N(n, (k) => { const u = g + (b - 2 * g) * (k + .5) / n; f.pipe("tube", [P(.02, .03), P(1, .03)].map(([v, z]) => [u, v, z]), q, 6); }); f.box("b", g, b - g, 0, .09, .03, A[1] + .055);
    for (const u of [g + .02, b / 2, b - g - .02]) { f.pipe("b", [[u, ...P(.01, -.02)], [u, ...P(1, -.02)]], .014, 4); f.box("b", u - .02, u + .02, .02, .07, 0, .035); } f.pipe("b", [[g, ...P(.5, -.03)], [b - g, ...P(.5, -.03)]], .012, 4);
    for (const u of [g + .03, b - g - .05]) { f.box("b", u, u + .035, w - r * .6, w - r * .6 + .035, 0, y); f.box("b", u, u + .035, w + r * .55, w + r * .55 + .035, 0, y); f.box("b", u + .005, u + .03, w - r * .6, w + r * .55 + .035, 0, .03); }
    const c = min(.105, b * .07), v = b * .76; f.rings("b", [[v, w, .02, .02, y + r * .9], [v, w, .02, .02, h * .8]], 8); f.rings("a", [[v, w, c, c, h * .79], [v, w, c, c, h - .012], [v, w, c * .6, c * .6, h]], 16); for (const u of [.06, b - .06]) f.pipe("copper", [[u, w + r * .85, y - r * .4], [u, w + r * .8, y - r * .9], [u, w + r * .8, .02]], .011, 6);
  }),
  /* Portable generator: a fuel tank, an engine and a generator in a frame of tubes, with sockets in front. */
  portableGenerator: model((f, b, d, h) => {
    const r = min(.014, d * .03), z = r + .03, T = h - r, e = r; for (const w of [e, d - e]) f.pipe("b", [[e, w, z + .03], [e + .03, w, z], [b - e - .03, w, z], [b - e, w, z + .03], [b - e, w, T - .05], [b - e - .05, w, T], [e + .05, w, T], [e, w, T - .05]], r, 6, true);
    for (const [u, y] of [[e, h * .5], [b - e, h * .5], [b * .25, z], [b * .75, z]]) f.pipe("b", [[u, e, y], [u, d - e, y]], r * .9, 6); for (const u of [.18, .82]) for (const w of [.12, .88]) f.rings("dark", [[b * u, d * w, .022, .022, 0], [b * u, d * w, .022, .022, z]], 8);
    f.plump("a", b * .1, b * .9, d * .12, d * .88, h * .66, h * .94, .045); f.rings("dark", [[b * .5, d * .5, .035, .035, h * .93], [b * .5, d * .5, .035, .035, h * .975]], 14);
    f.box("dark", b * .16, b * .46, d * .2, d * .8, z, h * .46); f.box("steel", b * .18, b * .44, d * .24, d * .76, h * .46, h * .62); N(5, (k) => f.box("dark", b * .17, b * .45, d * .22, d * .78, h * (.475 + .028 * k), h * (.485 + .028 * k))); disc(f, "steel", b * .31, d * .1, d * .2, h * .32, h * .16, 18); disc(f, "dark", b * .31, d * .09, d * .1, h * .32, h * .1, 14);
    wheel(f, "steel", b * .46, b * .86, d * .54, h * .34, d * .23, h * .22, 18); wheel(f, "dark", b * .86, b * .9, d * .54, h * .34, d * .2, h * .19, 18);
    f.box("a", b * .5, b * .92, d * .1, d * .2, h * .2, h * .6); for (const [u, y] of [[.6, .44], [.73, .44], [.6, .3], [.73, .3]]) { disc(f, "dark", b * u, d * .085, d * .1, h * y, .026, 12); } f.box("dark", b * .82, b * .88, d * .085, d * .1, h * .38, h * .5);
    f.box("steel", b * .2, b * .42, d * .8, d * .93, h * .4, h * .6);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  satelliteDish: {"group":"Outdoor","m":[73,60,80],"f":["#c9cdd0","#6b7176"],"modeKey":"floor","mount":"wall","up":220,"pal":{"lens":"#e6e8e9"},"template":"satelliteDish"},
  tvAntenna: {"group":"Outdoor","m":[50,90,150],"f":["#c3c7cb","#8f959c"],"modeKey":"floor","mount":"wall","up":300,"pal":{"dark":"#26282b"},"template":"tvAntenna"},
  homeWindTurbine: {"linking":["sensor"],"group":"Outdoor","m":[322,150,1200],"f":["#eceeee","#b9bec3"],"modeKey":"floor","pal":{"base":"#9b9c98"},"template":"homeWindTurbine"},
  solarWaterHeater: {"linking":["sensor","water_heater","climate","binary_sensor"],"group":"Outdoor","m":[189.5,199.4,151.2],"f":["#e9ebec","#8b9096"],"modeKey":"floor","place":"outdoor","pal":{"tube":"#2a3346","copper":"#b98a5e"},"template":"solarWaterHeater"},
  portableGenerator: {"group":"Outdoor","m":[71.5,55,54.5],"f":["#c4472f","#2a2c30"],"modeKey":"floor","pal":{"dark":"#1f2124","steel":"#a4a9ae"},"template":"portableGenerator"},
};
