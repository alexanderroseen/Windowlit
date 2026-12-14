// FX-g (ägaren 2026-12-14): alla växter syns alltid, inte bara med lagret Växter. Utan lagret ritas de som EN sammanslagen mesh per
// material (några få ritanrop, inga skuggor, inget att trycka på); lagret lägger till namn, info, ringar och flytt. Även lägsta nivån (telefon) – ägaren 2026-12-14: de syntes inte där.
// Undantagna: träden i hus.json alltid (egna modeller) och modellens egna träd (trad[].vaxt). Metoder på kortets klass (this = kortet).
import { THREE } from "../oversikt.js";
import { vaxtModell } from "../vaxt3d.js";
export function beroenden() {}

function slaIhop(delar) {   // [geometry, matrix] -> en geometri (position och normal räcker: materialen har inga texturer)
  const geos = delar.map(([g, m]) => { const c = (g.index ? g.toNonIndexed() : g.clone()); c.applyMatrix4(m); return c; });
  const n = geos.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let i = 0;
  for (const g of geos) { pos.set(g.attributes.position.array, i); nor.set(g.attributes.normal.array, i); i += g.attributes.position.array.length; g.dispose(); }
  const ut = new THREE.BufferGeometry();
  ut.setAttribute("position", new THREE.BufferAttribute(pos, 3)); ut.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return ut;
}

class VaxtStatik {
  _statikSlapp() {
    const g = this._statik; if (!g) return;
    this._statik = null; this._scen && this._scen.remove(g); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  }
  _statikBygg() {
    this._statikSlapp();
    const reg = this._alltidReg;
    if (!this._scen || !reg) return;
    const pos = this._vaxtPos || this._alltidPos || {}, g0 = (this._data.mark && this._data.mark.niva) || 0;
    const bort = new Set([...Object.keys(this._data.alltid || {}), ...(this._data.trad || []).map((t) => t.vaxt).filter(Boolean)]);
    const nu = this._arstidDatum(), cache = this._vaxtCache || (this._vaxtCache = {}), perMat = new Map();
    for (const v of reg.vaxter) {
      const p = v.id in pos ? pos[v.id] : v.gissning;
      if (!p || bort.has(v.id)) continue;
      const del = vaxtModell(THREE, v, { ar: nu.getFullYear(), manad: nu.getMonth() + 1, cache });
      del.position.set(p[0], g0, p[1]); del.rotation.y = (this._vridAv("vaxt", v.id) * Math.PI) / 180; del.updateMatrixWorld(true);
      del.traverse((o) => { if (o.isMesh && o.material.opacity !== 0) (perMat.get(o.material) || perMat.set(o.material, []).get(o.material)).push([o.geometry, o.matrixWorld.clone()]); });
    }
    for (const [k, m] of Object.entries(cache)) if (!k.startsWith("g_") && !m.userData.reg) { m.userData.reg = true; this._allaMat.push(m); }
    const grupp = new THREE.Group(); grupp.name = "vaxter-statik";
    for (const [mat, delar] of perMat) { const me = new THREE.Mesh(slaIhop(delar), mat); me.castShadow = false; me.raycast = () => {}; grupp.add(me); }
    grupp.visible = !this._vaxtPa;
    this._statik = grupp; this._scen.add(grupp);
    this._tillamp();
  }
}
export { VaxtStatik as Metoder };
