import { phHtml } from "./ikoner.js";   // PR3-14: panelrubriken med ✕ (gemensam)
// Lamporna i 3D: armaturer, nya lampor, flytta, spara (sg_lampor_pos), glöd och ljus.
// GENOMGANG #16: flyttat ordagrant ur sg-hus-3d.js. Metoderna läggs på kortets klass (SgHus3d) med oförändrade namn,
// så this är kortet och anropen utifrån (Ångra flytt _angra*, fn/-modulerna, panelerna) fungerar som förut.
// Laddas statiskt av kortet; publicera_3dkort.py sätter ?v= på importen. Ladda aldrig upp filen på annat sätt.
import * as THREE from "../three.module.min.js";
import { LAGEN, lasPos, skrivPos, ytaUnder, platsText, lageStil } from "./placering.js";   // #26 steg 1: läge v2 + ytor
import { visaStatus } from "./stil.js";   // U4 F4: sparstatus i fast rad längst ned
import { kannIgen, byggGeometri, hojdFor, FAMILJER, laddaKatalog } from "./lampmodeller.js";   // 29b2: form efter modellnummer
import { FM_ID } from "./byggsats.js";
import { hornSken } from "./lampbojd.js";   // LM-12
import { formBild, kallaHtml, sokHtml, sokKoppla, sokStil } from "./lampsok.js";   // LM-4
import { spotPoster, spotSatt, spotObs } from "./spotar3d.js";   // en entitet, flera spotar som placeras var för sig
import { tecken, glodTex } from "../oversikt.js";
import { ljusTyp, ljusData, ljusFaktor, ljusB, ljusText, REF_INTENSITET, spotRiktText } from "./ljusdata.js";
import { Vaggsken } from "./vaggsken.js";   // N9 L4: väggsken och däckljus för lampor utan riktigt ljus
import { skapaPool, Ljusfordelning, koncentration, exponering } from "./ljusbudget.js";   // N9 L3: spotar, budget, övertoning, exponering   // N9 L1: ljusbudget efter lumen (bara med designflaggan)
const STARK_UTE = new Set(["kall", "vitvagg", "sken"]);   // strålkastare: längre räckvidd
let esc, lampFarg, tillHex, rumTempFranHA;   // från kortet, sätts av beroenden() innan kortet skapas
// långa lister lyser längs hela längden, inte i en punkt på mitten: null = vanlig lampa, [] = flera spotar i en lampa,
// annars listens sidor [{ x, z, len, v }] från mitten (en rak sträcka eller ett varv runt en rektangel; v = vridning)
function listTextur(kort) {   // jämnt längs listen, tonar ut uppåt, nedåt och mot ändarna
  const c = document.createElement("canvas"); c.width = 128; c.height = 64; const x = c.getContext("2d"), d = x.createImageData(128, 64);
  for (let j = 0; j < 64; j++) for (let i = 0; i < 128; i++) {
    const v = Math.max(0, 1 - Math.abs(j - 31.5) / 31.5), u = Math.min(1, (63.5 - Math.abs(i - 63.5)) / 24), o = (j * 128 + i) * 4;
    d.data[o] = d.data[o + 1] = d.data[o + 2] = 255; d.data[o + 3] = 150 * v * v * u * u * (3 - 2 * u);
  }
  x.putImageData(d, 0, 0); const t = tecken(c); kort._texturer.push(t); return t;
}
function strackning(m) {
  const g = m && m.geometry; if (!g) return null;
  if (g.userData.sidor !== undefined) return g.userData.sidor;
  if (m.isPoints) return (g.userData.sidor = []);   // ljuspunkter (decklights, slingor ute) är inga trianglar: utan detta blev omslutande rektangelns sidor "lister" ute på gräset
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox, x = b.max.x - b.min.x, z = b.max.z - b.min.z, len = Math.max(x, z);
  if (len <= 0.7) return (g.userData.sidor = null);
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, nr = (i) => (ix ? ix.getX(i) : i); let kant = 0;
  for (let i = 0; i < n; i += 3) for (let j = 0; j < 3; j++) { const a = nr(i + j), c = nr(i + (j + 1) % 3); kant = Math.max(kant, Math.hypot(p.getX(a) - p.getX(c), p.getZ(a) - p.getZ(c))); }
  if (kant < len * 0.5) return (g.userData.sidor = []);   // ingen yta löper längs lampan: spotar, inte en list
  const q = Math.PI / 2;
  return (g.userData.sidor = Math.min(x, z) < 0.1 ? [{ x: 0, z: 0, len, v: z > x ? q : 0 }]
    : [{ x: 0, z: -z / 2, len: x, v: 0 }, { x: 0, z: z / 2, len: x, v: 0 }, { x: -x / 2, z: 0, len: z, v: q }, { x: x / 2, z: 0, len: z, v: q }]);
}
// skenet runt en list: lodrätt mot väggen eller sockeln bakom, och på golvet när listen sitter lågt. Nära taket bara nedåt
function listSken(kort, scen, S, y) {
  const mat = new THREE.MeshBasicMaterial({ map: kort._listTex ||= listTextur(kort), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }); kort._allaMat.push(mat);
  const g = new THREE.Group(); g.name = "listsken";
  const plan = (nedat) => { const p = new THREE.PlaneGeometry(1, nedat ? 0.5 : 1); if (nedat) { p.translate(0, -0.25, 0); const u = p.attributes.uv; for (let i = 0; i < 4; i++) u.setY(i, u.getY(i) * 0.5); } return p; };
  const vagg = plan(y > 1.9), golv = y < 0.3 ? plan(false).rotateX(-Math.PI / 2) : null;
  for (const s of S) {
    const lagg = (geo, sy, sz, dy) => { const m = new THREE.Mesh(geo, mat); m.position.set(s.x, dy, s.z); m.rotation.y = s.v; m.scale.set(s.len * (S.length > 1 ? 1.05 : 1.25), sy, sz); m.renderOrder = 21; m.raycast = () => {}; g.add(m); };
    lagg(vagg, 0.9, 1, 0); if (golv) lagg(golv, 1, 0.5, 0.045 - y);   // L4b: golvranden smal
  }
  scen.add(g); return { g, mat, S };
}
export function beroenden(d) { ({ esc, lampFarg, tillHex, rumTempFranHA } = d); }

class Lampor3d {
  // ---------- flytta lampor i 3D (lagring: frontend system data sg_lampor_pos = { entitet: [x, z] } i meter, samma axlar som växterna) ----------
  // Bara lampor som är egna föremål i modellen (lampa_*) kan flyttas; höjden ändras inte. Husbilden följer med vid nästa ombyggnad (modell.py läser samma nyckel).
  _lampInit() {
    if (this._lampM) return;
    this._lampM = new Map(); this._lampFm = [];   // _lampFm (LM-4): tillagda lampor kopplade till en entitet, [entitet, L]. De flyttas i Inred, inte i Placera
    for (const [namn, ent] of Object.entries(this._data.krokar.lampobjekt)) {
      const meshes = this._meshPerNamn[namn] || [], box = new THREE.Box3();
      for (const m of meshes) box.union(m.geometry.boundingBox);
      if (!meshes.length || box.isEmpty()) continue;
      if (FM_ID.test(namn)) {
        const f = (this._fmLagring || {})[namn] || {}, lang = /^lm_(list|slinga|utespot|marklampor)$/.test(f.typ) && f.m[0] > 70;
        this._lampFm.push([ent, { namn, meshes, c0: box.getCenter(new THREE.Vector3()), fm: true, mark: null, golv: this._rumVid(f.x, f.z) ? f.y - (f.hojd || 0) / 100 : null,
          strack: lang ? (f.typ === "lm_list" ? f.horn ? hornSken(f, box.getCenter(new THREE.Vector3()).x, box.getCenter(new THREE.Vector3()).z) : [{ x: 0, z: 0, len: f.m[0] / 100, v: ((f.rikt || 0) * Math.PI) / 180 }] : []) : null }]);
        continue;
      }
      if ((this._data.krokar.runda || []).includes(namn)) {   // klotlampor: mjuk rund skuggning i stället för platta facetter
        const c = box.getCenter(new THREE.Vector3()), v = new THREE.Vector3();
        for (const m of meshes) { const P = m.geometry.attributes.position, N = m.geometry.attributes.normal; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).sub(c).normalize(); N.setXYZ(i, v.x, v.y, v.z); } N.needsUpdate = true; }
      }
      this._lampM.set(ent, { namn, meshes, c0: box.getCenter(new THREE.Vector3()), ymin0: box.min.y, ymax0: box.max.y, mark: null });
    }
    // utelampornas ljuspunkter (slingor, listor, spotar, vägglyktor): varje post flyttas som en helhet. Poster som följer ett träd
    // (spotarna vid Rudolph/syrénen) flyttas med trädet i Växter-läget.
    for (const u of this._ute || []) {
      const egen = !u.folj && this._lampM.get(u.ent[0]);
      if (egen) { (egen.sken ||= []).push(u.pts); if (u.pol) egen.sken.push(u.pol); continue; }   // utelampa med eget föremål (kloten): skenet följer med när den flyttas
      if (u.folj) continue;
      if (u.enskilda) { for (const [k, L] of spotPoster(u)) this._lampM.set(k, L); continue; }   // varje spot flyttas och sparas för sig
      const c = new THREE.Vector3(); let n = 0;
      if (u.pts.isPoints) { const a = u.pts.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) { c.x += a[i]; c.y += a[i + 1]; c.z += a[i + 2]; n++; } }
      else for (const ch of u.pts.children) { c.add(ch.position); n++; }
      if (!n) continue;
      this._lampM.set(u.ent[0], { namn: "ute_" + u.ent[0], meshes: [u.pts], c0: c.divideScalar(n), mark: null, ute: u, enkel: n === 1 });
    }
    for (const [ent, L] of Object.entries(this._nyaL || {})) this._lampM.set(ent, L);
    this._lampArmaturer();
  }

  // armaturer (takarm_, kronan_, mobel_golvlampa_ …, vägglyktornas armatur_) hör till närmaste lampa inom 0,9 m och följer med när den flyttas.
  // Vid ombyggnad ritar bygg.py armaturen på lampans sparade läge, så då är förskjutningen noll.
  _lampArmaturer() {
    const kand = [...this._lampM.entries()].filter(([, L]) => !L.ute || (L.enkel && !L.spot));
    const NAMN = { armatur_uppner_uppfarten: "light.lampan_vid_uppfarten", armatur_uppner_entren: "light.lampan_vid_entren_1", armatur_stralk: "light.stralkastare_uppfarten" };
    this._scen.updateMatrixWorld(true);
    const fam = {};
    for (const m of this._armMesh || []) (fam[m.name] ||= []).push(m);
    for (const [namn, ms] of Object.entries(fam)) {   // hela armaturen till en lampa: namnet om det pekar ut den, annars närmaste inom 0,9 m
      const mt = /^armatur_(?:altan|svart)_(.+)$/.exec(namn), ent = NAMN[namn] || (mt && "light." + mt[1]);
      let bast = ent && this._lampM.get(ent);
      if (!bast) {
        const box = new THREE.Box3(); for (const m of ms) box.union(new THREE.Box3().setFromObject(m));
        const c = box.getCenter(new THREE.Vector3());
        let bd = 0.9;
        for (const [, L] of kand) { const d = Math.hypot(c.x - L.c0.x, c.z - L.c0.z); if (d < bd) { bd = d; bast = L; } }
      }
      if (bast) for (const m of ms) (bast.arm ||= []).push({ m, x0: m.position.x, y0: m.position.y, z0: m.position.z });
    }
  }


  // ---------- nya lampor i HA: läggs in automatiskt ----------
  // Varje lampa (light.*) som har ett område i HA men saknas i modellen ritas av kortet: rutnät i områdets zon (samma som Zigbee-kartan),
  // höjd efter namnet, ingår i rummets panel och går att flytta med "Flytta lampor" (lagras i sg_lampor_pos som övriga). Grupper, status-LED och
  // segment hoppas över, liksom lampor i hus.json -> lampor_ej. Områden utan zon (eller lampor utan område) hamnar på en rad väster om huset.
  async _nyaLampor() {
    const h = this._hass, d = this._data;
    if (!h || !h.entities || !h.states || !this._scen || !d.zigbee) return;
    this._entRef = h.entities;
    if (d.ritad && rumTempFranHA) rumTempFranHA(d, h);   // husritaren: rummets termometer ur HA-området
    for (const L of Object.values(this._nyaL || {})) { this._slingNyBort(L); this._scen.remove(L.meshes[0]); L.meshes[0].geometry.dispose(); if (L.kontur) L.kontur.geometry.dispose(); if (L.mark) this._scen.remove(L.mark); this._lampM && this._lampM.delete(L.ent); }
    this._lampor = this._lampor.filter((l) => !(l.ny));
    for (const g of d.rumgrupper) g.ljus = g.ljus.filter((e) => !(g.nya || []).includes(e)); for (const g of d.rumgrupper) g.nya = [];
    this._nyaL = {};
    const kanda = new Set([...Object.values(d.krokar.lampobjekt), ...d.utelampor.flatMap((u) => u.ent), ...(d.lampor_ej || [])]);
    this._lampInit();
    for (const [e, L] of this._lampFm) {   // LM-4: en kopplad lampa räknas till rummet (HA-området, annars där den sitter)
      const q = h.entities[e], a = q && (q.area_id || (q.device_id && h.devices && h.devices[q.device_id] && h.devices[q.device_id].area_id)), r = (d.omraden || {})[a] || (this._rumVid(L.c0.x, L.c0.z) || {}).id;
      const g = r && !d.rumgrupper.some((x) => x.ljus.includes(e)) && d.rumgrupper.find((x) => x.rum.includes(r)); if (g) { g.ljus.push(e); g.nya.push(e); }
    }
    const omrade = (e) => e.area_id || (e.device_id && h.devices && h.devices[e.device_id] && h.devices[e.device_id].area_id) || null;
    const nya = [];
    for (const e of Object.values(h.entities)) {
      const id = e.entity_id, st = h.states[id];
      if (!id.startsWith("light.") || !st || kanda.has(id)) continue;
      if (st.attributes.entity_id || /segment|status_led|_dnd|do_not_disturb/.test(id)) continue;   // grupper m.m.
      const dev = e.device_id && h.devices ? h.devices[e.device_id] : null;
      nya.push({ id, area: omrade(e), dev, namn: ((st.attributes && st.attributes.friendly_name) || id).trim() });
    }
    this._nyaLista = nya;
    if (!nya.length) { this._entLista = null; if (this._lampFm.length) { this._tillamp(); this._uppdateraChips(); } return; }
    // NAV-N7b: läsningarna parallellt; katalogen (~340 kB) hämtas bara om någon lampa saknar handskriven modell (niva "kand" utan katalog = MODELLER)
    const [rPos, rVal] = await Promise.all([this._lasa("sg_lampor_pos").catch(() => null), this._lasa("sg_lampmodell").catch(() => undefined)]);
    const pos = rPos || {};
    this._lampModVal = rVal === undefined ? this._lampModVal || {} : rVal || {};   // 29b2: vald form, längd, vridning
    if (nya.some((n) => kannIgen(n.dev, n.namn, this._lampModVal[n.id]).niva !== "kand")) await laddaKatalog();
    const Z = d.zigbee, auto = this._zbAuto(nya.filter((n) => Z.zon[n.area]).map((n) => ({ id: n.id, area: n.area })));
    const g0 = (d.mark && d.mark.niva) || 0, ute = new Set(Z.ute || []);
    const farg = new THREE.Color((d.material.lampa || { c: "#f4eccb" }).c);
    let rad = 0;
    for (const n of nya) {
      let x, z;
      const a = auto[n.id];
      if (a) { [x, z] = this._zbTillM(a); } else { x = -2.2; z = 1.0 + 0.6 * rad++; }
      const ry = a ? (((d.rum || []).find((r) => r.id === (d.omraden || {})[n.area]) || {}).y || 0) : 0;   // ritat hus: rummets våning
      const arUte = ute.has(n.area), modell = kannIgen(n.dev, n.namn, this._lampModVal[n.id]);   // 29b2: formfamilj ur modellnumret
      const hojd = hojdFor(modell.fam, modell.matt, { ute: arUte, tak: d.takhojd || 2.5 }) + (arUte ? g0 : 0);
      const m = new THREE.MeshLambertMaterial({ color: farg, emissive: 0x000000, side: THREE.DoubleSide }); this._allaMat.push(m);
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); mesh.name = "lampa_" + n.id.split(".")[1]; mesh.castShadow = false;
      const p = pos[n.id];
      if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) { x = p[0]; z = p[1]; }
      mesh.position.set(x, 0, z);
      this._scen.add(mesh);
      const L = { ent: n.id, namn: mesh.name, meshes: [mesh], c0: new THREE.Vector3(0, hojd + ry, 0), mark: null, ny: true, dev: n.dev, lampNamn: n.namn, arUte, ry, g0 };
      this._lampForm(L, modell);
      this._nyaL[n.id] = L; this._lampor.push({ m, ent: n.id, ny: true });
      if (this._lampM) this._lampM.set(n.id, L);
      const rumId = (d.omraden || {})[n.area], g = rumId && d.rumgrupper.find((q) => q.rum.includes(rumId));
      if (g) { g.ljus.push(n.id); (g.nya ||= []).push(n.id); }
    }
    this._entLista = null;   // signaturen ska följa de nya lamporna
    this._slingNya();   // fn/slinga.js
    this._tillamp(); this._uppdateraChips(); this._ritaNu();
    if (this._lampFlytt || this._entPaKat("lampor")) { this._lampMarkering(); for (const L of Object.values(this._nyaL)) { if (L.mark) L.mark.visible = true; if (L.kontur) L.kontur.visible = true; } }
  }

  async _lampLas() {
    this._lampLast = true; this._lampKlar = false;
    this._lampInit(); this._lampLasFel = false;
    try {   // slingor/listor utomhus (flera ljuspunkter) sparas för sig i sg_utelampor_pos: bygget (modell.py) läser bara sg_lampor_pos
      const [r, u] = await Promise.all(["sg_lampor_pos", "sg_utelampor_pos"].map((key) => this._lasa(key).catch(() => { this._lampLasFel = true; return null; })));
      this._lampPos = Object.assign({}, r || {}, u || {});
    }
    catch (e) { this._lampPos = {}; }
    this._lampSesOver = [];
    if (this._scen) this._scen.updateMatrixWorld();
    for (let [ent, L] of [...this._lampM]) {
      if (this._slingLas(ent)) continue;   // egen form (fn/slinga.js)
      if (L.form) { this._slingSatt(ent, null); L = this._lampM.get(ent); }   // formen är borta ur det lästa (import)
      const p = lasPos(this._lampPos[ent]);
      this._lampGrund(L);
      if (!p) { if (!L.ute && L.lage === "auto") this._lampSatt(ent, L.c0.x, L.c0.z); continue; }   // står på en yta: ställ den på ytan
      if (!L.ute) Object.assign(L, { lage: (p.lage !== "oppning" && p.lage) || L.grund.lage, h: Number.isFinite(p.h) ? p.h : L.h, pa: p.pa || null });
      this._lampSatt(ent, p.x, p.z);
      if (L.saknas) this._lampSesOver.push(ent);
    }
    this._lampKlar = true; this._slingFolj();
    const n = this._lampSesOver.length;   // UX-punkt 4: "Behöver ses över" – faller aldrig tyst till golvet
    if (n && this.arAdmin()) {
      this._meddelande(`${n === 1 ? "En lampa behöver" : n + " lampor behöver"} ses över: ytan ${n === 1 ? "den" : "de"} stod på finns inte längre (${this._lampSesOver.map((e) => this._namn(e)).slice(0, 3).join(", ")}${n > 3 ? " …" : ""}). Välj Placera → Lampor.`);
      clearTimeout(this._lampSoT); this._lampSoT = setTimeout(() => this._meddelande(""), 8000);
    }
    this._ritaNu();
  }

  _lampSatt(ent, x, z) {   // flyttar lampans nät (och markeringen) till absolut x/z
    const L = this._lampM.get(ent);
    if (!L) return;
    const dx = x - L.c0.x, dz = z - L.c0.z;
    let dy = L.meshes[0].position.y || 0;
    if (!L.ute) { this._lampGrund(L); const y = this._lampY(L, x, z); if (y != null) dy = y - L.c0.y; }
    for (const m of L.meshes) { m.position.x = dx; m.position.y = dy; m.position.z = dz; }
    for (const a of L.arm || []) { a.m.position.x = a.x0 + dx; a.m.position.y = (a.y0 || 0) + dy; a.m.position.z = a.z0 + dz; }
    for (const s of L.sken || []) s.position.set(dx, s.isPoints || s.isGroup ? dy : s.position.y, dz);
    if (L.spot) spotSatt(L, x, z);
    if (L.mark) { if (L.spot) L.mark.position.set(x, L.c0.y + dy, z); else this._lampMarkPlats(L); }
  }

  // #26 steg 1: lampans standardläge ur modellen – står den på en yta (auto), hänger den i taket eller sitter den på väggen
  _lampGrund(L) {
    if (L.grund || L.ute) return;
    const s = this._scen ? ytaUnder(this, L.c0.x, L.c0.z, { utan: this._lampEgna(L) }) : null, tak = (this._data && this._data.takhojd) || 2.5;
    let topp = L.ymax0;   // armaturen (sladd, takkopp) räknas med: en pendel med sladd upp till taket hänger i taket
    for (const a of L.arm || []) { const g = a.m.geometry; if (!g.boundingBox) g.computeBoundingBox(); topp = Math.max(topp, g.boundingBox.max.y + (a.m.position.y - (a.y0 || 0))); }
    // vägglampor går inte att skilja från andra hängande ur geometrin: de blir "Egen höjd" (höjden står kvar), admin väljer Vägg
    // en yta strax under (modellens lamphöjder är uppskattade, t.ex. fönsterlampor 10–15 cm över brädan) = står på den
    const lage = topp >= tak - 0.3 ? "tak" : s && s.y <= L.ymin0 + 0.12 && s.y >= L.ymin0 - 0.25 ? "auto" : L.ymin0 < 0.1 ? "golv" : "egen";
    L.grund = { lage, h: L.c0.y };
    if (L.lage == null) Object.assign(L, { lage, h: L.c0.y, pa: lage === "auto" && s ? s.pa : null });
  }
  _lampEgna(L) { return [...L.meshes, ...(L.arm || []).map((a) => a.m)]; }
  // mitthöjden för läget; null = låt stå (ingen yta hittad och ingen senast känd höjd)
  _lampY(L, x, z) {
    const fot = L.c0.y - L.ymin0;
    if (L.lage === "auto" || L.lage === "golv") {
      const s = ytaUnder(this, x, z, { utan: this._lampEgna(L), golv: L.lage === "golv" });
      if (s) { L.saknas = false; L.yta = s.y; if (L.lage === "auto") L.pa = s.pa; L.h = s.y + fot; return L.h; }
      if (L.lage === "golv") { L.yta = 0.04; L.h = 0.04 + fot; return L.h; }
      L.saknas = true;   // ytan borta (möbeln borttagen): står kvar på senast kända höjd, i listan Behöver ses över
      return Number.isFinite(L.h) ? L.h : null;
    }
    L.saknas = false;   // vägg/tak/egen höjd: ingen yta behövs
    return Number.isFinite(L.h) ? L.h : null;
  }
  _lampPlats(ent) {
    const L = this._lampM && this._lampM.get(ent);
    if (!L || L.ute) return "";
    const namn = (n) => {   // fönsterbrädorna heter efter rummet (bygg.py fonsterbrada): "fönsterbrädan i Matsal"
      const m = /^fonsterbrada_(.+)_\d+$/.exec(n), r = m && ((this._data && this._data.rum) || []).find((q) => q.id === m[1]);
      return r ? `fönsterbrädan i ${r.namn}` : this._foremalNamn(n);
    };
    return platsText({ lage: L.lage, h: L.h, pa: L.pa, yta: L.yta, saknas: L.saknas }, namn) || "Inte bestämt än – dra lampan dit den sitter";
  }

  _lampMarkering() {
    const res = this._zbResurser();
    for (const L of this._lampM.values()) {
      if (L.mark) continue;
      const sp = new THREE.Sprite(res.skiva); sp.renderOrder = 22; sp.visible = false;
      L.mark = sp; this._lampMarkPlats(L); this._scen.add(sp);   // fn/lampmark.js
    }
  }

  _lampFlyttLage(pa) {
    if (pa && this._lage) this._lage.oppnar("placera-lampor");   // U6a: ett verktyg i taget
    if (pa && (!this._scen || !this._hass)) return;
    this._lampFlytt = !!pa;
    const fb = this.shadowRoot.querySelector(".lpf");
    fb.setAttribute("aria-pressed", String(this._lampFlytt)); fb.textContent = this._lampFlytt ? "Klar med lamporna" : "Flytta lampor";
    this._canvas.style.cursor = "";
    if (pa) {
      this._lampInit(); this._lampMarkering();
      if (!this._flyttAlla) {   // NAV-N4d: i "Allt" står de andra sorterna kvar
        if (this._vaxtFlytt) this._vaxtFlyttLage(false);
        if (this._zbFlytt) this._zbFlyttLage(false);
        if (this._entFlytt) this._entFlyttLage(false);
      }
      if (this._visning !== 1) this._sattVisning(1, !this._utanRorelse());   // lamporna sitter under taket
      this._meddelande("Tryck på en lampa och dra den, eller använd pilarna i panelen."); setTimeout(() => this._meddelande(""), 3500);
    } else if (this._lampVald) this._stangPanel(false);
    for (const L of this._lampM ? this._lampM.values() : []) { const syns = !!pa || this._entPaKat("lampor"); if (L.mark) L.mark.visible = syns; if (L.kontur) L.kontur.visible = syns; }
    this._ritaNu();
  }

  _lampSkala() {
    this._lampValdSynk();   // fn/lampmark.js
    if (!(this._lampFlytt || this._entPaKat("lampor")) || !this._lampM) return;
    const smal = this._ram_el.clientWidth < 600, h = this._ram_el.clientHeight || 1, k = h / (2 * Math.tan((this._cam.fov * Math.PI) / 360));
    for (const [ent, L] of this._lampM) {
      if (!L.mark) continue;
      const perM = k / (this._cam.position.distanceTo(L.mark.position) || 1);
      L.mark.scale.setScalar(Math.max(smal ? 26 : 30, 0.5 * perM) * (ent === this._lampVald ? 1.35 : 1) / perM);
    }
  }

  _plockaLamp(e) {   // närmaste lampa på skärmen inom träffytan (44 × 44 punkter)
    if (!this._lampFlytt || !this._lampM || !this._cam) return null;
    const r = this._canvas.getBoundingClientRect(), v = new THREE.Vector3(), x = e.clientX - r.left, y = e.clientY - r.top;
    const skarm = (p) => { v.fromArray(p).project(this._cam); return v.z > 1 ? null : [((v.x + 1) / 2) * r.width, ((1 - v.y) / 2) * r.height]; };
    let bast = null, avst = Infinity;
    if (this._slingE) return null;   // Ändra formen: de andra lamporna är gömda
    this._cam.updateMatrixWorld();
    for (const [ent, L] of this._lampM) {
      if (!L.mark || this._arDold("lamp", ent)) continue;
      v.copy(L.mark.position).project(this._cam);
      if (v.z > 1) continue;
      const a = Math.hypot(((v.x + 1) / 2) * r.width - x, ((1 - v.y) / 2) * r.height - y);
      if (a <= 24 && a < avst) { avst = a; bast = ent; }
    }
    if (!bast) for (const [ent, L] of this._lampM) {   // ingen knapp under pekaren: själva slingan
      if (!L.mark || this._arDold("lamp", ent)) continue;
      const a = this._lampTraff(ent, L, skarm, x, y); if (a <= 14 && a < avst) { avst = a; bast = ent; }
    }
    return bast;
  }

  _visaLamp(ent) {
    const L = this._lampM && this._lampM.get(ent);
    if (!L) return;
    if (this._slingE && this._slingE.ent === ent) return this._slingPanel();   // Ångra m.m. i läget Ändra formen
    this._vald = null; this._vaxtVald = null; this._zbVald = null; this._lampVald = ent;
    this._golvFarg(); this._uppdateraChips();
    const namn = this._namn(ent), flyttad = !!(this._lampPos && this._lampPos[ent]);
    this._panel.setAttribute("aria-label", namn);
    this._panel.innerHTML = `${phHtml(esc(namn))}
      ${this._finHtml("lamp", ent, "Flytta lampan", 'data-act="lflytt"', `Dra lampan till rätt plats, eller använd pilarna och måtten. ${L.ute ? L.spot || L.enkel ? "Höjden ändras inte." : "Höjd, längd och vinkel finns under Ändra formen." : "Höjden följer läget."}`)}
      ${this._slingKnapp(ent)}
      ${L.ny && L.modell ? this._lampModHtml(L) : ""}
      ${L.ute ? "" : this._lampLageHtml(L)}
      ${flyttad ? `<button type="button" class="alla" data-act="lreset" data-key="lr">Återställ läget</button>` : ""}
      ${this._ljusRadHtml(ent, L)}
      <div class="vx"><dl><dt>Plats</dt><dd>${flyttad ? "Flyttad av dig" : "Ursprungsläge (uppskattat)"}</dd>${L.ute ? "" : `<dt>Står</dt><dd class="lplats">${esc(this._lampPlats(ent))}</dd>`}${L.spot ? spotObs(L) : L.ute && !L.enkel ? "<dt>Obs</dt><dd>Hela slingan/listan flyttas.</dd>" : ""}</dl></div>
      <button type="button" class="alla" data-act="info" data-e="${L.spot ? L.spot.ent : ent}" data-key="li">Mer information</button>
      ${L.spot ? "" : this._doljKnapp("lamp", ent, namn)}`;
    this._panel.hidden = false;
    const hi = this._panel.querySelector("[data-lhojd]");
    if (hi) hi.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); this._lampSattHojd(); } });
    const li = this._panel.querySelector("[data-lmlangd]");   // Enter i Längd = Sätt längd
    if (li) li.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); const k = this._panel.querySelector('[data-act="lmlangd"]'); if (k) this._lampModAkt(k); } });
    const so = this._panel.querySelector("details.lmod .lsok");   // LM-4: sökningen kopplas först när Form öppnas
    if (so) {
      const det = so.closest("details"), kor = () => { if (!det.open || so.dataset.pa) return; so.dataset.pa = "1"; sokKoppla(det, () => {}); };
      sokStil(this.shadowRoot);
      so.querySelector("ul").addEventListener("click", (e) => { const b = e.target.closest("[data-lmnr]"); if (b) { e.stopPropagation(); this._lampModAkt(b); } });
      det.addEventListener("toggle", kor); kor();
    }
    this._panel.querySelector(".x").focus({ preventScroll: true });
    this._ritaNu();
  }

  // ---------- N9 L1 (LJN-1): lampans ljus i lumen, bara med designflaggan. Standard per typ ("uppskattat") eller eget värde i sg_lamp_ljus ----------
  _ljusTypFor(ent, L) {
    const h = L.c0.y - (L.golv || 0), U = (this._uppNer || []).find((u) => u.ent === ent || u.ent.replace(/_[12]$/, "") === ent);
    return ljusTyp({ tak: !L.ute && h >= 1.9, liten: !L.ute && h < 0.7, ute: !!L.ute, uppner: !!U, ner: !!(U && U.ner) });
  }
  _ljusRadHtml(ent, L) {
    if (!(this.getAttribute && this.getAttribute("data-design") === "2")) return "";
    const d = ljusData(ent, this._ljusTypFor(ent, L), this._ljusEgen);
    return `<div class="vx lljus" role="group" aria-label="Ljus från lampan"><dl><dt>Ljus</dt><dd class="lljus-v" aria-live="polite">${esc(ljusText(d))}</dd></dl>
      <div class="lljus-k" style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="alla" data-act="lljus" data-d="-1" style="flex:1 1 0;width:auto;margin:0" aria-label="Svagare: lägre lumen">Svagare</button><button type="button" class="alla" data-act="lljus" data-d="1" style="flex:1 1 0;width:auto;margin:0" aria-label="Starkare: högre lumen">Starkare</button></div>
      ${d.uppskattat ? `<p class="ovs">Uppskattat för en ${esc(d.namn)}. Står lumen på förpackningen kan du stega dit.</p>` : `<button type="button" class="alla" data-act="lljus" data-d="0">Återställ uppskattningen</button>`}</div>${this._spotRiktHtml(ent)}`;
  }
  // ---------- LJN-23: strålkastarens riktning per lampa. sg_lamp_ljus[ent].rikt = kompassriktning i grader (0 = norr, 90 = öster);
  // saknas den riktas strålkastaren ut från husets mitt (antaget). Kortets axlar: x öster, z söder. ----------
  _spotFor(ent) {
    const u = (this._ute || []).find((x) => x.ent.includes(ent));
    if (!u || !STARK_UTE.has(u.stil) || !u.p || !u.p.length || u.p.length > 2) return null;
    return u.stil === "sken" && u.pts.children.length === 1 ? null : u;   // sken under taket lyser ned, ingen riktning
  }
  _spotGrad(u) {
    const e = this._ljusEgen && this._ljusEgen[u.ent[0]], r = e ? +e.rikt : NaN;
    if (Number.isFinite(r)) return { g: ((r % 360) + 360) % 360, egen: true };
    const q = u.p[0], dx = q[0] + u.pts.position.x - 10.4, dz = q[2] + u.pts.position.z + 0.6;   // kortets husmitt (MITT i sg-hus-3d.js)
    return { g: (Math.round(Math.atan2(dx, -dz) * 180 / Math.PI / 5) * 5 + 360) % 360, egen: false };
  }
  _spotRiktHtml(ent) {
    const u = this._spotFor(ent); if (!u) return "";
    const r = this._spotGrad(u), txt = spotRiktText(r);
    return `<div class="vx lrikt" role="group" aria-label="Strålkastarens riktning"><dl><dt>Riktning</dt><dd class="lrikt-v" aria-live="polite">${esc(txt)}</dd></dl>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="alla" data-act="lrikt" data-d="-15" style="flex:1 1 0;width:auto;margin:0" aria-label="Vrid strålkastaren 15 grader moturs">↺ 15°</button><button type="button" class="alla" data-act="lrikt" data-d="15" style="flex:1 1 0;width:auto;margin:0" aria-label="Vrid strålkastaren 15 grader medurs">↻ 15°</button></div>
      ${r.egen ? `<button type="button" class="alla" data-act="lrikt" data-d="0">Återställ riktningen</button>` : `<p class="ovs">Antagen: ut från huset. Vrid tills ljuset pekar dit lampan lyser.</p>`}</div>`;
  }
  async _lampRiktSteg(d) {
    const ent = this._lampVald, u = ent && this._spotFor(ent);
    if (!u) return;
    const key = u.ent[0], dd = +d, g = dd ? ((this._spotGrad(u).g + dd) % 360 + 360) % 360 : null;
    const satt = (r) => { const n = { ...(r[key] || {}) }; if (g == null) delete n.rikt; else n.rikt = g; if (Object.keys(n).length) r[key] = n; else delete r[key]; };
    this._ljusEgen = { ...(this._ljusEgen || {}) }; satt(this._ljusEgen);
    this._tillamp && this._tillamp();
    const vt = this._panel.querySelector(".lrikt-v"); if (vt) vt.textContent = spotRiktText(this._spotGrad(u));
    let txt = "Sparat.";
    try { await this._andra("sg_lamp_ljus", satt); } catch (e) { txt = "Kunde inte spara riktningen. Försök igen."; }
    if (this._lampVald !== ent) return;
    this._visaLamp(ent);
    const b = this._panel.querySelector(`[data-act="lrikt"][data-d="${dd < 0 ? -15 : 15}"]`);
    if (b) b.focus({ preventScroll: true });
    visaStatus(this._panel, txt);
  }
  async _lampLjusSteg(d) {
    const ent = this._lampVald, L = ent && this._lampM && this._lampM.get(ent);
    if (!L) return;
    const STEG = [50, 100, 150, 200, 300, 400, 500, 600, 800, 1000, 1200, 1500, 2000, 2500, 3000, 4000];
    const nu = ljusData(ent, this._ljusTypFor(ent, L), this._ljusEgen).lm, dd = +d;
    let lm = null;
    if (dd) { const i = STEG.findIndex((x) => x >= nu - 0.5); const j = dd > 0 ? (STEG[i] > nu + 0.5 ? i : i + 1) : (i < 0 ? STEG.length - 1 : i - 1); lm = STEG[Math.max(0, Math.min(STEG.length - 1, j < 0 ? 0 : j))]; }
    this._ljusEgen = { ...(this._ljusEgen || {}) };
    const sattLm = (r) => { const n = { ...(r[ent] || {}) }; if (lm) n.lm = lm; else delete n.lm; if (Object.keys(n).length) r[ent] = n; else delete r[ent]; };   // riktningen (LJN-23) står kvar
    sattLm(this._ljusEgen);
    this._tillamp && this._tillamp();   // förhandsvisning direkt
    const vt = this._panel.querySelector(".lljus-v"); if (vt) vt.textContent = ljusText(ljusData(ent, this._ljusTypFor(ent, L), this._ljusEgen));   // texten följer med innan sparningen är klar
    const fokus = this.shadowRoot.activeElement && this.shadowRoot.activeElement.dataset.d;
    let txt = "Sparat.";
    try { await this._andra("sg_lamp_ljus", sattLm); }
    catch (e) { txt = "Kunde inte spara ljuset. Försök igen."; }
    if (this._lampVald !== ent) return;
    this._visaLamp(ent);   // texten och knappen "Återställ uppskattningen" ritas om; fokus stannar på knappen man tryckte på
    const b = this._panel.querySelector(`[data-act="lljus"][data-d="${fokus === "0" ? "1" : fokus || "1"}"]`);
    if (b) b.focus({ preventScroll: true });
    visaStatus(this._panel, txt);
  }

  // ---------- 29b2: lampans form efter modellnummer (fn/lampmodeller.js); val sparas i sg_lampmodell = { entitet: { fam, len, rikt } } ----------
  // ritar formen (familj + mått) och vridningen. Konturen visar lampor som sitter dolt (LED-list under skåp, bakom TV) genom möblerna i placeringsläget.
  _lampForm(L, modell) {
    const mesh = L.meshes[0], gam = mesh.geometry, geo = byggGeometri(modell.fam, modell.matt);
    geo.translate(0, L.c0.y, 0); geo.computeBoundingBox();
    mesh.geometry = geo; gam.dispose();
    if (L.kontur) { mesh.remove(L.kontur); L.kontur.geometry.dispose(); L.kontur = null; }
    if (FAMILJER[modell.fam].dold) {
      this._lampKonturMat ||= new THREE.LineBasicMaterial({ color: 0xffc94d, depthTest: false, transparent: true, opacity: 0.9 });
      const k = new THREE.LineSegments(new THREE.EdgesGeometry(geo), this._lampKonturMat);
      k.renderOrder = 21; k.visible = !!(this._lampFlytt || this._entPaKat("lampor")); k.name = "kontur_" + L.namn; mesh.add(k); L.kontur = k;
    }
    const v = this._lampModVal && this._lampModVal[L.ent];
    mesh.rotation.y = v && Number.isFinite(v.rikt) ? (v.rikt * Math.PI) / 180 : 0;
    Object.assign(L, { modell, ymin0: geo.boundingBox.min.y, ymax0: geo.boundingBox.max.y });
  }

  _lampModHtml(L) {
    const M = L.modell, F = FAMILJER[M.fam], niva = { kand: "känd modell", serie: "trolig form", gissning: "formen okänd", vald: "vald av dig" }[M.niva];
    const nr = ((this._lampModVal || {})[L.ent] || {}).nr, len = F.linje ? Math.round((M.matt.len || F.len) * 100) / 100 : null;
    const arUteF = (f) => f.var === "mark" || /^Ute/.test(f.namn), alla = Object.entries(FAMILJER);   // inne/ute i två grupper; lampans egen sida först
    const inne = ["Inne", alla.filter(([, f]) => !arUteF(f))], ute = ["Ute", alla.filter(([, f]) => arUteF(f))], grupper = L.arUte ? [ute, inne] : [inne, ute];
    return `<details class="lage lmod"${M.niva === "gissning" || this._lmOppen ? " open" : ""}><summary>Form: ${esc(F.namn)} (${esc(niva)})</summary>
      <p class="hj">${esc(M.text)}${M.kalla ? `. ${kallaHtml(M.kalla)}${M.niva === "serie" || M.niva === "gissning" ? " Stämmer den inte: sök modellen nedan eller välj den form som liknar lampan mest." : ""}` : M.niva === "gissning" ? (/gissas/.test(M.text) ? ". Välj den form som liknar lampan mest." : ". Formen är gissad från namnet – välj den som liknar lampan mest.") : ""}</p>
      ${sokHtml()}
      ${grupper.map(([rub, l]) => `<p class="hj lmrub" id="lmrub-${rub}">${rub}</p><div class="lagen" role="group" aria-labelledby="lmrub-${rub}">${l.map(([k, f]) =>
        `<button type="button" class="lmbild" data-act="lmfam" data-f="${k}" aria-pressed="${M.fam === k}">${formBild(k, null, 40)}${esc(f.namn)}</button>`).join("")}</div>`).join("")}
      ${M.niva === "vald" || nr ? `<button type="button" class="alla" data-act="lmfam" data-f="">Tillbaka till föreslagen form${nr ? "" : ` (${esc(FAMILJER[M.foreslagen].namn)})`}</button>` : ""}
      ${F.linje ? `<div class="lhojd"><label>Längd (m)<input type="number" inputmode="decimal" min="0.1" max="50" step="0.1" value="${len}" data-lmlangd></label>
        <button type="button" data-act="lmlangd">Sätt längd</button></div>` : ""}
</details>`;
  }

  _lampModBygg(ent, v, nyForm) {   // formen byggs om; nyForm = ny standardhöjd och nytt läge (taklampa → list under skåpet osv.)
    const L = this._nyaL[ent], modell = kannIgen(L.dev, L.lampNamn, v);
    this._lampModVal[ent] = v;
    if (nyForm) {
      L.c0.y = hojdFor(modell.fam, modell.matt, { ute: L.arUte, tak: (this._data && this._data.takhojd) || 2.5 }) + (L.arUte ? L.g0 : 0) + L.ry;
      Object.assign(L, { grund: null, lage: null, h: undefined, pa: null });
    }
    this._lampForm(L, modell);
    return modell;
  }
  async _lampModSkriv(ent, v) {
    const fel = (this._lampModFel ||= new Set());   // formen i bilden är inte den sparade: Ångra ska skriva även om minnet redan stämmer
    fel.add(ent); await this._andra("sg_lampmodell", (r) => { if (Object.keys(v).length) r[ent] = v; else delete r[ent]; }); fel.delete(ent);
  }
  async _lampModSatt(ent, v) {   // Ångra och Gör om (fn/redigera.js); läget sätts efteråt därifrån
    const L = this._nyaL[ent], fam = L.modell.fam;
    this._lampModBygg(ent, v, kannIgen(L.dev, L.lampNamn, v).fam !== fam);
    this._lampGrund(L);
    try { await this._lampModSkriv(ent, v); return true; } catch (e) { return false; }
  }

  _lampVrid(ent, grader) {   // fn/valj.js: R, knapparna och fältet i grader; flera tryck i rad blir ett ångersteg och en sparning
    const L = this._nyaL && this._nyaL[ent]; if (!L) return;
    this._angraSteg("lamp", ent, "Vred");
    const v = { ...this._lampModVal[ent] }; v.rikt = (((v.rikt || 0) + grader) % 360 + 360) % 360; if (!v.rikt) delete v.rikt;
    const p = L.meshes[0].position, x = L.c0.x + p.x, z = L.c0.z + p.z;
    this._lampModBygg(ent, v, false); this._lampSatt(ent, x, z); this._ritaNu();
    (this._lampModFel ||= new Set()).add(ent);   // inte sparad än: Ångra skriver då alltid
    this._finSag(`Vriden: ${v.rikt || 0}°.`);
    const kor = async () => { let t = `Sparat: ${v.rikt || 0}°.`; try { await this._lampModSkriv(ent, v); } catch (e) { t = "Kunde inte spara. Försök igen."; } if (this._lampVald === ent) this._finSag(t); };
    this._sparSen("lampvrid", ent, kor);
  }

  async _lampModAkt(b) {
    const ent = this._lampVald, L = this._nyaL && this._nyaL[ent], act = b.dataset.lmnr ? "lmnr" : b.dataset.act;
    if (!L) return;
    const v = Object.assign({}, this._lampModVal[ent]), sam = () => this._panel.querySelector(".sam");
    if (act === "lmfam") { if (b.dataset.f && FAMILJER[b.dataset.f]) v.fam = b.dataset.f; else delete v.fam; delete v.len; delete v.nr; }
    else if (act === "lmnr") { v.nr = b.dataset.lmnr; delete v.fam; delete v.len; }   // LM-4: modellen vald i sökningen
    else if (act === "lmlangd") {
      const inp = this._panel.querySelector("[data-lmlangd]"), x = Number(String(inp ? inp.value : "").replace(",", "."));
      if (!(x >= 0.1 && x <= 50)) { const s = sam(); if (s) s.textContent = "Skriv en längd mellan 0,1 och 50 meter."; return; }
      v.len = Math.round(x * 100) / 100;
    } else return;
    this._sparGlom([ent], ["lampvrid"]);   // vridningen finns redan i v och sparas här
    this._angraNotera("lamp", ent, this._angraPos("lamp", ent), act === "lmlangd" ? "Ändrade längden på" : "Ändrade formen på");   // DD-3
    const modell = this._lampModBygg(ent, v, act !== "lmlangd");
    const p = L.meshes[0].position; this._lampSatt(ent, L.c0.x + p.x, L.c0.z + p.z);
    this._lmOppen = true; this._visaLamp(ent); this._lmOppen = false;
    const sel = act === "lmnr" ? "details.lmod summary" : act === "lmfam" ? `[data-act="lmfam"][data-f="${b.dataset.f ? b.dataset.f : modell.fam}"]` : `[data-act="${act}"]`;
    const kn = this._panel.querySelector(sel); if (kn) kn.focus({ preventScroll: true });
    this._ritaNu();
    let txt = "Sparat.";
    try {
      await this._lampModSkriv(ent, v);
      if (act !== "lmlangd") await this._lampSpara(ent);   // läget hör till formen
    } catch (e) { txt = "Kunde inte spara. Försök igen."; }
    visaStatus(this._panel, txt);
  }

  // läget (UX-punkt 2): bara på den markerade lampan, öppet direkt när ytan saknas
  _lampLageHtml(L) {
    const hojd = L.lage !== "auto" && L.lage !== "golv", cm = Number.isFinite(L.h) ? Math.round(L.h * 100) : "";
    lageStil(this.shadowRoot);
    return `<details class="lage"${L.saknas ? " open" : ""}><summary>Läge: ${esc(LAGEN[L.lage] || LAGEN.auto)}</summary>
      <div class="lagen" role="group" aria-label="Var lampan står">${Object.entries(LAGEN).map(([k, n]) =>
        `<button type="button" data-act="llage" data-l="${k}" aria-pressed="${L.lage === k}">${n}</button>`).join("")}</div>
      ${hojd ? `<div class="lhojd"><label>Höjd till mitten (cm)<input type="number" inputmode="numeric" min="0" max="600" step="5" value="${cm}" data-lhojd></label>
        <button type="button" data-act="lhojd">Sätt höjd</button></div>` : ""}
      <p class="hj">Automatiskt: lampan ställs på det som finns under den (bänk, fönsterbräda, golv) och följer med om möbeln flyttas i modellen.</p></details>`;
  }

  _lampSattLage(lage) {
    const ent = this._lampVald, L = this._lampM && this._lampM.get(ent);
    if (!L || L.ute || !LAGEN[lage]) return;
    this._angraSteg("lamp", ent, "Ändrade läget för");
    this._lampSesOver = (this._lampSesOver || []).filter((e) => e !== ent);
    L.lage = lage; if (lage === "tak") L.h = ((this._data && this._data.takhojd) || 2.5) - (L.ymax0 - L.c0.y) - 0.02;
    const p = L.meshes[0].position;
    this._lampSatt(ent, L.c0.x + p.x, L.c0.z + p.z);
    this._visaLamp(ent);
    const knapp = this._panel.querySelector(`[data-act="llage"][data-l="${lage}"]`); if (knapp) knapp.focus({ preventScroll: true });
    this._ritaNu(); this._lampSpara(ent);
  }

  _lampSattHojd() {
    const ent = this._lampVald, L = this._lampM && this._lampM.get(ent), inp = this._panel.querySelector("[data-lhojd]");
    if (!L || !inp) return;
    const v = Number(String(inp.value).replace(",", "."));
    if (!Number.isFinite(v) || v < 0 || v > 600) { const s = this._panel.querySelector(".sam"); if (s) s.textContent = "Skriv en höjd mellan 0 och 600 cm."; return; }
    this._angraSteg("lamp", ent, "Ändrade höjden på");
    L.h = v / 100;
    const p = L.meshes[0].position;
    this._lampSatt(ent, L.c0.x + p.x, L.c0.z + p.z);
    const d = this._panel.querySelector(".lplats"); if (d) d.textContent = this._lampPlats(ent);
    this._ritaNu(); this._lampSpara(ent);
  }

  _lampSteg(riktning) {
    const id = this._lampVald, L = this._lampM && this._lampM.get(id);
    if (!L) return;
    if (this._slingE) return this._slingSteg(riktning);
    this._angraSteg("lamp", id);
    const r = this._finRikt(riktning), s = this._finSteg(), p = L.meshes[0].position;
    this._lampSatt(id, L.c0.x + p.x + r.x * s, L.c0.z + p.z + r.z * s); this._finVisa("lamp", id);
    this._ritaNu();
    this._sparSen("lamp", id, () => this._lampSpara(id));
  }

  _lampNyckel(ent) { const L = this._lampM && this._lampM.get(ent); return L && L.ute && (!L.enkel || L.spot) ? "sg_utelampor_pos" : "sg_lampor_pos"; }

  async _lampSkriv(andra, key = "sg_lampor_pos") {   // läser om före skrivning så att en samtidig ändring från en annan skärm inte skrivs över
    await this._andra(key, (pos) => { andra(pos); });
    andra(this._lampPos ||= {});   // samma ändring i den sammanslagna kopian (båda nycklarna)
  }

  async _lampSpara(ent) {
    const L = this._lampM.get(ent);
    if (!L || !this._hass) return;
    const r2 = (v) => Math.round(v * 100) / 100, p = L.meshes[0].position;
    let txt;
    const v = L.form ? this._slingVarde(L) : L.ute ? [r2(L.c0.x + p.x), r2(L.c0.z + p.z)] : skrivPos({ x: L.c0.x + p.x, z: L.c0.z + p.z, lage: L.lage, h: L.h, pa: L.pa });
    const S = (this._lampSkrivs ||= new Map()); S.set(ent, (S.get(ent) || 0) + 1);
    try {
      if (!this._lampKlar || this._lampLasFel) txt = "Inte sparat: lampornas lägen kunde inte läsas. Ladda om sidan.";   // annars skrivs en form vi inte sett över
      else { await this._lampSkriv((pos) => { pos[ent] = v; }, this._lampNyckel(ent)); txt = "Sparat."; }
    } catch (e) { txt = "Kunde inte spara. Försök igen."; }
    S.set(ent, S.get(ent) - 1);
    if (txt === "Sparat." && this._lampVald === ent && !this._panel.querySelector('[data-act="lreset"]')) {   // knappen och platstexten uppdateras utan att fokus flyttas
      const dd = this._panel.querySelector(".vx dd"), info = this._panel.querySelector('[data-act="info"]');
      if (dd) dd.textContent = "Flyttad av dig";
      if (info) info.insertAdjacentHTML("beforebegin", `<button type="button" class="alla" data-act="lreset" data-key="lr">Återställ läget</button>`);
    }
    const pl = this._lampVald === ent && this._panel.querySelector(".lplats"); if (pl) pl.textContent = this._lampPlats(ent);   // efter varje drag/pilsteg
    if (!this._panel.hidden) visaStatus(this._panel, txt); else { this._meddelande(txt); setTimeout(() => this._meddelande(""), 2500); }
    return txt === "Sparat.";
  }

  async _lampNollstall() {
    const ent = this._lampVald, L = this._lampM.get(ent);
    if (!L) return;
    let txt;
    const fore = this._angraPos("lamp", ent); this._sparGlom([ent], ["lamp"]);
    try {
      await this._lampSkriv((pos) => { delete pos[ent]; }, this._lampNyckel(ent));
      this._angraNotera("lamp", ent, fore, "Återställde");
      if (L.grund) Object.assign(L, { lage: L.grund.lage, h: L.grund.h, pa: null, saknas: false });
      if (L.form) this._slingSatt(ent, null);
      if (!L.nyL) this._lampSatt(ent, L.c0.x, L.c0.z); this._redStd("lamp", ent); txt = L.nyL ? "Lampan är rak igen." : "Tillbaka på ursprungsläget.";
      this._lampSesOver = (this._lampSesOver || []).filter((e) => e !== ent);
    }
    catch (e) { txt = "Kunde inte spara. Försök igen."; }
    this._visaLamp(ent);
    visaStatus(this._panel, txt);
    this._ritaNu();
  }

  // ---------- verkligare lampljus: en ljuskälla vid varje tänd inomhuslampa (de starkaste, taklamporna först), glöd runt lampan
  // och ett ljuspöl på golvet under taklampor. Lampor utan eget föremål i modellen faller tillbaka på ljus i rummets mitt. ----------
  _glodInit() {
    if (this._glodL) return;
    this._lampInit();
    if (!this._glodTex) {
      this._glodTex = glodTex([[0, "rgba(255,255,255,1)"], [0.16, "rgba(255,255,255,0.6)"], [0.45, "rgba(255,255,255,0.17)"], [1, "rgba(255,255,255,0)"]]); this._texturer.push(this._glodTex);
    }
    const inne = new Set();
    for (const r of this._rum) for (const e of r.ljus) inne.add(e);
    this._glodL = [];
    for (const [ent, L] of [...this._lampM, ...this._lampFm]) {
      const S = L.fm ? L.strack : strackning(L.meshes[0]), bara = !L.fm && !inne.has(ent);   // bara = rummet lyses av sin grupp: listen får väggskenet men inget eget ljus
      if (bara && !(S && S.length)) continue;
      const tak = L.c0.y - (L.golv || 0) >= 1.9;
      const ma = { map: this._glodTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false };
      const halo = new THREE.Sprite(new THREE.SpriteMaterial(ma)); halo.renderOrder = 21; halo.visible = false;
      this._scen.add(halo); this._allaMat.push(halo.material);
      let pool = null;
      if (tak && !bara && L.golv !== null) {
        pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ ...ma, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
        pool.rotation.x = -Math.PI / 2; pool.renderOrder = 3; pool.visible = false;
        this._scen.add(pool); this._allaMat.push(pool.material);
      }
      this._glodL.push({ ent, L, tak, halo, pool, bara });
    }
  }

  // N9 L3: ljusen skapas när scenen byggs (fast antal per kvalitet; utan designflaggan dagens punktljus)
  _ljusPool(scen, maxGammal) {
    const design = this.getAttribute && this.getAttribute("data-design") === "2", P = skapaPool(scen, this._q, design && this._niva.punkt > 0, maxGammal);
    this._punkt = P.punkt; this._spot = P.spot;
    this._ljusFord = design && this._niva.punkt > 0 ? new Ljusfordelning(this) : null;
    this._ultra = null;   // N9 L6 (LJN-16): skuggande spot för valt rums huvudlampa + ljuskäglor i snö/dimma, bara Ultra med flaggan
    if (this._ljusFord && this._q === "ultra") {
      const varScen = scen;
      import("./ultraljus.js").then((m) => { if (this._scen !== varScen || this._q !== "ultra") return; this._ultra = new m.Ultraljus(this, scen); this._tillamp && this._tillamp(); })
        .catch((e) => console.error("sg-hus-3d: ultraljus", e));
    }
  }
  _ljusSteg(dt) { const a = !!(this._ljusFord && this._ljusFord.steg(dt)), b = !!(this._ultra && this._ultra.steg(dt)); return a || b; }
  // N9 L6: valt rum byttes (anropas från _golvFarg) – räkna om ljuset en gång så att skuggspoten flyttar till rummets huvudlampa
  _ultraVal() {
    const U = this._ultra, v = this._vald || null;
    if (!U || U.vald === v) return;
    U.vald = v; queueMicrotask(() => this._tillamp && this._tillamp());
  }

  _lampLjus(st, unika) {
    this._glodInit();
    const kand = [], farg = new THREE.Color();
    for (const G of this._glodL) {
      const f = this._pa(G.ent) && !this._arDold("lamp", G.ent) && !(this._ror6 && this._ror6.morkt.has(G.ent)) ? lampFarg(st, [G.ent]) : null;
      const S = f && (G.L.fm ? G.L.strack : strackning(G.L.meshes[0]));
      G.halo.visible = !!f && !S; if (G.pool) G.pool.visible = !!f;
      if (G.sken) G.sken.g.visible = !!(S && S.length);
      if (!f) continue;
      const p = G.L.meshes[0].position, x = G.L.c0.x + p.x, y = G.L.c0.y + p.y, z = G.L.c0.z + p.z;
      farg.setHex(tillHex(f.c));
      const g0 = G.L.golv || 0, liten = y - g0 < 0.7;   // led-listor och lampor nära golvet: små och svaga
      G.halo.position.set(x, y, z);
      G.halo.scale.setScalar((G.tak ? 1.1 : liten ? 0.4 : 0.65) * (0.7 + 0.3 * f.br));
      G.halo.material.color.copy(farg).multiplyScalar(0.3 + 0.35 * f.br);
      if (S && S.length) {
        if (G.sken && G.sken.S !== S) { for (const m of G.sken.g.children) m.geometry.dispose(); G.sken.g.removeFromParent(); G.sken = null; }   // ny form eller längd
        G.sken ||= listSken(this, G.halo.parent, S, y - g0);
        G.sken.g.position.set(x, y, z); G.sken.g.rotation.y = G.L.meshes[0].rotation.y;
        G.sken.mat.color.copy(farg).multiplyScalar(0.35 + 0.45 * f.br);
      }
      if (G.pool) {
        G.pool.position.set(x, g0 + 0.05, z);
        G.pool.scale.setScalar(3.6 * (0.75 + 0.25 * f.br));
        G.pool.material.color.copy(farg).multiplyScalar(0.2 * f.br);
      }
      if (!G.bara) kand.push({ ent: G.ent, b: ljusB(st, [G.ent]), golv: g0, pos: new THREE.Vector3(x, Math.min(y, g0 + 2.3) - (G.tak ? 0.2 : 0), z), farg: farg.clone(), br: f.br, tak: G.tak, liten, w: (G.tak ? 3 : liten ? 0.4 : 1.2) * f.br });
    }
    // rum där någon tänd lampa saknar eget föremål: mjukt ljus i rummets mitt
    for (const r of unika || []) {
      if (!r.ljus.some((e) => this._pa(e) && !(this._lampM && (this._lampM.has(e) || this._lampFm.some(([q]) => q === e))))) continue;
      const [x1, z1, x2, z2] = r.box;
      kand.push({ b: r.styrka * r.styrka, pos: new THREE.Vector3((x1 + x2) / 2, 1.9, (z1 + z2) / 2), farg: new THREE.Color(r.farg), br: r.styrka, tak: true, liten: false, w: 2.5 * r.styrka, rum: true });
    }
    // utelampor med en eller två ljuspunkter (vägglyktor, lyktor, strålkastare): ett riktigt ljus som lyser upp väggen och marken
    // efter lampans ljusstyrka. Slingor och listor har bara sitt sken och sina pölar. Mörkret väger in, så att innelamporna går före på dagen.
    const natt = this._natt || 0, v = new THREE.Vector3();
    const tackt = this._uppNerLjus(st, kand, natt, farg);
    for (const u of this._ute || []) {
      const e = u.ent[0];
      if (u.ent.some((x) => tackt.has(x))) continue;
      // sken (entrélampan under verandataket) har bara sin pöl på marken: ljuset sätts under taket ovanför pölen (LJ-2)
      const sken = u.stil === "sken" && u.pts.children.length === 1;
      if (!sken && (!u.p || u.p.length > 2 || !STARK_UTE.has(u.stil) && u.p.length > 1) || this._arDold("lamp", e)) continue;
      const f = lampFarg(st, u.ent, u.std); if (!f) continue;
      const br = 0.15 + 0.85 * f.br, kraft = !sken && STARK_UTE.has(u.stil);
      if (sken) v.copy(u.pts.children[0].position).add(u.pts.position).setY(u.pts.children[0].position.y + 2.1);
      else { const q = u.p[0]; v.set(q[0], Math.max(q[1], 0.3), q[2]).add(u.pts.position); }
      const rg = kraft ? this._spotGrad(u).g * Math.PI / 180 : 0;   // LJN-23: egen riktning i sg_lamp_ljus, annars ut från huset (antaget)
      const rikt = kraft ? new THREE.Vector3(Math.sin(rg) * 0.6, -0.8, -Math.cos(rg) * 0.6) : null;
      kand.push({ ent: e, b: ljusB(st, u.ent), stil: u.stil, pos: v.clone(), spotRikt: rikt, farg: farg.setHex(tillHex(f.c)).clone(), br, tak: false, liten: false, ute: true, kraft, w: (kraft ? 2 : 1.2) * br * (0.2 + 0.8 * natt) });
    }
    const nara = this._gaNara;   // gåläget (fn/ga.js): lamporna närmast den som går får de riktiga ljusen, övriga glöder
    const vikt = (q) => (nara ? q.w / (1 + q.pos.distanceToSquared(nara) / 9) : q.w);
    kand.sort((a, b) => vikt(b) - vikt(a));
    const lm = this.getAttribute && this.getAttribute("data-design") === "2";   // N9 L1: ljusbudget efter lumen bara med designflaggan
    if (lm && this._ljusEgenP === undefined && this._lasa) this._ljusEgenP = this._lasa("sg_lamp_ljus").then((v) => { this._ljusEgen = v && typeof v === "object" ? v : {}; }).catch(() => { this._ljusEgen = {}; });
    if (lm && this._ljusFord) {   // N9 L3 (LJN-5/7): budget med spotar, tröghet och övertoning
      const mal = (k, spot) => {
        const typ = ljusTyp(k), d = ljusData(k.ent, typ, this._ljusEgen, 1), fa = k.b != null ? ljusFaktor(d.lm, k.b) : k.br;
        k.ljus = d;
        if (spot) return { I: REF_INTENSITET * fa * koncentration(d.vinkel) * (k.ute && !k.uppner ? 0.3 + 0.7 * natt : 1) * (k.uppner ? 0.6 : 1), dist: k.uppner ? 5 : 12, vinkel: d.vinkel };
        const mont = k.uppner ? (k.del || 1) / ljusFaktor(ljusData(null, typ).lm, 1) : 1;
        if (k.ute) return { I: REF_INTENSITET * fa * mont * (0.3 + 0.7 * natt), dist: k.kraft ? 10 : 5.5 };
        return { I: REF_INTENSITET * fa * (k.liten ? 0.35 : 1), dist: k.rum ? 6 : k.tak ? 7.5 : k.liten ? 1.2 : 3.5 };   // L4b: sockel/lister nära golvet lyser kort (punktljus går genom väggar)
      };
      const huv = this._ultra ? this._ultra.valjHuvud(kand) : null;   // N9 L6: valt rums huvudlampa får den skuggande spoten i stället för ett vanligt ljus
      this._ljusMed = this._ljusFord.fordela(huv ? kand.filter((q) => q !== huv) : kand, vikt, mal);
      if (this._ultra) { this._ultra.satt(huv, huv ? mal(huv, false) : null); if (huv) this._ljusMed.add(huv); this._ultra.kaglor(kand, natt); }
      for (const k of this._ljusMed) if (k.kagel && this._spot.some((s) => s.position.distanceToSquared(k.spotPos) < 1e-4)) k.kagel.material.color.multiplyScalar(0.5);   // spoten lyser väggen: käglans bild halveras så att summan blir densamma
      if (this._renderer) this._renderer.toneMappingExposure = exponering(natt);   // LJN-8 (Åk med roboten sätter sin egen per bild och återställer till den här)
      this._ljuskarta(st, kand, natt);
      return;
    }
    this._ljusMed = null;
    this._punkt.forEach((pl, i) => {
      const k = kand[i];
      if (!k) { pl.intensity = 0; return; }
      pl.position.copy(k.pos); pl.color.copy(k.farg);
      if (lm && k.b != null) {   // faktor 1 = vägglykta 400 lm på 100 % = dagens 2,2π; upp/ner behåller sin väggnära montagefaktor (LJN-12) tills spotarna i L3
        const typ = ljusTyp(k), d = ljusData(k.ent, typ, this._ljusEgen, 1), fa = ljusFaktor(d.lm, k.b);
        const mont = k.uppner ? (k.del || 1) / ljusFaktor(ljusData(null, typ).lm, 1) : 1;
        k.ljus = d;
        if (k.ute) { pl.distance = k.kraft ? 10 : 5.5; pl.intensity = REF_INTENSITET * fa * mont * (0.3 + 0.7 * natt); return; }
        pl.distance = k.rum ? 6 : k.tak ? 7.5 : k.liten ? 1.2 : 3.5;
        pl.intensity = REF_INTENSITET * fa * (k.liten ? 0.35 : 1);
        return;
      }
      if (k.ute) { pl.distance = k.kraft ? 10 : 5.5; pl.intensity = (k.kraft ? 6 : 2.2) * (k.del || 1) * Math.PI * k.br * (0.3 + 0.7 * natt); return; }
      pl.distance = k.rum ? 6 : k.tak ? 7.5 : 3.5;
      pl.intensity = (k.rum ? 3 : k.tak ? 4.2 : k.liten ? 0.5 : 1.6) * Math.PI * (0.35 + 0.65 * k.br);
    });
    if (lm) this._ljuskarta(st, kand, natt); else { if (this._ljk) this._ljk.dolj(); if (this._vsk) this._vsk.dolj(); }
  }

  // ---------- N9 L2 (LJN-14): ljuskartan för golv och mark (fn/ljuskarta.js, laddas först med designflaggan) ----------
  _ljuskarta(st, kand, natt) {
    for (const G of this._glodL || []) if (G.pool) G.pool.visible = false;   // pölarna ersätts av kartan
    this._vaggskenUppd(kand, natt);
    this._ljusKand = kand; this._ljusSt = st;   // N9 L5: lagret Ljusnivå (fn/ljusniva.js) räknar från samma lampor
    if (this._ljusniva) this._ljusniva.andrat();
    if (!this._ljk) {
      this._ljkP ||= import("./ljuskarta.js").then((m) => { this._ljk = new m.Ljuskarta(this); this._tillamp && this._tillamp(); }).catch((e) => console.error("sg-hus-3d: ljuskartan", e));
      return;
    }
    const med = this._ljusMed || new Set(this._punkt.map((pl, i) => (pl.intensity > 0 ? kand[i] : null)).filter(Boolean));
    const rum = (this._rum || []).map((r) => r.box).filter((b) => Array.isArray(b) && b.length === 4);
    const ljus = this._ljusPunkter(st, kand, med);
    // LJ-DORR: lampor med riktigt ljus lyser redan sitt rum; kartan lägger bara till det som faller ut genom dörrarna
    if (this._ljusSkugga !== false) for (const l of this._ljusPunkter(st, kand.filter((k) => !k.ute && (k.rum || med.has(k))), null)) if (l.rect && kand.some((k) => k.pos.x === l.p[0][0] && k.pos.z === l.p[0][2])) ljus.push({ ...l, f: l.f * 2.2, spill: l.rect });   // förstärkt: annars märks dörrljuset inte på en väggplatta
    const golv = (() => { const g = kand.filter((k) => !k.ute && Number.isFinite(k.golv)).map((k) => k.golv).sort((a, b) => a - b); return g.length ? g[g.length >> 1] : 0; })();
    this._ljk.uppdatera(ljus, rum, golv, natt);
  }

  // LJN-24c s150: strålkastarens kartpöl × 0,35 (Låg 35 mot Hög/Ultra 12 i klart väder; s146 kalibrerades mot Ultra med snöns ljuskäglor).
  // N9 L5: lamporna som ljuskällor för golvkartan (L2) och lagret Ljusnivå. med = lampor med riktigt ljus som kartan hoppar över
  // (null = alla räknas). flode = lm × ljusstyrka (för lux), f = upplevd faktor (för bilden).
  _ljusPunkter(st, kand, med) {
    const egen = this._ljusEgen, ljus = [];
    const rum = (this._rum || []).map((r) => r.box).filter((b) => Array.isArray(b) && b.length === 4);
    const iRum = (x, z) => rum.find((b) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3]) || null;
    for (const k of kand) {
      if (k.b == null || med && (k.rum || med.has(k))) continue;   // riktigt punktljus nu: kartan räknar inte lampan två gånger
      if (k.uppner && k.spotRikt && k.spotRikt.y > 0) continue;   // N9 L4: uppljuset lyser väggen (käglan + väggskenet), inte marken
      const typ = ljusTyp(k), d = ljusData(k.ent, typ, egen), f = ljusFaktor(d.lm, k.b) * (k.uppner ? (k.del || 1) / ljusFaktor(ljusData(null, typ).lm, 1) : 1);
      const q = k.uppner && k.spotPos ? k.spotPos : k.kraft && k.spotRikt ? k.pos.clone().addScaledVector(k.spotRikt, .75 * (k.pos.y - (this._data.mark?.niva || 0))) : k.pos;   // LJN-24b: strålkastarens pöl där spoten når marken, inte rakt under den (högt monterad = nästan inget på Låg); nedljuset från armaturen, inte från punktljusets läge 0,6 m ut och ned (gav en mättad fläck på Låg)
      ljus.push({ ent: k.ent, p: [[q.x, q.y, q.z]], f: k.liten || k.kraft ? .35 * f : f, rad: k.liten ? .9 : 0, c: [k.farg.r, k.farg.g, k.farg.b], ute: !!k.ute, rect: k.ute ? null : iRum(k.pos.x, k.pos.z),
        flode: d.lm * k.b, vinkel: d.vinkel, tak: !!(k.tak || k.rum), typ, uppskattat: d.uppskattat });
    }
    // slingor och lister ute (flera ljuspunkter): linjer, lm/m × längd fördelat på punkterna (LJN-4); hälften når marken (resten lyser väggen/porten, N9 L4)
    const farg = new THREE.Color();
    for (const u of this._ute || []) {
      if (!u.p || u.p.length < 2 || STARK_UTE.has(u.stil) && u.p.length <= 2 || u.p.length <= 2 && !/list|slinga/.test(u.stil) || this._arDold("lamp", u.ent[0])) continue;
      const fc = lampFarg(st, u.ent, u.std), b = fc && ljusB(st, u.ent); if (!fc || b == null) continue;
      const o = u.pts.position, P = u.p.map((q) => [q[0] + o.x, Math.max(q[1] + o.y, 0.1), q[2] + o.z]);
      let langd = 0; for (let i = 1; i < P.length; i++) langd += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]);
      const d = ljusData(u.ent[0], "list", egen, Math.min(langd, 30));
      farg.setHex(tillHex(fc.c));
      ljus.push({ ent: u.ent[0], p: P.filter((_, i) => i % Math.max(1, Math.round(P.length / 120)) === 0), f: .5 * ljusFaktor(d.lm, b), c: [farg.r, farg.g, farg.b], ute: true, rect: null,
        flode: .5 * d.lm * b, vinkel: d.vinkel, tak: false, typ: "list", uppskattat: d.uppskattat });
    }
    return ljus;
  }

  // ---------- N9 L4 (LJN-6/8/19/20): lampor utan riktigt ljus får väggsken och ljus på upphöjda ytor (fn/vaggsken.js);
  // glorian, listskenet och käglorna tone-mappas som resten av scenen, så att de ser lika ut med och utan efterbehandling ----------
  _vaggskenUppd(kand, natt) {
    const mats = [];
    for (const G of this._glodL || []) { mats.push(G.halo.material); if (G.pool) mats.push(G.pool.material); if (G.sken) mats.push(G.sken.mat); }
    for (const U of this._uppNer || []) for (const m of U.kagel) mats.push(m.material);
    for (const m of mats) if (m && !m.toneMapped) { m.toneMapped = true; m.needsUpdate = true; }
    const med = this._ljusMed || new Set((this._punkt || []).map((pl, i) => (pl.intensity > 0 ? kand[i] : null)).filter(Boolean));
    const egen = this._ljusEgen, L = [], rum = (this._rum || []).map((r) => r.box).filter((b) => Array.isArray(b) && b.length === 4);
    for (const k of kand) {
      if (k.rum || k.tak || k.liten || k.kraft || med.has(k) || k.b == null || !k.ent) continue;   // taklampor: golvkartan; strålkastare: riktade bort från väggen
      const typ = ljusTyp(k), d = ljusData(k.ent, typ, egen), f = ljusFaktor(d.lm, k.b) * (k.uppner ? (k.del || 1) / ljusFaktor(ljusData(null, typ).lm, 1) : 1);
      L.push({ ent: k.ent, pos: k.pos, farg: k.farg, f, ute: !!k.ute, golv: k.golv, rect: k.ute ? null : rum.find((b) => k.pos.x >= b[0] && k.pos.x <= b[2] && k.pos.z >= b[1] && k.pos.z <= b[3]) || null, utanKarta: !!k.ute && rum.some((b) => k.pos.x >= b[0] && k.pos.x <= b[2] && k.pos.z >= b[1] && k.pos.z <= b[3]) });   // golvkartan ute hoppar över rummens rutor
    }
    try { (this._vsk ||= new Vaggsken(this)).uppdatera(L, natt); } catch (e) { console.error("sg-hus-3d: väggsken", e); }   // fel här får aldrig stoppa ljuset
  }

  // ---------- upp/ner-vägglampor (armatur_uppner_*, bygg.py upp_ner_lampa): två ljuskällor i samma armatur, _1 = uppljuset och _2 = nedljuset.
  // Varje ljus får en ljuskägla på väggen och en egen punktljuskälla en bit upp respektive ned, efter sin egen ljusstyrka (LJ-5).
  // Lampan känns igen på armaturens namn, inte på entitetsnamn; finns inte _1/_2 i HA styr lampans egen entitet båda. ----------
  _uppNerInit() {
    if (this._uppNerScen === this._scen) return this._uppNer;
    this._uppNerScen = this._scen; this._uppNer = [];
    if (!this._kagelTex) {
      const c = document.createElement("canvas"); c.width = 64; c.height = 128;
      const x = c.getContext("2d"), g = x.createLinearGradient(0, 124, 0, 4);
      g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.3, "rgba(255,255,255,0.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
      x.filter = "blur(5px)"; x.fillStyle = g;
      x.beginPath(); x.moveTo(28, 124); x.lineTo(36, 124); x.lineTo(60, 4); x.lineTo(4, 4); x.closePath(); x.fill();
      this._kagelTex = tecken(c); this._texturer.push(this._kagelTex);
    }
    for (const [ent, L] of this._lampM || []) {
      // LM-20: de svarta nedåtlysande cylinderlamporna (garagedörren, förrådet, lekstugan; bygg.svart_vagglampa) får samma kägla, bara nedåt.
      // Utan den lyste de bara upp något på kvalitet Hög/Ultra (punktljus), aldrig på Låg/Medel.
      const ner = (L.arm || []).some((a) => /^(armatur_svart_|forrad_vagglampa|lekstuga_vagglampa)/.test(a.m.name));
      const arm = (L.arm || []).filter((a) => /^(armatur_uppner_|armatur_svart_|forrad_vagglampa|lekstuga_vagglampa)/.test(a.m.name)).map((a) => a.m);
      if (arm.length < 2) continue;   // svart kropp med fäste + glasbanden (delarna slås ihop per material)
      const ma = { map: this._kagelTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide };
      const kagel = [0, 1].map(() => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial(ma));
        m.renderOrder = 20; m.visible = false; this._scen.add(m); this._allaMat.push(m.material); return m;
      });
      this._uppNer.push({ ent, arm, kagel, ner });
    }
    return this._uppNer;
  }

  _uppNerLjus(st, kand, natt, farg) {
    this._lampInit();
    const tackt = new Set(), bx = new THREE.Box3(), bg = new THREE.Box3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    for (const U of this._uppNerInit()) {
      const bas = U.ent.replace(/_[12]$/, ""), par = U.ner ? [null, U.ent] : st[bas + "_1"] && st[bas + "_2"] ? [bas + "_1", bas + "_2"] : [U.ent, U.ent];
      [U.ent, bas, ...par].forEach((e) => e && tackt.add(e));
      // svarta delen (störst) går från väggen ut förbi glaset; glaset sitter längre från väggsidan än från ytterkanten
      const [b1, b2] = U.arm.map((m) => new THREE.Box3().setFromObject(m)), stor = b1.getSize(c).lengthSq() >= b2.getSize(n).lengthSq();
      bx.copy(stor ? b1 : b2); bg.copy(stor ? b2 : b1); bg.getCenter(c);
      const xled = bx.max.x - bx.min.x > bx.max.z - bx.min.z;
      let vx = c.x, vz = c.z;
      if (xled) { const ut = c.x - bx.min.x < bx.max.x - c.x ? -1 : 1; n.set(ut, 0, 0); vx = (ut > 0 ? bx.min.x : bx.max.x) + ut * 0.006; }
      else { const ut = c.z - bx.min.z < bx.max.z - c.z ? -1 : 1; n.set(0, 0, ut); vz = (ut > 0 ? bx.min.z : bx.max.z) + ut * 0.006; }
      par.forEach((e, i) => {
        const m = U.kagel[i], f = e && this._pa(e) && !this._arDold("lamp", e) ? lampFarg(st, [e]) : null;
        m.visible = !!f; if (!f) return;
        const upp = i === 0, br = 0.15 + 0.85 * f.br, len = upp ? 1.1 : Math.max(0.6, c.y + 0.1);
        farg.setHex(tillHex(f.c));
        m.position.set(vx, c.y + (upp ? 0.09 : -0.09), vz);
        m.lookAt(vx + n.x, m.position.y, vz + n.z);
        m.scale.set(len * 0.55, upp ? len : -len, 1);
        m.material.color.copy(farg).multiplyScalar(0.5 * br * (0.25 + 0.75 * natt));
        // LJN-12 (N9 L0): i ljusprovet gav uppfarten 1,5× och garagedörren 2,5× en vägglykta (punktljus 0,6 m från en ljus vägg = mättad yta
        // + bloom). Närmare armaturen blev det värre (I/h²). Avståndet behålls, flödet halveras och käglan går 0,9 → 0,5. Riktningen kommer i L3 (LJN-5, spotar).
        kand.push({ ent: e, b: ljusB(st, [e]), uppner: true, ner: !!U.ner, kagel: m, spotPos: new THREE.Vector3(c.x + n.x * 0.08, c.y + (upp ? 0.1 : -0.1), c.z + n.z * 0.08), spotRikt: new THREE.Vector3(n.x * 0.12, upp ? 1 : -1, n.z * 0.12), pos: new THREE.Vector3(c.x + n.x * 0.6, c.y + (upp ? 0.55 : -0.3), c.z + n.z * 0.6), farg: farg.clone(), br, ute: true, kraft: false, del: U.ner ? 0.4 : 0.15, w: 1.2 * br * (0.2 + 0.8 * natt) });
      });
    }
    return tackt;
  }
}
export { Lampor3d as Metoder };   // kortet lägger metoderna på sin klass
