/* The box in the drawing tool where proposals of the house are made, compared, removed and made the house. What one is, and how it is saved: house-proposals.js. What it is to draw in one: drawer-proposal.js.
   rt = the drawing tool. Nothing here changes the home except the last button of the last page, Make this the house. */
import { ask, atClose, closeDialog } from "./style.js";
import { swipeAway } from "./sheet-swipe.js";
import { CSS } from "./plan-paste.js";
import { codeOf } from "./drawing-code.js";
import { LENGTH, add, change as keepName, read as readNames, sameAs } from "./drawing-names.js";
import { change, chosen, homeOf, atHeights, layer, listOf, makeHouse, notIn, packed, read, room, since, stamp, without } from "./house-proposals.js";
import { NOT_SHOWN, WHY, becameHouse, create, enter, free, houseChanged, save, show, undoChoice } from "./drawer-proposal.js";
import { apart, load, nameOf, piecesOf, footprint, rows, types } from "./proposal-things.js";
import { changePicture, numbered } from "./plan-diff-picture.js";
import { difference } from "./plan-diff.js";
import { buildHouseEverything } from "./planbuild.js";
import { FLOOR_MAT } from "./planbuild-materials.js";
import { planForm } from "./planbuild-format.js";
import { COVERS, amountsOf, litres, paintText } from "./room-amounts.js";
import { electricRooms } from "./electric-amounts.js";
import { areaText, lengthText } from "./dimensions.js";
import { filMethods } from "./drawer-file.js";
import { dateLoc, say, why } from "./lang.js";
import { esc, number } from "../overview.js";

const OWN = `<style>.ppruta .hpl{list-style:none;margin:0 0 12px;padding:0}.ppruta .hpl li{margin:0 0 8px;padding:8px 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r)}.hpl b{display:block;overflow-wrap:anywhere}.hpl small{display:block;color:var(--sg-text-2);margin:0 0 8px}.hpl .pprad{margin:0}
.ppruta :is(input[type=text],select){box-sizing:border-box;width:100%;min-height:44px;margin:0 0 8px;padding:0 10px;font:inherit;color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r)}.ppruta :is(input[type=text],select):focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
.hptva{display:flex;flex-wrap:wrap;gap:0 12px}.hptva label{flex:1 1 9rem;min-width:0}.hprull{overflow-x:auto;margin:0 0 12px}.hprull table{width:100%;border-collapse:collapse}.hprull :is(th,td){padding:6px 8px;text-align:right;vertical-align:top;border-bottom:1px solid var(--sg-kant)}.hprull :is(th[scope=row],thead th:first-child,.hpg th){text-align:left}.hprull th{font-weight:600;overflow-wrap:anywhere}.hprull td small{display:block;color:var(--sg-text-2)}.hprull .hpg th{padding-top:14px}</style>`;
const button = (what, text, more = "") => `<button type="button" data-hp="${what}"${more}>${esc(text)}</button>`, main = ' class="ppja sg-knapp primar" data-pp', kB = (n) => String(Math.ceil(n / 1000));
const field = (id, label, value = "", hint = "") => `<label for="${id}">${esc(label)}</label><input type="text" id="${id}" maxlength="${LENGTH}" autocomplete="off" value="${esc(value)}"${hint ? ` placeholder="${esc(hint)}"` : ""}>`;
const head = (t, said) => `<h2 id="hp-h" tabindex="-1">${esc(t)}</h2><p class="pps" role="status">${esc(said)}</p>`, list = (l) => `<ul>${l.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;

/** The first page. now: the id of the one that is open, dirty: something in the house is not saved, made: the one that was made the house last. */
export function listHtml(value, { when, now = "", dirty = false, made = "", said = "", typed = "", empty = false }) {
  const all = listOf(value), r = room(value);
  return `${head(say("Proposals of the house"), said)}<p>${esc(say("A proposal is a drawing of its own beside the house, such as another kitchen. Draw in it, close it and go on another day. The home is not changed until you say Make this the house."))}</p>
    ${made ? `<p>${esc(say("The proposal {a} is the house now.", { a: made }))}</p><div class="pprad">${button("takeback", say("Take it back"))}</div>` : ""}
    ${empty ? `<p>${esc(WHY().nothing)}</p>` : `${field("hp-n", say("Name of a new proposal"), typed, say("Kitchen with an island"))}${all.length ? `<label for="hp-f">${esc(say("Begins as"))}</label><select id="hp-f"><option value="">${esc(say("The house as it is drawn now"))}</option>${all.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("")}</select>` : ""}
    ${dirty ? `<p>${esc(say("What you have drawn in the house and not saved goes into the proposal, and the house goes back to the saved drawing."))}</p>` : ""}<div class="pprad">${button("make", say("Make the proposal"), main)}</div>`}
    ${all.length ? `<ul class="hpl">${all.map((x) => { const more = (t) => ` data-id="${esc(x.id)}" aria-label="${esc(t)}"`; return `<li><b>${esc(x.name)}</b><small>${esc([when(x.rev || x.at), x.code, x.id === now ? say("open now") : ""].filter(Boolean).join(" · "))}</small><div class="pprad">${x.id === now ? "" : button("open", say("Draw in it"), more(say("Draw in {a}", { a: x.name })))}${button("compare", say("Compare"), more(say("Compare {a}", { a: x.name })))}${button("choose", say("Make this the house …"), more(say("Make {a} the house …", { a: x.name })))}${button("remove", say("Remove"), more(say("Remove {a}", { a: x.name })))}</div></li>`; }).join("")}</ul>` : ""}
    <details><summary>${esc(say("What is in a proposal"))}</summary>${list([say("The whole drawing: walls, rooms, doors, windows, floors, roof and plot."), say("The furniture, and the places of the lamps. Only what you change is kept in the proposal. The rest is as it is in the home, also when you move it there later."), ...notIn()])}</details>
    <p>${esc(say("{n} of {m} proposals. They take {a} of {b} kB.", { n: r.n, m: r.most, a: kB(r.bytes), b: kB(r.of) }))}</p><div class="pprad ppslut">${button("close", say("Close"))}</div>`;
}

// ---------- comparing ----------
/** The house, or a proposal as it would be in the house now: { id, name, plan, things, lamps }. x: a stored one, or nothing for the house. */
export function sideOf(home, G, x = null) {
  if (!x) return { id: "", name: say("The house"), plan: planForm(packed(home.plan)), things: home.things, lamps: home.lamps }; const plan = planForm(packed(chosen(home.plan, x).plan)), at = atHeights(home, plan, G, types());
  return { id: x.id, name: x.name, plan, things: layer(at.things, x.things), lamps: layer(at.lamps, x.lamps) };
}
/** What b has another way than a: the picture and the rows, { html, parts }. */
export function between(a, b, names = {}, lampName) {
  const [A, B] = [a, b].map((s) => piecesOf(s.plan, s.things, s.lamps, lampName)), other = apart(A, B), seen = new Set(other.map((q) => (q.now || q.was).id)), parts = [...(difference(a.plan, b.plan, names)?.parts || []), ...rows(other)];
  return changePicture(a.plan, b.plan, { ...names, parts, before: a.name, after: b.name, pieces: B.filter((q) => !q.lamp && !seen.has(q.id)).map((q) => ({ p: footprint(q), storey: q.storey })) });
}
/** What there is of it, out of the lists that the papers use: { rooms: [{ id, name, floor, wall, cover, has: { key: number } }] }. */
export async function numbersOf(side) {
  const k = { _data: await buildHouseEverything(planForm(JSON.parse(JSON.stringify({ ...side.plan, items: {} })))), _fmStorage: side.things }, by = new Map(side.plan.room.map((r) => [r.id, r])), rooms = new Map(amountsOf(k).map((r) => [r.id, { id: r.id, name: r.name, floor: r.floor, wall: r.wall, cover: FLOOR_MAT[by.get(r.id)?.floor_mat] ? by.get(r.id).floor_mat : "parquet", has: {} }]));
  for (const r of electricRooms(k)) { const to = rooms.get(r.id) || { id: r.id ?? "out", name: r.id == null ? say("Outdoors") : r.name, floor: 0, wall: 0, cover: "", has: {} }; rooms.set(to.id, to); for (const t of r.things) { const key = `${t.type}|${t.places}`; to.has[key] = (to.has[key] || 0) + t.n; } if (r.strips) to.has.strip = r.length; }
  return { rooms: [...rooms.values()] };
}
const COATS = 2;
/** The table: { head: [text], rows: [{ heading } | { name, cells: [[text, difference from the first]] }], notes }. sides: [{ name }], numbers: from numbersOf(), the first one is what the others are compared with. */
export function table(h, sides, numbers) {
  const o = { coats: COATS, covers: COVERS(h)[0] }, whole = (n) => number(n, 0), lines = [], sum = (N, f) => N.rooms.reduce((s, r) => s + f(r), 0), signed = (d, text) => `${d > 0 ? "+" : "−"}${text(Math.abs(d))}`;
  const row = (name, values, text, always) => { const cells = values.map((v, i) => [v == null ? "–" : text(v), !i || v == null || values[0] == null || text(v) === text(values[0]) ? "" : signed(v - values[0], text)]); if (always || cells.some((c) => c[0] !== cells[0][0])) lines.push({ name, cells }); };
  const words = (key) => { if (key === "strip") return say("LED strip"); const [type, n] = key.split("|"), t = say(types()[type]?.nameLabel || type); return Number(n) > 1 ? say("{a}, {n} in one plate", { a: t, n }) : t; }, keys = (l) => [...new Set(l.flatMap((r) => Object.keys(r?.has || {})))].sort(), area = (v) => areaText(h, v), paint = (v) => paintText(h, litres(h, v, o));
  const block = (title, l, get, always) => {
    const n = lines.length; lines.push({ heading: title }); row(say("Floor area"), l.map((r) => get(r, (x) => x.floor)), area, always); row(say("Wall area"), l.map((r) => get(r, (x) => x.wall)), area, always); row(say("Paint for the walls"), l.map((r) => get(r, (x) => x.wall)), paint, always);
    return () => { if (lines.length === n + 1) lines.pop(); };
  };
  const ids = [...new Map(numbers.flatMap((N) => N.rooms).map((r) => [r.id, r])).keys()];
  for (const id of ids) {
    const l = numbers.map((N) => N.rooms.find((r) => r.id === id) || null), done = block(l.find(Boolean).name, l, (r, f) => (r && id !== "out" ? f(r) : null)), cover = l.map((r) => (r?.cover ? say(FLOOR_MAT[r.cover][0]) : "–")); if (new Set(cover).size > 1) lines.push({ name: say("Floor"), cells: cover.map((c) => [c, ""]) });
    for (const key of keys(l)) row(words(key), l.map((r) => (r ? r.has[key] || 0 : null)), key === "strip" ? (v) => lengthText(h, v) : whole); done();
  }
  block(say("All rooms"), numbers, (N, f) => sum(N, f), true); for (const c of Object.keys(FLOOR_MAT)) { const v = numbers.map((N) => sum(N, (r) => (r.cover === c ? r.floor : 0))); if (v.some(Boolean)) row(say("Floor: {a}", { a: say(FLOOR_MAT[c][0]) }), v, area, true); }
  for (const key of keys(numbers.flatMap((N) => N.rooms))) row(words(key), numbers.map((N) => sum(N, (r) => r.has[key] || 0)), key === "strip" ? (v) => lengthText(h, v) : whole, true);
  return { head: sides.map((s) => s.name), rows: lines, notes: [say("A room is listed when something in it is not the same. The small number is the difference from the first column."), say("Paint for {n} coats on the walls, without doors and windows. A part of a floor with another covering is counted with its room."), say("Sockets, switches and strips are those that are furnished in the drawing. LED strips that are lamps in Home Assistant are not counted here.")].map((t) => t.replace("{n}", COATS)) };
}
export const tableHtml = (T) => `<div class="hprull" tabindex="0" role="region" aria-label="${esc(say("Areas, paint and sockets"))}"><table><thead><tr><th scope="col">${esc(say("Room"))}</th>${T.head.map((t) => `<th scope="col">${esc(t)}</th>`).join("")}</tr></thead><tbody>${T.rows.map((r) => (r.heading ? `<tr class="hpg"><th scope="rowgroup" colspan="${T.head.length + 1}">${esc(r.heading)}</th></tr>` : `<tr><th scope="row">${esc(r.name)}</th>${r.cells.map(([t, d]) => `<td>${esc(t)}${d ? `<small>${esc(d)}</small>` : ""}</td>`).join("")}</tr>`)).join("")}</tbody></table></div>${T.notes.map((t) => `<p>${esc(t)}</p>`).join("")}`;
/** The page. all: [{ id, name }] to choose among, a and b: sides, pictures: [{ title, P }], T: the table. */
export function compareHtml(all, a, b, pictures, T, said = "") {
  const pick = (id, label, now) => `<label for="${id}">${esc(label)}<select id="${id}" data-hp-side>${[{ id: "", name: say("The house") }, ...all].map((x) => `<option value="${esc(x.id)}"${x.id === now ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>`;
  return `${head(say("Compare"), said)}<div class="hptva">${pick("hp-a", say("One"), a.id)}${pick("hp-b", say("Two"), b.id)}</div>${pictures.map(({ title, P }) => `<h3>${esc(title)}</h3>${P.parts.length ? `${P.html}${numbered(P.parts.map((p) => p.t))}` : `<p>${esc(say("They are the same."))}</p>`}`).join("")}<h3>${esc(say("Areas, paint and sockets"))}</h3>${tableHtml(T)}<div class="pprad ppslut">${button("list", say("Back"))}</div>`;
}

// ---------- making it the house ----------
const linkNames = (gone, plan, names, homeLampName) => [...gone.room.map((r) => r.nameLabel || say("a room without a name")), ...gone.openings.map((o) => names.nameOf?.(plan, o) || homeLampName(o.ent)), ...[...gone.lines, ...gone.tree].map((x) => homeLampName(x.ent))];
/** The last page. S: since(), first: the name that the house of now gets among the drawings with a name, or null when it is there already. */
export function chooseHtml(home, x, G, { names = {}, lampName = (e) => e, when, first = null, said = "", blocked = "" } = {}) {
  const P = between(sideOf(home, G), sideOf(home, G, x), names, lampName), S = since(home, x), D = difference(S.was, S.now, names)?.parts || [], back = D.length ? changePicture(S.was, S.now, { ...names, parts: D, before: say("Then"), after: say("The house now") }) : null, lost = linkNames(chosen(home.plan, x).gone, home.plan, names, lampName);
  const thing = (q) => (q.what === "lamps" ? lampName(q.id) : (q.now || q.was)?.nameLabel || say(types()[(q.now || q.was)?.type]?.nameLabel || q.id)), own = S.things.map((q) => say(!q.now ? "{a} has been removed in the home, and the proposal has it." : !q.was ? "{a} has come to the home since then, and the proposal has it another way." : "{a} has been moved or changed in the home, and gets the place it has in the proposal.", { a: thing(q) }));
  return { P, S, html: `${head(say("Make {a} the house?", { a: x.name }), said)}
    ${D.length || own.length ? `<h3>${esc(say("The house has been changed since the proposal was made ({a})", { a: when(x.at) }))}</h3>${D.length ? `<p>${esc(say("This was changed in the drawing of the house. The proposal does not have it, so it goes away:"))}</p>${back.html}${numbered(D.map((p) => p.t))}` : ""}${own.length ? list(own) : ""}` : `<p>${esc(say("The house has not been changed since the proposal was made."))}</p>`}
    <h3>${esc(say("What is changed in the house"))}</h3>${P.parts.length ? `${P.html}${numbered(P.parts.map((p) => p.t))}` : `<p>${esc(say("They are the same."))}</p>`}
    <h3>${esc(say("Good to know"))}</h3>${list([say("The new house is there on every screen that shows this home. Undo takes it back, and there is a restore point."), ...(home.plan.use ? [] : [NOT_SHOWN()]), lost.length ? say("Not in the proposal, and without their link after this: {a}.", { a: lost.join(", ") }) : say("Rooms, doors and windows that are in both keep the areas and sensors they have now, unless you chose others in the proposal."), say("The proposal is still there afterwards."), ...notIn()])}
    ${blocked ? `<p class="pps" role="alert">${esc(blocked)}</p>` : first == null || !P.parts.length ? "" : `<label class="ppmed"><input type="checkbox" data-hp-first checked>${esc(say("First save the house of now as a drawing with a name"))}</label>${field("hp-k", say("Name"), first)}`}
    <div class="pprad ppslut">${button("list", say("Back"))}${blocked || !P.parts.length ? "" : button("yes", say("Make this the house"), main)}</div>` };
}

export async function open(rt) {
  const k = (rt.house || rt).k, source = await k._source(), h = k._hassLive || k._hass, when = (t) => new Date(t).toLocaleDateString(dateLoc(h), { year: "numeric", month: "long", day: "numeric" }), names = { ...filMethods.namesFor.call(rt), areaOf: (id) => h?.areas?.[id]?.name }, lampName = nameOf({ k });
  const [D, G] = await Promise.all([import(new URL("../datasource.js" + new URL(import.meta.url).search, import.meta.url).href), import("./ground-follow.js"), load(h)]), file = async () => Object.create(rt, { k: { value: k } }).fromFile(null), home = async () => homeOf(source, await file());
  let value = (rt.proposals = await read(source)), at = null, busy = false, seen = ""; if (!rt.dlg?.open || !rt.plan) return; const numbers = new Map();
  const d = document.createElement("dialog"), q = (s) => d.querySelector(s), before = k.shadowRoot?.activeElement; d.className = "ppruta"; d.setAttribute("aria-labelledby", "hp-h");
  const write = (html, focus = "#hp-h") => { d.innerHTML = `<style>${CSS}</style>${OWN}${html}`; q(focus)?.focus(); }, entry = (id) => { const x = listOf(value).find((y) => y.id === id); return x && rt.proposal?.id === id && rt.changed() ? { ...x, plan: packed((({ proposal, ...p }) => p)(rt.plan)), things: rt.plan.proposal.things, lamps: rt.plan.proposal.lamps } : x; };   // the one that is open is compared as it is drawn
  const first = (said = "", typed = "", focus) => { at = null; write(listHtml(value, { when, now: rt.proposal?.id, dirty: houseChanged(rt), made: rt.chosen?.name, said, typed, empty: !codeOf((rt.house || rt).plan) && !listOf(value).length }), focus); };
  const compare = async (ia, ib, focus) => {
    at = "compare"; const H = await home(), side = (id) => { const x = id ? entry(id) : null; return id && !x ? null : sideOf(H, G, x); }, house = side(""), a = side(ia), b = side(ib); if (!a || !b) return first(WHY().gone);
    const sides = [house, a, b].filter((s, i, l) => l.findIndex((y) => y.id === s.id) === i), N = []; for (const s of sides) { const key = JSON.stringify([s.plan, s.things]); if (!numbers.has(key)) numbers.set(key, await numbersOf(s)); N.push(numbers.get(key)); }
    const pairs = a.id === b.id ? [[house, a]] : [[a, b], ...(a.id && b.id ? [[house, a], [house, b]] : [])]; write(compareHtml(listOf(value), a, b, pairs.map(([x, y]) => ({ title: say("From {a} to {b}", { a: x.name, b: y.name }), P: between(x, y, names, lampName) })), table(h, sides, N)), focus);
  };
  const choose = async (id, said = "", typed = null, focus) => {
    const x = listOf(value).find((y) => y.id === id); if (!x) return first(WHY().gone); at = "choose:" + id; const H = await home(), kept = (await readNames(source)).value; seen = stamp(H);
    write(chooseHtml(H, x, G, { names, lampName, when, said, first: sameAs(kept, H.plan) ? null : typed ?? free(kept, say("Before {a}", { a: x.name }).slice(0, LENGTH - 5)), blocked: houseChanged(rt) ? say("Save or undo what you have drawn in the house first.") : "" }).html, focus);
  };
  const press = async (what, id) => {
    if (what === "close") return closeDialog(d); if (what === "list") return first(); if (what === "compare") return compare("", id);
    if (what === "make") { const typed = q("#hp-n").value, no = await create(rt, typed, q("#hp-f")?.value || ""); value = rt.proposals; return no ? first(no, typed, "#hp-n") : closeDialog(d); }
    if (what === "open") { if (await enter(rt, id)) return closeDialog(d); value = rt.proposals; return first(WHY().gone); }
    if (what === "takeback") { closeDialog(d); return undoChoice(rt); }
    if (what === "choose") { if (rt.proposal?.id === id && rt.changed()) { if (!(await save(rt))) return closeDialog(d); value = rt.proposals; } return choose(id); }
    if (what === "remove") {
      const x = listOf(value).find((y) => y.id === id); if (!x || !(await ask(k, { title: say("Remove {a}?", { a: x.name }), text: say("The house is not changed. The proposal cannot be brought back."), choice: [{ id: true, text: say("Remove"), dangerous: true }, { id: false, text: say("Cancel") }], standard: false }))) return;
      if (rt.proposal?.id === id) { const { leave } = await import("./drawer-proposal.js"); leave(rt, true, true); } value = rt.proposals = (await change(source, (v) => ({ value: without(v, id) }))).now; show(rt); rt.updTools(); return first(say("Removed."));
    }
    if (what === "yes") {
      const pid = at.slice(7), x = listOf(value).find((y) => y.id === pid); if (!x) return first(WHY().gone); const now = listOf(await read(source)).find((y) => y.id === pid); if (!now || (now.rev || now.at) !== (x.rev || x.at)) { value = rt.proposals = await read(source); return choose(pid, say("The proposal has been changed on another screen. Look at it again.")); }
      if (stamp(await home()) !== seen) return choose(pid, say("The house was changed on another screen just now. Look at it again."));
      if (q("[data-hp-first]")?.checked) { const typed = q("#hp-k").value, H = await home(), r = await keepName(source, (v) => add(v, H.plan, typed)); if (r.why) return choose(pid, r.why === "name" ? say("There is a drawing with that name already. Choose another name: one that is saved is never changed.") : r.why === "empty" ? say("Enter a name first.") : say("There is no room for this drawing. Remove one of the others first, or untick the box."), typed, "#hp-k"); }
      const made = await makeHouse(k, source, x, { seen, first: await file(), D, G, types: types(), display: k.displayName?.() }); if (made.why) return choose(pid, say("The house was changed on another screen just now. Look at it again."));
      closeDialog(d); return becameHouse(rt, made);
    }
  };
  let last = Promise.resolve(); const run = (act) => (busy ? last : (last = work(act))), work = async (act) => { busy = true; try { await act(); } catch (err) { k._error("the proposals", err); const s = d.open && q("[role=status]"); if (s) { s.textContent = err.partly ? say("Something went wrong ({a}), and not everything could be put back. Open Restore and go back to the latest point.", { a: why(err) }) : say("Could not do it ({a}). Nothing was changed. Try again.", { a: why(err) }); q("#hp-h")?.scrollIntoView?.({ block: "nearest" }); } } finally { busy = false; } };
  d.addEventListener("click", (e) => { const b = e.target.closest?.("button[data-hp]"); if (b) return run(() => press(b.dataset.hp, b.dataset.id)); });
  d.addEventListener("change", (e) => { if (e.target.dataset?.hpSide == null) return; const id = e.target.id; last.then(() => run(() => compare(q("#hp-a").value, q("#hp-b").value, "#" + id))); });   // another one is chosen while the first is counted: that comes after it
  d.addEventListener("cancel", (e) => { if (e.target !== d) return; e.preventDefault(); if (busy) return; at ? first() : closeDialog(d); });
  d.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && e.target.id === "hp-n") { e.preventDefault(); q("[data-hp=make]")?.click(); } });
  for (const t of ["input", "change", "click"]) d.addEventListener(t, (e) => e.stopPropagation());   // the drawing tool under it listens to the same things
  swipeAway(d, { box: () => d, shut: () => closeDialog(d), head: "h2" }); atClose(d, () => { if (!d.isConnected) return; d.remove(); if (before?.isConnected) before.focus?.({ preventScroll: true }); });
  rt.dlg.appendChild(d); d.showModal(); first();
}
