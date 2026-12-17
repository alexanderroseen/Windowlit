// Husritningens lagringsformat (DESIGN-HUSBYGGE-P1 1.0): svenska namn i koden, engelska i det som sparas.
// Lat-laddad: av ritaren, tvillingfilen och av lasPlan() när en sparad plan är i v2.
import { normPlan, normBody, OUTDOOR } from "./planbygge.js";
import { toV1Storage } from "./plan-v1.js";

// svenska namn i koden ↔ engelska namn i lagringen: [svenska, engelska, värdetabell eller underschema]
const ROOF_SHAPE = { flat: "flat", gableRoof: "gable", hipRoof: "hip", monoPitch: "shed", none: "none" };
const S_PART = [["type", "type", { chimney: "chimney", dormer: "dormer", skylight: "skylight" }], ["b", "w"]];
const S_ROOF = [["form", "shape", ROOF_SHAPE], ["slope", "pitch"], ["ridge", "ridge"], ["slopeDir", "slope_dir"], ["eaves", "eaves"], ["colour", "color"], ["parts", "parts", S_PART]];
const BODY_TYPE = { house: "house", garage: "garage", shed: "shed", carport: "carport", extension: "extension", patioRoof: "patio_roof" };
const S_PLAN = [["nameLabel", "name"], ["use", "use"], ["north", "north"],
  ["building", "building", [["type", "type", { villa: "house", apartment: "apartment" }], ["tr", "floor"]]],
  ["bodyList", "bodies", [["nameLabel", "name"], ["type", "type", BODY_TYPE], ["storeys", "floors"], ["ceilHeight", "ceiling"], ["floor", "base"], ["roof", "roof", S_ROOF], ["open", "open"]]],
  ["wallList", "walls", [["facade", "facade"], ["colour", "color"], ["storey", "floor"], ["side", "side", { outdoor: "outside", neighbour: "neighbour", indoor: "inside" }], ["body", "body"]]],
  ["room", "rooms", [["group", "group"], ["golv_mat", "floor_material", { parquet: "parquet", tile: "tile", concrete: "concrete", rug: "carpet" }], ["nameLabel", "name"], ["storey", "floor"], ["type", "type", { balcony: "balcony" }], ["body", "body"], ["ceilHeight", "ceiling"], ["floor", "base"]]],
  ["openings", "openings", [["wall", "wall"], ["type", "type", { door: "door", windowPane: "window", garageDoor: "garage_door", slidingDoor: "sliding_door", glazing: "glazing", free: "custom" }],
    ["width", "width"], ["height", "height"], ["sill", "sill"], ["hingeSide", "hinge", { side: "side", peak: "top" }], ["out", "out"], ["ent", "entity"], ["form", "shape"], ["muntins", "muntins"]]],
  ["underlay", "underlays", [["storey", "floor"], ["b", "w"], ["op", "opacity"], ["isVisible", "visible"]]],
  ["regions", "areas"], ["measure", "measured"], ["plot", "plot"],
  ["mark", "ground", [["sort", "kind", { grass: "grass", gravel: "gravel", tiles: "paving", asphalt: "asphalt", flowerbed: "flowerbed", water: "water" }], ["depth", "depth"]]],
  ["deck", "decks", [["railing", "railing", { none: "none", alla: "all" }], ["stairs", "stairs", [["edge", "edge"], ["width", "width"]]], ["colour", "color"]]],
  ["lines", "lines", [["sort", "kind", { fence: "fence", hedge: "hedge", masonry: "wall", privacyScreen: "screen", lightString: "light_string" }], ["colour", "color"], ["ent", "entity"]]],
  ["tree", "trees", [["species", "species", { pine: "pine", spruce: "spruce", birch: "birch", rowan: "rowan", maple: "maple", young: "young", thuja: "thuja", shrub: "shrub" }], ["nameLabel", "name"], ["ent", "entity"], ["lamps", "lights"]]],
  ["height", "heights"]];
function swap(o, schema, toEn) {
  if (Array.isArray(o)) return o.map((x) => swap(x, schema, toEn));
  if (!o || typeof o !== "object") return o;
  const u = { ...o };
  for (const [sv, en, s] of schema) {
    const from = toEn ? sv : en; if (!(from in u)) continue;
    let x = u[from]; delete u[from];
    if (Array.isArray(s)) x = swap(x, s, toEn);
    else if (s) { const tr = Object.entries(s).find((q) => q[toEn ? 0 : 1] === x); if (tr) x = tr[toEn ? 1 : 0]; }
    u[toEn ? en : sv] = x;
  }
  return u;
}
// det som ska sparas: v1 som förut om planen inte har något v2, annars v2 med engelska namn
export function planToStorage(plan) {
  const p = planForm(plan), { bodyList, ...v1 } = p;
  const std = normBody({ storeys: p.storeys, ceilHeight: p.ceilHeight, roof: { form: p.roof, slope: Math.max(5, p.roofPitch), ridge: p.ridge } }, "k1");
  const v2 = bodyList.length > 1 || JSON.stringify(bodyList[0]) !== JSON.stringify(std) || p.roof === "hipRoof" || p.roof === "monoPitch"
    || p.room.some((r) => r.ceilHeight != null || r.floor != null || r.group || r.floor_mat) || p.wallList.some((w) => w.facade) || p.measure || Object.keys(OUTDOOR).some((k) => p[k]);
  if (!v2) return toV1Storage(v1);   // R4: v1 sparas med svenska fältnamn (återgång)
  const { roof, roofPitch, ridge, ceilHeight, storeys, ...out } = p;
  return swap({ ...out, v: 2 }, S_PLAN, true);
}
// form till lasOchSkriv (datakalla.js): läser v1 eller v2, och `lagra` ger det som skrivs
export const planForm = (v) => normPlan(v && (v.walls || v.bodies) ? swap(v, S_PLAN, false) : v);
planForm.persist = planToStorage;
