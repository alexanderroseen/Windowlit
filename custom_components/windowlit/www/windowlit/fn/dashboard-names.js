// What a thing is called, and where a line may break. Nothing is fetched with it but the shared icons, so the quick card can read it too.
//   deviceLabel(h, entity)   the device's own name when that says enough: "Smoke alarm garage" and not "Smoke alarm garage Smoke"
//   labels(h, list)          the same for things shown together: two that would get the same name keep their own
//   pic(name, class)         an icon, also one of the three the shared icons do not have
//   foldHtml(name, value, open, key)   a heading that opens and closes what is below it: the usual is folded, what needs someone is not. Needs FOLD in the page's style
//   phrases(text)            HTML where a line breaks after a comma and not in the middle of "4 not responding"
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t } from "./lang.js";

const SAFETY = new Set(["smoke", "gas", "moisture", "carbon_monoxide", "heat", "safety", "door", "window", "garage_door", "opening", "lock"]), GATES = new Set(["garage", "door", "gate", "window"]);
// What the addition only repeats: a lock, a door, an alarm, a battery, how a machine is doing, or the device itself. A switch or "Next delivery" says something of its own.
const WHOLE = /^(event|camera|vacuum|lawn_mower|climate|media_player|cover|plant):|^(binary_)?sensor:battery$|^sensor:enum$|^safety$/;
const CODE = /^(0x)?[0-9a-f:_-]{6,}$/i;   // a name nobody has given: there the addition is the only word
const dom = (e) => String(e).split(".")[0], cls = (h, e) => ((h.states[e] || {}).attributes || {}).device_class;
const full = (h, e) => String(((h.states[e] || {}).attributes || {}).friendly_name || String(e).split(".")[1].replace(/_/g, " ")).trim();
// Locks, doors and alarms stand in the same list, so two of them on one device have to be told apart: a car has many doors.
const role = (h, e) => { const d = dom(e), c = cls(h, e); return d === "lock" || d === "alarm_control_panel" || (d === "binary_sensor" && SAFETY.has(c)) || (d === "cover" && GATES.has(c)) ? "safety" : d + ":" + (c || ""); };

// Device -> its entities. Worked out once for each registry: there can be thousands.
const known = new WeakMap(), NONE = [];
function besides(h, id) {
  const reg = h.entities; let by = known.get(reg);
  if (!by) { by = new Map(); for (const e in reg) { const d = reg[e].device_id; if (!d || reg[e].hidden || reg[e].entity_category) continue; if (by.has(d)) by.get(d).push(e); else by.set(d, [e]); } known.set(reg, by); }
  return by.get(id) || NONE;
}
/** Home Assistant puts the device's name first and the entity's after it. A name someone has given the entity does not begin that way, and is kept. */
export function deviceLabel(h, e) {
  const name = full(h, e), id = ((h.entities || {})[e] || {}).device_id, d = (id && (h.devices || {})[id]) || {}, own = String(d.name_by_user || d.name || "").trim();
  if (!own || name.length <= own.length || !name.toLowerCase().startsWith(own.toLowerCase()) || !/^[\s\-–:·,(]/.test(name.slice(own.length)) || (CODE.test(own) && dom(e) !== "event")) return name;
  const mine = role(h, e); if (!WHOLE.test(mine)) return name; return besides(h, id).some((x) => x !== e && h.states[x] && role(h, x) === mine) ? name : name.slice(0, own.length);
}
/** list: [{ entity, name? }]. Map(entity -> name). */
export function labels(h, list) {
  const said = list.map((x) => x.name || deviceLabel(h, x.entity)), n = new Map(); for (const s of said) n.set(s, (n.get(s) || 0) + 1);
  return new Map(list.map((x, i) => [x.entity, !x.name && n.get(said[i]) > 1 ? full(h, x.entity) : said[i]]));
}

/** Each part is kept together as long as it has room, and breaks inside only when the line is narrower than the part (large text). Needs PHRASE in the page's style. */
export const phrases = (text) => { const l = String(text ?? "").split(", "); return l.length < 2 ? esc(text) : l.map((s, i) => `<span class="ph">${esc(s)}${i < l.length - 1 ? "," : ""}</span>`).join(" "); };
export const PHRASE = ".ph{display:inline-block}";
/** The button is in the heading, so that a screen reader finds both. It carries data-fold. */
export const foldHtml = (name, value, open, key = "") => `<h2 class="fh"><button type="button" class="fold" data-fold="${esc(key)}" aria-expanded="${!!open}"><b>${esc(name)}</b><span>${esc(value)}</span>${icon(open ? "pil-upp" : "pil-ned")}</button></h2>`;
export const FOLD = ".dash h2.fh{margin:8px 0 0}.fold{width:100%;min-height:52px;padding:0;display:flex;align-items:center;gap:12px;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}.fold b{flex:1;min-width:min-content;font-weight:600;overflow-wrap:break-word}.fold span{font-weight:400;font-size:.9375rem;color:var(--d-dim)}";

// Three drawings the shared icons do not have.
export const OWN = { care: "M14.6 6.4a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.5-3.5a5.6 5.6 0 0 1-7.4 7.4l-6.5 6.5a2 2 0 0 1-2.9-2.9l6.5-6.5a5.6 5.6 0 0 1 7.4-7.4z", music: "M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M19 16a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0", tree: "M12 21v-6M6 15h12L12 3z" };
/** icon(), with those three as well. */
export const pic = (n, cls = "") => (Object.hasOwn(OWN, n) ? icon("x", { cls }).replace(/(<svg[^>]*>).*(<\/svg>)/, `$1<path d="${OWN[n]}"/>$2`) : icon(n, { cls }));
/** A word in a menu: a language may have a shorter or another one there than elsewhere ("Home|menu"). */
export const menuWord = (h, s) => { const k = s + "|menu", r = t(h, k); return r === k ? t(h, s) : r; };
