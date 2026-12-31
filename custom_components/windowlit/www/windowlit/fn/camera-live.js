

import { esc } from "../overview.js";
import { camera, ptzFor, saveCamera } from "./camera-data.js";
import { aimState, reading, settled, learned, presetDirections } from "./camera-aim.js";
import { assign, hhmm, shortDate, t as tr, zoneOf } from "./lang.js";
import { sameDay } from "./night-hours.js";

const STEP_MS = 400;
const ARROWS = [["up", "▲", "Rotate up"], ["left", "◀", "Turn left"], ["right", "▶", "Turn right"], ["down", "▼", "Rotate down"]];
const TANGENT = { ArrowUp: "up", ArrowLeft: "left", ArrowRight: "right", ArrowDown: "down" };
const TURNED = { up: "{a} turned up.", left: "{a} turned left.", right: "{a} turned right.", down: "{a} turned down." };
const DEAD = ["unavailable", "unknown"];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function deadText(nameLabel, s, now = new Date(), h = null) {
  const d = s && s.last_changed ? new Date(s.last_changed) : null;
  if (!d || isNaN(d)) return tr(h, "{a} is not responding right now.", { a: nameLabel });
  return tr(h, "{a} has not responded since {k}.", { a: nameLabel, k: sameDay(d, now, zoneOf(h)) ? hhmm(h, d) : `${shortDate(h, +d)} ${hhmm(h, d)}` });
}
const HOLD_MAX = 10000, TICK = 100;
export async function holdWait(held, min = STEP_MS, max = HOLD_MAX, sleep = wait) {
  await sleep(min);
  for (let t = min; t < max && held(); t += TICK) await sleep(TICK);
}

import { privateView as cameraMode, stopMedia } from "./private-view.js";
export { cameraMode };
export const canSe = (k,c) => !!c && cameraMode(k) && k.profileAllows(c.image);

async function powerEl(k, c) {
  const h = k._hassLive || k._hass, s = h && h.states && h.states[c.image];
  if (!s || DEAD.includes(s.state)) return null;
  if (!customElements.get("ha-camera-stream")) {
    try {
      const hj = window.loadCardHelpers && await window.loadCardHelpers();
      if (hj) {
        hj.createCardElement({ type: "picture-entity", entity: c.image, camera_view: "live", show_name: false, show_state: false });
        await Promise.race([customElements.whenDefined("ha-camera-stream"), wait(4000)]);
      }
    } catch (e) {   }
  }
  let el;
  if (customElements.get("ha-camera-stream") && h.callWS) {
    el = document.createElement("ha-camera-stream");
    Object.assign(el, { hass: h, stateObj: s, muted: true, controls: true, allowExoPlayer: false });
  } else {
    const src = s.attributes && s.attributes.entity_picture; if (!src) return null;
    el = document.createElement("img");
    el.src = src.replace("/api/camera_proxy/", "/api/camera_proxy_stream/");
    el.alt = tr(h, "Live view from {a}", { a: c.nameLabel });
  }
  el.setAttribute("aria-label", tr(h, "Live view from {a}", { a: c.nameLabel }));
  return el;
}

export class CctvLive {
  constructor(k) { this.k = k; this.id = null; this.nr = 0; this.el = null; this.busy = new Set(); this.moving = null; }
  get open() { const v = this.k._sheet && this.k._sheet.v; return !!v && v.id === "camera" && !!this.id; }

  openUp(id) {
    const k = this.k, c = camera(k, id); if (!c || !k._sheet) return;
    if (!canSe(k, c)) return k._interlockMedd();
    if (this.open && this.id === id) { k._sheet.el.querySelector("h2").focus({ preventScroll: true }); return; }
    this.id = id; this.nr++;
    return k._sheet.openUp({ id: "camera", title: c.nameLabel, draw: (el) => this.draw(el), close: () => this.closed() });
  }
  close() { if (this.open) this.k._sheet.close({ silent: true }); }
  closed() { stopMedia(this.el?.querySelector?.(".sgkam-bild")?.firstElementChild); this.held = null; this.nr++; this.id = null; this.el = null; this.busy.clear(); }

  draw(el) {
    if (!canSe(this.k, camera(this.k, this.id))) return this.close();
    const k = this.k, c = camera(k, this.id), h = k._hassLive || k._hass, p = ptzFor(c, h), nr = this.nr;
    const time = k._timeT != null, read = !!(k._fn && k._fn.only()), s = h && h.states && h.states[c.image];
    this.el = el; this.sigZ = null;
    let ptz = "";
    if (p && (time || read)) ptz = `<p>${time ? "The camera cannot be controlled in Time Travel. Press Now to control it." : "This screen controls nothing, so the camera cannot be rotated here."}</p>`;
    else if (p) {
      const arrows = ARROWS.filter(([r]) => p.arrows[r]).map(([r, t, nameLabel]) => `<button type="button" data-ptz="${r}" aria-label="${nameLabel}">${t}</button>`).join("") +
        (p.home ? `<button type="button" data-ptz="home" aria-label="Back to the safe point">Home</button>` : "");
      const zoom = p.zoom ? `<div class="sgkam-zoom" role="group" aria-label="Zoom"><button type="button" data-ptz="zut" aria-label="Zoom out">−</button>` +
        `<span class="sgkam-zv">${esc(this.zoomText(h, p))}</span><button type="button" data-ptz="zin" aria-label="Zoom in">+</button></div>` : "";
      const pre = p.preset ? `<p><label>Preset <select data-preset style="min-height:44px"><option value="">Choose a position …</option>` +
        h.states[p.preset].attributes.options.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join("") + `</select></label></p>` + `<p data-known>${esc(this.knownText(h, c, p))}</p>` : "";
      ptz = `<div class="sgkam-ptz">${arrows ? `<div class="sgkam-pilar" role="group" aria-label="${esc(tr(h, "Turn {a}", { a: c.nameLabel }))}">${arrows}</div>` : ""}${zoom}</div>` +
        pre + (arrows ? `<p>A press turns the camera a little, hold to turn further. With the keyboard: the arrow keys while an arrow has focus.</p>` : "");
    }
    const dead = !s || DEAD.includes(s.state);
    el.innerHTML = `<div class="sgkam"><div class="sgkam-bild"${dead ? "" : ' aria-busy="true"'}><p>${dead ? esc(deadText(c.nameLabel, s, new Date(), h)) : "Starting live view …"}</p></div>` +
      (time ? `<p>The image is live, not from the selected time in Time travel.</p>` : "") + ptz +
      `<p>${this.maySave(h, c, s) ? `<button type="button" class="sg-lank" data-ptz="save">Save what just happened</button> ` : ""}<button type="button" class="sg-lank" data-ptz="ha">Open in Home Assistant</button></p></div>`;
    const arrow = ".sgkam-pilar button:not([data-ptz=home])";
    el.onclick = (e) => { const b = e.target.closest("button[data-ptz]"); if (b && el.contains(b) && !(e.detail && b.matches(arrow))) this.click(b); };
    el.onpointerdown = (e) => {
      const b = e.target.closest(arrow); if (!b || e.button) return;
      const up = () => { this.held = null; for (const n of ["pointerup", "pointercancel", "blur"]) removeEventListener(n, up, true); };
      for (const n of ["pointerup", "pointercancel", "blur"]) addEventListener(n, up, true);
      this.held = b.dataset.ptz; this.click(b);
    };
    el.oncontextmenu = (e) => { if (e.target.closest(arrow)) e.preventDefault(); };
    el.onchange = (e) => { const s = e.target.closest("select[data-preset]"); if (s && s.value) this.preset(s); };
    el.onkeydown = (e) => {
      const r = TANGENT[e.key], b = r && e.target.closest && e.target.closest(".sgkam-pilar button"); if (!b) return;
      e.preventDefault(); e.stopPropagation();
      const m = el.querySelector(`.sgkam-pilar [data-ptz="${r}"]`); if (m) { m.focus(); this.click(m); }
    };
    if (dead) return;
    powerEl(k, c).then((st) => {
      if (nr !== this.nr || !this.el || !canSe(k, c)) return stopMedia(st);
      const cell = this.el.querySelector(".sgkam-bild"); if (!cell) return;
      cell.removeAttribute("aria-busy");
      if (st) cell.replaceChildren(st);
      else cell.firstElementChild.textContent = k._hass && k._hass.demo ? "No live image in test mode." : k._hass && k._hass.can && !k._hass.can.cameras ? "Live image is available with Home Assistant." : tr(h, "No live view from {a} right now.", { a: c.nameLabel });
    });
  }
  zoomText(h, p) {
    const s = h.states[p.zoom], v = Number(s && s.state), max = Number(s && s.attributes.max);
    return Number.isFinite(v) && Number.isFinite(max) ? tr(h, "Zoom {n} of {m}", { n: Math.round(v), m: Math.round(max) }) : tr(h, "Zoom unknown");
  }

  update() {
    if (!this.open || !this.el) return;
    if (!canSe(this.k, camera(this.k, this.id))) return this.close();
    const k = this.k, h = k._hassLive || k._hass, p = ptzFor(camera(k, this.id), h), z = p && p.zoom && this.el.querySelector(".sgkam-zv");
    if (z) { const t = this.zoomText(h, p); assign(z, t); }
    const n = p && p.preset && this.el.querySelector("[data-known]"); if (n) assign(n, this.knownText(h, camera(k, this.id), p));
  }

  async preset(s) {
    if (!canSe(this.k, camera(this.k, this.id))) return;
    const k = this.k, c = camera(k, this.id), v = s.value; if (!c) return;
    if (await this.go(c.id, v) && this.open) k._sheet.status(tr(k._hass, "{a} is moving to {n}.", { a: c.nameLabel, n: v }));
    s.value = "";
  }

  /** Moves the camera to one of its saved positions. True when the command was taken. */
  async go(id, name) {
    if (!canSe(this.k, camera(this.k, id))) return;
    const k = this.k, h = k._hassLive || k._hass, c = camera(k, id), p = ptzFor(c, h); if (!p || !p.preset || !this.options(h, p).includes(name)) return false;
    const before = reading(h, c), mine = this.moving = {};
    if (!(await k._call("select", "select_option", p.preset, { option: name }))) return false;
    if (before && k.isAdmin() && aimState(h, c) === "follows") this.learn(id, name, before.pan, mine).catch((e) => console.error("sg-hus-3d: camera position", e));   // only an administrator may save for the home
    return true;
  }
  options(h, p) { return h.states[p.preset].attributes.options || []; }

  // Where the camera came to rest is where this position looks. Any other move from the card ends the wait.
  async learn(id, name, before, mine) {
    const k = this.k, live = () => k._hassLive || k._hass;
    const pan = await settled(() => { if (this.moving !== mine) return undefined; const r = reading(live(), camera(k, id)); return r ? r.pan : null; }, before, this.sleep || wait);
    if (this.moving !== mine) return; this.moving = null;
    const h = live(), c = camera(k, id), p = ptzFor(c, h); if (pan == null || !p || !p.preset) return;
    const list = learned(h, c, this.options(h, p), name, pan); if (!list) return;
    await saveCamera(k, id, (x) => { x.presets = list; });
    if (this.open && this.id === id) { this.update(); k._sheet.status(tr(h, "{a}: the direction of {n} is saved.", { a: c.nameLabel, n: name })); }
  }
  knownText(h, c, p) {
    if (!this.k.isAdmin() || aimState(h, c) !== "follows") return "";
    const all = this.options(h, p), n = presetDirections(h, c, all).length;
    return n < all.length ? tr(h, "The direction is known for {n} of {m} positions. Choose each one once and wait until the camera is still.", { n, m: all.length }) : "";
  }

  /** Only when Home Assistant can: its action is there, and the camera gives a video stream (2 in its features). */
  maySave(h, c, s) {
    const k = this.k; return !!(h?.services?.camera?.record && s && !DEAD.includes(s.state) && Number(s.attributes?.supported_features) & 2 && !h.demo && !(h.can && h.can.control === false) && k._timeT == null && !k._fn?.only?.() && canSe(k, c));
  }
  /** The answer comes after half a minute: in the sheet when it is still open, else over the house. */
  async saveNow(c, b) {
    const k = this.k; if (this.saving === c.image) return; this.saving = c.image; b.setAttribute("aria-busy", "true");
    const here = () => this.open && this.id === c.id;
    try {
      const m = await import("./camera-save.js"), r = await m.save(k, c, (text) => { if (here()) k._sheet.status(text); });
      if (r) { if (here()) k._sheet.status(r.text); else k._control?.receipt(r.text, { error: !r.ok }); }
      else if (here()) k._sheet.status("");
    } catch (e) { console.error("sg-hus-3d: camera-save.js", e); if (here()) k._sheet.status("Nothing was saved. Try again."); }
    finally { this.saving = null; b.removeAttribute("aria-busy"); }
  }
  async click(b) {
    if (!canSe(this.k, camera(this.k, this.id))) return;
    const r = b.dataset.ptz, k = this.k, c = camera(k, this.id); if (!c) return;
    if (r === "ha") return k._moreInfo(c.image);
    if (r === "save") return this.saveNow(c, b);
    const h = k._hassLive || k._hass, p = ptzFor(c, h); if (!p || this.busy.has(r)) return;
    this.busy.add(r); b.setAttribute("aria-busy", "true");
    let text = "";
    try {
      if (r === "home" || p.arrows[r]) this.moving = null;
      if (r === "home") { if (await k._call("button", "press", p.home)) text = tr(h, "{a} goes back to the safe point.", { a: c.nameLabel }); }
      else if (r === "zin" || r === "zut") {
        const s = h.states[p.zoom], a = s.attributes, lo = Number(a.min) || 0, hi = Number.isFinite(Number(a.max)) ? Number(a.max) : 100;
        const now = Number.isFinite(Number(s.state)) ? Number(s.state) : lo, step = Math.max(1, Math.round((hi - lo) / 7));
        const v = Math.min(hi, Math.max(lo, now + (r === "zin" ? step : -step)));
        if (v === now) text = r === "zin" ? "Zoomed in as far as it goes." : "Zoomed out as far as it goes.";
        else if (await k._call("number", "set_value", p.zoom, { value: v })) text = tr(h, "Zoom {n} of {m}.", { n: v, m: hi });
      } else if (p.arrows[r]) {
        if (await k._call("button", "press", p.arrows[r])) {
          await holdWait(() => this.held === r && this.open);
          await k._call("button", "press", p.stop);
          text = tr(h, TURNED[r], { a: c.nameLabel });
        }
      }
    } finally { this.busy.delete(r); b.removeAttribute("aria-busy"); }
    if (text && this.open) k._sheet.status(text);
  }
}
