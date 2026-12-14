// PR-3 (PLAN-PRODUKT §4f, REGISTER PRODUKT-4, PRODUKT-I8, I54, I57): komponentbiblioteket för C Lampljus, bakom designflaggan.
// Två delar:
// 1. UI_CSS – komponenternas utseende och alla tillstånd (normal, hovra, fokus, tryckt, av, laddar, fel). Allt ligger under
//    :host([data-design="2"]) så att inget ändras utan flaggan. Samma CSS ger även de befintliga klasserna (button, .chip, .sg-rad,
//    .sglr, .panel, .sgark, .angra …) det nya utseendet – så byts komponenterna i alla vyer på en gång, utan att varje vy skrivs om.
// 2. Små hjälpfunktioner som ger HTML (samma stil som resten av kortet: mallsträngar, inget ramverk): knapp, siffra, ratt, skelett, tomt, avsnitt.
//    Ikoner ur fn/ikoner.js; en ikon är aldrig ensam bärare av betydelse (text eller aria-label finns alltid).
import { ikon } from "../ikoner.js";
import { KURVA_CSS } from "./kurva.js";   // PR-8: kurvornas utseende följer med komponenterna

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const tal = (v, d = 1) => { const f = Math.pow(10, d); return String(Math.round(v * f) / f).replace(".", ",").replace("-", "−"); };
const X = ':host([data-design="2"])';
const F = '.sgark-flikar [role=tab],.rtflik [role=tab]', T = `${X} :is(.sglr button,${F})`;   // UX-PRO-1c: en flik överallt (lägesraden, arken, ritaren)

/* ---------- CSS ---------- */
export const UI_CSS = `
  /* Grund: alla knappar */
  ${X} button{font-weight:var(--sg-vikt-halv);border-radius:var(--sg-r);transition:background-color var(--sg-t-snabb) var(--sg-ease-ut),color var(--sg-t-snabb),border-color var(--sg-t-snabb),transform var(--sg-t-snabb) var(--sg-ease-ut)}
  ${X} button:active:not([disabled]):not([aria-disabled=true]){transform:scale(.97)}
  ${X} button:is([disabled],[aria-disabled=true]){opacity:.55;cursor:not-allowed}
  ${X} button[aria-busy=true]{cursor:progress}
  ${X} button[aria-busy=true]::after{content:"";width:14px;height:14px;margin-left:8px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;display:inline-block;vertical-align:-2px;animation:sgsnurr .8s linear infinite}
  @keyframes sgsnurr{to{transform:rotate(360deg)}}
  @media (prefers-reduced-motion:reduce){${X} button[aria-busy=true]::after{animation:none;border-right-color:currentColor;opacity:.6}${X} button:active{transform:none}}

  /* Fokus (PRODUKT-I54) */
  ${X} :is(button,a,summary,select,input,[tabindex]):focus-visible{outline:2px solid var(--sg-fokus);outline-offset:2px;box-shadow:0 0 0 2px var(--sg-fokus-inre)}
  ${X} canvas:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-3px;box-shadow:none}

  /* Knapptyper */
  ${X} .sg-knapp{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:var(--sg-knapp-h);padding:0 18px;border:1px solid transparent;text-align:center;line-height:1.2}
  ${X} .sg-knapp .sg-i{--sg-ikon-storlek:20px}
  ${X} .sg-knapp.primar{background:var(--sg-knapp-primar-bg);color:var(--sg-knapp-primar-text)}
  ${X} .sg-knapp.primar:hover{box-shadow:inset 0 0 0 100vmax var(--sg-yta-svag)}   /* hovra: tunn slöja (färgblandning stöds inte i äldre WebView) */
  ${X} .sg-knapp.sekundar{background:var(--sg-knapp-bg);color:var(--sg-knapp-text);border-color:var(--sg-knapp-kant)}
  ${X} .sg-knapp.sekundar:hover{background:var(--sg-yta-3);border-color:var(--sg-knapp-kant)}
  ${X} .sg-knapp.spok{background:transparent;color:var(--sg-text-2)}
  ${X} .sg-knapp.spok:hover{background:var(--sg-yta-svag);color:var(--sg-text)}
  ${X} .sg-knapp.fara{background:var(--sg-knapp-fara-bg);color:var(--sg-knapp-fara-text);border-color:var(--sg-fara-kant)}
  ${X} .sg-knapp.liten{min-height:44px;padding:0 14px;font-size:var(--sg-fs)}
  ${X} .sg-knapp.bred{width:100%}

  /* Befintliga knappar i raderna och arken får den sekundära formen */
  ${X} :is(.sg-rad button:not(.sg-brytare),.sgsc button,.sgrum .allt,.sgrum .klim button,.vpil button,.fnval button,.tvknappar button,.entlista li button){border:1px solid var(--sg-knapp-kant);background:var(--sg-knapp-bg);border-radius:var(--sg-r)}
  ${X} :is(.sg-rad button:not(.sg-brytare),.sgsc button,.sgrum .allt,.sgrum .klim button,.fnval button,.tvknappar button,.entlista li button):hover{background:var(--sg-yta-3);border-color:var(--sg-knapp-kant)}
  ${X} button.sg-brytare{border-radius:var(--sg-r)}
  ${X} button.sg-brytare:hover{background:var(--sg-yta-svag)}

  /* Chip = filter och rumsval (PRODUKT-I57) */
  ${X} .chip{border-radius:var(--sg-r-pill);background:var(--sg-yta-2);border:1px solid var(--sg-harlinje);font-weight:var(--sg-vikt-halv)}
  ${X} .chip:hover{background:var(--sg-yta-3);border-color:var(--sg-kant-svag)}
  ${X} .sglager .chip{background:var(--sg-yta-3);color:var(--sg-text);border-color:var(--sg-kant-svag)}   /* "Visas: Växter ✕" = aktivt filter */
  ${X} .chip[aria-pressed=true]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  /* UX-PRO-2b */
  ${X} .sg-segval{display:inline-flex;flex-wrap:wrap;gap:2px;max-width:100%;padding:3px;border-radius:var(--sg-r-stor);background:var(--sg-yta-2);border:1px solid var(--sg-knapp-kant)}
  ${X} .sg-segval>button{display:inline-flex;align-items:center;gap:6px;padding:0 14px;border:0;background:none;color:var(--sg-text)}
  ${X} .sg-segval>button svg{width:20px;height:20px;fill:currentColor;flex:none}
  ${X} .sg-segval>:is([aria-pressed=true],[aria-checked=true]){background:var(--sg-aktiv);color:var(--sg-aktiv-text);font-weight:700}
  ${X} .sglg-lan.sg-segval{flex-wrap:wrap;overflow:visible;-webkit-mask-image:none;mask-image:none;padding:3px}${X} .sg-segval>.lbl{display:none}${X} .sg-segval>.chip{border-radius:var(--sg-r)}${X} .sg-segval>.lagerflytt{flex-basis:100%;border-top:1px solid var(--sg-knapp-kant)}
  ${X} .prick{border-width:1.5px}
  ${X} .lamp .sg-brytare[aria-checked=true]{box-shadow:inset 4px 0 0 var(--sg-tand-kant)}
  ${X} .chip.tand .prick,${X} .sglr .mrk .prick{background:var(--sg-tand);border:1.5px solid var(--sg-tand-kant)}

  /* Segment (lägesraden) */
  ${X} .sglr{position:relative;gap:2px;padding:6px 10px 0;background:var(--sg-yta-1);border-bottom:1px solid var(--sg-harlinje)}
  ${T}{background:transparent;border:0;border-radius:var(--sg-r) var(--sg-r) 0 0;color:var(--sg-text-3);font-weight:var(--sg-vikt-halv);font-size:var(--sg-fs)}
  ${T}:hover{color:var(--sg-text);background:var(--sg-yta-svag)}
  ${T}[aria-selected=true]{color:var(--sg-text)}
  ${X} :is(${F})[aria-selected=true]{box-shadow:inset 0 -3px 0 var(--sg-aktiv)}
  ${X} :is(.sgark-flikar,.rtflik){gap:0 4px;border-bottom:1px solid var(--sg-harlinje)}
  ${X} .sglr .mrk{color:var(--sg-text-2);font-weight:var(--sg-vikt-halv)}
  .sg-seg-mark{display:none}
  ${X} .sg-seg-mark{display:block;position:absolute;left:0;bottom:-1px;height:3px;width:var(--w,0);border-radius:var(--sg-r-pill) var(--sg-r-pill) 0 0;background:var(--sg-aktiv);transform:translateX(var(--x,0));transition:transform var(--sg-t-mellan) var(--sg-ease-ut),width var(--sg-t-mellan) var(--sg-ease-ut);pointer-events:none}
  ${X} .sglr[data-seg-ny] .sg-seg-mark{transition:none}

  /* Koll, Utforska och översiktsraderna utan lådor i lådor (PRODUKT-4) */
  ${X} .ovrad{border:0;border-top:1px solid var(--sg-harlinje);border-radius:0;background:none;padding:10px 2px}
  ${X} .ovrad.varn{border:0;border-top:1px solid var(--sg-harlinje);box-shadow:inset 3px 0 0 var(--sg-varning);padding-left:14px}
  ${X} .okl .ovpost{border:1px solid var(--sg-harlinje);background:var(--sg-yta-2)}
  ${X} .okl .ovpost.viktig{border:1px solid var(--sg-harlinje);box-shadow:inset 3px 0 0 var(--sg-varning)}
  /* ✕ i filterchipen som ikon (glyfen ritades som en ruta i Geist) */
  ${X} .sglager .chip .x{font-size:0;width:18px;height:18px;flex:none;background:currentColor;-webkit-mask:var(--sg-ikon-x) center/contain no-repeat;mask:var(--sg-ikon-x) center/contain no-repeat}
  ${X}{--sg-ikon-x:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M6.5 6.5l11 11M17.5 6.5l-11 11'/%3E%3C/svg%3E")}

  /* Lista med hårlinjer */
  ${X} .sg-rad{border-top-color:var(--sg-harlinje)}
  ${X} :is(.sg-rad,.okl li,.nlista li){transition:background-color var(--sg-t-snabb)}

  /* Panel och ark: höjd med skugga, inte kontur */
  ${X} .panel{background:var(--sg-panel-bg);border-color:var(--sg-harlinje);border-radius:var(--sg-panel-r);box-shadow:var(--sg-panel-skugga)}
  @supports (backdrop-filter:blur(1px)){${X} .panel{-webkit-backdrop-filter:var(--sg-panel-blur);backdrop-filter:var(--sg-panel-blur)}}
  ${X} .sgark{background:var(--sg-yta-1)}
  ${X} .sgark :is(h2,h3){font-weight:var(--sg-vikt-fet)}

  /* Toast (ångra-raden) */
  ${X} .angra{border-radius:var(--sg-r-pill);background:var(--sg-yta-3);border-color:var(--sg-harlinje);box-shadow:var(--sg-skugga-2);color:var(--sg-text)}

  /* Siffra med enhet och "sedan" */
  .sg-siffra{display:inline-flex;align-items:baseline;gap:4px;font-variant-numeric:tabular-nums}
  .sg-siffra b{font-family:var(--sg-typ-siffror);font-size:var(--sg-fs-xl,1.5rem);font-weight:var(--sg-vikt-halv,500);letter-spacing:-.01em}
  .sg-siffra .enh{color:var(--sg-text-2)}
  .sg-siffra .sedan{color:var(--sg-text-3);font-size:var(--sg-fs-s);margin-left:4px}

  /* Skelett (laddar) och tomt läge */
  .sg-skelett{display:flex;flex-direction:column;gap:8px;padding:8px 0}
  .sg-skelett i{display:block;height:14px;border-radius:var(--sg-r-data,6px);background:linear-gradient(90deg,var(--sg-yta-2),var(--sg-yta-3),var(--sg-yta-2));background-size:200% 100%;animation:sgskel 1.4s ease-in-out infinite}
  .sg-skelett i:nth-child(2){width:72%}.sg-skelett i:nth-child(3){width:48%}
  @keyframes sgskel{from{background-position:100% 0}to{background-position:-100% 0}}
  @media (prefers-reduced-motion:reduce){.sg-skelett i{animation:none}}
  .sg-tomt{margin:4px 0;color:var(--sg-text-2)}

  /* Avsnitt: liten etikett (versaler bara här, sparsamt) + innehåll */
  .sg-avsnitt{margin:14px 0 0}
  .sg-avsnitt>h3{margin:0 0 4px;font-size:var(--sg-fs-s);font-weight:var(--sg-vikt-fet,600);letter-spacing:.06em;text-transform:uppercase;color:var(--sg-text-3)}

  /* Värmeratten (PRODUKT-I27): rund skala, stor siffra, − och + som riktiga knappar */
  .sg-ratt{display:grid;grid-template-columns:48px 1fr 48px;align-items:center;gap:8px;margin:8px 0}
  .sg-ratt .skiva{position:relative;width:min(168px,100%);aspect-ratio:1;justify-self:center}
  .sg-ratt svg{display:block;width:100%;height:100%}
  .sg-ratt .bana{fill:none;stroke:var(--sg-harlinje);stroke-width:8;stroke-linecap:round}
  .sg-ratt .fylld{fill:none;stroke:var(--sg-ljus-pa);stroke-width:8;stroke-linecap:round;transition:stroke-dashoffset var(--sg-t-mellan,250ms) var(--sg-ease-ut,ease-out)}
  .sg-ratt .nu{fill:var(--sg-text);stroke:var(--sg-yta-1);stroke-width:2}
  .sg-ratt .mitt{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;line-height:1.15}
  .sg-ratt .mal{font-family:var(--sg-typ-siffror);font-size:2.25rem;font-weight:var(--sg-vikt,400);letter-spacing:-.02em;font-variant-numeric:tabular-nums}
  .sg-ratt .under{font-size:var(--sg-fs-s);color:var(--sg-text-2)}
  .sg-ratt button{width:48px;height:48px;padding:0;border-radius:50%;border:1px solid var(--sg-harlinje);background:var(--sg-knapp-bg,var(--sg-kontroll));font-size:var(--sg-fs-l)}
  .sg-ratt button .sg-i{--sg-ikon-storlek:22px}
  .sg-ratt-namn{margin:10px 0 0;font-weight:var(--sg-vikt-fet,600)}

  /* Nål (varning i 3D och i listor) */
  .sg-nal{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--sg-fara-yta);border:1.5px solid var(--sg-fara-kant);color:var(--sg-fara-text);flex:none}
  .sg-nal>span{transform:rotate(45deg);font-weight:700;font-size:13px;line-height:1}
  .sg-nal>.sg-i{transform:rotate(45deg);width:15px;height:15px}
  .sg-nal.liten>.sg-i{width:11px;height:11px}
  .sg-nal.liten{width:16px;height:16px;margin-right:6px;vertical-align:-3px}
  .sg-nal.liten>span{font-size:10px}
  /* PR3-2: Koll – emoji utan flaggan, nål med flaggan */
  .okl .niva .sg-nal{display:none}
  ${X} .okl .niva .sg-nal{display:inline-flex}
  ${X} .okl .niva .emo{display:none}
  /* PR3-4: God natt startas från Styr-panelens genväg; raden syns bara under körningen */
  ${X} .kort[data-lage=styr] .ovrad.godnatt:not(.sgvisas){display:none}
  /* PRODUKT-17: Koll-fliken räknar viktiga – bara med flaggan */
  .sglr .mrk.mrk-koll{display:none}
  ${X} .sglr .mrk.mrk-koll:not([hidden]){display:inline-flex}
  ${X} .sglr .mrk.mrk-koll .prick{background:var(--sg-varning);border-color:var(--sg-varning)}

  /* Meddelandet över bilden (PRODUKT-15) */
  .med-x{display:none}
  ${X} .med{align-items:flex-start;justify-content:flex-start;padding:calc(var(--topph, 54px) + 6px) 10px 10px;gap:4px}
  ${X} .med span{font-size:var(--sg-fs-s);text-align:left;background:var(--sg-yta-3);box-shadow:var(--sg-skugga-2);max-width:60ch}
  ${X} .med-x{display:inline-flex;align-items:center;justify-content:center;padding:0;pointer-events:auto;flex:none;background:var(--sg-yta-3);border-radius:var(--sg-r-pill);box-shadow:var(--sg-skugga-2)}
  /* Engångstips som går att stänga (PRODUKT-15) */
  ${X} .tips{position:relative;padding-right:52px}
  .sg-tips-x{display:none}
  ${X} .sg-tips-x{display:inline-flex;position:absolute;right:4px;top:0;align-items:center;justify-content:center;padding:0;color:var(--sg-text-2)}
  /* UX-PRO-1a: en knapphierarki – avvikarna samlade (REGISTER UX-PRO-1a) */
  ${X} button.sgsc{background:var(--sg-knapp-bg);font-size:var(--sg-fs)}
  ${X} button.sgsc:not(.varn){border-color:var(--sg-knapp-kant)}
  ${X} :is(button.sgdolj,button.txt){border-radius:var(--sg-r)}
  ${X} button.sgkmp{background:var(--sg-yta);border-color:var(--sg-kant-yta)}
${KURVA_CSS}
`;

/* ---------- HTML-hjälpare ---------- */
/** Knapp. typ: primar | sekundar | spok | fara. o.attr = färdiga attribut ("data-act=…"), o.ikon = namn i fn/ikoner.js. */
export function knapp(text, o = {}) {
  const kl = ["sg-knapp", o.typ || "sekundar", o.liten ? "liten" : "", o.bred ? "bred" : "", o.klass || ""].filter(Boolean).join(" ");
  const etik = o.etikett ? ` aria-label="${esc(o.etikett)}"` : "";
  const av = o.av ? ' aria-disabled="true"' : "", busy = o.laddar ? ' aria-busy="true"' : "";
  return `<button type="button" class="${kl}"${etik}${av}${busy}${o.attr ? " " + o.attr : ""}>${o.ikon ? ikon(o.ikon) : ""}<span>${esc(text)}</span></button>`;
}

/** Siffra med enhet och "sedan" (t.ex. 21,4 °C · sedan 14:05). Okänt värde blir "–" och skrivs ut för skärmläsare. */
export function siffra(v, enhet = "", o = {}) {
  const ok = Number.isFinite(Number(v)) && v !== null && v !== "";
  const txt = ok ? tal(Number(v), o.dec == null ? 1 : o.dec) : "–";
  const lbl = ok ? `${txt} ${enhet}`.trim() : "okänt";
  return `<span class="sg-siffra"${o.etikett ? ` aria-label="${esc(o.etikett + ": " + lbl + (o.sedan ? ", " + o.sedan : ""))}"` : ""}><b>${txt}</b>${enhet ? `<span class="enh">${esc(enhet)}</span>` : ""}${o.sedan ? `<span class="sedan">${esc(o.sedan)}</span>` : ""}</span>`;
}

/** Laddar: tre grå rader (tonar, stilla vid reducerad rörelse). */
export const skelett = (etikett = "Laddar …") => `<div class="sg-skelett" role="status" aria-label="${esc(etikett)}"><i></i><i></i><i></i></div>`;
/** Tomt läge: en lugn mening, aldrig en tom låda. */
export const tomt = (text) => `<p class="sg-tomt">${esc(text)}</p>`;
/** Avsnitt med liten rubrik. id krävs för aria-labelledby. */
export const avsnitt = (id, titel, inne, o = {}) => `<section class="sg-avsnitt${o.klass ? " " + o.klass : ""}" aria-labelledby="${esc(id)}"><h3 id="${esc(id)}">${esc(titel)}</h3>${inne}</section>`;
/** Varningsnål med "!" (dekor; texten bredvid bär betydelsen). */
export const nal = (storlek = "", ik = "") => `<span class="sg-nal${storlek ? " " + storlek : ""}" aria-hidden="true">${ik ? ikon(ik) : "<span>!</span>"}</span>`;   // PR4-13: föremålet i nålen

/**
 * Värmeratten: rund skala min–max med börvärdet fyllt i lampljus och en prick för nuvarande temperatur.
 * Knapparna bär data-act="klim" data-e data-t (samma som radens − och +, så rummets ark sköter anropet).
 */
export function ratt({ ent, namn, mal, nu, min = 5, max = 30, steg = 0.5, key = "" }) {
  const R = 52, C = 2 * Math.PI * R, BAGE = 0.75;   // 270° skala, öppning nedåt
  const andel = (t) => Math.max(0, Math.min(1, (t - min) / ((max - min) || 1)));
  const langd = C * BAGE, fylld = langd * andel(mal);
  const vinkel = (t) => (135 + 270 * andel(t)) * Math.PI / 180;
  const pnu = Number.isFinite(nu) ? { x: 60 + R * Math.cos(vinkel(nu)), y: 60 + R * Math.sin(vinkel(nu)) } : null;
  const ned = Math.max(min, Math.round((mal - steg) * 10) / 10), upp = Math.min(max, Math.round((mal + steg) * 10) / 10);
  const n = esc(namn), e = esc(ent);
  return `<p class="sg-ratt-namn">${n}</p><div class="sg-ratt" role="group" aria-label="${n}: börvärde ${tal(mal)} °C${pnu ? `, nu ${tal(nu)} °C` : ""}">
    <button type="button" data-act="klim" data-e="${e}" data-t="${ned}" data-key="k-${e}${key}" aria-label="${n}: sänk till ${tal(ned)} °C"${mal <= min ? ' aria-disabled="true"' : ""}>${ikon("minus")}</button>
    <div class="skiva" aria-hidden="true"><svg viewBox="0 0 120 120">
      <circle class="bana" cx="60" cy="60" r="${R}" stroke-dasharray="${langd} ${C}" transform="rotate(135 60 60)"/>
      <circle class="fylld" cx="60" cy="60" r="${R}" stroke-dasharray="${fylld} ${C}" transform="rotate(135 60 60)"/>
      ${pnu ? `<circle class="nu" cx="${pnu.x.toFixed(1)}" cy="${pnu.y.toFixed(1)}" r="5"/>` : ""}</svg>
      <div class="mitt"><span class="mal">${tal(mal)}°</span><span class="under">${pnu ? `nu ${tal(nu)}°` : "börvärde"}</span></div></div>
    <button type="button" data-act="klim" data-e="${e}" data-t="${upp}" data-key="kp-${e}${key}" aria-label="${n}: höj till ${tal(upp)} °C"${mal >= max ? ' aria-disabled="true"' : ""}>${ikon("plus")}</button></div>`;
}

/* ---------- segmentets glidande markering ---------- */
/** Lägger en markering i en role=tablist-rad som glider till den valda fliken. Syns bara med flaggan (CSS). */
export function monteraSegment(rad) {
  if (!rad || rad.querySelector(".sg-seg-mark")) return () => {};
  const m = document.createElement("span"); m.className = "sg-seg-mark"; m.setAttribute("aria-hidden", "true"); rad.append(m);
  rad.setAttribute("data-seg-ny", "");   // första placeringen utan rörelse
  const placera = () => {
    const b = rad.querySelector('[aria-selected="true"]:not([hidden])');
    if (!b || !b.offsetWidth) { m.style.setProperty("--w", "0px"); return; }
    m.style.setProperty("--x", b.offsetLeft + "px"); m.style.setProperty("--w", b.offsetWidth + "px");
    m.style.top = b.offsetTop + b.offsetHeight - 3 + "px"; m.style.bottom = "auto";
    if (rad.hasAttribute("data-seg-ny")) requestAnimationFrame(() => requestAnimationFrame(() => rad.removeAttribute("data-seg-ny")));
  };
  const mo = new MutationObserver(placera); mo.observe(rad, { subtree: true, attributes: true, attributeFilter: ["aria-selected", "hidden"], childList: true, characterData: true });
  let ro = null; try { ro = new ResizeObserver(placera); ro.observe(rad); } catch (e) { /* äldre WebView: markeringen placeras vid byte */ }
  placera();
  return () => { mo.disconnect(); if (ro) ro.disconnect(); m.remove(); };
}
