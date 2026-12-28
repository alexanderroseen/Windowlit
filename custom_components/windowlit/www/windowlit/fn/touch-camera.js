// Fingers move the 3D view the way they move a map. One finger moves. Two fingers zoom, turn and move at once, around the point between them.
// Two fingers side by side, straight up or down, tilt. The mouse and the keyboard still go through OrbitControls.
import { THREE, styleEl } from "../overview.js";
import { icon } from "./icons.js";
import { t, loadLanguage } from "./lang.js";

const R = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), hypot = Math.hypot;
const SLOP = 3, SLOP_MARK = 8, SLOP_LEFT = 6;   // px before one finger moves the view: on the picture, from a room's ring, and when the other finger has just been lifted
const SURE = 4, DECIDE = 8, WAIT = 16;          // px before two fingers have shown what they want: when it cannot be a tilt, when it can, and how long one of them may lie still
const TWIST = 8 * R, TWIST_PX = 28;             // a turn starts here: the angle, and how far that is along the circle, so that short distances do not turn by a slip
const TILT = 0.4 * R;                           // per px
const NEAR = 12 * R;                            // ground seen flatter than this is not followed exactly: it runs away towards the horizon
const COAST = 320, REST = 60, TOGETHER = 120;   // ms
const BARS = ":scope>:is(.inrbar,.angra,.tidmarke)", LS_TIP = "sg_fingertips", LS_OPEN = "sg_viewbuttons";
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), out = (s) => 1 - (1 - s) ** 3;
const kept = (k) => { try { return localStorage.getItem(k) === "1"; } catch (e) { return false; } }, keep = (k, v) => { try { localStorage.setItem(k, v ? "1" : "0"); } catch (e) { /* a private window */ } };
const pair = ([a, b]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.max(20, hypot(a.x - b.x, a.y - b.y)), dir: Math.atan2(b.y - a.y, b.x - a.x) });

/** Did the fingers turn, or was it a crooked pinch? turn in radians; first, now and least are the distances between the fingers. */
export function twists(turn, first, now, least = Math.min(first, now)) {
  const a = Math.abs(turn); return a >= TWIST && a * least >= TWIST_PX && a >= 0.45 * Math.abs(Math.log(now / first));
}
/** What two fingers want: "tilt", "map" or null while it is too early to say. a, b = { x0, y0, x, y } */
export function wish(a, b) {
  const A = [a.x - a.x0, a.y - a.y0], B = [b.x - b.x0, b.y - b.y0], la = hypot(...A), lb = hypot(...B), most = Math.max(la, lb), least = Math.min(la, lb);
  const beside = Math.abs(a.y0 - b.y0) < 0.6 * Math.abs(a.x0 - b.x0), straight = ([x, y]) => Math.abs(y) > 1.7 * Math.abs(x), far = la > lb ? A : B;
  if (most < (!beside || Math.abs(far[0]) > Math.abs(far[1]) ? SURE : DECIDE)) return null;
  if (!beside || !straight(far)) return "map";
  if (least < DECIDE / 2) return most < WAIT ? null : "map";   // the browser tells about one finger at a time
  return straight(A) && straight(B) && A[1] * B[1] > 0 && least > 0.35 * most ? "tilt" : "map";
}

/** Where "Back" stands: on top of the buttons that move the view, open or closed, or to the left of them where the picture is too low for that. */
export function backPlace(frame, box, height, gap = 8) {
  const over = frame.bottom - box.top + gap;
  return over + height + gap <= frame.bottom - frame.top ? { right: `${Math.round(frame.right - box.right)}px`, bottom: `${Math.round(over)}px` } : { right: `${Math.round(frame.right - box.left + gap)}px`, bottom: `${Math.round(frame.bottom - box.bottom)}px` };
}

export class TouchCamera {
  constructor(k) { this.k = k; this.fingers = new Map(); this.mode = null; this.twist = true; this.track = []; this.many = -1e9; }

  // ---- the view ----
  get c() { return this.k._controls; }
  locked() { const F = this.k._fn; return !!(F && F.read_ && F.read_("angle")); }
  canTurn() { return !this.locked(); }
  canTilt() { return !!this.c && this.c.enableRotate && !this.k._view2d && !this.k._fmUp && !this.locked(); }
  /** The point on level y under a place on the screen. Flat views: the distance goes on evenly instead of running away, also above the horizon. */
  ground(at, y) {
    const k = this.k, cam = k._cam, p = cam.position, r = k._canvas.getBoundingClientRect();
    const d = new THREE.Vector3(((at.x - r.left) / r.width) * 2 - 1, 1 - ((at.y - r.top) / r.height) * 2, 0.5).unproject(cam).sub(p), flat = hypot(d.x, d.z), a = Math.atan2(-d.y, flat);
    const H = Math.max(p.y - y, 0.12 * p.distanceTo(this.c.target)), D = a >= NEAR ? H / Math.tan(a) : H / Math.tan(NEAR) + (H / Math.sin(NEAR) ** 2) * (NEAR - a);
    return new THREE.Vector3(p.x + (flat ? (d.x / flat) * D : 0), p.y - H, p.z + (flat ? (d.z / flat) * D : 0));
  }
  /** What the finger takes hold of: the thing under it, or the ground. */
  grab(at) {
    const k = this.k, p = k._cam.position; let hit = null; k._cam.updateMatrixWorld();
    try { hit = k._pickUp({ clientX: at.x, clientY: at.y }); } catch (e) { /* the model is being rebuilt */ }
    if (hit && hit.point) { const q = hit.point; if (Math.atan2(p.y - q.y, hypot(q.x - p.x, q.z - p.z)) >= NEAR) return this.ground(at, q.y); }
    return this.ground(at, k._plantG0 || 0);
  }
  /** One step: zoom and turn around A, then move so that A lies under `at`. A is taken again where a limit stopped the view, so that the way back starts at once. */
  apply({ A, at, zoom = 1, turn = 0 }) {
    const c = this.c, cam = this.k._cam; if (!c || !cam) return;
    if (this.fingers.size === 2 && this.k._areaGate?.out(zoom)) zoom = 1;   // past the furthest place: on through the clouds to the map
    const p = cam.position, T = c.target, d = p.distanceTo(T), s = clamp(d * zoom, c.minDistance, c.maxDistance) / d;
    for (const v of [p, T]) { v.sub(A).multiplyScalar(s); if (turn) v.applyAxisAngle(UP, turn); v.add(A); }
    cam.lookAt(T); cam.updateMatrixWorld();
    if (at) { const g = this.ground(at, A.y), x = A.x - g.x, z = A.z - g.z; for (const v of [p, T]) { v.x += x; v.z += z; } }
    const stopped = this.limit(); c.update(); cam.updateMatrixWorld();
    if (at && (stopped || Math.abs(s - zoom) > 1e-9)) A.copy(this.ground(at, A.y));
  }
  /** The card's own limits move only what the camera looks at. Here the camera comes along: the view stops at the edge instead of swinging round. */
  limit() {
    const p = this.k._cam.position, T = this.c.target, p0 = p.clone(), T0 = T.clone(); this.k._limit();
    p.copy(p0).add(T).sub(T0); return T.distanceToSquared(T0) > 1e-12;
  }
  tilt(by) {
    const c = this.c, p = this.k._cam.position, o = p.clone().sub(c.target), r = o.length(), a = Math.atan2(o.x, o.z), v = clamp(Math.acos(clamp(o.y / r, -1, 1)) + by, c.minPolarAngle, c.maxPolarAngle);
    p.set(Math.sin(v) * Math.sin(a), Math.cos(v), Math.sin(v) * Math.cos(a)).multiplyScalar(r).add(c.target); c.update();
  }
  /** What the mouse left behind of its own roll-out must not go on under the fingers. */
  still() { const c = this.c; if (c._sphericalDelta) { c._sphericalDelta.set(0, 0, 0); c._panOffset.set(0, 0, 0); } }
  /** Runs step(part) with parts that add up to 1. Through the card's own camera movement, so that anything else that moves the camera takes over. */
  glide(dur, step) {
    if (this.k._withoutMotion()) { step(1); this.k._drawNow(); return; }
    let done = 0; this.k._cctv = { t0: performance.now(), dur, ease: out, step: (s) => { step(s - done); done = s; } }; this.k._drawNow();
  }

  // ---- the fingers ----
  twists(...a) { return twists(...a); }
  down(id, x, y, o = {}) {
    if (o.first && this.fingers.size) this.clear();   // the browser says that no other finger is down: one was lost
    if (!this.fingers.size) { this.orbit = o.orbit ? id : null; this.slop = o.mark ? SLOP_MARK : SLOP; this.last = null; this.still(); this.c.dispatchEvent({ type: "start" }); this.listen(true); }
    this.fingers.set(id, { x, y, x0: x, y0: y }); this.phase();
  }
  /** Fingers that held a selected thing and turned out to want the view. at = [{ id, x, y, x0, y0 }] */
  adopt(at, twist) { this.clear(); for (const f of at) this.down(f.id, f.x0, f.y0); if (!twist) { this.twist = false; this.mode = "map"; this.used(); } for (const f of at) this.move(f.id, f.x, f.y); }
  phase() {
    const F = [...this.fingers.values()], n = F.length; for (const f of F) { f.x0 = f.x; f.y0 = f.y; }
    this.mode = null; this.A = null; this.track = []; this.twist = true;
    if (n > 1) { this.many = performance.now(); this.slop = SLOP_LEFT; this.k._letGo && this.k._letGo(); }
    if (n === 2) { const m = pair(F); this.first = m.span; this.least = m.span; this.was = m; this.turned = 0; this.turning = false; this.gap = 0; }
  }
  move(id, x, y, time = performance.now()) {
    const f = this.fingers.get(id); if (!f || !this.c || !this.k._cam) return; f.x = x; f.y = y;
    const F = [...this.fingers.values()]; if (F.length === 1) this.one(f, time); else if (F.length === 2) this.two(F, time);
  }
  one(f, time) {
    if (!this.mode) {
      if (hypot(f.x - f.x0, f.y - f.y0) < this.slop) return;
      this.mode = "pan"; this.last = null; this.A = this.grab(this.slop === SLOP_LEFT ? f : { x: f.x0, y: f.y0 }); this.used();
    }
    this.apply({ A: this.A, at: f }); this.note(time, f.x, f.y, 0, 0);
  }
  two(F, time) {
    const n = pair(F), dir = wrap(n.dir - this.was.dir), y0 = this.was.y; this.was = { ...n, span: this.was.span }; this.turned += dir; this.least = Math.min(this.least, n.span);
    if (!this.mode) {
      this.mode = wish(...F); if (!this.mode) return;
      if (this.mode === "tilt" && !this.canTilt()) this.mode = "map";
      this.used(); if (this.mode === "tilt") return;
    }
    if (this.mode === "tilt") return this.tilt((y0 - n.y) * TILT);
    if (!this.A) this.A = this.grab({ x: (F[0].x0 + F[1].x0) / 2, y: (F[0].y0 + F[1].y0) / 2 });
    let turn = 0;
    if (this.turning) {   // the first degrees were held back: they are given out while the fingers go on turning, so that nothing jumps and 30 degrees become 30
      const more = this.gap * dir > 0 ? Math.sign(dir) * Math.min(Math.abs(this.gap), 1.5 * Math.abs(dir)) : 0; this.gap -= more; turn = dir + more;
    } else if (this.twist && this.canTurn() && twists(this.turned, this.first, n.span, this.least)) { this.turning = true; this.gap = this.turned; }
    const zoom = this.was.span / n.span; this.was.span = n.span;
    this.apply({ A: this.A, at: n, zoom, turn }); this.note(time, n.x, n.y, Math.log(zoom), turn);
  }
  note(time, x, y, ln, turn) { const L = this.track; L.push({ time, x, y, ln, turn }); while (L.length > 2 && time - L[0].time > 90) L.shift(); }
  /** How fast the fingers went when they let go, per ms, or null when they lay still. */
  speed(time) {
    const L = this.track, a = L[0], b = L[L.length - 1]; if (L.length < 2 || time - b.time > REST) return null;
    const ms = Math.max(16, b.time - a.time), sum = (n) => L.slice(1).reduce((v, e) => v + e[n], 0) / ms, x = (b.x - a.x) / ms, y = (b.y - a.y) / ms, fast = Math.max(1, hypot(x, y) / 2.5);
    return { x: x / fast, y: y / fast, ln: clamp(sum("ln"), -0.004, 0.004), turn: clamp(sum("turn"), -0.004, 0.004), A: this.A, at: { x: b.x, y: b.y }, time };
  }
  up(id, time = performance.now(), cancelled) {
    if (!this.fingers.has(id)) return;
    const n = this.fingers.size, one = n === 1 && this.mode === "pan", left = !cancelled && (one || (n === 2 && this.mode === "map")) ? this.speed(time) : null;
    this.fingers.delete(id); if (n > 1) this.last = left;
    if (n > 1) { this.phase(); this.last = left; return; }
    const v = one ? left : !cancelled && !this.mode && this.last && time - this.last.time < TOGETHER ? this.last : null, orbit = this.orbit === id;
    this.clear(); if (!orbit && this.c) this.c.dispatchEvent({ type: "end" });
    if (v && this.c && !this.k._withoutMotion() && (hypot(v.x, v.y) > 0.05 || Math.abs(v.ln) > 2e-4 || Math.abs(v.turn) > 2e-4)) this.coast(v);
  }
  coast(v) { const m = COAST / 3, at = { ...v.at }; this.glide(COAST, (s) => { at.x += v.x * m * s; at.y += v.y * m * s; this.apply({ A: v.A, at, zoom: Math.exp(v.ln * m * s), turn: v.turn * m * s }); }); }
  clear() { this.listen(false); this.fingers.clear(); this.mode = null; this.track = []; this.last = null; }

  listen(on) {
    if (this.ac) { this.ac.abort(); this.ac = null; } if (!on) return;
    this.ac = new AbortController(); const o = { capture: true, signal: this.ac.signal };
    document.addEventListener("pointermove", (e) => this.move(e.pointerId, e.clientX, e.clientY, e.timeStamp || undefined), o);
    for (const n of ["pointerup", "pointercancel"]) document.addEventListener(n, (e) => this.up(e.pointerId, e.timeStamp || undefined, n === "pointercancel"), o);
  }
  connect() {
    const k = this.k, c = this.c, frame = k._frame_el, canvas = k._canvas, touch = (e) => e.pointerType === "touch" && this.c && this.c.enabled !== false && k._cam;
    c.touches = { ONE: null, TWO: null }; c.addEventListener("end", () => { if (this.fingers.size) k._touch = true; }); c.addEventListener("change", () => this.show());
    if (this.on) return; this.on = true;
    // The frame hears a finger before what lies on the picture does: when the view is already held, the next finger belongs to it, wherever it lands on the picture.
    frame.addEventListener("pointerdown", (e) => {
      if (!touch(e)) return; const mark = e.target !== canvas && e.target.closest(".sgnl .nl"); if (e.target !== canvas && !mark && !e.target.closest(".inr,.hand")) return;
      if (this.fingers.size && !e.isPrimary) { e.stopPropagation(); e.preventDefault(); this.down(e.pointerId, e.clientX, e.clientY); }
      else if (mark && !k._plantDrag && !k._handDrag) this.down(e.pointerId, e.clientX, e.clientY, { first: e.isPrimary, mark: true });
    }, { capture: true });
    canvas.addEventListener("pointerdown", (e) => { if (touch(e)) this.down(e.pointerId, e.clientX, e.clientY, { first: e.isPrimary, orbit: true }); });
    frame.addEventListener("click", (e) => { if (performance.now() - this.many < 400 && e.target.closest && e.target.closest(".sgnl .nl")) { e.stopPropagation(); e.preventDefault(); } }, { capture: true });
    this.buttons(); this.tip();
  }

  // ---- the same with buttons (WCAG 2.5.1), and the line that tells about the fingers ----
  buttons() {
    const k = this.k, box = (this.box = document.createElement("div")); k._frame_el.append(styleEl(CSS), box); box.className = "sgtc";
    box.innerHTML = `<div class="sgtcg" id="sgtcg" role="group" aria-label="Move the view">${BUTTONS.map(([id, text, svg]) => `<button type="button" data-tc="${id}" aria-label="${text}">${svg}</button>`).join("")}</div><button type="button" class="sgtck" data-sg="move-view" aria-expanded="false" aria-controls="sgtcg" aria-label="Buttons that move the view">${icon("relocate")}</button>`;
    this.group = box.firstChild; this.opener = box.lastChild; this.open = kept(LS_OPEN);
    this.opener.addEventListener("click", () => { this.open = !this.open; keep(LS_OPEN, this.open); this.show(); });
    this.group.addEventListener("click", (e) => { const b = e.target.closest("[data-tc]"); this.show(); if (b && b.getAttribute("aria-disabled") !== "true") this.press(b.dataset.tc); });
    this.words(); loadLanguage(k._hass).then((n) => n && this.words());
    if (typeof ResizeObserver !== "function" || typeof MutationObserver !== "function") return;
    const size = new ResizeObserver(() => this.lift()), look = () => { for (const e of k._frame_el.querySelectorAll(BARS)) size.observe(e); this.lift(); };
    const flat = k._frame_el.querySelector(".v2d"); if (flat) new MutationObserver(() => this.show()).observe(flat, { attributes: true, attributeFilter: ["aria-pressed"] });   // without motion the camera is there before 2D is on
    size.observe(k._frame_el); size.observe(box); new MutationObserver(look).observe(k._frame_el, { childList: true }); look();
  }
  /** The bars at the bottom come and go. The buttons stand on top of the one that is in their way, so that a selected thing does not take them away. */
  lift() {
    const F = this.k._frame_el.getBoundingClientRect(); this.box.classList.toggle("low", F.height < 360); const left = this.box.getBoundingClientRect().left; let up = 0;
    for (const e of this.k._frame_el.querySelectorAll(BARS)) { const r = e.getBoundingClientRect(); if (r.height && r.right > left) up = Math.max(up, F.bottom - r.top); }
    if (up > F.height * 0.7) up = 0; if (up !== this.raised) { this.raised = up; this.box.style.bottom = up ? `${Math.round(up + 8)}px` : ""; }
    const back = this.k._skBack, r = this.box.getBoundingClientRect(), at = back && r.height ? backPlace(F, r, back.offsetHeight || 44) : null; if (at) Object.assign(back.style, at);
  }
  words() {
    const h = this.k._hass, name = (e, s) => { e.setAttribute("aria-label", s); e.title = s; };
    this.group.setAttribute("aria-label", t(h, "Move the view")); name(this.opener, t(h, "Buttons that move the view"));
    for (const [id, text] of BUTTONS) name(this.group.querySelector(`[data-tc=${id}]`), t(h, text));
    if (this.line) this.line.textContent = t(h, "Pinch to zoom, turn with two fingers");
    this.show();
  }
  show() {
    if (!this.box) return; const turn = this.canTurn(), tilt = this.canTilt(), key = `${this.open}${turn}${tilt}`; if (key === this.key) return; this.key = key;
    this.group.hidden = !this.open; this.k._frame_el.classList.toggle("sgtco", this.open); this.opener.setAttribute("aria-expanded", String(this.open));
    for (const b of this.group.children) b.setAttribute("aria-disabled", String(!(b.dataset.tc[0] === "z" || (b.dataset.tc[0] === "t" ? turn : tilt))));
    this.lift();
  }
  press(id) {
    const c = this.c, k = this.k; if (!c || c.enabled === false) return; const [, , , how, by] = BUTTONS.find((b) => b[0] === id); this.still(); k._cctv = null; if (id === "zout" && k._areaGate?.onward()) return;
    this.glide(COAST, how === "tilt" ? (s) => this.tilt(by * s) : (s) => this.apply({ A: c.target.clone(), ...(how === "zoom" ? { zoom: by ** s } : { turn: by * s }) }));
  }
  tip() {
    if (kept(LS_TIP) || !matchMedia("(pointer: coarse)").matches) return;
    this.line = document.createElement("p"); this.line.className = "sgtct"; this.k._frame_el.append(this.line); this.words();
  }
  used() { if (this.line) { this.line.remove(); this.line = null; keep(LS_TIP, true); } }
}

const S = (d) => `<svg class="sg-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`, TURN = '<path d="M5.5 9.5A7 7 0 1 1 5 14"/><path d="M5 4.5v5h5"/>';
// name, text, picture, what it does, how much. Zoom is the same step as + and - on the keyboard.
const BUTTONS = [
  ["zout", "Zoom out", icon("minus"), "zoom", 1.25], ["zin", "Zoom in", icon("plus"), "zoom", 0.8],
  ["tleft", "Turn left", S(TURN), "turn", -30 * R], ["tright", "Turn right", S(`<g transform="matrix(-1 0 0 1 24 0)">${TURN}</g>`), "turn", 30 * R],
  ["up", "See more from above", S('<path d="M12 3v9M8.5 8.5 12 12l3.5-3.5"/><path d="M4 17.5 12 14l8 3.5-8 3.5Z"/>'), "tilt", -15 * R],
  ["low", "See more from the side", S('<path d="M3 12h9M8.5 8.5 12 12l-3.5 3.5"/><path d="M16 5v14M20 5v14M16 5h4M16 19h4"/>'), "tilt", 15 * R],
];
const CSS = `
  .sgnl .nl{touch-action:none}
  .sgtc{position:absolute;right:8px;bottom:calc(8px + var(--sg-lagh,0px));z-index:1;display:flex;flex-direction:column;align-items:flex-end;gap:8px;max-width:calc(100% - 16px);pointer-events:none}
  .sgtc button{pointer-events:auto;box-sizing:border-box;width:48px;min-width:48px;height:48px;padding:0;display:grid;place-items:center;border:1px solid var(--sg-kant);border-radius:var(--sg-r-stor);background:var(--sg-yta-panel);color:var(--sg-text);box-shadow:var(--sg-skugga-1);cursor:pointer;touch-action:manipulation}
  .sgtc button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgtc svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  .sgtck[aria-expanded=true]{background:var(--sg-aktiv);color:var(--sg-aktiv-text)}
  .sgtcg{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px}.sgtcg[hidden]{display:none}
  .sgtc.low .sgtcg{max-width:156px}
  .sgtcg [aria-disabled=true]{opacity:.45;cursor:not-allowed}
  .ram.sgtco>.sgtct{bottom:calc(120px + var(--sg-lagh,0px))}.ram.sgtco>.sgtc.low~.sgtct{bottom:calc(64px + var(--sg-lagh,0px))}
  .sgtct{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(64px + var(--sg-lagh,0px));z-index:1;margin:0;box-sizing:border-box;width:max-content;max-width:calc(100% - 16px);padding:8px 14px;border-radius:var(--sg-r-stor);border:1px solid var(--sg-kant);background:var(--sg-yta-panel);color:var(--sg-text);font-size:var(--sg-fs);line-height:1.35;text-align:center;pointer-events:none}`;

/** Called when the card has built its controls, also when it builds them again. */
export function touchCamera(k) {
  if (!k._controls || !k._canvas || !k._frame_el) return;
  const old = k._touchCam; if (old) old.clear();
  (k._touchCam = old && old.canvas === k._canvas ? old : Object.assign(new TouchCamera(k), { canvas: k._canvas })).connect();
}
