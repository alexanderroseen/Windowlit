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
import { inside, normPlan, planParts, planMode, bodyOf } from "./planbygge.js";

const EYE = 1.6, HJ = "Tryck på en vägg, ett fönster eller ett rum för att välja det. Dra eller använd piltangenterna för att vrida, scrolla eller + och − för att zooma. Välj ett rum och sedan Se inifrån för att ställa dig i det. 3D sparas inte – det gör \"Spara ritningen\".";
const BG = 0x0b0f1c, CHOICE = 0xffd27a, MIN_EL = 0.12, MAX_EL = 1.45;
/** HB-P2C-F2: byggnadernas lutande tak (samma byggare som kortet) i ritningens egna meter; lib = planbygge-tak.js */
export function bodyRoofs(lib, plan) {
  const d = { object: [], groups: { roof: [] }, snow: {}, material: {} }, { dx, dz } = planMode(plan);
  lib.buildAllRoof(d, plan);
  return d.object.flatMap((o) => o.d.map((s) => ({ gable: s.m === "wall", i: s.i, p: s.p.map((v, j) => v / 100 - (j % 3 === 0 ? dx : j % 3 === 2 ? dz : 0)) })));
}

export const R3_MEMORY = "sg_r3_bredvid", R3_OPTION = "sg_r3_tillval";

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
const body = (q) => {
  const geo = new THREE.BufferGeometry(), ix = q.length === 8 ? HEX : PRI;
  geo.setAttribute("position", new THREE.Float32BufferAttribute(ix.flatMap((i) => q[i]), 3)); geo.computeVertexNormals(); return geo;
};
const drawer = (geo, mat, cx, cy, cz, rotationY) => { const m = new THREE.Mesh(geo, mat); m.position.set(cx, cy, cz); m.rotation.y = rotationY; return m; };

export const r3Methods = {
  r3Init() {   // anropas när ritytan ritats om (ny DOM): koppla knappen och visa 3D om den var vald
    let turnedOn = false; try { turnedOn = localStorage.getItem(R3_MEMORY) === "1"; } catch (e) {}
    this.r3Assign(turnedOn, false);
  },
  r3Toggle() { this.r3Assign(!this.r3on, true); },
  r3Option() { let t = {}; try { t = JSON.parse(localStorage.getItem(R3_OPTION) || "{}") || {}; } catch (e) {} return { roof: !!(t.roof ?? t.tak), plot: !!(t.plot ?? t.tomt) }; },
  r3Toggle2(what) {   // N15-28b: "Tak" / "Tomt" av/på; valet minns i den här webbläsaren
    const t = this.r3Option(); t[what] = !t[what];
    try { localStorage.setItem(R3_OPTION, JSON.stringify(t)); } catch (e) {}
    const b = this.dlg && this.dlg.querySelector(`[data-r3="${what}"]`); if (b) b.setAttribute("aria-pressed", String(t[what]));
    this.r3Upd(true); if (this.r3) { cancelAnimationFrame(this.r3.raf); this.r3Build(); this.r3Draw(); }   // direkt, inte nästa bildruta
    const noneRoof = what === "roof" && t.roof && this.plan.roof === "none";
    this.notify(noneRoof ? "Ritningen har inget tak. Välj platt tak eller sadeltak under Huset så syns det i 3D."
      : `${what === "roof" ? "Taket" : "Tomten"} ${t[what] ? "visas" : "visas inte"} i 3D bredvid.`);
  },
  r3Assign(turnedOn, save) {
    const surface = this.dlg && this.dlg.querySelector(".rtyta"), view = surface && surface.querySelector(".r3vy"), kn = this.dlg && this.dlg.querySelector('[data-rt="r3"]');
    if (!surface || !view) return;
    this.r3on = turnedOn;
    if (save) { try { localStorage.setItem(R3_MEMORY, turnedOn ? "1" : "0"); } catch (e) {} }
    if (kn) kn.setAttribute("aria-pressed", String(turnedOn));
    surface.classList.toggle("r3pa", turnedOn); view.hidden = !turnedOn;
    if (turnedOn) { this.r3Create(view); this.r3Upd(true); } else this.r3Close();
    this.draw();   // 2D-ytan fick en annan bredd
    if (save) this.notify(turnedOn ? "3D visas bredvid ritningen. Den följer det du ritar men sparar ingenting." : "3D bredvid är avstängd.");
  },
  r3Create(view) {
    if (this.r3 && this.r3.cv.isConnected) return;
    this.r3Close();
    view.innerHTML = `<div class="r3ram"><canvas id="r3cv" tabindex="0" role="application" aria-roledescription="3D-förhandsvisning" aria-describedby="r3hj"></canvas>
      <p class="r3not" aria-hidden="true">3D · förhandsvisning</p><p class="r3tom" hidden>Rita en vägg så syns den här i 3D.</p></div>
      <div class="r3knapp" role="group" aria-label="Visa i 3D"><button type="button" class="rtk" data-r3="roof" aria-pressed="false">Tak</button><button type="button" class="rtk" data-r3="plot" aria-pressed="false">Tomt</button><button type="button" class="rtk" data-r3="indoor">Se inifrån</button></div>
      <p class="rthj" id="r3hj">${HJ}</p>`;
    const cv = view.querySelector("canvas");
    view.querySelector(".r3knapp").addEventListener("click", (e) => { const b = e.target.closest("[data-r3]"); if (b) b.dataset.r3 === "indoor" ? this.r3Inside() : this.r3Toggle2(b.dataset.r3); });
    let clean; try { clean = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) {
      view.querySelector(".r3tom").hidden = false; view.querySelector(".r3tom").textContent = "3D går inte att visa i den här webbläsaren (WebGL saknas)."; return;
    }
    clean.setClearColor(BG);
    const sc = new THREE.Scene(), cctv = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
    sc.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a3328, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(-12, 20, 9); sc.add(sun);
    const group = new THREE.Group(); sc.add(group);
    const mat = {
      wall: new THREE.MeshLambertMaterial({ color: 0xf6f1e8 }), neighbour: new THREE.MeshLambertMaterial({ color: 0xb9b3a8 }),
      floor: new THREE.MeshLambertMaterial({ color: 0xdcbd90, side: THREE.DoubleSide }), balcony: new THREE.MeshLambertMaterial({ color: 0xc8c5bc, side: THREE.DoubleSide }),
      glass: new THREE.MeshLambertMaterial({ color: 0x7fb6ff, transparent: true, opacity: 0.45 }), choice: new THREE.MeshLambertMaterial({ color: CHOICE, emissive: 0x4a3300, side: THREE.DoubleSide }),
      under: new THREE.MeshLambertMaterial({ color: 0xf6f1e8, transparent: true, opacity: 0.35 }),
      roof: new THREE.MeshLambertMaterial({ color: 0x5b5f66, side: THREE.DoubleSide }), gable: new THREE.MeshLambertMaterial({ color: 0xf6f1e8, side: THREE.DoubleSide }),
      mark: new THREE.MeshLambertMaterial({ color: 0xcfe5b0 }),
    };
    this.r3 = { cv, clean, sc, cctv, group, mat, az: -0.7, el: 0.75, dist: 20, middle: new THREE.Vector3(), keyName: "", raf: 0, auto: true, indoor: null };
    this.r3Listen();
    this.r3ro = new ResizeObserver(() => this.r3Draw()); this.r3ro.observe(cv);
  },
  r3Close() {
    if (this.r3ro) { this.r3ro.disconnect(); this.r3ro = null; }
    const r = this.r3; if (!r) return;
    cancelAnimationFrame(r.raf); this.r3Empty();
    Object.values(r.mat).forEach((m) => m.dispose());
    try { r.clean.dispose(); r.clean.forceContextLoss(); } catch (e) {}
    this.r3 = null;
  },
  r3Empty() { const g = this.r3 && this.r3.group; if (!g) return; for (const m of g.children) m.geometry.dispose(); g.clear(); },
  // ---------- modellen ----------
  r3Upd(force) {   // anropas efter varje 2D-ritning: bygg om bara om ritningen, våningen eller valet ändrats
    const r = this.r3; if (!r || !this.r3on) return;
    if (!r.cv.isConnected) { this.r3Close(); return; }
    const pl = this.plan, keyNew = JSON.stringify([pl.wallList, pl.openings, pl.room, pl.ceilHeight, pl.roof, pl.roofPitch, pl.ridge, pl.building, pl.bodyList, this.r3Option(), this.storey, this.selected]);
    if (!force && keyNew === r.keyName) return;
    r.keyName = keyNew;
    cancelAnimationFrame(r.raf); r.raf = requestAnimationFrame(() => { this.r3Build(); this.r3Draw(); });
  },
  r3Build() {
    const r = this.r3; if (!r) return;
    this.r3Empty();
    const pl = this.plan, H = pl.ceilHeight, VH = H + 0.3, storey = this.storey || 0, v = this.selected || {}, g = r.group, m = r.mat;
    const wallList = pl.wallList.filter((w) => (w.storey || 0) <= storey), wid = new Set(wallList.map((w) => w.id));
    const opening = pl.openings.filter((o) => wid.has(o.wall)), room = pl.room.filter((x) => (x.storey || 0) <= storey);
    const box = new THREE.Box3();
    for (const w of wallList) {
      const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], L = Math.hypot(dx, dz); if (L < 0.01) continue;
      const rotation = -Math.atan2(dz, dx), ux = dx / L, uz = dz / L, Y = (w.storey || 0) * VH;
      const selected = (v.type === "wall" && v.id === w.id), bottomSide = (w.storey || 0) < storey;
      const mv = selected ? m.choice : bottomSide ? m.under : w.side === "neighbour" ? m.neighbour : m.wall;
      const wv = bottomSide ? null : { type: "wall", id: w.id };   // N15-28a: vad ett tryck i 3D väljer (våningarna under går inte att välja)
      const bit = (s0, s1, y0, y1, mt = mv, tj = w.t, tv = wv) => {   // en låda längs väggen från s0 till s1 (m), y0–y1 över golvet
        if (s1 - s0 < 0.005 || y1 - y0 < 0.005) return;
        const s = (s0 + s1) / 2, me = drawer(new THREE.BoxGeometry(s1 - s0, y1 - y0, tj), mt, w.a[0] + ux * s, Y + (y0 + y1) / 2, w.a[1] + uz * s, rotation);
        me.userData.v = tv; g.add(me); box.expandByObject(me);
      };
      const hole = opening.filter((o) => o.wall === w.id).sort((a, b) => a.pos - b.pos);
      let s = 0;
      for (const o of hole) {
        const s0 = Math.max(0, o.pos - o.width / 2), s1 = Math.min(L, o.pos + o.width / 2), y0 = o.sill, y1 = Math.min(H, o.sill + o.height);
        bit(s, s0, 0, H);
        const ov = v.type === "opening" && v.id === o.id;
        bit(s0, s1, 0, y0); bit(s0, s1, y1, H);
        if (ov) bit(s0, s1, y0, y1, m.choice, w.t * 0.5, { type: "opening", id: o.id });
        else if (o.type !== "door" && !bottomSide) bit(s0, s1, y0, y1, m.glass, 0.03, { type: "opening", id: o.id });
        s = Math.max(s, s1);
      }
      bit(s, L, 0, H);
    }
    for (const x of room) {
      if (!x.p || x.p.length < 3) continue;
      const sh = new THREE.Shape(x.p.map(([px, pz]) => new THREE.Vector2(px, -pz))), geo = new THREE.ShapeGeometry(sh);
      geo.rotateX(-Math.PI / 2);   // (x, −z) i formen → golv i x/z med normalen uppåt
      const mt = v.type === "room" && v.id === x.id && !(r.indoor && r.indoor.id === x.id) ? m.choice : x.type === "balcony" ? m.balcony : m.floor;
      const me = new THREE.Mesh(geo, mt); me.position.y = (x.storey || 0) * VH + 0.01; me.userData.v = (x.storey || 0) === storey ? { type: "room", id: x.id } : null; g.add(me); box.expandByObject(me);
    }
    const lgh = !!(pl.building && pl.building.type === "apartment"), tv = this.r3Option(), kn = r.cv.closest(".r3vy").querySelector(".r3knapp");
    if (kn) for (const b of kn.querySelectorAll("[data-r3=roof],[data-r3=plot]")) { b.hidden = lgh; b.setAttribute("aria-pressed", String(!!tv[b.dataset.r3])); }
    const withRoof = !lgh && tv.roof && !box.isEmpty() && this.r3Roof(wallList, room, storey, VH, box);
    const withPlot = !lgh && tv.plot && !box.isEmpty() && this.r3Plot(box);
    const empty = box.isEmpty(), emptyEl = r.cv.parentElement.querySelector(".r3tom");
    if (emptyEl) emptyEl.hidden = !empty;
    if (!empty) {
      const c = box.getCenter(new THREE.Vector3()), st = box.getSize(new THREE.Vector3());
      const fresh = Math.max(4, Math.hypot(st.x, st.z) * 1.15 + st.y);
      if (r.auto || Math.abs(fresh - r.frame) > r.frame * 0.4) { r.middle.copy(c); r.dist = fresh; r.frame = fresh; r.auto = false; }
      else r.middle.copy(c);   // mitten följer ritningen; avståndet behålls om man zoomat själv
    }
    const pStorey = new Set(wallList.filter((w) => (w.storey || 0) === storey).map((w) => w.id)), n = (t) => opening.filter((o) => o.type === t && pStorey.has(o.wall)).length;
    const turnedOn = (a) => a.filter((q) => (q.storey || 0) === storey).length;
    r.cv.setAttribute("aria-label", empty ? "3D-förhandsvisning: inget ritat ännu"
      : `3D-förhandsvisning av ${this.storeyName ? this.storeyName(storey) : "våningen"}${storey ? " med våningarna under" : ""}: ${turnedOn(wallList)} väggar, ${turnedOn(room)} rum, ${n("door")} dörrar och ${n("windowPane")} fönster${withRoof ? ", med tak" : ""}${withPlot ? ", med tomt" : ""}`);
    if (r.indoor) {   // N15-28c: rummet finns kvar på den här våningen? Ställ kameran i dess mitt i ögonhöjd, annars tillbaka till översikten
      const x = room.find((q) => q.id === r.indoor.id && (q.storey || 0) === storey && q.p && q.p.length > 2);
      if (x) { const n2 = x.p.length; r.indoor.pos = new THREE.Vector3(x.p.reduce((s, q) => s + q[0], 0) / n2, storey * VH + Math.min(EYE, H - 0.15), x.p.reduce((s, q) => s + q[1], 0) / n2); r.indoor.nameLabel = x.nameLabel || "rummet"; }
      else { r.indoor = null; this.notify("Rummet finns inte på den här våningen längre. 3D visar översikten."); }
    }
    this.r3Button();
  },
  r3Button() {   // N15-28c: knappens text, hjälptexten och skärmläsarnamnet följer läget (översikt eller inifrån)
    const r = this.r3, view = r.cv.closest(".r3vy"), b = view.querySelector('[data-r3="indoor"]'), hj = view.querySelector("#r3hj"), i = r.indoor;
    if (b) b.textContent = i ? "Tillbaka till översikten" : "Se inifrån";
    if (hj) hj.textContent = i ? `Du står i ${i.nameLabel} i ögonhöjd. Dra eller använd piltangenterna för att se dig om, + och − för att zooma, 0 för rakt fram och Esc för översikten.` : HJ;
    if (i) r.cv.setAttribute("aria-label", `3D inifrån ${i.nameLabel} i ögonhöjd`);
  },
  r3Inside() {   // N15-28c: växla mellan översikten och att stå i det valda rummet
    const r = this.r3; if (!r) return;
    if (r.indoor) { r.indoor = null; this.r3Build(); this.r3Draw(); this.notify("Tillbaka till översikten."); return; }
    const v = this.selected, storey = this.storey || 0, x = v && v.type === "room" && this.plan.room.find((q) => q.id === v.id && (q.storey || 0) === storey);
    if (!x) { this.notify("Välj ett rum först – tryck på det i ritningen eller i 3D – och tryck sedan på Se inifrån."); return; }
    r.indoor = { id: x.id, az: r.az, el: 0, fov: 70 };   // tittar åt samma håll som översikten gjorde
    cancelAnimationFrame(r.raf); this.r3Build(); this.r3Draw();
    this.notify(`Du står i ${r.indoor.nameLabel}. Dra eller använd piltangenterna för att se dig om. Esc tar dig tillbaka till översikten.`);
  },
  r3Plot(box) {   // N15-28b: tomten som i byggHus – ritningens ruta + 8 m runt om, grön mark strax under golvet
    const st = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), K = 8;
    const me = drawer(new THREE.BoxGeometry(st.x + 2 * K, 0.1, st.z + 2 * K), this.r3.mat.mark, c.x, box.min.y - 0.06, c.z, 0);
    me.userData.v = null; this.r3.group.add(me); return true;
  },
  r3Roof(wallList, room, storey, VH, box) {   // N15-28b: samma regler som byggHus (fn/planbygge.js): platt tak över rum som inget rum ovanför
    // täcker; sadeltak över översta våningens yttre rektangel med 30 cm takfot och gavelspetsar. Visas för våningarna upp till den man ritar.
    const pl = this.plan, H = pl.ceilHeight, g = this.r3.group, m = this.r3.mat, type = pl.roof, alla = pl.wallList;
    const own = alla.length ? normPlan(pl) : null, byBody = !!own && planParts(own).roof;   // HB-P2C-F2: byggnadernas egna tak
    if (!alla.length || (type === "none" && !byBody)) return false;
    const peakV = Math.max(...alla.map((w) => w.storey || 0)), middle = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
    let n = 0;
    const add = (geo, mt) => { const me = new THREE.Mesh(geo, mt); me.userData.v = null; g.add(me); box.expandByObject(me); n++; };
    for (const x of room) {
      if (!x.p || x.p.length < 3 || x.type === "balcony") continue;
      const xv = x.storey || 0, covered = pl.room.some((q) => (q.storey || 0) === xv + 1 && q.p && (inside(middle(q.p), x.p) || inside(middle(x.p), q.p)));
      const form = byBody ? bodyOf(own, x).roof.form : type;
      if (covered || !(form === "flat" || xv < peakV)) continue;
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(x.p.map(([px, pz]) => new THREE.Vector2(px, -pz))), { depth: 0.2, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2); geo.translate(0, xv * VH + H, 0); add(geo, m.roof);
    }
    if (byBody && peakV <= storey) {
      if (!this.roofLib) import("./planbygge-tak.js").then((t) => { this.roofLib = t; if (this.r3) this.r3Build(true); });
      else for (const s of bodyRoofs(this.roofLib, own)) {
        const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(s.p, 3)); geo.setIndex(s.i);
        const flat = geo.toNonIndexed(); geo.dispose(); flat.computeVertexNormals(); add(flat, s.gable ? m.gable : m.roof);
      }
    }
    if (!byBody && type === "gableRoof" && peakV <= storey) {
      const VW = alla.filter((w) => (w.storey || 0) === peakV), TH = peakV * VH + H, hv = Math.max(...VW.map((w) => w.t)) / 2, P = VW.flatMap((w) => [w.a, w.b]);
      const X0 = Math.min(...P.map((q) => q[0])) - hv, X1 = Math.max(...P.map((q) => q[0])) + hv, Z0 = Math.min(...P.map((q) => q[1])) - hv, Z1 = Math.max(...P.map((q) => q[1])) + hv;
      const lx = pl.ridge === "x" || (pl.ridge !== "z" && X1 - X0 >= Z1 - Z0);
      const [A0, A1, B0, B1] = lx ? [X0, X1, Z0, Z1] : [Z0, Z1, X0, X1], Bm = (B0 + B1) / 2, tn = Math.tan((pl.roofPitch || 27) * Math.PI / 180), U = 0.3, TJ = 0.18;
      const yR = TH + (Bm - B0) * tn, yE = TH - U * tn, C = (a, y, b) => (lx ? [a, y, b] : [b, y, a]);
      for (const [out, inn] of [[B0 - U, Bm], [B1 + U, Bm]]) {
        const upper = [C(A0 - U, yE, out), C(A1 + U, yE, out), C(A1 + U, yR, inn), C(A0 - U, yR, inn)];
        add(body([...upper, ...upper.map((q) => [q[0], q[1] - TJ, q[2]])]), m.roof);
      }
      for (const [a, a2] of [[A0, A0 + 2 * hv], [A1, A1 - 2 * hv]]) {
        const tri = (x) => [C(x, TH, B0), C(x, TH, B1), C(x, yR - TJ, Bm)];
        add(body([...tri(a), ...tri(a2)]), m.gable);
      }
    }
    return n > 0;
  },
  r3Draw() {
    const r = this.r3; if (!r || !r.cv.isConnected) return;
    const b = r.cv.getBoundingClientRect(); if (!b.width || !b.height) return;
    const d = Math.min(window.devicePixelRatio || 1, 2);
    if (r.cv.width !== Math.round(b.width * d) || r.cv.height !== Math.round(b.height * d)) { r.clean.setPixelRatio(d); r.clean.setSize(b.width, b.height, false); }
    const i = r.indoor && r.indoor.pos;
    r.cctv.fov = i ? r.indoor.fov : 40; r.cctv.aspect = b.width / b.height; r.cctv.updateProjectionMatrix();
    if (i) {   // N15-28c: inifrån – kameran står still i rummet och vrids (az = sidled, el = upp/ner)
      const ce = Math.cos(r.indoor.el);
      r.cctv.position.copy(i); r.cctv.lookAt(i.x - ce * Math.sin(r.indoor.az), i.y + Math.sin(r.indoor.el), i.z - ce * Math.cos(r.indoor.az));
      r.clean.render(r.sc, r.cctv); return;
    }
    const ce = Math.cos(r.el);
    r.cctv.position.set(r.middle.x + r.dist * ce * Math.sin(r.az), r.middle.y + r.dist * Math.sin(r.el), r.middle.z + r.dist * ce * Math.cos(r.az));
    r.cctv.lookAt(r.middle);
    r.clean.render(r.sc, r.cctv);
  },
  r3Choose(px, py) {   // N15-28a: tryck i 3D → samma val som ett tryck i 2D (vägg, dörr/fönster eller rum på den här våningen)
    const r = this.r3, b = r.cv.getBoundingClientRect(), rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(((px - b.left) / b.width) * 2 - 1, -((py - b.top) / b.height) * 2 + 1), r.cctv);
    const h = rc.intersectObjects(r.group.children, false).find((x) => x.object.userData.v), t = h ? { ...h.object.userData.v } : null;
    this.selected = t; if (t) { this.tools = "choose"; this.updTools(); }
    this.drawSide(); this.draw(); this.modeKey(this.pickedText(t), true);
  },
  // ---------- styrning: dra, scroll, tangenter ----------
  r3Listen() {
    const r = this.r3, cv = r.cv; let drag = null;
    const turn = (daz, part, pull) => {   // inifrån: dra flyttar bilden med fingret (som en panoramabild), pilarna vrider huvudet
      const i = r.indoor;
      if (i) { i.az += pull ? -daz : daz; i.el = Math.min(1.2, Math.max(-1.2, i.el + part)); }
      else { r.az += daz; r.el = Math.min(MAX_EL, Math.max(MIN_EL, r.el + part)); }
      this.r3Draw();
    };
    const zoom = (f) => { if (r.indoor) r.indoor.fov = Math.min(90, Math.max(30, r.indoor.fov * f)); else r.dist = Math.min(150, Math.max(2, r.dist * f)); this.r3Draw(); };
    cv.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }; cv.setPointerCapture(e.pointerId); cv.style.cursor = "grabbing"; });
    cv.addEventListener("pointermove", (e) => { if (!drag) return; turn(-(e.clientX - drag.x) * 0.008, (e.clientY - drag.y) * 0.006, true); drag = { ...drag, x: e.clientX, y: e.clientY }; });
    const release = (e) => {   // N15-28a: ett kort tryck utan att dra väljer det som trycktes på, precis som i 2D
      const d = drag; drag = null; cv.style.cursor = "";
      if (d && e.type === "pointerup" && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6 && performance.now() - d.t < 600) this.r3Choose(e.clientX, e.clientY);
    };
    cv.addEventListener("pointerup", release); cv.addEventListener("pointercancel", release);
    cv.addEventListener("wheel", (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12); }, { passive: false });
    cv.addEventListener("keydown", (e) => {
      const k = e.key, st = e.shiftKey ? 0.05 : 0.2;
      if (k === "ArrowLeft") turn(st, 0); else if (k === "ArrowRight") turn(-st, 0);
      else if (k === "ArrowUp") turn(0, st / 2); else if (k === "ArrowDown") turn(0, -st / 2);
      else if (k === "+" || k === "=") zoom(1 / 1.2); else if (k === "-") zoom(1.2);
      else if (r.indoor && (k === "0" || k === "Home")) { r.indoor.el = 0; r.indoor.fov = 70; this.r3Draw(); }
      else if (r.indoor && k === "Escape") this.r3Inside();
      else if (k === "0" || k === "Home") { r.az = -0.7; r.el = 0.75; r.auto = true; this.r3Build(); this.r3Draw(); }
      else return;
      e.preventDefault(); e.stopPropagation();
    });
  },
};
