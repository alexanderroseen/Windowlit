

import { esc } from "../overview.js";
import { normPlan, PLAN_KEY } from "./planbuild.js";
import { say, why } from "./lang.js";

export const LIST = "sg_hus_lista", MAX = 8, ID = /^[a-z0-9]{1,12}$/;
export const isActive = () => { try { return ID.test(localStorage.sg_hus_id) ? localStorage.sg_hus_id : ""; } catch (e) { return ""; } };
export const newId = (nameLabel, itemList) => {
  const base = String(nameLabel).toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "").slice(0, 8) || "house";
  let id = base; for (let i = 2; itemList.some((h) => h.id === id); i++) id = base + i;
  return id;
};
export const normList = (v) => (Array.isArray(v) ? v.filter((h) => h && ID.test(h.id) && typeof h.nameLabel === "string" && h.nameLabel.trim()).slice(0, MAX).map((h) => ({ id: h.id, nameLabel: h.nameLabel.trim().slice(0, 40) })) : []);

export const startPlan = (nameLabel) => normPlan({ use: true, nameLabel, ceilHeight: 2.4, wallList: [["a", 0, 0, 6, 0], ["b", 6, 0, 6, 4], ["c", 6, 4, 0, 4], ["d", 0, 4, 0, 0]].map(([id, x1, z1, x2, z2]) => ({ id, a: [x1, z1], b: [x2, z2], t: 0.15, storey: 0, side: "outdoor" })), room: [{ id: "r1", nameLabel: say("Room {n}", { n: 1 }), p: [[0, 0], [6, 0], [6, 4], [0, 4]], storey: 0 }], openings: [{ id: "o1", wall: "a", type: "door", pos: 3 }] });
export async function plotHouse() {
  const { buildHouseEverything } = await import("./planbuild.js"); return buildHouseEverything(startPlan("New house"), {});
}
async function readList(k) { try { return normList(await k._readOut(LIST)); } catch (e) { return []; } }
export async function create(k, nameLabel) {
  const itemList = await readList(k); if (itemList.length >= MAX) throw new Error(say("At most {n} houses.", { n: MAX }));
  const n = String(nameLabel).trim().slice(0, 40); if (!n) throw new Error("Give the house a name.");
  const id = newId(n, itemList), { planToStorage } = await import("./planbuild-format.js");
  await k._writeTo(PLAN_KEY + "__" + id, planToStorage(startPlan(n)));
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

export async function draw(rt) {
  const f = rt.dlg && rt.dlg.querySelector(".rthus-f"); if (!f || f.dataset.k) return; f.dataset.k = "1";
  const k = rt.k, itemList = await readList(k), current = isActive(), admin = !!(k._source && (await k._source()).canWriteTo());
  f.innerHTML = `<legend>House</legend><label for="rthus">Showing<select id="rthus"><option value="">The main house</option>${itemList.map((h) => `<option value="${esc(h.id)}"${h.id === current ? " selected" : ""}>${esc(h.nameLabel)}</option>`).join("")}</select></label>
    ${admin ? `<label for="rthusn">New house (for example summer cottage)<input id="rthusn" maxlength="40" autocomplete="off"></label><div class="rtrad"><button type="button" class="rtk" data-hus-ny>Create house</button>${current ? `<button type="button" class="rtk" data-hus-bort>Remove this house</button>` : ""}</div>` : ""}
    <p class="rthj">Each house has its own drawing, its own items and lamps. The main house is not touched.</p>`;
  f.onchange = (e) => { if (e.target.id === "rthus") swap(k, e.target.value); };
  f.onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.husNy !== undefined) { try { const id = await create(k, f.querySelector("#rthusn").value); rt.notify("The house has been created."); swap(k, id); } catch (er) { rt.notify(why(er, "Could not create the house."), true); } }
    if (b.dataset.husBort !== undefined) { const { ask } = await import("./style.js"); if (await ask(k, { title: "Remove the house?", text: "The drawing for this house is removed and you go back to the main house. This cannot be undone.", ja: "Remove", no: "Cancel", dangerous: true })) { await takeAway(k, current); swap(k, ""); } }
  };
}
