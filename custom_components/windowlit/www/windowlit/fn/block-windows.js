// Windows on the blocks of flats round a home: rows on every storey, some of them lit when it is dark. All of them are one mesh, so one draw call.
import { THREE } from "../overview.js";

const STOREY = 3, SILL = 0.9, HIGH = 1.35, WIDE = 1.3, SPACING = 3, EDGE = 0.8, OUT = 0.04, MOST = 6000;   // metres, and the most windows a neighbourhood gets
const DAY = 0x46535f, DARK = 0x141922, LIT = [0xffd79a, 0xffc67e, 0xffe6bd, 0xf2b86c], SHARE = 0.35;

const area = (p) => p.reduce((s, [x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * z; }, 0);
/** blocks: [{ ring: [[x, z]], from, to }], from and to in metres. Gives [{ a, b, y, n }]: the two sides of each window, its lower edge and the way out. */
export function windowsOf(blocks) {
  const out = [];
  for (const { ring, from, to } of blocks) {
    const way = area(ring) > 0 ? 1 : -1, storeys = Math.floor((to - from + 0.05) / STOREY);
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], l = Math.hypot(bx - ax, bz - az), n = Math.floor((l - 2 * EDGE + SPACING - WIDE) / SPACING);
      if (n < 1) continue;
      const ux = (bx - ax) / l, uz = (bz - az) / l, nx = uz * way, nz = -ux * way, first = (l - (n - 1) * SPACING) / 2;
      for (let s = 0; s < storeys; s++) for (let j = 0; j < n; j++) {
        if (out.length >= MOST) return out;
        const at = (t) => [ax + ux * t + nx * OUT, az + uz * t + nz * OUT], m = first + j * SPACING;
        out.push({ a: at(m - WIDE / 2), b: at(m + WIDE / 2), y: from + s * STOREY + SILL, n: [nx, nz] });
      }
    }
  }
  return out;
}
/** The mesh, or null without windows. mesh.userData.light(on) lights and puts out. */
export function blockWindows(blocks) {
  const list = windowsOf(blocks); if (!list.length) return null;
  const pos = [], idx = [], day = [], night = [], c = new THREE.Color();
  list.forEach(({ a, b, y, n }, i) => {
    let r = Math.imul(i + 1, 2654435761); r = Math.imul(r ^ (r >>> 15), 2246822519); r = (r ^ (r >>> 13)) >>> 0; const lit = (r >>> 8) % 100 < SHARE * 100, k = 4 * i, front = (b[0] - a[0]) * n[1] - (b[1] - a[1]) * n[0] > 0;
    pos.push(a[0], y, a[1], b[0], y, b[1], b[0], y + HIGH, b[1], a[0], y + HIGH, a[1]);
    idx.push(...(front ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
    for (const [to, hex] of [[day, DAY], [night, lit ? LIT[r % LIT.length] : DARK]]) { c.setHex(hex); for (let q = 0; q < 4; q++) to.push(c.r, c.g, c.b); }
  });
  const g = new THREE.BufferGeometry(), looks = [day, night].map((x) => new THREE.Float32BufferAttribute(x, 3));
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.setAttribute("color", looks[0]);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }));
  mesh.name = "block_windows"; mesh.raycast = () => {};
  mesh.userData.light = (on) => g.setAttribute("color", looks[on ? 1 : 0]);
  return mesh;
}
