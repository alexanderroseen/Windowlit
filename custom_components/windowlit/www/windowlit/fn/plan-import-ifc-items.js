import { list, units } from "./plan-import-ifc-step.js";
import { span } from "./plan-import-ifc-geometry.js";
import { counted, matcher } from "./plan-import-sh3d.js";

const roofs = { ".FLAT_ROOF.": "flat", ".SHED_ROOF.": "shed", ".GABLE_ROOF.": "gable",
  ".HIP_ROOF.": "hip", ".HIPPED_GABLE_ROOF.": "half_hip", ".GAMBREL_ROOF.": "gambrel",
  ".MANSARD_ROOF.": "mansard", ".PAVILION_ROOF.": "hip" };
const stairs = { ".STRAIGHT_RUN_STAIR.": "stairs", ".HALF_TURN_STAIR.": "returnStairs", ".QUARTER_TURN_STAIR.": "stairPost" };
const degrees = r => Math.round(r * 180 / Math.PI);

// Prefer a declared slope. Otherwise use the normal to a sloping roof slab.
function pitch({ db, shape, parent }, roof) {
  const { args, all, type } = db;
  const unit = units(db, ".PLANEANGLEUNIT.");
  const parts = all("SLAB").filter(id => parent.get(id) === roof);
  const ids = new Set([roof, ...parts]);
  for (const rel of all("RELDEFINESBYPROPERTIES")) {
    const row = args(rel);
    if (!list(row[4]).some(id => ids.has(id))) continue;
    for (const id of list(args(row[5])[4])) {
      const [name,, value, explicit] = args(id);
      if (type(id) !== "PROPERTYSINGLEVALUE" || !/^(slope|pitch|roofangle)$/i.test(name)) continue;
      const scale = explicit ? units(db, ".PLANEANGLEUNIT.", explicit) : unit;
      if (scale && Number.isFinite(+value)) return degrees(+value * scale);
    }
  }
  for (const id of ids) {
    const normal = shape(id)?.body?.base[3];
    if (normal && Math.hypot(normal[0],normal[1]) > .001) return degrees(Math.atan2(Math.hypot(normal[0],normal[1]),Math.abs(normal[2])));
  }
}

export function extras(context, drawing, kinds, left, skipped) {
  const { db: { args, all, type }, shape, metres, floorOf, parent } = context;
  const roofIds = all("ROOF");
  for (const id of roofIds) {
    const form = roofs[args(id)[8]], i = context.roofIndex ? context.roofIndex(id) : roofIds.length===1 ? 0 : -1;
    if (!form || !drawing.bodies[i]) { skipped.push(id); continue; }
    const roof = drawing.bodies[i].roof = { shape: form };
    if (form !== "flat") {
      const angle = pitch(context,id);
      if (angle >= 5 && angle <= 50) roof.pitch = angle;
      else left.push(["The roof pitch could not be read. Check it in the drawing tool."]);
    }
  }
  const match = kinds && matcher(kinds), furniture = [], matches = [];
  for (const item of ["FURNITURE","FURNISHINGELEMENT","SANITARYTERMINAL","STAIR","STAIRFLIGHT"].flatMap(all)) {
    const row = args(item), body = shape(item)?.body;
    if (type(item) === "STAIRFLIGHT" && type(parent.get(item)) === "STAIR") continue;
    if (!match || !body || furniture.length >= 300 || Math.hypot(...body.rise.slice(0,2)) > .01) { skipped.push(item); continue; }
    const { p, base, rise } = body, box = span(p, [[0,0,0], base[1]]);
    const size = [box.width, box.depth, Math.abs(rise[2])].map(metres);
    const name = typeof row[2] === "string" ? row[2].slice(0,60) : "";
    const stair = type(item) === "STAIRFLIGHT" ? "stairs" : type(item) === "STAIR" && stairs[row[8]];
    const names = [stair && kinds.types[stair]?.nameLabel, name, row[4]].filter(x => typeof x === "string" && x);
    const hit = size.every(n => n > 0) && match(names, size);
    if (!hit || (stair && stair !== hit.id)) { skipped.push(item); continue; }
    matches.push((name || item)+" → "+hit.id);
    const [x,y,z] = box.center;
    furniture.push({ type: hit.id, name, x: metres(x), y: metres(-y), floor: floorOf(item,z),
      facing: (540 - degrees(Math.atan2(base[1][1],base[1][0]))) % 360, w: size[0], d: size[1], h: hit.h });
  }
  if (kinds) drawing.furniture = furniture;
  if (skipped.length) left.push(["IFC objects without usable geometry or a catalogue match ({n}): {a}.",
    { n: skipped.length, a: counted(skipped.map(id => String(args(id)[2] || "Ifc" + type(id)).slice(0,60))) }]);
  if (matches.length) left.push(["Check the catalogue matches based on names and sizes: {a}.",{a:counted(matches)}]);
}
