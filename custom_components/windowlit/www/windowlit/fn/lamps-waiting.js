// Lights that Home Assistant has but that are in no drawn room and have no saved position. They wait in a row beside the house
// and are drawn only while lamps are being placed: a lamp in the wrong spot says something that is not true.
import { byName } from "./lang.js";
import { canPlace, openPlace } from "./area-button.js";
const GAP = 0.6, ROW = 20;

/** The place [x, z] of waiting lamp number i: beside the drawn rooms, never in a wall or a room. */
export function waitingPlace(rooms, i) {
  const B = (rooms || []).map((r) => r.box).filter((b) => b && b.every(Number.isFinite)), least = (n) => (B.length ? Math.min(...B.map((b) => b[n])) : 0), x = least(0), z = least(1);
  return [x - 1.5 - GAP * Math.floor(i / ROW), z + GAP * (i % ROW)];
}
export const waiting = (card) => Object.values(card._newerL || {}).filter((L) => L.waits);
/** Shows the waiting lamps while lamps are placed or shown as a layer, and hides them otherwise. */
export function showWaiting(card) {
  const on = !!(card._lampMove || card._entOnCat("lamps"));
  for (const L of waiting(card)) for (const m of L.meshes) m.visible = on;
  if (waiting(card).length) linkRow(card).catch((e) => console.error("windowlit: lamps without a room", e));
}
/** The lamp has been given a place by someone. */
export function placed(L) { if (L && L.waits) { L.waits = false; for (const m of L.meshes) m.visible = true; } }

const lacking = (card) => waiting(card).filter((L) => !L.garden);
/** The waiting lamps by what they lack. An area has a name but no drawn room: the room can be linked to it. Without an area the lamp must get one first. */
export function waitingGroups(card) {
  const h = card._hass || {}, by = new Map();
  for (const L of lacking(card)) {
    const e = (h.entities || {})[L.ent] || {}, device = e.device_id || null, area = e.area_id || ((h.devices || {})[device] || {}).area_id || null;
    if (!by.has(area)) by.set(area, { area, name: area ? ((h.areas || {})[area] || {}).name || area : "", lamps: [] });
    by.get(area).lamps.push({ ent: L.ent, name: L.lampName || L.ent, device });
  }
  return [...by.values()].sort((a, b) => !a.area - !b.area || byName(a.name, b.name));
}
/** Opens the house planner on one of its tabs: "room" for names and areas, "draw" for walls, doors and windows. */
export async function openPlanner(card, tab, from) {
  const F = card._fn; let m = F.activeOnes.get("designer");
  if (!m) { await F.assignSeveral({ designer: true }); m = F.activeOnes.get("designer"); }
  if (m) return m.openUp(tab, from);
  card._message("The drawing tool could not be opened. Try again."); setTimeout(() => card._message(""), 4000);
}
/** Lists the lamps without a room and leads to where each is connected: the rooms in the house planner, or the device in Home Assistant. */
export async function openWaiting(card, from, openUpDialog) {
  const { t } = await import("./lang.js"), h = card._hass, esc = card._twinHelp().esc, admin = card.isAdmin(), groups = waitingGroups(card), T = (s, v) => esc(t(h, s, v));
  const link = (to, text, about) => (admin ? `<button type="button" data-tv="${esc(to)}" aria-label="${esc(text)}: ${esc(about)}">${esc(text)}</button>` : "");
  const html = `<p class="sam">${T("These lights are not shown in the house, because their area in Home Assistant does not belong to a drawn room.")}${admin ? "" : " " + T("Only an administrator can change this.")}</p>` + groups.map((g) => (g.area
    ? `<h3 class="tvh3">${T("Area: {a}", { a: g.name })}</h3><ul class="tvpunkter"><li><span>${g.lamps.map((l) => esc(l.name)).join(", ")}</span>${link("rooms", t(h, "Choose the room"), g.name)}</li></ul>`
    : `<h3 class="tvh3">${T("No area in Home Assistant")}</h3><ul class="tvpunkter">${g.lamps.map((l) => `<li><span>${esc(l.name)}</span>${link("area:" + l.ent, t(h, "Choose the area"), l.name)}</li>`).join("")}</ul>`)).join("");
  openUpDialog ||= (await import(new URL("../twin.js" + new URL(import.meta.url).search, import.meta.url).href)).openUpDialog;
  const dlg = openUpDialog(card, from, t(h, "Lights without a room")), choice = await dlg.content(html, [["close", t(h, "Close")]]);
  if (!choice || choice === "close") return;
  dlg.close();
  if (choice === "rooms") return openPlanner(card, "room", from);
  const l = groups.flatMap((g) => g.lamps).find((x) => "area:" + x.ent === choice); if (!l) return;
  if (canPlace(card) && (await openPlace(card, l.ent))) return;
  if (!l.device) return card._moreInfo(l.ent);
  history.pushState(null, "", "/config/devices/device/" + encodeURIComponent(l.device)); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
}

/** Makes the words in the note a button and leaves the rest as text. False when they are not there. */
export function linkText(note, words, make) {
  const n = note && [...note.childNodes].find((x) => x.nodeType === 3 && x.textContent.includes(words)); if (!n) return false;
  const i = n.textContent.indexOf(words); note.replaceChildren(...[n.textContent.slice(0, i), make(words), n.textContent.slice(i + words.length)].filter((x) => x !== "")); return true;
}
// The control panel (ui/styrpanel.js) writes its line about the lights as text, and writes all of it anew when something changes.
async function linkRow(card) {
  const el = card.shadowRoot && card.shadowRoot.querySelector(".sgber"); if (!el || card._waitRow === el) return;
  card._waitRow = el; const { t } = await import("./lang.js"); let held = false;
  const css = document.createElement("style"); css.textContent = ".sgvantar{font:inherit;color:inherit;background:none;border:0;padding:0 4px;min-height:44px;min-width:44px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}.sgvantar:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-2px}"; el.after(css);
  const make = (words) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "sgvantar"; b.textContent = words; b.setAttribute("aria-haspopup", "dialog");
    b.addEventListener("click", () => openWaiting(card, b).catch((e) => console.error("windowlit: lamps without a room", e)));
    b.addEventListener("focus", () => { held = true; }); b.addEventListener("blur", () => queueMicrotask(() => { if (b.isConnected) held = false; }));
    return b;
  };
  const link = () => {
    const n = lacking(card).length, now = el.querySelector(".sgvantar"); if (!n || now) return;
    if (linkText(el.querySelector("#sgber-lyser .not"), t(card._hass, "{n} lights without a room", { n }), make) && held && !card.shadowRoot.activeElement) el.querySelector(".sgvantar").focus({ preventScroll: true });
  };
  new MutationObserver(link).observe(el, { childList: true, subtree: true }); link();
}
