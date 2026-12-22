




import { nameOn } from "../overview.js";
import { feelAgain } from "./lamp-models.js";
import { thumbnail, thumbnailMesh } from "./lamp-build.js";


const TYPE_WORD = /\b(magnet|kontakt|d[öo]rr|f[öo]nster|r[öo]relse|n[äa]rvaro|vatten|l[äa]ckage|temperatur|fukt)?(sensor|givare|detektor)\b|\b(contact|occupancy|motion|presence|battery|batteri|level|low|temperature|humidity|luftfuktighet|ikea|aqara|sonoff|tuya|hue)\b/gi;

const KIND = [[/r[öo]relse|motion|occupancy|presence|n[äa]rvaro/i, "motion sensor"], [/f[öo]nster|window/i, "window sensor"], [/magnet|kontakt|contact|d[öo]rr|door/i, "door sensor"],
  [/l[äa]ck|vatten|moisture|water/i, "leak sensor"], [/r[öo]k|smoke|brand/i, "brandvarnaren"], [/temp|termometer/i, "termometern"], [/fukt|humid/i, "fuktgivaren"]];

const BEST = [[/d[öo]rr$/i, (w) => w + "en"], [/f[öo]nster$/i, (w) => w.replace(/er$/, "ret")], [/port$/i, (w) => w + "en"], [/grind$/i, (w) => w + "en"],
  [/lucka$/i, (w) => w + "n"], [/lock$/i, (w) => w + "et"], [/skåp$/i, (w) => w + "et"], [/kyl$/i, (w) => w + "en"], [/frys$/i, (w) => w + "en"]];
const ADJ = { "left": "left", "right": "right", "norra": "norra", "southern": "southern", "upper": "upper", "nedre": "nedre", "stora": "stora", "lilla": "lilla" };
const large = (s) => s ? s[0].toLocaleUpperCase("sv-SE") + s.slice(1) : s;


export function itemsName(nameLabel) {
  const rest = String(nameLabel || "").replace(TYPE_WORD, " ").replace(/\s+/g, " ").trim();
  if (!rest) return "";
  const word = rest.split(" "), last = word[word.length - 1], r = BEST.find(([re]) => re.test(last));
  if (r) {
    word[word.length - 1] = r[1](last);
    if (word.length > 1 && ADJ[word[0].toLowerCase()]) word[0] = ADJ[word[0].toLowerCase()];
  }
  return large(word.join(" "));
}


export function itemsIcon(k, p) {
  const n = String((p && p.keyName) || ""), pre = n.split(":")[0];
  if (pre === "kallt" || pre === "varmt") return "thermometer";
  if (pre === "tant") return "lampa-pa";
  if (pre === "svarar" || pre === "responding") return "noSignal";
  if (p.type === "read") return "las-oppet";
  if (p.type === "port") return "dorr-oppen";
  const h = k && k._hass, s = h && h.states && h.states[p.ent], dc = (s && s.attributes && s.attributes.device_class) || "", dom = String(p.ent || "").split(".")[0];
  if (dom === "vacuum" || dom === "lawn_mower") return "robot";
  if (dc === "battery") return "battery";
  if (dc === "moisture") return "leak";
  if (dc === "humidity") return "damp";
  if (dc === "window" || /f[öo]nster/i.test(nameOn(h, p.ent))) return "fonster-oppet";
  if (["door", "garage_door", "opening"].includes(dc)) return "dorr-oppen";
  return "";
}
export function needRoom(k, p) {
  const m = /^(kallt|varmt|tant):(.+)$/.exec(p.keyName || ""), rid = m || p.roomG ? null : p.ent && k._entRoom && k._entRoom(p.ent);
  const gid = m ? m[2] : p.roomG || (rid && k._roomGroup && k._roomGroup[rid] && k._roomGroup[rid].id);
  return gid || null;
}


export function sensorKind(nameLabel, dc) {
  const t = `${nameLabel || ""} ${dc || ""}`, s = KIND.find(([re]) => re.test(t));
  return s ? s[1] : "";
}


export function roomFor(k, id) {
  const d = k && k._data; if (!d || !id) return null;
  let rid = k._entRoom ? k._entRoom(id) : null;
  if (!rid && k._entPoint && k._room) {
    let p = null; try { p = k._entPoint(id); } catch (e) { p = null; }
    if (p) {
      let bestOf = null, bd = 0.4;
      for (const r of k._room) {
        if (!r.box) continue;
        const dx = Math.max(r.box[0] - p.x, 0, p.x - r.box[2]), dz = Math.max(r.box[1] - p.z, 0, p.z - r.box[3]), dd = Math.hypot(dx, dz);
        if (dd < bd || (dd === bd && bestOf && !d.roomGroups.some((g) => g.room.includes(bestOf.id)))) { bd = dd; bestOf = r; }
      }
      rid = bestOf && bestOf.id;
    }
  }
  const g = rid && d.roomGroups.find((q) => q.room.includes(rid));
  return g ? { id: g.id, roomId: rid, nameLabel: g.nameLabel } : null;
}


export function items(k, id) {
  const h = k && k._hass, s = h && h.states && h.states[id], nameLabel = nameOn(h, id), dc = s && s.attributes && s.attributes.device_class;
  return { thing: itemsName(nameLabel), kind: sensorKind(nameLabel, dc), room: roomFor(k, id), nameLabel };
}



export function lampImage(k, id) {
  const h = k && k._hass; if (!h || !h.entities) return "";
  const L = k._lampM && k._lampM.get(id);
  let m = L && L.modelRef;

  if (L && !m && !L.outdoor && !L.fm && L.meshes && !(k._lampModChoice && k._lampModChoice[id])) { try { const u = thumbnailMesh(L.meshes.concat((L.arm || []).map((a) => a.m))); if (u) return u; } catch (err) {   } }
  if (!m) {
    const e = h.entities[id], dev = e && e.device_id && h.devices ? h.devices[e.device_id] : null;
    try { m = feelAgain(dev || {}, nameOn(h, id), k._lampModChoice && k._lampModChoice[id]); } catch (err) { return ""; }
  }
  if (!m || !m.fam) return "";
  try { return thumbnail(m.fam, m.nr || (m.text && /\(([^)]+)\)$/.exec(m.text) || [])[1]) || ""; } catch (err) { return ""; }
}
