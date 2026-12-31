/** Move: a list of the lights, plants and devices that can be moved, room by room. What is shown only as a symbol in the picture can this way be chosen with a keyboard or a screen reader too. */
import { say, byNumber } from "./lang.js";
import { FM_ID, canBeMoved } from "./kit.js";

const order = (a, b) => byNumber(a, b);

/** The lamps that are things in the house, [[entity, lamp]]: those out of the catalogue, and the house's own on a wall and in the ceiling. They are moved like furniture. */
export const lampThings = (card) => (card._lampFm || []).filter(([e, L]) => e.startsWith("light.") && FM_ID.test(L.nameLabel) && ((card._fmStorage || {})[L.nameLabel] || canBeMoved(card._data, L.nameLabel)));

/** What can be moved right now: [{ type, id, name, room }]. A thing without a place in the picture, or hidden by the person, is left out. */
export function movable(card) {
  const out = [], add = (type, id, name) => {
    if (card._isHidden && card._isHidden(type, id)) return;
    const p = card._finPlace(type, id); if (!p) return;
    const r = card._roomAt(p.x, p.z, p.y);
    if (r && card._storey != null && (r.storey || 0) !== card._storey) return;   // on a floor that is not shown
    out.push({ type, id, name: String(name || id), room: r ? r.nameLabel || "" : null });
  };
  if (card._lampMove) for (const id of (card._lampM || new Map()).keys()) add("lamp", id, card._name(id));
  if (card._lampMove) for (const [ent, L] of lampThings(card)) {
    if (card._isHidden && card._isHidden("lamp", ent)) continue;
    const r = L.out ? null : L.room || card._roomAt(L.c0.x, L.c0.z, L.c0.y);
    if (!r || card._storey == null || (r.storey || 0) === card._storey) out.push({ type: "thing", id: L.nameLabel, name: String(L.item?.nameLabel || card._name(ent)), room: r ? r.nameLabel || "" : null });
  }
  if (card._plantMove) for (const [id, v] of Object.entries(card._plantData || {})) add("plantItem", id, [v.type, v.nameLabel].filter(Boolean).join(" "));
  if (card._zbMove) for (const [id, v] of Object.entries(card._zbData || {})) add("zb", id, v.nameLabel);
  if (card._entMove) for (const [id, m] of card._entMesh || new Map()) if (m.visible) add("ent", id, m.userData.nameLabel);
  return out;
}

/** The same things in groups: the rooms in order of name, the garden last. */
export function byRoom(things, garden) {
  const groups = new Map();
  for (const x of things) { if (!groups.has(x.room)) groups.set(x.room, []); groups.get(x.room).push(x); }
  return [...groups].sort(([a], [b]) => (a === null) - (b === null) || order(a || "", b || ""))
    .map(([room, list]) => ({ name: room === null ? garden : room, list: list.sort((a, b) => order(a.name, b.name)) }));
}

/** Turns the picture only when the thing is outside it or behind the camera. */
function bringIntoView(card, x) {
  const p = card._finPlace(x.type, x.id), c = card._canvas; if (!p || !c) return;
  if (card._roomAt(p.x, p.z, p.y) && card._displayMode !== 1 && card._assignDisplayMode) card._assignDisplayMode(1, !card._withoutMotion());
  const at = card._handDisplay(p), edge = 24;
  if (!at || at[0] < edge || at[1] < edge || at[0] > c.clientWidth - edge || at[1] > c.clientHeight - edge) card._flyTo(p.x, p.z, 8);
}

/** The row with the list. sync() is called whenever something in move mode has changed. */
export function moveList(card, keyDelay) {
  const el = document.createElement("label"); el.className = "plrum pllista"; el.hidden = true;
  el.innerHTML = '<span>Choose</span><select aria-label="Choose what to move"></select>';
  const list = el.querySelector("select"), key = (x) => `${x.type}|${x.id}`; let sig = "", things = [];
  keyDelay(list, () => {
    const x = things.find((q) => key(q) === list.value); if (!x) return;
    if (x.type === "thing") { card._move.lampThing(x.id); return; }
    bringIntoView(card, x); card._multiShow(x.type, x.id);
  });
  const sync = () => {
    // held: a piece of furniture is being moved, and this list would stand there empty
    const fm = card._fmActive, held = !!(fm && fm.turnedOn && fm.draft && fm.draft.type), on = !held && !!(card._lampMove || card._plantMove || card._zbMove || card._entMove); if (!on) { if (!el.hidden) el.hidden = true; sig = ""; things = []; return; }
    if (list.matches(":focus")) return;   // a list that changes under the person's fingers loses the place
    things = movable(card); if (el.hidden !== !things.length) el.hidden = !things.length;
    const now = things.map((x) => `${key(x)}|${x.name}|${x.room}`).join("\n");
    if (now !== sig) {
      sig = now;
      list.replaceChildren(new Option(say("Choose what to move"), ""), ...byRoom(things, say("The garden")).map((g) => { const o = document.createElement("optgroup"); o.label = g.name || say("Room"); o.append(...g.list.map((x) => new Option(x.name, key(x)))); return o; }));
    }
    const v = card._pickedNow(), want = v && things.some((x) => key(x) === key(v)) ? key(v) : ""; if (list.value !== want) list.value = want;
  };
  return { el, sync };
}
