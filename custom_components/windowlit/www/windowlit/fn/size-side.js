// Which side of a thing stays where it is when its width or depth is typed (ALTAN-DRA): a bookcase against a corner grows out of it, not into the wall.
import { hangs } from "./wall-items.js";
import { say } from "./lang.js";

/** Per measure what can be chosen: the side that stays, counted in the thing's own directions (-1 left or back, 1 right or front as seen from its front, 0 the middle). */
const SIDES = [[["0", "The middle"], ["-1", "The left side"], ["1", "The right side"]], [["0", "The middle"], ["-1", "The back"], ["1", "The front"]]];
/** The choice for a thing nobody has chosen for: what hangs on a wall has its back there. */
export const keptSide = (held, u, t, i) => held?.id === u.id && held[i] != null ? held[i] : i === 1 && hangs(t) ? -1 : 0;
export const canStay = (u, t) => !!t && !t.lm && !u.corner && !u.roof && t.modeKey !== "roof" && t.mount !== "roof" && u.type !== "modelRef";

/** Sets measure i (0 width, 1 depth) to v centimetres and moves the middle so that the side stays. True when it was moved. */
export function resize(u, i, v, side) {
  const by = (-side * (v - u.m[i])) / 200, a = ((u.aimDir || 0) * Math.PI) / 180; u.m[i] = v; if (!by) return false;
  const [x, z] = i ? [Math.sin(a), Math.cos(a)] : [Math.cos(a), -Math.sin(a)]; u.x += x * by; u.z += z * by; return true;
}

export const sidesHtml = (held, u, t) => !canStay(u, t) ? "" : `<div>${SIDES.map((list, i) => `<label>${say(i ? "Stays when the depth changes" : "Stays when the width changes")}<select data-f="stay${i}">${list.map(([v, text]) =>
  `<option value="${v}"${+v === keptSide(held, u, t, i) ? " selected" : ""}>${say(text)}</option>`).join("")}</select></label>`).join("")}</div>`;
