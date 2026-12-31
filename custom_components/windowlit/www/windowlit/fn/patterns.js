

import { esc, nameOn } from "../overview.js";
import { retrieveHistoryLog, entry, HISTORY_LOG_FULL_DAY } from "./time.js";
import { say, hhmm, loadLanguage } from "./lang.js";
import { SAT_SUN, daysOff } from "./land.js";

const MIN = 60e3, FULL_DAY = 24 * 60 * MIN;
const WINDOW_PANE = 20;
const SHARE = 0.7;
const LEAST = { alla: 5, weekday: 4, weekend: 3 };
const MAX_SUGGESTION = 12, FIRST_ONES = 5;
const HIDDEN_ONES = "sg_monster_dolda", LOOKING = "Looking for habits in history … (a few seconds)";

const DOM = {
  light: ["on", "off", ["turns on", "turn on "], ["turns off", "turn off "], "turn_on", "turn_off"],
  switch: ["on", "off", ["is turned on", "are turned on"], ["is turned off", "are turned off"], "turn_on", "turn_off"],
  fan: ["on", "off", ["is turned on", "are turned on"], ["is turned off", "are turned off"], "turn_on", "turn_off"],
  cover: ["open", "closed", ["opens", "open "], ["closes", "close "], "open_cover", "close_cover"],
};
// Whole sentences, so that a language can put the words in its own order. {b} is the verb from DOM; a space after a verb means "several devices" (its own line in the language pack).
const GROUP = {
  alla: ["{a} {b} at {c} every day", "{n} of {m} days", "at least {n} of {m} days"],
  weekday: ["{a} {b} at {c} on weekdays", "{n} of {m} weekdays", "at least {n} of {m} weekdays"],
  weekend: ["{a} {b} at {c} on weekends", "{n} of {m} weekend days", "at least {n} of {m} weekend days"],
};
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
/** The days of the automation, from Monday, or null for every day. off: the days off in the country of the home (land.js). */
const week = (group, off = SAT_SUN) => (group === "alla" ? null : DAYS.filter((_, i) => off.includes((i + 1) % 7) === (group === "weekend")));
const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16m-.5 3v5.4l4.3 2.6.8-1.3-3.6-2.1V7zM4 4l2 2-1.4 1.4-2-2z"/></svg>';
const roundTo = (m) => Math.min(1435, Math.max(0, Math.round(m / 5) * 5));
const spacing = (a, b) => { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); };

const fmtCache = {};
function parts(t, tz) {
  let f = tz && fmtCache[tz];
  if (tz && f === undefined) { try { f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }); } catch (e) { f = null; } fmtCache[tz] = f; }
  if (f) { const p = {}; for (const x of f.formatToParts(new Date(t))) p[x.type] = +x.value; return { day: new Date(p.year, p.month - 1, p.day).getTime(), m: (p.hour % 24) * 60 + p.minute }; }
  const d = new Date(t); return { day: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), m: d.getHours() * 60 + d.getMinutes() };
}
const kl = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const clock = (m) => hhmm(null, new Date(2026, 0, 1, Math.floor(m / 60), m % 60));   // shown; kl() is for the automation
const midnight = (t) => new Date(t).setHours(0, 0, 0, 0);
const readHiddenOnes = () => { try { return new Set(JSON.parse(localStorage.getItem(HIDDEN_ONES) || "[]").map((k) => k.replace(/^pa\|/, "turnedOn|").replace(/^av\|/, "of|").replace("|vardag|", "|weekday|").replace("|helg|", "|weekend|"))); } catch (e) { return new Set(); } };
const saveHiddenOnes = (s) => { try { localStorage.setItem(HIDDEN_ONES, JSON.stringify([...s])); } catch (e) {} };

export function findHabit(events, days, group) {
  const set = new Set(days), h = events.filter((e) => set.has(e.day)), of = days.length;
  let bestOf = null;
  for (const c of h) {
    const per = new Map();
    for (const e of h) {
      const d = spacing(e.m, c.m); if (d > WINDOW_PANE) continue;
      const m = c.m + ((((e.m - c.m) % 1440) + 1440 + 720) % 1440 - 720);
      if (!per.has(e.day) || d < Math.abs(per.get(e.day) - c.m)) per.set(e.day, m);
    }
    const v = [...per.values()].sort((a, b) => a - b), spanWidth = v[v.length - 1] - v[0];
    if (!bestOf || v.length > bestOf.n || (v.length === bestOf.n && spanWidth < bestOf.spanWidth)) bestOf = { n: v.length, spanWidth, v };
  }
  if (!bestOf || bestOf.n < LEAST[group] || bestOf.n / of < SHARE) return null;
  const median = bestOf.v[Math.floor(bestOf.v.length / 2)];
  const norm = (m) => ((m % 1440) + 1440) % 1440;
  return { group, n: bestOf.n, of, time: roundTo(norm(median)), from: norm(bestOf.v[0]), to: norm(bestOf.v[bestOf.v.length - 1]) };
}

/** Does what happens "every day" only happen on the working days? Then the days it was missed are days off, and an automation for every day would wake somebody on them. */
function onlyWork(events, days, v) {
  if (!days.length) return false; const width = (((v.to - v.from) % 1440) + 1440) % 1440, hit = new Set(events.filter((e) => (((e.m - v.from) % 1440) + 1440) % 1440 <= width).map((e) => e.day));
  return days.filter((d) => hit.has(d)).length / days.length < SHARE;
}
/** off: the days off in the country of the home, 0 = Sunday. */
export function suggestion(reply, states, now = Date.now(), tz, off = SAT_SUN) {
  const out = [], today = parts(now, tz).day;
  for (const [id, rad] of Object.entries(reply || {})) {
    const D = DOM[id.split(".")[0]]; if (!D || !rad || rad.length < 2) continue;
    const arr = rad.map(entry), first = midnight(parts(arr[0].u, tz).day + FULL_DAY + 3600e3);
    const days = []; for (let d = first; d < today; d = midnight(d + FULL_DAY + 3600e3)) days.push(d);
    if (days.length < 5) continue;
    const weekend = (d) => off.includes(new Date(d).getDay());
    const G = { alla: days, weekday: days.filter((d) => !weekend(d)), weekend: days.filter(weekend) };
    for (const [type, to, from] of [["turnedOn", D[0], D[1]], ["of", D[1], D[0]]]) {

      const hand = []; let previous = null;
      for (const p of arr) {
        if (p.s === to && previous === from) { const x = parts(p.t, tz); if (x.day < today) hand.push(x); }
        if (p.s === D[0] || p.s === D[1]) previous = p.s; else if (p.s === "unavailable" || p.s === "unknown") previous = null;
      }
      if (hand.length < 3) continue;
      const alla = findHabit(hand, G.alla, "alla");
      const work = !alla || onlyWork(hand, G.weekend, alla) ? findHabit(hand, G.weekday, "weekday") : null;
      const habits = alla && !work ? [alla] : [work, findHabit(hand, G.weekend, "weekend")].filter(Boolean);
      for (const v of habits) out.push(Object.assign(v, off === SAT_SUN ? {} : { off }, { ent: id, ents: [id], type, nameLabel: nameOn({ states }, id) }));
    }
  }
  return strikeTogether(out).sort((a, b) => b.n / b.of - a.n / a.of || b.ents.length - a.ents.length || a.time - b.time);
}

const MULTI = {
  light: ["{a} and 1 more light", "{a} and {n} more lights"], switch: ["{a} and 1 more switch", "{a} and {n} more switches"],
  fan: ["{a} and 1 more fan", "{a} and {n} more fans"], cover: ["{a} and 1 more garage door or blind", "{a} and {n} more garage doors or blinds"],
};
function strikeTogether(itemList) {
  const per = new Map();
  for (const f of itemList) { const k = `${f.ent.split(".")[0]}|${f.type}|${f.group}`; if (!per.has(k)) per.set(k, []); per.get(k).push(f); }
  const out = [];
  for (const l of per.values()) {
    l.sort((a, b) => a.time - b.time);
    let cluster = [];
    const empty = () => {
      if (!cluster.length) return;
      const f0 = cluster[0], n = cluster.length, dom = f0.ent.split(".")[0], ents = cluster.map((f) => f.ent).sort();
      out.push(Object.assign({}, f0, { ents, ent: ents[0], time: roundTo(cluster[Math.floor(n / 2)].time), n: Math.min(...cluster.map((f) => f.n)), of: Math.max(...cluster.map((f) => f.of)),
        from: Math.min(...cluster.map((f) => f.from)), to: Math.max(...cluster.map((f) => f.to)), nameList: cluster.map((f) => f.nameLabel),
        nameLabel: n === 1 ? f0.nameLabel : say(MULTI[dom][n === 2 ? 0 : 1], { a: f0.nameLabel, n: n - 1 }), keyName: `${f0.type}|${f0.group}|${ents.join(",")}` }));
      cluster = [];
    };
    for (const f of l) { if (cluster.length && f.time - cluster[0].time > 10) empty(); cluster.push(f); }
    empty();
  }
  return out;
}

export const text = (f) => { const D = DOM[f.ent.split(".")[0]]; return say(GROUP[f.group][0], { a: f.nameLabel, b: say(D[f.type === "turnedOn" ? 2 : 3][f.ents.length > 1 ? 1 : 0]).trim(), c: clock(f.time) }); };
const detail = (f) => {
  const a = say(GROUP[f.group][f.ents.length > 1 && f.n < f.of ? 2 : 1], { n: f.n, m: f.of }), b = clock(f.from);
  return f.from === f.to ? say("{a}, at {b}", { a, b }) : say("{a}, between {b} and {c}", { a, b, c: clock(f.to) });
};
const which = (f) => (f.ents.length > 1 ? `: ${f.nameList.slice(0, 5).join(", ")}${f.ents.length > 5 ? " …" : ""}` : "");

export function automation(f, version) {
  const [isIt, man] = String(version || "2099.1").split(".").map(Number), fresh = isIt > 2024 || (isIt === 2024 && man >= 10);
  const D = DOM[f.ent.split(".")[0]], dom = f.ent.split(".")[0], service = `${dom}.${D[f.type === "turnedOn" ? 4 : 5]}`;
  const cfg = { alias: text(f), description: say("Suggested by Windowlit from {n} days of history: {a}.", { n: HISTORY_LOG_FULL_DAY, a: detail(f) }) };
  cfg[fresh ? "triggers" : "trigger"] = [fresh ? { trigger: "time", at: kl(f.time) + ":00" } : { platform: "time", at: kl(f.time) + ":00" }];
  cfg[fresh ? "conditions" : "condition"] = week(f.group) ? [{ condition: "time", weekday: week(f.group, f.off) }] : [];
  cfg[fresh ? "actions" : "action"] = [Object.assign(fresh ? { action: service } : { service: service }, { target: { entity_id: f.ents.length > 1 ? f.ents : f.ent } })];
  cfg.mode = "single";
  return cfg;
}

export function yaml(v, ind = "") {
  if (Array.isArray(v)) return v.length ? v.map((x) => (x && typeof x === "object" ? `${ind}- ${yaml(x, ind + "  ").trimStart()}` : `${ind}- ${JSON.stringify(x)}`)).join("\n") : "[]";
  return Object.entries(v).map(([k, x]) => {
    if (Array.isArray(x)) return x.length ? `${ind}${k}:\n${yaml(x, ind + "  ")}` : `${ind}${k}: []`;
    if (x && typeof x === "object") return `${ind}${k}:\n${yaml(x, ind + "  ")}`;
    return `${ind}${k}: ${typeof x === "string" ? JSON.stringify(x) : x}`;
  }).join("\n");
}

function depth(rotation, tag, n = 0) {
  const s = rotation.shadowRoot || rotation, f = s.querySelector(tag); if (f || n > 14) return f;
  for (const el of s.querySelectorAll("*")) if (el.shadowRoot) { const r = depth(el, tag, n + 1); if (r) return r; }
  return null;
}
export async function openUpEditor(cfg) {
  const ha = document.querySelector("home-assistant"); if (!ha) return "none";
  const from = location.pathname + location.search;
  history.pushState(null, "", "/config/automation/edit/new");
  window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 150));
    const ed = depth(ha, "ha-automation-editor");
    if (ed && !ed.automationId && ed._config) {
      ed._config = JSON.parse(JSON.stringify(cfg)); ed._dirty = true; if (ed.requestUpdate) ed.requestUpdate();
      await new Promise((r) => setTimeout(r, 50));
      const c = ed._config; if (c && (c.triggers || c.trigger)) return "ok";
      break;
    }
  }

  if (location.pathname.startsWith("/config/automation/edit/new")) { history.replaceState(null, "", from); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: true } })); }
  return "error";
}
export function toast(message) {
  const ha = document.querySelector("home-assistant");
  if (ha) ha.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: message, duration: 10000 }, bubbles: true, composed: true }));
}

export default {
  start(ctx) {
    this.k = ctx.card; this.itemList = []; this.hiddenOnes = readHiddenOnes(); this.status = ""; this.yamlFor = null;
    this.halted = this.wasOpen = this.asked = this.loading = this.failed = false; this.day = 0;   // asked: somebody has opened the row, and there is an answer or one is on its way
    this.rad = this.k._ovRow("pattern");
    this.rad.innerHTML = `${ICON}<span class="ovt" role="status"></span><button type="button" data-act="seek">Search again</button><div class="ovlista" data-vikt></div>`;
    this.el = { t: this.rad.querySelector(".ovt"), itemList: this.rad.querySelector(".ovlista"), seek: this.rad.querySelector('[data-act="seek"]') };
    this.openUp = this.k._ovFold(this.rad, "Suggestion", this.el.itemList);
    this.rad.addEventListener("click", (e) => this.click(e));
    this.draw();
    const seen = () => this.look(), list = this.el.itemList;   // two weeks of history are asked for when somebody opens the row, not each time the 3D card is shown
    if (globalThis.MutationObserver) { this.mo = new MutationObserver(seen); this.mo.observe(list, { attributes: true, attributeFilter: ["hidden"] }); }
    if (globalThis.IntersectionObserver) { this.io = new IntersectionObserver(seen); this.io.observe(list); }
    loadLanguage(this.k._hassLive || this.k._hass).then((x) => { if (x && !this.halted) this.draw(); }, () => {});
  },
  isOpen() { const e = this.el.itemList; return !e.hidden && (!e.getClientRects || (e.getClientRects() || [0]).length > 0); },
  today() { const h = this.k._hassLive || this.k._hass; return parts(Date.now(), h && h.config && h.config.time_zone).day; },
  /** The row was opened or closed. The first opening searches; a later one when it failed, or when a new day has given one more day to count. */
  look() {
    const open = this.isOpen(); if (this.halted || open === this.wasOpen) return;
    this.wasOpen = open;
    if (!open) { if (this.vt) { this.wait(0); this.loading = false; this.asked = this.day > 0; this.status = ""; this.busyList(false); this.draw(); } return; }   // still no connection: nothing is asked for a closed row
    if (!this.loading && (!this.asked || this.failed || this.day !== this.today())) this.seek();
  },
  wait(ms) { clearTimeout(this.vt); this.vt = ms ? setTimeout(() => { this.vt = 0; this.seek(); }, ms) : 0; },
  busyList(v) { if (v) this.el.itemList.setAttribute("aria-busy", "true"); else this.el.itemList.removeAttribute("aria-busy"); this.el.seek.disabled = v; },
  async seek() {
    const k = this.k, live = k._hassLive || k._hass; this.asked = this.loading = true; this.failed = false;
    if (!live || !live.callWS || !live.states) { this.status = LOOKING; this.busyList(true); this.draw(); this.wait(1000); return; }
    const nr = (this.nr || 0) + 1; this.nr = nr;

    const ids = Object.keys(live.states).filter((id) => DOM[id.split(".")[0]] && !Array.isArray(live.states[id].attributes && live.states[id].attributes.entity_id)
      && !(live.entities && live.entities[id] && (live.entities[id].entity_category || live.entities[id].hidden)));
    this.status = LOOKING; this.busyList(true); this.draw();
    try {
      const now = Date.now(), day = this.today(), reply = ids.length ? await retrieveHistoryLog(live, ids, midnight(now - HISTORY_LOG_FULL_DAY * FULL_DAY), now, false) : {};
      if (nr !== this.nr) return;
      this.itemList = suggestion(reply, live.states, now, live.config && live.config.time_zone, daysOff(live));
      await this.alreadyAutomation(live);
      if (nr !== this.nr) return;
      this.status = ""; this.day = day;
    } catch (e) {
      if (nr !== this.nr) return;
      console.warn("sg-hus-3d: Patterns – the history", e);
      this.itemList = []; this.failed = true; this.day = 0; this.status = "Could not fetch the history from HA. Try Search again.";
    } finally { if (nr === this.nr) { this.loading = false; this.busyList(false); } }
    this.draw();
  },

  async alreadyAutomation(live) {
    const per = new Map(), L = this.itemList.slice(0, 30);
    for (const f of L) for (const id of f.ents) if (!per.has(id)) per.set(id, null);
    await Promise.all([...per.keys()].map(async (id) => {
      try { const r = await live.callWS({ type: "search/related", item_type: "entity", item_id: id }); per.set(id, (r && r.automation) || []); } catch (e) { per.set(id, []); }
    }));
    for (const f of L) f.auto = [...new Set(f.ents.flatMap((id) => per.get(id) || []))];
  },
  visibleOnes() { return this.itemList.filter((f) => !this.hiddenOnes.has(f.keyName)).slice(0, MAX_SUGGESTION); },
  draw() {
    const L = this.visibleOnes(), hiddenOnes = this.itemList.length - this.itemList.filter((f) => !this.hiddenOnes.has(f.keyName)).length, live = this.k._hassLive || this.k._hass;
    this.el.seek.hidden = !this.asked;   // before the first opening there is nothing to search again
    this.el.t.innerHTML = this.status ? esc(this.status)
      : !this.asked ? `<b>${esc(say("Pattern:"))}</b> ${esc(say("looks for habits in the last two weeks when you open the suggestions"))}`
      : `<b>${esc(say("Pattern:"))}</b> ${L.length ? esc(say(L.length === 1 ? "one habit that could become an automation" : "{n} habits that could become automations", { n: L.length })) : esc(say("no clear habits in the last two weeks"))}${hiddenOnes ? ` <span class="ovs">${esc(say("({n} hidden)", { n: hiddenOnes }))}</span>` : ""}`;
    const shown = this.showAll || L.length <= FIRST_ONES + 1 ? L : L.slice(0, FIRST_ONES);   // the surest habits first, and never a button for a single one
    const rows = shown.map((f) => {
      const auto = (f.auto || []).map((a) => nameOn(live, a));
      return `<li><button type="button" class="ovpost" data-act="show" data-n="${esc(f.keyName)}" aria-describedby="sgm-visa">${esc(text(f))}<span class="kat">${esc(detail(f) + which(f))}${auto.length ? ` · ${esc(say("already in: {a}", { a: auto.slice(0, 2).join(", ") + (auto.length > 2 ? " …" : "") }))}` : ""}</span></button>`
        + `<button type="button" data-act="gor" data-n="${esc(f.keyName)}" aria-label="${esc(say("Make automation: {a}", { a: text(f) }))}">${esc(say("Make automation"))}</button>`
        + `<button type="button" data-act="hide" data-n="${esc(f.keyName)}" aria-label="${esc(say("Hide the suggestion: {a}", { a: text(f) }))}">${esc(say("Hide"))}</button></li>`;
    }).join("");
    const y = this.yamlFor && this.itemList.find((f) => f.keyName === this.yamlFor);
    this.el.itemList.innerHTML = (rows ? `<span id="sgm-visa" hidden>Showing the device in 3D</span><ul>${rows}</ul>` : "")
      + (shown.length < L.length ? `<button type="button" class="tidfler" data-act="more">${esc(say("Show {n} more", { n: L.length - shown.length }))}</button>` : "")
      + (y ? `<div class="ovform" style="grid-template-columns:1fr"><label for="sgmyaml">${esc(say("YAML for “{a}”. Paste it in Home Assistant: Automations → Create → ⋮ → Edit in YAML", { a: text(y) }))}</label><textarea id="sgmyaml" readonly rows="12" style="font:12px monospace;width:100%;box-sizing:border-box;background:var(--sg-kontroll);color:var(--sg-text-2);border:1px solid var(--sg-kant);border-radius:var(--sg-r)">${esc(yaml(automation(y, live && live.config && live.config.version)))}</textarea><button type="button" data-act="copy">Copy YAML</button></div>` : "")
      + (hiddenOnes ? `<button type="button" class="tidfler" data-act="visadolda">${esc(say("Show hidden suggestions again ({n})", { n: hiddenOnes }))}</button>` : "")
      + `<p class="ovs" style="margin:6px 0 0">${esc(say("Calculated from {n} days of history: the same time (±{a} min) on at least {b} % of the days. Nothing is saved until you save in Home Assistant.", { n: HISTORY_LOG_FULL_DAY, a: WINDOW_PANE, b: Math.round(SHARE * 100) }))}</p>`;
  },
  async click(e) {
    const b = e.target.closest("button[data-act]"); if (!b || !this.rad.contains(b)) return;
    e.stopPropagation();
    const k = this.k, f = this.itemList.find((x) => x.keyName === b.dataset.n), live = k._hassLive || k._hass;
    if (b.dataset.act === "seek") return this.seek();
    if (b.dataset.act === "show" && f) {
      const id = f.ents.find((x) => k._entPoint(x)), p = id && k._entPoint(id);
      if (!p) { this.el.t.textContent = f.ents.length > 1 ? say("These devices have no place in 3D yet.") : say("{a} has no place in 3D yet.", { a: f.nameLabel }); return; }
      if (k._roomAt(p.x, p.z) && k._displayMode !== 1) k._assignDisplayMode(1, !k._withoutMotion());
      k._flyTo(p.x, p.z, 9); if (id.startsWith("light.") && k._highlightLampItem) k._highlightLampItem(id);
      return;
    }
    if (b.dataset.act === "hide" && f) { this.hiddenOnes.add(f.keyName); saveHiddenOnes(this.hiddenOnes); if (this.yamlFor === f.keyName) this.yamlFor = null; this.draw(); this.focus('[data-act="seek"]'); return; }
    if (b.dataset.act === "more") { this.showAll = true; this.draw(); this.rad.querySelectorAll('[data-act="show"]')[FIRST_ONES]?.focus(); return; }
    if (b.dataset.act === "visadolda") { this.hiddenOnes.clear(); saveHiddenOnes(this.hiddenOnes); this.draw(); this.focus('[data-act="show"]') || this.focus('[data-act="seek"]'); return; }
    if (b.dataset.act === "copy") { const t = this.el.itemList.querySelector("textarea"); try { await navigator.clipboard.writeText(t.value); b.textContent = "Copied ✓"; this.el.t.textContent = "YAML copied to the clipboard."; } catch (x) { t.focus(); t.select(); b.textContent = "Selected – press Ctrl+C"; this.el.t.textContent = "YAML is selected – press Ctrl+C to copy."; } return; }
    if (b.dataset.act === "gor" && f) {
      const cfg = automation(f, live && live.config && live.config.version), y = yaml(cfg);
      if (live && live.demo || !document.querySelector("home-assistant")) { this.yamlFor = f.keyName; this.draw(); this.focus("textarea"); return; }
      if (this.busy) return;
      this.busy = true; b.disabled = true; b.setAttribute("aria-busy", "true"); this.el.t.textContent = "Opening the HA automation editor …";
      try { await navigator.clipboard.writeText(y); } catch (x) {}
      let r = "error"; try { r = await openUpEditor(cfg); } finally { this.busy = false; if (b.isConnected) { b.disabled = false; b.removeAttribute("aria-busy"); } }
      if (r === "ok") toast(say("The suggestion is in the editor. Check it and press Save. The YAML is copied too."));
      else toast(say("The editor could not be filled in with this version of Home Assistant. The YAML is copied: choose ⋮ → Edit in YAML and paste."));
    }
  },
  focus(sel) { const el = this.rad.querySelector(sel); if (el) el.focus(); return !!el; },
  stop() { this.halted = true; clearTimeout(this.vt); this.vt = 0; if (this.mo) this.mo.disconnect(); if (this.io) this.io.disconnect(); this.nr = (this.nr || 0) + 1; if (this.k) this.k._ovTakeAway("pattern"); },
};
