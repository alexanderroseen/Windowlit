









import { THREE } from "../overview.js";
import { binKey, showMarker, hideMarker } from "./bin-markers.js";

const ON = new Set(["on", "open", "heat", "heating", "true"]);
const COLOR = { glow: 0xff6a1a, warm: 0xe0412b, cold: 0x2f7fe0 };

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
    if (l === "open") return this.turn(ms, r);
    if (l === "waste") return this.mark(n, ms);
    for (const m of ms) this.tone(m, COLOR[l], l === "glow" ? 1.4 : 0.55);
  }


  mark(n, ms) {
    const P = this.k._meshPerName, key = binKey(n), box = new THREE.Box3();
    const whole = key === n ? ms : Object.keys(P).filter((d) => d.startsWith("sopkarl_" + key + "_")).flatMap((d) => P[d]);
    for (const m of whole) box.expandByObject(m);
    showMarker(this.k, key, "live:" + n, box);
  }

  save(m) { if (!this.orig.has(m)) this.orig.set(m, { pos: m.position.clone(), quat: m.quaternion.clone(), mat: m.material }); return this.orig.get(m); }

  restore(m) {
    const o = this.orig.get(m); if (!o) return;
    m.position.copy(o.pos); m.quaternion.copy(o.quat);
    if (m.material !== o.mat) { for (const x of [].concat(m.material)) x.dispose(); m.material = o.mat; }
    this.orig.delete(m);
  }


  turn(ms, r) {
    const box = new THREE.Box3(), b = new THREE.Box3();
    for (const m of ms) { if (!m.geometry) continue; m.geometry.boundingBox || m.geometry.computeBoundingBox(); m.updateMatrix(); box.union(b.copy(m.geometry.boundingBox).applyMatrix4(m.matrix)); }
    if (box.isEmpty()) return;
    const g = r.hingeHw || "left", angle = THREE.MathUtils.degToRad(r.angle != null ? +r.angle : 70);
    const p = new THREE.Vector3(g === "right" ? box.max.x : box.min.x, box.min.y, g === "down" ? box.max.z : box.min.z);
    const q = new THREE.Quaternion().setFromAxisAngle(g === "down" ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), g === "right" ? -angle : angle);
    for (const m of ms) { this.save(m); m.position.sub(p).applyQuaternion(q).add(p); m.quaternion.premultiply(q); }
  }


  tone(m, colour, strength) {
    const o = this.save(m);
    m.material = [].concat(o.mat).map((x) => { const c = x.clone(); if (c.emissive) { c.emissive.setHex(colour); c.emissiveIntensity = strength; } else if (c.color) c.color.setHex(colour); return c; });
    if (!Array.isArray(o.mat)) m.material = m.material[0];
  }

  stop() { for (const n of Object.keys(this.modeKey)) hideMarker(this.k, binKey(n), "live:" + n); for (const m of [...this.orig.keys()]) this.restore(m); this.modeKey = {}; if (this.k && this.k._scen) this.k._drawNow(); this.k = null; }
}
export default Live;
