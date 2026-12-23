/* Every plant, indoors and out, for those who want them all. A home fetches only what it has: garden-plants.js or potted-plants.js. */
import { outdoorTemplates } from "./garden-plants.js";
import { pottedTemplates } from "./potted-plants.js";
export * from "./garden-plants.js";
export { POTTED_TYPES } from "./potted-plants.js";

export const plantTemplates = () => ({ ...pottedTemplates(), ...outdoorTemplates() });
