// Ångra ändringar (F1, NP-2.5a, F-U1): återställningspunkterna och papperskorgen i sg_aterstallning (datakalla.js), bara admin.
// Öppnas från "Ångra ändringar…" bland verktygen (samma knapprad som tvillingfilen, även under Inställningar → Fil).
// Dialogen är tvillingfilens (tvilling.js oppnaDialog): rubriken får fokus, Esc stänger, Tab stannar i dialogen.
// En punkt säger vad som ändrades och på vilken skärm; Återställ = läget före ändringen och blir själv en punkt (går att ångra).
const V = new URL(import.meta.url).search;
const SOURCE = import(new URL("../datakalla.js" + V, import.meta.url).href);

const time = (t) => {
  const d = new Date(t), now = new Date(), yesterday = new Date(now.getTime() - 86400e3);
  const kl = d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return `i dag ${kl}`;
  if (d.toDateString() === yesterday.toDateString()) return `i går ${kl}`;
  return `${d.toLocaleDateString(globalThis.sgLoc || "sv-SE", { day: "numeric", month: "short" })} ${kl}`;
};
const since = (t) => { const d = Math.floor((Date.now() - t) / 86400e3); return d < 1 ? "i dag" : d === 1 ? "i går" : `för ${d} dagar sedan`; };
const count = (n, en, several) => `${n} ${n === 1 ? en : several}`;

/** F1-I2: namnen på det en återställning ändrar, före man trycker (högst 12, sedan "och N till") */
export function changedNames(desc, nameOf, max = 12) {
  const all = ((desc && desc.poster) || []).map(nameOf), more = all.length - max;
  return all.length ? `Det gäller: ${all.slice(0, max).join(", ")}${more > 0 ? ` och ${more} till` : ""}.` : "";
}

export async function show(card, button, { openUpDialog, PART_NAME }) {
  if (!card.isAdmin()) { card._message("Bara admin kan ångra ändringar."); setTimeout(() => card._message(""), 3000); return; }
  const L = await SOURCE, esc = card._twinHelp().esc, source = await card._source(), meta = { display: card.displayName() };
  const st = (card._hass && card._hass.states) || {};
  const entryName = (p) => { const s = st[p], n = s && s.attributes && s.attributes.friendly_name; return n ? String(n) : String(p).replace(/^(trad|foremal|lamp|ent|zb|fm|vaxt|nat):/, ""); };
  const partName = (k) => PART_NAME[k] || L.KEYS[k]?.nameLabel || k;
  const dlg = openUpDialog(card, button, "Ångra ändringar");
  let notice = "";
  for (;;) {
    dlg.content(`<p class="sam">Hämtar ändringarna …</p>`, []);
    let v;
    try { v = await L.readPoints(source); }
    catch (e) { await dlg.content(`<p class="tvfel">Ändringarna gick inte att hämta (${esc(e.message || "källan svarar inte")}). Inget har ändrats.</p>`, [["close", "Stäng"]]); return; }
    let h = notice ? `<p class="sam" role="status"><strong>${esc(notice)}</strong></p>` : "";
    h += `<p class="sam">Varje ändring av huset sparas som en punkt (de ${L.MAX_POINTS} senaste, från alla skärmar). Återställ går tillbaka till läget före ändringen och blir själv en punkt, så att du kan ångra det också.</p>`;
    if (!v.points.length) h += `<p class="sam">Inga ändringar sparade än.</p>`;
    else h += `<h3 class="tvh3">Senaste ändringarna</h3><ul class="tvpunkter">${v.points.map((p) => {
      const b = p.desc || {}, parts = [b.edited && count(b.edited, "ändrad", "ändrade"), b.freshOnes && count(b.freshOnes, "ny", "nya"), b.gone && count(b.gone, "borttagen", "borttagna")].filter(Boolean);
      const which = (b.poster || []).slice(0, 3).map(entryName).join(", ");
      const what = p.parts ? `${p.parts.map((d) => partName(d.keyName)).join(", ")}${p.reason ? ` – ${p.reason}` : ""}`
        : `${partName(p.keyName)}: ${parts.join(", ") || "ändrad"}${which ? ` (${which}${(b.poster || []).length > 3 ? " …" : ""})` : ""}${p.reason ? ` – ${p.reason}` : ""}`;
      const can = p.before !== null && p.before !== undefined;
      return `<li><span><span class="tvtid">${esc(time(p.t))} · ${esc(p.display)}</span><br>${esc(what)}</span>${can ? `<button type="button" data-tv="p:${esc(p.id)}" aria-label="Återställ ${esc(p.parts ? `${p.parts.length} delar` : partName(p.keyName))} till före ${esc(time(p.t))}">Återställ</button>` : `<span class="sam">för stor att återställa</span>`}</li>`;
    }).join("")}</ul>`;
    if (v.basket.length) h += `<h3 class="tvh3">Papperskorgen (${L.BASKET_MS / 86400e3} dagar)</h3><ul class="tvpunkter">${v.basket.slice(0, 30).map((x) =>
      `<li><span><span class="tvtid">${esc(entryName(x.entry))}</span><br>${esc(partName(x.keyName))} · borttagen ${esc(since(x.t))} på ${esc(x.display)}</span><button type="button" data-tv="k:${esc(x.id)}" aria-label="Lägg tillbaka ${esc(entryName(x.entry))}">Lägg tillbaka</button></li>`).join("")}</ul>`;
    const choice = await dlg.content(h, [["close", "Stäng"]]);
    if (!choice || choice === "close") return;
    notice = "";
    if (choice.startsWith("p:")) {
      const p = v.points.find((x) => x.id === choice.slice(2)); if (!p) continue;
      const b = p.desc || {}, n = (b.edited || 0) + (b.freshOnes || 0) + (b.gone || 0), whatName = p.parts ? p.parts.map((d) => partName(d.keyName)).join(", ") : partName(p.keyName);
      const ok = await dlg.content(`<p class="sam">Återställ <strong>${esc(whatName)}</strong> till läget före ${esc(time(p.t))} (ändrat på ${esc(p.display)})?</p>`
        + (changedNames(b, entryName) ? `<p class="sam">${esc(changedNames(b, entryName))}</p>` : "")
        + `<p class="sam">${n ? `${count(n, "post", "poster")} går tillbaka. ` : ""}Ändringar av samma del som gjorts efter det försvinner också, men allt sparas som en ny punkt.</p>`, [["cancel", "Avbryt"], ["read", "Återställ"]]);
      if (ok !== "read") continue;
      dlg.content(`<p class="sam">Återställer …</p>`, []);
      try { await L.restorePoint(source, p, meta); await rebuild(card); notice = `${whatName} är återställt till före ${time(p.t)}.`; }
      catch (e) { notice = `Kunde inte återställa: ${e.message || "okänt fel"}. Inget har ändrats.`; }
    } else if (choice.startsWith("k:")) {
      dlg.content(`<p class="sam">Lägger tillbaka …</p>`, []);
      try { const x = v.basket.find((y) => y.id === choice.slice(2)); await L.restoreBasket(source, choice.slice(2), meta); await rebuild(card); notice = `${x ? entryName(x.entry) : "Posten"} är tillbaka.`; }
      catch (e) { notice = `Kunde inte lägga tillbaka: ${e.message || "okänt fel"}.`; }
    }
  }
}
async function rebuild(card) { try { await card._twinRebuild(); } catch (e) { console.error("sg-hus-3d: ombyggnad efter återställning", e); } }
