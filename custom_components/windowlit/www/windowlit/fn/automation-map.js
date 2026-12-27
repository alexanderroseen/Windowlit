/* What starts, reads and controls what in the home, and what looks broken. Logic only: the drawing and the texts live elsewhere. Nothing here changes an automation.
     readHome(hass)            fetches the settings and the registries (administrators only: Home Assistant refuses the settings to others)
     buildGraph(home)          pure: { nodes, edges, byId, coverage }
     findProblems(graph)       pure: a list of findings, each with how sure it is
     filterGraph(graph, want)  pure: one room, a search, one thing, and without the nodes that are tied to almost everything
     findThings, explain, around, lastChange, startedBy   pure: the same as an answer to "why did it turn on?", in the order things happen
   An arrow points the way the influence goes: what starts or is read -> automation -> what is controlled.
   The words of Home Assistant changed in 2024.8 (service -> action) and 2024.10 (platform -> trigger, trigger/condition/action -> plural). Both are read. */

import { byName } from "./lang.js";
const list = (x) => x == null ? [] : Array.isArray(x) ? x : [x];
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const values = (x) => Array.isArray(x) ? x : isObj(x) ? Object.values(x) : [];
const domainOf = (id) => id.slice(0, id.indexOf("."));
const ID = /^[a-z0-9_]+\.[a-z0-9_]+$/, REGISTRY_ID = /^[0-9a-f]{32}$/;
const isTemplate = (s) => typeof s === "string" && /\{[{%#]/.test(s);
const push = (map, key, v) => { const l = map.get(key); if (l) l.push(v); else map.set(key, [v]); };
const words = (...s) => new Set(s.join(" ").split(" "));

const DOMAINS = words("air_quality alarm_control_panel assist_satellite automation binary_sensor button calendar camera climate conversation counter cover date datetime device_tracker event fan geo_location group humidifier image",
  "input_boolean input_button input_datetime input_number input_select input_text lawn_mower light lock media_player notify number person plant remote scene schedule script select sensor siren stt sun switch tag text time timer todo tts update vacuum valve wake_word water_heater weather zone");
const HELPERS = words("input_boolean input_button input_datetime input_number input_select input_text counter timer schedule");
// Helpers that Home Assistant makes as an integration. Their own settings cannot be read, so what THEY use is not seen.
const DERIVED = words("bayesian derivative filter generic_hygrostat generic_thermostat group history_stats integration min_max mold_indicator random statistics switch_as_x template threshold tod trend utility_meter");
const POWERED = words("automation climate cover fan group humidifier input_boolean light lock media_player remote script siren switch vacuum valve water_heater");
const TARGETS = ["entity_id", "device_id", "area_id", "floor_id", "label_id"];
const QUIET = words("alias description enabled metadata note response_variable continue_on_error mode max max_exceeded trace icon");
const SCENE_ON = `${"scene"}.turn_on`;   // an action, not a scene of somebody
const SURE = ["possible", "likely", "certain"], LEVELS = ["broken", "check", "info"];

/** The same thing written in another order gives the same text. */
const canon = (x) => Array.isArray(x) ? `[${x.map(canon)}]` : isObj(x) ? `{${Object.keys(x).filter((k) => !QUIET.has(k) && x[k] !== undefined).sort().map((k) => `${k}:${canon(x[k])}`)}}` : String(x);

/* ---------- templates ---------- */
const STATE_FN = "states|is_state|state_attr|is_state_attr|has_value|expand|state_translated|closest|distance|device_id|area_id|area_name|floor_id|floor_name|labels|device_attr|is_device_attr|is_hidden_entity|entity_name";
const FN_CALL = new RegExp(`(?<![\\w.])(${STATE_FN})\\s*\\(\\s*`, "g"), GROUP_FN = /\b(area|device|label|floor)_entities\s*\(\s*(['"])([^'"]+)\2\s*\)/g;

/** What a template mentions: read (inside a state function), quoted (a known id written on its own), targets (area_entities('x')) and dynamic: something is worked out while it runs. */
export function readTemplate(text, known, vars = {}) {
  const s = String(text).replace(/\{#[\s\S]*?#\}/g, " "), read = new Set(), quoted = new Set(), targets = [], own = new Set();
  let dynamic = false, m;
  for (const r of s.matchAll(/(['"])([a-z0-9_]+\.[a-z0-9_]+)\1/g)) if (known(r[2])) quoted.add(r[2]);
  // {% set x = 'sensor.example' %} and {% for a, b in list %}: a name that stands for ids that are written here, or in the variables.
  for (const r of s.matchAll(/\{%-?\s*(?:set|for)\s+(\w+)(?:\s*,\s*\w+)?\s*(?:=|\bin\b)\s*([\s\S]*?)%\}/g)) {
    const root = (/^\w+/.exec(r[2]) || [""])[0];
    if (vars[root]) vars = { ...vars, [r[1]]: vars[root] }; else if (own.has(root) || [...quoted].some((id) => r[2].includes(id))) own.add(r[1]);
  }
  FN_CALL.lastIndex = 0;
  while ((m = FN_CALL.exec(s))) {
    const rest = s.slice(FN_CALL.lastIndex, FN_CALL.lastIndex + 200), lit = /^(['"])([^'"]*)\1\s*([,)|])/.exec(rest);
    if (lit) { if (ID.test(lit[2]) && !/^(area|floor)_name$|^labels$/.test(m[1])) read.add(lit[2]); continue; }
    if (/^\)/.test(rest) || (/^\[/.test(rest) && quoted.size)) continue;
    const name = (/^[\w.]+/.exec(rest) || [""])[0], root = name.split(".")[0], held = vars[name];
    if (held) held.forEach((id) => read.add(id));
    else if (!(root === "trigger" || root === "this" || own.has(name))) dynamic = true;
  }
  for (const r of s.matchAll(/(?<![\w.'"])states\.([a-z_]+)(?:\.([a-z0-9_]+))?/g)) { if (r[2]) read.add(`${r[1]}.${r[2]}`); else dynamic = true; }
  if (/(?<![\w.'"])states\s*(\||\[\s*[a-z_])/.test(s)) dynamic = true;
  for (const r of s.matchAll(GROUP_FN)) targets.push({ [`${r[1]}_id`]: r[3] });
  if (/\b(area|device|label|floor|integration)_entities\s*\(\s*[^'"\s)]/.test(s) || /\bintegration_entities\b/.test(s)) dynamic = true;
  for (const id of read) quoted.delete(id);
  const alone = /^\s*\{\{\s*([\w.]+)\s*(?:\|\s*list\s*)?\}\}\s*$/.exec(s);
  if (alone && vars[alone[1]]) vars[alone[1]].forEach((id) => quoted.add(id));
  return { read: [...read], quoted: [...quoted], targets, dynamic, trigger: /\btrigger\.(entity_id|to_state|from_state|event)/.test(s) };
}

/* ---------- the registries ---------- */
function indexHome(home) {
  const states = home.states || {}, reg = new Map(), uuid = new Map(), dev = new Map(), area = new Map();
  const byArea = new Map(), byDevice = new Map(), byLabel = new Map(), devArea = new Map(), devLabel = new Map(), parts = new Map(), areaFloor = new Map(), areaLabel = new Map();
  for (const e of values(home.entities)) {
    if (!e || !e.entity_id) continue;
    reg.set(e.entity_id, e); if (e.id) uuid.set(e.id, e.entity_id);
    if (e.disabled_by) continue;
    if (e.area_id) push(byArea, e.area_id, e); if (e.device_id) push(byDevice, e.device_id, e);
    for (const l of list(e.labels)) push(byLabel, l, e);
  }
  for (const d of values(home.devices)) {
    if (!d || !d.id) continue;
    dev.set(d.id, d); if (d.area_id) push(devArea, d.area_id, d.id);
    for (const l of list(d.labels)) push(devLabel, l, d.id);
    if (d.parent_device_id) push(parts, d.parent_device_id, d.id); if (d.composite_device_id) push(parts, d.composite_device_id, d.id);   // a device that was split still answers to its old id
  }
  for (const a of values(home.areas)) {
    const id = a && (a.area_id || a.id); if (!id) continue;
    area.set(id, a); if (a.floor_id) push(areaFloor, a.floor_id, id); for (const l of list(a.labels)) push(areaLabel, l, id);
  }
  const names = (x, key) => x == null ? null : new Set(values(x).map((v) => v[key] || v.id));
  const I = { states, reg, uuid, dev, area, labels: names(home.labels, "label_id"), floors: names(home.floors, "floor_id"), parts, created: new Set() };
  I.areaOf = (id) => { const e = reg.get(id); return e ? e.area_id || (e.device_id && (dev.get(e.device_id) || {}).area_id) || null : null; };
  I.exists = (id) => id in states || I.created.has(id);
  I.known = (id) => id in states || reg.has(id);
  I.members = (id) => { const s = states[id], m = s && s.attributes && s.attributes.entity_id; return Array.isArray(m) && domainOf(id) !== "scene" ? m : []; };

  /** One item of a target -> the entities it means, by the rules of Home Assistant (helpers/target.py): hidden, settings and diagnostics are left out unless the item is an exclusion. */
  const open = (kind, id, all) => {
    const ok = (e) => all || (!(e.hidden_by || e.hidden) && !e.entity_category), out = new Set();
    const device = (d) => { for (const x of [d, ...(parts.get(d) || [])]) for (const e of byDevice.get(x) || []) if (ok(e)) out.add(e.entity_id); };
    const room = (a) => { for (const e of byArea.get(a) || []) if (ok(e)) out.add(e.entity_id); for (const d of devArea.get(a) || []) for (const e of byDevice.get(d) || []) if (ok(e) && !e.area_id) out.add(e.entity_id); };
    if (kind === "device") device(id); else if (kind === "area") room(id); else if (kind === "floor") (areaFloor.get(id) || []).forEach(room);
    else if (kind === "label") { for (const e of byLabel.get(id) || []) if (all || !(e.hidden_by || e.hidden)) out.add(e.entity_id); (devLabel.get(id) || []).forEach(device); (areaLabel.get(id) || []).forEach(room); }
    return out;
  };
  const cache = new Map();
  I.open = (kind, id, all = false) => { const k = `${kind}|${id}|${all}`; let r = cache.get(k); if (!r) cache.set(k, r = open(kind, id, all)); return r; };
  I.has = { device: (id) => dev.has(id) || parts.has(id), area: (id) => area.has(id), label: (id) => !I.labels || I.labels.has(id), floor: (id) => I.floors ? I.floors.has(id) : areaFloor.has(id) };
  return I;
}

/* ---------- what an action does to a thing: [what is set, to which value] ---------- */
const DOES = {
  turn_on: ["power", "on"], turn_off: ["power", "off"], toggle: ["power", "toggle"], open_cover: ["position", 100], close_cover: ["position", 0], open_valve: ["position", 100], close_valve: ["position", 0],
  lock: ["lock", "locked"], unlock: ["lock", "unlocked"], alarm_disarm: ["alarm", "disarmed"], media_play: ["play", "play"], media_pause: ["play", "pause"], media_stop: ["play", "pause"],
  return_to_base: ["run", "stop"], stop: ["run", "stop"], start: ["run", "start"], start_mowing: ["run", "start"], dock: ["run", "stop"],
};
const SETS = { set_cover_position: "position", set_valve_position: "position", select_option: "option", set_value: "value", set_temperature: "temperature", set_hvac_mode: "hvac_mode", set_preset_mode: "preset_mode", set_percentage: "percentage", set_humidity: "humidity" };
function does(verb, data) {
  if (verb === "turn_on" && ["brightness", "brightness_pct"].some((k) => data[k] === 0)) return DOES.turn_off;
  if (DOES[verb]) return DOES[verb];
  if (/^alarm_arm_/.test(verb)) return ["alarm", verb.slice(10)];
  const key = SETS[verb], v = key && data[key]; return key && v != null && typeof v !== "object" && !isTemplate(v) ? [key, v] : null;
}
function doesState(id, s) {
  const v = isObj(s) ? s.state : s, d = domainOf(id); if (v == null || isTemplate(v)) return null;
  const w = v === true ? "on" : v === false ? "off" : String(v);
  if (d === "cover" || d === "valve") return w === "open" ? ["position", 100] : w === "closed" ? ["position", 0] : null;
  return w === "on" || w === "off" ? ["power", w] : d === "input_select" || d === "select" ? ["option", w] : null;
}

/* ---------- the graph ---------- */
const WORK = new WeakMap();
const newer = (o, a, b) => o[a] !== undefined ? o[a] : o[b];

export function buildGraph(home) {
  const I = indexHome(home), byId = new Map(), edges = new Map(), work = new Map(), refs = new Map(), acts = new Map(), empty = [], failed = [], unread = [], left = [];
  const nodeOf = (id, kind) => {
    let n = byId.get(id); if (n) return n;
    const d = domainOf(id), s = I.states[id], e = I.reg.get(id), at = (s && s.attributes) || {};
    n = { id, kind: kind || (d === "automation" || d === "script" || d === "scene" ? d : HELPERS.has(d) || (e && DERIVED.has(e.platform)) ? "helper" : "entity"), domain: d,
      name: at.friendly_name || (e && (e.name || e.original_name)) || id, area: I.areaOf(id), exists: I.exists(id), disabled: !!(e && e.disabled_by), state: s ? s.state : null };
    byId.set(id, n); return n;
  };
  const refer = (what, id, owner, sure, enabled) => { const k = `${what}|${id}`; let r = refs.get(k); if (!r) refs.set(k, r = { what, id, owners: new Map() }); const o = r.owners.get(owner); r.owners.set(owner, { sure: Math.max(sure, o ? o.sure : 0), enabled: enabled || !!(o && o.enabled) }); };
  const edge = (from, to, kind, owner, o = {}) => {
    const k = `${from}|${to}|${kind}`; let e = edges.get(k);
    if (!e) edges.set(k, e = { id: k, from, to, kind, owner, known: o.known !== false, enabled: false, direct: false, via: [], how: [], paths: [], text: null });
    if (o.enabled !== false) e.enabled = true; if (!o.via) e.direct = true; else if (!e.via.some((v) => v.kind === o.via.kind && v.id === o.via.id)) e.via.push(o.via);
    if (o.how && !e.how.includes(o.how)) e.how.push(o.how); if (o.path && !e.paths.includes(o.path)) e.paths.push(o.path); if (o.text && !e.text) e.text = String(o.text).slice(0, 200);
    return e;
  };

  /** Everything one automation or script says. */
  function walk(owner, cfg, W) {
    const node = byId.get(owner);
    const tie = (kind, id, c, o = {}) => { nodeOf(id); return kind === "controls" ? edge(owner, id, kind, owner, { ...o, enabled: c.enabled, path: c.path }) : edge(id, owner, kind, owner, { ...o, enabled: c.enabled, path: c.path }); };
    const unknown = (kind, c, text) => { const id = `unknown:${owner}`; if (!byId.has(id)) byId.set(id, { id, kind: "unknown", domain: null, name: null, area: null, exists: null, disabled: false, state: null, owner }); tie(kind, id, c, { known: false, text }); };
    const name = (kind, id, c, o = {}) => { refer("entity", id, owner, o.sure ?? 2, c.enabled); tie(kind, id, c, o); };
    const template = (text, kind, c) => {
      const t = readTemplate(text, I.known, c.vars);
      t.read.forEach((id) => name(kind, id, c, { sure: 1 })); t.quoted.forEach((id) => name(kind, id, c));
      for (const g of t.targets) target(g, kind, c, null);
      if (t.dynamic) unknown(kind, c, text);
      return t;
    };
    /** "a.b, c.d", a list, a registry id or a template -> ids. */
    const ids = (v, kind, c, how) => {
      const out = [];
      for (const x of list(v)) {
        if (typeof x !== "string") continue;
        if (isTemplate(x)) {
          const t = readTemplate(x, I.known, c.vars); t.read.forEach((id) => name("reads", id, c, { sure: 1 })); out.push(...t.quoted);
          for (const g of t.targets) out.push(...target(g, kind, c, null, how));
          if (t.dynamic || (!t.quoted.length && !t.targets.length)) unknown(kind, c, x);
          continue;
        }
        for (const raw of x.split(",")) {
          const id = raw.trim().toLowerCase();
          if (REGISTRY_ID.test(id)) { if (I.uuid.has(id)) out.push(I.uuid.get(id)); else refer("entity", id, owner, 2, c.enabled); } else if (ID.test(id)) out.push(id); else if (id === "all") out.push("all");
        }
      }
      return out;
    };
    /** A target of any kind: draws the edges and gives back the entities. accept says which of the entities in a room the action is for. */
    function target(t, kind, c, accept, how) {
      if (isTemplate(t)) { const r = readTemplate(t, I.known, c.vars); r.read.forEach((id) => name("reads", id, c, { sure: 1 })); r.quoted.forEach((id) => name(kind, id, c, { how })); if (r.dynamic || !r.quoted.length) unknown(kind, c, t); return r.quoted; }
      if (!isObj(t)) return [];
      const not = new Set(), got = new Set();
      if (isObj(t.exclude)) { ids(t.exclude.entity_id, "reads", c).forEach((id) => { not.add(id); I.members(id).forEach((m) => not.add(m)); }); for (const k of TARGETS.slice(1)) for (const id of list(t.exclude[k])) if (typeof id === "string") I.open(k.slice(0, -3), id, true).forEach((e) => not.add(e)); }
      for (const id of ids(t.entity_id, kind, c, how)) {
        if (id === "all") { for (const x of Object.keys(I.states)) if (accept && accept(x) && !not.has(x)) { got.add(x); tie(kind, x, c, { how, via: { kind: "all", id: "all" } }); } }
        else if (!not.has(id)) { got.add(id); name(kind, id, c, { how }); }
      }
      for (const key of TARGETS.slice(1)) for (const id of list(t[key])) {
        const what = key.slice(0, -3); if (typeof id !== "string" || id === "none") continue;
        if (isTemplate(id)) { template(id, "reads", c); unknown(kind, c, id); continue; }
        if (!I.has[what](id)) { refer(what, id, owner, 2, c.enabled); continue; }
        const all = [...I.open(what, id)].filter((e) => !not.has(e)), fit = accept ? all.filter(accept) : all;
        fit.forEach((e) => { got.add(e); tie(kind, e, c, { how, via: { kind: what, id } }); });
        if (!fit.length) { if (what === "device") device(id, kind, c, how); else empty.push({ owner, what, id, how, enabled: c.enabled }); }
      }
      return [...got];
    }
    /** A device without an entity of its own for this, such as a push button that only sends events. */
    function device(id, kind, c, how) {
      const d = I.dev.get(id), key = `device:${id}`; if (!d && !I.has.device(id)) { refer("device", id, owner, 2, c.enabled); return; }
      if (!byId.has(key)) byId.set(key, { id: key, kind: "device", domain: null, name: (d && (d.name_by_user || d.name)) || id, area: (d && d.area_id) || null, exists: true, disabled: !!(d && d.disabled_by), state: null });
      if (kind === "controls") edge(owner, key, kind, owner, { enabled: c.enabled, path: c.path, how }); else edge(key, owner, kind, owner, { enabled: c.enabled, path: c.path, how });
    }
    /** Anything else that is written in the settings: templates are read, and an id on its own is used for something that cannot be told. */
    const scan = (x, c, skip, deep = 0) => {
      if (deep > 12) return;
      if (typeof x === "string") { if (isTemplate(x)) template(x, "reads", c); else if (ID.test(x) && I.known(x)) tie("uses", x, c); return; }
      if (Array.isArray(x)) x.forEach((v) => scan(v, c, null, deep + 1)); else if (isObj(x)) for (const k of Object.keys(x)) if (!QUIET.has(k) && !(skip && skip.has(k))) { if (ID.test(k) && I.known(k)) tie("uses", k, c); scan(x[k], c, null, deep + 1); }
    };
    const at = (c, path, x) => ({ ...c, path: `${c.path}${c.path ? "." : ""}${path}`, enabled: c.enabled && !(isObj(x) && x.enabled === false) });
    const oneDomain = (type) => { const d = String(type).split(".")[0]; return DOMAINS.has(d) ? (id) => domainOf(id) === d : (id) => { const s = I.states[id], k = s && s.attributes && s.attributes.device_class; return k ? k === d || k.includes(d) || d.includes(k) : false; }; };

    const T_SKIP = words("platform trigger triggers entity_id zone at device_id target options value_template event above below domain type subtype id to from not_to not_from offset");
    function trigger(t, c, kind) {
      if (!isObj(t)) return;
      if (t.triggers !== undefined && t.trigger === undefined && t.platform === undefined) { list(t.triggers).forEach((x, i) => trigger(x, at(c, `triggers.${i}`, x), kind)); return; }
      const type = newer(t, "trigger", "platform"), o = { ...(isObj(t.options) ? t.options : {}), ...t }, rec = { type: String(type), id: t.id != null ? String(t.id) : String(W.triggers.length), enabled: c.enabled, path: c.path, raw: t, on: [] };
      if (kind === "starts") W.triggers.push(rec);
      const named = (v) => { const l = ids(v, kind, c); l.forEach((id) => name(kind, id, c)); rec.on.push(...l); };
      if (type === "device") {
        const l = ids(o.entity_id, kind, c); if (l.length) { l.forEach((id) => name(kind, id, c)); rec.on.push(...l); if (!I.has.device(o.device_id)) refer("device", o.device_id, owner, 2, c.enabled); } else if (typeof o.device_id === "string") device(o.device_id, kind, c);
      } else {
        named(o.entity_id); if (/^(zone|geo_location)/.test(type)) named(o.zone); if (type === "sun") named("sun.sun");
        if (type === "time") for (const x of list(o.at)) { const v = isObj(x) ? x.entity_id : x; if (typeof v === "string" && (isTemplate(v) || ID.test(v))) named(v); }
        if (t.device_id && type !== "event") for (const id of list(t.device_id)) if (typeof id === "string" && !isTemplate(id)) device(id, kind, c);
      }
      if (t.target) rec.on.push(...target(t.target, kind, c, oneDomain(type)));
      if (type === "event" && isObj(t.event_data)) { named(t.event_data.entity_id); if (typeof t.event_data.device_id === "string") device(t.event_data.device_id, kind, c); }
      for (const k of ["above", "below"]) if (typeof o[k] === "string" && ID.test(o[k])) name("reads", o[k], c);
      if (o.value_template) template(o.value_template, type === "template" ? kind : "reads", c);
      scan(t, c, type === "event" ? new Set([...T_SKIP, "event_data"]) : T_SKIP); if (isObj(t.options)) scan(t.options, c, T_SKIP);
    }

    const C_SKIP = words("condition conditions and or not entity_id zone device_id target options value_template above below domain type id state attribute");
    /** Reads a condition; gives { triggers: only these triggers get past it, pure: it says nothing else }. */
    function condition(x, c) {
      if (typeof x === "string") { if (!isTemplate(x)) return {}; template(x, "reads", c); const m = /^\s*\{\{\s*trigger\.id\s*==\s*(['"])([^'"]+)\1\s*\}\}\s*$/.exec(x); return m ? { triggers: new Set([m[2]]), pure: true } : {}; }
      if (Array.isArray(x)) return conditions(x, c);
      if (!isObj(x)) return {};
      if (isTemplate(x.condition) && x.enabled !== false) return condition(x.condition, c);
      if (x.enabled === false) { conditions(list(x.conditions || x.and || x.or || x.not), { ...c, enabled: false }); plain(x, { ...c, enabled: false }); return { pure: true }; }
      const type = Array.isArray(x.condition) ? "and" : x.condition || ["and", "or", "not"].find((k) => x[k] !== undefined), kids = Array.isArray(x.condition) ? x.condition : list(x.conditions !== undefined ? x.conditions : x[type]);
      if (type === "and") return conditions(kids, c);
      if (type === "or" || type === "not") {
        const r = kids.map((k, i) => condition(k, at(c, `conditions.${i}`, k)));
        if (type === "or" && r.length && r.every((k) => k.triggers)) return { triggers: new Set(r.flatMap((k) => [...k.triggers])), pure: r.every((k) => k.pure) };
        return type === "not" && r.length && r.every((k) => k.triggers && k.pure) ? { triggers: new Set(W.triggers.map((t) => t.id).filter((id) => !r.some((k) => k.triggers.has(id)))), pure: true } : {};
      }
      if (type === "trigger") return { triggers: new Set(list(x.id).map(String)), pure: true };
      if (type === "template" && typeof x.value_template === "string") return condition(x.value_template, c);
      plain(x, c); return {};
    }
    function plain(x, c) {
      const type = x.condition, o = { ...(isObj(x.options) ? x.options : {}), ...x };
      if (type === "device") { const l = ids(o.entity_id, "reads", c); if (l.length) l.forEach((id) => name("reads", id, c)); else if (typeof o.device_id === "string") device(o.device_id, "reads", c); }
      else { ids(o.entity_id, "reads", c).forEach((id) => name("reads", id, c)); if (/^zone/.test(type)) ids(o.zone, "reads", c).forEach((id) => name("reads", id, c)); }
      if (type === "sun") name("reads", "sun.sun", c);
      if (type === "time") for (const k of ["after", "before"]) if (typeof o[k] === "string" && ID.test(o[k])) name("reads", o[k], c);
      for (const k of ["above", "below"]) if (typeof o[k] === "string" && ID.test(o[k])) name("reads", o[k], c);
      if (x.target) target(x.target, "reads", c, oneDomain(type));
      if (typeof o.value_template === "string") template(o.value_template, "reads", c);
      scan(x, c, C_SKIP); if (isObj(x.options)) scan(x.options, c, C_SKIP);
    }
    function conditions(l, c) {
      let triggers = null, pure = true;
      list(l).forEach((x, i) => { const r = condition(x, at(c, `conditions.${i}`, x)); if (r.triggers) triggers = triggers ? new Set([...triggers].filter((id) => r.triggers.has(id))) : r.triggers; if (!r.pure) pure = false; });
      return triggers ? { triggers, pure } : { pure: pure && !list(l).length };
    }
    /** The rest of a sequence when these conditions hold, and when they do not. */
    const past = (c, l, r) => ({ ...c, only: r.triggers ? (c.only ? new Set([...c.only].filter((id) => r.triggers.has(id))) : r.triggers) : c.only, conds: r.pure ? c.conds : [...c.conds, ...flat(l)] });
    const other = (c, l, r) => r.pure && r.triggers ? { ...c, only: new Set((c.only ? [...c.only] : W.triggers.map((t) => t.id)).filter((id) => !r.triggers.has(id))) } : { ...c, conds: [...c.conds, ...(list(l).length === 1 ? flat([{ condition: "not", conditions: list(l) }]) : [{ opaque: true }])] };

    const effect = (id, what, c, how) => {
      if (!what || !c.enabled) return;
      const same = W.effects.findIndex((e) => e.id === id && e.key === what[0] && e.scope === c.scope && !e.later); if (same >= 0 && !c.later) W.effects.splice(same, 1);
      W.effects.push({ id, key: what[0], value: what[1], how, only: c.only, conds: c.conds, later: c.later, scope: c.scope });
    };
    const remember = (v, c) => { if (isObj(v)) for (const k of Object.keys(v)) { const x = v[k], l = (isObj(x) ? Object.keys(x) : list(x)).filter((s) => typeof s === "string" && ID.test(s) && I.known(s)); if (l.length) c.vars[k] = l; else if (isTemplate(x)) { const t = readTemplate(x, I.known, c.vars); if (t.quoted.length && !t.dynamic) c.vars[k] = t.quoted; } } };

    function call(x, c) {
      const said = x.action ?? x.service ?? x.service_template, parts = {}, text = [];
      for (const d of [x.data, x.data_template]) if (isObj(d)) Object.assign(parts, d); else if (isTemplate(d)) text.push(d);
      let names = [String(said)];
      if (isTemplate(said)) { const t = readTemplate(said, I.known, c.vars); t.read.forEach((id) => name("reads", id, c, { sure: 1 })); names = [...String(said).matchAll(/['"\s}]([a-z_]+\.[a-z0-9_]+)(?=['"\s{]|$)/g)].map((m) => m[1]).filter((n) => !t.read.includes(n)); }
      const sure = names.length === 1 && !isTemplate(said), service = names[0] || "", d = domainOf(service), verb = service.slice(d.length + 1), how = sure ? service : null;
      if (sure && ID.test(service) && d !== "script") { let a = acts.get(service); if (!a) acts.set(service, a = new Map()); a.set(owner, c.enabled || !!a.get(owner)); }
      const reads = /^(get|list|search|query|fetch|export)_/.test(verb) || service === "homeassistant.update_entity", kind = reads ? "reads" : "controls";
      const accept = d === "homeassistant" || !d ? (id) => POWERED.has(domainOf(id)) : (id) => domainOf(id) === d || (I.reg.get(id) || {}).platform === d;
      const hit = new Set(), aim = (t) => target(t, kind, c, accept, how).forEach((id) => hit.add(id));
      if (x.entity_id !== undefined) aim({ entity_id: x.entity_id });
      if (x.target !== undefined) aim(x.target);
      const inData = Object.fromEntries(TARGETS.filter((k) => parts[k] !== undefined).map((k) => [k, parts[k]])), skip = new Set(Object.keys(inData));
      if (skip.size) aim(d === "notify" ? {} : inData);
      if (d === "script" && !/^(turn_on|turn_off|toggle|reload)$/.test(verb)) { name("controls", service, c, { how }); if (sure) effect(service, ["run", "script"], c, how); }
      else if (d === "scene" && (verb === "apply" || verb === "create")) {
        for (const id of Object.keys(isObj(parts.entities) ? parts.entities : {})) if (ID.test(id)) { name(verb === "apply" ? "controls" : "uses", id, c, { how }); if (verb === "apply") effect(id, doesState(id, parts.entities[id]), c, how); }
        if (verb === "create") { ids(parts.snapshot_entities, "reads", c).forEach((id) => name("reads", id, c)); skip.add("snapshot_entities"); if (typeof parts.scene_id === "string" && ID.test(`scene.${parts.scene_id}`)) { I.created.add(`scene.${parts.scene_id}`); tie("controls", `scene.${parts.scene_id}`, c, { how }); } }
        skip.add("entities");
      } else if (service === "group.set" && typeof parts.object_id === "string") { I.created.add(`group.${parts.object_id}`); tie("controls", `group.${parts.object_id}`, c, { how }); }
      if (sure) for (const id of hit) { const dd = domainOf(id); effect(id, verb === "turn_on" && (dd === "script" || dd === "scene") ? ["run", dd] : does(verb, parts), c, how); }
      if (!reads) for (const k of Object.keys(parts)) if (/_entity_id$/.test(k)) { skip.add(k); ids(parts[k], "controls", c).forEach((id) => name("controls", id, c, { how })); }
      scan(parts, c, skip); text.forEach((s) => template(s, "reads", c));
    }

    /** Runs through a sequence. Gives true when something in it waits, so that what comes after does not happen at once. */
    function sequence(l, c0) {
      let c = c0;
      list(l).forEach((x, i) => {
        const s = at(c, String(i), x); s.vars = c.vars;
        if (step(x, s, (n) => { c = { ...n, path: c0.path, enabled: c0.enabled }; })) c = { ...c, later: true };
      });
      return c.later && !c0.later;
    }
    function step(x, c, go) {
      const sub = (path, l, cc = c) => sequence(l, { ...cc, path: `${c.path}.${path}`, scope: `${c.path}.${path}`, vars: { ...c.vars } });
      if (typeof x === "string") { go(past(c, [x], condition(x, c))); return false; }
      if (!isObj(x)) return false;
      if (x.delay !== undefined) { scan(x.delay, c); return c.enabled; }
      if (x.wait_template !== undefined) { template(x.wait_template, "reads", c); scan(x.timeout, c); return c.enabled; }
      if (x.condition !== undefined || x.and !== undefined || x.or !== undefined || x.not !== undefined) { const r = condition(x, c); if (c.enabled) go(past(c, [x], r)); return false; }
      if (x.event !== undefined && x.action === undefined && x.service === undefined) { scan(x.event_data, c); scan(x.event_data_template, c); return false; }
      if (x.device_id !== undefined && x.action === undefined && x.service === undefined) {
        const how = x.domain && x.type ? `${x.domain}.${x.type}` : null, l = ids(x.entity_id, "controls", c); if (l.length) l.forEach((id) => { name("controls", id, c, { how }); effect(id, does(String(x.type), x), c, how); });
        if (typeof x.device_id === "string") { if (!l.length) device(x.device_id, "controls", c, how); else if (!I.has.device(x.device_id)) refer("device", x.device_id, owner, 2, c.enabled); }
        scan(x, c, words("device_id entity_id domain type")); return false;
      }
      if (x.scene !== undefined) { ids(x.scene, "controls", c).forEach((id) => { name("controls", id, c, { how: SCENE_ON }); effect(id, ["run", "scene"], c, SCENE_ON); }); return false; }
      if (x.repeat !== undefined) {
        const r = isObj(x.repeat) ? x.repeat : {}, cc = { ...c, vars: { ...c.vars } }, each = list(r.for_each).filter((s) => typeof s === "string" && ID.test(s));
        if (each.length) cc.vars["repeat.item"] = each; else scan(r.for_each, c);
        scan(r.count, c); conditions(list(r.while), at(c, "repeat.while")); conditions(list(r.until), at(c, "repeat.until"));
        return sequence(r.sequence, { ...cc, path: `${c.path}.repeat.sequence`, scope: `${c.path}.repeat.sequence`, conds: r.while ? [...c.conds, { opaque: true }] : c.conds });
      }
      if (x.choose !== undefined) {
        let rest = c, waits = false;
        list(x.choose).forEach((o, i) => { if (!isObj(o)) return; const l = list(newer(o, "conditions", "condition")), r = conditions(l, at(c, `choose.${i}`, o)); if (sub(`choose.${i}.sequence`, o.sequence, past(rest, l, r))) waits = true; rest = other(rest, l, r); });
        return sub("default", x.default, rest) || waits;
      }
      if (x.wait_for_trigger !== undefined) { list(x.wait_for_trigger).forEach((t, i) => trigger(t, at(c, `wait_for_trigger.${i}`, t), "reads")); scan(x.timeout, c); return c.enabled; }
      if (x.if !== undefined) { const r = conditions(list(x.if), at(c, "if")), a = sub("then", x.then, past(c, list(x.if), r)), b = sub("else", x.else, other(c, list(x.if), r)); return a || b; }
      if (x.action !== undefined || x.service !== undefined || x.service_template !== undefined) { call(x, c); return false; }
      if (x.variables !== undefined) { remember(x.variables, c); scan(x.variables, c); return false; }
      if (x.parallel !== undefined) return list(x.parallel).map((b, i) => sub(`parallel.${i}`, isObj(b) && b.sequence !== undefined && b.action === undefined ? b.sequence : [b])).some(Boolean);
      if (x.sequence !== undefined) return sub("sequence", x.sequence);
      scan(x, c, words("stop error")); return false;
    }

    const base = { path: "", enabled: true, vars: {}, only: null, conds: [], later: false, scope: "" };
    if (isObj(cfg.use_blueprint)) {   // Home Assistant hands out the filled-in blueprint. What is still not filled in could not be: the inputs are known, not what they are for.
      node.blueprint = node.blueprint || cfg.use_blueprint.path || null;
      const each = (x) => { if (isTemplate(x)) { const t = readTemplate(x, I.known); for (const id of [...t.read, ...t.quoted]) if (I.known(id)) tie("uses", id, { ...base, path: "use_blueprint.input" }, { known: false }); } else if (typeof x === "string") { if (ID.test(x) && (I.known(x) || DOMAINS.has(domainOf(x)))) { refer("entity", x, owner, 1, true); tie("uses", x, { ...base, path: "use_blueprint.input" }, { known: false }); } } else if (Array.isArray(x)) x.forEach(each); else if (isObj(x)) for (const k of Object.keys(x)) if (!/^(action|service|service_template)$/.test(k) || (/^script\./.test(x[k]) && I.known(x[k]))) each(x[k]); };
      each(cfg.use_blueprint.input);
    }
    for (const k of ["trigger_variables", "variables"]) if (cfg[k]) { remember(cfg[k], base); scan(cfg[k], { ...base, path: k }); }
    if (node.kind === "automation") {
      list(newer(cfg, "triggers", "trigger")).forEach((t, i) => trigger(t, at(base, `triggers.${i}`, t), "starts"));
      const l = list(newer(cfg, "conditions", "condition")), r = conditions(l, base);
      sequence(newer(cfg, "actions", "action"), { ...past(base, l, r), path: "actions", scope: "actions" });
      node.triggers = W.triggers.map(({ type, id, enabled }) => ({ type, id, enabled }));
    } else sequence(cfg.sequence, { ...base, path: "sequence", scope: "sequence" });
  }

  const configs = home.configs || {}, owners = new Set(Object.keys(configs));
  for (const id of [...Object.keys(I.states), ...I.reg.keys()]) if (/^(automation|script)\./.test(id)) owners.add(id);
  for (const id of owners) {
    const n = nodeOf(id), s = I.states[id], at = (s && s.attributes) || {}, cfg = configs[id], W = { triggers: [], effects: [] };
    n.on = n.kind === "automation" ? (s ? s.state === "on" : false) : null; n.lastTriggered = at.last_triggered || null; n.editId = at.id || (I.reg.get(id) || {}).unique_id || null; n.blueprint = (home.blueprints || {})[id] || null; n.read = isObj(cfg);
    work.set(id, W);
    if (n.disabled && !n.read) continue;
    // A name that Home Assistant only remembers, with nothing behind it, never runs: it is told among what is broken, and nothing is missing here. While it starts, everything looks like that.
    if (!n.read && at.restored && !home.starting) { left.push(id); continue; }
    if (!n.read) { unread.push(id); continue; }
    try { walk(id, cfg, W); } catch (e) { failed.push(id); }   // odd settings must not take the whole map down; what was found until then stays
  }
  for (const id of Object.keys(I.states)) {
    if (domainOf(id) !== "scene") continue;
    const cfg = (home.scenes || {})[id], own = isObj(cfg) && isObj(cfg.entities) ? cfg.entities : null, at = I.states[id].attributes || {}, W = { triggers: [], effects: [] };
    const l = own ? Object.keys(own) : list(at.entity_id); nodeOf(id).editId = at.id || null; work.set(id, W);
    for (const e of l) if (ID.test(e)) { nodeOf(e); refer("entity", e, id, 2, true); edge(id, e, "controls", id, { path: own ? `entities.${e}` : "" }); const w = own && doesState(e, own[e]); if (w) W.effects.push({ id: e, key: w[0], value: w[1], how: SCENE_ON, only: null, conds: [], later: false, scope: "" }); }
  }
  // A group passes a command on to its members; a group of sensors listens to them. Members bring in new groups, so go on until nothing is new.
  const seen = new Set(), queue = [...byId.keys()];
  for (const id of Object.keys(I.states)) if (I.members(id).some((m) => byId.has(m) && HELPERS.has(domainOf(m)))) queue.push(id);
  while (queue.length) {
    const id = queue.pop(); if (seen.has(id) || !ID.test(id)) continue; seen.add(id);
    const m = I.members(id); if (!m.length) continue;
    nodeOf(id).group = true; const down = POWERED.has(domainOf(id));
    for (const x of m) if (ID.test(x)) { nodeOf(x); refer("entity", x, id, 2, true); if (down) edge(id, x, "controls", id, { via: { kind: "group", id } }); else edge(x, id, "reads", id, { via: { kind: "group", id } }); queue.push(x); }
  }
  for (const n of [...Object.keys(I.states), ...I.reg.keys()]) if (HELPERS.has(domainOf(n)) || (I.reg.has(n) && DERIVED.has(I.reg.get(n).platform) && n in I.states && !I.members(n).length)) nodeOf(n);
  for (const n of byId.values()) { if (n.exists === false && I.created.has(n.id)) n.exists = n.made = true; n.links = 0; }
  const near = new Map(); for (const e of edges.values()) { (near.get(e.from) || near.set(e.from, new Set()).get(e.from)).add(e.to); (near.get(e.to) || near.set(e.to, new Set()).get(e.to)).add(e.from); }
  for (const [id, s] of near) byId.get(id).links = s.size;
  const E = [...edges.values()];
  for (const n of byId.values()) if (work.has(n.id)) n.areas = [...new Set(E.length ? [...(near.get(n.id) || [])].map((id) => byId.get(id)).filter((x) => edges.has(`${n.id}|${x.id}|controls`)).map((x) => x.area).filter(Boolean) : [])];
  const graph = { nodes: [...byId.values()], edges: E, byId, coverage: { automations: [...byId.values()].filter((n) => n.kind === "automation" && !left.includes(n.id)).length, unread, failed, left, unknown: E.filter((e) => !e.known).length, dashboards: home.dashboards ? home.dashboards.length : null, actions: !!home.services, partial: list(home.partial) } };
  WORK.set(graph, { I, home, work, refs, acts, empty, edges }); return graph;
}

/* ---------- conditions that cannot both hold ---------- */
function flat(l, neg = false) {
  return list(l).flatMap((x) => {
    if (isObj(x) && x.enabled === false) return [];
    if (isObj(x) && isTemplate(x.condition)) x = x.condition;
    const type = isObj(x) && (Array.isArray(x.condition) ? "and" : x.condition || ["and", "or", "not"].find((k) => x[k] !== undefined)), kids = isObj(x) && list(Array.isArray(x.condition) ? x.condition : x.conditions !== undefined ? x.conditions : x[type]);
    if (type === "trigger") return [];
    if (type === "and" && (!neg || kids.length === 1)) return flat(kids, neg);
    if (type === "not" && (!neg || kids.length === 1)) return flat(kids, !neg);
    return [{ c: x, neg, sig: canon(type === "template" ? x.value_template : x) }];
  });
}
const clock = (v, none) => { if (v == null) return none; const m = /^(\d{1,2}):(\d\d)(?::(\d\d))?$/.exec(v); return m ? m[1] * 3600 + m[2] * 60 + +(m[3] || 0) : NaN; };
const num = (v, none) => v == null ? none : typeof v === "number" || /^-?[\d.]+$/.test(v) ? +v : NaN;
const apart = (a, b) => !a.some((x) => b.includes(x)), strs = (x) => list(x).map(String);
function exclude(a, b) {
  if (a.opaque || b.opaque) return false;
  if (a.sig === b.sig) return a.neg !== b.neg;
  if (a.neg || b.neg || !isObj(a.c) || !isObj(b.c) || a.c.condition !== b.c.condition) return false;
  const p = a.c, q = b.c, shared = !apart(strs(p.entity_id), strs(q.entity_id)) && (p.attribute || "") === (q.attribute || "");
  if (p.condition === "state") return shared && ![p, q].some((x) => x.match === "any" && list(x.entity_id).length > 1) && p.state != null && q.state != null && ![...strs(p.state), ...strs(q.state)].some((s) => ID.test(s)) && apart(strs(p.state), strs(q.state));
  if (p.condition === "numeric_state") return shared && !p.value_template && !q.value_template && (num(p.above, -Infinity) >= num(q.below, Infinity) || num(q.above, -Infinity) >= num(p.below, Infinity));
  if (p.condition === "time") {
    if (p.weekday && q.weekday && apart(strs(p.weekday), strs(q.weekday))) return true;
    const w = [p, q].map((x) => { const s = clock(x.after, 0), e = clock(x.before, 86400); return s < e ? [[s, e]] : s >= e ? [[s, 86400], [0, e]] : null; });
    return !!(w[0] && w[1]) && !w[0].some(([s, e]) => w[1].some(([u, v]) => s < v && u < e));
  }
  if (p.condition === "sun") {
    if (p.after_offset || p.before_offset || q.after_offset || q.before_offset) return false;
    const k = (x) => `${x.after || ""}/${x.before || ""}`, both = [k(p), k(q)].sort().join(" ");
    return both === "/sunset sunset/" || both === "/sunrise sunrise/" || both === "sunrise/sunset sunset/sunrise";
  }
  return false;
}

/* ---------- the same event ---------- */
/** Keys that two triggers share when one event can start both, with what must be compared after that. */
function events(t) {
  const r = t.raw, o = { ...(isObj(r.options) ? r.options : {}), ...r }, wait = canon(o.for ?? "");
  if (t.type === "state") return t.on.map((id) => ({ key: `state|${id}|${o.attribute || ""}`, id, to: o.to, from: o.from, notTo: o.not_to, wait }));
  if (t.type === "time") return list(o.at).map((x) => ({ key: `time|${typeof x === "string" && !isNaN(clock(x, NaN)) ? clock(x) : canon(x)}`, days: o.weekday, wait }));
  const { id, alias, target, entity_id, platform, trigger, options, ...rest } = { ...r, ...(isObj(r.options) ? r.options : {}) }, tail = `${t.type}|${canon(rest)}`;
  return t.on.length ? t.on.map((e) => ({ key: `${tail}|${e}`, id: e, wait })) : [{ key: tail, wait }];
}
function sameEvent(a, b) {
  if (a.wait !== b.wait) return false;
  if (a.days && b.days && apart(strs(a.days), strs(b.days))) return false;
  if (a.to != null && b.to != null && apart(strs(a.to), strs(b.to))) return false;
  if (a.from != null && b.from != null && apart(strs(a.from), strs(b.from))) return false;
  return ![[a, b], [b, a]].some(([p, q]) => p.to != null && q.notTo != null && strs(p.to).every((s) => strs(q.notTo).includes(s)));
}
const opposite = (a, b) => a.key === b.key && (a.value === "toggle" || b.value === "toggle" || String(a.value) !== String(b.value));

/** What an automation does at once, also through the scripts, scenes and groups it uses. */
function reach(D, owner) {
  const out = new Map();
  const add = (e, up, through, seen) => {
    if (e.later) return;
    const only = up ? up.only : e.only, conds = up ? [...up.conds, ...e.conds] : e.conds;
    if (e.key === "run" && (e.value === "script" || e.value === "scene")) { if (seen.includes(e.id)) return; const W = D.work.get(e.id); if (W) for (const x of W.effects) add(x, { only, conds }, [...through, e.id], [...seen, e.id]); return; }
    push(out, e.id, { ...e, only, conds, through });
    if (!seen.includes(e.id)) for (const m of D.I.members(e.id)) add({ ...e, id: m }, { only, conds: up ? up.conds : [] }, [...through, e.id], [...seen, e.id]);
  };
  for (const e of D.work.get(owner).effects) add(e, null, [], [owner]);
  return out;
}

function conflicts(graph, D) {
  const by = new Map(), out = [], done = new Map(), reached = new Map(), told = new Map();
  for (const n of graph.nodes) if (n.kind === "automation" && n.on) for (const t of D.work.get(n.id).triggers) if (t.enabled) for (const e of events(t)) push(by, e.key, { ...e, owner: n.id, trigger: t.id, type: t.type });
  const reachOf = (id) => { let r = reached.get(id); if (!r) reached.set(id, r = reach(D, id)); return r; };
  for (const l of by.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const a = l[i], b = l[j]; if (a.owner === b.owner || !sameEvent(a, b)) continue;
    let A = reachOf(a.owner), B = reachOf(b.owner), x = a, y = b, f = null, pc, qc, never; if (A.size > B.size) { [A, B] = [B, A]; [x, y] = [b, a]; }
    for (const [id, l1] of A) for (const p of B.has(id) ? l1 : []) for (const q of B.get(id)) {
      if (!opposite(p, q) || (p.only && !p.only.has(x.trigger)) || (q.only && !q.only.has(y.trigger))) continue;
      if (p.conds !== pc || q.conds !== qc) { pc = p.conds; qc = q.conds; never = pc.some((c) => qc.some((d) => exclude(c, d))); }   // a whole room shares its conditions
      if (never) continue;
      const sure = p.conds.length && q.conds.length ? 0 : p.conds.length || q.conds.length ? 1 : 2;
      if (!f) { const nodes = [x.owner, y.owner].sort(), pair = nodes.join("|"); f = done.get(pair); if (!f) { done.set(pair, f = { type: "conflict", level: "check", sure: 0, node: nodes[0], nodes, things: [] }); out.push(f); told.set(f, new Map()); } }
      f.sure = Math.max(f.sure, sure);
      const side = (e, w) => ({ by: w.owner, does: e.how, key: e.key, value: e.value, through: e.through });
      const key = `${id}|${p.key}`, old = told.get(f).get(key); if (old && SURE.indexOf(old.sure) >= sure) continue;
      const thing = { id, key: p.key, event: { type: x.type, id: x.id || null }, sure: SURE[sure], sides: [side(p, x), side(q, y)] };
      if (old) Object.assign(old, thing); else { f.things.push(thing); told.get(f).set(key, thing); }
    }
  }
  return out;
}

/* ---------- the findings ---------- */
const DAY = 864e5;
export function findProblems(graph) {
  const D = WORK.get(graph); if (!D) return [];
  const { I, home, refs, acts, empty, edges } = D, out = [], partial = new Set(graph.coverage.partial), add = (type, level, sure, node, more = {}) => out.push({ type, level, sure, node, nodes: [node], ...more });
  for (const n of graph.nodes) {
    if (n.kind !== "automation" && n.kind !== "script") continue;
    const s = I.states[n.id], cfg = (home.configs || {})[n.id];
    if (n.disabled) { if (n.kind === "automation") add("off", "info", 2, n.id, { why: "disabled" }); continue; }
    if (!s || (s.attributes && s.attributes.restored)) { add("invalid", "broken", s ? 2 : 1, n.id, { why: "not-loaded" }); continue; }
    if (s.state === "unavailable") { add("invalid", "broken", 2, n.id, { why: isObj(cfg) && isObj(cfg.use_blueprint) ? "blueprint" : "refused" }); continue; }
    if (n.read && n.kind === "automation" && ["trigger", "condition", "action"].some((k) => cfg[k] !== undefined && cfg[`${k}s`] !== undefined)) { add("invalid", "broken", 2, n.id, { why: "both-words" }); continue; }
    if (n.kind !== "automation") continue;
    if (!n.on) { const by = graph.edges.filter((e) => e.to === n.id && e.kind === "controls" && e.how.some((h) => /turn_o|toggle/.test(h))).map((e) => e.from); add("off", "info", 2, n.id, { why: by.length ? "switched" : "off", by }); continue; }
    if (!n.lastTriggered) { const born = (I.reg.get(n.id) || {}).created_at, days = born && home.now ? Math.floor((home.now - born * 1000) / DAY) : null; add("never", "check", days != null && days < 7 ? 0 : 1, n.id, { days }); }
  }
  const lost = (r, why, sure) => {
    const l = [...r.owners], live = l.some(([, o]) => o.enabled); if (!l.length) return;
    out.push({ type: "missing", level: live ? "broken" : "info", sure: Math.min(sure, Math.max(...l.map(([, o]) => o.sure))), node: l[0][0], nodes: l.map(([id]) => id), what: r.what, id: r.id, why });
  };
  for (const r of refs.values()) {
    if (r.what !== "entity") { if (!partial.has(r.what)) lost(r, "gone", 2); continue; }
    const e = I.reg.get(r.id), s = I.states[r.id];
    if (s) { if (s.attributes && s.attributes.restored && !/^(automation|script)\./.test(r.id)) lost(r, "not-loaded", 1); continue; }
    if (I.created.has(r.id)) continue;
    if (e) { if (!/^(automation|script)\./.test(r.id) || e.disabled_by) lost(r, e.disabled_by ? "disabled" : "not-loaded", e.disabled_by ? 2 : 1); } else lost(r, "gone", partial.has("entity") ? 0 : 2);
  }
  if (home.services) for (const [id, own] of acts) { const d = domainOf(id); if (!(home.services[d] && home.services[d][id.slice(d.length + 1)])) lost({ what: "action", id, owners: new Map([...own].map(([o, enabled]) => [o, { sure: 2, enabled }])) }, "gone", 2); }
  const none = new Map(); for (const e of empty) if (e.enabled) { const k = `${e.owner}|${e.what}|${e.id}|${e.how}`; if (!none.has(k)) { none.set(k, 1); add("empty", "check", 1, e.owner, { what: e.what, id: e.id, does: e.how }); } }

  // Written anywhere at all, even where this module does not know what it means: then it is not called unused.
  const text = JSON.stringify([home.configs || {}, home.scenes || {}, home.dashboards || []]), said = new Set(text.match(/[a-z0-9_]+\.[a-z0-9_]+/g) || []), blind = graph.coverage.unread.length || graph.coverage.failed.length || graph.coverage.unknown || !home.dashboards;
  const tied = new Set(); for (const e of edges.values()) { tied.add(e.from); tied.add(e.to); }
  for (const n of graph.nodes) {
    if (n.kind !== "helper" || n.disabled || tied.has(n.id) || said.has(n.id)) continue;
    const own = HELPERS.has(n.domain); if (!own && !home.dashboards) continue;
    add("unused", "info", own && !blind ? 1 : 0, n.id);
  }
  out.push(...conflicts(graph, D));
  for (const f of out) f.sure = SURE[f.sure];
  return out.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || SURE.indexOf(b.sure) - SURE.indexOf(a.sure) || a.type.localeCompare(b.type) || a.node.localeCompare(b.node));
}

/* ---------- a part of the map ---------- */
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** want: { area, search, focus: id or ids, kinds: ["automation", ...], hub: most links a node may have (20; 0 = no limit) }. Without a wish: everything. */
export function filterGraph(graph, want = {}) {
  const { byId } = graph, hub = want.hub === undefined ? 20 : want.hub, D = WORK.get(graph), areas = D ? D.I.area : new Map();
  const near = new Map(); for (const e of graph.edges) { push(near, e.from, e); push(near, e.to, e); }
  const terms = fold(want.search).split(/\s+/).filter(Boolean), focus = want.focus ? new Set(list(want.focus)) : null, asked = !!(want.area || terms.length || focus);
  const place = (n) => { const a = areas.get(n.area); return a ? a.name : ""; };
  const seeds = new Set(graph.nodes.filter((n) => n.kind !== "unknown" && (!want.area || n.area === want.area || (n.areas || []).includes(want.area)) && (!focus || focus.has(n.id)) && (!terms.length || terms.every((w) => fold(`${n.name} ${n.id} ${place(n)}`).includes(w)))).map((n) => n.id));
  const big = (id) => hub > 0 && byId.get(id).links > hub && !(asked && seeds.has(id) && !want.area);
  const keep = new Set(seeds), passes = (n) => ["script", "scene"].includes(n.kind) || n.group, runs = (n) => n.kind === "automation" || passes(n);
  if (asked) {
    // Upwards from what was asked for: a lamp in a scene in a script leads to the automation that starts it. Downwards the same way.
    for (const up of [true, false]) { const go = [...seeds], seen = new Set(go); while (go.length) { const id = go.pop(); if (!seeds.has(id) && big(id)) continue; for (const e of near.get(id) || []) { const o = up ? e.from : e.to; if (o === id || seen.has(o)) continue; seen.add(o); keep.add(o); if (passes(byId.get(o))) go.push(o); } } }
    // An automation without what starts it says nothing: its nearest links come along.
    for (const id of [...keep]) if (runs(byId.get(id)) && !(big(id) && !seeds.has(id))) for (const e of near.get(id) || []) if (e.owner === id) { keep.add(e.from); keep.add(e.to); }
  }
  const kinds = want.kinds ? new Set(want.kinds) : null, hubs = [], shown = new Set();
  for (const id of keep) { const n = byId.get(id); if (kinds && !kinds.has(n.kind)) continue; if (big(id)) hubs.push({ id, links: n.links }); else shown.add(id); }
  const hidden = new Set(hubs.map((h) => h.id)), edges = graph.edges.filter((e) => shown.has(e.from) && shown.has(e.to)), tied = new Set(edges.flatMap((e) => [e.from, e.to])), toHub = new Map();
  for (const h of hidden) for (const e of near.get(h) || []) { const o = e.from === h ? e.to : e.from; if (shown.has(o)) push(toHub, o, h); }
  const nodes = [...shown].filter((id) => tied.has(id) || (asked && seeds.has(id)) || work(byId.get(id))).map((id) => ({ ...byId.get(id), asked: asked && seeds.has(id), hubs: [...new Set(toHub.get(id) || [])] }));
  return { nodes, edges, byId: new Map(nodes.map((n) => [n.id, n])), hubs: hubs.sort((a, b) => b.links - a.links), found: asked ? seeds.size : graph.nodes.length };
}
const work = (n) => ["automation", "script", "scene", "helper"].includes(n.kind);

/* ---------- an answer in words ---------- */
/** Things by name or id, also those no automation touches: best match first. */
export function findThings(home, graph, text, max = 8) {
  const terms = fold(text).split(/\s+/).filter(Boolean); if (!terms.length) return { list: [], all: 0 };
  const D = WORK.get(graph), out = [], areas = D ? D.I.area : new Map(), whole = terms.join(" ");
  const look = (id, name, area, known) => {
    const n = fold(name), a = areas.get(area), all = `${n} ${id} ${fold(a && a.name)}`; if (!terms.every((w) => all.includes(w))) return;
    out.push({ id, name, area: a ? a.name : "", rank: (n === whole ? 0 : n.startsWith(whole) ? 1 : terms.every((w) => n.includes(w)) ? 2 : 3) + (known ? 0 : 4) });
  };
  for (const n of graph.nodes) if (n.kind !== "unknown") look(n.id, n.name, n.area, true);
  for (const [id, s] of Object.entries(home.states || {})) if (!graph.byId.has(id)) look(id, (s.attributes || {}).friendly_name || id, D ? D.I.areaOf(id) : null, false);
  out.sort((a, b) => a.rank - b.rank || byName(a.name, b.name) || a.id.localeCompare(b.id));
  return { list: out.slice(0, max), all: out.length };
}

const inOrder = (a, b) => { const p = String(a || "").split("."), q = String(b || "").split("."); for (let i = 0; i < Math.max(p.length, q.length); i++) { if (p[i] === q[i]) continue; if (p[i] === undefined) return -1; if (q[i] === undefined) return 1; const d = p[i] - q[i]; return Number.isNaN(d) ? (p[i] < q[i] ? -1 : 1) : d; } return 0; };
const first = (e) => [...e.paths].sort(inOrder)[0] || "";
/** One automation, script or scene: { starts, reads, does, uses }, each in the order it is written. does: one entry per action, with everything it is for. */
export function explain(graph, id) {
  const D = WORK.get(graph), W = D && D.work.get(id), mine = graph.edges.filter((e) => e.owner === id && (e.from === id || e.to === id));
  const starts = (W ? W.triggers : []).map((t) => {
    const o = { ...(isObj(t.raw.options) ? t.raw.options : {}), ...t.raw };
    return { type: t.type, enabled: t.enabled, on: mine.filter((e) => e.kind === "starts" && e.paths.some((p) => p === t.path)).map((e) => e.from), to: o.to, from: o.from, above: o.above, below: o.below, at: o.at, event: o.event, eventType: o.event_type, offset: o.offset, for: o.for, topic: o.topic, does: o.type };
  });
  const does = new Map();
  for (const e of mine.filter((x) => x.from === id && x.kind === "controls").sort((a, b) => inOrder(first(a), first(b)))) for (const how of e.how.length ? e.how : [null]) {
    const k = `${how}|${e.enabled}`; let d = does.get(k); if (!d) does.set(k, d = { how, enabled: e.enabled, ids: [], via: [] });
    d.ids.push(e.to); for (const v of e.via) if (!d.via.some((x) => x.kind === v.kind && x.id === v.id)) d.via.push(v);
  }
  const side = (kind) => mine.filter((e) => e.to === id && e.kind === kind).sort((a, b) => inOrder(first(a), first(b))).map((e) => ({ id: e.from, enabled: e.enabled }));
  return { starts, reads: side("reads"), uses: mine.filter((e) => e.kind === "uses").map((e) => ({ id: e.from === id ? e.to : e.from, enabled: e.enabled })), does: [...does.values()] };
}

/** What is around one thing or one room: { controls, starts, reads } with [{ id, via }] and hubs, what was left out because it is tied to almost everything.
    via: the scripts, scenes and groups an order passes on its way. Each automation is in one list only, the first that fits. */
export function around(graph, want) {
  const view = filterGraph(graph, want), out = { controls: [], starts: [], reads: [], hubs: view.hubs, view }, taken = new Set(), into = new Map(), from = new Map();
  for (const e of view.edges) { push(into, e.to, e); push(from, e.from, e); }
  const seeds = view.nodes.filter((n) => n.asked).map((n) => n.id), node = (id) => view.byId.get(id), runs = (n) => ["automation", "script", "scene"].includes(n.kind), passed = new Set(), found = new Map();
  const add = (l, id, via) => { if (!taken.has(id)) { taken.add(id); l.push({ id, via }); } };
  if (want.area) for (const id of seeds) { const n = node(id); if (n.kind === "automation" && (n.areas || []).includes(want.area)) found.set(id, []); }
  const go = seeds.map((id) => [id, []]), seen = new Set(seeds);
  while (go.length) {   // nearest first, so that via is the shortest way
    const [id, via] = go.shift();
    for (const e of into.get(id) || []) {
      const n = node(e.from); if (e.kind !== "controls" || !n) continue;
      if (runs(n) && !found.has(n.id) && !(want.focus && seeds.includes(n.id))) { found.set(n.id, via); via.forEach((v) => passed.add(v)); }
      if (n.kind !== "automation" && !seen.has(n.id)) { seen.add(n.id); go.push([n.id, [n.id, ...via]]); }
    }
  }
  for (const [id, via] of found) if (node(id).kind === "automation" || !passed.has(id)) add(out.controls, id, via);
  const ahead = [...seeds], met = new Set(seeds);
  for (const kind of ["starts", "reads"]) {
    const go2 = kind === "starts" ? ahead : [...met];
    while (go2.length) for (const e of from.get(go2.shift()) || []) {
      const n = node(e.to); if (!n) continue;
      if (n.group && e.kind === "reads" && !met.has(n.id)) { met.add(n.id); go2.push(n.id); }
      if (runs(n) && !seeds.includes(n.id) && (e.kind === kind || (kind === "reads" && e.kind === "uses"))) add(out[kind], n.id, []);
    }
  }
  const late = (x) => Date.parse(node(x.id).lastTriggered || 0) || 0; for (const k of ["controls", "starts", "reads"]) out[k].sort((a, b) => late(b) - late(a) || byName(node(a.id).name, node(b.id).name));
  return out;
}

// An order that can only do the other thing did not do this one: what turned the lamp off did not turn it on.
const OTHER = { on: /turn_off$/, off: /turn_on$/, open: /close/, closed: /open/, locked: /unlock$|open$/, unlocked: /\block$/ };
function couldHave(graph, runner, id, state) {
  const own = graph.edges.filter((e) => e.owner === runner.id && e.from === runner.id && e.to === id && e.kind === "controls"), not = OTHER[state];
  if (runner.via.length || !own.length) return true;   // through a script or a scene: not known what it asks for
  return own.some((e) => e.enabled && (!not || !e.how.length || e.how.some((h) => !not.test(h))));
}
/** Who changed it last. Home Assistant marks a change with the run that made it (context): then it is certain. Otherwise only the time can tell.
    { at, state, by: id | null, user: id | null, sure } or null when it has no state. others: more that ran at the same moment, so that nobody can say which. */
export function lastChange(home, graph, id) {
  const s = (home.states || {})[id]; if (!s || !s.last_changed) return null;
  const at = Date.parse(s.last_changed), out = { at, state: s.state, by: null, user: null, sure: null }, c = s.context || {}, fresh = !s.last_updated || Math.abs(Date.parse(s.last_updated) - at) < 1500;
  if (Number.isNaN(at)) return null;
  const ctx = (n) => ((home.states[n.id] || {}).context || {}).id, runners = graph.nodes.filter((n) => n.id !== id && ["automation", "script", "scene"].includes(n.kind)), order = ["automation", "script", "scene"];
  if (fresh && c.id) {   // a later change of brightness has its own mark, which says nothing about who turned it on
    const by = runners.filter((n) => ctx(n) && (ctx(n) === c.id || ctx(n) === c.parent_id)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))[0];
    if (by) return { ...out, by: by.id, sure: "certain" };
    if (c.user_id) return { ...out, user: c.user_id, sure: "certain" };
  }
  const near = [];
  for (const x of around(graph, { focus: id, hub: 0 }).controls) { const d = at - Date.parse(ranAt(home, graph.byId.get(x.id)) || ""); if (d >= -1000 && d < 10e3 && couldHave(graph, x, id, s.state)) near.push([d, x.id]); }
  near.sort((a, b) => a[0] - b[0]);
  return near.length ? { ...out, by: near[0][1], sure: "possible", ...(near.length > 1 ? { others: near.slice(1).map((x) => x[1]) } : {}) } : out;
}
const ranAt = (home, n) => { const s = (home.states || {})[n.id]; return s && s.attributes && s.attributes.last_triggered !== undefined ? s.attributes.last_triggered : n.lastTriggered; };

/** Could the run have asked for this state? Asked about the thing and about the groups it is in: an automation that only turns the group off did not light the lamp. */
export function mayHave(graph, by, id, state) {
  const groups = graph.edges.filter((e) => e.to === id && e.kind === "controls" && (graph.byId.get(e.from) || {}).group).map((e) => e.from), own = [id, ...groups].filter((x) => graph.edges.some((e) => e.owner === by && e.from === by && e.to === x && e.kind === "controls"));
  return !own.length || own.some((x) => couldHave(graph, { id: by, via: [] }, x, state));
}
/** The sensor, the door or the button that started the automation: { id, state, at }, or null when that is not certain. Never guessed from the time.
    Home Assistant gives a run a mark of its own, with the mark of what started it as the parent (components/automation/entity.py), and what the run changes gets the mark of the run. A clock, a press on Run and a restart leave no such parent.
    by: the automation that did it; mark: the context of what it changed; seen: Map of mark -> [{ id, state, at }] for the marks that have been replaced since. */
export function startedBy(home, graph, by, mark, seen = null) {
  const S = home.states || {}, run = (S[by] || {}).context || {}, parent = mark && (run.id && run.id === mark.parent_id ? run.parent_id : mark.parent_id); if (!parent) return null;
  const had = (id) => { const s = S[id]; return s && s.context && s.context.id === parent ? { id, state: s.state, at: Date.parse(s.last_updated || s.last_changed) } : ((seen && seen.get(parent)) || []).find((x) => x.id === id) || null; };
  // A group of sensors has the mark of the sensor in it that noticed something: then it is that sensor.
  const real = (x, met) => { const m = (graph.byId.get(x.id) || {}).group || ((S[x.id] || {}).attributes || {}).entity_id ? list(((S[x.id] || {}).attributes || {}).entity_id).filter((i) => !met.includes(i)).map(had).filter(Boolean) : []; return m.length === 1 ? real(m[0], [...met, x.id]) : x; };
  const from = new Set(graph.edges.filter((e) => e.kind === "starts" && e.to === by && e.enabled).map((e) => e.from)), hits = new Map([...from].map(had).filter(Boolean).map((x) => real(x, [x.id])).map((x) => [x.id, x]));
  return hits.size === 1 ? [...hits.values()][0] : null;
}

/* ---------- one reading for several questions ---------- */
const READ = new WeakMap(), KEEP_MS = 10 * 60e3, homeOf = (hass) => hass.connection || hass.callWS;
const works = (states) => Object.keys(states || {}).filter((id) => /^(automation|script|scene)\./.test(id)).sort().join();
/** Remembers what readHome gave, until an automation comes or goes, or ten minutes: an automation that is changed keeps its name. A reading with holes is not kept. */
export function keepReading(hass, home, graph) { if (home.partial.length) READ.delete(homeOf(hass)); else READ.set(homeOf(hass), { home, graph, works: works(home.states) }); }
/** The remembered reading with the states of now, or null: { home, graph }. */
export function keptReading(hass, now = Date.now()) {
  const r = hass && homeOf(hass) && READ.get(homeOf(hass)); if (!r || !hass.user || !hass.user.is_admin || now - (r.home.readAt || r.home.now) > KEEP_MS || r.works !== works(hass.states)) return null;
  r.home = { ...r.home, states: hass.states, now, readAt: r.home.readAt || r.home.now };
  for (const n of r.graph.nodes) { const s = hass.states[n.id]; if (!s) continue; n.state = s.state; if (n.kind === "automation" || n.kind === "script") n.lastTriggered = (s.attributes || {}).last_triggered || null; if (n.kind === "automation") n.on = s.state === "on"; }
  return { home: r.home, graph: r.graph };
}

/* ---------- fetching ---------- */
const LIMIT = 15e3, AT_ONCE = 12;
/** Everything buildGraph needs, or { why: "admin" | "closed" | "stopped" }. Pass the live hass, not the one of the time travel. Only questions are sent. */
export async function readHome(hass, { progress, alive = () => true, now = Date.now() } = {}) {
  if (!hass || typeof hass.callWS !== "function" || !hass.states) return { why: "closed" };
  if (!hass.user || !hass.user.is_admin) return { why: "admin" };
  const wait = (p) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error("timeout")), LIMIT); })]).finally(() => clearTimeout(t)); };
  const ask = (msg) => wait(hass.callWS(msg)), partial = [];
  const part = async (what, type, spare) => { try { return await ask({ type }); } catch (e) { partial.push(what); return spare; } };
  const [entities, devices, areas, labels, floors] = await Promise.all([part("entity", "config/entity_registry/list", values(hass.entities)), part("device", "config/device_registry/list", values(hass.devices)), part("area", "config/area_registry/list", values(hass.areas)), part("label", "config/label_registry/list", null), part("floor", "config/floor_registry/list", null)]);
  const home = { states: hass.states, entities, devices, areas, labels, floors, services: hass.services || null, configs: {}, scenes: {}, blueprints: {}, dashboards: null, partial, now, starting: !!(hass.config && hass.config.state && hass.config.state !== "RUNNING") }, jobs = [];
  for (const id of Object.keys(hass.states)) {
    const d = domainOf(id), at = hass.states[id].attributes || {};
    if (d === "automation" || d === "script") jobs.push(async () => { home.configs[id] = ((await ask({ type: `${d}/config`, entity_id: id })) || {}).config || null; });
    else if (d === "scene" && at.id && hass.callApi) jobs.push(async () => { home.scenes[id] = await wait(hass.callApi("GET", `config/scene/config/${encodeURIComponent(at.id)}`)); });   // a scene from a file has no such settings: its members are in its state
  }
  for (const d of ["automation", "script"]) jobs.push(async () => { const all = await ask({ type: "blueprint/list", domain: d }); await Promise.all(Object.keys(all || {}).map(async (path) => { const r = await ask({ type: "search/related", item_type: `${d}_blueprint`, item_id: path }); for (const id of (r && r[d]) || []) home.blueprints[id] = path; })); });
  jobs.push(async () => { const l = await ask({ type: "lovelace/dashboards/list" }), got = await Promise.all([null, ...l.map((x) => x.url_path)].map((p) => ask({ type: "lovelace/config", url_path: p, force: false }).catch(() => null))); home.dashboards = got.filter(Boolean); });
  let next = 0, done = 0;
  const line = async () => { while (next < jobs.length && alive()) { const j = jobs[next++]; try { await j(); } catch (e) { /* what could not be read shows in coverage */ } done++; if (progress) progress(done, jobs.length); } };
  await Promise.all(Array.from({ length: AT_ONCE }, line));
  return alive() ? home : { why: "stopped" };
}
