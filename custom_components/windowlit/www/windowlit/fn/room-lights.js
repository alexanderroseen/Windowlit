// Which lamps stand in which room, by the drawing. One rule for a lamp on a smart wall switch or in a smart plug: a switch is a lamp when it is connected to a drawn lamp, the same rule as in 3D (givesLight).
// Its name is never enough: "Lamp outlet", "Light freezer" and "Floodlight camera siren" are no lamps, and a lamp that is missed does less harm than the wrong thing switched off.
//
// Fallback for houses without a room → light mapping (HA areas): a lamp belongs to the room whose outline it stands in.
// Without it, lit windows, floor glow and room toggles stay dark. Applied only when no room and no room group has any light entity.
import { givesLight } from "./kit.js";
// House-agnostic: uses only room.poly (or box), lamp x/z/y and the group's room list.
const inside = (poly, x, z) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [x1, z1] = poly[i], [x2, z2] = poly[j];
    if ((z1 > z) !== (z2 > z) && x < ((x2 - x1) * (z - z1)) / (z2 - z1) + x1) c = !c;
  }
  return c;
};
const outline = (r) => (Array.isArray(r.poly) && r.poly.length > 2 ? r.poly : Array.isArray(r.box) ? [[r.box[0], r.box[1]], [r.box[2], r.box[1]], [r.box[2], r.box[3]], [r.box[0], r.box[3]]] : null);
/** The switches that are connected to a drawn lamp, each with the middle of what shines on that lamp. */
function drawnSwitches(d) {
  const items = d.planItems || {}, out = [];
  for (const [id, entity] of Object.entries((d.hooks && d.hooks.lampObject) || {})) {
    if (typeof entity !== "string" || !entity.startsWith("switch.") || !givesLight((items[id] || {}).type, entity)) continue;   // without an item: a lamp the house itself draws
    const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity], drawn = (d.object || []).find((o) => o.n === id);
    for (const { p, dark } of (drawn && drawn.d) || []) if (!dark) for (let i = 0; i < p.length; i++) { a[i % 3] = Math.min(a[i % 3], p[i]); b[i % 3] = Math.max(b[i % 3], p[i]); }
    const [x, y, z] = a.map((v, i) => (v + b[i]) / 200); if ([x, y, z].every(Number.isFinite)) out.push({ entity, x, y, z });
  }
  return out;
}
export function fillRoomLights(d) {
  const rooms = d?.room, groups = d?.roomGroups ?? [];
  if (!Array.isArray(rooms) || !Array.isArray(groups) || !Array.isArray(d?.lamps) ||
      rooms.some(r => !r?.id) || groups.some(g => !Array.isArray(g?.room))) return false;
  const lamps = d.lamps.filter(l => typeof l?.entity === "string" && l.entity.startsWith("light.") &&
    [l.x, l.y, l.z].every(Number.isFinite)).concat(drawnSwitches(d));
  if (!lamps.length) return false;
  if (!rooms.length || rooms.some((r) => r.light && r.light.length) || groups.some((g) => g.light && g.light.length)) return false;
  let n = 0;
  for (const r of rooms) {
    const o = outline(r); if (!o?.every(point => Array.isArray(point) && point.length >= 2 && point.every(Number.isFinite))) continue;
    const set = new Set(), y0 = r.y || 0, top = y0 + (r.ceilHeight || 2.6) + 0.3;
    for (const l of lamps) if (l.y >= y0 - 0.3 && l.y <= top && inside(o, l.x, l.z)) set.add(l.entity);
    r.light = [...set]; n += set.size;
  }
  const byId = Object.fromEntries(rooms.map((r) => [r.id, r]));
  for (const g of groups) g.light = [...new Set((g.room || []).flatMap((id) => (byId[id] && byId[id].light) || []))];
  return n > 0;
}
