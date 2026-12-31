/* The rooms of a floor drawn apart, so that one sees into every one of them (RUM-ISAR). The same way as the floors in floors-apart.js: nothing in the home is moved,
   each room is drawn by itself with the camera moved the other way, cut in the middle of its walls. What is outside the house keeps its place.
   A room can be more than a rectangle. It is cut into pieces with four sides, and all pieces of a room go the same way. */
import { THREE } from "../overview.js";
import { Apart, FAR, LOW, smooth } from "./floors-apart.js";
import { levelY } from "./floors.js";

const EPS = 0.02, OUT = 0.4, NEXT = 0.6;       // metres: the same line; how much of an outer wall goes with the room; how thick a wall between two rooms can be
const SLACK = 3, SLANT = 0.92, HALF = 1.3;     // what sticks out further than this is ground; the slant the view opens with; how high the walls are seen
const SLIVER = 0.005, BESIDE = 0.003;           // metres: what only touches a room is not in it; the cut goes just outside the line, for a side that lies exactly in the cut comes and goes with every turn
const GROUND = /^(mark_|ground)/;

/** A room as pieces between two heights in the drawing, each with a straight left and right side: { z0, z1, l0, l1, r0, r1 }, l0 and r0 at z0. */
export function piecesOf(room) {
  const box = room.box, p = room.poly;
  if (!p || p.length < 3) return box ? [{ z0: box[1], z1: box[3], l0: box[0], l1: box[0], r0: box[2], r1: box[2] }] : [];
  const zs = [...new Set(p.map((q) => Math.round(q[1] * 1000) / 1000))].sort((a, b) => a - b), out = [];
  for (let i = 0; i + 1 < zs.length; i++) {
    const a = zs[i], b = zs[i + 1]; if (b - a < 0.005) continue; const m = (a + b) / 2, x = [];
    p.forEach((q, j) => { const s = p[(j + 1) % p.length]; if ((q[1] <= m) === (s[1] <= m)) return; const at = (z) => q[0] + (s[0] - q[0]) * (z - q[1]) / (s[1] - q[1]); x.push({ m: at(m), a: at(a), b: at(b) }); });
    x.sort((q, s) => q.m - s.m);
    for (let j = 0; j + 1 < x.length; j += 2) {
      const n = { z0: a, z1: b, l0: x[j].a, l1: x[j].b, r0: x[j + 1].a, r1: x[j + 1].b }, up = out.find((o) => straight(o, n)); if (up) Object.assign(up, { z1: b, l1: n.l1, r1: n.r1 }); else out.push(n);
    }
  }
  return out;
}
/** n goes on where o ends, with the same sides. */
const straight = (o, n) => { const s = (a, b, z) => (b - a) / z, u = o.z1 - o.z0, v = n.z1 - n.z0; return Math.abs(o.z1 - n.z0) < 0.006 && Math.abs(o.l1 - n.l0) < 0.006 && Math.abs(o.r1 - n.r0) < 0.006 && Math.abs(s(o.l0, o.l1, u) - s(n.l0, n.l1, v)) < 0.01 && Math.abs(s(o.r0, o.r1, u) - s(n.r0, n.r1, v)) < 0.01; };
const span = (q) => [Math.min(q.l0, q.l1), q.z0, Math.max(q.r0, q.r1), q.z1];
const sides = (q, z) => { const t = Math.min(1, Math.max(0, (z - q.z0) / (q.z1 - q.z0 || 1))); return [q.l0 + (q.l1 - q.l0) * t, q.r0 + (q.r1 - q.r0) * t]; };
const has = (q, x, z, m = 0) => { if (z < q.z0 - m || z > q.z1 + m) return false; const [l, r] = sides(q, z); return x >= l - m && x <= r + m; };

const PART = 0.5;   // metres: a shorter part of a side is not worth a piece of its own
const upright = (q) => Math.abs(q.l0 - q.l1) < 0.006 && Math.abs(q.r0 - q.r1) < 0.006;
/** A side that is a wall to another room for a part of the way and an outer wall for the rest is cut where the other room ends: otherwise the whole wall is halved, and its windows and what hangs on it are left in the air. rooms: one list of pieces each, the same is given back. */
export function splitOf(rooms) {
  const all = rooms.flat(), cuts = (b, own, a, side) => {   // a: the axis the side runs along, side: 0 its first side, 1 its last. The parts that have a room beyond them
    const c = 1 - a, line = b[side ? c + 2 : c], met = all.filter((o) => o !== own).map(span).filter((o) => { const d = side ? o[c] - line : line - o[c + 2]; return d > -0.1 && d < NEXT; }).map((o) => [Math.max(b[a], o[a]), Math.min(b[a + 2], o[a + 2])]).filter(([p, q]) => q - p > 0.05).sort((p, q) => p[0] - q[0]);
    const out = []; let at = b[a]; for (const [p, q] of [...met, [b[a + 2], b[a + 2]]]) { if (p - at >= PART) out.push(at, p); at = Math.max(at, q); }   // the ends of the parts that are outer wall
    return out;
  };
  return rooms.map((l) => l.flatMap((q) => {
    if (!upright(q)) return [q]; const b = span(q), inner = (a) => [...new Set([...cuts(b, q, a, 0), ...cuts(b, q, a, 1)].map((v) => Math.round(v * 1e3) / 1e3))].filter((v) => v - b[a] >= PART && b[a + 2] - v >= PART).sort((p, r) => p - r).reduce((o, v) => (o.length && v - o[o.length - 1] < PART ? o : [...o, v]), []);
    const xs = [q.l0, ...inner(0), q.r0], zs = [q.z0, ...inner(1), q.z1]; if (xs.length + zs.length === 4) return [q];
    return zs.slice(1).flatMap((z1, j) => xs.slice(1).map((x1, k) => ({ ...q, z0: zs[j], z1, l0: xs[k], l1: xs[k], r0: x1, r1: x1 })));
  }));
}

/** How much of the wall goes with each side of every piece, [left, right, first, last]: half of a wall between two rooms, all of an outer one. */
export function edgesOf(pieces) {
  const near = (q, at, dir) => {
    let least = null; for (const t of [0.04, 0.27, 0.5, 0.73, 0.96]) { const [x, z] = at(t); for (let d = EPS; d <= NEXT; d += 0.04) if (pieces.some((o) => o !== q && has(o, x + dir[0] * d, z + dir[1] * d))) { least = Math.min(least ?? 9, d - EPS); break; } }
    return least == null ? OUT : least / 2;
  };
  return pieces.map((q) => [near(q, (t) => [q.l0 + (q.l1 - q.l0) * t, q.z0 + (q.z1 - q.z0) * t], [-1, 0]), near(q, (t) => [q.r0 + (q.r1 - q.r0) * t, q.z0 + (q.z1 - q.z0) * t], [1, 0]),
    near(q, (t) => [q.l0 + (q.r0 - q.l0) * t, q.z0], [0, -1]), near(q, (t) => [q.l1 + (q.r1 - q.l1) * t, q.z1], [0, 1])]);
}

/** Where each room goes, [x, z] in metres. rooms: one list of pieces each. Two rooms that share a wall get the gap between them, every room keeps its side of the others, and one with room to spare stands in the middle of it. */
export function placesOf(rooms, gap) {
  const n = rooms.length, box = rooms.map((l) => l.map(span)), axis = (a) => {
    const c = 1 - a, want = [];   // [first, second, layers between, how much says so]
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) {
      let touch = 0; for (const p of box[i]) for (const q of box[j]) { const along = Math.min(p[c + 2], q[c + 2]) - Math.max(p[c], q[c]), d = q[a] - p[a + 2]; if (along > 0.3 && d > -0.1 && d < NEXT) touch = Math.max(touch, along); }
      if (touch) want.push([i, j, 1, touch]);
      else if (Math.max(...box[i].map((p) => p[a + 2])) <= Math.min(...box[j].map((q) => q[a])) + 0.1) want.push([i, j, 0, 0]);
    }
    want.sort((p, q) => q[3] - p[3]); const next = rooms.map(() => []), reaches = (from, to, seen = new Set()) => from === to || !seen.has(from) && (seen.add(from), next[from].some(([k]) => reaches(k, to, seen)));
    for (const [i, j, w] of want) if (!reaches(j, i)) next[i].push([j, w]);   // a room round another one cannot be on both sides of it: the longest wall decides
    const early = rooms.map(() => 0), late = []; for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) for (const [j, w] of next[i]) early[j] = Math.max(early[j], early[i] + w);
    const last = Math.max(0, ...early); for (let i = 0; i < n; i++) late[i] = last;
    for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) for (const [j, w] of next[i]) late[i] = Math.min(late[i], late[j] - w);
    return early.map((e, i) => ((e + late[i]) / 2 - last / 2) * gap);
  };
  const x = axis(0), z = axis(1); return rooms.map((_, i) => [x[i], z[i]]);
}

/** The rooms of a floor as they are named: the parts of a room that is several rooms in the model go together. Gives lists of rooms. */
export function roomsOf(data, storey) {
  const on = new Map((data.room || []).filter((r) => (r.storey || 0) === storey && (r.box || r.poly)).map((r) => [r.id, r])), out = [];
  for (const g of data.roomGroups || []) { const l = g.room.map((id) => on.get(id)).filter(Boolean); l.forEach((r) => on.delete(r.id)); if (l.length) out.push(l); }
  return [...out, ...[...on.values()].map((r) => [r])];
}

/** A soft light on the ground round a room that has come loose. boxes: the pieces of one room where it ends up, [x0, z0, x1, z1]. One flat sheet, and how light it is depends on how far it is to the nearest piece. */
// Bias only overlays, by depth units rather than metres. A slope bias would
// pull light through furniture at grazing angles.
const overlay = { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 };
const GLOW = 1.1, MOST = 8, WARM = 0xffd08a;
export function glowOf(boxes, y) {
  const l = boxes.slice(0, MOST), [x0, z0, x1, z1] = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min(...l.map((b) => b[i])) - GLOW : Math.max(...l.map((b) => b[i])) + GLOW));
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...overlay, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { boxes: { value: Array.from({ length: MOST }, (_, i) => new THREE.Vector4(...(l[i] || l[0]))) }, colour: { value: new THREE.Color(WARM) }, light: { value: 0 } },
    vertexShader: "varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec4 boxes[${MOST}]; uniform vec3 colour; uniform float light; varying vec2 at;
      void main() { float d = 99.0; for (int i = 0; i < ${MOST}; i++) { vec2 o = max(max(boxes[i].xy - at, at - boxes[i].zw), 0.0); d = min(d, length(o)); }
        float t = clamp(1.0 - d / ${GLOW.toFixed(2)}, 0.0, 1.0); gl_FragColor = vec4(colour, light * (0.75 * t * t + 0.25 * (1.0 - smoothstep(0.04, 0.1, d)))); #include <colorspace_fragment>
      }`.replace("; #include", ";\n#include") }));
  m.name = "ground_room_glow"; m.raycast = () => {}; m.renderOrder = 5; return m;
}

const boxOf = new THREE.Box3(), away = new THREE.Vector3(), mid = new THREE.Vector3(), NONE = [];
export class RoomsApart extends Apart {
  setup() {
    const k = this.k, { n, base = 0 } = this.info, s = this.storey, rooms = roomsOf(k._data, s); this.slant = SLANT;
    const own = splitOf(rooms.map((l) => l.flatMap(room => piecesOf(room).map(q => ({ ...q, room }))))), all = own.flat(), wide = this.reach ? Math.max(this.reach[2] - this.reach[0], this.reach[3] - this.reach[1]) : 10;
    this.gap = Math.min(2, Math.max(1.2, wide * 0.1)); const to = placesOf(own, this.gap), edge = edgesOf(all);
    this.pieces = own.flatMap((l, i) => l.map((q) => ({ ...q, to: to[i] }))); this.pieces.forEach((q, i) => { q.edge = edge[i]; const b = span(q); q.box = [b[0] - q.edge[0], b[1] - q.edge[2], b[2] + q.edge[1], b[3] + q.edge[3]]; });
    this.floor = rooms.length ? Math.min(...rooms.flat().map((r) => r.y || 0)) : base; this.low = s > 0 ? levelY(this.info, s) - LOW : -FAR; this.high = n > 1 ? levelY(this.info, s + 1) - LOW : FAR;
    this.outside = this.pieces.length; this.layers = [this.outside, ...this.pieces.keys()];
  }
  /** What is drawn as one mesh can lie in several rooms and in the garden: meanwhile each thing is drawn by itself. */
  start() {
    this.k._pSam?.apart(); const by = this.pieces.reduce((m, q) => m.set(q.to, [...(m.get(q.to) || []), q]), new Map());
    this.glows = [...by].map(([to, l]) => { const m = glowOf(l.map((q) => q.box), (l[0].floor ?? this.floor) + 0.012); m.userData.to = to; m.userData.piece = this.pieces.indexOf(l[0]); this.k._scen.add(m); return m; }); super.start();
  }
  stop(flying) { if (!this.stopped) { this.k._pSam?.together(); for (const m of this.glows || []) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } } super.stop(flying); }
  signs() { this.box = { remove() {} }; }
  putSigns() {} names3d() {}

  // ---- where things are ----
  floorAt(x, y, z) {
    let best = this.outside, far = Infinity;
    this.pieces.forEach((q, i) => { if (far === 0 || y < q.low || y >= q.high || !has(q, x, z, OUT) || x < q.box[0] || x > q.box[2] || z < q.box[1] || z > q.box[3]) return; const [l, r] = sides(q, z), d = Math.max(0, l - x, x - r, q.z0 - z, z - q.z1); if (d < far) { far = d; best = i; } });
    return best;
  }
  move(i) { const q = this.pieces[i], e = q && smooth(this.e); return q ? away.set(q.to[0] * e, 0, q.to[1] * e) : away.set(0, 0, 0); }
  focusAreas() {
    return this.areas ||= this.pieces.map((q, layer) => ({
      room: q.room, layer, y: q.room.y ?? this.floor, contains: (x, z) => has(q, x, z)
    }));
  }
  on(q, i) { return q.at.includes(i); }
  /** Which pieces a thing is drawn in. Outside is what lies mostly outside the rooms, and it steps aside where a room comes to stand. */
  where(o) {
    const m = o.matrixWorld.elements, was = (this.known ||= new WeakMap()).get(o), g = o.geometry; if (was && !o.isInstancedMesh && was.g === g && was.m.every((v, i) => v === m[i])) return was.is;
    const is = this.find(o);
    // SceneLook owns a separate material per mark. Leave vertical washes
    // and furniture edges alone, even when only one wall is visible.
    if (o.name === "look_room" && o.isMesh && g?.boundingBox && g.boundingBox.min.y === g.boundingBox.max.y)
      Object.assign(o.material, overlay);
    if (!o.isSprite) is.whole = false;   // a glow is in one room and cannot be cut: it goes with the others, for the rooms come one by one from the back
    this.known.set(o, { g, m: m.slice(), is }); return is;
  }
  find(o) {
    const g = o.isSprite ? null : o.isInstancedMesh ? o : o.geometry, whole = o.isSprite || [].concat(o.material).some((x) => x && x.isShaderMaterial && !x.clipping), out = [this.outside];
    if (GROUND.test(o.name || "") || o.userData.ground || this.k._scen5?.parts?.includes?.(o)) return { at: out, whole };
    if (g) { if (!g.boundingBox) g.computeBoundingBox(); boxOf.copy(g.boundingBox); if (boxOf.isEmpty() || !Number.isFinite(boxOf.max.y - boxOf.min.y)) return { at: out, whole }; boxOf.applyMatrix4(o.matrixWorld); }
    else if (o.isSprite) { mid.setFromMatrixPosition(o.matrixWorld); boxOf.min.copy(mid); boxOf.max.copy(mid); } else return { at: out, whole };
    const a = boxOf.min, b = boxOf.max, [x0, z0, x1, z1] = this.reach;
    if (a.x < x0 - SLACK || b.x > x1 + SLACK || a.z < z0 - SLACK || b.z > z1 + SLACK) return { at: this.inWay(a, b) ? NONE : out, whole };
    if (whole) { const i = this.floorAt((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), y = (a.y + b.y) / 2; return i === this.outside ? { at: this.inWay(a, b) ? NONE : out, whole } : { at: y < this.low || y > this.high ? NONE : [i], whole }; }
    const at = []; let share = 0; const w = Math.max(b.x - a.x, 0.02), d = Math.max(b.z - a.z, 0.02);
    this.pieces.forEach((q, i) => { const u = Math.min(a.x + w, q.box[2]) - Math.max(a.x, q.box[0]), v = Math.min(a.z + d, q.box[3]) - Math.max(a.z, q.box[1]); if (!(b.y < q.low || a.y >= q.high) && u > SLIVER && v > SLIVER) { at.push(i); share += u * v; } });
    if (share < 0.35 * w * d) return { at: this.inWay(a, b) ? NONE : out, whole };
    return { at: b.y <= this.low || a.y >= this.high ? NONE : at, whole };
  }
  /** Something outside that is not the ground, where a room comes to stand. What goes round the whole plot stays. */
  inWay(a, b) {
    if (b.y < this.floor + 0.05 || (b.x - a.x) * (b.z - a.z) > 80) return false;
    return this.pieces.some(({ box: q, to }) => a.x < q[2] + to[0] && b.x > q[0] + to[0] && a.z < q[3] + to[1] && b.z > q[1] + to[1]);
  }

  // ---- the picture ----
  /** The rooms furthest away come first, so that a glow lies over what is behind it. */
  order(cam) {
    const e = smooth(this.e); for (const m of this.glows) { m.position.copy(this.move(m.userData.piece)); m.material.uniforms.light.value = e * e; m.updateMatrixWorld(); }
    const c = cam.position, far = (i) => { const q = this.pieces[i], b = q.box, m = this.move(i); return Math.hypot((b[0] + b[2])/2 + m.x - c.x, (b[1] + b[3])/2 + m.z - c.z, (q.floor ?? this.floor) + m.y - c.y); };
    this.layers = [this.outside, ...[...this.pieces.keys()].sort((a, b) => far(b) - far(a))]; this.cast = false;
  }
  /** The garden has the shadows of what stands in it, and none of a house that is not there. Then the shadows are made once more, of the whole home as it is, for all the rooms.
      A camera that sees nothing makes them: the renderer has no other way. Answers whether pass i makes its own. */
  shadows(i, list, still, scene, cam) {
    if (i === this.outside) return true; if (this.cast) return false; this.cast = true;
    const r = this.r, own = r.clippingPlanes, up = (this.blind ||= new THREE.OrthographicCamera(-0.01, 0.01, 0.01, -0.01, 0.01, 0.02)); if (r.shadowMap.enabled === false) return false;
    for (const q of list) q.o.layers.mask = q.mask; for (const [o] of still) o.shadow.needsUpdate = true;
    up.position.set(0, 9e4, 0); up.rotation.set(Math.PI / 2, 0, 0); up.layers.mask = cam.layers.mask; up.updateMatrixWorld();
    r.clippingPlanes = []; r.autoClear = false; r.shadowMap.autoUpdate = true; scene.background = null; try { this.render.call(r, scene, up); } finally { r.clippingPlanes = own; } return false;
  }
  cut(i) {
    const p = this.planes, q = this.pieces[i], set = (j, x, z, c) => { p[j].normal.set(x, 0, z); p[j].constant = c + BESIDE; };
    if (!q) { for (let j = 0; j < 6; j++) p[j].constant = FAR; return; }
    p[0].constant = -(q.low ?? this.low); p[1].constant = q.high ?? this.high; const [l, r, a, b] = q.edge, d = q.z1 - q.z0;
    const L = Math.hypot(d, q.l1 - q.l0), R = Math.hypot(d, q.r1 - q.r0), lx = d / L, lz = -(q.l1 - q.l0) / L, rx = -d / R, rz = (q.r1 - q.r0) / R;
    set(2, lx, lz, l - (lx * q.l0 + lz * q.z0)); set(3, rx, rz, r - (rx * q.r0 + rz * q.z0)); set(4, 0, 1, a - q.z0); set(5, 0, -1, b + q.z1);
  }

  // ---- the finger ----
  /** Only the rooms that the ray goes through where they are seen. */
  under(e) {
    const ray = super.ray(e, this.outside).ray, low = Math.max(this.low, this.floor - 1), high = Math.min(this.high, this.floor + 6);
    return this.layers.filter((i) => { const q = this.pieces[i]; if (!q) return true; const m = this.move(i); boxOf.min.set(q.box[0] + m.x, q.low != null ? q.low + m.y : low, q.box[1] + m.z); boxOf.max.set(q.box[2] + m.x, q.high != null ? q.high + m.y : high, q.box[3] + m.z); return ray.intersectsBox(boxOf); });
  }
  first(ray, i, goal) {
    return ray.intersectObjects(goal, false).find((x) => { const { x: a, y, z } = x.point; if (this.floorAt(a, y, z) !== i || y < this.low || y > this.high || this.k._throughWall(x)) return false; return i !== this.outside || this.where(x.object).at.includes(i); });
  }
  outline() { return this.pieces.flatMap(({ box: b, to }) => [0, HALF].flatMap((y) => [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(([x, z]) => new THREE.Vector3(x + to[0], this.floor + y, z + to[1])))); }
}

/** All rooms share the floor's camera offset. Heights remain model heights
 * for cuts and hit testing, even when two rooms have identical outlines. */
export class AllRooms extends RoomsApart {
  setup() {
    const gap = this.gap, pitch = this.slant, pieces = [];
    this.bounds = [];
    for (let i=0; i<this.info.n; i++) {
      this.storey = i;
      super.setup();
      const floor = levelY(this.info,i), low = floor-LOW, high = levelY(this.info,i+1)-LOW;
      const groups = new Map();
      for (const q of this.pieces) {
        Object.assign(q,{floor,low,high,level:i});
        if (!groups.has(q.to)) groups.set(q.to,[]);
        groups.get(q.to).push(q.box);
        pieces.push(q);
      }
      const extent = boxes => [Math.min(...boxes.map(b=>b[0])), Math.min(...boxes.map(b=>b[1])),
        Math.max(...boxes.map(b=>b[2])), Math.max(...boxes.map(b=>b[3]))];
      // Keep each room intact, including all bands of a concave outline.
      const cells = [...groups].map(([to,boxes])=>({to,b:extent(boxes)}));
      if (!cells.length) { this.bounds.push(this.reach); continue; }
      cells.sort((a,b)=>a.b[1]-b.b[1] || a.b[0]-b.b[0]);
      // Rows as in the drawing, each as deep as its deepest room. The row length that shows the rooms largest wins:
      // on a picture that is not wide the floors stand one above the other, so each has its share of the height.
      const pad = 1.4, share = this.aspect * (this.aspect < 1.65 ? this.info.n : 1), wide = b => b[2]-b[0], deep = b => b[3]-b[1];
      let best = null;
      for (let count=1; count<=cells.length; count++) {
        const limit = cells.reduce((sum,{b})=>sum+wide(b)+pad,0)/count + .01, rows = [];
        for (const cell of cells) {
          const row = rows.at(-1);
          if (row && row.w + pad + wide(cell.b) <= Math.max(limit, row.w)) { row.w += pad + wide(cell.b); row.d = Math.max(row.d, deep(cell.b)); row.cells.push(cell); }
          else rows.push({w:wide(cell.b),d:deep(cell.b),cells:[cell]});
        }
        const w = Math.max(...rows.map(r=>r.w)), d = rows.reduce((sum,r)=>sum+r.d+pad,-pad), cost = Math.max(w/share, d);
        if (!best || cost < best.cost - 1e-9) best = {cost,rows,d};
      }
      const cx = (this.reach[0]+this.reach[2])/2, cz = (this.reach[1]+this.reach[3])/2;
      let z = cz - best.d/2;
      for (const row of best.rows) {
        let x = cx - row.w/2;
        for (const {to,b} of row.cells.sort((a,b)=>a.b[0]-b.b[0])) {
          to[0] = x - b[0]; to[1] = z + (row.d-deep(b))/2 - b[1]; x += wide(b) + pad;
        }
        z += row.d + pad;
      }
      this.bounds.push(extent(cells.map(({to,b})=>b.map((v,j)=>v+to[j%2]))));
    }
    this.pieces = pieces;
    this.low = this.base-LOW; this.high = levelY(this.info,this.info.n)-LOW; this.floor = this.base;
    this.gap = gap; this.slant = pitch;
    this.outside = pieces.length; this.layers = [this.outside,...pieces.keys()];
  }
  ground(i) { return this.bounds[i]; }
  move(i) {
    const q = this.pieces[i];
    if (!q) return away.set(0,0,0);
    const step = this.steps[q.level];
    return away.set(step.x+q.to[0],step.y,step.z+q.to[1]).multiplyScalar(smooth(this.e));
  }
  outline() { return Apart.prototype.outline.call(this); }
  signs() { Apart.prototype.signs.call(this); }
  putSigns() { Apart.prototype.putSigns.call(this); }
  names3d() { Apart.prototype.names3d.call(this); }
}
