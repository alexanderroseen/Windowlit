/* How high a wall goes under a sloping roof: a gable, the high side of a mono-pitched roof, and a wall that goes in under the roof as in an L go on past the ceiling, up to the roof. planbuild-roof.js builds them; here it is counted for a
   window that sits higher than the ceiling. The other walls end at the ceiling as before. In metres over the floor of the storey, in the measures of the drawing. */
import { bodyOf } from "./planbuild.js";
import { bodyIn, ceilingOf } from "./storey-heights.js";
import { SLOPING, brokenRoof, isBroken } from "./roof-form.js";
import { roofIn } from "./wall-top.js";
import { outerSide } from "./planbuild-materials.js";

export const THICK = 0.18;
const { abs, hypot, max, min, tan, PI } = Math, NEAR = 0.05, UNDER = 0.05;   // THICK: the roof itself (TJ in planbuild-roof.js). UNDER: what is left of the wall over a window
const DIR = { 0: [0, 1], 90: [-1, 0], 180: [0, -1], 270: [1, 0] }, level = (x) => x.storey || 0;

/** The roof over the highest floor of a building: { peak, ceil, height(x, z), goesUp(w) }, or null when it does not slope, or its surfaces come from another program. */
export function roofOver(plan, k) {
  const roof = roofIn(plan, k); if (!k || !SLOPING.includes(roof.form) || roof.panels || k.open || plan.building?.type === "apartment") return null;
  const all = plan.wallList.filter((w) => bodyOf(plan, w) === k); if (!all.length) return null;
  const peak = max(...all.map(level)), W = all.filter((w) => level(w) === peak), ceil = ceilingOf(bodyIn(plan, k === plan.bodyList[0] ? {} : { body: k.id }), peak); if (W.some((w) => w.arc || w.of)) return null;
  const foot = roof.knee < ceil ? roof.knee : ceil, hv = max(...W.map((w) => w.t)) / 2, P = W.flatMap((w) => [w.a, w.b]), box = [min(...P.map((q) => q[0])) - hv, min(...P.map((q) => q[1])) - hv, max(...P.map((q) => q[0])) + hv, max(...P.map((q) => q[1])) + hv], [X0, Z0, X1, Z1] = box;
  const n = tan((roof.slope ?? 27) * PI / 180), lx = roof.ridge === "x" || (roof.ridge !== "z" && X1 - X0 >= Z1 - Z0), broken = isBroken(roof.form) ? brokenRoof(roof, box) : null; let height, ends;
  if (broken) { height = (x, z) => foot + broken.height(x, z); ends = broken.gable.map((g) => [g.axis, g.at]); }
  else if (roof.form === "gableRoof") { height = (x, z) => foot + (lx ? min(z - Z0, Z1 - z) : min(x - X0, X1 - x)) * n; ends = lx ? [[0, X0], [0, X1]] : [[1, Z0], [1, Z1]]; }
  else if (roof.form === "hipRoof") { height = (x, z) => foot + min(x - X0, X1 - x, z - Z0, Z1 - z) * n; ends = []; }
  else { const [fx, fz] = DIR[roof.slopeDir] || DIR[0], up = (x, z) => -(x * fx + z * fz), least = min(up(X0, Z0), up(X1, Z0), up(X1, Z1), up(X0, Z1)); height = (x, z) => foot + (up(x, z) - least) * n; ends = [[0, X0], [0, X1], [1, Z0], [1, Z1]]; }
  const rooms = plan.room.filter((r) => bodyOf(plan, r) === k), on = (w, i, at) => [w.a, w.b].every((q) => abs(q[i] - at) < hv + NEAR);
  const goesUp = (w) => {
    if (level(w) !== peak || bodyOf(plan, w) !== k || w.side === "neighbour" || w.glass) return false; if (ends.some(([i, at]) => on(w, i, at))) return true;
    if ([[0, X0], [0, X1], [1, Z0], [1, Z1]].some(([i, at]) => on(w, i, at))) return false;
    return outerSide(w, rooms) !== 0 || outerSide(w, plan.room) !== 0;   // the house goes in there: the wall goes on up into the roof
  };
  return { peak, ceil, height, goesUp };
}
/** How high a window may go in a wall from s0 to s1, over the floor of its storey: null when the wall ends at the ceiling there. own: the ceiling of the room beside a wall that does not go up to the roof, when it is higher than that of the floor. */
export function roofReach(plan, w, s0, s1, own = null) {
  const R = roofOver(plan, bodyOf(plan, w)); if (!R || level(w) !== R.peak) return null; const up = R.goesUp(w); if (!up && !(own > R.ceil)) return null;
  const L = hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], h = w.t / 2; let top = Infinity;
  for (const s of [s0, s1]) for (const o of [h, -h]) top = min(top, R.height(w.a[0] + u[0] * s - u[1] * o, w.a[1] + u[1] * s + u[0] * o) - THICK);
  if (!up) top = min(top, own); top -= UNDER; return top > R.ceil - UNDER + 1e-6 ? top : null;
}
