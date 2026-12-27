

import { hhmm, zoneOf } from "./lang.js";
import { hourIn } from "./night-hours.js";
import { hasPicture, lookStem, pictureName, readSaved } from "./quick-files.js";
import { pictureLooks } from "./themes.js";
export const stillName = (h = hourIn(new Date())) => (h < 6 ? "natt" : h < 16 ? "dag" : h < 18 ? "skymning" : h < 22 ? "kvall-pa" : "natt");
/** The home's own saved picture for this time of day, or null when the home has none. Used while the 3D view is unavailable. */
export async function savedStill(h, read, imageUrl, hour = hourIn(new Date(), zoneOf(h)), look = "") {
  const sd = await readSaved(h, "hus", read, imageUrl), own = sd && lookStem("snabbkort-hus", (sd.room || {}).looks, look), stem = sd && [...(own === "snabbkort-hus" ? [] : [own + "-kvall-pa"]), ...[stillName(hour), "dag"].map((m) => pictureName("hus", "landscape", m))].find((s) => hasPicture(sd, s));
  return stem ? [1920, 960].flatMap((w) => ["webp", "png"].map((e) => sd.url.get(`${stem}-${w}.${e}`))).find(Boolean) || null : null;
}
export const stillUrl = async (h, hour, look) => (h ? savedStill(h, (await import("./ha-storage.js")).read, (await import("./media.js")).imageUrl, hour, look).catch(() => null) : null);
const CSS = `.vilo-fall{position:fixed;inset:0;z-index:30;background:var(--sg-vila-bg,#020409);overflow:hidden}
.vilo-fall>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.vilo-fall>.dim{position:absolute;inset:0;background:#000;opacity:.25}
.vilo-fall>.t{position:absolute;top:4vh;left:4vw;color:var(--sg-vila-text,#e9e4d8);font:300 clamp(3rem,9vw,7rem)/1 system-ui,sans-serif;text-shadow:0 2px 18px #000c}`;
export default function showFall(k) {
  if (!k.shadowRoot || k._restFall) return;
  const el = (k._restFall = document.createElement("div")); el.className = "vilo-fall"; el.setAttribute("role", "img");
  el.setAttribute("aria-label", "The wall tablet is idle. The 3D view is unavailable. Showing a still image.");
  const st = document.createElement("style"); st.textContent = CSS;
  const img = new Image(); img.alt = ""; img.hidden = true; stillUrl(k._hass, undefined, pictureLooks(k)).then((u) => { if (u) { img.src = u; img.hidden = false; } });
  const dim = document.createElement("div"); dim.className = "dim"; const t = document.createElement("div"); t.className = "t";
  el.append(st, img, dim, t);
  const tick = () => { if (!k.isConnected) return end(); t.textContent = hhmm(k._hass, new Date()); };
  const end = () => { clearInterval(el._i); k._restFall = null; el.remove(); if (!k._rest?.idling) k.removeAttribute("data-vila"); };
  el._i = setInterval(tick, 20e3); tick();
  k.addEventListener("sg-hus-klar", end, { once: true });
  k.setAttribute("data-vila", ""); k.shadowRoot.append(el);
}
