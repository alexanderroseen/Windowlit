
import { say } from "./lang.js";
const drop = (k) => {
  try { if (k._renderer) { k._renderer.dispose(); k._renderer.forceContextLoss(); k._renderer = null; } } catch (e) {}
  try { const c = k._canvas, g = c.getContext("webgl2") || c.getContext("webgl"); g && g.getExtension("WEBGL_lose_context")?.loseContext(); c.width = c.height = 0; } catch (e) {}
};
const restMode = async (k) => { try { const m = await import("./idle-card.js"), d = await import("./scene.js"); return d.designOn(k) && m.idleMode(k._config); } catch (e) { return false; } };
const still = (k) => {
  const box = k.shadowRoot && k.shadowRoot.querySelector(".ram"), img = new Image();
  if (!box || box.querySelector(".glbild")) return Promise.resolve(!!box);
  img.className = "glbild"; img.alt = ""; img.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1";
  return new Promise((ok) => { img.onload = () => { box.append(img); k.addEventListener("sg-hus-klar", () => img.remove(), { once: true }); ok(true); }; img.onerror = () => ok(false); Promise.all([import("./vilafall.js"), import("./themes.js")]).then(([m, T]) => m.stillUrl(k._hass, undefined, T.pictureLooks(k))).then((u) => (u ? (img.src = u) : ok(false))).catch(() => ok(false)); });
};
export async function glError(k) {
  if (!k.isConnected) return;
  const n = k._glAttempt = (k._glAttempt || 0) + 1;
  drop(k);
  const rest = await restMode(k);
  if (rest) import("./vilafall.js").then((m) => m.default(k));
  if (n < 3) {
    if (!rest) k._message("Restarting the 3D graphics …");
    setTimeout(() => { if (k.isConnected && !k._renderer && !k._running) { k._newCanvas(); k._start(); } }, 2000 * n);
    return;
  }
  k._glAttempt = 0;
  if (!rest) try {
    const SN = "sg_glfel_omladdad", last = Number(sessionStorage.getItem(SN)) || 0;
    if (Date.now() - last > 600e3) { sessionStorage.setItem(SN, String(Date.now())); k._message("Restarting the 3D graphics …"); import("./version.js").then((m) => m.loadAbout(k)); return; }
  } catch (e) {   }
  const e = k._glE, error = String((e && e.message) || e || "unknown error").slice(0, 140);
  if (!rest) still(k).then((ok) => k._message(ok ? "" : say("Could not start the 3D graphics in this browser. Restart the app or the tablet. ({a})", { a: error })));
  if (k._glRetry) return;
  const again = () => { if (!k._glRetry) return; clearTimeout(k._glRetry.t); document.removeEventListener("visibilitychange", k._glRetry.v); k._glRetry = null; if (k.isConnected && !k._renderer && !k._running) { k._glAttempt = 0; k._newCanvas(); k._start(); } };
  k._glRetry = { t: setTimeout(again, 60000), v: () => { if (document.visibilityState === "visible") again(); } };
  document.addEventListener("visibilitychange", k._glRetry.v);
}
