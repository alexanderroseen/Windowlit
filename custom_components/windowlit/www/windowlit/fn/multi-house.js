

import { esc } from "../overview.js";
import { normPlan, PLAN_KEY } from "./planbuild.js";
import { say, why } from "./lang.js";
import { ceilingHere, openingHere } from "./land-sizes.js";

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

export const startPlan = (nameLabel, h) => normPlan({ use: true, nameLabel, ceilHeight: ceilingHere(h), wallList: [["a", 0, 0, 6, 0], ["b", 6, 0, 6, 4], ["c", 6, 4, 0, 4], ["d", 0, 4, 0, 0]].map(([id, x1, z1, x2, z2]) => ({ id, a: [x1, z1], b: [x2, z2], t: 0.15, storey: 0, side: "outdoor" })), room: [{ id: "r1", nameLabel: say("Room {n}", { n: 1 }), p: [[0, 0], [6, 0], [6, 4], [0, 4]], storey: 0 }], openings: [{ id: "o1", wall: "a", type: "door", pos: 3, ...openingHere(h, "door") }] });
export async function plotHouse() {
  const { buildHouseEverything } = await import("./planbuild.js"); return buildHouseEverything(startPlan("New house"), {});
}
async function readList(k) { try { return normList(await k._readOut(LIST)); } catch (e) { return []; } }
const isMap = (v) => !!v && typeof v === "object" && !Array.isArray(v), filled = (v) => isMap(v) ? Object.keys(v).some((k) => !isMap(v[k]) || Object.keys(v[k]).length) : v !== null && v !== undefined;
const PROPOSALS = "sg_utkast" + "__forslag", TAKEN = [{ id: "forslag" }], OVERVIEW = "sg_oversikt", ofHouse = (x, id) => !!x && x.house === "#" + id;
/** What is saved for one house besides the main one: [{ key, name }] for its own keys, and { key, shared: true } for the keys of the home that keep something under the id of each house. */
export async function leftOf(k, id) {
  if (!isId(id)) throw new Error("The main house cannot be removed.");
  const S = await SOURCE(), out = [];
  await Promise.all(S.PER_HOUSE.map(async (key, i) => { if (filled(await k._readOut(S.houseKey(key, id)))) out[i] = { key, name: { sg_vaxter: "Plants", sg_ytor: "Custom surfaces and their pictures" }[key] || S.KEYS[key].nameLabel }; }));
  const [P, O, R] = await Promise.all([PROPOSALS, OVERVIEW, S.POINT_KEY].map((key) => k._readOut(key))), any = (v, a, b) => [...(v?.[a] || []), ...(v?.[b] || [])].some((x) => ofHouse(x, id));
  if (any(P, "list", "gone")) out.push({ key: PROPOSALS, shared: true });
  if (O?.coolRooms && Object.hasOwn(O.coolRooms, id)) out.push({ key: OVERVIEW, shared: true });
  if (any(R, "points", "basket")) out.push({ key: S.POINT_KEY, shared: true });
  return out.filter(Boolean);
}
// The pictures on floors, walls and other surfaces, and the ones under the drawing. (Pictures of people lie in another folder and belong to the home.)
const PICTURE = /media-source:\/\/media_source\/local\/sgytor\/[A-Za-z0-9_-]{1,60}\.jpg/g, FILE = /sgytor\/([A-Za-z0-9_-]{1,60}\.jpg)/g;
const picturesIn = (v) => JSON.stringify(v ?? null).match(PICTURE) || [];
/** The names of all picture files that something saved in the home still uses: every house in the list, the restore points and the trash. Throws when one of them cannot be read. */
async function picturesUsed(source, S) {   // read as the main house: a page that shows another one would read its own instead
  const main = source.inHouse(""), list = await main.readOut(LIST), ids = ["", ...(Array.isArray(list) ? list : []).map((h) => h && h.id).filter(isId)];
  const keys = new Set([...Object.keys(S.KEYS), PROPOSALS, ...ids.flatMap((id) => S.PER_HOUSE.map((key) => S.houseKey(key, id)))]);
  const values = await Promise.all([...keys].map((key) => main.readOut(key)));
  return new Set(values.flatMap((v) => [...JSON.stringify(v ?? null).matchAll(FILE)].map((m) => m[1])));
}
/** Is a picture used by something that is saved, in any house? True as well when that cannot be found out: a picture too many is better than one that is missing. */
export async function pictureIsUsed(k, media) {
  try { const source = await k._source(); return !source.inHouse || !!source.storage || (await picturesUsed(source, await SOURCE())).has(String(media).split("/").pop()); }
  catch (e) { console.warn("sg-hus-3d: a picture that was replaced is left", e); return true; }
}
/** Deletes the pictures of a house that is gone, but none that something else uses. Gives back how many were left because that could not be found out, or because Home Assistant did not delete them. */
async function dropPictures(k, S, pictures, sure) {
  if (!pictures.length) return 0;
  const h = k._hassLive || k._hass, source = k._source && (await k._source());
  if (!sure || !h || !h.callWS || !source || !source.inHouse || source.storage) return pictures.length;   // saved in the browser: what other browsers use cannot be seen from here
  let used, left = 0; try { used = await picturesUsed(source, S); } catch (e) { console.warn("sg-hus-3d: the pictures of the removed house are left", e); return pictures.length; }
  for (const media of pictures) {
    if (used.has(media.split("/").pop())) continue;
    try { await h.callWS({ type: "media_source/local_source/remove", media_content_id: media }); } catch (e) { left++; console.warn("sg-hus-3d: a picture of the removed house is left", media, e); }
  }
  return left;
}
/** Restore points and recycle bin from before the house was written down in them. While there is only the main house they are from there; when a house is removed nobody knows any more. */
const markOld = (v, house) => { let n = 0; for (const x of [...v.points, ...v.basket]) if (x.house === undefined) { x.house = house; n++; } return n; };
/** The drawing first and the list last, so that the list never names a house without a drawing. An id that another screen takes meanwhile is left to it. */
export async function create(k, nameLabel) {
  const itemList = normList(await k._readOut(LIST)), full = () => new Error(say("At most {n} houses.", { n: MAX })); if (itemList.length >= MAX) throw full();
  const n = String(nameLabel).trim().slice(0, 40); if (!n) throw new Error("Give the house a name.");
  const { planToStorage } = await import("./planbuild-format.js"), plan = planToStorage(startPlan(n, k._hassLive || k._hass)), taken = [...TAKEN, ...itemList];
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
 *  Gives back how many parts could not be deleted, and puts the number of pictures that were left in out.pictures. The pictures go last, when nothing of the house points at them. Null and not deleted: a home that was moved from Home Assistant's own storage would show the old copy again. */
export async function takeAway(k, id, out = {}) {
  if (!isId(id)) throw new Error("The main house cannot be removed.");
  const source = k._source && (await k._source()), here = !!source && source.house === id; if (here) source.leave?.(true);
  try { await k._others(LIST, (l) => ({ write: l.filter((h) => h.id !== id) }), normList); } catch (e) { if (here) source.leave?.(false); throw e; }
  let left = 0; const pictures = new Set(), S = await SOURCE(), not = (l) => (Array.isArray(l) ? l.filter((x) => !ofHouse(x, id)) : l), attempt = async (f) => { try { await f(); } catch (e) { left++; console.warn("sg-hus-3d: something of the removed house is left", e); } };
  const parts = await leftOf(k, id).catch((e) => { left++; console.warn("sg-hus-3d: what is left of the removed house could not be read", e); return []; });
  await attempt(async () => {
    for (const { key, shared } of parts) if (!shared) picturesIn(await k._readOut(S.houseKey(key, id))).forEach((m) => pictures.add(m));
    const v = (await k._readOut(S.POINT_KEY)) || {}; picturesIn([...(v.points || []), ...(v.basket || [])].filter((x) => ofHouse(x, id))).forEach((m) => pictures.add(m));
  });
  await attempt(() => k._others(S.POINT_KEY, (v) => (markOld(v, S.UNKNOWN_HOUSE) ? undefined : { write: null }), S.normPoints));
  for (const { key, shared } of parts) await attempt(() => {
    if (!shared) return k._writeTo(S.houseKey(key, id), null);
    if (key === PROPOSALS) return k._others(key, (d) => ({ write: { ...d, list: not(d.list), gone: not(d.gone) } }));
    if (key === OVERVIEW) return k._others(key, (d) => { if (d.coolRooms) delete d.coolRooms[id]; });
    return k._others(key, (d) => ({ write: { ...d, points: not(d.points), basket: not(d.basket) } }), S.normPoints);
  });
  out.pictures = await dropPictures(k, S, [...pictures], !left);
  return left;
}
/** What the question before a removal says: the name of the house and every kind of thing that goes. */
export async function removeText(k, id, nameLabel) {
  const names = (await leftOf(k, id)).filter((x) => x.name).map((x) => say(x.name));
  return `${say("{a} and everything saved in it is removed, and you go back to the main house. The main house is not touched. This cannot be undone.", { a: nameLabel })}${names.length ? ` ${say("This is removed: {a}.", { a: names.join(", ") })}` : ""}`;
}
/** What to say after a removal, or "" when everything went as it should. */
export const leftText = (left, pictures) => [left && say("The house is removed, but not everything in it could be deleted. No new house gets it."),
  pictures && say("Pictures left in Home Assistant's media folder (sgytor): {n}. It was not certain that nothing else uses them, or they could not be deleted.", { n: pictures })].filter(Boolean).join(" ");
/** The 3D card on the page, for a question that did not begin in it. Cards lie inside the shadow roots of the dashboard. */
function cardOn(root) {
  for (const e of root.querySelectorAll("*")) { if (!e.shadowRoot) continue; if (typeof e._sourceRaw === "function") return e; const c = cardOn(e.shadowRoot); if (c) return c; }
  return null;
}
let asked = null, declined = false;
/** The house on the page was removed on another screen: says so and offers the main house. One question, however many cards and tries to save there are.
 *  After "Not now" it comes back when somebody tries to change something, but not when the page saves by itself. */
export function removed(name, k = typeof document === "undefined" ? null : cardOn(document)) {
  if (!k || (declined && globalThis.navigator?.userActivity?.isActive === false)) return Promise.resolve(false);
  return (asked ||= (async () => {
    const { ask } = await import("./style.js"), ja = await ask(k, { title: "The house has been removed", ja: "Show the main house", no: "Not now",
      text: say("{a} was removed on another screen. What you see is how it looked before, and nothing more is saved in it.", { a: name || say("This house") }) });
    declined = !ja; if (ja) await swap(k, ""); return ja;
  })().finally(() => { asked = null; }));
}
export async function swap(k, id) {
  try { if (id) localStorage.sg_hus_id = id; else localStorage.removeItem("sg_hus_id"); } catch (e) { return; }
  const { loadAbout } = await import("./version.js"); loadAbout(k);
}

export async function draw(rt) {
  const f = rt.dlg && rt.dlg.querySelector(".rthus-f"); if (!f || f.dataset.k) return; f.dataset.k = "1";
  const k = rt.k, source = k._source && (await k._source());
  if (source && !source.inHouse) {   // MQTT and the demo save under one name for the whole home: a house made there would show the main house and save in it
    f.innerHTML = `<legend>House</legend><p class="rthj">${source.type === "mqtt" ? "Over MQTT there is only one house. Several houses need Home Assistant, which saves each one on its own." : "The demo has only one house. Several houses need Home Assistant."}</p>
      ${isActive() ? `<div class="rtrad"><button type="button" class="rtk" data-hus-main>Show the main house</button></div>` : ""}`;   // chosen before this was hidden
    f.onclick = (e) => { if (e.target.closest("[data-hus-main]")) swap(k, ""); };
    return;
  }
  const itemList = await readList(k), current = isActive(), admin = !!(source && source.canWriteTo());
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
        const out = {}, text = leftText(await takeAway(k, current, out), out.pictures);
        if (text) await ask(k, { title: "The house has been removed", text, choice: [{ id: true, text: "Show the main house", ja: true }] });   // the page is loaded again after this: a line in the drawer would not be read
        swap(k, "");
      } catch (er) { rt.notify(why(er, "Could not remove the house."), true); }
    }
  };
}
