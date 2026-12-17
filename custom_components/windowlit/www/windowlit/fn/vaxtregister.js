// Växtkartan äger det svenska lagringsformatet. Anpassa bara kortets läsvy.
import { translateData } from "./sv2en.js";
import * as registry from "../vaxter/vaxtdata.js";

export const KEY_PLANTS = registry.KEY_VAXTER;
export const KEY_POS = registry.KEY_POS;
export const clearPos = registry["rensaPos"];
export const follow = registry["folj"];
export const savePos = registry["sparaPos"];

export function itemList(raw, file) {
  return translateData(registry["lista"](raw, file));
}

export async function load(hass, url) {
  const result = await registry["ladda"](hass, url);
  const file = result.fil || {};
  return {
    fil: { ...file, mow_fixed: file["klipp_fast"] || [] },
    plants: translateData(result["vaxter"]),
    pos: result.pos,
  };
}
