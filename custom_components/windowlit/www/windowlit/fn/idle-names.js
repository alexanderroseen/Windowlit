// screensaver parts that are saved as vila_<id> but read as idle_<name>: both names always hold the same value (the switches had no effect otherwise)
const PART_ALIAS = { nightFrom: "idle_nightFrom", nightTo: "idle_nightTo", bussljus: "idle_busLight", nederbord: "idle_precipitation", kameraljus: "idle_cameraLight", night: "idle_night", windowPane: "idle_windowPane",
  mangd: "idle_amount", forst: "idle_first", text: "idle_text", grannskap: "idle_neighbourhood", omrade: "idle_region", kvalitet: "idle_quality", bild: "idle_image", rorelse: "idle_motion" };
export const readName = (key) => PART_ALIAS[key.slice(5)];   // the name the saved value has once it has been read
const OTHER = { ...Object.fromEntries(Object.entries(PART_ALIAS).map(([id, name]) => ["vila_" + id, name])), kamera_styr: "camera_control", bussfarg: "busColor", busstext: "busText" };
const CHOSEN = Object.fromEntries(Object.entries(OTHER).map(([own, read]) => [read, own]));
/** The name a choice has in the list of the screensaver, whichever of its two names it is saved under, and the other of the two when it has one. */
export const choiceName = (key) => CHOSEN[key] || key, otherName = (key) => CHOSEN[key] || OTHER[key];
export const mirrorParts = (c) => {
  const out = { ...c };
  for (const [own, read] of Object.entries(OTHER)) { const v = out[own] ?? out[read]; if (v !== undefined && v !== null) out[own] = out[read] = v; }
  return out;
};
