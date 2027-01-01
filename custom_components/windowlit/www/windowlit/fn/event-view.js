// Something happens at home: a gate opens, the car comes, a parcel lies outside. For 15 seconds the chosen camera is in the corner of the 3D view, and a line of text
// for as long as it is so. event-picture.js decides which picture; here is what the home chose, what must never be covered, and the picture itself.
// The home chooses in Settings (event-choice.js). Without a choice functions.js never fetches this file.
import { eventPicture, PICTURE_MS } from "./event-picture.js";
import { customCameras } from "./camera-data.js";
import { guestOn, liveSwitches, sitterOn } from "./home-state.js";
import { chosenEvents } from "./event-list.js";
import { esc, styleEl } from "../overview.js";
import { say, t } from "./lang.js";

export const EVERY = 3000, TIMEOUT = 8000, CAR_MS = 10 * 60e3, ROWS = 3;
const WORKING = /^(placera-|furnish$|designer$|sunDay$)/;   // moving, furnishing, drawing, or another day than today
const DEAD = ["unavailable", "unknown"], GATE = { on: "open", off: "closed" };

/* Top right, under the buttons: the floors are in the middle to the left, the views, Undo and Back at the bottom to the right. */
const CSS = `
  .sgev{position:absolute;z-index:1;right:10px;top:calc(var(--topph,54px) + 10px);width:clamp(168px,28%,320px);display:flex;flex-direction:column;align-items:flex-end;gap:6px;pointer-events:none}
  .sgev[hidden],.sgev [hidden]{display:none}
  .ram:has(>.tbk:not([hidden]))>.sgev{top:calc(max(var(--topph,54px),106px) + 10px)}
  .ram:has(>.med:not([hidden]))>.sgev{top:calc(var(--topph,54px) + 72px)}
  .kort.sgharlarm .sgev,.kort.sgmedark:not(.sgsida,.sgdator) .sgev,.ram.medpanel>.sgev,.ram:has(>.panel:not([hidden]),.tvdialog)>.sgev{display:none}
  .sgev button{position:relative;display:block;box-sizing:border-box;width:100%;min-height:44px;aspect-ratio:16/9;padding:0;overflow:hidden;pointer-events:auto;cursor:pointer;background:#000;color:#fff;border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r-stor);box-shadow:var(--sg-skugga-2)}
  .sgev img{display:block;width:100%;height:100%;object-fit:cover}
  .sgev .sgev-n{position:absolute;inset:0;display:grid;place-items:center;padding:8px 44px 8px 12px;font-size:var(--sg-fs-s);font-weight:400;line-height:1.3;overflow-wrap:anywhere}
  .sgev .sgev-x{position:absolute;right:6px;top:6px;width:28px;height:28px;display:grid;place-items:center;border-radius:50%;background:rgba(0,0,0,.7);color:#fff;font-size:1.25rem;line-height:1}
  .sgev button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgev ul{list-style:none;display:flex;flex-direction:column;align-items:flex-end;gap:4px;max-width:100%;margin:0;padding:0}
  .sgev li{box-sizing:border-box;max-width:100%;padding:4px 12px;border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r-stor);background:var(--sg-yta-panel);color:var(--sg-text);font-size:var(--sg-fs-s);line-height:1.35;overflow-wrap:anywhere;box-shadow:var(--sg-skugga-1)}`;

/** The state in the words of event-picture.js. A tracker can be in another zone: away. What nobody knows is neither, so nothing starts when it comes back. */
export function reading(kind, id, s) {
  const v = s && s.state; if (!v || DEAD.includes(v)) return "unknown";
  if (kind === "car") return v === "home" ? "home" : "not_home";
  if (kind === "gate" && !id.startsWith("cover.")) return GATE[v] || "unknown";
  return v;
}

/** What is over the view or takes the whole of it: the picture never lies on top of it, and is not shown afterwards either. */
export function covered(k) {
  const F = k._fn, idle = F?.activeOnes?.get("idle"), beside = !!k._card?.matches?.(".sgsida,.sgdator"), p = k._panel;   // beside: what is open stands next to the picture of the house, not over it
  return !!((k._alarm?.now || []).length || idle?.ring || (idle?.night && !idle.night.hidden) || k._rest || k._gaOn || F?.activeOnes?.get("photo")?.hiddenOnes || k._timeT != null ||
    (!beside && (k._sheet?.v || k._selected)) || (p && !p.hidden && (!beside || k._frame_el?.contains(p))) ||
    (k._mode?.activeOnes?.() || []).some((x) => WORKING.test(x.id)) || k.shadowRoot?.querySelector?.("dialog[open],.tvdialog"));
}

/** The home's own people at a screen with everything: the rule of the doorbell, and never with a guest or a babysitter. A shared screen on the wall is as at the doorbell. */
export function mayShow(k, h) {
  const F = k._fn, c = k._config || {}; if (!h?.states || !F || F.profile() !== "alla" || k._childMode?.() || k._sitterMode?.()) return { enabled: false, guest: true, sitter: true };
  const ids = liveSwitches(h.states, c); return { enabled: true, guest: guestOn(h.states, c, ids), sitter: sitterOn(h.states, c, ids) };
}

export default {
  start(ctx) {
    const k = (this.k = ctx.card), frame = k._frame_el || ctx.rotation.querySelector(".ram");
    this.was = null; this.came = new Map(); this.told = ""; this.stopped = false;
    this.style = styleEl(CSS);
    const el = (this.el = document.createElement("div")); el.className = "sgev"; el.hidden = true;
    el.innerHTML = `<button type="button" aria-label="Close" hidden><span class="sgev-b"></span><span class="sgev-n"></span><span class="sgev-x" aria-hidden="true">×</span></button><ul role="status"></ul>`;
    this.box = el.querySelector("button"); this.place = el.querySelector(".sgev-b"); this.note = el.querySelector(".sgev-n"); this.list = el.querySelector("ul");
    this.box.addEventListener("click", (e) => { e.stopPropagation(); this.close(); });
    ctx.rotation.append(this.style); frame.append(el);
    this.seen = () => this.look(); document.addEventListener("visibilitychange", this.seen);
    this.look();
  },
  stop() {
    this.stopped = true; document.removeEventListener("visibilitychange", this.seen); this.rest(); this.drop();
    this.was = null; this.came.clear(); this.el.remove(); this.style.remove();
  },
  /** After everything else that hears the same change, so that a doorbell or a warning in it goes first. */
  update() { if (this.waits) return; this.waits = true; queueMicrotask(() => { this.waits = false; if (!this.stopped) this.look(); }); },
  close() {
    const had = this.k.shadowRoot?.activeElement === this.box; this.look(true);
    if (had) this.k._canvas?.focus({ preventScroll: true });
  },
  beat(on) { if (on && !this.timer) this.timer = setInterval(() => this.look(), 1000); else if (!on) this.rest(); },
  rest() { clearInterval(this.timer); this.timer = 0; },

  look(dismiss = false) {
    const k = this.k, h = k._hassLive || k._hass, now = Date.now(), over = covered(k), hidden = document.hidden || k._visible === false || k.isConnected === false;
    const list = chosenEvents(k._fn?.data), S = h?.states || {}, cams = new Map(customCameras(h).map((c) => [c.image, c]));
    const events = list.map((x) => ({ ...x, state: reading(x.kind, x.id, S[x.id]), camera: x.camera && cams.has(x.camera) && k.profileAllows(x.camera) ? x.camera : null }));
    const before = this.was, may = mayShow(k, h), r = (this.was = eventPicture(before, { ...may, hidden, doorbell: over, dismiss, events, now }));
    if (!r.baseline) this.came.clear();
    // "Came home" is news for ten minutes, seen here. A car stands at home the whole night, and that is not news.
    for (const x of events) if (x.kind === "car") { const key = "car:" + x.id, on = r.baseline?.get(key); if (on === true && before?.baseline?.get(key) === false) this.came.set(x.id, now); else if (!on || now - (this.came.get(x.id) ?? now) >= CAR_MS) this.came.delete(x.id); }
    const active = r.active.filter((x) => x.kind !== "car" || this.came.has(x.id));
    this.write(over ? [] : active, S);
    if (r.picture) this.show(r.picture, cams.get(r.picture.camera), S, now); else this.drop();
    this.el.hidden = over || !(active.length || r.picture);
    this.beat(!!(active.length || r.picture));
    const lies = this.el.hidden ? "" : this.told + (r.picture ? "|picture" : ""); if (lies !== (this.lies || "")) { this.lies = lies; k._drawNow?.(); }   // the signs of the house make room for it, or come back
  },

  write(active, S) {
    const name = (id) => String(S[id]?.attributes?.friendly_name || this.k._name?.(id) || id), h = this.k._hassLive || this.k._hass;
    const text = { gate: (id) => t(h, "{a} is open", { a: name(id) }), car: (id) => t(h, "{a} came home", { a: name(id) }), parcel: () => t(h, "A parcel lies outside") };
    const order = ["gate", "car", "parcel"], all = [...new Set([...active].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)).map((x) => text[x.kind](x.id)))];
    const rows = all.length > ROWS ? [...all.slice(0, ROWS - 1), t(h, "{n} more", { n: all.length - ROWS + 1 })] : all, html = rows.map((x) => `<li>${esc(x)}</li>`).join("");
    if (html !== this.told) { this.told = html; this.list.innerHTML = html; }
  },

  show(p, c, S, now) {
    const mark = p.key + "|" + p.camera + "|" + p.since;
    if (this.mark !== mark) {
      this.drop(); this.mark = mark; this.good = false; this.next = 0; this.cam = c; this.box.hidden = false;
      this.box.setAttribute("aria-label", say("Close the picture from {a}", { a: c.nameLabel })); this.tell("Loading …");
    }
    const s = S[p.camera], src = s && !DEAD.includes(s.state) && s.attributes?.entity_picture;
    if (!src) { this.cancel(); this.good = false; this.place.replaceChildren(); return this.tell("The camera is not responding"); }
    if (this.image && now - this.asked >= TIMEOUT) this.failed();
    if (!this.image && now >= this.next) this.fetch(src, now);
  },
  tell(text) { const v = text ? say(text) : ""; if (this.note.textContent !== v) this.note.textContent = v; this.note.hidden = !v; },
  /** One picture at a time, and the element that fetched it is the one that is shown: nothing is asked for twice. */
  fetch(src, now) {
    const img = (this.image = new Image()); this.asked = now;
    img.alt = say("Camera image from {a}", { a: this.cam.nameLabel }); img.referrerPolicy = "same-origin";
    img.onload = () => { if (this.image !== img) return; this.image = null; img.onload = img.onerror = null; this.next = this.asked + EVERY; this.good = true; this.place.replaceChildren(img); this.tell(""); };
    img.onerror = () => { if (this.image === img) this.failed(); };
    img.src = src + (src.includes("?") ? "&" : "?") + "t=" + now;
  },
  /** An old picture with nothing said would pass for what happens now. */
  failed() { this.cancel(); this.next = Date.now() + EVERY; this.good = false; this.place.replaceChildren(); this.tell("The camera is not responding"); },
  cancel() { const i = this.image; this.image = null; if (i) { i.onload = i.onerror = null; i.removeAttribute("src"); } },
  drop() {
    this.cancel(); this.mark = ""; this.cam = null; this.good = false;
    for (const i of this.place.querySelectorAll("img")) i.removeAttribute("src");
    this.place.replaceChildren(); this.box.hidden = true; this.tell("");
  },
};
export { PICTURE_MS };
