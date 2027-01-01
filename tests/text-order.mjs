// In which order the letters of a line are seen, from the left: the rules of the Unicode standard (UAX 9) for a line that goes from the left, as far as names, numbers and the signs U+2068 and U+2069 need them.
// Not a test. Compared with the library python-bidi in 20 000 made-up lines (assignment 255).
const kind = (c) => (/[\u2068\u2066\u2067]/.test(c) ? "OPEN" : c === "\u2069" ? "SHUT" : /[\u0660-\u0669]/.test(c) ? "AN" : /[0-9\u06F0-\u06F9]/.test(c) ? "EN" : /[\u0590-\u05FF\uFB1D-\uFB4F]/.test(c) ? "R" : /[\u0600-\u08FF\uFB50-\uFDFF\uFE70-\uFEFC]/.test(c) ? "AL" : /\p{L}|ª|º|µ/u.test(c) ? "L" : /[+\-−]/.test(c) ? "ES" : /[.,:/\u00a0\u202f]/.test(c) ? "CS" : /[%°$€£₪]/.test(c) ? "ET" : "ON");
/** The places in s, in the order they are seen. up: the line itself goes from the right. */
export function order(s, up = false) {
  const chars = [...s], type = chars.map(kind), level = new Array(chars.length).fill(0);
  const line = (from, to, base) => {   // one line, or what stands between two signs; what stands between signs inside it counts as one ON
    const at = []; for (let i = from; i < to; i++) { if (type[i] !== "OPEN") { at.push([i]); continue; } let deep = 1, j = i + 1; while (j < to && deep) { if (type[j] === "OPEN") deep++; if (type[j] === "SHUT") deep--; j++; } const end = deep ? to : j - 1, first = type.slice(i + 1, end).find((t) => t === "L" || t === "R" || t === "AL"), own = chars[i] === "\u2067" || (chars[i] === "\u2068" && first && first !== "L"); at.push([i, i + 1, end, own]); i = end; if (end < to) at.push([end]); }
    const t = at.map(([i, inner]) => (inner !== undefined || type[i] === "SHUT" ? "ON" : type[i])), side = base % 2 ? "R" : "L"; let strong = side;
    for (let i = 0; i < t.length; i++) { if (["L", "R", "AL"].includes(t[i])) strong = t[i]; else if (t[i] === "EN" && strong === "AL") t[i] = "AN"; } for (let i = 0; i < t.length; i++) if (t[i] === "AL") t[i] = "R";
    for (let i = 1; i < t.length - 1; i++) if (t[i - 1] === t[i + 1] && ((t[i - 1] === "EN" && (t[i] === "ES" || t[i] === "CS")) || (t[i - 1] === "AN" && t[i] === "CS"))) t[i] = t[i - 1];
    for (let i = 0; i < t.length; i++) if (t[i] === "ET") { let j = i; while (t[j] === "ET") j++; if (t[i - 1] === "EN" || t[j] === "EN") t.fill("EN", i, j); i = j - 1; }
    for (let i = 0; i < t.length; i++) if (["ES", "CS", "ET"].includes(t[i])) t[i] = "ON"; strong = side; for (let i = 0; i < t.length; i++) { if (t[i] === "L" || t[i] === "R") strong = t[i]; else if (t[i] === "EN" && strong === "L") t[i] = "L"; }
    const way = (x) => (x === "L" ? "L" : x ? "R" : side); for (let i = 0; i < t.length; i++) if (t[i] === "ON") { let j = i; while (t[j] === "ON") j++; const a = way(t[i - 1]), b = way(t[j]); t.fill(a === b ? a : side, i, j); i = j - 1; }
    at.forEach(([i, inner, end, own], k) => { level[i] = base + (base % 2 ? (t[k] === "R" ? 0 : 1) : t[k] === "R" ? 1 : t[k] === "L" ? 0 : 2); if (inner !== undefined) line(inner, end, own ? base + 1 + (base % 2) : base + 2 - (base % 2)); });
  };
  line(0, chars.length, up ? 1 : 0); for (let i = chars.length - 1; i >= 0 && /[\s\u2066-\u2069]/.test(chars[i]); i--) level[i] = up ? 1 : 0; const out = chars.map((_, i) => i);
  for (let l = Math.max(0, ...level); l > 0; l--) for (let i = 0; i < out.length; i++) if (level[out[i]] >= l) { let j = i; while (j < out.length && level[out[j]] >= l) j++; out.splice(i, j - i, ...out.slice(i, j).reverse()); i = j; }
  return out;
}
/** The line as it is seen. */
export const seen = (s, up) => { const c = [...s]; return order(s, up).map((i) => c[i]).filter((x) => !/[\u2066-\u2069]/.test(x)).join(""); };
/** Is the name kept together in the line, with what comes before it to the left and what comes after it to the right? Every time it is there. */
export function whole(s, name) {
  const o = order(s), at = new Map(o.map((i, k) => [i, k])), mark = (i) => /[\u2066-\u2069\s]/.test(s[i]), plain = [...s].map((c, i) => [c, i]).filter(([c]) => !/[\u2066-\u2069]/.test(c)), text = plain.map(([c]) => c).join("");
  for (let p = text.indexOf(name); p >= 0; p = text.indexOf(name, p + 1)) { const l = plain.slice(p, p + name.length).map(([, i]) => at.get(i)), lo = Math.min(...l), hi = Math.max(...l); for (const [, i] of plain) if (!mark(i)) { const k = at.get(i), inside = i >= plain[p][1] && i <= plain[p + name.length - 1][1]; if (!inside && k > lo && k < hi) return false; if (!inside && i < plain[p][1] && k > lo) return false; if (!inside && i > plain[p][1] && k < hi) return false; } }
  return true;
}
