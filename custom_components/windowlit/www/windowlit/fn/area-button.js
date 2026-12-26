/* "Change room" in the box of a thing: the way to area-view.js with that thing chosen. For an administrator, with a real Home Assistant, and only about now. */
import { esc } from "../overview.js";
import { icon } from "./icons.js";
import { say } from "./lang.js";
import { areaOf, targetOf } from "./area-of.js";

const explorer = (k) => { const U = k._modesSheet && k._modesSheet.utforska; return U && U.can() && k._mode ? U : null; };
/** Areas can be written: a real Home Assistant (not a broker or a made-up home) and somebody who may. */
export function canPlace(k) { const h = k._hassLive || k._hass; return !!(k.isAdmin() && h && typeof h.callWS === "function" && !h.mqtt && !(k._data || {}).exampleHouse && !(k._demohus && k._demohus()) && Object.keys(h.areas || {}).length); }
export function roomHtml(k, ent) {
  const h = k._hassLive || k._hass, F = k._fn; if (!canPlace(k) || !explorer(k) || k._control.timeTravel() || (F && (F.only() || F.limited())) || !targetOf(h, ent)) return "";
  return `<button type="button" class="alla" data-rum data-key="m-rum">${icon("rooms")} ${esc(say(areaOf(h, ent) ? "Change room …" : "Choose a room …"))}</button>`;
}
export function roomIn(k, box, ent) {
  const b = box.querySelector("[data-rum]"); if (!b) return;
  b.addEventListener("click", (e) => { e.stopPropagation(); openPlace(k, ent).catch((err) => { console.error("sg-hus-3d: area-view.js", err); b.textContent = say("This could not be loaded. Close the menu and try again."); }); });
}
/** Opens the view: about one thing, or about everything without a room. */
export async function openPlace(k, ent = null) { const m = await import("./area-view.js"), U = explorer(k); if (U) await U.showPlace(new m.AreaView(k, ent)); return !!U; }
