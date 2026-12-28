// The start view on a narrow screen when the plot is a piece cut out of the ground (plot-cut.js): far enough away for its corners, so that the piece does not look torn off at the edges of the picture.
import { startView } from "./house-frame.js";
import { cutLine } from "./plot-cut.js";

const RINGS = new WeakMap(), ringOf = (d) => { if (!RINGS.has(d)) RINGS.set(d, cutLine(d)); return RINGS.get(d); };   // asked at every turn of the view
const NARROW = 600, UPRIGHT = 1.1, HALF = Math.tan(20 * Math.PI / 180), WIDE = 0.92;   // pixels; width through height; the camera of an upright picture (40 degrees) and the width that phone-view.js keeps in it
const AIR = 1.04, MOST = 1.6, DEEP = 2.1;   // room outside the corners; never further away than this, or the house gets too small to press; metres of soil below the plot

/** How many times further away the camera has to stand for every corner to be in the picture, 1 to MOST. */
export function stepBack({ pos, goal }, ring, level = 0) {
  const d = goal.map((g, i) => g - pos[i]), far = Math.hypot(...d), f = d.map((v) => v / far), flat = Math.hypot(f[0], f[2]) || 1, r = [-f[2] / flat, 0, f[0] / flat], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; let need = far;
  for (const [x, z] of ring) for (const y of [level, level - DEEP]) {
    const p = [x - goal[0], y - goal[1], z - goal[2]], near = dot(p, f);   // seen from the goal: a corner is in the picture when its distance to the middle line is less than the half angle at its depth
    need = Math.max(need, (Math.abs(dot(p, r)) * AIR) / (HALF * WIDE) - near, (Math.abs(dot(p, u)) * AIR) / HALF - near);
  }
  return Math.min(MOST, need / far);
}
/** The view the card starts with and goes back to. A home that states a view of its own keeps it, and with the neighbourhood on nothing is cut off. */
export function startFor(k, outside) {
  const d = k._data, v = startView(d, outside), box = k._frame_el, w = box?.clientWidth || 0, h = box?.clientHeight || 0;
  if (!outside || !w || !h || w >= NARROW || w / h >= UPRIGHT || d?.own?.startView || k._fn?.active?.("surroundings") || k._scen?.children.some((o) => o.name === "surroundings")) return v;   // streets, also those of a bus, go on past the plot
  const ring = ringOf(d); if (!ring) return v;
  const s = stepBack(v, ring, d.mark?.level || 0);
  return { goal: v.goal, pos: v.pos.map((p, i) => v.goal[i] + (p - v.goal[i]) * s) };
}
/** The card gets its height, and the streets come, after the view was set. Whoever has not moved the view gets the right one then; anybody else keeps what they look at. */
export function refit(k) {
  const at = k._startAt, c = k._cam; if (!at || !c || !k._data || k._cctv || k._plan2d || k._view2d || k._gaOn || k._rest?.idling || Math.hypot(...at.map((v, i) => v - c.position.getComponent(i))) > 0.05) return false;
  if (Math.hypot(...startFor(k, !k._displayMode).pos.map((v, i) => v - at[i])) < 0.05) return false;
  k._restoreView(true); return true;
}
