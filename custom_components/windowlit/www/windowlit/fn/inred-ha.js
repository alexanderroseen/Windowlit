// Shared by the state model and the house file reader, including trailers and bikes.
export const VEHICLES = Object.freeze("car carModel suvCar carHatchback carEstate carSedan carSmallElectric carVan carMinivan carCrossover carPickup caravan motorhome boatOnTrailer electricBicycle".split(" "));

const curtain = f => ["curtain","openCurtain"].includes(f.type);
export function linked(f) {
  if (!("entity" in f)) return f;
  const {entity,...item} = f;
  return {...item,ent:entity};
}
export function fabrics(template,w,d,h) {
  const [rod,...closed] = template(w,d,h,0,0,false);
  const open = template(w,d,h,0,0,true).slice(1);
  return [rod,...closed.map(p=>({...p,c:"q2"})),...open.map(p=>({...p,c:"q3"}))];
}
/* The drawn-back cloth pulled out again towards the middle, from its own outer edge: 1 is fully open, near 0 almost shut. */
function reach(mesh, f, v) {
  const at = mesh.geometry.attributes.position, rest = mesh.userData.rest ||= at.array.slice(), a = (f.aimDir || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), half = f.m[0] / 200;
  let cloth = 0;   // how wide the cloth is on each side when it is fully open
  const along = (i) => (rest[i] - f.x) * c - (rest[i + 2] - f.z) * s;
  for (let i = 0; i < rest.length; i += 3) cloth = Math.max(cloth, half - Math.abs(along(i)));
  const more = v < 1 && cloth > 0 ? (cloth + (half - cloth) * (1 - v)) / cloth - 1 : 0;
  for (let i = 0; i < rest.length; i += 3) {
    const u = along(i), d = -Math.sign(u) * (half - Math.abs(u)) * more;
    at.array[i] = rest[i] + d * c; at.array[i + 1] = rest[i + 1]; at.array[i + 2] = rest[i + 2] - d * s;
  }
  at.needsUpdate = true;
}
export function syncItem(k,id,f) {
  if (!curtain(f) && f.type !== "tv") return false;
  const state = k._stat(f.ent), value = state?.state;
  if (curtain(f)) {
    const place = state?.attributes?.current_position, known = !["unavailable","unknown",undefined].includes(value);
    const v = known && Number.isFinite(place) ? Math.max(0, Math.min(1, place / 100))
      : +(value === "open" || value === "closed" ? value === "open" : f.open ?? (f.type === "openCurtain"));
    const open = v > 0;
    let changed = false;
    for (const mesh of k._meshPerName?.[id] || []) {
      const tag = mesh.userData.r;
      if (tag !== "q2" && tag !== "q3") continue;
      const visible = (tag === "q3") === open;
      if (mesh.visible !== visible) { mesh.visible = visible; changed = true; }
      if (tag === "q3" && open && (mesh.userData.out ?? 1) !== v) { reach(mesh, f, v); mesh.userData.out = v; changed = true; }
    }
    return changed;
  }
  const tv = k._data?.tv?.find(t=>t.obj?.includes(id));
  const title = ["playing","paused","on","buffering"].includes(value) && state.attributes?.media_title;
  const label = typeof title === "string" && title.trim() ? title : f.nameLabel;
  if (!tv || tv.nameLabel === label) return false;
  tv.nameLabel = label;
  return true;
}
