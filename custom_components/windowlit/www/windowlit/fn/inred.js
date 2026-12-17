// #29a Inred (GENOMGANG #29): dra föremålet direkt i 3D, dra i hörn/kanter för storlek med måtten synliga, snäpp mot vägg och en
// vy rakt uppifrån. Används av fn/foremal.js (this.m = modulen med utkastet); inget sparas här – allt ändrar bara utkastet.
// - Handtagen är vanliga element ovanpå bilden (44 px tryckyta, samma storlek oavsett avstånd). De är dolda för skärmläsare:
//   samma sak görs med siffrorna, pilarna, vridningen och "Mot närmaste vägg" i panelen.
// - Väggarna läses ur modellens trianglar, så snedställda väggar, ritade hus och importerade hus fungerar också (ett vägg-
//   nät per vägg; är alla ytterväggar ett enda nät kan insidan sakna snäpp – då gäller siffror och pilar).
// - Vyn uppifrån: kameran låses rakt ned (dra = flytta vyn). k._fmVy = vyn före, k._fmUpp = låst nu, k._fmUppVal = användarens val;
//   de ligger på kortet eftersom modulen startas om när huset byggs om efter Spara.
import { THREE } from "../oversikt.js";
import { assign } from "./sprak.js";   // HX-3d3
import { TYPES } from "./byggsats.js";
import { cornerMeasure, cornerNear, cornerWorld } from "./lampbojd.js";   // LM-12

// R-3: utan vägg eller granne att fästa mot hamnar möbeln på ett rutnät om 5 cm
export const toGrid = (u, keepX, keepZ) => { if (!keepX) u.x = Math.round(u.x * 20) / 20; if (!keepZ) u.z = Math.round(u.z * 20) / 20; return u; };
const HALF = 44;            // px: minsta avstånd från mitten till ett handtag (handtagen överlappar aldrig varandra eller mitten)
const EDGE_MIN = 132;       // px: kanthandtag visas bara när kanten är så lång att tre handtag får plats
const PULL_PX = { mouse: 4, pen: 6, touch: 8 };   // som valj.js: ett finger som darrar räknas som håll
const SNAP_MIN = 0.1, SNAP_PX = 14, SNAP_MAX = 0.25;
const POLE_UP = 0.0012, POLE_RELEASE = 0.15, POLE_SLANTED = 0.75;
const CIRCULAR = new Set(["lampItem", "pendant", "ceilingLight", "plantItem"]);   // formerna är runda: bredd och djup följs åt
const NOT_WALL = /^(fonster|altandorr|dorr|ytterdorr|garageport|glas)/;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const FURNISH_CSS = `.inr{position:absolute;inset:0;overflow:hidden;pointer-events:none}
  .inr[hidden],.inrbar[hidden],.inrh[hidden],.inrm[hidden]{display:none}
  .inr svg{position:absolute;inset:0;width:100%;height:100%}
  .inrh{position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;pointer-events:auto;touch-action:none;display:grid;place-items:center}
  .inrh::before{content:"";box-sizing:border-box;width:20px;height:20px;border-radius:50%;background:var(--sg-aktiv);border:3px solid var(--sg-aktiv-text);box-shadow:0 0 0 1.5px #fff}
  .inrh.kant::before{width:26px;height:12px;border-radius:6px;transform:rotate(var(--v,0deg))}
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
  .angra:not([hidden])~.inrbar,.tidmarke:not([hidden])~.inrbar{bottom:68px}`;

// ---------- ren geometri (meter) ----------
export const axes = (aimDir) => { const v = ((aimDir || 0) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v); return { ax: [c, -s], az: [s, c] }; };   // bredd- och djupaxeln i planet (x, z), som byggObjekt

// väggytorna i planet: { a: [x, z], b: [x, z], n: utåt från väggen [x, z], y1, y2 }
export function wallSurfaces(d) {
  if (!d) return [];
  if (d._innerRWall) return d._innerRWall;
  const wall = new Set((d.groups && d.groups.wall) || []), out = [];
  for (const o of d.object || []) {
    if (!wall.has(o.n) || NOT_WALL.test(o.n)) continue;
    for (const part of o.d || []) {
      const p = part.p || [], ix = part.i || [], n = p.length / 3; if (!n) continue;
      let mx = 0, mz = 0; for (let i = 0; i < p.length; i += 3) { mx += p[i]; mz += p[i + 2]; } mx /= n; mz /= n;
      const lines = new Map();
      for (let i = 0; i + 2 < ix.length; i += 3) {
        const [A, B, C] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3];
        const ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], view = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2];
        let nx = uy * vz - uz * view, nz = ux * view - uy * vx; const fresh = uz * vx - ux * vz, l = Math.hypot(nx, nz);
        if (l < 1e-6 || Math.abs(fresh) > l * 0.2) continue;
        nx /= l; nz /= l;
        if ((p[A] - mx) * nx + (p[A + 2] - mz) * nz < 0) { nx = -nx; nz = -nz; }   // lindningen är inte alltid utåt: bort från väggens mitt
        const off = p[A] * nx + p[A + 2] * nz, keyName = `${Math.round(nx * 200)},${Math.round(nz * 200)},${Math.round(off * 2)}`;
        const L = lines.get(keyName) || { nx, nz, off, t1: Infinity, t2: -Infinity, y1: Infinity, y2: -Infinity };
        for (const q of [A, B, C]) { const t = -p[q] * nz + p[q + 2] * nx; L.t1 = Math.min(L.t1, t); L.t2 = Math.max(L.t2, t); L.y1 = Math.min(L.y1, p[q + 1]); L.y2 = Math.max(L.y2, p[q + 1]); }
        lines.set(keyName, L);
      }
      for (const L of lines.values()) {
        if (L.t2 - L.t1 < 20) continue;   // ändar, stolpar och foder
        const q = (t) => [(L.off * L.nx - t * L.nz) / 100, (L.off * L.nz + t * L.nx) / 100];
        out.push({ a: q(L.t1), b: q(L.t2), n: [L.nx, L.nz], y1: L.y1 / 100, y2: L.y2 / 100 });
      }
    }
  }
  Object.defineProperty(d, "_innerRWall", { value: out, enumerable: false });
  return out;
}

// närmaste vägg per axel för föremålets sidor. u: {x, z, rikt, b, d, y1} (m); sidor: [["b"|"d", ±1]]. -> { b?: {s, g}, d?: {s, g} }, g = meter till väggen (utåt +)
export function wallSnap(surfaces, u, sides, threshold) {
  const { ax, az } = axes(u.aimDir), out = {};
  for (const [axisLine, s] of sides) {
    const n = axisLine === "b" ? [ax[0] * s, ax[1] * s] : [az[0] * s, az[1] * s], t = axisLine === "b" ? az : ax, h = (axisLine === "b" ? u.b : u.d) / 2, ht = (axisLine === "b" ? u.d : u.b) / 2;
    for (const v of surfaces) {
      if (n[0] * v.n[0] + n[1] * v.n[1] > -0.9995) continue;   // sidan ska vara parallell med väggen (inom knappt 2°) och vänd mot den
      if (v.y1 > u.y1 + 0.3 || v.y2 < u.y1 + 0.02) continue;    // över dörrar, under föremålet
      const g = (v.a[0] - u.x) * n[0] + (v.a[1] - u.z) * n[1] - h;
      if (Math.abs(g) > threshold || (out[axisLine] && Math.abs(out[axisLine].g) <= Math.abs(g))) continue;
      const take = (v.a[0] - u.x) * t[0] + (v.a[1] - u.z) * t[1], tb = (v.b[0] - u.x) * t[0] + (v.b[1] - u.z) * t[1];
      if (Math.min(Math.max(take, tb), ht) - Math.max(Math.min(take, tb), -ht) < Math.min(0.05, ht)) continue;   // väggen ligger inte framför sidan
      out[axisLine] = { s, g };
    }
  }
  return out;
}

// ny storlek när handtaget (hx, hz) dras till (px, pz): motsatta sidan står stilla. fore: {x, z, rikt, b, d} (m) -> {x, z, b, d}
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

export class Furnish {
  constructor(m) {
    this.m = m; this.k = m.k; this.drag = null; this.snapped = null; this.text = "";
    const frame = this.k._frame_el, el = document.createElement("div"), bars = document.createElement("div");
    el.className = "inr"; el.hidden = true; el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<svg><polygon fill="none" stroke="#14171f" stroke-width="4" stroke-linejoin="round"/><polygon fill="none" stroke="#ffd27a" stroke-width="2" stroke-linejoin="round"/><path fill="none" stroke="#14171f" stroke-width="10" stroke-linecap="round"/><path fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>`
      + DOOR_HANDLE.map(([x, z], i) => `<div class="inrh${x && z ? "" : " kant"}" data-i="${i}"></div>`).join("") + `<div class="inrm" data-a="b"></div><div class="inrm" data-a="d"></div>`;
    bars.className = "inrbar"; bars.hidden = true; bars.setAttribute("role", "group"); bars.setAttribute("aria-label", "Inred");
    bars.innerHTML = `<p aria-hidden="true"></p><div></div>`;
    this.k._canvas.after(el); frame.append(bars);
    this.el = el; this.bars = bars; this.poly = [...el.querySelectorAll("polygon")]; this.line = [...el.querySelectorAll("path")];
    this.h = [...el.querySelectorAll(".inrh")]; this.lb = el.querySelector("[data-a=b]"); this.ld = el.querySelector("[data-a=d]");
    for (const h of this.h) {
      h.addEventListener("pointerdown", (e) => {
        if (this.doneFly() || this.drag || this.pinch) { e.preventDefault(); this.twoFingers(e); return; }
        if (!this.free(e)) return; const [x, z] = DOOR_HANDLE[+h.dataset.i]; this.beginPull(e, h, x, z);
      });
      h.addEventListener("wheel", (e) => { e.preventDefault(); this.k._canvas.dispatchEvent(new WheelEvent("wheel", e)); }, { passive: false });   // zooma även med musen över ett handtag
    }
    bars.addEventListener("click", (e) => m.click(e));
    bars.addEventListener("keydown", (e) => { if (e.key === "Escape" && m.turnedOn) { e.stopPropagation(); e.preventDefault(); m.esc(); } });
    this.cancelL = null;
  }
  teardown() { this.listen(false); this.end(null, true); this.k._card.classList.remove("inred"); this.el.remove(); this.bars.remove(); }

  // verktyget på/av: lyssna på bilden (före OrbitControls, som Placera-läget)
  listen(turnedOn) {
    const c = this.k._canvas;
    if (this.cancelL) { this.cancelL.abort(); this.cancelL = null; }
    if (this.pinch) this.pinch.end(true);
    if (!turnedOn) { this.el.hidden = true; return; }
    this.cancelL = new AbortController(); this.afterGa = false;
    const o = { capture: true, signal: this.cancelL.signal };
    c.addEventListener("pointerdown", (e) => {
      if (this.doneFly()) { e.stopImmediatePropagation(); return; }   // tryck mitt i inflygningen: hoppa till slutet i stället för att fastna halvvägs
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
      const m = this.m; if (e.ctrlKey || e.metaKey || e.altKey || this.k._gaOn || this.k._pressHook !== m.hook) return;   // ett annat verktyg (Egna ytor, Planera) äger trycken och Esc
      this.doneFly();
      if (e.key === "Escape") { e.stopImmediatePropagation(); e.preventDefault(); return m.esc(); }
      const r = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      if (r && m.cornerEd) { e.stopImmediatePropagation(); e.preventDefault(); return m.cornerEd._slingStep(r[0] ? (r[0] > 0 ? "forward" : "rear") : r[1] > 0 ? "right" : "left"); }
      if (!r || !this.active()) return;
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.shiftKey && r[1]) m.turn(r[1] < 0 ? 15 : -15); else m.relocate(...r);
    }, o);
  }
  get snap() { return !this.k._snapOf; }   // samma val som i Placera (fn/valj.js)
  active() { const m = this.m; return !!(m.turnedOn && m.draft && m.draft.type && !m.last() && !m.saving && !m.cornerEd && !this.k._gaOn && this.k._pressHook === m.hook); }
  free(e) { return !this.drag && this.active() && (e.pointerType !== "mouse" || e.button === 0) && e.isPrimary !== false && !this.k._cctv; }

  // ---------- mått och projektion ----------
  measure() {   // utkastets mått i meter och höjderna (taklampor hänger: botten = tak − nedhäng); modellens möbel (#29a2): lådan runt den
    const u = this.m.draft, H = u.corner && cornerMeasure(u.corner), [b, d, h] = H ? [H[0] + u.m[1] / 100, H[2] + u.m[1] / 100, H[1] + u.m[2] / 100] : u.m.map((v) => v / 100), roof = (this.k._data && this.k._data.ceilHeight) || 2.5, t = TYPES[u.type], hingeSide = !!t && t.modeKey === "roof";
    const y1 = hingeSide ? u.y + roof - h : u.y;
    return { x: u.x, z: u.z, aimDir: u.aimDir, b, d, h, y1, y2: y1 + h, circular: !!t && (CIRCULAR.has(t.template) || !!t.circular), modelRef: !t || (!!t.lm && (!!H || !this.m.lampLong(u))), lang: !H && this.m.lampLong(u) };   // lang: avlång lampa, bara längden dras
  }
  height(q) { return this.k._fmUp ? q.y2 : q.y1; }   // uppifrån syns överkanten, snett framifrån står ramen på golvet
  theTile() { const r = this.k._canvas.getBoundingClientRect(); return r; }
  theRay(e) {
    const k = this.k, r = this.theTile(); k._ray = k._ray || new THREE.Raycaster();
    k._ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), k._cam);
    return k._ray;
  }
  point(e, y) { return this.theRay(e).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3()); }
  display(x, y, z) {   // -> [px, py] i bilden eller null (bakom kameran)
    const v = new THREE.Vector3(x, y, z).project(this.k._cam), w = this.rw, h = this.rh;
    return v.z > 1 || v.z < -1 ? null : [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
  }
  hits(e, last) {   // last: även en låst möbel (menyn)
    if (last && this.m.last() && this.m.ratio) { const t = this.theRay(e).intersectObject(this.m.ratio, true)[0]; return t ? t.point : null; }
    return this.hits0(e);
  }
  hits0(e) {   // utkastet (även under ett bord), eller inom 22 px från mitten för små saker
    const m = this.m; if (!this.active() || !m.ratio) return null;
    const t = this.theRay(e).intersectObject(m.ratio, true)[0];
    if (t) return t.point;
    const r = this.theTile(), q = this.measure(); this.rw = r.width; this.rh = r.height;
    if (m.draft.corner) { const n = cornerNear(cornerWorld(m.draft), (...p) => this.display(...p), e.clientX - r.left, e.clientY - r.top); return n.a < 22 ? new THREE.Vector3(...n.v) : null; }
    const c = this.display(q.x, this.height(q), q.z);
    return c && Math.hypot(c[0] - (e.clientX - r.left), c[1] - (e.clientY - r.top)) < 22 ? new THREE.Vector3(q.x, this.height(q), q.z) : null;
  }

  doneFly() {   // egen inflygning pågår: ställ kameran i slutläget nu
    const k = this.k; if (!k._cctv || k._cctv !== this.cctv) return false;
    k._cctv.step(1); k._cctv = null; k._controls.update(); k._cam.updateMatrixWorld(); k._drawNow(); return true;
  }
  // ett andra finger medan man drar: man ville nypa. Dragningen ångras och vyn zoomas och flyttas med fingrarna (OrbitControls såg
  // aldrig det första fingret). Behövs när en stor matta fyller bilden.
  twoFingers(e) {
    const d = this.drag, k = this.k; if (!d || e.pointerType !== "touch" || e.pointerId === d.id) return;
    const a = { id: d.id, x: d.nx, y: d.fresh }; this.end(null, true);
    this.pinch = k._pointAtTwo(a, { id: e.pointerId, x: e.clientX, y: e.clientY }, this.m.draft.y || 0, () => { this.pinch = null; });   // vrid, eller nyp och panorera (fn/pek.js)
  }

  // ---------- dra ----------
  beginPull(e, el, hx, hz) {
    const u = this.m.draft, q = this.measure(), y = hx || hz ? this.height(q) : this.hits(e).y, p = this.point(e, y); if (!p) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const { ax, az } = axes(q.aimDir), gx = q.x + (hx * ax[0] * q.b + hz * az[0] * q.d) / 2 - p.x, gz = q.z + (hx * ax[1] * q.b + hz * az[1] * q.d) / 2 - p.z;
    const ac = new AbortController(), o = { signal: ac.signal, capture: true };
    this.drag = { id: e.pointerId, el, hx, hz, y, gx, gz, q, sx: e.clientX, sy: e.clientY, nx: e.clientX, fresh: e.clientY, running: false, e: null, raf: 0, ac, before: { x: u.x, z: u.z, y: u.y, turnedOn: u.turnedOn, m: u.m.slice() } };
    try { el.setPointerCapture(e.pointerId); } catch (x) {}
    if (el !== this.k._canvas) el.classList.add("tar");
    if (el === this.k._canvas) { const d = this.drag; this.k._pointAtHold(e, () => this.drag === d && !d.running, () => this.end(null, true)); }
    el.addEventListener("pointermove", (ev) => {
      const d = this.drag; if (!d) return; ev.stopImmediatePropagation(); if (ev.pointerId !== d.id) return;
      d.nx = ev.clientX; d.fresh = ev.clientY;
      if (!d.running && Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < (PULL_PX[ev.pointerType] || 4)) return;   // ett tryck flyttar ingenting
      d.running = true; d.e = { clientX: ev.clientX, clientY: ev.clientY }; d.freely = ev.altKey;
      if (el === this.k._canvas) el.style.cursor = "grabbing";
      if (!d.raf) d.raf = requestAnimationFrame(() => { d.raf = 0; if (this.drag === d) this.perform(); });   // högst en ombyggnad per bild
    }, o);
    el.addEventListener("pointerup", (ev) => { if (this.drag && ev.pointerId === this.drag.id) { ev.stopImmediatePropagation(); this.end(ev); } }, o);
    el.addEventListener("pointercancel", (ev) => { if (this.drag && ev.pointerId === this.drag.id) { ev.stopImmediatePropagation(); this.end(null, true); } }, o);
    el.addEventListener("lostpointercapture", (ev) => { if (this.drag && ev.pointerId === this.drag.id) this.end(null, true); }, o);
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.stopImmediatePropagation(); ev.preventDefault(); this.end(null, true); this.m.notify("Dragningen avbruten."); } }, o);
  }
  threshold(q) {   // 14 px, minst 10 cm och högst 25 cm
    const a = this.k._cam.position.distanceTo(new THREE.Vector3(q.x, q.y1, q.z)), perPx = (2 * a * Math.tan((this.k._cam.fov * Math.PI) / 360)) / Math.max(1, this.theTile().height);
    return clamp(SNAP_PX * perPx, SNAP_MIN, SNAP_MAX);
  }
  perform() {
    const d = this.drag, u = this.m.draft; if (!d || !d.e || !u) return;
    const p = this.point(d.e, d.y); d.e = null;
    if (!p || Math.hypot(p.x - d.q.x, p.z - d.q.z) > 60) return;   // mot horisonten
    const px = p.x + d.gx, pz = p.z + d.gz, surfaces = this.snap && !d.freely ? wallSurfaces(this.k._data) : [], { ax, az } = axes(d.q.aimDir);
    this.snapped = null;
    if (!d.hx && !d.hz) {
      const q = Object.assign({}, d.q, { x: px, z: pz }), s = wallSnap(surfaces, q, [["b", 1], ["b", -1], ["d", 1], ["d", -1]], this.threshold(q));
      const gb = s.b ? s.b.s * s.b.g : 0, gd = s.d ? s.d.s * s.d.g : 0;
      u.x = px + ax[0] * gb + az[0] * gd; u.z = pz + ax[1] * gb + az[1] * gd;
      if (s.b || s.d) this.snapped = s;
      const vx = (s.b && Math.abs(ax[0]) > 0.5) || (s.d && Math.abs(az[0]) > 0.5), vz = (s.b && Math.abs(ax[1]) > 0.5) || (s.d && Math.abs(az[1]) > 0.5);   // väggen går före grannen
      if (this.snap && !d.freely) { const ox = u.x, oz = u.z; this.k._handAlign(u, q, this.threshold(q) * 0.6, vx, vz); toGrid(u, vx || u.x !== ox, vz || u.z !== oz); }
      else this.k._finLin = [];
      this.m.land(true);
    } else {
      let n = newSize(d.q, d.hx, d.hz, px, pz, d.q.circular, d.q.lang ? 50 : 20);
      const s = d.q.circular ? {} : wallSnap(surfaces, Object.assign({}, d.q, n), [...(d.hx ? [["b", d.hx]] : []), ...(d.hz ? [["d", d.hz]] : [])], this.threshold(d.q));
      if (s.b || s.d) {   // dra ut till väggen: måttet blir exakt, motsatta sidan står kvar
        const b = s.b ? Math.round((n.b + s.b.g) * 100) / 100 : n.b, dj = s.d ? Math.round((n.d + s.d.g) * 100) / 100 : n.d;
        if (b >= 0.05 && (dj >= 0.05 || d.q.lang)) {
          const ox = n.x - (d.hx * ax[0] * n.b + d.hz * az[0] * n.d) / 2, oz = n.z - (d.hx * ax[1] * n.b + d.hz * az[1] * n.d) / 2;
          n = { b, d: dj, x: ox + (d.hx * ax[0] * b + d.hz * az[0] * dj) / 2, z: oz + (d.hx * ax[1] * b + d.hz * az[1] * dj) / 2 };
          this.snapped = s;
        }
      }
      u.x = n.x; u.z = n.z; if (d.hx || d.q.circular) u.m[0] = Math.round(n.b * 100); if (d.hz || d.q.circular) u.m[1] = Math.round(n.d * 100);
      for (const i of [0, 1]) { const f = this.m.panel.querySelector(`[data-f=m${i}]`); if (f) f.value = u.m[i]; }
      if (d.q.lang) { const f = this.m.panel.querySelector("[data-f=len]"); if (f) f.value = Math.round(u.m[0]) / 100; }
    }
    this.m.showRatio(); this.k._finShow("fm", u.id);
  }
  end(ev, cancel) {
    const d = this.drag; if (!d) return;
    if (ev && d.running) { d.e = { clientX: ev.clientX, clientY: ev.clientY }; this.perform(); }
    this.drag = null; this.k._finLin = []; d.ac.abort(); cancelAnimationFrame(d.raf);
    try { d.el.releasePointerCapture(d.id); } catch (x) {}
    d.el.classList.remove("tar"); if (d.el === this.k._canvas) d.el.style.cursor = "";
    const u = this.m.draft, against = this.snapped ? " Mot väggen." : ""; this.snapped = null;
    if (!u || !d.running) return;
    if (cancel) { if (this.k._finEl) this.k._finEl.hidden = true; Object.assign(u, d.before); if (this.k._scen) this.m.showRatio(); this.m.draw(); return; }
    this.m.showRatio(); this.m.draw();
    this.m.notify((d.hx && d.q.lang ? `${this.m.lampText(u)}.` : d.hx || d.hz ? `Bredd ${u.m[0]} cm, djup ${u.m[1]} cm.` : this.m.placeText()) + (d.hx || d.hz ? this.k._collisionText() : "") + against);
  }
  againstWall() {   // tangentbordets och skärmläsarens väg till samma sak: närmaste vägg inom 5 m, i taget en sida
    const u = this.m.draft; if (!this.active()) return;
    const q = this.measure(), s = wallSnap(wallSurfaces(this.k._data), q, [["b", 1], ["b", -1], ["d", 1], ["d", -1]], 5), { ax, az } = axes(q.aimDir);
    const choice = Object.entries(s).filter(([, v]) => Math.abs(v.g) > 0.006).sort((a, b) => Math.abs(a[1].g) - Math.abs(b[1].g))[0];
    if (!choice) return this.m.notify(Object.keys(s).length ? "Står redan mot väggen." : "Ingen vägg i närheten som är parallell med föremålet. Vrid det först.");
    const [axisLine, v] = choice, r = axisLine === "b" ? ax : az;
    u.x += r[0] * v.s * v.g; u.z += r[1] * v.s * v.g;
    this.m.land(true); this.m.showRatio(); this.m.draw(); this.iImage();
    this.m.notify(`Flyttad ${cm(Math.abs(v.g))} till väggen. ${this.m.placeText()}`);
  }

  // ---------- ritas efter varje bild ----------
  sync() {
    const k = this.k, m = this.m; if (!k._cam || !k._controls) return;
    if (this.afterGa) { if (k._gaOn) return; this.afterGa = false; if (!m.turnedOn) return this.leave(); }   // verktyget stängdes i gåläget: vyn före först nu
    if (k._pressHook !== m.hook && !k._gaOn && !m.saving && !k._fmBuilding) {
      if (!k._pressHook) k._pressHook = m.hook;   // det andra verktyget är klart: trycken är våra igen
      else if (!m.draft && !m.base) { k._fmView = null; m.assign(false, true); return; }   // ett annat verktyg har tagit över (Egna ytor på den nya möbeln): stäng, men låt vyn stå kvar
    }
    this.viewCheck();   // gåläget (fn/ga.js) ställer själv tillbaka kameran; raden i bilden göms under tiden
    if (this.bars.hidden !== !!k._gaOn) this.drawBars();
    if (m.cornerEd) m.cornerEd._slingSync();
    const show = this.active() && !!this.m.ratio; if (this.el.hidden === show) this.el.hidden = !show;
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
    // handtagen: i hörnen och kanterna, men aldrig närmare mitten än HALV px längs varje axel (små saker)
    const vb = [eb[0] - c[0], eb[1] - c[1]], vd = [ed[0] - c[0], ed[1] - c[1]], lb = Math.hypot(...vb), ld = Math.hypot(...vd);
    const eB = lb > 0.5 ? [vb[0] / lb, vb[1] / lb] : [1, 0], eD = ld > 0.5 ? [vd[0] / ld, vd[1] / ld] : [0, 1];
    DOOR_HANDLE.forEach(([hx, hz], i) => {
      const el = this.h[i], edge = !hx || !hz, isDragged = this.drag && this.drag.el === el;
      const hide = !isDragged && (q.modelRef || (q.lang ? !hx || !!hz : edge && (q.circular || (hx ? ld : lb) * 2 < EDGE_MIN)));   // modellens möbel: flyttas och vrids, storleken står fast
      if (el.hidden !== hide) el.hidden = hide; if (hide) return;
      const base = edge ? P(hx, hz) : corner[i], mb = Math.max(0, HALF - lb) * hx, md = Math.max(0, HALF - ld) * hz;
      const x = base[0] + eB[0] * mb + eD[0] * md, yy = base[1] + eB[1] * mb + eD[1] * md;
      el.style.transform = `translate(${x.toFixed(1)}px,${yy.toFixed(1)}px)`;
      const r = edge ? (hx ? eB : eD) : [x - c[0], yy - c[1]], g = ((Math.atan2(r[1], r[0]) * 180) / Math.PI + 360) % 180;
      el.style.cursor = g < 22.5 || g >= 157.5 ? "ew-resize" : g < 67.5 ? "nwse-resize" : g < 112.5 ? "ns-resize" : "nesw-resize";
      if (edge) { const t = hx ? eD : eB; el.style.setProperty("--v", `${((Math.atan2(t[1], t[0]) * 180) / Math.PI).toFixed(1)}deg`); }
    });
    // måtten utanför den kant de gäller: bredden på kanten överst i bilden, djupet på kanten till höger
    const label = (el, txt, e, l, s) => {
      assign(el, txt);
      const bw = el.offsetWidth, bh = el.offsetHeight, a = Math.max(l, HALF) + 28 + (Math.abs(e[0]) * bw + Math.abs(e[1]) * bh) / 2;
      el.style.transform = `translate(${clamp(c[0] + e[0] * s * a - bw / 2, 4, Math.max(4, w - bw - 4)).toFixed(1)}px,${clamp(c[1] + e[1] * s * a - bh / 2, 4, Math.max(4, h - bh - 4)).toFixed(1)}px)`;
    };
    this.lb.hidden = !!q.modelRef; this.ld.hidden = !!q.lang || !!q.modelRef;   // FLY-ROR-1
    if (!q.modelRef) label(this.lb, cm(q.b), eD, ld, Math.abs(eD[1]) > 0.3 ? (eD[1] < 0 ? 1 : -1) : (eD[0] > 0 ? 1 : -1));
    if (!q.lang && !q.modelRef) label(this.ld, cm(q.d), eB, lb, Math.abs(eB[0]) > 0.3 ? (eB[0] > 0 ? 1 : -1) : (eB[1] < 0 ? 1 : -1));
  }

  // ---------- raden i bilden (telefon: allt utan att rulla ned till panelen) ----------
  drawBars() {
    const m = this.m, u = m.draft, k = this.k, bars = this.bars; bars.hidden = !m.turnedOn || !!k._gaOn;
    k._card.classList.toggle("inred", !bars.hidden && !!(u && u.type));   // telefon: lagerknapparna göms medan man har ett föremål i handen
    if (bars.hidden) return;
    const fok = k.shadowRoot.activeElement, f = fok && bars.contains(fok) ? fok.dataset.fm : null, haze = m.saving ? " disabled" : "";
    const up = `<button type="button" data-fm="up" aria-pressed="${!!k._fmUp}">Uppifrån</button>`;
    let h;
    const paste = m.clipboard ? `<button type="button" data-fm="paste"${haze}>Klistra in</button>` : "";
    if (m.last()) h = `${up}<button type="button" data-las="fm" data-id="${u.id}" data-fm="read">Lås upp</button><button type="button" data-fm="copy"${haze}>Kopiera</button><button type="button" data-fm="cancel"${haze}>Stäng</button>`;
    else if (m.cornerEd) h = `${up}<button type="button" data-fm="horndela">Nytt hörn</button><button type="button" class="hu" data-fm="hornklar">Klar</button>`;   // LM-12: Ändra formen
    else if (u && u.type) h = `${up}<button type="button" data-fm="vr" data-v="90"${haze}>Vrid 90°</button><button type="button" data-fm="copy"${haze}>Kopiera</button>${!u.fresh && !m.withIds().length && (u.type !== "modelRef" || u.copyOf || m.canBeHidden(u.modelRef)) ? `<button type="button" data-fm="bortval"${haze}>${u.type === "modelRef" && !u.copyOf ? "Dölj" : "Ta bort"}</button>` : ""}<button type="button" data-fm="cancel"${haze}>Avbryt</button><button type="button" class="hu" data-fm="save"${haze}>${u.fresh ? (u.replaces ? "Byt ut" : "Lägg till") : "Spara"}</button>`;
    else if (u || m.base) h = `${up}<button type="button" data-fm="cancel"${haze}>Avbryt</button>${m.base ? `<button type="button" data-fm="hide"${haze}>Dölj</button><button type="button" class="hu" data-fm="bytut"${haze}>Byt ut</button>` : ""}`;
    else h = `${up}<button type="button" data-fm="fresh"${haze}>Lägg till</button>${paste}<button type="button" class="hu" data-fm="done"${haze}>Klar</button>`;
    bars.lastElementChild.innerHTML = h;
    if (f) { const b = bars.querySelector(`[data-fm="${f}"]:not(:disabled)`) || bars.querySelector("button:not(:disabled)"); if (b) b.focus({ preventScroll: true }); }
  }
  said(t) { this.bars.firstElementChild.textContent = t || ""; }
  iBarsFocus() { const a = this.k.shadowRoot.activeElement; return !!(a && this.bars.contains(a)); }
  scrollToTo(el) {   // telefon: bilden (eller panelen) fram när den är utanför skärmen
    const r = el.getBoundingClientRect(), isVisible = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
    if (isVisible < Math.min(r.height, innerHeight) * 0.75) el.scrollIntoView({ block: "start", behavior: this.k._withoutMotion() ? "auto" : "smooth" });
  }

  // ---------- vyn uppifrån ----------
  read(turnedOn) {
    const c = this.k._controls; if (!c) return;
    c.enableRotate = !turnedOn;
    if (!this.k._gaOn) c.minPolarAngle = turnedOn ? 0.001 : 0.08;
    c.mouseButtons.LEFT = THREE.MOUSE.PAN; c.touches.ONE = THREE.TOUCH.PAN;   // FX-e: dra flyttar vyn
  }
  sphere() { const k = this.k, o = k._cam.position.clone().sub(k._controls.target), r = o.length(); return { t: k._controls.target.clone(), r, p: Math.acos(clamp(o.y / r, -1, 1)), a: Math.atan2(o.x, o.z) }; }
  fly(to) {   // runt målet (vinklar, inte en rak linje): ingen snurr när kameran hamnar rakt ovanför
    const k = this.k, f = this.sphere(); let da = to.a - f.a; da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI;
    const step = (s) => {
      const r = f.r + (to.r - f.r) * s, p = f.p + (to.p - f.p) * s, a = f.a + da * s;
      k._controls.target.lerpVectors(f.t, to.t, s);
      k._cam.position.set(Math.sin(p) * Math.sin(a), Math.cos(p), Math.sin(p) * Math.cos(a)).multiplyScalar(r).add(k._controls.target);
    };
    if (k._withoutMotion()) { k._cctv = null; step(1); k._controls.update(); k._drawNow(); return; }
    this.cctv = k._cctv = { t0: performance.now(), dur: 650, step }; k._drawNow();
  }
  changes() {   // en lång lampa: rutan runt båda ändarna (där handtagen sitter), annars null
    const u = this.m.draft; if (!u || !this.m.lampLong(u)) return null;
    const P = cornerWorld(u), X = P.map((p) => p[0]), Z = P.map((p) => p[2]);
    return [Math.min(...X) - 1, Math.min(...Z) - 1, Math.max(...X) + 1, Math.max(...Z) + 1];
  }
  goal(x, z, turnedOn) {   // rummet runt punkten (annars 8 × 8 m), så stort att det får plats mellan knapparna
    const k = this.k, L = this.changes(), r = k._roomAt(x, z), b = L || (r && r.box), h = k._frame_el.clientHeight || 400, w = k._frame_el.clientWidth || 600, bh = this.bars.offsetHeight || 60;
    const peak = k.shadowRoot.querySelector(".topp"), th = Math.max(60, peak && peak.offsetHeight ? peak.offsetTop + peak.offsetHeight : 0), free = Math.max(0.35, (h - th - bh - 20) / h);
    const a = Math.round(this.sphere().a / (Math.PI / 2)) * (Math.PI / 2), across = Math.abs(Math.sin(a)) > 0.5;   // väggarna raka i bilden, närmast den riktning man tittade
    let bx = b ? b[2] - b[0] : 8, bz = b ? b[3] - b[1] : 8; if (across) [bx, bz] = [bz, bx];
    const lengthM = clamp(Math.max((bz + 0.6) / free, ((bx + 0.6) * h) / (w * 0.94)), 4, L ? 40 : 26), y = this.m.draft ? this.m.draft.y : 0;
    const t = b ? new THREE.Vector3((b[0] + b[2]) / 2, Math.max(0, y), (b[1] + b[3]) / 2) : new THREE.Vector3(x, Math.max(0, y), z), downward = (((bh + 20 - th) / 2 / h) * lengthM) / (L && !turnedOn ? Math.cos(POLE_SLANTED) : 1);
    t.x += Math.sin(a) * downward; t.z += Math.cos(a) * downward;   // mitt i den fria ytan mellan knapparna, inte mitt i bilden
    return { a, r: lengthM / (2 * Math.tan((k._cam.fov * Math.PI) / 360)), t };
  }
  indoors() { const k = this.k; if (k._displayMode !== 1) { k._displayModeNr = (k._displayModeNr || 0) + 1; k._assignDisplayMode(1, !k._withoutMotion()); } }
  fromAbove(turnedOn, keepRoof) {
    const k = this.k, u = this.m.draft; if (k._gaOn || !k._controls) return;
    this.drawBars();   // höjden behövs för att få plats med rummet
    const f2 = k._view2d && k._view2dOf(1);   // VY2D-1-F1: lämna 2D, tillbaka till vyn före 2D
    k._fmView ||= f2 || { p: k._cam.position.clone(), t: k._controls.target.clone(), shown: k._displayMode };
    const x = u && u.type ? u.x : k._controls.target.x, z = u && u.type ? u.z : k._controls.target.z, m = this.goal(x, z, turnedOn);
    k._fmUp = !!turnedOn; if (!keepRoof) this.indoors(); this.read(turnedOn);
    this.fly(Object.assign(m, { p: turnedOn ? POLE_UP : POLE_SLANTED }, turnedOn ? {} : { r: m.r * 1.1 }));
    this.drawBars();
  }
  toggleView() { const k = this.k; k._fmUpChoice = !k._fmUp; this.fromAbove(k._fmUpChoice); this.m.notify(k._fmUp ? "Vyn är rakt uppifrån. Dra bredvid föremålet för att flytta vyn." : "Vyn är snett uppifrån. Dra bredvid föremålet för att vrida vyn."); }
  iImage() {   // utkastet utanför bilden (eller under taket): visa rummet det står i
    const k = this.k, u = this.m.draft; if (!u || !u.type || k._gaOn) return;
    const r = this.theTile(); this.rw = r.width; this.rh = r.height;
    const down = this.m.lampLong(u) ? Math.min(r.height * 0.85, r.height - this.bars.offsetHeight - 20) : r.height * 0.85;
    const isVisible = (x, z) => { const c = this.display(x, u.y, z); return c && c[0] > r.width * 0.08 && c[0] < r.width * 0.92 && c[1] > r.height * 0.1 && c[1] < down; };
    const indoor = this.m.lampLong(u) ? cornerWorld(u).every((p) => isVisible(p[0], p[2])) : isVisible(u.x, u.z);
    const iRoom = !!k._roomAt(u.x, u.z);   // ute (altanen) får taket ligga kvar om man valt Utomhus
    if (!indoor || (iRoom && k._displayMode !== 1)) this.fromAbove(!!k._fmUp, !iRoom);
  }
  begin() {   // ett utkast börjar: uppifrån som standard, annars som användaren valde senast
    const k = this.k; if (!k._fmUp && k._fmUpChoice === true) this.fromAbove(true); else this.iImage();   // DD-5: kameran flyttas bara om man själv valt vyn uppifrån
  }
  viewCheck() {   // Återställ vy, en rumsknapp eller Tillbaka har lämnat vyn uppifrån: lås upp, och gå inte tillbaka till den gamla vyn sedan
    const k = this.k; if (!k._fmUp || k._fmBuilding || k._gaOn || (k._cctv && k._cctv === this.cctv)) return;
    if (this.sphere().p > POLE_RELEASE) { k._fmUp = false; k._fmView = null; this.read(false); this.drawBars(); }
  }
  leave(direct) {   // verktyget stängs: tillbaka till vyn före
    const k = this.k; if (k._gaOn && !direct) { this.afterGa = true; return; }
    const v = k._fmView; k._fmView = null;
    if (k._fmUp) { k._fmUp = false; this.read(false); }
    if (!v || !k._controls || k._gaOn) return;
    if (v.shown !== 1 && k._displayMode === 1) k._assignDisplayMode(v.shown, !direct && !k._withoutMotion());
    if (direct) { k._cctv = null; k._cam.position.copy(v.p); k._controls.target.copy(v.t); k._controls.update(); k._drawNow(); return; }
    const o = v.p.clone().sub(v.t), r = o.length(); this.fly({ t: v.t, r, p: Math.acos(clamp(o.y / r, -1, 1)), a: Math.atan2(o.x, o.z) });
  }
}
