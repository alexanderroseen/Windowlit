

import { say, byName } from "./lang.js";

const KEY = "sg_omraden";
const safe = (id) => String(id || "").toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 60);

export function areasOf(rooms) {
  const out = new Map();
  for (const r of rooms || []) { const id = safe(r.area_id || r.id), nameLabel = String(r.nameLabel || r.id).slice(0, 80); if (id && !out.has(id)) out.set(id, { id, nameLabel }); }
  return [...out.values()].sort((a, b) => byName(a.nameLabel, b.nameLabel));
}

export function deviceRows(devices, areas, max = 200) {
  const known = new Set(areas.map((a) => a.id));
  return Object.values(devices || {}).map((d) => ({ id: d.id, nameLabel: String(d.name_by_user || d.name || d.id), area: known.has(d.area_id) ? d.area_id : "" }))
    .sort((a, b) => (a.area ? 1 : 0) - (b.area ? 1 : 0) || byName(a.nameLabel, b.nameLabel)).slice(0, max);
}

export function assignRooms(doc, picks, areas) {
  const base = doc && typeof doc === "object" ? doc : {}, room = { ...base.room }, deviceList = { ...base.deviceList };
  for (const [id, area] of Object.entries(picks)) {
    const a = areas.find((x) => x.id === area);
    if (!area) delete deviceList[id]; else if (a) { Object.defineProperty(deviceList, id, {value:a.id, enumerable:true, configurable:true}); room[a.id] = { ...room[a.id], nameLabel: a.nameLabel }; }
  }
  return { ...base, room, deviceList };
}

export async function show(card, button, { openUpDialog }) {
  if (!card.isAdmin() || !card._hass?.mqtt) return;
  const esc = card._twinHelp().esc, areas = areasOf(card._room), rows = deviceRows(card._hass && card._hass.devices, areas);
  const dlg = openUpDialog(card, button, "Rooms for the devices", true);
  if (!rows.length || !areas.length) { dlg.content(`<p class="sam">${rows.length ? "The house has no rooms yet. Draw a room first." : "No devices have been found on the broker yet."}</p>`, [["close", "Close"]]); return; }
  const left = rows.filter((r) => !r.area).length;
  const options = (sel) => `<option value="">No room</option>${areas.map((a) => `<option value="${a.id}"${a.id === sel ? " selected" : ""}>${esc(a.nameLabel)}</option>`).join("")}`;
  const html = `<p class="sam">${esc(say("Devices with a room: {a} of {n}.", { a: rows.length - left, n: rows.length }))}</p>`
    + rows.map((r, i) => `<label class="sam" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-height:44px"><span style="flex:1 1 12em">${esc(r.nameLabel)}</span><select data-nr="${i}" style="min-height:44px;font:inherit">${options(r.area)}</select></label>`).join("");
  if (await dlg.content(html, [["cancel", "Cancel"], ["read", "Save"]]) !== "read") return dlg.close();
  const picks = Object.create(null);
  for (const s of card.shadowRoot.querySelectorAll(".tvdialog select[data-nr]")) { const r = rows[Number(s.dataset.nr)]; if (r && s.value !== r.area) picks[r.id] = s.value; }
  try {
    if (Object.keys(picks).length) {
      let stopped = "";
      await card._others(KEY, (current) => {
        stopped = !card.isAdmin() || !card._hass?.mqtt ? "refused" : card._tvDialog?.close !== dlg.close ? "closed" : "";
        return { write: stopped ? null : assignRooms(current, picks, areas) };
      });
      if (stopped) return stopped === "refused" ? dlg.close() : undefined;
    }
    dlg.content(`<p class="sam" role="status">${Object.keys(picks).length ? "The rooms are saved for all screens." : "Nothing changed."}</p>`, [["close", "Close"]]);
  } catch (e) { dlg.content(`<p class="tvfel">Could not save. Nothing has changed.</p>`, [["close", "Close"]]); }
}
