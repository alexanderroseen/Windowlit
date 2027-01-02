// The house of the full picture, alive: the finished picture is there at once, and the 3D card is laid on top of it, seen from the same place, when it is ready.
// A screen that cannot keep up goes on showing the finished picture, and nothing is said about it. Fetched only for Home as a full picture on a wide screen (dashboard-full.js).
import { screenLimit } from "./weak-screen.js";

const KEY = "windowlit-live", DAY = 864e5, REST_DAYS = 7, READY_MS = 60e3, CALM_MS = 400, SETTLE_MS = 12e3, AWAY_MS = 60e3, SLOW_MS = 120, START_MS = 1500;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
const write = (v) => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch (e) {} };

/** A touch screen from Apple without the system of 2024, which came with URL.parse: an iPad from 2018 or before, with 2 GB. Safari does not tell the memory, and a page in a kiosk app does not tell the version. */
export const oldApple = (nav = navigator, url = globalThis.URL) => /^Apple/.test(nav.vendor || "") && nav.maxTouchPoints > 1 && typeof (url && url.parse) !== "function";

/** May the 3D view be started on this screen? A failure is remembered for a week, and so are two times within a week that the page was gone while the house was alive (trying is left): the browser ran out of memory and loaded the page again.
 *  other: the house is alive in another window, and what is written is about that one. */
export function may(now = Date.now(), nav = navigator, other = false) {
  const v = read(); if (v.trying && !other) { const n = (now - v.at < REST_DAYS * DAY ? v.n || 0 : 0) + 1; write(n > 1 ? { no: now } : { n, at: now }); if (n > 1) return false; }
  if (v.no && now - v.no < REST_DAYS * DAY && now >= v.no) return false;
  return screenLimit(nav) !== "low" && !oldApple(nav) && !(nav.connection && nav.connection.saveData);
}

/** The lens and the place of a finished picture. camera and view: as the pictures were saved, aspect: the picture itself. The canvas it was drawn on could be higher than the picture that was cut out of it. az: the side the house is seen from. */
export function cameraOf({ camera, view } = {}, aspect, az = 0) {
  const pos = camera && camera.pos; if (!Array.isArray(pos) || pos.length !== 3 || !pos.every(Number.isFinite) || !(aspect > 0)) return null;
  const drawn = camera.aspekt || camera.aspect || aspect, full = camera.fov || 30, fov = drawn < aspect ? 2 * Math.atan(Math.tan(full * Math.PI / 360) * drawn / aspect) * 180 / Math.PI : full;
  // The older files say where the camera was before it was moved to fit the house. The direction is always the same: 50 degrees down, from the side of the entrance.
  const own = view && Array.isArray(view.pos) && view.pos.every((v, i) => Math.abs(v - pos[i]) < 0.01) && (view.goal || view.mal), a = az * Math.PI / 180, p = 50 * Math.PI / 180, d = pos[1] / Math.sin(p);
  return { pos, fov, goal: own || [pos[0] - Math.sin(a) * Math.cos(p) * d, 0, pos[2] - Math.cos(a) * Math.cos(p) * d] };
}

const KEEP = new Set(["sun", "season", "surfaces", "visanar", "rorligt", "isOpen"]);   // what the house itself looks like. Layers, signs and panels are not a part of the picture
const NOT_IN = /^(kameror|cameras|energi|energy|oppet_ytor|open_areas|robots|robotspar|thing_sign|vaxter|plants|trad_former|alltid|always|narvaro_vagor)$|skylt|^robot|^skog_|^(vader_(drivor|yr|sno|regn)|weather_wall_snow)$/;
export const inPicture = (o) => !o.isSprite && !NOT_IN.test(o.name || "");

/** Holds the 3D card in the place of the picture: it stands where the 2D view does (_plan2d), and answers the same questions. */
export class Stage {
  constructor(k, cam, lib) { this.k = k; this.at = cam; this.lib = lib; this.sig = ""; }
  lens() { return this.at.fov; }
  near() { return null; }
  zoom() { return 1; }
  hold() {
    const k = this.k, c = k._controls; if (!c || !k._cam) return; k._plan2d = this; k._cctv = null; k._anim = null; c.enabled = false;
    Object.assign(c, { minPolarAngle: 0, maxPolarAngle: Math.PI, minDistance: 0.1, maxDistance: 1e5 });
    if (k._displayMode !== 1) k._assignDisplayMode(1, false); k.assignView(this.at.pos, this.at.goal); k._size();
  }
  frame() {
    const k = this.k, sig = [k._displayMode, Math.round((k._night || 0) * 4), k._lookOn, !!k._lookIs].join(); if (sig === this.sig && k._snitt) return; this.sig = sig;
    const around = this.lib.around(k); if (around) this.lib.snitt(k, { h: this.lib.cut, around, whole: this.lib.whole(k) });
  }
  /** Before every picture: a value that changes at home gets a new sign, or its sign is shown again. */
  flat() { this.k._scen.traverse((o) => { if (o.visible && !inPicture(o)) o.visible = false; }); return false; }
  off() { if (this.k._plan2d === this) this.k._plan2d = null; if (this.k._snitt) this.lib.snittAv(this.k); }
}

/** How long one picture takes, the graphics card included. */
export function pace(k, n = 4) {
  const gl = k._renderer.getContext(), px = new Uint8Array(4), one = () => { k._frame(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  one(); const t0 = performance.now(); for (let i = 0; i < n; i++) one(); return (performance.now() - t0) / n;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Is the house alive in another window? A window that is gone holds nothing. */
const elsewhere = async () => { try { return (await navigator.locks.query()).held.some((l) => l.name === KEY); } catch (e) { return false; } };
async function parts() {
  const [card, F, cut, plan, floors, things] = await Promise.all([customElements.get("windowlit-card") || import("../windowlit-card.js"), import("../functions.js"), import("./section-cut.js"), import("./plan-camera.js"), import("./floors.js"), import("./movable.js")]);
  return { card, features: Object.fromEntries(F.FEATURES.filter((f) => !KEEP.has(f.id)).map((f) => [f.id, false])), snitt: cut.snitt, snittAv: cut.snittAv, frame: cut.frame, cut: plan.PLAN_CUT, around: (k) => floors.reachOf(k._data.room, plan.WALL), whole: things.wholeThings };
}

const CSS = `.live{position:absolute;pointer-events:none;opacity:0;overflow:hidden;transform:var(--zt,none);transform-origin:0 0}.live.on{opacity:1}.bild.zoom .live{opacity:0}
  @media (prefers-reduced-motion:no-preference){.live{transition:opacity 1.2s}}`;
// zoomed in to a room the finished picture is sharper than a canvas that is stretched
const BARE = ":host{position:relative}*{visibility:hidden!important;transition:none!important;animation:none!important}.kort.kort{position:static!important}.kort.kort .ram.ram{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;min-height:0!important;max-height:none!important;aspect-ratio:auto!important;border:0!important;border-radius:0!important}canvas{visibility:visible!important}";   // only the house: also when the card has something to say

/** One for each house on Home. The quick card says where its picture lies (place) and gives it what is known about the home (hass). */
export class LivePicture {
  constructor({ libs = parts, make = () => document.createElement("windowlit-card"), test = pace, ready = READY_MS, start = START_MS, rest = AWAY_MS } = {}) { Object.assign(this, { libs, make, test, readyMs: ready, startMs: start, restMs: rest }); this.n = 0; this.on = false; this.seen = () => this.awake(); }
  /** b: the frame of the picture, css: the place of the picture in it, from: what is saved about its camera, aspect: its shape. Null: a picture that the 3D view has no counterpart to, as the plan: the house waits a minute for the section to come back, so that it is not built anew for every press. */
  place(b, css, from, aspect) {
    this.info = b && from ? { b, from, aspect } : null; if (!this.info) return this.on ? this.rest() : this.away();
    const key = JSON.stringify([from.camera, aspect]); if (this.k && (this.key !== key || !this.on && this.box.parentNode !== b)) this.away();   // held the other way, or the quick card was built anew before the house was ready
    if (this.on && this.box.parentNode !== b) this.into(b); if (this.resting) this.rise();
    this.key = key; if (this.box && this.css !== css) { this.css = css; this.box.style.cssText = css; } this.want = css; if (this.shown && !this.k) this.soon();
  }
  /** Under what is said on the picture. */
  into(b) { const at = b.querySelector(".aktiv"); if (at) b.insertBefore(this.box, at); else b.append(this.box); }
  /** The quick card builds its page anew when the view is changed, and a 3D card that is taken out of the page gives everything back. This one is kept for as long as it is ours, as the screensaver does (idle-park.js). */
  park(k) {
    k._rest = { tidy() {}, draws: () => false, park: (end) => { if (this.k !== k || !this.on) return false; this.end = end; this.later(); return true; },
      back: () => { if (!this.end) return false; this.end = null; if (this.shown && !this.resting) clearTimeout(this.awayT); return true; } };
  }
  /** Not seen and not drawn, but still there. */
  rest() { if (!this.resting) { this.resting = true; this.box.classList.remove("on"); this.k._visible = false; } this.later(); }
  rise() { this.resting = false; clearTimeout(this.awayT); this.box.classList.add("on"); this.k._visible = true; this.k._drawNow?.(); }
  later() { clearTimeout(this.awayT); this.awayT = setTimeout(() => this.away(), this.restMs); }
  hass(h) { this.h = h; if (this.k && h) this.k.hass = h; }
  /** Somebody can see Home: the house may come alive. Otherwise the graphics card is given back after a minute. */
  show(on) {
    on = !!on; if (on === !!this.wanted) return; this.wanted = on; document[on ? "addEventListener" : "removeEventListener"]("visibilitychange", this.seen); this.awake();
  }
  awake() {
    const on = this.wanted && !document.hidden; if (on === !!this.shown) return; this.shown = on; clearTimeout(this.awayT); if (on) { if (!this.k) this.soon(); else { if (this.left) this.mark(); if (this.resting) this.later(); } } else { clearTimeout(this.soonT); this.soonT = 0; if (this.left) this.clear(); if (this.k) this.later(); }
  }
  /** The page is shown first. */
  soon() { if (this.soonT || this.never || this.k) return; this.soonT = setTimeout(() => { this.soonT = 0; if (this.shown && this.info && this.h && !this.k) this.start(); }, Date.now() - this.goneAt < AWAY_MS ? this.startMs * 4 : this.startMs); }   // between the plan and the section and back: not a new house for every press
  async start() {
    if (this.k || !this.info) return; const n = ++this.n, off = () => n !== this.n; this.k = true;
    const other = await elsewhere(); if (off()) return; if (!may(Date.now(), navigator, other)) { this.never = true; this.k = null; return; }
    const { b, from, aspect } = this.info; this.mark(); window.addEventListener("pagehide", this.left = () => this.clear());   // the page was left in the usual way
    try { navigator.locks.request(KEY, { mode: "shared" }, () => new Promise((r) => { if (off()) r(); else this.free = r; })).catch(() => {}); } catch (e) {}
    try {
      const L = await this.libs(); if (off()) return;
      const box = (this.box = document.createElement("div")), k = (this.k = this.make()); box.className = "live"; box.setAttribute("aria-hidden", "true"); box.inert = true; this.css = this.want; box.style.cssText = this.css;
      const st = document.createElement("style"); st.textContent = CSS; k.style.cssText = "display:block;height:100%"; k._flyFromLink = () => {}; k._firstView = false;   // it is seen as the plan in the quick card is
      const ready = new Promise((r) => k.addEventListener("sg-hus-klar", () => r(true), { once: true })); k.setConfig({ type: "custom:windowlit-card", chips: false, aspect: "auto", features: L.features }); k.hass = this.h; box.append(st, k);
      this.into(b);
      if (k.shadowRoot) { const s = document.createElement("style"); s.textContent = BARE; k.shadowRoot.append(s); }
      const came = await Promise.race([ready, wait(this.readyMs).then(() => false)]); if (off()) return; if (!came || !k._scen) throw new Error("the house was not ready in time");
      const rooms = (k._data.room || []).filter((r) => r.box), f = L.frame(rooms, aspect < 1 ? "portrait" : "landscape"), cam = cameraOf(from, aspect, f ? f.az : 0); if (!cam) throw new Error("the picture has no camera");
      this.stage = new Stage(k, cam, L); this.stage.hold(); k.addEventListener("sg-hus-klar", () => { if (!off()) { this.stage.sig = ""; this.stage.hold(); if (this.on) this.park(k); } });   // the things in the house have changed, and it was built again
      k._glGone = () => this.fail(new Error("the 3D graphics were lost"));
      for (let t = 0, calm = 0; t < SETTLE_MS && calm < CALM_MS; t += 100) { await wait(100); if (off()) return; calm = k._raf || k.getAttribute?.("data-ljuskarta") === "raknar" || k.getAttribute?.("data-room-light") === "working" ? 0 : calm + 100; }   // the lamps have come on and their light is worked out
      const ms = this.test(k); if (ms > SLOW_MS) throw new Error(`one picture takes ${Math.round(ms)} ms`);
      this.park(k); box.classList.add("on"); this.on = true;
    } catch (e) { if (!off()) this.fail(e); }
  }
  /** As long as the house is alive and seen this stands written. Is it there when the page starts, the browser closed the page. */
  mark() { const v = read(); write({ trying: Date.now(), n: v.n, at: v.at }); }
  clear() { const v = read(); write(v.n ? { n: v.n, at: v.at } : null); }
  fail(e) { console.info("windowlit: the finished picture stays,", (e && e.message) || e); this.away(); this.never = true; write({ no: Date.now() }); }
  away() {
    this.n++; clearTimeout(this.soonT); clearTimeout(this.awayT); this.soonT = 0; if (this.left) { this.clear(); window.removeEventListener("pagehide", this.left); this.left = null; this.goneAt = Date.now(); } if (this.free) this.free(); this.free = null; this.on = this.resting = false;
    const box = this.box; this.box = this.k = this.stage = null; this.css = ""; if (box) box.remove(); const end = this.end; this.end = null; if (end) end();   // the card gives its graphics card back when it is taken out of the page
  }
}
