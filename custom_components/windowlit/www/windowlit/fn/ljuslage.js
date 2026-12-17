// LJL-1 Ljus på natten: Tydligt (förval, natten lyfts) eller Verkligt. Samma val i Inställningar → Utseende och → Skärmsläckare;
// huset och skärmsläckaren på skärmen delar det (localStorage "sg_ljuslage", läses av ljuslyft() i ljusbudget.js). Lat-laddad.
const LS = "sg_ljuslage";
const now = () => { try { const v = localStorage.getItem(LS); return v === "verkligt" || v === "extra" ? v : "tydligt"; } catch (e) { return "tydligt"; } };
export function mount(setting, el) {
  const v = now();
  el.innerHTML = `<div class="fnval"><label for="fnljus">Ljus på natten:</label><select id="fnljus">${[["tydligt", "Tydligt"], ["extra", "Extra tydligt"], ["verkligt", "Verkligt"]].map(([id, n]) => `<option value="${id}"${id === v ? " selected" : ""}>${n}</option>`).join("")}</select></div>
    <p class="fnom">Tydligt gör natten ljusare så att huset syns. Extra tydligt lyfter ännu mer. Verkligt är mörkt som ute. Gäller både huset och skärmsläckaren på den här skärmen.</p>`;
  el.querySelector("select").addEventListener("change", (e) => {
    e.stopPropagation();
    try { localStorage.setItem(LS, e.target.value); } catch (x) { return setting.status("Går inte att spara i den här webbläsaren."); }
    setting.k._apply(); setting.status(`Ljus på natten: ${e.target.selectedOptions[0].textContent}.`);
  });
}
