// Which parts of the screensaver are shown. Their names and texts are in parts.js, which only the settings need.
// ON: shown until somebody turns them off.
export const ON = new Set("flaggdag dygn flaggstang advent weather nederbord skyDome norrsken frost warning behover larmvad bus bussbild bussljus kameraljus lugn press todo el own entry waste karl robot ring done since guest windowPane night".split(" "));

export function partOn(c, id) {
  const v = (c || {})["vila_" + id];
  return v === undefined || v === null || v === "" ? ON.has(id) : v !== false;
}

export function partEnt(c, id) {
  const v = (c || {})[id + "_ent"];
  return Array.isArray(v) ? (v.length ? v : null) : v || null;
}
