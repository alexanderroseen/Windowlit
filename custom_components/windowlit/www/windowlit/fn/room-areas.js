// A drawn room and an area in Home Assistant with the same name belong together, without anybody having to say so.
// Only a sure match counts: one room and one area with that name, and neither is linked already. "No area" chosen by hand (noArea) is respected.
const plain = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** { room id: area id } for the rooms that find their area by name. areas is hass.areas. */
export function areasByName(plan, areas) {
  const rooms = (plan && plan.room) || [], taken = new Set(rooms.map((r) => r.area_id).filter(Boolean)), byRoom = new Map(), byArea = new Map(), out = {};
  const put = (m, name, v) => { const n = plain(name); if (n) m.set(n, m.has(n) && m.get(n) !== v ? null : v); };
  for (const r of rooms) put(byRoom, r.nameLabel, r);
  for (const a of Object.values(areas || {})) if (a && a.area_id) for (const n of [a.name, ...(Array.isArray(a.aliases) ? a.aliases : [])]) put(byArea, n, a.area_id);
  for (const [n, r] of byRoom) { const a = byArea.get(n); if (r && a && !r.area_id && !r.noArea && !taken.has(a)) { out[r.id] = a; taken.add(a); } }
  return out;
}
/** The plan with those areas filled in. The saved drawing is never changed. */
export function linkedPlan(plan, areas) {
  const found = areasByName(plan, areas);
  return Object.keys(found).length ? { ...plan, room: plan.room.map((r) => (found[r.id] ? { ...r, area_id: found[r.id] } : r)) } : plan;
}
const OUTSIDE = new Set(["garden", "outdoors", "outdoor", "outside", "exterior", "yard", "backyard", "frontyard", "plot", "tradgard", "tradgarden", "ute", "utomhus", "tomt", "tomten", "garten", "jardin", "tuin", "hage"]);
/** The areas that are the plot around the house: the one chosen for the plot, else those that are called so. A drawn room keeps its area. */
export function outdoorAreas(plan, areas) {
  const plot = (plan && plan.plot) || {}, taken = new Set([...((plan && plan.room) || []).map((r) => r.area_id), ...Object.values(areasByName(plan, areas))].filter(Boolean));
  if (plot.area_id) return taken.has(plot.area_id) ? [] : [plot.area_id];
  return plot.noArea ? [] : Object.values(areas || {}).filter((a) => a && a.area_id && !taken.has(a.area_id) && [a.name, ...(Array.isArray(a.aliases) ? a.aliases : [])].some((n) => OUTSIDE.has(plain(n)))).map((a) => a.area_id);
}
/** What somebody chose by hand for a room or the plot: an area, or none at all. */
export function chooseArea(room, area) { room.area_id = area || null; if (area) delete room.noArea; else room.noArea = true; }
