// HX-3a (REGISTER HX-3): gemensam språkgrund för alla kort. Svenska text är nyckeln och reserven; engelska ur ordlistan
// fn/sprak-en.js, som laddas (dynamisk import) bara när HA-språket inte är svenska. Språket: hass.locale.language →
// hass.language → <html lang> → webbläsaren. Allt som inte är svenska får engelska (en tysk användare förstår hellre engelska).
let EN = null, P = null;
// eget val per skärm (Inställningar → Utseende → Språk) går före Home Assistants språk
const code = (h) => { let v; try { v = localStorage.sg_hus_sprak; } catch {} return String(v || h?.locale?.language || h?.language || document.documentElement.lang || navigator.language || "sv"); };
export const isSv = (h) => /^sv/i.test(code(h));
/** "sv" eller "en" – för lang-attributet och toLocale…-anrop */
export const lang = (h) => (isSv(h) ? "sv" : "en");
/** t(h, "Tänd · {a} av {b}", { a, b }): engelska när ordlistan är laddad och språket inte är svenska, annars texten själv */
export function t(h, s, v) {
  let r = EN && !isSv(h) ? EN[s] || s : s;
  if (Array.isArray(r)) r = r[v && v.n === 1 ? 0 : 1];   // engelsk böjning: ["{n} sensor …", "{n} sensors …"] efter v.n
  if (v) r = r.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
  return r;
}
/** Laddar ordlistan vid behov. Löser till true när texterna ändras (ordlistan blev laddad nu). */
export function loadLanguage(h) {
  if (isSv(h) || EN) return Promise.resolve(false);
  return P || (P = Promise.all([import("./sprak-en.js"), import("./sprak-en2.js"), import("./sprak-en3.js")]).then(([m, b, c]) => { m.utoka(b.default, b.M); m.utoka(c.default, c.M); EN = m.default; return true; }).catch(() => false));
}
/** HX-3b: laddar ordlistan och låter den översätta rot (skuggträd) medan det ändras. Löser till true när den startade. */
export const followLanguage = (h, rotation) => (isSv(h) ? Promise.resolve(false) : loadLanguage(h).then(() => EN ? import("./sprak-en.js").then((m) => (m.follow(rotation), true)) : false));
/** lista(h, ["A","B","C"]) → "A, B och C" / "A, B and C" */
const WROTE = new WeakMap();
// HX-3b-F1: skriv s (text, "html" eller attribut a) bara när s ändrats, inte vid jämförelse mot den översatta DOM:en
export function assign(e, s, a = "") { if (!e) return; const m = WROTE.get(e) || {}; if (m[a] === s) return; m[a] = s; WROTE.set(e, m); a === "html" ? (e.innerHTML = s) : a ? e.setAttribute(a, s) : (e.textContent = s); }
export const itemList = (h, a) => (a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + t(h, " och ") + a[a.length - 1]);
/** listaKort(h, a, n): som lista, men fler än n+1 blir "A, B och 3 till" (HX-3d3-F2) */
export const listCard = (h, a, n = 2) => (a.length <= n + 1 ? itemList(h, a) : t(h, "{a} och {n} till", { a: a.slice(0, n).join(", "), n: a.length - n }));
