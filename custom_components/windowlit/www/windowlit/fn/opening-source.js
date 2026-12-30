/* Which measures of doors and windows, and which heights to the ceiling, still are guesses, as measure-source.js says it of rooms. Only counts: nothing here knows about the page, and what it is given is left alone.
   A drawing out of the areas in Home Assistant (plan-from-areas.js) has doors, windows and a ceiling that nobody has seen. An old drawing has none of these fields and is saved just as it was:
     size_from: "guess" on a door or a window       every measure of it was guessed. Stays there: a measure that is taken back is a guess again
     written: [{ what, m }] on it                   what somebody wrote or said is right. Counts for as long as the door has that measure, so pulling it makes its place a guess again
     ceiling_from: "guess" on a building            its height to the ceiling was guessed. Goes away when somebody writes the height or says it is right */
import { doorLik } from "./opening-type.js";

/** The word that measure-source.js has for it. Not fetched from there: planbuild.js reads this file at every start. */
const GUESS = "guess", HOLDS = 0.006, WHATS = ["width", "height", "sill", "pos"], num = Number.isFinite;
export const isGuessed = (o) => o?.size_from === GUESS;
/** The measures that such an opening has. A door has no sill, and nothing in a hole without a door is wrong with it. */
export const measuresOf = (o) => WHATS.filter((k) => k !== "sill" || !doorLik(o.type));
const readWritten = (o) => (Array.isArray(o?.written) ? o.written : []).filter((x) => x && WHATS.includes(x.what) && num(x.m));
/** What still is a guess: ["width", "height", "sill", "pos"], or fewer. [] for one that somebody has drawn. */
export function guessed(o) { if (!isGuessed(o)) return []; const own = readWritten(o); return measuresOf(o).filter((k) => !own.some((x) => x.what === k && Math.abs(x.m - o[k]) <= HOLDS)); }
/** The opening with what somebody has written noted, or the same one when it was never a guess. whats: names of measures; without it all of them are right. */
export function noted(o, whats = measuresOf(o)) {
  const now = whats.filter((k) => measuresOf(o).includes(k) && num(o[k])); if (!isGuessed(o) || !now.length) return o;
  return { ...o, written: [...readWritten(o).filter((x) => !now.includes(x.what)), ...now.map((what) => ({ what, m: o[what] }))].sort((a, b) => WHATS.indexOf(a.what) - WHATS.indexOf(b.what)) };
}
/** What of these fields is kept when an opening is read: { size_from, written }, or {}. */
export function sourceFields(o) {
  if (typeof o?.size_from !== "string" || !/^[a-z_]{1,20}$/.test(o.size_from)) return {}; const written = readWritten(o).slice(0, WHATS.length).map(({ what, m }) => ({ what, m })); return { size_from: o.size_from, ...(written.length ? { written } : {}) };
}
export const ceilingGuessed = (k) => k?.ceiling_from === GUESS;
/** The building with a height that is known. */
export function ceilingKnown(k) { const { ceiling_from, ...rest } = k; return rest; }
/** What is left to measure, or null in a drawing where nothing of this was guessed: { doors, windows, ceilings, all }. */
export function left(plan) {
  const O = (plan.openings || []).filter(isGuessed), K = (plan.bodyList || []).filter(ceilingGuessed), open = O.filter((o) => guessed(o).length); if (!O.length && !K.length) return null;
  const doors = open.filter((o) => doorLik(o.type)).length; return { doors, windows: open.length - doors, ceilings: K.length, all: open.length + K.length };
}
