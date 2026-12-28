// Read positions only. Photos, materials, animation and embedded metadata stay out of the drawing.
import { THREE } from "../overview.js";
import { LIMITS } from "./glb-house.js";

function invalid() { throw new Error("the GLB scan is damaged or compressed. Export a self-contained, uncompressed GLB"); }

export function glbParts(buffer) {
  const d = new DataView(buffer), n = buffer.byteLength, u32 = i => d.getUint32(i, true);
  if (n < 32 || u32(0) !== 0x46546c67 || u32(4) !== 2 || u32(8) !== n || u32(16) !== 0x4e4f534a) invalid();
  const end = 20 + u32(12), start = end + 8;
  if (start > n || u32(end + 4) !== 0x004e4942 || start + u32(end) !== n) invalid();
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, end - 20)));
  if (json.asset?.version !== "2.0" || json.buffers?.length !== 1 || json.buffers[0].uri ||
      json.images?.some(x => x.uri) || json.buffers[0].byteLength > n - start) invalid();
  let budget = LIMITS.most * 6;
  function array(id, xyz) {
    const a = json.accessors[id], b = json.bufferViews[a.bufferView];
    const width = xyz ? 12 : ({ 5121: 1, 5123: 2, 5125: 4 })[a.componentType];
    const stride = b.byteStride ?? width, offset = b.byteOffset ?? 0, skip = a.byteOffset ?? 0;
    if (!width || a.sparse || b.buffer !== 0 || a.type !== (xyz ? "VEC3" : "SCALAR") || (xyz && a.componentType !== 5126) ||
        ![offset, skip, stride, b.byteLength, a.count].every(v => Number.isSafeInteger(v) && v >= 0) ||
        stride < width || !a.count || (budget -= a.count) < 0 || offset + b.byteLength > json.buffers[0].byteLength ||
        skip + (a.count - 1) * stride + width > b.byteLength) invalid();
    const out = xyz ? new Float32Array(3 * a.count) : new Uint32Array(a.count);
    for (let i = 0, j = start + offset + skip; i < a.count; i++, j += stride) {
      if (xyz) for (let k = 0; k < 3; k++) out[3 * i + k] = d.getFloat32(j + 4 * k, true);
      else out[i] = d["getUint" + width * 8](j, true);
    }
    return out;
  }

  const seen = new Set(), parts = [];
  function visit(id, parent, path, depth) {
    if (depth > 48 || seen.has(id) || seen.size > 20000) invalid();
    seen.add(id);
    const node = json.nodes[id], local = new THREE.Matrix4();
    if (node.matrix) local.fromArray(node.matrix);
    else local.compose(new THREE.Vector3(...node.translation || []), new THREE.Quaternion(...node.rotation || []), new THREE.Vector3(...node.scale || [1, 1, 1]));
    const matrix = parent.clone().multiply(local);
    path += "/" + (node.name || "");
    if (node.mesh != null) {
      const mesh = json.meshes[node.mesh];
      for (const p of mesh.primitives) {
        if ((p.mode ?? 4) !== 4) continue;
        const points = array(p.attributes.POSITION, true), index = p.indices == null ? null : array(p.indices, false);
        if ((index?.length ?? points.length / 3) % 3 || index?.some(i => i >= points.length / 3)) invalid();
        parts.push({ path: path + "/" + (mesh.name || ""), matrix, points, index });
      }
    }
    for (const child of node.children || []) visit(child, matrix, path, depth + 1);
  }
  for (const id of json.scenes[json.scene ?? 0].nodes) visit(id, new THREE.Matrix4(), "", 0);
  return parts;
}
