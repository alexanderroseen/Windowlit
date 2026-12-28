// The sun and the moon belong to the sky, not to the room: the home's true north, same bearing and height wherever the camera
// stands, far away so that houses, trees and the horizon hide them. Placed from the camera right before each draw. Shared by the
// weather layer (fn/weather-layer.js) and the screensaver (fn/idle-info.js), so the sun stays when precipitation is off.
import { theMoon, moonImage, sunImage, place } from "./astro.js";
import { THREE, release } from "../overview.js";
import { inStudio } from "./studio.js";

const SKY_R = 290;   // just inside the camera's far limit (320)
export function skyDirection(k, elev, az) {
  const geo = k._data && k._data.surroundings && k._data.surroundings.geo, N = (geo && geo.north) || [0, -1], O = [-N[1], N[0]];
  const e = elev * Math.PI / 180, a = az * Math.PI / 180, c = Math.cos(e), s = Math.sin(a), n = Math.cos(a);
  return new THREE.Vector3((s * O[0] + n * N[0]) * c, Math.sin(e), (s * O[1] + n * N[1]) * c);
}
function put(k, name, image, degrees, elev, az, opacity) {
  const B = (k._skyBodies ||= {}); let s = B[name];
  if (s && (s.userData.image !== image || s.parent !== k._scen)) { release(s); s = null; }
  if (!s) {
    const map = new THREE.CanvasTexture(image); map.colorSpace = THREE.SRGBColorSpace;
    s = B[name] = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    s.name = name; s.renderOrder = -1; s.userData.image = image; s.frustumCulled = false;
    s.scale.setScalar(2 * SKY_R * Math.tan(degrees * Math.PI / 360));
    s.onBeforeRender = (r, scene, cam) => { if (cam.isPerspectiveCamera) { s.position.setFromMatrixPosition(cam.matrixWorld).addScaledVector(s.userData.dir, SKY_R); s.updateMatrixWorld(true); } };
    k._scen.add(s);
  }
  s.userData.dir = skyDirection(k, elev, az);
  s.position.copy(k._cam.position).addScaledVector(s.userData.dir, SKY_R);
  s.material.opacity = opacity; s.visible = true;
}
const hide = (k, name) => { const s = k._skyBodies && k._skyBodies[name]; if (s) s.visible = false; };

/** moves, creates and hides the sun and the moon; moon = up and visible through the clouds */
export function update(k) {
  if (!k._scen || !k._cam) return { moon: false };
  const h = k._hassLive || k._hass, sun = h && h.states["sun.sun"], a = (sun && sun.attributes) || {}, cloud = Math.max(0, Math.min(1, k._cloud || 0));
  const so = inStudio(k) ? 0 : 1 - Math.min(1, cloud / 0.85);
  if (sun && sun.state === "above_horizon" && so > 0.05 && Number.isFinite(+a.azimuth) && Number.isFinite(+a.elevation)) put(k, "vader_sol", sunImage(+a.elevation), 13.7, +a.elevation, +a.azimuth, so);
  else hide(k, "vader_sol");
  const m = theMoon(...place(h)), mo = Math.min(1, Math.max(0, ((k._night || 0) - 0.35) * 3)) * Math.max(0, 1 - cloud / 0.7), moon = !inStudio(k) && mo > 0.05 && m.height > -0.5;
  if (moon) put(k, "vader_mane", moonImage(m), 3.4, m.height, m.az, mo); else hide(k, "vader_mane");
  return { moon };
}
/** is the moon in the camera's view right now (a roof can still hide it) */
export function moonInView(k) {
  const m = k._skyBodies && k._skyBodies.vader_mane; if (!m || !m.visible) return false;
  const p = k._cam.position.clone().addScaledVector(m.userData.dir, SKY_R).project(k._cam); return p.z < 1 && Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98;
}
export function clear(k) { for (const s of Object.values(k._skyBodies || {})) release(s); k._skyBodies = null; }
