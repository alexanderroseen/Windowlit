// A door or window sensor that is broken reminds until somebody has seen it. An administrator can then silence that sensor for the whole home, until it answers again.
// Saved: { entity: when it went silent (ms, last_changed) }. The same silence carries the same time, so no clock has to agree with another.
import { follow } from "./ha-storage.js";

export const QUIET_KEY = "sg_quiet_sensors", WAIT_MS = 15 * 60e3;   // a restart or a short break is over before the row comes
const SILENT = /^(unavailable|unknown)$/, since = (s) => Date.parse((s && s.last_changed) || 0) || 0;
const stores = new WeakMap();

export class Quiet {
  constructor() { this.map = {}; this.asked = new Map(); this.told = new Set(); this.tidied = new Set(); }
  tell() { for (const f of this.told) f(); }
  put(v) { this.map = v && typeof v === "object" ? v : {}; this.tell(); }
  start(h) { if (!this.on && h.connection?.subscribeMessage) { this.on = true; follow(h, QUIET_KEY, (v) => this.put(v)); } return this; }

  /** Is this sensor silenced now? After a restart of Home Assistant the silence has a new time: then the history says whether the sensor answered in between. */
  has(h, e) {
    const at = this.map[e], s = h.states[e]; if (!at || !s || !SILENT.test(s.state)) return false;
    const now = since(s); if (now <= at) return true;
    const key = `${e}|${at}|${now}`; if (!this.asked.has(key)) { this.asked.set(key, true); this.ask(h, e, at, now).then((quiet) => { if (!quiet) { this.asked.set(key, false); this.tell(); } }, () => {}); }
    return this.asked.get(key);
  }
  async ask(h, e, from, to) {
    if (!h.callWS) return true;
    const r = await h.callWS({ type: "history/history_during_period", start_time: new Date(from + 1000).toISOString(), end_time: new Date(to).toISOString(), entity_ids: [e], minimal_response: true, no_attributes: true, significant_changes_only: false });
    return !((r && r[e]) || []).some((x) => x.s !== undefined && !SILENT.test(x.s));
  }
  /** on: silence it; off: remind again. Only this sensor is changed in what is saved, so that two screens do not take away each other's choice. */
  async set(h, e, on) {
    const at = since(h.states[e]) || Date.now(), L = await import(new URL("../datasource.js" + new URL(import.meta.url).search, import.meta.url).href);
    this.put(await L.readAndWrite(L.haSource(() => h), QUIET_KEY, (v) => { if (on) v[e] = at; else if (e in v) delete v[e]; else return { write: null }; }));
  }
  /** A sensor that answers has no silence left. An administrator's screen takes it away; the others may not save. */
  tidy(h) {
    if (!h.user?.is_admin) return;
    for (const e in this.map) { const s = h.states[e], key = e + "|" + this.map[e]; if (!s || SILENT.test(s.state) || this.tidied.has(key)) continue; this.tidied.add(key); this.set(h, e, false).catch(() => {}); }
  }
}
/** One list per connection: every card on the page reads the same. */
export function quietOf(h) { const c = (h && h.connection) || Quiet; if (!stores.has(c)) stores.set(c, new Quiet()); return h ? stores.get(c).start(h) : stores.get(c); }
