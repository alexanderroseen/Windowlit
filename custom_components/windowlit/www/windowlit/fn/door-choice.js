/* Which kind of door it is, chosen in the box of the door itself. An interior door never warns, and what is chosen counts on all screens. The same choice as in the list of
   the sensor planning (sensors.js); what it means is in door-type.js. For an administrator in a real home, and only about now. */
import { esc } from "../overview.js";
import { roomHtml, roomIn } from "./area-button.js";
import { saverError } from "./commands.js";
import { DOOR_CHOICE, doorRead, doorSave, doorType, whereAsked } from "./door-type.js";
import { helpers, notHouse } from "./house-openings.js";
import { phHtml } from "./icons.js";
import { hhmm, shortDate, say } from "./lang.js";
import { stateWord } from "./text.js";
import { whyHtml, whyIn, whyOut } from "./quick-menu.js";

const DOORS = new Set(["door", "opening"]);
/** Whether to ask about this one: the sensor of a door of the house, whose name does not say that it is a window. */
export function asksDoor(k, id) {
  const h = k._hassLive || k._hass, s = h && h.states && h.states[id], F = k._fn;
  if (!s || !id.startsWith("binary_sensor.") || !DOORS.has((s.attributes || {}).device_class) || !k.isAdmin() || !k._readOut) return false;
  if (h.demo || (k._data || {}).exampleHouse || k._control.timeTravel() || (F && (F.only() || F.limited()))) return false;
  doorType(k, id, s.attributes.device_class);   // has the choices read, the first time
  return whereAsked(k, [id], new Set([...notHouse(h), ...helpers(h)])).length > 0;
}
const replyOf = (k, id) => (k._doorType || {})[id] || "";
const note = (reply) => (reply === "indoor" ? "Never warns, on any screen. Press the choice again to undo." : reply ? "Tells when it is open, on all screens. Press the choice again to undo." : "Nothing is chosen, so it counts as a door that leads out and tells when it is open.");
function draw(k, box, id) {
  const reply = replyOf(k, id);
  for (const b of box.querySelectorAll("[data-door]")) b.setAttribute("aria-pressed", String(b.dataset.door === reply));
  box.querySelector(".sgdorr-n").textContent = say(note(reply));
}
export function doorHtml(k, id) {
  if (!asksDoor(k, id)) return ""; const reply = replyOf(k, id), name = k._name(id);
  return `<div class="sgdorr" data-doorbox><div role="group" aria-label="${esc(say("Where is {a} mounted?", { a: name }))}"><b aria-hidden="true">${esc(say("Kind of door"))}</b><span class="sgdorr-k">${
    Object.entries(DOOR_CHOICE).map(([v, text]) => `<button type="button" data-door="${v}" data-key="door-${v}" aria-pressed="${v === reply}">${esc(say(text))}</button>`).join("")}</span></div><p class="sgdorr-n" role="status">${esc(say(note(reply)))}</p></div>`;
}
/** Puts it to work in a box that was just drawn. */
export function doorIn(k, box, id) {
  const at = box.querySelector("[data-doorbox]"); if (!at) return;
  const read = k._doorType; doorRead(k).then(() => { if (at.isConnected && k._doorType !== read) draw(k, at, id); });
  at.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-door]"); if (!b) return; e.stopPropagation(); if (at.getAttribute("aria-busy") === "true") return;
    at.setAttribute("aria-busy", "true");
    try { await doorSave(k, id, replyOf(k, id) === b.dataset.door ? null : b.dataset.door); draw(k, at, id); if (k._statusRow && k._statusRow.active) k._statusRow.show(); }
    catch (err) { at.querySelector(".sgdorr-n").textContent = saverError(err); }
    at.removeAttribute("aria-busy");
  });
}

/** The box of a door that is tapped in the house. False when there is nothing to choose: then Home Assistant shows the sensor as before. */
export function showDoor(k, id) {
  if (!k._panel || !asksDoor(k, id)) return false;
  const words = () => stateWord(k._hass, k._stat(id) || { state: "unavailable" }), since = () => { const s = k._stat(id); return s && s.last_changed ? `${shortDate(k._hass, s.last_changed)} ${hhmm(k._hass, s.last_changed)}` : ""; };
  k._closePanel(false); whyOut(k); k._panel.setAttribute("aria-label", k._name(id));
  k._panel.innerHTML = `${phHtml(esc(k._name(id)))}
      <div class="vx"><dl><dt>${esc(say("State"))}</dt><dd role="status" data-doorstate>${esc(words())}</dd><dt>${esc(say("Last changed"))}</dt><dd data-doorsince>${esc(since())}</dd></dl></div>
      ${doorHtml(k, id)}${whyHtml(k)}${roomHtml(k, id)}
      <button type="button" class="alla" data-act="info" data-e="${esc(id)}" data-key="di">${esc(say("More info"))}</button>`;
  doorIn(k, k._panel, id); whyIn(k, k._panel, id); roomIn(k, k._panel, id);
  const dd = k._panel.querySelector("[data-doorstate]"), at = k._panel.querySelector("[data-doorsince]");
  k._doorShown = () => { if (!dd.isConnected || k._panel.hidden) { k._doorShown = null; return; } if (dd.textContent !== words()) dd.textContent = words(); if (at.textContent !== since()) at.textContent = since(); };
  k._panel.hidden = false; k._panel.querySelector(".x")?.focus({ preventScroll: true }); return true;
}
