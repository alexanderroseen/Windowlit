// What can heat a home. kind is the coarser word the heat balance uses (fn/heat.js).
export const HEAT_SOURCES = {
  district: { nameLabel: "District heating", kind: "district" },
  ground: { nameLabel: "Ground source heat pump", kind: "heatpump" },
  air_water: { nameLabel: "Air-to-water heat pump", kind: "heatpump" },
  exhaust: { nameLabel: "Exhaust air heat pump", kind: "heatpump" },
  air_air: { nameLabel: "Air-to-air heat pump", kind: "heatpump" },
  heatpump: { nameLabel: "Heat pump, other type", kind: "heatpump" },
  electric_boiler: { nameLabel: "Electric boiler", kind: "electric" },
  electric: { nameLabel: "Electric radiators", kind: "electric" },
  wood: { nameLabel: "Wood or pellets", kind: "boiler" },
  gas: { nameLabel: "Gas", kind: "boiler" },
  oil: { nameLabel: "Oil", kind: "boiler" },
};
/** The coarser word when every source that heats water agrees; a stove or a split unit beside it does not change what the radiators run on. */
export function mainKind(ids) {
  const water = (ids || []).filter((id) => HEAT_SOURCES[id] && id !== "air_air" && id !== "electric"), l = water.length > 1 ? water.filter((id) => id !== "wood") : water;
  const kinds = new Set(l.map((id) => HEAT_SOURCES[id].kind));
  return kinds.size === 1 ? [...kinds][0] : null;
}
