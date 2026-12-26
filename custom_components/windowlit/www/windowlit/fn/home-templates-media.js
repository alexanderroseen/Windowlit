/* Catalogue drawings: sound and picture. */
import { N, model, disc, ref } from "./home-templates-base.js";

const { PI, sin, cos, min, max } = Math;

export const drawings = () => ({
  /* Small speaker for a table or a shelf: an oval body in cloth between a foot and a flat top with touch keys. */
  tableSpeaker: model((f, b, d, h) => {
    const r = (q, y) => [b / 2, d / 2, b / 2 * q, d / 2 * q, y]; f.rings("a", [r(0.94, 0), r(0.98, h * 0.05)], 24); f.rings("b", [r(0.98, h * 0.05), r(0.98, h * 0.93)], 24); f.rings("a", [r(1, h * 0.93), r(1, h * 0.985), r(0.95, h)], 24);
    for (const u of [-0.22, 0, 0.22]) f.box("mark", b / 2 + b * u - 0.004, b / 2 + b * u + 0.004, d / 2 - 0.004, d / 2 + 0.004, h, h + 0.0008); f.box("mark", b / 2 - 0.012, b / 2 + 0.012, 0, 0.004, h * 0.2, h * 0.225);
  }),
  /* Floor speaker: a narrow cabinet on a wider plinth, with a tweeter, a midrange and two bass drivers one below the other. */
  floorSpeaker: model((f, b, d, h) => {
    const W = b * 0.73, D = d * 0.846, u = b / 2, w = (d - D) / 2, t = min(0.035, h * 0.05), q = W / 0.19; f.box("b", 0, b, 0, d, t * 0.35, t); for (const s of [0.09, 0.91]) for (const e of [0.06, 0.94]) f.rings("b", [[b * s, d * e, 0.012, 0.012, 0], [b * s, d * e, 0.012, 0.012, t * 0.35]], 8);
    f.box("a", u - W / 2, u + W / 2, w, w + D, t, h); const cone = (y, r) => { disc(f, "b", u, w - 0.006, w, h * y, r * q, 20); disc(f, "cone", u, w - 0.008, w - 0.006, h * y, r * q * 0.74, 20); disc(f, "b", u, w - 0.011, w - 0.008, h * y, r * q * 0.26, 12); };
    cone(0.795, 0.075); cone(0.605, 0.0825); cone(0.42, 0.0825); disc(f, "b", u, w - 0.005, w, h * 0.925, 0.03 * q, 16); disc(f, "cone", u, w - 0.008, w - 0.005, h * 0.925, 0.0125 * q, 12);
  }),
  /* Soundbar: a long body with round ends, cloth all the way around and touch keys on the top. */
  soundbar: model((f, b, d, h) => {
    const r = d / 2, pill = (i, y) => [[b - r, -1], [r, 1]].flatMap(([c, k]) => N(9, (j) => { const v = PI * (j / 8 + (k > 0 ? 0.5 : -0.5)); return [c + (r - i) * cos(v), r + (r - i) * sin(v), y]; }));
    f.loft("a", [pill(0.006, 0), pill(0.002, h * 0.08)]); f.loft("b", [pill(0.0015, h * 0.08), pill(0.0015, h * 0.88)]); f.loft("a", [pill(0, h * 0.88), pill(0, h * 0.96), pill(0.005, h)]);
    for (const u of [-0.05, 0, 0.05]) f.box("mark", b / 2 + u - 0.005, b / 2 + u + 0.005, r - 0.005, r + 0.005, h, h + 0.0008); f.box("mark", b / 2 - 0.02, b / 2 + 0.02, 0, 0.003, h * 0.45, h * 0.58);
  }),
  /* Projector for home cinema: a lens beside the middle, air slots on the other side of the front and keys on the top. The lens shines when it is on. */
  projector: model((f, b, d, h) => {
    const w = d * 0.06, y = h * 0.08, u = b * 0.68, c = h * 0.52, r = min(h * 0.36, b * 0.16); for (const p of [0.1, 0.9]) for (const e of [0.18, 0.9]) f.rings("b", [[b * p, d * e, 0.012, 0.012, 0], [b * p, d * e, 0.012, 0.012, y]], 8);
    f.plump("a", 0, b, w, d, y, h, 0.024); disc(f, "b", u, 0, w + 0.004, c, r, 24); disc(f, "rim", u, -0.002, 0, c, r * 0.82, 24); f.part("led", () => disc(f, "lens", u, -0.004, -0.002, c, r * 0.64, 24));
    for (const k of N(6, (k) => k)) f.box("b", b * 0.1, b * 0.4, w - 0.002, w, h * (0.3 + 0.085 * k), h * (0.335 + 0.085 * k)); for (const s of [0, b]) for (const k of N(5, (k) => k)) f.box("b", s - 0.001, s + 0.001, d * 0.4, d * 0.8, h * (0.32 + 0.09 * k), h * (0.36 + 0.09 * k));
    f.box("b", u - r * 0.7, u + r * 0.7, d * 0.2, d * 0.3, h, h + 0.002); for (const k of N(4, (k) => k)) f.box("b", b * 0.16 + k * 0.022, b * 0.16 + k * 0.022 + 0.012, d * 0.7, d * 0.7 + 0.012, h, h + 0.002);
  }),
  /* Projector screen, let down: an eight-sided case on the wall, cloth with a black border and a weight bar. The cloth and the bar go up into the case. */
  projectorScreen: model((f, b, d, h) => {
    const H = min(0.093, h * 0.2), e = H * 0.29, g = d * 0.29, y = h - H, s = b * 0.045, w = d * 0.6, v = s + b * 0.02, bar = min(0.03, h * 0.04), top = y - max(0.01, (h - H) * 0.05);
    f.loft("a", [0, b].map((u) => [[0, y + e], [g, y], [d - g, y], [d, y + e], [d, h - e], [d - g, h], [g, h], [0, h - e]].map(([q, z]) => [u, q, z])));
    f.part("up", () => { f.box("border", s, b - s, w, w + 0.002, bar, y); f.box("b", v, b - v, w - 0.002, w, bar + 0.03, top); f.box("a", b * 0.03, b * 0.97, w - 0.011, w + 0.011, 0, bar); });
  }),
  /* Record player with a record on it, a tone arm, and the clear lid closed. */
  turntable: model((f, b, d, h) => {
    const y = h * 0.42, u = b * 0.43, w = d * 0.5, r = min(b * 0.41, d * 0.42), t = [b * 0.89, d * 0.8]; for (const p of [0.12, 0.88]) for (const e of [0.12, 0.88]) f.rings("b", [[b * p, d * e, 0.018, 0.018, 0], [b * p, d * e, 0.016, 0.016, h * 0.1]], 10);
    f.soft("a", 0, b, 0, d, h * 0.1, y, 0.008); f.rings("b", [[u, w, r, r, y], [u, w, r, r, y + h * 0.1]], 32); f.rings("vinyl", [[u, w, r * 0.98, r * 0.98, y + h * 0.1], [u, w, r * 0.98, r * 0.98, y + h * 0.125]], 32); f.rings("label", [[u, w, r * 0.33, r * 0.33, y + h * 0.125], [u, w, r * 0.33, r * 0.33, y + h * 0.13]], 20); f.rings("metal", [[u, w, 0.0035, 0.0035, y + h * 0.13], [u, w, 0.0035, 0.0035, y + h * 0.21]], 8);
    f.rings("metal", [[...t, 0.02, 0.02, y], [...t, 0.017, 0.017, y + h * 0.25]], 12); f.pipe("metal", [[t[0], t[1] + 0.03, y + h * 0.3], [...t, y + h * 0.3], [b * 0.88, d * 0.35, y + h * 0.27], [b * 0.8, d * 0.24, y + h * 0.22]], 0.004, 6); f.box("b", b * 0.77, b * 0.82, d * 0.19, d * 0.25, y + h * 0.14, y + h * 0.24);
    for (const k of N(3, (k) => k)) f.box("metal", b * 0.84 + k * 0.016, b * 0.84 + k * 0.016 + 0.01, d * 0.05, d * 0.08, y, y + 0.003); f.box("glass", 0.004, b - 0.004, 0.004, d - 0.004, y + 0.001, h);
  }),
  /* Game console that stands on edge: a dark core between two pale plates, a slot for discs and a line of light. */
  gameConsole: model((f, b, d, h) => {
    const foot = h * 0.03, side = (s) => { const u = (k) => (s < 0 ? b * k : b * (1 - k)); return [0, 0.05, 0.93, 1].map((q, i) => { const y = foot + (h - foot) * q, w = [0.03, 0, 0, 0.05][i] * d, e = [0.1, 0, 0.03, 0.12][i]; return [[u(e), w, y], [u(e + 0.16), w, y], [u(e + 0.16), d - w, y], [u(e), d - w, y]]; }); };
    f.box("b", b * 0.2, b * 0.8, d * 0.03, d * 0.98, foot, h * 0.985); for (const s of [-1, 1]) f.loft("a", side(s)); f.rings("b", [[b / 2, d / 2, b * 0.62, d * 0.3, 0], [b / 2, d / 2, b * 0.55, d * 0.28, foot]].map(([u, w, r, q, y]) => [u, w, min(r, b / 2), q, y]), 18);
    f.box("line", b * 0.18, b * 0.2, d * 0.02, d * 0.032, h * 0.1, h * 0.94); f.box("line", b * 0.8, b * 0.82, d * 0.02, d * 0.032, h * 0.1, h * 0.94); f.box("slot", b * 0.62, b * 0.66, d * 0.02, d * 0.032, h * 0.16, h * 0.55); for (const y of [0.62, 0.68]) f.box("slot", b * 0.38, b * 0.5, d * 0.02, d * 0.032, h * y, h * (y + 0.025)); for (const y of N(6, (k) => k)) f.box("slot", b * 0.28, b * 0.72, d * 0.978, d * 0.99, h * (0.2 + y * 0.1), h * (0.24 + y * 0.1));
  }),
  /* Amplifier or receiver: a wide box with a dark window, a large knob on each side and slots for the heat on the top. */
  amplifier: model((f, b, d, h) => {
    const foot = h * 0.09, w = d * 0.05; for (const u of [b * 0.1, b * 0.9]) for (const v of [d * 0.16, d * 0.86]) f.rings("b", [[u, v, 0.022, 0.022, 0], [u, v, 0.022, 0.022, foot]], 8); f.box("a", 0, b, w + 0.004, d, foot, h); f.box("a", 0, b, w, w + 0.003, foot + 0.002, h - 0.002);
    f.box("window", b * 0.24, b * 0.76, w - 0.002, w + 0.001, h * 0.5, h * 0.84); f.box("text", b * 0.36, b * 0.6, w - 0.004, w, h * 0.62, h * 0.7); for (const u of [0.12, 0.88]) disc(f, "b", b * u, 0, w, h * 0.6, h * 0.2, 12); for (const k of N(5, (k) => k)) f.box("b", b * (0.34 + k * 0.07), b * (0.38 + k * 0.07), w - 0.003, w, h * 0.27, h * 0.33); for (const k of N(7, (k) => k)) f.box("window", b * (0.14 + k * 0.11), b * (0.2 + k * 0.11), d * 0.3, d * 0.8, h - 0.001, h + 0.002);
  }),
  /* Subwoofer: a box on four feet with one large round cone behind a ring in the front. */
  subwoofer: model((f, b, d, h) => {
    const foot = min(0.02, h * 0.06), w = d * 0.04, r = min(b, h - foot) * 0.43, y = foot + (h - foot) / 2; for (const u of [b * 0.12, b * 0.88]) for (const v of [d * 0.12, d * 0.88]) f.rings("b", [[u, v, 0.02, 0.02, 0], [u, v, 0.02, 0.02, foot]], 8); f.box("a", 0, b, w, d, foot, h);
    disc(f, "b", b / 2, w * 0.35, w, y, r, 28); disc(f, "cone", b / 2, w * 0.3, w * 0.4, y, r * 0.9, 28); disc(f, "b", b / 2, w * 0.1, w * 0.35, y, r * 0.66, 24); disc(f, "cone", b / 2, 0, w * 0.12, y, r * 0.26, 16); f.box("b", b * 0.2, b * 0.8, d - 0.002, d + 0.002, h * 0.2, h * 0.8);
  }),
  /* Streaming box for a TV: a small rounded box with a light in front and sockets at the back. */
  streamingBox: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 9.3, 9.3, 3.1); R.ring("b", 4.65, 4.65, [[3.9, 0], [3.9, 0.3]], 16); f.plump("a", 0, b, d * 0.012, d * 0.985, h * 0.08, h, 0.008); R.B("led", 4.45, 4.85, 0, 0.3, 1.2, 1.6); R.B("b", 1.6, 3.6, 9, 9.3, 1.1, 1.8); R.B("b", 4.2, 5.4, 9, 9.3, 1.1, 1.8); R.B("b", 6, 7.6, 9, 9.3, 1.1, 2.2);
  }),
  /* Remote control: a slim rounded body with a screen, a round pad and rows of buttons. */
  remoteControl: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 5.5, 16.9, 1.9), O = (i, y) => N(16, (k) => { const v = PI * (k + 0.5) / 8, e = (q) => Math.sign(q) * min(1, Math.abs(q) * 1.6) ** 0.9; return [2.75 + (2.75 - i) * e(cos(v)), 8.45 - (8.45 - i) * (e(sin(v)) * 0.94 + 0.06 * Math.sign(sin(v)) * Math.abs(sin(v))), y]; }); R.loft("a", [O(0.5, 0), O(0, 0.6), O(0, 1.2), O(0.4, 1.75)]);
    R.ring("b", 2.75, 9.6, [[1.8, 1.7], [1.7, 1.79]], 16); R.ring("a", 2.75, 9.6, [[0.75, 1.8], [0.7, 1.9]], 10); R.B("power", 2.35, 3.15, 14.6, 15.4, 1.7, 1.86); for (const w of [12.4, 6, 4.2, 2.4]) for (const u of [0.9, 2.35, 3.8]) R.B("b", u, u + 0.8, w, w + 0.9, 1.7, 1.86);
  }),
  /* Smart display on a table: a screen that leans back, with a pale frame, on a foot covered in cloth. */
  smartDisplay: model((f, b, d, h) => {
    const w = (y) => 0.002 + d * 0.32 * (y / h), t = min(0.012, d * 0.2), r = min(b, h) * 0.09, y0 = h * 0.08, plate = (c, i, w1, w2) => { const o = (q) => N(16, (k) => { const s = [k < 4 || k > 11 ? 1 : -1, k < 8 ? 1 : -1], a = PI / 2 * ((k / 4 | 0) + (k % 4) / 3), u = s[0] > 0 ? b - r : r, y = s[1] > 0 ? h - 0.002 - r : y0 + r; const v = y + (r - i) * sin(a); return [u + (r - i) * cos(a), w(v) + q, v]; }); f.loft(c, [o(w1), o(w2)]); };
    f.rings("b", [[b / 2, d * 0.56, b * 0.33, d * 0.44, 0], [b / 2, d * 0.58, b * 0.33, d * 0.42, h * 0.16], [b / 2, d * 0.62, b * 0.29, d * 0.3, h * 0.42], [b / 2, d * 0.6, b * 0.22, d * 0.14, h * 0.6]], 24);
    plate("a", 0, 0, t); plate("frame", 0.0015, -0.0012, 0.0004); const i = min(b, h) * 0.085, q = (u, y, o = 0.0018) => [u, w(y) - o, y], Y = (k) => y0 + i + (h - 0.002 - y0 - 2 * i) * k, U = (k) => i + (b - 2 * i) * k, area = (c, u1, u2, y1, y2, o) => f.sheet(c, [[q(U(u1), Y(y1), o), q(U(u2), Y(y1), o), q(U(u2), Y(y2), o), q(U(u1), Y(y2), o)]], [0]);
    area("screen", 0, 1, 0, 1); f.sheet("hill", [[q(U(0), Y(0), 0.0022), q(U(1), Y(0), 0.0022), q(U(1), Y(0.34), 0.0022), q(U(0.72), Y(0.5), 0.0022), q(U(0.45), Y(0.26), 0.0022), q(U(0.2), Y(0.42), 0.0022), q(U(0), Y(0.3), 0.0022)]], [0]); for (const [u, l] of [[0.07, 0.05], [0.14, 0.05], [0.23, 0.05], [0.3, 0.05]]) area("mark", u, u + l, 0.7, 0.86, 0.0024); area("mark", 0.07, 0.42, 0.6, 0.63, 0.0024);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  tableSpeaker: {"group":"Other","m":[12,13,18.3],"f":["#2b2c2f","#3a3b3f"],"modeKey":"surface","linking":["media_player"],"pal":{"mark":"#b9bcc1"},"template":"tableSpeaker"},
  floorSpeaker: {"group":"Other","m":[26,40.2,102],"f":["#b88c60","#1d1e21"],"modeKey":"floor","linking":["media_player"],"pal":{"cone":"#a9adb3"},"template":"floorSpeaker"},
  soundbar: {"group":"Other","m":[65.1,10,6.8],"f":["#232427","#34363a"],"modeKey":"surface","linking":["media_player"],"pal":{"mark":"#b9bcc1"},"template":"soundbar"},
  projector: {"group":"Other","m":[30.9,28.5,12.2],"f":["#f1f1ee","#3a3c41"],"modeKey":"surface","linking":["media_player","binary_sensor"],"pal":{"rim":"#6d7178","lens":"#27384d"},"template":"projector"},
  projectorScreen: {"group":"Other","m":[254,8,155],"f":["#f1f1ee","#fbfbf8"],"modeKey":"floor","mount":"wall","up":80,"linking":"cover","pal":{"border":"#1b1c1f"},"template":"projectorScreen"},
  turntable: {"group":"Other","m":[36,37.3,9.8],"f":["#2b2c2f","#8f959c"],"modeKey":"surface","linking":["media_player"],"pal":{"vinyl":"#141416","label":"#b5533c","metal":"#c3c7cc"},"template":"turntable"},
  gameConsole: {"group":"Other","m":[9.6,21.6,35.8],"f":["#f1f1ef","#1b1c1f"],"modeKey":"surface","linking":["media_player"],"pal":{"line":"#8fc7f0","slot":"#4a4d52"},"template":"gameConsole"},
  amplifier: {"group":"Other","m":[43.4,33.9,15.1],"f":["#232427","#3a3c40"],"modeKey":"surface","linking":["media_player"],"pal":{"window":"#0f1012","text":"#9fd0e6"},"template":"amplifier"},
  subwoofer: {"group":"Other","m":[33,37.5,34.3],"f":["#26272a","#3c3e42"],"modeKey":"floor","pal":{"cone":"#17181a"},"template":"subwoofer"},
  streamingBox: {"group":"Other","m":[9.3,9.3,3.1],"f":["#1d1e20","#3a3c40"],"modeKey":"surface","linking":["media_player"],"pal":{"led":"#f4f4f0"},"template":"streamingBox"},
  remoteControl: {"group":"Other","m":[5.5,16.9,1.9],"f":["#26282b","#5a5e64"],"modeKey":"surface","pal":{"power":"#c0392f"},"template":"remoteControl"},
  smartDisplay: {"linking":["media_player"],"group":"Other","m":[17.7,7,12],"f":["#f1f1ee","#c6c9ca"],"modeKey":"surface","pal":{"frame":"#fafaf8","screen":"#6f93b3","hill":"#46657a","mark":"#f2f5f7"},"template":"smartDisplay"},
};
