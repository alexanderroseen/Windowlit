/* Things without an area in Home Assistant: which they are, which area fits, and which automations notice when a thing gets one.
   Pure: it reads what it is given and asks nothing. The view is area-view.js. */
import { plainName } from "./name-words.js";
import { buildGraph } from "./automation-map.js";
import { byName } from "./lang.js";
export { areaOf, targetOf } from "./area-of.js";

/** What somebody controls, and what only tells something. */
const CONTROL = new Set("light switch lock cover climate media_player camera fan vacuum valve siren alarm_control_panel humidifier water_heater lawn_mower".split(" ")), TELLS = new Set(["sensor", "binary_sensor", "event"]);
const domainOf = (id) => String(id).split(".")[0], values = (x) => (Array.isArray(x) ? x : Object.values(x || {})).filter(Boolean);
const groupOf = (s) => { const m = s && s.attributes && s.attributes.entity_id; return Array.isArray(m) && m.length > 0; };

/** The entities that follow when a target moves. An entity with an area of its own stays. */
export function followers(h, target) {
  if (target.kind === "entity") return [target.id];
  return values(h.entities).filter((e) => e.device_id === target.id && !e.area_id).map((e) => e.entity_id);
}

/** [{ key, kind, id, name, about, sort, control, ents }], what is controlled first. Left out: groups, what moves about (a phone, a car), services, and settings and diagnostics. */
export function withoutArea(h) {
  const S = h.states || {}, by = new Map(), out = [];
  const seen = (e) => S[e.entity_id] && !e.hidden && !e.hidden_by && !e.disabled_by && !e.entity_category;
  const row = (kind, id, name, about, ents) => { const main = ents.find((e) => CONTROL.has(domainOf(e))) || ents[0]; out.push({ key: `${kind}:${id}`, kind, id, name: String(name || main).trim(), about, sort: domainOf(main), control: CONTROL.has(domainOf(main)), ents }); };
  const moving = new Set();
  for (const e of values(h.entities)) {
    const d = domainOf(e.entity_id), s = S[e.entity_id]; if (d === "device_tracker" && s && (s.attributes || {}).source_type === "gps" && e.device_id) moving.add(e.device_id);
    if (!seen(e) || e.area_id || groupOf(s) || !(CONTROL.has(d) || TELLS.has(d))) continue;
    if (e.device_id && (h.devices || {})[e.device_id]) { if (!by.has(e.device_id)) by.set(e.device_id, []); by.get(e.device_id).push(e.entity_id); } else if (CONTROL.has(d)) row("entity", e.entity_id, (s.attributes || {}).friendly_name, "", [e.entity_id]);
  }
  for (const [id, ents] of by) {
    const d = h.devices[id]; if (d.area_id || d.disabled_by || d.entry_type === "service" || moving.has(id)) continue;
    row("device", id, d.name_by_user || d.name, [d.manufacturer, d.model].filter(Boolean).join(" "), ents);
  }
  return out.sort((a, b) => b.control - a.control || byName(a.name, b.name));
}

/* ---------- which area fits ---------- */
// "Spotlight outside the sauna" is not in the sauna.
const OUTSIDE = new Set("utanfor utenfor udenfor outside ausserhalb buiten ulkopuolella dehors fuera fuori".split(" ")), WHOLE = new Set(["garden", "open", "green"]);
const stem = (w) => { if (WHOLE.has(w)) return w; const s = w.replace(/mmet$/, "m").replace(/(?:et|en)$/, ""); return s.length >= 3 ? s : w; };
const fits = (word, part) => word === part || (part.length >= 3 && word.startsWith(stem(part))) || (word.length >= 4 && part.startsWith(word) && part.length - word.length <= 3);
/** The area whose name is in the text, or null. The longest name wins; two that fit as well give no answer. */
export function areaInName(text, areas) {
  const words = plainName(text).split(" ").filter(Boolean), found = [];
  for (const a of values(areas)) for (const n of [a.name, ...(Array.isArray(a.aliases) ? a.aliases : [])]) {
    const parts = plainName(n).split(" ").filter(Boolean); if (!parts.length || plainName(n).length < 3) continue;
    const at = parts.map((p) => words.findIndex((w) => fits(w, p))); if (at.some((i) => i < 0)) continue;
    const first = Math.min(...at); if (first > 0 && OUTSIDE.has(words[first - 1]) && !parts.some((p) => OUTSIDE.has(p))) continue;
    found.push([parts.join("").length, a.area_id]);
  }
  found.sort((a, b) => b[0] - a[0]);
  return found.length && (found.length === 1 || found[0][0] > found[1][0] || found[0][1] === found[1][1]) ? found[0][1] : null;
}
/** { area, from: "place" | "name" } or null. places: { entity: area } for what somebody has put in a room of the house, which says more than a name. */
export function suggest(h, thing, places = {}) {
  const only = (l) => { const s = new Set(l.filter(Boolean)); return s.size === 1 ? [...s][0] : null; }, ok = (a) => (a && (h.areas || {})[a] ? a : null);
  const place = ok(only(thing.ents.map((e) => places[e]))); if (place) return { area: place, from: "place" };
  const name = areaInName(thing.name, h.areas) || only(thing.ents.map((e) => areaInName(((h.states[e] || {}).attributes || {}).friendly_name, h.areas)));
  return name ? { area: name, from: "name" } : null;
}

/* ---------- what follows ---------- */
/** The registries as they become after the moves: [{ kind, id, area }]. */
export function moved(home, moves) {
  const to = new Map(moves.map((m) => [`${m.kind}:${m.id}`, m.area || null])), put = (kind, key) => (x) => (x && to.has(`${kind}:${x[key]}`) ? { ...x, area_id: to.get(`${kind}:${x[key]}`) } : x);
  return { ...home, devices: values(home.devices).map(put("device", "id")), entities: values(home.entities).map(put("entity", "entity_id")) };
}
/** The automations and scripts that begin or stop to touch something because of the moves: [{ id, name, gains, loses }]. They are aimed at an area or a floor. */
export function affected(home, moves, before = buildGraph(home)) {
  const after = buildGraph(moved(home, moves)), out = new Map();
  const links = (g) => new Map(g.edges.map((e) => [`${e.owner}|${e.kind}|${e.owner === e.from ? e.to : e.from}`, e])), a = links(before), b = links(after);
  const note = (e, g, what) => { const n = g.byId.get(e.owner), id = e.owner === e.from ? e.to : e.from; if (!n || !(home.states || {})[id]) return; if (!out.has(e.owner)) out.set(e.owner, { id: e.owner, name: n.name, gains: new Set(), loses: new Set() }); out.get(e.owner)[what].add(id); };
  for (const [k, e] of b) if (!a.has(k)) note(e, after, "gains"); for (const [k, e] of a) if (!b.has(k)) note(e, before, "loses");
  return [...out.values()].map((x) => ({ ...x, gains: [...x.gains], loses: [...x.loses] })).sort((x, y) => byName(x.name, y.name));
}

/** Everything that is in an area, as moves to another one. A thing keeps its own way of being there: device or entity. */
export function movesOut(home, from, to) {
  return [...values(home.devices).filter((d) => d.area_id === from).map((d) => ({ kind: "device", id: d.id, area: to })), ...values(home.entities).filter((e) => e.area_id === from).map((e) => ({ kind: "entity", id: e.entity_id, area: to }))];
}
/** What still names an area: { runners: [entity], dashboards }. Written in an automation, a script or a scene, also inside a template, or on a dashboard. */
export function namedBy(home, area) {
  const re = new RegExp(`["'\\\\]${String(area).replace(/[^\w-]/g, "")}["'\\\\]`), has = (x) => !!x && re.test(JSON.stringify(x));
  return { runners: [...Object.keys(home.configs || {}).filter((id) => has(home.configs[id])), ...Object.keys(home.scenes || {}).filter((id) => has(home.scenes[id]))], dashboards: values(home.dashboards).some(has) };
}
