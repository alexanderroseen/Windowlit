// Varning för gammal version (UX-genomgången U3, NEONPLAN punkt 7). En väggplatta kan stå öppen i veckor med gammal kod.
// scripts/publicera_3dkort.py skriver sg_version = { v } i HA sist av allt. Kortet följer nyckeln och jämför med sin egen ?v=.
// Vaken sida laddas aldrig om av sig själv: någon kan vara mitt i något. "Senare" döljer raden i fyra timmar.
// I vila (skärmsläckaren) är raden dold och ingen mitt i något: då laddas sidan om själv, en gång per version.
const NYCKEL = "sg_version", SENARE_MS = 4 * 3600e3, LS = "sg_version_omladdad";
const EGEN = Number(new URL(import.meta.url).searchParams.get("v")) || 0;   // 0 = testsidan: ingen vakt
const CSS = `.verny{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin:8px;padding:6px 6px 6px 12px;border-radius:var(--sg-r-stor);background:var(--sg-yta-panel);border:1px solid var(--sg-aktiv);color:var(--sg-text);font-size:var(--sg-fs);line-height:1.4}
  .verny[hidden]{display:none}.verny p{flex:1 1 12rem;margin:0}
  .verny button{min-height:44px;min-width:44px;padding:0 14px;font:inherit;font-weight:700;border-radius:var(--sg-r);border:1px solid var(--sg-aktiv);background:var(--sg-aktiv);color:var(--sg-aktiv-text);cursor:pointer}
  .verny button.sen{background:transparent;color:var(--sg-text);border-color:#aab2c0}
  .verny button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}`;
const minns = (v) => { try { if (v === undefined) return sessionStorage.getItem(LS); sessionStorage.setItem(LS, v); } catch (e) { /* privat läge */ } return null; };

// svarar med en funktion som avslutar. egen och ladda byts bara i prov
export async function versionsvakt(k, egen = EGEN, ladda = () => location.reload(), tystMs = 60e3) {
  if (!egen) return () => {};
  const K = await k._kalla(); if (!K.folj) return () => {};
  let el = null, ny = 0, timer = 0, vakt = 0;
  // väntar minst ett varv efter beskedet, så att publiceringen hinner bli klar
  const tyst = () => { if (ny > egen && k.hasAttribute("data-vila") && minns() !== String(ny)) { minns(String(ny)); ladda(); } };
  const rita = () => {
    const visa = ny > egen; if (!visa) { if (el) el.hidden = true; return; }
    if (!el) {
      el = document.createElement("div"); el.className = "verny"; el.hidden = true;
      el.innerHTML = `<style>${CSS}</style><p role="status"></p><button type="button" class="om">Ladda om</button><button type="button" class="sen">Senare</button>`;
      el.querySelector(".om").onclick = () => { minns(String(ny)); ladda(); };
      el.querySelector(".sen").onclick = () => { el.hidden = true; clearTimeout(timer); timer = setTimeout(rita, SENARE_MS); if (k._canvas) k._canvas.focus({ preventScroll: true }); };
      const fore = k._laptop && k._laptop.pa ? k._ram_el : k.shadowRoot.querySelector(".oversikt");
      if (fore) fore.before(el); else (k._kort || k.shadowRoot).append(el);   // G2-5   // LV-1: överst i laptoplayouten
    }
    el.hidden = false;
    el.querySelector("p").textContent = minns() === String(ny) ? "Den gamla versionen av huset ligger kvar. Stäng appen eller fliken helt och öppna den igen." : "Det finns en ny version av huset.";
  };
  const av = K.folj(NYCKEL, (v) => { const n = Number(v && v.v) || 0; if (n === ny) return; ny = n; clearTimeout(timer); rita(); if (ny > egen && !vakt) vakt = setInterval(tyst, tystMs); });
  return () => { av(); clearTimeout(timer); clearInterval(vakt); if (el) el.remove(); };
}

// U8 NP-7b: admin trycker "Ladda om de andra skärmarna" → sg_ladda_om = { t }. Första beskedet är utgångsläget, så en omladdad sida laddar inte om igen.
// Sidan laddas om först när skärmen varit orörd i 30 s och inget är osparat: ingen blir avbruten.
const LEDIG_MS = 30e3;
export async function omladdningsvakt(k, ladda = () => location.reload()) {
  const K = await k._kalla(); if (!K.folj) return () => {};
  let bas, sen = 0, timer = 0;
  const rort = () => { sen = Date.now(); }, TYP = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"];
  for (const t of TYP) window.addEventListener(t, rort, { capture: true, passive: true });
  const osparat = () => {
    const L = k._lage, v = k._ark && k._ark.v;
    try { return !!(L && (L.pagar || L.aktiva().some((x) => L.osparat(x)))) || !!(v && (v.osparatAntal > 0 || (v.osparat && v.osparat()))) || !!(k._inst && k._inst.oppen) || !!k.shadowRoot.querySelector("dialog[open]")
        || !!k._gaPa || !!(k._fn && k._fn.aktiva.get("godnatt") || {}).igang; } catch (e) { return true; }
  };
  const forsok = () => { if (Date.now() - sen >= LEDIG_MS && !osparat()) { clearInterval(timer); timer = 0; ladda(); } };
  const av = K.folj("sg_ladda_om", (v) => {
    const t = Number(v && v.t) || 0; if (bas === undefined) { bas = t; return; }
    if (t === bas) return; bas = t;
    if (!t || t === k._omladdEgen) return;
    if (!timer) timer = setInterval(forsok, 3000); forsok();
  });
  return () => { av(); clearInterval(timer); for (const t of TYP) window.removeEventListener(t, rort, { capture: true }); };
}

export async function vakter(k) { const av = await Promise.all([versionsvakt(k), omladdningsvakt(k)]); return () => av.forEach((f) => f()); }
