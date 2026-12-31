// The wall before the camera opens with a clean edge, the same edge as openAt() answers for (SKYM-FLIMMER, LJUS-SKARV).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.self ??= globalThis;
const file = new URL("../custom_components/windowlit/www/windowlit/fn/see-through-walls.js", import.meta.url), raw = readFileSync(file, "utf8"), src = raw.replaceAll("${CUT}", raw.match(/CUT = ([\d.]+)/)[1]), { openAt, default: open } = await import(file);
const cut = src.match(/f > ([\d.]+) && s < ([\d.]+) && vSgV\.y > ([\d.]+)/)?.slice(1).map(Number);

test("the picture and openAt() cut the wall in the same place", () => {
  assert.ok(cut, "the shader has one clean limit each way"); const [near, wide, low] = cut, u = { uSgTone: { value: 1 }, uSgK: { value: { x: 10, y: 5, z: 0 } }, uSgM: { value: { x: 0, y: 1, z: 0 } } }, e = 0.01;
  assert.equal(openAt(u, { x: near + e, y: 1, z: 0 }), true); assert.equal(openAt(u, { x: near - e, y: 1, z: 0 }), false);
  assert.equal(openAt(u, { x: 3, y: 1, z: wide - e }), true); assert.equal(openAt(u, { x: 3, y: 1, z: wide + e }), false);
  assert.equal(openAt(u, { x: 3, y: low + e, z: 0 }), true); assert.equal(openAt(u, { x: 3, y: low - e, z: 0 }), false);
});
test("no dots are left when the wall has opened, and none before", () => {
  const dots = (tone) => { let n = 0; for (let i = 0; i < 1000; i++) if (tone > (i / 1000) * 0.98 + 0.01) n++; return n; };
  assert.equal(dots(1), 1000); assert.equal(dots(0), 0); assert.doesNotMatch(src.match(/const THROW = `[^`]*`/)[0], /smoothstep/);
});

/** The shader of a wall in a small home, as it is after the module has been there. */
function shaderOf(name, material) {
  const mesh = { isMesh: true, name, material }, all = [mesh], group = { traverse: (f) => all.forEach(f) }, k = { _wall: group, _scen: { traverse: (f) => all.forEach(f) }, _allMat: [], _throughWalls: null, _drawNow() {} };
  const m = Object.create(open); m.start({ card: k }); const sh = { uniforms: {}, vertexShader: "#include <begin_vertex>\n#include <project_vertex>", fragmentShader: "#include <clipping_planes_fragment>" }; mesh.material.onBeforeCompile(sh); return { sh, key: mesh.material.customProgramCacheKey() };
}
const lambert = () => ({ isMeshLambertMaterial: true, userData: {}, onBeforeCompile: null, customProgramCacheKey: null });
test("what is left of a wall has a top just under the cut, and a door and a window have none (STUMP-FLIMMER)", () => {
  const wall = shaderOf("samling_v|wall", lambert()), door = shaderOf("dorr_front", lambert());
  assert.match(wall.sh.vertexShader, /begin_vertex>\s+if \(uSgTone > 0\.0 && normal\.y < -0\.9\)/); assert.match(wall.sh.vertexShader, /uniform float uSgTone/); assert.doesNotMatch(door.sh.vertexShader, /normal\.y/); assert.notEqual(wall.key, door.key, "two programs");
  const [, up] = src.match(/transformed\.y \+= \(([\d.]+) - 0\.001 - y\)/); assert.equal(+up, cut[2], "the same height as the cut");
});

test("a hand that trembles at the limit does not open and close the walls again and again (SKYM-FLIMMER)", () => {
  const at = (tone, d, slope) => open.should.call({ tone, k: { _displayMode: 1, _mode: { activeOnes: () => [] }, _fn: { activeOnes: new Map() }, _controls: { target: { y: 0 } }, _cam: { position: { y: slope * d, distanceTo: () => d } } } });
  assert.equal(at(0, 10, 0.83), false); assert.equal(at(1, 10, 0.83), true, "open already: stays open"); assert.equal(at(1, 10, 0.87), false); assert.equal(at(0, 15.3, 0.5), false); assert.equal(at(1, 15.3, 0.5), true); assert.equal(at(1, 16, 0.5), false);
});
