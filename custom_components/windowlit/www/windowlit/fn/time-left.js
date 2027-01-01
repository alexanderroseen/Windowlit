// How long a washing machine, a dryer, a dishwasher, an oven or a 3D printer has left: "25 min left, done 18:40".
//   timeLeft(h, id)          { entity, device, kind, end, minutes } for the machine that the entity belongs to, or null
//   timeLeftList(h, choice)  one for each machine in the home that runs and says when it is done, the soonest first
//   timeLeftText(h, choice)  the same in words: "Washing: 25 min left, done 18:40 · Oven: 5 min left, done 18:20"
//   machineNow(h, state)     what the machine says about itself, together with its job, its warnings and when it starts
//   amissList(h)             the machines and car chargers in the home that need somebody, and what it is about
// The makers say it in three ways: the time when it is done (Home Connect, Miele, LG ThinQ, SmartThings, Electrolux), a number of minutes, hours or seconds
// (Miele, Electrolux, HomeWhiz), or a text ("1:25"). Which entity says it is known by its translation key, which is the same in every language.
// Only a machine that says that it runs has time left. A time that has passed, zero, a pause or a word nobody knows gives no answer, and never "done": that is said by done.js.
import { t, hhmm } from "./lang.js";
import { listsOf } from "./home-lists.js";
import { AMISS, CHARGER_WRONG, STATE_KEY, STEP_KEY, chargerSays, doneBy, jobOf, jobOver, machineSays, partOf, rowsBeside, tellsWhy, warningOf, whyWrong, word } from "./machine-words.js";
import { machineOf } from "./name-words.js";
import { homeWords, says as saysHome, tongues, wordTest } from "./home-words.js";

const MIN = 60e3, DAY = 24 * 60 * MIN, SAME = 90e3;   // SAME: the makers guess anew all the time, so a time that moves less than this is the same time (as in Home Assistant's own Miele)
const plain = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

/* The integrations whose keys are known. For the others the end of the entity's name has to say it. */
const KNOWN = new Set(["home_connect", "miele", "lg_thinq", "smartthings", "electrolux", "homewhiz", "whirlpool"]);
const TIME_KEY = /^(program_finish_time|finish|remaining_time|remain(_for_location)?|completion_time|oven_completion_time_cavity_01|washer_sub_completion_time|((upperoven|bottomoven)_)?time_left|end_at|delay_end_time|(washer|dryer|dishwasher|variable)_remaining)$/;
const LEFT_NAME = /(remaining(_time)?|remain_time|time_remaining|time_left|time_to_end|aterstaende(_tid)?|tid_kvar|restzeit)$/, END_NAME = /(program_finish_time|completion_time|finish_time|finish_at|end_time|end_at|sluttid)$/, NOT_TIME = /delay|start|filter|preheat|elapsed|running/;
const STATE_NAME = /(operation_state|operating_state|machine_state|run_state|appliance_state|current_state|current_status|machine_status|operation_status|run_status|_status)$/, STEP_NAME = /(job_state|sub_state)$/, NOT_STATE = /door|lock|connect|wifi|network|filter|battery|update|remote|child/;
/* The same in the languages of the home, last in the name: [left, end, state]. Nine more are in names/<code>.json. Nobody with these languages as a mother tongue has read the words. */
const MORE = {
  de: ["(?:verbleibende|restliche) (?:zeit|dauer|programmdauer)|restlaufzeit", "endzeit|programmende", "betriebszustand|maschinenstatus|zustand"], nl: ["resterende tijd|resttijd", "eindtijd", "toestand"],
  nb: ["(?:gjenst(?:ae|a)ende|gjenv(?:ae|a)rende|resterende) tid|tid igjen", "sluttidspunkt|ferdig kl", "(?:drifts?)?tilstand"], da: ["(?:resterende|tilbagev(?:ae|a)rende) tid|tid tilbage", "sluttidspunkt|f(?:ae|a)rdig kl", "(?:drifts?)?tilstand"],
  fi: ["jaljella oleva aika|aikaa jaljella|jaljella", "paattymisaika|valmistumisaika", "tila"], fr: ["(?:temps|duree) restante?", "heure de fin|fin du programme", "etat|statut"], es: ["tiempo restante", "hora de (?:fin|finalizacion)", "estado"],
  it: ["tempo (?:rimanente|residuo)", "ora (?:di )?fine", "stato"], pl: ["pozostaly czas|czas do konca", "(?:czas|godzina) zakonczenia", "stan"],
}, WHAT = ["left", "end", "state"], ready = {};
const OTHER = wordTest("start*|filt*|suodat*|phil*|szuro*|verzoger*|forsinke*|utsatt|udskudt|differ*|retras*|diferid*|ritard*|opozn*|vertrag*|tur|dor|dorr|deur|ovi|oven|luukun|porte|puerta|sportello|porta|drzwi|dver[ei]|dvierka|ajto|usa|usii|kapi|kapak|dvertsa|dvertsi|netz*|wlan|wifi");
const wordsOf = (h) => [...tongues(h).filter((l) => MORE[l]).map((l) => (ready[l] ||= MORE[l].map((w) => wordTest(w, "end")))), ...(homeWords().length ? [WHAT.map((k) => (name) => saysHome("time", k, name, "end"))] : [])];
const more = (name, words) => { if (!words.length || OTHER(name)) return ""; for (const w of words) { const i = w.findIndex((f) => f(name)); if (i >= 0) return WHAT[i]; } return ""; };

/* The 3D printers. OctoPrint has no key for the time, but the name of that entity is the same in every language. */
const PRINTERS = new Set(["octoprint", "prusalink", "bambu_lab", "moonraker"]), PRINT_END = /^(print_finish|end_time|print_eta)$/, PRINT_LEFT = /^(remaining_time|print_time_left)$/, PRINT_STATE = /^(status|printer_state|print_status|print_state)$/;
/** What a 3D printer says while it prints. Sending a file to its card is not printing. */
export const PRINTS = /^(printing(_sd)?|running|prepare|slicing|starting(_sd)?|resuming|finishing)$/;

export const LABELS = { washer: "Washing", dryer: "Drying", dish: "Dishes", oven: "Oven", print: "3D print" };
/* What it is: the first of the keys, the name and the model that says it. */
const kindOf = (...said) => { for (const s of said) { const k = machineOf(s); if (k !== "") return k === "both" ? "washer" : k || ""; } return ""; };

/** What an entity says about a machine: "end" and "left" (when it is done, how long it has left), "state", "step" or "". */
function says(id, r, words) {
  const key = plain(r?.translation_key), name = id.slice(id.indexOf(".") + 1), other = !KNOWN.has(r?.platform);
  if (PRINTERS.has(r?.platform)) return PRINT_END.test(key) || (!key && /estimated_finish_time(_\d+)?$/.test(name)) ? "end" : PRINT_LEFT.test(key) ? "left" : PRINT_STATE.test(key) || (!key && /current_state(_\d+)?$/.test(name)) ? "state" : "";
  if (key === "end_time" && r.platform === "whirlpool") return "end";
  if (TIME_KEY.test(key)) return /remain|left/.test(key) ? "left" : "end";
  if (STATE_KEY.test(key) && (!other || !NOT_STATE.test(name))) return "state";
  if (STEP_KEY.test(key)) return "step";
  if (!other) return "";
  if (LEFT_NAME.test(name) && !NOT_TIME.test(name)) return "left";
  if (END_NAME.test(name) && !NOT_TIME.test(name)) return "end";
  return STEP_NAME.test(name) ? "step" : STATE_NAME.test(name) && !NOT_STATE.test(name) ? "state" : NOT_TIME.test(name) || NOT_STATE.test(name) ? "" : more(name, words);
}

/* The machines in the home, looked for once for each registry: device -> { kind, time, state, step, runs }. */
const found = new WeakMap();
function machines(h) {
  const reg = h?.entities; if (!reg || typeof reg !== "object") return new Map();
  const tongue = tongues(h).join(), old = found.get(reg); if (old && old.devices === h.devices && old.words === homeWords() && old.tongue === tongue) return old.by;
  const all = new Map(), by = new Map(), words = wordsOf(h);
  for (const id in reg) {
    const r = reg[id], d = r?.device_id; if (!d || !/^(sensor|binary_sensor)\./.test(id)) continue;
    if (!all.has(d)) all.set(d, { ids: [], time: [], state: [], step: [], runs: [] });
    const m = all.get(d); m.ids.push(id); m.print ||= PRINTERS.has(r.platform); if (id.startsWith("binary_")) { m.runs.push(id); continue; }
    const what = says(id, r, words), key = plain(r.translation_key); if (what) m[what === "end" || what === "left" ? "time" : what].push({ id, what, part: partOf(key), key });
  }
  for (const [d, m] of all) {
    if (!m.time.length) continue; const x = h.devices?.[d] || {}, keys = [...m.time, ...m.state, ...m.step].map((q) => q.key).join(" ");
    by.set(d, { ...m, device: d, name: x.name_by_user || x.name || "", kind: m.print ? "print" : kindOf(keys, x.name_by_user, x.name, x.model, m.ids.join(" ")) });
  }
  found.set(reg, { devices: h.devices, words: homeWords(), tongue, by }); return by;
}

const UNIT = { s: 1e3, sec: 1e3, min: MIN, h: 60 * MIN, d: DAY };
const stamp = (s) => (/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d.*(Z|[+-]\d\d:?\d\d)$/i.test(s) ? Date.parse(s.replace(" ", "T")) : NaN);
/** When it is done (ms), as this entity says it, or null. what: "left" when a text is a length of time. */
export function endOf(s, what = "") {
  const a = s?.attributes || {}, v = String(s?.state ?? "").trim(), unit = UNIT[a.unit_of_measurement]; if (!v) return null;
  const at = stamp(v); if (Number.isFinite(at)) return !a.device_class || a.device_class === "timestamp" ? at : null;
  let ms = NaN;
  if (unit && /^\d+(\.\d+)?$/.test(v)) ms = Number(v) * unit;
  else if (what === "left") {   // "1:25" and "1:25:00" are hours and minutes, "1 h 25 min" is read as it stands
    const c = /^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/.exec(v), w = /^(?:(\d+)\s*(?:h|hours?|tim(?:mar)?)\.?)?\s*(?:(\d+)\s*(?:m|min|minutes?|minuter)\.?)?$/i.exec(v);
    if (c) ms = (Number(c[1]) * 60 + Number(c[2])) * MIN + Number(c[3] || 0) * 1e3; else if (w && (w[1] || w[2])) ms = (Number(w[1] || 0) * 60 + Number(w[2] || 0)) * MIN;
  }
  const said = Date.parse(s.last_updated || s.last_changed || "");   // so long was left when it was said, not now
  return ms > 0 && Number.isFinite(said) ? said + ms : null;
}
const ahead = (end, now, kind) => end !== null && end > now && end - now <= (kind === "print" ? 7 * DAY : DAY);   // a large print takes days
const alike = (a, b) => { let n = 0; while (n < a.length && a[n] === b[n]) n++; return n; };

/* Does this part of the machine run? Without a word that says so nobody knows. */
function running(S, m, x) {
  const same = (l) => l.filter((q) => q.part === x.part), near = (l) => same(l).sort((a, b) => alike(b.id, x.id) - alike(a.id, x.id))[0], step = near(m.step), main = near(m.state), works = (id) => machineSays(S[id]?.state) === "run" || (m.kind === "print" && PRINTS.test(word(S[id]?.state)));
  if (step && jobOver(S[step.id]?.state)) return false;
  if (main) return works(main.id);
  if (step) return works(step.id);
  return m.runs.some((id) => S[id]?.attributes?.device_class === "running" && S[id].state === "on");
}
function read(S, m, now) {
  let best = null;
  for (const x of m.time) {
    const end = endOf(S[x.id], x.what); if (!ahead(end, now, m.kind) || !running(S, m, x)) continue;
    const exact = S[x.id].attributes?.device_class === "timestamp", other = best && best.part !== x.part;
    if (!best || (other ? end < best.end : exact && !best.exact)) best = { entity: x.id, end, exact, part: x.part };   // of two ovens the one that is done first
  }
  return best;
}
const answer = (x, m, now) => x && { entity: x.entity, device: m?.device || "", kind: m?.kind || "", name: m?.name || "", end: x.end, minutes: Math.max(1, Math.floor(x.end / MIN) - Math.floor(now / MIN)) };   // counted as the clock on the wall counts: 18:40 is 25 minutes from 18:15

/** The time left for the machine that the entity belongs to: read from the entity itself, or from another one of the same device. */
export function timeLeft(h, id, now = Date.now()) {
  const S = h?.states; if (!S || !id) return null;
  const m = machines(h).get(h.entities?.[id]?.device_id); if (m) return answer(read(S, m, now), m, now);
  const s = S[id], end = s && s.attributes?.device_class === "timestamp" ? endOf(s) : null;   // on its own: a time ahead is believed, but a number of minutes can be the length of a programme nobody has started
  return ahead(end, now) ? answer({ entity: id, end }, { kind: kindOf(h.entities?.[id]?.translation_key, s.attributes.friendly_name, id), name: s.attributes.friendly_name || id }, now) : null;
}

/* When it starts, where the integration says it: the time (Miele, LG, Electrolux, HomeWhiz), or how long it is until then (Miele). */
const START_AT = /^(start|((upperoven|bottomoven)_)?start_at|(relative|absolute)_to_start(_wm)?(_for_location)?|delay_start_time)$/, START_IN = /^start_time$/;
function startOf(h, id, now) {
  const E = h?.entities, d = E?.[id]?.device_id; if (!d || !KNOWN.has(E[id].platform)) return null;
  const part = partOf(plain(E[id].translation_key)), l = rowsBeside(E, id).filter((r) => partOf(plain(r.translation_key)) === part);
  for (const [key, what] of [[START_AT, "end"], [START_IN, "left"]]) for (const r of l) { const at = key.test(r.translation_key) ? endOf(h.states[r.entity_id], what) : null; if (ahead(at, now)) return at; }
  return null;
}
/** What the machine of this entity says now: { says, by, why, starts }. says: a word of machineSays(). by: the state object that says so. why: what is wrong, in English, or "". starts: when it starts (ms), or null.
    An open door is only wrong when a programme is under way: a machine at rest is often left open on purpose. */
export function machineNow(h, own, now = Date.now()) {
  const S = h?.states || {}, E = h?.entities, id = own?.entity_id, platform = E?.[id]?.platform, now_ = (says, more) => ({ says, by: own, why: "", starts: null, ...more });
  let says = machineSays(own?.state, platform); if (!says) return now_("");
  const warns = says === "off" ? null : warningOf(S, E, id); if (warns) return now_("wrong", warns);
  if (says === "wrong") return now_(says, { why: whyWrong(S, E, id, own) });
  if (says === "door") return !/^(done|after)$/.test(jobOf(S, E, id)?.says) && (machines(h).get(E?.[id]?.device_id)?.time || []).some((x) => ahead(endOf(S[x.id], x.what), now)) ? now_("wrong", { why: whyWrong(S, E, id, own) }) : now_(says);
  const by = doneBy(S, E, id, own); if (by) return now_("done", { by }); if (says === "done") return now_("stop");
  const job = says === "run" ? jobOf(S, E, id)?.says : ""; if (job === "wait" || job === "hold") says = job;
  return now_(says, says === "wait" ? { starts: startOf(h, id, now) } : {});
}

/* What was said last. The number changes when the minute does, and a time that only trembles stays where it is. */
const told = new Map();
/** The same answer for a whole minute, so that a text with it changes at most once a minute. memory: for a view with a clock of its own. */
export function steady(x, key, now = Date.now(), memory = told) {
  if (!x) { memory.delete(key); return null; }
  const old = memory.get(key), minute = Math.floor(now / MIN);
  if (old && old.entity === x.entity && old.minute === minute && old.end > now) return old.x;
  const end = old && old.end > now && Math.abs(old.end - x.end) < SAME ? old.end : x.end, next = answer({ entity: x.entity, end }, x, now);
  memory.set(key, { entity: x.entity, minute, end, x: next }); return next;
}

/** Every washing machine, dryer, dishwasher, oven and 3D printer that has time left. choice: only the machines of these entities, whatever they are called. */
export function timeLeftList(h, choice, now = Date.now(), memory = told) {
  const S = h?.states; if (!S) return []; const own = choice ? [].concat(choice) : null, by = machines(h), out = [];
  if (own) { const seen = new Set(); for (const id of own) { const x = timeLeft(h, id, now), key = x?.device || h.entities?.[id]?.device_id || id; if (!seen.has(key)) { seen.add(key); out.push(steady(x, key, now, memory)); } } }
  else for (const [d, m] of by) if (m.kind) out.push(steady(answer(read(S, m, now), m, now), d, now, memory));
  return out.filter(Boolean).sort((a, b) => a.end - b.end);
}
/** "25 min", "1 h 5 min": the length alone, for a sign. */
export const shortTime = (h, n) => (n < 60 ? t(h, "{n} min", { n }) : `${Math.floor(n / 60)} h${n % 60 ? " " + t(h, "{n} min", { n: n % 60 }) : ""}`);
/** Every machine that could say when it is done, also one that rests: { device, kind, name, ids, left, does }. left: as in timeLeftList, or null.
 *  does: "left", "on" (it runs, but does not say for how long), "paused", "wrong" (it needs somebody), "waits" (for its start), "off", or "gone" when it does not answer. */
export function machineList(h, now = Date.now()) {
  const S = h?.states; if (!S) return [];
  return [...machines(h)].filter(([, m]) => m.kind).map(([device, m]) => {
    const left = steady(answer(read(S, m, now), m, now), device, now), silent = (id) => !S[id] || S[id].state === "unavailable" || S[id].state === "unknown", says = m.state.length ? m.state.map((x) => x.id) : m.ids;
    const said = m.state.map((x) => (S[x.id] ? machineNow(h, { entity_id: x.id, ...S[x.id] }, now).says : ""));
    const does = said.includes("wrong") ? "wrong" : left ? "left" : says.every(silent) || (said.length && said.every((x) => x === "gone")) ? "gone" : m.time.some((x) => running(S, m, x)) ? "on" : said.includes("wait") ? "waits" : m.state.some((x) => /(^|_)paused?$/.test(word(S[x.id]?.state))) ? "paused" : "off";
    return { device, kind: m.kind, name: m.name, ids: m.ids, says: m.state.map((x) => x.id), left, does };
  });
}
/* The machines and car chargers that need somebody. The words are looked for among all sensors, and then it has to be the entity where a machine says how it is: a printer or a robot that says the same has a line of its own. */
const SAYS_WRONG = { kinds: { sensor: true }, state: (s) => AMISS.test(s?.state) || CHARGER_WRONG.test(s?.state) }, CHARGERS = /^(easee|zaptec|wallbox|ocpp|goecharger(_api2|_mqtt)?|keba|openevse|tesla_wall_connector|peblar|myenergi|lektrico|blue_current|v2c|ohme)$/, CHARGER_STATE = /(status|state|mode|activity|car_value)(_connector(_\d+)?|_detailed|_\d+)?$/;
const warners = new WeakMap();   // the state of the machines that have warnings in entities of their own: seldom any
function warnersOf(E) { let l = warners.get(E); if (!l) { l = Object.keys(E).filter((e) => E[e].platform === "homewhiz" && E[e].translation_key === "state"); warners.set(E, l); } return l; }
/** What this entity can say that something is wrong with: "charger", the kind of machine, or "". The same rule for what is told and for what is looked at. words: a function that gives wordsOf(h). */
function tells(h, id, words) {
  const r = h.entities?.[id], key = plain(r?.translation_key); if (CHARGERS.test(r?.platform || "")) return CHARGER_STATE.test(key || id) ? "charger" : "";
  const own = KNOWN.has(r?.platform); if (own ? !STATE_KEY.test(key) : says(id, r, words()) !== "state") return "";
  const d = h.devices?.[r?.device_id] || {}, kind = kindOf(key, d.name_by_user, d.name, d.model, h.states[id]?.attributes?.friendly_name, id); return own ? kind || "machine" : kind === "print" ? "" : kind;
}
const troubles = new WeakMap();   // one list for each registry: it is asked for once a minute. A sensor written in YAML is in no registry, so it goes by the states
/** Every entity that amissList() reads, whatever it says now: for a screen that only looks at a few of all the entities in the home. */
export function troubleSources(h) {
  const E = h?.entities; if (!E || typeof E !== "object") return []; const n = listsOf(h).size, tongue = tongues(h).join(), old = troubles.get(E); if (old && old.n === n && old.devices === h.devices && old.words === homeWords() && old.tongue === tongue) return old.list;
  let words = null; const own = Object.keys(h.states || {}).filter((e) => e.startsWith("sensor.") && tells(h, e, () => (words ||= wordsOf(h)))), list = [...new Set([...timeSources(h), ...warnersOf(E), ...own, ...[...own, ...warnersOf(E)].flatMap((e) => rowsBeside(E, e).filter(tellsWhy).map((r) => r.entity_id))])];
  troubles.set(E, { n, devices: h.devices, words: homeWords(), tongue, list }); return list;
}
/** { id, device, kind, name, why }: kind as machineOf() says it, or "charger". why: what it is about, in English for t(), or "". One line for each device. */
export function amissList(h, now = Date.now()) {
  const S = h?.states; if (!S) return []; const E = h.entities || {}, seen = new Set(), out = []; let words = null;
  for (const id of [...listsOf(h).of(SAYS_WRONG), ...warnersOf(E)]) {
    const r = E[id], d = h.devices?.[r?.device_id] || {}, one = r?.device_id || id; if (seen.has(one) || !S[id] || r?.hidden || r?.hidden_by || r?.disabled_by) continue;
    const name = d.name_by_user || d.name || S[id].attributes?.friendly_name || id, what = tells(h, id, () => (words ||= wordsOf(h))); let why = ""; if (!what) continue;
    if (what === "charger") { if (chargerSays(S[id].state) !== "wrong") continue; }
    else { const m = machineNow(h, { entity_id: id, ...S[id] }, now); if (m.says !== "wrong") continue; why = m.why; }
    seen.add(one); out.push({ id, device: r?.device_id || "", kind: what === "machine" ? "" : what, name, why });
  }
  return out;
}
/** The entities that the answers are read from, for a view that only listens to some. */
export const timeSources = (h) => [...machines(h).values()].filter((m) => m.kind).flatMap((m) => [...m.time, ...m.state, ...m.step].map((x) => x.id).concat(m.runs));

/** "25 min left, done 18:40", "1 h 5 min left, done 19:20". */
export function leftText(h, x) {
  if (!x) return ""; const hours = Math.floor(x.minutes / 60), n = x.minutes % 60, k = hhmm(h, x.end);
  return hours ? (n ? t(h, "{h} h {n} min left, done {k}", { h: hours, n, k }) : t(h, "{h} h left, done {k}", { h: hours, k })) : t(h, "{n} min left, done {k}", { n, k });
}
/** What the machine is called in a list: "Washing", or its own name when nobody knows what it is. */
export const leftLabel = (h, x) => (LABELS[x.kind] ? t(h, LABELS[x.kind]) : x.name || x.entity);
export const timeLeftText = (h, choice, now, memory) => timeLeftList(h, choice, now, memory).map((x) => `${leftLabel(h, x)}: ${leftText(h, x)}`).join(" · ");
