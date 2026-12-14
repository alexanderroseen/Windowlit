// AX-1 (ägaren 2026-12-11): innerdörrar ger aldrig varning – samma regel i alla vyer, ingen lista per hus.
// En dörr-/fönstergivare är "ute" (ytterdörr, fönster, port: kan bli Viktigt), "inne" (innerdörr: aldrig i Koll)
// eller "okand" (dörrgivare som inte sitter i någon av modellens öppningar: syns i Koll men aldrig Viktigt,
// Sensorer frågar var den sitter). Ordning: hushållets svar (sg_dorrtyp) → modellens öppning (hus.json
// oppningar/klickbara, eller admin har knutit givaren till en öppning) → fönster/port → okänd. Namnet avgör aldrig.
export const OPPNING = new Set(["door", "window", "opening", "garage_door"]);
export const DORR_KEY = "sg_dorrtyp", DORR_VAL = { ute: "Ytterdörr", inne: "Innerdörr", fonster: "Fönster" };
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
export async function dorrLas(k) {
  if (k._dorrTyp) return; k._dorrTyp = {};
  try { k._dorrTyp = obj(await k._lasa(DORR_KEY)); } catch (e) { /* utan svar gäller modellen */ }
}
// placerad = sitter i en av modellens öppningar (då behövs ingen fråga)
export function dorrPlacerad(k, id) {
  const d = k._data || {}, kl = d.klickbara || {}, ob = (k._entKopp || {})[id];
  return (d.oppningar || []).some((o) => o.ent === id || (ob && (o.objekt || []).includes(ob))) || Object.values(kl).includes(id) || !!(ob && kl[ob]);
}
export function dorrTyp(k, id, dc) {
  if (!k._dorrTyp && k._lasa) dorrLas(k);   // läses en gång; nästa uppdatering ser svaren
  const v = obj(k._dorrTyp)[id];
  if (v) return v === "inne" ? "inne" : "ute";
  return dorrPlacerad(k, id) || dc === "window" || dc === "garage_door" ? "ute" : "okand";
}
// AX-1b: en dörrgivare som admin sätter på en innervägg är en innerdörr. Ett befintligt svar och modellens öppningar går före.
export async function dorrAuto(k, id, innervagg) {
  const dc = ((k._hass && k._hass.states[id]) || { attributes: {} }).attributes.device_class;
  if (!innervagg || !["door", "opening"].includes(dc)) return "";
  await dorrLas(k);
  if (k._dorrTyp[id] || dorrPlacerad(k, id)) return "";
  try { await dorrSpara(k, id, "inne"); } catch (e) { return ""; }
  return " Räknas nu som innerdörr (ändra under Sensorer).";
}
// typ = "ute" | "inne" | "fonster" | null (null = ångra, modellen gäller igen); bara admin (HA nekar annars)
export async function dorrSpara(k, id, typ) {
  k._dorrTyp = obj(await k._andra(DORR_KEY, (v) => { if (typ) v[id] = typ; else delete v[id]; }, obj));
  return k._dorrTyp;
}
