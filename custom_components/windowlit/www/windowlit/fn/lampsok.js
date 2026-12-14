// LM-4: sök en lampmodell på tillverkare, namn eller modellnummer (Govee och det Zigbee2MQTT stödjer). Används av Inred (fn/foremal.js) och
// av formvalet i Placera → Lampor (fn/lampor3d.js). Listan (lampkatalog.json) hämtas först när sökrutan visas. Inget skickas ut ur huset.
// Den som visar rutan lyssnar själv på knapparna data-lmnr (modellnumret) och ritar resten.
import { esc } from "../oversikt.js";
import { FAMILJER, MODELLER, katalogPoster, laddaKatalog } from "./lampmodeller.js";
import { NIVAER, giltigtNr, miniatyr } from "./lampbygge.js";

const SIDA = 24;
const CSS = `.lsok{margin:0 0 8px}.lsok input[type=search]{display:block;width:100%;max-width:30em;min-height:44px;box-sizing:border-box;margin:4px 0 6px;padding:0 10px;border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);border:1px solid var(--sg-kant);font:inherit;color-scheme:var(--sg-schema)}
  .lsok input:focus-visible,.lsok button:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .lsok ul{list-style:none;margin:0;padding:0;display:grid;gap:6px;grid-template-columns:repeat(auto-fill,minmax(min(100%,17em),1fr))}
  .lsok li button{display:flex;align-items:center;gap:10px;width:100%;min-height:60px;box-sizing:border-box;padding:6px 10px;text-align:left;font:inherit;color:var(--sg-text);background:rgba(255,255,255,.06);border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r);cursor:pointer}
  .lsok li img{flex:none;border:1px solid transparent;border-radius:4px}.lsok li .lgiss img{border:1px dashed #b9c3dc}.lsok li strong{font-weight:600;color:var(--sg-text)}.lsok li b,.lsok li small{display:block;overflow-wrap:anywhere}.lsok li span{min-width:0}.lsok li small{font-size:.875em;color:#d6def5}
  .lsok .lfler{min-height:44px;margin-top:6px;padding:0 12px;font:inherit;color:var(--sg-text);background:rgba(255,255,255,.06);border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r);cursor:pointer}
  button.lmbild{display:inline-flex;align-items:center;gap:8px;text-align:left}`;
export function sokStil(rot) { if (rot.querySelector("style.lsokstil")) return; const s = document.createElement("style"); s.className = "lsokstil"; s.textContent = CSS; rot.appendChild(s); }
export const formBild = (fam, nr, b = 56) => { const u = miniatyr(fam, nr); return u ? `<img src="${u}" alt="" width="${b}" height="${Math.round(b * 0.75)}">` : ""; };

// ---------- sökningen ----------
const rent = (t) => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""), tatt = (t) => rent(t).replace(/[^a-z0-9]/g, "");
let INDEX = null, indexKat = null;
function index() {
  const K = katalogPoster(); if (INDEX && indexKat === K) return INDEX;
  const ut = [], egna = new Set(), lika = new Map();
  for (const r of MODELLER) { for (const n of r.nr) egna.add(n.toUpperCase()); ut.push({ nr: r.nr, namn: r.namn.startsWith(r.tillv) ? r.namn : `${r.tillv} ${r.namn}`, fam: r.fam, niva: "kand", len: r.len, seg: r.seg, egen: true }); }
  for (const [nr, [fam, kalla, namn, len, kropp, antal]] of Object.entries(K || {})) {   // format 2 (LM-5): kropp = variant, antal = lampor i slingan
    if (nr.toUpperCase().split(/\s*\/\s*/).some((n) => egna.has(n)) || !FAMILJER[fam] || !giltigtNr(nr)) continue;
    const seg = Number.isInteger(antal) && antal > 0 && FAMILJER[fam].seg ? Math.min(antal, 500) : undefined;
    const k = [fam, kalla, namn, len, kropp || "", seg || ""].join("|"), f = lika.get(k); if (f) { f.nr.push(nr); continue; }   // samma lampa under flera nummer = en rad
    const p = { nr: [nr], namn, fam, kalla, niva: kalla === "g?" ? "gissning" : kalla === "gs" ? "serie" : "kand", len: Number.isFinite(len) ? len : undefined, seg }; lika.set(k, p); ut.push(p);
  }
  for (const p of ut) { p.s = rent(`${p.namn} ${p.nr.join(" ")} ${FAMILJER[p.fam].namn}`); p.t = p.nr.map(tatt); }
  INDEX = ut; indexKat = K; return ut;
}
// alla ord ska finnas; modellnumret går före namnet. -> [{ nr, namn, fam, niva, len, seg, fler }]
export function sokModell(text) {
  const ord = rent(text).split(/\s+/).filter(Boolean), q = tatt(text); if (q.length < 2) return [];
  const ut = [];
  for (const p of index()) {
    let i = p.t.indexOf(q), v = 0;
    if (i < 0) { i = p.t.findIndex((t) => t.startsWith(q)); v = 1; }
    if (i < 0 && q.length > 2) { i = p.t.findIndex((t) => t.includes(q)); v = 2; }
    if (i < 0) { if (!ord.every((o) => p.s.includes(o))) continue; v = 3; i = Math.max(0, p.nr.findIndex((n) => ord.some((o) => o.length > 2 && rent(n).includes(o)))); }
    ut.push({ v, e: p.egen ? 0 : 1, nr: p.nr[i], namn: p.namn, fam: p.fam, niva: p.niva, len: p.len, seg: p.seg, fler: p.nr.length - 1 });
  }
  return ut.sort((a, b) => a.v - b.v || a.e - b.e || (a.niva === "gissning") - (b.niva === "gissning") || a.namn.localeCompare(b.namn, "sv") || (a.nr < b.nr ? -1 : 1));
}
export function hittaModell(nr) { const s = String(nr).toUpperCase(), p = index().find((q) => q.nr.some((n) => n.toUpperCase() === s)); return p ? { nr: p.nr.find((n) => n.toUpperCase() === s), namn: p.namn, fam: p.fam, niva: p.niva, len: p.len, seg: p.seg } : null; }

// ---------- rutan (N15-25a2: samma ruta för lampmodeller och för lampor i Home Assistant) ----------
const ruta = (text, typ, aria, etikett, ph) => `<div class="lsok" role="search" aria-label="${aria}"><label>${etikett}<input type="search" data-lsok="${typ}" maxlength="60" value="${esc(text)}" placeholder="${ph}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></label><p role="status" class="lstat"></p><ul></ul><div class="lmer"></div></div>`;
export const sokHtml = (text = "") => ruta(text, "m", "Sök lampmodell", "Tillverkare, namn eller modellnummer", "t.ex. H7038 eller Ikea GU10");
export const entSokHtml = (text = "") => ruta(text, "e", "Sök lampa i Home Assistant", "Sök lampa i Home Assistant", "t.ex. taklampa eller light.kok");
const tal = (v) => String(Math.round(v * 100) / 100).replace(".", ",");
const rad = (p) => {
  const F = FAMILJER[p.fam], len = F.linje && (p.len || F.len), seg = F.seg && (p.seg || null);
  const fakta = [F.namn, len && p.len ? `${tal(len)} m` : "", seg ? `${seg} ${seg === 1 ? "lampa" : "lampor"}` : ""].filter(Boolean).join(", ");
  const osaker = p.niva === "serie" || p.niva === "gissning";   // LM-5: gissningen syns i ord (färg och streckad kant bär den aldrig ensamma)
  return `<li><button type="button" data-lmnr="${esc(p.nr)}"${osaker ? ' class="lgiss"' : ""}>${formBild(p.fam, p.nr)}<span><b>${esc(p.namn)}</b><small>${esc(p.nr)}${p.fler ? ` och ${p.fler} nummer till` : ""}</small><small>${esc(fakta)}${osaker ? `. <strong>${esc(NIVAER[p.niva])}</strong>${p.niva === "serie" ? " (gissad ur modellserien)" : ""}` : ""}</small></span></button></li>`;
};
// varifrån formen kommer (lampmodeller.formKalla), samma text i Inred och Placera → Lampor. Länken öppnas bara om användaren trycker
export const kallaHtml = (k) => !k ? "" : `${esc(k.text)}${k.url ? ` <a class="lkalla" href="${esc(k.url)}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline;display:inline-block;padding:12px 2px;margin:-12px 0">${k.sok ? "Sök modellen hos Govee" : "Visa källan"}<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap"> (öppnas i en ny flik)</span></a>` : ""}`;
// o = { sok, rad, stat, extra, om }; returnerar rita
function koppla(el, o, spara) {
  const inp = el.querySelector("[data-lsok]"), stat = el.querySelector(".lstat"), ul = el.querySelector("ul"), mer = el.querySelector(".lmer");
  let visa = SIDA, t = 0;
  const rita = (fokus) => {
    const q = inp.value.trim(), l = o.sok(q);
    stat.textContent = o.stat(q, l, visa);
    ul.innerHTML = l.slice(0, visa).map(o.rad).join("");
    mer.innerHTML = (l.length > visa ? `<button type="button" class="lfler" data-lfler>Visa fler</button> ` : "") + (o.extra ? o.extra() : "");
    if (fokus) { const b = ul.querySelectorAll("button")[fokus]; if (b) b.focus(); }
  };
  inp.addEventListener("input", () => { spara(inp.value); visa = SIDA; clearTimeout(t); t = setTimeout(() => rita(), 120); });
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); clearTimeout(t); rita(); const b = ul.querySelector("button"); if (b) b.focus(); } });
  mer.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; e.stopPropagation(); if ("lom" in b.dataset) { inp.focus(); o.om(); return rita(); } const fran = visa; visa += SIDA; rita(fran); });
  rita(); return rita;
}
const antal = (l, visa, ord) => `${l.length} ${ord}${l.length > visa ? `, de första ${visa} visas` : ""}.`;
// modellrutan (sokHtml); spara(text) vid ändring
export function sokKoppla(rot, spara) {
  const el = rot.querySelector('[data-lsok="m"]'), lsok = el && el.closest(".lsok"); if (!lsok) return;
  let klar = false; const fel = () => klar && !katalogPoster(), kort = (q) => tatt(q).length < 2;
  const hamta = () => { klar = false; laddaKatalog().then(() => { klar = true; if (lsok.isConnected) rita(); }); };
  const rita = koppla(lsok, { rad, om: hamta, sok: (q) => (kort(q) ? [] : sokModell(q)),
    stat: (q, l, visa) => (kort(q) ? "Skriv minst två tecken." : !klar ? "Hämtar modellistan …" : l.length ? antal(l, visa, l.length === 1 ? "träff" : "träffar") : "Ingen modell hittades. Prova färre ord, eller välj den grundform som liknar mest.")
      + (fel() ? " Hela modellistan kunde inte hämtas, så bara de vanligaste modellerna finns med." : ""),
    extra: () => (fel() ? `<button type="button" class="lfler" data-lom>Försök igen</button>` : "") }, spara);
  hamta();
}
// N15-25a2: lampa i HA, poster = [{ e, namn, grupp }], knappar data-lment
export function entSokKoppla(rot, poster, spara) {
  const el = rot.querySelector('[data-lsok="e"]'); if (!el) return;
  for (const p of poster) p.s = rent(`${p.namn} ${p.e}`);
  koppla(el.closest(".lsok"), {
    sok: (q) => { const ord = rent(q).split(/\s+/).filter(Boolean); return poster.filter((p) => ord.every((o) => p.s.includes(o))); },
    rad: (p) => `<li><button type="button" data-lment="${esc(p.e)}"><span><b>${esc(p.namn)}</b><small>${esc(p.e)}</small><small>${esc(p.grupp)}</small></span></button></li>`,
    stat: (q, l, visa) => (l.length ? antal(l, visa, l.length === 1 ? "lampa" : "lampor") + (q ? "" : " Skriv för att söka.") : q ? "Ingen lampa hittades. Prova färre ord." : "Hittar inga lampor i Home Assistant."),
  }, spara);
}
