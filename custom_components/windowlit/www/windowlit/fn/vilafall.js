

import { hhmm } from "./lang.js";
export const stillName = (h = new Date().getHours()) => (h >= 6 && h < 16 ? "dag" : h < 18 ? "skymning" : h < 22 ? "kvall-pa" : "natt");
export const stillUrl = (h) => new URL(`../bild/quick-house-${stillName(h)}-1280.webp`, import.meta.url).href;
const CSS = `.vilo-fall{position:fixed;inset:0;z-index:30;background:var(--sg-vila-bg,#020409);overflow:hidden}
.vilo-fall>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.vilo-fall>.dim{position:absolute;inset:0;background:#000;opacity:.25}
.vilo-fall>.t{position:absolute;top:4vh;left:4vw;color:var(--sg-vila-text,#e9e4d8);font:300 clamp(3rem,9vw,7rem)/1 system-ui,sans-serif;text-shadow:0 2px 18px #000c}`;
export default function showFall(k) {
  if (!k.shadowRoot || k._restFall) return;
  const el = (k._restFall = document.createElement("div")); el.className = "vilo-fall"; el.setAttribute("role", "img");
  el.setAttribute("aria-label", "The wall tablet is idle. The 3D view is unavailable. Showing a still image.");
  const st = document.createElement("style"); st.textContent = CSS;
  const img = new Image(); img.alt = ""; img.src = stillUrl();
  const dim = document.createElement("div"); dim.className = "dim"; const t = document.createElement("div"); t.className = "t";
  el.append(st, img, dim, t);
  const tick = () => { if (!k.isConnected) return end(); t.textContent = hhmm(k._hass, new Date()); };
  const end = () => { clearInterval(el._i); k._restFall = null; el.remove(); if (!k._rest?.idling) k.removeAttribute("data-vila"); };
  el._i = setInterval(tick, 20e3); tick();
  k.addEventListener("sg-hus-klar", end, { once: true });
  k.setAttribute("data-vila", ""); k.shadowRoot.append(el);
}
