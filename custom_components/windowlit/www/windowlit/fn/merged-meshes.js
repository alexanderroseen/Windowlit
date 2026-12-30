import { THREE } from "../overview.js";
import { textureName } from "./material-names.js";

// Parts that stand still are drawn as one mesh per kind of surface: a furnished home has hundreds, and each costs a draw call in the picture and
// one in the shadow. The colour of a part is written in its corners, so that all colours share a mesh; Ultra (standard materials) has one per material.
// The parts themselves stay where they are, unseen, for taps, names, moving and hiding. A part that changes is drawn by itself at once and joins again
// when it has been still for half a second; only the meshes it leaves and enters are built again.
const FAM = /^(hedge_|fm_|dack_|dackben_|sockel_|stigplatta|altantak_|granne_|garageport_|mark_|golv_|lampa_|samling_h\|(?!barr_))/;   // samling_h: what the card itself has put together in the house; trees.js looks after barr_
const OFTEN = /^(hedge|lampa|golv|mark|garageport)_/;   // changes more often than the furniture: in meshes of their own, so that a lamp does not cost a new mesh of the whole home
const REST_MS = 500, PLAIN = new Set(["position", "normal", "uv"]), hookless = THREE.Material.prototype.onBeforeCompile;
const paints = (t) => !!t.isMeshLambertMaterial;

// Everything that can change how a part looks. It is compared before every frame, for every part: numbers only, no strings and no colour conversion.
const look = ({ userData, visible, parent, geometry, position: p, rotation: q, scale: s, material: t }) => ({ low: userData.lowered, visible, parent, geometry, t, px: p.x, py: p.y, pz: p.z, qx: q.x, qy: q.y, qz: q.z, sx: s.x, sy: s.y, sz: s.z,
  r: t.color.r, g: t.color.g, b: t.color.b, er: t.emissive?.r, eg: t.emissive?.g, eb: t.emissive?.b, ei: t.emissiveIntensity, o: t.opacity, map: t.map, pf: t.polygonOffsetFactor, cp: t.clippingPlanes });
const same = (m, l) => {
  const t = m.material; if (t !== l.t || m.visible !== l.visible || m.parent !== l.parent || m.geometry !== l.geometry || m.userData.lowered !== l.low) return false;   // lowered: wall-follow.js
  const p = m.position; if (p.x !== l.px || p.y !== l.py || p.z !== l.pz) return false;
  const q = m.rotation; if (q.x !== l.qx || q.y !== l.qy || q.z !== l.qz) return false;
  const s = m.scale; if (s.x !== l.sx || s.y !== l.sy || s.z !== l.sz) return false;
  const c = t.color, e = t.emissive; if (c.r !== l.r || c.g !== l.g || c.b !== l.b || (e && (e.r !== l.er || e.g !== l.eg || e.b !== l.eb))) return false;
  return t.emissiveIntensity === l.ei && t.opacity === l.o && t.map === l.map && t.polygonOffsetFactor === l.pf && t.clippingPlanes === l.cp;
};

const free = (it) => { it.mat.visible = true; delete it.mat.userData.joined; it.m.castShadow = it.cs; };
/** Takes joined meshes away; their parts are drawn by themselves again. */
function split(S, groups) {
  if (!groups.length) return;
  const gone = new Set();
  for (const g of groups) { for (const it of g.it) { if (!S.resolve.delete(it)) free(it); } g.me.removeFromParent(); g.me.geometry.dispose(); gone.add(g.me.material); g.me.material.faded?.gone(); S.groups.delete(g.key); }
  S.k._allMat = S.k._allMat.filter((m) => !gone.has(m)); for (const m of gone) m.dispose();
}
const flat = (S) => { S.it = [...S.groups.values()].flatMap((g) => g.it); };

function fits(m, panes) {
  const t = m.material, g = m.geometry;
  if (!m.isMesh || !m.visible || !m.parent || !FAM.test(m.name || "") || panes.has(t) || Array.isArray(t) || !(t.visible || t.userData.joined) || m.userData.r || !g.attributes.position || !g.attributes.normal || (g.userData && g.userData.sides)) return false;
  const hook = t.faded && t.faded.hook === t.onBeforeCompile ? t.faded.before : t.onBeforeCompile;   // the screensaver fades what is outside the plot, a copy too
  if (((t.snowBefore || hook).wlOriginal || t.snowBefore || hook) !== (t.surfaceHook ? t.surfaceHook[0] : hookless)) return false;   // drawn in a way that a copy does not know
  // see-through parts are sorted by distance one by one, and a picture on a part needs its own coordinates. The lines of a theme (scene-look.js) are drawn by themselves and follow the part
  return !(t.transparent || t.map || m.children.some((c) => c.name !== "look_edge")) && Object.keys(g.attributes).every((n) => PLAIN.has(n));
}

export function collect(k) {
  const S = k._pSam || (k._pSam = { it: [], loose: [], groups: new Map(), k, t: 0, resolve: new Set(), off: false, apart: () => { clearTimeout(S.t); S.t = 0; S.off = true; split(S, [...S.groups.values()]); flat(S); }, together: () => { if (S.off) { S.off = false; later(S); } }, again: () => { if (!S.off) later(S); } });
  clearTimeout(S.t); S.t = 0;
  if (!k._pickGoal || S.off) { split(S, [...S.groups.values()]); flat(S); return; }
  if (!S.patched) {
    S.patched = true; const orig = k._drawNow;
    k._drawNow = function () { if (k._pSam) sync(k); return orig.call(this); };
  }
  sync(k, true);
  const panes = new Set((k._windowPane || []).map((x) => x.m)), shadow = new Map(S.it.filter((it) => !S.resolve.has(it)).map((it) => [it.m, it.cs]));
  const users = new Map(); for (const m of k._pickGoal) users.set(m.material, (users.get(m.material) || 0) + 1);
  for (const l of Object.values(k._mobPart || {})) for (const p of l) users.set(p.mesh.material, 2);   // its corners are moved one by one (ride-furniture.js)
  const grp = new Map();
  for (const m of k._pickGoal) {
    if (!fits(m, panes) || users.get(m.material) > 1) continue;   // a shared material cannot be hidden for one of them
    const t = m.material, cs = shadow.get(m) ?? m.castShadow, key = [OFTEN.exec(m.name)?.[1], m.parent.uuid, paints(t) ? t.surfaceHook && textureName(t.userData.nameLabel || "") : t.userData.nameLabel + t.color.getHex(), t.emissive ? t.emissive.getHex() : 0, t.emissiveIntensity, t.opacity, t.side, t.polygonOffset, t.polygonOffsetFactor, t.polygonOffsetUnits, cs, m.receiveShadow, m.renderOrder, t.faded?.tag, !!t.clippingPlanes].join("|");
    (grp.get(key) || grp.set(key, []).get(key)).push(m);
  }
  const whole = (g) => { const l = grp.get(g.key); return !!l && l.length === g.it.length && g.it.every((it, i) => it.m === l[i] && !S.resolve.has(it)); };
  split(S, [...S.groups.values()].filter((g) => !whole(g)));
  let built = 0;
  for (const [key, l] of grp) {
    if (l.length < 2 || S.groups.has(key)) continue;
    const f = l[0], replaced = f.material.clone(), many = paints(f.material) && l.some((m) => !m.material.color.equals(f.material.color));
    replaced.visible = true; delete replaced.userData.joined;
    if (many) { replaced.vertexColors = true; replaced.color.set(0xffffff); replaced.userData = {}; }
    else replaced.userData = { ...f.material.userData, baseColor: f.material.userData.baseColor?.isColor ? f.material.userData.baseColor.clone() : f.material.color.clone() };
    if (f.material.surfaceHook) { replaced.surfaceHook = f.material.surfaceHook; [replaced.onBeforeCompile, replaced.customProgramCacheKey] = replaced.surfaceHook; }   // clone() leaves the surface structure behind
    f.material.faded?.copy(replaced);
    k._allMat.push(replaced);
    const geos = l.map((m) => { m.updateMatrix(); const c = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); c.applyMatrix4(m.matrix); return c; });
    const n = geos.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = many && new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry(), me = new THREE.Mesh(geo, replaced), parts = [];
    let i = 0;
    geos.forEach((g, j) => {
      pos.set(g.attributes.position.array, i); nor.set(g.attributes.normal.array, i);
      if (col) for (let q = i, c = l[j].material.color, e = i + g.attributes.position.array.length; q < e; q += 3) { col[q] = c.r; col[q + 1] = c.g; col[q + 2] = c.b; }
      parts.push({ m: l[j], mat: l[j].material, cs: l[j].castShadow, me, from: i, to: (i += g.attributes.position.array.length) }); g.dispose();
    });
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); if (col) geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    me.name = "samlat_" + (many ? "" : f.material.userData.nameLabel || ""); me.userData.ground = f.name.startsWith("mark_"); me.userData.deck = l.every((m) => /^dack_/.test(m.name)); me.castShadow = f.castShadow; me.receiveShadow = f.receiveShadow; me.renderOrder = f.renderOrder; me.raycast = () => {};
    f.parent.add(me); S.groups.set(key, { key, me, it: parts }); built++;
    if (k._snowFraction != null) k._mergedSnow?.(THREE, S.groups.get(key), k._snowFraction);
    for (const it of parts) { it.look = look(it.m); it.mat.visible = false; it.mat.userData.joined = true; it.m.castShadow = false; }
  }
  flat(S);
  const joined = new Set(S.it.map((it) => it.m)); S.loose = k._pickGoal.filter((m) => !joined.has(m) && FAM.test(m.name || "") && m.material.color && !panes.has(m.material)).map((m) => ({ m, look: look(m) }));   // a lamp that goes out joins the others again
  if (built && k._storeyClip) k._storeyClip.sweep();   // the clones carry copies of the storey's planes: they must follow when it changes
}

const later = (S) => { clearTimeout(S.t); S.t = setTimeout(() => { S.t = 0; const k = S.k; if (k._pSam === S && k._scen) { collect(k); k._drawNow(); } }, REST_MS); };

function sync(k, quiet) {
  const S = k._pSam; if (!S || S.off) return;
  let modified = false;
  for (const it of S.it) {
    if (S.resolve.has(it)) { if (!same(it.m, it.look)) { it.look = look(it.m); modified = true; } continue; }   // still moving
    if (same(it.m, it.look)) continue;
    S.resolve.add(it); it.look = look(it.m); modified = true;
    const p = it.me.geometry.attributes.position; p.array.fill(0, it.from, it.to); p.addUpdateRange(it.from, it.to - it.from); p.needsUpdate = true;
    free(it);
    if (it.m.material !== it.mat) { it.m.material.visible = true; delete it.m.material.userData.joined; }   // a copy of the unseen one
  }
  for (const it of S.loose) if (!same(it.m, it.look)) { it.look = look(it.m); modified = true; }
  if (modified && !quiet) later(S);
}
