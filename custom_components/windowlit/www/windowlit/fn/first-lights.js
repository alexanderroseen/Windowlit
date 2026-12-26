// The very first time an example home is opened on a screen its lights come on one room at a time, from the ground up, the garden last. Fetched by motion.js only
// then. It is a picture and nothing else: no lamp is asked to do anything, and a home that somebody lives in never gets it.
const BEFORE = 250, LONGEST = 1200;   // with what the screen needs to draw it stays under two seconds

/** { order, before, step }: the lights that are on, a list for each room, and the waits in milliseconds. */
export function firstLights(k) {
  const d = k._data || {}, h = k._hass || {}, seen = new Set(), on = (l) => l.filter((e) => k._on(e) && !seen.has(e) && seen.add(e));
  const areaOf = (e) => { const x = h.entities?.[e]; return x?.area_id || h.devices?.[x?.device_id]?.area_id; }, roomOf = (e) => { const a = areaOf(e); return d.regions?.[a] ?? a; };
  const height = (g) => Math.min(...(d.room || []).filter((r) => r.id === g.id).map((r) => +r.y || 0), 99);
  const garden = (k._outdoor || []).flatMap((u) => u.ent), placed = (k._glowL || []).map((g) => g.ent).filter((e) => !garden.includes(e));   // the lamps that stand in the rooms follow the room of their device
  const rooms = [...(d.roomGroups || [])].sort((a, b) => height(a) - height(b)).map((g) => on([...(g.light || []), ...placed.filter((e) => roomOf(e) === g.id)]));
  const order = [...rooms, on(placed.filter((e) => roomOf(e) !== "outdoor")), on([...garden, ...placed])].filter((l) => l.length);
  return { order, before: BEFORE, step: Math.min(220, LONGEST / Math.max(1, order.length)) };
}
