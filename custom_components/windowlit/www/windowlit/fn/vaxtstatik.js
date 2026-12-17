// FX-g (ägaren 2026-12-14): alla växter syns alltid, inte bara med lagret Växter. Utan lagret ritas de som EN sammanslagen mesh per
// material (några få ritanrop, inga skuggor, inget att trycka på); lagret lägger till namn, info, ringar och flytt. Även lägsta nivån (telefon) – ägaren 2026-12-14: de syntes inte där.
// Undantagna: träden i hus.json alltid (egna modeller) och modellens egna träd (trad[].vaxt). Metoder på kortets klass (this = kortet).
import { THREE } from "../oversikt.js";
import { plantModelRef } from "../vaxt3d.js";
export function dependencies() {}

function strikeTogether(parts) {   // [geometry, matrix] -> en geometri (position och normal räcker: materialen har inga texturer)
  const geos = parts.map(([g, m]) => { const c = (g.index ? g.toNonIndexed() : g.clone()); c.applyMatrix4(m); return c; });
  const n = geos.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let i = 0;
  for (const g of geos) { pos.set(g.attributes.position.array, i); nor.set(g.attributes.normal.array, i); i += g.attributes.position.array.length; g.dispose(); }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return out;
}

class PlantStatics {
  _staticsRelease() {
    const g = this._statics; if (!g) return;
    this._statics = null; this._scen && this._scen.remove(g); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  }
  _staticsBuild() {
    this._staticsRelease();
    const reg = this._alwaysReg;
    if (!this._scen || (!reg && !(this._data.beds || []).length)) return;
    const pos = this._plantPos || this._alwaysPos || {}, g0 = (this._data.mark && this._data.mark.level) || 0;
    const away = new Set([...Object.keys(this._data.always || {}), ...(this._data.tree || []).map((t) => t.plantItem).filter(Boolean)]);
    const now = this._seasonDate(), cache = this._plantCache || (this._plantCache = {}), perMat = new Map();
    for (const v of reg ? reg.plants : []) {
      const p = v.id in pos ? pos[v.id] : v.guess;
      if (!p || away.has(v.id)) continue;
      const part = plantModelRef(THREE, v, { isIt: now.getFullYear(), month: now.getMonth() + 1, cache });
      part.position.set(p[0], g0, p[1]); part.rotation.y = (this._turnOf("plantItem", v.id) * Math.PI) / 180; part.updateMatrixWorld(true);
      part.traverse((o) => { if (o.isMesh && o.material.opacity !== 0) (perMat.get(o.material) || perMat.set(o.material, []).get(o.material)).push([o.geometry, o.matrixWorld.clone()]); });
    }
    for (const b of this._data.beds || []) for (const q of b.plants) {   // HB-3: rabattens växter (ritat hus), samma modeller som registrets
      const part = plantModelRef(THREE, q.v, { isIt: now.getFullYear(), month: now.getMonth() + 1, cache });
      part.position.set(q.x, q.y, q.z); part.updateMatrixWorld(true);
      part.traverse((o) => { if (o.isMesh && o.material.opacity !== 0) (perMat.get(o.material) || perMat.set(o.material, []).get(o.material)).push([o.geometry, o.matrixWorld.clone()]); });
    }
    for (const [k, m] of Object.entries(cache)) if (!k.startsWith("g_") && !m.userData.reg) { m.userData.reg = true; this._allMat.push(m); }
    const group = new THREE.Group(); group.name = "vaxter-statik";
    for (const [mat, parts] of perMat) { const me = new THREE.Mesh(strikeTogether(parts), mat); me.castShadow = false; me.raycast = () => {}; group.add(me); }
    group.visible = !this._plantOn;
    this._statics = group; this._scen.add(group);
    this._apply();
  }
}
export { PlantStatics as Methods };
