import { THREE } from "../overview.js";

// Parts that stand still are drawn as one mesh per material: a furnished home has hundreds, and each costs a draw call in the picture and one in
// the shadow. The parts themselves stay where they are, unseen, for taps, names, moving and hiding. A part that changes is drawn by itself at
// once and joins again when it has been still for half a second.
const FAM = /^(fm_|dack_altan_blomlada|sockel_|stigplatta|altantak_regel|altantak_profil)/;
const REST_MS = 500;

// everything that can change how a part looks, compared without building strings: this runs before every frame
const LOOK = [(m) => m.visible, (m) => m.parent, (m) => m.geometry, (m) => m.position.x, (m) => m.position.y, (m) => m.position.z, (m) => m.rotation.x, (m) => m.rotation.y, (m) => m.rotation.z,
  (m) => m.scale.x, (m) => m.scale.y, (m) => m.scale.z, (m) => m.material, (m) => m.material.color.getHex(), (m) => (m.material.emissive ? m.material.emissive.getHex() : 0), (m) => m.material.emissiveIntensity,
  (m) => m.material.opacity, (m) => m.material.map, (m) => m.material.polygonOffsetFactor, (m) => m.material.clippingPlanes];
const look = (m) => LOOK.map((f) => f(m));
const same = (m, l) => { for (let i = 0; i < LOOK.length; i++) if (LOOK[i](m) !== l[i]) return false; return true; };

function back(S) {
  for (const it of S.it) { it.mat.visible = true; it.m.castShadow = it.cs; }
  for (const me of S.me) { me.parent && me.parent.remove(me); me.geometry.dispose(); }
  if (S.replaced.length) { const b = new Set(S.replaced); S.k._allMat = S.k._allMat.filter((m) => !b.has(m)); for (const m of S.replaced) m.dispose(); }
  S.it = []; S.me = []; S.replaced = []; S.resolve = new Set();
}

function fits(m, special) {
  if (!m.isMesh || !m.visible || !m.parent || !FAM.test(m.name || "") || special.has(m.material) || Array.isArray(m.material) || m.userData.r || (m.geometry.userData && m.geometry.userData.sides)) return false;
  // see-through parts are sorted by distance one by one, and a picture on a part needs its own coordinates
  return !m.name.startsWith("fm_") || !(m.material.transparent || m.material.map || Object.keys(m.geometry.attributes).length > 2 || m.children.length);
}

export function collect(k) {
  const S = k._pSam || (k._pSam = { it: [], me: [], replaced: [], k, t: 0, resolve: new Set(), off: false, apart: () => { clearTimeout(S.t); S.t = 0; S.off = true; back(S); }, together: () => { if (S.off) { S.off = false; later(S); } } });
  clearTimeout(S.t); S.t = 0; back(S);
  if (!k._pickGoal || S.off) return;
  if (!S.patched) {
    S.patched = true; const orig = k._drawNow;
    k._drawNow = function () { if (k._pSam) sync(k); return orig.call(this); };
  }
  const special = new Set([...(k._floor || []), ...(k._windowPane || []), ...(k._lamps || []), ...(k._snow || [])].map((x) => x.m).concat(k._roofMat || [], [k._readMat]));
  const grp = new Map();
  for (const m of k._pickGoal) {
    if (!fits(m, special)) continue;
    const t = m.material, key = [m.parent.uuid, t.userData.nameLabel, t.color.getHex(), t.emissive ? t.emissive.getHex() : 0, t.emissiveIntensity, t.opacity, t.transparent, t.side, t.polygonOffset, t.polygonOffsetFactor, t.polygonOffsetUnits, m.castShadow, m.receiveShadow, m.renderOrder, !!t.map].join("|");
    (grp.get(key) || grp.set(key, []).get(key)).push(m);
  }
  for (const l of grp.values()) {
    if (l.length < 2) continue;
    const f = l[0], replaced = f.material.clone(); replaced.userData = { ...f.material.userData, baseColor: f.material.userData.baseColor && f.material.userData.baseColor.clone() };
    if (f.material.surfaceHook) { replaced.surfaceHook = f.material.surfaceHook; [replaced.onBeforeCompile, replaced.customProgramCacheKey] = replaced.surfaceHook; }   // clone() leaves the surface structure behind
    k._allMat.push(replaced); S.replaced.push(replaced);
    const geos = l.map((m) => { m.updateMatrix(); const c = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); c.applyMatrix4(m.matrix); return c; });
    const n = geos.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry(), me = new THREE.Mesh(geo, replaced), parts = [];
    let i = 0;
    geos.forEach((g, j) => {
      pos.set(g.attributes.position.array, i); nor.set(g.attributes.normal.array, i);
      parts.push({ m: l[j], mat: l[j].material, cs: l[j].castShadow, me, from: i, to: (i += g.attributes.position.array.length) }); g.dispose();
    });
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    me.name = "samlat_" + (f.material.userData.nameLabel || ""); me.castShadow = f.castShadow; me.receiveShadow = f.receiveShadow; me.renderOrder = f.renderOrder; me.raycast = () => {};
    f.parent.add(me); S.me.push(me);
    for (const it of parts) { it.look = look(it.m); it.mat.visible = false; it.m.castShadow = false; S.it.push(it); }
  }
  if (S.me.length && k._storeyClip) k._storeyClip.sweep();   // the clones carry copies of the storey's planes: they must follow when it changes
}

const later = (S) => { clearTimeout(S.t); S.t = setTimeout(() => { S.t = 0; const k = S.k; if (k._pSam === S && k._scen) { collect(k); k._drawNow(); } }, REST_MS); };

function sync(k) {
  const S = k._pSam; if (!S || !S.it.length) return;
  let modified = false;
  for (const it of S.it) {
    if (S.resolve.has(it)) { if (!same(it.m, it.look)) { it.look = look(it.m); modified = true; } continue; }   // still moving
    if (same(it.m, it.look)) continue;
    S.resolve.add(it); it.look = look(it.m); modified = true;
    const p = it.me.geometry.attributes.position; p.array.fill(0, it.from, it.to); p.needsUpdate = true;
    it.mat.visible = true; it.m.castShadow = it.cs;
    if (it.m.material !== it.mat) it.m.material.visible = true;   // a copy of the unseen one
  }
  if (modified) later(S);
}
