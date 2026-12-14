// Egna ytor (PLAN-3D fas 7e): "ta ett kort på ditt golv".
// Alla ser ytorna; bara admin får knappen Ytor: tryck på golv, vägg, fasad, tak eller en möbeldel → panelen Utseende med
// materialbibliotek, Ta ett kort / Välj en bild och Återställ. Fotot görs sömlöst (halvförskjutning + överton), ljuset jämnas
// ut (lågfrekvent ljusfall divideras bort) och förhandsvisas i 3D före Spara.
// Väggar och möbler är sammanslagna nät i modellen, så varje yta ritas som ett eget täcknät ur hus.json-rådata (plana UV i
// meter, några mm ut längs normalen) som hängs på originalnätet: synligheten ärvs, färgförhållandet (mörker, snö) följs och
// täcknätet göms när originalets färg avviker kraftigt (Värmekartan). Kortet ändras inte – trycket fångas med _tryckKrok.
// Lagring: bilden i HA:s mediamapp (local/sgytor, ≤ 512 px JPEG, visas med auth/sign_path), metadata i sg_ytor:
//   { v:1, ytor: { "golv:<rum>"|"vagg:<rum>"|"fasad"|"tak"|"del:<föremål>|<material>": { typ:"bib"|"foto", bib?, media?, skala, t } } }
import { THREE, esc, tal, duk } from "../oversikt.js";
import * as M from "./media.js";

const NYCKEL = "sg_ytor";
const MEDIA_RE = /^media-source:\/\/media_source\/local\/sgytor\/[A-Za-z0-9_-]{1,60}\.jpg$/;
const YTA_RE = /^(?:(?:golv|vagg):[\w-]{1,40}|fasad|tak|del:[\w-]{1,80}\|[\w-]{1,60})$/;
const S = 512;                       // texturens storlek (px)
const IKON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z" opacity=".35"/><path d="M18.4 2.6 21.4 5.6 12 15H9v-3zM4 20h16v2H4z"/></svg>';

// ---------- materialbiblioteket: ritas i canvas (inga filer, inga licenser) ----------
function slump(fro) { let a = fro >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${Math.max(0, Math.min(100, l))}%,${a})`;
function prickar(x, r, n, farg, max = 2) { x.fillStyle = farg; for (let i = 0; i < n; i++) { const s = 1 + r() * max; x.fillRect(r() * S, r() * S, s, s); } }
function brador(x, o) {   // golvbrädor i rader längs x, skarvar slumpade, sömlöst (raderna går runt kanten)
  const r = slump(o.fro || 7), h = S / o.n;
  for (let i = 0; i < o.n; i++) {
    let p = r() * S, kvar = S;
    while (kvar > 1) {
      const l = Math.min(kvar, S * (o.min || 0.35) + r() * S * 0.5), lj = o.l + (r() - 0.5) * o.v;
      for (const dx of [0, -S]) {
        const x0 = p + dx;
        x.fillStyle = hsl(o.h + (r() - 0.5) * 4, o.s, lj); x.fillRect(x0, i * h, l, h);
        x.strokeStyle = hsl(o.h, o.s, lj - 9, 0.35); x.lineWidth = 1;
        for (let k = 0; k < 5; k++) { const y = i * h + 2 + r() * (h - 4); x.beginPath(); x.moveTo(x0, y); x.bezierCurveTo(x0 + l / 3, y + (r() - 0.5) * 6, x0 + 2 * l / 3, y + (r() - 0.5) * 6, x0 + l, y); x.stroke(); }
        x.fillStyle = hsl(o.h, o.s, o.l - 28, 0.8); x.fillRect(x0 + l - 1, i * h, 2, h);
      }
      p = (p + l) % S; kvar -= l;
    }
    x.fillStyle = hsl(o.h, o.s, o.l - 30, 0.85); x.fillRect(0, i * h, S, 2);
  }
}
function plattor(x, o) {   // kakel/klinker: n × n plattor med fog
  const r = slump(o.fro || 3), t = S / o.n;
  x.fillStyle = o.fog; x.fillRect(0, 0, S, S);
  for (let i = 0; i < o.n; i++) for (let j = 0; j < o.n; j++) {
    x.fillStyle = hsl(o.h, o.s, o.l + (r() - 0.5) * o.v); x.fillRect(i * t + o.f / 2, j * t + o.f / 2, t - o.f, t - o.f);
  }
  prickar(x, r, o.prickar || 600, hsl(o.h, o.s, o.l - 15, 0.25));
}
function brus(x, o) {   // betong, puts, matta: grundfärg + prickar i två toner
  const r = slump(o.fro || 5);
  x.fillStyle = hsl(o.h, o.s, o.l); x.fillRect(0, 0, S, S);
  prickar(x, r, o.n || 9000, hsl(o.h, o.s, o.l - o.v, 0.35), o.max || 2);
  prickar(x, r, o.n || 9000, hsl(o.h, o.s, o.l + o.v, 0.3), o.max || 2);
}
function panel(x, o) {   // stående panel: n brädor med not
  const r = slump(o.fro || 11), b = S / o.n;
  for (let i = 0; i < o.n; i++) {
    const lj = o.l + (r() - 0.5) * o.v; x.fillStyle = hsl(o.h, o.s, lj); x.fillRect(i * b, 0, b, S);
    x.strokeStyle = hsl(o.h, o.s, lj - 6, 0.3);
    for (let k = 0; k < 4; k++) { const xx = i * b + 3 + r() * (b - 6); x.beginPath(); x.moveTo(xx, 0); x.lineTo(xx + (r() - 0.5) * 4, S); x.stroke(); }
    x.fillStyle = hsl(o.h, o.s, o.l - 26, 0.9); x.fillRect(i * b, 0, 3, S);
    x.fillStyle = hsl(o.h, o.s, o.l + 10, 0.5); x.fillRect(i * b + 3, 0, 1, S);
  }
}
function tegel(x, o) {
  const r = slump(o.fro || 13), rader = 8, h = S / rader, n = 4, b = S / n;
  x.fillStyle = o.fog; x.fillRect(0, 0, S, S);
  for (let i = 0; i < rader; i++) for (let j = -1; j < n; j++) {
    const x0 = j * b + (i % 2 ? b / 2 : 0); x.fillStyle = hsl(o.h + (r() - 0.5) * 6, o.s, o.l + (r() - 0.5) * o.v);
    x.fillRect(x0 + 3, i * h + 3, b - 6, h - 6);
  }
  prickar(x, r, 2500, "rgba(0,0,0,0.18)");
}
function pannor(x, o) {   // takpannor: rader med skugga under varje rad, vågor för tegelpannor
  const rader = 8, h = S / rader, v = 8;
  for (let i = 0; i < rader; i++) {
    const g = x.createLinearGradient(0, i * h, 0, (i + 1) * h);
    g.addColorStop(0, hsl(o.h, o.s, o.l + 6)); g.addColorStop(0.85, hsl(o.h, o.s, o.l - 4)); g.addColorStop(1, hsl(o.h, o.s, o.l - 22));
    x.fillStyle = g; x.fillRect(0, i * h, S, h);
    for (let j = 0; j < v; j++) { const gg = x.createLinearGradient(j * S / v, 0, (j + 1) * S / v, 0); gg.addColorStop(0, "rgba(0,0,0,0.22)"); gg.addColorStop(0.5, "rgba(255,255,255,0.08)"); gg.addColorStop(1, "rgba(0,0,0,0.22)"); x.fillStyle = gg; x.fillRect(j * S / v, i * h, S / v, h); }
  }
}
function plat(x, o) { const n = 8, b = S / n; x.fillStyle = hsl(o.h, o.s, o.l); x.fillRect(0, 0, S, S); for (let i = 0; i < n; i++) { x.fillStyle = hsl(o.h, o.s, o.l + 14); x.fillRect(i * b, 0, 4, S); x.fillStyle = hsl(o.h, o.s, o.l - 10); x.fillRect(i * b + 4, 0, 3, S); } }
function vav(x, o) {   // tyg: fin korsväv
  brus(x, Object.assign({ n: 4000, max: 1 }, o));
  x.globalAlpha = 0.12; x.fillStyle = "#000"; for (let i = 0; i < S; i += 4) { x.fillRect(i, 0, 1, S); x.fillRect(0, i + 2, S, 1); } x.globalAlpha = 1;
}
function rand(x, o) { x.fillStyle = o.a; x.fillRect(0, 0, S, S); x.fillStyle = o.b; for (let i = 0; i < S; i += S / o.n) x.fillRect(i, 0, S / o.n / 2, S); prickar(x, slump(2), 3000, "rgba(0,0,0,0.05)"); }
function borstad(x, o) { const r = slump(17); x.fillStyle = hsl(o.h, o.s, o.l); x.fillRect(0, 0, S, S); for (let i = 0; i < 900; i++) { x.fillStyle = hsl(o.h, o.s, o.l + (r() - 0.5) * 14, 0.4); x.fillRect(0, r() * S, S, 1); } }

// skala = mönstrets bredd i meter (en textur), r = råhet i Ultra, typ = vilka ytor materialet föreslås för
const BIB = [
  { id: "ek", namn: "Ekparkett", typ: ["golv", "del"], skala: 1.2, r: 0.55, rita: (x) => brador(x, { h: 33, s: 42, l: 60, v: 10, n: 8 }) },
  { id: "ask", namn: "Askparkett", typ: ["golv"], skala: 1.2, r: 0.55, rita: (x) => brador(x, { h: 38, s: 30, l: 75, v: 7, n: 8, fro: 9 }) },
  { id: "laminat", namn: "Grått laminat", typ: ["golv"], skala: 1.6, r: 0.4, rita: (x) => brador(x, { h: 30, s: 8, l: 58, v: 8, n: 8, min: 0.7, fro: 4 }) },
  { id: "klinker", namn: "Grå klinker 60×60", typ: ["golv"], skala: 1.2, r: 0.35, rita: (x) => plattor(x, { h: 40, s: 4, l: 52, v: 5, n: 2, f: 4, fog: "#8e8b85" }) },
  { id: "klinker_svart", namn: "Mörk klinker 30×30", typ: ["golv"], skala: 1.2, r: 0.35, rita: (x) => plattor(x, { h: 220, s: 6, l: 24, v: 5, n: 4, f: 4, fog: "#55585e" }) },
  { id: "kakel", namn: "Vitt kakel 15×15", typ: ["golv", "vagg"], skala: 1.2, r: 0.15, rita: (x) => plattor(x, { h: 40, s: 10, l: 94, v: 2, n: 8, f: 3, fog: "#c9c6bf", prickar: 100 }) },
  { id: "betong", namn: "Slipad betong", typ: ["golv", "vagg"], skala: 2, r: 0.5, rita: (x) => brus(x, { h: 40, s: 4, l: 66, v: 6 }) },
  { id: "matta", namn: "Heltäckningsmatta", typ: ["golv"], skala: 0.6, r: 0.95, rita: (x) => brus(x, { h: 35, s: 18, l: 62, v: 8, n: 20000, max: 1 }) },
  { id: "vit", namn: "Målad vägg, vit", typ: ["vagg"], skala: 2, r: 0.85, rita: (x) => brus(x, { h: 40, s: 15, l: 94, v: 2, n: 4000 }) },
  { id: "gron", namn: "Målad vägg, grön", typ: ["vagg"], skala: 2, r: 0.85, rita: (x) => brus(x, { h: 105, s: 14, l: 68, v: 2, n: 4000 }) },
  { id: "bla", namn: "Målad vägg, blå", typ: ["vagg"], skala: 2, r: 0.85, rita: (x) => brus(x, { h: 210, s: 25, l: 70, v: 2, n: 4000 }) },
  { id: "tapet", namn: "Randig tapet", typ: ["vagg"], skala: 0.8, r: 0.85, rita: (x) => rand(x, { a: "#efe8d8", b: "#dcd3bf", n: 8 }) },
  { id: "panel_vit", namn: "Vit träpanel", typ: ["vagg", "fasad"], skala: 1.2, r: 0.7, rita: (x) => panel(x, { h: 40, s: 12, l: 92, v: 2, n: 9 }) },
  { id: "panel_rod", namn: "Faluröd panel", typ: ["fasad"], skala: 1.4, r: 0.8, rita: (x) => panel(x, { h: 4, s: 55, l: 34, v: 4, n: 10 }) },
  { id: "panel_gra", namn: "Grå panel", typ: ["fasad"], skala: 1.4, r: 0.75, rita: (x) => panel(x, { h: 210, s: 6, l: 55, v: 4, n: 10 }) },
  { id: "puts", namn: "Vit puts", typ: ["fasad", "vagg"], skala: 1.5, r: 0.9, rita: (x) => brus(x, { h: 40, s: 10, l: 90, v: 7, n: 16000, max: 3 }) },
  { id: "tegel", namn: "Rött tegel", typ: ["fasad", "vagg"], skala: 1, r: 0.85, rita: (x) => tegel(x, { h: 8, s: 45, l: 38, v: 8, fog: "#b8b0a2" }) },
  { id: "pannor_svart", namn: "Svarta betongpannor", typ: ["tak"], skala: 2.4, r: 0.7, rita: (x) => pannor(x, { h: 220, s: 6, l: 24 }) },
  { id: "pannor_rod", namn: "Röda tegelpannor", typ: ["tak"], skala: 2.4, r: 0.65, rita: (x) => pannor(x, { h: 10, s: 50, l: 40 }) },
  { id: "plat", namn: "Svart falsad plåt", typ: ["tak"], skala: 4, r: 0.4, m: 0.4, rita: (x) => plat(x, { h: 220, s: 6, l: 20 }) },
  { id: "valnot", namn: "Valnöt", typ: ["del"], skala: 1.2, r: 0.5, rita: (x) => brador(x, { h: 25, s: 35, l: 32, v: 6, n: 6, min: 0.8, fro: 21 }) },
  { id: "lack_vit", namn: "Vit lack", typ: ["del"], skala: 1, r: 0.3, rita: (x) => brus(x, { h: 40, s: 10, l: 95, v: 1, n: 1000 }) },
  { id: "metall_svart", namn: "Svart metall", typ: ["del"], skala: 0.5, r: 0.45, m: 0.6, rita: (x) => borstad(x, { h: 220, s: 5, l: 18 }) },
  { id: "tyg_gra", namn: "Grått tyg", typ: ["del"], skala: 0.3, r: 0.95, rita: (x) => vav(x, { h: 220, s: 5, l: 55, v: 6 }) },
  { id: "tyg_bla", namn: "Blått tyg", typ: ["del"], skala: 0.3, r: 0.95, rita: (x) => vav(x, { h: 215, s: 35, l: 40, v: 6 }) },
  { id: "lader", namn: "Brunt läder", typ: ["del"], skala: 0.5, r: 0.6, rita: (x) => brus(x, { h: 24, s: 45, l: 30, v: 5, n: 7000, max: 4 }) },
  { id: "altan_gra", namn: "Grånat altanträ", typ: ["del", "golv"], skala: 1.5, r: 0.8, rita: (x) => brador(x, { h: 35, s: 8, l: 55, v: 10, n: 9, min: 0.9, fro: 31 }) },
];
const BIBM = Object.fromEntries(BIB.map((b) => [b.id, b]));
const TYP = {
  golv: { namn: "golv", skala: 1, tips: "En golvbräda är ofta 14–20 cm bred, en klinkerplatta 30–60 cm. Räkna dem i rutan." },
  vagg: { namn: "vägg", skala: 1, tips: "Ett kakel är ofta 15 eller 20 cm. Ett A4-papper är 30 cm högt." },
  fasad: { namn: "fasad", skala: 2, tips: "En panelbräda är ca 12–15 cm bred." },
  tak: { namn: "tak", skala: 2, tips: "En takpanna är ca 30 cm bred." },
  del: { namn: "möbel", skala: 0.5, tips: "Ett A4-papper är 21 × 30 cm – lägg det bredvid och jämför." },
};
const MATNAMN = { tra: "trä", tyg: "tyg", stal: "metall", svart: "svart del", dorr: "vit del", betong: "betong", plattor: "plattor", grus: "grus", tegel: "tegel", marmor: "marmor", soffa: "klädsel", duk: "duk", kok_gra: "grå del", kok_grafit: "grafit", massing: "mässing", eldsten: "eldsten", fog_gra: "grå del", staket: "trä", jord: "jord", vaxt: "växt", forrad: "panel" };
function fargNamn(c) {   // "ljusgrå", "mörkblå" … för delar utan begripligt materialnamn (importerade möbler)
  if (!c) return "";
  const h = {}; c.getHSL(h); const d = h.h * 360;
  if (h.l > 0.85) return "vit"; if (h.l < 0.16) return "svart";
  const ljus = h.l > 0.62 ? "ljus" : h.l < 0.35 ? "mörk" : "";
  if (h.s < 0.15) return ljus + "grå";
  if (d < 15 || d >= 345) return ljus + "röd"; if (d < 45) return h.l < 0.5 ? "brun" : "beige"; if (d < 70) return h.l > 0.6 ? "beige" : "gul";
  if (d < 165) return ljus + "grön"; if (d < 255) return ljus + "blå"; if (d < 300) return "lila"; return "rosa";
}
const matNamn = (m, c) => MATNAMN[m] || (fargNamn(c) ? fargNamn(c) + " del" : String(m).replace(/_/g, " "));
const typAv = (key) => key.split(":")[0];

export function norm(v) {   // data från HA (även tvillingimporten): tvinga typer och tillåt bara våra egna mediasökvägar
  const ut = { v: 1, ytor: {} };
  for (const [k, e] of Object.entries((v && v.ytor) || {})) {
    if (!YTA_RE.test(k) || !e || typeof e !== "object") continue;
    const skala = Math.min(10, Math.max(0.05, Number(e.skala) || 1));
    if (e.typ === "bib" && BIBM[e.bib]) ut.ytor[k] = { typ: "bib", bib: e.bib, skala, t: String(e.t || "").slice(0, 30) };
    else if (e.typ === "foto" && MEDIA_RE.test(e.media)) ut.ytor[k] = { typ: "foto", media: e.media, skala, t: String(e.t || "").slice(0, 30) };
  }
  return ut;
}

// ---------- fotot → sömlös yta ----------
function jamnaLjus(c) {   // dividera bort lågfrekvent ljusfall: liten suddig kopia som facit för ljusheten
  const x = c.getContext("2d"), lag = document.createElement("canvas"); lag.width = lag.height = 6;
  const lx = lag.getContext("2d"); lx.imageSmoothingQuality = "high"; lx.drawImage(c, 0, 0, 6, 6);
  const stor = document.createElement("canvas"); stor.width = stor.height = S;
  const sx = stor.getContext("2d"); sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = "high"; sx.drawImage(lag, 0, 0, S, S);
  const L = sx.getImageData(0, 0, S, S).data, bild = x.getImageData(0, 0, S, S), d = bild.data;
  let sum = 0; for (let i = 0; i < L.length; i += 4) sum += 0.299 * L[i] + 0.587 * L[i + 1] + 0.114 * L[i + 2];
  const medel = sum / (S * S);
  for (let i = 0; i < d.length; i += 4) {
    const l = Math.max(6, 0.299 * L[i] + 0.587 * L[i + 1] + 0.114 * L[i + 2]), f = Math.min(2, Math.max(0.5, medel / l));
    d[i] = Math.min(255, d[i] * f); d[i + 1] = Math.min(255, d[i + 1] * f); d[i + 2] = Math.min(255, d[i + 2] * f);
  }
  x.putImageData(bild, 0, 0);
}
function somlos(c) {   // två pass (x, sedan y): bilden tonas mot sig själv förskjuten en halv bredd → kanterna möts
  const x = c.getContext("2d"), bild = x.getImageData(0, 0, S, S), w = S * 0.25, h2 = S / 2;
  const vikt = (i) => { const d = Math.min(i, S - 1 - i) / w; return d >= 1 ? 1 : d * d * (3 - 2 * d); };
  const V = new Float32Array(S); for (let i = 0; i < S; i++) V[i] = vikt(i);
  for (const ax of [0, 1]) {
    const a = bild.data, ut = new Uint8ClampedArray(a.length);
    for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) {
      const i = (y * S + xx) * 4, g = V[ax ? y : xx];
      const j = ax ? (((y + h2) % S) * S + xx) * 4 : (y * S + (xx + h2) % S) * 4;
      ut[i] = a[i] * g + a[j] * (1 - g); ut[i + 1] = a[i + 1] * g + a[j + 1] * (1 - g); ut[i + 2] = a[i + 2] * g + a[j + 2] * (1 - g); ut[i + 3] = 255;
    }
    bild.data.set(ut);
  }
  x.putImageData(bild, 0, 0);
}

const CSS = `.ytpanel{flex:1 1 100%;box-sizing:border-box;padding:2px 0 6px;color:var(--sg-text);font-size:var(--sg-fs)}
  .ytpanel[hidden]{display:none}
  .ytpanel h3{font-size:var(--sg-fs);margin:2px 0 4px}
  .ytpanel h3:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .ytpanel .ytnu{margin:0 0 6px;color:#d6def5}
  .ytpanel fieldset{border:1px solid var(--sg-kant-svag);border-radius:var(--sg-r);margin:0 0 8px;padding:4px 8px 8px;min-width:0}
  .ytpanel legend{padding:0 4px;color:#d6def5}
  .ytbib{contain:inline-size;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(104px,max-content);gap:6px;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x proximity;padding:2px 2px 8px}   /* en rad som rullar i sidled: panelen blir låg och 3D-förhandsvisningen syns ovanför (livekoll 2026-12-06) */
  .ytbib button{scroll-snap-align:start}
  .ytbib button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 4px;min-height:44px;font:inherit;font-size:var(--sg-fs-s);line-height:1.2;color:var(--sg-text);cursor:pointer}
  .ytbib img{width:56px;height:56px;border-radius:6px;border:1px solid rgba(255,255,255,.4)}
  .ytpanel .ovrad button[aria-pressed="true"],.ytbib button[aria-pressed="true"]{background:#3a3420;color:var(--sg-text);border:2px solid var(--sg-aktiv)}
  .ytbib button[aria-pressed="true"] span::before{content:"✓ " / ""}
  .ytk{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0}
  .ytpanel button{min-height:44px;min-width:44px;padding:0 12px;font:inherit;color:var(--sg-text);cursor:pointer}
  .ytpanel button:disabled{opacity:.55;cursor:default}
  .ytpanel button:focus-visible,.ytpanel input:focus-visible,.ytpanel select:focus-visible,.ytutsnitt:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .ytpanel label{display:inline-flex;align-items:center;gap:6px;min-height:44px}
  .ytpanel input[type=range]{width:150px;min-height:44px;accent-color:var(--sg-aktiv)}
  .ytpanel input[type=checkbox]{width:22px;height:22px;accent-color:var(--sg-aktiv)}
  .ytpanel input[type=number],.ytpanel select{min-height:44px;box-sizing:border-box;border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);border:1px solid var(--sg-kant);font:inherit;padding:0 8px;color-scheme:var(--sg-schema)}
  .ytpanel input[type=number]{width:90px}
  .ytfoto{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-start}
  .ytutsnitt{width:320px;max-width:100%;height:auto;flex:0 0 auto;touch-action:none;cursor:grab;border-radius:var(--sg-r);border:2px solid var(--sg-aktiv);background:#0b0f1c;display:block}
  .ytpanel canvas{position:static;inset:auto}
  .ytprov{width:128px;height:128px;border-radius:var(--sg-r);border:1px solid rgba(255,255,255,.4);display:block}
  .ytsida{display:grid;gap:4px;flex:1 1 240px;min-width:0}
  .ytsida p{margin:0;color:#d6def5;line-height:1.4}
  .ytrum{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:0 10px}
  @media (prefers-reduced-motion:reduce){.ytpanel *{transition:none!important}}`;

export default {
  async start(ctx) {
    this.k = ctx.kort; this.admin = !!ctx.admin;
    this.data = { v: 1, ytor: {} }; this.lager = new Map(); this.texC = new Map(); this.bibC = new Map(); this.urlC = new Map();
    this.pa = false; this.vald = null; this.steg = null; this.forhand = null; this.foto = null;
    const k = this.k, scen = k._scen;
    // färgen följer originalet (mörker, snö, markering); scenens onBeforeRender körs före sorteringen, så synligheten gäller samma bild
    this.fore = scen.onBeforeRender;
    scen.onBeforeRender = (...a) => { this.folj(); if (this.fore) this.fore.apply(scen, a); };
    if (this.admin) this.byggRad();
    await this.hamta();
    if (this.stopp_) return;
    try {
      const K = await k._kalla(), av = K.folj ? K.folj(NYCKEL, (v) => { this.data = norm(v); this.tillampa(); }) : null;
      if (this.stopp_) { if (av) av(); } else this.avFolj = av;
    } catch (e) { k._fel("egna ytor (följa ändringar)", e); }
  },
  stopp() {
    const k = this.k;
    this.stopp_ = true;
    if (this.avFolj) try { this.avFolj(); } catch (e) {}
    if (k._scen && k._scen.onBeforeRender && this.fore !== undefined) k._scen.onBeforeRender = this.fore || (() => {});
    if (k._tryckKrok === this.krok) k._tryckKrok = null;
    if (this.tangent) k._canvas.removeEventListener("keydown", this.tangent);
    clearTimeout(this.forT); clearTimeout(this.markT); clearTimeout(this.stm);
    this.avbrytForhand(true); this.foto = null;
    this.markeraAv();
    for (const key of [...this.lager.keys()]) this.taBort(key);
    for (const t of this.texC.values()) Promise.resolve(t).then((x) => x && x.dispose()).catch(() => {});
    for (const b of this.bibC.values()) if (b.tex) b.tex.dispose();
    if (this.admin) k._ovTaBort("ytor");
    k._ritaNu();
  },

  // ---------- data ----------
  hass() { return this.k._hassLive || this.k._hass; },
  async hamta() {
    try { this.data = norm(await this.k._lasa(NYCKEL)); } catch (e) { console.warn("sg-hus-3d ytor: kunde inte läsa sg_ytor", e); }
    await this.tillampa();
  },
  async skriv(andra) {   // läs om → ändra → skriv (en annan skärm kan ha skrivit under tiden)
    this.data = await this.k._andra(NYCKEL, (v) => { andra(v.ytor); }, norm);
    await this.tillampa();
  },
  async laddaUpp(blob) {
    const media = await M.laddaUpp(this.hass(), "sgytor", blob, "yta_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + ".jpg");
    if (!media || !MEDIA_RE.test(media)) throw new Error("oväntat svar från HA");
    return media;
  },
  async rensaMedia(media) {   // filen tas bort först när ingen yta använder den längre
    if (!media || Object.values(this.data.ytor).some((e) => e.media === media)) return;
    await M.taBort(this.hass(), media);
    this.texC.delete(media);
  },
  async bildUrl(media) {
    const c = this.urlC.get(media); if (c && c.t > Date.now()) return c.u;
    const u = await M.bildUrl(this.hass(), "sgytor", media);
    this.urlC.set(media, { u, t: Date.now() + 50 * 60e3 });
    return u;
  },

  // ---------- texturer ----------
  bibCanvas(id) {
    let b = this.bibC.get(id);
    if (!b) { b = {}; this.bibC.set(id, b); }
    if (!b.c) { const c = document.createElement("canvas"); c.width = c.height = S; BIBM[id].rita(c.getContext("2d")); b.c = c; }
    return b;
  },
  tumme(id) {
    const b = this.bibCanvas(id);
    if (!b.url) { const t = duk(112); t.getContext("2d").drawImage(b.c, 0, 0, S * 0.5, S * 0.5, 0, 0, 112, 112); b.url = t.toDataURL("image/png"); if (!b.tex) b.c = null; }
    return b.url;
  },
  forbered(tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = Math.min(8, (this.k._renderer && this.k._renderer.capabilities.getMaxAnisotropy()) || 1); tex.needsUpdate = true; return tex; },
  bibTex(id) { const b = this.bibCanvas(id); return b.tex || (b.tex = this.forbered(new THREE.CanvasTexture(b.c))); },
  fotoTex(media) {
    if (!this.texC.has(media)) {
      const p = (async () => {
        const img = new Image(); img.decoding = "async"; img.src = await this.bildUrl(media); await img.decode();
        return this.forbered(new THREE.Texture(img));
      })();
      p.catch(() => this.texC.delete(media));
      this.texC.set(media, p);
    }
    return this.texC.get(media);
  },

  // ---------- geometri: ytornas trianglar ur hus.json ----------
  objekt() {
    if (!this.objM) { this.objM = new Map(); for (const o of this.k._data.objekt || []) if (o.n && o.d) this.objM.set(o.n, o); }
    return this.objM;
  },
  samling() {
    if (!this.samM) { this.samM = {}; for (const m of this.k._pickMal || []) if (m.name && m.name.startsWith("samling_")) this.samM[m.name.slice(8)] = m; }
    return this.samM;
  },
  foralder(n, mat) {   // nätet som trianglarna ritas i när huset byggs: eget nät, annars gruppens sammanslagna nät
    const egna = this.k._meshPerNamn[n];
    if (egna) return egna.find((m) => m.material && m.material.userData.namn === mat) || null;
    if (/^bilg?_/.test(n)) return null;
    return this.samling()[(this.vaggS().has(n) ? "v|" : "h|") + mat] || null;
  },
  vaggS() { return this.vS || (this.vS = new Set(this.k._data.grupper.vagg)); },
  takS() { return this.tS || (this.tS = new Set(this.k._data.grupper.tak)); },
  *tri(o, mat) {   // [a, b, c, n] i meter, n = normal enligt lindningen
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (const del of o.d) {
      if (del.m !== mat) continue;
      const p = del.p, ix = del.i;
      for (let t = 0; t + 2 < ix.length; t += 3) {
        A.set(p[ix[t] * 3] / 100, p[ix[t] * 3 + 1] / 100, p[ix[t] * 3 + 2] / 100);
        B.set(p[ix[t + 1] * 3] / 100, p[ix[t + 1] * 3 + 1] / 100, p[ix[t + 1] * 3 + 2] / 100);
        C.set(p[ix[t + 2] * 3] / 100, p[ix[t + 2] * 3 + 1] / 100, p[ix[t + 2] * 3 + 2] / 100);
        const n = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(C, A));
        if (n.lengthSq() < 1e-10) continue;
        yield [A.clone(), B.clone(), C.clone(), n.normalize()];
      }
    }
  },
  rumVid(p) { return this.k._rumVid(p.x, p.z); },
  rumBox(r, p) { const b = r.box; return p.x >= b[0] && p.x <= b[2] && p.z >= b[1] && p.z <= b[3]; },
  // nyckel → Map(föräldranät → [{ a, b, c, n }]); n pekar ut från ytan (dit täcknätet flyttas)
  trianglar(key) {
    const typ = typAv(key), ut = new Map(), O = this.objekt();
    const lagg = (n, mat, t, normal) => { const f = this.foralder(n, mat); if (!f) return; if (!ut.has(f)) ut.set(f, []); ut.get(f).push({ a: t[0], b: t[1], c: t[2], n: normal }); };
    const mitt = (t) => new THREE.Vector3().add(t[0]).add(t[1]).add(t[2]).multiplyScalar(1 / 3);
    if (typ === "golv") {
      const r = (this.k._rum || []).find((x) => x.id === key.slice(5)), o = r && O.get(r.golv); if (!o) return ut;
      let maxY = -1e9; for (const d of o.d) for (let j = 1; j < d.p.length; j += 3) maxY = Math.max(maxY, d.p[j] / 100);
      for (const d of o.d) for (const t of this.tri({ d: [d] }, d.m)) if (Math.abs(t[3].y) > 0.7 && [0, 1, 2].every((i) => Math.abs(t[i].y - maxY) < 0.01)) lagg(o.n, d.m, t, new THREE.Vector3(0, 1, 0));
    } else if (typ === "vagg") {
      const r = (this.k._rum || []).find((x) => x.id === key.slice(5)); if (!r) return ut;
      for (const n of this.vaggS()) { const o = O.get(n); if (!o) continue;
        for (const t of this.tri(o, "vagg")) {
          if (Math.abs(t[3].y) > 0.3) continue;
          const c = mitt(t), fram = this.rumBox(r, c.clone().addScaledVector(t[3], 0.12)), bak = this.rumBox(r, c.clone().addScaledVector(t[3], -0.12));
          if (fram !== bak) lagg(n, "vagg", t, fram ? t[3] : t[3].clone().negate());
        } }
    } else if (typ === "fasad") {
      const ute = (p) => !this.rumVid(p), inne = (c, n) => [0.2, 0.35, 0.5, 0.7].some((d) => this.rumVid(c.clone().addScaledVector(n, -d)));
      for (const n of [...this.vaggS(), ...this.takS()]) { const o = O.get(n); if (!o) continue;
        for (const t of this.tri(o, "vagg")) {
          if (Math.abs(t[3].y) > 0.3) continue;
          const c = mitt(t);
          for (const nn of [t[3], t[3].clone().negate()]) if (ute(c.clone().addScaledVector(nn, 0.15)) && inne(c, nn)) { lagg(n, "vagg", t, nn); break; }
        } }
    } else if (typ === "tak") {
      for (const n of this.takS()) { const o = O.get(n); if (!o) continue;
        for (const t of this.tri(o, "tak")) { if (Math.abs(t[3].y) < 0.2) continue; lagg(n, "tak", t, t[3].y < 0 ? t[3].clone().negate() : t[3]); } }
    } else if (typ === "del") {
      const [stam, mat] = key.slice(4).split("|"), namn = [...O.keys()].filter((x) => x === stam || x.startsWith(stam + "_"));
      const box = new THREE.Box3(); for (const n of namn) { const b = this.k._objBox().get(n); if (b) box.union(b); }
      const c0 = box.getCenter(new THREE.Vector3());
      for (const n of namn) for (const t of this.tri(O.get(n), mat)) { const c = mitt(t); lagg(n, mat, t, c.sub(c0).dot(t[3]) < 0 ? t[3].clone().negate() : t[3]); }
    }
    return ut;
  },
  geometri(lista, forskjut, inv) {   // plana UV i meter per triangel: väggar (vågrätt, höjd), golv (x, z), lutande tak längs fallet
    const pos = new Float32Array(lista.length * 9), nor = new Float32Array(lista.length * 9), uv = new Float32Array(lista.length * 6);
    const T = new THREE.Vector3(), Bt = new THREE.Vector3(), P = new THREE.Vector3();
    lista.forEach((t, i) => {
      const n = t.n;
      if (Math.abs(n.y) > 0.9) { T.set(1, 0, 0); Bt.set(0, 0, -1); } else { T.set(n.z, 0, -n.x).normalize(); Bt.crossVectors(n, T); }
      [t.a, t.b, t.c].forEach((v, j) => {
        P.copy(v).addScaledVector(n, forskjut).applyMatrix4(inv);
        pos.set([P.x, P.y, P.z], i * 9 + j * 3); nor.set([n.x, n.y, n.z], i * 9 + j * 3);
        uv.set([v.dot(T), v.dot(Bt)], i * 6 + j * 2);
      });
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.computeBoundingSphere();
    return g;
  },

  // ---------- täcknäten ----------
  post(key) { return this.forhand && this.forhand.key === key ? this.forhand.e : this.data.ytor[key]; },
  sign(e) { return e ? `${e.typ}|${e.bib || e.media || e.forhand || ""}|${e.skala}|${this.k._real ? "u" : "l"}` : ""; },
  async tillampa() {
    if (!this.k._scen || this.stopp_) return;
    const nycklar = new Set([...Object.keys(this.data.ytor), ...(this.forhand ? [this.forhand.key] : [])]);
    for (const key of [...this.lager.keys()]) if (!nycklar.has(key)) this.taBort(key);
    await Promise.all([...nycklar].map((key) => this.bygg(key)));
    this.k._ritaNu();
  },
  async bygg(key) {
    const e = this.post(key), s = this.sign(e), L = this.lager.get(key);
    if (L && L.sign === s) return;
    let tex;
    try { tex = e.typ === "bib" ? this.bibTex(e.bib) : e.typ === "forhand" ? this.forhand.tex : await this.fotoTex(e.media); }
    catch (x) { console.warn("sg-hus-3d ytor: bilden kunde inte laddas – modellens färg visas", key, x); this.taBort(key); return; }
    if (this.stopp_ || this.sign(this.post(key)) !== s) return;   // ändrades medan bilden laddades
    this.taBort(key);
    const t = tex.clone(); t.repeat.set(1 / e.skala, 1 / e.skala);
    const bib = e.typ === "bib" ? BIBM[e.bib] : null, ultra = !!this.k._real, mesh = [];
    const fs = typAv(key) === "vagg" || typAv(key) === "fasad" ? 0.005 : 0.003;
    for (const [f, lista] of this.trianglar(key)) {
      if (!lista.length) continue;
      f.updateMatrixWorld(true);
      const inv = f.matrixWorld.clone().invert();
      const eg = { map: t, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };
      const m = ultra ? new THREE.MeshStandardMaterial(Object.assign(eg, { roughness: bib ? bib.r : 0.75, metalness: (bib && bib.m) || 0, bumpMap: t, bumpScale: bib ? 0.6 : 1.2 }))
        : new THREE.MeshLambertMaterial(eg);
      const me = new THREE.Mesh(this.geometri(lista, fs, inv), m);
      me.name = "yta_" + key; me.receiveShadow = !!f.receiveShadow; me.castShadow = false; me.userData.yta = key;
      f.add(me); mesh.push(me);
    }
    this.lager.set(key, { sign: s, mesh, tex: t });
  },
  taBort(key) {
    const L = this.lager.get(key); if (!L) return;
    for (const m of L.mesh) { m.geometry.dispose(); m.material.dispose(); if (m.parent) m.parent.remove(m); }
    L.tex.dispose(); this.lager.delete(key);
  },
  folj() {   // körs före varje bild: följ originalets färgförhållande, göm vid Värmekartan/snö
    for (const L of this.lager.values()) for (const m of L.mesh) {
      const pm = m.parent && m.parent.material; if (!pm || !pm.color) continue;
      const b = pm.userData.basFarg, c = pm.color;
      let syns = pm.visible !== false, f = 1;
      if (b) {
        const r = c.r / Math.max(b.r, 0.02), g = c.g / Math.max(b.g, 0.02), bl = c.b / Math.max(b.b, 0.02), mx = Math.max(r, g, bl), mn = Math.min(r, g, bl);
        f = (r + g + bl) / 3; if (mx / Math.max(mn, 0.02) > 1.3 || f > 1.2) syns = false;
      }
      m.visible = syns; if (!syns) continue;
      m.material.color.setScalar(Math.min(1, f));
      if (pm.emissive && m.material.emissive) { m.material.emissive.copy(pm.emissive); m.material.emissiveIntensity = pm.emissiveIntensity; }
      if (m.material.opacity !== pm.opacity) { m.material.opacity = pm.opacity; m.material.transparent = pm.opacity < 1; }
    }
  },

  // ---------- tryck: vilken yta? ----------
  stammar(n) {   // som Tänk om (planera.js): föremålet på lagom nivå (soffan, inte en dyna)
    const alla = [...this.k._objBox().keys()].filter((x) => this.k._arForemal(x)), del = n.split("_"), ut = [];
    for (let i = 1; i <= del.length; i++) {
      const s = del.slice(0, i).join("_"), namn = alla.filter((x) => x === s || x.startsWith(s + "_"));
      if (namn.length && (!ut.length || ut[ut.length - 1].namn.length !== namn.length)) ut.push({ s, namn });
      else if (namn.length) ut[ut.length - 1] = { s, namn };
    }
    if (!ut.length) return n;
    const vill = n.startsWith("mobel_") ? 3 : 2; let bast = ut.length - 1;
    ut.forEach((x, i) => { if (x.s.split("_").length <= vill) bast = i; });
    return ut[bast].s;
  },
  ytaVid(e) {
    const k = this.k, tr = k._plocka(e); if (!tr) return { fel: "Ingen yta där. Tryck på ett golv, en vägg, fasaden, taket eller en möbel." };
    const o = tr.object, nm = o.name || "", mat = o.material && o.material.userData && o.material.userData.namn;
    const rum = (k._rum || []).find((r) => r.golv === nm);
    if (rum) return { key: "golv:" + rum.id, namn: "Golvet i " + (rum.namn || rum.id) };
    if (mat === "vagg" && (nm === "samling_v|vagg" || this.vaggS().has(nm) || this.takS().has(nm))) {
      const s = tr.point.clone().addScaledVector(k._ray.ray.direction, -0.15), r = this.rumVid(s);
      if (r && !this.takS().has(nm)) return { key: "vagg:" + r.id, namn: "Väggarna i " + (r.namn || r.id) };
      return { key: "fasad", namn: "Fasaden" };
    }
    if (mat === "tak" && this.takS().has(nm)) return { key: "tak", namn: "Taket" };
    if (!mat || o.material.transparent || /^(mark|gras|glas|vaxt|lov_|jord|vatten)/.test(mat) || /^(mark|trad_|tuja|vaxt)/.test(nm))
      return { fel: "Den ytan går inte att ändra här. Tryck på ett golv, en vägg, fasaden, taket eller en möbel." };
    let stam = null;
    const n = k._arForemal(nm) ? nm : k._foremalVidPunkt(tr.point);
    if (n && k._arForemal(n)) stam = this.stammar(n);
    else if (!nm.startsWith("samling_") && nm) stam = nm.split("_").slice(0, 2).join("_");
    if (!stam || !/^[\w-]{1,80}$/.test(stam) || !/^[\w-]{1,60}$/.test(mat)) return { fel: "Den ytan går inte att ändra här (den är sammanslagen i modellen). Prova en annan del." };
    const fn = k._foremalNamn ? k._foremalNamn(stam) : stam;
    return { key: `del:${stam}|${mat}`, namn: `${fn} – ${matNamn(mat, o.material.userData.basFarg)}` };
  },
  markera(key) {   // gul ton på den valda ytan en kort stund (ingen rörelse)
    this.markeraAv();
    const grp = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    for (const [f, lista] of this.trianglar(key)) { f.updateMatrixWorld(true); const me = new THREE.Mesh(this.geometri(lista, 0.008, f.matrixWorld.clone().invert()), m); me.renderOrder = 5; f.add(me); grp.userData[me.uuid] = me; }
    this.mark = { m, mesh: Object.values(grp.userData) };
    clearTimeout(this.markT); this.markT = setTimeout(() => { this.markeraAv(); this.k._ritaNu(); }, 1600);
    this.k._ritaNu();
    return this.mark.mesh.length;
  },
  markeraAv() { if (!this.mark) return; for (const me of this.mark.mesh) { me.geometry.dispose(); if (me.parent) me.parent.remove(me); } this.mark.m.dispose(); this.mark = null; },

  // ---------- raden och panelen (bara admin) ----------
  byggRad() {
    const k = this.k;
    this.rad = k._ovRad("ytor");
    this.rad.innerHTML = `<style>${CSS}</style>${IKON}<span class="ovt"><b>Egna ytor</b> – golv, väggar, fasad, tak och möbler med eget material eller ett foto. Alla ser ytorna.</span>
      <div class="ovk"><button type="button" data-yt="vaxla" aria-pressed="false">Ändra ytor</button></div>
      <div class="ytpanel" hidden></div><p class="ovstatus" role="status" aria-live="polite"></p>`;
    this.knapp = this.rad.querySelector("[data-yt=vaxla]"); this.panel = this.rad.querySelector(".ytpanel"); this.statusEl = this.rad.querySelector(".ovstatus");
    this.rad.addEventListener("click", (e) => this.klick(e));
    this.rad.addEventListener("change", (e) => this.andra(e));
    this.rad.addEventListener("input", (e) => this.andra(e, true));
    this.rad.addEventListener("keydown", (e) => { if (e.key === "Escape" && this.pa) { e.stopPropagation(); e.preventDefault(); this.esc(); } });
    this.tangent = (e) => { if (e.key === "Escape" && this.pa) { e.stopPropagation(); this.esc(); } };
    k._canvas.addEventListener("keydown", this.tangent);
  },
  meddela(t) { if (!this.statusEl) return; clearTimeout(this.stm); this.statusEl.textContent = t || ""; if (t) this.stm = setTimeout(() => { this.statusEl.textContent = ""; }, 9000); },
  satt(pa) {
    const k = this.k; this.pa = pa;
    this.knapp.setAttribute("aria-pressed", String(pa)); this.knapp.textContent = pa ? "Klar med ytor" : "Ändra ytor";
    if (pa) k._tryckKrok = this.krok = (e) => { this.tryck(e); return true; };
    else { if (k._tryckKrok === this.krok) k._tryckKrok = null; this.avbrytForhand(); this.vald = null; this.steg = null; this.markeraAv(); k._ritaNu(); }
    this.rita();
    this.meddela(pa ? "Tryck på en yta i 3D: golv, vägg, fasad, tak eller en möbel. Esc avslutar." : "Ytorna är sparade i HA och syns på alla skärmar.");
  },
  upptagen() { if (this.sparar) { this.meddela("Sparar … vänta tills det är klart."); return true; } return false; },
  esc() {
    if (this.upptagen()) return;
    if (this.steg) { this.avbrytForhand(); this.steg = null; this.rita(true); this.meddela("Avbrutet. Ytan är oförändrad."); }
    else if (this.vald) { this.vald = null; this.markeraAv(); this.rita(); this.meddela("Ingen yta vald. Tryck på en ny yta eller Klar med ytor."); this.knapp.focus(); }
    else { this.satt(false); this.knapp.focus(); }
  },
  tryck(e) {
    if (this.k._tryckKrok !== this.krok || this.upptagen()) return;
    if (this.steg === "foto") return this.meddela("Spara eller avbryt fotot först.");
    const y = this.ytaVid(e);
    if (y.fel) return this.meddela(y.fel);
    this.valj(y, true);
  },
  nuText(e) {
    if (!e) return "Modellens färg";
    if (e.typ === "bib") return BIBM[e.bib].namn;
    return `Eget foto, ${tal(e.skala * 100, 0)} cm per ruta`;
  },
  valj(y, fokus) {
    if (!this.trianglar(y.key).size) return this.meddela("Den ytan går inte att ändra här. Prova en annan del.");
    this.avbrytForhand(); this.vald = y; this.steg = null; this.markera(y.key); this.rita(fokus);
    this.meddela(`${y.namn} vald.`);
  },
  valLista() {   // samma val utan att trycka i 3D (tangentbord, skärmläsare)
    const rum = (this.k._rum || []).slice().sort((a, b) => String(a.namn).localeCompare(String(b.namn), "sv")), v = this.vald && this.vald.key;
    const opt = (key, namn) => `<option value="${esc(key)}"${key === v ? " selected" : ""}>${esc(namn)}</option>`;
    return `<label>Yta: <select data-ytval><option value="">Välj yta …</option>${opt("fasad", "Fasaden")}${opt("tak", "Taket")}
      <optgroup label="Golv">${rum.map((r) => opt("golv:" + r.id, "Golvet i " + (r.namn || r.id))).join("")}</optgroup>
      <optgroup label="Väggar">${rum.map((r) => opt("vagg:" + r.id, "Väggarna i " + (r.namn || r.id))).join("")}</optgroup></select></label>`;
  },
  rita(fokus) {
    const p = this.panel; if (!p) return;
    p.hidden = !this.pa;
    if (!this.pa) { p.innerHTML = ""; return; }
    const v = this.vald;
    if (!v) { p.innerHTML = `<p class="ytnu">Tryck på en yta i 3D-bilden (golv, vägg, fasad, tak eller en möbel), eller välj i listan. Ytan blir gul en kort stund.</p>${this.valLista()}`; return; }
    const typ = typAv(v.key), e = this.data.ytor[v.key];
    let h = `<h3 tabindex="-1">Utseende: ${esc(v.namn)}</h3><p class="ytnu">Nu: ${esc(this.nuText(e))}.</p>${this.steg ? "" : this.valLista()}`;
    if (this.steg === "foto") h += this.fotoHtml(typ);
    else if (this.steg === "fler") h += this.flerHtml(typ);
    else {
      const lista = BIB.filter((b) => b.typ.includes(typ));
      h += `<fieldset><legend>Material</legend><div class="ytbib">${lista.map((b) => `<button type="button" data-bib="${b.id}" aria-pressed="${!!(e && e.typ === "bib" && e.bib === b.id)}"><img src="${this.tumme(b.id)}" alt=""><span>${esc(b.namn)}</span></button>`).join("")}</div></fieldset>
        <div class="ytk"><button type="button" data-yt="kamera">Ta ett kort</button><button type="button" data-yt="valj">Välj en bild</button>
        <button type="button" data-yt="ater"${e ? "" : " disabled"}>Återställ</button>
        ${(typ === "golv" || typ === "vagg") && e ? `<button type="button" data-yt="fler">Använd i fler rum …</button>` : ""}
        <button type="button" data-yt="klar">Välj en annan yta</button></div>
        <input type="file" accept="image/*" capture="environment" data-fil="kamera" hidden><input type="file" accept="image/*" data-fil="valj" hidden>`;
    }
    p.innerHTML = h;
    if (this.steg === "foto") this.fotoKoppla();
    if (fokus) { const f = p.querySelector(this.steg === "foto" ? ".ytutsnitt" : "h3"); if (f) f.focus({ preventScroll: false }); }
  },
  async klick(ev) {
    const b = ev.target.closest("button"); if (!b || !this.rad.contains(b)) return;
    const a = b.dataset.yt, v = this.vald;
    if (this.upptagen()) return;
    if (a === "vaxla") return this.satt(!this.pa);
    if (b.dataset.bib && v) return this.sparaBib(v, b.dataset.bib);
    if (a === "kamera" || a === "valj") return this.panel.querySelector(`[data-fil=${a}]`).click();
    if (a === "ater" && v) return this.aterstall(v);
    if (a === "klar") { this.vald = null; this.markeraAv(); this.rita(); this.knapp.focus(); return this.meddela("Tryck på en ny yta i 3D."); }
    if (a === "fler") { this.steg = "fler"; this.rita(true); return; }
    if (a === "flerspara" && v) return this.sparaFler(v);
    if (a === "avbryt") return this.esc();
    if (a === "spara" && v) return this.sparaFoto(v);
  },
  andra(ev, live) {
    const t = ev.target;
    if (!live && t.dataset.ytval != null) { const o = t.selectedOptions[0]; if (o && o.value && !this.upptagen()) this.valj({ key: o.value, namn: o.textContent }, true); return; }
    if (!live && t.dataset.fil) { const f = t.files && t.files[0]; t.value = ""; if (f) this.oppnaFoto(f); return; }
    if (!this.foto) return;
    if (t.dataset.ytzoom != null) { this.zoomTill(Number(t.value)); return; }
    if (t.dataset.ytskala != null && !live) { const cm = Number(t.value); if (cm > 0) { this.foto.skala = cm / 100; this.syncSkala(); this.forhandsvisa(); } return; }
    if (t.dataset.ytcm != null) { const cm = Number(t.value); if (cm >= 5 && cm <= 1000) { this.foto.skala = cm / 100; if (!live) this.syncSkala(); this.forhandsvisa(); } return; }
    if (t.dataset.ytljus != null && !live) { this.foto.ljus = t.checked; this.forhandsvisa(); return; }
    if (t.dataset.ytsom != null && !live) { this.foto.somlos = t.checked; this.forhandsvisa(); return; }
  },

  // ---------- bibliotek och återställning ----------
  async sparaBib(v, id) {
    if (this.sparar) return; this.sparar = true;
    try { return await this.sparaBibKor(v, id); } finally { this.sparar = false; }
  },
  async sparaBibKor(v, id) {
    const gammal = this.data.ytor[v.key];
    this.meddela("Sparar …");
    try {
      await this.skriv((y) => { y[v.key] = { typ: "bib", bib: id, skala: BIBM[id].skala, t: new Date().toISOString() }; });
      if (gammal && gammal.media) await this.rensaMedia(gammal.media);
      this.rita(); const f = this.panel.querySelector(`[data-bib="${id}"]`); if (f) f.focus();
      this.meddela(`${BIBM[id].namn} sparat: ${v.namn}. Syns på alla skärmar.`);
    } catch (x) { console.error("sg-hus-3d ytor: spara", x); this.meddela(`Kunde inte spara (${x && x.message ? x.message : "fel"}). Ytan är oförändrad.`); }
  },
  async aterstall(v) {
    if (this.sparar) return; this.sparar = true;
    try { return await this.aterstallKor(v); } finally { this.sparar = false; }
  },
  async aterstallKor(v) {
    const gammal = this.data.ytor[v.key];
    this.meddela("Återställer …");
    try {
      await this.skriv((y) => { delete y[v.key]; });
      if (gammal && gammal.media) await this.rensaMedia(gammal.media);
      this.rita(); const f = this.panel.querySelector("h3"); if (f) f.focus();
      this.meddela(`${v.namn} har modellens färg igen.`);
    } catch (x) { this.meddela(`Kunde inte återställa (${x && x.message ? x.message : "fel"}).`); }
  },
  flerHtml(typ) {
    const v = this.vald, egen = v.key.slice(5), rum = (this.k._rum || []).filter((r) => r.id !== egen);
    return `<fieldset><legend>Använd samma ${typ === "golv" ? "golv" : "väggar"} i fler rum</legend><div class="ytrum">${rum.map((r) => `<label><input type="checkbox" data-rum="${esc(r.id)}">${esc(r.namn || r.id)}</label>`).join("")}</div></fieldset>
      <div class="ytk"><button type="button" data-yt="flerspara">Använd i valda rum</button><button type="button" data-yt="avbryt">Avbryt</button></div>`;
  },
  async sparaFler(v) {
    if (this.sparar) return; this.sparar = true;
    try { return await this.sparaFlerKor(v); } finally { this.sparar = false; }
  },
  async sparaFlerKor(v) {
    const typ = typAv(v.key), e = this.data.ytor[v.key], val = [...this.panel.querySelectorAll("[data-rum]:checked")].map((i) => i.dataset.rum);
    if (!e) return;
    if (!val.length) return this.meddela("Kryssa i minst ett rum.");
    const ersatta = val.map((r) => this.data.ytor[typ + ":" + r]).filter((x) => x && x.media && x.media !== e.media).map((x) => x.media);
    this.meddela("Sparar …");
    try {
      await this.skriv((y) => { for (const r of val) y[typ + ":" + r] = Object.assign({}, e, { t: new Date().toISOString() }); });
      for (const m of ersatta) await this.rensaMedia(m);
      this.steg = null; this.rita(true); this.meddela(`Samma ${typ === "golv" ? "golv" : "väggar"} i ${val.length} rum till.`);
    } catch (x) { this.meddela(`Kunde inte spara (${x && x.message ? x.message : "fel"}).`); }
  },

  // ---------- foto: utsnitt, skala, förhandsvisning, spara ----------
  async oppnaFoto(fil) {
    if (fil.type && !/^image\//.test(fil.type)) return this.meddela("Filen är inte en bild.");
    if (fil.size > 60e6) return this.meddela("Bilden är för stor (över 60 MB).");
    this.meddela("Läser bilden …");
    const vald = this.vald;
    const url = URL.createObjectURL(fil), img = new Image();
    try { img.src = url; await img.decode(); }
    catch (x) { URL.revokeObjectURL(url); return this.meddela("Bilden gick inte att läsa. Prova en JPEG eller PNG (HEIC fungerar inte i alla webbläsare)."); }
    // arbeta med högst 2048 px (stora telefonbilder tar annars mycket minne)
    const sk = Math.min(1, 2048 / Math.max(img.naturalWidth, img.naturalHeight)), src = document.createElement("canvas");
    src.width = Math.max(1, Math.round(img.naturalWidth * sk)); src.height = Math.max(1, Math.round(img.naturalHeight * sk));
    const sx = src.getContext("2d"); sx.imageSmoothingQuality = "high"; sx.drawImage(img, 0, 0, src.width, src.height); URL.revokeObjectURL(url);
    if (!this.pa || this.vald !== vald || !vald) return;   // ytan byttes eller panelen stängdes medan bilden lästes
    const typ = typAv(this.vald.key);
    this.foto = { src, zoom: 1, cx: 0.5, cy: 0.5, skala: TYP[typ].skala, ljus: true, somlos: true, tile: document.createElement("canvas") };
    this.foto.tile.width = this.foto.tile.height = S;
    this.steg = "foto"; this.rita(true);
    this.forhandsvisa(true);
    this.meddela("Dra bilden så att rutan bara visar ytan. Förhandsvisningen syns i 3D.");
  },
  fotoHtml(typ) {
    const f = this.foto, cm = Math.round(f.skala * 100), val = [25, 50, 100, 200, 400];
    return `<div class="ytfoto"><canvas class="ytutsnitt" width="320" height="320" tabindex="0" role="img" aria-label="Utsnitt av fotot. Dra eller använd piltangenterna för att flytta, plus och minus för att zooma."></canvas>
      <div class="ytsida">
        <label>Zoom <input type="range" min="1" max="6" step="0.1" value="${f.zoom}" data-ytzoom aria-valuetext="${tal(f.zoom, 1)} gånger"></label>
        <label>Hur bred är rutan i verkligheten?
          <select data-ytskala>${val.map((v) => `<option value="${v}"${v === cm ? " selected" : ""}>${v < 100 ? v + " cm" : tal(v / 100, 0) + " m"}</option>`).join("")}${val.includes(cm) ? "" : `<option value="${cm}" selected>${cm} cm</option>`}</select></label>
        <label>eller exakt <input type="number" min="5" max="1000" step="1" value="${cm}" data-ytcm aria-label="Rutans bredd i centimeter"> cm</label>
        <p>${esc(TYP[typ].tips)}</p>
        <label><input type="checkbox" data-ytljus${f.ljus ? " checked" : ""}> Jämna ut ljuset</label>
        <label><input type="checkbox" data-ytsom${f.somlos ? " checked" : ""}> Sömlös (kanterna möts)</label>
        <div style="display:flex;gap:8px;align-items:center"><canvas class="ytprov" width="256" height="256" role="img" aria-label="Så upprepas mönstret, två gånger två rutor"></canvas><p>Så upprepas mönstret (2 × 2). Förhandsvisningen syns också i 3D.</p></div>
      </div></div>
      <div class="ytk"><button type="button" data-yt="spara">Spara</button><button type="button" data-yt="avbryt">Avbryt</button></div>`;
  },
  syncSkala() {
    const cm = Math.round(this.foto.skala * 100), s = this.panel.querySelector("[data-ytskala]"), n = this.panel.querySelector("[data-ytcm]");
    if (n && Number(n.value) !== cm) n.value = cm;
    if (s) { if (![...s.options].some((o) => Number(o.value) === cm)) { const o = document.createElement("option"); o.value = cm; o.textContent = cm + " cm"; s.append(o); } s.value = String(cm); }
  },
  fotoKoppla() {
    const c = this.panel.querySelector(".ytutsnitt"), f = this.foto; if (!c || !f) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), V = Math.round((c.getBoundingClientRect().width || 320) * dpr);
    c.width = c.height = V; f.V = V;
    const pek = new Map();
    let pinch = null;
    c.addEventListener("pointerdown", (e) => { c.setPointerCapture(e.pointerId); pek.set(e.pointerId, { x: e.clientX, y: e.clientY }); c.style.cursor = "grabbing"; if (pek.size === 2) { const [a, b] = [...pek.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: f.zoom }; } });
    c.addEventListener("pointermove", (e) => {
      const p = pek.get(e.pointerId); if (!p) return;
      if (pek.size === 2 && pinch) { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...pek.values()]; this.zoomTill(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, pinch.d)); return; }
      const r = c.getBoundingClientRect(), dx = (e.clientX - p.x) / r.width, dy = (e.clientY - p.y) / r.height; p.x = e.clientX; p.y = e.clientY;
      this.flytta(-dx, -dy);
    });
    const slut = (e) => { pek.delete(e.pointerId); if (pek.size < 2) pinch = null; c.style.cursor = ""; };
    c.addEventListener("pointerup", slut); c.addEventListener("pointercancel", slut);
    c.addEventListener("wheel", (e) => { e.preventDefault(); this.zoomTill(f.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); }, { passive: false });
    c.addEventListener("keydown", (e) => {
      const st = 0.04, m = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
      if (m) { e.preventDefault(); this.flytta(m[0], m[1]); }
      else if (e.key === "+" || e.key === "=") { e.preventDefault(); this.zoomTill(f.zoom * 1.15); }
      else if (e.key === "-") { e.preventDefault(); this.zoomTill(f.zoom / 1.15); }
    });
    this.ritaUtsnitt();
  },
  // utsnittet = en kvadrat i bilden: mitt (cx, cy) i andelar, sida = kortaste sidan / zoom
  ruta() { const f = this.foto, w = f.src.width, h = f.src.height, s = Math.min(w, h) / f.zoom; return { s, x: Math.min(w - s, Math.max(0, f.cx * w - s / 2)), y: Math.min(h - s, Math.max(0, f.cy * h - s / 2)) }; },
  flytta(dx, dy) {   // dx/dy i andelar av rutan
    const f = this.foto, r = this.ruta();
    f.cx = (r.x + r.s / 2 + dx * r.s) / f.src.width; f.cy = (r.y + r.s / 2 + dy * r.s) / f.src.height;
    const r2 = this.ruta(); f.cx = (r2.x + r2.s / 2) / f.src.width; f.cy = (r2.y + r2.s / 2) / f.src.height;   // håll inom bilden
    this.ritaUtsnitt(); this.forhandsvisa();
  },
  zoomTill(z) {
    const f = this.foto; f.zoom = Math.min(6, Math.max(1, z || 1));
    const r = this.ruta(); f.cx = (r.x + r.s / 2) / f.src.width; f.cy = (r.y + r.s / 2) / f.src.height;
    const sl = this.panel.querySelector("[data-ytzoom]"); if (sl) { sl.value = f.zoom; sl.setAttribute("aria-valuetext", `${tal(f.zoom, 1)} gånger`); }
    this.ritaUtsnitt(); this.forhandsvisa();
  },
  ritaUtsnitt() {
    const c = this.panel && this.panel.querySelector(".ytutsnitt"), f = this.foto; if (!c || !f) return;
    const x = c.getContext("2d"), r = this.ruta(); x.imageSmoothingQuality = "high";
    x.drawImage(f.src, r.x, r.y, r.s, r.s, 0, 0, c.width, c.height);
  },
  bearbeta() {
    const f = this.foto, r = this.ruta(), x = f.tile.getContext("2d");
    x.imageSmoothingQuality = "high"; x.drawImage(f.src, r.x, r.y, r.s, r.s, 0, 0, S, S);
    if (f.ljus) jamnaLjus(f.tile);
    if (f.somlos) somlos(f.tile);
  },
  forhandsvisa(direkt) {
    clearTimeout(this.forT);
    const kor = () => {
      if (!this.foto || !this.vald) return;
      this.bearbeta();
      const p = this.panel.querySelector(".ytprov");
      if (p) { const x = p.getContext("2d"); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) x.drawImage(this.foto.tile, i * 128, j * 128, 128, 128); }
      if (!this.forhand || this.forhand.key !== this.vald.key) { this.avbrytForhand(true); this.forhand = { key: this.vald.key, tex: this.forbered(new THREE.CanvasTexture(this.foto.tile)), n: 0 }; }
      else this.forhand.tex.needsUpdate = true;
      this.forhand.e = { typ: "forhand", forhand: "f" + (++this.forhand.n), skala: this.foto.skala };
      this.tillampa();
    };
    if (direkt) kor(); else this.forT = setTimeout(kor, 180);
  },
  avbrytForhand(tyst) {
    clearTimeout(this.forT);
    if (this.forhand) { const key = this.forhand.key; this.forhand.tex.dispose(); this.forhand = null; this.taBort(key); if (!tyst) this.tillampa(); }
    if (!tyst) this.foto = null;
  },
  async sparaFoto(v) {
    if (this.sparar) return; this.sparar = true;
    try { return await this.sparaFotoKor(v); } finally { this.sparar = false; }
  },
  async sparaFotoKor(v) {
    const f = this.foto; if (!f) return;
    const knapp = this.panel.querySelector("[data-yt=spara]"); knapp.disabled = true; knapp.setAttribute("aria-busy", "true");
    clearTimeout(this.forT); this.bearbeta();
    const gammal = this.data.ytor[v.key];
    let media = null, skrivet = false;
    this.meddela("Sparar bilden i HA …");
    try {
      const blob = await new Promise((ok, fel) => f.tile.toBlob((b) => (b ? ok(b) : fel(new Error("bilden kunde inte kodas"))), "image/jpeg", 0.85));
      media = await this.laddaUpp(blob);
      // visa det nya fotot direkt ur förhandsvisningen (ingen ny hämtning)
      const t = this.forbered(new THREE.CanvasTexture(f.tile)); this.texC.set(media, Promise.resolve(t));
      await this.skriv((y) => { y[v.key] = { typ: "foto", media, skala: f.skala, t: new Date().toISOString() }; });
      skrivet = true;
      this.avbrytForhand(true); this.foto = null; this.steg = null;
      await this.tillampa();
      if (gammal && gammal.media) await this.rensaMedia(gammal.media);
      this.rita(true); this.meddela(`Fotot sparat: ${v.namn}. Syns på alla skärmar.`);
    } catch (x) {
      console.error("sg-hus-3d ytor: spara foto", x);
      if (media && !skrivet) { this.texC.delete(media); this.rensaMedia(media); }
      knapp.disabled = false; knapp.removeAttribute("aria-busy");
      this.meddela(`Kunde inte spara (${x && x.message ? x.message : "fel"}). Ytan är oförändrad – försök igen eller Avbryt.`);
    }
  },
};
