// Träd och buskar (PLAN-3D fas 7c): verkliga former i stället för kottar och bollar.
// - Tomtens träd (hus.json trad[]: Granen, rönnarna, Lönnen, de unga träden) och tujaraden byts mot riktiga former (fn/tradform.js).
//   Samma namn (trad_<n>_…) så att tryck på ett träd öppnar samma panel som förut; de gamla formerna göms och kommer tillbaka när
//   funktionen stängs av.
// - Skogen runt tomten: tall och gran ur Google Maps satellitfoto (hus/vaxter_omgivning.py -> hus.json omgivning.trad), ritade
//   instansierat (några varianter per art, vridna och skalade) så att över 200 träd kostar ett tjugotal ritanrop.
// - Årstid: lövträden får vårgrönt, sommarlöv, höstfärger och är kala nov–apr (då syns grenverket och fina kvistar); barrträden
//   får snö på grenarna när det är snö på marken. Följer Tidsresan och vald årstid (samma _arstidManad som gräset).
// Inget styrs och inget läses från HA. Låg kvalitet: bara skogen närmast huset.
import { THREE, data, frigor } from "../oversikt.js";

const KAL = new Set([1, 2, 3, 4, 11, 12]);                     // som LOV_MANAD i kortet: kala grenar
const LOV = {   // lövets färg per art och månad (5 = vårgrönt, 6–8 sommar, 9–10 höst)
  bjork: { 5: 0xa6d470, 6: 0x86b552, 7: 0x7aa84a, 8: 0x7aa448, 9: 0xcfae4a, 10: 0xb08a40 },
  ronn: { 5: 0x98c868, 6: 0x6f9e45, 7: 0x66953f, 8: 0x66923d, 9: 0xc0703a, 10: 0x9a4a2e },
  lonn: { 5: 0x9ccc6a, 6: 0x6e9e44, 7: 0x65963e, 8: 0x65933d, 9: 0xcf9c3e, 10: 0xb86434 },
  ung: { 5: 0xa2d06e, 6: 0x78a84a, 7: 0x6fa044, 8: 0x6f9c42, 9: 0xc49a44, 10: 0xa6763c },
};
const BARR = { tall: 0x5a7c48, gran: 0x34523a, tuja: 0x3f6a3a };
const SNO = 0xf2f6fb, KVIST = 0x5e5048;
const VARIANT = { tall: { n: 6, h: 16, r: 2.6 }, gran: { n: 4, h: 14, r: 2.6 } };
const LAG_RADIE = 45;                                         // m från huset vid låg kvalitet
const ingenTraff = () => {};
const hash = (a, b) => { let h = Math.imul((a * 100) | 0, 73856093) ^ Math.imul((b * 100) | 0, 19349663); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };

export default {
  async start(ctx) {
    this.k = ctx.kort;
    const v = new URL(import.meta.url).search;
    const f = await import(new URL("./tradform.js" + v, import.meta.url).href);
    if (this.stoppad || !this.k._scen) return;
    this.f = f;
    this.bygg();
    this.tidpunkt();
  },
  mat(namn, o) {
    const eg = Object.assign({ vertexColors: true }, o);
    return this.k._real ? this.k._real.material(namn, eg) : new THREE.MeshLambertMaterial(eg);
  },
  bygg() {
    const k = this.k, d = k._data, g0 = (d.mark && d.mark.niva) || 0, skugga = !!k._niva.skuggor;
    const grp = new THREE.Group(); grp.name = "trad_former"; grp.position.y = g0; this.grp = grp;
    this.lovM = {}; this.barrM = []; this.snoM = this.mat("sno", { color: SNO }); this.snoMesh = []; this.kvist = []; this.lovMesh = [];
    this.stamM = this.mat("stam", { color: 0xffffff });
    this.kvistM = new THREE.LineBasicMaterial({ color: KVIST, transparent: true, opacity: 0.55 });
    const barr = (typ) => (this.barrM[typ] ||= this.mat("barr_" + typ, { color: BARR[typ], side: THREE.DoubleSide }));
    const lovM = (art) => (this.lovM[art] ||= this.mat("lov_" + art, { color: LOV[art][7] }));
    // 1) tomtens träd: göm de gamla formerna, lägg nya med samma namn (klickbara)
    this.gomda = [];
    for (const t of d.trad || []) {
      for (const [namn, l] of Object.entries(k._meshPerNamn || {})) if (namn.startsWith(`trad_${t.n}_`)) for (const m of l) if (m.visible) { m.visible = false; this.gomda.push(m); }
      const art = this.f.artAv(t), h = t.hojd || 6;
      const r = art === "gran" ? h * 0.24 : art === "ung" ? 0.55 + h * 0.12 : art === "lonn" ? h * 0.42 : h * 0.3;
      const geo = this.f.tradGeo(THREE, art, h, r, 31 + t.n * 7, 1);
      const [tx, tz] = t.vaxt && k._alltidLage ? k._alltidLage(t.vaxt, t.x, t.z) : [t.x, t.z];   // kopplat till växtregistret: kortet flyttar gruppen
      const tg = new THREE.Group(); tg.name = `trad_${t.n}_grp`; tg.position.set(tx, 0, tz); tg.rotation.y = (t.n * 1.7) % 6.28;
      this.lagg(tg, geo, art, barr, lovM, skugga, `trad_${t.n}_form`, true);
      grp.add(tg);
    }
    // 2) tujaraden: göm den sammanslagna gamla raden, en pelare per tuja
    const tujor = {}; this.tujaM = [];
    for (const o of d.objekt) {
      const m = /^tuja_(\d+)_/.exec(o.n); if (!m) continue;
      const p = o.d[0].p, t = (tujor[m[1]] ||= { x: 0, z: 0, n: 0, y1: -1e9 });
      for (let i = 0; i < p.length; i += 3) { t.x += p[i]; t.z += p[i + 2]; t.n++; t.y1 = Math.max(t.y1, p[i + 1]); }
    }
    const rad = k._scen.getObjectByName("samling_h|barr_1");
    if (Object.keys(tujor).length && rad && rad.visible) { rad.visible = false; this.gomda.push(rad); }
    for (const [n, t] of Object.entries(tujor)) {
      const h = Math.max(1.2, t.y1 / 100 - g0), geo = this.f.tradGeo(THREE, "tuja", h, 0.36, 5 + Number(n), 1);
      const tg = new THREE.Group(); tg.position.set(t.x / t.n / 100, 0, t.z / t.n / 100);
      this.lagg(tg, geo, "tuja", barr, lovM, skugga, `tuja_${n}_0`, true);   // R6: samma namn som i modellen, så att Inred kan ta i den
      for (const m of tg.children) { (k._meshPerNamn[m.name] ||= []).push(m); this.tujaM.push(m); }
      grp.add(tg);
    }
    // 3) skogen runt tomten, instansierad per variant
    let lista = data(k).trad || [];
    if (k._q === "low") lista = lista.filter(([, x, z]) => Math.hypot(x - 10, z) < LAG_RADIE);
    const hinkar = {};
    for (const [typ, x, z, h, r] of lista) {
      const V = VARIANT[typ]; if (!V) continue;
      const s = hash(x, z), vi = s % V.n;
      (hinkar[typ + vi] ||= { typ, vi, l: [] }).l.push([x, z, h, r, s]);
    }
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), ax = new THREE.Vector3(0, 1, 0);
    this.antal = 0;
    for (const hk of Object.values(hinkar)) {
      const V = VARIANT[hk.typ], geo = this.f.tradGeo(THREE, hk.typ, V.h, V.r, 1000 + hk.vi * 13 + (hk.typ === "gran" ? 500 : 0), 0);
      const delar = [[geo.stam, this.stamM, false], [geo.lov, barr(hk.typ), false], [geo.sno, this.snoM, true]];
      for (const [gg, mm, arSno] of delar) {
        if (!gg) continue;
        const im = new THREE.InstancedMesh(gg, mm, hk.l.length);
        hk.l.forEach(([x, z, h, r, s], i) => {
          q.setFromAxisAngle(ax, (s >>> 8) % 628 / 100);
          mtx.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(r / V.r, h / V.h, r / V.r)); im.setMatrixAt(i, mtx);
        });
        im.computeBoundingSphere();
        im.castShadow = skugga && !arSno; im.receiveShadow = false; im.raycast = ingenTraff; im.name = "skog_" + hk.typ;
        if (arSno) { im.visible = false; this.snoMesh.push(im); }
        grp.add(im); hk.im = (hk.im || []).concat(im);
      }
      hk.m = hk.l.map(([x, z, h, r, s]) => { q.setFromAxisAngle(ax, (s >>> 8) % 628 / 100); return new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(r / V.r, h / V.h, r / V.r)); });
      hk.dold = hk.l.map(() => false);
      this.antal += hk.l.length;
    }
    this.skog = Object.values(hinkar);
    // husets utbredning (väggarna, cm -> m): träd som står i vägen mellan kameran och huset göms
    const bb = [1e9, 1e9, -1e9, -1e9];
    for (const o of d.objekt) if (o.n.startsWith("vagg")) for (const del of o.d) for (let i = 0; i < del.p.length; i += 3) {
      bb[0] = Math.min(bb[0], del.p[i] / 100); bb[1] = Math.min(bb[1], del.p[i + 2] / 100); bb[2] = Math.max(bb[2], del.p[i] / 100); bb[3] = Math.max(bb[3], del.p[i + 2] / 100);
    }
    this.husPkt = bb[0] < bb[2] ? [[(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2], [bb[0], bb[1]], [bb[2], bb[1]], [bb[0], bb[3]], [bb[2], bb[3]]].map(([x, z]) => [x, g0 + 2.5, z]) : [];
    this.kamS = null;
    k._scen.add(grp);
    this.manadS = null; this.snoS = null;
    k._ritaNu();
  },
  // ett träd (tomtens eller tujan): stam, löv/barr, kvistar och snö som egna meshar
  lagg(tg, geo, art, barr, lovM, skugga, namn, klick) {
    const k = this.k, barrArt = art === "gran" || art === "tall" || art === "tuja";
    const delar = [[geo.stam, this.stamM], [geo.lov, barrArt ? barr(art) : lovM(art)]];
    for (const [gg, mm] of delar) {
      if (!gg) continue;
      const m = new THREE.Mesh(gg, mm); m.name = namn; m.castShadow = skugga; m.receiveShadow = skugga; tg.add(m);
      if (klick) k._pickMal.push(m); else m.raycast = ingenTraff;
      if (mm === this.lovM[art]) this.lovMesh.push(m);
    }
    if (geo.sno && art !== "tuja") { const s = new THREE.Mesh(geo.sno, this.snoM); s.name = namn; s.visible = false; s.raycast = ingenTraff; tg.add(s); this.snoMesh.push(s); }
    if (geo.kvist) { const l = new THREE.LineSegments(geo.kvist, this.kvistM); l.name = namn; l.visible = false; l.raycast = ingenTraff; tg.add(l); this.kvist.push(l); }
  },
  // efter varje ritad bild: byt bara när månaden eller snön ändrats
  tidpunkt() {
    const k = this.k; if (!this.grp || !k) return;
    this.skymmer();
    const man = k._arstidManad ? k._arstidManad() : new Date().getMonth() + 1, sno = !!k._sno_pa;
    if (man === this.manadS && sno === this.snoS) return;
    this.manadS = man; this.snoS = sno;
    const kal = KAL.has(man);
    for (const [art, m] of Object.entries(this.lovM)) m.color.setHex(LOV[art][man] || LOV[art][7]);
    for (const m of this.lovMesh) m.visible = !kal;
    for (const l of this.kvist) l.visible = kal;
    for (const s of this.snoMesh) s.visible = sno;
    k._ritaNu();
  },
  // skogens träd mellan kameran och huset (husets mitt och hörn) göms, så att huset alltid syns; räknas bara när kameran flyttats
  skymmer() {
    const k = this.k, c = k._cam && k._cam.position; if (!c || !this.skog || !this.husPkt.length) return;
    if (this.kamS && this.kamS.distanceToSquared(c) < 0.04) return;
    (this.kamS ||= new THREE.Vector3()).copy(c);
    const noll = new THREE.Matrix4().makeScale(0, 0, 0), g0 = this.grp.position.y;
    let andrat = false;
    for (const hk of this.skog) {
      let hk_andrat = false;
      hk.l.forEach(([x, z, h, r], i) => {
        let dold = false;
        for (const [px, py, pz] of this.husPkt) {
          for (let t = 0.04; t < 1 && !dold; t += 0.06) {   // punkter längs siktlinjen kamera -> huset
            const sx = c.x + (px - c.x) * t, sy = c.y + (py - c.y) * t - g0, sz = c.z + (pz - c.z) * t;
            if (sy > 0 && sy < h * 1.02 && (x - sx) ** 2 + (z - sz) ** 2 < (r + 0.6) ** 2) dold = true;
          }
          if (dold) break;
        }
        if (dold !== hk.dold[i]) { hk.dold[i] = dold; hk_andrat = true; for (const im of hk.im) im.setMatrixAt(i, dold ? noll : hk.m[i]); }
      });
      if (hk_andrat) { for (const im of hk.im) im.instanceMatrix.needsUpdate = true; andrat = true; }
    }
    this.dolda = this.skog.reduce((s, hk) => s + hk.dold.filter(Boolean).length, 0);
    if (andrat) k._ritaNu();
  },
  stopp() {
    this.stoppad = true;
    const k = this.k;
    if (k && k._pickMal && this.grp) { const egna = new Set(); this.grp.traverse((o) => egna.add(o)); k._pickMal = k._pickMal.filter((m) => !egna.has(m)); }
    for (const m of this.tujaM || []) { const l = this.k && this.k._meshPerNamn && this.k._meshPerNamn[m.name]; if (l && l.includes(m)) l.splice(l.indexOf(m), 1); if (l && !l.length) delete this.k._meshPerNamn[m.name]; }
    this.tujaM = [];
    for (const m of this.gomda || []) m.visible = true;
    this.gomda = [];
    if (this.grp) { frigor(this.grp); this.grp = null; }
    if (this.kvistM) { this.kvistM.dispose(); this.kvistM = null; }
    if (k && k._ritaNu) k._ritaNu();
  },
};
