// #27 kärnan: föremål efter verkligheten (GENOMGANG "#26–#28 granskning", arkitektpunkt 4–5, UX-punkt 5).
// Ren data och geometri, inget gränssnitt (det ligger i fn/foremal.js). Kortet importerar lagerPa statiskt och lägger
// lagret på modellen innan scenen byggs – då fungerar ytor (7e), placering (lampor på den nya möbeln), .glb-export,
// tvillingfilen, Hitta och namn utan särskild kod.
//
// sg_foremal (HA frontend system data) = ett lager ovanpå den byggda modellen (Python-modellen/ritade huset förblir basen):
//   { "<fm_id>": { typ, namn, x, z, y, rikt, m: [b, d, h] (cm), f: ["#hex", "#hex"], lank?, ersatter? },   tillägg
//     "<modellens föremål>": { dold: true },                                                                dolt
//     "<modellens möbel>": { x, z, y, rikt },                                                               flyttad (#29a2)
//     "<fm_id>": { kopia: "<modellens möbel>", namn, x, z, y, rikt } }                                         kopia av modellens möbel (#29a2)
//   En modellmöbel = hus.json "mobler" (bygg.py Obj.mobel: möbel -> objektnamnen); saknas den (ritat/importerat hus) gissas
//   familjen ur namnen (stam/familj nedan). Flyttad/kopia: x, z = möbelns nya mitt (m), y = nya underkanten, rikt = vridning i
//   grader jämfört med modellen. Mitten och underkanten räknas ur modellens egna trianglar, så läget överlever en ombyggnad.
//   x, z = mitten (m), y = golvet under (m), rikt = vridning i grader (0 = framsidan mot söder, +z). ersatter = modellens
//   föremål som döljs av det nya ("Byt ut"). En platt karta (id → post) så att tvillingimporten kan slå ihop post för post.
// sg_katalog = egna katalogposter { "kat_<id>": { namn, typ, m, f, lank? } }. Katalogfilen (export/import) är öppen JSON:
//   { format: "sg-katalog", version: 1, skapad, foremal: [ { id, namn, typ, m, f, lank? } ] }
// Inbyggda typer = byggsatsen: formdelar efter mått och färg (fakta), inga nedladdade produktmodeller (licens).
// Produktlänkar sparas bara som referens – kortet kan inte läsa andras webbplatser (UX-punkt 5: ingen låtsad automatik).

import { LM_TYPER, LAMPFALT, giltigaLampfalt, lampDelar } from "./lampbygge.js";   // LM-4: lampor ur katalogen (fälten nr, seg, niva, hojd, ent)
import { UTE_TYPER, uteMallar } from "./utemallar.js";   // R6: tomtens saker i katalogen

export const FM_NYCKEL = "sg_foremal", KAT_NYCKEL = "sg_katalog";
export const KATALOG_FORMAT = "sg-katalog", KATALOG_VERSION = 1;
export const FM_ID = /^fm_[a-z0-9]{4,24}$/, KAT_ID = /^kat_[a-z0-9]{4,24}$/;
const MODELL_RE = /^[\w.-]{1,120}$/;
const HEX = /^#[0-9a-f]{6}$/i;
const URL_RE = /^https?:\/\/[^\s"<>]{1,290}$/i;

// byggsatsen: typ → namn, grupp, standardmått [bredd, djup, höjd] i cm, färger [huvud, andra], mall, var den står
//   lage: "golv" (står på golvet), "yta" (står på närmaste översida: bord, byrå, TV-bänk), "tak" (hänger i taket)
export const TYPER = {
  soffa:      { namn: "Soffa", grupp: "Möbler", m: [200, 90, 80], f: ["#5b6475", "#2a2a2a"], mall: "soffa", lage: "golv" },
  fatolj:     { namn: "Fåtölj", grupp: "Möbler", m: [85, 85, 80], f: ["#7a6a58", "#2a2a2a"], mall: "soffa", lage: "golv" },
  soffbord:   { namn: "Soffbord", grupp: "Möbler", m: [110, 60, 45], f: ["#b08a5a", "#3a3a3a"], mall: "bord", lage: "golv" },
  matbord:    { namn: "Matbord", grupp: "Möbler", m: [180, 90, 74], f: ["#c9a77c", "#c9a77c"], mall: "bord", lage: "golv" },
  skrivbord:  { namn: "Skrivbord", grupp: "Möbler", m: [140, 70, 74], f: ["#e8e4dc", "#3a3a3a"], mall: "bord", lage: "golv" },
  stol:       { namn: "Stol", grupp: "Möbler", m: [45, 50, 85], f: ["#d8cbb5", "#3a3a3a"], mall: "stol", lage: "golv" },
  sang:       { namn: "Säng", grupp: "Möbler", m: [160, 210, 100], f: ["#f1f0ea", "#8a8f99"], mall: "sang", lage: "golv" },
  bokhylla:   { namn: "Bokhylla", grupp: "Möbler", m: [80, 30, 200], f: ["#f2f0ea", "#f2f0ea"], mall: "hylla", lage: "golv" },
  byra:       { namn: "Byrå", grupp: "Möbler", m: [80, 48, 80], f: ["#f2f0ea", "#d9d4c8"], mall: "lador", lage: "golv" },
  garderob:   { namn: "Garderob", grupp: "Möbler", m: [100, 60, 200], f: ["#f2f0ea", "#e3dfd5"], mall: "dorrar", lage: "golv" },
  tvbank:     { namn: "TV-bänk", grupp: "Möbler", m: [180, 40, 45], f: ["#2f2f33", "#3d3d42"], mall: "bank", lage: "golv" },
  matta:      { namn: "Matta", grupp: "Möbler", m: [200, 300, 1], f: ["#b9ab95", "#8a7d68"], mall: "matta", lage: "golv" },
  golvlampa:  { namn: "Golvlampa", grupp: "Belysning", m: [40, 40, 160], f: ["#efe6d2", "#2a2a2a"], mall: "lampa", lage: "golv" },
  bordslampa: { namn: "Bordslampa", grupp: "Belysning", m: [25, 25, 45], f: ["#efe6d2", "#2a2a2a"], mall: "lampa", lage: "yta" },
  pendel:     { namn: "Taklampa (pendel)", grupp: "Belysning", m: [40, 40, 70], f: ["#2a2a2a", "#2a2a2a"], mall: "pendel", lage: "tak" },
  plafond:    { namn: "Plafond", grupp: "Belysning", m: [35, 35, 10], f: ["#f4f4f4", "#d0d0d0"], mall: "plafond", lage: "tak" },
  vaxt:       { namn: "Krukväxt", grupp: "Övrigt", m: [40, 40, 100], f: ["#3f7a3a", "#c46a3a"], mall: "vaxt", lage: "golv" },
  tv:         { namn: "TV", grupp: "Övrigt", m: [123, 7, 72], f: ["#111111", "#2a2a2a"], mall: "tv", lage: "yta" },
  vitvara:    { namn: "Kyl, frys eller vitvara", grupp: "Övrigt", m: [60, 65, 185], f: ["#e9ecef", "#9aa0a6"], mall: "dorrar", lage: "golv" },
  lada:       { namn: "Eget föremål (låda)", grupp: "Övrigt", m: [60, 60, 60], f: ["#9aa0a6", "#9aa0a6"], mall: "lada", lage: "golv" },
  ...UTE_TYPER, ...LM_TYPER,
};
export const GRUPPER = ["Möbler", "Belysning", "Övrigt", "Utomhus"];

// modellens namn → typ (för "Byt ut": formen gissas ur namnet, måtten ur lådan)
export function gissaTyp(n) {
  const s = String(n || "").toLowerCase();
  const par = [[/staket|spalje|insynsskydd/, "staket"], [/^tuja/, "barrtrad"], [/parasoll/, "parasoll"], [/klotgrill|grill_klot/, "klotgrill"], [/stigplatta|plattor/, "plattor"], [/odlingslada|blomlada|sandlada/, "pallkrage"],
    [/fatolj|fåtölj/, "fatolj"], [/kyl|frys|disk|tvatt|tork|spis|ugn/, "vitvara"], [/byra|byrå|lador|nattduks|kommod/, "byra"], [/soffbord/, "soffbord"],
    [/soffa/, "soffa"], [/matbord/, "matbord"], [/skrivbord/, "skrivbord"], [/bord/, "soffbord"], [/stol/, "stol"], [/sang|säng/, "sang"], [/hylla/, "bokhylla"],
    [/garderob|skap|skåp/, "garderob"], [/tv_bank|tvbank|bank/, "tvbank"], [/matta/, "matta"], [/golvlampa/, "golvlampa"], [/bordslampa/, "bordslampa"],
    [/vaxt|växt|kruka/, "vaxt"], [/(^|_)tv(_|$)/, "tv"]];
  for (const [re, t] of par) if (re.test(s)) return t;
  return "lada";
}

// ---------- validering ----------
const tal = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
const typAv = (x) => (typeof x.typ === "string" && Object.prototype.hasOwnProperty.call(TYPER, x.typ) ? TYPER[x.typ] : null);
function giltigaMatt(m, t) { return Array.isArray(m) && m.length === 3 && m.every((v, i) => tal(v, 0.5, t.linje && !i ? 5000 : 2000)); }
const lampfalt = (x, t, ent) => giltigaLampfalt(x, ent && (!!t.lm || t.grupp === "Belysning"), !!t.lm);
function giltigaFarger(f) { return Array.isArray(f) && f.length >= 1 && f.length <= 2 && f.every((c) => typeof c === "string" && HEX.test(c)); }

const namnFel = (x) => (typeof x.namn !== "string" || !x.namn.trim() || x.namn.length > 60) && "namnet saknas eller är för långt";
// true eller en kort orsak (tvillingimporten räknar orsakerna)
export function giltigForemal(id, x) {
  if (typeof id !== "string" || /^(__proto__|constructor|prototype)$/.test(id)) return "felaktigt id";
  if (!x || typeof x !== "object" || Array.isArray(x)) return "posten är inte ett objekt";
  if (x.dold === true) return MODELL_RE.test(id) && Object.keys(x).length === 1 ? true : "felaktigt dolt föremål";
  const lage = () => (!tal(x.x, -1000, 1000) || !tal(x.z, -1000, 1000) || !tal(x.y, -20, 50) ? "läget är inte tal" : !tal(x.rikt, -3600, 3600) ? "vridningen är inte ett tal" : true);
  if (!FM_ID.test(id) && MODELL_RE.test(id) && "rikt" in x && !("typ" in x)) {   // modellens möbel, flyttad
    if (Object.keys(x).some((k) => !["x", "z", "y", "rikt"].includes(k))) return "okänt fält";
    return lage();
  }
  if (!FM_ID.test(id)) return "felaktigt föremåls-id";
  if ("kopia" in x) {
    if (typeof x.kopia !== "string" || !MODELL_RE.test(x.kopia) || FM_ID.test(x.kopia)) return "felaktig kopia";
    if (namnFel(x)) return namnFel(x);
    if (Object.keys(x).some((k) => !["kopia", "namn", "x", "z", "y", "rikt"].includes(k))) return "okänt fält";
    return lage();
  }
  const t = typAv(x); if (!t) return "okänd typ";
  if (namnFel(x)) return namnFel(x);
  if (!tal(x.x, -1000, 1000) || !tal(x.z, -1000, 1000) || !tal(x.y, -20, 50)) return "läget är inte tal";
  if (!tal(x.rikt, -3600, 3600)) return "vridningen är inte ett tal";
  if (!giltigaMatt(x.m, t)) return "måtten är inte tre tal (cm)";
  if (!giltigaFarger(x.f)) return "färgerna är inte #rrggbb";
  const lf = lampfalt(x, t, true); if (lf !== true) return lf;
  if ("lank" in x && !(typeof x.lank === "string" && URL_RE.test(x.lank))) return "länken är inte en wannadress";
  if ("ersatter" in x && !(typeof x.ersatter === "string" && MODELL_RE.test(x.ersatter))) return "felaktigt ersatt föremål";
  if (Object.keys(x).some((k) => !["typ", "namn", "x", "z", "y", "rikt", "m", "f", "lank", "ersatter", ...LAMPFALT].includes(k))) return "okänt fält";
  return true;
}
export function giltigKatalogpost(id, x) {
  if (!KAT_ID.test(id)) return "felaktigt katalog-id";
  if (!x || typeof x !== "object" || Array.isArray(x)) return "posten är inte ett objekt";
  const t = typAv(x); if (!t) return "okänd typ";
  if (namnFel(x)) return namnFel(x);
  const lf = lampfalt(x, t, false); if (lf !== true) return lf;   // katalogen delas med andra hus: ingen koppling
  if (!giltigaMatt(x.m, t)) return "måtten är inte tre tal (cm)";
  if (!giltigaFarger(x.f)) return "färgerna är inte #rrggbb";
  if ("lank" in x && !(typeof x.lank === "string" && URL_RE.test(x.lank))) return "länken är inte en wannadress";
  if (Object.keys(x).some((k) => !["typ", "namn", "m", "f", "lank", ...LAMPFALT].includes(k))) return "okänt fält";
  return true;
}
// data från källan: bara giltiga poster följer med (en trasig post stoppar inte resten)
export function normLager(v) {
  const ut = {};
  if (v && typeof v === "object" && !Array.isArray(v)) for (const [id, x] of Object.entries(v)) if (giltigForemal(id, x) === true) ut[id] = x;
  return ut;
}
export function normKatalog(v) {
  const ut = {};
  if (v && typeof v === "object" && !Array.isArray(v)) for (const [id, x] of Object.entries(v)) if (giltigKatalogpost(id, x) === true) ut[id] = x;
  return ut;
}
export const nyttId = (pre = "fm_") => pre + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// det som inte får döljas eller bytas ut: väggar, golv, tak, öppningar, lampornas armaturer, sådant med entitet (portar, lås, TV)
const EJ_DOLJ = /^(vagg|golv|tak|mark|fonster|altandorr|dorr|ytterdorr|garageport|sockel|bil|trad_|glas|lampa_|takarm_|kronan_|armatur_|sno|dack_|zb_|ent_)/;
// en möbel i modellen är ofta flera föremål: mobel_tv_soffa_n + _ben + _dyna, mobel_tv_bank + _fog + _lucka_0 … Familjen =
// stammen och allt som bara har delord efter den (inte n/s/ö/v eller nummer först – de skiljer olika möbler åt).
const DEL = new Set(["ben", "dyna", "dynor", "ram", "handtag", "inre", "lucka", "luckor", "faste", "skarm", "botten", "sida", "sidor", "skiva", "fot", "fog", "sockel",
  "bak", "galler", "huv", "lock", "kant", "knopp", "front", "kudde", "sits", "rygg", "arm", "stang", "kupa", "fjader", "topp", "hylla", "hyllor"]);
const arDelar = (rest) => { const t = rest.split("_"); return DEL.has(t[0]) && t.every((w) => DEL.has(w) || /^\d+$/.test(w)); };
export function stam(n) {
  const t = String(n || "").split("_");
  for (let i = 2; i < t.length; i++) if (arDelar(t.slice(i).join("_"))) return t.slice(0, i).join("_");   // minst två ord kvar (utekok_skiva är en egen möbel)
  return n;
}
// #29a2: modellens möbler ur hus.json "mobler" (objektnamn -> möbel). Saknas listan gäller namnen (stam/familj).
function mobelIndex(d) {
  if (!d || !d.mobler || typeof d.mobler !== "object") return null;
  if (!d._mobAv) {
    const m = new Map(), finns = new Set((d.objekt || []).map((o) => o.n));
    for (const [g, l] of Object.entries(d.mobler)) if (Array.isArray(l)) for (const n of l) if (finns.has(n) && !m.has(n)) m.set(n, g);
    Object.defineProperty(d, "_mobAv", { value: m, enumerable: false });
  }
  return d._mobAv;
}
const egen = (o, n) => Object.prototype.hasOwnProperty.call(o, n) && Array.isArray(o[n]);   // aldrig toString m.fl. ur lagrade id:n
export function mobelAv(d, n) { const m = mobelIndex(d); return (m && (m.get(n) || (egen(d.mobler, n) && n))) || stam(n); }
export function familj(d, n) {
  const mi = mobelIndex(d);
  if (mi) {
    const g = egen(d.mobler, n) ? n : mi.get(n);
    if (g) return d.mobler[g].filter((x) => mi.get(x) === g);
  }
  let s = stam(n);
  if (s !== n && !(d.objekt || []).some((o) => o.n === s)) s = n;   // stammen måste vara ett eget föremål, annars bara föremålet självt
  const ut = [];
  for (const o of d.objekt || []) if (o.n === s || (o.n.startsWith(s + "_") && arDelar(o.n.slice(s.length + 1)))) ut.push(o.n);
  return ut;
}
export function kanDoljas(d, n) {   // lampan på byrån (en del av möbeln) får stå kvar, men en TV eller annat med entitet döljs inte
  if (!n || !MODELL_RE.test(n) || FM_ID.test(n)) return false;
  const f = familj(d, n), lamp = (d.krokar && d.krokar.lampobjekt) || {};
  return f.some((x) => kanDoljaEn(d, x)) && f.every((x) => kanDoljaEn(d, x) || x in lamp);
}
// #29a2: flytta, vrida och kopiera: allt i en möbel ur hus.json "mobler" (även TV:n och lampan på byrån), annars som Dölj.
// Väggar, golv, tak, dörrar och fönster flyttas aldrig.
const EJ_FLYTT = /^(vagg|golv_|tak_|mark|fonster|altandorr|dorr|ytterdorr|garageport|sockel)/;
export function kanFlyttas(d, n) {
  if (!n || !MODELL_RE.test(n) || FM_ID.test(n)) return false;
  const mi = mobelIndex(d), g = mobelAv(d, n), f = familj(d, g);
  if (!f.length) return false;
  if (!(mi && egen(d.mobler, g))) return kanDoljas(d, g);
  const fast = new Set([...(d.grupper && d.grupper.tak || []), ...(d.grupper && d.grupper.vagg || [])]);
  for (const o of d.oppningar || []) for (const x of o.objekt || []) fast.add(x);
  for (const r of d.rum || []) { fast.add(r.golv); for (const x of r.fonster || []) fast.add(x); }
  return f.every((x) => !EJ_FLYTT.test(x) && !fast.has(x));
}
function kanDoljaEn(d, n) {
  if (EJ_DOLJ.test(n)) return false;
  if (!d._ejDolj) {
    const s = new Set([...(d.grupper && d.grupper.tak || []), ...(d.grupper && d.grupper.vagg || [])]);
    for (const o of d.oppningar || []) for (const x of o.objekt || []) s.add(x);
    for (const x of Object.keys((d.krokar && d.krokar.lampobjekt) || {})) s.add(x);
    for (const x of Object.keys(d.klickbara || {})) s.add(x);
    for (const t of d.tv || []) for (const x of t.obj || []) s.add(x);
    const e = d.entiteter || {};
    for (const x of Object.values(e.garageport || {})) s.add(x);
    if (e.las_objekt) s.add(e.las_objekt);
    for (const r of d.rum || []) { s.add(r.golv); for (const f of r.fonster || []) s.add(f); }
    Object.defineProperty(d, "_ejDolj", { value: s, enumerable: false });
  }
  return !d._ejDolj.has(n);
}

// ---------- geometri: formdelar → trianglar i hus.json-format ({p: cm, i: index}) ----------
class Nat {
  constructor() { this.p = []; this.i = []; }
  v(x, y, z) { this.p.push(x, y, z); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
}
// formdelarna i lokala meter (x bredd, y upp från golvet, z djup; framsidan mot +z), färg "a" eller "b"
const mn = (v) => Math.max(0.005, v);   // små mått i en mall får aldrig ge inverterade lådor
const lada = (x, y, z, b, h, d, c = "a") => ({ f: "lada", x, y, z, b: mn(b), h: mn(h), d: mn(d), c });
const cyl = (x, y, z, r1, r2, h, c = "a", n = 14) => ({ f: "cyl", x, y, z, r1: mn(r1), r2: mn(r2), h: mn(h), c, n });
const klot = (x, y, z, r, c = "a") => ({ f: "klot", x, y, z, r, c });

function rita(nat, del, T) {
  if (del.f === "lada") {
    const { x, y, z } = del, hb = del.b / 2, hd = del.d / 2;
    const v = [];
    for (const [dx, dy, dz] of [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]) v.push(nat.v(...T(x + dx * hb, y + dy * del.h, z + dz * hd)));
    nat.quad(v[0], v[1], v[2], v[3]); nat.quad(v[4], v[7], v[6], v[5]);   // botten (nedåt), topp (uppåt)
    nat.quad(v[3], v[2], v[6], v[7]); nat.quad(v[1], v[0], v[4], v[5]);   // fram, bak
    nat.quad(v[2], v[1], v[5], v[6]); nat.quad(v[0], v[3], v[7], v[4]);   // höger, vänster
  } else if (del.f === "cyl") {
    const n = del.n, ner = [], upp = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      ner.push(nat.v(...T(del.x + c * del.r1, del.y, del.z + s * del.r1)));
      upp.push(nat.v(...T(del.x + c * del.r2, del.y + del.h, del.z + s * del.r2)));
    }
    const mn = nat.v(...T(del.x, del.y, del.z)), mu = nat.v(...T(del.x, del.y + del.h, del.z));
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n;
      nat.quad(ner[j], ner[k], upp[k], upp[j]);
      nat.i.push(mn, ner[k], ner[j], mu, upp[j], upp[k]);
    }
  } else if (del.f === "klot") {
    const LA = 7, LO = 12, rad = [];
    for (let i = 0; i <= LA; i++) {
      const t = (i / LA) * Math.PI, y = -Math.cos(t), rr = Math.sin(t), r = [];
      for (let k = 0; k < LO; k++) { const a = (k / LO) * Math.PI * 2; r.push(nat.v(...T(del.x + Math.cos(a) * rr * del.r, del.y + del.r + y * del.r, del.z + Math.sin(a) * rr * del.r))); }
      rad.push(r);
    }
    for (let i = 0; i < LA; i++) for (let k = 0; k < LO; k++) { const j = (k + 1) % LO; nat.quad(rad[i][j], rad[i][k], rad[i + 1][k], rad[i + 1][j]); }
  }
}

const MATT_MONSTER = 0.005;   // minsta måttet i en mall (mn)
// mallarna: (b, d, h i meter, tak = husets takhöjd d.takhojd – rum med annan takhöjd följs inte än) → formdelar
const MALL = {
  lada: (b, d, h) => [lada(0, 0, 0, b, h, d)],
  matta: (b, d, h, tak, lyft = 0) => { const t = lyft + Math.max(0.005, h); return [lada(0, 0, 0, b, t, d), lada(0, t, 0, Math.max(0.01, b - 0.16), MATT_MONSTER, Math.max(0.01, d - 0.16), "b")]; },   // lyft: ligger på en annan matta (mattLager)
  soffa(b, d, h) {
    const ben = 0.08, sit = Math.min(0.45, h * 0.56), arm = Math.min(0.2, b * 0.14), rygg = Math.min(0.24, d * 0.28), ax = b / 2 - arm / 2;
    const ut = [lada(0, ben, 0, b, sit - 0.12 - ben, d), lada(0, sit - 0.12, rygg / 2, b - 2 * arm - 0.01, 0.12, d - rygg - 0.02, "a"),
      lada(0, sit - 0.12, -(d / 2 - rygg / 2), b, h - sit + 0.12, rygg), lada(-ax, sit - 0.12, 0, arm, Math.max(0.05, (h - sit) * 0.55 + 0.12), d), lada(ax, sit - 0.12, 0, arm, Math.max(0.05, (h - sit) * 0.55 + 0.12), d)];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) ut.push(lada(sx * (b / 2 - 0.06), 0, sz * (d / 2 - 0.06), 0.05, ben, 0.05, "b"));
    return ut;
  },
  bord(b, d, h) {
    const t = Math.min(0.04, h * 0.2), ut = [lada(0, h - t, 0, b, t, d)];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) ut.push(lada(sx * (b / 2 - 0.07), 0, sz * (d / 2 - 0.07), 0.05, h - t, 0.05, "b"));
    return ut;
  },
  stol(b, d, h) {
    const sit = Math.min(0.46, h * 0.54), ut = [lada(0, sit - 0.04, 0, b, 0.04, d, "a"), lada(0, sit, -(d / 2 - 0.02), b, h - sit, 0.04, "a")];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) ut.push(lada(sx * (b / 2 - 0.03), 0, sz * (d / 2 - 0.03), 0.035, sit - 0.04, 0.035, "b"));
    return ut;
  },
  sang(b, d, h) {
    const ram = Math.min(0.3, h * 0.35), madr = Math.min(0.2, h * 0.25), gavel = 0.06;
    return [lada(0, 0.05, gavel / 2, b, ram - 0.05, d - gavel, "b"), lada(0, ram, gavel / 2, b - 0.04, madr, d - gavel - 0.04, "a"),
      lada(0, 0, -(d / 2 - gavel / 2), b, h, gavel, "b"), lada(0, ram + madr, -(d / 2 - gavel - 0.25), b * 0.8, 0.12, 0.4, "a")];
  },
  hylla(b, d, h) {
    const t = 0.02, ut = [lada(-(b / 2 - t / 2), 0, 0, t, h, d), lada(b / 2 - t / 2, 0, 0, t, h, d), lada(0, 0, -(d / 2 - 0.005), b, h, 0.01)];
    const n = Math.max(1, Math.round(h / 0.36));
    for (let k = 0; k <= n; k++) ut.push(lada(0, Math.min(h - t, (k * h) / n - (k === n ? t : 0)), 0.005, b - 2 * t, t, d - 0.01));
    return ut;
  },
  lador(b, d, h) {
    const sock = 0.08, ut = [lada(0, sock, -0.01, b, h - sock, d - 0.02), lada(0, 0, -0.03, b - 0.04, sock, d - 0.06, "b")];
    const n = Math.max(1, Math.round((h - sock) / 0.22));
    for (let k = 0; k < n; k++) ut.push(lada(0, sock + 0.01 + (k * (h - sock)) / n, d / 2 - 0.01, b - 0.02, (h - sock) / n - 0.02, 0.02, "b"));
    return ut;
  },
  dorrar(b, d, h) {
    const sock = 0.06, n = Math.max(1, Math.round(b / 0.55)), ut = [lada(0, 0, -0.01, b, h, d - 0.02)];
    for (let k = 0; k < n; k++) ut.push(lada(-b / 2 + (k + 0.5) * (b / n), sock, d / 2 - 0.01, b / n - 0.015, h - sock - 0.01, 0.02, "b"));
    return ut;
  },
  bank(b, d, h) {
    const ben = Math.min(0.1, h * 0.25), ut = [lada(0, ben, -0.01, b, h - ben, d - 0.02)], n = Math.max(1, Math.round(b / 0.6));
    for (let k = 0; k < n; k++) ut.push(lada(-b / 2 + (k + 0.5) * (b / n), ben + 0.02, d / 2 - 0.01, b / n - 0.015, h - ben - 0.04, 0.02, "b"));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) ut.push(lada(sx * (b / 2 - 0.05), 0, sz * (d / 2 - 0.05), 0.04, ben, 0.04, "b"));
    return ut;
  },
  lampa(b, d, h) {   // golv- och bordslampa: fot, stav, skärm (en tredjedel av höjden, avsmalnande uppåt)
    const r = Math.min(b, d) / 2, sk = Math.min(h * 0.4, Math.max(0.12, r * 1.3)), fot = Math.max(0.08, r * 0.7);
    return [cyl(0, 0, 0, fot, fot, Math.max(0.015, h * 0.03), "b"), cyl(0, 0, 0, 0.012, 0.012, h - sk * 0.7, "b", 8), cyl(0, h - sk, 0, r, r * 0.72, sk, "a")];
  },
  pendel(b, d, h, tak) {   // h = från taket ner till kupans underkant
    const r = Math.min(b, d) / 2, ku = Math.min(h * 0.6, Math.max(0.12, r * 0.9)), y0 = tak - h;
    return [cyl(0, tak - 0.03, 0, 0.06, 0.06, 0.03, "b"), cyl(0, y0 + ku, 0, 0.005, 0.005, h - ku - 0.03, "b", 6), cyl(0, y0, 0, r, Math.max(0.03, r * 0.25), ku, "a")];
  },
  plafond(b, d, h, tak) { const r = Math.min(b, d) / 2; return [cyl(0, tak - h, 0, r * 0.9, r, h, "a", 18)]; },
  vaxt(b, d, h) {
    const r = Math.min(b, d) / 2, kr = Math.min(0.4, h * 0.3);
    return [cyl(0, 0, 0, r * 0.55, r * 0.7, kr, "b"), klot(0, kr * 0.7, 0, Math.max(0.05, Math.min(r, (h - kr * 0.7) / 2)), "a"),
      ...(h - kr > 2.2 * r ? [cyl(0, kr, 0, 0.015, 0.015, h - kr - 2 * r + 0.05, "b", 6), klot(0, h - 2 * r, 0, r, "a")] : [])];
  },
  tv(b, d, h) {
    const fot = Math.min(0.08, h * 0.12);
    return [lada(0, 0, 0, Math.min(b * 0.4, 0.35), 0.015, Math.max(d, 0.18), "b"), lada(0, 0.015, -0.01, 0.06, fot, 0.03, "b"), lada(0, fot, 0, b, h - fot, Math.min(d, 0.06), "a")];
  },
};

Object.assign(MALL, uteMallar({ lada, cyl, klot }));

const matNamn = (hex) => "fm_" + hex.slice(1).toLowerCase();
// en post → ett föremål i hus.json-format: { n, fm: true, d: [ { m, p, i } ] } + materialen som behövs
// matta = { lyft, niva } ur mattLager: höjden över golvet och ordningen i djupled (del.po → polygonOffset i kortet)
export function byggObjekt(id, f, takhojd = 2.5, matta = null) {
  const t = TYPER[f.typ] || TYPER.lada, [b, d, h] = f.m.map((v) => v / 100);
  const fa = (f.f && f.f[0]) || t.f[0], fb = (f.f && f.f[1]) || fa;
  const vr = ((f.rikt || 0) * Math.PI) / 180, c = Math.cos(vr), s = Math.sin(vr);
  const T = (lx, ly, lz) => [Math.round((f.x + lx * c + lz * s) * 1000) / 10, Math.round((f.y + ly) * 1000) / 10, Math.round((f.z - lx * s + lz * c) * 1000) / 10];
  const nat = { a: new Nat(), b: new Nat() };
  if (t.lm) {
    const l = lampDelar(f.typ, f), fin = (v) => Math.round(v * 10000) / 100;   // små delar: tiondels millimeter
    for (const k of ["a", "b"]) for (let i = 0, q = l[k]; i < q.length; i += 3) nat[k].i.push(nat[k].v(fin(f.x + q[i] * c + q[i + 2] * s), fin(f.y + q[i + 1]), fin(f.z - q[i] * s + q[i + 2] * c)));
  } else for (const del of MALL[t.mall](b, d, h, takhojd, matta ? matta.lyft : 0)) rita(nat[del.c === "b" ? "b" : "a"], del, T);
  const delar = [], material = {};
  for (const [k, hex] of [["a", fa], ["b", fb]]) {
    if (!nat[k].i.length) continue;
    const m = matNamn(hex); material[m] = { c: hex.toLowerCase() };
    const e = !f.ent && delar.find((x) => x.m === m);   // kopplad lampa: bara den lysande delen (a) tänds, så delarna hålls isär
    if (e) { const o = e.p.length / 3; for (const q of nat[k].p) e.p.push(q); for (const q of nat[k].i) e.i.push(q + o); }   // inte push(...): en lång slinga har fler tal än ett anrop tar
    else delar.push(Object.assign({ m, p: nat[k].p, i: nat[k].i }, matta ? { po: matta.niva + (k === "b" ? 1 : 0) } : {}, f.ent && k === "b" ? { mork: true } : {}));
  }
  return { o: { n: id, fm: true, d: delar }, material };
}

// ytterkanterna (cm) för objektens punkter: [x1, y1, z1, x2, y2, z2] (N13-7e: fanns i två kopior)
function ram(os) {
  let x1 = Infinity, y1 = Infinity, z1 = Infinity, x2 = -Infinity, y2 = -Infinity, z2 = -Infinity;
  for (const o of os) for (const { p } of o.d || []) for (let i = 0; i < p.length; i += 3) { x1 = Math.min(x1, p[i]); x2 = Math.max(x2, p[i]); y1 = Math.min(y1, p[i + 1]); y2 = Math.max(y2, p[i + 1]); z1 = Math.min(z1, p[i + 2]); z2 = Math.max(z2, p[i + 2]); }
  return [x1, y1, z1, x2, y2, z2];
}
// ---------- mattor underst (#29a) ----------
// Två mattor på samma golv hade sina ytor på exakt samma höjd och flimrade. Ordningen räknas fram, den sparas inte: den största
// ligger underst (en mindre matta under en större skulle inte synas), lika stora i den ordning de lades till. En matta som
// ligger på en annan höjs med den undres tjocklek. Modellens egna mattor (gymmets) ligger alltid underst.
export function fastaMattor(objekt) {
  const ut = [];
  for (const o of objekt || []) {
    if (o.fm || !/matta/i.test(o.n || "")) continue;
    const [x1, y1, z1, x2, y2, z2] = ram([o]);
    if (y2 - y1 > 3 || (x2 - x1) * (z2 - z1) < 5000) continue;
    ut.push({ x: (x1 + x2) / 200, z: (z1 + z2) / 200, rikt: 0, b: (x2 - x1) / 100, d: (z2 - z1) / 100, y: y1 / 100, topp: y2 / 100, niva: 0 });
  }
  return ut;
}
function overlappar(p, q) {   // två vridna rektanglar i planet (separerande axlar); kant i kant räknas inte
  const ax = (r) => { const v = ((r.rikt || 0) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v); return [[c, -s, r.b / 2], [s, c, r.d / 2]]; }, P = ax(p), Q = ax(q), dx = q.x - p.x, dz = q.z - p.z;
  for (const [nx, nz] of [...P, ...Q]) {
    const rad = [...P, ...Q].reduce((s, [x, z, h]) => s + Math.abs(x * nx + z * nz) * h, 0);
    if (Math.abs(dx * nx + dz * nz) > rad - 0.001) return false;
  }
  return true;
}
export function mattLager(lager, fasta = []) {   // -> { id: { lyft (m), niva } }
  const lagda = fasta.slice(), ut = {};
  const m = Object.entries(lager).filter(([, f]) => f.typ === "matta").sort(([i, f], [j, g]) => g.m[0] * g.m[1] - f.m[0] * f.m[1] || (i < j ? -1 : 1));
  for (const [id, f] of m) {
    const r = { x: f.x, z: f.z, rikt: f.rikt, b: f.m[0] / 100, d: f.m[1] / 100, y: f.y, niva: 1 }; let lyft = 0;
    for (const u of lagda) if (Math.abs(u.y - r.y) < 0.1 && overlappar(u, r)) { lyft = Math.max(lyft, u.topp - r.y + 0.002); r.niva = Math.max(r.niva, u.niva + 2); }
    r.topp = r.y + lyft + Math.max(0.005, f.m[2] / 100) + MATT_MONSTER;
    lagda.push(r); ut[id] = { lyft, niva: Math.min(r.niva, 15) };
  }
  return ut;
}

// ---------- modellens möbler: flytta, vrida, kopiera (#29a2) ----------
// originalet (före flytten) av ett föremål: lagerPa sparar dem på modellen den lämnar ut
export const orgObjekt = (d, n) => (d && d._fmOrg && d._fmOrg.get(n)) || ((d && d.objekt) || []).find((o) => o.n === n) || null;
// möbelns mitt, underkant och mått i modellen (meter; b längs x, d längs z, rikt 0 = som i modellen)
export function mobelMatt(d, g) {
  const [x1, y1, z1, x2, y2, z2] = ram(familj(d, g).map((n) => orgObjekt(d, n)).filter(Boolean));
  if (!(x2 >= x1)) return null;
  return { x: (x1 + x2) / 200, z: (z1 + z2) / 200, y: y1 / 100, b: (x2 - x1) / 100, d: (z2 - z1) / 100, h: (y2 - y1) / 100 };
}
// punkt i modellens läge -> nytt läge (cm in, cm ut): vrid runt möbelns mitt, flytta mitten och underkanten (samma vridning som byggObjekt)
export function flyttare(m, f) {
  const v = ((f.rikt || 0) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v), cx = m.x * 100, cz = m.z * 100, nx = f.x * 100, nz = f.z * 100, dy = (f.y - m.y) * 100;
  return (x, y, z) => { const lx = x - cx, lz = z - cz; return [Math.round((nx + lx * c + lz * s) * 10) / 10, Math.round((y + dy) * 10) / 10, Math.round((nz - lx * s + lz * c) * 10) / 10]; };
}
function flyttaDelar(o, T) {
  return (o.d || []).map((del) => {
    const p = new Array(del.p.length);
    for (let i = 0; i < p.length; i += 3) { const q = T(del.p[i], del.p[i + 1], del.p[i + 2]); p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; }
    return Object.assign({}, del, { p });
  });
}
// en kopia av modellens möbel = ett eget föremål (eget id och nät, inget av originalets namn: ingen lampa, TV eller sensor följer med)
export function kopiaObjekt(d, id, f) {
  const m = mobelMatt(d, f.kopia); if (!m) return null;
  const T = flyttare(m, f), delar = [];
  for (const n of familj(d, f.kopia)) { const o = orgObjekt(d, n); if (o) delar.push(...flyttaDelar(o, T)); }
  return delar.length ? { n: id, fm: true, kopia: f.kopia, d: delar } : null;
}

// lagret på modellen (rent: modellen som kommer in ändras inte – den delas mellan kort på samma sida)
// -> { d, namn: {id: namn}, dolda: Set, antal }
const MAX_LAMPOR = 5000;   // ljuspunkter i alla tillagda lampor tillsammans (en inläst fil får inte låsa skärmen)
export function lagerPa(d, lager) {
  const poster = Object.entries(normLager(lager));
  if (!d || !poster.length) return { d, namn: {}, dolda: new Set(), antal: 0, flyttade: {} };
  const dolda = new Set(), namn = {}, nya = [], koppl = {}, material = Object.assign({}, d.material), tak = d.takhojd || 2.5;
  for (const [id, f] of poster) {
    const n = f.dold ? id : f.ersatter;   // hela familjen (soffan med ben och dynor)
    if (n && kanDoljas(d, n)) for (const x of familj(d, n)) if (kanDoljaEn(d, x)) dolda.add(x);
  }
  // flyttade modellmöbler: delarna byts mot flyttade kopior (samma namn – lampan, TV:n och sensorerna följer med), originalen sparas
  const flytt = new Map(), org = new Map(), flyttade = {};
  for (const [g, f] of poster) {
    if (f.dold || f.typ || f.kopia || FM_ID.test(g) || !kanFlyttas(d, g) || mobelAv(d, g) !== g) continue;
    const m = mobelMatt(d, g); if (!m) continue;
    const T = flyttare(m, f);
    for (const n of familj(d, g)) if (!dolda.has(n)) flytt.set(n, T);
    flyttade[g] = { fran: m, till: { x: f.x, z: f.z, y: f.y, rikt: f.rikt } };
  }
  let objekt0 = d.objekt, lampor = d.lampor, utelampor = d.utelampor;
  if (flytt.size) {
    objekt0 = d.objekt.map((o) => { const T = flytt.get(o.n); if (!T) return o; org.set(o.n, o); return Object.assign({}, o, { d: flyttaDelar(o, T) }); });
    lampor = (d.lampor || []).map((l) => { const T = flytt.get(l.objekt); if (!T) return l; const q = T(l.x * 100, l.y * 100, l.z * 100); return Object.assign({}, l, { x: q[0] / 100, y: q[1] / 100, z: q[2] / 100 }); });
  }
  // R6: ljuspunkterna ute som sitter på saken (lekstugan, spaljéns slinga) följer med; ett läge man själv sparat gäller före
  const F = Object.entries(flyttade).filter(([g]) => d.mobelnamn && g in d.mobelnamn).map(([, { fran: m, till }]) => ({ m, T: flyttare(m, till) }));
  if (F.length && utelampor) utelampor = utelampor.map((u) => {
    let n = 0; const p = u.p.map((q) => { const f = F.find(({ m }) => Math.abs(q[0] - m.x) <= m.b / 2 + 0.15 && Math.abs(q[2] - m.z) <= m.d / 2 + 0.15 && q[1] >= m.y - 0.05 && q[1] <= m.y + m.h + 0.15); if (!f) return q; n++; return f.T(q[0] * 100, q[1] * 100, q[2] * 100).map((v) => v / 100); });
    return n ? Object.assign({}, u, { p }) : u;
  });
  const plats = { studsmatta: "trampolin" }, uteplatser = F.length && d.uteplatser && d.uteplatser.map((u) => {   // "vid lekstugan" flyttar med lekstugan
    const f = flyttade[plats[u.id] || u.id]; if (!f || !u.box) return u; const x = f.till.x - f.fran.x, z = f.till.z - f.fran.z; return Object.assign({}, u, { box: [u.box[0] + x, u.box[1] + z, u.box[2] + x, u.box[3] + z] });
  });
  const kvar = objekt0.filter((o) => !dolda.has(o.n)), mattor = mattLager(Object.fromEntries(poster.filter(([, f]) => f.typ)), fastaMattor(kvar));
  const dOrg = org.size ? Object.assign({}, d, { _fmOrg: org }) : d;   // kopior av en flyttad möbel utgår från modellens läge
  let lampN = 0;
  for (const [id, f] of poster) {
    if (f.dold || !FM_ID.test(id)) continue;
    if (f.kopia) {
      const o = kopiaObjekt(dOrg, id, f);
      if (o) { nya.push(o); namn[id] = f.namn; }
      continue;
    }
    if (TYPER[f.typ].lm && (lampN += f.seg || 1) > MAX_LAMPOR) { if (lampN - (f.seg || 1) <= MAX_LAMPOR) console.warn(`sg-hus-3d: fler än ${MAX_LAMPOR} tillagda lampor, resten ritas inte`); continue; }
    let b; try { b = byggObjekt(id, f, tak, mattor[id]); } catch (e) { console.error("sg-hus-3d: föremålet kunde inte ritas", id, e); continue; }   // ett trasigt föremål får inte ta med sig de andra
    const { o, material: m } = b;
    for (const k in m) if (!material[k]) material[k] = m[k];
    nya.push(o); namn[id] = f.namn; if (f.ent) koppl[id] = f.ent;
  }
  const objekt = kvar.concat(nya), ut = Object.assign({}, d, { objekt, material, lampor }, utelampor ? { utelampor } : {}, uteplatser ? { uteplatser } : {},
    Object.keys(koppl).length ? { krokar: Object.assign({}, d.krokar, { lampobjekt: Object.assign({}, d.krokar && d.krokar.lampobjekt, koppl) }) } : {});   // LM-4: glöd, ljus och tryck som husets egna lampor
  if (org.size) Object.defineProperty(ut, "_fmOrg", { value: org, enumerable: false });   // exporten (.glb) och tvillingen får inte med originalen
  return { d: ut, namn, dolda, antal: nya.length, flyttade };
}

// katalogfilen: egna poster → öppen JSON, och tillbaka (bara giltiga poster; id:n görs om om de krockar)
export function katalogFil(egna) {
  return { format: KATALOG_FORMAT, version: KATALOG_VERSION, skapad: new Date().toISOString(), om: "Egna föremål för sg-hus-3d: typ (byggsatsens form), mått i cm [bredd, djup, höjd], färger #rrggbb, länk som referens.",
    typer: Object.keys(TYPER), foremal: Object.entries(egna).map(([id, x]) => Object.assign({ id }, x)) };
}
export function lasKatalogFil(t) {
  if (!t || t.format !== KATALOG_FORMAT) return { fel: "Filen är inte en katalogfil (format sg-katalog)." };
  if (!Number.isInteger(t.version) || t.version > KATALOG_VERSION) return { fel: "Katalogfilen har en version som kortet inte förstår." };
  if (!Array.isArray(t.foremal)) return { fel: "Katalogfilen saknar listan foremal." };
  const ut = {}; let fel = 0;
  for (const p of t.foremal.slice(0, 500)) {
    if (!p || typeof p !== "object") { fel++; continue; }
    const { id, ...x } = p, nid = KAT_ID.test(id) && !(id in ut) ? id : nyttId("kat_");
    if (giltigKatalogpost(nid, x) === true) ut[nid] = x; else fel++;
  }
  return { poster: ut, fel };
}
