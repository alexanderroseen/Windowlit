

import { THREE } from "../overview.js";
import { say } from "./lang.js";
import { kindBefore, kindsNow, only, validTurn } from "./saved-parts.js";

const KEY = "sg_vrid", SORTER = ["plantItem", "zb", "network"], norm = (g) => ((Math.round(g) % 360) + 360) % 360;
export function dependencies() {}

class Turn {
  _turnable(type, id) {
    if (!SORTER.includes(type) || id === "test") return false;
    return type !== "plantItem" || !(this._data.tree || []).some((t) => t.plantItem === id);
  }
  _turnOf(type, id) { return (this._turnChoice || {})[`${type}:${id}`] || 0; }
  _turnMeshes(type, id) {
    const m = type === "plantItem" ? [this._plantMesh && this._plantMesh.get(id), this._alwaysMesh && this._alwaysMesh[id]] : type === "zb" ? [this._zbMesh && this._zbMesh.get(id)] : [this._networkLayer && this._networkLayer.mesh && this._networkLayer.mesh.get(id)];
    return m.filter(Boolean);
  }
  _turnShow(type, id) {
    const g = this._turnOf(type, id);
    for (const m of this._turnMeshes(type, id)) {
      m.rotation.y = (g * Math.PI) / 180;
      if (type !== "network") continue;
      let arrow = m.userData.arrow;
      if (!arrow && g) {
        arrow = m.userData.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 3), new THREE.MeshBasicMaterial({ color: 0xefe4d0, depthTest: false, toneMapped: false }));
        arrow.rotation.x = Math.PI / 2; arrow.position.z = 0.34; arrow.renderOrder = 24; m.add(arrow);
      }
      if (arrow) arrow.visible = !!g;
    }
    if (type === "plantItem") this._plantStrings?.move();
  }
  _turnAssign(type, id, degrees) {
    const v = (this._turnChoice ||= {}), k = `${type}:${id}`;
    if (norm(degrees)) v[k] = norm(degrees); else delete v[k];
    this._turnShow(type, id); this._drawNow();
  }
  async _turnSave(type, id) {
    const k = `${type}:${id}`, g = this._turnOf(type, id);
    try { await this._others(KEY, (v) => { delete v[kindBefore(k)]; if (g) v[k] = g; else delete v[k]; }); return true; } catch (e) { return false; }
  }
  _turnStepBy(type, id, degrees) {
    this._undoStep(type, id, "Rotated");
    this._turnAssign(type, id, this._turnOf(type, id) + degrees);
    this._finSaid(say("Angle {a}°.", { a: this._turnOf(type, id) }));
    this._saverLater(type + "turn", id, async () => this._finSaid((await this._turnSave(type, id)) ? "Saved." : "Could not save. Try again."), 700);
  }
  async _turnApply() {
    if (!this._hass) return;
    try { const v = await this._readOut(KEY); if (!this._dragOngoing()) this._turnChoice = only(kindsNow(v), validTurn); } catch (e) { return; }
    for (const k of Object.keys(this._turnChoice || {})) { const i = k.indexOf(":"); this._turnShow(k.slice(0, i), k.slice(i + 1)); }
    this._drawNow();
  }
}
export { Turn as Methods };
