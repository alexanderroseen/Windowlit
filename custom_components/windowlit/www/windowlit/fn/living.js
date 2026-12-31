









import { THREE } from "../overview.js";
import { kindOf } from "./item-state.js";
import { asDrawn, buildObject, onFloor } from "./kit.js";
import { geometry } from "./seasonal-items.js";
import { binKey, showMarker, hideMarker } from "./bin-markers.js";

const ON = new Set(["on", "open", "heat", "heating", "true"]);
const COLOR = { glow: 0xff6a1a, warm: 0xe0412b, cold: 0x2f7fe0 };

/** Turns a door or a hatch out from its hinge. side: where the hinge is, seen from the front: left, right or down, or back for a lid that opens upwards. angle and turn: degrees open, and how the whole thing is turned, in radians. */
export function swing(meshes, { side = "left", angle = 70, turn = 0 } = {}) {
  const own = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), straight = own.clone().invert(), all = new THREE.Box3(), v = new THREE.Vector3();
  let slab = null, most = -1;
  for (const m of meshes) {
    const at = m.geometry?.attributes.position, b = new THREE.Box3(); if (!at) continue; m.updateMatrix();
    for (let i = 0; i < at.count; i++) b.expandByPoint(v.fromBufferAttribute(at, i).applyMatrix4(m.matrix).applyQuaternion(straight));
    const s = b.getSize(v), face = s.x * s.y; all.union(b); if (face > most) { most = face; slab = b; }
  }
  if (!slab || all.isEmpty()) return false;
  // a lid turns a little in from its back edge: then it stays on its box, and does not turn into the wall behind
  // the hinge is at the front of the door itself, not of its handle: then the door never turns into the cabinet
  const p = new THREE.Vector3(side === "right" ? all.max.x : all.min.x, all.min.y, side === "back" ? all.min.z + 1.25 * (all.max.y - all.min.y) : slab.max.z).applyQuaternion(own);
  const q = new THREE.Quaternion().setFromAxisAngle((side === "down" || side === "back" ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).applyQuaternion(own), THREE.MathUtils.degToRad(side === "left" || side === "back" ? -angle : angle));
  for (const m of meshes) { m.position.sub(p).applyQuaternion(q).add(p); m.quaternion.premultiply(q); }
  return true;
}
/** Lets a material shine in a colour. Strength 0 = no light. */
export function shine(material, colour, strength) {
  if (material.emissive) { material.emissive.setHex(colour); material.emissiveIntensity = strength; } else if (material.color && strength) material.color.setHex(colour);
}

const HINGED = /^(left|right|down|back)$/;
/** The doors of a thing from the catalogue: v is 1 when they are open. They swing on the edge they were built with, or on the one that was chosen. */
export function poseDoor(meshes, f, v, edge) {
  const having = (test) => meshes.filter((m) => test.test(m.userData.r || "")), turn = ((f.aimDir || 0) * Math.PI) / 180, door = having(HINGED), side = edge || door[0]?.userData.r, step = f.m[0] * 0.0045 * v;
  for (const m of door) { m.position.set(0, 0, 0); m.quaternion.identity(); }
  if (v && door.length) swing(door, { side, angle: side === "down" ? 80 : 75, turn });
  for (const m of having(/^slide$/)) m.position.set(-Math.cos(turn) * step, 0, Math.sin(turn) * step);
}
/** The same thing with its door open, one shape for each mesh it already has. Null when it is not built from the same parts. */
export function openShapes(k, n, item, count, edge) {
  const f = asDrawn(k._data, n, onFloor(k._data, item)), whole = buildObject(n, f).o.d, parts = buildObject(n, { ...f, ent: "binary_sensor.example_door" }).o.d;
  if (whole.length !== count || parts.some((p) => !whole.some((w) => w.m === p.m))) return null;
  const meshes = parts.map((p) => { const m = new THREE.Mesh(geometry(p)); m.userData.r = p.r; return m; });
  poseDoor(meshes, f, 1, edge);
  return whole.map(({ m: name }) => {
    const at = parts.flatMap((p, i) => { if (p.m !== name) return []; meshes[i].updateMatrix(); return [...meshes[i].geometry.applyMatrix4(meshes[i].matrix).attributes.position.array]; });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.computeVertexNormals(); return g;
  });
}
/** Everything in the catalogue is built in one piece: what glows or gets warm is not its body, which is the largest part. A thing of one colour glows as a whole. */
export function hotParts(meshes) {
  const size = (m) => { const g = m.geometry; if (!g) return 0; if (!g.boundingBox) g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()); return s.x * s.y * s.z; };
  if (meshes.length < 2) return meshes;
  const body = meshes.reduce((a, m) => (size(m) > size(a) ? m : a)); return meshes.filter((m) => m !== body);
}
export class Live {
  constructor(k) { this.k = k; this.orig = new Map(); this.modeKey = {}; }

  update(h, R) {
    const k = this.k; if (!h || !h.states || !k._meshPerName) return;
    let modified = false;
    for (const n of Object.keys(this.modeKey)) if (!(n in R)) { this.assign(n, null, {}); modified = true; }
    for (const [n, r] of Object.entries(R)) {
      const s = r && r.entity && h.states[r.entity], l = s ? this.interpret(r, s) : null;
      if ((this.modeKey[n] || null) === l) continue;
      this.assign(n, l, r); modified = true;
    }
    if (modified) k._drawNow();
  }


  interpret(r, s) {
    const t = r.type || "hatch", v = s.state;
    if (t === "climate") { const a = s.attributes.hvac_action || v; return a === "heating" || a === "heat" ? "warm" : a === "cooling" || a === "cool" ? "cold" : null; }
    if (t === "waste") { const d0 = new Date().setHours(0, 0, 0, 0); for (const [d, x] of Object.entries(s.attributes)) { const n = /^\d{4}-\d\d-\d\d$/.test(d) ? Math.round((new Date(d + "T00:00") - d0) / 864e5) : -1; if (n >= 0 && n <= (r.within != null ? r.within : 1) && String(x).includes(r.matches)) return "waste"; } return null; }
    const turnedOn = r.over != null ? Number(v) > Number(r.over) : ON.has(v);
    return turnedOn ? (t === "glow" ? "glow" : "open") : null;
  }

  assign(n, l, r) {
    const P = this.k._meshPerName, ms = (r.parts || [n]).flatMap((d) => P[d] || []), M = this.ms ||= {};
    hideMarker(this.k, binKey(n), "live:" + n);
    for (const m of M[n] || ms) this.restore(m);
    M[n] = ms;
    if (l) this.modeKey[n] = l; else delete this.modeKey[n];
    if (!l || !ms.length) return;
    const own = this.k._fmStorage?.[n] || this.k._data?.planItems?.[n];
    if (l === "open") return this.turn(ms, r, n, own);
    if (l === "waste") return this.mark(n, ms);
    for (const m of own ? hotParts(ms) : ms) this.tone(m, COLOR[l], l === "glow" ? 1.4 : 0.55);
  }


  mark(n, ms) {
    const P = this.k._meshPerName, key = binKey(n), box = new THREE.Box3();
    const whole = key === n ? ms : Object.keys(P).filter((d) => d.startsWith("sopkarl_" + key + "_")).flatMap((d) => P[d]);
    for (const m of whole) box.expandByObject(m);
    showMarker(this.k, key, "live:" + n, box);
  }

  save(m) { if (!this.orig.has(m)) this.orig.set(m, { pos: m.position.clone(), quat: m.quaternion.clone(), mat: m.material, geo: m.geometry }); return this.orig.get(m); }

  restore(m) {
    const o = this.orig.get(m); if (!o) return;
    m.position.copy(o.pos); m.quaternion.copy(o.quat);
    if (m.material !== o.mat) { for (const x of [].concat(m.material)) x.dispose(); m.material = o.mat; }
    if (m.geometry !== o.geo) { m.geometry.dispose(); m.geometry = o.geo; }
    this.orig.delete(m);
  }


  turn(ms, r, n, own) {
    for (const m of ms) this.save(m);
    const shapes = own && !own.ent && !own.entity && kindOf(own.type) === "door" && openShapes(this.k, n, own, ms.length, r.hingeHw);
    if (shapes) return ms.forEach((m, i) => { m.geometry = shapes[i]; });   // only the door of the fridge opens, not the whole fridge
    swing(ms, { side: r.hingeHw || "left", angle: r.angle != null ? +r.angle : 70 });
  }


  tone(m, colour, strength) {
    const o = this.save(m);
    m.material = [].concat(o.mat).map((x) => { const c = x.clone(); shine(c, colour, strength); return c; });
    if (!Array.isArray(o.mat)) m.material = m.material[0];
  }

  stop() { for (const n of Object.keys(this.modeKey)) hideMarker(this.k, binKey(n), "live:" + n); for (const m of [...this.orig.keys()]) this.restore(m); this.modeKey = {}; if (this.k && this.k._scen) this.k._drawNow(); this.k = null; }
}
export default Live;
