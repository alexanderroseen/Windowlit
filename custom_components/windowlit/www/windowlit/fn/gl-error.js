
export function glError(k) {
  if (!k.isConnected) return;
  const n = k._glAttempt = (k._glAttempt || 0) + 1;
  if (k._renderer) { try { k._renderer.dispose(); k._renderer.forceContextLoss(); } catch (e) {} k._renderer = null; }
  if (n < 3) {
    k._message("Restarting the 3D graphics …");
    setTimeout(() => { if (k.isConnected && !k._renderer && !k._running) { k._newCanvas(); k._start(); } }, 2000 * n);
    return;
  }
  k._glAttempt = 0;

  try {
    const SN = "sg_glfel_omladdad", last = Number(sessionStorage.getItem(SN)) || 0;
    if (Date.now() - last > 600e3) { sessionStorage.setItem(SN, String(Date.now())); k._message("Startar om 3D-grafiken …"); import("./version.js").then((m) => m.loadAbout(k)); return; }
  } catch (e) {   }
  let gl2 = "missing";
  try { const g = document.createElement("canvas").getContext("webgl2"); if (g) { gl2 = "finns"; g.getExtension("WEBGL_lose_context")?.loseContext(); } } catch (e) { gl2 = "error"; }
  const e = k._glE, error = String((e && e.message) || e || "unknown error").slice(0, 140);
  k._message(`Could not start the 3D graphics in this browser. Restart the app or the tablet. (WebGL2 ${gl2}: ${error})`);

  if (k._glRetry) return;
  const again = () => { if (!k._glRetry) return; clearTimeout(k._glRetry.t); document.removeEventListener("visibilitychange", k._glRetry.v); k._glRetry = null; if (k.isConnected && !k._renderer && !k._running) { k._glAttempt = 0; k._newCanvas(); k._start(); } };
  k._glRetry = { t: setTimeout(again, 60000), v: () => { if (document.visibilityState === "visible") again(); } };
  document.addEventListener("visibilitychange", k._glRetry.v);
}
