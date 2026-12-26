
import { glbError, CAT_ID, TYPES, URL_RE, typeOf, validOnesMeasure, lampField, validOnesColors, nameError } from "./kit.js";
import { LAMP_FIELD } from "./lamp-build.js";
export const CATALOG_FORMAT = "sg-katalog", CATALOG_VERSION = 1;

export function catalogFil(custom) {
  return { format: CATALOG_FORMAT, version: CATALOG_VERSION, created: new Date().toISOString(), about: "Custom items for the card: type (kit shape), size in cm [width, depth, height], colours #rrggbb, link as reference.",
    types: Object.keys(TYPES), items: Object.entries(custom).map(([id, x]) => Object.assign({ id }, x)) };
}
export function validCatalogEntry(id, x) {
  if (!CAT_ID.test(id)) return "invalid catalogue id";
  if (!x || typeof x !== "object" || Array.isArray(x)) return "the item is not an object";
  const t = typeOf(x); if (!t) return "unknown type";
  if (nameError(x)) return nameError(x);
  const lf = lampField(x, t, false); if (lf !== true) return lf;
  if (!validOnesMeasure(x.m, t)) return "the size is not three numbers (cm)";
  if (!validOnesColors(x.f)) return "the colours are not #rrggbb";
  if ("link" in x && !(typeof x.link === "string" && URL_RE.test(x.link))) return "the link is not a web address";
  if (glbError(x)) return glbError(x);
  if (Object.keys(x).some((k) => !["type", "nameLabel", "m", "f", "link", "glb", ...LAMP_FIELD].includes(k))) return "unknown field";
  return true;
}
export function normCatalog(v) {
  const out = {};
  if (v && typeof v === "object" && !Array.isArray(v)) for (const [id, x] of Object.entries(v)) if (validCatalogEntry(id, x) === true) out[id] = x;
  return out;
}
