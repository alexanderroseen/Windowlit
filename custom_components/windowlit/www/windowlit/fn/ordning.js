// UX U1 (UX-GENOMGANG-2026-12-07.md): kortets ordning. Rumsknapparna direkt under bilden, och överblicken i två delar:
// "just nu" (alltid synlig) och "Verktyg" (hopfälld). Barnvakten: överblicken (barnvaktspanelen) först. Barnet: barnets rum först (U6f). Inget hopfällt i profilerna.

const JUST_NOW = new Set(["barnvakt", "goodnight", "everythingOk", "atHome", "bus", "cameras", "robots", "weather", "climate", "energy", "error"]);
const LS = "sg_hus_verktyg_oppen";
const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M22.7 19 13.6 9.9c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z"/></svg>';
const nameLabel = (k, id) => ((k._fnLib && k._fnLib.FEATURES.find((f) => f.id === id)) || { nameLabel: id }).nameLabel;

export const ORDER_CSS = `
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

const limited = (k) => !!(k._fn && k._fn.profile() !== "alla");

function group(k) {
  const ov = k.shadowRoot.querySelector(".oversikt");
  let d = ov.querySelector(".ovverk");
  if (d) return d;
  d = document.createElement("details"); d.className = "ovverk"; d.hidden = true;
  d.innerHTML = `<summary>${ICON}<b></b><span class="ovs ovvn"></span></summary><div class="ovvi"></div>`;
  try { d.open = localStorage.getItem(LS) === "1"; } catch (e) {}
  // bara användarens eget val sparas, inte när ett verktyg fäller ut gruppen
  d.firstElementChild.addEventListener("click", () => { const open = !d.open; try { localStorage.setItem(LS, open ? "1" : "0"); } catch (e) {} });
  ov.appendChild(d);
  const rows = d.querySelector(".ovvi");
  new MutationObserver(() => heading(k, d)).observe(rows, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  return d;
}

import { t as tr, assign } from "./sprak.js";   // HX-3d3
function heading(k, d) {
  const isVisible = [...d.querySelector(".ovvi").children].filter((r) => !r.hidden), b = d.querySelector("summary b"), n = d.querySelector(".ovvn");
  const t = tr(k._hass, "Verktyg ({n})", { n: isVisible.length }), l = isVisible.map((r) => nameLabel(k, r.dataset.fn)).join(", ");
  assign(b, t); assign(n, l);
  d.hidden = !isVisible.length;
}

// lägger raden på sin plats (rör den inte om den redan står rätt, så att fokus blir kvar)
export function ovAdd(k, rad, order) {
  const ov = k.shadowRoot.querySelector(".oversikt"), id = rad.dataset.fn;
  const tools = !limited(k) && !JUST_NOW.has(id), d = tools ? group(k) : ov.querySelector(".ovverk");
  const goal = tools ? d.querySelector(".ovvi") : ov;
  const word = (x) => { const i = order.indexOf(x); return i < 0 ? 99 : i; };
  const before = [...goal.children].find((c) => c !== rad && (c === d || word(c.dataset.fn) > word(id))) || null;
  if (rad.parentNode !== goal || rad.nextElementSibling !== before) goal.insertBefore(rad, before);
}

// profilen avgör ordningen i kortet; DOM-ordningen flyttas så att tangentbord och skärmläsare följer med
export function arrange(k, order) {
  const ov = k.shadowRoot.querySelector(".oversikt"), room = k._chipsEl;
  const sheet = k._sheet && k._sheet.el && k._sheet.el.parentNode === room.parentNode ? k._sheet.el : null, last = sheet || (k._laptop && k._laptop.turnedOn ? room : (k._common && k._common.el) || room);   // U6b: rummets ark följer rumsraden
  const ovFirst = !!(k._fn && k._fn.profile() === "barnvakt");
  if (ovFirst) { if (ov.nextElementSibling !== room) ov.after(room); } else if (last.nextElementSibling !== ov) ov.before(room);
  const storey = k._common && k._common.el, before = storey || room;   // U5c: Hela huset och Mina vanliga mellan rummen och arket
  if (k._laptop && k._laptop.turnedOn) k._laptop.arrange();   // LV-1: i kolumnen står Hela huset före rummen
  else if (storey && room.nextElementSibling !== storey) room.after(storey);
  if (sheet && before.nextElementSibling !== sheet) before.after(sheet);
  const varOverview = limited(k) ? ov.querySelectorAll(".ovvi>.ovrad") : ov.querySelectorAll(":scope>.ovrad");
  for (const r of [...varOverview]) ovAdd(k, r, order);
}

export function ovOpenUp(inner) { const d = inner.closest(".ovverk"); if (d) d.open = true; }

// rumspanelen: tända lampor först när panelen öppnas; ordningen ligger sedan still så att knapparna inte hoppar under fingret
export function lampOrder(k, g) {
  const o = k._lampWord;
  if (!o || o.id !== g.id || o.n !== g.light.length) k._lampWord = { id: g.id, n: g.light.length, l: [...g.light].sort((a, b) => k._on(b) - k._on(a)) };
  return k._lampWord.l;
}
