// The washing machines, dryers, dishwashers, ovens and 3D printers of a room, and how each of them is: for the picture of the house (house-mode.js) and the sheet of a room (quick-room-sheet.js).
//   machinesNow(h)       [{ area, entity, label, does, left }]   does: "left", "on", "paused", "wrong", "waits", "done", "off" or "gone" (time-left.js says which)
//   standsIn(h, rooms, device)   the room where the drawing has the thing, or undefined: it goes before the area in Home Assistant
//   machineSay(h, m)     "47 min left, done 18:40", "Not running"; short: "47 min"
import { doneList } from "./done.js";
import { t } from "./lang.js";
import { areaOfEntity } from "./room-facts.js";
import { leftText, machineList, shortTime } from "./time-left.js";

const KIND = { washer: "Washing machine", dryer: "Tumble dryer", dish: "Dishwasher", oven: "Oven" }, REST = { on: "Running", paused: "Paused", done: "Done", off: "Not running", wrong: "Needs attention", waits: "Waiting to start", gone: "Not responding" };
let last = {};
export function machinesNow(h, now = Date.now()) {
  const minute = Math.floor(now / 6e4); if (last.h === h && last.minute === minute) return last.list;
  const all = machineList(h, now), list = all.map((m) => ({
    area: m.ids.map((e) => areaOfEntity(h, e)).find(Boolean) || h.devices?.[m.device]?.area_id || null, entity: m.left?.entity || m.says[0] || m.ids[0], left: m.left,
    does: m.does === "off" && m.says.length && doneList(h.states, m.says, now, h.entities).length ? "done" : m.does,
    device: m.device, label: (KIND[m.kind] && !(m.name && all.some((x) => x !== m && x.kind === m.kind)) ? t(h, KIND[m.kind]) : m.name) || m.device,   // two of a kind bear their own names
  }));
  last = { h, minute, list }; return list;
}
export const standsIn = (h, rooms, device) => (device ? (rooms || []).find((r) => (r.things || []).some((e) => h?.entities?.[e]?.device_id === device)) : undefined);
export const machineSay = (h, m, short = false) => (m.left && m.does === "left" ? (short ? shortTime(h, m.left.minutes) : leftText(h, m.left)) : t(h, REST[m.does]));
export const machineIcon = (m) => (/^(gone|wrong)$/.test(m.does) ? "warning" : m.does === "done" ? "tick" : "laundry");
