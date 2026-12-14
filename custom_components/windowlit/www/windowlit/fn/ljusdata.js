// N9 L1 (REGISTER LJN-1/2/3): ljusdata per lampa och en gemensam ljusbudget, bara med designflaggan (data-design="2").
// Sanningen för en enskild lampa är HA-lagringen sg_lamp_ljus = { entitet: { lm, vinkel } } (hus.json rörs inte, HM-44).
// Saknas den gäller standarden per typ nedan, märkt "uppskattat" (LM-5f: lumen för Govee-lamporna går inte att belägga).
// Ljusstyrkan räknas från flödet (lm × ljusstyrka), inte per kategori: faktor 1 = referensen, en vägglykta på 400 lm och 100 %,
// som ger samma intensitet som dagens vägglykta (2,2π). Upplevd skala ∝ √flöde (LJN-3) och en synlighetsgräns i stället för 35 %-golvet.

// Standard per typ (antaget, vanliga värden för hemmabruk). lm_m = lumen per meter för lister och slingor.
export const LJUS_STD = {
  tak:        { lm: 800,  vinkel: 120, namn: "taklampa" },
  lampa:      { lm: 400,  vinkel: 180, namn: "lampa" },
  list:       { lm_m: 300, vinkel: 120, namn: "ljuslist" },
  vagglykta:  { lm: 400,  vinkel: 180, namn: "vägglykta" },
  uppner:     { lm: 200,  vinkel: 30,  namn: "upp/ner-lampa (per ljus)" },
  nedljus:    { lm: 300,  vinkel: 60,  namn: "nedåtlysande vägglampa" },
  stralkast:  { lm: 1000, vinkel: 60,  namn: "strålkastare" },
  rum:        { lm: 800,  vinkel: 120, namn: "rummets ljus" },
};
export const REF_LM = 400;              // vägglykta 400 lm = faktor 1
export const REF_INTENSITET = 2.2 * Math.PI;
const SYNLIG = 0.12;                     // minsta faktor för en tänd lampa: syns alltid, även på 1 %

// typ ur det kortet vet om lampan (kategori i _lampLjus, stil för utelampor)
export function ljusTyp({ tak, liten, rum, ute, kraft, uppner, ner, stil } = {}) {
  if (uppner) return ner ? "nedljus" : "uppner";
  if (rum) return "rum";
  if (ute) return kraft || stil === "kall" || stil === "vitvagg" ? "stralkast" : "vagglykta";
  if (tak) return "tak";
  if (liten) return "list";
  return "lampa";
}

// lm för lampan: egen uppgift (sg_lamp_ljus) går före standarden. längd i meter för lister (standard 1 m).
export function ljusData(ent, typ, overstyr, langd) {
  const std = LJUS_STD[typ] || LJUS_STD.lampa, egen = overstyr && ent && overstyr[ent];
  const lmStd = std.lm_m ? Math.round(std.lm_m * (langd > 0 ? langd : 1)) : std.lm;
  const lm = egen && Number.isFinite(+egen.lm) && +egen.lm > 0 ? +egen.lm : lmStd;
  const vinkel = egen && Number.isFinite(+egen.vinkel) && +egen.vinkel > 0 ? +egen.vinkel : std.vinkel;
  return { lm, vinkel, uppskattat: !(egen && Number.isFinite(+egen.lm)), typ, namn: std.namn };
}

// faktor mot referensen. b = ljusstyrka 0–1 (HA brightness/255), inte roten.
export function ljusFaktor(lm, b) {
  const flode = Math.max(0, lm) * Math.min(1, Math.max(0, b));
  return Math.max(SYNLIG, Math.sqrt(flode / REF_LM));
}

// rymdvinkel och ljusstyrka (cd) för panelen och L3: lm / Ω, spot Ω = 2π(1 − cos(θ/2))
export function candela(lm, vinkel) {
  const th = Math.min(360, Math.max(1, vinkel)) * Math.PI / 180;
  const om = th >= 2 * Math.PI ? 4 * Math.PI : 2 * Math.PI * (1 - Math.cos(th / 2));
  return lm / om;
}

// LJN-23: strålkastarens riktning som väderstreck: "mot sydväst (225°) · antagen"
const STRECK = ["norr", "nordost", "öster", "sydost", "söder", "sydväst", "väster", "nordväst"];
export function spotRiktText({ g, egen }) {
  return `mot ${STRECK[Math.round(g / 45) % 8]} (${Math.round(g)}°)${egen ? "" : " · antagen"}`;
}

// panelens rad: "≈ 800 lm · 120° · uppskattat"
export function ljusText(d) {
  const lm = d.lm >= 1000 ? Math.round(d.lm / 50) * 50 : Math.round(d.lm / 10) * 10;
  return `≈ ${lm.toLocaleString("sv-SE")} lm · ${Math.round(d.vinkel)}°${d.uppskattat ? " · uppskattat" : ""}`;
}

// ljusstyrka 0–1 ur HA-tillståndet (största av entiteterna); null = släckt
export function ljusB(states, ents) {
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
