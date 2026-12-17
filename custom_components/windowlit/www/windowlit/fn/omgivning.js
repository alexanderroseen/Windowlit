// Grannskapet (PLAN-3D fas 7b): grannhusen ur OpenStreetMap med fasad, tak och häckar som i Google Street View/satellit
// (hus/grannar_utseende.json, källa per hus), och gatlyktor där de står i verkligheten (hus/lyktor.json, pejlade i Street View) som tänds när det skymmer (samma solhöjd som resten av scenen,
// alltså även vid Tidsresa och vald årstid). Ingen kantsten: på originalhuset slutar asfalten i gräs.
// Data: hus.json omgivning.grannar (sg_hus.py grannhus(): husen delade i rektanglar) och omgivning.vagar (samma gator som Bussen).
// Inget styrs och inget läses från HA. Grannhusen går inte att klicka på (de skymmer inte heller klick på det egna huset).
import { THREE, data, release, glowTex } from "../oversikt.js";

const WALL_H = 2.9, OUTBUILDING_H = 2.4, LOW_H = 2.6;        // m: väggar bostad / uthus / låg tillbyggnad
const SLOPE = Math.tan(27 * Math.PI / 180), OUTBUILDING_TILT = Math.tan(18 * Math.PI / 180);
const FACADE = ["#8c2a1f", "#e9e4d6", "#d9c27a", "#9aa3a6", "#6f7f6a", "#c9cfd2", "#7d5a45", "#b5452f"];   // falurött, vitt, gult, grått …
const ROOF_F = ["#2f3237", "#4a3b36", "#3b4046", "#5a2e28"];
const HEDGE = { h: 1.8, b: 1.0 };                       // lövhäck mot gatan
const LANTERN = { spacing: 32, h: 5.2 };
const ON = 0.45;                                       // _natt över detta → lyktorna tända (skymning, solen några grader under horisonten)
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const noneHit = () => {};

// avstånd från punkt till polylinje
function distance(x, z, p) {
  let b = Infinity;
  for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], [cx, cz] = p[i], dx = cx - ax, dz = cz - az, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    b = Math.min(b, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return b;
}

// radiell glödtextur (ljuspölen på marken och skenet runt lyktan)
export function glow() {
  return glowTex([[0, "rgba(255,214,150,1)"], [0.35, "rgba(255,190,110,0.45)"], [1, "rgba(255,170,80,0)"]]);
}

export default {
  start(ctx) {
    this.k = ctx.card; this.k._neighbourVision(true);
    const d = data(this.k);
    if (!d.neighbours && !d.roads) return;
    this.build(d);
    this.instant();
  },
  mat(nameLabel, colour) {
    const eg = { color: colour, side: THREE.DoubleSide };
    return this.k._real ? this.k._real.material(nameLabel, eg) : new THREE.MeshLambertMaterial(eg);
  },
  build(d) {
    const k = this.k, g0 = (k._data.mark && k._data.mark.level) || 0, shadow = !!k._level.shadows;
    const grp = new THREE.Group(); grp.name = "grannskapet"; this.grp = grp;
    this.roof = [];
    // grannhusen: varje del en låda + sadeltak längs den längre sidan (låga, smala delar får platt tak)
    for (const h of d.neighbours || []) {
      const r = hash(h.id), hg = new THREE.Group(); hg.name = "granne_" + h.id; hg.userData.nameLabel = h.nameLabel;
      const facade = this.mat(h.mat || "shed", h.colour || (h.dwelling ? FACADE[r % FACADE.length] : FACADE[(r >> 3) % 3 ? 0 : 1]));
      const gable = h.gable && h.gable !== h.colour ? this.mat("shed", h.gable) : facade;
      const roofM = this.mat("roof", h.roof || ROOF_F[(r >> 5) % ROOF_F.length]); roofM.userData.baseColor = roofM.color.clone(); this.roof.push(roofM);
      for (const [cx, cz, L, W, a] of h.parts) {
        const narrow = Math.min(L, W) < 3, flat = narrow || h.roofType === "monoPitch", vh = narrow ? LOW_H : h.dwelling ? WALL_H : OUTBUILDING_H;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(L, vh, W), facade);
        wall.position.set(cx, g0 + vh / 2, cz); wall.rotation.y = -a; hg.add(wall);
        let roof;
        if (flat) {
          // låg del eller pulpettak: tunn skiva, pulpet lutar 8° över den korta sidan
          roof = new THREE.Mesh(new THREE.BoxGeometry(L + 0.4, 0.18, W + 0.4), roofM);
          if (!narrow) { if (L >= W) roof.geometry.rotateX(0.14); else roof.geometry.rotateZ(0.14); }
        } else {
          // prisma: nocken längs den längre sidan, 0,4 m takfot runt om; gavelspetsarna i fasadens (gavelns) färg
          const lang = L >= W, len = (lang ? L : W) + 0.8, br = (lang ? W : L) / 2 + 0.4, th = br * (h.dwelling ? SLOPE : OUTBUILDING_TILT);
          const sk = new THREE.Shape(); sk.moveTo(-br, 0); sk.lineTo(br, 0); sk.lineTo(0, th); sk.closePath();
          const geo = new THREE.ExtrudeGeometry(sk, { depth: len, bevelEnabled: false }); geo.translate(0, 0, -len / 2);
          if (lang) geo.rotateY(Math.PI / 2);   // nocken längs lokala x (längden)
          roof = new THREE.Mesh(geo, [gable, roofM]);   // grupp 0 = ändarna (gavlarna), 1 = takytorna
        }
        roof.position.set(cx, g0 + vh + (flat ? 0.1 : -0.05), cz); roof.rotation.y = -a; hg.add(roof);
      }
      hg.traverse((o) => { if (o.isMesh) { o.castShadow = shadow; o.receiveShadow = shadow; o.raycast = noneHit; } });
      grp.add(hg);
    }
    const roads = (d.roads || []).filter((v) => v.p && v.p.length > 1);
    // häck = punktlista, eller flera punktlistor när en uppfart delar den (hack_luckor i grannar_utseende.json)
    const hedgeParts = (h) => { const p = h.hedge || []; return Array.isArray(p[0] && p[0][0]) ? p : [p]; };
    const hedges = (d.neighbours || []).flatMap(hedgeParts).filter((p) => p.length > 1);
    const iOther = (x, z, v, margin) => roads.some((w) => w !== v && distance(x, z, w.p) < w.width / 2 + margin);
    // häckar mot gatan (där Street View visar dem): en låda per del, kala grenar på vintern
    this.hedgeM = this.mat("vaxt_hack", "#3e6a30"); this.hedgeM.userData.baseColor = this.hedgeM.color.clone();
    for (const p of hedges) {
      for (let i = 1; i < p.length; i++) {
        const [ax, az] = p[i - 1], [cx, cz] = p[i], l = Math.hypot(cx - ax, cz - az);
        if (l < 0.05) continue;
        const m = new THREE.Mesh(new THREE.BoxGeometry(l + 0.3, HEDGE.h, HEDGE.b), this.hedgeM);
        m.position.set((ax + cx) / 2, g0 + HEDGE.h / 2, (az + cz) / 2); m.rotation.y = -Math.atan2(cz - az, cx - ax);
        m.name = "hedge"; m.castShadow = shadow; m.receiveShadow = shadow; m.raycast = noneHit; grp.add(m);
      }
    }
    // gatlyktor: en sida av varje gata, var 32:e meter; huvudet lyser, sken + ljuspöl på marken
    this.glowTex = glow();
    const postM = this.mat("steel", "#6d737a");
    this.mainM = new THREE.MeshBasicMaterial({ color: 0x3a3d42 });
    this.sheenM = new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    this.poleM = new THREE.MeshBasicMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    const postGeo = new THREE.CylinderGeometry(0.06, 0.09, LANTERN.h, 8), armGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6).rotateZ(Math.PI / 2);
    const hoodGeo = new THREE.BoxGeometry(0.55, 0.14, 0.26), poleGeo = new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2);
    this.lanterns = 0;
    // en lykta: stolpe vid (px, pz), armen ut mot gatan i riktningen (mx, mz)
    const lantern = (px, pz, mx, mz) => {
      const lg = new THREE.Group(); lg.name = "gatlykta"; lg.position.set(px, g0, pz); lg.rotation.y = Math.atan2(-mz, mx);
      const st = new THREE.Mesh(postGeo, postM); st.position.y = LANTERN.h / 2; st.castShadow = shadow; lg.add(st);
      const arm = new THREE.Mesh(armGeo, postM); arm.position.set(0.5, LANTERN.h - 0.05, 0); lg.add(arm);
      const hood = new THREE.Mesh(hoodGeo, this.mainM); hood.position.set(1.0, LANTERN.h - 0.12, 0); lg.add(hood);
      const sheen = new THREE.Sprite(this.sheenM); sheen.position.set(1.0, LANTERN.h - 0.3, 0); sheen.scale.set(2.2, 2.2, 1); lg.add(sheen);
      const pole = new THREE.Mesh(poleGeo, this.poleM); pole.position.set(1.0, -0.08, 0); pole.renderOrder = 2; lg.add(pole);
      lg.traverse((o) => { o.raycast = noneHit; });
      grp.add(lg); this.lanterns++;
    };
    if (d.lanterns && d.lanterns.length) {
      // verkliga lägen, pejlade i Street View (hus/lyktor.json → sg_hus.py lyktor_info)
      for (const l of d.lanterns) lantern(l.x, l.z, l.against[0], l.against[1]);
    } else {
      // reserv utan data: en på vänster sida var 32:e meter
      for (const v of roads) {
        let rest = LANTERN.spacing / 2;
        for (let i = 1; i < v.p.length; i++) {
          const [ax, az] = v.p[i - 1], [cx, cz] = v.p[i], dx = cx - ax, dz = cz - az, l = Math.hypot(dx, dz);
          if (l < 0.05) continue;
          let s = rest;
          for (; s < l; s += LANTERN.spacing) {
            const t = s / l, ux = dx / l, uz = dz / l, out = v.width / 2 + 0.9;
            const px = ax + dx * t - uz * out, pz = az + dz * t + ux * out;   // vänster sida (sett i ritriktningen)
            if (iOther(px, pz, v, 1.5) || hedges.some((p) => distance(px, pz, p) < 1.5)) continue;   // inte på en annan gata eller i en häck
            lantern(px, pz, uz, -ux);
          }
          rest = s - l;   // båglängden fortsätter in i nästa del av gatan
        }
      }
    }
    k._scen.add(grp);
    this.litS = -1; this.snowS = null;
    k._drawNow();
  },
  // efter varje ritad bild: lyktorna följer _natt (mjukt), taken blir vita när det är snö på marken
  instant() {
    const k = this.k; if (!this.grp || !k) return;
    const goal = (k._night || 0) > ON ? 1 : 0;
    let modified = false;
    if (goal !== this.litS) {
      this.litS = goal;
      this.mainM.color.set(goal ? 0xffe2b0 : 0x3a3d42);
      this.sheenM.opacity = goal ? 0.9 : 0; this.poleM.opacity = goal ? 0.55 : 0;
      modified = true;
    }
    const snow = !!k._snow_on;
    if (snow !== this.snowS) {
      this.snowS = snow;
      for (const m of this.roof) m.color.copy(m.userData.baseColor).lerp(new THREE.Color(0xf4f7fb), snow ? 0.85 : 0);
      this.hedgeM.color.copy(this.hedgeM.userData.baseColor).lerp(new THREE.Color(0x6f655b), snow ? 0.8 : 0);
      modified = true;
    }
    if (modified) k._drawNow();
  },
  stop() {
    if (this.k) this.k._neighbourVision(false);
    if (this.grp) { release(this.grp); this.grp = null; }
    if (this.glowTex) { this.glowTex.dispose(); this.glowTex = null; }
    this.roof = [];
  },
};
