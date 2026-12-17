// Varning för gammal version (UX-genomgången U3, NEONPLAN punkt 7). En väggplatta kan stå öppen i veckor med gammal kod.
// scripts/publicera_3dkort.py skriver sg_version = { v } i HA sist av allt. Kortet följer nyckeln och jämför med sin egen ?v=.
// Vaken sida laddas aldrig om av sig själv: någon kan vara mitt i något. "Senare" döljer raden i fyra timmar.
// I vila (skärmsläckaren) är raden dold och ingen mitt i något: då laddas sidan om själv, en gång per version.
const KEY = "sg_version", LATER_MS = 4 * 3600e3, LS = "sg_version_omladdad";
const OWN = Number(new URL(import.meta.url).searchParams.get("v")) || 0;   // 0 = testsidan: ingen vakt
const CSS = `.verny{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin:8px;padding:6px 6px 6px 12px;border-radius:var(--sg-r-stor);background:var(--sg-yta-panel);border:1px solid var(--sg-aktiv);color:var(--sg-text);font-size:var(--sg-fs);line-height:1.4}
  .verny[hidden]{display:none}.verny p{flex:1 1 12rem;margin:0}
  .verny button{min-height:44px;min-width:44px;padding:0 14px;font:inherit;font-weight:700;border-radius:var(--sg-r);border:1px solid var(--sg-aktiv);background:var(--sg-aktiv);color:var(--sg-aktiv-text);cursor:pointer}
  .verny button.sen{background:transparent;color:var(--sg-text);border-color:#aab2c0}
  .verny button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}`;
const remembers = (v) => { try { if (v === undefined) return sessionStorage.getItem(LS); sessionStorage.setItem(LS, v); } catch (e) { /* privat läge */ } return null; };

// PL-3DFEL: släpp WebGL-kontexten före omladdning, annars kan iOS neka den nya sidan en (Kiosker). Delas av båda vakterna och glfel.js.
export async function loadAbout(k) {
  try { const r = k && k._renderer; if (r) { r.dispose(); r.forceContextLoss(); k._renderer = null; } } catch (e) { /* ingen kontext */ }
  await new Promise((f) => setTimeout(f, 300));
  location.reload();
}

// svarar med en funktion som avslutar. egen och ladda byts bara i prov
export async function versionGuard(k, own = OWN, load = () => loadAbout(k), silentMs = 60e3) {
  if (!own) return () => {};
  const K = await k._source(); if (!K.follow) return () => {};
  let el = null, fresh = 0, timer = 0, guard = 0;
  // väntar minst ett varv efter beskedet, så att publiceringen hinner bli klar
  const silent = () => { if (fresh > own && k.hasAttribute("data-vila") && remembers() !== String(fresh)) { remembers(String(fresh)); load(); } };
  const draw = () => {
    const show = fresh > own; if (!show) { if (el) el.hidden = true; return; }
    if (!el) {
      el = document.createElement("div"); el.className = "verny"; el.hidden = true;
      el.innerHTML = `<style>${CSS}</style><p role="status"></p><button type="button" class="om">Ladda om</button><button type="button" class="sen">Senare</button>`;
      el.querySelector(".om").onclick = () => { remembers(String(fresh)); load(); };
      el.querySelector(".sen").onclick = () => { el.hidden = true; clearTimeout(timer); timer = setTimeout(draw, LATER_MS); if (k._canvas) k._canvas.focus({ preventScroll: true }); };
      const before = k._laptop && k._laptop.turnedOn ? k._frame_el : k.shadowRoot.querySelector(".oversikt");
      if (before) before.before(el); else (k._card || k.shadowRoot).append(el);   // G2-5   // LV-1: överst i laptoplayouten
    }
    el.hidden = false;
    el.querySelector("p").textContent = remembers() === String(fresh) ? "Den gamla versionen av huset ligger kvar. Stäng appen eller fliken helt och öppna den igen." : "Det finns en ny version av huset.";
  };
  const of = K.follow(KEY, (v) => { const n = Number(v && v.v) || 0; if (n === fresh) return; fresh = n; clearTimeout(timer); draw(); if (fresh > own && !guard) guard = setInterval(silent, silentMs); });
  return () => { of(); clearTimeout(timer); clearInterval(guard); if (el) el.remove(); };
}

// U8 NP-7b: admin trycker "Ladda om de andra skärmarna" → sg_ladda_om = { t }. Första beskedet är utgångsläget, så en omladdad sida laddar inte om igen.
// Sidan laddas om först när skärmen varit orörd i 30 s och inget är osparat: ingen blir avbruten.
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

export async function guards(k) { const of = await Promise.all([versionGuard(k), reloadGuard(k)]); return () => of.forEach((f) => f()); }
