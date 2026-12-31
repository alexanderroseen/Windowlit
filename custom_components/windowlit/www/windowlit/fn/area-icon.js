/* What the icon of an area in Home Assistant says about the room: the same in every language, also in those that no list of words here knows.
   The order everywhere: what somebody has chosen, the name, the icon, what stands in the room. So a name always goes before its icon.
   Only an icon that means one sort of room counts. A house, a door, a lamp, a flower or a star says nothing, and neither do "stairs-down" (often the cellar) and "car" (a driveway). Reads only. */
const ICONS = new Map(Object.entries({
  kitchen: "silverware silverware-fork-knife silverware-variant silverware-clean stove countertop chef-hat fridge fridge-variant fridge-industrial fridge-top fridge-bottom pot pot-mix pot-steam microwave dishwasher",
  bedroom: "bed bed-double bed-single bed-queen bed-king bed-empty bed-clock bunk-bed cradle", bath: "shower shower-head bathtub toilet",
  living: "sofa sofa-single television television-classic television-ambient-light fireplace table-furniture table-chair",
  office: "desk chair-rolling briefcase briefcase-variant", laundry: "washing-machine tumble-dryer iron iron-board", hall: "coat-rack", stairs: "stairs stairs-box", gym: "dumbbell weight-lifter",
  garage: "garage garage-variant garage-open garage-open-variant garage-lock garage-variant-lock", storage: "wardrobe hanger locker locker-multiple", outdoors: "balcony grass tree pine-tree pine-tree-variant",
}).flatMap(([use, l]) => l.split(" ").map((i) => [i, use])));
/** The use an icon tells ("mdi:bed"), in the words of room-use.js, or null. */
export const useByIcon = (icon) => ICONS.get(/^mdi:([a-z-]+?)(?:-outline)?$/.exec(icon || "")?.[1]) || null;
/** The same for a drawn room, by the areas that are linked to it. d: the model, whose regions say which room an area is. Never "outdoors": whether a room is indoors is in the drawing. */
export function useByArea(h, d, r) {
  if (r) for (const a of Object.values(h?.areas || {})) if (a?.icon && a.area_id && (a.area_id === r.area_id || d?.regions?.[a.area_id] === r.id)) { const use = useByIcon(a.icon); if (use && use !== "outdoors") return use; }
  return null;
}
