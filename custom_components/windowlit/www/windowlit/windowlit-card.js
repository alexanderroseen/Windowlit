import { glowTex, fallTex, nearSign, number, signsAgain } from "./overview.js";
import { nameOnce, keepNames } from "./fn/text.js";
import { linkedPlan, outdoorAreas } from "./fn/room-areas.js";
import { asNew, settings } from "./fn/old-words.js";
import { adaptSource } from "./fn/new-source.js";
import { moduleFile } from "./fn/module-file.js";
import { mirrorParts } from "./fn/idle-names.js";
import { surfaceName, textureName } from "./fn/material-names.js";
import { info as areaInfo, fileUrl, currentUrl } from "./fn/datadir.js";
const optModel = async (h) => { const o = await areaOptions(h); return o && /^(\/|https?:\/\/)/.test(o.model_url || "") ? new URL(o.model_url, location.href).href : null; };

import * as THREE from "./three.module.min.js";
import { OrbitControls } from "./OrbitControls.js";
import { fillRoomLights } from "./fn/room-lights.js";
import { seasonMonth, updateSeasonalObjects } from "./fn/seasonal-objects.js";
import { updateSeasonalItems } from "./fn/seasonal-items.js";
import { disposeComposer } from "./fn/composer-cleanup.js";
import { EffectComposer } from "./EffectComposer.js";
import { RenderPass } from "./RenderPass.js";
import { UnrealBloomPass } from "./UnrealBloomPass.js";
import { OutputPass } from "./OutputPass.js";
import { fetchTrees, plantModelRef } from "./plant3d.js";
import { remember, carryOn, stay, firstPicture } from "./fn/last-picture.js";
import { recall, keep, forget, screenLimit, frameGuard, judge, autoStep, idleStep, Readings, lookTooSlow, slowLook, keepSlowLook } from "./fn/weak-screen.js";
import { Gather } from "./fn/gather.js";

import * as zigbee3d from "./fn/zigbee3d.js";
import * as lamps3d from "./fn/lamps3d.js";
import * as edit from "./fn/edit.js";
import * as fineTune from "./fn/fine-tune.js";
import * as choose from "./fn/select.js";
import * as doorHandle from "./fn/handles.js";
import * as read from "./fn/lock.js";
import * as several from "./fn/multi.js";
import * as pointAt from "./fn/touch.js";
import * as plantStatics from "./fn/plant-static.js";
import * as turn from "./fn/rotate.js";
import * as editTips from "./fn/edit-tips.js";
import * as origin from "./fn/origin.js";
import { StringStart } from "./fn/string-start.js";
import { treeKey } from "./fn/string-keys.js";
import * as lightString from "./fn/string-lights.js";
import * as lampGround from "./fn/lamp-mark.js";
import * as devices3d from "./fn/devices3d.js";
import * as hiddenOnes from "./fn/hidden.js";
import { ORDER_CSS, ovAdd, arrange, ovOpenUp } from "./fn/order.js";
import { SCENE_LOOKS, sceneLookOf } from "./fn/themes.js";
import { STYLE_VAR, STYLE_PARTS, CARD_CSS, assignTheme, closeQuestions } from "./fn/style.js";
import { DESIGN2_CSS, assignDesign } from "./fn/design2.js";
import { UI_CSS, mountSegment, ringForKeys } from "./fn/ui/ui.js";
import { icon, phHtml } from "./fn/icons.js";
import { Scen, designOn } from "./fn/scene.js";
import { Motion, MOTION_CSS, easeOut, CAMERA_MS } from "./fn/motion.js";
import { IdleCard, REST_CSS, idleMode, idleCover, idleCoverAway } from "./fn/idle-card.js";
import { ControlPanel } from "./fn/ui/styrpanel.js";
import { StatusRow, IO_ICON, fitTop } from "./fn/mode-bar.js";
import { Control, HOLD_MS, MOTION_PX, offline } from "./fn/control.js";
import { Alarm } from "./fn/alarm.js";
import { Common } from "./fn/favorites.js";
import { QuickMenu } from "./fn/quick-menu.js";
import { ScheduleSheet } from "./fn/planning-sheet.js";
import { mountProfileView } from "./fn/profile-view.js";
import { SettingsButton } from "./fn/settings-button.js";
import { CheckSheet, ExploreSheet, LayerChips } from "./fn/mode-sheet.js";
import { LayerButton } from "./fn/layer-button.js";
import { SearchPanel } from "./fn/search.js";
import { Laptop } from "./fn/laptop.js";
import { Mode, registerTheCard } from "./fn/mode.js";
import { Panel } from "./fn/panel.js";
import { middle, panLimit } from "./fn/house-frame.js";
import { refit, roomsFirst, startFor } from "./fn/plot-fit.js";
import { useOwnCameras } from "./fn/camera-data.js";
import { moveModeInit } from "./fn/move-mode.js";
import { roomAt, roomFirst, storeyNow } from "./fn/room-at.js";
import { pickSign } from "./fn/thing-signs.js";
import { frontDoor, frontLock, lockText, LOCKS } from "./fn/outer-doors.js";
import { listsOf } from "./fn/home-lists.js";
import { ENT_HEIGHT, entCondition } from "./fn/devices3d.js";
import { inMiles, mowRest, south } from "./fn/home-units.js";
import { MONTHS_KEY, plantMonth } from "./fn/plant-climate.js";
import { buildBody } from "./fn/outdoor-body.js";
import { layerOn, templates, FM_KEY, furnitureOf, deviceNames } from "./fn/kit.js";
import { LOWERED, highOnWalls } from "./fn/wall-items.js";
import { onRoofs } from "./fn/roof-items.js";
import { panelMain } from "./fn/panel-header.js";
import { focusBack } from "./fn/quick-morph.js";
import { tryAgain } from "./fn/try-again.js";
import { lostContact } from "./fn/commands.js";
import { followLanguage, lang, options as areaOptions, t as tr, assign, hhmm, say, zoneOf } from "./fn/lang.js";
import { inSeason } from "./fn/home-date.js";
import { PLAN_KEY, normPlan, readPlan, planIsUsed, buildHouseEverything, houseId, roomChanges, roomTempFromHA, isGlass, nameOfOpening } from "./fn/planbuild.js";
import { aboveCeiling } from "./fn/roof-light.js";
import { glowShare } from "./fn/floor-share.js";
import { clearing, clearedOnes } from "./fn/yard-surfaces.js";
import { footOf, footRise, groundAt, groundRise, groundUnder, rayToGround, slopes, softSlope, upwards } from "./fn/ground-height.js";
import { frameResized, sizeIsNew } from "./fn/picture-size.js";
import { TurnSize } from "./fn/turn-size.js";
import { glowsOutwards } from "./fn/pane-light.js";
import { FloorFlow } from "./fn/room-flow.js";
import { openGlass } from "./fn/open-glass.js";
import { softAngle } from "./fn/sheet-pull.js";
import { LoadCalm } from "./fn/load-calm.js";
import { SignRoom } from "./fn/sign-room.js";
import { connect as joinParts } from "./fn/floor-texture.js";
import { listening, canKeep, hold, giveBack, kept, keptEffects, takeUp, drop } from "./fn/kept-gl.js";

const PLANT_URL = "/windowlit_static/windowlit/plants/plants.json";

const NEIGHBOUR = /^granne_/;
const PLANT_MODULE = new URL("./fn/plant-registry.js" + new URL(import.meta.url).search, import.meta.url).href;
const PLANT_LS = "sg_hus_vaxter";
const FN_MODULE = new URL("./functions.js" + new URL(import.meta.url).search, import.meta.url).href;

const SOURCE_MODULE = new URL("./datasource.js" + new URL(import.meta.url).search, import.meta.url).href;
const DEMO_MODULE = new URL("./datasource/demo.js" + new URL(import.meta.url).search, import.meta.url).href;
const MQTT_MODULE = new URL("./datasource/mqtt.js" + new URL(import.meta.url).search, import.meta.url).href;
const SOURCE_ROW_MODULE = new URL("./fn/source-row.js" + new URL(import.meta.url).search, import.meta.url).href;
const VERSION_MODULE = new URL("./fn/version.js" + new URL(import.meta.url).search, import.meta.url).href;
const TWIN_MODULE = new URL("./twin.js" + new URL(import.meta.url).search, import.meta.url).href;
const REAL_MODULE = new URL("./fn/realism.js" + new URL(import.meta.url).search, import.meta.url).href;
const SURFACE_MODULE = new URL("./fn/surface-texture.js" + new URL(import.meta.url).search, import.meta.url).href;   // SLP-7: light surface texture on Medium and High
const LS_QUALITY = "sg_hus_kvalitet";
let sourceLibP = null;
const PLANT_CAT = { "Fruit trees": "#a3302a", "Ornamental trees": "#2d6a3e", "Berry bushes": "#4b3a8f", "Ornamental shrubs": "#8a3a6e", "Flowers": "#a04a00", "Other plants": "#3d5a2a" };
for (const k in PLANT_CAT) PLANT_CAT[k] = [null, PLANT_CAT[k]];

const ARM_RE = /^(takarm_|kronan_|armatur_|mobel_(bordslampa|vagglampa|golvlampa)|forrad_vagglampa|lekstuga_vagglampa)/;
const armFamily = (n) => n.replace(/_(arm|hylsa|sladd|ror|kupa|band|ring|mitt|knopp|lob|skena|pinne|spot|fot|kropp|skarv|glas|lock|kant|pelare|skarm|faste|stang|tak|spira)(_.*)?$/, "");
const ENT_CONN = "sg_enheter_koppling";
const ITEMS_NOT = /^(vagg|golv|tak|mark|ground_plot|lampa|armatur|takarm|kronan|sockel|trad|tuja|dack|insynsskydd|spalje|stigplatta|bil|veranda|altantak|zb_|ent_)/;
const WORD = { tallCabinet: "tall cabinet", upperCabinet: "wall cabinet", wallCabinet: "wall cabinet", barCabinet: "bar cabinet", beerStore: "beer storage", fuseBox: "electrical cabinet", shoeCabinet: "shoe cabinet", drawers: "drawers", cloakroom: "walk-in closet", clothesRack: "clothes rack", crib: "crib", headboard: "headboard", armchair: "armchair", hammock: "hammock", treadmill: "treadmill", plantItem: "plant", alokasia: "alokasia", laundry: "laundry", ho: "ho", door: "door", windowPane: "window", windowSill: "windowsill", tv: "TV", bench: "bench", dresser: "dresser", countertop: "countertop", shelf: "shelf", cabinet: "cabinet", coffeeTable: "coffeeTable", bed: "bed", bedsideTable: "bedsideTable", mailbox: "mailbox", shed: "storage room", kitchen: "kitchen", outdoorKitchen: "outdoor kitchen", drawer: "drawer", planter: "grow box",
  bed: "bed", laundry: "laundry", crib: "crib", dresser: "dresser", shelf: "shelf", freeze: "freeze", fridge: "refrigerator", outdoor: "outdoor", left: "left", right: "right", cabinet: "cabinet", drawer_: "drawer" };
const NAME_KEY = "sg_namn";
let NAME = {};
const PLOT_ITEM = /^(dack_|insynsskydd|spalje|stigplatta|tuja)/;
let FM_NAME = {}, HOME = null;
function itemsName(n) {
  if (NAME["foremal:" + n]) return NAME["foremal:" + n];
  if (FM_NAME[n]) return FM_NAME[n];
  if (n === "ytterdorr") return "Exterior door";
  const opening = nameOfOpening(HOME, n); if (opening) return opening;   // a drawn home: by its rooms
  if (n === "mailbox") return "Mailbox";
  if (/^[a-z]+_station$/.test(n)) return "Mower station";
  if (/^[a-z]+_(klippare|mower)$/.test(n)) return "Robot mower";
  if (n === "hotTub" || n === "spabad_vatten") return "Hot tub";
  const word = n.replace(/^(dack_altan_)?mobel_/, "").split("_").filter((w) => !/^\d+$/.test(w)).map((w) => WORD[w] || w);
  const t = word.join(" ") || n;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const modelOwnLightStrings = (d) => { for (const u of (d && d.outdoorLamps) || []) if (u.p0) { u.p = u.p0; delete u.p0; } return d; };
const MODEL_REF_URL = new URL("./house.json" + new URL(import.meta.url).search, import.meta.url).href;

export const hasModel = (c) => typeof (c && c.model) === "string" && /^(\/|https?:\/\/)/.test(c.model.trim());
export const modelUrl = (c) => (typeof (c && c.model) === "string" && /^(\/|https?:\/\/)/.test(c.model.trim()) ? new URL(c.model.trim(), location.href).href : MODEL_REF_URL);

const VXF = "Turn on the Plants layer – names and info and Move plants (admin), or drag in the garden map";
const MOVE = 7.5;
const WALL_INDOOR = LOWERED;
const ANIM_MS = 700;
const GLOW = 0.28;
const EXPORT_NOT = new Set(["sol_skiva", "sol_bana", "bussen", "allt_ok", "vader_sno", "vader_regn", "vader_utetemperatur", "vader_mane", "vader_sol", "vader_drivor", "vader_yr", "buss_skylt", "wifitackning"]);
const OV_ORDER = ["barnvakt", "goodnight", "everythingOk", "atHome", "motion-trail", "bus", "cameras", "find", "ga", "robots", "pets", "music-trails", "weather", "climate", "air-trails", "energy", "sensors", "time", "pattern", "season", "planera", "designer", "sun", "bildlage"];
const MAX_POINT_LIGHTS = 8;
const LONG_PRESS_MS = 600;
const forward = (m, s = 1) => { m.polygonOffset = true; m.polygonOffsetFactor = -2 * s; m.polygonOffsetUnits = -4 * s; return m; };

const LEVEL = {
  low: { prMax: 1.5, tex: 2048, shadows: false, bloom: false, point: 0 },
  medium: { prMax: 2, tex: 2048, shadows: false, bloom: false, point: 0, structure: true },
  high: { prMax: 2, tex: 4096, shadows: true, bloom: true, point: MAX_POINT_LIGHTS, structure: true },
  ultra: { prMax: 2, tex: 4096, shadows: true, bloom: true, point: MAX_POINT_LIGHTS, pbr: true },
};
const QUALITY_NAME = { auto: "Auto", low: "Low", medium: "Medium", high: "High", ultra: "Ultra" };

const GL_WAIT_MS = 10e3;
const modelRequests = new Map();
function retrieve(url) {
  if (modelRequests.has(url)) return modelRequests.get(url);
  const request = new Promise((ok, error) => {

    if (location.protocol === "file:") {
      const x = new XMLHttpRequest();
      x.open("GET", url); x.responseType = "text";
      x.onload = () => { try { ok(JSON.parse(x.responseText)); } catch (e) { error(e); } };
      x.onerror = () => error(new Error("xhr"));
      x.send();
    } else {
      fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json().then(asNew); }).then(ok, error);
    }
  }).catch((e) => { modelRequests.delete(url); throw e; });
  modelRequests.set(url, request);
  return request;
}

function determineQuality(q) {
  if (!q || q === "auto") { try { const v = localStorage.getItem(LS_QUALITY); if (v && v in LEVEL) q = v; } catch (e) {} }
  if (q === "low" || q === "high" || q === "ultra") return q;
  if (q === "medium" || q === "average") return "medium";
  const ua = navigator.userAgent || "";
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const telefon = /iPhone|iPod|Android.*Mobile|Mobile.*Android/.test(ua);
  const pointAt = navigator.maxTouchPoints > 1 || (matchMedia && matchMedia("(pointer:coarse)").matches);
  const limit = screenLimit();
  if (telefon || limit === "low") return "low";
  if (limit || ipad || (pointAt && Math.min(screen.width, screen.height) < 1100)) return "medium";
  if ((navigator.hardwareConcurrency || 8) <= 4) return "medium";

  return (navigator.hardwareConcurrency || 8) >= 8 && !pointAt && !builtInGraphics() ? "ultra" : "high";
}

// The screensaver has its own quality: never below Medium, also when Low is saved for the 3D card on this display. Auto = what the display can take
// (or a higher saved choice). `idle_quality` in the card's settings decides over both.
function idleQuality(c) {
  const own = c.idle_quality, saved = determineQuality(c.quality);
  if (own && own !== "auto" && own in LEVEL) return own === "low" ? "medium" : own;
  const best = determineQuality("device");
  return ["medium", saved, c.quality && c.quality !== "auto" ? "low" : best].sort((a, b) => LEVEL_ORDER.indexOf(b) - LEVEL_ORDER.indexOf(a))[0];
}

const idleFree = (c) => !c.idle_quality || c.idle_quality === "auto";

let _gpuBuiltIn;
function builtInGraphics() {
  if (_gpuBuiltIn !== undefined) return _gpuBuiltIn;
  _gpuBuiltIn = false;
  try {
    const gl = document.createElement("canvas").getContext("webgl"), x = gl && gl.getExtension("WEBGL_debug_renderer_info");
    const nameLabel = x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : "";
    _gpuBuiltIn = /Intel|UHD|Iris|Radeon\(TM\) Graphics|Radeon Graphics|Vega \d+ Graphics|SwiftShader|llvmpipe|Basic Render|Mali|Adreno|PowerVR|Apple GPU|Apple M\d(?! (Pro|Max|Ultra))/i.test(nameLabel) && !/Arc|NVIDIA|GeForce|Radeon RX|Radeon Pro/i.test(nameLabel);
    const l = gl && gl.getExtension("WEBGL_lose_context"); if (l) l.loseContext();
  } catch (e) {}
  return _gpuBuiltIn;
}
const OF_VERSION = ((u) => u.pathname + u.search)(new URL(import.meta.url));   // the version is in the path in Home Assistant
const LEVEL_ORDER = ["low", "medium", "high", "ultra"];

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const soft = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerpF = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
const NIGHT_SNOW = new THREE.Color(0x34406a), FROST = new THREE.Color(0xd3dde8);
const SNOW_BOUNCE = new THREE.Color(0x5a6680);

const SEASON = { var: { m: 5, d: 15, nameLabel: "spring" }, summer: { m: 6, d: 21, nameLabel: "sommar" }, host: { m: 9, d: 15, nameLabel: "autumn" }, winter: { m: 12, d: 21, nameLabel: "vinter" } };

const GRASS_MONTH = [0x9a9a72, 0x9a9a72, 0x9a9a72, 0xa3a070, 0xa3cf74, 0x86c86a, 0x7fbf6e, 0x86bb66, 0x9cb562, 0xb8b06e, 0xa8a578, 0x9a9a72];
const LOV_MONTH = [0x84705e, 0x84705e, 0x84705e, 0x84705e, 0xa8d483, null, null, null, 0xd9a23c, 0xb0703a, 0x84705e, 0x84705e];
function seasonTone(outOf, goal) {
  const b = {}, t = {}, u = {};
  new THREE.Color(0x7fbf6e).getHSL(b, THREE.SRGBColorSpace); new THREE.Color(goal).getHSL(t, THREE.SRGBColorSpace); outOf.getHSL(u, THREE.SRGBColorSpace);
  return new THREE.Color().setHSL(((u.h + t.h - b.h) % 1 + 1) % 1, Math.min(1, u.s * t.s / b.s), Math.min(0.95, Math.max(0.05, u.l + (t.l - b.l) * 0.6)), THREE.SRGBColorSpace);
}
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function flat(d) {
  const p = d.p, ix = d.i, n = ix.length;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  for (let t = 0; t < n; t += 3) {
    // Keep the original precision until the normal has been computed.
    const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
    const ax = p[a] / 100, ay = p[a + 1] / 100, az = p[a + 2] / 100;
    const bx = p[b] / 100, by = p[b + 1] / 100, bz = p[b + 2] / 100;
    const cx = p[c] / 100, cy = p[c + 1] / 100, cz = p[c + 2] / 100;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const wx = cx - ax, wy = cy - ay, wz = cz - az;
    let nx = uy * wz - uz * wy, fresh = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, fresh, nz);
    if (l < 1e-9) { nx = 0; fresh = 1; nz = 0; } else { nx /= l; fresh /= l; nz /= l; }
    const o = t * 3;
    pos[o] = ax; pos[o + 1] = ay; pos[o + 2] = az;
    pos[o + 3] = bx; pos[o + 4] = by; pos[o + 5] = bz;
    pos[o + 6] = cx; pos[o + 7] = cy; pos[o + 8] = cz;
    for (let j = o; j < o + 9; j += 3) { nor[j] = nx; nor[j + 1] = fresh; nor[j + 2] = nz; }
  }
  return { pos, nor };
}

function geometry(itemList) {
  // Each part belongs to exactly one mesh. Only a group needs a second buffer.
  let pos, nor;
  if (itemList.length === 1) ({ pos, nor } = itemList[0]);
  else {
    let n = 0;
    for (const a of itemList) n += a.pos.length;
    pos = new Float32Array(n); nor = new Float32Array(n);
    let o = 0;
    for (const a of itemList) { pos.set(a.pos, o); nor.set(a.nor, o); o += a.pos.length; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

const WARM = [255, 167, 87], WINDOW_WARM = [255, 210, 122], LUM_CAP = 215;
const avr = (v) => Math.min(255, Math.round(v / 16) * 16);
function kelvinRgb(k) {
  const h = k / 100, k255 = (v) => Math.max(0, Math.min(255, v));
  return [255, k255(99.47 * Math.log(h) - 161.12), h > 20 ? k255(138.52 * Math.log(h - 10) - 305.04) : 0];
}

function whiteScene(a) {
  const [r, g, b] = a.rgb_color || [];
  return a.color_mode === "rgb" && r >= 205 && r <= 225 && g >= 244 && b >= 225 && b <= 248 && (a.effect_list || []).includes("Illumination");
}
function lampColor(states, ents, std = WARM) {
  let r = 0, g = 0, b = 0, w = 0, m = 0;
  for (const e of ents) {
    const x = states && states[e];
    if (!x || x.state !== "on") continue;
    const a = x.attributes || {};
    const white = whiteScene(a);
    const c = white ? kelvinRgb(3000) : a.rgb_color || (a.color_temp_kelvin ? kelvinRgb(a.color_temp_kelvin) : std);
    const br = !white && a.brightness != null ? clamp(a.brightness / 255, 0.004, 1) : 1;
    r += br * c[0]; g += br * c[1]; b += br * c[2]; w += br; m = Math.max(m, br);
  }
  return w ? { c: [r / w, g / w, b / w], br: Math.max(0.05, Math.round(Math.sqrt(m) * 20) / 20) } : null;
}

// a dark floor gives back less of the lamp's light than a pale one
const shareOf = (m, c, night, map) => { const b = m.userData.baseColor; return b ? new THREE.Color(...glowShare("#" + b.getHexString(), night, map).map((v, i) => (v * ((c >> (16 - 8 * i)) & 255)) / 255)).convertSRGBToLinear() : c; };
function floorTone(f) {
  if (!f) return toHex(WINDOW_WARM);
  const mx = Math.max(...f.c, 1), bl = 0.6 * (1 - (mx - Math.min(...f.c)) / mx);
  return toHex(f.c.map((v, i) => (v * 255 / mx) * (1 - bl) + WARM[i] * bl));
}
const toHex = (c) => (avr(c[0]) << 16) | (avr(c[1]) << 8) | avr(c[2]);
function glowColor(f) {
  if (!f) return toHex(WINDOW_WARM);
  const c = f.c.map((v, i) => (v + WINDOW_WARM[i]) / 2);
  const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], k = Math.min(LUM_CAP / l, 1);
  return toHex(c.map((v) => v * k));
}

const glowTexture = (r, g, b) => glowTex([[0, `rgba(${r},${g},${b},1)`], [0.4, `rgba(${r},${g},${b},0.55)`], [1, `rgba(${r},${g},${b},0)`]], 64);

// the house always as at night (fn/night-mode.js): fetched only by the screen where somebody has chosen it
const nightChosen = () => { try { return localStorage.getItem("sg_time_of_day") === "night"; } catch (e) { return false; } };

class SgHouse3d extends HTMLElement {
  setConfig(c) {
    const given = this._given = c || {}; if (!(c = settings(given, () => this._known(given)))) return;
    this._config = Object.assign({ quality: "auto", aspect: "16/10", chips: true }, mirrorParts(c));   // no start: a view that is chosen goes before the first view of a new home
    this._sourceStart();
    if (this.shadowRoot) {
      this.shadowRoot.querySelector(".ram").style.aspectRatio = this._config.aspect;
      this.shadowRoot.querySelector(".chips").hidden = this._config.chips === false;
    }
  }

  // The settings had old names, and those are known now. Until then the card has no settings, and waits with everything.
  _known(c) {
    if (this._given !== c) return;
    const first = !this._config, h = this._held; this._held = null; this.setConfig(c); if (!first) return;
    if (h) this.hass = h; if (this.isConnected) this.connectedCallback();
  }
  get _unknown() { return !this._config && !!this._given; }

  assignSource(k) {
    if (this._sourceOf) this._sourceOf();
    this._sourceObj = k;
    this._sourceOf = k && k.listen ? k.listen((h) => { this.hass = h; }) : null;
    if (k && k.hass) this.hass = k.hass;
  }
  _demohus() {
    const c = this._config, h = c.dataSource == "demo" && c.demo && c.demo.house;
    const ALIAS = { "flat-2-rooms": "flat-2-rooms", "flat-two-levels": "flat-two-levels", "villa-1-storey": "villa-1-storey" };
    return h && /^[a-z0-9-]{1,40}$/.test(h) ? (ALIAS[h] || h) : null;
  }
  async _demoStart() {
    try {
      const { demoSource } = await import(DEMO_MODULE + this._sourceTail());
      const o = this._config.demo || {}, dh = this._demohus();
      const plan = dh ? await retrieve(MODEL_REF_URL.replace("/house.json", `/demo_homes/${dh}.json`)) : null;
      this.assignSource(await demoSource({ guest: !!o.guest, haError: !!o.haError, plan, planName: dh, language: o.language || lang(), home: o.home || this._homeConfig, dusk: !!o.dusk })); if (o.dusk) this._sunTime ??= (await import("./fn/demo-dusk.js")).duskAt(o.home || this._homeConfig); this._sourceHere();
    } catch (e) { console.error("sg-hus-3d: the demo source", e); this._sourceFailed("Could not start the demo source. Trying again by itself."); }
  }

  async _mqttStart() {
    try {
      const { mqttSource } = await import(MQTT_MODULE + this._sourceTail());
      this.assignSource(mqttSource(Object.assign({ display: () => this.displayName() }, this._config.mqtt || {}))); this._sourceHere();
    } catch (e) { console.error("sg-hus-3d: the MQTT source", e); this._sourceFailed("Could not start the MQTT source. Trying again by itself."); }
  }
  _sourceStart() {
    if (this._sourceObj || this._demoLoading) return;
    const start = { demo: this._demoStart, mqtt: this._mqttStart }[this._config && this._config.dataSource]; if (start) this._demoLoading = start.call(this);
  }
  // The same waits as for the house model. "#1" is the same file asked for anew, see _fnFetch.
  _sourceTail() { return this._sourceTry ? "#" + this._sourceTry : ""; }
  _sourceHere() { if (this._sourceTry && this._with) this._message(""); this._sourceTry = 0; }
  _sourceFailed(text) {
    this._demoLoading = null; if (this._with) this._message(text);
    const n = this._sourceTry || 0; this._sourceTry = n + 1; clearTimeout(this._sourceT);
    this._sourceT = setTimeout(() => { if (this.isConnected) this._sourceStart(); }, Math.min(300e3, 15e3 * 2 ** n));
  }
  async _source() { return adaptSource(await this._sourceRaw()); }
  async _sourceRaw() {
    const L = this._sourceObj && !(this._config && this._config.storage === "local") ? null : await (sourceLibP ||= import(SOURCE_MODULE));
    if (this._sourceObj) { if (L && !this._sourceObj.storage) this._sourceObj = L.withStorage(this._sourceObj, L.localStore("sg-hus", () => this.displayName())); return this._sourceObj; }
    const K = (this._haK ||= L.haSource(() => this._hassLive || this._hass));
    return this._config && this._config.storage === "local" ? (this._haKL ||= L.withStorage(K, L.localStore("sg-hus", () => this.displayName()))) : K;
  }
  _sourceRowShow(l) {
    if (this._sourceRow) return this._sourceRow.update(l);
    this._sourceRowLatest = l;
    if (!this._sourceRowP) this._sourceRowP = import(SOURCE_ROW_MODULE).then((m) => { this._sourceRow = new m.SourceRow(this); this._sourceRow.update(this._sourceRowLatest); })
      .catch((e) => { console.error("sg-hus-3d: the source's row", e); this._sourceRowP = null; });
  }
  async _readOut(keyName) { return (await this._source()).readOut(keyName); }

  async _others(keyName, others, form) { const K = await this._source(); return (await (sourceLibP ||= import(SOURCE_MODULE))).readAndWrite(K, keyName, others, form, { display: this.displayName() }); }

  displayName() { const F = this._fn, S = F && F.display; if (!S) return "unknown screen"; const x = ((F.data && F.data.displays) || {})[S.id] || {}; return String(x.nameLabel || ({ telefon: "Phone", tile: "Tablet", computer: "Computer" })[S.type] || "Screen"); }
  async _writeTo(keyName, varde) { return (await this._source()).writeTo(keyName, varde); }

  _now() { return this._timeT != null ? this._timeT : Date.now(); }
  _newCanvas() { const fresh = listening(this._canvas.cloneNode(false)); this._canvas.replaceWith(fresh); this._canvas = fresh; }
  _beam(e) {
    const r = this._canvas.getBoundingClientRect();
    this._ray = this._ray || new THREE.Raycaster();
    this._ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this._cam);
  }

  _timeRedraw() { if (this._hassLive) this.hass = this._hassLive; }
  _withoutMotion() { return this._config.animera === false || reducedMotion(); }

  _robotCondition(st) { return entCondition("robot", st, { winter: mowRest(this._hass, this._config.mowSeason, this._data, this._seasonDate()) }); }
  getCardSize() { return 8; }
  getGridOptions() { return { columns: 12, rows: 6, min_columns: 6, min_rows: 4 }; }
  static getStubConfig() { return { quality: "auto", chips: true, animera: true }; }
  static async getConfigForm() { return (await import("./fn/editor.js")).house3dForm(); }

  set hass(h) {
    if (this._unknown) { this._held = h; return; }
    if (this._example?.hears(h)) return;
    if (h && !h.demo && h.config !== this._homeConfig && this._config?.dataSource === "demo") { this._homeConfig = h.config; this._sourceObj?.measures?.(h.config); }   // an example home chosen in Home Assistant is told in the units of the real one
    if (this._sourceObj ? h !== this._sourceObj.hass : this._config && (this._config.dataSource === "demo" && !(h && h.demo) || this._config.dataSource === "mqtt")) return;
    if (this._calm?.later(h) || (this._gather ||= new Gather((x) => { this.hass = x; }, () => this._hassLive, { busy: () => this._control?.waiting?.size > 0 })).later(h) || (this._readings ||= new Readings(this)).later(h)) return;
    const back = offline(this._hassLive) && !offline(h);
    this._hassLive = h;
    { const lg = lang(h); if (this.getAttribute("lang") !== lg) this.setAttribute("lang", lg); } keepNames(h, this.shadowRoot);
    if (this._enF !== lang(h) && this.shadowRoot) { this._enF = lang(h); this._spoken = followLanguage(h, this.shadowRoot).then((ok) => { if (ok && this._hassLive) { signsAgain(); this._sig = null; this.hass = this._hassLive; if (this._scen) this._drawNow(); } }); }
    if (!this._feet && this.shadowRoot && inMiles(h)) { this._feet = true; Promise.resolve(this._spoken).then(() => import(new URL("./fn/feet.js" + new URL(import.meta.url).search, import.meta.url).href)).then((m) => m.watch(this.shadowRoot)).catch((e) => { this._feet = false; console.error("windowlit: feet", e); }); }   // after the language: what is said in feet is no longer a text that the pack knows
    if (this._timeFilter) h = this._timeFilter(h);
    if (this._control && !(h && h.timeTravel != null)) h = this._control.over(h);
    if (this._tryOut) h = this._tryOut.over(h);
    this._hass = h;
    this._plantStrings?.update(h);
    assignTheme(this, h, this._config);
    assignDesign(this, this._config);
    if (this._card) this._card.classList.toggle("demo", !!(h && h.demo));
    if (h && h.sourceMode || this._sourceRow) this._sourceRowShow(h && h.sourceMode);
    const lf = this.shadowRoot && this.shadowRoot.querySelector(".lpf");
    if (lf) lf.hidden = !(this._fnLpf && this.isAdmin());
    if (this._alarm) this._alarm.update();
    if (this._fn) { if (!this._fnRetrieved && !this._looking) { this._fnRetrieved = true; this._fn.retrieve(); } this._fn.update(h); }
    if (this._scen && !this._lampLast) this._lampRead();
    if (!this._verOf && this.isConnected && this.shadowRoot) {
      const p = this._verOf = import(VERSION_MODULE).then((m) => (this._verOf === p ? m.guards(this) : null)).catch((e) => { console.warn("sg-hus-3d: versionsvakten", e); return null; });
    }
    if (!this._modelRefData) { if (back && this._loadTry) this._loadAgain(); return; }
    if (back && this._fnTry) this._fnAgain();
    this._entHass();
    if (this._control) this._control.afterHass();
    const sig = this._signatur();
    if (sig === this._sig) return;
    this._sig = sig;
    this._apply();
  }

  connectedCallback() {
    if (this._unknown) return;
    this._sourceStart();
    if (!this._config) this.setConfig({});
    if (!this._linkListening) { this._linkListening = () => this._flyFromLink(); }
    window.addEventListener("hashchange", this._linkListening); window.addEventListener("location-changed", this._linkListening);
    if (!this.shadowRoot) this._build();
    this._resumeWall?.(); this._sheet?.history?.listen();
    if (this._rest?.back?.()) return;
    carryOn(this); if (!idleMode(this._config)) firstPicture(this);
    if (designOn(this) && idleMode(this._config)) idleCover(this);
    if (this._canvasEnd === this._canvas && this._canvas) { this._newCanvas(); }
    this._start();
  }

  disconnectedCallback() {
    if (this._unknown) return;
    this._stopWall?.();
    if (this._linkListening) { window.removeEventListener("hashchange", this._linkListening); window.removeEventListener("location-changed", this._linkListening); }
    remember(this); this._sheet?.history?.stop();
    if (this._running && this._scen && this._rest?.park?.(() => this._teardown())) return;
    this._teardown();
  }

  _teardown() {
    closeQuestions(this.shadowRoot); if (this._setting) this._setting.close(true); if (this._mode) this._mode.connect();
    this._stop(); this._plantStopFollow();
    if (this._verOf) this._verOf.then((of) => of && of()); this._verOf = null;
    if (this._hiddenOnesOf) this._hiddenOnesOf(); this._hiddenOnesOf = undefined; this._readClose();
  }

  _build() {
    const s = this.attachShadow({ mode: "open" });
    s.innerHTML = `<style>${STYLE_VAR}${CARD_CSS}${STYLE_PARTS}${ORDER_CSS}${DESIGN2_CSS}${UI_CSS}${MOTION_CSS}${REST_CSS}</style>
    <div class="kort">
      <div class="ram" style="aspect-ratio:${this._config.aspect}">
        <canvas tabindex="0" role="application" aria-roledescription="3D view" aria-label="The house in 3D. Loading."></canvas>
        <div class="topp">
          <div class="rad" role="group" aria-label="View">
            <button type="button" class="io" data-sg="inne-ute" aria-label="Showing outside. Switch to inside">${IO_ICON}<span>Outside</span></button><button type="button" class="io v2d" data-sg="2d" aria-pressed="false" aria-label="Show as plan" data-word="Plan (view)">Plan</button>
          </div>
          <button type="button" class="vxk" data-sg="plants" aria-pressed="false" hidden>Plants</button>
          <button type="button" class="vxf" data-sg="flytta-vaxter" aria-pressed="false" hidden>Move plants</button>
          <button type="button" class="zbk" data-sg="zigbee" aria-pressed="false" hidden>Zigbee devices</button>
          <button type="button" class="zbf" data-sg="flytta-zigbee" aria-pressed="false" hidden>Move devices</button>
          <button type="button" class="lpf" data-sg="flytta-lampor" aria-pressed="false" hidden>Move lights</button>
          <button type="button" class="natk" data-sg="network" aria-expanded="false" aria-controls="natval" hidden>Network</button>
          <div class="natval" id="natval" role="group" aria-label="Show the network" hidden><button type="button" data-nat="wifi" data-sg="nat-wifi" aria-pressed="false">Wi-Fi network</button><button type="button" data-nat="zigbee" data-sg="nat-zigbee" aria-pressed="false" hidden>Zigbee network</button><button type="button" data-nat="cover" data-sg="nat-tackning" aria-pressed="false" hidden>Coverage</button><button type="button" data-nat="move" data-sg="nat-flytt" aria-pressed="false" hidden>Move nodes</button></div>
        </div>
        <div class="hoger">
          <button type="button" class="sgk sg-bildknapp" data-sg="search" aria-label="Search" aria-expanded="false" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 14 15.5l.3.3v.8l5 5 1.5-1.5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9"/></svg><span>Search</span></button>
          <button type="button" class="lgk sg-bildknapp" data-sg="layer" aria-label="Layers" aria-expanded="false" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 10 5-10 5L2 7zm-7.6 8.2L12 14l7.6-3.8L22 11.5l-10 5-10-5zm0 4.5L12 18.5l7.6-3.8L22 16l-10 5-10-5z"/></svg><span>Layers</span></button>
          <button type="button" class="fnk sg-bildknapp" data-sg="settings" aria-label="Settings" aria-expanded="false" title="Settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7m7.43-2.53c.04-.32.07-.64.07-.97s-.03-.66-.07-1l2.11-1.63a.5.5 0 0 0 .12-.64l-2-3.46a.5.5 0 0 0-.61-.22l-2.49 1a7.3 7.3 0 0 0-1.69-.98l-.37-2.65A.5.5 0 0 0 14 2h-4a.5.5 0 0 0-.49.42l-.38 2.65c-.61.25-1.17.58-1.69.98l-2.49-1a.5.5 0 0 0-.61.22l-2 3.46a.5.5 0 0 0 .12.64L4.57 11c-.04.34-.07.67-.07 1s.03.65.07.97l-2.11 1.66a.5.5 0 0 0-.12.64l2 3.46a.5.5 0 0 0 .61.22l2.49-1.01c.52.4 1.08.73 1.69.98l.38 2.65c.04.24.25.42.49.42h4c.24 0 .45-.18.49-.42l.37-2.65a7 7 0 0 0 1.69-.98l2.49 1.01a.5.5 0 0 0 .61-.22l2-3.46a.5.5 0 0 0-.12-.64z"/></svg></button>
          <button type="button" class="angk sg-bildknapp" data-sg="undo" aria-label="Undo" title="Undo" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.5 8c-2.65 0-5.05 1-6.9 2.6L2 7v9h9l-3.6-3.6A8 8 0 0 1 12.5 10c3.5 0 6.5 2.3 7.5 5.5l2.4-.8C21.2 10.8 17.2 8 12.5 8"/></svg><span>Undo</span></button>
          <button type="button" class="hem sg-bildknapp" data-sg="restore" aria-label="Reset view" title="Reset view"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/></svg><span>Reset view</span></button>
        </div>
        <button type="button" class="tbk" data-sg="returnTo" hidden aria-label="Back to the view before flying in"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z"/></svg>Back</button>
        <section class="panel" hidden aria-label="Rooms"></section>
        <div class="angra" hidden><span class="angratxt"></span><button type="button" class="ang" aria-keyshortcuts="Control+Z">Undo</button><button type="button" class="gom" aria-keyshortcuts="Control+Y" hidden>Redo</button></div>
        <p class="dolt nav-sr" aria-live="polite"></p>
        <div class="med" role="status" aria-live="polite"><span>Loading the house…</span><button type="button" class="med-x" aria-label="Close the message">${icon("x")}</button></div>
      </div>
      <nav class="chips" aria-label="Rooms" ${this._config.chips === false ? "hidden" : ""}></nav>
      <section class="oversikt" hidden aria-label="Overview"></section>
      <div class="chips lager" hidden role="group" aria-label="Show on the map (choose several)"><span class="lbl" aria-hidden="true">Show:</span></div>
      <details class="entlista" hidden><summary>List</summary><ul></ul></details>
      <nav class="chips platser" hidden aria-label="Shortcuts to places"></nav>
      <div class="verktyg"><button type="button" class="export" data-sg="glb" hidden>Download the 3D model (.glb)</button><button type="button" class="verkt tvrum" data-sg="rum-enheter" hidden>Rooms for the devices…</button><button type="button" class="verkt tvexp" data-sg="twin-ut" hidden>Download the twin file (.json)</button><button type="button" class="verkt tvimp" data-sg="twin-in" hidden>Load twin file…</button><button type="button" class="verkt tvang" data-sg="restore" hidden>Undo changes…</button></div>
      <p class="tips" hidden>Drag moves the view. Right-drag or Ctrl-drag (on touch: two fingers) rotates and tilts. Pinch or scroll zooms towards the pointer. Double-tap (double-click) zooms to what you point at – Back takes you to the view before. Keyboard: arrows move, Ctrl+arrows rotate, + and − zoom, Backspace = back.</p>
    </div>`;
    s.querySelector(".io").addEventListener("click", () => this.show(this._displayMode === 1 ? "utomhus" : "inomhus"));
    s.querySelector(".v2d").addEventListener("click", () => this._lat && this._lat("drawing2d", "drawing2d"));
    {
      const peak = s.querySelector(".topp"), frame = s.querySelector(".ram");
      if (self.ResizeObserver) { const hg = s.querySelector(".hoger"), ro = new ResizeObserver(() => { frame.style.setProperty("--topph", peak.offsetTop + peak.offsetHeight + "px"); frame.style.setProperty("--hb", hg.offsetWidth + 28 + "px"); fitTop(this._card, peak); }); ro.observe(peak), ro.observe(hg) }
    }
    s.querySelector(".hem").addEventListener("click", () => { this._returnToClear(); this._restoreView(); });
    s.querySelector(".tbk").addEventListener("click", () => this._returnTo());
    this._readInit(s); this._multiInit(s);
    this._origInit(s);
    this._slingInit(s); this._chooseInit(s);
    this._finInit(s);
    this._redInit(s);
    s.querySelector(".fnk").addEventListener("click", () => (this._setting.open ? this._setting.close() : this._setting.openUp()));
    s.querySelector(".export").addEventListener("click", () => this._exportAll());
    s.querySelector(".tvrum").addEventListener("click", (e) => this._twin("deviceRooms", e.currentTarget));
    s.querySelector(".tvexp").addEventListener("click", (e) => this._twin("exportAll", e.currentTarget));
    s.querySelector(".tvimp").addEventListener("click", (e) => this._twin("importAll", e.currentTarget));
    s.querySelector(".tvang").addEventListener("click", (e) => this._twin("restore", e.currentTarget));
    s.querySelector(".vxk").addEventListener("click", () => this._plants(!this._plantOn));
    s.querySelector(".vxf").addEventListener("click", () => this._plantMoveMode(!this._plantMove));
    s.querySelector(".zbk").addEventListener("click", () => this._zigbee(!this._zbOn));
    s.querySelector(".zbf").addEventListener("click", () => this._zbMoveMode(!this._zbMove));
    s.querySelector(".lpf").addEventListener("click", () => this._lampMoveMode(!this._lampMove));
    moveModeInit(this, s);
    this._card = s.querySelector(".kort");
    this._canvas = listening(s.querySelector("canvas"));
    this._frame_el = s.querySelector(".ram");
    this._with = s.querySelector(".med");
    this._with.querySelector(".med-x").addEventListener("click", () => { this._with.hidden = true; this._canvas.focus({ preventScroll: true }); });
    this._panel = s.querySelector(".panel"); panelMain(this);
    this._mode = new Mode(this); registerTheCard(this._mode, this);
    this._alarm = new Alarm(this); this._alarm.mount(s);
    this._control = new Control(this); this._control.mount(s);
    this._menu = new QuickMenu(this); this._menu.mount(s);
    this._sheet = new Panel(this); this._sheet.mount();
    this._setting = new SettingsButton(this, { lsQuality: LS_QUALITY, qualityName: QUALITY_NAME }); this._setting.mount(s);
    mountProfileView(this, s);
    this._chipsEl = s.querySelector(".chips:not(.platser):not(.lager)");
    this._statusRow = new StatusRow(this); this._statusRow.mount(s); mountSegment(this._statusRow.lr);
    this._controlPanel = new ControlPanel(this); this._controlPanel.mount(s);
    this._common = new Common(this); this._common.mount(s);
    this._schedule = new ScheduleSheet(this); this._schedule.mount(s);
    this._check = new CheckSheet(this); this._check.mount(s); this._explore = new ExploreSheet(this); this._explore.mount(s);
    this._modesSheet = { planera: this._schedule, koll: this._check, utforska: this._explore };
    this._layerChips = new LayerChips(this); this._layerChips.mount(s);
    this._searchPanel = new SearchPanel(this); this._searchPanel.mount(s);
    this._layerPanel = new LayerButton(this); this._layerPanel.mount(s);
    this._laptop = new Laptop(this); this._laptop.mount(s);
    this._entChipsBuild();
    this._panel.addEventListener("click", (e) => this._panelClick(e));
    this._panel.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "nnamn") { e.preventDefault(); this._nameSave(e.target.value); } });
    this._panel.addEventListener("change", (e) => { if (e.target.dataset.act === "ekopp" && this._entSelected) this._entConnect(this._entSelected, e.target.value || null); });
    ringForKeys(s, s.querySelector("canvas"));
    this._panel.addEventListener("pointerdown", (e) => this._longPressStart(e));
    for (const ev of ["pointerup", "pointercancel", "pointerleave", "pointermove"]) this._panel.addEventListener(ev, () => this._longPressStop());
    s.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (this._fnOpen) return;
      if (this._entChoosing) { const id = this._entChoosing; this._entChoosing = null; this._message(""); this._showEnt(id, "Cancelled."); return; }
      if (this._selected || (this._robotLayer && this._robotLayer.selected)) this._closePanel(true);
    });
  }

  async _retrieveHouse() {
    const h = this._hassLive || this._hass, i = await areaInfo(h), own = fileUrl(i, "house.json");
    if (!i && offline(this._hassLive || h)) throw new Error("No connection to Home Assistant");
    const url = currentUrl(i, hasModel(this._config) ? modelUrl(this._config) : await optModel(h)) || own || modelUrl(this._config);
    try { return await retrieve(url); } catch (e) {
      if (e.message != 404 || !own || url === own) throw e;
      this._error("the house file in the settings (404); your own house file is shown instead", null);
      return retrieve(own);
    }
  }
  _message(t) {
    this._with.hidden = !t;
    if (t && this._fnOpen) this._setting.status(t);
    this._with.firstElementChild.textContent = this._withT = t || "";
  }

  _error(what, e) {
    console.warn("sg-hus-3d: " + what, e);
    const l = this._errorLog = this._errorLog || [];
    l.unshift({ what, txt: (e && (e.message || e.code)) || String(e || ""), t: new Date() }); l.length = Math.min(l.length, 20);
    if (!this.isAdmin() || !this.shadowRoot || !this.shadowRoot.querySelector(".oversikt")) return;
    const r = this._ovRow("error"); r.classList.add("varn");
    if (!r.firstChild) {
      r.innerHTML = '<span class="ovt" role="status"></span><button type="button" data-act="felbort">Hide</button><details class="ovlista"><summary>Show what</summary><ul></ul><p class="ovs" data-diagnostics hidden></p></details>';
      r.addEventListener("click", (x) => { if (x.target.closest("[data-act=felbort]")) { this._errorLog = []; this._ovTakeAway("error"); } });
    }
    const kl = (d) => hhmm(null, d);
    r.querySelector(".ovt").innerHTML = `<b>${say(l.length === 1 ? "One item could not be loaded" : "{n} items could not be loaded", { n: l.length })}</b> <span class="ovs">· ${say("last {a}", { a: esc(l[0].what) })} ${kl(l[0].t)} (${say("only visible to admin")})</span>`;
    r.querySelector("ul").innerHTML = l.map((f) => `<li class="ovs">${kl(f.t)} · ${esc(f.what)}: ${esc(f.txt)}</li>`).join("");
    const where = r.querySelector("[data-diagnostics]"), h = this._hassLive || this._hass;   // the file comes from the integration: without it there is none
    where.hidden = !(h.config?.components || []).includes("windowlit");
    if (!where.hidden) where.textContent = say("To report this: Settings → Devices & services → Windowlit → Download diagnostics.");
  }

  async _start() {
    if (this._running) return;
    this._running = true; this._t0 = performance.now(); this._example?.leave(true);
    const id = this._startId = (this._startId || 0) + 1;
    const lat = this._lat = (f, a) => import(new URL(`./fn/${moduleFile(f)}.js` + new URL(import.meta.url).search, import.meta.url).href).then((m) => (m[a] || m[a])(this), (e) => console.error("sg-hus-3d:", f, e));
    if (!this._nightLock && nightChosen()) tryAgain("night-mode", (x) => import("./fn/night-mode.js" + x), { forever: true, alive: () => this.isConnected && nightChosen() }).then((m) => { if (nightChosen()) m.connect(this); }, (e) => console.warn("windowlit: night-mode.js", e));
    this._displayMode = this._displayMode || (this._config.start === "inomhus" ? 1 : 0);
    this._e = this._displayMode;
    try { assignDesign(this, this._config); this._touch6 = designOn(this) ? new Motion(this) : null; if (this._touch6 && !this.shadowRoot.querySelector(".sglast")) this._touch6.skeleton(); } catch (e) { console.error("sg-hus-3d: motion", e); this._touch6 = null; }
    try {
      this._data = await this._modelRefChoice(this._demohus() ? null : await this._retrieveHouse().then(modelOwnLightStrings, (e) => { if (e.message != 404) throw e; this._withoutHouse = 1; return null; }));
      fillRoomLights(this._data);
      if (this._data?.drawn && !this._demohus()) {
        this._drawingFiles = await areaInfo(this._hassLive || this._hass);
      }
      if (this._data && !this._sourceObj) {
        const links = (await areaOptions(this._hassLive || this._hass))?.links || {};
        const config = this._config, entities = this._data.entityList ||= {};
        for (const key of ["weather", "bus", "bus_against", "camera", "robot", "mower"])
          if (links[key]) config[key] ??= links[key];
        for (const key of ["sun", "snow", "lock"])
          if (links[key]) entities[key] = config[key] || links[key];
        if (links.car) entities.car_place = config.car || links.car;
        if (links.garage) {
          const id = config.garage || links.garage;
          (entities.garageDoor ||= {})[id] ??= id;
        }
        if (links.energy) config.energy = {total: links.energy, ...config.energy};
      }
      if (!this._data) throw 0;
      useOwnCameras(this._data.own?.cameras);
      if (this._isLgh() && !this._lghStarted) { this._lghStarted = true; this._displayMode = this._e = 1; }
      if (!idleMode(this._config)) roomsFirst(this);
    } catch (e) {
      if (id === this._startId) this._loadFailed();
      return;
    }
    if (id !== this._startId) return;
    this._loadTry = 0; this._houseMs = performance.now() - this._t0;
    if (!this.isConnected) { this._running = false; return; }
    try {
      this._initGL();
      if (this._level.pbr) {
        let mod = null;
        try { mod = await import(REAL_MODULE); await mod.prepare(this); } catch (e) { console.error("sg-hus-3d: ultra", e); }
        if (id !== this._startId) return;
        try { if (!mod) throw new Error("realism.js is missing"); this._real = mod.create(this); this._real.renderEngine(); }
        catch (e) { console.error("sg-hus-3d: ultra", e); this._real = null; this._q = "high"; this._level = LEVEL.high; this.setAttribute("data-kvalitet", "high"); }
      }
      this._surface = null;
      if (this._level.structure) {
        try { const mod = await import(SURFACE_MODULE); if (id !== this._startId) return; this._surface = mod.create(this); } catch (e) { console.warn("sg-hus-3d: surface texture", e); }   // plain colours without it
        if (id !== this._startId) return;
      }
      if (!this.isConnected) { this._running = false; if (this._renderer) { this._renderer.dispose(); try { this._renderer.forceContextLoss(); } catch (e) {} this._renderer = null; } return; }
    } catch (e) {
      console.error("sg-hus-3d:", e);
      this._running = false;
      idleCoverAway(this); this._glE = e; lat("gl-error", "glError");
      return;
    }
    this._calm?.stop(); this._calm = new LoadCalm(this); this._signRoom = new SignRoom(this);
    try { if (!await this._buildInParts(this._data, id) || id !== this._startId || !this.isConnected) return; if (this._carried) this.assignView(...this._carried); this._carried = null; }   // the view of the card it stands in for
    catch (e) { if (!this._real) { idleCoverAway(this); this._message("Could not draw the house. Reload the page."); throw e; } console.error("sg-hus-3d: ultra", e); this._ultraError(); return; }
    try { this._scen5 = designOn(this) ? new Scen(this) : null; if (this._scen5) this._scen5.build(this._data); } catch (e) { console.error("sg-hus-3d: scen", e); this._scen5 = null; }
    this._buildChips();
    if (this._data.shell) { const scen = this._scen; this._shellWait = import(new URL("./fn/glb-shell.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => { if (this._scen === scen) return (this._shell = new m.Shell(this, WALL_INDOOR)).ready; }).catch((e) => console.error("windowlit: the 3D model of the house", e)); }
    this._modelRefData = this._data;
    const start = this._data.exampleHouse ? (this.isAdmin() ? "This is an example home with made-up lights. Choose Design → Draw the house to draw your own." : "This is an example home with made-up lights. Ask an administrator to draw your home.") : "";
    this._message(start); if (start) import("./fn/start-box.js").then((m) => m.promises(this, start)).catch((e) => console.warn("windowlit: the start box", e));
    this._sig = null;
    if (this._hass) { this._sig = this._signatur(); }
    this._first = true;
    this._apply();
    this._first = false;
    this._assignDisplayMode(this._e, false);
    try { joinParts(this); } catch (e) { console.error("sg-hus-3d: floor-texture", e); }   // before the first picture: a third as much to prepare
    try { this._flow = new FloorFlow(this); this._floorColor(); } catch (e) { console.error("windowlit: the light between rooms", e); this._flow = null; }
    this._builtMs = performance.now() - this._t0;
    this._listen();
    this._plantListen();
    this._buildTvMusic();
    this._newerDone = true; this._newerLamps(); if (this._hass && !this._lampLast) this._lampRead();
    this._alwaysStart();
    this._hiddenOnesStart(); this._readStart();
    this._seasonalApply(); this._seasonColors();
    this._plantStrings = new StringStart(this, lampColor);
    this._plantStrings.start();
    const shown = await this._houseFirst(); if (id !== this._startId || !this._scen) return;
    await this._fnStart();
    if (!this._scen) return;
    this._calm.end();
    this._size();
    this._drawNow();
    this._readyMs = performance.now() - this._t0; this._meter?.opened(this);
    this.dispatchEvent(new CustomEvent("sg-hus-klar"));
    this._layerPanel?.warm?.();
    import("./fn/ground-snow.js").then((m) => m.connect(this)).catch((e) => console.warn("windowlit: ground-snow.js", e));   // the history of the weather, when no entity says whether there is snow
    if (!shown) this._wakeUp();
    try { this._rest = designOn(this) && idleMode(this._config) ? new IdleCard(this) : null; if (this._rest) this._rest.start(); } catch (e) { console.error("sg-hus-3d: vilokortet", e); idleCoverAway(this); this._rest = null; }
    if (this._config.panel === "wall" || this._config.modeKey === "wall" || /[?&]panel=vagg/.test(location.search)) lat("wall-panel", "wall");
    if (/[?&]fran=snabb/.test(location.search + location.hash)) lat("returnTo", "returnTo");
    this._flyFromLink();
  }

  // A wall panel has nobody who reloads the page: try again by itself, after 15 s, then more seldom, and at once when Home Assistant is back.
  _loadFailed() {
    this._running = false;
    idleCoverAway(this);
    this._message("Could not load the house model. Trying again by itself.");
    clearTimeout(this._loadT);
    this._loadT = setTimeout(() => this._loadAgain(), Math.min(300e3, 15e3 * 2 ** (this._loadTry || 0)));
    this._loadTry = (this._loadTry || 0) + 1;
  }
  _loadAgain() { clearTimeout(this._loadT); if (this.isConnected && !this._running && !this._modelRefData) this._start(); }

  _flyFromLink() {
    if (!this._scen) return;
    const l = window.location, q = (l.hash.split("?")[1] || "") + "&" + l.search.slice(1);
    const sp = new URLSearchParams(q), id = sp.get("flyg"), room = sp.get("rum"), keyName = l.pathname + l.search + l.hash;
    if ((!id && !room) || keyName === this._flyLink) return;
    this._flyLink = keyName;
    if (room && this._groupData(room)) return this._chooseGroup(room, true);
    if (!id) return;
    import("./fn/private-find.js").then((m) => {   // with guests in the home a link tells nothing about people, locks and cameras, not even the name
      if (keyName !== this._flyLink || !this._scen) return; if (!m.secret(this, id)) return this._flyToLinked(id);
      this._message(m.hushText()); clearTimeout(this._entWithT); this._entWithT = setTimeout(() => this._message(""), 3500);
    }).catch((e) => this._error("the link ?flyg=", e));
  }
  _flyToLinked(id) {
    const st = this._hass && this._hass.states[id], nameLabel = (st && st.attributes.friendly_name) || id;
    const p = this._entPoint(id);
    if (!p) { this._error("the link ?flyg=", new Error(say("Cannot find {a} in the house.", { a: id }))); this._message(say("Cannot find {a} in the house.", { a: nameLabel })); setTimeout(() => this._message(""), 3000); return; }
    const ok = this._fn && this._fn.activeOnes.get("everythingOk"), alla = !this._fn || this._fn.profile() === "alla";
    this._flyToEnt(id);
    if (alla && ok && ok.link) ok.link(id);
  }

  _flyToEnt(id) {
    const p = this._entPoint(id); if (!p) { this._message(say("{a} has no place in the 3D house.", { a: this._name(id) })); clearTimeout(this._entWithT); this._entWithT = setTimeout(() => this._message(""), 3500); return false; }
    if (this._displayMode !== 1 && this._entRoom(id)) this._assignDisplayMode(1, !this._withoutMotion());
    this._flyTo(p.x, p.z, 16, p.y);
    this._highlight("selected", null, new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(p.x, p.y, p.z), new THREE.Vector3(0.9, 0.9, 0.9)));
    clearTimeout(this._showT); this._showT = setTimeout(() => { if (this._scen) this._highlight("selected", null); }, 8000);
    return true;
  }

  _stop(warm) {   // warm: the house is built again at once, on the same graphics card (fn/kept-gl.js)
    if (this._slingE) this._slingOf(); this._saverForget([]); this._slingStop();
    if (this._handDrag) this._handEnd(true); if (this._plantDrag) this._chooseCancel(); if (this._multiOf) this._multiOf(); if (this._pointAtT) this._pointAtT.end(true); this._pointAtClose();
    this._startId = (this._startId || 0) + 1;
    this._redTouched = null; this._lampDone = false; this._undoClear(this._fmBuilding && ((a) => a.id !== "test"));
    clearTimeout(this._entWithT); clearTimeout(this._glWait); clearTimeout(this._glRedraw); if (!warm) clearTimeout(this._hideT); clearTimeout(this._loadT); clearTimeout(this._sourceT); this._loadTry = 0;
    this._removeWall?.();
    this._plantStrings?.dispose(); this._plantStrings = null;
    this._alwaysOf?.(); this._alwaysOf = null; this._earlierOf?.(); this._earlierOf = null;
    if (this._control) this._control.stop(); this._statusRow?.just?.stop();
    this._running = false;
    if (this._fn) this._fn.haltAll(warm);
    clearInterval(this._fnTimer); this._fnRetrieved = false;
    this._calm?.stop();
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
    clearTimeout(this._ltTimer);
    if (this._ro) this._ro.disconnect();
    if (this._io) this._io.disconnect();
    document.removeEventListener("visibilitychange", this._shown);
    if (this._pageShow) window.removeEventListener("pageshow", this._pageShow);
    if (this._pageHide) { window.removeEventListener("pagehide", this._pageHide); this._pageHide = null; }   // otherwise the page keeps every card it has ever shown
    this._letGo?.(); clearTimeout(this._fnT); this._fnTry = 0;
    if (this._glLost) { this._canvas.removeEventListener("webglcontextlost", this._glLost); this._canvas.removeEventListener("webglcontextrestored", this._glBack); }
    if (this._controls) this._controls.dispose();
    if (this._scen) {
      this._scen.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      for (const m of this._allMat || []) m.dispose();
      for (const t of this._textures || []) t.dispose();
      if (warm) giveBack(this._scen);
    }
    if (this._real) { this._real.stop(); this._real = null; }
    const effects = warm && keptEffects(this); if (effects) this._composer = this._bloom = this._outputPass = null;
    if (this._composer) { disposeComposer(this._composer, this._bloom, this._outputPass); this._composer = this._bloom = this._outputPass = null; }
    if (this._keptGL) { drop(this._keptGL); this._keptGL = null; this._canvasEnd = this._canvas; }
    if (warm) { this._keptGL = kept(this, effects); this._renderer = null; }
    if (this._renderer) { this._renderer.dispose(); this._renderer.forceContextLoss(); this._renderer = null; this._canvasEnd = this._canvas; this._canvas.width = this._canvas.height = 0; }
    this._scen = null; this._controls = null; this._modelRefData = null; this._anim = null; this._cctv = null;
    if (this._scen5) { this._scen5.tidy(); this._scen5 = null; }
    if (this._rest) { this._rest.tidy(); this._rest = null; }
    if (this._touch6) { this._touch6.tidy(); this._touch6 = null; }
    this._ground = null; this._darkMesh = null; this._itemsC = null; this._objB = null; this._hoverObj = null; this._entChoosing = null;
    this._zbRes = null; this._zbGroup = null; this._zbMesh = null; this._entGroup = null; this._entMesh = null; this._entBuilt = false;
  }

  _followPage() {
    if (this._pageHide) return;
    this._pageHide = () => { try { this._renderer && this._renderer.forceContextLoss(); } catch (e) {   } }; window.addEventListener("pagehide", this._pageHide);
  }

  _initGL() {
    const idle = designOn(this) && idleMode(this._config);
    let q = idle ? idleQuality(this._config) : determineQuality(this._config.quality), saved = null;
    try { saved = localStorage.getItem(LS_QUALITY); } catch (e) {}
    this._qAuto = (!this._config.quality || this._config.quality === "auto") && !(saved && saved in LEVEL);
    if (idle) this._idleRoof ||= recall("idle", OF_VERSION); else this._autoRoof ||= recall("awake", OF_VERSION);
    if (this._qAuto && this._autoRoof && LEVEL_ORDER.indexOf(q) > LEVEL_ORDER.indexOf(this._autoRoof)) q = this._autoRoof;
    this._idleAuto = idle && idleFree(this._config);
    if (idle) { this._qAuto = false; if (this._idleAuto && this._idleRoof && LEVEL_ORDER.indexOf(q) > LEVEL_ORDER.indexOf(this._idleRoof)) q = this._idleRoof; }
    if (q === "ultra" && this._noneUltra) q = "high";
    this._fpsGuard = this._qAuto && autoStep(q) ? frameGuard() : null;
    this._q = q; this._level = LEVEL[q]; this.setAttribute("data-kvalitet", q);
    const old = this._keptGL; this._keptGL = null;
    let r = old && takeUp(old, q); this._effects = r ? old.effects : null;
    if (old && !r) { drop(old); this._newCanvas(); }
    try { r ||= new THREE.WebGLRenderer({ canvas: this._canvas, antialias: true, alpha: false, powerPreference: "high-performance" }); }
    catch (e) { throw new Error("The WebGL context could not be created: " + ((e && e.message) || e)); }
    const gl0 = r.getContext && r.getContext();
    if (!gl0 || (gl0.isContextLost && gl0.isContextLost())) { try { r.dispose(); r.forceContextLoss(); } catch (e) {} throw new Error("The WebGL context is null or lost"); }
    r.outputColorSpace = THREE.SRGBColorSpace;
    this._followPage();
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = this._level.shadows;
    r.shadowMap.type = THREE.PCFShadowMap;   // three makes the soft one into this at the first shadow, and the surfaces made before that were made for nothing
    this._renderer = r;

    this._maxTex = Math.min(this._level.tex, r.capabilities.maxTextureSize || 2048);
  }

  _listen() {
    const c = this._canvas;
    this._ro = new ResizeObserver(() => frameResized(this));
    this._ro.observe(this._frame_el);
    this._visible = true;
    this._io = new IntersectionObserver((es) => {
      this._visible = es[es.length - 1].isIntersecting && !document.hidden;
      if (this._visible) this._drawNow();
    });
    this._io.observe(c);
    this._shown = () => {
      this._visible = !document.hidden; if (this._visible) this._drawNow();
      clearTimeout(this._hideT);
      if (!this._visible) this._hideT = setTimeout(() => { if (!document.hidden || !this._renderer) return; this._teardown(); const w = () => { if (document.hidden) return; document.removeEventListener("visibilitychange", w); if (this.isConnected && !this._running) this.connectedCallback(); }; document.addEventListener("visibilitychange", w); }, 300e3);
    };
    document.addEventListener("visibilitychange", this._shown);

    this._glLost = (e) => { e.preventDefault(); this._glIsLost = true; clearTimeout(this._glRedraw); this._meter?.lostGraphics(); clearTimeout(this._glWait); this._glWait = setTimeout(() => this._glGone(), GL_WAIT_MS); };
    this._glBack = () => { this._glIsLost = false; clearTimeout(this._glWait); clearTimeout(this._glRedraw); this._size(); this._drawNow(); this._glRedraw = setTimeout(() => this._drawNow(), 250); };
    c.addEventListener("webglcontextlost", this._glLost); c.addEventListener("webglcontextrestored", this._glBack);
    this._pageShow = (e) => { if (e.persisted) this._shown(); };
    window.addEventListener("pageshow", this._pageShow);

    let downward = null;
    let holdT = 0; const release = (this._letGo = () => { clearTimeout(holdT); downward = null; });
    c.addEventListener("pointerdown", (e) => {
      release(); if (!e.isPrimary || e.button > 0) return;
      downward = { x: e.clientX, y: e.clientY, t: performance.now() };
      const ev = { clientX: e.clientX, clientY: e.clientY };
      holdT = setTimeout(() => { if (!downward) return; if (this._hold(ev)) downward = null; }, HOLD_MS);
    });
    c.addEventListener("pointermove", (e) => { if (downward && e.isPrimary && Math.hypot(e.clientX - downward.x, e.clientY - downward.y) >= MOTION_PX) release(); });
    c.addEventListener("pointercancel", release);
    c.addEventListener("pointerup", (e) => {
      clearTimeout(holdT); if (!downward) return;
      const touchedIt = Math.hypot(e.clientX - downward.x, e.clientY - downward.y), time = performance.now() - downward.t;
      downward = null;
      if (touchedIt < MOTION_PX && time < 600) {
        const now = performance.now(), f = this._lastPress;
        if (f && now - f.t < 380 && Math.hypot(e.clientX - f.x, e.clientY - f.y) < 28) { this._lastPress = null; if (!f.controlled) this._centerOn(e); return; }
        this._lastPress = { x: e.clientX, y: e.clientY, t: now };
        const tr = this._lastPress; tr.controlled = this._pressOn(e) === true;
      }
    });
    c.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || e.buttons) return;
      if (this._plantMove || this._zbMove || this._lampMove || this._entMove) return;
      const now = performance.now();
      if (now - (this._hoverT || 0) < 80) return;
      this._hoverT = now;
      const vx = this._pickUpPlant(e) || this._pickUpZb(e) || (this._networkLayer && this._networkLayer.pickUp(e)) || (this._robotLayer && this._robotLayer.pickUp(e)) || (this._cctvLayer && this._cctvLayer.pickUp(e)) || this._pickUpEnt(e) || pickSign(this, e);
      const tr = vx ? null : this._pickUp(e);
      const g = vx ? null : this._group(tr);
      const kl = !vx && tr && this._clickableItems(tr.object.name) ? tr.object.name : null;
      let lamp = null;
      if (!vx && !kl) { const en = this._pickUpEntity(e); if (en && en.startsWith("light.")) lamp = en; }
      const hk = kl || (lamp ? "L:" + lamp : null);
      if (hk !== this._hoverObj) { this._hoverObj = hk; if (lamp) this._highlightLampItem(lamp); else this._highlight("hover", kl); }
      c.style.cursor = vx || g || kl || lamp || (tr && /^trad_\d+_/.test(tr.object.name)) ? "pointer" : "";
      if (g !== this._hover) { this._hover = g; this._floorColor(); this._drawNow(); }
    });
    c.addEventListener("pointerleave", () => { if (this._moveHov) this._moveHover(); if (this._hoverObj) { this._hoverObj = null; this._highlight("hover", null); } if (this._hover) { this._hover = null; c.style.cursor = ""; this._floorColor(); this._drawNow(); } });
  }

  _buildScen(d) {
    this._sceneParts(d, this).next();
  }

  async _buildInParts(d, id, pause = () => globalThis.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0))) {
    const draft = {}, current = () => this.isConnected && this._data === d && this._startId === id;
    if (!current()) return false;
    // The advanced renderers own resources outside the draft. Keep those builds synchronous.
    if (this._real || this._surface) { this._buildScen(d); return true; }
    try {
      for (const step of this._sceneParts(d, draft)) {
        await pause(step);
        if (!current()) return false;
      }
      return true;
    } finally {
      if (draft._scen && this._scen !== draft._scen) {
        draft._scen.traverse(node => node.geometry?.dispose());
        for (const m of draft._allMat || []) m.dispose();
        draft._scen.clear();
      }
    }
  }

  *_sceneParts(d, draft) {
    const scen = new THREE.Scene();
    draft._scen = scen;
    draft._allMat = []; draft._textures = [];
    draft._room = d.room.map((r) => Object.assign({}, r));
    const base = {}, materials = draft._allMat;
    const mat = (nameLabel, clone) => {
      const m = d.material[nameLabel] || { c: "#999999" };
      if (!clone && base[nameLabel]) return base[nameLabel];
      const o = m.o != null ? m.o : 1;
      const eg = { color: m.c, side: THREE.DoubleSide, transparent: o < 1, opacity: o, depthWrite: o >= 1 };
      const x = this._real ? this._real.material(nameLabel, eg) : this._surface ? this._surface.apply(textureName(nameLabel), new THREE.MeshLambertMaterial(eg)) : new THREE.MeshLambertMaterial(eg);
      x.userData.baseColor = new THREE.Color(m.c); x.userData.nameLabel = nameLabel; x.userData.surface = surfaceName(nameLabel); x.userData.baseTrans = o < 1; x.userData.baseOp = o; if (m.hide) x.visible = false;
      materials.push(x);
      if (!clone) base[nameLabel] = x;
      return x;
    };
    draft._itemMat = (nameLabel) => mat(nameLabel, true); draft._itemsSeason = null;
    const shadow = this._level.shadows;
    const grp = { house: new THREE.Group(), roof: new THREE.Group(), wall: new THREE.Group(), high: new THREE.Group(), carU: new THREE.Group(), carG: new THREE.Group() };
    scen.add(grp.house, grp.roof, grp.wall, grp.high, grp.carU, grp.carG);
    draft._roof = grp.roof; draft._wall = grp.wall; draft._high = grp.high; draft._carU = grp.carU; draft._carG = grp.carG;
    const placed = new Set(onRoofs(d)), iRoof = new Set([...d.groups.roof, ...placed]), iWall = new Set(d.groups.wall), iHigh = highOnWalls(d, draft._room);
    const floorOf = {}, windowPaneOf = {};
    for (const r of draft._room) { floorOf[r.floor] = r; for (const f of r.windowPane) windowPaneOf[f] = r; }
    draft._roomGroup = {};
    for (const g of d.roomGroups) for (const id of g.room) draft._roomGroup[id] = g;
    const lampOf = d.hooks.lampObject;
    const snowGoal = d.snow;
    const openingName = new Set();
    for (const o of d.openings) for (const n of o.object) openingName.add(n);
    const gateName = new Set(Object.values(d.entityList.garageDoor));
    draft._floor = []; draft._flow = null; draft._windowPane = []; draft._lamps = []; draft._snow = []; draft._roofMat = [];
    draft._seasonHidden = null; draft._meshPerName = {}; draft._pickGoal = []; draft._lampM = null; draft._lampLast = false; draft._lampSelected = null; draft._glowL = null;
    const bucket = {};
    /* The two leaves of a sliding door are one window: the glass shares a mesh until a sensor moves one of them, or the door is upstairs. */
    const ways = d.openingRooms || {}, slider = (n) => (n in windowPaneOf && ways[n] && ways[n].type === "slidingDoor" ? ways[n].id : null);
    draft._armMesh = [];
    const add = (mesh, g, discard, take) => { mesh.castShadow = discard && shadow; mesh.receiveShadow = take && shadow; g.add(mesh); draft._pickGoal.push(mesh); };

    const decal = (n, m) => { if (!/^skylt_/.test(n)) return; forward(m, n === "skylt_svart" ? 2 : 1); };
    const ON_THE_GROUND = /^(mark_(?!tomt)|utekok_(?:golv|kantsten)|stigplatta|[a-z]+_station)/;
    const tvName = new Set((d.tv || []).flatMap((t) => t.obj));
    const withTree = new Set((d.tree || []).flatMap((t) => t.including || []));

    draft._mobPart = {}; const mobOf = d.furnishings ? (n) => { const g = furnitureOf(d, n); return Object.prototype.hasOwnProperty.call(d.furnishings, g) ? g : null; } : () => null;
    const zbFm = Object.fromEntries(Object.values(zigbee3d.zbItems(d)).map((n) => [n, 1]));
    const staged = draft !== this;
    const buffers = new Map();
    const take = part => {
      const result = buffers.get(part);
      if (!result) return flat(part);
      buffers.delete(part);
      return result;
    };
    // Prepare numeric buffers in display order. Mesh insertion must keep model order.
    if (staged) {
      const groups = [[], [], []];
      for (const o of d.object) {
        if (/^golv_.+_fog$/.test(o.n)) continue;
        const group = o.fm || mobOf(o.n) ? 1 : withTree.has(o.n) || /^(mark_|ground_plot|trad_|dack_|utekok_)/.test(o.n) ? 2 : 0;
        groups[group].push(o);
      }
      for (const [phase, group] of groups.entries()) {
        let work = 0;
        for (const o of group) for (const part of o.d) {
          buffers.set(part, flat(part));
          work += part.i.length / 3;
          if (work >= 12000) { yield { phase, work }; work = 0; }
        }
        if (work) yield { phase, work };
      }
    }
    let count = 0;
    for (const o of d.object) {
      if (staged && count >= 96) { yield { phase: 3, work: count }; count = 0; }
      count += o.d.length;
      if (/^golv_.+_fog$/.test(o.n)) continue;
      const car = o.n.startsWith("bilg_") ? grp.carG : o.n.startsWith("bil_") ? grp.carU : null;
      const g = car || (iRoof.has(o.n) ? grp.roof : iWall.has(o.n) ? grp.wall : iHigh.has(o.n) ? grp.high : grp.house);
      const flat_ = /^(mark_|ground_plot|golv_|dack_|sockel|plinth|utekok_golv|stigplatta)/.test(o.n);
      const ownOne = flat_ || g === grp.roof || /^trad_\d+_/.test(o.n) || withTree.has(o.n) || o.n in floorOf || (o.n in windowPaneOf && slider(o.n) == null) || o.n in lampOf || o.n in snowGoal
        || openingName.has(o.n) || gateName.has(o.n) || tvName.has(o.n) || o.n === d.entityList.read_object || (d.clickable && o.n in d.clickable) || o.fm || o.n in zbFm || NEIGHBOUR.test(o.n);
      if (!ownOne && ARM_RE.test(o.n)) {
        const fam = armFamily(o.n);
        for (const part of o.d) (bucket["a|" + (g === grp.wall ? "v|" : "h|") + fam + "|" + part.m] ||= { g, m: part.m, l: [], nameLabel: fam }).l.push(take(part));
        continue;
      }
      for (const part of o.d) {
        const arr = take(part);
        if (!ownOne && slider(o.n) != null && isGlass(d.material, part)) { (bucket["pane|" + slider(o.n)] ||= { g, m: part.m, l: [], pane: windowPaneOf[o.n], nameLabel: "glas_" + slider(o.n) }).l.push(arr); continue; }
        if (!ownOne && !part.snow && !part.over) {
          const k = (g === grp.wall ? "v|" : g === grp.high ? "w|" : car ? (car === grp.carG ? "g|" : "u|") : "h|") + part.m, h = (bucket[k] ||= { g, m: part.m, l: [], n: 0 });
          const mob = (g === grp.house || g === grp.high) && !car ? mobOf(o.n) : null;
          if (mob) (h.r ||= []).push([mob, h.n, arr.pos.length]);
          h.l.push(arr); h.n += arr.pos.length;
          continue;
        }
        const m = mat(part.m, true);
        if (ON_THE_GROUND.test(o.n)) forward(m);
        decal(part.m, m);
        if (part.po) { m.polygonOffset = true; m.polygonOffsetFactor = -part.po; m.polygonOffsetUnits = -2 * part.po; }
        const mesh = new THREE.Mesh(geometry([arr]), m);
        mesh.name = o.n; if (/^(?:ground_plot|mark_)/.test(o.n) && slopes(d)) softSlope(mesh.geometry); if (placed.has(o.n)) mesh.userData.roof = true; if (o.fm && o.d.every((q) => q.over)) mesh.userData.ceiling = true; if (part.r) mesh.userData.r = part.r; if (o.s) mesh.geometry.userData.sides = o.s;
        (draft._meshPerName[o.n] ||= []).push(mesh);
        const glass = m.transparent;
        if (part.over) mesh.userData.roof = true;
        const top = part.over && !car;   // the top of a roof on posts hides with the roof, its posts stay
        add(mesh, top ? grp.roof : g, !glass && !flat_, g !== grp.roof || /^(vagg|tak_gavel)_/.test(o.n));   // upstairs hides with the roof, but the eaves shade its walls
        if (o.n in floorOf) draft._floor.push({ m, room: floorOf[o.n], group: draft._roomGroup[floorOf[o.n].id] || null });
        if ((o.n in windowPaneOf || /^(fonster_|altandorr_)/.test(o.n)) && (!d.drawn || glass)) { draft._windowPane.push({ m, room: windowPaneOf[o.n] || null }); glowsOutwards(mesh, windowPaneOf[o.n]); }
        if (o.n in lampOf && !part.dark) draft._lamps.push({ m, ent: lampOf[o.n] });
        if (o.n in snowGoal || part.snow) { const gray = /^mark_(u|asphalt_)/.test(o.n); draft._snow.push({ m, snow: new THREE.Color(gray && o.cleared !== false ? 0xd3dbe6 : snowGoal[o.n] || "#f4f8fd"), gray, n: /^mark_/.test(o.n) ? o.n : null }); }
        if (o.n === d.entityList.read_object) draft._readMat = m;
        if (top || g === grp.roof) draft._roofMat.push(aboveCeiling(m, o.n));
      }
    }
    if (staged && count) yield { phase: 3, work: count };
    count = 0;
    for (const k in bucket) {
      if (staged && count >= 32) { yield { phase: 4, work: count }; count = 0; }
      count++;
      const h = bucket[k];
      const mesh = new THREE.Mesh(geometry(h.l), mat(h.m, !!h.pane));
      if (h.pane) { mesh.name = h.nameLabel; (draft._meshPerName[mesh.name] ||= []).push(mesh); draft._windowPane.push({ m: mesh.material, room: h.pane }); glowsOutwards(mesh, h.pane); add(mesh, h.g, false, true); continue; }
      decal(h.m, mesh.material);
      mesh.name = h.nameLabel || "samling_" + k;
      if (h.nameLabel) { (draft._meshPerName[h.nameLabel] ||= []).push(mesh); draft._armMesh.push(mesh); }
      for (const [mob, s, len] of h.r || []) (draft._mobPart[mob] ||= []).push({ mesh, s, len });
      add(mesh, h.g, !mat(h.m, false).transparent, true);
    }
    if (staged && count) yield { phase: 4, work: count };
    // No yield below this point. Only complete drafts are visible to the event handlers.
    if (this._shell) { this._shell.away(); this._shell = null; }
    if (staged) Object.assign(this, draft);
    this._neighbourVision();
    this._buildOpenings(d);
    this._buildOutdoor(d);
    this._buildPolar(d, floorOf, windowPaneOf);

    this._skyDomeCanvas = document.createElement("canvas");
    this._skyDomeCanvas.width = 4; this._skyDomeCanvas.height = 256;
    this._skyDome = new THREE.CanvasTexture(this._skyDomeCanvas);
    this._skyDome.colorSpace = THREE.SRGBColorSpace;
    this._textures.push(this._skyDome);
    scen.background = this._skyDome;
    this._hemi = new THREE.HemisphereLight(0xdfeeff, 0xbfb59a, 1.0);
    scen.add(this._hemi);
    this._sun = new THREE.DirectionalLight(0xffffff, 1);
    this._sun.target.position.copy(this._middle());
    scen.add(this._sun, this._sun.target);
    this._moon = new THREE.DirectionalLight(0xbfcfff, 0.3);
    this._moon.position.set(26, 42, -30);
    scen.add(this._moon);
    if (this._level.shadows) {
      const s = this._sun.shadow, k = 28;
      s.mapSize.set(Math.min(2048, this._maxTex), Math.min(2048, this._maxTex));
      s.camera.left = -k; s.camera.right = k; s.camera.top = k; s.camera.bottom = -k;
      s.camera.near = 5; s.camera.far = 180;
      s.bias = -0.0015; s.normalBias = 0.05;   /* metres: at the thickness of a wall, the wall shaded itself */ s.radius = 2;
      this._sun.castShadow = true;
    }
    if (this._real) this._real.scen();
    this._lightPool(scen, this._level.point);

    this._cam = new THREE.PerspectiveCamera(30, 1.6, 2.5, 900)
    this._restoreView(true);
    const c = new OrbitControls(this._cam, this._canvas);
    c.enableDamping = true; c.dampingFactor = 0.12;
    c.minDistance = 1.5; c.maxDistance = 120;
    c.keyPanSpeed = 10;
    c.minPolarAngle = 0.08; c.maxPolarAngle = Math.PI / 2 - 0.06;
    c.screenSpacePanning = false;
    c.target.set(...startFor(this, !this._displayMode).goal);
    c.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    c.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN }; this._lat("touch-camera", "touchCamera"); this._lat("phone-view", "phoneView"); this._lat("area-gate", "areaGate");
    c.zoomToCursor = true;
    c.listenToKeyEvents(this._canvas);
    c.addEventListener("change", () => { this._limit(); this._drawNow(); });
    c.addEventListener("start", () => { this._touch = true; this._cctv = null; this._drawNow(); });
    c.addEventListener("end", () => { this._touch = false; this._drawNow(); this._fpsDecision(); });
    this._controls = c;
    if (this._level.bloom) this._buildComposer();
  }

  _buildOpenings(d) {
    this._opening = [];
    for (const o of d.openings) {
      const meshes = o.object.flatMap((n) => this._meshPerName[n] || []);
      if (!meshes.length) continue;
      const box = new THREE.Box3();
      for (const m of meshes) box.union(m.geometry.boundingBox);
      const mn = box.min, mx = box.max;
      const along = o.axisLine;
      let norm = along === "x" ? new THREE.Vector3(0, 0, o.out) : new THREE.Vector3(o.out, 0, 0);
      let hinge, axis, ang;
      if (o.led) {

        const u = new THREE.Vector3(o.led.u[0], 0, o.led.u[1]);
        norm = new THREE.Vector3(o.led.n[0], 0, o.led.n[1]);
        if (o.hingeSide === "slide") {
          hinge = new THREE.Vector3(o.led.p[0], 0, o.led.p[1]); axis = null; ang = u.multiplyScalar(o.led.b);
        } else if (o.hingeSide === "peak") {
          hinge = new THREE.Vector3(o.led.p[0] + u.x * o.led.b / 2, mx.y, o.led.p[1] + u.z * o.led.b / 2);
          axis = u.clone(); ang = (35 * Math.PI) / 180;
          if (new THREE.Vector3(0, -(mx.y - mn.y), 0).applyAxisAngle(axis, ang).dot(norm) < 0) axis.negate();
        } else {
          hinge = new THREE.Vector3(o.led.p[0], 0, o.led.p[1]);
          axis = new THREE.Vector3(0, 1, 0); ang = ((o.door ? 80 : 55) * Math.PI) / 180;
          if (u.clone().applyAxisAngle(axis, ang).dot(norm) < 0) axis.negate();
        }
      } else if (o.hingeSide === "peak") {

        hinge = new THREE.Vector3((mn.x + mx.x) / 2, mx.y, (mn.z + mx.z) / 2);
        axis = along === "x" ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
        const lowered = new THREE.Vector3(0, -(mx.y - mn.y), 0);
        ang = (35 * Math.PI) / 180;
        const test = lowered.clone().applyAxisAngle(axis, ang);
        if (test.dot(norm) < 0) axis.negate();
      } else {

        hinge = along === "x" ? new THREE.Vector3(mx.x, 0, (mn.z + mx.z) / 2) : new THREE.Vector3((mn.x + mx.x) / 2, 0, mn.z);
        axis = new THREE.Vector3(0, 1, 0);
        const leaf = along === "x" ? new THREE.Vector3(mn.x - mx.x, 0, 0) : new THREE.Vector3(0, 0, mx.z - mn.z);
        ang = ((o.door ? 65 : 55) * Math.PI) / 180;
        const test = leaf.clone().applyAxisAngle(axis, ang);
        if (test.dot(norm) < 0) axis.negate();
      }
      const pivot = new THREE.Group();
      pivot.position.copy(hinge);
      const parentEl = meshes[0].parent;
      parentEl.add(pivot);
      const up = parentEl !== this._roof && meshes.some((m) => m.userData.roof && m.parent === this._roof) ? new THREE.Group() : null;   // the upper part of a window through two storeys goes away with the roof (tall-build.js)
      if (up) { up.position.copy(hinge); this._roof.add(up); }
      for (const m of meshes) { (up && m.userData.roof && m.parent === this._roof ? up : pivot).add(m); m.position.sub(hinge); }
      this._opening.push({ ent: o.ent, pivot, axis, ang, home: hinge, k: 0, goal: 0, ...(up ? { more: [up] } : {}) });
    }

    this._gates = [];
    for (const [ent, nameLabel] of Object.entries(d.entityList.garageDoor)) {
      const meshes = this._meshPerName[nameLabel] || [];
      const h = meshes.reduce((y, m) => (m.geometry.computeBoundingBox(), Math.max(y, m.geometry.boundingBox.max.y)), 0);
      if (meshes.length) this._gates.push({ ent, meshes, k: 0, goal: 0, h });
    }
  }

  _setOpening(o) {
    const k = o.k * (2 - o.k);
    for (const p of [o.pivot, ...(o.more || [])]) if (o.axis) p.quaternion.setFromAxisAngle(o.axis, o.ang * k); else p.position.copy(o.home).addScaledVector(o.ang, k);
  }

  _setGate(p) {
    const s = 1 - 0.93 * p.k;
    for (const m of p.meshes) { m.scale.y = s; m.position.y = p.h * (1 - s); }
  }

  _buildOutdoor(d) {
    const tex = glowTexture(255, 255, 255);
    this._textures.push(tex);
    this._outdoor = [];
    const size = { lightString: 0.6, list: 0.4, wallStrip: 0.4, sheen: 2.2, point: 1.0, allowList: 0.4, cold: 2.2, lantern: 1.0, wallLantern: 0.85, deckString: 0.38, whiteWall: 1.3 };

    const POLE = { lightString: 1.5, list: 0.8, wallStrip: 1.0, point: 1.6, allowList: 1.2, cold: 4.5, lantern: 2.2, wallLantern: 2.0, deckString: 1.0, whiteWall: 2.8 };
    const boxes = (d.room || []).map((r) => r.box);
    const hx = boxes.length ? [Math.min(...boxes.map((b) => b[0])), Math.max(...boxes.map((b) => b[2]))] : [0, 0];
    const hz = boxes.length ? [Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[3]))] : [0, 0];
    const out = (x, z) => {
      const dx = x < hx[0] ? -1 : x > hx[1] ? 1 : 0, dz = z < hz[0] ? -1 : z > hz[1] ? 1 : 0;
      if (dx || dz) return [dx, dz];
      const ax = Math.min(x - hx[0], hx[1] - x), az = Math.min(z - hz[0], hz[1] - z);
      return ax < az ? [x - hx[0] < hx[1] - x ? -1 : 1, 0] : [0, z - hz[0] < hz[1] - z ? -1 : 1];
    };
    const poleGeo = new THREE.PlaneGeometry(1, 1); poleGeo.rotateX(-Math.PI / 2);
    const poleM4 = new THREE.Matrix4(), poleQ = new THREE.Quaternion();
    const whites = { allowList: true, cold: true, whiteWall: true };
    this._outdoorBuild = (u) => {
      const std = whites[u.style] ? [240, 244, 255] : WARM;
      if (u.style === "sheen") {

        const group = new THREE.Group(), mats = [];
        for (const [x, h, z] of u.p) {
          const geo = new THREE.PlaneGeometry(1.9, 1.5); geo.rotateX(-Math.PI / 2);
          const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85, color: 0xffd470 });
          this._allMat.push(m); m.userData.base = 0.85; mats.push(m);
          const pole = new THREE.Mesh(geo, m);
          pole.position.set(x, h + 0.01, z); pole.renderOrder = 5;
          group.add(pole);
        }
        group.visible = false;
        this._scen.add(group);
        this._outdoor.push({ pts: group, style: u.style, ent: u.ent, std, mat: mats, follow: u.follow, d0: u.d0 });
        return this._outdoor[this._outdoor.length - 1];
      }
      const pos = new Float32Array(u.p.length * 3);
      u.p.forEach(([x, h, z], i) => { pos[i * 3] = x; pos[i * 3 + 1] = h < 0.3 ? h + 0.12 : h; pos[i * 3 + 2] = z; });
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const m = new THREE.PointsMaterial({ map: tex, size: size[u.style] || 0.8, sizeAttenuation: true, transparent: true, depthWrite: false, color: toHex(std) });
      this._allMat.push(m); m.userData.base = 1;
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 6;
      this._scen.add(pts);

      const R = POLE[u.style] || 1.4, step = Math.max(1, Math.ceil(u.p.length / 6)), r = R * Math.min(2.4, Math.sqrt(step));
      const modes = []; for (let i = 0; i < u.p.length; i += step) if (u.p[i][1] <= 6) modes.push(u.p[i]);
      let pole = null, pm = null;
      if (modes.length) {
        pm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, color: toHex(std) });
        this._allMat.push(pm);
        pole = new THREE.InstancedMesh(poleGeo, pm, modes.length);
        modes.forEach(([x, , z], i) => { const [ox, oz] = out(x, z), px = x + ox * r * 0.55, pz = z + oz * r * 0.55; if (slopes(d)) poleQ.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...upwards(d, px, pz, r / 2))); poleM4.compose(new THREE.Vector3(px, groundAt(d, px, pz) + 0.015, pz), poleQ, new THREE.Vector3(r * 2, 1, r * 2)); pole.setMatrixAt(i, poleM4); });
        pole.instanceMatrix.needsUpdate = true; pole.frustumCulled = false; pole.visible = false; pole.renderOrder = 5;
        this._scen.add(pole);
      }

      let vm = null;
      if (u.style === "wallStrip" && u.p.length > 1) {
        if (!this._laundryTex) {
          this._laundryTex = fallTex([[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,0.55)"], [0.7, "rgba(255,255,255,0.15)"], [1, "rgba(255,255,255,0)"]], 4, 128); this._textures.push(this._laundryTex);
        }
        vm = new THREE.MeshBasicMaterial({ map: this._laundryTex, transparent: true, depthWrite: false, opacity: 0, color: toHex(std), side: THREE.DoubleSide });
        this._allMat.push(vm);
        const mx = u.p.reduce((a, q) => a + q[0], 0) / u.p.length, mz = u.p.reduce((a, q) => a + q[2], 0) / u.p.length;
        const grain = []; let run = [u.p[0]];
        for (let i = 1; i < u.p.length; i++) { const a = u.p[i - 1], b = u.p[i]; if (Math.hypot(b[0] - a[0], b[2] - a[2]) > 0.3) { grain.push(run); run = []; } run.push(b); }
        grain.push(run);
        const vpos = [], vuv = [];
        for (const r of grain) {
          if (r.length < 2) continue;
          const a = r[0], b = r[r.length - 1], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1;
          let nx = -dz / L, nz = dx / L; if (nx * ((a[0] + b[0]) / 2 - mx) + nz * ((a[2] + b[2]) / 2 - mz) < 0) { nx = -nx; nz = -nz; }
          const o = 0.03, A = [a[0] + nx * o, a[2] + nz * o], B = [b[0] + nx * o, b[2] + nz * o];
          const ya = groundAt(d, A[0], A[1]), yb = groundAt(d, B[0], B[1]);
          vpos.push(A[0], a[1], A[1], A[0], ya, A[1], B[0], b[1], B[1], B[0], b[1], B[1], A[0], ya, A[1], B[0], yb, B[1]);
          vuv.push(0, 1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 0);
        }
        if (vpos.length) {
          const vg = new THREE.BufferGeometry();
          vg.setAttribute("position", new THREE.Float32BufferAttribute(vpos, 3)); vg.setAttribute("uv", new THREE.Float32BufferAttribute(vuv, 2));
          const tv = new THREE.Mesh(vg, vm); tv.renderOrder = 5; tv.frustumCulled = false;
          pts.add(tv);
        } else vm = null;
      }
      this._outdoor.push({ pts, pole, pm, vm, br: 0, style: u.style, p: u.p, ent: u.ent, std, mat: [m], follow: u.follow, d0: u.d0, individual: u.individual, form0: u.body });
      const fresh = this._outdoor[this._outdoor.length - 1]; fresh.body = buildBody(this, fresh);
      return fresh;
    };
    for (const u of d.outdoorLamps) this._outdoorBuild(u);
  }

  _buildPolar(d, floorOf, windowPaneOf) {
    const tex = glowTexture(255, 255, 255);
    this._textures.push(tex);
    const boxes = this._room.map((r) => r.box);
    const within = (px, pz) => boxes.some(([x1, z1, x2, z2]) => px > x1 && px < x2 && pz > z1 && pz < z2);
    this._polar = [];
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    this._poleGeo = geo;
    for (const o of d.object) {
      const room = windowPaneOf[o.n], way = (d.openingRooms || {})[o.n], slides = !!way && way.type === "slidingDoor" && o.n.startsWith("dorr_");
      if (!room || !(slides || /^(fonster_|altandorr_)/.test(o.n))) continue;
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      const parts = slides ? d.object.filter((q) => (d.openingRooms[q.n] || {}).id === way.id).flatMap((q) => q.d) : o.d;   // both leaves
      for (const part of parts) for (let i = 0; i < part.p.length; i += 3) for (let k = 0; k < 3; k++) {
        mn[k] = Math.min(mn[k], part.p[i + k] / 100); mx[k] = Math.max(mx[k], part.p[i + k] / 100);
      }
      const cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2, bx = mx[0] - mn[0], bz = mx[2] - mn[2];
      const alongX = bx > bz;
      const side = (s) => alongX ? [cx, cz + s * 1.0] : [cx + s * 1.0, cz];
      let s = 1;
      if (within(...side(1))) s = -1;
      if (within(...side(s))) continue;
      const width = (alongX ? bx : bz) + 1.8, depth = 2.6;
      const m = new THREE.MeshBasicMaterial({ map: tex, color: 0xffd060, transparent: true, opacity: 0, depthWrite: false });
      this._allMat.push(m);
      const mesh = new THREE.Mesh(geo, m);
      const off = depth * 0.35;
      mesh.position.set(alongX ? cx : cx + s * off, groundAt(d, alongX ? cx : cx + s * off, alongX ? cz + s * off : cz) + 0.015, alongX ? cz + s * off : cz);
      mesh.scale.set(alongX ? width : depth, 1, alongX ? depth : width);
      mesh.renderOrder = 5; mesh.visible = false;
      this._scen.add(mesh);
      this._polar.push({ mesh, m, room });
    }
  }

  // The round pools under the lamps outside are the light of a screen without a counted one (light-map.js). With both, each lamp also was a pale disc on the lawn, cut off where the drive lies higher.
  _showPools() { const counted = !!this._ljk?.mesh.outdoor?.visible; for (const u of this._outdoor || []) if (u.pole) u.pole.visible = !counted && u.pm.opacity > 0.01; }
  _poleVision() {

    for (const u of this._outdoor || []) if (u.vm) u.vm.opacity = u.br * 0.4 * (this._night || 0) * (1 - Math.min(1, this._e * 2));
    for (const u of this._outdoor || []) if (u.pole) u.pm.opacity = u.br * 0.5 * (this._night || 0) * (1 - Math.min(1, this._e * 2));
    this._showPools();
    for (const p of this._polar || []) {
      const s = p.room.strength || 0;
      p.m.opacity = s * 0.55 * (this._night || 0) * (1 - Math.min(1, this._e * 2));
      if (p.room.colour != null) p.m.color.set(p.room.colour);
      p.mesh.visible = p.m.opacity > 0.01;
    }
  }

  _buildComposer() {
    if (this._effects) { Object.assign(this, this._effects); this._effects = null; Object.assign(this._composer.passes[0], { scene: this._scen, camera: this._cam }); return; }
    const r = this._renderer;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    if (this._real) rt.depthTexture = new THREE.DepthTexture(4, 4);
    const c = new EffectComposer(r, rt);
    if (this._real && !c.renderTarget2.depthTexture) c.renderTarget2.depthTexture = new THREE.DepthTexture(4, 4);
    c.addPass(new RenderPass(this._scen, this._cam));
    if (this._real) c.addPass(this._real.aoPass());
    this._bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), GLOW, 0.5, designOn(this) ? 1.3 : 1.1);
    c.addPass(this._bloom);
    this._outputPass = new OutputPass();
    c.addPass(this._outputPass);
    this._composer = c;
  }

  _limit() {
    const t = this._controls.target;
    const tl = this._isLgh() && this._data.mark && this._data.mark.plot;
    const g = this._panLimit || (tl ? [tl[0] - 8, tl[1] - 8, tl[2] + 8, tl[3] + 8] : panLimit(this._data));
    const fx = t.x, fz = t.z;
    t.x = clamp(t.x, g[0], g[2]); t.z = clamp(t.z, g[1], g[3]); t.y = clamp(t.y, 0, this._viewTop || 8);
    if ((this._fmUp || this._view2d) && (t.x !== fx || t.z !== fz)) { this._cam.position.x += t.x - fx; this._cam.position.z += t.z - fz; }
  }

  assignView(pos, goal) {
    if (!this._cam) return;
    this._cam.position.set(...pos); this._controls.target.set(...goal);
    this._cam.lookAt(...goal); this._controls.update(); this._drawNow();
  }

  _isLgh() { return !!(this._data && this._data.type === "apartment"); }

  _middle() { const [x, z] = middle(this._data); return new THREE.Vector3(x, 1.2, z); }
  _restoreView(silent) {
    if (this._view2d) this._view2dOf(1);
    const v = startFor(this, !this._displayMode), goal = new THREE.Vector3(...v.goal), pos = new THREE.Vector3(...v.pos); this._startAt = v.pos;
    if (!silent && this._controls && !this._withoutMotion()) { this._fly(goal, pos); return; }
    this._cam.position.copy(pos);
    this._cam.lookAt(goal);
    if (this._controls) { this._controls.target.copy(goal); this._controls.update(); }
    if (!silent) this._drawNow();
  }

  _fly(goal, pos) {
    if (this._gaOn) return;
    if (this._view2d) this._view2dOf(1);
    if (this._withoutMotion() || !this._controls) {
      this._controls.target.copy(goal); this._cam.position.copy(pos); this._controls.update(); this._drawNow(); return;
    }
    this._cctv = { t0: performance.now(), dur: 650, t: this._controls.target.clone(), p: this._cam.position.clone(), mt: goal, mp: pos };
    if (this._touch6) { this._cctv.dur = CAMERA_MS; this._cctv.ease = easeOut; }
    this._drawNow();
  }

  /** Returns false when only a new size is asked for (fn/picture-size.js) and the picture already has it. */
  _size(onlyNew) {
    if (!this._renderer || !this._frame_el) return;
    const w = Math.max(1, this._frame_el.clientWidth), h = Math.max(1, this._frame_el.clientHeight);
    this._card.classList.toggle("smal", this._card.clientWidth < 600);
    let pr = Math.min(window.devicePixelRatio || 1, this._level.prMax);
    pr = Math.min(pr, this._maxTex / Math.max(w, h));
    if (this._rest) pr = Math.min(pr, 1.25);
    if (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) >= 700) pr = Math.min(pr, 1.5);
    this._sharpPr = pr; pr = (this._turnSize ||= new TurnSize()).limit(pr);
    if (onlyNew && !sizeIsNew(this._renderer, w, h, pr)) return false;
    this._renderer.setPixelRatio(pr);
    this._renderer.setSize(w, h, false);
    this._cam.aspect = w / h;
    this._cam.fov = this._card.dataset.bildh === undefined ? (w / h < 1.1 ? 40 : 30) : softAngle(w / h);
    if (this._phoneView?.on()) this._cam.fov = this._phoneView.angle(w / h, this._cam.fov);
    if (this._plan2d) this._cam.fov = this._plan2d.lens(this._cam.fov);
    this._cam.updateProjectionMatrix();
    if (this._composer) {
      this._composer.setPixelRatio(pr);
      this._composer.setSize(w, h);
    }
    refit(this);
    return true;
  }

  show(modeKey) {
    const goal = modeKey === "inomhus" ? 1 : 0;
    this._displayModeNr = (this._displayModeNr || 0) + 1;
    this._assignDisplayMode(goal, !this._withoutMotion());
  }

  _assignDisplayMode(goal, animera) {
    if (this._gaOn && goal === 1) return;
    const swap_ = this._displayMode !== goal, still = swap_ && this._scen && !this._view2d && !this._gaOn && this._cam.position.distanceTo(new THREE.Vector3(...startFor(this, !this._displayMode).pos)) < 0.05; this._displayMode = goal;
    if (still) this._restoreView(!animera);   // nobody has moved the view: inside is seen from higher up than outside
    if (swap_ && designOn(this) && this._scen) queueMicrotask(() => this._scen && this._apply());
    if (this.shadowRoot) {
      const io = this.shadowRoot.querySelector(".io"), indoor = goal === 1;
      if (io) io.classList.toggle("lgh", this._isLgh());
      if (io && this._isLgh()) { io.title = "Lower walls"; io.querySelector("span").textContent = "Lower walls"; io.setAttribute("aria-label", "Lower walls"); io.setAttribute("aria-pressed", String(indoor)); }
      else if (io) { io.removeAttribute("title"); io.querySelector("span").textContent = indoor ? "Inside" : "Outside"; io.setAttribute("aria-label", indoor ? "Showing inside. Switch to outside" : "Showing outside. Switch to inside"); io.removeAttribute("aria-pressed"); }
      if (io) fitTop(this._card, io.closest(".topp"));
    }
    if (!this._scen) return;
    if (animera) {
      this._anim = { from: this._e, to: goal, t0: performance.now() };
      for (const m of this._roofMat) { m.transparent = true; m.needsUpdate = true; }
      this._roof.visible = true;
    } else {
      this._anim = null;
      this._e = goal;
      this._applyE();
    }
    this._label();
    if (this._fn && this._fn.displayMode) this._fn.displayMode();
    this._drawNow();
  }

  _applyE() {
    const e = this._e;
    const ease = e * e * (3 - 2 * e);
    this._roof.position.y = MOVE * ease;
    this._roof.visible = e < 0.999;
    const done = e <= 0.001 || e >= 0.999;
    for (const m of this._roofMat) {
      m.opacity = m.userData.baseOp * (1 - ease);
      const trans = m.userData.baseTrans || !(done && e <= 0.001);
      if (m.transparent !== trans) { m.transparent = trans; m.needsUpdate = true; }
      m.depthWrite = !trans || ease < 0.5;
    }
    this._wall.scale.y = 1 - (1 - WALL_INDOOR) * ease; this._wall.position.y = (this._wallBase || 0) * (1 - this._wall.scale.y);
    this._highVision(); if (this._shell) this._shell.step(); this._roofFade?.step();
    this._poleVision();
  }
  /** What is connected goes down with the wall it hangs on (wall-follow.js). Without the file it stays where it is. */
  _onWalls() {
    if (this._wallFollow || !(this._e > 0)) { this._wallFollow?.frame(); return; } this._wallFollow = { frame() {}, drop: () => 0, still: (n, f) => f() };
    import(new URL("./fn/wall-follow.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => { this._wallFollow = new m.WallFollow(this); this._drawNow(); }).catch(() => {});
  }
  /** What hangs higher than a lowered wall is put away until the wall is up again. */
  _highVision() { if (this._high) this._high.visible = this._e < 0.5 || !!this._highShown; }

  _entities() {
    if (this._entList) return this._entList;
    const d = this._data, s = new Set([d.entityList.sun || "sun.sun", d.entityList.snow, d.entityList.read, d.entityList.car_place, d.entityList.car_choice]);
    for (const g of d.roomGroups) { for (const e of g.light) s.add(e); if (g.temp) s.add(g.temp); }
    for (const u of d.outdoorLamps) for (const e of u.ent) s.add(e);
    for (const e of d.gardenLamps || []) s.add(e);
    for (const e of Object.values(d.hooks.lampObject)) s.add(e);
    for (const e of Object.keys(d.entityList.garageDoor)) s.add(e);
    for (const o of d.openings) s.add(o.ent);
    for (const t of d.tv || []) for (const e of t.player) s.add(e);
    for (const m of d.music || []) for (const e of m.player) s.add(e);
    return (this._entList = [...s]);
  }

  _signatur() {
    const h = this._hass;
    if (!h || !h.states) return "";
    const st = h.states, out = offline(h) ? ["offline"] : [];   // the status row must not go on saying "Locked"
    const sun = this._data.entityList.sun || "sun.sun";
    for (const e of this._entities()) {
      const x = st[e];
      if (!x) { out.push("-"); continue; }
      if (e === sun) out.push(Math.round((x.attributes.elevation || 0) * 4) + "/" + Math.round((x.attributes.azimuth || 0) * 2));
      else if (x.state === "on" && e.startsWith("light.")) { const f = lampColor(st, [e]); out.push("on" + toHex(f.c) + "/" + f.br); }
      else out.push(x.attributes.current_position == null ? x.state : x.state + x.attributes.current_position);   // a blind that stops half way
    }
    for (const e of listsOf(h).of(LOCKS)) out.push(e + (st[e] ? st[e].state : ""));   // any of them can be the lock on the front door
    return out.join("|");
  }

  _stat(e) { const st = this._hass && this._hass.states; return st ? st[e] : undefined; }
  _on(e) { const x = this._stat(e); return !!x && x.state === "on"; }

  _lightStrength(light) {
    let b = 0; const wait = this._touch6?.isDark;   // the house turns its lights on when it is opened (fn/motion.js)
    for (const e of light) {
      const x = this._stat(e);
      if (x && x.state === "on" && !wait?.has(e)) {
        const br = x.attributes && x.attributes.brightness;
        b = Math.max(b, br != null ? clamp(br / 255, 0.05, 1) : 1);
      }
    }
    return b;
  }

  _sunDirection(elev, az) {
    const e2 = elev * Math.PI / 180, a = az * Math.PI / 180;
    const nr = this._sunReal && this._data.surroundings && this._data.surroundings.geo && this._data.surroundings.geo.north;
    const N = nr || [0, -1], O = [-N[1], N[0]];
    return new THREE.Vector3((Math.sin(a) * O[0] + Math.cos(a) * N[0]) * Math.cos(e2), Math.sin(e2), (Math.sin(a) * O[1] + Math.cos(a) * N[1]) * Math.cos(e2));
  }

  _sunPoint(elev, az, r) { return this._middle().addScaledVector(this._sunDirection(elev, az), r); }

  _seasonDate(t) {
    const d = new Date(t == null ? Date.now() : t), a = this._sunDay ? null : SEASON[this._season];   // a day somebody has chosen (sun-day.js) goes before the season
    return a ? new Date(inSeason(d, (a.m - 1 + (south(this._hass, this._data) ? 6 : 0)) % 12, a.d, zoneOf(this._hassLive || this._hass))) : d;   // summer in the south is in December
  }
  _seasonMonth() { return this._plantMonth(this._seasonDate(this._sunTime)); }
  /** The month as the tables of grass and plants count it: January in Australia is July, and spring comes earlier in Athens. */
  _plantMonth(d) { return plantMonth(this, d); }
  _assignSeason(id) {
    this._season = SEASON[id] ? id : null;
    if (this._plantFil && this._plantGroup) {
      const vision = this._plantGroup.visible;
      this._buildPlants(this._plantFil, this._plantPos);
      this._plantGroup.visible = vision;
    }
    if (this._alwaysGroup) { this._alwaysBuildModels(); this._alwaysUpdate(); }
    if (this._statics) this._staticsBuild();
    const am = this._fn && this._fn.activeOnes.get("season"); if (am && am.draw && am.rad) am.draw();
    this._seasonColors();
    this._seasonalApply();
    const sm = this._fn && this._fn.activeOnes.get("sun");
    if (sm && sm.tick && sm.g) sm.tick();
    else { const tm = this._fn && this._fn.activeOnes.get("time"); if (tm && tm.sun) tm.sun(tm.t); }
    this._apply();
  }

  _grade(G) {
    const h = G.hemi, su = G.sun;
    if (h) { this._hemi.color.set(h[0]); this._hemi.groundColor.set(h[1]); this._hemi.intensity = h[2] * Math.PI; }
    if (su) { this._sun.color.set(su[0]); this._sun.intensity = su[1] * Math.PI; }
    if (G.moon != null) this._moon.intensity = G.moon * Math.PI;
    if (G.fog) { if (!this._scen.fog) this._scen.fog = new THREE.FogExp2(0xffffff, 0); this._scen.fog.color.set(G.fog[0]); this._scen.fog.density = G.fog[1]; }
    else if (this._scen.fog && this._scen.fog.isFogExp2) this._scen.fog = null;
    const a = G.snow || 0, white = new THREE.Color(G.snowColor || 0xf2f6fc);
    for (const x of this._allMat || []) {
      const n = x.userData.surface, bc = x.userData.baseColor; if (!n || !bc) continue;
      if (/^(grass|lov_\d)/.test(n)) x.color.copy(bc).lerp(white, a * (n === "grass" ? 0.92 : 0.6));
    }
  }

  _seasonColors() {
    if (!this._allMat) return;
    const m = this._seasonMonth(), gr = GRASS_MONTH[m - 1], lov = LOV_MONTH[m - 1];
    for (const x of this._allMat) {
      const n = x.userData.surface; if (!n || !x.userData.baseColor) continue;
      const outOf = x.userData.outOfColor || (x.userData.outOfColor = x.userData.baseColor.clone());
      if (n === "grass" || n === "mark") x.userData.baseColor.copy(seasonTone(outOf, gr));
      else if (/^lov_\d/.test(n)) x.userData.baseColor.copy(lov ? new THREE.Color(lov).lerp(outOf, 0.06) : outOf);
      else continue;
      if (!(n === "mark" && this._snow_on)) x.color.copy(x.userData.baseColor);
    }
  }

  _apply() {
    if (!this._scen) return;
    if (this._newerDone && this._hass && this._hass.entities && this._hass.entities !== this._entRef && !this._slingE && !(this._later && this._later.has("lamp"))) this._newerLamps();
    this._tvMusic();
    const d = this._data, E = d.entityList;
    const sun = this._stat(E.sun || "sun.sun"), ext = this._sunExt;   // Home Assistant has the sun of the home, also when nobody has chosen one
    const elev = ext ? ext.elev : sun && sun.attributes.elevation != null ? Number(sun.attributes.elevation) : 35;
    const az = ext ? ext.az : sun && sun.attributes.azimuth != null ? Number(sun.attributes.azimuth) : 180;
    this._elev = elev;
    this._snow_on = this._pictureSnow != null ? this._pictureSnow : this._snowTest != null ? this._snowTest : this._season ? this._season === "winter" : this._groundSnow ? this._groundSnow(this) : this._on(E.snow);
    if (this._scen5 && this._scen5.snowSync) this._scen5.snowSync();
    if (this._snow_on !== this._snowPlants) { const first = this._snowPlants === undefined; this._snowPlants = this._snow_on; if (!first && this._statics && !this._plantOn) this._staticsBuild(); if (!first && this._alwaysGroup) { this._alwaysBuildModels(); this._alwaysUpdate(); } }
    const mn = this._seasonMonth(); if (mn !== this._seasonM) { this._seasonM = mn; this._seasonColors(); }
    if (this._itemMat && updateSeasonalItems(this, { month: mn, snow: !!this._snow_on }, this._itemMat)) this._drawNow();

    const night = !!this._nightLock?.(this);   // only the light: _elev is where the sun is, and is what a screen reader is told
    const [elevV, azV] = this._lookIs || night ? this._lookIs?.sky || [-20, az] : this._scen5 ? this._scen5.daylight(elev, az) : [elev, az];
    const day = soft(-7, 6, elevV);   // at 65° north the sun reaches 1° at noon in December; with 10° it never became day
    const dusk = Math.exp(-Math.pow((elevV - 2) / 7, 2));
    const bgDownward = lerpF(0x14244f, 0xdcefff, day).lerp(new THREE.Color(0xf2b08a), dusk * 0.55 * (1 - 0.3 * day));
    const bgUp = lerpF(0x040a1e, 0x9ccaf0, day).lerp(new THREE.Color(0x7d8fc4), dusk * 0.35);
    const G = this._dygnGrad;
    if (G && G.sky) { bgUp.set(G.sky[0]); bgDownward.set(G.sky[1]); }
    if (this._scen5) this._scen5.skyDome(bgUp, bgDownward, day, dusk);
    const cx = this._skyDomeCanvas.getContext("2d"), gr = cx.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#" + bgUp.getHexString(THREE.SRGBColorSpace)); gr.addColorStop(1, "#" + bgDownward.getHexString(THREE.SRGBColorSpace));
    cx.fillStyle = gr; cx.fillRect(0, 0, 4, 256);
    this._skyDome.needsUpdate = true;
    this._night = 1 - day;
    this._hemi.color.copy(lerpF(0x5a6a9c, 0xe3f0ff, day));
    this._hemi.groundColor.copy(lerpF(0x1a2036, 0xcfc4a8, day));
    this._hemi.intensity = (0.26 + 0.24 * day) * Math.PI;
    if (this._scen5) this._scen5.hemi(this._hemi, day);
    if (this._bloom) this._bloom.strength = GLOW * (1 - 0.8 * soft(0, 8, elevV));   // a lamp does not outshine the sun
    if (this._snow_on) this._hemi.groundColor.lerp(SNOW_BOUNCE, 0.6 * (1 - day));
    if (this._real) this._real.skyDome(bgUp, bgDownward, this._hemi.groundColor);
    const sunStrength = soft(-1.5, 12, elevV);
    this._sun.intensity = 1.15 * Math.PI * sunStrength * (1 - 0.6 * (this._pictureMoon ? 0.5 : clamp(this._cloud || 0, 0, 1)));
    if (this._snow_on) this._hemi.intensity *= 1 + 0.8 * day * (1 - sunStrength);   // snow is lit by the whole sky: bright even when the winter sun barely rises
    this._sun.color.copy(lerpF(0xffa65c, 0xfff4e2, soft(2, 28, elevV)));
    this._sun.position.copy(this._middle()).addScaledVector(this._sunDirection(Math.max(elevV, 5), azV), 90);
    this._moon.intensity = (0.5 * (1 - day) + 0.03) * Math.PI;
    if (G) this._grade(G);
    this._sun.castShadow = elevV > 2;
    if (this._astro) this._astro(this, day);

    if (this._lightShadow !== false && designOn(this) && this._displayMode > 0.5) { const n = 1 - day; this._hemi.intensity *= 1 - 0.55 * n; this._moon.intensity *= 1 - 0.7 * n; }

    this._strengthGroup = {};
    for (const g of d.roomGroups) this._strengthGroup[g.id] = this._lightStrength(g.light);
    const st = this._hass && this._hass.states;
    for (const r of this._room) { r.strength = this._lightStrength(r.light); const f = lampColor(st, r.light); r.colour = glowColor(f); r.floorColor = floorTone(f); }
    this._floorColor();
    const near = this._gaOn && this._gaNear, fromInside = !!near && this._iRoom(near.x, near.z);   // a lit window glows for the one who stands outside; from inside you look out
    const away = openGlass(this._opening, (e) => this._on(e));
    for (const f of this._windowPane) {
      const s = f.room && !fromInside && !away.has(f.m) ? f.room.strength : 0;
      if (s > 0) {
        f.m.color.set(f.room.colour); f.m.emissive.set(f.room.colour); f.m.emissiveIntensity = 1.1 + 0.5 * s;
        f.m.opacity = 1;
      } else {
        f.m.color.copy(f.m.userData.baseColor); f.m.emissive.set(0x000000); f.m.emissiveIntensity = 0;
        f.m.opacity = 0.55;
      }
    }
    for (const l of this._lamps) {
      const f = lampColor(st, l.ents || [l.ent]);
      l.m.emissive.set(f ? toHex(f.c) : 0x000000); l.m.emissiveIntensity = f ? (designOn(this) ? 1.0 + 1.2 * f.br : 0.4 + f.br) : 0;
    }
    this._poleVision();
    const lit = this._room.filter((r) => r.strength > 0).sort((a, b) => b.strength - a.strength);
    const unique = [], sett = new Set();
    for (const r of lit) { const k = r.light.join(); if (!sett.has(k)) { sett.add(k); unique.push(r); } }
    this._lampLight(st, unique);

    const nightSnow = (this._dygnGrad?.nightSnow ?? 0.62) * this._night;
    const bare = this._snow_on && clearing() ? clearedOnes(this, this._snow.map((s) => s.n).filter(Boolean)) : null;   // a driveway that is cleared keeps its own colour
    for (const s of this._snow) {
      if (this._snow_on && !bare?.has(s.n)) s.m.color.copy(s.snow).lerp(NIGHT_SNOW, nightSnow);
      else { s.m.color.copy(s.m.userData.baseColor); if (this._frostF && this._lookPause == null) s.m.color.lerp(FROST, this._frostF).lerp(NIGHT_SNOW, nightSnow * this._frostF); }
      if (s.gray && !this._snow_on) s.m.color.offsetHSL(0, -1, 0);
    }
    if (this._snow_on && this._scen5 && this._scen5.groundSync) this._scen5.groundSync();
    this._paintGroundSnow?.(THREE, this, bare);

    for (const u of this._outdoor) {
      const f = lampColor(st, this._touch6?.isDark.size ? u.ent.filter((e) => !this._touch6.isDark.has(e)) : u.ent, u.std);
      u.pts.visible = !!f && !(u.fixture && u.style === "sheen");
      if (f) for (const m of u.mat) { m.color.set(toHex(f.c)); m.opacity = m.userData.base * (0.15 + 0.85 * f.br); }
      u.br = f ? 0.15 + 0.85 * f.br : 0; if (u.pm && f) u.pm.color.set(toHex(f.c)); if (u.vm && f) u.vm.color.set(toHex(f.c));
      if (u.body) u.body.assign(f ? toHex(f.c) : 0, u.br);
    }
    this._poleVision();

    for (const p of this._gates) {
      const x = this._stat(p.ent);
      p.goal = x && ["open", "opening", "on"].includes(x.state) ? 1 : 0;
      if (this._first || this._withoutMotion()) { p.k = p.goal; this._setGate(p); }
    }

    const tr = this._stat(E.car_place), place = this._stat(E.car_choice);
    const atHome = !tr || tr.state === "home";
    const inGarage = !!place && place.state === E.car_garage_value;
    this._carU.visible = atHome && !inGarage;
    this._carG.visible = atHome && inGarage;

    for (const o of this._opening) {
      o.goal = this._on(o.ent) ? 1 : 0;
      if (this._first || this._withoutMotion()) { o.k = o.goal; this._setOpening(o); }
    }

    const lock = this._lock = frontLock(this);
    if (this._readMat) this._readMat.color.copy(lock && lock.open && lock.door === E.read_object ? new THREE.Color(0xe0605a) : this._readMat.userData.baseColor);

    this._updateChips();
    if (this._selected) this._renderPanel();
    if (this._doorShown) this._doorShown();
    this._label();
    this._drawNow();
  }

  _floorColor() {
    if (!this._floor) return;
    if (this._ultraChoice) this._ultraChoice();
    const own = [], night = this._night || 0, map = this._lightShadow !== false && this._ljk && this._displayMode > 0.5;
    for (const g of this._floor) {
      const s = g.room.strength || 0;
      const selected = g.group && this._selected === g.group.id, hov = g.group && this._hover === g.group.id;
      let c = 0x000000, i = 0, dim = 1;
      const ex = this._floorExtra && g.group && this._floorExtra[g.group.id];
      if (ex && ex.over) { c = ex.c; i = ex.i; }
      else if (s > 0 && this._gaOn) { c = g.room.colour; i = 0.35 + 0.4 * s; }
      else if (s > 0) { c = g.room.floorColor; i = map ? (0.12 + 0.1 * s) * (this._night || 0) + (0.6 + 0.35 * s) * (1 - (this._night || 0)) : 0.6 + 0.35 * s; dim = 1 - 0.6 * (1 - (this._night || 0)); c = shareOf(g.m, c, this._night || 0, map); }
      else if (ex) { c = ex.c; i = ex.i * (ex.soft ? 1 - 0.8 * (this._night || 0) : 1); }   // soft: the picture is lifted at night, and the same mark would turn a dark room white
      const over = !!(ex && ex.over); own.push({ g, light: g.room.floorColor, i: s > 0 && !over && !this._gaOn ? i : 0, dim, plain: !!(hov || over || this._gaOn || this._lookIs) });
      if ((selected || hov) && !(selected && this._lookIs?.pick && !(ex && ex.over))) {   // Focus has a line round the chosen room, and its floor as the lamps light it
        const lift = selected ? 0.1 : 0.28;   // the line round it (RoomLine in room-pick.js) says that it is chosen: its floor is as the lamps light it
        c = ex && ex.over && ex.i > 0 ? new THREE.Color(ex.c).lerp(new THREE.Color(0xffffff), lift * 0.6)
          : s > 0 ? new THREE.Color(c).lerp(new THREE.Color(0xffffff), lift) : new THREE.Color(0x8fc0ff);
        i = Math.max(i, selected ? 0.1 : 0.4);
      }
      if (this._scen5 && !this._gaOn && !(ex && ex.over)) [c, i, dim] = this._scen5.focus(g, !!this._selected, selected, hov, c, i, dim, s > 0);
      g.m.emissive.set(c); g.m.emissiveIntensity = i;
      if (g.m.userData.baseColor) g.m.color.copy(g.m.userData.baseColor).multiplyScalar(dim);
    }
    if (this._selected && !this._roomLine) import("./fn/room-pick.js").then((m) => { this._roomLine ||= new m.RoomLine(this); this._drawNow(); }, () => {});
    this._flow?.update(own, this._scen5 && !this._gaOn ? this._scen5.focusGrad(!!this._selected) : 0, night, map);
    if (this._scen5) this._scen5.focusWalls();
  }

  _floorAssign(source, mapData) {
    const K = this._floorSources || (this._floorSources = {});
    if (mapData && Object.keys(mapData).length) K[source] = mapData; else delete K[source];
    const PRIO = ["atHome", "climate", "energy"], out = {};
    for (const k of Object.keys(K).sort((a, b) => PRIO.indexOf(a) - PRIO.indexOf(b))) Object.assign(out, K[k]);
    this._floorExtra = Object.keys(out).length ? out : null;
    if (this._scen) { this._floorColor(); this._drawNow(); }
  }

  _label() {
    if (!this._canvas) return;
    const nameLabel = [];
    for (const r of this._room || []) {
      if (!(r.strength > 0)) continue;
      const n = r.nameLabel.replace(/\s*\(.*\)\s*/, "").trim();
      if (!nameLabel.includes(n)) nameLabel.push(n);
    }
    if ((this._data || {}).drawn) {
      const H = this._hass || {}, E = H.entities || {}, D = H.devices || {};
      for (const [id, s] of Object.entries(H.states || {})) {
        const e = id.startsWith("light.") && s.state === "on" && E[id]; if (!e) continue;
        const rid = (this._data.regions || {})[e.area_id || (D[e.device_id] || {}).area_id], r = (this._room || []).find((q) => q.id === rid);
        const n = r && r.nameLabel.replace(/\s*\(.*\)\s*/, "").trim(); if (n && !nameLabel.includes(n)) nameLabel.push(n);
      }
    }
    const t = [], u = (s, v) => t.push(tr(this._hass, s, v));
    u("The house in 3D.");
    const rooms = this._view2d && this._plan2d?.signs?.names;
    if (rooms?.length) t.push(tr(this._hass, "Rooms in the house") + ": " + rooms.join(", ") + ".");
    u(nameLabel.length ? "Rooms with lights on: {a}." : "No rooms have lights on.", { a: nameLabel.join(", ") });
    u(this._elev != null && this._elev < -2 ? "It is night." : this._elev != null && this._elev < 6 ? "It is dusk or dawn." : "It is day.");
    if (this._snow_on) u(this._isLgh() ? "Snow outside." : "Snow on the ground.");
    const unlocked = lockText(this, this._lock || null); if (unlocked) t.push(unlocked);
    const openUp = [];
    for (const p of this._gates || []) if (p.goal) openUp.push(p.ent.endsWith("_1") ? "left garage door" : "right garage door");
    if (openUp.length) u("Open: {a}.", { a: openUp.map((o) => tr(this._hass, o)).join(", ") });
    u(this._isLgh() ? (this._displayMode === 1 ? "The walls are lowered." : "The walls are up.") : this._displayMode === 1 ? "Showing indoors, the roof is lifted." : "Showing outdoors.");
    if (this._plantOn && this._plantMesh) u("Plants shown: {n} in the garden.", { n: this._plantMesh.size });
    this._canvas.setAttribute("aria-label", t.join(" "));
  }

  _buildChips() {
    const d = this._data;
    this._chipsEl.innerHTML = "";
    this._chips = {};
    for (const g of d.roomGroups) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.dataset.g = g.id; b.setAttribute("aria-pressed", "false");
      b.innerHTML = `<span class="prick" aria-hidden="true"></span><span class="nm">${esc(g.nameLabel)}</span><span class="dolt"></span>`;
      b.addEventListener("click", () => this._chooseGroup(g.id, true));
      this._chipsEl.appendChild(b);
      this._chips[g.id] = b;
    }
    this._profileApply();
  }

  _updateChips() {
    for (const g of this._data.roomGroups) {
      const b = this._chips && this._chips[g.id];
      if (!b) continue;
      const turnOn = (this._strengthGroup[g.id] || 0) > 0;
      b.classList.toggle("tand", turnOn);
      b.setAttribute("aria-pressed", String(this._selected === g.id));
      const mu = this._musicIGroup(g.id);
      b.querySelector(".dolt").textContent = ` ${say(turnOn ? "lit" : "off (light)")}` + (mu ? ` · ♪ ${say("music")}` : "");
    }
    if (this._common) { this._common.readAsk(); this._common.update(); }
    if (this._controlPanel) this._controlPanel.update();
    if (this._statusRow) this._statusRow.update();
  }

  _groupData(id) { return this._data.roomGroups.find((g) => g.id === id); }

  _pickUp(e) {
    if (!this._scen) return null;
    this._beam(e);
    const hit = this._ray.intersectObjects(this._pickGoal.filter((m) => m.visible && m.parent && m.parent.visible !== false), false).filter((x) => !this._throughWall(x));
    return hit.length ? hit[0] : null;
  }

  _pickUpEntity(e, choice = {}) {
    if (!this._scen || !this._data) return null;
    const d = this._data, tr = this._pickUp(e);

    if (!choice.light && tr && d.clickable && d.clickable[tr.object.name]) return d.clickable[tr.object.name];
    if (!choice.light && tr && (tr.object.parent === this._carU || tr.object.parent === this._carG) && d.entityList?.car_place) return d.entityList.car_place;   // the car of the house file: its parts have no names
    const r = this._canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const known = [], row2 = (choice.radius || 24) ** 2, max = choice.max || Infinity;
    const lower = (L) => (L && this._wallFollow ? this._wallFollow.drop(L.nameLabel) : 0);   // it is tapped where it is seen
    const tryOut = (x, y, z, ent) => {
      if (choice.light && !String(ent).startsWith("light.")) return;
      const v = new THREE.Vector3(x, y, z); if (v.distanceTo(this._cam.position) > max) return;
      const p = v.clone().project(this._cam);
      if (p.z > 1 || p.z < -1) return;
      const sx = (p.x + 1) / 2 * r.width, sy = (1 - p.y) / 2 * r.height, dd = (sx - px) ** 2 + (sy - py) ** 2;
      if (dd < row2) known.push({ dd, v, ent });
    };
    for (const u of this._outdoor || []) {
      const o = u.pts.position.clone(); o.y += lower(u.item);
      if (choice.notSling && (u.pts.isPoints ? u.pts.geometry.attributes.position.count : u.pts.children.length) > 3) continue;
      if (u.pts.isPoints) {
        const a = u.pts.geometry.attributes.position.array;
        for (let i = 0; i < a.length; i += 3) tryOut(a[i] + o.x, a[i + 1] + o.y, a[i + 2] + o.z, u.ent[0]);
      } else for (const c of u.pts.children) tryOut(c.position.x + o.x, c.position.y + o.y, c.position.z + o.z, u.ent[0]);
    }
    this._lampInit();
    for (const [ent, L] of [...this._lampM, ...this._lampFm, ...((!choice.light && this._thingFm) || [])]) {
      const m0 = L.meshes[0], arm = (L.arm || [])[0];
      if (arm && arm.m.visible) tryOut(arm.c.x + arm.m.position.x - arm.x0, arm.c.y + arm.m.position.y - arm.y0 + lower(L), arm.c.z + arm.m.position.z - arm.z0, ent);   // the fixture itself, also when its light falls elsewhere
      if (choice.light && L.outdoor) continue;
      if (!m0 || !m0.visible || (m0.parent && m0.parent.visible === false)) continue;
      tryOut(L.c0.x + m0.position.x, L.c0.y + m0.position.y + lower(L), L.c0.z + m0.position.z, ent);
    }

    known.sort((x, y) => x.dd - y.dd);
    const isVisible = this._pickGoal.filter((m) => m.visible && m.parent && m.parent.visible !== false);
    const wall = choice.light ? new Set((d.groups && d.groups.wall) || []) : null, test = {};
    for (const k of known) {
      if (choice.light && (test[k.ent] = (test[k.ent] || 0) + 1) > 3) continue;
      const [h, lengthM] = this._towards(k.v, isVisible);
      if (!h || h.distance > lengthM - (wall && wall.has(h.object.name) && !h.object.name.startsWith("armatur_") ? 0.05 : 0.35) || d.hooks.lampObject[h.object.name] === k.ent) return (this._lampM.get(k.ent) || {}).base || k.ent;
    }
    if (!tr || tr.distance > max) return null;
    for (const [ent, L] of this._lampM) if (L.arm && L.arm.some((a) => a.m === tr.object)) return L.base || ent;
    return d.hooks.lampObject[tr.object.name] || null;
  }

  /** What the eye meets on its way to a point, and how far away the point is. While the floors are apart fn/floors-apart.js answers. */
  _towards(p, goal) {
    const from = this._cam.position, dir = p.clone().sub(from), lengthM = dir.length();
    this._ray.set(from, dir.normalize());
    return [this._ray.intersectObjects(goal, false)[0], lengthM];
  }

  _group(hit) {
    if (!hit) return null;
    const nm = hit.object.name;
    const room = this._room.find((r) => r.floor === nm || r.windowPane.includes(nm));
    if (room && this._roomGroup[room.id]) return this._roomGroup[room.id].id;
    const p = hit.point, own = this._room.some((r) => r.storey) && this._roomAt(p.x, p.z, p.y);   // rooms on several floors lie over each other
    if (own && this._roomGroup[own.id]) return this._roomGroup[own.id].id;
    for (const r of this._room) {
      const [x1, z1, x2, z2] = r.box, m = 0.12;
      if (p.x > x1 - m && p.x < x2 + m && p.z > z1 - m && p.z < z2 + m && this._roomGroup[r.id]) return this._roomGroup[r.id].id;
    }
    return null;
  }

  _holdEnt(e) {
    if (this._pressHook || this._entChoosing || this._entMove || this._lampMove || this._plantMove || this._zbMove || this._gaOn) return null;
    if (this._pickUpPlant(e) || this._pickUpZb(e) || (this._networkLayer && this._networkLayer.pickUp(e)) || (this._robotLayer && this._robotLayer.pickUp(e))) return null;
    return this._pickUpEnt(e) || pickSign(this, e) || (this._pickUpAlways(e) ? null : this._pickUpEntity(e) || "");
  }

  _hold(e) {
    const en = this._holdEnt(e); if (en === null) return false;
    if (en) { this._menu.openUp(en); return true; }
    if (this._statusRow && this._statusRow.active && this._mode.modeKey === "planera") return false;
    const g = this._group(this._pickUp(e)); if (!g) return false;
    this._chooseGroup(g, false);
    setTimeout(() => { const b = this._statusRow && this._statusRow.roomSheet() && this._sheet.el.querySelector("[data-key=alla]"); if (b) b.focus({ preventScroll: true }); }, 120);
    return true;
  }

  _pressOn(e) {
    if (this._moveAll && this._pressHook && this._panel && !this._panel.hidden && (this._lampSelected || this._plantSelected || this._zbSelected || this._entSelected || this._networkPanel)) this._closePanel(false);
    if (this._pressHook && this._pressHook(e)) return;
    if (this._entChoosing) {
      const tr = this._pickUp(e), n = tr && (this._isItems(tr.object.name) ? tr.object.name : this._itemsAtPoint(tr.point));
      if (n && this._isItems(n)) { const id = this._entChoosing; this._entChoosing = null; this._entConnect(id, n); }
      else { this._message("No item there. Tap a door, a window or an object – Esc cancels."); clearTimeout(this._entWithT); this._entWithT = setTimeout(() => this._message(""), 3500); }
      return;
    }
    if (this._choosePlot()) return;
    const vx = this._pickUpPlant(e);
    if (vx) return this._showPlant(vx);
    const zb = this._pickUpZb(e);
    if (zb) return this._showZb(zb);
    const nt = this._networkLayer && this._networkLayer.pickUp(e);
    if (nt) return this._networkLayer.show(nt);
    const ro = this._robotLayer && this._robotLayer.pickUp(e);
    if (ro) return this._robotLayer.show(ro);
    const ka = this._cctvLayer && this._cctvLayer.pickUp(e);
    if (ka) return this._cctvLayer.show(ka);
    const en = this._pickUpEnt(e);
    if (en) return this._entMove ? this._showEnt(en) : this._control.press(en);
    const sign = pickSign(this, e);
    if (sign) return this._control.press(sign);
    const al = this._pickUpAlways(e);
    if (al) return this._showAlways(al);
    const ent = this._pickUpEntity(e), first = ent && this._roomBefore(ent);
    if (first) return this._chooseGroup(first, true);
    if (ent) return this._control.press(ent);
    const tr = this._pickUp(e), tm = tr && /^trad_(\d+)_/.exec(tr.object.name);
    if (tm) return this._showTree(Number(tm[1]));
    const g = this._group(this._pickUp(e));
    if (g) this._chooseGroup(g, true);
    else if (this._selected || this._thingOpen()) this._closePanel(false);
  }

  /** Is the card of a thing open, and nothing being moved or placed? To turn or zoom never closes it, so a robot can be followed. */
  _thingOpen() { return !!this._panel && !this._panel.hidden && !this._moveAll && !this._entMove && !this._entChoosing && !this._pressHook; }

  /** The room to choose when a lamp in it is tapped from afar, or null when the lamp is the button (fn/room-at.js). */
  _roomBefore(ent) {
    const g = String(ent).startsWith("light.") && this._data.roomGroups.find((q) => q.light.includes(ent)); if (!g || g.id === this._selected) return null;
    const r = this._canvas.getBoundingClientRect(), v = new THREE.Vector3();
    return roomFirst(this._room.filter((x) => g.room.includes(x.id)), (x, y, z) => { v.set(x, y, z).project(this._cam); return [(v.x + 1) / 2 * r.width, (1 - v.y) / 2 * r.height]; }) ? g.id : null;
  }

  _chooseGroup(id, fly) {
    const g = this._groupData(id);
    if (!g) return;
    if (this._fn && this._fn.profile() === "barn" && !this._fn.kidGroups().includes(g)) return this._interlockMedd();
    const L = this._statusRow;
    if (L && L.active && this._mode.modeKey !== "styr") { this._mode.swap("styr").then((ok) => { if (ok) this._chooseGroup(id, fly); }, (e) => console.error("sg-hus-3d: mode switch", e)); return; }
    if (this._thingOpen()) this._closePanel(false);   // one thing at a time: the card of a robot or a plant gives way to the room
    if (L) L.noteChoice(id);
    this._selected = id; this._lampWord = null;
    if (fly) this._flyGroup(g);
    this._floorColor();
    this._updateChips();
    this._renderPanel(true);
    this._drawNow();
  }

  /** Turns the house to the rooms of a group, without choosing them. */
  _flyGroup(g) {
    if (this._displayMode !== 1) this._assignDisplayMode(1, !this._withoutMotion());
    const first = this._room.find((r) => g.room.includes(r.id)), up = this._storeys?.toRoom?.(first) || 0;   // a room upstairs is seen on its own floor
    let x1 = 1e9, z1 = 1e9, x2 = -1e9, z2 = -1e9;
    for (const r of this._room) if (g.room.includes(r.id)) { x1 = Math.min(x1, r.box[0]); z1 = Math.min(z1, r.box[1]); x2 = Math.max(x2, r.box[2]); z2 = Math.max(z2, r.box[3]); }
    const goal = new THREE.Vector3((x1 + x2) / 2, 0.4 + up, (z1 + z2) / 2);
    if (this._inPicture) this._inPicture(goal, 0.4 + ((first || {}).y || 0));   // floors apart: where the room is seen (fn/floors-apart.js)
    const dist = Math.max(17, Math.max(x2 - x1, z2 - z1) * 2.8);
    const direction = this._cam.position.clone().sub(this._controls.target).normalize();
    direction.y = Math.max(direction.y, 0.72); direction.normalize();
    this._fly(goal, goal.clone().addScaledVector(direction, dist));
  }

  _flyTo(x, z, dist, y) {
    const goal = new THREE.Vector3(x, 0.4, z); if (this._inPicture) this._inPicture(goal, y);
    const r = this._cam.position.clone().sub(this._controls.target).normalize();
    r.y = Math.max(r.y, 0.55); r.normalize();
    this._fly(goal, goal.clone().addScaledVector(r, dist));
  }

  _centerOn(e) {
    this._beam(e);
    const p = new THREE.Vector3();
    const here = this._pickUp(e);
    if (here) p.copy(here.point);
    else if (!this._ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -((this._plantG0) || 0)), p)) return;
    const room = this._roomAt(p.x, p.z, p.y), up = Math.max(0, (room && room.storey && room.y) || 0);
    p.y = Math.max(0, Math.min(p.y, up + 3)); if (this._inPicture) this._inPicture(p);
    if (!this._returnToView) this._returnToView = { t: this._controls.target.clone(), p: this._cam.position.clone() };
    this._fly(p, this._cam.position.clone().add(p.clone().sub(this._controls.target)));
    this._showReturnTo(true);
    const sr = this.shadowRoot.querySelector(".nav-sr");
    if (sr) sr.textContent = say("The view now turns around {a}. Go back with the Back button or Backspace.", { a: room && room.nameLabel ? room.nameLabel : say("the point you chose") });
  }
  _showReturnTo(turnedOn) { const b = this.shadowRoot && this.shadowRoot.querySelector(".tbk"); if (b) b.hidden = !turnedOn; }

  _throughWall(x) { const g = this._fn && this._fn.activeOnes.get("throughWall"); return !!(g && g.gone && g.gone(x)); }
  _returnToClear() { this._returnToView = null; this._whenLatest = null; this._showReturnTo(false); }
  _returnTo() {
    const v = this._returnToView; if (!v) return;
    this._returnToClear();
    this._fly(v.t, v.p);
    this._canvas.focus();
  }
  _zoomTo(f) {
    if (f > 1 && this._areaGate?.onward()) return;
    const c = this._controls, off = this._cam.position.clone().sub(c.target);
    off.setLength(clamp(off.length() * f, c.minDistance, c.maxDistance));
    this._cctv = null; this._cam.position.copy(c.target).add(off); c.update(); this._drawNow();
  }

  _closePanel(focus) {
    queueMicrotask(() => this._multiSync());
    this._networkPanel = false; if (this._networkLayer) this._networkLayer.closed(); if (this._robotLayer) this._robotLayer.closed();
    this._selected = null; this._plantSelected = null; this._zbSelected = null; this._lampSelected = null; this._entSelected = null;
    this._entChoosing = null; this._highlight("selected", null);
    this._panel.hidden = true;
    if (this._statusRow && this._statusRow.roomSheet()) this._sheet.close({ silent: true });
    this._floorColor();
    this._updateChips();
    if (focus) focusBack(this._panelFrom, this._canvas);
    this._panelFrom = null;
    this._drawNow();
  }

  _name(e) {
    const sp = /^(.+)#(\d+)$/.exec(e), L = sp && this._lampM && this._lampM.get(e);
    if (L && L.follow) return this._name(L.base);
    if (sp) return say(L && L.spot ? "{a}, spot {n} of {m}" : "{a}, spot {n}", { a: this._name(sp[1]), n: sp[2], m: L && L.spot && L.spot.n });
    const x = this._stat(e);
    return nameOnce((x && x.attributes && x.attributes.friendly_name) || e.split(".")[1].replace(/_/g, " "));
  }

  _renderPanel(focusOn) { if (this._statusRow) this._statusRow.show(focusOn); }

  _panelClick(e) {
    if (this._longPressed) { this._longPressed = false; if (e.detail) return; }
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    const act = b.dataset.act, ent = b.dataset.e;
    if (act === "close") this._closePanel(true);
    else if (act === "vflytt") this._plantStep(b.dataset.d);
    else if (act === "zflytt") this._zbStep(b.dataset.d);
    else if (act === "znat") { if (this._zbNetwork) this._zbNetwork.panelClick(b); }
    else if (act === "network") { if (this._networkLayer) this._networkLayer.panelClick(b); }
    else if (act === "robot") { if (this._robotLayer) this._robotLayer.panelClick(b); }
    else if (act === "hide") this._hiddenClick(b);
    else if (act === "vbort") this._plantAway(b.dataset.id, b.dataset.namn);
    else if (act === "lflytt") this._lampStep(b.dataset.d);
    else if (act === "lfolj") this._lampTracking((m) => m.click(this, b));
    else if (act === "lreset") this._lampReset();
    else if (act === "lrikt") this._lampAimDirStep(b.dataset.d);
    else if (act === "lljus") this._lampLightStep(b.dataset.d);
    else if (act === "llage") this._lampAssignMode(b.dataset.l);
    else if (act === "lhojd") this._lampAssignHeight();
    else if (act === "lmfam" || act === "lmlangd") this._lampModCurrent(b);
    else if (act === "eflytt") this._entStep(b.dataset.d);
    else if (act === "ereset") this._entReset();
    else if (act === "elage") this._entAssignMode(b.dataset.l);
    else if (act === "ehojd") this._entAssignHeight();
    else if (act === "enasta") this._entNext();
    else if (act === "evalj") { this._entChoosing = this._entSelected; this._message("Tap the item the sensor is mounted on (Esc cancels)."); }
    else if (act === "elossa") this._entConnect(this._entSelected, null);
    else if (act === "nspara") this._nameSave(this._panel.querySelector("#nnamn").value);
    else if (act === "nater") this._nameSave("");
    else if (act === "toggle") this._control.toggle(ent);
    else if (act === "info") this._moreInfo(ent);
    else if (act === "menu") this._menu.openUp(ent);
    else if (act === "alla") {
      const g = this._groupData(this._selected);
      this._control.assign(g.light, !g.light.some((e2) => this._on(e2)), { nameLabel: g.nameLabel, undo: true });
    }
  }

  isAdmin() { const h = this._hassLive || this._hass; return !!(h && h.user && h.user.is_admin); }

  houseName() { return String((this._config && this._config.nameLabel) || (this._data && this._data.nameLabel) || "The house"); }
  fileName(part) { const s = this.houseName().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); return (s || "huset") + "-" + part; }
  _plantUrl() { return (this._config && this._config.plants_url) || PLANT_URL; }
  profileAllows(ent) { return !this._fn || this._fn.isAllowed(ent); }
  _childMode() { return !!this._fn && this._fn.profile() === "barn"; }
  _sitterMode() { return !!this._fn && this._fn.profile() === "barnvakt"; }
  /** True for a control that would only answer that it is blocked: such a control is not drawn on a child's or a babysitter's screen. */
  _hides(ent) { return (this._childMode() || this._sitterMode()) && !this.profileAllows(ent); }
  _interlockMedd() {
    this._message(this._fn && this._fn.only() ? "This screen only shows the house. It controls nothing." : this._fn && this._fn.profile() === "barn" ? "An adult controls this. You can turn the lights on and off in your room." : "Locks, cameras and gates are not controlled in babysitter mode.");
    clearTimeout(this._entWithT); this._entWithT = setTimeout(() => this._message(""), 3500);
  }
  _call(dom, service, entity_id, extra) {
    return this._control.service(dom, service, entity_id, extra);
  }

  _moreInfo(entityId) {
    if ((this._fn && this._fn.only()) || !this.profileAllows(entityId)) return this._interlockMedd();
    const time = this._control.timeTravel();
    if (this._hass && (this._hass.demo || time)) {
      if (this._entMesh && this._entMesh.has(entityId)) return this._showEnt(entityId);
      const g = this._data && this._data.roomGroups.find((q) => q.light.includes(entityId));
      if (g && this._selected !== g.id) return this._chooseGroup(g.id, true);
      if (time) { this._control.blocked(entityId); return; }
      // Home Assistant does not know the things of an example home: the card tells how they are itself, also before anybody has asked for the symbols of the devices.
      if (!this._entBuilt && !this._entBuilding && this._scen) return void this._entBuild().then(() => { this._entDrawSymbols(); if (this._entMesh?.has(entityId)) this._showEnt(entityId); else this._askHA(entityId); }).catch((e) => { this._error("the devices of the example", e); this._askHA(entityId); });
    }
    this._askHA(entityId);
  }
  _askHA(entityId) { this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true })); }

  _longPressStart(e) {
    this._longPressed = false;
    const kn = e.target.closest("button"); if (kn && !kn.classList.contains("sg-brytare")) return;
    const rad = e.target.closest(".lamp");
    if (!rad) return;
    clearTimeout(this._ltTimer);
    this._ltTimer = setTimeout(() => { this._longPressed = true; this._menu.openUp(rad.dataset.e); }, LONG_PRESS_MS);
  }
  _longPressStop() { clearTimeout(this._ltTimer); }

  async _plants(turnedOn, silent) {
    this._plantOn = turnedOn;
    try { localStorage.setItem(PLANT_LS, turnedOn ? "1" : "0"); } catch (e) {}
    const b = this.shadowRoot && this.shadowRoot.querySelector(".vxk");
    if (b) { b.setAttribute("aria-pressed", String(turnedOn)); b.setAttribute("aria-busy", "false"); }
    const fb = this.shadowRoot && this.shadowRoot.querySelector(".vxf");
    if (fb) fb.hidden = !(turnedOn && this.isAdmin());
    if (!turnedOn) {
      this._plantStopFollow();
      if (this._plantStrings?.needsRegistry && this._plantFil) {
        this._alwaysReg = { fil: this._plantFil, plants: this._plantFil.plants }; this._alwaysPos = this._plantPos;
        this._followPlantPositions();
      }
      this._plantMoveMode(false);
      if (this._plantGroup) this._plantGroup.visible = false;
      this._alwaysUpdate(); this._staticsBuild();
      if (this._plantSelected) this._closePanel(false);
      this._label(); this._drawNow();
      return;
    }
    if (!this._scen) return;
    if (!this._hass) {
      if (b) b.setAttribute("aria-busy", "true");
      for (let i = 0; i < 40 && !this._hass && this._plantOn === turnedOn && this._scen; i++) await new Promise((r) => setTimeout(r, 250));
      if (!this._plantOn || !this._scen) { if (b) b.setAttribute("aria-busy", "false"); return; }
    }
    if (b) b.setAttribute("aria-busy", "true");
    let data, pos = {};
    try {
      this._D = this._D || await import(PLANT_MODULE);
      this._plantTags = this._plantTags || (await import("./fn/plant-names.js" + new URL(import.meta.url).search)).nameTags;
      const r = await this._D.load(this._hass, this._plantUrl());
      data = { ...(r.fil || {}), plants: r.plants }; pos = r.pos; this._plantKalla = { kalla: r.kalla, fel: r.regFel }; await fetchTrees(r.plants);
    } catch (e) {
      if (b) b.setAttribute("aria-busy", "false");
      if (!silent) this._message("Could not read the plant list.");
      setTimeout(() => this._message(""), 3000);
      return;
    }
    if (b) b.setAttribute("aria-busy", "false");
    if (!this._scen || !this._plantOn) return;
    this._plantFil = data; this._plantPos = pos;
    if (this._plantKalla && this._plantKalla.kalla === "fil") {
      this._message(say("These are example plants. Your own plants could not be read from Home Assistant.") + (this._plantKalla.fel ? " (" + this._plantKalla.fel + ")" : ""));
      setTimeout(() => this._message(""), 9000);
    }
    if (this._plantGroup) this._plantGroup.visible = true;
    this._buildPlants(data, pos);
    this._label(); this._drawNow();
    this._plantFollow();
  }

  _plantFollow() {
    if (this._plantOf || !this._D) return;
    let panelAbout = false;
    const aboutBuild = (task) => {
      panelAbout = panelAbout || !!task;
      clearTimeout(this._plantAboutT);
      this._plantAboutT = setTimeout(async () => {
        await fetchTrees(this._plantFil && this._plantFil.plants);
        if (!this._plantOn || !this._scen) return;
        if (this._plantDrag) return aboutBuild();
        this._buildPlants(this._plantFil, this._plantPos);
        if (this._plantSelected) { if (!this._plantData[this._plantSelected]) this._closePanel(false); else if (panelAbout) this._showPlant(this._plantSelected); }
        panelAbout = false;
        this._label(); this._drawNow();
      }, 250);
    };
    let firstR = true, firstP = true;
    this._plantOf = [
      this._D.follow(this._hass, this._D.KEY_PLANTS, (v) => { if (firstR) { firstR = false; return; } this._plantFil = { ...this._plantFil, plants: this._D.itemList(v, this._plantFil) }; this._plantAll = null; aboutBuild(true); }),
      this._D.follow(this._hass, this._D.KEY_POS, (v) => { if (firstP) { firstP = false; return; } this._plantPos = this._D.clearPos(v); aboutBuild(); }),
    ];
  }

  _plantStopFollow() { (this._plantOf || []).forEach((f) => f()); this._plantOf = null; clearTimeout(this._plantAboutT); }

  _buildPlants(data, pos) {
    if (this._plantGroup) {
      this._scen.remove(this._plantGroup);
      this._plantGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    const g0 = (this._data.mark && this._data.mark.level) || 0;
    const group = new THREE.Group(); group.name = "plants";
    this._plantData = {}; this._plantMesh = new Map(); this._plantPick = [];
    this._plantFixed = data.mow_fixed || []; this._plantG0 = g0;

    const iModelRef = new Set((this._data.tree || []).map((t) => t.plantItem).filter(Boolean));
    const cache = this._plantCache || (this._plantCache = {});
    const now = this._seasonDate();
    for (const v of data.plants) {
      const p = v.id in pos ? pos[v.id] : v.guess;
      if (!p) continue;
      const [x, z] = p;
      let part = plantModelRef(THREE, this._plantSized(v), { isIt: now.getFullYear(), month: this._plantMonth(now), snow: !!this._snow_on, cache });
      if (iModelRef.has(v.id)) { const here = part.children[part.children.length - 1]; part = new THREE.Group(); part.add(here); }
      part.position.set(x, groundUnder(this._data, x, z, footOf(THREE, this._data, part)), z);
      part.traverse((o) => { if (o.isMesh) { o.castShadow = this._level.shadows && o.material.opacity !== 0; this._plantPick.push(o); } });
      group.add(part);
      this._plantData[v.id] = v; this._plantMesh.set(v.id, part);
    }
    this._regMat(cache);
    this._plantGroup = group;
    this._scen.add(group);
    if (this._plantTags) this._plantTags(this);
    this._turnApply();
    this._alwaysUpdate();
    this._plantStrings?.rebuild();
    this._apply();
  }

  _buildTvMusic() {
    const d = this._data;
    this._tvPart = (d.tv || []).map((t) => {
      const meshes = t.obj.flatMap((n) => this._meshPerName[n] || []);
      if (!meshes.length) return null;
      const mat = new THREE.MeshBasicMaterial({ color: 0x1a1c22 });
      for (const m of meshes) m.material = mat;
      return { t, mat, turnedOn: false };
    }).filter(Boolean);
    const cv = document.createElement("canvas"); cv.width = cv.height = 128;
    const cx = cv.getContext("2d");
    const cs = getComputedStyle(this), tok = (n) => cs.getPropertyValue(n).trim();
    cx.fillStyle = tok("--sg-bild-list"); cx.beginPath(); cx.arc(64, 64, 58, 0, 7); cx.fill();
    cx.lineWidth = 6; cx.strokeStyle = tok("--sg-bild-punkt"); cx.stroke();
    cx.fillStyle = tok("--sg-bild-punkt"); cx.font = "bold 78px system-ui, sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText("♪", 64, 70);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; this._textures.push(tex);
    this._musicPart = (d.music || []).map((m) => {
      const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
      const sp = new THREE.Sprite(mat); sp.scale.set(1.1, 1.1, 1); sp.position.set(m.x, (m.id === "outdoor" ? groundAt(d, m.x, m.z) : 0) + m.h, m.z); sp.renderOrder = 30; sp.visible = false; sp.onBeforeRender = (r, s, cam) => { nearSign(sp, cam); };
      this._scen.add(sp);
      return { m, sp, turnedOn: false };
    });
    this._tvMusic();
  }

  _tvMusic() {
    if (!this._tvPart && !this._musicPart) return;
    const running = (e) => { const x = this._stat(e); return !!x && ["on", "playing", "paused", "buffering"].includes(x.state); };
    let modified = false;
    for (const t of this._tvPart || []) {
      const turnedOn = this._control ? this._control.tvRunning(t.t) : t.t.player.some(running);
      if (turnedOn !== t.turnedOn) { t.turnedOn = turnedOn; t.mat.color.set(turnedOn ? 0xcfe4ff : 0x1a1c22); modified = true; }
    }
    for (const m of this._musicPart || []) {
      const turnedOn = m.m.player.some((e) => { const x = this._stat(e); return !!x && x.state === "playing"; });
      if (turnedOn !== m.turnedOn) { m.turnedOn = turnedOn; m.sp.visible = turnedOn; modified = true; }
    }
    if (modified) { this._updateChips(); this._drawNow(); }
  }

  _musicIGroup(id) { return (this._musicPart || []).some((m) => m.turnedOn && m.m.group === id); }

  _plantSized(v) {   // the height in the plant list wins, the house file fills in when it is empty
    const a = this._data.always && this._data.always[v.id];
    return a && a.height && !v.heightCm ? { ...v, heightCm: Math.round(a.height * 100) } : v;
  }

  async _alwaysStart(forStrings = false) {
    const scene = this._scen;
    try {
      const localPlants = forStrings || this._plantStrings?.needsRegistry || (!this._data.exampleHouse && !this._demohus());
      if (localPlants) this._D = this._D || await import(PLANT_MODULE);
      const r = localPlants ? await this._D.loadOwn(this._hass, this._plantUrl(), !!(this._config && this._config.plants_url)) : { plants: [] };
      await fetchTrees([...(r.plants || []), ...Object.values(this._data.always || {}), ...(this._data.beds || []).flatMap((b) => (b.plants || []).map((q) => q.v))]);
      if (scene !== this._scen) return;
      this._alwaysReg = { fil: r.fil || {}, plants: r.plants }; this._alwaysPos = r.pos || {};
    } catch (e) { if (scene !== this._scen) return; this._alwaysReg = { fil: {}, plants: [] }; this._alwaysPos = {};
      // Home Assistant may not be ready when a tablet starts: try again a few times
      const n = this._alwaysTry = (this._alwaysTry || 0) + 1;
      if (n <= 3) { clearTimeout(this._alwaysRetryT); this._alwaysRetryT = setTimeout(() => { if (scene === this._scen) this._alwaysStart(forStrings); }, [3000, 10000, 30000][n - 1]); }
    }
    if (!this._scen) return;
    this._alwaysBuildModels();
    this._alwaysUpdate();
    this._staticsBuild();
    this._drawNow();
    this._followPlantPositions();
  }

  _followPlantPositions() {
    this._earlierOf ||= this._D?.follow?.(this._hass, MONTHS_KEY, (v) => {   // somebody has moved the care advice by hand: the picture goes with it
      const own = v?.earlier || 0; if (own === (this._plantEarlier || 0)) return;
      this._plantEarlier = own; this._assignSeason(this._season);
    });
    if (!this._alwaysOf && this._D && this._D.follow) {
      this._alwaysOf = this._D.follow(this._hass, this._D.KEY_POS, (v) => {
        this._alwaysPos = this._D.clearPos(v);
        if (!this._plantOn) this._plantPos = this._alwaysPos;
        this._alwaysUpdate();
        if (!this._plantOn) this._staticsBuild();
        this._drawNow();
      });
    }
  }

  _alwaysBuildModels() {
    if (!this._data.always) return;
    if (this._alwaysGroup) { this._scen.remove(this._alwaysGroup); this._alwaysGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    const group = new THREE.Group(); group.name = "always";
    this._alwaysMesh = {}; this._alwaysPick = [];
    const now = this._seasonDate(), cache = this._plantCache || (this._plantCache = {});
    for (const id of Object.keys(this._data.always)) {
      const a = this._data.always[id];
      const v = this._alwaysReg.plants.find((q) => q.id === id) || { id, type: a.type, category: a.type === "shrub" ? "Shrub" : "Tree", nameLabel: a.nameLabel };
      const part = plantModelRef(THREE, this._plantSized(v), { isIt: now.getFullYear(), month: this._plantMonth(now), snow: !!this._snow_on, cache });
      part.traverse((o) => { if (o.isMesh) { o.castShadow = this._level.shadows && o.material.opacity !== 0; o.userData.always = id; this._alwaysPick.push(o); } });
      group.add(part); this._alwaysMesh[id] = part;
    }
    this._regMat(cache);
    this._alwaysGroup = group; this._scen.add(group);
    this._turnApply();
    this._apply();
  }

  _alwaysMode(id, x0, z0) {
    const a = this._data.always && this._data.always[id], v = this._alwaysReg && this._alwaysReg.plants.find((q) => q.id === id);
    const m = this._plantOn && this._plantMesh && this._plantMesh.get(id);
    if (m) return [m.position.x, m.position.z];
    const pos = this._plantOn && this._plantPos ? this._plantPos : this._alwaysPos || {};
    return pos[id] || (v && v.guess) || (a ? [a.x0, a.z0] : [x0, z0]);
  }

  _alwaysUpdate() {
    if (!this._data) return;
    if (this._lfL) queueMicrotask(() => this._lfL.stand(this));
    const move = {}, hill = slopes(this._data);
    if (hill) for (const part of this._plantMesh ? this._plantMesh.values() : []) { const p = part.position; p.y = groundUnder(this._data, p.x, p.z, footOf(THREE, this._data, part)); }   // moved along the ground
    if (this._alwaysGroup) this._alwaysGroup.visible = !this._plantOn;
    if (this._statics) this._statics.visible = !this._plantOn;
    for (const id of Object.keys(this._data.always || {})) {
      const [x, z] = move[id] = this._alwaysMode(id), part = this._alwaysMesh && this._alwaysMesh[id];
      if (part) part.position.set(x, groundUnder(this._data, x, z, footOf(THREE, this._data, part)), z);
    }
    const mp = this._meshPerName || {};
    if (!this._treeMs || this._treeMs.mp !== mp) {
      this._treeMs = { mp, n: {} };
      for (const t of this._data.tree || []) if (t.plantItem) this._treeMs.n[t.n] = Object.entries(mp).filter(([nameLabel]) => nameLabel.startsWith(`trad_${t.n}_`) || (t.including || []).includes(nameLabel)).flatMap(([, l]) => l);
    }
    for (const t of this._data.tree || []) {
      if (!t.plantItem) continue;
      const [x, z] = move[t.plantItem] = this._alwaysMode(t.plantItem, t.x, t.z);
      for (const m of this._treeMs.n[t.n] || []) { m.position.set(x - t.x, hill ? footRise(this._data, x, z) - footRise(this._data, t.x, t.z) : 0, z - t.z); m.updateMatrix(); }
      const f = this._scen && this._scen.getObjectByName(`trad_${t.n}_grp`);
      if (f) f.position.set(x, footRise(this._data, x, z), z);
    }
    this._plantStrings?.move();
    for (const u of this._outdoor || []) if (u.follow && move[u.follow]) u.pts.position.set(move[u.follow][0] - u.d0[0], hill ? groundRise(this._data, ...move[u.follow]) - groundRise(this._data, ...u.d0) : 0, move[u.follow][1] - u.d0[1]);
  }

  _pickUpAlways(e) {
    if (!this._alwaysGroup || !this._alwaysGroup.visible || !this._alwaysPick || !this._alwaysPick.length) return null;
    this._beam(e);
    const t = this._ray.intersectObjects(this._alwaysPick, false);
    if (!t.length) return null;
    const house = this._pickUp(e);
    if (house && house.distance < t[0].distance - 0.05 && !/^(?:mark_|ground_plot)/.test(house.object.name)) return null;
    return t[0].object.userData.always;
  }

  async _showAlways(id) {
    const a = this._data.always[id];
    try { const r = await this._D.load(this._hass, this._plantUrl()); this._alwaysReg = { fil: r.fil || {}, plants: r.plants }; } catch (e) { this._error("the plants", e); }
    const v = this._alwaysReg.plants.find((q) => q.id === id) || null;
    this._selected = null; this._plantSelected = null; this._zbSelected = null; this._lampSelected = null;
    this._floorColor(); this._updateChips();
    const rad = (k, d) => (d ? `<dt>${k}</dt><dd>${esc(d)}</dd>` : "");
    const nameLabel = v ? [v.type, v.nameLabel].filter(Boolean).join(" ") : a.nameLabel;
    this._panel.setAttribute("aria-label", nameLabel);
    this._panel.innerHTML = `${phHtml(esc(nameLabel))}
      <div class="vx"><dl>${v ? rad("Category", v.category) + rad("Latin", v.latin) + rad("Location", v.place) + rad("Good to know", v.goodToKnow) + rad("Planted", v.planted) : rad("The plant list", "Not found")}
      ${rad("Move", VXF)}</dl></div>
      ${this._lampRows(a.lamps || [])}`;
    this._plantStrings?.panel(this._panel, "plant:" + id);
    this._panel.hidden = false;
    this._panel.querySelector(".x").focus({ preventScroll: true });
    this._drawNow();
  }

  _pickUpPlant(e) {
    if (!this._plantOn || !this._plantPick || !this._plantPick.length || !this._cam) return null;
    this._beam(e);
    const t = this._ray.intersectObjects(this._plantPick, false);
    if (!t.length) return null;

    const house = this._pickUp(e);
    if (house && house.distance < t[0].distance - 0.05 && !/^(?:mark_|ground_plot)/.test(house.object.name)) return null;
    return t[0].object.userData.plantItem;
  }

  _showPlant(id) {
    const v = this._plantData && this._plantData[id];
    if (!v) return;
    this._selected = null; this._plantSelected = id;
    this._floorColor(); this._updateChips();
    const rad = (t, d) => (d ? `<dt>${t}</dt><dd>${esc(d)}</dd>` : "");
    const nameLabel = [v.type, v.nameLabel].filter(Boolean).join(" ") || v.id;
    this._panel.setAttribute("aria-label", nameLabel);
    this._panel.innerHTML = `${phHtml(esc(nameLabel))}
      ${this._plantMove ? this._finHtml("plantItem", id, "Move the plant", 'data-act="vflytt"', "Drag the plant along the ground, or use the arrows and the measurements. If dropped near one of the lawn mower's rings, it snaps to it.") : ""}
      <div class="vx"><dl>${rad("Category", v.category)}${rad("Latin", v.latin)}${rad("Location", v.place)}${rad("Good to know", v.goodToKnow)}${rad("Other", v.other)}${rad("Planted", v.planted)}</dl></div>
      <div data-watering></div>${this._plantAwayButton(id, nameLabel)}`;
    const slot = this._panel.querySelector("[data-watering]");
    import("./fn/indoor-plant.js").then(m => {
      if (slot && slot === this._panel?.querySelector("[data-watering]")) m.gardenWater(this, this._panel, v);
    }).catch(() => {});
    this._plantStrings?.panel(this._panel, "plant:" + id);
    this._panel.hidden = false;
    this._panel.querySelector(".x").focus({ preventScroll: true });
    this._drawNow();
  }

  _plantMoveMode(turnedOn) {
    if (turnedOn && this._mode) this._mode.opens("placera-vaxter");
    this._plantMove = !!turnedOn;
    const fb = this.shadowRoot && this.shadowRoot.querySelector(".vxf");
    if (fb) { fb.setAttribute("aria-pressed", String(this._plantMove)); fb.textContent = this._plantMove ? "Done with the plants" : "Move plants"; }
    if (this._canvas) this._canvas.style.cursor = "";
    if (this._plantSelected) this._showPlant(this._plantSelected);
    else if (turnedOn) this._message("Tap a plant and drag it, or use the arrows in the panel.");
    if (turnedOn) setTimeout(() => this._message(""), 3500);
  }

  _groundPoint(e, height) {
    this._beam(e);
    if (height == null && slopes(this._data)) return rayToGround(THREE, this._ray.ray, this._data);
    const p = new THREE.Vector3();
    const y = height == null ? (this._plantG0 || 0) : height;
    return this._ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), p) ? p : null;
  }

  _plantFixedOnes(x, z) {
    let bestOf = null, d = 0.6;
    for (const q of this._plantFixed || []) { const e = Math.hypot(q[0] - x, q[1] - z); if (e < d) { d = e; bestOf = q; } }
    return bestOf;
  }

  _fixedShow(f) {
    if (!f) { if (this._fixedRing && this._fixedRing.visible) { this._fixedRing.visible = false; this._message(""); this._drawNow(); } return; }
    if (!this._fixedRing) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 6, 40), new THREE.MeshBasicMaterial({ color: 0xefe4d0, depthTest: false, transparent: true, toneMapped: false }));
      m.rotation.x = Math.PI / 2; m.renderOrder = 31; m.name = "markering"; this._fixedRing = m;
    }
    if (this._fixedRing.parent !== this._scen) this._scen.add(this._fixedRing);
    if (!this._fixedRing.visible || this._fixedRing.userData.f !== f) this._message("Snaps to the no-go area. Hold Alt to release freely.");
    this._fixedRing.userData.f = f; this._fixedRing.visible = true;
    this._fixedRing.position.set(f[0], (this._plantG0 || 0) + groundRise(this._data, f[0], f[1]) + 0.06, f[1]);
  }

  _plantListen() {
    const c = this._canvas; this._pointAtInit(c);
    c.addEventListener("pointerdown", (e) => {
      const turnedOn = this._plantDrag; let id = null, type = null;
      if (this._slingE && this._slingPress(e)) return;
      if (this._handDrag || this._multiSets) { e.stopImmediatePropagation(); e.preventDefault(); return; }
      if (turnedOn && turnedOn.pid !== e.pointerId && !e.isPrimary) {
        e.stopImmediatePropagation(); e.preventDefault(); if (!turnedOn.dead) { this._chooseCancel(); if (turnedOn.before && !this._pointAtT) this._pointAtTwo({ id: turnedOn.pid, x: turnedOn.nx == null ? turnedOn.sx : turnedOn.nx, y: turnedOn.fresh == null ? turnedOn.sy : turnedOn.fresh }, { id: e.pointerId, x: e.clientX, y: e.clientY }, turnedOn.before.y || 0); this._plantDrag = { ...turnedOn, moved: false, dead: true, wait: null }; } return;
      }
      if (turnedOn) this._chooseCancel();
      if (this._plantMove && this._plantOn && (id = this._pickUpPlant(e))) type = "plantItem";
      else if (this._zbMove && this._zbOn && (id = this._pickUpZb(e))) type = "zb";
      else if (this._networkLayer && ((this._networkLayer.move && (id = this._networkLayer.pickUp(e))) || (this._networkLayer.test && (id = this._networkLayer.pickUp(e, "test"))))) type = "network";
      else if (this._lampMove && (id = this._pickUpLamp(e))) type = "lamp";
      else if (this._entMove && (id = this._pickUpEnt(e))) type = "ent";
      if (!type) { if (this._multiCell(e)) { e.stopImmediatePropagation(); e.preventDefault(); } return; }
      e.stopImmediatePropagation(); e.preventDefault();
      if (this._moveAll && this._move && this._move.furnitureRelease && !this._move.furnitureRelease()) return;
      if (this._multiPress(e, type, id)) { this._plantDrag = { id, type, pid: e.pointerId, dead: true, before: null }; try { c.setPointerCapture(e.pointerId); } catch (x) {} return; }
      const withPreviously = !!(this._multiOn && this._multiIds() && this._multi.ids.has(id));
      this._message("");
      this._plantDrag = { id, type, pid: e.pointerId, moved: false, sx: e.clientX, sy: e.clientY, before: this._undoPos(type, id), wait: this._saverWait(id), last: this._isLast(type, id) };
      try { c.setPointerCapture(e.pointerId); } catch (x) {}
      if (type === "network") this._networkLayer.show(id); else if (type === "plantItem") this._showPlant(id); else if (type === "lamp") this._showLamp(id); else if (type === "ent") this._showEnt(id); else this._showZb(id);
      this._plantDrag.multi = this._multiBefore(); this._plantDrag.withPreviously = withPreviously; { const d = this._plantDrag; this._pointAtHold(e, () => this._plantDrag === d && !d.running && !d.dead, () => { d.dead = true; d.wait(); }); }
    }, { capture: true });
    c.addEventListener("pointermove", (e) => {
      const d = this._plantDrag;
      if (!d) { if (e.pointerType === "mouse" && !e.buttons) { let t = null; const h = (this._plantMove && this._plantOn && (t = "plantItem") && this._pickUpPlant(e)) || (this._zbMove && this._zbOn && (t = "zb") && this._pickUpZb(e)) || (this._lampMove && (t = "lamp") && this._pickUpLamp(e)) || (this._entMove && (t = "ent") && this._pickUpEnt(e));
          if (this._plantMove || this._zbMove || this._lampMove || this._entMove) { const g = h ? "grab" : ""; if (c.style.cursor !== g) c.style.cursor = g; this._moveHover(t, h || null); } else if (this._moveHov) this._moveHover(); } return; }
      if (this._moveHov) this._moveHover();
      e.stopImmediatePropagation();
      if (d.pid === e.pointerId) { d.nx = e.clientX; d.fresh = e.clientY; }
      if (d.dead || d.pid !== e.pointerId || !this._chooseWasTouched(d, e)) return;
      if (d.last) { d.dead = true; d.wait(); this._readStop(d.type, d.id); return; }
      if (d.type === "network") {
        const p = this._groundPoint(e, this._networkLayer.height(d.id));
        if (p) { this._networkLayer.pull(d.id, p); this._finShow("network", d.id); d.moved = true; if (d.multi) this._multiPull(d); c.style.cursor = "grabbing"; this._drawNow(); }
        return;
      }
      if (d.type === "lamp") {
        const L = this._lampM.get(d.id), p = L && this._groundPoint(e, L.mark ? L.mark.position.y : L.c0.y);
        if (p && L.outdoor && !L.simple) {
          if (!d.grip) { const q = this._groundPoint({ clientX: d.sx, clientY: d.sy }, L.mark.position.y) || p, o = L.meshes[0].position; d.grip = [q.x - L.c0.x - o.x, q.z - L.c0.z - o.z]; }
          p.x -= d.grip[0]; p.z -= d.grip[1];
        }
        if (p) { this._lampAssign(d.id, p.x, p.z); this._finShow("lamp", d.id); d.moved = true; if (d.multi) this._multiPull(d); c.style.cursor = "grabbing"; this._drawNow(); }
        return;
      }
      const part = d.type === "zb" ? this._zbMesh.get(d.id) : d.type === "ent" ? this._entMesh.get(d.id) : this._plantMesh.get(d.id), h = (d.type === "zb" || d.type === "ent") && part ? part.userData.y : null, p = this._groundPoint(e, h);
      if (!p || !part) return;
      if (!d.grip) { const q = this._groundPoint({ clientX: d.sx, clientY: d.sy }, h) || p; d.grip = [q.x - part.position.x, q.z - part.position.z]; }
      p.x -= d.grip[0]; p.z -= d.grip[1];
      if (d.type === "plantItem") { const f = this._snapNow(e) && !d.multi && this._plantFixedOnes(p.x, p.z); if (f) { p.x = f[0]; p.z = f[1]; } d.stuck = !!f; this._fixedShow(f || null); }
      part.position.x = p.x; part.position.z = p.z; this._finShow(d.type, d.id); d.moved = true; if (d.multi) this._multiPull(d); c.style.cursor = "grabbing";
      if (d.type === "plantItem") this._alwaysUpdate();
      this._drawNow();
    }, { capture: true });
    const end = (e) => {
      const d = this._plantDrag;
      if (!d) return;
      e.stopImmediatePropagation(); if (d.pid !== e.pointerId) return;
      this._fixedShow(null);
      if (d.dead) { this._plantDrag = null; return; }
      if (e.type === "pointercancel") return this._chooseCancel();
      if (d.multi && d.moved) { this._plantDrag = null; c.style.cursor = ""; d.wait(); if (this._finEl) this._finEl.hidden = true; this._multiSave(d.multi, "Moved"); return; }
      if (d.withPreviously) { this._plantDrag = null; d.wait(); return this._multiToggle(d.type, d.id); }
      this._plantDrag = null; c.style.cursor = ""; d.wait(d.moved ? [d.type, d.type + "turn"].filter((x) => x !== "lampvrid") : []);
      if (d.moved && d.type === "lamp" && !d.multi) { this._finShow("lamp", d.id); this._lampLetGo(d, { clientX: e.clientX, clientY: e.clientY, altKey: e.altKey }); return; }
      if (d.moved && !(d.type === "ent" && (this._entMesh.get(d.id) || { userData: {} }).userData.place === "linked")) this._undoNote(d.type, d.id, d.before);
      if (d.moved) this._finShow(d.type, d.id);
      if (d.moved) { if (d.type === "network") this._networkLayer.save(d.id); else if (d.type === "ent") this._entSave(d.id, this._snapNow(e)); else if (d.type === "zb") this._zbSave(d.id); else this._plantSave(d.id, d.stuck); }
    };
    c.addEventListener("pointerup", end, { capture: true });
    c.addEventListener("pointercancel", end, { capture: true });
    c.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "+" || e.key === "=" || e.key === "-" || e.key === "−") { e.preventDefault(); this._zoomTo(e.key === "-" || e.key === "−" ? 1.25 : 0.8); }
      else if (e.key === "Backspace" && this._returnToView) { e.preventDefault(); this._returnTo(); }
    });
    c.addEventListener("keydown", (e) => {
      const map = { ArrowUp: "forward", ArrowDown: "rear", ArrowLeft: "left", ArrowRight: "right" };
      if (!map[e.key]) return;
      if (this._zbMove && this._zbSelected) { e.stopImmediatePropagation(); e.preventDefault(); return this._zbStep(map[e.key]); }
      if (this._networkLayer && ((this._networkLayer.move && this._networkLayer.selected && this._networkLayer.selected !== "test") || (this._networkLayer.test && this._networkLayer.selected === "test"))) { e.stopImmediatePropagation(); e.preventDefault(); return this._networkLayer.step(map[e.key]); }
      if (this._lampMove && this._lampSelected) { e.stopImmediatePropagation(); e.preventDefault(); return this._lampStep(map[e.key]); }
      if (this._entMove && this._entSelected) { e.stopImmediatePropagation(); e.preventDefault(); if (e.shiftKey && (e.key === "ArrowLeft" || e.key === "ArrowRight") && (this._multiIds() || this._entCanTurn())) return this._chooseTurn(e.key === "ArrowLeft" ? -15 : 15); return this._entStep(map[e.key]); }
      if (!this._plantMove || !this._plantSelected) return;
      e.stopImmediatePropagation(); e.preventDefault();
      this._plantStep(map[e.key]);
    }, { capture: true });
  }

  /** A lamp that is let go over a plant is put beside it or wound round it (plant-lamp.js). Everywhere else it is saved where it is. */
  async _lampLetGo(d, e) {
    if (await this._lampTracking((m) => m.drop(this, d.id, d.before, e))) return;
    this._undoNote("lamp", d.id, d.before); await this._lampSave(d.id);
  }

  _direction(direction) {
    const f = this._controls.target.clone().sub(this._cam.position); f.y = 0;
    if (f.lengthSq() < 1e-6) f.set(0, 0, -1);
    f.normalize();
    const h = new THREE.Vector3(-f.z, 0, f.x);
    return { forward: f, rear: f.clone().negate(), right: h, left: h.clone().negate() }[direction];
  }

  _plantStep(direction) {
    const id = this._plantSelected, part = this._plantMesh && this._plantMesh.get(id);
    if (!part) return;
    this._undoStep("plantItem", id);
    part.position.addScaledVector(this._finAimDir(direction), this._finStep()); this._finShow("plantItem", this._plantSelected);
    this._alwaysUpdate(); this._drawNow();
    this._saverLater("plantItem", id, () => this._plantSave(id, false));
  }

  async _plantSave(id, fixed) {
    const part = this._plantMesh.get(id);
    if (!part || !this._hass) return;
    const f = fixed && this._plantFixedOnes(part.position.x, part.position.z);
    if (f) { part.position.x = f[0]; part.position.z = f[1]; this._drawNow(); }
    const r2 = (x) => Math.round(x * 100) / 100;
    let txt;
    try {
      this._plantPos = await this._plantWritePos(id, [r2(part.position.x), r2(part.position.z)]);
      txt = f ? "Saved – attached to one of the mower's no-go areas." : "Saved.";
    } catch (e) { txt = "Could not save. Try again."; }
    this._alwaysUpdate(); this._drawNow();
    if (txt.startsWith("Saved") && this._lfL) { for (const e of this._lfL.stand(this, id)) this._lampSave(e); this._lfL.itemsSaved(this, id); }
    const p = this._panel.querySelector(".sam");
    if (p) p.textContent = txt; else { this._message(txt); setTimeout(() => this._message(""), 2500); }
    return txt.startsWith("Saved");
  }

  _lampRows(ents) {
    return ents.filter((e) => this._stat(e) && !this._hides(e)).map((e) => {
      const turnedOn = this._on(e), n = esc(this._name(e));
      return `<div class="lamp sg-rad" data-e="${e}"><span class="namn sg-namn">${n}</span>
        <button type="button" class="${turnedOn ? "pa" : ""}" data-act="toggle" data-e="${e}" data-key="t-${e}" aria-pressed="${turnedOn}" aria-label="${n}, ${say(turnedOn ? "on (light)" : "off (light)")}">${say(turnedOn ? "On (light)" : "Off (light)")}</button>
        <button type="button" class="info" data-act="info" data-e="${e}" data-key="i-${e}" aria-label="${say("More information about {a}", { a: n })}">⋯</button></div>`;
    }).join("");
  }

  async _showTree(n) {
    const t = (this._data.tree || []).find((x) => x.n === n);
    if (!t) return;
    let v = null;
    if (t.plantItem) {
      if (!this._plantAll) {
        try { this._D = this._D || await import(PLANT_MODULE); this._plantAll = (await this._D.load(this._hass, this._plantUrl())).plants; } catch (e) { this._plantAll = []; }
      }
      v = this._plantAll.find((x) => x.id === t.plantItem) || null;
    }
    this._selected = null; this._plantSelected = null; this._zbSelected = null; this._lampSelected = null;
    this._floorColor(); this._updateChips();
    const rad = (k, d) => (d ? `<dt>${k}</dt><dd>${esc(d)}</dd>` : "");
    await this._nameRead();

    const same = (this._data.tree || []).filter((x) => x.nameLabel === t.nameLabel);
    const keyName = "trad:" + t.nameLabel + (same.length > 1 ? "#" + (same.indexOf(t) + 1) : "");
    const ownOne = NAME[keyName], std = v ? [v.type, v.nameLabel].filter(Boolean).join(" ") : t.nameLabel, nameLabel = ownOne || std;
    const admin = this.isAdmin();
    this._nameGoal = { keyName, backShow: () => this._showTree(n), std };
    this._panel.setAttribute("aria-label", nameLabel);
    this._panel.innerHTML = `${phHtml(esc(nameLabel))}
      <div class="vx"><dl>${v ? rad("Category", v.category) + rad("Latin", v.latin) + rad("Location", v.place) + rad("Good to know", v.goodToKnow) + rad("Planted", v.planted)
          + rad("Move", VXF)
        : rad("Height in the model", `${number(t.height, 1)} m`)}${ownOne ? rad("Name in the model", t.nameLabel) : ""}</dl></div>
      ${this._lampRows(t.lamps || [])}${admin ? this._nameCell(nameLabel, !!ownOne) : ""}`;
    this._plantStrings?.panel(this._panel, treeKey(t));
    this._panel.hidden = false;
    this._panel.querySelector(".x").focus({ preventScroll: true });
    this._drawNow();
  }

  /* y = height in metres. Without it: the floor of the thing in the hand, the floor chosen beside the picture, or the lowest. */
  _roomAt(x, z, y, hangs) { return roomAt(this._data.room, x, z, { y, storey: storeyNow(this), hangs }); }

  _seasonalApply() {
    if (!this._data || !this._meshPerName) return;
    const s = this._data.seasonal || {};
    const winter = mowRest(this._hass, this._config.mowSeason, this._data, this._seasonDate());
    let modified = false;
    for (const n of s.mowSeason || []) for (const m of this._meshPerName[n] || []) if (m.visible === winter) { m.visible = !winter; modified = true; }
    if (updateSeasonalObjects(this, seasonMonth(this._seasonDate(this._lookPause == null ? this._sunTime : null)))) modified = true;   // pictures are drawn: each has a date of its own, and the furniture outdoors would come and go between them
    if (modified) this._drawNow();
  }
  _iRoom(x, z, y) { return !!this._roomAt(x, z, y); }
  _starI(x, z, areaId, y) {
    const r = this._roomAt(x, z, y); if (!r) return "";
    const zoneArea = (this._data.regions || {})[areaId], g = this._data.roomGroups.find((q) => q.room.includes(r.id));
    if (zoneArea && (zoneArea === r.id || (g && g.room.includes(zoneArea)))) return "";
    return String(r.nameLabel).replace(/\s*\(.*\)$/, "");
  }

  async _modelRefChoice(base) {
    if (this._demoLoading) await this._demoLoading;
    for (let i = 0; i < 30 && !this._sourceObj && !this._hass; i++) await new Promise((ok) => setTimeout(ok, 100));
    let plan = null;
    try { plan = await readPlan(await this._readOut(PLAN_KEY)); } catch (e) { if (lostContact(e)) throw e; if (this._hass || this._sourceObj) this._error("husritningen", e); }   // tried again later, instead of showing another home than theirs
    this._plan = plan;
    try { await this._nameRead(true); } catch (e) {}
    let d = null;
    const own = base && base.own;
    if (planIsUsed(plan)) {
      try { const c = (this._hass && this._hass.config) || {}; let neighbourhood = null; try { const g = await this._readOut("sg_grannskap"); if ((g?.house ?? "#") === "#" + houseId(await this._source())) neighbourhood = g; } catch (e) {} const areas = (this._hassLive || this._hass || {}).areas; const build = (p) => buildHouseEverything(linkedPlan(p, areas), { lat: c.latitude, lon: c.longitude, neighbourhood }), C = base?.drawing && !houseId(await this._source()) && await import("./fn/house-changes.js"), start = C && C.drawingOf(base);
        if (start) d = C.unchanged(plan, start) ? base : C.withChanges(base, await build(start), await build(plan));   // a house file with its drawing: only what is changed
        else { d = await build(plan); if (own) d.own = own; }
        if (d !== base) d.outdoorAreas = outdoorAreas(plan, areas); }
      catch (e) { this._error("the drawn house", e); this._message("The drawn house could not be built – the model is shown instead."); }
    }
    if (!d && localStorage.sg_hus_id) d = await (await import("./fn/multi-house.js")).plotHouse();
    if (!d && !base && this._withoutHouse && !this._example?.on) {
      const response = await fetch(MODEL_REF_URL.replace("/house.json", "/demo_homes/show-home.json"));
      if (!response.ok) throw new Error("Example house HTTP " + response.status);
      const example = await asNew(await response.json());
      if (this._config.storage !== "local") {   // with lights that can be switched; the drawing tool goes back to the real home
        await (await import("./fn/example-home.js")).begin(this, example);
        return Object.assign(await this._modelRefChoice(null), { exampleHouse: true });
      }
      const p = normPlan(example);
      p.use = true; d = await buildHouseEverything(p, {});
      d.exampleHouse = true;
    }
    return this._fmLayer(d || roomChanges(base, NAME, plan && plan.regions));
  }

  async _fmLayer(d) {
    let v = {}; HOME = d;
    try { v = (await this._readOut(FM_KEY)) || {}; } catch (e) { if (this._hass || this._sourceObj) this._error("the items", e); }
    this._fmStorage = v;
    try { await templates(v); const r = layerOn(d, v); FM_NAME = Object.assign({}, d && d.furnitureName, r.nameLabel, deviceNames(r.d, this._hass)); this._fmHiddenOnes = r.hiddenOnes; this._fmRelocated = r.relocated || {}; return r.d; }
    catch (e) { console.error("sg-hus-3d: the items", e); FM_NAME = {}; this._fmHiddenOnes = new Set(); this._fmRelocated = {}; return d; }
  }

  _roomNameUpd() {
    const d = this._data; if (!d || !d.roomGroups) return;
    if (!d.drawn) roomChanges(d, NAME, this._plan && this._plan.regions);
    for (const r of this._room || []) { const o = d.room.find((q) => q.id === r.id); if (o) r.nameLabel = o.nameLabel; }
    for (const g of d.roomGroups) { const nm = this._chips && this._chips[g.id] && this._chips[g.id].querySelector(".nm"); assign(nm, g.nameLabel); }
  }
  async _buildAbout() {
    stay(this); const warm = canKeep(this); if (warm) hold(this._renderer);
    const box = this._tvDialog; this._tvDialog = null;   // a box that is open stays: it may be the one that says what was done
    this._stop(warm); this._tvDialog = box;
    if (!warm) this._newCanvas();
    await this._start();
  }

  async _nameRead(force) {
    if (!force && this._nameT && performance.now() - this._nameT < 120000) return;
    try { const r = await this._readOut(NAME_KEY); NAME = r || {}; this._nameT = performance.now(); this._roomNameUpd(); } catch (e) { this._error("namnen", e); }
  }
  _nameCell(nameLabel, ownOne) {
    return `<div class="kopp"><label for="nnamn">Rename:</label><input id="nnamn" maxlength="60" value="${esc(nameLabel)}" autocomplete="off" data-key="nn">
      <button type="button" class="alla" data-act="nspara" data-key="ns">Save the name</button>${ownOne ? `<button type="button" class="alla" data-act="nater" data-key="na">Reset the model's name</button>` : ""}
      <p class="sam" role="status" aria-live="polite">${esc(this._nameWith || "")}</p></div>`;
  }
  async _nameSave(nameLabel) {
    const m = this._nameGoal; if (!m || !this._hass) return;
    nameLabel = String(nameLabel || "").trim().slice(0, 60);
    try {
      NAME = await this._others(NAME_KEY, (v) => { if (nameLabel && nameLabel !== m.std) v[m.keyName] = nameLabel; else delete v[m.keyName]; });
      this._nameWith = nameLabel && nameLabel !== m.std ? "Name saved (applies to all screens)." : "The model's name was reset.";
    } catch (e) { this._nameWith = "Could not save the name."; }
    await m.backShow(); this._nameWith = "";
    const f = this._panel.querySelector("#nnamn"); if (f) f.focus({ preventScroll: true });
  }

  _objBox() {
    if (!this._objB) {
      this._objB = new Map();
      for (const o of this._data.object || []) {
        if (!o.n || !o.d) continue;
        const b = new THREE.Box3(), v = new THREE.Vector3();
        for (const part of o.d) for (let j = 0; j < part.p.length; j += 3) b.expandByPoint(v.set(part.p[j] / 100, part.p[j + 1] / 100, part.p[j + 2] / 100));
        if (!b.isEmpty()) this._objB.set(o.n, b);
      }
    }
    return this._objB;
  }
  /** Where it is in the home, also while it is drawn lower with its wall. */
  _itemsBox(n) { return this._wallFollow ? this._wallFollow.still(n, () => this._itemsBoxNow(n)) : this._itemsBoxNow(n); }
  _itemsBoxNow(n) {
    const ms = this._meshPerName[n];
    if (ms && ms.length) { const b = new THREE.Box3(); for (const m of ms) b.union(new THREE.Box3().setFromObject(m)); if (!b.isEmpty()) return b; }
    const b = this._objBox().get(n); return b ? b.clone() : null;
  }
  _mobHide(g, hide) {
    const edited = new Set();
    for (const p of (this._mobPart && this._mobPart[g]) || []) {
      const a = p.mesh.geometry.attributes.position;
      if (hide && !p.saver) { p.saver = a.array.slice(p.s, p.s + p.len); a.array.fill(0, p.s, p.s + p.len); edited.add(a); }
      else if (!hide && p.saver) { a.array.set(p.saver, p.s); p.saver = null; edited.add(a); }
    }
    for (const a of edited) a.needsUpdate = true;
    if (edited.size) this._drawNow();
  }
  _itemsName(n) { const o = !NAME["foremal:" + n] && /^dorr_/.test(n) && frontDoor(this); return itemsName(o && o.sure && o.n === n ? "ytterdorr" : n); }   // a drawn home calls every door dorr_<id>

  _notItems(n) { const m = this._data && this._data.furnishings; return ITEMS_NOT.test(n) && !(m && PLOT_ITEM.test(n) && Object.prototype.hasOwnProperty.call(m, furnitureOf(this._data, n))); }
  _isItems(n) { return !!(n && !this._notItems(n) && (this._meshPerName[n] || this._objBox().has(n))); }
  _itemsAtPoint(p) {
    let bestOf = null, bv = Infinity;
    for (const [n, b] of this._objBox()) {
      if (b.distanceToPoint(p) > 0.15 || this._notItems(n)) continue;
      const s = b.getSize(new THREE.Vector3()), vol = (s.x + 0.01) * (s.y + 0.01) * (s.z + 0.01) + (n.startsWith("fm_") && s.y < 0.05 ? 1e6 : 0);
      if (vol < bv) { bv = vol; bestOf = n; }
    }
    return bestOf;
  }
  _clickableItems(n) {
    if (!n || !this._data) return false;
    if (this._data.clickable && this._data.clickable[n]) return true;
    return !!(this._entConn && Object.values(this._entConn).includes(n));
  }
  _plotItem(n) { const d = this._data, g = d && d.furnitureName ? furnitureOf(d, n) : null; return g && Object.prototype.hasOwnProperty.call(d.furnitureName, g) ? g : null; }
  _thingBox(n) {
    const g = this._plotItem(n); if (!g) return this._itemsBox(n);
    const b = new THREE.Box3(); for (const x of this._data.furnishings[g] || []) { const q = this._itemsBox(x); if (q) b.union(q); } return b.isEmpty() ? this._itemsBox(n) : b;
  }
  _armNetwork(g) {
    const part = new Set(this._data.furnishings && this._data.furnishings[g]), F = new Set([...part].filter((n) => ARM_RE.test(n)).map(armFamily));
    for (const o of F.size ? this._data.object : []) if (ARM_RE.test(o.n) && !part.has(o.n)) F.delete(armFamily(o.n));
    return [...F].flatMap((f) => this._meshPerName[f] || []);
  }
  _itemsMiddle(n) {
    const c = (this._itemsC ||= new Map());
    if (!c.has(n)) { const b = this._itemsBox(n); c.set(n, b ? b.getCenter(new THREE.Vector3()) : null); }
    return c.get(n);
  }
  _itemsNear(p, count = 25) {
    const out = [];
    for (const n of new Set([...Object.keys(this._meshPerName), ...this._objBox().keys()])) {
      if (!this._isItems(n)) continue;
      const m = this._itemsMiddle(n); if (!m) continue;
      out.push([n, Math.hypot(m.x - p.x, m.z - p.z)]);
    }
    const sett = new Set();
    return out.sort((a, b) => a[1] - b[1]).filter(([n]) => { const g = this._plotItem(n); return !g || (!sett.has(g) && !!sett.add(g)); }).slice(0, count);
  }
  async _entConnRead() {
    try { const r = await this._readOut(ENT_CONN); this._entConn = r || {}; }
    catch (e) { this._entConn = this._entConn || {}; }
  }
  async _entConnect(id, obj) {
    if (!id || !this._hass) return;
    let txt;
    this._saverForget([id]);
    try {
      this._entConn = await this._others(ENT_CONN, (k) => { if (obj) k[id] = obj; else delete k[id]; });
      if (obj) await this._entWrite((pos) => { delete pos[id]; });
      this._undoClear((s) => !(s.type === "ent" && s.id === id)); this._redStd("ent", id);
      txt = obj ? say("Attached to {a}.", { a: itemsName(obj) }) : say("Released. The symbol is back in its automatic position.");
    } catch (e) { console.error("sg-hus-3d: koppling", e); txt = "Could not save. Try again."; }
    this._message("");
    await this._entAbout();
    this._showEnt(id, txt);
    const f = this._panel.querySelector("#ekopp"); if (f) f.focus({ preventScroll: true });
  }

  _highlight(type, n, frame) {
    const M = (this._ground ||= {});
    if (M[type]) {
      this._scen && this._scen.remove(M[type]);
      if (M[type].userData.hose) M[type].userData.hose();
      if (M[type].isBox3Helper || M[type].type === "Box3Helper") { M[type].geometry.dispose(); M[type].material.dispose(); }
      M[type] = null;
    }
    if (frame && frame.isObject3D) { if (this._scen) { this._scen.add(frame); M[type] = frame; } this._drawNow(); return; }
    if (!n && frame && this._scen) n = " ram";
    if (n && this._scen && (frame || (!this._meshPerName[n] && this._objBox().has(n)))) {
      const h = new THREE.Box3Helper(frame || this._objBox().get(n).clone().expandByScalar(0.03), 0xefe4d0);
      h.material.depthTest = false; h.material.transparent = true; h.material.toneMapped = false; h.renderOrder = 30; h.name = "markering";
      this._scen.add(h); M[type] = h;
    } else if (n && this._scen && this._meshPerName[n]) {
      const g = new THREE.Group(); g.name = "markering";
      const km = (this._edgeMat ||= {});
      km[type] ||= new THREE.LineBasicMaterial({ color: type === "selected" ? 0xefe4d0 : 0xa59c8f, depthTest: false, transparent: true, toneMapped: false });
      const edges = (this._edges ||= new WeakMap());
      this._scen.updateMatrixWorld(true);
      for (const m of this._meshPerName[n]) {
        if (!m.geometry || m.isInstancedMesh) continue;
        if (!edges.has(m.geometry)) edges.set(m.geometry, new THREE.EdgesGeometry(m.geometry, 25));
        const l = new THREE.LineSegments(edges.get(m.geometry), km[type]);
        l.matrixAutoUpdate = false; l.matrix.copy(m.matrixWorld); l.renderOrder = 30;
        g.add(l);
      }
      this._scen.add(g); M[type] = g;
    }
    this._drawNow();
  }

  async _exportAll() {
    const b = this.shadowRoot.querySelector(".export");
    if (!this._scen || b.getAttribute("aria-busy") === "true") return;
    b.setAttribute("aria-busy", "true"); b.textContent = "Preparing the 3D file …";
    const e0 = this._e;
    try {
      const { GLTFExporter } = await import("./GLTFExporter.js");
      const weather = this._fn && this._fn.activeOnes.get("weather"); if (weather && weather.idle) weather.idle();
      this._e = 0; this._roofFade?.hold(true); this._applyE(); this._pSam?.apart(); this._scen.updateMatrixWorld(true);   // every part by its own name in the file
      const out = new THREE.Scene(); out.name = this.houseName();
      const visible = (o) => { for (let x = o; x; x = x.parent) if (!x.visible || x.name === "zigbee" || x.name === "deviceList" || x.name === "markering" || EXPORT_NOT.has(x.name) || x === this._cam) return false; return true; };
      this._scen.traverse((m) => {
        if (!m.isMesh || m.isSprite || !visible(m) || !m.geometry || !m.geometry.attributes.position) return;
        const mat = Array.isArray(m.material) ? m.material[0] : m.material;
        if (!mat || mat.blending === THREE.AdditiveBlending || mat.colorWrite === false || mat.isShaderMaterial) return;
        const k = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, m.material, m.count) : new THREE.Mesh(m.geometry, m.material);
        if (m.isInstancedMesh) { k.instanceMatrix = m.instanceMatrix; if (m.instanceColor) k.instanceColor = m.instanceColor; }
        m.matrixWorld.decompose(k.position, k.quaternion, k.scale); k.name = m.name || "part";
        out.add(k);
      });

      if (this._hass && !this._entConn) await this._entConnRead();
      const ank = this._entAnchor(), sensors = [], st = (this._hass && this._hass.states) || {};
      const groundMat = new THREE.MeshStandardMaterial({ color: 0xefe4d0 }), groundGeo = new THREE.SphereGeometry(0.05, 12, 8);
      for (const [ent, c] of Object.entries(ank)) {
        const nameLabel = (st[ent] && st[ent].attributes && st[ent].attributes.friendly_name) || ent;
        const rad = { entity_id: ent, nameLabel, items: c.obj, items_name: itemsName(c.obj), tied: !!(this._entConn && this._entConn[ent] === c.obj), modeKey: [c.x, c.y, c.z].map((v) => Math.round(v * 100) / 100) };
        sensors.push(rad);
        const mk = new THREE.Mesh(groundGeo, groundMat); mk.name = "sensor_" + ent.replace(/[^a-z0-9_]/gi, "_"); mk.position.copy(c); mk.userData = rad; out.add(mk);
        for (const k of out.children) if (k.name === c.obj) (k.userData.sensors ||= []).push(ent);
      }
      out.userData = { sg_sensorer: sensors };
      const data = await new GLTFExporter().parseAsync(out, { binary: true, onlyVisible: true, maxTextureSize: 2048 });
      const url = URL.createObjectURL(new Blob([data], { type: "model/gltf-binary" }));
      const a = document.createElement("a"); a.href = url; a.download = this.fileName(`3d-${new Date().toISOString().slice(0, 10)}.glb`);
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
      this._message(say("The 3D file is ready ({n} parts, {m} MB).", { n: out.children.length, m: (data.byteLength / 1e6).toLocaleString(globalThis.sgLoc || "en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }));
    } catch (x) {
      console.error("sg-hus-3d: export", x);
      this._message("Could not create the 3D file. Try again in a browser on a computer.");
    } finally {
      this._pSam?.together(); this._e = e0; this._roofFade?.hold(false); this._applyE(); this._drawNow();
      b.setAttribute("aria-busy", "false"); b.textContent = "Download the 3D model (.glb)";
      clearTimeout(this._entWithT); this._entWithT = setTimeout(() => this._message(""), 4000);
    }
  }

  async _twin(action, button) {
    if (!this._scen) return;
    let m;
    try { m = await tryAgain("twin", (x) => import(TWIN_MODULE + x), { alive: () => !!this._scen, say: () => this._message("Could not load the twin feature. Trying again by itself.") }); this._message(""); }
    catch (e) { console.error("sg-hus-3d: twin.js", e); this._message("Could not load the twin feature. Try again."); setTimeout(() => this._message(""), 4000); return; }
    return m[action](this, button);
  }
  _twinHelp() { return { itemsStd: (n) => { const e = NAME["foremal:" + n]; if (e) delete NAME["foremal:" + n]; const s = itemsName(n); if (e) NAME["foremal:" + n] = e; return s; }, ENT_HEIGHT, esc }; }
  async _twinRebuild() {
    this._itemsC = null;
    await this._nameRead(true);
    await this._entConnRead();
    if (this._hass) { this._lampLast = false; await this._lampRead(); }
    if (this._entBuilt) {
      await this._entAbout();
    }
    if (this._zbOn) await this._zigbee(true);
    if (this._plantOn && this._D && this._plantFil) {
      try { const r = await this._D.load(this._hass, this._plantUrl()); this._plantPos = r.pos; this._buildPlants(this._plantFil, this._plantPos); } catch (e) { this._error("the plants' positions", e); }
    }
    if (this._selected || this._entSelected || this._zbSelected || this._plantSelected || this._lampSelected) this._closePanel(false);
    this._updateChips(); this._drawNow();
  }

  // Some browsers remember a file that could not be fetched for as long as the page is open: "#1" is the same file asked for anew.
  async _fnFetch(n) { const m = await import(FN_MODULE + (n ? "#" + n : "")); await m.savedReady(); return m; }
  _fnAgain() { clearTimeout(this._fnT); if (this._scen && !this._fnLib) return this._fnStart().catch((e) => console.error("sg-hus-3d: functions.js", e)); }
  _wakeUp() { if (this._touch6) this._touch6.wakeUp().catch((e) => console.error("sg-hus-3d: motion", e)); }

  /** The house is shown as soon as it looks as it should, and can be turned. The rest of the features come after it. false: everything at once, as for a card that rests, or when the files did not come. */
  async _houseFirst() {
    if (!this._hass || idleMode(this._config) || this._fnTry) return false;
    this._looking = true;   // the rest of the features and the light of the lamps wait
    try { return await this._houseLook(); } finally { this._looking = false; }
  }
  async _houseLook() {
    try { this._fnLib ||= await this._fnFetch(0); if (!this._scen) return false; this._fn ||= new this._fnLib.Features(this); await this._fn.look(); } catch (e) { console.warn("sg-hus-3d: the house first", e); return false; }
    const calm = this._calm; if (!this._scen || !calm) return false;
    const here = () => this._scen && calm === this._calm, covered = () => (this._night || 0) > 0.5 && this.shadowRoot.querySelector(".sglast");
    calm.give(); this._size(); await calm.picture();
    for (let i = 0; i < 25 && here() && covered() && this.getAttribute("data-ljuskarta") === "raknar"; i++) await new Promise((r) => setTimeout(r, 100));   // the lamps are lit in the picture that goes away
    if (here()) await calm.picture(); if (!here()) return false;
    this.dispatchEvent(new CustomEvent("sg-hus-syns")); this._wakeUp();
    return true;
  }

  async _fnStart() {
    if (!this._fnLib) {
      const id = this._startId, n = this._fnTry || 0;
      try { this._fnLib = await this._fnFetch(n); }
      catch (e) {
        if (id !== this._startId || !this._scen) return;
        console.error("sg-hus-3d: functions.js", e); this._message("Could not load the feature choices. Trying again by itself.");
        clearTimeout(this._fnT); this._fnTry = n + 1; this._fnT = setTimeout(() => this._fnAgain(), Math.min(300e3, 15e3 * 2 ** n)); return;
      }
      if (n) { this._fnTry = 0; this._message(""); }
    }
    if (!this._scen) return;
    if (!this._fn) this._fn = new this._fnLib.Features(this);
    if (this._hass && !this._fnRetrieved) { this._fnRetrieved = true; await this._fn.retrieve(); } else await this._fn.apply();
    clearInterval(this._fnTimer);
    this._fnTimer = setInterval(() => { if (this._hass && this._visible !== false) this._fn.retrieve(); this._seasonalApply(); }, 120000);
  }

  _fnChanged() {
    const p = this._fn && this._fn.profile(), fresh = p !== this._fnProfLater; this._fnProfLater = p;
    this._profileApply();
    this._setting.changed(fresh);
    this._drawNow();
    this._tellFound();
  }

  // A new home, an administrator, and a real Home Assistant: tell once what was found there (fn/found-row.js).
  _tellFound() {
    const F = this._fn, h = this._hass; if (this._foundAsked || !F || !F.sys || F.profile() !== "alla" || !this.isAdmin() || !h || !h.callWS || h.mqtt || this._config.dataSource || !this._data || this._data.exampleHouse) return;
    this._foundAsked = true; import("./fn/found-row.js").then((m) => m.start(this)).catch((e) => console.warn("sg-hus-3d: found-row.js", e));
  }

  _profileApply() {
    const F = this._fn, s = this.shadowRoot; if (!F || !s) return;
    const p = F.profile(), limit = p !== "alla";
    this.dataset.profil = p; this.dataset.skarm = F.type();
    if (limit && this._mode && this._mode.modeKey !== "styr") this._mode.swap("styr").catch(() => {});
    const c = this._controls, lv = F.read_("angle");
    if (c && (lv ? c.enableRotate : this._angleLast)) { this._angleLast = lv; c.enableRotate = !lv; c.mouseButtons.LEFT = THREE.MOUSE.PAN; }
    arrange(this, OV_ORDER);
    const k = s.querySelector(".fnk"), hide = limit && !F.admin;
    if (k) { if (hide && (this._fnOpen || s.activeElement === k)) { this._setting.close(true); this._canvas.focus(); } k.hidden = hide; }
    const room = p === "barn" ? F.kidGroups().map((g) => g.id) : null;
    for (const [id, b] of Object.entries(this._chips || {})) b.hidden = !!(room && !room.includes(id));
    if (this._statusRow) { this._statusRow.profile(); this._statusRow.limit(); }
    if (this._layerPanel) this._layerPanel.sync();
    if (this._searchPanel) this._searchPanel.sync();
  }

  get _fnOpen() { return !!(this._setting && this._setting.open); }

  _fpsDecision() {
    if (!this._fpsGuard) return;
    if (this._q === "low") {
      const slow = lookTooSlow(this._fpsGuard); if (slow == null) return; this._fpsGuard = null; if (!slow || !this._lookOn) return;
      keepSlowLook(this._lookOn); this._drawNow(); return this._control.receipt(say("The house has its ordinary look: this screen is too slow for the theme."));
    }
    const { to: fresh, guard, fps } = judge(this._q, this._fpsGuard); this._fpsGuard = guard; if (!fresh) return;
    this._autoRoof = fresh; keep("awake", fresh, OF_VERSION);
    console.info(`sg-hus-3d: ${Math.round(fps)} frames/s in ${this._q} – Auto switches to ${fresh}.`);
    this._stop();
    this._newCanvas();
    this._start().then(() => {
      const t = say("Switched to {a} for smoother motion. Change under Settings (the gear) → Screen.", { a: say(QUALITY_NAME[fresh]) });
      if (fresh === "low") return this._control.receipt(t, { undo: () => this._qualitySwap("medium") });   // Undo chooses Medium on this screen, and what is chosen is never lowered
      this._message(t); clearTimeout(this._autoWithT);
      this._autoWithT = setTimeout(() => { if (!this._with.hidden && this._withT === t) this._message(""); }, 8000);
    });
  }

  _ultraError() {
    if (this._noneUltra) return;
    this._noneUltra = true;
    console.warn("sg-hus-3d: Ultra does not work in this browser – switching to High.");
    this._stop();
    this._newCanvas();
    this._start();
  }

  // The screensaver is slow (measured in the still image module): one level down, never below Medium. A level chosen for the screensaver stays.
  _idleStep(test) {
    const fresh = this._idleAuto && idleFree(this._config) && idleStep(this._q);   // the choice is read from the home after the start
    if (test || !fresh) return !!fresh;
    this._idleRoof = fresh; keep("idle", fresh, OF_VERSION);
    setTimeout(() => { if (!this.isConnected) return; this._stop(); this._newCanvas(); idleCover(this); this._start(); }, 0);
    return true;
  }

  async _qualitySwap(v) {
    forget(); this._autoRoof = this._idleRoof = null;
    try { if (v === "auto") localStorage.removeItem(LS_QUALITY); else localStorage.setItem(LS_QUALITY, v); } catch (e) {}
    this._stop();
    this._newCanvas();
    await this._start();
    this._setting.qualityDone(QUALITY_NAME[this._q]);
  }

  _regMat(cache) { for (const [k, m] of Object.entries(cache)) if (!k.startsWith("g_") && !m.userData.reg) { m.userData.reg = true; this._allMat.push(m); } }
  async _entAbout() { for (let i = 0; this._entBuilding && i < 50; i++) await new Promise((ok) => setTimeout(ok, 100)); this._entBuilt = false; await this._entBuild(); await this._entShow(null); }
  _ovRow(id) {
    const ov = this.shadowRoot.querySelector(".oversikt");
    let r = this.shadowRoot.querySelector(`.ovrad[data-fn="${id}"]`);
    if (!r) {
      r = document.createElement("div"); r.className = "ovrad"; r.dataset.fn = id;
      ovAdd(this, r, OV_ORDER);
    }
    ov.hidden = false; r._away = false;
    return r;
  }

  _ovFold(rad, nameLabel, inner) {
    const b = document.createElement("button"); b.type = "button"; b.className = "ovvik";
    inner.id = inner.id || "ovvik-" + rad.dataset.fn; inner.dataset.vikt = ""; b.setAttribute("aria-controls", inner.id);
    rad.insertBefore(b, inner);
    const assign = (o) => { inner.hidden = !o; b.setAttribute("aria-expanded", String(o)); b.textContent = nameLabel; };
    b.addEventListener("click", (e) => { e.stopPropagation(); assign(inner.hidden); });
    assign(false);
    return (o) => { if (o && inner.hidden) { assign(true); ovOpenUp(inner); } };
  }
  _ovTakeAway(id) {
    const ov = this.shadowRoot && this.shadowRoot.querySelector(".oversikt"); if (!ov) return;
    const r = this.shadowRoot.querySelector(`.ovrad[data-fn="${id}"]`); if (r) { r._away = true; r.remove(); }
    ov.hidden = !ov.children.length;
  }

  _entRegion(id) {
    const h = this._hass, e = h && h.entities && h.entities[id], dv = e && e.device_id && h.devices && h.devices[e.device_id];
    return (e && e.area_id) || (dv && dv.area_id) || null;
  }
  _entRoom(id) {
    const d = this._data; if (!d) return null;
    const room = (d.regions || {})[this._entRegion(id)];
    if (room) return room;
    const g = d.roomGroups.find((q) => q.light.includes(id) || q.temp === id);
    return g ? g.room[0] : null;
  }
  _roomMiddle(roomId) {
    const r = (this._room || []).find((q) => q.id === roomId);
    return r && r.box ? new THREE.Vector3((r.box[0] + r.box[2]) / 2, 1.3, (r.box[1] + r.box[3]) / 2) : null;
  }

  _entPoint(id) {
    if (!this._scen) return null;
    const m = this._entMesh && this._entMesh.get(id); if (m) return m.position.clone();
    const port = this._gates && this._gates.find((p) => p.ent === id);
    const a = this._entAnchor(id)[id]; if (a) return a;
    const opening = this._data.openings.find((o) => o.ent === id);
    const obj = (opening && opening.object[0]) || (port && this._data.entityList.garageDoor[id]) || (id === this._data.entityList.read ? this._data.entityList.read_object : null);
    const b = obj && this._itemsBox(obj); if (b) return b.getCenter(new THREE.Vector3());
    const r = this._entRoom(id); return r ? this._roomMiddle(r) : null;
  }

  _darken(turnedOn) {
    if (!this._cam || !this._scen) return;
    if (turnedOn && !this._darkMesh) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0x050812, transparent: true, opacity: 0.62, depthTest: false, depthWrite: false, toneMapped: false }));
      m.position.set(0, 0, -2.6); m.renderOrder = 23; m.frustumCulled = false;
      this._allMat.push(m.material);
      this._cam.add(m); if (!this._cam.parent) this._scen.add(this._cam);
      this._darkMesh = m;
    }
    if (this._darkMesh) this._darkMesh.visible = !!turnedOn;
    this._drawNow();
  }

  _neighbourVision(turnedOn = !!(this._fn && this._fn.active("surroundings"))) {
    for (const [n, l] of Object.entries(this._meshPerName || {})) if (NEIGHBOUR.test(n)) for (const m of l) m.visible = turnedOn;
    this._drawNow && this._scen && this._drawNow();
  }
  // The browser never gave the 3D graphics back (tablets under memory pressure, a page kept in the background): start over instead of a black picture.
  _glGone() {
    if (!this._glIsLost || !this.isConnected) return;
    if (document.hidden) { this._glWait = setTimeout(() => this._glGone(), GL_WAIT_MS); return; }
    this._glIsLost = false; this._stop(); this._glE = "the 3D graphics were lost"; this._lat("gl-error", "glError");
  }

  // Focus and Neon have a look of their own in 3D, always in evening light: what is lit is what they show. A screen that was too slow for a look on Low has the ordinary one, and the pictures of the home say which look they want (_lookPause).
  _sceneLook(want = this._lookPause ?? sceneLookOf(this)) {
    const low = this._q === "low"; if (low && want && this._lookPause == null && slowLook() === want) want = "";
    if (!SCENE_LOOKS.includes(want)) want = ""; if (want === (this._lookOn || "") && (!want || this._lookScen === this._scen)) return;
    this._lookOn = want; this._lookScen = this._scen; if (this._lookIs) { this._lookIs.off(); this._lookIs = null; this._apply(); } if (!want) return;
    import(new URL("./fn/scene-look.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => { if (this._lookOn !== want || !this._scen || this._lookIs) return; this._lookIs = new m.SceneLook(this, want, low && this._lookPause == null); if (low) this._fpsGuard = frameGuard(); this._apply(); this._drawNow(); }).catch(() => {});   // without the file the house is as in Graphite
  }

  _edges() {   // the rooms are told apart in Graphite (room-edges.js); without the file they are as before
    if (this._roomEdges || this._lookOn || this._q === "low") { this._roomEdges?.frame(); return; } this._roomEdges = { frame() {}, off() {} };
    import(new URL("./fn/room-edges.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => { this._roomEdges = new m.RoomEdges(this); this._drawNow(); }).catch(() => {});
  }
  _drawNow() {
    if (!this._scen || this._raf || this._visible === false || this._paused || this._calm?.hold()) return;
    this._raf = requestAnimationFrame((t) => this._frame(t));
  }

  _frame(t) {
    this._raf = 0;
    if (!this._scen || !this._renderer) return;
    this._sceneLook(); this._lookIs?.near(); this._edges();
    const now = performance.now();
    const v = this._fpsGuard;
    if (v && this._touch) { if (!v.drag) v.drag = now; else if (now - v.drag > 250) { v.time += now - this._latest; v.frames++; } } else if (v) v.drag = 0;
    const dt = Math.min(100, now - (this._latest || now));
    this._latest = now;
    let continued = false; this._onWalls();
    if (this._anim) {
      const a = this._anim, k = clamp((now - a.t0) / ANIM_MS, 0, 1);
      this._e = a.from + (a.to - a.from) * k;
      this._applyE();
      if (k >= 1) { this._anim = null; this._e = a.to; this._applyE(); } else continued = true;
    }
    if (this._cctv) {
      const k = clamp((now - this._cctv.t0) / this._cctv.dur, 0, 1), s = this._cctv.ease ? this._cctv.ease(k) : k * k * (3 - 2 * k);
      if (this._cctv.step) this._cctv.step(s);
      else { this._controls.target.lerpVectors(this._cctv.t, this._cctv.mt, s); this._cam.position.lerpVectors(this._cctv.p, this._cctv.mp, s); }
      if (k >= 1) this._cctv = null; else continued = true;
    }
    for (const o of this._opening) {
      if (o.k !== o.goal) {
        const step = dt / 550;
        o.k = o.goal > o.k ? Math.min(o.goal, o.k + step) : Math.max(o.goal, o.k - step);
        this._setOpening(o); continued = true;
      }
    }
    for (const p of this._gates) {
      if (p.k !== p.goal) {
        const step = dt / 900;
        p.k = p.goal > p.k ? Math.min(p.goal, p.k + step) : Math.max(p.goal, p.k - step);
        this._setGate(p); continued = true;
      }
    }
    if (this._lightStep(dt)) continued = true;
    if (this._controls.update()) continued = true;
    if (this._touch) continued = true;
    if (this._entPuls && this._fnShow && this._entGroup && this._entGroup.visible) continued = true;
    this._plan2d?.frame();
    const far = this._cam.position.distanceTo(this._controls.target), nr = this._plan2d?.near(far) ?? clamp(far / 10, this._whenMin || 0.2, 2.5);
    if (Math.abs(nr - this._cam.near) > 0.04 * this._cam.near) { this._cam.near = nr; this._cam.updateProjectionMatrix(); }
    this._zbScale(); this._lampScale(); this._entScale(); if (this._networkLayer) this._networkLayer.scale(); if (this._networkPanelModule) this._networkPanelModule.frame(); this._handSync(); this._multiSync();
    this._hiddenOnesBefore(); this._signRoom.frame();
    if (this._scen5) this._scen5.block();
    this._roomLine?.update();
    this._plantStrings?.frame(now);
    if (t && this._calm?.prepare()) return;   // without a time it is asked for at once: the size has just changed
    if (this._turnSize?.frame(now, !!this._touch && !this._rest, continued, this._sharpPr)) this._size();
    if (this._plan2d?.flat()) this._plan2d.floor.draw(); else if (this._rest?.draws()); else if (this._composer) this._composer.render(); else this._renderer.render(this._scen, this._cam);
    this._calm?.drawn(now);
    if (this._fn) this._fn.instant(now);
    this._meter?.frame(this, now, dt > 0);
    this._lookIs?.measure();
    if (continued) this._drawNow(); else this._latest = 0;
  }
}

for (const part of [zigbee3d, lamps3d, devices3d, hiddenOnes, edit, fineTune, choose, doorHandle, read, several, pointAt, editTips, origin, lampGround, lightString, turn, plantStatics]) {
  part.dependencies({ CSS_escape, esc, itemsName, clamp, lampColor, toHex, roomTempFromHA, plantModule: PLANT_MODULE });
  const p = part.Methods.prototype;
  for (const k of Object.getOwnPropertyNames(p)) {
    if (k === "constructor") continue;
    if (Object.prototype.hasOwnProperty.call(SgHouse3d.prototype, k)) throw new Error(`sg-hus-3d: ${k} exists twice`);
    Object.defineProperty(SgHouse3d.prototype, k, Object.getOwnPropertyDescriptor(p, k));
  }
}

function CSS_escape(s) { return String(s).replace(/["\\]/g, "\\$&"); }

if (!customElements.get("windowlit-card")) customElements.define("windowlit-card", SgHouse3d);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "windowlit-card")) {
  window.customCards.push({ type: "windowlit-card", name: "Windowlit", description: "Miniature of the house with light, day/night, snow and room control." });
}

