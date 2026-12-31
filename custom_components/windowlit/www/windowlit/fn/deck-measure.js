/* A deck is measured from the house: out from the face of the wall, where somebody puts the tape, and not from the middle of the wall where the drawing has its line.
   Only counts, in metres, and what it is given is never changed. walls: those of the ground floor, rooms: the outlines [[x, z], …] of the rooms inside. */
const NEAR = 0.02, FLAT = 0.02, LEAST = 0.1, MOST = 100, r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1], minus = (a, b) => [a[0] - b[0], a[1] - b[1]], plus = (a, u, d) => [a[0] + u[0] * d, a[1] + u[1] * d], far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const way = (a, b) => { const L = far(a, b) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
const within = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = [P[i], P[j]]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
/** A wall as a line: its length L, direction u, normal n, and where a point is along it and beside it. A round wall has no face to measure from. */
const lines = (walls) => walls.filter((w) => !w.arc && far(w.a, w.b) > 0.05).map((w) => { const u = way(w.a, w.b), n = [-u[1], u[0]]; return { w, L: far(w.a, w.b), u, n, half: w.t / 2, along: (p) => dot(minus(p, w.a), u), off: (p) => dot(minus(p, w.a), n) }; });
const on = (l, p) => Math.abs(l.off(p)) <= l.half + NEAR && l.along(p) >= -l.half - NEAR && l.along(p) <= l.L + l.half + NEAR;

/** Does the side a–b lie along the wall? It can go on past the end of it, where the deck is wider than the house. */
const against = (l, a, b) => Math.abs(l.off(a)) <= l.half + NEAR && Math.abs(l.off(b)) <= l.half + NEAR && Math.abs(dot(l.n, way(a, b))) < 0.05 && Math.min(l.L, Math.max(l.along(a), l.along(b))) - Math.max(0, Math.min(l.along(a), l.along(b))) > 0.1;

/** The face of the house that a point is measured from in the direction d (across or along the drawing): { at: where the face is along d, side: 1 or -1 out from it }, or null.
    First a wall that the deck is on, then the nearest one straight behind the point, and last the end of the house when the point is beyond all of it. */
function face(p, d, L, rooms, corners) {
  let best = null; const v = dot(p, d);
  for (const l of L) {
    if (Math.abs(dot(l.u, d)) > FLAT) continue; const c = dot(l.w.a, d), side = Math.sign(v - c), depth = Math.abs(v - c) - l.half; if (!side || depth < -1e-6) continue;
    const s = l.along(p), foot = plus(l.w.a, l.u, Math.min(l.L - 0.05, Math.max(0.05, s))), out = plus(foot, d, side * (l.half + 0.05)); if (rooms.some((P) => within(out, P))) continue;   // that side of the wall is indoors
    const rank = corners.some((q) => on(l, q)) ? 0 : s >= -0.05 && s <= l.L + 0.05 ? 1 : L.every((x) => [x.w.a, x.w.b].every((q) => (dot(q, d) - c) * side < NEAR)) ? 2 : 3;
    if (rank < 3 && (!best || rank < best.rank || (rank === best.rank && depth < best.depth))) best = { at: c + side * l.half, side, rank, depth };
  }
  return best;
}
/** Where a free corner of a deck goes: whole steps (0.1 m or 6 inches) out from the face of the house, and along it whole steps from the corner before. corners: those the deck has so far.
    fixed: [x, z], true for one that is settled already, since it lines up with something. null when there is no straight house to measure from, and then the grid is used. */
export function deckPoint(p, { walls, rooms = [], corners = [], step = 0.1, fixed = [false, false] }) {
  const L = lines(walls); if (!L.length) return null;
  const near = L.find((l) => corners.some((q) => on(l, q))) || L.reduce((a, b) => (Math.abs(b.off(p)) < Math.abs(a.off(p)) ? b : a)), straight = Math.abs(near.u[0]) < 1e-3 || Math.abs(near.u[1]) < 1e-3;
  const axes = straight ? [[1, 0], [0, 1]] : [near.u, near.n], last = corners[corners.length - 1]; if (!straight && fixed.some(Boolean)) return p.map(r3);
  const c = axes.map((d, k) => {
    const v = dot(p, d); if (straight && fixed[k]) return v;
    const f = face(p, d, L, rooms, corners), from = f ? f.at : last ? dot(last, d) : straight ? 0 : dot(near.w.a, d); return from + Math.round((v - from) / step) * step;
  });
  return [0, 1].map((k) => r3(axes[0][k] * c[0] + axes[1][k] * c[1]));
}
/** The corner of a deck that is drawn against the house: in the middle of the wall, so that no gap is left. lined(v, k): a coordinate along the wall, x or z. null: no wall within near metres. */
export function deckStart(p, walls, near, lined) {
  let best = null; for (const l of lines(walls)) { const s = l.along(p), d = Math.abs(l.off(p)); if (s >= 0 && s <= l.L && d < near && (!best || d < best.d)) best = { l, s, d }; } if (!best) return null;
  const { l, s } = best, k = Math.abs(l.u[0]) < 1e-3 ? 1 : Math.abs(l.u[1]) < 1e-3 ? 0 : -1; if (k < 0) return plus(l.w.a, l.u, s).map(r3);
  const q = [l.w.a[0], l.w.a[1]]; q[k] = lined(p[k], k); return q.map(r3);
}

/** How much of the side a–b is inside the wall at its end a: a side that goes out from the house begins at the face of it. */
function hidden(a, b, L) {
  const u = way(a, b); let most = 0;
  if (L.some((l) => against(l, a, b))) return 0;   // it lies along the house
  for (const l of L) { if (!on(l, a) || on(l, b)) continue; const s = dot(l.n, u); if (Math.abs(s) < 0.3) continue; most = Math.max(most, (l.half - Math.sign(s) * l.off(a)) / Math.abs(s)); }
  return Math.min(most, far(a, b));
}
/** The sides of a deck as a tape gives them: [{ length, house: it lies against the house, moves: the side that moves when another length is written, or -1 }]. */
export function deckSides(p, walls) {
  const L = lines(walls), n = p.length, at = (i) => p[(i + n) % n], house = p.map((a, i) => L.some((l) => against(l, a, at(i + 1))));
  return p.map((a, i) => { const b = at(i + 1), next = (i + 1) % n, before = (i + n - 1) % n; return { length: r3(far(a, b) - hidden(a, b, L) - hidden(b, a, L)), house: house[i], moves: !house[next] ? next : !house[before] ? before : -1 }; });
}
const meet = (a, u, b, v) => { const D = u[0] * v[1] - u[1] * v[0]; if (Math.abs(D) < 1e-6) return null; const w = minus(b, a); return plus(a, u, (w[0] * v[1] - w[1] * v[0]) / D); };
export function crosses(p) {
  const n = p.length, side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++) for (let k = i + 2; k < n; k++) { if (!i && k === n - 1) continue; const [a, b, c, d] = [p[i], p[i + 1], p[k], p[(k + 1) % n]]; if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true; }
  return false;
}
/** Writes the length of side i of a deck { p, stairs }, as a tape gives it. The side beside it moves and stays parallel to where it was: the next one, or the one before when the next lies against the house.
    { ok: true, p, stairs, moved: the side that moved, by: metres, + when the side got longer }, or { ok: false, why } and then nothing is done:
      none: there is no such side     size: not between 0.1 and 100 m     house: the house is at both ends     small: another side would be shorter than 0.1 m or turn round     crosses: the deck would lie across itself */
export function setDeckSide(deck, i, length, walls) {
  const p = deck.p, n = p.length, no = (why) => ({ ok: false, why }); if (!Number.isInteger(i) || !p[i]) return no("none"); if (!(length >= LEAST && length <= MOST)) return no("size");
  const S = deckSides(p, walls), j = S[i].moves; if (j < 0) return no("house"); const by = length - S[i].length; if (Math.abs(by) < 0.0005) return { ok: true, p, stairs: deck.stairs, moved: j, by: 0 };
  const forward = j === (i + 1) % n, u = forward ? way(p[i], p[(i + 1) % n]) : way(p[(i + 1) % n], p[i]), dir = forward ? 1 : -1, Q = p.map((q) => q.slice()), idx = (k) => ((k % n) + n) % n;
  // The corners of the moving side, from the one on side i and on. A corner in the middle of a straight side goes along.
  const first = forward ? idx(i + 1) : i, line = way(p[first], p[idx(first + dir)]); let k = idx(first + dir);
  if (Math.abs(line[0] * u[1] - line[1] * u[0]) < 0.02) return no("small");   // the two sides are one straight line: no corner to pull
  Q[first] = plus(p[first], u, by); let steps = 1;
  while (steps < n - 2) { const w = way(p[k], p[idx(k + dir)]); if (Math.abs(line[0] * w[1] - line[1] * w[0]) > 0.001) break; Q[k] = plus(p[k], u, by); k = idx(k + dir); steps++; }
  const end = meet(Q[first], line, p[k], way(p[k], p[idx(k + dir)])); if (!end) return no("small"); Q[k] = end;
  const out = Q.map((q) => q.map(r3)); for (let m = 0; m < n; m++) { const [a, b] = [idx(m), idx(m + 1)]; if (far(out[a], out[b]) < LEAST - 1e-6 || dot(way(out[a], out[b]), way(p[a], p[b])) < 0) return no("small"); }
  if (crosses(out) && !crosses(p)) return no("crosses");
  let stairs = deck.stairs; if (stairs) {   // the stairs stay where they were on the ground, as far as the edge still reaches
    const e = stairs.edge, v = way(p[e], p[idx(e + 1)]), L = far(out[e], out[idx(e + 1)]), width = Math.min(stairs.width, L); stairs = { ...stairs, width: r3(width), pos: r3(Math.min(L - width, Math.max(0, stairs.pos - dot(minus(out[e], p[e]), v)))) };
  }
  return { ok: true, p: out, stairs, moved: j, by: r3(by) };
}
