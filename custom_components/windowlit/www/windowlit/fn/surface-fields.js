/* The colour of a floor, other floors in parts of a room, and the sides of a wall towards the rooms: the fields in a drawing, kept within limits.
 * A drawing without them comes out as it went in. The shapes are built in surface-build.js, which is only fetched when a drawing has one of them. */
const HEX = /^#[0-9a-f]{6}$/i, MAT = /^(tile|slate|slate_square|concrete|paint|rug)$/;
export const TRIM = { b: 0.04, colour: "#cfb595" }, BOARD = 0.1, MAX = { floors: 12, inside: 12, corner: 64 };
const colour = (v) => (HEX.test(v) ? v.toLowerCase() : null);
const metres = (v, lo, hi) => { const n = v == null || v === "" || typeof v === "boolean" ? NaN : Number(v); return Number.isFinite(n) ? Math.round(Math.min(hi, Math.max(lo, n)) * 1000) / 1000 : null; };
const list = (v, n) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object").slice(0, n) : []);
const size = (p) => Math.abs(p.reduce((s, q, i) => { const e = p[(i + 1) % p.length]; return s + q[0] * e[1] - e[0] * q[1]; }, 0) / 2);

/** r: the room as it was read, to: the room of the drawing. point() reads a corner and gives null for what is not one. */
export function floorFields(r, to, point) {
  const c = colour(r.floor_colour); if (c) to.floor_colour = c;
  const floors = list(r.floors, MAX.floors).flatMap((f) => {
    const p = (Array.isArray(f.p) ? f.p.slice(0, MAX.corner) : []).map(point).filter(Boolean); if (p.length < 3 || size(p) < 0.01) return [];
    const x = { p }, own = colour(f.colour); if (MAT.test(f.mat)) x.mat = f.mat; if (own) x.colour = own;
    if (f.trim && typeof f.trim === "object") x.trim = { b: metres(f.trim.b, 0.01, 0.3) ?? TRIM.b, colour: colour(f.trim.colour) || TRIM.colour };
    return [x];
  });
  if (floors.length) to.floors = floors;
}
/** w: the wall as it was read, to: the wall of the drawing. */
export function insideFields(w, to) {
  const inside = list(w.inside, MAX.inside).flatMap((s) => {
    const own = colour(s.colour), panel = s.panel === true ? BOARD : metres(s.panel, 0.03, 1), from = metres(s.from, 0, 5), up = metres(s.to, 0, 5);
    if (typeof s.room !== "string" || (!own && !panel) || (up != null && up - (from || 0) < 0.01)) return [];
    return [{ room: s.room, ...(own ? { colour: own } : {}), ...(panel ? { panel } : {}), ...(from ? { from } : {}), ...(up != null ? { to: up } : {}) }];
  });
  if (inside.length) to.inside = inside;
}
/** A side towards a room that is gone goes with the room. */
export function insideRooms(p) {
  const has = new Set(p.room.map((r) => r.id));
  for (const w of p.wallList) if (w.inside) { w.inside = w.inside.filter((s) => has.has(s.room)); if (!w.inside.length) delete w.inside; }
}
/** p: a drawing, also one that nobody has looked through yet. */
export const hasSurfaces = (p) => [["room", "floor_colour"], ["room", "floors"], ["wallList", "inside"]].some(([l, k]) => Array.isArray(p?.[l]) && p[l].some((x) => x?.[k]));

/** The corners of the parts of a floor go along when the outline of the room does: move(q) gives the new place of a point, or null when it stays. */
export function carryFloors(rooms, move) { for (const r of rooms) for (const f of [...(r.floors || []), ...(r.holes || [])]) f.p = f.p.map((q) => move(q, r) || q); }
