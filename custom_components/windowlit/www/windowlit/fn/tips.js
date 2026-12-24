


import { icon } from "./icons.js";
import { say } from "./lang.js";

const LS = "sg_tips_stangd";
const CSS = `:host([data-design="2"]) .tips[data-stangd]{display:none}`;
export default {
  start(ctx) {
    this.ctx = ctx; const t = (this.t = ctx.rotation.querySelector(".tips")); t.hidden = false;
    // A phone has no mouse and no keyboard: one short line there. The whole text is in Settings.
    if (!t._sgFull && matchMedia("(pointer:coarse) and (hover:none)").matches) { t._sgFull = t.textContent; t.textContent = say("Pinch to zoom, turn with two fingers") + "."; }
    try { if (localStorage.getItem(LS)) t.dataset.stangd = ""; } catch (e) {   }
    if (!t.querySelector(".sg-tips-x")) {
      const st = document.createElement("style"); st.textContent = CSS; ctx.rotation.append(st);
      const b = document.createElement("button"); b.type = "button"; b.className = "sg-tips-x"; b.setAttribute("aria-label", "Close the tip (still in Settings)");
      b.innerHTML = icon("x");
      b.addEventListener("click", () => {
        t.dataset.stangd = ""; try { localStorage.setItem(LS, "1"); } catch (e) {   }
        const f = ctx.rotation.querySelector(".sglr [aria-selected=true]") || ctx.rotation.querySelector("canvas"); if (f) f.focus({ preventScroll: true });
      });
      t.append(b);
    }
  },
  stop() { this.ctx.rotation.querySelector(".tips").hidden = true; },
};
