// Gemensam placering (GENOMGANG "#26–#28 granskning", arkitektpunkt 1–3). Används av lamporna i steg 1; sensorer, Zigbee och
// enhetssymboler går över i steg 2. Fungerar på alla hus: ytorna hittas ur geometrin (sökning nedåt), inte ur en lista.
//
// Lagringsformat v2 (bakåtkompatibelt, meter):  [x, z]  eller  [x, z, {lage, h, pa, rikt}]
//   [x, z] utan tredje fält = föremålets eget standardläge (det som står → auto, det som hänger → vägg/tak). Äldre läsare som
//   bara tar p[0], p[1] fungerar oförändrat.
//   lage  "auto" står på närmaste översida under (höjden räknas om vid start, så lampan följer möbeln)
//         "golv" | "vagg" | "tak" | "egen" (h bestämmer höjden)
//   h     senast kända mitthöjd över golvet (m). Reserv när ytan försvinner – föremålet faller aldrig tyst till golvet –
//         och det som modell.py/husbilden läser.
//   pa    ytans id (föremålets namn i modellen, t.ex. "mobel_tv_bank") när lage är auto; öppningen när lage är "oppning"
//   rikt  vridning i grader (steg 2)
import * as THREE from "../three.module.min.js";

export const heightError = (panel, v) => { if (Number.isFinite(v) && v >= 0 && v <= 600) return false; const s = panel.querySelector(".sam"); if (s) s.textContent = "Skriv en höjd mellan 0 och 600 cm."; return true; };
export const MODES = { auto: "Automatiskt", floor: "Golv", wall: "Vägg", roof: "Tak", own: "Egen höjd" };
// giltiga lägen i lagringen: LAGEN + "oppning" (magnetkontakt på en dörr/ett fönster, pa = öppningens föremål; #26 steg 2, fn/sensorplats.js)
const VALID_ONES = new Set([...Object.keys(MODES), "opening"]);
const r2 = (v) => Math.round(v * 100) / 100;
const ON_RE = /^[\w.:-]{1,200}$/;

export function readPos(v) {
  let x, z, e = null;
  if (Array.isArray(v)) { x = v[0]; z = v[1]; if (v[2] && typeof v[2] === "object" && !Array.isArray(v[2])) e = v[2]; }
  else if (v && typeof v === "object") { x = v.x; z = v.z; e = v; }
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const p = { x, z, modeKey: null };
  if (e) {
    if (VALID_ONES.has(e.modeKey)) p.modeKey = e.modeKey;
    if (Number.isFinite(e.h)) p.h = e.h;
    if (typeof e.turnedOn === "string" && ON_RE.test(e.turnedOn)) p.turnedOn = e.turnedOn;
    if (Number.isFinite(e.aimDir)) p.aimDir = e.aimDir;
  }
  return p;
}

export function writePos(p) {
  const e = {};
  if (p.modeKey) e.modeKey = p.modeKey;
  if (Number.isFinite(p.h)) e.h = r2(p.h);
  if ((p.modeKey === "auto" || p.modeKey === "opening") && p.turnedOn) e.turnedOn = p.turnedOn;
  if (Number.isFinite(p.aimDir)) e.aimDir = Math.round(p.aimDir);
  return Object.keys(e).length ? [r2(p.x), r2(p.z), e] : [r2(p.x), r2(p.z)];
}

// för tvillingimporten: true eller en kort orsak
export function validPos(v, min, max) {
  if (!Array.isArray(v) || v.length < 2 || v.length > 3) return "läget är inte [x, z] eller [x, z, {…}]";
  if (!v.slice(0, 2).every((t) => typeof t === "number" && Number.isFinite(t) && t >= min && t <= max)) return "läget är inte två tal";
  if (v.length === 2) return true;
  const e = v[2];
  if (!e || typeof e !== "object" || Array.isArray(e)) return "tredje fältet är inte ett objekt";
  if (Object.keys(e).some((k) => !["modeKey", "h", "turnedOn", "aimDir"].includes(k))) return "okänt fält i läget";
  if ("modeKey" in e && !VALID_ONES.has(e.modeKey)) return "okänt läge";
  if ("h" in e && !(typeof e.h === "number" && Number.isFinite(e.h) && e.h >= -20 && e.h <= 50)) return "höjden är inte ett tal";
  if ("turnedOn" in e && !(typeof e.turnedOn === "string" && ON_RE.test(e.turnedOn))) return "felaktig yta";
  if ("aimDir" in e && !(typeof e.aimDir === "number" && Number.isFinite(e.aimDir))) return "vridningen är inte ett tal";
  return true;
}

// ---------- ytor ur geometrin ----------
// Det som inte är en yta att ställa saker på: väggar, tak, glas, lampor/armaturer, utelampornas punkter, träd, bilar, portar, dörrar.
const NOT_SURFACE = /^(vagg|tak|glas|fonster_|altandorr_|lampa_|takarm_|kronan_|armatur_|ute_|sno|trad_|bil|dack_|garageport|ytterdorr|dorr_)/;

// lådor per föremål (för namnet på ytan som strålen träffar): {n, x1, z1, x2, z2, y2}
function ytIndex(card) {
  if (card._ytIdx && card._ytIdx.data === card._data) return card._ytIdx.l;
  const d = card._data || {}, not = new Set([...((d.groups && d.groups.roof) || []), ...((d.groups && d.groups.wall) || [])]), l = [];
  for (const o of d.object || []) {
    if (not.has(o.n) || NOT_SURFACE.test(o.n)) continue;
    let x1 = Infinity, z1 = Infinity, x2 = -Infinity, z2 = -Infinity, y2 = -Infinity;
    for (const part of o.d || []) {
      const p = part.p || [];
      for (let i = 0; i + 2 < p.length; i += 3) {
        const x = p[i] / 100, y = p[i + 1] / 100, z = p[i + 2] / 100;
        if (x < x1) x1 = x; if (x > x2) x2 = x; if (z < z1) z1 = z; if (z > z2) z2 = z; if (y > y2) y2 = y;
      }
    }
    if (Number.isFinite(y2)) l.push({ n: o.n, x1, z1, x2, z2, y2 });
  }
  card._ytIdx = { data: card._data, l };
  return l;
}

function ytGoal(card) {
  if (card._ytGoalL && card._ytGoalA === card._pickGoal && card._ytGoalN === card._pickGoal.length) return card._ytGoalL;   // ny modell = ny array
  const not = new Set([card._roof, card._wall, card._carU, card._carG]), arm = new Set(card._armMesh || []);
  card._ytGoalL = card._pickGoal.filter((m) => m.isMesh && !not.has(m.parent) && !arm.has(m) && !(m.material && m.material.transparent) && !NOT_SURFACE.test(m.name || ""));
  card._ytGoalN = card._pickGoal.length; card._ytGoalA = card._pickGoal; card._ytGoalG = null;
  return card._ytGoalL;
}

// Översidan närmast under (x, z) uppifrån (strax under takhöjden). utan = nät som ska hoppas över (föremålets egna).
// -> {y, pa} eller null. golv = bara golv/mark. dack = även altan, veranda och utekökets golv (föremålen, #29a: annars hamnar de på gräset under trallen).
const DECK = /^(dack_(?!.*(mobel|blomlada|racke|steg))|utekok_golv)/;
export function surfaceUnder(card, x, z, { without = [], floor = false, deck = false, from } = {}) {
  const roof = (card._data && card._data.ceilHeight) || 2.5, y0 = from != null ? from : roof - 0.05;
  const ray = (card._ytRay ||= new THREE.Raycaster()), n = new THREE.Vector3();
  ray.set(new THREE.Vector3(x, y0, z), new THREE.Vector3(0, -1, 0)); ray.far = y0 + 2;
  const alla = ytGoal(card);
  let goal = floor ? (card._ytGoalG ||= alla.filter((m) => /^(golv_|mark)/.test(m.name || ""))) : alla;
  if (floor && deck) goal = goal.concat(card._pickGoal.filter((m) => m.isMesh && DECK.test(m.name || "")));
  if (without.length) goal = goal.filter((m) => !without.includes(m));   // föremålets egna nät (några få)
  for (const t of ray.intersectObjects(goal, false)) {
    if (!t.face) continue;
    n.copy(t.face.normal).transformDirection(t.object.matrixWorld);
    if (Math.abs(n.y) < 0.7) continue;   // vågrät yta; lindningen i modellen är inte alltid uppåt (dubbelsidigt material)
    const y = t.point.y;
    let turnedOn = /^(golv_|mark)/.test(t.object.name || "") || (deck && DECK.test(t.object.name || "")) ? t.object.name : null, bestOf = Infinity;
    if (!turnedOn) for (const b of ytIndex(card)) {
      if (x < b.x1 - 0.01 || x > b.x2 + 0.01 || z < b.z1 - 0.01 || z > b.z2 + 0.01 || Math.abs(b.y2 - y) > 0.04) continue;
      const a = (b.x2 - b.x1) * (b.z2 - b.z1);
      if (a < bestOf) { bestOf = a; turnedOn = b.n; }
    }
    if (!turnedOn) continue;   // inte en översida (undersidan på ett väggskåp, en inre hylla utan eget föremål): leta vidare nedåt
    return { y, turnedOn };
  }
  return null;
}

const tiny = (s) => (/^[A-ZÅÄÖ]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));   // "TV bänk" behåller TV
export const isFloor = (turnedOn) => !turnedOn || /^(golv_|mark)/.test(turnedOn);

// "Står på TV-bänken, 0,52 m" – text, inte bara färg (UX-punkt 2). namn = kortets foremalNamn.
export function placeText(p, nameLabel) {
  const m = (v) => (Number.isFinite(v) ? v.toFixed(2).replace(".", ",") + " m" : "");
  if (p.missing) return `Ytan finns inte längre – står kvar på ${m(p.h)}. Dra den eller välj läge.`;
  switch (p.modeKey) {
    case "auto": return p.turnedOn && p.turnedOn.startsWith("mark") ? "Står på marken" : isFloor(p.turnedOn) ? (Number.isFinite(p.surface) && p.surface > 0.1 ? `Står på en yta, ${m(p.surface)} upp` : "Står på golvet") : `Står på ${tiny(nameLabel(p.turnedOn))}, ${m(p.surface)} upp`;
    case "floor": return "Står på golvet";
    case "wall": return `På väggen, ${m(p.h)} upp (mitten)`;
    case "roof": return `Hänger i taket, ${m(p.h)} upp (mitten)`;
    case "own": return `Egen höjd, ${m(p.h)} upp (mitten)`;
  }
  return "";
}

// läges-panelens stil (lampor och sensorer, samma utseende överallt): läggs i kortets shadowRoot en gång
export function modeStyle(rotation) {
  if (rotation.querySelector("style[data-placering]")) return;
  const s = document.createElement("style"); s.dataset.placering = "";
  s.textContent = `.lagen{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.lagen button{min-height:44px;min-width:44px;padding:0 12px;border-radius:var(--sg-r);border:1px solid var(--sg-kant-yta);background:rgba(255,255,255,.06);color:inherit;font:inherit}
    .lagen button[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}.lagen button:focus-visible,.lhojd input:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
    .lhojd{display:flex;gap:6px;align-items:end;flex-wrap:wrap;margin:6px 0}.lhojd label{display:flex;flex-direction:column;gap:4px}.lhojd input{min-height:44px;width:7em;font:inherit;padding:0 8px;border-radius:var(--sg-r);border:1px solid var(--sg-kant-yta);background:rgba(0,0,0,.25);color:inherit}
    .lhojd button{min-height:44px;padding:0 14px;border-radius:var(--sg-r);border:1px solid var(--sg-kant-yta);background:rgba(255,255,255,.06);color:inherit;font:inherit}
    details.lage summary{min-height:44px;display:flex;align-items:center;cursor:pointer}
    details.lage summary::before{content:"▸";display:inline-block;width:1.1em;flex:none}details.lage[open]>summary::before{content:"▾"}.lmrub{margin:8px 0 0;font-weight:600}`;
  rotation.appendChild(s);
}
