// One room's day in Time travel: when it was used, when its lamps were lit, and what the history does not know. The numbers are room-day.js's, from the
// history Time travel fetches when it is opened: nothing is asked for here. Not known is written "Not known" and drawn striped, never as empty.
import { roomDay, roomSources, dayOf } from "./room-day.js";
import { TIME_COLOR } from "./style.js";
import { esc } from "./text.js";
import { hhmm, loc, t } from "./lang.js";

const MIN = 60e3, MOST = 6, NAMED = 4;
const CSS = `
  .tidrum{flex:1 1 100%}.tidrum .tidfilt select{max-width:100%}
  .tidrum dl{margin:8px 0 0}.tidrum dt{margin-top:10px;font-size:var(--sg-fs-s);color:var(--sg-text-2)}.tidrum dd{margin:0;overflow-wrap:break-word}.tidrum dd b{font-weight:600}.tidrum dd small{display:block;font-size:var(--sg-fs-s);color:var(--sg-text-2)}
  .tidrum svg.strip{display:block;width:100%;height:14px;margin:4px 0;background:var(--sg-rityta);border-radius:3px}
  .tidrum .scale{display:flex;justify-content:space-between;font-size:var(--sg-fs-s);color:var(--sg-text-3)}
`;

/** The time that is shown: what has been fetched, and of seven days the one Time travel stands on. */
export function interval({ modeKey, from, to, t: at, histFrom = from }, now = Date.now()) {
  if (modeKey !== "7d") return { from, to }; const d = dayOf(at ?? now); return { from: Math.max(d.from, histFrom), to: d.to };
}
export function length(h, v) { const m = Math.max(1, Math.round(v / MIN)), a = Math.floor(m / 60), b = m % 60; return [a && t(h, "{n} h", { n: a }), (b || !a) && t(h, "{n} min", { n: b })].filter(Boolean).join(" "); }
/** How long, in words: null is not known, 0 is known, and with holes in the history it is "at least". */
export const howLong = (h, m, none) => (m.ms === null ? t(h, "Not known") : !m.ms ? t(h, none) : m.atLeast ? t(h, "At least {a}", { a: length(h, m.ms) }) : length(h, m.ms));

/** day: from roomDay(). name(id): the name of a sensor. */
export function dayHtml(h, day, name) {
  const span = day.to - day.from, x = (at) => Math.max(0, Math.min(1000, ((at - day.from) / span) * 1000)), k = (at) => (new Date(at).toDateString() === new Date(day.to - 1).toDateString() ? hhmm(h, at) : `${new Date(at).toLocaleDateString(loc(h), { weekday: "short" }).replace(/\.$/, "")} ${hhmm(h, at)}`);
  const said = (p) => (p.before && p.after ? t(h, "the whole time") : p.before ? t(h, "until {a}", { a: k(p.to) }) : p.after && day.live ? t(h, "since {a}", { a: k(p.from) }) : p.to - p.from < MIN ? k(p.from) : t(h, "{a}–{b}", { a: k(p.from), b: hhmm(h, p.to) }));
  const strip = (m, colour) => `<svg class="strip" viewBox="0 0 1000 14" preserveAspectRatio="none" aria-hidden="true">${m.periods.map((p) => `<rect x="${x(p.from).toFixed(1)}" y="0" width="${Math.max(3, x(p.to) - x(p.from)).toFixed(1)}" height="14" fill="${colour}"/>`).join("")}${m.gaps.map((g) => { let s = ""; for (let i = x(g.from); i < x(g.to); i += 10) s += `M${i.toFixed(1)} 0h${Math.min(4, x(g.to) - i).toFixed(1)}v14h-${Math.min(4, x(g.to) - i).toFixed(1)}z`; return `<path d="${s}" fill="${TIME_COLOR.weather}"/>`; }).join("")}</svg>`;
  const part = (title, m, none, missing, colour) => {
    if (!m) return `<dt>${esc(t(h, title))}</dt><dd>${esc(t(h, missing))}</dd>`; const l = m.periods, more = l.length - MOST;
    return `<dt>${esc(t(h, title))}</dt><dd><b>${esc(howLong(h, m, none))}</b>${strip(m, colour)}${l.length ? `<small>${esc(l.slice(-MOST).map(said).join(", "))}${more > 0 ? ` · ${esc(t(h, "{n} earlier", { n: more }))}` : ""}</small>` : ""}</dd>`;
  };
  if (!day.used && !day.lights) return `<p class="ovs">${esc(t(h, "Home Assistant has no motion sensor and no lights in this room."))}</p>`;
  const own = new Set([...(day.motion || []), ...(day.lights ? day.lights.lamps.map((l) => l.entity) : [])]), holes = day.missing.sources.filter((s) => own.has(s.entity) && s.ms >= MIN), striped = [day.used, day.lights].some((m) => m && m.gaps.length);
  const gone = holes.length ? holes.slice(0, NAMED).map((s) => `${name(s.entity)}: ${s.ms >= span - MIN ? t(h, "the whole time") : length(h, s.ms)}`).join(", ") + (holes.length > NAMED ? ` · ${t(h, "{n} more", { n: holes.length - NAMED })}` : "") : t(h, "Nothing is missing.");
  return `<dl>${part("The room was used", day.used, "No motion", "There is no motion sensor in the room.", TIME_COLOR.motion)}${part("The lights were on", day.lights, "Not lit", "There are no lights in the room.", TIME_COLOR.light)}<dt>${esc(t(h, "Missing in the history"))}</dt><dd>${esc(gone)}${striped ? `<small>${esc(t(h, "Striped = not known"))}</small>` : ""}</dd></dl>`
    + `<div class="scale" aria-hidden="true"><span>${esc(k(day.from))}</span><span>${esc(day.live ? t(h, "now") : hhmm(h, day.to - MIN))}</span></div>`;
}

export class RoomDayView {
  constructor(time) {
    this.time = time; const k = (this.k = time.k), el = (this.el = document.createElement("details")), last = k._statusRow && k._statusRow.latest;
    this.id = k._selected || (last && last[0]) || ""; el.className = "ovlista tidrum"; el.innerHTML = `<style>${CSS}</style><summary>A room's day</summary><label class="tidfilt"><span></span> <select></select></label><div class="day"></div>`;
    time.el.itemList.before(el); el.addEventListener("toggle", () => this.draw()); this.sel = el.querySelector("select"); this.sel.addEventListener("change", () => { this.id = this.sel.value; this.draw(); });
  }
  /** The room as Home Assistant knows it: its area, else the area most of its lamps are in. */
  room(g) { const R = this.k._data.regions || {}, area = Object.keys(R).find((a) => g.room.includes(R[a])); return area ? { area_id: area } : { light: g.light }; }
  /** Its sensors and lamps. A lamp that stands in the room in the model but has no area in Home Assistant is in the room all the same. */
  sources(h, g) {
    const s = roomSources(h, this.room(g)), has = new Set(s.lights.map((l) => l.entity));
    const more = g.light.filter((id) => h.states[id] && !has.has(id) && !Array.isArray(h.states[id].attributes?.entity_id)).map((id) => ({ entity: id, name: this.k._name(id) }));
    return more.length ? { ...s, lights: [...s.lights, ...more] } : s;
  }
  title(h) {
    const T = this.time; if (T.modeKey === "24h") return t(h, "The last 24 hours");
    return new Date(interval(T).from).toLocaleDateString(loc(h), { weekday: "long", day: "numeric", month: "long" });
  }
  draw() {
    const T = this.time, k = this.k, h = k._hassLive || k._hass, groups = (k._data && k._data.roomGroups) || []; if (!h || !h.states) return; this.el.hidden = !groups.length;
    const g = groups.find((x) => x.id === this.id), iv = interval(T), sig = [this.el.open, this.id, T.hist ? T.ver : "-", T.modeKey, iv.from, T.modeKey === "7d" ? 0 : iv.to, Math.floor(Date.now() / MIN), loc(h), groups.length, T.errorText].join("|"); if (sig === this.sig) return; this.sig = sig;
    const put = (el, s) => { if (el.textContent !== s) el.textContent = s; };
    put(this.el.querySelector("summary"), g ? `${t(h, "A room's day")}: ${g.nameLabel}` : t(h, "A room's day")); put(this.el.querySelector("label span"), t(h, "Room"));
    const options = `<option value="">${esc(t(h, "Choose a room"))}</option>` + groups.map((x) => `<option value="${esc(x.id)}">${esc(x.nameLabel)}</option>`).join(""); if (options !== this.options) { this.options = options; this.sel.innerHTML = options; } this.sel.value = g ? g.id : "";
    if (!this.el.open) return; let html = "";
    if (g) {
      const now = Date.now(), to = Math.min(iv.to, now), sources = this.sources(h, g), head = `<p class="ovs">${esc(this.title(h))}</p>`;
      if (T.hist == null) html = `<p class="ovs" role="status">${esc(t(h, "Loading …"))}</p>`;
      else if (T.errorText) html = `<p class="ovs" role="status">${esc(t(h, T.errorText))}</p>`;
      else if (to <= iv.from) html = head + `<p class="ovs">${esc(t(h, "This day has not come yet."))}</p>`;
      else html = head + dayHtml(h, { ...roomDay(T.hist, sources, iv.from, iv.to, now), motion: sources.motion.map((x) => x.entity) }, (id) => k._name(id));
    }
    if (html !== this.html) { this.html = html; this.el.querySelector(".day").innerHTML = html; }
  }
}
