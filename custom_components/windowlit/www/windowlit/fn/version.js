



const KEY = "sg_version", LATER_MS = 4 * 3600e3, LS = "sg_version_omladdad";
const OWN = Number(new URL(import.meta.url).searchParams.get("v")) || 0;
const CSS = `.verny{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin:8px;padding:6px 6px 6px 12px;border-radius:var(--sg-r-stor);background:var(--sg-yta-panel);border:1px solid var(--sg-aktiv);color:var(--sg-text);font-size:var(--sg-fs);line-height:1.4}
  .verny[hidden]{display:none}.verny p{flex:1 1 12rem;margin:0}
  .verny button{min-height:44px;min-width:44px;padding:0 14px;font:inherit;font-weight:700;border-radius:var(--sg-r);border:1px solid var(--sg-aktiv);background:var(--sg-aktiv);color:var(--sg-aktiv-text);cursor:pointer}
  .verny button.sen{background:transparent;color:var(--sg-text);border-color:#aab2c0}
  .verny button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}`;
const remembers = (v) => { try { if (v === undefined) return sessionStorage.getItem(LS); sessionStorage.setItem(LS, v); } catch (e) {   } return null; };


export async function loadAbout(k) {
  try { const r = k && k._renderer; if (r) { r.dispose(); r.forceContextLoss(); k._renderer = null; } } catch (e) {   }
  await new Promise((f) => setTimeout(f, 300));
  location.reload();
}


export async function versionGuard(k, own = OWN, load = () => loadAbout(k), silentMs = 60e3) {
  if (!own) return () => {};
  const K = await k._source(); if (!K.follow) return () => {};
  let el = null, fresh = 0, timer = 0, guard = 0;

  const silent = () => { if (fresh > own && k.hasAttribute("data-vila") && remembers() !== String(fresh)) { remembers(String(fresh)); load(); } };
  const draw = () => {
    const show = fresh > own; if (!show) { if (el) el.hidden = true; return; }
    if (!el) {
      el = document.createElement("div"); el.className = "verny"; el.hidden = true;
      el.innerHTML = `<style>${CSS}</style><p role="status"></p><button type="button" class="om">Reload</button><button type="button" class="sen">Later</button>`;
      el.querySelector(".om").onclick = () => { remembers(String(fresh)); load(); };
      el.querySelector(".sen").onclick = () => { el.hidden = true; clearTimeout(timer); timer = setTimeout(draw, LATER_MS); if (k._canvas) k._canvas.focus({ preventScroll: true }); };
      const before = k._laptop && k._laptop.turnedOn ? k._frame_el : k.shadowRoot.querySelector(".oversikt");
      if (before) before.before(el); else (k._card || k.shadowRoot).append(el);
    }
    el.hidden = false;
    el.querySelector("p").textContent = remembers() === String(fresh) ? "The old version of the house is still loaded. Close the app or tab completely and open it again." : "There is a new version of the house.";
  };
  const of = K.follow(KEY, (v) => { const n = Number(v && v.v) || 0; if (n === fresh) return; fresh = n; clearTimeout(timer); draw(); if (fresh > own && !guard) guard = setInterval(silent, silentMs); });
  return () => { of(); clearTimeout(timer); clearInterval(guard); if (el) el.remove(); };
}



const VACANT_MS = 30e3;
export async function reloadGuard(k, load = () => loadAbout(k)) {
  const K = await k._source(); if (!K.follow) return () => {};
  let base, later = 0, timer = 0;
  const wasTouched = () => { later = Date.now(); }, TYPE = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"];
  for (const t of TYPE) window.addEventListener(t, wasTouched, { capture: true, passive: true });
  const unsaved = () => {
    const L = k._mode, v = k._sheet && k._sheet.v;
    try { return !!(L && (L.ongoing || L.activeOnes().some((x) => L.unsaved(x)))) || !!(v && (v.unsavedCount > 0 || (v.unsaved && v.unsaved()))) || !!(k._setting && k._setting.open) || !!k.shadowRoot.querySelector("dialog[open]")
        || !!k._gaOn || !!(k._fn && k._fn.activeOnes.get("goodnight") || {}).running; } catch (e) { return true; }
  };
  const attempt = () => { if (Date.now() - later >= VACANT_MS && !unsaved()) { clearInterval(timer); timer = 0; load(); } };
  const of = K.follow("sg_ladda_om", (v) => {
    const t = Number(v && v.t) || 0; if (base === undefined) { base = t; return; }
    if (t === base) return; base = t;
    if (!t || t === k._reloadOwn) return;
    if (!timer) timer = setInterval(attempt, 3000); attempt();
  });
  return () => { of(); clearInterval(timer); for (const t of TYPE) window.removeEventListener(t, wasTouched, { capture: true }); };
}

/** How well this screen manages, when an administrator has asked for it (fn/screen-measure.js). The code is fetched only then. */
export async function measureGuard(k, fetch = () => import("./screen-measure.js")) {
  const K = await k._source(); if (!K.follow || K.type !== "ha") return () => {};
  let turn = 0, go = null, asked = false; const leave = () => { go?.(); go = null; };
  const of = K.follow("sg_screen_measure", async (run) => {
    const mine = ++turn; if (!asked && !(run?.until > Date.now())) return; asked = true;
    try { const m = await fetch(); if (mine !== turn) return; leave(); if (m.isOn(run)) go = m.join(k, run, K); else await m.halt(); } catch (e) { console.warn("sg-hus-3d: the measurement", e); }
  });
  return () => { turn++; of(); leave(); };
}

export async function guards(k) { const of = await Promise.all([versionGuard(k), reloadGuard(k), measureGuard(k)]); return () => of.forEach((f) => f()); }
