/* Lamps that came with a file: a .glb with ha_entity on its lamps, or a drawing with lights. They get their place when the drawing is saved.
   A lamp that has a place already keeps it. */
import { planMode, bodyOf, inside } from "./planbuild.js";
import { writePos } from "./placement.js";
import { UP } from "./glb-house.js";
import { listCard, say } from "./lang.js";
import { ceilingOf, riseOf } from "./storey-heights.js";

const floorOf = (plan, r) => { const b = bodyOf(plan, r); return (b.floor || 0) + (r.floor || 0) + riseOf(b, r.storey || 0); };
const roomOf = (plan, q) => {
  const here = plan.room.filter((r) => inside([q.x, q.z], r.p)); if (q.storey != null) return here.find((r) => r.storey === q.storey);
  return here.filter((r) => q.y == null || q.y > floorOf(plan, r) - 0.3).sort((a, b) => floorOf(plan, b) - floorOf(plan, a))[0] || here[0];
};
export const roomFloor = (plan, q) => { const r = roomOf(plan, q); return r ? floorOf(plan, r) : 0; };

/** The saved places of the lamps, { entity: value }, in the metres of the card. from: { list: [{ ent, x, z, y?, storey? }], walls } */
export function places(plan, from) {
  const still = plan.wallList.filter((w) => from.walls.has(JSON.stringify([w.a, w.b]))).length;
  if (still * 2 < plan.wallList.length) return {};   // undone, or drawn over: the lamps belong to another house
  const { dx, dz } = planMode(plan), out = {};
  for (const q of from.list) {
    const r = roomOf(plan, q); if (!r) continue;
    const low = floorOf(plan, r), top = low + (r.ceilHeight || ceilingOf(bodyOf(plan, r), r.storey)), y = q.y;
    out[q.ent] = writePos({ x: q.x + dx, z: q.z + dz, ...(y == null ? {} : { modeKey: y > top - 0.35 ? "roof" : y < low + 0.15 ? "floor" : "own", h: Math.min(top, Math.max(low, y)) }) });
  }
  return out;
}
/** What a .glb was linked to, in words for the box after it is read: how many doors and lamps, what is not in the home, and which doors cannot swing. Nothing for a file without entities. */
export function linkedText(h, { doors = [], lights = [] }) {
  if (!doors.length && !lights.length) return ""; const S = h && h.states && Object.keys(h.states).length ? h.states : null, there = (q) => !S || !!S[q.ent], gone = [...new Set([...doors, ...lights].filter((q) => !there(q)).map((q) => q.ent))];
  const still = doors.filter((q) => there(q) && !q.swings && !/^lock\./.test(q.ent) && !UP.has(S?.[q.ent]?.attributes?.device_class)).length;
  return [say("Linked from the file: doors {a}, lamps {b}.", { a: doors.filter(there).length, b: new Set(lights.filter(there).map((q) => q.ent)).size }), gone.length && say("Not in Home Assistant: {l}.", { l: listCard(h, gone, 5) }),
    still && say("Doors that stand still and show open with colour and text: {n}. The file does not say how they are hung.", { n: still })].filter(Boolean).join(" ");
}
/** Writes them, never over a place that is there. The drawing is saved already: a lamp that could not be placed is placed by hand. */
export async function place(k, plan, from) {
  try {
    const fresh = places(plan, from); if (!Object.keys(fresh).length) return 0; let n = 0;
    const there = (await k._readOut("sg_utelampor_pos").catch(() => null)) || {};
    await k._others("sg_lampor_pos", (v) => { n = 0; for (const [id, p] of Object.entries(fresh)) if (!(id in v) && !(id in there)) { v[id] = p; n++; } return n ? null : { write: null }; });
    return n;
  } catch (e) { k._error("the lamps of the file", e); return 0; }
}
