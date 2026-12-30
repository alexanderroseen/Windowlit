







import { THREE } from "../overview.js";
import { assign, say } from "./lang.js";
import { TYPES, ceilingOver } from "./kit.js";
import { cornerMeasure, cornerNear, cornerWorld } from "./lamp-bend.js";
import { axes, wallRay, wallSurfaces } from "./wall-surfaces.js";
import { fromCeiling } from "./roof-place.js";
import { hangs } from "./wall-items.js";
import { ceilingY } from "./room-at.js";
import { deckFascia } from "./string-edges.js";


/** How far out a thing can be dragged: over the plot and a little beyond it. Near the horizon a few pixels are a hundred metres. Null where no plot is known. */
export function reach(d, beyond = 3) {
  const p = d?.plotBoundary, t = p?.length > 2 ? [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))] : d?.mark?.plot;
  return t?.length === 4 ? [t[0] - beyond, t[1] - beyond, t[2] + beyond, t[3] + beyond] : null;
}
/** Keeps the point inside, unless the thing stood outside when the drag began. */
export function within(p, from, r) { if (r && from.x >= r[0] && from.x <= r[2] && from.z >= r[1] && from.z <= r[3]) { p.x = clamp(p.x, r[0], r[2]); p.z = clamp(p.z, r[1], r[3]); } return p; }
export const toGrid = (u, keepX, keepZ) => { if (!keepX) u.x = Math.round(u.x * 20) / 20; if (!keepZ) u.z = Math.round(u.z * 20) / 20; return u; };
const HALF = 44;
const EDGE_MIN = 132;
const PULL_PX = { mouse: 4, pen: 6, touch: 8 };
const SNAP_MIN = 0.1, SNAP_PX = 14, SNAP_MAX = 0.25;
const HEIGHT_KEEPS = 12;   // centimetres: so near the height it had, it stays at it
const EDGE_NEAR = 0.35;   // metres: a lamp for the edge of a deck goes there from this far away
const POLE_UP = 0.0012, POLE_RELEASE = 0.15, POLE_SLANTED = 0.75;
const CIRCULAR = new Set(["lampItem", "pendant", "ceilingLight", "plantItem"]);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const FURNISH_CSS = `.inr{position:absolute;inset:0;overflow:hidden;pointer-events:none}
  .inr[hidden],.inrbar[hidden],.inrh[hidden],.inrm[hidden]{display:none}
  .inr svg{position:absolute;inset:0;width:100%;height:100%}
  .inrh{position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;pointer-events:auto;touch-action:none;display:grid;place-items:center}
  .inrh::before{content:"";box-sizing:border-box;width:20px;height:20px;border-radius:50%;background:var(--sg-aktiv);border:3px solid var(--sg-aktiv-text);box-shadow:0 0 0 1.5px #fff}
  .inrh.kant::before{width:26px;height:12px;border-radius:var(--sg-r-s,6px);transform:rotate(var(--v,0deg))}
  .inrh.tar::before{background:#fff}
  .inrm{position:absolute;left:0;top:0;padding:2px 8px;border-radius:var(--sg-r);background:var(--sg-aktiv-text);color:var(--sg-text);border:1px solid var(--sg-aktiv);font-size:var(--sg-fs);font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}
  .inrbar{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:2;width:max-content;max-width:calc(100% - 12px);box-sizing:border-box;padding:6px;border-radius:var(--sg-r-stor);background:var(--sg-yta);border:1px solid var(--sg-kant-yta);color:var(--sg-text);font-size:var(--sg-fs)}
  .inrbar p{margin:0 4px 6px;line-height:1.3;max-width:34em}
  .inrbar p:empty{display:none}
  .inrbar div{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
  .inrbar button{min-height:44px;min-width:44px;padding:0 10px;font:inherit;color:var(--sg-text);cursor:pointer;border-radius:var(--sg-r);border:1px solid var(--sg-kant-yta);background:rgba(255,255,255,.06)}
  .inrbar button:disabled{opacity:.55;cursor:default}
  .inrbar button.hu{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv);font-weight:700}
  .inrbar button[aria-pressed="true"]{background:#3a3420;border:2px solid var(--sg-aktiv)}
  .inrbar button:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .kort.smal.inred .topp{display:none}
  .angra:not([hidden])~.inrbar,.tidmarke:not([hidden])~.inrbar,.kort:not(.smal) .sgkmp:not([hidden])~.inrbar{bottom:68px}
  .kort.smal .sgkmp:has(~.inrbar:not([hidden])){display:none}
  .kort.smal .inrbar div{gap:4px}
  .kort.smal .inrbar button{flex:1 1 auto;padding:0 6px}`;


export function wallSnap(surfaces, u, sides, threshold) {
  const { ax, az } = axes(u.aimDir), out = {};
  for (const [axisLine, s] of sides) {
    const n = axisLine === "b" ? [ax[0] * s, ax[1] * s] : [az[0] * s, az[1] * s], t = axisLine === "b" ? az : ax, h = (axisLine === "b" ? u.b : u.d) / 2, ht = (axisLine === "b" ? u.d : u.b) / 2;
    for (const v of surfaces) {
      if (n[0] * v.n[0] + n[1] * v.n[1] > -0.9995) continue;
      if (v.y1 > u.y1 + 0.3 || v.y2 < u.y1 + 0.02) continue;
      const g = (v.a[0] - u.x) * n[0] + (v.a[1] - u.z) * n[1] - h;
      if (Math.abs(g) > threshold || (out[axisLine] && Math.abs(out[axisLine].g) <= Math.abs(g))) continue;
      const take = (v.a[0] - u.x) * t[0] + (v.a[1] - u.z) * t[1], tb = (v.b[0] - u.x) * t[0] + (v.b[1] - u.z) * t[1];
      if (Math.min(Math.max(take, tb), ht) - Math.max(Math.min(take, tb), -ht) < Math.min(0.05, ht)) continue;
      out[axisLine] = { s, g };
    }
  }
  return out;
}


export function newSize(before, hx, hz, px, pz, circular, max = 20) {
  const { ax, az } = axes(before.aimDir), min = (v) => Math.min(0.1, v), roundOff = (v) => (v >= 0.4 ? Math.round(v * 20) / 20 : Math.round(v * 100) / 100);
  const ox = before.x - (hx * ax[0] * before.b + hz * az[0] * before.d) / 2, oz = before.z - (hx * ax[1] * before.b + hz * az[1] * before.d) / 2;
  let b = hx ? clamp(roundOff(hx * ((px - ox) * ax[0] + (pz - oz) * ax[1])), min(before.b), max) : before.b;
  let d = hz ? clamp(roundOff(hz * ((px - ox) * az[0] + (pz - oz) * az[1])), min(before.d), 20) : before.d;
  if (circular) b = d = Math.max(b, d);
  return { b, d, x: ox + (hx * ax[0] * b + hz * az[0] * d) / 2, z: oz + (hx * ax[1] * b + hz * az[1] * d) / 2 };
}

const DOOR_HANDLE = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]];
const cm = (v) => `${Math.round(v * 100)} cm`;

/* What follows the wall when it is dragged: what hangs there, and a wall lamp that is a model of its own. */
const onWalls = (t) => hangs(t) || t?.lm === "wallLamp";
/* Metres. The size handles of a wall lamp would lie on top of it and take the finger that wants to move it: its size is in the panel. */
const SMALL = 0.6;
/* A door or a window in the wall. */
const OPENING = /^(fonster|altandorr|dorr|ytterdorr|garageport)/;
export class Furnish {
  constructor(m) {
    this.m = m; this.k = m.k; this.drag = null; this.snapped = null; this.text = "";
    const frame = this.k._frame_el, el = document.createElement("div"), bars = document.createElement("div");
    el.className = "inr"; el.hidden = true; el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<svg aria-hidden="true"><polygon fill="none" stroke="#171512" stroke-width="4" stroke-linejoin="round"/><polygon fill="none" stroke="#efe4d0" stroke-width="2" stroke-linejoin="round"/><path fill="none" stroke="#171512" stroke-width="10" stroke-linecap="round"/><path fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>`
      + DOOR_HANDLE.map(([x, z], i) => `<div class="inrh${x && z ? "" : " kant"}" data-i="${i}"></div>`).join("") + `<div class="inrm" data-a="b"></div><div class="inrm" data-a="d"></div>`;
    bars.className = "inrbar"; bars.hidden = true; bars.setAttribute("role", "group"); bars.setAttribute("aria-label", "Furnish");
    bars.innerHTML = `<p aria-hidden="true"></p><div></div>`;
    this.k._canvas.after(el); frame.append(bars);
    this.el = el; this.bars = bars; this.poly = [...el.querySelectorAll("polygon")]; this.line = [...el.querySelectorAll("path")];
    this.h = [...el.querySelectorAll(".inrh")]; this.lb = el.querySelector("[data-a=b]"); this.ld = el.querySelector("[data-a=d]");
    for (const h of this.h) {
      h.addEventListener("pointerdown", (e) => {
        if (this.doneFly() || this.drag || this.pinch) { e.preventDefault(); this.twoFingers(e); return; }
        if (!this.free(e)) return; const [x, z] = DOOR_HANDLE[+h.dataset.i]; this.beginPull(e, h, x, z);
      });
      h.addEventListener("wheel", (e) => { e.preventDefault(); this.k._canvas.dispatchEvent(new WheelEvent("wheel", e)); }, { passive: false });
    }
    bars.addEventListener("click", (e) => m.click(e));
    bars.addEventListener("keydown", (e) => { if (e.key === "Escape" && m.turnedOn) { e.stopPropagation(); e.preventDefault(); m.esc(); } });
    this.cancelL = null;
  }
  teardown() { this.listen(false); this.end(null, true); this.k._card.classList.remove("inred"); this.el.remove(); this.bars.remove(); }


  listen(turnedOn) {
    const c = this.k._canvas;
    if (this.cancelL) { this.cancelL.abort(); this.cancelL = null; }
    if (this.pinch) this.pinch.end(true);
    if (!turnedOn) { this.el.hidden = true; return; }
    this.cancelL = new AbortController(); this.afterGa = false;
    const o = { capture: true, signal: this.cancelL.signal };
    c.addEventListener("pointerdown", (e) => {
      if (this.doneFly()) { e.stopImmediatePropagation(); return; }
      if (this.drag || this.pinch) { e.stopImmediatePropagation(); this.twoFingers(e); return; }
      if (!this.free(e) || !this.hits(e)) return;
      this.beginPull(e, c, 0, 0);
    }, o);
    c.addEventListener("pointermove", (e) => {
      if (this.drag || e.pointerType !== "mouse" || e.buttons || !this.active()) return;
      if (this.hits(e)) { e.stopImmediatePropagation(); c.style.cursor = "move"; this.over = true; }
      else if (this.over) { c.style.cursor = ""; this.over = false; }
    }, o);
    c.addEventListener("wheel", () => { this.doneFly(); }, Object.assign({ passive: true }, o));
    c.addEventListener("keydown", (e) => {
      const m = this.m; if (e.ctrlKey || e.metaKey || e.altKey || this.k._gaOn || this.k._pressHook !== m.hook) return;
      this.doneFly();
      if (e.key === "Escape") { e.stopImmediatePropagation(); e.preventDefault(); return m.esc(); }
      const r = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      if (r && m.cornerEd) { e.stopImmediatePropagation(); e.preventDefault(); return m.cornerEd._slingStep(r[0] ? (r[0] > 0 ? "forward" : "rear") : r[1] > 0 ? "right" : "left"); }
      if (!r || !this.active()) return;
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.shiftKey && r[1]) m.turn(r[1] < 0 ? 15 : -15); else m.relocate(...r);
    }, o);
  }
  get snap() { return !this.k._snapOf; }
  active() { const m = this.m; return !!(m.turnedOn && m.draft && m.draft.type && !m.last() && !m.saving && !m.cornerEd && !this.k._gaOn && this.k._pressHook === m.hook); }
  free(e) { return !this.drag && this.active() && (e.pointerType !== "mouse" || e.button === 0) && e.isPrimary !== false && !this.k._cctv; }


  measure() {
    const u = this.m.draft, H = u.corner && cornerMeasure(u.corner), [b, d, h] = H ? [H[0] + u.m[1] / 100, H[2] + u.m[1] / 100, H[1] + u.m[2] / 100] : u.m.map((v) => v / 100), roof = ceilingOver(this.k._data, u), t = TYPES[u.type], hingeSide = fromCeiling(t);
    const y1 = hingeSide ? u.y + roof - h : u.y + ((t && t.upDrawn) || 0) / 100;
    return { x: u.x, z: u.z, aimDir: u.aimDir, b, d, h, y1, y2: y1 + h, circular: !!t && (CIRCULAR.has(t.template) || !!t.circular), modelRef: !t || (!!t.lm && (!!H || !this.m.lampLong(u))), lang: !H && this.m.lampLong(u), small: onWalls(t) && !!u.ent && Math.max(b, d, h) < SMALL };
  }
  height(q) { return this.k._fmUp ? q.y2 : q.y1; }
  theTile() { const r = this.k._canvas.getBoundingClientRect(); return r; }
  theRay(e) {
    const k = this.k, r = this.theTile(); k._ray = k._ray || new THREE.Raycaster();
    k._ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), k._cam);
    return k._ray;
  }
  point(e, y) { return this.theRay(e).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3()); }
  display(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.k._cam), w = this.rw, h = this.rh;
    return v.z > 1 || v.z < -1 ? null : [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
  }
  hits(e, last) {
    if (last && this.m.last() && this.m.ratio) { const t = this.theRay(e).intersectObject(this.m.ratio, true)[0]; return t ? t.point : null; }
    return this.hits0(e);
  }
  hits0(e) {
    const m = this.m; if (!this.active() || !m.ratio) return null;
    const t = this.theRay(e).intersectObject(m.ratio, true)[0];
    if (t) return t.point;
    const r = this.theTile(), q = this.measure(); this.rw = r.width; this.rh = r.height;
    if (m.draft.corner) { const n = cornerNear(cornerWorld(m.draft), (...p) => this.display(...p), e.clientX - r.left, e.clientY - r.top); return n.a < 22 ? new THREE.Vector3(...n.v) : null; }
    const c = this.display(q.x, this.height(q), q.z);
    return c && Math.hypot(c[0] - (e.clientX - r.left), c[1] - (e.clientY - r.top)) < 22 ? new THREE.Vector3(q.x, this.height(q), q.z) : null;
  }

  doneFly() {
    const k = this.k; if (!k._cctv || k._cctv !== this.cctv) return false;
    k._cctv.step(1); k._cctv = null; k._controls.update(); k._cam.updateMatrixWorld(); k._drawNow(); return true;
  }


  twoFingers(e) {
    const d = this.drag, k = this.k; if (!d || e.pointerType !== "touch" || e.pointerId === d.id) return;
    const a = { id: d.id, x: d.nowX, y: d.nowY }; this.end(null, true);
    this.pinch = k._pointAtTwo(a, { id: e.pointerId, x: e.clientX, y: e.clientY }, this.m.draft.y || 0, () => { this.pinch = null; });
  }


  /** A thing that comes from the catalogue: it stands under the pointer from the start, and the drag goes on from there. */
  takeIn(e) { this.doneFly(); this.beginPull(e, this.k._canvas, 0, 0, true); const d = this.drag; if (!d) return; d.running = true; d.e = { clientX: e.clientX, clientY: e.clientY }; this.k._canvas.style.cursor = "grabbing"; this.perform(); }
  /** Where the pointer is on a wall that is in the picture. */
  onWall(e) {
    const k = this.k, d = k._data; return wallRay(wallSurfaces(d), this.theRay(e).ray, (x, y, z, n) => {
      if (k._displayMode !== 1) return true;   // the back of the outer boards faces the room too, and is higher than the wall inside: it is outside the room, so it is no wall of it
      const r = k._roomAt(x + n[0] * 0.02, z + n[1] * 0.02, y); return !!r && y <= ceilingY(d, r) + 0.05 && (k._storey == null || (r.storey || 0) === k._storey);
    });
  }
  /** What hangs on a wall follows the wall under the pointer, with its front into the room and its height. False when no wall is there: then it is moved over the floor. */
  alongWall(d) {
    const m = this.m, u = m.draft, t = TYPES[u.type]; if (t?.edge === "deck" || !onWalls(t) || u.corner || d.hx || d.hz || d.freely || !this.snap) return false;
    if (OPENING.test(this.k._pickUp(d.e)?.object.name || "")) return (this.onAWall = true);   // over a window it waits at the wall it came from, and does not go to a wall seen through the glass
    const w = this.onWall(d.e); if (!w) { if (u.height !== d.before.height) { u.height = d.before.height; this.heightField(); } return false; }   // off the wall it has the height it had
    const r = [w.n[1], -w.n[0]], g = d.grip && d.grip.n[0] * w.n[0] + d.grip.n[1] * w.n[1] > 0.99 ? d.grip : { s: 0, up: u.m[2] / 2 }, out = u.m[1] / 200 + 0.002;
    u.x = w.x + w.n[0] * out - r[0] * g.s; u.z = w.z + w.n[1] * out - r[1] * g.s; u.aimDir = d.q.aimDir = ((Math.round((Math.atan2(w.n[0], w.n[1]) * 180) / Math.PI) % 360) + 360) % 360;
    const want = (w.y - m.hangBase(u)) * 100 - g.up;   // from the floor in its new place
    m.hangTo(u, Math.abs(want - d.before.height) < HEIGHT_KEEPS ? d.before.height : Math.round(want), u.m[2] / 100, 0);
    m.land(true); this.k._finLin = []; return (this.onAWall = true);
  }
  /** Where on the thing it is held, counted along its wall and up from its lowest point: it does not jump when the drag begins. */
  grip(e) {
    const u = this.m.draft, w = this.onWall(e); if (!w) return null; const a = ((u.aimDir || 0) * Math.PI) / 180; if (w.n[0] * Math.sin(a) + w.n[1] * Math.cos(a) < 0.99) return null;
    const s = (w.x - u.x) * w.n[1] - (w.z - u.z) * w.n[0], up = (w.y - this.m.hangBase(u)) * 100 - u.height; return Math.abs(s) > u.m[0] / 200 + 0.3 || up < -30 || up > u.m[2] + 30 ? null : { n: w.n, s, up };
  }

  beginPull(e, el, hx, hz, fresh) {
    const u = this.m.draft, q = this.measure(), y = fresh ? this.m.hangBase(u) : hx || hz ? this.height(q) : this.hits(e).y, p = this.point(e, y) || (fresh && new THREE.Vector3(u.x, y, u.z)); if (!p) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const { ax, az } = axes(q.aimDir), gx = fresh ? 0 : q.x + (hx * ax[0] * q.b + hz * az[0] * q.d) / 2 - p.x, gz = fresh ? 0 : q.z + (hx * ax[1] * q.b + hz * az[1] * q.d) / 2 - p.z;
    const onRoof = !!this.m.roofType?.(TYPES[u.type]), at = onRoof && !fresh && !hx && !hz && this.m.roofRay(this.theRay(e).ray), rx = at ? q.x - at.x : gx, rz = at ? q.z - at.z : gz;   // over a roof the thing follows the point of the roof under the pointer
    const ac = new AbortController(), o = { signal: ac.signal, capture: true };
    this.drag = { fresh, onRoof, was: !!u.roof, rx, rz, id: e.pointerId, el, hx, hz, y, gx, gz, q, sx: e.clientX, sy: e.clientY, nowX: e.clientX, nowY: e.clientY, running: false, e: null, raf: 0, ac, before: { x: u.x, z: u.z, y: u.y, turnedOn: u.turnedOn, m: u.m.slice(), ...(TYPES[u.type]?.edge || onWalls(TYPES[u.type]) ? { aimDir: u.aimDir, height: u.height } : {}), ...(onRoof ? { aimDir: u.aimDir, roof: u.roof, lean: u.lean, stays: u.stays, lost: u.lost } : {}) } };
    if (!hx && !hz && !fresh && onWalls(TYPES[u.type]) && !u.corner) this.drag.grip = this.grip(e);
    if (fresh && TYPES[u.type]?.modeKey === "surface") this.drag.onTop = true;
    const on = fresh ? document : el;   // a finger belongs to the button in the list where it was put down, and says there what it does
    if (!fresh || e.pointerType === "mouse") try { el.setPointerCapture(e.pointerId); } catch (x) {}
    if (el !== this.k._canvas) el.classList.add("tar");
    if (el === this.k._canvas && !fresh) { const d = this.drag; this.k._pointAtHold(e, () => this.drag === d && !d.running, () => this.end(null, true)); }
    on.addEventListener("pointermove", (ev) => {
      const d = this.drag; if (!d) return; ev.stopImmediatePropagation(); if (ev.pointerId !== d.id) return;
      d.nowX = ev.clientX; d.nowY = ev.clientY;
      if (!d.running && Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < (PULL_PX[ev.pointerType] || 4)) return;
      d.running = true; d.e = { clientX: ev.clientX, clientY: ev.clientY }; d.freely = ev.altKey;
      if (el === this.k._canvas) el.style.cursor = "grabbing";
      if (!d.raf) d.raf = requestAnimationFrame(() => { d.raf = 0; if (this.drag === d) this.perform(); });
    }, o);
    on.addEventListener("pointerup", (ev) => { if (this.drag && ev.pointerId === this.drag.id) { ev.stopImmediatePropagation(); this.end(ev); } }, o);
    on.addEventListener("pointercancel", (ev) => { if (this.drag && ev.pointerId === this.drag.id) { ev.stopImmediatePropagation(); this.end(null, true); } }, o);
    el.addEventListener("lostpointercapture", (ev) => { if (this.drag && ev.pointerId === this.drag.id) this.end(null, true); }, o);
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.stopImmediatePropagation(); ev.preventDefault(); const { fresh } = this.drag || {}; this.end(null, true); if (fresh) this.m.cancel(); this.m.notify(say("The move was cancelled.")); } }, o);
  }
  heightField() { const f = this.m.panel.querySelector("[data-f=height]"); if (f) f.value = this.m.draft.height; }
  threshold(q) {
    const a = this.k._cam.position.distanceTo(new THREE.Vector3(q.x, q.y1, q.z)), perPx = (2 * a * Math.tan((this.k._cam.fov * Math.PI) / 360)) / Math.max(1, this.theTile().height);
    return clamp(SNAP_PX * perPx, SNAP_MIN, SNAP_MAX);
  }
  perform() {
    const d = this.drag, u = this.m.draft; if (!d || !d.e || !u) return; if (u.wound) u.wound = null;
    this.onAWall = false; if (this.alongWall(d)) { this.snapped = null; this.inEdge = false; d.e = null; this.heightField(); this.m.showRatio(); this.k._finShow("fm", u.id); return; }
    const top = d.onTop && this.k._pickUp(d.e)?.point;   // a lamp or a vase goes to the table that is pointed at, not to the floor behind it
    const roof = d.onRoof && !d.hx && !d.hz && this.m.roofRay(this.theRay(d.e).ray), p = roof || top || this.point(d.e, d.was && !d.hx && !d.hz ? this.m.hangBase(u) : d.y); d.e = null;
    if (p && !roof && !top && !d.hx && !d.hz) within(p, d.q, reach(this.k._data));
    if (!p || Math.hypot(p.x - d.q.x, p.z - d.q.z) > 60) return;
    const px = p.x + (roof ? d.rx : d.gx), pz = p.z + (roof ? d.rz : d.gz), surfaces = this.snap && !d.freely && !roof ? wallSurfaces(this.k._data) : [], { ax, az } = axes(d.q.aimDir);
    this.snapped = null; this.inEdge = false;
    if (!d.hx && !d.hz && this.snap && !d.freely && this.toEdge(px, pz, EDGE_NEAR)) { this.k._finLin = []; d.q.aimDir = u.aimDir; }
    else if (!d.hx && !d.hz) {
      const q = Object.assign({}, d.q, { x: px, z: pz }), s = wallSnap(surfaces, q, [["b", 1], ["b", -1], ["d", 1], ["d", -1]], this.threshold(q));
      const gb = s.b ? s.b.s * s.b.g : 0, gd = s.d ? s.d.s * s.d.g : 0;
      u.x = px + ax[0] * gb + az[0] * gd; u.z = pz + ax[1] * gb + az[1] * gd;
      if (s.b || s.d) this.snapped = s;
      const vx = (s.b && Math.abs(ax[0]) > 0.5) || (s.d && Math.abs(az[0]) > 0.5), vz = (s.b && Math.abs(ax[1]) > 0.5) || (s.d && Math.abs(az[1]) > 0.5);
      if (roof) { this.k._finLin = []; if (!d.freely) toGrid(u); }
      else if (this.snap && !d.freely) { const ox = u.x, oz = u.z; this.k._handAlign(u, q, this.threshold(q) * 0.6, vx, vz); toGrid(u, vx || u.x !== ox, vz || u.z !== oz); }
      else this.k._finLin = [];
      this.m.land(true);
    } else {
      let n = newSize(d.q, d.hx, d.hz, px, pz, d.q.circular, d.q.lang ? 50 : 20);
      const s = d.q.circular ? {} : wallSnap(surfaces, Object.assign({}, d.q, n), [...(d.hx ? [["b", d.hx]] : []), ...(d.hz ? [["d", d.hz]] : [])], this.threshold(d.q));
      if (s.b || s.d) {
        const b = s.b ? Math.round((n.b + s.b.g) * 100) / 100 : n.b, dj = s.d ? Math.round((n.d + s.d.g) * 100) / 100 : n.d;
        if (b >= 0.05 && (dj >= 0.05 || d.q.lang)) {
          const ox = n.x - (d.hx * ax[0] * n.b + d.hz * az[0] * n.d) / 2, oz = n.z - (d.hx * ax[1] * n.b + d.hz * az[1] * n.d) / 2;
          n = { b, d: dj, x: ox + (d.hx * ax[0] * b + d.hz * az[0] * dj) / 2, z: oz + (d.hx * ax[1] * b + d.hz * az[1] * dj) / 2 };
          this.snapped = s;
        }
      }
      u.x = n.x; u.z = n.z; if (d.hx || d.q.circular) u.m[0] = Math.round(n.b * 100); if (d.hz || d.q.circular) u.m[1] = Math.round(n.d * 100); if (u.roof) this.m.land(true);
      for (const i of [0, 1]) { const f = this.m.panel.querySelector(`[data-f=m${i}]`); if (f) f.value = u.m[i]; }
      if (d.q.lang) { const f = this.m.panel.querySelector("[data-f=len]"); if (f) f.value = Math.round(u.m[0]) / 100; }
    }
    this.m.showRatio(); this.k._finShow("fm", u.id);
  }
  /** cancel: a second finger, Escape, or the system took the pointer. Then a thing goes back to where it was; one that comes from the catalogue has been nowhere else, and stays where it is. */
  end(ev, cancel) {
    const d = this.drag; if (!d) return;
    if (ev && d.running) { d.e = { clientX: ev.clientX, clientY: ev.clientY }; this.perform(); }
    this.drag = null; this.k._finLin = []; d.ac.abort(); cancelAnimationFrame(d.raf);
    try { d.el.releasePointerCapture(d.id); } catch (x) {}
    d.el.classList.remove("tar"); if (d.el === this.k._canvas) d.el.style.cursor = "";
    const u = this.m.draft, against = this.inEdge ? " " + say("In the edge of the deck.") : this.snapped || this.onAWall ? " " + say("Against the wall.") : ""; this.snapped = null; this.inEdge = this.onAWall = false;
    if (!u || !d.running) return;
    if (cancel && !d.fresh) { if (this.k._finEl) this.k._finEl.hidden = true; Object.assign(u, d.before); if (this.k._scen) this.m.showRatio(); this.m.draw(d.fresh); return; }
    this.m.showRatio(); this.m.draw(d.fresh);
    this.m.notify((d.hx && d.q.lang ? `${this.m.lampText(u)}.` : d.hx || d.hz ? say("Width {a} cm, depth {b} cm.", { a: u.m[0], b: u.m[1] }) : this.m.placeText()) + (d.hx || d.hz ? this.k._collisionText() : "") + against);
    if (!d.hx && !d.hz && !d.freely && this.snap) this.m.plantDrop?.({ clientX: d.nowX, clientY: d.nowY });
  }
  /** A lamp made for the edge of a deck goes into the nearest edge, with its glass outwards and in the middle of the boards. False when it is another thing or no edge is that near. */
  toEdge(x, z, near) {
    const u = this.m.draft, t = TYPES[u.type]; if (!t || t.edge !== "deck") return false;
    const s = deckFascia(this.k, x, z, near, u.m[0] / 200 + 0.02); if (!s) return false;
    const gap = Math.max(u.m[1] / 200, 0.01) + 0.002; u.x = s.x + s.out[0] * gap; u.z = s.z + s.out[1] * gap; u.aimDir = ((Math.round((Math.atan2(s.out[0], s.out[1]) * 180) / Math.PI) % 360) + 360) % 360;
    u.height = Math.max(0, Math.round((s.top - s.thick / 2 - u.m[2] / 200 - this.m.hangBase(u)) * 1000) / 10); this.m.land(true); return (this.inEdge = true);
  }
  againstWall() {
    const u = this.m.draft; if (!this.active()) return;
    if (this.toEdge(u.x, u.z, 5)) { this.inEdge = false; this.m.showRatio(); this.m.draw(); this.iImage(); return this.m.notify(this.m.placeText() + " " + say("In the edge of the deck.")); }
    const q = this.measure(), s = wallSnap(wallSurfaces(this.k._data), q, [["b", 1], ["b", -1], ["d", 1], ["d", -1]], 5), { ax, az } = axes(q.aimDir);
    const choice = Object.entries(s).filter(([, v]) => Math.abs(v.g) > 0.006).sort((a, b) => Math.abs(a[1].g) - Math.abs(b[1].g))[0];
    if (!choice) return this.m.notify(Object.keys(s).length ? "Already against the wall." : "No wall nearby is parallel to the object. Rotate it first.");
    const [axisLine, v] = choice, r = axisLine === "b" ? ax : az;
    u.x += r[0] * v.s * v.g; u.z += r[1] * v.s * v.g;
    this.m.land(true); this.m.showRatio(); this.m.draw(); this.iImage();
    this.m.notify(say("Moved {a} to the wall.", { a: cm(Math.abs(v.g)) }) + " " + this.m.placeText());
  }


  sync() {
    const k = this.k, m = this.m; if (!k._cam || !k._controls) return;
    if (this.afterGa) { if (k._gaOn) return; this.afterGa = false; if (!m.turnedOn) return this.leave(); }
    if (k._pressHook !== m.hook && !k._gaOn && !m.saving && !k._fmBuilding) {
      if (!k._pressHook) k._pressHook = m.hook;
      else if (!m.draft && !m.base) { k._fmView = null; m.assign(false, true); return; }
    }
    this.viewCheck();
    if (this.bars.hidden !== !!k._gaOn) this.drawBars();
    if (m.cornerEd) m.cornerEd._slingSync();
    const show = this.active() && !!this.m.ratio && !this.m.draft.wound; if (this.el.hidden === show) this.el.hidden = !show;
    if (!show) return;
    const w = this.rw = k._frame_el.clientWidth, h = this.rh = k._frame_el.clientHeight, q = this.measure(), y = this.height(q), { ax, az } = axes(q.aimDir);
    const P = (sx, sz) => this.display(q.x + (sx * ax[0] * q.b + sz * az[0] * q.d) / 2, y, q.z + (sx * ax[1] * q.b + sz * az[1] * q.d) / 2);
    const c = P(0, 0), corner = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], eb = P(1, 0), ed = P(0, 1);
    if (!c || !eb || !ed || corner.some((x) => !x)) { this.el.hidden = true; return; }
    const pts = corner.map((x) => x.map((v) => v.toFixed(1)).join(",")).join(" "); for (const x of this.poly) x.setAttribute("points", pts);
    let track = "";
    if (this.snapped) for (const [axisLine, v] of Object.entries(this.snapped)) {
      const [i, j] = axisLine === "b" ? (v.s > 0 ? [1, 2] : [0, 3]) : (v.s > 0 ? [2, 3] : [0, 1]);
      track += `M${corner[i].join(" ")}L${corner[j].join(" ")}`;
    }
    for (const x of this.line) x.setAttribute("d", track);

    const vb = [eb[0] - c[0], eb[1] - c[1]], vd = [ed[0] - c[0], ed[1] - c[1]], lb = Math.hypot(...vb), ld = Math.hypot(...vd);
    const eB = lb > 0.5 ? [vb[0] / lb, vb[1] / lb] : [1, 0], eD = ld > 0.5 ? [vd[0] / ld, vd[1] / ld] : [0, 1];
    DOOR_HANDLE.forEach(([hx, hz], i) => {
      const el = this.h[i], edge = !hx || !hz, isDragged = this.drag && this.drag.el === el;
      const hide = !isDragged && (q.modelRef || q.small || (q.lang ? !hx || !!hz : edge && (q.circular || (hx ? ld : lb) * 2 < EDGE_MIN)));
      if (el.hidden !== hide) el.hidden = hide; if (hide) return;
      const base = edge ? P(hx, hz) : corner[i], mb = Math.max(0, HALF - lb) * hx, md = Math.max(0, HALF - ld) * hz;
      const x = base[0] + eB[0] * mb + eD[0] * md, yy = base[1] + eB[1] * mb + eD[1] * md;
      el.style.transform = `translate(${x.toFixed(1)}px,${yy.toFixed(1)}px)`;
      const r = edge ? (hx ? eB : eD) : [x - c[0], yy - c[1]], g = ((Math.atan2(r[1], r[0]) * 180) / Math.PI + 360) % 180;
      el.style.cursor = g < 22.5 || g >= 157.5 ? "ew-resize" : g < 67.5 ? "nwse-resize" : g < 112.5 ? "ns-resize" : "nesw-resize";
      if (edge) { const t = hx ? eD : eB; el.style.setProperty("--v", `${((Math.atan2(t[1], t[0]) * 180) / Math.PI).toFixed(1)}deg`); }
    });

    const label = (el, txt, e, l, s) => {
      assign(el, txt);
      const bw = el.offsetWidth, bh = el.offsetHeight, a = Math.max(l, HALF) + 28 + (Math.abs(e[0]) * bw + Math.abs(e[1]) * bh) / 2;
      el.style.transform = `translate(${clamp(c[0] + e[0] * s * a - bw / 2, 4, Math.max(4, w - bw - 4)).toFixed(1)}px,${clamp(c[1] + e[1] * s * a - bh / 2, 4, Math.max(4, h - bh - 4)).toFixed(1)}px)`;
    };
    const bare = q.modelRef || q.small; this.lb.hidden = !!bare; this.ld.hidden = !!q.lang || !!bare;
    if (!bare) label(this.lb, cm(q.b), eD, ld, Math.abs(eD[1]) > 0.3 ? (eD[1] < 0 ? 1 : -1) : (eD[0] > 0 ? 1 : -1));
    if (!q.lang && !bare) label(this.ld, cm(q.d), eB, lb, Math.abs(eB[0]) > 0.3 ? (eB[0] > 0 ? 1 : -1) : (eB[1] < 0 ? 1 : -1));
  }


  /** On a phone the sheet covers half the house. While a thing is moved it is only its top row, with the arrows and measures a pull away; after that it is as before. */
  giveRoom(moving) {
    const k = this.k, S = k._sheet; if (!S || !S.height || !k._canvas) return;
    if (moving === !!this.roomGiven) return;
    if (moving) { if (S.placed !== "ark" || k._canvas.clientWidth >= 560) return; this.roomGiven = S.h || "half"; if (S.h !== "card") S.height("card", true); }
    else { const was = this.roomGiven; this.roomGiven = null; if (S.h === "card" && was !== "card") S.height(was, true); }
  }
  drawBars() {
    const m = this.m, u = m.draft, k = this.k, bars = this.bars; bars.hidden = !m.turnedOn || !!k._gaOn;
    k._card.classList.toggle("inred", !bars.hidden && !!(u && u.type)); this.giveRoom(!bars.hidden && !!(u && u.type));
    if (bars.hidden) return;
    const fok = k.shadowRoot.activeElement, f = fok && bars.contains(fok) ? fok.dataset.fm : null, haze = m.saving ? " disabled" : "";
    const up = `<button type="button" data-fm="up" aria-pressed="${!!k._fmUp}">From above</button>`;
    let h;
    const paste = m.clipboard ? `<button type="button" data-fm="paste"${haze}>Paste</button>` : "";
    if (m.last()) h = `${up}<button type="button" data-las="fm" data-id="${u.id}" data-fm="read">Unlock</button><button type="button" data-fm="copy"${haze}>Copy</button><button type="button" data-fm="cancel"${haze}>Close</button>`;
    else if (m.cornerEd) h = `${up}<button type="button" data-fm="horndela">New corner</button><button type="button" class="hu" data-fm="hornklar">Done</button>`;
    else if (u && u.type) h = `${up}<button type="button" data-fm="vr" data-v="90"${haze}>Rotate 90°</button>${paste && m.clipboard.id === u.id && !m.modified() ? paste : `<button type="button" data-fm="copy"${haze}>Copy</button>`}${!u.fresh && !m.withIds().length && (u.type !== "modelRef" || u.copyOf || m.canBeHidden(u.modelRef)) ? `<button type="button" data-fm="bortval"${haze}>${u.type === "modelRef" && !u.copyOf ? "Hide" : "Remove"}</button>` : ""}<button type="button" data-fm="cancel"${haze}>Cancel</button><button type="button" class="hu" data-fm="save"${haze}>${u.fresh && !u.moves ? (u.replaces ? "Replace" : "Add") : "Save"}</button>`;
    else if (u || m.base) h = `${up}<button type="button" data-fm="cancel"${haze}>Cancel</button>${m.base ? `<button type="button" data-fm="hide"${haze}>Hide</button><button type="button" class="hu" data-fm="bytut"${haze}>Replace</button>` : ""}`;
    else h = `${up}<button type="button" data-fm="fresh"${haze}>Add</button>${paste}<button type="button" class="hu" data-fm="done"${haze}>Done</button>`;
    bars.lastElementChild.innerHTML = h;
    if (f) { const b = bars.querySelector(`[data-fm="${f}"]:not(:disabled)`) || bars.querySelector("button:not(:disabled)"); if (b) b.focus({ preventScroll: true }); }
  }
  said(t) { this.bars.firstElementChild.textContent = t || ""; }
  iBarsFocus() { const a = this.k.shadowRoot.activeElement; return !!(a && this.bars.contains(a)); }
  scrollToTo(el) {
    const r = el.getBoundingClientRect(), isVisible = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
    if (isVisible < Math.min(r.height, innerHeight) * 0.75) el.scrollIntoView({ block: "start", behavior: this.k._withoutMotion() ? "auto" : "smooth" });
  }


  read(turnedOn) {
    const c = this.k._controls; if (!c) return;
    c.enableRotate = !turnedOn;
    if (!this.k._gaOn) c.minPolarAngle = turnedOn ? 0.001 : 0.08;
    c.mouseButtons.LEFT = THREE.MOUSE.PAN;
  }
  sphere() { const k = this.k, o = k._cam.position.clone().sub(k._controls.target), r = o.length(); return { t: k._controls.target.clone(), r, p: Math.acos(clamp(o.y / r, -1, 1)), a: Math.atan2(o.x, o.z) }; }
  fly(to) {
    const k = this.k, f = this.sphere(); let da = to.a - f.a; da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI;
    const step = (s) => {
      const r = f.r + (to.r - f.r) * s, p = f.p + (to.p - f.p) * s, a = f.a + da * s;
      k._controls.target.lerpVectors(f.t, to.t, s);
      k._cam.position.set(Math.sin(p) * Math.sin(a), Math.cos(p), Math.sin(p) * Math.cos(a)).multiplyScalar(r).add(k._controls.target);
    };
    if (k._withoutMotion()) { k._cctv = null; step(1); k._controls.update(); k._drawNow(); return; }
    this.cctv = k._cctv = { t0: performance.now(), dur: 650, step }; k._drawNow();
  }
  changes() {
    const u = this.m.draft; if (!u || !this.m.lampLong(u)) return null;
    const P = cornerWorld(u), X = P.map((p) => p[0]), Z = P.map((p) => p[2]);
    return [Math.min(...X) - 1, Math.min(...Z) - 1, Math.max(...X) + 1, Math.max(...Z) + 1];
  }
  goal(x, z, turnedOn) {
    const k = this.k, L = this.changes(), r = k._roomAt(x, z), b = L || (r && r.box), h = k._frame_el.clientHeight || 400, w = k._frame_el.clientWidth || 600, bh = this.bars.offsetHeight || 60;
    const peak = k.shadowRoot.querySelector(".topp"), th = Math.max(60, peak && peak.offsetHeight ? peak.offsetTop + peak.offsetHeight : 0), free = Math.max(0.35, (h - th - bh - 20) / h);
    const a = Math.round(this.sphere().a / (Math.PI / 2)) * (Math.PI / 2), across = Math.abs(Math.sin(a)) > 0.5;
    let bx = b ? b[2] - b[0] : 8, bz = b ? b[3] - b[1] : 8; if (across) [bx, bz] = [bz, bx];
    const lengthM = clamp(Math.max((bz + 0.6) / free, ((bx + 0.6) * h) / (w * 0.94)), 4, L ? 40 : 26), y = this.m.draft ? this.m.draft.y : 0;
    const t = b ? new THREE.Vector3((b[0] + b[2]) / 2, Math.max(0, y), (b[1] + b[3]) / 2) : new THREE.Vector3(x, Math.max(0, y), z), downward = (((bh + 20 - th) / 2 / h) * lengthM) / (L && !turnedOn ? Math.cos(POLE_SLANTED) : 1);
    t.x += Math.sin(a) * downward; t.z += Math.cos(a) * downward;
    return { a, r: lengthM / (2 * Math.tan((k._cam.fov * Math.PI) / 360)), t };
  }
  /* The room is shown from inside, but for a thing on the roof the house is shown with its roof. */
  indoors() { const k = this.k, to = this.m.onRoof?.() ? 0 : 1; if (k._displayMode !== to) { if (!to) this.outside = true; k._displayModeNr = (k._displayModeNr || 0) + 1; k._assignDisplayMode(to, !k._withoutMotion()); } }
  fromAbove(turnedOn, keepRoof) {
    const k = this.k, u = this.m.draft; if (k._gaOn || !k._controls) return;
    this.drawBars();
    const f2 = k._view2d && k._view2dOf(1);
    k._fmView ||= f2 || { p: k._cam.position.clone(), t: k._controls.target.clone(), shown: k._displayMode };
    const x = u && u.type ? u.x : k._controls.target.x, z = u && u.type ? u.z : k._controls.target.z, m = this.goal(x, z, turnedOn);
    k._fmUp = !!turnedOn; if (!keepRoof || this.m.onRoof?.()) this.indoors(); this.read(turnedOn);
    this.fly(Object.assign(m, { p: turnedOn ? POLE_UP : POLE_SLANTED }, turnedOn ? {} : { r: m.r * 1.1 }));
    this.drawBars();
  }
  toggleView() { const k = this.k; k._fmUpChoice = !k._fmUp; this.fromAbove(k._fmUpChoice); this.m.notify(k._fmUp ? "The view is straight from above. Drag beside the object to move the view." : "The view is at an angle from above. Drag beside the object to rotate the view."); }
  iImage() {
    const k = this.k, u = this.m.draft; if (!u || !u.type || k._gaOn) return;
    const r = this.theTile(); this.rw = r.width; this.rh = r.height;
    const down = this.m.lampLong(u) ? Math.min(r.height * 0.85, r.height - this.bars.offsetHeight - 20) : r.height * 0.85;
    const isVisible = (x, z) => { const c = this.display(x, u.y, z); return c && c[0] > r.width * 0.08 && c[0] < r.width * 0.92 && c[1] > r.height * 0.1 && c[1] < down; };
    const indoor = this.m.lampLong(u) ? cornerWorld(u).every((p) => isVisible(p[0], p[2])) : isVisible(u.x, u.z);
    const roof = !!this.m.onRoof?.(), iRoom = !roof && !!k._roomAt(u.x, u.z);
    if (!indoor || (iRoom && k._displayMode !== 1) || (roof && k._displayMode === 1)) this.fromAbove(!!k._fmUp, !iRoom);
  }
  begin() {
    const k = this.k; if (!k._fmUp && k._fmUpChoice === true) this.fromAbove(true); else this.iImage();
  }
  viewCheck() {
    const k = this.k; if (!k._fmUp || k._fmBuilding || k._gaOn || (k._cctv && k._cctv === this.cctv)) return;
    if (this.sphere().p > POLE_RELEASE) { k._fmUp = false; k._fmView = null; this.read(false); this.drawBars(); }
  }
  leave(direct) {
    const k = this.k; if (k._gaOn && !direct) { this.afterGa = true; return; }
    const v = k._fmView; k._fmView = null;
    if (k._fmUp) { k._fmUp = false; this.read(false); }
    if (!v || !k._controls || k._gaOn) return;
    const back = this.outside && v.shown === 1 && k._displayMode !== 1; this.outside = false;
    if (back || (v.shown !== 1 && k._displayMode === 1)) k._assignDisplayMode(v.shown, !direct && !k._withoutMotion());
    if (direct) { k._cctv = null; k._cam.position.copy(v.p); k._controls.target.copy(v.t); k._controls.update(); k._drawNow(); return; }
    const o = v.p.clone().sub(v.t), r = o.length(); this.fly({ t: v.t, r, p: Math.acos(clamp(o.y / r, -1, 1)), a: Math.atan2(o.x, o.z) });
  }
}
