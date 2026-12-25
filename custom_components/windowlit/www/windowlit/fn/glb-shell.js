/* Shows a house that came as a finished .glb (glb-house.js) in place of the drawn walls. The drawing is still there, unseen: rooms, lamps, taps and pictures work as in a drawn home.
   Looking in, the building is cut at the height the drawn walls are lowered to, and what lies above is put away.
   A door, window, gate or blind with an entity is a part of its own: it follows its sensor, and a tap opens the same dialog as in a drawn home. Nothing is unlocked or opened from here. */
import { THREE, nearSign, textSign } from "../overview.js";
import { OPENING } from "./door-type.js";
import { UP } from "./glb-house.js";
import { say, why } from "./lang.js";

const LOCK = { unlocked: "Unlocked", unlocking: "Unlocking …", locking: "Locking …", open: "Open", opening: "Open", jammed: "Jammed" };
const WARM = 0xff7d5c, DIM = 0x8f98a3, RAD = Math.PI / 180, list = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
/** How a leaf moves: up, swing, or not at all (still) when neither the file nor the kind of entity tells. */
export const wayOf = (door, x) => (UP.has(x?.attributes?.device_class) ? "up" : list(door.hinge, 3) || list(door.top, 5) ? "swing" : "still");
/** What the entity says: { open: 0 to 1, word }. open is null when nobody knows: that is never the same as closed. */
export function leafState(ent, x) {
  const d = ent.split(".")[0], s = x && x.state, a = (x && x.attributes) || {}, c = a.device_class;
  if (!x) return { open: null, word: "Not in Home Assistant" }; if (s === "unavailable") return { open: null, word: "Not responding" };
  if (d === "lock") return s === "locked" ? { open: 0, word: "" } : LOCK[s] ? { open: 0, word: LOCK[s] } : { open: null, word: "Unknown state" };   // a lock says nothing about the door
  if (d === "cover") {
    if (!["open", "opening", "closed", "closing"].includes(s)) return { open: null, word: "Unknown state" };
    const p = a.current_position, open = s === "closed" ? 0 : Number.isFinite(p) ? Math.min(1, Math.max(0, p / 100)) : s === "closing" ? 0 : 1; return { open, word: open ? "Open" : "" };
  }
  if (s !== "on" && s !== "off") return { open: null, word: "Unknown state" }; if (c === "lock") return { open: 0, word: s === "on" ? "Unlocked" : "" };
  return s === "on" && (!c || OPENING.has(c)) ? { open: 1, word: "Open" } : { open: 0, word: "" };
}

/** One door of the model. It stands among the openings of the card, which sets the goal at every change and moves k towards it: here the goal is what the entity says. */
class Leaf {
  constructor(shell, door, meshes) {
    this.shell = shell; this.ent = door.ent; this.door = door; this.name = "shell_door_" + door.id; this.at = 0; this.aim = 0; this.pivot = new THREE.Group(); this.inner = new THREE.Group(); this.pivot.add(this.inner);
    const b = new THREE.Box3(); for (const m of meshes) b.union(new THREE.Box3().setFromObject(m)); this.box = b; this.meshes = meshes; this.way = wayOf(door, shell.k._stat(door.ent)); this.hangUp();
    for (const m of meshes) { this.inner.add(m); m.name = this.name; m.userData.baseColor = m.material.color.clone(); }
    this.look();
  }
  /** Where the leaf is held: its hinge, its upper edge, or nowhere. */
  hangUp() {
    const { door, box, way } = this, c = box.getCenter(new THREE.Vector3()), [x, z, turn] = door.hinge || [], window = this.shell.k._stat(this.ent)?.attributes?.device_class === "window"; this.axis = null; this.ang = new THREE.Vector3(); this.home = c;
    if (way === "up") this.home = new THREE.Vector3(c.x, box.max.y, c.z);
    else if (way === "swing" && list(door.hinge, 3)) { this.home = new THREE.Vector3(x, box.min.y, z); this.axis = new THREE.Vector3(0, 1, 0); this.ang = (window ? 55 : 80) * RAD * Math.sign(turn || 1); }   // as far as in a drawn home
    else if (way === "swing") { this.home = new THREE.Vector3(...door.top.slice(0, 3)); this.axis = new THREE.Vector3(door.top[3], 0, door.top[4]).normalize(); this.ang = 35 * RAD; }
    this.pivot.position.copy(this.home); this.pivot.quaternion.identity(); this.inner.position.copy(this.home).negate(); this.k = this.at;
  }
  get k() { return this.at; }
  set k(v) { this.at = v; const s = this.way === "up" ? 1 - 0.93 * v : 1; this.inner.scale.y = s; this.inner.position.y = -this.home.y * s; }
  /** Shows open by itself, so the sign over open doors (open-surface.js) is not needed as well. */
  get tellsOpen() { return this.way === "still"; }
  get goal() { return this.aim; }
  set goal(_) { this.look(); }

  /** Reads the entity. What is not known keeps the leaf where it was, in grey and with a sign that says why. */
  look() {
    const k = this.shell.k; if (!k._hass || !k._hass.states) return; const x = k._stat(this.ent), way = wayOf(this.door, x);
    if (x && way !== this.way) { this.way = way; this.hangUp(); if (this.axis) this.pivot.quaternion.setFromAxisAngle(this.axis, this.ang * this.at * (2 - this.at)); }   // the kind of sensor was not known when the house was built
    const { open, word } = leafState(this.ent, x), moves = this.way !== "still"; if (open !== null) this.aim = !moves ? 0 : this.axis ? 1 - Math.sqrt(1 - open) : open;   // the card eases a swing: this is the way back from the angle that is wanted
    const text = open === null || !moves || !open ? word : "", tint = text ? (open === null ? DIM : WARM) : null;
    for (const m of this.meshes) { m.material.color.copy(m.userData.baseColor); if (tint !== null) m.material.color.lerp(new THREE.Color(tint), 0.75); }
    this.say(text && say(text), tint);
  }
  say(text, tint) {
    if (text === (this.text || "")) return; this.text = text; const frame = "#" + (tint ?? 0).toString(16).padStart(6, "0");
    if (this.sign && text) { this.plate.removeFromParent(); this.sign.material.map.dispose(); this.sign.material.dispose(); this.sign = null; }   // a new one: a sign keeps the width of its longest text
    if (text) {
      const g = (this.plate = new THREE.Group()), sp = (this.sign = textSign([text], { width: 240, height: 96, scale: 0.9, frame })); g.name = "skylt_" + this.name;   // the name keeps it out of saved pictures
      sp.material.depthTest = true; this.box.getCenter(sp.position); sp.raycast = () => {};
      sp.onBeforeRender = (r, s, cam) => { nearSign(sp, cam); const e = sp.matrixWorld.elements, c = cam.matrixWorld.elements, d = [0, 1, 2].map((i) => c[12 + i] - e[12 + i]), L = Math.hypot(...d) || 1; for (const i of [0, 1, 2]) e[12 + i] += (d[i] / L) * 0.35; };   // in front of the leaf from both sides, behind other walls
      g.add(sp); this.shell.g.add(g);
    }
    this.shell.signs();
  }
  /** Tells the card about the door: its opening, its tap and its place. */
  join() {
    const k = this.shell.k, d = k._data, all = k._entities(); (k._opening ||= []).push(this); (d.openings ||= []).push((this.row = { ent: this.ent, object: [this.name] })); (d.clickable ||= {})[this.name] = this.ent; k._meshPerName[this.name] = this.meshes; k._pickGoal.push(...this.meshes);
    if (!all.includes(this.ent)) all.push(this.ent); this.at = this.aim; this.k = this.aim; k._setOpening(this);
  }
  leave() {
    const k = this.shell.k, d = this.shell.data, out = (l, x) => { const i = l ? l.indexOf(x) : -1; if (i >= 0) l.splice(i, 1); };
    out(k._opening, this); out(d.openings, this.row); if (d.clickable) delete d.clickable[this.name]; if (k._meshPerName) delete k._meshPerName[this.name]; for (const m of this.meshes) out(k._pickGoal, m);
  }
}

export class Shell {
  constructor(card, low) { this.k = card; this.data = card._data; this.low = low; this.leaves = []; this.plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e3); this.g = new THREE.Group(); this.g.name = "shell"; this.ready = this.load(card._data.shell, card._scen); }

  async load(s, scene) {
    const k = this.k;
    try {
      const { interpret, sourceBytes } = await import("./glb-view.js"), { LIMITS } = await import("./glb-house.js"), model = await interpret(await sourceBytes(k, s.file), LIMITS.file);
      if (k._scen !== scene) return;   // another home was loaded meanwhile
      const pbr = !!(k._level && k._level.pbr);
      for (const m of [...model.children]) this.part(m, pbr);
      this.g.position.set(s.x, s.y, s.z); scene.add(this.g); this.doors(); if (k._renderer) k._renderer.localClippingEnabled = true; this.caps(s); this.on = true; this.g.updateMatrixWorld(true); this.step(); k._apply(); k._drawNow();
    } catch (e) {
      console.error("windowlit: the 3D model of the house", e); if (k._scen !== scene) return;
      for (const m of k._allMat) if (m.userData.nameLabel === "shell") m.visible = true;   // the drawn walls and floors instead
      if (k._error) k._error("the 3D model of the house", null); if (k._message) k._message(say("The 3D model of the house could not be shown: {a}. The drawn walls are shown instead.", { a: why(e) })); k._drawNow();
    }
  }

  part(m, pbr) {
    const where = (m.name.split("|")[1] || "c").replace(/_\d+$/, ""), o = m.material; m.updateMatrix();
    let mat = pbr ? o : new THREE.MeshLambertMaterial({ color: o.color, map: o.map, emissive: o.emissive, emissiveIntensity: o.emissiveIntensity, side: o.side, transparent: o.transparent, opacity: o.opacity, alphaTest: o.alphaTest });
    if (!pbr) o.dispose(); else if (m.userData.door) m.material = mat = o.clone(); if (where === "c") { mat.clippingPlanes = [this.plane]; mat.clipShadows = true; mat.side = THREE.DoubleSide; }
    if (mat.transparent) mat.depthWrite = false; m.material = mat; m.userData.where = where; m.castShadow = !mat.transparent && !!this.k._level?.shadows; m.receiveShadow = !!this.k._level?.shadows; m.raycast = () => {}; this.g.add(m);   // taps go to the rooms of the drawing
  }

  /** The parts with an entity, put together door by door. A house that was read before there were doors has none. */
  doors() {
    const by = new Map(); for (const m of this.g.children) { const d = m.userData.door; if (d && Number.isInteger(d.id) && /^(?:binary_sensor|cover|lock)\.[a-z0-9_]+$/.test(d.ent)) (by.get(d.id) || by.set(d.id, []).get(d.id)).push(m); }
    const at = this.g.position.clone(); this.g.position.set(0, 0, 0); this.g.updateMatrixWorld(true);   // measured in the model's own metres
    for (const meshes of by.values()) {
      const leaf = new Leaf(this, meshes[0].userData.door, meshes); leaf.pivot.userData.where = "c"; this.g.add(leaf.pivot); this.leaves.push(leaf);
      for (const m of meshes) m.raycast = (ray, hits) => { const own = []; THREE.Mesh.prototype.raycast.call(m, ray, own); for (const h of own) if (h.point.y <= this.plane.constant) hits.push(Object.assign(h, { distance: Math.max(0, h.distance - 0.4) })); };   // the drawn wall, unseen, stands closer than the door in it
    }
    this.g.position.copy(at); this.g.updateMatrixWorld(true); for (const l of this.leaves) l.join();
  }

  /** A sign on a storey above the one that is looked into is put away with it. */
  signs() {
    if (!this.on) return; const { e, n, L } = this.now(), inside = e >= 0.5;
    for (const l of this.leaves) if (l.plate) l.sign.visible = !!l.text && (!inside || L.findLastIndex((q) => l.box.min.y > q.y - this.data.shell.y - 0.5) <= n);
  }

  /** A cut wall is solid: a lid on every wall of the drawing, seen when one looks in. The walls are given where they stand, the lid lies in the group of the model. */
  caps(s) {
    this.lids = (s.levels || []).map((l, storey) => {
      const p = []; for (const [ax, az, bx, bz, t, k] of s.walls || []) if (k === storey) { const L = Math.hypot(bx - ax, bz - az) || 1, ux = ((bx - ax) / L) * (t / 2), uz = ((bz - az) / L) * (t / 2), a = [ax - ux - uz, az - uz + ux], b = [ax - ux + uz, az - uz - ux], c = [bx + ux + uz, bz + uz - ux], d = [bx + ux - uz, bz + uz + ux]; for (const [x, z] of [a, d, c, a, c, b]) p.push(x - s.x, 0, z - s.z); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xeee8dc, side: THREE.DoubleSide })); m.raycast = () => {}; m.receiveShadow = true; this.g.add(m); return m;
    });
  }

  now() { const k = this.k, L = this.data.shell.levels || []; return { e: k._e, L, n: Number.isInteger(k._storey) ? Math.min(k._storey, L.length - 1) : L.length - 1 }; }
  /** Follows the way between outside and inside, and the storey that is chosen. */
  step() {
    if (!this.on) return; const s = this.data.shell, { e, n, L } = this.now(), ease = e * e * (3 - 2 * e), l = L[n] || { y: 0, h: 2.4 };
    this.plane.constant = (s.top + 0.5) * (1 - ease) + (l.y + l.h * this.low) * ease;
    for (const m of this.g.children) if (m.userData.where) m.visible = e < 0.5 || (m.userData.where !== "t" && (m.userData.where === "c" || +m.userData.where.slice(1) <= n));
    this.lids.forEach((m, i) => { m.visible = i === n && e > 0.95; m.position.y = l.y + l.h * this.low + 0.002 - s.y; }); this.signs();
  }

  away() { this.on = false; for (const l of this.leaves) l.leave(); this.g.removeFromParent(); this.g.traverse((o) => { if (o.isMesh || o.isSprite) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
}
