// FX-c: vrid allt. Växter, Zigbee- och nätenheter har en egen vinkel (grader) i lagringen sg_vrid = { "<typ>:<id>": grader },
// bredvid positionerna så att 2D-kartorna och gamla lägen är oförändrade. Sensorer och lampor har sin vinkel kvar där de var.
// Metoder på kortets klass (this = kortet).
import { THREE } from "../oversikt.js";

const KEY = "sg_vrid", SORTER = ["plantItem", "zb", "network"], norm = (g) => ((Math.round(g) % 360) + 360) % 360;
export function dependencies() {}

class Turn {
  _turnable(type, id) {   // modellens egna träd har fast form, provets nätpunkt har ingen riktning
    if (!SORTER.includes(type) || id === "test") return false;
    return type !== "plantItem" || !(this._data.tree || []).some((t) => t.plantItem === id);
  }
  _turnOf(type, id) { return (this._turnChoice || {})[`${type}:${id}`] || 0; }
  _turnMeshes(type, id) {
    const m = type === "plantItem" ? [this._plantMesh && this._plantMesh.get(id), this._alwaysMesh && this._alwaysMesh[id]] : type === "zb" ? [this._zbMesh && this._zbMesh.get(id)] : [this._networkLayer && this._networkLayer.mesh && this._networkLayer.mesh.get(id)];
    return m.filter(Boolean);
  }
  _turnShow(type, id) {   // vinkeln i bilden
    const g = this._turnOf(type, id);
    for (const m of this._turnMeshes(type, id)) {
      m.rotation.y = (g * Math.PI) / 180;
      if (type !== "network") continue;   // nätets ikoner vänder sig alltid mot kameran: en pil visar riktningen
      let arrow = m.userData.arrow;
      if (!arrow && g) {
        arrow = m.userData.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 3), new THREE.MeshBasicMaterial({ color: 0x41bdf5, depthTest: false, toneMapped: false }));
        arrow.rotation.x = Math.PI / 2; arrow.position.z = 0.34; arrow.renderOrder = 24; m.add(arrow);
      }
      if (arrow) arrow.visible = !!g;
    }
  }
  _turnAssign(type, id, degrees) {   // bara i bilden; _vridSpara skriver
    const v = (this._turnChoice ||= {}), k = `${type}:${id}`;
    if (norm(degrees)) v[k] = norm(degrees); else delete v[k];
    this._turnShow(type, id); this._drawNow();
  }
  async _turnSave(type, id) {
    const k = `${type}:${id}`, g = this._turnOf(type, id);
    try { await this._others(KEY, (v) => { if (g) v[k] = g; else delete v[k]; }); return true; } catch (e) { return false; }
  }
  _turnStepBy(type, id, degrees) {   // knapparna och R: visa direkt, spara strax efter
    this._undoStep(type, id, "Vred");
    this._turnAssign(type, id, this._turnOf(type, id) + degrees);
    this._finSaid(`Vinkel ${this._turnOf(type, id)}°.`);
    this._saverLater(type + "turn", id, async () => this._finSaid((await this._turnSave(type, id)) ? "Sparat." : "Kunde inte spara. Försök igen."), 700);
  }
  async _turnApply() {   // efter att växterna, Zigbee eller nätet byggts om
    if (!this._hass) return;
    try { const v = await this._readOut(KEY); if (!this._dragOngoing()) this._turnChoice = { ...(v || {}) }; } catch (e) { return; }
    for (const k of Object.keys(this._turnChoice || {})) { const i = k.indexOf(":"); this._turnShow(k.slice(0, i), k.slice(i + 1)); }
    this._drawNow();
  }
}
export { Turn as Methods };   // kortet lägger metoderna på sin klass
