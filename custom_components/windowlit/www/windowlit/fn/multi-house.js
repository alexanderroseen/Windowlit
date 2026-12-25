

import { esc } from "../overview.js";
import { normPlan, PLAN_KEY } from "./planbuild.js";
import { say, why } from "./lang.js";

export const LIST = "sg_hus_lista", MAX = 8, ID = /^[a-z0-9]{1,12}$/;
const V = new URL(import.meta.url).search, SOURCE = () => import(new URL("../datasource.js" + V, import.meta.url).href);
const isId = (id) => typeof id === "string" && ID.test(id);   // a pattern alone takes undefined for the word "undefined"
export const isActive = () => { try { return isId(localStorage.sg_hus_id) ? localStorage.sg_hus_id : ""; } catch (e) { return ""; } };
export const newId = (nameLabel, itemList) => {
  const base = String(nameLabel).toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "").slice(0, 8) || "house";
  let id = base; for (let i = 2; itemList.some((h) => h.id === id); i++) id = base + i;
  return id;
};
export const normList = (v) => (Array.isArray(v) ? v.filter((h) => h && isId(h.id) && typeof h.nameLabel === "string" && h.nameLabel.trim()).slice(0, MAX).map((h) => ({ id: h.id, nameLabel: h.nameLabel.trim().slice(0, 40) })) : []);

export const startPlan = (nameLabel) => normPlan({ use: true, nameLabel, ceilHeight: 2.4, wallList: [["a", 0, 0, 6, 0], ["b", 6, 0, 6, 4], ["c", 6, 4, 0, 4], ["d", 0, 4, 0, 0]].map(([id, x1, z1, x2, z2]) => ({ id, a: [x1, z1], b: [x2, z2], t: 0.15, storey: 0, side: "outdoor" })), room: [{ id: "r1", nameLabel: say("Room {n}", { n: 1 }), p: [[0, 0], [6, 0], [6, 4], [0, 4]], storey: 0 }], openings: [{ id: "o1", wall: "a", type: "door", pos: 3 }] });
export async function plotHouse() {
  const { buildHouseEverything } = await import("./planbuild.js"); return buildHouseEverything(startPlan("New house"), {});
}
async function readList(k) { try { return normList(await k._readOut(LIST)); } catch (e) { return []; } }
const isMap = (v) => !!v && typeof v === "object" && !Array.isArray(v), filled = (v) => isMap(v) ? Object.keys(v).some((k) => !isMap(v[k]) || Object.keys(v[k]).length) : v !== null && v !== undefined;
const PROPOSALS = "sg_utkast" + "__forslag", OVERVIEW = "sg_oversikt", ofHouse = (x, id) => !!x && x.house === "#" + id;
/** What is saved for one house besides the main one: [{ key, name }] for its own keys, and { key, shared: true } for the keys of the home that keep something under the id of each house. */
export async function leftOf(k, id) {
  if (!isId(id)) throw new Error("The main house cannot be removed.");
  const S = await SOURCE(), out = [];
  await Promise.all(S.PER_HOUSE.map(async (key, i) => { if (filled(await k._readOut(key + "__" + id))) out[i] = { key, name: key === "sg_vaxter" ? "Plants" : S.KEYS[key].nameLabel }; }));
  const [P, O, R] = await Promise.all([PROPOSALS, OVERVIEW, S.POINT_KEY].map((key) => k._readOut(key))), any = (v, a, b) => [...(v?.[a] || []), ...(v?.[b] || [])].some((x) => ofHouse(x, id));
  if (any(P, "list", "gone")) out.push({ key: PROPOSALS, shared: true });
  if (O?.coolRooms && Object.hasOwn(O.coolRooms, id)) out.push({ key: OVERVIEW, shared: true });
  if (any(R, "points", "basket")) out.push({ key: S.POINT_KEY, shared: true });
  return out.filter(Boolean);
}
/** Restore points and trash from before the house was written down in them. While there is only the main house they are from there; when a house is removed nobody knows any more. */
const markOld = (v, house) => { let n = 0; for (const x of [...v.points, ...v.basket]) if (x.house === undefined) { x.house = house; n++; } return n; };
/** The drawing first and the list last, so that the list never names a house without a drawing. An id that another screen takes meanwhile is left to it. */
export async function create(k, nameLabel) {
  const itemList = normList(await k._readOut(LIST)), full = () => new Error(say("At most {n} houses.", { n: MAX })); if (itemList.length >= MAX) throw full();
  const n = String(nameLabel).trim().slice(0, 40); if (!n) throw new Error("Give the house a name.");
  const { planToStorage } = await import("./planbuild-format.js"), plan = planToStorage(startPlan(n)), taken = [...itemList];
  for (let left = 50; left; left--) {
    const id = newId(n, taken), key = PLAN_KEY + "__" + id; let free, state; taken.push({ id });
    if ((await leftOf(k, id)).length) continue;   // a house that was removed earlier left something under this id
    await k._others(key, (v) => { free = !Object.keys(v).length; return { write: free ? plan : null }; });
    if (!free) continue;
    await k._others(LIST, (l) => { state = l.length >= MAX ? "full" : l.some((h) => h.id === id) ? "taken" : ""; return { write: state ? null : [...l, { id, nameLabel: n }] }; }, normList);
    if (!state) {
      if (!itemList.length) { const S = await SOURCE(); await k._others(S.POINT_KEY, (v) => (markOld(v, "#") ? undefined : { write: null }), S.normPoints).catch((e) => console.warn("sg-hus-3d: the older restore points could not be marked", e)); }
      return id;
    }
    if (state === "full") { await k._writeTo(key, null); throw full(); }
  }
  throw new Error("Give the house another name.");
}
/** Removes a house and everything saved in it. The list first: if something cannot be deleted no new house ever gets it, as create() takes no id with anything left under it.
 *  Gives back how many parts could not be deleted. Null and not deleted: a home that was moved from Home Assistant's own storage would show the old copy again. */
export async function takeAway(k, id) {
  if (!isId(id)) throw new Error("The main house cannot be removed.");
  await k._others(LIST, (l) => ({ write: l.filter((h) => h.id !== id) }), normList);
  let left = 0; const S = await SOURCE(), not = (l) => (Array.isArray(l) ? l.filter((x) => !ofHouse(x, id)) : l), attempt = async (f) => { try { await f(); } catch (e) { left++; console.warn("sg-hus-3d: something of the removed house is left", e); } };
  const parts = await leftOf(k, id).catch((e) => { left++; console.warn("sg-hus-3d: what is left of the removed house could not be read", e); return []; });
  await attempt(() => k._others(S.POINT_KEY, (v) => (markOld(v, S.UNKNOWN_HOUSE) ? undefined : { write: null }), S.normPoints));
  for (const { key, shared } of parts) await attempt(() => {
    if (!shared) return k._writeTo(key + "__" + id, null);
    if (key === PROPOSALS) return k._others(key, (d) => ({ write: { ...d, list: not(d.list), gone: not(d.gone) } }));
    if (key === OVERVIEW) return k._others(key, (d) => { if (d.coolRooms) delete d.coolRooms[id]; });
    return k._others(key, (d) => ({ write: { ...d, points: not(d.points), basket: not(d.basket) } }), S.normPoints);
  });
  return left;
}
/** What the question before a removal says: the name of the house and every kind of thing that goes. */
export async function removeText(k, id, nameLabel) {
  const names = (await leftOf(k, id)).filter((x) => x.name).map((x) => say(x.name));
  return `${say("{a} and everything saved in it is removed, and you go back to the main house. The main house is not touched. This cannot be undone.", { a: nameLabel })}${names.length ? ` ${say("This is removed: {a}.", { a: names.join(", ") })}` : ""}`;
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
    if (b.dataset.husBort !== undefined) {
      const { ask } = await import("./style.js"), name = (itemList.find((h) => h.id === current) || { nameLabel: current }).nameLabel;
      try {
        if (!(await ask(k, { title: "Remove the house?", text: await removeText(k, current, name), ja: "Remove", no: "Cancel", dangerous: true }))) return;
        if (await takeAway(k, current)) rt.notify("The house is removed, but not everything in it could be deleted. No new house gets it.", true);
        swap(k, "");
      } catch (er) { rt.notify(why(er, "Could not remove the house."), true); }
    }
  };
}
