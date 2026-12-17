// P2f: geometrin för de nya öppningstyperna (garageport, skjutdörr, glasparti, fri form och spröjsade fönster).
// Lat: byggHusAllt hämtar filen bara när ritningen har någon av dem, så att kortets startvikt inte växer.
import { doorLik } from "./opp-typ.js";

// prisma mellan två snitt längs väggen: q = golvhörnen (cm) från fyr(), a0/a1 = under- och överkant i början, b0/b1 i slutet
const I = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 0, 3, 5, 0, 5, 4, 3, 2, 6, 3, 6, 5, 2, 1, 7, 2, 7, 6, 1, 0, 4, 1, 4, 7];
function kil(q, a0, a1, b0, b1) {
  const o = [0, 1, 2, 3, 0, 3, 2, 1];
  return { p: o.flatMap((h, i) => { const end = h > 1; return [q[h][0], i < 4 ? (end ? b0 : a0) : (end ? b1 : a1), q[h][1]]; }), i: I.slice() };
}
// remsor längs väggen: [ua, ub, inne[]] där inne = [[under_a, under_b, över_a, över_b]] för polygonen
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

export const OPENING_MAT = { garageDoor: { c: "#e9ebee" }, gate_fog: { c: "#a4abb3" }, frame: { c: "#f4f4f0" } };

// Geometrin för en öppning. s0/s1 = meter längs väggen, y0/y1 = cm i väggen, Y = väggens golvhöjd (cm),
// fyr(s0, s1, tjocklek) = golvhörnen (cm). Ger { namn, objekt, vaggbitar (fylls runt en fri form), skjut (m) }.
export function buildOpening(o, { s0, s1, y0, y1, Y, t, beacon, out }) {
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
    const n = 4, h = (y1 - y0) / n;
    for (let i = 0; i < n; i++) {
      d.push(drawer(s0 + 0.01, s1 - 0.01, 0.05, y0 + i * h + (i ? 1.5 : 0), y0 + (i + 1) * h, "garageDoor"));
      if (i) d.push(drawer(s0 + 0.01, s1 - 0.01, 0.03, y0 + i * h, y0 + i * h + 1.5, "gate_fog"));
    }
  } else if (sort === "slidingDoor") {
    // en fast halva i väggen och en halva strax utanför som glider in över den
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
