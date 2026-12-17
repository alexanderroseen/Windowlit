// BETA-7: snabbkortets planbild ur husritningen (sg_planritning) när snabbkort-plan.json saknas (ny installation).
// Samma form som snabbkort-plan.json (format 1: box + grupper) men varje rum bär sin polygon (pp), så L-formade rum ritas rätt.
// Lamporna per rum härleds generellt: light.* vars område (entitetens eller enhetens) är rummets area_id. Lat-laddad av fn/snabbkort.js.
import { read } from "./halager.js";
import { normPlan, readPlan, planIsUsed, PLAN_KEY } from "./planbygge.js";
import { isSv } from "./sprak.js";

function lamps(h, area) {
  if (!area || !h || !h.entities) return [];
  const d = h.devices || {};
  return Object.values(h.entities).filter((e) => e.entity_id.startsWith("light.") && !e.hidden && (e.area_id || (d[e.device_id] || {}).area_id) === area).map((e) => e.entity_id);
}

export function planOutOfDrawing(ra, h) {
  const p = normPlan(ra || {});
  if (!planIsUsed(p)) return null;
  const storey = Math.min(...p.room.map((r) => r.storey || 0)), en = !isSv(h), raMap = new Map((ra.room || ra.rooms || []).map((r) => [r && r.id, r]));
  const room = p.room.filter((r) => (r.storey || 0) === storey && r.p.length >= 3);   // entréplanet; fler våningar visas i 3D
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
