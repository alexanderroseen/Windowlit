export function adjustmentProblem(h) {
  if (h?.connected === false || h?.connection?.connected === false)
    return "Connection lost. Reconnect to Home Assistant before adjusting lights.";
  if (!h?.states || typeof h.states !== "object" || Array.isArray(h.states))
    return "Waiting for Home Assistant. Reload the dashboard if this continues.";
  return "";
}

export function adjustmentGroup(states, id) {
  const item = typeof id === "string" && id.startsWith("light.") && states?.[id];
  const members = item?.attributes?.entity_id;
  const ids = !item || ["unknown", "unavailable"].includes(item.state) ? [] :
    members == null ? [id] : Array.isArray(members) ? members : [];
  return { id, light: [...new Set(ids.filter(value => typeof value === "string" && value.startsWith("light.")))] };
}

export function adjustmentHint(states, group) {
  const lights = group.light.map(id => states[id]).filter(s => s?.state === "on" || s?.state === "off");
  if (!lights.length) return "No lights available. Select a light or group in the card settings and check your access.";
  return lights.some(s => s.state === "on") ?
    "No dimmable lights are on. Choose a light that supports brightness." :
    "Turn on a dimmable light to adjust its brightness.";
}




import { esc } from "./text.js";
import { say } from "./lang.js";
import { Kind } from "./quick-changes.js";
import { AdjustStore } from "./adjust-store.js";
const HJ = "input_text.sg_justera";
const hs = (s) => { let h = 5381; for (const c of String(s)) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h.toString(36).slice(0, 6); };
const pct = (o) => (o ? say("{a} % from the scene", { a: `${o > 0 ? "+" : "−"}${Math.abs(o)}` }) : "As the scene");
export class Adjust {
  /** A home with the helper HJ shares through it. All others share through Windowlit's own storage (adjust-store.js): changed() when another screen has adjusted the light, failed(text) when it could not be saved. */
  constructor(k, { changed = () => {}, failed = (text) => k._message?.(text) } = {}) { this.k = k; this.tell = { changed, failed }; this.shared = null; this.sent = this.sett = ""; this.own = new Set(); this.flight = {}; this.base = {}; this.eo = {}; this.sc = null; this.scenes = new Kind("scene"); this.lights = new Kind("light"); }
  /** When the last scene was turned on. */
  newest() {
    const st = this.k._hass?.states || {}; let m = "";
    for (const id of this.scenes.of(st)) if (/^\d/.test(st[id]?.state) && st[id].state > m) m = st[id].state;
    return m;
  }
  koll() {
    const m = this.newest();
    if (this.sc !== null && m !== this.sc) { this.base = {}; this.eo = {}; }
    this.sc = m; this.sync();
  }
  sync() {
    const s = this.k._hass?.states?.[HJ], v = s && s.state;
    if (!s) return this.fromStore(); this.stop();
    if (!v || v === this.sett || v === "unknown" || v === "unavailable") return;
    if (v === this.sent) { this.sett = v; this.sent = ""; this.own.clear(); return; }
    if (this.own.has(v)) return;   // a late echo of an earlier save of ours
    this.sett = v; let j; try { j = JSON.parse(v); } catch (e) { return; }
    const eo = {}, rev = {};
    if (!j || j.t !== hs(this.sc) || !j.v || typeof j.v !== "object" || Array.isArray(j.v)) return;
    for (const e of this.lights.of(this.k._hass.states)) rev[hs(e)] = e;
    for (const [offset, ids] of Object.entries(j.v)) {
      const value = Number(offset);
      if (!Number.isInteger(value) || Math.abs(value) > 50 || value % 10 || !Array.isArray(ids)) continue;
      for (const id of ids) if (typeof id === "string" && Object.hasOwn(rev, id)) eo[rev[id]] = value;
    }
    this.eo = eo; this.base = {};
  }
  /** Windowlit's storage, followed as long as the card is shown. An example home starts anew every time, and has nothing to share. */
  store() {
    const k = this.k, h = k._hassLive || k._hass; if (!h?.callWS || h.demo) return null;
    this.shared ||= new AdjustStore({ newest: () => this.newest(), changed: this.tell.changed, failed: () => this.tell.failed("Could not save in HA. Try again."),
      source: async () => (k._source ? k._source() : (await import("../datasource.js")).haSource(() => k._hassLive || k._hass)) });
    this.shared.open(); return this.shared;
  }
  stop() { this.shared?.close(); }
  fromStore() {
    const s = this.store(); if (!s) return; const now = s.of(this.sc);
    for (const e of new Set([...Object.keys(this.eo), ...Object.keys(now)])) if (this.eo[e] !== now[e]) { if (now[e]) this.eo[e] = now[e]; else delete this.eo[e]; delete this.base[e]; }
  }
  write(ids) {
    if (!this.k._hass.states[HJ]) return void this.store()?.put(this.sc, Object.fromEntries(ids.map((e) => [e, this.eo[e] || 0])));
    const v = {}; for (const e in this.eo) (v[this.eo[e]] = v[this.eo[e]] || []).push(hs(e));
    const s = JSON.stringify({ t: hs(this.sc), v });
    if (s.length > 255 || !this.k._hass.states[HJ] || !this.k._hass.callService) return;
    this.sent = s; this.own.add(s);
    Promise.resolve(this.k._hass.callService("input_text", "set_value", { entity_id: HJ, value: s }, undefined, false))
      .catch(() => { this.own.delete(s); if (this.sent === s) this.sent = ""; this.k._message?.("Could not save the adjustment. Check access to the text helper."); });
  }
  lamps(g) {
    if (adjustmentProblem(this.k._hass) || !Array.isArray(g?.light)) return [];
    const st = this.k._hass.states;
    return g.light.filter(e => typeof e === "string" && e.startsWith("light.") && st[e]?.state === "on" &&
      Number.isFinite(st[e].attributes?.brightness));
  }
  gr(id) { return id === "_alla" ? { id, light: [...new Set(this.k._data.roomGroups.flatMap((x) => x.light))] } : this.k._groupData(id); }
  of(g) { const L = this.lamps(g); return L.length ? Math.round(L.reduce((a, e) => a + (this.eo[e] || 0), 0) / L.length / 10) * 10 : 0; }
  html(g, rad) {
    if (!this.k._hass) return ""; this.koll();
    const o = this.of(g); if (!this.lamps(g).length) return "";
    const i = "sgju-" + g.id, kn = (v, t, a) => `<button type="button" data-act="just" data-g="${g.id}" data-v="${v}" data-key="j${t}${g.id}"${v < -50 || v > 50 ? " disabled" : ""} aria-label="${esc(say(a))}${rad ? " " + esc(rad) : ""}">${t}</button>`;
    return `${rad ? "" : `<h3 id="${i}">Adjust light</h3>`}<div class="sgju" role="group" aria-labelledby="${i}">${rad ? `<b id="${i}" class="sgju-n">${esc(rad)}</b>` : ""}${kn(o - 10, "−", "Dimmer")}
      <input type="range" min="-50" max="50" step="10" value="${o}" data-act="just" data-g="${g.id}" data-key="jr${g.id}" aria-label="${esc(say("The light compared with the scene"))}${rad ? ", " + esc(rad) : ""}" aria-valuetext="${pct(o)}">${kn(o + 10, "+", "Brighter")}
      <span class="sg-varde" aria-live="polite">${pct(o)}</span>${o ? `<button type="button" class="ater" aria-label="${esc(say("Reset to the scene"))}${rad ? ", " + esc(rad) : ""}" data-act="just" data-g="${g.id}" data-v="0" data-key="j0${g.id}">Reset to the scene</button>` : ""}</div>`;
  }
  panel() {
    if (!this.k._hass) return ""; this.koll();
    const room = this.k._data.roomGroups.filter((g) => this.lamps(g).length).sort((a, b) => this.lamps(b).length - this.lamps(a).length);
    return (room.length > 1 ? this.html(this.gr("_alla"), "Whole house") : "") + room.map((g) => this.html(g, g.nameLabel)).join("");
  }
  assign(g, v) {
    if (!Number.isFinite(v) || adjustmentProblem(this.k._hass)) return;
    const k = this.k, L = this.lamps(g), no = L.find((e) => k.profileAllows && !k.profileAllows(e)) || L[0]; if (no && k._control?.blocked(no)) return;   // says why itself; without it the helper below would be written although no lamp may change
    this.koll(); v = Math.max(-50, Math.min(50, Math.round(v / 10) * 10));
    const st = this.k._hass.states;
    const before = {};
    for (const e of this.lamps(g)) {
      before[e] = { eo: this.eo[e], base: this.base[e] };
      if (this.base[e] == null) this.base[e] = st[e].attributes.brightness / (1 + (this.eo[e] || 0) / 100);
      const base = this.base[e], brightness = Math.max(1, Math.min(255, Math.round(base * (1 + v / 100))));
      this.follow(e, v, base, before[e], () => this.k._call("light", "turn_on", e, { brightness }));
      if (v) this.eo[e] = v; else { delete this.eo[e]; delete this.base[e]; }
    }
    this.write(Object.keys(before));
  }
  // Remember the last level the light accepted, and return to it if the newest call fails.
  async follow(e, v, base, before, call) {
    const f = (this.flight[e] ||= { n: 0, ...before }), sc = this.sc, id = (f.last = (f.last || 0) + 1);
    f.n++;
    let ok;
    try { ok = (await call()) !== false; } catch { ok = false; }
    if (ok) { f.eo = v; f.base = v ? base : undefined; }
    if (id === f.last) f.failed = !ok;
    if (--f.n) return;
    delete this.flight[e];
    if (!f.failed || this.sc !== sc) return;
    if (f.eo) { this.eo[e] = f.eo; this.base[e] = f.base; } else { delete this.eo[e]; delete this.base[e]; }
    if (this.base[e] == null) delete this.base[e];
    this.write([e]); this.k._restored?.();
  }
}
export const ADJUST_CSS = `.sgju{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:4px 0 8px}
  .sgju button{min-width:48px;min-height:44px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);font-size:var(--sg-fs-l)}
  .sgju button:disabled{opacity:.5}.sgju-n{flex-basis:100%;overflow-wrap:anywhere}.sgju .ater{font-size:inherit;padding:0 14px;flex-basis:100%}
  .sgju input{flex:1;min-width:min(100%,120px);min-height:44px;accent-color:var(--sg-fokus)}.sgju input:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}`;
