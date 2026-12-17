// N9 L1 (REGISTER LJN-1/2/3): ljusdata per lampa och en gemensam ljusbudget, bara med designflaggan (data-design="2").
// Sanningen för en enskild lampa är HA-lagringen sg_lamp_ljus = { entitet: { lm, vinkel } } (hus.json rörs inte, HM-44).
// Saknas den gäller standarden per typ nedan, märkt "uppskattat" (LM-5f: lumen för Govee-lamporna går inte att belägga).
// Ljusstyrkan räknas från flödet (lm × ljusstyrka), inte per kategori: faktor 1 = referensen, en vägglykta på 400 lm och 100 %,
// som ger samma intensitet som dagens vägglykta (2,2π). Upplevd skala ∝ √flöde (LJN-3) och en synlighetsgräns i stället för 35 %-golvet.

// Standard per typ (antaget, vanliga värden för hemmabruk). lm_m = lumen per meter för lister och slingor.
export const LIGHT_STD = {
  roof:        { lm: 800,  angle: 120, nameLabel: "taklampa" },
  lampItem:      { lm: 400,  angle: 180, nameLabel: "lampa" },
  list:       { lm_m: 300, angle: 120, nameLabel: "ljuslist" },
  wallLantern:  { lm: 400,  angle: 180, nameLabel: "vägglykta" },
  upDown:     { lm: 200,  angle: 30,  nameLabel: "upp/ner-lampa (per ljus)" },
  downlight:    { lm: 300,  angle: 60,  nameLabel: "nedåtlysande vägglampa" },
  spotlight:  { lm: 1000, angle: 60,  nameLabel: "strålkastare" },
  room:        { lm: 800,  angle: 120, nameLabel: "rummets ljus" },
};
export const REF_LM = 400;              // vägglykta 400 lm = faktor 1
export const REF_INTENSITY = 2.2 * Math.PI;
const VISIBLE = 0.12;                     // minsta faktor för en tänd lampa: syns alltid, även på 1 %

// typ ur det kortet vet om lampan (kategori i _lampLjus, stil för utelampor)
export function lightType({ roof, small, room, outdoor, force, upDown, downward, style } = {}) {
  if (upDown) return downward ? "downlight" : "upDown";
  if (room) return "room";
  if (outdoor) return force || style === "cold" || style === "whiteWall" ? "spotlight" : "wallLantern";
  if (roof) return "roof";
  if (small) return "list";
  return "lampItem";
}

// lm för lampan: egen uppgift (sg_lamp_ljus) går före standarden. längd i meter för lister (standard 1 m).
export function lightData(ent, type, override, lengthM) {
  const std = LIGHT_STD[type] || LIGHT_STD.lampItem, own = override && ent && override[ent];
  const lmStd = std.lm_m ? Math.round(std.lm_m * (lengthM > 0 ? lengthM : 1)) : std.lm;
  const lm = own && Number.isFinite(+own.lm) && +own.lm > 0 ? +own.lm : lmStd;
  const angle = own && Number.isFinite(+own.angle) && +own.angle > 0 ? +own.angle : std.angle;
  return { lm, angle, estimated: !(own && Number.isFinite(+own.lm)), type, nameLabel: std.nameLabel };
}

// faktor mot referensen. b = ljusstyrka 0–1 (HA brightness/255), inte roten.
export function lightFactor(lm, b) {
  const stream = Math.max(0, lm) * Math.min(1, Math.max(0, b));
  return Math.max(VISIBLE, Math.sqrt(stream / REF_LM));
}

// rymdvinkel och ljusstyrka (cd) för panelen och L3: lm / Ω, spot Ω = 2π(1 − cos(θ/2))
export function candela(lm, angle) {
  const th = Math.min(360, Math.max(1, angle)) * Math.PI / 180;
  const about = th >= 2 * Math.PI ? 4 * Math.PI : 2 * Math.PI * (1 - Math.cos(th / 2));
  return lm / about;
}

// LJN-23: strålkastarens riktning som väderstreck: "mot sydväst (225°) · antagen"
const DASH = ["norr", "nordost", "öster", "sydost", "söder", "sydväst", "väster", "nordväst"];
export function spotAimDirText({ g, own }) {
  return `mot ${DASH[Math.round(g / 45) % 8]} (${Math.round(g)}°)${own ? "" : " · antagen"}`;
}

// panelens rad: "≈ 800 lm · 120° · uppskattat"
export function lightText(d) {
  const lm = d.lm >= 1000 ? Math.round(d.lm / 50) * 50 : Math.round(d.lm / 10) * 10;
  return `≈ ${lm.toLocaleString(globalThis.sgLoc || "sv-SE")} lm · ${Math.round(d.angle)}°${d.estimated ? " · uppskattat" : ""}`;
}

// ljusstyrka 0–1 ur HA-tillståndet (största av entiteterna); null = släckt
export function lightB(states, ents) {
  let m = null;
  for (const e of ents) {
    const x = states && states[e];
    if (!x || x.state !== "on") continue;
    const a = x.attributes || {};
    const b = a.brightness != null ? Math.min(1, Math.max(0.004, a.brightness / 255)) : 1;
    m = Math.max(m || 0, b);
  }
  return m;
}
