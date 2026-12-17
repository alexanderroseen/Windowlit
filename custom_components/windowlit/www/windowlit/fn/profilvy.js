import { styleEl } from "../oversikt.js";
// U6f Profiler (DESIGN-U6 §2 regel 8, §5; REGISTER UD-DK3, UD-DF7): barnvakt och barn har ingen lägesrad. Knapparna står direkt vid bilden.
//   barnvakt – lägre bild, rummen en gång (barnvaktspanelen, fn/barnvakt.js). Bred skärm (≥ 860 px): TV och Hitta till höger om bilden,
//              rummen under i full bredd, så att lampor, TV och Hitta syns utan att rulla på 1024×768.
//   barn     – barnets rum först (ordningen: fn/ordning.js), sedan God natt och Buss.
// Bara utseende: vad profilen får styra avgörs i funktioner.js (PROFILER, tillats).
const V = ":host([data-skarm=tile][data-profil=alla]) .kort:not(.smal)";   // U8: väggplattan
const P = ":host(:is([data-profil=barnvakt],[data-profil=barn]))", B = ":host([data-profil=barnvakt])";
export const PROFILE_CSS = `
  ${P} .kort>.ram{aspect-ratio:auto!important;height:40vh;min-height:240px;max-height:440px}
  ${P} .ovrad[data-fn=sun]{display:none}   /* solen lyser som vanligt, men raden är inget för barnvakten */
  ${B} .kort>.chips.rum{display:none}
  ${B} .kort.sgbred>.ram{width:calc(100% - 400px)}
  ${B} .kort.sgbred .bvsida{position:absolute;top:0;right:0;width:400px;height:40vh;min-height:240px;max-height:440px;box-sizing:border-box;overflow:auto;padding:8px 12px;background:var(--sg-bakgrund);align-content:flex-start}
  ${B} .kort.sgbred .bvsida.soker>[aria-label=TV]{display:none}   /* sökträffarna syns utan att rulla; TV kommer tillbaka när fältet töms */
  :host([data-profil=barn]) .chips.rum .chip{min-height:64px;padding:0 24px;font-size:var(--sg-fs-l)}
  :host([data-profil=barn]) .godnatt .ovk button{min-height:64px;padding:0 24px;font-size:var(--sg-fs-l)}
  /* U8 väggplattan: knapparna först. Bilden högst 40 % av höjden i Styr, rummen stora nog att läsa på 2–3 m */
  ${V}[data-lage=styr]:not(.sgfokus)>.ram{aspect-ratio:auto!important;height:40vh;min-height:240px;max-height:440px}
  ${V} .chips.rum .chip{min-height:64px;padding:0 20px;font-size:1.25rem;border-radius:var(--sg-r-stor)}
  ${V} .sglr button{min-height:52px;font-size:1.25rem}
  ${V} .sglr .mrk{font-size:var(--sg-fs-l)}
  /* arket bredvid får hela höjden, inte bara den låga bildens */
  ${V}[data-lage=styr].sgsida{grid-template-rows:repeat(16,auto) 1fr}
  ${V}[data-lage=styr].sgsida>.sgark{grid-row:1/-1;max-height:calc(100vh - var(--header-height,56px) - 24px)}
  ${V}[data-lage=styr].sgsida.sgharlarm>.sgark{grid-row:2/-1}
  ${B} :is(.tips,.ovrad[data-fn=weather]){display:none!important}   /* U6f-2: vädret syns i bilden, barnvakten behöver knapparna */
`;
export function mountProfileView(k, rotation) {
  const st = styleEl(PROFILE_CSS); rotation.appendChild(st);
  if (window.ResizeObserver) new ResizeObserver(() => k._card.classList.toggle("sgbred", k._card.clientWidth >= 860)).observe(k._card);
}
