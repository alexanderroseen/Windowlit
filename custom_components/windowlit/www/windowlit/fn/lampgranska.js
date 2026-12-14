// BIB-1b "Stämmer lamporna?" (REGISTER BIB-1-A): Inställningar → Ditt hem, bara admin. Samlar lamporna vars form i 3D är
// gissad eller bara trolig (serie), med miniatyren av just den formen (lampBild, samma bild som Lyser nu). "Rätta formen"
// stänger dialogen och öppnar lampans ark i Planera → Flytta, där formvalet och sökningen i katalogen redan finns
// (fn/lampor3d.js _lampModHtml) – samma rättning, samma Ångra och samma sparning (sg_lampmodell) som annars.
import { esc } from "../oversikt.js";
import { lampBild, rumFor } from "./foremalnamn.js";
import { FAMILJER } from "./lampmodeller.js";
import { t as T } from "./sprak.js";

const CSS = `
  .lgr{margin:0 0 16px}
  .lgr h3{margin:0 0 4px;font-size:1em}
  .lgr ul{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:6px}
  .lgr li{display:flex;align-items:center;gap:10px;min-height:44px;padding:6px 0;border-top:1px solid var(--sg-linje)}
  .lgr img,.lgr .lgr0{width:40px;height:40px;flex:none;border-radius:6px;background:var(--sg-yta2,rgba(127,127,127,.15))}
  .lgr .lgrt{flex:1;min-width:0}
  .lgr .lgrt b{display:block;font-weight:600;overflow-wrap:anywhere}
  .lgr .lgrt small{display:block}
  .lgr button{min-height:44px;min-width:44px;flex:none}
`;
const NIVA = { gissning: "formen gissad", serie: "trolig form" };

/** Lamporna som bör ses över: [{ ent, namn, rum, fam, niva }] – gissade först, sedan efter rum och namn. */
export function osakraLampor(k) {
  const ut = [];
  if (!k || !k._lampM) return ut;
  for (const [ent, L] of k._lampM) {
    const M = L && L.modell;
    if (!L.ny || !M || !NIVA[M.niva] || (k._arDold && k._arDold("lamp", ent))) continue;
    const r = rumFor(k, ent);
    ut.push({ ent, namn: (k._namn && k._namn(ent)) || ent, rum: r ? r.namn : "", fam: M.fam, niva: M.niva });
  }
  return ut.sort((a, b) => (a.niva === b.niva ? 0 : a.niva === "gissning" ? -1 : 1) || a.rum.localeCompare(b.rum, "sv") || a.namn.localeCompare(b.namn, "sv"));
}

export function granskaHtml(k) {
  const l = osakraLampor(k);
  if (!l.length) return "";
  const h = k._hass, g = l.filter((x) => x.niva === "gissning").length;
  const rub = T(h, l.length === 1 ? "Stämmer lamporna? {n} lampa har osäker form" : "Stämmer lamporna? {n} lampor har osäker form", { n: l.length });
  const rader = l.map((x) => {
    const b = lampBild(k, x.ent), F = FAMILJER[x.fam];
    return `<li>${b ? `<img src="${b}" alt="">` : `<span class="lgr0" aria-hidden="true"></span>`}<span class="lgrt"><b>${esc(x.namn)}</b><small>${esc([x.rum, `${F ? F.namn : x.fam} (${T(h, NIVA[x.niva])})`].filter(Boolean).join(" · "))}</small></span>`
      + `<button type="button" data-lgr="${esc(x.ent)}" aria-label="${esc(T(h, "Rätta formen på {a}", { a: x.namn }))}">${esc(T(h, "Rätta"))}</button></li>`;
  }).join("");
  return `<section class="lgr" aria-labelledby="lgr-rub"><h3 id="lgr-rub">${esc(rub)}</h3>
    <p class="fnom">${esc(T(h, "Bilden visar formen lampan har i 3D-modellen."))}${g ? " " + esc(T(h, g === 1 ? "{n} är gissad ur namnet." : "{n} är gissade ur namnet.", { n: g })) : ""} ${esc(T(h, "Tryck Rätta för att söka modellen eller välja en form som liknar lampan."))}</p>
    <ul>${rader}</ul></section>`;
}

/** Sätter in avsnittet först i el (bara admin) och kopplar Rätta. stang() stänger Inställningar. */
export function montera(k, el, stang) {
  if (!k || !k.arAdmin || !k.arAdmin()) return;
  const html = granskaHtml(k); if (!html) return;
  if (!el.parentNode.querySelector("style.lgrstil")) { const s = document.createElement("style"); s.className = "lgrstil"; s.textContent = CSS; el.before(s); }
  const d = document.createElement("div"); d.innerHTML = html; const sek = d.firstElementChild;
  el.before(sek);
  sek.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-lgr]"); if (!b) return;
    const ent = b.dataset.lgr;
    if (stang) stang();
    if (k._flytt && k._flytt.starta) k._flytt.starta("lampor", ent).catch((err) => console.error("sg-hus-3d: lampgranska", err));
  });
}
