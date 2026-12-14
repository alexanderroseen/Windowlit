// FX-c: vrid allt. Växter, Zigbee- och nätenheter har en egen vinkel (grader) i lagringen sg_vrid = { "<typ>:<id>": grader },
// bredvid positionerna så att 2D-kartorna och gamla lägen är oförändrade. Sensorer och lampor har sin vinkel kvar där de var.
// Metoder på kortets klass (this = kortet).
import { THREE } from "../oversikt.js";

const NYCKEL = "sg_vrid", SORTER = ["vaxt", "zb", "nat"], norm = (g) => ((Math.round(g) % 360) + 360) % 360;
export function beroenden() {}

class Vrid {
  _vridbar(typ, id) {   // modellens egna träd har fast form, provets nätpunkt har ingen riktning
    if (!SORTER.includes(typ) || id === "prov") return false;
    return typ !== "vaxt" || !(this._data.trad || []).some((t) => t.vaxt === id);
  }
  _vridAv(typ, id) { return (this._vridVal || {})[`${typ}:${id}`] || 0; }
  _vridMeshar(typ, id) {
    const m = typ === "vaxt" ? [this._vaxtMesh && this._vaxtMesh.get(id), this._alltidMesh && this._alltidMesh[id]] : typ === "zb" ? [this._zbMesh && this._zbMesh.get(id)] : [this._natLager && this._natLager.mesh && this._natLager.mesh.get(id)];
    return m.filter(Boolean);
  }
  _vridVisa(typ, id) {   // vinkeln i bilden
    const g = this._vridAv(typ, id);
    for (const m of this._vridMeshar(typ, id)) {
      m.rotation.y = (g * Math.PI) / 180;
      if (typ !== "nat") continue;   // nätets ikoner vänder sig alltid mot kameran: en pil visar riktningen
      let pil = m.userData.pil;
      if (!pil && g) {
        pil = m.userData.pil = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 3), new THREE.MeshBasicMaterial({ color: 0x41bdf5, depthTest: false, toneMapped: false }));
        pil.rotation.x = Math.PI / 2; pil.position.z = 0.34; pil.renderOrder = 24; m.add(pil);
      }
      if (pil) pil.visible = !!g;
    }
  }
  _vridSatt(typ, id, grader) {   // bara i bilden; _vridSpara skriver
    const v = (this._vridVal ||= {}), k = `${typ}:${id}`;
    if (norm(grader)) v[k] = norm(grader); else delete v[k];
    this._vridVisa(typ, id); this._ritaNu();
  }
  async _vridSpara(typ, id) {
    const k = `${typ}:${id}`, g = this._vridAv(typ, id);
    try { await this._andra(NYCKEL, (v) => { if (g) v[k] = g; else delete v[k]; }); return true; } catch (e) { return false; }
  }
  _vridStega(typ, id, grader) {   // knapparna och R: visa direkt, spara strax efter
    this._angraSteg(typ, id, "Vred");
    this._vridSatt(typ, id, this._vridAv(typ, id) + grader);
    this._finSag(`Vinkel ${this._vridAv(typ, id)}°.`);
    this._sparSen(typ + "vrid", id, async () => this._finSag((await this._vridSpara(typ, id)) ? "Sparat." : "Kunde inte spara. Försök igen."), 700);
  }
  async _vridTillampa() {   // efter att växterna, Zigbee eller nätet byggts om
    if (!this._hass) return;
    try { const v = await this._lasa(NYCKEL); if (!this._dragPagar()) this._vridVal = { ...(v || {}) }; } catch (e) { return; }
    for (const k of Object.keys(this._vridVal || {})) { const i = k.indexOf(":"); this._vridVisa(k.slice(0, i), k.slice(i + 1)); }
    this._ritaNu();
  }
}
export { Vrid as Metoder };   // kortet lägger metoderna på sin klass
