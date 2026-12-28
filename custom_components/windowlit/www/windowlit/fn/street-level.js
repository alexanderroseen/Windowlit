/* How high the street lies in the model. A house stands on its ground. A flat has its own floor at zero, so the street lies as far down as the flat is up. */
import { SLAB } from "./storey-heights.js";
const CLEAR = 0.5;

/** For a flat, in metres: storeys up, each with its ceiling height and a floor. */
export const flatStreet = (floorsUp, ceiling) => Math.round(-100 * ((Number(floorsUp) || 0) * ((Number(ceiling) || 2.5) + SLAB) + CLEAR)) / 100;
export const streetLevel = (d) => (Number.isFinite(d?.surroundings?.level) ? d.surroundings.level : d?.mark?.level || 0);
/** The highest a neighbour is drawn round a flat: no higher than the flat's own ceiling, or it would stand between the eye and the rooms. */
export const tallest = (d) => (d.ceilHeight || 2.5) - streetLevel(d);
