// originalhuset: växtregistret – gemensam datamodul för trädgårdskartan (sg-vaxter-karta) och 3D-kortet (sg-hus-3d).
//
// Källan är HA (frontend system data):
//   "sg_vaxter"   {version: 1, vaxter: {V001: {kategori, typ, namn, latin, plats, bra, ovrigt, planterad, gissning?, andrad, borttagen?}}}
//   "sg_vaxt_pos" {V001: [x, y] | null}   lägen i meter (modellens axlar); null = borttagen från kartan
// vaxter.json (hus/vaxter_las.py) ger tomtgränsen och gräsklipparens undantag, och är reserv för listan om
// sg_vaxter saknas. Läsa får alla, spara bara administratörer (HA kräver admin för set_system_data).
// Varje sparning läser om senaste värdet och slår ihop per växt, så att två skärmar inte skriver över varandra.
export const KEY_VAXTER = "sg_vaxter";
export const KEY_POS = "sg_vaxt_pos";
export const FALT = ["kategori", "typ", "namn", "latin", "plats", "bra", "ovrigt", "planterad"];
export const KATEGORIER = ["Fruktträd", "Prydnadsträd", "Bärbuskar", "Prydnadsbuskar", "Blommor", "Övriga växter"];
const ID = /^V\d{3,}$/;

const text = (v) => (v === null || v === undefined ? "" : String(v).replace(/\s+/g, " ").trim()).slice(0, 500);
const punkt = (p) => (Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === "number" && isFinite(x)) ? [p[0], p[1]] : null);

// En post som ser fel ut hoppas över i stället för att få korten att krascha.
export function rensa(id, v) {
  if (!ID.test(id) || !v || typeof v !== "object" || v.borttagen) return null;
  const ut = { id };
  for (const f of FALT) ut[f] = text(v[f]);
  if (!ut.namn && !ut.typ) return null;
  const g = punkt(v.gissning);
  if (g) ut.gissning = g;
  if (v.andrad) ut.andrad = text(v.andrad);
  return ut;
}

export function lista(reg, fil) {
  if (reg && reg.vaxter && typeof reg.vaxter === "object") {
    return Object.entries(reg.vaxter).map(([id, v]) => rensa(id, v)).filter(Boolean).sort((a, b) => a.id.localeCompare(b.id));
  }
  return ((fil && fil.vaxter) || []).map((v) => rensa(v.id, v)).filter(Boolean);
}

export function rensaPos(pos) {
  const ut = {};
  if (pos && typeof pos === "object") for (const [id, p] of Object.entries(pos)) {
    if (!ID.test(id)) continue;
    if (p === null) ut[id] = null; else if (punkt(p)) ut[id] = punkt(p);   // felaktiga lägen hoppas över
  }
  return ut;
}

async function hamta(hass, key) {
  return (await import("../fn/halager.js")).las(hass, key);   // HX-1
}

// {fil, reg, vaxter, pos, kalla: "ha" | "fil"}
export async function ladda(hass, filUrl) {
  let fil = null, reg = null, pos = {};
  const [a, b, c] = await Promise.allSettled([
    fetch(filUrl, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)),
    hass ? hamta(hass, KEY_VAXTER) : null,
    hass ? hamta(hass, KEY_POS) : null,
  ]);
  if (a.status === "fulfilled") fil = a.value;
  if (b.status === "fulfilled") reg = b.value;
  if (c.status === "fulfilled") pos = rensaPos(c.value);
  if (!fil && !reg) throw new Error("Ingen växtlista");
  return { fil, reg, vaxter: lista(reg, fil), pos, kalla: reg && reg.vaxter ? "ha" : "fil", posFel: c.status !== "fulfilled" };
}

// Följ ändringar live (från en annan skärm eller det andra kortet). Ger en funktion som avslutar.
export function folj(hass, key, cb) {
  if (!hass || !hass.connection) return () => {};
  let av = null, slut = false;   // HX-1: samma prenumeration som kortet (hus3d eller system data)
  import("../fn/halager.js").then((L) => { if (!slut) av = L.folj(hass, key, cb); });
  return () => { slut = true; if (av) av(); };
}

const nastaId = (reg, fil) => {
  const ids = [...Object.keys((reg && reg.vaxter) || {}), ...((fil && fil.vaxter) || []).map((v) => v.id)];
  const nr = Math.max(0, ...ids.filter((i) => ID.test(i)).map((i) => parseInt(i.slice(1), 10)));
  return "V" + String(nr + 1).padStart(3, "0");
};

const nu = () => new Date().toISOString().slice(0, 16).replace("T", " ");

// Spara en växt (ny om andrad.id saknas). Ger id. Läser om först och ändrar bara den här växten.
export async function sparaVaxt(hass, andrad, fil) {
  const reg = (await hamta(hass, KEY_VAXTER)) || { version: 1, vaxter: {} };
  if (!reg.vaxter) reg.vaxter = {};
  if (!Object.keys(reg.vaxter).length && fil) for (const v of fil.vaxter || []) if (ID.test(v.id)) { const { id: _, ...r } = v; reg.vaxter[v.id] = r; }  // första gången: ta med listan ur filen
  const id = andrad.id && ID.test(andrad.id) ? andrad.id : nastaId(reg, fil);
  const post = { ...(reg.vaxter[id] || {}) };
  for (const f of FALT) if (f in andrad) post[f] = text(andrad[f]);
  post.andrad = nu();
  delete post.id; delete post.borttagen;
  reg.vaxter[id] = post; reg.version = 1;
  await (await import("../fn/halager.js")).skriv(hass, KEY_VAXTER, reg);
  return id;
}

// Ta bort ur registret. Posten blir kvar som borttagen så att ID:t aldrig återanvänds; kan ångras.
export async function taBortVaxt(hass, id, angra = false) {
  const reg = await hamta(hass, KEY_VAXTER);
  if (!reg || !reg.vaxter || !reg.vaxter[id]) throw new Error("Saknas");
  if (angra) delete reg.vaxter[id].borttagen; else reg.vaxter[id].borttagen = nu();
  await (await import("../fn/halager.js")).skriv(hass, KEY_VAXTER, reg);
}

// p = [x, y] | null (borttagen från kartan) | undefined (tillbaka till gissat läge)
export async function sparaPos(hass, id, p) {
  const pos = (await hamta(hass, KEY_POS)) || {};
  if (p === undefined) delete pos[id]; else pos[id] = p;
  await (await import("../fn/halager.js")).skriv(hass, KEY_POS, pos);
  return rensaPos(pos);
}

// Export som öppnas i Excel: semikolon (svensk Excel), UTF-8 med BOM, decimalkomma. en=true: engelska rubriker, komma och decimalpunkt.
export function csv(vaxter, pos, en = false) {
  const sep = en ? "," : ";", re = en ? /[",\n]/ : /[";\n]/;
  const k = (t) => { const s = String(t === undefined || t === null ? "" : t); return re.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const tal = (x) => (typeof x === "number" ? (en ? x.toFixed(2) : x.toFixed(2).replace(".", ",")) : "");
  const rub = en ? ["ID", "Category", "Type", "Name", "Latin name", "Location", "Good to know", "Other", "Planted", "Position", "X (m)", "Y (m)", "Changed"]
    : ["ID", "Kategori", "Typ", "Namn", "Latinskt namn", "Platsbeskrivning", "Bra att veta", "Övrigt", "Planterad", "Läge", "X (m)", "Y (m)", "Ändrad"];
  const rader = vaxter.map((v) => {
    const s = v.id in pos ? pos[v.id] : null, p = s || (v.id in pos ? null : v.gissning || null);
    const lage = en ? (s ? "Placed" : p ? "Guessed" : "Not placed") : s ? "Utsatt" : p ? "Gissat" : "Inte utsatt";
    return [v.id, v.kategori, v.typ, v.namn, v.latin, v.plats, v.bra, v.ovrigt, v.planterad, lage, p ? tal(p[0]) : "", p ? tal(p[1]) : "", v.andrad || ""].map(k).join(sep);
  });
  return "\ufeff" + [rub.join(sep), ...rader].join("\r\n") + "\r\n";
}

export function laddaNer(namn, innehall) {
  const url = URL.createObjectURL(new Blob([innehall], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = namn; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// ---------- verkligheten: lat/lon <-> modellens meter (hus/geo.py, passat mot OSM-husets kontur) ----------
const R_JORD = 6371000, GRAD = Math.PI / 180;
export function franLatLon(geo, lat, lon) {
  const e = (lon - geo.lon0) * GRAD * R_JORD * Math.cos(geo.lat0 * GRAD), n = (lat - geo.lat0) * GRAD * R_JORD;
  const c = Math.cos(geo.rot), s = Math.sin(geo.rot), de = e - geo.co[0], dn = n - geo.co[1];
  const X = de * c + dn * s, Y = -de * s + dn * c;
  return [Math.round((geo.cm[0] + X) * 100) / 100, Math.round((geo.cm[1] - Y) * 100) / 100];
}
export function tillLatLon(geo, x, y) {
  const c = Math.cos(geo.rot), s = Math.sin(geo.rot), X = x - geo.cm[0], Y = -(y - geo.cm[1]);
  const e = geo.co[0] + X * c - Y * s, n = geo.co[1] + X * s + Y * c;
  return [geo.lat0 + n / R_JORD / GRAD, geo.lon0 + e / (R_JORD * Math.cos(geo.lat0 * GRAD)) / GRAD];
}

// Skötseluppgifter per art (vaxt_skotsel.json): nyckel = typ, annars namn
export function skotsel(tabell, v) { return (tabell && v && (tabell[v.typ] || tabell[v.namn])) || null; }
