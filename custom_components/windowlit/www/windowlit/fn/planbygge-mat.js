// P5c (HB-7): fasad per vägg, golvmaterial och rumsgrupper i det byggda huset. Lat: byggHusAllt laddar den bara när planen har sådana fält.
export const FACADES = { panel: ["Panel", "#b9503a"], brick: ["Tegel", "#a5523c"], puts: ["Puts", "#ece4d2"], stone: ["Sten", "#8f8c85"] };
export const FLOOR_MAT = { parquet: ["Parkett", "floor"], tile: ["Klinker", "floor_tile", "#c9ccd0"], concrete: ["Betong", "concrete"], rug: ["Matta", "golv_matta", "#8a8f98"] };
export function facade(w, extraMat) {   // väggens materialnamn (egen färg = eget material)
  const n = "fasad_" + w.facade + (w.colour ? w.colour.slice(1) : ""); extraMat[n] = { c: w.colour || FACADES[w.facade][1] }; return n;
}
// HB-P2E-F1: stående trälinjer (lockläkt) på panelfasad. Läkten klipps efter väggdelarna, så dörrar och fönster lämnas fria.
const STEP = 0.3, WIDTH = 0.04, PROUD = 1.5;   // m, m, cm
export function battens(w, parts, a, u, h, indoor, extraMat) {
  const n = [-u[1], u[0]], len = (p) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1];
  const spans = parts.filter((d) => d.p && d.p.length === 24).flatMap((d) => [0, 1, 2, 3].map((i) => len([d.p[i * 3] / 100, d.p[i * 3 + 2] / 100])));
  if (!spans.length) return [];
  const half = (Math.min(...spans) + Math.max(...spans)) / 2, mid = (off) => [a[0] + u[0] * half + n[0] * off, a[1] + u[1] * half + n[1] * off];
  const out = [1, -1].filter((sd) => !indoor(mid(sd * (h + 0.3))));
  if (out.length !== 1) return [];   // innervägg eller fristående: ingen given utsida
  const sd = out[0], base = w.colour || FACADES.panel[1], name = "fasadlakt" + base.slice(1);
  extraMat[name] = { c: "#" + [1, 3, 5].map((i) => Math.round(parseInt(base.slice(i, i + 2), 16) * 0.8).toString(16).padStart(2, "0")).join("") };
  const res = [];
  for (const d of parts) {
    if (!d.p || d.p.length !== 24) continue;
    const at = (i) => [d.p[i * 3] / 100, d.p[i * 3 + 2] / 100], c = [0, 1, 2, 3].map(at), s = c.map(len), y0 = d.p[1], y1 = d.p[13];
    const from = Math.min(...s), to = Math.max(...s);
    for (let k = Math.ceil((from - WIDTH / 2) / STEP); k * STEP + WIDTH / 2 <= to + 0.001; k++) {
      const s0 = k * STEP - WIDTH / 2, s1 = k * STEP + WIDTH / 2; if (s0 < from - 0.001) continue;
      const q = [[s0, h + PROUD / 100], [s0, h], [s1, h], [s1, h + PROUD / 100]].map(([t, off]) => [Math.round((a[0] + u[0] * t + n[0] * off * sd) * 100), Math.round((a[1] + u[1] * t + n[1] * off * sd) * 100)]);
      res.push({ m: name, p: [q[0], q[1], q[2], q[3], q[0], q[3], q[2], q[1]].flatMap(([x, z], i) => [x, i < 4 ? y0 : y1, z]), i: d.i.slice() });
    }
  }
  return res;
}
export function floor(r, extraMat) {   // golv_klinker får texturen i golvtextur.js
  const g = FLOOR_MAT[r.floor_mat]; if (!g) return "floor";
  if (g[2]) extraMat[g[1]] = { c: g[2] };
  return g[1];
}
export function groups(roomGroups, room) {   // rum med samma grupp blir en rumgrupp (en knapp)
  const per = {};
  for (const r of room) if (r.group) (per[r.group] ||= []).push(r.id);
  for (const [nameLabel, ids] of Object.entries(per)) {
    const g = roomGroups.filter((x) => ids.includes(x.id)), f = g[0]; if (!f) continue;
    f.nameLabel = nameLabel; f.room = g.flatMap((x) => x.room);
    for (const x of g.slice(1)) roomGroups.splice(roomGroups.indexOf(x), 1);
  }
}
