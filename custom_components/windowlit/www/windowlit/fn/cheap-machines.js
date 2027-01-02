// A washing machine, dryer or dishwasher that can wait for cheap electricity: the cheapest time that is done in time, and a button that sets the start. Shown with the electricity, in the dashboard and in the 3D card alike.
// Nothing starts by itself: one tap starts one programme once. Only Home Connect takes a start at a later time from Home Assistant in a way that is known; for the others the time is told, and the delay is set on the machine.
//   waitersOf(h)            the machines that rest or wait for their start: [{ device, kind, label, does, by, stop, length, program, entity, can, lacks }]
//   lengthsOf(states, programs)   how long each programme has taken: { programme → ms }, from the history of the machine. The name of a programme says nothing sure: "Quick 65" takes an hour and a half
//   planWait(ms, by, rates, now, wall)   planCharge() of the car, for a machine: { state, from, to, now, less }
import { machineList, shortTime } from "./time-left.js";
import { PROGRAM, machineSays, rowsBeside } from "./machine-words.js";
import { isClock, planCharge, stretch } from "./system/ev-plan.js";
import { midnight } from "./night-hours.js";
import { icon } from "./icons.js";
import { send } from "./send.js";
import { esc, stateWord } from "./text.js";
import { hhmm, t, zoneOf } from "./lang.js";

const KIND = { washer: "Washing machine", dryer: "Tumble dryer", dish: "Dishwasher" }, H = 3600e3, DAYS = 10, AGAIN = 6 * H, RESTS = new Set(["rest", "off", "on", "done", "stop"]), SHORTEST = 10 * 60e3;
const LENGTH = /^(washer|dryer|dishwasher)_duration$/, IN = { s: 1e3, min: 6e4, h: H }, SILENT = new Set(["unavailable", "unknown", "", undefined]);
export const CHOICES = [1, 2, 3, 4];   // hours, when nobody knows how long the programme takes

export function waitersOf(h, now = Date.now()) {
  const all = machineList(h, now).filter((m) => KIND[m.kind]);
  return all.map((m) => {
    const rows = rowsBeside(h.entities, m.says[0] || m.ids[0]).filter((r) => h.states[r.entity_id]), of = (key, d) => rows.find((r) => r.translation_key === key && (!d || r.entity_id.startsWith(d + "."))), state = (key, d) => h.states[of(key, d)?.entity_id]?.state;
    const by = m.says[0] && h.states[m.says[0]], platform = h.entities?.[m.says[0]]?.platform, home = platform === "home_connect", said = by ? machineSays(by.state, platform) : "";
    if (m.does !== "waits" && !(m.does === "off" && RESTS.has(said))) return null;   // it runs, it needs somebody, or it does not answer
    const own = rows.map((r) => LENGTH.test(r.translation_key) && h.states[r.entity_id]).find(Boolean), ms = own && Number(own.state) * IN[own.attributes?.unit_of_measurement], chosen = rows.find((r) => r.translation_key === "selected_program") || PROGRAM.map((k) => of(k)).find(Boolean), program = chosen && h.states[chosen.entity_id];
    const can = home && !!h.services?.home_connect?.start_selected_program, known = program && !SILENT.has(program.state);
    const lacks = !can || m.does === "waits" ? "" : state("power", "switch") === "off" ? "Turn the machine on first." : state("remote_start") === "off" || state("remote_control") === "off" ? "Turn on remote start on the machine first." : state("door") === "open" ? "Close the door of the machine first." : !known ? "Choose a programme on the machine first." : "";
    return { device: m.device, kind: m.kind, label: (!(m.name && all.some((x) => x !== m && x.kind === m.kind)) && t(h, KIND[m.kind])) || m.name, does: m.does, by: by || null, stop: (home && of("stop_program", "button")?.entity_id) || null, length: ms >= SHORTEST && ms <= 24 * H ? ms : null, program: known ? program : null, entity: chosen?.entity_id || null, can, lacks };
  }).filter(Boolean);
}

/** states, programs: [{ at, s }] in order of time. A run that was broken off, or whose start nobody saw, counts for nothing. The longest of the last five, so that it is done in time. */
export function lengthsOf(states, programs = [], platform = "") {
  const all = {}; let from = null, was = "";
  for (const { at, s } of states) {
    if (SILENT.has(s)) continue; const says = machineSays(s, platform);
    if (says === "run") { if (from == null && was) from = at; } else if (says !== "pause") { if (from != null && says === "done" && at - from >= SHORTEST && at - from <= 24 * H) { const p = programs.filter((x) => x.at <= at && !SILENT.has(x.s)).pop(); (all[p ? p.s : ""] ||= []).push(at - from); } from = null; }
    was = says;
  }
  return Object.fromEntries(Object.entries(all).map(([k, l]) => [k, Math.max(...l.slice(-5))]));
}

export function planWait(ms, by, rates, now = Date.now(), wall) {
  const p = planCharge({ by, mode: "hours", hours: ms / H, power: null }, { prices: rates.prices, now, w: 0, wall }); if (p.state !== "ok") return p;
  const map = new Map(rates.prices.map((x) => [x.t, x.v])), at = stretch(map, now, now + ms), best = stretch(map, p.from, p.from + ms), less = rates.paid && at && best && at.sum > 0 && best.sum >= 0 ? Math.round((1 - best.sum / at.sum) * 100) : 0;
  return { ...p, to: p.from + ms, now: p.from <= now || (at && best && at.sum <= best.sum), less };
}

const BY = "windowlit_machine_by", kept = () => { try { const v = localStorage.getItem(BY); return isClock(v) ? v : null; } catch (e) { return null; } };
/** on: { hass(), redraw(), said(text), rates(h, x, now) } */
export class CheapMachines {
  constructor(on) { this.on = on; this.by = kept() || "07:00"; this.hours = {}; this.seen = {}; this.busy = null; this.sent = {}; this.error = {}; }
  /** What the history says about this machine: asked for once in a while, and never waited for. */
  ask(h, m, now) {
    const x = (this.seen[m.device] ||= { at: -Infinity, l: null, going: false }); if (x.going || now - x.at < AGAIN || !h.callWS || !m.by) return x; x.going = true; x.at = now;
    const ids = [m.by.entity_id, m.entity].filter(Boolean), line = (r, e) => (r?.[e] || []).map((y) => ({ at: (y.lc ?? y.lu) * 1000, s: y.s }));
    Promise.resolve().then(() => h.callWS({ type: "history/history_during_period", start_time: new Date(now - DAYS * 24 * H).toISOString(), end_time: new Date(now).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false }))
      .then((r) => { x.l = lengthsOf(line(r, ids[0]), m.entity ? line(r, m.entity) : [], h.entities?.[ids[0]]?.platform); }, () => { x.l ||= {}; }).then(() => { x.going = false; this.on.redraw(); });
    return x;
  }
  /** { ms, how }: "says" (the machine does), "took" (so far), "chosen", or null while nobody knows. */
  length(h, m, now) {
    if (m.length) return { ms: m.length, how: "says" }; const x = this.ask(h, m, now), took = x.l && x.l[m.program ? m.program.state : ""];
    return took ? { ms: took, how: "took" } : this.hours[m.device] ? { ms: this.hours[m.device] * H, how: "chosen" } : { ms: null, how: x.l || !m.by ? "ask" : "wait" };
  }
  plan(h, m, now) { const l = this.length(h, m, now), rates = this.on.rates(h, this.x, now); return { l, p: !l.ms ? null : rates.prices.some((y) => y.to > now) ? planWait(l.ms, this.by, rates, now, (at, days, hour, min) => midnight(at, days, zoneOf(h), hour, min)) : { state: "none" } }; }
  /** x: from electricityNow(). "" without a contract by the hour, or when no machine rests. */
  html(h, x, { lost = 0, now = Date.now() } = {}) {
    this.x = x; if (!x || !x.contract || x.contract.kind !== "hourly") return ""; const l = waitersOf(h, now); if (!l.length) return "";
    const rests = l.some((m) => m.does !== "waits");
    return `<h2>${esc(t(h, "Machines that can wait"))}</h2>${rests ? `<div class="evf"><label><span>${esc(t(h, "Ready by"))}</span><input type="time" data-cmby value="${esc(this.by)}"></label></div>` : ""}${l.map((m) => this.one(h, m, now, lost)).join("")}${l.some((m) => m.can && m.does !== "waits") ? `<p class="note">${esc(t(h, "Nothing starts by itself. One tap starts one programme, once."))}</p>` : ""}`;
  }
  one(h, m, now, lost) {
    const say = (s) => `<p class="answer">${esc(s)}</p>`, dim = (s) => `<p class="dim">${esc(s)}</p>`, busy = this.busy === m.device, button = (what, text, at = "") => `<div class="evf"><button type="button" class="btn chip main" data-cm="${what}" data-at="${at}"${busy || lost ? ' aria-disabled="true"' : ""}${busy ? ' aria-busy="true"' : ""}>${esc(text)}</button></div>`;
    const out = [`<h3>${esc(m.label)}</h3>`], sent = this.sent[m.device]; if (sent && (m.does === "waits" || now - sent.at > 9e4)) delete this.sent[m.device];
    if (m.does === "waits") out.push(say(t(h, "Waiting to start")), ...(m.stop ? [button("stop", t(h, "Cancel the start"))] : []));
    else if (this.sent[m.device]) out.push(say(sent.k ? t(h, "Set to start at {k}.", { k: sent.k }) : t(h, "The start is sent to the machine.")));
    else {
      const { l, p } = this.plan(h, m, now), k = (at) => hhmm(h, at), how = l.ms && shortTime(h, Math.round(l.ms / 6e4));
      if (l.how === "wait") out.push(dim(t(h, "Loading …")));
      else {
        if (!p) out.push(dim(t(h, "How long does the programme take?")));
        else if (p.state === "none") out.push(say(t(h, "There is no price per hour to go by.")));
        else if (p.state === "short") out.push(say(t(h, "It is not done by {k}, whenever it starts.", { k: k(p.end) })));
        else if (p.state === "wait") out.push(say(t(h, p.missing === "tomorrow" ? "Tomorrow's prices have not come yet. They usually come in the early afternoon." : "The price is missing for some of the hours before {k}.", { k: k(p.end) })), dim(t(h, "Start by {a} at the latest to be ready by {k}.", { a: k(p.latest), k: k(p.end) })));
        else {
          out.push(say(p.now ? t(h, "Now is the cheapest time. Done about {k}.", { k: k(now + l.ms) }) : p.less >= 1 ? t(h, "Cheapest to start at {a}, {n} % less than now. Done about {k}.", { a: k(p.from), n: p.less, k: k(p.to) }) : t(h, "Cheapest to start at {a}. Done about {k}.", { a: k(p.from), k: k(p.to) })));
          if (m.can) out.push(m.lacks ? dim(t(h, m.lacks)) : p.now ? button("start", t(h, "Start now"), "now") : button("start", t(h, "Start at {k}", { k: k(p.from) }), p.from));
          else if (!p.now) out.push(dim(t(h, "Set the start on the machine: in about {v}.", { v: shortTime(h, Math.round((p.from - now) / 6e4)) })));
        }
        if (l.how === "took") out.push(dim(m.program ? t(h, "{a} has taken up to {v}.", { a: stateWord(h, m.program), v: how }) : t(h, "It has taken up to {v}.", { v: how }))); else if (l.how === "says") out.push(dim(t(h, "The programme takes {v}.", { v: how })));
        if (l.how === "ask" || l.how === "chosen") out.push(`<div class="evf"><div class="pick" role="group" aria-label="${esc(t(h, "How long does the programme take?"))}">${CHOICES.map((n) => { const on = this.hours[m.device] === n; return `<button type="button" class="btn chip" data-cmh="${n}" aria-pressed="${on}">${on ? icon("tick") : ""}${esc(shortTime(h, n * 60))}</button>`; }).join("")}</div></div>`);
      }
    }
    return `<div class="ev" data-machine="${esc(m.device)}">${out.join("")}<p role="alert">${esc(this.error[m.device] || "")}</p></div>`;
  }
  after(el) { const i = el.querySelector("input[data-cmby]"); if (i && i.value !== this.by && !i.matches(":focus")) i.value = this.by; }
  wire(el) {
    el.addEventListener("change", (e) => { const d = e.target.dataset || {}; if (d.cmby === undefined || !isClock(e.target.value)) return; this.by = e.target.value; try { localStorage.setItem(BY, this.by); } catch (x) { /* kept for as long as the page is open */ } this.on.redraw(); });
    el.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("button"), d = b && b.dataset, device = b && b.closest("[data-machine]")?.dataset.machine; if (!device || !(d.cm || d.cmh)) return; e.stopPropagation();
      if (d.cmh) { this.hours[device] = Number(d.cmh); this.on.redraw(); } else if (b.getAttribute("aria-disabled") !== "true") this.go(device, d.cm, d.at);
    });
  }
  /** at: what the button said, "now" or a time. Is that not the answer any more, then nothing is sent and the new answer is shown. */
  async go(device, what, at, now = Date.now()) {
    const h = this.on.hass(), m = waitersOf(h, now).find((x) => x.device === device); if (this.busy || !m) return this.on.redraw(); let k = "";
    if (what === "start") { const p = m.does === "waits" || m.lacks || !m.can || this.sent[device] ? null : this.plan(h, m, now).p; if (!p || p.state !== "ok" || (p.now ? "now" : String(p.from)) !== String(at)) return this.on.redraw(); k = p.now ? "" : hhmm(h, p.from); at = p.now ? 0 : Math.round((p.from - now) / 1000); }
    else if (m.does !== "waits" || !m.stop) return this.on.redraw();
    this.busy = device; delete this.error[device]; this.on.redraw();
    try {
      if (what === "start") { await send(h, "home_connect", "start_selected_program", { device_id: device, ...(at ? { b_s_h_common_option_start_in_relative: at } : {}) }); this.sent[device] = { at: now, k }; } else await send(h, "button", "press", { entity_id: m.stop });
      this.on.said(what !== "start" ? t(h, "The start is cancelled.") : k ? t(h, "Set to start at {k}.", { k }) : t(h, "The start is sent to the machine."));
    } catch (e) { console.warn("windowlit: a machine that waits", e); this.error[device] = e?.code === "this_screen" ? e.message : t(h, "No answer that it worked. Look at the machine before you try again."); }
    this.busy = null; this.on.redraw();
  }
}
