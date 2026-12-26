/* The example on the web page begins at dusk, with its lamps lit: that is when the house is at its best, and by day nobody sees that a lamp was turned on. */
import { sunFullDay } from "./sun.js";

const AFTER = 25 * 60000;   // the sky is still blue, and the windows are lit
/** Dusk today where the home is, in ms, or null where the sun does not set today. */
export function duskAt(home, now = new Date()) {
  const lat = Number(home?.latitude ?? 58), lon = Number(home?.longitude ?? 15), { down } = sunFullDay(now, lat, lon);
  return down ? +down + AFTER : null;
}
