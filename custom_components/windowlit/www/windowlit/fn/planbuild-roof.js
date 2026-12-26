const {min,max,round,abs,hypot} = Math;

import { planMode, bodyOf, surface, drawerY, roofMaterial } from "./planbuild.js";
import { facade } from "./planbuild-materials.js";
import { FLAT_UP } from "./edge-fields.js";

function body(upper, bottomSide) {
  const n = upper.length, p = [...upper.flat(), ...bottomSide.flat()], i = [];
  if (upper.flat().every((v,j)=>v===p[j+n*3])) return {p:upper.flat(),i:n===3?[0,1,2]:[0,1,2,0,2,3]};
  for (let k = 1; k + 1 < n; k++) i.push(0, k, k + 1, n, n + k + 1, n + k);
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; i.push(k, k2, n + k2, k, n + k2, n + k); }
  return { p, i };
}

const TJ = 0.18, IN_ROOF = 0.03;   // metres: how thick a roof is, and how far under its top the walls end

/** What is left of a closed part under a plane: under(x, z) gives its height, in cm. A flat part gets no lid. */
function cutPart(part, under) {
  const { p } = part, over = (q) => q[1] - under(q[0], q[2]), at = (i) => p.slice(i * 3, i * 3 + 3); let any = false;
  for (let i = 0; i < p.length / 3; i++) if (over(at(i)) > 0.01) any = true;
  if (!any) return part;
  const out = [], idx = [], rim = new Map(), on = (k) => abs(over(out[k])) < 1e-6, put = (q) => { const k = out.findIndex((r) => r.every((v, e) => abs(v - q[e]) < 1e-6)); return k < 0 ? out.push(q) - 1 : k; };
  const fan = (ring) => { for (let k = 1; k + 1 < ring.length; k++) if (new Set([ring[0], ring[k], ring[k + 1]]).size === 3) idx.push(ring[0], ring[k], ring[k + 1]); };
  for (let t = 0; t < part.i.length; t += 3) {
    const ring = [];
    for (let k = 0; k < 3; k++) {
      const a = at(part.i[t + k]), b = at(part.i[t + (k + 1) % 3]), da = over(a), db = over(b);
      if (da <= 0) ring.push(put(a));
      if (da < 0 && db > 0 || da > 0 && db < 0) ring.push(put(a.map((v, e) => v + (b[e] - v) * da / (da - db))));
    }
    if (ring.length < 3) continue;
    fan(ring);
    ring.forEach((a, k) => { const b = ring[(k + 1) % ring.length], key = [min(a, b), max(a, b)].join(); if (a !== b && on(a) && on(b) && !rim.delete(key)) rim.set(key, [a, b]); });   // a side that is there twice needs no lid. The sides of a part are turned both ways, so which way it goes says nothing
  }
  if (!idx.length) return null;
  while (rim.size) { const lid = []; for (let [key, [, k]] = rim.entries().next().value; key; ) { rim.delete(key); lid.push(k); const next = [...rim].find(([, q]) => q.includes(k)); if (!next) break; key = next[0]; k = next[1][0] === k ? next[1][1] : next[1][0]; } if (lid.length > 2) fan(lid); }
  return { ...part, p: out.flat().map((v) => round(v * 10) / 10), i: idx };
}
const SLOPE_DIR = { 0: [0, 1], 90: [-1, 0], 180: [0, -1], 270: [1, 0] };

function buildRoof(d, plan, k, m, VH, several) {
  const alla = plan.wallList.filter(w => bodyOf(plan, w) === k);
  if (!alla.length) return;
  const peak = max(...alla.map(w => w.storey)), VW = alla.filter(w => w.storey === peak), TH = k.floor + peak * VH + k.ceilHeight;
  const hv = max(...VW.map(w => w.t)) / 2, P = VW.flatMap(w => [w.a, w.b]).map(m);
  const X0 = min(...P.map(q => q[0])) - hv, X1 = max(...P.map(q => q[0])) + hv, Z0 = min(...P.map(q => q[1])) - hv, Z1 = max(...P.map(q => q[1])) + hv;
  const form = k.roof.form, tn = Math.tan(k.roof.slope * Math.PI / 180), U = k.roof.eaves, suffix = several ? k.id + "_" : "";
  const cm = q => q.map(v => k.roof.panels ? round(v*10000)/100 : round(v*100));
  const add = (n, material, a, b, snow) => { if (k.open && material === "wall") return; d.object.push({ n, d: [{ m: material, ...body(a.map(cm), b.map(cm)) }] }); d.groups.roof.push(n); if (snow) d.snow[n] = "#f4f8fd"; };
  // the wall goes on up to the roof: a gable has the facade of the longest wall below it. axis: 0 = x, 1 = z, at: where that side of the house is
  const gable = (axis, at) => { if (k.open) return "wall"; const long = (w) => hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), w = VW.filter(q => q.side !== "neighbour" && [q.a, q.b].every(e => abs(m(e)[axis] - at) < hv + 0.05)).sort((p, q) => long(q) - long(p))[0]; return w && w.facade ? facade(w, d.material) : "wall"; };
  const lx = k.roof.ridge === "x" || (k.roof.ridge === "auto" && X1 - X0 >= Z1 - Z0), mat = roofMaterial(k, d.material, lx ? "x" : "z");
  if (k.roof.panels) return k.roof.panels.forEach(({corners,offset,wall},i)=>{
    const a = corners.map(([x,y,z])=>{const [u,v]=m([x,z]); return [u,y,v]});
    add((wall?"gable_":"roof_")+suffix+i,wall?"wall":mat,a,a.map(q=>q.map((v,j)=>v+offset[j])),!wall);
  });
  if (form === "flat") return buildParts(d, { ...k, roof: { ...k.roof, parts: (k.roof.parts || []).filter(q => q.type === "chimney" || q.type === "skylight") } }, m, { drawer: [X0, Z0, X1, Z1], mat, roofY: () => TH + (k.roof.up || FLAT_UP), ridgeY: TH + (k.roof.up || FLAT_UP), downwards: () => [0, 1] });
  const floorArea = plan.room.filter(r => r.storey === peak && bodyOf(plan, r) === k).reduce((s, r) => s + abs(surface(r.p)), 0);
  if (floorArea && floorArea < 0.85 * (X1 - X0 - 2 * hv) * (Z1 - Z0 - 2 * hv)) (d.warnings ||= []).push({ type: "ej_rektangel", body: k.id });

  const dropSurface = (n, pts) => add(n, mat, pts, pts.map(q => [q[0], q[1] - TJ, q[2]]), true);
  const [A0, A1, B0, B1] = lx ? [X0, X1, Z0, Z1] : [Z0, Z1, X0, X1], Bm = (B0 + B1) / 2, yE = TH - U * tn, yR = TH + (Bm - B0) * tn;
  const C = (a, y, b) => (lx ? [a, y, b] : [b, y, a]);
  let roofY, downwards, planes;
  if (form === "gableRoof") {
    roofY = (x, z) => TH + min((lx ? z : x) - B0, B1 - (lx ? z : x)) * tn;
    planes = [B0, B1].map((b, i) => (x, z) => TH + ((lx ? z : x) - b) * (i ? -tn : tn));
    downwards = (x, z) => { const s = (lx ? z : x) < Bm ? -1 : 1; return lx ? [0, s] : [s, 0]; };
    [B0 - U, B1 + U].forEach((out, i) => dropSurface("tak_sadel_" + suffix + (i + 1), [C(A0 - U, yE, out), C(A1 + U, yE, out), C(A1 + U, yR, Bm), C(A0 - U, yR, Bm)]));
    [[A0, A0 + 2 * hv], [A1, A1 - 2 * hv]].forEach(([a, a2], i) => {
      const tri = x => [C(x, TH, B0), C(x, TH, B1), C(x, yR - TJ, Bm)];
      add("tak_gavel_" + suffix + (i + 1), gable(lx ? 0 : 1, a), tri(a), tri(a2));
    });
  } else if (form === "hipRoof") {
    roofY = (x, z) => TH + min(x - X0, X1 - x, z - Z0, Z1 - z) * tn;
    planes = [(x) => TH + (x - X0) * tn, (x) => TH + (X1 - x) * tn, (x, z) => TH + (z - Z0) * tn, (x, z) => TH + (Z1 - z) * tn];
    downwards = (x, z) => { const a = [[x - X0, [-1, 0]], [X1 - x, [1, 0]], [z - Z0, [0, -1]], [Z1 - z, [0, 1]]].sort((p, q) => p[0] - q[0]); return a[0][1]; };
    const hb = (B1 - B0) / 2 + U, middle = (A0 + A1) / 2, r0 = min(middle, A0 - U + hb), r1 = max(middle, A1 + U - hb);
    [B0 - U, B1 + U].forEach((out, i) => dropSurface("tak_valm_" + suffix + (i + 1), [C(A0 - U, yE, out), C(A1 + U, yE, out), C(r1, yR, Bm), C(r0, yR, Bm)]));
    [[A0 - U, r0], [A1 + U, r1]].forEach(([a, r], i) => dropSurface("tak_valm_" + suffix + (i + 3), [C(a, yE, B0 - U), C(r, yR, Bm), C(a, yE, B1 + U)]));
  } else {
    const [fx, fz] = SLOPE_DIR[k.roof.slopeDir], upward = (x, z) => -(x * fx + z * fz);
    const corner = [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], lowest = min(...corner.map(([x, z]) => upward(x, z)));
    const height = (x, z) => TH + (upward(x, z) - lowest) * tn;
    roofY = height; planes = [height]; downwards = () => [fx, fz];
    dropSurface("tak_pulpet_" + suffix + 1, [[X0 - U, Z0 - U], [X1 + U, Z0 - U], [X1 + U, Z1 + U], [X0 - U, Z1 + U]].map(([x, z]) => [x, height(x, z), z]));
    const inner = [[X0 + 2 * hv, Z0 + 2 * hv], [X1 - 2 * hv, Z0 + 2 * hv], [X1 - 2 * hv, Z1 - 2 * hv], [X0 + 2 * hv, Z1 - 2 * hv]];
    let nr = 0;
    corner.forEach((a, i) => {
      const j = (i + 1) % 4, b = corner[j];
      if (max(height(...a), height(...b)) - TJ <= TH + 0.01) return;
      const surface_ = (p, q) => [[p[0], TH, p[1]], [q[0], TH, q[1]], [q[0], max(TH, height(...q) - TJ), q[1]], [p[0], max(TH, height(...p) - TJ), p[1]]];
      add("tak_gavel_" + suffix + ++nr, gable(i % 2 ? 0 : 1, i % 2 ? a[0] : a[1]), surface_(a, b), surface_(inner[i], inner[j]));
    });
  }
  // at the eaves the top of a wall is level with the roof, and a gable begins there: they end inside the roof, or the wall is seen as a line on it
  const own = new Set(VW.flatMap(w => ["vagg_" + w.id, "yta_" + w.id])), gableName = new RegExp(`^tak_gavel_${suffix}\\d+$`);
  for (const o of d.object) if (own.has(o.n) || gableName.test(o.n)) for (const h of planes) for (const e of o.core ? ["d", "core"] : ["d"]) o[e] = o[e].map(q => cutPart(q, (x, z) => (h(x / 100, z / 100) - IN_ROOF) * 100)).filter(Boolean);
  buildParts(d, k, m, { mat, roofY, downwards, ridgeY: form === "monoPitch" ? max(roofY(X0, Z0), roofY(X1, Z1), roofY(X0, Z1), roofY(X1, Z0)) : yR, drawer: [X0, Z0, X1, Z1] });
}

function buildParts(d, k, m, T) {
  const put = (n, pieces) => { d.object.push({ n, d: pieces.map(([mm, a, b]) => ({ m: mm, ...body(a.map(q => q.map(v => round(v * 100))), b.map(q => q.map(v => round(v * 100)))) })) }); d.groups.roof.push(n); };
  const nr = {}, [X0, Z0, X1, Z1] = T.drawer, between = (v, a, b, f) => (Number.isFinite(Number(v)) ? min(b, max(a, Number(v))) : f);
  for (const q of k.roof.parts || []) {
    if (!["chimney", "dormer", "skylight"].includes(q.type) || !Number.isFinite(q.x) || !Number.isFinite(q.z)) continue;
    const [px, pz] = m([q.x, q.z]); if (px < X0 || px > X1 || pz < Z0 || pz > Z1) continue;
    const std = { chimney: [0.6, 0.6], skylight: [0.8, 1.2], dormer: [1.5, 1.2] }[q.type], B = between(q.b, 0.3, 4, std[0]), D = between(q.d, 0.3, 4, std[1]);
    const u = T.downwards(px, pz), v = [-u[1], u[0]], nameLabel = q.type + "_" + k.id + "_" + (nr[q.type] = (nr[q.type] || 0) + 1);
    const P = (s, t) => [px + v[0] * s + u[0] * t, pz + v[1] * s + u[1] * t];
    const pkt = (s, t, y) => { const [x, z] = P(s, t); return [x, y, z]; };
    const parts = [], addD = (mat, a, b) => parts.push([mat, a, b]);
    if (q.type === "chimney") {
      const corner = [[-B / 2, -D / 2], [B / 2, -D / 2], [B / 2, D / 2], [-B / 2, D / 2]], peak = T.ridgeY + between(q.h, 0.2, 3, 1);
      d.material.chimney = { c: "#8a4b3a" };
      addD("chimney", corner.map(([s, t]) => pkt(s, t, peak)), corner.map(([s, t]) => pkt(s, t, T.roofY(...P(s, t)) - 0.1)));
    } else if (q.type === "skylight") {
      const corner = [[-B / 2, -D / 2], [B / 2, -D / 2], [B / 2, D / 2], [-B / 2, D / 2]], y = (s, t) => T.roofY(...P(s, t));
      d.material.roofGlass = { c: "#2b3a52" };
      addD("roofGlass", corner.map(([s, t]) => pkt(s, t, y(s, t) + 0.05)), corner.map(([s, t]) => pkt(s, t, y(s, t))));
    } else {
      const forward = D / 2, y0 = T.roofY(...P(0, forward)), tn = Math.tan(k.roof.slope * Math.PI / 180), yT = y0 + 1, yR = yT + B / 2 * 0.55;
      const rear = y => forward - max(0.3, min((y - y0) / tn, 6));
      d.material.roofGlass = { c: "#2b3a52" };
      const front = [[-B / 2, y0 - 0.1], [B / 2, y0 - 0.1], [B / 2, yT], [0, yR], [-B / 2, yT]];
      addD("wall", front.map(([s, y]) => pkt(s, forward, y)), front.map(([s, y]) => pkt(s, forward - 0.1, y)));
      const glass = [[-B / 2 + 0.2, y0 + 0.25], [B / 2 - 0.2, y0 + 0.25], [B / 2 - 0.2, yT - 0.1], [-B / 2 + 0.2, yT - 0.1]];
      addD("roofGlass", glass.map(([s, y]) => pkt(s, forward + 0.03, y)), glass.map(([s, y]) => pkt(s, forward, y)));
      for (const s of [-B / 2, B / 2]) {
        const side = x => [pkt(x, forward, y0), pkt(x, forward, yT), pkt(x, rear(yT), yT)];
        addD("wall", side(s), side(s - Math.sign(s) * 0.1));
        const roof = [pkt(s + Math.sign(s) * 0.1, forward + 0.15, yT), pkt(s + Math.sign(s) * 0.1, rear(yT), yT), pkt(0, rear(yR), yR), pkt(0, forward + 0.15, yR)];
        addD(T.mat, roof.map(([x, y, z]) => [x, y + 0.06, z]), roof);
      }
    }
    put(nameLabel, parts);
  }
}

export function buildAllRoof(d, plan) {
  const { m } = planMode(plan), several = plan.bodyList.length > 1;
  if (several) d.bodyList = plan.bodyList.map(k => {
    const P = plan.wallList.filter(w => bodyOf(plan, w) === k).flatMap(w => [w.a, w.b]).map(m), x = P.map(q => q[0]), z = P.map(q => q[1]);
    return { id: k.id, nameLabel: k.nameLabel, type: k.type, box: P.length ? [min(...x), min(...z), max(...x), max(...z)].map(n => round(n * 100) / 100) : null };
  });
  for (const k of plan.bodyList) if (k.roof.form !== "none" && (k.roof.form !== "flat" || k.roof.parts || k.roof.panels)) buildRoof(d, plan, k, m, k.ceilHeight + 0.3, several);
}

export function buildRailings(d, plan) {
  const { m } = planMode(plan);
  function railing(r, mm, Y) {
    const VW = plan.wallList.filter(w => w.storey === r.storey).map(w => ({ a: m(w.a), b: m(w.b), t: w.t }));
    const spacing = (p, a, b) => { const vx = b[0] - a[0], vz = b[1] - a[1], l = vx * vx + vz * vz || 1, t = max(0, min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l)); return hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vz); };
    const ccw = surface(mm) > 0, parts = [], led = [];
    mm.forEach((A, k) => {
      const B = mm[(k + 1) % mm.length], L = hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.05) return;
      const ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, nx = ccw ? uz : -uz, nz = ccw ? -ux : ux;
      const N = max(1, Math.ceil(L / 0.1)), free = [];
      for (let i = 0; i < N; i++) { const s = (i + 0.5) * L / N, p = [A[0] + ux * s, A[1] + uz * s];
        free.push(!VW.some(w => { const wl = hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, pair = abs(((w.b[0] - w.a[0]) * uz - (w.b[1] - w.a[1]) * ux) / wl) < 0.2; return pair && spacing(p, w.a, w.b) <= w.t / 2 + 0.08; })); }
      for (let i = 0; i < N;) { if (!free[i]) { i++; continue; } let j = i; while (j < N && free[j]) j++;
        const s0 = i * L / N, s1 = j * L / N, in0 = 0.03, bit = k2 => { const o0 = in0, o1 = in0 + k2;
          return [[s0, o0], [s0, o1], [s1, o1], [s1, o0]].map(([s, o]) => [round((A[0] + ux * s + nx * o) * 100), round((A[1] + uz * s + nz * o) * 100)]); };
        parts.push(drawerY(bit(0.02), Y + 2, Y + 100)); led.push(drawerY(bit(0.05), Y + 100, Y + 110)); i = j; }
    });
    if (!parts.length) return;
    d.material.railing = { c: "#9fb4c4", o: 0.45 }; d.material.handrail = { c: "#6b7078" };
    const n = "racke_" + r.id; d.object.push({ n, d: [...parts.map(d => ({ m: "railing", ...d })), ...led.map(d => ({ m: "ledstang", ...d }))] });
    if (r.storey) d.groups.roof.push(n);
  }
  for (const r of plan.room) {
    if (r.type !== "balcony") continue;
    const k = bodyOf(plan, r);
    railing(r, r.p.map(m), round((k.floor + (r.floor || 0) + r.storey * (k.ceilHeight + 0.3)) * 100));
  }
}
