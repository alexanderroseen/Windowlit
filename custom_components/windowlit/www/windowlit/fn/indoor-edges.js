// The edges in a room that a strip of light can follow: round the ceiling, under the wall cupboards, the front of a worktop, its plinth, behind a low bench or a headboard, and the steps of a stair.
//   roomOf(d, form)                  the room a strip is in: the one with most of its corners
//   indoorPaths(d, saved, room)      [{ kind, l, shut }], l the corners in metres. The same form as edgePaths (string-edges.js) gives outdoors
//   wholes(paths, one)               what one button can lay a strip along here: [[kind, text], …]. one: the lamp is a single strip and can not be several loose parts
//   wholeWay(paths, kind, now, one)  the whole of the nearest one: { d, nr, of }. Is the strip there already, the next one. now: the shape it has
//   alongText(kind)                  the sentence that says how long it became
// Everything is worked out from the shape of the things and which way they are turned, never from what they are called. Nothing leaves its room, and nothing goes through a wall, a door or a window.
import { HANGS_HIGH } from "./kit.js";
import { roofSurfaces, hull, sidesOf, chains, lineOf, partPts, trianglesOf, areaOf, within, toSide, lengthwise, OPENING } from "./string-edges.js";
import { simplify } from "./string-shape.js";
import { axes, wallSurfaces } from "./wall-surfaces.js";
import { ceilOf, inRing, roomAt } from "./room-at.js";

const { abs, hypot, max, min } = Math, between = (v, [a, b]) => v >= a && v <= b;
// metres. ROUND: the way round an island, a single cupboard is no island. BENCH, CUPBOARD, LOW, BED: how high over the floor their tops, undersides and mattresses are
const BENCH = [0.8, 1.05], CUPBOARD = [1.15, 1.95], LOW = [0.25, 0.9], BED = [0.2, 0.85], RISE = [0.1, 0.25];
const LONG = 0.9, ROUND = 3, SHORT = 0.15, WALL = 0.2, BLIND = 0.7, END = 1, FINE = 0.05, CEILING = 0.03;   // the shortest row that counts and the shortest line; how far from the wall a thing against it may stand; the longest end of a row that is left out, and how far from a wall such an end is only a gap
const apart = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), lengthOf = (l) => l.slice(1).reduce((s, p, i) => s + apart(l[i], p), 0), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/* The walls of every floor. Those upstairs are lifted off with the roof, so they are in its group, and a gable is a wall up to the roof. */
const wallsOf = (d) => wallSurfaces({ object: d.object, groups: { wall: [...((d.groups && d.groups.wall) || []), ...((d.groups && d.groups.roof) || []).filter((n) => /^(vagg|tak_gavel)_/.test(n))] } });
/* Walls, and doors and windows as if they were walls: lines seen from above with the heights they have. */
const openingsOf = (d) => (d.object || []).filter((o) => OPENING.test(o.n)).map((o) => { const P = (o.d || []).flatMap(({ p }) => partPts(p)), r = lengthwise(P), y = P.map((q) => q[1]); return r && r.length > 0.3 && { a: r.a, b: r.b, y1: min(...y), y2: max(...y) }; }).filter(Boolean);
const side = (a, b, x, z) => (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
const crosses = (S, p, q) => S.some(({ a, b, y1, y2 }) => { const y = (p[1] + q[1]) / 2; return y > y1 - 0.01 && y < y2 + 0.01 && side(a, b, p[0], p[2]) * side(a, b, q[0], q[2]) < 0 && side([p[0], p[2]], [q[0], q[2]], ...a) * side([p[0], p[2]], [q[0], q[2]], ...b) < 0; });

/* A thing in its own frame: which flat levels it has, how large they are and where its back is. */
function thing(o, aimDir, floor) {
  const P = (o.d || []).flatMap(({ p }) => partPts(p)); if (P.length < 4) return null;
  const H = hull(P); if (H.length < 3) return null; const { ax, az } = axes(aimDir), y = P.map((q) => q[1]), levels = new Map();
  for (const t of trianglesOf(o)) {
    if (max(...t.map((q) => q[1])) - min(...t.map((q) => q[1])) > 0.003) continue; const a = abs(side([t[0][0], t[0][2]], [t[1][0], t[1][2]], t[2][0], t[2][2])) / 2; if (a < 0.002) continue;
    const k = Math.round(t[0][1] * 100), l = levels.get(k) || { y: t[0][1], area: 0, P: [] }; l.area += a; l.P.push(...t); levels.set(k, l);
  }
  const s = P.map((q) => q[0] * ax[0] + q[2] * ax[1]), t = P.map((q) => q[0] * az[0] + q[2] * az[1]), X = [min(...s), max(...s)], Z = [min(...t), max(...t)];
  const at = (u, v) => [u * ax[0] + v * az[0], u * ax[1] + v * az[1]];   // u to the right along it, v towards its front
  return { o, n: o.n, P, H, area: areaOf(H), low: min(...y) - floor, high: max(...y) - floor, levels: [...levels.values()].sort((a, b) => a.y - b.y), X, Z, at, front: t, right: s, wide: X[1] - X[0], deep: Z[1] - Z[0], ax, az };
}
/* What stands or hangs there all the way through, such as a fridge, and not a plant or a chair. */
const isSolid = (t) => { const foot = hull(t.P.filter((q) => q[1] < t.base + t.low + 0.05)); return t.area > 0.08 && foot.length > 2 && areaOf(foot) > 0.6 * t.area; };

/* The edges of things that stand in a row, round its corners. T: their outlines { H, h, … } at one height. Sides against a wall or behind a taller thing are no edges, and neither is the end of a row that stands against a wall. */
function rows(T, solid, S, out, least = LONG) {
  const lines = [];
  const level = [...T].sort((p, q) => p.h() - q.h()).reduce((all, k) => { const G = all.at(-1); if (G && k.h() - G.at(-1).h() <= 0.1) G.push(k); else all.push([k]); return all; }, []);
  for (const G of level) {
    const long = (s) => hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), free = (s) => { const reach = long(s) <= END ? BLIND : WALL; return [0.1, 0.3, 0.5, 0.7, 0.9].filter((t) => { const x = s.a[0] + (s.b[0] - s.a[0]) * t, z = s.a[1] + (s.b[1] - s.a[1]) * t, y = s.k.h(); return crosses(S, [x - s.n[0] * 0.1, y, z - s.n[1] * 0.1], [x + s.n[0] * reach, y, z + s.n[1] * reach]); }).length < 3; };
    const hides = (q, x, z, y) => G.includes(q) || (q.y1 < y - 0.05 && q.y2 > y + 0.05), found = G.flatMap((k) => sidesOf(k, [...T, ...solid.filter((q) => !T.some((t) => t.n === q.n))], hides).filter(free));
    const atWall = ([x, z], y) => S.some((w) => y > w.y1 && y < w.y2 && toSide(w.a, w.b, x, z) < WALL + 0.05);
    for (const { c, shut } of chains(found)) {
      const end = (s, p) => c.length > 1 && (long(s) < 0.3 || (long(s) <= END && atWall(p, s.k.h()))); if (!shut) { while (end(c[0], c[0].a)) c.shift(); while (end(c.at(-1), c.at(-1).b)) c.pop(); }
      let run = 0, most = 0; c.forEach((s, i) => { run = i && s.u[0] * c[i - 1].u[0] + s.u[1] * c[i - 1].u[1] > 0.99 ? run + long(s) : long(s); most = max(most, run); });   // the longest straight part: a basin is no worktop
      if ((shut ? c.reduce((s, q) => s + long(q), 0) >= ROUND : most >= least) && !c.every((s) => s.k.high)) lines.push(lineOf({ c, shut }, out, (s) => s.k.h()));
    }
  }
  return lines;
}

/* Seen from above: straight, although handles and doors stand out a little. Only a corner cupboard and the like has a shape of its own. */
function shapeOf(t, P) {
  const s = P.map((q) => q[0] * t.ax[0] + q[2] * t.ax[1]), f = P.map((q) => q[0] * t.az[0] + q[2] * t.az[1]), [a, b, c, e] = [min(...s), max(...s), min(...f), max(...f)], H = hull(P);
  return areaOf(H) > 0.9 * (b - a) * (e - c) ? hull([[a, c], [b, c], [b, e], [a, e]].map((q) => { const [x, z] = t.at(...q); return [x, 0, z]; })) : H;
}
function kitchen(things, solid, S, floor) {
  const outline = (t, P, y) => { const H = shapeOf(t, P); return H.length < 3 ? null : { n: t.n, P: [], H, h: () => y, c: H.reduce((s, q) => [s[0] + q[0] / H.length, s[1] + q[1] / H.length], [0, 0]), item: false, down: 0, y1: t.base + t.low, y2: t.base + t.high, high: t.high && t.hangs }; };
  const flat = (t, share) => t.levels.filter((l) => l.area > share * t.area), out = [], fronts = [], feet = [], under = [];
  for (const t of things) {
    const top = t.levels.filter((l) => l.area > 0.25 * t.area && areaOf(shapeOf(t, l.P)) > 0.8 * t.area).at(-1), low = flat(t, 0.5)[0];
    if (top && between(top.y - floor, BENCH) && min(t.deep, t.wide) >= 0.25 && max(t.deep, t.wide) >= 0.3 && t.deep >= 0.45) {
      fronts.push(outline(t, top.P, top.y - 0.02));
      const foot = t.low < 0.05 && t.P.filter((q) => q[1] < t.base + t.low + 0.03), H = foot && hull(foot);   // a table or a workbench on legs has no plinth
      if (H && H.length > 2 && areaOf(H) > 0.6 * t.area && isFull(t)) { const above = t.levels.find((l) => l.y - floor > 0.04 && l.y - floor < 0.2 && l.area > 0.5 * t.area); feet.push(outline(t, foot, above ? above.y - 0.02 : floor + 0.08)); }
    }
    if (low && between(low.y - floor, CUPBOARD) && t.low > low.y - floor - 0.03 && between(t.deep, [0.17, 0.8]) && t.wide >= 0.3 && backGap(t, S, [low.y, low.y + 0.1]) != null) under.push(outline(t, low.P, low.y - 0.01));
  }
  const add = (kind, T, by) => out.push(...rows(T.filter(Boolean), solid, S, by, kind === "under" ? 0.3 : LONG).map((l) => ({ kind, l })));
  add("under", under, -0.04); add("front", fronts, 0.01); add("plinth", feet, 0.01); return out;
}
/* Is the lowest part closed? Legs have air between them. */
const isFull = (t) => { const b = t.base + t.low, l = t.levels.filter((q) => q.y < b + 0.2).reduce((m, q) => max(m, q.area), 0); return l > 0.5 * t.area; };
/* How far behind it the wall is, or null. Under a window the wall is there too. */
const backGap = (t, S, ys) => [0.02, 0.04, 0.06, 0.1, 0.15, 0.2, 0.25, 0.3].find((w) => ys.some((y) => [0.06, 0.25, 0.5, 0.75, 0.94].some((k) => { const u = t.X[0] + t.wide * k, p = t.at(u, t.Z[0] + 0.1), q = t.at(u, t.Z[0] - w); return crosses(S, [p[0], y, p[1]], [q[0], y, q[1]]); }))) ?? null;

/* Behind a low bench by a wall, and behind the headboard of a bed. With room for it the strip hangs behind, and else it lies on the edge at the back. */
function behind(things, S, floor) {
  const out = [];
  for (const t of things) {
    if (t.low > 0.05) continue; const back = t.P.filter((q, i) => t.front[i] < t.Z[0] + 0.15), top = max(...back.map((q) => q[1])), rest = t.P.filter((q, i) => t.front[i] > t.Z[0] + 0.4), body = rest.length ? max(...rest.map((q) => q[1])) : floor;
    const flat = t.levels.filter((l) => l.area > 0.7 * t.area).at(-1), bench = flat && between(flat.y - floor, LOW) && flat.y > t.base + t.high - 0.1 && t.wide >= 1 && between(t.deep, [0.25, 0.5]);
    const X = t.right.filter((_, i) => t.front[i] < t.Z[0] + 0.15 && t.P[i][1] > top - 0.1), head = t.wide >= 0.7 && max(...X) - min(...X) > 0.6 * t.wide && (t.deep >= 1.7 ? between(body - floor, BED) && top - body >= 0.15 : t.deep <= 0.2 && between(top - floor, [0.8, 1.5]));
    if (!bench && !head) continue; const y = bench ? flat.y : top, gap = backGap(t, S, [y - 0.05, floor + 0.3]); if ((bench || t.deep <= 0.2) && gap == null) continue;
    const hangs = gap == null || gap > 0.03, v = hangs ? t.Z[0] - 0.012 : t.Z[0] + 0.015, at = (u, h) => { const [x, z] = t.at(u, v); return [x, h, z]; }, [a, b] = [t.X[0] + 0.03, t.X[1] - 0.03], h = hangs ? y - 0.04 : y + 0.01;
    out.push({ kind: "behind", l: head && hangs ? [at(a, floor + 0.35), at(a, h), at(b, h), at(b, floor + 0.35)] : [at(a, h), at(b, h)] });
  }
  return out;
}

/* The boxes a thing is made of: corners that share a triangle belong together. */
function boxesOf(o) {
  return (o.d || []).flatMap(({ p = [], i = [] }) => {
    const of = Array.from({ length: p.length / 3 }, (_, k) => k), top = (k) => { while (of[k] !== k) k = of[k] = of[of[k]]; return k; }; for (let k = 0; k < i.length; k += 3) { of[top(i[k + 1])] = top(i[k]); of[top(i[k + 2])] = top(i[k]); }
    const by = new Map(), P = partPts(p); P.forEach((q, k) => { const t = top(k); if (!by.has(t)) by.set(t, []); by.get(t).push(q); }); return [...by.values()];
  });
}
/* The steps of a stair: treads that rise one after another. Each has a line under its nose, and one line goes along the side of them all. */
function steps(things, S, floor) {
  const out = [];
  for (const t of things) {
    if (t.high < 0.5 || t.high - t.low < 0.4 || max(t.wide, t.deep) < 0.6) continue; const T = [], B = [];
    for (const P of boxesOf(t.o)) { const y = max(...P.map((q) => q[1])), r = P.length < 60 && y > floor + 0.05 && lengthwise(P); if (r && r.length >= 0.45 && r.width >= 0.12 && r.width <= 1.6) { const H = hull(P); B.push({ y, H, c: H.reduce((s, q) => [s[0] + q[0] / H.length, s[1] + q[1] / H.length], [0, 0]) }); } }
    for (const l of B.sort((a, b) => a.y - b.y)) { const p = T.at(-1); if (p && l.y - p.y < RISE[0]) continue; if (p && l.y - p.y > RISE[1]) break; T.push(l); }
    if (T.length < 3 || T[0].y - floor > RISE[1] || T.some((s, i) => i && abs(s.y - T[i - 1].y - (T.at(-1).y - T[0].y) / (T.length - 1)) > 0.04) || T.some((s, i) => i && hypot(s.c[0] - T[i - 1].c[0], s.c[1] - T[i - 1].c[1]) < 0.1)) continue;
    const noses = T.map((s, i) => {
      const o = i ? T[i - 1] : { c: [2 * s.c[0] - T[1].c[0], 2 * s.c[1] - T[1].c[1]] }, w = [o.c[0] - s.c[0], o.c[1] - s.c[1]]; let best = null;   // the side that is turned to the step before
      s.H.forEach((a, j) => { const b = s.H[(j + 1) % s.H.length], l = hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.3) return; const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [u[1], -u[0]], v = (n[0] * w[0] + n[1] * w[1]) / hypot(...w); if (!best || v > best.v) best = { v, a, b, u, n }; });
      return best && { ...best, y: s.y };
    });
    if (noses.some((s) => !s)) continue;
    const at = (p, s, w, o, y) => [p[0] + s.u[0] * w + s.n[0] * o, y, p[1] + s.u[1] * w + s.n[1] * o];
    for (const s of noses) out.push({ kind: "step", l: [at(s.a, s, 0.03, 0.01, s.y - 0.04), at(s.b, s, -0.03, 0.01, s.y - 0.04)] });
    const lines = [(s) => at(s.a, s, 0.04, 0.005, s.y + 0.02), (s) => at(s.b, s, -0.04, 0.005, s.y + 0.02)].map((f) => noses.map(f)), byWall = (l) => l.filter(([x, y, z]) => S.some((w) => y > w.y1 && y < w.y2 && toSide(w.a, w.b, x, z) < 0.25)).length;
    out.push({ kind: "stairs", l: simplify(byWall(lines[1]) > byWall(lines[0]) ? lines[1] : lines[0], 0.03) });   // the side by the wall
  }
  return out;
}

/* Round the ceiling, on the walls: under a sloping roof the line goes down with it. Where there is no wall up to the ceiling there is no edge. */
function ceiling(d, room, W, O) {
  const R = room.poly && room.poly.length > 2 ? room.whole || room.poly : [[room.box[0], room.box[1]], [room.box[2], room.box[1]], [room.box[2], room.box[3]], [room.box[0], room.box[3]]], floor = room.y || 0, flat = floor + ceilOf(d, room), way = areaOf(R) > 0 ? 1 : -1, [x0, z0, x1, z1] = room.box;
  // the roof over the room, and not the eaves of the building beside it
  const over = roofSurfaces(d).filter((k) => !k.item), above = over.filter((k) => [0.25, 0.5, 0.75].some((s) => [0.25, 0.5, 0.75].some((t) => { const x = x0 + (x1 - x0) * s, z = z0 + (z1 - z0) * t; return within(k.H, x, z) && inRing(R, x, z); })));
  // the steep side below a break is narrow and only over the edge of the room: it comes with the rest of its roof
  const whole = (k) => /^tak_(?:sadel|valm)_(?:.+_)?(?=\d+$)/.exec(k.n)?.[0], own = new Set(above.map(whole).filter(Boolean)), roofs = over.filter((k) => above.includes(k) || own.has(whole(k)));
  const height = (x, z) => min(flat, ...roofs.map((k) => k.h(x, z)).filter((h) => h != null && h > floor + 1)) - CEILING, found = [];
  R.forEach((a, i) => {
    const runs = [];
    const b = R[(i + 1) % R.length], l = hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) return; const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-u[1] * way, u[0] * way];
    const F = W.filter((w) => w.n[0] * n[0] + w.n[1] * n[1] > 0.99 && w.y2 > floor + 1.9 && w.y1 < flat).map((w) => { const s = (p) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1], o = (p) => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1], sa = s(w.a), sb = s(w.b); return { at: (t) => o(w.a) + ((o(w.b) - o(w.a)) * (t - sa)) / (sb - sa), s1: min(sa, sb), s2: max(sa, sb), y1: w.y1, y2: w.y2 }; }).filter((w) => between(w.at(l / 2), [-0.35, 0.35]) && w.s2 > 0 && w.s1 < l);
    let run = null; const N = Math.ceil(l / FINE);
    for (let k = 0; k <= N; k++) {
      const s = (l * k) / N, near = F.filter((w) => s >= w.s1 - 0.03 && s <= w.s2 + 0.03).map((w) => ({ ...w, off: w.at(s) })), wallTop = max(...near.map((w) => w.y2)), p = (o) => [a[0] + u[0] * s + n[0] * o, a[1] + u[1] * s + n[1] * o];
      const w = near.filter((q) => { const y = min(height(...p(q.off + CEILING)), wallTop - 0.03); return y > q.y1 && y < q.y2; }).sort((q, r) => r.off - q.off)[0], q = w && p(w.off), y = w && height(...p(w.off + CEILING));
      if (!w || O.some((o) => y > o.y1 && y < o.y2 && toSide(o.a, o.b, ...q) < 0.3 && between((q[0] - o.a[0]) * (o.b[0] - o.a[0]) + (q[1] - o.a[1]) * (o.b[1] - o.a[1]), [0, hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]) ** 2]))) { run = null; continue; }
      if (run && abs(run.off - w.off) < 0.02) { run.b = q; run.off = w.off; } else runs.push(run = { a: q, b: q, u, n, off: w.off });
    }
    const far = (r) => hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]); found.push(...runs.filter((r) => far(r) > (runs.length > 1 ? 0.2 : 0.04)).map((r) => { const f = far(r), v = [(r.b[0] - r.a[0]) / f, (r.b[1] - r.a[1]) / f]; return { ...r, u: v, n: [-v[1] * way, v[0] * way] }; }));   // a short piece in a corner is the end of the wall next door
  });
  return chains(found).map((c) => lineOf(c, CEILING, () => flat)).filter((l) => l.length > 1 && lengthOf(l) >= 0.5).map((l) => {
    const Q = l.slice(1).flatMap((q, i) => { const m = Math.max(1, Math.ceil(apart(l[i], q) / FINE)); return Array.from({ length: m }, (_, k) => mix(l[i], q, k / m)); }).concat([l.at(-1)]).map(([x, , z]) => [x, height(x, z), z]);
    const corners = l.slice(1, -1).map(([x, , z]) => [x, height(x, z), z]), parts = [[]]; for (const q of Q) { parts.at(-1).push(q); if (corners.some((c) => apart(c, q) < 1e-6)) parts.push([q]); }
    return { kind: "ceiling", l: parts.filter((p) => p.length > 1).flatMap((p, i) => simplify(p, 0.02).slice(i ? 1 : 0)) };
  });
}

/* Only what lies in the room and goes through nothing: a line that leaves it is cut there. */
function inRoom(d, room, S, O, path) {
  const l = path.l, own = (p) => roomAt(d.room, p[0], p[2], { y: (room.y || 0) + 0.1 }) === room, parts = [[]]; let whole = true;
  for (let i = 1; i < l.length; i++) {
    const n = max(1, Math.ceil(apart(l[i - 1], l[i]) / 0.02));
    for (let k = 0; k < n; k++) { const p = mix(l[i - 1], l[i], k / n), q = mix(l[i - 1], l[i], (k + 1) / n), last = parts.at(-1); if (!own(p) || !own(q) || crosses(S, p, q)) { whole = false; if (last.length) parts.push([]); continue; } if (!last.length) last.push(p); if (k === n - 1) last.push(q); else last.end = q; if (k === n - 1) last.end = null; }
    const last = parts.at(-1); if (last.end) { last.push(last.end); last.end = null; }
  }
  let out = whole ? [l] : parts.map((p) => (p.end ? [...p, p.end] : [...p])).filter((p) => p.length > 1);
  if (!whole && path.kind === "ceiling") {   // a wall that is a few centimetres thicker from here on is gone past, and no wall is that thin
    const step = (p, q) => apart(p, q) <= 0.08 && own(p) && own(q) && !crosses(O, p, q); out = out.reduce((all, p) => { const e = all.at(-1); if (e && step(e.at(-1), p[0])) e.push(...p); else all.push(p); return all; }, []);
    if (out.length > 1 && step(out.at(-1).at(-1), out[0][0])) out[0] = [...out.pop(), ...out[0]]; else if (out.length === 1 && lengthOf(out[0]) > 1 && step(out[0].at(-1), out[0][0])) out[0].push([...out[0][0]]);
    out = out.map((p) => simplify(p, 0.02));
  }
  return out.filter((p) => lengthOf(p) >= (path.kind === "ceiling" ? 0.5 : SHORT)).map((p) => ({ kind: path.kind, l: p }));
}

/* A quick look before the thing is measured: is the middle of it over the room? */
const hasMiddle = (o, [x0, z0, x1, z1]) => { let a = Infinity, b = -Infinity, c = Infinity, e = -Infinity; for (const { p = [] } of o.d || []) for (let i = 0; i + 2 < p.length; i += 3) { a = min(a, p[i]); b = max(b, p[i]); c = min(c, p[i + 2]); e = max(e, p[i + 2]); } return between((a + b) / 200, [x0 - 0.3, x1 + 0.3]) && between((c + e) / 200, [z0 - 0.3, z1 + 0.3]); };
export function roomOf(d, form) {
  const n = new Map(); let best = null;
  for (const l of form.d) for (const [i, q] of l.entries()) for (const [x, y, z] of i ? [q, mix(l[i - 1], q, 0.5)] : [q]) { const r = roomAt(d.room, x, z, { y }); if (r) { n.set(r, (n.get(r) || 0) + 1); if (!best || n.get(r) > n.get(best)) best = r; } }
  return best;
}
const known = new WeakMap();
/** saved: what is furnished (card._fmStorage). Of it and of the things in the drawing only which way they are turned is read. */
export function indoorPaths(d, saved, room) {
  if (!d || !room || !room.box || room.outdoor) return [];
  const all = known.get(d) || known.set(d, new Map([["", { W: wallsOf(d), O: openingsOf(d) }]])).get(d), old = all.get(room.id), items = { ...d.planItems, ...saved }; if (old && old.saved === saved) return old.paths;
  const floor = room.y || 0, near = (w) => w.y2 > floor && w.y1 < floor + ceilOf(d, room) + 2, [x0, z0, x1, z1] = room.box, beside = ({ a, b }) => max(a[0], b[0]) > x0 - 1 && min(a[0], b[0]) < x1 + 1 && max(a[1], b[1]) > z0 - 1 && min(a[1], b[1]) < z1 + 1, W = all.get("").W.filter((w) => near(w) && beside(w)), O = all.get("").O.filter((w) => near(w) && beside(w)), S = [...W, ...O], things = [];
  const turned = (f) => (f.aimDir || 0) + (f.copyOf ? ((items[f.copyOf] || items["fm_" + f.copyOf.replace(/^item_(matta_)?/, "")] || {}).aimDir || 0) : 0);
  for (const o of d.object || []) {
    const f = items[o.n]; if (!f || f.hidden || !hasMiddle(o, room.box)) continue; const t = thing(o, turned(f), floor); if (!t) continue; t.base = floor; t.hangs = HANGS_HIGH.has(f.type);
    const [x, z] = t.at((t.X[0] + t.X[1]) / 2, (t.Z[0] + t.Z[1]) / 2); if (roomAt(d.room, x, z, { y: floor + max(0, t.low) + 0.1 }) !== room || t.low < -0.2) continue; things.push(t);
  }
  const solid = things.filter(isSolid).map((t) => ({ n: t.n, P: [], H: t.H, h: () => t.base + t.high, c: t.H[0], item: false, down: 0, y1: t.base + t.low, y2: t.base + t.high }));
  const paths = [...ceiling(d, room, W, O), ...kitchen(things, solid, S, floor), ...behind(things, S, floor), ...steps(things, S, floor)].flatMap((p) => inRoom(d, room, S, O, p)).map((p) => ({ ...p, shut: p.l.length > 3 && apart(p.l[0], p.l.at(-1)) < 0.02 }));
  all.set(room.id, { saved, paths }); return paths;
}

const WHOLE = { ceiling: "Round the whole ceiling", under: "Under the cupboards", front: "Along the whole worktop", plinth: "Along the whole plinth", behind: "Behind the furniture", step: "On every step", stairs: "Along the stairs" };
export const wholes = (paths, one) => Object.entries(WHOLE).filter(([k]) => k !== (one ? "step" : "stairs") && paths.some((p) => p.kind === k));
export function wholeWay(paths, kind, now, one) {
  const L = paths.filter((p) => p.kind === kind).map((p) => p.l), P = now.d.flat(), c = [0, 1, 2].map((i) => P.reduce((s, p) => s + p[i], 0) / P.length); if (!L.length) return null;
  const same = (a, b) => a.length === b.length && a.every((l, i) => l.length === b[i].length && l.every((p, j) => apart(p, b[i][j]) < 0.03));
  if ((kind === "ceiling" || kind === "step") && !one) return { d: L, nr: 1, of: 1 };
  const at = L.findIndex((l) => same([l], now.d)), far = (l) => min(...l.slice(1).map((q, i) => { const p = l[i], n = 8; return min(...Array.from({ length: n + 1 }, (_, k) => apart(mix(p, q, k / n), c))); }));
  const nr = at >= 0 ? (at + 1) % L.length : L.reduce((m, l, i) => ((kind === "ceiling" ? lengthOf(l) > lengthOf(L[m]) : far(l) < far(L[m])) ? i : m), 0);
  return { d: [L[nr].map((p) => [...p])], nr: nr + 1, of: L.length };
}
const ALONG = { ceiling: "Round the ceiling: {a}.", under: "Under the cupboards: {a}.", front: "Along the worktop: {a}.", plinth: "Along the plinth: {a}.", behind: "Behind the furniture: {a}.", step: "On the steps: {a}.", stairs: "Along the stairs: {a}." };
export const alongText = (kind) => ALONG[kind];
