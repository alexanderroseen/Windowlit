






import { icon } from "../icons.js";
import { say } from "../lang.js";
import { CURVE_CSS, esc, number } from "./kurva.js";

const X = ':host([data-design="2"])';
const F = '.sgark-flikar [role=tab],.rtflik [role=tab]', T = `${X} :is(.sglr button,${F})`;


export const UI_CSS = `
  /* Base: all buttons */
  ${X} button{font-weight:var(--sg-vikt-halv);border-radius:var(--sg-r);transition:background-color var(--sg-t-snabb) var(--sg-ease-ut),color var(--sg-t-snabb),border-color var(--sg-t-snabb),transform var(--sg-t-snabb) var(--sg-ease-ut)}
  ${X} button:active:not([disabled]):not([aria-disabled=true]){transform:scale(.97)}
  ${X} button:is([disabled],[aria-disabled=true]){opacity:.55;cursor:not-allowed}
  ${X} button[aria-busy=true]{cursor:progress}
  ${X} button[aria-busy=true]::after{content:"";width:14px;height:14px;margin-left:8px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;display:inline-block;vertical-align:-2px;animation:sgsnurr .8s linear infinite}
  @keyframes sgsnurr{to{transform:rotate(360deg)}}
  @media (prefers-reduced-motion:reduce){${X} button[aria-busy=true]::after{animation:none;border-right-color:currentColor;opacity:.6}${X} button:active{transform:none}}

  
  ${X} :is(button,a,summary,select,input,[tabindex]):focus-visible{outline:2px solid var(--sg-fokus);outline-offset:2px;box-shadow:0 0 0 2px var(--sg-fokus-inre)}
  /* [tabindex]: the rule above weighs more without it, and the ring then lay outside the picture, where only a line under it was seen */
  ${X} canvas[tabindex]:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-3px;box-shadow:none}
  ${X} canvas[tabindex].byhand:focus-visible{outline:none}

  
  ${X} .sg-knapp{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:var(--sg-knapp-h);padding:0 18px;border:1px solid transparent;text-align:center;line-height:1.2}
  ${X} .sg-knapp .sg-i{--sg-ikon-storlek:20px}
  ${X} .sg-knapp.primar{background:var(--sg-knapp-primar-bg);color:var(--sg-knapp-primar-text)}
  @media (hover:hover){${X} .sg-knapp.primar:hover{box-shadow:inset 0 0 0 100vmax var(--sg-yta-svag)}}   
  ${X} .sg-knapp.sekundar{background:var(--sg-knapp-bg);color:var(--sg-knapp-text);border-color:var(--sg-knapp-kant)}
  @media (hover:hover){${X} .sg-knapp.sekundar:hover{background:var(--sg-yta-3);border-color:var(--sg-knapp-kant)}}
  ${X} .sg-knapp.spok{background:transparent;color:var(--sg-text-2)}
  @media (hover:hover){${X} .sg-knapp.spok:hover{background:var(--sg-yta-svag);color:var(--sg-text)}}
  ${X} .sg-knapp.fara{background:var(--sg-knapp-fara-bg);color:var(--sg-knapp-fara-text);border-color:var(--sg-fara-kant)}
  ${X} .sg-knapp:is(.liten,.small){min-height:44px;padding:0 14px;font-size:var(--sg-fs)}
  ${X} .sg-knapp.bred{width:100%}

  
  ${X} :is(.sg-rad button:not(.sg-brytare),.sgscn button,.sgrum .allt,.sgrum .klim button,.vpil button,.fnval button,.tvknappar button,.entlista li button){border:1px solid var(--sg-knapp-kant);background:var(--sg-knapp-bg);border-radius:var(--sg-r)}
  ${X} .entlista li button.aktiv{background:var(--sg-aktiv);border-color:var(--sg-aktiv)}
  @media (hover:hover){${X} :is(.sg-rad button:not(.sg-brytare),.sgscn button,.sgrum .allt,.sgrum .klim button,.fnval button,.tvknappar button,.entlista li button):hover{background:var(--sg-yta-3);border-color:var(--sg-knapp-kant)}}
  ${X} button.sg-brytare{border-radius:var(--sg-r)}
  @media (hover:hover){${X} button.sg-brytare:hover{background:var(--sg-yta-svag)}}

  
  ${X} .chip{border-radius:var(--sg-r-pill);background:var(--sg-yta-2);border:1px solid var(--sg-kant);font-weight:var(--sg-vikt-halv)}
  @media (hover:hover){${X} .chip:hover{background:var(--sg-yta-3)}}
  ${X} .sglager .chip{background:var(--sg-yta-3);color:var(--sg-text);border-color:var(--sg-kant)}   
  ${X} .chip[aria-pressed=true]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  
  ${X} .sg-segval{display:inline-flex;flex-wrap:wrap;gap:2px;max-width:100%;padding:3px;border-radius:var(--sg-r-stor);background:var(--sg-yta-2);border:1px solid var(--sg-knapp-kant)}
  ${X} .sg-segval[hidden]{display:none}
  ${X} .sg-segval>button{display:inline-flex;align-items:center;gap:6px;padding:0 14px;border:0;background:none;color:var(--sg-text)}
  ${X} .sg-segval>button svg{width:20px;height:20px;fill:currentColor;flex:none}
  ${X} .sg-segval>:is([aria-pressed=true],[aria-checked=true]){background:var(--sg-aktiv);color:var(--sg-aktiv-text);font-weight:700}
  ${X} .sglg-lan.sg-segval{flex-wrap:wrap;overflow:visible;-webkit-mask-image:none;mask-image:none;padding:3px}${X} .sg-segval>.lbl{display:none}${X} .sg-segval>.chip{border-radius:var(--sg-r)}${X} .sg-segval>.lagerflytt{flex-basis:100%;border-top:1px solid var(--sg-knapp-kant)}
  ${X} .prick{border-width:1.5px}
  ${X} .lamp .sg-brytare[aria-checked=true]{box-shadow:inset 4px 0 0 var(--sg-tand-kant);border-radius:0}
  ${X} .chip.tand .prick,${X} .sglr .mrk .prick{background:var(--sg-tand);border:1.5px solid var(--sg-tand-kant)}

  
  ${X} .sglr{position:relative;gap:2px;padding:6px 10px 0;background:var(--sg-yta-1);border-bottom:1px solid var(--sg-harlinje)}
  ${T}{background:transparent;border:0;border-radius:var(--sg-r) var(--sg-r) 0 0;color:var(--sg-text-3);font-weight:var(--sg-vikt-halv);font-size:var(--sg-fs)}
  @media (hover:hover){${T}:hover{color:var(--sg-text);background:var(--sg-yta-svag)}}
  ${T}[aria-selected=true]{color:var(--sg-text)}
  ${X} :is(${F})[aria-selected=true]{box-shadow:inset 0 -3px 0 var(--sg-aktiv)}
  ${X} :is(.sgark-flikar,.rtflik){gap:0 4px;border-bottom:1px solid var(--sg-harlinje)}
  ${X} .sglr .mrk{color:var(--sg-text-2);font-weight:var(--sg-vikt-halv)}
  .sg-seg-mark{display:none}
  ${X} .sg-seg-mark{display:block;position:absolute;left:0;bottom:-1px;height:3px;width:var(--w,0);border-radius:var(--sg-r-pill) var(--sg-r-pill) 0 0;background:var(--sg-aktiv);transform:translateX(var(--x,0));transition:transform var(--sg-t-mellan) var(--sg-ease-ut),width var(--sg-t-mellan) var(--sg-ease-ut);pointer-events:none}
  ${X} .sglr[data-seg-ny] .sg-seg-mark{transition:none}

  
  ${X} .ovrad{border:0;border-top:1px solid var(--sg-harlinje);border-radius:0;background:none;padding:10px 2px}
  ${X} .ovrad.varn{border:0;border-top:1px solid var(--sg-harlinje);box-shadow:inset 3px 0 0 var(--sg-varning);padding-left:14px}
  ${X} .sgark .ovrad fieldset{border:0;border-radius:16px;background:var(--sg-yta-2);margin:10px 0 0;padding:4px 12px 10px;min-width:0}
  ${X} .sgark .ovrad fieldset>legend{float:left;width:100%;padding:8px 0 4px;font-weight:var(--sg-vikt-fet)}${X} .sgark .ovrad fieldset>legend+*{clear:both}
  /* Lists of things in the tools: one surface, a line between the rows, the row itself is the button. */
  ${X} :is(.okl,.ovlista ul,.nlista){gap:0;padding:0 12px;border-radius:16px;background:var(--sg-yta-2)}
  ${X} :is(.okl,.ovlista ul,.nlista):empty{padding:0}
  ${X} :is(.okl,.ovlista ul,.nlista)>li{gap:0 12px;border:0;border-radius:0;background:none}
  ${X} :is(.okl,.ovlista ul,.nlista)>li+li{border-top:1px solid var(--sg-harlinje)}
  ${X} .sgark :is(.okl,.ovlista ul,.nlista) .ovpost.ovpost{margin:0;padding:8px 0;border:1px solid transparent;background:none;box-shadow:none}
  ${X} .okl>li.vikt{margin:0 -12px;padding:0 12px;box-shadow:inset 3px 0 0 var(--sg-varning)}
  ${X} .sgark .okl>li>button:not(.ovpost){padding:0;text-decoration:none;border:1px solid transparent;background:none}
  
  ${X} .sglager .chip .x{font-size:0;width:18px;height:18px;flex:none;background:currentColor;-webkit-mask:var(--sg-ikon-x) center/contain no-repeat;mask:var(--sg-ikon-x) center/contain no-repeat}
  ${X}{--sg-ikon-x:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M6.5 6.5l11 11M17.5 6.5l-11 11'/%3E%3C/svg%3E")}

  /* List with hairlines */
  ${X} .sg-rad{border-top-color:var(--sg-harlinje)}
  ${X} .sgark .sg-rad button.sg-brytare{padding:4px 0;border:1px solid transparent;background:none}
  ${X} .sgark .lamp.sg-rad button.sg-brytare{padding-left:12px}
  ${X} .sgark .sg-brytare .sg-br-namn{min-width:auto;overflow-wrap:break-word}
  ${X} .sgark .sg-rad button.sg-brytare:hover .sg-br-namn{text-decoration:underline;text-underline-offset:.2em}
  ${X} .sgark :is(.sgrlam,.sgrum ul,.sgcen>div){padding:0 12px;border-radius:16px;background:var(--sg-yta-2)}
  ${X} .sgark :is(.sgrlam,.sgrum ul,.sgcen>div)>.sg-rad:first-child{border-top:0}
  ${X} :is(.sg-rad,.okl li,.nlista li){transition:background-color var(--sg-t-snabb)}

  
  ${X} .panel{background:var(--sg-panel-bg);border-color:var(--sg-harlinje);border-radius:var(--sg-panel-r);box-shadow:var(--sg-panel-skugga)}
  @supports (backdrop-filter:blur(1px)){${X} .panel{-webkit-backdrop-filter:var(--sg-panel-blur);backdrop-filter:var(--sg-panel-blur)}}
  ${X} .sgark{background:var(--sg-yta-1)}
  ${X} .sgark :is(h2,h3){font-weight:var(--sg-vikt-fet)}

  
  ${X} .angra{border-radius:var(--sg-r-pill);background:var(--sg-yta-3);border-color:var(--sg-harlinje);box-shadow:var(--sg-skugga-2);color:var(--sg-text)}

  
  .sg-siffra{display:inline-flex;align-items:baseline;gap:4px;font-variant-numeric:tabular-nums}
  .sg-siffra b{font-family:var(--sg-typ-siffror);font-size:var(--sg-fs-xl,1.5rem);font-weight:var(--sg-vikt-halv,500);letter-spacing:-.01em}
  .sg-siffra .enh{color:var(--sg-text-2)}
  .sg-siffra .sedan{color:var(--sg-text-3);font-size:var(--sg-fs-s);margin-left:4px}

  
  .sg-skelett{display:flex;flex-direction:column;gap:8px;padding:8px 0}
  .sg-skelett i{display:block;height:14px;border-radius:var(--sg-r-data,6px);background:linear-gradient(90deg,var(--sg-yta-2),var(--sg-yta-3),var(--sg-yta-2));background-size:200% 100%;animation:sgskel 1.4s ease-in-out infinite}
  .sg-skelett i:nth-child(2){width:72%}.sg-skelett i:nth-child(3){width:48%}
  @keyframes sgskel{from{background-position:100% 0}to{background-position:-100% 0}}
  @media (prefers-reduced-motion:reduce){.sg-skelett i{animation:none}}
  .sg-tomt{margin:4px 0;color:var(--sg-text-2)}

  
  .sg-avsnitt{margin:20px 0 0}
  .sg-avsnitt>h3{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 8px;margin:0;font-size:var(--sg-fs-l);font-weight:var(--sg-vikt-fet,600);line-height:1.35;color:var(--sg-text)}
  .sg-avsnitt>h3>.not{font-size:var(--sg-fs);font-weight:400;color:var(--sg-text-2)}

  
  .sg-ratt{display:grid;grid-template-columns:48px 1fr 48px;align-items:center;gap:8px;margin:8px 0}
  .sg-ratt .skiva{position:relative;width:min(168px,100%);aspect-ratio:1;justify-self:center}
  .sg-ratt svg{display:block;width:100%;height:100%}
  .sg-ratt .bana{fill:none;stroke:var(--sg-harlinje);stroke-width:8;stroke-linecap:round}
  .sg-ratt .fylld{fill:none;stroke:var(--sg-aktiv);stroke-width:8;stroke-linecap:round;transition:stroke-dashoffset var(--sg-t-mellan,250ms) var(--sg-ease-ut,ease-out)}
  .sg-ratt .nu{fill:var(--sg-text);stroke:var(--sg-yta-1);stroke-width:2}
  .sg-ratt .mitt{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;line-height:1.15}
  .sg-ratt .mal{font-family:var(--sg-typ-siffror);font-size:2.25rem;font-weight:var(--sg-vikt,400);letter-spacing:-.02em;font-variant-numeric:tabular-nums}
  .sg-ratt .under{font-size:var(--sg-fs-s);color:var(--sg-text-2)}
  .sg-ratt button{width:48px;height:48px;padding:0;border-radius:50%;border:1px solid var(--sg-harlinje);background:var(--sg-knapp-bg,var(--sg-kontroll));font-size:var(--sg-fs-l)}
  .sg-ratt button .sg-i{--sg-ikon-storlek:22px}
  .sg-ratt-namn{margin:10px 0 0;font-weight:var(--sg-vikt-fet,600)}

  
  .sg-nal{display:inline-flex;flex:none;color:var(--sg-varning);--sg-ikon-storlek:18px;margin-right:4px;vertical-align:-4px}
  
  .okl .niva .sg-nal{display:none}
  ${X} .okl .niva .sg-nal{display:inline-flex}
  ${X} .okl .niva .emo{display:none}
  
  ${X} .kort[data-lage=styr] .ovrad.godnatt:not(.sgvisas){display:none}
  
  .sglr .mrk.mrk-koll{display:none}
  ${X} .sglr .mrk.mrk-koll:not([hidden]){display:inline-flex}
  ${X} .sglr .mrk.mrk-koll .prick{background:var(--sg-varning);border-color:var(--sg-varning)}

  
  .med-x{display:none}
  ${X} .med{align-items:flex-start;justify-content:flex-start;padding:calc(var(--topph, 54px) + 6px) 10px 10px;gap:4px}
  ${X} .med span{font-size:var(--sg-fs-s);text-align:left;background:var(--sg-yta-3);box-shadow:var(--sg-skugga-2);max-width:60ch}
  ${X} .med-x{display:inline-flex;align-items:center;justify-content:center;padding:0;pointer-events:auto;flex:none;background:var(--sg-yta-3);border-radius:var(--sg-r-pill);box-shadow:var(--sg-skugga-2)}
  
  ${X} .tips{position:relative;padding-right:52px}
  .sg-tips-x{display:none}
  ${X} .sg-tips-x{display:inline-flex;position:absolute;right:4px;top:0;align-items:center;justify-content:center;padding:0;color:var(--sg-text-2)}
  
  ${X} button.sgsc{background:var(--sg-knapp-bg);font-size:var(--sg-fs)}
  ${X} button.sgsc:not(.varn){border-color:var(--sg-knapp-kant)}
  ${X} :is(button.sgdolj,button.txt){border-radius:var(--sg-r)}
  ${X} button.sgkmp{background:var(--sg-yta);border-color:var(--sg-kant-yta)}
${CURVE_CSS}
  :host :is(.sgark,.sgber,.sglr,.rtrita,.rtflik,.panel,[role=dialog]) :is(button,select,summary,[role=tab]){
    box-sizing:border-box;min-width:44px;min-height:44px;white-space:normal;overflow-wrap:break-word}
  /* Tabs and choices are never narrower than their longest word: with large text they take a second row. */
  :host :is(.sglr,.rtlagen,.rtflik,.sgark-flikar,.sg-segval)>button:is(button,[role=tab]){min-width:min-content}
  :host .rtlagen{flex-wrap:wrap}
  /* One dropdown everywhere: the name above, the list below in the full width, so that every list in a view starts and ends at the same place. */
  :host :is(.sgark,.sgber,.panel,[role=dialog]) :is(.fnval:has(>label+select),label:has(>select)):not([hidden]){display:grid;grid-template-columns:minmax(0,1fr);gap:4px;align-items:start;justify-items:stretch;white-space:normal}
  :host :is(.sgark,.sgber,.panel,[role=dialog]) select{appearance:none;-webkit-appearance:none;width:100%;max-width:100%;min-width:0;height:auto;padding:8px 36px 8px 12px;font:inherit;font-size:var(--sg-fs);text-align:start;text-overflow:ellipsis;color:var(--sg-text);border:1px solid var(--sg-kant);border-radius:var(--sg-r);
    background:linear-gradient(45deg,transparent 50%,currentColor 50%) no-repeat right 18px center/6px 6px,linear-gradient(-45deg,transparent 50%,currentColor 50%) no-repeat right 12px center/6px 6px,var(--sg-kontroll)}
  /* The four buttons of the menus. Normal: a surface and a thin edge. Choice: no surface until it is chosen. Main: filled. Icon: round.
     Rows of a list look like rows, not like buttons. The rule comes last so that no view has a look of its own. */
  ${X} :is(.sgark,.sgber,.rtdlg,.panel) button:not([role],.ln>.to,.sgark-huv *,.x,.sg-knapp.primar,.hu,.sg-knapp.spok,.sgpl-lista *,.sg-brytare,.chip,.txt,.ovpost,.sgfall,.okl li>button,.hrad button,.pph,.sg-ratt *,.info,.rtrund,.fara,.entlista .aktiv):not([aria-pressed=true]){background:var(--sg-knapp-bg);border:1px solid var(--sg-knapp-kant);border-radius:var(--sg-r);font-weight:var(--sg-vikt-halv)}
  ${X} :is(.sgark,.sgber,.rtdlg,.panel) :is(button[aria-pressed=true],.sg-segval>[aria-checked=true],.rtlagen>[aria-selected=true]){background:var(--sg-aktiv);color:var(--sg-aktiv-text);border:1px solid var(--sg-aktiv);border-radius:var(--sg-r);font-weight:var(--sg-vikt-halv)}
  ${X} .rtdlg.rtdlg button[aria-pressed=true]{background:var(--sg-yta-rad);color:var(--sg-text);border:2px solid var(--sg-aktiv)}   /* the drawing tool, as in Furnish: what is on has a frame, where you are a line, and only Save is filled */
  ${X} .rtdlg.rtdlg .rtlagen>[aria-selected=true]{background:none;color:var(--sg-text);border-color:transparent;border-radius:0;box-shadow:inset 0 -3px 0 var(--sg-aktiv);text-decoration:none}
  ${X} :is(.sgark,.sgber,.rtdlg,.panel) .chip:not([aria-pressed=true]):not(.chips.rum *,.sgsok-plats *){background:var(--sg-knapp-bg);border:1px solid var(--sg-knapp-kant);border-radius:var(--sg-r);font-weight:var(--sg-vikt-halv)}
  /* Buttons that lie on the picture are the same normal button. */
  ${X} :is(.sg-bildknapp,.sgtck,.sgkmp)[aria-expanded=true]{border-color:var(--sg-aktiv)}
  ${X} .sg-knapp.primar{border-color:var(--sg-aktiv)}
  ${X} .sgark .info{font-size:var(--sg-fs)}
  ${X} :is(.sg-bildknapp:not(.fnk),.sgtck,.sgtc button,.sgkmp,.sgdolj,.sglager .chip):not([aria-expanded=true]){background:var(--sg-knapp-bg);border:1px solid var(--sg-knapp-kant);border-radius:var(--sg-r);font-size:var(--sg-fs);font-weight:var(--sg-vikt-halv)}
  ${X} :is(.sgark,.rtdlg,.panel) :is(.sgark-huv button,.x,.info,.rtrund){background:var(--sg-knapp-bg);border:1px solid var(--sg-knapp-kant);border-radius:999px;font-weight:var(--sg-vikt-halv)}
  :host .rtsida .rtformer{grid-template-columns:repeat(auto-fit,minmax(min(100%,max(84px,5em)),1fr))}
  :host :is(.sgark,.sgber,.sglr,.rtrita,.panel,[role=dialog]) :focus-visible{
    outline:3px solid #fff;outline-offset:0;box-shadow:0 0 0 6px #171512}
  :host :is(.rtlagen,.rtformer,.sg-segval) :is([aria-selected=true],[aria-pressed=true]){
    text-decoration:underline;text-underline-offset:.18em}
  @media(prefers-reduced-motion:reduce){
    :host :is(.sgark,.sgber,.sglr,.rtrita,.panel,.vilo,[role=dialog]) *{
      transition:none!important;animation:none!important;scroll-behavior:auto!important}}
  :host .vilo,:host .vagg{--sg-vila-ljus:#fff;--sg-vila-dampad:#f3eee6}
  :host .vagg{background:rgba(15,13,11,.92);color:#fff;border-radius:var(--sg-r,10px)}
  :host .vagg .vd{color:#ddd5c8}
  :host .vagg .vt{font-weight:500}
  :host .vilo .vk:focus-visible{outline:3px solid white;outline-offset:-6px;box-shadow:inset 0 0 0 9px #0f0d0b}
  @media(max-width:860px) and (orientation:portrait),(max-width:600px){
    :host .rtdlg #rtp-rita>.rtfot{position:static}
    :host .rtdlg .rtpan>.rtrita{grid-template-columns:minmax(0,1fr)}
    :host .rtdlg .rtyta{min-width:0}
    :host .rtdlg .rtrad{flex-wrap:wrap}
  }
`;



export function button(text, o = {}) {
  const kl = ["sg-knapp", o.type || "sekundar", o.small ? "small" : "", o.wide ? "bred" : "", o.cls || ""].filter(Boolean).join(" ");
  const tagLabel = o.label ? ` aria-label="${esc(o.label)}"` : "";
  const of = o.of ? ' aria-disabled="true"' : "", busy = o.loading ? ' aria-busy="true"' : "";
  return `<button type="button" class="${kl}"${tagLabel}${of}${busy}${o.attr ? " " + o.attr : ""}>${o.icon ? icon(o.icon) : ""}<span>${esc(text)}</span></button>`;
}


export function digit(v, device = "", o = {}) {
  const ok = (typeof v === "number" || (typeof v === "string" && v.trim() !== "")) && Number.isFinite(Number(v));
  const txt = ok ? number(Number(v), o.dec == null ? 1 : o.dec) : "–";
  const lbl = ok ? `${txt} ${device}`.trim() : "unknown";
  return `<span class="sg-siffra"${o.label ? ` aria-label="${esc(o.label + ": " + lbl + (o.since ? ", " + o.since : ""))}"` : ""}><b>${txt}</b>${device ? `<span class="enh">${esc(device)}</span>` : ""}${o.since ? `<span class="sedan">${esc(o.since)}</span>` : ""}</span>`;
}


export const skeleton = (label = "Loading …") => `<div class="sg-skelett" role="status" aria-label="${esc(label)}"><i></i><i></i><i></i></div>`;

export const plot = (text) => `<p class="sg-tomt">${esc(text)}</p>`;

export const section = (id, title, indoor, o = {}) => `<section class="sg-avsnitt${o.cls ? " " + o.cls : ""}" aria-labelledby="${esc(id)}"><h3 id="${esc(id)}">${esc(title)}${o.note ? ` <span class="not">${esc(o.note)}</span>` : ""}</h3>${indoor}</section>`;
export const needle = () => `<span class="sg-nal" aria-hidden="true">${icon("warning")}</span>`;
export const row = (o) => `<li><span class="bilder${o.tone ? " " + o.tone : ""}" aria-hidden="true">${o.img ? `<img src="${o.img}" alt="">` : icon(o.icon)}</span><div class="sgrw">${o.attr ? `<button type="button" class="txt" ${o.attr}${o.label ? ` aria-label="${esc(o.label)}" aria-describedby="d-${esc(o.id)}"` : ""}>` : '<span class="txt">'}<span>${esc(o.title)}${o.attr ? icon("pil-h", { cls: "chev" }) : ""}</span>${o.sub ? `<small${o.label ? ` id="d-${esc(o.id)}"` : ""}>${o.sub}</small>` : ""}${o.attr ? "</button>" : "</span>"}${o.action ? `<span class="knappar">${o.action}</span>` : ""}</div></li>`;



export function right({ ent, nameLabel, goal, now, min = 5, max = 30, step = 0.5, key = "", unit = "°C", note = "" }) {
  const W = (s) => (unit === "°C" ? s : s.replaceAll("°C", unit));
  const R = 52, C = 2 * Math.PI * R, ARC = 0.75;
  const share = (t) => Math.max(0, Math.min(1, (t - min) / ((max - min) || 1)));
  const lengthM = C * ARC, filled = lengthM * share(goal);
  const angle = (t) => (135 + 270 * share(t)) * Math.PI / 180;
  const pnu = Number.isFinite(now) ? { x: 60 + R * Math.cos(angle(now)), y: 60 + R * Math.sin(angle(now)) } : null;
  const down = Math.max(min, Math.round((goal - step) * 10) / 10), up = Math.min(max, Math.round((goal + step) * 10) / 10);
  const n = esc(nameLabel), e = esc(ent);
  return `<p class="sg-ratt-namn">${n}</p><div class="sg-ratt" role="group" aria-label="${pnu ? esc(W(say("{a}: set to {b} °C, now {c} °C", { a: nameLabel, b: number(goal), c: number(now) }))) : `${n}: ${esc(say("set to"))} ${number(goal)} ${unit}`}${note ? `, ${esc(note)}` : ""}">
    <button type="button" data-act="klim" data-e="${e}" data-t="${down}" data-key="k-${e}${key}" aria-label="${esc(W(say("{a}: lower to {b} °C", { a: nameLabel, b: number(down) })))}"${goal <= min ? ' aria-disabled="true"' : ""}>${icon("minus")}</button>
    <div class="skiva" aria-hidden="true"><svg viewBox="0 0 120 120">
      <circle class="bana" cx="60" cy="60" r="${R}" stroke-dasharray="${lengthM} ${C}" transform="rotate(135 60 60)"/>
      <circle class="fylld" cx="60" cy="60" r="${R}" stroke-dasharray="${filled} ${C}" transform="rotate(135 60 60)"/>
      ${pnu ? `<circle class="nu" cx="${pnu.x.toFixed(1)}" cy="${pnu.y.toFixed(1)}" r="5"/>` : ""}</svg>
      <div class="mitt"><span class="mal">${number(goal)}°</span><span class="under">${esc(pnu ? say("now {a}°", { a: number(now) }) : say("set to"))}</span>${note ? `<span class="under">${esc(note)}</span>` : ""}</div></div>
    <button type="button" data-act="klim" data-e="${e}" data-t="${up}" data-key="kp-${e}${key}" aria-label="${esc(W(say("{a}: raise to {b} °C", { a: nameLabel, b: number(up) })))}"${goal >= max ? ' aria-disabled="true"' : ""}>${icon("plus")}</button></div>`;
}



/** No ring around the whole picture for somebody who points: Safari shows it when the focus comes back to the picture after a tap. The first key shows it again; keyup, for a Tab from outside the card. */
export function ringForKeys(root, canvas) {
  root.addEventListener("pointerdown", () => canvas.classList.add("byhand"), { capture: true, passive: true });
  for (const type of ["keydown", "keyup"]) root.addEventListener(type, () => canvas.classList.remove("byhand"), { capture: true });
}
export function mountSegment(rad) {
  if (!rad || rad.querySelector(".sg-seg-mark")) return () => {};
  const m = document.createElement("span"); m.className = "sg-seg-mark"; m.setAttribute("aria-hidden", "true"); rad.append(m);
  rad.setAttribute("data-seg-ny", "");
  let geometry;
  const putAt = () => {
    const b = rad.querySelector('[aria-selected="true"]:not([hidden])');
    const width = b?.offsetWidth || 0;
    const left = width ? b.offsetLeft : 0, top = width ? b.offsetTop + b.offsetHeight - 3 : 0;
    if (geometry && geometry.width === width && geometry.left === left && geometry.top === top) return;
    geometry = { width, left, top };
    m.style.setProperty("--w", width + "px");
    if (!width) return;
    m.style.setProperty("--x", left + "px");
    m.style.top = top + "px"; m.style.bottom = "auto";
    if (rad.hasAttribute("data-seg-ny")) requestAnimationFrame(() => requestAnimationFrame(() => rad.removeAttribute("data-seg-ny")));
  };
  const mo = new MutationObserver(putAt); mo.observe(rad, { subtree: true, attributes: true, attributeFilter: ["aria-selected", "hidden"], childList: true, characterData: true });
  let ro = null; try { ro = new ResizeObserver(putAt); ro.observe(rad); } catch (e) {   }
  putAt();
  return () => { mo.disconnect(); if (ro) ro.disconnect(); m.remove(); };
}
