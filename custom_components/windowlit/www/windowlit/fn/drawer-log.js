/* The list of what has been changed in the drawing tool since it was opened, the newest first, with what each step did and when. One tap goes back to how the drawing was then, and forward again.
   It is the same steps as Undo and Redo have (rt.hist, rt.forward): nothing more is kept. What a step did is told by plan-diff.js, as Undo tells it. rt = the drawing tool. */
import { atClose, closeDialog } from "./style.js";
import { swipeAway } from "./sheet-swipe.js";
import { CSS } from "./plan-paste.js";
import { hhmm, say } from "./lang.js";
import { esc } from "../overview.js";

const PAGE = 25, MOST = 100;   // rows at a time, and the steps that the drawing tool keeps
const big = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const OWN = `<style>.ppruta .lgl{list-style:none;margin:0 0 12px;padding:0}.ppruta .lgl li{margin:0}.ppruta .lgl button{display:flex;justify-content:space-between;align-items:baseline;gap:12px;width:100%;min-height:44px;padding:10px 12px;border:0;border-top:1px solid var(--sg-kant);border-radius:0;background:none;text-align:start}.lgl button span{overflow-wrap:anywhere;min-width:0}.lgl small{flex:none;color:var(--sg-text-2);font-size:var(--sg-fs-s)}.ppruta .lgl button[aria-current]{background:var(--sg-kontroll);font-weight:600;border-radius:var(--sg-r)}.lgl .lgu span{text-decoration:line-through;color:var(--sg-text-2)}</style>`;

/** Every drawing there has been, the oldest first, and which of them is the one of now: { all, now }. */
export const states = (rt) => ({ all: [...rt.hist, JSON.stringify(rt.drawingPart(rt.plan)), ...[...rt.forward].reverse()], now: rt.hist.length });
/** The steps, the newest first: [{ to (the drawing after it), text, at (ms, or null), undone, here }]. A step that changed nothing is left out. from, n: which part of the list, so that a long one is not counted at once. left: how many older ones there are. */
export function steps(rt, { from = Infinity, n = PAGE } = {}) {
  const { all, now } = states(rt), rows = []; let i = Math.min(from, all.length - 1), here = false;
  for (; i > 0 && rows.length < n; i--) {
    if (all[i] === all[i - 1]) { if (i === now) here = true; continue; }
    const d = rt.stepTold(all[i - 1], all[i]); rows.push({ to: i, text: big(d?.text || say("the drawing changed")), at: rt.stepTimes?.get(all[i - 1]) ?? null, undone: i > now, here: here || i === now }); here = false;
  }
  return { rows, left: i, start: i === 0 ? { here: here || now === 0, whole: all.length <= MOST } : null };
}
/** Goes to one of the drawings in the list: Undo and Redo then go on from there. */
export function goTo(rt, to) {
  const { all, now } = states(rt); if (!(to >= 0 && to < all.length) || to === now) return false;
  rt.hist.splice(0, Infinity, ...all.slice(0, to)); rt.forward.splice(0, Infinity, ...all.slice(to + 1).reverse()); rt.restore(all[to]);
  rt.groundWas = null; rt.departure = new Set(); if (rt.storey > (rt.plan.storeys || 1) - 1) rt.storey = (rt.plan.storeys || 1) - 1; if (rt.many) rt.many = null;
  rt.after(to < now ? say("The drawing is as it was then. Redo, or the list of changes, takes you forward again.") : say("The changes are made again.")); return true;
}

export const html = (rows, { time, more, start }) => `<h2 id="lg-h" tabindex="-1">${esc(say("What you have changed"))}</h2>
  <p>${esc(say("Tap a change to go back to how the drawing was just after it. The changes above it are then undone too, and you can go forward again until you change something else."))}</p>
  <ul class="lgl">${rows.map((r) => `<li><button type="button" data-lg="${r.to}"${r.here ? ' aria-current="step"' : ""}${r.undone ? ' class="lgu"' : ""}><span>${esc(r.text)}</span><small>${esc([r.undone ? say("undone") : "", r.here ? say("now") : "", r.at ? time(r.at) : ""].filter(Boolean).join(" · "))}</small></button></li>`).join("")}${start ? `<li><button type="button" data-lg="0"${start.here ? ' aria-current="step"' : ""}><span>${esc(start.whole ? say("As it was when you opened the drawing tool") : say("The oldest step that is kept"))}</span>${start.here ? `<small>${esc(say("now"))}</small>` : ""}</button></li>` : ""}</ul>
  <div class="pprad ppslut">${more ? `<button type="button" data-lg="more">${esc(say("Show older"))}</button>` : ""}<button type="button" data-lg="close">${esc(say("Close"))}</button></div>`;

export function open(rt) {
  const k = rt.k, h = k._hassLive || k._hass, d = document.createElement("dialog"), before = k.shadowRoot?.activeElement; d.className = "ppruta"; d.setAttribute("aria-labelledby", "lg-h"); let rows = [], next = Infinity;
  const show = (focus) => { const x = steps(rt, { from: next }); rows = [...rows, ...x.rows]; next = x.left; d.innerHTML = `<style>${CSS}</style>${OWN}${html(rows, { time: (t) => hhmm(h, t), more: x.left > 0, start: x.start })}`; (focus != null && d.querySelector(`[data-lg="${focus}"]`) || d.querySelector("#lg-h")).focus(); };
  d.addEventListener("click", (e) => {
    const b = e.target.closest?.("button[data-lg]"); if (!b) return; const a = b.dataset.lg;
    if (a === "more") { const first = next; show(); d.querySelectorAll("[data-lg]").forEach((x) => { if (Number(x.dataset.lg) === first) x.focus(); }); return; }
    closeDialog(d); if (a !== "close") goTo(rt, Number(a));
  });
  d.addEventListener("cancel", (e) => { if (e.target !== d) return; e.preventDefault(); closeDialog(d); });
  d.addEventListener("keydown", (e) => e.stopPropagation()); for (const t of ["input", "change", "click"]) d.addEventListener(t, (e) => e.stopPropagation());   // the drawing tool under it listens to the same things
  swipeAway(d, { box: () => d, shut: () => closeDialog(d), head: "h2" }); atClose(d, () => { if (!d.isConnected) return; d.remove(); if (before?.isConnected) before.focus?.({ preventScroll: true }); });
  rt.dlg.appendChild(d); d.showModal(); show();
}
