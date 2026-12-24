/* The light of a lamp in a room stops at the ceiling. A point light has no shadow, so without this it goes through the
   ceiling and lights what stands on the roof: a gable over a lower roof, a chimney, the edge of a flat roof. Lamps outdoors still light them. */
import * as THREE from "../three.module.min.js";

const OUTDOOR = 2, INDOOR = 2.01;   // the decay of the light also tells the shader where the lamp is: it follows the light however three sorts them
const CALL = "getPointLightInfo( pointLight, geometryPosition, directLight );", UNDER_THE_CEILING = /^tak_inne_/;

export const lampDecay = (k) => (k.outdoor ? OUTDOOR : INDOOR);

export function aboveCeiling(m, name) {
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  if (UNDER_THE_CEILING.test(name) || !chunk.includes(CALL) || !(m.isMeshLambertMaterial || m.isMeshStandardMaterial)) return m;
  const before = m.onBeforeCompile, key = m.customProgramCacheKey.call(m);
  m.onBeforeCompile = (sh, r) => {
    before.call(m, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_begin>", chunk.replace(CALL, CALL + "\n\t\tif ( pointLight.decay > 2.005 ) directLight.color = vec3( 0.0 );"));
  };
  m.customProgramCacheKey = () => "sg-roof|" + key;
  return m;
}
