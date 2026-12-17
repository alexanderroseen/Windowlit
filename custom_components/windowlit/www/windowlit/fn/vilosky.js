// SL-c (REGISTER SL-23): det som ritas i skärmsläckaren utöver text – adventsljus, solbåge, månens fas och frost i hörnen.
// Små SVG utan bilder eller animationer (iPaden står på dygnet runt). Laddas bara av fn/viloinfo.js, alltså först i vila.
// All grafik är dekoration (aria-hidden): samma sak står alltid i text bredvid.
import { manfas, phaseName } from "./vaderlager.js";
import { theMoon, moonImage, sunImage } from "./astro.js";   // SL-44: månen på riktigt

// skivan som bild (samma canvas som i 3D), omgjord bara när månen ändrats
let url = null, urlOf = null;
let sUrl = null, sOf = null;
const sunImg = (h) => { const c = sunImage(h); if (c !== sOf) { sUrl = c.toDataURL(); sOf = c; } return `<img alt="" src="${sUrl}" width="200" height="200">`; };
const moonImg = (m, px) => { const c = moonImage(m); if (c !== urlOf) { url = c.toDataURL(); urlOf = c; } return `<img alt="" src="${url}" width="${px}" height="${px}">`; };

export const FROST_DEGREES = -15;   // samma gräns som gamla skärmsläckaren
export const CSS = `
  .vilo-info .vljus,.vilo-info .vbage{display:block;margin-top:6px}
  .vilo-info .vr svg{vertical-align:middle;overflow:visible}
  .vilo-info.vh-no .vljus,.vilo-info.vh-no .vbage{margin-left:auto}
  .vilo-info .vman svg{margin-right:8px}
  .vilo-frost{position:absolute;inset:0;pointer-events:none;background:
    radial-gradient(ellipse 32% 42% at 0 0,var(--sg-himmel-1,rgba(225,240,255,.55)),transparent 70%),radial-gradient(ellipse 32% 42% at 100% 0,var(--sg-himmel-1,rgba(225,240,255,.55)),transparent 70%),
    radial-gradient(ellipse 36% 30% at 0 100%,var(--sg-himmel-2,rgba(225,240,255,.45)),transparent 70%),radial-gradient(ellipse 36% 30% at 100% 100%,var(--sg-himmel-2,rgba(225,240,255,.45)),transparent 70%)}
  .vilo.tappad .vilo-frost,.vilo.tappad .vilo-himmel{display:none}
  .vilo-himmel>div+div{z-index:2}
  .vilo-himmel,.vilo-himmel>div{position:absolute;inset:0;pointer-events:none;overflow:hidden}
  .vilo-himmel i{position:absolute;display:block}
  .vilo-himmel .vst{position:absolute;left:0;top:0;width:100%;height:24%;fill:var(--sg-himmel-3,#eef2ff)}
  .vilo-himmel .vmo{height:9%;background:radial-gradient(closest-side,var(--sg-himmel-4,rgba(226,232,242,1)),var(--sg-himmel-5,rgba(226,232,242,.6)) 55%,transparent);animation:sg-moln 140s ease-in-out infinite alternate}
  .vilo-himmel .vn{left:-10%;top:-4%;width:120%;height:30%;background:radial-gradient(ellipse 28% 55% at 28% 30%,var(--sg-himmel-6,rgba(90,255,170,.34)),transparent),radial-gradient(ellipse 34% 42% at 62% 20%,var(--sg-himmel-7,rgba(70,220,200,.28)),transparent),radial-gradient(ellipse 20% 60% at 80% 36%,var(--sg-himmel-8,rgba(150,120,255,.2)),transparent)}
  .vilo-himmel .vro{left:0;top:0;width:100%;height:30%;background:linear-gradient(rgba(255,150,90,.30),var(--sg-himmel-9,rgba(255,120,110,.12)) 55%,transparent)}
  .vilo-himmel .vsol{position:absolute;margin:-100px;line-height:0}
  .vilo-himmel .vmane{position:absolute;margin:-30px;line-height:0}
  .vilo-himmel .vmane::before{content:"";position:absolute;inset:-150%;border-radius:50%;opacity:var(--o);background:radial-gradient(closest-side,rgba(200,216,255,.55) 0,rgba(190,208,255,.22) 30%,rgba(180,200,255,.07) 60%,transparent)}
  .vilo-himmel .vmane img{position:relative}
  @keyframes sg-moln{from{transform:translateX(-12%)}to{transform:translateX(12%)}}
  @media (prefers-reduced-motion: reduce){.vilo-himmel .vmo{animation:none}}
`;

/** ljusstake med fyra ljus, n av dem tända */
export function light(n) {
  const L = [0, 1, 2, 3].map((i) => {
    const x = 4 + i * 16, turnedOn = i < n;
    return `<rect x="${x}" y="14" width="7" height="18" rx="1.5" style="fill:var(--sg-himmel-13,#f1ead6)" opacity="${turnedOn ? 1 : 0.4}"/>` +
      (turnedOn ? `<path d="M${x + 3.5} 2c3 4 4 6 4 7.5a4 4 0 0 1-8 0c0-1.5 1-3.5 4-7.5z" style="fill:var(--sg-ljus-pa,#ffc861)"/>` : "");
  }).join("");
  return `<svg width="62" height="36" viewBox="0 0 62 36" aria-hidden="true">${L}<rect x="0" y="32" width="62" height="3" rx="1.5" style="fill:var(--sg-vila-dampad,#dcd8cf)"/></svg>`;
}

/** var på bågen solen står: 0 = soluppgång, 1 = solnedgång, null = under horisonten eller okänt */
export function sunMode(s, now = Date.now()) {
  if (!s || s.state !== "above_horizon") return null;
  const down = Date.parse(s.attributes.next_setting), up = Date.parse(s.attributes.next_rising) - 864e5;   // dagens uppgång ≈ morgondagens − 24 h
  return down > up ? Math.max(0, Math.min(1, (now - up) / (down - up))) : null;
}

/** solbågen med en prick där solen är; utan prick (streckad) när solen är nere */
export function arc(p) {
  const dot = p === null ? "" : `<circle cx="${(80 - 74 * Math.cos(Math.PI * p)).toFixed(1)}" cy="${(40 - 34 * Math.sin(Math.PI * p)).toFixed(1)}" r="6" style="fill:var(--sg-ljus-pa,#ffc861)"/>`;
  return `<svg width="160" height="44" viewBox="0 0 160 44" aria-hidden="true"><path d="M6 40A74 34 0 0 1 154 40" fill="none" style="stroke:var(--sg-vila-dampad,#dcd8cf)" stroke-width="2"${p === null ? ' stroke-dasharray="4 6"' : ""}/>` +
    `<line x1="0" y1="40" x2="160" y2="40" style="stroke:var(--sg-vila-dampad,#dcd8cf)" stroke-width="1.5" opacity=".7"/>${dot}</svg>`;
}

/** månskivan i fas p (0 = ny, 0,5 = full): upplyst till höger när den växer */
export function slab(p) {
  const r = 11, k = Math.cos(2 * Math.PI * p), rx = Math.max(0.01, Math.abs(k) * r).toFixed(2);
  const d = `M0-${r}A${r} ${r} 0 0 1 0 ${r}A${rx} ${r} 0 0 ${k > 0 ? 0 : 1} 0-${r}Z`;
  return `<svg width="24" height="24" viewBox="-12 -12 24 24" aria-hidden="true"><circle r="${r}" style="fill:var(--sg-himmel-14,#465060)"/><path d="${d}" style="fill:var(--sg-himmel-15,#ece8dc)"${p > 0.5 ? ' transform="scale(-1,1)"' : ""}/></svg>`;
}

const OVERCAST = /cloudy|rainy|pouring|snowy|fog|hail|lightning|exceptional/;
/** månraden: bara när solen är nere och himlen inte är täckt; "" annars */
export function moon(sun, weather, now = new Date(), locality = []) {
  if (!sun || sun.state !== "below_horizon") return "";
  const m = theMoon(...locality, now.getTime()); if (m.height <= 0) return "";
  const v = weather && weather.state;
  if (v && v !== "partlycloudy" && OVERCAST.test(v)) return "";
  const p = manfas(now), nameLabel = phaseName(p);
  return `${moonImg(m, 24)}<span>${nameLabel[0].toUpperCase() + nameLabel.slice(1)}</span>`;
}

// ---------- SL-23: himlen överst i bilden (under texten), som i gamla skärmsläckaren ----------
// Kameran ser snett nedåt, så 3D-himlen syns knappt: sol, måne, moln, stjärnor och norrsken ritas därför som ett eget lager.
// Himlens grundfärg följer redan solen i 3D-bakgrunden; här läggs bara ett varmt ljus till vid soluppgång och solnedgång.
const BLANKET = { cloudy: 0.9, fog: 0.9, rainy: 0.85, pouring: 0.95, snowy: 0.85, "snowy-rainy": 0.9, "lightning-rainy": 0.95, hail: 0.9, lightning: 0.9, partlycloudy: 0.45, "windy-variant": 0.6 };
export function cloudiness(v) {
  if (!v) return 0;
  const c = v.attributes && v.attributes.cloud_coverage;
  return Math.max(0, Math.min(1, c != null && Number.isFinite(Number(c)) ? Number(c) / 100 : BLANKET[v.state] || 0));
}
const random = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };   // samma stjärnor varje gång
const STARS = Array.from({ length: 70 }, (_, i) => `<circle cx="${(random(i, 1) * 100).toFixed(1)}%" cy="${(random(i, 2) * random(i, 2) * 100).toFixed(1)}%" r="${random(i, 3) > 0.85 ? 1.6 : 0.9}"/>`).join("");
const CLOUD_PLACE = [[6, 3, 34], [44, 0, 40], [70, 9, 30], [24, 12, 28], [86, 2, 26], [56, 15, 24]];   // vänster %, topp %, bredd %

/** lagrets två delar: det som står still (stjärnor, moln, norrsken) och det som flyttar sig (sol eller måne, kvällsljus) */
export function skyDome(sun, weather, north, now = new Date(), locality = [], right = false) {
  const vx = right ? 8 : 46;   // klockan står i ena övre hörnet: sol och måne håller sig på andra halvan
  const blanket = cloudiness(weather), lowered = !!sun && sun.state === "below_horizon", height = Number(sun && sun.attributes && sun.attributes.elevation);
  let backdrop = "", body = "";
  if (north && lowered && blanket < 0.6) backdrop += '<i class="vn"></i>';
  if (lowered && blanket < 0.7) backdrop += `<svg class="vst" style="opacity:${(1 - blanket).toFixed(2)}">${STARS}</svg>`;
  backdrop += CLOUD_PLACE.slice(0, Math.round(blanket * CLOUD_PLACE.length)).map(([x, y, b], i) => `<i class="vmo" style="left:${x}%;top:${y}%;width:${b}%;animation-delay:-${i * 23}s;opacity:${lowered ? 0.14 : 0.3}"></i>`).join("");
  if (Number.isFinite(height) && height > -6 && height < 8 && blanket < 0.85) body += '<i class="vro"></i>';
  if (blanket < 0.85) {
    const p = sunMode(sun, now.getTime());
    if (p !== null) {
      // samma placering som månen: väderstrecket i sidled, riktig höjd (vintersolen står lågt); utan azimut följs dagens gång
      const az = Number(sun.attributes.azimuth), x = vx + (Number.isFinite(az) ? Math.max(0, Math.min(1, (az - 90) / 180)) : p) * 46;
      const y = 17 - 12 * Math.min(1, Math.max(0, Number.isFinite(height) ? height : 20) / 40);
      body += `<span class="vsol" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;opacity:${(1 - blanket * 0.7).toFixed(2)}">${sunImg(Number.isFinite(height) ? height : 20)}</span>`;
    }
  }
  if (lowered && blanket < 0.85) {
    // månen där den verkligen står: öster till vänster, väster till höger; syns inte under horisonten
    const m = theMoon(...locality, now.getTime());
    if (m.height > 0) {
      const x = vx + Math.max(0, Math.min(1, (m.az - 90) / 180)) * 46, y = 17 - 12 * Math.min(1, m.height / 40);
      body += `<span class="vmane" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--o:${((0.25 + 0.75 * m.share) * (1 - blanket)).toFixed(2)}">${moonImg(m, 60)}</span>`;
    }
  }
  return { backdrop, body };
}
