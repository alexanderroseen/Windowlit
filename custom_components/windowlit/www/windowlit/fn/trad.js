// Träd och buskar (PLAN-3D fas 7c): verkliga former i stället för kottar och bollar.
// - Tomtens träd (hus.json trad[]: Granen, rönnarna, Lönnen, de unga träden) och tujaraden byts mot riktiga former (fn/tradform.js).
//   Samma namn (trad_<n>_…) så att tryck på ett träd öppnar samma panel som förut; de gamla formerna göms och kommer tillbaka när
//   funktionen stängs av.
// - Skogen runt tomten: tall och gran ur Google Maps satellitfoto (hus/vaxter_omgivning.py -> hus.json omgivning.trad), ritade
//   instansierat (några varianter per art, vridna och skalade) så att över 200 träd kostar ett tjugotal ritanrop.
// - Årstid: lövträden får vårgrönt, sommarlöv, höstfärger och är kala nov–apr (då syns grenverket och fina kvistar); barrträden
//   får snö på grenarna när det är snö på marken. Följer Tidsresan och vald årstid (samma _arstidManad som gräset).
// Inget styrs och inget läses från HA. Låg kvalitet: bara skogen närmast huset.
import { THREE, data, release } from "../oversikt.js";

const CAL = new Set([1, 2, 3, 4, 11, 12]);                     // som LOV_MANAD i kortet: kala grenar
const LOV = {   // lövets färg per art och månad (5 = vårgrönt, 6–8 sommar, 9–10 höst)
  birch: { 5: 0xa6d470, 6: 0x86b552, 7: 0x7aa84a, 8: 0x7aa448, 9: 0xcfae4a, 10: 0xb08a40 },
  rowan: { 5: 0x98c868, 6: 0x6f9e45, 7: 0x66953f, 8: 0x66923d, 9: 0xc0703a, 10: 0x9a4a2e },
  maple: { 5: 0x9ccc6a, 6: 0x6e9e44, 7: 0x65963e, 8: 0x65933d, 9: 0xcf9c3e, 10: 0xb86434 },
  young: { 5: 0xa2d06e, 6: 0x78a84a, 7: 0x6fa044, 8: 0x6f9c42, 9: 0xc49a44, 10: 0xa6763c },
};
const NEEDLE = { pine: 0x5a7c48, spruce: 0x34523a, thuja: 0x3f6a3a };
const SNOW = 0xf2f6fb, TWIG = 0x5e5048;
const VARIANT = { pine: { n: 6, h: 16, r: 2.6 }, spruce: { n: 4, h: 14, r: 2.6 } };
const LOW_RADIUS = 45;                                         // m från huset vid låg kvalitet
const noneHit = () => {};
const hash = (a, b) => { let h = Math.imul((a * 100) | 0, 73856093) ^ Math.imul((b * 100) | 0, 19349663); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };

export default {
  async start(ctx) {
    this.k = ctx.card;
    const v = new URL(import.meta.url).search;
    const f = await import(new URL("./tradform.js" + v, import.meta.url).href);
    if (this.stopped || !this.k._scen) return;
    this.f = f;
    this.build();
    this.instant();
  },
  mat(nameLabel, o) {
    const eg = Object.assign({ vertexColors: true }, o);
    return this.k._real ? this.k._real.material(nameLabel, eg) : new THREE.MeshLambertMaterial(eg);
  },
  build() {
    const k = this.k, d = k._data, g0 = (d.mark && d.mark.level) || 0, shadow = !!k._level.shadows;
    const grp = new THREE.Group(); grp.name = "trad_former"; grp.position.y = g0; this.grp = grp;
    this.lovM = {}; this.needleM = []; this.snowM = this.mat("snow", { color: SNOW }); this.snowMesh = []; this.twig = []; this.lovMesh = [];
    this.trunkM = this.mat("trunk", { color: 0xffffff });
    this.twigM = new THREE.LineBasicMaterial({ color: TWIG, transparent: true, opacity: 0.55 });
    const needle = (type) => (this.needleM[type] ||= this.mat("barr_" + type, { color: NEEDLE[type], side: THREE.DoubleSide }));
    const lovM = (species) => (this.lovM[species] ||= this.mat("lov_" + species, { color: LOV[species][7] }));
    // 1) tomtens träd: göm de gamla formerna, lägg nya med samma namn (klickbara)
    this.stowed = [];
    for (const t of d.tree || []) {
      for (const [nameLabel, l] of Object.entries(k._meshPerName || {})) if (nameLabel.startsWith(`trad_${t.n}_`)) for (const m of l) if (m.visible) { m.visible = false; this.stowed.push(m); }
      const species = this.f.speciesOf(t), h = t.height || 6;
      const r = t.r ? t.r : species === "spruce" ? h * 0.24 : species === "young" ? 0.55 + h * 0.12 : species === "maple" ? h * 0.42 : h * 0.3;
      const geo = this.f.treeGeo(THREE, species, h, r, 31 + t.n * 7, 1);
      const [tx, tz] = t.plantItem && k._alwaysMode ? k._alwaysMode(t.plantItem, t.x, t.z) : [t.x, t.z];   // kopplat till växtregistret: kortet flyttar gruppen
      const tg = new THREE.Group(); tg.name = `trad_${t.n}_grp`; tg.position.set(tx, t.y || 0, tz); tg.rotation.y = (t.n * 1.7) % 6.28;
      this.add(tg, geo, species, needle, lovM, shadow, `trad_${t.n}_form`, true);
      grp.add(tg);
    }
    // 2) tujaraden: göm den sammanslagna gamla raden, en pelare per tuja
    const thujas = {}; this.thujaM = [];
    for (const o of d.object) {
      const m = /^tuja_(\d+)_/.exec(o.n); if (!m) continue;
      const p = o.d[0].p, t = (thujas[m[1]] ||= { x: 0, z: 0, n: 0, y1: -1e9 });
      for (let i = 0; i < p.length; i += 3) { t.x += p[i]; t.z += p[i + 2]; t.n++; t.y1 = Math.max(t.y1, p[i + 1]); }
    }
    const rad = k._scen.getObjectByName("samling_h|barr_1");
    if (Object.keys(thujas).length && rad && rad.visible) { rad.visible = false; this.stowed.push(rad); }
    for (const [n, t] of Object.entries(thujas)) {
      const h = Math.max(1.2, t.y1 / 100 - g0), geo = this.f.treeGeo(THREE, "thuja", h, 0.36, 5 + Number(n), 1);
      const tg = new THREE.Group(); tg.position.set(t.x / t.n / 100, 0, t.z / t.n / 100);
      this.add(tg, geo, "thuja", needle, lovM, shadow, `tuja_${n}_0`, true);   // R6: samma namn som i modellen, så att Inred kan ta i den
      for (const m of tg.children) { (k._meshPerName[m.name] ||= []).push(m); this.thujaM.push(m); }
      grp.add(tg);
    }
    // 3) skogen runt tomten, instansierad per variant
    let itemList = data(k).tree || [];
    if (k._q === "low") itemList = itemList.filter(([, x, z]) => Math.hypot(x - 10, z) < LOW_RADIUS);
    const buckets = {};
    for (const [type, x, z, h, r] of itemList) {
      const V = VARIANT[type]; if (!V) continue;
      const s = hash(x, z), vi = s % V.n;
      (buckets[type + vi] ||= { type, vi, l: [] }).l.push([x, z, h, r, s]);
    }
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), ax = new THREE.Vector3(0, 1, 0);
    this.count = 0;
    for (const hk of Object.values(buckets)) {
      const V = VARIANT[hk.type], geo = this.f.treeGeo(THREE, hk.type, V.h, V.r, 1000 + hk.vi * 13 + (hk.type === "spruce" ? 500 : 0), 0);
      const parts = [[geo.trunk, this.trunkM, false], [geo.lov, needle(hk.type), false], [geo.snow, this.snowM, true]];
      for (const [gg, mm, isSnow] of parts) {
        if (!gg) continue;
        const im = new THREE.InstancedMesh(gg, mm, hk.l.length);
        hk.l.forEach(([x, z, h, r, s], i) => {
          q.setFromAxisAngle(ax, (s >>> 8) % 628 / 100);
          mtx.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(r / V.r, h / V.h, r / V.r)); im.setMatrixAt(i, mtx);
        });
        im.computeBoundingSphere();
        im.castShadow = shadow && !isSnow; im.receiveShadow = false; im.raycast = noneHit; im.name = "skog_" + hk.type;
        if (isSnow) { im.visible = false; this.snowMesh.push(im); }
        grp.add(im); hk.im = (hk.im || []).concat(im);
      }
      hk.m = hk.l.map(([x, z, h, r, s]) => { q.setFromAxisAngle(ax, (s >>> 8) % 628 / 100); return new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(r / V.r, h / V.h, r / V.r)); });
      hk.hidden = hk.l.map(() => false);
      this.count += hk.l.length;
    }
    this.forest = Object.values(buckets);
    // husets utbredning (väggarna, cm -> m): träd som står i vägen mellan kameran och huset göms
    const bb = [1e9, 1e9, -1e9, -1e9];
    for (const o of d.object) if (o.n.startsWith("wall")) for (const part of o.d) for (let i = 0; i < part.p.length; i += 3) {
      bb[0] = Math.min(bb[0], part.p[i] / 100); bb[1] = Math.min(bb[1], part.p[i + 2] / 100); bb[2] = Math.max(bb[2], part.p[i] / 100); bb[3] = Math.max(bb[3], part.p[i + 2] / 100);
    }
    this.housePkt = bb[0] < bb[2] ? [[(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2], [bb[0], bb[1]], [bb[2], bb[1]], [bb[0], bb[3]], [bb[2], bb[3]]].map(([x, z]) => [x, g0 + 2.5, z]) : [];
    this.cctvS = null;
    k._scen.add(grp);
    this.monthS = null; this.snowS = null;
    k._drawNow();
  },
  // ett träd (tomtens eller tujan): stam, löv/barr, kvistar och snö som egna meshar
  add(tg, geo, species, needle, lovM, shadow, nameLabel, click) {
    const k = this.k, needleSpecies = species === "spruce" || species === "pine" || species === "thuja";
    const parts = [[geo.trunk, this.trunkM], [geo.lov, needleSpecies ? needle(species) : lovM(species)]];
    for (const [gg, mm] of parts) {
      if (!gg) continue;
      const m = new THREE.Mesh(gg, mm); m.name = nameLabel; m.castShadow = shadow; m.receiveShadow = shadow; tg.add(m);
      if (click) k._pickGoal.push(m); else m.raycast = noneHit;
      if (mm === this.lovM[species]) this.lovMesh.push(m);
    }
    if (geo.snow && species !== "thuja") { const s = new THREE.Mesh(geo.snow, this.snowM); s.name = nameLabel; s.visible = false; s.raycast = noneHit; tg.add(s); this.snowMesh.push(s); }
    if (geo.twig) { const l = new THREE.LineSegments(geo.twig, this.twigM); l.name = nameLabel; l.visible = false; l.raycast = noneHit; tg.add(l); this.twig.push(l); }
  },
  // efter varje ritad bild: byt bara när månaden eller snön ändrats
  instant() {
    const k = this.k; if (!this.grp || !k) return;
    this.obscures();
    const man = k._seasonMonth ? k._seasonMonth() : new Date().getMonth() + 1, snow = !!k._snow_on;
    if (man === this.monthS && snow === this.snowS) return;
    this.monthS = man; this.snowS = snow;
    const cal = CAL.has(man);
    for (const [species, m] of Object.entries(this.lovM)) m.color.setHex(LOV[species][man] || LOV[species][7]);
    for (const m of this.lovMesh) m.visible = !cal;
    for (const l of this.twig) l.visible = cal;
    for (const s of this.snowMesh) s.visible = snow;
    k._drawNow();
  },
  // skogens träd mellan kameran och huset (husets mitt och hörn) göms, så att huset alltid syns; räknas bara när kameran flyttats
  obscures() {
    const k = this.k, c = k._cam && k._cam.position; if (!c || !this.forest || !this.housePkt.length) return;
    if (this.cctvS && this.cctvS.distanceToSquared(c) < 0.04) return;
    (this.cctvS ||= new THREE.Vector3()).copy(c);
    const noll = new THREE.Matrix4().makeScale(0, 0, 0), g0 = this.grp.position.y;
    let modified = false;
    for (const hk of this.forest) {
      let hk_modified = false;
      hk.l.forEach(([x, z, h, r], i) => {
        let hidden = false;
        for (const [px, py, pz] of this.housePkt) {
          for (let t = 0.04; t < 1 && !hidden; t += 0.06) {   // punkter längs siktlinjen kamera -> huset
            const sx = c.x + (px - c.x) * t, sy = c.y + (py - c.y) * t - g0, sz = c.z + (pz - c.z) * t;
            if (sy > 0 && sy < h * 1.02 && (x - sx) ** 2 + (z - sz) ** 2 < (r + 0.6) ** 2) hidden = true;
          }
          if (hidden) break;
        }
        if (hidden !== hk.hidden[i]) { hk.hidden[i] = hidden; hk_modified = true; for (const im of hk.im) im.setMatrixAt(i, hidden ? noll : hk.m[i]); }
      });
      if (hk_modified) { for (const im of hk.im) im.instanceMatrix.needsUpdate = true; modified = true; }
    }
    this.hiddenOnes = this.forest.reduce((s, hk) => s + hk.hidden.filter(Boolean).length, 0);
    if (modified) k._drawNow();
  },
  stop() {
    this.stopped = true;
    const k = this.k;
    if (k && k._pickGoal && this.grp) { const custom = new Set(); this.grp.traverse((o) => custom.add(o)); k._pickGoal = k._pickGoal.filter((m) => !custom.has(m)); }
    for (const m of this.thujaM || []) { const l = this.k && this.k._meshPerName && this.k._meshPerName[m.name]; if (l && l.includes(m)) l.splice(l.indexOf(m), 1); if (l && !l.length) delete this.k._meshPerName[m.name]; }
    this.thujaM = [];
    for (const m of this.stowed || []) m.visible = true;
    this.stowed = [];
    if (this.grp) { release(this.grp); this.grp = null; }
    if (this.twigM) { this.twigM.dispose(); this.twigM = null; }
    if (k && k._drawNow) k._drawNow();
  },
};
