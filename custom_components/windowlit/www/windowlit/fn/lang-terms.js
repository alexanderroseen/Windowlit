// Preserve legacy data keys, local currency units and registered product names.
export const legacyLevels = { "lågt": "low", "högt": "high" };
/** Prices in Swedish, Norwegian and Danish kronor. unit: as the sensor writes it. currency: that of the home, which decides when the sensor only says kr.
 *  null: another currency, or a price in the small unit already. */
export function kronor(unit, currency) {
  const m = /(?:^|[^a-z])(SEK|NOK|DKK|kr)(?![a-z])/i.exec(String(unit || "")); if (!m) return null;
  const code = m[1].toUpperCase(), own = /^(SEK|NOK|DKK)$/.test(currency || "") ? currency : "SEK", unitCode = code === "KR" ? own : code;
  return { code: unitCode, minor: unitCode === "SEK" ? "öre" : "øre" };
}
export const bulbFamily = "IKEA TRÅDFRI";

export const legacyWarnings = new Map([
  ["Risk för halka", "Risk of slippery conditions"],
  ["Risk för frost", "Risk of frost"]
]);
