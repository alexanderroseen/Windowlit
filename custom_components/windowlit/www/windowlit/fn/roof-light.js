/* The light of a lamp in a room stops at the ceiling. A point light has no shadow, so without this it goes through the
   ceiling and lights what stands on the roof: a gable over a lower roof, a chimney, the edge of a flat roof. Lamps outdoors still light them.
   A lamp under the roof of a porch lights the underside of what is over it, and nothing on top. */
import * as THREE from "../three.module.min.js";
import { roofAbove } from "./roof-over.js";
export { roofAbove };

const OUTDOOR = 2, PORCH = 2.003, INDOOR = 2.01;   // the decay of the light also tells the shader where the lamp is: it follows the light however three sorts them
const CALL = "getPointLightInfo( pointLight, geometryPosition, directLight );", UNDER_THE_CEILING = /^tak_inne_/;

const known = new WeakMap();
function covered(d, { x, y, z }) {
  if (!d?.object) return false; let of = known.get(d); if (!of) known.set(d, (of = new Map()));
  const key = [x, y, z].map((v) => v.toFixed(2)).join(); if (!of.has(key)) of.set(key, roofAbove(d, x, y, z) < Infinity); return of.get(key);
}
export const lampDecay = (k, data) => (!k.outdoor ? INDOOR : k.pos && covered(data, k.pos) ? PORCH : OUTDOOR);

export function aboveCeiling(m, name) {
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  if (UNDER_THE_CEILING.test(name) || !chunk.includes(CALL) || !(m.isMeshLambertMaterial || m.isMeshStandardMaterial)) return m;
  const before = m.onBeforeCompile, key = m.customProgramCacheKey.call(m);
  m.onBeforeCompile = (sh, r) => {
    before.call(m, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_begin>", chunk.replace(CALL, CALL + "\n\t\tif ( pointLight.decay > 2.005 ) directLight.color = vec3( 0.0 );\n\t\tif ( pointLight.decay > 2.0015 && dot( geometryNormal, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) > -0.3 ) directLight.color = vec3( 0.0 );"));
  };
  m.customProgramCacheKey = () => "sg-roof|" + key;
  return m;
}
