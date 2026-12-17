import { phHtml } from "./ikoner.js";   // PR3-14: panelrubriken med ✕ (gemensam)
// Lamporna i 3D: armaturer, nya lampor, flytta, spara (sg_lampor_pos), glöd och ljus.
// GENOMGANG #16: flyttat ordagrant ur sg-hus-3d.js. Metoderna läggs på kortets klass (SgHus3d) med oförändrade namn,
// så this är kortet och anropen utifrån (Ångra flytt _angra*, fn/-modulerna, panelerna) fungerar som förut.
// Laddas statiskt av kortet; publicera_3dkort.py sätter ?v= på importen. Ladda aldrig upp filen på annat sätt.
import * as THREE from "../three.module.min.js";
import { heightError, MODES, readPos, writePos, surfaceUnder, placeText, modeStyle } from "./placering.js";   // #26 steg 1: läge v2 + ytor
import { showStatus } from "./stil.js";   // U4 F4: sparstatus i fast rad längst ned
import { feelAgain, buildGeometry, heightFor, FAMILIES, loadCatalog } from "./lampmodeller.js";   // 29b2: form efter modellnummer
import { FM_ID } from "./byggsats.js";
import { cornerSheen } from "./lampbojd.js";   // LM-12
import { formImage, sourceHtml, searchHtml, searchConnect, searchStyle } from "./lampsok.js";   // LM-4
import { spotEntries, spotAssign, spotObs } from "./spotar3d.js";   // en entitet, flera spotar som placeras var för sig
import { character, glowTex } from "../oversikt.js";
import { lightType, lightData, lightFactor, lightB, lightText, REF_INTENSITY, spotAimDirText } from "./ljusdata.js";
import { WallSheen } from "./vaggsken.js";   // N9 L4: väggsken och däckljus för lampor utan riktigt ljus
import { createPool, LightDistribution, concentration, exposure, lightLift } from "./ljusbudget.js";   // N9 L3: spotar, budget, övertoning, exponering   // N9 L1: ljusbudget efter lumen (bara med designflaggan)
const montF = (k, type) => (k.upDown ? (k.part || 1) / lightFactor(lightData(null, type).lm, 1) : 1);   // uppljusets del av lampans ljus
const roomBoxes = (o) => (o._room || []).map((r) => r.box).filter((b) => Array.isArray(b) && b.length === 4);
const STRONG_OUTDOOR = new Set(["cold", "whiteWall", "sheen"]);   // strålkastare: längre räckvidd
let esc, lampColor, toHex, roomTempFromHA;   // från kortet, sätts av beroenden() innan kortet skapas
// långa lister lyser längs hela längden, inte i en punkt på mitten: null = vanlig lampa, [] = flera spotar i en lampa,
// annars listens sidor [{ x, z, len, v }] från mitten (en rak sträcka eller ett varv runt en rektangel; v = vridning)
function listTexture(card) {   // jämnt längs listen, tonar ut uppåt, nedåt och mot ändarna
  const c = document.createElement("canvas"); c.width = 128; c.height = 64; const x = c.getContext("2d"), d = x.createImageData(128, 64);
  for (let j = 0; j < 64; j++) for (let i = 0; i < 128; i++) {
    const v = Math.max(0, 1 - Math.abs(j - 31.5) / 31.5), u = Math.min(1, (63.5 - Math.abs(i - 63.5)) / 24), o = (j * 128 + i) * 4;
    d.data[o] = d.data[o + 1] = d.data[o + 2] = 255; d.data[o + 3] = 150 * v * v * u * u * (3 - 2 * u);
  }
  x.putImageData(d, 0, 0); const t = character(c); card._textures.push(t); return t;
}
function segment(m) {
  const g = m && m.geometry; if (!g) return null;
  if (g.userData.sides !== undefined) return g.userData.sides;
  if (m.isPoints) return (g.userData.sides = []);   // ljuspunkter (decklights, slingor ute) är inga trianglar: utan detta blev omslutande rektangelns sidor "lister" ute på gräset
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox, x = b.max.x - b.min.x, z = b.max.z - b.min.z, len = Math.max(x, z);
  if (len <= 0.7) return (g.userData.sides = null);
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, nr = (i) => (ix ? ix.getX(i) : i); let edge = 0;
  for (let i = 0; i < n; i += 3) for (let j = 0; j < 3; j++) { const a = nr(i + j), c = nr(i + (j + 1) % 3); edge = Math.max(edge, Math.hypot(p.getX(a) - p.getX(c), p.getZ(a) - p.getZ(c))); }
  if (edge < len * 0.5) return (g.userData.sides = []);   // ingen yta löper längs lampan: spotar, inte en list
  const q = Math.PI / 2;
  return (g.userData.sides = Math.min(x, z) < 0.1 ? [{ x: 0, z: 0, len, v: z > x ? q : 0 }]
    : [{ x: 0, z: -z / 2, len: x, v: 0 }, { x: 0, z: z / 2, len: x, v: 0 }, { x: -x / 2, z: 0, len: z, v: q }, { x: x / 2, z: 0, len: z, v: q }]);
}
// skenet runt en list: lodrätt mot väggen eller sockeln bakom, och på golvet när listen sitter lågt. Nära taket bara nedåt
function listSheen(card, scen, S, y) {
  const mat = new THREE.MeshBasicMaterial({ map: card._listTex ||= listTexture(card), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }); card._allMat.push(mat);
  const g = new THREE.Group(); g.name = "listsken";
  const plan = (downwards) => { const p = new THREE.PlaneGeometry(1, downwards ? 0.5 : 1); if (downwards) { p.translate(0, -0.25, 0); const u = p.attributes.uv; for (let i = 0; i < 4; i++) u.setY(i, u.getY(i) * 0.5); } return p; };
  const wall = plan(y > 1.9), floor = y < 0.3 ? plan(false).rotateX(-Math.PI / 2) : null;
  for (const s of S) {
    const add = (geo, sy, sz, dy) => { const m = new THREE.Mesh(geo, mat); m.position.set(s.x, dy, s.z); m.rotation.y = s.v; m.scale.set(s.len * (S.length > 1 ? 1.05 : 1.25), sy, sz); m.renderOrder = 21; m.raycast = () => {}; g.add(m); };
    add(wall, 0.9, 1, 0); if (floor) add(floor, 1, 0.5, 0.045 - y);   // L4b: golvranden smal
  }
  scen.add(g); return { g, mat, S };
}
export function dependencies(d) { ({ esc, lampColor, toHex, roomTempFromHA } = d); }

class Lamps3d {
  // ---------- flytta lampor i 3D (lagring: frontend system data sg_lampor_pos = { entitet: [x, z] } i meter, samma axlar som växterna) ----------
  // Bara lampor som är egna föremål i modellen (lampa_*) kan flyttas; höjden ändras inte. Husbilden följer med vid nästa ombyggnad (modell.py läser samma nyckel).
  _lampInit() {
    if (this._lampM) return;
    this._lampM = new Map(); this._lampFm = [];   // _lampFm (LM-4): tillagda lampor kopplade till en entitet, [entitet, L]. De flyttas i Inred, inte i Placera
    for (const [nameLabel, ent] of Object.entries(this._data.hooks.lampObject)) {
      const meshes = this._meshPerName[nameLabel] || [], box = new THREE.Box3();
      for (const m of meshes) box.union(m.geometry.boundingBox);
      if (!meshes.length || box.isEmpty()) continue;
      if (FM_ID.test(nameLabel)) {
        const f = (this._fmStorage || {})[nameLabel] || {}, lang = /^lm_(list|slinga|utespot|marklampor)$/.test(f.type) && f.m[0] > 70;
        this._lampFm.push([ent, { nameLabel, meshes, c0: box.getCenter(new THREE.Vector3()), fm: true, mark: null, floor: this._roomAt(f.x, f.z) ? f.y - (f.height || 0) / 100 : null,
          stretch: lang ? (f.type === "lm_list" ? f.corner ? cornerSheen(f, box.getCenter(new THREE.Vector3()).x, box.getCenter(new THREE.Vector3()).z) : [{ x: 0, z: 0, len: f.m[0] / 100, v: ((f.aimDir || 0) * Math.PI) / 180 }] : []) : null }]);
        continue;
      }
      if ((this._data.hooks.roundOff || []).includes(nameLabel)) {   // klotlampor: mjuk rund skuggning i stället för platta facetter
        const c = box.getCenter(new THREE.Vector3()), v = new THREE.Vector3();
        for (const m of meshes) { const P = m.geometry.attributes.position, N = m.geometry.attributes.normal; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).sub(c).normalize(); N.setXYZ(i, v.x, v.y, v.z); } N.needsUpdate = true; }
      }
      this._lampM.set(ent, { nameLabel, meshes, c0: box.getCenter(new THREE.Vector3()), ymin0: box.min.y, ymax0: box.max.y, mark: null });
    }
    // utelampornas ljuspunkter (slingor, listor, spotar, vägglyktor): varje post flyttas som en helhet. Poster som följer ett träd
    // (spotarna vid Rudolph/syrénen) flyttas med trädet i Växter-läget.
    for (const u of this._outdoor || []) {
      const own = !u.follow && this._lampM.get(u.ent[0]);
      if (own) { (own.sheen ||= []).push(u.pts); if (u.pole) own.sheen.push(u.pole); continue; }   // utelampa med eget föremål (kloten): skenet följer med när den flyttas
      if (u.follow) { this._lampFollow(u); continue; }
      if (u.individual) { for (const [k, L] of spotEntries(u)) this._lampM.set(k, L); continue; }   // varje spot flyttas och sparas för sig
      const c = new THREE.Vector3(); let n = 0;
      if (u.pts.isPoints) { const a = u.pts.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) { c.x += a[i]; c.y += a[i + 1]; c.z += a[i + 2]; n++; } }
      else for (const ch of u.pts.children) { c.add(ch.position); n++; }
      if (!n) continue;
      this._lampM.set(u.ent[0], { nameLabel: "ute_" + u.ent[0], meshes: [u.pts], c0: c.divideScalar(n), mark: null, outdoor: u, simple: n === 1 });
    }
    for (const [ent, L] of Object.entries(this._newerL || {})) this._lampM.set(ent, L);
    this._lampFixtures();
  }

  // lampor som följer en växt (spotar vid träd): markeras och går att välja, men flyttas med växten (BUG-1215-RING)
  _lampFollow(u) {
    const base = u.ent[0]; let k = base, i = 1; while (this._lampM.has(k)) k = `${base}#${++i}`;
    const c = new THREE.Box3().setFromObject(u.pts).getCenter(new THREE.Vector3());
    this._lampM.set(k, { nameLabel: "ute_" + k, meshes: [new THREE.Object3D()], c0: c, mark: null, outdoor: u, simple: true, follow: true, base });
  }

  // armaturer (takarm_, kronan_, mobel_golvlampa_ …, vägglyktornas armatur_) hör till närmaste lampa inom 0,9 m och följer med när den flyttas.
  // Vid ombyggnad ritar bygg.py armaturen på lampans sparade läge, så då är förskjutningen noll.
  _lampFixtures() {
    const known = [...this._lampM.entries()].filter(([, L]) => !L.outdoor || (L.simple && !L.spot && !L.follow));
    const NAME = { fixture_upDown_theDriveway: "light.lampan_vid_uppfarten", fixture_upDown_theEntrance: "light.lampan_vid_entren_1", fixture_stralk: "light.stralkastare_uppfarten" };
    this._scen.updateMatrixWorld(true);
    const fam = {};
    for (const m of this._armMesh || []) (fam[m.name] ||= []).push(m);
    for (const [nameLabel, ms] of Object.entries(fam)) {   // hela armaturen till en lampa: namnet om det pekar ut den, annars närmaste inom 0,9 m
      const mt = /^armatur_(?:altan|svart)_(.+)$/.exec(nameLabel), ent = NAME[nameLabel] || (mt && "light." + mt[1]);
      let bestOf = ent && this._lampM.get(ent);
      if (!bestOf) {
        const box = new THREE.Box3(); for (const m of ms) box.union(new THREE.Box3().setFromObject(m));
        const c = box.getCenter(new THREE.Vector3());
        let bd = 0.9;
        for (const [, L] of known) { const d = Math.hypot(c.x - L.c0.x, c.z - L.c0.z); if (d < bd) { bd = d; bestOf = L; } }
      }
      if (bestOf) for (const m of ms) (bestOf.arm ||= []).push({ m, x0: m.position.x, y0: m.position.y, z0: m.position.z });
    }
  }


  // ---------- nya lampor i HA: läggs in automatiskt ----------
  // Varje lampa (light.*) som har ett område i HA men saknas i modellen ritas av kortet: rutnät i områdets zon (samma som Zigbee-kartan),
  // höjd efter namnet, ingår i rummets panel och går att flytta med "Flytta lampor" (lagras i sg_lampor_pos som övriga). Grupper, status-LED och
  // segment hoppas över, liksom lampor i hus.json -> lampor_ej. Områden utan zon (eller lampor utan område) hamnar på en rad väster om huset.
  async _newerLamps() {
    const h = this._hass, d = this._data;
    if (!h || !h.entities || !h.states || !this._scen || !d.zigbee) return;
    this._entRef = h.entities;
    if (d.drawn && roomTempFromHA) roomTempFromHA(d, h);   // husritaren: rummets termometer ur HA-området
    for (const L of Object.values(this._newerL || {})) { this._slingNewAway(L); this._scen.remove(L.meshes[0]); L.meshes[0].geometry.dispose(); if (L.outline) L.outline.geometry.dispose(); if (L.mark) this._scen.remove(L.mark); this._lampM && this._lampM.delete(L.ent); }
    this._lamps = this._lamps.filter((l) => !(l.fresh));
    for (const g of d.roomGroups) g.light = g.light.filter((e) => !(g.freshOnes || []).includes(e)); for (const g of d.roomGroups) g.freshOnes = [];
    this._newerL = {};
    const knownOnes = new Set([...Object.values(d.hooks.lampObject), ...d.outdoorLamps.flatMap((u) => u.ent), ...(d.lamps_not || [])]);
    this._lampInit();
    for (const [e, L] of this._lampFm) {   // LM-4: en kopplad lampa räknas till rummet (HA-området, annars där den sitter)
      const q = h.entities[e], a = q && (q.area_id || (q.device_id && h.devices && h.devices[q.device_id] && h.devices[q.device_id].area_id)), r = (d.regions || {})[a] || (this._roomAt(L.c0.x, L.c0.z) || {}).id;
      const g = r && !d.roomGroups.some((x) => x.light.includes(e)) && d.roomGroups.find((x) => x.room.includes(r)); if (g) { g.light.push(e); g.freshOnes.push(e); }
    }
    const region = (e) => e.area_id || (e.device_id && h.devices && h.devices[e.device_id] && h.devices[e.device_id].area_id) || null;
    const freshOnes = [];
    // Exempelhuset saknar egna HA-områden. Behåll kopplade lampor men placera inga automatiskt.
    for (const e of d.exampleHouse ? [] : Object.values(h.entities)) {
      const id = e.entity_id, st = h.states[id];
      if (!id.startsWith("light.") || !st || knownOnes.has(id)) continue;
      if (st.attributes.entity_id || /segment|status_led|_dnd|do_not_disturb/.test(id)) continue;   // grupper m.m.
      const dev = e.device_id && h.devices ? h.devices[e.device_id] : null;
      freshOnes.push({ id, area: region(e), dev, nameLabel: ((st.attributes && st.attributes.friendly_name) || id).trim() });
    }
    this._newerList = freshOnes;
    if (!freshOnes.length) { this._entList = null; if (this._lampFm.length) { this._apply(); this._updateChips(); } return; }
    // NAV-N7b: läsningarna parallellt; katalogen (~340 kB) hämtas bara om någon lampa saknar handskriven modell (niva "kand" utan katalog = MODELLER)
    const scene = this._scen;
    const [rPos, rChoice] = await Promise.all([this._readOut("sg_lampor_pos").catch(() => null), this._readOut("sg_lampmodell").catch(() => undefined)]);
    if (this._scen !== scene || this._newerList !== freshOnes) return;
    const pos = rPos || {};
    this._lampModChoice = rChoice === undefined ? this._lampModChoice || {} : rChoice || {};   // 29b2: vald form, längd, vridning
    if (freshOnes.some((n) => feelAgain(n.dev, n.nameLabel, this._lampModChoice[n.id]).level !== "known")) await loadCatalog();
    if (this._scen !== scene || this._newerList !== freshOnes) return;
    const Z = d.zigbee, auto = this._zbAuto(freshOnes.filter((n) => Z.zone[n.area]).map((n) => ({ id: n.id, area: n.area })));
    const g0 = (d.mark && d.mark.level) || 0, outdoor = new Set(Z.outdoor || []);
    const colour = new THREE.Color((d.material.lampItem || { c: "#f4eccb" }).c);
    let rad = 0;
    for (const n of freshOnes) {
      let x, z;
      const a = auto[n.id];
      if (a) { [x, z] = this._zbToM(a); } else { x = -2.2; z = 1.0 + 0.6 * rad++; }
      const ry = a ? (((d.room || []).find((r) => r.id === (d.regions || {})[n.area]) || {}).y || 0) : 0;   // ritat hus: rummets våning
      const isOutdoor = outdoor.has(n.area), modelRef = feelAgain(n.dev, n.nameLabel, this._lampModChoice[n.id]);   // 29b2: formfamilj ur modellnumret
      const height = heightFor(modelRef.fam, modelRef.measure, { outdoor: isOutdoor, roof: d.ceilHeight || 2.5 }) + (isOutdoor ? g0 : 0);
      const m = new THREE.MeshLambertMaterial({ color: colour, emissive: 0x000000, side: THREE.DoubleSide }); this._allMat.push(m);
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); mesh.name = "lampa_" + n.id.split(".")[1]; mesh.castShadow = false;
      const p = pos[n.id];
      if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) { x = p[0]; z = p[1]; }
      mesh.position.set(x, 0, z);
      this._scen.add(mesh);
      const L = { ent: n.id, nameLabel: mesh.name, meshes: [mesh], c0: new THREE.Vector3(0, height + ry, 0), mark: null, fresh: true, dev: n.dev, lampName: n.nameLabel, isOutdoor, ry, g0 };
      this._lampForm(L, modelRef);
      this._newerL[n.id] = L; this._lamps.push({ m, ent: n.id, fresh: true });
      if (this._lampM) this._lampM.set(n.id, L);
      const roomId = (d.regions || {})[n.area], g = roomId && d.roomGroups.find((q) => q.room.includes(roomId));
      if (g) { g.light.push(n.id); (g.freshOnes ||= []).push(n.id); }
    }
    this._entList = null;   // signaturen ska följa de nya lamporna
    this._slingNewer();   // fn/slinga.js
    this._apply(); this._updateChips(); this._drawNow();
    if (this._lampMove || this._entOnCat("lamps")) { this._lampSelection(); for (const L of Object.values(this._newerL)) { if (L.mark) L.mark.visible = true; if (L.outline) L.outline.visible = true; } }
  }

  async _lampRead() {
    this._lampLast = true; this._lampDone = false;
    this._lampInit(); this._lampReadError = false;
    try {   // slingor/listor utomhus (flera ljuspunkter) sparas för sig i sg_utelampor_pos: bygget (modell.py) läser bara sg_lampor_pos
      const [r, u] = await Promise.all(["sg_lampor_pos", "sg_utelampor_pos"].map((key) => this._readOut(key).catch(() => { this._lampReadError = true; return null; })));
      this._lampPos = Object.assign({}, r || {}, u || {});
    }
    catch (e) { this._lampPos = {}; }
    this._lampSesOver = [];
    if (this._scen) this._scen.updateMatrixWorld();
    for (let [ent, L] of [...this._lampM]) {
      if (L.follow || this._slingRead(ent)) continue;   // egen form (fn/slinga.js)
      if (L.form) { this._slingAssign(ent, null); L = this._lampM.get(ent); }   // formen är borta ur det lästa (import)
      const p = readPos(this._lampPos[ent]);
      this._lampGround(L);
      if (!p) { if (!L.outdoor && L.modeKey === "auto") this._lampAssign(ent, L.c0.x, L.c0.z); continue; }   // står på en yta: ställ den på ytan
      if (!L.outdoor) Object.assign(L, { modeKey: (p.modeKey !== "opening" && p.modeKey) || L.ground.modeKey, h: Number.isFinite(p.h) ? p.h : L.h, turnedOn: p.turnedOn || null });
      this._lampAssign(ent, p.x, p.z);
      if (L.missing) this._lampSesOver.push(ent);
    }
    this._lampDone = true; this._slingFollow(); this._lampTracking((m) => m.read(this));
    const n = this._lampSesOver.length;   // UX-punkt 4: "Behöver ses över" – faller aldrig tyst till golvet
    if (n && this.isAdmin()) {
      this._message(`${n === 1 ? "En lampa behöver" : n + " lampor behöver"} ses över: ytan ${n === 1 ? "den" : "de"} stod på finns inte längre (${this._lampSesOver.map((e) => this._name(e)).slice(0, 3).join(", ")}${n > 3 ? " …" : ""}). Välj Placera → Lampor.`);
      clearTimeout(this._lampSoT); this._lampSoT = setTimeout(() => this._message(""), 8000);
    }
    this._drawNow();
  }

  _lampTracking(doIt) { return (this._lfM ||= import("./lampfolj.js" + new URL(import.meta.url).search)).then((m) => (this._lfL = m, doIt(m))).catch((e) => this._error("lampa följer växt", e)); }   // UX-1215-VL

  _lampAssign(ent, x, z) {   // flyttar lampans nät (och markeringen) till absolut x/z
    const L = this._lampM.get(ent);
    if (!L || L.follow) return;
    const dx = x - L.c0.x, dz = z - L.c0.z;
    let dy = L.meshes[0].position.y || 0;
    if (!L.outdoor) { this._lampGround(L); const y = this._lampY(L, x, z); if (y != null) dy = y - L.c0.y; }
    for (const m of L.meshes) { m.position.x = dx; m.position.y = dy; m.position.z = dz; }
    for (const a of L.arm || []) { a.m.position.x = a.x0 + dx; a.m.position.y = (a.y0 || 0) + dy; a.m.position.z = a.z0 + dz; }
    for (const s of L.sheen || []) s.position.set(dx, s.isPoints || s.isGroup ? dy : s.position.y, dz);
    if (L.spot) spotAssign(L, x, z);
    if (L.mark) { if (L.spot) L.mark.position.set(x, L.c0.y + dy, z); else this._lampGroundPlace(L); }
  }

  // #26 steg 1: lampans standardläge ur modellen – står den på en yta (auto), hänger den i taket eller sitter den på väggen
  _lampGround(L) {
    if (L.ground || L.outdoor) return;
    const s = this._scen ? surfaceUnder(this, L.c0.x, L.c0.z, { without: this._lampCustom(L) }) : null, roof = (this._data && this._data.ceilHeight) || 2.5;
    let peak = L.ymax0;   // armaturen (sladd, takkopp) räknas med: en pendel med sladd upp till taket hänger i taket
    for (const a of L.arm || []) { const g = a.m.geometry; if (!g.boundingBox) g.computeBoundingBox(); peak = Math.max(peak, g.boundingBox.max.y + (a.m.position.y - (a.y0 || 0))); }
    // vägglampor går inte att skilja från andra hängande ur geometrin: de blir "Egen höjd" (höjden står kvar), admin väljer Vägg
    // en yta strax under (modellens lamphöjder är uppskattade, t.ex. fönsterlampor 10–15 cm över brädan) = står på den
    const modeKey = peak >= roof - 0.3 ? "roof" : s && s.y <= L.ymin0 + 0.12 && s.y >= L.ymin0 - 0.25 ? "auto" : L.ymin0 < 0.1 ? "floor" : "own";
    L.ground = { modeKey, h: L.c0.y };
    if (L.modeKey == null) Object.assign(L, { modeKey, h: L.c0.y, turnedOn: modeKey === "auto" && s ? s.turnedOn : null });
  }
  _lampCustom(L) { return [...L.meshes, ...(L.arm || []).map((a) => a.m)]; }
  // mitthöjden för läget; null = låt stå (ingen yta hittad och ingen senast känd höjd)
  _lampY(L, x, z) {
    const foot = L.c0.y - L.ymin0;
    if (L.modeKey === "auto" || L.modeKey === "floor") {
      const s = surfaceUnder(this, x, z, { without: this._lampCustom(L), floor: L.modeKey === "floor" });
      if (s) { L.missing = false; L.surface = s.y; if (L.modeKey === "auto") L.turnedOn = s.turnedOn; L.h = s.y + foot; return L.h; }
      if (L.modeKey === "floor") { L.surface = 0.04; L.h = 0.04 + foot; return L.h; }
      L.missing = true;   // ytan borta (möbeln borttagen): står kvar på senast kända höjd, i listan Behöver ses över
      return Number.isFinite(L.h) ? L.h : null;
    }
    L.missing = false;   // vägg/tak/egen höjd: ingen yta behövs
    return Number.isFinite(L.h) ? L.h : null;
  }
  _lampPlace(ent) {
    const L = this._lampM && this._lampM.get(ent);
    if (!L || L.outdoor) return "";
    const nameLabel = (n) => {   // fönsterbrädorna heter efter rummet (bygg.py fonsterbrada): "fönsterbrädan i Matsal"
      const m = /^fonsterbrada_(.+)_\d+$/.exec(n), r = m && ((this._data && this._data.room) || []).find((q) => q.id === m[1]);
      return r ? `fönsterbrädan i ${r.nameLabel}` : this._itemsName(n);
    };
    return placeText({ modeKey: L.modeKey, h: L.h, turnedOn: L.turnedOn, surface: L.surface, missing: L.missing }, nameLabel) || "Inte bestämt än – dra lampan dit den sitter";
  }

  _lampSelection() {
    const res = this._zbResources();
    for (const L of this._lampM.values()) {
      if (L.mark) continue;
      const sp = new THREE.Sprite(res.slab); sp.renderOrder = 22; sp.visible = false;
      L.mark = sp; this._lampGroundPlace(L); this._scen.add(sp);   // fn/lampmark.js
    }
  }

  _lampMoveMode(turnedOn) {
    if (turnedOn && this._mode) this._mode.opens("placera-lampor");   // U6a: ett verktyg i taget
    if (turnedOn && (!this._scen || !this._hass)) return;
    this._lampMove = !!turnedOn;
    const fb = this.shadowRoot.querySelector(".lpf");
    fb.setAttribute("aria-pressed", String(this._lampMove)); fb.textContent = this._lampMove ? "Klar med lamporna" : "Flytta lampor";
    this._canvas.style.cursor = "";
    if (turnedOn) {
      this._lampInit(); this._lampSelection();
      if (!this._moveAll) {   // NAV-N4d: i "Allt" står de andra sorterna kvar
        if (this._plantMove) this._plantMoveMode(false);
        if (this._zbMove) this._zbMoveMode(false);
        if (this._entMove) this._entMoveMode(false);
      }
      if (this._displayMode !== 1) this._assignDisplayMode(1, !this._withoutMotion());   // lamporna sitter under taket
      this._message("Tryck på en lampa och dra den, eller använd pilarna i panelen."); setTimeout(() => this._message(""), 3500);
    } else if (this._lampSelected) this._closePanel(false);
    for (const L of this._lampM ? this._lampM.values() : []) { const isVisible = !!turnedOn || this._entOnCat("lamps"); if (L.mark) L.mark.visible = isVisible; if (L.outline) L.outline.visible = isVisible; }
    this._drawNow();
  }

  _lampScale() {
    this._lampSelectedSync();   // fn/lampmark.js
    if (!(this._lampMove || this._entOnCat("lamps")) || !this._lampM) return;
    const narrow = this._frame_el.clientWidth < 600, h = this._frame_el.clientHeight || 1, k = h / (2 * Math.tan((this._cam.fov * Math.PI) / 360));
    for (const [ent, L] of this._lampM) {
      if (!L.mark) continue;
      const perM = k / (this._cam.position.distanceTo(L.mark.position) || 1);
      L.mark.scale.setScalar(Math.max(narrow ? 26 : 30, 0.5 * perM) * (ent === this._lampSelected ? 1.35 : 1) / perM);
    }
  }

  _pickUpLamp(e) {   // närmaste lampa på skärmen inom träffytan (44 × 44 punkter)
    if (!this._lampMove || !this._lampM || !this._cam) return null;
    const r = this._canvas.getBoundingClientRect(), v = new THREE.Vector3(), x = e.clientX - r.left, y = e.clientY - r.top;
    const display = (p) => { v.fromArray(p).project(this._cam); return v.z > 1 ? null : [((v.x + 1) / 2) * r.width, ((1 - v.y) / 2) * r.height]; };
    let bestOf = null, spacing = Infinity;
    if (this._slingE) return null;   // Ändra formen: de andra lamporna är gömda
    this._cam.updateMatrixWorld();
    for (const [ent, L] of this._lampM) {
      if (!L.mark || this._isHidden("lamp", ent)) continue;
      v.copy(L.mark.position).project(this._cam);
      if (v.z > 1) continue;
      const a = Math.hypot(((v.x + 1) / 2) * r.width - x, ((1 - v.y) / 2) * r.height - y);
      if (a <= 24 && a < spacing) { spacing = a; bestOf = ent; }
    }
    if (!bestOf) for (const [ent, L] of this._lampM) {   // ingen knapp under pekaren: själva slingan
      if (!L.mark || this._isHidden("lamp", ent)) continue;
      const a = this._lampHit(ent, L, display, x, y); if (a <= 14 && a < spacing) { spacing = a; bestOf = ent; }
    }
    return bestOf;
  }

  _showLamp(ent) {
    const L = this._lampM && this._lampM.get(ent);
    if (!L) return;
    if (this._slingE && this._slingE.ent === ent) return this._slingPanel();   // Ångra m.m. i läget Ändra formen
    this._selected = null; this._plantSelected = null; this._zbSelected = null; this._lampSelected = ent;
    this._floorColor(); this._updateChips();
    const nameLabel = this._name(ent), moved = !!(this._lampPos && this._lampPos[ent]);
    this._panel.setAttribute("aria-label", nameLabel);
    this._panel.innerHTML = `${phHtml(esc(nameLabel))}
      ${L.follow ? '<p class="sam">Lampan följer växten den lyser på. Flytta växten så följer lampan med.</p>' : this._finHtml("lamp", ent, "Flytta lampan", 'data-act="lflytt"', `Dra lampan till rätt plats, eller använd pilarna och måtten. ${L.outdoor ? L.spot || L.simple ? "Höjden ändras inte." : "Höjd, längd och vinkel finns under Ändra formen." : "Höjden följer läget."}`)}
      ${this._slingButton(ent)}
      ${this.isAdmin() ? '<div class="lfolj"></div>' : ""}
      ${L.fresh && L.modelRef ? this._lampModHtml(L) : ""}
      ${L.outdoor ? "" : this._lampModeHtml(L)}
      ${moved ? `<button type="button" class="alla" data-act="lreset" data-key="lr">Återställ läget</button>` : ""}
      ${this._lightRowHtml(ent, L)}
      <div class="vx"><dl><dt>Plats</dt><dd>${moved ? "Flyttad av dig" : "Ursprungsläge (uppskattat)"}</dd>${L.outdoor ? "" : `<dt>Står</dt><dd class="lplats">${esc(this._lampPlace(ent))}</dd>`}${L.spot ? spotObs(L) : L.outdoor && !L.simple ? "<dt>Obs</dt><dd>Hela slingan/listan flyttas.</dd>" : ""}</dl></div>
      <button type="button" class="alla" data-act="info" data-e="${L.spot ? L.spot.ent : L.base || ent}" data-key="li">Mer information</button>
      ${L.spot ? "" : this._hideButton("lamp", ent, nameLabel)}`;
    if (this._panel.querySelector(".lfolj")) this._lampTracking((m) => m.panel(this, ent));
    this._panel.hidden = false;
    const hi = this._panel.querySelector("[data-lhojd]");
    if (hi) hi.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); this._lampAssignHeight(); } });
    const li = this._panel.querySelector("[data-lmlangd]");   // Enter i Längd = Sätt längd
    if (li) li.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); const k = this._panel.querySelector('[data-act="lmlangd"]'); if (k) this._lampModCurrent(k); } });
    const so = this._panel.querySelector("details.lmod .lsok");   // LM-4: sökningen kopplas först när Form öppnas
    if (so) {
      const det = so.closest("details"), run = () => { if (!det.open || so.dataset.pa) return; so.dataset.pa = "1"; searchConnect(det, () => {}); };
      searchStyle(this.shadowRoot);
      so.querySelector("ul").addEventListener("click", (e) => { const b = e.target.closest("[data-lmnr]"); if (b) { e.stopPropagation(); this._lampModCurrent(b); } });
      det.addEventListener("toggle", run); run();
    }
    this._panel.querySelector(".x").focus({ preventScroll: true });
    this._drawNow();
  }

  // ---------- N9 L1 (LJN-1): lampans ljus i lumen, bara med designflaggan. Standard per typ ("uppskattat") eller eget värde i sg_lamp_ljus ----------
  _lightTypeFor(ent, L) {
    const h = L.c0.y - (L.floor || 0), U = (this._upDownward || []).find((u) => u.ent === ent || u.ent.replace(/_[12]$/, "") === ent);
    return lightType({ roof: !L.outdoor && h >= 1.9, small: !L.outdoor && h < 0.7, outdoor: !!L.outdoor, upDown: !!U, downward: !!(U && U.downward) });
  }
  _lightRowHtml(ent, L) {
    if (!(this.getAttribute && this.getAttribute("data-design") === "2")) return "";
    const d = lightData(ent, this._lightTypeFor(ent, L), this._lightOwn);
    return `<div class="vx lljus" role="group" aria-label="Ljus från lampan"><dl><dt>Ljus</dt><dd class="lljus-v" aria-live="polite">${esc(lightText(d))}</dd></dl>
      <div class="lljus-k" style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="alla" data-act="lljus" data-d="-1" style="flex:1 1 0;width:auto;margin:0" aria-label="Svagare: lägre lumen">Svagare</button><button type="button" class="alla" data-act="lljus" data-d="1" style="flex:1 1 0;width:auto;margin:0" aria-label="Starkare: högre lumen">Starkare</button></div>
      ${d.estimated ? `<p class="ovs">Uppskattat för en ${esc(d.nameLabel)}. Står lumen på förpackningen kan du stega dit.</p>` : `<button type="button" class="alla" data-act="lljus" data-d="0">Återställ uppskattningen</button>`}</div>${this._spotAimDirHtml(ent)}`;
  }
  // ---------- LJN-23: strålkastarens riktning per lampa. sg_lamp_ljus[ent].rikt = kompassriktning i grader (0 = norr, 90 = öster);
  // saknas den riktas strålkastaren ut från husets mitt (antaget). Kortets axlar: x öster, z söder. ----------
  _spotFor(ent) {
    const u = (this._outdoor || []).find((x) => x.ent.includes(ent));
    if (!u || !STRONG_OUTDOOR.has(u.style) || !u.p || !u.p.length || u.p.length > 2) return null;
    return u.style === "sheen" && u.pts.children.length === 1 ? null : u;   // sken under taket lyser ned, ingen riktning
  }
  _spotGrad(u) {
    const e = this._lightOwn && this._lightOwn[u.ent[0]], r = e ? +e.aimDir : NaN;
    if (Number.isFinite(r)) return { g: ((r % 360) + 360) % 360, own: true };
    const q = u.p[0], dx = q[0] + u.pts.position.x - 10.4, dz = q[2] + u.pts.position.z + 0.6;   // kortets husmitt (MITT i sg-hus-3d.js)
    return { g: (Math.round(Math.atan2(dx, -dz) * 180 / Math.PI / 5) * 5 + 360) % 360, own: false };
  }
  _spotAimDirHtml(ent) {
    const u = this._spotFor(ent); if (!u) return "";
    const r = this._spotGrad(u), txt = spotAimDirText(r);
    return `<div class="vx lrikt" role="group" aria-label="Strålkastarens riktning"><dl><dt>Riktning</dt><dd class="lrikt-v" aria-live="polite">${esc(txt)}</dd></dl>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="alla" data-act="lrikt" data-d="-15" style="flex:1 1 0;width:auto;margin:0" aria-label="Vrid strålkastaren 15 grader moturs">↺ 15°</button><button type="button" class="alla" data-act="lrikt" data-d="15" style="flex:1 1 0;width:auto;margin:0" aria-label="Vrid strålkastaren 15 grader medurs">↻ 15°</button></div>
      ${r.own ? `<button type="button" class="alla" data-act="lrikt" data-d="0">Återställ riktningen</button>` : `<p class="ovs">Antagen: ut från huset. Vrid tills ljuset pekar dit lampan lyser.</p>`}</div>`;
  }
  async _lampAimDirStep(d) {
    const ent = this._lampSelected, u = ent && this._spotFor(ent);
    if (!u) return;
    const key = u.ent[0], dd = +d, g = dd ? ((this._spotGrad(u).g + dd) % 360 + 360) % 360 : null;
    const assign = (r) => { const n = { ...(r[key] || {}) }; if (g == null) delete n.aimDir; else n.aimDir = g; if (Object.keys(n).length) r[key] = n; else delete r[key]; };
    this._lightOwn = { ...(this._lightOwn || {}) }; assign(this._lightOwn);
    this._apply && this._apply();
    const vt = this._panel.querySelector(".lrikt-v"); if (vt) vt.textContent = spotAimDirText(this._spotGrad(u));
    let txt = "Sparat.";
    try { await this._others("sg_lamp_ljus", assign); } catch (e) { txt = "Kunde inte spara riktningen. Försök igen."; }
    if (this._lampSelected !== ent) return;
    this._showLamp(ent);
    const b = this._panel.querySelector(`[data-act="lrikt"][data-d="${dd < 0 ? -15 : 15}"]`);
    if (b) b.focus({ preventScroll: true });
    showStatus(this._panel, txt);
  }
  async _lampLightStep(d) {
    const ent = this._lampSelected, L = ent && this._lampM && this._lampM.get(ent);
    if (!L) return;
    const STEP = [50, 100, 150, 200, 300, 400, 500, 600, 800, 1000, 1200, 1500, 2000, 2500, 3000, 4000];
    const now = lightData(ent, this._lightTypeFor(ent, L), this._lightOwn).lm, dd = +d;
    let lm = null;
    if (dd) { const i = STEP.findIndex((x) => x >= now - 0.5); const j = dd > 0 ? (STEP[i] > now + 0.5 ? i : i + 1) : (i < 0 ? STEP.length - 1 : i - 1); lm = STEP[Math.max(0, Math.min(STEP.length - 1, j < 0 ? 0 : j))]; }
    this._lightOwn = { ...(this._lightOwn || {}) };
    const assignLm = (r) => { const n = { ...(r[ent] || {}) }; if (lm) n.lm = lm; else delete n.lm; if (Object.keys(n).length) r[ent] = n; else delete r[ent]; };   // riktningen (LJN-23) står kvar
    assignLm(this._lightOwn);
    this._apply && this._apply();   // förhandsvisning direkt
    const vt = this._panel.querySelector(".lljus-v"); if (vt) vt.textContent = lightText(lightData(ent, this._lightTypeFor(ent, L), this._lightOwn));   // texten följer med innan sparningen är klar
    const focus = this.shadowRoot.activeElement && this.shadowRoot.activeElement.dataset.d;
    let txt = "Sparat.";
    try { await this._others("sg_lamp_ljus", assignLm); }
    catch (e) { txt = "Kunde inte spara ljuset. Försök igen."; }
    if (this._lampSelected !== ent) return;
    this._showLamp(ent);   // texten och knappen "Återställ uppskattningen" ritas om; fokus stannar på knappen man tryckte på
    const b = this._panel.querySelector(`[data-act="lljus"][data-d="${focus === "0" ? "1" : focus || "1"}"]`);
    if (b) b.focus({ preventScroll: true });
    showStatus(this._panel, txt);
  }

  // ---------- 29b2: lampans form efter modellnummer (fn/lampmodeller.js); val sparas i sg_lampmodell = { entitet: { fam, len, rikt } } ----------
  // ritar formen (familj + mått) och vridningen. Konturen visar lampor som sitter dolt (LED-list under skåp, bakom TV) genom möblerna i placeringsläget.
  _lampForm(L, modelRef) {
    const mesh = L.meshes[0], old = mesh.geometry, geo = buildGeometry(modelRef.fam, modelRef.measure);
    geo.translate(0, L.c0.y, 0); geo.computeBoundingBox();
    mesh.geometry = geo; old.dispose();
    if (L.outline) { mesh.remove(L.outline); L.outline.geometry.dispose(); L.outline = null; }
    if (FAMILIES[modelRef.fam].hidden) {
      this._lampOutlineMat ||= new THREE.LineBasicMaterial({ color: 0xffc94d, depthTest: false, transparent: true, opacity: 0.9 });
      const k = new THREE.LineSegments(new THREE.EdgesGeometry(geo), this._lampOutlineMat);
      k.renderOrder = 21; k.visible = !!(this._lampMove || this._entOnCat("lamps")); k.name = "kontur_" + L.nameLabel; mesh.add(k); L.outline = k;
    }
    const v = this._lampModChoice && this._lampModChoice[L.ent];
    mesh.rotation.y = v && Number.isFinite(v.aimDir) ? (v.aimDir * Math.PI) / 180 : 0;
    Object.assign(L, { modelRef, ymin0: geo.boundingBox.min.y, ymax0: geo.boundingBox.max.y });
  }

  _lampModHtml(L) {
    const M = L.modelRef, F = FAMILIES[M.fam], level = { known: "känd modell", series: "trolig form", guess: "formen okänd", selected: "vald av dig" }[M.level];
    const nr = ((this._lampModChoice || {})[L.ent] || {}).nr, len = F.line ? Math.round((M.measure.len || F.len) * 100) / 100 : null;
    const isOutdoorF = (f) => f.var === "mark" || /^Ute/.test(f.nameLabel), alla = Object.entries(FAMILIES);   // inne/ute i två grupper; lampans egen sida först
    const indoor = ["Inne", alla.filter(([, f]) => !isOutdoorF(f))], outdoor = ["Ute", alla.filter(([, f]) => isOutdoorF(f))], groups = L.isOutdoor ? [outdoor, indoor] : [indoor, outdoor];
    return `<details class="lage lmod"${M.level === "guess" || this._lmOpen ? " open" : ""}><summary>Form: ${esc(F.nameLabel)} (${esc(level)})</summary>
      <p class="hj">${esc(M.text)}${M.source ? `. ${sourceHtml(M.source)}${M.level === "series" || M.level === "guess" ? " Stämmer den inte: sök modellen nedan eller välj den form som liknar lampan mest." : ""}` : M.level === "guess" ? (/gissas/.test(M.text) ? ". Välj den form som liknar lampan mest." : ". Formen är gissad från namnet – välj den som liknar lampan mest.") : ""}</p>
      ${searchHtml()}
      ${groups.map(([rub, l]) => `<p class="hj lmrub" id="lmrub-${rub}">${rub}</p><div class="lagen" role="group" aria-labelledby="lmrub-${rub}">${l.map(([k, f]) =>
        `<button type="button" class="lmbild" data-act="lmfam" data-f="${k}" aria-pressed="${M.fam === k}">${formImage(k, null, 40)}${esc(f.nameLabel)}</button>`).join("")}</div>`).join("")}
      ${M.level === "selected" || nr ? `<button type="button" class="alla" data-act="lmfam" data-f="">Tillbaka till föreslagen form${nr ? "" : ` (${esc(FAMILIES[M.suggested].nameLabel)})`}</button>` : ""}
      ${F.line ? `<div class="lhojd"><label>Längd (m)<input type="number" inputmode="decimal" min="0.1" max="50" step="0.1" value="${len}" data-lmlangd></label>
        <button type="button" data-act="lmlangd">Sätt längd</button></div>` : ""}
</details>`;
  }

  _lampModBuild(ent, v, newForm) {   // formen byggs om; nyForm = ny standardhöjd och nytt läge (taklampa → list under skåpet osv.)
    const L = this._newerL[ent], modelRef = feelAgain(L.dev, L.lampName, v);
    this._lampModChoice[ent] = v;
    if (newForm) {
      L.c0.y = heightFor(modelRef.fam, modelRef.measure, { outdoor: L.isOutdoor, roof: (this._data && this._data.ceilHeight) || 2.5 }) + (L.isOutdoor ? L.g0 : 0) + L.ry;
      Object.assign(L, { ground: null, modeKey: null, h: undefined, turnedOn: null });
    }
    this._lampForm(L, modelRef);
    return modelRef;
  }
  async _lampModWrite(ent, v) {
    const error = (this._lampModError ||= new Set());   // formen i bilden är inte den sparade: Ångra ska skriva även om minnet redan stämmer
    error.add(ent); await this._others("sg_lampmodell", (r) => { if (Object.keys(v).length) r[ent] = v; else delete r[ent]; }); error.delete(ent);
  }
  async _lampModAssign(ent, v) {   // Ångra och Gör om (fn/redigera.js); läget sätts efteråt därifrån
    const L = this._newerL[ent], fam = L.modelRef.fam;
    this._lampModBuild(ent, v, feelAgain(L.dev, L.lampName, v).fam !== fam);
    this._lampGround(L);
    try { await this._lampModWrite(ent, v); return true; } catch (e) { return false; }
  }

  _lampTurn(ent, degrees) {   // fn/valj.js: R, knapparna och fältet i grader; flera tryck i rad blir ett ångersteg och en sparning
    const L = this._newerL && this._newerL[ent]; if (!L) return;
    this._undoStep("lamp", ent, "Vred");
    const v = { ...this._lampModChoice[ent] }; v.aimDir = (((v.aimDir || 0) + degrees) % 360 + 360) % 360; if (!v.aimDir) delete v.aimDir;
    const p = L.meshes[0].position, x = L.c0.x + p.x, z = L.c0.z + p.z;
    this._lampModBuild(ent, v, false); this._lampAssign(ent, x, z); this._drawNow();
    (this._lampModError ||= new Set()).add(ent);   // inte sparad än: Ångra skriver då alltid
    this._finSaid(`Vriden: ${v.aimDir || 0}°.`);
    const run = async () => { let t = `Sparat: ${v.aimDir || 0}°.`; try { await this._lampModWrite(ent, v); } catch (e) { t = "Kunde inte spara. Försök igen."; } if (this._lampSelected === ent) this._finSaid(t); };
    this._saverLater("lampvrid", ent, run);
  }

  async _lampModCurrent(b) {
    const ent = this._lampSelected, L = this._newerL && this._newerL[ent], act = b.dataset.lmnr ? "lmnr" : b.dataset.act;
    if (!L) return;
    const v = Object.assign({}, this._lampModChoice[ent]), sam = () => this._panel.querySelector(".sam");
    if (act === "lmfam") { if (b.dataset.f && FAMILIES[b.dataset.f]) v.fam = b.dataset.f; else delete v.fam; delete v.len; delete v.nr; }
    else if (act === "lmnr") { v.nr = b.dataset.lmnr; delete v.fam; delete v.len; }   // LM-4: modellen vald i sökningen
    else if (act === "lmlangd") {
      const inp = this._panel.querySelector("[data-lmlangd]"), x = Number(String(inp ? inp.value : "").replace(",", "."));
      if (!(x >= 0.1 && x <= 50)) { const s = sam(); if (s) s.textContent = "Skriv en längd mellan 0,1 och 50 meter."; return; }
      v.len = Math.round(x * 100) / 100;
    } else return;
    this._saverForget([ent], ["lampvrid"]);   // vridningen finns redan i v och sparas här
    this._undoNote("lamp", ent, this._undoPos("lamp", ent), act === "lmlangd" ? "Ändrade längden på" : "Ändrade formen på");   // DD-3
    const modelRef = this._lampModBuild(ent, v, act !== "lmlangd");
    const p = L.meshes[0].position; this._lampAssign(ent, L.c0.x + p.x, L.c0.z + p.z);
    this._lmOpen = true; this._showLamp(ent); this._lmOpen = false;
    const sel = act === "lmnr" ? "details.lmod summary" : act === "lmfam" ? `[data-act="lmfam"][data-f="${b.dataset.f ? b.dataset.f : modelRef.fam}"]` : `[data-act="${act}"]`;
    const kn = this._panel.querySelector(sel); if (kn) kn.focus({ preventScroll: true });
    this._drawNow();
    let txt = "Sparat.";
    try {
      await this._lampModWrite(ent, v);
      if (act !== "lmlangd") await this._lampSave(ent);   // läget hör till formen
    } catch (e) { txt = "Kunde inte spara. Försök igen."; }
    showStatus(this._panel, txt);
  }

  // läget (UX-punkt 2): bara på den markerade lampan, öppet direkt när ytan saknas
  _lampModeHtml(L) {
    const height = L.modeKey !== "auto" && L.modeKey !== "floor", cm = Number.isFinite(L.h) ? Math.round(L.h * 100) : "";
    modeStyle(this.shadowRoot);
    return `<details class="lage"${L.missing ? " open" : ""}><summary>Läge: ${esc(MODES[L.modeKey] || MODES.auto)}</summary>
      <div class="lagen" role="group" aria-label="Var lampan står">${Object.entries(MODES).map(([k, n]) =>
        `<button type="button" data-act="llage" data-l="${k}" aria-pressed="${L.modeKey === k}">${n}</button>`).join("")}</div>
      ${height ? `<div class="lhojd"><label>Höjd till mitten (cm)<input type="number" inputmode="numeric" min="0" max="600" step="5" value="${cm}" data-lhojd></label>
        <button type="button" data-act="lhojd">Sätt höjd</button></div>` : ""}
      <p class="hj">Automatiskt: lampan ställs på det som finns under den (bänk, fönsterbräda, golv) och följer med om möbeln flyttas i modellen.</p></details>`;
  }

  _lampAssignMode(modeKey) {
    const ent = this._lampSelected, L = this._lampM && this._lampM.get(ent);
    if (!L || L.outdoor || !MODES[modeKey]) return;
    this._undoStep("lamp", ent, "Ändrade läget för");
    this._lampSesOver = (this._lampSesOver || []).filter((e) => e !== ent);
    L.modeKey = modeKey; if (modeKey === "roof") L.h = ((this._data && this._data.ceilHeight) || 2.5) - (L.ymax0 - L.c0.y) - 0.02;
    const p = L.meshes[0].position;
    this._lampAssign(ent, L.c0.x + p.x, L.c0.z + p.z);
    this._showLamp(ent);
    const button = this._panel.querySelector(`[data-act="llage"][data-l="${modeKey}"]`); if (button) button.focus({ preventScroll: true });
    this._drawNow(); this._lampSave(ent);
  }

  _lampAssignHeight() {
    const ent = this._lampSelected, L = this._lampM && this._lampM.get(ent), inp = this._panel.querySelector("[data-lhojd]");
    if (!L || !inp) return;
    const v = Number(String(inp.value).replace(",", "."));
    if (heightError(this._panel, v)) return;
    this._undoStep("lamp", ent, "Ändrade höjden på");
    L.h = v / 100;
    const p = L.meshes[0].position;
    this._lampAssign(ent, L.c0.x + p.x, L.c0.z + p.z);
    const d = this._panel.querySelector(".lplats"); if (d) d.textContent = this._lampPlace(ent);
    this._drawNow(); this._lampSave(ent);
  }

  _lampStep(direction) {
    const id = this._lampSelected, L = this._lampM && this._lampM.get(id);
    if (!L) return;
    if (this._slingE) return this._slingStep(direction);
    this._undoStep("lamp", id);
    const r = this._finAimDir(direction), s = this._finStep(), p = L.meshes[0].position;
    this._lampAssign(id, L.c0.x + p.x + r.x * s, L.c0.z + p.z + r.z * s); this._finShow("lamp", id);
    this._drawNow();
    this._saverLater("lamp", id, () => this._lampSave(id));
  }

  _lampKey(ent) { const L = this._lampM && this._lampM.get(ent); return L && L.outdoor && (!L.simple || L.spot) ? "sg_utelampor_pos" : "sg_lampor_pos"; }

  async _lampWrite(others, key = "sg_lampor_pos") {   // läser om före skrivning så att en samtidig ändring från en annan skärm inte skrivs över
    await this._others(key, (pos) => { others(pos); });
    others(this._lampPos ||= {});   // samma ändring i den sammanslagna kopian (båda nycklarna)
  }

  async _lampSave(ent) {
    const L = this._lampM.get(ent);
    if (!L || L.follow || !this._hass) return;
    const r2 = (v) => Math.round(v * 100) / 100, p = L.meshes[0].position;
    let txt;
    const v = L.form ? this._slingValue(L) : L.outdoor ? [r2(L.c0.x + p.x), r2(L.c0.z + p.z)] : writePos({ x: L.c0.x + p.x, z: L.c0.z + p.z, modeKey: L.modeKey, h: L.h, turnedOn: L.turnedOn });
    const S = (this._lampIsWritten ||= new Map()); S.set(ent, (S.get(ent) || 0) + 1);
    try {
      if (!this._lampDone || this._lampReadError) txt = "Inte sparat: lampornas lägen kunde inte läsas. Ladda om sidan.";   // annars skrivs en form vi inte sett över
      else { await this._lampWrite((pos) => { pos[ent] = v; }, this._lampKey(ent)); txt = "Sparat."; }
    } catch (e) { txt = "Kunde inte spara. Försök igen."; }
    S.set(ent, S.get(ent) - 1);
    if (txt === "Sparat.") this._lampTracking((m) => m.saved(this, ent));
    if (txt === "Sparat." && this._lampSelected === ent && !this._panel.querySelector('[data-act="lreset"]')) {   // knappen och platstexten uppdateras utan att fokus flyttas
      const dd = this._panel.querySelector(".vx dd"), info = this._panel.querySelector('[data-act="info"]');
      if (dd) dd.textContent = "Flyttad av dig";
      if (info) info.insertAdjacentHTML("beforebegin", `<button type="button" class="alla" data-act="lreset" data-key="lr">Återställ läget</button>`);
    }
    const pl = this._lampSelected === ent && this._panel.querySelector(".lplats"); if (pl) pl.textContent = this._lampPlace(ent);   // efter varje drag/pilsteg
    if (!this._panel.hidden) showStatus(this._panel, txt); else { this._message(txt); setTimeout(() => this._message(""), 2500); }
    return txt === "Sparat.";
  }

  async _lampReset() {
    const ent = this._lampSelected, L = this._lampM.get(ent);
    if (!L) return;
    let txt;
    const before = this._undoPos("lamp", ent); this._saverForget([ent], ["lamp"]);
    try {
      await this._lampWrite((pos) => { delete pos[ent]; }, this._lampKey(ent));
      this._undoNote("lamp", ent, before, "Återställde");
      if (L.ground) Object.assign(L, { modeKey: L.ground.modeKey, h: L.ground.h, turnedOn: null, missing: false });
      if (L.form) this._slingAssign(ent, null);
      if (!L.newL) this._lampAssign(ent, L.c0.x, L.c0.z); this._redStd("lamp", ent); txt = L.newL ? "Lampan är rak igen." : "Tillbaka på ursprungsläget.";
      this._lampSesOver = (this._lampSesOver || []).filter((e) => e !== ent);
    }
    catch (e) { txt = "Kunde inte spara. Försök igen."; }
    this._showLamp(ent);
    showStatus(this._panel, txt);
    this._drawNow();
  }

  // ---------- verkligare lampljus: en ljuskälla vid varje tänd inomhuslampa (de starkaste, taklamporna först), glöd runt lampan
  // och ett ljuspöl på golvet under taklampor. Lampor utan eget föremål i modellen faller tillbaka på ljus i rummets mitt. ----------
  _glowInit() {
    if (this._glowL) return;
    this._lampInit();
    if (!this._glowTex) {
      this._glowTex = glowTex([[0, "rgba(255,255,255,1)"], [0.16, "rgba(255,255,255,0.6)"], [0.45, "rgba(255,255,255,0.17)"], [1, "rgba(255,255,255,0)"]]); this._textures.push(this._glowTex);
    }
    const indoor = new Set();
    for (const r of this._room) for (const e of r.light) indoor.add(e);
    this._glowL = [];
    for (const [ent, L] of [...this._lampM, ...this._lampFm]) {
      const S = L.fm ? L.stretch : segment(L.meshes[0]), only = !L.fm && !indoor.has(ent);   // bara = rummet lyses av sin grupp: listen får väggskenet men inget eget ljus
      if (only && !(S && S.length)) continue;
      const roof = L.c0.y - (L.floor || 0) >= 1.9;
      const ma = { map: this._glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false };
      const halo = new THREE.Sprite(new THREE.SpriteMaterial(ma)); halo.renderOrder = 21; halo.visible = false;
      this._scen.add(halo); this._allMat.push(halo.material);
      let pool = null;
      if (roof && !only && L.floor !== null) {
        pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ ...ma, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
        pool.rotation.x = -Math.PI / 2; pool.renderOrder = 3; pool.visible = false;
        this._scen.add(pool); this._allMat.push(pool.material);
      }
      this._glowL.push({ ent, L, roof, halo, pool, only });
    }
  }

  // N9 L3: ljusen skapas när scenen byggs (fast antal per kvalitet; utan designflaggan dagens punktljus)
  _lightPool(scen, maxOld) {
    const design = this.getAttribute && this.getAttribute("data-design") === "2", P = createPool(scen, this._q, design && this._level.point > 0, maxOld);
    this._point = P.point; this._spot = P.spot;
    this._lightFord = design && this._level.point > 0 ? new LightDistribution(this) : null;
    this._ultra = null;   // N9 L6 (LJN-16): skuggande spot för valt rums huvudlampa + ljuskäglor i snö/dimma, bara Ultra med flaggan
    if (this._lightFord && this._q === "ultra") {
      const varScen = scen;
      import("./ultraljus.js").then((m) => { if (this._scen !== varScen || this._q !== "ultra") return; this._ultra = new m.Ultrasound(this, scen); this._apply && this._apply(); })
        .catch((e) => console.error("sg-hus-3d: ultraljus", e));
    }
  }
  _lightStep(dt) { const a = !!(this._lightFord && this._lightFord.step(dt)), b = !!(this._ultra && this._ultra.step(dt)); return a || b; }
  // N9 L6: valt rum byttes (anropas från _golvFarg) – räkna om ljuset en gång så att skuggspoten flyttar till rummets huvudlampa
  _ultraChoice() {
    const U = this._ultra, v = this._selected || null;
    if (!U || U.selected === v) return;
    U.selected = v; queueMicrotask(() => this._apply && this._apply());
  }

  _lampLight(st, unique) {
    this._glowInit();
    const lift = lightLift(null, this._night);
    this._hemi.intensity *= lift.hemi;   // LJL-1 (hemisfären sätts om i varje _tillamp, så det ackumuleras inte)
    const known = [], colour = new THREE.Color();
    for (const G of this._glowL) {
      const f = this._on(G.ent) && !this._isHidden("lamp", G.ent) && !(this._touch6 && this._touch6.isDark.has(G.ent)) ? lampColor(st, [G.ent]) : null;
      const S = f && (G.L.fm ? G.L.stretch : segment(G.L.meshes[0]));
      G.halo.visible = !!f && !S; if (G.pool) G.pool.visible = !!f;
      if (G.sheen) G.sheen.g.visible = !!(S && S.length);
      if (!f) continue;
      const p = G.L.meshes[0].position, x = G.L.c0.x + p.x, y = G.L.c0.y + p.y, z = G.L.c0.z + p.z;
      colour.setHex(toHex(f.c));
      const g0 = G.L.floor || 0, small = y - g0 < 0.7;   // led-listor och lampor nära golvet: små och svaga
      G.halo.position.set(x, y, z);
      G.halo.scale.setScalar((G.roof ? 1.1 : small ? 0.4 : 0.65) * (0.7 + 0.3 * f.br));
      G.halo.material.color.copy(colour).multiplyScalar(0.3 + 0.35 * f.br);
      if (S && S.length) {
        if (G.sheen && G.sheen.S !== S) { for (const m of G.sheen.g.children) m.geometry.dispose(); G.sheen.g.removeFromParent(); G.sheen = null; }   // ny form eller längd
        G.sheen ||= listSheen(this, G.halo.parent, S, y - g0);
        G.sheen.g.position.set(x, y, z); G.sheen.g.rotation.y = G.L.meshes[0].rotation.y;
        G.sheen.mat.color.copy(colour).multiplyScalar(0.35 + 0.45 * f.br);
      }
      if (G.pool) {
        G.pool.position.set(x, g0 + 0.05, z);
        G.pool.scale.setScalar(3.6 * (0.75 + 0.25 * f.br));
        G.pool.material.color.copy(colour).multiplyScalar(0.2 * f.br);
      }
      if (!G.only) known.push({ ent: G.ent, b: lightB(st, [G.ent]), floor: g0, pos: new THREE.Vector3(x, Math.min(y, g0 + 2.3) - (G.roof ? 0.2 : 0), z), colour: colour.clone(), br: f.br, roof: G.roof, small, w: (G.roof ? 3 : small ? 0.4 : 1.2) * f.br });
    }
    // rum där någon tänd lampa saknar eget föremål: mjukt ljus i rummets mitt
    for (const r of unique || []) {
      if (!r.light.some((e) => this._on(e) && !(this._lampM && (this._lampM.has(e) || this._lampFm.some(([q]) => q === e))))) continue;
      const [x1, z1, x2, z2] = r.box;
      known.push({ b: r.strength * r.strength, pos: new THREE.Vector3((x1 + x2) / 2, 1.9, (z1 + z2) / 2), colour: new THREE.Color(r.colour), br: r.strength, roof: true, small: false, w: 2.5 * r.strength, room: true });
    }
    // utelampor med en eller två ljuspunkter (vägglyktor, lyktor, strålkastare): ett riktigt ljus som lyser upp väggen och marken
    // efter lampans ljusstyrka. Slingor och listor har bara sitt sken och sina pölar. Mörkret väger in, så att innelamporna går före på dagen.
    const night = this._night || 0, v = new THREE.Vector3();
    const covered = this._upDownwardLight(st, known, night, colour);
    for (const u of this._outdoor || []) {
      const e = u.ent[0];
      if (u.ent.some((x) => covered.has(x))) continue;
      // sken (entrélampan under verandataket) har bara sin pöl på marken: ljuset sätts under taket ovanför pölen (LJ-2)
      const sheen = u.style === "sheen" && u.pts.children.length === 1;
      if (!sheen && (!u.p || u.p.length > 2 || !STRONG_OUTDOOR.has(u.style) && u.p.length > 1) || this._isHidden("lamp", e)) continue;
      const f = lampColor(st, u.ent, u.std); if (!f) continue;
      const br = 0.15 + 0.85 * f.br, force = !sheen && STRONG_OUTDOOR.has(u.style);
      if (sheen) v.copy(u.pts.children[0].position).add(u.pts.position).setY(u.pts.children[0].position.y + 2.1);
      else { const q = u.p[0]; v.set(q[0], Math.max(q[1], 0.3), q[2]).add(u.pts.position); }
      const rg = force ? this._spotGrad(u).g * Math.PI / 180 : 0;   // LJN-23: egen riktning i sg_lamp_ljus, annars ut från huset (antaget)
      const aimDir = force ? new THREE.Vector3(Math.sin(rg) * 0.6, -0.8, -Math.cos(rg) * 0.6) : null;
      known.push({ ent: e, b: lightB(st, u.ent), style: u.style, pos: v.clone(), spotAimDir: aimDir, colour: colour.setHex(toHex(f.c)).clone(), br, roof: false, small: false, outdoor: true, force, w: (force ? 2 : 1.2) * br * (0.2 + 0.8 * night) });
    }
    const near = this._gaNear;   // gåläget (fn/ga.js): lamporna närmast den som går får de riktiga ljusen, övriga glöder
    const weight = (q) => (near ? q.w / (1 + q.pos.distanceToSquared(near) / 9) : q.w);
    known.sort((a, b) => weight(b) - weight(a));
    const lm = this.getAttribute && this.getAttribute("data-design") === "2";   // N9 L1: ljusbudget efter lumen bara med designflaggan
    if (lm && this._lightOwnP === undefined && this._readOut) this._lightOwnP = this._readOut("sg_lamp_ljus").then((v) => { this._lightOwn = v && typeof v === "object" ? v : {}; }).catch(() => { this._lightOwn = {}; });
    if (lm && this._lightFord) {   // N9 L3 (LJN-5/7): budget med spotar, tröghet och övertoning
      const goal = (k, spot) => {
        const type = lightType(k), d = lightData(k.ent, type, this._lightOwn, 1), fa = k.b != null ? lightFactor(d.lm, k.b) : k.br;
        k.light = d;
        if (spot) return { I: REF_INTENSITY * fa * concentration(d.angle) * (k.outdoor && !k.upDown ? 0.3 + 0.7 * night : 1) * (k.upDown ? 0.6 : 1), dist: k.upDown ? 5 : 12, angle: d.angle };
        const mont = montF(k, type);
        if (k.outdoor) return { I: REF_INTENSITY * fa * mont * (0.3 + 0.7 * night), dist: k.force ? 10 : 5.5 };
        return { I: REF_INTENSITY * fa * (k.small ? 0.35 : 1), dist: k.room ? 6 : k.roof ? 7.5 : k.small ? 1.2 : 3.5 };   // L4b: sockel/lister nära golvet lyser kort (punktljus går genom väggar)
      };
      const hood = this._ultra ? this._ultra.chooseMain(known) : null;   // N9 L6: valt rums huvudlampa får den skuggande spoten i stället för ett vanligt ljus
      this._lightWith = this._lightFord.distribute(hood ? known.filter((q) => q !== hood) : known, weight, goal);
      if (this._ultra) { this._ultra.assign(hood, hood ? goal(hood, false) : null); if (hood) this._lightWith.add(hood); this._ultra.pylons(known, night); }
      for (const k of this._lightWith) if (k.pylon && this._spot.some((s) => s.position.distanceToSquared(k.spotPos) < 1e-4)) k.pylon.material.color.multiplyScalar(0.5);   // spoten lyser väggen: käglans bild halveras så att summan blir densamma
      if (this._renderer) this._renderer.toneMappingExposure = exposure(night) * lift.expo;   // LJN-8 (Åk med roboten sätter sin egen per bild och återställer till den här)
      this._lightMap(st, known, night);
      return;
    }
    this._lightWith = null;
    this._point.forEach((pl, i) => {
      const k = known[i];
      if (!k) { pl.intensity = 0; return; }
      pl.position.copy(k.pos); pl.color.copy(k.colour);
      if (lm && k.b != null) {   // faktor 1 = vägglykta 400 lm på 100 % = dagens 2,2π; upp/ner behåller sin väggnära montagefaktor (LJN-12) tills spotarna i L3
        const type = lightType(k), d = lightData(k.ent, type, this._lightOwn, 1), fa = lightFactor(d.lm, k.b);
        const mont = montF(k, type);
        k.light = d;
        if (k.outdoor) { pl.distance = k.force ? 10 : 5.5; pl.intensity = REF_INTENSITY * fa * mont * (0.3 + 0.7 * night); return; }
        pl.distance = k.room ? 6 : k.roof ? 7.5 : k.small ? 1.2 : 3.5;
        pl.intensity = REF_INTENSITY * fa * (k.small ? 0.35 : 1);
        return;
      }
      if (k.outdoor) { pl.distance = k.force ? 10 : 5.5; pl.intensity = (k.force ? 6 : 2.2) * (k.part || 1) * Math.PI * k.br * (0.3 + 0.7 * night); return; }
      pl.distance = k.room ? 6 : k.roof ? 7.5 : 3.5;
      pl.intensity = (k.room ? 3 : k.roof ? 4.2 : k.small ? 0.5 : 1.6) * Math.PI * (0.35 + 0.65 * k.br);
    });
    if (lm) this._lightMap(st, known, night); else { if (this._ljk) this._ljk.hide(); if (this._vsk) this._vsk.hide(); }
  }

  // ---------- N9 L2 (LJN-14): ljuskartan för golv och mark (fn/ljuskarta.js, laddas först med designflaggan) ----------
  _lightMap(st, known, night) {
    for (const G of this._glowL || []) if (G.pool) G.pool.visible = false;   // pölarna ersätts av kartan
    this._wallSheenUpd(known, night);
    this._lightKnown = known; this._lightSt = st;   // N9 L5: lagret Ljusnivå (fn/ljusniva.js) räknar från samma lampor
    if (this._lightLevel) this._lightLevel.modified();
    if (!this._ljk) {
      this._ljkP ||= import("./ljuskarta.js").then((m) => { this._ljk = new m.LightMap(this); this._apply && this._apply(); }).catch((e) => console.error("sg-hus-3d: ljuskartan", e));
      return;
    }
    const including = this._lightWith || new Set(this._point.map((pl, i) => (pl.intensity > 0 ? known[i] : null)).filter(Boolean));
    const room = roomBoxes(this);
    const light = this._lightPoints(st, known, including);
    // LJ-DORR: lampor med riktigt ljus lyser redan sitt rum; kartan lägger bara till det som faller ut genom dörrarna
    if (this._lightShadow !== false) for (const l of this._lightPoints(st, known.filter((k) => !k.outdoor && (k.room || including.has(k))), null)) if (l.rect && known.some((k) => k.pos.x === l.p[0][0] && k.pos.z === l.p[0][2])) light.push({ ...l, f: l.f * 2.2, spill: l.rect });   // förstärkt: annars märks dörrljuset inte på en väggplatta
    const floor = (() => { const g = known.filter((k) => !k.outdoor && Number.isFinite(k.floor)).map((k) => k.floor).sort((a, b) => a - b); return g.length ? g[g.length >> 1] : 0; })();
    this._ljk.update(light, room, floor, night);
  }

  // LJN-24c s150: strålkastarens kartpöl × 0,35 (Låg 35 mot Hög/Ultra 12 i klart väder; s146 kalibrerades mot Ultra med snöns ljuskäglor).
  // N9 L5: lamporna som ljuskällor för golvkartan (L2) och lagret Ljusnivå. med = lampor med riktigt ljus som kartan hoppar över
  // (null = alla räknas). flode = lm × ljusstyrka (för lux), f = upplevd faktor (för bilden).
  _lightPoints(st, known, including) {
    const own = this._lightOwn, light = [];
    const room = roomBoxes(this);
    const iRoom = (x, z) => room.find((b) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3]) || null;
    for (const k of known) {
      if (k.b == null || including && (k.room || including.has(k))) continue;   // riktigt punktljus nu: kartan räknar inte lampan två gånger
      if (k.upDown && k.spotAimDir && k.spotAimDir.y > 0) continue;   // N9 L4: uppljuset lyser väggen (käglan + väggskenet), inte marken
      const type = lightType(k), d = lightData(k.ent, type, own), f = lightFactor(d.lm, k.b) * montF(k, type);
      const q = k.upDown && k.spotPos ? k.spotPos : k.force && k.spotAimDir ? k.pos.clone().addScaledVector(k.spotAimDir, .75 * (k.pos.y - (this._data.mark?.level || 0))) : k.pos;   // LJN-24b: strålkastarens pöl där spoten når marken, inte rakt under den (högt monterad = nästan inget på Låg); nedljuset från armaturen, inte från punktljusets läge 0,6 m ut och ned (gav en mättad fläck på Låg)
      light.push({ ent: k.ent, p: [[q.x, q.y, q.z]], f: k.small || k.force ? .35 * f : f, rad: k.small ? .9 : 0, c: [k.colour.r, k.colour.g, k.colour.b], outdoor: !!k.outdoor, rect: k.outdoor ? null : iRoom(k.pos.x, k.pos.z),
        stream: d.lm * k.b, angle: d.angle, roof: !!(k.roof || k.room), type, estimated: d.estimated });
    }
    // slingor och lister ute (flera ljuspunkter): linjer, lm/m × längd fördelat på punkterna (LJN-4); hälften når marken (resten lyser väggen/porten, N9 L4)
    const colour = new THREE.Color();
    for (const u of this._outdoor || []) {
      if (!u.p || u.p.length < 2 || STRONG_OUTDOOR.has(u.style) && u.p.length <= 2 || u.p.length <= 2 && !/list|slinga/.test(u.style) || this._isHidden("lamp", u.ent[0])) continue;
      const fc = lampColor(st, u.ent, u.std), b = fc && lightB(st, u.ent); if (!fc || b == null) continue;
      const o = u.pts.position, P = u.p.map((q) => [q[0] + o.x, Math.max(q[1] + o.y, 0.1), q[2] + o.z]);
      let lengthM = 0; for (let i = 1; i < P.length; i++) lengthM += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]);
      const d = lightData(u.ent[0], "list", own, Math.min(lengthM, 30));
      colour.setHex(toHex(fc.c));
      light.push({ ent: u.ent[0], p: P.filter((_, i) => i % Math.max(1, Math.round(P.length / 120)) === 0), f: .5 * lightFactor(d.lm, b), c: [colour.r, colour.g, colour.b], outdoor: true, rect: null,
        stream: .5 * d.lm * b, angle: d.angle, roof: false, type: "list", estimated: d.estimated });
    }
    return light;
  }

  // ---------- N9 L4 (LJN-6/8/19/20): lampor utan riktigt ljus får väggsken och ljus på upphöjda ytor (fn/vaggsken.js);
  // glorian, listskenet och käglorna tone-mappas som resten av scenen, så att de ser lika ut med och utan efterbehandling ----------
  _wallSheenUpd(known, night) {
    const mats = [];
    for (const G of this._glowL || []) { mats.push(G.halo.material); if (G.pool) mats.push(G.pool.material); if (G.sheen) mats.push(G.sheen.mat); }
    for (const U of this._upDownward || []) for (const m of U.pylon) mats.push(m.material);
    for (const m of mats) if (m && !m.toneMapped) { m.toneMapped = true; m.needsUpdate = true; }
    const including = this._lightWith || new Set((this._point || []).map((pl, i) => (pl.intensity > 0 ? known[i] : null)).filter(Boolean));
    const own = this._lightOwn, L = [], room = (this._room || []).map((r) => r.box).filter((b) => Array.isArray(b) && b.length === 4);
    for (const k of known) {
      if (k.room || k.roof || k.small || k.force || including.has(k) || k.b == null || !k.ent) continue;   // taklampor: golvkartan; strålkastare: riktade bort från väggen
      const type = lightType(k), d = lightData(k.ent, type, own), f = lightFactor(d.lm, k.b) * montF(k, type);
      L.push({ ent: k.ent, pos: k.pos, colour: k.colour, f, outdoor: !!k.outdoor, floor: k.floor, rect: k.outdoor ? null : room.find((b) => k.pos.x >= b[0] && k.pos.x <= b[2] && k.pos.z >= b[1] && k.pos.z <= b[3]) || null, withoutMap: !!k.outdoor && room.some((b) => k.pos.x >= b[0] && k.pos.x <= b[2] && k.pos.z >= b[1] && k.pos.z <= b[3]) });   // golvkartan ute hoppar över rummens rutor
    }
    try { (this._vsk ||= new WallSheen(this)).update(L, night); } catch (e) { console.error("sg-hus-3d: väggsken", e); }   // fel här får aldrig stoppa ljuset
  }

  // ---------- upp/ner-vägglampor (armatur_uppner_*, bygg.py upp_ner_lampa): två ljuskällor i samma armatur, _1 = uppljuset och _2 = nedljuset.
  // Varje ljus får en ljuskägla på väggen och en egen punktljuskälla en bit upp respektive ned, efter sin egen ljusstyrka (LJ-5).
  // Lampan känns igen på armaturens namn, inte på entitetsnamn; finns inte _1/_2 i HA styr lampans egen entitet båda. ----------
  _upDownwardInit() {
    if (this._upDownwardScen === this._scen) return this._upDownward;
    this._upDownwardScen = this._scen; this._upDownward = [];
    if (!this._pylonTex) {
      const c = document.createElement("canvas"); c.width = 64; c.height = 128;
      const x = c.getContext("2d"), g = x.createLinearGradient(0, 124, 0, 4);
      g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.3, "rgba(255,255,255,0.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
      x.filter = "blur(5px)"; x.fillStyle = g;
      x.beginPath(); x.moveTo(28, 124); x.lineTo(36, 124); x.lineTo(60, 4); x.lineTo(4, 4); x.closePath(); x.fill();
      this._pylonTex = character(c); this._textures.push(this._pylonTex);
    }
    for (const [ent, L] of this._lampM || []) {
      // LM-20: de svarta nedåtlysande cylinderlamporna (garagedörren, förrådet, lekstugan; bygg.svart_vagglampa) får samma kägla, bara nedåt.
      // Utan den lyste de bara upp något på kvalitet Hög/Ultra (punktljus), aldrig på Låg/Medel.
      const downward = (L.arm || []).some((a) => /^(armatur_svart_|forrad_vagglampa|lekstuga_vagglampa)/.test(a.m.name));
      const arm = (L.arm || []).filter((a) => /^(armatur_uppner_|armatur_svart_|forrad_vagglampa|lekstuga_vagglampa)/.test(a.m.name)).map((a) => a.m);
      if (arm.length < 2) continue;   // svart kropp med fäste + glasbanden (delarna slås ihop per material)
      const ma = { map: this._pylonTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide };
      const pylon = [0, 1].map(() => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial(ma));
        m.renderOrder = 20; m.visible = false; this._scen.add(m); this._allMat.push(m.material); return m;
      });
      this._upDownward.push({ ent, arm, pylon, downward });
    }
    return this._upDownward;
  }

  _upDownwardLight(st, known, night, colour) {
    if (!st) return new Set();   // LP-1: hass utan tillstånd (fristående sida) – inget att tända
    this._lampInit();
    const covered = new Set(), bx = new THREE.Box3(), bg = new THREE.Box3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    for (const U of this._upDownwardInit()) {
      const base = U.ent.replace(/_[12]$/, ""), pair = U.downward ? [null, U.ent] : st[base + "_1"] && st[base + "_2"] ? [base + "_1", base + "_2"] : [U.ent, U.ent];
      [U.ent, base, ...pair].forEach((e) => e && covered.add(e));
      // svarta delen (störst) går från väggen ut förbi glaset; glaset sitter längre från väggsidan än från ytterkanten
      const [b1, b2] = U.arm.map((m) => new THREE.Box3().setFromObject(m)), large = b1.getSize(c).lengthSq() >= b2.getSize(n).lengthSq();
      bx.copy(large ? b1 : b2); bg.copy(large ? b2 : b1); bg.getCenter(c);
      const xled = bx.max.x - bx.min.x > bx.max.z - bx.min.z;
      let vx = c.x, vz = c.z;
      if (xled) { const out = c.x - bx.min.x < bx.max.x - c.x ? -1 : 1; n.set(out, 0, 0); vx = (out > 0 ? bx.min.x : bx.max.x) + out * 0.006; }
      else { const out = c.z - bx.min.z < bx.max.z - c.z ? -1 : 1; n.set(0, 0, out); vz = (out > 0 ? bx.min.z : bx.max.z) + out * 0.006; }
      pair.forEach((e, i) => {
        const m = U.pylon[i], f = e && this._on(e) && !this._isHidden("lamp", e) ? lampColor(st, [e]) : null;
        m.visible = !!f; if (!f) return;
        const up = i === 0, br = 0.15 + 0.85 * f.br, len = up ? 1.1 : Math.max(0.6, c.y + 0.1);
        colour.setHex(toHex(f.c));
        m.position.set(vx, c.y + (up ? 0.09 : -0.09), vz);
        m.lookAt(vx + n.x, m.position.y, vz + n.z);
        m.scale.set(len * 0.55, up ? len : -len, 1);
        m.material.color.copy(colour).multiplyScalar(0.5 * br * (0.25 + 0.75 * night));
        // LJN-12 (N9 L0): i ljusprovet gav uppfarten 1,5× och garagedörren 2,5× en vägglykta (punktljus 0,6 m från en ljus vägg = mättad yta
        // + bloom). Närmare armaturen blev det värre (I/h²). Avståndet behålls, flödet halveras och käglan går 0,9 → 0,5. Riktningen kommer i L3 (LJN-5, spotar).
        known.push({ ent: e, b: lightB(st, [e]), upDown: true, downward: !!U.downward, pylon: m, spotPos: new THREE.Vector3(c.x + n.x * 0.08, c.y + (up ? 0.1 : -0.1), c.z + n.z * 0.08), spotAimDir: new THREE.Vector3(n.x * 0.12, up ? 1 : -1, n.z * 0.12), pos: new THREE.Vector3(c.x + n.x * 0.6, c.y + (up ? 0.55 : -0.3), c.z + n.z * 0.6), colour: colour.clone(), br, outdoor: true, force: false, part: U.downward ? 0.4 : 0.15, w: 1.2 * br * (0.2 + 0.8 * night) });
      });
    }
    return covered;
  }
}
export { Lamps3d as Methods };   // kortet lägger metoderna på sin klass
