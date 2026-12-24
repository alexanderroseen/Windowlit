


import { read } from "./ha-storage.js";
import { normPlan, readPlan, planIsUsed, PLAN_KEY } from "./planbuild.js";
import { wanted } from "./lang.js";

function lamps(h, area) {
  if (!area || !h || !h.entities) return [];
  const d = h.devices || {};
  return Object.values(h.entities).filter((e) => e.entity_id.startsWith("light.") && !e.hidden && (e.area_id || (d[e.device_id] || {}).area_id) === area).map((e) => e.entity_id);
}

export function planOutOfDrawing(ra, h) {
  const p = normPlan(ra || {});
  if (!planIsUsed(p)) return null;
  const storey = Math.min(...p.room.map((r) => r.storey || 0)), en = wanted(h) === "en", raMap = new Map((ra.room || ra.rooms || []).map((r) => [r && r.id, r]));
  const room = p.room.filter((r) => (r.storey || 0) === storey && r.p.length >= 3);
  if (!room.length) return null;
  const xs = room.flatMap((r) => r.p.map((q) => q[0])), zs = room.flatMap((r) => r.p.map((q) => q[1]));
  const box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
  if (box[2] - box[0] < 0.5 || box[3] - box[1] < 0.5) return null;
  const groups = room.map((r) => {
    const x = r.p.map((q) => q[0]), z = r.p.map((q) => q[1]), o = raMap.get(r.id) || {};
    return { id: r.id, nameLabel: (en && typeof o.name_en === "string" && o.name_en) || r.nameLabel || r.id, light: lamps(h, r.area_id), room: [[Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)]], pp: [r.p] };
  });
  return { format: 1, box, groups, source: "ritning" };
}

export async function readDrawingOfPlan(h) {
  try { const ra = await read(h, PLAN_KEY), v = ra && (ra.walls || ra.bodies) ? await readPlan(ra) : ra; return planOutOfDrawing(v, h); } catch (e) { return null; }
}
