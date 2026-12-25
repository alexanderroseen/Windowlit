/* Catalogue drawings: textiles. */
import { N, model, wheel } from "./home-templates-base.js";

const { PI, sin, cos, abs, floor, min, max, round } = Math;

export const drawings = () => ({
  /* Dark roll of a blind that is up, along the top of a window. Connected to a cover it has a cloth too, q1, that reaches 110 cm down: from 200 cm above the floor to a window sill. When it is up it is hidden in the roll.
     More than 20 cm high it is a blind that is down: the roll is at the top, and the cloth fills the rest of the height. */
  rolledBlind: model((f, b, d, h) => {
    const own = h > 0.2, c = own ? "a" : "q1", r = own ? min(d, 0.12) : h, y = h - r, low = own ? 0 : -1.1, top = y + r * 0.9; wheel(f, "a", 0.01, b - 0.01, d / 2, y + r / 2, d / 2, r / 2, 10); for (const u of [0, b - 0.01]) f.box("b", u, u + 0.01, d * 0.2, d, y + r * 0.2, y + r * 0.8);
    f.part("up", () => { f.box(c, 0.015, b - 0.015, d / 2 - 0.001, d / 2 + 0.001, low, top); f.box(c, 0.015, b - 0.015, d / 2 - min(0.006, d * 0.1), d / 2 + min(0.006, d * 0.1), low, low + 0.025); });
  }),
  /* Door mat with rounded corners and fine ribs. */
  ribbedDoorMat: model((f, b, d, h) => {
    const r = min(0.04, b * 0.1, d * 0.1), n = max(4, min(30, round(d / 0.025))), edge = (y) => [[b - r, r, -1], [b - r, d - r, 0], [r, d - r, 1], [r, r, 2]].flatMap(([u, w, k]) => N(5, (j) => { const a = PI / 2 * (k + j / 4); return [u + r * cos(a), w + r * sin(a), y]; }));
    f.loft("b", [edge(0), edge(h * 0.7)]); const s = (d - 0.02) / n; for (const k of N(n, (k) => k)) { const i = k && k < n - 1 ? 0.01 : r * 0.6; f.box("a", i, b - i, 0.01 + k * s + s * 0.12, 0.01 + (k + 1) * s - s * 0.12, h * 0.7, h); }
  }),
  /* Woven rag rug with knotted fringes at both ends. */
  fringedRagRug: model((f, b, d, h) => {
    const e = min(0.07, d * 0.1), n = max(6, min(40, round((d - 2 * e) / 0.028))), s = (d - 2 * e) / n, m = max(5, min(24, round(b / 0.04))), rnd = (k) => { const v = sin(k * 12.99) * 43758.55; return v - Math.floor(v); };
    for (const k of N(n, (k) => k)) { const i = 0.006 * rnd(k + 3); f.box(k * 7 % 5 < 3 ? "a" : "b", i, b - i, e + k * s, e + (k + 1) * s, 0, h * (0.8 + 0.2 * rnd(k))); }
    f.sheet("a", N(m, (k) => k).flatMap((k) => [[e, -1], [d - e, 1]].map(([w, g]) => { const u = (k + 0.5) * b / m, v = u + (rnd(k + g) - 0.5) * 0.03, l = e * (k % 5 ? 0.75 + 0.25 * rnd(k + 9) : 1), y = h * 0.4; return [[u - 0.005, w, y], [u + 0.005, w, y], [v + 0.004, w + g * l, h * 0.1], [v - 0.004, w + g * l, h * 0.1]]; })), [0]);
  }),
  /* Round shaggy rug: an uneven pile in two close tones. */
  roundShaggyRug: model((f, b, d, h) => {
    const m = max(3, min(9, round(min(b, d) / 0.1))), n = 28, rnd = (i, k) => { const v = sin(i * 12.99 + k * 78.23) * 43758.55; return v - Math.floor(v); }, parts = { a: [], b: [] };
    const q = (i, k) => { k %= n; const r = i === m ? 1 : (i + (i ? (rnd(k, i) - 0.5) * 0.5 : 0)) / m, a = 2 * PI * (k + (i && i < m ? (rnd(i, k) - 0.5) * 0.5 : 0)) / n; return [b / 2 * (1 + r * cos(a)), d / 2 * (1 + r * sin(a)), h * (i === m ? 0.45 : 0.55 + 0.45 * rnd(i, i ? k : 0))]; };
    for (const i of N(m, (i) => i)) for (const k of N(n, (k) => k)) parts[rnd(i + 3, k + 7) < 0.6 ? "a" : "b"].push(i ? [q(i, k), q(i, k + 1), q(i + 1, k + 1), q(i + 1, k)] : [q(0, 0), q(1, k + 1), q(1, k)]);
    f.rings("b", [[b / 2, d / 2, b / 2, d / 2, 0], [b / 2, d / 2, b / 2, d / 2, h * 0.44]], n); for (const [c, quads] of Object.entries(parts)) f.sheet(c, quads, [0]);
  }),
  /* Panel curtain drawn to the right on a track: bars at the top and bottom, a pull rod and thin leaf lines in the cloth. The track has a colour of its own: Walk around measures each colour as one box, and the way beside the panel must stay open. */
  panelCurtainTrack: model((f, b, d, h) => {
    const W = min(0.62, b * 0.5), u1 = b - W, w = d / 2, y = h - 0.055, t = 0.008; f.box("track", 0, b, d * 0.12, d * 0.84, y, h - 0.015); f.pipe("track", [[0, w, h - 0.01], [b, w, h - 0.01]], 0.01, 8); for (const u of [b * 0.12, b * 0.88]) f.box("track", u - 0.02, u + 0.02, 0, d, h - 0.03, h - 0.005);
    f.box("b", u1, b, w - t, w + t, 0.02, y); f.box("a", u1, b, w - t - 0.003, w + t + 0.003, y - 0.03, y); f.box("a", u1, b, w - t - 0.003, w + t + 0.003, 0, 0.022); f.pipe("a", [[u1 + 0.006, w - t - 0.008, y - 0.03], [u1 + 0.006, w - t - 0.008, max(0.1, h * 0.42)]], 0.004, 6);
    const P = (p, q) => [u1 + W * p, w - t - 0.0015, 0.03 + (y - 0.07) * q], line = (l) => l.map((v) => P(...v)); f.bands("line", [line([[0.35, 0], [0.42, 0.2], [0.55, 0.45], [0.75, 0.72]]), line([[0.42, 0], [0.5, 0.22], [0.62, 0.45], [0.8, 0.68]]), ...[0.08, 0.2, 0.32, 0.44, 0.56, 0.68].flatMap((q, k) => { const p = 0.37 + 0.55 * q; return [line([[p, q], [p + 0.12, q + 0.07], [p + 0.27, q + 0.085]]), line([[p, q], [p - 0.1, q + 0.09], [p - 0.2 - 0.02 * (k % 2), q + 0.12]])]; })], [0.003, 0, 0.003]);
  }),
  /* Patterned rug in an oriental style: a border with a row of diamonds, a medallion in the middle and a quarter of it in every corner. The size decides how many diamonds there are.
     Only three heights, and nothing on top of something else with less than two millimetres between: the card rounds to whole millimetres. */
  patternedRug: model((f, b, d, h) => {
    const s = min(b, d), e = s * 0.035, k = s * 0.15, t = s * 0.012, low = h * 0.7, flat = (c, y, quads) => f.sheet(c, quads.map((q) => q.map(([u, w]) => [u, w, y])), [0]), gem = (u, w, p, q) => [[u - p, w], [u, w - q], [u + p, w], [u, w + q]];
    const line = (i, o) => [[i, b - i, i, o], [i, b - i, d - o, d - i], [i, o, o, d - o], [b - o, b - i, o, d - o]].map(([u1, u2, w1, w2]) => [[u1, w1], [u2, w1], [u2, w2], [u1, w2]]);
    f.box("b", 0, b, 0, d, 0, h * 0.5); flat("light", low, [...line(e, e + t), ...line(k - t, k)]); flat("a", low, [[[k, k], [b - k, k], [b - k, d - k], [k, d - k]]]);
    const c = (e + t + k - t) / 2, g = (k - e) * 0.28, row = (l) => { const n = max(2, round((l - 2 * c) / (g * 3))); return N(n + 1, (j) => c + (l - 2 * c) * j / n); };
    for (const [u, w] of [...row(b).flatMap((u) => [[u, c], [u, d - c]]), ...row(d).slice(1, -1).flatMap((w) => [[c, w], [b - c, w]])]) { flat("accent", low, [gem(u, w, g, g)]); flat("light", h, [gem(u, w, g * 0.45, g * 0.45)]); }
    /* A lobed shape in bands from the outside in: at(q, j) is the point j of the outline with the size q. */
    const P = (b - 2 * k) * 0.36, Q = (d - 2 * k) * 0.34, bands = (n, at, list) => list.forEach(([c2, q], i) => { const z = list[i + 1]?.[1] || 0; flat(c2, h, N(n, (j) => (z ? [at(q, j), at(q, j + 1), at(z, j + 1), at(z, j)] : [at(q, j), at(q, j + 1), at(0, 0)]))); });
    const star = (q, j) => { const v = PI * j / 16, r = q * (1 - 0.1 * abs(sin(4 * v))); return [b / 2 + P * r * cos(v), d / 2 + Q * r * sin(v)]; }; bands(32, star, [["light", 1], ["b", 0.92], ["light", 0.6], ["accent", 0.54], ["light", 0.24]]); flat("light", h, [-1, 1].map((v) => gem(b / 2, d / 2 + v * Q * 1.16, P * 0.12, Q * 0.12)));
    for (const [u, w, x, y] of [[k, k, 1, 1], [b - k, k, -1, 1], [b - k, d - k, -1, -1], [k, d - k, 1, -1]]) bands(8, (q, j) => { const v = PI * j / 16, r = q * (1 - 0.12 * abs(sin(4 * v))); return [u + x * P * 0.8 * r * cos(v), w + y * Q * 0.62 * r * sin(v)]; }, [["light", 1], ["b", 0.9], ["accent", 0.42]]);
  }),
  /* Woven rug with stripes along its depth, uneven in width and in five close tones of the first colour. The second colour is the edge. */
  stripedRug: model((f, b, d, h) => {
    const e = min(0.035, b * 0.05), n = max(6, min(70, round((b - 2 * e) / 0.045))), rnd = (k) => { const v = sin(k * 12.99) * 43758.55; return v - floor(v); }, s = (b - 2 * e) / n, at = (k) => e + s * (k + (k && k < n ? (rnd(k) - 0.5) * 0.7 : 0)), tone = ["a", "a+6", "a-6", "a+3", "a-10"], parts = {};
    f.box("b", 0, b, 0, d, 0, h * 0.8);
    for (const k of N(n, (k) => k)) { const cut = [e, ...(rnd(k + 40) < 0.6 ? [d * (0.2 + 0.6 * rnd(k + 90))] : []), d - e]; cut.slice(1).forEach((w, j) => (parts[tone[floor(rnd(k * 3 + j * 7 + 5) * 5)]] ||= []).push([[at(k), cut[j], h], [at(k), w, h], [at(k + 1), w, h], [at(k + 1), cut[j], h]])); }
    for (const [c, quads] of Object.entries(parts)) f.sheet(c, quads, [0]);
  }),
  /* Runner with thin lines across, evenly spaced along its depth. */
  linedRug: model((f, b, d, h) => {
    const n = max(3, min(40, round(d / 0.143))), s = d / n; f.box("a", 0, b, 0, d, 0, h * 0.85); f.sheet("b", N(n, (k) => [(k + 0.5) * s - 0.006, (k + 0.5) * s + 0.006]).map(([u, w]) => [[0, u, h], [0, w, h], [b, w, h], [b, u, h]]), [0]);
  }),
  /* Rug with large round spots in the second colour: one row on a runner, more rows on a wider rug. */
  spottedRug: model((f, b, d, h) => {
    const rows = max(1, min(8, round(d / 0.55))), cols = max(1, min(16, round(b / 0.42))), R = 0.44 * min(d / rows, b / cols), n = 18;
    f.box("a", 0, b, 0, d, 0, h * 0.8);
    f.sheet("b", N(rows * cols, (k) => { const u = (k % cols + 0.5) * b / cols, w = (floor(k / cols) + 0.5) * d / rows; return N(n, (g) => { const v = -2 * PI * g / n; return [u + R * cos(v), w + R * sin(v), h]; }); }), [0]);
  }),
  /* Square cushion that leans backwards, thickest in the middle, with a piped edge. Lay it on a sofa, a bed or a bench. */
  throwCushion: model((f, b, d, h) => {
    const T = d * 0.66, lean = d - T, edge = N(20, (k) => { const s = k % 5 / 5 * 2 - 1, q = 1 - 0.07 * (1 - s * s); return [[s, -q], [q, s], [-s, q], [-q, -s]][floor(k / 5)]; });
    const ring = (s, z) => edge.map(([x, y]) => { const v = h / 2 + y * s * h / 2; return [b / 2 + x * s * b / 2, z * T / 2 + lean * v / h, v]; });
    const body = [[0.3, -1], [0.62, -0.8], [0.86, -0.42], [0.985, -0.06], [0.985, 0.06], [0.86, 0.42], [0.62, 0.8], [0.3, 1]].map(([s, z]) => ring(s, z)), all = body.flat().map((q) => q[1]), low = min(...all), k = d / (max(...all) - low), fit = (o) => o.map(([u, w, y]) => [u, (w - low) * k, y]);   // the size counts the bulge and the lean together
    f.loft("a", body.map(fit)); f.pipe("b", fit(ring(0.985, 0)), min(0.006, T * 0.06), 4, true);
  }),
  /* Venetian blind: a rail, thin slats that lean a little, two cords and a stick to turn them with. */
  venetianBlind: model((f, b, d, h) => {
    const top = min(.045, h * .2), y = h - top, foot = .016, n = min(60, max(3, round((y - foot) / .031))), s = (y - foot) / n, m = d / 2, q = min(.0175, d * .45);
    f.box("a", 0, b, 0, d, y, h); f.box("b", .05, .056, 0, .006, y - min(.7, y * .6), y);
    f.part("up", () => { f.box("a", .004, b - .004, m - q, m + q, 0, foot); for (const u of [b * .15, b * .85]) f.box("a", u - .002, u + .002, m - .002, m + .002, foot, y); N(n, (k) => { const v = foot + (k + .5) * s; f.loft("a", [.006, b - .006].map((u) => [[u, m - q, v - .007], [u, m + q, v + .005], [u, m + q, v + .007], [u, m - q, v - .005]])); }); });
  }),
  /* Mosquito net shaped as a box, hung over a bed: drawn as threads, so that the bed is seen through it. */
  mosquitoNet: model((f, b, d, h) => {
    const t = .004, put = (lines, v) => f.bands("a", lines, v), nu = max(4, round(b / .1)), nw = max(4, round(d / .1)), nTall = max(4, round(h / .11)), U = N(nu + 1, (k) => .003 + (b - .006) * k / nu), W = N(nw + 1, (k) => .003 + (d - .006) * k / nw), Y = N(nTall - 1, (k) => h * (k + 1) / nTall);
    put(U.flatMap((u, k) => [0, d].map((w) => [[u, w, 0], [u, w, h]])).concat(U.map((u) => [[u, 0, h - .001], [u, d, h - .001]])), [t, 0, 0]); put(W.flatMap((w) => [0, b].map((u) => [[u, w, 0], [u, w, h]])).concat(W.map((w) => [[0, w, h - .001], [b, w, h - .001]])), [0, t, 0]);
    put(Y.map((y) => [[0, 0, y], [b, 0, y], [b, d, y], [0, d, y], [0, 0, y]]), [0, 0, t]); for (const y of [.02, h - .02]) f.bands("b", [[[0, 0, y], [b, 0, y], [b, d, y], [0, d, y], [0, 0, y]]], [0, 0, .04]);
    for (const [u, w] of [[0, 0], [b, 0], [b, d], [0, d]]) f.box("b", max(0, u - .012), min(b, u + .012), max(0, w - .012), min(d, w + .012), 0, h); f.sheet("b", [[[b * .47, .001, .04], [b * .53, .001, .04], [b * .505, .001, h - .04], [b * .495, .001, h - .04]]], [0]);
  }),
  /* Tatami mat: woven rush across the mat, and a cloth edge along both long sides. */
  tatami: model((f, b, d, h) => {
    const long = d >= b, e = min(.032, min(b, d) * .08), n = min(60, max(8, round(max(b, d) / .06))), t = .001, y = h - t; f.box("a", long ? e : 0, long ? b - e : b, long ? 0 : e, long ? d : d - e, 0, y);
    for (const s of [0, 1]) long ? f.box("b", s ? b - e : 0, s ? b : e, 0, d, 0, h) : f.box("b", 0, b, s ? d - e : 0, s ? d : e, 0, h);
    f.sheet("weave", N(n, (k) => { const p = max(b, d) * (k + .5) / n, q = [[e, p - .003], [min(b, d) - e, p - .003], [min(b, d) - e, p + .003], [e, p + .003]]; return q.map(([i, j]) => (long ? [i, j, y + .0005] : [j, i, y + .0005])); }), [0]);
  }),
  /* Mosquito net shaped as a box, hung over a bed: thin cloth with threads in it, so that the bed is seen through it. */
  mosquitoNet: model((f, b, d, h) => {
    const t = .004, put = (lines, v) => f.bands("a", lines, v), nu = max(4, round(b / .1)), nw = max(4, round(d / .1)), nTall = max(4, round(h / .11)), U = N(nu + 1, (k) => .003 + (b - .006) * k / nu), W = N(nw + 1, (k) => .003 + (d - .006) * k / nw), Y = N(nTall - 1, (k) => h * (k + 1) / nTall);
    put(U.flatMap((u, k) => [0, d].map((w) => [[u, w, 0], [u, w, h]])).concat(U.map((u) => [[u, 0, h - .001], [u, d, h - .001]])), [t, 0, 0]); put(W.flatMap((w) => [0, b].map((u) => [[u, w, 0], [u, w, h]])).concat(W.map((w) => [[0, w, h - .001], [b, w, h - .001]])), [0, t, 0]);
    put(Y.map((y) => [[0, 0, y], [b, 0, y], [b, d, y], [0, d, y], [0, 0, y]]), [0, 0, t]); for (const y of [.02, h - .02]) f.bands("b", [[[0, 0, y], [b, 0, y], [b, d, y], [0, d, y], [0, 0, y]]], [0, 0, .04]);
    for (const [u, w] of [[0, 0], [b, 0], [b, d], [0, d]]) f.box("b", max(0, u - .012), min(b, u + .012), max(0, w - .012), min(d, w + .012), 0, h); f.sheet("glass", [[0, 0, b, 0], [b, 0, b, d], [b, d, 0, d], [0, d, 0, 0]].map(([p, q, u, w]) => [[p, q, 0], [u, w, 0], [u, w, h], [p, q, h]]).concat([[[0, 0, h], [b, 0, h], [b, d, h], [0, d, h]]]), [0]); f.sheet("b", [[[b * .47, .001, .04], [b * .53, .001, .04], [b * .505, .001, h - .04], [b * .495, .001, h - .04]]], [0]);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  rolledBlind: {"group":"Textiles","m":[138,6,6],"f":["#4d4e52","#9aa0a8"],"modeKey":"floor","mount":"wall","up":200,"template":"rolledBlind","linking":"cover"},
  ribbedDoorMat: {"group":"Textiles","m":[80,50,1.2],"f":["#5c5e63","#2a2b30"],"modeKey":"floor","template":"ribbedDoorMat"},
  fringedRagRug: {"group":"Textiles","m":[60,90,1.5],"f":["#e9e4d8","#d6cfbf"],"modeKey":"floor","template":"fringedRagRug"},
  throwCushion: {"group":"Textiles","m":[45,22,43],"f":["#8b8d92","#74767b"],"modeKey":"surface","template":"throwCushion"},
  roundShaggyRug: {"group":"Textiles","m":[80,80,3],"f":["#a39a92","#8a827b"],"modeKey":"floor","template":"roundShaggyRug"},
  panelCurtainTrack: {"group":"Textiles","m":[135,6,225],"f":["#c9ccd1","#23252d"],"modeKey":"floor","template":"panelCurtainTrack","pal":{"line":"#4a4e58","track":"#d6d9dd"}},
  patternedRug: {"group":"Textiles","m":[160,230,1],"f":["#8a3b34","#2f3f5c"],"modeKey":"floor","pal":{"light":"#e6dcc8","accent":"#b98a4e"},"template":"patternedRug"},
  stripedRug: {"group":"Textiles","m":[200,300,1.2],"f":["#c9c0b0","#b3a894"],"modeKey":"floor","template":"stripedRug"},
  linedRug: {"group":"Textiles","m":[70,200,0.8],"f":["#ded7ca","#606166"],"modeKey":"floor","template":"linedRug"},
  spottedRug: {"group":"Textiles","m":[70,300,0.7],"f":["#dad5ca","#6f7176"],"modeKey":"floor","template":"spottedRug"},
  venetianBlind: {"group":"Textiles","m":[100,4,155],"f":["#f2f2ef","#c9ccd1"],"modeKey":"floor","mount":"wall","up":80,"linking":"cover","template":"venetianBlind"},
  mosquitoNet: {"group":"Textiles","m":[160,210,150],"f":["#f4f5f3","#e3e6e4"],"modeKey":"floor","template":"mosquitoNet"},
  tatami: {"group":"Textiles","m":[95.5,191,5.5],"f":["#c9c08d","#2f4a3a"],"modeKey":"floor","pal":{"weave":"#b7ad78"},"template":"tatami"},
};
