import { phHtml } from "./icons.js";




import * as THREE from "../three.module.min.js";
import { heightError, MODES, readPos, writePos, surfaceUnder, groundFallback, placeText, modeStyle } from "./placement.js";
import { ceilOf, roomAt } from "./room-at.js";
import { hangInOpening, lightDown, onFloor, openings } from "./light-through.js";
import { groundStorey } from "./storey-name.js";
import { showStatus } from "./style.js";
import { say } from "./lang.js";
import { asLight, partLight } from "./light-parts.js";
import { loadNames } from "./home-words.js";
import { feelAgain, buildGeometry, heightFor, FAMILIES, loadCatalog, loadShapes } from "./lamp-models.js";
import { TYPES, FM_ID, aloft, SHINES, givesLight, isSwitch, tellsState } from "./kit.js";
import { workOf } from "./item-state.js";
import { middle, ownItems } from "./house-frame.js";
import { cornerSheen } from "./lamp-bend.js";
import { formImage, sourceHtml, searchHtml, searchStyle } from "./lamp-search-html.js";
import { tryAgain } from "./try-again.js";
import { spotEntries, spotAssign, spotObs } from "./spots3d.js";
import { glowTex, pixelTex } from "../overview.js";
import { lightType, lightData, lightFactor, lightB, lightText, REF_INTENSITY, spotAimDirText } from "./light-data.js";
import { WallSheen } from "./wall-glow.js";
import { lampDecay, roofAbove } from "./roof-light.js";
import { endAtRoof } from "./glow-roof.js";
export { roofAbove };
import { placed, showWaiting, waitingPlace } from "./lamps-waiting.js";
import { lampsOf } from "./baked-light.js";
import { groundAt, groundRise, groundUnder, slopes } from "./ground-height.js";
import { only as theRight, validLampLight, validLampModel } from "./saved-parts.js";
import { createPool, LightDistribution, concentration, exposure, eyeWhite, lightLift, shareRoom } from "./light-budget.js";

/** A lamp in the window or on a chest against the wall: so near that its full light would burn a white spot there. */
export const byWall = (room, x, z) => { const b = room && room.box; return !!b && Math.min(x - b[0], b[2] - x, z - b[1], b[3] - z) < 0.45; };
/** The ends of each side of a strip, [x, z, x, z]: the light comes from the nearest place along them (room-light-mask.js). */
export const stripSides = (S, x, z, turn = 0) => S.map((s) => [-0.5, 0.5].flatMap((t) => {
  const a = s.x + Math.cos(s.v) * t * s.len, b = s.z - Math.sin(s.v) * t * s.len, c = Math.cos(turn), n = Math.sin(turn);
  return [x + a * c + b * n, z + b * c - a * n];
}));
/** How many metres a strip is, without the jumps between its parts: eight metres under the kitchen units give eight times the light of one. */
export const lineLength = (p) => Math.min(30, Math.max(1, p.reduce((l, q, i) => { const d = i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1], q[2] - p[i - 1][2]) : 0; return d <= 1 ? l + d : l; }, 0)));
const montF = (k, type) => (k.upDown ? (k.part || 1) / lightFactor(lightData(null, type).lm, 1) : 1);
/** The rooms of the storey whose floor the light map lies on: a balcony upstairs is not floor downstairs. */
/** The floor most of the lamps are on, in metres. */
const floorOfMost = (lamps) => { const g = lamps.filter((k) => !k.outdoor).map((k) => k.floor ?? k.sourceRoom?.y).filter(Number.isFinite).sort((a, b) => a - b); return g.length ? g[g.length >> 1] : 0; };
export function storeyBoxes(k, floor) {
  const R = k._room || [], y = (r) => Math.abs((r.y || 0) - floor);
  const near = R.filter((r) => r.box).sort((a, b) => y(a) - y(b))[0], storey = (near && near.storey) || 0;
  return R.some((r) => (r.storey || 0) !== storey) ? R.filter((r) => r.box && (r.storey || 0) === storey).map((r) => r.box) : roomBoxes(k);
}
export const roomBoxes = (o) => (o._room || []).map((r) => r.box).filter((b) => Array.isArray(b) && b.length === 4);
const STRONG_OUTDOOR = new Set(["cold", "whiteWall", "sheen"]);
/* Does an outdoor lamp shine along its line, in _lightPoints? Then it is no lamp in one place as well. A strip or a string of lights does it already with two points. */
const alongLine = (u) => !!u.p && u.p.length > 1 && (u.p.length > 2 || !STRONG_OUTDOOR.has(u.style) && /list|slinga|string|strip/i.test(u.style || ""));
/* The place of an outdoor lamp that is one lamp, or false: a string and a row of spots have many. */
const onePoint = (u) => (u.style === "sheen" ? u.pts.children.length === 1 && u.pts.children[0].position.toArray() : !!u.p && u.p.length === 1 && u.p[0]);
let esc, lampColor, toHex, roomTempFromHA;


function listTexture(card) {
  const d = new Uint8Array(128 * 64 * 4);
  for (let j = 0; j < 64; j++) for (let i = 0; i < 128; i++) {
    const v = Math.max(0, 1 - Math.abs(j - 31.5) / 31.5), u = Math.min(1, (63.5 - Math.abs(i - 63.5)) / 24), o = (j * 128 + i) * 4;
    d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = 150 * v * v * u * u * (3 - 2 * u);
  }
  const t = pixelTex(d, 128, 64); card._textures.push(t); return t;
}
/** The straight parts of a strip that turns a corner, from its flat faces: a strip along a worktop and up to the fridge is an L, and a box around it has four
    sides where two of them shine in the middle of the floor. Around the middle of the box, as segment() gives them. */
export function strips(p, ix, b) {
  const n = ix ? ix.count : p.count, at = (i) => { const k = ix ? ix.getX(i) : i; return [p.getX(k), p.getY(k), p.getZ(k)]; }, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, out = [];
  for (let i = 0; i + 5 < n; i += 3) {
    const T = [0, 1, 2, 3, 4, 5].map((j) => at(i + j)), y = T[0][1]; if (T.some((q) => Math.abs(q[1] - y) > 1e-3) || y > b.min.y + 1e-3) continue;
    const Q = [...new Map(T.map((q) => [q[0].toFixed(3) + "," + q[2].toFixed(3), q])).values()]; if (Q.length !== 4) continue;   // two triangles of one flat face
    let best = null; for (const q of Q.slice(1)) { const d = Math.hypot(q[0] - Q[0][0], q[2] - Q[0][2]); if (!best || d < best.d) best = { d, q }; }   // the short end
    const rest = Q.filter((q) => q !== Q[0] && q !== best.q), m1 = [(Q[0][0] + best.q[0]) / 2, (Q[0][2] + best.q[2]) / 2], m2 = [(rest[0][0] + rest[1][0]) / 2, (rest[0][2] + rest[1][2]) / 2], dx = m2[0] - m1[0], dz = m2[1] - m1[1], len = Math.hypot(dx, dz);
    if (best.d > 0.1 || len < 0.3) continue;
    out.push({ x: (m1[0] + m2[0]) / 2 - cx, z: (m1[1] + m2[1]) / 2 - cz, len, v: Math.atan2(-dz, dx) });
  }
  return out.length <= 24 ? out : [];
}
/** Points along the strips, 25 cm apart: what the light on the floor is counted from. */
export const alongStrips = (S, x, y, z) => S.flatMap((s) => { const n = Math.max(1, Math.round(s.len / 0.25)); return Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n - 0.5) * s.len; return [x + s.x + Math.cos(s.v) * t, y, z + s.z - Math.sin(s.v) * t]; }); });
export function segment(m) {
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
  const own = Math.min(x, z) < 0.1 ? [] : strips(p, ix, b); if (own.length > 1) return (g.userData.sides = own);
  return (g.userData.sides = Math.min(x, z) < 0.1 ? [{ x: 0, z: 0, len, v: z > x ? q : 0 }]
    : [{ x: 0, z: -z / 2, len: x, v: 0 }, { x: 0, z: z / 2, len: x, v: 0 }, { x: -x / 2, z: 0, len: z, v: q }, { x: x / 2, z: 0, len: z, v: q }]);
}

function listSheen(card, scen, S, y) {
  const mat = new THREE.MeshBasicMaterial({ map: card._listTex ||= listTexture(card), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }); card._allMat.push(mat);
  const g = new THREE.Group(); g.name = "listsken";
  const plan = (downwards) => { const p = new THREE.PlaneGeometry(1, downwards ? 0.5 : 1); if (downwards) { p.translate(0, -0.25, 0); const u = p.attributes.uv; for (let i = 0; i < 4; i++) u.setY(i, u.getY(i) * 0.5); } return p; };
  mat.polygonOffset = true; mat.polygonOffsetFactor = 0; mat.polygonOffsetUnits = -4;   // no factor, as in wall-glow.js
  const wall = plan(y > 1.9), floor = y < 0.3 ? plan(false).rotateX(-Math.PI / 2) : null;
  for (const s of S) {
    const add = (geo, sy, sz, dy) => { const m = new THREE.Mesh(geo, mat); m.position.set(s.x, dy, s.z); m.rotation.y = s.v; m.scale.set(s.len * (S.length > 1 ? 1.05 : 1.25), sy, sz); m.renderOrder = 21; m.raycast = () => {}; g.add(m); };
    add(wall, 0.9, 1, 0); if (floor) add(floor, 1, 0.5, 0.062 - y);   // above the tiles and their joints, or it flickers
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

/* The middle of what shines in a lamp that is an item: a bulb before a shade, and the whole lamp when nothing says. lit = the materials that light up. */
function litBox(meshes, lit) {
  const on = meshes.filter((m) => lit.has(m.material)), bulb = on.filter((m) => m.material.userData.nameLabel === "fm_fff1c9"), box = new THREE.Box3();
  for (const m of bulb.length ? bulb : on.length ? on : meshes) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
  return box;
}
/* The room an item is in: the floor nearest below it, or null outdoors. An item on a table or under a ceiling still belongs to the floor. */
function roomOfItem(d, f) {
  const y = f.y || 0, r = roomAt(d && d.room, f.x, f.z, { y, hangs: aloft(f.type) }); return r && (r.y || 0) <= y + 0.15 ? r : null;
}

/* A lamp that is sunk in a deck or a step (its height in cm): its glass shines and lights the boards, and no glow of its own is drawn in the air over it. */
const FLUSH = 10;

class Lamps3d {


  _lampInit() {
    if (this._lampM) return;
    this._lampM = new Map(); this._lampFm = []; this._thingFm = [];   // _thingFm: what is connected and is no lamp. Only a tap close to it asks for it.
    const buttons = Object.entries(this._data.clickable || {}).filter(([n]) => isSwitch((this._fmStorage?.[n] || this._data.planItems?.[n])?.type));   // a switch on the wall for a lamp: small, so a tap beside it counts
    for (const [nameLabel, ent] of Object.entries(this._data.hooks.lampObject).concat(buttons)) {
      const item = this._fmStorage?.[nameLabel] || this._data.planItems?.[nameLabel];
      if (tellsState(ent) || (item && workOf(item.type, ent))) continue;   // a door that is open gives no light, nor does a fan that runs
      const meshes = this._meshPerName[nameLabel] || [], box = new THREE.Box3();
      for (const m of meshes) box.union(m.geometry.boundingBox);
      if (!meshes.length || box.isEmpty()) continue;
      if (!givesLight(item?.type, ent)) { this._thingFm.push([ent, { nameLabel, meshes, c0: box.getCenter(new THREE.Vector3()) }]); continue; }
      if (FM_ID.test(nameLabel)) {
        const f = item || {}, room = item && roomOfItem(this._data, f), c0 = litBox(meshes, new Set((this._lamps || []).filter((l) => l.ent === ent).map((l) => l.m))).getCenter(new THREE.Vector3()), lang = /^lm_(list|slinga|utespot|marklampor)$/.test(f.type) && (f.m[0] > 70 || f.type === "lm_list" && f.m[0] > 0);
        this._lampFm.push([ent, { nameLabel, meshes, c0, item: f, fm: true, mark: null, room, floor: room ? room.y || 0 : null, ceil: room ? ceilOf(this._data, room) : null, storey0: room ? room.storey || 0 : 0,
          stretch: lang ? (f.type === "lm_list" ? f.corner ? cornerSheen(f, c0.x, c0.z) : [{ x: 0, z: 0, len: f.m[0] / 100, v: ((f.aimDir || 0) * Math.PI) / 180 }] : []) : !room && f.m && f.m[2] < FLUSH ? [] : null, out: !!item && !room }]);
        continue;
      }
      if ((this._data.hooks.roundOff || []).includes(nameLabel)) {
        const c = box.getCenter(new THREE.Vector3()), v = new THREE.Vector3();
        for (const m of meshes) { const P = m.geometry.attributes.position, N = m.geometry.attributes.normal; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).sub(c).normalize(); N.setXYZ(i, v.x, v.y, v.z); } N.needsUpdate = true; }
      }
      this._lampM.set(ent, { nameLabel, meshes, c0: box.getCenter(new THREE.Vector3()), ymin0: box.min.y, ymax0: box.max.y, mark: null });
    }


    for (const [ent, L] of this._lampFm) this._lampTakes(ent, L);
    for (const u of this._outdoor || []) {
      if (u.item) continue;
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
    for (const u of this._outdoor || []) { const L = u.item && this._lampM.get(u.ent[0]); if (L && !L.outdoor && !L.sheen) L.taken = true; }   // the bulb the house itself drew for the same lamp
    this._lampFixtures();
  }

  /* A lamp from the catalogue that is linked to a lamp the house already has outdoors is that lamp: u.item = the item, L.row = the outdoor lamp. The light moves to the model and shines once.
     One point is one lamp, the nearest one that is free. A string and spots that share a switch with the item are lamps of their own, and so is a lamp outdoors when the item is in a room. */
  _lampTakes(ent, L) {
    if (L.row) return;
    let best = null, near = Infinity;
    for (const u of this._outdoor || []) {
      const p = !u.item && !u.inside && u.ent.includes(ent) && onePoint(u); if (!p || (L.room && roomAt(this._data.room, p[0], p[2], { y: p[1], hangs: true }) !== L.room)) continue;
      const far = Math.hypot(p[0] - L.c0.x, p[2] - L.c0.z); if (far < near) { near = far; best = u; }
    }
    if (!best) return;
    const u = best, p = onePoint(u), c = L.c0, rise = groundAt(this._data, c.x, c.z) - groundAt(this._data, p[0], p[2]);
    L.row = u; u.item = L; u.follow = null;
    if (u.body) { u.body.away(); u.body = null; }   // the model is the body
    if (u.ent.length > 1) for (const l of this._lamps) if (l.ent === ent && L.meshes.some((m) => m.material === l.m)) l.ents = u.ent;   // lit when one of its lamps is
    if (u.style === "sheen") return;   // it where the light lands
    u.pts.position.set(c.x - p[0], c.y - u.pts.geometry.attributes.position.getY(0), c.z - p[2]);
    if (u.pole) u.pole.position.set(c.x - p[0], rise, c.z - p[2]);
  }
  /* Where the light of an outdoor lamp in one place starts: in the model when it is an item, else at the point that is drawn. */
  _outdoorAt(u, v) {
    if (u.item) return v.copy(u.item.c0).setY(Math.max(u.item.c0.y, 0.3));
    if (u.style === "sheen") return v.copy(u.pts.children[0].position).add(u.pts.position).setY(u.pts.children[0].position.y + 2.1);
    const q = u.p[0]; return v.set(q[0], Math.max(q[1], 0.3), q[2]).add(u.pts.position);
  }


  _lampFollow(u) {
    const base = u.ent[0]; let k = base, i = 1; while (this._lampM.has(k)) k = `${base}#${++i}`;
    const c = new THREE.Box3().setFromObject(u.pts).getCenter(new THREE.Vector3());
    this._lampM.set(k, { nameLabel: "ute_" + k, meshes: [new THREE.Object3D()], c0: c, mark: null, outdoor: u, simple: true, follow: true, base });
  }



  _lampFixtures() {
    const known = [...this._lampM.entries()].filter(([, L]) => !L.outdoor || (L.simple && !L.spot && !L.follow));
    // a fitting the house drew for a lamp that is an item now belongs to that lamp, and not to the next one on the same wall
    const taken = new Map((this._outdoor || []).filter((u) => u.item).map((u) => [u.ent[0], { c0: new THREE.Vector3(...onePoint(u)), outdoor: u }])); known.push(...taken);
    const NAME = Object.fromEntries(Object.entries(ownItems(this._data)).filter(([e]) => e.startsWith("light.")).map(([e, n]) => [n, e]));
    this._scen.updateMatrixWorld(true);
    const fam = {};
    for (const m of this._armMesh || []) (fam[m.name] ||= []).push(m);
    for (const [nameLabel, ms] of Object.entries(fam)) {
      const mt = /^armatur_(?:altan|svart)_(.+)$/.exec(nameLabel), ent = fixtureLamp(nameLabel, NAME) || (mt && "light." + mt[1]);
      let bestOf = ent && (this._lampM.get(ent) || taken.get(ent));
      if (!bestOf) {
        const box = new THREE.Box3(); for (const m of ms) box.union(new THREE.Box3().setFromObject(m));
        const c = box.getCenter(new THREE.Vector3());
        let bd = 0.9;
        const nearest = (list) => { for (const [, L] of list) { const d = Math.hypot(c.x - L.c0.x, c.z - L.c0.z); if (d < bd) { bd = d; bestOf = L; } } };
        nearest(known);
        // A sheen is where the light lands, in front of the lamp and not where the lamp hangs: an up and down light without a lamp of its own is looked for further away.
        if (!bestOf && /^armatur_uppner_/.test(nameLabel)) { bd = 2; nearest(known.filter(([, L]) => L.outdoor?.style === "sheen")); }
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
    for (const e of [...knownOnes]) knownOnes.add(asLight(h, e));   // the same switch shown as a light too: one lamp, the drawn one
    this._lampInit();
    /* A room that is counted with a group of lamps already has every lamp in the group, also when one of them is an item in the plan. */
    const inGroup = new Set(), member = (e) => { for (const x of h.states[e]?.attributes?.entity_id || []) if (!inGroup.has(x)) { inGroup.add(x); member(x); } };
    for (const g of d.roomGroups) g.light.forEach(member);
    for (const [e, L] of this._lampFm) {
      if (inGroup.has(e)) continue;
      if (!e.startsWith("light.") && !(L.item && givesLight(L.item.type, e))) continue;   // a linked bin, grill, car or lock is no lamp in the room
      const q = h.entities[e], a = q && (q.area_id || (q.device_id && h.devices && h.devices[q.device_id] && h.devices[q.device_id].area_id)), r = (d.regions || {})[a] || (roomOfItem(d, { x: L.c0.x, z: L.c0.z, y: L.item.y ?? L.c0.y }) || {}).id;   // a lamp on the porch under a balcony is not a lamp of the balcony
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
    const [rPos, rChoice] = await Promise.all([this._readOut("sg_lampor_pos").catch(() => null), this._readOut("sg_lampmodell").catch(() => undefined), loadNames(h)]);
    if (this._scen !== scene || this._newerList !== freshOnes) return;
    const pos = rPos || {};
    this._lampModChoice = rChoice === undefined ? this._lampModChoice || {} : theRight(rChoice, validLampModel);
    if (freshOnes.some((n) => feelAgain(n.dev, n.nameLabel, this._lampModChoice[n.id]).level !== "known")) await loadShapes();
    if (this._scen !== scene || this._newerList !== freshOnes) return;
    const Z = d.zigbee, auto = this._zbAuto(freshOnes.filter((n) => Z.zone[n.area]).map((n) => ({ id: n.id, area: n.area })));
    const garden = new Set(d.outdoorAreas || []), outdoor = new Set([...(Z.outdoor || []), ...garden]);
    const colour = new THREE.Color((d.material.lampItem || { c: "#f4eccb" }).c);
    let rad = 0;
    for (const n of freshOnes) {
      let x, z;
      const a = auto[n.id];
      if (a) { [x, z] = this._zbToM(a); } else [x, z] = waitingPlace(d.room, rad++);
      const own = (d.room || []).find((r) => r.id === (d.regions || {})[n.area]), ry = a ? (own && own.y) || 0 : 0, ceil = ceilOf(d, a && own);
      const isOutdoor = outdoor.has(n.area), at = readPos(pos[n.id]) || {}, saved = at.modeKey || (Number.isFinite(at.h) ? "own" : null), modelRef = feelAgain(n.dev, n.nameLabel, this._lampModChoice[n.id], saved);
      const m = new THREE.MeshLambertMaterial({ color: colour, emissive: 0x000000, side: THREE.DoubleSide }); this._allMat.push(m);
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); mesh.name = "lampa_" + n.id.split(".")[1]; mesh.castShadow = false;
      const p = pos[n.id], start = [x, z];
      if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) { x = p[0]; z = p[1]; }
      const g0 = groundUnder(d, x, z), height = heightFor(modelRef.fam, modelRef.measure, { outdoor: isOutdoor, roof: ceil }) + (isOutdoor ? g0 : 0);
      mesh.position.set(x, 0, z);
      this._scen.add(mesh);
      const L = { ent: n.id, nameLabel: mesh.name, meshes: [mesh], c0: new THREE.Vector3(0, height + ry, 0), mark: null, fresh: true, dev: n.dev, lampName: n.nameLabel, saved, start, isOutdoor, ry, g0, floor: ry, storey0: (a && own && own.storey) || 0, ceil, waits: !a && !p, garden: garden.has(n.area) };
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
      if (!p) { if (!L.outdoor && L.modeKey === "auto") this._lampAssign(ent, ...(L.start || [L.c0.x, L.c0.z])); continue; }
      if (!L.outdoor) Object.assign(L, { modeKey: (p.modeKey !== "opening" && p.modeKey) || L.ground.modeKey, h: Number.isFinite(p.h) ? p.h : L.h, turnedOn: p.turnedOn || null, seenH: null });
      this._lampAssign(ent, p.x, p.z);
      if (L.missing) this._lampSesOver.push(ent);
    }
    this._lampDone = true; this._slingFollow(); this._lampTracking((m) => m.read(this));
    const n = this._lampSesOver.length;
    if (n && this.isAdmin()) {
      this._message(say(n === 1 ? "A lamp needs review. The surface it was on no longer exists ({a}). Choose Design → Move lights." : "{n} lamps need review. The surface they were on no longer exists ({a}). Choose Design → Move lights.", { n, a: this._lampSesOver.map((e) => this._name(e)).slice(0, 3).join(", ") + (n > 3 ? " …" : "") }));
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
    if (!L.outdoor) { this._lampGround(L); this._lampRoom(L, x, z); const y = this._lampY(L, x, z); if (y != null) dy = y - L.c0.y; }
    else if (slopes(this._data) && L.outdoor.p && !L.form) dy = groundRise(this._data, x, z) - groundRise(this._data, L.c0.x, L.c0.z);
    for (const m of L.meshes) { m.position.x = dx; m.position.y = dy; m.position.z = dz; }
    for (const a of L.arm || []) { if (a.far) continue; a.m.position.x = a.x0 + dx; a.m.position.y = (a.y0 || 0) + dy; a.m.position.z = a.z0 + dz; }
    for (const s of L.sheen || []) s.position.set(dx, s.isPoints || s.isGroup ? dy : s.position.y, dz);
    if (L.spot) spotAssign(L, x, z, L.outdoor && slopes(this._data) ? dy : 0);
    this._glowMoved((L.spot && L.spot.ent) || ent);
    if (L.mark) { if (L.spot) L.mark.position.set(x, L.c0.y + dy, z); else this._lampGroundPlace(L); }
  }


  /* The room a lamp is in now: L.at = { floor, ceil }, L.storey its floor. A height that comes from outside (saved, typed in, undone) says which floor and is kept as it is.
     A lamp that is moved stays on its floor, and one that waits for a place comes to the floor that is shown; it keeps its distance to the ceiling it hangs from, or to the floor when it is on a wall. */
  _lampRoom(L, x, z) {
    const rooms = this._data.room, was = L.at || this._lampBase(L), same = Number.isFinite(L.h) && L.h === L.seenH;
    if (L.waits && this._storey != null) L.storey = this._storey;
    else if (L.storey == null || !same) { const q = roomAt(rooms, x, z, { y: Number.isFinite(L.h) ? L.h : L.c0.y, hangs: L.modeKey !== "floor" }); L.storey = q ? q.storey || 0 : L.storey ?? was.storey; }
    const r = roomAt(rooms, x, z, { storey: L.storey }); if (!r) return;
    L.at = { floor: r.y || 0, ceil: ceilOf(this._data, r), storey: r.storey || 0 };
    if (same && L.modeKey === "roof") L.h += L.at.floor + L.at.ceil - was.floor - was.ceil;
    else if (same && (L.modeKey === "wall" || L.modeKey === "own")) L.h += L.at.floor - was.floor;
  }
  /* The room a lamp was made in: its area's, else the one its drawn place is in. */
  _lampBase(L) {
    if (L.ceil) return { floor: L.floor || 0, ceil: L.ceil, storey: L.storey0 || 0 };
    const r = roomAt(this._data.room, L.c0.x, L.c0.z, { y: L.c0.y, hangs: true }); return { floor: (r && r.y) || 0, ceil: ceilOf(this._data, r), storey: (r && r.storey) || 0 };
  }
  _lampFloor(L) { return (L.at ? L.at.floor : L.floor) || 0; }
  _lampOnStorey(L) { return this._storey == null || !!L.outdoor || !!L.waits || (L.storey ?? this._lampBase(L).storey) === this._storey; }

  _lampGround(L) {
    if (L.ground || L.outdoor) return;
    L.at = this._lampBase(L); L.storey = L.at.storey;
    const s = this._scen && !L.start ? surfaceUnder(this, L.c0.x, L.c0.z, { without: this._lampCustom(L), ...this._lampFrom(L) }) : null, roof = this._lampCeil(L);   // a lamp from Home Assistant has no x and z of its own in c0: that point is just the middle of the plot
    let peak = L.ymax0;
    for (const a of L.arm || []) { const g = a.m.geometry; if (!g.boundingBox) g.computeBoundingBox(); peak = Math.max(peak, g.boundingBox.max.y + (a.m.position.y - (a.y0 || 0))); }


    const modeKey = peak >= roof - 0.3 ? "roof" : s && s.y <= L.ymin0 + 0.12 && s.y >= L.ymin0 - 0.25 ? "auto" : L.ymin0 < 0.1 ? "floor" : "own";
    L.ground = { modeKey, h: L.c0.y };
    if (L.modeKey == null) Object.assign(L, { modeKey, h: L.c0.y, turnedOn: modeKey === "auto" && s ? s.turnedOn : null, seenH: L.c0.y });
  }
  // The ceiling over a lamp, counted from the same zero as the lamp's own height, and where to look down from to find what is under it: its own storey.
  _lampCeil(L) { const b = L.at || this._lampBase(L); return b.floor + b.ceil; }
  _lampFrom(L) { return { from: this._lampCeil(L) - 0.05 }; }
  _lampCustom(L) { return [...L.meshes, ...(L.arm || []).map((a) => a.m)]; }

  _lampY(L, x, z) { const y = this._lampY0(L, x, z); L.seenH = L.h; return y; }
  _lampY0(L, x, z) {
    const foot = L.c0.y - L.ymin0;
    if (L.modeKey === "auto" || L.modeKey === "floor") {
      const s = surfaceUnder(this, x, z, { without: this._lampCustom(L), floor: L.modeKey === "floor", ...this._lampFrom(L) });
      if (s) { L.missing = false; L.surface = s.y; if (L.modeKey === "auto") L.turnedOn = s.turnedOn; L.h = s.y + foot; return L.h; }
      const gy = groundFallback(this, x, z, L.ymin0, L.c0);
      if (gy != null) { L.missing = false; L.surface = gy; if (L.modeKey === "auto") L.turnedOn = "mark_tomt"; L.h = gy + foot; return L.h; }
      if (L.modeKey === "floor") { L.surface = this._lampFloor(L) + 0.04; L.h = L.surface + foot; return L.h; }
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
      return r ? say("the windowsill in {a}", { a: r.nameLabel }) : this._itemsName(n);
    };
    const up = (v) => (Number.isFinite(v) ? v - this._lampFloor(L) : v);   // people measure from the floor they stand on
    return placeText({ modeKey: L.modeKey, h: up(L.h), turnedOn: L.turnedOn, surface: up(L.surface), missing: L.missing }, nameLabel) || "Not decided yet – drag the light to where it is";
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
      L.mark.scale.setScalar(Math.max(narrow ? 26 : 30, 0.5 * perM) * (ent === this._lampSelected ? 1.35 : 1) / perM * (this._lampOnStorey(L) ? 1 : 1e-6));   // a lamp on another floor than the one shown has no mark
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
      if (!L.mark || this._isHidden("lamp", ent) || !this._lampOnStorey(L)) continue;
      v.copy(L.mark.position).project(this._cam);
      if (v.z > 1) continue;
      const a = Math.hypot(((v.x + 1) / 2) * r.width - x, ((1 - v.y) / 2) * r.height - y);
      if (a <= 24 && a < spacing) { spacing = a; bestOf = ent; }
    }
    if (!bestOf) for (const [ent, L] of this._lampM) {
      if (!L.mark || this._isHidden("lamp", ent) || !this._lampOnStorey(L)) continue;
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
      ${L.follow ? '<p class="sam">The lamp follows the plant it lights. Move the plant and the lamp follows.</p>' : this._finHtml("lamp", ent, "Move the light", 'data-act="lflytt"', `${say("Drag the light to the right place, or use the arrows and the measurements.")} ${say(L.outdoor ? L.spot || L.simple ? "The height does not change." : "Height, length and angle are under Change the shape." : "The height follows the mounting.")}`)}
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
      const det = so.closest("details"), run = () => { if (!det.open || so.dataset.pa) return; so.dataset.pa = "1"; tryAgain("lamp-search", (x) => import("./lamp-search.js" + x), { forever: true, alive: () => det.isConnected, say: () => { so.querySelector(".lstat").textContent = say("Fetching the model list …"); } }).then((m) => m.searchConnect(det, () => {}), () => {}); loadCatalog().then(() => this._lampModSource(ent, det)); };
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
  /** What a row of lamps outdoors is called: it has the light of one lamp, but it is no wall lantern. */
  _lightKind(L, d) {
    const u = L.outdoor; if (!u || !u.p || u.p.length < 3) return d.nameLabel;
    const fam = (L.newL || L).modelRef?.fam; return FAMILIES[fam]?.line && fam !== "lightString" ? FAMILIES[fam].nameLabel : fam ? "Light string" : /list|strip/i.test(u.style) ? "LED strip" : u.style === "point" ? "Ground lights" : "Light string";
  }
  _lightRowHtml(ent, L) {
    if (!(this.getAttribute && this.getAttribute("data-design") === "2")) return "";
    const d = lightData(ent, this._lightTypeFor(ent, L), this._lightOwn);
    return `<div class="vx lljus" role="group" aria-label="Light from the lamp"><dl><dt>Light</dt><dd class="lljus-v" aria-live="polite">${esc(lightText(d))}</dd></dl>
      <div class="lljus-k" style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="alla" data-act="lljus" data-d="-1" style="flex:1 1 0;width:auto;margin:0" aria-label="Dimmer: lower lumen">Dimmer</button><button type="button" class="alla" data-act="lljus" data-d="1" style="flex:1 1 0;width:auto;margin:0" aria-label="Brighter: higher lumen">Brighter</button></div>
      ${d.estimated ? `<p class="ovs">${esc(say("Estimated for this kind of lamp: {a}. If the lumen is on the packaging you can step to it.", { a: say(this._lightKind(L, d)).replace(/^\p{Lu}(?!\p{Lu})/u, (c) => c.toLowerCase()) }))}</p>` : `<button type="button" class="alla" data-act="lljus" data-d="0">Restore the estimate</button>`}</div>${this._spotAimDirHtml(ent)}`;
  }


  _spotFor(ent) {
    const u = (this._outdoor || []).find((x) => x.ent.includes(ent));
    if (!u || !STRONG_OUTDOOR.has(u.style) || !u.p || !u.p.length || u.p.length > 2) return null;
    return u.style === "sheen" && u.pts.children.length === 1 ? null : u;
  }
  _spotGrad(u) {
    const to = u.item ? null : this._lfL?.aimOf(this, u.ent[0]); if (to != null) return { g: ((180 - to) % 360 + 360) % 360, own: true };   // it looks at the plant it stands by
    if (u.item) return { g: (((180 - (u.item.item.aimDir || 0)) % 360) + 360) % 360, own: false };   // the light goes where the model points
    const e = this._lightOwn && this._lightOwn[u.ent[0]], r = e ? +e.aimDir : NaN;
    if (Number.isFinite(r)) return { g: ((r % 360) + 360) % 360, own: true };
    const q = u.p[0], [mx, mz] = middle(this._data), dx = q[0] + u.pts.position.x - mx, dz = q[2] + u.pts.position.z - mz;
    return { g: (Math.round(Math.atan2(dx, -dz) * 180 / Math.PI / 5) * 5 + 360) % 360, own: false };
  }
  _spotAimDirHtml(ent) {
    const u = this._spotFor(ent); if (!u) return "";
    const r = this._spotGrad(u), txt = spotAimDirText(r);
    return `<div class="vx lrikt" role="group" aria-label="Spotlight direction"><dl><dt>Direction</dt><dd class="lrikt-v" aria-live="polite">${esc(txt)}</dd></dl>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="alla" data-act="lrikt" data-d="-15" style="flex:1 1 0;width:auto;margin:0" aria-label="Turn the spotlight 15 degrees anticlockwise">↺ 15°</button><button type="button" class="alla" data-act="lrikt" data-d="15" style="flex:1 1 0;width:auto;margin:0" aria-label="Turn the spotlight 15 degrees clockwise">↻ 15°</button></div>
      ${r.own ? `<button type="button" class="alla" data-act="lrikt" data-d="0">Restore the direction</button>` : `<p class="ovs">Assumed: out from the house. Rotate until the light points where the lamp shines.</p>`}</div>`;
  }
  async _lampAimDirStep(d) {
    const ent = this._lampSelected, u = ent && this._spotFor(ent);
    if (!u) return;
    const key = u.ent[0], dd = +d, g = dd ? ((this._spotGrad(u).g + dd) % 360 + 360) % 360 : null;
    const assign = (r) => { const n = { ...(r[key] || {}) }; if (g == null) delete n.aimDir; else n.aimDir = g; if (Object.keys(n).length) r[key] = n; else delete r[key]; };
    this._lfL?.unaim(this, key); this._lightOwn = { ...(this._lightOwn || {}) }; assign(this._lightOwn);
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
    const to = this._lampM && this._lampM.get(L.ent) === L ? this._lfL?.aimOf(this, L.ent) : null; mesh.rotation.y = to != null ? (to * Math.PI) / 180 : v && Number.isFinite(v.aimDir) ? (v.aimDir * Math.PI) / 180 : 0;
    Object.assign(L, { modelRef, ymin0: geo.boundingBox.min.y, ymax0: geo.boundingBox.max.y });
  }

  _lampModText(M) {
    const text = esc(say(M.text)); if (M.source) return `${text}. ${sourceHtml(M.source)}${M.level === "series" || M.level === "guess" ? " " + esc(say("If it is wrong: search for the model below or pick the shape closest to the lamp.")) : ""}`;
    return M.level === "guess" ? `${text}. ${esc(say(/gissas/.test(M.text) ? "Pick the shape that looks most like the lamp." : "The shape is guessed from the name – pick the one that looks most like the lamp."))}` : text;
  }
  /* The name and the source are in the whole catalogue, which is fetched when the details are opened. The shape is already right. */
  _lampModSource(ent, box) {
    const L = this._newerL && this._newerL[ent], p = box.isConnected && box.querySelector(".lmtext"); if (!L || !p) return;
    const { text, source } = feelAgain(L.dev, L.lampName, (this._lampModChoice || {})[ent], L.saved);
    Object.assign(L.modelRef, { text, source }); p.innerHTML = this._lampModText(L.modelRef);
  }

  _lampModHtml(L) {
    const M = L.modelRef, F = FAMILIES[M.fam], level = { known: "known model", series: "likely shape", guess: "shape unknown", selected: "chosen by you" }[M.level];
    const nr = ((this._lampModChoice || {})[L.ent] || {}).nr, len = F.line ? Math.round((M.measure.len || F.len) * 100) / 100 : null;
    const isOutdoorF = (f) => f.var === "mark" || /^Ute/.test(f.nameLabel), alla = Object.entries(FAMILIES);
    const indoor = ["Inside", alla.filter(([, f]) => !isOutdoorF(f))], outdoor = ["Outside", alla.filter(([, f]) => isOutdoorF(f))], groups = L.isOutdoor ? [outdoor, indoor] : [indoor, outdoor];
    return `<details class="lage lmod"${M.level === "guess" || this._lmOpen ? " open" : ""}><summary>${esc(say("Shape: {a} ({b})", { a: say(F.nameLabel), b: say(level) }))}</summary>
      <p class="hj lmtext">${this._lampModText(M)}</p>
      ${searchHtml()}
      ${groups.map(([rub, l]) => `<p class="hj lmrub" id="lmrub-${rub}">${rub}</p><div class="lagen" role="group" aria-labelledby="lmrub-${rub}">${l.map(([k, f]) =>
        `<button type="button" class="lmbild" data-act="lmfam" data-f="${k}" aria-pressed="${M.fam === k}">${formImage(k, null, 40)}${esc(f.nameLabel)}</button>`).join("")}</div>`).join("")}
      ${M.level === "selected" || nr ? `<button type="button" class="alla" data-act="lmfam" data-f="">${esc(nr ? say("Back to the suggested shape") : say("Back to the suggested shape ({a})", { a: say(FAMILIES[M.suggested].nameLabel) }))}</button>` : ""}
      ${F.line ? `<div class="lhojd"><label>Length (m)<input type="number" inputmode="decimal" min="0.1" max="50" step="0.1" value="${len}" data-lmlangd></label>
        <button type="button" data-act="lmlangd">Set length</button></div>` : ""}
</details>`;
  }

  _lampModBuild(ent, v, newForm) {
    const L = this._newerL[ent], modelRef = feelAgain(L.dev, L.lampName, v, L.saved);
    this._lampModChoice[ent] = v;
    if (newForm) {
      L.c0.y = heightFor(modelRef.fam, modelRef.measure, { outdoor: L.isOutdoor, roof: L.ceil || ceilOf(this._data) }) + (L.isOutdoor ? L.g0 : 0) + L.ry;
      Object.assign(L, { ground: null, modeKey: null, h: undefined, turnedOn: null, at: null, storey: null });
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
    this._lampModBuild(ent, v, feelAgain(L.dev, L.lampName, v, L.saved).fam !== fam);
    this._lampGround(L);
    try { await this._lampModWrite(ent, v); return true; } catch (e) { return false; }
  }

  _lampTurn(ent, degrees) {
    const L = this._newerL && this._newerL[ent]; if (!L) return;
    this._undoStep("lamp", ent, "Rotated");
    const v = { ...this._lampModChoice[ent] }, to = this._lfL?.aimOf(this, ent); this._lfL?.unaim(this, ent); v.aimDir = (((to ?? v.aimDir ?? 0) + degrees) % 360 + 360) % 360; if (!v.aimDir) delete v.aimDir;
    const p = L.meshes[0].position, x = L.c0.x + p.x, z = L.c0.z + p.z;
    this._lampModBuild(ent, v, false); this._lampAssign(ent, x, z); this._drawNow();
    (this._lampModError ||= new Set()).add(ent);
    this._finSaid(say("Rotated: {a}°.", { a: v.aimDir || 0 }));
    const run = async () => { let t = say("Saved: {a}°.", { a: v.aimDir || 0 }); try { await this._lampModWrite(ent, v); } catch (e) { t = "Could not save. Try again."; } if (this._lampSelected === ent) this._finSaid(t); };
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
      if (!(x >= 0.1 && x <= 50)) { const s = sam(); if (s) s.textContent = "Enter a length between 0.1 and 50 metres."; return; }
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
    const height = L.modeKey !== "auto" && L.modeKey !== "floor", cm = Number.isFinite(L.h) ? Math.round((L.h - this._lampFloor(L)) * 100) : "";
    modeStyle(this.shadowRoot);
    return `<details class="lage"${L.missing ? " open" : ""}><summary>${say("Position: {a}", { a: esc(say(MODES[L.modeKey] || MODES.auto)) })}</summary>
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
    L.modeKey = modeKey; if (modeKey === "roof") L.h = this._lampCeil(L) - (L.ymax0 - L.c0.y) - 0.02;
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
    L.h = this._lampFloor(L) + v / 100;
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
      if (L.ground) Object.assign(L, { modeKey: L.ground.modeKey, h: L.ground.h, turnedOn: null, missing: false, seenH: null });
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
    // a room that is lit with a group has the light of every lamp in the group: a lamp in that room that is an item gives no light of its own then, just like the lamps the house draws
    const grouped = this._room.map((r) => { const all = new Set(), add = (e) => { for (const x of this._hass?.states?.[e]?.attributes?.entity_id || []) if (!all.has(x)) { all.add(x); add(x); } }; for (const e of r.light) add(e); return all; });
    for (const [ent, L] of [...this._lampM, ...this._lampFm]) {
      if (L.waits || L.row || L.taken || (L.outdoor && (L.outdoor.inside || alongLine(L.outdoor) || onePoint(L.outdoor)))) continue;   // what is outdoors gets its light in _lampLight, also when a room has the same lamp. A strip with corners in a room shines along its line, see _lightPoints
      const S = L.fm ? L.stretch : segment(L.meshes[0]), only = L.fm ? !indoor.has(ent) && !!grouped[this._data.room.indexOf(L.room)]?.has(ent) : !indoor.has(ent);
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
    return { ent, L, roof, halo, pool, only, under: endAtRoof(this, halo) };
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
    this._roomMask = null;
    if (this._data?.drawn && P.point.length) import("./room-light-mask.js").then(({ install }) => {
      if (this._scen !== scen) return;
      install(this, scen);
      if (this._roomMask) { this._apply(); this._drawNow(); }
    }).catch(e => console.error("Windowlit room light", e));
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

  /** Garden spotlights light the tree they stand by (tree-light.js, fetched when the first one is lit). */
  _treeLit(st, night) {
    const f = (e) => { const c = this._on(e) && !this._isHidden("lamp", e) ? lampColor(st, [e]) : null; return c && { colour: new THREE.Color().setHex(toHex(c.c)), br: c.br }; };
    if (this._treeLight) { this._treeLight.update(night, f); return; }
    if (this._treeLightP || !(this._lampFm || []).some(([e, L]) => L.item && /^(lm_outdoorSpot|groundSpotlight)$/.test(L.item.type) && this._on(e)) && !(this._outdoor || []).some((u) => u.follow && this._on(u.ent[0])) && !Object.entries(this._followPlant || {}).some(([e, f]) => f && "a" in f && this._on(e.split("#")[0]))) return;
    this._treeLightP = import("./tree-light.js").then((m) => { this._treeLight = new m.TreeLight(this); if (this._scen) { this._apply(); this._drawNow(); } }).catch((e) => { this._treeLightP = null; console.error("sg-hus-3d: the light in the trees", e); });
  }
  /** The floor whose lamps light the picture: the one that is shown from inside. null = all of them, from outside, with the floors apart and on a walk. */
  _lightStorey() {
    if (this._gaOn) return null;
    if (this._storey != null) return this._storey;
    const S = this._storeys, apart = S && S.apart; if (!S || this._displayMode !== 1 || (apart && !apart.storeyOnly)) return null;
    return (this._data.room || []).some((r) => (r.storey || 0) > 0) ? groundStorey(this._data) : null;   // the floors above lie with the roof
  }
  /** Does the light of q belong to floor i? No light goes through the floor between them. */
  _lightsStorey(q, i) {
    if (i == null || q.outdoor || (q.L && (q.L.outdoor || q.L.waits))) return true;
    if (q.L && q.sourceRoom) return (q.sourceRoom.storey || 0) === i;   // it hangs in an opening between two floors
    if (q.L) return (q.L.storey ?? this._lampBase(q.L).storey) === i;
    if (q.room) return (q.storey || 0) === i;
    const r = roomAt(this._data.room, q.pos.x, q.pos.z, { y: q.pos.y, hangs: true }); return !r || (r.storey || 0) === i;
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
      const out = !!G.L.out, g0 = out ? groundAt(this._data, x, z) : this._lampFloor(G.L), small = y - g0 < 0.7, table = !G.roof && !!G.L.item && G.L.item.y - g0 > 0.2 && G.L.item.y - g0 < 1.2 && y - G.L.item.y < 0.6;   // close to what it stands on
      const wall = !G.roof && !small && !table && byWall(this._roomAt && this._roomAt(x, z, y, true), x, z);
      G.halo.position.set(x, y, z); if (G.halo.visible) G.under(out ? G.halo.position : null);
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
      if (!G.only && G.roof && !out && S?.length) {
        const angle = G.L.meshes[0].rotation.y, c = Math.cos(angle), s = Math.sin(angle);
        G.strip = alongStrips(S, 0, Math.min(y, g0 + Math.max(2.3, ((G.L.at || G.L).ceil || 0) - 0.1)) - 0.2, 0)
          .map(([a,h,b]) => [x + a*c + b*s, h, z + b*c - a*s]);
        G.sides = stripSides(S, x, z, angle);
      } else G.strip = null;
      if (!G.only) known.push({ ...(G.strip ? { strip: G.strip, sides: G.sides } : {}), ...(S && S.length > 1 && y - g0 < 0.3 ? { line: alongStrips(S, x, y, z) } : {}), ent: G.ent, L: G.L, b: lightB(st, [G.ent]), floor: g0, pos: new THREE.Vector3(x, Math.min(y, g0 + Math.max(2.3, ((G.L.at || G.L).ceil || 0) - 0.1)) - (G.roof ? 0.2 : 0), z), colour: eyeWhite(colour.clone(), st[G.ent]), br: f.br, roof: G.roof && !out, small, table, wall, ...(out ? { outdoor: true, low: small, part: small ? 0.2 : 1, ...(TYPES[G.L.item.type]?.edge ? { aim: [Math.sin((G.L.item.aimDir || 0) * Math.PI / 180), Math.cos((G.L.item.aimDir || 0) * Math.PI / 180)] } : {}) } : {}), w: (G.roof ? 3 : small ? 0.4 : 1.2) * f.br });
    }

    for (const r of unique || []) {
      const lit = r.light.filter((e) => this._on(e) && !(this._lampM && (this._lampM.has(e) || this._lampFm.some(([q]) => q === e)))); if (!lit.length) continue;
      const [x1, z1, x2, z2] = r.box;
      known.push({ b: r.strength * r.strength, pos: new THREE.Vector3((x1 + x2) / 2, (r.y || 0) + 1.9, (z1 + z2) / 2), colour: eyeWhite(new THREE.Color(r.colour), ...r.light.map((e) => st[e])), br: r.strength, roof: true, small: false, w: 2.5 * r.strength, room: true, sourceRoom: r, storey: r.storey || 0, lit, flow: Math.min(4, lit.reduce((sum, e) => sum + (lightB(st, [e]) || 0), 0)) });   // flow = every lamp that is lit, for the light level map; b is how the picture shows them together
    }


    const night = this._night || 0, v = new THREE.Vector3();
    const covered = this._upDownwardLight(st, known, night, colour);
    this._treeLit(st, night);
    for (let i = known.length; i--;) { const { ent, L } = known[i]; if (L && (covered.has(L) || (!L.fm && covered.has(ent)))) known.splice(i, 1); }   // one lamp, one light: up and down is all it gives
    hangInOpening(this, known);
    shareRoom(known, (q) => (q.L && q.sourceRoom) || this._roomAt && this._roomAt(q.pos.x, q.pos.z, q.pos.y, true));
    for (const u of this._outdoor || []) {
      const e = u.ent[0];
      // a fixture that hangs further away lights the wall only: the porch in front of it keeps the light it had, without the spot on the ground
      if (u.item && covered.has(u.item)) { u.fixture = true; continue; }
      if (u.ent.some((x) => covered.has(x))) { u.fixture = true; if (u.style !== "sheen" || !u.ent.some((x) => this._lampM.get(x)?.arm?.some((q) => q.far))) continue; }

      const sheen = u.style === "sheen" && u.pts.children.length === 1;
      if (!sheen && (!u.p || u.p.length > 2 || !STRONG_OUTDOOR.has(u.style) && u.p.length > 1) || this._isHidden("lamp", e)) continue;
      const f = lampColor(st, u.ent, u.std); if (!f) continue;
      const br = 0.15 + 0.85 * f.br, force = !sheen && STRONG_OUTDOOR.has(u.style), low = !sheen && !force && (u.item ? u.item.c0.y : u.p[0][1]) < 0.7;   // on the ground, close to steps and railings
      this._outdoorAt(u, v);
      const rg = force ? this._spotGrad(u).g * Math.PI / 180 : 0;
      const aimDir = force ? new THREE.Vector3(Math.sin(rg) * 0.6, -0.8, -Math.cos(rg) * 0.6) : null;
      known.push({ ent: e, b: lightB(st, u.ent), style: u.style, pos: v.clone(), spotAimDir: aimDir, colour: colour.setHex(toHex(f.c)).clone(), br, roof: false, small: false, outdoor: true, force, low, w: (force ? 2 : 1.2) * br * (0.2 + 0.8 * night) });
    }
    this._lightOver = openings(this) && [...known];   // also those of a floor that is not shown: their light comes through the opening
    const storey = this._lightStorey(); if (storey != null) for (let i = known.length; i--;) if (!this._lightsStorey(known[i], storey)) known.splice(i, 1);
    const near = this._gaNear || (this._lightFord ? this._lightFord.near() : null);
    const under = this._lightFord ? this._lightFord.underRoof() : null, w = (q) => (under && under(q) ? 0.1 * q.w : q.w);
    const weight = (q) => (near ? w(q) / (1 + q.pos.distanceToSquared(near) / 9) : w(q));
    known.sort((a, b) => weight(b) - weight(a));
    const lm = this.getAttribute && this.getAttribute("data-design") === "2";
    if (lm && this._lightOwnP === undefined && this._readOut) this._lightOwnP = this._readOut("sg_lamp_ljus").then((v) => { this._lightOwn = theRight(v, validLampLight); }).catch(() => { this._lightOwn = {}; });
    if (lm && this._lightFord) {
      const inside = this._gaNear ? 0.7 : 1;   // on a walk you stand close to the walls, and the eye is used to the light of the room
      const goal = (k, spot) => {
        const type = lightType(k), d = lightData(k.ent, type, this._lightOwn, 1), fa = k.b != null ? lightFactor(d.lm, k.b) : k.br;
        k.light = d;
        if (spot) return { I: REF_INTENSITY * fa * concentration(d.angle) * (k.outdoor && !k.upDown ? 0.3 + 0.7 * night : 1) * (k.upDown ? 0.6 : 1), dist: k.upDown ? 5 : 12, angle: d.angle };
        const mont = montF(k, type);
        if (k.outdoor) return { I: REF_INTENSITY * fa * mont * (k.low ? 0.3 : 1) * (0.3 + 0.7 * night), dist: k.force ? 10 : 5.5 };
        return { I: REF_INTENSITY * fa * mont * inside * (k.share || 1) * (k.small ? 0.35 : k.table ? 0.1 : k.wall ? 0.25 : 1), dist: k.room ? 6 : k.roof ? 7.5 : k.small ? 1.2 : 3.5 };
      };
      const baked = this._bakedLight(st, known, inside), rest = baked.size ? known.filter((q) => !baked.has(q)) : known;   // worked out beforehand: no point light, no pool, no sheen
      const hood = this._ultra ? this._ultra.chooseMain(rest.filter(q => !q.strip)) : null;

      const sheen = this._vsk ||= new WallSheen(this);
      const candidates = rest.filter(q=>q!==hood && !q.line && !(q.outdoor && q.small) && !sheen.useMap(q));   // small lamps on the ground light it in the map, all of a row alike
      this._lightWith = this._lightFord.distribute(candidates, weight, goal);
      if (this._ultra) { this._ultra.assign(hood, hood ? goal(hood, false) : null); if (hood) this._lightWith.add(hood); this._ultra.pylons(known, night); }
      for (const k of this._lightWith) if (k.pylon && this._spot.some((s) => s.position.distanceToSquared(k.spotPos) < 1e-4)) k.pylon.material.color.multiplyScalar(0.5);
      if (this._renderer) this._renderer.toneMappingExposure = exposure(night) * lift.expo;
      this._lightMap(st, rest, night); this._lightKnown = known;
      return;
    }
    this._lightWith = null;
    this._point.forEach((pl, i) => {
      const k = known[i];
      if (!k) { pl.intensity = 0; return; }
      pl.position.copy(k.pos); pl.color.copy(k.colour); pl.decay = lampDecay(k, this._data); this._roomMask?.(pl, k);
      if (lm && k.b != null) {
        const type = lightType(k), d = lightData(k.ent, type, this._lightOwn, 1), fa = lightFactor(d.lm, k.b);
        const mont = montF(k, type);
        k.light = d;
        if (k.outdoor) { pl.distance = k.force ? 10 : 5.5; pl.intensity = REF_INTENSITY * fa * mont * (k.low ? 0.3 : 1) * (0.3 + 0.7 * night); return; }
        pl.distance = k.room ? 6 : k.roof ? 7.5 : k.small ? 1.2 : 3.5;
        pl.intensity = REF_INTENSITY * fa * mont * (k.share || 1) * (k.small ? 0.35 : k.wall ? 0.25 : 1);
        return;
      }
      if (k.outdoor) { pl.distance = k.force ? 10 : 5.5; pl.intensity = (k.force ? 6 : 2.2) * (k.part || 1) * Math.PI * k.br * (0.3 + 0.7 * night); return; }
      pl.distance = k.room ? 6 : k.roof ? 7.5 : 3.5;
      pl.intensity = (k.room ? 3 : k.roof ? 4.2 : k.small ? 0.5 : 1.6) * (k.part || 1) * Math.PI * (0.35 + 0.65 * k.br);
    });
    if (lm) this._lightMap(st, known, night); else { if (this._ljk) this._ljk.hide(); this._ljkOther?.forEach((m) => m.hide()); if (this._vsk) this._vsk.hide(); }
  }


  /** The lamps that the worked-out light of a room stands for (baked-light.js), with the strength they have in candela. */
  _bakedLight(st, known, inside) {
    const b = this._real && this._real.baked; if (!b || !b.rooms.length) return new Set();
    const own = new Set(known.map((k) => k.ent)), rooms = [];
    for (const k of known) if (k.room && k.lit) {   // a room whose lamps hang nowhere of their own: its light group is taken apart, and counts only when the light of every lamp in it is there
      const all = k.lit.flatMap((e) => lampsOf(st, e));
      if (all.length && all.every((e) => b.knows(e))) rooms.push(k, ...all.filter((e) => !own.has(e)).map((ent) => ({ of: k, ent, b: lightB(st, [ent]), colour: eyeWhite(new THREE.Color().setHex(toHex(lampColor(st, [ent]).c)), st[ent]) })));
    }
    const lit = [...known.filter((k) => !k.room), ...rooms.filter((k) => k.of)].filter((k) => !k.outdoor && k.b != null).map((k) => {
      const type = lightType(k), d = lightData(k.ent, type, this._lightOwn, 1);
      return { k, ent: k.ent, colour: k.colour, pos: k.pos, I: REF_INTENSITY * lightFactor(d.lm, k.b) * montF(k, type) * inside * (k.share || 1) * (k.small || k.table ? 0.5 : 1) };
    });
    return new Set([...[...b.show(lit)].map((q) => q.k), ...rooms].filter((k) => !k.of));
  }

  _lightMap(st, every, night) {
    let known = every;
    for (const G of this._glowL || []) if (G.pool) G.pool.visible = false;
    this._wallSheenUpd(known, night);
    this._lightKnown = known; this._lightSt = st;
    if (this._lightLevel) this._lightLevel.modified();
    if (!this._ljk) {
      this._ljkP ||= import("./light-map.js").then((m) => { this._ljk = new m.LightMap(this); this._apply && this._apply(); }).catch((e) => console.error("sg-hus-3d: ljuskartan", e));
      return;
    }
    const including = this._lightWith || new Set(this._point.map((pl, i) => (pl.intensity > 0 ? known[i] : null)).filter(Boolean));
    const kept = this._gaOn && this._ljkFloor != null && onFloor(this, known, this._ljkFloor).some((k) => !k.outdoor) ? this._ljkFloor : null, floor = this._ljkFloor = kept ?? floorOfMost(known);   // on a walk the maps keep their floors when a lamp goes on or off
    const down = this._lightOver && !this._view2d && !(this._storeys?.apart && !this._storeys.apart.storeyOnly) ? lightDown(this, this._lightOver.filter((k) => !k.L || !this._isHidden("lamp", k.ent)), (l) => this._lightPoints(st, l, null)) : null;
    const rays = (on) => {
      const light = this._lightPoints(st, on, including);

      if (!this._view2d && this._lightShadow !== false) for (const l of this._lightPoints(st, on.filter((k) => !k.outdoor && (k.room || including.has(k))), null)) if ((l.region || l.rect) && (l.strip || on.some((k) => k.pos.x === l.p[0][0] && k.pos.z === l.p[0][2]))) light.push({ ...l, f: l.f * 2.2, spill: l.region || l.rect });
      return light;
    };
    const here = onFloor(this, known, floor);
    this._ljk.update(rays(here), storeyBoxes(this, floor), floor, night, down);
    this._otherFloors(this._gaOn && !this._view2d ? known.filter((k) => !k.outdoor && !here.includes(k)) : [], rays, night);
  }

  /** On a walk every floor counts, and the stairs show two of them at once: each of the other floors with a lit lamp has a light map of its own, counted by itself. A lamp that goes on counts its own floor again and no other. */
  _otherFloors(rest, rays, night) {
    const maps = this._ljkOther ||= new Map(), on = new Set();
    while (rest.length) {
      const floor = floorOfMost(rest), mine = onFloor(this, rest, floor); if (!mine.length) break;
      const key = floor.toFixed(2); on.add(key); if (!maps.has(key)) maps.set(key, new this._ljk.constructor(this));
      maps.get(key).update(rays(mine), storeyBoxes(this, floor), floor, night); rest = rest.filter((k) => !mine.includes(k));
    }
    for (const [key, m] of maps) if (!this._gaOn) { m.hide(); m.close(); maps.delete(key); } else if (!on.has(key)) m.hide();
  }




  _lightPoints(st, known, including) {
    const own = this._lightOwn, light = [];
    const iRoom = (x, z, y) => (roomAt(this._room, x, z, { y, hangs: true }) || {}).box || null;
    for (const k of known) {
      if (k.b == null || including && (k.room || including.has(k))) continue;
      if (k.upDown && k.spotAimDir && k.spotAimDir.y > 0) continue;
      const type = lightType(k), d = lightData(k.ent, type, own, k.line ? lineLength(k.line) : 1), f = lightFactor(d.lm, k.b) * montF(k, type);
      const q = k.upDown && k.spotPos ? k.spotPos : k.force && k.spotAimDir ? k.pos.clone().addScaledVector(k.spotAimDir, .75 * (k.pos.y - groundAt(this._data, k.pos.x, k.pos.z))) : k.pos;
      light.push({ ent: k.ent, ...(k.strip ? { strip: true } : {}), ...(k.aim ? { aim: k.aim } : {}), ...(k.region ? { region: k.region } : {}), p: k.strip || k.line || [[q.x, q.y, q.z]], f: k.line ? .8 * f : k.small || k.force ? .35 * f : f, rad: k.line ? 1.6 : k.small ? .9 : 0, c: [k.colour.r, k.colour.g, k.colour.b], outdoor: !!k.outdoor, rect: k.outdoor ? null : (k.L && k.sourceRoom?.box) || iRoom(k.pos.x, k.pos.z, k.pos.y),
        stream: d.lm * (k.flow ?? k.b), angle: d.angle, roof: !!(k.roof || k.room), type, estimated: d.estimated });
    }

    const colour = new THREE.Color();
    for (const u of this._outdoor || []) {
      if (!alongLine(u) || this._isHidden("lamp", u.ent[0])) continue;
      const fc = lampColor(st, u.ent, u.std), b = fc && lightB(st, u.ent); if (!fc || b == null) continue;
      const o = u.pts.position, P = u.p.map((q) => [q[0] + o.x, Math.max(q[1] + o.y, 0.1), q[2] + o.z]);
      let lengthM = 0; for (let i = 1; i < P.length; i++) lengthM += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]);
      const d = lightData(u.ent[0], "list", own, Math.min(lengthM, 30));
      colour.setHex(toHex(fc.c));
      light.push({ ent: u.ent[0], p: P.filter((_, i) => i % Math.max(1, Math.round(P.length / 120)) === 0), f: .5 * lightFactor(d.lm, b), c: [colour.r, colour.g, colour.b], outdoor: !u.inside, ...(!u.inside && !u.follow && /slinga|string/i.test(u.style || "") ? { string: true } : {}), rect: u.inside ? iRoom(P[P.length >> 1][0], P[P.length >> 1][2], P[P.length >> 1][1]) : null,
        stream: .5 * d.lm * b, angle: d.angle, roof: false, type: "list", estimated: d.estimated });
    }
    return light;
  }



  _wallSheenUpd(known, night) {
    const mats = [];
    for (const G of this._glowL || []) { mats.push(G.halo.material); if (G.pool) mats.push(G.pool.material); if (G.sheen) mats.push(G.sheen.mat); }
    for (const U of this._upDownward || []) for (const m of U.pylon) mats.push(m.material);
    for (const m of mats) if (m && !m.toneMapped) { m.toneMapped = true; if (m.blending === THREE.AdditiveBlending) m.defines = { ...m.defines, LIGHT_LAYER: 1 }; m.needsUpdate = true; }
    const including = this._lightWith || new Set((this._point || []).map((pl, i) => (pl.intensity > 0 ? known[i] : null)).filter(Boolean));
    const own = this._lightOwn, L = [], room = (this._room || []).map((r) => r.box).filter((b) => Array.isArray(b) && b.length === 4);
    for (const k of known) {
      if (k.room || k.roof || k.small || k.line || k.force || including.has(k) || k.b == null || !k.ent) continue;
      const type = lightType(k), d = lightData(k.ent, type, own), f = lightFactor(d.lm, k.b) * montF(k, type);
      L.push({ ent: k.ent, pos: k.pos, colour: k.colour, f, outdoor: !!k.outdoor, floor: k.floor, rect: k.outdoor ? null : (roomAt(this._room, k.pos.x, k.pos.z, { y: k.pos.y, hangs: true }) || {}).box || null, withoutMap: !!k.outdoor && room.some((b) => k.pos.x >= b[0] && k.pos.x <= b[2] && k.pos.z >= b[1] && k.pos.z <= b[3]) });
    }
    try { (this._vsk ||= new WallSheen(this)).update(L, night); } catch (e) { console.error("sg-hus-3d: wall glow", e); }
  }




  /** How far the light of a wall lamp gets up the wall: 1.1 m, or to the roof over it. Without that it shone on through the porch and out on the roof of the house. */
  _roofOver(U, x, y, z) {
    const key = [x, y, z].map((v) => v.toFixed(2)).join(); if (U.roofAt === key) return U.roofLen;
    U.roofAt = key; return (U.roofLen = Math.max(0.05, Math.min(1.1, roofAbove(this._data, x, y, z) - y)));
  }
  _upDownwardInit() {
    if (this._upDownwardScen === this._scen) return this._upDownward;
    this._upDownwardScen = this._scen; this._upDownward = [];
    if (!this._pylonTex) {
      // a cone that widens upwards, bright at the lamp, with soft edges
      const d = new Uint8Array(64 * 128 * 4), soft = (x) => { const u = Math.max(0, Math.min(1, x / 16 + 0.5)); return u * u * (3 - 2 * u); };
      for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) {
        const v = (124 - j) / 120, g = v < 0.3 ? 1 - 0.55 * Math.max(0, v) / 0.3 : 0.45 * (1 - Math.min(1, (v - 0.3) / 0.7)), q = (j * 64 + i) * 4;
        d[q] = d[q + 1] = d[q + 2] = 255; d[q + 3] = Math.round(255 * g * soft(4 + 24 * Math.max(0, v) - Math.abs(i - 31.5)) * soft(124 - j));
      }
      this._pylonTex = pixelTex(d, 64, 128); this._textures.push(this._pylonTex);
    }
    const cone = () => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ map: this._pylonTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
      m.renderOrder = 20; m.visible = false; this._scen.add(m); this._allMat.push(m.material); return m;
    };
    for (const [ent, L] of this._lampM || []) {
      if (L.taken) continue;

      const downward = (L.arm || []).some((a) => /^(armatur_svart_|forrad_vagglampa|lekstuga_vagglampa)/.test(a.m.name));
      const arm = (L.arm || []).filter((a) => /^(armatur_uppner_|armatur_svart_|forrad_vagglampa|lekstuga_vagglampa)/.test(a.m.name)).map((a) => a.m);
      if (arm.length < 2) continue;
      const pylon = [0, 1].map(cone);
      this._upDownward.push({ ent, arm, pylon, downward });
    }
    // an item says it in its catalogue row: shines = "down" or "upDown"
    for (const [ent, L] of this._lampFm || []) {
      const shines = ent.startsWith("light.") && L.item && SHINES[L.item.type]; if (!shines) continue;
      const v = ((L.item.aimDir || 0) * Math.PI) / 180, lit = litBox(L.meshes, new Set(this._lamps.filter((l) => l.ent === ent).map((l) => l.m)));
      this._upDownward.push({ ent, L, pylon: [0, 1].map(cone), downward: shines === "down", lit, out: new THREE.Vector3(Math.sin(v), 0, Math.cos(v)), back: L.item.m[1] / 200 });
    }
    return this._upDownward;
  }

  /* Puts the lamps that shine up and down in known, and says which lamps they are. allOn = count them as lit, for the light level map: nothing that is drawn is touched. */
  _upDownwardLight(st, known, night, colour, allOn) {
    if (!st) return new Set();
    const has = allOn ? this._hass.states : st;
    this._lampInit();
    const covered = new Set(), bx = new THREE.Box3(), bg = new THREE.Box3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    for (const U of this._upDownwardInit()) {
      const both = U.L && U.L.row ? U.L.row.ent.filter((e) => has[e]) : [];   // one fitting with a lamp each way: the first up, the second down
      const base = U.ent.replace(/_[12]$/, ""), pair = U.downward ? [null, both.find((e) => allOn || this._on(e)) || U.ent] : U.L ? (both.length > 1 ? both.slice(0, 2) : [U.ent, U.ent]) : has[base + "_1"] && has[base + "_2"] ? [base + "_1", base + "_2"] : [U.ent, U.ent];
      (U.L ? [U.L] : [U.ent, base, ...pair]).forEach((e) => e && covered.add(e));

      let vx, vz, gap = 0.1, inside = false;
      if (U.L) {   // an item: its row and its rotation say where the wall is
        U.lit.getCenter(c); gap = (U.lit.max.y - U.lit.min.y) / 2 + 0.01; n.copy(U.out); inside = U.L.floor !== null;
        vx = U.L.item.x - n.x * (U.back - 0.006); vz = U.L.item.z - n.z * (U.back - 0.006);
      } else {
        const [b1, b2] = U.arm.map((m) => new THREE.Box3().setFromObject(m)), large = b1.getSize(c).lengthSq() >= b2.getSize(n).lengthSq();
        bx.copy(large ? b1 : b2); bg.copy(large ? b2 : b1); bg.getCenter(c);
        const xled = bx.max.x - bx.min.x > bx.max.z - bx.min.z;
        vx = c.x; vz = c.z;
        if (xled) { const out = c.x - bx.min.x < bx.max.x - c.x ? -1 : 1; n.set(out, 0, 0); vx = (out > 0 ? bx.min.x : bx.max.x) + out * 0.006; }
        else { const out = c.z - bx.min.z < bx.max.z - c.z ? -1 : 1; n.set(0, 0, out); vz = (out > 0 ? bx.min.z : bx.max.z) + out * 0.006; }
      }
      const g0 = (inside && U.L.floor) || 0;
      pair.forEach((e, i) => {
        const m = U.pylon[i], f = e && (allOn || this._on(e)) && !this._isHidden("lamp", e) ? lampColor(st, [e]) : null;
        if (!allOn) m.visible = !!f; if (!f) return;
        const up = i === 0, br = 0.15 + 0.85 * f.br, len = up ? (inside ? Math.max(0.1, Math.min(1.1, g0 + U.L.ceil - c.y - gap)) : this._roofOver(U, c.x + n.x * 0.05, c.y + gap, c.z + n.z * 0.05)) : Math.max(0.6, c.y - g0 + 0.1);
        colour.setHex(toHex(f.c));
        if (!allOn) {
          m.position.set(vx, c.y + (up ? gap - 0.01 : 0.01 - gap), vz);
          m.lookAt(vx + n.x, m.position.y, vz + n.z);
          m.scale.set(len * 0.55, up ? len : -len, 1);
          m.material.color.copy(colour).multiplyScalar(0.5 * br * (0.25 + 0.75 * night));
          this._snitt?.also(m.material);   // the lamp was off when the house was cut: its cone hung in the air over the wall
        }


        known.push({ ent: e, b: lightB(st, [e]), upDown: true, downward: !!U.downward, pylon: m, spotPos: new THREE.Vector3(c.x + n.x * 0.08, c.y + (up ? gap : -gap), c.z + n.z * 0.08), spotAimDir: new THREE.Vector3(n.x * 0.12, up ? 1 : -1, n.z * 0.12), pos: new THREE.Vector3(c.x + n.x * 0.6, c.y + (up ? 0.55 : -0.3), c.z + n.z * 0.6), colour: colour.clone(), br, outdoor: !inside, ...(inside ? { floor: g0, roof: false, small: false } : {}), force: false, part: U.downward ? 0.4 : 0.15, w: 1.2 * br * (inside ? 1 : 0.2 + 0.8 * night) });
      });
    }
    return covered;
  }
}
export { Lamps3d as Methods };
