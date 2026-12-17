// Hjälptext (PLAN-3D fas 0): raden om hur man vrider och zoomar.
// PR-3 (PRODUKT-15): med designflaggan är den ett engångstips med ✕. Stängt sparas på webbläsaren (sg_tips_stangd);
// texten finns kvar i Inställningar → "Så styr du bilden". Utan flaggan syns raden som förut.
import { icon } from "./ikoner.js";

const LS = "sg_tips_stangd";
const CSS = `:host([data-design="2"]) .tips[data-stangd]{display:none}`;
export default {
  start(ctx) {
    this.ctx = ctx; const t = (this.t = ctx.rotation.querySelector(".tips")); t.hidden = false;
    try { if (localStorage.getItem(LS)) t.dataset.stangd = ""; } catch (e) { /* privat läge: tipset visas */ }
    if (!t.querySelector(".sg-tips-x")) {
      const st = document.createElement("style"); st.textContent = CSS; ctx.rotation.append(st);   // inte i .tips: Inställningar läser dess text
      const b = document.createElement("button"); b.type = "button"; b.className = "sg-tips-x"; b.setAttribute("aria-label", "Stäng tipset (finns kvar i Inställningar)");
      b.innerHTML = icon("x");
      b.addEventListener("click", () => {
        t.dataset.stangd = ""; try { localStorage.setItem(LS, "1"); } catch (e) { /* gäller tills sidan laddas om */ }
        const f = ctx.rotation.querySelector(".sglr [aria-selected=true]") || ctx.rotation.querySelector("canvas"); if (f) f.focus({ preventScroll: true });   // fokus faller inte till sidan
      });
      t.append(b);
    }
  },
  stop() { this.ctx.rotation.querySelector(".tips").hidden = true; },
};
