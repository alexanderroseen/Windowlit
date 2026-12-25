

import { THREE } from "../overview.js";
import { footOf, groundUnder, slopes } from "./ground-height.js";
import { diesDown, plantModelRef } from "../plant3d.js";
import { northMonth } from "./home-units.js";
export function dependencies() {}

function strikeTogether(parts) {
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
    const pos = this._plantPos || this._alwaysPos || {};
    const away = new Set([...Object.keys(this._data.always || {}), ...(this._data.tree || []).map((t) => t.plantItem).filter(Boolean)]);
    const now = this._seasonDate(), cache = this._plantCache || (this._plantCache = {}), perMat = new Map();
    const month = northMonth(this._hass, this._data, now.getMonth() + 1), winter = month >= 11 || month <= 4;
    const markers = [];
    for (const v of Array.isArray(reg?.plants) ? reg.plants : []) {
      if (!v?.id) continue;
      const p = v.id in pos ? pos[v.id] : v.guess;
      if (!p || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || away.has(v.id)) continue;
      let g0 = groundUnder(this._data, p[0], p[1]);
      if (winter && diesDown(v)) {
        const radius = 0.25, height = 0.5;
        const disc = cache.g_mulch ??= new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2);
        const stake = cache.g_stake ??= new THREE.CylinderGeometry(0.03, 0.045, 1, 5);
        markers.push([disc, new THREE.Matrix4().makeScale(radius, 1, radius).setPosition(p[0], g0 + 0.03, p[1])],
          [stake, new THREE.Matrix4().makeScale(1, height, 1).setPosition(p[0], g0 + height / 2, p[1])]);
      }
      const part = plantModelRef(THREE, v, { isIt: now.getFullYear(), month, snow: !!this._snow_on, cache });
      if (slopes(this._data)) g0 = groundUnder(this._data, p[0], p[1], footOf(THREE, this._data, part));
      part.position.set(p[0], g0, p[1]); part.rotation.y = (this._turnOf("plantItem", v.id) * Math.PI) / 180; part.updateMatrixWorld(true);
      part.traverse((o) => { if (o.isMesh && o.material.opacity !== 0) (perMat.get(o.material) || perMat.set(o.material, []).get(o.material)).push([o.geometry, o.matrixWorld.clone()]); });
    }
    if (markers.length) {
      const material = cache.mulch ??= new THREE.MeshLambertMaterial({
        color: 0x5a4632, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
      });
      perMat.set(material, markers);
    }
    for (const b of this._data.beds || []) for (const q of b.plants) {
      const part = plantModelRef(THREE, q.v, { isIt: now.getFullYear(), month, snow: !!this._snow_on, cache });
      part.position.set(q.x, q.y, q.z); part.updateMatrixWorld(true);
      part.traverse((o) => { if (o.isMesh && o.material.opacity !== 0) (perMat.get(o.material) || perMat.set(o.material, []).get(o.material)).push([o.geometry, o.matrixWorld.clone()]); });
    }
    for (const [k, m] of Object.entries(cache)) if (!k.startsWith("g_") && !m.userData.reg) { m.userData.reg = true; this._allMat.push(m); }
    const group = new THREE.Group(); group.name = "vaxter-statik";
    for (const [mat, parts] of perMat) { const me = new THREE.Mesh(strikeTogether(parts), mat); me.castShadow = false; me.raycast = () => {}; group.add(me); }
    group.visible = !this._plantOn;
    this._statics = group; this._scen.add(group);
    if (!this._plantOn) this._plantStrings?.rebuild();
    this._apply();
  }
}
export { PlantStatics as Methods };
