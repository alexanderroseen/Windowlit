/* A proposal open in the drawing tool: the same tool and the same buttons, over another drawing and with a card that refuses to change the home (cardOf in house-proposals.js).
   rt = the drawing tool. Everything that belongs to the drawing of the house is put aside in rt.house while a proposal is open, and put back when it is left: its drawing, its Undo and its drafts.
   A draft of a proposal is kept under a key of its own, so it can never be asked about as a draft of the house, nor the other way round.
   What is drawn is said in the heading, in the line under it, on Save and in the question about what is not saved. */
import { Drafts } from "./draw-draft.js";
import { ask } from "./style.js";
import { block } from "./quick-morph.js";
import { LAMPS, THINGS, atHeights, cardOf, change, changesOf, homeOf, layer, listOf, make, put, read, takeBack } from "./house-proposals.js";
import { PLAN_KEY, groundLevel } from "./planbuild.js";
import { planForm } from "./planbuild-format.js";
import { groundStorey } from "./storey-name.js";
import { heightsKey } from "./storey-heights.js";
import * as stays from "./drawer-stays.js";
import * as things from "./proposal-things.js";
import { hhmm, say, shortDate, why } from "./lang.js";
import { esc } from "../overview.js";

export { things };
/** Said when a drawing becomes that of the house, and the house is not shown in 3D. */
export const NOT_SHOWN = () => say("The drawing is not shown in 3D now. Tick Show my drawing in 3D and save when it should be.");
export const WHY = () => ({ empty: say("Enter a name first."), name: say("There is a proposal with that name already. Choose another name."), nothing: say("There is nothing drawn to save."), many: say("There is no room for more proposals. Remove one of them first."), full: say("There is no room for this proposal. Remove one of the others first."), gone: say("The proposal has been removed on another screen.") });
/** What is the house's own in the tool, and is put aside. */
const HOUSE = ["k", "plan", "saved", "base", "hist", "forward", "drafts", "things", "newLamps", "newFurniture", "want", "wantPicked", "shown", "groundWas", "storey", "cameWith", "full", "unbuilt", "roomsShown", "departure"];
const cardIn = (rt) => (rt.house || rt).k, revOf = (x) => "rev:" + (x.rev || x.at);

// ---------- what is seen of it ----------
/** What of the tool is about the home and not about a drawing. It is not shown in a proposal, and the card refuses it besides. */
export const CSS = `
  .rtprop{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin:0 0 8px;padding:4px 4px 4px 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);color:var(--sg-text)}.rtprop[hidden]{display:none}.rtprop p{flex:1 1 11rem;margin:0;overflow-wrap:anywhere}@media (max-width:600px){.rtprop{padding:8px}.rtprop p{flex-basis:100%}.rtprop button{flex:1 1 auto}}
  .rtin[data-proposal] .rtprop{border:2px dashed var(--sg-aktiv)}
  .rtin[data-proposal] :is([data-rt=names],[data-rt=unlinked],[data-rt=answer],.rtul,.rtvf,fieldset:has(>[data-rt=map]),fieldset:has([data-rt=have]),details:has(.rthus-f),details:has(.rtgrann)){display:none}`;
const HERE = new Set(["names", "unlinked", "map", "have", "answer"]);
/** True for a button that has nothing to do in a proposal. */
export function refuses(rt, a) { if (!HERE.has(a)) return false; rt.notify(say("That is about the home and not about the drawing. Go back to the house first."), true); return true; }
export const saveText = (rt) => say(rt.proposal ? "Save the proposal" : listOf(rt.proposals).length ? "Save the house" : "Save the drawing");
export function show(rt) {
  const d = rt.dlg; if (!d) return; follow(rt); const p = rt.proposal, n = listOf(rt.proposals).length, h = d.querySelector("#rth"), b = d.querySelector(".rtprop"), box = d.querySelector(".rtin"), title = p ? say("Proposal: {a}", { a: p.name }) : say(n ? "Draw in the house" : "Drawing tool");
  if (h && h.textContent !== title) h.textContent = title; if (box?.dataset) { if (p) box.dataset.proposal = p.id; else delete box.dataset.proposal; }
  for (const x of d.querySelectorAll("[data-rt=save]")) { const t = saveText(rt); if (x.textContent !== t) x.textContent = t; } if (rt.r3?.cv) rt.r3Button();
  if (!b) return; const made = !p && rt.chosen, key = JSON.stringify([p?.name, n, made?.name]); b.hidden = !p && !n && !made; if (b.dataset.t === key) return; b.dataset.t = key; const button = (rtName, t) => `<button type="button" class="rtk" data-rt="${rtName}">${esc(t)}</button>`;
  b.innerHTML = p ? `<p><b>${esc(title)}</b> ${esc(say("The house is not changed."))}</p>${button("proposals", say("Proposals …"))}${button("tohouse", say("Back to the house"))}<button type="button" class="rtk" data-rt="swap-rooms" aria-expanded="false">${esc(say("Rooms"))} ↔</button><span></span>`
    : `<p>${esc(made ? say("The proposal {a} is the house now.", { a: made.name }) : say("You draw in the house, not in a proposal."))}</p>${made ? button("takeback", say("Take it back")) : ""}${button("proposals", say("Proposals …"))}`;
}
/** The drawing that is in the tool now takes the whole page. */
function redraw(rt) { for (const k of ["chain", "roomP", "selected", "facadePick", "floorPart", "holePart", "many", "pull", "comparing", "suggestion", "groundWas"]) rt[k] = null; rt.ulCancel?.(); rt.fieldBack = []; rt.fieldAgain = []; rt.view = null; rt.tab(rt.activeTab || "draw"); if (rt.activeTab === "draw") { rt.adapt(); rt.draw(); } rt.updTools(); }

// ---------- in and out ----------
const levels = (plan) => JSON.stringify([groundLevel(plan), heightsKey(plan), plan.building?.type, plan.room.map((r) => [r.id, r.floor || 0, r.ceilHeight || 0])]);
/** What was moved or added in the proposal goes with its floor when that is raised, in the same step of Undo. */
function follow(rt) {
  const P = rt.proposal; if (!P) return; const now = levels(rt.plan), was = P.levels; P.levels = now; if (!was || was === now || !rt.hist.length) return; const own = rt.plan.proposal, old = { ...rt.plan, ...JSON.parse(rt.hist.at(-1)) }, go = levels(old) === was && P.G.shifter(old, rt.plan); if (!go) return;
  const lamps = JSON.parse(JSON.stringify(own.lamps)); P.G.FOLLOWS[LAMPS](lamps, go); rt.plan.proposal = { things: { ...own.things, ...P.G.shiftItems(own.things, go, things.types()) }, lamps };
}
/** After a step back the furniture is that of the drawing which came back: nothing is to follow. */
export function restored(rt) { if (rt.proposal) rt.proposal.levels = null; }
const draftsOf = (rt, id) => { const d = new Drafts(); d.key = `${rt.house?.key || rt.drafts.key}`.replace(/^windowlit-drawing/, "windowlit-proposal") + "." + id; return d; };
/** Opens one of them. half: a draft of it to go on with. */
export async function enter(rt, id, half = null) {
  const k = cardIn(rt), source = await k._source(), value = await read(source), x = listOf(value).find((q) => q.id === id); rt.proposals = value; if (!x) { show(rt); rt.notify(WHY().gone, true); return false; }
  const real = Object.create(rt, { k: { value: k } }), home = await homeOf(source, await real.fromFile(null)), [G] = await Promise.all([import("./ground-follow.js"), things.load(k._hassLive || k._hass)]); if (!rt.dlg?.open) return false;
  if (rt.proposal) leave(rt, false); else rt.draftNow(); clearTimeout(rt.draftT); rt.draftT = 0;
  rt.house = Object.fromEntries(HOUSE.map((f) => [f, rt[f]])); rt.house.key = rt.drafts.key; let at = null, key = "";
  const base = () => { const l = levels(rt.plan); if (l !== key) { key = l; at = atHeights(home, rt.plan, G, things.types()); } return at; }, view = { base, now: () => ({ things: layer(base().things, rt.plan.proposal?.things), lamps: layer(base().lamps, rt.plan.proposal?.lamps) }), set(what, all) { rt.plan.proposal = { ...rt.plan.proposal, [what]: changesOf(base()[what], all) }; } };
  Object.assign(rt, { k: cardOf(k, view), proposal: { id, name: x.name, rev: x.rev || x.at, home, was: x.was, view, G, levels: null }, plan: { ...planForm(JSON.parse(JSON.stringify(x.plan))), underlay: [], proposal: { things: x.things, lamps: x.lamps } }, hist: [], forward: [], drafts: draftsOf(rt, id), things: {}, newLamps: null, newFurniture: null, want: false, wantPicked: false, shown: false, groundWas: null, cameWith: {}, full: false, unbuilt: false, roomsShown: false, departure: new Set() });
  delete rt.plan.items; delete rt.plan.yard; rt.base = revOf(x); rt.saved = JSON.stringify(rt.drawingPart(rt.plan)); rt.storey = Math.min(rt.house.storey, (rt.plan.storeys || 1) - 1); if (rt.storey < 0) rt.storey = groundStorey(rt.plan); rt.collisionAway();
  if (half) { const back = (l) => (l ? { ...l, walls: new Set(l.walls) } : null), { brought } = JSON.parse(half.plan); if (half.more?.things && brought) rt.things[brought] = half.more.things; rt.before(); rt.restore(half.plan); rt.drafts.goOn(half); rt.newLamps = back(half.more?.lamps); rt.newFurniture = back(half.more?.furniture); rt.base = half.base; rt.proposal.rev = Number(half.base.slice(4)) || rt.proposal.rev; }
  redraw(rt); things.show(rt); rt.notify(half ? say("Your drawing of the proposal is back. Undo goes to the saved one.") : say("You draw in the proposal {a}. The house is not changed.", { a: x.name })); return true;
}
/** Back to the house as it was in the tool. What is not saved in the proposal is left as a draft, unless somebody has said that it can go. */
export function leave(rt, seen = true, drop = false) {
  const h = rt.house; if (!h) return; if (drop) rt.drafts.drop(); else if (rt.draftT) rt.draftNow(); clearTimeout(rt.draftT); rt.draftT = 0;
  for (const f of HOUSE) rt[f] = h[f]; rt.house = rt.proposal = null; rt.collisionAway?.(); if (seen && rt.dlg?.open) redraw(rt);
}
/** The button Back to the house. */
export async function toHouse(rt) {
  const { name } = rt.proposal || {}; if (!name) return true;
  if (rt.changed()) { const a = await ask(cardIn(rt), { title: say("The proposal {a} is not saved", { a: name }), text: say("Save it before you go back to the house? The house is not changed by it."), choice: [{ id: "save", text: say("Save the proposal"), ja: true }, { id: "drop", text: say("Leave without saving"), dangerous: true }, { id: null, text: say("Keep drawing") }], standard: null }); if (!a) return false; if (a === "save" && !(await save(rt))) return false; leave(rt, true, a === "drop"); }
  else { rt.drafts.undone(); leave(rt); }
  rt.notify(say("You draw in the house again.")); return true;
}
/** Before the tool is closed: true when the proposal is left. The house is asked about after that, as always. */
export async function close(rt) {
  if (rt.changed() && !(await ask(cardIn(rt), { title: say("The proposal {a} is not saved", { a: rt.proposal.name }), text: say("Your changes to the proposal are lost if you close. The house is not changed by them."), choice: [{ id: true, text: say("Close without saving"), dangerous: true }, { id: false, text: say("Keep drawing") }], standard: false }))) return false;
  if (!rt.dlg?.open) return false; const drop = rt.changed(); if (!drop) rt.drafts.undone(); leave(rt, false, drop); if (rt.changed()) redraw(rt); return true;
}
/** When the tool has opened: which proposals there are. */
export async function ready(rt) { rt.proposals = {}; if (rt.chosen) rt.chosen.undo = false; try { const source = await rt.k._source?.(); if (source) rt.proposals = await read(source); } catch (e) { rt.k._error("the proposals", e); } if (rt.dlg?.open && !rt.stopped) show(rt); }
/** After what was not saved in the house: a drawing in one of them that was not saved. */
export async function opened(rt) {
  const k = rt.k; if (!rt.dlg?.open || rt.stopped) return;
  for (const x of listOf(rt.proposals)) {
    const D = draftsOf(rt, x.id), half = D.left(revOf(x)); if (!half) continue; const h = k._hassLive || k._hass;
    const yes = await ask(k, { title: say("Go on with the proposal {a}?", { a: x.name }), text: say("You changed the proposal {a} and did not save it. The house is not changed by it.", { a: `${shortDate(h, half.at)} ${hhmm(h, half.at)}` }) + (half.changed ? " " + say("The saved proposal has been changed since then.") : ""), choice: [{ id: false, text: say("Throw it away"), dangerous: true }, { id: true, text: say("Go on with it") }], standard: null });
    if (yes === false) { D.throwAway(half.id); continue; } if (!yes || !rt.dlg?.open) return; await enter(rt, x.id, half); return;
  }
}

// ---------- saving ----------
/** Furniture and lamps that came with a file or an answer and wait for Save: they are placed in the proposal. */
async function settle(rt, s) {
  const own = stays.broughtOf(rt), k = cardOf(cardIn(rt), s.view), lost = [];
  if (own?.items) { const v = {}; stays.unpack(own, v, s.plan, s.G, things.types()); const { items } = stays.settled(own, { ...s.plan, items: v.items }), all = { ...s.view.now().things }; for (const id of Object.keys(s.home.plan.items || {})) delete all[id]; s.view.set("things", { ...items, ...all }); }
  delete s.plan.brought;
  if (rt.newLamps) await (await import("./lamps-in-file.js")).place(k, s.plan, rt.newLamps);
  if (rt.newFurniture) { const f = rt.newFurniture; lost.push(await (await import("./plan-furniture.js")).place(k, s.plan, f.own ? { ...f, own: { ...f.own, surfaces: {} } } : f)); }
  return lost.filter(Boolean).join(" ");
}
const drawn = (plan) => { const { proposal, ...own } = plan; return { plan: own, things: proposal?.things || {}, lamps: proposal?.lamps || {} }; };
export const free = (value, n) => { const used = new Set(listOf(value).map((x) => x.name.toLowerCase())); let s = n; for (let i = 2; used.has(s.toLowerCase()); i++) s = `${n} (${i})`; return s; };
/** The button Save while a proposal is open. True when it is saved. how: "" | "anyway" | "copy", when another screen has saved the same one. */
export async function save(rt, b = null, how = "") {
  const P = rt.proposal, k = cardIn(rt), W = WHY(); if (!P) return false; await Promise.resolve(rt.grounding).catch(() => {}); if (b) block(b, true, true); rt.notify("Saving …");
  try {
    const news = await settle(rt, { plan: rt.plan, view: P.view, G: P.G, home: P.home }); rt.newLamps = rt.newFurniture = null; const wrote = JSON.stringify(rt.drawingPart(rt.plan)), from = drawn(rt.plan), source = await k._source(); let fresh = null;
    const r = await change(source, (v) => (how === "copy" ? (fresh = free(v, P.name), make(v, fresh, from, P.home, { was: P.was })) : put(v, P.id, P.rev, from, P.home, { anyway: how === "anyway" }))); if (b) block(b, false); rt.proposals = r.now;
    if (r.why === "gone" || r.why === "other") {
      rt.notify(""); const a = await ask(k, { title: r.why === "gone" ? W.gone : say("The proposal has been changed on another screen"), text: say("Your drawing is not saved yet."), choice: [{ id: "copy", text: say("Save mine as a new proposal"), ja: true }, ...(r.why === "other" ? [{ id: "anyway", text: say("Save mine over the other one"), dangerous: true }] : []), { id: "", text: say("Keep drawing") }], standard: "" });
      if (a) return save(rt, b, a); rt.notify(say("Not saved. Your drawing is still here."), true); return false;
    }
    if (r.why) { rt.notify(W[r.why], true); return false; }
    rt.drafts.drop(wrote); if (how === "copy") { Object.assign(P, { id: r.id, name: fresh }); rt.drafts = draftsOf(rt, r.id); }
    P.rev = listOf(r.now).find((x) => x.id === P.id).rev; rt.base = "rev:" + P.rev; rt.saved = wrote; rt.draftNow(); rt.updTools(); things.show(rt); show(rt); rt.notify([news, say("The proposal {a} is saved. The house is not changed.", { a: P.name })].filter(Boolean).join(" ")); return !rt.changed();
  } catch (e) { if (b) block(b, false); k._error("the proposal (save)", e); rt.notify(say("Could not save ({a}). The drawing is still here – try again.", { a: why(e) }), true); return false; }
}
/** A new proposal: of the house as it is drawn in the tool, or of another proposal as it is saved (from: its id). Why not, as words, or "" when it is made and open. */
export async function create(rt, name, from = "") {
  const k = cardIn(rt), source = await k._source(), real = Object.create(rt, { k: { value: k } }), home = await homeOf(source, await real.fromFile(null)); let made = null, was = null;
  if (from) { const x = listOf(await read(source)).find((q) => q.id === from); if (!x) return WHY().gone; made = { plan: planForm(JSON.parse(JSON.stringify(x.plan))), things: x.things, lamps: x.lamps }; was = x.was; }
  else {
    const h = rt.house || rt, plan = JSON.parse(JSON.stringify(h.plan)), [G] = await Promise.all([import("./ground-follow.js"), things.load(k._hassLive || k._hass)]), base = atHeights(home, plan, G, things.types()), own = { things: {}, lamps: {} };
    await settle(h, { plan, G, home, view: { now: () => ({ things: layer(base.things, own.things), lamps: layer(base.lamps, own.lamps) }), set(what, all) { own[what] = changesOf(base[what], all); } } }); made = { plan, ...own };
  }
  const r = await change(source, (v) => make(v, name, made, home, { was })); rt.proposals = r.now; if (r.why) return WHY()[r.why];
  if (!from && houseChanged(rt)) { if (rt.proposal) leave(rt, false); await reload(rt, false); clearTimeout(rt.draftT); rt.draftT = 0; rt.drafts.drop(); }   // what was drawn is in the proposal now, and the house is as it is saved
  await enter(rt, r.id); return "";
}
/** Whether there is something in the drawing of the house that is not saved. */
export const houseChanged = (rt) => { const h = rt.house || rt; return !!h.plan && JSON.stringify(rt.drawingPart(h.plan)) !== h.saved; };

// ---------- when a proposal has become the house ----------
/** The house in the tool is read again from the home. */
export async function reload(rt, seen = true) {
  const k = rt.k, saved = await k._readOut(PLAN_KEY), plan = planForm(saved); rt.base = rt.cannon(plan); rt.plan = await rt.fromFile(plan); rt.saved = JSON.stringify(rt.drawingPart(rt.plan)); rt.want = !!rt.plan.use || rt.example();
  Object.assign(rt, { hist: [], forward: [], things: {}, newLamps: null, newFurniture: null, groundWas: null }); if (rt.storey > (rt.plan.storeys || 1) - 1) rt.storey = groundStorey(rt.plan); if (seen) redraw(rt);
}
/** made: what makeHouse() gave. The home is built again when the tool is closed. */
export async function becameHouse(rt, made) {
  if (rt.proposal) { if (!rt.changed()) rt.drafts.undone(); leave(rt, false); } const k = rt.k, source = await k._source(); rt.chosen = { ...made, undo: true }; rt.unbuilt = true; await reload(rt, false); await fresh(k, source); redraw(rt); rt.drafts.undone(); show(rt);
  rt.notify([made.lost, say("The proposal {a} is the house now. Undo takes it back.", { a: made.name }), rt.plan.use ? "" : NOT_SHOWN()].filter(Boolean).join(" "));
}
async function fresh(k, source) { const [t, l, p, u] = await Promise.all([THINGS, LAMPS, PLAN_KEY, "sg_utelampor_pos"].map((key) => source.readOut(key))); k._fmStorage = t || {}; k._lampPos = { ...l, ...u }; k._plan = planForm(p); }
export const canTakeBack = (rt) => !rt.proposal && !!rt.chosen?.undo;
/** Undo after a choice, or the button: the house is as it was before it, the same text. */
export async function undoChoice(rt) {
  const c = rt.chosen, k = rt.k; if (!c || rt.proposal) return false; if (rt.changed()) { rt.notify(say("Save or undo what you have drawn in the house first."), true); return false; }
  try {
    const source = await k._source(), r = await takeBack(source, c.parts); if (r.other) { rt.chosen = null; show(rt); rt.updTools(); rt.notify(say("The house has been changed since, so it was left as it is. The restore point from before the choice is still there."), true); return false; }
    rt.chosen = null; rt.unbuilt = true; await reload(rt, false); await fresh(k, source); redraw(rt); show(rt); rt.notify(say("The house is as it was before. The proposal {a} is still there.", { a: c.name })); return true;
  } catch (e) { k._error("the choice of a proposal (undo)", e); rt.notify(say("Could not take it back ({a}). Try again.", { a: why(e) }), true); return false; }
}

