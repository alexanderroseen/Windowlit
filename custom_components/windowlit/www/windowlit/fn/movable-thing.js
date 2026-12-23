

export function sopDueTime(x, now = new Date()) {
  if (!x) return false; if (x.state === "on") return true;
  const t = x.attributes && x.attributes.start_time, d = t && new Date(String(t).replace(" ", "T")); if (!d || isNaN(d)) return false;
  const day = (q) => Math.round(new Date(q.getFullYear(), q.getMonth(), q.getDate()) / 864e5), diff = day(d) - day(now);
  return diff === 0 || (diff === 1 && now.getHours() >= 17);
}
export function update(k, glb) {
  let a = false;
  if (glb) import("./glb-view.js").then((m) => m.show(k));
  for (const [id, f] of Object.entries(k._fmStorage || {})) {
    if (!f.ent || !/^(car|carModel|wasteBin|grill|pool|mowZone)$/.test(f.type)) continue;
    const x = k._stat(f.ent), car = /^car/.test(f.type), s = x && x.state, v = car ? (x ? +(s === "home") : 1) : { wasteBin: () => +sopDueTime(x), grill: () => +(s === "on"), pool: () => +(s === "off"), mowZone: () => +(s === "mowing") }[f.type]();
    for (const m of (k._meshPerName || {})[id] || []) {
      if (!car && m.userData.r !== "q1") continue;
      if (m.userData.v !== v) { m.userData.v = v; m.visible = !!v; a = true; }
    }
  }
  if (a) k._drawNow();
}
