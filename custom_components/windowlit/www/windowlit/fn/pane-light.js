/** The glass of a lit room glows for the one who sees it from outside: it stands for the light behind it. The side that faces the room does not. From in there you look out into the evening, also from above with the walls open.
 *  Which side that is is kept in every corner of the glass, since the panes of a room can be one mesh. */
import { THREE } from "../overview.js";

const FAR = [0.3, 0.6];   // metres from the glass into the room: past half a wall, and past a deep one
const inside = (room, x, z) => {
  const [a, b, c, d] = room.box; if (x < a || x > c || z < b || z > d) return false;
  const p = room.poly; if (!p || p.length < 3) return true;
  let odd = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) odd = !odd;
  return odd;
};

/** For every corner the way into the room, as [x, z]. The edges of a pane take it from the face they meet. Nothing where neither side, or both, is the room: such glass glows both ways. */
export function inwards(geometry, room) {
  const p = geometry.attributes.position, n = geometry.attributes.normal, out = new Float32Array(p.count * 2), at = new Map(), key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); if (!n || !room?.box) return out;
  for (let i = 0; i < p.count; i++) {
    const x = n.getX(i), z = n.getZ(i), h = Math.hypot(x, z); if (h < 0.3) continue;
    const there = (s) => FAR.some((f) => inside(room, p.getX(i) + s * f * x / h, p.getZ(i) + s * f * z / h)), front = there(1), back = there(-1); if (front === back) continue;
    const s = front ? 1 / h : -1 / h; out[2 * i] = s * x; out[2 * i + 1] = s * z; at.set(key(i), [s * x, s * z]);
  }
  for (let i = 0; i < p.count; i++) if (!out[2 * i] && !out[2 * i + 1]) out.set(at.get(key(i)) || [0, 0], 2 * i);
  return out;
}

/** The mesh lies where the house has it: its corners are in the metres of the house. Where the eye is decides, not the front of a triangle: a file may have them either way round. */
export function glowsOutwards(mesh, room) {
  const m = mesh.material; if (!room || Array.isArray(m)) return;
  mesh.geometry.setAttribute("wlIn", new THREE.BufferAttribute(inwards(mesh.geometry, room), 2));
  const before = m.onBeforeCompile, key = m.customProgramCacheKey, was = { value: m.userData.baseColor || m.color.clone() };
  m.onBeforeCompile = function (sh, r) {
    before?.call(this, sh, r); sh.uniforms.wlPane = was;
    sh.vertexShader = "attribute vec2 wlIn; varying float vWlIn;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvWlIn = dot(mat3(modelMatrix) * vec3(wlIn.x, 0.0, wlIn.y), cameraPosition - (modelMatrix * vec4(transformed, 1.0)).xyz);");
    sh.fragmentShader = "uniform vec3 wlPane; varying float vWlIn;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
if (vWlIn > 0.0) { diffuseColor = vec4(wlPane, min(diffuseColor.a, 0.55)); totalEmissiveRadiance = vec3(0.0); }`);
  };
  m.customProgramCacheKey = function () { return "pane|" + (key ? key.call(this) : ""); };
}
