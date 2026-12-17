// Egna ytor (PLAN-3D fas 7e): "ta ett kort på ditt golv".
// Alla ser ytorna; bara admin får knappen Ytor: tryck på golv, vägg, fasad, tak eller en möbeldel → panelen Utseende med
// materialbibliotek, Ta ett kort / Välj en bild och Återställ. Fotot görs sömlöst (halvförskjutning + överton), ljuset jämnas
// ut (lågfrekvent ljusfall divideras bort) och förhandsvisas i 3D före Spara.
// Väggar och möbler är sammanslagna nät i modellen, så varje yta ritas som ett eget täcknät ur hus.json-rådata (plana UV i
// meter, några mm ut längs normalen) som hängs på originalnätet: synligheten ärvs, färgförhållandet (mörker, snö) följs och
// täcknätet göms när originalets färg avviker kraftigt (Värmekartan). Kortet ändras inte – trycket fångas med _tryckKrok.
// Lagring: bilden i HA:s mediamapp (local/sgytor, ≤ 512 px JPEG, visas med auth/sign_path), metadata i sg_ytor:
//   { v:1, ytor: { "golv:<rum>"|"vagg:<rum>"|"fasad"|"tak"|"del:<föremål>|<material>": { typ:"bib"|"foto", bib?, media?, skala, t } } }
import { THREE, esc, number, cloth } from "../oversikt.js";
import * as M from "./media.js";

const KEY = "sg_ytor";
const MEDIA_RE = /^media-source:\/\/media_source\/local\/sgytor\/[A-Za-z0-9_-]{1,60}\.jpg$/;
const SURFACE_RE = /^(?:(?:golv|vagg):[\w-]{1,40}|fasad|tak|del:[\w-]{1,80}\|[\w-]{1,60})$/;
const S = 512;                       // texturens storlek (px)
const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z" opacity=".35"/><path d="M18.4 2.6 21.4 5.6 12 15H9v-3zM4 20h16v2H4z"/></svg>';

// ---------- materialbiblioteket: ritas i canvas (inga filer, inga licenser) ----------
function random(fro) { let a = fro >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${Math.max(0, Math.min(100, l))}%,${a})`;
function dots(x, r, n, colour, max = 2) { x.fillStyle = colour; for (let i = 0; i < n; i++) { const s = 1 + r() * max; x.fillRect(r() * S, r() * S, s, s); } }
function boards(x, o) {   // golvbrädor i rader längs x, skarvar slumpade, sömlöst (raderna går runt kanten)
  const r = random(o.fro || 7), h = S / o.n;
  for (let i = 0; i < o.n; i++) {
    let p = r() * S, remaining = S;
    while (remaining > 1) {
      const l = Math.min(remaining, S * (o.min || 0.35) + r() * S * 0.5), lj = o.l + (r() - 0.5) * o.v;
      for (const dx of [0, -S]) {
        const x0 = p + dx;
        x.fillStyle = hsl(o.h + (r() - 0.5) * 4, o.s, lj); x.fillRect(x0, i * h, l, h);
        x.strokeStyle = hsl(o.h, o.s, lj - 9, 0.35); x.lineWidth = 1;
        for (let k = 0; k < 5; k++) { const y = i * h + 2 + r() * (h - 4); x.beginPath(); x.moveTo(x0, y); x.bezierCurveTo(x0 + l / 3, y + (r() - 0.5) * 6, x0 + 2 * l / 3, y + (r() - 0.5) * 6, x0 + l, y); x.stroke(); }
        x.fillStyle = hsl(o.h, o.s, o.l - 28, 0.8); x.fillRect(x0 + l - 1, i * h, 2, h);
      }
      p = (p + l) % S; remaining -= l;
    }
    x.fillStyle = hsl(o.h, o.s, o.l - 30, 0.85); x.fillRect(0, i * h, S, 2);
  }
}
function tiles(x, o) {   // kakel/klinker: n × n plattor med fog
  const r = random(o.fro || 3), t = S / o.n;
  x.fillStyle = o.fog; x.fillRect(0, 0, S, S);
  for (let i = 0; i < o.n; i++) for (let j = 0; j < o.n; j++) {
    x.fillStyle = hsl(o.h, o.s, o.l + (r() - 0.5) * o.v); x.fillRect(i * t + o.f / 2, j * t + o.f / 2, t - o.f, t - o.f);
  }
  dots(x, r, o.dots || 600, hsl(o.h, o.s, o.l - 15, 0.25));
}
function noise(x, o) {   // betong, puts, matta: grundfärg + prickar i två toner
  const r = random(o.fro || 5);
  x.fillStyle = hsl(o.h, o.s, o.l); x.fillRect(0, 0, S, S);
  dots(x, r, o.n || 9000, hsl(o.h, o.s, o.l - o.v, 0.35), o.max || 2);
  dots(x, r, o.n || 9000, hsl(o.h, o.s, o.l + o.v, 0.3), o.max || 2);
}
function panel(x, o) {   // stående panel: n brädor med not
  const r = random(o.fro || 11), b = S / o.n;
  for (let i = 0; i < o.n; i++) {
    const lj = o.l + (r() - 0.5) * o.v; x.fillStyle = hsl(o.h, o.s, lj); x.fillRect(i * b, 0, b, S);
    x.strokeStyle = hsl(o.h, o.s, lj - 6, 0.3);
    for (let k = 0; k < 4; k++) { const xx = i * b + 3 + r() * (b - 6); x.beginPath(); x.moveTo(xx, 0); x.lineTo(xx + (r() - 0.5) * 4, S); x.stroke(); }
    x.fillStyle = hsl(o.h, o.s, o.l - 26, 0.9); x.fillRect(i * b, 0, 3, S);
    x.fillStyle = hsl(o.h, o.s, o.l + 10, 0.5); x.fillRect(i * b + 3, 0, 1, S);
  }
}
function brick(x, o) {
  const r = random(o.fro || 13), rows = 8, h = S / rows, n = 4, b = S / n;
  x.fillStyle = o.fog; x.fillRect(0, 0, S, S);
  for (let i = 0; i < rows; i++) for (let j = -1; j < n; j++) {
    const x0 = j * b + (i % 2 ? b / 2 : 0); x.fillStyle = hsl(o.h + (r() - 0.5) * 6, o.s, o.l + (r() - 0.5) * o.v);
    x.fillRect(x0 + 3, i * h + 3, b - 6, h - 6);
  }
  dots(x, r, 2500, "rgba(0,0,0,0.18)");
}
function foreheads(x, o) {   // takpannor: rader med skugga under varje rad, vågor för tegelpannor
  const rows = 8, h = S / rows, v = 8;
  for (let i = 0; i < rows; i++) {
    const g = x.createLinearGradient(0, i * h, 0, (i + 1) * h);
    g.addColorStop(0, hsl(o.h, o.s, o.l + 6)); g.addColorStop(0.85, hsl(o.h, o.s, o.l - 4)); g.addColorStop(1, hsl(o.h, o.s, o.l - 22));
    x.fillStyle = g; x.fillRect(0, i * h, S, h);
    for (let j = 0; j < v; j++) { const gg = x.createLinearGradient(j * S / v, 0, (j + 1) * S / v, 0); gg.addColorStop(0, "rgba(0,0,0,0.22)"); gg.addColorStop(0.5, "rgba(255,255,255,0.08)"); gg.addColorStop(1, "rgba(0,0,0,0.22)"); x.fillStyle = gg; x.fillRect(j * S / v, i * h, S / v, h); }
  }
}
function plat(x, o) { const n = 8, b = S / n; x.fillStyle = hsl(o.h, o.s, o.l); x.fillRect(0, 0, S, S); for (let i = 0; i < n; i++) { x.fillStyle = hsl(o.h, o.s, o.l + 14); x.fillRect(i * b, 0, 4, S); x.fillStyle = hsl(o.h, o.s, o.l - 10); x.fillRect(i * b + 4, 0, 3, S); } }
function vav(x, o) {   // tyg: fin korsväv
  noise(x, Object.assign({ n: 4000, max: 1 }, o));
  x.globalAlpha = 0.12; x.fillStyle = "#000"; for (let i = 0; i < S; i += 4) { x.fillRect(i, 0, 1, S); x.fillRect(0, i + 2, S, 1); } x.globalAlpha = 1;
}
function rand(x, o) { x.fillStyle = o.a; x.fillRect(0, 0, S, S); x.fillStyle = o.b; for (let i = 0; i < S; i += S / o.n) x.fillRect(i, 0, S / o.n / 2, S); dots(x, random(2), 3000, "rgba(0,0,0,0.05)"); }
function brushed(x, o) { const r = random(17); x.fillStyle = hsl(o.h, o.s, o.l); x.fillRect(0, 0, S, S); for (let i = 0; i < 900; i++) { x.fillStyle = hsl(o.h, o.s, o.l + (r() - 0.5) * 14, 0.4); x.fillRect(0, r() * S, S, 1); } }

// skala = mönstrets bredd i meter (en textur), r = råhet i Ultra, typ = vilka ytor materialet föreslås för
const BIB = [
  { id: "ek", nameLabel: "Ekparkett", type: ["floor", "part"], scale: 1.2, r: 0.55, draw: (x) => boards(x, { h: 33, s: 42, l: 60, v: 10, n: 8 }) },
  { id: "ask", nameLabel: "Askparkett", type: ["floor"], scale: 1.2, r: 0.55, draw: (x) => boards(x, { h: 38, s: 30, l: 75, v: 7, n: 8, fro: 9 }) },
  { id: "laminat", nameLabel: "Grått laminat", type: ["floor"], scale: 1.6, r: 0.4, draw: (x) => boards(x, { h: 30, s: 8, l: 58, v: 8, n: 8, min: 0.7, fro: 4 }) },
  { id: "tile", nameLabel: "Grå klinker 60×60", type: ["floor"], scale: 1.2, r: 0.35, draw: (x) => tiles(x, { h: 40, s: 4, l: 52, v: 5, n: 2, f: 4, fog: "#8e8b85" }) },
  { id: "klinker_svart", nameLabel: "Mörk klinker 30×30", type: ["floor"], scale: 1.2, r: 0.35, draw: (x) => tiles(x, { h: 220, s: 6, l: 24, v: 5, n: 4, f: 4, fog: "#55585e" }) },
  { id: "kakel", nameLabel: "Vitt kakel 15×15", type: ["floor", "wall"], scale: 1.2, r: 0.15, draw: (x) => tiles(x, { h: 40, s: 10, l: 94, v: 2, n: 8, f: 3, fog: "#c9c6bf", dots: 100 }) },
  { id: "concrete", nameLabel: "Slipad betong", type: ["floor", "wall"], scale: 2, r: 0.5, draw: (x) => noise(x, { h: 40, s: 4, l: 66, v: 6 }) },
  { id: "rug", nameLabel: "Heltäckningsmatta", type: ["floor"], scale: 0.6, r: 0.95, draw: (x) => noise(x, { h: 35, s: 18, l: 62, v: 8, n: 20000, max: 1 }) },
  { id: "white", nameLabel: "Målad vägg, vit", type: ["wall"], scale: 2, r: 0.85, draw: (x) => noise(x, { h: 40, s: 15, l: 94, v: 2, n: 4000 }) },
  { id: "green", nameLabel: "Målad vägg, grön", type: ["wall"], scale: 2, r: 0.85, draw: (x) => noise(x, { h: 105, s: 14, l: 68, v: 2, n: 4000 }) },
  { id: "blue", nameLabel: "Målad vägg, blå", type: ["wall"], scale: 2, r: 0.85, draw: (x) => noise(x, { h: 210, s: 25, l: 70, v: 2, n: 4000 }) },
  { id: "tapet", nameLabel: "Randig tapet", type: ["wall"], scale: 0.8, r: 0.85, draw: (x) => rand(x, { a: "#efe8d8", b: "#dcd3bf", n: 8 }) },
  { id: "panel_vit", nameLabel: "Vit träpanel", type: ["wall", "facade"], scale: 1.2, r: 0.7, draw: (x) => panel(x, { h: 40, s: 12, l: 92, v: 2, n: 9 }) },
  { id: "panel_rod", nameLabel: "Faluröd panel", type: ["facade"], scale: 1.4, r: 0.8, draw: (x) => panel(x, { h: 4, s: 55, l: 34, v: 4, n: 10 }) },
  { id: "panel_gra", nameLabel: "Grå panel", type: ["facade"], scale: 1.4, r: 0.75, draw: (x) => panel(x, { h: 210, s: 6, l: 55, v: 4, n: 10 }) },
  { id: "puts", nameLabel: "Vit puts", type: ["facade", "wall"], scale: 1.5, r: 0.9, draw: (x) => noise(x, { h: 40, s: 10, l: 90, v: 7, n: 16000, max: 3 }) },
  { id: "brick", nameLabel: "Rött tegel", type: ["facade", "wall"], scale: 1, r: 0.85, draw: (x) => brick(x, { h: 8, s: 45, l: 38, v: 8, fog: "#b8b0a2" }) },
  { id: "pannor_svart", nameLabel: "Svarta betongpannor", type: ["roof"], scale: 2.4, r: 0.7, draw: (x) => foreheads(x, { h: 220, s: 6, l: 24 }) },
  { id: "pannor_rod", nameLabel: "Röda tegelpannor", type: ["roof"], scale: 2.4, r: 0.65, draw: (x) => foreheads(x, { h: 10, s: 50, l: 40 }) },
  { id: "plat", nameLabel: "Svart falsad plåt", type: ["roof"], scale: 4, r: 0.4, m: 0.4, draw: (x) => plat(x, { h: 220, s: 6, l: 20 }) },
  { id: "valnot", nameLabel: "Valnöt", type: ["part"], scale: 1.2, r: 0.5, draw: (x) => boards(x, { h: 25, s: 35, l: 32, v: 6, n: 6, min: 0.8, fro: 21 }) },
  { id: "lack_vit", nameLabel: "Vit lack", type: ["part"], scale: 1, r: 0.3, draw: (x) => noise(x, { h: 40, s: 10, l: 95, v: 1, n: 1000 }) },
  { id: "metall_svart", nameLabel: "Svart metall", type: ["part"], scale: 0.5, r: 0.45, m: 0.6, draw: (x) => brushed(x, { h: 220, s: 5, l: 18 }) },
  { id: "tyg_gra", nameLabel: "Grått tyg", type: ["part"], scale: 0.3, r: 0.95, draw: (x) => vav(x, { h: 220, s: 5, l: 55, v: 6 }) },
  { id: "tyg_bla", nameLabel: "Blått tyg", type: ["part"], scale: 0.3, r: 0.95, draw: (x) => vav(x, { h: 215, s: 35, l: 40, v: 6 }) },
  { id: "lader", nameLabel: "Brunt läder", type: ["part"], scale: 0.5, r: 0.6, draw: (x) => noise(x, { h: 24, s: 45, l: 30, v: 5, n: 7000, max: 4 }) },
  { id: "altan_gra", nameLabel: "Grånat altanträ", type: ["part", "floor"], scale: 1.5, r: 0.8, draw: (x) => boards(x, { h: 35, s: 8, l: 55, v: 10, n: 9, min: 0.9, fro: 31 }) },
];
const BIBM = Object.fromEntries(BIB.map((b) => [b.id, b]));
const TYPE = {
  floor: { nameLabel: "golv", scale: 1, tips: "En golvbräda är ofta 14–20 cm bred, en klinkerplatta 30–60 cm. Räkna dem i rutan." },
  wall: { nameLabel: "vägg", scale: 1, tips: "Ett kakel är ofta 15 eller 20 cm. Ett A4-papper är 30 cm högt." },
  facade: { nameLabel: "fasad", scale: 2, tips: "En panelbräda är ca 12–15 cm bred." },
  roof: { nameLabel: "tak", scale: 2, tips: "En takpanna är ca 30 cm bred." },
  part: { nameLabel: "möbel", scale: 0.5, tips: "Ett A4-papper är 21 × 30 cm – lägg det bredvid och jämför." },
};
const MAT_NAME = { wood: "trä", fabric: "fabric", steel: "metall", black: "svart del", door: "vit del", concrete: "concrete", tiles: "tiles", gravel: "gravel", brick: "brick", marble: "marble", sofa: "klädsel", cloth: "cloth", kitchen_gray: "grå del", kitchen_graphite: "grafit", massing: "mässing", firebrick: "firebrick", fog_gray: "grå del", fence: "trä", soil: "soil", plantItem: "växt", shed: "panel" };
function colorName(c) {   // "ljusgrå", "mörkblå" … för delar utan begripligt materialnamn (importerade möbler)
  if (!c) return "";
  const h = {}; c.getHSL(h); const d = h.h * 360;
  if (h.l > 0.85) return "white"; if (h.l < 0.16) return "black";
  const light = h.l > 0.62 ? "light" : h.l < 0.35 ? "mörk" : "";
  if (h.s < 0.15) return light + "grå";
  if (d < 15 || d >= 345) return light + "röd"; if (d < 45) return h.l < 0.5 ? "brun" : "beige"; if (d < 70) return h.l > 0.6 ? "beige" : "yellow";
  if (d < 165) return light + "grön"; if (d < 255) return light + "blå"; if (d < 300) return "purple"; return "pink";
}
const matName = (m, c) => MAT_NAME[m] || (colorName(c) ? colorName(c) + " del" : String(m).replace(/_/g, " "));
const typeOf = (key) => key.split(":")[0];

export function norm(v) {   // data från HA (även tvillingimporten): tvinga typer och tillåt bara våra egna mediasökvägar
  const out = { v: 1, surfaces: {} };
  for (const [k, e] of Object.entries((v && v.surfaces) || {})) {
    if (!SURFACE_RE.test(k) || !e || typeof e !== "object") continue;
    const scale = Math.min(10, Math.max(0.05, Number(e.scale) || 1));
    if (e.type === "bib" && BIBM[e.bib]) out.surfaces[k] = { type: "bib", bib: e.bib, scale, t: String(e.t || "").slice(0, 30) };
    else if (e.type === "photo" && MEDIA_RE.test(e.media)) out.surfaces[k] = { type: "photo", media: e.media, scale, t: String(e.t || "").slice(0, 30) };
  }
  return out;
}

// ---------- fotot → sömlös yta ----------
function evenLight(c) {   // dividera bort lågfrekvent ljusfall: liten suddig kopia som facit för ljusheten
  const x = c.getContext("2d"), low = document.createElement("canvas"); low.width = low.height = 6;
  const lx = low.getContext("2d"); lx.imageSmoothingQuality = "high"; lx.drawImage(c, 0, 0, 6, 6);
  const large = document.createElement("canvas"); large.width = large.height = S;
  const sx = large.getContext("2d"); sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = "high"; sx.drawImage(low, 0, 0, S, S);
  const L = sx.getImageData(0, 0, S, S).data, image = x.getImageData(0, 0, S, S), d = image.data;
  let sum = 0; for (let i = 0; i < L.length; i += 4) sum += 0.299 * L[i] + 0.587 * L[i + 1] + 0.114 * L[i + 2];
  const average = sum / (S * S);
  for (let i = 0; i < d.length; i += 4) {
    const l = Math.max(6, 0.299 * L[i] + 0.587 * L[i + 1] + 0.114 * L[i + 2]), f = Math.min(2, Math.max(0.5, average / l));
    d[i] = Math.min(255, d[i] * f); d[i + 1] = Math.min(255, d[i + 1] * f); d[i + 2] = Math.min(255, d[i + 2] * f);
  }
  x.putImageData(image, 0, 0);
}
function seamless(c) {   // två pass (x, sedan y): bilden tonas mot sig själv förskjuten en halv bredd → kanterna möts
  const x = c.getContext("2d"), image = x.getImageData(0, 0, S, S), w = S * 0.25, h2 = S / 2;
  const weight = (i) => { const d = Math.min(i, S - 1 - i) / w; return d >= 1 ? 1 : d * d * (3 - 2 * d); };
  const V = new Float32Array(S); for (let i = 0; i < S; i++) V[i] = weight(i);
  for (const ax of [0, 1]) {
    const a = image.data, out = new Uint8ClampedArray(a.length);
    for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) {
      const i = (y * S + xx) * 4, g = V[ax ? y : xx];
      const j = ax ? (((y + h2) % S) * S + xx) * 4 : (y * S + (xx + h2) % S) * 4;
      out[i] = a[i] * g + a[j] * (1 - g); out[i + 1] = a[i + 1] * g + a[j + 1] * (1 - g); out[i + 2] = a[i + 2] * g + a[j + 2] * (1 - g); out[i + 3] = 255;
    }
    image.data.set(out);
  }
  x.putImageData(image, 0, 0);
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
    this.k = ctx.card; this.admin = !!ctx.admin;
    this.data = { v: 1, surfaces: {} }; this.layer = new Map(); this.texC = new Map(); this.bibC = new Map(); this.urlC = new Map();
    this.turnedOn = false; this.selected = null; this.step = null; this.preview = null; this.photo = null;
    const k = this.k, scen = k._scen;
    // färgen följer originalet (mörker, snö, markering); scenens onBeforeRender körs före sorteringen, så synligheten gäller samma bild
    this.before = scen.onBeforeRender;
    scen.onBeforeRender = (...a) => { this.follow(); if (this.before) this.before.apply(scen, a); };
    if (this.admin) this.buildRow();
    await this.retrieve();
    if (this.stop_) return;
    try {
      const K = await k._source(), of = K.follow ? K.follow(KEY, (v) => { this.data = norm(v); this.apply(); }) : null;
      if (this.stop_) { if (of) of(); } else this.ofFollow = of;
    } catch (e) { k._error("egna ytor (följa ändringar)", e); }
  },
  stop() {
    const k = this.k;
    this.stop_ = true;
    if (this.ofFollow) try { this.ofFollow(); } catch (e) {}
    if (k._scen && k._scen.onBeforeRender && this.before !== undefined) k._scen.onBeforeRender = this.before || (() => {});
    if (k._pressHook === this.hook) k._pressHook = null;
    if (this.tangent) k._canvas.removeEventListener("keydown", this.tangent);
    clearTimeout(this.forT); clearTimeout(this.groundT); clearTimeout(this.stm);
    this.cancelPreview(true); this.photo = null;
    this.highlightOf();
    for (const key of [...this.layer.keys()]) this.takeAway(key);
    for (const t of this.texC.values()) Promise.resolve(t).then((x) => x && x.dispose()).catch(() => {});
    for (const b of this.bibC.values()) if (b.tex) b.tex.dispose();
    if (this.admin) k._ovTakeAway("surfaces");
    k._drawNow();
  },

  // ---------- data ----------
  hass() { return this.k._hassLive || this.k._hass; },
  async retrieve() {
    try { this.data = norm(await this.k._readOut(KEY)); } catch (e) { console.warn("sg-hus-3d ytor: kunde inte läsa sg_ytor", e); }
    await this.apply();
  },
  async write(others) {   // läs om → ändra → skriv (en annan skärm kan ha skrivit under tiden)
    this.data = await this.k._others(KEY, (v) => { others(v.surfaces); }, norm);
    await this.apply();
  },
  async loadUp(blob) {
    const media = await M.loadUp(this.hass(), "sgytor", blob, "yta_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + ".jpg");
    if (!media || !MEDIA_RE.test(media)) throw new Error("oväntat svar från HA");
    return media;
  },
  async clearMedia(media) {   // filen tas bort först när ingen yta använder den längre
    if (!media || Object.values(this.data.surfaces).some((e) => e.media === media)) return;
    await M.takeAway(this.hass(), media);
    this.texC.delete(media);
  },
  async imageUrl(media) {
    const c = this.urlC.get(media); if (c && c.t > Date.now()) return c.u;
    const u = await M.imageUrl(this.hass(), "sgytor", media);
    this.urlC.set(media, { u, t: Date.now() + 50 * 60e3 });
    return u;
  },

  // ---------- texturer ----------
  bibCanvas(id) {
    let b = this.bibC.get(id);
    if (!b) { b = {}; this.bibC.set(id, b); }
    if (!b.c) { const c = document.createElement("canvas"); c.width = c.height = S; BIBM[id].draw(c.getContext("2d")); b.c = c; }
    return b;
  },
  thumb(id) {
    const b = this.bibCanvas(id);
    if (!b.url) { const t = cloth(112); t.getContext("2d").drawImage(b.c, 0, 0, S * 0.5, S * 0.5, 0, 0, 112, 112); b.url = t.toDataURL("image/png"); if (!b.tex) b.c = null; }
    return b.url;
  },
  prepare(tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = Math.min(8, (this.k._renderer && this.k._renderer.capabilities.getMaxAnisotropy()) || 1); tex.needsUpdate = true; return tex; },
  bibTex(id) { const b = this.bibCanvas(id); return b.tex || (b.tex = this.prepare(new THREE.CanvasTexture(b.c))); },
  photoTex(media) {
    if (!this.texC.has(media)) {
      const p = (async () => {
        const img = new Image(); img.decoding = "async"; img.src = await this.imageUrl(media); await img.decode();
        return this.prepare(new THREE.Texture(img));
      })();
      p.catch(() => this.texC.delete(media));
      this.texC.set(media, p);
    }
    return this.texC.get(media);
  },

  // ---------- geometri: ytornas trianglar ur hus.json ----------
  object() {
    if (!this.objM) { this.objM = new Map(); for (const o of this.k._data.object || []) if (o.n && o.d) this.objM.set(o.n, o); }
    return this.objM;
  },
  collection() {
    if (!this.samM) { this.samM = {}; for (const m of this.k._pickGoal || []) if (m.name && m.name.startsWith("samling_")) this.samM[m.name.slice(8)] = m; }
    return this.samM;
  },
  parentEl(n, mat) {   // nätet som trianglarna ritas i när huset byggs: eget nät, annars gruppens sammanslagna nät
    const custom = this.k._meshPerName[n];
    if (custom) return custom.find((m) => m.material && m.material.userData.nameLabel === mat) || null;
    if (/^bilg?_/.test(n)) return null;
    return this.collection()[(this.wallS().has(n) ? "v|" : "h|") + mat] || null;
  },
  wallS() { return this.vS || (this.vS = new Set(this.k._data.groups.wall)); },
  roofS() { return this.tS || (this.tS = new Set(this.k._data.groups.roof)); },
  *tri(o, mat) {   // [a, b, c, n] i meter, n = normal enligt lindningen
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (const part of o.d) {
      if (part.m !== mat) continue;
      const p = part.p, ix = part.i;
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
  roomAt(p) { return this.k._roomAt(p.x, p.z); },
  roomBox(r, p) { const b = r.box; return p.x >= b[0] && p.x <= b[2] && p.z >= b[1] && p.z <= b[3]; },
  // nyckel → Map(föräldranät → [{ a, b, c, n }]); n pekar ut från ytan (dit täcknätet flyttas)
  triangles(key) {
    const type = typeOf(key), out = new Map(), O = this.object();
    const add = (n, mat, t, normal) => { const f = this.parentEl(n, mat); if (!f) return; if (!out.has(f)) out.set(f, []); out.get(f).push({ a: t[0], b: t[1], c: t[2], n: normal }); };
    const middle = (t) => new THREE.Vector3().add(t[0]).add(t[1]).add(t[2]).multiplyScalar(1 / 3);
    if (type === "floor") {
      const r = (this.k._room || []).find((x) => x.id === key.slice(5)), o = r && O.get(r.floor); if (!o) return out;
      let maxY = -1e9; for (const d of o.d) for (let j = 1; j < d.p.length; j += 3) maxY = Math.max(maxY, d.p[j] / 100);
      for (const d of o.d) for (const t of this.tri({ d: [d] }, d.m)) if (Math.abs(t[3].y) > 0.7 && [0, 1, 2].every((i) => Math.abs(t[i].y - maxY) < 0.01)) add(o.n, d.m, t, new THREE.Vector3(0, 1, 0));
    } else if (type === "wall") {
      const r = (this.k._room || []).find((x) => x.id === key.slice(5)); if (!r) return out;
      for (const n of this.wallS()) { const o = O.get(n); if (!o) continue;
        for (const t of this.tri(o, "wall")) {
          if (Math.abs(t[3].y) > 0.3) continue;
          const c = middle(t), forward = this.roomBox(r, c.clone().addScaledVector(t[3], 0.12)), rear = this.roomBox(r, c.clone().addScaledVector(t[3], -0.12));
          if (forward !== rear) add(n, "wall", t, forward ? t[3] : t[3].clone().negate());
        } }
    } else if (type === "facade") {
      const outdoor = (p) => !this.roomAt(p), indoor = (c, n) => [0.2, 0.35, 0.5, 0.7].some((d) => this.roomAt(c.clone().addScaledVector(n, -d)));
      for (const n of [...this.wallS(), ...this.roofS()]) { const o = O.get(n); if (!o) continue;
        for (const t of this.tri(o, "wall")) {
          if (Math.abs(t[3].y) > 0.3) continue;
          const c = middle(t);
          for (const nn of [t[3], t[3].clone().negate()]) if (outdoor(c.clone().addScaledVector(nn, 0.15)) && indoor(c, nn)) { add(n, "wall", t, nn); break; }
        } }
    } else if (type === "roof") {
      for (const n of this.roofS()) { const o = O.get(n); if (!o) continue;
        for (const t of this.tri(o, "roof")) { if (Math.abs(t[3].y) < 0.2) continue; add(n, "roof", t, t[3].y < 0 ? t[3].clone().negate() : t[3]); } }
    } else if (type === "part") {
      const [trunk, mat] = key.slice(4).split("|"), nameLabel = [...O.keys()].filter((x) => x === trunk || x.startsWith(trunk + "_"));
      const box = new THREE.Box3(); for (const n of nameLabel) { const b = this.k._objBox().get(n); if (b) box.union(b); }
      const c0 = box.getCenter(new THREE.Vector3());
      for (const n of nameLabel) for (const t of this.tri(O.get(n), mat)) { const c = middle(t); add(n, mat, t, c.sub(c0).dot(t[3]) < 0 ? t[3].clone().negate() : t[3]); }
    }
    return out;
  },
  geometry(itemList, offsetBy, inv) {   // plana UV i meter per triangel: väggar (vågrätt, höjd), golv (x, z), lutande tak längs fallet
    const pos = new Float32Array(itemList.length * 9), nor = new Float32Array(itemList.length * 9), uv = new Float32Array(itemList.length * 6);
    const T = new THREE.Vector3(), Bt = new THREE.Vector3(), P = new THREE.Vector3();
    itemList.forEach((t, i) => {
      const n = t.n;
      if (Math.abs(n.y) > 0.9) { T.set(1, 0, 0); Bt.set(0, 0, -1); } else { T.set(n.z, 0, -n.x).normalize(); Bt.crossVectors(n, T); }
      [t.a, t.b, t.c].forEach((v, j) => {
        P.copy(v).addScaledVector(n, offsetBy).applyMatrix4(inv);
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
  entry(key) { return this.preview && this.preview.key === key ? this.preview.e : this.data.surfaces[key]; },
  sign(e) { return e ? `${e.type}|${e.bib || e.media || e.preview || ""}|${e.scale}|${this.k._real ? "u" : "l"}` : ""; },
  async apply() {
    if (!this.k._scen || this.stop_) return;
    const keys = new Set([...Object.keys(this.data.surfaces), ...(this.preview ? [this.preview.key] : [])]);
    for (const key of [...this.layer.keys()]) if (!keys.has(key)) this.takeAway(key);
    await Promise.all([...keys].map((key) => this.build(key)));
    this.k._drawNow();
  },
  async build(key) {
    const e = this.entry(key), s = this.sign(e), L = this.layer.get(key);
    if (L && L.sign === s) return;
    let tex;
    try { tex = e.type === "bib" ? this.bibTex(e.bib) : e.type === "preview" ? this.preview.tex : await this.photoTex(e.media); }
    catch (x) { console.warn("sg-hus-3d ytor: bilden kunde inte laddas – modellens färg visas", key, x); this.takeAway(key); return; }
    if (this.stop_ || this.sign(this.entry(key)) !== s) return;   // ändrades medan bilden laddades
    this.takeAway(key);
    const t = tex.clone(); t.repeat.set(1 / e.scale, 1 / e.scale);
    const bib = e.type === "bib" ? BIBM[e.bib] : null, ultra = !!this.k._real, mesh = [];
    const fs = typeOf(key) === "wall" || typeOf(key) === "facade" ? 0.005 : 0.003;
    for (const [f, itemList] of this.triangles(key)) {
      if (!itemList.length) continue;
      f.updateMatrixWorld(true);
      const inv = f.matrixWorld.clone().invert();
      const eg = { map: t, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };
      const m = ultra ? new THREE.MeshStandardMaterial(Object.assign(eg, { roughness: bib ? bib.r : 0.75, metalness: (bib && bib.m) || 0, bumpMap: t, bumpScale: bib ? 0.6 : 1.2 }))
        : new THREE.MeshLambertMaterial(eg);
      const me = new THREE.Mesh(this.geometry(itemList, fs, inv), m);
      me.name = "yta_" + key; me.receiveShadow = !!f.receiveShadow; me.castShadow = false; me.userData.surface = key;
      f.add(me); mesh.push(me);
    }
    this.layer.set(key, { sign: s, mesh, tex: t });
  },
  takeAway(key) {
    const L = this.layer.get(key); if (!L) return;
    for (const m of L.mesh) { m.geometry.dispose(); m.material.dispose(); if (m.parent) m.parent.remove(m); }
    L.tex.dispose(); this.layer.delete(key);
  },
  follow() {   // körs före varje bild: följ originalets färgförhållande, göm vid Värmekartan/snö
    for (const L of this.layer.values()) for (const m of L.mesh) {
      const pm = m.parent && m.parent.material; if (!pm || !pm.color) continue;
      const b = pm.userData.baseColor, c = pm.color;
      let isVisible = pm.visible !== false, f = 1;
      if (b) {
        const r = c.r / Math.max(b.r, 0.02), g = c.g / Math.max(b.g, 0.02), bl = c.b / Math.max(b.b, 0.02), mx = Math.max(r, g, bl), mn = Math.min(r, g, bl);
        f = (r + g + bl) / 3; if (mx / Math.max(mn, 0.02) > 1.3 || f > 1.2) isVisible = false;
      }
      m.visible = isVisible; if (!isVisible) continue;
      m.material.color.setScalar(Math.min(1, f));
      if (pm.emissive && m.material.emissive) { m.material.emissive.copy(pm.emissive); m.material.emissiveIntensity = pm.emissiveIntensity; }
      if (m.material.opacity !== pm.opacity) { m.material.opacity = pm.opacity; m.material.transparent = pm.opacity < 1; }
    }
  },

  // ---------- tryck: vilken yta? ----------
  trunks(n) {   // som Tänk om (planera.js): föremålet på lagom nivå (soffan, inte en dyna)
    const alla = [...this.k._objBox().keys()].filter((x) => this.k._isItems(x)), part = n.split("_"), out = [];
    for (let i = 1; i <= part.length; i++) {
      const s = part.slice(0, i).join("_"), nameLabel = alla.filter((x) => x === s || x.startsWith(s + "_"));
      if (nameLabel.length && (!out.length || out[out.length - 1].nameLabel.length !== nameLabel.length)) out.push({ s, nameLabel });
      else if (nameLabel.length) out[out.length - 1] = { s, nameLabel };
    }
    if (!out.length) return n;
    const want = n.startsWith("mobel_") ? 3 : 2; let bestOf = out.length - 1;
    out.forEach((x, i) => { if (x.s.split("_").length <= want) bestOf = i; });
    return out[bestOf].s;
  },
  surfaceAt(e) {
    const k = this.k, tr = k._pickUp(e); if (!tr) return { error: "Ingen yta där. Tryck på ett golv, en vägg, fasaden, taket eller en möbel." };
    const o = tr.object, nm = o.name || "", mat = o.material && o.material.userData && o.material.userData.nameLabel;
    const room = (k._room || []).find((r) => r.floor === nm);
    if (room) return { key: "golv:" + room.id, nameLabel: "Golvet i " + (room.nameLabel || room.id) };
    if (mat === "wall" && (nm === "samling_v|vagg" || this.wallS().has(nm) || this.roofS().has(nm))) {
      const s = tr.point.clone().addScaledVector(k._ray.ray.direction, -0.15), r = this.roomAt(s);
      if (r && !this.roofS().has(nm)) return { key: "vagg:" + r.id, nameLabel: "Väggarna i " + (r.nameLabel || r.id) };
      return { key: "facade", nameLabel: "Fasaden" };
    }
    if (mat === "roof" && this.roofS().has(nm)) return { key: "roof", nameLabel: "Taket" };
    if (!mat || o.material.transparent || /^(mark|gras|glas|vaxt|lov_|jord|vatten)/.test(mat) || /^(mark|trad_|tuja|vaxt)/.test(nm))
      return { error: "Den ytan går inte att ändra här. Tryck på ett golv, en vägg, fasaden, taket eller en möbel." };
    let trunk = null;
    const n = k._isItems(nm) ? nm : k._itemsAtPoint(tr.point);
    if (n && k._isItems(n)) trunk = this.trunks(n);
    else if (!nm.startsWith("samling_") && nm) trunk = nm.split("_").slice(0, 2).join("_");
    if (!trunk || !/^[\w-]{1,80}$/.test(trunk) || !/^[\w-]{1,60}$/.test(mat)) return { error: "Den ytan går inte att ändra här (den är sammanslagen i modellen). Prova en annan del." };
    const fn = k._itemsName ? k._itemsName(trunk) : trunk;
    return { key: `del:${trunk}|${mat}`, nameLabel: `${fn} – ${matName(mat, o.material.userData.baseColor)}` };
  },
  highlight(key) {   // gul ton på den valda ytan en kort stund (ingen rörelse)
    this.highlightOf();
    const grp = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    for (const [f, itemList] of this.triangles(key)) { f.updateMatrixWorld(true); const me = new THREE.Mesh(this.geometry(itemList, 0.008, f.matrixWorld.clone().invert()), m); me.renderOrder = 5; f.add(me); grp.userData[me.uuid] = me; }
    this.mark = { m, mesh: Object.values(grp.userData) };
    clearTimeout(this.groundT); this.groundT = setTimeout(() => { this.highlightOf(); this.k._drawNow(); }, 1600);
    this.k._drawNow();
    return this.mark.mesh.length;
  },
  highlightOf() { if (!this.mark) return; for (const me of this.mark.mesh) { me.geometry.dispose(); if (me.parent) me.parent.remove(me); } this.mark.m.dispose(); this.mark = null; },

  // ---------- raden och panelen (bara admin) ----------
  buildRow() {
    const k = this.k;
    this.rad = k._ovRow("surfaces");
    this.rad.innerHTML = `<style>${CSS}</style>${ICON}<span class="ovt"><b>Egna ytor</b> – golv, väggar, fasad, tak och möbler med eget material eller ett foto. Alla ser ytorna.</span>
      <div class="ovk"><button type="button" data-yt="toggle" aria-pressed="false">Ändra ytor</button></div>
      <div class="ytpanel" hidden></div><p class="ovstatus" role="status" aria-live="polite"></p>`;
    this.button = this.rad.querySelector("[data-yt=toggle]"); this.panel = this.rad.querySelector(".ytpanel"); this.statusEl = this.rad.querySelector(".ovstatus");
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("change", (e) => this.others(e));
    this.rad.addEventListener("input", (e) => this.others(e, true));
    this.rad.addEventListener("keydown", (e) => { if (e.key === "Escape" && this.turnedOn) { e.stopPropagation(); e.preventDefault(); this.esc(); } });
    this.tangent = (e) => { if (e.key === "Escape" && this.turnedOn) { e.stopPropagation(); this.esc(); } };
    k._canvas.addEventListener("keydown", this.tangent);
  },
  notify(t) { if (!this.statusEl) return; clearTimeout(this.stm); this.statusEl.textContent = t || ""; if (t) this.stm = setTimeout(() => { this.statusEl.textContent = ""; }, 9000); },
  assign(turnedOn) {
    const k = this.k; this.turnedOn = turnedOn;
    this.button.setAttribute("aria-pressed", String(turnedOn)); this.button.textContent = turnedOn ? "Klar med ytor" : "Ändra ytor";
    if (turnedOn) k._pressHook = this.hook = (e) => { this.press(e); return true; };
    else { if (k._pressHook === this.hook) k._pressHook = null; this.cancelPreview(); this.selected = null; this.step = null; this.highlightOf(); k._drawNow(); }
    this.draw();
    this.notify(turnedOn ? "Tryck på en yta i 3D: golv, vägg, fasad, tak eller en möbel. Esc avslutar." : "Ytorna är sparade i HA och syns på alla skärmar.");
  },
  busy() { if (this.saving) { this.notify("Sparar … vänta tills det är klart."); return true; } return false; },
  esc() {
    if (this.busy()) return;
    if (this.step) { this.cancelPreview(); this.step = null; this.draw(true); this.notify("Avbrutet. Ytan är oförändrad."); }
    else if (this.selected) { this.selected = null; this.highlightOf(); this.draw(); this.notify("Ingen yta vald. Tryck på en ny yta eller Klar med ytor."); this.button.focus(); }
    else { this.assign(false); this.button.focus(); }
  },
  press(e) {
    if (this.k._pressHook !== this.hook || this.busy()) return;
    if (this.step === "photo") return this.notify("Spara eller avbryt fotot först.");
    const y = this.surfaceAt(e);
    if (y.error) return this.notify(y.error);
    this.choose(y, true);
  },
  nowText(e) {
    if (!e) return "Modellens färg";
    if (e.type === "bib") return BIBM[e.bib].nameLabel;
    return `Eget foto, ${number(e.scale * 100, 0)} cm per ruta`;
  },
  choose(y, focus) {
    if (!this.triangles(y.key).size) return this.notify("Den ytan går inte att ändra här. Prova en annan del.");
    this.cancelPreview(); this.selected = y; this.step = null; this.highlight(y.key); this.draw(focus);
    this.notify(`${y.nameLabel} vald.`);
  },
  choiceList() {   // samma val utan att trycka i 3D (tangentbord, skärmläsare)
    const room = (this.k._room || []).slice().sort((a, b) => String(a.nameLabel).localeCompare(String(b.nameLabel), "sv")), v = this.selected && this.selected.key;
    const opt = (key, nameLabel) => `<option value="${esc(key)}"${key === v ? " selected" : ""}>${esc(nameLabel)}</option>`;
    return `<label>Yta: <select data-ytval><option value="">Välj yta …</option>${opt("facade", "Fasaden")}${opt("roof", "Taket")}
      <optgroup label="Golv">${room.map((r) => opt("golv:" + r.id, "Golvet i " + (r.nameLabel || r.id))).join("")}</optgroup>
      <optgroup label="Väggar">${room.map((r) => opt("vagg:" + r.id, "Väggarna i " + (r.nameLabel || r.id))).join("")}</optgroup></select></label>`;
  },
  draw(focus) {
    const p = this.panel; if (!p) return;
    p.hidden = !this.turnedOn;
    if (!this.turnedOn) { p.innerHTML = ""; return; }
    const v = this.selected;
    if (!v) { p.innerHTML = `<p class="ytnu">Tryck på en yta i 3D-bilden (golv, vägg, fasad, tak eller en möbel), eller välj i listan. Ytan blir gul en kort stund.</p>${this.choiceList()}`; return; }
    const type = typeOf(v.key), e = this.data.surfaces[v.key];
    let h = `<h3 tabindex="-1">Utseende: ${esc(v.nameLabel)}</h3><p class="ytnu">Nu: ${esc(this.nowText(e))}.</p>${this.step ? "" : this.choiceList()}`;
    if (this.step === "photo") h += this.photoHtml(type);
    else if (this.step === "multi") h += this.multiHtml(type);
    else {
      const itemList = BIB.filter((b) => b.type.includes(type));
      h += `<fieldset><legend>Material</legend><div class="ytbib">${itemList.map((b) => `<button type="button" data-bib="${b.id}" aria-pressed="${!!(e && e.type === "bib" && e.bib === b.id)}"><img src="${this.thumb(b.id)}" alt=""><span>${esc(b.nameLabel)}</span></button>`).join("")}</div></fieldset>
        <div class="ytk"><button type="button" data-yt="camera">Ta ett kort</button><button type="button" data-yt="choose">Välj en bild</button>
        <button type="button" data-yt="ater"${e ? "" : " disabled"}>Återställ</button>
        ${(type === "floor" || type === "wall") && e ? `<button type="button" data-yt="multi">Använd i fler rum …</button>` : ""}
        <button type="button" data-yt="done">Välj en annan yta</button></div>
        <input type="file" accept="image/*" capture="environment" data-fil="camera" hidden><input type="file" accept="image/*" data-fil="choose" hidden>`;
    }
    p.innerHTML = h;
    if (this.step === "photo") this.photoConnect();
    if (focus) { const f = p.querySelector(this.step === "photo" ? ".ytutsnitt" : "h3"); if (f) f.focus({ preventScroll: false }); }
  },
  async click(ev) {
    const b = ev.target.closest("button"); if (!b || !this.rad.contains(b)) return;
    const a = b.dataset.yt, v = this.selected;
    if (this.busy()) return;
    if (a === "toggle") return this.assign(!this.turnedOn);
    if (b.dataset.bib && v) return this.saveBib(v, b.dataset.bib);
    if (a === "camera" || a === "choose") return this.panel.querySelector(`[data-fil=${a}]`).click();
    if (a === "ater" && v) return this.restore(v);
    if (a === "done") { this.selected = null; this.highlightOf(); this.draw(); this.button.focus(); return this.notify("Tryck på en ny yta i 3D."); }
    if (a === "multi") { this.step = "multi"; this.draw(true); return; }
    if (a === "flerspara" && v) return this.saveMulti(v);
    if (a === "cancel") return this.esc();
    if (a === "save" && v) return this.savePhoto(v);
  },
  others(ev, live) {
    const t = ev.target;
    if (!live && t.dataset.ytval != null) { const o = t.selectedOptions[0]; if (o && o.value && !this.busy()) this.choose({ key: o.value, nameLabel: o.textContent }, true); return; }
    if (!live && t.dataset.fil) { const f = t.files && t.files[0]; t.value = ""; if (f) this.openUpPhoto(f); return; }
    if (!this.photo) return;
    if (t.dataset.ytzoom != null) { this.zoomTo(Number(t.value)); return; }
    if (t.dataset.ytskala != null && !live) { const cm = Number(t.value); if (cm > 0) { this.photo.scale = cm / 100; this.syncScale(); this.showPreview(); } return; }
    if (t.dataset.ytcm != null) { const cm = Number(t.value); if (cm >= 5 && cm <= 1000) { this.photo.scale = cm / 100; if (!live) this.syncScale(); this.showPreview(); } return; }
    if (t.dataset.ytljus != null && !live) { this.photo.light = t.checked; this.showPreview(); return; }
    if (t.dataset.ytsom != null && !live) { this.photo.seamless = t.checked; this.showPreview(); return; }
  },

  // ---------- bibliotek och återställning ----------
  async saveBib(v, id) {
    if (this.saving) return; this.saving = true;
    try { return await this.saveBibRun(v, id); } finally { this.saving = false; }
  },
  async saveBibRun(v, id) {
    const old = this.data.surfaces[v.key];
    this.notify("Sparar …");
    try {
      await this.write((y) => { y[v.key] = { type: "bib", bib: id, scale: BIBM[id].scale, t: new Date().toISOString() }; });
      await this.clearMedia(old && old.media);
      this.draw(); const f = this.panel.querySelector(`[data-bib="${id}"]`); if (f) f.focus();
      this.notify(`${BIBM[id].nameLabel} sparat: ${v.nameLabel}. Syns på alla skärmar.`);
    } catch (x) { console.error("sg-hus-3d ytor: spara", x); this.notify(`Kunde inte spara (${x && x.message ? x.message : "fel"}). Ytan är oförändrad.`); }
  },
  async restore(v) {
    if (this.saving) return; this.saving = true;
    try { return await this.restoreRun(v); } finally { this.saving = false; }
  },
  async restoreRun(v) {
    const old = this.data.surfaces[v.key];
    this.notify("Återställer …");
    try {
      await this.write((y) => { delete y[v.key]; });
      await this.clearMedia(old && old.media);
      this.draw(); const f = this.panel.querySelector("h3"); if (f) f.focus();
      this.notify(`${v.nameLabel} har modellens färg igen.`);
    } catch (x) { this.notify(`Kunde inte återställa (${x && x.message ? x.message : "fel"}).`); }
  },
  multiHtml(type) {
    const v = this.selected, own = v.key.slice(5), room = (this.k._room || []).filter((r) => r.id !== own);
    return `<fieldset><legend>Använd samma ${type === "floor" ? "golv" : "väggar"} i fler rum</legend><div class="ytrum">${room.map((r) => `<label><input type="checkbox" data-rum="${esc(r.id)}">${esc(r.nameLabel || r.id)}</label>`).join("")}</div></fieldset>
      <div class="ytk"><button type="button" data-yt="flerspara">Använd i valda rum</button><button type="button" data-yt="cancel">Avbryt</button></div>`;
  },
  async saveMulti(v) {
    if (this.saving) return; this.saving = true;
    try { return await this.saveMultiRun(v); } finally { this.saving = false; }
  },
  async saveMultiRun(v) {
    const type = typeOf(v.key), e = this.data.surfaces[v.key], choice = [...this.panel.querySelectorAll("[data-rum]:checked")].map((i) => i.dataset.rum);
    if (!e) return;
    if (!choice.length) return this.notify("Kryssa i minst ett rum.");
    const replace = choice.map((r) => this.data.surfaces[type + ":" + r]).filter((x) => x && x.media && x.media !== e.media).map((x) => x.media);
    this.notify("Sparar …");
    try {
      await this.write((y) => { for (const r of choice) y[type + ":" + r] = Object.assign({}, e, { t: new Date().toISOString() }); });
      for (const m of replace) await this.clearMedia(m);
      this.step = null; this.draw(true); this.notify(`Samma ${type === "floor" ? "golv" : "väggar"} i ${choice.length} rum till.`);
    } catch (x) { this.notify(`Kunde inte spara (${x && x.message ? x.message : "fel"}).`); }
  },

  // ---------- foto: utsnitt, skala, förhandsvisning, spara ----------
  async openUpPhoto(fil) {
    if (fil.type && !/^image\//.test(fil.type)) return this.notify("Filen är inte en bild.");
    if (fil.size > 60e6) return this.notify("Bilden är för stor (över 60 MB).");
    this.notify("Läser bilden …");
    const selected = this.selected;
    const url = URL.createObjectURL(fil), img = new Image();
    try { img.src = url; await img.decode(); }
    catch (x) { URL.revokeObjectURL(url); return this.notify("Bilden gick inte att läsa. Prova en JPEG eller PNG (HEIC fungerar inte i alla webbläsare)."); }
    // arbeta med högst 2048 px (stora telefonbilder tar annars mycket minne)
    const sk = Math.min(1, 2048 / Math.max(img.naturalWidth, img.naturalHeight)), src = document.createElement("canvas");
    src.width = Math.max(1, Math.round(img.naturalWidth * sk)); src.height = Math.max(1, Math.round(img.naturalHeight * sk));
    const sx = src.getContext("2d"); sx.imageSmoothingQuality = "high"; sx.drawImage(img, 0, 0, src.width, src.height); URL.revokeObjectURL(url);
    if (!this.turnedOn || this.selected !== selected || !selected) return;   // ytan byttes eller panelen stängdes medan bilden lästes
    const type = typeOf(this.selected.key);
    this.photo = { src, zoom: 1, cx: 0.5, cy: 0.5, scale: TYPE[type].scale, light: true, seamless: true, tile: document.createElement("canvas") };
    this.photo.tile.width = this.photo.tile.height = S;
    this.step = "photo"; this.draw(true);
    this.showPreview(true);
    this.notify("Dra bilden så att rutan bara visar ytan. Förhandsvisningen syns i 3D.");
  },
  photoHtml(type) {
    const f = this.photo, cm = Math.round(f.scale * 100), choice = [25, 50, 100, 200, 400];
    return `<div class="ytfoto"><canvas class="ytutsnitt" width="320" height="320" tabindex="0" role="img" aria-label="Utsnitt av fotot. Dra eller använd piltangenterna för att flytta, plus och minus för att zooma."></canvas>
      <div class="ytsida">
        <label>Zoom <input type="range" min="1" max="6" step="0.1" value="${f.zoom}" data-ytzoom aria-valuetext="${number(f.zoom, 1)} gånger"></label>
        <label>Hur bred är rutan i verkligheten?
          <select data-ytskala>${choice.map((v) => `<option value="${v}"${v === cm ? " selected" : ""}>${v < 100 ? v + " cm" : number(v / 100, 0) + " m"}</option>`).join("")}${choice.includes(cm) ? "" : `<option value="${cm}" selected>${cm} cm</option>`}</select></label>
        <label>eller exakt <input type="number" min="5" max="1000" step="1" value="${cm}" data-ytcm aria-label="Rutans bredd i centimeter"> cm</label>
        <p>${esc(TYPE[type].tips)}</p>
        <label><input type="checkbox" data-ytljus${f.light ? " checked" : ""}> Jämna ut ljuset</label>
        <label><input type="checkbox" data-ytsom${f.seamless ? " checked" : ""}> Sömlös (kanterna möts)</label>
        <div style="display:flex;gap:8px;align-items:center"><canvas class="ytprov" width="256" height="256" role="img" aria-label="Så upprepas mönstret, två gånger två rutor"></canvas><p>Så upprepas mönstret (2 × 2). Förhandsvisningen syns också i 3D.</p></div>
      </div></div>
      <div class="ytk"><button type="button" data-yt="save">Spara</button><button type="button" data-yt="cancel">Avbryt</button></div>`;
  },
  syncScale() {
    const cm = Math.round(this.photo.scale * 100), s = this.panel.querySelector("[data-ytskala]"), n = this.panel.querySelector("[data-ytcm]");
    if (n && Number(n.value) !== cm) n.value = cm;
    if (s) { if (![...s.options].some((o) => Number(o.value) === cm)) { const o = document.createElement("option"); o.value = cm; o.textContent = cm + " cm"; s.append(o); } s.value = String(cm); }
  },
  photoConnect() {
    const c = this.panel.querySelector(".ytutsnitt"), f = this.photo; if (!c || !f) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), V = Math.round((c.getBoundingClientRect().width || 320) * dpr);
    c.width = c.height = V; f.V = V;
    const pointAt = new Map();
    let pinch = null;
    c.addEventListener("pointerdown", (e) => { c.setPointerCapture(e.pointerId); pointAt.set(e.pointerId, { x: e.clientX, y: e.clientY }); c.style.cursor = "grabbing"; if (pointAt.size === 2) { const [a, b] = [...pointAt.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: f.zoom }; } });
    c.addEventListener("pointermove", (e) => {
      const p = pointAt.get(e.pointerId); if (!p) return;
      if (pointAt.size === 2 && pinch) { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...pointAt.values()]; this.zoomTo(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, pinch.d)); return; }
      const r = c.getBoundingClientRect(), dx = (e.clientX - p.x) / r.width, dy = (e.clientY - p.y) / r.height; p.x = e.clientX; p.y = e.clientY;
      this.relocate(-dx, -dy);
    });
    const end = (e) => { pointAt.delete(e.pointerId); if (pointAt.size < 2) pinch = null; c.style.cursor = ""; };
    c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
    c.addEventListener("wheel", (e) => { e.preventDefault(); this.zoomTo(f.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); }, { passive: false });
    c.addEventListener("keydown", (e) => {
      const st = 0.04, m = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
      if (m) { e.preventDefault(); this.relocate(m[0], m[1]); }
      else if (e.key === "+" || e.key === "=") { e.preventDefault(); this.zoomTo(f.zoom * 1.15); }
      else if (e.key === "-") { e.preventDefault(); this.zoomTo(f.zoom / 1.15); }
    });
    this.drawCrop();
  },
  // utsnittet = en kvadrat i bilden: mitt (cx, cy) i andelar, sida = kortaste sidan / zoom
  cell() { const f = this.photo, w = f.src.width, h = f.src.height, s = Math.min(w, h) / f.zoom; return { s, x: Math.min(w - s, Math.max(0, f.cx * w - s / 2)), y: Math.min(h - s, Math.max(0, f.cy * h - s / 2)) }; },
  relocate(dx, dy) {   // dx/dy i andelar av rutan
    const f = this.photo, r = this.cell();
    f.cx = (r.x + r.s / 2 + dx * r.s) / f.src.width; f.cy = (r.y + r.s / 2 + dy * r.s) / f.src.height;
    const r2 = this.cell(); f.cx = (r2.x + r2.s / 2) / f.src.width; f.cy = (r2.y + r2.s / 2) / f.src.height;   // håll inom bilden
    this.drawCrop(); this.showPreview();
  },
  zoomTo(z) {
    const f = this.photo; f.zoom = Math.min(6, Math.max(1, z || 1));
    const r = this.cell(); f.cx = (r.x + r.s / 2) / f.src.width; f.cy = (r.y + r.s / 2) / f.src.height;
    const sl = this.panel.querySelector("[data-ytzoom]"); if (sl) { sl.value = f.zoom; sl.setAttribute("aria-valuetext", `${number(f.zoom, 1)} gånger`); }
    this.drawCrop(); this.showPreview();
  },
  drawCrop() {
    const c = this.panel && this.panel.querySelector(".ytutsnitt"), f = this.photo; if (!c || !f) return;
    const x = c.getContext("2d"), r = this.cell(); x.imageSmoothingQuality = "high";
    x.drawImage(f.src, r.x, r.y, r.s, r.s, 0, 0, c.width, c.height);
  },
  process() {
    const f = this.photo, r = this.cell(), x = f.tile.getContext("2d");
    x.imageSmoothingQuality = "high"; x.drawImage(f.src, r.x, r.y, r.s, r.s, 0, 0, S, S);
    if (f.light) evenLight(f.tile);
    if (f.seamless) seamless(f.tile);
  },
  showPreview(direct) {
    clearTimeout(this.forT);
    const run = () => {
      if (!this.photo || !this.selected) return;
      this.process();
      const p = this.panel.querySelector(".ytprov");
      if (p) { const x = p.getContext("2d"); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) x.drawImage(this.photo.tile, i * 128, j * 128, 128, 128); }
      if (!this.preview || this.preview.key !== this.selected.key) { this.cancelPreview(true); this.preview = { key: this.selected.key, tex: this.prepare(new THREE.CanvasTexture(this.photo.tile)), n: 0 }; }
      else this.preview.tex.needsUpdate = true;
      this.preview.e = { type: "preview", preview: "f" + (++this.preview.n), scale: this.photo.scale };
      this.apply();
    };
    if (direct) run(); else this.forT = setTimeout(run, 180);
  },
  cancelPreview(silent) {
    clearTimeout(this.forT);
    if (this.preview) { const key = this.preview.key; this.preview.tex.dispose(); this.preview = null; this.takeAway(key); if (!silent) this.apply(); }
    if (!silent) this.photo = null;
  },
  async savePhoto(v) {
    if (this.saving) return; this.saving = true;
    try { return await this.savePhotoRun(v); } finally { this.saving = false; }
  },
  async savePhotoRun(v) {
    const f = this.photo; if (!f) return;
    const button = this.panel.querySelector("[data-yt=save]"); button.disabled = true; button.setAttribute("aria-busy", "true");
    clearTimeout(this.forT); this.process();
    const old = this.data.surfaces[v.key];
    let media = null, written = false;
    this.notify("Sparar bilden i HA …");
    try {
      const blob = await new Promise((ok, error) => f.tile.toBlob((b) => (b ? ok(b) : error(new Error("bilden kunde inte kodas"))), "image/jpeg", 0.85));
      media = await this.loadUp(blob);
      // visa det nya fotot direkt ur förhandsvisningen (ingen ny hämtning)
      const t = this.prepare(new THREE.CanvasTexture(f.tile)); this.texC.set(media, Promise.resolve(t));
      await this.write((y) => { y[v.key] = { type: "photo", media, scale: f.scale, t: new Date().toISOString() }; });
      written = true;
      this.cancelPreview(true); this.photo = null; this.step = null;
      await this.apply();
      await this.clearMedia(old && old.media);
      this.draw(true); this.notify(`Fotot sparat: ${v.nameLabel}. Syns på alla skärmar.`);
    } catch (x) {
      console.error("sg-hus-3d ytor: spara foto", x);
      if (media && !written) { this.texC.delete(media); this.clearMedia(media); }
      button.disabled = false; button.removeAttribute("aria-busy");
      this.notify(`Kunde inte spara (${x && x.message ? x.message : "fel"}). Ytan är oförändrad – försök igen eller Avbryt.`);
    }
  },
};
