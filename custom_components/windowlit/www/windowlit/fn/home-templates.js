/* Every drawing in the parts of the catalogue, for the tools that want them all. The card fetches only the parts that a home has: home-templates-parts.js. */
import { drawings as furniture } from "./home-templates-furniture.js";
import { drawings as kitchen } from "./home-templates-kitchen.js";
import { drawings as bathroom } from "./home-templates-bathroom.js";
import { drawings as laundry } from "./home-templates-laundry.js";
import { drawings as heating } from "./home-templates-heating.js";
import { drawings as textiles } from "./home-templates-textiles.js";
import { drawings as lighting } from "./home-templates-lighting.js";
import { drawings as other } from "./home-templates-other.js";
import { drawings as fitness } from "./home-templates-fitness.js";
import { drawings as outdoor } from "./home-templates-outdoor.js";
import { drawings as vehicles } from "./home-templates-vehicles.js";

export const homeTemplates = () => Object.assign({}, ...[furniture, kitchen, bathroom, laundry, heating, textiles, lighting, other, fitness, outdoor, vehicles].map((drawings) => drawings()));
