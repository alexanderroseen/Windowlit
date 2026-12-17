


import { icon } from "./icons.js";

const LS = "sg_tips_stangd";
const CSS = `:host([data-design="2"]) .tips[data-stangd]{display:none}`;
export default {
  start(ctx) {
    this.ctx = ctx; const t = (this.t = ctx.rotation.querySelector(".tips")); t.hidden = false;
    try { if (localStorage.getItem(LS)) t.dataset.stangd = ""; } catch (e) {   }
    if (!t.querySelector(".sg-tips-x")) {
      const st = document.createElement("style"); st.textContent = CSS; ctx.rotation.append(st);
      const b = document.createElement("button"); b.type = "button"; b.className = "sg-tips-x"; b.setAttribute("aria-label", "Stäng tipset (finns kvar i Inställningar)");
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
