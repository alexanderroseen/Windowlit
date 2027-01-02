// "Heights from a file" in the Height tool of the drawing (drawer-heights.js): a file is chosen, its heights are shown on the plot, and they are used or not. The file never leaves the browser.
// What the file may be, and how it becomes at most 64 heights, is in terrain.js, which runs in a worker of its own (terrain-worker.js).
import { esc, number } from "../overview.js";
import { say } from "./lang.js";
import { OUTDOOR, planMode } from "./planbuild.js";
import { homePoint } from "./house-place.js";
import { command } from "./commands.js";
import { ask } from "./style.js";

const host = rt => rt.k?._hassLive || rt.k?._hass;
const canFetch = rt => host(rt)?.config?.country?.toUpperCase() === "SE" && !host(rt)?.demo && rt.k?.isAdmin?.() && rt.plan.plot?.p;

const WRONG = {
  format: "The file could not be read. Choose .asc, .xyz, .csv or .tif, with x, y and the height on each row of .xyz and .csv.",
  units: "The file has to be in metres, both the places and the heights.",
  tiff: "This kind of .tif cannot be read. Save it as GeoTIFF without compression, with one band and north up, or as .asc or .xyz.",
  location: "No heights in the file lie on the plot. Check the two coordinates, or leave them empty for a file that is cut out round the plot.",
  large: "The file covers much more than the plot. Write the coordinates of the drawing's origin, or cut the file out round the plot.",
  range: "The ground in the file goes more than 10 m up or down from the house, and cannot be drawn.",
};
const signed = (h) => `${h > 0 ? "+" : ""}${number(h, 2)}`;
const coordinate = (s) => { const t = String(s ?? "").replace(/\s/g, "").replace(",", "."); return t === "" ? null : Number(t); };

/** What a file proposes, while the same drawing is open. */
export const proposal = (rt) => (rt._terrain && rt._terrain.plan === rt.plan ? rt._terrain : null);
export function terrainHtml(rt) {
  const T = proposal(rt), at = rt._terrainAt || {}, now = (rt.plan.height || []).length;
  if (T) return `<div class="rtpost" role="group" aria-label="${esc(say("Heights from {a}", { a: T.name }))}"><p class="rthj"><strong>${esc(say("Heights from {a}", { a: T.name }))}</strong></p>
      <p class="rthj">${esc(say("{n} heights, from {a} to {b} m, are shown on the plot. Nothing is changed yet.", { n: T.height.length, a: signed(T.low), b: signed(T.high) }) + (T.guessed ? " " + say("The middle of the file was put in the middle of the plot.") : "") + (now ? " " + say("They replace the heights you have ({n}).", { n: now }) : ""))}</p>
      ${T.survey ? `<p class="rthj">${esc(say("Estimated reference level {a} m (RH 2000). Average slope {b}%. Check the preview before replacing any heights.", { a: number(T.survey.level, 2), b: number(T.survey.slope, 1) }))}</p>` : ""}
      <div class="rtrad"><button type="button" class="rtk" data-kr="outdoor:terrain:use">Use these heights</button><button type="button" class="rtk" data-kr="outdoor:terrain:no">Do not use them</button></div></div>`;
  const button = canFetch(rt) ? `<button type="button" class="rtk" style="min-height:44px" data-kr="outdoor:terrain:fetch" aria-busy="${!!rt._terrainBusy}"${rt._terrainBusy ? " disabled" : ""}>${esc(rt._terrainBusy ? say("Fetching …") : say("Ground heights from Lantmäteriet"))}</button>` : "";
  return `${button}<details class="rthorn"${rt.fold("terrain")}><summary>Heights from a file</summary>${!rt.plan.plot?.p ? `<p class="rthj">Draw the plot line first.</p>` : `
      <p class="rthj" id="rtte-h">A file with the heights of the ground, in metres: .asc (grid), .xyz or .csv (x, y and height on each row) or GeoTIFF (.tif, not compressed). You see the heights before they are used. The file is read in your browser and is not sent anywhere.</p>
      <label for="rtte-e">East coordinate of the drawing's origin (m)<input id="rtte-e" data-ute="terrain:east" inputmode="decimal" value="${esc(at.east ?? "")}" autocomplete="off"></label>
      <label for="rtte-n">North coordinate of the drawing's origin (m)<input id="rtte-n" data-ute="terrain:north" inputmode="decimal" value="${esc(at.north ?? "")}" autocomplete="off"></label>
      <p class="rthj">Leave both empty when the file is cut out round the plot.</p>
      <label for="rtte-f">Choose a file with heights<input type="file" id="rtte-f" accept=".asc,.xyz,.csv,.tif,.tiff" data-ute="terrain:file" aria-describedby="rtte-h" style="min-height:44px;max-width:100%"${rt._terrainBusy ? " disabled" : ""}></label>`}</details>`;
}
/** A field in the panel was changed. */
export function terrainField(rt, id, t) { if (id === "file") readHeights(rt, t.files && t.files[0]); else (rt._terrainAt ||= {})[id] = t.value; return true; }
function inWorker(file, options) {
  return new Promise((done, no) => {
    const w = new Worker(new URL("./terrain-worker.js", import.meta.url), { type: "module" }), end = (f) => (x) => { w.terminate(); f(x); };
    w.onmessage = end((e) => done(e.data)); w.onerror = end(no); w.onmessageerror = end(no); w.postMessage({ file, options });
  });
}
export async function fetchGround(rt, confirm = ask, run = inWorker) {
  const pl = rt.plan;
  if (!canFetch(rt) || rt._terrainBusy) return;
  const snapshot = JSON.stringify(pl);
  if (!await confirm(rt.k, { title: say("Fetch ground heights from Lantmäteriet?"), text: say("Home Assistant uses your Lantmäteriet account to fetch ground heights around your home. Lantmäteriet can identify your neighbourhood. Check the home position and north direction before using the preview."), ja: say("Fetch"), no: say("Cancel") })) return;
  if (!rt.dlg || pl !== rt.plan || rt._terrainBusy || !canFetch(rt)) return;
  rt._terrainBusy = true; rt.drawSide();
  let data;
  try { data = await command(host(rt), "fetch_ground_heights"); }
  catch (e) { rt.notify(say(e?.code === "too_early" ? "Wait a minute before you try again." : "Could not fetch ground heights. Check the account, access to Markhöjdmodell Nedladdning and plot location."), true); }
  finally { rt._terrainBusy = false; }
  if (!rt.dlg || pl !== rt.plan) return;
  if (!data || JSON.stringify(pl) !== snapshot) return rt.drawSide();
  const { dx, dz } = planMode(pl), [x, z] = homePoint(pl), angle = (pl.north || 0) + data.convergence;
  const a = angle * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
  const east = (dx-x)*cs + (dz-z)*sn, north = (dx-x)*sn - (dz-z)*cs;
  const file = new File([data.points.map(p => p.join(" ")).join("\n")], "ground.xyz");
  return readHeights(rt, file, run, { east, north, angle, name: data.source, snapshot });
}

export async function readHeights(rt, file, run = inWorker, ground = null) {
  const pl = rt.plan, at = ground || rt._terrainAt || {}; if (!file || !pl?.plot?.p || rt._terrainBusy) return;
  const east = coordinate(at.east), north = coordinate(at.north), wrong = (code) => rt.notify(say("{a}: {b}", { a: file.name, b: say(WRONG[code] || WRONG.format) }), true);
  if ((east === null) !== (north === null) || Number.isNaN(east) || Number.isNaN(north)) return rt.notify("Write both coordinates in metres, or leave both empty.", true);
  const options = { plot: pl.plot.p, east, north, angle: ground?.angle ?? (pl.north || 0), survey: ground ? {} : undefined, house: pl.room.filter((r) => !r.storey && r.type !== "balcony").map((r) => r.p), level: [...(pl.deck || []), ...(pl.mark || []).filter((q) => q.sort === "asphalt" || q.sort === "gravel")].map((q) => q.p) };
  rt._terrainBusy = true; rt.notify("Reading the file. A large one takes up to a minute …"); let r;
  try { r = await run(file, options); } catch (e) { r = { error: "format" }; } finally { rt._terrainBusy = false; }
  if (rt.plan !== pl || !rt.dlg) return; if (ground && JSON.stringify(pl) !== ground.snapshot) return rt.drawSide(); if (!r || r.error || !r.height?.length) { wrong(r?.error); return rt.drawSide(); }
  const all = r.height.map((h) => h.h); rt._terrain = { plan: pl, name: ground?.name || file.name, survey: r.survey, height: r.height.slice(0, OUTDOOR.height), low: Math.min(...all), high: Math.max(...all), guessed: east === null };
  rt.notify(""); rt.drawSide(); rt.draw(); rt.dlg.querySelector('[data-kr="outdoor:terrain:use"]')?.focus();
}
/** "Use these heights" or "Do not use them". */
export function terrainAnswer(rt, yes) {
  if (yes === "fetch") { fetchGround(rt); return true; }
  const T = proposal(rt); rt._terrain = null; if (!T) return true;
  if (yes === "use") { rt.before(); rt.plan.height = T.height; rt.outdoorNewItem(); rt.notify(T.survey ? "The ground heights are in the drawing. You can undo it." : "The heights from the file are in the drawing. You can undo it."); } else { rt.drawSide(); rt.draw(); rt.notify("Nothing was changed."); }
  return true;
}
