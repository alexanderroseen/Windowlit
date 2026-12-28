// The way out from the house to the map of the area: the Map button, and a pinch or a turn of the wheel past the furthest place the camera goes.
// Small, since every card loads it. The map itself (area-map.js) is fetched the first time somebody is on the way there.
import { icon } from "./icons.js";
import { say } from "./lang.js";
import { command } from "./commands.js";
import { ask } from "./style.js";
import { Gate } from "./area-math.js";

const WHEEL_REST = 260;   // ms: a wheel says nothing when it stops

export class AreaGate {
  constructor(k) { this.k = k; this.gate = new Gate(); this.there = null; }
  async start() {
    const k = this.k, side = k.shadowRoot?.querySelector(".hoger"), c = k._hass?.config; if (!side || !c || c.latitude == null || c.longitude == null || !k._hass.callWS) return;
    try { this.there = !!(await command(k._hass, "area_map", { only_whether: true })).exists; } catch (e) { return; }   // a demo, or a Home Assistant that has not restarted since the update
    if (!this.there && !k.isAdmin()) return;
    const b = (this.button = document.createElement("button")); b.type = "button"; b.className = "kartk sg-bildknapp"; b.dataset.sg = "area-map"; b.title = say("Map of the area"); b.setAttribute("aria-label", b.title); b.innerHTML = `${icon("area")}<span></span>`; b.lastChild.textContent = say("Map");
    side.querySelector(".hem").before(b); b.addEventListener("click", () => this.go());
  }
  /** Not while something is moved, drawn or walked through. */
  free() { const k = this.k, c = k._controls; return !!c && c.enabled !== false && !k._gaOn && !k._fmUp && !k._rest && !k._imageModeOn && !k._pressHook && !k._mode?.activeOnes?.().length; }
  farthest() { const c = this.k._controls, d = this.k._cam.position.distanceTo(c.target); return d >= c.maxDistance * 0.998; }

  /** One more step out, with a button or a key, from the furthest place: to the map. */
  onward() { if (!this.there || !this.farthest() || !this.free()) return false; this.go(); return true; }

  /** Fetches the code and the map once. */
  load() {
    return (this.loading ||= Promise.all([import("./area-map.js" + new URL(import.meta.url).search), command(this.k._hass, "area_map")]).then(([m, r]) => { if (!r.map) throw { code: "no_map" }; return (this.map = new m.AreaMap(this.k, r.map)); }).catch((e) => { this.loading = null; throw e; }));
  }
  async go() {
    const k = this.k, b = this.button; if (this.busy || !this.free()) return; this.busy = true; b?.setAttribute("aria-busy", "true");
    try {
      if (!this.there) {
        if (!(await ask(k, { title: say("Fetch the map of the area?"), text: say("Home Assistant fetches a map from OpenFreeMap once and keeps it, and rain radar from open weather services while somebody looks. The map server is told roughly where you live, within about 150 km. In the Nordic countries MET Norway is told it to about a kilometre, to say when it will rain. No name or address is sent."), ja: say("Fetch"), no: say("Cancel") }))) return;
        k._message?.(say("Fetching the map…")); await command(k._hass, "fetch_area_map"); this.there = true;
      }
      await this.load(); this.map.enter();
    } catch (e) { k._message?.(say(e?.code === "too_early" ? "Wait a minute before you try again." : "The map could not be fetched right now. Try again later.")); }
    finally { this.busy = false; b?.removeAttribute("aria-busy"); }
  }

  /** Zooming the house by f (> 1 is out). True when the way to the map took it, so that the camera stays. */
  out(f, wheel) {
    if (!this.gate.held) {
      if (this.map?.open) return true; if (!this.there || f <= 1 || !this.farthest() || !this.free()) return false;
      if (!this.map) { this.load().catch(() => {}); return false; }
      this.up = true;
    }
    return this.move(f, wheel);
  }
  /** Zooming the map by f (> 1 is in). True when the way back to the house took it. */
  down(f, wheel) {
    if (!this.gate.held) { if (f <= 1 || !this.map?.open || !this.map.homeward()) return false; this.up = false; }
    return this.move(1 / f, wheel);
  }
  /** One gesture may turn round on the way: it goes on in the clouds until it is let go. */
  move(out, wheel) { const p = this.gate.push(this.up ? out : 1 / out); this.map.through(this.up ? p : 1 - p); if (wheel) this.later(); return true; }
  later() { clearTimeout(this.wait); this.wait = setTimeout(() => this.letGo(), WHEEL_REST); }
  /** Let go in the middle of the clouds: on to the side that is nearest the way it went. */
  letGo() { clearTimeout(this.wait); if (!this.gate.held || !this.map) return; const on = this.gate.letGo(); this.map.trip(on === this.up ? 1 : 0); }
  changed(on) { this.button?.setAttribute("aria-expanded", String(on)); }
  close() { this.gate.letGo(); this.map?.leave(true); }

  listen() {
    const k = this.k, c = k._controls; if (!c || c === this.c) return; this.c = c; c.addEventListener("end", () => this.letGo());
    if (this.canvas === k._canvas) return; this.canvas = k._canvas;
    k._canvas.addEventListener("wheel", (e) => { if (this.out(Math.exp(Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 33 : 1))) * 0.0022), true)) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true, passive: false });
  }
}

/** Called when the card has built its controls, also when it builds them again. */
export function areaGate(k) {
  if (!k._controls || !k._canvas || !k._frame_el) return; const g = (k._areaGate ||= new AreaGate(k)); g.listen(); if (!g.started) { g.started = true; g.start(); }
}
