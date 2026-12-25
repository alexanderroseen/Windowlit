// Things that never move are drawn as one mesh per material: a neighbourhood of twenty houses costs a handful of draw calls instead of a hundred.
import * as THREE from "../three.module.min.js";

/** Bakes the meshes under the group into it, one for each material and way of being drawn. Sprites and meshes whose parts are named in keep are left as they are. */
export function mergeStill(group, keep = () => false) {
  group.updateMatrixWorld(true);
  const home = new THREE.Matrix4().copy(group.matrixWorld).invert(), lots = new Map(), gone = [], geos = new Set();
  group.traverse((o) => {
    if (!o.isMesh || o === group || o.isInstancedMesh || o.isSkinnedMesh || keep(o)) return;
    const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count, many = Array.isArray(o.material);
    for (const p of many ? g.groups : [{ start: 0, count: n, materialIndex: 0 }]) {
      const m = many ? o.material[p.materialIndex] : o.material, id = [m.uuid, o.renderOrder, o.castShadow, o.receiveShadow, o.visible, o.layers.mask].join();
      if (!lots.has(id)) lots.set(id, { m, o, parts: [] });
      lots.get(id).parts.push({ g, start: p.start, end: Math.min(n, p.start + p.count), at: new THREE.Matrix4().multiplyMatrices(home, o.matrixWorld) });
    }
    gone.push(o); geos.add(g);
  });
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const { m, o, parts } of lots.values()) {
    const pos = [], nor = [], uv = [], ix = [], hasUv = parts.every((p) => p.g.attributes.uv);
    for (const { g, start, end, at } of parts) {
      const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, seen = new Map(), turned = at.determinant() < 0; nm.getNormalMatrix(at);
      for (let i = start; i + 2 < end; i += 3) for (const j of turned ? [i, i + 2, i + 1] : [i, i + 1, i + 2]) {
        const q = g.index ? g.index.getX(j) : j; let k = seen.get(q);
        if (k == null) {
          seen.set(q, (k = pos.length / 3)); v.fromBufferAttribute(P, q).applyMatrix4(at); pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(N, q).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); if (hasUv) uv.push(U.getX(q), U.getY(q));
        }
        ix.push(k);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    if (hasUv) g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    const one = new THREE.Mesh(g, m); one.name = o.name; one.renderOrder = o.renderOrder; one.castShadow = o.castShadow; one.receiveShadow = o.receiveShadow; one.visible = o.visible; one.layers.mask = o.layers.mask; one.raycast = o.raycast;
    group.add(one);
  }
  for (const o of gone) o.removeFromParent();
  for (const g of geos) g.dispose();
  for (const c of [...group.children]) if (c.isGroup && !c.children.length) c.removeFromParent();
  return lots.size;
}
