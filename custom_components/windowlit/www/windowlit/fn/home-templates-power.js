/* Catalogue drawings: switches, sockets, sensors, meters and other small technical things. */
import { N, model, disc, wheel } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round, sqrt } = Math;

export const drawings = () => ({
  /* Small things on a wall: a thermometer with a display, a dimmer with four keys, a rocker switch and a socket. */
  wallThermometer: model((f, b, d, h) => { f.box("a", 0, b, d * 0.25, d, 0, h); f.box("a", b * 0.04, b * 0.96, 0.002, d * 0.25, h * 0.04, h * 0.96); f.box("b", b * 0.14, b * 0.86, 0, 0.002, h * 0.24, h * 0.84); }),
  wallDimmer: model((f, b, d, h) => {
    f.box("a", 0, b, d * 0.55, d, 0, h); f.box("a", b * 0.22, b * 0.78, 0.002, d * 0.55, h * 0.11, h * 0.89);
    for (const k of [1, 2, 3]) f.box("b", b * 0.24, b * 0.76, 0, 0.002, h * (0.11 + 0.195 * k) - 0.0007, h * (0.11 + 0.195 * k) + 0.0007); for (const [k, r] of [[0, 0.07], [1, 0.045], [2, 0.06], [3, 0.03]]) f.box("b", b * (0.5 - r), b * (0.5 + r), 0, 0.002, h * (0.2075 + 0.195 * k) - b * r, h * (0.2075 + 0.195 * k) + b * r);
  }),
  rockerSwitch: model((f, b, d, h) => {
    f.box("a", 0, b, d * 0.6, d, 0, h); f.box("gap", b * 0.17, b * 0.83, d * 0.52, d * 0.6, h * 0.17, h * 0.83);
    f.loft("b", [b * 0.19, b * 0.81].map((u) => [[u, d * 0.52, h * 0.19], [u, d * 0.3, h * 0.19], [u, 0, h * 0.81], [u, d * 0.52, h * 0.81]]));
  }),
  wallSocket: model((f, b, d, h) => {
    const n = max(1, round(h / b)), H = h / n, r = min(b, H) * 0.27; f.box("a", 0, b, d * 0.35, d, 0, h);   // a tall plate holds several sockets
    for (const y of N(n, (k) => (k + 0.5) * H)) { f.box("a", b * 0.14, b * 0.86, d * 0.1, d * 0.35, y - H * 0.36, y + H * 0.36); f.pipe("b", [[b / 2, d * 0.1, y], [b / 2, 0, y]], r, 18); for (const s of [-1, 1]) f.pipe("hole", [[b / 2 + s * r * 0.42, 0.001, y], [b / 2 + s * r * 0.42, -0.001, y]], r * 0.13, 8); }
  }),
  /* A cable that hangs down a wall and ends in a plug. */
  hangingCable: model((f, b, d, h) => {
    const r = min(0.0045, b * 0.2, d * 0.4), u = (t) => b / 2 + (b / 2 - r) * sin(t * 7.3) * (0.35 + 0.65 * t), w = d - r;
    f.pipe("a", N(13, (k) => [u(1 - k / 12), w, 0.04 + (h - 0.04) * k / 12]), r, 5); f.box("b", max(0, u(1) - 0.01), min(b, u(1) + 0.01), 0, d, 0, 0.045);
  }),
  /* Round camera on a flared foot, looking forward. */
  babyCamera: model((f, b, d, h) => {
    const m = b / 2, c = d / 2, R = min(b, d) / 2, r = min(R * 0.92, h * 0.36), y = h - r, S = (a, v, k = 1) => [m + k * r * cos(v) * sin(a), c - k * r * cos(v) * cos(a), y + k * r * sin(v)];
    f.rings("a", [[m, c, R, R, 0], [m, c, R, R, h * 0.05], [m, c, r * 0.8, r * 0.8, h * 0.2], [m, c, r * 0.62, r * 0.62, y - r * 0.7]], 18);
    f.rings("a", N(9, (k) => { const v = -1.2 + 2.75 * k / 8; return [m, c, r * cos(v), r * cos(v), y + r * sin(v)]; }), 18);
    const e = (i, k) => { const v = -0.35 + 1.35 * k / 6; return S((-0.42 + 0.84 * i / 4) * sqrt(max(0.12, 1 - ((v - 0.325) / 0.72) ** 2)), v, 1.02); }; f.sheet("b", N(24, (q) => { const i = q % 4, k = (q / 4) | 0; return [e(i, k), e(i + 1, k), e(i + 1, k + 1), e(i, k + 1)]; }), [0]);
  }),
  /* Water leak sensor lying on the floor: a flat square box with round corners, a light under the drop in the middle and a pair of contacts low on every side. */
  waterLeakSensor: model((f, b, d, h) => {
    const r = min(b, d) * 0.2, q = h * 0.18, x = b / 2, w = d / 2, y = h - 0.001, slab = (c, i, y1, y2) => f.loft(c, [y1, y2].map((y) => N(20, (k) => { const s = [k < 5 || k > 14 ? 1 : -1, k < 10 ? 1 : -1], a = PI / 2 * ((k / 5 | 0) + (k % 5) / 4); return [x + s[0] * (x - i - r) + r * cos(a), w - s[1] * (w - i - r) - r * sin(a), y]; })));
    slab("b", 0.002, 0, q); slab("a", 0, q, h - 0.002); slab("a", min(b, d) * 0.03, h - 0.002, y);
    for (const s of [-0.09, 0.09]) for (const k of [0, 1]) { const u = x + s * b, v = w + s * d, g = b * 0.025; f.box("metal", u - g, u + g, k * (d - 0.004), k * (d - 0.004) + 0.004, 0, q); f.box("metal", k * (b - 0.004), k * (b - 0.004) + 0.004, v - g, v + g, 0, q); }
    f.sheet("b", [[[x, w - d * 0.14, h], ...N(11, (k) => PI * (25 * k - 215) / 180).map((a) => [x + b * 0.075 * cos(a), w + d * 0.03 - d * 0.075 * sin(a), h])]], [0]); f.box("led", x - b * 0.04, x + b * 0.04, w + d * 0.15, w + d * 0.18, y - 0.001, h);
  }),
  /* Tablet in a frame on the wall. */
  wallTablet: model((f, b, d, h) => { const e = min(0.012, b * 0.08); f.box("a", 0, b, d * 0.55, d, 0, h); f.box("a", 0.005, b - 0.005, d * 0.05, d * 0.55, 0.005, h - 0.005); f.box("b", e + 0.005, b - e - 0.005, 0, d * 0.05, e + 0.004, h - e - 0.004); }),
  /* Digital clock for the wall with glowing figures. */
  digitalWallClock: model((f, b, d, h) => {
    const g = min(0.003, d * 0.1), lit = { 1: "cf", 2: "abged", 5: "afgcd", 8: "abcdefg" }; f.box("a", 0, b, g, d, 0, h);
    [1, 2, 1, 5].forEach((v, k) => { const u = b * (0.1 + 0.19 * k + (k > 1 ? 0.07 : 0)), W = b * 0.12, y = h * 0.22, H = h * 0.56, t = b * 0.018; const seg = { a: [0, W, H - t, H], d: [0, W, 0, t], g: [0, W, H / 2 - t / 2, H / 2 + t / 2], b: [W - t, W, H / 2, H], c: [W - t, W, 0, H / 2], f: [v === 1 ? W - t : 0, v === 1 ? W : t, H / 2, H], e: [0, t, 0, H / 2] }; for (const s of lit[v]) { const [p, q, r, z] = seg[s]; f.box("b", u + p, u + q, 0, g, y + r, y + z); } });
    for (const q of [0.38, 0.58]) f.box("b", b * 0.485, b * 0.505, 0, g, h * q, h * q + b * 0.02);
  }),
  /* Station for a robot vacuum: water tanks under two lids and a flat plate in front. */
  vacuumDock: model((f, b, d, h) => { const w = d * 0.375, i = b * 0.026; f.box("a", 0, b, w, d, 0, h - 0.01); f.box("b", i, b - i, w - 0.005, w, h * 0.1, h * 0.96); f.box("line", i, b - i, w - 0.01, w - 0.005, h * 0.62, h * 0.64); f.box("b", i, b - i, 0, w, 0, 0.02); for (const u of [b * 0.053, b * 0.526]) f.box("b", u, u + b * 0.42, w + 0.03, d - 0.03, h - 0.01, h); }),
  /* Small round sensor on a wall with a slot in the lid. */
  roundWallSensor: model((f, b, d, h) => { disc(f, "a", b / 2, d * 0.3, d, h / 2, min(b, h) / 2, 20); disc(f, "a", b / 2, 0, d * 0.3, h / 2, min(b, h) * 0.44, 20); f.box("b", b * 0.47, b * 0.53, -0.0008, 0.001, h * 0.36, h * 0.64); }),
  /* Inverter on the wall: a rounded metal case with a groove, two small lamps and a dark cover over the cable glands. */
  solarInverter: model((f, b, d, h) => {
    const y = min(0.04, h * 0.09), u = b * 0.69, c = b * 0.07, g = (h - y) * 0.17, r = min(b, h) * 0.06, body = (w, i) => N(4, (k) => { const [cu, cy, a0] = [[b - r, h - r, 0], [r, h - r, 1], [r, y + r, 2], [b - r, y + r, 3]][k]; return N(4, (j) => { const a = (a0 + j / 3) * PI / 2; return [cu + (r - i) * cos(a), w, cy + (r - i) * sin(a)]; }); }).flat();
    f.loft("a", [body(d, 0), body(d * 0.18, 0), body(0.006, min(0.012, r * 0.5))]); f.box("b", u - 0.003, u + 0.003, 0.004, 0.01, y + g, h - 0.004); f.loft("b", [[0, 0.8], [0.02, 1]].map(([w, k]) => [[u - c * 1.05 * k, w, y - 0.002], [u + c * 1.05 * k, w, y - 0.002], [u + c * 0.6 * k, w, y + g], [u - c * 0.6 * k, w, y + g]]));
    f.box("b", u - c * 1.1, u + c * 1.1, d * 0.2, d * 0.7, y - 0.008, y + 0.002); for (const s of [-0.6, 0.6]) f.rings("b", [[u + s * c, d * 0.45, 0.02, 0.02, 0], [u + s * c, d * 0.45, 0.02, 0.02, y]], 10); for (const k of [0.23, 0.32]) f.box("led", u - 0.003, u + 0.003, 0.002, 0.005, y + (h - y) * k, y + (h - y) * k + 0.012);
  }),
  /* Home battery on the floor: a power unit on top of battery modules of 36 cm each. The height decides how many modules. */
  homeBattery: model((f, b, d, h) => {
    const n = max(1, round((h - 0.24) / 0.36)), s = h / (n + 2 / 3), y = min(0.03, h * 0.04), g = 0.003, r = min(0.02, d * 0.15), block = (y1, y2) => f.soft("a", 0, b, 0.004, d, y1 + g, y2 - g, r);
    f.box("b", 0.03, b - 0.03, d * 0.1, d * 0.95, 0, y + 0.01); f.box("b", 0.012, b - 0.012, 0.02, d - 0.01, y, h - 0.02); N(n, (k) => block(k ? k * s : y, (k + 1) * s)); block(n * s, h); f.box("led", b / 2 - 0.004, b / 2 + 0.004, 0, 0.008, n * s + (h - n * s) * 0.3, n * s + (h - n * s) * 0.7);
  }),
  /* Gas meter: two pressed halves with a seam, a counter on the front and two pipe connections on top. */
  gasMeter: model((f, b, d, h) => {
    const p = min(0.02, h * 0.08), t = h - p, m = t * 0.43, w = d * 0.13, i = b * 0.03, r = min(0.035, d * 0.2), half = (y1, y2, up) => { const o = (k, y) => [[i + k + r, w + k], [b - i - k - r, w + k], [b - i - k, w + k + r], [b - i - k, d - k - r], [b - i - k - r, d - k], [i + k + r, d - k], [i + k, d - k - r], [i + k, w + k + r]].map(([u, z]) => [u, z, y]); f.loft("a", up ? [o(0, y1), o(0, y2 - 0.02), o(0.012, y2)] : [o(0.012, y1), o(0, y1 + 0.02), o(0, y2)]); };
    half(0, m, false); half(m, t, true); f.soft("a", 0, b, w - 0.008, d, m - 0.006, m + 0.006, 0.004); f.box("a", b * 0.36, b * 0.68, 0.004, w + 0.004, m + (t - m) * 0.3, m + (t - m) * 0.86); f.box("b", b * 0.38, b * 0.66, 0, 0.006, m + (t - m) * 0.36, m + (t - m) * 0.62); N(6, (k) => f.box(k > 4 ? "red" : "digit", b * 0.395 + k * b * 0.042, b * 0.395 + k * b * 0.042 + b * 0.032, -0.001, 0.002, m + (t - m) * 0.42, m + (t - m) * 0.56));
    for (const q of [0.12, 0.88]) f.rings("metal", [[b * q, (w + d) / 2, 0.018, 0.018, t - 0.004], [b * q, (w + d) / 2, 0.018, 0.018, t + p * 0.4], [b * q, (w + d) / 2, 0.022, 0.022, t + p * 0.4], [b * q, (w + d) / 2, 0.022, 0.022, h]], 12);
  }),
  /* Water meter on its pipe, with a motor valve before it that can shut off the water. */
  waterMeterShutoff: model((f, b, d, h) => {
    const w = d / 2, y = min(0.035, h * 0.24), r = min(0.013, y * 0.5), v = b * 0.25, m = b * 0.7, R = min(d * 0.48, b * 0.12), lie = (c, u1, u2, q, n = 12) => wheel(f, c, u1, u2, w, y, q, q, n), up = (c, u, q, y1, y2, n = 18) => f.rings(c, [[u, w, q, q, y1], [u, w, q, q, y2]], n), top = min(h, y + 0.085);
    lie("metal", 0, b, r); for (const u of [b * 0.09, b * 0.42, b * 0.5, b * 0.88]) lie("metal", u, u + b * 0.045, r * 1.7, 6); lie("metal", v - b * 0.07, v + b * 0.07, r * 1.5); up("metal", v, r * 0.9, y, y + 0.045, 10); f.soft("b", v - min(0.052, b * 0.125), v + min(0.052, b * 0.125), 0, d, y + 0.035, h, 0.012); f.part("led", () => f.box("led", v - 0.006, v + 0.006, -0.001, 0.002, y + (h - y) * 0.72, y + (h - y) * 0.76));
    f.rings("metal", [[m, w, R * 0.6, R * 0.6, 0], [m, w, R * 0.92, R * 0.92, y * 0.5], [m, w, R * 0.92, R * 0.92, y + 0.02], [m, w, R, R, y + 0.022], [m, w, R, R, y + 0.04]], 18); f.rings("a", [[m, w, R * 0.94, R * 0.94, y + 0.04], [m, w, R * 0.94, R * 0.94, top - 0.006], [m, w, R * 0.86, R * 0.86, top]], 18); up("face", m, R * 0.76, top, top + 0.001); f.box("dark", m - R * 0.5, m + R * 0.5, w - R * 0.1, w + R * 0.22, top + 0.001, top + 0.002);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  wallThermometer: {"group":"Other","m":[6,2,6],"f":["#f6f6f2","#5f6b66"],"modeKey":"floor","mount":"wall","up":150,"template":"wallThermometer","linking":"sensor"},
  wallDimmer: {"group":"Other","m":[7,2,12],"f":["#f6f6f2","#a3aab3"],"modeKey":"floor","mount":"wall","up":100,"template":"wallDimmer"},
  rockerSwitch: {"group":"Other","m":[8.5,2,8.5],"f":["#f6f6f2","#fdfbf6"],"modeKey":"floor","mount":"wall","up":100,"template":"rockerSwitch","pal":{"gap":"#c4c1b9"}},
  wallSocket: {"group":"Other","m":[8.5,2,8.5],"f":["#f6f6f2","#dfe1da"],"modeKey":"floor","mount":"wall","up":20,"template":"wallSocket","pal":{"hole":"#50525b"}},
  hangingCable: {"group":"Other","m":[4,2,120],"f":["#2f3033","#151517"],"modeKey":"floor","mount":"wall","up":15,"template":"hangingCable"},
  babyCamera: {"group":"Other","m":[9,9,12],"f":["#f6f6f2","#151517"],"linking":"camera","modeKey":"floor","template":"babyCamera"},
  wallTablet: {"group":"Other","m":[25,2,17],"f":["#2f3033","#4a5a6c"],"modeKey":"floor","mount":"wall","up":130,"template":"wallTablet"},
  digitalWallClock: {"group":"Other","m":[30,3,8],"f":["#1b1c1e","#e8e6df"],"modeKey":"floor","mount":"wall","up":200,"template":"digitalWallClock"},
  vacuumDock: {"group":"Other","m":[38,48,47],"f":["#f4f3ef","#dedbd3"],"modeKey":"floor","template":"vacuumDock","pal":{"line":"#a3a39d"}},
  roundWallSensor: {"group":"Other","m":[4.5,2,4.5],"f":["#f6f6f2","#9aa0a8"],"modeKey":"floor","mount":"wall","up":150,"template":"roundWallSensor","linking":"sensor"},
  solarInverter: {"group":"Other","m":[54.5,20.5,46.5],"f":["#e4e7ea","#2f3338"],"modeKey":"floor","mount":"wall","up":120,"template":"solarInverter","linking":"sensor","pal":{"led":"#7fd08a"}},
  homeBattery: {"group":"Other","m":[67,15,96],"f":["#eef0f1","#4d5359"],"linking":"sensor","modeKey":"floor","template":"homeBattery","pal":{"led":"#7fd08a"}},
  gasMeter: {"group":"Other","m":[32.7,16.3,24.1],"f":["#d3d6d3","#2f3338"],"modeKey":"floor","mount":"wall","up":100,"template":"gasMeter","linking":"sensor","pal":{"digit":"#f2f2ee","red":"#b5483f","metal":"#a9aeb4"}},
  waterMeterShutoff: {"group":"Other","m":[42,10,17],"f":["#3f6fa3","#eceeef"],"modeKey":"floor","mount":"wall","up":40,"template":"waterMeterShutoff","pal":{"metal":"#b59a62","face":"#f4f4f0","dark":"#2f3338","led":"#7fd08a"},"linking":"valve"},
  waterLeakSensor: {"group":"Other","m":[6.2,6.2,1.4],"f":["#f4f4f2","#3a3d42"],"linking":"binary_sensor","modeKey":"floor","template":"waterLeakSensor","pal":{"metal":"#b9bbbf","led":"#7fd08a"}},
};
