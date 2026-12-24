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

/** The camera looking in a direction. */
export function towards(c, dir) {
  const [x, z] = c.modeKey, l = Math.hypot(c.goal[0] - x, c.goal[1] - z) || 6, v = dir * Math.PI / 180;
  return { ...c, goal: [x + Math.cos(v) * l, z + Math.sin(v) * l] };
}
/** The camera with the goal where it looks now. Without a known direction it is returned as it is, with its saved goal. */
export function aimed(h, c) {
  const dir = heading(c.heading, reading(h, c)); return dir == null ? c : towards(c, dir);
}
/** The same for the card: in Time travel the direction then is not known, so the saved one is used. */
export const aimNow = (k, c) => (k._timeT != null ? c : aimed(k._hassLive || k._hass, c));

// The saved positions of the camera itself (presets). Only the pan at each is kept, so better points for the direction correct them all.
const AS_GOOD = 1, SAME = 2;   // degrees
/** The pan where the camera came to rest after a move, or null: it never turned, did not stop in time, or read() said undefined (another move began). */
export async function settled(read, before, sleep, { still = 5000, tick = 500, start = 15000, max = 90000 } = {}) {
  let last = before, calm = 0, moved = false;
  for (let t = tick; t <= max; t += tick) {
    await sleep(tick);
    const pan = read(); if (pan === undefined) return null;
    if (pan === null) calm = 0;   // no answer says nothing about standing still
    else if (pan !== last) { last = pan; moved = true; calm = 0; }
    else if (moved && (calm += tick) >= still) return pan;
    if (!moved && t >= start) return null;
  }
  return null;
}

/** The positions the camera still has and whose direction is known, in the camera's own order. */
export function presetDirections(h, c, options) {
  const now = reading(h, c), at = new Map((c.presets || []).map((p) => [p.name, p.pan])); if (!now) return [];
  return options.filter((name) => at.has(name)).map((name) => ({ name, dir: heading(c.heading, { ...now, pan: at.get(name) }) })).filter((p) => p.dir != null);
}

/** The list to save when a position has been learned, without those the camera no longer has. Null when it was known already. */
export function learned(h, c, options, name, pan) {
  const now = reading(h, c), dir = now && heading(c.heading, { ...now, pan }); if (dir == null) return null;
  const old = presetDirections(h, c, options).find((p) => p.name === name); if (old && Math.abs(turn(old.dir - dir)) < SAME) return null;
  return [...(c.presets || []).filter((p) => p.name !== name && options.includes(p.name)), { name, pan }];
}

/** The position that sees a point best: { name }, or { why }: unknown (no direction is known) · far · hidden (something is in the way) · turned. sees(camera) tells whether it does. */
export function choosePreset(h, c, options, at, sees) {
  const all = presetDirections(h, c, options); if (!all.length) return { why: "unknown" };
  const to = directionTo(c.modeKey, at), here = heading(c.heading, reading(h, c));
  const off = (p) => Math.abs(turn(p.dir - to)), way = (p) => (here == null ? 0 : Math.abs(turn(p.dir - here)));
  const seen = all.filter((p) => sees(towards(c, p.dir))).sort((p, q) => off(p) - off(q));
  if (seen.length) return { name: seen.filter((p) => off(p) - off(seen[0]) <= AS_GOOD).sort((p, q) => way(p) - way(q))[0].name };   // equally good: the shortest way to turn
  return { why: Math.hypot(at[0] - c.modeKey[0], at[1] - c.modeKey[1]) > c.range ? "far" : all.some((p) => off(p) <= c.fov / 2) ? "hidden" : "turned" };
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
