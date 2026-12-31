

import { normPlan, normBody, OUTDOOR } from "./planbuild.js";
import { toV1Storage } from "./plan-v1.js";
import { hasLooks } from "./opening-look.js";
import { hasKept } from "./plan-kept.js";
import { fromFile, toFile } from "./wall-arc.js";

const ROOF_SHAPE = { flat: "flat", gableRoof: "gable", hipRoof: "hip", monoPitch: "shed", gambrel: "gambrel", mansard: "mansard", halfHip: "half_hip", none: "none" };
const S_PART = [["type", "type", { chimney: "chimney", dormer: "dormer", skylight: "skylight" }], ["b", "w"]];
const S_ROOF = [["form", "shape", ROOF_SHAPE], ["slope", "pitch"], ["lower", "lower_pitch"], ["hip", "hip_pitch"], ["breakAt", "break"], ["ridge", "ridge"], ["slopeDir", "slope_dir"], ["eaves", "eaves"], ["knee", "wall_height"], ["up", "height"], ["colour", "color"], ["edge", "edge", [["colour", "color"]]], ["parts", "parts", S_PART]];
const BODY_TYPE = { house: "house", garage: "garage", shed: "shed", carport: "carport", extension: "extension", patioRoof: "patio_roof" };
const FLOOR = { parquet: "parquet", tile: "tile", slate: "slate", slate_square: "slate_square", concrete: "concrete", paint: "paint", rug: "carpet" };
/** The fields of the file: [name in the drawing, name in the file, its words or its own fields]. */
export const S_PLAN = [["nameLabel", "name"], ["use", "use"], ["north", "north"],
  ["building", "building", [["type", "type", { villa: "house", apartment: "apartment" }], ["tr", "floor"]]],
  ["bodyList", "bodies", [["nameLabel", "name"], ["type", "type", BODY_TYPE], ["storeys", "floors"], ["ceilHeight", "ceiling"], ["ceilings", "ceilings"], ["floor", "base"], ["roof", "roof", S_ROOF], ["open", "open"]]],
  ["wallList", "walls", [["facade", "facade"], ["colour", "color"], ["inside", "inside", [["colour", "color"]]], ["glass", "glass", [["colour", "color"], ["header_colour", "header_color"]]], ["joints", "joints", [["colour", "color"]]], ["storey", "floor"], ["side", "side", { outdoor: "outside", neighbour: "neighbour", indoor: "inside" }], ["body", "body"]]],
  ["room", "rooms", [["group", "group"], ["floor_mat", "floor_material", FLOOR], ["floor_colour", "floor_color"], ["floors", "floors", [["mat", "material", FLOOR], ["colour", "color"], ["trim", "trim", [["b", "w"], ["colour", "color"]]]]], ["nameLabel", "name"], ["storey", "floor"], ["type", "type", { balcony: "balcony" }], ["body", "body"], ["ceilHeight", "ceiling"], ["floor", "base"]]],
  ["openings", "openings", [["wall", "wall"], ["type", "type", { door: "door", windowPane: "window", garageDoor: "garage_door", slidingDoor: "sliding_door", glazing: "glazing", free: "custom" }],
    ["width", "width"], ["height", "height"], ["sill", "sill"], ["hingeSide", "hinge", { side: "side", peak: "top" }], ["out", "out"], ["ent", "entity"], ["form", "shape"], ["muntins", "muntins"], ["panels", "panels"], ["flush", "flush"], ["down", "down"], ["lock", "lock"], ["look", "look"], ["colour", "color"], ["frame_colour", "frame_color"], ["handle", "handle"], ["grip", "grip"], ["tint", "tint"], ["thickness", "thickness"]]],
  ["underlay", "underlays", [["storey", "floor"], ["b", "w"], ["op", "opacity"], ["isVisible", "visible"]]],
  ["regions", "areas"], ["measure", "measured"], ["plot", "plot"],
  ["mark", "ground", [["sort", "kind", { grass: "grass", gravel: "gravel", tiles: "paving", asphalt: "asphalt", flowerbed: "flowerbed", water: "water" }], ["depth", "depth"], ["colour", "color"], ["h", "h"], ["snow", "snow"], ["ent", "entity"]]],
  ["deck", "decks", [["railing", "railing", { none: "none", alla: "all" }], ["stairs", "stairs", [["edge", "edge"], ["width", "width"]]], ["colour", "color"]]],
  ["lines", "lines", [["sort", "kind", { fence: "fence", hedge: "hedge", masonry: "wall", privacyScreen: "screen", lightString: "light_string", kerb: "kerb" }], ["colour", "color"], ["ent", "entity"]]],
  ["tree", "trees", [["species", "species", { pine: "pine", spruce: "spruce", birch: "birch", rowan: "rowan", maple: "maple", young: "young", thuja: "thuja", shrub: "shrub" }], ["nameLabel", "name"], ["ent", "entity"], ["lamps", "lights"]]],
  ["height", "heights"]];
function swap(o, schema, toEn) {
  if (Array.isArray(o)) return o.map((x) => swap(x, schema, toEn));
  if (!o || typeof o !== "object") return o;
  // Read from the original and written to a copy: "floor" is the storey of a room in the file and its height in the drawing, and one name must not be renamed twice.
  const u = { ...o }; for (const [sv, en] of schema) delete u[toEn ? sv : en];
  for (const [sv, en, s] of schema) {
    const from = toEn ? sv : en; if (!(from in o)) continue;
    let x = o[from];
    if (Array.isArray(s)) x = swap(x, s, toEn);
    else if (s) { const tr = Object.entries(s).find((q) => q[toEn ? 0 : 1] === x); if (tr) x = tr[toEn ? 1 : 0]; }
    u[toEn ? en : sv] = x;
  }
  return u;
}

export function planToStorage(plan) {
  const p = planForm(plan), { bodyList, ...v1 } = p;
  const std = normBody({ storeys: p.storeys, ceilHeight: p.ceilHeight, roof: { form: p.roof, slope: Math.max(5, p.roofPitch), ridge: p.ridge } }, "k1");
  const v2 = bodyList.length > 1 || JSON.stringify(bodyList[0]) !== JSON.stringify(std) || !["flat", "gableRoof", "none"].includes(p.roof)
    || p.room.some((r) => r.ceilHeight != null || r.floor != null || r.group || r.floor_mat || r.floor_colour || r.floors || r.holes || r.measured || r.written || r.accepted || r.size_from) || p.underlay.some((u) => u.measures) || p.wallList.some((w) => w.facade || w.inside || w.joints || w.locked || w.arc || w.tops) || hasLooks(p) || p.openings.some((o) => o.panels || o.flush || o.down || o.lock || o.size_from) || p.measure || p.items || p.origin || p.groundLevel != null || p.shell || hasKept(p) || Object.keys(OUTDOOR).some((k) => p[k]);
  if (!v2) return toV1Storage(v1);
  const { roof, roofPitch, ridge, ceilHeight, storeys, kept, ...out } = p;
  return { ...kept, ...swap(toFile({ ...out, v: 2 }), S_PLAN, true) };
}

/** Up to 0.4.0 the storey of a room was saved as its height above the floor, "base", and no "floor" at all. */
const mended = (v) => (Array.isArray(v.rooms) ? { ...v, rooms: v.rooms.map((r) => { if (!r || "floor" in r || !Number.isInteger(r.base) || r.base < 0) return r; const { base, ...x } = r; return { ...x, floor: base }; }) } : v);
export const planForm = (v) => normPlan(v && (v.walls || v.bodies) ? fromFile(swap(mended(v), S_PLAN, false)) : v);
planForm.persist = planToStorage;
