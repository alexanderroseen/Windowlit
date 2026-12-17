// AX-1 (ägaren 2026-12-11): innerdörrar ger aldrig varning – samma regel i alla vyer, ingen lista per hus.
// En dörr-/fönstergivare är "ute" (ytterdörr, fönster, port: kan bli Viktigt), "inne" (innerdörr: aldrig i Koll)
// eller "okand" (dörrgivare som inte sitter i någon av modellens öppningar: syns i Koll men aldrig Viktigt,
// Sensorer frågar var den sitter). Ordning: hushållets svar (sg_dorrtyp) → modellens öppning (hus.json
// oppningar/klickbara, eller admin har knutit givaren till en öppning) → fönster/port → okänd. Namnet avgör aldrig.
export const OPENING = new Set(["door", "window", "opening", "garage_door"]);
export const DOOR_KEY = "sg_dorrtyp", DOOR_CHOICE = { outdoor: "Ytterdörr", indoor: "Innerdörr", windowPane: "Fönster" };
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
export async function doorRead(k) {
  if (k._doorType) return; k._doorType = {};
  try { k._doorType = obj(await k._readOut(DOOR_KEY)); } catch (e) { /* utan svar gäller modellen */ }
}
// placerad = sitter i en av modellens öppningar (då behövs ingen fråga)
export function doorPlaced(k, id) {
  const d = k._data || {}, kl = d.clickable || {}, ob = (k._entConn || {})[id];
  return (d.openings || []).some((o) => o.ent === id || (ob && (o.object || []).includes(ob))) || Object.values(kl).includes(id) || !!(ob && kl[ob]);
}
export function doorType(k, id, dc) {
  if (!k._doorType && k._readOut) doorRead(k);   // läses en gång; nästa uppdatering ser svaren
  const v = obj(k._doorType)[id];
  if (v) return v === "indoor" ? "indoor" : "outdoor";
  return doorPlaced(k, id) || dc === "window" || dc === "garage_door" ? "outdoor" : "unknown";
}
// AX-1b: en dörrgivare som admin sätter på en innervägg är en innerdörr. Ett befintligt svar och modellens öppningar går före.
export async function doorAuto(k, id, innerWall) {
  const dc = ((k._hass && k._hass.states[id]) || { attributes: {} }).attributes.device_class;
  if (!innerWall || !["door", "opening"].includes(dc)) return "";
  await doorRead(k);
  if (k._doorType[id] || doorPlaced(k, id)) return "";
  try { await doorSave(k, id, "indoor"); } catch (e) { return ""; }
  return " Räknas nu som innerdörr (ändra under Sensorer).";
}
// AX-1c: öppen mer än 12 h i sträck under minst tre dagar i rad (historik i HA:s korta form { s, lu }, sekunder)
export function oftenOpen(list, now = Date.now()) {
  const days = new Set(); let from = null;
  const span = (to) => { for (let t = from + 12 * 3600000; t <= to; t += 86400000) days.add(Math.floor(t / 86400000)); };
  for (const x of list || []) { const t = (x.lc != null ? x.lc : x.lu) * 1000; if (x.s === "on") { if (from == null) from = t; } else if (from != null) { span(t); from = null; } }
  if (from != null) span(now);
  return [...days].some((d) => days.has(d + 1) && days.has(d + 2));
}
// placerade dörrar utan svar som ofta står öppna; Sensorer frågar om de är innerdörrar
export async function doorsOftenOpen(k, h, now = Date.now()) {
  const ids = Object.keys(h.states).filter((id) => id.startsWith("binary_sensor.") && ["door", "opening"].includes(h.states[id].attributes.device_class) && !obj(k._doorType)[id] && doorPlaced(k, id));
  if (!ids.length || !h.callWS) return new Set();
  try {
    const r = await h.callWS({ type: "history/history_during_period", start_time: new Date(now - 7 * 86400000).toISOString(), end_time: new Date(now).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false });
    return new Set(ids.filter((id) => oftenOpen(r && r[id], now)));
  } catch (e) { return new Set(); }   // utan historik (MQTT-läget) frågas inget
}
// typ = "ute" | "inne" | "fonster" | null (null = ångra, modellen gäller igen); bara admin (HA nekar annars)
export async function doorSave(k, id, type) {
  k._doorType = obj(await k._others(DOOR_KEY, (v) => { if (type) v[id] = type; else delete v[id]; }, obj));
  return k._doorType;
}
