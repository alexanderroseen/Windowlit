

const MAX = 600;
export async function buildItems(d, planIn) {
  const raw = planIn && planIn.items;
  if (!raw || typeof raw !== "object" || !Object.keys(raw).length) return 0;
  const B = await import("./kit.js");
  if (typeof process !== "undefined" && process.versions && process.versions.node) {
    const fs = await import("node:fs/promises");
    await B.types(async path=>JSON.parse(await fs.readFile(new URL(path,import.meta.url),"utf8")));
  } else await B.types();
  const layer = {};
  for (const [id, f] of Object.entries(raw).slice(0, MAX)) if (B.FM_ID.test(id) && B.validItems(id, f) === true) layer[id] = f;
  const r = B.layerOn(d, layer);
  Object.assign(d, r.d); d.planItems = B.normLayer(layer);
  for (const [object,entity] of Object.entries(d.hooks.lampObject)) {
    const f=d.planItems[object];
    if(f && entity.startsWith("light.")) d.lamps.push({object,entity,x:f.x,y:f.y+f.m[2]/200,z:f.z});
  }
  return r.count;
}
