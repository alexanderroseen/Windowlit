/* A narrow deck that lies along the side of a higher one is a step of it, and goes along when that deck is changed in the drawing: out with its side, and as long as the side when it reaches from corner to corner.
   Only counts, in metres, and what it is given is never changed. */
import { normalOf, outwards, sideAt } from "./plot-shape.js";

const { abs, hypot, max, min, round } = Math, DEPTH = 0.8, GAP = 0.15, CORNER = 0.45, LEAST = 0.3, r3 = (v) => round(v * 1000) / 1000 + 0;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1], minus = (a, b) => [a[0] - b[0], a[1] - b[1]];
/** How high a deck is over the ground. */
export const deckHeight = (d) => max(0.05, min(3, Number.isFinite(d.h) ? d.h : 0.3));
const shaped = (d) => d && Array.isArray(d.p) && d.p.length > 2, twin = (a, b) => hypot(a[0] - b[0], a[1] - b[1]) < 0.0005;

/** Side k of a shape as a ruler: how far along it a point is, and how far outside. */
function ruler(p, k) {
  const [a, b] = sideAt(p, k), L = hypot(b[0] - a[0], b[1] - a[1]) || 1, u = minus(b, a).map((v) => v / L), o = outwards(p), N = normalOf(p, k).map((v) => v * o);
  return { L, of: (q) => { const d = minus(q, a); return [dot(d, u), dot(d, N)]; }, at: (s, t) => [r3(a[0] + u[0] * s + N[0] * t), r3(a[1] + u[1] * s + N[1] * t)] };
}
/** The side of the deck p that the step q lies along: { k, over: metres beside each other, from, to, Q: its corners there }, or null. */
function beside(p, q) {
  let best = null;
  for (let k = 0; k < p.length; k++) {
    const R = ruler(p, k), Q = q.map(R.of), S = Q.map((v) => v[0]), T = Q.map((v) => v[1]), from = min(...S), to = max(...S), low = min(...T), high = max(...T), over = min(to, R.L) - max(from, 0);
    if (high - low > DEPTH || low > GAP || low < -DEPTH || high < 0.02 || over < min(LEAST, (to - from) / 2)) continue;
    if (!best || over > best.over + 0.001) best = { k, over, from, to, Q, L: R.L };
  }
  return best;
}
/** The steps of a deck: [{ step, side }]. A step between two higher decks belongs to the lowest of them, as in a flight of steps. */
function stepsOf(decks, deck) {
  const out = []; if (!shaped(deck)) return out;
  for (const step of decks) {
    if (step === deck || !shaped(step) || deckHeight(step) < 0.08 || deckHeight(step) >= deckHeight(deck)) continue; const side = beside(deck.p, step.p); if (!side) continue;
    if (!decks.some((o) => o !== deck && o !== step && shaped(o) && deckHeight(o) > deckHeight(step) && deckHeight(o) < deckHeight(deck) && beside(o.p, step.p))) out.push({ step, side });
  }
  return out;
}
/** Does another step meet the end of this one? */
function meets(step, others, ends) {
  return others.some((o) => o !== step && ends.some((e) => o.p.some((a, i) => { const b = o.p[(i + 1) % o.p.length], v = minus(b, a), t = max(0, min(1, dot(minus(e, a), v) / (dot(v, v) || 1))); return hypot(e[0] - a[0] - v[0] * t, e[1] - a[1] - v[1] * t) < 0.05; })));
}
/** Where the steps of a deck are after the change r of it (plot-shape.js), as { id: p }, with the steps below them. decks: as they were before the change. whole: all of the deck was moved. */
export function stepsAfter(decks, deck, r, whole = false, out = {}) {
  if (!r.ok || r.split != null) return out; const mine = stepsOf(decks, deck).filter(({ step }) => !(step.id in out)), all = mine.map((m) => m.step);
  for (const { step, side } of mine) {
    const { Q, L, from, to } = side; let p;
    if (whole) { const d = minus(r.p[0], deck.p[0]); p = step.p.map((q) => [r3(q[0] + d[0]), r3(q[1] + d[1])]); }
    else {
      const k = r.edge[side.k], N = ruler(r.p, k), old = ruler(deck.p, side.k), mid = (from + to) / 2, near = min(CORNER, L / 4), gone = r.place.some((v) => v < 0);
      const place = (s) => N.of(old.at(s, 0))[0], at = [abs(from) <= near, abs(to - L) <= near], end = (right) => step.p.filter((_, i) => (Q[i][0] > mid) === right);
      const held = [0, 1].map((i) => !gone && at[i] && (at[1 - i] || meets(step, all, end(!!i))));   // it goes from corner to corner, or round the corner with the next step
      let a = held[0] ? from : place(mid) - (mid - from), b = held[1] ? N.L + to - L : place(mid) + (to - mid);
      if (held[0] && !held[1]) b = max(a + LEAST, min(b, max(N.L, N.L + to - L))); else if (held[1] && !held[0]) a = min(b - LEAST, max(a, min(0, from)));
      else if (!held[0]) { const first = min(0, from), last = N.L + max(0, to - L), long = b - a; if (long >= last - first) [a, b] = [first, last]; else if (a < first) [a, b] = [first, first + long]; else if (b > last) [a, b] = [last - long, last]; }
      else if (b - a < LEAST) b = a + LEAST;
      const long = to - from || 1; p = step.p.map((_, i) => N.at(a + (Q[i][0] - from) * (b - a) / long, Q[i][1]));
    }
    if (p.every((q, i) => twin(q, step.p[i]))) continue; const same = p.map((_, i) => i); out[step.id] = p; stepsAfter(decks, step, { ok: true, p, place: same, edge: same }, whole, out);
  }
  return out;
}
/** Gives the steps of a deck their new places in the list. Before the deck itself has got its new corners. */
export function moveSteps(decks, deck, r, whole) { const to = stepsAfter(decks, deck, r, whole); for (const d of decks) if (to[d.id]) d.p = to[d.id]; }
/** The steps that go along with a deck, and those below them. */
export function stepIds(decks, deck, out = new Set()) { for (const { step } of stepsOf(decks, deck)) if (!out.has(step.id)) { out.add(step.id); stepIds(decks, step, out); } return out; }
