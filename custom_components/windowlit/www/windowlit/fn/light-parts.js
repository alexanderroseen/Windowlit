// Some lights in Home Assistant are parts of another lamp or a device setting: LED strip segments, status LEDs, "do not disturb".
// They are never listed or placed as lamps of their own.
const PART = /segment|status_led|_dnd|do_not_disturb/;
export const partLight = (h, e) => PART.test(e) || !!(((h && h.entities) || {})[e] || {}).entity_category || !!(((h && h.entities) || {})[e] || {}).hidden;

// Home Assistant can show a switch as a light as well ("Show as: Light"): then the light is the lamp, and it is counted once.
const made = new WeakMap(), sameName = (h, a, b) => { const n = (e) => String((h.states[e].attributes || {}).friendly_name || "").trim().toLowerCase(); return !!n(a) && n(a) === n(b); };
/** The light that Home Assistant shows this switch as, or the entity itself. */
export function asLight(h, e) {
  if (!String(e).startsWith("switch.") || !h.states[e]) return e;
  const same = "light." + e.slice(7), R = h.entities; if (h.states[same]) return same; if (!R) return e;
  if (!made.has(R)) made.set(R, Object.keys(R).filter((x) => x.startsWith("light.") && R[x].platform === "switch_as_x"));
  const device = (x) => (R[x] || {}).device_id || ""; return made.get(R).find((x) => h.states[x] && device(x) === device(e) && sameName(h, x, e)) || e;
}
