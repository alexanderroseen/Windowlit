import { swipeAway, grip, rise } from "./sheet-swipe.js";
import { FOLD_ARROW } from "./fold-arrow.js";
import { CARD, trackCss } from "./lamp-row.js";
import { measuresOn, sceneLookOf, screenMode, setMode, wear } from "./themes.js";





export const STYLE_VAR = `
  :host{display:block;direction:ltr;--sg-topp:calc(var(--header-height,0px) + var(--safe-area-inset-top,env(safe-area-inset-top,0px)));
    --sg-bakgrund:#11162a;--sg-yta:rgba(14,19,34,.88);--sg-yta-panel:rgba(14,19,34,.96);--sg-yta-rad:#1a2140;--sg-kontroll:#242d4a;
    --sg-text:#fff;--sg-text-2:#e3e8f7;--sg-text-3:#c9d2ea;--sg-text-gra:#a9b1c8;
    --sg-kant:#8d9bc4;--sg-kant-yta:rgba(255,255,255,.55);--sg-kant-svag:rgba(255,255,255,.3);--sg-linje:rgba(255,255,255,.18);
    --sg-aktiv:#ffd27a;--sg-aktiv-text:#14171f;--sg-fokus:#5ce1e6;--sg-fokus-inre:#14171f;   
    --sg-varning:#ffb020;--sg-info:#8fc0ff;--sg-fara-yta:#5c1f22;--sg-fara-text:#fff;--sg-fara-kant:#ff9a9a;--sg-tand:#ffc23d;--sg-tand-kant:#ffc23d;
    --sg-schema:dark;
    --sg-fs-s:.8125rem;--sg-fs:.9375rem;--sg-fs-l:1.125rem;--sg-fs-ikon:1.25rem;
    --sg-r:10px;--sg-r-xxs:2px;--sg-r-xs:4px;--sg-r-s:6px;--sg-r-m:8px;--sg-r-l:12px;--sg-r-stor:14px;--sg-rityta:#0b0f1c;
    --sg-bild-punkt:#fff;--sg-bild-punkt-bg:rgba(10,14,28,.78);--sg-bild-punkt-ring:rgba(10,14,28,.85);--sg-bild-ink:#1b1406;--sg-bild-pa:#ffd27a;--sg-bild-pa-bg:#2a2008;
    --sg-bild-oppen:#ffb020;--sg-bild-oppen-bg:#2a1a04;--sg-bild-okand-bg:rgba(60,60,70,.9);--sg-bild-list:rgba(10,14,28,.92);--sg-bild-list-kant:rgba(255,255,255,.25)}
  :host([data-tema=bright]){
    --sg-bakgrund:#f4f6fb;--sg-yta:rgba(255,255,255,.92);--sg-yta-panel:rgba(255,255,255,.97);--sg-yta-rad:#fff;--sg-kontroll:#eef1f8;
    --sg-text:#141a2e;--sg-text-2:#1f2740;--sg-text-3:#4a5470;--sg-text-gra:#5f6880;
    --sg-kant:#5f6b8a;--sg-kant-yta:#5f6b8a;--sg-kant-svag:rgba(20,26,46,.35);--sg-linje:rgba(20,26,46,.16);
    --sg-aktiv:#9a5c00;--sg-aktiv-text:#fff;--sg-fokus:#1b4fd1;--sg-fokus-inre:#fff;
    --sg-varning:#965600;--sg-info:#1f5fbf;--sg-fara-yta:#fdeaea;--sg-fara-text:#7a1015;--sg-fara-kant:#b3261e;--sg-tand:#ffc23d;--sg-tand-kant:#7a4d00;   

    --sg-schema:light}
`;


export const STYLE_PARTS = `
  .sg-rad{display:flex;align-items:center;gap:6px 8px;min-height:48px;border-top:1px solid var(--sg-linje)}
  .sg-rad .sg-ikon{flex:0 0 auto;width:24px;height:24px;fill:currentColor}
  .sg-rad .sg-namn{flex:1 1 auto;min-width:0;overflow-wrap:anywhere;padding:4px 0}
  .sg-rad .sg-varde{flex:0 0 auto;color:var(--sg-text-3);font-size:var(--sg-fs-s)}
  .sg-rad button{border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);padding:0 12px}
  .sg-rad button[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  
  button.sg-brytare{flex:1 1 auto;min-width:0;display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px;min-height:48px;padding:4px 8px;text-align:left;font:inherit;color:var(--sg-text);background:none;border:1px solid transparent;border-radius:var(--sg-r);cursor:pointer}
  @media (hover:hover){button.sg-brytare:hover{background:var(--sg-kontroll)}}
  .sg-brytare .sg-br-namn{flex:1 1 8ch;min-width:0;overflow-wrap:anywhere}
  .sg-brytare .sg-br-lage{flex:0 0 auto;font-size:var(--sg-fs-s);color:var(--sg-text-2)}
${trackCss(".sg-brytare .sg-br-spar", '.sg-brytare[aria-checked="true"] .sg-br-spar', { edge: "var(--sg-kant)", lit: "var(--sg-aktiv)", card: "var(--sg-aktiv-text)" })}
  .sg-brytare.ljus .sg-br-spar{border-color:${CARD.edge}}.sg-brytare.ljus .sg-br-spar::after{background:${CARD.edge}}
  .sg-brytare.ljus[aria-checked="true"] .sg-br-spar{background:${CARD.lit};border-color:${CARD.lit}}.sg-brytare.ljus[aria-checked="true"] .sg-br-spar::after{background:${CARD.card}}
  .sg-brytare[aria-busy="true"] .sg-br-spar{border-style:dashed;border-color:var(--sg-text)}
  .sg-brytare:is(:disabled,[aria-disabled="true"]){cursor:not-allowed}
  .sg-brytare:is(:disabled,[aria-disabled="true"]) .sg-br-spar{opacity:.4}
  button.sg-brytare:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-1px}
  .sg-status{position:sticky;bottom:-12px;z-index:2;margin:8px -12px -12px;padding:8px 12px;background:linear-gradient(var(--sg-yta-panel),var(--sg-yta-panel)),var(--sg-bakgrund);border-top:1px solid var(--sg-linje);color:var(--sg-text-2);font-size:var(--sg-fs)}
  .sg-status:empty{display:none}
`;




export const TIME_COLOR = {"motion": "#c4cfdc", "cctv": "#a59c8f", "opening": "#ff7d5c", "read": "#ff9a80", "light": "#ffb54a", "atHome": "#7ee0a8", "robot": "#d4b0ff", "alarm": "#ff6b6b", "weather": "#9aa3b8", "bus": "#ffffff", "just": "#efe4d0", "network": "#9fd3a8"};
export const WEATHER_COLOR = {"snow": "#ffffff", "ash": "#ffd84d", "rain": "#6fb3ff", "cloud": "#9aa3b8"};
/** px for a metre when a drawing is seen from furthest away: a plot of 130 m on a phone. */
export const DRAWING_LEAST = 3;
export const DRAWING_COLOR = { current: "#efe4d0", bg: "#0f0d0b", dark: "#171512", green: "#7ee2a8", text: "#ddd5c8" };
/** Light or dark on this screen: kept in themes.js, where the dashboard and the quick card read it too. */
export const themeChoice = screenMode, saveTheme = setMode;


export function themeFrom(hass, config) {
  const v = String((config && config.theme) || "auto").toLowerCase();
  if (v === "bright" || v === "light" || v === "ljust") return "bright";
  if (v === "dark" || v === "isDark" || v === "dark" || v === "morkt") return "isDark";
  if (themeChoice() !== "auto") return themeChoice();
  const d = hass && hass.themes && hass.themes.darkMode;
  return d === false ? "bright" : "isDark";
}


export function assignTheme(el, hass, config) {
  el._lookChanged ??= () => assignTheme(el, el._hass, el._config);
  let t = el._themeForce || themeFrom(hass, config); const mode = wear(el, hass, config, t === "bright" ? "light" : "dark");
  if (t !== "night") t = mode === "light" ? "bright" : "isDark";   // a theme that is only dark is dark in a light home too
  if (el.getAttribute("data-tema") !== t) el.setAttribute("data-tema", t);
  const look = sceneLookOf(el); const seen = look + measuresOn(); if (el._sceneLook && el._lookSeen !== seen) { el._lookSeen = seen; el._drawNow(); }   // the house in 3D may have a look of its own
  return t;
}


export function showStatus(panel, txt) {
  if (!panel) return null;
  let s = panel.querySelector(":scope > .sg-status"); const fresh = !s;
  if (fresh) { s = panel._sgStatus && panel._sgStatus.el || document.createElement("p"); s.className = "sg-status"; s.setAttribute("role", "status"); s.setAttribute("aria-live", "polite"); s.textContent = ""; panel.append(s); }
  else if (s !== panel.lastElementChild) panel.append(s);

  if (fresh && txt) setTimeout(() => { if (panel._sgStatus && panel._sgStatus.el === s) s.textContent = panel._sgStatus.txt; }, 60); else s.textContent = txt || "";
  panel._sgStatus = { el: s, txt: txt || "", t: Date.now(), nameLabel: panel.getAttribute("aria-label") };

  if (!panel._sgStatusObs) {
    panel._sgStatusObs = new MutationObserver(() => {
      const q = panel._sgStatus; if (!q || q.el.isConnected || !q.txt) return;
      if (Date.now() - q.t < 8000 && panel.getAttribute("aria-label") === q.nameLabel) { panel.append(q.el); q.el.textContent = q.txt; } else q.txt = "";
    });
    panel._sgStatusObs.observe(panel, { childList: true });
  }
  return s;
}

export const CARD_CSS = `${FOLD_ARROW}
    .kort{position:relative;border-radius:var(--ha-card-border-radius,12px);overflow:hidden;background:var(--sg-bakgrund);box-shadow:var(--ha-card-box-shadow,none);border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--divider-color,transparent))}
  .ram{position:relative;width:100%;min-height:280px;max-height:min(88vh,calc(100vh - var(--header-height,56px) - 68px));background:var(--sg-bakgrund)}
  .kort.smal .ram{aspect-ratio:10/11!important;max-height:none}
  .kort.smal .ram:has(> .panel:not([hidden])){aspect-ratio:10/16!important}   
  .kort.smal .ram:has(> .panel:not([hidden])) .panel{max-height:min(56%, calc(100% - var(--topph, 54px) - 12px))}
  .kort.smal .topp{top:62px;max-width:calc(100% - 20px)}
  canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none;-webkit-tap-highlight-color:transparent}
  canvas:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-3px}
  .topp{position:absolute;left:10px;top:10px;display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start;max-width:calc(100% - var(--hb,210px))}
  .vxk{border-radius:var(--sg-r-stor);background:var(--sg-yta);border:1px solid var(--sg-kant-yta)}
  .vxk[aria-pressed="true"],.vxf[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text)}
  .zbk,.zbf,.lpf{border-radius:var(--sg-r-stor);background:var(--sg-yta);border:1px solid var(--sg-kant-yta)}
  .zbk[aria-pressed="true"],.zbf[aria-pressed="true"],.lpf[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text)}
  .zbf[hidden],.lpf[hidden]{display:none}
  .natval button[aria-busy="true"]{cursor:progress}
  .natk,.natval button{border-radius:var(--sg-r-stor);background:var(--sg-yta);border:1px solid var(--sg-kant-yta)}
  .natk[aria-expanded="true"],.natval button[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text)}
  .natval{display:flex;flex-wrap:wrap;gap:8px}
  .nband{display:flex;gap:8px;margin:6px 0}.nband button{flex:1;min-height:44px;border-radius:var(--sg-r-stor);background:var(--sg-yta);color:var(--sg-text);border:1px solid var(--sg-kant-yta);font:inherit}.nband button[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text)}
  .natk[hidden],.natval[hidden],.natval button[hidden]{display:none}
  .nh{font-size:var(--sg-fs);margin:10px 0 4px}
  .nleg,.nlista{list-style:none;margin:4px 0;padding:0}
  .nleg li{display:flex;align-items:center;gap:8px;margin:3px 0;flex-wrap:wrap}
  .nfast li{flex-wrap:nowrap}
  .nleg .kat{color:var(--sg-text-3);font-size:var(--sg-fs-s)}
  .nlista li .ovpost{display:block;width:100%;text-align:left;font-weight:600;line-height:1.3;padding:6px 12px;margin:4px 0;min-height:44px}
  .nlista .nkeep{display:flex;align-items:stretch;gap:8px;margin:4px 0}.nlista li.nkeep .ovpost{flex:1;min-width:0;width:auto;margin:0;overflow-wrap:anywhere}.ngone{flex:1;min-width:0;padding:6px 12px;font-weight:600;line-height:1.3;color:var(--sg-text-2);overflow-wrap:anywhere}
  .npin{flex:none;width:44px;min-height:44px;display:grid;place-items:center;padding:0;border-radius:var(--sg-r-stor);background:var(--sg-yta);color:var(--sg-text);border:1px solid var(--sg-kant-yta)}.npin[aria-pressed="true"],.nalways[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text)}
  .nlista .kat{display:block;font-size:var(--sg-fs-s);font-weight:400;color:var(--sg-text-3)}
  .nl{display:inline-block;width:34px;flex:0 0 34px;border-radius:3px}
  .nl-bra{height:3px;background:var(--sg-ok,#9fd3a8)}
  .nl-average{height:6px;background:var(--sg-aktiv)}
  .nl-svag{height:4px;background:repeating-linear-gradient(90deg,var(--sg-varning) 0 7px,transparent 7px 12px)}
  .nl-kabel{height:5px;background:var(--sg-text-3)}
  .vxf{border-radius:var(--sg-r-stor);background:var(--sg-yta);border:1px solid var(--sg-kant-yta)}
  .vxf[hidden]{display:none}
  .vpil{display:grid;grid-template-columns:repeat(3,minmax(44px,48px));gap:6px;justify-content:center;margin:8px -12px 0}   
  .vpil button{border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);padding:0;font-size:var(--sg-fs-ikon)}
  .vx dl{display:grid;grid-template-columns:fit-content(45%) minmax(0,1fr);gap:4px 10px;margin:8px 0 0}.vx dt{color:var(--sg-text-3)}.vx dd{margin:0;overflow-wrap:anywhere}.provres dl{grid-template-columns:1fr;gap:2px}.provres dd{margin-bottom:6px}
  .rad{display:flex;border-radius:var(--sg-r-stor);background:var(--sg-yta);border:1px solid var(--sg-kant-yta);overflow:hidden}
  button{font:inherit;font-size:var(--sg-fs);font-weight:600;min-height:44px;min-width:44px;padding:0 16px;border:0;margin:0;background:transparent;color:var(--sg-text);cursor:pointer;-webkit-appearance:none}
  .rad button[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text)}
  button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-3px;box-shadow:inset 0 0 0 5px var(--sg-fokus-inre)}
  .hoger{position:absolute;right:10px;top:10px;display:flex;gap:8px;align-items:flex-start}
  .hem,.sg-bildknapp{border-radius:var(--sg-r-stor);background:var(--sg-yta);border:1px solid var(--sg-kant-yta)}
  .tbk[hidden]{display:none}
  .fnk{padding:0;width:44px;display:inline-flex;align-items:center;justify-content:center}
  .hem svg{display:none;width:24px;height:24px;fill:currentColor}
  .kort.smal :is(.hem,.lgk,.sgk,.angk){width:44px;padding:0;display:inline-flex;align-items:center;justify-content:center}
  .kort.smal :is(.hem,.lgk,.sgk,.angk) svg{display:block}
  .kort.smal :is(.hem,.lgk,.sgk,.angk,.kartk) span{display:none}
  .fnk svg{width:24px;height:24px;fill:currentColor}
  
  :is(.lgk,.sgk,.angk){display:inline-flex;align-items:center;gap:6px;padding:0 14px}
  :is(.lgk,.sgk,.angk) svg{width:22px;height:22px;fill:currentColor;flex:none}
  .sglg h3{margin:16px 0 6px;padding:0 4px;font-size:var(--sg-fs);font-weight:600;color:var(--sg-text-2)}
  .sglg-start{margin-top:6px;display:flex;flex-wrap:wrap;align-items:center;gap:0 4px;color:var(--sg-text-2)}
  .sg-lank{background:none!important;border:0!important;color:var(--sg-text)!important;text-decoration:underline;text-underline-offset:3px;padding:0 8px;font-weight:600}
  .sglg-kvitto{margin:0;min-height:0;color:var(--sg-text-2)}.sglg-kvitto:empty{display:none}
  .sglg-rader{padding:0 12px;border-radius:16px;background:var(--sg-yta-2,var(--sg-yta))}
  .sglg-rad+.sglg-rad{border-top:1px solid var(--sg-linje)}
  .sg-lagerrad{display:grid!important;grid-template-columns:1fr auto;gap:2px 12px;align-items:center;text-align:left;min-height:52px;padding:8px 0;width:100%;background:none!important;border-color:transparent!important}
  .sg-lagerrad-namn{font-weight:600}.sg-lagerrad-text{grid-column:1;color:var(--sg-text-2);font-size:var(--sg-fs-s,.9em)}
  :is(.sg-lagerrad-lage,.sgin .fnrad input[type=checkbox]){appearance:none;-webkit-appearance:none;flex:0 0 auto;position:relative;width:46px;height:26px;margin:0;box-sizing:border-box;border-radius:13px;border:2px solid var(--sg-kant);background:var(--sg-kontroll)}
  .sg-lagerrad-lage{grid-column:2;grid-row:1/span 2}
  :is(.sg-lagerrad-lage,.sgin .fnrad input[type=checkbox])::after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:var(--sg-kant);transition:transform .15s}
  :is(.sg-lagerrad[aria-checked="true"] .sg-lagerrad-lage,.sgin .fnrad input[type=checkbox]:checked){background:var(--sg-aktiv);border-color:var(--sg-aktiv)}
  :is(.sg-lagerrad[aria-checked="true"] .sg-lagerrad-lage,.sgin .fnrad input[type=checkbox]:checked)::after{transform:translateX(20px);background:var(--sg-aktiv-text)}
  .sgin .fnrad{align-items:center;gap:12px}.sgin .fnrad input[type=checkbox]{order:2;margin-inline-start:auto}
  .sglg-fall{margin-top:16px}.sglg-rad .sglg-fall{margin:0;border-top:1px solid var(--sg-linje)}
  .sglg-fall>summary{display:flex;align-items:center;gap:8px;min-height:44px;padding:4px;cursor:pointer;list-style:none;font-weight:600;color:var(--sg-text-2)}
  .sglg-rad .sglg-fall>summary{padding:4px 0}
  .sglg-fall>summary>span{flex:1 1 auto;min-width:0;overflow-wrap:break-word}.sglg-fall>summary small{display:block;font-size:var(--sg-fs-s);font-weight:400}
  .sg-lagerrad-tung{font-weight:400;font-size:.85em;padding:0 6px;border:1px solid var(--sg-kant);border-radius:8px}
  :is(.sg-lagerrad,.sg-segval>button)[aria-disabled="true"]{opacity:.75;cursor:not-allowed}
  .sglg-last{margin:4px 0 0;font-weight:600}.sglg [role=radiogroup]{display:flex;flex-wrap:wrap}.sglg [role=radiogroup]>*{flex:1 1 0;min-width:min-content!important;overflow-wrap:break-word!important;flex-direction:column;gap:2px;padding:6px}
  .sglg-lan{margin:0 0 8px}
  .sg-bildknapp[aria-expanded="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text)}
  .sg-bildknapp[hidden],.chips .chip[hidden]{display:none}
  .fnrad{display:flex;gap:10px;align-items:flex-start;min-height:44px;padding:6px 0;border-top:1px solid var(--sg-linje);cursor:pointer}
  .fnrad input{flex:0 0 auto;width:24px;height:24px;margin:2px 0 0;accent-color:var(--sg-aktiv);cursor:pointer}
  .fnrad input:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:3px}
  .fnrad input:disabled{cursor:not-allowed}
  .fnrad .fnn{font-weight:600}
  .fnrad .fnb{display:block;font-size:var(--sg-fs-s);color:var(--sg-text-3);line-height:1.35}
  .fnrad .fnpa{font-size:var(--sg-fs-s);font-weight:600;margin-left:6px;color:var(--sg-aktiv)}
  .fnval{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0 0}
  .fnval label{font-weight:600;color:var(--sg-text-2)}
  .fnval select,.fnval input{font:inherit;font-size:var(--sg-fs);min-height:44px;box-sizing:border-box;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);padding:0 10px;max-width:100%}
  .fnval select:focus-visible,.fnval input:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .fnval button{border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll)}
  .fnom{margin:8px 0 0;color:var(--sg-text-2);font-size:var(--sg-fs);line-height:1.4}
  .prestanda{position:absolute;right:66px;bottom:10px;background:rgba(0,0,0,.82);color:var(--sg-text);font:13px/1.35 ui-monospace,Consolas,monospace;padding:6px 8px;border-radius:var(--sg-r);pointer-events:none;z-index:1}
  .kort.smal .prestanda{bottom:auto;top:64px}
  .med{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;color:var(--sg-text);font-size:var(--sg-fs);line-height:1.4;pointer-events:none}
  .med[hidden]{display:none}
  .med span{background:var(--sg-yta);padding:12px 16px;border-radius:var(--sg-r-stor)}
  .chips{display:flex;gap:8px;overflow-x:auto;padding:8px 10px;scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch;background:var(--sg-bakgrund)}
  .chips[hidden]{display:none}
  .tips{margin:0;padding:6px 12px 10px;background:var(--sg-bakgrund);color:var(--sg-text-3);font-size:var(--sg-fs-s);line-height:1.4}
  .chip{flex:0 0 auto;min-height:44px;display:inline-flex;align-items:center;gap:8px;scroll-snap-align:start;border-radius:22px;background:var(--sg-kontroll);border:1px solid var(--sg-kant);color:var(--sg-text);font-size:var(--sg-fs);font-weight:600;padding:0 16px}
  .chip[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .prick{width:10px;height:10px;border-radius:50%;background:transparent;border:2px solid var(--sg-text-3);box-sizing:border-box}
  .chip.tand .prick{background:var(--sg-tand);border-color:var(--sg-tand-kant)}
  .chip[aria-pressed="true"].tand .prick{background:var(--sg-aktiv-text);border-color:var(--sg-aktiv-text)}
  .dolt{position:absolute;margin:0;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
  .panel{position:absolute;left:10px;bottom:10px;width:min(340px,40%);max-height:calc(100% - var(--topph, 54px) - 22px);overflow:auto;box-sizing:border-box;background:var(--sg-yta-panel);color:var(--sg-text);border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r-stor);padding:10px 12px 12px;font-size:var(--sg-fs)}
  .panel[hidden]{display:none}
  .kort.smal .panel{left:6px;right:6px;bottom:6px;width:auto;max-height:min(46%, calc(100% - var(--topph, 54px) - 12px))}
  .ph{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .panel{z-index:3;scroll-padding:64px 0 56px}   
  .panel>.ph{position:sticky;top:-10px;z-index:2;margin:-10px -12px 8px;padding:4px 4px 4px 12px;background:linear-gradient(var(--sg-yta-panel),var(--sg-yta-panel)),var(--sg-bakgrund);border-bottom:1px solid var(--sg-linje)}   
  .panel>.ph .x{min-width:44px;min-height:44px}
  .panel>.ph{flex-wrap:wrap;row-gap:4px}.panel>.ph h2{flex:1 1 9ch}   
  .phh{flex:0 0 auto;min-height:44px;padding:0 10px;white-space:nowrap;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .phh:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .kort:not(.smal) .phh{display:none}
  .kort.smal .panel>.ph{touch-action:none}
  .kort.smal .ram>.panel[data-hojd=high]{max-height:calc(100% - var(--topph, 54px) - 12px)!important}
  .kort.smal .ram.medpanel>.angra{top:calc(var(--topph, 54px) + 4px);bottom:auto}   
  .ph .allt{flex:0 0 auto;margin-left:auto;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);padding:0 12px}
  .ph h2{min-width:0;overflow-wrap:anywhere;margin:0;font-size:var(--sg-fs-l);line-height:1.2}
  .x{flex:0 0 auto;border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r);font-size:var(--sg-fs-ikon);padding:0}
  .temp{margin:2px 0 6px;color:var(--sg-text-2)}
  .varn{margin:4px 0;padding:6px 8px;border-radius:var(--sg-r);background:var(--sg-fara-yta);color:var(--sg-text);border:1px solid var(--sg-fara-kant)}
  .lamp .info{padding:0;font-size:var(--sg-fs-l)}
  .alla{display:block;width:100%;margin-top:8px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll)}
  .sam{margin:4px 0 2px;color:var(--sg-text-2)}
  .chips.lager{flex-wrap:wrap;overflow-x:visible;align-items:center;padding-top:4px}
  .kort.smal .chips.lager{flex-wrap:nowrap;overflow-x:auto;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent);padding-right:28px;scroll-padding-left:10px}
  .kort.smal .chips.lager .lbl{flex:0 0 auto;scroll-snap-align:start}
  .kort.smal .chips.lager .lagerflytt{flex:0 0 auto;min-height:44px}
  .lbl{color:var(--sg-text-2);font-size:var(--sg-fs);font-weight:600;padding:0 2px}
  .chip .antal{font-weight:400}
  .lagerflytt{border-radius:22px;border:1px solid var(--sg-kant);background:var(--sg-kontroll)}
  .lagerflytt[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .lagerflytt[hidden]{display:none}
  .entlista{background:var(--sg-bakgrund);color:var(--sg-text);padding:0 10px 8px}
  .entlista[hidden]{display:none}
  .entlista summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:600;color:var(--sg-text-2);font-size:var(--sg-fs)}
  .entlista summary:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .entlista ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px}
  .entlista li button{width:100%;text-align:left;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);padding:4px 12px;font-weight:600;line-height:1.3}
  .entlista li button.aktiv{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .dolda .dhj{margin:0 0 6px;color:var(--sg-text-3);font-size:var(--sg-fs)}
  .entlista .kat{display:block;font-size:var(--sg-fs-s);font-weight:400;color:var(--sg-text-3)}
  .entlista li button.aktiv .kat{color:var(--sg-aktiv-text)}
  .verktyg{background:var(--sg-bakgrund);padding:0 10px 8px}
  .kopp{display:grid;gap:6px;margin-top:8px}.kopp label{font-weight:600;color:var(--sg-text-2)}
  .kopp select{font:inherit;font-size:var(--sg-fs);min-height:44px;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);padding:0 8px;max-width:100%}
  .kopp input{font:inherit;font-size:var(--sg-fs);min-height:44px;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);padding:0 10px;max-width:100%}
  .sgdorr{margin-top:8px}.sgdorr b{display:block;color:var(--sg-text-2);margin-bottom:6px}.sgdorr-k{display:flex;flex-wrap:wrap;gap:6px}.sgdorr-n{margin:6px 0 0;color:var(--sg-text-2);font-size:var(--sg-fs)}
  .sgdorr button{min-height:44px;padding:0 14px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll)}.sgdorr button[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .kopp select:focus-visible,.kopp input:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .verktyg{display:flex;flex-wrap:wrap;gap:8px}
  .kort.demo [data-act="info"]{display:none}
  .export,.verkt{border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll)}
  .export[aria-busy="true"],.verkt[aria-busy="true"]{cursor:progress}
  .export[hidden],.verkt[hidden]{display:none}
  .tvdialog{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(460px,calc(100% - 20px));max-height:calc(100% - 20px);overflow:auto;box-sizing:border-box;background:var(--sg-yta-panel);color:var(--sg-text);border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r-stor);padding:10px 12px 12px;font-size:var(--sg-fs);z-index:4;box-shadow:0 8px 30px rgba(0,0,0,.5)}
  .tvdialog>.ph{position:sticky;top:-10px;z-index:2;margin:-10px -12px 8px;padding:4px 4px 4px 12px;min-height:44px;background:linear-gradient(var(--sg-yta-panel),var(--sg-yta-panel)),var(--sg-bakgrund);border-bottom:1px solid var(--sg-linje)}   
  .tvdialog>.ph .x{min-width:44px;min-height:44px}.tvdialog>.ph .x[hidden]{display:none}.tvdialog{scroll-padding:64px 0 12px}
  .tvdialog.tvhel{position:fixed;inset:0;display:flex;flex-direction:column;transform:none;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:solid transparent;border-width:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px);border-radius:0;box-shadow:none;background:linear-gradient(var(--sg-yta-panel),var(--sg-yta-panel)),var(--sg-bakgrund)}
  .tvdialog.tvhel>*{flex:none}
  .tvdialog.tvhel>.tvknappar{position:sticky;bottom:-12px;z-index:1;margin:auto -12px -12px;padding:8px 12px 12px;background:linear-gradient(var(--sg-yta-panel),var(--sg-yta-panel)),var(--sg-bakgrund);border-top:1px solid var(--sg-linje)}
  .tvdialog h2:focus{outline:none}
  .tvdialog h2:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .tvlista{margin:6px 0;padding-left:20px;line-height:1.4}.tvlista li{margin:3px 0}.tvdel{font-weight:600}
  .tvfel{margin:6px 0;padding:6px 8px;border-radius:var(--sg-r);background:var(--sg-fara-yta);color:var(--sg-text);border:1px solid var(--sg-fara-kant)}
  .tvknappar{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;margin-top:10px}
  .tvknappar button{border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll)}
  .tvknappar .tvprim{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
.tvh3{font-size:1em;margin:12px 0 4px}
.tvpunkter{list-style:none;margin:4px 0;padding:0}
.tvpunkter li{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:6px 0;border-top:1px solid var(--sg-linje);line-height:1.35}
.tvpunkter .tvtid{font-weight:600}
.tvpunkter button{flex:none;min-height:44px;min-width:44px;padding:0 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:inherit}
  .oversikt{display:grid;gap:6px;padding:8px 10px 2px;background:var(--sg-bakgrund);color:var(--sg-text)}
  .oversikt[hidden]{display:none}
  .ovrad{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;min-height:44px;box-sizing:border-box;border:1px solid var(--sg-kant-svag);border-radius:var(--sg-r-stor);padding:4px 6px 4px 10px;background:var(--sg-yta-rad)}
  .ovrad.varn{border-color:var(--sg-varning);border-width:2px}
  .ovrad.brattom{border-color:var(--sg-info);border-width:2px}
  .ovrad[hidden]{display:none}
  .ovrad [data-vikt][hidden]{display:none}
  .ovvik{display:inline-flex;align-items:center;font-weight:600}
  .ovi{flex:0 0 auto;width:24px;height:24px;fill:currentColor}
  .ovt{flex:1 1 220px;min-width:0;font-size:var(--sg-fs);line-height:1.35;overflow-wrap:anywhere}
  .ovt b{font-weight:700}
  .ovs{color:var(--sg-text-3);font-size:var(--sg-fs-s)}
  .ovfakta{display:block;color:var(--sg-text-2);font-size:var(--sg-fs-s)}.ovfakta>span{display:inline-block;white-space:pre-wrap}
  .ovk{display:flex;flex-wrap:wrap;gap:6px}
  .ovrad button,.ovlista button,.ovform button{border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll)}
  .ovrad button[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .inst{text-decoration:line-through}
  .ovlista{flex:1 1 100%;margin:0 0 4px}
  .ovlista summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:600;color:var(--sg-text-2);font-size:var(--sg-fs)}
  .ovlista summary:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .tidfilt{display:flex;align-items:center;gap:8px;margin:0 0 6px;font-size:var(--sg-fs)}
  .tidfilt select{font:inherit;min-height:44px;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);padding:0 8px}
  .tidfilt select:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .tidfler{margin-top:6px;min-height:44px;width:100%}
  .ovlista ul{list-style:none;margin:0;padding:0;display:grid;gap:6px}
  .ovlista li{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-width:0}   
  .ovlista li .ovpost{flex:1 1 28ch;min-width:0;min-height:44px;text-align:left;font-weight:600;line-height:1.3;padding:4px 12px}
  .ovlista li .ovpost.viktig{border-color:var(--sg-varning);border-width:2px}
  .ovlista .kat{display:block;font-size:var(--sg-fs-s);font-weight:400;color:var(--sg-text-3)}
  .ovkalla summary{font-weight:400;font-size:var(--sg-fs-s);color:var(--sg-text-3)}
  .ovkalla li{display:block;font-size:var(--sg-fs-s);line-height:1.4;color:var(--sg-text-2);overflow-wrap:anywhere}
  .ovkalla .ovid{color:var(--sg-text-3);font-family:monospace;font-size:var(--sg-fs-s)}
  .ovkalla li.ovgra{color:var(--sg-text-gra)}
  .ovkalla li.ovgra b{color:var(--sg-text-gra)}
  .ovform{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:6px 0}
  .ovform label{display:grid;gap:4px;font-size:var(--sg-fs-s);font-weight:600;color:var(--sg-text-2)}
  .ovform input{font:inherit;font-size:var(--sg-fs);min-height:44px;box-sizing:border-box;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);padding:0 10px;width:100%}
  .ovform input:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .tidmarke{position:absolute;left:8px;bottom:8px;z-index:3;display:flex;align-items:center;gap:8px;max-width:calc(100% - 16px);box-sizing:border-box;padding:4px 4px 4px 12px;border-radius:var(--sg-r-stor);background:var(--sg-yta);color:var(--sg-text);border:2px solid var(--sg-info);font-size:var(--sg-fs);font-weight:600}
  .tidmarke[hidden]{display:none}
  .angra{position:absolute;right:10px;bottom:10px;z-index:4;display:flex;align-items:center;gap:8px;max-width:calc(100% - 20px);box-sizing:border-box;padding:4px 4px 4px 12px;border-radius:var(--sg-r-stor);background:var(--sg-yta);border:1px solid var(--sg-kant-yta);color:var(--sg-text);font-size:var(--sg-fs)}
  .angra[hidden],.angra button[hidden]{display:none}.angk[hidden]{display:none!important}
  .angra{box-shadow:var(--sg-skugga-2)}
  .angra button{min-height:44px;min-width:44px;padding:0 14px;font:inherit;font-weight:700;color:var(--sg-aktiv-text);background:var(--sg-aktiv);border:1px solid var(--sg-aktiv);border-radius:var(--sg-r);cursor:pointer}
  .angra .gom{color:var(--sg-text);background:var(--sg-yta);border-color:var(--sg-kant-yta)}
  .angra button{flex:none}
  .angratxt{min-width:0;overflow-wrap:anywhere}
  .angra button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .tidmarke button{border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll)}
  .tidrad .ovt{flex-basis:100%}
  .tidrad.bakat{border-color:var(--sg-info);border-width:2px}
  .tidstyr{display:flex;flex-wrap:wrap;align-items:center;gap:6px;flex:1 1 100%}
  .tidstyr .tidsp{flex:1 1 100%;display:flex;align-items:center;gap:8px}
  .tidstyr input[type=range]{flex:1 1 auto;min-width:0;height:44px;accent-color:var(--sg-aktiv);margin:0}
  .tidstyr input[type=range]:focus-visible,.tidstyr input[type=date]:focus-visible,.tidstyr select:focus-visible,.tidspar:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .tidstyr input[type=date],.tidstyr select{font:inherit;font-size:var(--sg-fs);min-height:44px;box-sizing:border-box;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);padding:0 8px;color-scheme:var(--sg-schema)}
  .tidspar{flex:1 1 100%;display:grid;grid-template-columns:max-content 1fr;gap:2px 8px;align-items:center;font-size:var(--sg-fs-s);color:var(--sg-text-3);cursor:pointer}
  .tidspar svg{background:var(--sg-rityta);width:100%;height:12px;display:block}
  .tidskala{grid-column:2;display:flex;justify-content:space-between;font-size:var(--sg-fs-s);color:var(--sg-text-3)}
  .ovinne{display:contents}
  .ovskala{flex:1 1 100%;display:grid;grid-template-columns:1fr;gap:4px;font-size:var(--sg-fs-s);color:var(--sg-text-2)}
  .ovskala i{display:block;height:10px;border-radius:5px;border:1px solid var(--sg-kant-yta);background:linear-gradient(90deg,#4a8cff 0%,#3fc6c0 16.7%,#46c46e 41.7%,#ffd23d 66.7%,#ff6a3d 100%)}
  .ovskala-el i{background:linear-gradient(90deg,#46c46e 0%,#46c46e 35%,#ffd23d 70%,#ff6a3d 100%)}
  .ovskala-avv i{background:linear-gradient(90deg,#4a8cff 0%,#3fc6c0 26%,#46c46e 40%,#46c46e 60%,#ffd23d 78%,#ff6a3d 100%)}
  .ovkamera{display:block;width:100%;max-width:640px;height:auto;margin:6px 0;border-radius:var(--sg-r);background:var(--sg-bakgrund)}
  .ovk-in label{display:inline-flex;align-items:center;gap:4px;min-height:44px}
  .sgkam{display:flex;flex-direction:column;gap:8px;padding:0 12px 12px}
  .sgkam-bild{position:relative;aspect-ratio:16/9;width:100%;border-radius:var(--sg-r);background:var(--sg-bakgrund);overflow:hidden}
  .sgkam-bild>*{display:block;width:100%;height:100%;object-fit:contain}
  .sgkam-bild p{display:flex;align-items:center;justify-content:center;margin:0;padding:12px;text-align:center;color:var(--sg-text-2)}
  .sgkam p{margin:0;color:var(--sg-text-2)}
  .sgkam-ptz{display:flex;flex-wrap:wrap;align-items:center;gap:12px 24px}
  .sgkam-pilar{display:grid;grid-template-columns:repeat(3,48px);grid-template-rows:repeat(3,48px);gap:4px}
  .sgkam-pilar button,.sgkam-zoom button{min-width:48px!important;min-height:48px!important;padding:0;font-size:1.2em;touch-action:none;user-select:none;-webkit-user-select:none}
  .sgkam-pilar [data-ptz=up]{grid-column:2;grid-row:1}.sgkam-pilar [data-ptz=left]{grid-column:1;grid-row:2}
  .sgkam-pilar [data-ptz=home]{grid-column:2;grid-row:2;font-size:.85em}.sgkam-pilar [data-ptz=right]{grid-column:3;grid-row:2}
  .sgkam-pilar [data-ptz=down]{grid-column:2;grid-row:3}
  .sgkam-zoom{display:flex;align-items:center;gap:8px}
  .sgkam button[aria-busy=true]{opacity:.7;cursor:progress}
  .ovk-in select{min-height:44px}
  .ovbalans{flex:1 1 100%;display:grid;gap:6px;min-width:0}
  .ovbalans p{margin:0;line-height:1.4;overflow-wrap:anywhere}
  .ovk-in{display:inline-flex;flex-wrap:wrap;align-items:flex-end;gap:6px;vertical-align:middle}
  .ovlista li.ovs{display:block;line-height:1.4;overflow-wrap:anywhere}
  .ovlista li.ovs button{margin:4px 6px 0 0}
  .ovform select{font:inherit;font-size:var(--sg-fs);min-height:44px;box-sizing:border-box;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);padding:0 8px;width:100%;color-scheme:var(--sg-schema)}
  .ovform select:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .ovstatus:empty{display:none}
  .ovstatus{flex:1 1 100%;margin:0;min-height:1.2em;font-size:var(--sg-fs);color:var(--sg-text-2)}
  @media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;






const ASK_CSS = `
  .sg-fraga{box-sizing:border-box;width:min(440px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;margin:auto;padding:16px;
    border:1px solid var(--sg-kant);border-radius:var(--sg-r-stor);background:var(--sg-yta-panel);color:var(--sg-text);font-size:var(--sg-fs);line-height:1.4;color-scheme:var(--sg-schema)}
  .sg-fraga::backdrop{background:rgba(15,13,11,calc(.6*var(--veil,1)))}
  @media (max-width:600px){.sg-fraga{width:100%;max-width:100%;margin:auto 0 0;border-width:1px 0 0;border-radius:var(--sg-r-stor) var(--sg-r-stor) 0 0;padding-bottom:calc(16px + env(safe-area-inset-bottom,0px))}.sg-fraga-knappar button{flex:1 1 auto}}
  @media (max-width:600px){${grip(".sg-fraga", "var(--sg-text-3)")}${rise(".sg-fraga[open]")}@media (pointer:coarse){.sg-fraga::before{margin:-8px auto 8px}}}
  .sg-fraga h2{margin:0 0 8px;font-size:var(--sg-fs-l);overflow-wrap:anywhere}
  .sg-fraga h2:focus{outline:none}
  .sg-fraga p{margin:0 0 16px;color:var(--sg-text-2);overflow-wrap:anywhere}
  .sg-fraga-falt{display:grid;gap:4px;margin:0 0 16px;font-weight:600}.sg-fraga-falt input{min-height:44px;box-sizing:border-box;width:100%;padding:0 8px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);font:inherit}.sg-fraga-falt input:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sg-fraga-knappar{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}
  .sg-fraga button{min-height:44px;min-width:44px;padding:6px 16px;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .sg-fraga button.sg-ja{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .sg-fraga button.sg-fara{background:var(--sg-fara-yta);color:var(--sg-fara-text);border-color:var(--sg-fara-kant);border-width:2px}
  .sg-fraga button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  @media (max-width:420px){.sg-fraga-knappar{flex-direction:column-reverse}.sg-fraga button{width:100%}}
`;
let askNr = 0;
const openUpQuestions = new Set();

export function closeQuestions(rotation) { for (const d of [...openUpQuestions]) { if (rotation && d.getRootNode() !== rotation) continue; closeDialog(d); } }



export function closeDialog(d) { try { if (d.open) d.close(); } catch (e) {   } d.dispatchEvent(new Event("close")); }
export function atClose(d, fn) {
  let custom = 0;
  d.addEventListener("close", (e) => { if (!e.isTrusted) custom++; else if (custom > 0) { custom--; return; } fn(e); });
}
const escH = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function ask(var_, o = {}) {
  const rotation = (var_ && var_.shadowRoot) || (var_ && var_.getRootNode && var_.getRootNode()) || document;
  const fixed = rotation.nodeType === 11 ? rotation : document.body;
  const custom = Array.isArray(o.choice) && o.choice.length;
  const choice = custom ? o.choice : [{ id: true, text: o.ja || "Continue", dangerous: !!o.dangerous, ja: !o.dangerous }, { id: false, text: o.no || "Cancel" }];
  const esc = custom ? ("standard" in o ? o.standard : choice[choice.length - 1].id) : false;
  const focusId = custom ? esc : (o.dangerous ? false : true);
  const nr = ++askNr, time = `sgfr-t${nr}`, xid = `sgfr-x${nr}`;
  const before = rotation.activeElement || document.activeElement;
  const d = document.createElement("dialog");
  d.className = "sg-fraga"; d.setAttribute("role", "alertdialog"); d.setAttribute("aria-modal", "true");
  d.setAttribute("aria-labelledby", time); if (o.text) d.setAttribute("aria-describedby", xid);
  d.innerHTML = `<style>${ASK_CSS}</style><h2 id="${time}" tabindex="-1">${escH(o.title || "Are you sure?")}</h2>${o.text ? `<p id="${xid}"${/\n/.test(o.text) ? ' style="white-space:pre-line"' : ""}>${escH(o.text)}</p>` : ""}${o.inner || ""}
    <div class="sg-fraga-knappar">${choice.map((v, i) => `<button type="button" data-i="${i}" class="${v.dangerous ? "sg-fara" : v.ja ? "sg-ja" : ""}">${escH(v.text)}</button>`).join("")}</div>`;
  fixed.appendChild(d);
  return new Promise((done) => {
    let reply = esc;
    let answered = false;
    d.addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (b) { reply = choice[Number(b.dataset.i)].id; closeDialog(d); } });
    d.addEventListener("cancel", (e) => { e.preventDefault(); reply = esc; closeDialog(d); });
    d.addEventListener("keydown", (e) => e.stopPropagation());
    swipeAway(d, { box: () => d, shut: () => { reply = esc; closeDialog(d); }, head: "h2" });   // pulled away is the same as no
    openUpQuestions.add(d);
    d.addEventListener("close", () => {
      if (answered) return; answered = true;
      openUpQuestions.delete(d); d.remove();
      if (before && before.isConnected && before.focus) { try { before.focus({ preventScroll: true }); } catch (e) {   } }
      done(reply);
    });
    d.showModal();
    const f = choice.findIndex((v) => v.id === focusId);
    (d.querySelector(`button[data-i="${f < 0 ? choice.length - 1 : f}"]`) || d.querySelector("h2")).focus();
    if (o.opened) o.opened(d, (id) => { reply = id; closeDialog(d); });   // inner: a field of its own, which who asks reads. The second one answers, as a button does
  });
}
