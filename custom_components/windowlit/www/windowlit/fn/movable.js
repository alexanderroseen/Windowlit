
import { linked, syncItem } from "./inred-ha.js";
import { kindOf, workOf } from "./item-state.js";
export default {
  start(c) { this.k = c.card; },
  update() {
    const k = this.k; let a, thing, glb;
    for (const [id, raw] of Object.entries({...k._data?.planItems,...k._fmStorage})) {
      const f = linked(raw);
      if (f.ent && syncItem(k,id,f)) a = true;
      glb ||= f.glb;
      if (f.ent && (kindOf(f.type) || workOf(f.type) || /^(wasteBin|grill|pool|mowZone)$/.test(f.type))) { thing = 1; continue; }
      const lock = /^lock\./.test(f.ent), x = /^(lock|cover)\./.test(f.ent) && k._stat(f.ent), p = x && x.attributes.current_position;
      if (!f.ent) continue;
      const v = lock ? +(!!x && x.state === "locked") : !x ? 0 : p != null ? Math.min(1, p / 100) : +(x.state === "open"), vr = (f.aimDir || 0) * 0.0174533, str = f.m[0] * 0.0045;
      for (const m of (k._meshPerName || {})[id] || []) {
        const q = m.userData.r; if (!q || m.userData.v === v) continue;
        m.userData.v = v; a = true;
        if (q === "q1") m.visible = !!v; else if (q === "p2") m.position.set(-Math.cos(vr) * str * v, 0, Math.sin(vr) * str * v);
      }
    }
    if (glb || thing) import("./movable-thing.js").then((m) => m.update(k, glb));
    if (a) k._drawNow();
  },
};
