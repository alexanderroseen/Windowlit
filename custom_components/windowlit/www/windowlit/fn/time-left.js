// How long a washing machine, a dryer, a dishwasher, an oven or a 3D printer has left: "25 min left, done 18:40".
//   timeLeft(h, id)          { entity, device, kind, end, minutes } for the machine that the entity belongs to, or null
//   timeLeftList(h, choice)  one for each machine in the home that runs and says when it is done, the soonest first
//   timeLeftText(h, choice)  the same in words: "Washing: 25 min left, done 18:40 · Oven: 5 min left, done 18:20"
// The makers say it in three ways: the time when it is done (Home Connect, Miele, LG ThinQ, SmartThings, Electrolux), a number of minutes, hours or seconds
// (Miele, Electrolux, HomeWhiz), or a text ("1:25"). Which entity says it is known by its translation key, which is the same in every language.
// Only a machine that says that it runs has time left. A time that has passed, zero, a pause or a word nobody knows gives no answer, and never "done": that is said by done.js.
import { t, hhmm } from "./lang.js";
import { machineOf } from "./name-words.js";
import { homeWords, says as saysHome, tongues, wordTest } from "./home-words.js";

const MIN = 60e3, DAY = 24 * 60 * MIN, SAME = 90e3;   // SAME: the makers guess anew all the time, so a time that moves less than this is the same time (as in Home Assistant's own Miele)
const plain = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const word = (s) => plain(s).replace(/[\s-]+/g, "_").replace(/^device_state_/, "");

/* The integrations whose keys are known. For the others the end of the entity's name has to say it. */
const KNOWN = new Set(["home_connect", "miele", "lg_thinq", "smartthings", "electrolux", "homewhiz"]);
const TIME_KEY = /^(program_finish_time|finish|remaining_time|remain(_for_location)?|completion_time|oven_completion_time_cavity_01|washer_sub_completion_time|((upperoven|bottomoven)_)?time_left|end_at|delay_end_time|(washer|dryer|dishwasher|variable)_remaining)$/;
const STATE_KEY = /^(operation_state|status|state|current_state(_for_location)?|(dishwasher|dryer|washer|washer_sub|oven)_machine_state|oven_machine_state_cavity_01|((upperoven|bottomoven)_)?appliance_state)$/;
const STEP_KEY = /^((dishwasher|dryer|washer|washer_sub|oven)_job_state|oven_job_state_cavity_01|sub_state|cycle_phase)$/;   // what it does right now: some say here that they are done, while the machine still runs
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

/* What a machine says when it works, from the lists of the six integrations. Any other word, also one that is new, is no answer. */
const RUNS = new Set(("run running in_use in_progress active working smart_grid_run wash washing main_wash mainwash pre_wash prewash rinse rinsing spin spinning dry drying night_dry soak soaking softening steam steam_softening presteam detecting weight_sensing "
  + "checking_turbidity detergent_amount display_loadsize dispensing refreshing cooling cool_down sterilize sanitizing cook cooking cooking_in_progress preheat preheating fast_preheat heating baking proofing stone_heating searing warming").split(" "));
const OVER = /(^|_)(finish|finished|ended|end|good_appetite|program_sanitized|pause|paused|delay_wash|scheduled_start|wrinkle_prevent|anticrease|anti_creasing|remove_laundry|rinse_hold|cancelling)$|^operation_completed$|time_delay/;

export const LABELS = { washer: "Washing", dryer: "Drying", dish: "Dishes", oven: "Oven", print: "3D print" };
/* What it is: the first of the keys, the name and the model that says it. */
const kindOf = (...said) => { for (const s of said) { const k = machineOf(s); if (k !== "") return k === "both" ? "washer" : k || ""; } return ""; };

/* A double oven and a washing machine with two drums say everything twice. */
const partOf = (key) => (/_cavity_01$/.test(key) ? "cavity" : /^washer_sub_/.test(key) ? "sub" : (/^(upperoven|bottomoven)_/.exec(key) || ["", ""])[1]);
/** What an entity says about a machine: "end" and "left" (when it is done, how long it has left), "state", "step" or "". */
function says(id, r, words) {
  const key = plain(r?.translation_key), name = id.slice(id.indexOf(".") + 1), other = !KNOWN.has(r?.platform);
  if (PRINTERS.has(r?.platform)) return PRINT_END.test(key) || (!key && /estimated_finish_time(_\d+)?$/.test(name)) ? "end" : PRINT_LEFT.test(key) ? "left" : PRINT_STATE.test(key) || (!key && /current_state(_\d+)?$/.test(name)) ? "state" : "";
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
  const same = (l) => l.filter((q) => q.part === x.part), near = (l) => same(l).sort((a, b) => alike(b.id, x.id) - alike(a.id, x.id))[0], step = near(m.step), main = near(m.state), works = (id) => { const w = word(S[id]?.state); return RUNS.has(w) || (m.kind === "print" && PRINTS.test(w)); };
  if (step && OVER.test(word(S[step.id]?.state))) return false;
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
 *  does: "left", "on" (it runs, but does not say for how long), "paused", "off", or "gone" when it does not answer. */
export function machineList(h, now = Date.now()) {
  const S = h?.states; if (!S) return [];
  return [...machines(h)].filter(([, m]) => m.kind).map(([device, m]) => {
    const left = steady(answer(read(S, m, now), m, now), device, now), silent = (id) => !S[id] || S[id].state === "unavailable" || S[id].state === "unknown", says = m.state.length ? m.state.map((x) => x.id) : m.ids;
    const does = left ? "left" : says.every(silent) ? "gone" : m.time.some((x) => running(S, m, x)) ? "on" : m.state.some((x) => /(^|_)paused?$/.test(word(S[x.id]?.state))) ? "paused" : "off";
    return { device, kind: m.kind, name: m.name, ids: m.ids, says: m.state.map((x) => x.id), left, does };
  });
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
