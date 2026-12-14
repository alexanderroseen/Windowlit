// Grannskapet (PLAN-3D fas 7b): grannhusen ur OpenStreetMap med fasad, tak och häckar som i Google Street View/satellit
// (hus/grannar_utseende.json, källa per hus), och gatlyktor där de står i verkligheten (hus/lyktor.json, pejlade i Street View) som tänds när det skymmer (samma solhöjd som resten av scenen,
// alltså även vid Tidsresa och vald årstid). Ingen kantsten: på originalhuset slutar asfalten i gräs.
// Data: hus.json omgivning.grannar (sg_hus.py grannhus(): husen delade i rektanglar) och omgivning.vagar (samma gator som Bussen).
// Inget styrs och inget läses från HA. Grannhusen går inte att klicka på (de skymmer inte heller klick på det egna huset).
import { THREE, data, frigor, glodTex } from "../oversikt.js";

const VAGG_H = 2.9, UTHUS_H = 2.4, LAG_H = 2.6;        // m: väggar bostad / uthus / låg tillbyggnad
const LUTNING = Math.tan(27 * Math.PI / 180), UTHUS_LUT = Math.tan(18 * Math.PI / 180);
const FASAD = ["#8c2a1f", "#e9e4d6", "#d9c27a", "#9aa3a6", "#6f7f6a", "#c9cfd2", "#7d5a45", "#b5452f"];   // falurött, vitt, gult, grått …
const TAKF = ["#2f3237", "#4a3b36", "#3b4046", "#5a2e28"];
const HACK = { h: 1.8, b: 1.0 };                       // lövhäck mot gatan
const LYKTA = { avst: 32, h: 5.2 };
const PA = 0.45;                                       // _natt över detta → lyktorna tända (skymning, solen några grader under horisonten)
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const ingenTraff = () => {};

// avstånd från punkt till polylinje
function avstand(x, z, p) {
  let b = Infinity;
  for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], [cx, cz] = p[i], dx = cx - ax, dz = cz - az, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    b = Math.min(b, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return b;
}

// radiell glödtextur (ljuspölen på marken och skenet runt lyktan)
export function glod() {
  return glodTex([[0, "rgba(255,214,150,1)"], [0.35, "rgba(255,190,110,0.45)"], [1, "rgba(255,170,80,0)"]]);
}

export default {
  start(ctx) {
    this.k = ctx.kort; this.k._grannSyn(true);
    const d = data(this.k);
    if (!d.grannar && !d.vagar) return;
    this.bygg(d);
    this.tidpunkt();
  },
  mat(namn, farg) {
    const eg = { color: farg, side: THREE.DoubleSide };
    return this.k._real ? this.k._real.material(namn, eg) : new THREE.MeshLambertMaterial(eg);
  },
  bygg(d) {
    const k = this.k, g0 = (k._data.mark && k._data.mark.niva) || 0, skugga = !!k._niva.skuggor;
    const grp = new THREE.Group(); grp.name = "grannskapet"; this.grp = grp;
    this.tak = [];
    // grannhusen: varje del en låda + sadeltak längs den längre sidan (låga, smala delar får platt tak)
    for (const h of d.grannar || []) {
      const r = hash(h.id), hg = new THREE.Group(); hg.name = "granne_" + h.id; hg.userData.namn = h.namn;
      const fasad = this.mat(h.mat || "forrad", h.farg || (h.bostad ? FASAD[r % FASAD.length] : FASAD[(r >> 3) % 3 ? 0 : 1]));
      const gavel = h.gavel && h.gavel !== h.farg ? this.mat("forrad", h.gavel) : fasad;
      const takM = this.mat("tak", h.tak || TAKF[(r >> 5) % TAKF.length]); takM.userData.basFarg = takM.color.clone(); this.tak.push(takM);
      for (const [cx, cz, L, W, a] of h.delar) {
        const smal = Math.min(L, W) < 3, platt = smal || h.taktyp === "pulpet", vh = smal ? LAG_H : h.bostad ? VAGG_H : UTHUS_H;
        const vagg = new THREE.Mesh(new THREE.BoxGeometry(L, vh, W), fasad);
        vagg.position.set(cx, g0 + vh / 2, cz); vagg.rotation.y = -a; hg.add(vagg);
        let tak;
        if (platt) {
          // låg del eller pulpettak: tunn skiva, pulpet lutar 8° över den korta sidan
          tak = new THREE.Mesh(new THREE.BoxGeometry(L + 0.4, 0.18, W + 0.4), takM);
          if (!smal) { if (L >= W) tak.geometry.rotateX(0.14); else tak.geometry.rotateZ(0.14); }
        } else {
          // prisma: nocken längs den längre sidan, 0,4 m takfot runt om; gavelspetsarna i fasadens (gavelns) färg
          const lang = L >= W, len = (lang ? L : W) + 0.8, br = (lang ? W : L) / 2 + 0.4, th = br * (h.bostad ? LUTNING : UTHUS_LUT);
          const sk = new THREE.Shape(); sk.moveTo(-br, 0); sk.lineTo(br, 0); sk.lineTo(0, th); sk.closePath();
          const geo = new THREE.ExtrudeGeometry(sk, { depth: len, bevelEnabled: false }); geo.translate(0, 0, -len / 2);
          if (lang) geo.rotateY(Math.PI / 2);   // nocken längs lokala x (längden)
          tak = new THREE.Mesh(geo, [gavel, takM]);   // grupp 0 = ändarna (gavlarna), 1 = takytorna
        }
        tak.position.set(cx, g0 + vh + (platt ? 0.1 : -0.05), cz); tak.rotation.y = -a; hg.add(tak);
      }
      hg.traverse((o) => { if (o.isMesh) { o.castShadow = skugga; o.receiveShadow = skugga; o.raycast = ingenTraff; } });
      grp.add(hg);
    }
    const vagar = (d.vagar || []).filter((v) => v.p && v.p.length > 1);
    // häck = punktlista, eller flera punktlistor när en uppfart delar den (hack_luckor i grannar_utseende.json)
    const hackDelar = (h) => { const p = h.hack || []; return Array.isArray(p[0] && p[0][0]) ? p : [p]; };
    const hackar = (d.grannar || []).flatMap(hackDelar).filter((p) => p.length > 1);
    const iAnnan = (x, z, v, marg) => vagar.some((w) => w !== v && avstand(x, z, w.p) < w.bredd / 2 + marg);
    // häckar mot gatan (där Street View visar dem): en låda per del, kala grenar på vintern
    this.hackM = this.mat("vaxt_hack", "#3e6a30"); this.hackM.userData.basFarg = this.hackM.color.clone();
    for (const p of hackar) {
      for (let i = 1; i < p.length; i++) {
        const [ax, az] = p[i - 1], [cx, cz] = p[i], l = Math.hypot(cx - ax, cz - az);
        if (l < 0.05) continue;
        const m = new THREE.Mesh(new THREE.BoxGeometry(l + 0.3, HACK.h, HACK.b), this.hackM);
        m.position.set((ax + cx) / 2, g0 + HACK.h / 2, (az + cz) / 2); m.rotation.y = -Math.atan2(cz - az, cx - ax);
        m.name = "hack"; m.castShadow = skugga; m.receiveShadow = skugga; m.raycast = ingenTraff; grp.add(m);
      }
    }
    // gatlyktor: en sida av varje gata, var 32:e meter; huvudet lyser, sken + ljuspöl på marken
    this.glodTex = glod();
    const stolpM = this.mat("stal", "#6d737a");
    this.huvudM = new THREE.MeshBasicMaterial({ color: 0x3a3d42 });
    this.skenM = new THREE.SpriteMaterial({ map: this.glodTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    this.polM = new THREE.MeshBasicMaterial({ map: this.glodTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    const stolpGeo = new THREE.CylinderGeometry(0.06, 0.09, LYKTA.h, 8), armGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6).rotateZ(Math.PI / 2);
    const huvGeo = new THREE.BoxGeometry(0.55, 0.14, 0.26), polGeo = new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2);
    this.lyktor = 0;
    // en lykta: stolpe vid (px, pz), armen ut mot gatan i riktningen (mx, mz)
    const lykta = (px, pz, mx, mz) => {
      const lg = new THREE.Group(); lg.name = "gatlykta"; lg.position.set(px, g0, pz); lg.rotation.y = Math.atan2(-mz, mx);
      const st = new THREE.Mesh(stolpGeo, stolpM); st.position.y = LYKTA.h / 2; st.castShadow = skugga; lg.add(st);
      const arm = new THREE.Mesh(armGeo, stolpM); arm.position.set(0.5, LYKTA.h - 0.05, 0); lg.add(arm);
      const huv = new THREE.Mesh(huvGeo, this.huvudM); huv.position.set(1.0, LYKTA.h - 0.12, 0); lg.add(huv);
      const sken = new THREE.Sprite(this.skenM); sken.position.set(1.0, LYKTA.h - 0.3, 0); sken.scale.set(2.2, 2.2, 1); lg.add(sken);
      const pol = new THREE.Mesh(polGeo, this.polM); pol.position.set(1.0, -0.08, 0); pol.renderOrder = 2; lg.add(pol);
      lg.traverse((o) => { o.raycast = ingenTraff; });
      grp.add(lg); this.lyktor++;
    };
    if (d.lyktor && d.lyktor.length) {
      // verkliga lägen, pejlade i Street View (hus/lyktor.json → sg_hus.py lyktor_info)
      for (const l of d.lyktor) lykta(l.x, l.z, l.mot[0], l.mot[1]);
    } else {
      // reserv utan data: en på vänster sida var 32:e meter
      for (const v of vagar) {
        let rest = LYKTA.avst / 2;
        for (let i = 1; i < v.p.length; i++) {
          const [ax, az] = v.p[i - 1], [cx, cz] = v.p[i], dx = cx - ax, dz = cz - az, l = Math.hypot(dx, dz);
          if (l < 0.05) continue;
          let s = rest;
          for (; s < l; s += LYKTA.avst) {
            const t = s / l, ux = dx / l, uz = dz / l, ut = v.bredd / 2 + 0.9;
            const px = ax + dx * t - uz * ut, pz = az + dz * t + ux * ut;   // vänster sida (sett i ritriktningen)
            if (iAnnan(px, pz, v, 1.5) || hackar.some((p) => avstand(px, pz, p) < 1.5)) continue;   // inte på en annan gata eller i en häck
            lykta(px, pz, uz, -ux);
          }
          rest = s - l;   // båglängden fortsätter in i nästa del av gatan
        }
      }
    }
    k._scen.add(grp);
    this.tandaS = -1; this.snoS = null;
    k._ritaNu();
  },
  // efter varje ritad bild: lyktorna följer _natt (mjukt), taken blir vita när det är snö på marken
  tidpunkt() {
    const k = this.k; if (!this.grp || !k) return;
    const mal = (k._natt || 0) > PA ? 1 : 0;
    let andrat = false;
    if (mal !== this.tandaS) {
      this.tandaS = mal;
      this.huvudM.color.set(mal ? 0xffe2b0 : 0x3a3d42);
      this.skenM.opacity = mal ? 0.9 : 0; this.polM.opacity = mal ? 0.55 : 0;
      andrat = true;
    }
    const sno = !!k._sno_pa;
    if (sno !== this.snoS) {
      this.snoS = sno;
      for (const m of this.tak) m.color.copy(m.userData.basFarg).lerp(new THREE.Color(0xf4f7fb), sno ? 0.85 : 0);
      this.hackM.color.copy(this.hackM.userData.basFarg).lerp(new THREE.Color(0x6f655b), sno ? 0.8 : 0);
      andrat = true;
    }
    if (andrat) k._ritaNu();
  },
  stopp() {
    if (this.k) this.k._grannSyn(false);
    if (this.grp) { frigor(this.grp); this.grp = null; }
    if (this.glodTex) { this.glodTex.dispose(); this.glodTex = null; }
    this.tak = [];
  },
};
