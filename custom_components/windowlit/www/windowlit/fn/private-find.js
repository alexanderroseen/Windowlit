// What search, links and shortcuts tell while there are guests, a child or a babysitter in the home: nothing about people, locks or cameras. Fire and water are always told.
// The same for everybody who looks, as with the cameras (private-view.js). The household's own wall panel is no reason in itself: there it says who is home.
// An adult who has asked for everything for ten minutes (functions.js) gets everything.
//   hushed(k)       "" or why: "screen" (this screen is a child's or a babysitter's), "guest", "sitter"
//   secret(k, id)   true for an entity that is not told now
//   hidden(k, n)    the same for a thing in the house: a camera that is only drawn
import { alarming, hiddenOnes, hidesNow } from "./dashboard-state.js";
import { furnitureOf, linksOf, TYPES } from "./kit.js";
import { guarded } from "./send.js";
import { say } from "./lang.js";

const PRIVATE = new Set(["person", "device_tracker", "lock", "camera", "image", "calendar", "event"]), GATE = new Set(["cover", "alarm_control_panel"]);
export function hushed(k) {
  const h = k._hassLive || k._hass, F = k._fn; if (!h?.states || (F && F.fullTo > Date.now())) return (k._hush = "");
  k._hush = hidesNow(h, k._config || {}, k._hush);   // the last answer counts while the switch gives none, as in a restart
  return F?.profile && F.profile() !== "alla" ? "screen" : k._hush;
}
export function secret(k, id, why = hushed(k)) {
  if (!why || !id) return false; const h = k._hassLive || k._hass, d = String(id).split(".")[0];
  if (h.states[id] && alarming(h, id)) return false;   // an alarm that has gone off is for everybody
  return PRIVATE.has(d) || hiddenOnes(h).has(id) || (GATE.has(d) && guarded(h, id));
}
export function hidden(k, n, why = hushed(k)) {
  if (!why) return false; const id = furnitureOf(k._data, n), at = (x) => k._fmStorage?.[x] || k._data?.planItems?.[x], f = at(id) || at(n); if (!f) return false;
  return /camera|smartLock/i.test(f.type) || ["camera", "lock"].includes(linksOf(TYPES[f.type])[0]);   // by its name too: the catalogue may not have been read yet
}
export const hushText = () => say("People, locks and cameras are not shown now.");
