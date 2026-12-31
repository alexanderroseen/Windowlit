import { say } from "./lang.js";
import { icon } from "./icons.js";
/* One button for going back in the 3D view, first in the row at the top: to the view before flying in when there is one (.tbk), otherwise to the page the house was opened from (.tillbaka). Two buttons lay loose in the picture before, one of them where the picture of a camera comes. */
const CSS = `.topp>:is(.tbk,.tillbaka){position:static;order:-1;flex:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;box-sizing:border-box;min-width:44px;min-height:44px;margin:0;padding:0 14px 0 10px;border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r-stor);
  background:var(--sg-yta);color:var(--sg-text);font:inherit;font-weight:var(--sg-vikt-halv,600);font-size:var(--sg-fs);cursor:pointer}
.topp>:is(.tbk,.tillbaka) svg{flex:none;width:22px;height:22px}
.kort.smal>.ram>.topp>:is(.tbk,.tillbaka){width:44px;padding:0}.kort.smal>.ram>.topp>:is(.tbk,.tillbaka)>span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.inred>.ram>.topp>.tillbaka,.topp>:is(.tbk,.tillbaka)[hidden],.topp:has(>.tbk:not([hidden]))>.tillbaka{display:none}
.topp>:is(.tbk,.tillbaka):focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}`;

const face = (b, label) => { b.innerHTML = `${icon("pil-v")}<span></span>`; b.lastChild.textContent = say("Back"); b.setAttribute("aria-label", say(label)); b.title = say(label); };
/** Puts the button for the view in the row. Called when the card is built, before anything can fly in. */
export function backInRow(rotation) {
  const row = rotation.querySelector(".ram>.topp"), b = rotation.querySelector(".tbk"); if (!row || !b || b.parentNode === row) return;
  const st = document.createElement("style"); st.textContent = CSS; rotation.append(st);
  face(b, "Back to the view before flying in"); row.prepend(b);
}

export function returnTo(k) {
  const rotation = k.shadowRoot, row = rotation && rotation.querySelector(".ram>.topp"); if (!row || k._skBack) return;
  backInRow(rotation);
  const b = (k._skBack = document.createElement("button")); b.type = "button"; b.className = "tillbaka"; b.dataset.sg = "back"; b.setAttribute("aria-label", say("Back to the overview")); face(b, "Back to the overview");
  b.addEventListener("click", async () => {
    if (k._sheet?.v && !(await k._sheet.close({ silent: true }))) return;   // an open panel has an entry of its own in the history: this button leaves the house, it does not close the panel
    const start = (k._config && k._config.start) || "/";
    if (history.length > 1) history.back(); else { try { history.pushState(null, "", start); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); } catch (e) { location.href = start; } }
  });
  row.prepend(b);
}
