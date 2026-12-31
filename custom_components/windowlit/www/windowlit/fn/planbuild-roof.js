const {min,max,round,abs,hypot} = Math;

import { planMode, bodyOf, inside, tile, surface, drawerY, roofMaterial, wallEnds, askew } from "./planbuild.js";
import { facade, outerSide } from "./planbuild-materials.js";
import { FLAT_UP } from "./edge-fields.js";
import { SLOPING, brokenRoof, isBroken } from "./roof-form.js";
import { convex, lofts, openAbove, overEdge, lowerPart } from "./over-rooms.js";
import { ceilingOf, riseOf } from "./storey-heights.js";
import { wantsUp } from "./tall-windows.js";
import { holeAt, holesOf, ringOf, seenSides } from "./floor-holes.js";

function body(upper, bottomSide) {
  const n = upper.length, p = [...upper.flat(), ...bottomSide.flat()], i = [];
  if (upper.flat().every((v,j)=>v===p[j+n*3])) return {p:upper.flat(),i:n===3?[0,1,2]:[0,1,2,0,2,3]};
  for (let k = 1; k + 1 < n; k++) i.push(0, k, k + 1, n, n + k + 1, n + k);
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; i.push(k, k2, n + k2, k, n + k2, n + k); }
  return { p, i };
}

const TJ = 0.18, IN_ROOF = 0.03;   // metres: how thick a roof is, and how far under its top the walls end

/** What is left of a closed part under a plane: under(x, z) gives its height, in cm. A flat part gets no lid. */
export const cutPart = (part, under) => halfPart(part, (q) => q[1] - under(q[0], q[2]));
/** What is left of a closed part where over(point) is not above 0. fine: how many steps there are in a centimetre. */
export function halfPart(part, over, fine = 10) {
  const { p } = part, at = (i) => p.slice(i * 3, i * 3 + 3); let any = false;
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
  return { ...part, p: out.flat().map((v) => round(v * fine) / fine), i: idx };
}
const SLOPE_DIR = { 0: [0, 1], 90: [-1, 0], 180: [0, -1], 270: [1, 0] };

function buildRoof(d, plan, k, m, several) {
  const slopes = d.slopes || new Map();
  const alla = plan.wallList.filter(w => bodyOf(plan, w) === k);
  if (!alla.length) return;
  const peak = max(...alla.map(w => w.storey)), VW = alla.filter(w => w.storey === peak), CH = ceilingOf(k, peak), TC = k.floor + riseOf(k, peak) + CH;
  const low = SLOPING.includes(k.roof.form) && !k.roof.panels && k.roof.knee < CH, TH = low ? TC - CH + k.roof.knee : TC;   // TH: where the roof begins, TC: the ceiling, which the walls go up to before the roof cuts them
  const hv = max(...VW.map(w => w.t)) / 2, bay = plan.round && SLOPING.includes(k.roof.form) && !k.roof.panels && !low ? plan.round.bays(plan, VW, m, hv) : null, SW = bay ? bay.walls : VW, P = SW.flatMap(w => [w.a, w.b]).map(m);   // bay: what the round walls stand out with
  const X0 = min(...P.map(q => q[0])) - hv, X1 = max(...P.map(q => q[0])) + hv, Z0 = min(...P.map(q => q[1])) - hv, Z1 = max(...P.map(q => q[1])) + hv;
  const form = k.roof.form, tn = Math.tan(k.roof.slope * Math.PI / 180), U = k.roof.eaves, suffix = several ? k.id + "_" : "";
  const cm = q => q.map(v => k.roof.panels || isBroken(form) || plan.round ? round(v*10000)/100 : round(v*100));   // on a steep surface half a centimetre to the side is two in height
  const add = (n, material, a, b, snow) => { if (k.open && material === "wall") return; d.object.push({ n, d: [{ m: material, ...body(a.map(cm), b.map(cm)) }] }); d.groups.roof.push(n); if (snow) d.snow[n] = "#f4f8fd"; };
  // beside a loft a gable is seen from inside too: only its outside has the boards of the facade. a is the outside, b the inside
  const loft = lofts(plan).some(r => bodyOf(plan, r) === k), addGable = (n, material, a, b) => {
    if (!loft || material === "wall") return add(n, material, a, b);
    const skin = a.map((q, i) => { const L = hypot(b[i][0] - q[0], b[i][2] - q[2]) || 1; return [q[0] + (b[i][0] - q[0]) * 0.03 / L, q[1], q[2] + (b[i][2] - q[2]) * 0.03 / L]; });
    add(n, material, a, skin); if (!k.open) d.object.at(-1).d.push({ m: "wall", ...body(skin.map(cm), b.map(cm)) });
  };
  // the wall goes on up to the roof: a gable has the facade of the longest wall below it. axis: 0 = x, 1 = z, at: where that side of the house is
  const gable = (axis, at) => { if (k.open) return "wall"; const long = (w) => hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), w = SW.filter(q => q.side !== "neighbour" && [q.a, q.b].every(e => abs(m(e)[axis] - at) < hv + 0.05)).sort((p, q) => long(q) - long(p))[0]; return w && w.facade ? facade(w, d.material) : "wall"; };
  const lx = k.roof.ridge === "x" || (k.roof.ridge === "auto" && X1 - X0 >= Z1 - Z0), mat = roofMaterial(k, d.material, lx ? "x" : "z");
  if (k.roof.panels) return k.roof.panels.forEach(({corners,offset,wall},i)=>{
    const a = corners.map(([x,y,z])=>{const [u,v]=m([x,z]); return [u,y,v]});
    add((wall?"gable_":"roof_")+suffix+i,wall?"wall":mat,a,a.map(q=>q.map((v,j)=>v+offset[j])),!wall);
  });
  if (form === "flat") return buildParts(d, { ...k, roof: { ...k.roof, parts: (k.roof.parts || []).filter(q => q.type === "chimney" || q.type === "skylight") } }, m, { drawer: [X0, Z0, X1, Z1], mat, roofY: () => TH + (k.roof.up || FLAT_UP), ridgeY: TH + (k.roof.up || FLAT_UP), downwards: () => [0, 1] });
  const floorArea = plan.room.filter(r => r.storey === peak && bodyOf(plan, r) === k).reduce((s, r) => s + abs(surface(r.p)), 0);
  if (floorArea && floorArea < 0.85 * (X1 - X0 - 2 * hv) * (Z1 - Z0 - 2 * hv)) (d.warnings ||= []).push({ type: "ej_rektangel", body: k.id });

  // against a higher part of the house, along most of that side, the roof ends in its wall: the eaves do not go on into the rooms there. [x0, z0, x1, z1]
  const out = (axis, end, y) => { const at = (end ? [X1, Z1] : [X0, Z0])[axis] + (end ? 0.3 : -0.3), [c0, c1] = axis ? [X0, X1] : [Z0, Z1];
    return [0.15, 0.5, 0.85].filter(s => { const c = c0 + (c1 - c0) * s, h = y(axis ? c : at, axis ? at : c); return plan.room.some(r => { const q = bodyOf(plan, r), y0 = q.floor + (r.floor || 0) + riseOf(q, r.storey); return q !== k && !q.open && r.type !== "balcony" && h > y0 - 0.3 && h < y0 + (r.ceilHeight || ceilingOf(q, r.storey)) && inside(axis ? [c, at] : [at, c], r.p.map(m)); }); }).length > 1 ? -0.02 : U; };
  const dropSurface = (n, pts) => add(n, mat, pts, pts.map(q => [q[0], q[1] - TJ, q[2]]), true);
  const [A0, A1, B0, B1] = lx ? [X0, X1, Z0, Z1] : [Z0, Z1, X0, X1], Bm = (B0 + B1) / 2, yE = TH - U * tn, yR = TH + (Bm - B0) * tn;
  const C = (a, y, b) => (lx ? [a, y, b] : [b, y, a]);
  let roofY, downwards, planes, broken = null, ridgeY = yR, nr = 0;
  // a wall that goes on up into the roof is drawn as high as the ridge, and what is above the roof is cut off below
  const wallUp = (material, ring, from) => { if (ridgeY - from > 0.02) add("tak_gavel_" + suffix + ++nr, material, ring.map(([x, z]) => [x, ridgeY, z]), ring.map(([x, z]) => [x, from, z])); };
  // a gable stands only over the house: from where to where there are rooms along that side, or null when they go all the way
  const mine = plan.room.filter(r => bodyOf(plan, r) === k), along = (axis, at) => {
    const [b0, b1] = axis ? [X0, X1] : [Z0, Z1], l = mine.filter(r => r.storey === peak).flatMap(r => { const p = r.p.map(m); return p.map((a, i) => [a, p[(i + 1) % p.length]]); }).concat(bay ? [...bay.out.values()].map(o => o.chord) : []).filter(e => e.every(q => abs(q[axis] - at) < 2 * hv + 0.1)).map(e => e.map(q => q[1 - axis]).sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]), out = [];
    for (const [a, b] of l) { const last = out[out.length - 1]; if (last && a - last[1] < 2 * hv + 0.1) last[1] = max(last[1], b); else out.push([a, b]); }
    const spans = out.map(([a, b]) => [a - b0 < 2 * hv + 0.1 ? b0 : a - hv, b1 - b < 2 * hv + 0.1 ? b1 : b + hv]); return !spans.length || (spans.length === 1 && spans[0][0] === b0 && spans[0][1] === b1) ? null : spans;
  };
  const standing = (axis, at, inward, spans) => { const a2 = at + inward * 2 * hv, C2 = (a, b) => (axis ? [b, a] : [a, b]); for (const [b0, b1] of spans) wallUp(gable(axis, at), [C2(at, b0), C2(a2, b0), C2(a2, b1), C2(at, b1)], TC); };
  if (isBroken(form)) {
    broken = brokenRoof(k.roof, [X0, Z0, X1, Z1]);
    roofY = (x, z) => TH + broken.height(x, z); planes = broken.planes.map(h => (x, z) => TH + h(x, z)); downwards = (x, z) => broken.face(x, z).down;
    broken.faces.forEach((f, i) => { const pts = f.ring.map(([x, z]) => [x, TH + f.h(x, z), z]); add((form === "gambrel" ? "tak_sadel_" : "tak_valm_") + suffix + (i + 1), roofMaterial(k, d.material, f.down[0] ? "z" : "x"), pts, pts.map(q => [q[0], q[1] - TJ, q[2]]), f.snow); });
    ridgeY = TH + broken.m.ridge;
    for (const { at, axis, inward } of broken.gable) standing(axis, at, inward, along(axis, at) || [axis ? [X0, X1] : [Z0, Z1]]);
  } else if (form === "gableRoof") {
    roofY = (x, z) => TH + min((lx ? z : x) - B0, B1 - (lx ? z : x)) * tn;
    planes = [B0, B1].map((b, i) => (x, z) => TH + ((lx ? z : x) - b) * (i ? -tn : tn));
    downwards = (x, z) => { const s = (lx ? z : x) < Bm ? -1 : 1; return lx ? [0, s] : [s, 0]; };
    const [a0, a1] = [0, 1].map(e => out(lx ? 0 : 1, e, roofY)), [b0, b1] = [0, 1].map(e => out(lx ? 1 : 0, e, roofY));
    [[B0 - b0, b0], [B1 + b1, b1]].forEach(([at, u], i) => dropSurface("tak_sadel_" + suffix + (i + 1), [C(A0 - a0, TH - u * tn, at), C(A1 + a1, TH - u * tn, at), C(A1 + a1, yR, Bm), C(A0 - a0, yR, Bm)]));
    [[A0, A0 + 2 * hv], [A1, A1 - 2 * hv]].forEach(([a, a2], i) => {
      const spans = along(lx ? 0 : 1, a); if (spans) return standing(lx ? 0 : 1, a, i ? -1 : 1, spans);
      if (yR - TJ < TC + 0.02) return;
      const inn = (TC - TH) / tn, tri = x => [C(x, TC, B0 + inn), C(x, TC, B1 - inn), C(x, yR - TJ, Bm)];
      addGable("tak_gavel_" + suffix + ++nr, gable(lx ? 0 : 1, a), tri(a), tri(a2));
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
    dropSurface("tak_pulpet_" + suffix + 1, ((x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]])(X0 - out(0, 0, height), Z0 - out(1, 0, height), X1 + out(0, 1, height), Z1 + out(1, 1, height)).map(([x, z]) => [x, height(x, z), z]));
    const inner = [[X0 + 2 * hv, Z0 + 2 * hv], [X1 - 2 * hv, Z0 + 2 * hv], [X1 - 2 * hv, Z1 - 2 * hv], [X0 + 2 * hv, Z1 - 2 * hv]];
    ridgeY = max(...corner.map(q => height(...q)));
    corner.forEach((a, i) => {
      const j = (i + 1) % 4, b = corner[j];
      if (max(height(...a), height(...b)) - TJ <= TC + 0.01) return;
      const axis = i % 2 ? 0 : 1, at = a[axis], spans = along(axis, at); if (spans) return standing(axis, at, i === 0 || i === 3 ? 1 : -1, spans);
      const surface_ = (p, q) => [[p[0], TC, p[1]], [q[0], TC, q[1]], [q[0], max(TC, height(...q) - TJ), q[1]], [p[0], max(TC, height(...p) - TJ), p[1]]];
      addGable("tak_gavel_" + suffix + ++nr, gable(i % 2 ? 0 : 1, i % 2 ? a[0] : a[1]), surface_(a, b), surface_(inner[i], inner[j]));
    });
  }
  // what stands out from the house by a round wall: under a gable, or further out than the eaves, it has a flat roof of its own. Within the eaves the roof lies over it
  const over = q => min(...planes.map(h => h(...q))), free = new Set();   // free: the roof does not cut these walls
  if (bay) {
    const lids = [...bay.out].filter(([id, o]) => { const side = over(o.q) >= TC - 0.01, far = o.depth > U - 0.02; if (!side && far) free.add(id); return side || far; }).flatMap(([, o]) => o.chord), mine = ring => lids.some(q => ring.some(p => hypot(p[0] - q[0], p[1] - q[1]) < 0.05));
    for (const r of plan.room) if (r.storey === peak && r.type !== "balcony" && bodyOf(plan, r) === k) plan.round.outside(r.p.map(m), bay.box).filter(mine).forEach((ring, i) => {
      const y = k.floor + riseOf(k, peak) + (r.floor || 0) + (r.ceilHeight || CH), n = "tak_" + r.id + "_bay" + (i + 1), at = ring.map(([x, z]) => [round(x * 1e4) / 100, round(z * 1e4) / 100]); d.object.push({ n, d: [{ m: mat, ...tile(at, round(y * 100), round((y + FLAT_UP) * 100)) }] }); d.groups.roof.push(n); d.snow[n] = "#f4f8fd";
    });
  }
  // where the house goes in under its roof, as in an L, the roof is well over the top of the walls: they go on up into it
  for (const w of VW) {
    if (w.side === "neighbour" || k.open || bay?.out.has(w.of)) continue;
    const [ax, az] = m(w.a), [bx, bz] = m(w.b), L = hypot(bx - ax, bz - az), u = [(bx - ax) / L, (bz - az) / L];
    // which side is outdoors. One room can go through both buildings, and a wall can be drawn before its room: then the side of the house it stands on says it
    const edge = sd => { const x = ax - u[1] * sd * w.t / 2, z = az + u[0] * sd * w.t / 2; return abs(u[0]) > 0.999 ? min(abs(z - Z0), abs(z - Z1)) < 0.02 : abs(u[1]) > 0.999 && min(abs(x - X0), abs(x - X1)) < 0.02; };
    const s = outerSide(w, mine) || outerSide(w, plan.room) || (edge(1) ? 1 : edge(-1) ? -1 : 0); if (!s) continue;
    const [s0, s1] = wallEnds(w, plan), P = (t, o) => { if (w.cut) t += askew(w, L, t, s * o); return [ax + u[0] * t - u[1] * s * o, az + u[1] * t + u[0] * s * o]; }, mid = P(L / 2, w.t / 2);
    if (broken ? broken.gable.some(g => abs(mid[g.axis] - g.at) < 0.05) : min(abs(mid[0] - X0), abs(mid[0] - X1), abs(mid[1] - Z0), abs(mid[1] - Z1)) < 0.05) continue;
    wallUp(w.facade ? facade(w, d.material) : "wall", [P(s0, -w.t / 2), P(s1, -w.t / 2), P(s1, w.t / 2), P(s0, w.t / 2)], max(TH, ...d.object.filter(o => o.n === "vagg_" + w.id).flatMap(o => o.d).flatMap(q => q.p.filter((v, i) => i % 3 === 1)).map(v => v / 100)));
  }
  // at the eaves the top of a wall is level with the roof, and a gable begins there: they end inside the roof, or the wall is seen as a line on it
  const own = new Set(VW.filter(w => !free.has(w.of)).flatMap(w => ["vagg_" + w.id, "yta_" + w.id])), gableName = new RegExp(`^tak_gavel_${suffix}\\d+$`);
  for (const o of d.object) if (own.has(o.n) || gableName.test(o.n)) for (const h of planes) for (const e of o.core ? ["d", "core"] : ["d"]) o[e] = o[e].map(q => cutPart(q, (x, z) => (h(x / 100, z / 100) - IN_ROOF) * 100)).filter(Boolean);
  slopes.set(k.id, { low, planes }); d.slopes = slopes;
  if (low) {   // and so do the doors and windows in a wall that is lower now
    const ids = new Set(plan.openings.filter(o => VW.some(w => w.id === o.wall) || alla.some(w => w.id === o.wall && wantsUp(plan, o, w))).map(o => o.id)), names = new Set(Object.entries(d.openingRooms || {}).filter(([, x]) => ids.has(x.id)).map(([n]) => n));
    for (const o of d.object) if (names.has(o.n)) for (const h of planes) o.d = o.d.map(q => cutPart(q, (x, z) => (h(x / 100, z / 100) - IN_ROOF) * 100)).filter(Boolean);
    const gone = new Set(d.object.filter(o => gableName.test(o.n) && !o.d.length).map(o => o.n)); if (gone.size) { d.object = d.object.filter(o => !gone.has(o.n)); d.groups.roof = d.groups.roof.filter(n => !gone.has(n)); }
  }
  buildParts(d, k, m, { mat, roofY, downwards, ridgeY, drawer: [X0, Z0, X1, Z1], broken });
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
      let at = 0, long = D, up = 0.05;
      if (T.broken) {   // it is as long along the slope as it says, and lies in one of the surfaces: at a break it moves to the side where its middle is
        const own = T.broken.face(px, pz); long = D / hypot(1, own.tilt); up *= hypot(1, own.tilt);
        const out = t => T.broken.face(...P(0, t)).h !== own.h; for (const e of [-1, 1]) if (out(e * long / 2)) { let i = 0, j = long / 2; for (let n = 0; n < 20; n++) { const v = (i + j) / 2; if (out(e * v)) j = v; else i = v; } at -= e * (long / 2 - i + 0.03); }
      }
      const corner = [[-B / 2, at - long / 2], [B / 2, at - long / 2], [B / 2, at + long / 2], [-B / 2, at + long / 2]], y = (s, t) => T.roofY(...P(s, t));
      d.material.roofGlass = { c: "#2b3a52" };
      addD("roofGlass", corner.map(([s, t]) => pkt(s, t, y(s, t) + up)), corner.map(([s, t]) => pkt(s, t, y(s, t))));
    } else {
      const forward = D / 2, y0 = T.roofY(...P(0, forward)), tn = Math.tan(k.roof.slope * Math.PI / 180), yT = y0 + 1, yR = yT + B / 2 * 0.55;
      let back = null;   // how far in the ridge is, when the dormer is higher than it: there it ends with a wall
      if (T.broken) for (let t = 0.3; back == null && t < 40; t += 0.02) { const h = T.roofY(...P(0, forward - t)); if (h >= yR) break; if (T.roofY(...P(0, forward - t - 0.02)) <= h + 1e-6) back = t; }
      const rear = T.broken ? y => { if (back != null) return forward - back; let t = 0.3; while (T.roofY(...P(0, forward - t)) < y) t += 0.02; return forward - t; } : y => forward - max(0.3, min((y - y0) / tn, 6));
      d.material.roofGlass = { c: "#2b3a52" };
      const front = [[-B / 2, y0 - 0.1], [B / 2, y0 - 0.1], [B / 2, yT], [0, yR], [-B / 2, yT]];
      addD("wall", front.map(([s, y]) => pkt(s, forward, y)), front.map(([s, y]) => pkt(s, forward - 0.1, y)));
      if (back != null) { const end = front.map(([s, y]) => [s, y < yT ? min(y0, T.roofY(...P(s, forward - back))) - 0.1 : y]); addD("wall", end.map(([s, y]) => pkt(s, forward - back + 0.1, y)), end.map(([s, y]) => pkt(s, forward - back, y))); }
      const glass = [[-B / 2 + 0.2, y0 + 0.25], [B / 2 - 0.2, y0 + 0.25], [B / 2 - 0.2, yT - 0.1], [-B / 2 + 0.2, yT - 0.1]];
      addD("roofGlass", glass.map(([s, y]) => pkt(s, forward + 0.03, y)), glass.map(([s, y]) => pkt(s, forward, y)));
      for (const s of [-B / 2, B / 2]) {
        const side = x => [pkt(x, forward, y0), pkt(x, forward, yT), pkt(x, rear(yT), yT), ...(back == null ? [] : [pkt(x, rear(yT), min(yT, T.roofY(...P(x, rear(yT)))) - 0.1)])];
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
  for (const k of plan.bodyList) if (k.roof.form !== "none" && (k.roof.form !== "flat" || k.roof.parts || k.roof.panels)) buildRoof(d, plan, k, m, several);
}

/** What somebody who walks in the house has over the head, in the rooms where that is not one level ceiling: under a roof with low walls, in a loft and beside it.
 *  room.vault: [{ ring, y }], the corners of each piece as the card draws it, and the height of each corner. */
export function buildVaults(d, plan) {
  const { dx, dz } = planMode(plan), slopes = d.slopes || new Map(), high = new Set(lofts(plan)); delete d.slopes;
  for (const r of plan.room) {
    if (r.type === "balcony") continue;
    const k = bodyOf(plan, r), roof = slopes.get(k.id), base = k.floor + (r.floor || 0), covered = [], open = openAbove(plan, r, covered), peak = max(...plan.wallList.filter(w => bodyOf(plan, w) === k).map(w => w.storey));
    if (!high.has(r) && !open.some(q => q.storey > r.storey) && !(roof?.low && r.storey === peak)) continue;
    const level = y => [() => y - 0.005], ceil = (s) => (s === r.storey ? base + riseOf(k, s) + (r.ceilHeight || ceilingOf(k, s)) : k.floor + riseOf(k, s) + ceilingOf(k, s)), sloping = roof ? roof.planes.map(h => ([x, z]) => h(x + dx, z + dz) - TJ - 0.01) : [];
    const pieces = covered.map(R => [R, level(base + riseOf(k, r.storey) + ceilingOf(k, r.storey))]);
    for (const { storey, rings } of open) for (const R of rings.flatMap(convex)) pieces.push([R, storey === peak && sloping.length ? [...sloping, ...(storey > r.storey || high.has(r) ? [] : level(ceil(storey)))] : level(ceil(storey))]);
    const vault = []; for (const [R, H] of pieces) H.forEach((h, i) => { let q = R; for (let j = 0; q && j < H.length; j++) if (j !== i) q = lowerPart(q, p => h(p) - H[j](p)); if (q) vault.push({ ring: q.map(([x, z]) => [x + dx, z + dz]), y: q.map(h) }); });
    const mine = d.room.find(q => q.id === r.id); if (mine && vault.length) mine.vault = vault;
  }
}

export function buildRailings(d, plan) {
  const { m } = planMode(plan);
  function railing(r, mm, Y, needed = null) {
    const VW = plan.wallList.filter(w => w.storey === r.storey).map(w => ({ a: m(w.a), b: m(w.b), t: w.t }));
    const spacing = (p, a, b) => { const vx = b[0] - a[0], vz = b[1] - a[1], l = vx * vx + vz * vz || 1, t = max(0, min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l)); return hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vz); };
    const ccw = surface(mm) > 0, parts = [], led = [];
    mm.forEach((A, k) => {
      const B = mm[(k + 1) % mm.length], L = hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.05) return;
      const ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, nx = ccw ? uz : -uz, nz = ccw ? -ux : ux;
      const N = max(1, Math.ceil(L / 0.1)), free = [];
      for (let i = 0; i < N; i++) { const s = (i + 0.5) * L / N, p = [A[0] + ux * s, A[1] + uz * s];
        free.push((!needed || needed([p[0] + nx * 0.25, p[1] + nz * 0.25]) || needed([p[0] + nx * 0.01, p[1] + nz * 0.01], true)) && !VW.some(w => { const wl = hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, pair = abs(((w.b[0] - w.a[0]) * uz - (w.b[1] - w.a[1]) * ux) / wl) < 0.2; return pair && spacing(p, w.a, w.b) <= w.t / 2 + 0.08; })); }
      for (let i = 0; i < N;) { if (!free[i]) { i++; continue; } let j = i; while (j < N && free[j]) j++;
        let s0 = i * L / N, s1 = j * L / N; if (holesOf(r).length) {   // round a hole the railings stand in from its edge, so in a corner of it they go on until they meet
          const far = (P, Q) => hypot(Q[0] - P[0], Q[1] - P[1]) < 0.05 || abs((Q[0] - P[0]) * uz - (Q[1] - P[1]) * ux) / hypot(Q[0] - P[0], Q[1] - P[1]) < 0.05, seen = seenSides(mm), same = (P, Q) => hypot(P[0] - Q[0], P[1] - Q[1]) < 0.002, C = seen.find((e) => same(e[1], A))?.[0] || B, D = seen.find((e) => same(e[0], B))?.[1] || A, turn = (P, Q) => (Q[0] - P[0]) * nx + (Q[1] - P[1]) * nz > 0.02;
          const more = (P, Q, s) => { const l = hypot(Q[0] - P[0], Q[1] - P[1]), c = ((Q[0] - P[0]) * ux + (Q[1] - P[1]) * uz) / l * s; return min(0.4, 0.08 * Math.sqrt((1 - c) / max(1e-3, 1 + c))); };   // the sharper the corner, the further
          if (!i && !far(A, C) && turn(A, C)) s0 -= more(A, C, -1); if (j === N && !far(B, D) && turn(B, D)) s1 += more(B, D, 1);
        }
        const in0 = needed ? -0.08 : 0.03, bit = k2 => { const o0 = in0, o1 = in0 + k2;
          return [[s0, o0], [s0, o1], [s1, o1], [s1, o0]].map(([s, o]) => [round((A[0] + ux * s + nx * o) * 100), round((A[1] + uz * s + nz * o) * 100)]); };
        parts.push(drawerY(bit(0.02), Y + 2, Y + 100)); led.push(drawerY(bit(0.05), Y + 100, Y + 110)); i = j; }
    });
    if (!parts.length) return;
    d.material.railing = { c: "#9fb4c4", o: 0.45 }; d.material.handrail = { c: "#6b7078" };
    const n = "racke_" + r.id; d.object.push({ n, d: [...parts.map(d => ({ m: "railing", ...d })), ...led.map(d => ({ m: "handrail", ...d }))] });
    if (r.storey) d.groups.roof.push(n);
  }
  for (const r of plan.room) {
    if (r.type !== "balcony") continue;
    const k = bodyOf(plan, r);
    railing(r, r.p.map(m), round((k.floor + (r.floor || 0) + riseOf(k, r.storey)) * 100));
  }
  const { dx, dz } = planMode(plan);
  for (const r of lofts(plan)) { const k = bodyOf(plan, r); railing(r, ringOf(r).map(m), round((k.floor + (r.floor || 0) + riseOf(k, r.storey)) * 100), ([x, z], hole) => (hole ? holeAt(r, [x - dx, z - dz]) >= 0 : overEdge(plan, r, [x - dx, z - dz]))); }
}
