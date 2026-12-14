// Ångra ändringar (F1, NP-2.5a, F-U1): återställningspunkterna och papperskorgen i sg_aterstallning (datakalla.js), bara admin.
// Öppnas från "Ångra ändringar…" bland verktygen (samma knapprad som tvillingfilen, även under Inställningar → Fil).
// Dialogen är tvillingfilens (tvilling.js oppnaDialog): rubriken får fokus, Esc stänger, Tab stannar i dialogen.
// En punkt säger vad som ändrades och på vilken skärm; Återställ = läget före ändringen och blir själv en punkt (går att ångra).
const V = new URL(import.meta.url).search;
const KALLA = import(new URL("../datakalla.js" + V, import.meta.url).href);

const tid = (t) => {
  const d = new Date(t), nu = new Date(), igar = new Date(nu.getTime() - 86400e3);
  const kl = d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === nu.toDateString()) return `i dag ${kl}`;
  if (d.toDateString() === igar.toDateString()) return `i går ${kl}`;
  return `${d.toLocaleDateString("sv-SE", { day: "numeric", month: "short" })} ${kl}`;
};
const sedan = (t) => { const d = Math.floor((Date.now() - t) / 86400e3); return d < 1 ? "i dag" : d === 1 ? "i går" : `för ${d} dagar sedan`; };
const antal = (n, en, flera) => `${n} ${n === 1 ? en : flera}`;

export async function visa(kort, knapp, { oppnaDialog, DELNAMN }) {
  if (!kort.arAdmin()) { kort._meddelande("Bara admin kan ångra ändringar."); setTimeout(() => kort._meddelande(""), 3000); return; }
  const L = await KALLA, esc = kort._tvillingHjalp().esc, kalla = await kort._kalla(), meta = { skarm: kort.skarmNamn() };
  const st = (kort._hass && kort._hass.states) || {};
  const postNamn = (p) => { const s = st[p], n = s && s.attributes && s.attributes.friendly_name; return n ? String(n) : String(p).replace(/^(trad|foremal|lamp|ent|zb|fm|vaxt|nat):/, ""); };
  const delNamn = (k) => DELNAMN[k] || L.NYCKLAR[k]?.namn || k;
  const dlg = oppnaDialog(kort, knapp, "Ångra ändringar");
  let besked = "";
  for (;;) {
    dlg.innehall(`<p class="sam">Hämtar ändringarna …</p>`, []);
    let v;
    try { v = await L.lasPunkter(kalla); }
    catch (e) { await dlg.innehall(`<p class="tvfel">Ändringarna gick inte att hämta (${esc(e.message || "källan svarar inte")}). Inget har ändrats.</p>`, [["stang", "Stäng"]]); return; }
    let h = besked ? `<p class="sam" role="status"><strong>${esc(besked)}</strong></p>` : "";
    h += `<p class="sam">Varje ändring av huset sparas som en punkt (de ${L.MAX_PUNKTER} senaste, från alla skärmar). Återställ går tillbaka till läget före ändringen och blir själv en punkt, så att du kan ångra det också.</p>`;
    if (!v.punkter.length) h += `<p class="sam">Inga ändringar sparade än.</p>`;
    else h += `<h3 class="tvh3">Senaste ändringarna</h3><ul class="tvpunkter">${v.punkter.map((p) => {
      const b = p.beskr || {}, delar = [b.andrade && antal(b.andrade, "ändrad", "ändrade"), b.nya && antal(b.nya, "ny", "nya"), b.borta && antal(b.borta, "borttagen", "borttagna")].filter(Boolean);
      const vilka = (b.poster || []).slice(0, 3).map(postNamn).join(", ");
      const vad = p.delar ? `${p.delar.map((d) => delNamn(d.nyckel)).join(", ")}${p.orsak ? ` – ${p.orsak}` : ""}`
        : `${delNamn(p.nyckel)}: ${delar.join(", ") || "ändrad"}${vilka ? ` (${vilka}${(b.poster || []).length > 3 ? " …" : ""})` : ""}${p.orsak ? ` – ${p.orsak}` : ""}`;
      const kan = p.fore !== null && p.fore !== undefined;
      return `<li><span><span class="tvtid">${esc(tid(p.t))} · ${esc(p.skarm)}</span><br>${esc(vad)}</span>${kan ? `<button type="button" data-tv="p:${esc(p.id)}" aria-label="Återställ ${esc(p.delar ? `${p.delar.length} delar` : delNamn(p.nyckel))} till före ${esc(tid(p.t))}">Återställ</button>` : `<span class="sam">för stor att återställa</span>`}</li>`;
    }).join("")}</ul>`;
    if (v.korg.length) h += `<h3 class="tvh3">Papperskorgen (${L.KORG_MS / 86400e3} dagar)</h3><ul class="tvpunkter">${v.korg.slice(0, 30).map((x) =>
      `<li><span><span class="tvtid">${esc(postNamn(x.post))}</span><br>${esc(delNamn(x.nyckel))} · borttagen ${esc(sedan(x.t))} på ${esc(x.skarm)}</span><button type="button" data-tv="k:${esc(x.id)}" aria-label="Lägg tillbaka ${esc(postNamn(x.post))}">Lägg tillbaka</button></li>`).join("")}</ul>`;
    const val = await dlg.innehall(h, [["stang", "Stäng"]]);
    if (!val || val === "stang") return;
    besked = "";
    if (val.startsWith("p:")) {
      const p = v.punkter.find((x) => x.id === val.slice(2)); if (!p) continue;
      const b = p.beskr || {}, n = (b.andrade || 0) + (b.nya || 0) + (b.borta || 0), vadNamn = p.delar ? p.delar.map((d) => delNamn(d.nyckel)).join(", ") : delNamn(p.nyckel);
      const ok = await dlg.innehall(`<p class="sam">Återställ <strong>${esc(vadNamn)}</strong> till läget före ${esc(tid(p.t))} (ändrat på ${esc(p.skarm)})?</p>`
        + `<p class="sam">${n ? `${antal(n, "post", "poster")} går tillbaka. ` : ""}Ändringar av samma del som gjorts efter det försvinner också, men allt sparas som en ny punkt.</p>`, [["avbryt", "Avbryt"], ["las", "Återställ"]]);
      if (ok !== "las") continue;
      dlg.innehall(`<p class="sam">Återställer …</p>`, []);
      try { await L.aterstallPunkt(kalla, p, meta); await ombygg(kort); besked = `${vadNamn} är återställt till före ${tid(p.t)}.`; }
      catch (e) { besked = `Kunde inte återställa: ${e.message || "okänt fel"}. Inget har ändrats.`; }
    } else if (val.startsWith("k:")) {
      dlg.innehall(`<p class="sam">Lägger tillbaka …</p>`, []);
      try { const x = v.korg.find((y) => y.id === val.slice(2)); await L.aterstallKorg(kalla, val.slice(2), meta); await ombygg(kort); besked = `${x ? postNamn(x.post) : "Posten"} är tillbaka.`; }
      catch (e) { besked = `Kunde inte lägga tillbaka: ${e.message || "okänt fel"}.`; }
    }
  }
}
async function ombygg(kort) { try { await kort._tvillingOmbygg(); } catch (e) { console.error("sg-hus-3d: ombyggnad efter återställning", e); } }
