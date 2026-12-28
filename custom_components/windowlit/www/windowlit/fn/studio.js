/* A flat has no plot and no street to stand on: in the open sky it floated. Seen from outside it stands in a calm studio instead, light by day and dark at night, with a soft shadow under it.
   With the neighbourhood round it, or the street of a bus, it stands there instead, under the open sky. On a walk the sky is seen through the windows, and the screensaver, the saved pictures and the themes with a look of their own keep the background they have. */
import { THREE } from "../overview.js";

export const inStudio = (k) => k._data?.type === "apartment" && !k._scen?.children.some((o) => o.name === "surroundings") && !k._gaOn && !k._rest?.idling && !k._lookOn && k._lookPause == null && !k._pictureMoon;
const UP = [new THREE.Color(0x111113), new THREE.Color(0xb4b2ad)], DOWN = [new THREE.Color(0x2a2826), new THREE.Color(0xdcd9d3)], WARM = new THREE.Color(0xc9a58c);
/** The two colours of the background, by how much day (0 to 1) and dusk it is. */
export function studioColours(up, down, day, dusk) {
  up.copy(UP[0]).lerp(UP[1], day); down.copy(DOWN[0]).lerp(DOWN[1], day).lerp(WARM, 0.3 * dusk * (1 - 0.5 * day));
}
/** Just under the lowest floor, where the shadow lies. */
export const under = (d) => Math.min(0, ...(d.room || []).map((r) => (Number.isFinite(r.y) ? r.y : 0))) - 0.32;
