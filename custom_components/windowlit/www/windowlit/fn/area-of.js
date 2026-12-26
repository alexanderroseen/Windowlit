/** The area an entity has: its own, else that of its device. */
export const areaOf = (h, id) => { const e = (h.entities || {})[id]; return e ? e.area_id || (e.device_id && ((h.devices || {})[e.device_id] || {}).area_id) || null : null; };
/** What to write to when an entity changes area: the entity when it has an area of its own or no device, else the whole device. null for one that Home Assistant has no entry for. */
export function targetOf(h, id) {
  const e = (h.entities || {})[id]; if (!e) return null;
  return e.device_id && !e.area_id && (h.devices || {})[e.device_id] ? { kind: "device", id: e.device_id } : { kind: "entity", id };
}
