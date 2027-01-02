// "While you were away": what has happened at home since you left, at most five things. The rules, the history and the words, for the dashboard
// (dashboard-away.js) and the 3D card (away-section.js) alike. Nothing here draws, and nothing needs three.js. In plain Swedish: projekt/KONTO2-BORTA.md.
// - The period: your own absence when you came home less than 2 h ago. The 3D card also answers for the time since the screen was last looked at (3 h or more).
// - The order: alarms, doors and locks, visits, parcels, then oddities (a stuck robot, a window open, a light on for long), then what has finished.
// - A door used while somebody was at home, or within 10 minutes of somebody coming or going, is everyday life and never a row.
// - Never "nothing has happened" when something did not answer for the whole period, or when the history begins after you left: that is said out loud.
// - Somebody who is not an administrator never sees who came or went, nor that a door was used by somebody at home.
//   decide(), absence(), report() and headline() are pure. Away is what a view talks to: it fetches the history, once, and words() is all that is to be drawn.
import { doorType, doorWord, openingKind, openingShape, OPENING, windowWord } from "./door-type.js";
import { guestOn, nightLight, robotState } from "./home-state.js";
import { helper, notHouse } from "./house-openings.js";
import { partOn, partEnt } from "./part-on.js";
import { TEXT as MACHINE, doneList } from "./done.js";
import { dateText, hhmm, listCard, loadLanguage, t, zoneOf } from "./lang.js";
import { homeWords, says } from "./home-words.js";
import { ringsByName } from "./signs-by-name.js";
import { daysFrom, sameDay } from "./night-hours.js";

const MIN = 60e3, H = 60 * MIN, DAY = 24 * H;
const GAP = 3 * H, AWAY_MIN = 30 * MIN, KEEP = 30 * MIN;
export const ARRIVED = 2 * H, MAX_DAYS = 10;   // Home Assistant's recorder keeps 10 days unless told otherwise
const NEAR = 10 * MIN, LEAVE = 2 * MIN, OPEN_LONG = 10 * MIN, LIT_ALONE = 2 * H, LIT_LONG = 8 * H, SILENT = 30 * MIN, RUN_MIN = 5 * MIN, SAME_VISIT = 2 * MIN, ECHO = 10e3;
const MAX_ROWS = 5, NEED = 9;   // rows with a lower order than this are something to know about
const DEAD = new Set(["unavailable", "unknown", "", undefined, null]);
const ALARM = { smoke: "Smoke", moisture: "Leak", gas: "Gas", carbon_monoxide: "Carbon monoxide" };
const PRESSED = new Set(["event", "button", "input_button"]), NO_RING = /release|motion/;   // their state is the time of the last press
const WINDOW = /(f[öo]nst(er|ret)|window)$/i, PARCEL = /(^|[._])(package|parcel|paket|pakket|pakke|paketti|colis|paquete|pacco|paczka)(_|$)/,
  ON_THE_WAY = /(parcels?|packages?|pakete?|pakket(?:ten)?|pakker?|paketit|colis|paquetes?|pacchi|paczki)_(.*_)?(on_the_way|in_transit|underway|pa_vag|unterwegs|onderweg|undervejs|underveis|pa_vei|matkalla|en_route|en_transit|en_camino|en_transito|in_arrivo|in_transito|w_drodze)$/,
  RINGS = /_(visitor|doorbell|besokare|besucher|turklingel|klingel|bezoeker|deurbel|dorklokke|ringeklokke|besogende|besokende|ovikello|vierailija|visiteur|sonnette|visitante|timbre|visitatore|campanello|gosc|dzwonek)$/;
/* The nine languages with files of their own. "Zvonek" has to stand last, as in the list above. A box or a camera says the parcel last too, or that it has come: "a data package is active" is no parcel. */
const own9 = (kind, e, edge) => says("signs", kind, e.slice(e.indexOf(".") + 1), edge), other9 = (e) => own9("none", e);
const rings9 = (e) => homeWords().length > 0 && own9("ring", e, "end") && !other9(e);
const seen9 = (e) => homeWords().length > 0 && own9("parcel", e) && (own9("parcel", e, "end") || own9("here", e, "end")) && !other9(e);
const onWay9 = (e) => homeWords().length > 0 && !other9(e) && (own9("parcels", e, "all") || (own9("parcel", e) && own9("way", e) && (own9("parcel", e, "end") || own9("way", e, "end"))));
const paneName = (n) => WINDOW.test(n) || (windowWord(n) && !doorWord(n) && !/dörr|door/i.test(n));
const dom = (e) => e.slice(0, e.indexOf(".")), ms = (v) => Date.parse(v || 0) || 0;
const attr = (S, id) => (S[id] && S[id].attributes) || {};

// ---------- what is followed ----------
/** The doorbells of the home. mixed: it also tells of other things than a press, and the history does not say which. */
export function bells(h, own) {
  const S = h.states, R = h.entities || {};
  const ids = own ? [own] : Object.keys(S).filter((e) => (e.startsWith("event.") && attr(S, e).device_class === "doorbell") || (e.startsWith("binary_sensor.") && !attr(S, e).device_class && ((R[e] || {}).translation_key === "visitor" || RINGS.test(e) || (!(R[e] || {}).translation_key && rings9(e)) || ringsByName(h, e))));
  return ids.filter((e) => S[e]).map((id) => { const l = id.startsWith("event.") ? attr(S, id).event_types || [] : []; return { id, mixed: l.some((x) => NO_RING.test(x)) || (l.length > 1 && l.includes("ring")) }; });
}
/** A counter of parcels on the way, and sensors that see one (a camera, a parcel box). */
export function parcels(h, own) {
  const S = h.states, R = h.entities || {}, seen = Object.keys(S).filter((e) => e !== own && e.startsWith("binary_sensor.") && ((PARCEL.test(e) && !other9(e)) || (!R[e]?.translation_key && seen9(e))) && [undefined, "occupancy", "motion", "presence"].includes(attr(S, e).device_class)).map((id) => ({ id, kind: "seen" }));
  const count = own ? [own] : [ON_THE_WAY, { test: (e) => !R[e]?.translation_key && onWay9(e) }].flatMap((re) => Object.keys(S).filter((e) => e.startsWith("sensor.") && re.test(e))).slice(0, 1);
  return [...count.filter((e) => S[e]).map((id) => ({ id, kind: id.startsWith("binary_sensor.") ? "seen" : "count" })), ...seen];
}
/** What the history has to be asked about besides what Time travel already asks for. */
export const extras = (h) => [...bells(h), ...parcels(h)].map((x) => x.id);

/** Everything that is followed. o: { doors: what doorType() reads, garage: ids of drawn garage doors, locks, openings: chosen in the settings, lamps: [{ room, ids }], bell, parcel, name(id) } */
export function watch(h, o = {}) {
  const S = h.states, R = h.entities || {}, other = notHouse(h), W = { doors: [], alarms: [], lamps: o.lamps || [], robots: [], bells: bells(h, o.bell), parcels: parcels(h, o.parcel) };
  const pane = (id, dc) => dc === "window" || ((o.doors || {})._doorType || {})[id] === "windowPane" || (dc === "opening" && paneName(o.name?.(id) || attr(S, id).friendly_name || ""));
  const lock = (id) => dom(id) === "lock" || attr(S, id).device_class === "lock", gate = (id) => dom(id) === "cover" && ((o.garage || {})[id] || ["garage", "door", "gate"].includes(attr(S, id).device_class));
  const kindOf = (id, dc) => {
    const picked = o.doors?._doorType?.[id];
    if (picked === "windowPane") return "window"; if (dc === "opening" && picked) return "door";
    return openingKind(dc, o.name?.(id) || attr(S, id).friendly_name || "") || (pane(id, dc) ? "window" : "door");
  };
  const own = (l) => (l && l.length ? l.filter((id) => S[id]) : null), locks = own(o.locks), openings = own(o.openings);
  for (const id of locks || []) W.doors.push({ id, kind: "lock" });
  for (const id of openings || []) W.doors.push({ id, kind: dom(id) === "cover" ? "gate" : kindOf(id, attr(S, id).device_class), shape: openingShape(h, id, o.doors) });
  for (const id of Object.keys(S)) {
    if (R[id] && (R[id].hidden || R[id].hidden_by || R[id].disabled_by)) continue;
    const d = dom(id), dc = attr(S, id).device_class;
    if (d === "vacuum" || d === "lawn_mower") W.robots.push(id);
    else if ((d === "binary_sensor" && ALARM[dc]) || d === "alarm_control_panel") W.alarms.push(id);
    else if (other.has(id)) continue;
    else if (d === "lock" || (d === "binary_sensor" && lock(id))) { if (!locks) W.doors.push({ id, kind: "lock" }); }
    else if (openings) continue;
    else if (gate(id)) W.doors.push({ id, kind: "gate" });
    else if (d === "binary_sensor" && OPENING.has(dc) && doorType(o.doors || { _doorType: {} }, id, dc) !== "indoor") W.doors.push({ id, kind: kindOf(id, dc), shape: openingShape(h, id, o.doors) });
  }
  W.sums = new Set([...W.doors.map((d) => d.id), ...W.alarms].filter((id) => helper(h, id)));   // "Any door open": says what a door of its own already says
  return W;
}

// ---------- pure ----------
/** The person in Home Assistant that belongs to the account, or null: on a wall tablet nobody knows who is looking. */
export function personOf(h) { const u = h && h.user && h.user.id; return u ? Object.keys(h.states).find((e) => e.startsWith("person.") && h.states[e].attributes.user_id === u) || null : null; }

/** Which period to answer for, from live states and what this browser remembers; null = nothing to show. kind "home"/"away" needs history for its start. homeOnly: only for who has just come home. */
export function decide({ states, me, seen, closed, open, now, homeOnly = false }) {
  if (homeOnly) { if (!me) return null; seen = 0; if (open && open.kind !== "home") open = null; }
  const s = me && states[me], at = s ? ms(s.last_changed) : 0;
  if (open && now - open.at < KEEP && open.at <= now && open.from < open.to && !(homeOnly && (closed >= open.at || !s || s.state !== "home"))) return { kind: open.kind, from: open.from, to: open.to, at: open.at, cut: !!open.cut };
  if (s && s.state === "home" && now - at < ARRIVED && !(closed >= at) && !(open && open.kind === "home" && open.to === at)) return { kind: "home", from: null, to: at, seen };
  if (seen && now - seen >= GAP) return { kind: "seen", from: seen, to: now };
  if (!homeOnly && !seen && s && s.state !== "home" && !DEAD.has(s.state) && now - at >= GAP) return { kind: "away", from: null, to: now };
  return null;
}
/** The stretch away from home that ended last (or still goes on): { from, to, cut } or null. cut = it began before the history does. */
export function absence(list, to) {
  let from = null, last = null, cut = false, first = true;
  for (const e of list || []) {
    if (DEAD.has(e.s) || e.t > to + 1000) continue;
    if (e.s !== "home") { if (from == null) { from = e.t; cut = first; } }
    else { if (from != null) last = { from, to: e.t, cut }; from = null; }
    first = false;
  }
  return from != null ? { from, to, cut } : last;
}
/** Stretches where active(state) holds; silence (unavailable) is not a change. before = it was already so when the history begins. */
export function periods(list, active) {
  const out = []; let cur = null, first = true;
  for (const e of list || []) {
    if (DEAD.has(e.s)) continue;
    const a = active(e.s);
    if (a && !cur) cur = { t: e.t, end: null, before: first, s: e.s }; else if (a) cur.s = e.s;
    else if (cur) { cur.end = e.t; out.push(cur); cur = null; }
    first = false;
  }
  if (cur) out.push(cur);
  return out;
}
const isOpen = (s) => s === "on" || s === "open" || s === "opening";
const isUnlocked = (s) => s === "unlocked" || s === "open" || s === "jammed" || s === "on";   // "on": a sensor that says whether something is locked
const stateAt = (list, at) => { let r = null; for (const e of list || []) { if (e.t > at) break; if (!DEAD.has(e.s)) r = e.s; } return r; };
/** When somebody pressed the bell, the times of one visit as one. */
function rings(id, list, from, to) {
  const at = PRESSED.has(dom(id)) ? [...new Set((list || []).filter((e) => !DEAD.has(e.s)).map((e) => ms(e.s)))] : periods(list, (s) => s === "on").filter((p) => !p.before).map((p) => p.t), out = [];
  for (const x of at.filter((x) => x >= from && x < to).sort((a, b) => a - b)) if (!out.length || x - out[out.length - 1].last > SAME_VISIT) out.push({ t: x, last: x }); else out[out.length - 1].last = x;
  return out.map((x) => x.t);
}

/**
 * @param {object} q hist Map(id -> [{t,s}]), states (live), from, to, now, admin, me, persons [id], guests (bool), conf (the card's configuration), watch: from watch(),
 *   visits: times of visits nobody answered on this screen, entrance (entity to fly to for a person), name(id)
 * @returns {{ rows, more, need, covered, total, silent:[id], ordinary, history }}
 */
export function report(q) {
  const { hist, states: S, from, to, now, admin, watch: W, conf = {}, h = null, visits = [] } = q, rows = [], last = to - LEAVE;
  const live = (id) => S[id] && S[id].state, changed = (id) => ms(S[id] && S[id].last_changed);
  // a stretch that still goes on and began before the history: Home Assistant knows the real start
  const start = (id, p) => (p.before && p.end == null && S[id] && changed(id) < p.t ? changed(id) : p.t);
  const inside = (p) => !p.before && p.t >= from && p.t < last;
  const ongoing = (id, p, active) => p.end == null && active(live(id));

  const safety = [...W.doors.map((d) => d.id), ...W.alarms, ...W.bells.map((b) => b.id)], mixed = new Set(W.bells.filter((b) => b.mixed).map((b) => b.id));
  // covered = known from the start of the period, and never silent for more than half an hour in it. A bell nobody has pressed says "unknown": that is an answer.
  const covers = (id) => {
    const gone = (s) => (PRESSED.has(dom(id)) ? s === "unavailable" || s == null : DEAD.has(s)); if (mixed.has(id)) return false;
    if (S[id] && !gone(live(id)) && changed(id) && changed(id) <= from) return true;   // the same state ever since before: no history is needed to know that
    const l = hist.get(id); if (!l || !l.length || l[0].t > from + MIN) return false;
    let sum = 0; l.forEach((e, i) => { if (gone(e.s)) sum += Math.max(0, Math.min(l[i + 1] ? l[i + 1].t : now, to) - Math.max(e.t, from)); });
    return sum <= SILENT;
  };
  const silent = safety.filter((id) => !covers(id));

  // who was at home: only used to tell everyday use from what happened in an empty house
  const people = q.persons.map((id) => hist.get(id)).filter((l) => l && l.some((e) => !DEAD.has(e.s)));
  const known = people.length > 0 && people.length === q.persons.length && !q.guests;
  const moves = []; for (const l of people) { let b = null; for (const e of l) { if (DEAD.has(e.s)) continue; const home = e.s === "home"; if (b != null && b !== home) moves.push(e.t); b = home; } }
  const empty = (at) => known && people.every((l) => { const s = stateAt(l, at); return s != null && s !== "home"; });
  const unexplained = (at) => empty(at) && !moves.some((m) => Math.abs(m - at) <= NEAR);
  let ordinary = 0;

  // A group or a helper ("Smoke somewhere") only counts for what no sensor of its own told at the same time: one fire is one row.
  const sums = W.sums || new Set(), sort = (id, kind) => (kind ? (kind === "lock" ? "lock" : "opening") : attr(S, id).device_class || dom(id)), real = new Map();
  const told = (id, kind, active) => { const l = periods(hist.get(id), active); if (!l.length && active(live(id))) l.push({ t: changed(id), end: null, before: changed(id) < from }); return l; };
  if (sums.size) for (const [id, kind] of [...W.doors.map((d) => [d.id, d.kind]), ...W.alarms.map((id) => [id])]) {
    if (sums.has(id)) continue; const k = sort(id, kind), l = told(id, kind, kind === "lock" ? isUnlocked : isOpen); real.set(k, [...(real.get(k) || []), ...l]);
  }
  const own = (id, kind, l) => (sums.has(id) ? l.filter((p) => !(real.get(sort(id, kind)) || []).some((r) => r.t <= p.t + ECHO && (r.end == null || r.end >= p.t - ECHO))) : l);

  // 1. alarms
  const alarm = (id, active, text) => {
    const all = own(id, "", told(id, "", active)).filter((p) => (p.end == null || p.end > from) && p.t <= now);
    if (!all.length) return; const p = all[all.length - 1], on = ongoing(id, p, active);
    rows.push({ key: id, order: on ? 0 : 1, icon: "notice", ent: id, text, word: on ? "Ongoing" : "", alarm: true, t: start(id, p), end: on ? null : p.end });
  };
  for (const id of W.alarms) {
    if (dom(id) === "alarm_control_panel") alarm(id, (s) => s === "triggered", ["The alarm {a} was triggered", { a: q.name(id) }]);
    else alarm(id, (s) => s === "on", [ALARM[attr(S, id).device_class], null, q.name(id)]);
  }

  // 2. doors, gates and locks; windows that are open now are oddities (one row together)
  const windows = [];
  for (const { id, kind, shape } of W.doors) {
    const leaf = kind === "window" || shape === "window" ? "fonster-oppet" : "dorr-oppen", lock = kind === "lock", active = lock ? isUnlocked : isOpen, all = own(id, kind, told(id, kind, active));
    const p = all[all.length - 1], n = q.name(id), on = p && ongoing(id, p, active) && start(id, p) < to - OPEN_LONG, stuck = live(id) === "jammed";
    if (on && kind === "window") windows.push({ id, n, t: start(id, p) });
    else if (on) rows.push({ key: id, order: 2, icon: lock ? "las-oppet" : leaf, ent: id, text: [stuck ? "{a} is jammed" : lock ? "{a} is unlocked" : "{a} is open", { a: n }], word: stuck ? "Jammed now" : lock ? "Unlocked now" : "Open now", t: start(id, p), end: null });
    const used = all.filter((x) => inside(x) && !(on && x === p)), odd = used.filter((x) => unexplained(x.t));
    ordinary += used.length - odd.length;
    if (on || !odd.length) continue;
    const x = odd[odd.length - 1], many = odd.length > 1;
    rows.push({ key: id, order: 3, icon: lock ? "las-oppet" : leaf, ent: id, n: odd.length,
      text: [lock ? (many ? "{a} was unlocked {n} times" : "{a} was unlocked") : many ? "{a} was opened {n} times" : "{a} was opened", { a: n, n: odd.length }], t: x.t, end: x.end, note: admin ? "nobody was home" : "" });
  }

  // 3. somebody at the door. When somebody was at home, or guests are staying, they have opened, unless this screen saw that nobody did.
  for (const { id, mixed: other } of W.bells) {
    const unanswered = (at) => visits.some((v) => Math.abs(v - at) <= SAME_VISIT), all = other ? [] : rings(id, hist.get(id), from, last);
    const own = visits.filter((v) => v >= from && v < last && !all.some((x) => Math.abs(x - v) <= SAME_VISIT)), l = [...all.filter((x) => unanswered(x) || (!q.guests && (!known || empty(x)))), ...own].sort((a, b) => a - b); if (!l.length) continue;
    const missed = l.every((x) => unanswered(x) || empty(x)), n = l.length;
    rows.push({ key: id, order: 4, icon: "notice", ent: id, n, visit: l[n - 1], text: missed ? (n > 1 ? ["{n} missed visits", { n }] : ["Missed visit"]) : n > 1 ? ["Somebody rang the bell {n} times", { n }] : ["Somebody rang the bell"], t: l[n - 1] });
  }
  // 4. parcels. A counter that goes down is not quite a promise: the parcel has come, or waits somewhere to be fetched.
  for (const { id, kind } of W.parcels) {
    const l = hist.get(id);
    if (kind === "seen") {
      const all = periods(l, (s) => s === "on").filter(inside), p = all[all.length - 1]; if (!p) continue; const on = ongoing(id, p, (s) => s === "on");
      rows.push({ key: id, order: 5, icon: "parcel", ent: id, text: ["A parcel was seen"], word: on ? "Still there" : "", t: p.t, end: on ? null : p.end }); continue;
    }
    let had = null, n = 0, at = 0; for (const e of l || []) { const v = DEAD.has(e.s) ? NaN : Number(e.s); if (!Number.isFinite(v) || e.t > to) continue; if (had != null && v < had && e.t >= from) { n += had - v; at = e.t; } had = v; }
    if (n) rows.push({ key: id, order: 5, icon: "parcel", ent: id, text: n > 1 ? ["{n} parcels have probably come", { n }] : ["A parcel has probably come"], t: at });
  }

  // 5. oddities
  const stuck = robotState(S, conf, h);
  if (stuck && stuck.error) rows.push({ key: stuck.ent, order: 6, icon: stuck.lawn ? "mower" : "robot", ent: stuck.ent, text: ["{a} needs help", { a: q.name(stuck.ent) }], word: "Stuck now", t: changed(stuck.ent), end: null });
  windows.sort((a, b) => a.t - b.t);
  if (windows.length) rows.push({ key: "windows", order: 7, icon: "fonster-oppet", ent: windows[0].id, names: windows.map((w) => w.n), text: [windows.length > 1 ? "{a} are open" : "{a} is open", null], word: "Open now", t: windows[0].t, end: null });
  const alone = (a, b) => { let sum = 0; for (let x = a; x < b; x += 10 * MIN) if (empty(x)) sum += Math.min(10 * MIN, b - x); return sum; };
  const lit = [];
  for (const g of W.lamps) {
    let since = null; const ids = [], long = (lit0) => lit0 < to && (now - lit0 >= LIT_LONG || alone(Math.max(lit0, from), to) >= LIT_ALONE);
    for (const id of g.ids) { if (live(id) !== "on" || nightLight(S[id])) continue; const l = periods(hist.get(id), (s) => s === "on"), p = l[l.length - 1]; if (!p || p.end != null) continue; const b = start(id, p); if (long(b) && !S[id].attributes?.entity_id) ids.push(id); if (!since || b < since.t) since = { t: b, id }; }
    if (since && long(since.t)) lit.push({ ...since, n: g.room, ids: ids.length ? ids : [since.id] });
  }
  lit.sort((a, b) => a.t - b.t);
  if (lit.length) rows.push({ key: "lit", order: 8, icon: "lampItem", ent: lit[0].id, names: lit.map((x) => x.n), text: ["{a}: the light has been on for a long time", null], word: "Lit now", t: lit[0].t, end: null, lit: [...new Set(lit.flatMap((x) => x.ids))] });

  // 6. what has finished, and for administrators who came and went
  for (const id of W.robots) {
    if (stuck && stuck.error && stuck.ent === id) continue;
    const p = periods(hist.get(id), (s) => s === "cleaning" || s === "mowing").filter((x) => x.end != null && x.end >= from && x.end <= now && x.end - x.t >= RUN_MIN && stateAt(hist.get(id), x.end) !== "error").pop();
    if (p) rows.push({ key: id, order: 9, icon: dom(id) === "vacuum" ? "robot" : "mower", ent: id, text: ["{a} is done", { a: q.name(id) }], t: p.t, end: p.end });
  }
  if (partOn(conf, "done")) {
    const seen = new Set();   // doneList looks 12 h back: step through a longer period
    for (let at = now; at > from; at -= 12 * H) for (const x of doneList(S, partEnt(conf, "done"), at, h?.entities)) {
      const k = x.kind || x.id; if (x.at < from || seen.has(k)) continue; seen.add(k);
      rows.push({ key: x.id, order: 10, icon: "trestle", ent: x.id, text: x.kind ? [MACHINE[x.kind]] : ["{a} is done", { a: q.name(x.id) }], t: x.at });
    }
  }
  if (admin) for (const id of q.persons) {
    if (id === q.me) continue;
    let b = null, m = null; for (const e of hist.get(id) || []) { if (DEAD.has(e.s)) continue; const home = e.s === "home"; if (b != null && b !== home && e.t >= from && e.t <= to) m = { t: e.t, home }; b = home; }
    if (m) rows.push({ key: id, order: 11, icon: "person", ent: q.entrance || id, person: true, text: [m.home ? "{a} came home" : "{a} left", { a: q.name(id) }], t: m.t });
  }
  rows.sort((a, b) => a.order - b.order || b.t - a.t);
  return { rows: rows.slice(0, MAX_ROWS), more: Math.max(0, rows.length - MAX_ROWS), need: rows.filter((r) => r.order < NEED).length,
    total: safety.length, covered: safety.length - silent.length, silent, ordinary, history: hist.size > 0 };
}
/** The answer in one sentence. calm only when all that is followed is known for the whole period. cut: the history begins after the period does. */
export function headline(r, error, cut = false) {
  if (r && r.need) return { level: "need", text: r.need === 1 ? ["1 thing to know about"] : ["{n} things to know about", { n: r.need }] };
  if (error || !r || !r.history || !r.covered) return { level: "unknown", text: ["Cannot tell whether anything has happened."] };
  if (r.covered < r.total) return { level: "partly", text: ["Nothing has happened according to {a} of {b} sensors.", { a: r.covered, b: r.total }] };
  if (cut) return { level: "partly", text: ["Nothing has happened as far back as the history goes."] };
  return { level: "calm", text: ["Nothing you need to worry about has happened."] };
}

// ---------- the history, once per opening ----------
/** Only changes of state: positions, brightness and the like would be thousands of rows. */
export async function changes(h, ids, from, to) {
  if (!h.callWS) throw new Error("no connection");
  const v = await h.callWS({ type: "history/history_during_period", start_time: new Date(from).toISOString(), end_time: new Date(to).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: true }), out = new Map();
  for (const [id, l] of Object.entries(v || {})) if (l && l.length) out.set(id, l.map((x) => ({ t: (x.lc != null ? x.lc : x.lu) * 1000, s: x.s })));
  return out;
}
const ACTIVE = new Set(["on", "open", "opening", "unlocked", "jammed", "triggered", "cleaning", "mowing"]);
/** The least that has to be asked for. First the people: they say when you left. Then the rest, from that moment on, without the lamps that are off.
 *  Last, of the few things that were open, lit or silent already when you left, what came before: a state that is a day old at most tells since when.
 *  p gets its from, cut and kind here. ask(ids, from, to) -> Map. Returns the history, or null when you were not away after all.
 *  homeOnly: "since when" goes as far back as the question about the people, and not away is all there is to say; p.sure: their history says so. */
export async function least(p, { ids, persons, me, W, states: S, now, home, ask, homeOnly = false }) {
  const limit = now - MAX_DAYS * DAY, day = now - DAY, given = p.from != null, seen = p.seen && now - p.seen >= GAP ? Math.max(p.seen, limit) : 0;
  if (given && p.from < limit) { p.from = limit; p.cut = true; }
  const back = given ? p.from : home ? home - H : 0, first = Math.max(limit, homeOnly ? back : Math.min(day, back, seen || Infinity)), who = [...new Set([...persons, ...(me ? [me] : [])])], lamps = new Set(W.lamps.flatMap((g) => g.ids));
  const rest = ids.filter((id) => !who.includes(id) && !(lamps.has(id) && S[id] && S[id].state === "off")), some = (from) => (rest.length ? ask(rest, from, now) : new Map());
  const hist = who.length ? await ask(who, first, now) : new Map(); if (!hist) return null;
  let more = null;
  if (!given) {
    const a = absence(hist.get(me), p.to);
    if (a && p.to - a.from >= AWAY_MIN && !(p.kind === "home" && Math.abs(a.to - p.to) > 5 * MIN)) { p.from = a.from; p.cut = a.cut; }
    else if (homeOnly) { p.sure = hist.has(me); return null; }
    else {   // not away after all: a restart also changes "last changed"
      if (!hist.size) { more = await some(seen || now - H); if (!more) return null; if (!more.size) return more; }   // no history at all is said, not taken for "not away"
      if (!seen) return null;
      Object.assign(p, { kind: "seen", from: seen, cut: p.seen < limit, to: now });
    }
  }
  // how far back "since when" is answered: a day, and when you had left before that as far as we looked for you
  const from = (l, at) => { let i = l.length - 1; while (i > 0 && l[i].t > at) i--; return l[i].t < at ? [{ ...l[i], t: at }, ...l.slice(i + 1)] : l; };
  const longer = !given && hist.has(me) && (absence(from(hist.get(me), day), p.to) || {}).cut, far = homeOnly ? first : longer ? Math.max(limit, home ? home - H : 0) : day;
  const reach = far > p.from + MIN ? p.from : far, start = Math.max(reach, p.from - MIN), old = [], none = new Set([...W.parcels, ...W.bells].map((x) => x.id));
  more ||= await some(start); if (!more) return null;
  for (const [id, l] of more) {
    const e = l[0]; if (e.t > p.from || reach >= e.t) continue;
    if (DEAD.has(e.s) ? PRESSED.has(dom(id)) : none.has(id) || !ACTIVE.has(e.s)) continue;
    // Home Assistant's "last changed" is not enough: a lock that jams, a door that was silent for a moment and a restart all move it
    if (!lamps.has(id) || l.every((x) => ACTIVE.has(x.s) || DEAD.has(x.s))) old.push(id);
  }
  // "Any door open" is only a row when no door of its own was behind it, also before you left
  if (old.some((id) => W.sums && W.sums.has(id))) for (const id of [...W.doors.map((d) => d.id), ...W.alarms]) if (more.has(id) && !old.includes(id)) old.push(id);
  if (old.length) { const past = await ask(old, reach, start); if (!past) return null; for (const [id, l] of past) more.set(id, [...l.filter((e) => e.t < more.get(id)[0].t), ...more.get(id)]); }
  for (const [id, l] of hist) hist.set(id, from(l, reach));   // where somebody was long before that says nothing about today, when they have been silent since
  return new Map([...hist, ...more]);
}
const KEPT = new Map();   // the last answer per account: Home Assistant builds a new card when we come back from another view, and that is no new opening

export class Away {
  /** o: { hass(), admin(), conf(), persons(h), watch(h), name(id), changed(), homeOnly, prepare(h)?, entrance(h)?, visits()?, reuse(from, ids, now)?: a history that is already here, or null,
   *  least: ask with least() instead of for everything at once } */
  constructor(o) { this.o = o; this.nr = 0; this.calls = 0; this.p = this.hist = this.r = null; this.error = false; }
  key(h = this.o.hass()) { return "windowlit-away:" + ((h && h.user && h.user.id) || ""); }
  store() { try { const v = JSON.parse(localStorage.getItem(this.key()) || "{}"); return v && typeof v === "object" ? v : {}; } catch (e) { return this.mem || {}; } }
  save(v) { this.mem = { ...this.store(), ...v }; try { localStorage.setItem(this.key(), JSON.stringify(this.mem)); } catch (e) { /* private mode: until the page is reloaded */ } }
  kept() { return this.key() + (this.o.homeOnly ? "|home" : ""); }
  /** This page has seen you at home: the next time you come home the history need not go further back than this. */
  atHome(now = Date.now()) {
    const h = this.o.hass(), me = personOf(h), s = me && h.states[me]; if (!s || s.state !== "home") return;
    const st = this.store(), at = ms(s.last_changed); if (st.home >= at && now - st.home < 10 * MIN) return;
    this.save(st.home < at ? { before: st.home, home: now } : { home: now });
  }
  get ready() { return !!this.hist || this.error; }
  /** Shown for half an hour, and only as long as you are at home. */
  get over() { return !!this.p && Date.now() - this.p.at >= KEEP; }
  clear() { this.nr++; this.p = this.hist = this.r = null; this.error = false; }
  close() { const now = Date.now(); this.save({ closed: now, open: null, seen: now }); this.clear(); }

  /** One opening: decide the period, get the history (one that is already here, or one request), say so. */
  async run(again) {
    const h = this.o.hass(), now = Date.now(); if (!h || !h.states) return; this.clear();
    const nr = this.nr, gone = () => nr !== this.nr, st = this.store(), me = personOf(h), homeOnly = !!this.o.homeOnly;
    let p = again || decide({ states: h.states, me, seen: this.o.seen ? this.o.seen() : 0, closed: st.closed || 0, open: st.open, now, homeOnly });
    if (!p) { this.atHome(now); return this.o.changed(); }
    if (homeOnly && !again && p.kind === "home" && p.from == null && st.none === p.to) { this.atHome(now); return this.o.changed(); }   // answered already, before the page was loaded anew
    p = { at: now, ...p }; this.p = p; const kept = again ? null : KEPT.get(this.kept());
    if (kept && kept.kind === p.kind && kept.to === p.to && homeOnly) { if (!kept.hist) { this.clear(); return; } Object.assign(p, { from: kept.from, cut: kept.cut }); this.show(kept.hist); return this.o.changed(); }
    this.o.changed(); loadLanguage(h).then((x) => { if (x && !gone()) this.o.changed(); }, () => {});
    try {
      if (this.o.prepare) await this.o.prepare(h); if (gone()) return;
      const persons = this.o.persons(h), W = this.o.watch(h);
      const ids = [...new Set([...W.doors, ...W.bells, ...W.parcels].map((d) => d.id).concat(W.alarms, W.lamps.flatMap((g) => g.ids), W.robots, persons, me ? [me] : []))];
      let hist = this.o.reuse ? await this.o.reuse(p.from, ids, now) : null, asked = false; if (gone()) return;
      const away = () => absence(hist.get(me), p.to), limit = now - MAX_DAYS * DAY, ask = async (from) => { if (asked) return hist; asked = true; this.calls++; return changes(this.o.hass(), ids, from, now); };
      let a = hist && p.from == null ? away() : null, done = false;
      if (this.o.least && (!hist || (a && a.cut))) {
        const part = async (l, from, to) => { this.calls++; const x = await changes(this.o.hass(), l, from, to); return gone() ? null : x; };
        hist = await least(p, { ids, persons, me, W, states: h.states, now, home: st.home < p.to ? st.home : st.before, ask: part, homeOnly }); if (gone()) return;
        if (!hist) { if (homeOnly) this.notAway(p, now); this.clear(); return this.o.changed(); }
        done = true;
      } else if (!hist || (a && a.cut)) {
        // when this page last saw you at home is before you left: no need to look further back (an hour more, for clocks that differ)
        const home = st.home < p.to ? st.home : st.before; let from = p.from == null ? Math.max(limit, p.kind !== "seen" && home ? home - H : 0) : p.from;
        if (from < limit) { from = p.from = limit; p.cut = true; }
        hist = await ask(from); if (gone()) return;
        if (p.from == null) a = away();
      }
      if (p.from == null && !done) {
        if (!a || p.to - a.from < AWAY_MIN || (p.kind === "home" && Math.abs(a.to - p.to) > 5 * MIN)) {   // not away after all: a restart also changes "last changed"
          if (homeOnly) { this.notAway(p, now); this.clear(); return this.o.changed(); }
          if (hist.size) { if (!(p.seen && now - p.seen >= GAP)) { this.clear(); return this.o.changed(); } p.kind = "seen"; p.from = Math.max(p.seen, limit); p.cut = p.seen < limit; p.to = now; const first = Math.min(...[...hist.values()].map((l) => l[0].t)); if (first > p.from + MIN) hist = await ask(p.from); if (gone()) return; }
        } else { p.from = a.from; p.cut = a.cut; }
      }
      this.sinceSeen(p, now); this.atHome(now); this.show(hist);
      if (p.from != null) { this.save({ open: { kind: p.kind, from: p.from, to: p.to, at: p.at, cut: !!p.cut } }); KEPT.set(this.kept(), { kind: p.kind, to: p.to, from: p.from, cut: p.cut, hist }); }
    } catch (e) {
      if (gone()) return;
      console.warn("windowlit: while you were away", e); this.sinceSeen(p, now); this.error = true; this.hist = null; this.r = null;
    }
    this.o.changed();
  }
  /** Home only: this coming home was none (a short walk, a restart). The same question is not asked again, and when the history was there to say so not after a reload either. */
  notAway(p, now) { KEPT.set(this.kept(), { kind: p.kind, to: p.to, hist: null }); this.atHome(now); if (p.sure) this.save({ none: p.to }); }
  show(hist) { this.hist = hist; this.last = null; this.follow(); }
  // when I left is only in the history: without it, answer for the time since this screen was last looked at
  sinceSeen(p, now) { if (p.from == null && p.seen) Object.assign(p, { kind: "seen", from: p.seen, to: now }); }

  /** For every new state of the home: a door that closes while the list is open must not stay "open now". True when the answer may be another. */
  follow() {
    const h = this.o.hass(); if (!this.hist || !h || h.states === this.last) return false;
    this.last = h.states; let fresh = false;
    for (const [id, l] of this.hist) { const s = h.states[id], e = l[l.length - 1]; if (!s || s.state === e.s) continue; l.push({ t: Math.max(ms(s.last_changed), e.t), s: s.state }); fresh = true; }
    if (!fresh && this.r) return false;
    const S = h.states, conf = this.o.conf() || {}, W = this.o.watch(h);
    this.r = this.p.from == null ? null : report({ h, hist: this.hist, states: S, from: this.p.from, to: this.p.to, now: Date.now(), admin: this.o.admin(), me: personOf(h), persons: this.o.persons(h), guests: guestOn(S, conf), conf, watch: W,
      visits: this.o.visits ? this.o.visits() : [], entrance: this.o.entrance && this.o.entrance(h, W), name: (id) => this.o.name(id) });
    return true;
  }

  // ---------- the words ----------
  T(s, v) { return t(this.o.hass(), s, v); }
  time(at) {
    const h = this.o.hass(), k = hhmm(h, new Date(at)), days = daysFrom(new Date(), at, zoneOf(h)); if (days === 0) return k;
    if (days === -1) return this.T("yesterday {k}", { k });
    return `${dateText(h, at, { weekday: "short", day: "numeric", month: "short" }).replace(/\.$/, "")} ${k}`;
  }
  span(a, b) { return this.T("{a}–{b}", { a: this.time(a), b: sameDay(a, b, zoneOf(this.o.hass())) ? hhmm(this.o.hass(), b) : this.time(b) }); }
  long(v) { const m = Math.round(v / MIN); return m < 60 ? this.T("{n} min", { n: Math.max(1, m) }) : m < 48 * 60 ? this.T("{n} h", { n: Math.round(m / 60) }) : this.T("{n} days", { n: Math.round(m / 1440) }); }
  when(r) {
    if (r.end === null) return `${this.T("since {a}", { a: this.time(r.t) })} · ${this.long(Date.now() - r.t)}`;
    const s = r.end && r.end - r.t >= MIN ? this.span(r.t, r.end) : this.time(r.t); return r.n > 1 ? this.T("latest {a}", { a: s }) : s;
  }
  /** Everything a view says: { title, ready, level, answer, rows: [{ row, icon, text, word, sub }], more, lines, retry, travel }, or null when there is nothing to show. */
  words() {
    const p = this.p, r = this.r, h = this.o.hass(); if (!p) return null; const T = (s, v) => this.T(s, v), ready = this.ready, admin = this.o.admin(), top = headline(r, this.error, p.cut), lines = [];
    const until = p.kind === "home" ? this.time(p.to) : T("now"), period = p.from == null ? T("until {a}", { a: until }) : p.kind === "home" ? this.span(p.from, p.to) : T("{a}–{b}", { a: this.time(p.from), b: until });
    if (!ready) lines.push(period);
    else if (this.error) lines.push(`${period} · ${T("The history could not be fetched from Home Assistant.")}`);
    else if (r && !r.total) lines.push(`${period} · ${T("The home has no locks, doors, windows or alarms to follow.")}`);
    else if (!r || !r.history || !r.covered) lines.push(`${period} · ${T("Home Assistant has no history for this period.")}`);
    else {
      lines.push(`${period} · ${T("Locks, doors, windows and alarms checked: {n}", { n: r.covered })}`);
      if (r.silent.length) lines.push(T("Did not answer the whole time: {a}.", { a: listCard(h, r.silent.map((id) => this.o.name(id))) }));
      lines.push(admin && r.ordinary ? T("Doors and locks used by somebody at home are not counted ({n} times).", { n: r.ordinary }) : T("Doors and locks used by somebody at home are not counted."));
    }
    if (p.cut && ready && !this.error) lines.push(T("There is no history before {a}. What happened earlier is not known.", { a: this.time(p.from) }));
    const text = ({ text: [s, v, name], names }) => (name ? `${T(s)}: ${name}` : T(s, names ? { a: listCard(h, names) } : v || undefined));
    return { title: T(p.kind === "seen" ? "Since you last looked" : "While you were away"), ready, level: ready ? top.level : "loading", answer: ready ? T(...top.text) : T("Checking what has happened …"), lines,
      rows: (r ? r.rows : []).map((x) => ({ row: x, icon: x.icon, text: text(x), word: x.word ? T(x.word) : "", sub: [x.lit?.length === 1 ? this.o.name(x.lit[0]) : "", this.when(x), x.note ? T(x.note) : ""].filter(Boolean).join(" · ") })),
      more: r && r.more ? T("{n} more do not fit here.", { n: r.more }) : "", retry: this.error, travel: ready && admin && !!r && r.history };
  }
}
