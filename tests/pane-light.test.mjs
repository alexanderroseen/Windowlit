/* The glass of a lit room glows outwards. From inside, also from above with the walls open, one looks out into the evening (F31-A1). */
import test from "node:test";
import assert from "node:assert/strict";
import { THREE } from "./lamp-home.mjs";
const { inwards, glowsOutwards } = await import("../custom_components/windowlit/www/windowlit/fn/pane-light.js");

const room = { box: [0, 0, 6, 5], poly: [[0, 0], [6, 0], [6, 2], [3, 2], [3, 5], [0, 5]] };   // an L: its middle is not on the inner side of every window
const pane = (x, z, turn, y = 1.5) => new THREE.BoxGeometry(1, 1, 0.02).rotateY(turn).translate(x, y, z);
const ways = (l) => [...new Set(Array.from({ length: l.length / 2 }, (_, i) => [Math.round(l[2 * i]) || 0, Math.round(l[2 * i + 1]) || 0].join()))];

test("the side that faces the room is found in every wall, also in the corner of an L", () => {
  for (const [x, z, turn, way] of [[2, 0, 0, [0, 1]], [0, 2, Math.PI / 2, [1, 0]], [4.5, 2, 0, [0, -1]], [3, 3.5, Math.PI / 2, [-1, 0]]]) {
    assert.deepEqual(ways(inwards(pane(x, z, turn), room)), [way.join()]);
  }
});
test("a pane with nothing of the room behind it, or without a room, has no inner side", () => {
  assert.ok(inwards(pane(20, 20, 0), room).every((v) => v === 0)); assert.ok(inwards(pane(2, 0, 0), null).every((v) => v === 0));
});
test("the shader takes the glow from the inner side only, and keeps what the material had before", () => {
  let earlier = 0; const m = new THREE.MeshLambertMaterial({ transparent: true, color: 0x223344 }); m.onBeforeCompile = () => { earlier++; }; m.customProgramCacheKey = () => "own";
  const mesh = new THREE.Mesh(pane(2, 0, 0), m); glowsOutwards(mesh, room);
  const sh = { uniforms: {}, vertexShader: "#include <project_vertex>", fragmentShader: "#include <emissivemap_fragment>" }; m.onBeforeCompile(sh);
  assert.equal(earlier, 1); assert.equal(m.customProgramCacheKey(), "pane|own"); assert.match(sh.vertexShader, /vWlIn = dot\(/); assert.match(sh.fragmentShader, /> 0\.0\) \{ diffuseColor = [^}]*totalEmissiveRadiance = vec3\(0\.0\)/); assert.equal(sh.uniforms.wlPane.value.getHex(), 0x223344);
  assert.equal(mesh.geometry.attributes.wlIn.count, mesh.geometry.attributes.position.count);
});
