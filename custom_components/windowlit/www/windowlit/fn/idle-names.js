// screensaver parts that are saved as vila_<id> but read as idle_<name>: both names always hold the same value (the switches had no effect otherwise)
const PART_ALIAS = { nightFrom: "idle_nightFrom", nightTo: "idle_nightTo", bussljus: "idle_busLight", nederbord: "idle_precipitation", kameraljus: "idle_cameraLight", night: "idle_night", windowPane: "idle_windowPane",
  mangd: "idle_amount", forst: "idle_first", text: "idle_text", grannskap: "idle_neighbourhood", omrade: "idle_region", kvalitet: "idle_quality", bild: "idle_image", rorelse: "idle_motion" };
export const readName = (key) => PART_ALIAS[key.slice(5)];   // the name the saved value has once it has been read
export const mirrorParts = (c) => {
  const out = { ...c };
  for (const [id, name] of Object.entries(PART_ALIAS)) { const v = out["vila_" + id] ?? out[name]; if (v !== undefined && v !== null) out["vila_" + id] = out[name] = v; }
  return out;
};
