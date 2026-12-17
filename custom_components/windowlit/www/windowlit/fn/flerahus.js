// FLERA-HUS (ägaren 2026-12-15): ett till hus (sommarstuga, flera fastigheter) för att kunna prova byggläget utan att röra huvudhuset.
// Aktivt hus per skärm = localStorage sg_hus_id ("" = huvudhuset). Husets nycklar (datakalla.js HUS_NYCKLAR) får suffix __<id>; listan över
// hus ligger i sg_hus_lista = [{ id, namn }]. Bara admin skapar och tar bort hus. Ett annat hus visar aldrig huvudhusets modell (tomtHus).
// Gäller inte: grannskapet (sg_grannskap, hemmets läge) och återställningspunkterna delas av alla hus.
import { esc } from "../oversikt.js";
import { normPlan, PLAN_KEY } from "./planbygge.js";

export const LIST = "sg_hus_lista", MAX = 8, ID = /^[a-z0-9]{1,12}$/;
export const isActive = () => { try { return ID.test(localStorage.sg_hus_id) ? localStorage.sg_hus_id : ""; } catch (e) { return ""; } };
export const newId = (nameLabel, itemList) => {
  const base = String(nameLabel).toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "").slice(0, 8) || "house";
  let id = base; for (let i = 2; itemList.some((h) => h.id === id); i++) id = base + i;
  return id;
};
export const normList = (v) => (Array.isArray(v) ? v.filter((h) => h && ID.test(h.id) && typeof h.nameLabel === "string" && h.nameLabel.trim()).slice(0, MAX).map((h) => ({ id: h.id, nameLabel: h.nameLabel.trim().slice(0, 40) })) : []);
// en liten stuga att börja från: fyra väggar och ett rum, visas direkt i 3D
export const startPlan = (nameLabel) => normPlan({ use: true, nameLabel, ceilHeight: 2.4, wallList: [["a", 0, 0, 6, 0], ["b", 6, 0, 6, 4], ["c", 6, 4, 0, 4], ["d", 0, 4, 0, 0]].map(([id, x1, z1, x2, z2]) => ({ id, a: [x1, z1], b: [x2, z2], t: 0.15, storey: 0, side: "outdoor" })), room: [{ id: "r1", nameLabel: "Stugan", p: [[0, 0], [6, 0], [6, 4], [0, 4]], storey: 0 }], openings: [{ id: "o1", wall: "a", type: "door", pos: 3 }] });
export async function plotHouse() {   // kortet: det aktiva huset har ingen ritning ännu (eller visning av) → startstugan
  const { buildHouseEverything } = await import("./planbygge.js"); return buildHouseEverything(startPlan("Nytt hus"), {});
}
async function readList(k) { try { return normList(await k._readOut(LIST)); } catch (e) { return []; } }
export async function create(k, nameLabel) {   // → id; kastar om det inte går
  const itemList = await readList(k); if (itemList.length >= MAX) throw new Error("Högst " + MAX + " hus.");
  const n = String(nameLabel).trim().slice(0, 40); if (!n) throw new Error("Ge huset ett namn.");
  const id = newId(n, itemList), { planToStorage } = await import("./planbygge-format.js");
  await k._writeTo(PLAN_KEY + "__" + id, planToStorage(startPlan(n)));   // först planen, sedan listan: ett hus utan plan visas som startstugan
  await k._writeTo(LIST, [...itemList, { id, nameLabel: n }]);
  return id;
}
export async function takeAway(k, id) {
  const itemList = await readList(k); await k._writeTo(LIST, itemList.filter((h) => h.id !== id)); await k._writeTo(PLAN_KEY + "__" + id, null);
}
export async function swap(k, id) {
  try { if (id) localStorage.sg_hus_id = id; else localStorage.removeItem("sg_hus_id"); } catch (e) { return; }
  const { loadAbout } = await import("./version.js"); loadAbout(k);
}

// fältet "Hus" överst i Husritaren (rt = ritaren)
export async function draw(rt) {
  const f = rt.dlg && rt.dlg.querySelector(".rthus-f"); if (!f || f.dataset.k) return; f.dataset.k = "1";
  const k = rt.k, itemList = await readList(k), current = isActive(), admin = !!(k._source && (await k._source()).canWriteTo());
  f.innerHTML = `<legend>Hus</legend><label for="rthus">Visar<select id="rthus"><option value="">Huvudhuset</option>${itemList.map((h) => `<option value="${esc(h.id)}"${h.id === current ? " selected" : ""}>${esc(h.nameLabel)}</option>`).join("")}</select></label>
    ${admin ? `<label for="rthusn">Nytt hus (till exempel sommarstuga)<input id="rthusn" maxlength="40" autocomplete="off"></label><div class="rtrad"><button type="button" class="rtk" data-hus-ny>Skapa hus</button>${current ? `<button type="button" class="rtk" data-hus-bort>Ta bort det här huset</button>` : ""}</div>` : ""}
    <p class="rthj">Varje hus har egen ritning, egna föremål och lampor. Huvudhuset rörs inte.</p>`;
  f.onchange = (e) => { if (e.target.id === "rthus") swap(k, e.target.value); };
  f.onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.husNy !== undefined) { try { const id = await create(k, f.querySelector("#rthusn").value); rt.notify("Huset är skapat."); swap(k, id); } catch (er) { rt.notify(er.message || "Kunde inte skapa huset.", true); } }
    if (b.dataset.husBort !== undefined) { const { ask } = await import("./stil.js"); if (await ask(k, { title: "Ta bort huset?", text: "Ritningen för det här huset tas bort och du går tillbaka till huvudhuset. Det går inte att ångra.", ja: "Ta bort", no: "Avbryt", dangerous: true })) { await takeAway(k, current); swap(k, ""); } }
  };
}
