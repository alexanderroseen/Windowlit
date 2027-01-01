// What stands open: a red pane and a sign. A window also gets its sash, which swings with the glass. The sash is there only while the window is open or on its way,
// so a closed one looks as it always has, and the house itself is not built again.
import { THREE, heedSign, textSign } from "../overview.js";
import { homeNow } from "./lang.js";
import { openWord } from "./text.js";

const COLOR = 0xff7d5c, FRAME = "#ff7d5c", SASH = "#f4f4f0", WIDE = 0.046, UP = new THREE.Vector3(0, 1, 0);

/** The outline of the glass inside a sash: every side of P moved in by the width of the sash, as far as there is room for it. */
function inside(P) {
  const n = P.length, next = (i) => P[(i + 1) % n], area = P.reduce((t, [x, y], i) => t + x * next(i)[1] - next(i)[0] * y, 0) / 2, turn = Math.sign(area) || 1, L = P.map(([x, y], i) => Math.hypot(next(i)[0] - x, next(i)[1] - y) || 1);
  const w = Math.min(WIDE, Math.abs(area) / L.reduce((t, x) => t + x, 0)), into = P.map(([x, y], i) => [-turn * (next(i)[1] - y) / L[i], turn * (next(i)[0] - x) / L[i]]);
  return P.map(([x, y], i) => { const a = into[(i + n - 1) % n], b = into[i], f = w / Math.max(0.15, 1 + a[0] * b[0] + a[1] * b[1]); return [x + (a[0] + b[0]) * f, y + (a[1] + b[1]) * f]; });
}
/** A flat piece with the outline P and perhaps a hole in it, 6 cm deep, in the middle of the wall. */
function slab(P, hole) {
  const path = (Q) => Q.map(([x, y]) => new THREE.Vector2(x, y)), shape = new THREE.Shape(path(P)); if (hole) shape.holes.push(new THREE.Path(path(hole)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }); g.translate(0, 0, -0.03); return g;
}

/** What a window that swings is made of, whichever way it hangs: { P: its outline [along the wall, up], place: where that is in its pivot, c: the colour of its sash or null when it has one
 *  of its own }. In metres. Null for doors: the red pane of a door marks the doorway. */
export function windowOf(k, o) {
  const hung = [o.pivot, ...(o.more || [])].flatMap((p) => p.children), row = ((k._data && k._data.openings) || []).find((q) => q.ent === o.ent && (q.object || []).includes(o.pivot.children[0]?.name)); if (!row || row.door || !row.hingeSide || row.hingeSide === "slide") return null;
  const L = row.led, u = L ? new THREE.Vector3(L.u[0], 0, L.u[1]).normalize() : row.axisLine === "z" ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0), n = u.clone().cross(UP);
  const from = new THREE.Vector3(L ? L.p[0] : 0, 0, L ? L.p[1] : 0).sub(o.home), meshes = hung.filter((m) => m.isMesh && m.name !== "window_sash"), panes = meshes.filter((m) => [].concat(m.material).some((t) => t.transparent)), v = new THREE.Vector3();
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const m of panes.length ? panes : meshes) { const p = m.geometry.attributes.position; m.updateMatrix(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix).sub(from); [v.dot(u), v.y, v.dot(n)].forEach((x, a) => { lo[a] = Math.min(lo[a], x); hi[a] = Math.max(hi[a], x); }); } }
  if (!(hi[0] - lo[0] > 0.05 && hi[1] - lo[1] > 0.05)) return null;
  const S = row.sash || (!L && panes.length === meshes.length ? {} : null), place = new THREE.Matrix4().makeBasis(u, UP, n).setPosition(from.addScaledVector(n, (lo[2] + hi[2]) / 2));
  return { P: (S && S.form) || [[lo[0], lo[1]], [hi[0], lo[1]], [hi[0], hi[1]], [lo[0], hi[1]]], place, c: S && (S.c || SASH) };
}

export class IsOpenSurfaces {
  constructor(k) { this.k = k; this.surfaces = new Map(); this.boxes = new Map(); this.sashes = new Map(); }

  box(o) {
    if (this.boxes.has(o)) return this.boxes.get(o);
    const q = o.pivot.quaternion.clone(); o.pivot.quaternion.identity(); o.pivot.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o.pivot);
    o.pivot.quaternion.copy(q); o.pivot.updateMatrixWorld(true);
    const out = b.isEmpty() ? null : b; this.boxes.set(o, out); return out;
  }
  /** The sash, once for each window. It hangs where the glass hangs, so it turns, and goes away with its floor, without anything being done here. */
  frame(o, w, inner) {
    if (this.sashes.has(o)) return;
    const k = this.k, look = { color: new THREE.Color(w.c), side: THREE.DoubleSide }, m = new THREE.Mesh(slab(w.P, inner), k._real ? k._real.material("frame", look) : new THREE.MeshLambertMaterial(look)); let own = true;
    m.name = "window_sash"; m.matrixAutoUpdate = false; m.matrix.copy(w.place); m.castShadow = !!(k._level && k._level.shadows); m.raycast = () => {};
    Object.defineProperty(m, "visible", { get: () => own && o.k > 0, set: (v) => { own = v; } });
    o.pivot.add(m); this.sashes.set(o, m); k._storeyClip?.sweep();
  }
  /** The red pane of a window: the glass inside the sash. It stays among the other marks, which pictures and plans leave out, and is where the window is in every picture. */
  pane(o, P, place) {
    const m = new THREE.Mesh(slab(P)); m.matrixAutoUpdate = false; m.frustumCulled = false;
    m.updateMatrixWorld = m.updateWorldMatrix = () => { o.pivot.updateWorldMatrix(true, false); m.matrixWorld.multiplyMatrices(o.pivot.matrixWorld, place); };
    return m;
  }
  update(h) {
    const k = this.k; if (!h || !h.states || !k._scen || !k._opening) return;
    const turnedOn = k.getAttribute("data-design") === "2", openUp = new Set();
    if (turnedOn) for (const o of k._opening) { const s = o.ent && h.states[o.ent]; if (s && s.state === "on" && !o.tellsOpen) openUp.add(o); }
    const sig = [...openUp].map((o) => o.ent).sort().join(",");
    if (sig === this.sig) return; this.sig = sig;
    if (!this.grp) { this.grp = new THREE.Group(); this.grp.name = "oppet_ytor"; k._scen.add(this.grp); }
    for (const [o, y] of this.surfaces) if (!openUp.has(o)) { this.take(y); this.surfaces.delete(o); }
    for (const o of openUp) {
      if (this.surfaces.has(o)) continue;
      const b = this.box(o); if (!b) continue;
      const st = b.getSize(new THREE.Vector3()), middle = b.getCenter(new THREE.Vector3()), w = windowOf(k, o); let m;
      if (w) {
        const inner = w.c ? inside(w.P) : w.P;
        if (w.c) this.frame(o, w, inner);
        m = this.pane(o, inner, w.place);
      } else {
        const thin = st.x < st.z ? "x" : "z"; st[thin] = Math.max(st[thin], 0.06);
        m = new THREE.Mesh(new THREE.BoxGeometry(st.x, st.y, st.z)); m.position.copy(middle);
      }
      m.material = new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false }); m.renderOrder = 17; m.raycast = () => {};
      const sk = heedSign(textSign(() => [openWord(homeNow(), h.states[o.ent])], { width: 240, height: 96, scale: 0.9, frame: FRAME }));   // it warns, so the other signs make room for it (sign-room.js)
      sk.position.set(middle.x, b.max.y + 0.35, middle.z); sk.raycast = () => {};
      this.grp.add(m, sk); this.surfaces.set(o, { m, sk });
    }
    k._drawNow();
  }
  take(y) {
    for (const x of [y.m, y.sk]) { if (x.parent) x.parent.remove(x); if (x.material) { if (x.material.map) x.material.map.dispose(); x.material.dispose(); } }
    y.m.geometry.dispose();
  }
  stop() {
    for (const y of this.surfaces.values()) this.take(y);
    for (const m of this.sashes.values()) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    this.surfaces.clear(); this.sashes.clear(); this.sig = null;
    if (this.grp && this.grp.parent) this.grp.parent.remove(this.grp); this.grp = null;
    if (this.k && this.k._scen) this.k._drawNow();
  }
}
