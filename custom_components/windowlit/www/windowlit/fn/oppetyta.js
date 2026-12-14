// N13 / REGISTER PRODUKT-I35 (förebild bild 41, 46): öppen dörr eller öppet fönster syns som en färgad yta i själva öppningen
// och en skylt "Öppen"/"Öppet" ovanför – färgen bär aldrig betydelsen ensam. Bladet svänger redan ut (kortets _byggOppningar);
// ytan gör att öppningen syns även på håll och från fel sida. Bara öppningar med givare i hus.json (oppningar[].ent), bara med designflaggan.
// Laddas av fn/oppet.js först när något är öppet (startvikten, KS-1d). Lager i lagerpanelen (Hemmet → "Öppet"). Antalet ("5 öppna") står i statuschipsen i Styr (fn/ui/styrpanel.js, PRODUKT-I36).
// "På glänt" kräver en vinkelgivare – sådana finns inte i huset i dag (REGISTER N13-4).
import { THREE, textSkylt } from "../oversikt.js";

const FARG = 0xffa64d, RAM = "#ffa64d";

export class OppetYtor {
  constructor(k) { this.k = k; this.ytor = new Map(); this.boxar = new Map(); }
  // öppningens stängda läge i världskoordinater (bladet kan redan stå öppet när modulen startar)
  box(o) {
    if (this.boxar.has(o.ent)) return this.boxar.get(o.ent);
    const q = o.pivot.quaternion.clone(); o.pivot.quaternion.identity(); o.pivot.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o.pivot);
    o.pivot.quaternion.copy(q); o.pivot.updateMatrixWorld(true);
    const ut = b.isEmpty() ? null : b; this.boxar.set(o.ent, ut); return ut;
  }
  uppdatera(h) {
    const k = this.k; if (!h || !h.states || !k._scen || !k._opp) return;
    const pa = k.getAttribute("data-design") === "2", oppna = new Set();
    if (pa) for (const o of k._opp) { const s = o.ent && h.states[o.ent]; if (s && s.state === "on") oppna.add(o); }
    const sig = [...oppna].map((o) => o.ent).sort().join(",");
    if (sig === this.sig) return; this.sig = sig;
    if (!this.grp) { this.grp = new THREE.Group(); this.grp.name = "oppet_ytor"; k._scen.add(this.grp); }
    for (const [ent, y] of this.ytor) if (![...oppna].some((o) => o.ent === ent)) { this.ta(y); this.ytor.delete(ent); }
    for (const o of oppna) {
      if (this.ytor.has(o.ent)) continue;
      const b = this.box(o); if (!b) continue;
      const st = b.getSize(new THREE.Vector3()), mitt = b.getCenter(new THREE.Vector3());
      const tunn = st.x < st.z ? "x" : "z"; st[tunn] = Math.max(st[tunn], 0.06);
      const m = new THREE.Mesh(new THREE.BoxGeometry(st.x, st.y, st.z),
        new THREE.MeshBasicMaterial({ color: FARG, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false }));
      m.position.copy(mitt); m.renderOrder = 17; m.raycast = () => {};
      const dc = (h.states[o.ent].attributes || {}).device_class;
      const sk = textSkylt([dc === "door" ? "Öppen" : "Öppet"], { bredd: 240, hojd: 96, skala: 0.9, ram: RAM });
      sk.position.set(mitt.x, b.max.y + 0.35, mitt.z); sk.raycast = () => {};
      this.grp.add(m, sk); this.ytor.set(o.ent, { m, sk });
    }
    k._ritaNu();
  }
  ta(y) {
    for (const x of [y.m, y.sk]) { if (x.parent) x.parent.remove(x); if (x.material) { if (x.material.map) x.material.map.dispose(); x.material.dispose(); } }
    y.m.geometry.dispose();   // inte skyltens: alla Sprite delar en geometri
  }
  stopp() {
    for (const y of this.ytor.values()) this.ta(y);
    this.ytor.clear(); this.sig = null;
    if (this.grp && this.grp.parent) this.grp.parent.remove(this.grp); this.grp = null;
    if (this.k && this.k._scen) this.k._ritaNu();
  }
}
