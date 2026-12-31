/* The glow round a lit lamp is a flat picture that always faces the one who looks. Under a porch it is taller than the way up to the roof,
   so its top came out through the tiles. Here it ends at the underside of the roof, for as long as the roof is there and cannot be seen through. */
import { roofHit } from "./roof-over.js";
import { isGlass } from "./planbuild.js";

const OPEN = [0, 0, 0, -1];   // nothing is over it

/** Is the roof in the picture, whole? Seen from inside it is lifted off, and it can be faded or hidden. */
export function roofIsOn(k, hit) {
  const all = k._meshPerName?.[hit.o.n] || [], m = all.find((q) => q.userData.roof) || all[0]; if (!m) return true;   // the posts of a porch stay when its roof is lifted off
  for (let p = m; p; p = p.parent) if (!p.visible) return false;
  return !([].concat(m.material)[0].opacity < 0.99);
}

/** Prepares the glow (a sprite with a material of its own). Call the answer with where the lamp is, or with null for a lamp that no roof can be over. */
export function endAtRoof(k, sprite) {
  const m = sprite.material, plane = { value: OPEN }; let hit = null, key = "", data = null, own = OPEN;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.roofPlane = plane;
    sh.vertexShader = "uniform vec4 roofPlane;\nvarying float overRoof;\n" + sh.vertexShader.replace("gl_Position = projectionMatrix * mvPosition;", "$&\n\toverRoof = dot( roofPlane, inverse( viewMatrix ) * mvPosition );");
    sh.fragmentShader = "varying float overRoof;\n" + sh.fragmentShader.replace("#include <clipping_planes_fragment>", "$&\n\tif ( overRoof > 0.0 ) discard;");
  };
  m.customProgramCacheKey = () => "sg-glow-roof";
  sprite.onBeforeRender = () => { plane.value = hit && roofIsOn(k, hit) ? own : OPEN; };
  return (at) => {
    if (!at) { hit = null; key = ""; return; }
    const now = [at.x, at.y, at.z].map((v) => v.toFixed(2)).join(); if (now === key && data === k._data) return;
    key = now; data = k._data; hit = roofHit(data, at.x, at.y, at.z); if (hit && isGlass(data.material, hit.part)) hit = null;
    if (hit) own = [-hit.sx, 1, -hit.sz, hit.sx * at.x + hit.sz * at.z - hit.h];
  };
}
