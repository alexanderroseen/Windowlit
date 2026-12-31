/* Catalogue drawings: small buildings in the garden. */
import { frame, N, model, ref } from "./home-templates-base.js";

const { PI, sin, cos, abs, min, max, round, sqrt } = Math;

/* A stack of split firewood, its ends towards the front: halves, wedges and a few round branches in three tones, with dark gaps between them
   and an uneven top that is lower to the right. The same stack every time. The logs are about 10 cm wide, and wider in a big stack so that it stays light to draw. */
const splitLogs = (f, u1, u2, w1, w2, y1, y2) => {
  let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const W = u2 - u1, H = y2 - y1, s = max(.1, sqrt(W * H / 255)), rows = max(2, round(H / (s * .8))), rh = H / rows, ends = { cut: [], cut2: [], cut3: [] }, bark = [];
  const reach = (r) => r >= rows ? 0 : W * (rows < 5 ? 1 : r === rows - 1 ? .58 : r === rows - 2 ? .8 : 1);
  for (let r = 0; r < rows; r++) {
    const wide = reach(r), next = reach(r + 1), n = max(1, round(wide / s) + (r % 2)), k = N(n, () => rnd(.72, 1.28)), sum = k.reduce((a, v) => a + v, 0); let u = u1;
    f.box("log", u1, u1 + (next && next < wide ? next : wide - (wide < W ? s * .3 : 0)), w1 + .05, w2 - .01, y1 + r * rh, y1 + (r + (next ? 1 : .45)) * rh);
    if (next && next < wide) f.box("log", u1 + next, u1 + wide - s * .3, w1 + .05, w2 - .01, y1 + r * rh, y1 + (r + .45) * rh);
    k.forEach((v, i) => {
      const own = wide * v / sum, cu = u + own / 2, y = y1 + (r + .5) * rh, ru = own * .57, ry = rh * .62, kind = rnd(), rad = PI / 180; let p;
      if (kind < .42) { const a = (rnd() < .5 ? 0 : 180) + rnd(-16, 16), side = cos(a * rad) < 0 ? .8 : -.8; p = N(5, (j) => [cos((a + 45 * j) * rad), 1.7 * sin((a + 45 * j) * rad) + side]); }
      else if (kind < .88) { const a = (rnd() < .5 ? 90 : 270) + rnd(-38, 38); p = [180, -58, -18, 22, 60].map((g) => [cos((a + g) * rad), sin((a + g) * rad)]); }
      else p = N(6, (j) => [.8 * cos((60 * j + 12) * rad), .9 * sin((60 * j + 12) * rad)]);
      const q = p.map(([a, c]) => [min(u2, max(u1, cu + ru * max(-1, min(1, a)))), max(y1, y + ry * max(-1, min(1, c)))]), w = w1 + .035 * (r % 2 * 2 + i % 2 + rnd(.15, .85)) / 4, t = rnd();   // never as far out as a neighbour, whose end it overlaps
      ends[t < .42 ? "cut" : t < .78 ? "cut2" : "cut3"].push(q.map(([a, c]) => [a, w, c]));
      if (u + own > u1 + next + .01 || (wide < W && i === n - 1)) {   // bark on what is seen of a log that lies open: its upper side and the side towards the lower part
        const e = w2 - rnd(.01, .05); q.forEach(([a, c], j) => { const [g, m] = q[(j + 1) % q.length]; if (g - a < .004) bark.push([[a, w, c], [a, e, c], [g, e, m], [g, w, m]]); });
      }
      u += own;
    });
  }
  for (const [c, l] of Object.entries(ends)) f.sheet(c, l, [0]); f.sheet("log", bark, [0]);
};

/* A shed with a roof that slopes one way and a door with crossed boards in one end. The low side is the front.
   Without a choice it has the door in the left end and no eaves at the back. eaves: the roof reaches out on all four sides, as far as eaves do whatever the size of the shed, it slopes 1:9,
   and there are corner boards and a light door with the cross in the colour of the walls. right: the door is in the right end. */
const slopingShed = ({ eaves = false, right = false } = {}) => model((f, b, d, h) => {
  const e = eaves ? min(.2, b * .06) : b * .0445, w = eaves ? min(.3, d * .12) : d * .1, back = eaves ? d - min(.2, d * .08) : d - .01, t = eaves ? min(.14, h * .06) : h * .056, r = eaves ? min(d / 9, h * .3) : h * .1, y = eaves ? h - t - r : h * .845;
  const Y = (v) => y + r * (v / d), U = (u) => right ? b - u : u, box = (c, u1, u2, ...rest) => f.box(c, min(U(u1), U(u2)), max(U(u1), U(u2)), ...rest);
  f.loft("a", [e, b - e].map((u) => [[u, w, 0], [u, back, 0], [u, back, Y(back)], [u, w, Y(w)]])); f.loft("roof", [0, b].map((u) => [[u, 0, Y(0)], [u, d, Y(d)], [u, d, Y(d) + t], [u, 0, Y(0) + t]]));
  const D2 = eaves ? max(back - .16, back - d * .08) : 0, D1 = eaves ? max(D2 - 1.18, w + .1) : d * .56, E2 = eaves ? D2 : min(D1 + 1.14, d * .95), T = eaves ? .09 : .07, H = min(2.04, y * .96), [leaf, cross] = eaves ? ["b", "a"] : ["a", "b"];
  const board = (w1, y1, w2, y2, o, q) => { const l = Math.hypot(w2 - w1, y2 - y1), p = -(y2 - y1) / l * T * .7, s = (w2 - w1) / l * T * .7; f.loft(cross, [e - o, e - q].map((u) => [[U(u), w1 + p, y1 + s], [U(u), w1 - p, y1 - s], [U(u), w2 - p, y2 - s], [U(u), w2 + p, y2 + s]])); };
  box("b", e - .042, e, D1, E2, 0, H); box(leaf, e - .062, e - .042, D1 + T, E2 - T, 0, H - T); board(D1 + T + .05, .06, E2 - T - .05, H - T - .04, .08, .062); board(E2 - T - .05, .06, D1 + T + .05, H - T - .04, .08, .062);
  if (eaves) for (const u of [e, b - e]) for (const v of [w, back]) f.loft("b", [u - .05, u + .05].map((q) => [[q, v - .05, 0], [q, v + .05, 0], [q, v + .05, Y(v + .05)], [q, v - .05, Y(v - .05)]]));
});

export const drawings = () => ({
  pitchedShed: slopingShed(),
  eavesShedLeft: slopingShed({ eaves: true }),
  eavesShedRight: slopingShed({ eaves: true, right: true }),
  /* Playhouse with a pitched roof over a small veranda, a scalloped gable board, railings, a door and a side window. */
  porchPlayhouse: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 304.2, 389.6, 232), G = (c, w, u1, u2, y1, y2) => f.sheet(c, [[P(u1, w, y1), P(u2, w, y1), P((u1 + u2) / 2, w, y2)]]); B("a", 22, 282.2, 112, 369.6, 0, 152); G("a", 112, 22, 282.2, 152, 232); G("a", 369.6, 22, 282.2, 152, 232);
    f.loft("b", [0, 389.6].map((w) => [P(2, w, 147), P(152.1, w, 231), P(152.1, w, 232), P(2, w, 148)])); f.loft("b", [0, 389.6].map((w) => [P(302.2, w, 147), P(152.1, w, 231), P(152.1, w, 232), P(302.2, w, 148)])); for (const u of [0, 302.2]) B("trim", u, u + 2, 0, 389.6, 134, 147);
    B("deck", 22.4, 281.8, 10, 112, 0, 14); B("door", 122.1, 182.1, 108, 112, 0, 132); for (const u of [22, 275.2]) { B("trim", u, u + 7, 5, 12, 7, 132); B("trim", u + 1.5, u + 5.5, 12, 112, 57, 64); } B("trim", 22, 282.2, 2, 8, 132, 142); B("trim", 149.1, 155.1, 2, 8, 142, 222);
    f.sheet("trim", [2, 302.2].map((u) => [P(u, 4.9, 132), P(152.1, 4.9, 217), P(152.1, 4.9, 232), P(u, 4.9, 147)])); for (const k of N(14, (k) => 22 + 18.586 * k)) G("trim", 5, k + 18.586, k, 132, 123);
    B("glass", 282.2, 283.7, 190.8, 290.8, 62, 117); for (const [p, q, r, s] of [[185.8, 295.8, 56, 62], [185.8, 295.8, 117, 122], [185.8, 190.8, 62, 117], [290.8, 295.8, 62, 117], [238.4, 243.4, 62, 117]]) B("trim", 282.2, 286.2, p, q, r, s);
  }),
  /* Open wood store with slats at the back, a sloping roof and stacked split logs. The open side is the front. */
  slopedWoodStore: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 279, 109.6, 170); B("a", 12, 267, 12, 97.6, 0, 17); for (const u of [12, 262]) f.loft("a", [u, u + 5].map((v) => [P(v, 12, 17), P(v, 97.6, 17), P(v, 97.6, 153), P(v, 12, 152)])); const n = max(2, round(h * .7 / .3)); for (const k of N(n, (k) => 32 + 90 * k / (n - 1))) B("a", 17, 262, 93.6, 97.6, k, k + 10);
    f.loft("b", [0, 279].map((u) => [P(u, 0, 169), P(u, 109.6, 151), P(u, 109.6, 152), P(u, 0, 170)])); B("a", 17, 262, 12, 16, 138, 151);
    const [u1, w1, y1] = P(17.5, 20, 17), [u2, w2, y2] = P(261.5, 92, 131); splitLogs(f, u1, u2, w1, w2, y1, y2);
  }),
  /* Greenhouse with a sliding door in the gable that faces the front. The floor is open, so that plants can stand in it. In winter the roof is covered with snow. */
  greenhouse: (b, d, h, roof, lift, open, season) => {
    const f = frame(b, d), E = h * .622, t = .03, r = .014, m = b / 2, top = h - r, Y = (u) => E + (top - E) * (1 - abs(u - m) / m), n = max(2, round(d / .62)), W = N(n + 1, (k) => r + (d - 2 * r) * k / n), rod = (p, q) => f.pipe("b", [p, q], r, 4);
    for (const w of W) f.pipe("b", [[r, w, 0], [r, w, E], [m, w, top], [b - r, w, E], [b - r, w, 0]], r, 4);
    for (const u of [r, b - r]) for (const y of [.05, E * .52, E]) rod([u, 0, y], [u, d, y]); rod([m, 0, top], [m, d, top]);
    const dw = min(.62, b * .42), u1 = m - dw / 2, u2 = m + dw / 2, dh = min(1.66, Y(u1) - .05); for (const y of [.05, E]) rod([0, d - r, y], [b, d - r, y]); for (const y of [.05, dh]) { if (y > 1) rod([r + (y - E) / (top - E) * m, r, y], [b - r - (y - E) / (top - E) * m, r, y]); else { rod([0, r, y], [u1, r, y]); rod([u2, r, y], [b, r, y]); } }
    for (const u of [u1, u2]) rod([u, r, 0], [u, r, Y(u)]); for (const u of [b * .33, b * .67]) rod([u, d - r, 0], [u, d - r, Y(u)]);
    const g = .004, z = d - r; f.sheet("glass", [
      ...[g, b - g].map((u) => [[u, 0, .05], [u, d, .05], [u, d, E], [u, 0, E]]), ...[0, b].map((u) => [[u, 0, E], [u, d, E], [m, d, top], [m, 0, top]]), [[0, z, .05], [b, z, .05], [b, z, E], [m, z, top], [0, z, E]],
      [[0, r, .05], [u1, r, .05], [u1, r, Y(u1)], [0, r, E]], [[u2, r, .05], [b, r, .05], [b, r, E], [u2, r, Y(u2)]], [[u1, r, dh], [u2, r, dh], [u2, r, Y(u2)], [m, r, top], [u1, r, Y(u1)]]], [0]);
    { const o = .012, w = .004, a = u1 + o, e = u2 - o; f.pipe("b", [[a, w, .04], [a, w, dh - .02], [e, w, dh - .02], [e, w, .04]], .011, 4, true); f.pipe("b", [[a, w, dh * .48], [e, w, dh * .48]], .011, 4); f.sheet("glass", [[[a, w, .04], [e, w, .04], [e, w, dh - .02], [a, w, dh - .02]]], [0]); }
    /* A roof vent on the right side. */
    const [p, q] = [W[min(1, n - 1)], W[min(2, n)]], S = (k) => [m + m * k, E + (top - E) * (1 - k) + .02]; f.pipe("b", [[S(.06)[0], p, S(.06)[1]], [S(.06)[0], q, S(.06)[1]], [S(.6)[0], q, S(.6)[1]], [S(.6)[0], p, S(.6)[1]]], .012, 4, true);
    if (season?.snow) { const c = .05; f.loft("snow", [0, d].map((w) => [[m, w, h + c], [b + .01, w, E + c], [b + .01, w, E + .012], [m, w, h + .004], [-.01, w, E + .012], [-.01, w, E + c]])); }
    return f.out;
  },
  /* Barrel sauna: lying staves with steel bands, shingles over the upper part, and a glass door behind a small porch. The door is in the front. */
  barrelSauna: model((f, b, d, h) => {
    const m = b / 2, y0 = .07, t = .025, rx = b / 2, ry = (h - y0 - t) / 2, c = y0 + ry, n = 32, P = (a, w, e = 0) => [m + (rx + e) * cos(a), w, c + (ry + e) * sin(a)], G = (k) => 2 * PI * k / n, wall = min(.4, d * .18), arc = (a1, a2, q) => N(q, (k) => [a1 + (a2 - a1) * k / q, a1 + (a2 - a1) * (k + 1) / q]);
    for (const [col, odd] of [["a", 0], ["seam", 1]]) f.sheet(col, N(n, (k) => k).filter((k) => k % 2 === odd).map((k) => [P(G(k), 0), P(G(k), d), P(G(k + 1), d), P(G(k + 1), 0)]), [0]);
    f.sheet("a", arc(0, 2 * PI, n).map(([p, q]) => [P(p, 0), P(q, 0), P(q, 0, -.045), P(p, 0, -.045)]), [0]); f.sheet("a", arc(0, 2 * PI, n).map(([p, q]) => [P(p, 0, -.045), P(q, 0, -.045), P(q, wall, -.045), P(p, wall, -.045)]), [0]);
    const bars = max(8, round(b / .16)), R = .99, Z = (u) => ry * R * Math.sqrt(max(0, 1 - ((u - m) / (rx * R)) ** 2)), end = (w) => { for (const [col, odd] of [["a", 0], ["seam", 1]]) f.sheet(col, N(bars, (k) => k).filter((k) => k % 2 === odd).map((k) => { const [p, q] = [k, k + 1].map((v) => m - rx * R + 2 * rx * R * v / bars), x = (p + q) / 2; return [[p, w, c - Z(p)], [x, w, c - Z(x)], [q, w, c - Z(q)], [q, w, c + Z(q)], [x, w, c + Z(x)], [p, w, c + Z(p)]]; }), [0]); };
    end(wall); end(d - .03);
    const dw = min(.7, b * .34), u1 = m - dw / 2, u2 = m + dw / 2, y1 = c - Z(u1 - .1) + .05, y2 = min(y1 + 1.8, c + Z(u1) - .04); f.box("b", u1, u2, wall - .03, wall, y1, y2); f.box("pane", u1 + .06, u2 - .06, wall - .038, wall - .03, y1 + .06, y2 - .06); f.box("metal", u2 - .055, u2 - .035, wall - .075, wall - .055, (y1 + y2) / 2 - .17, (y1 + y2) / 2 + .17); for (const v of [-.14, .14]) f.box("metal", u2 - .055, u2 - .035, wall - .055, wall - .03, (y1 + y2) / 2 + v - .01, (y1 + y2) / 2 + v + .01); f.box("a", u1 - .08, u2 + .08, .03, wall, y1 - .045, y1 - .01);
    f.rings("metal", [[m + b * .27, wall - .012, .05, .012, c + ry * .36], [m + b * .27, wall - .012, .05, .012, c + ry * .46]], 8);
    for (const w of [wall * .55, d / 2, d - .16]) f.sheet("metal", arc(PI * .86, PI * 2.14, 18).map(([p, q]) => [P(p, w - .02, .003), P(p, w + .02, .003), P(q, w + .02, .003), P(q, w - .02, .003)]), [0]);
    const A = arc(PI * .13, PI * .87, 14); f.sheet("roof", [...A.map(([p, q]) => [P(p, 0, t), P(p, d, t), P(q, d, t), P(q, 0, t)]), ...[0, d].flatMap((w) => A.map(([p, q]) => [P(p, w, t), P(q, w, t), P(q, w, .003), P(p, w, .003)])), ...[PI * .13, PI * .87].map((a) => [P(a, 0, t), P(a, d, t), P(a, d), P(a, 0)])], [0]);
    for (const w of [d * .14, d / 2, d * .86]) f.loft("b", [w - .05, w + .05].map((v) => [[m, v, 0], [m + rx * .6, v, 0], ...[.6, .45, .25, 0, -.25, -.45, -.6].map((x) => [m + rx * x, v, c - ry * Math.sqrt(1 - x * x) + .004]), [m - rx * .6, v, 0]]));
  }),
});

/* Copied from catalog.json by: node tests/check-catalogue.mjs --write */
export const rows = {
  pitchedShed: {"group":"Outdoor","m":[442,300,254],"f":["#8a3b34","#fdfbf6"],"modeKey":"floor","carries":"roof","template":"pitchedShed","pal":{"roof":"#6c707b"}},
  eavesShedLeft: {"group":"Outdoor","m":[450,320,270],"f":["#cdccc4","#fdfbf6"],"modeKey":"floor","place":"outdoor","carries":"roof","template":"eavesShedLeft","pal":{"roof":"#6c707b"}},
  eavesShedRight: {"group":"Outdoor","m":[450,320,270],"f":["#cdccc4","#fdfbf6"],"modeKey":"floor","place":"outdoor","carries":"roof","template":"eavesShedRight","pal":{"roof":"#6c707b"}},
  porchPlayhouse: {"group":"Outdoor","m":[161,248,251],"f":["#8a3b34","#3a3d42"],"modeKey":"floor","template":"porchPlayhouse","pal":{"trim":"#fdfbf6","deck":"#b88c60","door":"#6393d4","glass":"#9ccbea"}},
  slopedWoodStore: {"group":"Outdoor","m":[279,109.6,170],"f":["#8a6a48","#3a3d42"],"modeKey":"floor","carries":"roof","template":"slopedWoodStore","pal":{"log":"#43342a","cut":"#c79c69","cut2":"#a27d54","cut3":"#7a6652"}},
  greenhouse: {"group":"Outdoor","m":[193,319,196],"f":["#cfe6e4","#8f9a96"],"modeKey":"floor","seasons":true,"pal":{"snow":"#f4f8fd"},"template":"greenhouse"},
  barrelSauna: {"group":"Outdoor","m":[220,240,220],"f":["#c08d5a","#5b4330"],"modeKey":"floor","linking":["climate","sensor"],"place":"outdoor","pal":{"seam":"#ab7947","roof":"#3b3d41","pane":"#3c4a4f","metal":"#a9afb4"},"template":"barrelSauna"},
};
