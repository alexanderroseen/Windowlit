









import * as THREE from "../three.module.min.js";
import { inside, normPlan, planParts, planMode, bodyOf } from "./planbuild.js";
import { openAbove } from "./over-rooms.js";
import { say } from "./lang.js";
import { bodyIn, ceilingOf, floorOf } from "./storey-heights.js";
import { through, wantsUp } from "./tall-windows.js";
import { joined, solid, trimPieces } from "./opening-styles.js";
import { touchOnly } from "./text.js";
import { roundView } from "./round-build.js";
import { floorWithHoles, heightAt, inWall, leaningLid, topsOf, underLine } from "./draw3d-tops.js";

const EYE = 1.6, HJ = touchOnly() ? "Tap a wall, a window or a room to select it. Drag to rotate, pinch to zoom. Select a room and then See from inside to stand in it. 3D is not saved – \"Save the drawing\" does that." : "Tap a wall, a window or a room to select it. Drag or use the arrow keys to rotate, scroll or + and − to zoom. Select a room and then See from inside to stand in it. 3D is not saved – \"Save the drawing\" does that.";
const PLOT_HJ = touchOnly() ? "Tap a deck, a hedge or a tree to select it. Drag to rotate, pinch to zoom." : "Tap a deck, a hedge or a tree to select it. Drag or use the arrow keys to rotate, scroll or + and − to zoom.";
const BG = 0x0f0d0b, CHOICE = 0xefe4d0, MIN_EL = 0.12, MAX_EL = 1.45;

/** The triangles of a shape with corners shared between them, as a surface where each triangle has its own light. */
const shapeOf = ({ p, i }) => { const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); geo.setIndex(i); const flat = geo.toNonIndexed(); geo.dispose(); flat.computeVertexNormals(); return flat; };

export function bodyRoofs(lib, plan) {
  const d = { object: [], groups: { roof: [] }, snow: {}, material: {} }, { dx, dz } = planMode(plan);
  lib.buildAllRoof(d, plan);
  return d.object.flatMap((o) => o.d.map((s) => ({ gable: s.m === "wall", i: s.i, p: s.p.map((v, j) => v / 100 - (j % 3 === 0 ? dx : j % 3 === 2 ? dz : 0)) })));
}

/** What shows that an opening is selected: a light frame round it with a dark edge, so that the door or the window itself is still seen. [from, to, low, high, dark] in metres. */
export function choiceFrame(s0, s1, y0, y1, light = 0.05, edge = 0.03) {
  const L = [];
  for (const [i, u, dark] of [[0, light, false], [light, light + edge, true]]) {
    const foot = y0 > u ? y0 - u : 0;   // a door stands on the floor and has nothing under it
    L.push([s0 - u, s0 - i, foot, y1 + u, dark], [s1 + i, s1 + u, foot, y1 + u, dark], [s0 - i, s1 + i, y1 + i, y1 + u, dark]);
    if (foot) L.push([s0 - i, s1 + i, foot, y0 - i, dark]);
  }
  return L;
}

export const R3_MEMORY = "sg_r3_bredvid", R3_OPTION = "sg_r3_tillval";
/** The width or the height under which the drawing and 3D share one place. The same as in R3_CSS. */
const NARROW = "(max-width:860px),(max-height:500px)", narrow = () => !!globalThis.matchMedia?.(NARROW).matches, remembered = () => { try { return localStorage.getItem(R3_MEMORY) === "1"; } catch (e) { return false; } };

export const R3_CSS = `
  .rtyta.r3pa{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto auto;column-gap:8px}
  .rtyta.r3pa>:not(.rtcv):not(.r3vy){grid-column:1/-1}
  .rtyta.r3pa .rtcv{height:100%;min-height:260px}
  .r3vy{min-height:260px;display:flex;flex-direction:column;gap:4px}
  .r3ram{position:relative;flex:1 1 0;min-height:220px}
  .r3vy[hidden]{display:none}
  .r3vy .r3knapp{display:flex;gap:8px;flex-wrap:wrap}.r3vy .r3knapp>[hidden]{display:none}
  .r3vy canvas{position:absolute;inset:0;height:100%;width:100%;display:block;border-radius:var(--sg-r);border:1px solid var(--sg-kant);touch-action:none;cursor:grab;box-sizing:border-box}
  .r3vy canvas:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .r3vy .r3not{position:absolute;left:8px;top:6px;margin:0;padding:2px 8px;border-radius:var(--sg-r);background:var(--sg-yta-panel);color:var(--sg-text);font-size:var(--sg-fs-s,12px);pointer-events:none}
  .r3vy .r3tom{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);margin:0;padding:8px 12px;border-radius:var(--sg-r);background:var(--sg-yta-panel);color:var(--sg-text);text-align:center;pointer-events:none}
  /* no room for both: 3D stands where the drawing stood, and the same button changes back */
  @media (max-width:860px),(max-height:500px){.rtyta.r3pa{display:flex}.rtyta.r3pa .rtcv{display:none}.r3vy{flex:1 1 0;min-height:200px}.r3ram{min-height:0}.r3vy .rthj{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}
  @media (max-height:500px) and (min-width:601px){.r3vy{flex-direction:row;min-height:110px}.r3vy .r3knapp{flex-direction:column;flex-wrap:nowrap;overflow:auto}}   /* a phone on its side */
`;


const HEX = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0];
const PRI = [0, 1, 2, 3, 5, 4, 0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 2, 3, 0];
const body = (q) => {
  const geo = new THREE.BufferGeometry(), ix = q.length === 8 ? HEX : PRI;
  geo.setAttribute("position", new THREE.Float32BufferAttribute(ix.flatMap((i) => q[i]), 3)); geo.computeVertexNormals(); return geo;
};
const drawer = (geo, mat, cx, cy, cz, rotationY) => { const m = new THREE.Mesh(geo, mat); m.position.set(cx, cy, cz); m.rotation.y = rotationY; return m; };

export const r3Methods = {
  r3Init() {
    this.r3Assign(narrow() ? !!this.r3on : remembered(), false);   // in one place the drawing comes first
  },
  r3Toggle() { this.r3Assign(!this.r3on, true); },
  /** 3D stands where the drawing would be: true. Then the drawing cannot be tapped, and the buttons for zoom are for 3D. */
  r3Alone() { return !!this.r3on && narrow(); },
  /** The drawing is needed: something is to be tapped or shown in it. */
  r3Aside() { if (this.r3Alone()) this.r3Assign(false, false); },
  /** Another tool or another thing to tap has been chosen since 3D came: back to the drawing. */
  r3Follow() {
    const now = JSON.stringify([/^t?choose$/.test(this.tools) ? "" : this.tools, this.ulMode || "", !!this.facadePick, this.floorPart || "", !!this.many]), was = this.r3Needs; this.r3Needs = now;
    if (was !== undefined && was !== now && now !== '["","",false,"",false]') this.r3Aside();
  },
  /** f: how much nearer, 0: the whole house. Says whether it was 3D that was meant. */
  r3Zoom(f) { if (!this.r3Alone()) return false; this.r3?.zoom?.(f); return true; },
  r3Kept() { try { return JSON.parse(localStorage.getItem(R3_OPTION) || "{}") || {}; } catch (e) { return {}; } },
  r3Option() { const t = this.r3Kept(); return { roof: this.krMode === "roof" ? !this.r3NoRoof : !!(t.roof ?? t.tak), plot: this.krMode === "plot" ? !this.r3NoPlot : !!(t.plot ?? t.tomt) }; },   // in the steps Roof and The plot what is drawn there is shown until it is turned off
  r3Toggle2(what) {
    const t = this.r3Option(); t[what] = !t[what]; if (what === "plot") this.r3NoPlot = !t.plot; else this.r3NoRoof = !t.roof;
    try { localStorage.setItem(R3_OPTION, JSON.stringify({ ...this.r3Kept(), [what]: t[what] })); } catch (e) {}
    const b = this.dlg && this.dlg.querySelector(`[data-r3="${what}"]`); if (b) b.setAttribute("aria-pressed", String(t[what]));
    this.r3Upd(true); if (this.r3) { cancelAnimationFrame(this.r3.raf); this.r3Build(); this.r3Draw(); }
    const noneRoof = what === "roof" && t.roof && this.plan.roof === "none";
    this.notify(noneRoof ? "The drawing has no roof. Choose a flat or gable roof under House and it shows in 3D."
      : what === "roof" ? (t[what] ? "The roof is shown in 3D alongside." : "The roof is not shown in 3D alongside.") : t[what] ? "The plot is shown in 3D alongside." : "The plot is not shown in 3D alongside.");
  },
  r3Assign(turnedOn, save) {
    const surface = this.dlg && this.dlg.querySelector(".rtyta"), view = surface && surface.querySelector(".r3vy"), kn = this.dlg && this.dlg.querySelector('[data-rt="r3"]');
    if (!surface || !view) return;
    this.r3on = turnedOn;
    if (!this.r3mq && globalThis.matchMedia) {   // the screen is turned: the drawing first where there is room for one, both where there is room and 3D was wanted
      this.r3mq = matchMedia(NARROW); this.r3Turned = () => { if (this.dlg?.open) this.r3Assign(narrow() ? false : this.r3on || remembered(), false); }; this.r3mq.addEventListener?.("change", this.r3Turned);
    }
    if (save && !narrow()) { try { localStorage.setItem(R3_MEMORY, turnedOn ? "1" : "0"); } catch (e) {} }
    if (kn) { kn.setAttribute("aria-pressed", String(turnedOn)); kn.setAttribute("aria-label", say(narrow() ? "Show in 3D" : "3D side by side")); }
    surface.classList.toggle("r3pa", turnedOn); view.hidden = !turnedOn;
    if (turnedOn) { this.r3Create(view); this.r3Upd(true); } else this.r3Close();
    this.draw();
    if (save) this.notify(narrow() ? turnedOn ? "3D is shown in place of the drawing. Tap 3D again to draw." : "The drawing is shown again." : turnedOn ? "3D is shown next to the drawing. It follows what you draw but saves nothing." : "3D beside is turned off.");
  },
  r3Create(view) {
    if (this.r3 && this.r3.cv.isConnected) return;
    this.r3Close();
    view.innerHTML = `<div class="r3ram"><canvas id="r3cv" tabindex="0" role="application" aria-label="3D preview" aria-roledescription="3D preview" aria-describedby="r3hj"></canvas>
      <p class="r3not" aria-hidden="true">3D · preview</p><p class="r3tom" hidden>Draw a wall and it is shown here in 3D.</p></div>
      <div class="r3knapp" role="group" aria-label="Show in 3D"><button type="button" class="rtk" data-r3="roof" aria-pressed="false">Roof</button><button type="button" class="rtk" data-r3="plot" aria-pressed="false">Plot</button><button type="button" class="rtk" data-r3="indoor">See from inside</button></div>
      <p class="rthj" id="r3hj">${this.r3Help(HJ)}</p>`;
    const cv = view.querySelector("canvas");
    view.querySelector(".r3knapp").addEventListener("click", (e) => { const b = e.target.closest("[data-r3]"); if (b) b.dataset.r3 === "indoor" ? this.r3Inside() : this.r3Toggle2(b.dataset.r3); });
    let clean; try { clean = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) {
      view.querySelector(".r3tom").hidden = false; view.querySelector(".r3tom").textContent = "3D cannot be shown in this browser (WebGL is missing)."; return;
    }
    clean.setClearColor(BG);
    const sc = new THREE.Scene(), cctv = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
    sc.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a3328, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(-12, 20, 9); sc.add(sun);
    const group = new THREE.Group(); sc.add(group);
    const mat = {
      wall: new THREE.MeshLambertMaterial({ color: 0xf6f1e8 }), neighbour: new THREE.MeshLambertMaterial({ color: 0xb9b3a8 }),
      floor: new THREE.MeshLambertMaterial({ color: 0xdcbd90, side: THREE.DoubleSide }), balcony: new THREE.MeshLambertMaterial({ color: 0xc8c5bc, side: THREE.DoubleSide }),
      glass: new THREE.MeshLambertMaterial({ color: 0x7fb6ff, transparent: true, opacity: 0.45 }), choice: new THREE.MeshLambertMaterial({ color: CHOICE, emissive: 0x4a3300, side: THREE.DoubleSide }), choiceEdge: new THREE.MeshBasicMaterial({ color: 0x1b1d1f }),
      under: new THREE.MeshLambertMaterial({ color: 0xf6f1e8, transparent: true, opacity: 0.35 }),
      roof: new THREE.MeshLambertMaterial({ color: 0x5b5f66, side: THREE.DoubleSide }), gable: new THREE.MeshLambertMaterial({ color: 0xf6f1e8, side: THREE.DoubleSide }),
      mark: new THREE.MeshLambertMaterial({ color: 0xcfe5b0 }),
    };
    this.r3 = { cv, clean, sc, cctv, group, mat, az: -0.7, el: 0.75, dist: 20, middle: new THREE.Vector3(), keyName: "", raf: 0, auto: true, indoor: null };
    this.r3Listen();
    this.r3ro = new ResizeObserver(() => this.r3Draw()); this.r3ro.observe(cv);
  },
  r3Close() {
    if (this.r3ro) { this.r3ro.disconnect(); this.r3ro = null; }
    const r = this.r3; if (!r) return;
    cancelAnimationFrame(r.raf); this.r3Empty();
    Object.values(r.mat).forEach((m) => m.dispose());
    try { r.clean.dispose(); r.clean.forceContextLoss(); } catch (e) {}
    this.r3 = null;
  },
  r3Empty() { const g = this.r3 && this.r3.group; if (!g) return; for (const m of g.children) m.geometry.dispose(); g.clear(); },

  r3Upd(force) {
    const r = this.r3; if (!r || !this.r3on) return;
    if (!r.cv.isConnected) { this.r3Close(); return; }
    const pl = this.plan, keyNew = JSON.stringify([pl.wallList, pl.openings, pl.room, pl.ceilHeight, pl.roof, pl.roofPitch, pl.ridge, pl.building, pl.bodyList, pl.trim, pl.proposal, this.r3Option(), this.storey, this.selected, this.krMode, ...(this.r3Option().plot ? [pl.plot, pl.mark, pl.deck, pl.lines, pl.tree, pl.height, pl.beds, pl.yard, pl.groundLevel, this.r3Picked()] : [])]);
    if (!force && keyNew === r.keyName) return;
    r.keyName = keyNew;
    const build = () => { const t = performance.now(); this.r3Build(); this.r3Draw(); r.cost = performance.now() - t; };
    cancelAnimationFrame(r.raf); clearTimeout(r.wait);
    if (r.cost > 12) r.wait = setTimeout(() => { if (this.r3 === r) build(); }, 120); else r.raf = requestAnimationFrame(build);   // a sloping plot takes time: it waits until the drag is still, so the drawing never does
  },
  r3Build() {
    const r = this.r3; if (!r) return;
    this.r3Empty();
    const pl = roundView(this.plan), storey = this.storey || 0, v = this.selected || {}, g = r.group, m = r.mat;
    const levels = new Map(), levelOf = (x) => { const s = x.storey || 0, key = (x.body || "") + "/" + s; if (!levels.has(key)) { const k = bodyIn(pl, x); levels.set(key, { Y: floorOf(k, s), H: ceilingOf(k, s) }); } return levels.get(key); };   // where the floor of a wall or a room lies, and its ceiling
    const wallList = pl.wallList.filter((w) => (w.storey || 0) <= storey), wid = new Set(wallList.map((w) => w.id));
    const opening = pl.openings.filter((o) => wid.has(o.wall)), room = pl.room.filter((x) => (x.storey || 0) <= storey);
    const tops = topsOf(pl), box = new THREE.Box3(), around = [], passing = through(pl), seam = (w, i) => Math.abs(w.cut?.[i]?.[1] || 0) * w.t / 2;
    for (const w of wallList) {
      const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], L = Math.hypot(dx, dz); if (L < 0.01) continue;
      const rotation = -Math.atan2(dz, dx), ux = dx / L, uz = dz / L, { Y, H } = levelOf(w);
      const selected = (v.type === "wall" && v.id === (w.of || w.id)), bottomSide = (w.storey || 0) < storey, glass = !!w.glass && w.side !== "neighbour" && !bottomSide;
      const mv = selected ? m.choice : bottomSide ? m.under : glass ? m.glass : w.side === "neighbour" ? m.neighbour : m.wall;
      const wv = bottomSide ? null : { type: "wall", id: w.of || w.id };
      const bit = (s0, s1, y0, y1, mt = mv, tj = glass ? 0.03 : w.t, tv = wv) => {
        if (s1 - s0 < 0.005 || y1 - y0 < 0.005) return; if (w.of) { if (s0 < 1e-6 && w.from) s0 -= seam(w, 0); if (s1 > L - 1e-6 && !w.last) s1 += seam(w, 1); }   // a round wall is closed on its outside too
        const s = (s0 + s1) / 2, me = drawer(new THREE.BoxGeometry(s1 - s0, y1 - y0, tj), mt, w.a[0] + ux * s, Y + (y0 + y1) / 2, w.a[1] + uz * s, rotation);
        me.userData.v = tv; g.add(me); box.expandByObject(me);
      };
      const line = tops.line(w), topAt = (a, b) => (line ? Math.min(heightAt(line, a), heightAt(line, b)) : H);
      const upTo = (s0, s1, y0) => {   // from y0 up to the top of the wall, which can lean
        if (!line) return bit(s0, s1, y0, H); if (s1 - s0 < 0.005) return;
        for (const [a, b, foot, p, q] of underLine(line, s0, s1, y0)) {
          const geo = new THREE.BoxGeometry(b - a, 1, glass ? 0.03 : w.t), at = geo.attributes.position; for (let i = 0; i < at.count; i++) at.setY(i, at.getY(i) < 0 ? foot : at.getX(i) < 0 ? p : q); geo.computeVertexNormals();
          const s = (a + b) / 2, me = drawer(geo, mv, w.a[0] + ux * s, Y, w.a[1] + uz * s, rotation); me.userData.v = wv; g.add(me); box.expandByObject(me);
        }
      };
      const hole = opening.filter((o) => o.wall === w.id).sort((a, b) => a.pos - b.pos), below = passing.get(w.id) || [];
      let s = 0;
      for (const o of below.length ? [...hole, ...below.map((x) => ({ pos: (x.s0 + x.s1) / 2, x }))].sort((a, b) => a.pos - b.pos) : hole) {
        if (o.x) { const { s0, s1, y1 } = o.x; if (y1 > 0) { upTo(s, s0, 0); upTo(s0, s1, y1); s = Math.max(s, s1); } continue; }
        const s0 = Math.max(0, o.pos - o.width / 2), s1 = Math.min(L, o.pos + o.width / 2), y0 = o.sill, y1 = o.passage === "ceiling" ? topAt(s0, s1) : Math.min(line ? topAt(s0, s1) : H, o.sill + o.height), high = wantsUp(pl, o, w) ? o.sill + o.height : y1;
        upTo(s, s0, 0);
        const ov = v.type === "opening" && v.id === o.id;
        bit(s0, s1, 0, Math.min(y0, topAt(s0, s1))); if (o.passage !== "ceiling") upTo(s0, s1, y1);
        if (ov) for (const [x0, x1, from, to, dark] of choiceFrame(s0, s1, y0, high)) bit(x0, x1, from, to, dark ? m.choiceEdge : m.choice, w.t + (dark ? 0.03 : 0.05), { type: "opening", id: o.id });
        if (o.type !== "door" && !bottomSide) bit(s0, s1, y0, high, m.glass, 0.03, { type: "opening", id: o.id });
        s = Math.max(s, s1);
      }
      upTo(s, L, 0);
      if (!bottomSide && (pl.trim || hole.some((o) => o.trim))) for (const o of hole) for (const x of trimPieces(pl, w, o, hole, wantsUp(pl, o, w) ? o.sill + o.height + 0.3 : H)) around.push({ m: x.m, c: x.c, ...solid(x, w.a, [ux, uz], Y) });
    }
    // casings and sills: one mesh of each colour, and a tap goes on to the wall or the window behind it
    for (const { c, p, i } of joined(around)) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(i.flatMap((k) => p.slice(k * 3, k * 3 + 3)), 3)); geo.computeVertexNormals();
      const me = new THREE.Mesh(geo, m["trim" + c] ||= new THREE.MeshLambertMaterial({ color: c })); me.userData.v = null; g.add(me);
    }
    // the doors and the surfaces are drawn as if every floor lay at nought: one floor of one building at a time, and then up to where it lies
    const lay = (x, more, put) => { const { Y, H } = levelOf(x), n = g.children.length; put(Object.create(this, { plan: { value: { ...pl, ceilHeight: H, ...more } } })); for (const c of g.children.slice(n)) c.position.y += Y; };
    const parts = [...new Map([...wallList, ...room].map((x) => [(x.body || "") + "/" + (x.storey || 0), x])).values()], along = (x) => (q) => (q.body || "") === (x.body || "") && (q.storey || 0) === (x.storey || 0);
    if (this._mat) for (const x of parts) if ((x.storey || 0) === storey) lay(x, { wallList: wallList.filter(along(x)) }, (rt) => this._mat.doors.preview(rt, THREE, g, 0));
    for (const x of room) {
      if (!x.p || x.p.length < 3) continue;
      const cut = floorWithHoles(x), geo = cut ? shapeOf(cut) : new THREE.ShapeGeometry(new THREE.Shape(x.p.map(([px, pz]) => new THREE.Vector2(px, -pz))));
      if (!cut) geo.rotateX(-Math.PI / 2);
      const mt = v.type === "room" && v.id === x.id && !(r.indoor && r.indoor.id === x.id) ? m.choice : x.type === "balcony" ? m.balcony : m.floor;
      const me = new THREE.Mesh(geo, mt); me.position.y = levelOf(x).Y + 0.01; me.userData.v = (x.storey || 0) === storey ? { type: "room", id: x.id } : null; g.add(me); box.expandByObject(me);
    }
    if (this._mat) for (const x of parts) lay(x, {}, (rt) => this._mat.surf.preview(rt, THREE, g, room.filter(along(x)), wallList.filter(along(x)), 0));
    if (this.proposal) this._prop.things.preview(this, THREE, g, m);
    const lgh = !!(pl.building && pl.building.type === "apartment"), tv = this.r3Option(), kn = r.cv.closest(".r3vy").querySelector(".r3knapp");
    if (kn) for (const b of kn.querySelectorAll("[data-r3=roof],[data-r3=plot]")) { b.hidden = lgh; b.setAttribute("aria-pressed", String(!!tv[b.dataset.r3])); }
    const withRoof = !lgh && tv.roof && !box.isEmpty() && this.r3Roof(wallList, room, storey, box);
    const withPlot = !lgh && tv.plot && !box.isEmpty() && this.r3Plot(box), frame = withPlot?.isBox3 && this.krMode === "plot" ? withPlot.union(box) : box;   // the whole plot is seen while it is drawn, otherwise the house
    if (this._mat && !lgh && !box.isEmpty()) this._mat.edges.preview(this, THREE, g, withPlot ? null : box, withRoof && storey >= Math.max(...pl.wallList.map((w) => w.storey || 0)));
    const empty = box.isEmpty(), emptyEl = r.cv.parentElement.querySelector(".r3tom");
    if (emptyEl) emptyEl.hidden = !empty;
    if (!empty) {
      const c = frame.getCenter(new THREE.Vector3()), st = frame.getSize(new THREE.Vector3());
      const fresh = Math.max(4, (Math.hypot(st.x, st.z) * 1.15 + st.y) * Math.min(1.8, Math.max(1.1, 1.1 * r.cv.clientHeight / (r.cv.clientWidth || 1))));   // the corners must not be cut off where the picture is narrow
      if (r.auto || r.roofed !== !!withRoof || Math.abs(fresh - r.frame) > r.frame * 0.4) { r.middle.copy(c); r.dist = fresh; r.frame = fresh; r.auto = false; r.roofed = !!withRoof; }
      else r.middle.copy(c);
    }
    const pStorey = new Set(wallList.filter((w) => (w.storey || 0) === storey).map((w) => w.id)), n = (t) => opening.filter((o) => o.type === t && pStorey.has(o.wall)).length;
    const turnedOn = (a) => a.filter((q) => (q.storey || 0) === storey).length;
    r.cv.setAttribute("aria-label", empty ? "3D preview: nothing drawn yet"
      : [say("3D preview of {a}. Walls: {b}, rooms: {c}, doors: {d}, windows: {e}.", { a: this.storeyName ? this.storeyName(storey) : say("the floor"), b: turnedOn(wallList.filter((w) => !w.of || w.last)), c: turnedOn(room), d: n("door"), e: n("windowPane") }), storey ? say("The floors below are shown too.") : "", withRoof ? say("The roof is shown.") : "", withPlot ? say("The plot is shown.") : ""].filter(Boolean).join(" "));
    if (r.indoor) {
      const x = room.find((q) => q.id === r.indoor.id && (q.storey || 0) === storey && q.p && q.p.length > 2);
      if (x) { const n2 = x.p.length; r.indoor.pos = new THREE.Vector3(x.p.reduce((s, q) => s + q[0], 0) / n2, levelOf(x).Y + Math.min(EYE, levelOf(x).H - 0.15), x.p.reduce((s, q) => s + q[1], 0) / n2); r.indoor.nameLabel = x.nameLabel || say("the room"); }
      else { r.indoor = null; this.notify("The room is no longer on this floor. 3D shows the overview."); }
    }
    this.r3Button();
  },
  /** The help under the picture. It names the button that saves, which has another name in a proposal and in a house with proposals. */
  r3Help(t) { return this._prop ? say(t).replace(say("Save the drawing"), this._prop.saveText(this)) : say(t); },
  r3Button() {
    const r = this.r3, view = r.cv.closest(".r3vy"), b = view.querySelector('[data-r3="indoor"]'), hj = view.querySelector("#r3hj"), i = r.indoor;
    if (b) b.textContent = i ? "Back to the overview" : "See from inside";
    if (hj) hj.textContent = i ? say(touchOnly() ? "You are in {a} at eye level. Drag to look around, pinch to zoom." : "You are in {a} at eye level. Drag or use the arrow keys to look around, + and − to zoom, 0 to face forward and Esc for the overview.", { a: i.nameLabel }) : this.krMode === "plot" && this.r3Option().plot ? this.r3Help(PLOT_HJ) : this.r3Help(HJ);
    if (i) r.cv.setAttribute("aria-label", say("3D from inside {a} at eye level", { a: i.nameLabel }));
  },
  r3Inside() {
    const r = this.r3; if (!r) return;
    if (r.indoor) { r.indoor = null; this.r3Build(); this.r3Draw(); this.notify("Back to the overview."); return; }
    const v = this.selected, storey = this.storey || 0, x = v && v.type === "room" && this.plan.room.find((q) => q.id === v.id && (q.storey || 0) === storey);
    if (!x) { this.notify("Select a room first – tap it in the drawing or in 3D – and then choose See from inside."); return; }
    r.indoor = { id: x.id, az: r.az, el: 0, fov: 70 };
    cancelAnimationFrame(r.raf); this.r3Build(); this.r3Draw();
    this.notify(say(touchOnly() ? "You are in {a}. Drag to look around." : "You are in {a}. Drag or use the arrow keys to look around. Esc takes you back to the overview.", { a: r.indoor.nameLabel }));
  },
  /** What is chosen on the plot, when that is what is being drawn. */
  r3Picked() { const v = this.krMode === "plot" && this.tools === "tchoose" && this.plotPick; return v ? { kind: v.kind, id: v.id } : null; },
  /** The drawn plot, as it will be in the finished house (draw3d-plot.js). Until that file is here, level ground round the house. */
  r3Plot(box) {
    const again = () => { if (this.r3 && this.r3on) { this.r3Build(); this.r3Draw(); } };
    if (this.plotLib) try { this.plotLib.yardReady(this.plan, again); return this.plotLib.putPlot(this.r3, this.plan, this.r3Picked()); } catch (e) { console.error("The plot is not shown in 3D: " + (e && e.message)); }
    else this.plotLoad ||= import("./draw3d-plot.js").then((t) => { this.plotLib = t; again(); }, () => { this.plotLoad = null; });
    const st = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), K = 8;
    const me = drawer(new THREE.BoxGeometry(st.x + 2 * K, 0.1, st.z + 2 * K), this.r3.mat.mark, c.x, box.min.y - 0.06, c.z, 0);
    me.userData.v = null; this.r3.group.add(me); return true;
  },
  r3Roof(wallList, room, storey, box) {

    const pl = this.plan, g = this.r3.group, m = this.r3.mat, type = pl.roof, own = pl.wallList.length ? roundView(normPlan(pl)) : null, alla = own?.round ? own.wallList : pl.wallList;
    const byBody = !!own && planParts(own).roof;
    if (!alla.length || (type === "none" && !byBody)) return false;
    const peakV = Math.max(...alla.map((w) => w.storey || 0));
    let n = 0; const level0 = (x) => x.storey || 0, tops = topsOf(own), upWalls = own.wallList.filter((w) => tops.up(w));   // a gable that is drawn as a wall, with its windows, is not drawn once more
    const add = (geo, mt) => { const me = new THREE.Mesh(geo, mt); me.userData.v = null; g.add(me); box.expandByObject(me); n++; };
    for (const x of room) {
      if (!x.p || x.p.length < 3 || x.type === "balcony") continue;
      const mine = own.room.find((q) => q.id === x.id), k = bodyOf(own, x); if (!mine) continue;
      const lid = level0(x) <= storey && leaningLid(own, mine, 0.2); if (lid && (byBody ? bodyOf(own, x).roof.form : type) === "flat") { const geo = shapeOf(lid); geo.translate(0, floorOf(k, level0(x)), 0); add(geo, m.roof); continue; }
      const form = byBody ? bodyOf(own, x).roof.form : type, up = byBody && form === "flat" && bodyOf(own, x).roof.up || 0.2;
      for (const { storey: xv, rings } of openAbove(own, mine)) {
        if (xv > storey || !(form === "flat" || xv < peakV)) continue;
        for (const R of rings) {
          const geo = new THREE.ExtrudeGeometry(new THREE.Shape(R.map(([px, pz]) => new THREE.Vector2(px, -pz))), { depth: up, bevelEnabled: false });
          geo.rotateX(-Math.PI / 2); geo.translate(0, floorOf(k, xv) + ceilingOf(k, xv), 0); add(geo, m.roof);
        }
      }
    }
    if (byBody && peakV <= storey) {
      if (!this.roofLib) import("./planbuild-roof.js").then((t) => { this.roofLib = t; if (this.r3) { this.r3Build(true); this.r3Draw(); } });
      else for (const s of bodyRoofs(this.roofLib, own)) if (!(s.gable && inWall(s.p, upWalls))) add(shapeOf(s), s.gable ? m.gable : m.roof);
    }
    if (!byBody && type === "gableRoof" && peakV <= storey) {
      const VW = alla.filter((w) => (w.storey || 0) === peakV), TH = floorOf(own.bodyList[0], peakV) + ceilingOf(own.bodyList[0], peakV), hv = Math.max(...VW.map((w) => w.t)) / 2, P = VW.flatMap((w) => [w.a, w.b]);
      const X0 = Math.min(...P.map((q) => q[0])) - hv, X1 = Math.max(...P.map((q) => q[0])) + hv, Z0 = Math.min(...P.map((q) => q[1])) - hv, Z1 = Math.max(...P.map((q) => q[1])) + hv;
      const lx = pl.ridge === "x" || (pl.ridge !== "z" && X1 - X0 >= Z1 - Z0);
      const [A0, A1, B0, B1] = lx ? [X0, X1, Z0, Z1] : [Z0, Z1, X0, X1], Bm = (B0 + B1) / 2, tn = Math.tan((pl.roofPitch || 27) * Math.PI / 180), U = 0.3, TJ = 0.18;
      const yR = TH + (Bm - B0) * tn, yE = TH - U * tn, C = (a, y, b) => (lx ? [a, y, b] : [b, y, a]);
      for (const [out, inn] of [[B0 - U, Bm], [B1 + U, Bm]]) {
        const upper = [C(A0 - U, yE, out), C(A1 + U, yE, out), C(A1 + U, yR, inn), C(A0 - U, yR, inn)];
        add(body([...upper, ...upper.map((q) => [q[0], q[1] - TJ, q[2]])]), m.roof);
      }
      for (const [a, a2] of [[A0, A0 + 2 * hv], [A1, A1 - 2 * hv]]) {
        const tri = (x) => [C(x, TH, B0), C(x, TH, B1), C(x, yR - TJ, Bm)];
        if (!inWall([...tri(a), ...tri(a2)].flat(), upWalls)) add(body([...tri(a), ...tri(a2)]), m.gable);
      }
    }
    return n > 0;
  },
  r3Draw() {
    const r = this.r3; if (!r || !r.cv.isConnected) return;
    const b = r.cv.getBoundingClientRect(); if (!b.width || !b.height) return;
    const d = Math.min(window.devicePixelRatio || 1, 2);
    if (r.cv.width !== Math.round(b.width * d) || r.cv.height !== Math.round(b.height * d)) { r.clean.setPixelRatio(d); r.clean.setSize(b.width, b.height, false); }
    const i = r.indoor && r.indoor.pos;
    r.cctv.fov = i ? r.indoor.fov : 40; r.cctv.aspect = b.width / b.height; r.cctv.updateProjectionMatrix();
    if (i) {
      const ce = Math.cos(r.indoor.el);
      r.cctv.position.copy(i); r.cctv.lookAt(i.x - ce * Math.sin(r.indoor.az), i.y + Math.sin(r.indoor.el), i.z - ce * Math.cos(r.indoor.az));
      r.clean.render(r.sc, r.cctv); return;
    }
    const ce = Math.cos(r.el);
    r.cctv.position.set(r.middle.x + r.dist * ce * Math.sin(r.az), r.middle.y + r.dist * Math.sin(r.el), r.middle.z + r.dist * ce * Math.cos(r.az));
    r.cctv.lookAt(r.middle);
    r.clean.render(r.sc, r.cctv);
  },
  r3Choose(px, py) {
    const r = this.r3, b = r.cv.getBoundingClientRect(), rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(((px - b.left) / b.width) * 2 - 1, -((py - b.top) / b.height) * 2 + 1), r.cctv);
    const seen = rc.intersectObjects(r.group.children, false);
    if (this.krMode === "plot") {   // here the house is only looked at: a tap is for what is on the plot
      const q = seen[0]?.object.userData.plot; this.tools = "tchoose"; this.plotPick = q ? { ...q } : null; this.updTools(); this.drawSide(); this.draw(); this._plot?.tellPicked(this); return;
    }
    const h = seen.find((x) => x.object.userData.v), t = h ? { ...h.object.userData.v } : null;
    this.selected = t; if (t) { this.tools = "choose"; this.updTools(); }
    this.drawSide(); this.draw(); this.modeKey(this.pickedText(t), true);
  },

  r3Listen() {
    const r = this.r3, cv = r.cv; let drag = null;
    const turn = (daz, part, pull) => {
      const i = r.indoor;
      if (i) { i.az += pull ? -daz : daz; i.el = Math.min(1.2, Math.max(-1.2, i.el + part)); }
      else { r.az += daz; r.el = Math.min(MAX_EL, Math.max(MIN_EL, r.el + part)); }
      this.r3Draw();
    };
    const zoom = (f) => { if (r.indoor) r.indoor.fov = Math.min(90, Math.max(30, r.indoor.fov * f)); else r.dist = Math.min(150, Math.max(2, r.dist * f)); this.r3Draw(); };
    const whole = () => { r.az = -0.7; r.el = 0.75; r.auto = true; this.r3Build(); this.r3Draw(); };
    r.zoom = (f) => (f ? zoom(1 / f) : r.indoor ? this.r3Inside() : whole());
    cv.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }; cv.setPointerCapture(e.pointerId); cv.style.cursor = "grabbing"; });
    cv.addEventListener("pointermove", (e) => { if (!drag) return; turn(-(e.clientX - drag.x) * 0.008, (e.clientY - drag.y) * 0.006, true); drag = { ...drag, x: e.clientX, y: e.clientY }; });
    const release = (e) => {
      const d = drag; drag = null; cv.style.cursor = "";
      if (d && e.type === "pointerup" && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6 && performance.now() - d.t < 600) this.r3Choose(e.clientX, e.clientY);
    };
    cv.addEventListener("pointerup", release); cv.addEventListener("pointercancel", release);
    cv.addEventListener("wheel", (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12); }, { passive: false });
    cv.addEventListener("keydown", (e) => {
      const k = e.key, st = e.shiftKey ? 0.05 : 0.2;
      if (k === "ArrowLeft") turn(st, 0); else if (k === "ArrowRight") turn(-st, 0);
      else if (k === "ArrowUp") turn(0, st / 2); else if (k === "ArrowDown") turn(0, -st / 2);
      else if (k === "+" || k === "=") zoom(1 / 1.2); else if (k === "-") zoom(1.2);
      else if (r.indoor && (k === "0" || k === "Home")) { r.indoor.el = 0; r.indoor.fov = 70; this.r3Draw(); }
      else if (r.indoor && k === "Escape") this.r3Inside();
      else if (k === "0" || k === "Home") whole();
      else return;
      e.preventDefault(); e.stopPropagation();
    });
  },
};
