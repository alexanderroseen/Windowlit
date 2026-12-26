// Today and tomorrow on Home: at most three things from the calendars named in the dashboard's setting. Without that setting nothing is read and nothing is shown,
// because guests see the wall tablet too. Bins and parcels have rows of their own in the state card.
//   chosen(c)                              the calendars in the setting: calendars: ["calendar.family", { entity, name }]
//   readCalendar(h, id, now)               the events of today and tomorrow, asked of Home Assistant
//   agendaNow(h, events, now)              what is left of them, in the order they matter, each with its time in words
//   Agenda                                 keeps the answers and asks again; html() draws them
// A calendar that cannot be read says so. It is never drawn as a day with nothing in it.
import { entries, dead, starting, nameOf } from "./dashboard-state.js";
import { esc } from "./text.js";
import { t, hhmm, byName, dateText, zoneOf } from "./lang.js";
import { daysFrom, midnight, wallTime } from "./night-hours.js";

export const ROWS = 3, FRESH_MS = 5 * 60e3, RETRY_MS = 60e3, CHANGED_MS = 5e3, ANSWER_MS = 15e3;
const NEAR_MS = 18 * 36e5;   // a party that ends at 00:30 needs no date

export const CSS = `
  .home .agenda{flex:none}.home .agenda:empty{display:none}.home .agenda ul{display:flex;gap:12px;margin:0;padding:0;list-style:none}.home .agenda li{flex:1 1 0;min-width:0;padding:10px 14px}
  .home .agenda small{display:flex;flex-wrap:wrap;gap:0 10px;font-size:.9375rem;color:var(--d-dim)}.home .agenda small span:first-child{flex:1;min-width:min-content}.home .agenda .now small span:first-child{color:var(--d-text);font-weight:600}
  .home .agenda b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere;margin-top:2px;font-weight:600;line-height:1.25}
  .home .agenda:not(:empty)+.tiles{flex:0 0 auto}
  .narrow .home .agenda ul{flex-direction:column;gap:0;padding:4px 16px;border-radius:20px;background:var(--d-card)}.narrow .home .agenda li{flex:none;padding:8px 0;border-radius:0;background:none}.narrow .home .agenda li+li{border-top:1px solid var(--d-line)}.narrow .home .agenda b{-webkit-line-clamp:4}
`;

export function chosen(c) {
  const bins = new Set(entries(c.bins).map((x) => x.entity)), seen = new Set();
  return entries(c.calendars).filter((x) => x.entity.startsWith("calendar.") && !bins.has(x.entity) && !seen.has(x.entity) && seen.add(x.entity));
}

// "2026-12-24" is a day where times are told (z), wherever Home Assistant is. new Date() would read it as midnight in Greenwich.
const time = (x, z) => {
  const s = x && typeof x === "object" ? x.dateTime || x.date : x, m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || "");
  return m ? { at: wallTime(+m[1], m[2] - 1, +m[3], 0, 0, z), whole: true } : { at: Date.parse(s), whole: false };
};
/** { title, start, end, whole } or null. The end of a whole day is the midnight after it. */
export function eventOf(x, z) {
  const a = time(x && x.start, z), b = time(x && x.end, z); if (!Number.isFinite(a.at)) return null;
  const end = Number.isFinite(b.at) && b.at > a.at ? b.at : a.whole ? midnight(a.at, 1, z) : a.at; return { title: String(x.summary || "").trim(), start: a.at, end, whole: a.whole };
}
export async function readCalendar(h, id, now = Date.now()) {
  const z = zoneOf(h), q = `start=${encodeURIComponent(new Date(midnight(now, 0, z)).toISOString())}&end=${encodeURIComponent(new Date(midnight(now, 2, z)).toISOString())}`; let timer;
  const late = new Promise((r, no) => { timer = setTimeout(() => no(new Error("no answer")), ANSWER_MS); });
  try { const l = await Promise.race([h.callApi("GET", `calendars/${id}?${q}`), late]); if (!Array.isArray(l)) throw new Error("not a list"); return l.map((x) => eventOf(x, z)).filter(Boolean); } finally { clearTimeout(timer); }
}

/** What goes on now, then what comes today, then what lasts the whole day, then the same for tomorrow. An appointment is never pushed out by "Week 52". */
export function agendaNow(h, events, now = Date.now()) {
  const z = zoneOf(h), last = midnight(now, 2, z), seen = new Set(), out = [];
  for (const x of events) {
    if (x.end <= now || x.start >= last) continue;
    const same = [x.title, x.start, x.end].join("|"); if (seen.has(same)) continue; seen.add(same);   // one invitation in two calendars
    const n = Math.max(0, daysFrom(now, x.start, z)), on = !x.whole && x.start <= now, k = hhmm(h, x.start);
    const when = on ? t(h, "Now, until {k}", { k: x.end - now < NEAR_MS || !daysFrom(now, x.end, z) ? hhmm(h, x.end) : `${dateText(h, x.end, { day: "numeric", month: "short" })} ${hhmm(h, x.end)}` }) : x.whole ? t(h, n ? "Tomorrow, all day" : "Today, all day") : `${t(h, n ? "Tomorrow" : "Today")} ${k}`;
    out.push({ ...x, on, when, rank: n * 2 + (x.whole ? 1 : 0) });
  }
  return out.sort((a, b) => a.rank - b.rank || a.start - b.start || a.end - b.end || byName(a.title, b.title));
}

/** rows: { when, title, who, on }. more: how many there was no room for. A silent calendar always has a row. */
export function agendaRows(h, list, answers, now = Date.now()) {
  if (!list.length) return { rows: [], more: 0 };
  const wait = starting(h), silent = [], events = []; let loading = false;
  for (const x of list) { const a = answers.get(x.entity); if (dead(h, x.entity)) { if (wait) loading = true; else silent.push(x); } else if (!a || (!a.events && !a.bad)) loading = true; else if (a.bad) silent.push(x); else for (const e of a.events) events.push({ ...e, who: x.name || "" }); }
  const all = agendaNow(h, events, now), room = ROWS - (silent.length ? 1 : 0), rows = all.slice(0, room).map((x) => ({ when: x.when, title: x.title || t(h, "Busy"), who: x.who, on: x.on }));
  if (silent.length) rows.push({ when: silent.map((x) => nameOf(h, x)).join(", "), title: t(h, "Not responding"), who: "", on: false });
  if (!rows.length) rows.push({ when: t(h, "Today and tomorrow"), title: t(h, loading ? "Loading …" : "Nothing planned"), who: "", on: false });
  return { rows, more: Math.max(0, all.length - room) };
}
export function agendaHtml(h, { rows, more }) {
  if (!rows.length) return ""; const last = rows.length - 1;
  return `<ul aria-label="${esc(t(h, "Today and tomorrow"))}">${rows.map((r, i) => `<li class="card${r.on ? " now" : ""}"><small><span>${esc([r.when, r.who].filter(Boolean).join(" · "))}</span>${more && i === last ? `<span>${esc(t(h, "{n} more", { n: more }))}</span>` : ""}</small><b>${esc(r.title)}</b></li>`).join("")}</ul>`;
}

export class Agenda {
  constructor(c, redraw) { this.list = chosen(c); this.redraw = redraw; this.answers = new Map(); }
  /** Asks the calendars whose answer is old: after five minutes, a minute after a failure, on a new day, and when Home Assistant says that the calendar has changed. */
  ask(h, now = Date.now()) {
    const today = midnight(now, 0, zoneOf(h));
    for (const x of this.list) {
      const e = x.entity, s = h.states[e]; let a = this.answers.get(e); if (!a) this.answers.set(e, (a = { at: -Infinity })); if (a.asking || dead(h, e)) continue;
      const age = now - a.at; if (age >= 0 && age < (a.bad ? RETRY_MS : FRESH_MS) && a.day === today && (a.state === s || age < CHANGED_MS)) continue;
      Object.assign(a, { asking: true, at: now, day: today, state: s });
      Promise.resolve().then(() => readCalendar(h, e, now)).then((events) => { a.events = events; a.bad = false; }, (err) => { console.warn("windowlit dashboard:", e, err); a.events = null; a.bad = true; }).then(() => { a.asking = false; this.redraw(); });
    }
  }
  /** The contact has been away: what the calendars said before may be old. */
  stale() { for (const a of this.answers.values()) a.at = -Infinity; }
  html(h, now = Date.now()) { return agendaHtml(h, agendaRows(h, this.list, this.answers, now)); }
}
