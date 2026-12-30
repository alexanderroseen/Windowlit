// Several spotlights at once, in the box for the thing that is held under Furnish: how many, where, how far apart, and whether they are one lamp or one each.
// What is chosen here is saved with the ordinary Add and Save, in one step with one undo. The places are worked out in spot-rows.js. A row that is opened comes along as a group (furniture-multi.js), so it is dragged with a finger or the mouse and moved with the arrows as other groups.
import { TYPES, newItemId } from "./kit.js";
import { esc } from "./text.js";
import { say } from "./lang.js";
import { roomAt } from "./room-at.js";
import { IN_ROWS, ROW_LIMIT, again, asOwn, benchLines, firstRow, follow, lay, link, loosen, motionOf, placeOf, planOf, rowOf, settled, shapeOf, suggest, wallLines } from "./spot-rows.js";

const MEASURES = { gap: "Between them (m)", edge: "To the wall (m)", rowGap: "Between the rows (m)", off: "From the wall (m)" }, copy = (v) => JSON.parse(JSON.stringify(v));
const m2 = (v) => v.toLocaleString(globalThis.sgLoc || "en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }) + " m";
const newRow = () => newItemId("row_").toLowerCase(), read = (s) => (String(s).trim() ? Number(String(s).replace(",", ".")) : null), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export class SpotGroup {
  constructor(m) { this.m = m; this.k = m.k; }
  /** The row of the lamp that is held, and what has been chosen for it. It belongs to the draft and goes with it. */
  now() {
    const u = this.m.draft; if (!u || !IN_ROWS.has(u.type) || u.replaces) return null; if (this.of === u) return this.q;
    this.of = u; const L = this.m.layer(), ids = u.fresh ? [] : rowOf(L, u.id), plan = ids.length ? planOf(L, ids) : { kind: "room", count: 1 };
    return (this.q = { ids, plan, was: copy(plan), link: ids.length ? L[ids[0]].row.link : "one", linkWas: ids.length ? L[ids[0]].row.link : "one", ent: u.ent || "", bad: "" });
  }
  changed() { const q = this.now(); return !!q && q.ids.length > 0 && (!same(q.plan, q.was) || q.link !== q.linkWas); }
  /** The things as they would be if everything that is held were saved where it is. */
  layer(entry, M) {
    const m = this.m, u = m.draft, L = { ...m.layer() }; if (!this.now().ids.length) return L;
    L[u.id] = entry || { ...L[u.id], x: u.x, z: u.z, aimDir: u.aimDir || 0 };
    if (M) for (const [id, p] of Object.entries(M.poster)) { if (p) L[id] = p; else delete L[id]; } else for (const q of m.including || []) if (L[q.id]) { const p = m.withMode(q); L[q.id] = { ...L[q.id], x: p.x, z: p.z, aimDir: p.aimDir }; }
    return L;
  }
  /** Where it hangs: the room, its outline and what a row can go along there. */
  place(L) {
    const q = this.now(), u = this.m.draft, d = this.k._data; let P;
    if (q.ids.length) P = placeOf(d, L, q.ids); else { const room = roomAt(d.room, u.x, u.z, { y: (u.y || 0) + 0.12 }), S = shapeOf(d, room); P = { room, S, from: S }; }
    if (P.S && this.at !== P.room) { this.at = P.room; this.lines = [...wallLines(P.S).map((l) => ({ ...l, kind: "wall" })), ...benchLines(d, this.k._fmStorage, P.room).map((l) => ({ ...l, kind: "bench" }))]; }
    return P;
  }
  whole(q, S) { return q.plan.kind === "room" ? { ...q.plan, room: S.id } : q.plan; }
  view() {
    const q = this.now(), L = this.layer(), P = this.place(L); if (!P.S) return { P, L };
    const motion = q.ids.length && q.plan.kind === q.was.kind && same(q.plan.line, q.was.line) && !(q.plan.kind === "room" && q.plan.room !== P.S.id) ? motionOf(L, q.ids) : undefined;
    return { P, L, laid: lay(P.S, q.plan, { motion, from: motion ? P.from : P.S, size: this.m.draft.m[0] / 100 }), guess: suggest(P.S, q.plan) };
  }
  picture(S, at, line) {
    const x = S.ring.map((p) => p[0]), z = S.ring.map((p) => p[1]), a = Math.min(...x) - 0.2, b = Math.min(...z) - 0.2, w = Math.max(...x) - a + 0.2, h = Math.max(...z) - b + 0.2, r = Math.max(w, h) / 45, n = (v) => v.toFixed(2), path = (l) => l.map(([p, q]) => `${n(p)},${n(q)}`).join(" ");
    return `<svg viewBox="${n(a)} ${n(b)} ${n(w)} ${n(h)}" aria-hidden="true" focusable="false" style="display:block;width:100%;max-width:320px;max-height:200px;margin:4px 0"><polygon points="${path(S.ring)}" fill="none" stroke="currentColor" stroke-width="${n(r / 3)}"/>${line ? `<polyline points="${path(line)}" fill="none" stroke="var(--sg-aktiv)" stroke-width="${n(r / 2)}"/>` : ""}${at.map(([p, q]) => `<circle cx="${n(p)}" cy="${n(q)}" r="${n(r)}" fill="var(--sg-aktiv)"/>`).join("")}</svg>`;
  }
  shownHtml() {
    const q = this.now(), { P, laid, guess } = this.view(), n = q.plan.count; if (!P.S) return `<p>${say("Several at once hang in a room. Move it into one first.")}</p>`;
    const say1 = say(guess.rows > 1 ? "A suggestion from the size: {n}, in {m} rows. Nobody has measured the light, so choose what you like." : "A suggestion from the size: {n}. Nobody has measured the light, so choose what you like.", { n: guess.count, m: guess.rows });
    const tell = n < 2 ? "" : [say(laid.rows > 1 ? "{n} spotlights in {m} rows, {a} apart and {b} from the wall." : q.plan.kind === "bench" ? "{n} spotlights, {a} apart and {b} from the ends." : "{n} spotlights, {a} apart and {b} from the wall.", { n: laid.at.length, m: laid.rows, a: m2(laid.gap), b: m2(laid.edge) }), laid.tight ? say("The measure did not fit, so they are as near it as they can be.") : "", laid.skipped ? say("{n} have no place and are left out.", { n: laid.skipped }) : ""].filter(Boolean).join(" ");
    return `<p>${say1} ${guess.count === n && (q.plan.rows || guess.rows) === guess.rows ? "" : `<button type="button" data-fm="srguess">${say("Use {n}", { n: guess.count })}</button>`}</p>${n > 1 || q.ids.length ? `${this.picture(P.S, laid.at, q.plan.line)}<p role="status">${tell}</p>` : ""}${q.bad ? `<p role="alert">${say(q.bad)}</p>` : ""}`;
  }
  haze() { return this.m.saving ? " disabled" : ""; }
  /** More than one: the measures between them and which lamp they are belong in the box. */
  more() { const q = this.now(); return q.plan.count > 1 || q.ids.length > 0; }
  field(f, [a, b], step, hide) {
    const p = this.now().plan, haze = this.haze();
    return `<label${hide ? " hidden" : ""}>${say(f === "off" && p.kind === "bench" ? "From the front edge (m)" : MEASURES[f] || (f === "rows" ? "Rows" : "Number"))}<input type="number" inputmode="${step === 1 ? "numeric" : "decimal"}" min="${a}" max="${b}" step="${step === 1 ? 1 : "any"}" data-sr="${f}" value="${p[f] ?? ""}"${f === "count" ? "" : ` placeholder="${esc(say("even"))}"`}${haze}></label>`;
  }
  measuresHtml() {
    if (!(this.shownMore = this.more())) return ""; const p = this.now().plan;
    return this.field("rows", ROW_LIMIT.rows, 1, p.kind !== "room") + this.field("gap", ROW_LIMIT.gap) + this.field("edge", ROW_LIMIT.edge) + this.field("rowGap", ROW_LIMIT.rowGap, 0, p.kind !== "room") + this.field("off", ROW_LIMIT.off, 0, p.kind === "room");
  }
  lampsHtml() {
    if (!this.more()) return ""; const q = this.now(), haze = this.haze();
    return `<div role="radiogroup" aria-label="${esc(say("Which lamp are they?"))}">${[["one", "All are the same lamp, as on a dimmer"], ["each", "Each is a lamp of its own"]].map(([v, t]) => `<label class="rad"><input type="radio" name="srlink" data-sr="link" value="${v}"${q.link === v ? " checked" : ""}${haze}> ${say(t)}</label>`).join("")}</div>
      <p>${say(q.link === "one" ? "Choose the lamp below. It is for all of them." : q.ids.length ? "Choose the lamp of this one below, then go on to the next. Those without a choice of their own follow the common lamp." : "Add them first, then choose the lamp of each.")}</p>`;
  }
  html() {
    const q = this.now(), u = this.m.draft; if (!q) return "";
    this.place(this.layer()); const p = q.plan, haze = this.m.saving ? " disabled" : "", lines = this.lines || [], kinds = { wall: 0, bench: 0 }, at = lines.findIndex((l) => l.kind === p.kind && same(l.line, p.line));
    const where = [["room", say("The whole room")], ...lines.map((l, i) => [String(i), say(l.kind === "wall" ? "Along wall {n}, {a}" : "Along worktop {n}, {a}", { n: ++kinds[l.kind], a: m2(l.long) })]), ...(p.kind !== "room" && at < 0 ? [["now", say("Where they are")]] : [])], chosen = p.kind === "room" ? "room" : at < 0 ? "now" : String(at);
    const L = this.m.layer(), held = q.ids.indexOf(u.id);
    return `<fieldset class="srgrupp"><legend>${q.ids.length ? say("A row of {n} spotlights", { n: q.ids.length }) : say("Several at once")}</legend>
      ${this.field("count", ROW_LIMIT.count, 1)}<label>${say("Where")}<select data-sr="where"${haze}>${where.map(([v, t]) => `<option value="${v}"${v === chosen ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
      <div class="srmeasures" style="display:contents">${this.measuresHtml()}</div>
      <div class="srvisa">${this.shownHtml()}</div>
      <div class="srlamps" style="display:contents">${this.lampsHtml()}</div>
      ${q.ids.length ? `${q.link === "each" ? `<ul class="fmlista">${q.ids.map((id, i) => `<li><button type="button" data-fm="srpick" data-v="${esc(id)}"${i === held ? ' aria-pressed="true"' : ""}${haze}>${esc(say(L[id].nameLabel))}</button>${this.m.lampListHtml(L[id])}</li>`).join("")}</ul>` : ""}
      <div class="fmk"><button type="button" data-fm="srloose"${haze}>${say("Take this one out of the row")}</button><button type="button" data-fm="srgone"${haze}>${say("Remove the whole row")}</button></div>` : ""}</fieldset>`;
  }
  /** Only what is shown is drawn again, so that whoever goes from field to field with the keyboard stays there. The number decides which fields there are: they come and go while it is written. */
  show() {
    const put = (c, t) => { const e = this.m.panel.querySelector(c); if (e) e.innerHTML = t; };
    if (this.shownMore !== this.more()) { put(".srmeasures", this.measuresHtml()); put(".srlamps", this.lampsHtml()); }
    put(".srvisa", this.shownHtml());
  }
  redraw(name, value) { this.m.draw(); const e = [...this.m.panel.querySelectorAll(`[data-sr="${name}"]`)].find((x) => value === undefined || x.value === value); if (e) e.focus({ preventScroll: true }); }
  others(el, done) {
    const q = this.now(), f = el.dataset.sr, p = q && q.plan; if (!q || this.m.saving) return;
    if (f === "where") { if (!done || el.value === "now") return; const l = this.lines[+el.value]; for (const k of ["line", "room", "off", "rows", "rowGap"]) delete p[k]; p.kind = l ? l.kind : "room"; if (l) p.line = l.line; else if (this.at) p.room = q.was.room || this.at.id; return this.redraw("where"); }
    if (f === "link") {
      if (!done) return; const u = this.m.draft; q.link = el.value;
      if (q.ids.length) { const L = this.m.layer(), r = link(L, q.ids, { link: q.link }).poster[u.id]; u.ent = r.ent; q.ent = r.ent || ""; }
      return this.redraw("link", q.link);
    }
    const v = read(el.value), [a, b] = ROW_LIMIT[f], whole = f === "count" || f === "rows";
    if (v === null && f !== "count") { delete p[f]; q.bad = ""; } else if (v === null || !(v >= a && v <= b) || (whole && !Number.isInteger(v))) { q.bad = whole ? "Enter a whole number that is not too large." : "The measure is too small or too large."; if (done) this.show(); return; }
    else { q.bad = ""; p[f] = v; if (f === "gap") this.empty("edge"); if (f === "edge") this.empty("gap"); }
    this.show();
  }
  /** One of the two decides: how far apart, or how far from the wall. */
  empty(f) { delete this.q.plan[f]; const e = this.m.panel.querySelector(`[data-sr="${f}"]`); if (e) e.value = ""; }
  click(a, b) {
    const q = this.now(), m = this.m; if (!q || m.busy()) return;
    if (a === "srguess") { const { guess } = this.view(); q.plan.count = guess.count; if (guess.rows > 1) q.plan.rows = guess.rows; else delete q.plan.rows; q.bad = ""; return this.redraw("count"); }
    if (m.modified()) return m.notify("Save or cancel what you are holding first.");
    if (a === "srpick") { m.openUp(b.dataset.v); m.panel.querySelector(`[data-fm="srpick"][data-v="${b.dataset.v}"]`)?.focus({ preventScroll: true }); return; }
    const L = m.layer(), id = m.draft.id;
    if (a === "srloose") { const r = loosen(L, id); return this.write(r, say("Took {a} out of its row", { a: L[id].nameLabel }), id); }
    if (a === "srgone") return this.write({ poster: Object.fromEntries(q.ids.map((k) => [k, null])), before: Object.fromEntries(q.ids.map((k) => [k, copy(L[k])])) }, say("Removed a row of {n} spotlights", { n: q.ids.length }));
  }
  async write({ poster, before }, text, open) {
    const m = this.m; if (Object.keys(poster).some((id) => this.k._isLast("fm", id))) return m.notify("One of them is locked. Unlock it first.");
    m.saveStart();
    try { await m.write((v) => m.withWrite(v, { poster })); } catch (e) { return m.saverError(e); }
    m.withDone(); m.restore(); m.undoBars(text, before); await m.rebuild(text + ".", true); if (open) (this.k._fmActive || m).openUp(open);
  }
  /** The lamp was opened: the others of its row come along. */
  opened(id) { const m = this.m; this.now(); for (const n of rowOf(m.layer(), id)) if (n !== id && !m.withIds().includes(n) && !m.withCan(n)) m.withAdd(n); m.withShow(); }
  /** A turn goes round the middle of the row and not round the lamp that is held. */
  turn(g) {
    const q = this.now(), m = this.m, u = m.draft; if (!q || q.ids.length < 2 || !(m.including || []).length) return;
    const P = [u, ...m.including.map((w) => m.withMode(w))], x = P.reduce((s, p) => s + p.x, 0) / P.length, z = P.reduce((s, p) => s + p.z, 0) / P.length, v = (g * Math.PI) / 180, a = u.x - x, b = u.z - z;
    u.x = x + a * Math.cos(v) + b * Math.sin(v); u.z = z - a * Math.sin(v) + b * Math.cos(v);
  }
  /** What is saved with the lamp that is held. entry: that lamp, M: the others, as from withEntries. Gives a sentence when it can not be saved. */
  saved(entry, M) {
    const q = this.now(), m = this.m, u = m.draft; if (!q) return ""; if (q.bad) return say(q.bad);
    const t = TYPES[u.type], yAt = ([x, z]) => m.restAt({ ...u, x, z }, t, m.raised(u)).y, base = say(t.nameLabel), own = entry.nameLabel.replace(/ \d+$/, "").slice(0, 55) || base, names = (nr) => `${own} ${nr + 1}`, none = say("There is no room for them here. Choose fewer, or another place.");
    if (!q.ids.length) {
      if (q.plan.count < 2) return ""; const { P } = this.view(); if (!P.S) return say("Several at once hang in a room. Move it into one first."); let first = u.id;
      const r = firstRow(P.S, this.whole(q, P.S), { item: entry, rowId: newRow(), names, yAt, newId: () => { const id = first || newItemId(); first = null; return id; } }); if (!r.laid.at.length) return none;
      if (q.link === "each") Object.assign(r.poster, link(r.poster, Object.keys(r.poster), { link: "each" }).poster);
      for (const [id, f] of Object.entries(r.poster)) { if (id === u.id) this.into(entry, f); else { M.poster[id] = f; M.before[id] = null; } } return "";
    }
    const L0 = m.layer(), L = this.layer({ ...entry, row: L0[u.id].row }, M), P = this.place(L), held = q.ids.filter((id) => L[id]); if (!P.S) return say("A row hangs in a room. Move it back into one, or take the spotlight out of the row.");
    if (q.ids.some((id) => this.k._isLast("fm", id))) return say("One of them is locked. Unlock it first.");
    for (const id of held) if (id !== u.id) L[id] = { ...copy(L[id]), m: entry.m.slice(), f: entry.f.slice() };
    const put = (poster) => Object.entries(poster).forEach(([id, f]) => { if (f) L[id] = f; else delete L[id]; });
    if (!same(q.plan, q.was)) { const r = again(P.S, L, held, q.plan, { newId: newItemId, names, yAt, from: P.from, keep: u.id }); if (!r.laid.at.length) return none; put(r.poster); }
    else { const to = settled(P.S, held.map((id) => [L[id].x, L[id].z]), entry.m[0] / 100); if (!to) return say("One of them would hang in a wall or outside the room. Move the row, or choose its number again."); held.forEach((id, i) => { if (to[i][0] !== L[id].x || to[i][1] !== L[id].z) L[id] = { ...L[id], x: to[i][0], z: to[i][1] }; }); }
    const ids = rowOf(L, u.id); if (q.link !== q.linkWas) put(link(L, ids, { link: q.link }).poster); if ((u.ent || "") !== q.ent) put(follow(L, ids, u.id, u.ent).poster);
    for (const id of new Set([...q.ids, ...ids])) { if (id === u.id) this.into(entry, L[id]); else if (!same(L[id], L0[id])) { M.poster[id] = L[id] || null; M.before[id] = L0[id] ? copy(L0[id]) : null; } }
    return "";
  }
  into(entry, f) { for (const k of Object.keys(entry)) delete entry[k]; Object.assign(entry, f); }
  /** A group or a block with a row in it was copied. */
  copied(poster) { return asOwn(poster, newRow); }
}
