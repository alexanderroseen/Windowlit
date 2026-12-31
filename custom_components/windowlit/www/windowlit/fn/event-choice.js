// Settings, "Your home", When something happens: what shows the camera for a moment, and which camera. For the whole home, so administrators only. Nothing is chosen from the start.
// Fetched when the row is opened. What is shown is in event-view.js.
import { esc } from "./text.js";
import { byName, t } from "./lang.js";
import { camera, customCameras, readCameras } from "./camera-data.js";
import { chosenEvents, KINDS, MOST } from "./event-list.js";
import { looseCars } from "./movable.js";
import { notHouse } from "./house-openings.js";
import { parcels } from "./away.js";
import { notSaved } from "./who-may.js";

const GATES = new Set(["garage", "gate"]), NEAR = 15, OFF = "", TEXT = "text";
const WORD = { gate: "Gates and garage doors", car: "Cars", parcel: "Parcels" };
const WHEN = { gate: "When {a} opens", car: "When {a} comes home", parcel: "When {a} sees a parcel" };

/** What the home has to choose from: [{ kind, id }]. Only what tells that a parcel lies there: a counter of parcels on the way says nothing about the doorstep. */
export function candidates(k, h) {
  const S = h.states, R = h.entities || {}, E = k._data?.entityList || {}, drawn = E.garageDoor || {}, other = notHouse(h), ids = Object.keys(S), device = (e) => R[e]?.device_id, cls = (e) => S[e].attributes?.device_class;
  const covers = ids.filter((e) => e.startsWith("cover.") && (drawn[e] || GATES.has(cls(e))) && !other.has(e)), have = new Set(covers.map(device).filter(Boolean));
  const gates = [...covers, ...ids.filter((e) => e.startsWith("binary_sensor.") && (drawn[e] || cls(e) === "garage_door") && !have.has(device(e)) && !other.has(e))];
  const cars = [E.car_place, ...looseCars(k).flatMap(({ item }) => [item.ent, item.second?.ent])].filter((e) => S[e]);
  return [["gate", gates], ["car", cars], ["parcel", parcels(h).filter((x) => x.kind === "seen").map((x) => x.id)]]
    .flatMap(([kind, l]) => [...new Set(l)].filter((e) => KINDS[kind].test(e)).map((id) => ({ kind, id })));
}

/** The camera that the drawing says stands near and looks that way. Only one that somebody has put in its place: a guessed place says nothing. */
export function suggested(k, cams, id) {
  const p = k._entPoint?.(id); if (!p) return null;
  let best = null, least = Infinity;
  for (const c of cams) {
    if (c.fresh && !c.moved) continue;
    const dx = p.x - c.modeKey[0], dz = p.z - c.modeKey[1], d = Math.hypot(dx, dz), gx = c.goal[0] - c.modeKey[0], gz = c.goal[1] - c.modeKey[1], g = Math.hypot(gx, gz);
    if (d > NEAR) continue;
    const off = d < 1 || !g ? 0 : Math.acos(Math.max(-1, Math.min(1, (dx * gx + dz * gz) / (d * g)))) * 180 / Math.PI; if (off > (c.fov || 100) / 2) continue;
    if (d < least) { least = d; best = c; }
  }
  return best;
}

export function panel(settings, el) {
  const k = settings.k, F = k._fn, live = () => k._hassLive || k._hass, h0 = live(); if (!F?.admin || !h0?.states) return;
  const name = (id) => String(live().states[id]?.attributes?.friendly_name || id.split(".")[1].replace(/_/g, " "));
  const cams = () => customCameras(live()).map((c) => camera(k, c.id)).filter(Boolean).sort((a, b) => byName(a.nameLabel, b.nameLabel));
  const row = (x, chosen, list) => {
    const h = live(), now = chosen.find((c) => c.kind === x.kind && c.id === x.id), gone = !h.states[x.id], best = gone ? null : suggested(k, list, x.id), value = now ? now.camera || TEXT : OFF;
    const option = (v, text) => `<option value="${esc(v)}"${v === value ? " selected" : ""}>${esc(text)}</option>`;
    const lost = now?.camera && !list.some((c) => c.image === now.camera) ? option(now.camera, t(h, "{a} (not found)", { a: now.camera })) : "";
    const sorted = best ? [best, ...list.filter((c) => c !== best)] : list;
    return `<div class="fnval"><label>${esc(t(h, WHEN[x.kind], { a: name(x.id) }))}${gone ? ` <small>${esc(t(h, "Not found in Home Assistant."))}</small>` : ""}
      <select data-event="${esc(x.kind + ":" + x.id)}">${option(OFF, t(h, "Nothing is shown"))}${option(TEXT, t(h, "Only a line of text"))}${lost}${sorted.map((c) => option(c.image, c === best ? t(h, "{a} – suggested, it is nearest in the drawing", { a: c.nameLabel }) : c.nameLabel)).join("")}</select></label></div>`;
  };
  const draw = () => {
    const h = live(), chosen = chosenEvents(F.data), found = candidates(k, h), list = cams(), all = [...found, ...chosen.filter((c) => !found.some((x) => x.kind === c.kind && x.id === c.id))];
    const part = (kind) => { const l = all.filter((x) => x.kind === kind).sort((a, b) => byName(name(a.id), name(b.id))); return l.length ? `<h3>${esc(t(h, WORD[kind]))}</h3>${l.map((x) => row(x, chosen, list)).join("")}` : ""; };
    el.innerHTML = `<p class="fnom">${esc(t(h, "The camera is shown for 15 seconds in the corner of the 3D view, and a line of text for as long as it is so. Never over a warning, the doorbell or something you have open, and never with a guest, a child or a babysitter. Shown to everyone else who sees the house, on a shared screen too."))}</p>` +
      (["gate", "car", "parcel"].map(part).join("") || `<p class="fnom">${esc(t(h, "No gate, no car with a tracker and no sensor for parcels was found in Home Assistant."))}</p>`) +
      (list.length || !all.length ? "" : `<p class="fnom">${esc(t(h, "No camera was found, so only the line of text can be chosen."))}</p>`);
  };
  el.addEventListener("change", async (e) => {
    const s = e.target.closest("select[data-event]"); if (!s) return; e.stopPropagation();
    const at = s.dataset.event, i = at.indexOf(":"), kind = at.slice(0, i), id = at.slice(i + 1), v = s.value; settings.status(t(live(), "Saving …"));
    let said = "Saved in HA. Applies to every screen.";
    try {
      await F.write((d) => {
        // from what Home Assistant has now, so that a choice made on another screen meanwhile is kept
        const list = chosenEvents(d), j = list.findIndex((x) => x.kind === kind && x.id === id), next = { kind, id, camera: v === TEXT ? null : v };
        if (v === OFF) { if (j >= 0) list.splice(j, 1); } else if (j >= 0) list[j] = next; else if (list.length >= MOST) throw new Error("full"); else list.push(next);
        if (list.length) d.events = list; else delete d.events;
      });
      await F.apply();
    } catch (x) { console.error("windowlit: when something happens", x); said = x?.message === "full" ? t(live(), "At most {n} can be chosen.", { n: MOST }) : notSaved(x, "Could not save. Nothing has been changed."); }
    if (!el.isConnected) return;
    draw(); [...el.querySelectorAll("select[data-event]")].find((x) => x.dataset.event === at)?.focus({ preventScroll: true }); settings.status(t(live(), said));
  });
  draw();
  if (!k._cctvMode) Promise.resolve(readCameras(k)).then(() => { if (el.isConnected && !el.contains(k.shadowRoot.activeElement)) draw(); }).catch(() => {});   // where the cameras stand is read when it is needed
}
