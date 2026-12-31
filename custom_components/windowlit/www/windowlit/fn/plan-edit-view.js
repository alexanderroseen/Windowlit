/* What a change from an assistant does, for the person who is to say yes or no (plan-paste.js): the drawing before and after, every change in words, what goes along and what is no longer right.
   The words for what is different are those of Undo (plan-diff.js), and for what goes along those of the measures (drawer-known.js). Nothing is changed here. */
import { esc, number } from "../overview.js";
import { alongText, thing } from "./drawer-known.js";
import { difference } from "./plan-diff.js";
import { changePicture, numbered } from "./plan-diff-picture.js";
import { edit, sentence } from "./plan-edit.js";
import { same } from "./measure-check.js";
import { say } from "./lang.js";
export { homeText, replyEdit } from "./plan-home-text.js";

const big = (s) => s.charAt(0).toUpperCase() + s.slice(1), list = (l) => (l.length ? `<ul>${l.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>` : ""), part = (title, l) => (l.length ? `<h3>${esc(title)}</h3>${list(l)}` : "");
/** Reads the text and makes the changes on a drawing of its own. null: there are no changes in it, so it is something else. home: { areas, nameOf(plan, opening), kindOf(opening) }.
    { edit: the answer of plan-edit.js, status, html, text: what is different, as Undo says it, storey: where to look }. */
export function look(plan, text, home) {
  const r = edit(plan, text, home); if (!r) return null; if (!r.ok) return { edit: r, status: say("Nothing is changed. Not right yet: {n}.", { n: r.faults.length }), html: list(faults(r, plan, home)), text: "", storey: null };
  const about = { ...home, areaOf: (id) => home.areas?.[id]?.name }, D = difference(plan, r.plan, about), name = (id) => plan.room.find((q) => q.id === id)?.nameLabel || say("a room without a name"), m2 = (v) => number(v, 2);
  const size = (q) => (q.what === "area" ? say("{a}: the area from {b} to {c} m²", { a: name(q.id), b: m2(q.from), c: m2(q.to) }) : say("{a}: {b} from {c} to {d} m", { a: name(q.id), b: thing(q.what), c: m2(q.from), d: m2(q.to) })), sized = new Map(r.sized.map((q) => [q.id + q.what, { ...q, from: r.sized.find((x) => x.id === q.id && same(x.what, q.what)).from }]));
  const own = new Set(r.sized.map((q) => q.id)), rest = r.sizes.filter((q) => ![...sized.values()].some((x) => x.id === q.id && same(x.what, q.what))), steps = r.steps.map((q) => difference(q.was, q.now, about)).filter(Boolean), done = steps.map((d) => big(d.text));
  const area = (id) => home.areas?.[id]?.name || id, links = r.news.filter((x) => x.sort !== "saved").map((x) => (x.sort === "taken" ? say("The area is already linked to {a}. Choose one area per room.", { a: x.other.nameLabel }) : say(x.sort === "kept" ? "{a} keeps the lights in the area {b}." : "{a} gets the lights in the area {b}.", { a: x.room.nameLabel, b: area(x.area) })));
  const left = plan.openings.filter((o) => o.ent && !r.openings.some((x) => x.id === o.id)).map((o) => say("{a} had the sensor {b}, which is then not in the drawing.", { a: home.nameOf(plan, o), b: o.ent }));
  // One picture, before and after on each other. A number in it is a row in the list: one for each change that was asked for
  const picture = changePicture(plan, r.plan, { parts: steps.map((d) => ({ t: d.text, at: d.at })) }).html, sizes = [...sized.values()].map(size);
  return { edit: r, status: say("A change of your drawing. Look at it before you say yes."), text: D?.text || say("the drawing changed"), storey: D?.at[0]?.storey ?? null,
    html: `${picture}<h3>${esc(say("What is changed ({n})", { n: done.length }))}</h3>${numbered(done)}${sizes.length ? list(sizes) : ""}${part(say("What follows"), [alongText({ plan }, { ...r, sizes: [], follows: { ...r.follows, rooms: r.follows.rooms.filter((id) => !own.has(id)) } }), ...rest.map(size), ...links, ...left])}${part(say("New in Check the drawing ({n})", { n: r.fresh.length }), r.fresh.map((q) => q.text))}<p>${esc(say("It is one step back with Undo."))}</p>` };
}
/** Why it cannot be done, one sentence for each change, in the words of the person: "Change 2: The length is locked: wall 5. Unlock it first." */
export const faults = (r, plan, home) => r.faults.map((f) => { const s = sentence(f.text, plan, say, { nameOf: home.nameOf, number: (v) => number(v, Number.isInteger(v) ? 0 : 2) }); return f.n ? say("Change {n}: {a}", { n: f.n, a: s }) : s; });
