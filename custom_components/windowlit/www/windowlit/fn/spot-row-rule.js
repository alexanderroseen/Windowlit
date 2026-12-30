// What a lamp that belongs to a row of spotlights remembers about the row, in the field "row" of the saved item. Every lamp of the row has all of it, so any of them can be taken away.
//   id      the row, the same for all its lamps               nr     its number in the row, from 0
//   kind    room, wall or bench: what the row was spread over  room   the room, for the kind room        line  the wall or the worktop, [[x, z], …] in metres
//   rows, gap, rowGap, edge, off   what somebody has chosen, metres. Not there: worked out, see lay in spot-rows.js
//   p       [x, z], where this lamp was put. The row has been moved as far as the lamps are from here
//   link    one: all are the same lamp in Home Assistant. each: every spotlight is its own        one, own  the lamp for each of the two ways, kept while the other one is used. own "": deliberately none
// This file is small because every home reads it (kit.js). The work is done in spot-rows.js.
export const ROW_LIMIT = { count: [1, 60], rows: [1, 10], gap: [0.1, 10], rowGap: [0.1, 10], edge: [0.05, 5], off: [-3, 5] };
/** The things that can be put in rows. */
export const IN_ROWS = new Set(["recessedSpot"]);
const KEYS = new Set(["id", "nr", "kind", "room", "line", "rows", "gap", "rowGap", "edge", "off", "p", "link", "one", "own"]);
const number = (v, [a, b]) => typeof v === "number" && Number.isFinite(v) && v >= a && v <= b, point = (p) => Array.isArray(p) && p.length === 2 && p.every((v) => number(v, [-1000, 1000]));
const lamp = (v) => typeof v === "string" && /^(light|switch)\.[a-z0-9_]{1,200}$/.test(v);
export function validRow(type, r) {
  if (!IN_ROWS.has(type) || !r || typeof r !== "object" || Array.isArray(r) || Object.keys(r).some((k) => !KEYS.has(k))) return false;
  if (typeof r.id !== "string" || !/^row_[a-z0-9]{4,24}$/.test(r.id) || !Number.isInteger(r.nr) || !number(r.nr, [0, ROW_LIMIT.count[1] - 1]) || !point(r.p)) return false;
  if (r.kind === "room" ? typeof r.room !== "string" || !r.room || r.room.length > 120 || "line" in r : !["wall", "bench"].includes(r.kind) || "room" in r || !Array.isArray(r.line) || r.line.length < 2 || r.line.length > 40 || !r.line.every(point)) return false;
  for (const k of ["gap", "rowGap", "edge", "off"]) if (k in r && !number(r[k], ROW_LIMIT[k])) return false;
  if ("rows" in r && !(Number.isInteger(r.rows) && number(r.rows, ROW_LIMIT.rows))) return false;
  return ["one", "each"].includes(r.link) && (!("one" in r) || lamp(r.one)) && (!("own" in r) || r.own === "" || lamp(r.own));
}
