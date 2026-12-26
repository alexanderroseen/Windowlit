

import { say } from "./lang.js";
// Above the buttons that move the view (touch-camera.js sets the place as they open and rise), and away while something is moved: it lay on top of Save.
const CSS = `.tillbaka{position:absolute;right:16px;bottom:calc(72px + var(--sg-lagh,0px));z-index:5;display:inline-flex;align-items:center;gap:6px;min-width:44px;min-height:44px;padding:0 16px;margin:0;border:1px solid var(--sg-kant);border-radius:var(--sg-r-pill,999px);
  background:var(--sg-yta);color:var(--sg-text);font:inherit;font-weight:var(--sg-vikt-halv,600);font-size:var(--sg-fs-s,.875rem);cursor:pointer}
.inred .tillbaka,.tillbaka[hidden]{display:none}
.tillbaka:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}`;

export function returnTo(k) {
  const frame = k._frame_el, rotation = k.shadowRoot; if (!frame || !rotation || k._skBack) return;
  const st = document.createElement("style"); st.textContent = CSS; rotation.append(st);
  const b = (k._skBack = document.createElement("button")); b.type = "button"; b.className = "tillbaka"; b.setAttribute("aria-label", say("Back to the overview"));
  b.textContent = say("← Back");
  b.addEventListener("click", () => {
    const start = (k._config && k._config.start) || "/";
    if (history.length > 1) history.back(); else { try { history.pushState(null, "", start); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); } catch (e) { location.href = start; } }
  });
  frame.append(b);
}
