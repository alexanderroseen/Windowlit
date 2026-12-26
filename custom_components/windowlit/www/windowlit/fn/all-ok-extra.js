

import { esc } from "../overview.js";
import { coolRooms, fileCoolRooms, houseId } from "./house-frame.js";
import { t } from "./lang.js";
import { limitShown, limitWords, tempUnit, tempWords, toC } from "./home-units.js";   // the limits are in °C here, and written in the unit of the home

const LIMITS = [["battery", "Battery below (%)", 1, 60], ["minutes", "On without motion (min)", 5, 240], ["moisture", "Humidity inside above (%)", 40, 95], ["tmin", "Cold inside below (°C)", 5, 22], ["tmax", "Warm inside above (°C)", 22, 35]];

// Rooms that are kept cooler on purpose: a limit of their own, or an empty field for a room that should be as warm as the others.
const WARM = new Set(["tmin", "tmax"]), isF = (h) => tempUnit(h) === "°F", shown = (h, k, v) => (WARM.has(k) ? limitShown(h, v) : v), coolShown = (h, v) => (v === "" || v == null ? "" : limitShown(h, v, 1));
const label = (h, k, s) => (WARM.has(k) && isF(h) ? esc(tempWords(h, t(h, s))) : s);
const coolList = (m) => { const cool = coolRooms(m.k._data); return m.k._data.roomGroups.filter((gr) => gr.temp || gr.id in cool).map((gr) => ({ id: gr.id, name: gr.nameLabel, v: cool[gr.id] ?? "" })); };
function coolHtml(m) {
  const L = coolList(m), T = (s, v) => esc(t(m.h, s, v)); if (!L.length) return "";
  return `<details class="okcool" style="grid-column:1/-1"${m.coolOpen ? " open" : ""}><summary data-act="cool" style="min-height:44px;display:flex;align-items:center;cursor:pointer">${T("Rooms kept cool on purpose ({n})", { n: L.filter((r) => r.v !== "").length })}</summary>` +
    `<p class="ovs" id="okcoolh">${esc(limitWords(m.h, t(m.h, "Cold below (°C), 0–30. Leave a room empty if it should be as warm as the others.")))}</p><div class="ovform">` +
    L.map((r) => `<label>${esc(r.name)}<input name="cool:${esc(r.id)}" type="text" inputmode="decimal" autocomplete="off" aria-describedby="okcoolh" value="${esc(coolShown(m.h, r.v))}"></label>`).join("") + "</div></details>";
}

export const formHtml = (m) => `<form class="ovform" aria-label="Limits for Is everything OK?">${LIMITS.map(([k, t, a, b]) => `<label>${label(m.h, k, t)}<input name="${k}" type="number" inputmode="numeric" min="${shown(m.h, k, a)}" max="${shown(m.h, k, b)}" step="1" value="${esc(shown(m.h, k, m.g[k]))}" required></label>`).join("")}` + coolHtml(m) +
  `<span class="ovk"><button type="submit">Save</button><button type="button" data-act="standard">Standard</button></span></form>`;

export function standard(m, S) { for (const [k] of LIMITS) { const i = m.rad.querySelector(`.ovform input[name="${k}"]`); if (i) i.value = shown(m.h, k, S[k]); }
  const file = fileCoolRooms(m.k._data); for (const { id } of coolList(m)) { const i = m.rad.querySelector(`.ovform input[name="cool:${id}"]`); if (i) i.value = String(coolShown(m.h, file[id])); } }

export async function saveLimits(m, f) {
  const fresh = {}, h = m.h, F = isF(h);
  // a limit that nobody has touched is kept as it was: 16 °C is written 61 °F, but is still 16 °C
  const read = (k, v) => (!WARM.has(k) || !F ? v : [m.g[k], m.std && m.std[k]].find((c) => c != null && shown(h, k, c) === v) ?? toC(v, "°F"));
  for (const [k, , a0, b0] of LIMITS) { const a = shown(h, k, a0), b = shown(h, k, b0), v = Number(f.elements[k].value); if (!Number.isFinite(v) || v < a || v > b) { m.notify(t(m.k && m.k._hass, "Invalid value: {a} ({n}–{m}).", { a: f.elements[k].labels[0].firstChild.textContent, n: a, m: b })); f.elements[k] && m.rad.querySelector(`.ovform input[name="${k}"]`).focus(); return; } fresh[k] = read(k, Math.round(v)); }
  const d = m.k._data, cool = { ...coolRooms(d) }, same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
  for (const { id, name } of coolList(m)) {
    const i = f.elements["cool:" + id]; if (!i) continue;
    const s = i.value.trim().replace(",", "."), typed = Number(s); if (!s) { delete cool[id]; continue; }
    const v = !F ? typed : cool[id] != null && coolShown(h, cool[id]) === typed ? cool[id] : toC(typed, "°F");
    if (!(v >= 0 && v <= 30)) { m.notify(t(m.h, "Invalid value: {a} ({b}–{c}).", { a: name, b: limitShown(h, 0), c: limitShown(h, 30) })); const box = i.closest("details"); if (box) box.open = true; i.focus(); return; }
    cool[id] = v;
  }
  const changed = !same(cool, coolRooms(d)), file = same(cool, fileCoolRooms(d));
  m.form = false;
  await m.save((v) => {
    Object.assign(v, fresh); if (!changed) return;
    const all = { ...(v.coolRooms && typeof v.coolRooms === "object" && !Array.isArray(v.coolRooms) ? v.coolRooms : {}) }; if (file) delete all[houseId()]; else all[houseId()] = cool;
    if (Object.keys(all).length) v.coolRooms = all; else delete v.coolRooms;
  }, "The limits are saved for all screens.");
}


export function times(m, i) {
  if (i === 0) m.timesL = [...m.poster];
  const L = m.timesL || [];
  if (i < 0 || i >= L.length) { m.timesL = null; m.timesI = -1; m.k._highlight("selected", null); m.html = null; m.draw(); m.notify(i < 0 ? "" : "The house check is done."); const b = m.rad.querySelector('[data-act="times"]') || m.rad.querySelector("button,summary"); if (b) b.focus({ preventScroll: true }); return; }
  m.timesI = i; m.html = null; m.draw(); if (m.k._entPoint(L[i].ent)) m.k._flyToEnt(L[i].ent);
  const p = m.rad.querySelector(".okgang p"); if (p) p.focus({ preventScroll: true });
}
