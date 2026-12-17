// Växtlagrets namnlappar och ringar. Laddas först när lagret slås på (räknas inte i kortets startvikt).
import { textSign, THREE } from "../oversikt.js";
const NEAR = 22;   // meter från kameran
let meter;

// lagret "namn och info": en ring på marken och en namnlapp över varje växt (följer med när växten flyttas)
export function nameTags(k) {
  for (const t of k._plantTex || []) t.dispose();
  k._plantTex = []; k._plantTagList = [];
  const geo = new THREE.RingGeometry(0.32, 0.4, 32).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
  for (const [id, part] of k._plantMesh || []) {
    const v = k._plantData[id], nameLabel = String((v && v.nameLabel) || id), height = new THREE.Box3().setFromObject(part).max.y - part.position.y;
    const ring = new THREE.Mesh(geo, mat); ring.userData.ring = true; ring.position.y = 0.04 / part.scale.y; ring.scale.set(1 / part.scale.x, 1, 1 / part.scale.z);
    const mat2 = (meter ||= document.createElement("canvas").getContext("2d")); mat2.font = "bold 37px system-ui,sans-serif";
    const b = Math.max(320, Math.ceil(mat2.measureText(nameLabel).width) + 48);   // lappen breddas efter namnet, aldrig avkapat
    const tag = textSign([nameLabel], { width: b, height: 72, scale: (1.5 * b) / 320 });
    tag.renderOrder = 28; tag.name = "vaxt_namn";
    tag.scale.divide(part.scale); tag.position.y = (Math.max(0.5, height) + 0.3) / part.scale.y;
    part.add(ring, tag);
    k._plantTex.push(tag.material.map); k._plantTagList.push(tag);
  }
  // namnen bara på nära håll (annars en grötig matta av lappar); ringarna syns alltid
  if (!k._plantNear) {
    const p = new THREE.Vector3();
    k._plantNear = () => { for (const l of k._plantTagList || []) l.visible = l.getWorldPosition(p).distanceTo(k._cam.position) < NEAR; };
    k._controls.addEventListener("change", k._plantNear);
  }
  k._scen.updateMatrixWorld(); k._plantNear();
  collect(k);
}

// P2 (PREST-1): lagret ritas som få sammanslagna nät per material (som fn/vaxtstatik.js) i stället för ett anrop per del. Växtens egna nät
// finns kvar osynliga: tryck (_vaxtPick), namn, flytt, vridning och storlek fungerar som förut. Ändras en växt (läge, vinkel, storlek, dold)
// ritas den för sig medan den ändras (dess hörn i det sammanslagna nollas) och slås ihop igen när det varit stilla en stund.
const sig = (d) => `${d.position.x},${d.position.y},${d.position.z},${d.rotation.y},${d.scale.x},${d.scale.y},${d.visible}`;
function collect(k) {
  const S = k._plantSam || (k._plantSam = { group: null, resolve: new Set(), t: 0 });
  clearTimeout(S.t); S.t = 0;
  if (S.group) { k._scen.remove(S.group); S.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); S.group = null; }
  const partly = k._plantMesh; if (!partly) return;
  if (!S.patched) {   // en gång: sluta på kortets _ritaNu så att varje ändring ses utan hak i kärnan
    S.patched = true; const orig = k._drawNow;
    k._drawNow = function () { if (k._plantSam) sync(k); return orig.call(this); };
  }
  k._plantGroup.updateMatrixWorld(true);
  const perMat = new Map(), rng = new Map(), base = new Map();
  for (const [id, part] of partly) {
    base.set(id, sig(part));
    part.traverse((o) => {
      if (!o.isMesh) return;
      if (o.userData.plantItem && o.material.opacity === 0) { o.visible = false; return; }   // träffytan: bara för tryck
      if (!o.userData.plantItem && !o.userData.ring) return;   // namnlappar mfl. ritas för sig
      o.visible = false;
      if (!part.visible) return;
      (perMat.get(o.material) || perMat.set(o.material, []).get(o.material)).push([id, o]);
    });
  }
  const group = new THREE.Group(); group.name = "vaxter-sam"; group.visible = k._plantGroup.visible;
  for (const [mat, parts] of perMat) {
    const geos = parts.map(([, o]) => { const c = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); c.applyMatrix4(o.matrixWorld); return c; });
    const n = geos.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    let i = 0; const me = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    geos.forEach((g, j) => {
      pos.set(g.attributes.position.array, i); nor.set(g.attributes.normal.array, i);
      const id = parts[j][0]; (rng.get(id) || rng.set(id, []).get(id)).push([me, i, i + g.attributes.position.array.length]);
      i += g.attributes.position.array.length; g.dispose();
    });
    me.geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3)); me.geometry.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    me.castShadow = !!(k._level && k._level.shadows) && mat.opacity !== 0; me.receiveShadow = parts[0][1].receiveShadow; me.raycast = () => {};
    me.renderOrder = parts[0][1].renderOrder; group.add(me);
  }
  Object.assign(S, { group, rng, base, resolve: new Set(), later: new Map() }); k._scen.add(group);
}
function sync(k) {
  const S = k._plantSam, vg = k._plantGroup; if (!S || !S.group || !vg || !k._plantMesh) return;
  S.group.visible = vg.visible;
  let modified = false;
  for (const [id, part] of k._plantMesh) {
    const g = sig(part), later = S.later.get(id) ?? S.base.get(id);
    if (g === S.base.get(id)) continue;
    if (g !== later) { modified = true; S.later.set(id, g); }
    if (S.resolve.has(id)) continue;
    modified = true;
    S.resolve.add(id);
    for (const [me, a, b] of S.rng.get(id) || []) { me.geometry.attributes.position.array.fill(0, a, b); me.geometry.attributes.position.needsUpdate = true; }
    part.traverse((o) => { if (o.isMesh && (o.userData.ring || (o.userData.plantItem && o.material.opacity !== 0))) o.visible = true; });
  }
  if (modified) { clearTimeout(S.t); S.t = setTimeout(() => { S.t = 0; if (k._plantSam === S && k._plantGroup === vg && k._scen) { collect(k); k._drawNow(); } }, 500); }
}
