// N15-22 (I48 del 2): ritningen i 3D bredvid 2D-ritytan i husritaren. Knappen "3D bredvid" i ritverktygsraden delar
// ritytan i två: planritningen till vänster, en enkel 3D-modell av samma ritning till höger (under på smal skärm).
// 3D följer varje ändring direkt (väggar, dörr- och fönsterhål, rum, takhöjd, våningar) men sparar ingenting och rör
// inte kortets stora 3D-scen – den byts först med "Visa min ritning i 3D". Våningarna upp till den man ritar visas;
// det valda (vägg/rum/öppning) lyser gult i båda vyerna. Dra/pilar vrider, scroll/+ − zoomar. Laddas lat (~12 kB) från
// fn/ritare.js (r3Stubb); valet "3D bredvid" minns per webbläsare (sg_r3_bredvid).
// N15-28b: tak (platt/sadel, samma regler som byggHus i fn/planbygge.js) och tomt som tillval – två växlingsknappar i
// 3D-vyn, valen minns per webbläsare (sg_r3_tillval). En lägenhet har varken eget tak eller tomt: knapparna döljs.
// N15-28c: "Se inifrån" – kameran ställs i det valda rummet i ögonhöjd (1,6 m), dra/pilar ser sig om, + − zoomar (bildvinkel),
// Esc eller knappen tar en tillbaka till översikten. Bytet sker direkt utan animering (alltså även vid reducerad rörelse).
import * as THREE from "../three.module.min.js";
import { inuti } from "./planbygge.js";

const OGA = 1.6, HJ = "Tryck på en vägg, ett fönster eller ett rum för att välja det. Dra eller använd piltangenterna för att vrida, scrolla eller + och − för att zooma. Välj ett rum och sedan Se inifrån för att ställa dig i det. 3D sparas inte – det gör \"Spara ritningen\".";
const BG = 0x0b0f1c, VAL = 0xffd27a, MIN_EL = 0.12, MAX_EL = 1.45;
export const R3_MINNE = "sg_r3_bredvid", R3_TILLVAL = "sg_r3_tillval";

export const R3_CSS = `
  .rtyta.r3pa{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto auto;column-gap:8px}
  .rtyta.r3pa>:not(.rtcv):not(.r3vy){grid-column:1/-1}
  .rtyta.r3pa .rtcv{height:100%;min-height:260px}
  .r3vy{min-height:260px;display:flex;flex-direction:column;gap:4px}
  .r3ram{position:relative;flex:1 1 0;min-height:220px}
  .r3vy[hidden]{display:none}
  .r3vy .r3knapp{display:flex;gap:8px;flex-wrap:wrap}.r3vy .r3knapp>[hidden]{display:none}
  .r3vy canvas{position:absolute;inset:0;height:100%;width:100%;display:block;border-radius:var(--sg-r);border:1px solid var(--sg-kant);touch-action:none;cursor:grab;box-sizing:border-box}
  .r3vy canvas:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .r3vy .r3not{position:absolute;left:8px;top:6px;margin:0;padding:2px 8px;border-radius:var(--sg-r);background:var(--sg-yta-panel);color:var(--sg-text);font-size:var(--sg-fs-s,12px);pointer-events:none}
  .r3vy .r3tom{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);margin:0;padding:8px 12px;border-radius:var(--sg-r);background:var(--sg-yta-panel);color:var(--sg-text);text-align:center;pointer-events:none}
  @media (max-width:860px){.rtyta.r3pa{display:flex}.rtyta.r3pa .rtcv{height:min(60vh,520px)}.r3ram{flex:none;height:min(45vh,380px)}}
`;

// sex- eller åttahörnig kropp (prisma/låda) av hörnpunkter [x, y, z]: övre ytan + samma ytor förskjutna nedåt
const HEX = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0];
const PRI = [0, 1, 2, 3, 5, 4, 0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 2, 3, 0];
const kropp = (q) => {
  const geo = new THREE.BufferGeometry(), ix = q.length === 8 ? HEX : PRI;
  geo.setAttribute("position", new THREE.Float32BufferAttribute(ix.flatMap((i) => q[i]), 3)); geo.computeVertexNormals(); return geo;
};
const lada = (geo, mat, cx, cy, cz, rotY) => { const m = new THREE.Mesh(geo, mat); m.position.set(cx, cy, cz); m.rotation.y = rotY; return m; };

export const r3Metoder = {
  r3Init() {   // anropas när ritytan ritats om (ny DOM): koppla knappen och visa 3D om den var vald
    let pa = false; try { pa = localStorage.getItem(R3_MINNE) === "1"; } catch (e) {}
    this.r3Satt(pa, false);
  },
  r3Vaxla() { this.r3Satt(!this.r3pa, true); },
  r3Tillval() { let t = {}; try { t = JSON.parse(localStorage.getItem(R3_TILLVAL) || "{}") || {}; } catch (e) {} return { tak: !!t.tak, tomt: !!t.tomt }; },
  r3Vaxla2(vad) {   // N15-28b: "Tak" / "Tomt" av/på; valet minns i den här webbläsaren
    const t = this.r3Tillval(); t[vad] = !t[vad];
    try { localStorage.setItem(R3_TILLVAL, JSON.stringify(t)); } catch (e) {}
    const b = this.dlg && this.dlg.querySelector(`[data-r3="${vad}"]`); if (b) b.setAttribute("aria-pressed", String(t[vad]));
    this.r3Uppd(true); if (this.r3) { cancelAnimationFrame(this.r3.raf); this.r3Bygg(); this.r3Rita(); }   // direkt, inte nästa bildruta
    const ingetTak = vad === "tak" && t.tak && this.plan.tak === "inget";
    this.meddela(ingetTak ? "Ritningen har inget tak. Välj platt tak eller sadeltak under Huset så syns det i 3D."
      : `${vad === "tak" ? "Taket" : "Tomten"} ${t[vad] ? "visas" : "visas inte"} i 3D bredvid.`);
  },
  r3Satt(pa, spara) {
    const yta = this.dlg && this.dlg.querySelector(".rtyta"), vy = yta && yta.querySelector(".r3vy"), kn = this.dlg && this.dlg.querySelector('[data-rt="r3"]');
    if (!yta || !vy) return;
    this.r3pa = pa;
    if (spara) { try { localStorage.setItem(R3_MINNE, pa ? "1" : "0"); } catch (e) {} }
    if (kn) kn.setAttribute("aria-pressed", String(pa));
    yta.classList.toggle("r3pa", pa); vy.hidden = !pa;
    if (pa) { this.r3Skapa(vy); this.r3Uppd(true); } else this.r3Stang();
    this.rita();   // 2D-ytan fick en annan bredd
    if (spara) this.meddela(pa ? "3D visas bredvid ritningen. Den följer det du ritar men sparar ingenting." : "3D bredvid är avstängd.");
  },
  r3Skapa(vy) {
    if (this.r3 && this.r3.cv.isConnected) return;
    this.r3Stang();
    vy.innerHTML = `<div class="r3ram"><canvas id="r3cv" tabindex="0" role="application" aria-roledescription="3D-förhandsvisning" aria-describedby="r3hj"></canvas>
      <p class="r3not" aria-hidden="true">3D · förhandsvisning</p><p class="r3tom" hidden>Rita en vägg så syns den här i 3D.</p></div>
      <div class="r3knapp" role="group" aria-label="Visa i 3D"><button type="button" class="rtk" data-r3="tak" aria-pressed="false">Tak</button><button type="button" class="rtk" data-r3="tomt" aria-pressed="false">Tomt</button><button type="button" class="rtk" data-r3="inne">Se inifrån</button></div>
      <p class="rthj" id="r3hj">${HJ}</p>`;
    const cv = vy.querySelector("canvas");
    vy.querySelector(".r3knapp").addEventListener("click", (e) => { const b = e.target.closest("[data-r3]"); if (b) b.dataset.r3 === "inne" ? this.r3Inifran() : this.r3Vaxla2(b.dataset.r3); });
    let ren; try { ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) {
      vy.querySelector(".r3tom").hidden = false; vy.querySelector(".r3tom").textContent = "3D går inte att visa i den här webbläsaren (WebGL saknas)."; return;
    }
    ren.setClearColor(BG);
    const sc = new THREE.Scene(), kam = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
    sc.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a3328, 1.6));
    const sol = new THREE.DirectionalLight(0xffffff, 1.4); sol.position.set(-12, 20, 9); sc.add(sol);
    const grupp = new THREE.Group(); sc.add(grupp);
    const mat = {
      vagg: new THREE.MeshLambertMaterial({ color: 0xf6f1e8 }), granne: new THREE.MeshLambertMaterial({ color: 0xb9b3a8 }),
      golv: new THREE.MeshLambertMaterial({ color: 0xdcbd90, side: THREE.DoubleSide }), balkong: new THREE.MeshLambertMaterial({ color: 0xc8c5bc, side: THREE.DoubleSide }),
      glas: new THREE.MeshLambertMaterial({ color: 0x7fb6ff, transparent: true, opacity: 0.45 }), val: new THREE.MeshLambertMaterial({ color: VAL, emissive: 0x4a3300, side: THREE.DoubleSide }),
      under: new THREE.MeshLambertMaterial({ color: 0xf6f1e8, transparent: true, opacity: 0.35 }),
      tak: new THREE.MeshLambertMaterial({ color: 0x5b5f66, side: THREE.DoubleSide }), gavel: new THREE.MeshLambertMaterial({ color: 0xf6f1e8, side: THREE.DoubleSide }),
      mark: new THREE.MeshLambertMaterial({ color: 0xcfe5b0 }),
    };
    this.r3 = { cv, ren, sc, kam, grupp, mat, az: -0.7, el: 0.75, dist: 20, mitt: new THREE.Vector3(), nyckel: "", raf: 0, auto: true, inne: null };
    this.r3Lyssna();
    this.r3ro = new ResizeObserver(() => this.r3Rita()); this.r3ro.observe(cv);
  },
  r3Stang() {
    if (this.r3ro) { this.r3ro.disconnect(); this.r3ro = null; }
    const r = this.r3; if (!r) return;
    cancelAnimationFrame(r.raf); this.r3Tom();
    Object.values(r.mat).forEach((m) => m.dispose());
    try { r.ren.dispose(); r.ren.forceContextLoss(); } catch (e) {}
    this.r3 = null;
  },
  r3Tom() { const g = this.r3 && this.r3.grupp; if (!g) return; for (const m of g.children) m.geometry.dispose(); g.clear(); },
  // ---------- modellen ----------
  r3Uppd(tvinga) {   // anropas efter varje 2D-ritning: bygg om bara om ritningen, våningen eller valet ändrats
    const r = this.r3; if (!r || !this.r3pa) return;
    if (!r.cv.isConnected) { this.r3Stang(); return; }
    const pl = this.plan, nyc = JSON.stringify([pl.vaggar, pl.oppningar, pl.rum, pl.takhojd, pl.tak, pl.taklutning, pl.nock, pl.byggnad, this.r3Tillval(), this.van, this.vald]);
    if (!tvinga && nyc === r.nyckel) return;
    r.nyckel = nyc;
    cancelAnimationFrame(r.raf); r.raf = requestAnimationFrame(() => { this.r3Bygg(); this.r3Rita(); });
  },
  r3Bygg() {
    const r = this.r3; if (!r) return;
    this.r3Tom();
    const pl = this.plan, H = pl.takhojd, VH = H + 0.3, van = this.van || 0, v = this.vald || {}, g = r.grupp, m = r.mat;
    const vaggar = pl.vaggar.filter((w) => (w.van || 0) <= van), wid = new Set(vaggar.map((w) => w.id));
    const opp = pl.oppningar.filter((o) => wid.has(o.vagg)), rum = pl.rum.filter((x) => (x.van || 0) <= van);
    const box = new THREE.Box3();
    for (const w of vaggar) {
      const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], L = Math.hypot(dx, dz); if (L < 0.01) continue;
      const rot = -Math.atan2(dz, dx), ux = dx / L, uz = dz / L, Y = (w.van || 0) * VH;
      const vald = (v.typ === "vagg" && v.id === w.id), undre = (w.van || 0) < van;
      const mv = vald ? m.val : undre ? m.under : w.sida === "granne" ? m.granne : m.vagg;
      const wv = undre ? null : { typ: "vagg", id: w.id };   // N15-28a: vad ett tryck i 3D väljer (våningarna under går inte att välja)
      const bit = (s0, s1, y0, y1, mt = mv, tj = w.t, tv = wv) => {   // en låda längs väggen från s0 till s1 (m), y0–y1 över golvet
        if (s1 - s0 < 0.005 || y1 - y0 < 0.005) return;
        const s = (s0 + s1) / 2, me = lada(new THREE.BoxGeometry(s1 - s0, y1 - y0, tj), mt, w.a[0] + ux * s, Y + (y0 + y1) / 2, w.a[1] + uz * s, rot);
        me.userData.v = tv; g.add(me); box.expandByObject(me);
      };
      const hal = opp.filter((o) => o.vagg === w.id).sort((a, b) => a.pos - b.pos);
      let s = 0;
      for (const o of hal) {
        const s0 = Math.max(0, o.pos - o.bredd / 2), s1 = Math.min(L, o.pos + o.bredd / 2), y0 = o.brost, y1 = Math.min(H, o.brost + o.hojd);
        bit(s, s0, 0, H);
        const ov = v.typ === "opp" && v.id === o.id;
        bit(s0, s1, 0, y0); bit(s0, s1, y1, H);
        if (ov) bit(s0, s1, y0, y1, m.val, w.t * 0.5, { typ: "opp", id: o.id });
        else if (o.typ === "fonster" && !undre) bit(s0, s1, y0, y1, m.glas, 0.03, { typ: "opp", id: o.id });
        s = Math.max(s, s1);
      }
      bit(s, L, 0, H);
    }
    for (const x of rum) {
      if (!x.p || x.p.length < 3) continue;
      const sh = new THREE.Shape(x.p.map(([px, pz]) => new THREE.Vector2(px, -pz))), geo = new THREE.ShapeGeometry(sh);
      geo.rotateX(-Math.PI / 2);   // (x, −z) i formen → golv i x/z med normalen uppåt
      const mt = v.typ === "rum" && v.id === x.id && !(r.inne && r.inne.id === x.id) ? m.val : x.typ === "balkong" ? m.balkong : m.golv;
      const me = new THREE.Mesh(geo, mt); me.position.y = (x.van || 0) * VH + 0.01; me.userData.v = (x.van || 0) === van ? { typ: "rum", id: x.id } : null; g.add(me); box.expandByObject(me);
    }
    const lgh = !!(pl.byggnad && pl.byggnad.typ === "lagenhet"), tv = this.r3Tillval(), kn = r.cv.closest(".r3vy").querySelector(".r3knapp");
    if (kn) for (const b of kn.querySelectorAll("[data-r3=tak],[data-r3=tomt]")) { b.hidden = lgh; b.setAttribute("aria-pressed", String(!!tv[b.dataset.r3])); }
    const medTak = !lgh && tv.tak && !box.isEmpty() && this.r3Tak(vaggar, rum, van, VH, box);
    const medTomt = !lgh && tv.tomt && !box.isEmpty() && this.r3Tomt(box);
    const tom = box.isEmpty(), tomEl = r.cv.parentElement.querySelector(".r3tom");
    if (tomEl) tomEl.hidden = !tom;
    if (!tom) {
      const c = box.getCenter(new THREE.Vector3()), st = box.getSize(new THREE.Vector3());
      const ny = Math.max(4, Math.hypot(st.x, st.z) * 1.15 + st.y);
      if (r.auto || Math.abs(ny - r.ram) > r.ram * 0.4) { r.mitt.copy(c); r.dist = ny; r.ram = ny; r.auto = false; }
      else r.mitt.copy(c);   // mitten följer ritningen; avståndet behålls om man zoomat själv
    }
    const pVan = new Set(vaggar.filter((w) => (w.van || 0) === van).map((w) => w.id)), n = (t) => opp.filter((o) => o.typ === t && pVan.has(o.vagg)).length;
    const pa = (a) => a.filter((q) => (q.van || 0) === van).length;
    r.cv.setAttribute("aria-label", tom ? "3D-förhandsvisning: inget ritat ännu"
      : `3D-förhandsvisning av ${this.vanNamn ? this.vanNamn(van) : "våningen"}${van ? " med våningarna under" : ""}: ${pa(vaggar)} väggar, ${pa(rum)} rum, ${n("dorr")} dörrar och ${n("fonster")} fönster${medTak ? ", med tak" : ""}${medTomt ? ", med tomt" : ""}`);
    if (r.inne) {   // N15-28c: rummet finns kvar på den här våningen? Ställ kameran i dess mitt i ögonhöjd, annars tillbaka till översikten
      const x = rum.find((q) => q.id === r.inne.id && (q.van || 0) === van && q.p && q.p.length > 2);
      if (x) { const n2 = x.p.length; r.inne.pos = new THREE.Vector3(x.p.reduce((s, q) => s + q[0], 0) / n2, van * VH + Math.min(OGA, H - 0.15), x.p.reduce((s, q) => s + q[1], 0) / n2); r.inne.namn = x.namn || "rummet"; }
      else { r.inne = null; this.meddela("Rummet finns inte på den här våningen längre. 3D visar översikten."); }
    }
    this.r3Knapp();
  },
  r3Knapp() {   // N15-28c: knappens text, hjälptexten och skärmläsarnamnet följer läget (översikt eller inifrån)
    const r = this.r3, vy = r.cv.closest(".r3vy"), b = vy.querySelector('[data-r3="inne"]'), hj = vy.querySelector("#r3hj"), i = r.inne;
    if (b) b.textContent = i ? "Tillbaka till översikten" : "Se inifrån";
    if (hj) hj.textContent = i ? `Du står i ${i.namn} i ögonhöjd. Dra eller använd piltangenterna för att se dig om, + och − för att zooma, 0 för rakt fram och Esc för översikten.` : HJ;
    if (i) r.cv.setAttribute("aria-label", `3D inifrån ${i.namn} i ögonhöjd`);
  },
  r3Inifran() {   // N15-28c: växla mellan översikten och att stå i det valda rummet
    const r = this.r3; if (!r) return;
    if (r.inne) { r.inne = null; this.r3Bygg(); this.r3Rita(); this.meddela("Tillbaka till översikten."); return; }
    const v = this.vald, van = this.van || 0, x = v && v.typ === "rum" && this.plan.rum.find((q) => q.id === v.id && (q.van || 0) === van);
    if (!x) { this.meddela("Välj ett rum först – tryck på det i ritningen eller i 3D – och tryck sedan på Se inifrån."); return; }
    r.inne = { id: x.id, az: r.az, el: 0, fov: 70 };   // tittar åt samma håll som översikten gjorde
    cancelAnimationFrame(r.raf); this.r3Bygg(); this.r3Rita();
    this.meddela(`Du står i ${r.inne.namn}. Dra eller använd piltangenterna för att se dig om. Esc tar dig tillbaka till översikten.`);
  },
  r3Tomt(box) {   // N15-28b: tomten som i byggHus – ritningens ruta + 8 m runt om, grön mark strax under golvet
    const st = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), K = 8;
    const me = lada(new THREE.BoxGeometry(st.x + 2 * K, 0.1, st.z + 2 * K), this.r3.mat.mark, c.x, box.min.y - 0.06, c.z, 0);
    me.userData.v = null; this.r3.grupp.add(me); return true;
  },
  r3Tak(vaggar, rum, van, VH, box) {   // N15-28b: samma regler som byggHus (fn/planbygge.js): platt tak över rum som inget rum ovanför
    // täcker; sadeltak över översta våningens yttre rektangel med 30 cm takfot och gavelspetsar. Visas för våningarna upp till den man ritar.
    const pl = this.plan, H = pl.takhojd, g = this.r3.grupp, m = this.r3.mat, typ = pl.tak, alla = pl.vaggar;
    if (typ === "inget" || !alla.length) return false;
    const toppV = Math.max(...alla.map((w) => w.van || 0)), mitt = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
    let n = 0;
    const lagg = (geo, mt) => { const me = new THREE.Mesh(geo, mt); me.userData.v = null; g.add(me); box.expandByObject(me); n++; };
    for (const x of rum) {
      if (!x.p || x.p.length < 3 || x.typ === "balkong") continue;
      const xv = x.van || 0, tackt = pl.rum.some((q) => (q.van || 0) === xv + 1 && q.p && (inuti(mitt(q.p), x.p) || inuti(mitt(x.p), q.p)));
      if (tackt || !(typ === "platt" || xv < toppV)) continue;
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(x.p.map(([px, pz]) => new THREE.Vector2(px, -pz))), { depth: 0.2, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2); geo.translate(0, xv * VH + H, 0); lagg(geo, m.tak);
    }
    if (typ === "sadel" && toppV <= van) {
      const VW = alla.filter((w) => (w.van || 0) === toppV), TH = toppV * VH + H, hv = Math.max(...VW.map((w) => w.t)) / 2, P = VW.flatMap((w) => [w.a, w.b]);
      const X0 = Math.min(...P.map((q) => q[0])) - hv, X1 = Math.max(...P.map((q) => q[0])) + hv, Z0 = Math.min(...P.map((q) => q[1])) - hv, Z1 = Math.max(...P.map((q) => q[1])) + hv;
      const lx = pl.nock === "x" || (pl.nock !== "z" && X1 - X0 >= Z1 - Z0);
      const [A0, A1, B0, B1] = lx ? [X0, X1, Z0, Z1] : [Z0, Z1, X0, X1], Bm = (B0 + B1) / 2, tn = Math.tan((pl.taklutning || 27) * Math.PI / 180), U = 0.3, TJ = 0.18;
      const yR = TH + (Bm - B0) * tn, yE = TH - U * tn, C = (a, y, b) => (lx ? [a, y, b] : [b, y, a]);
      for (const [ut, inn] of [[B0 - U, Bm], [B1 + U, Bm]]) {
        const ovre = [C(A0 - U, yE, ut), C(A1 + U, yE, ut), C(A1 + U, yR, inn), C(A0 - U, yR, inn)];
        lagg(kropp([...ovre, ...ovre.map((q) => [q[0], q[1] - TJ, q[2]])]), m.tak);
      }
      for (const [a, a2] of [[A0, A0 + 2 * hv], [A1, A1 - 2 * hv]]) {
        const tri = (x) => [C(x, TH, B0), C(x, TH, B1), C(x, yR - TJ, Bm)];
        lagg(kropp([...tri(a), ...tri(a2)]), m.gavel);
      }
    }
    return n > 0;
  },
  r3Rita() {
    const r = this.r3; if (!r || !r.cv.isConnected) return;
    const b = r.cv.getBoundingClientRect(); if (!b.width || !b.height) return;
    const d = Math.min(window.devicePixelRatio || 1, 2);
    if (r.cv.width !== Math.round(b.width * d) || r.cv.height !== Math.round(b.height * d)) { r.ren.setPixelRatio(d); r.ren.setSize(b.width, b.height, false); }
    const i = r.inne && r.inne.pos;
    r.kam.fov = i ? r.inne.fov : 40; r.kam.aspect = b.width / b.height; r.kam.updateProjectionMatrix();
    if (i) {   // N15-28c: inifrån – kameran står still i rummet och vrids (az = sidled, el = upp/ner)
      const ce = Math.cos(r.inne.el);
      r.kam.position.copy(i); r.kam.lookAt(i.x - ce * Math.sin(r.inne.az), i.y + Math.sin(r.inne.el), i.z - ce * Math.cos(r.inne.az));
      r.ren.render(r.sc, r.kam); return;
    }
    const ce = Math.cos(r.el);
    r.kam.position.set(r.mitt.x + r.dist * ce * Math.sin(r.az), r.mitt.y + r.dist * Math.sin(r.el), r.mitt.z + r.dist * ce * Math.cos(r.az));
    r.kam.lookAt(r.mitt);
    r.ren.render(r.sc, r.kam);
  },
  r3Valj(px, py) {   // N15-28a: tryck i 3D → samma val som ett tryck i 2D (vägg, dörr/fönster eller rum på den här våningen)
    const r = this.r3, b = r.cv.getBoundingClientRect(), rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(((px - b.left) / b.width) * 2 - 1, -((py - b.top) / b.height) * 2 + 1), r.kam);
    const h = rc.intersectObjects(r.grupp.children, false).find((x) => x.object.userData.v), t = h ? { ...h.object.userData.v } : null;
    this.vald = t; if (t) { this.verktyg = "valj"; this.uppdVerktyg(); }
    this.ritaSida(); this.rita(); this.lage(this.valtText(t), true);
  },
  // ---------- styrning: dra, scroll, tangenter ----------
  r3Lyssna() {
    const r = this.r3, cv = r.cv; let drag = null;
    const vrid = (daz, del, dra) => {   // inifrån: dra flyttar bilden med fingret (som en panoramabild), pilarna vrider huvudet
      const i = r.inne;
      if (i) { i.az += dra ? -daz : daz; i.el = Math.min(1.2, Math.max(-1.2, i.el + del)); }
      else { r.az += daz; r.el = Math.min(MAX_EL, Math.max(MIN_EL, r.el + del)); }
      this.r3Rita();
    };
    const zoom = (f) => { if (r.inne) r.inne.fov = Math.min(90, Math.max(30, r.inne.fov * f)); else r.dist = Math.min(150, Math.max(2, r.dist * f)); this.r3Rita(); };
    cv.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }; cv.setPointerCapture(e.pointerId); cv.style.cursor = "grabbing"; });
    cv.addEventListener("pointermove", (e) => { if (!drag) return; vrid(-(e.clientX - drag.x) * 0.008, (e.clientY - drag.y) * 0.006, true); drag = { ...drag, x: e.clientX, y: e.clientY }; });
    const slapp = (e) => {   // N15-28a: ett kort tryck utan att dra väljer det som trycktes på, precis som i 2D
      const d = drag; drag = null; cv.style.cursor = "";
      if (d && e.type === "pointerup" && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6 && performance.now() - d.t < 600) this.r3Valj(e.clientX, e.clientY);
    };
    cv.addEventListener("pointerup", slapp); cv.addEventListener("pointercancel", slapp);
    cv.addEventListener("wheel", (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12); }, { passive: false });
    cv.addEventListener("keydown", (e) => {
      const k = e.key, st = e.shiftKey ? 0.05 : 0.2;
      if (k === "ArrowLeft") vrid(st, 0); else if (k === "ArrowRight") vrid(-st, 0);
      else if (k === "ArrowUp") vrid(0, st / 2); else if (k === "ArrowDown") vrid(0, -st / 2);
      else if (k === "+" || k === "=") zoom(1 / 1.2); else if (k === "-") zoom(1.2);
      else if (r.inne && (k === "0" || k === "Home")) { r.inne.el = 0; r.inne.fov = 70; this.r3Rita(); }
      else if (r.inne && k === "Escape") this.r3Inifran();
      else if (k === "0" || k === "Home") { r.az = -0.7; r.el = 0.75; r.auto = true; this.r3Bygg(); this.r3Rita(); }
      else return;
      e.preventDefault(); e.stopPropagation();
    });
  },
};
