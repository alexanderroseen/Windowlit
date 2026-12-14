// PR-4 del 3 (REGISTER PR4-2, PR4-6, PR4-7, PR4-10): föremålet och rummet bakom en givare, och lampans lilla produktbild.
// Används av fn/alltOk.js (texterna i Koll och "Behöver dig", bara med designflaggan), fn/ui/nalar.js (varningsnålen hamnar i rätt rum,
// kort etikett) och fn/ui/styrpanel.js ("Lyser nu" med lamporna som små bilder ur vår egen katalog).
// Beslut (Natt 2026-12-10, /ui-ux-expert): föremålet i bestämd form först ("Ytterdörren"), rummet som etikett i metaraden ("Hall · sedan 21:04"),
// eftersom rumsnamnen är egennamn ("Tvättstuga/groventré") som inte går att böja – "i hallen" skulle bli fel i hälften av fallen.
import { namnPa } from "../oversikt.js";
import { kannIgen } from "./lampmodeller.js";
import { miniatyr, miniatyrMesh } from "./lampbygge.js";

// ord som beskriver givaren, inte föremålet (tas bort ur namnet)
const TYPORD = /\b(magnet|kontakt|d[öo]rr|f[öo]nster|r[öo]relse|n[äa]rvaro|vatten|l[äa]ckage|temperatur|fukt)?(sensor|givare|detektor)\b|\b(contact|occupancy|motion|presence|battery|batteri|level|low|temperature|humidity|luftfuktighet|ikea|aqara|sonoff|tuya|hue)\b/gi;
// givarens slag, ur namnet eller device_class
const SLAG = [[/r[öo]relse|motion|occupancy|presence|n[äa]rvaro/i, "rörelsegivaren"], [/f[öo]nster|window/i, "fönstergivaren"], [/magnet|kontakt|contact|d[öo]rr|door/i, "dörrgivaren"],
  [/l[äa]ck|vatten|moisture|water/i, "läckagegivaren"], [/r[öo]k|smoke|brand/i, "brandvarnaren"], [/temp|termometer/i, "termometern"], [/fukt|humid/i, "fuktgivaren"]];
// bestämd form på sista ordet (bara säkra ändelser, annars lämnas ordet som det är)
const BEST = [[/d[öo]rr$/i, (w) => w + "en"], [/f[öo]nster$/i, (w) => w.replace(/er$/, "ret")], [/port$/i, (w) => w + "en"], [/grind$/i, (w) => w + "en"],
  [/lucka$/i, (w) => w + "n"], [/lock$/i, (w) => w + "et"], [/skåp$/i, (w) => w + "et"], [/kyl$/i, (w) => w + "en"], [/frys$/i, (w) => w + "en"]];
const ADJ = { "vänster": "vänstra", "höger": "högra", "norra": "norra", "södra": "södra", "övre": "övre", "nedre": "nedre", "stora": "stora", "lilla": "lilla" };
const stor = (s) => s ? s[0].toLocaleUpperCase("sv-SE") + s.slice(1) : s;

/** Föremålet i bestämd form ur givarens namn: "Magnetsensor vänster köksfönster" → "Vänstra köksfönstret". Okänt → namnet utan givarord. */
export function foremalNamn(namn) {
  const rest = String(namn || "").replace(TYPORD, " ").replace(/\s+/g, " ").trim();
  if (!rest) return "";
  const ord = rest.split(" "), sista = ord[ord.length - 1], r = BEST.find(([re]) => re.test(sista));
  if (r) {   // "dörren", "fönstret" … matchar inte ändelserna och lämnas
    ord[ord.length - 1] = r[1](sista);
    if (ord.length > 1 && ADJ[ord[0].toLowerCase()]) ord[0] = ADJ[ord[0].toLowerCase()];
  }
  return stor(ord.join(" "));
}

/** PR4-13: ikonen för en punkt i "Behöver dig" (samma nålform som i 3D, föremålet i stället för "!"), eller "" = "!" (rök, gas, okänt). */
export function foremalIkon(k, p) {
  const n = String((p && p.nyckel) || ""), pre = n.split(":")[0];
  if (pre === "kallt" || pre === "varmt") return "termometer";
  if (pre === "tant") return "lampa";
  if (pre === "svarar") return "zigbee";
  if (p.typ === "las") return "las-oppet";
  if (p.typ === "port") return "dorr-oppen";
  const h = k && k._hass, s = h && h.states && h.states[p.ent], dc = (s && s.attributes && s.attributes.device_class) || "", dom = String(p.ent || "").split(".")[0];
  if (dom === "vacuum" || dom === "lawn_mower") return "robot";
  if (dc === "battery") return "batteri";
  if (dc === "humidity" || dc === "moisture") return "fukt";
  if (dc === "window" || /f[öo]nster/i.test(namnPa(h, p.ent))) return "fonster-oppet";
  if (["door", "garage_door", "opening"].includes(dc)) return "dorr-oppen";
  return "";
}

/** Givarens slag i bestämd form ("rörelsegivaren") ur namn + device_class, eller "". */
export function givarSlag(namn, dc) {
  const t = `${namn || ""} ${dc || ""}`, s = SLAG.find(([re]) => re.test(t));
  return s ? s[1] : "";
}

/** Rummet (namnet på rumsgruppen) där entiteten finns: område/rumsgrupp, annars rummet som föremålet står i (PR4-6, t.ex. ytterdörren). */
export function rumFor(k, id) {
  const d = k && k._data; if (!d || !id) return null;
  let rid = k._entRum ? k._entRum(id) : null;
  if (!rid && k._entPunkt && k._rum) {
    let p = null; try { p = k._entPunkt(id); } catch (e) { p = null; }
    if (p) {   // dörrar sitter i väggen: närmaste rum inom 0,4 m, rum med lampor/temperatur före förråd
      let bast = null, bd = 0.4;
      for (const r of k._rum) {
        if (!r.box) continue;
        const dx = Math.max(r.box[0] - p.x, 0, p.x - r.box[2]), dz = Math.max(r.box[1] - p.z, 0, p.z - r.box[3]), dd = Math.hypot(dx, dz);
        if (dd < bd || (dd === bd && bast && !d.rumgrupper.some((g) => g.rum.includes(bast.id)))) { bd = dd; bast = r; }
      }
      rid = bast && bast.id;
    }
  }
  const g = rid && d.rumgrupper.find((q) => q.rum.includes(rid));
  return g ? { id: g.id, rumId: rid, namn: g.namn } : null;
}

/** Allt om givaren: { sak, slag, rum, namn (rått HA-namn) }. sak kan vara "" när namnet bara beskriver givaren. */
export function foremal(k, id) {
  const h = k && k._hass, s = h && h.states && h.states[id], namn = namnPa(h, id), dc = s && s.attributes && s.attributes.device_class;
  return { sak: foremalNamn(namn), slag: givarSlag(namn, dc), rum: rumFor(k, id), namn };
}

/** Lampans lilla bild (data-URL): miniatyren av formen som 3D använder – känd, serie, vald eller gissad (BIB-1a, ersätter PR4-11:s
 *  "gissad = ingen bild"). Bilden betyder "så ser lampan ut i modellen"; hur säker formen är och rättningen finns i lampans ark.
 *  Lampa utan enhet i HA: formen gissas ur namnet som i 3D. "" bara när ingen form går att rita. Cachas i miniatyr(). */
export function lampBild(k, id) {
  const h = k && k._hass; if (!h || !h.entities) return "";
  const L = k._lampM && k._lampM.get(id);
  let m = L && L.modell;
  // BIB-1c: lampan som bara finns i husfilen (ingen vald eller tillagd modell) visas som sin egen form i scenen
  if (L && !m && !L.ute && !L.fm && L.meshes && !(k._lampModVal && k._lampModVal[id])) { try { const u = miniatyrMesh(L.meshes.concat((L.arm || []).map((a) => a.m))); if (u) return u; } catch (err) { /* formen ur namnet nedan */ } }
  if (!m) {
    const e = h.entities[id], dev = e && e.device_id && h.devices ? h.devices[e.device_id] : null;
    try { m = kannIgen(dev || {}, namnPa(h, id), k._lampModVal && k._lampModVal[id]); } catch (err) { return ""; }
  }
  if (!m || !m.fam) return "";
  try { return miniatyr(m.fam, m.nr || (m.text && /\(([^)]+)\)$/.exec(m.text) || [])[1]) || ""; } catch (err) { return ""; }
}
