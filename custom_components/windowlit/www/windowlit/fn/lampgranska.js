// BIB-1b "Stämmer lamporna?" (REGISTER BIB-1-A): Inställningar → Ditt hem, bara admin. Samlar lamporna vars form i 3D är
// gissad eller bara trolig (serie), med miniatyren av just den formen (lampBild, samma bild som Lyser nu). "Rätta formen"
// stänger dialogen och öppnar lampans ark i Planera → Flytta, där formvalet och sökningen i katalogen redan finns
// (fn/lampor3d.js _lampModHtml) – samma rättning, samma Ångra och samma sparning (sg_lampmodell) som annars.
import { esc } from "../oversikt.js";
import { lampImage, roomFor } from "./foremalnamn.js";
import { FAMILIES } from "./lampmodeller.js";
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
const LEVEL = { guess: "formen gissad", series: "trolig form" };

/** Lamporna som bör ses över: [{ ent, namn, rum, fam, niva }] – gissade först, sedan efter rum och namn. */
export function unsecuredLamps(k) {
  const out = [];
  if (!k || !k._lampM) return out;
  for (const [ent, L] of k._lampM) {
    const M = L && L.modelRef;
    if (!L.fresh || !M || !LEVEL[M.level] || (k._isHidden && k._isHidden("lamp", ent))) continue;
    const r = roomFor(k, ent);
    out.push({ ent, nameLabel: (k._name && k._name(ent)) || ent, room: r ? r.nameLabel : "", fam: M.fam, level: M.level });
  }
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === "guess" ? -1 : 1) || a.room.localeCompare(b.room, "sv") || a.nameLabel.localeCompare(b.nameLabel, "sv"));
}

export function reviewHtml(k) {
  const l = unsecuredLamps(k);
  if (!l.length) return "";
  const h = k._hass, g = l.filter((x) => x.level === "guess").length;
  const rub = T(h, l.length === 1 ? "Stämmer lamporna? {n} lampa har osäker form" : "Stämmer lamporna? {n} lampor har osäker form", { n: l.length });
  const rows = l.map((x) => {
    const b = lampImage(k, x.ent), F = FAMILIES[x.fam];
    return `<li>${b ? `<img src="${b}" alt="">` : `<span class="lgr0" aria-hidden="true"></span>`}<span class="lgrt"><b>${esc(x.nameLabel)}</b><small>${esc([x.room, `${F ? F.nameLabel : x.fam} (${T(h, LEVEL[x.level])})`].filter(Boolean).join(" · "))}</small></span>`
      + `<button type="button" data-lgr="${esc(x.ent)}" aria-label="${esc(T(h, "Rätta formen på {a}", { a: x.nameLabel }))}">${esc(T(h, "Rätta"))}</button></li>`;
  }).join("");
  return `<section class="lgr" aria-labelledby="lgr-rub"><h3 id="lgr-rub">${esc(rub)}</h3>
    <p class="fnom">${esc(T(h, "Bilden visar formen lampan har i 3D-modellen."))}${g ? " " + esc(T(h, g === 1 ? "{n} är gissad ur namnet." : "{n} är gissade ur namnet.", { n: g })) : ""} ${esc(T(h, "Tryck Rätta för att söka modellen eller välja en form som liknar lampan."))}</p>
    <ul>${rows}</ul></section>`;
}

/** Sätter in avsnittet först i el (bara admin) och kopplar Rätta. stang() stänger Inställningar. */
export function mount(k, el, close) {
  if (!k || !k.isAdmin || !k.isAdmin()) return;
  const html = reviewHtml(k); if (!html) return;
  if (!el.parentNode.querySelector("style.lgrstil")) { const s = document.createElement("style"); s.className = "lgrstil"; s.textContent = CSS; el.before(s); }
  const d = document.createElement("div"); d.innerHTML = html; const sek = d.firstElementChild;
  el.before(sek);
  sek.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-lgr]"); if (!b) return;
    const ent = b.dataset.lgr;
    if (close) close();
    if (k._move && k._move.startUp) k._move.startUp("lamps", ent).catch((err) => console.error("sg-hus-3d: lampgranska", err));
  });
}
