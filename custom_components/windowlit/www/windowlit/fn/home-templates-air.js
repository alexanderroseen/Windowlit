/* Catalogue drawings: fans, ventilation and what cleans, dries or moistens the air. */
import { N, model, ref, disc, wheel } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  /* Round air purifier: air in all round through the lower part, and out through the top. */
  airPurifier: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, R = (r, y) => [u, w, u * r, w * r, y], g1 = h * 0.08, g2 = h * 0.62, n = 40; f.rings("b", [R(0.86, 0), R(0.93, 0.012), R(0.93, h * 0.9)], 28); f.rings("a", [R(0.94, 0.01), R(1, 0.022), R(1, g1), R(0.94, g1 + 0.002)], 28); f.rings("a", [R(0.94, g2 - 0.002), R(1, g2), R(1, h * 0.93), R(0.95, h * 0.96), R(0.78, h * 0.965)], 28);
    f.sheet("a", N(n, (k) => { const a = 2 * PI * k / n, e = 0.05, p = (z, y) => [u + u * 0.985 * cos(z), w - w * 0.985 * sin(z), y]; return [p(a - e, g1), p(a + e, g1), p(a + e, g2), p(a - e, g2)]; }), [0]); f.rings("b", [R(0.76, h * 0.95), R(0.76, h * 0.975)], 24); f.rings("a", [R(0.6, h * 0.95), R(0.6, h * 0.99), R(0.5, h)], 22); f.box("led", u - 0.02, u + 0.02, -0.001, 0.004, h * 0.8, h * 0.808);
  }),
  /* Dehumidifier on castors: a grille on the upper front, the water tank below, a panel and a handle on top. */
  dehumidifier: model((f, b, d, h) => {
    const y = min(0.035, h * 0.07), t = h - min(0.02, h * 0.04), m = y + (t - y) * 0.42, e = 0.012, n = max(4, round((t - m) * 0.62 / 0.022)); for (const u of [b * 0.15, b * 0.85]) for (const w of [d * 0.22, d * 0.8]) wheel(f, "b", u - 0.01, u + 0.01, w, y * 0.55, y * 0.55, y * 0.55, 10);
    f.soft("a", 0, b, e, d, y, t, 0.03); f.soft("a", b * 0.05, b * 0.95, 0, e + 0.03, y + 0.012, m - 0.006, 0.01); f.box("water", b * 0.42, b * 0.58, -0.001, 0.006, y + (m - y) * 0.25, y + (m - y) * 0.8); f.box("b", b * 0.1, b * 0.9, e - 0.003, e + 0.004, m + 0.02, m + 0.02 + (t - m) * 0.68); N(n, (k) => { const v = m + 0.03 + ((t - m) * 0.68 - 0.02) * (k + 0.5) / n; f.box("a", b * 0.1, b * 0.9, e - 0.008, e, v - 0.004, v + 0.004); });
    f.box("b", b * 0.2, b * 0.8, d * 0.14, d * 0.34, t - 0.002, t + 0.003); f.pipe("b", [[b * 0.24, d * 0.62, t - 0.004], [b * 0.27, d * 0.62, h - 0.008], [b * 0.73, d * 0.62, h - 0.008], [b * 0.76, d * 0.62, t - 0.004]], 0.008, 6);
  }),
  /* Portable air conditioner on castors: a flap for the cold air at the top, a panel, a grille low on the side and the start of the hose at the back. */
  portableAirConditioner: model((f, b, d, h) => {
    const y = min(0.03, h * 0.06), e = d * 0.88, n = 7; for (const u of [b * 0.14, b * 0.86]) for (const w of [d * 0.14, d * 0.74]) wheel(f, "b", u - 0.01, u + 0.01, w, y * 0.6, y * 0.6, y * 0.6, 10);
    f.plump("a", 0, b, 0.006, e, y, h, min(0.05, d * 0.16)); f.box("b", b * 0.14, b * 0.86, 0.003, 0.02, h * 0.76, h * 0.9); for (const k of N(3, (k) => k)) f.box("a", b * 0.15, b * 0.85, 0, 0.012, h * (0.775 + 0.04 * k), h * (0.785 + 0.04 * k)); f.box("b", b * 0.24, b * 0.76, d * 0.1, d * 0.34, h - 0.002, h + 0.001); f.box("led", b * 0.46, b * 0.54, d * 0.18, d * 0.24, h, h + 0.002);
    for (const k of N(n, (k) => k)) f.box("b", b * 0.2, b * 0.8, 0.004, 0.008, h * (0.14 + 0.035 * k), h * (0.15 + 0.035 * k)); for (const u of [[-0.001, 0.006], [b - 0.006, b + 0.001]]) f.box("b", ...u, d * 0.3, d * 0.6, h * 0.66, h * 0.7);
    disc(f, "b", b / 2, e - 0.01, e + d * 0.03, h * 0.6, min(b * 0.2, 0.085), 18); for (const k of N(3, (k) => k)) disc(f, "hose", b / 2, e + d * (0.03 + 0.03 * k), e + d * (0.048 + 0.03 * k + (k > 1 ? 0.012 : 0)), h * 0.6, min(b * 0.18, 0.075), 18); disc(f, "hose", b / 2, e, d * 0.99, h * 0.6, min(b * 0.165, 0.068), 14);
  }),
  /* Humidifier: an oval foot with a panel, a tank you can see the water in and a nozzle on top. */
  humidifier: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, O = (r, y) => [u, w, u * r, w * r, y], m = h * 0.26; f.rings("a", [O(0.86, 0), O(0.94, h * 0.03), O(0.98, m)], 28); f.rings("b", [O(0.95, m - 0.001), O(0.95, m + h * 0.012)], 28); f.rings("water", [O(0.98, m + h * 0.01), O(1, h * 0.5), O(0.95, h * 0.72), O(0.8, h * 0.88)], 28); f.rings("a", [O(0.81, h * 0.875), O(0.72, h * 0.93), O(0.4, h * 0.96)], 28); f.rings("b", [[u, w, 0.024, 0.024, h * 0.95], [u, w, 0.02, 0.02, h]], 14); f.box("b", u - 0.004, u + 0.004, -0.001, w * 0.1, h * 0.34, h * 0.64);
    disc(f, "b", u, 0.001, w * 0.12, h * 0.14, h * 0.055, 18); f.box("led", u - 0.012, u + 0.012, 0, 0.002, h * 0.137, h * 0.146);
  }),
  /* Ceiling fan with a lamp: a cup against the ceiling, a rod, the motor and four blades that are twisted a little. */
  ceilingFan: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, R = (r, y) => [u, w, r, r, y], y = min(h * 0.42, 0.16), k = min(b, d) / 1.32, n = 4; f.rings("a", [R(0.035, h - 0.06), R(0.07, h - 0.045), R(0.075, h)], 20); f.rings("a", [R(0.013, y), R(0.013, h - 0.05)], 10); f.rings("a", [R(0.1 * k, y - 0.055), R(0.12 * k, y - 0.03), R(0.12 * k, y + 0.03), R(0.05 * k, y + 0.055)], 26);
    f.rings("shade", [R(0.03 * k, 0), R(0.075 * k, 0.012), R(0.1 * k, 0.04), R(0.1 * k, y - 0.052)], 24);
    for (const q of N(n, (q) => PI / 2 + 2 * PI * q / n)) { const at = (r, s, z) => [u + u * r * cos(q) - w * s * sin(q), w - w * r * sin(q) - u * s * cos(q), z], blade = (r, s, l) => [at(r, -s, y + l), at(r, s, y - l), at(r, s, y - l + 0.007), at(r, -s, y + l + 0.007)]; f.loft("b", [blade(0.15, 0.05, 0.008), blade(0.3, 0.1, 0.016), blade(0.85, 0.115, 0.014), blade(0.97, 0.085, 0.01), blade(0.994, 0.03, 0.004)]); }
  }),
  /* Ventilation unit with heat recovery: a white cabinet with two doors, a panel with a display and four pipes on top. */
  ventilationUnit: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 59.8, 60, 61), B = R.B; R.soft("a", 0, 59.8, 1.6, 60, 0, 56, 0.01); for (const [y1, y2] of [[1.4, 37.6], [38.4, 54.8]]) R.soft("a", 0.8, 59, 0.5, 2.2, y1, y2, 0.004); B("b", 1, 58.8, 1.2, 2.2, 37.4, 38.6); for (const u of [12, 44]) R.drum("b", u, 0.2, 0.7, 6, 1, 12); B("b", 20, 39.8, 0.25, 0.8, 42, 51); B("screen", 21, 33, 0, 0.4, 43.4, 49.6); for (const y of [44, 47.4]) B("a", 34.6, 38.4, 0, 0.4, y, y + 1.8); B("led", 21, 22.4, 0.2, 0.6, 52.2, 52.8); B("b", 48, 56, 0.2, 0.7, 45, 47);
    for (const u of [16, 43.8]) for (const w of [18, 44]) { R.ring("a", u, w, [[9.2, 55.8], [9.2, 57]], 18); R.ring("b", u, w, [[7.6, 56], [7.6, 61]], 18); R.ring("a", u, w, [[7.9, 58.6], [7.9, 59.4]], 18); R.ring("dark", u, w, [[7, 60.9], [7, 61.2]], 14); }
  }),
  /* Bathroom fan: a flat square cover that stands out a little from the wall, with a round grille and a lamp. */
  bathroomFan: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 16, 3.7, 16), at = (r, v, w) => [8 + r * cos(v), w, 8 + r * sin(v)]; f.plump("a", 0, b, d * 0.135, d, 0, h, 0.008); R.drum("b", 8, 0.35, 0.7, 8, 6.2, 28); R.pipe("a", N(24, (k) => at(6.3, PI * k / 12, 0.45)), 0.0042, 5, true); for (const r of [1.8, 3.3, 4.8]) R.pipe("a", N(20, (k) => at(r, PI * k / 10, 0.3)), 0.0028, 4, true); for (const v of [0, PI / 3, 2 * PI / 3]) R.pipe("a", [at(-6, v, 0.3), at(6, v, 0.3)], 0.0026, 4); R.drum("a", 8, 0, 0.4, 8, 1, 12); R.B("led", 13.6, 14.2, 0.35, 0.6, 1.6, 2.2);
  }),
  /* Forced-air furnace: a cabinet with a burner door with slots above, a blower door below, the flue and the opening for the duct on top. */
  furnace: model((f, b, d, h) => {
    const t = .014, y = h - .03, m = h * .46, e = b * .03; f.box("a", 0, b, t, d, 0, y); f.box("b", e, b - e, 0, t, h * .035, m - .006); f.box("b", e, b - e, 0, t, m + .006, y - h * .03);
    N(7, (k) => { const v = m + h * .05 + k * h * .026; f.box("dark", b * .16, b * .84, -.004, .002, v, v + h * .009); }); f.box("dark", b * .42, b * .58, -.004, .002, h * .79, h * .84); for (const v of [m - h * .06, y - h * .075]) f.box("dark", b * .4, b * .6, -.004, .002, v, v + h * .018); f.box("label", b * .12, b * .4, -.004, .002, h * .2, h * .32);
    f.rings("steel", [[b * .5, d * .16, .05, .05, y], [b * .5, d * .16, .05, .05, h]], 16); f.rings("dark", [[b * .5, d * .16, .042, .042, h - .004], [b * .5, d * .16, .042, .042, h + .002]], 16);
    for (const [u1, u2, w1, w2] of [[b * .06, b * .94, d * .32, d * .335], [b * .06, b * .94, d * .945, d * .96], [b * .06, b * .08, d * .335, d * .945], [b * .92, b * .94, d * .335, d * .945]]) f.box("steel", u1, u2, w1, w2, y, h); f.box("dark", b * .08, b * .92, d * .335, d * .945, y, y + .006); for (const v of [h * .05, m + h * .02]) f.box("steel", b * .47, b * .53, -.004, .002, v, v + h * .008);
  }),
  /* Air conditioner that sits in a window: the front in the room with an outlet above and a grille below, and the metal case that is outdoors. */
  windowAirConditioner: model((f, b, d, h) => {
    const w = d * .2, e = .012; f.box("b", e, b - e, w, d, e, h - e); f.soft("a", 0, b, .006, w, 0, h, .02);
    f.box("dark", b * .05, b * .72, .003, .008, h * .7, h * .92); N(9, (k) => { const u = b * (.06 + .65 * (k + .5) / 9); f.box("a", u - .003, u + .003, 0, .006, h * .7, h * .92); }); f.box("a", b * .05, b * .72, 0, .006, h * .8, h * .815);
    f.box("dark", b * .77, b * .95, .003, .008, h * .72, h * .92); f.box("led", b * .8, b * .92, .001, .004, h * .82, h * .89); for (const k of [0, 1, 2]) f.box("a", b * (.79 + k * .055), b * (.825 + k * .055), .001, .004, h * .745, h * .785);
    f.box("dark", b * .05, b * .95, .003, .008, h * .08, h * .63); N(11, (k) => { const y = h * (.085 + .54 * k / 11); f.box("a", b * .05, b * .95, 0, .006, y, y + h * .026); });
    for (const u of [e - .001, b - e + .001]) f.sheet("dark", N(8, (k) => { const v = w + (d - w) * (.45 + .06 * k); return [[u, v, h * .25], [u, v + (d - w) * .025, h * .25], [u, v + (d - w) * .025, h * .75], [u, v, h * .75]]; }), [0]);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  airPurifier: {"group":"Heating","m":[34.3,34.3,58.7],"f":["#f4f4f2","#5a5f66"],"linking":["fan","switch","binary_sensor","sensor"],"modeKey":"floor","template":"airPurifier","pal":{"led":"#7fd0a8"}},
  dehumidifier: {"group":"Heating","m":[35.5,25.9,56.7],"f":["#f4f4f2","#5a5f66"],"linking":["humidifier","switch","binary_sensor","sensor"],"modeKey":"floor","template":"dehumidifier","pal":{"water":"#8fb7cc"}},
  portableAirConditioner: {"group":"Heating","m":[42.5,34.5,70],"f":["#f4f4f2","#4a4e54"],"modeKey":"floor","linking":["climate","binary_sensor","sensor"],"pal":{"hose":"#d4d6d6","led":"#7fc3d8"},"template":"portableAirConditioner"},
  humidifier: {"group":"Heating","m":[24.5,19.2,34],"f":["#f4f4f2","#33373c"],"modeKey":"surface","linking":["humidifier","switch","binary_sensor","sensor"],"pal":{"water":"#a9c3d2","led":"#7fc3d8"},"template":"humidifier"},
  ceilingFan: {"group":"Heating","m":[132,132,33.3],"f":["#f4f4f2","#b88c60"],"modeKey":"roof","linking":["fan","switch","binary_sensor","sensor"],"upDrawn":0,"mount":"ceiling","place":"indoor","pal":{"shade":"#fbf6e6"},"template":"ceilingFan"},
  ventilationUnit: {"group":"Heating","m":[59.8,60,61],"f":["#f4f4f2","#8f959a"],"modeKey":"floor","mount":"wall","up":140,"linking":["fan","switch","binary_sensor","sensor"],"pal":{"screen":"#2f3a48","led":"#7fd0a8","dark":"#3a3c40"},"template":"ventilationUnit"},
  bathroomFan: {"group":"Heating","m":[16,3.7,16],"f":["#f4f4f2","#5a5f66"],"modeKey":"floor","mount":"wall","up":215,"linking":["fan","switch","binary_sensor","sensor"],"pal":{"led":"#7fd0a8"},"template":"bathroomFan"},
  furnace: {"linking":["climate","binary_sensor","sensor"],"group":"Heating","m":[44.5,74.3,83.8],"f":["#8f979e","#a9b0b6"],"modeKey":"floor","pal":{"dark":"#2b2e32","steel":"#c9ccd0","label":"#f1efe6"},"template":"furnace"},
  windowAirConditioner: {"linking":["climate","binary_sensor","sensor"],"group":"Heating","m":[54.6,47,34.3],"f":["#f1f1ee","#b9bdc0"],"modeKey":"floor","mount":"wall","up":90,"pal":{"dark":"#3a3d42","led":"#7fc3d8"},"template":"windowAirConditioner"},
};
