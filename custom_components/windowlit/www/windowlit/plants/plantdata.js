

import { info, fileUrl } from "../fn/datadir.js";

export async function plantFile(hass, url) {
  if (hass?.demo || !url?.startsWith("/windowlit_static/windowlit/plants/")) return url;
  return fileUrl(await info(hass), url.split("/").pop()) || url;
}

export const KEY_VAXTER = "sg_vaxter";
export const KEY_POS = "sg_vaxt_pos";
export const FALT = ["category", "type", "nameLabel", "latin", "place", "goodToKnow", "other", "planted", "heightCm", "widthCm"];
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

/** The file only when it is the home's own. The bundled example garden belongs to no home and must never be saved as someone's plants. */
const ownFile = async (hass, fil) => (hass?.demo || fileUrl(await info(hass), "plants.json") ? fil : null);
const seeded = async (hass, fil) => {   // the saved list, or the home's own file the first time something is saved
  const reg = (await hamta(hass, KEY_VAXTER)) || { version: 1, plants: {} };
  if (!reg.plants) reg.plants = {};
  if (!Object.keys(reg.plants).length && fil) for (const v of fil.plants || []) if (ID.test(v.id)) { const { id: _, ...r } = v; reg.plants[v.id] = r; }
  return reg;
};

const nu = () => new Date().toISOString().slice(0, 16).replace("T", " ");

export async function sparaVaxt(hass, changed, fil) {
  fil = await ownFile(hass, fil);
  const reg = await seeded(hass, fil);
  const id = changed.id && ID.test(changed.id) ? changed.id : nastaId(reg, fil);
  const post = { ...(reg.plants[id] || {}) };
  for (const f of FALT) if (f in changed) post[f] = text(changed[f]);
  post.changed = nu();
  delete post.id; delete post.removed;
  reg.plants[id] = post; reg.version = 1;
  await (await import("../fn/ha-storage.js")).skriv(hass, KEY_VAXTER, reg);
  return id;
}

/** The numbers that are taken in this home, also by removed plants: they can be brought back. */
export async function takenIds(hass, fil) { return Object.keys((await seeded(hass, await ownFile(hass, fil))).plants); }

/** Saves a list read by fn/plant-csv.js. Plants with the same ID are replaced, the others stay. Gives back what undoList needs to put these plants back. */
export async function saveList(hass, { plants, positions }, fil) {
  const reg = await seeded(hass, await ownFile(hass, fil)), pos = (await hamta(hass, KEY_POS)) || {}, before = {};
  for (const v of plants) {
    if (!ID.test(v.id)) continue;
    before[v.id] = { plant: reg.plants[v.id], at: pos[v.id] };
    const { id, guess, changed, ...rest } = v, post = { ...reg.plants[id], ...rest, changed: changed || nu() };
    delete post.removed; delete post.guess; if (guess) post.guess = guess;
    reg.plants[id] = post;
    if (positions[id]) pos[id] = positions[id]; else delete pos[id];
  }
  reg.version = 1;
  const L = await import("../fn/ha-storage.js");
  await L.skriv(hass, KEY_VAXTER, reg); await L.skriv(hass, KEY_POS, pos);
  return before;
}

export async function undoList(hass, before) {
  const reg = (await hamta(hass, KEY_VAXTER)) || {}, pos = (await hamta(hass, KEY_POS)) || {}, L = await import("../fn/ha-storage.js");
  reg.plants ||= {};
  for (const [id, { plant, at }] of Object.entries(before)) {
    if (plant) reg.plants[id] = plant; else delete reg.plants[id];
    if (at === undefined) delete pos[id]; else pos[id] = at;
  }
  await L.skriv(hass, KEY_VAXTER, reg); await L.skriv(hass, KEY_POS, pos);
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

/* Other names for a species: what older plant lists have saved as Type, and names people write. */
const SAME = { "äpple": "Apple", "päron": "Pear", plommon: "Plum", "blåbär": "Blueberry", hallon: "Raspberry", "björnbär": "Blackberry", "krusbär": "Gooseberry", "vinbär": "Currant", "svarta vinbär": "Currant", "röda vinbär": "Currant",
  "körsbärsbuske": "Cherry bush", "körbärsbuske": "Cherry bush", hortensia: "Hydrangea", "syrén": "Lilac", syren: "Lilac", "snöbollsbuske": "Snowball bush", funkia: "Hosta", "tuvrör": "Feather reed grass", tuja: "Thuja", gran: "Spruce", tall: "Pine",
  "rönn": "Rowan", "lönn": "Maple", "björk": "Birch", rabarber: "Rhubarb", jordgubbe: "Strawberry", jordgubbar: "Strawberry",
  benved: "Spindle", humle: "Hop", schersmin: "Mock orange", prydnadsapel: "Crab apple", "syrénhortensia": "Panicle hydrangea", "blueberry bush": "Blueberry", "tufted hair-grass": "Feather reed grass",
  "blåbärstry": "Honeyberry", haskap: "Honeyberry", blackcurrant: "Currant", redcurrant: "Currant", "scots pine": "Pine", strelitzia: "Bird of paradise", alocasia: "Elephant ear",
  pion: "Peony", paeonia: "Peony", lavendel: "Lavender", tulpan: "Tulip", tulpaner: "Tulip", tulips: "Tulip", "gräslök": "Chives", brudspirea: "Spirea", ros: "Rose", buskros: "Rose", "shrub rose": "Rose", "påsklilja": "Daffodil", "påskliljor": "Daffodil", daffodils: "Daffodil",
  buxbom: "Boxwood", "boxwood ball": "Boxwood", buxus: "Boxwood", idegran: "Yew", bok: "Beech", "bokhäck": "Beech", "beech hedge": "Beech", klematis: "Clematis", tomat: "Tomato", "tomato plant": "Tomato", "squash plant": "Squash", zucchini: "Squash", courgette: "Squash",
  ek: "Oak", skogsek: "Oak", lind: "Linden", skogslind: "Linden", parklind: "Linden", "lime tree": "Linden", ask: "Ash", alm: "Elm", skogsalm: "Elm", "hägg": "Bird cherry", "körsbär": "Cherry", "körsbärsträd": "Cherry", "sötkörsbär": "Cherry", "surkörsbär": "Cherry", "cherry tree": "Cherry",
  en: "Juniper", enbuske: "Juniper", daglilja: "Daylily", dagliljor: "Daylily", hemerocallis: "Daylily", solhatt: "Coneflower", "röd solhatt": "Coneflower", echinacea: "Coneflower", rudbeckia: "Black-eyed Susan", "strålrudbeckia": "Black-eyed Susan", "gul solhatt": "Black-eyed Susan",
  "svärmorstunga": "Snake plant", "svärmors tunga": "Snake plant", "sansevieria": "Snake plant", "garderobsblomma": "ZZ plant", "zamioculcas": "ZZ plant", "orkidé": "Moth orchid", "brudorkidé": "Moth orchid", "phalaenopsis": "Moth orchid", "orchid": "Moth orchid", "pelargon": "Pelargonium", "zonalpelargon": "Pelargonium", "fiolfikus": "Fiddle-leaf fig", "ficus lyrata": "Fiddle-leaf fig", "fredskalla": "Peace lily", "spathiphyllum": "Peace lily", "gullranka": "Golden pothos", "golden pothos, hanging": "Golden pothos", "epipremnum": "Golden pothos", "ampellilja": "Spider plant", "paraplyaralia": "Dwarf umbrella tree", "schefflera": "Dwarf umbrella tree", "elefantfot": "Ponytail palm", "beaucarnea": "Ponytail palm", "aloe": "Aloe vera", "kaktus": "Cactus", "column cactus": "Cactus", "pelarkaktus": "Cactus", "julstjärna": "Poinsettia", "hyacint": "Hyacinth", "hippeastrum": "Amaryllis", "kanariepalm": "Canary palm", "yucca": "Spineless yucca", "elefantöra": "Elephant ear", "spjutbräken": "Boston fern" };
export function skotsel(tabell, v) {
  if (!tabell || !v) return null;
  for (const name of [v.type, v.nameLabel]) { const own = name && (tabell[name] || tabell[SAME[name.trim().toLowerCase()]]); if (own) return own; }
  return null;
}
