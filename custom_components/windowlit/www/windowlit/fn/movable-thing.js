import { linked } from "./inred-ha.js";
import { awningAt, itemState, kindOf, workOf } from "./item-state.js";
import { buildObject } from "./kit.js";
import { shine, swing } from "./living.js";
import { geometry } from "./seasonal-items.js";
import { updateSign, updateThing } from "./thing-signs.js";
export function sopDueTime(x, now = new Date()) {
  if (!x) return false; if (x.state === "on") return true;
  const t = x.attributes && x.attributes.start_time, d = t && new Date(String(t).replace(" ", "T")); if (!d || isNaN(d)) return false;
  const day = (q) => Math.round(new Date(q.getFullYear(), q.getMonth(), q.getDate()) / 864e5), diff = day(d) - day(now);
  return diff === 0 || (diff === 1 && now.getHours() >= 17);
}
const HINGED = /^(left|right|down|back)$/, SHUT = 0xe0412b, BEAM = 0xcfe4ff;   // the light of a projector, the same as on a television that is on
/* The thing shows what item-state.js says: a door swings or slides, a lid or a parcel is there or not, a lamp shines, an awning comes out, a blind is pulled up. */
function follow(k, id, f, layer) {
  const meshes = (k._meshPerName || {})[id] || [], kind = kindOf(f.type);
  const pair = kind === "parcel" && Object.values(layer).map(linked).some((g) => g.ent === f.ent && g.type !== f.type && kindOf(g.type) === "parcel");
  const { v } = itemState(f.type, k._stat(f.ent), { open: f.open, pair, m: f.m }), before = meshes[0]?.userData.v;
  if (!meshes.length || meshes.every((m) => m.userData.v === v)) return false;
  for (const m of meshes) m.userData.v = v;
  const having = (test) => meshes.filter((m) => test.test(m.userData.r || ""));
  if (kind === "car" || kind === "parcel") for (const m of meshes) m.visible = !!v;
  else if (kind === "lid") for (const m of having(/^q1$/)) m.visible = !!v;
  else if (kind === "door") {
    const turn = ((f.aimDir || 0) * Math.PI) / 180, door = having(HINGED), side = door[0]?.userData.r, step = f.m[0] * 0.0045 * v;
    for (const m of door) { m.position.set(0, 0, 0); m.quaternion.identity(); }
    if (v && side) swing(door, { side, angle: side === "down" ? 80 : 75, turn });
    for (const m of having(/^slide$/)) m.position.set(-Math.cos(turn) * step, 0, Math.sin(turn) * step);
  } else if (kind === "awning") {
    const at = awningAt(f, v); if (at === f && before === undefined) return false;
    const { d } = buildObject(id, at).o;   // the same colours in the same order: only the shape is new
    meshes.forEach((m, i) => { m.visible = !!d[i]; if (d[i]) { m.geometry.dispose(); m.geometry = geometry(d[i]); m.geometry.computeBoundingBox(); } });
  } else if (kind === "blind") {   // the slats are gathered under the case, until only the bottom rail is seen
    const moving = having(/^up$/), box = moving.map((m) => m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox)), top = Math.max(...box.map((b) => b.max.y)), high = top - Math.min(...box.map((b) => b.min.y));
    for (const m of moving) { m.scale.y = 1 - v * (1 - Math.min(1, 0.03 / high)); m.position.y = top * (1 - m.scale.y); }
  } else for (const m of having(/^led$/)) shine(m.material, v === "shut" ? SHUT : v ? kind === "lens" ? BEAM : m.material.color.getHex() : 0, v ? 1.2 : 0);
  return true;
}
export function update(k, glb) {
  let a = false; const layer = { ...k._data?.planItems, ...k._fmStorage };
  if (glb) import("./glb-view.js").then((m) => m.show(k));
  for (const [id, raw] of Object.entries(layer)) {
    const f = linked(raw); if (f.ent && workOf(f.type, f.ent) && updateSign(k, id, f)) a = true;
    if (f.ent && kindOf(f.type)) { if (follow(k, id, f, layer)) a = true; continue; }
    if (!f.ent || !/^(wasteBin|grill|pool|mowZone)$/.test(f.type)) continue;
    const x = k._stat(f.ent), s = x && x.state, v = { wasteBin: () => +sopDueTime(x), grill: () => +(s === "on"), pool: () => +(s === "off"), mowZone: () => +(s === "mowing") }[f.type]();
    for (const m of (k._meshPerName || {})[id] || []) {
      if (m.userData.r !== "q1") continue;
      if (m.userData.v !== v) { m.userData.v = v; m.visible = !!v; a = true; }
    }
  }
  updateThing(k); if (a) k._drawNow();
}
