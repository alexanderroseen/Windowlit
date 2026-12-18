
import { translateData } from "./field-names.js";
import * as registry from "../plants/plantdata.js";

export const KEY_PLANTS = registry.KEY_VAXTER;
export const KEY_POS = registry.KEY_POS;
export const clearPos = registry["rensaPos"];
export const follow = registry["folj"];
export const savePos = registry["sparaPos"];

export function itemList(raw, file) {
  return translateData(registry["itemList"](raw, file));
}

export async function load(hass, url) {
  const result = await registry["ladda"](hass, url);
  const file = result.fil || {};
  return {
    fil: { ...file, mow_fixed: file["mow_fixed"] || [] },
    plants: translateData(result["plants"]),
    pos: result.pos,
    source: result.source, regFel: result.regFel,
  };
}
