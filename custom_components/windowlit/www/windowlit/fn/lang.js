


let EN = null, P = null;

const code = (h) => { let v; try { v = localStorage.sg_hus_sprak; } catch {} return String(v || h?.locale?.language || h?.language || document.documentElement.lang || navigator.language || "sv"); };
export const isSv = (h) => /^sv/i.test(code(h));

export const lang = (h) => (isSv(h) ? "sv" : "en");

export function t(h, s, v) {
  let r = EN && !isSv(h) ? EN[s] || s : s;
  if (Array.isArray(r)) r = r[v && v.n === 1 ? 0 : 1];
  if (v) r = r.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
  return r;
}

export function loadLanguage(h) {
  if (isSv(h) || EN) return Promise.resolve(false);
  return P || (P = Promise.all([import("./lang-en.js"), import("./lang-en2.js"), import("./lang-en3.js")]).then(([m, b, c]) => { m.utoka(b.default, b.M); m.utoka(c.default, c.M); EN = m.default; return true; }).catch(() => false));
}

export const followLanguage = (h, rotation) => (isSv(h) ? Promise.resolve(false) : loadLanguage(h).then(() => EN ? import("./lang-en.js").then((m) => (m.follow(rotation), true)) : false));

const WROTE = new WeakMap();

export function assign(e, s, a = "") { if (!e) return; const m = WROTE.get(e) || {}; if (m[a] === s) return; m[a] = s; WROTE.set(e, m); a === "html" ? (e.innerHTML = s) : a ? e.setAttribute(a, s) : (e.textContent = s); }
export const itemList = (h, a) => (a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + t(h, " och ") + a[a.length - 1]);

export const listCard = (h, a, n = 2) => (a.length <= n + 1 ? itemList(h, a) : t(h, "{a} och {n} till", { a: a.slice(0, n).join(", "), n: a.length - n }));
