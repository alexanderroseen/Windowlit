// The way out from the house to the map of the area: the Map button, and a pinch or a turn of the wheel past the furthest place the camera goes.
// Small, since every card loads it. The map itself (area-map.js) is fetched the first time somebody is on the way there.
import { icon } from "./icons.js";
import { say } from "./lang.js";
import { command } from "./commands.js";
import { styleEl } from "../overview.js";
import { ask } from "./style.js";
import { Gate } from "./area-math.js";

const USUAL = 30e3;       // ms: measured to 3–7 s on a fast line and computer, longer on a small one
const CSS = `
  .amfetch{position:fixed;inset:auto 16px calc(24px + env(safe-area-inset-bottom,0px));margin:0 auto;box-sizing:border-box;width:min(380px,calc(100vw - 32px));padding:14px 16px 16px;border:1px solid var(--sg-kant);border-radius:var(--sg-r-l);background:var(--sg-yta-panel);color:var(--sg-text);font-size:var(--sg-fs);line-height:1.35;box-shadow:0 8px 32px rgba(0,0,0,.4)}
  .amfetch b{display:block;font-weight:600}.amfetch span{display:block;margin-top:2px;color:var(--sg-text-2)}
  .amfetch i{display:block;position:relative;height:6px;margin-top:12px;border-radius:3px;overflow:hidden;background:var(--sg-linje)}.amfetch i::after{content:"";position:absolute;inset:0;width:35%;border-radius:3px;background:var(--sg-text);animation:amfetch 1.4s ease-in-out infinite alternate}
  @keyframes amfetch{to{transform:translateX(186%)}}
  @media (prefers-reduced-motion:reduce){.amfetch i::after{animation:none;width:100%;opacity:.5}}`;
/** Says that the map is on its way, above everything else on the page whatever is open there. Returns what takes it away. */
export function fetching(k) {
  const el = document.createElement("div"), a = document.createElement("div"), line = document.createElement("i"), more = document.createElement("span"), b = document.createElement("b"); el.className = "amfetch"; a.setAttribute("role", "status"); line.setAttribute("aria-hidden", "true");
  b.textContent = say("Fetching the map…"); more.textContent = say("It usually takes 5 to 30 seconds. The map opens by itself."); el.append(styleEl(CSS), a, line); k.shadowRoot.append(el); el.popover = "manual"; try { el.showPopover?.(); } catch (e) { /* an older browser: it lies above the card anyway */ }
  a.append(b, more); const slow = setTimeout(() => { more.textContent = say("It takes longer than usual. You can go on meanwhile."); }, USUAL);
  return () => { clearTimeout(slow); el.remove(); };
}

const NEAR = 0.6;         // of the furthest distance: from here the map is fetched, to be there when the fingers are
const WHEEL_REST = 260;   // ms: a wheel says nothing when it stops

const TOLD = "Home Assistant fetches a map from OpenFreeMap and a satellite picture from EOX once and keeps them, and rain radar from open weather services while somebody looks. The map server can infer the neighbourhood from a tile about 1 to 2 km wide at most latitudes, since the streets and houses near the home come with it. In the Nordic countries MET Norway is told it to about a kilometre, to say when it will rain. No name or address is sent.";
const STREETS_TOLD = "Home Assistant fetches them once from OpenFreeMap and keeps them, so that the map is sharp close up. The map server can then infer the neighbourhood from a tile about 1 to 2 km wide at most latitudes, instead of 3 to 10. No name or address is sent.";
const ROUGH = "windowlit_rough_map", UNSHARP = "windowlit_no_streets";   // a no, on this screen: to the finer map, and to the streets
const kept = (what) => { try { return !!(what === "map" ? localStorage.getItem(ROUGH) : localStorage.getItem(UNSHARP)); } catch (e) { return false; } };
const keep = (what) => { try { if (what === "map") localStorage.setItem(ROUGH, "1"); else localStorage.setItem(UNSHARP, "1"); } catch (e) { /* asked again next time */ } };

export class AreaGate {
  constructor(k) { this.k = k; this.gate = new Gate(); this.there = null; }
  async start() {
    const k = this.k, side = k.shadowRoot?.querySelector(".hoger"), c = k._hass?.areaPlace || k._hass?.config; if (!side || !c || c.latitude == null || c.longitude == null || !k._hass.callWS) return;
    try { const r = await command(k._hass, "area_map", { only_whether: true }); this.there = !!r.exists; const less = r.detail === false ? "map" : r.streets === false ? "streets" : ""; this.rough = this.there && less && k.isAdmin() && !kept(less) ? less : ""; this.sharp = r.streets !== undefined; } catch (e) { return; }   // a demo, or a Home Assistant that has not restarted since the update
    if (!this.there && !k.isAdmin()) return;
    const b = (this.button = document.createElement("button")); b.type = "button"; b.className = "kartk sg-bildknapp"; b.dataset.sg = "area-map"; b.title = say("Map of the area"); b.setAttribute("aria-label", b.title); b.innerHTML = `${icon("area")}<span></span>`; b.lastChild.textContent = say("Map");
    side.querySelector(".hem").before(b); b.addEventListener("click", () => this.go());
  }
  /** Not while something is moved, drawn or walked through. */
  free() { const k = this.k, c = k._controls; return !!c && c.enabled !== false && !k._gaOn && !k._fmUp && !k._rest && !k._imageModeOn && !k._pressHook && !k._mode?.activeOnes?.().length; }
  farthest(part = 0.998) { const c = this.k._controls, d = this.k._cam.position.distanceTo(c.target); return d >= c.maxDistance * part; }

  /** One more step out, with a button or a key, from the furthest place: to the map. */
  onward() { if (!this.there || !this.farthest() || !this.free()) return false; this.go(); return true; }

  /** Fetches the code and the map once. */
  load() {
    return (this.loading ||= Promise.all([import("./area-map.js" + new URL(import.meta.url).search), command(this.k._hass, "area_map")]).then(([m, r]) => { if (!r.map) throw { code: "no_map" }; this.map = new m.AreaMap(this.k, r.map, !!r.streets); setTimeout(() => this.map?.ready(), 200); return this.map; }).catch((e) => { this.loading = null; throw e; }));
  }
  /** What is asked of Home Assistant: an integration from before the streets does not know the word. */
  get all() { return this.sharp ? { detail: true, streets: true } : { detail: true }; }
  /** A map from before the fine tiles, or before the streets: the server learns more than the first yes said, so it is asked again, once for each. The old map stays if not. */
  async finer() {
    const k = this.k, what = this.rough, streets = what === "streets"; this.rough = "";
    if (!(await ask(k, { title: streets ? say("Fetch the streets and houses near the home?") : say("Fetch a more detailed map?"), text: say(streets ? STREETS_TOLD : TOLD) + "\n\n" + say("It usually takes 5 to 30 seconds. The map opens by itself."), ja: say("Fetch"), no: say("Keep the map as it is") }))) { keep(what); return null; }
    const done = fetching(k);
    try { await command(k._hass, "fetch_area_map", this.all); this.map?.remove(); this.map = this.loading = null; }
    catch (e) { this.rough = what; k._message?.(say("The map could not be fetched right now. Try again later.")); }
    return done;
  }
  async go() {
    const k = this.k, b = this.button; let done = null, asked = false; if (this.busy || !this.free()) return; this.busy = true; b?.setAttribute("aria-busy", "true");
    try {
      if (!this.there) {
        if (!(await ask(k, { title: say("Fetch the map of the area?"), text: say(TOLD) + "\n\n" + say("It usually takes 5 to 30 seconds. The map opens by itself."), ja: say("Fetch"), no: say("Cancel") }))) return;
        done = fetching(k); await command(k._hass, "fetch_area_map", this.all); this.there = asked = true;
      }
      else if (this.rough) { const whole = this.rough === "map"; done = await this.finer(); asked = whole && !!done; }   // a yes to the streets is not a yes to the satellite picture
      await this.load(); done?.(); if (asked) this.map.fetchPhoto(); if (this.free()) this.map.enter(!done); else k._message?.(say("The map of the area is ready. Open it with Map."));
    } catch (e) { k._message?.(say(e?.code === "too_early" ? "Wait a minute before you try again." : "The map could not be fetched right now. Try again later.")); }
    finally { done?.(); this.busy = false; b?.removeAttribute("aria-busy"); }
  }

  /** Zooming the house by f (> 1 is out). True when the way to the map took it, so that the camera stays. */
  out(f, wheel) {
    if (!this.gate.held) {
      if (this.map?.open) return true; if (this.there && f > 1 && !this.map && this.farthest(NEAR) && this.free()) this.load().catch(() => {});
      if (!this.there || f <= 1 || !this.farthest() || !this.free()) return false;
      if (!this.map) return false;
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
