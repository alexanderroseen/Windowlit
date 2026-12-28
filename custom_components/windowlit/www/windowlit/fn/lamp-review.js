



import { esc } from "../overview.js";
import { lampImage, roomFor } from "./item-names.js";
import { FAMILIES } from "./lamp-models.js";
import { t as T, byName } from "./lang.js";

const CSS = `
  .lgr{margin:0 0 16px}
  .lgr h3{margin:0 0 4px;font-size:1em}
  .lgr ul{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:6px}
  .lgr li{display:flex;align-items:center;gap:10px;min-height:44px;padding:6px 0;border-top:1px solid var(--sg-linje)}
  .lgr img,.lgr .lgr0{width:40px;height:40px;flex:none;border-radius:var(--sg-r-s,6px);background:var(--sg-kontroll)}
  .lgr .lgrt{flex:1;min-width:0}
  .lgr .lgrt b{display:block;font-weight:600;overflow-wrap:anywhere}
  .lgr .lgrt small{display:block}
  .lgr button{min-height:44px;min-width:44px;flex:none}
`;
const LEVEL = { guess: "shape guessed", series: "likely shape" };


/** A group of lamps in Home Assistant is no lamp and has no shape of its own to put right. */
const isGroup = (h, ent) => h?.entities?.[ent]?.platform === "group" || Array.isArray(h?.states?.[ent]?.attributes?.entity_id);

export function unsecuredLamps(k) {
  const out = [];
  if (!k || !k._lampM) return out;
  for (const [ent, L] of k._lampM) {
    const M = L && L.modelRef;
    if (!L.fresh || !M || !LEVEL[M.level] || isGroup(k._hass, ent) || (k._isHidden && k._isHidden("lamp", ent))) continue;
    const r = roomFor(k, ent);
    out.push({ ent, nameLabel: (k._name && k._name(ent)) || ent, room: r ? r.nameLabel : "", fam: M.fam, level: M.level });
  }
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === "guess" ? -1 : 1) || byName(a.room, b.room) || byName(a.nameLabel, b.nameLabel));
}

export function reviewHtml(k) {
  const l = unsecuredLamps(k);
  if (!l.length) return "";
  const h = k._hass, g = l.filter((x) => x.level === "guess").length;
  const rub = T(h, l.length === 1 ? "Are the lights right? {n} light has an uncertain shape" : "Are the lights right? {n} lights have an uncertain shape", { n: l.length });
  const rows = l.map((x) => {
    const b = lampImage(k, x.ent), F = FAMILIES[x.fam];
    return `<li>${b ? `<img src="${b}" alt="">` : `<span class="lgr0" aria-hidden="true"></span>`}<span class="lgrt"><b>${esc(x.nameLabel)}</b><small>${esc([x.room, `${F ? F.nameLabel : x.fam} (${T(h, LEVEL[x.level])})`].filter(Boolean).join(" · "))}</small></span>`
      + `<button type="button" data-lgr="${esc(x.ent)}" aria-label="${esc(T(h, "Fix the shape of {a}", { a: x.nameLabel }))}">${esc(T(h, "Fix"))}</button></li>`;
  }).join("");
  return `<section class="lgr" aria-labelledby="lgr-rub"><h3 id="lgr-rub">${esc(rub)}</h3>
    <p class="fnom">${esc(T(h, "The picture shows the shape the light has in the 3D model."))}${g ? " " + esc(T(h, g === 1 ? "{n} is guessed from its name." : "{n} are guessed from their names.", { n: g })) : ""} ${esc(T(h, "Press Fix to search for the model or pick a shape that looks like the light."))}</p>
    <ul>${rows}</ul></section>`;
}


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
