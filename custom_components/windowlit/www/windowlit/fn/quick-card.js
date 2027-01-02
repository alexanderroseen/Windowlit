import { statusProblem, canControl, calm } from "./quick-model.js";
import { sceneLamps } from "./scene-lights.js";
import { imageSet, imageSources, readSaved, setKey, stampOf, hasPicture, lookStem } from "./quick-files.js";
import { asNew, settings } from "./old-words.js";

import { DESIGN2_CSS, loadTypeface } from "./design2.js";
import { pictureLooks, wear } from "./themes.js";
import { icon } from "./icons.js";
import { esc, stateWord, keepNames } from "./text.js";
import { codeWord } from "./code-rule.js";
import { read, follow } from "./ha-storage.js";
import { t, lang, wanted, loadLanguage, hhmm, why, zoneOf } from "./lang.js";
import { hourIn } from "./night-hours.js";
import { send, runScript, mayNot } from "./send.js";
import { tempUnit } from "./home-units.js";
import { needsConfirm } from "./quick-model.js";
import { CSS as LIST_CSS, asLight, lampsOnce, listSheet, roomRows, lampButton, lampLabel, counts as lampCounts, topRow, bottomRow, elsewhereRow, climateText } from "./quick-room-list.js";
import { areaOf, roomTemp, roomOpen, tvOn, tvLights, factText, CSS as BRICK_CSS, tempTags, hasTemps, nextMode, modeIcon, modeLabel, eventPill, lastEvent, leftPill } from "./quick-badges.js";
import { carAt, carAsks, carLayers } from "./quick-car.js";
import { OUTSIDE, outsideLayers, outsideMasks, outsideDots, outsideSpots } from "./quick-outside.js";
import { join } from "./quick-mask-join.js";
import { screenLimit } from "./weak-screen.js";
import { oldApple } from "./live-picture.js";
import { CSS as PRICK_CSS, dotList, applyZoom, zoomedIn, bind as bindDots } from "./quick-dots.js";
import { CSS as VARN_CSS, warnable, stripHtml, warnSheet, warnEnts, everything, ALL } from "./quick-warnings.js";
import { edgeColours, edgeFade } from "./quick-edge.js";
import { CSS as MODE_CSS, HOUSE_MODES, pressed, roomDim, showDim, dragRoom, holdRoom, markAria, modeAria, modeKey, modeSigns, clearSigns, bulbSize } from "./house-mode.js";
import { Changes, of, classed, any, structure, named, inArea } from "./quick-changes.js";
import { Gather } from "./gather.js";
import { quietOf } from "./quiet-sensors.js";
import { seesPeople } from "./home-lists.js";
import { lampViewOf, follows } from "./lamp-view.js";
import * as VY from "./sk-vy.js";
import { roomsOf } from "./picture-rooms.js";
import { morph, pieces, focusBack, canFocus, trapTab, block, blocked } from "./quick-morph.js";
import * as RS from "./quick-room-sheet.js";
import { roomLight, OwnRooms } from "./room-picture.js";
import { readVacuumMaps } from "./room-facts.js";
import { dayLayers, leastLight } from "./quick-daylight.js";
import { CSS as LAMP_CSS, roomLights, roomLevel, maskCss, hasLitDot, litEdge, pctOf, strengthOf, tiles as lampTiles, bind as bindTiles } from "./quick-lamp-sheet.js";
import { normalize, legacy, zones, effectiveLayout, widthClass, gridOptions, summary, ASK, SIZES } from "./quick-model.js";
import { homeStatus as fastStatus, levelIcon, dom, nameLabel, large, OPENING, ALARM } from "./home-status.js";
export { fastStatus };

export const REPLY_MS = 5000;
const MAX_ACTIONS = 6, MAX_SCENES = 4;
const TOGGLE = new Set(["light", "switch", "input_boolean", "fan"]);
const ICON_DOM = { light: "lampItem", switch: "lampItem", fan: "wind", input_boolean: "trestle", script: "play", scene: "play", vacuum: "robot", lock: "read", cover: "door", climate: "thermometer", media_player: "tv" };

/** The service a press on a direct action stands for right now. */
const directService = (d, state) => (d === "alarm_control_panel" ? (state === "disarmed" ? "alarm_arm_away" : "alarm_disarm") : d === "lock" ? (state === "locked" ? "unlock" : "lock") : d === "cover" ? (state !== "open" ? "open_cover" : "close_cover") : "");
/** What a direct action asks before it does it, in the words of what it does. */
const ASKS = { lock: "Lock {n}?", unlock: "Unlock {n}?", open_cover: "Open {n}?", close_cover: "Close {n}? Check that the way is clear.", alarm_arm_away: "Arm {n}?", alarm_disarm: "Disarm {n}?" };
/** Has something changed since the question was asked? Then the answer is to another question. */
const moved = (h, q) => !!q && q.was !== undefined && q.ents.map((e) => h?.states?.[e]?.state).join() !== q.was;
/** "Unlock with code" and the like when a press on this direct action has to go by Home Assistant's own dialog, else "". */
const codeOf = (h, x) => { const s = x.direct && h?.states?.[x.entity]; return s ? codeWord(h, x.entity, directService(dom(x.entity), s.state)) : ""; };
const tileMode = (h, x, over) => { const l = actionMode(h, x.entity, over), code = l.dead ? "" : codeOf(h, x); return code ? { ...l, code, text: `${large(stateWord(h, { entity_id: x.entity, ...h.states[x.entity] }))} · ${code}` } : l; };
export function actionMode(h, e, over) {
  const s = h?.states?.[e];
  if (!s) return { turnedOn: false, dead: true, text: t(h, "Not in Home Assistant") };
  if (!canControl(h, e)) return { turnedOn: false, dead: true, text: t(h, "Not responding") };
  const d = dom(e), waiting = over && over.e === e;
  if (TOGGLE.has(d)) {
    const turnedOn = waiting ? over.want : s.state === "on";
    const medl = Array.isArray(s.attributes.entity_id) ? s.attributes.entity_id.filter((m) => h.states[m]) : null;
    const nTurnOn = medl && !waiting ? medl.filter((m) => h.states[m].state === "on").length : 0;
    const text = t(h, waiting ? (d === "light" ? (turnedOn ? "Turning on …" : "Turning off …") : turnedOn ? "Switching on …" : "Switching off …") : s.state === "unknown" ? "Unknown state" : d === "light" ? (turnedOn ? (medl && medl.length > 1 && nTurnOn ? "On · {a} of {b}" : "On (light)") : "Off (light)") : (turnedOn ? "On" : "Off"), { a: nTurnOn, b: medl && medl.length });
    return { turnedOn, dead: false, waiting, text, toggle: true };
  }
  if (d === "script") return { turnedOn: s.state === "on", dead: false, waiting: waiting || s.state === "on", text: t(h, waiting || s.state === "on" ? "Running …" : "Tap to run"), run: true };
  if (d === "scene") return { turnedOn: false, dead: false, text: [sceneLamps(h, s), t(h, "Tap to activate")].filter(Boolean).join(" · "), run: true };
  const WORD = { docked: "Docked", cleaning: "Cleaning", returning: "Returning", paused: "Paused", idle: "Idle", error: "Error", locked: "Locked", unlocked: "Unlocked", open: "Open", closed: "Closed", on: "On", off: "Off" };
  return { turnedOn: false, dead: false, text: t(h, "{a} · show", { a: WORD[s.state] ? t(h, WORD[s.state]) : large(String(s.state)) }), show: true };
}

const CSS = `
  :host{display:block;direction:ltr}:host([fill]){height:100%}.sk[data-fill]{height:100%;box-sizing:border-box}.sk[data-fill] .zm{flex:1;min-height:0;display:flex;flex-direction:column}.sk[data-fill] .zi{flex:1;min-height:0;display:flex;flex-direction:column}.sk[data-fill] .bild{flex:1;min-height:160px}
  .sk{display:flex;flex-direction:column;font-size:calc(var(--sg-fs) * var(--sk-fs,1))}
  .sk[data-s=large]{--sk-fs:1.15}
  .sk.avv{border:2px solid var(--sg-fara-text)}
  .zt,.zb{padding:0 16px}.zt{padding-top:14px}.zb{padding-bottom:16px}.zt:empty,.zb:empty,.zs:empty{display:none}
  .zm{display:block}.zi{min-width:0;position:relative}.zs{padding:14px 16px 16px;min-width:0}
  .sk[data-l=right] .zm,.sk[data-l=left] .zm{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,4fr);align-items:start}
  .sk[data-l=left] .zi{order:2}
  .sk[data-l=right] .zs,.sk[data-l=left] .zs{padding:12px}.sk[data-l=right] .ruta>button.h,.sk[data-l=left] .ruta>button.h{min-height:56px;padding:8px 10px;font-size:.9em}
  .sk[data-l=band] .zm{display:grid;grid-template-columns:minmax(0,9fr) minmax(0,11fr);align-items:start}
  .sk[data-l=band] .zs{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 16px;align-items:start}
  .sk[data-l=band] .zs>.s-status{grid-column:1;grid-row:1 / span 9}.sk[data-l=band] .zs>:not(.s-status){grid-column:2}
  .sk[data-l=image_only] .zs,.sk[data-l=image_only] .zt,.sk[data-l=image_only] .zb,.sk[data-l=status_only] .zi{display:none}
  .avvrad{display:none;position:relative;z-index:2;margin:0;padding:8px 14px;background:var(--sg-fara-yta);color:var(--sg-fara-text);font-weight:var(--sg-vikt-halv)}
  .sk[data-l=image_only] .avvrad.pa{display:block}.sk[data-l=image_only][data-fill] .avvrad{padding:0 14px}.bild{touch-action:pan-x pan-y;-webkit-user-select:none;user-select:none}.bild.zoom{touch-action:none}.bild img.grund,.bild .near,.bild .ljus,.bild .aktiv,.bild>svg{transform:var(--zt,none);transform-origin:0 0}.bild .zk{position:absolute;z-index:2;right:12px;bottom:12px;display:flex;flex-direction:column;gap:6px;pointer-events:none}.bild .zk button{pointer-events:auto;width:44px;height:44px;display:grid;place-items:center;border-radius:50%;border:1px solid var(--sg-kant);background:var(--sg-yta-2,var(--sg-yta-1));color:var(--sg-text);cursor:pointer;padding:0}.bild .zk button[aria-disabled=true]{opacity:.45;cursor:default}.bild .zk button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}.ark ul.lampor{list-style:none;margin:8px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px}.ark .lampor li{display:flex;flex-direction:column;gap:2px;padding:6px 8px;border-radius:var(--sg-r);background:var(--sg-yta-1);border:1px solid var(--sg-kant)}.ark .lampor button{width:100%;justify-content:flex-start;text-align:left;border:0;background:none;padding:0 4px}.ark .lampor li.pa{--sg-fokus:var(--sg-p-ben);background:var(--sg-p-barnsten-yta);border-color:var(--sg-tand-kant);color:#fff}.ark .lampor small{opacity:.85}.ark .utsnitt{--h:110px}.bild img.grund,.bild .near,.bild .ljus{filter:var(--sg-lyft,none)}.sk[data-l=image_only] .bild .oppna{top:12px;bottom:auto}
  .sk.off .zi::after{content:"";position:absolute;inset:0;background:var(--sg-yta-1);opacity:.55;pointer-events:none}
  .ingen{display:none;margin:0 0 8px;font-weight:var(--sg-vikt-halv);color:var(--sg-varning)}.sk.off .ingen{display:block}
  .status li.sum{grid-template-columns:32px 1fr;align-items:center;font-size:var(--sg-fs-l,1.25rem);font-weight:var(--sg-vikt-halv);padding:6px 0}
  .status li.big .t{font-size:var(--sg-fs-l,1.25rem)}
  .angra,.bekrafta button{min-height:44px;min-width:44px;padding:0 16px;border-radius:var(--sg-r-pill);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .sk{position:relative}
  .wxl,.wx,.wxp{position:absolute;pointer-events:none}.wxl{inset:0}.wxp{inset:0;width:100%;height:100%;color:var(--sg-wx-regn,rgba(180,200,230,.6))}.wxp.sno{color:var(--sg-wx-sno,rgba(255,255,255,.85))}
  .wx-moln{left:0;right:0;top:0;height:60%;background:linear-gradient(var(--sg-wx-moln,rgba(110,120,135,.9)),transparent)}.wx-dimma{left:0;right:0;bottom:0;height:55%;background:linear-gradient(transparent,var(--sg-wx-frost,rgba(235,240,245,.55)))}
  .wx-frost{left:0;right:0;bottom:0;height:22%;background:linear-gradient(transparent,var(--sg-wx-glans,rgba(255,255,255,.28)))}.wx-mane{width:26px;height:26px;top:10px;right:12px}
  .s-weather:empty{display:none}.wx-rad{display:flex;align-items:center;gap:8px;margin:0 0 8px;font-weight:var(--sg-vikt-halv)}.wx-rad .sg-i{color:var(--sg-text-3)}
  .ark{position:absolute;inset:0;z-index:5;display:flex;align-items:flex-end;background:rgba(0,0,0,calc(.55*var(--veil,1)));cursor:pointer}@media (pointer:coarse){.ark .panel{position:relative}.ark .panel::before{content:"";position:absolute;z-index:3;top:6px;left:50%;width:36px;height:5px;margin-left:-18px;border-radius:3px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.6);pointer-events:none}}${rise(".ark:not([hidden]) .panel")}.ark .panel{width:100%;max-height:100%;overflow:auto;box-sizing:border-box;padding:12px 16px 16px;cursor:auto;background:var(--sg-yta-2,var(--sg-yta-1));border-top:2px solid var(--sg-kant);border-radius:var(--sg-r-stor) var(--sg-r-stor) 0 0;box-shadow:0 -8px 24px rgba(0,0,0,.4)}@media (prefers-reduced-motion:no-preference){.ark .panel{animation:sg-ark .18s ease-out}}@keyframes sg-ark{from{transform:translateY(24px);opacity:0}}.ark button{display:inline-flex;align-items:center;gap:8px}.ark button.prim{background:var(--sg-handling);color:var(--sg-handling-text);border-color:var(--sg-handling);font-weight:var(--sg-vikt-halv)}.ark .topp button.stang{margin-left:auto}.ark .lyft img{filter:var(--sg-lyft,none)}
  /* While a finger drags the light of a lamp only its row is left, so that the light is seen in the house. The sheet with the room's own picture shows it there. */
  .ark:not(.rs):has(li.drag),.ark:not(.rs):has(li.drag) .panel{background:none;border-color:transparent;box-shadow:none}.ark:not(.rs):has(li.drag) .panel *,.ark:not(.rs):has(li.drag) .panel::before{visibility:hidden}.ark:not(.rs) .panel li.drag,.ark:not(.rs):has(li.drag) .panel li.drag *{visibility:visible}
  :host([data-guess]) .vy{display:none}
  .ark[hidden]{display:none}.ark h3{margin:0;font:var(--sg-vikt-fet,600) var(--sg-fs-l,1.25rem)/1.2 var(--sg-typ-text)}
  .ark .topp{display:flex;align-items:center;gap:8px;margin-bottom:8px}.ark .topp h3{flex:1}
  .ark button{min-height:44px;min-width:44px;padding:0 14px;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .ark button:is([aria-pressed=true],.pa){background:var(--sg-p-barnsten-yta);border-color:var(--sg-tand-kant);color:#fff}
  .ark .utsnitt{position:relative;overflow:hidden;border-radius:var(--sg-r);--h:min(260px,40vh);width:100%;flex:none;max-height:var(--h);max-width:calc(var(--h)*var(--a,9));margin:0 auto 8px;background:var(--sg-yta-0)}.ark .utsnitt img{position:absolute;max-width:none;display:block}.rl{position:absolute;pointer-events:none}.ark .rl .lj{position:absolute;inset:0;width:100%;height:100%;-webkit-mask-size:100% 100%;mask-size:100% 100%}
  .ark .knappar{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.ark input[type=range]{width:100%;min-height:44px}
  .bild polygon.puls{animation:sg-puls .3s ease-out 1}@keyframes sg-puls{from{fill:var(--sg-tand);fill-opacity:.5}to{fill-opacity:0}}
  @media (prefers-reduced-motion:reduce){.bild polygon.puls{animation:none}}
  .alloff{grid-column:1/-1;min-height:44px;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:transparent;color:var(--sg-text-2);font:inherit;cursor:pointer}
  .ruta>button.h:disabled{opacity:.6;cursor:default}
  .angra{margin-left:10px}.bekrafta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0 0}.bekrafta:empty{display:none}
  :is(.bekrafta,.ark .fr) button.ja{background:var(--sg-fara-yta);color:var(--sg-fara-text)}
  .ark .fr{position:absolute;z-index:4;left:0;right:0;bottom:0;max-width:640px;margin:0 auto;box-sizing:border-box;padding:12px 16px calc(12px + var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)));background:var(--sg-yta-2,var(--sg-yta-1));color:var(--sg-text);border:2px solid var(--sg-kant);border-radius:var(--sg-r-stor) var(--sg-r-stor) 0 0;cursor:default}
  .sk{background:var(--sg-yta-1);color:var(--sg-text);border-radius:var(--sg-r-stor);overflow:hidden;border:1px solid var(--sg-linje);line-height:1.35}
  .bild{display:block;position:relative;width:100%;padding:0;margin:0;border:0;background:var(--sg-yta-0);cursor:pointer;aspect-ratio:2/1;overflow:hidden;color:inherit;font:inherit}
  .bild img{display:block;position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 55%}
  .bild.rum2 img{object-fit:fill}
  :host([soft]) .sk{border:0;background:none}:host([soft]) .bild{background:none!important}:host([soft]) .bild::after{content:"";position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 28px 18px var(--sg-soft)}
  @media (prefers-reduced-motion:no-preference){:host([soft]) .bild :is(.nm,.tb){transition:opacity .6s}}:host([soft][calm]) .bild:not(.zoom) :is(.nm,.tb){opacity:0}
  .bild .aktiv{position:absolute;inset:0;pointer-events:none}.bild .aktiv i{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:var(--sg-ljus-text,#fff);box-shadow:0 0 0 2px var(--sg-tand),0 0 0 4px rgba(0,0,0,.45)}
  @media (prefers-reduced-motion:no-preference){.bild .aktiv i{animation:sg-akt 2s ease-in-out infinite}}@keyframes sg-akt{50%{transform:scale(1.25)}}
  .bild :is(.ljus,.near){position:absolute}.bild .near{pointer-events:none}.bild .ljus .lj{width:100%;height:100%}.bild div.lj,.bild .lj>img:first-child{position:absolute;inset:0;width:100%;height:100%}.bild .ljus .veil{position:absolute;inset:-100%;pointer-events:none}.bild .ljus :is(.amber,.edge){position:absolute;inset:0}@media (prefers-reduced-motion:no-preference){.bild .ljus .veil,.bild .ljus .amber{animation:sg-dagljus .35s ease-out}}@keyframes sg-dagljus{from{opacity:0}}
  .bild .lj{-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;pointer-events:none}
  .bild>svg{position:absolute;inset:0;width:100%;height:100%}
  .bild polygon{fill:transparent;stroke:none;cursor:pointer;outline:none}
  .bild polygon.val,.bild.plan polygon.val{stroke:var(--sg-fokus);stroke-width:3px;vector-effect:non-scaling-stroke;filter:drop-shadow(0 0 1.5px var(--sg-p-grafit-a92)) drop-shadow(0 0 1.5px var(--sg-p-grafit-a92))}
  .bild polygon:hover{stroke:var(--sg-p-grafit-100);stroke-width:2px;vector-effect:non-scaling-stroke}
  .bild polygon:focus-visible{fill:var(--sg-p-grafit-100);fill-opacity:.12;stroke:var(--sg-fokus);stroke-width:3px;vector-effect:non-scaling-stroke;filter:drop-shadow(0 0 1.5px var(--sg-p-grafit-a92)) drop-shadow(0 0 1.5px var(--sg-p-grafit-a92))}
  .bild.plan{aspect-ratio:auto;box-sizing:border-box;padding:12px 12px 68px;background:var(--sg-yta-1);cursor:default}
  .bild.plan>svg{transform-origin:-12px -12px;position:static;height:auto;aspect-ratio:var(--pa,1)}
  .bild.plan.fits{padding:0}.bild.plan.fits>svg{position:absolute;aspect-ratio:auto}
  .bild.plan polygon{fill:var(--sg-yta-3);stroke:var(--sg-kant);stroke-width:2px;vector-effect:non-scaling-stroke;paint-order:stroke;pointer-events:all}
  .bild.plan polygon.pa{fill:var(--sg-tand)}.bild.plan polygon.pa:not(.val,:focus-visible){stroke:var(--sg-tand-kant);stroke-width:4px}
  .bild.plan polygon:hover{stroke:var(--sg-text)}
  .bild .nm{position:absolute;transform:translate(-50%,-50%);max-width:30%;padding:1px 6px;border-radius:var(--sg-r-pill);background:var(--sg-p-grafit-a92);color:var(--sg-p-grafit-100);font-size:var(--sg-fs-s);font-weight:var(--sg-vikt-halv);line-height:1.3;text-align:center;pointer-events:none}
  .bild .nm{font-size:.8em;padding:0 5px;opacity:.92}.bild .zk button[aria-pressed=true]{background:var(--sg-aktiv);border-color:var(--sg-aktiv);color:var(--sg-aktiv-text)}.bild .nm,.bild .tb{translate:var(--tx,0) var(--ty,0)}.nm.bort{opacity:0;visibility:hidden}@media (prefers-reduced-motion:no-preference){.bild .nm{transition:opacity .2s,visibility .2s}}.nm.av{background:none;color:var(--sg-text-2);font-weight:var(--sg-vikt-normal,400)}
  .bild .oppna{position:absolute;z-index:1;left:12px;bottom:12px;display:inline-flex;align-items:center;gap:6px;min-height:44px;margin:0;border:0;cursor:pointer;padding:0 14px;border-radius:var(--sg-r-pill);
    background:var(--sg-p-grafit-a92);color:var(--sg-p-grafit-100);font:inherit;font-weight:var(--sg-vikt-halv);font-size:var(--sg-fs-s)}
  ${[["open_3d", ".bild:not(.utan) .oppna"], ["view_buttons", ".vy"], ["lamp_button", ".zk .lk"], ["names_button", ".zk [data-names]"], ["zoom_buttons", ".zk [data-zoom]"], ["lamp_dots", ".bild .prick"], ["lamp_dots", ".skpl .hit,.sk[data-off~=lamp_dots] .skpl [class^=pd-]"], ["room_signs", ".zk [data-names]"], ["room_signs", ".bild .nm"], ["room_signs", ".bild .tb"], ["motion_dots", ".bild .aktiv"], ["latest_event", ".sk-ov .pl.ev"], ["latest_event", ".sk-ov .pl.lf"], ["people", ".sk-ov .pl.hm"], ["climate", ".sk-ov .pl.kl"], ["warnings", ".avvrad.avvrad.pa"], ["car", ".bild .car"]].map(([k, s]) => `.sk[data-off~=${k}] ${s}{display:none!important}`).join("")}
  .bild .oppna .sg-i{--sg-ikon-storlek:18px}
  @media (max-width:599px) and (orientation:portrait){.sk:not([data-l=image_only]) .bild .zk{flex-direction:row}.sk:not([data-l=image_only]) .bild .oppna{max-width:calc(100% - 226px);line-height:1.15;text-align:left}}
  .bild:not(.plan),.bild .vy{--sg-fokus:var(--sg-p-ben)}.bild .oppna:focus-visible,.bild .zk button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px;box-shadow:0 0 0 7px var(--sg-p-grafit-a92)}
  .bild.utan img,.bild.utan svg{display:none}
  .bild.utan .oppna{position:static;margin:6px 12px}
  .bild.utan{aspect-ratio:auto;min-height:56px}
  .inne{padding:14px 16px 16px}
  h2{margin:0 0 8px;font:var(--sg-vikt-fet,600) var(--sg-fs-xl,1.5rem)/1.2 var(--sg-typ-text);letter-spacing:-.01em}
  .status{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:2px}
  .status li{display:grid;grid-template-columns:28px 1fr;gap:0 10px;align-items:start;padding:8px 0;border-top:1px solid var(--sg-linje)}
  .status li:first-child{border-top:0}
  .status:empty{display:none}
  .status .sg-i{margin-top:1px;color:var(--sg-text-3)}
  .status .f{display:block;font-size:var(--sg-fs-s);color:var(--sg-text-gra)}
  .status .t{display:block;font-weight:var(--sg-vikt-halv)}
  .status .u{display:block;font-size:var(--sg-fs-s);color:var(--sg-text-3)}
  .status li.warning .sg-i,.status li.alarm .sg-i{color:var(--sg-varning)}
  .status li.alarm .t{color:var(--sg-fara-text);background:var(--sg-fara-yta);border-radius:var(--sg-r-data);padding:2px 6px;margin-left:-6px}
  .handl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .sk.bred[data-l=below] .handl,.sk.bred[data-l=status_only] .handl{grid-template-columns:repeat(3,minmax(0,1fr))}   
  .ruta{position:relative;display:flex;min-width:0}
  .ruta>button.h{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;min-height:64px;padding:10px 12px 12px;hyphens:auto;-webkit-hyphens:auto;
    border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .ruta>button.h .sg-i{color:var(--sg-text-3);margin-bottom:6px}
  .ruta>button.h .n{font-weight:var(--sg-vikt-halv);overflow-wrap:break-word;max-width:100%}
  .ruta>button.h .l{font-size:var(--sg-fs-s);color:var(--sg-text-3);overflow-wrap:break-word;max-width:100%}
  .ruta.pa>button.h{background:var(--sg-p-barnsten-yta);border-color:var(--sg-tand-kant)}
  :host([data-tema=bright]) .ruta.pa>button.h{background:var(--sg-yta-3)}
  .ruta.pa>button.h .sg-i{color:var(--sg-tand-kant)}
  .ruta.pa>button.h .l{color:var(--sg-ljus-text)}
  .ruta.dod>button.h{border-style:dashed}
  .ruta>button.v3{position:absolute;right:2px;top:2px;width:44px;height:44px;display:grid;place-items:center;border:0;border-radius:var(--sg-r);
    background:transparent;color:var(--sg-text-2);cursor:pointer}
  .ruta>button.v3:hover{background:var(--sg-yta-svag)}
  button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  button[aria-busy=true] .l::after{content:""}
  ${LAMP_CSS}${RS.CSS}${LIST_CSS}${VARN_CSS}${PRICK_CSS}${BRICK_CSS}${VY.CSS}
  .kvitto{min-height:1.35em;margin:10px 0 0;font-size:var(--sg-fs-s);color:var(--sg-text-2)}
  .kvitto.fel{color:var(--sg-varning);font-weight:var(--sg-vikt-halv)}
  .kalla{margin:6px 0 0;font-size:var(--sg-fs-s);color:var(--sg-text-gra)}
  .tom{margin:0;padding:12px;border:1px dashed var(--sg-kant-svag);border-radius:var(--sg-r);color:var(--sg-text-3);font-size:var(--sg-fs-s)}
  @media (hover:hover){.ruta>button.h:hover{border-color:var(--sg-kant)}}
  @media (prefers-reduced-motion:no-preference){.ruta>button.h{transition:background-color var(--sg-t-snabb) var(--sg-ease-ut),border-color var(--sg-t-snabb) var(--sg-ease-ut)}}
`;

const WIDTH_TELEFON = 343, PRESS_PX = 44, TAP_PX = 12, DOUBLE_MS = 280, REST_MS = 120, DOUBLE_PX = 32, LAMP_ITEM_ON = (s) => s && s.state === "on";
const roomCache = new Map();

const IMAGE_V = new URL(import.meta.url).search;
import { swipeAway, rise } from "./sheet-swipe.js";
import { info as areaInfo, imageDir as areaDir, currentUrl } from "./datadir.js";
import { fitRooms, hasRound, zoomTo } from "./quick-fit.js";
import { picturesHtml, mount } from "./person-picture.js";

const imageDir = (c, area) => (typeof (c && c.model) === "string" && /^(\/|https?:\/\/)/.test(c.model.trim()) ? new URL("bild/", new URL(currentUrl(area, c.model.trim()), location.href)).href : areaDir(area) || new URL("../bild/", import.meta.url).href);
const KV = "The picture is an evening render of the 3D model. ", LJ = "Lit rooms and the status come straight from Home Assistant – tap a room to see it in 3D.";

const RETRIEVE = { cache: "no-cache" };
const standing = new Map();   // the pictures that have one for a phone standing up too, once it is known: name -> its rooms, or null when there is none
function loadRoom(url) {
  if (!roomCache.has(url)) roomCache.set(url, fetch(url, RETRIEVE).then((r) => (r.ok ? r.json().then(asNew) : null)).then((d) => ((d && (d.format === 1 || d.format === 2) && Array.isArray(d.room)) ? d : null)).catch(() => null));
  return roomCache.get(url);
}

const readSd = async (h, set) => readSaved(h, set, read, (await import("./media.js")).imageUrl);

const MODE_FILE = { day: "dag", dusk: "skymning", evening: "kvall-av", night: "natt" };
export function dayMode(h, fixed, hour = hourIn(new Date(), zoneOf(h)), nightFrom = 23) {
  if (fixed && fixed !== "auto") return fixed;
  const s = h && h.states["sun.sun"], el = s && Number(s.attributes && s.attributes.elevation);
  const dark = hour >= nightFrom || hour < 5;
  if (s && Number.isFinite(el)) return el > 0 ? "day" : dark ? "night" : "evening";   // the warm dusk picture is only shown when chosen: lit rooms can hardly be seen on it, and far north it would stay all winter day
  return hour >= 8 && hour < 16 ? "day" : dark ? "night" : "evening";
}
function isEvening(h) {
  const s = h.states["sun.sun"];
  if (s) return s.state === "below_horizon";
  const t = hourIn(new Date(), zoneOf(h)); return t < 8 || t >= 16;
}

function roomArea(h, lights) { const n = {}; let best = null; for (const e of lights) { const a = areaOf(h, e); if (a) { n[a] = (n[a] || 0) + 1; if (!best || n[a] > n[best]) best = a; } } return best; }
function areaActive(h, area) {
  if (!area) return false;
  return inArea(h, area).some((e) => h.states[e] && h.states[e].state === "on" && seesPeople(h, e));
}
const ptsText = (p) => p.map((q) => `${+q[0].toFixed(4)},${+q[1].toFixed(4)}`).join(" ");
const inPicture = (r) => r.pic || r;   // a room as it lies in the picture, not in the frame round it: for everything that is laid on the picture itself
const zone = (r) => r.area || r.poly;   // where a room is tapped: its floor when the picture knows it, else floor and walls
// Each room is worked out for itself, and only when one of its lamps or something in its area has changed: the others are the same objects as last time.
export function roomMode(h, room, width, a, mode, C) {
  const evening = mode ? mode !== "day" : isEvening(h);
  const ml = C.keep("lamps of the rooms", [room], structure, () => roomLights(h, room.map((r) => lampsOnce(h, r.light))));
  const facts = (r, ri) => { const lit = ml[ri].filter((e) => LAMP_ITEM_ON(h.states[e])), at = roomArea(h, r.light); return { id: r.id, nameLabel: r.nameLabel, lights: ml[ri], turnedOn: lit.length > 0, level: roomLevel(h, lit), temp: roomTemp(h, at), open: roomOpen(h, at), e: lit[0] || r.light[0] || "" }; };
  const out = room.map((r, ri) => { let own; const reads = (e) => (own ||= new Set([...ml[ri], ...r.light, ...(r.lamps || []).map((l) => l && l.entity), ...(r.tv || []).flatMap((v) => v.player || []), ...inArea(h, roomArea(h, r.light)), h.areas?.[roomArea(h, r.light)]?.temperature_entity_id])).has(e); return C.keep("room " + ri, [r, ml, width, a], reads, () => {
    if (r.elsewhere) return { ...facts(r, ri), elsewhere: true };
    const own = Array.isArray(r.area) && r.area.length > 2 ? r.area : r.poly, xs = own.map((p) => p[0]), ys = own.map((p) => p[1]), sp = (v) => Math.max(...v) - Math.min(...v);
    const fits = sp(xs) * width >= PRESS_PX && sp(ys) * width / a >= PRESS_PX;
    const lit = ml[ri].filter((e) => LAMP_ITEM_ON(h.states[e]));
    // pct: the light is drawn lamp by lamp, so a weaker lamp that is dimmed makes the room another one too (the level is that of the strongest)
    return { id: r.id, nameLabel: r.nameLabel, mask: r.mask, lights: ml[ri], active: areaActive(h, roomArea(h, r.light)), temp: roomTemp(h, roomArea(h, r.light)), open: roomOpen(h, roomArea(h, r.light)), tv: (r.tv || []).map((v) => ({ line: v.line, top: v.top, on: tvOn(h, v.player) })), box: r.box || null, lamps: (r.lamps || []).map((l) => (l && asLight(h, l.entity) !== l.entity ? { ...l, entity: asLight(h, l.entity) } : l)), turnedOn: lit.length > 0, level: roomLevel(h, lit), pct: ml[ri].map((e) => pctOf(h.states[e])).join(), e: lit[0] || r.light[0] || "", surface: fits || own !== r.poly ? r.surface : 0, tight: !fits,
      middle: r.middle || [xs, ys].map((v) => v.reduce((a, b) => a + b) / v.length), poly: ptsText(r.poly), area: own === r.poly ? "" : ptsText(own) };
  }); }), away = out.filter((r) => r.elsewhere);   // away: rooms the picture does not show
  return { evening, mode, room: out.filter((r) => !r.elsewhere).sort((a, b) => b.surface - a.surface), ...(away.length ? { elsewhere: away } : {}) };
}

const serviceOf = (ents) => (ents.every((e) => dom(e) === "light") ? "light" : "homeassistant");   // a lamp on a wall switch is no light to Home Assistant
const planCache = new Map();
function loadPlan(url) {
  if (!planCache.has(url)) planCache.set(url, fetch(url, RETRIEVE).then((r) => (r.ok ? r.json().then(asNew) : null)).then((d) => (d && (d.format === 1 || d.format === 2) && Array.isArray(d.groups) && d.box ? d : null)).catch(() => null));
  return planCache.get(url);
}
function planMode(h, p) {
  const [x0, z0, x1, z1] = p.box, w = x1 - x0, hh = z1 - z0;
  const room = p.groups.map((g) => { const lit = g.light.filter((e) => LAMP_ITEM_ON(h.states[e])), st = g.room.map((r) => [(r[0] - x0) / w, (r[1] - z0) / hh, (r[2] - x0) / w, (r[3] - z0) / hh]);
    const large = st.reduce((a, b) => ((b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a));
    const pp = (g.pp || []).map((q) => q.map(([x, z]) => [(x - x0) / w, (z - z0) / hh]));
    const area = g.area_id || roomArea(h, g.light); return { id: g.id, nameLabel: g.nameLabel, lights: g.light, turnedOn: lit.length > 0, level: roomLevel(h, lit), temp: roomTemp(h, area), open: roomOpen(h, area), e: lit[0] || g.light[0] || "", st, pp, middle: [(large[0] + large[2]) / 2, (large[1] + large[3]) / 2], sb: [large[2] - large[0], large[3] - large[1]], surface: st.reduce((a, r) => a + (r[2] - r[0]) * (r[3] - r[1]), 0) }; })
    .sort((a, b) => b.surface - a.surface);
  const away = (p.elsewhere || []).map((g) => { const lit = g.light.filter((e) => LAMP_ITEM_ON(h.states[e])), area = g.area_id || roomArea(h, g.light); return { id: g.id, nameLabel: g.nameLabel, lights: g.light, turnedOn: lit.length > 0, level: roomLevel(h, lit), temp: roomTemp(h, area), open: roomOpen(h, area), e: lit[0] || g.light[0] || "", elsewhere: true }; });
  return { evening: false, room, ...(away.length ? { elsewhere: away } : {}), aspekt: +(w / hh).toFixed(3) };
}

const ARRANGE = ["", "column", "rows"], ASPECT = { "4:3": 4 / 3, "16:9": 16 / 9, "1:1": 1 }, indoors = (l) => l.filter((r) => r.id !== "outdoor"), polyOf = (r) => r.poly.split(" ").map((q) => q.split(",").map(Number));
const frame = (ai, ab, fit) => { const wide = ab > ai === (fit === "cover"), k = wide ? ab / ai : ai / ab; return wide ? { ox: 0, oy: (1 - k) / 2, w: 1, h: k } : { ox: (1 - k) / 2, oy: 0, w: k, h: 1 }; };
// A picture with a margin round it is zoomed from the corner of the frame, as the rooms and the dots are, not from its own corner.
const placed = (f) => `left:${f.ox * 100}%;top:${f.oy * 100}%;width:${f.w * 100}%;height:${f.h * 100}%;transform-origin:${-100 * f.ox / f.w}% ${-100 * f.oy / f.h}%;`;
/** What the rooms take up of the picture. */
const roomsBox = (L) => { const b = L.room.map((r) => inPicture(r).box).filter((q) => Array.isArray(q) && q.length === 4); return b.length ? [0, 1].map((i) => Math.min(...b.map((q) => q[i]))).concat([2, 3].map((i) => Math.max(...b.map((q) => q[i])))) : null; };
const put = new WeakMap();   // room -> where it lies in the frame: the same as long as the room and the frame are
function framed(L, ai, ab, fit, ins = [0, 0], best = null) {
  const [it, ib] = ins, kk = 1 - it - ib, fr = (fi) => { const f = frame(ai, ab / kk, fi); return { ...f, oy: it + f.oy * kk, h: f.h * kk }; };
  const place = (f, s) => s.split(" ").map((q) => { const [x, y] = q.split(",").map(Number); return `${+(f.ox + x * f.w).toFixed(4)},${+(f.oy + y * f.h).toFixed(4)}`; }).join(" ");
  const mapRoom = (f) => L.room.map((r) => { const k = [f.ox, f.oy, f.w, f.h].join(), old = put.get(r); if (old && old.k === k) return old.v; const v = { ...r, pic: r, raw: zone(r), area: r.area ? place(f, r.area) : "", box: Array.isArray(r.box) && r.box.length === 4 ? [f.ox + r.box[0] * f.w, f.oy + r.box[1] * f.h, f.ox + r.box[2] * f.w, f.oy + r.box[3] * f.h] : null, lamps: (r.lamps || []).filter((l) => l && Array.isArray(l.xy) && l.xy.length === 2).map((l) => ({ ...l, xy: [f.ox + l.xy[0] * f.w, f.oy + l.xy[1] * f.h], ...(Array.isArray(l.line) ? { line: l.line.map((P) => P.map((q) => [f.ox + q[0] * f.w, f.oy + q[1] * f.h])) } : {}) })), tv: (r.tv || []).map((v) => ({ ...v, ...Object.fromEntries(["line", "top"].map((k) => [k, (v[k] || []).map((q) => [f.ox + q[0] * f.w, f.oy + q[1] * f.h])])) })), middle: [f.ox + r.middle[0] * f.w, f.oy + r.middle[1] * f.h], poly: place(f, r.poly) }; put.set(r, { k, v }); return v; });
  let f = (fit === "contain" && best) || fr(fit), room = mapRoom(f);
  if (fit === "cover" && room.some((r) => r.surface && r.poly.split(" ").some((q) => { const [x, y] = q.split(",").map(Number); return x < -0.01 || x > 1.01 || y < it - 0.01 || y > 1 - ib + 0.01; }))) { f = fr("contain"); room = mapRoom(f); }
  return { f, L: { ...L, room } };
}
const pip = (poly, x, y) => { const P = poly.split(" ").map((q) => q.split(",").map(Number)); let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
// The room opens its light sheet, so the name says the room and its state, not "3D".
export const roomAria = (h, r, bare = false) => [r.nameLabel, bare ? "" : t(h, r.turnedOn ? "lit" : "off (light)"), r.active ? t(h, "motion") : "", ...factText(h, r)].filter(Boolean).join(", ");

// One shape for each room. Only the rooms that are different are drawn again, and the one with the keyboard's focus keeps it.
function shapes(svg, rooms, html) {
  const l = rooms.map(html), was = svg._shapes; if (was && was.length === l.length && svg.childElementCount === l.length) { l.forEach((s, i) => { if (s !== was[i]) svg.children[i].outerHTML = s; }); } else svg.innerHTML = l.join("");
  svg._shapes = l;
}
const CSS_esc = (s) => window.CSS.escape(s);
const back = (el, f) => { const x = f && el.querySelector(`[data-f="${f}"]`); if (x) x.focus({ preventScroll: !!(el.closest && el.closest(".bild")) }); };   // in the zoomed picture the frame would be scrolled away from its buttons
const fok = (sr) => ((sr.activeElement || {}).dataset || {}).f;
// The names on the picture. A name that is larger than its room, or lies on something else, is faded out and comes back when there is room for it (zoom in).
// The element of a room is kept, or nothing could fade. near = zoomed in: a room may be smaller than its name, and a room outside the frame has none.
function nameTag(b, room, all, sfx = "", near = false) {
  const B = b.getBoundingClientRect(), S = (b.querySelector("svg") || b).getBoundingClientRect(), old = new Map([...b.querySelectorAll(".nm")].map((x) => [x.dataset.n, x])), tags = [];
  for (const r of room) {
    if (!r.surface || r.tight || !(r.turnedOn || (all && r.sb && r.sb[0] * S.width >= (r.nameLabel || "").length * 6.6 + 8 && r.sb[1] * S.height >= 18))) continue;
    let x = old.get(r.id); if (x) old.delete(r.id); else { x = document.createElement("span"); x.dataset.n = r.id; x.className = "nm bort"; x.setAttribute("aria-hidden", "true"); b.append(x); }
    const text = r.nameLabel + (r.turnedOn ? sfx : ""), left = S.left - B.left + r.middle[0] * S.width; if (x.textContent !== text) x.textContent = text;
    x.classList.toggle("av", !r.turnedOn); x.style.left = `${left.toFixed(1)}px`; x.style.top = `${(S.top - B.top + r.middle[1] * S.height).toFixed(1)}px`; tags.push({ r, x, left });
  }
  old.forEach((x) => x.remove());
  const hit = (a, c) => a.left < c.right + 2 && c.left < a.right + 2 && a.top < c.bottom + 2 && c.top < a.bottom + 2, taken = [...b.querySelectorAll(".oppna,.zk,.vy")].map((x) => x.getBoundingClientRect());
  for (const { r, x, left } of tags.sort((p, q) => q.r.turnedOn - p.r.turnedOn)) {
    let q = x.getBoundingClientRect(); const box = r.box || (r.sb ? [0, 1].map((a) => r.middle[a] - r.sb[a] / 2).concat([0, 1].map((a) => r.middle[a] + r.sb[a] / 2)) : null), w = box ? (box[2] - box[0]) * S.width : Infinity;
    const out = box && (S.left + box[2] * S.width <= B.left || S.left + box[0] * S.width >= B.right || S.top + box[3] * S.height <= B.top || S.top + box[1] * S.height >= B.bottom);
    const d = Math.max(0, B.left + 4 - q.left) - Math.max(0, q.right - B.right + 4); if (d && !out) { x.style.left = `${(left + d).toFixed(1)}px`; q = x.getBoundingClientRect(); }
    const gone = out || (!near && q.width > w) || taken.some((c) => hit(q, c)); x.classList.toggle("bort", !!gone); if (!gone) taken.push(q);
  }
}

// What each part of the card is read from: a lamp has nothing to do with the locks.
const DOORS = new Set([...OPENING, "gate", "garage"]), GUARDS = new Set([...DOORS, ...ALARM, "lock", "cold", "battery"]), CELL = new Set(["battery"]);
const STATUS = any(of("person", "lock", "cover", "alarm_control_panel", "input_boolean", "vacuum", "lawn_mower", "siren"), classed("binary_sensor", GUARDS), classed("sensor", CELL)), EVENTS = any(of("person", "lock", "cover"), classed("binary_sensor", DOORS));
const LIGHTS = of("light"), BINARY = of("binary_sensor"), CLIMATES = of("climate"), WEATHER = of("weather");
const askBar = (h, p, yes, no) => `<span>${esc([p.q, p.text].filter(Boolean).join(" "))}</span><button class="ja" type="button" ${yes}>${esc(p.yes || t(h, "Yes"))}</button><button type="button" ${no}>${t(h, "Cancel")}</button>`;
// "Switch off Freezer?": the rule and its words are fetched when somebody first touches the card, not by everyone who looks at it.
let RULE = null;
const loadAsk = (h) => import("./ask-first.js").then((m) => m.ready(h).then(() => { RULE = m; }));
const write = (el, html) => { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } };   // the same again: left alone

class SgQuickCard extends HTMLElement {
  static getStubConfig() { return { title: t(null, "The house"), actions: [], image: { room_sheet: "picture" } }; }   // a new card shows the room itself; cards that are there keep the sheet they have
  static async getConfigElement() { await import("./quick-editor.js"); return document.createElement("sg-snabbkort-editor"); }
  static async getConfigForm() { return (await import("./editor.js")).quickCardForm(); }
  setConfig(c) {
    if (!c) throw new Error(t(this._h, "The quick card has no configuration"));
    const given = this._given = c; if (!(c = settings(c, () => this._known(given)))) return;

    for (const [id, old] of Object.entries({ atHome: "hemma", need: "behov", sakert: "sakert", heading: "rubrik", source: "kalla" })) {
      const value = c["visa_" + id] ?? c["visa_" + old];
      if (value !== undefined) c["show_" + id] ??= value;
    }
    c.show_heading ??= c.visa_heading; c.show_source ??= c.visa_source;
    const m = this._m = normalize(c), n = m.actions.entities.length;
    this.toggleAttribute("fill", m.image.aspect === "fill");
    if (n > MAX_ACTIONS) throw new Error(t(this._h, "The quick card shows at most {m} actions (got {n}). Remove some – fixed places help your hand find the right one.", { m: MAX_ACTIONS, n }));
    if (m.scenes.entities.length > MAX_SCENES) throw new Error(t(this._h, "The quick card shows at most {m} scenes (got {n}).", { m: MAX_SCENES, n: m.scenes.entities.length }));
    const f = c.photo, nested = ["image", "status", "scenes", "footer", "weather"].some((k) => c[k] && typeof c[k] === "object") || (c.actions && !Array.isArray(c.actions));
    this._photoOk = null; this._gone = false; this._c = Object.assign({ view3d: "/windowlit", image: true }, Object.fromEntries(Object.entries(c).filter((x) => x[1] !== "")), { actions: m.actions.entities, photo: f === "photo" || f === true || (f === "plan" || f === false ? false : void 0) }, f === "none" ? { image: false } : 0, nested ? legacy(m) : 0);
    this._sig = ""; this._sds = {}; this._sdP = null; this._build(); this._draw();
  }
  /** The settings had old names, and those are known now. If they are wrong Home Assistant makes the card anew and shows why. */
  _known(c) {
    if (this._given !== c) return;
    try { this.setConfig(c); } catch (e) { this.dispatchEvent(new CustomEvent("ll-rebuild", { bubbles: true, composed: true })); return; }
    const h = this._held; this._held = null; if (h) this.hass = h;
  }
  /** Somebody has chosen another colour theme. */
  _lookChanged() { if (this._h) this.hass = this._h; }
  /** At most every 250 ms, and not while the page is hidden (gather.js). The dashboard has gathered already: in it nothing waits twice. */
  get _gathered() { return (this._gather ||= new Gather((h) => { this.hass = h; }, () => this._h, { still: () => document.hidden === true, busy: () => !!(this._over || this._pend || (this._sheet && this._sheet.q)), through: () => this.getRootNode?.()?.host?.tagName?.toLowerCase() === "windowlit-dashboard-card" })); }
  _seen() { if (!document.hidden && !this._gathered.wake() && this._missed) this._draw(); }
  set hass(h) {
    if (!this._c && this._given) { this._held = h; return; }
    if (this._gathered.later(h)) return;
    this._h = h; keepNames(h, this.shadowRoot); if (this.live) this.live.hass(h); if (this._many) this._many.update();
    if (statusProblem(h)) { this._draw(); return; }
    if (this._area === undefined && h && h.callWS) { this._area = null; areaInfo(h).then((i) => { if (i) { this._area = i; this._sig = ""; if (this._c) { this._build(); this._draw(); } } }); }
    const w = wanted(h); if (w !== this._want) { this._want = w; loadLanguage(h).then(() => { if (this._speak()) this._draw(); }); }
    this._speak();
    if (!this._sdP && h && h.callWS && this._c && this._c.image === true) { this._sdP = Promise.all(this._sets().map((s) => this._readSet(s))).catch(() => {}); this._followSets(); }

    if (!this._dtP && h && h.callWS) this._dtP = read(h, "sg_dorrtyp").then((v) => { v = v || {}; this._indoor = new Set(Object.keys(v).filter((e) => v[e] === "indoor")); this._draw(); }).catch(() => {});
    const th = this._c && this._c.theme && this._c.theme !== "auto" ? this._c.theme : (h && h.themes && h.themes.darkMode === false ? "bright" : "isDark"), worn = wear(this, h, this._c, th === "bright" || th === "light" ? "light" : "dark") === "light" ? "bright" : "isDark";
    if (this.getAttribute("data-tema") !== worn) this.setAttribute("data-tema", worn);
    const o = this._over, s = o && o.want != null && h && h.states[o.e];
    if (s && (s.state === "on") === o.want) { this._over = null; clearTimeout(this._replyT); if (o.x) { this._undo = { x: o.x, want: o.want, n: o.n }; this._receipt(t(h, o.want ? "{n} on." : "{n} off.", { n: o.n }), false, t(h, "Undo")); this._undo = { x: o.x, want: o.want, n: o.n }; } }
    if (this._drawingWait && h && h.callWS) this._drawing(this._drawingWait);
    this._draw();
  }
  /** Builds the card anew when it is written in another language than the one of the home: it is built before the home is known, and the pack can come later. */
  _speak() { if (!this._c || lang(this._h) === this._long) return false; this._sig = ""; this._build(); return true; }
  _wx(h, mode) {
    const m = this._m, sr = this.shadowRoot;
    if (m.weather.show === false && m.image.weather === false && !m.image.chip && !m.image.snow) return;
    if (!this._wxM) { if (!this._wxP && (m.image.snow || m.image.season !== "now" || Object.keys(h.states).some((k) => k.startsWith("weather.")))) this._wxP = import("./quick-weather.js").then((x) => { this._wxM = x; this._sig = ""; this._draw(); }).catch(() => {}); return; }
    const X = this._wxM, w = this._wxInfo(h), box = sr.querySelector(".wxl"), sec = sr.querySelector(".s-weather");
    const said = m.image.season !== "now" ? m.image.season === "winter" : m.image.snow ? X.snowSaid(h.states[m.image.snow]) : null,   // chosen, or what a sensor of their own says; otherwise worked out from the weather
      put = (v) => { if (v !== null && v !== !!this._snow) { this._snow = v; this._sig = ""; this._draw(); } };
    if (said !== null) { if (said !== !!this._snow) queueMicrotask(() => put(said)); }
    else if (w && !this._snowP) this._snowP = Promise.resolve(X.snowCover(h, w.entity)).then(put);
    if (box) write(box, m.image.weather ? X.layers(w, mode, this._view === "plan" ? null : X.moonPhase()) : "");
    const kind = w && m.image.weather ? w.precip : "", low = m.image.effects !== "full" || matchMedia("(prefers-reduced-motion:reduce)").matches, key = kind + low + m.image.effects;
    if (key !== this._pk) { this._pk = key; if (this._pStop) this._pStop(); this._pStop = null; const cv = sr.querySelector(".wxp"); if (cv && kind && m.image.effects !== "off") this._pStop = X.particles(cv, kind, low); }
    if (sec) sec.innerHTML = w && m.weather.show !== false ? `<p class="wx-rad">${icon("thermometer")}<span>${w.temp === null ? "" : `${Math.round(w.temp)} ${tempUnit(h)} · `}${esc(X.condition(h, w.cond))}${this._snow ? ` · ${esc(t(h, "snow cover"))}` : ""}</span></p>` : "";
  }
  _mode(h) {
    const want = dayMode(h, this._m.image.time), now = Date.now(), k = this._modeS;
    if (!k || this._m.image.time !== "auto" || want === k.m) { this._modeS = { m: want, t: k && want === k.m ? k.t : now, p: null }; return want; }
    if (k.p !== want) { k.p = want; k.pt = now; return k.m; }
    if (now - k.pt >= 3e5) { this._modeS = { m: want, t: now, p: null }; return want; }
    return k.m;
  }
  // saved pictures: the view of the house or the plot, and the plan
  _sets() { return [imageSet(this._c.plot), "plan"]; }
  async _readSet(set) {
    const d = await readSd(this._h, set).catch(() => null), old = (this._sds || {})[set]; if (!d || !this._c || !this._sets().includes(set) || (this._stale || {})[set] === d.stamp || (old && old.stamp === d.stamp && d.t - old.t < 72e6)) return;
    if (this._sheet) { clearTimeout(this._later); this._later = setTimeout(() => this._readSet(set), 5000); return; }   // never pull an open sheet away
    this._sds = { ...this._sds, [set]: d }; this._gone = false; this._own?.forget();
    if (set === "plan" && this._noPlan) this._noPlan = this._planless = false;   // the plan has its picture now
    else if (this._planless && VY.sectionInstead(this._view, this._m.image.view, d)) this._noPlan = true;
    else if ((this._view === "plan" ? "plan" : imageSet(this._c.plot)) !== set) return;
    if (!(this._photoOk && this._pj !== undefined && (!this._pj || this._pj.modelRef === d.room.modelRef))) this._photoOk = null;
    this._build(); this._about();
  }
  // new pictures show at once, without loading the page again
  _followSets() {
    if (this._unfollow || !this._h || !this._h.connection || !this._c) return;
    const wait = {}, all = this._sets().flatMap((set) => ["landscape", "portrait"].map((o) => follow(this._h, setKey(set, o), (v) => { const old = (this._sds || {})[set]; if (!v || !v.filer || (old && old.stamp.split("|").includes(stampOf(v)))) return; clearTimeout(wait[set]); wait[set] = setTimeout(() => this._readSet(set), 1500); })));
    this._unfollow = () => { this._unfollow = null; Object.values(wait).forEach(clearTimeout); all.forEach((f) => f()); };
  }
  _about() { this._sig = ""; this._draw(); }
  _drawing(base) {
    if (!this._h || !this._h.callWS) { this._drawingWait = base; return; }
    this._drawingWait = null;
    (this._drawingP ||= import("./quick-plan.js").then(async (m) => (await m.readDrawingOfPlan(this._h)) || m.drawingOfAreas(this._h)).catch(() => null)).then((p) => { if (this._base !== base) return; if (p) { this._plan = p; this._about(); } else this._withoutImage(); });
  }
  _withoutImage() { const b = this.shadowRoot.querySelector(".bild"); if (b) b.classList.add("utan"); this._noPic = true; this._about(); }
  getCardSize() { return 6; }
  getGridOptions() { return gridOptions(effectiveLayout(this._m ? this._m.layout : "auto", this._width)); }
  connectedCallback() { document.addEventListener("visibilitychange", this._see ||= () => this._seen()); this._seen(); clearInterval(this._tick); if (this._ro && this.shadowRoot) this._ro.observe(this.shadowRoot.querySelector(".sk")); this._tick = setInterval(() => { if (Date.now() - (this._snowT || 0) > 6e5) { this._snowT = Date.now(); this._snowP = null; } if (Object.values(this._sds || {}).some((d) => Date.now() - d.t > 72e6)) this._sdP = null; this._about(); }, 60000); if (this._sdP) this._followSets(); }
  disconnectedCallback() {
    clearTimeout(this._nearT); this._near?.clear(false);
    for (const tile of this.shadowRoot?.querySelectorAll?.("[data-zoom-piece]") || []) tile.remove();
    if (this._see) document.removeEventListener("visibilitychange", this._see); this._noTap(); if (this._quiet) { this._quiet.told.delete(this._again); this._quiet = null; } if (this._lampView) { this._lampView.told.delete(this._again2); this._lampView = null; } const sheet = this.shadowRoot && this.shadowRoot.querySelector(".ark"); if (sheet && sheet._rs) { this._sheet = null; this._sig = ""; clearTimeout(this._msgT); RS.leave(sheet); } if (this._pStop) this._pStop(); if (this._unfollow) this._unfollow(); clearTimeout(this._later); this._pk = null; if (this._ro) this._ro.disconnect(); clearInterval(this._tick); clearTimeout(this._zbT); clearTimeout(this._replyT); clearTimeout(this._kvT); this._over = null; this._sig = ""; }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.setAttribute("data-design", "2"); loadTypeface();
    this._chg = new Changes(); this._named = null; if (this._h && this._h.states) this._chg.take(this._h);
    this._long = lang(this._h);
    const c = this._c, H = this._h, view = this._view = this._under ? "plan" : this._noPlan ? "section" : VY.pick(this._m.image.view, c.plot, matchMedia("(orientation: portrait)").matches && innerWidth < 600), key = view === "plan" ? "plan" : imageSet(c.plot), sd = this._sdNow = (this._sds || {})[key] || null, base = (f) => (sd && (sd.url.get(f) || sd.url.get(f.replace(/webp$/, "png")))) || dir + f + IMAGE_V, dir = imageDir(c, this._area), roomP = () => (sd ? Promise.resolve(sd.room) : loadRoom(base(P.replace(/^snabbkort-(hus|tomt|plan)/, (m, s) => "quick-" + { hus: "house", tomt: "plot", plan: "plan" }[s]) + "-rooms.json"))), P = this._p = VY.prefix(view, imageSet(c.plot)), P1 = lookStem(P, (sd && sd.room || {}).looks, pictureLooks(this)); this._looks = null;
    // a phone standing up has a picture of its own: the lying one is not even shown on the way there, for it would be cut off and stretched
    const upright = this._wantPortrait(true), first = !upright ? P1 : sd ? (sd.alt ? lookStem(P + "-portrait", sd.alt.looks, pictureLooks(this)) : P1) : standing.has(P) ? (standing.get(P) ? lookStem(P + "-portrait", standing.get(P).looks, pictureLooks(this)) : P1) : "";
    const auto = typeof c.photo != "boolean", photo = !this._gone && (c.photo === true || (auto && this._photoOk));
    this._base = base;
    const image = c.image === false ? "" : !photo ? `<div class="bild plan"><svg viewBox="0 0 1 1" preserveAspectRatio="none" role="group" aria-label="${t(H, "Rooms in the house")}"></svg>
        <button class="oppna" type="button" data-g="3d">${icon("layer")}${t(H, "Open in 3D")}</button><div class="sk-ov top"></div><div class="sk-ov bot"></div><span class="zk">${lampButton(H, 0)}<button type="button" data-names aria-pressed="false" aria-label="${t(H, "Room names")}" title="${t(H, "Room names")}">${icon("eye")}</button><button type="button" data-zoom="1" aria-label="${t(H, "Zoom in")}">${icon("plus")}</button><button type="button" data-zoom="-1" aria-label="${t(H, "Zoom out")}">${icon("minus")}</button></span>${c.plot === "including" ? "" : VY.button(H, view)}</div>` : `<div class="bild" data-g="3d">
        <img class="grund" alt="" decoding="async" ${typeof c.image === "string" ? `src="${esc(c.image)}"` : first ? `src="${esc(base(first + "-kvall-av-960.webp"))}" srcset="${imageSources(base, first + "-kvall-av")}" sizes="${this._sizes()}"` : ""}>
        <span class="near" aria-hidden="true"></span><span class="ljus" aria-hidden="true"></span><span class="ljus car" aria-hidden="true"></span><span class="aktiv" aria-hidden="true"></span><span class="prick"></span><svg viewBox="0 0 1 1" preserveAspectRatio="none" role="group" aria-label="${t(H, "Rooms in the picture")}"></svg><span class="tvl" aria-hidden="true"></span>
        <button class="oppna" type="button" data-g="3d">${icon("layer")}${t(H, "Open in 3D")}</button><div class="sk-ov top"></div><div class="sk-ov bot"></div><span class="zk">${lampButton(H, 0)}<button type="button" data-names aria-pressed="false" aria-label="${t(H, "Room names")}" title="${t(H, "Room names")}">${icon("eye")}</button><button type="button" data-zoom="1" aria-label="${t(H, "Zoom in")}">${icon("plus")}</button><button type="button" data-zoom="-1" aria-label="${t(H, "Zoom out")}">${icon("minus")}</button></span>${c.plot === "including" ? "" : VY.button(H, view)}<span class="skpl"></span></div>`;
    const m = this._m, Z = zones(m), W = this._width || 0, layout = effectiveLayout(m.layout, W), title = m.title === undefined ? t(H, "The house") : m.title;
    const SEC = {
      status: `<section class="s-status"><p class="ingen" role="status"></p><ul class="status" aria-label="${t(H, "Status right now")}"></ul></section>`,
      weather: `<section class="s-weather"></section>`,
      scenes: `<section class="s-scenes"><div class="handl sc" role="group" aria-label="${t(H, "Scenes")}"></div></section>`,
      actions: `<section class="s-actions"><div class="handl ac" role="group" aria-label="${t(H, "Quick actions")}"></div><div class="bekrafta" role="group"></div><p class="kvitto" role="status" aria-live="polite"></p></section>`,
      footer: `<footer class="s-footer">${m.footer.source ? `<p class="kalla">${c.image === false ? "" : photo ? t(H, KV) : ""}${t(H, "Status comes straight from Home Assistant.")}</p>` : ""}${c.image === false && m.footer.view3d ? `<button class="oppna3" type="button" data-g="3d">${icon("layer")}${t(H, "Show in 3D")}</button>` : ""}</footer>` };
    const zone = (k) => Z[k].map((x) => SEC[x]).join("");
    this.shadowRoot.innerHTML = `<style>${DESIGN2_CSS}${CSS}${MODE_CSS}</style><p role="status" class="connection" style="padding:1rem;background:var(--card-background-color,Canvas);color:var(--primary-text-color,CanvasText)" hidden></p><article class="sk" lang="${lang(H)}" aria-label="${esc(title || t(H, "The house"))}" data-l="${layout}"${m.image.aspect === "fill" ? " data-fill" : ""} data-off="${m.image.hide.join(" ")}" data-w="${widthClass(W)}" data-s="${m.size}" style="--tap:${SIZES[m.size]}px">
      <div class="zt">${title ? `<h2>${esc(title)}</h2>` : ""}${zone("top")}</div>
      <div class="zm"><div class="zi">${image}<span class="wxl"></span><canvas class="wxp" aria-hidden="true"></canvas><p class="avvrad" role="status"></p><div class="els" role="group" aria-label="${t(H, "Other rooms")}"></div></div><div class="zs">${zone("side")}</div></div><div class="zb">${zone("bottom")}</div><div class="ark" role="dialog" aria-modal="true" hidden></div></article>`;
    const img = this.shadowRoot.querySelector(".bild img");
    if (img) img.addEventListener("error", () => {
      if (img.dataset.f && img.dataset.f !== this._lastPic) return;   // not every home has a picture of the night: a lighter one is on its way
      if (c.image === true && !this._gone) { this._gone = true; this._land = this._alt = null; return this._build(); }   // no picture at all: the plan, and only without one of those the card has no picture
      img.parentElement.classList.add("utan"); this._noPic = true; this._about(); });
    this._modeOn(); this._room = null;
    this._near?.clear(false); this._plan = null; this._noPic = false;
    if (c.image === true && !photo) loadPlan(base("quick-plan.json")).then((r) => { if (this._base !== base) return; if (r) { this._plan = r; this._about(); } else this._drawing(base); });
    if (c.image === true && photo) loadPlan(base("quick-plan.json")).then((p) => { this._pj = p; if (m.image.also.length) this._about(); });
    if (c.image === true && photo) roomP().then(async (r) => {
      const beside = r && r.orient && !sd ? base(P.replace(/^snabbkort-(hus|tomt|plan)/, (m, s) => "quick-" + { hus: "house", tomt: "plot", plan: "plan" }[s]) + "-portrait-rooms.json") : "", up = beside && upright ? await loadRoom(beside) : null;
      if (r && !sd && (up || !beside)) standing.set(P, up);
      if (r && this._base === base) {
      this._plan2 = this._view === "plan"; const every = roomsOf(r); this._room = every; this._fa = (r.image || {}).width / (r.image || {}).height || 2; this._outside = r.outside; this._cars = r.cars; this._parts = r.close; this._looks = r.looks; this._widths = (r.image || {}).widths; this._land = { widths: this._widths, looks: r.looks, room: every, outside: r.outside, cars: r.cars, close: r.close, fa: this._fa, p: P, orient: r.orient, north: r.compassDegrees, from: { camera: r.camera, view: r.view } }; this._altP = up ? beside : null; const q = up || (sd && sd.alt); this._alt = q ? { widths: (q.image || {}).widths, looks: q.looks, room: roomsOf(q), outside: q.outside, cars: q.cars, close: q.close, fa: (q.image || {}).width / (q.image || {}).height || 0.6, p: P + "-portrait", north: q.compassDegrees, from: { camera: q.camera, view: q.view } } : null; if (beside) this._land.url = beside; this._about();
    } else if (!r && view === "plan" && c.photo === true && this._base === base) { this._noPlan = true; this._build(); } });
    if (c.image === true && auto && this._photoOk == null) Promise.all([loadPlan(base("quick-plan.json")), roomP()]).then(([p, r]) => {
      if (this._base !== base) return;
      if (sd && p && r && r.modelRef !== p.modelRef) { this._stale = { ...this._stale, [key]: sd.stamp }; this._sds = { ...this._sds, [key]: null }; return this._build(); }   // drawn from another home than the published pictures
      if (!p && !r) {
        if (VY.sectionInstead(view, this._m.image.view, (this._sds || {})[imageSet(c.plot)])) { this._noPlan = true; return this._build(); }
        this._planless = view === "plan"; return this._drawing(base);
      }
      this._photoOk = !!r && (!p || r.modelRef === p.modelRef); this._old = !!(p && r && !this._photoOk);
      if (this._photoOk) this._build(); else { this._about(); }
    });
    const pk0 = this.shadowRoot.querySelector(".prick"); if (pk0) bindDots(pk0, { toggle: (e) => this._lampAct(e), room: (id) => id !== OUTSIDE && this._open({ id }) });
    if (!this._listening) {
      this._listening = 1; this._zoomInit();
      swipeAway(this.shadowRoot, { box: (p) => (this._sheet && p.find((n) => n.classList && n.classList.contains("panel") && n.parentNode && n.parentNode.classList && n.parentNode.classList.contains("ark"))) || null, shut: () => this._sheetAct("close"), busy: (on) => { this._lbBusy = on; if (!on) { this._sig = ""; this._draw(); } } }); this.shadowRoot.addEventListener("click", (ev) => this._click(ev));
      this.shadowRoot.addEventListener("pointerdown", () => { if (this._h) loadAsk(this._h).catch(() => {}); }, { once: true });
      this.shadowRoot.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape" && this._sheet) { ev.preventDefault(); return this._sheetAct(this._sheet.q ? "qno" : "close"); }
        if (ev.key === "Escape" && this._pend) { ev.preventDefault(); return this._answer(false); }
        if (this._sheet && trapTab(this.shadowRoot.querySelector(".ark"), ev, this.shadowRoot.activeElement)) return;
        if ((ev.key === "Enter" || ev.key === " ") && ev.target.closest && ev.target.closest("polygon")) { ev.preventDefault(); this._click(ev); }
      });
    }
    const sk = this.shadowRoot.querySelector(".sk");
    if (this._ro) this._ro.disconnect();
    if (typeof ResizeObserver === "function") { this._ro = new ResizeObserver((e) => { const w = e[0].contentRect.width; sk.classList.toggle("bred", w >= 520); const hh = Math.round(e[0].contentRect.height); if (this._m.image.aspect === "fill" && Math.abs(hh - (this._hh || 0)) > 4) { this._hh = hh; this._sig = ""; this._draw(); }   if (w && Math.round(w) !== this._width) { this._width = Math.round(w); sk.dataset.w = widthClass(w); sk.dataset.l = effectiveLayout(this._m.layout, w); window.dispatchEvent(new CustomEvent("sg-snabbkort-layout", { detail: { requested: this._m.layout, effective: sk.dataset.l, width: Math.round(w) } })); if (this._room) { this._about(); } } }); this._ro.observe(sk); }
  }

  _draw() {
    if (!this._c || !this.shadowRoot) return;
    if (document.hidden && this._drew) { this._missed = true; return; } this._drew = true; this._missed = false;   // drawn once when somebody sees it again
    const h = this._h, sr = this.shadowRoot, c = this._c, m = this._m;
    const ul = sr.querySelector(".status"), gr = sr.querySelector(".handl.ac"), sc = sr.querySelector(".handl.sc");
    const problem = statusProblem(h), notice = sr.querySelector(".connection");
    const old = (q) => q && (problem || moved(h, q)); let gone = null; if (old(this._pend)) { gone = this._pend; this._pend = null; }
    if (this._sheet && old(this._sheet.q)) { gone = this._sheet.q; this._sheet.q = null; }
    if (problem || !notice.hidden) {
      this._sig = "";
      if (notice.textContent !== problem) notice.textContent = problem;
      notice.hidden = !problem;
      const card = sr.querySelector(".sk");
      card.inert = !!problem;
      card.style.display = problem ? "none" : "";
      if (problem) return;
    }
    const quiet = quietOf(h); if (!this._quiet) { this._quiet = quiet; quiet.told.add(this._again ||= () => { this._sig = ""; if (this._chg) this._chg.forget(); this._draw(); }); } quiet.tidy(h);
    const C = (this._chg ||= new Changes()).take(h), minute = Math.floor(Date.now() / 6e4), mine = (this._named ||= named(c)), about = (e, now, was) => mine.has(e) || STATUS(e, now, was);
    const all = C.keep("status", [c, this._indoor, minute], about, () => fastStatus(h, { ...c, indoor: this._indoor, quiet })), rank = (s) => (s.level === "alarm" ? 0 : s.level === "warning" || s.mute ? 1 : 2);
    const cut = h.connected === false, stat = m.status.items.map((k) => all.find((s) => s.id === ASK[k])).filter(Boolean).map((s, i) => [s, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]).map((s) => (cut && s.level === "ok" ? { ...s, level: "info" } : s));   // without contact: what was last known, with no check mark
    const sum = m.status.show && !cut ? summary(stat, t(h, "All calm")) : null, noPic = this._noPic;
    const modes = c.actions.map((x) => tileMode(h, x, this._over)), smodes = m.scenes.entities.map((x) => tileMode(h, x, this._over));
    this._pickOrient();
    const mode = this._px !== this._p ? "evening" : this._mode(h), imageMode = this._room ? roomMode(h, this._room, (this._width || WIDTH_TELEFON) * this._zb(), this._fa, mode, C) : this._plan ? planMode(h, this._plan) : null;
    const off = cut ? (this._off ||= Date.now()) : (this._off = 0), user = (h.user || {}).id;
    const vis = (l) => l.filter((x) => !x.visible_to || !user || x.visible_to.includes(user));
    const lit = C.keep("lit", [], LIGHTS, () => C.ids("light").filter((e) => h.states[e].state === "on")), on = C.keep("on", [], BINARY, () => C.ids("binary_sensor").filter((e) => h.states[e].state === "on"));
    const event = C.keep("event", [minute], EVENTS, () => lastEvent(h));
    const rooms = imageMode && this._room ? [imageMode.evening, imageMode.mode, ...imageMode.room.map((r) => C.mark(r)), ...(imageMode.elsewhere || []).map((r) => C.mark(r)), C.keep("car", [this._cars], carAsks(this._cars, c), () => (carAt(h, this._cars, c) || {}).at), C.keep("outside", [this._outside], (e) => (this._outside || []).some((l) => l.light.includes(e)), () => (this._outside || []).flatMap((l) => l.light.map((e) => h.states[e] && [h.states[e].state, h.states[e].attributes.brightness])))] : imageMode;
    const vals = this._values(h, C), toldVals = vals !== this._vals; this._vals = vals;
    const left = leftPill(h), told = left !== this._left; this._left = left;   // the minutes are not in the signature: when only they change, only the text is written
    const sig = JSON.stringify([!!left, stat, modes, smodes, c.actions.map((x) => nameLabel(h, x.entity)), rooms, this._px, off, noPic, user, this._pend, mode, this._snow, this._wxInfo(h), this._sheet, this._roomNow() ? RS.signature(h, this._roomNow(), this._sheet.maps, this.rooms) : 0, this._sheet && this._L ? (this.rooms.find((r) => r.id === this._sheet.id) || { lights: [] }).lights.map((e) => h.states[e] && [h.states[e].state, h.states[e].attributes.brightness]) : 0, C.mark(lit), this._hm && imageMode ? [this._hm, modeKey(h, this._hm, imageMode.room, this.cleaning)] : 0, this._climate(h), (event || {}).at, C.mark(on)]);
    if (sig === this._sig) { if (told && this._L) this._overlay(this._L); if (toldVals) this._valuesTold(h); return; }
    this._sig = sig;
    const sk = sr.querySelector(".sk"), bad = stat.filter((s) => s.level === "alarm");
    sk.classList.toggle("off", !!off); sk.classList.toggle("avv", bad.length > 0);
    const ingen = sr.querySelector(".ingen"); if (ingen) ingen.textContent = off ? t(h, "No connection. Last known {k}", { k: hhmm(h, off) }) : "";
    const strip = sr.querySelector(".avvrad"); if (strip) { const bl = stat.filter((s) => s.level === "alarm" || s.level === "warning"); morph(strip, stripHtml(h, bl)); this._bl = bl; strip.classList.toggle("pa", bl.length > 0); strip.classList.toggle("lugn", calm(bl)); }
    this._st = all;
    this._home = (all.find((s) => s.id === ASK.home) || {}).text || "";
    const els = sr.querySelector(".els"), row = els && elsewhereRow(h, (imageMode || {}).elsewhere, !m.image.hide.includes("temperatures")); if (els && (els._h || "") !== row) { els._h = row; morph(els, row); }   // before the picture: it is fitted to the height that is left
    if (imageMode) this._drawImage(imageMode);
    this._wx(h, mode);
    if (stat.some((s) => s.people && s.people.length)) mount(sr, () => this._h);
    if (ul) morph(ul, (sum != null && stat.length ? `<li class="ok sum">${icon(...levelIcon({ level: "ok" }, h))}<span>${esc(sum)} ${picturesHtml(h, stat.flatMap((s) => s.people || []), { size: 28 })}</span></li>` : stat.map((s) => { const wb = warnable(s), tag = wb ? `button type="button" class="sb" data-warn="${esc(s.id)}"` : "span"; return `<li class="${s.level}${rank(s) < 2 ? " big" : ""}">${icon(...levelIcon(s, h))}
      <${tag}><span class="f">${esc(s.ask)}</span><span class="t">${esc(s.text)}</span>${s.people ? picturesHtml(h, s.people, { size: 28 }) : ""}${s.under ? `<span class="u">${esc(large(s.under))}</span>` : ""}</${wb ? "button" : "span"}></li>`; }).join(""))
      + (noPic || this.guess ? `<li class="info">${icon("layer")}<span><span class="t">${t(h, "The house picture has not been created")}</span>${(h.user || {}).is_admin ? `<button class="oppna3" type="button" data-g="3d">${t(h, "Create it in the 3D view")}</button>` : ""}</span></li>` : ""));
    const focus = fok(sr);
    const tiles = (list, ms, zone) => list.map((x, i) => {
      if (!vis([x]).length) return "";
      const l = ms[i], d = dom(x.entity), n = x.nameLabel || nameLabel(h, x.entity), ik = x.icon || (/godnatt/i.test(n + x.entity) ? "goodnight" : ICON_DOM[d] || "ask");
      const with3d = zone === "ac" && d === "light" && x.show_3d !== false;
      const roll = l.toggle ? ` aria-pressed="${l.turnedOn}"` : "";
      const what = l.code ? `${n}: ${l.code}` : t(h, l.toggle ? (d === "light" ? (l.turnedOn ? "Turn off {n}" : "Turn on {n}") : l.turnedOn ? "Switch off {n}" : "Switch on {n}") : l.run ? "Run {n}" : "Show {n}", { n });
      return `<div class="ruta${l.turnedOn ? " pa" : ""}${l.dead ? " dod" : ""}${with3d ? " med3d" : ""}">
        <button class="h" type="button" data-z="${zone}" data-i="${i}"${zone === "sc" && l.dead ? " disabled" : ""} data-f="${zone}${i}"${roll} aria-busy="${!!l.waiting}"${l.code ? ' aria-haspopup="dialog"' : ""} aria-label="${esc(n)}: ${esc(l.text)}" title="${esc(what)}">${icon(ik)}<span class="n">${esc(n)}</span><span class="l">${esc(l.text)}</span></button>
        ${with3d ? `<button class="v3" type="button" data-g="3d" data-e="${esc(typeof x.show_3d === "string" ? x.show_3d : x.entity)}" data-f="v${i}" aria-label="${esc(t(h, "Show {n} in 3D", { n }))}" title="${t(h, "Show in 3D")}">${icon("mapData")}</button>` : ""}</div>`;
    }).join("");
    if (gr) write(gr, c.actions.length ? tiles(c.actions, modes, "ac") : `<p class="tom">${t(h, "No quick actions yet. Add up to six under Quick actions in the card settings – what you use most, in the order your hand should find them.")}</p>`);
    if (sc) write(sc, tiles(m.scenes.entities, smodes, "sc") + (lit.length ? `<button class="alloff" type="button" data-alloff="1" data-f="alloff">${t(h, "All off · {n} on", { n: lit.length })}</button>` : ""));
    const bk = sr.querySelector(".bekrafta"); if (bk) bk.setAttribute("aria-label", this._pend ? this._pend.q : ""); if (bk) write(bk, this._pend ? askBar(h, this._pend, 'data-ok="1" data-f="ok1"', 'data-ok="0" data-f="ok0"') : "");
    const ark = sr.querySelector(".ark"), inside = !!ark && ark.contains(sr.activeElement);
    this._drawSheet(h);
    if (gone && /^ok/.test(focus)) this._askedFrom(gone); else back(sr, focus);
    if (inside && !ark.contains(sr.activeElement)) { if (this._sheet) this._sheetFocus(gone && gone.sel); else this._giveBack(); }
  }

  /** The weather and the thermostat, read again only when one of them has changed. The weather also once a minute: a source that has come back is used again after a while (weather-state.js). */
  _wxInfo(h) { const X = this._wxM, e = this._m.weather.entity; return X ? this._chg.keep("weather", [X, e, Math.floor(Date.now() / 6e4)], WEATHER, () => X.info(h, e)) : X; }
  _climate(h) { const rooms = this._every() || undefined, own = this._m.image.climate; return this._chg.keep("climate", [rooms, own], CLIMATES, () => climateText(h, rooms, own, this._chg.states === h.states ? this._chg.order : undefined)); }   // a room of the picture, or the one that is chosen
  _drawPlan(L) {
    const sr = this.shadowRoot, b = sr.querySelector(".bild"); if (!b) return;
    b.style.setProperty("--pa", L.aspekt);
    const focus = fok(sr), svg = b.querySelector("svg"), i = 0.003, fixed = ASPECT[this._m.image.aspect], fits = this._m.image.aspect === "fill" || !!fixed;
    b.classList.toggle("fits", fits); b.style.aspectRatio = fixed || "";
    if (fits) {   // the frame has a size of its own: the whole plan goes inside it
      this._overlay(L);
      const f = this._best(b, () => L.room.flatMap((r) => ((r.pp || []).length ? r.pp : (r.st || []).map((q) => [[q[0], q[1]], [q[2], q[3]]]))), L.aspekt, L) || frame(L.aspekt, b.clientWidth / (b.clientHeight || 1), "contain");
      svg.style.cssText = placed(f);
    } else svg.style.cssText = "";
    const shrink = (q) => { const cx = q.reduce((a, b) => a + b[0], 0) / q.length, cz = q.reduce((a, b) => a + b[1], 0) / q.length;
      return q.map(([x, z]) => { const d = Math.hypot(cx - x, cz - z) || 1; return `${x + ((cx - x) / d) * i * 1.4},${z + ((cz - z) / d) * i * 1.4}`; }).join(" "); };
    svg.innerHTML = L.room.flatMap((r) => ((r.pp || []).length ? r.pp.map(shrink) : (r.st || []).map((q) => `${q[0] + i},${q[1] + i} ${q[2] - i},${q[1] + i} ${q[2] - i},${q[3] - i} ${q[0] + i},${q[3] - i}`)).map((pts, n) => `<polygon class="${r.turnedOn ? "pa" : ""}${this._sheet && this._sheet.id === r.id ? " val" : ""}"${this._sheet && this._sheet.id === r.id ? ' aria-current="true"' : ""}${r.turnedOn ? ` style="fill-opacity:${(0.6 * strengthOf(r.level || 100)).toFixed(2)}"` : ""} points="${pts}" role="button" ${this._does(r)} tabindex="0" data-g="3d" data-e="${esc(r.e)}" data-r="${esc(r.id)}" data-f="r-${esc(r.id)}${n}" aria-label="${esc(this._aria(r))}"></polygon>`)).join("");
    this._tags(b);
    back(svg, focus);
    this._overlay(L); this._layValues(b);
    const k = sr.querySelector(".kalla"); const H = this._h; if (k) k.textContent = (this._old && ((H || {}).user || {}).is_admin ? t(H, "The picture is older than the model – showing the plan. Update it in the 3D card's Settings → Screen. ") : "") + t(H, this.guess ? "The rooms are drawn from your areas in Home Assistant, not to scale. " : "The plan is drawn from the house model. ") + t(H, LJ);
  }

  /** Is the picture there, and loaded? Not every home has one with snow, and the plan got its own later than the house: the one that is shown stays until the other is ready, and stays when there is none. */
  _there(f) {
    const l = (this._loaded ||= new Map()), key = this._base(f); if (l.has(key)) return l.get(key);
    l.set(key, false); if (!hasPicture(this._sdNow, f)) return false;
    const i = new Image(); i.onload = () => { l.set(key, true); this._sig = ""; this._draw(); }; i.sizes = this._sizes(); i.srcset = this._sources(f); i.src = this._base(f + "-960.webp"); return false;
  }

  _drawImage(L) {
    this.toggleAttribute("data-guess", this.guess);
    if (this._plan) { this._L = L; return this._drawPlan(L); }
    const sr = this.shadowRoot, b = sr.querySelector(".bild"); if (!b || b.classList.contains("utan")) return;
    const base = this._base, set = (f) => this._sources(f), g = b.querySelector("img.grund");
    const P = this._px, nm = VY.file(P, MODE_FILE[L.mode || (L.evening ? "evening" : "day")], this._view), fb = P + (L.evening ? "-kvall-av" : "-dag"), fl = this._fail || new Set(), f = [this._snow && (L.mode === "day" || L.mode === "dusk" || L.mode === "night") && this._there(nm + "-sno") ? nm + "-sno" : null, nm, fb].find((x) => x && ((!fl.has(x) && hasPicture(this._sdNow, x)) || x === fb));
    this._lastPic = fb; const mi = this._m.image, fill = mi.aspect === "fill" && b.clientHeight > 40, fixed = ASPECT[mi.aspect]; b.style.aspectRatio = mi.aspect === "fill" ? "" : fixed || this._fa;
    let round; const ab = fixed || (fill ? b.clientWidth / b.clientHeight : this._fa), fr = framed(L, this._fa, ab, mi.fit, this._ins(b, L), (round = this._round(L)) || fill || fixed ? this._best(b, () => (round ? indoors(L.room) : L.room).map(polyOf), this._fa, L) : null); L = fr.L; this._L = L;
    const rect = placed(fr.f); this._across = fr.f.w;
    const ly = (() => { try { return localStorage.getItem("sg_ljuslage") || "tydligt"; } catch (e) { return "tydligt"; } })();
    const lift = L.mode === "night" || L.mode === "evening" || (!L.mode && L.evening) ? { tydligt: "none", extra: "brightness(1.25) saturate(0.9)", verkligt: "brightness(0.72)" }[ly] || "none" : "none"; if (this.style.getPropertyValue("--sg-lyft") !== lift) this.style.setProperty("--sg-lyft", lift);
    const pl = this._view === "plan" && this._plan2; const pk = b.querySelector(".prick"); if (pl) this._skLayer(b, L, this._outsideIn(fr.f)); else if (pk && this._h && !mi.hide.includes("lamp_dots")) pieces(pk, dotList(this._h, [...L.room, ...this._outsideIn(fr.f)]));
    b.classList.add("rum2"); this._zApply(); const lj = b.querySelector(".ljus"), at = (el, more = "") => { if (el._at !== rect + more) { el._at = rect + more; el.style.cssText = rect + more; } }; const nr = b.querySelector(".near"); if (g) { const soft = this.hasAttribute("soft") ? edgeFade(fr.f, roomsBox(L)) : ""; at(g, soft); if (nr) at(nr, soft); edgeColours(b, g, fr.f, lift); } if (lj) at(lj, L.evening ? edgeFade(fr.f, roomsBox(L)) + (f.endsWith("-natt-sno") ? ";mix-blend-mode:lighten" : "") : "");   /* the lit picture has darker ground than the snow at night: without this each lamp outside got a dark ring */ const cl = b.querySelector(".car"); if (cl) at(cl);
    if (this.live) { const s = this._view === "section" && this._c.plot !== "including" && this._land ? (this._alt && this._wantPortrait() ? this._alt : this._land) : null; this.live.place(b, rect + (this.hasAttribute("soft") ? edgeFade(fr.f, roomsBox(L)) : ""), s && s.from && s.from.camera ? s.from : null, this._fa); }
    if (g && g.dataset.f !== f) { g.dataset.f = f; g.sizes = this._sizes(); g.srcset = set(f); g.src = base(f + "-960.webp"); if (f !== fb) g.addEventListener("error", () => { (this._fail ||= new Set()).add(f); this._sig = ""; this._draw(); }, { once: true }); }
    const seen = L.room.map(inPicture), out = outsideLayers(this._h, this._outside, (m) => esc(base(m))), bare = this._noDots(), edge = litEdge(pl && !bare ? seen.filter((r) => !hasLitDot(this._h, r)) : seen, bare ? outsideSpots(this._h, this._outside) : []);   // in the plan the dot of the lamp says it, and a line only round a room without such a dot
    const masks = outsideMasks(this._h, this._outside).map(([m, o]) => [base(m), +o]), lit = L.evening ? seen.filter((r) => r.turnedOn).map((r) => { const parts = []; return { r, parts, css: maskCss(this._h, r, this._fa, esc(base(r.mask)), false, parts) }; }) : [], one = L.evening ? this._oneLight([...lit.map(({ r, parts }) => [base(r.mask), strengthOf(r.level || 100), ...(parts.length ? [parts] : [])]), ...masks]) : null, glow = L.evening ? null : this._oneLight(masks, "glow");
    const lit2 = P + "-kvall-pa"; this._shown = { f, lit: lit2, at: fr.f }; if (nr) pieces(nr, this._near ? [["n", `<span>${this._near.of(f)}</span>`]] : []);
    // one layer with one mask, also when the sharp pieces lie on the picture: two of them would shine twice. A home that has pieces keeps the same element before, during and after: with a new one the mask is read again, and the lamps went out for a moment
    const layer = (k, x, css) => { const more = this._near ? this._near.of(x) : "", img = (st) => `<img${st} alt="" decoding="${this._dec()}" src="${base(x + "-960.webp")}" srcset="${set(x)}" sizes="${this._sizes()}">`; return [k, this._parts ? `<div class="lj" style="${css}">${img("")}${more}</div>` : img(` class="lj" style="${css}"`)]; };
    const lamps = (k, o, css) => layer(k, lit2, `opacity:${o};${css}`);
    if (lj) pieces(lj, (!L.evening ? dayLayers(this._h, seen, this._fa, (which, css) => layer("", which === "lit" ? lit2 : f, css)[1], (r) => esc(base(r.mask)), f.endsWith("-sno"), glow === null ? out : glow ? [["glow", 1, glow]] : [], (l) => this._oneLight(l.map(([m, ...x]) => [base(m), ...x]), "day")) : leastLight(seen, this._fa, (css) => layer("", lit2, css)[1]).concat((one === null ? lit : []).map(({ r, css }) => lamps(r.id, strengthOf(r.level || 100).toFixed(2), css)), one === null ? out.map((x) => lamps(...x)) : one ? [lamps("one", 1, one)] : [])).concat(edge ? [["edge", edge]] : []));
    if (cl) pieces(cl, carLayers(this._h ? carAt(this._h, mi.hide.includes("car") ? (this._cars || []).filter((c) => c.thing) : this._cars, this._c) : null, P, L, (x) => hasPicture(this._sdNow, x), (r) => maskCss(this._h, inPicture(r), this._fa, null)).map(([k, x, o, css]) => [k, `<img class="lj" alt="" decoding="${this._dec()}" src="${base(x + "-960.webp")}" srcset="${set(x)}" sizes="${this._sizes()}" style="opacity:${o};${css}">`]));
    if (this._z && (this._z.s > 1 || this._near)) this._closer();
    this._tags(b);
    const tv = b.querySelector(".tvl"); if (tv) pieces(tv, tvLights(L.room));
    const ak = b.querySelector(".aktiv"); if (ak) write(ak, L.room.filter((r) => r.active && r.surface).map((r) => `<i style="left:${(r.middle[0] * 100).toFixed(2)}%;top:${(r.middle[1] * 100).toFixed(2)}%"></i>`).join(""));
    const focus = fok(sr);
    const svg = b.querySelector("svg");
    // Tiny rooms have no interactive polygon. Keep their full names on the group.
    const small = L.room.filter((r) => !r.surface).map((r) => r.nameLabel);
    svg.setAttribute("aria-label", [t(this._h, "Rooms in the house"), ...small].join(", "));
    shapes(svg, L.room.filter((r) => r.surface), (r) => `<polygon${this._valt(r)} points="${zone(r)}" role="button" ${this._does(r)} tabindex="0" data-g="3d" data-e="${esc(r.e)}" data-r="${esc(r.id)}" data-f="r-${esc(r.id)}" aria-label="${esc(this._aria(r))}"></polygon>`);
    back(svg, focus);
    this._overlay(L);
    const k = sr.querySelector(".kalla"); const H = this._h; if (k) k.textContent = L.evening ? t(H, KV) + t(H, LJ)
      : t(H, "The picture is a daytime render of the 3D model. ") + t(H, "Status comes straight from Home Assistant – tap a room to see it in 3D.");
  }

  _dayTag() { return this._L && !this._L.evening && this._h ? " · " + t(this._h, "on") : ""; }
  /** _under: the card lies under the 3D card as the floor of its plan (plan-floor.js), which says how the picture is held and where in the frame it lies. */
  _wantPortrait(soon = false) {
    if (this._under) return this._under.portrait;   // soon: before the card has been drawn there is only the screen to go by
    if (soon && !(this.shadowRoot && this.shadowRoot.querySelector(".sk"))) return matchMedia("(orientation: portrait)").matches && innerWidth < 600;
    const sk = this.shadowRoot.querySelector(".sk"), w = sk ? sk.clientWidth : 0, hh = sk ? sk.clientHeight : 0;
    return this._m.image.aspect === "fill" && hh > 0 ? hh > w : matchMedia("(orientation: portrait)").matches && w > 0 && w < 600;
  }
  /** The pictures that are shown. Focus and Neon have an evening of their own, all day: what is lit is what they show. A home that has not been drawn with them yet shows the ordinary ones. */
  get _px() { return lookStem(this._p, this._looks, pictureLooks(this)); }
  _pickOrient() {
    if (!this._land) return;
    if (this._land.url && this._altP !== this._land.url && this._wantPortrait()) { const u = this._altP = this._land.url, base = this._base; loadRoom(u).then((q) => { if (q && this._base === base) { this._alt = { widths: (q.image || {}).widths, looks: q.looks, room: roomsOf(q), outside: q.outside, cars: q.cars, close: q.close, fa: (q.image || {}).width / (q.image || {}).height || 0.6, p: this._land.p + "-portrait", north: q.compassDegrees, from: { camera: q.camera, view: q.view } }; this._about(); } }); }
    const s = this._alt && this._wantPortrait() ? this._alt : this._land;
    if (this._room !== s.room) { this._room = s.room; this._outside = s.outside; this._cars = s.cars; this._parts = s.close; this._looks = s.looks; this._widths = s.widths; this._fa = s.fa; this._p = s.p; }
  }
  /** The whole light of the evening as one layer: the rooms and the lamps outside. list: [[mask, strength, parts]]. While a new one is made the light stays as it was. null: draw them one by one. what: which light, by day the rooms and the lamps outside are two. */
  _oneLight(list, what = "evening") {
    if (list.length < 2) return null; const x = join(list, (this._joined ||= () => { this._sig = ""; this._draw(); })), all = (this._oneWas ||= {}), was = all[what]; if (x?.failed) return null;
    if (x) all[what] = { p: this._p, url: x.url }; const url = x ? x.url : was?.p === this._p ? was.url : ""; return url ? `-webkit-mask-image:url('${url}');mask-image:url('${url}')` : "";
  }
  _outsideIn(f) { return outsideDots(this._outside).map((r) => ({ ...r, nameLabel: t(this._h, r.nameLabel), lamps: r.lamps.map((l) => ({ ...l, xy: [f.ox + l.xy[0] * f.w, f.oy + l.xy[1] * f.h] })) })); }
  _skLayer(b, L, outside) {
    const el = b.querySelector(".skpl"); if (!el || !this._h) return;
    if (!el._bound) { el._bound = 1; el.style.pointerEvents = "none"; VY.bindPlan(el, { toggle: (e) => this._lampAct(e), room: (id) => id !== OUTSIDE && this._open({ id }), cam: () => {} }); }
    const html = VY.layer(this._h, L, b, this._z ? this._z.s : 1, ...VY.northOf(this._land, this._alt, /portrait/.test(this._p), !this._sdNow && this._pj), outside, { ...this._under, temps: this._temps() && !this._hm && this._visa() !== "none", dots: !this._noDots(), bulbs: this._hm === "lights" && zoomedIn(this._z) ? bulbSize(this._z.s) : 0, signs: !this._hm && !this._m.image.hide.includes("room_signs") }); if (el._h !== html) { morph(el, html); el._h = html; }
  }
  _zb() { return this._z ? Math.floor(Math.min(4, this._z.s) * 2) / 2 : 1; }
  _valt(r) { return this._sheet && this._sheet.id === r.id ? ' class="val" aria-current="true"' : ""; }
  _round(L) { return /-portrait/.test(this._p) && hasRound(indoors(L.room).map(polyOf)); }   // the lamps in the garden may leave the frame, the rooms may not
  _best(b, rooms, ai, L) {
    if (this._under) return this._under.f;
    const W = b.clientWidth, H = b.clientHeight; if (!W || !H) return null;
    if (this._z && this._z.s > 1 && this._bestF) return this._bestF;   // zoomed: keep the placement the zoom started from
    const taken = () => { const B = b.getBoundingClientRect(); return [...b.querySelectorAll(".oppna,.vy,.zk,.sk-ov .pl:not(.tom)")].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height).map((r) => [r.left - B.left, r.top - B.top, r.right - B.left, r.bottom - B.top].map(Math.round)); };
    const key = () => JSON.stringify([this._view, this._p, ai, L.room.length, W, H, taken()]);
    if (key() === this._bestK) return this._bestF;
    const only = this.shadowRoot.querySelector(".sk").dataset.l === "image_only", put = (n) => { if (n) b.dataset.a = n; else delete b.dataset.a; this._overlay(L); };
    b.style.setProperty("--ow", `${(b.querySelector(".oppna") || {}).offsetWidth || 0}px`);
    const all = rooms(); let best = null;   // where buttons and texts lie: the way that gives the largest house wins
    for (const n of only ? ARRANGE : [""]) { put(n); const f = fitRooms(all, ai, W, H, taken()); if (f && (!best || f.h > best.f.h * 1.03)) best = { n, f }; }
    put(best ? best.n : ""); this._bestK = key(); return (this._bestF = best && best.f);
  }
  _ins(b, L) {
    this._overlay(L); const H = b.clientHeight, top = b.querySelector(".sk-ov.top"), bot = b.querySelector(".sk-ov.bot"); if (!H) return [0, 0];
    const mt = top && top.offsetHeight ? top.offsetTop + top.offsetHeight + 6 : 0, mb = bot && bot.offsetHeight ? H - bot.offsetTop + 6 : 0;
    return [Math.min(0.25, mt / H), Math.min(0.25, mb / H)];
  }
  _overlay(L) {
    const sr = this.shadowRoot, h = this._h, b = sr.querySelector(".bild"); if (!b || !h) return;
    const n = lampCounts(h, this._every(L)).on, lk = b.querySelector("button.lk");
    if (lk) { lk.classList.toggle("pa", n > 0); lk.querySelector("b").textContent = n; lk.setAttribute("aria-label", lampLabel(h, n)); }
    const w = this._wxInfo(h), X = this._wxM;
    const wx = w && this._m.image.chip ? `${w.temp === null ? "" : `${Math.round(w.temp)} ${tempUnit(h)} · `}${X.condition(h, w.cond)}` : "";
    const top = b.querySelector(".sk-ov.top"), bot = b.querySelector(".sk-ov.bot"), side = b.dataset.a, low = (this._left || "") + bottomRow(h, this._climate(h), wx), pill = this._chg.keep("event pill", [Math.floor(Date.now() / 6e4)], EVENTS, () => eventPill(h)), th = topRow(h, this._home, pill) + (side ? low : ""), bh = side ? "" : low;
    if (top && top._h !== th) { top._h = th; morph(top, th); } if (bot && bot._h !== bh) { bot._h = bh; morph(bot, bh); }
  }
  _receipt(t, error = false, undo = null) {
    if (this._roomNow()) { this._sheet.msg = t; this._sheet.bad = error; this._sig = ""; clearTimeout(this._msgT); const s = this._sheet; if (t && !error) this._msgT = setTimeout(() => { s.msg = ""; this._sig = ""; this._draw(); }, REPLY_MS); this._draw(); }
    const k = this.shadowRoot.querySelector(".kvitto"); if (!k) return;
    k.textContent = t; k.classList.toggle("fel", error);
    if (undo) k.insertAdjacentHTML("beforeend", `<button class="angra" type="button">${esc(undo)}</button>`);
    clearTimeout(this._kvT); this._undo = undo ? this._undo : null;
    if (t && !error) this._kvT = setTimeout(() => { k.textContent = ""; this._undo = null; }, REPLY_MS);
  }

  /** What the picture is used for just now (house-mode.js): "", "lights", "machines" or "clean", and then cleaning says which rooms are chosen. Set by the page that shows the card, and never saved. */
  get houseMode() { return this._hm || ""; }
  set houseMode(v) { const m = HOUSE_MODES.includes(v) ? v : ""; if (m === this.houseMode) return; this._hm = m; this._modeOn(); this._sig = ""; if (this._h) this._draw(); }
  /** What needs somebody and in which room (marksIn of house-mode.js): shown there as long as the picture is used as always. Set by the page that shows the card. */
  set marks(l) { const k = JSON.stringify(l || []); if (k === (this._marksKey || "[]")) return; this._marksKey = k; this._marks = new Map(l || []); this._sig = ""; if (this._h) this._draw(); }
  _markSigns(b, L) { if (this._marks && this._marks.size) modeSigns(b, "marks", L.room, this._h, true, this._marks); }
  _modeOn() { const sk = this.shadowRoot && this.shadowRoot.querySelector(".sk"); if (sk) { if (this._hm) sk.dataset.mode = this._hm; else delete sk.dataset.mode; } }
  _aria(r) { const l = this._hm ? modeAria(this._h, this._hm, this._L ? this._L.room : [r], r, this.cleaning) : markAria(this._marks && this._marks.get(r.id)); return l ? [roomAria(this._h, r, this._hm === "lights"), l].join(", ") : roomAria(this._h, r); }
  /** What a press on the room does, for a screen reader: the lamps on or off, chosen or not, or its sheet. */
  _does(r) { const on = this._hm && this.pressRoom ? pressed(this._h, this._hm, r, this.cleaning) : null; return on !== null ? `aria-pressed="${on}"` : 'aria-haspopup="dialog"'; }
  /** The lamps have no dots of their own in a mode, except when one has zoomed in to them. */
  _noDots() { return this._m.image.hide.includes("lamp_dots") || (!!this._hm && !zoomedIn(this._z)); }
  _visa() {
    if (this._hm) return this._hm;
    const im = this._m && this._m.image, hide = im ? im.hide : [];
    if (hide.includes("room_signs")) return "none";
    if (hide.includes("names_button")) return im.names || this._plan ? "name" : this._temps() ? "temp" : "none";   // nothing to switch with: the settings decide, and a plan of boxes without names says nothing
    try { const v = localStorage.getItem("sg_snabb_namn"); if (v === "name" || v === "temp" || v === "none") return v === "temp" && !this._temps() ? "name" : v; if (v === "1" || v === "0") return v === "1" ? "name" : "none"; } catch (e) {   }
    const sk = this.shadowRoot && this.shadowRoot.querySelector(".sk");
    return this._temps() && sk && sk.dataset.l === "image_only" ? "temp" : this._m && this._m.image.names ? "name" : "none";
  }
  _temps() { return !(this._m && this._m.image.hide.includes("temperatures")) && !!(this._L && hasTemps(this._L.room)); }
  /** Somebody has pressed the eye until nothing is shown: then the zoomed picture stays empty too. */
  _wantsNothing() { const hide = this._m.image.hide; if (hide.includes("room_signs")) return true; if (hide.includes("names_button")) return false; try { return ["none", "0"].includes(localStorage.getItem("sg_snabb_namn")); } catch (e) { return false; } }
  _namesOn() { return this._visa() === "name"; }
  // The signs on the rooms are measured against each other, which is slow: only when something they are made of, or lie beside, is different.
  // While a finger drags the zoomed picture they only follow it, and are measured once it rests: a tablet has no time for that in every step.
  _drawingSigns(b, L, mode, temps) {
    const svg = b.querySelector("svg"), B = b.getBoundingClientRect(), S = svg?.getBoundingClientRect();
    if (!S?.width || !B.width || !B.height) return;
    let overlay = b.querySelector(".drawn-signs");
    if (!overlay) {
      overlay = document.createElement("span"); overlay.className = "skpl drawn-signs";
      overlay.setAttribute("aria-hidden", "true"); overlay.style.transform = "none"; b.append(overlay);
    }
    const room = L.room.map((r) => {
      const n = r.st.reduce((best, q, i) => (q[2] - q[0]) * (q[3] - q[1]) > (r.st[best][2] - r.st[best][0]) * (r.st[best][3] - r.st[best][1]) ? i : best, 0);
      const [x, y, a, d] = r.st[n], shape = r.pp?.[n] || [[x, y], [a, y], [a, d], [x, d]];
      const poly = shape.map(([u, v]) => [(S.left - B.left + u * S.width) / B.width, (S.top - B.top + v * S.height) / B.height].join(",")).join(" ");
      return { ...r, poly };
    });
    const html = mode === "none" || this._hm ? "" : VY.layer(this._h, { room }, b, 1, null, "landscape", [], { temps, dots: false, compass: false });
    if (overlay._h !== html) overlay.innerHTML = overlay._h = html;
  }
  _tags(b, rest = false) {
    const L = this._L, md = this._visa(); if (!L || this._under) return; const near = zoomedIn(this._z) && !this._wantsNothing(), temps = !this._m.image.hide.includes("temperatures"), told = (l) => (temps ? l : l.map((r) => ({ ...r, temp: null })));
    const z = this._z || {}, key = JSON.stringify([md, modeKey(this._h, this._hm, L.room, this.cleaning), this._marksKey, this._long, Math.floor(Date.now() / 6e4), b.clientWidth, b.clientHeight, z.s, b.dataset.a, ...[".sk-ov.top", ".sk-ov.bot", ".skpl"].map((q) => (b.querySelector(q) || {})._h), md === "name" ? this._dayTag() : "", near, L.room.map((r) => [...(md === "temp" || near ? [r.temp, r.box] : []), ...(near ? [r.open, (r.tv || []).map((v) => v.on)] : []), ...(md === "name" ? [r.nameLabel, r.turnedOn, r.middle] : [])]), ...(this._m.image.also.length ? [this._chg.mark(this._vals), !!this._pj] : [])]);
    const at = b._tagsAt, moved = at && (at.x !== z.x || at.y !== z.y), shift = (x, y) => { b.style.setProperty("--tx", `${x}px`); b.style.setProperty("--ty", `${y}px`); };
    if (b._tagsOf === key && moved && !rest) { shift(z.x - at.x, z.y - at.y); clearTimeout(this._tagT); this._tagT = setTimeout(() => this._tags(b, true), REST_MS); return; }
    if (b._tagsOf === key && !moved && b.querySelector("img.grund")) return; b._tagsOf = key; b._tagsAt = { x: z.x, y: z.y }; if (moved) shift(0, 0);
    if (this._hm) {
      b.querySelectorAll(".nm,.tb").forEach((x) => x.remove()); if (this._plan) this._drawingSigns(b, L, md, false);
      modeSigns(b, md, L.room, this._h, zoomedIn(this._z), this.cleaning); if (md === "machines" || md === "clean") { if (this._vmX) this._vmX.clear(b); } else this._layValues(b); return;
    }
    clearSigns(b);
    if (this._plan || (this._view === "plan" && this._plan2)) {
      // No independent badges on a plan: a hidden sign must not turn into bare degrees.
      b.querySelectorAll(".nm,.tb").forEach((x) => x.remove());
      if (this._plan) this._drawingSigns(b, L, md, temps);
      if (near) tempTags(b, L.room.map((r) => ({ ...r, temp: null, box: r.box || (r.sb && [r.middle[0] - r.sb[0] / 2, r.middle[1] - r.sb[1] / 2, r.middle[0] + r.sb[0] / 2, r.middle[1] + r.sb[1] / 2]) })), this._h);
      this._markSigns(b, L); this._layValues(b); return;
    }
    if (md === "name") nameTag(b, L.room, 0, this._dayTag(), zoomedIn(this._z)); else b.querySelectorAll(".nm").forEach((x) => x.remove());
    if (near) tempTags(b, told(L.room), this._h); else if (md === "temp") tempTags(b, L.room); else b.querySelectorAll(".tb").forEach((x) => x.remove());
    this._markSigns(b, L); this._layValues(b);
  }
  // Values where the things stand in the plan (quick-values.js), only for a card that has chosen them: nothing is fetched or read for the others.
  _values(h, C) {
    const also = this._m.image.also; if (!also.length || !(this._plan || (this._room && this._view === "plan"))) return null;
    if (!this._vm) { this._vmP ||= import("./quick-values.js").then((X) => { this._vmX = X; this._vm = new X.PlanValues(() => this._about(), () => { if (this._sheet && this._sheet.value) this._drawSheet(this._h); }); this._about(); }).catch((e) => { this._vmP = null; console.error("windowlit: quick-values.js", e); }); return null; }
    this._vm.ask(h); return C.keep("values", [also, this._vm.turn, Math.floor(Date.now() / 6e4)], this._vm.reads, () => this._vm.signs(h, also));
  }
  _layValues(b) {
    const X = this._vmX, L = this._L; if (!X || !L) return; const drawn = this._vm.P && this._vm.P.drawing;
    this._vm.lay(this.shadowRoot, b, this._vals, this._plan ? X.boxFit(this._plan.box) : X.planFit((this._pj || drawn || {}).groups, L.room), this._m.image.effects !== "full");
  }
  _valuesTold(h) { const b = this.shadowRoot.querySelector(".bild"); if (this._sheet && this._sheet.value) this._drawSheet(h); if (b && this._L) this._tags(b); }
  _sizes() {
    // Beside the buttons the picture has a bit more than half of the card. Alone, as on Home, it has all of it: with half, a phone took the small file and drew it twice as large (HEM-BILDSKARPA)
    const z = this._z && this._z.s > 1 ? Math.ceil(this._z.s * 2) / 2 : 1;
    return `${Math.min(innerWidth < 700 ? 1100 : 1e5, Math.round(Math.max(320, (this._width || 640) * (/^(below|image_only)$/.test(this._m?.layout) ? 1 : 0.56) * Math.max(1, this._across || 1)) * z))}px`;
  }
  _sources(f) { return imageSources(this._base, f, this._widths, screenLimit() === "low" || oldApple() ? 1280 : Infinity); }
  /** How a picture is read. Once somebody has zoomed a larger file takes the place of the one that is seen, and then the browser must not show an empty picture while it reads it. */
  _dec() { return this._sharp || (this._z && this._z.s > 1) ? (this._sharp = "sync") : "async"; }
  _zApply() {
    const b = this.shadowRoot && this.shadowRoot.querySelector(".bild"), z = this._z; if (!b || !z) return;
    const W = b.clientWidth, H = b.clientHeight; z.s = Math.min(4, Math.max(1, z.s)); z.x = Math.min(0, Math.max(W - W * z.s, z.x)); z.y = Math.min(0, Math.max(H - H * z.s, z.y));
    const zt = z.s === 1 ? "none" : `translate(${z.x}px,${z.y}px) scale(${z.s})`; if (b.style.getPropertyValue("--zt") !== zt) b.style.setProperty("--zt", zt); b.classList.toggle("zoom", z.s > 1); applyZoom(b, z.s);
    if (this._zb() !== this._zbL) { this._zbL = this._zb(); clearTimeout(this._zbT); this._zbT = setTimeout(() => { this._sig = ""; this._draw(); }, 0); }
    const sz = this._sizes(); b.querySelectorAll("img.grund,img.lj,.lj>img[srcset]").forEach((i) => { if (i.sizes !== sz) { i.decoding = "sync"; i.sizes = sz; } });
    if (z.s > 1 || this._near) this._closer();
    const ut = b.querySelector("[data-zoom='-1']"); block(ut, z.s === 1);
    const nb = b.querySelector("[data-names]"), md = this._visa(); if (nb) { nb.setAttribute("aria-pressed", String(md !== "none")); const lb = modeLabel(this._h, md); if (nb.title !== lb) { nb.title = lb; nb.setAttribute("aria-label", lb); nb.innerHTML = icon(modeIcon(md)); } }
    this._tags(b);
  }
  /** Somebody looks closely: the picture gets sharp where it is seen, once the fingers have rested (quick-close.js). A home whose pictures have no pieces, or a screen with little memory, shows the ordinary picture. */
  _closer() {
    if (!this._parts && !this._near) return; clearTimeout(this._nearT); this._nearT = setTimeout(async () => {
      if (!this._near) { if (this._z.s < 1.5) return; const M = await import("./quick-close.js").catch(() => null); if (!M || this._near || !this.isConnected) return;
        this._near = new M.Close(() => { const b = this.shadowRoot.querySelector(".bild"), v = this._shown; return v && b && !this._plan && this.isConnected ? { close: this._parts, stems: this._lit() ? [v.f, v.lit] : [v.f], frame: v.at, zoom: this._z, W: b.clientWidth, H: b.clientHeight, aspect: this._fa, busy: b._fingers > 0, address: (n) => (this._sdNow ? this._sdNow.piece?.(n) : this._base(n)) } : null; }, () => { this._sig = ""; this._draw(); }); }
      this._near.look();
    }, 250);
  }
  _lit() { return !!this.shadowRoot.querySelector(".ljus:not(.car) .lj:not(.amber,.edge)"); }
  _zoomBy(f, cx, cy) { const z = this._z, s = Math.min(4, Math.max(1, z.s * f)); this._z = { s, x: cx - (cx - z.x) * (s / z.s), y: cy - (cy - z.y) * (s / z.s) }; this._zApply(); }
  _zoomInit() {
    holdRoom(this.shadowRoot, { on: () => !!this._hm && !this.sheetOpen, moved: () => this._moved, open: (id) => { this._noTap(); this._open({ id }); } });
    const room = (id) => this._L && this._L.room.find((r) => r.id === id);
    dragRoom(this.shadowRoot, { on: () => this._hm === "lights" && !!this.dimRoom && !this.sheetOpen && !(this._z && this._z.s > 1), from: (id) => { const r = room(id), d = r && roomDim(this._h, r.lights); return d ? d.pct : null; },
      show: (id, pct, at) => { this._noTap(); const b = this.shadowRoot.querySelector(".bild"), r = room(id); if (b) showDim(b, at, r ? r.nameLabel : "", pct); }, set: (id, pct) => this.dimRoom(id, pct) });
    this._z = { s: 1, x: 0, y: 0 }; const sr = this.shadowRoot, P = new Map(); let st = null; this._moved = false;
    const snap = () => { st = { z: { ...this._z }, p: [...P.values()].map((q) => ({ ...q })) }; };
    sr.addEventListener("pointerdown", (e) => { const b = e.target.closest && e.target.closest(".bild"); if (!b || e.target.closest(".ark")) return; const own = e.target.closest("button"); if (!own) this._tapAgain(e);   // a finger on a lamp or a room sign counts too: a zoomed out home is full of them
      P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 1) this._moved = false; b._fingers = P.size; snap(); });
    // two fingers are ours: once the page has begun to scroll it takes them away
    for (const t of ["touchstart", "touchmove"]) sr.addEventListener(t, (e) => { if (e.touches.length > 1 && e.cancelable && e.target.closest && e.target.closest(".bild") && !e.target.closest(".ark")) e.preventDefault(); }, { passive: false });
    sr.addEventListener("pointermove", (e) => {
      if (!P.has(e.pointerId)) return; const b = sr.querySelector(".bild"); if (!b) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const R = b.getBoundingClientRect(), q = [...P.values()];
      if (q.length === 2 && st.p.length === 2) { const d = (a) => Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, c = (a) => ({ x: (a[0].x + a[1].x) / 2 - R.left, y: (a[0].y + a[1].y) / 2 - R.top });
        const s = st.z.s * d(q) / d(st.p), c0 = c(st.p), c1 = c(q); this._z = { s, x: c1.x - (c0.x - st.z.x) * (s / st.z.s), y: c1.y - (c0.y - st.z.y) * (s / st.z.s) }; this._moved = true; }
      else if (q.length === 1 && st.z.s > 1) { const dx = q[0].x - st.p[0].x, dy = q[0].y - st.p[0].y; if (Math.hypot(dx, dy) > TAP_PX) this._moved = true;   if (!this._moved) return; this._z = { s: st.z.s, x: st.z.x + dx, y: st.z.y + dy }; }
      else return;
      this._noTap(); this._zApply();
    });
    // a pinch on a touchpad comes as the wheel with Ctrl held. Without it the page scrolls, as everywhere else.
    sr.addEventListener("wheel", (e) => {
      const b = e.ctrlKey && e.target.closest && e.target.closest(".bild"); if (!b || e.target.closest(".ark")) return; e.preventDefault();
      const R = b.getBoundingClientRect(), d = Math.max(-25, Math.min(25, e.deltaY * (e.deltaMode ? 16 : 1))); this._noTap(); this._zoomBy(Math.exp(-d / 100), e.clientX - R.left, e.clientY - R.top);
    }, { passive: false });
    const up = (e) => { if (!P.delete(e.pointerId)) return; const b = sr.querySelector(".bild"); if (b) b._fingers = P.size; if (P.size) snap(); else if (this._z.s > 1) this._closer(); };
    sr.addEventListener("pointerup", up); sr.addEventListener("pointercancel", up);
    sr.addEventListener("click", (e) => { if (this._moved) { e.stopPropagation(); e.preventDefault(); this._moved = false; } }, true);
  }
  _ga(url) {
    try { history.pushState(null, "", url); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); }
    catch (e) { location.href = url; }
  }

  _click(ev) {
    if (ev.target.classList && ev.target.classList.contains("ark")) return this._sheetAct("close");
    const nb = ev.target.closest && ev.target.closest("[data-names]"); if (nb) { try { localStorage.setItem("sg_snabb_namn", nextMode(this._visa(), this._temps())); } catch (e) {   } this._zApply(); this._sig = ""; return this._draw(); }
    const vb = ev.target.closest && ev.target.closest("[data-vy]"); if (vb) { VY.remember(vb.dataset.vy); this._noPlan = this._gone = false; this._view = vb.dataset.vy; this._sig = ""; this._plan2 = false; this._photoOk = null; this._land = this._alt = this._altP = null; this._z = { s: 1, x: 0, y: 0 }; this._build(); this._draw(); focusBack(this.shadowRoot.querySelector(`[data-vy="${vb.dataset.vy}"]`)); return; }
    const val = ev.target.closest && ev.target.closest("[data-value]"); if (val) { const x = this._vals && this._vals.list.find((q) => q.key === val.dataset.value); if (x) this._open({ value: { ...x.sheet, key: x.key } }); return; }
    const zb = ev.target.closest && ev.target.closest("[data-zoom]"); if (zb) { if (blocked(zb)) return; const b = this.shadowRoot.querySelector(".bild"); return this._zoomBy(zb.dataset.zoom === "1" ? 1.6 : 1 / 1.6, b.clientWidth / 2, b.clientHeight / 2); }
    const el = ev.target.closest && ev.target.closest("[data-else]"); if (el) return this._open({ id: el.dataset.else });
    const wb = ev.target.closest && ev.target.closest("[data-warn]"); if (wb) return this._warn(wb.dataset.warn);
    const b = ev.target.closest("button,polygon,.bild,input[data-sheet]"); if (!b) return;
    if (b.dataset.sheet !== undefined) return this._sheetAct(b.dataset.sheet, b.dataset);
    if (this._sheet && this._sheet.value) { if (b.dataset.again !== undefined) return this._drawSheet(this._h, true); if (b.dataset.e) { this._sheetAct("close"); return this._more(b.dataset.e); } }
    if ((b.localName === "polygon" && b.dataset.r !== undefined) || b.classList.contains("bild")) return this._tap(ev, b.dataset.r);
    if (b.dataset.g === "3d") {
      const e = b.dataset.e, r = b.dataset.r, v = this._c.view3d;
      return this._ga(`${v}${v.includes("?") ? "&" : "?"}fran=snabb${r ? `&rum=${encodeURIComponent(r)}` : ""}${e ? `&flyg=${encodeURIComponent(e)}` : ""}`);
    }
    if (b.dataset.alloff) return this._allOff();
    if (b.dataset.ok) return this._answer(b.dataset.ok === "1");
    if (b.classList.contains("angra")) { const u = this._undo; this._undo = null; if (u) this._act(u.x, { toggle: true, turnedOn: u.want }, u.n, false, `ac${this._c.actions.indexOf(u.x)}`); return; }
    const x = (b.dataset.z === "sc" ? this._m.scenes.entities : this._c.actions)[Number(b.dataset.i)], h = this._h; if (!x || !h) return;
    const n = x.nameLabel || nameLabel(h, x.entity), l = actionMode(h, x.entity, this._over), d = dom(x.entity), st = h.states[x.entity];
    if (((x.direct && needsConfirm(x, st && st.state, st?.attributes?.device_class)) || x.confirm === true) && !l.dead && !codeOf(h, x)) {   // with a code Home Assistant's own dialog asks
      const act = x.direct ? directService(d, st.state) : "";
      const no = mayNot(h, [x.entity], this._rules()), ask = () => this._ask({ ents: [x.entity], was: st.state, act, x, l, n, f: b.dataset.f, q: act ? t(h, ASKS[act], { n }) : t(h, "{a}? ", { a: t(h, d === "lock" ? "Unlock {n}" : d === "cover" ? "Open {n}" : d === "scene" || d === "script" ? "Run {n}" : "Change {n}", { n }) }) });
      const told = (y) => (y ? this._receipt(t(h, "Could not change {n}: {f}.", { n, f: y }), true) : ask()); return no && no.then ? no.then(told) : told(no);
    }
    this._act(x, l, n, false, b.dataset.f);
  }

  _hits(ev, rid) {
    const L = this._L; if (!L) return [];
    const svg = this.shadowRoot.querySelector(".bild > svg"), S = svg && svg.getBoundingClientRect();
    const first = L.room.find((r) => r.id === rid);
    if (!S || !S.width || ev.clientX === undefined || !(ev.clientX || ev.clientY)) return first ? [first] : [];
    const x = (ev.clientX - S.left) / S.width, y = (ev.clientY - S.top) / S.height, near = (r) => Math.abs(x - r.middle[0]) * S.width <= 22 && Math.abs(y - r.middle[1]) * S.height <= 22;
    const inside = (r) => (zone(r) ? pip(zone(r), x, y) : (r.pp && r.pp.length ? r.pp.some((q) => pip(q.map((p) => p.join(",")).join(" "), x, y)) : r.st.some((q) => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3])));
    const out = L.room.filter((r) => r.id !== "outdoor" && r.id !== "ute" && ((r.surface && inside(r)) || ((r.tight || !r.surface) && near(r)) || r === first));
    return first ? [first, ...out.filter((r) => r !== first)] : out;
  }
  // One tap opens the room and two zoom to it, so a finger or a mouse is given a moment for the second one. The room answers with its pulse at once.
  // A key, or a click made by a program, has no second one (detail 0) and is never kept waiting.
  _tap(ev, rid) {
    const hits = this._hits(ev, rid), was = this._tapped, now = ev.timeStamp; this._noTap();
    if (ev.detail && was && (was.again || now) - was.at < DOUBLE_MS && Math.hypot(ev.clientX - was.x, ev.clientY - was.y) < DOUBLE_PX) return this._zoomRoom(ev, hits);
    if (ev.detail) this._tapped = { at: now, x: ev.clientX, y: ev.clientY };
    if (!hits.length) return; const lit = this._hm && this.pressRoom ? hits.find((r) => pressed(this._h, this._hm, r, this.cleaning) !== null) : null;   // the page that shows the card turns the lamps on and off, with its own Undo, and keeps the rooms to clean
    const poly = ev.target.closest && ev.target.closest("polygon"); if (poly && !matchMedia("(prefers-reduced-motion:reduce)").matches) { poly.classList.add("puls"); setTimeout(() => poly.classList.remove("puls"), 350); }
    const open = () => { this._noTap(); if (lit && this._hm && this.pressRoom && this.pressRoom(lit.id)) return; this._open(hits.length === 1 ? { id: hits[0].id } : { pick: hits.map((r) => r.id) }); };
    if (ev.detail) { this._tapped.open = open; this._tapT = setTimeout(open, DOUBLE_MS); } else open();
  }
  _noTap() { clearTimeout(this._tapT); this._tapped = null; }
  // The finger is down again: the room waits until it is lifted, so it is when the second tap begins that counts.
  _tapAgain(ev) { const w = this._tapped; if (!w || !w.open || w.again || ev.timeStamp - w.at >= DOUBLE_MS) return; w.again = ev.timeStamp; clearTimeout(this._tapT); this._tapT = setTimeout(w.open, DOUBLE_MS); }
  // To the room, or back to the whole home when the room is already what is shown, or when it was not on a room.
  _zoomRoom(ev, hits) {
    const b = this.shadowRoot.querySelector(".bild"), S = b.querySelector("svg").getBoundingClientRect(), B = b.getBoundingClientRect(), z = this._z, whole = { s: 1, x: 0, y: 0 }; if (!S.width || !z) return;
    const far = (r) => Math.hypot(S.left + r.middle[0] * S.width - ev.clientX, S.top + r.middle[1] * S.height - ev.clientY), r = hits.slice().sort((p, q) => far(p) - far(q))[0], to = this._zoomFor(r) || whole;
    this._z = Math.abs(to.s - z.s) < 0.02 && Math.hypot(to.x - z.x, to.y - z.y) < 4 ? whole : to; this._zApply();
  }
  /** The zoom that fills the picture with the room, or null when it is not known where the room is. */
  _zoomFor(r) {
    const b = this.shadowRoot.querySelector(".bild"), svg = b && b.querySelector("svg"), z = this._z; if (!r || !svg || !z) return null; const S = svg.getBoundingClientRect(), B = b.getBoundingClientRect(); if (!S.width) return null;
    const box = (r.box || (r.sb && [r.middle[0] - r.sb[0] / 2, r.middle[1] - r.sb[1] / 2, r.middle[0] + r.sb[0] / 2, r.middle[1] + r.sb[1] / 2]));
    // where the picture lies in the frame before zoom: the drawn plan has a margin round it
    const at = [(S.left - B.left - z.x) / z.s, (S.top - B.top - z.y) / z.s, S.width / z.s, S.height / z.s]; return box ? zoomTo([at[0] + box[0] * at[2], at[1] + box[1] * at[3], at[0] + box[2] * at[2], at[1] + box[3] * at[3]], b.clientWidth, b.clientHeight) : null;
  }
  /** The room that the page has gone to, "" once somebody has zoomed or dragged away from it. */
  get lookingAt() { const l = this._look, z = this._z; return l && z && z.s === l.s && z.x === l.x && z.y === l.y ? l.id : ""; }
  /** To the room with this id, or with "" back to the whole home. false when the room is not in the picture. */
  lookAt(id) {
    const to = id ? this._zoomFor(this._L && this._L.room.find((r) => r.id === id)) : { s: 1, x: 0, y: 0 }; if (!to || !this._z) return false;
    this._z = to; this._zApply(); this._look = id ? { id, ...this._z } : null; return true;
  }
  // The sheet is modal: focus moves into it, Tab stays there, and closing it gives focus back to what opened it. The card redraws itself,
  // so the opener is remembered by what it is and not only as an element.
  _open(sheet) {
    if (sheet.id && this._m.image.sheet === "picture" && this._h) readVacuumMaps(this._h).then((m) => { if (this._sheet === sheet) { sheet.maps = m; this._sig = ""; this._draw(); } });
    const a = this.shadowRoot.activeElement, d = (a && a.dataset) || {};
    if (!this._sheet) this._opener = { el: a, sel: d.f ? `[data-f="${CSS_esc(d.f)}"]` : d.warn ? `[data-warn="${CSS_esc(d.warn)}"]` : "" };
    this._sheet = sheet; this._sig = ""; this._draw(); this._sheetFocus();
  }
  // For a page that lists the rooms beside the picture (the dashboard): the rooms, the picture with every lamp lit or every lamp off, and the room sheet.
  get rooms() { return this._every(); }
  /** Those of the picture and those it does not show. The same list as long as they are the same: the dashboard asks for it often. */
  _every(L = this._L) { if (!L) return null; if (!L.elsewhere) return L.room; const w = this._everyOf; return (w && w.of === L ? w : (this._everyOf = { of: L, list: [...L.room, ...L.elsewhere] })).list; }
  get sheetOpen() { return !!this._sheet || !!this._many; }
  /** "Play in more rooms", the same sheet as in the 3D view and on Home. The room sheet gives way to it. */
  _manyRooms(ent) {
    return import("./play-rooms.js").then((m) => { if (this._many) return; if (this._sheet) this._sheetAct("close"); return m.openFrom(this.shadowRoot, ent, { hass: () => this._h, rules: () => this._rules(), lost: () => !!this._h && this._h.connected === false, no: (text) => this._receipt(text, true), opened: (s) => { this._many = s; }, closed: () => { this._many = null; } }); })
      .catch((err) => { console.error("windowlit quick card:", err); this._more(ent); });
  }
  /** The home has neither pictures nor a drawing: there is nothing to show yet. */
  get empty() { return !!this._noPic && !this._L; }
  /** Nobody has drawn the home: the rooms are a guess out of the areas in Home Assistant. */
  get guess() { return !!(this._plan && this._plan.guess); }
  roomImage(lit) { const f = this._px + (lit ? "-kvall-pa" : "-kvall-av"); return this._room && this._fa && !this._noPic && hasPicture(this._sdNow, f) ? { fa: this._fa, src: this._base(f + "-960.webp") } : null; }
  /** One room as it is lit now, by the same rules as in the picture of the house: { fa, src, lit }. src: the house with every lamp off. lit: { src, css } of the light in this room, or null. */
  roomPicture(id) {
    const off = this.roomImage(false), on = this.roomImage(true), r = off && this.rooms.find((x) => x.id === id), h = this._h; if (!off || !r || !h) return off;
    const lit = (r.lights || []).filter((e) => LAMP_ITEM_ON(h.states[e])); if (!lit.length || !on) return { ...off, lit: null };
    if (!r.mask) return { ...on, lit: null };   // pictures from before the rooms had masks
    return { ...off, lit: { src: on.src, css: `opacity:${strengthOf(roomLevel(h, lit) || 100).toFixed(2)};${maskCss(h, inPicture(r), this._fa, this._base(r.mask))}` } };
  }
  /** from: the element that opened it, which gets focus back. */
  openRoom(id, from) { this._open({ id }); if (from && this._opener) this._opener.el = from; }
  _sheetFocus(sel) { const ark = this.shadowRoot.querySelector(".ark"); if (ark && !ark.hidden) focusBack(sel && ark.querySelector(sel), ark.querySelector("[data-first]"), ark.querySelector("button")); }
  // The room whose new sheet (image.room_sheet: picture) is open, or null
  _roomNow() { const s = this._sheet; return s && s.id && this._m.image.sheet === "picture" && this._L ? this._every().find((x) => x.id === s.id) || null : null; }
  _giveBack() {
    const o = this._opener, sr = this.shadowRoot; this._opener = null; if (!o) return;
    focusBack(o.el, o.sel && sr.querySelector(o.sel), sr.querySelector(".bild .oppna"), sr.querySelector(".bild .lk"));
  }
  _answer(yes) {
    const p = this._pend; this._pend = null; this._sig = ""; this._draw(); if (!p) return;
    this._askedFrom(p); if (!yes) return;
    if (moved(this._h, p)) return this._receipt(t(this._h, "It has changed since the question was asked. Nothing was sent."), true);
    p.go ? p.go() : this._act(p.x, p.l, p.n, true, undefined, p.act);
  }
  _askedFrom(p) { const sr = this.shadowRoot; if (p.sel) focusBack(sr.querySelector(p.sel)); else back(sr, p.f); }
  /** In the open sheet, otherwise under the quick actions. A card that shows neither opens Home Assistant's own dialog: nothing is switched off without an answer. */
  _ask(p) {
    const sr = this.shadowRoot, sh = this._sheet; this._sig = "";
    if (sh) { sh.q = p; this._lbBusy = false; this._draw(); return this._sheetFocus("[data-sheet=qno]"); }
    this._pend = p; this._draw(); if (canFocus(sr.querySelector('[data-f="ok0"]'))) return back(sr, "ok0");
    this._pend = null; this._sig = ""; this._draw(); this._more(p.ents[0]);
  }
  /** Before something is switched off: go() at once, or when the question has been answered with yes. Without the rule only lamps go out. */
  _sureOff(ents, name, from, go) {
    if (!RULE) return loadAsk(this._h).then(() => this._sureOff(ents, name, from, go), () => { const e = ents.find((x) => dom(x) !== "light"); return e ? this._more(e) : go(); });
    const l = RULE.risky(this._h, ents, name); return l.length ? this._ask({ ...RULE.question(this._h, l, name), ...from, go: () => go(true) }) : go();
  }
  /** Every light, and the switches that are lamps in a drawn room. */
  _allOff(sure) { const h = this._h, drawn = new Set(this._L ? this._every().flatMap((r) => r.lights) : []), on = Object.keys(h.states).filter((e) => (dom(e) === "light" || (dom(e) === "switch" && drawn.has(e))) && h.states[e].state === "on");
    if (!sure) return this._sureOff(on, "", { f: "alloff", sel: this._sheet ? "[data-sheet=alloff]" : "" }, () => this._allOff(true)); return this._send(h, serviceOf(on), "turn_off", { entity_id: on }).then(() => this._receipt(t(h, "{n} lights turned off.", { n: on.length }))).catch((err) => this._receipt(t(h, "Could not turn off: {f}.", { f: why(err) }), true)); }
  /** What this screen may do (send.js). hides: set by the dashboard, which knows its own guest mode. */
  _rules() { return { hides: this.hides ? this.hides() : undefined, rooms: this._L ? this._every() : undefined }; }
  _send(h, domain, service, data, target) { return send(h, domain, service, data, target, this._rules()); }
  /** A slider that was drawn where the finger left it, and Home Assistant said no: the lists are drawn from the states again, also when those are as before. */
  _asItIs() { const ark = this.shadowRoot.querySelector(".ark"); if (ark) ark._again = true; this._sig = ""; this._draw(); }
  _more(e) { this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: e } })); }
  _warn(id) {
    const h = this._h, s = id === ALL ? everything(h, this._bl || []) : (this._st || []).find((x) => x.id === id), ents = s ? warnEnts(h, s) : [];
    if (ents.length === 1 && !(s.told || []).length && !(s.hushed || []).length) return this._more(ents[0]); if (ents.length) { this._open({ warn: id }); this.shadowRoot.querySelector(".ark .panel")?.scrollIntoView({ block: "nearest" }); }
  }
  _sheetAct(a, d) {
    const h = this._h, r = this._L && this._every().find((x) => x.id === (this._sheet || {}).id);
    if (a === "close" && this._many) return this._many.close(); if (a === "rooms") return this._manyRooms(d.e);
    if (a === "close") { this._sheet = null; this._lbBusy = false; this._sig = ""; this._draw(); return this._giveBack(); }
    if (this._sheet && this._sheet.q) { const q = this._sheet.q; this._sheet.q = null; this._sig = ""; if (a === "qyes" || a === "qno") { this._draw(); this._sheetFocus(q.sel); if (a === "qyes" && moved(this._h, q)) return this._receipt(t(this._h, "It has changed since the question was asked. Nothing was sent."), true); return a === "qyes" ? q.go() : undefined; } }
    if (a === "more") { if (this._roomNow()) this._sheetAct("close"); return this._more(d.e); }   // the new sheet lies above everything, also above the dialog
    if (a === "grp") { const o = this._sheet.open; o.has(d.r) ? o.delete(d.r) : o.add(d.r); this._sig = ""; return this._draw(); }
    if (a === "hush" || a === "remind") return quietOf(h).set(h, d.e, a === "hush").then(() => { this._sig = ""; this._draw(); this._sheetFocus(`[data-hush="${CSS_esc(d.e)}"]`); })
      .catch((err) => this._receipt(t(h, "Could not change {n}: {f}.", { n: nameLabel(h, d.e), f: why(err) }), true));
    if (a === "alloff") { const n = lampCounts(h, this._every()).on; if (n > 5) { this._sheet.ask = true; this._sig = ""; this._draw(); return this._sheetFocus("[data-sheet=alloffno]"); } return this._allOff(); }
    if (a === "alloffno") { this._sheet.ask = false; this._sig = ""; this._draw(); return this._sheetFocus("[data-sheet=alloff]"); }
    if (a === "alloffyes") { this._sheet.ask = false; this._sig = ""; this._draw(); this._sheetFocus(); return this._allOff(); }
    if (a === "list") return this._open({ list: true, open: new Set(roomRows(h, this._every()).filter((r) => r.on).map((r) => r.id)) });
    if (a === "room" || a === "pick") return this._open({ id: d.r });
    if (a === "unfold") { const o = new Set(this._sheet.unfolded || []); o.has(d.e) ? o.delete(d.e) : o.add(d.e); this._sheet.unfolded = [...o]; this._sig = ""; return this._draw(); }
    if (!r || !h) return;
    const lights = r.lights.filter((e) => canControl(h, e));
    if (a === "lamp" && d.e) return this._lampAct(d.e);
    if (a === "choose") { this._sheet.choose = !this._sheet.choose; this._sig = ""; return this._draw(); }
    if (a === "lv") { const s = this._sheet; return this._lamps(h).set(h, r, d.w, d.v).then(() => { if (this._sheet === s) s.order = null; this._sig = ""; this._draw(); }, (err) => { this._sig = ""; this._draw(); this._receipt(t(h, "Could not save: {f}.", { f: why(err) }), true); }); }
    if (a === "gone") { this._sheet.gone = !this._sheet.gone; this._sig = ""; return this._draw(); }
    if (a === "dimrow" || a === "dot") {
      const s = this._sheet, ids = a === "dot" ? d.ids.split(",") : [d.e], again = a === "dimrow" && s.dim === d.e;
      s.sel = again ? [] : ids; s.dim = again || ids.length > 1 ? null : ids[0]; if (a === "dot") { const U = this._lamps(h).rows(h, r); s.unfolded = [...new Set([...(s.unfolded || []), ...ids.map((e) => RS.foldOf(U, e)).filter(Boolean)])]; } this._sig = ""; this._draw();
      const li = this.shadowRoot.querySelector(`.ark [data-lamp="${CSS_esc(ids[0])}"]`); if (li && a === "dot") { li.scrollIntoView({ block: "nearest" }); focusBack(li.querySelector(".to")); } return;
    }
    if (a === "sw" || a === "svc") { const c = RS.command(h, d.e, d.s); if (!c) return this._receipt(t(h, "Entity unavailable. Check the device or your access in Home Assistant."), true);
      const go = () => this._send(h, c[0], c[1], c[2], c[3]).catch((err) => this._receipt(t(h, "Could not change {n}: {f}.", { n: nameLabel(h, d.e), f: why(err) }), true));
      return c[1] === "turn_off" ? this._sureOff([d.e], "", { sel: `[data-sheet=sw][data-e="${CSS_esc(d.e)}"]` }, go) : go(); }
    if (a === "vac") { const v = RS.facts(h, r, this._sheet.maps).vacuum; if (!v) return; const c = v.start();
      return this._send(h, c.domain, c.service, c.data, c.target).then(() => this._receipt(t(h, "The robot vacuum goes to {n}.", { n: r.nameLabel }))).catch((err) => this._receipt(t(h, "Could not change {n}: {f}.", { n: nameLabel(h, v.entity), f: why(err) }), true)); }
    if (a === "toggle" && !lights.length) return this._receipt(t(h, "No lights available. Check the devices in Home Assistant."), true);
    if (a === "toggle") { const on = lights.some((e) => h.states[e].state === "on"), go = () => { this._send(h, serviceOf(lights), on ? "turn_off" : "turn_on", { entity_id: lights }).catch((err) => this._receipt(t(h, "Could not change {n}: {f}.", { n: r.nameLabel, f: why(err) }), true)); };
      return on ? this._sureOff(lights, "", { sel: "[data-sheet=toggle]" }, go) : go(); }
    if (a === "3d-room" || a === "3d") { const v = this._c.view3d; return this._ga(`${v}${v.includes("?") ? "&" : "?"}fran=snabb${a === "3d-room" ? `&rum=${encodeURIComponent(r.id)}` : ""}`); }
  }
  _lampAct(e, want, brightness, sure) {
    const h = this._h;
    if (!canControl(h, e)) return this._receipt(t(h, "Light unavailable. Check the device or your access in Home Assistant."), true);
    if (brightness != null) return this._send(h, "light", "turn_on", { entity_id: e, brightness_pct: brightness })
      .catch((err) => { this._asItIs(); this._receipt(err?.code === "this_screen" ? t(h, "Could not change {n}: {f}.", { n: nameLabel(h, e), f: why(err) }) : t(h, "Could not dim the light. Check the device or your access in Home Assistant."), true); });
    if (!sure && want !== true && h.states[e].state === "on") return this._sureOff([e], "", { sel: `${this._sheet ? "[data-sheet=lamp]" : ".prick "}[data-e="${CSS_esc(e)}"]` }, (asked) => this._lampAct(e, asked ? false : want, null, true));
    return this._send(h, serviceOf([e]), want === false ? "turn_off" : "toggle", { entity_id: e }).catch((err) => { this._asItIs(); this._receipt(t(h, "Could not change {n}: {f}.", { n: nameLabel(h, e), f: why(err) }), true); });
  }
  /** Which rows the lists of lamps have: followed only once a sheet has been opened. */
  _lamps(h) { if (!this._lampView) { this._lampView = lampViewOf(h); this._lampView.told.add(this._again2 ||= () => { if (!this._sheet) return; this._sig = ""; this._draw(); }); } return this._lampView; }
  _drawSheet(h, again = false) {
    const ark = this.shadowRoot.querySelector(".ark"), sh = this._sheet; if (!ark) return;
    if (this._lbBusy && ark._html) return;
    if (!this._roomNow()) RS.leave(ark);
    if (!sh || !this._L) { ark.hidden = true; ark.innerHTML = ""; ark._html = null; return; }
    const R = this._every();
    const lampAct = { toggle: (e, want) => this._lampAct(e, want), dim: (e, p) => this._lampAct(e, true, p), busy: (v) => { this._lbBusy = v; if (!v) { this._sig = ""; this._draw(); } } };
    if (sh.list) { const pm = {}; ark.querySelectorAll(".gl").forEach((g) => { pm[g.dataset.r] = [...g.querySelectorAll(".lb-t")].map((x) => x.dataset.e); }); ark.hidden = false; ark.setAttribute("aria-label", t(h, "Lights in the house")); this._put(ark, listSheet(h, R, sh.open, (id) => pm[id], sh.ask, [...ark.querySelectorAll(".gl")].map((g) => g.dataset.r), this._lamps(h), new Set(sh.unfolded || []))); bindTiles(ark, () => this._h, lampAct); return; }
    if (sh.warn) { const w = sh.warn === ALL ? everything(h, this._bl || []) : (this._st || []).find((x) => x.id === sh.warn); if (!w || !warnEnts(h, w).length) { this._sheet = null; return this._drawSheet(h); } ark.hidden = false; ark.setAttribute("aria-label", w.text); this._put(ark, warnSheet(h, w)); return; }
    if (sh.pick) { ark.hidden = false; ark._html = null; ark.innerHTML = `<div class="panel"><div class="topp"><h3>${t(h, "Which room?")}</h3><button type="button" data-sheet="close" aria-label="${t(h, "Close")}">${icon("x")}</button></div><div class="knappar">${sh.pick.map((id) => `<button type="button" data-sheet="pick" data-r="${esc(id)}">${esc(R.find((r) => r.id === id).nameLabel)}</button>`).join("")}</div></div>`; return; }
    if (sh.value) { if (!this._vm) return; this._vm.style(this.shadowRoot); ark.hidden = false; ark.setAttribute("aria-label", sh.value.title); this._put(ark, this._vm.html(h, sh.value, again)); this._vm.bind(ark); return; }
    const r = R.find((x) => x.id === sh.id); if (!r) { this._sheet = null; return this._drawSheet(h); }
    if (this._roomNow()) {
      const G = this.shadowRoot.querySelector("img.grund"), lit = this._roomLight(h, r);
      const src = (f, w) => `src="${esc(this._base(f + "-960.webp"))}" srcset="${esc(imageSources(this._base, f))}" sizes="${w}px"`;
      const pic = G && G.src && this._fa && !r.elsewhere ? { fa: this._fa, // the picture that is already on the screen lies underneath: nothing is black while a sharper one is fetched, or if there is none
        img: (css, w) => `<img alt="" src="${esc(G.currentSrc || G.src)}" style="${css}">${G.dataset.f ? `<img alt="" ${src(G.dataset.f, w)} style="${css}">` : ""}`,
        lit: lit && ((css, w) => lit(css, (f) => src(f, w))) } : null;
      const RP = this._c.room_pictures?.[r.id] || this._ownRoom(h, r.id), light = RP && RP.src && !this._noLight?.has(RP.src) ? RP : null;
      const o = RS.sheet(h, r, sh, pic, [innerWidth, innerHeight], { goes3d: this._m.footer.view3d, rooms: R, light, lamps: this._lamps(h) });
      ark.hidden = false; ark.setAttribute("aria-label", r.nameLabel); this._put(ark, o.html); follows(ark); RS.enter(ark, () => { this._sig = ""; this._draw(); }); roomLight(ark, h.states, (src) => { (this._noLight ||= new Set()).add(src); this._sig = ""; this._draw(); }, light && light.list); ark.classList.toggle("bredd", o.wide); RS.bind(ark, lampAct); return;
    }
    const L = r.lights.filter((e) => canControl(h, e)), on = L.filter((e) => h.states[e].state === "on"), g = this.shadowRoot.querySelector("img.grund");
    let crop = "";
    if (r.raw && g && g.src && this._fa) { // as wide as the height of the box needs, by the same rule as the large sheet: a box that is cut lower than its picture would show what lies above the room
      const high = this.shadowRoot.querySelector(".sk").dataset.l === "image_only" ? 110 : Math.min(260, innerHeight * 0.4), { a, css: st } = RS.framed(r.raw, this._fa, Math.min(this.clientWidth || 380, innerWidth) - 32, high), light = this._roomLight(h, r), lit = light ? light(st, (f) => `src="${esc(this._base(f + "-960.webp"))}"`) : "";
      crop = `<div class="utsnitt lyft" style="--a:${a};aspect-ratio:${a}"><img alt="" src="${esc(g.currentSrc || g.src)}" style="${st}">${lit}</div>`; }
    const text = !L.length ? t(h, "No lights") : on.length ? t(h, on.length > 1 ? "On · {a} of {b}" : "On (light)", { a: on.length, b: L.length }) : t(h, "Off (light)");
    ark.hidden = false; ark.setAttribute("aria-label", r.nameLabel);
    const html = `<div class="panel rm"><div class="topp"><h3>${esc(r.nameLabel)}</h3><span>${esc(text)}</span><button type="button" class="stang" data-sheet="close">${icon("x")}${t(h, "Close")}</button></div>${crop}
      <div class="knappar">${L.length ? `<button type="button" class="prim${on.length ? " pa" : ""}" data-sheet="toggle">${icon("lightBulb")}${t(h, on.length ? "Turn the room off" : "Turn the room on")}</button>` : ""}<button type="button" data-sheet="3d-room">${icon("layer")}${t(h, "Open the room in 3D")}</button><button type="button" data-sheet="3d">${icon("home")}${t(h, "Open the house in 3D")}</button></div>
      ${lampTiles(h, L, r.nameLabel, [...ark.querySelectorAll(".lb-t")].map((x) => x.dataset.e), this._lamps(h).rows(h, { ...r, lights: L }), new Set(sh.unfolded || []))}</div>`;
    this._put(ark, html);
    bindTiles(ark, () => this._h, lampAct);
  }
  /** The light of one room for its sheet, the same as in the picture of the house: (css, src) => markup, css: where the whole picture lies, src(file): the attributes of a picture. null when there is nothing to show. */
  _roomLight(h, given) {
    const r = inPicture(given), f = this.shadowRoot.querySelector("img.grund")?.dataset.f || ""; if (given.elsewhere || !this._fa || !(this._L.evening || (r.turnedOn && f))) return null;
    const img = (src, x, css) => `<img class="lj" alt="" ${src(x)} style="${css}">`, lit = this._px + "-kvall-pa", mask = (q) => esc(this._base(q.mask));
    return (css, src) => { const l = this._L.evening ? [...leastLight([r], this._fa, (c) => img(src, lit, c)).map((x) => x[1]), ...(r.mask ? [img(src, lit, `opacity:${r.turnedOn ? strengthOf(r.level || 100).toFixed(2) : 0};${maskCss(h, r, this._fa, mask(r))}`)] : [])]
      : dayLayers(h, [r], this._fa, (which, c) => img(src, which === "lit" ? lit : f, c), mask, f.endsWith("-sno")).filter(([k]) => k !== "veil").map((x) => x[1]);
      return `<span class="rl" style="${css};aspect-ratio:${this._fa}">${l.join("")}${litEdge([r])}</span>`; };
  }
  // drawn together with the pictures of the house, so they are shown together with those and never with another home
  _ownRoom(h, id) {
    if (!this._sdNow || !h.callWS) return null;
    this._own ||= new OwnRooms((x) => read(x, setKey("rooms")), async (x, m) => (await import("./media.js")).imageUrl(x, "sgbild", m, 86400), () => { if (this._sheet) this._about(); });
    return this._own.get(h, id, this._sdNow.room.modelRef);
  }
  _put(ark, html) {
    const q = this._sheet && this._sheet.q; if (q) html += `<div class="bk fr" role="group" aria-label="${esc(q.q)}">${askBar(this._h, q, 'data-sheet="qyes"', 'data-sheet="qno"')}</div>`;   // beside the panel: in sight however far down the list is
    if (ark._html === html && !ark._again) return; ark._again = false; const fresh = !ark._html || !ark.firstElementChild; ark._html = html;
    if (fresh) ark.innerHTML = html; else morph(ark, html);
  }
  /** act: the service that was asked about, for a direct action. */
  _act(x, l, n, sure, f, act) {
    const h = this._h, d = dom(x.entity);
    if (!canControl(h, x.entity)) { this._receipt(t(h, "Entity unavailable. Check the device or your access in Home Assistant."), true); return; }
    if (x.direct && (d === "lock" || d === "cover" || d === "alarm_control_panel")) {
      if (codeOf(h, x)) return this._more(x.entity);
      const now = directService(d, h.states[x.entity].state); if (sure ? now !== act : needsConfirm(x, h.states[x.entity].state, h.states[x.entity].attributes?.device_class)) return this._receipt(t(h, "It has changed since the question was asked. Nothing was sent."), true);   // the last gate: nothing physical goes out on another answer than its own
      return this._send(h, d, now, { entity_id: x.entity }).then(() => this._receipt(t(h, "{n}: done.", { n }))).catch((err) => this._receipt(t(h, "Could not change {n}: {f}.", { n, f: why(err) }), true));
    }
    if (l.show || l.dead) return this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: x.entity } }));
    if (l.waiting) return;
    if (l.toggle) {
      const want = !l.turnedOn;
      if (!want && !sure && x.confirm !== false) return this._sureOff([x.entity], n, { f }, () => this._act(x, l, n, true));
      this._over = { e: x.entity, want, x, n }; this._about();
      this._receipt("");
      this._send(h, d === "light" ? "light" : "homeassistant", want ? "turn_on" : "turn_off", { entity_id: x.entity })
        .catch((err) => this._reply(x.entity, n, t(h, x.entity.startsWith("light.") ? (want ? "Could not turn on {n}: {f}." : "Could not turn off {n}: {f}.") : want ? "Could not switch on {n}: {f}." : "Could not switch off {n}: {f}.", { n, f: why(err) })));
      clearTimeout(this._replyT);
      this._replyT = setTimeout(() => {
        const s = this._h && this._h.states[x.entity], ok = s && (s.state === "on") === want;
        if (s && s.state === "unknown") { this._reply(x.entity, n, ""); this._receipt(t(this._h, "Sent. {n} does not report its state.", { n })); return; }
        this._reply(x.entity, n, ok ? "" : t(this._h, "{n} did not respond. Nothing changed – try again or open the 3D view.", { n }));
      }, REPLY_MS);
      return;
    }
    if (l.run) {
      this._over = { e: x.entity }; this._about();
      (d === "script" ? runScript(h, x.entity, this._rules()) : this._send(h, d, "turn_on", { entity_id: x.entity }))
        .then(() => this._receipt(t(h, "{n} started.", { n })))
        .catch((err) => this._receipt(t(h, "Could not run {n}: {f}.", { n, f: why(err) }), true))
        .finally(() => { this._over = null; this._about(); });
    }
  }
  _reply(e, n, error) {
    if (this._over && this._over.e === e) this._over = null;
    clearTimeout(this._replyT); this._about();
    if (error) this._receipt(error, true);
  }
}

if (!customElements.get("windowlit-quick-card")) {
  customElements.define("windowlit-quick-card", SgQuickCard);
  (window.customCards = window.customCards || []).push({ type: "windowlit-quick-card", name: "3D house – quick card", description: "The essentials: who is home, locks and doors, what needs you and six quick actions. Opens the 3D view.", preview: false });
}
