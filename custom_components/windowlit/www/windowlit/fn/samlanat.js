// P3 (PREST-1): fasta, enkla nät ritas som ett sammanslaget nät per (förälder, material, färg, skuggflagga) i stället för ett anrop per nät.
// Originalen finns kvar med material.visible=false: de ritas inte men träffar, namn, lådor (_objBox) och synlighet fungerar som förut.
// Ändras ett original (synlighet, läge, vinkel, storlek, färg, material, förälder) ritas det för sig medan det ändras (dess hörn i det
// sammanslagna nollas) och allt slås ihop igen när det varit stilla en stund. Lat-laddad: golvtextur.koppla anropar `samla` efter varje bygge.
import { THREE } from "../oversikt.js";

const FAM = /^(dack_altan_blomlada|sockel_|stigplatta|altantak_regel|altantak_profil)/;   // P3a; fler familjer läggs till här när de provats
const sig = (m) => `${m.visible}|${m.position.x},${m.position.y},${m.position.z}|${m.rotation.x},${m.rotation.y},${m.rotation.z}|${m.scale.x},${m.scale.y},${m.scale.z}|${m.material.color.getHex()}|${m.material.emissive ? m.material.emissive.getHex() : 0}|${m.material.opacity}|${m.parent && m.parent.uuid}`;

function back(S) {   // tillbaka till ritat-för-sig
  for (const it of S.it) { it.m.material.visible = true; it.m.castShadow = it.cs; }
  for (const me of S.me) { me.parent && me.parent.remove(me); me.geometry.dispose(); }
  if (S.replaced && S.replaced.length) { const b = new Set(S.replaced); S.k._allMat = S.k._allMat.filter((m) => !b.has(m)); for (const m of S.replaced) m.dispose(); }
  S.it = []; S.me = []; S.rng = new Map(); S.replaced = [];
}

export function collect(k) {
  const S = k._pSam || (k._pSam = { it: [], me: [], replaced: [], k, t: 0, resolve: new Set() });
  clearTimeout(S.t); S.t = 0; back(S); S.resolve = new Set();
  if (!k._pickGoal) return;
  if (!S.patched) {
    S.patched = true; const orig = k._drawNow;
    k._drawNow = function () { if (k._pSam) sync(k); return orig.call(this); };
  }
  const special = new Set([...(k._floor || []), ...(k._windowPane || []), ...(k._lamps || []), ...(k._snow || [])].map((x) => x.m).concat(k._roofMat || [], [k._readMat]));
  const grp = new Map();
  for (const m of k._pickGoal) {
    if (!m.isMesh || !m.visible || !m.parent || !FAM.test(m.name || "") || special.has(m.material) || Array.isArray(m.material) || m.userData.r || (m.geometry.userData && m.geometry.userData.sides)) continue;
    const t = m.material, key = [m.parent.uuid, t.userData.nameLabel, t.color.getHex(), t.opacity, t.transparent, t.side, t.polygonOffset, t.polygonOffsetFactor, t.polygonOffsetUnits, m.castShadow, m.receiveShadow, m.renderOrder, !!t.map].join("|");
    (grp.get(key) || grp.set(key, []).get(key)).push(m);
  }
  for (const l of grp.values()) {
    if (l.length < 2) continue;
    const f = l[0], replaced = f.material.clone(); replaced.userData = { ...f.material.userData, baseColor: f.material.userData.baseColor && f.material.userData.baseColor.clone() };
    k._allMat.push(replaced); S.replaced.push(replaced);
    const geos = l.map((m) => { m.updateMatrix(); const c = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); c.applyMatrix4(m.matrix); return c; });
    const n = geos.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    let i = 0;
    geos.forEach((g, j) => {
      pos.set(g.attributes.position.array, i); nor.set(g.attributes.normal.array, i);
      S.rng.set(l[j], [i, i + g.attributes.position.array.length]); S.it.push({ m: l[j], cs: l[j].castShadow, g0: null, sg: sig(l[j]) });
      i += g.attributes.position.array.length; g.dispose();
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    const me = new THREE.Mesh(geo, replaced); me.name = "samlat_" + (f.material.userData.nameLabel || ""); me.castShadow = f.castShadow; me.receiveShadow = f.receiveShadow; me.renderOrder = f.renderOrder; me.raycast = () => {};
    f.parent.add(me); S.me.push(me);
    for (const m of l) { S.rng.set(m, [me, ...S.rng.get(m)]); m.material.visible = false; m.castShadow = false; }
  }
}

function sync(k) {
  const S = k._pSam; if (!S || !S.it.length) return;
  let modified = false;
  for (const it of S.it) {
    const g = sig(it.m); if (g === it.sg && !S.resolve.has(it.m)) continue;
    if (g !== it.later) { it.later = g; modified = true; }
    if (S.resolve.has(it.m) || g === it.sg) continue;
    S.resolve.add(it.m); modified = true;
    const [me, a, b] = S.rng.get(it.m); me.geometry.attributes.position.array.fill(0, a, b); me.geometry.attributes.position.needsUpdate = true;
    it.m.material.visible = true; it.m.castShadow = it.cs;
  }
  if (modified) { clearTimeout(S.t); S.t = setTimeout(() => { S.t = 0; if (k._pSam === S && k._scen) { collect(k); k._drawNow(); } }, 500); }
}
