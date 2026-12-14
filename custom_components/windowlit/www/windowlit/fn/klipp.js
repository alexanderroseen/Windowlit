// Klippet (PLAN-3D fas 4a, prototyp): inspelningen från kamerans minneskort vid en viss tid, via HA:s mediabibliotek (Reolink media_source).
// Struktur (provad 2026-12-06): CAM|<id>|0 → RES|<id>|0|sub → DAY|<id>|0|sub|ÅÅÅÅ|M|D → FILE|<id>|0|sub|<sökväg>|<start ÅÅÅÅMMDDhhmmss>|<slut>.
// Bara admin, laddas först när admin trycker. Klipp och bilder sparas aldrig, hamnar aldrig i export eller tvillingfil.
const ROT = "media-source://reolink";
const TYPER = { motion: "rörelse", person: "person", people: "person", vehicle: "fordon", animal: "djur", pet: "djur", "dog cat": "djur", visitor: "besökare", doorbell: "besökare", package: "paket" };
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
const tal = (s) => new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(8, 10), +s.slice(10, 12), +s.slice(12, 14)).getTime();
const blad = (h, id) => h.callWS({ type: "media_source/browse_media", media_content_id: id }).then((r) => (r && r.children) || []);

let kamCache = null;   // kamerorna i mediabiblioteket: { normaliserat namn: CAM-id }
async function kamerorIMedia(h) {
  if (!kamCache) kamCache = blad(h, ROT).then((c) => Object.fromEntries(c.map((x) => [norm(x.title), x.media_content_id]))).catch((e) => { kamCache = null; throw e; });
  return kamCache;
}
// "00:21:31 0:00:28 Motion Vehicle" → typer i text
function typer(titel) {
  const t = String(titel).replace(/^\S+\s+\S+\s*/, "").toLowerCase(), ut = [];
  for (const [en, sv] of Object.entries(TYPER)) if (t.includes(en) && !ut.includes(sv)) ut.push(sv);
  const prec = ut.filter((x) => x !== "rörelse");   // rörelse säger inget när en precisare typ finns
  return prec.length ? prec : ["rörelse"];
}
// klippen en dag (låg upplösning: snabbt att bläddra och spela på plattan/telefonen)
async function dagensKlipp(h, cam, t) {
  const d = new Date(t), res = cam.replace("/CAM|", "/RES|") + "|sub";
  const dag = `${res.replace("/RES|", "/DAY|")}|${d.getFullYear()}|${d.getMonth() + 1}|${d.getDate()}`;
  const filer = (await blad(h, dag)).filter((x) => x.media_content_id.includes("/FILE|"));
  return filer.map((x) => { const p = x.media_content_id.split("|"); return { id: x.media_content_id, start: tal(p[p.length - 2]), slut: tal(p[p.length - 1]), typer: typer(x.title) }; })
    .filter((x) => Number.isFinite(x.start)).sort((a, b) => a.start - b.start);
}
// klippen runt tiden t: det som täcker t först, sedan de närmaste (helst före t). Över midnatt: även dagen innan.
export async function klippVid(h, kam, t, antal = 4) {
  const m = await kamerorIMedia(h), cam = m[norm(kam.namn)] || m[norm(kam.id)];
  if (!cam) return { saknas: true };
  let lista = await dagensKlipp(h, cam, t);
  if (new Date(t).getHours() < 1) lista = (await dagensKlipp(h, cam, t - 3600e3).catch(() => [])).concat(lista);
  const tackt = lista.find((x) => x.start - 5e3 <= t && t <= x.slut + 30e3) || null;
  const nara = lista.filter((x) => x !== tackt).sort((a, b) => Math.abs(a.start - t) - Math.abs(b.start - t)).slice(0, antal - (tackt ? 1 : 0));
  return { tackt, klipp: (tackt ? [tackt] : []).concat(nara).sort((a, b) => a.start - b.start), dagen: lista.length };
}
export const lank = (h, id) => h.callWS({ type: "media_source/resolve_media", media_content_id: id, expires: 3600 }).then((r) => r.url);

// spelaren: HA:s egen HLS-spelare om den finns (Chrome saknar HLS i <video>), annars <video>
// ha-hls-player laddas av HA först när ett kamerakort behöver den: be HA skapa ett osynligt kamerakort så att den registreras
async function hlsSpelare(kamEnt) {
  if (customElements.get("ha-hls-player")) return true;
  try {
    const hj = window.loadCardHelpers && await window.loadCardHelpers();
    if (hj && kamEnt) hj.createCardElement({ type: "picture-entity", entity: kamEnt, camera_view: "live", show_name: false, show_state: false });
    await Promise.race([customElements.whenDefined("ha-hls-player"), new Promise((r) => setTimeout(r, 4000))]);
  } catch (e) { /* faller tillbaka på <video> */ }
  return !!customElements.get("ha-hls-player");
}
export async function spelare(h, url, etikett, kamEnt) {
  const hls = /\.m3u8/.test(url);
  if (hls && await hlsSpelare(kamEnt)) {
    const p = document.createElement("ha-hls-player");
    Object.assign(p, { hass: h, url, controls: true, muted: true, autoPlay: true, playsInline: true, allowExoPlayer: false });
    p.setAttribute("aria-label", etikett); p.className = "ovkamera";
    return p;
  }
  if (hls && !document.createElement("video").canPlayType("application/vnd.apple.mpegurl")) throw new Error("ingen HLS-spelare");
  const v = document.createElement("video");
  Object.assign(v, { src: url, controls: true, muted: true, autoplay: true, playsInline: true, preload: "metadata" });
  v.setAttribute("aria-label", etikett); v.className = "ovkamera";
  return v;
}
