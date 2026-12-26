

import { DI } from "./former-delar.js";
import { doorLik, GATE_STD } from "./opening-type.js";

function kil(q, a0, a1, b0, b1) {
  const o = [0, 1, 2, 3, 0, 3, 2, 1];
  return { p: o.flatMap((h, i) => { const end = h > 1; return [q[h][0], i < 4 ? (end ? b0 : a0) : (end ? b1 : a1), q[h][1]]; }), i: DI.slice() };
}

function strips(P) {
  const us = [...new Set(P.map((q) => q[0]))].sort((a, b) => a - b), out = [];
  for (let k = 0; k + 1 < us.length; k++) {
    const ua = us[k], ub = us[k + 1], edges = [];
    for (let j = 0; j < P.length; j++) {
      const [x1, y1] = P[j], [x2, y2] = P[(j + 1) % P.length];
      if (Math.min(x1, x2) > ua + 1e-9 || Math.max(x1, x2) < ub - 1e-9) continue;
      const y = (u) => y1 + (y2 - y1) * (u - x1) / (x2 - x1);
      edges.push([y(ua), y(ub)]);
    }
    edges.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
    const indoor = [];
    for (let j = 0; j + 1 < edges.length; j += 2) indoor.push([edges[j][0], edges[j][1], edges[j + 1][0], edges[j + 1][1]]);
    out.push([ua, ub, indoor]);
  }
  return out;
}

export const OPENING_MAT = { garageDoor: { c: "#e9ebee" }, gate_fog: { c: "#a4abb3" }, gate_lock: { c: "#c3c6cb" }, gate_keyhole: { c: "#383a40" }, frame: { c: "#f4f4f0" } };

export function buildOpening(o, { s0, s1, y0, y1, Y, t, beacon, out, outside = out }) {
  const sort = o.type, nameLabel = (sort === "garageDoor" ? "garageport_" : doorLik(sort) ? "dorr_" : "fonster_") + o.id;
  const drawer = (a, b, k, low, high, m, q) => ({ m, ...kil(q || beacon(a, b, k), Y + low, Y + high, Y + low, Y + high) });
  const object = [], wallPieces = [], d = [];
  let slide = 0;
  const muntins = (a, b, low, high) => {
    const [column, rad] = o.muntins || [0, 0];
    for (let i = 1; i <= column; i++) { const s = a + (b - a) * i / (column + 1); d.push(drawer(s - 0.02, s + 0.02, 0.05, low, high, "frame")); }
    for (let i = 1; i <= rad; i++) { const y = low + (high - low) * i / (rad + 1); d.push(drawer(a, b, 0.05, y - 2, y + 2, "frame")); }
  };
  const frame = (a, b, low, high, k, q) => {
    d.push(drawer(a, a + 0.04, k, low, high, "frame", q && q(a, a + 0.04)), drawer(b - 0.04, b, k, low, high, "frame", q && q(b - 0.04, b)),
      drawer(a, b, k, low, low + 4, "frame", q && q(a, b)), drawer(a, b, k, high - 4, high, "frame", q && q(a, b)));
  };
  if (sort === "garageDoor") {
    const { panels: n, flush, down, lock } = { ...GATE_STD, ...o }, h = (y1 - y0) / n, gap = Math.min(1.5, h / 10), a = s0 + (flush ? 0 : 0.01), b = s1 - (flush ? 0 : 0.01);
    /* Flush: the leaf fills the opening and ends one centimetre inside the outside of the wall. */
    const leaf = (k, a1 = a, b1 = b) => { if (!flush) return beacon(a1, b1, k); const near = t - 0.07 + k, far = near - 2 * k, p = beacon(a1, b1, near), q = beacon(a1, b1, far); return outside > 0 ? [p[0], q[0], q[3], p[3]] : [q[1], p[1], p[2], q[2]]; };
    for (let i = 0; i < n; i++) {
      d.push(drawer(a, b, 0.05, y0 + (i ? i * h + gap : -down * 100), y0 + (i + 1) * h, "garageDoor", leaf(0.05)));
      if (i) d.push(drawer(a, b, 0.03, y0 + i * h, y0 + i * h + gap, "gate_fog", leaf(0.035)));
    }
    if (lock) {   // a plate with a keyhole at the height of a hand, a little in from the edge
      const at = lock === "start" ? a + 0.25 : b - 0.25, y = y0 + Math.min(108, (y1 - y0) * 0.54), piece = (w, high, k, m) => d.push(drawer(at - w, at + w, k, y - high, y + high, m, leaf(k, at - w, at + w)));
      piece(0.09, 6, 0.075, "gate_lock"); piece(0.02, 2.5, 0.09, "gate_keyhole");   // far enough out for a saved house, which is rounded to whole centimetres
    }
    const one = [...new Set(d.map((q) => q.m))].map((m) => d.filter((q) => q.m === m).reduce((sum, { p, i }) => { const o = sum.p.length / 3; sum.p.push(...p); sum.i.push(...i.map((k) => k + o)); return sum; }, { m, p: [], i: [] }));
    d.splice(0, d.length, ...one);   // one mesh for the panels and one for the joints, however many panels there are
  } else if (sort === "slidingDoor") {

    const m = (s0 + s1) / 2, side = (a, b) => { const q = beacon(a, b, 0.03), r = beacon(a, b, 0.11); return out > 0 ? [r[0], q[0], q[3], r[3]] : [q[1], r[1], r[2], q[2]]; };
    object.push({ n: "glas_" + o.id, d: [drawer(s0 + 0.01, m, 0.02, y0 + 1, y1 - 1, "glass")] });
    d.push(drawer(m - 0.05, s1 - 0.01, 0.02, y0 + 1, y1 - 1, "glass", side(m - 0.05, s1 - 0.01)));
    frame(m - 0.05, s1 - 0.01, y0 + 1, y1 - 1, 0.04, side);
    slide = -(o.width / 2 - 0.08);
  } else if (sort === "free") {
    const P = o.form.map(([u, v]) => [s0 + u, v * 100]);
    for (const [ua, ub, indoor] of strips(P)) {
      let a = y0, b = y0;
      for (const [u0, u1, o0, o1] of indoor) {
        if (u0 > a + 0.5 || u1 > b + 0.5) wallPieces.push(kil(beacon(ua, ub, t), Y + a, Y + Math.max(a, u0), Y + b, Y + Math.max(b, u1)));
        d.push({ m: "glass", ...kil(beacon(ua, ub, 0.02), Y + u0, Y + o0, Y + u1, Y + o1) });
        a = o0; b = o1;
      }
      if (y1 > a + 0.5 || y1 > b + 0.5) wallPieces.push(kil(beacon(ua, ub, t), Y + Math.min(a, y1), Y + y1, Y + Math.min(b, y1), Y + y1));
    }
  } else {
    d.push(drawer(s0 + 0.01, s1 - 0.01, 0.02, y0, y1 - 1, "glass"));
    if (sort === "glazing") frame(s0, s1, y0, y1, 0.05);
    muntins(s0, s1, y0, y1);
  }
  object.push({ n: nameLabel, d });
  return { nameLabel, object, wallPieces, slide };
}
