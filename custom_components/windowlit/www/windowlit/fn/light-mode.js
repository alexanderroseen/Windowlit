

import { say } from "./lang.js";

const LS = "sg_ljuslage";
const now = () => { try { const v = localStorage.getItem(LS); return v === "verkligt" || v === "extra" ? v : "tydligt"; } catch (e) { return "tydligt"; } };
export function mount(setting, el) {
  const v = now();
  el.innerHTML = `<div class="fnval"><label for="fnljus">Light at night:</label><select id="fnljus">${[["tydligt", "Clear"], ["extra", "Extra clear"], ["verkligt", "Realistic"]].map(([id, n]) => `<option value="${id}"${id === v ? " selected" : ""}>${n}</option>`).join("")}</select></div>
    <p class="fnom">Clear makes the night brighter so the house is visible. Extra clear lifts even more. Realistic is as dark as outside. Applies to both the house and the screensaver on this screen.</p>`;
  el.querySelector("select").addEventListener("change", (e) => {
    e.stopPropagation();
    try { localStorage.setItem(LS, e.target.value); } catch (x) { return setting.status("Cannot be saved in this browser."); }
    setting.k._apply(); setting.status(say("Light at night: {a}.", { a: e.target.selectedOptions[0].textContent.toLowerCase() }));
  });
}
