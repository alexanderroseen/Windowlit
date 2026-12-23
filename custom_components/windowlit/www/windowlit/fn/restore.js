



import { FM_ID, furnitureMeasure } from "./kit.js";
import { t as tr } from "./lang.js";
const V = new URL(import.meta.url).search;
const SOURCE = import(new URL("../datasource.js" + V, import.meta.url).href);

const time = (t) => {
  const d = new Date(t), now = new Date(), yesterday = new Date(now.getTime() - 86400e3);
  const kl = d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return `today ${kl}`;
  if (d.toDateString() === yesterday.toDateString()) return `yesterday ${kl}`;
  return `${d.toLocaleDateString(globalThis.sgLoc || "sv-SE", { day: "numeric", month: "short" })} ${kl}`;
};
const since = (t) => { const d = Math.floor((Date.now() - t) / 86400e3); return d < 1 ? "today" : d === 1 ? "yesterday" : `${d} days ago`; };
const count = (n, en, several) => `${n} ${n === 1 ? en : several}`;


const num = Number.isFinite, flat = (v) => (Array.isArray(v) && num(v[0]) && num(v[1]) ? [v[0], null, v[1]] : null);
// How each kind of place is saved, as [x, height or null, z] in metres.
const PLACE = {
  sg_lampor_pos: flat, sg_utelampor_pos: flat, sg_enheter_pos: flat, sg_vaxt_pos: flat,
  sg_zigbee_pos: (v, k) => (flat(v) && k._zbToM ? flat(k._zbToM(v)) : null),
  sg_nat_pos: (v) => (Array.isArray(v) && v.length > 2 && v.slice(0, 3).every(num) ? v.slice(0, 3) : null),
  sg_foremal: (v) => (v && !v.hidden && num(v.x) && num(v.z) ? [v.x, num(v.y) ? v.y : null, v.z] : null),
  sg_kameror: (v) => flat(v && v.modeKey),
};
/** Where a thing stands when no place is saved for it, or null when that is not known here. */
function home(k, key, id) {
  if (key === "sg_vaxt_pos") return flat((((k._alwaysReg && k._alwaysReg.plants) || []).find((v) => v.id === id) || {}).guess);
  if (key === "sg_foremal") { const m = !FM_ID.test(id) && k._data && furnitureMeasure(k._data, id); return m ? [m.x, m.y, m.z] : null; }
  const L = key === "sg_lampor_pos" && k._lampM && k._lampM.get(id); return L && L.c0 && !L.fresh && !L.outdoor ? [L.c0.x, L.c0.y, L.c0.z] : null;
}
/** What a restore moves: [{ key, id, what, from, to, distance }], the longest move first. from and to are [x, height or null, z] in metres.
 *  what: moved, turned, home (to its original place, distance unknown), away (it was added since) or back (it was removed or hidden since). */
export function restoredMoves(card, key, now, before) {
  const read = PLACE[key], out = []; if (!read) return out;
  const all = (v) => (key === "sg_kameror" ? v && v.cameras : v) || {}, A = all(now), B = all(before), added = (id) => key === "sg_foremal" && FM_ID.test(id);
  for (const id of new Set([...Object.keys(A), ...Object.keys(B)])) {
    if (id.startsWith("_") || JSON.stringify(A[id]) === JSON.stringify(B[id])) continue;
    const gone = (v) => !!(v && v.hidden), add = (what, from, to, distance = null) => out.push({ key, id, what, from, to, distance });
    if (added(id) ? !(id in A) || gone(A[id]) : gone(A[id])) { if (!gone(B[id])) add("back", null, read(B[id], card) || home(card, key, id)); continue; }
    if (added(id) ? !(id in B) || gone(B[id]) : gone(B[id])) { add("away", read(A[id], card) || home(card, key, id), null); continue; }
    const from = read(A[id], card) || home(card, key, id), to = read(B[id], card) || home(card, key, id);
    if (!from || !to) { if (from || to) add("home", from, to); continue; }
    const up = num(from[1]) && num(to[1]) ? to[1] - from[1] : 0, distance = Math.round(Math.hypot(to[0] - from[0], up, to[2] - from[2]) * 100) / 100;
    if (distance >= 0.01) add("moved", from, to, distance);
    else if (key === "sg_foremal" && ((A[id] || {}).aimDir || 0) !== ((B[id] || {}).aimDir || 0)) add("turned", from, to, 0);
  }
  return out.sort((a, b) => (b.distance || 0) - (a.distance || 0));
}
export function moveText(h, m) {
  if (m.what === "moved") return m.distance < 1 ? tr(h, "moves {n} cm", { n: Math.round(m.distance * 100) }) : tr(h, "moves {n} m", { n: m.distance.toFixed(1) });
  return tr(h, { turned: "turns", home: "goes back to its original place", away: "goes away", back: "comes back" }[m.what]);
}

export function changedNames(desc, nameOf, max = 12) {
  const all = ((desc && desc.poster) || []).map(nameOf), more = all.length - max;
  return all.length ? `It applies to: ${all.slice(0, max).join(", ")}${more > 0 ? ` and ${more} to` : ""}.` : "";
}

const MAX_LIST = 30;
export async function show(card, button, { openUpDialog, PART_NAME }) {
  if (!card.isAdmin()) { card._message("Only an admin can undo changes."); setTimeout(() => card._message(""), 3000); return; }
  const L = await SOURCE, esc = card._twinHelp().esc, source = await card._source(), meta = { display: card.displayName() };
  const st = (card._hass && card._hass.states) || {};
  const entryName = (p) => { const s = st[p], n = s && s.attributes && s.attributes.friendly_name; return n ? String(n) : String(p).replace(/^(trad|foremal|lamp|ent|zb|fm|vaxt|nat):/, ""); };
  const moveName = (m) => {
    const [id, n] = m.id.split("#"), own = m.key === "sg_foremal" && ((card._fmStorage || {})[id] || {}).nameLabel, plant = m.key === "sg_vaxt_pos" && ((card._alwaysReg && card._alwaysReg.plants) || []).find((v) => v.id === id);
    return own || (plant && (plant.nameLabel || plant.type)) || (m.key === "sg_foremal" && card._itemsName && card._itemsName(id)) || entryName(id) + (n ? " " + n : "");
  };
  // The picture can light these up: the event carries the list while the question is open, and an empty list when it is answered.
  const preview = (moves) => card.dispatchEvent(new CustomEvent("sg-restore-preview", { detail: { moves } }));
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
      return `<li><span><span class="tvtid">${esc(time(p.t))} · ${esc(p.display)}</span><br>${esc(what)}</span>${can ? `<button type="button" data-tv="p:${esc(p.id)}" aria-label="Restore ${esc(p.parts ? `${p.parts.length} parts` : partName(p.keyName))} more before ${esc(time(p.t))}">Restore</button>` : `<span class="sam">too large to restore</span>`}</li>`;
    }).join("")}</ul>`;
    if (v.basket.length) h += `<h3 class="tvh3">Recycle bin (${L.BASKET_MS / 86400e3} days)</h3><ul class="tvpunkter">${v.basket.slice(0, 30).map((x) =>
      `<li><span><span class="tvtid">${esc(entryName(x.entry))}</span><br>${esc(partName(x.keyName))} · removed ${esc(since(x.t))} on ${esc(x.display)}</span><button type="button" data-tv="k:${esc(x.id)}" aria-label="Put back ${esc(entryName(x.entry))}">Put back</button></li>`).join("")}</ul>`;
    const choice = await dlg.content(h, [["close", "Close"]]);
    if (!choice || choice === "close") return;
    notice = "";
    if (choice.startsWith("p:")) {
      const p = v.points.find((x) => x.id === choice.slice(2)); if (!p) continue;
      const b = p.desc || {}, n = (b.edited || 0) + (b.freshOnes || 0) + (b.gone || 0), whatName = p.parts ? p.parts.map((d) => partName(d.keyName)).join(", ") : partName(p.keyName);
      let moves = [], unread = false;
      try { for (const d of p.parts || [p]) moves.push(...restoredMoves(card, d.keyName, await source.readOut(d.keyName), d.before)); } catch (e) { moves = []; unread = true; }
      moves = moves.sort((a, c) => (c.distance || 0) - (a.distance || 0)).map((m) => ({ ...m, name: moveName(m) }));
      const more = moves.length - MAX_LIST, rest = (b.poster || []).filter((id) => !moves.some((m) => m.id === id)).map(entryName).join(", "), names = !moves.length ? changedNames(b, entryName) : rest ? tr(card._hass, "Also changes: {a}.", { a: rest }) : "";
      const list = (moves.length ? `<h3 class="tvh3">${esc(tr(card._hass, "What moves"))}</h3><ul class="tvpunkter">${moves.slice(0, MAX_LIST).map((m) => `<li><span>${esc(m.name)}</span><span>${esc(moveText(card._hass, m))}</span></li>`).join("")}</ul>${more > 0 ? `<p class="sam">${esc(tr(card._hass, "and {n} more", { n: more }))}</p>` : ""}` : "")
        + (unread ? `<p class="sam">${esc(tr(card._hass, "The places now could not be compared with the places before."))}</p>` : "");
      preview(moves);
      const ok = await dlg.content(`<p class="sam">Restore <strong>${esc(whatName)}</strong> to the state before ${esc(time(p.t))} (changed on ${esc(p.display)})?</p>`
        + (names ? `<p class="sam">${esc(names)}</p>` : "") + list
        + `<p class="sam">${n ? `${count(n, "post", "poster")} goes back. ` : ""}Changes to the same part made after it also disappear, but everything is saved as a new point.</p>`, [["cancel", "Cancel"], ["read", "Restore"]]);
      preview([]);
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
