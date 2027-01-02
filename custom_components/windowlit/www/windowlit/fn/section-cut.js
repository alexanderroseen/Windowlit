

import { THREE } from "../overview.js";

const SKIP_BIG = 150;

// The cut surface reads as on a floor plan: walls get one even fill, lighter than any unlit floor, and a dark contour around the whole wall.
// The contour gives 3:1 against light and lit floors, the fill against dark ones. Layers inside a wall (lining, corners) get no lines of their own,
// otherwise a solid wall looks like two thin parallel lines. Furniture keeps its own colour, darkened, without a contour.
const WALL_DAY = 0xefe9dd, WALL_NIGHT = 0xa89e8d, CONTOUR = 0x1d1916, ON_SIDE = 0.015;
const isWall = (o) => /^(vagg|samling_v\||samlat_(vagg|wall))/.test(o.name || "");   // the card merges the walls into one mesh per material (samling_v|…)

// segs = [[x, y, z], [x, y, z]] with the outside of the wall on the right hand. A point is inside when the walls wind around it, so walls that
// overlap or lie in the same mesh count as one solid, and only the outline of the whole is drawn.
export function contour(segs) {
  const S = segs.filter(([a, b]) => a[2] !== b[2]), CELL_Z = 0.25, rows = new Map(), out = [];
  for (const s of S) for (let r = Math.floor(Math.min(s[0][2], s[1][2]) / CELL_Z); r <= Math.floor(Math.max(s[0][2], s[1][2]) / CELL_Z); r++) (rows.get(r) || rows.set(r, []).get(r)).push(s);
  const solid = (x, z) => { let w = 0;
    for (const [a, b] of rows.get(Math.floor(z / CELL_Z)) || []) if ((a[2] > z) !== (b[2] > z) && x < a[0] + (z - a[2]) / (b[2] - a[2]) * (b[0] - a[0])) w += b[2] > a[2] ? 1 : -1;
    return w !== 0; };
  for (const [a, b] of segs) {
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz); if (l < 0.02 || l > 60) continue;
    const n = Math.max(1, Math.ceil(l / 0.05)), nx = -dz / l * ON_SIDE, nz = dx / l * ON_SIDE; let from = null;
    for (let i = 0; i <= n; i++) {   // a wall that another wall meets loses its contour only where they touch
      const t = (i + 0.5) / n, x = a[0] + dx * t, z = a[2] + dz * t, edge = i < n && solid(x + nx, z + nz) !== solid(x - nx, z - nz);
      if (edge && from == null) from = i / n;
      if (!edge && from != null) { out.push(a[0] + dx * from, a[1], a[2] + dz * from, a[0] + dx * i / n, a[1], a[2] + dz * i / n); from = null; }
    }
  }
  return out;
}

// The cap shows the inside of a cut solid. Which side of the triangles that is depends on the export, so it is read from the signed volume.
export function insideOut(geometry) {
  const p = geometry.attributes.position, i = geometry.index, n = i ? i.count : p.count; let v = 0;
  for (let t = 0; t < n; t += 3) { const [a, b, c] = i ? [i.getX(t), i.getX(t + 1), i.getX(t + 2)] : [t, t + 1, t + 2];
    v += p.getX(a) * (p.getY(b) * p.getZ(c) - p.getZ(b) * p.getY(c)) - p.getY(a) * (p.getX(b) * p.getZ(c) - p.getZ(b) * p.getX(c)) + p.getZ(a) * (p.getX(b) * p.getY(c) - p.getY(b) * p.getX(c)); }
  return v < 0;
}

// the light of the lamps on the ground (light-map.js) is one sheet over the whole garden. It is no part of the house: cut round it, the lamps by the path had no light when some lamp was on as the picture was begun
const onGround = (o) => /^ljuskarta_/.test(o.name || "");
const isLit = (m) => m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial;
const LINES = /^look_edges?$/;   // the lines of a theme (scene-look.js) end where their part ends

// whole: parts that are never cut, such as a car.
// around: [x0, z0, x1, z1], for a view somebody looks at and not for a picture. Only what stands there is cut, so that the trees of the garden are whole, signs and
// layers are left alone, and the surfaces of the cut are drawn as one mesh a side: what stands still can be drawn as one again (merged-meshes.js).
export function snitt(k, { h = 1.0, crown = 0x3a332c, hus = null, around = null, whole = [], rooms = null, margin = 1.5 } = {}) {
  snittAv(k);
  k._pSam?.apart();   // the parts that are drawn as one are cut and capped one by one
  const sc = k._scen, plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), h), list = [], caps = [], box = new THREE.Box3(), sz = new THREE.Vector3();
  if (k._renderer) k._renderer.localClippingEnabled = true;
  sc.updateMatrixWorld(true);
  const kept = new Set(); for (const w of whole) w.traverse((o) => kept.add(o));
  sc.traverseVisible((o) => { if (o.isMesh && !kept.has(o) && !onGround(o) && o.geometry && o.visible && !o.userData.snittKap && (!around || [].concat(o.material || []).some(isLit))) list.push(o); });
  const joined = around && new JoinedCaps(), moving = around && new Set([...(k._opening || []).map((o) => o.pivot), ...(k._gates || []).flatMap((g) => g.meshes || [])]);
  const moves = (o) => { for (let p = o; p; p = p.parent) if (moving.has(p)) return true; return false; };

  const previous = new Map();
  function applyCut(material, planes) {
    if (!previous.has(material)) previous.set(material, {
      clippingPlanes: material.clippingPlanes, clipIntersection: material.clipIntersection, clipShadows: material.clipShadows
    });
    material.clippingPlanes = planes;
    material.clipIntersection = !!around;
    material.clipShadows = true;
    material.needsUpdate = true;
  }
  const sides = hus ? [new THREE.Plane(new THREE.Vector3(1, 0, 0), -(hus[0] - margin)), new THREE.Plane(new THREE.Vector3(-1, 0, 0), hus[2] + margin),
    new THREE.Plane(new THREE.Vector3(0, 0, 1), -(hus[1] - margin)), new THREE.Plane(new THREE.Vector3(0, 0, -1), hus[3] + margin)] : [];
  const planes = around ? [plane, new THREE.Plane(new THREE.Vector3(-1, 0, 0), around[0]), new THREE.Plane(new THREE.Vector3(1, 0, 0), -around[2]),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), around[1]), new THREE.Plane(new THREE.Vector3(0, 0, 1), -around[3])] : [plane, ...sides];
  const outside = (b) => around && (b.max.x < around[0] || b.min.x > around[2] || b.max.z < around[1] || b.min.z > around[3]);
  const night = Math.min(1, Math.max(0, k._night || 0)), fill = new THREE.Color(WALL_DAY).lerp(new THREE.Color(WALL_NIGHT), night);
  const capMats = new Map(), cr = new THREE.Color(crown);
  const capOf = (ms, wall, turned) => { const m0 = ms[0], key = (wall ? "wall" : m0.uuid) + (turned ? "-" : ""); let c = capMats.get(key);
    if (!c) { c = new THREE.MeshBasicMaterial({ color: wall ? fill : m0.color ? m0.color.clone().multiplyScalar(0.3 - 0.14 * night) : cr, side: turned ? THREE.FrontSide : THREE.BackSide, clippingPlanes: planes, clipIntersection: !!around, fog: false }); capMats.set(key, c); } return c; };
  const done = new Set(), walls = [];
  for (const o of list) {
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); box.getSize(sz);
    if (Math.max(sz.x, sz.z) > SKIP_BIG || outside(box)) continue;
    if (box.min.y >= h || box.max.y <= h) {
      if (sides.length && box.max.y > 0.12 && box.min.y < h) for (const m of [].concat(o.material || [])) if (!done.has(m)) { done.add(m); applyCut(m, sides); }
      continue; }
    for (const m of [].concat(o.material || [])) { if (!done.has(m) || m.clippingPlanes === sides) { done.add(m); applyCut(m, planes); } }
    const solid = [].concat(o.material || []).every((m) => !m.transparent && m.opacity >= 1 && !m.isMeshBasicMaterial);
    if (o.isInstancedMesh || o.isSkinnedMesh || !solid) continue;
    const cap = capOf([].concat(o.material), isWall(o), insideOut(o.geometry));
    if (joined && !moves(o)) { joined.add(o, cap); if (isWall(o)) outline(o, h, walls); continue; }
    const c = new THREE.Mesh(o.geometry, cap); c.userData.snittKap = true; c.castShadow = false; c.receiveShadow = false; c.renderOrder = o.renderOrder + 0.5;
    o.add(c); caps.push(c);
    if (isWall(o)) outline(o, h, walls);
  }

  for (const o of list) {
    box.copy(o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox)).applyMatrix4(o.matrixWorld);
    if (box.min.y < h || outside(box)) continue;
    for (const m of [].concat(o.material || [])) if (!done.has(m) || m.clippingPlanes === sides) { done.add(m); applyCut(m, planes); }
  }

  if (around) sc.traverse((o) => { if (o.isLine && LINES.test(o.name) && !kept.has(o) && !done.has(o.material)) { done.add(o.material); applyCut(o.material, planes); } });
  if (joined) for (const c of joined.meshes(planes)) { sc.add(c); caps.push(c); }

  const segs = contour(walls);
  if (segs.length) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(segs, 3));
    const ln = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: CONTOUR, transparent: true, opacity: 0.9, clippingPlanes: sides, fog: false, depthWrite: false }));
    ln.userData.snittKap = true; ln.frustumCulled = false; ln.renderOrder = 5; sc.add(ln); caps.push(ln); }
  const undo = [], ute = hus ? dampaUte(k, hus, h, undo) : 0;
  const also = (m) => { if (!done.has(m)) { done.add(m); applyCut(m, planes); } };   // light on a wall whose lamp was off when the house was cut: it hung where the wall had been
  k._snitt = { plane, caps, joined: !!around, previous, capMats: [...capMats.values()], undo, also };
  if (around) k._pSam?.together();
  return { klippta: done.size, kapor: caps.length, ute };
}

/** The cut surfaces of many parts in one mesh a side, with the colour of each part in its corners. */
class JoinedCaps {
  constructor() { this.sides = new Map(); }
  add(o, cap) { (this.sides.get(cap.side) || this.sides.set(cap.side, []).get(cap.side)).push({ o, colour: cap.color, order: o.renderOrder }); }
  meshes(planes) {
    return [...this.sides].map(([side, l]) => {
      const count = (g) => (g.index ? g.index.count : g.attributes.position.count), n = l.reduce((s, { o }) => s + count(o.geometry), 0), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), v = new THREE.Vector3(); let i = 0;
      for (const { o, colour } of l) { const p = o.geometry.attributes.position, x = o.geometry.index, flip = o.matrixWorld.determinant() < 0;
        for (let t = 0, e = count(o.geometry); t < e; t++, i += 3) { const at = flip ? t - t % 3 + [0, 2, 1][t % 3] : t; v.fromBufferAttribute(p, x ? x.getX(at) : at).applyMatrix4(o.matrixWorld).toArray(pos, i); colour.toArray(col, i); } }
      const g = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pos, 3)).setAttribute("color", new THREE.BufferAttribute(col, 3));
      const c = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side, clippingPlanes: planes, clipIntersection: true, fog: false }));
      c.name = "cut_surfaces"; c.userData.snittKap = c.userData.own = true; c.castShadow = c.receiveShadow = false; c.renderOrder = 0.5; c.raycast = () => {}; return c;
    });
  }
}

function outline(o, h, out) {
  const pos = o.geometry.attributes.position, idx = o.geometry.index, m = o.matrixWorld.elements, n = idx ? idx.count : pos.count, P = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const at = (i, v) => { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    v[0] = m[0] * x + m[4] * y + m[8] * z + m[12]; v[1] = m[1] * x + m[5] * y + m[9] * z + m[13]; v[2] = m[2] * x + m[6] * y + m[10] * z + m[14]; };
  for (let t = 0; t < n; t += 3) {
    for (let j = 0; j < 3; j++) at(idx ? idx.getX(t + j) : t + j, P[j]);
    const a = P[0][1] - h, b = P[1][1] - h, c = P[2][1] - h; if ((a > 0 && b > 0 && c > 0) || (a < 0 && b < 0 && c < 0)) continue;
    const pts = [];
    for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) { const d = P[i][1] - h, e = P[j][1] - h; if ((d > 0) !== (e > 0) && d !== e) { const u = d / (d - e); pts.push([P[i][0] + (P[j][0] - P[i][0]) * u, h + 0.002, P[i][2] + (P[j][2] - P[i][2]) * u]); } }
    if (pts.length !== 2) continue;
    const [p, q, r] = P, ox = (q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]), oz = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);   // the triangle's outside
    out.push((pts[1][2] - pts[0][2]) * ox - (pts[1][0] - pts[0][0]) * oz > 0 ? pts : [pts[1], pts[0]]);
  }
}

export function snittAv(k) {
  const s = k._snitt; if (!s) return;
  if (s.joined) k._pSam?.apart();   // the parts drawn as one have copies of the cut
  for (const c of s.caps) { if (c.parent) c.parent.remove(c); if (c.isLineSegments || c.userData.own) { c.geometry.dispose(); c.material.dispose(); } }
  for (const [material, state] of s.previous) { Object.assign(material, state); material.needsUpdate = true; }
  for (const m of s.capMats) m.dispose();
  for (const f of s.undo.reverse()) f();
  k._snitt = null;
  if (s.joined) k._storeyClip?.sweep();   // the floor may have been changed meanwhile
  k._pSam?.together();
}

export function fitView(k, box, { pitch = 50, az = 0, margin = 0.04, hojd = 1.0, aspect, rooms = null } = {}) {
  const cam = k._cam, V = cam.position.constructor, asp = aspect || cam.aspect, tf = Math.tan(cam.fov * Math.PI / 360);
  const [x0, z0, x1, z1] = box, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, p = pitch * Math.PI / 180, a = az * Math.PI / 180;
  const dir = new V(Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p));

  const corners = []; for (const b of (rooms && rooms.length ? rooms.map((r) => r.box) : [[x0, z0, x1, z1]])) for (const X of [b[0], b[2]]) for (const Z of [b[1], b[3]]) for (const Y of [0, hojd]) corners.push(new V(X, Y, Z));
  let tgt = new V(cx, hojd / 2, cz), d = Math.max(x1 - x0, z1 - z0) * 2.2, res = null;
  const ndc = () => {
    cam.position.copy(tgt).addScaledVector(dir, d); cam.lookAt(tgt); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const c of corners) { const q = c.clone().project(cam); a0 = Math.min(a0, q.x); a1 = Math.max(a1, q.x); b0 = Math.min(b0, q.y); b1 = Math.max(b1, q.y); }
    return [a0, a1, b0, b1];
  };
  for (let i = 0; i < 24; i++) {
    const [a0, a1, b0, b1] = ndc(), mx = (a0 + a1) / 2, my = (b0 + b1) / 2, hw = (a1 - a0) / 2, hh = (b1 - b0) / 2;
    const s = Math.max(hw, hh) / (1 - margin);
    const right = new V().setFromMatrixColumn(cam.matrixWorld, 0), up = new V().setFromMatrixColumn(cam.matrixWorld, 1);
    tgt.addScaledVector(right, mx * d * tf * asp).addScaledVector(up, my * d * tf); d *= s;
    res = [a0, a1, b0, b1];
    if (Math.abs(s - 1) < 0.002 && Math.abs(mx) < 0.002 && Math.abs(my) < 0.002) break;
  }
  const [a0, a1, b0, b1] = ndc();
  return { pos: cam.position.toArray(), mal: tgt.toArray(), ndc: [a0, a1, b0, b1] };
}

function dampaUte(k, box, h, undo) {
  const V = k._cam.position.constructor, b = new THREE.Box3(), hb = new THREE.Box3(new V(box[0] - 1, -5, box[1] - 1), new V(box[2] + 1, 50, box[3] + 1)); let n = 0;
  k._scen.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.geometry || o.userData.snittKap || onGround(o)) return;
    const ms = [].concat(o.material || []), m = ms[0]; if (!m || !(m.blending === THREE.AdditiveBlending || m.transparent) || m.isMeshBasicMaterial && /sky|dome/i.test(o.name)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    if (b.max.y > h || b.intersectsBox(hb) || b.max.x - b.min.x > 100) return;
    const add = m.blending === THREE.AdditiveBlending, hsl = {}; if (m.color) m.color.getHSL(hsl);
    if (!add || !m.color || hsl.s < 0.25) { o.visible = false; undo.push(() => { o.visible = true; }); n++; }
    else { const op = m.opacity, c = m.color.clone(); m.opacity *= 0.35; m.color.offsetHSL(0, -0.35, 0); undo.push(() => { m.opacity = op; m.color.copy(c); }); n++; }
  });
  return n;
}

// All pictures of a home lie the same way: the entrance downwards. A picture held upright turns the house only when it is so long that it would
// otherwise be small. A house that is nearly square stays as it lies in the others.
const LONG = 1.4;
export function frame(rooms, orient = "landscape") {
  const bx = rooms.filter((r) => r && r.box).map((r) => r.box); if (!bx.length) return null;
  const box = [Math.min(...bx.map((b) => b[0])), Math.min(...bx.map((b) => b[1])), Math.max(...bx.map((b) => b[2])), Math.max(...bx.map((b) => b[3]))];
  const cx = (box[0] + box[2]) / 2, cz = (box[1] + box[3]) / 2, ent = rooms.filter((r) => r && r.box && /^(entre|entry|entrance)/i.test(String(r.id)));
  let ex = 0, ez = 1; if (ent.length) { ex = ent.reduce((a, r) => a + (r.box[0] + r.box[2]) / 2, 0) / ent.length - cx; ez = ent.reduce((a, r) => a + (r.box[1] + r.box[3]) / 2, 0) / ent.length - cz; }
  if (Math.abs(ex) + Math.abs(ez) < 1e-6) { ex = 0; ez = 1; }
  const w = box[2] - box[0], d = box[3] - box[1], wideX = w >= d, long = Math.max(w, d) >= LONG * Math.min(w, d), horizontal = (orient === "landscape" || !long) === wideX, cand = horizontal ? [0, 180] : [90, 270];
  const score = (a) => Math.sin(a * Math.PI / 180) * ex + Math.cos(a * Math.PI / 180) * ez;
  return { box, az: cand.reduce((a, b) => (score(b) > score(a) ? b : a)) };
}

export function setup(k, rooms, { orient = "landscape", h = 1.0, pitch = 50, aspect, fit = true, margin, assign } = {}) {
  const f = frame(rooms, orient); if (!f) return null;
  const cam = k._cam, keep = [cam.aspect, cam.fov], r = snitt(k, { h, hus: fit ? f.box : null });
  let view = null;
  try { if (aspect) { cam.aspect = aspect; cam.fov = 30; cam.updateProjectionMatrix(); }
    if (fit) { view = fitView(k, f.box, { pitch, az: f.az, hojd: h, aspect: aspect || cam.aspect, rooms, margin }); (assign || ((v) => k.assignView(v.pos, v.mal)))(view); } }
  finally { [cam.aspect, cam.fov] = keep; cam.updateProjectionMatrix(); }
  return { ...f, view, r };
}
