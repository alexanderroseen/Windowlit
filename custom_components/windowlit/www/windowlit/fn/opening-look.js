/* How a door looks, the frame round a door or a window, and a wall of glass with posts: the fields in a drawing, kept within limits. A drawing without them comes out
 * as it went in. The shapes are built in door-build.js, which is only fetched when a drawing has one of them. In metres. */
const HEX = /^#[0-9a-f]{6}$/i, colour = (v) => (HEX.test(v) ? v.toLowerCase() : null);
const metres = (v, [lo, hi], std) => { const n = v == null || v === "" || typeof v === "boolean" ? NaN : Number(v); return Number.isFinite(n) ? Math.round(Math.min(hi, Math.max(lo, n)) * 1000) / 1000 : std; };
export const LOOKS = ["flat", "half", "rim", "full", "round", "panes"], WHITE = "#fdfbf6";
export const DOOR = { colour: WHITE, handle: "end", grip: "lever", thickness: 0.045 }, THICK = [0.02, 0.2];
export const GLASS = { post: 0.1, header: 0.2, posts: 0, colour: "#b98a5a", header_colour: WHITE }, GLASS_MAX = { post: [0.03, 0.4], header: [0, 1.5], posts: [0, 12] };

/** o: the opening as it was read, to: the opening of the drawing. A door has a look of its own; every opening but a garage door can have a colour for its frame. */
export function lookFields(o, to) {
  const frame = colour(o.frame_colour); if (frame && to.type !== "garageDoor") to.frame_colour = frame;
  if (to.type !== "door") return;
  const own = colour(o.colour), thick = metres(o.thickness, THICK, null);
  const more = { ...(own ? { colour: own } : {}), ...(/^(start|none)$/.test(o.handle) ? { handle: o.handle } : {}), ...(o.grip === "bar" ? { grip: "bar" } : {}), ...(o.tint === "dark" ? { tint: "dark" } : {}), ...(thick ? { thickness: thick } : {}) };
  if (LOOKS.includes(o.look)) to.look = o.look; else if (frame || Object.keys(more).length) to.look = "flat"; else return;
  Object.assign(to, more);
}
/** v: the glass of a wall as it was read. Null when the wall is not of glass. */
export function glassFields(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  // "post" was also the old name of something else, so a saved drawing is read with the name entry (field-names.js).
  const size = (k) => metres(v[k] ?? (k === "post" ? v.entry : null), GLASS_MAX[k], GLASS[k]), posts = Math.round(size("posts"));
  return { post: size("post"), header: size("header"), ...(posts ? { posts } : {}), colour: colour(v.colour) || GLASS.colour, header_colour: colour(v.header_colour) || GLASS.header_colour };
}
export const hasLooks = (p) => p.openings.some((o) => o.look || o.frame_colour) || p.wallList.some((w) => w.glass);
