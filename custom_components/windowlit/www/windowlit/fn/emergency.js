// The same three catalogue entries on the printed plan and in a leak alert.
// No inferred fittings, contact details, entity names or live readings on the sheet.
import { placedThings, sensorRoom } from "./water-points.js";
import { roomAt } from "./room-at.js";
import { storeyNames } from "./storey-name.js";
import { say } from "./lang.js";

const kinds = { waterMeterShutoff: "Main water shut-off", breakerPanel: "Electrical panel", fireExtinguisher: "Fire extinguisher" };
export function equipment(k) {
  return placedThings(k, kinds).filter((p) => p.room?.box).map((p) => ({
    ...p, storey: p.room.storey || 0, number: Object.keys(kinds).indexOf(p.type) + 1, title: say(kinds[p.type]),
  }));
}

export const name = (room) => (room.nameLabel ? say(room.nameLabel) : room.id);   // inside a longer text and on paper nobody else turns it into the language of the screen
export function legend(items) {
  return [...new Set(items.map((p) => p.type))].sort((a, b) => Object.keys(kinds).indexOf(a) - Object.keys(kinds).indexOf(b)).map((type) => {
    const group = items.filter((p) => p.type === type), { number, title } = group[0];
    return { number, title, rooms: [...new Set(group.map((p) => name(p.room)))].join(", ") };
  });
}

// Sample the straight stretches as well as turns. A route can cross a hallway without turning.
function through(rooms, parts, start, end) {
  const out = [start];
  const add = (r) => { if (r && r !== out.at(-1)) out.push(r); };
  for (const { p, storey } of parts) {
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], n = Math.max(1, Math.ceil(a.distanceTo(b) / 0.2));
      for (let j = 0; j <= n; j++) {
        const r = roomAt(rooms, a.x + (b.x - a.x) * j / n, a.z + (b.z - a.z) * j / n, { storey });
        if (r && (r.storey || 0) === storey) add(r);
      }
    }
  }
  add(end);
  return out;
}

/** Where a sensor is: { id, room, x, z }, from where it is placed in the house, else from its room. null when nobody knows. */
export function sensorPlace(k, id) {
  const mesh = k._entMesh?.get(id), pos = mesh?.userData?.place === "saved" && mesh.position;
  const room = (pos && k._roomAt(pos.x, pos.z, pos.y)) || k._data.room.find((r) => r.id === sensorRoom(k, id));
  if (!room?.box) return null;
  const [x, z, right, back] = room.box;
  return { id, room, x: pos ? pos.x : (x + right) / 2, z: pos ? pos.z : (z + back) / 2 };
}

export async function leakDirections(k, ids) {
  const taps = equipment(k).filter((p) => p.type === "waterMeterShutoff");
  if (!taps.length) return ids.map(() => say("No main water shut-off is marked on the plan."));
  const rooms = k._data.room, floor = storeyNames(k._data, k._hass), several = new Set(rooms.map((r) => r.storey || 0)).size > 1;
  const place = (r) => [several && floor(r.storey || 0), name(r)].filter(Boolean).join(" · ");
  const unknown = () => say("Main water shut-off") + ": " + [...new Set(taps.map((p) => place(p.room)))].join(", ") + ". " + say("No route found.");
  const origins = ids.map((id) => sensorPlace(k, id));
  let ways, point;
  if (origins.some((s) => s && !taps.some((t) => t.room === s.room))) {
    try {
      const [{ waysOf }, W, { THREE }] = await Promise.all([import("./motion-trail.js"), import("./walk.js"), import("../overview.js")]);
      point = (p) => ({ id: p.id, room: p.room, storey: p.room.storey || 0, at: new THREE.Vector3(p.x, p.room.y || 0, p.z) });
      ways = waysOf(W, k);
    } catch { /* The marked rooms are still useful without the walking network. */ }
  }
  return origins.map((s) => {
    if (!s) return unknown();
    if (taps.some((t) => t.room === s.room)) return say("Main water shut-off") + ": " + place(s.room);
    if (!ways) return unknown();
    const routes = taps.map((t) => ({ t, ...ways.get(point(s), point(t)) })).filter((r) => r.parts?.length);
    const best = routes.sort((a, b) => a.m - b.m)[0];
    if (!best) return unknown();
    const path = through(rooms, best.parts, s.room, best.t.room);
    const steps = path.flatMap((r, i) => i && (r.storey || 0) !== (path[i - 1].storey || 0) ? [say("Stairs"), place(r)] : [place(r)]);
    return say("Route to the main water shut-off") + ": " + steps.join(" → ");
  });
}
