



import { FM_ID, furnitureMeasure } from "./kit.js";
import { hhmm, say, shortDate, t as tr, why } from "./lang.js";
import { sameDay } from "./night-hours.js";
const V = new URL(import.meta.url).search;
const SOURCE = import(new URL("../datasource.js" + V, import.meta.url).href);

const time = (t) => {
  const d = new Date(t), now = Date.now();
  const kl = hhmm(null, d);
  if (sameDay(d, now)) return say("today {a}", { a: kl });
  if (sameDay(d, now - 86400e3)) return say("yesterday {a}", { a: kl });
  return `${shortDate(null, +d)} ${kl}`;
};
const since = (t) => { const d = Math.floor((Date.now() - t) / 86400e3); return say(d < 1 ? "today" : d === 1 ? "yesterday" : "{n} days ago", { n: d }); };


const num = Number.isFinite, flat = (v) => (Array.isArray(v) && num(v[0]) && num(v[1]) ? [v[0], null, v[1]] : null);
// The height of a lamp or a device is saved beside its place. On "auto" and "floor" it follows what is under it, and the saved one says nothing.
const high = (v) => { const p = flat(v), e = p && v[2]; if (e && typeof e === "object" && num(e.h) && !/^(auto|floor)$/.test(e.modeKey)) p[1] = e.h; return p; };
// How each kind of place is saved, as [x, height or null, z] in metres.
const PLACE = {
  sg_lampor_pos: high, sg_utelampor_pos: high, sg_enheter_pos: high, sg_vaxt_pos: flat,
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
 *  what: moved, turned (aim: [degrees now, degrees after]), home (one of the places is not known, nor the distance), away (it was added since) or back (it was removed or hidden since). */
export function restoredMoves(card, key, now, before) {
  const read = PLACE[key], out = []; if (!read) return out;
  const all = (v) => (key === "sg_kameror" ? v && v.cameras : v) || {}, A = all(now), B = all(before), added = (id) => key === "sg_foremal" && FM_ID.test(id);
  for (const id of new Set([...Object.keys(A), ...Object.keys(B)])) {
    if (id.startsWith("_") || JSON.stringify(A[id]) === JSON.stringify(B[id])) continue;
    const gone = (v) => !!(v && v.hidden), label = key === "sg_foremal" && ((A[id] || {}).nameLabel || (B[id] || {}).nameLabel);   // what was removed has its name only in the state before
    const add = (what, from, to, distance = null) => out.push({ key, id, ...(label ? { name: label } : {}), what, from, to, distance });
    if (added(id) ? !(id in A) || gone(A[id]) : gone(A[id])) { if (!gone(B[id])) add("back", null, read(B[id], card) || home(card, key, id)); continue; }
    if (added(id) ? !(id in B) || gone(B[id]) : gone(B[id])) { add("away", read(A[id], card) || home(card, key, id), null); continue; }
    const from = read(A[id], card) || home(card, key, id), to = read(B[id], card) || home(card, key, id);
    if (!from || !to) { if (from || to) add("home", from, to); continue; }
    const up = num(from[1]) && num(to[1]) ? to[1] - from[1] : 0, distance = Math.round(Math.hypot(to[0] - from[0], up, to[2] - from[2]) * 100) / 100;
    if (distance >= 0.01) add("moved", from, to, distance);
    else if (key === "sg_foremal" && ((A[id] || {}).aimDir || 0) !== ((B[id] || {}).aimDir || 0)) { add("turned", from, to, 0); out.at(-1).aim = [(A[id] || {}).aimDir || 0, (B[id] || {}).aimDir || 0]; }
  }
  return out.sort((a, b) => (b.distance || 0) - (a.distance || 0));
}
export function moveText(h, m) {
  if (m.what === "moved") return m.distance < 1 ? tr(h, "moves {n} cm", { n: Math.round(m.distance * 100) }) : tr(h, "moves {n} m", { n: m.distance.toFixed(1) });
  return tr(h, { turned: "turns", home: m.to ? "goes to its saved place" : "goes back to its original place", away: "goes away", back: m.fresh ? "is added" : "comes back" }[m.what]);
}
const entryName = (card, p) => { const s = ((card._hass && card._hass.states) || {})[p], n = s && s.attributes && s.attributes.friendly_name; return n ? String(n) : String(p).replace(/^(trad|foremal|lamp|ent|zb|fm|vaxt|nat):/, ""); };
function moveName(card, m) {
  const [id, n] = m.id.split("#"), own = m.key === "sg_foremal" && ((card._fmStorage || {})[id] || {}).nameLabel, plant = m.key === "sg_vaxt_pos" && ((card._alwaysReg && card._alwaysReg.plants) || []).find((v) => v.id === id);
  return own || (plant && (plant.nameLabel || plant.type)) || (m.key === "sg_foremal" && card._itemsName && card._itemsName(id)) || entryName(card, id) + (n ? " " + n : "");
}
/** The moves of several parts together: the longest first, each with the name of its thing. */
export const named = (card, moves) => moves.sort((a, c) => (c.distance || 0) - (a.distance || 0)).map((m) => ({ ...m, name: m.name || moveName(card, m) }));

const MAX_LIST = 30;
/** The list in the question. fn/restore-preview.js makes the rows into buttons when the picture is ready. */
export function moveList(card, moves) {
  const h = card._hass, esc = card._twinHelp().esc, more = moves.length - MAX_LIST; if (!moves.length) return "";
  return `<h3 class="tvh3">${esc(tr(h, "What moves"))}</h3><ul class="tvpunkter rp-list">${moves.slice(0, MAX_LIST).map((m) => `<li><span>${esc(m.name)}</span><span>${esc(moveText(h, m))}${m.from || m.to ? "" : ` · ${esc(tr(h, "place not known"))}`}</span></li>`).join("")}</ul>${more > 0 ? `<p class="sam">${esc(tr(h, "and {n} more", { n: more }))}</p>` : ""}`;
}
/** Shows the moves in the picture while the question in dlg is open. Gives back what puts them out; a dialog that is closed from outside does it by itself. */
export function light(card, dlg, moves) {
  let off = null, over = false;
  // The event carries the list while the question is open, and an empty list when it is answered.
  const tell = (l) => card.dispatchEvent(new CustomEvent("sg-restore-preview", { detail: { moves: l } }));
  const stop = () => { if (over) return; over = true; try { if (off) off(); } finally { tell([]); } };
  tell(moves); if (dlg.onClose) dlg.onClose(stop);
  if (moves.length && dlg.el && card._scen) import(new URL("./restore-preview.js" + V, import.meta.url).href).then((m) => { if (!over && card._scen) off = m.show(card, dlg.el, moves.slice(0, MAX_LIST), dlg.close); })
    .catch((e) => console.error("sg-hus-3d: restore preview", e));   // the question is as good without the picture
  return stop;
}

export function changedNames(desc, nameOf, max = 12) {
  const all = ((desc && desc.poster) || []).map(nameOf), more = all.length - max;
  return all.length ? say(more > 0 ? "It applies to: {a} and {n} more." : "It applies to: {a}.", { a: all.slice(0, max).join(", "), n: more }) : "";
}

export async function show(card, button, { openUpDialog, PART_NAME }) {
  if (!card.isAdmin()) { card._message("Only an administrator can change this."); setTimeout(() => card._message(""), 3000); return; }
  const L = await SOURCE, esc = card._twinHelp().esc, source = await card._source(), meta = { display: card.displayName() };
  const entry = (p) => entryName(card, p);
  /** The walls of the home binder have the rooms they stand between, and the rows of the binder are not told apart. */
  const roomsOf = (s) => (s ? String(s).split(", ").map((x) => say(x)).join(", ") : say("outdoors"));
  let seen = [];
  /** A thing or a plant by its name: as it was then, as it is now, or as another row has it. One that nobody knows any more has none, for its id says nothing. */
  const thingName = (key, id, x) => { const old = x?.nameLabel || seen.map((v) => v?.[id]?.nameLabel).find(Boolean); if (old) return old; if (key === "sg_foremal" && FM_ID.test(id)) return (card._fmStorage || {})[id]?.nameLabel || (x ? say("Furniture") : ""); return moveName(card, { key, id }); };
  const named1 = (key, id, x) => (key === "sg_foremal" || key === "sg_vaxt_pos" ? thingName(key, id, x) : key === "sg_home_walls" ? (x?.sides ? say("A wall between {a} and {b}", { a: roomsOf(x.sides.plus), b: roomsOf(x.sides.minus) }) : say("Wall")) : key === "sg_home_binder" ? "" : entry(key === "sg_hus_skarmar" ? id.slice(id.indexOf(":") + 1) : id));
  const partName = (k) => say(PART_NAME[k] || L.KEYS[k]?.nameLabel || k);
  /** The house shown, by the name in the list of houses. */
  const unknownText = async () => {
    let name = ""; if (typeof source.house === "string" && source.house) try { name = ((await source.readOut("sg_hus_lista")) || []).find((x) => x.id === source.house)?.nameLabel || source.house; } catch (e) { name = source.house; }
    return say("It is not known which house this was saved in. If you go on, it is put into the house shown now: {a}. If it is from another house, the wrong things end up here.", { a: name || say("The main house") });
  };
  const dlg = openUpDialog(card, button, "Undo changes");
  let notice = "";
  for (;;) {
    dlg.content(`<p class="sam">Fetching the changes …</p>`, []);
    let v;
    try { v = await L.readPoints(source); }
    catch (e) { await dlg.content(`<p class="tvfel">${say("The changes could not be fetched ({a}). No changes were made.", { a: esc(why(e, "the source does not respond")) })}</p>`, [["close", "Close"]]); return; }
    seen = [...v.points.flatMap((p) => (p.parts || [p]).filter((d) => d.keyName === "sg_foremal").map((d) => d.before)), ...v.basket.filter((x) => x.keyName === "sg_foremal").map((x) => ({ [x.entry]: x.varde }))];
    let h = notice ? `<p class="sam" role="status"><strong>${esc(notice)}</strong></p>` : "";
    h += `<p class="sam">${say("Every change to the house is saved as a point (the {n} latest, from all screens). Restore goes back to the state before the change and becomes a point itself, so you can undo that too.", { n: L.MAX_POINTS })}</p>`;
    const lost = L.pointTrouble();   // the change is saved, the point is not
    if (lost) h += `<p class="tvfel" role="alert">${esc(say("No restore point could be saved for the change at {b} ({a}). The change itself is saved, but it cannot be undone here.", { a: partName(lost.keyName), b: time(lost.t) }))}</p>`;
    if ([...v.points, ...v.basket].some((x) => x.unknownHouse)) h += `<p class="sam">${esc(say("You have several houses. Rows marked “unknown house” were saved before the house was written down."))}</p>`;
    if (!v.points.length) h += `<p class="sam">No changes saved yet.</p>`;
    else h += `<h3 class="tvh3">Latest changes</h3><ul class="tvpunkter">${v.points.map((p) => {
      const b = p.desc || {}, parts = [b.edited && say("{n} changed", { n: b.edited }), b.freshOnes && say("{n} new", { n: b.freshOnes }), b.gone && say("{n} removed", { n: b.gone })].filter(Boolean);
      const which = (b.poster || []).slice(0, 3).map((id) => named1(p.keyName, id, p.before?.[id])).filter(Boolean).join(", ");
      const what = p.parts ? `${p.parts.map((d) => partName(d.keyName)).join(", ")}${p.reason ? ` – ${p.reason}` : ""}`
        : `${partName(p.keyName)}: ${parts.join(", ") || say("changed")}${which ? ` (${which}${(b.poster || []).length > 3 ? " …" : ""})` : ""}${p.reason ? ` – ${p.reason}` : ""}`;
      const can = p.before !== null && p.before !== undefined;
      return `<li><span><span class="tvtid">${esc(time(p.t))} · ${esc(p.display)}${p.unknownHouse ? ` · ${esc(say("unknown house"))}` : ""}</span><br>${esc(what)}</span>${can ? `<button type="button" data-tv="p:${esc(p.id)}" aria-label="${say(p.parts ? "Restore {n} parts more before {b}" : "Restore {a} more before {b}", { n: p.parts && p.parts.length, a: esc(partName(p.keyName)), b: esc(time(p.t)) })}">Restore</button>` : `<span class="sam">too large to restore</span>`}</li>`;
    }).join("")}</ul>`;
    if (v.basket.length) h += `<h3 class="tvh3">${say("Recycle bin ({n} days)", { n: L.BASKET_MS / 86400e3 })}</h3><ul class="tvpunkter">${v.basket.slice(0, 30).map((x) =>
      `<li><span><span class="tvtid">${esc(named1(x.keyName, x.entry, x.varde))}</span><br>${esc(partName(x.keyName))} · ${say("removed {a} on {b}", { a: esc(since(x.t)), b: esc(x.display) })}${x.unknownHouse ? ` · ${esc(say("unknown house"))}` : ""}</span><button type="button" data-tv="k:${esc(x.id)}" aria-label="${say("Put back")} ${esc(named1(x.keyName, x.entry, x.varde))}">Put back</button></li>`).join("")}</ul>`;
    const choice = await dlg.content(h, [["close", "Close"]]);
    if (!choice || choice === "close") return;
    notice = "";
    if (choice.startsWith("p:")) {
      const p = v.points.find((x) => x.id === choice.slice(2)); if (!p) continue;
      const b = p.desc || {}, n = (b.edited || 0) + (b.freshOnes || 0) + (b.gone || 0), whatName = p.parts ? p.parts.map((d) => partName(d.keyName)).join(", ") : partName(p.keyName);
      let moves = [], unread = false;
      try { for (const d of p.parts || [p]) moves.push(...restoredMoves(card, d.keyName, await source.readOut(d.keyName), d.before)); } catch (e) { moves = []; unread = true; }
      moves = named(card, moves);
      const known = (id) => named1(p.keyName, id, p.before?.[id]), rest = (b.poster || []).filter((id) => !moves.some((m) => m.id === id)).map(known).join(", "), names = !moves.length ? (p.keyName === "sg_home_binder" ? "" : changedNames(b, known)) : rest ? tr(card._hass, "Also changes: {a}.", { a: rest }) : "";
      const list = moveList(card, moves)
        + (unread ? `<p class="sam">${esc(tr(card._hass, "The places now could not be compared with the places before."))}</p>` : "");
      const answer = dlg.content(`${p.unknownHouse ? `<p class="tvfel">${esc(await unknownText())}</p>` : ""}<p class="sam">${say("Restore <strong>{a}</strong> to the state before {b} (changed on {c})?", { a: esc(whatName), b: esc(time(p.t)), c: esc(p.display) })}</p>`
        + (names ? `<p class="sam">${esc(names)}</p>` : "") + list
        + `<p class="sam">${n ? `${say(n === 1 ? "{n} entry goes back." : "{n} entries go back.", { n })} ` : ""}${say("Changes to the same part made after it also disappear, but everything is saved as a new point.")}</p>`, [["cancel", "Cancel"], ["read", "Restore"]]);
      const dark = light(card, dlg, moves), ok = await answer; dark();
      if (ok !== "read") continue;
      dlg.content(`<p class="sam">Restoring …</p>`, []);
      try { await L.restorePoint(source, p, p.unknownHouse ? { ...meta, unknownHouse: true } : meta); const more = await rebuild(card, (p.parts || [p]).map((d) => d.keyName)); notice = say("{a} is restored to before {b}.", { a: whatName, b: time(p.t) }) + more; }
      catch (e) {
        if (e?.partly) await rebuild(card, e.partly);
        notice = !e?.partly ? say("Could not restore: {a}. Nothing has been changed.", { a: why(e) }) : say(e.undo ? "Only a part was restored: {a}. This was changed: {b}. To undo it, restore the newest point in the list." : "Only a part was restored: {a}. This was changed: {b}. Load your backup file if it looks wrong.", { a: why(e), b: e.partly.map(partName).join(", ") });
      }
    } else if (choice.startsWith("k:")) {
      const thing = v.basket.find((y) => y.id === choice.slice(2)), unsure = !!(thing && thing.unknownHouse);
      if (unsure && (await dlg.content(`<p class="tvfel">${esc(await unknownText())}</p><p class="sam">${say("Put back")}: <strong>${esc(named1(thing.keyName, thing.entry, thing.varde))}</strong></p>`, [["cancel", "Cancel"], ["read", "Put back"]])) !== "read") continue;
      dlg.content(`<p class="sam">Putting back …</p>`, []);
      try { const x = thing; await L.restoreBasket(source, choice.slice(2), unsure ? { ...meta, unknownHouse: true } : meta); const more = await rebuild(card, x ? [x.keyName] : []); notice = say("{a} is back.", { a: x ? named1(x.keyName, x.entry, x.varde) : say("The entry") }) + more; }
      catch (e) { notice = say("Could not put back: {a}.", { a: why(e) }); }
    }
  }
}
/** What is put back is seen at once. Gives a sentence when it is not. */
async function rebuild(card, keys) {
  let page = false; try { page = await (await import(new URL("./loaded-file.js" + V, import.meta.url).href)).show(card, keys); } catch (e) { page = true; console.error("sg-hus-3d: rebuild after restore", e); }
  return page ? " " + say("Load the page again to see everything that has been loaded.") : "";
}
