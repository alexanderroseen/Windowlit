// IFC2X3 and IFC4 share the product, placement and relationship fields used here.
import { step, list, units } from "./plan-import-ifc-step.js";
import { geometry, span, sub, dot, point } from "./plan-import-ifc-geometry.js";
import { SLAB } from "./storey-heights.js";
import { LIMIT } from "./planbuild.js";
import { extras } from "./plan-import-ifc-items.js";

const round = x => Math.round(x * 1000) / 1000;
const safe = f => { try { return f(); } catch (e) { if (!(e instanceof RangeError)) throw e; } };
const label = s => typeof s === "string" ? s.trim().slice(0, LIMIT.nameLabel) : "";
function links({ all, args }, rel, children, parent) {
  const links = new Map();
  for (const id of all(rel)) {
    const row = args(id);
    for (const child of [].concat(row[children])) if (child) links.set(child, row[parent]);
  }
  return links;
}

export async function read(file, { areas, kinds } = {}) {
  const db = await step(file), { all, args, type } = db, g = geometry(db);
  const buildings = all("BUILDING"), own = args(all("PROJECT")[0])[2] === "Windowlit";
  if (buildings.length > (own ? LIMIT.bodyList : 1)) throw new Error("The IFC file contains several buildings. Export one building at a time");
  const wallIds = [...all("WALL"), ...all("WALLSTANDARDCASE"), ...all("WALLELEMENTEDCASE")];
  const empty = "No walls or rooms could be read. Include walls or spaces in the IFC export";
  if (!own && !wallIds.length && !all("SPACE").length) throw new Error(empty);
  const scale = units(db, ".LENGTHUNIT.");
  if (!scale) throw new Error("The IFC length unit is missing or unsupported. Export in metres or millimetres");
  const metres = n => round(n * scale), xy = p => [metres(p[0]), metres(-p[1])];
  const parent = links(db, "RELAGGREGATES", 5, 4), container = links(db, "RELCONTAINEDINSPATIALSTRUCTURE", 4, 5);
  const material = links(db, "RELASSOCIATESMATERIAL", 4, 5);
  const hosts = links(db, "RELVOIDSELEMENT", 5, 4), holes = links(db, "RELFILLSELEMENT", 5, 4);
  const floors = all("BUILDINGSTOREY").map(id => {
    const a = args(id);
    return { id, place: a[5], name: label(a[2] || a[7]), z: a[9] ?? safe(() => g.placement(a[5])[0][2]) ?? 0, height: 0 };
  }).sort((a,b) => a.z - b.z);
  if (!floors.length) floors.push({ z: 0, name: "", height: 0 });
  const byId = new Map(), byPlace = new Map();
  floors.forEach(({ id, place }, i) => { if (id) byId.set(id,i); if (place) byPlace.set(place,i); });
  function floorOf(id, z) {
    let place = args(id)[5];
    for (let i = 0; i < 64 && (id || place); i++) {
      if (byId.has(id)) return byId.get(id);
      if (byPlace.has(place)) return byPlace.get(place);
      id = container.get(id) || parent.get(id);
      place = args(place)[0];
    }
    return Math.max(0, floors.findLastIndex(f => f.z <= z + .01 / scale));
  }
  function thickness(id) {
    let m = material.get(id);
    if (type(m) === "MATERIALLAYERSETUSAGE") m = args(m)[0];
    if (type(m) === "MATERIALLAYERSET") return list(args(m)[0]).reduce((sum, layer) => sum + args(layer)[1], 0);
    if (type(m) === "MATERIALLAYER") return args(m)[1];
  }
  const bodies = buildings.map((id,i) => ({ id: "k"+(i+1), name: label(args(id)[2]), levels: floors.filter(f=>parent.get(f.id)===id) }));
  const address = floor => {
    const b = own && bodies.find(x=>x.levels.includes(floors[floor]));
    return b ? { body:b.id, floor:b.levels.indexOf(floors[floor]) } : { floor };
  };
  const walls = [], rooms = [], openings = [], wallById = new Map(), notes = [], left = [], skipped = [];
  for (const id of wallIds.sort((a,b) => Number(a.slice(1)) - Number(b.slice(1)))) {
    const shape = safe(() => g.shape(id));
    if (!shape) { skipped.push(id); continue; }
    const { body, axis } = shape, box = body && span(body.p, axis), line = axis || box?.axis;
    if (!line || Math.hypot(...sub(...line)) * scale < .05) { skipped.push(id); continue; }
    const floor = floorOf(id, line[0][2]), t = metres(box?.depth || thickness(id));
    const wall = { id: "w" + (walls.length+1), a: xy(line[0]), b: xy(line[1]), ...address(floor) };
    if (t > 0) wall.t = t;
    if (body) floors[floor].height = Math.max(floors[floor].height, metres(Math.abs(body.rise[2])));
    walls.push(wall);
    wallById.set(id, { wall, line, z: shape.m[0][2] });
  }
  const free = new Map(Object.values(areas || {}).filter(Boolean).map(a => [String(a.name || a.area_id).toLowerCase(), a.area_id]));
  for (const id of all("SPACE")) {
    const body = safe(() => g.shape(id))?.body;
    if (!body) { skipped.push(id); continue; }
    const name = label(args(id)[7] || args(id)[2]), key = name.toLowerCase(), area_id = free.get(key);
    free.delete(key);
    const level = floorOf(id,body.p[0][2]);
    rooms.push({ ...(own ? {base:metres(body.p[0][2]-floors[level].z),ceiling:metres(body.rise[2])} : {}), id: "r" + (rooms.length+1), name, ...(area_id ? { area_id } : {}), p: body.p.map(xy), ...address(level) });
  }
  if (!own && !walls.length) {
    const reason = wallIds.length
      ? "No usable wall geometry. Export walls with axes or extruded profiles instead of triangles"
      : "Only rooms were imported. Draw the walls or include them in the IFC export";
    if (!rooms.length) throw new Error(wallIds.length ? reason : empty);
    left.push([reason]);
  }
  for (const id of [...all("DOOR"), ...all("WINDOW"), ...all("DOORSTANDARDCASE"), ...all("WINDOWSTANDARDCASE")]) {
    const hole = holes.get(id), host = wallById.get(hosts.get(hole));
    if (!host) { skipped.push(id); continue; }
    const { wall, line, z } = host, delta = sub(line[1], line[0]), length = Math.hypot(...delta);
    const cut = safe(() => g.shape(hole)), fill = safe(() => g.shape(id)), solid = cut?.body || fill?.body;
    const box = solid && span(solid.p, line), height = args(id)[8] ?? Math.abs(solid?.rise[2]), width = args(id)[9] ?? box?.width;
    const frame = args(id)[5] ? fill?.m : cut?.m;
    if (!frame || !(height > 0 && width > 0)) { skipped.push(id); continue; }
    const center = box?.center || point(frame, [width/2, 0]), pos = metres(dot(sub(center, line[0]), delta) / length);
    const window = type(id).startsWith("WINDOW");
    openings.push({ id: "o" + (openings.length+1), wall: wall.id, type: (own && ({garageDoor:"garage_door",slidingDoor:"sliding_door",glazing:"glazing"})[args(id)[4]]) || (window ? "window" : "door"),
      pos, width: metres(width), height: metres(height), ...(window ? { sill: Math.max(0, metres(center[2] - z)) } : {}) });
  }
  const dimensions = levels => levels.map((f,i) => {
    const rise = (levels[i+1]?.z - f.z) * scale - SLAB;
    return rise >= 2 && rise <= 5 ? round(rise) : f.height || 2.5;
  });
  const ceilings = dimensions(floors);
  const building = { id: "k1", floors: floors.length, ceiling: ceilings[0], ceilings };
  const drawing = { v: 2, bodies: [building], walls, rooms, openings };
  if (own && bodies.length && bodies.every(b=>b.levels.length)) {
    drawing.bodies = bodies.map(({id,name,levels}) => ({
      id,name,base:metres(levels[0].z),floors:levels.length,ceiling:dimensions(levels)[0],ceilings:dimensions(levels)
    }));
  }
  const north = all("GEOMETRICREPRESENTATIONCONTEXT").map(id => args(id)[5]).find(Boolean);
  const dir = north && safe(() => g.xyz(north));
  if (dir) drawing.north = (Math.round(Math.atan2(dir[0], dir[1]) * 180 / Math.PI) + 360) % 360;
  extras({ db, shape: id => safe(() => g.shape(id)), metres, floorOf, parent, roofIndex: own ? id => bodies.findIndex(b=>b.levels.some(f=>f.id===container.get(id))) : null }, drawing, kinds, left, skipped);
  return { drawing, passages: [], notes, left, unfit: [], names: floors.map(f => f.name) };
}
