import { half } from "./plan-camera.js";
import { groundStorey } from "./storey-name.js";
import { sameWay, takenOn, upOf } from "./plan-signs.js";

// The saved picture of the plan as the floor of the 2D view: the quick card itself lies under the picture of the 3D card, so that the light, the dots of the lamps and the signs of the rooms
// are the same in both. The 3D card then draws only its layers, on nothing. Without a picture, when the home has changed since it was drawn, close up, and where a layer colours the rooms, the plan is live.
export const SHARP = 1.7, COVER = 0.6;   // points of the screen for each one in the picture before it is too coarse · how much of the frame the picture has to fill, along its longer side
const REST_MS = 140, LOOK_MS = 500, LAYER = 5;   // LOOK_MS: how often the buttons on the picture are looked for
const KEPT = /^(robots|robot|network|natet|zigbee|wifi|camera|kamera|kamtack|kamforslag|sensor|rorelsetackning|motion_spots|klimat_|klienter|energy|energi_|draft|ground_heat|pets|lamp_trail|ljusniva|music_waves|narvaro|varmebalans|markering|matning)/;
const SKY = /^(vader_mane|vader_yr|sol_|vilo_)/;
const BUTTONS = ["open_3d", "view_buttons", "lamp_button", "names_button", "zoom_buttons", "motion_dots", "latest_event", "people", "climate", "warnings"];

const numbers = (s) => { const n = String(s || "").split(/[\s,]+/).filter(Boolean).map(Number); return n.length > 5 && n.every(Number.isFinite) ? [0, 1].map((k) => n.filter((_, i) => i % 2 === k)) : null; };
const ends = (l) => [Math.min(...l), Math.max(...l)];
/** What a saved picture shows, read from the rooms as they lie in it, whatever lens and margin it was drawn with: its height in metres on the floor, and the point of the house in its middle, to the
 *  right (r) and upwards (u). rooms: [{ id, area }] of the picture, boxes: { id: [[x0, z0, x1, z1], …] } in metres, up: the way that is up. Null when the rooms do not lie as in the house. */
export function shownIn(rooms, boxes, up, aspect) {
  const [ux, uz] = up, rx = -uz || 0, rz = ux, P = [];
  for (const r of rooms) {
    const n = numbers(r.area), b = boxes[r.id]; if (!n || !b || !b.length) continue;
    const c = b.flatMap(([x0, z0, x1, z1]) => [[x0, z0], [x1, z1]]), h = ends(c.map(([x, z]) => x * rx + z * rz)), v = ends(c.map(([x, z]) => x * ux + z * uz)), X = ends(n[0]), Y = ends(n[1]);
    P.push([h[0], v[1], X[0], Y[0]], [h[1], v[0], X[1], Y[1]]);
  }
  if (P.length < 4) return null;
  const mean = (i) => P.reduce((a, p) => a + p[i], 0) / P.length, [mr, mu, mx, my] = [0, 1, 2, 3].map(mean); let a = 0, b = 0;
  for (const p of P) { a += (p[0] - mr) * (p[2] - mx) * aspect - (p[1] - mu) * (p[3] - my); b += (p[0] - mr) ** 2 + (p[1] - mu) ** 2; }
  const s = a / b; if (!(s > 0)) return null;   // of the picture's height, for each metre
  const off = Math.max(...P.map((p) => Math.max(Math.abs(p[2] - mx - (p[0] - mr) * s / aspect), Math.abs(p[3] - my + (p[1] - mu) * s)))); if (off > 0.02) return null;
  return { high: 1 / s, r: mr + (0.5 - mx) * aspect / s, u: mu - (0.5 - my) / s };
}
/** Where the picture lies in a frame: parts of its width and height. pic: shownIn(), at: the camera's goal [x, z], high: metres from the top of the frame to the bottom, on the floor. */
export function placeOf(pic, up, at, high, aspect, picAspect) {
  const [ux, uz] = up, h = pic.high / high, w = h * picAspect / aspect;
  return { ox: 0.5 + (pic.r - at[0] * -uz - at[1] * ux) / (high * aspect) - w / 2, oy: 0.5 - (pic.u - at[0] * ux - at[1] * uz) / high - h / 2, w, h };
}
/** Is the picture good enough here? */
export function goodAt(f, W, dpr, pixels) {
  const part = (o, n) => Math.max(0, Math.min(1, o + n) - Math.max(0, o)); return f.w * W * dpr <= pixels * SHARP && Math.max(part(f.ox, f.w), part(f.oy, f.h)) >= COVER && Math.min(part(f.ox, f.w), part(f.oy, f.h)) >= COVER / 2;
}
/** Is another floor shown than the one in the picture? */
const elsewhere = (k) => { const S = k._storeys; return !!S && (S.selected >= 0 && S.selected !== (groundStorey(k._data) || 0) || !!S.apart); };
/** Does something in the 3D card change how the rooms themselves look, or is somebody working in the house? Then only the live plan is true. */
export const needsLive = (k) => k._displayMode !== 1 || elsewhere(k) || !!k._control?.timeTravel?.() || !!k._fmUp || !!k._mode?.activeOnes?.().length || Object.values(k._floorExtra || {}).some((x) => x && x.over && x.i > 0);

export class PlanFloor {
  /** boxes: the rooms of each room group in metres. up: the way that is up in the picture, { landscape, portrait }. */
  constructor(k, boxes, up) { this.k = k; this.boxes = boxes; this.up = up; this.shown = false; this.gone = false; this.at = null; this.start().catch((e) => { console.warn("windowlit: plan-floor.js", e); this.off(); }); }
  async start() {
    const k = this.k, [A] = await Promise.all([import("./quick-auto.js"), import("./quick-card.js")]);
    const [j, sign] = await Promise.all([A.readJob(k).catch(() => null), A.signature(k).catch(() => null)]); if (this.gone) return;
    if (j && j.done && sign && j.done.sign !== sign) return this.off();   // the home has changed since the pictures were drawn
    const q = this.card = document.createElement("windowlit-quick-card"), c = k._config || {}, hide = [...BUTTONS, ...["lamp_dots", "room_signs"].filter((n) => c[n] === false)];
    q._under = { portrait: this.portrait(), taken: [], zoom: 1, compass: false, f: { ox: 0, oy: 0, w: 1, h: 1 } }; q.inert = true; q.setAttribute("aria-hidden", "true"); q.style.cssText = "position:absolute;inset:0;opacity:0;pointer-events:none;transform-origin:0 0";
    const box = this.box = document.createElement("div"); box.style.cssText = "position:absolute;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none"; box.append(q);   // a plan that is moved stays inside the frame
    q.setConfig({ layout: "image_only", show_heading: false, show_source: false, actions: [], status: { show: false }, image: { aspect: "fill", view: "plan", weather_chip: false, hide } });
    k._canvas.before(box); this.hass = k._hass; q.hass = k._hass; k._drawNow();
  }
  portrait() { const e = this.k._frame_el; return !!e.clientHeight && e.clientWidth < e.clientHeight; }
  picture() { const q = this.card, i = q && q.shadowRoot && q.shadowRoot.querySelector("img.grund"); return i && q._plan2 && q._room && !q._plan && !q._noPic && i.complete && i.naturalWidth ? i : null; }
  /** Every picture of the 3D card. True when the saved picture is the floor and only the layers are to be drawn. */
  frame() {
    const { k, card: q } = this; if (!q || this.gone) return false;
    const now = performance.now(); if (this.shown && !this.moving && now - (this.looked || 0) > LOOK_MS) { this.looked = now; const l = takenOn(k); if (String(l) !== String(q._under.taken)) { q._under.taken = l; q._sig = ""; q._draw(); } }
    if (k._hass !== this.hass) { this.hass = k._hass; q.hass = k._hass; }
    const e = k._frame_el, W = e.clientWidth, H = e.clientHeight, up = this.portrait(); if (!W || !H) return false;
    if (q._under.portrait !== up) { q._under.portrait = up; this.at = null; q._sig = ""; q._draw(); }
    const own = /-portrait/.test(q._p || ""), top = this.up[own ? "portrait" : "landscape"], t = k._controls.target, d = k._cam.position.distanceTo(t), aspect = q._fa;
    if (this.rooms !== q._room) { this.rooms = q._room; this.pic = q._room && aspect ? shownIn(q._room, this.boxes, top, aspect) : null; } if (!this.pic) return this.show(false);
    const f = placeOf(this.pic, top, [t.x, t.z], 2 * (d + t.y) * half(k._cam.fov), W / H, aspect); this.place(f, W, H);
    const i = this.picture(), on = !!i && !needsLive(k) && sameWay(top, upOf(k._cam)) && goodAt(f, W, Math.min(2, window.devicePixelRatio || 1), own ? 1280 : 1920);   // a plan that has been turned is live
    return this.show(on);
  }
  show(on) {
    const q = this.card; if (on !== this.shown) { this.shown = on; q.style.transition = this.k._withoutMotion() ? "none" : "opacity .2s"; q.style.opacity = on ? "1" : "0"; }
    return on;
  }
  /** While a finger moves the plan the card is only moved along; at rest it is laid out anew, with signs and dots of their own size. */
  place(f, W, H) {
    const q = this.card, a = this.at, sig = [f.ox, f.oy, f.w, f.h, W, H].map((x) => x.toFixed(4)).join(); if (sig === this.sig) return; this.sig = sig;
    const lay = () => { this.moving = false; this.at = { ...f, W, H }; Object.assign(q._under, { f, taken: takenOn(this.k), zoom: this.k._plan2d?.zoom?.() || 1 }); q.style.transform = "none"; q._sig = ""; q._draw(); };
    clearTimeout(this.wait); if (!a || a.W !== W || a.H !== H) return lay();
    this.moving = true; const s = f.w / a.w; q.style.transform = `translate(${((f.ox - a.ox * s) * W).toFixed(2)}px,${((f.oy - a.oy * s) * H).toFixed(2)}px) scale(${s.toFixed(5)})`;
    this.wait = setTimeout(() => { if (!this.gone) lay(); }, REST_MS);
  }
  /** Only the layers and their signs, on nothing. */
  draw() {
    const { _renderer: r, _scen: s, _cam: cam } = this.k, bg = s.background, a = r.getClearAlpha(), shadow = r.shadowMap.autoUpdate, was = cam.layers.mask;
    for (const top of s.children) {
      const name = top.name || ""; if (!top.visible || SKY.test(name)) continue; const kept = KEPT.test(name);
      top.traverseVisible((o) => { if (kept || o.isSprite || o.isLight) o.layers.enable(LAYER); });
    }
    try { s.background = null; r.setClearAlpha(0); r.shadowMap.autoUpdate = false; cam.layers.set(LAYER); r.setRenderTarget(null); r.clear(); r.render(s, cam); }
    finally { s.background = bg; r.setClearAlpha(a); r.shadowMap.autoUpdate = shadow; cam.layers.mask = was; }
  }
  off() { this.gone = true; this.shown = false; clearTimeout(this.wait); this.box?.remove(); this.card = null; }
}
