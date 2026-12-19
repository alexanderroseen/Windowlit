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
export function syncItem(k,id,f) {
  if (!curtain(f) && f.type !== "tv") return false;
  const state = k._stat(f.ent), value = state?.state;
  if (curtain(f)) {
    const open = value === "open" || value === "closed" ? value === "open"
      : f.open ?? (f.type === "openCurtain");
    let changed = false;
    for (const mesh of k._meshPerName?.[id] || []) {
      const tag = mesh.userData.r;
      if (tag !== "q2" && tag !== "q3") continue;
      const visible = (tag === "q3") === open;
      if (mesh.visible !== visible) { mesh.visible = visible; changed = true; }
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
