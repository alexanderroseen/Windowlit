// Some lights in Home Assistant are parts of another lamp or a device setting: LED strip segments, status LEDs, "do not disturb".
// They are never listed or placed as lamps of their own.
const PART = /segment|status_led|_dnd|do_not_disturb/;
export const partLight = (h, e) => PART.test(e) || !!(((h && h.entities) || {})[e] || {}).entity_category || !!(((h && h.entities) || {})[e] || {}).hidden;
