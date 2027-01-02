/* The floors of a home drawn apart, so that one sees into all of them at once (S5-6).
   Nothing in the home is moved. Each floor is drawn by itself with the camera lowered by as much as the floor is to look lifted, all into the
   same picture and the same depth. A thing therefore has one place, the true one: lamplight, shadows, the cut and everything saved are untouched,
   and what asks for a place while the floors are apart gets the same answer as before. Only three things have to know how high a floor is lifted:
   what is projected on to the screen (names, rings, taps on symbols), rays from the finger, and flights of the camera.
   In a house with a cellar the stack stands on the lawn, as if the house was dug up: what is outside the house keeps its place and is a layer of its own, number n. */
import { THREE } from "../overview.js";
import { levelY, reachOf, storeyNr } from "./floors.js";

export const FAR = 1e6, LOW = 0.02; const MS = 650;                         // LOW: the cut of a floor lies this far below the next one (StoreyClip)
const PITCH = 0.6, WALL = 0.5, SLACK = 3;                      // the slant the view opens with; how much of the walls upstairs is left; what sticks out further than this is weather or ground
export const smooth = (t) => t * t * (3 - 2 * t);
const V = THREE.Vector3;

/* Everything that writes over the picture asks point.project(card._cam). The answer is given here for the cards whose floors are apart, and only for
   their own camera. The method is put back when the last one is together again. */
const cameras = new Map(), plain = V.prototype.project;
function project(cam) { const lift = cameras.get(cam); if (lift) lift(this); return plain.call(this, cam); }
function follow(cam, lift) { if (lift) cameras.set(cam, lift); else cameras.delete(cam); V.prototype.project = cameras.size ? project : plain; }

/** From the floor of storey i to the next one. */
const tall = (info, i) => (info.at ? info.at[i + 1] - info.at[i] : info.h);
/** How far apart the floors must be for the front edge of one to clear the walls of the one below, seen from the slant the view opens with. */
export function gapFor(info, b, azimuth, aspect = 1) {
  const deep = Math.abs(Math.sin(azimuth)) * (b[2] - b[0]) + Math.abs(Math.cos(azimuth)) * (b[3] - b[1]);
  const h = Math.min(...Array.from({ length: info.n }, (_, i) => tall(info, i)));   // the lowest storey lifts the next one least
  return Math.min(.9*h, 1.52 + .055*deep / Math.sqrt(Math.max(.4, aspect)));
}

const away = new V(), boxOf = new THREE.Box3(), mid = new V(), half = new V();
/** The number of the layer that has the garden and the ground: the lowest floor, or one of its own in a house with a cellar. */
export const outsideOf = (info) => (info.ground ? info.n : 0);
/** Which floors a thing is drawn on, one bit each. A symbol or a glow stands on one floor and is never cut; reach = [x0, z0, x1, z1]. own: the floor of a part
    of an upper storey. Its slab reaches a little below the floor and would otherwise lie as a lid over the rooms under it. */
export function floorsOf(o, info, reach, own) {
  const m = o.matrixWorld.elements, whole = o.isSprite || [].concat(o.material).some((x) => x && x.isShaderMaterial && !x.clipping);
  if (own != null) return { bits: 1 << Math.min(info.n - 1, own), whole: false };
  const out = 1 << outsideOf(info); let rx, ry, rz;
  if (o.isSprite) { mid.setFromMatrixPosition(o.matrixWorld); rx = ry = rz = 0; }
  else {
    const g = o.isInstancedMesh ? o : o.geometry; if (!g) return { bits: out, whole }; if (!g.boundingBox) g.computeBoundingBox();
    boxOf.copy(g.boundingBox); if (boxOf.isEmpty() || !Number.isFinite(boxOf.max.y - boxOf.min.y)) return { bits: out, whole };
    boxOf.getCenter(mid).applyMatrix4(o.matrixWorld); boxOf.getSize(half).multiplyScalar(0.5);
    const r = (i) => Math.abs(m[i]) * half.x + Math.abs(m[i + 4]) * half.y + Math.abs(m[i + 8]) * half.z; rx = r(0); ry = r(1); rz = r(2);
  }
  const [x0, z0, x1, z1] = reach, top = tall(info, 0) - LOW, floor = (y) => storeyNr(info, y + LOW);
  if (!info.ground && mid.y + ry <= top + 0.01 || mid.x + rx < x0 || mid.x - rx > x1 || mid.z + rz < z0 || mid.z - rz > z1) return { bits: out, whole };
  if (mid.x - rx < x0 - SLACK || mid.x + rx > x1 + SLACK || mid.z - rz < z0 - SLACK || mid.z + rz > z1 + SLACK) return { bits: out, whole };
  if (whole) return { bits: 1 << floor(mid.y), whole };
  const inside = mid.x - rx >= x0 && mid.x + rx <= x1 && mid.z - rz >= z0 && mid.z + rz <= z1;
  // what sticks out a little is drawn outside too, but a wall of a house that is dug up is not left standing on the lawn
  const stays = inside || info.ground && mid.x > x0 && mid.x < x1 && mid.z > z0 && mid.z < z1; let bits = stays ? 0 : out; for (let i = floor(mid.y - ry + 0.01); i <= floor(mid.y + ry - 0.01); i++) bits |= 1 << i;
  return { bits, whole };
}

function insideFloor(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[i], [c, d] = poly[j];
    if ((b > z) !== (d > z) && x < a + (z - b) * (c - a) / (d - b)) inside = !inside;
  }
  return inside;
}

export class Apart {
  /** o: { card, info: { n, h }, clip: the StoreyClip, busy(): somebody works in the house, together(): put it together, names(i): what the sign of a floor says, upstairs: Map(part of an upper storey → its floor), edge(): where the buttons end } */
  constructor(o) {
    Object.assign(this, o); const k = this.k = o.card, { n, ground } = this.info; this.base = this.info.base || 0; this.outside = outsideOf(this.info); this.layers = [...(ground ? [n] : []), ...Array(n).keys()];
    this.reach = reachOf(k._room); this.e = 0; this.goal = 0; this.eyes = []; this.own = {}; this.raised = new Map();
    const c = k._cam.position, t = k._controls.target; this.view = { p: c.clone(), t: t.clone() };
    const { clientWidth: w, clientHeight: h } = k._canvas || {};
    this.aspect = Math.max(.25, ((w || 1000)-116) / Math.max(1,(h || 700)-168));
    this.gap = gapFor(this.info, this.reach, Math.atan2(c.x - t.x, c.z - t.z), this.aspect);
    if (!this.storeyOnly) this.slant = this.combined ? 1.46 : 1.22;
    const P = (x, y, z, w) => new THREE.Plane(new V(x, y, z), w); this.planes = [P(0, 1, 0, FAR), P(0, -1, 0, FAR), P(1, 0, 0, FAR), P(-1, 0, 0, FAR), P(0, 0, 1, FAR), P(0, 0, -1, FAR)];
    if (this.setup) this.setup();
    if (!this.storeyOnly) this.arrange();
    this.signs();
  }

  // Choose the grid with the largest scale in the space left by the controls.
  // Keep the first floor on the plot. A step away from the eye or to the
  // side makes room for deep floors without lifting them by a house height.
  arrange() {
    const n = this.info.n, boxes = Array.from({length:n}, (_,i) => this.ground(i));
    const width = Math.max(...boxes.map(b => b[2]-b[0])), depth = Math.max(...boxes.map(b => b[3]-b[1]));
    const spacing = Math.max(1.4, Math.max(width,depth)*.12);
    const dx = width + spacing, dz = depth + spacing + this.info.h / Math.tan(this.slant);
    let columns = 1, best = Infinity;
    for (let cols = 1; cols <= (this.aspect < 1.65 && n>1 ? Math.ceil(n/2) : n); cols++) {
      const cost = Math.max(cols*dx/this.aspect, Math.ceil(n/cols)*dz*Math.sin(this.slant));
      if (cost < best) { columns = cols; best = cost; }
    }
    const first = boxes[0];
    this.steps = boxes.map((b,i) => {
      const x = (first[0]+first[2]-b[0]-b[2])/2 + (i%columns)*dx;
      const rise = levelY(this.info,i)-levelY(this.info,0) + i*this.gap;
      const z = (first[1]+first[3]-b[1]-b[3])/2 - Math.floor(i/columns)*dz + rise/Math.tan(this.slant);
      return new V(x, this.raise(i), z);
    });
  }
  // ---- where things are ----
  floorAt(x, y, z) { const [x0, z0, x1, z1] = this.reach; return !this.info.ground && y < tall(this.info, 0) - LOW || x < x0 || x > x1 || z < z0 || z > z1 ? this.outside : storeyNr(this.info, y + LOW); }
  raise(i) { return i === this.info.n ? 0 : i * this.gap - this.base; }
  liftOf(i) { return this.raise(i) * smooth(this.e); }
  lift(x, y, z) { return this.liftOf(this.floorAt(x, y, z)); }
  /** How far layer i is moved in the picture, and a true point moved to where it is seen. */
  move(i) { return this.steps?.[i] ? away.copy(this.steps[i]).multiplyScalar(smooth(this.e)) : away.set(0, this.liftOf(i), 0); }
  put(p) { return p.add(this.move(this.floorAt(p.x, p.y, p.z))); }

  // The target can be between storeys. Intersect the current centre ray
  // with the visible floors after this frame's displacement.
  focusRoom() {
    const cam = this.k._cam, p = cam.position, dir = cam.getWorldDirection(mid);
    if (Math.abs(dir.y) < 1e-6) return null;
    let room = null, best = cam.far;
    for (const q of this.focusAreas()) {
      const m = this.move(q.layer), t = (q.y + m.y - p.y) / dir.y;
      if (t < cam.near || t >= best) continue;
      const x = p.x + t * dir.x - m.x, z = p.z + t * dir.z - m.z;
      if (q.contains(x, z)) { best = t; room = q.room; }
    }
    return room;
  }
  focusAreas() {
    return this.areas ||= (this.k._data.room || []).filter(r => r.box).map(room => {
      const layer = room.storey || 0, y = room.y ?? levelY(this.info, layer);
      const [a, b, c, d] = room.box;
      return { layer, y, room, contains: (x, z) => x >= a && x <= c && z >= b && z <= d &&
        (!room.poly?.length || insideFloor(room.poly, x, z)) };
    });
  }

  // ---- on and off ----
  start() {
    const k = this.k, r = (this.r = k._renderer), own = (name, f) => { this.own[name] = Object.hasOwn(k, name) ? k[name] : null; k[name] = f; };
    this.render = r.render; r.render = (scene, cam) => this.draw(scene, cam);
    follow(k._cam, (p) => this.put(p));
    own("_apartFocus", () => this.focusRoom());
    own("_pickUp", (e) => this.pickUp(e)); own("_beam", (e) => { this.pickUp(e); });
    own("_towards", (p, goal) => this.towards(p, goal)); own("_inPicture", (p, y = p.y) => { p.y = y; return this.put(p); });
    if (this.pieces) own("_roomsApart", () => true);   // the house has no width of its own now (scene-measures.js)
    own("_restoreView", (silent) => this.look(silent));
    if (k._touchCam) { const t = k._touchCam; t.grab = (at) => { const h = k._pickUp({ clientX: at.x, clientY: at.y }); return t.ground(at, h ? this.put(h.point.clone()).y : k._plantG0 || 0); }; }
    k._viewTop = levelY(this.info, this.info.n) - this.base + (this.info.n - 1) * this.gap;
    this.t0 = k._withoutMotion() ? null : performance.now(); this.from = 0; this.goal = 1; if (this.t0 == null) this.e = 1;
    this.look();
  }
  /** Together again. With motion the floors sink first and done() comes after. */
  close(done) {
    const k = this.k; this.done = done; this.goal = 0; this.from = this.e; this.t0 = performance.now();
    if (k._withoutMotion()) { this.stop(); done(); return; }
    k._fly(this.view.t, this.view.p); k._drawNow();
  }
  /** At once, and nothing of it is left. The view from before comes back; who already has taken the camera gets it as the view to go back to. */
  stop(flying) {
    const k = this.k; if (this.stopped) return; this.stopped = true;
    if (this.limit != null && k._controls) k._controls.maxDistance = this.limit;
    if (this.r.render !== this.render) this.r.render = this.render;
    follow(k._cam, null); for (const [n, f] of Object.entries(this.own)) if (f) k[n] = f; else delete k[n];
    if (k._touchCam) delete k._touchCam.grab; delete k._viewTop;
    for (const [p, y] of this.raised) p.y = y; this.raised.clear(); this.box.remove();
    const v = this.view, later = k._gaOn ? k._viewBefore : k._view2d ? k._v2dBefore : null;
    if (later) Object.assign(later, { p: v.p.clone(), t: v.t.clone() });
    else if (!flying && !k._gaOn && !k._view2d && k._controls) { k._cctv = null; k._cam.position.copy(v.p); k._controls.target.copy(v.t); k._cam.lookAt(v.t); k._controls.update(); k._cam.updateMatrixWorld(); }
    if (this.r.shadowMap) this.r.shadowMap.needsUpdate = true;
  }

  // ---- the picture ----
  step() {
    if (this.t0 == null) return; const q = Math.min(1, (performance.now() - this.t0) / MS); this.e = this.from + (this.goal - this.from) * q;
    if (q >= 1) this.t0 = null; this.k._drawNow();
  }
  draw(scene, cam) {
    const k = this.k, r = this.r, one = (c) => this.render.call(r, scene, c);
    if (scene !== k._scen || cam !== k._cam || this.stopped) return one(cam);
    if (this.busy()) { this.together(); return one(cam); }
    cam.updateMatrixWorld();   // the renderer does this for the camera it is given, and that is another one here
    this.step(); if (this.t0 == null && this.goal === 0) { const f = this.done; this.stop(true); f(); return one(cam); }
    k._lookIs?.nearApart?.();
    const clip = this.clip.planes, top = clip && clip[0].constant, list = this.sort(scene), late = this.layers.filter((i) => list.some((q) => q.whole && this.on(q, i)));
    const was = { clear: r.autoClear, planes: r.clippingPlanes, back: scene.background, shadow: r.shadowMap.autoUpdate }, still = [];
    scene.traverseVisible((o) => { if (o.isLight && o.castShadow && o.shadow.autoUpdate === false && o.shadow.needsUpdate) still.push([o, this.floorAt(...mid.setFromMatrixPosition(o.matrixWorld).toArray())]); });
    if (this.order) this.order(cam); let drawn = 0;
    const pass = (i, whole) => {
      const cast = this.shadows && !whole ? this.shadows(i, list, still, scene, cam) : was.shadow;
      for (const q of list) q.o.layers.mask = q.whole === whole && this.on(q, i) ? q.mask : 0;
      this.cut(whole ? this.outside : i); if (clip) clip[0].constant = i !== this.outside || whole ? FAR : top;
      for (const [o, f] of still) o.shadow.needsUpdate = !whole && !this.shadows && f === i;
      if (drawn++) { r.autoClear = false; scene.background = null; }
      r.shadowMap.autoUpdate = whole ? false : cast; one(this.eye(cam, i));
    };
    const moves = scene.matrixWorldAutoUpdate;   // sort() has just worked out where everything is: once for all passes
    try {
      r.clippingPlanes = this.planes; scene.matrixWorldAutoUpdate = false;
      for (const i of this.layers) pass(i, false);
      for (const i of late) pass(i, true);
    } finally {
      scene.matrixWorldAutoUpdate = moves; for (const q of list) q.o.layers.mask = q.mask; if (clip) clip[0].constant = top;
      r.autoClear = was.clear; r.clippingPlanes = was.planes; scene.background = was.back; r.shadowMap.autoUpdate = was.shadow;
    }
    this.names3d(); this.putSigns();
  }
  on(q, i) { return !!(q.bits & (1 << i)); }
  sort(scene) {
    const list = []; scene.updateMatrixWorld(); let stale = false;
    scene.traverseVisible((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
      for (const m of [].concat(o.material)) if (this.clip.isStale(m)) stale = true;
      list.push({ o, mask: o.layers.mask, ...this.where(o) });
    });
    if (stale) this.clip.sweep(); return list;
  }
  where(o) { return floorsOf(o, this.info, this.reach, this.upstairs.get(o)); }
  /** The layer outside keeps everything around the house and is cut by the StoreyClip; the others are what lies within the house between two heights. */
  cut(i) {
    const p = this.planes, [x0, z0, x1, z1] = this.reach, w = i !== this.outside ? [-(levelY(this.info, i) - LOW), levelY(this.info, i + 1) - LOW, -x0, x1, -z0, z1] : [FAR, FAR, FAR, FAR, FAR, FAR];
    for (let j = 0; j < 6; j++) p[j].constant = w[j];
  }
  eye(cam, i) { const c = (this.eyes[i] ||= cam.clone()); c.copy(cam, false); c.position.sub(this.move(i)); c.updateMatrixWorld(); return c; }

  // ---- the finger ----
  ray(e, i) {
    const k = this.k, b = k._canvas.getBoundingClientRect(); k._ray ||= new THREE.Raycaster(); k._cam.updateMatrixWorld();
    k._ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.eye(k._cam, i)); return k._ray;
  }
  first(ray, i, goal) { return ray.intersectObjects(goal, false).find((x) => this.floorAt(x.point.x, x.point.y, x.point.z) === i && (this.upstairs.get(x.object) ?? i) === i && !this.k._throughWall(x)); }
  /** The layers that can be under the finger. */
  under() { return this.layers; }
  /** What is under the finger, in its true place. The ray is left as it goes to that floor, for whoever asks on with it. */
  pickUp(e) {
    const k = this.k; if (!k._scen) return null;
    const goal = k._pickGoal.filter((m) => m.visible && m.parent && m.parent.visible !== false); let hit = null, at = 0;
    for (const i of this.under(e)) { const x = this.first(this.ray(e, i), i, goal); if (x && (!hit || x.distance < hit.distance)) { hit = x; at = i; } }
    this.ray(e, at); return hit;
  }
  /** What the eye meets on its way to a point, on any floor as they are drawn, and how far away the point is. */
  towards(p, goal) {
    const own = this.floorAt(p.x, p.y, p.z), c = this.k._cam.position, dir = p.clone().sub(c); dir.add(this.move(own)); const far = dir.length(); dir.normalize(); let hit = null;
    for (const i of this.layers) { this.k._ray.set(c.clone().sub(this.move(i)), dir); const x = this.first(this.k._ray, i, goal); if (x && (!hit || x.distance < hit.distance)) hit = x; }
    return [hit, far];
  }

  // ---- the view ----
  ground(i) { return reachOf((this.k._room || []).filter((r) => (r.storey || 0) === i)) || this.reach; }
  corners(i, y = 0, [x0, z0, x1, z1] = this.reach) { const step = this.steps?.[i] || new V(0,this.raise(i),0), b = levelY(this.info, i) + step.y + y; return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new V(x + step.x, b, z + step.z)); }
  /** The corners of what is to be seen, where it is seen when everything is apart. */
  outline() { return Array.from({ length: this.info.n }, (_, i) => [...this.corners(i, 0, this.ground(i)), ...this.corners(i, tall(this.info, i), this.ground(i))]).flat(); }
  /** The whole stack, free from the buttons to the left, above and below. */
  look(silent) {
    const k = this.k, W = k._canvas.clientWidth || 1000, H = k._canvas.clientHeight || 700, cam = k._cam.clone(), tan = Math.tan((cam.fov * Math.PI) / 360);
    const L = -1 + (2 * 100) / W, R = 1 - (2 * 16) / W, T = 1 - (2 * 72) / H, B = -1 + (2 * 96) / H, all = this.outline(), slant = this.slant ?? PITCH;
    const o = k._cam.position.clone().sub(k._controls.target), az = this.steps ? 0 : Math.atan2(o.x, o.z), dir = new V(Math.sin(az) * Math.cos(slant), Math.sin(slant), Math.cos(az) * Math.cos(slant));
    const goal = all.reduce((a, c) => a.add(c), new V()).multiplyScalar(1 / all.length); let d = Math.max(40, ...all.map(v => v.distanceTo(goal)*3)); const right = new V(), up = new V(), q = new V();
    for (let j = 0; j < 20; j++) {
      cam.position.copy(goal).addScaledVector(dir, d); cam.lookAt(goal); cam.updateMatrixWorld();
      let l = 9, w = -9, b = 9, t = -9; for (const c of all) { plain.call(q.copy(c), cam); l = Math.min(l, q.x); w = Math.max(w, q.x); b = Math.min(b, q.y); t = Math.max(t, q.y); }
      right.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1);
      goal.addScaledVector(right, ((l + w) / 2 - (L + R) / 2) * d * tan * cam.aspect).addScaledVector(up, ((b + t) / 2 - (T + B) / 2) * d * tan);
      d = Math.max(6, d * Math.max((w - l) / (R - L), (t - b) / (T - B)));
    }
    d *= 1.04;
    // Perspective makes a nearer corner larger. Test the final projected
    // bounds, including the full wall height, before accepting the distance.
    if (this.steps) {
      const blocks = new Map();
      if (this.combined) {
        for (const piece of this.pieces) {
          const points = blocks.get(piece.to) || [];
          for (const y of [0, tall(this.info,piece.level)]) {
            for (const v of this.corners(piece.level,y,piece.box)) {
              v.x += piece.to[0]; v.z += piece.to[1]; points.push(v);
            }
          }
          blocks.set(piece.to,points);
        }
      } else for (let i=0;i<this.info.n;i++) blocks.set(i,all.slice(8*i,8*i+8));
      for (let trial=0; trial<24; trial++) {
        cam.position.copy(goal).addScaledVector(dir,d); cam.lookAt(goal); cam.updateMatrixWorld();
        const rects = [...blocks.values()].map(points => new THREE.Box2().setFromPoints(points.map(v => plain.call(v.clone(),cam))));
        if (!rects.some((b,i) => rects.slice(i+1).some(other => b.intersectsBox(other)))) break;
        d *= 1.08;
      }
    }
    if (k._controls.maxDistance < d) { this.limit ??= k._controls.maxDistance; k._controls.maxDistance = d + 1; }
    const p = goal.clone().addScaledVector(dir, d);
    if (silent || k._withoutMotion?.()) { k._cam.position.copy(p); k._controls.target.copy(goal); k._cam.lookAt(goal); k._controls.update(); k._cam.updateMatrixWorld(); } else k._fly(goal, p);
  }

  // ---- what is written over the picture ----
  /** The names of the rooms stand 0.4 m over their floor. They go up with it, and come back to where it lies in the house. */
  names3d() {
    const k = this.k, rooms = k._room || [];
    for (const m of [k._needles, ...((k._fn && k._fn.activeOnes && k._fn.activeOnes.values()) || [])]) for (const q of (m && Array.isArray(m.poster) && m.poster) || []) {
      if (!q.g || !q.g.room || !q.pos || this.raised.has(q.pos)) continue;
      const r = rooms.find((s) => s.box && q.g.room.includes(s.id) && Math.abs((s.box[0] + s.box[2]) / 2 - q.pos.x) < 0.01 && Math.abs((s.box[1] + s.box[3]) / 2 - q.pos.z) < 0.01);
      this.raised.set(q.pos, q.pos.y); if (r && r.storey) q.pos.y = (r.y || 0) + 0.4;
    }
  }
  signs() {
    const el = (this.box = document.createElement("div")); el.className = "sgva"; el.setAttribute("aria-hidden", "true");
    el.innerHTML = Array.from({ length: this.info.n }, () => "<span></span>").join(""); this.k._canvas.after(el);
  }
  putSigns() {
    const W = this.k._canvas.clientWidth, H = this.k._canvas.clientHeight, q = new V(), edge = (this.edge && this.edge()) || 98;
    [...this.box.children].forEach((s, i) => {
      const t = this.names(i); if (s.textContent !== t) { s.textContent = t; s._w = 0; } if (!s._w) { s._w = s.offsetWidth; s._h = s.offsetHeight; }
      // beside the edge that runs from the corner furthest to the left to the nearest one: there is air there, whichever way the house is turned
      const e = smooth(this.e), at = this.corners(i, 0, this.ground(i)).map((c) => { c.addScaledVector(this.steps[i], e - 1); plain.call(q.copy(c), this.k._cam); return { x: ((q.x + 1) / 2) * W, y: ((1 - q.y) / 2) * H, z: q.z }; });
      const left = at.reduce((a, c) => (c.x < a.x ? c : a)), front = at.reduce((a, c) => (c.y > a.y ? c : a)), x = (left.x + front.x) / 2 - s._w - 6, y = (left.y + front.y) / 2 + 6;
      const seen = at.every((c) => c.z < 1) && y > 48 && y < H - s._h && front.x > 0 && left.x < W; s.style.visibility = seen ? "visible" : "hidden"; if (!seen) return;
      s.style.transform = `translate(${Math.round(Math.min(W - s._w - 8, Math.max(edge, x)))}px,${Math.round(y)}px)`;
    });
  }
}
