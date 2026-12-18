self.sgLoc = "en-GB";
self.sgD = ".";
const WROTE = new WeakMap();
let OPT = null; const OPTP = new WeakMap();
export function options(h) {   // Windowlit's own settings, fetched once per connection (same as the source module)
  const c = h && h.connection;
  if (!c || typeof h.callWS !== "function") return Promise.resolve(OPT);
  if (!OPTP.has(c)) OPTP.set(c, h.callWS({ type: "windowlit/val" }).then((r) => (OPT = r || {}), () => (OPT = {})));
  return OPTP.get(c);
}
export const isSv = () => false;
export const lang = () => "en";
const PLURAL = {"{a} are home": ["{a} is home", "{a} are home"], "{a} are away": ["{a} is away", "{a} are away"], "{n} sensors not responding": ["{n} sensor not responding", "{n} sensors not responding"], "+ {n} more rooms with lights on": ["+ {n} more room with lights on", "+ {n} more rooms with lights on"], "Turn all off · {n} rooms": ["Turn all off · {n} room", "Turn all off · {n} rooms"], "{n} lights": ["{n} light", "{n} lights"], "{n} things to check": ["{n} thing to check", "{n} things to check"]};
export function t(h, s, v) {
  let r = Object.hasOwn(PLURAL, s) ? PLURAL[s] : s;
  if (Array.isArray(r)) r = r[v && v.n === 1 ? 0 : 1];
  if (v) r = r.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
  return r;
}
export const loadLanguage = () => Promise.resolve(false);
export const followLanguage = () => Promise.resolve(false);
export function assign(e, s, a = "") { if (!e) return; const m = WROTE.get(e) || {}; if (m[a] === s) return; m[a] = s; WROTE.set(e, m); a === "html" ? (e.innerHTML = s) : a ? e.setAttribute(a, s) : (e.textContent = s); }
export const itemList = (h, a) => (a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
export const listCard = (h, a, n = 2) => (a.length <= n + 1 ? itemList(h, a) : t(h, "{a} and {n} more", { a: a.slice(0, n).join(", "), n: a.length - n }));
