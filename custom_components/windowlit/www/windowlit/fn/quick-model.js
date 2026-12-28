let known = "";   // an entity there was last time: asked for every drawing, and to list thousands of states is slow
export function statusProblem(h) {
  if (h?.connected === false || h?.connection?.connected === false)
    return "Connection lost. Check Home Assistant and reconnect to refresh the controls.";
  if (!h?.states || typeof h.states !== "object" || Array.isArray(h.states))
    return "Waiting for Home Assistant. Reload the dashboard if this continues.";
  if (known && Object.hasOwn(h.states, known)) return "";
  for (const id in h.states) if (Object.hasOwn(h.states, id)) { known = id; return ""; }
  return h.user?.is_admin
    ? "No entities found. Add a device in Settings, then reload the dashboard."
    : "No entities are visible. Ask an administrator to check your access.";
}

// These can be "unknown" and still work: unused scenes and buttons, and lights that have not reported yet.
const USABLE_UNKNOWN = /^(light|scene|script|button|input_button)\./;
export function canControl(h, id) {
  const state = h?.states?.[id]?.state;
  return h?.connected !== false && h?.connection?.connected !== false &&
    typeof state === "string" && !!state.trim() && state !== "unavailable" && (state !== "unknown" || USABLE_UNKNOWN.test(id));
}
const validEntity = x => typeof x?.entity === "string" && /^[a-z0-9_]+\.[a-z0-9_]+$/.test(x.entity);


export const LAYOUTS = ["auto", "below", "right", "left", "band", "image_only", "status_only"];
export const SECTIONS = ["status", "weather", "scenes", "actions", "footer"];
export const ASK = { home: "atHome", secure: "sakert", needs: "need" };
// red is for what cannot wait: an open or unlocked door, an alarm. A flat battery is worth knowing and gets a calm strip.
export const calm = (bl) => bl.length > 0 && bl.every((s) => s.minor && s.level !== "alarm");

// What lies on top of the picture of the house. Everything shows until it is listed under image.hide ("all" hides the lot).
export const ON_PICTURE = ["open_3d", "view_buttons", "lamp_button", "names_button", "zoom_buttons", "lamp_dots", "room_signs", "motion_dots", "temperatures", "latest_event", "people", "climate", "warnings", "car"];
// What was added later is chosen instead, under image.also: a card that was saved before looks as it did. Only in the plan.
export const IN_PLAN = ["machines", "meter", "power_lines"];
export const onlyHouse = (im) => Object.assign(im, { hide: [...ON_PICTURE], also: [], names: false, chip: false, weather: false });
export const SIZES = { compact: 44, normal: 48, large: 56 };
const PLACE = ["side", "top", "bottom"], PHOTO = ["auto", "photo", "plan", "none"], TIME = ["auto", "day", "dusk", "evening", "night"];
/** The times of day a picture can be locked to, in the words of the settings. The dashboard has the same. */
export const TIMES = [["auto", "Follow the sun"], ["day", "Day"], ["dusk", "Dusk"], ["evening", "Evening"], ["night", "Night"]];
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const list = (v) => (Array.isArray(v) ? v : []);

// ---- "Only function": one choice that sets four settings that are there already ----
// The card knows nothing of it: it does what the four say, and whether the choice is on is read from them. What they were is kept in the card as only_function_before until it is turned off.
//   now, was   { theme, time_of_day, weather, effects }, was = before the choice. What is missing is as in plain: the settings of a card nobody has touched
const ONLY = { theme: /^(isDark|dark)$/, time_of_day: /^night$/, weather: /^false$/, effects: /^off$/ }, ONLY_KEYS = Object.keys(ONLY);
export const ONLY_NAMES = { theme: "Colour theme", time_of_day: "Time of day", weather: "Weather, sun and moon", effects: "Effects" };
const said = (o, k, plain) => (o && o[k] !== undefined && o[k] !== null ? o[k] : plain[k]), fits = (o, k, plain) => ONLY[k].test(String(said(o, k, plain)));
/** What is written in a card as only_function_before, or undefined. */
export function onlyWas(v) { return v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(ONLY_KEYS.filter((k) => ["string", "boolean"].includes(typeof v[k])).map((k) => [k, v[k]])) : undefined; }
/** { state: "on" | "partly" | "off", rest: the settings that are something else }. A card that is only dark, or only has a locked picture, has not made the choice: without a memory of it, it takes two. */
export function onlyState(now, was, plain) {
  const rest = ONLY_KEYS.filter((k) => !fits(now, k, plain)); if (!rest.length) return { state: "on", rest };
  const own = ONLY_KEYS.filter((k) => fits(now, k, plain) && !fits(plain, k, plain)).length, moved = was && ONLY_KEYS.some((k) => said(now, k, plain) !== said(was, k, plain));
  return { state: own > (moved ? 0 : 1) ? "partly" : "off", rest };
}
/** The four after the choice, and what is to be remembered. dark: what this card calls its dark theme. What was changed by hand since last time is what one had. */
export function onlyOn(now, was, plain, dark) {
  const s = onlyState(now, was, plain).state; if (s === "on") return { now, was };
  const to = { theme: dark, time_of_day: "night", weather: false, effects: "off" }, next = {}, had = {};
  for (const k of ONLY_KEYS) { const ok = fits(now, k, plain), old = ok && was && s === "partly" ? was[k] : now[k]; next[k] = ok ? now[k] : to[k]; if (old !== undefined && old !== null) had[k] = old; }
  return { now: next, was: had };
}
export const onlyOff = (was) => Object.fromEntries(ONLY_KEYS.map((k) => [k, (was || {})[k]]));
/** The memory after a change: begun when the four had been written by hand and one of them is changed, and forgotten when nothing is left of the choice. before, had: the four and the memory until now. */
export function onlyKept(before, had, now, was, plain) {
  const begun = !was && !had && onlyState(before, had, plain).state === "on" && onlyState(now, {}, plain).state === "partly", w = begun ? {} : was;
  return w && onlyState(now, w, plain).state !== "off" ? w : undefined;
}

const PLAIN = { theme: "auto", time_of_day: "auto", weather: true, effects: "full" };
const four = (m) => { const o = { theme: m.theme || undefined, time_of_day: m.image.time, weather: m.image.weather, effects: m.image.effects }; for (const k in o) if (o[k] === PLAIN[k]) delete o[k]; return o; };
/** The same for the quick card. m: from normalize(), changed in place. */
export const quickOnly = (m) => onlyState(four(m), m.onlyWas, PLAIN);
export function setQuickOnly(m, on) {
  const r = on ? onlyOn(four(m), m.onlyWas, PLAIN, "isDark") : { now: onlyOff(m.onlyWas) }, n = r.now;
  m.theme = n.theme; m.image.time = TIME.includes(n.time_of_day) ? n.time_of_day : "auto"; m.image.weather = n.weather !== false; m.image.effects = ["low", "off"].includes(n.effects) ? n.effects : "full"; keepWas(m, r.was); return m;
}
const keepWas = (m, w) => { if (w) m.onlyWas = w; else delete m.onlyWas; };
export const keepQuickOnly = (before, m) => keepWas(m, onlyKept(four(before), before.onlyWas, four(m), m.onlyWas, PLAIN));

export const widthClass = (w) => (w < 360 ? "xs" : w < 600 ? "s" : w < 900 ? "m" : "l");

export function effectiveLayout(layout, w) {
  const k = widthClass(w || 0);
  if (layout === "image_only" || layout === "status_only") return layout;
  if (layout === "auto") return k === "xs" || k === "s" ? "below" : "right";
  if (k === "xs" || k === "s") return "below";
  return layout === "band" && k === "m" ? "right" : layout;
}

export const gridOptions = (layout) => (layout === "below" || layout === "status_only" ? { columns: 12, min_columns: 6, rows: "auto" } : { columns: 12, min_columns: 6, rows: layout === "image_only" ? 4 : 5 });

export function normalize(raw) {
  const c = obj(raw), warn = [];
  const pick = (k, v, ok, d) => { if (v === undefined || v === null || v === "") return d; if (ok.includes(v)) return v; warn.push(`${k}: ${v}`); return d; };
  const flag = (v, d = true) => (v === undefined || v === "" ? d : v !== false);
  const sec = (k) => obj(c[k]);
  const im = obj(c.image), st = sec("status"), sc = sec("scenes"), ac = obj(c.actions), ft = sec("footer"), wx = obj(c.weather);
  const oldImage = typeof c.image === "string" || typeof c.image === "boolean" ? c.image : undefined;
  const asked = (id, old) => { const v = c["show_" + id] ?? c["visa_" + old]; return v !== false; };
  const items = list(st.items).length ? [...new Set(list(st.items).filter(x => typeof x === "string" && Object.hasOwn(ASK, x)))] : Object.keys(ASK).filter((k) => asked(ASK[k], { home: "hemma", secure: "sakert", needs: "behov" }[k]));
  const photoRaw = im.photo ?? (typeof c.photo === "boolean" ? (c.photo ? "photo" : "plan") : c.photo);
  const actionsIn = Array.isArray(c.actions) ? c.actions : list(ac.entities);
  const entity = (x) => (typeof x === "string" ? { entity: x } : x);
  const place = (k, v) => pick(k + ".placement", v, PLACE, "side");
  const order = [...new Set(list(c.order).filter((x) => SECTIONS.includes(x)))];
  for (const s of SECTIONS) if (!order.includes(s)) order.push(s);
  const m = {
    title: c.title ?? (c.show_heading === false || c.visa_rubrik === false ? "" : undefined),
    layout: pick("layout", c.layout, LAYOUTS, "auto"), size: pick("size", c.size, Object.keys(SIZES), "normal"), theme: c.theme, look: c.look, order,
    image: { show: flag(im.show, oldImage !== false && photoRaw !== "none"), photo: pick("image.photo", photoRaw, PHOTO.concat([true, false]), "auto"), plot: im.plot ?? c.plot ?? "without", view: pick("image.view", im.view ?? c.view, ["auto", "plan", "section"], "auto"),
      src: typeof oldImage === "string" ? oldImage : typeof im.src === "string" ? im.src : "", aspect: pick("image.aspect", im.aspect, ["auto", "4:3", "16:9", "1:1", "fill"], "auto"),
      fit: pick("image.fit", im.fit, ["contain", "cover"], "contain"), time: pick("image.time_of_day", im.time_of_day, TIME, "auto"), sheet: pick("image.room_sheet", im.room_sheet, ["list", "picture"], "list"), climate: /^climate\./.test(im.climate) ? im.climate : "", snow: /^(binary_sensor|input_boolean|sensor|switch)\./.test(im.snow) ? im.snow : "", names: im.names !== false, chip: im.weather_chip !== false, hide: im.hide === "all" ? [...ON_PICTURE] : ON_PICTURE.filter((x) => list(im.hide).includes(x)), also: IN_PLAN.filter((x) => list(im.also).includes(x)),
      weather: im.weather ?? c.weather !== "off", effects: pick("effects", im.effects ?? c.effects, ["full", "low", "off"], "full"), season: pick("season", im.season ?? c.season, ["now", "summer", "winter"], "now") },
    status: { show: flag(st.show), place: place("status", st.placement), items, persons: list(st.persons).length ? st.persons : list(c.persons), locks: list(st.locks).length ? st.locks : list(c.read),
      openings: list(st.openings).length ? st.openings : list(c.openings), battery: st.battery ?? c.battery },
    scenes: { show: flag(sc.show), place: place("scenes", sc.placement), entities: list(sc.entities).map(entity).filter(validEntity) },
    actions: { show: flag(ac.show), place: place("actions", ac.placement), entities: actionsIn.map(entity).filter(validEntity) },
    weather: { show: flag(wx.show, c.weather !== "off"), place: place("weather", wx.placement), entity: typeof c.weather === "string" && /^weather\./.test(c.weather) ? c.weather : undefined },
    footer: { show: flag(ft.show), place: place("footer", ft.placement), updated: flag(ft.show_updated), view3d: flag(ft.show_view3d), url: ft.view3d ?? c.view3d ?? "/windowlit", source: flag(ft.show_source, (c.show_source ?? c.visa_kalla) !== false) },
    warnings: warn,
  };
  const was = onlyWas(c.only_function_before); if (was) m.onlyWas = was;
  return m;
}

export function zones(m) {
  const z = { side: [], top: [], bottom: [] };
  for (const s of m.order) { const x = m[s]; if (!x || !x.show) continue; if ((s === "scenes" || s === "actions") && !x.entities.length) continue; z[x.place].push(s); }
  return z;
}

export function legacy(m) {
  const p = m.image.photo;
  return { title: m.title, theme: m.theme, view3d: m.footer.url, image: m.image.show ? (m.image.src || true) : false, photo: p === "photo" || p === true ? true : p === "plan" || p === false ? false : undefined,
    plot: m.image.plot, persons: m.status.persons, read: m.status.locks, openings: m.status.openings, battery: m.status.battery, actions: m.actions.entities,
    show_heading: m.title !== "", show_source: m.footer.source, show_atHome: m.status.items.includes("home"), show_sakert: m.status.items.includes("secure"), show_need: m.status.items.includes("needs") };
}

/** Covers that only shade: everything else that is a cover lets somebody in or can hit somebody. */
const SHADES = new Set(["awning", "blind", "curtain", "shade", "shutter", "damper"]);
/** Is a direct press asked about first? A lock, a gate, a door and an alarm always are, both ways and whatever the card says: a finger that slips, or an old question, must not move them.
 *  For a blind or a curtain confirm decides, else the way that opens is asked about. kind: device_class of the cover. */
export function needsConfirm(x, state, kind) {
  const d = String(x.entity).split(".")[0];
  if (d === "lock" || d === "alarm_control_panel" || (d === "cover" && !SHADES.has(kind))) return true;
  if (typeof x.confirm === "boolean") return x.confirm;
  return d === "cover" && state !== "open";
}

export function summary(items, calm) {
  if (items.some((s) => s.level === "warning" || s.level === "alarm" || s.mute)) return null;
  const home = items.find((s) => s.id === "atHome"), some = items.find((s) => s.missing);   // a sensor without an answer: "All calm" is more than we know
  if (some && (some.hushed.length || some.unheard)) return null;
  return [some ? some.text : calm, home && home.text].filter(Boolean).join(" · ");
}

export function toYaml(m, type = "custom:sg-snabbkort") {
  const D = normalize({}), same = (a, b) => JSON.stringify(a) === JSON.stringify(b), out = { type };
  const put = (o, k, v, d) => { if (v !== undefined && !same(v, d)) o[k] = v; };
  const sect = (k, extra) => { const o = {}, x = m[k], d = D[k]; if (x.show === false) o.show = false; if (k !== "image" && x.place !== d.place) o.placement = x.place; extra(o, x, d); if (Object.keys(o).length) out[k] = o; };
  put(out, "title", m.title, undefined); put(out, "layout", m.layout, D.layout); put(out, "size", m.size, D.size); put(out, "theme", m.theme, undefined); put(out, "look", m.look || undefined, undefined); put(out, "order", m.order, D.order);
  sect("image", (o, x, d) => { put(o, "photo", x.photo === true ? "photo" : x.photo === false ? "plan" : x.photo, d.photo); put(o, "plot", x.plot, d.plot); put(o, "view", x.view, d.view); put(o, "src", x.src || undefined, undefined); put(o, "aspect", x.aspect, d.aspect); put(o, "fit", x.fit, d.fit); put(o, "time_of_day", x.time, d.time); put(o, "room_sheet", x.sheet, d.sheet); put(o, "climate", x.climate, d.climate); put(o, "names", x.names, d.names); put(o, "weather_chip", x.chip, d.chip); put(o, "hide", x.hide, d.hide); put(o, "also", x.also, d.also); put(o, "weather", x.weather, d.weather); put(o, "effects", x.effects, d.effects); put(o, "season", x.season, d.season); put(o, "snow", x.snow, d.snow); });
  if (m.image.show === false && out.image) out.image.show = false; else if (m.image.show === false) out.image = { show: false };
  sect("status", (o, x, d) => { put(o, "items", x.items, d.items); for (const k of ["persons", "locks", "openings"]) put(o, k, x[k], []); put(o, "battery", x.battery, undefined); });
  sect("scenes", (o, x) => put(o, "entities", x.entities.map((e) => (Object.keys(e).length === 1 ? e.entity : e)), []));
  sect("actions", (o, x) => put(o, "entities", x.entities.map((e) => (Object.keys(e).length === 1 ? e.entity : e)), []));
  sect("weather", () => {});
  sect("footer", (o, x, d) => { put(o, "show_updated", x.updated, d.updated); put(o, "show_view3d", x.view3d, d.view3d); put(o, "view3d", x.url, d.url); put(o, "show_source", x.source, d.source); });
  if (m.weather.entity) out.weather = { ...(out.weather || {}), entity: m.weather.entity };
  if (m.onlyWas) out.only_function_before = m.onlyWas;
  return out;
}
