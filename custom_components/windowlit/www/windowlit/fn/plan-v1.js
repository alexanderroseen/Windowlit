

const KEYS = { nameLabel: "namn", name_en: "namn_en", use: "anvand", north: "norr", roof: "tak", ceilHeight: "takhojd", storeys: "vaningar", building: "byggnad",
  type: "typ", wallList: "vaggar", storey: "van", side: "sida", room: "rum", openings: "oppningar", wall: "vagg", width: "bredd", underlay: "underlag",
  roofPitch: "taklutning", bodyList: "kroppar", slope: "lutning", slopeDir: "fall", body: "kropp", ridge: "nock", height: "hojd", sill: "brost",
  hingeSide: "hang", out: "ut", parts: "delar", muntins: "sprojs", plot: "tomt", deck: "dack", stairs: "trappa", edge: "kant", lines: "linjer", tree: "trad", species: "art" };
const VALS = { flat: "platt", apartment: "lagenhet", neighbour: "granne", outdoor: "ute", indoor: "inne", balcony: "balkong", door: "dorr", windowPane: "fonster",
  gableRoof: "sadel", house: "hus", monoPitch: "pulpet", shed: "forrad", hipRoof: "valm", side: "sida", peak: "topp", chimney: "skorsten", glazing: "glasparti",
  garageDoor: "garageport", grass: "gras", gravel: "grus", tiles: "plattor", flowerbed: "rabatt", fence: "staket", hedge: "hack", pine: "tall", spruce: "gran",
  birch: "bjork", rowan: "ronn", thuja: "tuja" };
const ENUM_KEYS = new Set(["type", "roof", "side", "hingeSide", "form", "sort", "species"]);
const ID_MAPS = new Set(["regions", "measure"]);
export function toV1Storage(v, key = "") {
  if (Array.isArray(v)) return v.map((x) => toV1Storage(x, key));
  if (typeof v === "string") return ENUM_KEYS.has(key) && Object.hasOwn(VALS, v) ? VALS[v] : v;
  if (!v || typeof v !== "object") return v;
  const out = {};
  for (const k of Object.keys(v)) out[Object.hasOwn(KEYS, k) ? KEYS[k] : k] = ID_MAPS.has(k) ? v[k] : toV1Storage(v[k], k);
  return out;
}
