import { areasBefore, chooseArea, isByName, linkedPlan, mergeRooms, settleAreas } from "./room-areas.js";
import { walk } from "./field-walk.js";
import { gather } from "./label-order.js";
import { finish } from "./label-list.js";
import * as outside from "./drawer-outside.js";
import * as told from "./drawer-told.js";
import { isSv, say, why, byName, shortDate, hhmm } from "./lang.js";
import { icon } from "./icons.js";
import { inMiles } from "./home-units.js";

import { esc, number } from "../overview.js";
import { ask, closeDialog, atClose, DRAWING_COLOR as RF, DRAWING_LEAST as LEAST } from "./style.js";
import { block, blocked, focusBack } from "./quick-morph.js";
import { markNew } from "./plot-fit.js";
import * as stays from "./drawer-stays.js";
import { PLAN_KEY, LIMIT, OPENING_STD, normPlan, surface, inside, isApartment, groundLevel, houseId } from "./planbuild.js";
import { goneText } from "./plan-kept.js";
import { doorLik, num } from "./opening-type.js";
import { heldBy, lineOf, reachOf as slideLimits, settle, slide } from "./wall-slide.js";
import { arcOf, curveOf, flat as inPieces, halfOf, lengthOf, marks, near as nearOn, nearest, on as onArc, openingAt, pieces, pointAt, sideOf } from "./wall-arc.js";
import { cornerMoved, wallUnder } from "./round-follow.js";
import { MM_SAVED, roomAlong } from "./round-wall.js";
import { ringAlong, wallsFor } from "./bend-wall.js";
import { lockedHurt } from "./wall-many.js";
import { betweenEnds, insideArea, insideOutline, insideSize, ontoWall, wallAtEnd, wallOn } from "./room-inside.js";
import { Drafts } from "./draw-draft.js";
import { exactMethods } from "./drawer-exact.js";
import { onto } from "./picture-walls.js";
import { alignTo } from "./draw-align.js";
import * as pulling from "./draw-pull.js";
import * as under from "./drawer-under.js";
import { carryFloors, insideRooms } from "./surface-fields.js";
let planForm;
const theShape = async () => (planForm ||= (await import("./planbuild-format.js")).planForm);
import { underlayMethods, UL_CSS } from "./underlay.js";
import { vfMethods, VF_CSS } from "./wall-suggest.js";
import { groundStorey, storeyNames } from "./storey-name.js";
import { bodyIn, ceilingOf, heightsKey } from "./storey-heights.js";
import { inTheWay, wantsUp } from "./tall-windows.js";
import { hasTops } from "./wall-top.js";
import { floorArea, holesOf } from "./floor-holes.js";
import { beginHere, openingHere } from "./land-sizes.js";
import { betweenRooms } from "./opening-styles.js";
import { compass, sunOnPlan, sunWords } from "./sun-on-plan.js";
const latestPkt = (o) => o.pull ? (o.pull.kind === "wall" ? o.pull.from : null) : (o.tools === "wall" && o.chain ? o.chain.last : o.tools === "room" && o.roomP ? o.roomP[o.roomP.length - 1] : null);

let viCharging = null, viStyle = "";

const NAME_KEY = "sg_namn";
const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h18v18H3zm2 2v14h6v-5h2v5h6v-8h-8V9h8V5h-6v2h-2V5z"/></svg>';
const ANGLE = 15, LAP = 14, WALL_NEAR = 0.3;   // degrees, pixels, metres
/* The grid: what a point goes to (cell), a long step with the arrow keys (step), the three kinds of lines and the scale. In a home that measures in miles it is in feet, half a foot to a cell. */
const METRES = { cell: 0.1, step: 1, lines: [0.1, 1, 5], scale: [1, 5] }, FEET = { cell: 0.1524, step: 0.3048, lines: [0.3048, 1.524, 3.048], scale: [0.9144, 3.048] }, MM = 1000;   // a corner is on the millimetre, as in the file
let GRID = METRES;
const inSteps = (s) => (GRID === FEET ? s.replace("10 cm", "6″").replace("(with Shift 1 m)", "(with Shift 1′)") : s);
const HIST = 100, LOCKED = "A wall with a locked length is in the way. Unlock it first.", HELD = "A wall that ends on the round wall holds it. Move that wall first.";
const STILL_ON = { door: ["Door is still on: the next tap on a wall adds one more.", "Done with doors"], windowPane: ["Window is still on: the next tap on a wall adds one more.", "Done with windows"] };
const AROUND = 46;   // pixels round the house when all of it is shown: the line and the number of drawer-outside.js
const TOOL_HINT = { wall: "Wall: drag from where the wall starts to where it ends, or tap the two points. The next wall continues from there. Finish the wall is at the bottom.", room: "Room: drag from one corner to the opposite one, or tap the corners one at a time and then the first one again. Sides without a wall get one.", choose: "Select and move: tap a wall, a room, a door or a window. Drag a wall and the rooms beside it follow. Drag a corner to move it, or a door or window along the wall. The round handle beside a selected wall bends it.", door: "Door: tap a wall where the door should go (0.9 × 2.1 m). Drag an existing door along the wall to move it. Size, opening direction and sensor are changed under Selected.", windowPane: "Window: tap a wall where the window should go (1.2 × 1.2 m, sill height 0.9 m). Drag an existing window along the wall to move it. Change size and sensor under Selected." };
const deg = (g) => number(g, 2).replace(/[.,]?0+$/, (z) => (/[.,]/.test(z) ? "" : z)).replace(/([.,]\d)0$/, "$1");   // 90 and 4.4, not 90.00 and 4.40
const turn = (g) => ((Math.round(g * 100) / 100) % 360 + 360) % 360;   // whole turns away, two decimals kept: a wall and a plot are seldom exactly straight
const steps = (g, text) => { const l = Array.from({ length: 24 }, (_, j) => j * 15), now = turn(g); if (!l.includes(now)) l.push(now); return l.sort((a, b) => a - b).map((x) => `<option value="${x}"${x === now ? " selected" : ""}>${text(x)}</option>`).join(""); };
const wayText = (x) => `${deg(x)}°${AIM_DIR(x) ? " " + AIM_DIR(x) : ""}`, northText = (g) => ({ 0: "Up (0°)", 90: "Right (90°)", 180: "Down (180°)", 270: "Left (270°)" })[g] || say("{n}° clockwise", { n: deg(g) });
const degreesOf = (t) => { const v = num(t.value); return Number.isFinite(v) && Math.abs(v) <= 360 ? turn(v) : null; };
const AIM_DIR = (g) => { const w = { 0: "right", 90: "down", 180: "left", 270: "up" }[g]; return w ? say(w) : ""; };
const m2 = (v) => number(v, 2);
const QUIET = "#a59c8f";   // the measures of everything else while something is chosen: at least 5:1 on the floor of a room
const avr = (v) => Math.round(v / GRID.cell) * GRID.cell;
/** What rounds a coordinate under the finger: the grid, or on a picture the centimetre (drawer-exact.js). */
const gridOn = (g, p, except) => (g.fine?.(p, except) ? (v) => onto(v, { cell: GRID.cell, scale: g.view.s, feet: GRID === FEET }) : avr), gridOf = (g, x, y, except) => gridOn(g, g.toV(x, y), except);
const equal = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
const circular = (p) => [Math.round(p[0] * MM) / MM, Math.round(p[1] * MM) / MM];

const CSS = `
  .rtdlg{--rt-t:max(8px,calc(var(--safe-area-inset-top,env(safe-area-inset-top,0px)) + 4px));--rt-b:max(8px,var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)));width:min(1180px,calc(100vw - 16px));max-width:none;height:calc(100vh - var(--rt-t) - var(--rt-b));height:calc(100dvh - var(--rt-t) - var(--rt-b));max-height:none;box-sizing:border-box;margin:var(--rt-t) auto var(--rt-b);padding:0;border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r-stor);background:var(--sg-yta-panel);color:var(--sg-text);font-size:var(--sg-fs);overflow:hidden;overflow:clip}
  .rtdlg::backdrop{background:rgba(0,0,0,.6)}
  .rtin{display:flex;flex-direction:column;height:100%;box-sizing:border-box;padding:8px 12px 10px;gap:8px}
  .rthuv{display:flex;align-items:center;gap:8px 16px;flex:none}.rthuv .x{margin-inline-start:auto;border-radius:999px;flex:none}
  .rtlagen{flex:1 1 auto;min-width:0;display:flex;flex-wrap:wrap;gap:2px;padding:3px;border-radius:var(--sg-r-stor);background:var(--sg-yta-2,var(--sg-yta))}
  .rtfing{display:none}@media (pointer:coarse) and (hover:none){.rtfing{display:inline}.rtmus{display:none}}
  .rtlagen [role=tab]{flex:1 1 0;min-width:min-content;white-space:nowrap;padding:0 8px;border:1px solid transparent;border-radius:calc(var(--sg-r-stor) - 3px);background:none}
  .rthuv h2{flex:0 1 auto;margin:0;font-size:var(--sg-fs-l)}.rthuv h2:focus{outline:none}.rthuv h2:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .rtdlg button,.rtdlg select,.rtdlg input,.rtdlg textarea{font:inherit;font-size:var(--sg-fs);color:var(--sg-text)}
  .rtdlg .rtk,.rtdlg .x{border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll)}
  .rtfas{display:grid;gap:8px;min-width:0}.rtfas p{margin:0}.rtdlg .rtfarg{min-width:44px;min-height:44px;padding:4px}.rtfarg i{display:block;width:28px;height:28px;border-radius:50%;border:2px solid var(--sg-text)}.rtdlg .rtfarg[aria-pressed="true"]{outline:3px solid var(--sg-text);outline-offset:-3px}
  .rtdlg button{min-height:44px;min-width:44px}
  .rtdlg button:is(:disabled,[aria-disabled=true]){opacity:.55;cursor:default}
  .rtdlg select,.rtdlg input,.rtdlg textarea{min-height:44px;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);padding:0 8px;box-sizing:border-box;max-width:100%}
  .rtdlg textarea{padding:6px 8px;min-height:88px;width:100%}
  .rtdlg input[type=checkbox]{min-height:0;width:24px;height:24px;accent-color:var(--sg-aktiv)}
  .rtdlg :is(select,input,textarea,button):focus-visible,.rtdlg .rtcv:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .rtdlg [aria-invalid="true"]{border-color:var(--sg-fara-kant);box-shadow:0 0 0 2px var(--sg-fara-kant)}
  .rtpan{flex:1;min-height:0;display:flex;flex-direction:column;gap:8px}
  .rtrulla{flex:1 1 0;min-height:0;overflow:auto}
  .rtpan[hidden]{display:none}
  .rtom{margin:0 0 8px;color:var(--sg-text-3);line-height:1.4;max-width:75ch}
  .rtrum{list-style:none;margin:0;padding:4px 12px;display:grid;border-radius:16px;background:var(--sg-yta-2,var(--sg-yta))}
  .rtrum>li{padding:8px 0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 12px;align-items:end}
  .rtrum>li+li{border-top:1px solid var(--sg-linje)}
  @media (min-width:861px){.rtrum>li+li .rtlab{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}}
  .rtrum,.rtrum label{grid-template-columns:minmax(0,1fr)}.rtrum label{display:grid;gap:3px;font-weight:600;color:var(--sg-text-2)}
  .rtrum .rtstd{font-weight:400;font-size:var(--sg-fs-s);color:var(--sg-text-3)}
  .rtrum details{grid-column:1/-1}.rtrum summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:var(--sg-text-2)}
  .rtrum summary:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .rtdelar{display:grid;gap:6px;grid-template-columns:repeat(auto-fill,minmax(220px,1fr))}
  .rtrad{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .rtrad label{display:inline-flex;align-items:center;gap:6px}
  .rtrita{flex:1 1 0;min-height:0;overflow:auto;display:grid;grid-template-columns:minmax(0,1fr) min(50%,max(320px,20rem));grid-template-rows:minmax(0,1fr);gap:10px}
  .rtyta{display:flex;flex-direction:column;gap:6px;min-height:0}
  .rtdlg .rtcv{position:relative;inset:auto;flex:1 1 0;height:0;min-height:200px;width:100%;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-rityta);touch-action:none;cursor:crosshair;display:block;box-sizing:border-box}
  .rtmed{flex:none;height:2.8em;line-height:1.4;overflow:auto;overscroll-behavior:contain}
  .rtlage{margin:0;font-size:var(--sg-fs);color:var(--sg-text-2)}.rtstatus:not(:empty)~.rtlage,.rtin[data-steg=room] .rtlage{display:none}
  .rtverk{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,5.5rem),1fr));gap:6px}.rtdlg .rtverk .rtk{padding:4px 2px;align-items:center;justify-content:center;text-align:center;overflow-wrap:anywhere;line-height:1.2}
  .rtverk [data-vk=choose]{grid-column:span 2}
  .rtvh{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px}.rtvh .rthj{flex:1 1 9rem;margin:0}.rtvh .rtk{flex:0 1 auto}
  .rtsida,.rtrulla,.rtin,.rthuv{position:relative}   /* what is only for screen readers stays inside its own scroll area */
  .rtsida{overflow:auto;min-height:0;display:grid;gap:10px;align-content:start;scrollbar-gutter:stable;padding-inline-end:6px}
  .rtsida fieldset{border:0;border-radius:16px;background:var(--sg-yta-2,var(--sg-yta));margin:0;padding:10px 12px 12px;display:grid;gap:8px}
  .rtsida legend{float:left;width:100%;font-weight:600;padding:0}
  .rtval>legend>small{display:block;font-size:var(--sg-fs-s);font-weight:400;line-height:1.2;color:var(--sg-text-2)}.rtval>legend>b{display:block;font-size:1.0625rem;font-weight:600;line-height:1.25;overflow-wrap:anywhere;color:var(--sg-text)}
  .rtgrupp{border-radius:16px;background:var(--sg-yta-2,var(--sg-yta))}
  .rtgrupp:has(>.rthela:not([hidden],[open]))>.rtlv:not(.rthela){display:none}
  .rtgrupp>.rthela[hidden]+.rtlv{border-top:0}
  .rtgrupp>.rtlv+.rtlv{border-top:1px solid var(--sg-linje)}
  .rtgrupp .rtlv fieldset{background:none;border-radius:0;padding:4px 12px 12px}.rtgrupp .rtlv fieldset+fieldset{border-top:1px solid var(--sg-linje);padding-top:12px}
  .rtgrupp :is(.rtkropp,.rtmg-f,.rthus-f)>legend{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  .rtgrupp .rtlistor{padding:4px 12px 12px;display:grid;gap:8px}.rtlistor h3{margin:8px 0 0;font-weight:600;color:var(--sg-text)}
  .rtsida label{display:grid;gap:3px;font-weight:600;color:var(--sg-text-2)}
  .rtsida .rtrad label{display:inline-flex}.rtdlg label.rtrad:has(>input[type=checkbox]),.rtsida .rtmg label{display:flex;flex-wrap:nowrap;align-items:center;gap:8px;min-height:44px;cursor:pointer}.rtdlg label.rtrad input,.rtmg input{flex:none}.rtsida .rtmg{list-style:none;margin:0;padding:0}
  .rtdlg [hidden]{display:none!important}
  .rtsida{grid-template-columns:minmax(0,1fr)}
  .rtsida fieldset{min-inline-size:0}
  .rtsida :is(input,select,textarea){min-width:0;max-width:100%;box-sizing:border-box}
  .rtsida .rtvanl{display:flex;align-items:center;gap:12px}.rtvanl select{flex:1 1 auto}
  .rtyta>.rtrad{gap:6px;flex:none}.rtyta .rtrund:has(.rtlang){display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 14px 0 10px}
  .rtkor{display:none}
  @media(max-width:384px){.rtyta>.rtrad{gap:0 1px;justify-content:space-between}}   /* seven buttons of 44 px in one row */
  .rtrund{border-radius:999px!important;padding:0;display:inline-grid;place-items:center}
  .rtpar{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,7.5rem),1fr));gap:6px;align-items:end}
  .rtsida .rtkort{display:flex;gap:10px;align-items:flex-start;min-height:44px;padding:8px 10px;margin:4px 0;border:1px solid var(--sg-kant);border-radius:var(--sg-r);cursor:pointer}
  .rtsida .rtkort.rtpa{border:2px solid var(--sg-aktiv);background:var(--sg-kontroll)}
  .rtkort input{width:20px;height:20px;margin-top:2px;flex:none}.rtkort b{display:block}.rtkort .rthj{display:block;margin:2px 0 0}
  .rtkort:focus-within{outline:3px solid var(--sg-fokus);outline-offset:2px}   
  .rthj{margin:0;font-size:var(--sg-fs-s);color:var(--sg-text-3);line-height:1.4}
  .rtlista{list-style:none;margin:0;padding:0;display:grid;gap:4px}
  .rtlista li{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between;border-bottom:1px solid var(--sg-linje);padding:2px 0}
  .rtlista li[data-vald]{background:var(--sg-kontroll)}
  .rtlv>summary{min-height:44px;box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:8px 12px;cursor:pointer;font-weight:600;list-style:none}
  .rtlv>summary small{margin-inline-start:auto;font-size:var(--sg-fs-s);font-weight:400;color:var(--sg-text-3);text-align:end}
  
  .rtlv>summary:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-3px;border-radius:16px}
  .rtfot label{min-height:44px;cursor:pointer;display:inline-flex;align-items:center;gap:8px}
  .rtfot{flex:none;display:flex;flex-wrap:wrap;gap:8px;align-items:center;border-top:1px solid var(--sg-kant-svag);padding-top:8px;min-height:57px;box-sizing:border-box}
  .rtfot>:first-child:not(button){margin-inline-end:auto}.rtfot>.primar{margin-inline-start:auto}.rtfot [data-rt=next][aria-hidden]{visibility:hidden}
  .rtstatus{margin:0;color:var(--sg-text-2)}
  .rtfel{color:var(--sg-fara-kant)}
  .rtkrock{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 8px;padding:8px 12px;border:1px solid var(--sg-aktiv);border-radius:var(--sg-r);color:var(--sg-text)}.rtkrock[hidden]{display:none}.rtkrock p{flex:1 1 16rem;margin:0}
  @media (max-width:860px) and (orientation:portrait),(max-width:600px){
    .rtrita{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(250px,1.15fr) minmax(200px,1fr)}
    .rthuv{gap:8px}.rthuv h2{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
    .rtlang{display:none}.rtkor{display:inline}.rtyta .rtrund:has(.rtlang){display:inline-grid;padding:0}
    .rtverk{grid-template-columns:repeat(auto-fit,minmax(min(100%,3.4rem),1fr));gap:4px}.rtverk [data-vk=choose]{grid-column:auto}
    .rtfot>:first-child:not(button){flex:1 0 100%;min-height:44px}.rtfot>:is(button,:not(:first-child)){flex:1 1 0;min-width:min-content}
    .rtrum>li{grid-template-columns:repeat(auto-fit,minmax(min(100%,8.5rem),1fr));gap:6px 8px}
  }
  @media (max-height:500px) and (min-width:601px){   /* a phone on its side: the drawing gets the height there is */
    .rtlang{display:none}.rtkor{display:inline}.rtyta .rtrund:has(.rtlang){display:inline-grid;padding:0}
    .rtdlg .rtcv{min-height:110px}.rtmed{height:1.4em}
  }
` + UL_CSS + VF_CSS;

const designer = {
  start(ctx) {
    this.k = ctx.card; this.admin = !!ctx.admin;
    if (!this.admin) return;
    this.buildRow();
  },
  stop() {
    if (this.draftT) this.draftNow(); this.watchPage(false);   // the card is built again, or the page shows something else
    this._prop?.leave(this, false); this.stopped = true; this.k._drawingNow = false;
    clearTimeout(this.stm); clearTimeout(this.modeT);
    if (this.ro) this.ro.disconnect();
    this.r3mq?.removeEventListener?.("change", this.r3Turned); this.r3Close();
    this.comparing = null;
    if (this.dlg) { try { if (this.dlg.open) this.dlg.close(); } catch (e) {} this.dlg.remove(); this.dlg = null; }
    if (this.admin) this.k._ovTakeAway("designer");
  },

  buildRow() {
    const r = this.k._ovRow("designer");
    r.innerHTML = `${ICON}<span class="ovt"><b>Drawing tool</b> – give the rooms names and HA areas, or draw your own house.</span>
      <div class="ovk"><button type="button" data-rt="room" aria-haspopup="dialog">Rooms</button><button type="button" data-rt="draw" aria-haspopup="dialog">Draw the house</button></div>`;
    r.addEventListener("click", (e) => { const b = e.target.closest("button[data-rt]"); if (b) this.openUp(b.dataset.rt, b); });
  },

  /* While the tool is open, and while it opens, nobody else rebuilds the house: that would close it and throw the drawing away (changedOutside in furnish-module.js). */
  async openUp(tab, from) {
    this.k._drawingNow = true;
    try { await this.openTool(tab, from); } finally { if (!this.dlg?.open && !this.stopped) this.toolClosed(); }
  },
  toolClosed() { this.k._drawingNow = false; this.k._fmActive?.drawn?.(); },
  async openTool(tab, from) {
    const k = this.k; k._example?.leave();   // what is drawn is the real home, not the example
    this.from = from;
    this._mat ||= await import("./drawer-materials.js"); this._many ||= await import("./drawer-many.js"); this._tape ||= await import("./drawer-measure.js"); this._round ||= await import("./drawer-round.js"); this._plot ||= await import("./drawer-plot.js"); this._tops ||= await import("./drawer-tops.js"); this._holes ||= await import("./drawer-holes.js"); this._prop ||= await import("./drawer-proposal.js");
    if (!this.dlg) this.buildDialog();
    if (!isSv(k._hassLive || k._hass)) await (this.enP || (this.enP = Promise.all([import("./lang-en.js"), import("./lang-en-drawer.js")]).then(([s, r]) => s.utoka(r.default, r.M, k.shadowRoot)).catch(() => {})));
    this.notify("");
    let saved = null, unread = false; const source = await Promise.resolve(k._source?.()).catch(() => null);
    this.demo = source?.type === "demo"; this.inBrowser = this.demo || !!source?.storage;   // where Save saves
    try { saved = await k._readOut(PLAN_KEY); this.plan = (await theShape())(saved); this.base = this.cannon(this.plan); this.plan = await this.fromFile(this.plan); this.plan = beginHere(k._hassLive || k._hass, this.plan, saved); }
    catch (e) { unread = true; k._error("husritningen", e); this.plan = normPlan(k._plan); this.base = this.cannon(this.plan); this.notify("Could not read the drawing from HA – showing the last known one.", true); }
    if (this.stopped) return;
    this.saved = JSON.stringify(this.drawingPart(this.plan)); this.collisionAway(); this.drafts = new Drafts(source ? houseId(source) : undefined); this.things = {}; this.full = this.unbuilt = false; this.newLamps = this.newFurniture = null;
    let half; while ((half = this.drafts.left(this.base)) && half.plan === this.saved) this.drafts.throwAway(half.id);   // it is what is saved
    this.hist = []; this.forward = []; this.chain = null; this.roomP = null; this.selected = null; this.departure = new Set(); this.suggestion = null; this.storey = groundStorey(this.plan); this.folds = {}; this.facadePick = null; this.floorPart = null; this.many = null; this.manyTwin = false;
    this.comparing = null; this.mark = [0, 0]; this.view = null; this.vi = null; this.cameWith = {}; this.roomsShown = tab === "room"; this.fieldBack = []; this.fieldAgain = [];
    this.groundWas = null; this.want = !!this.plan.use || this.example(); this.wantPicked = false; this.shown = !!this.plan.use && !this.example();   // a home without a house of its own shows an example: the drawing takes its place
    if (!this.dlg.open) { if (k._mode) k._mode.opens("designer"); this.dlg.showModal(); }
    this.watchPage(true);
    this.tab(tab);
    this.dlg.querySelector("#rth").focus();
    const gone = saved && goneText(saved, this.plan, say); if (gone) this.notify(gone, true);
    await this._prop.ready(this); if (half) await this.goOn({ ...half, changed: half.changed && !unread });
    await this._prop.opened(this);
  },
  // A drawing that was not saved, from before the page was loaded again. Escape is "not now": it is left, and asked about the next time.
  async goOn(half) {
    const h = this.k._hassLive || this.k._hass, when = `${shortDate(h, half.at)} ${hhmm(h, half.at)}`;
    const yes = await ask(this.k, { title: "Go on with your drawing?", text: (this.houseHas() ? say("It is a drawing of the house, not of a proposal.") + " " : "") + say("You have a drawing from {a} that was not saved.", { a: when }) + (half.changed ? " " + say("The saved drawing has been changed since then.") : ""), choice: [{ id: false, text: "Throw it away", dangerous: true }, { id: true, text: "Go on with it" }], standard: null });
    if (yes === false) return this.drafts.throwAway(half.id); if (!yes || !this.dlg?.open) return;
    const { lamps, furniture, things } = half.more || {}, back = (x) => (x ? { ...x, walls: new Set(x.walls) } : null), { brought } = JSON.parse(half.plan); if (things && brought) this.things[brought] = things;
    this.before(); this.restore(half.plan); this.drafts.goOn(half); this.base = half.base; this.newLamps = back(lamps); this.newFurniture = back(furniture);   // the base it was drawn from: what somebody else has saved since is asked about when this is saved
    this.storey = groundStorey(this.plan); this.tab(this.activeTab); this.after("Your drawing is back. Undo goes to the saved one."); if (this.activeTab === "draw") { this.adapt(); this.draw(); }
  },
  keepDraft() { clearTimeout(this.draftT); this.draftT = setTimeout(() => this.draftNow(), 400); },
  /** What is drawn is kept at once: also when the page or the tool goes away in the middle of it. */
  draftNow() {
    clearTimeout(this.draftT); this.draftT = 0; if (!this.dlg?.open || !this.plan || !this.drafts) return;
    if (!this.changed()) { this.full = false; return this.drafts.undone(); }
    const was = this.full, things = this.plan.brought && this.things?.[this.plan.brought], out = (x) => x && { ...x, walls: [...x.walls] }, more = { ...(this.newLamps && { lamps: out(this.newLamps) }), ...(this.newFurniture && { furniture: out(this.newFurniture) }), ...(things && { things }) };
    this.full = !this.drafts.keep(this.base, JSON.stringify(this.drawingPart(this.plan)), Object.keys(more).length ? more : null);
    if (this.full && !was) this.notify("This browser has no room to keep what is not saved. Save before you leave the page.", true);
  },
  /** While the tool is open: a page that is left or a screen that goes dark. A browser that could not keep the drawing asks before the page is left. */
  watchPage(on) {
    const add = on ? "addEventListener" : "removeEventListener", W = globalThis.window, D = globalThis.document; if (on) this.away ||= () => { if (this.draftT) this.draftNow(); };
    this.leaving ||= (e) => { if (this.draftT) this.draftNow(); if (this.full && this.dlg?.open && this.changed()) { e.preventDefault(); e.returnValue = ""; } };
    if (this.away) { W?.[add]?.("pagehide", this.away, true); D?.[add]?.("visibilitychange", this.away, true); W?.[add]?.("beforeunload", this.leaving); }   // true: before the demo page puts the drafts away
  },
  buildDialog() {
    GRID = inMiles(this.k._hassLive || this.k._hass) ? FEET : METRES;
    const d = this.dlg = document.createElement("dialog");
    d.className = "rtdlg"; d.setAttribute("aria-labelledby", "rth");
    d.innerHTML = `<style>${CSS}${this._prop?.CSS || ""}${viStyle}${dkStyle}${rvStyle}${krStyle}</style><div class="rtin">
      <div class="rthuv"><h2 id="rth" tabindex="-1">Drawing tool</h2>
      <div class="rtlagen" role="tablist" aria-label="Drawing tool">
        <button type="button" role="tab" id="rtf-rita" aria-selected="false" aria-controls="rtp-rita" data-flik="draw" data-kr="modeKey:">House</button>
        <button type="button" role="tab" id="rtf-tak" aria-selected="false" aria-controls="rtp-rita" data-kr="modeKey:roof">Roof</button>
        <button type="button" role="tab" id="rtf-tomt" aria-selected="false" aria-controls="rtp-rita" data-kr="modeKey:plot">The plot</button>
        <button type="button" role="tab" id="rtf-rum" aria-selected="false" aria-controls="rtp-rum" data-flik="room">Rooms</button></div>
      <button type="button" class="x" data-rt="close" aria-label="Close the drawing tool">${icon("x")}</button></div>
      <div class="rtprop" hidden></div>
      <div class="rtkrock" hidden></div>
      <div class="rtpan" role="tabpanel" id="rtp-rita" aria-labelledby="rtf-rita" hidden></div>
      <div class="rtpan" role="tabpanel" id="rtp-rum" aria-labelledby="rtf-rum" hidden></div>
      <div class="rtmed"><p class="rtstatus" role="status" aria-live="polite"></p><p class="rtlage" id="rtlage" aria-live="polite"></p></div></div>`;
    this.k.shadowRoot.appendChild(d);
    this.statusEl = d.querySelector(".rtstatus");
    this.collisionEl = d.querySelector(".rtkrock");
    this.modeEl = d.querySelector("#rtlage");
    d.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter" && e.target.id === "rtulm") { e.preventDefault(); this.ulAssignScale(); return; }
      // Escape is answered here and not only in "cancel": after one refused cancel the browser closes the dialog without asking, and the drawing would be lost.
      if (e.key === "Escape" && !e.defaultPrevented && e.target.tagName !== "SELECT") { e.preventDefault(); this.close(); return; }
      const z = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "z", y = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y";
      if ((z || y) && !e.target.closest("input,textarea")) { e.preventDefault(); (y || e.shiftKey) ? this.doAbout() : this.undo(); }
      if (e.target.getAttribute && e.target.getAttribute("role") === "tab" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault(); const L = this.steps(), i = L.indexOf(this.stepNow()); this.step(L[(i + (e.key === "ArrowRight" ? 1 : L.length - 1)) % L.length]);
      }
    });
    d.addEventListener("cancel", (e) => { e.preventDefault(); this.close(); });
    d.addEventListener("click", (e) => this.click(e));
    d.addEventListener("change", (e) => this.others(e)); walk(d);
    d.addEventListener("input", (e) => (e.target.dataset?.prp === "find" ? this._prop.things.typed(this, e.target) : this.ulInput(e)));
    atClose(d, () => { this._prop?.leave(this, false); this.watchPage(false); this.dk = null; this.r3Close(); this.r3on = false; this.ulAtClose(); this.k._example?.enter(); this.toolClosed(); focusBack(this.from, this.k._canvas); });
  },
  example() { return !!(this.k._data && this.k._data.exampleHouse); },
  changed() { return !!this.plan && JSON.stringify(this.drawingPart(this.plan)) !== this.saved; },
  async close() {
    if (this.proposal && !(await this._prop.close(this))) return;
    if (this.changed() && !(await ask(this.k, { title: this.houseHas() ? "The drawing of the house is not saved" : "The drawing is not saved", text: "Your changes to the drawing are lost if you close.", choice: [{ id: true, text: "Close without saving", dangerous: true }, { id: false, text: "Keep drawing" }], standard: false }))) return;
    if (!this.dlg?.open) return;
    clearTimeout(this.draftT); this.draftT = 0; if (this.changed()) this.drafts?.drop(); else this.drafts?.undone(); closeDialog(this.dlg);   // changed: somebody has said yes to losing it
    if (this.unbuilt) { this.unbuilt = false; await this.k._buildAbout(); }
  },
  /** Whether the home has proposals beside the house: then it is said which of them is drawn. */
  houseHas() { return !!Object.keys(this.proposals || {}).length; },
  // One row of steps. House, Roof and Plot are the same drawing; Rooms is the names and areas of the house that is shown.
  steps() { return this.plan && isApartment(this.plan) ? ["", "room"] : ["", "roof", "plot", "room"]; },
  stepNow() { return this.activeTab === "room" ? "room" : this.krMode || ""; },
  stepTab(x) { return this.dlg.querySelector({ "": "#rtf-rita", roof: "#rtf-tak", plot: "#rtf-tomt", room: "#rtf-rum" }[x]); },
  async step(x) {
    this.notify(""); clearTimeout(this.modeT); this.modeEl.textContent = "";
    if (x === "room") { if (this.activeTab !== "room") { this.roomsShown = false; this.tab("room"); } }
    else {
      if (this.activeTab !== "draw") this.tab("draw");
      if (x !== (this.krMode || "")) { if (!this.krSwap) { this.krDraw(); await krCharging; } if (!this.krSwap || !this.dlg) return; this.krSwap(x || null); }
      this.dlg.querySelector(".rtsida").scrollTop = 0;
    }
    this.updSteps(); this.stepTab(x).focus();
  },
  updSteps() {
    if (!this.dlg) return;
    const L = this.steps(), now = this.stepNow(), t = this.stepTab(now);
    for (const x of ["", "roof", "plot", "room"]) { const b = this.stepTab(x), on = x === now; b.hidden = !L.includes(x); b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; }
    this.dlg.querySelector(".rtin").dataset.steg = now || "house";
    if (now !== "room") this.dlg.querySelector("#rtp-rita").setAttribute("aria-labelledby", t.id);
    const n = this.dlg.querySelector('[data-rt="next"]'), to = L[L.indexOf(now) + 1]; if (!n) return;
    if (to && to !== "room") { n.removeAttribute("aria-hidden"); n.dataset.till = to; n.innerHTML = `<span>Next</span>: <span>${to === "roof" ? "Roof" : "The plot"}</span>`; } else n.setAttribute("aria-hidden", "true");
    this.updFinish();
  },
  // What is half drawn is finished with a button where Next is: a phone and a wall tablet have no Esc and no Enter.
  finishKind() {
    if (this.chain) return "Finish the wall";
    const n = this.roomP ? this.roomP.length : 0, plot = this.krMode === "plot", line = plot && (this.tools === "tlinje" || !!this.lineTool?.()), part = this.floorPart;   // part: another floor in a part of a room
    return !n && !part ? "" : n < (line ? 2 : 3) ? "Cancel" : line ? "Finish the line" : plot || part ? "Close the area" : "Close the room";
  },
  // The wall that was just drawn, while the next one waits for its end: its length can be written, and the drawing goes on from there.
  lastWall() { const P = this.chain && this.chain.pts, n = P ? P.length : 0; return n > 1 ? this.vg().findLast((w) => equal(w.a, P[n - 2]) && equal(w.b, P[n - 1])) || null : null; },
  updLast() {
    const i = this.dlg && this.dlg.querySelector("#rtnul"); if (!i) return; const w = this.lastWall(), t = w ? w.id + m2(this.lengthM(w)) : "";
    if (i.dataset.t === t) return; i.dataset.t = t; i.parentElement.hidden = !w; if (w) i.value = m2(this.lengthM(w));
  },
  lastTo(t) {
    const w = this.lastWall(), L = num(t.value); if (!w) return; const was = this.lengthM(w);
    if (!(L >= 0.1 && L <= 100)) { t.value = m2(was); return this.notify("The length must be between 0.1 and 100 metres.", true); }
    const to = circular([w.a[0] + (w.b[0] - w.a[0]) / was * L, w.a[1] + (w.b[1] - w.a[1]) / was * L]), c = this.chain;
    this.before(); w.b = to; this.chain = { start: c.start, last: to, pts: [...c.pts.slice(0, -1), to] }; this.mark = to.slice();
    this.after(""); this.modeKey(say("Wall {a}: {b} m, {c}°.", { a: this.plan.wallList.indexOf(w) + 1, b: m2(this.lengthM(w)), c: this.angle(w) }) + " " + say("Continue, or tap Finish the wall."), true);
  },
  inFeet() { return GRID === FEET; },
  updFinish() {
    this.updLast();
    const b = this.dlg && this.dlg.querySelector('[data-rt="finish"]'); if (!b) return;
    const t = this.finishKind(); if (b.dataset.t === t) return;
    b.dataset.t = t; b.hidden = !t; this.dlg.querySelector('[data-rt="next"]').hidden = !!t; b.textContent = t ? say(t) : ""; this.updTools();
  },
  finish() {
    const t = this.finishKind(); if (!t) return;
    if (this.cv) this.cv.focus({ preventScroll: true });
    if (this.chain) { this.chain = null; this.draw(); this.modeKey("Wall finished.", true); }
    else if (t === "Cancel" && this.holePart && this.floorPart) this._holes.click(this, "stop");
    else if (t === "Cancel" && this.floorPart) this._mat.surf.surfaceClick(this, "floor:stop");
    else if (t === "Cancel") { this.roomP = null; this.drawSide(); this.draw(); this.modeKey("Cancelled.", true); }
    else this.closeRoom();
  },
  // What somebody has folded out stays open when the panel is drawn again.
  fold(id, open = false) { const f = this.folds || {}; return ` data-fall="${esc(id)}"${(id in f ? f[id] : open) ? " open" : ""}`; },
  tab(f) {
    this.activeTab = f;
    this.dlg.querySelector("#rtp-rum").hidden = f !== "room";
    this.dlg.querySelector("#rtp-rita").hidden = f !== "draw";
    if (f === "room") this.drawRoom(); else this.drawDraw();
    this.updSteps();
  },
  notify(t, error) {
    if (!this.statusEl) return;
    if (this.linkNews && !error) { t = [t && say(t), this.linkNews].filter(Boolean).join(" "); this.linkNews = ""; }
    clearTimeout(this.stm); this.statusEl.textContent = t || ""; this.statusEl.classList.toggle("rtfel", !!error);
    if (t && !error) this.stm = setTimeout(() => { if (this.statusEl) this.statusEl.textContent = ""; }, 10000);
  },
  regions() {
    const h = this.k._hassLive || this.k._hass, a = (h && h.areas) || {};
    return Object.values(a).map((x) => ({ id: x.area_id, nameLabel: x.name || x.area_id })).filter((x) => x.id).sort((x, y) => byName(x.nameLabel, y.nameLabel));
  },
  homeAreas() { const h = this.k?._hassLive || this.k?._hass; return (h && h.areas) || {}; },
  /** The area a room has: { id, by }. by: found by its name, not chosen. */
  roomArea(r) { const q = linkedPlan(this.plan, this.homeAreas()).room.find((x) => x.id === r.id) || r; return { id: q.area_id || "", by: isByName(q) }; },
  /** The areas that are found by name are saved with every change, in the same step of undo (room-areas.js). */
  saveLinks() { const b = this.linksWere; this.linksWere = null; if (b) this.linkNews = this.linksSaid(settleAreas(this.plan, this.homeAreas(), b)); },
  linksSaid(news) {
    const area = (x) => (this.homeAreas()[x.area] || {}).name || x.area, name = (r) => r.nameLabel || say("The room"), own = news.filter((x) => x.sort !== "saved"), few = own.length < 4 ? own : own.filter((x) => x.sort === "taken").slice(0, 1), n = news.filter((x) => x.sort !== "taken" && !few.includes(x)).length;
    return [...few.map((x) => (x.sort === "taken" ? say("The area is already linked to {a}. Choose one area per room.", { a: name(x.other) }) : say(x.sort === "kept" ? "{a} keeps the lights in the area {b}." : "{a} gets the lights in the area {b}.", { a: name(x.room), b: area(x) }))),
      n ? say("Rooms linked to the area with the same name: {n}. They keep it when the name is changed.", { n }) : ""].filter(Boolean).join(" ");
  },
  zoneAreaSelect(id, picked, label, attr) {
    const o = this.regions(), finns = !picked || o.some((x) => x.id === picked);
    return `<label for="${id}"><span class="rtlab">${esc(label)}</span><select id="${id}" ${attr}><option value="">No area</option>
      ${o.map((x) => `<option value="${esc(x.id)}"${x.id === picked ? " selected" : ""}>${esc(x.nameLabel)}</option>`).join("")}
      ${finns ? "" : `<option value="${esc(picked)}" selected>${esc(say("{a} (not in HA)", { a: picked }))}</option>`}</select></label>`;
  },

  // The rooms of the drawing at hand are part of it and saved with it. A drawn house that is shown and not changed has its names saved by themselves.
  roomsWhose() {
    if (this.proposal) return true; const d = this.k._data; if (!d || this.example()) return true;
    return d.drawn ? this.saved != null && this.changed() : this.roomsShown === false && this.plan.room.length > 0;
  },
  roomHead() {
    const d = this.k._data, both = !this.proposal && d && !d.drawn && this.plan.room.length > 0, b = (rt, on, t) => `<button type="button" class="rtk" data-rt="${rt}" aria-pressed="${on}">${t}</button>`;
    return `<div class="rtrad" role="group" aria-label="View"><button type="button" class="rtk rtrund" data-rt="undo" aria-label="Undo" title="Undo">${icon("undo")}</button><button type="button" class="rtk rtrund" data-rt="gorom" aria-label="Redo" title="Redo">${icon("redo")}</button>${both ? b("rummina", this.mine, "Your drawing") + b("rumvisade", !this.mine, "The house shown now") : ""}</div>`;
  },
  drawMine(p) {
    const L = this.plan.room;
    p.innerHTML = `${this.roomHead()}<div class="rtrulla">${L.length ? `<p class="rtom">The rooms in your drawing. Choose the area each room has in Home Assistant, so that its lights end up in the right room.</p>
      <ul class="rtrum">${L.map((r, i) => `<li><label for="rtn${i}"><span><span class="rtlab">Name</span>${(this.plan.storeys || 1) > 1 && (r.storey || 0) !== groundStorey(this.plan) ? ` <span class="rtstd">(${esc(this.storeyName(r.storey || 0, true))})</span>` : ""}</span>
          <input id="rtn${i}" data-mine="nameLabel" data-id="${esc(r.id)}" maxlength="${LIMIT.nameLabel}" value="${esc(r.nameLabel)}" autocomplete="off"></label>
        ${this.zoneAreaSelect("rto" + i, this.roomArea(r).id, "Area in HA", `data-mine="area" data-id="${esc(r.id)}"`)}</li>`).join("")}</ul>` : `<p class="rtom">Your drawing has no rooms yet. Draw them in the step House, with the tool Room.</p>`}</div>
      <div class="rtfot">${this.proposal ? "<span></span>" : `<label class="rtrad" for="rtanvr"><input type="checkbox" id="rtanvr" data-hus="use"${this.want ? " checked" : ""}> ${this.useText()}</label>`}
      <button type="button" class="rtk sg-knapp primar" data-rt="save">Save the drawing</button></div>`;
  },
  roomListUpd() {   // after a change or an undo: the same fields, so that whoever is on the way to the next one gets there
    const p = this.dlg.querySelector("#rtp-rum"), L = [...p.querySelectorAll("[data-mine]")], R = this.plan.room; if (!this.mine) return;
    if (L.length !== 2 * R.length || L.some((x) => !R.some((r) => r.id === x.dataset.id))) { const a = this.k.shadowRoot.activeElement, rt = a && p.contains(a) && a.dataset.rt; this.drawRoom(true); const b = rt && p.querySelector(`[data-rt="${rt}"]`); if (b) b.focus(); return; }
    for (const x of L) { const r = R.find((q) => q.id === x.dataset.id); x.value = x.dataset.mine === "area" ? this.roomArea(r).id : r.nameLabel; }
    this.updTools();
  },
  drawRoom(same) {
    const k = this.k, d = k._data, p = this.dlg.querySelector("#rtp-rum");
    if (!same) this.mine = this.roomsWhose();
    this.fieldBack = []; this.fieldAgain = [];
    if (this.mine) { this.drawMine(p); this.updTools(); return; }
    const drawn = !!d.drawn, zoneAreaOf = {};
    for (const [a, r] of Object.entries(d.regions || {})) for (const g of d.roomGroups) if (g.room.includes(r) && !zoneAreaOf[g.id]) zoneAreaOf[g.id] = a;
    const partName = Object.fromEntries((d.room || []).map((r) => [r.id, r])), ground = groundStorey(d), floorName = storeyNames(d, this.k._hassLive || this.k._hass);
    const rows = d.roomGroups.map((g, i) => {
      const parts = g.room.length > 1 ? g.room.map((id) => partName[id]).filter(Boolean) : [];
      const std = drawn ? "" : g._std;
      const at = drawn && partName[g.id], vn = at && (at.storey || 0) !== ground ? floorName(at.storey || 0, true) : "";
      return `<li data-g="${esc(g.id)}"><label for="rtn${i}"><span><span class="rtlab">Name</span>${vn ? ` <span class="rtstd">(${esc(vn)})</span>` : ""}${std && std !== g.nameLabel ? ` <span class="rtstd">${esc(say("(model: {a})", { a: std }))}</span>` : ""}</span>
          <input id="rtn${i}" data-namn="${esc(g.id)}" maxlength="${LIMIT.nameLabel}" value="${esc(g.nameLabel)}" autocomplete="off"></label>
        ${this.zoneAreaSelect("rto" + i, zoneAreaOf[g.id] || "", "Area in HA", `data-omr="${esc(g.id)}"`)}
        ${parts.length ? `<details><summary>${esc(say("Room parts ({n})", { n: parts.length }))}</summary><div class="rtdelar">${parts.map((r, j) => `<label for="rtd${i}_${j}">${esc(r._std || r.id)}
          <input id="rtd${i}_${j}" data-del="${esc(r.id)}" maxlength="${LIMIT.nameLabel}" value="${esc(r.nameLabel)}" autocomplete="off"></label>`).join("")}</div></details>` : ""}</li>`;
    }).join("");
    p.innerHTML = `${this.roomHead()}<div class="rtrulla"><p class="rtom">${esc([drawn ? "The rooms in the drawn house." : "Rooms in the house model.", "The name is shown everywhere in the card, and the area gives the room its lights and sensors.", drawn ? "An empty name gives Room 1, Room 2 and so on." : "An empty name gives the name in the model."].map((s) => say(s)).join(" "))}</p>
      ${drawn ? `<p class="rtom">A room and an area with the same name are linked by themselves.</p>` : ""}
      ${d.roomGroups.length ? `<ul class="rtrum">${rows}</ul>` : `<p class="rtom">The house has no rooms yet. Open Draw the house and choose Start from … → Add the rectangle.</p>`}</div>
      <div class="rtfot">${drawn ? "<span></span>" : `<button type="button" class="rtk" data-rt="rumater">Restore the model's names and areas</button>`}<span></span>
      <button type="button" class="rtk sg-knapp primar" data-rt="rumspara">Save the rooms</button></div>`;
    this.updTools();
  },
  async roomSave(back) {
    const k = this.k, d = k._data, p = this.dlg.querySelector("#rtp-rum"), button = p.querySelector('[data-rt="rumspara"]');

    const rent = (v) => v.replace(/[\u0000-\u001f]/g, "").trim().slice(0, LIMIT.nameLabel);
    const start = (s) => { const o = [...s.options].find((x) => x.defaultSelected); return o ? o.value : ""; };
    const nameLabel = {}, part = {}, zoneArea = {};
    if (!back) {
      for (const i of p.querySelectorAll("[data-namn]")) if (i.value !== i.defaultValue) nameLabel[i.dataset.namn] = rent(i.value);
      for (const i of p.querySelectorAll("[data-del]")) if (i.value !== i.defaultValue) part[i.dataset.del] = rent(i.value);

      const usr = {};
      for (const s of p.querySelectorAll("[data-omr]")) {
        s.removeAttribute("aria-invalid");
        if (s.value !== start(s)) zoneArea[s.dataset.omr] = { from: start(s), to: s.value };
        if (s.value) (usr[s.value] ||= []).push(s);
      }
      const double = Object.values(usr).find((l) => l.length > 1);
      if (double) {
        for (const s of double) s.setAttribute("aria-invalid", "true");
        const nm = double.map((s) => (d.roomGroups.find((g) => g.id === s.dataset.omr) || {}).nameLabel).join(" and ");
        this.notify(say("The same area is selected for {a}. Choose one area per room.", { a: nm }), true); double[0].focus(); return;
      }
      if (!Object.keys(nameLabel).length && !Object.keys(part).length && !Object.keys(zoneArea).length) { this.notify("Nothing has changed."); return; }
    } else if (!(await ask(this.k, { title: "Reset all rooms?", text: this.inBrowser ? "All rooms get the model's names and areas back, in this browser." : "All rooms get the model's names and areas back, on all screens.", ja: "Reset the rooms", dangerous: true }))) return;
    block(button, true, true);
    try {
      if (d.drawn) {
        const assign = (r) => { if (r.id in nameLabel) r.nameLabel = nameLabel[r.id]; if (r.id in zoneArea) chooseArea(r, zoneArea[r.id].to); };
        await theShape(); const first = await this.fromFile(null), areas = this.homeAreas(); let news = [];
        let v = await k._others(PLAN_KEY, (w) => { const start = first && !w.wallList.length; if (start) w = JSON.parse(JSON.stringify(first)); const were = areasBefore(w, areas); for (const r of w.room) { assign(r); if (r.id in zoneArea && r.area_id) for (const q of w.room) if (q !== r && q.area_id === r.area_id) q.area_id = null; } news = settleAreas(w, areas, were); if (start) return { write: normPlan(w) }; }, planForm);
        v = k._plan = planForm(v); this.linkNews = this.linksSaid(news);
        const now = new Map(v.room.map((r) => [r.id, r])), link = (r) => { const q = now.get(r.id); if (q) for (const f of ["area_id", "noArea", "areaByName"]) if (f in q) r[f] = q[f]; else delete r[f]; };

        if (this.plan) { for (const r of this.plan.room) { assign(r); link(r); } const sp = JSON.parse(this.saved); for (const r of sp.room || []) { assign(r); link(r); } this.saved = JSON.stringify(sp); }
        d.regions = {};
        linkedPlan(v, areas).room.forEach((r, i) => {
          const nm = r.nameLabel || say("Room {n}", { n: i + 1 }), g = d.roomGroups.find((q) => q.id === r.id), rr = d.room.find((q) => q.id === r.id);
          if (g) g.nameLabel = nm; if (rr) rr.nameLabel = nm; if (r.area_id) d.regions[r.area_id] = r.id;
        });
      } else {

        const std = d._stdRegions || {}; let o = null;
        await theShape();
        k._plan = await k._others(PLAN_KEY, (v) => {
        if (!back) {
          o = Object.assign({}, v.regions || std);
          for (const [gid, x] of Object.entries(zoneArea)) {
            const g = d.roomGroups.find((q) => q.id === gid); if (!g) continue;
            const room = (x.from && g.room.includes(o[x.from]) && o[x.from]) || g.room[0];
            if (x.from && g.room.includes(o[x.from])) delete o[x.from];
            if (x.to) o[x.to] = room;
          }
          if (Object.keys(o).length === Object.keys(std).length && Object.entries(o).every(([a, r]) => std[a] === r)) o = null;
        }
        v.regions = o;
        }, planForm);
        k._plan = planForm(k._plan);
        if (this.plan) this.plan.regions = o;
        await k._others(NAME_KEY, (N) => {
        for (const g of d.roomGroups) {
          if (back) delete N["rum:" + g.id]; else if (g.id in nameLabel) { const n = nameLabel[g.id]; if (!n || n === g._std) delete N["rum:" + g.id]; else N["rum:" + g.id] = n; }
          for (const id of g.room) {
            const r = d.room.find((q) => q.id === id);
            if (back) delete N["rumdel:" + id]; else if (id in part) { const x = part[id]; if (!r || !x || x === r._std) delete N["rumdel:" + id]; else N["rumdel:" + id] = x; }
          }
        }
        });
        await k._nameRead(true);
      }
      k._roomNameUpd();
      this.drawRoom();
      this.notify(this.inBrowser ? (back ? "The model's names and areas are back, in this browser." : "The rooms are saved in this browser.") : back ? "The model's names and areas are back, on all screens." : "The rooms are saved and apply to all screens.");
      this.dlg.querySelector('#rtp-rum [data-rt="rumspara"]').focus();
    } catch (e) {
      k._error("drawing tool (rooms)", e);
      block(button, false);
      this.notify(say("Could not save everything ({a}). Close and reopen Rooms to see what was saved, and try again.", { a: why(e) }), true);
    }
  },

  /** A house that came as a ready-made file with its drawing is drawn from there until a drawing of its own is saved. */
  async fromFile(p) { const file = this.k._data; return file?.drawing && !this.example() ? (await import("./house-changes.js")).startFrom(p, file) : p; },
  cannon(p) { const d = this.drawingPart(p); return JSON.stringify(Object.assign(d, { room: d.room.map(({ noArea, areaByName, ...r }) => Object.assign(r, { nameLabel: 0, area_id: 0, noArea: 0 })) })); },
  collisionAway() { this.other = null; if (this.collisionEl) { this.collisionEl.hidden = true; this.collisionEl.innerHTML = ""; } },
  collisionShow(now) {
    this.other = now; this.notify(""); this.collisionEl.hidden = false;
    this.collisionEl.innerHTML = '<p role="alert">Not saved. The drawing has been changed on another screen since you opened this one. If you save yours, the other screen\'s changes are lost.</p><button type="button" class="rtk" data-rt="krockhamta">Show the other</button><button type="button" class="rtk" data-rt="krockspara">Save mine anyway</button>';
    this.collisionEl.querySelector("button").focus();
  },
  collisionRetrieve() {
    const now = this.other; if (!now) return; this.draftNow(); this.drafts?.aside(); this.collisionAway(); this.before(); this.restore(JSON.stringify(this.drawingPart(now))); this.plan.regions = now.regions; this.groundWas = null;
    this.saved = JSON.stringify(this.drawingPart(this.plan)); this.base = this.cannon(now); this.storey = Math.min(this.storey, (this.plan.storeys || 1) - 1);
    this.after("The other screen's drawing is shown. Undo restores yours."); this.dlg.querySelector("#rth").focus();
  },
  drawingPart(p) { return { ...(p.origin && { origin: p.origin }), nameLabel: p.nameLabel, use: p.use, north: p.north, roof: p.roof, roofPitch: p.roofPitch, ridge: p.ridge, ceilHeight: p.ceilHeight, groundLevel: p.groundLevel ?? null, storeys: p.storeys || 1, bodyList: p.bodyList, wallList: p.wallList, room: p.room, openings: p.openings || [], underlay: p.underlay || [], plot: p.plot || null, mark: p.mark || [], deck: p.deck || [], lines: p.lines || [], tree: p.tree || [], height: p.height || [], beds: p.beds || [], building: p.building || { type: "villa", tr: 0 }, shell: p.shell || null, trim: p.trim || null, measure: p.measure || null, kept: p.kept || null, ...(p.origin && { origin: p.origin }), ...(p.brought && { brought: p.brought }), ...(p.proposal && { proposal: p.proposal }) }; },
  /** The drawing with nothing drawn in it. What says which home it is stays: its name, north, house or apartment, whether it is shown, and the picture that lies under the ground floor. */
  emptied() {
    const { nameLabel, use, north, building, underlay, origin } = this.plan;
    return this.drawingPart(normPlan({ nameLabel, use, north, building, origin, underlay: (underlay || []).filter((u) => u.storey < 1) }));
  },
  // Whether the drawing is shown is asked at the foot until it is. After that it is under File, and the drawing has the room.
  useHtml() { return this.proposal ? "" : `<label class="rtrad" for="rtanv"><input type="checkbox" id="rtanv" data-hus="use"${this.want ? " checked" : ""}> ${this.useText()}</label>`; },
  useText() { return esc(say(this.inBrowser ? "Show my drawing in 3D" : "Show my drawing in 3D (on all screens)")); },
  drawDraw() {
    const p = this.dlg.querySelector("#rtp-rita"), pl = this.plan, lgh = isApartment(pl);
    if (!this.tools) this.tools = "wall";
    const empty = !pl.wallList.length && !pl.room.length;
    // Where a drawing begins is asked first while it is empty, and lies near the end after that.
    const start = `<details class="rtlv rtbf"${this.fold("start", empty)}><summary>Start from …</summary>
        ${this.regions().length ? `<fieldset><legend>Rooms from your areas</legend><p class="rthj" id="rtomrh">A first drawing with a room for each area in Home Assistant, and its lights. Then drag the walls right.</p><button type="button" class="rtk" data-rt="areas" aria-describedby="rtomrh">Draw rooms from my areas …</button></fieldset>` : ""}
        ${lgh ? "" : `<fieldset><legend>From the map</legend><p class="rthj" id="rtkarth">The outline of your house on OpenStreetMap as outside walls. You see what is sent, and nothing is fetched until you say yes.</p><button type="button" class="rtk" data-rt="map" aria-describedby="rtkarth">Start from the map …</button></fieldset>`}
        ${this.haveHtml()}
        <fieldset class="rtul"><legend>Underlay to trace</legend></fieldset>
        <fieldset class="rtvf" hidden><legend>Walls from the image</legend></fieldset>
        <fieldset><legend>Start with a rectangle</legend><p class="rthj">Create four walls and one room. Enter width and depth in metres (1–100), then choose the room’s Home Assistant area.</p>
          <div class="rtpar"><label for="rtrb">Width<input id="rtrb" data-unit="m" inputmode="decimal" value="10" autocomplete="off"></label><label for="rtrd">Depth<input id="rtrd" data-unit="m" inputmode="decimal" value="8" autocomplete="off"></label></div>
          <button type="button" class="rtk" data-rt="rekt">Add the rectangle</button></fieldset>
        <fieldset class="rtdk" hidden><legend>Rooms from the vacuum map</legend></fieldset>
        <fieldset class="rtvi"><legend>Walls from a drawing file</legend></fieldset>
        <fieldset><button type="button" class="rtk" data-rt="clear">Clear the drawing</button></fieldset></details>`;
    p.innerHTML = `<div class="rtrita" data-lage="${this.krMode || ""}"><div class="rtyta">
        <div class="rtrad" role="group" aria-label="View">
          <button type="button" class="rtk rtrund" data-rt="undo" aria-label="Undo" title="Undo">${icon("undo")}</button><button type="button" class="rtk rtrund" data-rt="gorom" aria-label="Redo" title="Redo">${icon("redo")}</button><button type="button" class="rtk rtrund" data-rt="log" aria-haspopup="dialog" aria-label="What you have changed" title="What you have changed">${icon("tasks")}</button>
          <button type="button" class="rtk rtrund" data-rt="zut" aria-label="Zoom out">${icon("minus")}</button><button type="button" class="rtk rtrund" data-rt="zin" aria-label="Zoom in">${icon("plus")}</button><button type="button" class="rtk rtrund" data-rt="adapt" aria-label="Show full drawing"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg><span class="rtlang">Show full drawing</span></button><button type="button" class="rtk rtrund" data-rt="r3" aria-pressed="false" aria-controls="r3vy" aria-label="3D side by side"><span class="rtlang">3D side by side</span><span class="rtkor">3D</span></button><button type="button" class="rtk" data-rt="freehand" aria-pressed="${!!this.freehand}">Draw without snapping</button></div>
        <canvas class="rtcv" id="rtcv" tabindex="0" role="application" aria-roledescription="drawing canvas" aria-label="Drawing area" aria-describedby="rthjalp rtlage"></canvas><div class="r3vy" id="r3vy" hidden></div>
      </div><div class="rtsida" data-lage="${this.krMode || ""}">
        <label class="rtvanl" for="rtvan">Floors<select id="rtvan"></select></label>
        <div class="rtverk" role="group" aria-label="Drawing tools">
          <button type="button" class="rtk" data-vk="wall">Wall</button><button type="button" class="rtk" data-vk="room">Room</button><button type="button" class="rtk" data-vk="door">Door</button><button type="button" class="rtk" data-vk="windowPane">Window</button><button type="button" class="rtk" data-vk="choose"><span class="rtlang">Select and move</span><span class="rtkor">Select</span></button></div>
        <div class="rtvh"><p class="rthj" id="rtverkh" role="status"></p><button type="button" class="rtk" data-rt="toolchoose" hidden></button></div>
        <label class="rtnul" for="rtnul" hidden>Length of the last wall (m)<input id="rtnul" inputmode="decimal" autocomplete="off"></label>
        <fieldset class="rtforslag" hidden><legend>Suggested rooms</legend></fieldset>
        <fieldset hidden class="rtcompare"></fieldset>
        <fieldset class="rtval"><legend>Selected</legend></fieldset>
        <div class="rtgrupp rtreview" hidden></div>
        <div class="rtgrupp rtleft" hidden></div>
        <div class="rtgrupp">
        <details class="rtlv rthela"${this.fold("hela")}${this.selected ? "" : " hidden"}><summary>${esc(say(lgh ? "The whole home" : "The whole house"))}</summary></details>
        ${empty ? start : ""}
        <details class="rtlv rtvad"${this.fold("vad")}><summary>What are you drawing?<small>${lgh ? "Apartment" : "House or townhouse"}</small></summary>
        <fieldset class="rtbyg">
          <label class="rtkort${lgh ? "" : " rtpa"}" for="rtbv"><input type="radio" id="rtbv" name="rtbyg" data-hus="building" value="villa"${lgh ? "" : " checked"}><span><b>House or townhouse</b><span class="rthj">With roof and plot around the house.</span></span></label>
          <label class="rtkort${lgh ? " rtpa" : ""}" for="rtbl"><input type="radio" id="rtbl" name="rtbyg" data-hus="building" value="apartment"${lgh ? " checked" : ""}><span><b>Apartment</b><span class="rthj">Residence only: no roof, no plot. Balcony and walls facing neighbours can be marked.</span></span></label>
          ${lgh ? `<label for="rttr">Floors up<input id="rttr" data-hus="tr" inputmode="numeric" value="${esc(String(pl.building.tr))}" autocomplete="off" aria-describedby="rttrh"></label><p class="rthj" id="rttrh">0 = ground floor. The neighbourhood is seen from this height.</p>` : ""}</fieldset></details>
        <details class="rtlv"${this.fold("hus")}><summary>Name, ceiling height and north</summary><fieldset aria-label="Name, ceiling height and north">
          <label for="rthn">Name<input id="rthn" data-hus="nameLabel" maxlength="${LIMIT.nameLabel}" value="${esc(pl.nameLabel)}" placeholder="${lgh ? "My home" : "My house"}" autocomplete="off"></label>
          <div class="rtpar"><label for="rtth">Ceiling height (m)<input id="rtth" data-hus="ceilHeight" inputmode="decimal" value="${esc(number(pl.ceilHeight, 2))}" autocomplete="off"></label>${lgh ? "" : `
          <label for="rtgl">Floor above the ground (cm)<input id="rtgl" data-hus="groundLevel" inputmode="decimal" value="${esc(number(-100 * groundLevel(pl), 0))}" autocomplete="off" aria-describedby="rtglh"></label>`}</div><div class="rtceil">${told.ceilingHtml(pl.bodyList?.[0])}</div>
          ${lgh ? "" : `<p class="rthj" id="rtglh">From 0 to 150. Decks by the house, stairs, lights and everything on the plot follow.</p>`}
          <div class="rtpar"><label for="rtnorr">North on the drawing<select id="rtnorr" data-hus="north">${steps(pl.north, northText)}</select></label>
          <label for="rtnorg">Angle (degrees)<input id="rtnorg" data-hus="northAngle" inputmode="decimal" value="${esc(deg(turn(pl.north)))}" autocomplete="off"></label></div>
          <p class="rthj" id="rtsun"${sunWords(this.sunNow()) ? "" : " hidden"}>${esc(sunWords(this.sunNow()))}</p>
          <p class="rthj">${lgh ? "North controls where the sun is in 3D and when it shines in through the windows. Walls facing a neighbour or stairwell and the balcony you choose on the wall or room (Select and move)." : "North controls where the sun is in 3D. You choose the roof in the Roof on top mode."}</p></fieldset></details>
        <details class="rtlv"${this.fold("van")}><summary>${lgh ? "Plan" : "Floors"}<small class="rtvann"></small></summary><fieldset aria-label="Floors"><p class="rthj">${lgh ? "A multi-level apartment is drawn one floor at a time; the floor below is shown dashed to draw against. With lowered walls in 3D the lower floor is visible." : "Draw one floor at a time; the floor below is shown dashed to trace. Indoors in 3D shows the ground floor."}</p>
          <div class="rtrad"><button type="button" class="rtk" data-rt="vankopia">${lgh ? "New level with the same walls" : "New floor with the same walls"}</button><button type="button" class="rtk" data-rt="vanny">${lgh ? "New empty floor" : "New empty floor"}</button>
          <button type="button" class="rtk" data-rt="vanbort">${lgh ? "Remove the top level" : "Remove the top floor"}</button></div></fieldset></details>
        ${lgh ? `<details class="rtlv"${this.fold("grannskap")}><summary>The neighbourhood</summary><fieldset class="rtgrann"></fieldset></details>` : ""}
        <details class="rtlv rtkr"${this.fold("byggnader", (pl.bodyList || []).length > 1)}><summary>More buildings</summary><fieldset class="rtkropp"></fieldset></details>
        <details class="rtlv"${this.fold("mat")}><summary>Measuring guide</summary><div class="rtfas rtmch"></div><fieldset class="rtmg-f"></fieldset></details>
        <details class="rtlv"${this.fold("listor")}><summary>List of walls, rooms, doors and windows</summary><button type="button" class="rtk" data-rt="drawing-find" aria-expanded="false">Find</button><div class="rtfind"></div><div class="rtlistor"></div><button type="button" class="rtk" data-rt="unlinked">Things without a device …</button><div class="rtunlinked"></div></details>
        <details class="rtlv"${this.fold("andra")}><summary>Other houses</summary><fieldset class="rthus-f"></fieldset></details>
        ${empty ? "" : start}
        <details class="rtlv"${this.fold("fil")}><summary>File</summary><fieldset aria-label="File">${this.shown ? this.useHtml() : ""}<div class="rtrad"><button type="button" class="rtk" data-rt="export">Save as file</button><button type="button" class="rtk" data-rt="ifc" aria-describedby="rtifch">Save as IFC</button><button type="button" class="rtk" data-rt="trades" aria-expanded="false" aria-controls="tradefiles">Room table and DXF</button><button type="button" class="rtk" data-rt="import">Open file</button><button type="button" class="rtk" data-rt="names">Drawings with a name …</button><button type="button" class="rtk" data-rt="proposals">Proposals of the house …</button><input type="file" id="rtfil" accept=".json,application/json" hidden><input type="file" id="rtulk" accept="image/*" capture="environment" hidden><input type="file" id="rtulv" accept="image/*" hidden></div>
          <p class="rthj">${esc(say(lgh ? "The file (JSON) contains the drawing: walls, rooms, doors, windows, balcony, neighbour walls and the underlay images." : "The file (JSON) contains the drawing: walls, rooms, doors, windows, roof and the underlay images.") + " " + say("Share it with someone else, or save a copy before you change much."))}</p>
          <div hidden id="tradefiles"></div>
          <p class="rthj" id="rtifch">IFC is for other drawing programs. It has the walls, rooms and their names, doors, windows, floors, a simple roof, and furniture as boxes. It never has the names of devices, the name of the home or an address. The plot, colours, cameras and underlay images are not in it.</p></fieldset></details>
        <details class="rtlv rthjf"${this.fold("hjalp")}><summary>Help</summary><fieldset aria-label="Help">${inSteps(`<p class="rthj" id="rthjalp"><span><span class="rthus">Drag to draw a wall or a room, or tap the grid to place points. Hold Alt while dragging or choose Draw without snapping for free placement. Drag a door or window along the wall to move it. When walls enclose an area, a room is suggested beside the drawing.</span><span class="rttomt">Drag to draw the plot boundary, a surface, a deck or a flowerbed, or tap the grid to place the corners.</span></span> <span class="rtfing">Move the view and zoom with two fingers.</span><span class="rtmus">Drag with Shift or with the middle button to move the view, scroll to zoom. Keyboard: the arrow keys move the cursor 10 cm (with Shift 1 m), Enter places a point, Esc finishes, Delete removes the selected one, Ctrl+Z undoes, Page Up/Page Down switches floor. <span class="rthus">1 = Wall, 2 = Room, 3 = Select, 4 = Door, 5 = Window.</span> <span class="rthus">S = Split the selected wall.</span> <span class="rthus">B = Bend the selected wall.</span><span class="rttomt">1 = Plot line, 2 = Ground, 3 = Deck, 4 = Fence and hedge, 5 = Tree, 6 = Height.</span></span></p>`)}</fieldset></details></div>
      </div></div>
      <div class="rtfot">${this.shown ? "" : this.useHtml()}
        <button type="button" class="rtk" data-rt="finish" hidden>Finish the wall</button><button type="button" class="rtk" data-rt="next" aria-hidden="true">Next</button><button type="button" class="rtk sg-knapp primar" data-rt="save">Save the drawing</button></div>`;
    if (globalThis.matchMedia?.("(max-width:860px),(max-height:500px)").matches) p.querySelector('[data-rt="r3"]').setAttribute("aria-label", say("Show in 3D"));   // one place for both (draw3d.js)
    this.cv = p.querySelector("#rtcv"); this.modeEl.textContent = "";
    this.listenCanvas();
    const hasFile = (e) => [...((e.dataTransfer && e.dataTransfer.types) || [])].includes("Files");
    p.ondragover = (e) => { if (hasFile(e)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } };
    p.ondrop = (e) => { if (hasFile(e)) { e.preventDefault(); this.openAny({ files: e.dataTransfer.files }); } };
    if (this.ro) this.ro.disconnect();
    this.ro = new ResizeObserver(() => { this.refit(); this.draw(); });   // the whole drawing stays whole, a view of one's own stays as it is
    this.ro.observe(this.cv);
    if (!this.view) this.adapt();
    this.tallySuggestion(); this.updTools(); this.updStorey(); this.drawSide(); this.draw(); this.r3Init();
  },

  turnedOn(x) { return (x.storey || 0) === this.storey; },
  vg() { return this.plan.wallList.filter((w) => this.turnedOn(w)); },
  rm() { return this.plan.room.filter((r) => this.turnedOn(r)); },
  op() { const ids = new Set(this.vg().map((w) => w.id)); return this.plan.openings.filter((o) => ids.has(o.wall)); },
  storeyName(i, low) { return storeyNames(this.plan, this.k._hassLive || this.k._hass)(i, low); },
  updStorey() {
    const n = Math.max(this.plan.storeys || 1, ...(this.plan.bodyList || []).slice(1).map((k) => k.storeys)); if (this.storey > n - 1) this.storey = n - 1;
    const s = this.dlg.querySelector("#rtvan"); s?.closest?.(".rtvanl")?.classList.toggle("rtone", n < 2); if (s) s.innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i}"${i === this.storey ? " selected" : ""}>${esc(this.storeyName(i))}</option>`).join("");
    const b = this.dlg.querySelector('[data-rt="vanbort"]'); block(b, n < 2);
    const c = this.dlg.querySelector(".rtvann"); if (c) c.textContent = String(n);
    for (const x of this.dlg.querySelectorAll('[data-rt="vanny"],[data-rt="vankopia"]')) block(x, n >= LIMIT.storeys);
  },
  swapStorey(i) {
    const n = this.plan.storeys || 1; i = Math.max(0, Math.min(n - 1, i)); if (i === this.storey) return;
    this.storey = i; this.selected = null; this.chain = null; this.roomP = null; this.floorPart = null; this.ulCancel();
    this.tallySuggestion(); this.updStorey(); this.drawSide(); this.draw();
    const v = this.vg().length, r = this.rm().length;
    this.modeKey(say("{a}: {b}, {c}.", { a: this.storeyName(i), b: say(v === 1 ? "one wall" : "{n} walls", { n: v }), c: say(r === 1 ? "one room" : "{n} rooms", { n: r }) }) + (i > 0 ? " " + say("The floor below is shown dashed.") : ""), true);
  },
  newStorey(copyOf) {
    const pl = this.plan, n = pl.storeys || 1; if (n >= LIMIT.storeys) return this.notify(say("At most {n} floors.", { n: LIMIT.storeys }), true);
    const from = pl.wallList.filter((w) => (w.storey || 0) === n - 1 && !w.body);
    if (copyOf && !from.length) return this.notify("The top floor has no walls to copy. Choose New empty floor.", true);
    if (copyOf && pl.wallList.length + from.length > LIMIT.wallList) return this.notify(say("At most {n} walls.", { n: LIMIT.wallList }), true);
    this.before(); pl.storeys = n + 1; this.storey = n;
    if (copyOf) for (const w of from) pl.wallList.push({ id: this.newItemId("v", pl.wallList), a: w.a.slice(), b: w.b.slice(), t: w.t, ...(arcOf(w) ? { arc: w.arc } : {}), storey: n });
    this.selected = null; this.chain = null; this.roomP = null;
    this.after(""); this.updStorey();
    this.notify((copyOf ? say("{a} added with {b} copied from the floor below.", { a: this.storeyName(n), b: say(from.length === 1 ? "one wall" : "{n} walls", { n: from.length }) }) : say("{a} added.", { a: this.storeyName(n) })) + " " + (copyOf ? say("Turn the areas into rooms under Suggested rooms.") : say("Draw walls following the dashed floor below.")));
  },
  async takeAwayStorey() {
    const pl = this.plan, n = pl.storeys || 1; if (n < 2) return;
    const top = n - 1, v = pl.wallList.filter((w) => w.storey === top && !w.body), r = pl.room.filter((q) => q.storey === top && !q.body);
    if ((v.length || r.length) && !(await ask(this.k, { title: say("Remove {a}?", { a: this.storeyName(top) }), text: say("{a} walls and {b} rooms will be removed. You can undo until you close.", { a: v.length, b: r.length }), ja: "Remove the floor", dangerous: true }))) return;
    this.before(); const ids = new Set(v.map((w) => w.id));
    pl.wallList = pl.wallList.filter((w) => !v.includes(w)); pl.room = pl.room.filter((q) => !r.includes(q)); pl.openings = pl.openings.filter((o) => !ids.has(o.wall));
    pl.underlay = (pl.underlay || []).filter((u) => u.storey !== top); this.ulCancel();
    pl.storeys = n - 1; if (this.storey >= n - 1) this.storey = n - 2; this.selected = null; this.chain = null; this.roomP = null;
    this.after(say("{a} removed.", { a: this.storeyName(top) })); this.updStorey();
  },
  updTools() {
    const files = this.tradeFiles;
    if (files) {
      this.tradeFiles = null;
      files.hidden = true; files.replaceChildren();
      this.dlg.querySelector('[data-rt="trades"]')?.setAttribute("aria-expanded", "false");
    }
    this.keepDraft(); this._prop?.show(this);
    for (const b of this.dlg.querySelectorAll("[data-vk]")) b.setAttribute("aria-pressed", String(b.dataset.vk === this.tools));
    this.updHint();
    const a = this.dlg.querySelector('[data-rt="undo"]'), g = this.dlg.querySelector('[data-rt="gorom"]');
    block(a, !this.canUndo()); block(g, !this.forward.length); block(this.dlg.querySelector('[data-rt="log"]'), !this.hist.length && !this.forward.length);
    const u = this.dlg.querySelector('#rtp-rum [data-rt="undo"]'), r = this.dlg.querySelector('#rtp-rum [data-rt="gorom"]');
    if (u && r && this.activeTab === "room") { block(u, !this.canUndo()); block(r, !(this.mine ? this.forward : this.fieldAgain).length); }
  },
  /** What the tool does. When a door or a window is chosen and its tool is still on, the next tap sets another one: that is said, with the way out beside it. */
  updHint() {
    this.r3Follow();
    const h = this.dlg.querySelector("#rtverkh"), b = this.dlg.querySelector('[data-rt="toolchoose"]'), on = this.selected && this.selected.type === "opening" && STILL_ON[this.tools], ht = on ? say(on[0]) : TOOL_HINT[this.tools] || "";
    if (h && h.dataset.t !== ht) { h.dataset.t = ht; h.textContent = ht; }
    if (b) { b.hidden = !on; if (on) b.textContent = say(on[1]); }
    if (h) h.hidden = !!this.selected && !on && (this.tools === "choose" || this.selected !== this.hintOver);   // something is chosen: what can be done with it comes first, but a tool that was just taken says what it does
  },
  fieldsOnly() { return this.activeTab === "room" && !this.mine; },
  canUndo() { return this.fieldsOnly() ? this.fieldBack.length > 0 : !!(this.hist.length || this.chain || this.roomP || this._prop?.canTakeBack(this)); },
  fieldStep(from, to, back) {   // the names and areas of the house that is shown: what was written, field by field
    const x = from.pop(); if (!x) return this.notify(back ? "Nothing to undo." : "Nothing to redo.");
    const el = this.dlg.querySelector("#" + x.id); el.value = el.dataset.now = back ? x.from : x.to; el.removeAttribute("aria-invalid"); to.push(x);
    this.updTools(); this.notify(say(back ? "Undone: {a}." : "Redone: {a}.", { a: told.fieldText(el, x) }));
  },

  before() { const now = JSON.stringify(this.drawingPart(this.plan)); this.hist.push(now); (this.stepTimes ||= new Map()).set(now, Date.now()); if (this.hist.length > HIST) this.stepTimes.delete(this.hist.shift()); this.forward = []; this.linksWere = areasBefore(this.plan, this.homeAreas()); this.roomsWere = this.plan.room.map((r) => r.id); this.sensorsWere = this.sensorRooms(); this.merged = null; },
  restore(s) { const x = JSON.parse(s); Object.assign(this.plan, x); if (!x.origin) delete this.plan.origin; if (!("origin" in x)) delete this.plan.origin; if (!x.brought) delete this.plan.brought; if (!x.proposal) delete this.plan.proposal; this._prop?.restored(this); if (this.many) this.many = new Set(this.plan.wallList.map((w) => w.id).filter((id) => this.many.has(id))); this.linksWere = this.sensorsWere = this.merged = null; this.linkNews = ""; this.selected = null; this.chain = null; this.roomP = null; if (!this.ul()) this.ulCancel(); },
  undo() {
    if (this.fieldsOnly()) return this.fieldStep(this.fieldBack, this.fieldAgain, true);
    if (this.roomP) {   // half drawn: the last corner, not the room before it
      this.roomP.pop(); const n = this.roomP.length; if (!n) this.roomP = null;
      this.drawSide(); this.draw(); this.updTools(); return this.modeKey(n ? say(n === 1 ? "The last corner is removed. One is left." : "The last corner is removed. {n} are left.", { n }) : "Cancelled.", true);
    }
    const c = this.chain, n = this.plan.wallList.length, lw = this.lastWall();
    if (c && c.pts.length < 2) { this.chain = null; this.draw(); this.updTools(); return this.modeKey("Cancelled.", true); }
    if (!this.hist.length && this._prop?.canTakeBack(this)) return this._prop.undoChoice(this);
    if (!this.hist.length) return this.notify("Nothing to undo."); this.selectedWas = this.selected; this.forward.push(JSON.stringify(this.drawingPart(this.plan))); this.restore(this.hist.pop());
    if (c && this.plan.wallList.length === n - 1) { const pts = c.pts.slice(0, -1); this.chain = c.pulled && pts.length < 2 ? null : { start: c.start, last: pts[pts.length - 1], pts, pulled: c.pulled }; }   // the next wall goes on from where the removed one began
    else if (lw && this.plan.wallList.length === n) { const w = this.plan.wallList.find((x) => x.id === lw.id); if (w && equal(w.a, lw.a)) this.chain = { start: c.start, last: w.b.slice(), pts: [...c.pts.slice(0, -1), w.b.slice()] }; }
    told.stepped(this, this.forward[this.forward.length - 1], true);
  },
  /** What a step did, for the list of changes (drawer-log.js). */
  stepTold(a, b) { return told.toldOf(this, a, b); },
  doAbout() { if (this.fieldsOnly()) return this.fieldStep(this.fieldAgain, this.fieldBack, false); if (!this.forward.length) return this.notify("Nothing to redo."); this.selectedWas = this.selected; this.hist.push(JSON.stringify(this.drawingPart(this.plan))); this.restore(this.forward.pop()); told.stepped(this, this.hist[this.hist.length - 1], false); },
  /** The doors and windows that still have room in their wall. One that has none goes away, and that is said: "" when all are left. */
  openingsFit() {
    const pl = this.plan, had = pl.openings, walls = new Map(pl.wallList.map((w) => [w.id, w])), high = new Map(had.filter((o) => walls.has(o.wall) && wantsUp(pl, o, walls.get(o.wall))).map((o) => [o.id, o.sill + o.height]));
    pl.openings = normPlan({ ceilHeight: pl.ceilHeight, storeys: pl.storeys, bodyList: pl.bodyList, roof: pl.roof, roofPitch: pl.roofPitch, ridge: pl.ridge, building: pl.building, wallList: pl.wallList, room: pl.room, openings: had }).openings;
    const was = new Map(had.map((o) => [o.id, o])), left = new Set(pl.openings.map((o) => o.id)), n = had.filter((o) => walls.has(o.wall) && !left.has(o.id)).length;
    const lower = !n && pl.openings.some((o) => high.has(o.id) && o.sill + o.height < high.get(o.id) - 0.005 && !wantsUp(pl, o, walls.get(o.wall)));
    // what a roof, a ceiling or a wall that became lower did to the doors and windows is said, whatever it was that changed
    const down = n ? [] : pl.openings.filter((o) => { const q = was.get(o.id); return o.height < q.height - 0.005 || (o.sill || 0) < (q.sill || 0) - 0.005; }), how = (s, t) => say(down.length === 1 ? s : t, { n: down.length });
    if (lower && down.length === 1 && pl.wallList.some((w) => (w.storey || 0) > (walls.get(down[0].wall).storey || 0))) return say("A window can no longer go up through the floor above and was made lower. Undo brings it back.");
    if (down.length) return how("The wall is lower now where a door or window sits, so it was moved down or made lower. Undo brings it back.", "The walls are lower now where {n} doors and windows sit, so they were moved down or made lower. Undo brings them back.");
    return n ? say(n === 1 ? "A door or window no longer fits in its wall and was removed. Undo brings it back." : "{n} doors and windows no longer fit in their wall and were removed. Undo brings them back.", { n }) : "";
  },
  /** The room that each door or window with a sensor opens into: { id of the opening: the room }. */
  sensorRooms() { if (!this.openingRoom) return new Map(); const walls = new Map(this.plan.wallList.map((w) => [w.id, w])); return new Map(this.plan.openings.filter((o) => o.ent && walls.has(o.wall)).map((o) => [o.id, this.openingRoom(o, walls.get(o.wall))])); },
  /** A sensor that is in another room than before the change, though both rooms were there: said, since its door or window is still where it was. */
  sensorsSaid() {
    const was = this.sensorsWere; this.sensorsWere = null; if (!was) return ""; const ids = new Set(this.plan.room.map((r) => r.id)), old = new Set(this.roomsWere || []);
    const moved = [...this.sensorRooms()].filter(([id, r]) => { const b = was.get(id); return r && b && b.id !== r.id && ids.has(b.id) && old.has(r.id); });
    if (!moved.length) return "";
    const last = this.hist?.[this.hist.length - 1], before = Object.assign(Object.create(this), { plan: last ? { ...this.plan, ...JSON.parse(last) } : this.plan });   // called what it was called before: "Window in Kitchen", not by the room it has come to
    return moved.map(([id, r]) => say("The sensor of {a} is now in {b}.", { a: before.openingName(before.plan.openings.find((o) => o.id === id) || this.plan.openings.find((o) => o.id === id)), b: r.nameLabel || say("another room") })).join(" ");
  },
  /** What a change made too small to be there, as a sentence or "": a wall between two corners that became one, with its doors, and a room of nothing. The drawing could not be saved with them. */
  tooSmall() {
    const pl = this.plan, m = this.merged || { walls: 0, rooms: 0, openings: 0 }, n = pl.room.length; this.merged = null;
    pl.room = pl.room.filter((r) => Math.abs(surface(r.p)) >= 0.25); m.rooms += n - pl.room.length;
    const l = [["walls", "walls: {n}"], ["rooms", "rooms: {n}"], ["openings", "doors and windows: {n}"]].filter(([k]) => m[k]).map(([k, t]) => say(t, { n: m[k] }));
    return l.length ? say("Too small after the change and removed: {a}. Undo brings it back.", { a: l.join(", ") }) : "";
  },
  /** After a change. What went away is news, as the areas are: the next message carries it, whichever way it is written, so "Corner moved." does not take its place. */
  after(t) { const small = this.tooSmall(); this.saveLinks(); const sh = this.dlg.querySelector(".rtshell"); if (sh && !sh.firstChild !== !this.plan.shell) sh.innerHTML = this.shellHtml(); const gone = [small, this.openingsFit()].filter(Boolean).join(" "); stays.hold(this); if (t && gone) t = say(t) + " " + gone; this.linkNews = [t ? "" : gone, this.linkNews, this.sensorsSaid()].filter(Boolean).join(" "); this.tallySuggestion(); this.updStorey(); this.updTools(); this.updHouse(); this.drawSide(); this.draw(); if (t) { clearTimeout(this.modeT); this.modeEl.textContent = ""; this.notify(t); } if (this.activeTab === "room") this.roomListUpd(); if (this.linkNews) queueMicrotask(() => { if (this.linkNews) this.notify(""); }); },

  tallySuggestion() {
    const room = this.rm(), indoor = (f) => room.some((r) => inside(middle(f), r.p) && inside(middle(r.p), f)), nk = (f) => this.storey + ":" + ytKey(f);
    const before = new Set((this.suggestion || []).map(nk));
    const alla = closedSurfaces(this.vg()), surfaces = alla.filter((f) => !indoor(f));

    this.sharing = [];
    for (const r of room) {
      const i = alla.filter((f) => inside(middle(f), r.p) && Math.abs(surface(f)) < Math.abs(surface(r.p)) * 0.98);
      if (i.length >= 2 && !(this.departure || new Set()).has(this.storey + ":dela:" + r.id)) this.sharing.push({ r, surfaces: i });
    }
    const shared = new Set(this.sharing.flatMap((d) => d.surfaces));
    this.suggestion = surfaces.filter((f) => !shared.has(f) && !(this.departure || new Set()).has(nk(f))).slice(0, 12);
    return this.suggestion.filter((f) => !before.has(nk(f)));
  },
  suggestionRoom(itemList) {
    if (!itemList.length) return;
    this.before(); let last = null;
    for (const f of itemList) { const r = this.addRoom(f); if (!r) break; last = r; }
    if (!last) { this.hist.pop(); return; }
    this.selected = { type: "room", id: last.id };
    this.after(itemList.length > 1 ? say("{n} rooms created. Name them under Selected or in the Rooms tab.", { n: itemList.length }) : say("{a} created, {b} m². Give it a name under Selected.", { a: last.nameLabel, b: m2(this.m2Of(last.p)) }));
    const f = this.dlg.querySelector("#rtrn"); if (f) f.focus();
  },
  shareRoom(i) {
    const d = (this.sharing || [])[i]; if (!d) return;
    const pl = this.plan, surfaces = d.surfaces.slice().sort((a, b) => Math.abs(surface(b)) - Math.abs(surface(a)));
    if (pl.room.length - 1 + surfaces.length > LIMIT.room) return this.notify(say("At most {n} rooms.", { n: LIMIT.room }), true);
    this.before(); const r = pl.room.find((q) => q.id === d.r.id); if (!r) { this.hist.pop(); return; }
    r.p = surfaces[0].map(circular); delete r.measured; delete r.written; delete r.accepted; const freshOnes = surfaces.slice(1).map((f) => this.addRoom(f)).filter(Boolean); if (r.size_from) for (const q of freshOnes) q.size_from = r.size_from;
    if (r.holes) { const all = r.holes; for (const q of [r, ...freshOnes]) { const own = all.filter((h) => inside(middle(h.p), q.p)); if (own.length) q.holes = own; else delete q.holes; } }   // each hole stays where it is, in the room that is there now
    this.selected = { type: "room", id: r.id };
    this.after(say("{a} is split into {n} rooms: {b} ({c} m², keeps name and area){d}. Name the new rooms under Selected or in the Rooms tab.", { a: r.nameLabel || say("The room"), n: freshOnes.length + 1, b: r.nameLabel || say("the room"), c: m2(this.m2Room(r)), d: freshOnes.map((q) => `, ${q.nameLabel} (${m2(this.m2Room(q))} m²)`).join("") }));
    focusBack(this.dlg.querySelector("#rtrn"), this.cv);
  },
  updHouse() {
    const d = this.dlg, pl = this.plan, s = (id, v) => { const e = d.querySelector(id); if (e && e !== this.k.shadowRoot.activeElement) e.value = v; };
    s("#rthn", pl.nameLabel); s("#rtth", number(pl.ceilHeight, 2)); told.ceilingLine(this); this.updNorth();
  },
  updNorth() { const g = this.plan.north, l = this.dlg.querySelector("#rtnorr"), a = this.dlg.querySelector("#rtnorg"); if (l && l.value !== String(turn(g))) l.innerHTML = steps(g, northText); if (a && a !== this.k.shadowRoot.activeElement) a.value = deg(turn(g));
    const p = this.dlg.querySelector("#rtsun"), t = sunWords(this.sunNow()); if (p && p.textContent !== t) p.textContent = t; if (p) p.hidden = !t; },
  sunNow() { return sunOnPlan(this.k._data, this.k._hassLive || this.k._hass, this.plan.north); },
  newItemId(pre, itemList) { let i = itemList.length + 1; while (itemList.some((x) => x.id === pre + i)) i++; return pre + i; },
  addWall(a, b, t, arc = 0) {
    if (this.plan.wallList.length >= LIMIT.wallList) { this.notify(say("At most {n} walls.", { n: LIMIT.wallList }), true); return null; }
    const w = { id: this.newItemId("v", this.plan.wallList), a: circular(a), b: circular(b), t: t || (!arc && this.thicknessThere?.(a, b)) || this.thickness(), ...(arcOf({ arc }) ? { arc } : {}), storey: this.storey };
    this.iBody(w); this.plan.wallList.push(w); return w;
  },
  // A new room gets walls on the sides that have none. A side across an area that walls already enclose is left open: that is an open plan.
  wallsRound(r, everySide) {
    const closed = everySide ? [] : closedSurfaces(this.vg()), out = [];
    for (const side of wallsFor(sidesWithoutWall(r.p, this.vg()))) {
      const c = curveOf(side), m = onArc(c, c.length / 2).p; if (closed.some((f) => inside(m, f))) continue;
      const w = this.addWall(side.a, side.b, null, side.arc); if (!w) break; out.push(w.id);
    }
    if (out.length) this.cameWith[r.id] = [...(this.cameWith[r.id] || []), ...out];
    return out.length;
  },
  wallsSaid(n) { const t = this.thicknessSaid?.() || ""; return n ? " " + say(n === 1 ? "One wall was added." : "{n} walls were added.", { n }) + t : ""; },
  // A balcony has a railing where there is no wall, so the walls that came with the room go: not one that has a door or a window, or is another room's wall too.
  wallsAway(r) {
    const pl = this.plan, own = this.cameWith[r.id] || [], rest = pl.room.filter((q) => q !== r && (q.storey || 0) === (r.storey || 0));
    pl.wallList = pl.wallList.filter((w) => !own.includes(w.id) || pl.openings.some((o) => o.wall === w.id) || rest.some((q) => alongRoom(q.p, w)));
    delete this.cameWith[r.id];
  },
  /** What is selected is seen: on a phone the panel may have been scrolled far down. */
  /** The heading of what is selected, the same for a wall, a room and an opening. */
  selectedHead(title) { return `<legend><small>${esc(say("Selected"))}</small> <b>${esc(title)}</b></legend>${under.html(this)}`; },
  toSelected() { const s = this.dlg.querySelector(".rtsida"); if (s) s.scrollTop = 0; },
  /** Links the room to an area. A room that only has a number gets the name of the area too. */
  linkArea(r, t) {
    const pl = this.plan, other = t.value && linkedPlan(pl, this.homeAreas()).room.find((q) => q.id !== r.id && q.area_id === t.value);
    if (other) { t.value = this.roomArea(r).id; t.setAttribute("aria-invalid", "true"); return this.notify(say("The area is already linked to {a}. Choose one area per room.", { a: other.nameLabel || say("another room") }), true); }
    t.removeAttribute("aria-invalid"); this.before(); chooseArea(r, t.value);
    const a = this.regions().find((x) => x.id === t.value), name = a && a.nameLabel.slice(0, LIMIT.nameLabel);
    if (name && onlyNumber(r.nameLabel) && !pl.room.some((q) => q !== r && q.nameLabel === name)) r.nameLabel = name;
    this.after(""); this.notify(a ? say("{a} gets the lights in the area {b}.", { a: r.nameLabel || say("The room"), b: a.nameLabel }) : "The room has no area.");
  },
  nameRoom(r, v) { this.before(); r.nameLabel = v.trim().slice(0, LIMIT.nameLabel); this.after(""); this.notify(say("Room name: {a}.", { a: r.nameLabel || say("no name") })); },
  vacantName() { const taken = new Set(this.plan.room.map((r) => r.nameLabel)); const nm = (n) => say("Room {n}", { n }); let i = 1; while (taken.has(nm(i))) i++; return nm(i); },
  addRoom(pp, nameLabel) {
    insideRooms(this.plan);   // the id of a room that was removed is used again: its walls start afresh
    if (this.plan.room.length >= LIMIT.room) { this.notify(say("At most {n} rooms.", { n: LIMIT.room }), true); return null; }
    const r = { id: this.newItemId("r", this.plan.room), nameLabel: nameLabel || this.vacantName(), area_id: null, p: pp.map(circular), storey: this.storey };
    this.iBody(r); this.plan.room.push(r); return r;
  },
  iBody(x) {
    const k = (this.plan.bodyList || []).find((q) => q.id === this.kr); if (!k || k.id === "k1") return;
    x.body = k.id; if (x.storey >= k.storeys) k.storeys = x.storey + 1;
  },
  thickness() { const u = this.tracing?.(); if (u && u.thick) return u.thick; const i = this.dlg.querySelector("#rtvt"); const v = i ? num(i.value) / 100 : NaN; return Number.isFinite(v) && v >= 0.05 && v <= 1 ? v : (this.laterT || 0.15); },
  lengthM(w) { return lengthOf(w); },   // along the wall, also when it is round
  exact(w) { return ((Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]) * 180 / Math.PI) + 360) % 360; },
  angle(w) { return Math.round(this.exact(w)) % 360; },
  wallText(w, i) { const g = this.angle(w), at = (q) => `${m2(q[0])}; ${m2(q[1])}`; if (arcOf(w)) return say("Wall {a}: round, {b} m along the wall, {c} m deep, from {d} to {e}", { a: i + 1, b: m2(this.lengthM(w)), c: m2(Math.abs(curveOf(w).height)), d: at(w.a), e: at(w.b) }); return say("Wall {a}: {b} m, {c}°{d}, from {e}", { a: i + 1, b: m2(this.lengthM(w)), c: g, d: AIM_DIR(g) ? " " + say(AIM_DIR(g)) : "", e: `${m2(w.a[0])}; ${m2(w.a[1])}` }); },
  roomText(r) { return `${r.nameLabel || r.id}, ${m2(this.m2Room(r))} m²${this._tape?.known.words(this, r) || ""}`; },

  /** False, and nothing is done, when a wall with a locked length would get another one, or when what stands on a round wall cannot follow: this.still says why. */
  relocatePoint(from, to) {
    const walls = this.vg(), rooms = this.rm(), ids = new Set(walls.map((w) => w.id)), x = cornerMoved({ walls, rooms, openings: this.plan.openings.filter((o) => ids.has(o.wall)) }, from, circular(to));
    this.still = lockedHurt(walls, x.walls).length ? LOCKED : x.loose.length ? HELD : x.tight.length ? "The wall is too thick for so small an arc." : x.hurt.length ? "A door or a window would have no room in the round wall." : ""; if (this.still) return false;
    walls.forEach((w, i) => { w.a = x.walls[i].a; w.b = x.walls[i].b; }); rooms.forEach((r, i) => { r.p = x.rooms[i].p; });
    const pos = new Map(x.openings.map((o) => [o.id, o.pos])); for (const o of this.plan.openings) if (pos.has(o.id)) o.pos = pos.get(o.id);
    carryFloors(this.rm(), (q) => (equal(q, from) ? circular(to) : null));
    const { wallList, room, openings } = this.plan, m = this.merged ||= { walls: 0, rooms: 0, openings: 0 };
    this.plan.wallList = wallList.filter((w) => this.lengthM(w) >= 0.05);
    if (this.plan.wallList.length < wallList.length) { const ids = new Set(this.plan.wallList.map((w) => w.id)); this.plan.openings = openings.filter((o) => ids.has(o.wall)); m.walls += wallList.length - this.plan.wallList.length; m.openings += openings.length - this.plan.openings.length; }
    for (const r of this.plan.room) r.p = r.p.filter((q, i, a) => !equal(q, a[(i + 1) % a.length]));
    this.plan.room = room.filter((r) => r.p.length >= 3); m.rooms += room.length - this.plan.room.length;
  },

  normOpening(o, w) { const pl = this.plan, up = wantsUp(pl, o, w) || hasTops(pl), x = normPlan({ ceilHeight: pl.ceilHeight, storeys: pl.storeys, bodyList: pl.bodyList, roof: pl.roof, roofPitch: pl.roofPitch, ridge: pl.ridge, building: pl.building, wallList: up ? pl.wallList : [w], ...(up ? { room: pl.room } : {}), openings: up ? [o, ...pl.openings.filter((q) => q.id !== o.id)] : [o] }).openings.find((q) => q.id === o.id); return x ? Object.assign(x, { id: o.id }) : null; },
  /** Two openings may stand edge to edge, as a door with a window beside it. */
  collision(o) { const w = this.plan.wallList.find((x) => x.id === o.wall), c = w && curveOf(w), half = (x) => (c ? halfOf(c, x.width) : x.width / 2); return inTheWay(this.plan, o) || this.plan.openings.some((x) => x.id !== o.id && x.wall === o.wall && Math.abs(x.pos - o.pos) < half(x) + half(o) - 0.011); },
  nearWall(p) {
    let bestOf = null, bd = Infinity;
    for (const w of this.vg()) {
      const { s, d, past } = nearest(w, p); if (past) continue;
      if (d < Math.max(LAP / this.view.s, w.t / 2 + 0.05) && d < bd) { bd = d; bestOf = { w, s }; }
    }
    return bestOf;
  },
  addOpening(type, w, s) {
    const pl = this.plan, c = curveOf(w), L = c.length, wide = (n) => 2 * halfOf(c, n), std = openingHere(this.k._hassLive || this.k._hass, type, OPENING_STD[type], betweenRooms(pl, w, s));   // wide: how much of a round wall something takes
    if (pl.openings.length >= LIMIT.openings) { this.notify(say("At most {n} doors and windows.", { n: LIMIT.openings }), true); return; }
    const width = Math.min(std.width, avr(c.chord - 0.1));
    if (width < 0.3) { this.modeKey("The wall is too short for an opening (at least 0.4 m).", true); return; }
    const make = (pos, width) => this.normOpening({ id: this.newItemId("o", pl.openings), wall: w.id, type, pos, width, height: std.height, sill: std.sill, hingeSide: std.hingeSide, out: 1, ent: null }, w);
    let o = make(avr(s), width);
    if (o && this.collision(o)) { const free = this.roomFor(pl.openings.filter((x) => x.wall === w.id).map((x) => ({ ...x, width: wide(x.width) })), L, s, wide(width)); if (free) o = make(free.pos, free.width > wide(width) - 0.011 ? width : Math.floor(free.width * width / wide(width) * 100) / 100); }
    if (!o || this.collision(o)) { this.modeKey(say("There is already a door or window there. Tap another spot on the wall to place {a}.", { a: say(type === "door" ? "a door" : "a window") }), true); return; }
    this.before(); pl.openings.push(o); this.selected = { type: "opening", id: o.id };
    this.after(""); this.toSelected(); this.modeKey(say("{a} added. Change size, opening direction and sensor under Selected.", { a: this.openingText(o) }), true);
  },
  pickedText(t) {
    const pl = this.plan;
    if (!t) return "Nothing here."; if (t.type === "located") return say("{a} selected.", { a: t.row.label }); if (t.type === "thing") return say("{a} selected.", { a: this._prop.things.said(this, t.id) });
    if (t.type === "wall") return say("{a} selected.", { a: this.wallText(pl.wallList.find((w) => w.id === t.id), pl.wallList.findIndex((w) => w.id === t.id)) });
    if (t.type === "opening") return say("{a} selected.", { a: this.openingText(pl.openings.find((o) => o.id === t.id)) });
    return say("{a} selected.", { a: this.roomText(pl.room.find((r) => r.id === t.id)) });
  },
  takeAway() {
    if (this._plot?.on(this)) { this._plot.away(this); this.cv?.focus(); return; }
    const v = this.selected; if (!v) return this.notify("Nothing is selected. Select a wall, a room, a door or a window first."); if (v.type === "located") return this.notify("Nothing is selected. Select a wall, a room, a door or a window first."); if (v.type === "thing") { this._prop.things.away(this); return this.cv?.focus(); }
    this.before();
    if (v.type === "opening") { const o = this.plan.openings.find((x) => x.id === v.id), t = o ? this.openingName(o) : say("The opening"); this.plan.openings = this.plan.openings.filter((x) => x.id !== v.id); this.selected = null; this.after(say("{a} removed.", { a: t })); }
    else if (v.type === "wall") { const i = this.plan.wallList.findIndex((w) => w.id === v.id), n = this.plan.openings.filter((o) => o.wall === v.id).length; this.plan.wallList.splice(i, 1); this.plan.openings = this.plan.openings.filter((o) => o.wall !== v.id); this.selected = null; this.after(say(n > 1 ? "Wall {a} removed with {n} doors and windows." : n ? "Wall {a} removed with its door or window." : "Wall {a} removed.", { a: i + 1, n })); }
    else { const r = this.plan.room.find((q) => q.id === v.id); this.plan.room = this.plan.room.filter((q) => q.id !== v.id); this.selected = null; this.after(say("{a} removed.", { a: r ? r.nameLabel : say("The room") })); }
    if (this.cv) this.cv.focus();
  },

  drawSide() {
    const f = this.dlg.querySelector(".rtval"); if (!f) return; this.updHint();
    const fok = this.k.shadowRoot.activeElement, fokId = fok && this.dlg.contains(fok) && fok.id && !fok.closest(".rtyta") ? fok.id : null;
    try { this.drawSide_(f); if (this.proposal) this._prop.things.side(this, f); this._tape.drawHouse(this); import("./plan-review-view.js").then((m) => m.check(this, this.dlg.querySelector(".rtreview"))).catch((e) => this.k._error("check the drawing", e)); this.comparePicture(); this.rvConnect(f); import("./measure-guide.js").then((m) => m.draw(this)); import("./multi-house.js").then((m) => m.draw(this)); } finally { const n = fokId && this.dlg.querySelector("#" + fokId); if (n && n !== this.k.shadowRoot.activeElement) n.focus({ preventScroll: true }); }
  },
  comparePicture() {
    if (!this.comparing) return;
    const host = this.dlg?.querySelector(".rtcompare");
    if (host) import("./plan-over-picture.js").then(m => {
      if (host.isConnected) m.comparison(this,host);
    }).catch(e => this.k._error("comparison",e));
  },
  drawSide_(f) {
    this.sameThickness?.(); const all = this.dlg.querySelector(".rthela"); if (all) all.hidden = !this.selected || !!this.krMode;
    const v = this.selected, pl = this.plan;
    const w = v && v.type === "wall" && pl.wallList.find((x) => x.id === v.id), r = v && v.type === "room" && pl.room.find((x) => x.id === v.id);
    const o = v && v.type === "opening" && pl.openings.find((x) => x.id === v.id), ow = o && pl.wallList.find((x) => x.id === o.wall);
    if (this.many) f.innerHTML = this._many.panel(this);
    else if (this.facadePick) f.innerHTML = `<legend>Facade</legend>${this._mat.facadePanel(this)}`;
    else if (o && ow) {
      this.openingPanel(f, o, ow);
    } else if (w) {
      const i = pl.wallList.indexOf(w), g = this.angle(w), between = betweenEnds(w, this.vg()), over = outside.spanOf(pl, w, outside.outsideOf(pl, w.storey || 0));
      f.innerHTML = `${this.selectedHead(say("Wall {n}", { n: i + 1 }))}
        <div class="rtpar"><label for="rtvl">Length (m)<input id="rtvl" data-vv="lengthM" inputmode="decimal" value="${esc(m2(this.lengthM(w)))}" autocomplete="off"></label>
        <label for="rtvt">Thickness (cm)<input id="rtvt" data-vv="t" inputmode="decimal" value="${esc(number(w.t * 100, 0))}" autocomplete="off"></label></div>
        <p class="rthj">${esc(arcOf(w) && this._round ? this._round.lengthText(w) : between ? say("{a} m goes to the middle of the walls at its ends. Between them it is {b} m.", { a: m2(this.lengthM(w)), b: m2(between) }) : say("A length goes to the middle of the walls at its ends. For the measure inside a room, select the room."))}${over ? " " + esc(say("Over the outside walls it is {a} m.", { a: m2(over.m) })) : ""}</p>
        ${this._round ? this._round.html(this, w) : ""}${this._tops ? this._tops.html(this, w) : ""}
        ${this.slideHtml(w)}
        ${this._many ? this._many.wallHtml(w) : ""}
        ${this._mat.facadePanel(this, w)}
        <details class="rtlv"${this.fold("wallface")}><summary>${esc(say("Doors and windows in the wall"))}<small>${pl.openings.filter((q) => q.wall === w.id).length || ""}</small></summary><div class="rtfas">${this.rvHtml(w)}</div></details>
        <details class="rtlv"${this.fold("wallmore", w.side === "neighbour")}><summary>${esc(say("More about the wall"))}</summary><div class="rtfas">
        <div class="rtpar"><label for="rtvr">Direction<select id="rtvr" data-vv="aimDir">${steps(this.exact(w), wayText)}</select></label>
        <label for="rtvg">Angle (degrees)<input id="rtvg" data-vv="angle" inputmode="decimal" value="${esc(deg(turn(this.exact(w))))}" autocomplete="off"></label></div>
        <label for="rtvs">The wall faces<select id="rtvs" data-vv="side" aria-describedby="rtvsh">${[["auto", "Set by the drawing"], ["outdoor", "Outside (exterior wall with windows)"], ["neighbour", "Neighbour or stairwell"], ["indoor", "Another room (interior wall)"]].map(([x, t]) => `<option value="${x}"${(w.side || "auto") === x ? " selected" : ""}>${t}</option>`).join("")}</select></label>
        <p class="rthj" id="rtvsh">${w.side === "neighbour" ? (pl.openings.some((o) => o.wall === w.id && !doorLik(o.type)) ? "⚠ The wall faces a neighbour or stairwell but has windows. The windows are not shown in 3D; remove them or choose Outside." : "Facing a neighbour or stairwell: no windows, a darker surface in 3D and dashed here.") : "Facing a neighbour or stairwell gives a wall without windows (dashed here)."}</p>
        <p class="rthj">${esc(say("From {a} to {b} (x; y in metres). Length and direction move the end point.", { a: `${m2(w.a[0])}; ${m2(w.a[1])}`, b: `${m2(w.b[0])}; ${m2(w.b[1])}` }))}</p></div></details>
        <button type="button" class="rtk" data-rt="tabort">Remove the wall</button>`;
    } else if (r) {
      f.innerHTML = `${this.selectedHead(r.nameLabel || say("Room {n}", { n: pl.room.indexOf(r) + 1 }))}
        <label for="rtrn">Name<input id="rtrn" data-rv="nameLabel" maxlength="${LIMIT.nameLabel}" value="${esc(r.nameLabel)}" autocomplete="off"></label>
        ${this.insideHtml(r)}${this._tape.known.guessHtml(this, r)}
        ${this._tape.roomHtml(this, r)}
        ${this.zoneAreaSelect("rtro", this.roomArea(r).id, this.roomArea(r).by ? "Area in HA (linked by its name)" : "Area in HA", 'data-rv="area"')}
        ${this._mat.matRoom(r, pl.room, !!this.floorPart && !this.holePart)}${this._holes ? this._holes.html(this, r) : ""}
        <details class="rtlv"${this.fold("roommore", r.ceilHeight != null || !!r.floor || r.type === "balcony")}><summary>${esc(say("More about the room"))}</summary><div class="rtfas">
        <label for="rtrt">Type<select id="rtrt" data-rv="type"><option value="room"${r.type === "balcony" ? "" : " selected"}>Room</option><option value="balcony"${r.type === "balcony" ? " selected" : ""}>Balcony (outside, railing where there is no wall)</option></select></label>
        ${this._mat.groupRoom(r, pl.room)}
        <label for="rtrh">Corners (x; y in metres, one per line)<textarea id="rtrh" data-rv="corner" rows="4">${esc(r.p.map((q) => `${m2(q[0])}; ${m2(q[1])}`).join("\n"))}</textarea></label>
        <p class="rthj">${esc(say("{a} m². Changed corners apply when you leave the field.", { a: m2(this.m2Room(r)) }))}</p>
        <div class="rtpar"><label for="rtrth">Own ceiling height (m)<input id="rtrth" data-rv="ceilHeight" inputmode="decimal" value="${r.ceilHeight != null ? esc(number(r.ceilHeight, 2)) : ""}" placeholder="${esc(number(ceilingOf(bodyIn(pl, r), r.storey), 2))}" autocomplete="off"></label>
        <label for="rtrg">Floor level (m)<input id="rtrg" data-rv="floor" inputmode="decimal" value="${esc(number(r.floor || 0, 2))}" autocomplete="off"></label></div><p class="rthj">Empty ceiling height = the building's. Floor level is counted from the building's floor (half floor).</p></div></details>
        ${r.type !== "balcony" && sidesWithoutWall(r.p, this.vg()).length ? `<button type="button" class="rtk" data-rt="roomwalls">Add walls where there are none</button>` : ""}
        <button type="button" class="rtk" data-rt="tabort">Remove the room</button>`;
    } else {
      f.innerHTML = `<legend>Selected</legend><p class="rthj">${pl.wallList.length || pl.room.length ? "Nothing selected. Select and move → tap a wall, a room, a door or a window, or pick from the list." : "The drawing is empty. Start from a rectangle or an underlay below, or choose Wall and tap two points on the grid."}</p>${this._many && this.vg().length > 1 ? this._many.pickHtml() : ""}
        <label for="rtvt">Thickness of new walls (cm)<input id="rtvt" inputmode="decimal" value="${esc(number((this.laterT || 0.15) * 100, 0))}" autocomplete="off"></label>${this._mat.facadePanel(this)}${this.trimPanel()}`;
    }
    const fs = this.dlg.querySelector(".rtforslag"), F = this.suggestion || [], DL = this.sharing || [];
    if (fs) {
      const first = v && v.type !== "room" ? f : fs, second = first === f ? fs : f; if (first.compareDocumentPosition(second) & 2) first.after(second);   // a new door is changed at once, but the next room is made before the last one is named
      fs.hidden = !F.length && !DL.length;
      fs.innerHTML = `<legend>Suggested rooms</legend>${F.length ? `<p class="rthj">${esc(say(F.length === 1 ? "The walls enclose one area that is not a room yet (dashed in the drawing)." : "The walls enclose {n} areas that are not rooms yet (dashed in the drawing).", { n: F.length }))}</p>
        ${F.length > 1 ? `<button type="button" class="rtk sg-knapp primar" data-rt="forslagalla">Make all rooms</button>` : ""}<ul class="rtlista">${F.map((f, i) => `<li><span>${esc(say("Area {n}: {a} m²", { n: i + 1, a: m2(this.m2Of(f)) }))}</span><button type="button" class="rtk" data-forslag="${i}">Make a room</button></li>`).join("")}</ul>` : ""}
        ${DL.map((d, i) => `<p class="rthj">${esc(say("The walls divide {a} ({b} m²) into {n} areas ({c}). The largest part keeps the name and the area.", { a: d.r.nameLabel || say("a room"), b: m2(this.m2Of(d.r.p)), n: d.surfaces.length, c: d.surfaces.map((f) => m2(this.m2Of(f)) + " m²").join(", ") }))}</p>
          <div class="rtrad"><button type="button" class="rtk" data-dela="${i}">${esc(say("Split {a} into {n} rooms", { a: d.r.nameLabel || say("the room"), n: d.surfaces.length }))}</button></div>`).join("")}
        <div class="rtrad"><button type="button" class="rtk" data-rt="forslagnej">Not now</button></div>`;
    }
    this.drawLists(); this.drawUl(); this.drawVf(); this.drawDk(); this.drawVi(); this.krDraw();
  },
  drawLists() {
    const el = this.dlg.querySelector(".rtlistor"); if (!el) return;
    const pl = this.plan, v = this.selected;
    el.innerHTML = `<h3 class="rthj">${esc(say("Walls on {a} ({n})", { a: this.storeyName(this.storey, true), n: this.vg().length }))}</h3><ul class="rtlista">${pl.wallList.map((w, i) => !this.turnedOn(w) ? "" : `<li${v && v.id === w.id ? " data-vald" : ""}><span>${esc(this.wallText(w, i))}</span>
        <button type="button" class="rtk" data-valj="wall:${esc(w.id)}" aria-pressed="${this.many ? this.many.has(w.id) : !!(v && v.id === w.id)}">Select</button></li>`).join("")}</ul>
      <fieldset><legend>Add wall</legend><div class="rtpar">
        <label for="rtnx">From x (m)<input id="rtnx" inputmode="decimal" value="${esc(m2(this.mark[0]))}" autocomplete="off"></label>
        <label for="rtny">From y (m)<input id="rtny" inputmode="decimal" value="${esc(m2(this.mark[1]))}" autocomplete="off"></label>
        <label for="rtnl">Length (m)<input id="rtnl" inputmode="decimal" value="4" autocomplete="off"></label>
        <label for="rtnr">Direction<select id="rtnr">${steps(0, wayText)}</select></label>
        <label for="rtng">Angle (degrees)<input id="rtng" inputmode="decimal" value="0" autocomplete="off"></label></div>
        <button type="button" class="rtk" data-rt="nyvagg">Add the wall</button></fieldset>
      <h3 class="rthj">${esc(say("Doors and windows ({n})", { n: this.op().length }))}</h3><ul class="rtlista">${this.op().map((o) => `<li${v && v.id === o.id ? " data-vald" : ""}><span>${esc(this.openingText(o))}</span>
        <button type="button" class="rtk" data-valj="opening:${esc(o.id)}" aria-pressed="${!!(v && v.id === o.id)}">Select</button></li>`).join("")}</ul>
      <p class="rthj">To add: choose Door or Window in the toolbar and tap a wall (or move the cursor to the wall and press Enter).</p>
      <h3 class="rthj">${esc(say("Rooms ({n})", { n: this.rm().length }))}</h3><ul class="rtlista">${this.rm().map((r) => `<li${v && v.id === r.id ? " data-vald" : ""}><span>${esc(this.roomText(r))}</span>
        <button type="button" class="rtk" data-valj="room:${esc(r.id)}" aria-pressed="${!!(v && v.id === r.id)}">Select</button></li>`).join("")}</ul>
      <fieldset><legend>Add room</legend>
        <label for="rtnrn">Name<input id="rtnrn" maxlength="${LIMIT.nameLabel}" autocomplete="off"></label>
        <label for="rtnrh">Corners (x; y in metres, one per line, at least three)<textarea id="rtnrh" rows="4" placeholder="0; 0&#10;4; 0&#10;4; 3&#10;0; 3"></textarea></label>
        <button type="button" class="rtk" data-rt="nyrum">Add the room</button></fieldset>`;
  },
  /** least: the smallest area in m². A part of a floor may be a strip in a doorway. */
  readCorner(t, least = 0.25) {
    const pp = [];
    for (const rad of String(t || "").split("\n").map((x) => x.trim()).filter(Boolean)) {
      const d = rad.split(";"); if (d.length !== 2) return null;
      const q = [num(d[0]), num(d[1])]; if (!q.every(Number.isFinite) || !d.every((x) => x.trim())) return null;
      pp.push(q);
    }
    if (pp.length < 3) return null;
    if (pp.length > LIMIT.corner || pp.some((q) => Math.abs(q[0]) > LIMIT.coord || Math.abs(q[1]) > LIMIT.coord) || Math.abs(surface(pp)) < least) return null;
    return pp;
  },

  async click(e) {
    const s = e.target.closest("summary"), f = s && s.parentElement; if (f && f.dataset.fall) { (this.folds ||= {})[f.dataset.fall] = !f.open; if (f.dataset.fall === "tape") this.draw(); return; }
    const b = e.target.closest("button"); if (!b || !this.dlg.contains(b)) return;
    if (b.dataset.prp) return this._prop.things.click(this, b);
    if (blocked(b)) { if (b.dataset.rt === "undo") this.notify("Nothing to undo."); else if (b.dataset.rt === "gorom") this.notify("Nothing to redo."); else if (b.dataset.rt === "log") this.notify("Nothing has been changed yet."); return; }
    if (b.getAttribute("role") === "tab") return this.step(b.dataset.flik === "room" ? "room" : b.dataset.kr.slice(8));
    if (b.dataset.rt === "next") return this.step(b.dataset.till);
    if (b.dataset.kr) { this.krClick(b); return; }
    if (b.dataset.vk) { this.chooseTools(b.dataset.vk); return; }
    if (b.dataset.under) return under.choose(this, b.dataset.under);
    if (b.dataset.valj) {
      const [type, id] = b.dataset.valj.split(":"); if (this.many && type === "wall") { this._many.mark(this, { type, id }); return this.dlg.querySelector(`[data-valj="wall:${id}"]`)?.focus({ preventScroll: true }); }
      this.many = null; this.selected = { type, id }; this.tools = "choose"; this.updTools(); this.drawSide(); this.draw();
      const f = this.dlg.querySelector(".rtval input, .rtval select"); if (f) f.focus();
      return;
    }
    if (b.dataset.fas) return this._mat.facadeClick(this, b.dataset.fas);
    if (b.dataset.mny) return this._many.click(this, b.dataset.mny); if (b.dataset.rnd) return this._round.click(this, b.dataset.rnd); if (b.dataset.tps) return this._tops.click(this, b.dataset.tps); if (b.dataset.hol) return this._holes.click(this, b.dataset.hol);
    if (b.dataset.mcb) return this._tape.click(this, b, this.selected?.type === "room" ? this.plan.room.find((q) => q.id === this.selected.id) : null);
    if (b.dataset.dela) { this.shareRoom(Number(b.dataset.dela)); return; }
    if (b.dataset.forslag) { const f = (this.suggestion || [])[Number(b.dataset.forslag)]; if (f) this.suggestionRoom([f]); return; }
    const a = b.dataset.rt; if (!a || (this.proposal && this._prop.refuses(this, a))) return;
    if (this.ulClick(a) || this.vfClick(a) || this.dkClick(a, b) || this.viClick(a, b)) return;
    if (a === "vanny" || a === "vankopia") return this.newStorey(a === "vankopia");
    if (a === "vanbort") return this.takeAwayStorey();
    if (a === "forslagalla") return this.suggestionRoom((this.suggestion || []).slice());
    if (a === "forslagnej") {
      this.departure ||= new Set(); for (const f of this.suggestion || []) this.departure.add(this.storey + ":" + ytKey(f)); for (const d of this.sharing || []) this.departure.add(this.storey + ":dela:" + d.r.id);
      this.sharing = [];
      this.suggestion = []; this.drawSide(); this.draw(); this.notify("The suggestions are hidden. Draw rooms with the Room tool whenever you like."); if (this.cv) this.cv.focus(); return;
    }
    if (a === "close") return this.close();
    if (a === "rumspara") return this.roomSave(false);
    if (a === "rumater") return this.roomSave(true);
    if (told.sure(this, b)) return;
    if (a === "undo") return this.undo();
    if (a === "gorom") return this.doAbout();
    if (a === "log") return import("./drawer-log.js").then((m) => m.open(this)).catch((e) => { this.k._error("the list of changes", e); this.notify("This could not be loaded. Close the menu and try again.", true); });
    if (a === "zin" || a === "zut") { const f = a === "zin" ? 1.4 : 1 / 1.4; if (!this.r3Zoom(f)) this.zoomTo(f); return; }
    if (a === "adapt") { if (this.r3Zoom(0)) return; this.adapt(); this.draw(); return; }
    if (a === "r3") return this.r3Toggle();
    if (a === "tabort") return this.takeAway();
    if (a === "rekt") {
      const B = num(this.dlg.querySelector("#rtrb").value), D = num(this.dlg.querySelector("#rtrd").value);
      if (!(B >= 1 && B <= 100 && D >= 1 && D <= 100)) { this.notify("Width and depth must be between 1 and 100 metres.", true); this.dlg.querySelector("#rtrb").focus(); return; }
      const [x0, z0] = circular(freePlace([avr(this.mark[0]), avr(this.mark[1])], B, D, this.rm().map((q) => q.p), this.vg())), [x1, z1] = circular([x0 + avr(B), z0 + avr(D)]);
      this.before();
      const hrn = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], r = this.addRoom(hrn);
      if (r) this.wallsRound(r);
      this.selected = r ? { type: "room", id: r.id } : null; this.adapt();
      this.after(r ? say("{c} added, {a} × {b} m. Give it a name under Selected, and choose the area its lights belong to.", { a: m2(B), b: m2(D), c: r.nameLabel }) : ""); this.toSelected();
      return;
    }
    if (a === "finish") return this.finish();
    if (a === "rummina" || a === "rumvisade") { this.roomsShown = a === "rumvisade"; this.drawRoom(); this.dlg.querySelector(`#rtp-rum [data-rt="${a}"]`).focus(); return; }
    if (a === "roomwalls") {
      const r = this.selected && this.plan.room.find((q) => q.id === this.selected.id); if (!r) return;
      this.before(); const n = this.wallsRound(r, true); this.after(this.wallsSaid(n).trim()); if (this.cv) this.cv.focus({ preventScroll: true }); return;
    }
    if (a === "nyvagg") {
      const empty = ["#rtnx", "#rtny"].some((id) => !this.dlg.querySelector(id).value.trim()), x = empty ? NaN : num(this.dlg.querySelector("#rtnx").value), z = empty ? NaN : num(this.dlg.querySelector("#rtny").value), L = num(this.dlg.querySelector("#rtnl").value), g = degreesOf(this.dlg.querySelector("#rtng"));
      if (![x, z].every((q) => Number.isFinite(q) && Math.abs(q) <= LIMIT.coord) || !(L >= 0.1 && L <= 100)) { this.notify("Enter the start point in metres and a length between 0.1 and 100 m.", true); return; }
      if (g == null) { this.notify("The angle must be between 0 and 360 degrees.", true); return; }
      const v = g * Math.PI / 180, end = [x + Math.cos(v) * L, z + Math.sin(v) * L];
      this.before(); const w = this.addWall([x, z], end); if (!w) return;
      this.mark = circular(end); this.selected = { type: "wall", id: w.id };
      this.after(say("Wall {a} added, {b} m. The next wall starts where it ended.", { a: this.plan.wallList.length, b: m2(L) }));
      const f = this.dlg.querySelector("#rtnl"); if (f) f.focus();
      return;
    }
    if (a === "drawing-find") return (await import("./drawing-find.js")).openFind(this, b);
    if (a === "unlinked") { const at = () => this.dlg.querySelector('[data-rt="unlinked"]'); return (await import("./unlinked-view.js")).showLinks(this, b, at); }
    if (a === "nyrum") {
      const pp = this.readCorner(this.dlg.querySelector("#rtnrh").value);
      if (!pp) { this.notify("Enter at least three corners as x; y in metres, one per line (the room must be at least 0.25 m²).", true); this.dlg.querySelector("#rtnrh").focus(); return; }
      this.before(); const r = this.addRoom(ringAlong(pp, this.vg()), this.dlg.querySelector("#rtnrn").value.trim().slice(0, LIMIT.nameLabel)); if (!r) return;
      const n = this.wallsRound(r);
      this.selected = { type: "room", id: r.id }; this.after(say("{a} added, {b} m².", { a: r.nameLabel, b: m2(this.m2Of(pp)) }) + this.wallsSaid(n));
      return;
    }
    if (a === "clear") {
      const fresh = this.emptied(), text = (p) => JSON.stringify(this.drawingPart(p)); if (text({ ...this.plan, ...fresh }) === text(this.plan)) return this.notify("The drawing is already empty.");
      if (!(await ask(this.k, { title: "Clear the drawing?", text: "Everything drawn will be removed: walls, rooms, doors, windows, floors, other buildings, roof and plot. The name, north and the picture under the ground floor stay. You can undo until you close.", ja: "Clear the drawing", dangerous: true }))) return;
      this.before(); Object.assign(this.plan, fresh); delete this.plan.brought; this.storey = 0; this.ulCancel(); this.groundWas = null; this.selected = null; this.chain = null; this.roomP = null; this.krPart = null;
      this.after(this.inBrowser ? "The drawing is cleared. Save to remove the saved one too." : "The drawing is cleared. Save to remove it in HA too.");
      return;
    }
    if (a === "toolchoose") { this.chooseTools("choose"); const c = this.dlg.querySelector("[data-vk=choose]"); if (c) c.focus({ preventScroll: true }); return; }
    if (a === "save") return this.save(b);
    if (a === "krockspara") return this.save(b, true);
    if (a === "krockhamta") return this.collisionRetrieve();
    if (a === "freehand") { this.freehand = !this.freehand; b.setAttribute("aria-pressed", String(this.freehand)); return; }
    if (a === "trades") {
      const area = this.dlg.querySelector("#tradefiles");
      if (!area.hidden) { this.tradeFiles = null; area.hidden = true; b.setAttribute("aria-expanded", "false"); area.replaceChildren(); return; }
      if (!this.plan.wallList.length && !this.plan.room.length) return this.notify("There are no walls or rooms to save yet.");
      if (b.disabled) return;
      b.disabled = true; b.setAttribute("aria-busy", "true");
      try {
        if (!await (await import("./plan-trades.js")).showFiles(this, area)) return;
        if (area.isConnected) { this.tradeFiles = area; area.hidden = false; b.setAttribute("aria-expanded", "true"); }
      } catch (error) { this.notify("The room table could not be prepared. Check the drawing and try again.", true); }
      finally { b.disabled = false; b.removeAttribute("aria-busy"); }
      return;
    }
    if (a === "ifc") return (await import("./drawer-file.js")).filMethods.exportIfc.call(this);
    if (a === "export") return this.exportAll();
    if (a === "names") return (await import("./drawing-names-view.js")).open(this).catch((e) => { this.k._error("the drawings with a name", e); this.notify("The drawings with a name could not be read. Try again.", true); });
    if (a === "swap-rooms" || a === "fit-stairs") return (await import("./proposal-fit.js")).changePlan(this,b);
    if (a === "proposals") return (await import("./house-proposals-view.js")).open(this).catch((e) => { this.k._error("the proposals", e); this.notify("The proposals could not be read. Try again.", true); });
    if (a === "tohouse") return this._prop.toHouse(this);
    if (a === "takeback") return this._prop.undoChoice(this);
    if (a === "have") { const f = this.dlg.querySelector("#rthave"); if (f) { f.value = ""; f.click(); } return; }
    if (a === "shell-away") { this.before(); this.plan.shell = null; return this.after("The finished 3D model is taken away. The walls and rooms of the drawing are left. Save to use it."); }
    if (a === "answer") return this.importAnswer();
    if (a === "areas") return this.fromAreas();
    if (a === "map") return this.fromMap();
    if (a === "slide") return this.slideStep(Number(b.dataset.d));
    if (a === "splitwall") { this.splitSelected(num(this.dlg.querySelector("#rtsp")?.value)); this.dlg.querySelector('[data-rt="splitwall"]')?.focus(); return; }
    if (a === "import") { const f = this.dlg.querySelector("#rtfil"); if (f) { f.value = ""; f.click(); } return; }
  },

  /** One way in for everybody who already has something: the file decides which tool opens (file-kind.js). */
  modelFacts({ plan, triangles, after, before }) {
    const size = n => n < 1024 ? n + " B" : n < 1048576 ? number(n / 1024, 1) + " kB" : number(n / 1048576, 1) + " MB";
    return say("Found {a} walls and {b} rooms on {c} floors. The model has {d} triangles. The converted file is {e} and the original is {f}.", {
      a: plan.walls.length, b: plan.rooms.length, c: plan.storeys, d: triangles.toLocaleString(), e: size(after.bytes), f: size(before.bytes)
    });
  },
  haveHtml() {
    return `<fieldset class="rthar"><legend>I already have …</legend>
          <p class="rthj" id="rtharh">A picture or a PDF of the floor plan, a drawing file (SVG or DXF), a home from Sweet Home 3D (.sh3d), an IFC building (.ifc), a room scan (Polycam .glb or RoomPlan .usdz), the whole house as a 3D model (.glb or .obj) or a drawing saved from Windowlit. Choose the file, or drop it on the drawing, and the right tool opens. A picture, a PDF and a drawing file go on the floor that is shown.</p>
          <div class="rtrad"><button type="button" class="rtk" data-rt="have" aria-describedby="rtharh">Open what you have …</button><button type="button" class="rtk" data-rt="ulkort">Take a photo</button><input type="file" id="rthave" aria-label="Open what you have" hidden></div>
          <div class="rtshell">${this.shellHtml()}</div>
          <div class="rtsk"><p class="rthj">Can an AI assistant read your floor plan? Windowlit has instructions for it, and checks the drawing it writes.</p><div class="rtrad"><button type="button" class="rtk" data-rt="answer">A drawing from an assistant …</button></div></div></fieldset>`;
  },
  /** A house made in Blender or by an assistant, when there is one. */
  shellHtml() {
    if (!this.plan.shell) return "";
    return `<div class="rtsk"><p class="rthj">A finished 3D model stands in for the drawn walls and roof. Rooms and lights come from the drawing.</p><div class="rtrad"><button type="button" class="rtk" data-rt="shell-away">Use the drawn walls</button></div></div>`;
  },
  async exportAll() { return (await import("./drawer-file.js")).filMethods.exportAll.call(this); },
  async importAnswer(text) { return (await import("./drawer-file.js")).filMethods.importAnswer.call(this, text); },
  async fromMap() { return (await import("./drawer-file.js")).filMethods.fromMap.call(this); },
  async fromAreas() { return (await import("./drawer-file.js")).filMethods.fromAreas.call(this); },
  // A wall that is pulled takes its rooms with it (wall-slide.js). What it was from the start is kept until the finger is lifted.
  slideFrom(id) { const walls = this.vg(), line = lineOf(walls, id), ids = new Set(walls.map((w) => w.id)); return line && { line, walls, rooms: this.rm(), openings: this.plan.openings.filter((o) => ids.has(o.wall)), others: this.plan.wallList.filter((w) => !ids.has(w.id) && Math.abs((w.storey || 0) - this.storey) === 1) }; },
  slideTo(s, d) { if (this.freehand || this.freeDrag) return this.slideBy(s, d); const m = this.middleOfSlide?.(s, d) ?? null, by = this.slideBy(s, m ?? settle(s.line, d, s.others)); if (m != null && Math.abs(by - m) > 0.001) this.onWall = null; return by; },
  slideBy(s, d) {   // to the millimetre: a length or a measure that was written
    // Only the distance changes until this drag ends. Keep the limits on its starting snapshot.
    s.limits ??= slideLimits(s.line, s.walls, s.rooms, s.openings);
    let r = slide(s.line, d, s.walls, s.rooms, s.openings, s.limits); this.holds = (s.holds ??= heldBy(s.line, s.walls).length > 0); this.held = !!lockedHurt(s.walls, r.walls).length; if (this.held) r = slide(s.line, 0, s.walls, s.rooms, s.openings, s.limits);
    const put = (l, fresh) => { const m = new Map(fresh.map((x) => [x.id, x])); return l.map((x) => m.get(x.id) || x); };
    this.plan.wallList = put(this.plan.wallList, r.walls); this.plan.room = put(this.plan.room, r.rooms); this.plan.openings = put(this.plan.openings, r.openings); return r.d;
  },
  // A wall that was written longer or shorter takes the wall at its end with it, so that the corner stays square and the rooms follow. true: done or refused, false: the end is free.
  lengthTo(w, L) {
    const x = wallAtEnd(w, this.vg(), lineOf); if (!x || !x.id) return false;
    const s = this.slideFrom(x.id), d = (L - this.lengthM(w)) * this.chordShare(w) * x.s; if (!s) return false;
    this.before(); const by = this.slideBy(s, d); if (Math.abs(by - d) > 0.006) { this.undoQuiet(); this.notify(this.stopText(this.lengthM(w) + by / (this.chordShare(w) * x.s), L), true); }
    return true;
  },
  /** A round wall keeps its turn, so its ends come nearer by this much of what the wall is made shorter. */
  chordShare(w) { const c = curveOf(w); return c.length ? c.chord / c.length : 1; },
  /** Why the wall stopped. fits: the measure it got to, asked: the one that was written. What is said is never more than what fits, so that it can be written. */
  stopText(fits, asked) {
    if (this.held) return LOCKED; if (this.holds) return HELD; if (!(fits > 0)) return "The wall cannot go further that way.";
    const e = GRID === FEET ? 0.0127 : 0.01, more = asked > fits, n = (more ? Math.floor(fits / e + 1e-6) : Math.ceil(fits / e - 1e-6)) * e;
    return say(more ? "The wall cannot go further that way. At most {a} m fits here." : "The wall cannot go further that way. It has to be at least {a} m here.", { a: m2(n) });
  },
  gridCell() { return GRID.cell; }, inSteps(s) { return inSteps(s); },
  undoQuiet() { const v = this.selected; this.restore(this.hist.pop()); this.selected = v; this.updTools(); },
  insideTo(r, what, v) {
    const z = insideSize(r.p, this.vg(), true); if (!z) return; const far = this.insideFar === "near" ? 1 : 0, side = z.across[what][far], id = wallOn(side, this.vg(), lineOf), s = id && this.slideFrom(id);
    if (!s) return this.notify("There is no wall on that side to move.", true);
    const k = what === "width" ? 0 : 1, out = Math.sign(s.line.n[k]) * (far ? -1 : 1), d = (v - z[what]) * out;
    this.before(); const by = this.slideBy(s, d); if (Math.abs(by - d) > 0.006) { this.undoQuiet(); this.drawSide(); return this.notify(this.stopText(z[what] + by * out, v), true); }
    this._tape?.known.wrote(this, r.id, what); this.after(""); const n = insideSize((this.plan.room.find((q) => q.id === r.id) || r).p, this.vg()) || z;
    this.notify(say("{a}: {b} × {c} m inside.", { a: r.nameLabel || say("The room"), b: m2(n.width), c: m2(n.depth) }));
  },
  insideHtml(r) {
    const z = insideSize(r.p, this.vg()); if (!z) return "";
    return `<div class="rtpar"><label for="rtib">Width inside (m)<input id="rtib" data-rv="width" inputmode="decimal" value="${esc(m2(z.width))}" autocomplete="off"></label>
        <label for="rtid">Depth inside (m)<input id="rtid" data-rv="depth" inputmode="decimal" value="${esc(m2(z.depth))}" autocomplete="off"></label></div>
        <label for="rtif">The wall that moves<select id="rtif" data-rv="far"><option value="far">The right or lower wall</option><option value="near"${this.insideFar === "near" ? " selected" : ""}>The left or upper wall</option></select></label>
        <p class="rthj">Measure from wall to wall and write it here. The rooms on the other side of the wall follow.</p>`;
  },
  m2Of(P) { return insideArea(P, this.vg()); },
  /** The floor of a room between its walls, without the holes in it. */
  m2Room(r) { return holesOf(r).length ? floorArea({ ...r, p: insideOutline(r.p, this.vg()) }) : this.m2Of(r.p); },
  slideWords(line, d) { const x = line.n[0] * d, z = line.n[1] * d; return say("The wall: {a} m {b}.", { a: m2(Math.abs(d)), b: AIM_DIR(Math.abs(x) > Math.abs(z) ? (x > 0 ? 0 : 180) : z > 0 ? 90 : 270) }); },
  slideStep(way) {
    const v = this.selected, s = v && v.type === "wall" && this.slideFrom(v.id); if (!s) return;
    this.before(); const d = this.slideBy(s, way * GRID.cell);   // exactly the step the button says, also for a wall off the grid
     if (Math.abs(d) < 0.005) { this.undoQuiet(); return this.modeKey(this.stopText(), true); }
    this.after(""); this.modeKey(this.slideWords(s.line, d), true);
    const b = this.dlg.querySelector(`[data-rt="slide"][data-d="${way}"]`); if (b) b.focus();
  },
  slideHtml(w) {
    const s = this.slideFrom(w.id); if (!s) return ""; const n = s.line.n, flat = Math.abs(n[0]) > Math.abs(n[1]), first = (flat ? n[0] : n[1]) < 0 ? 1 : -1;   // left or up is the first button
    return `<div class="rtpar" role="group" aria-label="${esc(say("Move the wall"))}">${[first, -first].map((d, i) => `<button type="button" class="rtk" data-rt="slide" data-d="${d}">${esc(inSteps(say("10 cm {a}", { a: AIM_DIR(flat ? (i ? 0 : 180) : i ? 90 : 270) })))}</button>`).join("")}</div><p class="rthj">The rooms beside the wall follow. You can also drag it in the drawing.</p>${this.splitHtml(w)}`;
  },
  wantIt() { this.want = true; const c = this.dlg && this.dlg.querySelector("#rtanv"); if (c) c.checked = true; },
  lampsFrom(list) { return import("./drawer-file.js").then((m) => m.filMethods.lampsFrom.call(this, list)); },
  async openAny(inp) { return (await import("./drawer-file.js")).filMethods.openAny.call(this, inp); },
  async importAll(inp) { return (await import("./drawer-file.js")).filMethods.importAll.call(this, inp); },
  others(e) {
    const t = e.target, pl = this.plan; if (!pl) return;
    if (t.id === "rtfil") return this.importAll(t);
    if (t.id === "rthave") return this.openAny(t);
    if (this.ulOthers(t) || this.vfOthers(t) || this.dkOthers(t) || this.viOthers(t) || this.krOthers(t)) return;
    if (t.id === "rtnul") return this.lastTo(t);
    if (t.id === "rtvan") return this.swapStorey(Number(t.value) || 0);
    if (t.dataset.prp) return this._prop.things.change(this, t);
    if (t.dataset.fasc) return this._mat.facadeColour(this, t.value, t);
    if (t.dataset.mnf) return this._many.others(this, t); if (t.dataset.rnd) return this._round.others(this, t); if (t.dataset.tps) return this._tops.others(this, t); if (t.dataset.hol) return this._holes.others(this, t);
    if (t.id === "rtmcw") return;
    if (t.dataset.mc) { const r = this.selected?.type === "room" && pl.room.find((q) => q.id === this.selected.id); return r ? this._tape.others(this, t, r) : undefined; }
    if (t.dataset.mine) { const r = pl.room.find((x) => x.id === t.dataset.id); return !r ? undefined : t.dataset.mine === "area" ? this.linkArea(r, t) : this.nameRoom(r, t.value); }
    if (t.closest("#rtp-rum") && !t.dataset.hus) {
      const from = t.dataset.now ?? (t.tagName === "SELECT" ? ([...t.options].find((o) => o.defaultSelected) || t.options[0]).value : t.defaultValue);
      this.fieldBack.push({ id: t.id, from, to: t.value }); this.fieldAgain = []; t.dataset.now = t.value; return this.updTools();
    }
    if (t.dataset.hus) {
      const f = t.dataset.hus;
      if (f === "use") { this.want = t.checked; this.wantPicked = true; for (const x of this.dlg.querySelectorAll("[data-hus=use]")) x.checked = t.checked; return; }
      this.before();
      if (f === "building") {
        const fresh = t.value === "apartment" ? "apartment" : "villa"; if (pl.building.type === fresh) { this.hist.pop(); return; }
        pl.building = { type: fresh, tr: pl.building.tr || 0 }; this.drawDraw();
        const r = this.dlg.querySelector(fresh === "apartment" ? "#rtbl" : "#rtbv"); if (r) r.focus();
        return this.notify(fresh === "apartment" ? "Apartment: the plot and roof are not shown in 3D. The roof you chose is saved if you switch back." : "House or townhouse: roof and plot are shown in 3D.");
      }
      if (f === "tr") { const v = num(t.value); if (v >= 0 && v <= 60) pl.building.tr = Math.round(v); else { this.hist.pop(); t.value = String(pl.building.tr); return this.notify("Stairs up must be between 0 and 60.", true); } }
      if (f === "nameLabel") pl.nameLabel = t.value.trim().slice(0, LIMIT.nameLabel);
      if (f === "north") { pl.north = Number(t.value) || 0; this.updNorth(); }
      if (f === "northAngle") { const g = degreesOf(t); if (g == null) { this.hist.pop(); t.value = deg(turn(pl.north)); return this.notify("The angle must be between 0 and 360 degrees.", true); } pl.north = g; t.value = deg(g); this.updNorth(); }
      if (f === "ceilHeight") { const v = num(t.value); if (v >= 2 && v <= 5) { pl.ceilHeight = v; told.ceilingSure(pl); return this.after(""); } else { this.hist.pop(); t.value = number(pl.ceilHeight, 2); return this.notify("The ceiling height must be between 2 and 5 metres.", true); } }
      if (f === "groundLevel") return (this.grounding = this.groundTo(t));
      this.updTools(); this.r3Upd(); if (f.startsWith("north")) this.draw(); return;
    }
    if (t.id === "rtnr") { this.dlg.querySelector("#rtng").value = deg(Number(t.value)); return; }
    if (t.id === "rtng") { const g = degreesOf(t), l = this.dlg.querySelector("#rtnr"); if (g == null) return this.notify("The angle must be between 0 and 360 degrees.", true); l.innerHTML = steps(g, wayText); return; }
    if (t.id === "rtvt" && !t.dataset.vv) { const v = num(t.value) / 100; if (v >= 0.05 && v <= 1) { this.thicknessWritten(v); this.drawUl(); } else { t.value = number((this.laterT || 0.15) * 100, 0); this.notify("The thickness must be between 5 and 100 cm.", true); } return; }
    const v = this.selected;
    if (t.dataset.vv && v && v.type === "wall") {
      const w = pl.wallList.find((x) => x.id === v.id); if (!w) return;
      if (t.dataset.vv === "side") { this.before(); if (!["outdoor", "neighbour", "indoor"].includes(t.value)) delete w.side; else w.side = t.value; this.after(""); this.drawSide(); this.draw();
        const fon = w.side === "neighbour" && pl.openings.some((o) => o.wall === w.id && !doorLik(o.type));
        return this.notify(fon ? "The wall faces a neighbour or stairwell but has windows – they are not shown in 3D." : say(({ outdoor: "The wall faces outdoors.", neighbour: "The wall faces a neighbour or stairwell.", indoor: "The wall faces another room." })[w.side] || "What the wall faces is taken from the drawing."), fon); }
      if (t.dataset.vv === "t") { const x = num(t.value) / 100; if (!(x >= 0.05 && x <= 1)) { t.value = number(w.t * 100, 0); return this.notify("The thickness must be between 5 and 100 cm.", true); } this.before(); w.t = x; this.laterT = x; }
      else {
        const L = t.dataset.vv === "lengthM" ? num(t.value) : this.lengthM(w), g = t.dataset.vv === "aimDir" ? Number(t.value) : t.dataset.vv === "angle" ? degreesOf(t) : this.exact(w);
        if (g == null) { t.value = deg(turn(this.exact(w))); return this.notify("The angle must be between 0 and 360 degrees.", true); }
        if (!(L >= 0.1 && L <= 100)) { t.value = m2(this.lengthM(w)); return this.notify("The length must be between 0.1 and 100 metres.", true); }
        if (t.dataset.vv === "lengthM" && w.locked) { t.value = m2(this.lengthM(w)); return this.notify(LOCKED, true); }
        if (t.dataset.vv === "lengthM" && this.lengthTo(w, L)) { const now = pl.wallList.find((x) => x.id === w.id), i = pl.wallList.indexOf(now); if (Math.abs(this.lengthM(now) - L) > 0.006) return this.drawSide(); this._tape?.known.wroteWall(this, w.id); this.after(this.wallText(now, i) + "."); return; }
        this.before(); const r = g * Math.PI / 180, K = L * this.chordShare(w); if (this.relocatePoint(w.b.slice(), [w.a[0] + Math.cos(r) * K, w.a[1] + Math.sin(r) * K]) === false) { this.undoQuiet(); this.drawSide(); return this.notify(this.still, true); }
      }
      if (t.dataset.vv === "lengthM") this._tape?.known.wroteWall(this, w.id);
      const i = pl.wallList.indexOf(w); this.after(i >= 0 ? this.wallText(w, i) + "." : "");
      return;
    }
    if (t.dataset.tr) return this.trimOthers(t);
    if (t.dataset.trone && v && v.type === "opening") return this.trimOne(v.id, t.dataset.trone, t.value);
    if (t.dataset.ov && v && v.type === "opening") { this.openingOthers(t, v.id); return; }
    if (t.dataset.rv && v && v.type === "room") {
      const r = pl.room.find((x) => x.id === v.id); if (!r) return;
      if (t.dataset.rv === "type") { this.before(); const had = pl.wallList.length; if (t.value === "balcony") { r.type = "balcony"; this.wallsAway(r); } else delete r.type; this.after(""); this.draw(); const away = had - pl.wallList.length; return this.notify(r.type ? say("{a} is a balcony: no roof, a railing where there is no wall.", { a: r.nameLabel || say("The room") }) + (away ? " " + say("The walls that came with the room are removed: {n}.", { n: away }) : "") : say("{a} is a regular room.", { a: r.nameLabel || say("The room") })); }
      if (/^(group|golvmat)$/.test(t.dataset.rv)) return this._mat.matOthers(this, t, r);
      if (t.dataset.rv === "nameLabel") return this.nameRoom(r, t.value);
      if (t.dataset.rv === "area") return this.linkArea(r, t);
      if (t.dataset.rv === "far") { this.insideFar = t.value; return; }
      if (t.dataset.rv === "width" || t.dataset.rv === "depth") {
        const n = num(t.value); if (!(n >= 0.3 && n <= 100)) { t.value = m2(insideSize(r.p, this.vg())[t.dataset.rv]); return this.notify("The measure must be between 0.3 and 100 metres.", true); }
        const id = t.id; this.insideTo(r, t.dataset.rv, n); const f = this.dlg.querySelector("#" + id); if (f && !this.k.shadowRoot.activeElement) f.focus(); return;
      }
      if (t.dataset.rv === "ceilHeight" || t.dataset.rv === "floor") {
        const th = t.dataset.rv === "ceilHeight", n = num(t.value), empty = !t.value.trim();
        if (!empty && !(th ? n >= 2 && n <= 5 : n >= -1.5 && n <= 1.5)) { t.setAttribute("aria-invalid", "true"); return this.notify(th ? "The ceiling height must be between 2 and 5 metres." : "The floor level must be between −1.5 and 1.5 metres.", true); }
        t.removeAttribute("aria-invalid"); this.before(); if (empty || (!th && !n)) delete r[t.dataset.rv]; else r[t.dataset.rv] = n; this.after("");
      }
      if (t.dataset.rv === "corner") { const pp = this.sameCorners(this.readCorner(t.value), r.p); if (!pp) { t.setAttribute("aria-invalid", "true"); return this.notify("The corners could not be read: at least three lines of x; y in metres.", true); } this.before(); const was = r.p; r.p = pp.map(circular); if (was.length === pp.length) carryFloors([r], (q) => r.p[was.findIndex((c) => equal(c, q))]); this._tape?.known.wroteCorners(this, was, r.id); this.after(`${r.nameLabel}: ${m2(this.m2Room(r))} m².`); }
    }
  },
  /** How far the floor of the house is above the ground. The step back takes the decks with it, since all of it is one drawing. */
  async groundTo(t) {
    const pl = this.plan, v = String(t.value).trim() ? Math.round(num(t.value)) : NaN, back = () => { this.hist.pop(); t.value = number(-100 * groundLevel(pl), 0); };
    if (!(v >= 0 && v <= 150)) { back(); return this.notify("The floor must be between 0 and 150 cm above the ground.", true); }
    if (v === Math.round(-100 * groundLevel(pl))) return back();
    const G = await import("./ground-follow.js"); if (this.plan !== pl) return;
    this.groundWas = G.setLevel(pl, v ? -v / 100 : 0, this.groundWas); const n = G.doorsWithoutSteps(pl, { ...pl.items, ...this.k._fmStorage });
    this.updTools(); this.r3Upd(); this.draw();
    this.notify([say("The floor is {n} cm above the ground. Decks by the house and what stands outdoors follow.", { n: v }), n ? say("Doors without a deck or steps outside: {n}. Draw them under Plot.", { n }) : ""].filter(Boolean).join(" "));
  },
  async save(b, tail = false) {
    if (this.proposal) return this._prop.save(this, b);
    await Promise.resolve(this.grounding).catch(() => {});   // a height that was typed just before the button was pressed
    const k = this.k, pl = this.plan, example = this.example(), want = this.want && !(example && !this.wantPicked && !pl.wallList.length);
    if (want && !pl.wallList.length) { this.notify("Draw at least one wall before the house can be shown in 3D.", true); return; }
    const earlier = !example && !!(k._data && k._data.drawn);   // the example is nobody's drawing
    if (want && !earlier && !example && !(await ask(this.k, this.inBrowser ? { title: "Show the drawn house?", text: "This browser will then show the drawn house instead of the house model. To see your lights, match each room to its Home Assistant area.", ja: "Show the drawn house" } : { title: "Show the drawn house on all screens?", text: "All screens will then show the drawn house instead of the house model. To see your lights, match each room to its Home Assistant area.", ja: "Show the drawn house" }))) return;
    block(b, true, true); this.notify("Saving …");
    try {
      const { Collision } = await import(new URL("../datasource.js" + new URL(import.meta.url).search, import.meta.url).href);
      let beforeUl = null, before3d = null, held = null;
      await theShape(); let wrote = ""; const own = stays.broughtOf(this), level = groundLevel(pl), moved = [JSON.parse(this.saved), tail && this.other, own?.from].some((v) => v && (groundLevel(v) !== level || heightsKey(v) !== heightsKey(pl))), G = moved && await import("./ground-follow.js"), I = moved && await import("./kit.js"); if (I) await I.types();
      const first = await this.fromFile(null);
      const fresh = await k._others(PLAN_KEY, (v) => {
      const iHA = this.cannon(v); if (iHA !== this.base && !(tail && this.other && iHA === this.cannon(this.other))) throw new Collision(v);
      if (first && !v.wallList.length) v = JSON.parse(JSON.stringify(first));   // the first change of a ready-made house
      wrote = JSON.stringify(this.drawingPart(pl)); const part = this.drawingPart(pl); delete part.brought; part.room = mergeRooms(pl.room, JSON.parse(this.saved).room, v.room);
      const before = held = stays.was(v); beforeUl = v.underlay; before3d = v.use ? JSON.parse(JSON.stringify(v)) : null;
      const go = G && G.shifter(planForm(v), Object.assign({}, planForm(v), part)); if (own) stays.unpack(own, v, part, G, I?.TYPES); else if (go && v.items) v.items = { ...v.items, ...G.shiftItems(v.items, go, I.TYPES) };
      markNew(v, example); Object.assign(v, part, { use: want }); if (!part.origin) delete v.origin;
      return { write: normPlan(stays.settled(own, stays.saving(this, before, v))) };
      }, planForm); const late = JSON.stringify(this.drawingPart(pl)) !== wrote;   // somebody went on drawing while it was being saved
      if (own) { const { items, yard } = planForm(fresh); for (const [f, x] of [["items", items], ["yard", yard]]) if (x) pl[f] = x; else delete pl[f]; if (!late || pl.brought === JSON.parse(wrote).brought) delete pl.brought; }
      const linked = await stays.saved(this, planForm(fresh), held);
      this.base = this.cannon(planForm(fresh)); this.collisionAway();
      this.ulAfterSave(beforeUl, planForm(fresh).underlay);
      pl.use = want; this.saved = JSON.stringify(this.drawingPart(late ? { ...planForm(fresh), use: want } : pl)); this.drafts?.drop(wrote); this.draftNow(); k._plan = planForm(fresh);
      let placed = ""; if (G && earlier && want && before3d) placed = await G.followStores(k, before3d, planForm(fresh), I.TYPES);   // before what is new is put in: that is at its height already
      if (this.newLamps) { const M = await import(new URL("./lamps-in-file.js" + new URL(import.meta.url).search, import.meta.url).href); await M.place(k, planForm(fresh), this.newLamps); this.newLamps = null; }
      if (this.newFurniture) { const M = await import(new URL("./plan-furniture.js" + new URL(import.meta.url).search, import.meta.url).href); placed = [placed, await M.place(k, planForm(fresh), this.newFurniture)].filter(Boolean).join(" "); this.newFurniture = null; }
      if (earlier && want && before3d) {
        const M = await import(new URL("./planbuild-ground.js" + new URL(import.meta.url).search, import.meta.url).href);
        const fr = stays.frame(M.frameIPlan, before3d), er = stays.frame(M.frameIPlan, planForm(fresh));
        await k._others("sg_zigbee_pos", (v) => (M.zbRecalc(v, fr, er) ? null : { write: null }));
      }
      placed = [placed, linked].filter(Boolean).join(" "); block(b, false);
      if (this.changed()) { this.draftNow(); this.unbuilt = want || earlier; return this.notify("Saved, but not what you changed while it was being saved. Save again.", true); }
      if (want || earlier) {
        closeDialog(this.dlg); this.unbuilt = false;
        await k._buildAbout();
        const f = k.shadowRoot && k.shadowRoot.querySelector('.ovrad[data-fn="designer"] [data-rt="draw"]'); if (f) f.focus(); else if (k._canvas) k._canvas.focus();
        if (example) return this.onwards(k);
        const roof = want && k._fmActive?.roofNews?.();   // what lay on a roof that is changed
        k._message((placed ? placed + " " : "") + say(roof || (this.inBrowser ? (want ? "The drawing is saved in this browser only. Save as file takes it along, for example to Home Assistant." : "The drawing is saved in this browser only. Tick Show my drawing in 3D when it should be used.") : want ? "Drawing saved. Missing lights? Open Rooms and check Area in HA." : "Drawing saved. Tick Show my drawing in 3D and save again to display it."))); setTimeout(() => k._message(""), roof || placed ? 15000 : 5000);
        return;
      }
      this.notify((placed ? placed + " " : "") + say(this.want ? "The drawing is saved. It is shown in 3D when it has a wall." : this.inBrowser ? "The drawing is saved in this browser only. Tick Show my drawing in 3D when it should be used." : "The drawing is saved in HA. Tick Show my drawing in 3D when it should be used."));
    } catch (e) {
      block(b, false); if (e && e.collision) return this.collisionShow(e.now);
      k._error("the drawing tool (save)", e);
      this.notify(say("Could not save ({a}). The drawing is still here – try again.", { a: why(e) }), true);
    }
  },
  // The first house is drawn and shown. Furniture is next, and nobody should have to look for it.
  async onwards(k) {
    if (!(await ask(k, { title: "Your house is shown", text: "Do you want to furnish it now? You can do it later too: Design → Add.", ja: "Furnish", no: "Later" }))) return;
    const S = k._schedule, open = S && S.open; if (S && !open) S.tab = "furnish";   // the same page as Design → Add
    if (!k._mode || (await k._mode.swap("planera")) === false) return;
    if (open) k._sheet.chooseTab("furnish");
    const add = k.shadowRoot.querySelector('.ovrad[data-fn="items"] [data-fm="fresh"]'); if (add) add.click();
  },
  chooseTools(vk) {
    this.holePart = null; if (this.facadePick || this.floorPart || this.many) { this.facadePick = this.floorPart = this.many = null; this.drawSide(); }
    if (vk !== "choose") this.r3Aside();
    this.tools = vk; this.chain = null; this.roomP = null; if (this.ulMode) { this.ulCancel(); this.drawUl(); }
    this.hintOver = this.selected; this.updTools(); this.draw(); this.modeKey("", true);   // what was said before belongs to the tool before
    if (vk[0] === "t") { this.drawSide(); return this.notify({ tgrans: "Plot boundary: drag from one corner to the opposite one, or tap the corners.", tmark: "Ground surface: pick a kind and drag from one corner to the opposite one, or tap the corners.", tdack: "Deck: drag from one corner to the opposite one, or tap the corners.", tbed: "Flowerbed: drag from one corner to the opposite one, or tap the corners.", tchoose: "Select and move: tap something on the plot, then drag it." }[vk]); }
    this.notify("");
  },

  size() { const c = this.cv, r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1; return { w: r.width, h: r.height, d }; },
  /** Shows all of the drawing again, unless somebody has moved the view or zoomed. */
  refit() { if (this.fitted && this.view && ["s", "cx", "cz"].every((k) => this.view[k] === this.fitted[k])) this.adapt(); },
  adapt() {
    const pl = this.plan, u = this.ul(), alla = [...pl.wallList.flatMap(inPieces).flatMap((w) => [w.a, w.b]), ...pl.room.flatMap((r) => r.p), ...(u && u.isVisible ? this.ulCorner(u) : []), ...(this.krMode === "plot" ? [pl.plot, ...["mark", "deck", "lines", "beds"].flatMap((x) => pl[x] || [])].flatMap((x) => (x && x.p) || []) : [])];
    const s = this.cv ? this.size() : { w: 800, h: 500 }, xs = alla.map((q) => q[0]), zs = alla.map((q) => q[1]);
    const b = alla.length ? [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] : [-1, -1, 11, 9];
    if (this.krMode === "plot" && !pl.plot && alla.length) for (const k of [0, 1]) { b[k] -= 8; b[k + 2] += 8; }   // room to draw the boundary round the house
    const wide = Math.max(4, b[2] - b[0]), deep = Math.max(4, b[3] - b[1]), room = this.krMode === "plot" || !pl.wallList.length || (u && u.isVisible) ? 0 : AROUND, fit = (px, m) => Math.min(px / (m + 2), room ? (px - 2 * room) / (m + 0.3) : Infinity);   // the measures round the house have their place outside it, and the scale is under them
    this.view = { s: Math.max(LEAST, Math.min(400, Math.min(fit(s.w, wide), fit(s.h - (room && 20), deep)))), cx: (b[0] + b[2]) / 2, cz: (b[1] + b[3]) / 2 }; if (room) this.view.cz += 10 / this.view.s; this.fitted = { ...this.view };
  },
  toSk(q) { const s = this.size(), v = this.view; return [s.w / 2 + (q[0] - v.cx) * v.s, s.h / 2 + (q[1] - v.cz) * v.s]; },
  toV(x, y) { const s = this.size(), v = this.view; return [v.cx + (x - s.w / 2) / v.s, v.cz + (y - s.h / 2) / v.s]; },
  zoomTo(f, x, y) {
    const s = this.size(); if (x == null) { x = s.w / 2; y = s.h / 2; }
    const before = this.toV(x, y); this.view.s = Math.max(LEAST, Math.min(400, this.view.s * f));
    const after = this.toV(x, y); this.view.cx += before[0] - after[0]; this.view.cz += before[1] - after[1]; this.draw();
  },
  corner(ghost) {
    const out = [], including = (x) => this.turnedOn(x) || (ghost && (x.storey || 0) === this.storey - 1);
    const round = this.plan.wallList.filter((w) => arcOf(w) && including(w));   // the corners of a room along a round wall are the wall itself, not corners to take hold of
    for (const w of this.plan.wallList) if (including(w)) out.push(w.a, w.b); for (const r of this.plan.room) if (including(r)) { const mine = round.filter((w) => (w.storey || 0) === (r.storey || 0)); out.push(...(mine.length ? r.p.filter((q) => !wallUnder(q, mine)) : r.p)); } return out;
  },
  whenCorner(sx, sy, except, custom) {
    let bestOf = null, bd = custom ? this.reach() : LAP;
    for (const q of this.corner(!custom)) { if (except && equal(q, except)) continue; const [x, y] = this.toSk(q), d = Math.hypot(x - sx, y - sy); if (d < bd) { bd = d; bestOf = q; } }
    return bestOf;
  },

  /** Lines a point up with corners far away. except = the corner that is dragged. */
  align(p, from, angle, except) {
    if (this.krMode ? this.tools !== "tdack" : !(except || this.tools === "wall" || this.tools === "room")) return null;
    const near = Math.min((this.finger ? 12 : 8) / this.view.s, 0.15), r = alignTo(p, [...this.corner(true), ...(this.roomP || [])].filter((q) => !(except && equal(q, except))), near, gridOn(this, p, except), from, angle); if (!r) return null;
    const at = circular(r.p); this.guides = { at, lines: r.lines.filter((q) => !equal(q, at)) }; return at;
  },
  /** Where a point goes under the finger. On a picture the middle of a wall in it comes before the grid (drawer-exact.js). */
  snap(sx, sy, from, except) { if (this.freehand || this.freeDrag) return { p: this.toV(sx, sy) }; const M = this.middleHere?.(this.toV(sx, sy), except), r = designer.snapTo.call(this, sx, sy, from, except, M); return M && !r.corner ? { p: this.toMiddle(r.p, M, from) } : r; },
  snapTo(sx, sy, from, except, M) {
    const avr = gridOf(this, sx, sy, except);
    const h = this.whenCorner(sx, sy, except), R = this.tools === "room" && this.roomP && this.roomP.length >= 3 ? this.roomP[0] : null, far = (q) => { const [x, y] = this.toSk(q); return Math.hypot(x - sx, y - sy); };
    if (R && far(R) < this.reach() && (!h || far(R) <= far(h))) return { p: R.slice(), corner: true };   // the first corner closes a room, also off the grid and at any angle from the last one
    if (h && !(M && this.otherWall(h, M))) return { p: h.slice(), corner: true };
    const p = this.toV(sx, sy), deck = this.deckAt?.(p, GRID.cell); if (deck) return { p: deck };
    if (from) {
      const dx = p[0] - from[0], dz = p[1] - from[1], L = avr(Math.hypot(dx, dz)), g = Math.round(Math.atan2(dz, dx) * 180 / Math.PI / ANGLE) * ANGLE * Math.PI / 180;
      const on = this.toWall([from[0] + Math.cos(g) * Math.hypot(dx, dz), from[1] + Math.sin(g) * Math.hypot(dx, dz)], from); if (on) return { p: on };
      const line = this.align([from[0] + Math.cos(g) * Math.hypot(dx, dz), from[1] + Math.sin(g) * Math.hypot(dx, dz)], from, g); if (line) return { p: line };
      return { p: circular([from[0] + Math.cos(g) * L, from[1] + Math.sin(g) * L]) };
    }
    return { p: this.toWall(p) || this.align(p, null, 0, except) || circular([avr(p[0]), avr(p[1])]) };
  },
  // A wall or a room that is drawn against a wall ends on it, though that wall has a measure of its own and is off the grid.
  // So does a deck.
  toWall(p, from) { const q = (this.krMode ? this.tools === "tdack" : this.tools === "wall" || this.tools === "room") && ontoWall(p, this.vg(), WALL_NEAR, gridOn(this, p), from); return q ? circular(q) : null; },
  reach() { return this.finger ? 22 : LAP; },
  hit(sx, sy) {
    const p = this.toV(sx, sy);
    let bestOf = null, bd = Infinity;
    for (const o of this.op()) {
      const w = this.plan.wallList.find((x) => x.id === o.wall); if (!w) continue;
      const [A, B] = this.openingSk(o, w), vx = B[0] - A[0], view = B[1] - A[1], l2 = vx * vx + view * view || 1, t = ((sx - A[0]) * vx + (sy - A[1]) * view) / l2, m = Math.max(0, this.reach() / Math.sqrt(l2) - 0.5);
      if (t < -m || t > 1 + m) continue;
      const d = Math.hypot(sx - A[0] - t * vx, sy - A[1] - t * view);
      if (d < Math.max(this.reach(), w.t * this.view.s / 2 + 4) && d < bd) { bd = d; bestOf = { type: "opening", id: o.id }; }
    }
    if (bestOf) return bestOf; const own = this.proposal && !this.krMode && this.tools === "choose" && this._prop.things.hit(this, p); if (own) return own;
    this.vg().forEach((w) => {
      const d = nearest(w, p).d * this.view.s;
      if (d < Math.max(LAP, w.t * this.view.s / 2 + 4) && d < bd) { bd = d; bestOf = { type: "wall", id: w.id }; }
    });
    if (bestOf) return bestOf;
    const room = this.rm(); for (let i = room.length - 1; i >= 0; i--) if (inside(p, room[i].p)) return { type: "room", id: room[i].id };
    return null;
  },

  point(sn, sx, sy) {
    const p = sn.p, pl = this.plan;
    if (this.krPoint(p)) return;
    if (this.tools === "wall") {
      if (!this.chain) { this.chain = { start: p, last: p, pts: [p] }; this.modeKey(say("Wall starts at {a}. Set the next point.", { a: `${m2(p[0])}; ${m2(p[1])}` }), true); this.draw(); return; }
      const from = this.chain.last;
      if (equal(from, p)) { this.chain = null; this.draw(); this.modeKey("Wall finished.", true); return; }
      const c = this.chain; if (this.askThickness?.([[from, p]], () => { this.chain = c; this.point(sn, sx, sy); if (this.chain && c.pulled) this.chain.pulled = true; }, () => { if (c.pulled && c.pts.length < 2) this.chain = null; })) return;
      this.before(); const w = this.addWall(from, p); if (!w) return;
      const closed = equal(p, this.chain.start);
      this.chain = closed ? null : { start: this.chain.start, last: p, pts: [...this.chain.pts, p] };
      const freshOnes = this.tallySuggestion(); this.after("");
      const fy = freshOnes.length ? " " + say("The walls enclose an area of {a} m² – Make a room is under Suggested rooms.", { a: m2(this.m2Of(freshOnes[0])) }) : (this.sharing || []).length ? " " + say("The walls divide {a} – Split the room is under Suggested rooms.", { a: this.sharing[0].r.nameLabel || say("a room") }) : closed ? " " + say("The walls are closed.") : "";
      this.modeKey(say("Wall {a}: {b} m, {c}°.", { a: pl.wallList.length, b: m2(this.lengthM(w)), c: this.angle(w) }) + (this.thicknessSaid?.() || "") + fy + (closed ? "" : " " + say("Continue, or tap Finish the wall.")), true);
      return;
    }
    if (this.tools === "room") {
      if (this.roomP && this.roomP.length >= 3 && equal(p, this.roomP[0])) return this.closeRoom();
      if (this.roomP && this.roomP.some((q) => equal(q, p))) { this.modeKey("That corner is already in the room.", true); return; }
      (this.roomP ||= []).push(p); this.draw(); this.updTools();
      this.modeKey(say("Corner {n}: {a}.", { n: this.roomP.length, a: `${m2(p[0])}; ${m2(p[1])}` }) + (this.roomP.length >= 3 ? " " + say(this.floorPart ? "Tap the first corner to close." : "Tap the first corner, or Close the room.") : ""), true);
      return;
    }
    if (this.tools === "door" || this.tools === "windowPane") {
      const tr = sx != null ? this.hit(sx, sy) : this.hitPoint(p);
      if (tr && tr.type === "opening") { this.selected = tr; this.drawSide(); this.draw(); this.modeKey(this.pickedText(tr) + " " + say("Drag it along the wall to move it."), true); return; }
      const nv = this.nearWall(sx != null ? this.toV(sx, sy) : p);
      if (!nv) { this.modeKey(say("Tap a wall to set {a} there.", { a: say(this.tools === "door" ? "a door" : "a window") }), true); return; }
      return this.addOpening(this.tools, nv.w, nv.s);
    }

    if (this.tools === "choose" && !this.facadePick && !this.many && told.tap(this, ...(sx != null ? [sx, sy] : this.toSk(p)))) return;
    const t = sx != null ? this.hit(sx, sy) : this.hitPoint(p);
    if (this.facadePick) return this._mat.facadeMark(this, t);
    if (this.many) return this._many.mark(this, t);
    this.selected = t; const also = under.press(this, ...(sx != null ? [sx, sy] : this.toSk(p)));
    this.drawSide(); this.draw(); if (t) this.toSelected();
    this.modeKey(this.pickedText(t) + also, true);
  },
  pullOpening(id, sx, sy) {
    const o = this.plan.openings.find((q) => q.id === id), w = o && this.plan.wallList.find((q) => q.id === o.wall); if (!w) return;
    const n = this.normOpening(Object.assign({}, o, { pos: (this.freehand || this.freeDrag ? (v) => v : avr)(nearest(w, this.toV(sx, sy)).s) }), w);
    if (n && !this.collision(n) && Math.abs(n.pos - o.pos) > 0.001) o.pos = n.pos;
    this.cv.style.cursor = "grabbing"; this.draw(); this.modeKey(say("{a}: {b} m from the start of the wall.", { a: this.openingName(o), b: m2(o.pos) }));
  },
  openingSk(o, w) {
    const { a, b } = openingAt(w, o); return [this.toSk(a), this.toSk(b)];
  },
  hitPoint(p) { const [x, y] = this.toSk(p); return this.hit(x, y); },
  closeRoom() {
    if (this.krMode === "plot") return this.outdoorClose();
    if (this.floorPart) return this.holePart ? this._holes.close(this) : this._mat.surf.closePart(this);
    if (!this.roomP || this.roomP.length < 3) { this.modeKey("A room needs at least three corners.", true); return; }
    if (Math.abs(surface(this.roomP)) < 0.25) { this.modeKey("The room would be too small (under 0.25 m²). Place the corners further apart.", true); return; }
    const P = this.roomP; if (this.askThickness?.(P.map((q, i) => [q, P[(i + 1) % P.length]]), () => { this.roomP = P; this.closeRoom(); this.updTools(); this.draw(); })) return;
    this.before(); const r = this.addRoom(ringAlong(this.roomP, this.vg())); this.roomP = null; if (!r) return;
    const n = this.wallsRound(r);
    this.selected = { type: "room", id: r.id };
    this.after(""); this.toSelected(); this.modeKey(say("{a} created, {b} m². Give it a name under Selected.", { a: r.nameLabel, b: m2(this.m2Of(r.p)) }) + this.wallsSaid(n), true);
  },
  modeKey(t, important, quiet) {
    if (!this.modeEl) return;
    clearTimeout(this.modeT);
    if (important) { if (!quiet) this.notify(""); this.modeEl.textContent = t; this.calm = performance.now() + 2500; return; }
    if (performance.now() < (this.calm || 0)) return;
    this.modeT = setTimeout(() => { if (this.modeEl) this.modeEl.textContent = t; }, 350);
  },
  /** Width and depth between the walls of the room that is being dragged out, or of the area on the plot, or null. */
  boxInside() {
    const u = this.pull; if (!u || u.kind !== "room") return null;
    if (u.area) return this.areaSize(pulling.boxOf(u.from, this.mark));
    const P = pulling.boxOf(u.from, this.mark), size = Math.abs(surface(P)) > 0.01 && insideSize(P, [...this.vg(), ...sidesWithoutWall(P, this.vg()).map(([a, b]) => ({ a, b, t: this.thickness() }))]);
    return size && size.width > 0 && size.depth > 0 ? size : null;
  },
  /** The finger is lifted after a drag. True when something was drawn, or was too small to be. */
  pullEnd(x, y) {
    const u = this.pull, to = pulling.pullTo(this, x, y, latestPkt(this)), what = pulling.outcome(u, to, x, y); this.pull = null; this.mark = to;
    if (what === "tap") return false;
    if (what === "small") { this.draw(); this.modeKey(u.kind === "line" ? "Drag further: a part of the line is at least 0.2 m." : u.area ? "Drag from one corner to the opposite one. Each side is at least 0.2 m." : u.kind === "room" ? "Drag from one corner of the room to the opposite one. Each side is at least 0.5 m." : "Cancelled.", true); return true; }
    if (what === "room") { this.roomP = pulling.boxOf(u.from, to); this.closeRoom(); this.roomP = null; this.updTools(); this.draw(); return true; }
    if (what === "line") { if (!this.roomP) this.outdoorPoint(u.from); this.outdoorPoint(to); this.updTools(); this.draw(); return true; }
    if (!this.chain || !equal(this.chain.last, u.from)) this.chain = { start: u.from, last: u.from, pts: [u.from], pulled: true };
    const { pulled } = this.chain; this.point({ p: to }); if (this.chain && pulled) this.chain.pulled = true;
    return true;
  },
  inLine() { return this.guides && equal(this.guides.at, this.mark) ? this.guides.lines : []; },
  groundMode() {
    if (this.ulMode === "scale" && this.ulP?.length === 2) return say("Enter the real distance between A and B.");
    const m = this.mark, from = this.lineLast?.() || latestPkt(this), box = this.boxInside(); if (box) return this.pull.area ? this.areaSaid(box) : say("The room: {a} × {b} m inside.", { a: m2(box.width), b: m2(box.depth) }) + (this.middleSaid?.() || "");
    let t = say("Cursor: x {a} m, y {b} m.", { a: m2(m[0]), b: m2(m[1]) });
    if (from) { const L = Math.hypot(m[0] - from[0], m[1] - from[1]), g = Math.round(((Math.atan2(m[1] - from[1], m[0] - from[0]) * 180 / Math.PI) + 360) % 360); if (L > 0) t += " " + say("{a} m from the previous point, {b}°.", { a: m2(L), b: g }); }
    t += (this.deckEdgeNow?.() || "") + (this.middleSaid?.() || "");
    const h = this.corner().find((q) => equal(q, m)); if (h) t += " " + say("On a corner."); else if (this.inLine().length) t += " " + say("In line with a corner.");
    if (this.tools === "door" || this.tools === "windowPane") { const nv = this.nearWall(m); t += " " + (nv ? say("On wall {a}, {b} m from the start. Enter sets {c}.", { a: this.plan.wallList.indexOf(nv.w) + 1, b: m2(nv.s), c: say(this.tools === "door" ? "a door" : "a window") }) : say("Not on any wall.")); }
    return t;
  },
  listenCanvas() {
    const c = this.cv; let down = null, drag = null, pinch = null; const fingers = new Map();
    const two = () => { const [a, b] = [...fingers.values()]; return { d: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
    c.addEventListener("pointerdown", (e) => {
      this.freeDrag = !!e.altKey;
      const pan = e.pointerType === "mouse" && (e.button === 1 || (e.button === 0 && e.shiftKey)); if (e.button !== 0 && e.pointerType === "mouse" && !pan) return;
      if (e.button === 1) e.preventDefault();   // no scrolling circle from the browser
      c.focus({ preventScroll: true }); c.setPointerCapture(e.pointerId);
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      this.finger = e.pointerType === "touch"; if (this.finger) fingers.set(e.pointerId, [x, y]);
      if (fingers.size > 1) { if (down && down.many) this._many.drop(this, down.many); if (down && down.bend) this._round.drop(this, down.bend); if (down?.th) this._prop.things.drop(this, down.th); if (down?.plot && down.move) this._plot.drop(this, down.plot); if (down && down.move && (down.corner || down.opening || down.slide || down.ul)) this.after(""); down = drag = this.pull = this.lens = null; this.draw(); if (fingers.size === 2) pinch = two(); return; }
      down = { x, y, cx: this.view.cx, cz: this.view.cz, move: false, pan };
      if (pan) return;
      if (this.ulMode === "relocate" && this.ul()) { const u = this.ul(); down.ul = [u.x, u.z]; return; }
      if (this.ulMode === "scale") return;
      if (this._plot?.on(this)) { down.plot = this._plot.grab(this, x, y); return; }
      if (pulling.pulls(this)) { down.pull = pulling.begin(this, x, y); return; }
      if (this.tools === "choose" && !this.many) { const h = this.whenCorner(x, y, null, true); if (h) down.corner = h.slice(); else if (this._round?.grab(this, x, y)) { down.bend = this._round.begin(this); return; } }
      if (!down.corner && ["choose", "door", "windowPane"].includes(this.tools)) { const t = this.hit(x, y); if (t && this.many) down.wall = t.type === "opening" ? this.plan.openings.find((o) => o.id === t.id).wall : t.type === "wall" ? t.id : null; else if (t && t.type === "opening") down.opening = t.id; else if (t && t.type === "thing") down.thing = t.id; else if (t && t.type === "wall" && this.tools === "choose") down.wall = t.id; }
    });
    c.addEventListener("pointermove", (e) => {
      this.freeDrag = !!e.altKey;
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [x, y]);
      if (pinch) { if (fingers.size === 2) { const n = two(); this.view.cx -= (n.x - pinch.x) / this.view.s; this.view.cz -= (n.y - pinch.y) / this.view.s; this.zoomTo(n.d / pinch.d, n.x, n.y); pinch = n; } return; }
      if (down) {
        if (!down.move && Math.hypot(x - down.x, y - down.y) > 8 && down.ul) { down.move = true; this.before(); }
        if (down.ul && down.move) { const u = this.ul(); if (u) { u.x = Math.round((down.ul[0] + (x - down.x) / this.view.s) * 100) / 100; u.z = Math.round((down.ul[1] + (y - down.y) / this.view.s) * 100) / 100; this.draw(); } return; }
        if (!down.move && Math.hypot(x - down.x, y - down.y) > 8) { down.move = true; if (down.corner) { this.before(); drag = down.corner; this.still = ""; } if (down.opening) { this.before(); down.openingStart = (this.plan.openings.find((o) => o.id === down.opening) || {}).pos; this.selected = { type: "opening", id: down.opening }; }
          if (down.thing) down.th = this._prop.things.begin(this, down.thing);
          if (this.many) { if (this.many.has(down.wall)) down.many = this._many.begin(this); }
          else if (down.wall && (down.slide = this.slideFrom(down.wall))) { this.before(); this.selected = { type: "wall", id: down.wall }; } }
        if (down.move) {
          if (down.pull) { this.pull = down.pull; this.lens = this.finger; this.mark = pulling.pullTo(this, x, y, latestPkt(this)); this.draw(); this.modeKey(this.groundMode()); return; }
          if (down.th) return this._prop.things.drag(this, down.th, (x - down.x) / this.view.s, (y - down.y) / this.view.s);
          if (down.opening) { this.pullOpening(down.opening, x, y); return; }
          if (down.bend) return this._round.drag(this, down.bend, (x - down.x) / this.view.s, (y - down.y) / this.view.s);
          if (down.plot) return this._plot.drag(this, down.plot, (x - down.x) / this.view.s, (y - down.y) / this.view.s);
          if (down.many) return this._many.drag(this, down.many, (x - down.x) / this.view.s, (y - down.y) / this.view.s);
          if (down.slide) { const l = down.slide.line; down.slid = this.slideTo(down.slide, ((x - down.x) * l.n[0] + (y - down.y) * l.n[1]) / this.view.s); this.draw(); this.modeKey(this.held ? say(LOCKED) : this.slideWords(l, down.slid) + (this.onWall ? " " + say("The wall is in the middle of the wall in the picture.") : "")); return; }
          if (drag) { this.lens = this.finger; const to = this.snap(x, y, null, drag).p; if (this.relocatePoint(drag, to) === false) { this.draw(); this.modeKey(say(this.still)); return; } drag = to; this.mark = to; this.draw(); this.modeKey(say("The corner: {a}.", { a: `${m2(to[0])}; ${m2(to[1])}` })); }
          else { this.view.cx = down.cx - (x - down.x) / this.view.s; this.view.cz = down.cz - (y - down.y) / this.view.s; this.draw(); }
          return;
        }
      }
      if (this._plot?.on(this)) { this.mark = this.toV(x, y); c.style.cursor = this._plot.cursor(this, x, y); this.draw(); return; }
      const from = latestPkt(this);
      this.mark = this.snap(x, y, from).p; this.draw(); this.modeKey(this.groundMode());
      const vk = this.tools, knob = vk === "choose" && !this.whenCorner(x, y) && this._round?.grab(this, x, y), tr = !knob && ["choose", "door", "windowPane"].includes(vk) && !(vk === "choose" && this.whenCorner(x, y)) ? this.hit(x, y) : null;
      c.style.cursor = knob ? "grab" : vk === "choose" && this.whenCorner(x, y) ? "move" : tr && (tr.type === "opening" || tr.type === "thing") ? "grab" : tr && tr.type === "wall" && vk === "choose" ? "move" : "";
    });
    const end = (e) => {
      this.freeDrag = !!e.altKey;
      try { finishPointer(e); } finally { this.freeDrag = false; }
    };
    const finishPointer = (e) => {
      fingers.delete(e.pointerId); if (pinch) { if (!fingers.size) pinch = null; return; }
      if (!down) return;
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, var_ = down; down = null; this.lens = null;
      if (var_.pan && (var_.move || e.button === 1)) return;
      if (var_.pull && var_.move) { if (e.type === "pointercancel") { this.pull = null; this.draw(); return; } if (this.pull && this.pullEnd(x, y)) return; var_.move = false; }
      if (var_.bend) return this._round.drop(this, var_.bend, e.type === "pointercancel");
      if (var_.th) return this._prop.things.drop(this, var_.th, e.type === "pointercancel");
      if (var_.plot && var_.move) return this._plot.drop(this, var_.plot, e.type === "pointercancel");
      if (var_.many) return this._many.drop(this, var_.many, e.type === "pointercancel");
      if (var_.slide) {
        this.onWall = null;
        if (Math.abs(var_.slid || 0) < 0.005) { this.undoQuiet(); this.drawSide(); this.draw(); if (this.held || this.holds) this.modeKey(say(this.stopText()), true); return; }
        this.after(""); this.modeKey(this.slideWords(var_.slide.line, var_.slid), true); return;
      }
      if (drag) { const still = equal(drag, var_.corner); drag = null; if (still) { this.hist.pop(); this.updTools(); this.drawSide(); this.draw(); if (this.still) this.modeKey(say(this.still), true); return; } this.after(""); this.modeKey("Corner moved.", true); return; }
      if (var_.ul) { if (var_.move) { this.after(""); const u = this.ul(); this.modeKey(u ? say("Image moved (centre {a}).", { a: `${m2(u.x)}; ${m2(u.z)}` }) : say("Image moved."), true); } return; }
      if (this.ulMode === "scale" && !var_.move && e.type !== "pointercancel") { this.mark = this.toV(x, y); this.ulShellPoint(this.mark); return; }
      if (var_.opening && var_.move) {
        const o = this.plan.openings.find((q) => q.id === var_.opening);
        if (!o || Math.abs(o.pos - var_.openingStart) < 0.005) { this.undoQuiet(); this.drawSide(); this.draw(); return; }
        this.after(""); this.modeKey(say("{a} moved to {b} m from the start of the wall.", { a: this.openingName(o), b: m2(o.pos) }), true); return;
      }
      if (var_.move || e.type === "pointercancel") return;
      if (this._plot?.on(this)) { this.mark = this.toV(x, y); this._plot.tap(this, x, y); return; }
      if ((e.ctrlKey || e.metaKey) && this._many.tap(this, x, y)) return;
      const from = latestPkt(this);
      const sn = this.snap(x, y, from); this.mark = sn.p; this.point(sn, x, y);
    };
    c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
    c.addEventListener("dblclick", (e) => { e.preventDefault(); if (this.chain) { this.chain = null; this.draw(); this.modeKey("Wall finished.", true); } else if (this.roomP && this.roomP.length >= 3) this.closeRoom(); });
    c.addEventListener("wheel", (e) => { e.preventDefault(); const r = c.getBoundingClientRect(); this.zoomTo(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    c.addEventListener("keydown", (e) => this.tangent(e));
    c.addEventListener("focus", () => { this.draw(); if (!this.statusEl.textContent && !this.chain && !this.roomP) this.modeKey(this.groundMode(), true, true); });
  },
  tangent(e) {
    const K = e.key, step = e.shiftKey ? GRID.step : GRID.cell;
    const arrow = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[K];
    if (this._plot?.key(this, e, arrow)) return;
    if (arrow && this.many && this.many.size && e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); return this._many.step(this, arrow); }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && K.toLowerCase() === "a" && this.tools === "choose" && !this.krMode && !this.ulMode) { e.preventDefault(); return this._many.everything(this); }
    if (arrow && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      if (this.ulMode === "relocate" && this.ul()) { if (!e.repeat) this.before(); this.ulRelocate(arrow[0], arrow[1]); this.updTools(); const u = this.ul(); this.modeKey(say("Image centre: {a}.", { a: `${m2(u.x)}; ${m2(u.z)}` })); return; }
      this.mark = this.deckStep?.(arrow, GRID.cell) || circular([avr(this.mark[0] + arrow[0]), avr(this.mark[1] + arrow[1])]);
      const [x, y] = this.toSk(this.mark), s = this.size();
      if (x < 20 || y < 20 || x > s.w - 20 || y > s.h - 20) { this.view.cx = this.mark[0]; this.view.cz = this.mark[1]; }
      this.draw(); this.modeKey(this.groundMode()); return;
    }
    if (K === "Enter" || K === " ") {
      e.preventDefault();
      if (this.ulMode === "scale") return this.ulShellPoint(this.mark.slice());
      if (this.ulMode === "relocate") return this.ulModeAssign("relocate");
      if (K === "Enter" && this.tools === "room" && this.roomP && this.roomP.length >= 3 && !equal(this.mark, this.roomP[this.roomP.length - 1])) { this.point({ p: this.mark.slice() }); return; }
      if (K === "Enter" && this.tools === "room" && this.roomP && this.roomP.length >= 3) return this.closeRoom();
      this.point({ p: this.mark.slice() }); return;
    }
    if (K === "Escape") {
      if (this.ulMode) { e.preventDefault(); e.stopPropagation(); this.ulModeAssign(this.ulMode); return; }
      if (this.facadePick) { e.preventDefault(); e.stopPropagation(); return this._mat.facadeClick(this, "done"); }
      if (this.many) { e.preventDefault(); e.stopPropagation(); return this._many.done(this); }
      if (this.reviewAt && !this.chain && !this.roomP) { e.preventDefault(); e.stopPropagation(); told.goBack(this); import("./plan-review-view.js").then((m) => m.check(this)); return this.modeKey(say("Back where you were."), true); }
      if (this.chain || this.roomP || this.selected) {
        e.preventDefault(); e.stopPropagation();
        const t = this.chain ? "Wall finished." : this.roomP ? "Room cancelled." : "Nothing selected.";
        this.chain = null; this.roomP = null; this.floorPart = null; this.selected = null; this.drawSide(); this.draw(); this.modeKey(t, true);
      }
      return;
    }
    if (K === "PageUp" || K === "PageDown") { e.preventDefault(); return this.swapStorey(this.storey + (K === "PageUp" ? 1 : -1)); }
    if (K === "Delete" || K === "Backspace") { e.preventDefault(); return this.takeAway(); }
    if (K === "+" || K === "=") { e.preventDefault(); return this.zoomTo(1.4); }
    if (K === "-") { e.preventDefault(); return this.zoomTo(1 / 1.4); }
    if ((K === "s" || K === "S") && !e.ctrlKey && !e.metaKey && !e.altKey && !this.krMode) { e.preventDefault(); return this.splitSelected(); }
    if ((K === "b" || K === "B") && !e.ctrlKey && !e.metaKey && !e.altKey && !this.krMode) { e.preventDefault(); return this._round?.key(this); }
    if (/^[1-8]$/.test(K)) { e.preventDefault(); this.chooseTools((this.krMode === "plot" ? ["tgrans", "tmark", "tdack", "tlinje", "ttrad", "thojd", "tbed", "tchoose"] : ["wall", "room", "choose", "door", "windowPane"])[Number(K) - 1] || this.tools); }
  },
  draw() {
    this.r3Upd(); this.updFinish();
    const c = this.cv; if (!c || !c.isConnected || !this.view) return;
    const s = this.size(); if (!s.w || !s.h) return;
    if (c.width !== Math.round(s.w * s.d) || c.height !== Math.round(s.h * s.d)) { c.width = Math.round(s.w * s.d); c.height = Math.round(s.h * s.d); }
    const x = c.getContext("2d"), v = this.view, pl = this.plan, selected = this.selected;
    x.setTransform(s.d, 0, 0, s.d, 0, 0);
    x.fillStyle = RF.bg; x.fillRect(0, 0, s.w, s.h);
    this.drawUnderlay(x);

    const [x0, z0] = this.toV(0, 0), [x1, z1] = this.toV(s.w, s.h);
    const lines = (d, colour, b) => {
      x.strokeStyle = colour; x.lineWidth = b; x.beginPath();
      for (let g = Math.ceil(x0 / d) * d; g <= x1; g += d) { const sx = Math.round(this.toSk([g, 0])[0]) + 0.5; x.moveTo(sx, 0); x.lineTo(sx, s.h); }
      for (let g = Math.ceil(z0 / d) * d; g <= z1; g += d) { const sy = Math.round(this.toSk([0, g])[1]) + 0.5; x.moveTo(0, sy); x.lineTo(s.w, sy); }
      x.stroke();
    };
    if (v.s >= 60) lines(GRID.lines[0], "rgba(255,255,255,.07)", 1);
    lines(GRID.lines[1], selected ? "rgba(255,255,255,.1)" : "rgba(255,255,255,.18)", 1);
    lines(GRID.lines[2], selected ? "rgba(255,255,255,.18)" : "rgba(255,255,255,.32)", 1);

    // A wall as a line on the screen, a round one in pieces that nobody can see: at most half a pixel from the circle
    const lineOfWall = (w) => (arcOf(w) ? [w.a, ...pieces(w, { mm: Math.max(0.5, 500 / v.s) }).map((p) => p.b)] : [w.a, w.b]).map((q) => this.toSk(q)), trace = (w) => lineOfWall(w).forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q)));
    if (this.storey > 0) {
      x.setLineDash([6, 5]); x.strokeStyle = "rgba(221,213,200,.55)"; x.lineWidth = 2; x.beginPath();
      for (const w of pl.wallList) if ((w.storey || 0) === this.storey - 1) trace(w);
      x.stroke(); x.setLineDash([]);
    }

    x.font = "600 13px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    const ROOM = this.rm(), VG = this.vg();
    for (const r of ROOM) {
      const isIt = selected && selected.id === r.id;
      x.beginPath(); r.p.forEach((q, i) => { const [a, b] = this.toSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath();
      x.fillStyle = isIt ? "rgba(239,228,208,.28)" : "rgba(165,156,143,.16)"; x.fill();
      if (r.floors || r.floor_colour) { this._mat.surf.drawFloors(this, x, r); x.beginPath(); r.p.forEach((q, i) => { const [a, b] = this.toSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); }
      if (isIt) { x.setLineDash([6, 4]); x.strokeStyle = RF.current; x.lineWidth = 2; x.stroke(); x.setLineDash([]); }
      if (r.holes) this._holes?.draw(this, x, r, RF);
    }

    for (const f of [...(this.suggestion || []), ...(this.sharing || []).flatMap((d) => d.surfaces)]) {
      x.beginPath(); f.forEach((q, i) => { const [a, b] = this.toSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath();
      x.fillStyle = "rgba(126,226,168,.10)"; x.fill(); x.setLineDash([10, 6]); x.strokeStyle = RF.green; x.lineWidth = 2; x.stroke(); x.setLineDash([]);
    }

    x.lineCap = "square";
    for (const w of VG) {
      const isIt = this.facadePick || this.many ? (this.facadePick || this.many).has(w.id) : selected && selected.id === w.id;
      x.strokeStyle = isIt ? RF.current : "#a59c8f"; x.lineWidth = Math.max(3, w.t * v.s) + (isIt ? 2 : 0);
      x.beginPath(); trace(w); x.stroke();
      if (w.glass && !isIt) { const P = lineOfWall(w), wide = x.lineWidth; for (let i = 1; i < P.length; i++) this._mat?.doors.glassDraw(x, w, P[i - 1], P[i], wide, RF); }
      if (w.side === "neighbour" && !isIt) { x.strokeStyle = RF.dark; x.lineWidth = Math.max(1.5, w.t * v.s * 0.35); x.setLineDash([3, 4]); x.beginPath(); trace(w); x.stroke(); x.setLineDash([]); }
      if (isIt) { x.strokeStyle = RF.dark; x.lineWidth = 1.5; x.setLineDash([5, 4]); x.beginPath(); trace(w); x.stroke(); x.setLineDash([]); }
    }

    for (const o of this.op()) {
      const w = pl.wallList.find((q) => q.id === o.wall); if (!w) continue;
      const isIt = selected && selected.id === o.id, [A, B] = this.openingSk(o, w), bw = Math.max(3, w.t * v.s), L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
      const ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, nx = -uy * o.out, fresh = ux * o.out, colour = isIt ? RF.current : "#c4cfdc";
      this.openingDraw(x, o, A, B, bw, isIt, RF);
      if (isIt) {   // a whole frame that follows the wall, also a slanting one
        x.strokeStyle = RF.current; x.lineWidth = 2.5; x.beginPath();
        [[A, -1, -1], [B, 1, -1], [B, 1, 1], [A, -1, 1]].forEach(([p, s, t], i) => { const a = p[0] + bw * (ux * s - uy * t), b = p[1] + bw * (uy * s + ux * t); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); x.stroke();
      }
    }
    x.lineCap = "square";

    // The texts are gathered while everything is drawn and get their places last, the most important first: label-order.js.
    const wide = (t, px) => { const f = x.font; x.font = `600 ${px}px system-ui, sans-serif`; const n = x.measureText(t).width; x.font = f; return n; }, label = gather(wide);
    const plain = (t, a, b) => { x.lineWidth = 4; x.strokeStyle = RF.bg; x.strokeText(t, a, b); x.fillStyle = "#fff"; x.fillText(t, a, b); };
    for (const r of ROOM) {
      const at = this.toSk(middle(r.p)), q = r.p.map((c) => this.toSk(c)), size = (i) => Math.max(...q.map((c) => c[i])) - Math.min(...q.map((c) => c[i])), box = [size(0) - 8, size(1) - 8];
      const name = r.nameLabel ? say(r.nameLabel) : say("Room {n}", { n: this.plan.room.indexOf(r) + 1 }), area = `${this._tape?.known.mark(this, r) || ""}${m2(this.m2Room(r))} m²`;
      label.room({ id: r.id, name, area, rows: roomLabel(wide, name, area, ...box), at, box, inside: (a, b) => inside(this.toV(a, b), r.p), colours: ["#fff", selected && !(selected.type === "room" && selected.id === r.id) ? QUIET : RF.text] });
    }
    for (const r of ROOM) for (const h of holesOf(r)) if (Math.abs(surface(h.p)) < Math.abs(surface(r.p)) / 2) {   // the name of a room goes beside a hole in its floor, not over it
      const P = h.p.map((c) => this.toSk(c)), X = P.map((c) => c[0]), Y = P.map((c) => c[1]); label.keep([Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]);
    }
    (this.suggestion || []).forEach((f, i) => label(say("Area {n} – room?", { n: i + 1 }), ...this.toSk(middle(f)), RF.green));
    for (const d of this.sharing || []) d.surfaces.forEach((f, i) => label(say("Part {n} – split?", { n: i + 1 }), ...this.toSk(middle(f)), RF.green));
    const mine = selected && selected.type === "opening" && pl.openings.find((o) => o.id === selected.id);
    if (mine) for (const [a, b] of this.openingSk(mine, pl.wallList.find((w) => w.id === mine.wall))) label.keep([a - 10, b - 10, a + 10, b + 10]);   // no mark on the hinges
    if (mine) this.openingMeasures(x, mine, RF.current, (text, spots) => label.add({ kind: "chosen", text, spots, w: wide(text, 13) + 6, h: 16, of: { type: "opening", id: mine.id, title: this.openingName(mine) }, colour: RF.current }));
    const sk = GRID.scale[v.s >= 40 ? 0 : 1], sl = sk * v.s;
    this.outside = this.krMode || !this.krName ? null : outside.layout(this, { w: s.w, h: s.h, wide: (t) => wide(t, 13), text: (m) => `${m2(m)} m`, taken: [[8, s.h - 34, 68 + sl, s.h - 8], [s.w - 66, 0, s.w, 68]] });
    if (this.outside) outside.labels(this, this.outside, label, selected ? QUIET : RF.text, RF.bg);
    for (const w of VG) {   // what a tape measure says between the walls. A chosen wall says what its field says
      if (this.outside?.quiet.has(w.id) && selected?.id !== w.id) continue;   // another line says it
      const a = this.toSk(w.a), b = this.toSk(w.b), chosen = !!selected && selected.id === w.id;
      label.wall({ id: w.id, title: say("Wall {n}", { n: pl.wallList.indexOf(w) + 1 }), text: `${arcOf(w) && this._round ? this._round.label(this, w) : m2(chosen ? this.lengthM(w) : betweenEnds(w, VG) || this.lengthM(w)) + " m"}${w.locked ? " · " + say("locked") : ""}`, a, b, t: Math.max(3, w.t * v.s), chosen, small: v.s < 30 || Math.hypot(b[0] - a[0], b[1] - a[1]) < 50, colour: chosen ? RF.current : selected ? QUIET : RF.text, ...(arcOf(w) ? { curve: (q) => { const m = pointAt(w, q * this.lengthM(w)); return { p: this.toSk(m.p), n: m.n }; }, short: `${m2(this.lengthM(w))} m` } : {}) });
    }

    if (this.proposal && !this.krMode) this._prop.things.draw(this, x, RF);
    this._tape.drawCorners(this, label.canvas(x), RF);
    if (this.tools === "choose" && !this.many) for (const q of this.corner(false)) { const [a, b] = this.toSk(q); x.fillStyle = RF.dark; x.strokeStyle = RF.current; x.lineWidth = 2; x.beginPath(); x.rect(a - 5, b - 5, 10, 10); x.fill(); x.stroke(); }
    if (selected?.type === "located") {
      const r = selected.row, [a,b] = this.toSk([r.x,r.z]);
      x.save(); x.beginPath(); x.arc(a,b,13,0,Math.PI*2); x.strokeStyle="#fff"; x.lineWidth=7; x.stroke(); x.strokeStyle="#111"; x.lineWidth=3; x.stroke(); x.restore();
    }
    label.keep(this._round?.draw(this, x, RF));

    for (const q of this.inLine()) {   // the corner that the point is in line with, however far away
      const [ax, ay] = this.toSk(q), [bx, by] = this.toSk(this.mark); x.setLineDash([3, 5]); x.strokeStyle = RF.current; x.lineWidth = 1.5; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); x.setLineDash([]);
      x.beginPath(); x.arc(ax, ay, 7, 0, 7); x.stroke();
    }
    this.pictureWallDraw?.(x, RF.green);
    const from = this.tools === "wall" ? latestPkt(this) : null;
    if (this.pull && this.pull.kind === "room") {
      const P = pulling.boxOf(this.pull.from, this.mark).map((q) => this.toSk(q)), box = this.boxInside();
      x.beginPath(); P.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.globalAlpha = 0.16; x.fillStyle = RF.current; x.fill(); x.globalAlpha = 1;
      x.setLineDash([8, 5]); x.strokeStyle = RF.current; x.lineWidth = this.pull.area ? 3 : Math.max(3, this.thickness() * v.s); x.stroke(); x.setLineDash([]);
      if (box && !this.lens) label(`${m2(box.width)} × ${m2(box.depth)} m`, (P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2, RF.current, "chosen");
    }
    const last = this.lineLast?.(), half = this.roomP?.length ? this.roomP : last ? [last] : null;
    if (half) {
      this.pathDraw?.(x, [...half, this.mark]);
      x.setLineDash([6, 4]); x.strokeStyle = RF.current; x.lineWidth = 2; x.beginPath();
      [...half, this.mark].forEach((q, i) => { const [a, b] = this.toSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.stroke(); x.setLineDash([]);
      for (const q of half) { const [a, b] = this.toSk(q); x.fillStyle = RF.current; x.beginPath(); x.arc(a, b, 5, 0, 7); x.fill(); }
      if (last && !this.lens) { const [a, b] = this.toSk(last), [c, d] = this.toSk(this.mark); if (Math.hypot(c - a, d - b) > 46) label(`${m2(Math.hypot(this.mark[0] - last[0], this.mark[1] - last[1]))} m`, (a + c) / 2, (b + d) / 2 - 16, RF.current, "chosen"); }
    }
    if (from) {
      const [ax, ay] = this.toSk(from), [bx, by] = this.toSk(this.mark);
      x.setLineDash([8, 5]); x.strokeStyle = RF.current; x.lineWidth = Math.max(3, this.thickness() * v.s); x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); x.setLineDash([]);
      const L = Math.hypot(this.mark[0] - from[0], this.mark[1] - from[1]), g = Math.round(((Math.atan2(this.mark[1] - from[1], this.mark[0] - from[0]) * 180 / Math.PI) + 360) % 360);
      if (L > 0 && !this.lens) label(`${m2(L)} m · ${g}°`, (ax + bx) / 2, (ay + by) / 2 - 16, RF.current, "chosen");
    }

    this.drawDkGround(x, label);
    this.drawViGround(x, label);
    this.drawVfGround(x, label);
    this.drawUlGround(x, label);
    this.drawKrGround(label.canvas(x, this.krDrag ? "chosen" : ""));
    if (document.activeElement === this.k || this.k.shadowRoot.activeElement === c || from || this.roomP || !["choose", "tchoose"].includes(this.tools) || this.ulMode === "scale") {
      const [a, b] = this.toSk(this.mark);
      x.strokeStyle = RF.current; x.lineWidth = 2; x.beginPath(); x.moveTo(a - 12, b); x.lineTo(a + 12, b); x.moveTo(a, b - 12); x.lineTo(a, b + 12); x.stroke();
      x.beginPath(); x.arc(a, b, 6, 0, 7); x.stroke();
    }

    x.beginPath(); x.moveTo(14, s.h - 16); x.lineTo(14 + sl, s.h - 16); x.moveTo(14, s.h - 21); x.lineTo(14, s.h - 11); x.moveTo(14 + sl, s.h - 21); x.lineTo(14 + sl, s.h - 11); x.strokeStyle = "rgba(15,13,11,.9)"; x.lineWidth = 6; x.stroke(); x.strokeStyle = "#fff"; x.lineWidth = 2; x.stroke();   // a dark edge and no box: a box hid what is drawn in the corner
    x.textAlign = "left"; plain(`${sk} m`, 20 + sl, s.h - 16); label.keep([8, s.h - 34, 68 + sl, s.h - 8]);
    const nx = s.w - 38, fresh = 36;
    if (this.reviewAt?.storey === this.storey && told.stands(this, this.reviewAt)) label.keep(this.markReview(this.reviewAt, x, (p) => this.toSk(p), this));
    told.marks(this, label);
    compass(x, [nx, fresh], pl.north || 0, this.sunNow(), plain); label.keep([nx - 36, 0, s.w, fresh + 36]);
    finish(this, x, label, s, RF, this.dlg?.querySelector(".rtleft"));
    if (this.lens) {
      const box = this.boxInside(), p = this.pull && this.pull.kind !== "room" ? this.pull.from : null;
      pulling.drawLens(x, c, s, this.toSk(this.mark), box ? `${m2(box.width)} × ${m2(box.depth)} m` : p ? `${m2(Math.hypot(this.mark[0] - p[0], this.mark[1] - p[1]))} m` : this._plot?.lensText(this) || "", RF);
    }
  },
};
const viStubble = {
  viLoad() {
    if (viCharging) return viCharging;
    viCharging = import(new URL("./vector-import.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => {
      viStyle = m.VI_CSS; Object.assign(designer, m.viMethods);
      const st = this.dlg && this.dlg.querySelector("style"); if (st) st.textContent += m.VI_CSS;
      this.drawVi();
    }).catch((e) => { viCharging = null; console.error("sg-hus-3d: the vector import could not be loaded", e); });
    return viCharging;
  },
  drawVi() { this.viLoad(); }, viClick() { return false; }, viOthers() { return false; }, drawViGround() {},
};
let dkCharging = null, dkStyle = "";
const dkStubble = {
  drawDk() {
    dkCharging ||= import(new URL("./vacuum-map.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => {
      dkStyle = m.DK_CSS; Object.assign(designer, m.dkMethods); const st = this.dlg && this.dlg.querySelector("style"); if (st) st.textContent += m.DK_CSS; this.drawDk();
    }).catch((e) => { dkCharging = null; console.error("sg-hus-3d: the vacuum map could not be loaded", e); });
  },
  dkClick() { return false; }, dkOthers() { return false; }, drawDkGround() {},
};
let rvCharging = null, rvStyle = "";
const rvStubble = {
  rvHtml() {
    rvCharging ||= import(new URL("./draw-wall.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => {
      rvStyle = m.RV_CSS; Object.assign(designer, m.rvMethods); const st = this.dlg && this.dlg.querySelector("style"); if (st) st.textContent += m.RV_CSS; this.drawSide();
    }).catch((e) => { rvCharging = null; console.error("sg-hus-3d: the wall view could not be loaded", e); });
    return "";
  },
  rvConnect() {},
};
let krCharging = null, krStyle = "";
const krStubble = {
  krDraw() {
    krCharging ||= Promise.all(["./drawer-body.js", "./drawer-openings.js"].map((f) => import(new URL(f + new URL(import.meta.url).search, import.meta.url).href))).then(([m, op]) => {
      krStyle = m.KR_CSS; Object.assign(designer, m.krMethods, op.openingMethods); const st = this.dlg && this.dlg.querySelector("style"); if (st) st.textContent += m.KR_CSS; this.drawSide(); this.draw();
    }).catch((e) => { krCharging = null; console.error("sg-hus-3d: the buildings could not be loaded", e); });
  },
  krClick() { return false; }, krOthers() { return false; }, krPoint() { return false; }, drawKrGround() {},
  openingText() { return "The opening"; }, openingName() { return "The opening"; }, openingMeasures() {}, openingPanel() {}, openingOthers() {}, openingDraw() {}, trimPanel() { return ""; }, trimOthers() {}, trimOne() {},
};
let r3Charging = null;
const r3Stubble = {
  r3Load(since) {
    r3Charging ||= import(new URL("./draw3d.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => {
      Object.assign(designer, m.r3Methods); const st = this.dlg && this.dlg.querySelector("style"); if (st) st.textContent += m.R3_CSS;
    }).catch((e) => { r3Charging = null; console.error("sg-hus-3d: 3D alongside could not be loaded", e); this.notify("3D alongside could not be loaded. Try again.", true); });
    r3Charging.then(() => { if (this.r3Init !== r3Stubble.r3Init) since(); });
  },
  r3Init() { let turnedOn = false; try { turnedOn = localStorage.getItem("sg_r3_bredvid") === "1"; } catch (e) {} if (turnedOn) this.r3Load(() => this.r3Init()); },
  r3Toggle() { this.r3Load(() => this.r3Toggle()); },
  r3Upd() {}, r3Close() {}, r3Aside() {}, r3Follow() {}, r3Zoom() { return false; },
};
Object.assign(designer, exactMethods);
Object.assign(designer, underlayMethods, vfMethods, rvStubble, dkStubble, viStubble, r3Stubble, krStubble);
/** The name and the area of a room, inside the room: smaller letters first, then two lines, last "…". The area is left out where there is no room for it. */
export function roomLabel(width, name, area, w, h) {
  const cut = (t, px) => { if (width(t, px) <= w) return t; let n = t.length; while (n > 1 && width(t.slice(0, n).trimEnd() + "…", px) > w) n--; return t.slice(0, n).trimEnd() + "…"; };
  let px = 13; while (px > 11 && width(name, px) > w) px--;
  let rows = [name];
  if (width(name, px) > w) {
    const words = name.split(" "), two = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
    const wide = (r) => Math.max(...r.map((t) => width(t, px))), best = two.sort((a, b) => wide(a) - wide(b))[0];
    rows = (best && h >= 2 * (px + 4) ? best : [name]).map((t) => cut(t, px));
  }
  const step = px + 4, out = rows.map((text) => ({ text, px }));
  if (width(area, px) <= w && h >= (rows.length + 1) * step) out.push({ text: area, px, area: true });
  return out.map((l, i) => ({ ...l, y: (i - (out.length - 1) / 2) * step }));
}

const onlyNumber = (n) => !String(n || "").trim() || [say("Room {n}", { n: "#" }), "Room {n}".replace("{n}", "#")].some((x) => { const [a, b] = x.split("#"); return n.startsWith(a) && n.endsWith(b) && /^\d+$/.test(n.slice(a.length, n.length - b.length)); });
/** The parts of a room's sides where no wall stands: [from, to]. A wall counts for the stretch it covers, also when it is longer or shorter than the side. */
export function sidesWithoutWall(p, walls) {
  const out = [];
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) return;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, at = (s) => (s === 0 ? a : s === L ? b : [a[0] + ux * s, a[1] + uz * s]);
    let left = [[0, L]];
    for (const w of walls) {
      if (arcOf(w)) { if (sideOf(w, a, b)) left = []; continue; }
      if ([w.a, w.b].some((q) => Math.abs((q[0] - a[0]) * uz - (q[1] - a[1]) * ux) > 0.05)) continue;
      const [from, to] = [w.a, w.b].map((q) => (q[0] - a[0]) * ux + (q[1] - a[1]) * uz).sort((x, y) => x - y);
      left = left.flatMap(([x, y]) => (to <= x || from >= y ? [[x, y]] : [[x, from], [to, y]].filter(([u, v]) => v - u > 0.05)));
    }
    for (const [x, y] of left) out.push([at(x), at(y)]);
  });
  return out;
}
const reachOf = (L) => L.reduce((n, [a, b]) => n + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
const alongRoom = (p, w) => reachOf(sidesWithoutWall(p, [w])) < reachOf(sidesWithoutWall(p, [])) - 0.05;
/** Where a new rectangle goes: where the cursor is, or wall to wall to the right of the rest when that place is taken. */
export function freePlace([x, z], width, depth, rooms, walls) {
  const box = (P) => { const X = P.map((q) => q[0]), Z = P.map((q) => q[1]); return [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)]; };
  const ends = walls.flatMap((w) => [w.a, w.b]), taken = rooms.length ? rooms.map(box) : ends.length ? [box(ends)] : [];
  if (!taken.some((t) => x < t[2] - 0.05 && x + width > t[0] + 0.05 && z < t[3] - 0.05 && z + depth > t[1] + 0.05)) return [x, z];
  const all = box([...rooms.flat(), ...ends]); return [all[2], all[1]];
}

export default designer;

function middle(pp) {
  const A = surface(pp); let cx = 0, cz = 0;
  if (Math.abs(A) < 1e-6) { for (const q of pp) { cx += q[0]; cz += q[1]; } return [cx / pp.length, cz / pp.length]; }
  for (let i = 0; i < pp.length; i++) { const [x1, z1] = pp[i], [x2, z2] = pp[(i + 1) % pp.length], f = x1 * z2 - x2 * z1; cx += (x1 + x2) * f; cz += (z1 + z2) * f; }
  const c = [cx / (6 * A), cz / (6 * A)];
  return inside(c, pp) ? c : [pp.reduce((s, q) => s + q[0], 0) / pp.length, pp.reduce((s, q) => s + q[1], 0) / pp.length];
}

const ytK = (p) => Math.round(p[0] * 100) + "," + Math.round(p[1] * 100);
function ytKey(f) { return f.map(ytK).sort().join(" "); }
function closedSurfaces(wallList) {
  const nod = new Map(), adj = new Map(), edges = new Set(), changes = wallList.flatMap((w) => [w.a, w.b]);
  const add = (a, b) => {
    const ka = ytK(a), kb = ytK(b); if (ka === kb) return;
    const e = ka < kb ? ka + "|" + kb : kb + "|" + ka; if (edges.has(e)) return; edges.add(e);
    nod.set(ka, a); nod.set(kb, b); for (const [x, y] of [[ka, kb], [kb, ka]]) { if (!adj.has(x)) adj.set(x, []); adj.get(x).push(y); }
  };
  for (const w of wallList) {
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (L < 0.05) continue;
    if (arcOf(w)) {   // the same corners as a room along it has, and one where another wall meets it
      const c = curveOf(w), meets = changes.map((q) => [nearOn(c, q), q]).filter(([m]) => m.d < 0.02 && m.s > 0.01 && m.s < c.length - 0.01).map(([m, q]) => [m.s, q]), P = [[0, w.a], ...meets, [c.length, w.b]];
      for (const s of marks({ ...w, t: 0 }, c, { mm: MM_SAVED })) if (P.every(([k]) => Math.abs(k - s) > 0.005)) P.push([s, onArc(c, s).p.map((v) => Math.round(v * 100) / 100)]);
      P.sort((x, y) => x[0] - y[0]); for (let i = 1; i < P.length; i++) add(P[i - 1][1], P[i][1]); continue;
    }
    const ux = (w.b[0] - w.a[0]) / L, uz = (w.b[1] - w.a[1]) / L, pkt = [[0, w.a], [L, w.b]];
    for (const q of changes) { const s = (q[0] - w.a[0]) * ux + (q[1] - w.a[1]) * uz, d = Math.abs((q[0] - w.a[0]) * -uz + (q[1] - w.a[1]) * ux); if (s > 0.01 && s < L - 0.01 && d < 0.02) pkt.push([s, q]); }
    pkt.sort((x, y) => x[0] - y[0]); for (let i = 1; i < pkt.length; i++) add(pkt[i - 1][1], pkt[i][1]);
  }
  const angle = (a, b) => Math.atan2(nod.get(b)[1] - nod.get(a)[1], nod.get(b)[0] - nod.get(a)[0]);
  for (const [k, l] of adj) l.sort((x, y) => angle(k, x) - angle(k, y));
  const sett = new Set(), out = [];
  for (const [u, l0] of adj) for (const v0 of l0) {
    if (sett.has(u + ">" + v0)) continue;
    const f = []; let a = u, b = v0, ok = false;
    for (let n = 0; n < 2000; n++) {
      sett.add(a + ">" + b); f.push(a);
      const l = adj.get(b), c = l[(l.indexOf(a) - 1 + l.length) % l.length];
      a = b; b = c; if (a === u && b === v0) { ok = true; break; }
    }
    if (!ok) continue;

    const k = f.slice(); let changeOf = true;
    while (changeOf && k.length >= 3) {
      changeOf = false;
      for (let i = 0; i < k.length; i++) {
        const j = (i + 1) % k.length, h = (i + 2) % k.length;
        if (k[i] === k[j]) { k.splice(j, 1); changeOf = true; break; }
        if (k[i] === k[h]) { for (const r of [j, h].sort((x, y) => y - x)) k.splice(r, 1); changeOf = true; break; }
      }
    }
    let pp = k.map((x) => nod.get(x));
    pp = pp.filter((q, i) => { const p = pp[(i - 1 + pp.length) % pp.length], n = pp[(i + 1) % pp.length]; return Math.abs((q[0] - p[0]) * (n[1] - q[1]) - (q[1] - p[1]) * (n[0] - q[0])) > 1e-4; });
    if (pp.length > LIMIT.corner) pp = roomAlong(pp, wallList);
    if (pp.length < 3 || new Set(pp.map(ytK)).size !== pp.length || pp.length > LIMIT.corner) continue;
    if (surface(pp) <= 0 || surface(pp) < 1) continue;
    out.push(pp);
  }
  return out;
}
