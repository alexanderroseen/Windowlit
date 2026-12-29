


import { read } from "./ha-storage.js";
import { normPlan, readPlan, planIsUsed, PLAN_KEY } from "./planbuild.js";
import { wanted } from "./lang.js";
import { linkedPlan } from "./room-areas.js";
import { asLight } from "./light-parts.js";
import { groundStorey } from "./storey-name.js";

/** The switches that are connected to a drawn lamp: the same rule as in 3D. The catalogue is fetched only by a home that has one. */
export async function drawnSwitches(items) {
  const of = Object.values(items || {}).filter((f) => f && typeof f.ent === "string" && f.ent.startsWith("switch.")); if (!of.length) return new Set();
  const kit = await import("./kit.js"); await kit.templates(items); return new Set(of.filter((f) => kit.givesLight(f.type, f.ent) && kit.TYPES[f.type]).map((f) => f.ent));
}
function lamps(h, area, drawn) {
  if (!area || !h || !h.entities) return [];
  const d = h.devices || {};
  return Object.values(h.entities).filter((e) => (drawn.has(e.entity_id) ? asLight(h, e.entity_id) === e.entity_id : e.entity_id.startsWith("light.") && !e.hidden) && (e.area_id || (d[e.device_id] || {}).area_id) === area).map((e) => e.entity_id);
}

export function planOutOfDrawing(ra, h, drawn = new Set()) {
  const p = linkedPlan(normPlan(ra || {}), h && h.areas);   // a room that has the name of an area has its lights here too, as in 3D
  if (!planIsUsed(p)) return null;
  const low = Math.min(...p.room.map((r) => r.storey || 0)), ground = groundStorey(p), storey = p.room.some((r) => (r.storey || 0) === ground) ? ground : low, en = wanted(h) === "en", raMap = new Map((ra.room || ra.rooms || []).map((r) => [r && r.id, r]));
  const room = p.room.filter((r) => (r.storey || 0) === storey && r.p.length >= 3);
  if (!room.length) return null;
  const xs = room.flatMap((r) => r.p.map((q) => q[0])), zs = room.flatMap((r) => r.p.map((q) => q[1]));
  const box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
  if (box[2] - box[0] < 0.5 || box[3] - box[1] < 0.5) return null;
  const name = (r) => (en && typeof (raMap.get(r.id) || {}).name_en === "string" && raMap.get(r.id).name_en) || r.nameLabel || r.id;
  const groups = room.map((r) => {
    const x = r.p.map((q) => q[0]), z = r.p.map((q) => q[1]);
    return { id: r.id, nameLabel: name(r), area_id: r.area_id || null, light: lamps(h, r.area_id, drawn), room: [[Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)]], pp: [r.p] };
  });
  // the other storeys are not in the drawing, but their rooms are still rooms of the home
  const elsewhere = p.room.filter((r) => (r.storey || 0) !== storey).map((r) => ({ id: r.id, nameLabel: name(r), area_id: r.area_id || null, light: lamps(h, r.area_id, drawn) }));
  return { format: 1, box, groups, ...(elsewhere.length ? { elsewhere } : {}), source: "ritning" };
}

export async function readDrawingOfPlan(h) {
  try { const ra = await read(h, PLAN_KEY), v = ra && (ra.walls || ra.bodies) ? await readPlan(ra) : ra; return planOutOfDrawing(v, h, await drawnSwitches(v && v.items).catch(() => new Set())); } catch (e) { return null; }
}

/** A home without a drawing: its rooms out of the areas in Home Assistant, as areas-start.js would draw them. A guess that is only shown, never saved. null when there are fewer than two rooms, or no lamp in them. */
export async function drawingOfAreas(h) {
  try {
    const m = await import("./plan-from-areas.js"), A = m.areaRows(h), rooms = A.rows.filter((r) => r.floor != null); if (rooms.length < 2 || !rooms.some((r) => r.lamps.length)) return null;
    const p = planOutOfDrawing({ ...(await readPlan(m.planOf(A.rows, { cellar: A.cellar }))), use: true }, h); return p && { ...p, guess: true };
  } catch (e) { return null; }
}
