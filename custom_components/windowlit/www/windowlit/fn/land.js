// The country of the home, as it is chosen in Home Assistant, and what is counted in another way there.
import { homeNow } from "./lang.js";

/** Two letters, or "" when Home Assistant has none. h may be left out: the home that was seen last. */
export const landOf = (h) => String((h?.config || homeNow()?.config)?.country || "").toUpperCase();

/* Where the floor above the ground floor is floor 1. en.wikipedia.org/wiki/Storey, read 2026-12-31, tells it for GB, DE, FR, NL, ES, PT, IT, PL, SK, HU, RO, HR, SI, MX, BR, AR, UY and the countries of the Commonwealth but Canada and Singapore.
   IE is as GB. AT, CH, LI, BE and LU speak those languages. In DK it is "1. sal" and in CZ "1. patro".
   Everywhere else it is floor 2, as in the US, Canada, Sweden, Norway, Finland, Iceland, the Baltics, Russia, China, Japan, Korea, Chile, Colombia and Peru, and where nobody has said which country it is. */
const ABOVE = new Set("GB IE DE AT CH LI FR BE LU NL ES PT IT PL CZ SK HU RO HR SI DK AU NZ IN ZA MX BR AR UY".split(" "));
/** The number of the ground floor in that country: 0 or 1. */
export const groundNumber = (h) => (ABOVE.has(landOf(h)) ? 0 : 1);

/* The days off, 0 = Sunday. CLDR, weekendStart and weekendEnd in github.com/unicode-org/cldr/blob/main/common/supplemental/supplementalData.xml, read 2026-12-31. Saturday and Sunday everywhere else, and where nobody has said which country it is. */
const OFF = { AF: [4, 5], IR: [5], IN: [0], UG: [0] }; for (const c of "BH DZ EG IL IQ JO KW LY OM QA SA SD SY YE".split(" ")) OFF[c] = [5, 6];
export const SAT_SUN = [0, 6];
export const daysOff = (h) => { const land = landOf(h); return Object.hasOwn(OFF, land) ? OFF[land] : SAT_SUN; };

/** A Swedish home: there names and icons are read as they always were (assignment 239). */
export const swedish = (h) => { const land = landOf(h), l = String(h?.locale?.language || h?.language || h?.config?.language || "").toLowerCase(); return land ? land === "SE" : /^sv\b/.test(l); };
