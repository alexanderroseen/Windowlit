// Which wall socket a home uses, and how high it usually sits there. The only place that knows; the drawings are in home-templates-power.js and home-templates-sockets.js.
// The country is the one in Home Assistant. It only decides what a new socket looks like and where it starts: what is in a home already is never changed, and every shape can be chosen in every country.
import { say } from "./lang.js";

/* type: the countries that use it (the pages are in source in catalog.json). A country that is not here gets the first one, as before. */
const LANDS = {
  wallSocket: "",
  britishSocket: "GB IE MT AE BH HK MY SG",
  americanSocket: "US CA MX JP TW",
  frenchSocket: "FR BE CZ PL SK",
  italianSocket: "IT SM VA CL UY",
  swissSocket: "CH LI",
  danishSocket: "DK FO GL",
  australianSocket: "AU NZ FJ PG SB TO",
};
export const SHAPES = Object.keys(LANDS);
const AT = new Map(Object.entries(LANDS).flatMap(([type, l]) => l.split(" ").filter(Boolean).map((land) => [land, type])));

/* The usual height in centimetres, only where a source tells one: low is the lower edge of the plate, middle the middle of it. Read 2026-12-30.
   GB "a minimum of 450mm to the underside of an outlet", new homes: electrical.theiet.org/media/1495/accessory_mounting_heights.pdf
   US 12 inches to the bottom of the cover plate: homeguide.com/articles/standard-light-switch-and-outlet-heights
   FR 20-25 cm, and the middle is what is measured: ynspir.com/conseils-decoration/renovation/reglementation/hauteur-prise-de-courant
   IT about 30 cm: cosedicasa.com, "prese USB a muro". It does not say to where, so the middle is taken, as in FR and AU
   AU 300 mm to the middle: randwick-electrical.pages.dev/blog/power-point-placement-new-build
   CH and DK: no source was found, so they start where every socket starts. */
const HEIGHT = { GB: { low: 45 }, US: { low: 30.5 }, FR: { middle: 25 }, IT: { middle: 30 }, AU: { middle: 30 } };

const landOf = (h) => String(h?.config?.country || "").toUpperCase();
export const isSocket = (type) => Object.hasOwn(LANDS, type);
/** The socket of the country the home is in. */
export const socketHere = (h) => AT.get(landOf(h)) || SHAPES[0];
/** The type that is added when somebody chooses type for the draft u: the plain wall socket becomes that of the country, once. Somebody who had a socket already and changes it gets what is pressed. */
export const firstSocket = (h, type, u) => (type === SHAPES[0] && u.fresh && !u.type && !isSocket(u.previousType) ? socketHere(h) : type);
/** How high the lower edge of a new thing starts, in centimetres. t: its row in the catalogue. */
export function startUp(h, t) {
  const at = isSocket(t.template) || t.template === "networkSocket" ? HEIGHT[landOf(h)] : null;
  return !at ? t.up : at.low ?? Math.round((at.middle - t.m[2] / 2) * 10) / 10;
}
/** To choose another shape of the socket. rows: TYPES. */
export const shapeHtml = (h, u, rows) => (!isSocket(u.type) ? "" : `<label>${say("Shape of the socket")}<select data-f="socket">${SHAPES.map((type) => `<option value="${type}"${type === u.type ? " selected" : ""}>${say(type === SHAPES[0] ? "Two round holes, as in Germany and Sweden" : rows[type].nameLabel)}</option>`).join("")}</select></label>
      <p>${say("The height is a start for the drawing, not advice on rules.")}</p>`);

/** How many sockets one plate holds: { n, tall }. A plate that is made taller or wider than one socket holds more of them. m: its size, in any unit. */
export function placesIn(type, [b, , h]) {
  const whole = (v) => Math.max(1, Math.round(v));
  if (type === SHAPES[0] || type === "frenchSocket" || type === "swissSocket" || type === "danishSocket" || type === "britishSocket") { const tall = h > b; return { n: whole(tall ? h / b : type === SHAPES[0] ? 1 : b / h), tall }; }
  return { n: 1, tall: false };   // an American plate has two already, and the Italian and the Australian ones are wide with one
}
