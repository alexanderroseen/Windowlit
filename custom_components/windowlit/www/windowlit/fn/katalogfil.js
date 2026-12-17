// Katalogfilen (export/import av egna föremål). Lat-laddad av Inred, så den inte väger i startkoden.
import { glbError, CAT_ID, TYPES, newItemId, URL_RE, typeOf, validOnesMeasure, lampField, validOnesColors, nameError } from "./byggsats.js";
import { LAMP_FIELD } from "./lampbygge.js";
export const CATALOG_FORMAT = "sg-katalog", CATALOG_VERSION = 1;

export function catalogFil(custom) {
  return { format: CATALOG_FORMAT, version: CATALOG_VERSION, created: new Date().toISOString(), about: "Egna föremål för sg-hus-3d: typ (byggsatsens form), mått i cm [bredd, djup, höjd], färger #rrggbb, länk som referens.",
    types: Object.keys(TYPES), items: Object.entries(custom).map(([id, x]) => Object.assign({ id }, x)) };
}
export function readCatalogFil(t) {
  if (!t || t.format !== CATALOG_FORMAT) return { error: "Filen är inte en katalogfil (format sg-katalog)." };
  if (!Number.isInteger(t.version) || t.version > CATALOG_VERSION) return { error: "Katalogfilen har en version som kortet inte förstår." };
  if (!Array.isArray(t.items)) return { error: "Katalogfilen saknar listan foremal." };
  const out = {}; let error = 0;
  for (const p of t.items.slice(0, 500)) {
    if (!p || typeof p !== "object") { error++; continue; }
    const { id, ...x } = p, nid = CAT_ID.test(id) && !(id in out) ? id : newItemId("kat_");
    if (validCatalogEntry(nid, x) === true) out[nid] = x; else error++;
  }
  return { poster: out, error };
}
export function validCatalogEntry(id, x) {
  if (!CAT_ID.test(id)) return "felaktigt katalog-id";
  if (!x || typeof x !== "object" || Array.isArray(x)) return "posten är inte ett objekt";
  const t = typeOf(x); if (!t) return "okänd typ";
  if (nameError(x)) return nameError(x);
  const lf = lampField(x, t, false); if (lf !== true) return lf;   // katalogen delas med andra hus: ingen koppling
  if (!validOnesMeasure(x.m, t)) return "måtten är inte tre tal (cm)";
  if (!validOnesColors(x.f)) return "färgerna är inte #rrggbb";
  if ("link" in x && !(typeof x.link === "string" && URL_RE.test(x.link))) return "länken är inte en wannadress";
  if (glbError(x)) return glbError(x);
  if (Object.keys(x).some((k) => !["type", "nameLabel", "m", "f", "link", "glb", ...LAMP_FIELD].includes(k))) return "okänt fält";
  return true;
}
export function normCatalog(v) {
  const out = {};
  if (v && typeof v === "object" && !Array.isArray(v)) for (const [id, x] of Object.entries(v)) if (validCatalogEntry(id, x) === true) out[id] = x;
  return out;
}
