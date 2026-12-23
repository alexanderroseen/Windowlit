import { t as tr } from "./lang.js";

// Where a turning camera looks right now. The integration only says a number for the pan (Reolink: no unit, no zero point), so the home
// saves one or two points: "at this number it looks in this direction". Directions are degrees in the plan of the house: 0 along x, 90 along z.
export const turn = (d) => { const x = ((d + 180) % 360 + 360) % 360 - 180; return x === -180 ? 180 : x; };
export const directionTo = (from, to) => Math.round(Math.atan2(to[1] - from[1], to[0] - from[0]) * 1800 / Math.PI) / 10;
const NEAR = 15, FAR = 150;   // two points closer than this say little; near half a turn the way round cannot be told

/** The pan the camera reports now, or null when it has no such sensor or the sensor does not answer. */
export function reading(h, c) {
  const s = c && c.position && h && h.states && h.states[c.position.pan]; if (!s) return null;
  const pan = s.state === "" || s.state == null ? NaN : Number(s.state);
  return Number.isFinite(pan) ? { pan, degrees: (s.attributes || {}).unit_of_measurement === "°" } : null;
}

/** The direction in the house for a reading, or null when the saved points cannot tell. */
export function heading(points, now) {
  const [a, b] = points || []; if (!a || !now) return null;
  const step = (p) => (now.degrees ? turn(p - a.pan) : p - a.pan);
  if (step(now.pan) === 0) return a.dir;
  if (b && step(b.pan) !== 0) {
    const way = turn(b.dir - a.dir), each = way / step(b.pan);   // negative when the camera hangs upside down
    return turn(a.dir + step(now.pan) * (now.degrees ? Math.sign(each) : each));
  }
  return now.degrees ? turn(a.dir + step(now.pan)) : null;   // without a unit one point does not say how far a step is
}

/** The saved points with a new one. Two are kept: the new one and the one that tells the most together with it. */
export function addPoint(points, now, dir) {
  const fresh = { pan: now.pan, dir }, others = (points || []).filter((p) => p.pan !== now.pan);
  if (!others.length) return { points: [fresh] };
  const apart = (p) => Math.abs(turn(dir - p.dir)), fits = others.filter((p) => apart(p) >= NEAR && apart(p) <= FAR).sort((p, q) => Math.abs(apart(p) - 90) - Math.abs(apart(q) - 90));
  return fits.length ? { points: [fits[0], fresh] } : { error: apart(others[0]) < NEAR ? "near" : "far" };
}

/** none: does not report how it is turned · new · one: one more point is needed · lost: the sensor does not answer · follows */
export function aimState(h, c) {
  if (!c || !c.position) return "none";
  if (!(c.heading || []).length) return "new";
  const now = reading(h, c);
  return !now ? "lost" : c.heading.length > 1 || now.degrees ? "follows" : "one";
}

/** The camera with the goal where it looks now. Without a known direction it is returned as it is, with its saved goal. */
export function aimed(h, c) {
  const dir = heading(c.heading, reading(h, c)); if (dir == null) return c;
  const [x, z] = c.modeKey, l = Math.hypot(c.goal[0] - x, c.goal[1] - z) || 6, v = dir * Math.PI / 180;
  return { ...c, goal: [x + Math.cos(v) * l, z + Math.sin(v) * l] };
}

/** What the row of the camera says: only when the cone cannot be trusted to show the direction. */
export function aimNote(h, c, past) {
  const state = aimState(h, c); if (state === "none" || state === "new" || state === "one") return "";
  return past ? tr(h, "direction then unknown, the cone shows the saved aim") : state === "lost" ? tr(h, "direction unknown, the cone shows the saved aim") : "";
}

/** The controls under Position, for a camera that reports how it is turned. */
export function aimHtml(h, c, esc, picking) {
  const state = aimState(h, c); if (state === "none") return "";
  const text = { new: tr(h, "This camera reports how it is turned. Save where it looks now, and the cone can follow it."),
    one: tr(h, "One direction is saved. Turn the camera about a quarter turn and save where it looks then."),
    lost: tr(h, "The camera does not report how it is turned right now."), follows: tr(h, "The cone follows the camera.") }[state];
  return `<p class="ovs">${esc(text)}</p><span class="ovk-in"><button type="button" data-act="looks" data-id="${esc(c.id)}" aria-pressed="${!!picking}">${esc(tr(h, "It looks here now"))}</button>` +
    ((c.heading || []).length ? `<button type="button" data-act="forget" data-id="${esc(c.id)}">${esc(tr(h, "Forget saved directions"))}</button>` : "") + `</span>`;
}
