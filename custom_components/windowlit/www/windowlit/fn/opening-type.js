

export const OPENING_STD = {
  door: { width: 0.9, height: 2.1, sill: 0, hingeSide: "side" },
  windowPane: { width: 1.2, height: 1.2, sill: 0.9, hingeSide: "peak" },
  garageDoor: { width: 2.5, height: 2.1, sill: 0, hingeSide: "peak" },
  slidingDoor: { width: 1.8, height: 2.1, sill: 0, hingeSide: "side" },
  glazing: { width: 2.4, height: 2.3, sill: 0, hingeSide: "side", muntins: [2, 0] },
  free: { width: 1.6, height: 0.8, sill: 1.5, hingeSide: "peak" },
};
export const openingType = (t) => (Object.prototype.hasOwnProperty.call(OPENING_STD, t) ? t : "door");
export const doorLik = (t) => t === "door" || t === "garageDoor" || t === "slidingDoor";
/** A garage door as it is drawn when nobody has said anything else: its panels, in the middle of the wall or flush with the outside of it, how far below the floor it goes (m), and at which end of the wall its lock sits (start, end or none). */
export const GATE_STD = { panels: 4, flush: false, down: 0, lock: "" }, GATE_MAX = { panels: 24, down: 1 };
export const minWidth = (t) => (t === "glazing" ? 0.15 : 0.3);

const TRIANGLE = [[0, 0], [1, 0], [0.5, 1]];
const number = (n) => Number.isFinite(Number(n));
export const points = (form) => (Array.isArray(form) ? form.slice(0, 12).filter((q) => Array.isArray(q) && number(q[0]) && number(q[1])).map((q) => [Number(q[0]), Number(q[1])]) : []);
export function cell(P) {
  const u = P.map((q) => q[0]), v = P.map((q) => q[1]);
  return { u0: Math.min(...u), u1: Math.max(...u), v0: Math.min(...v), v1: Math.max(...v) };
}

// The corners are saved in whole centimetres. The shape a scaled form was made from is remembered while the page is open, so that a window made
// small and then large again has the same shape and not the rounded one. A form read from a file has no such memory and is scaled as it stands.
const exact = new WeakMap();
export function formScale(form, width, height, sill) {
  let P = (form && exact.get(form)) || points(form), r = P.length > 2 ? cell(P) : null;
  if (!r || r.u1 - r.u0 < 1e-6 || r.v1 - r.v0 < 1e-6) { P = TRIANGLE; r = cell(P); }
  const c = (x) => Math.round(x * 100) / 100;
  const out = P.map(([u, v]) => [c((u - r.u0) / (r.u1 - r.u0) * width), c(sill + (v - r.v0) / (r.v1 - r.v0) * height)]);
  exact.set(out, P); return out;
}
export const muntinsOf = (v, std) => (Array.isArray(v) ? [0, 1].map((i) => Math.max(0, Math.min(6, Math.round(Number(v[i]) || 0)))) : std ? std.slice() : null);
export const num = (v) => { const n = Number(String(v == null ? "" : v).replace(",", ".").replace("−", "-").trim()); return Number.isFinite(n) ? n : NaN; };
