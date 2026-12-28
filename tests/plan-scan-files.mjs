// Original two-room scan, metres. Each surface is a pair of triangles.
import { crc32 } from 'node:zlib';
import { zip } from './plan-import-files.mjs';

const faces = [
  ['Wall0', 0, 0, 6, 0], ['Wall1', 6, 0, 6, 4], ['Wall2', 6, 4, 0, 4],
  ['Wall3', 0, 4, 0, 0], ['Wall4', 3, 0, 3, 4],
  ['Door0', 3, 1, 3, 1.9, 0, 2.1], ['Window0', 4, 0, 5.2, 0, 0.8, 2],
].map(([name, x, z, a, b, low = 0, high = 2.5]) => ({
  name, points: [[x, low, z], [a, low, b], [a, high, b], [x, high, z]]
}));

export function glb(generator = 'Polycam') {
  const pos = faces.map(f => Buffer.from(new Float32Array([0, 1, 2, 0, 2, 3].flatMap(i => f.points[i])).buffer));
  const bin = Buffer.concat(pos), raw = JSON.stringify({
    asset: { version: '2.0', generator }, scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ translation: [1, 0, 2], children: faces.map((_, i) => i + 1) }, ...faces.map(({ name }, mesh) => ({ name, mesh }))],
    meshes: faces.map((_, i) => ({ primitives: [{ attributes: { POSITION: i } }] })),
    buffers: [{ byteLength: bin.length }],
    bufferViews: pos.map((p, i) => ({ buffer: 0, byteOffset: i * p.length, byteLength: p.length })),
    accessors: faces.map(({ points }, i) => ({ bufferView: i, componentType: 5126, count: 6, type: 'VEC3',
      min: [0, 1, 2].map(j => Math.min(...points.map(p => p[j]))), max: [0, 1, 2].map(j => Math.max(...points.map(p => p[j]))) }))
  });
  const doc = Buffer.from(raw.padEnd(Math.ceil(raw.length / 4) * 4));
  return Buffer.concat([Buffer.from(new Uint32Array([0x46546c67, 2, 28 + doc.length + bin.length, doc.length, 0x4e4f534a]).buffer),
    doc, Buffer.from(new Uint32Array([bin.length, 0x004e4942]).buffer), bin]);
}

export const layer = `#usda 1.0
(
    defaultPrim = "Room"
    metersPerUnit = 1
    upAxis = "Y"
)
def Xform "Room"
{
    double3 xformOp:translate = (1, 0, 2)
    uniform token[] xformOpOrder = ["xformOp:translate"]
${faces.map(({ name, points }) => `    def Mesh "${name}"
    {
        int[] faceVertexCounts = [3, 3]
        int[] faceVertexIndices = [0, 1, 2, 0, 2, 3]
        point3f[] points = [${points.map(p => '(' + p.join(', ') + ')').join(', ')}]
    }`).join('\n')}
}
`;
export function usdz(data = layer) {
  const name = 'room'.padEnd(29, '_') + (typeof data === 'string' ? '.usda' : '.usdc');
  const bytes = Buffer.from(data), pkg = zip({ [name]: bytes }, { store: true });
  pkg.writeUInt32LE(crc32(bytes), 14);
  pkg.writeUInt32LE(crc32(bytes), 64 + bytes.length + 16);
  return pkg;
}
