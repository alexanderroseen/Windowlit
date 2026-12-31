

import * as THREE from "../three.module.min.js";
import { say } from "./lang.js";
import { scriptWorker, textSign } from "../overview.js";
import { icon } from "./icons.js";
import { useByArea } from "./area-icon.js";
import { said } from "./home-words.js";
import { PLACES, named } from "./name-words.js";
import { openAt } from "./see-through-walls.js";
import { only, validGuide } from "./saved-parts.js";
import { SIZE, cellsOf, darkShape, floorOf, onWalls, shownStorey, wallFit } from "./wall-light.js";

// The words for rooms, and how much light each needs: the only list of them. First the words that Swedish and English homes always have been read by; a name that has
// none of them is looked for in German, Dutch, Danish, Norwegian, Finnish, French, Spanish, Italian and Polish ("*" is any letters, see name-words.js). room-use.js reads the same list.
const ROOM_WORDS = [
  [/garderob|klädkammare|förråd|skafferi|wardrobe|closet|storage|pantry/i, "storage", 50, "*skrubb|matkällare|klk|wic|linneskåp|walk in(?! ?[a-z])|walk in (?:robe|dressing)|larder|box ?room|store ?room|(?:linen|airing|broom) cupboard|abstell*|vorrats*|speis|(?:speise|kleider|besen)kammer*|lagerraum|lagerrom|ankleide*|voorraad*|inloopkast*|berging|berg(?:ruimte|hok|kast)|provisie(?:kast|kamer)|opslag*|pulter(?:kammer|rum)*|kott|spisekammer*|viktualierum|oppbevaring*|opbevaring*|(?:mat|sports?|inne|ute|klæs|kles)bod|klesrom|varasto*|vaatehuone*|(?!keitto)*komero|cellier|débarras|arrière cuisine|entrepôt|penderie|dressing(?! (?:room|area|table))|garde manger|rangements?|placards?|trastero|despensa|alacena|vestidor|almacén|ripostiglio|dispensa|cabina armadio|guardaroba|sgabuzzino|magazzino|spiżar*|komórka|schowek|magazyn*"],
  [/garage/i, "garage", 50, PLACES.garage],
  [/bastu|sauna/i, "sauna", 0, "badstu|badstue|badstuen|löyly(?:huone)?"],
  [/kök|^kok|kitchen|pentry/i, "kitchen", 150, "(?!wasch)*küche|(?!wasch)küchen*|(?!bij)*keuken|keukentje|koch(?:en|nische|ecke)|(?!vaske)*køkken*|(?!vaske|grov)*kjøkken*|*keittiö*|keittokomero|cuisines?|cocinas?|cucin(?:a|e)|cucinotto|cucinino|coin cuisine|cocineta|angolo cottura|kuchni*|aneks kuchenny"],
  [/bad(?!minton|stu(?!g))|dusch|wc|toa|bath|shower|toilet/i, "badrum", 200, "powder ?room|(?:wash|rest|wet) ?room|lavatory|loo|kph|sd[be]|kylpy*|suihku*|pesuhuone*|vessa*|salle d eau|bains?|douches?|doucheruimte|dusj*|bruse(?:rum|bad|niche)|baños?|aseos?|duchas?|bagn[oi]|bagnetto|doccia|lavabos?|łazienk*|prysznic*|ubikacj*|pokój kąpielowy"],
  [/tvätt|klädvård|laundry|utility/i, "laundry room", 200, "torkrum|strykrum|drying room|wasch(?:küche|raum|keller)|trockenraum|hauswirtschaft*|hwr|droogruimte|was(?:hok|ruimte|kamer|plaats)|vaske(?:rom|rommet|rum|rummet|kjeller|kælder|køkken|kjøkken)|kodinhoito*|khh|pesutupa*|buanderie|lingerie|lavander(?:ia|ía)|lavadero|(?:cuarto|sala|zona) de (?:lavado|(?:la )?(?:plancha|lavadora))|stireria|pralni*|suszarni*|" + PLACES.backWay],
  [/trapp|stair/i, "stairs", 100, "treppen?|*treppe|treppenhaus|trap|trapgat|*portaat|portaikko*|porras*|escaliers?|escaleras?|scala|scale$|schody|klatka schodowa"],
  [/kontor|arbets|office|study/i, "arbetsrum", 300, "studie(?:rum|rom|kamer)|skrivrum|arbeits(?:zimmer|raum)|*büro|werkkamer|*kantoor|studeerkamer|cuarto de trabajo|arbejdsværelse|arbeidsrom*|työhuone*|työtila|*toimisto|bureau|despacho|oficina|estudio|ufficio|studiolo|biuro|gabinet"],
  [/gym/i, "gym", 200, "fitness ?(?:room|raum|ruimte|rom|rum|keller)?|(?:exercise|workout) room|tränings?rum|motionsrum|kraftraum|kuntohuone|trening*|sport(?:raum|ruimte|keller)|kuntosali*|salle de (?:sport|musculation)|gimnasio|palestra|siłowni*"],
  [/sov|kids|(?:^|[^a-z])(?:child|teen)|barn(?![^a-zåäö]|$|yard|door|house)|bed ?room|nursery/i, "sovrum", 50, "sängkammare|tonårsrum*|bed [0-9]+|mh(?: [0-9]+)?|ch [0-9]+|letto [0-9]+|slpk|vær(?:else)? [0-9]+|(?:master|primary) suite|schlafen|eltern|kind(?:er)?|*schlaf(?:zimmer|raum|kammer)|*(?:kinder|baby|jugend|eltern)zimmer|*(?:slaap|kinder|baby|tiener|ouder)kamer|børne*|(?:baby|teenage|ungdoms|forældre)værelse*|(?:baby|jente|gutte|ungdoms|tenårings|foreldre)rom(?:met)?|*makuuhuone|makuuhuoneen|makuutila|(?:lasten|vauvan|nuorten|teini) ?huone|vanhempien (?:maku)?huone|chambres?|suite parentale|dormitorios?|habitaci(?:ó|o)n(?:es)?|recámara|alcoba|cuarto de(?:l| la| los| las)? (?:beb[eé]|niñ[oa]s?|hij[oa]s?|matrimonio)|(?:camera|stanza) (?:da(?! pranzo| bagno)|de(?:i|lle|gli)|del(?:la)? (?:beb[eé]|bambin[oa]|neonato|figli[oa]|ragazz[oa])|di (?!sicurezza|sorveglianza|servizio|controllo)[a-z]+|matrimoniale|padronale|principale|singola|doppia|ospiti|bambin[oi])|zona notte|camerett(?:a|e)|sypialni*|pokój (?:dziec|niemowl|nastolat|małżeń)*|pokój (?:syna|córki)"],
  [/hall(?!on)|entr|korridor|passage|corridor|landing/i, "hold", 100, PLACES.hall],
  [/vardag|allrum|(?:^|[^a-zåäö])tv(?![aäåi])|relax|matsal|living|lounge|dining/i, "vardagsrum", 100, "sällskapsrum*|gillestuga*|storstuga*|finrum*|(?:family|sitting|drawing|great) ?room|parlou?r|familienzimmer|fernseh(?:zimmer|raum)|familiekamer|voorkamer|zithoek|eethoek|(?:leef|woon|eet)ruimte|essen|essecke|*wohn(?:zimmer|bereich|raum|küche)|wohnen|wohn ess*|*stube|ess(?:zimmer|bereich)|(?:woon|eet|zit|huis)kamer|(?!ude|ute|sy|vaske|have|hage)*stuen?|*alrum*|allrom*|spiseplass|oleskelu(?:huone|tila)|perhehuone|oppholdsrom*|spiserom|olohuone*|ruoka(?:sali|huone|ilutila|iluhuone)|tupa|takkahuone|salons?|salonik|séjours?|salle (?:à manger|familiale)|pièce (?:à vivre|de vie)|coin repas|cuarto de estar|salita|zona (?:de estar|giorno|pranzo)|camera da pranzo|salas?(?! (?:de (?!estar|tv|(?:la )?tele)|giochi|hobby|musica|tecnica|macchine))|salón|comedor|soggiorno|salotto|salone|tinello|taverna|jadalni*|pokój (?:dzienny|telewizyjny)|duży pokój"],
];
// "Groventré" has the letters of an entrance in it and is where the washing is done, "Upstairs" says where and not what, and "Elcentral" is no "entré".
const READ = [[/grov[\s-]?(?:kök|entr[eé])\p{L}*/giu, "laundry"], [/^(?:(?:master|main|guest) )?en[\s-]?suite$/i, "bath"], [/water closet/gi, "wc"], [/(?:up|down)stairs?|trappa (?:upp|ner)|[cz]entr|entre(?:p[oô]t|sol)/gi, " "]];
const plain = (s) => READ.reduce((t, [re, to]) => t.replace(re, to), String(s ?? "").trim());
// An "entrée" is French too: a word for another room, in any of the languages, goes before the hall.
const known = (s) => ROOM_WORDS.some(([re, label]) => label !== "hold" && re.test(s));
const LABEL = { bath: "badrum", laundry: "laundry room", office: "arbetsrum", bedroom: "sovrum", hall: "hold", living: "vardagsrum" };   // home-words.js says it in English
export const TARGET_VALUES = ROOM_WORDS.map(([re, label, lx, more]) => { const other = named(more); return [{ test: (name) => { const own = said("rooms", name); if (own) return (LABEL[own.kind] || own.kind) === label; const s = plain(name); return re.test(s) || (!known(s) && other(name)); } }, label, lx]; });
const RV_STD = ["room", 100];
const RV_STEP = [10, 20, 50, 75, 100, 150, 200, 300, 500, 750, 1000];
const either = (re, more, use) => { const other = named(more); return { test: (s) => re.test(s) || other(s) || (!!use && said("rooms", s)?.kind === use) }; };
const OUTDOOR = [[either(/entr|ytterd|dorr|dörr|veranda|sken|porch|front_?door/i, "haustür*|*eingang|voordeur*|hoveddør*|inngang*|indgang*|ulko ?ov*|etuov*|puerta|ingresso|wejści*"), "outdoor entrance", 20], [either(/altan|terrass|dack|däck|patio|terrace|deck/i, PLACES.patio, "outdoors"), "altan", 10]];
const ROOM_LABELS = { badrum: "bathroom", arbetsrum: "study", sovrum: "bedroom", vardagsrum: "living room", hold: "hall" };
const OUTDOOR_STD = ["path and driveway", 5], ZONE_R = 4.5;
const IS_DARK = 0.4, STRONGLY = 6, STRONGLY_MIN = 500;

export function roundTo(lx) { return lx < 2.5 ? say("under 5") : lx < 50 ? String(Math.round(lx / 5) * 5) : (Math.round(lx / 10) * 10).toLocaleString(globalThis.sgLoc || "sv-SE"); }
/** type: what the drawing says the room is. use: what the icon of its area says (area-icon.js), for a name that says nothing. */
export function targetValue(nameLabel, id, own, type, use) {
  const t = (type && TARGET_VALUES.find((r) => [r[1], ROOM_LABELS[r[1]]].includes(String(type).toLowerCase()))) || TARGET_VALUES.find(([re]) => re.test(nameLabel || "")) || (use && TARGET_VALUES.find((r) => r[1] === (LABEL[use] || use))) || [null, ...RV_STD];
  const lx = own && Number.isFinite(+own[id]) ? +own[id] : own && Number.isFinite(+own[t[1]]) ? +own[t[1]] : t[2];
  return { type: t[1], lx };
}

export function tallyLux(job) {
  const R = job.room, out = {}, stat = R.map(() => ({ n: 0, isDark: 0, strongly: 0, lux: [] }));
  const within = (b, x, z) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3];
  for (const k of job.maps) {
    const { x0, z0, step, nx, nz, indoor } = k, n = nx * nz;
    const height = new Float32Array(n), lux = new Float32Array(n), room = new Int16Array(n).fill(-1), rv = new Float32Array(n), cls = new Uint8Array(n);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * step, z = z0 + (j + 0.5) * step, q = j * nx + i;
      let r = -1; for (let a = 0; a < R.length; a++) if ((!indoor || R[a].storey === k.storey) && within(R[a].box, x, z)) { r = a; break; }
      if (indoor) { if (r >= 0) { room[q] = r; rv[q] = R[r].rv;
        height[q] = R[r].floor;
        for (const t of job.counters || []) {
          const dx=x-t.x, dz=z-t.z;
          if (!rv[q] || t.y<R[r].floor || t.y>R[r].floor+1.6 ||
              Math.abs(dx*t.c-dz*t.s)>t.w || Math.abs(dx*t.s+dz*t.c)>t.d) continue;
          height[q]=Math.max(height[q],t.y);
          rv[q]=300;
        } } continue; }
      if (r >= 0) { room[q] = -3; continue; }
      let bestOf = 1e9;
      for (const Z of job.zones) { const d = Math.hypot(x - Z.x, z - Z.z); if (d < ZONE_R && d < bestOf) { bestOf = d; rv[q] = Z.rv; room[q] = -2; } }
    }
    for (const L of job.light) {
      if (L.outdoor === !!indoor) continue;
      const I = L.I / L.p.length;
      for (const p of L.p) {
        const rad = Math.min(indoor ? 9 : 14, Math.sqrt(I / 0.5));
        const i1 = Math.max(0, Math.floor((p[0] - rad - x0) / step)), i2 = Math.min(nx - 1, Math.ceil((p[0] + rad - x0) / step));
        const j1 = Math.max(0, Math.floor((p[2] - rad - z0) / step)), j2 = Math.min(nz - 1, Math.ceil((p[2] + rad - z0) / step));
        for (let j = j1; j <= j2; j++) for (let i = i1; i <= i2; i++) {
          const q = j * nx + i, r = room[q];
          if (indoor ? r < 0 || L.room >= 0 && r !== L.room : r === -3) continue;
          const x = x0 + (i + 0.5) * step, z = z0 + (j + 0.5) * step, h = Math.max(0.25, p[1] - height[q]);
          const dx = x - p[0], dz = z - p[2], d2 = dx * dx + dz * dz + h * h;
          lux[q] += I * h / (d2 * Math.sqrt(d2));
        }
      }
    }
    if (indoor) {
      const fl = R.map(() => 0);
      for (const L of job.light) if (!L.outdoor && L.room >= 0) fl[L.room] += L.stream;
      const ind = R.map((r, a) => 0.3 * fl[a] / Math.max(1, (r.box[2] - r.box[0]) * (r.box[3] - r.box[1])));
      for (let q = 0; q < n; q++) if (room[q] >= 0) lux[q] += ind[room[q]];
    }
    for (let q = 0; q < n; q++) {
      if (!(rv[q] > 0)) continue;
      const v = lux[q], c = v < IS_DARK * rv[q] ? 1 : v > Math.max(STRONGLY * rv[q], STRONGLY_MIN) ? 3 : 2;
      cls[q] = c;
      if (indoor) { const s = stat[room[q]]; s.n++; if (c === 1) s.isDark++; if (c === 3) s.strongly++; s.lux.push(v); }
    }
    out[k.id] = { id: k.id, storey: k.storey, x0, z0, step, nx, nz, lux, cls, room, rv };
  }
  const roomStat = stat.map((s) => { s.lux.sort((a, b) => a - b); return { n: s.n, isDark: s.isDark, strongly: s.strongly, median: s.lux.length ? s.lux[s.lux.length >> 1] : 0 }; });
  const W = job.walls || [], many = W.length / 8, wallLux = new Float32Array(many), wallCls = new Uint8Array(many), wallStat = R.map(() => ({ n: 0, isDark: 0 }));
  const spread = R.map((r, a) => job.light.reduce((s, L) => s + (!L.outdoor && L.room === a ? L.stream : 0), 0) * 0.3 / Math.max(1, (r.box[2] - r.box[0]) * (r.box[3] - r.box[1])));   // the same reflected light as on the floor
  for (let i = 0; i < many; i++) {
    const x = W[i * 8], y = W[i * 8 + 1], z = W[i * 8 + 2], ox = W[i * 8 + 3], oz = W[i * 8 + 4], r = W[i * 8 + 5]; let v = spread[r];
    for (const L of job.light) {
      if (L.outdoor || L.room >= 0 && L.room !== r || L.room < 0 && !(R[r].rv > 0)) continue;
      for (const p of L.p) {
        const dx = p[0] - x, dy = p[1] - y, dz = p[2] - z, to = dx * ox + dz * oz; if (to <= 0 || L.roof && dy < 0 || L.room < 0 && dx * dx + dy * dy + dz * dz > 81) continue;
        v += L.I / L.p.length * to / Math.max(0.25, Math.sqrt(dx * dx + dy * dy + dz * dz)) ** 3;
      }
    }
    wallLux[i] = v; if (!(R[r].rv > 0)) continue;
    wallCls[i] = v < IS_DARK * WALL_SHARE * R[r].rv ? 1 : 2; wallStat[r].n++; if (wallCls[i] === 1) wallStat[r].isDark++;
  }
  const zoneStat = { n: 0, isDark: 0 };
  if (out.outdoor) { const u = out.outdoor; for (let q = 0; q < u.cls.length; q++) if (u.cls[q]) { zoneStat.n++; if (u.cls[q] === 1) zoneStat.isDark++; } }
  return { maps: out, room: roomStat, zone: zoneStat, walls: { lux: wallLux, cls: wallCls, room: wallStat } };
}
const WALL_SHARE = 0.5;   // a wall needs about half of what the floor and the tables do
const WORKER_CODE = `const ZONE_R=${ZONE_R},WALL_SHARE=${WALL_SHARE},IS_DARK=${IS_DARK},STRONGLY=${STRONGLY},STRONGLY_MIN=${STRONGLY_MIN};\n${tallyLux.toString()}\nonmessage=(e)=>{const r=tallyLux(e.data);r.nr=e.data.nr;postMessage(r)};`;

function intensity(L) {
  const v = L.roof ? 180 : Math.max(120, Math.min(360, L.angle || 180)), th = v * Math.PI / 180;
  return L.stream / (th >= 2 * Math.PI ? 4 * Math.PI : 2 * Math.PI * (1 - Math.cos(th / 2)));
}

const CSS = `
.sgln{position:absolute;left:10px;top:calc(var(--topph,54px) + 10px);z-index:3;width:min(340px,calc(100% - 20px));max-height:calc(100% - var(--topph,54px) - 90px);overflow:auto;box-sizing:border-box;box-shadow:var(--sg-skugga-3,0 6px 24px rgba(0,0,0,.4));padding:10px 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r,12px);background:var(--sg-yta-panel);color:var(--sg-text);font-size:.95rem;line-height:1.4}
.sgln[hidden]{display:none}
.sgln-topp{display:flex;align-items:center;gap:8px;justify-content:space-between}
.sgln h3{margin:0;font-size:var(--sg-fs);flex:1;min-width:0}
.sgln .sgln-fall{display:flex;align-items:center;gap:8px;width:100%;border:0;padding:0;text-align:left;font-weight:600}
.sgln-fall svg{flex:none;width:18px;height:18px;transform:rotate(90deg)}.sgln-fall[aria-expanded="false"] svg{transform:none}
.sgln-kort{display:block;font-weight:400}.sgln:not(.hop) .sgln-kort{display:none}
.sgln.hop{padding-top:4px;padding-bottom:4px}
.sgln button{min-height:44px;min-width:44px;border-radius:var(--sg-r,12px);border:1px solid var(--sg-kant);background:transparent;color:inherit;font:inherit;padding:0 12px;cursor:pointer}
.sgln button[aria-pressed="true"]{background:var(--sg-handling);color:var(--sg-handling-text);border-color:transparent;font-weight:600}
.sgln button:focus-visible{outline:3px solid var(--sg-handling);outline-offset:2px}
.sgln-val{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
.sgln-for{margin:6px 0;padding:0;list-style:none;display:grid;gap:4px}
.sgln-for li{display:flex;align-items:center;gap:8px}
.sgln-for i{flex:none;width:28px;height:18px;border-radius:var(--sg-r-xs,4px);border:1px solid var(--sg-kant)}
.sgln-for .m{background:repeating-linear-gradient(45deg,#2a3754 0 3px,#7d93b8 3px 8px)}
.sgln-for .l{background:transparent}
.sgln-for .s{background:radial-gradient(circle,#ffe2a6 0 2px,transparent 2.5px) 0 0/7px 7px,#c9852a}
.sgln-status,.sgln-tryck{margin:6px 0 0}
.sgln-tryck:empty{display:none}
.sgln-bh{margin-top:6px}
.sgln-bh[hidden]{display:none}
.sgln-bh summary{font-weight:600}
.sgln-bh summary:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.sgln-bh ul{margin:0;padding-left:18px;max-height:30vh;overflow:auto}
.sgln-rv{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px}
.sgln-rv[hidden]{display:none}
.sgln-rv span{flex-basis:100%}
.sgln-rv output{min-width:64px;text-align:center;font-weight:600}
.sgln small{opacity:.85}
@media (prefers-color-scheme: light){:host(:not([data-tema=isDark])) .sgln{background:var(--sg-yta-panel);color:var(--sg-text);border-color:var(--sg-kant)}}
`;

export class LightLevel {
  constructor(k) {
    this.k = k; this.turnedOn = false; this.modeKey = "now"; this.nr = 0; this.keyName = ""; this.mesh = {}; this.signs = []; this.res = null; this.time = null;
    try { this.w = scriptWorker(WORKER_CODE); this.w.onmessage = (e) => this._done(e.data); }
    catch (e) { this.w = null; }
  }

  async strike(turnedOn) {
    if (turnedOn === this.turnedOn) return;
    this.turnedOn = turnedOn;
    const k = this.k;
    if (turnedOn) {
      const kl = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("climate"); if (kl && kl.mapData) kl.assignMap(false);
      if (this.own === undefined && k._readOut) { try { const v = await k._readOut("sg_riktvarden"); this.own = v && typeof v === "object" ? only(v, validGuide) : null; } catch (e) { this.own = null; } }
      this._box(); this.lift(); this._pressOn(true);
      this.keyName = ""; this.modified(true);
    } else {
      clearTimeout(this.time); this.nr++; this._clear(); this._pressOn(false); this.returnTo();
      if (this.box) this.box.hidden = true;
      this._notify(""); this._pressText(""); this._rvShow(null);
    }
    if (k._floorColor) k._floorColor();   // the walls of a chosen room give way to the pattern
    if (k._layerChips) k._layerChips.draw();
    if (k._layerPanel) k._layerPanel.redraw();
  }
  of() { return this.strike(false); }

  lift() { const k = this.k; if (this.lifted) return; this.lifted = k._displayMode !== 1; if (this.lifted) { k.show("inomhus"); this.liftNr = k._displayModeNr; } }
  returnTo() { const k = this.k; if (this.lifted && k._displayModeNr === this.liftNr && k._displayMode === 1) k.show("utomhus"); this.lifted = false; }

  _light() {
    const k = this.k;
    if (this.modeKey === "now") return k._lightKnown && k._lightPoints ? k._lightPoints(k._lightSt, k._lightKnown, null) : [];
    const white = new THREE.Color(1, 0.86, 0.72), known = [];
    for (const G of k._glowL || []) {
      if (G.only || k._isHidden && k._isHidden("lamp", G.ent)) continue;
      const p = G.L.meshes[0].position, x = G.L.c0.x + p.x, y = G.L.c0.y + p.y, z = G.L.c0.z + p.z, g0 = G.L.floor || 0;
      known.push({ ent: G.ent, L: G.L, b: 1, floor: g0, pos: new THREE.Vector3(x, Math.min(y, g0 + Math.max(2.3, (G.L.ceil || 0) - 0.1)) - (G.roof ? 0.2 : 0), z), colour: white, br: 1, roof: G.roof, small: y - g0 < 0.7 });
    }
    const allOn = new Proxy({}, { get: (_, e) => (typeof e === "string" ? { state: "on", attributes: { brightness: 255 } } : undefined) });
    const covered = k._upDownwardLight ? k._upDownwardLight(allOn, known, 0, new THREE.Color(), true) : new Set();   // up and down is all such a lamp gives, as in _lampLight
    for (let i = known.length; i--;) { const { ent, L } = known[i]; if (L && (covered.has(L) || !L.fm && covered.has(ent))) known.splice(i, 1); }
    for (const u of k._outdoor || []) {
      const sheen = u.style === "sheen" && u.pts.children.length === 1;
      if (u.item && covered.has(u.item)) continue;
      if (u.ent.some((e) => covered.has(e)) && !(u.style === "sheen" && u.ent.some((e) => k._lampM.get(e)?.arm?.some((a) => a.far)))) continue;
      if (sheen && !(k._isHidden && k._isHidden("lamp", u.ent[0]))) { known.push({ ent: u.ent[0], b: 1, pos: k._outdoorAt(u, new THREE.Vector3()), colour: white, br: 1, outdoor: true, style: u.style }); continue; }
      if (!u.p || !u.p.length || u.p.length > 2 || u.p.length > 1 && /list|slinga|string|strip/i.test(u.style || "") || k._isHidden && k._isHidden("lamp", u.ent[0])) continue;
      const force = /cold|whiteWall/.test(u.style || ""), rg = force && k._spotGrad ? k._spotGrad(u).g * Math.PI / 180 : null;   // a floodlight counts where it hits the ground, as in _lampLight
      known.push({ ent: u.ent[0], b: 1, pos: k._outdoorAt(u, new THREE.Vector3()), spotAimDir: rg == null ? null : new THREE.Vector3(Math.sin(rg) * 0.6, -0.8, -Math.cos(rg) * 0.6), colour: white, br: 1, outdoor: true, force, style: u.style });
    }
    const seen = new Set();
    for (const r of k._room || []) {
      const without = (r.light || []).filter((e) => !(k._lampM && (k._lampM.has(e) || (k._lampFm || []).some(([q]) => q === e))));
      if (!without.length || !Array.isArray(r.box) || seen.has(r.light.join())) continue;
      seen.add(r.light.join());   // rooms that share their lamps have them once, as when they are lit
      const [x1, z1, x2, z2] = r.box, g0 = floorOf(r);
      known.push({ ent: without[0], b: Math.min(without.length, 4), pos: new THREE.Vector3((x1 + x2) / 2, g0 + 1.9, (z1 + z2) / 2), colour: white, br: 1, roof: true, small: false, room: true });
    }
    return k._lightPoints ? k._lightPoints(allOn, known, null) : [];
  }

  modified(direct) {
    if (!this.turnedOn) return;
    const light = this._light();
    const keyName = JSON.stringify([this.modeKey, this.k._storey ?? null, ...Object.values({...this.k._data?.planItems,...this.k._fmStorage}).filter(f=>["worktop","sinkUnit","kitchenIsland"].includes(f.type)), light.map((l) => [l.ent, Math.round(l.stream), l.p.length, l.p[0]])]);
    if (keyName === this.keyName) return;
    this.keyName = keyName;
    clearTimeout(this.time);
    this.time = setTimeout(() => this._send(light), direct ? 0 : 150);
  }

  _send(light) {
    const k = this.k;
    const room = (k._room || []).filter((r) => Array.isArray(r.box) && r.box.length === 4 && (k._storey == null || (r.storey || 0) === k._storey)).map((r) => {
      const t = targetValue(r.nameLabel, r.id, this.own, r.type || r.roomType, this._use(r));
      return { id: r.id, nameLabel: r.nameLabel, box: r.box, floor: floorOf(r), storey: r.storey || 0, rv: t.lx, type: t.type, poly: r.poly, outdoor: r.outdoor };
    });
    this._roomInfo = room;
    this._estimate = light.some((l) => l.estimated);
    const place = (l) => { const i = room.findIndex((r) => r.box === l.rect); return i >= 0 ? i : room.findIndex((r) => r.box.every((v, j) => v === l.rect[j])); };   // rooms above each other can have the same outline
    const jl = light.map((l) => ({ outdoor: l.outdoor, roof: l.roof, p: l.p, stream: l.stream, I: intensity(l), room: l.rect ? place(l) : -1, hidden: !l.outdoor && !!l.rect && place(l) < 0 })).filter((l) => !l.hidden);   // a lamp on a storey that is not shown

    if (this.modeKey === "now") { const isOn = new Set(jl.filter((l) => !l.outdoor).map((l) => l.room)); for (let i = 0; i < room.length; i++) if (!isOn.has(i)) { room[i].turnedOff = true; room[i].rv = 0; } }
    const zones = [];
    for (const l of light) if (l.outdoor && l.p.length <= 2 && l.type !== "list" && l.p[0][1] >= 0.8) {
      const t = OUTDOOR.find(([re]) => re.test(l.ent || "")) || [null, ...OUTDOOR_STD];
      zones.push({ x: l.p[0][0], z: l.p[0][2], rv: t[2], type: t[1] });
    }
    const maps = [];
    for (const storey of new Set(room.map((r) => r.storey))) {   // one map for each storey, on its own floor
      const x1 = Math.min(...room.map((r) => r.box[0])), z1 = Math.min(...room.map((r) => r.box[1])), x2 = Math.max(...room.map((r) => r.box[2])), z2 = Math.max(...room.map((r) => r.box[3]));
      const step = Math.max(0.2, Math.max(x2 - x1, z2 - z1) / 200);
      maps.push({ id: "indoor" + (storey || ""), storey, indoor: true, x0: x1, z0: z1, step, nx: Math.ceil((x2 - x1) / step), nz: Math.ceil((z2 - z1) / step) });
    }
    if (zones.length) {
      const m = ZONE_R + 0.5, x1 = Math.min(...zones.map((z) => z.x)) - m, z1 = Math.min(...zones.map((z) => z.z)) - m, x2 = Math.max(...zones.map((z) => z.x)) + m, z2 = Math.max(...zones.map((z) => z.z)) + m;
      const step = Math.max(0.4, Math.max(x2 - x1, z2 - z1) / 160);
      maps.push({ id: "outdoor", indoor: false, x0: x1, z0: z1, step, nx: Math.ceil((x2 - x1) / step), nz: Math.ceil((z2 - z1) / step) });
    }
    this._count = light.length;
    if (!light.length) { this.nr++; this._clear(); this.res = null; this._showEmpty(); return; }
    const counters = Object.values({...k._data?.planItems,...k._fmStorage})
      .filter(f=>["worktop","sinkUnit","kitchenIsland"].includes(f.type))
      .map(f=>({x:f.x,z:f.z,y:f.y+f.m[2]/100,w:f.m[0]/200,d:f.m[1]/200,
        c:Math.cos(f.aimDir*Math.PI/180),s:Math.sin(f.aimDir*Math.PI/180)}));
    this.darkWalls=[];
    for (const l of light) {
      if (!l.outdoor || l.p.length!==1 || !k._vsk || this.darkWalls.length>=4) continue;
      const p=new THREE.Vector3(...l.p[0]);
      const wall=k._vsk.surfaceFor(l.ent,p).wall;
      if (!wall) continue;
      let lx=0;
      for (const source of light) if (source.outdoor) for (const pos of source.p) {
        const delta=new THREE.Vector3(...pos).sub(wall.point);
        lx+=intensity(source)/source.p.length*Math.max(0,delta.dot(wall.n))/Math.max(.25,delta.length())**3;
      }
      const target=OUTDOOR.find(([re])=>re.test(l.ent))?.[2] ?? OUTDOOR_STD[1];
      if (lx<IS_DARK*target) this.darkWalls.push({point:wall.point,lx});
    }
    const job = { counters, nr: ++this.nr, maps, light: jl, room: room.map((r) => ({ box: r.box, floor: r.floor, storey: r.storey, rv: r.rv })), zones, walls: this._cells(room) };
    this._counts(true); this._t0 = performance.now();
    if (this.w) this.w.postMessage(job);
    else { const r = tallyLux(job); r.nr = job.nr; this._done(r); }
  }

  // the walls of the house, told in the rooms of this map (one storey, or all of them)
  _cells(room) {
    const C = cellsOf(this.k), to = C.rooms.map((r) => room.findIndex((q) => q.id === r.id && q.storey === r.storey)), out = [];
    for (let i = 0; i < C.list.length; i += SIZE) { const at = to[C.list[i + 5]]; if (at >= 0) { const c = C.list.slice(i, i + SIZE); c[5] = at; out.push(...c); } }
    return (this.cells = { list: Float32Array.from(out) }).list;
  }

  _done(r) {
    if (r.nr !== this.nr || !this.turnedOn || !this.k._scen) return;
    this.ms = Math.round(performance.now() - this._t0);
    this.res = r; this._counts(false);
    this._draw(); this._drawWalls(); this._labels(); this._summarize(); this._needShow();
    this.k.setAttribute && this.k.setAttribute("data-ljusniva", "klar");
    if (this.k._drawNow) this.k._drawNow();
  }

  _draw() {
    const k = this.k;
    for (const id in this.mesh) if (id !== "walls" && !this.res.maps[id]) this.mesh[id].visible = false;
    for (const id of Object.keys(this.res.maps)) {
      const K = this.res.maps[id], M = this.mesh[id];
      const P = id !== "outdoor" ? 5 : 4, W = K.nx * P, H = K.nz * P;
      let m = M;
      if (!m || m.userData.W !== W || m.userData.H !== H || m.parent !== k._scen) {
        if (m) this._away(m);
        const c = document.createElement("canvas"); c.width = W; c.height = H;
        const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false;
        const geo = new THREE.PlaneGeometry(1, 1), uv = geo.attributes.uv;
        for (let q = 0; q < uv.count; q++) uv.setY(q, 1 - uv.getY(q));
        m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
        m.rotation.x = -Math.PI / 2; m.renderOrder = 4; m.name = "ljusniva_" + id; m.userData = { W, H, c };
        k._scen.add(m); this.mesh[id] = m;
      }
      const x = m.userData.c.getContext("2d"), img = x.createImageData(W, H), d = img.data;
      for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
        const c = K.cls[((py / P) | 0) * K.nx + ((px / P) | 0)], o = (py * W + px) * 4;
        if (c === 1) {
          const st = (px + py) % 10 < 3;
          d[o] = st ? 34 : 112; d[o + 1] = st ? 46 : 134; d[o + 2] = st ? 72 : 172; d[o + 3] = st ? 225 : 120;
        } else if (c === 3) {
          const a = px % 8 - 4, b = py % 8 - 4, pr = a * a + b * b <= 3;
          d[o] = pr ? 255 : 214; d[o + 1] = pr ? 226 : 140; d[o + 2] = pr ? 160 : 40; d[o + 3] = pr ? 245 : 110;
        }
      }
      x.putImageData(img, 0, 0); m.material.map.needsUpdate = true;
      const floor = id !== "outdoor" ? this._floorY(K.storey) : 0;
      m.scale.set(K.nx * K.step, K.nz * K.step, 1);
      m.position.set(K.x0 + K.nx * K.step / 2, floor + (id === "outdoor" ? 0.05 : 0.04), K.z0 + K.nz * K.step / 2);
      m.visible = id === "outdoor" || K.storey === shownStorey(this.k);
    }
  }
  _drawWalls() {
    const k = this.k, old = this.mesh.walls; if (old) this._away(old); delete this.mesh.walls;
    const L = this.cells.list, storey = shownStorey(this.k), F = darkShape(L, this.res.walls.cls.map((c, i) => (this._roomInfo[L[i * SIZE + 5]].storey === storey ? c : 0))); if (!F.idx.length) return;
    const c = document.createElement("canvas"); c.width = c.height = 40;   // the diagonal lines of the floor, once around so that they meet
    const x = c.getContext("2d"), img = x.createImageData(40, 40), d = img.data;
    for (let i = 0; i < 1600; i++) { const st = (i % 40 + (i / 40 | 0)) % 20 < 6; d.set(st ? [34, 46, 72, 225] : [112, 134, 172, 120], i * 4); }
    x.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const m = this.mesh.walls = onWalls(k, F, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), "ljusniva_walls"); m.renderOrder = 4;
  }
  // dark walls in a room whose floor is bright enough: the floor alone does not show it
  _darkWalls(i) { const s = this.res.walls.room[i], b = this._assess(i); return !!b && b.c !== 1 && s.n > 0 && s.isDark / s.n > 0.5; }
  _floorY(storey) { const g = (this._roomInfo || []).filter((r) => r.storey === storey).map((r) => r.floor).sort((a, b) => a - b); return g.length ? g[g.length >> 1] : 0; }

  _assess(i) {
    const s = this.res.room[i], r = this._roomInfo[i];
    if (!r || !(r.rv > 0) || !s.n) return null;
    if (s.median < IS_DARK * r.rv) return { word: "too dark", c: 1 };
    if (s.isDark / s.n > 0.35) return { word: "dark in places", c: 1 };
    if (s.strongly / s.n > 0.2) return { word: "bright in places", c: 3 };
    return { word: "about right", c: 2 };
  }
  _cardName(n) { return String(n || "").replace(/\s*\(.*\)\s*/, "").trim(); }

  _labels() {
    for (const sp of this.signs) { sp.removeFromParent(); sp.material.map.dispose(); sp.material.dispose(); }
    this.signs = [];
    const k = this.k, sett = new Set(), itemList = [];
    this._roomInfo.forEach((r, i) => {
      const b = this._assess(i), surface = (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]), n = this._cardName(r.nameLabel);
      const walls = !!b && b.c === 2 && this._darkWalls(i);
      if (!b || r.storey !== shownStorey(this.k) || b.c === 2 && !walls || surface < 3 || sett.has(n)) return;
      sett.add(n); itemList.push({ r, b: walls ? { word: "dark walls", c: 1 } : b, n, surface });
    });
    for (const {point,lx} of this.darkWalls || []) {
      const sign=textSign(["≈ "+Math.round(lx)+" lx ↓"],{width:320,height:84,scale:1.6,frame:"#8fa7cf"});
      sign.position.copy(point);
      k._scen.add(sign); this.signs.push(sign);
    }
    this._multi = Math.max(0, itemList.length - 8);
    for (const { r, b, n } of itemList.sort((a, c) => c.surface - a.surface).slice(0, 8)) {
      const sp = textSign([`${n}: ${say(b.word)}`], { width: 420, height: 84, scale: 2.1, frame: b.c === 1 ? "#8fa7cf" : "#f2b45a" });
      sp.position.set((r.box[0] + r.box[2]) / 2, r.floor + 1.3, (r.box[1] + r.box[3]) / 2); sp.name = "ljusniva_skylt_" + r.id;
      k._scen.add(sp); this.signs.push(sp);
    }
  }

  need() {
    const out = [], sett = new Set();
    if (this.modeKey !== "max" || !this.res) return out;
    this._roomInfo.forEach((r, i) => {
      const b = this._assess(i), n = this._cardName(r.nameLabel);
      if (!b || b.word !== "too dark" || sett.has(n)) return;
      sett.add(n);
      const lm = (r.rv - this.res.room[i].median) * (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]) / 0.5;
      out.push({ n, lm: Math.max(50, Math.round(lm / 50) * 50) });
    });
    return out.sort((a, c) => c.lm - a.lm);
  }
  _needShow() {
    const el = this.box && this.box.querySelector(".sgln-bh"); if (!el) return;
    const l = this.need(); el.hidden = !l.length;
    el.querySelector("summary").textContent = say(l.length === 1 ? "Light is needed here ({n} room)" : "Light is needed here ({n} rooms)", { n: l.length });
    el.querySelector("ul").replaceChildren(...l.map((x) => Object.assign(document.createElement("li"), { textContent: say("{a}: about {n} lm more", { a: x.n, n: x.lm.toLocaleString(globalThis.sgLoc || "en-GB") }) })));
  }

  _clear() {
    for (const m of Object.values(this.mesh)) this._away(m);
    this.mesh = {};
    for (const sp of this.signs) { sp.removeFromParent(); sp.material.map.dispose(); sp.material.dispose(); }
    this.signs = [];
    if (this.k._drawNow) this.k._drawNow();
  }
  _away(m) { m.removeFromParent(); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); }

  _box() {
    const k = this.k, s = k.shadowRoot; if (!s) return;
    if (!s.querySelector("style[data-sgln]")) { const st = document.createElement("style"); st.dataset.sgln = ""; st.textContent = CSS; s.appendChild(st); }
    if (!this.box || !this.box.isConnected) {
      const el = (this.box = document.createElement("section"));
      el.className = "sgln"; el.setAttribute("aria-labelledby", "sgln-h");
      el.innerHTML = `<div class="sgln-topp"><h3 id="sgln-h"><button type="button" class="sgln-fall" data-sgln="fold" aria-expanded="true" aria-controls="sgln-in">${icon("pil-h")}<span>Light level<small class="sgln-kort" aria-live="polite"></small></span></button></h3><button type="button" data-sgln="close" aria-label="Stop showing Light level">✕</button></div>
        <p class="sgln-tryck" role="status" aria-live="polite"></p>
        <div id="sgln-in"><div class="sgln-val" role="group" aria-label="Compare">
          <button type="button" data-sgln="now" aria-pressed="true">With the lamps as they are now</button>
          <button type="button" data-sgln="max" aria-pressed="false">Everything on at max</button></div>
        <ul class="sgln-for" aria-label="Legend">
          <li><i class="m" aria-hidden="true"></i><span><b>Too dark</b> – blue-grey with diagonal stripes</span></li>
          <li><i class="l" aria-hidden="true"></i><span><b>About right</b> – no colour</span></li>
          <li><i class="s" aria-hidden="true"></i><span><b>Bright</b> – amber with dots</span></li></ul>
        <p class="sgln-status" role="status" aria-live="polite"></p>
        <details class="sgln-bh" hidden><summary></summary><ul></ul><small>Approximate lumens: what is missing up to the target × floor area / 0.5.</small></details>
        <div class="sgln-rv" role="group" aria-labelledby="sgln-rvt" hidden><span id="sgln-rvt"></span>
          <button type="button" data-sgln="rv-" aria-label="Lower the guide value">−</button><output aria-live="polite"></output>
          <button type="button" data-sgln="rv+" aria-label="Raise the guide value">+</button><button type="button" data-sgln="rv0">Standard</button></div>
        <p><small>Only the lamps' light is counted, not daylight. Guide values, not requirements; lumen is often estimated. Tap the floor or a wall for numbers.</small></p></div>`;
      el.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-sgln]"); if (!b) return;
        const v = b.dataset.sgln;
        if (v === "fold") return this._fold(b.getAttribute("aria-expanded") === "true");
        if (v.startsWith("rv")) { this._rvStep(v); return; }
        if (v === "close") { this.of(); const kn = k.shadowRoot.querySelector(".lgk"), t = kn && kn.offsetParent ? kn : k._canvas; if (t) t.focus({ preventScroll: true }); return; }
        if (v !== this.modeKey) { this.modeKey = v; for (const x of el.querySelectorAll(".sgln-val button")) x.setAttribute("aria-pressed", String(x.dataset.sgln === v)); this._pressText(""); this._rvShow(null); this.keyName = ""; this.modified(true); }
      });
      (s.querySelector(".ram") || s).appendChild(el);
      this._fold(k._frame_el.clientWidth < 700);   // in a small picture the box would hide the very floors it talks about
    }
    this.box.hidden = false;
  }
  _fold(shut) {
    const b = this.box.querySelector(".sgln-fall"); b.setAttribute("aria-expanded", String(!shut));
    this.box.querySelector("#sgln-in").hidden = shut; this.box.classList.toggle("hop", shut);
  }
  _short(t) { const e = this.box && this.box.querySelector(".sgln-kort"); if (e) e.textContent = t; }
  _notify(t) { const e = this.box && this.box.querySelector(".sgln-status"); if (e) e.textContent = t; }
  _pressText(t) { const e = this.box && this.box.querySelector(".sgln-tryck"); if (e) e.textContent = t; }
  _counts(ja) {
    if (!this.box) return;
    if (ja) { this.box.setAttribute("aria-busy", "true"); this._notify("Calculating …"); this._short(say("Calculating …")); this.k.setAttribute && this.k.setAttribute("data-ljusniva", "raknar"); }
    else this.box.removeAttribute("aria-busy");
  }
  _showEmpty() {
    if (this.box) this.box.removeAttribute("aria-busy");
    this._short("");
    this._notify(this.modeKey === "now" ? "No lights on – choose Everything on at max to plan." : "Finds no lamps in the model.");
    this.k.setAttribute && this.k.setAttribute("data-ljusniva", "tom");
  }
  _summarize() {
    const darken = [], strong = [], walls = [], sett = new Set(), turnedOff = new Set();
    this._roomInfo.forEach((r, i) => {
      const n = this._cardName(r.nameLabel); if (r.turnedOff) { turnedOff.add(n); return; }
      const b = this._assess(i); if (!b || sett.has(n)) return; sett.add(n);
      if (b.c === 1) darken.push(n); else if (b.c === 3) strong.push(n);
      if (this._darkWalls(i)) walls.push(n);
    });
    this._short([say(!darken.length ? "No room is too dark" : darken.length === 1 ? "{n} room too dark" : "{n} rooms too dark", { n: darken.length }), strong.length && say("{n} bright", { n: strong.length })].filter(Boolean).join(" · "));
    const part = [say(this.modeKey === "now" ? "With the lamps as they are now:" : "Everything on at max:")];
    part.push(darken.length ? say(darken.length === 1 ? "too dark in {n} room ({a})." : "too dark in {n} rooms ({a}).", { n: darken.length, a: darken.join(", ") }) : say("no room is too dark."));
    if (strong.length) part.push(say("Bright in {a}.", { a: strong.join(", ") }));
    if (walls.length) part.push(say("Dark walls in {a}.", { a: walls.join(", ") }));
    for (const n of sett) turnedOff.delete(n);
    if (turnedOff.size) part.push(say(turnedOff.size === 1 ? "{n} room is off and is not rated." : "{n} rooms are off and are not rated.", { n: turnedOff.size }));
    const z = this.res.zone; if (z.n) part.push(say(z.isDark / z.n > 0.5 ? (this.modeKey === "now" ? "Outside: dark around the lit outdoor lamps." : "Outside: dark around the outdoor lamps.") : (this.modeKey === "now" ? "Outside: about right around the lit outdoor lamps." : "Outside: about right around the outdoor lamps.")));
    this._notify(part.join(" "));
  }

  _pressOn(turnedOn) {
    const c = this.k._canvas; if (!c) return;
    if (!turnedOn) { if (this._downward) { c.removeEventListener("pointerdown", this._downward); c.removeEventListener("pointerup", this._up); } this._downward = null; return; }
    if (this._downward) return;
    let start = null;
    this._downward = (e) => { start = e.isPrimary ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; };
    this._up = (e) => { if (!start) return; const s = start; start = null; if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < 8 && performance.now() - s.t < 600) this.read(e.clientX, e.clientY); };
    c.addEventListener("pointerdown", this._downward); c.addEventListener("pointerup", this._up);
  }

  read(cx, cy) {
    const k = this.k; if (!this.res || !k._cam || !k._canvas) return "";
    const r = k._canvas.getBoundingClientRect(), ray = this._ray || (this._ray = new THREE.Raycaster());
    ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), k._cam);
    const hit = (y) => { const p = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), p) ? p : null; };
    const varde = (K, p) => { if (!K || !p) return null; const i = Math.floor((p.x - K.x0) / K.step), j = Math.floor((p.z - K.z0) / K.step); if (i < 0 || j < 0 || i >= K.nx || j >= K.nz) return null; const q = j * K.nx + i; return { lux: K.lux[q], room: K.room[q], cls: K.cls[q], rv: K.rv[q] }; };
    let v = null, outdoor = false, at = null;
    for (const K of Object.values(this.res.maps)) {
      if (K.id === "outdoor" || K.storey !== shownStorey(this.k)) continue; const p = hit(this._floorY(K.storey)), w = varde(K, p);
      if (w && w.room >= 0) { v = w; at = p; }
    }
    const wall = this._wallAt(ray.ray, at); if (wall) v = wall;
    if (!v || v.room < 0) { v = varde(this.res.maps.outdoor, hit(0)); outdoor = true; }
    let t;
    if (!v) t = "Light is not assessed here (outside the rooms and away from outdoor lamps).";
    else {
      const rv = outdoor ? null : this._roomInfo[v.room];
      const word = v.cls === 1 ? "too dark" : v.cls === 3 ? "bright" : v.cls === 2 ? "about right" : rv && rv.turnedOff ? "off, not assessed" : "not assessed";
      const n = outdoor ? "" : this._cardName(rv.nameLabel), place = (wall ? say("wall") + ", " : "") + (outdoor ? say(v.room === -2 ? "outside near a lamp" : "outdoor") : n + (rv.type && rv.type !== "room" && !n.toLowerCase().includes(rv.type) ? ` (${say(ROOM_LABELS[rv.type] ?? rv.type)})` : ""));
      const targetVal = (outdoor ? v.cls : v.rv > 0) ? ` · ${say("guide value {n} lx", { n: v.rv })}` : "";
      t = `≈ ${roundTo(v.lux)} lx · ${place}${targetVal} · ${say(word)}${this._estimate ? ` · ${say("estimated")}` : ""}`;
    }
    this._pressText(t);
    this._rvShow(v && !outdoor ? this._roomInfo[v.room] : null);
    return t;
  }

  _wallAt(ray, floor) {   // the wall under the finger, when it is in front of the floor
    const L = this.cells.list, W = this.res.walls, o = ray.origin, d = ray.direction, fit = wallFit(this.k), storey = shownStorey(this.k); let best = floor ? o.distanceTo(floor) : Infinity, at = -1;
    for (let i = 0; i < W.cls.length; i++) {
      const j = i * SIZE, nx = L[j + 3], nz = L[j + 4], down = d.x * nx + d.z * nz; if (down >= -1e-4 || this._roomInfo[L[j + 5]].storey !== storey) continue;
      const t = ((L[j] - o.x) * nx + (L[j + 2] - o.z) * nz) / down; if (t <= 0 || t >= best) continue;
      if (Math.abs(o.y + d.y * t - fit.y - L[j + 1] * fit.s) > L[j + 7] / 2 * fit.s || Math.abs((o.x + d.x * t - L[j]) * nz - (o.z + d.z * t - L[j + 2]) * nx) > L[j + 6] / 2) continue;
      if (openAt(this.k._throughWalls, { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t })) continue;
      best = t; at = i;
    }
    if (at < 0) return null;
    const room = L[at * SIZE + 5]; return { lux: W.lux[at], room, cls: W.cls[at], rv: this._roomInfo[room].rv * WALL_SHARE };
  }

  _use(r) { return useByArea(this.k._hass, this.k._data, r); }
  _rvShow(r) {
    const el = this.box && this.box.querySelector(".sgln-rv"); if (!el) return;
    const k = this.k, e = { ...this.own }; if (r) delete e[r.id];
    const std = r && targetValue(r.nameLabel, "", e, null, this._use(r)).lx;
    this._rvRoom = r && k.isAdmin() && k._others && std ? r : null; el.hidden = !this._rvRoom; if (!this._rvRoom) return;
    const lx = targetValue(r.nameLabel, r.id, this.own, null, this._use(r)).lx, n = this._cardName(r.nameLabel), q = (x) => el.querySelector(`[data-sgln="rv${x}"]`);
    el.firstChild.textContent = say(lx !== std ? "Guide value for {a} (standard {n} lx):" : "Guide value for {a}:", { a: n, n: std });
    el.querySelector("output").textContent = `${lx} lx`;
    q("-").setAttribute("aria-label", say("Lower the guide value for {a}", { a: n })); q("-").disabled = lx <= RV_STEP[0];
    q("+").setAttribute("aria-label", say("Raise the guide value for {a}", { a: n })); q("+").disabled = lx >= 1000;
    q("0").hidden = lx === std;
  }
  _rvStep(v) {
    const r = this._rvRoom; if (!r) return;
    const lx = targetValue(r.nameLabel, r.id, this.own, null, this._use(r)).lx, e = this.own = { ...this.own }, put = (o, of) => { for (const [id, x] of Object.entries(of || {})) if (x == null) delete o[id]; else o[id] = x; };
    if (v === "rv0") { delete e[r.id]; this.box.querySelector('[data-sgln="rv+"]').focus(); }
    else e[r.id] = v === "rv+" ? RV_STEP.find((x) => x > lx) || lx : RV_STEP.filter((x) => x < lx).pop() || lx;
    this._rvNew = { ...this._rvNew, [r.id]: e[r.id] ?? null };   // only the rooms that were changed here are saved
    this._pressText(""); this._rvShow(r); this.keyName = ""; this.modified();
    clearTimeout(this._rvTime);
    this._rvTime = setTimeout(async () => {
      const mine = this._rvNew; this._rvNew = null;
      try {
        const saved = await this.k._others("sg_riktvarden", (v) => { put(v, mine); }); put(this.own = { ...saved }, this._rvNew);
        this._pressText(say("Saved: {a} {n} lx.", { a: this._cardName(r.nameLabel), n: targetValue(r.nameLabel, r.id, this.own, null, this._use(r)).lx }));
        this.keyName = ""; this.modified();   // another screen may have changed other rooms
      } catch (err) { this._rvNew = { ...mine, ...this._rvNew }; this._pressText("Could not save the guide value."); }
    }, 700);
  }

  close() { this.strike(false); if (this.w) this.w.terminate(); if (this.box) this.box.remove(); }
}

export async function toggle(k, turnedOn) {
  if (!k._lightLevel) k._lightLevel = new LightLevel(k);
  await k._lightLevel.strike(turnedOn === undefined ? !k._lightLevel.turnedOn : turnedOn);
  return k._lightLevel.turnedOn;
}
