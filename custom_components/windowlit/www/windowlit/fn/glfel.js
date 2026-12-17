// PL-3DFEL: 3D-grafiken gick inte att starta (iOS kan vägra en stund). Två nya försök, sedan visas den riktiga orsaken.
export function glError(k) {
  if (!k.isConnected) return;
  const n = k._glAttempt = (k._glAttempt || 0) + 1;
  if (k._renderer) { try { k._renderer.dispose(); k._renderer.forceContextLoss(); } catch (e) {} k._renderer = null; }
  if (n < 3) {
    k._message("Startar 3D-grafiken igen …");
    setTimeout(() => { if (k.isConnected && !k._renderer && !k._running) { k._newCanvas(); k._start(); } }, 2000 * n);
    return;
  }
  k._glAttempt = 0;
  // sista utvägen: en omladdning (kontexten släpps först), högst en per 10 min
  try {
    const SN = "sg_glfel_omladdad", last = Number(sessionStorage.getItem(SN)) || 0;
    if (Date.now() - last > 600e3) { sessionStorage.setItem(SN, String(Date.now())); k._message("Startar om 3D-grafiken …"); import("./version.js").then((m) => m.loadAbout(k)); return; }
  } catch (e) { /* privat läge: visa orsaken */ }
  let gl2 = "missing";
  try { const g = document.createElement("canvas").getContext("webgl2"); if (g) { gl2 = "finns"; g.getExtension("WEBGL_lose_context")?.loseContext(); } } catch (e) { gl2 = "error"; }
  const e = k._glE, error = String((e && e.message) || e || "okänt fel").slice(0, 140);
  k._message(`Kunde inte starta 3D-grafiken i den här webbläsaren. Starta om appen eller plattan. (WebGL2 ${gl2}: ${error})`);
}
