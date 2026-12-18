



const V = new URL(import.meta.url).search;
const SOURCE = import(new URL("../datasource.js" + V, import.meta.url).href);

const time = (t) => {
  const d = new Date(t), now = new Date(), yesterday = new Date(now.getTime() - 86400e3);
  const kl = d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return `i dag ${kl}`;
  if (d.toDateString() === yesterday.toDateString()) return `yesterday ${kl}`;
  return `${d.toLocaleDateString(globalThis.sgLoc || "sv-SE", { day: "numeric", month: "short" })} ${kl}`;
};
const since = (t) => { const d = Math.floor((Date.now() - t) / 86400e3); return d < 1 ? "i dag" : d === 1 ? "yesterday" : `for ${d} dagar sedan`; };
const count = (n, en, several) => `${n} ${n === 1 ? en : several}`;


export function changedNames(desc, nameOf, max = 12) {
  const all = ((desc && desc.poster) || []).map(nameOf), more = all.length - max;
  return all.length ? `It applies to: ${all.slice(0, max).join(", ")}${more > 0 ? ` and ${more} to` : ""}.` : "";
}

export async function show(card, button, { openUpDialog, PART_NAME }) {
  if (!card.isAdmin()) { card._message("Only an admin can undo changes."); setTimeout(() => card._message(""), 3000); return; }
  const L = await SOURCE, esc = card._twinHelp().esc, source = await card._source(), meta = { display: card.displayName() };
  const st = (card._hass && card._hass.states) || {};
  const entryName = (p) => { const s = st[p], n = s && s.attributes && s.attributes.friendly_name; return n ? String(n) : String(p).replace(/^(trad|foremal|lamp|ent|zb|fm|vaxt|nat):/, ""); };
  const partName = (k) => PART_NAME[k] || L.KEYS[k]?.nameLabel || k;
  const dlg = openUpDialog(card, button, "Undo changes");
  let notice = "";
  for (;;) {
    dlg.content(`<p class="sam">Fetching the changes …</p>`, []);
    let v;
    try { v = await L.readPoints(source); }
    catch (e) { await dlg.content(`<p class="tvfel">The changes could not be fetched (${esc(e.message || "the source does not respond")}). No changes were made.</p>`, [["close", "Close"]]); return; }
    let h = notice ? `<p class="sam" role="status"><strong>${esc(notice)}</strong></p>` : "";
    h += `<p class="sam">Every change to the house is saved as a point (the ${L.MAX_POINTS} latest, from all screens). Restore goes back to the state before the change and becomes a point itself, so you can undo that too.</p>`;
    if (!v.points.length) h += `<p class="sam">No changes saved yet.</p>`;
    else h += `<h3 class="tvh3">Latest changes</h3><ul class="tvpunkter">${v.points.map((p) => {
      const b = p.desc || {}, parts = [b.edited && count(b.edited, "changed", "changed"), b.freshOnes && count(b.freshOnes, "ny", "nya"), b.gone && count(b.gone, "borttagen", "borttagna")].filter(Boolean);
      const which = (b.poster || []).slice(0, 3).map(entryName).join(", ");
      const what = p.parts ? `${p.parts.map((d) => partName(d.keyName)).join(", ")}${p.reason ? ` – ${p.reason}` : ""}`
        : `${partName(p.keyName)}: ${parts.join(", ") || "changed"}${which ? ` (${which}${(b.poster || []).length > 3 ? " …" : ""})` : ""}${p.reason ? ` – ${p.reason}` : ""}`;
      const can = p.before !== null && p.before !== undefined;
      return `<li><span><span class="tvtid">${esc(time(p.t))} · ${esc(p.display)}</span><br>${esc(what)}</span>${can ? `<button type="button" data-tv="p:${esc(p.id)}" aria-label="Restore ${esc(p.parts ? `${p.parts.length} delar` : partName(p.keyName))} more before ${esc(time(p.t))}">Restore</button>` : `<span class="sam">too large to restore</span>`}</li>`;
    }).join("")}</ul>`;
    if (v.basket.length) h += `<h3 class="tvh3">Papperskorgen (${L.BASKET_MS / 86400e3} dagar)</h3><ul class="tvpunkter">${v.basket.slice(0, 30).map((x) =>
      `<li><span><span class="tvtid">${esc(entryName(x.entry))}</span><br>${esc(partName(x.keyName))} · borttagen ${esc(since(x.t))} on ${esc(x.display)}</span><button type="button" data-tv="k:${esc(x.id)}" aria-label="Put back ${esc(entryName(x.entry))}">Put back</button></li>`).join("")}</ul>`;
    const choice = await dlg.content(h, [["close", "Close"]]);
    if (!choice || choice === "close") return;
    notice = "";
    if (choice.startsWith("p:")) {
      const p = v.points.find((x) => x.id === choice.slice(2)); if (!p) continue;
      const b = p.desc || {}, n = (b.edited || 0) + (b.freshOnes || 0) + (b.gone || 0), whatName = p.parts ? p.parts.map((d) => partName(d.keyName)).join(", ") : partName(p.keyName);
      const ok = await dlg.content(`<p class="sam">Restore <strong>${esc(whatName)}</strong> to the state before ${esc(time(p.t))} (changed on ${esc(p.display)})?</p>`
        + (changedNames(b, entryName) ? `<p class="sam">${esc(changedNames(b, entryName))}</p>` : "")
        + `<p class="sam">${n ? `${count(n, "post", "poster")} goes back. ` : ""}Changes to the same part made after it also disappear, but everything is saved as a new point.</p>`, [["cancel", "Cancel"], ["read", "Restore"]]);
      if (ok !== "read") continue;
      dlg.content(`<p class="sam">Restoring …</p>`, []);
      try { await L.restorePoint(source, p, meta); await rebuild(card); notice = `${whatName} is restored to before ${time(p.t)}.`; }
      catch (e) { notice = `Could not restore: ${e.message || "unknown error"}. Nothing has been changed.`; }
    } else if (choice.startsWith("k:")) {
      dlg.content(`<p class="sam">Putting back …</p>`, []);
      try { const x = v.basket.find((y) => y.id === choice.slice(2)); await L.restoreBasket(source, choice.slice(2), meta); await rebuild(card); notice = `${x ? entryName(x.entry) : "Mail"} is back.`; }
      catch (e) { notice = `Could not put back: ${e.message || "unknown error"}.`; }
    }
  }
}
async function rebuild(card) { try { await card._twinRebuild(); } catch (e) { console.error("sg-hus-3d: rebuild after restore", e); } }
