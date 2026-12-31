/* Catalogue drawings: wardrobes, cabinets, shelves and the hall. */
import { N, few, curve, model, cabinet, ref, bar } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

const arc = (f, u, y, l) => f.tube("metal", N(6, (k) => [u, -.034 * sin(PI * k / 5), y - l / 2 + l * k / 5]), .007, 4);
function bow(f, c, u, y, l, e, upright) { f.pipe(c, [[-.5, e], [-.36, .008], [0, .007], [.36, .008], [.5, e]].map(([q, w]) => (upright ? [u, w, y + q * l] : [u + q * l, w, y])), .006, 4); }

export const drawings = () => ({
  builtInWardrobe: model((f, b, d, h) => {
    const n = max(1, round(b / .56)), m = h > 2.05 ? h * .78 : h, s = b / n;
    f.box("b", .004, b - .004, .018, d, .1, h); f.box("a", 0, b, .07, d, 0, .1); f.shell("a", .1, h);
    const side = n === 1 ? "right" : "left";   // the first door is the one that opens
    f.part(side, () => f.doors("a", n, 0, b, .1, m, .004), 1).forEach((u, k) => {
      const v = u + (k % 2 || n === 1 ? -1 : 1) * (s / 2 - .035); f.part(side, () => arc(f, v, 1.05, .13), k ? 0 : 1); if (m < h) arc(f, v, m + .12, .11);
    });
    if (m < h) f.doors("a", n, 0, b, m, h, .004);
  }),
  doorCabinet: cabinet(true),
  drawerWardrobe: model((f, b, d, h) => {
    const s = min(.23, h * .12), y = .05 + 3 * s; f.box("b", .005, b - .005, .018, d, 0, h); f.shell("a", 0, h); f.part("left", () => { f.doors("a", 1, 0, b, y, h); f.knob("knob", b - .05, h * .52); });
    for (const k of [0, 1, 2]) { f.doors("a", 1, 0, b, .05 + s * k, .05 + s * (k + 1)); f.knob("knob", b / 2, .05 + s * (k + .7)); }
  }),
  /* Tall cabinet on legs with herringbone grooves in the doors. */
  herringboneCabinet: model((f, b, d, h) => {
    const leg = min(.3, h * .24), n = max(1, round(b / .48)), low = leg + .024, high = h - .024, s = (b - .043) / n, grooves = [];
    f.box("a", 0, b, .02, d, leg, h); for (const [p, q, y1, y2] of [[0, b, h - .02, h], [0, b, leg, leg + .02], [0, .02, leg + .02, h - .02], [b - .02, b, leg + .02, h - .02]]) f.box("a", p, q, 0, .02, y1, y2);
    const cut = (u1, y1, u2, y2) => { const l = Math.hypot(u2 - u1, y2 - y1), p = -(y2 - y1) / l * .0022, q = (u2 - u1) / l * .0022; grooves.push([[u1 + p, .003, y1 + q], [u1 - p, .003, y1 - q], [u2 - p, .003, y2 - q], [u2 + p, .003, y2 + q]]); };
    N(n, (k) => {
      const p = .0215 + k * s + .0015, q = p + s - .003, m = (p + q) / 2; f.box("door", p, q, .004, .02, low, high); cut(m, low, m, high);
      for (let y = high; y > low + .004; y -= .235) { const t = min((q - p) / 2, y - low); cut(m, y, m - t, y - t); cut(m, y, m + t, y - t); }
      const u = k % 2 || n === 1 ? p + .045 : q - .045, y = low + (high - low) * .456; f.pipe("knob", [[u, .004, y], [u, -.018, y]], .012, 12);
    });
    f.sheet("b", grooves, [0]);
    for (const u of [.04, b - .08]) for (const w of [.02, d - .06]) f.box("a", u, u + .04, w, w + .04, 0, leg);
    for (const [p, q, r, t] of [[.04, b - .04, .02, .04], [.04, b - .04, d - .04, d - .02], [.04, .06, .02, d - .02], [b - .06, b - .04, .02, d - .02]]) f.box("a", p, q, r, t, leg - .04, leg);
  }),
  /* Flush chest of drawers without handles: a gap above each drawer; a tall one gets two small drawers at the top. */
  flushChest: model((f, b, d, h) => {
    const base = min(.08, h * .2), top = h - .02, gap = .012, [n, m] = few(1200, max(1, round((h - .1) / .22)), max(1, round(b / .8))), r = (top - base) / n;
    f.box("a", 0, b, .025, d, 0, top); f.box("a", 0, b, 0, d, top, h); f.box("a", 0, b, .002, .025, 0, base);
    N(n, (k) => { const y = base + k * r, c = m * (n > 4 && k === n - 1 ? 2 : 1), s = (b - .001) / c; f.box("b", .012, b - .012, .02, .025, y + r - gap, y + r); N(c, (i) => f.box("front", .0005 + i * s + .0015, .0005 + (i + 1) * s - .0015, .002, .025, y, y + r - gap)); });
  }),
  /* Low storage bench: doors in pairs with small knobs under one top. */
  doorBench: model((f, b, d, h) => {
    const t = .02, y = h - t, n = 2 * max(1, round(b / .64)), s = b / n;
    f.box("b", .005, b - .005, .018, d, 0, y); for (const u of [0, b - .005]) f.box("a", u, u + .005, 0, d, 0, y); f.box("a", 0, b, 0, d, y, h);
    f.doors("a", n, 0, b, 0, y).forEach((u, k) => f.knob("knob", u + (k % 2 ? -1 : 1) * (s / 2 - .035), y - .06, .009));
  }),
  /* Wardrobe with doors and a row of short cupboard doors above them. */
  topCupboardWardrobe: model((f, b, d, h) => {
    const w = .026, t = .02, n = max(1, round(b / .55)), s = b / n, y = h * .808; f.box("a", 0, b, w + t, d, 0, h); f.box("gap", 0, b, w + t - .001, w + t, h * .034, h - .01);
    N(n, (k) => { const u = k * s, g = u + (k % 2 || n === 1 ? .05 : s - .05); const first = (draw) => (k ? draw() : f.part(n === 1 ? "right" : "left", draw));
      first(() => f.box("a", u + .003, u + s - .003, w, w + t - .001, h * .034, y - .003)); f.box("a", u + .003, u + s - .003, w, w + t - .001, y + .003, h - .01); first(() => bar(f, "b", g, h * .447, .2, w, true)); bar(f, "b", g, y + .075, .08, w, true); });
  }),
  /* Wall shelf divided into cubbies with a loose box in each. */
  cubbyWallShelf: model((f, b, d, h) => {
    const t = .015, [n, m] = few(1200, max(1, round(b / .32)), max(1, round(h / .15))); f.box("a", 0, b, d - .01, d, 0, h); N(m + 1, (j) => f.box("a", 0, b, 0, d - .01, j * (h - t) / m, j * (h - t) / m + t)); N(n + 1, (i) => f.box("a", i * (b - t) / n, i * (b - t) / n + t, .001, d - .01, t, h - t));
    N(n, (i) => { N(m, (j) => f.box("b", i * (b - t) / n + t + .006, (i + 1) * (b - t) / n - .006, .005, d * .8, j * (h - t) / m + t + .004, (j + 1) * (h - t) / m - .004)); });
  }),
  /* Shallow shoe cabinet with fronts that tip out. */
  flapShoeCabinet: model((f, b, d, h) => { const w = .025, n = max(1, round(h / .31)), s = (h - .045) / n; f.box("a", 0, b, w, d, 0, h - .02); f.box("a", 0, b, 0, d, h - .02, h); N(n, (k) => { const y = .05 + k * s; f.box("a", .004, b - .004, .01, w, y, y + s * .9 - .012); f.box("b", .004, b - .004, .004, w, y + s * .9 - .012, y + s * .98 - .012); }); }),
  /* Low open rack for shoes with two shelves. */
  openShoeRack: model((f, b, d, h) => { f.box("a", 0, .015, 0, d, 0, h); f.box("a", b - .015, b, 0, d, 0, h); for (const q of [.3, .82]) f.box("b", .015, b - .015, 0, d, h * q, h * q + .015); }),
  /* Coat hooks along a wall board, with jackets on some of them. */
  coatHookRail: model((f, b, d, h) => {
    const w = d * .29, y = h * .665, n = max(2, round(b / .5)), c = ["coat1", "coat2", "coat3", "coat4"]; f.box("a", 0, b, w, d, h * .73, h);
    N(n, (k) => { const u = b * .27 + b * .47 * k / (n - 1), i = n - 1 - k; f.box("b", u - .006, u + .006, w, d, y, y + .03); f.box("b", u - .006, u + .006, w, w + .012, y + .03, y + .05);
      if (i < 4) { const low = h * [.09, .04, .13, 0][i], q = min(.16, b * .24 / (n - 1) + .09); f.loft(c[i], [0, d * .94].map((v) => [[u - .04, v, y], [u - q, v, y - .09], [u - q, v, low], [u + q, v, low], [u + q, v, y - .09], [u + .04, v, y]])); } });
  }),
  /* Shelf of slats between two thin brackets. */
  slattedWallShelf: model((f, b, d, h) => { const n = max(3, round(d / .036)), s = d / n; N(n, (k) => f.box("a", 0, b, k * s + (k ? .007 : 0), (k + 1) * s - (k < n - 1 ? .007 : 0), h / 2, h)); for (const u of [b * .07, b * .93 - .02]) f.box("b", u, u + .02, 0, d, 0, h / 2); }),
  /* Clothes rail on curved feet, full of garments on hangers. */
  clothesRail: model((f, b, d, h) => {
    const r = .0125, m = d / 2, H = h - r, n = max(3, round((b - .22) / .083) + 1), c = ["dark", "b", "cloth1", "cloth2", "cloth3"]; f.pipe("a", curve([[r, m, .12], [r, m, H - .08], [.09, m, H], [b - .09, m, H], [b - r, m, H - .08], [b - r, m, .12]], 2), r, 6);
    for (const u of [r, b - r]) f.pipe("a", [[u, r, 0], [u, r, .08], [u, .053, .12], [u, d - .053, .12], [u, d - r, .08], [u, d - r, 0]], r, 6); for (const s of [-.11, .11]) f.pipe("a", [[r, m + s, .12], [b - r, m + s, .12]], .009, 5);
    N(n, (k) => { const u = .123 + k * (b - .246) / (n - 1), t = .015 + .004 * (k * 7 % 3), l = (H - .2) * (.5 + .06 * (k * 5 % 6)), q = min(.2, d * .43), y = H - .07; f.loft(c[(k * 3 + (k > 4)) % 5], [u - t, u + t].map((v) => [[v, m + .05, y], [v, m + q, y - .07], [v, m + q, y - .28], [v, m + q - .02, y - l], [v, m - q + .02, y - l], [v, m - q, y - .28], [v, m - q, y - .07], [v, m - .05, y]])); f.box("a", u - .002, u + .002, m - .002, m + .002, y, H); });
  }),
  /* Walk-in store built into a corner of a room: a door in the right-hand part of the front and shelves on the wall inside. */
  cornerStoreRoom: model((f, b, d, h) => {
    const t = .06, u2 = b - .12, dw = min(.72, b * .7), u1 = u2 - dw, y = min(2.05, h * .9), e = .045; f.box("a", 0, t, e, d, 0, h); f.box("a", t, u1, e, e + t, 0, h); f.box("a", u2, b, e, e + t, 0, h); f.box("a", u1, u2, e, e + t, y, h); f.box("b", u1 + .005, u2 - .005, e + .002, e + .04, .01, y - .005);
    for (const u of [u1 - .06, u2]) f.box("b", u, u + .06, e - .015, e, 0, y + .06); f.box("b", u1, u2, e - .015, e, y, y + .06); f.box("metal", u1 + .05, u1 + .17, 0, .015, h * .45, h * .45 + .02); f.box("metal", u1 + .05, u1 + .07, .015, e, h * .45, h * .45 + .02); for (const q of [.29, .45, .6, .75]) f.box("shelf", t, b - .005, d - min(.4, d * .42), d - .005, h * q, h * q + .02);
  }),
  /* Shelves on angled brackets, one above the other. */
  bracketWallShelves: model((f, b, d, h) => {
    const n = max(1, round((h - .17) / .35) + 1), s = (h - .17) / max(1, n - 1); for (const k of N(n, (k) => (n === 1 ? h - .02 : .15 + k * s))) { f.box("a", 0, b, 0, d, k, k + .02); for (const u of [b * .1, b * .9 - .02]) f.loft("b", [u, u + .02].map((v) => [[v, d, k], [v, d, max(0, k - .15)], [v, d - .02, max(0, k - .15)], [v, d * .15, k - .02], [v, d * .15, k]])); }
  }),
  /* Narrow wall shelf with a round vase and a small leaning mirror. */
  vaseWallShelf: model((f, b, d, h) => {
    const { B, ring, P } = ref(f, b, d, h, 145, 24, 58); B("a", 0, 145, 0, 24, 18, 20); for (const u of [28.8, 113.8]) { B("a", u, u + 2.4, 0, 19, 16, 18); B("a", u, u + 2.4, 0, 2, 0, 16); }
    ring("b", 62, 12, [[3, 20], ...N(7, (k) => PI * (.12 + .78 * k / 6)).map((a) => [11 * sin(a), 31 - 11 * cos(a)]), [3.5, 41]], 16); const Q = (u, w, y) => P(u, w, y); f.loft("frame", [[112, 139]].flatMap(([p, q]) => [[Q(p, 5, 20), Q(q, 5, 20), Q(q, 18, 58), Q(p, 18, 58)], [Q(p, 6, 20), Q(q, 6, 20), Q(q, 19, 58), Q(p, 19, 58)]])); f.sheet("glass", [[Q(112.6, 4.8, 21), Q(138.4, 4.8, 21), Q(138.4, 17.6, 57.2), Q(112.6, 17.6, 57.2)]], [0]);
  }),
  /* Small-parts organiser: many little drawers, larger ones at the top. */
  partsOrganiser: model((f, b, d, h) => {
    const w = .006, y = h * .36; f.box("b", 0, b, w, d, 0, y); f.box("a", 0, b, w, d, y, h); const n = max(2, round(b / .083)), rows = (y1, y2, rows, columns) => { const [m, k] = few(700, rows, columns); N(k, (i) => { N(m, (j) => f.box("face", b * .04 + i * b * .92 / k + .004, b * .04 + (i + 1) * b * .92 / k - .004, 0, w, y1 + .01 + j * (y2 - y1 - .02) / m + .004, y1 + .01 + (j + 1) * (y2 - y1 - .02) / m - .004)); }); };
    rows(0, y, max(1, round(y / .047)), n); rows(y, h, max(1, round((h - y) / .05)), n);
  }),
  /* Clothes rail of black pipe with two round wall plates, full of coats on wire hangers. */
  pipeCoatRail: model((f, b, d, h) => {
    const r = .0165, R = .045, y = h - R, w = min(d - .12, max(d * .45, .06)), u1 = R, u2 = b - R, n = max(3, min(12, round((b - .3) / .075))), q = min(w - .005, d - w - .03, .3), c = ["b", "coat1", "b", "coat2", "coat3"];
    for (const u of [u1, u2]) { f.pipe("a", [[u, d, y], [u, d - .008, y]], R, 16); f.pipe("a", [[u, d - .008, y], [u, d - .03, y]], .024, 10); }
    f.pipe("a", [[u1, d - .01, y], [u1, w + .05, y], [u1 + .015, w + .015, y], [u1 + .05, w, y], [u2 - .05, w, y], [u2 - .015, w + .015, y], [u2, w + .05, y], [u2, d - .01, y]], r, 8);
    N(n, (k) => {
      const u = u1 + .1 + k * (u2 - u1 - .2) / (n - 1), t = .02 + .006 * (k * 7 % 3), top = y - .11, low = k === 1 ? 0 : (top * .3) * (k * 5 % 4) / 4, z = (v) => top - (top - low) * v;
      f.pipe("a", [[u, w, top], [u, w - .02, y - .006], [u, w, y + r + .004], [u, w + .02, y]], .003, 3);
      f.loft(c[(k * 3 + (k > 4)) % 5], [[-.6, .94], [-1, 1], [1, 1], [.6, .94]].map(([s, v]) => [[.05, 0], [q * v, .09], [q * v, .5], [q * v * .94, 1], [-q * v * .94, 1], [-q * v, .5], [-q * v, .09], [-.05, 0]].map(([g, a]) => [u + s * t, w + g, z(a)])));
      if (k % 4 === 2) f.rings("fur", [[u, w, t, .05, top - .05], [u, w, t + .02, .1, top - .02], [u, w, t + .02, .09, top + .02], [u, w, t, .05, top + .04]], 10);
    });
  }),
  /* Row of wall cabinets with doors in pairs, bow handles and a wooden rail below. */
  wallCabinetRow: model((f, b, d, h) => {
    const e = .036, n = max(1, round(b / .51)), s = b / n, y = .045, H = h - y - min(.12, h * .13); f.box("b", 0, b, e + .012, d, .02, h); f.box("wood", .002, b - .002, e, e + .02, 0, .035);
    N(n, (k) => { const l = k * s + (k % 2 ? .006 : .015), r = (k + 1) * s - (k % 2 || k === n - 1 ? .015 : .006); f.box("a", l, r, e, e + .02, y, y + H); bow(f, "metal", k % 2 ? l + .05 : r - .05, y + .15, .13, e, true); });
  }),
  /* Tall storage cabinet: doors in a light frame on a low plinth. */
  tallCabinet: model((f, b, d, h) => {
    const e = .036, n = max(1, round(b / .42)), s = b / n, y = .06, g = .016; f.box("b", .02, b - .02, e + .04, d, 0, y); f.box("b", 0, b, e + .004, d, y, h); N(n, (k) => { f.box("a", k * s + g / 2, (k + 1) * s - g / 2, e, e + .02, y + g, h - g); bow(f, "metal", (k + .5) * s + (k % 2 ? -1 : 1) * (s / 2 - .055), h * .55, .14, e, true); });
  }),
  /* Steel drawer unit for tools with an overhanging top. */
  toolDrawers: model((f, b, d, h) => {
    const e = .036, t = .03, y = .06, n = max(2, round((h - t - y) / .175)), s = (h - t - y) / n; f.box("top", 0, b, .016, d, h - t, h); f.box("a", .01, b - .01, e + .016, d - .02, 0, h - t); f.box("metal", .006, b - .006, e + .004, e + .016, y, h - t); N(n, (k) => { f.box("a", .006, b - .006, e, e + .004, y + k * s + .005, y + (k + 1) * s - .005); bow(f, "b", b / 2, y + (k + .62) * s, min(.15, b * .4), e, false); });
  }),
  cubeShelf: model((f, b, d, h) => {
    const T = .035, t = .016, n = max(1, round((b - T) / .37)), m = max(1, round((h - T) / .37)), s = (b - 2 * T) / n, v = (h - 2 * T) / m;
    f.box("a", 0, b, 0, d, 0, T); f.box("a", 0, b, 0, d, h - T, h); for (const u of [0, b - T]) f.box("a", u, u + T, 0, d, T, h - T);
    N(n - 1, (k) => f.box("a", T + (k + 1) * s - t / 2, T + (k + 1) * s + t / 2, .004, d - .004, T, h - T)); N(m - 1, (k) => f.box("a", T, b - T, .004, d - .004, T + (k + 1) * v - t / 2, T + (k + 1) * v + t / 2));
    N(n, (k) => { const u = T + k * s, g = t / 2 + .006; f.box("b", u + g, u + s - g, .012, d - .02, T + .003, T + v - g - .01); f.box("gap", u + s / 2 - .035, u + s / 2 + .035, .01, .013, T + v * .72, T + v * .72 + .022); });
  }),
  doorBookcase: model((f, b, d, h) => {
    const t = .02, e = .025, cut = h * .4, n = max(1, round(b / .45)), m = max(1, round((h - cut) / .34));
    for (const u of [0, b - t]) f.box("a", u, u + t, e, d, 0, h); f.box("a", 0, b, e, d, h - t, h); f.box("a", t, b - t, d - .008, d, 0, h - t); f.box("a", t, b - t, e + .03, d, 0, .06); f.box("a", t, b - t, e + .02, d, .06, .08); f.box("a", t, b - t, e, d, cut, cut + t);
    N(m - 1, (k) => { const y = cut + (h - cut) * (k + 1) / m; f.box("a", t, b - t, e + .015, d, y - t / 2, y + t / 2); });
    N(n, (k) => { const s = (b - .004) / n, u = .002 + k * s, v = u + (k % 2 || n === 1 ? .04 : s - .04); f.box("b", u + .002, u + s - .002, e - .001, e + .018, .064, cut - .003); bar(f, "metal", v, cut - .12, .13, e, true); });
  }),
  ladderShelf: model((f, b, d, h) => {
    const n = max(3, round(h / .38)), t = .045, at = (y) => (d - t) * y / h;
    for (const u of [0, b - .028]) f.loft("b", [u, u + .028].map((v) => [[v, 0, 0], [v, t, 0], [v, d, h], [v, d - t, h]]));
    N(n, (k) => { const y = h * (k + .55) / n; f.box("a", .028, b - .028, at(y), d, y, y + .02); f.box("a", .028, b - .028, d - .015, d, y + .02, y + .06); });
  }),
});

/* Copied from catalog.json by: node tests/check-catalogue.mjs --write */
export const rows = {
  builtInWardrobe: {"group":"Furniture","m":[340,65,235],"f":["#f4eee0","#c4c1b9"],"modeKey":"floor","template":"builtInWardrobe","pal":{"metal":"#9aa0a8"},"linking":"binary_sensor"},
  doorCabinet: {"group":"Furniture","m":[80,35,200],"f":["#fbf9f4","#c4c1b9"],"modeKey":"floor","template":"doorCabinet","pal":{"metal":"#9aa0a8"}},
  drawerWardrobe: {"group":"Furniture","m":[93,35,210],"f":["#fbf9f4","#c4c1b9"],"modeKey":"floor","template":"drawerWardrobe","pal":{"knob":"#151517"},"linking":"binary_sensor"},
  flushChest: {"group":"Furniture","m":[80,48,96],"f":["#fdfbf6","#a9a69f"],"modeKey":"floor","template":"flushChest"},
  herringboneCabinet: {"group":"Furniture","m":[96,40,126],"f":["#fdfbf6","#c4c1b9"],"modeKey":"floor","template":"herringboneCabinet","pal":{"knob":"#c9a85c"}},
  doorBench: {"group":"Furniture","m":[130,40,50],"f":["#fbf9f4","#c4c1b9"],"modeKey":"floor","template":"doorBench","pal":{"knob":"#151517"}},
  topCupboardWardrobe: {"group":"Furniture","m":[110,67,235],"f":["#fdfbf6","#9aa0a8"],"modeKey":"floor","template":"topCupboardWardrobe","pal":{"gap":"#c9c6be"},"linking":"binary_sensor"},
  cubbyWallShelf: {"group":"Furniture","m":[95,30,30],"f":["#fdfbf6","#8fa3b0"],"modeKey":"floor","mount":"wall","up":120,"template":"cubbyWallShelf"},
  flapShoeCabinet: {"group":"Furniture","m":[80,24,126],"f":["#fdfbf6","#c9c6be"],"modeKey":"floor","template":"flapShoeCabinet"},
  openShoeRack: {"group":"Furniture","m":[80,30,45],"f":["#2f3033","#b98d5e"],"modeKey":"floor","template":"openShoeRack"},
  coatHookRail: {"group":"Furniture","m":[312,17,140],"f":["#fdfbf6","#2f3033"],"modeKey":"floor","mount":"wall","up":75,"template":"coatHookRail","pal":{"coat1":"#55575c","coat2":"#5a573f","coat3":"#8a2a30","coat4":"#57483c"}},
  slattedWallShelf: {"group":"Furniture","m":[119,25,4],"f":["#b98d5e","#2f3033"],"modeKey":"floor","mount":"wall","up":160,"template":"slattedWallShelf"},
  clothesRail: {"group":"Furniture","m":[99,46,149],"f":["#2f3033","#e9e6df"],"modeKey":"floor","template":"clothesRail","pal":{"dark":"#2c2e36","cloth1":"#50525b","cloth2":"#cec6b7","cloth3":"#f8f7f3"}},
  cornerStoreRoom: {"group":"Furniture","m":[103,94,226],"f":["#f1efe9","#fdfbf6"],"modeKey":"floor","template":"cornerStoreRoom","pal":{"metal":"#9aa0a8","shelf":"#f8f7f3"}},
  bracketWallShelves: {"group":"Furniture","m":[100,23.5,60],"f":["#b98d5e","#2f3033"],"modeKey":"floor","mount":"wall","up":120,"template":"bracketWallShelves"},
  vaseWallShelf: {"group":"Furniture","m":[145,24,58],"f":["#b98d5e","#5b6f7c"],"modeKey":"floor","mount":"wall","up":130,"template":"vaseWallShelf","pal":{"frame":"#b9bbbf","glass":"#7d8790"}},
  partsOrganiser: {"group":"Furniture","m":[38,16,47.5],"f":["#2f3033","#4a4c52"],"modeKey":"floor","mount":"wall","up":135,"template":"partsOrganiser","pal":{"face":"#2f3033"}},
  wallCabinetRow: {"group":"Furniture","m":[206,23,92],"f":["#4a4c52","#fdfbf6"],"modeKey":"floor","mount":"wall","up":135,"template":"wallCabinetRow","pal":{"metal":"#9aa0a8","wood":"#b88c60"}},
  tallCabinet: {"group":"Furniture","m":[76,48,186],"f":["#a8a7a3","#fdfbf6"],"modeKey":"floor","template":"tallCabinet","pal":{"metal":"#9aa0a8"}},
  toolDrawers: {"group":"Furniture","m":[51,63,96],"f":["#4a4c52","#fdfbf6"],"modeKey":"floor","template":"toolDrawers","pal":{"metal":"#9aa0a8","top":"#2f3033"}},
  cubeShelf: {"group":"Furniture","m":[148,39,148],"f":["#f2f0ea","#a58f73"],"modeKey":"floor","template":"cubeShelf","pal":{"gap":"#5b5148"}},
  doorBookcase: {"group":"Furniture","m":[80,30,202],"f":["#f2f0ea","#d9d4c8"],"modeKey":"floor","template":"doorBookcase","pal":{"metal":"#9aa0a8"}},
  ladderShelf: {"group":"Furniture","m":[60,40,180],"f":["#b98d5e","#2f3033"],"modeKey":"floor","template":"ladderShelf"},
  pipeCoatRail: {"group":"Furniture","m":[110,50,100],"f":["#2f3033","#23252d"],"modeKey":"floor","template":"pipeCoatRail","pal":{"coat1":"#50525b","coat2":"#3a2f33","coat3":"#8b8d92","fur":"#c5a880"}},
};
