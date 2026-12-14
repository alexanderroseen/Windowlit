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

export const LAGEN = { auto: "Automatiskt", golv: "Golv", vagg: "Vägg", tak: "Tak", egen: "Egen höjd" };
// giltiga lägen i lagringen: LAGEN + "oppning" (magnetkontakt på en dörr/ett fönster, pa = öppningens föremål; #26 steg 2, fn/sensorplats.js)
const GILTIGA = new Set([...Object.keys(LAGEN), "oppning"]);
const r2 = (v) => Math.round(v * 100) / 100;
const PA_RE = /^[\w.:-]{1,200}$/;

export function lasPos(v) {
  let x, z, e = null;
  if (Array.isArray(v)) { x = v[0]; z = v[1]; if (v[2] && typeof v[2] === "object" && !Array.isArray(v[2])) e = v[2]; }
  else if (v && typeof v === "object") { x = v.x; z = v.z; e = v; }
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const p = { x, z, lage: null };
  if (e) {
    if (GILTIGA.has(e.lage)) p.lage = e.lage;
    if (Number.isFinite(e.h)) p.h = e.h;
    if (typeof e.pa === "string" && PA_RE.test(e.pa)) p.pa = e.pa;
    if (Number.isFinite(e.rikt)) p.rikt = e.rikt;
  }
  return p;
}

export function skrivPos(p) {
  const e = {};
  if (p.lage) e.lage = p.lage;
  if (Number.isFinite(p.h)) e.h = r2(p.h);
  if ((p.lage === "auto" || p.lage === "oppning") && p.pa) e.pa = p.pa;
  if (Number.isFinite(p.rikt)) e.rikt = Math.round(p.rikt);
  return Object.keys(e).length ? [r2(p.x), r2(p.z), e] : [r2(p.x), r2(p.z)];
}

// för tvillingimporten: true eller en kort orsak
export function giltigPos(v, min, max) {
  if (!Array.isArray(v) || v.length < 2 || v.length > 3) return "läget är inte [x, z] eller [x, z, {…}]";
  if (!v.slice(0, 2).every((t) => typeof t === "number" && Number.isFinite(t) && t >= min && t <= max)) return "läget är inte två tal";
  if (v.length === 2) return true;
  const e = v[2];
  if (!e || typeof e !== "object" || Array.isArray(e)) return "tredje fältet är inte ett objekt";
  if (Object.keys(e).some((k) => !["lage", "h", "pa", "rikt"].includes(k))) return "okänt fält i läget";
  if ("lage" in e && !GILTIGA.has(e.lage)) return "okänt läge";
  if ("h" in e && !(typeof e.h === "number" && Number.isFinite(e.h) && e.h >= -20 && e.h <= 50)) return "höjden är inte ett tal";
  if ("pa" in e && !(typeof e.pa === "string" && PA_RE.test(e.pa))) return "felaktig yta";
  if ("rikt" in e && !(typeof e.rikt === "number" && Number.isFinite(e.rikt))) return "vridningen är inte ett tal";
  return true;
}

// ---------- ytor ur geometrin ----------
// Det som inte är en yta att ställa saker på: väggar, tak, glas, lampor/armaturer, utelampornas punkter, träd, bilar, portar, dörrar.
const EJ_YTA = /^(vagg|tak|glas|fonster_|altandorr_|lampa_|takarm_|kronan_|armatur_|ute_|sno|trad_|bil|dack_|garageport|ytterdorr|dorr_)/;

// lådor per föremål (för namnet på ytan som strålen träffar): {n, x1, z1, x2, z2, y2}
function ytIndex(kort) {
  if (kort._ytIdx && kort._ytIdx.data === kort._data) return kort._ytIdx.l;
  const d = kort._data || {}, ej = new Set([...((d.grupper && d.grupper.tak) || []), ...((d.grupper && d.grupper.vagg) || [])]), l = [];
  for (const o of d.objekt || []) {
    if (ej.has(o.n) || EJ_YTA.test(o.n)) continue;
    let x1 = Infinity, z1 = Infinity, x2 = -Infinity, z2 = -Infinity, y2 = -Infinity;
    for (const del of o.d || []) {
      const p = del.p || [];
      for (let i = 0; i + 2 < p.length; i += 3) {
        const x = p[i] / 100, y = p[i + 1] / 100, z = p[i + 2] / 100;
        if (x < x1) x1 = x; if (x > x2) x2 = x; if (z < z1) z1 = z; if (z > z2) z2 = z; if (y > y2) y2 = y;
      }
    }
    if (Number.isFinite(y2)) l.push({ n: o.n, x1, z1, x2, z2, y2 });
  }
  kort._ytIdx = { data: kort._data, l };
  return l;
}

function ytMal(kort) {
  if (kort._ytMalL && kort._ytMalA === kort._pickMal && kort._ytMalN === kort._pickMal.length) return kort._ytMalL;   // ny modell = ny array
  const ej = new Set([kort._tak, kort._vagg, kort._bilU, kort._bilG]), arm = new Set(kort._armMesh || []);
  kort._ytMalL = kort._pickMal.filter((m) => m.isMesh && !ej.has(m.parent) && !arm.has(m) && !(m.material && m.material.transparent) && !EJ_YTA.test(m.name || ""));
  kort._ytMalN = kort._pickMal.length; kort._ytMalA = kort._pickMal; kort._ytMalG = null;
  return kort._ytMalL;
}

// Översidan närmast under (x, z) uppifrån (strax under takhöjden). utan = nät som ska hoppas över (föremålets egna).
// -> {y, pa} eller null. golv = bara golv/mark. dack = även altan, veranda och utekökets golv (föremålen, #29a: annars hamnar de på gräset under trallen).
const DACK = /^(dack_(?!.*(mobel|blomlada|racke|steg))|utekok_golv)/;
export function ytaUnder(kort, x, z, { utan = [], golv = false, dack = false, fran } = {}) {
  const tak = (kort._data && kort._data.takhojd) || 2.5, y0 = fran != null ? fran : tak - 0.05;
  const ray = (kort._ytRay ||= new THREE.Raycaster()), n = new THREE.Vector3();
  ray.set(new THREE.Vector3(x, y0, z), new THREE.Vector3(0, -1, 0)); ray.far = y0 + 2;
  const alla = ytMal(kort);
  let mal = golv ? (kort._ytMalG ||= alla.filter((m) => /^(golv_|mark)/.test(m.name || ""))) : alla;
  if (golv && dack) mal = mal.concat(kort._pickMal.filter((m) => m.isMesh && DACK.test(m.name || "")));
  if (utan.length) mal = mal.filter((m) => !utan.includes(m));   // föremålets egna nät (några få)
  for (const t of ray.intersectObjects(mal, false)) {
    if (!t.face) continue;
    n.copy(t.face.normal).transformDirection(t.object.matrixWorld);
    if (Math.abs(n.y) < 0.7) continue;   // vågrät yta; lindningen i modellen är inte alltid uppåt (dubbelsidigt material)
    const y = t.point.y;
    let pa = /^(golv_|mark)/.test(t.object.name || "") || (dack && DACK.test(t.object.name || "")) ? t.object.name : null, bast = Infinity;
    if (!pa) for (const b of ytIndex(kort)) {
      if (x < b.x1 - 0.01 || x > b.x2 + 0.01 || z < b.z1 - 0.01 || z > b.z2 + 0.01 || Math.abs(b.y2 - y) > 0.04) continue;
      const a = (b.x2 - b.x1) * (b.z2 - b.z1);
      if (a < bast) { bast = a; pa = b.n; }
    }
    if (!pa) continue;   // inte en översida (undersidan på ett väggskåp, en inre hylla utan eget föremål): leta vidare nedåt
    return { y, pa };
  }
  return null;
}

const smatt = (s) => (/^[A-ZÅÄÖ]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));   // "TV bänk" behåller TV
export const arGolv = (pa) => !pa || /^(golv_|mark)/.test(pa);

// "Står på TV-bänken, 0,52 m" – text, inte bara färg (UX-punkt 2). namn = kortets foremalNamn.
export function platsText(p, namn) {
  const m = (v) => (Number.isFinite(v) ? v.toFixed(2).replace(".", ",") + " m" : "");
  if (p.saknas) return `Ytan finns inte längre – står kvar på ${m(p.h)}. Dra den eller välj läge.`;
  switch (p.lage) {
    case "auto": return p.pa && p.pa.startsWith("mark") ? "Står på marken" : arGolv(p.pa) ? (Number.isFinite(p.yta) && p.yta > 0.1 ? `Står på en yta, ${m(p.yta)} upp` : "Står på golvet") : `Står på ${smatt(namn(p.pa))}, ${m(p.yta)} upp`;
    case "golv": return "Står på golvet";
    case "vagg": return `På väggen, ${m(p.h)} upp (mitten)`;
    case "tak": return `Hänger i taket, ${m(p.h)} upp (mitten)`;
    case "egen": return `Egen höjd, ${m(p.h)} upp (mitten)`;
  }
  return "";
}

// läges-panelens stil (lampor och sensorer, samma utseende överallt): läggs i kortets shadowRoot en gång
export function lageStil(rot) {
  if (rot.querySelector("style[data-placering]")) return;
  const s = document.createElement("style"); s.dataset.placering = "";
  s.textContent = `.lagen{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.lagen button{min-height:44px;min-width:44px;padding:0 12px;border-radius:var(--sg-r);border:1px solid var(--sg-kant-yta);background:rgba(255,255,255,.06);color:inherit;font:inherit}
    .lagen button[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}.lagen button:focus-visible,.lhojd input:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
    .lhojd{display:flex;gap:6px;align-items:end;flex-wrap:wrap;margin:6px 0}.lhojd label{display:flex;flex-direction:column;gap:4px}.lhojd input{min-height:44px;width:7em;font:inherit;padding:0 8px;border-radius:var(--sg-r);border:1px solid var(--sg-kant-yta);background:rgba(0,0,0,.25);color:inherit}
    .lhojd button{min-height:44px;padding:0 14px;border-radius:var(--sg-r);border:1px solid var(--sg-kant-yta);background:rgba(255,255,255,.06);color:inherit;font:inherit}
    details.lage summary{min-height:44px;display:flex;align-items:center;cursor:pointer}
    details.lage summary::before{content:"▸";display:inline-block;width:1.1em;flex:none}details.lage[open]>summary::before{content:"▾"}.lmrub{margin:8px 0 0;font-weight:600}`;
  rot.appendChild(s);
}
