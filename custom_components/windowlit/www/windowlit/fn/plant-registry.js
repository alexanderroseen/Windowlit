
import { asNew, asNow, ready } from "./old-words.js";
import * as registry from "../plants/plantdata.js";
import { info, fileUrl } from "./datadir.js";

export const KEY_PLANTS = registry.KEY_VAXTER;
export const KEY_POS = registry.KEY_POS;
export const clearPos = registry["rensaPos"];
export const follow = registry["folj"];
export const savePos = registry["sparaPos"];

export function itemList(raw, file) {
  return asNow(registry["itemList"](raw, file));   // both came through asNew
}

export async function load(hass, url) {
  const result = await registry["ladda"](hass, url);
  const file = result.fil || {}; await ready(file["plants"]);
  return {
    fil: { ...file, mow_fixed: file["mow_fixed"] || [] },
    plants: await asNew(result["plants"]),
    pos: result.pos,
    source: result.source, regFel: result.regFel,
  };
}
/** The home's own plants, always shown in the model. The bundled example list belongs to no home, so it counts as empty:
 *  own = saved in Home Assistant, plants.json in the data area, or an address set in the card (plants_url). */
export async function loadOwn(hass, url, configured = false) {
  const r = await load(hass, url);
  if (configured || r.source === "ha" || fileUrl(await info(hass), "plants.json")) return r;
  return { ...r, fil: { mow_fixed: [] }, plants: [] };
}
