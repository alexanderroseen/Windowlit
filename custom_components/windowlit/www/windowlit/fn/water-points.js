/* Where the home has water that can leak: the only list of the kinds of things in the catalogue that carry it, and which room each one stands in.
   The sensor plan asks for the rooms, and a leak sensor that is dragged asks for the nearest thing. Only reads the model and what is furnished, saves nothing.
   A ready-made model has its own list (heat.water) and its own names, and is not read here. */

/* How much a sensor helps, 1 = most: what fills or heats water by itself, then sinks and pipes that are hidden in a cupboard, then what is seen when it leaks.
   A room with a shower or a bath (4) is a wet room: it comes after the others, whatever else stands there. The model does not know where the floor drains are.
   No kind of fridge in the catalogue says that it is connected to water, and the indoor unit of an air heat pump has none. */
const KINDS = {
  1: "dishwasher washer washerDryerStack waterHeater wallWaterHeater groundSourceHeatPump pipedWallBoiler pressureTank waterSoftener",
  2: "sinkUnit kitchenRow islandHobSink insetSink doubleInsetSink utilitySink standingLaundrySink waterMeterShutoff manifoldCabinet",
  3: "toilet tallCisternToilet urinal bidet squatToilet washbasin vanityUnit compactBasin faucet",
  4: "shower bathtub builtInBathtub rainShower thermostatMixer",
};
export const WATER = Object.fromEntries(Object.entries(KINDS).flatMap(([level, l]) => l.split(" ").map((type) => [type, Number(level)])));
const WET = 4, isOutdoor = (r) => !!r.outdoor || r.type === "balcony";

const furnished = (k) => ({ ...(k._data && k._data.planItems), ...k._fmStorage });
/** The kind of a thing; a copy is of the same kind as what it was copied from. */
function kindOf(k, all, f) {
  if (f.type || !f.copyOf) return f.type;
  const group = ((k._data && k._data.furnishings) || {})[f.copyOf], from = all[f.copyOf] || (Array.isArray(group) && all[group[0]]);
  return from && from.type;
}
/** The room a thing stands in, on its own floor, where it is drawn now. */
function positionOf(k, id, f) {
  const b = k._objBox().get(id), [x, y, z] = b ? [(b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2] : [f.x, f.y || 0, f.z];
  return { x, y, z, room: (Number.isFinite(x) && Number.isFinite(z) && k._roomAt(x, z, y + 0.1)) || null };
}
const roomOf = (k, id, f) => positionOf(k, id, f).room;

/** Visible things of the requested kinds, including copies and local changes to the drawing. */
export function placedThings(k, kinds) {
  const all = furnished(k), out = [];
  for (const [id, f] of Object.entries(all)) {
    const type = f && !f.hidden && kindOf(k, all, f);
    if (type && Object.hasOwn(kinds, type)) out.push({ id, type, nameLabel: f.nameLabel || "", ...positionOf(k, id, f) });
  }
  return out;
}

/** Every visible thing that is furnished, and the named things of a ready-made model: { id, nameLabel, room }. room is null outdoors. */
export function everyThing(k) {
  const out = Object.entries(furnished(k)).filter(([, f]) => f && !f.hidden).map(([id, f]) => ({ id, nameLabel: f.nameLabel || k._itemsName(id) || "", room: roomOf(k, id, f) })), had = new Set(out.map((x) => x.id)), d = k._data || {};
  for (const [id, nameLabel] of Object.entries(d.furnitureName || {})) if (nameLabel && !had.has(id)) out.push({ id, nameLabel, room: roomOf(k, d.furnishings?.[id]?.[0] || id, {}) });
  return out;
}

/** Every thing with water: { id, level, nameLabel, room }. room is null outdoors. */
export function waterThings(k) {
  return placedThings(k, WATER).map(({ id, type, nameLabel, room }) => ({ id, level: WATER[type], nameLabel, room }));
}

/** The rooms with water, where a sensor helps most first: { room, level, wet, things }, and in each the most urgent thing first. */
export function waterRooms(k) {
  const rooms = new Map();
  for (const t of waterThings(k)) if (t.room && !isOutdoor(t.room)) { if (!rooms.has(t.room.id)) rooms.set(t.room.id, { room: t.room, things: [] }); rooms.get(t.room.id).things.push(t); }
  const l = [...rooms.values()];
  for (const r of l) { r.things.sort((a, b) => a.level - b.level); r.level = r.things[0].level; r.wet = r.things.some((t) => t.level === WET); }
  return l.sort((a, b) => a.wet - b.wet || a.level - b.level || b.things.length - a.things.length);
}

/** The room of a sensor: its area in Home Assistant, else where somebody has put it in the picture, else the thing it is connected to. */
export function sensorRoom(k, id) {
  const area = k._entRoom(id); if (area) return area;
  const m = k._entMesh && k._entMesh.get(id), p = m && m.userData.place === "saved" && m.position, put = p && k._roomAt(p.x, p.z, p.y); if (put) return put.id;
  const thing = Object.entries(furnished(k)).find(([, f]) => f && !f.hidden && f.ent === id), r = thing && roomOf(k, ...thing);
  return r ? r.id : null;
}

/* "Not needed" is saved for the room together with how urgent it was: a washing machine that comes later to a room with a washbasin is asked about again. */
const notKey = (room, level) => `lack:room:${room}:${level}`;
/** The key of the advice for a room, and whether somebody has said that it is not needed. not = the saved keys. */
export function answerFor(r, not) {
  for (let level = 1; level <= r.level; level++) if (not.has(notKey(r.room.id, level))) return { keyName: notKey(r.room.id, level), not: true };
  return { keyName: notKey(r.room.id, r.level), not: false };
}
