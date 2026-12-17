// P5b: saker kopplade till HA. Grillen (switch) glöder när den är på, poolen (climate) är täckt när den är av. Bilen (device_tracker) syns bara när den är hemma; sopkärlet (calendar) markeras kvällen före tömning.
// Lat, laddas av rorligt.js bara när sådana föremål finns. Märkta delar: q1 = markeringen på sopkärlet.
// Markeras från 17 kvällen före och under tömningsdagen; kalenderns nästa händelse (start_time) eller state on.
export function sopDueTime(x, now = new Date()) {
  if (!x) return false; if (x.state === "on") return true;
  const t = x.attributes && x.attributes.start_time, d = t && new Date(String(t).replace(" ", "T")); if (!d || isNaN(d)) return false;
  const day = (q) => Math.round(new Date(q.getFullYear(), q.getMonth(), q.getDate()) / 864e5), diff = day(d) - day(now);
  return diff === 0 || (diff === 1 && now.getHours() >= 17);
}
export function update(k, glb) {
  let a = false;
  if (glb) import("./glbvisa.js").then((m) => m.show(k));   // P4d
  for (const [id, f] of Object.entries(k._fmStorage || {})) {
    if (!f.ent || !/^(car|wasteBin|grill|pool)$/.test(f.type)) continue;
    const x = k._stat(f.ent), car = f.type === "car", s = x && x.state, v = car ? (x ? +(s === "home") : 1) : { wasteBin: () => +sopDueTime(x), grill: () => +(s === "on"), pool: () => +(s === "off") }[f.type]();
    for (const m of (k._meshPerName || {})[id] || []) {
      if (!car && m.userData.r !== "q1") continue;
      if (m.userData.v !== v) { m.userData.v = v; m.visible = !!v; a = true; }
    }
  }
  if (a) k._drawNow();
}
