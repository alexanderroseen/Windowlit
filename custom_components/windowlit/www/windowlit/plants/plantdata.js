

import { info, fileUrl } from "../fn/datadir.js";

export async function plantFile(hass, url) {
  if (hass?.demo || !url?.startsWith("/windowlit_static/windowlit/plants/")) return url;
  return fileUrl(await info(hass), url.split("/").pop()) || url;
}

export const KEY_VAXTER = "sg_vaxter";
export const KEY_POS = "sg_vaxt_pos";
export const FALT = ["category", "type", "nameLabel", "latin", "place", "goodToKnow", "other", "planted", "heightCm", "widthCm"];
export const KATEGORIER = ["Fruit trees", "Ornamental trees", "Berry bushes", "Ornamental shrubs", "Flowers", "Other plants"];
const OLDFIELDS = {"namn": "nameLabel", "kategori": "category", "typ": "type", "plats": "place", "bra": "goodToKnow", "ovrigt": "other", "planterad": "planted", "gissning": "guess", "andrad": "changed", "borttagen": "removed", "vaxter": "plants", "kalla": "source", "klipp_fast": "mow_fixed", "tomtgrans": "plotBoundary"};
const upgrade = (o) => (Array.isArray(o) ? o.map(upgrade) : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).map(([k, v]) => [Object.hasOwn(OLDFIELDS, k) ? OLDFIELDS[k] : k, upgrade(v)])) : o);
const ID = /^V\d{3,}$/;

const text = (v) => (v === null || v === undefined ? "" : String(v).replace(/\s+/g, " ").trim()).slice(0, 500);
const punkt = (p) => (Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === "number" && isFinite(x)) ? [p[0], p[1]] : null);

export function rensa(id, v) {
  if (!ID.test(id) || !v || typeof v !== "object" || v.removed) return null;
  const ut = { id };
  for (const f of FALT) ut[f] = text(v[f]);
  if (!ut.nameLabel && !ut.type) return null;
  const g = punkt(v.guess);
  if (g) ut.guess = g;
  if (v.changed) ut.changed = text(v.changed);
  return ut;
}

export function itemList(reg, fil) {
  reg = upgrade(reg); fil = upgrade(fil);
  if (reg && reg.plants && typeof reg.plants === "object") {
    return Object.entries(reg.plants).map(([id, v]) => rensa(id, v)).filter(Boolean).sort((a, b) => a.id.localeCompare(b.id));
  }
  return ((fil && fil.plants) || []).map((v) => rensa(v.id, v)).filter(Boolean);
}

export function rensaPos(pos) {
  const ut = {};
  if (pos && typeof pos === "object") for (const [id, p] of Object.entries(pos)) {
    if (!ID.test(id)) continue;
    if (p === null) ut[id] = null; else if (punkt(p)) ut[id] = punkt(p);
  }
  return ut;
}

async function hamta(hass, key) {
  return (await import("../fn/ha-storage.js")).las(hass, key).then(upgrade);
}

export async function ladda(hass, filUrl) {
  let fil = null, reg = null, pos = {};
  const [a, b, c] = await Promise.allSettled([
    fetch(await plantFile(hass, filUrl), { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)),
    hass ? hamta(hass, KEY_VAXTER) : null,
    hass ? hamta(hass, KEY_POS) : null,
  ]);
  if (a.status === "fulfilled") fil = upgrade(a.value);
  if (b.status === "fulfilled") reg = b.value;
  if (c.status === "fulfilled") pos = rensaPos(c.value);
  if (!fil && !reg) throw new Error("No plant list");
  return { fil, reg, plants: itemList(reg, fil), pos, source: reg && reg.plants ? "ha" : "fil", posFel: c.status !== "fulfilled", regFel: !hass ? "no HA connection" : b.status !== "fulfilled" ? String((b.reason && (b.reason.message || b.reason.code)) || b.reason) : null };
}

export function folj(hass, key, cb) {
  if (!hass || !hass.connection) return () => {};
  let av = null, slut = false;
  import("../fn/ha-storage.js").then((L) => { if (!slut) av = L.folj(hass, key, (x) => cb(upgrade(x))); });
  return () => { slut = true; if (av) av(); };
}

const nastaId = (reg, fil) => {
  const ids = [...Object.keys((reg && reg.plants) || {}), ...((fil && fil.plants) || []).map((v) => v.id)];
  const nr = Math.max(0, ...ids.filter((i) => ID.test(i)).map((i) => parseInt(i.slice(1), 10)));
  return "V" + String(nr + 1).padStart(3, "0");
};

const nu = () => new Date().toISOString().slice(0, 16).replace("T", " ");

export async function sparaVaxt(hass, changed, fil) {
  const reg = (await hamta(hass, KEY_VAXTER)) || { version: 1, plants: {} };
  if (!reg.plants) reg.plants = {};
  if (!Object.keys(reg.plants).length && fil) for (const v of fil.plants || []) if (ID.test(v.id)) { const { id: _, ...r } = v; reg.plants[v.id] = r; }
  const id = changed.id && ID.test(changed.id) ? changed.id : nastaId(reg, fil);
  const post = { ...(reg.plants[id] || {}) };
  for (const f of FALT) if (f in changed) post[f] = text(changed[f]);
  post.changed = nu();
  delete post.id; delete post.removed;
  reg.plants[id] = post; reg.version = 1;
  await (await import("../fn/ha-storage.js")).skriv(hass, KEY_VAXTER, reg);
  return id;
}

export async function taBortVaxt(hass, id, angra = false) {
  const reg = await hamta(hass, KEY_VAXTER);
  if (!reg || !reg.plants || !reg.plants[id]) throw new Error("Missing");
  if (angra) delete reg.plants[id].removed; else reg.plants[id].removed = nu();
  await (await import("../fn/ha-storage.js")).skriv(hass, KEY_VAXTER, reg);
}

export async function sparaPos(hass, id, p) {
  const pos = (await hamta(hass, KEY_POS)) || {};
  if (p === undefined) delete pos[id]; else pos[id] = p;
  await (await import("../fn/ha-storage.js")).skriv(hass, KEY_POS, pos);
  return rensaPos(pos);
}

export function csv(plants, pos, en = false) {
  const sep = en ? "," : ";", re = en ? /[",\n]/ : /[";\n]/;
  const k = (t) => { const s = String(t === undefined || t === null ? "" : t); return re.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const tal = (x) => (typeof x === "number" ? (en ? x.toFixed(2) : x.toFixed(2).replace(".", ",")) : "");
  const rub = en ? ["ID", "Category", "Type", "Name", "Latin name", "Location", "Good to know", "Other", "Planted", "Height (cm)", "Width (cm)", "Position", "X (m)", "Y (m)", "Changed"]
    : ["ID", "Category", "Type", "Name", "Latin name", "Location", "Good to know", "Other", "Planted", "Height (cm)", "Width (cm)", "Mode", "X (m)", "Y (m)", "Changed"];
  const rader = plants.map((v) => {
    const s = v.id in pos ? pos[v.id] : null, p = s || (v.id in pos ? null : v.guess || null);
    const placeState = en ? (s ? "Placed" : p ? "Guessed" : "Not placed") : s ? "Placed" : p ? "Guessed" : "Not placed";
    return [v.id, v.category, v.type, v.nameLabel, v.latin, v.place, v.goodToKnow, v.other, v.planted, v.heightCm, v.widthCm, placeState, p ? tal(p[0]) : "", p ? tal(p[1]) : "", v.changed || ""].map(k).join(sep);
  });
  return "\ufeff" + [rub.join(sep), ...rader].join("\r\n") + "\r\n";
}

export function laddaNer(nameLabel, innehall) {
  const url = URL.createObjectURL(new Blob([innehall], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = nameLabel; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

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

export function skotsel(tabell, v) { return (tabell && v && (tabell[v.type] || tabell[v.nameLabel])) || null; }
