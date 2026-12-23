import { phHtml } from "./icons.js";




import * as THREE from "../three.module.min.js";
import { heightError, MODES, readPos, writePos, surfaceUnder, groundFallback, placeText, modeStyle } from "./placement.js";
import { showStatus } from "./style.js";
import { partLight } from "./light-parts.js";
import { feelAgain, buildGeometry, heightFor, FAMILIES, loadCatalog } from "./lamp-models.js";
import { FM_ID } from "./kit.js";
import { middle, ownItems } from "./house-frame.js";
import { cornerSheen } from "./lamp-bend.js";
import { formImage, sourceHtml, searchHtml, searchConnect, searchStyle } from "./lamp-search.js";
import { spotEntries, spotAssign, spotObs } from "./spots3d.js";
import { character, glowTex } from "../overview.js";
import { lightType, lightData, lightFactor, lightB, lightText, REF_INTENSITY, spotAimDirText } from "./light-data.js";
import { WallSheen } from "./wall-glow.js";
import { placed, showWaiting, waitingPlace } from "./lamps-waiting.js";
import { createPool, LightDistribution, concentration, exposure, lightLift } from "./light-budget.js";
const montF = (k, type) => (k.upDown ? (k.part || 1) / lightFactor(lightData(null, type).lm, 1) : 1);
const roomBoxes = (o) => (o._room || []).map((r) => r.box).filter((b) => Array.isArray(b) && b.length === 4);
const STRONG_OUTDOOR = new Set(["cold", "whiteWall", "sheen"]);
let esc, lampColor, toHex, roomTempFromHA;


function listTexture(card) {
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
  if (m.isPoints) return (g.userData.sides = []);
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox, x = b.max.x - b.min.x, z = b.max.z - b.min.z, len = Math.max(x, z);
  if (len <= 0.7) return (g.userData.sides = null);
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, nr = (i) => (ix ? ix.getX(i) : i); let edge = 0;
  for (let i = 0; i < n; i += 3) for (let j = 0; j < 3; j++) { const a = nr(i + j), c = nr(i + (j + 1) % 3); edge = Math.max(edge, Math.hypot(p.getX(a) - p.getX(c), p.getZ(a) - p.getZ(c))); }
  if (edge < len * 0.5) return (g.userData.sides = []);
  const q = Math.PI / 2;
  return (g.userData.sides = Math.min(x, z) < 0.1 ? [{ x: 0, z: 0, len, v: z > x ? q : 0 }]
    : [{ x: 0, z: -z / 2, len: x, v: 0 }, { x: 0, z: z / 2, len: x, v: 0 }, { x: -x / 2, z: 0, len: z, v: q }, { x: x / 2, z: 0, len: z, v: q }]);
}

function listSheen(card, scen, S, y) {
  const mat = new THREE.MeshBasicMaterial({ map: card._listTex ||= listTexture(card), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }); card._allMat.push(mat);
  const g = new THREE.Group(); g.name = "listsken";
  const plan = (downwards) => { const p = new THREE.PlaneGeometry(1, downwards ? 0.5 : 1); if (downwards) { p.translate(0, -0.25, 0); const u = p.attributes.uv; for (let i = 0; i < 4; i++) u.setY(i, u.getY(i) * 0.5); } return p; };
  const wall = plan(y > 1.9), floor = y < 0.3 ? plan(false).rotateX(-Math.PI / 2) : null;
  for (const s of S) {
    const add = (geo, sy, sz, dy) => { const m = new THREE.Mesh(geo, mat); m.position.set(s.x, dy, s.z); m.rotation.y = s.v; m.scale.set(s.len * (S.length > 1 ? 1.05 : 1.25), sy, sz); m.renderOrder = 21; m.raycast = () => {}; g.add(m); };
    add(wall, 0.9, 1, 0); if (floor) add(floor, 1, 0.5, 0.045 - y);
  }
  scen.add(g); return { g, mat, S };
}
export function dependencies(d) { ({ esc, lampColor, toHex, roomTempFromHA } = d); }

// Which lamp a fixture's part belongs to: its own name first, else a sibling of the same fixture (armatur_<kind>_<place>_<part>).
export function fixtureLamp(name, NAME) {
  if (NAME[name]) return NAME[name];
  for (const [n, e] of Object.entries(NAME)) { const p = n.slice(0, n.lastIndexOf("_") + 1); if (/^armatur_[^_]+_.+_$/.test(p) && name.startsWith(p)) return e; }
  return null;
}

class Lamps3d {


  _lampInit() {
    if (this._lampM) return;
    this._lampM = new Map(); this._lampFm = [];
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
      if ((this._data.hooks.roundOff || []).includes(nameLabel)) {
        const c = box.getCenter(new THREE.Vector3()), v = new THREE.Vector3();
        for (const m of meshes) { const P = m.geometry.attributes.position, N = m.geometry.attributes.normal; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).sub(c).normalize(); N.setXYZ(i, v.x, v.y, v.z); } N.needsUpdate = true; }
      }
      this._lampM.set(ent, { nameLabel, meshes, c0: box.getCenter(new THREE.Vector3()), ymin0: box.min.y, ymax0: box.max.y, mark: null });
    }


    for (const u of this._outdoor || []) {
      const own = !u.follow && this._lampM.get(u.ent[0]);
      if (own) { (own.sheen ||= []).push(u.pts); if (u.pole) own.sheen.push(u.pole); continue; }
      if (u.follow) { this._lampFollow(u); continue; }
      if (u.individual) { for (const [k, L] of spotEntries(u)) this._lampM.set(k, L); continue; }
      const c = new THREE.Vector3(); let n = 0;
      if (u.pts.isPoints) { const a = u.pts.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) { c.x += a[i]; c.y += a[i + 1]; c.z += a[i + 2]; n++; } }
      else for (const ch of u.pts.children) { c.add(ch.position); n++; }
      if (!n) continue;
      this._lampM.set(u.ent[0], { nameLabel: "ute_" + u.ent[0], meshes: [u.pts], c0: c.divideScalar(n), mark: null, outdoor: u, simple: n === 1 });
    }
    for (const [ent, L] of Object.entries(this._newerL || {})) this._lampM.set(ent, L);
    this._lampFixtures();
  }


  _lampFollow(u) {
    const base = u.ent[0]; let k = base, i = 1; while (this._lampM.has(k)) k = `${base}#${++i}`;
    const c = new THREE.Box3().setFromObject(u.pts).getCenter(new THREE.Vector3());
    this._lampM.set(k, { nameLabel: "ute_" + k, meshes: [new THREE.Object3D()], c0: c, mark: null, outdoor: u, simple: true, follow: true, base });
  }



  _lampFixtures() {
    const known = [...this._lampM.entries()].filter(([, L]) => !L.outdoor || (L.simple && !L.spot && !L.follow));
    const NAME = Object.fromEntries(Object.entries(ownItems(this._data)).filter(([e]) => e.startsWith("light.")).map(([e, n]) => [n, e]));
    this._scen.updateMatrixWorld(true);
    const fam = {};
    for (const m of this._armMesh || []) (fam[m.name] ||= []).push(m);
    for (const [nameLabel, ms] of Object.entries(fam)) {
      const mt = /^armatur_(?:altan|svart)_(.+)$/.exec(nameLabel), ent = fixtureLamp(nameLabel, NAME) || (mt && "light." + mt[1]);
      let bestOf = ent && this._lampM.get(ent);
      if (!bestOf) {
        const box = new THREE.Box3(); for (const m of ms) box.union(new THREE.Box3().setFromObject(m));
        const c = box.getCenter(new THREE.Vector3());
        let bd = 0.9;
        for (const [, L] of known) { const d = Math.hypot(c.x - L.c0.x, c.z - L.c0.z); if (d < bd) { bd = d; bestOf = L; } }
      }
      if (bestOf) for (const m of ms) {
        const c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
        // far: the light falls somewhere else than where the fixture hangs. Moving the light then leaves the fixture on its wall.
        (bestOf.arm ||= []).push({ m, x0: m.position.x, y0: m.position.y, z0: m.position.z, c, far: Math.hypot(c.x - bestOf.c0.x, c.z - bestOf.c0.z) > 0.9 });
      }
    }
  }






  async _newerLamps() {
    const h = this._hass, d = this._data;
    if (!h || !h.entities || !h.states || !this._scen || !d.zigbee) return;
    this._entRef = h.entities;
    if (d.drawn && roomTempFromHA) roomTempFromHA(d, h);
    for (const L of Object.values(this._newerL || {})) { this._slingNewAway(L); this._scen.remove(L.meshes[0]); L.meshes[0].geometry.dispose(); this._matAway(L.meshes[0].material); if (L.outline) L.outline.geometry.dispose(); if (L.mark) this._scen.remove(L.mark); this._lampM && this._lampM.delete(L.ent); }
    this._lamps = this._lamps.filter((l) => !(l.fresh));
    for (const g of d.roomGroups) g.light = g.light.filter((e) => !(g.freshOnes || []).includes(e)); for (const g of d.roomGroups) g.freshOnes = [];
    for (const r of this._room) if (r.freshOnes) { r.light = r.light.filter((e) => !r.freshOnes.includes(e)); r.freshOnes = null; }
    this._newerL = {}; d.gardenLamps = [];
    const knownOnes = new Set([...Object.values(d.hooks.lampObject), ...d.outdoorLamps.flatMap((u) => u.ent), ...(d.lamps_not || [])]);
    this._lampInit();
    for (const [e, L] of this._lampFm) {
      if (!e.startsWith("light.")) continue;   // a linked bin, grill, car or lock is no lamp in the room
      const q = h.entities[e], a = q && (q.area_id || (q.device_id && h.devices && h.devices[q.device_id] && h.devices[q.device_id].area_id)), r = (d.regions || {})[a] || (this._roomAt(L.c0.x, L.c0.z) || {}).id;
      const g = r && !d.roomGroups.some((x) => x.light.includes(e)) && d.roomGroups.find((x) => x.room.includes(r)); if (g) { g.light.push(e); g.freshOnes.push(e); this._roomLight(r, e); }
    }
    const region = (e) => e.area_id || (e.device_id && h.devices && h.devices[e.device_id] && h.devices[e.device_id].area_id) || null;
    const freshOnes = [];

    for (const e of d.exampleHouse ? [] : Object.values(h.entities)) {
      const id = e.entity_id, st = h.states[id];
      if (!id.startsWith("light.") || !st || knownOnes.has(id)) continue;
      if (st.attributes.entity_id || partLight(h, id)) continue;
      const dev = e.device_id && h.devices ? h.devices[e.device_id] : null;
      freshOnes.push({ id, area: region(e), dev, nameLabel: ((st.attributes && st.attributes.friendly_name) || id).trim() });
    }
    this._newerList = freshOnes;
    if (!freshOnes.length) { this._entList = null; if (this._lampFm.length) { this._apply(); this._updateChips(); } return; }

    const scene = this._scen;
    const [rPos, rChoice] = await Promise.all([this._readOut("sg_lampor_pos").catch(() => null), this._readOut("sg_lampmodell").catch(() => undefined)]);
    if (this._scen !== scene || this._newerList !== freshOnes) return;
    const pos = rPos || {};
    this._lampModChoice = rChoice === undefined ? this._lampModChoice || {} : rChoice || {};
    if (freshOnes.some((n) => feelAgain(n.dev, n.nameLabel, this._lampModChoice[n.id]).level !== "known")) await loadCatalog();
    if (this._scen !== scene || this._newerList !== freshOnes) return;
    const Z = d.zigbee, auto = this._zbAuto(freshOnes.filter((n) => Z.zone[n.area]).map((n) => ({ id: n.id, area: n.area })));
    const g0 = (d.mark && d.mark.level) || 0, garden = new Set(d.outdoorAreas || []), outdoor = new Set([...(Z.outdoor || []), ...garden]);
    const colour = new THREE.Color((d.material.lampItem || { c: "#f4eccb" }).c);
    let rad = 0;
    for (const n of freshOnes) {
      let x, z;
      const a = auto[n.id];
      if (a) { [x, z] = this._zbToM(a); } else [x, z] = waitingPlace(d.room, rad++);
      const ry = a ? (((d.room || []).find((r) => r.id === (d.regions || {})[n.area]) || {}).y || 0) : 0;
      const isOutdoor = outdoor.has(n.area), modelRef = feelAgain(n.dev, n.nameLabel, this._lampModChoice[n.id]);
      const height = heightFor(modelRef.fam, modelRef.measure, { outdoor: isOutdoor, roof: d.ceilHeight || 2.5 }) + (isOutdoor ? g0 : 0);
      const m = new THREE.MeshLambertMaterial({ color: colour, emissive: 0x000000, side: THREE.DoubleSide }); this._allMat.push(m);
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); mesh.name = "lampa_" + n.id.split(".")[1]; mesh.castShadow = false;
      const p = pos[n.id];
      if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) { x = p[0]; z = p[1]; }
      mesh.position.set(x, 0, z);
      this._scen.add(mesh);
      const L = { ent: n.id, nameLabel: mesh.name, meshes: [mesh], c0: new THREE.Vector3(0, height + ry, 0), mark: null, fresh: true, dev: n.dev, lampName: n.nameLabel, isOutdoor, ry, g0, floor: ry, waits: !a && !p, garden: garden.has(n.area) };
      if (L.garden) d.gardenLamps.push(n.id);
      this._lampForm(L, modelRef);
      this._newerL[n.id] = L; this._lamps.push({ m, ent: n.id, fresh: true });
      if (this._lampM) this._lampM.set(n.id, L);
      const roomId = (d.regions || {})[n.area], g = roomId && d.roomGroups.find((q) => q.room.includes(roomId));
      if (g) { g.light.push(n.id); (g.freshOnes ||= []).push(n.id); this._roomLight(roomId, n.id); }
    }
    this._entList = null; showWaiting(this);
    this._slingNewer();
    this._apply(); this._updateChips(); this._drawNow();
    if (this._lampMove || this._entOnCat("lamps")) { this._lampSelection(); for (const L of Object.values(this._newerL)) { if (L.mark) L.mark.visible = true; if (L.outline) L.outline.visible = true; } }
  }

  async _lampRead() {
    this._lampLast = true; this._lampDone = false;
    this._lampInit(); this._lampReadError = false;
    try {
      const [r, u] = await Promise.all(["sg_lampor_pos", "sg_utelampor_pos"].map((key) => this._readOut(key).catch(() => { this._lampReadError = true; return null; })));
      this._lampPos = Object.assign({}, r || {}, u || {});
    }
    catch (e) { this._lampPos = {}; }
    this._lampSesOver = [];
    if (this._scen) this._scen.updateMatrixWorld();
    for (let [ent, L] of [...this._lampM]) {
      if (L.follow || this._slingRead(ent)) continue;
      if (L.form) { this._slingAssign(ent, null); L = this._lampM.get(ent); }
      const p = readPos(this._lampPos[ent]);
      this._lampGround(L);
      if (!p) { if (!L.outdoor && L.modeKey === "auto") this._lampAssign(ent, L.c0.x, L.c0.z); continue; }
      if (!L.outdoor) Object.assign(L, { modeKey: (p.modeKey !== "opening" && p.modeKey) || L.ground.modeKey, h: Number.isFinite(p.h) ? p.h : L.h, turnedOn: p.turnedOn || null });
      this._lampAssign(ent, p.x, p.z);
      if (L.missing) this._lampSesOver.push(ent);
    }
    this._lampDone = true; this._slingFollow(); this._lampTracking((m) => m.read(this));
    const n = this._lampSesOver.length;
    if (n && this.isAdmin()) {
      this._message(`${n === 1 ? "A lamp needs" : n + " lamps need"} review. The surface ${n === 1 ? "it was" : "they were"} on no longer exists (${this._lampSesOver.map((e) => this._name(e)).slice(0, 3).join(", ")}${n > 3 ? " …" : ""}). Choose Place → Lamps.`);
      clearTimeout(this._lampSoT); this._lampSoT = setTimeout(() => this._message(""), 8000);
    }
    this._drawNow();
  }

  _lampTracking(doIt) { return (this._lfM ||= import("./lamp-follow.js" + new URL(import.meta.url).search)).then((m) => (this._lfL = m, doIt(m))).catch((e) => this._error("lamp follows plant", e)); }

  _lampAssign(ent, x, z) {
    const L = this._lampM.get(ent);
    if (!L || L.follow) return;
    const dx = x - L.c0.x, dz = z - L.c0.z;
    let dy = L.meshes[0].position.y || 0;
    if (!L.outdoor) { this._lampGround(L); const y = this._lampY(L, x, z); if (y != null) dy = y - L.c0.y; }
    for (const m of L.meshes) { m.position.x = dx; m.position.y = dy; m.position.z = dz; }
    for (const a of L.arm || []) { if (a.far) continue; a.m.position.x = a.x0 + dx; a.m.position.y = (a.y0 || 0) + dy; a.m.position.z = a.z0 + dz; }
    for (const s of L.sheen || []) s.position.set(dx, s.isPoints || s.isGroup ? dy : s.position.y, dz);
    if (L.spot) spotAssign(L, x, z);
    this._glowMoved((L.spot && L.spot.ent) || ent);
    if (L.mark) { if (L.spot) L.mark.position.set(x, L.c0.y + dy, z); else this._lampGroundPlace(L); }
  }


  _lampGround(L) {
    if (L.ground || L.outdoor) return;
    const s = this._scen ? surfaceUnder(this, L.c0.x, L.c0.z, { without: this._lampCustom(L) }) : null, roof = (this._data && this._data.ceilHeight) || 2.5;
    let peak = L.ymax0;
    for (const a of L.arm || []) { const g = a.m.geometry; if (!g.boundingBox) g.computeBoundingBox(); peak = Math.max(peak, g.boundingBox.max.y + (a.m.position.y - (a.y0 || 0))); }


    const modeKey = peak >= roof - 0.3 ? "roof" : s && s.y <= L.ymin0 + 0.12 && s.y >= L.ymin0 - 0.25 ? "auto" : L.ymin0 < 0.1 ? "floor" : "own";
    L.ground = { modeKey, h: L.c0.y };
    if (L.modeKey == null) Object.assign(L, { modeKey, h: L.c0.y, turnedOn: modeKey === "auto" && s ? s.turnedOn : null });
  }
  _lampCustom(L) { return [...L.meshes, ...(L.arm || []).map((a) => a.m)]; }

  _lampY(L, x, z) {
    const foot = L.c0.y - L.ymin0;
    if (L.modeKey === "auto" || L.modeKey === "floor") {
      const s = surfaceUnder(this, x, z, { without: this._lampCustom(L), floor: L.modeKey === "floor" });
      if (s) { L.missing = false; L.surface = s.y; if (L.modeKey === "auto") L.turnedOn = s.turnedOn; L.h = s.y + foot; return L.h; }
      const gy = groundFallback(this, x, z, L.ymin0);
      if (gy != null) { L.missing = false; L.surface = gy; if (L.modeKey === "auto") L.turnedOn = "mark_tomt"; L.h = gy + foot; return L.h; }
      if (L.modeKey === "floor") { L.surface = 0.04; L.h = 0.04 + foot; return L.h; }
      L.missing = true;
      return Number.isFinite(L.h) ? L.h : null;
    }
    L.missing = false;
    return Number.isFinite(L.h) ? L.h : null;
  }
  _lampPlace(ent) {
    const L = this._lampM && this._lampM.get(ent);
    if (!L || L.outdoor) return "";
    const nameLabel = (n) => {
      const m = /^fonsterbrada_(.+)_\d+$/.exec(n), r = m && ((this._data && this._data.room) || []).find((q) => q.id === m[1]);
      return r ? `the windowsill in ${r.nameLabel}` : this._itemsName(n);
    };
    return placeText({ modeKey: L.modeKey, h: L.h, turnedOn: L.turnedOn, surface: L.surface, missing: L.missing }, nameLabel) || "Not decided yet – drag the light to where it is";
  }

  _lampSelection() {
    const res = this._zbResources();
    for (const L of this._lampM.values()) {
      if (L.mark) continue;
      const sp = new THREE.Sprite(res.slab); sp.renderOrder = 22; sp.visible = false;
      L.mark = sp; this._lampGroundPlace(L); this._scen.add(sp);
    }
  }

  _lampMoveMode(turnedOn) {
    if (turnedOn && this._mode) this._mode.opens("placera-lampor");
    if (turnedOn && (!this._scen || !this._hass)) return;
    this._lampMove = !!turnedOn;
    const fb = this.shadowRoot.querySelector(".lpf");
    fb.setAttribute("aria-pressed", String(this._lampMove)); fb.textContent = this._lampMove ? "Done with the lamps" : "Move lights";
    this._canvas.style.cursor = "";
    if (turnedOn) {
      this._lampInit(); this._lampSelection();
      if (!this._moveAll) {
        if (this._plantMove) this._plantMoveMode(false);
        if (this._zbMove) this._zbMoveMode(false);
        if (this._entMove) this._entMoveMode(false);
      }
      if (this._displayMode !== 1) this._assignDisplayMode(1, !this._withoutMotion());
      this._message("Tap a light and drag it, or use the arrows in the panel."); setTimeout(() => this._message(""), 3500);
    } else if (this._lampSelected) this._closePanel(false);
    for (const L of this._lampM ? this._lampM.values() : []) { const isVisible = !!turnedOn || this._entOnCat("lamps"); if (L.mark) L.mark.visible = isVisible; if (L.outline) L.outline.visible = isVisible; }
    showWaiting(this); this._drawNow();
  }

  _lampScale() {
    this._lampSelectedSync();
    if (!(this._lampMove || this._entOnCat("lamps")) || !this._lampM) return;
    const narrow = this._frame_el.clientWidth < 600, h = this._frame_el.clientHeight || 1, k = h / (2 * Math.tan((this._cam.fov * Math.PI) / 360));
    for (const [ent, L] of this._lampM) {
      if (!L.mark) continue;
      const perM = k / (this._cam.position.distanceTo(L.mark.position) || 1);
      L.mark.scale.setScalar(Math.max(narrow ? 26 : 30, 0.5 * perM) * (ent === this._lampSelected ? 1.35 : 1) / perM);
    }
  }

  _pickUpLamp(e) {
    if (!this._lampMove || !this._lampM || !this._cam) return null;
    const r = this._canvas.getBoundingClientRect(), v = new THREE.Vector3(), x = e.clientX - r.left, y = e.clientY - r.top;
    const display = (p) => { v.fromArray(p).project(this._cam); return v.z > 1 ? null : [((v.x + 1) / 2) * r.width, ((1 - v.y) / 2) * r.height]; };
    let bestOf = null, spacing = Infinity;
    if (this._slingE) return null;
    this._cam.updateMatrixWorld();
    for (const [ent, L] of this._lampM) {
      if (!L.mark || this._isHidden("lamp", ent)) continue;
      v.copy(L.mark.position).project(this._cam);
      if (v.z > 1) continue;
      const a = Math.hypot(((v.x + 1) / 2) * r.width - x, ((1 - v.y) / 2) * r.height - y);
      if (a <= 24 && a < spacing) { spacing = a; bestOf = ent; }
    }
    if (!bestOf) for (const [ent, L] of this._lampM) {
      if (!L.mark || this._isHidden("lamp", ent)) continue;
      const a = this._lampHit(ent, L, display, x, y); if (a <= 14 && a < spacing) { spacing = a; bestOf = ent; }
    }
    return bestOf;
  }

  _showLamp(ent) {
    const L = this._lampM && this._lampM.get(ent);
    if (!L) return;
    if (this._slingE && this._slingE.ent === ent) return this._slingPanel();
    this._selected = null; this._plantSelected = null; this._zbSelected = null; this._lampSelected = ent;
    this._floorColor(); this._updateChips();
    const nameLabel = this._name(ent), moved = !!(this._lampPos && this._lampPos[ent]);
    this._panel.setAttribute("aria-label", nameLabel);
    this._panel.innerHTML = `${phHtml(esc(nameLabel))}
      ${L.follow ? '<p class="sam">The lamp follows the plant it lights. Move the plant and the lamp follows.</p>' : this._finHtml("lamp", ent, "Move the light", 'data-act="lflytt"', `Drag the light to the right place, or use the arrows and the measurements. ${L.outdoor ? L.spot || L.simple ? "The height does not change." : "Height, length and angle are under Change the shape." : "The height follows the mounting."}`)}
      ${this._slingButton(ent)}
      ${this.isAdmin() ? '<div class="lfolj"></div>' : ""}
      ${L.fresh && L.modelRef ? this._lampModHtml(L) : ""}
      ${L.outdoor ? "" : this._lampModeHtml(L)}
      ${moved ? `<button type="button" class="alla" data-act="lreset" data-key="lr">Restore the state</button>` : ""}
      ${this._lightRowHtml(ent, L)}
      <div class="vx"><dl><dt>Position</dt><dd>${moved ? "Moved by you" : "Original position (estimated)"}</dd>${L.outdoor ? "" : `<dt>Stands</dt><dd class="lplats">${esc(this._lampPlace(ent))}</dd>`}${L.spot ? spotObs(L) : L.outdoor && !L.simple ? "<dt>Note</dt><dd>The entire string or strip moves.</dd>" : ""}</dl></div>
      ${this._hides?.(L.spot ? L.spot.ent : L.base || ent) ? "" : `<button type="button" class="alla" data-act="info" data-e="${L.spot ? L.spot.ent : L.base || ent}" data-key="li">More info</button>`}
      ${L.spot ? "" : this._hideButton("lamp", ent, nameLabel)}`;
    if (this._panel.querySelector(".lfolj")) this._lampTracking((m) => m.panel(this, ent));
    this._panel.hidden = false;
    const hi = this._panel.querySelector("[data-lhojd]");
    if (hi) hi.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); this._lampAssignHeight(); } });
    const li = this._panel.querySelector("[data-lmlangd]");
    if (li) li.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); const k = this._panel.querySelector('[data-act="lmlangd"]'); if (k) this._lampModCurrent(k); } });
    const so = this._panel.querySelector("details.lmod .lsok");
    if (so) {
      const det = so.closest("details"), run = () => { if (!det.open || so.dataset.pa) return; so.dataset.pa = "1"; searchConnect(det, () => {}); };
      searchStyle(this.shadowRoot);
      so.querySelector("ul").addEventListener("click", (e) => { const b = e.target.closest("[data-lmnr]"); if (b) { e.stopPropagation(); this._lampModCurrent(b); } });
      det.addEventListener("toggle", run); run();
    }
    this._panel.querySelector(".x").focus({ preventScroll: true });
    this._drawNow();
  }


  _lightTypeFor(ent, L) {
    const h = L.c0.y - (L.floor || 0), U = (this._upDownward || []).find((u) => u.ent === ent || u.ent.replace(/_[12]$/, "") === ent);
    return lightType({ roof: !L.outdoor && h >= 1.9, small: !L.outdoor && h < 0.7, outdoor: !!L.outdoor, upDown: !!U, downward: !!(U && U.downward) });
  }
  _lightRowHtml(ent, L) {
    if (!(this.getAttribute && this.getAttribute("data-design") === "2")) return "";
    const d = lightData(ent, this._lightTypeFor(ent, L), this._lightOwn);
    return `<div class="vx lljus" role="group" aria-label="Light from the lamp"><dl><dt>Light</dt><dd class="lljus-v" aria-live="polite">${esc(lightText(d))}</dd></dl>
      <div class="lljus-k" style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="alla" data-act="lljus" data-d="-1" style="flex:1 1 0;width:auto;margin:0" aria-label="Dimmer: lower lumen">Dimmer</button><button type="button" class="alla" data-act="lljus" data-d="1" style="flex:1 1 0;width:auto;margin:0" aria-label="Brighter: higher lumen">Brighter</button></div>
      ${d.estimated ? `<p class="ovs">Estimated for a ${esc(d.nameLabel)}. If the lumen is on the packaging you can step to it.</p>` : `<button type="button" class="alla" data-act="lljus" data-d="0">Restore the estimate</button>`}</div>${this._spotAimDirHtml(ent)}`;
  }


  _spotFor(ent) {
    const u = (this._outdoor || []).find((x) => x.ent.includes(ent));
    if (!u || !STRONG_OUTDOOR.has(u.style) || !u.p || !u.p.length || u.p.length > 2) return null;
    return u.style === "sheen" && u.pts.children.length === 1 ? null : u;
  }
  _spotGrad(u) {
    const e = this._lightOwn && this._lightOwn[u.ent[0]], r = e ? +e.aimDir : NaN;
    if (Number.isFinite(r)) return { g: ((r % 360) + 360) % 360, own: true };
    const q = u.p[0], [mx, mz] = middle(this._data), dx = q[0] + u.pts.position.x - mx, dz = q[2] + u.pts.position.z - mz;
    return { g: (Math.round(Math.atan2(dx, -dz) * 180 / Math.PI / 5) * 5 + 360) % 360, own: false };
  }
  _spotAimDirHtml(ent) {
    const u = this._spotFor(ent); if (!u) return "";
    const r = this._spotGrad(u), txt = spotAimDirText(r);
    return `<div class="vx lrikt" role="group" aria-label="Spotlight direction"><dl><dt>Direction</dt><dd class="lrikt-v" aria-live="polite">${esc(txt)}</dd></dl>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="alla" data-act="lrikt" data-d="-15" style="flex:1 1 0;width:auto;margin:0" aria-label="Turn the spotlight 15 degrees counterclockwise">↺ 15°</button><button type="button" class="alla" data-act="lrikt" data-d="15" style="flex:1 1 0;width:auto;margin:0" aria-label="Rotate the floodlight 15 degrees clockwise">↻ 15°</button></div>
      ${r.own ? `<button type="button" class="alla" data-act="lrikt" data-d="0">Restore the direction</button>` : `<p class="ovs">Assumed: out from the house. Rotate until the light points where the lamp shines.</p>`}</div>`;
  }
  async _lampAimDirStep(d) {
    const ent = this._lampSelected, u = ent && this._spotFor(ent);
    if (!u) return;
    const key = u.ent[0], dd = +d, g = dd ? ((this._spotGrad(u).g + dd) % 360 + 360) % 360 : null;
    const assign = (r) => { const n = { ...(r[key] || {}) }; if (g == null) delete n.aimDir; else n.aimDir = g; if (Object.keys(n).length) r[key] = n; else delete r[key]; };
    this._lightOwn = { ...(this._lightOwn || {}) }; assign(this._lightOwn);
    this._apply && this._apply();
    const vt = this._panel.querySelector(".lrikt-v"); if (vt) vt.textContent = spotAimDirText(this._spotGrad(u));
    let txt = "Saved.";
    try { await this._others("sg_lamp_ljus", assign); } catch (e) { txt = "Could not save the direction. Try again."; }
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
    const assignLm = (r) => { const n = { ...(r[ent] || {}) }; if (lm) n.lm = lm; else delete n.lm; if (Object.keys(n).length) r[ent] = n; else delete r[ent]; };
    assignLm(this._lightOwn);
    this._apply && this._apply();
    const vt = this._panel.querySelector(".lljus-v"); if (vt) vt.textContent = lightText(lightData(ent, this._lightTypeFor(ent, L), this._lightOwn));
    const focus = this.shadowRoot.activeElement && this.shadowRoot.activeElement.dataset.d;
    let txt = "Saved.";
    try { await this._others("sg_lamp_ljus", assignLm); }
    catch (e) { txt = "Could not save the light. Try again."; }
    if (this._lampSelected !== ent) return;
    this._showLamp(ent);
    const b = this._panel.querySelector(`[data-act="lljus"][data-d="${focus === "0" ? "1" : focus || "1"}"]`);
    if (b) b.focus({ preventScroll: true });
    showStatus(this._panel, txt);
  }



  _lampForm(L, modelRef) {
    const mesh = L.meshes[0], old = mesh.geometry, geo = buildGeometry(modelRef.fam, modelRef.measure);
    geo.translate(0, L.c0.y, 0); geo.computeBoundingBox();
    mesh.geometry = geo; old.dispose();
    if (L.outline) { mesh.remove(L.outline); L.outline.geometry.dispose(); L.outline = null; }
    if (FAMILIES[modelRef.fam].hidden) {
      this._lampOutlineMat ||= new THREE.LineBasicMaterial({ color: 0xefe4d0, depthTest: false, transparent: true, opacity: 0.9 });
      const k = new THREE.LineSegments(new THREE.EdgesGeometry(geo), this._lampOutlineMat);
      k.renderOrder = 21; k.visible = !!(this._lampMove || this._entOnCat("lamps")); k.name = "kontur_" + L.nameLabel; mesh.add(k); L.outline = k;
    }
    const v = this._lampModChoice && this._lampModChoice[L.ent];
    mesh.rotation.y = v && Number.isFinite(v.aimDir) ? (v.aimDir * Math.PI) / 180 : 0;
    Object.assign(L, { modelRef, ymin0: geo.boundingBox.min.y, ymax0: geo.boundingBox.max.y });
  }

  _lampModHtml(L) {
    const M = L.modelRef, F = FAMILIES[M.fam], level = { known: "known model", series: "likely shape", guess: "shape unknown", selected: "chosen by you" }[M.level];
    const nr = ((this._lampModChoice || {})[L.ent] || {}).nr, len = F.line ? Math.round((M.measure.len || F.len) * 100) / 100 : null;
    const isOutdoorF = (f) => f.var === "mark" || /^Ute/.test(f.nameLabel), alla = Object.entries(FAMILIES);
    const indoor = ["Inside", alla.filter(([, f]) => !isOutdoorF(f))], outdoor = ["Outside", alla.filter(([, f]) => isOutdoorF(f))], groups = L.isOutdoor ? [outdoor, indoor] : [indoor, outdoor];
    return `<details class="lage lmod"${M.level === "guess" || this._lmOpen ? " open" : ""}><summary>Shape: ${esc(F.nameLabel)} (${esc(level)})</summary>
      <p class="hj">${esc(M.text)}${M.source ? `. ${sourceHtml(M.source)}${M.level === "series" || M.level === "guess" ? " If it is wrong: search for the model below or pick the shape closest to the lamp." : ""}` : M.level === "guess" ? (/gissas/.test(M.text) ? ". Pick the shape that looks most like the lamp." : ". The shape is guessed from the name – pick the one that looks most like the lamp.") : ""}</p>
      ${searchHtml()}
      ${groups.map(([rub, l]) => `<p class="hj lmrub" id="lmrub-${rub}">${rub}</p><div class="lagen" role="group" aria-labelledby="lmrub-${rub}">${l.map(([k, f]) =>
        `<button type="button" class="lmbild" data-act="lmfam" data-f="${k}" aria-pressed="${M.fam === k}">${formImage(k, null, 40)}${esc(f.nameLabel)}</button>`).join("")}</div>`).join("")}
      ${M.level === "selected" || nr ? `<button type="button" class="alla" data-act="lmfam" data-f="">Back to the suggested shape${nr ? "" : ` (${esc(FAMILIES[M.suggested].nameLabel)})`}</button>` : ""}
      ${F.line ? `<div class="lhojd"><label>Length (m)<input type="number" inputmode="decimal" min="0.1" max="50" step="0.1" value="${len}" data-lmlangd></label>
        <button type="button" data-act="lmlangd">Set length</button></div>` : ""}
</details>`;
  }

  _lampModBuild(ent, v, newForm) {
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
    const error = (this._lampModError ||= new Set());
    error.add(ent); await this._others("sg_lampmodell", (r) => { if (Object.keys(v).length) r[ent] = v; else delete r[ent]; }); error.delete(ent);
  }
  async _lampModAssign(ent, v) {
    const L = this._newerL[ent], fam = L.modelRef.fam;
    this._lampModBuild(ent, v, feelAgain(L.dev, L.lampName, v).fam !== fam);
    this._lampGround(L);
    try { await this._lampModWrite(ent, v); return true; } catch (e) { return false; }
  }

  _lampTurn(ent, degrees) {
    const L = this._newerL && this._newerL[ent]; if (!L) return;
    this._undoStep("lamp", ent, "Rotated");
    const v = { ...this._lampModChoice[ent] }; v.aimDir = (((v.aimDir || 0) + degrees) % 360 + 360) % 360; if (!v.aimDir) delete v.aimDir;
    const p = L.meshes[0].position, x = L.c0.x + p.x, z = L.c0.z + p.z;
    this._lampModBuild(ent, v, false); this._lampAssign(ent, x, z); this._drawNow();
    (this._lampModError ||= new Set()).add(ent);
    this._finSaid(`Rotated: ${v.aimDir || 0}°.`);
    const run = async () => { let t = `Saved: ${v.aimDir || 0}°.`; try { await this._lampModWrite(ent, v); } catch (e) { t = "Could not save. Try again."; } if (this._lampSelected === ent) this._finSaid(t); };
    this._saverLater("lampvrid", ent, run);
  }

  async _lampModCurrent(b) {
    const ent = this._lampSelected, L = this._newerL && this._newerL[ent], act = b.dataset.lmnr ? "lmnr" : b.dataset.act;
    if (!L) return;
    const v = Object.assign({}, this._lampModChoice[ent]), sam = () => this._panel.querySelector(".sam");
    if (act === "lmfam") { if (b.dataset.f && FAMILIES[b.dataset.f]) v.fam = b.dataset.f; else delete v.fam; delete v.len; delete v.nr; }
    else if (act === "lmnr") { v.nr = b.dataset.lmnr; delete v.fam; delete v.len; }
    else if (act === "lmlangd") {
      const inp = this._panel.querySelector("[data-lmlangd]"), x = Number(String(inp ? inp.value : "").replace(",", "."));
      if (!(x >= 0.1 && x <= 50)) { const s = sam(); if (s) s.textContent = "Enter a length between 0.1 and 50 meters."; return; }
      v.len = Math.round(x * 100) / 100;
    } else return;
    this._saverForget([ent], ["lampvrid"]);
    this._undoNote("lamp", ent, this._undoPos("lamp", ent), act === "lmlangd" ? "Changed the length of" : "Changed the shape of");
    const modelRef = this._lampModBuild(ent, v, act !== "lmlangd");
    const p = L.meshes[0].position; this._lampAssign(ent, L.c0.x + p.x, L.c0.z + p.z);
    this._lmOpen = true; this._showLamp(ent); this._lmOpen = false;
    const sel = act === "lmnr" ? "details.lmod summary" : act === "lmfam" ? `[data-act="lmfam"][data-f="${b.dataset.f ? b.dataset.f : modelRef.fam}"]` : `[data-act="${act}"]`;
    const kn = this._panel.querySelector(sel); if (kn) kn.focus({ preventScroll: true });
    this._drawNow();
    let txt = "Saved.";
    try {
      await this._lampModWrite(ent, v);
      if (act !== "lmlangd") await this._lampSave(ent);
    } catch (e) { txt = "Could not save. Try again."; }
    showStatus(this._panel, txt);
  }


  _lampModeHtml(L) {
    const height = L.modeKey !== "auto" && L.modeKey !== "floor", cm = Number.isFinite(L.h) ? Math.round(L.h * 100) : "";
    modeStyle(this.shadowRoot);
    return `<details class="lage"${L.missing ? " open" : ""}><summary>Position: ${esc(MODES[L.modeKey] || MODES.auto)}</summary>
      <div class="lagen" role="group" aria-label="Where the lamp stands">${Object.entries(MODES).map(([k, n]) =>
        `<button type="button" data-act="llage" data-l="${k}" aria-pressed="${L.modeKey === k}">${n}</button>`).join("")}</div>
      ${height ? `<div class="lhojd"><label>Height to centre (cm)<input type="number" inputmode="numeric" min="0" max="600" step="5" value="${cm}" data-lhojd></label>
        <button type="button" data-act="lhojd">Set height</button></div>` : ""}
      <p class="hj">Automatic: the light is placed on whatever is below it (counter, windowsill, floor) and follows if the furniture is moved in the model.</p></details>`;
  }

  _lampAssignMode(modeKey) {
    const ent = this._lampSelected, L = this._lampM && this._lampM.get(ent);
    if (!L || L.outdoor || !MODES[modeKey]) return;
    this._undoStep("lamp", ent, "Moved");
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
    this._undoStep("lamp", ent, "Changed the height of");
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

  async _lampWrite(others, key = "sg_lampor_pos") {
    await this._others(key, (pos) => { others(pos); });
    others(this._lampPos ||= {});
  }

  async _lampSave(ent) {
    const L = this._lampM.get(ent);
    if (!L || L.follow || !this._hass) return;
    const r2 = (v) => Math.round(v * 100) / 100, p = L.meshes[0].position;
    let txt;
    const v = L.form ? this._slingValue(L) : L.outdoor ? [r2(L.c0.x + p.x), r2(L.c0.z + p.z)] : writePos({ x: L.c0.x + p.x, z: L.c0.z + p.z, modeKey: L.modeKey, h: L.h, turnedOn: L.turnedOn });
    const S = (this._lampIsWritten ||= new Map()); S.set(ent, (S.get(ent) || 0) + 1);
    try {
      const unread = this._lampReadError;   // the other lamps are shown in the wrong place until the positions have been read: read them now
      if (!this._lampDone || (unread && !(await Promise.all(["sg_lampor_pos", "sg_utelampor_pos"].map((key) => this._readOut(key))).then(() => true, () => false)))) txt = "Not saved: the light positions could not be read. Try again.";
      else { await this._lampWrite((pos) => { pos[ent] = v; }, this._lampKey(ent)); placed(L); txt = "Saved."; if (unread) await this._lampRead(); }
    } catch (e) { txt = "Could not save. Try again."; }
    S.set(ent, S.get(ent) - 1);
    if (txt === "Saved.") this._lampTracking((m) => m.saved(this, ent));
    if (txt === "Saved." && this._lampSelected === ent && !this._panel.querySelector('[data-act="lreset"]')) {
      const dd = this._panel.querySelector(".vx dd"), info = this._panel.querySelector('[data-act="info"]');
      if (dd) dd.textContent = "Moved by you";
      if (info) info.insertAdjacentHTML("beforebegin", `<button type="button" class="alla" data-act="lreset" data-key="lr">Restore the state</button>`);
    }
    const pl = this._lampSelected === ent && this._panel.querySelector(".lplats"); if (pl) pl.textContent = this._lampPlace(ent);
    const message = txt === "Saved." ? "Saved." : txt;
    if (!this._panel.hidden) showStatus(this._panel, message); else { this._message(message); setTimeout(() => this._message(""), 2500); }
    return txt === "Saved.";
  }

  async _lampReset() {
    const ent = this._lampSelected, L = this._lampM.get(ent);
    if (!L) return;
    let txt;
    const before = this._undoPos("lamp", ent); this._saverForget([ent], ["lamp"]);
    try {
      await this._lampWrite((pos) => { delete pos[ent]; }, this._lampKey(ent));
      this._undoNote("lamp", ent, before, "Restored");
      if (L.ground) Object.assign(L, { modeKey: L.ground.modeKey, h: L.ground.h, turnedOn: null, missing: false });
      if (L.form) this._slingAssign(ent, null);
      if (!L.newL) this._lampAssign(ent, L.c0.x, L.c0.z); this._redStd("lamp", ent); txt = L.newL ? "The lamp is straight again." : "Back to the original state.";
      this._lampSesOver = (this._lampSesOver || []).filter((e) => e !== ent);
    }
    catch (e) { txt = "Could not save. Try again."; }
    this._showLamp(ent);
    showStatus(this._panel, txt);
    this._drawNow();
  }



  // What shines, one entry per lamp. Home Assistant's lamps come after the first drawing, so the list is compared with the lamps every time:
  // an unchanged lamp keeps its entry, and only a lamp that is new, changed or gone makes or removes anything.
  _glowInit() {
    this._lampInit();
    if (!this._glowTex) {
      this._glowTex = glowTex([[0, "rgba(255,255,255,1)"], [0.16, "rgba(255,255,255,0.6)"], [0.45, "rgba(255,255,255,0.17)"], [1, "rgba(255,255,255,0)"]]); this._textures.push(this._glowTex);
    }
    const indoor = new Set(), old = new Map((this._glowL || []).map((G) => [G.L, G])), list = [];
    let changed = !this._glowL;
    for (const r of this._room) for (const e of r.light) indoor.add(e);
    for (const [ent, L] of [...this._lampM, ...this._lampFm]) {
      if (L.waits) continue;
      const S = L.fm ? L.stretch : segment(L.meshes[0]), only = !L.fm && !indoor.has(ent);
      if (only && !(S && S.length)) continue;
      const roof = L.c0.y - (L.floor || 0) >= 1.9, G = old.get(L);
      if (G && G.ent === ent && G.roof === roof && G.only === only) { old.delete(L); list.push(G); continue; }
      list.push(this._glowNew(ent, L, roof, only)); changed = true;
    }
    for (const G of old.values()) { this._glowAway(G); changed = true; }
    if (changed) this._glowL = list;
  }
  _glowNew(ent, L, roof, only) {
    const ma = { map: this._glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false };
    const halo = new THREE.Sprite(new THREE.SpriteMaterial(ma)); halo.renderOrder = 21; halo.visible = false;
    this._scen.add(halo); this._allMat.push(halo.material);
    let pool = null;
    if (roof && !only && L.floor !== null) {
      pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ ...ma, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
      pool.rotation.x = -Math.PI / 2; pool.renderOrder = 3; pool.visible = false;
      this._scen.add(pool); this._allMat.push(pool.material);
    }
    return { ent, L, roof, halo, pool, only };
  }
  _glowAway(G) {
    G.halo.removeFromParent(); this._matAway(G.halo.material);   // every sprite shares one geometry: leave it
    if (G.pool) { G.pool.removeFromParent(); G.pool.geometry.dispose(); this._matAway(G.pool.material); }
    this._sheenAway(G);
  }
  _sheenAway(G) {
    if (!G.sheen) return;
    for (const m of G.sheen.g.children) m.geometry.dispose();
    G.sheen.g.removeFromParent(); this._matAway(G.sheen.mat); G.sheen = null;
  }
  _matAway(m) { const i = this._allMat.indexOf(m); if (i >= 0) this._allMat.splice(i, 1); m.dispose(); }

  // A lit lamp that was moved takes its light along, once the moving has paused.
  _glowMoved(ent) {
    if (!this._on(ent)) return;
    const scene = this._scen;
    clearTimeout(this._glowT); this._glowT = setTimeout(() => { if (scene && this._scen === scene) { this._apply(); this._drawNow(); } }, 150);
  }

  _roomLight(id, ent) {
    for (const r of this._room) if (r.id === id && !r.light.includes(ent)) { r.light = [...r.light, ent]; (r.freshOnes ||= []).push(ent); }
  }


  _lightPool(scen, maxOld) {
    const design = this.getAttribute && this.getAttribute("data-design") === "2", P = createPool(scen, this._q, design && this._level.point > 0, maxOld);
    this._point = P.point; this._spot = P.spot;
    this._lightFord = design && this._level.point > 0 ? new LightDistribution(this) : null;
    this._ultra = null;
    if (this._lightFord && this._q === "ultra") {
      const varScen = scen;
      import("./ultra-light.js").then((m) => { if (this._scen !== varScen || this._q !== "ultra") return; this._ultra = new m.Ultrasound(this, scen); this._apply && this._apply(); })
        .catch((e) => console.error("sg-hus-3d: ultraljus", e));
    }
  }
  _lightStep(dt) { const a = !!(this._lightFord && this._lightFord.step(dt)), b = !!(this._ultra && this._ultra.step(dt)); return a || b; }

  _ultraChoice() {
    const U = this._ultra, v = this._selected || null;
    if (!U || U.selected === v) return;
    U.selected = v; queueMicrotask(() => this._apply && this._apply());
  }

  _lampLight(st, unique) {
    this._glowInit();
    const lift = lightLift(null, this._night);
    this._hemi.intensity *= lift.hemi;
    const known = [], colour = new THREE.Color();
    for (const G of this._glowL) {
      const f = this._on(G.ent) && !this._isHidden("lamp", G.ent) && !(this._touch6 && this._touch6.isDark.has(G.ent)) ? lampColor(st, [G.ent]) : null;
      const S = f && (G.L.fm ? G.L.stretch : segment(G.L.meshes[0]));
      G.halo.visible = !!f && !S; if (G.pool) G.pool.visible = !!f;
      if (G.sheen) G.sheen.g.visible = !!(S && S.length);
      if (!f) continue;
      const p = G.L.meshes[0].position, x = G.L.c0.x + p.x, y = G.L.c0.y + p.y, z = G.L.c0.z + p.z;
      colour.setHex(toHex(f.c));
      const g0 = G.L.floor || 0, small = y - g0 < 0.7;
      G.halo.position.set(x, y, z);
      G.halo.scale.setScalar((G.roof ? 1.1 : small ? 0.4 : 0.65) * (0.7 + 0.3 * f.br));
      G.halo.material.color.copy(colour).multiplyScalar(0.3 + 0.35 * f.br);
      if (S && S.length) {
        if (G.sheen && G.sheen.S !== S) this._sheenAway(G);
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

    for (const r of unique || []) {
      if (!r.light.some((e) => this._on(e) && !(this._lampM && (this._lampM.has(e) || this._lampFm.some(([q]) => q === e))))) continue;
      const [x1, z1, x2, z2] = r.box;
      known.push({ b: r.strength * r.strength, pos: new THREE.Vector3((x1 + x2) / 2, 1.9, (z1 + z2) / 2), colour: new THREE.Color(r.colour), br: r.strength, roof: true, small: false, w: 2.5 * r.strength, room: true });
    }


    const night = this._night || 0, v = new THREE.Vector3();
    const covered = this._upDownwardLight(st, known, night, colour);
    for (const u of this._outdoor || []) {
      const e = u.ent[0];
      if (u.ent.some((x) => covered.has(x))) continue;

      const sheen = u.style === "sheen" && u.pts.children.length === 1;
      if (!sheen && (!u.p || u.p.length > 2 || !STRONG_OUTDOOR.has(u.style) && u.p.length > 1) || this._isHidden("lamp", e)) continue;
      const f = lampColor(st, u.ent, u.std); if (!f) continue;
      const br = 0.15 + 0.85 * f.br, force = !sheen && STRONG_OUTDOOR.has(u.style);
      if (sheen) v.copy(u.pts.children[0].position).add(u.pts.position).setY(u.pts.children[0].position.y + 2.1);
      else { const q = u.p[0]; v.set(q[0], Math.max(q[1], 0.3), q[2]).add(u.pts.position); }
      const rg = force ? this._spotGrad(u).g * Math.PI / 180 : 0;
      const aimDir = force ? new THREE.Vector3(Math.sin(rg) * 0.6, -0.8, -Math.cos(rg) * 0.6) : null;
      known.push({ ent: e, b: lightB(st, u.ent), style: u.style, pos: v.clone(), spotAimDir: aimDir, colour: colour.setHex(toHex(f.c)).clone(), br, roof: false, small: false, outdoor: true, force, w: (force ? 2 : 1.2) * br * (0.2 + 0.8 * night) });
    }
    const near = this._gaNear;
    const weight = (q) => (near ? q.w / (1 + q.pos.distanceToSquared(near) / 9) : q.w);
    known.sort((a, b) => weight(b) - weight(a));
    const lm = this.getAttribute && this.getAttribute("data-design") === "2";
    if (lm && this._lightOwnP === undefined && this._readOut) this._lightOwnP = this._readOut("sg_lamp_ljus").then((v) => { this._lightOwn = v && typeof v === "object" ? v : {}; }).catch(() => { this._lightOwn = {}; });
    if (lm && this._lightFord) {
      const goal = (k, spot) => {
        const type = lightType(k), d = lightData(k.ent, type, this._lightOwn, 1), fa = k.b != null ? lightFactor(d.lm, k.b) : k.br;
        k.light = d;
        if (spot) return { I: REF_INTENSITY * fa * concentration(d.angle) * (k.outdoor && !k.upDown ? 0.3 + 0.7 * night : 1) * (k.upDown ? 0.6 : 1), dist: k.upDown ? 5 : 12, angle: d.angle };
        const mont = montF(k, type);
        if (k.outdoor) return { I: REF_INTENSITY * fa * mont * (0.3 + 0.7 * night), dist: k.force ? 10 : 5.5 };
        return { I: REF_INTENSITY * fa * (k.small ? 0.35 : 1), dist: k.room ? 6 : k.roof ? 7.5 : k.small ? 1.2 : 3.5 };
      };
      const hood = this._ultra ? this._ultra.chooseMain(known) : null;

      const sheen = this._vsk ||= new WallSheen(this);
      const candidates = known.filter(q=>q!==hood && !sheen.useMap(q));
      this._lightWith = this._lightFord.distribute(candidates, weight, goal);
      if (this._ultra) { this._ultra.assign(hood, hood ? goal(hood, false) : null); if (hood) this._lightWith.add(hood); this._ultra.pylons(known, night); }
      for (const k of this._lightWith) if (k.pylon && this._spot.some((s) => s.position.distanceToSquared(k.spotPos) < 1e-4)) k.pylon.material.color.multiplyScalar(0.5);
      if (this._renderer) this._renderer.toneMappingExposure = exposure(night) * lift.expo;
      this._lightMap(st, known, night);
      return;
    }
    this._lightWith = null;
    this._point.forEach((pl, i) => {
      const k = known[i];
      if (!k) { pl.intensity = 0; return; }
      pl.position.copy(k.pos); pl.color.copy(k.colour);
      if (lm && k.b != null) {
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


  _lightMap(st, known, night) {
    for (const G of this._glowL || []) if (G.pool) G.pool.visible = false;
    this._wallSheenUpd(known, night);
    this._lightKnown = known; this._lightSt = st;
    if (this._lightLevel) this._lightLevel.modified();
    if (!this._ljk) {
      this._ljkP ||= import("./light-map.js").then((m) => { this._ljk = new m.LightMap(this); this._apply && this._apply(); }).catch((e) => console.error("sg-hus-3d: ljuskartan", e));
      return;
    }
    const including = this._lightWith || new Set(this._point.map((pl, i) => (pl.intensity > 0 ? known[i] : null)).filter(Boolean));
    const room = roomBoxes(this);
    const light = this._lightPoints(st, known, including);

    if (this._lightShadow !== false) for (const l of this._lightPoints(st, known.filter((k) => !k.outdoor && (k.room || including.has(k))), null)) if (l.rect && known.some((k) => k.pos.x === l.p[0][0] && k.pos.z === l.p[0][2])) light.push({ ...l, f: l.f * 2.2, spill: l.rect });
    const floor = (() => { const g = known.filter((k) => !k.outdoor && Number.isFinite(k.floor)).map((k) => k.floor).sort((a, b) => a - b); return g.length ? g[g.length >> 1] : 0; })();
    this._ljk.update(light, room, floor, night);
  }




  _lightPoints(st, known, including) {
    const own = this._lightOwn, light = [];
    const room = roomBoxes(this);
    const iRoom = (x, z) => room.find((b) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3]) || null;
    for (const k of known) {
      if (k.b == null || including && (k.room || including.has(k))) continue;
      if (k.upDown && k.spotAimDir && k.spotAimDir.y > 0) continue;
      const type = lightType(k), d = lightData(k.ent, type, own), f = lightFactor(d.lm, k.b) * montF(k, type);
      const q = k.upDown && k.spotPos ? k.spotPos : k.force && k.spotAimDir ? k.pos.clone().addScaledVector(k.spotAimDir, .75 * (k.pos.y - (this._data.mark?.level || 0))) : k.pos;
      light.push({ ent: k.ent, p: [[q.x, q.y, q.z]], f: k.small || k.force ? .35 * f : f, rad: k.small ? .9 : 0, c: [k.colour.r, k.colour.g, k.colour.b], outdoor: !!k.outdoor, rect: k.outdoor ? null : iRoom(k.pos.x, k.pos.z),
        stream: d.lm * k.b, angle: d.angle, roof: !!(k.roof || k.room), type, estimated: d.estimated });
    }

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



  _wallSheenUpd(known, night) {
    const mats = [];
    for (const G of this._glowL || []) { mats.push(G.halo.material); if (G.pool) mats.push(G.pool.material); if (G.sheen) mats.push(G.sheen.mat); }
    for (const U of this._upDownward || []) for (const m of U.pylon) mats.push(m.material);
    for (const m of mats) if (m && !m.toneMapped) { m.toneMapped = true; m.needsUpdate = true; }
    const including = this._lightWith || new Set((this._point || []).map((pl, i) => (pl.intensity > 0 ? known[i] : null)).filter(Boolean));
    const own = this._lightOwn, L = [], room = (this._room || []).map((r) => r.box).filter((b) => Array.isArray(b) && b.length === 4);
    for (const k of known) {
      if (k.room || k.roof || k.small || k.force || including.has(k) || k.b == null || !k.ent) continue;
      const type = lightType(k), d = lightData(k.ent, type, own), f = lightFactor(d.lm, k.b) * montF(k, type);
      L.push({ ent: k.ent, pos: k.pos, colour: k.colour, f, outdoor: !!k.outdoor, floor: k.floor, rect: k.outdoor ? null : room.find((b) => k.pos.x >= b[0] && k.pos.x <= b[2] && k.pos.z >= b[1] && k.pos.z <= b[3]) || null, withoutMap: !!k.outdoor && room.some((b) => k.pos.x >= b[0] && k.pos.x <= b[2] && k.pos.z >= b[1] && k.pos.z <= b[3]) });
    }
    try { (this._vsk ||= new WallSheen(this)).update(L, night); } catch (e) { console.error("sg-hus-3d: wall glow", e); }
  }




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


      const downward = (L.arm || []).some((a) => /^(armatur_svart_|forrad_vagglampa|lekstuga_vagglampa)/.test(a.m.name));
      const arm = (L.arm || []).filter((a) => /^(armatur_uppner_|armatur_svart_|forrad_vagglampa|lekstuga_vagglampa)/.test(a.m.name)).map((a) => a.m);
      if (arm.length < 2) continue;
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
    if (!st) return new Set();
    this._lampInit();
    const covered = new Set(), bx = new THREE.Box3(), bg = new THREE.Box3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    for (const U of this._upDownwardInit()) {
      const base = U.ent.replace(/_[12]$/, ""), pair = U.downward ? [null, U.ent] : st[base + "_1"] && st[base + "_2"] ? [base + "_1", base + "_2"] : [U.ent, U.ent];
      [U.ent, base, ...pair].forEach((e) => e && covered.add(e));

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


        known.push({ ent: e, b: lightB(st, [e]), upDown: true, downward: !!U.downward, pylon: m, spotPos: new THREE.Vector3(c.x + n.x * 0.08, c.y + (up ? 0.1 : -0.1), c.z + n.z * 0.08), spotAimDir: new THREE.Vector3(n.x * 0.12, up ? 1 : -1, n.z * 0.12), pos: new THREE.Vector3(c.x + n.x * 0.6, c.y + (up ? 0.55 : -0.3), c.z + n.z * 0.6), colour: colour.clone(), br, outdoor: true, force: false, part: U.downward ? 0.4 : 0.15, w: 1.2 * br * (0.2 + 0.8 * night) });
      });
    }
    return covered;
  }
}
export { Lamps3d as Methods };
