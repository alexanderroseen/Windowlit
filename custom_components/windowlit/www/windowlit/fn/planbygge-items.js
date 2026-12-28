import { pairPlaces } from "./two-places.js";


const MAX = 600;
/* Where a drawn lamp shines, in metres: the middle of its lit parts, a bulb before a shade. fn/kit.js draws them, so the ceiling, the wall and the table are already counted in. */
function lightOf(o) {
  const lit = (o?.d || []).filter((part) => !part.dark), bulb = lit.filter((part) => part.m === "fm_fff1c9"), a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity];
  for (const { p } of bulb.length ? bulb : lit) for (let i = 0; i < p.length; i++) { a[i % 3] = Math.min(a[i % 3], p[i]); b[i % 3] = Math.max(b[i % 3], p[i]); }
  return a[0] <= b[0] ? a.map((v, i) => (v + b[i]) / 200) : null;
}
/** The things in a drawing that cannot be drawn: [[name, why], …]. They stay in the drawing. */
export async function undrawn(items) {
  if (!items || typeof items !== "object" || !Object.keys(items).length) return [];
  const B = await import("./kit.js"); await B.templates(items);
  return Object.entries(items).flatMap(([id, f], i) => { const why = i >= MAX ? "too many" : B.FM_ID.test(id) ? B.validItems(id, B.understood(f)) : "invalid object id"; return why === true ? [] : [[String((f && f.nameLabel) || id), why]]; });
}
export async function buildItems(d, planIn) {
  const raw = pairPlaces(planIn && planIn.items);
  if (!raw || typeof raw !== "object" || !Object.keys(raw).length) return 0;
  const B = await import("./kit.js");
  await B.templates(raw);
  const layer = {};
  for (const [id, x] of Object.entries(raw).slice(0, MAX)) { const f = B.understood(x); if (B.FM_ID.test(id) && B.validItems(id, f) === true) layer[id] = f; }
  const r = B.layerOn(d, layer);
  Object.assign(d, r.d); d.planItems = B.normLayer(layer);
  let byName;
  for (const [object,entity] of Object.entries(d.hooks.lampObject)) {
    const f=d.planItems[object];
    if(!f || !entity.startsWith("light.")) continue;
    if (!byName) {
      byName = new Map();
      for (const o of d.object) if (!byName.has(o.n)) byName.set(o.n, o);
    }
    const [x,y,z]=lightOf(byName.get(object)) || [f.x,f.y+f.m[2]/200,f.z];
    d.lamps.push({object,entity,x,y,z});
  }
  return r.count;
}
