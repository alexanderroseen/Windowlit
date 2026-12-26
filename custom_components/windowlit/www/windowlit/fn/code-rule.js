// When a lock or an alarm wants a code. One rule for every view. Pure: reads hass, sends nothing. Must not import overview.js: the quick card and the dashboard use it.
import { t } from "./lang.js";

/** Will Home Assistant ask for a code for this service? A lock with code_format: for everything. An alarm: to disarm when it has code_format, to arm when code_arm_required says so.
 *  A default code saved in Home Assistant shows in neither attribute, so such a lock counts as one that wants a code: Home Assistant's own dialog knows the difference.
 *  Windowlit never asks for a code, keeps one or sends one. */
export function wantsCode(h, id, service = "") {
  const a = h?.states?.[id]?.attributes || {}, dom = String(id).split(".")[0], format = !!a.code_format;
  return dom === "lock" ? format : dom === "alarm_control_panel" && (service.startsWith("alarm_arm_") ? a.code_arm_required ?? format : format);
}
/** What the button that opens Home Assistant's own dialog says, or "" when no code is wanted. */
export const codeWord = (h, id, service) => (!wantsCode(h, id, service) ? "" : t(h, service === "lock" ? "Lock with code" : service === "unlock" ? "Unlock with code" : service.startsWith("alarm_arm_") ? "Arm with code" : "Disarm with code"));
