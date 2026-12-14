// UX U1 (UX-GENOMGANG-2026-12-07.md): kortets ordning. Rumsknapparna direkt under bilden, och överblicken i två delar:
// "just nu" (alltid synlig) och "Verktyg" (hopfälld). Barnvakten: överblicken (barnvaktspanelen) först. Barnet: barnets rum först (U6f). Inget hopfällt i profilerna.

const JUST_NU = new Set(["barnvakt", "godnatt", "alltOk", "hemma", "buss", "kameror", "robotar", "vader", "klimat", "energi", "fel"]);
const LS = "sg_hus_verktyg_oppen";
const IKON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M22.7 19 13.6 9.9c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z"/></svg>';
const namn = (k, id) => ((k._fnLib && k._fnLib.FUNKTIONER.find((f) => f.id === id)) || { namn: id }).namn;

export const ORDNING_CSS = `
  .oversikt{grid-template-columns:minmax(0,1fr)}   /* en lång rad får inte göra överblicken bredare än kortet */
  .ovverk{min-width:0;border:1px solid var(--sg-kant-svag);border-radius:var(--sg-r-stor);background:var(--sg-yta-rad)}
  .ovverk[hidden]{display:none}
  .ovverk>summary{display:flex;align-items:center;gap:10px;min-height:44px;box-sizing:border-box;padding:4px 10px;cursor:pointer;list-style:none;font-size:var(--sg-fs)}
  .ovverk>summary::-webkit-details-marker{display:none}
  .ovverk>summary::after{content:"▸";flex:none;margin-left:auto}
  .ovverk[open]>summary::after{content:"▾"}
  .ovverk>summary:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-3px;border-radius:var(--sg-r-stor)}
  .ovverk .ovvn{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .ovverk[open] .ovvn{visibility:hidden}
  .ovvi{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;padding:2px 6px 6px}
`;

const begransad = (k) => !!(k._fn && k._fn.profil() !== "alla");

function grupp(k) {
  const ov = k.shadowRoot.querySelector(".oversikt");
  let d = ov.querySelector(".ovverk");
  if (d) return d;
  d = document.createElement("details"); d.className = "ovverk"; d.hidden = true;
  d.innerHTML = `<summary>${IKON}<b></b><span class="ovs ovvn"></span></summary><div class="ovvi"></div>`;
  try { d.open = localStorage.getItem(LS) === "1"; } catch (e) {}
  // bara användarens eget val sparas, inte när ett verktyg fäller ut gruppen
  d.firstElementChild.addEventListener("click", () => { const oppen = !d.open; try { localStorage.setItem(LS, oppen ? "1" : "0"); } catch (e) {} });
  ov.appendChild(d);
  const rader = d.querySelector(".ovvi");
  new MutationObserver(() => rubrik(k, d)).observe(rader, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  return d;
}

import { t as tr, satt } from "./sprak.js";   // HX-3d3
function rubrik(k, d) {
  const syns = [...d.querySelector(".ovvi").children].filter((r) => !r.hidden), b = d.querySelector("summary b"), n = d.querySelector(".ovvn");
  const t = tr(k._hass, "Verktyg ({n})", { n: syns.length }), l = syns.map((r) => namn(k, r.dataset.fn)).join(", ");
  satt(b, t); satt(n, l);
  d.hidden = !syns.length;
}

// lägger raden på sin plats (rör den inte om den redan står rätt, så att fokus blir kvar)
export function ovLagg(k, rad, ordning) {
  const ov = k.shadowRoot.querySelector(".oversikt"), id = rad.dataset.fn;
  const verktyg = !begransad(k) && !JUST_NU.has(id), d = verktyg ? grupp(k) : ov.querySelector(".ovverk");
  const mal = verktyg ? d.querySelector(".ovvi") : ov;
  const ord = (x) => { const i = ordning.indexOf(x); return i < 0 ? 99 : i; };
  const fore = [...mal.children].find((c) => c !== rad && (c === d || ord(c.dataset.fn) > ord(id))) || null;
  if (rad.parentNode !== mal || rad.nextElementSibling !== fore) mal.insertBefore(rad, fore);
}

// profilen avgör ordningen i kortet; DOM-ordningen flyttas så att tangentbord och skärmläsare följer med
export function ordna(k, ordning) {
  const ov = k.shadowRoot.querySelector(".oversikt"), rum = k._chipsEl;
  const ark = k._ark && k._ark.el && k._ark.el.parentNode === rum.parentNode ? k._ark.el : null, sist = ark || (k._laptop && k._laptop.pa ? rum : (k._vanliga && k._vanliga.el) || rum);   // U6b: rummets ark följer rumsraden
  const ovForst = !!(k._fn && k._fn.profil() === "barnvakt");
  if (ovForst) { if (ov.nextElementSibling !== rum) ov.after(rum); } else if (sist.nextElementSibling !== ov) ov.before(rum);
  const van = k._vanliga && k._vanliga.el, fore = van || rum;   // U5c: Hela huset och Mina vanliga mellan rummen och arket
  if (k._laptop && k._laptop.pa) k._laptop.ordna();   // LV-1: i kolumnen står Hela huset före rummen
  else if (van && rum.nextElementSibling !== van) rum.after(van);
  if (ark && fore.nextElementSibling !== ark) fore.after(ark);
  const varOversikt = begransad(k) ? ov.querySelectorAll(".ovvi>.ovrad") : ov.querySelectorAll(":scope>.ovrad");
  for (const r of [...varOversikt]) ovLagg(k, r, ordning);
}

export function ovOppna(inre) { const d = inre.closest(".ovverk"); if (d) d.open = true; }

// rumspanelen: tända lampor först när panelen öppnas; ordningen ligger sedan still så att knapparna inte hoppar under fingret
export function lampOrdning(k, g) {
  const o = k._lampOrd;
  if (!o || o.id !== g.id || o.n !== g.ljus.length) k._lampOrd = { id: g.id, n: g.ljus.length, l: [...g.ljus].sort((a, b) => k._pa(b) - k._pa(a)) };
  return k._lampOrd.l;
}
