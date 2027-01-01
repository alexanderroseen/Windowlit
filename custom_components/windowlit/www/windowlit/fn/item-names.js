




import { nameOn } from "../overview.js";
import { say } from "./lang.js";
import { feelAgain } from "./lamp-models.js";
import { thumbnail, thumbnailMesh } from "./lamp-build.js";
import { doorWord, openingKind, windowWord } from "./door-type.js";
import { named } from "./name-words.js";


const TYPE_WORD = /\b(magnet|kontakt|d[öo]rr|f[öo]nster|r[öo]relse|n[äa]rvaro|vatten|l[äa]ckage|temperatur|fukt)?(sensor|givare|detektor)\b|\b(contact|occupancy|motion|presence|battery|batteri|level|low|temperature|humidity|luftfuktighet|ikea|aqara|sonoff|tuya|hue)\b/gi;
// The same in the other languages. "Capteur de mouvement cuisine" is "cuisine"; what a smoke alarm is called stays, as in Swedish. A word that Swedish shares goes only where the card speaks neither Swedish nor English.
const alone = (words) => new RegExp(`(^|[^\\p{L}])(?:${words})(?![\\p{L}])`, "giu");
const TYPE_MORE = alone([
  "(?:capteur|détecteur) (?:de |d['’])(?:mouvement|présence|température|humidité|fuite(?: d['’]eau)?|ouverture|contact)", "(?:sensor|detector) de (?:movimiento|presencia|temperatura|humedad|fugas?(?: de agua)?|apertura|contacto)",
  "(?:sensore|rilevatore) (?:di |d['’])(?:movimento|presenza|temperatura|umidità|perdite(?: d['’]acqua)?|apertura|contatto)", "(?:czujnik|czujka) (?:ruchu|obecności|temperatury|wilgotności|zalania|otwarcia)",
  "(?:bewegungs|präsenz|anwesenheits|tür|fenster|öffnungs|temperatur|feuchtigkeits|feuchte|wasser|leck)(?:sensor|melder|fühler)", "(?:tür|fenster|öffnungs)kontakt", "(?:bewegings|aanwezigheids|deur|raam|lek|vocht|temperatuur)(?:sensor|melder|detector)", "(?:deur|raam)contact",
  "(?:bevægelses|bevegelses|tilstedeværelses|dør|vindues|vindus|fugt|fukt|vand|vann|lækage|lekkasje|temperatur)(?:sensor|føler|detektor|melder)", "(?:liikkeen|liike|läsnäolo|ovi|ikkuna|magneetti|lämpötila|kosteus|vuoto)?(?:anturi|tunnistin)",
  "bewegung|belegung|anwesenheit|batterie|(?:luft)?feuchtigkeit|luftfeuchte|beweging|bezetting|aanwezigheid|batterij|luchtvochtigheid|temperatuur|bevægelse|bevegelse|tilstedeværelse|luftfugtighed|liike|läsnäolo|lämpötila|(?:ilman)?kosteus|akku",
  "mouvement|occupation|présence|température|humidité|movimiento|ocupación|presencia|humedad|batería|movimento|occupazione|presenza|umidità|temperatura|batteria|ruch|obecność|wilgotność|bateria"].join("|"));
const SHARED = alone("kontakt|temperatur");
const swedish = () => /^sv/.test(globalThis.sgLoc || "sv");
const withoutType = (s) => { const u = s.replace(TYPE_MORE, "$1 "); return (/^(sv|en)/.test(globalThis.sgLoc || "sv") ? u : u.replace(SHARED, "$1 ")).replace(TYPE_WORD, " ").replace(/\s+/g, " ").trim(); };
// What Home Assistant and the integrations put after the name of the device.
const CLASS_WORD = new RegExp("\\s+(?:action|contact|occupancy|temperature|smoke|höguppläst videoström|bewegung|belegung|rauch|öffnung|beweging|bezetting|rook|temperatuur|bevægelse|tilstedeværelse|røg|åbning|bevegelse|røyk|åpning|liike|läsnäolo|savu|lämpötila|mouvement|occupation|fumée|ouverture|température"
  + "|movimiento|ocupación|humo|apertura|temperatura|movimento|occupazione|fumo|ruch|obecność|dym|otwarcie)$", "iu");
export const withoutClass = (name) => String(name).replace(CLASS_WORD, "");

const either = (re, more) => { const other = typeof more === "string" ? named(more) : more; return { test: (s) => re.test(s) || other(s) }; };
const BY_CLASS = { motion: "motion sensor", occupancy: "motion sensor", presence: "motion sensor", window: "window sensor", door: "door sensor", garage_door: "door sensor", moisture: "leak sensor", smoke: "smoke alarm", gas: "gas alarm", carbon_monoxide: "carbon monoxide alarm", temperature: "thermometer", humidity: "humidity sensor" };
const KIND = [[either(/r[öo]relse|motion|occupancy|presence|n[äa]rvaro/i, "*bewegung*|*bewegings*|*beweging|*bevægelse*|*bevegelse*|*anwesenheit*|*präsenz*|*aanwezigheid*|tilstedevær*|liik*tunnist*|liik*anturi*|läsnäolo*|mouvements?|présence|movimi?ento|presen(?:cia|za)|ruchu?|obecnoś*|pir"), "motion sensor"], [either(/f[öo]nster|window/i, windowWord), "window sensor"], [either(/magnet|kontakt|contact|d[öo]rr|door/i, doorWord), "door sensor"],
  [either(/l[äa]ck|vatten|moisture|water/i, "*wasser(?:melder|sensor|alarm|leck)*|leck(?:age|sensor|melder|sucher)?|*lekkage*|lek(?:detect|sensor|melder)*|læk(?:age|sensor)*|lekkasje*|van[dn]+(?:sensor|alarm|melder|lekk|læk)*|*vuoto*|fuites?|inondation|fugas?|inundación|perdit(?:a|e)|allagament*|wyciek*|zalani*"), "leak sensor"],
  [either(/r[öo]k|smoke|brand/i, "*rauch(?:melder|sensor|alarm|warn)*|*rauch|*rook(?:melder|sensor|alarm|detect)*|rook|røg(?:alarm|melder|sensor|detektor)*|røyk*|*palovaroit*|*savu(?:hälyt|varoit|tunnist|anturi)*|savu|fumées?|humos?|fumo|dymu?"), "smoke alarm"],
  [either(/temp|termometer/i, "*lämpö*|*thermomet*|*termomet*|*termómetro*"), "thermometer"], [either(/fukt|humid/i, "*feucht*|*vocht*|*fugt*|*kosteus*|humedad|umidità|wilgotnoś*"), "humidity sensor"]];

// "Altandörr is open" reads wrong in Swedish, "Altandörren" right. Only there: in English a "Front door lock" keeps its name.
const BEST = [[/d[öo]rr$/i, (w) => w + "en"], [/f[öo]nster$/i, (w) => w.replace(/er$/, "ret")], [/port$/i, (w) => w + "en"], [/grind$/i, (w) => w + "en"],
  [/lucka$/i, (w) => w + "n"], [/lock$/i, (w) => w + "et"], [/skåp$/i, (w) => w + "et"], [/kyl$/i, (w) => w + "en"], [/frys$/i, (w) => w + "en"]];
const ADJ = { "left": "left", "right": "right", "norra": "norra", "southern": "southern", "upper": "upper", "nedre": "nedre", "stora": "stora", "lilla": "lilla" };
const large = (s) => s ? s[0].toLocaleUpperCase("sv-SE") + s.slice(1) : s;


export function itemsName(nameLabel) {
  const rest = withoutType(String(nameLabel || ""));
  if (!rest) return "";
  const word = rest.split(" "), last = word[word.length - 1], r = swedish() && BEST.find(([re]) => re.test(last));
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
  const kind = openingKind(dc, nameOn(h, p.ent));
  if (kind) return kind === "window" ? "fonster-oppet" : kind === "door" ? "dorr-oppen" : "";
  if (/f[öo]nster/i.test(nameOn(h, p.ent))) return "fonster-oppet";
  if (["door", "garage_door", "opening"].includes(dc)) return "dorr-oppen";
  return "";
}
export function needRoom(k, p) {
  const m = /^(kallt|varmt|tant):(.+)$/.exec(p.keyName || ""), rid = m || p.roomG ? null : p.ent && k._entRoom && k._entRoom(p.ent);
  const gid = m ? m[2] : p.roomG || (rid && k._roomGroup && k._roomGroup[rid] && k._roomGroup[rid].id);
  return gid || null;
}


export function sensorKind(nameLabel, dc) {
  if (BY_CLASS[dc]) return say(BY_CLASS[dc]);   // what Home Assistant says goes before the name
  const kind = openingKind(dc, nameLabel);
  if (kind) return say(BY_CLASS[kind] || "opening sensor");
  const s = KIND.find(([re]) => re.test(String(nameLabel || "")));
  return s ? say(s[1]) : "";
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
