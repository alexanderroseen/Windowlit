// N13 / REGISTER PRODUKT-I35 (förebild bild 41, 46): öppen dörr eller öppet fönster syns som en färgad yta i själva öppningen
// och en skylt "Öppen"/"Öppet" ovanför – färgen bär aldrig betydelsen ensam. Bladet svänger redan ut (kortets _byggOppningar);
// ytan gör att öppningen syns även på håll och från fel sida. Bara öppningar med givare i hus.json (oppningar[].ent), bara med designflaggan.
// Laddas av fn/oppet.js först när något är öppet (startvikten, KS-1d). Lager i lagerpanelen (Hemmet → "Öppet"). Antalet ("5 öppna") står i statuschipsen i Styr (fn/ui/styrpanel.js, PRODUKT-I36).
// "På glänt" kräver en vinkelgivare – sådana finns inte i huset i dag (REGISTER N13-4).
import { THREE, textSign } from "../oversikt.js";

const COLOR = 0xffa64d, FRAME = "#ffa64d";

export class IsOpenSurfaces {
  constructor(k) { this.k = k; this.surfaces = new Map(); this.boxes = new Map(); }
  // öppningens stängda läge i världskoordinater (bladet kan redan stå öppet när modulen startar)
  box(o) {
    if (this.boxes.has(o.ent)) return this.boxes.get(o.ent);
    const q = o.pivot.quaternion.clone(); o.pivot.quaternion.identity(); o.pivot.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o.pivot);
    o.pivot.quaternion.copy(q); o.pivot.updateMatrixWorld(true);
    const out = b.isEmpty() ? null : b; this.boxes.set(o.ent, out); return out;
  }
  update(h) {
    const k = this.k; if (!h || !h.states || !k._scen || !k._opening) return;
    const turnedOn = k.getAttribute("data-design") === "2", openUp = new Set();
    if (turnedOn) for (const o of k._opening) { const s = o.ent && h.states[o.ent]; if (s && s.state === "on") openUp.add(o); }
    const sig = [...openUp].map((o) => o.ent).sort().join(",");
    if (sig === this.sig) return; this.sig = sig;
    if (!this.grp) { this.grp = new THREE.Group(); this.grp.name = "oppet_ytor"; k._scen.add(this.grp); }
    for (const [ent, y] of this.surfaces) if (![...openUp].some((o) => o.ent === ent)) { this.take(y); this.surfaces.delete(ent); }
    for (const o of openUp) {
      if (this.surfaces.has(o.ent)) continue;
      const b = this.box(o); if (!b) continue;
      const st = b.getSize(new THREE.Vector3()), middle = b.getCenter(new THREE.Vector3());
      const thin = st.x < st.z ? "x" : "z"; st[thin] = Math.max(st[thin], 0.06);
      const m = new THREE.Mesh(new THREE.BoxGeometry(st.x, st.y, st.z),
        new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false }));
      m.position.copy(middle); m.renderOrder = 17; m.raycast = () => {};
      const dc = (h.states[o.ent].attributes || {}).device_class;
      const sk = textSign([dc === "door" ? "Öppen" : "Öppet"], { width: 240, height: 96, scale: 0.9, frame: FRAME });
      sk.position.set(middle.x, b.max.y + 0.35, middle.z); sk.raycast = () => {};
      this.grp.add(m, sk); this.surfaces.set(o.ent, { m, sk });
    }
    k._drawNow();
  }
  take(y) {
    for (const x of [y.m, y.sk]) { if (x.parent) x.parent.remove(x); if (x.material) { if (x.material.map) x.material.map.dispose(); x.material.dispose(); } }
    y.m.geometry.dispose();   // inte skyltens: alla Sprite delar en geometri
  }
  stop() {
    for (const y of this.surfaces.values()) this.take(y);
    this.surfaces.clear(); this.sig = null;
    if (this.grp && this.grp.parent) this.grp.parent.remove(this.grp); this.grp = null;
    if (this.k && this.k._scen) this.k._drawNow();
  }
}
