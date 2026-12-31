/* A short code for a drawing, such as K7F2-9QX3, made out of what is drawn. It stands on every paper and in the home binder, so that a paper can be told from an old one.
   The same drawing always has the same code, on every screen and in every language, and a wall that is moved a centimetre gives another one. It says nothing about the home, and nothing can be read out of it.
   The first four characters: what is measured in the house, that is the walls, rooms, doors and windows, the heights, the holes in a floor, the names of the rooms and north.
   The next three: everything else that is drawn, as the roof, the plot and the colours. The last one is a check, so that a character that is misread is told, and not called an old drawing.
   Not in the code, for it is not seen on a paper: the name of the home, links to Home Assistant, the picture that is traced, locks, ticks and answers in Check the drawing. */
import { planForm } from "./planbuild-format.js";

const SIGNS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ", N = SIGNS.length;   // 31, a prime: one wrong character, or two that change places, is always found. No 0, O, 1, I or L
const empty = (v) => v == null || v === "" || v === false || (Array.isArray(v) && !v.length);
/** The same text for the same thing, whatever order its fields came in. Numbers in millimetres. */
function plain(v) {
  if (typeof v === "number") return String(Math.round(v * 1000) + 0); if (typeof v !== "object" || v === null) return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map((x) => (empty(x) ? "" : plain(x))).join()}]`; return `{${Object.keys(v).filter((k) => !empty(v[k])).sort().map((k) => k + ":" + plain(v[k])).join()}}`;
}
/** 53 bits of a text. */
function hash(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return 4294967296 * (2097151 & b) + (a >>> 0);
}
const signs = (s, n) => { let h = hash(s), out = ""; for (let i = 0; i < n; i++) { out += SIGNS[h % N]; h = Math.floor(h / N); } return out; };
const check = (s) => SIGNS[[...s].reduce((n, c, i) => n + (i + 2) * SIGNS.indexOf(c), 0) % N];
const made = (house, rest) => { const s = signs(house, 4) + signs(rest, 3); return `${s.slice(0, 4)}-${s.slice(4)}${check(s)}`; };
const but = (x, ...keys) => Object.fromEntries(Object.entries(x).filter(([k]) => !keys.includes(k))), sorted = (l) => l.map(plain).sort();

/** The code of a drawing, in any of the forms it is saved in. Null when nothing is drawn. */
export function codeOf(drawing) {
  if (!drawing) return null; const p = planForm(drawing); if (!p.wallList.length && !p.room.length) return null;
  const wall = new Map(p.wallList.map((w) => [w.id, [w.a, w.b, w.storey || 0, w.arc]])), LINKS = ["id", "area_id", "noArea", "areaByName", "ent", "written", "size_from", "measured", "accepted", "locked", "lamps"];
  const house = [p.north, p.storeys, p.ceilHeight, p.bodyList.map((k) => [k.type, k.storeys, k.ceilHeight, k.ceilings, k.floor]),
    sorted(p.wallList.map((w) => [...wall.get(w.id), w.t, w.body, w.glass, ...(w.tops ? [w.tops] : [])])), sorted(p.room.map((r) => [r.storey || 0, r.p, r.nameLabel, r.type, r.ceilHeight, r.floor, ...(r.holes?.length ? [r.holes] : [])])),
    sorted(p.openings.map((o) => [wall.get(o.wall), o.type, !!o.passage, o.pos, o.width, o.height, o.sill, o.hingeSide, o.out, o.handle]))];
  const thing = (x) => but(x, ...LINKS), rest = [p.roof, p.roofPitch, p.ridge, p.groundLevel ?? -0.45, p.building, p.shell, p.trim, p.bodyList.map((k) => but(k, "nameLabel", "ceiling_from")), sorted(p.wallList.map((w) => [wall.get(w.id), thing(w)])), sorted(p.room.map((r) => [r.p, r.storey || 0, thing(r)])),
    sorted(p.openings.map((o) => [wall.get(o.wall), o.pos, but(o, ...LINKS, "wall")])), p.plot?.p || p.plot, ...["mark", "deck", "lines", "tree", "height", "beds"].map((k) => sorted((p[k] || []).map(thing)))];
  return made(plain(house), plain(rest));
}
/** The code of a home that is not drawn here but came as a finished model: out of its rooms, walls, doors, windows and stairs, as they stand in the house file. */
export function codeOfModel(data) {
  const rooms = (data?.room || []).filter((r) => r.box); if (!rooms.length) return null; const solid = (o) => /^(vagg|wall|fonster|window|dorr|door|trapp|stair)/.test(o.n || ""), shape = (o) => [o.n, (o.d || []).filter((d) => d.p).map((d) => hash(Array.from(d.p, (v) => Math.round(v * 10)).join()))];
  return made(plain([sorted(rooms.map((r) => [r.storey || 0, r.box, r.p, r.nameLabel, r.y])), sorted((data.object || []).filter(solid).map(shape)), sorted((data.doorSwings || []).map((q) => but(q, "id")))]), plain([sorted((data.object || []).filter((o) => !solid(o) && /^(tak|roof|dack|deck)/.test(o.n || "")).map(shape))]));
}
/** The code of the home that a card shows, as it is on the screen and on the papers from it. */
export const codeOfCard = (k) => (k?._data?.drawn && !k._data.exampleHouse && k._plan?.wallList ? codeOf(k._plan) : codeOfModel(k?._data));
/** What somebody has read on a paper, as it should be written; null when it cannot be a code. */
export function readCode(s) { const t = String(s || "").toUpperCase().replace(/[^0-9A-Z]/g, ""); return t.length === 8 && [...t].every((c) => SIGNS.includes(c)) && check(t.slice(0, 7)) === t[7] ? `${t.slice(0, 4)}-${t.slice(4)}` : null; }
/** Two codes: "same", "inside" when only the roof, the plot or the colours are others, else "other". */
export const compareCodes = (a, b) => (a === b ? "same" : a && b && a.slice(0, 4) === b.slice(0, 4) ? "inside" : "other");
