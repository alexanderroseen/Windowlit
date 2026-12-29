/* A ready-made house file that carries the drawing it was built from (file.drawing) can be changed in the drawing tool.
   The file has more than a drawing can say: linked lamps, devices, plants, the plot. So the house is not built anew: the drawing is built as it was
   and as it is now, and only the difference between the two is put on the file. An unchanged drawing gives the file itself. */
import { planForm, planToStorage } from "./planbuild-format.js";

const hasWalls = (p) => !!p?.wallList?.length, isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const KEYS = ["id", "n", "object", "nameLabel"];

/** The drawing a house file was built from, or null. */
export const drawingOf = (file) => { const p = file?.drawing ? planForm(file.drawing) : null; return hasWalls(p) ? p : null; };
/** The drawing to go on with: the saved one, or that of the file when nothing is saved. */
export const startFrom = (saved, file) => (hasWalls(saved) ? saved : drawingOf(file) || saved);
/** True when the drawing shows the same house as the file. Names of rooms and areas count: they are changed here too. */
export const unchanged = (plan, start) => { const flat = (p) => JSON.stringify({ ...planToStorage(p), use: true }); return flat(plan) === flat(start); };

/** The field that tells the things of a list apart, or null. */
const keyOf = (...lists) => KEYS.find((k) => lists.every((l) => l.every((x) => isObject(x) && typeof x[k] === "string") && new Set(l.map((x) => x[k])).size === l.length)) || null;
/** Coordinates and triangles are one value; names and things are a list to add to and take from. */
const isList = (...lists) => lists.every(Array.isArray) && lists.flat().every((x) => typeof x === "string" || isObject(x));

/** What changed from before to now, put on own. What own has of its own stays. */
export function merge(own, before, now) {
  if (same(before, now)) return own;
  if (isObject(own) && isObject(before) && isObject(now)) {
    const out = { ...own };
    for (const k of new Set([...Object.keys(before), ...Object.keys(now)])) {
      if (same(before[k], now[k])) continue;
      if (!(k in now)) delete out[k]; else if (k in own) out[k] = merge(own[k], before[k], now[k]); else if (!(k in before)) out[k] = now[k];   // gone from the file on purpose: stays gone
    }
    return out;
  }
  if (isList(own, before, now)) {
    const key = keyOf(own, before, now);
    if (key) { const by = (l) => Object.fromEntries(l.map((x) => ["_" + x[key], x])); return Object.values(merge(by(own), by(before), by(now))); }
    const text = (l) => new Set(l.map((x) => JSON.stringify(x))), b = text(before), n = text(now), o = text(own);
    return [...own.filter((x) => { const t = JSON.stringify(x); return !b.has(t) || n.has(t); }), ...now.filter((x) => { const t = JSON.stringify(x); return !b.has(t) && !o.has(t); })];
  }
  return now;
}

const lowest = (o) => { let y = Infinity; for (const { p } of o.d) for (let i = 1; i < p.length; i += 3) if (p[i] < y) y = p[i]; return y; };
/** An object of the file whose shape is changed. One that stands on sloping ground in the file keeps its height there. */
function shape(own, before, now) {
  const lift = own.d?.length && before.d?.length ? Math.round((lowest(own) - lowest(before)) * 10) / 10 : 0;
  return { ...merge({ ...own, d: 0 }, { ...before, d: 0 }, { ...now, d: 0 }), d: !lift || !Number.isFinite(lift) ? now.d : now.d.map((q) => ({ ...q, p: q.p.map((v, i) => (i % 3 === 1 ? Math.round((v + lift) * 10) / 10 : v)) })) };
}

/** The file with the changes of a drawing. before and now = the drawing of the file and the saved one, built. */
export function withChanges(file, before, now) {
  const { object: own, ...rest } = file, { object: b, ...restB } = before, { object: n, ...restN } = now;
  const B = new Map(b.map((o) => [o.n, o])), N = new Map(n.map((o) => [o.n, o])), have = new Set(own.map((o) => o.n)), out = merge(rest, restB, restN);
  out.object = own.flatMap((o) => { const x = B.get(o.n), y = N.get(o.n); return !x ? [o] : !y ? [] : same(x, y) ? [o] : [shape(o, x, y)]; });
  for (const o of n) if (!B.has(o.n) && !have.has(o.n)) out.object.push(o);
  for (const o of out.object) for (const { m } of o.d) if (!out.material[m] && now.material[m]) out.material = { ...out.material, [m]: now.material[m] };
  return out;
}
