/* The box where a first drawing is made out of the areas in Home Assistant: which areas are rooms, and on which floor each one is. The picture follows every choice.
   The rooms are laid out in plan-from-areas.js and looked through in plan-check.js, like a drawing from an assistant. */
import { closeDialog, atClose } from "./style.js";
import { swipeAway } from "./sheet-swipe.js";
import { check } from "./plan-check.js";
import { CSS, picture } from "./plan-paste.js";
import { areaRows, planOf } from "./plan-from-areas.js";
import { ceilingHere } from "./land-sizes.js";
import { byName, say } from "./lang.js";
import { plainName } from "./storey-name.js";

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const OWN = `
  .ppruta .ppomr{list-style:none;margin:0 0 12px;padding:0}.ppruta .ppomr li{margin:0;padding:4px 0}.ppomr li+li{border-top:1px solid var(--sg-linje)}
  .ppruta .ppomr label{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;min-height:44px;margin:0}.ppomr span{flex:3 1 10rem;min-width:0;overflow-wrap:anywhere}.ppomr small{display:block;font-size:var(--sg-fs-s);color:var(--sg-text-2)}
  .ppomr select{flex:1 1 13rem;min-width:0;max-width:100%;min-height:44px;padding:0 8px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);font:inherit}.ppomr select:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .ppruta .ppbild{margin:0 0 12px}`;

/** Opens the box. o: { root, home: hass, replaces, apartment }. Resolves to what check() gave, else null. */
export function start({ root, home, replaces = false, apartment = false }) {
  const before = root.getRootNode().activeElement, d = document.createElement("dialog"), A = areaRows(home), rows = A.rows.sort((a, b) => (a.floor ?? 9) - (b.floor ?? 9) || byName(a.name, b.name)); let result = null, used = null;
  const floorName = (f) => A.names[f] || plainName(f - (A.cellar ? 1 : 0), say, home);
  const lamps = (n) => (n ? say(n === 1 ? "1 light" : "{n} lights", { n }) : "");
  d.className = "ppruta"; d.setAttribute("aria-labelledby", "pp-h");
  d.innerHTML = `<style>${CSS}${OWN}</style><h2 id="pp-h" tabindex="-1">${esc(say("Rooms from your areas"))}</h2>
    <p>${esc(say("Windowlit draws a room for each area, with its lights. Sizes, doors and windows are guesses: drag the walls right afterwards."))}</p>
    <div class="ppbild"></div><p class="pps" role="status"></p>
    <h3 id="pp-l">${esc(say("Which floor is each area on?"))}</h3>
    <ul class="ppomr" aria-labelledby="pp-l">${rows.map((r, i) => `<li><label><span>${esc(r.name)}${r.lamps.length ? `<small>${esc(lamps(r.lamps.length))}</small>` : ""}</span><select data-i="${i}">${Array.from({ length: A.floors }, (_, f) => `<option value="${f}"${r.floor === f ? " selected" : ""}>${esc(floorName(f))}</option>`).join("")}<option value=""${r.floor == null ? " selected" : ""}>${esc(say("Not a room in the house"))}</option></select></label></li>`).join("")}</ul>
    <div class="pprad ppslut"><button type="button" data-pp="no">${esc(say("Cancel"))}</button><button type="button" class="ppja sg-knapp primar" data-pp="use">${esc(say(replaces ? "Replace the drawing" : "Draw the rooms"))}</button></div>`;
  const q = (s) => d.querySelector(s), status = q(".pps"), use = q('[data-pp="use"]');
  const show = () => {
    const plan = planOf(rows, { cellar: A.cellar, apartment, ceiling: ceilingHere(home) }), floors = [...new Set(rows.map((r) => r.floor).filter((f) => f != null))].sort((a, b) => a - b);
    result = plan && check(plan, { areas: home.areas, states: home.states }); use.hidden = !result;
    q(".ppbild").innerHTML = result ? picture(result.plan, [], (s) => floorName(floors[s])) : "";
    status.textContent = result ? say("Rooms: {a}. Lights: {b}.", { a: result.count.rooms, b: result.lights.length }) : say("Choose a floor for at least one area.");
  };
  root.appendChild(d);
  return new Promise((done) => {
    d.addEventListener("change", (e) => { const r = rows[e.target.dataset.i]; if (r) { r.floor = e.target.value === "" ? null : Number(e.target.value); show(); } });
    d.addEventListener("click", (e) => { const b = e.target.closest("button[data-pp]"); if (!b) return; if (b.dataset.pp === "use") used = result; closeDialog(d); });
    d.addEventListener("cancel", (e) => { if (e.target !== d) return; e.preventDefault(); closeDialog(d); });
    for (const t of ["keydown", "input", "change", "click"]) d.addEventListener(t, (e) => e.stopPropagation());   // the drawing tool under it listens to the same things
    swipeAway(d, { box: () => d, shut: () => closeDialog(d), head: "h2" });
    atClose(d, () => { if (!d.isConnected) return; d.remove(); if (before && before.isConnected && before.focus) before.focus({ preventScroll: true }); done(used); });
    show(); d.showModal(); q("h2").focus();
  });
}
