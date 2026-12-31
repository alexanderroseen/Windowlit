/* What the drawing tool does not know in a drawing is kept and saved again, and what it cannot use is told.
   A file can have fields from a script, another program or a newer Windowlit. planbuild.js builds every wall, room, door and building anew out of what it knows,
   so the rest is carried here: beside the drawing for a field of the whole house (plan.kept), and on the thing itself for a field of a thing. */

const words = (s) => new Set(s.split(" "));
/** What planbuild.js reads, by the names in the drawing. */
const KNOWN = {
  plan: words("v nameLabel use items north roof roofPitch ridge ceilHeight storeys building trim bodyList wallList room openings underlay regions plot mark deck lines tree height beds yard shell measure kept groundLevel origin _firstView"),   // the last one is no part of the drawing: plot-fit.js
  body: words("id nameLabel type storeys ceilHeight ceilings floor roof open ceiling_from"),
  wall: words("id a b t storey body facade colour side inside glass joints locked arc tops"),
  room: words("id nameLabel area_id p storey body noArea areaByName ceilHeight floor type group floor_mat floor_colour floors holes measured written accepted size_from"),
  opening: words("id wall type pos width height sill hingeSide out ent muntins passage trim form panels flush lock down look colour frame_colour handle grip tint thickness size_from written along"),
};
/** The wrapping of a file, or something that is read in another way (plan-check.js). Not a part of the house. */
const WRAP = words("type version created units unit lights furniture surfaces");
const NAME = /^[$A-Za-z_][\w-]{0,59}$/, NEVER = /^(__proto__|constructor|prototype)$/;
const empty = (v) => v == null || v === "" || (Array.isArray(v) && !v.length);
const strange = (from, kind) => Object.keys(from).filter((k) => !KNOWN[kind].has(k) && !(kind === "plan" && WRAP.has(k)) && NAME.test(k) && !NEVER.test(k) && !empty(from[k]));

/** Puts what is not known on the thing that was built out of it. */
export function keepOn(from, to, kind) { if (from && typeof from === "object") for (const k of strange(from, kind)) if (!(k in to)) to[k] = from[k]; return to; }
/** What is not known about the whole drawing, or null. */
export function keptOf(v) {
  const old = v.kept && typeof v.kept === "object" && !Array.isArray(v.kept) ? v.kept : {}, out = {};
  for (const from of [old, v]) for (const k of strange(from, "plan")) out[k] = from[k];
  return Object.keys(out).length ? out : null;
}
const LISTS = [["bodyList", "body"], ["wallList", "wall"], ["room", "room"], ["openings", "opening"]];
/** True when there is something that the older form of the file has no place for. */
export const hasKept = (p) => !!p.kept || LISTS.some(([k, kind]) => (p[k] || []).some((x) => strange(x, kind).length));
/** The names of what is kept without being drawn, each once. */
const OURS = new Set(["meant", "home", "left", "withoutDevice", "linkEdits", "cuts"]);
export const keptNames = (p) => [...new Set([...Object.keys(p.kept || {}).filter((k) => !OURS.has(k)),   // what somebody has answered in the lists of the drawing tool, and where the house stands
  ...LISTS.flatMap(([k, kind]) => (p[k] || []).flatMap((x) => strange(x, kind)))])];

/** One of each, and more of them: whole texts, since they are translated. */
const COUNTED = [["wallList", "walls", "walls: {n}"], ["room", "rooms", "rooms: {n}"], ["openings", "openings", "doors and windows: {n}"], ["bodyList", "bodies", "buildings: {n}"], ["underlay", "underlays", "underlays: {n}"], ["mark", "ground", "ground surfaces: {n}"],
  ["deck", "decks", "decks: {n}"], ["lines", "lines", "lines: {n}"], ["tree", "trees", "trees: {n}"], ["height", "heights", "heights: {n}"], ["yard", "yard", "things in the yard: {n}"], ["beds", "beds", "flowerbeds: {n}"]];
/** The shapes of roof in a file that are not known here, by whichever name the file has for them: the roof is drawn flat. */
const SHAPES = words("flat gableRoof hipRoof monoPitch gambrel mansard halfHip none gable hip shed half_hip platt sadel valm pulpet inget");
export function strangeRoofs(raw) {
  const all = [raw.roof, ...[raw.bodyList, raw.bodies].flatMap((l) => (Array.isArray(l) ? l : [])).map((b) => b && b.roof)].map((r) => (r && typeof r === "object" ? r.form ?? r.shape : r));
  return [...new Set(all.filter((s) => typeof s === "string" && s && !SHAPES.has(s)))].map((s) => s.slice(0, 40));
}
/** What was in the file and is not in the drawing: [[text, { n }], …]. raw = the file as it was read, in either form. */
export function leftOut(raw, plan) {
  if (!raw || typeof raw !== "object") return [];
  const many = (v) => (Array.isArray(v) ? v.length : 0), flat = plan.building?.type === "apartment";
  return COUNTED.flatMap(([own, file, text], i) => { const n = many(raw[own] ?? raw[file]) - many(plan[own]); return n > 0 && !(flat && i > 4) ? [[text, { n }]] : []; }).concat(strangeRoofs(raw).map((a) => ["the roof shape {a}", { a }]));
}
/** What goes away when the drawing is saved, as a sentence, or "". say = lang.js. */
export function goneText(raw, plan, say) {
  const gone = leftOut(raw, plan); return gone.length ? say("Cannot be used and disappears when you save: {a}. Keep a copy of the file if you need it.", { a: gone.map(([t, v]) => say(t, v)).join(", ") }) : "";
}
/** What is kept without being drawn, as a sentence, or "". */
export function keptText(plan, say) {
  const kept = keptNames(plan); return kept.length ? say("Not drawn, but kept in the drawing: {a}.", { a: kept.slice(0, 8).join(", ") + (kept.length > 8 ? " …" : "") }) : "";
}
