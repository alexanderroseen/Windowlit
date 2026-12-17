// F2a-2: rum för enheterna utan Home Assistant (MQTT-läget). Admin väljer rum per enhet; sparas i sg_omraden, som datakällan
// redan läser: { room: { område: { nameLabel } }, deviceList: { enhets-id: område } }. Öppnas bland verktygen (tvilling.js).
const KEY = "sg_omraden";
const safe = (id) => String(id || "").toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 60);

/** husets rum som områden: [{ id, nameLabel }], samma område bara en gång */
export function areasOf(rooms) {
  const out = new Map();
  for (const r of rooms || []) { const id = safe(r.area_id || r.id), nameLabel = String(r.nameLabel || r.id).slice(0, 80); if (id && !out.has(id)) out.set(id, { id, nameLabel }); }
  return [...out.values()].sort((a, b) => a.nameLabel.localeCompare(b.nameLabel, "sv"));
}
/** enheterna, de utan rum först: [{ id, nameLabel, area }] */
export function deviceRows(devices, areas, max = 200) {
  const known = new Set(areas.map((a) => a.id));
  return Object.values(devices || {}).map((d) => ({ id: d.id, nameLabel: String(d.name_by_user || d.name || d.id), area: known.has(d.area_id) ? d.area_id : "" }))
    .sort((a, b) => (a.area ? 1 : 0) - (b.area ? 1 : 0) || a.nameLabel.localeCompare(b.nameLabel, "sv")).slice(0, max);
}
/** lägger valen på det sparade dokumentet; enheter som inte visades och rum som används av dem står kvar */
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
  const dlg = openUpDialog(card, button, "Rum för enheterna");
  if (!rows.length || !areas.length) { dlg.content(`<p class="sam">${rows.length ? "Huset har inga rum än. Rita ett rum först." : "Inga enheter har hittats på brokern än."}</p>`, [["close", "Stäng"]]); return; }
  const left = rows.filter((r) => !r.area).length;
  const options = (sel) => `<option value="">Inget rum</option>${areas.map((a) => `<option value="${a.id}"${a.id === sel ? " selected" : ""}>${esc(a.nameLabel)}</option>`).join("")}`;
  const html = `<p class="sam">${rows.length - left} av ${rows.length} enheter har ett rum.</p>`
    + rows.map((r, i) => `<label class="sam" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-height:44px"><span style="flex:1 1 12em">${esc(r.nameLabel)}</span><select data-nr="${i}" style="min-height:44px;font:inherit">${options(r.area)}</select></label>`).join("");
  if (await dlg.content(html, [["cancel", "Avbryt"], ["read", "Spara"]]) !== "read") return dlg.close();
  const picks = Object.create(null);
  for (const s of card.shadowRoot.querySelectorAll(".tvdialog select[data-nr]")) { const r = rows[Number(s.dataset.nr)]; if (r && s.value !== r.area) picks[r.id] = s.value; }
  try {
    if (Object.keys(picks).length) {
      const current = await card._readOut(KEY);
      if (!card.isAdmin() || !card._hass?.mqtt) return dlg.close();
      if (card._tvDialog?.close !== dlg.close) return;
      await card._writeTo(KEY, assignRooms(current, picks, areas));
    }
    dlg.content(`<p class="sam" role="status">${Object.keys(picks).length ? "Rummen är sparade för alla skärmar." : "Inget ändrades."}</p>`, [["close", "Stäng"]]);
  } catch (e) { dlg.content(`<p class="tvfel">Kunde inte spara. Inget har ändrats.</p>`, [["close", "Stäng"]]); }
}
