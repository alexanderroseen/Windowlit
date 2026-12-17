// Husritarens tak (HB-1, DESIGN-HUSBYGGE-P1 2.3): lutande tak byggs här, platta tak i planbygge.js. Lat-laddad av byggHusAllt
// bara när någon byggnad har lutande tak: sadel, valm eller pulpet.
import { planMode, bodyOf, surface, drawerY } from "./planbygge.js";

// kropp mellan två lika långa hörnlistor i 3D (cm, samma ordning): ovansida, undersida och kanter
function body(upper, bottomSide) {
  const n = upper.length, p = [...upper.flat(), ...bottomSide.flat()], i = [];
  for (let k = 1; k + 1 < n; k++) i.push(0, k, k + 1, n, n + k + 1, n + k);
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; i.push(k, k2, n + k2, k, n + k2, n + k); }
  return { p, i };
}

const TJ = 0.18;   // takets tjocklek (m)
const SLOPE_DIR = { 0: [0, 1], 90: [-1, 0], 180: [0, -1], 270: [1, 0] };   // pulpet: åt vilket håll taket lutar ned (0 = söder +z)

// en byggnads tak över den yttre rektangeln (översta våningens väggar, ytterkanter). L-formade byggnader får ett tak över
// hela rektangeln (och en varning) – dela dem i två byggnader.
function buildRoof(d, plan, k, m, VH, several) {
  const alla = plan.wallList.filter((w) => bodyOf(plan, w) === k);
  if (!alla.length) return;
  const peak = Math.max(...alla.map((w) => w.storey)), VW = alla.filter((w) => w.storey === peak), TH = k.floor + peak * VH + k.ceilHeight;
  const hv = Math.max(...VW.map((w) => w.t)) / 2, P = VW.flatMap((w) => [w.a, w.b]).map(m);
  const X0 = Math.min(...P.map((q) => q[0])) - hv, X1 = Math.max(...P.map((q) => q[0])) + hv, Z0 = Math.min(...P.map((q) => q[1])) - hv, Z1 = Math.max(...P.map((q) => q[1])) + hv;
  const form = k.roof.form, tn = Math.tan(k.roof.slope * Math.PI / 180), U = k.roof.eaves, suffix = several ? k.id + "_" : "";
  if (form === "flat") return buildParts(d, { ...k, roof: { ...k.roof, parts: (k.roof.parts || []).filter((q) => q.type === "chimney") } }, m, { drawer: [X0, Z0, X1, Z1], mat: "roof", roofY: () => TH, ridgeY: TH, downwards: () => [0, 1] });   // HB-P2E-F1
  const floorArea = plan.room.filter((r) => r.storey === peak && bodyOf(plan, r) === k).reduce((s, r) => s + Math.abs(surface(r.p)), 0);
  if (floorArea && floorArea < 0.85 * (X1 - X0 - 2 * hv) * (Z1 - Z0 - 2 * hv)) (d.warnings ||= []).push({ type: "ej_rektangel", body: k.id });
  let mat = "roof";
  if (k.roof.colour) { mat = "tak_" + k.id; d.material[mat] = { c: k.roof.colour }; }
  const cm = (q) => q.map((v) => Math.round(v * 100));
  const add = (n, material, a, b, snow) => { if (k.open && material === "wall") return; d.object.push({ n, d: [{ m: material, ...body(a.map(cm), b.map(cm)) }] }); d.groups.roof.push(n); if (snow) d.snow[n] = "#f4f8fd"; };
  const dropSurface = (n, pts) => add(n, mat, pts, pts.map((q) => [q[0], q[1] - TJ, q[2]]), true);
  const lx = k.roof.ridge === "x" || (k.roof.ridge === "auto" && X1 - X0 >= Z1 - Z0);
  const [A0, A1, B0, B1] = lx ? [X0, X1, Z0, Z1] : [Z0, Z1, X0, X1], Bm = (B0 + B1) / 2, yE = TH - U * tn, yR = TH + (Bm - B0) * tn;
  const C = (a, y, b) => (lx ? [a, y, b] : [b, y, a]);   // längs nocken a, tvärs b
  let roofY, downwards;   // takytans höjd i (x, z) och riktningen nedför fallet där
  if (form === "gableRoof") {
    roofY = (x, z) => TH + Math.min((lx ? z : x) - B0, B1 - (lx ? z : x)) * tn;
    downwards = (x, z) => { const s = (lx ? z : x) < Bm ? -1 : 1; return lx ? [0, s] : [s, 0]; };
    [B0 - U, B1 + U].forEach((out, i) => dropSurface("tak_sadel_" + suffix + (i + 1), [C(A0 - U, yE, out), C(A1 + U, yE, out), C(A1 + U, yR, Bm), C(A0 - U, yR, Bm)]));
    [[A0, A0 + 2 * hv], [A1, A1 - 2 * hv]].forEach(([a, a2], i) => {   // gavelspetsen ovanför väggen
      const tri = (x) => [C(x, TH, B0), C(x, TH, B1), C(x, yR - TJ, Bm)];
      add("tak_gavel_" + suffix + (i + 1), "wall", tri(a), tri(a2));
    });
  } else if (form === "hipRoof") {   // fyra fall; kvadratisk byggnad → tältak
    roofY = (x, z) => TH + Math.min(x - X0, X1 - x, z - Z0, Z1 - z) * tn;
    downwards = (x, z) => { const a = [[x - X0, [-1, 0]], [X1 - x, [1, 0]], [z - Z0, [0, -1]], [Z1 - z, [0, 1]]].sort((p, q) => p[0] - q[0]); return a[0][1]; };
    const hb = (B1 - B0) / 2 + U, middle = (A0 + A1) / 2, r0 = Math.min(middle, A0 - U + hb), r1 = Math.max(middle, A1 + U - hb);
    [B0 - U, B1 + U].forEach((out, i) => dropSurface("tak_valm_" + suffix + (i + 1), [C(A0 - U, yE, out), C(A1 + U, yE, out), C(r1, yR, Bm), C(r0, yR, Bm)]));
    [[A0 - U, r0], [A1 + U, r1]].forEach(([a, r], i) => dropSurface("tak_valm_" + suffix + (i + 3), [C(a, yE, B0 - U), C(r, yR, Bm), C(a, yE, B1 + U)]));
  } else {   // pulpet: ett fall, väggen fylls upp till taket
    const [fx, fz] = SLOPE_DIR[k.roof.slopeDir], upward = (x, z) => -(x * fx + z * fz);
    const corner = [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], lowest = Math.min(...corner.map(([x, z]) => upward(x, z)));
    const height = (x, z) => TH + (upward(x, z) - lowest) * tn;
    roofY = height; downwards = () => [fx, fz];
    dropSurface("tak_pulpet_" + suffix + 1, [[X0 - U, Z0 - U], [X1 + U, Z0 - U], [X1 + U, Z1 + U], [X0 - U, Z1 + U]].map(([x, z]) => [x, height(x, z), z]));
    const inner = [[X0 + 2 * hv, Z0 + 2 * hv], [X1 - 2 * hv, Z0 + 2 * hv], [X1 - 2 * hv, Z1 - 2 * hv], [X0 + 2 * hv, Z1 - 2 * hv]];
    let nr = 0;
    corner.forEach((a, i) => {
      const j = (i + 1) % 4, b = corner[j];
      if (Math.max(height(...a), height(...b)) - TJ <= TH + 0.01) return;   // låga sidan
      const surface_ = (p, q) => [[p[0], TH, p[1]], [q[0], TH, q[1]], [q[0], Math.max(TH, height(...q) - TJ), q[1]], [p[0], Math.max(TH, height(...p) - TJ), p[1]]];
      add("tak_gavel_" + suffix + ++nr, "wall", surface_(a, b), surface_(inner[i], inner[j]));
    });
  }
  buildParts(d, k, m, { mat, roofY, downwards, ridgeY: form === "monoPitch" ? Math.max(roofY(X0, Z0), roofY(X1, Z1), roofY(X0, Z1), roofY(X1, Z0)) : yR, drawer: [X0, Z0, X1, Z1] });
}

// skorsten, takfönster och takkupa (tak.delar: x, z i planen, b = bredd längs takfoten, d = djup nedför fallet)
function buildParts(d, k, m, T) {
  const put = (n, pieces) => { d.object.push({ n, d: pieces.map(([mm, a, b]) => ({ m: mm, ...body(a.map((q) => q.map((v) => Math.round(v * 100))), b.map((q) => q.map((v) => Math.round(v * 100)))) })) }); d.groups.roof.push(n); };
  const nr = {}, [X0, Z0, X1, Z1] = T.drawer, between = (v, a, b, f) => (Number.isFinite(Number(v)) ? Math.min(b, Math.max(a, Number(v))) : f);
  for (const q of k.roof.parts || []) {
    if (!["chimney", "dormer", "skylight"].includes(q.type) || !Number.isFinite(q.x) || !Number.isFinite(q.z)) continue;
    const [px, pz] = m([q.x, q.z]); if (px < X0 || px > X1 || pz < Z0 || pz > Z1) continue;
    const std = { chimney: [0.6, 0.6], skylight: [0.8, 1.2], dormer: [1.5, 1.2] }[q.type], B = between(q.b, 0.3, 4, std[0]), D = between(q.d, 0.3, 4, std[1]);
    const u = T.downwards(px, pz), v = [-u[1], u[0]], nameLabel = q.type + "_" + k.id + "_" + (nr[q.type] = (nr[q.type] || 0) + 1);
    const P = (s, t) => [px + v[0] * s + u[0] * t, pz + v[1] * s + u[1] * t];   // s längs takfoten, t nedför fallet
    const pkt = (s, t, y) => { const [x, z] = P(s, t); return [x, y, z]; };
    const parts = [], addD = (mat, a, b) => parts.push([mat, a, b]);
    if (q.type === "chimney") {
      const corner = [[-B / 2, -D / 2], [B / 2, -D / 2], [B / 2, D / 2], [-B / 2, D / 2]], peak = T.ridgeY + between(q.h, 0.2, 3, 1);
      d.material.chimney = { c: "#8a4b3a" };
      addD("chimney", corner.map(([s, t]) => pkt(s, t, peak)), corner.map(([s, t]) => pkt(s, t, T.roofY(...P(s, t)) - 0.1)));
    } else if (q.type === "skylight") {
      const corner = [[-B / 2, -D / 2], [B / 2, -D / 2], [B / 2, D / 2], [-B / 2, D / 2]], y = (s, t) => T.roofY(...P(s, t));
      d.material.roofGlass = { c: "#2b3a52" };
      addD("takglas", corner.map(([s, t]) => pkt(s, t, y(s, t) + 0.05)), corner.map(([s, t]) => pkt(s, t, y(s, t))));
    } else {   // takkupa: framvägg, två sidor och ett litet sadeltak med nocken vinkelrätt mot husets
      const forward = D / 2, y0 = T.roofY(...P(0, forward)), tn = Math.tan(k.roof.slope * Math.PI / 180), yT = y0 + 1, yR = yT + B / 2 * 0.55;
      const rear = (y) => forward - Math.max(0.3, Math.min((y - y0) / tn, 6));   // så långt upp som taket når y
      d.material.roofGlass = { c: "#2b3a52" };
      const front = [[-B / 2, y0 - 0.1], [B / 2, y0 - 0.1], [B / 2, yT], [0, yR], [-B / 2, yT]];
      addD("wall", front.map(([s, y]) => pkt(s, forward, y)), front.map(([s, y]) => pkt(s, forward - 0.1, y)));
      const glass = [[-B / 2 + 0.2, y0 + 0.25], [B / 2 - 0.2, y0 + 0.25], [B / 2 - 0.2, yT - 0.1], [-B / 2 + 0.2, yT - 0.1]];
      addD("takglas", glass.map(([s, y]) => pkt(s, forward + 0.03, y)), glass.map(([s, y]) => pkt(s, forward, y)));
      for (const s of [-B / 2, B / 2]) {
        const side = (x) => [pkt(x, forward, y0), pkt(x, forward, yT), pkt(x, rear(yT), yT)];
        addD("wall", side(s), side(s - Math.sign(s) * 0.1));
        const roof = [pkt(s + Math.sign(s) * 0.1, forward + 0.15, yT), pkt(s + Math.sign(s) * 0.1, rear(yT), yT), pkt(0, rear(yR), yR), pkt(0, forward + 0.15, yR)];
        addD(T.mat, roof.map(([x, y, z]) => [x, y + 0.06, z]), roof);
      }
    }
    put(nameLabel, parts);
  }
}

// plan = normPlan-resultatet
export function buildAllRoof(d, plan) {
  const { m } = planMode(plan), several = plan.bodyList.length > 1;
  if (several) d.bodyList = plan.bodyList.map((k) => {   // för vila, snabbkort och Hitta: varje byggnad som eget ställe
    const P = plan.wallList.filter((w) => bodyOf(plan, w) === k).flatMap((w) => [w.a, w.b]).map(m), x = P.map((q) => q[0]), z = P.map((q) => q[1]);
    return { id: k.id, nameLabel: k.nameLabel, type: k.type, box: P.length ? [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)].map((n) => Math.round(n * 100) / 100) : null };
  });
  for (const k of plan.bodyList) if (k.roof.form !== "none" && (k.roof.form !== "flat" || k.roof.parts)) buildRoof(d, plan, k, m, k.ceilHeight + 0.3, several);
}

// räcke 1,1 m på balkongens kanter där ingen vägg står (glasskiva + ledstång), 3 cm innanför kanten
export function buildRailings(d, plan) {
  const { m } = planMode(plan);
  function railing(r, mm, Y) {
    const VW = plan.wallList.filter((w) => w.storey === r.storey).map((w) => ({ a: m(w.a), b: m(w.b), t: w.t }));
    const spacing = (p, a, b) => { const vx = b[0] - a[0], vz = b[1] - a[1], l = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l)); return Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vz); };
    const ccw = surface(mm) > 0, parts = [], led = [];
    mm.forEach((A, k) => {
      const B = mm[(k + 1) % mm.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.05) return;
      const ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, nx = ccw ? uz : -uz, nz = ccw ? -ux : ux;   // n = inåt i rummet
      const N = Math.max(1, Math.ceil(L / 0.1)), free = [];
      for (let i = 0; i < N; i++) { const s = (i + 0.5) * L / N, p = [A[0] + ux * s, A[1] + uz * s];
        free.push(!VW.some((w) => { const wl = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, pair = Math.abs(((w.b[0] - w.a[0]) * uz - (w.b[1] - w.a[1]) * ux) / wl) < 0.2; return pair && spacing(p, w.a, w.b) <= w.t / 2 + 0.08; })); }
      for (let i = 0; i < N;) { if (!free[i]) { i++; continue; } let j = i; while (j < N && free[j]) j++;
        const s0 = i * L / N, s1 = j * L / N, in0 = 0.03, bit = (k2) => { const o0 = in0, o1 = in0 + k2;
          return [[s0, o0], [s0, o1], [s1, o1], [s1, o0]].map(([s, o]) => [Math.round((A[0] + ux * s + nx * o) * 100), Math.round((A[1] + uz * s + nz * o) * 100)]); };
        parts.push(drawerY(bit(0.02), Y + 2, Y + 100)); led.push(drawerY(bit(0.05), Y + 100, Y + 110)); i = j; }
    });
    if (!parts.length) return;
    d.material.railing = { c: "#9fb4c4", o: 0.45 }; d.material.handrail = { c: "#6b7078" };
    const n = "racke_" + r.id; d.object.push({ n, d: [...parts.map((d) => ({ m: "railing", ...d })), ...led.map((d) => ({ m: "ledstang", ...d }))] });
    if (r.storey) d.groups.roof.push(n);
  }
  for (const r of plan.room) {
    if (r.type !== "balcony") continue;
    const k = bodyOf(plan, r);
    railing(r, r.p.map(m), Math.round((k.floor + (r.floor || 0) + r.storey * (k.ceilHeight + 0.3)) * 100));
  }
}
