// Read the first layer only. Never resolve external references, textures or scripts.
import { THREE } from "../overview.js";

const damaged = () => { throw new Error("the USDZ package is damaged. Export the room again"); };
const decode = (b) => new TextDecoder("utf-8", { fatal: true }).decode(b);
function firstLayer(buffer) {
  const view = new DataView(buffer), n = buffer.byteLength;
  const u16 = (i) => view.getUint16(i, true), u32 = (i) => view.getUint32(i, true);
  let end = n - 22;
  while (end >= Math.max(0, n - 65557) && u32(end) !== 0x06054b50) end--;
  if (end < 30 || u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== n) damaged();
  const dir = u32(end + 16), size = u32(22), at = 30 + u16(26) + u16(28);
  if (dir + u32(end + 12) !== end || u32(dir) !== 0x02014b50 || u32(0) !== 0x04034b50 ||
      u32(dir + 42) || u16(6) & 9 || u16(dir + 8) & 9 || u16(8) || u16(dir + 10) ||
      !size || at + size > dir || size !== u32(18) || size !== u32(dir + 24) || size !== u32(dir + 20)) damaged();
  const bytes = new Uint8Array(buffer, at, size);
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  if ((~crc >>> 0) !== u32(14) || u32(14) !== u32(dir + 16)) damaged();
  return bytes;
}

function local(fields, attr) {
  const m = new THREE.Matrix4();
  for (const op of attr("xformOpOrder") || fields.xformOpOrder || []) {
    const v = attr(op), kind = op.split(":")[1], a = new THREE.Matrix4();
    if (kind === "transform" && v?.length === 16) a.fromArray(v);
    else if (kind === "translate") a.makeTranslation(...v);
    else if (kind === "scale") a.makeScale(...v);
    else if (kind === "orient") a.makeRotationFromQuaternion(new THREE.Quaternion(v[1], v[2], v[3], v[0]));
    else if (/^rotate[XYZ]{1,3}$/.test(kind)) {
      const axes = kind.slice(6);
      for (const axis of axes) {
        const angle = axes.length === 1 ? v : v["XYZ".indexOf(axis)];
        a.premultiply(new THREE.Matrix4()["makeRotation" + axis](angle * Math.PI / 180));
      }
    } else throw new Error("this RoomPlan transform is not supported. Export a single room with baked transforms");
    m.multiply(a);
  }
  return m;
}

export async function usdParts(buffer) {
  let specs;
  try {
    const bytes = firstLayer(buffer), head = decode(bytes.subarray(0, 8));
    if (head === "PXR-USDC") {
      const { USDCParser } = await import("./usd/USDCParser.js");
      specs = new USDCParser().parseData(bytes.slice().buffer).specsByPath;
    } else if (head.startsWith("#usda")) {
      const { USDAParser } = await import("./usd/USDAParser.js");
      specs = new USDAParser().parseData(decode(bytes)).specsByPath;
    }
  } catch { damaged(); }
  if (!specs?.["/"]) throw new Error("the USDZ file needs a readable USD layer with room geometry");
  const meta = specs["/"].fields, scale = Number(meta.metersPerUnit ?? 0.01);
  if (!(scale > 0 && scale <= 100)) damaged();
  const root = new THREE.Matrix4().makeScale(scale, scale, scale);
  if (meta.upAxis === "Z") root.multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
  const transforms = new Map([["", root], ["/", root]]), parts = [];
  function world(path, depth = 0) {
    if (depth > 48) damaged();
    if (!transforms.has(path)) {
      const parent = world(path.slice(0, path.lastIndexOf("/")), depth + 1);
      const m = local(specs[path]?.fields || {}, key => specs[path + "." + key]?.fields.default);
      transforms.set(path, parent.clone().multiply(m));
    }
    return transforms.get(path);
  }
  for (const [path, { fields }] of Object.entries(specs)) {
    if (!path.startsWith("/") || path.includes(".") || !["Cube", "Mesh"].includes(fields.typeName)) continue;
    const attr = key => specs[path + "." + key]?.fields.default;
    let points = attr("points");
    if (fields.typeName === "Cube") {
      const r = Number(attr("size") ?? 2) / 2;
      points = Array.from({ length: 8 }, (_, i) => [i & 1 ? r : -r, i & 2 ? r : -r, i & 4 ? r : -r]).flat();
    }
    if (points?.length) parts.push({ path, matrix: world(path), points });
  }
  return parts;
}
