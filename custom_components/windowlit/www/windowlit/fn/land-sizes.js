// What a new thing, a new door and a new drawing measure in the country of the home. The only place that knows.
// The country is the one in Home Assistant. It only decides where something new starts, and what a drawing gets that is read without a measure, which is then said to be a guess (missingSizes): what is in a home already keeps its size, and so does every measure in a file,
// and every size can be changed. A country or a thing that is not here gets the size it always had, and so does Sweden. The wall sockets have a list of their own: sockets.js.
import { homeNow } from "./lang.js";
import { landOf, swedish } from "./land.js";

/* Centimetres: width, depth, height. Read 2026-12-31. A bed is the usual mattress for two and 10 cm at the head, as the bed in the catalogue; 0 = as in the catalogue.
   US queen 60 x 80 in: nectarsleep.com/posts/international-mattress-sizes-guide
   GB double 135 x 190: techradar.com/health-fitness/mattresses/mattress-sizes-uk-vs-us-vs-eu
   AU queen 153 x 203, four of ten sold: sealy.com.au/mattress-sizes/queen-mattress-size, amartfurniture.com.au/mattress-size-guide.html
   ES 150 x 190: colchonexpres.com/blog/recomendacion-de-medidas-para-cama-de-matrimonio
   en.wikipedia.org/wiki/Bed_size: DE AT CH BE DK NO FI PL 180 x 200 ("most common double bed"), FR 140 x 190 (the first of the common ones), IT 160 x 190, JP double 140 x 195 (JIS S 1102)
   The machines of North America, in inches:
   cooker 30 x 27 x 36: whirlpool.com/blog/kitchen/stove-dimensions.html
   dishwasher 24 x 24 x 35: whirlpool.com/blog/kitchen/dishwasher-dimensions.html
   washer and dryer 27 x 33 x 39 (32-34 deep): whirlpool.com/blog/washers-and-dryers/laundry-sizing-guide.html
   fridge with a freezer above or below 30 x 29 x 67, the middle of 23-36 x 24-33 x 65-69: maytag.com/blog/kitchen/guide-to-refrigerator-sizes-dimensions.html */
const BED = { US: [152, 213], GB: [135, 200], AU: [153, 213], ES: [150, 200], DE: [180, 210], FR: [140, 200], IT: [160, 200], JP: [140, 205] }, HERE = { CA: "US", AT: "DE", CH: "DE", BE: "DE", DK: "DE", NO: "DE", FI: "DE", PL: "DE" };
const AMERICAN = { stove: [76, 68.5, 91], dishwasher: [61, 61, 89], washer: [68.5, 84, 99], dryer: [68.5, 84, 99], fridge: [76, 73.5, 170] };
const own = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);
/** The size of a new thing: a list of its own. m: that of the catalogue. */
export function sizeHere(h, type, m) {
  const land = landOf(h), as = own(HERE, land) || land, bed = type === "bed" && own(BED, as), it = bed ? [...bed, 0] : as === "US" && own(AMERICAN, type);
  return it ? it.map((v, i) => v || m[i]) : m.slice();
}
const KINDS = new WeakMap();
/** The catalogue with the sizes of the country, for what is suggested in rooms without furniture. The same catalogue when nothing differs. */
export function typesHere(h, types) {
  const land = landOf(h); let by = KINDS.get(types); if (!by) KINDS.set(types, (by = new Map())); if (by.has(land)) return by.get(land);
  const other = ["bed", ...Object.keys(AMERICAN)].filter((k) => types[k]?.m).map((k) => [k, sizeHere(h, k, types[k].m)]).filter(([k, m]) => m.join() !== types[k].m.join());
  const out = other.length ? { ...types, ...Object.fromEntries(other.map(([k, m]) => [k, { ...types[k], m }])) } : types; by.set(land, out); return out;
}

/* Metres, in whole centimetres: the size a door is sold as, as 0.9 x 2.1 is in Sweden. in: between two rooms. out: any other, and where no size was found it starts as before.
   US 32 x 80 in, and 36 x 80 in for an outer door: bobvila.com/articles/standard-size-for-doors
   GB 762 x 1981 mm, the most common in England and Wales: howarth-timber.co.uk/help-advice/uk-door-sizes
   DE 860 x 1985 mm (DIN 18101): baunetzwissen.de/fenster-und-tueren/fachwissen/konstruktion-funktion/tuerblattgroessen-nach-din-18101-155263, and AT: hornbach.at/projekte/die-richtige-innentuer-auswaehlen
   FR 73 x 204: bricodepot.fr/projets-chantiers-renovation/menuiserie/comment-choisir-porte-interieure
   ES 82.5 x 203 (UNE 56801): planner5d.com/blog/es/puertas-de-interior-medidas
   IT 80 x 210: porteitaliane.com/en/blogs/blog/porte-interne-guida-completa-allacquisto
   AU 820 x 2040 mm: doorsplus.com.au/dptv/blog-informational/standard-internal-doors-sizes-in-australia */
const DOOR = { US: { in: [0.81, 2.03], out: [0.91, 2.03] }, GB: { in: [0.76, 1.98] }, DE: { in: [0.86, 1.99] }, FR: { in: [0.73, 2.04] }, ES: { in: [0.83, 2.03] }, IT: { in: [0.8, 2.1] }, AU: { in: [0.82, 2.04] } }, DOOR_AS = { CA: "US", AT: "DE" };
/* A window that is read without a size, in the same way. Its sill stays at 0.9, for no source tells one. Nothing here: 1.2 x 1.2 as before, which is also what is sold as a standard size in GB (everest.co.uk/windows/standard-house-window-size) and
   the usual one with two leaves in FR (conseils.hellopro.fr/quelles-dimensions-standard-pour-une-fenetre-1-2-ou-3-vantaux-7032.html; others there say 1.2 x 1.35). No source tells one size for AU, and DE is as it was.
   US 36 x 48 in, one of the most common: angi.com/articles/double-hung-window-sizes.htm (the page answers people only: read as a search engine quotes it)
   ES 150 x 120, "la más habitual": habitissimo.es/presupuestos/hacer-ventanas-a-medida
   IT 120 x 140, the middle of the usual ones with two leaves: arredamento.it/misure-finestre-il-rapporto-con-la-luce-naturale.asp */
const WINDOW = { US: [0.91, 1.22], ES: [1.5, 1.2], IT: [1.2, 1.4] }, WINDOW_AS = { CA: "US" };
/** The size of a window that is read without one, or null where it is as before. */
export function windowHere(h, std) { const land = landOf(h), at = own(WINDOW, own(WINDOW_AS, land) || land); return at ? { ...std, width: at[0], height: at[1] } : null; }
const doorOf = (h) => { const land = landOf(h); return own(DOOR, own(DOOR_AS, land) || land); };
/** The size a new opening starts with. std: that of its type (OPENING_STD). between: it has a room on both sides. */
export function openingHere(h, type, std, between) {
  const at = type === "door" && doorOf(h)?.[between ? "in" : "out"]; return at ? { ...std, width: at[0], height: at[1] } : std;
}
/** Is this the size it started with, which nobody has measured? */
export const startSize = (h, type, std, o) => [std, openingHere(h, type, std, true), openingHere(h, type, std, false)].some((s) => s && o.width === s.width && o.height === s.height);

/* The ceiling of a new drawing, and of one that is read without a height, in metres. Only where a source tells one.
   US 8 feet, as in the houses of the 1970s and 1980s; nine feet is what new ones have: bobvila.com/articles/standard-ceiling-height
   FR 2.50: bailfacile.fr/guides/hauteur-plafond-standard
   ES 2.50, the least in Madrid: transparencia.madrid.es (consulta urbanística 21/2013)
   IT 2.70, the least in a living room: bosettiegatti.eu/info/norme/statali/1975_dm_05_07.htm
   NL 2.60, the least in a new home: nltimes.nl/node/81322
   DE is 2.40 as here (fertighaus.de/ratgeber/hausbau/deckenhoehe-bei-neubauten), and GB too. For AU the sources differ. */
const CEILING = { US: 2.44, CA: 2.44, FR: 2.5, ES: 2.5, IT: 2.7, NL: 2.6 };
export const ceilingHere = (h) => own(CEILING, landOf(h)) || 2.4;
/** A drawing that nobody has begun gets the ceiling of the country. saved: what was read. */
export function beginHere(h, plan, saved) {
  if ((saved && Object.keys(saved).length) || plan.wallList.length || plan.room.length) return plan;
  const c = ceilingHere(h); return c === plan.ceilHeight ? plan : { ...plan, ceilHeight: c, bodyList: (plan.bodyList || []).map((k, i) => (i ? k : { ...k, ceilHeight: c })) };
}
/** Is a measure that is missing in what is read filled in with that of the country? Not in Sweden, and not where nobody has said which country it is: there it is as before. */
export const fillsHere = (h) => { const at = h?.config || h?.language || h?.locale ? h : homeNow(); return !!landOf(at) && !swedish(at); };
