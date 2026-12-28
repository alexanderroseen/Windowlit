import { fromC, tempUnit } from "./home-units.js";

// Convert after translation and calendar adjustment. Leave dates, pH and counts alone.
const measure = /([−-]?\d+(?:[.,]\d+)?)(?:(\s*[–—-]\s*)([−-]?\d+(?:[.,]\d+)?))?(\s*)(°C|cm)\b/g;
export function careUnits(h, text) {
  const fahrenheit = tempUnit(h) === "°F", inches = h?.config?.unit_system?.length === "mi";
  if (!text || !(fahrenheit || inches)) return text;
  return text.replace(measure, (original, low, dash, high, space, unit) => {
    const heat = unit === "°C";
    if (!(heat ? fahrenheit : inches)) return original;
    const convert = (s) => {
      const n = Number(s.replace("−", "-").replace(",", "."));
      // Avoid rounding a shallow sowing depth down to zero.
      if (!heat && Math.abs(n) < 3) return String(Number((n / 2.54).toFixed(1))).replace(".", s.includes(",") ? "," : ".");
      return String(Math.round(heat ? fromC(h, n) : n / 2.54)).replace("-", "−");
    };
    const a = convert(low), b = high && convert(high);
    return a + (b && b !== a ? dash + b : "") + space + (heat ? "°F" : "in");
  });
}
