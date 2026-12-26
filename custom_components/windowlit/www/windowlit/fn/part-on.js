// Which parts of the screensaver are shown. Their names and texts are in parts.js, which only the settings need.
// ON: shown until somebody turns them off.
export const ON = new Set("flaggdag dygn flaggstang advent weather nederbord skyDome norrsken frost warning behover larmvad bus bussbild bussljus kameraljus lugn press todo el own entry waste karl robot ring done since guest windowPane night".split(" "));

// USUAL: the countries where a part that belongs to a custom is on from the start. Elsewhere it is off until somebody turns it on. A home that has not said where it is has it on.
// advent: where homes light one more candle every Sunday, each by a source of its own (assignment 135, tests/country-parts.test.mjs has the links).
export const USUAL = { advent: new Set("AT AX CH CZ DE DK EE FI HR HU IS LU NO PL SE SI SK".split(" ")) };
export const onFromStart = (id, h) => { const land = String((h && h.config && h.config.country) || "").toUpperCase(); return ON.has(id) && (!USUAL[id] || !land || USUAL[id].has(land)); };

/** Is the part shown? h: Home Assistant, for a part in USUAL. */
export function partOn(c, id, h) {
  const v = (c || {})["vila_" + id];
  return v === undefined || v === null || v === "" ? onFromStart(id, h) : v !== false;
}

export function partEnt(c, id) {
  const v = (c || {})[id + "_ent"];
  return Array.isArray(v) ? (v.length ? v : null) : v || null;
}
