

import { info, fileUrl } from "../fn/datadir.js";
import { fetchPlantWords, isAbroad, plantWords, setHome } from "../fn/name-words.js";

const OWN = new URL("./", import.meta.url).href;
/** The home's own file in its data area, when it has one, in place of the file with the same name beside this one. The 3D card asks by the fixed address. */
export async function plantFile(hass, url) {
  if (hass?.demo || !(url?.startsWith(OWN) || url?.startsWith("/windowlit_static/windowlit/plants/"))) return url;
  return fileUrl(await info(hass), url.split(/[?#]/)[0].split("/").pop()) || url;
}

export const KEY_VAXTER = "sg_vaxter";
export const KEY_POS = "sg_vaxt_pos";
export const FALT = ["category", "type", "nameLabel", "latin", "place", "goodToKnow", "other", "planted", "heightCm", "widthCm", "soilSensor", "minMoisture"];
const OLDFIELDS = {"namn": "nameLabel", "kategori": "category", "typ": "type", "plats": "place", "bra": "goodToKnow", "ovrigt": "other", "planterad": "planted", "gissning": "guess", "andrad": "changed", "borttagen": "removed", "vaxter": "plants", "kalla": "source", "klipp_fast": "mow_fixed", "tomtgrans": "plotBoundary"};
const upgrade = (o) => (Array.isArray(o) ? o.map(upgrade) : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).map(([k, v]) => [Object.hasOwn(OLDFIELDS, k) ? OLDFIELDS[k] : k, upgrade(v)])) : o);
const ID = /^V\d{3,}$/;

const text = (v) => (v === null || v === undefined ? "" : String(v).replace(/\s+/g, " ").trim()).slice(0, 500);
const punkt = (p) => (Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === "number" && isFinite(x)) ? [p[0], p[1]] : null);

export function rensa(id, v) {
  if (!ID.test(id) || !v || typeof v !== "object" || v.removed) return null;
  const ut = { id };
  for (const f of FALT) if (f !== "soilSensor" && f !== "minMoisture" || text(v[f])) ut[f] = text(v[f]);
  if (!ut.nameLabel && !ut.type) return null;
  const g = punkt(v.guess);
  if (g) ut.guess = g;
  if (v.changed) ut.changed = text(v.changed);
  return ut;
}

/** Can this be saved as a plant? true, or what is wrong in words. One that has been removed is kept: it can be brought back. */
export function validPlant(id, v) {
  if (!ID.test(id)) return "incorrect plant id"; if (!v || typeof v !== "object" || Array.isArray(v)) return "the plant is not an object";
  const simple = (x) => x == null || (typeof x === "string" && x.length <= 2000) || typeof x === "number" && Number.isFinite(x);
  if (![...FALT, "changed"].every((f) => simple(v[f])) || !(simple(v.removed) || typeof v.removed === "boolean") || !(v.guess == null || punkt(v.guess))) return "a field of the plant cannot be read";
  return text(v.nameLabel) || text(v.type) ? true : "the plant has no name and no type";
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

const source = () => import(new URL("../datasource.js" + new URL(import.meta.url).search, import.meta.url).href);
let shown;   // the house this page shows: another tab that changes house does not change it here
/** "" for the main house, and where there is only one: the demo and MQTT. */
async function houseOf(hass) { return hass?.demo || hass?.mqtt ? "" : (shown ??= (await source()).isActiveHouse()); }
/** The name a key is saved under in the house that is shown, as the card and the twin file save it. */
const keyOf = async (hass, key) => (await source()).houseKey(key, await houseOf(hass));

/** Refuses to save in a house that was removed on another screen. name: as the key is saved. */
const stands = async (hass, name) => (await source()).houseWatch(await houseOf(hass), true, async (k) => (await import("../fn/ha-storage.js")).las(hass, k), () => {})?.check(name);

async function hamta(hass, key) {
  return (await import("../fn/ha-storage.js")).las(hass, await keyOf(hass, key)).then(upgrade);
}

/** One saved key of the house that is shown. */
export async function readKey(hass, key) { return (await import("../fn/ha-storage.js")).las(hass, await keyOf(hass, key)); }
export async function saveKey(hass, key, value) { const name = await keyOf(hass, key); await stands(hass, name); return (await import("../fn/ha-storage.js")).skriv(hass, name, value); }

/** The names in other languages, when one of the plants needs them. null: nothing to wait for. */
function names(hass, plants) {
  setHome(hass);
  return !plantWords() && plants.some((v) => v && !v.removed && (isAbroad() || !SPECIES.has((v.type || "").trim().toLowerCase()))) ? fetchPlantWords() : null;
}

export async function ladda(hass, filUrl) {
  let fil = null, reg = null, pos = {};
  const [a, b, c] = await Promise.allSettled([
    // the file is the garden of the main house: another house begins with an empty list
    (await houseOf(hass)) ? { plants: [] } : fetch(await plantFile(hass, filUrl), { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)),
    hass ? hamta(hass, KEY_VAXTER) : null,
    hass ? hamta(hass, KEY_POS) : null,
  ]);
  if (a.status === "fulfilled") fil = upgrade(a.value);
  if (b.status === "fulfilled") reg = b.value;
  if (c.status === "fulfilled") pos = rensaPos(c.value);
  if (!fil && !reg) throw new Error("No plant list");
  const plants = itemList(reg, fil); await names(hass, plants);
  return { fil, reg, plants, pos, source: reg && reg.plants ? "ha" : "fil", posFel: c.status !== "fulfilled", regFel: !hass ? "no HA connection" : b.status !== "fulfilled" ? String((b.reason && (b.reason.message || b.reason.code)) || b.reason) : null };
}

export function folj(hass, key, cb) {
  if (!hass || !hass.connection) return () => {};
  let av = null, slut = false;
  Promise.all([import("../fn/ha-storage.js"), keyOf(hass, key)]).then(([L, name]) => { if (!slut) av = L.folj(hass, name, (x) => {
    const now = upgrade(x), wait = names(hass, key === KEY_VAXTER ? Object.values(now?.plants || {}) : []);
    if (wait) wait.then(() => { if (!slut) cb(now); }); else cb(now);
  }); });
  return () => { slut = true; if (av) av(); };
}

/** Reads, changes and saves one key the way the card does (readAndWrite in datasource.js): has another screen saved in between, it is read and changed again.
 *  So f can run several times, each time on what is saved then. The map has its own Undo: no restore point. */
async function others(hass, key, f) {
  const [S, L, name] = await Promise.all([source(), import("../fn/ha-storage.js"), keyOf(hass, key)]);
  return S.readAndWrite({ readVersion: (k) => L.readVersion(hass, k), writeTo: async (k, v, version) => { await stands(hass, k); return L.write(hass, k, v, version); } }, name, f, (v) => upgrade(v) || {}, { collect: [] });
}

const nastaId = (reg, fil) => {
  const ids = [...Object.keys((reg && reg.plants) || {}), ...((fil && fil.plants) || []).map((v) => v.id)];
  const nr = Math.max(0, ...ids.filter((i) => ID.test(i)).map((i) => parseInt(i.slice(1), 10)));
  return "V" + String(nr + 1).padStart(3, "0");
};

/** The file only when it is the home's own, and then it is the main house's. The bundled example garden belongs to no home and must never be saved as someone's plants. */
const ownFile = async (hass, fil) => (!(await houseOf(hass)) && (hass?.demo || fileUrl(await info(hass), "plants.json")) ? fil : null);
const seed = (reg, fil) => {   // the saved list, or the home's own file the first time something is saved
  reg.version = 1; reg.plants ||= {};
  if (!Object.keys(reg.plants).length && fil) for (const v of fil.plants || []) if (ID.test(v.id)) { const { id: _, ...r } = v; reg.plants[v.id] = r; }
  return reg;
};

/** The plants of a home for a file: what is saved, or the home's own file as long as nothing is. house: "" for the main house. A file that cannot be read is an error: the list must not be called empty. */
export async function plantsOf(hass, saved, house = "") {
  const reg = upgrade(saved) || {}; if (Object.keys(reg.plants || {}).length || house || !hass?.callWS || hass.demo || hass.mqtt) return reg;
  const url = fileUrl(await info(hass), "plants.json"); if (!url) return reg;
  const r = await fetch(url, { cache: "no-cache" }); if (!r.ok) throw new Error("the plant list of the home did not come"); const fil = upgrade(await r.json());
  return fil?.plants?.length ? seed({ ...reg }, fil) : reg;
}

const nu = () => new Date().toISOString().slice(0, 16).replace("T", " ");

/** was: the plant as it looked when the form was opened. Then only the fields that differ from it are saved, so what another screen has saved in the others stays. */
export async function sparaVaxt(hass, changed, fil, was) {
  fil = await ownFile(hass, fil);
  const own = changed.id && ID.test(changed.id) ? changed.id : null;
  // A twin file can have given another house places without plants: a new plant does not get one of those.
  const placed = !own && (await houseOf(hass)) ? Object.keys(rensaPos(await hamta(hass, KEY_POS))) : [];
  let id;
  await others(hass, KEY_VAXTER, (reg) => {
    seed(reg, fil);
    id = own || nastaId({ plants: { ...reg.plants, ...Object.fromEntries(placed.map((k) => [k, 1])) } }, fil);
    const old = reg.plants[id], fields = FALT.filter((f) => f in changed && !(was && old && text(was[f]) === text(changed[f])));
    if (was && old && !old.removed && !fields.length) return { write: null };
    const post = { ...(old || {}) };
    for (const f of fields) post[f] = text(changed[f]);
    post.changed = nu();
    delete post.id; delete post.removed;
    reg.plants[id] = post;
  });
  return id;
}

/** The numbers that are taken in this home, also by removed plants: they can be brought back. */
export async function takenIds(hass, fil) { return Object.keys(seed((await hamta(hass, KEY_VAXTER)) || {}, await ownFile(hass, fil)).plants); }

const alike = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const asRead = async () => { const { translateData } = await import("../fn/field-names.js"); return (v) => translateData(upgrade(v)); };   // reading can change an old word, so what was saved is compared as it is read
const apart = ({ changed: _, ...v }) => Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1));   // when it was saved says nothing about what it is
const HALF = new WeakMap();   // the plants of a list → its rows as they were saved the first time: id in the file → { id, plant }
/** Saves a list read by fn/plant-csv.js. Plants with the same ID are replaced, the others stay. A new plant whose number another screen has taken since the file was read
 *  gets the next free one. Gives back what undoList needs to put these plants back.
 *  The plants and their places are two keys. If only the first was saved and somebody presses Save again, the same list goes on where it was. */
export async function saveList(hass, { plants, positions, replaces }, fil) {
  fil = await ownFile(hass, fil);
  const known = replaces && new Set(replaces), list = plants.filter((v) => ID.test(v.id)), half = HALF.get(plants) || {}, seen = await asRead(); let before, at, rows;
  await others(hass, KEY_VAXTER, (reg) => {
    seed(reg, fil); before = {}; at = {}; rows = {};
    const own = new Set(list.map((v) => v.id)), next = () => { let id = nastaId(reg, fil); while (own.has(id)) id = "V" + String(parseInt(id.slice(1), 10) + 1).padStart(3, "0"); return id; };
    for (const v of list) {
      const { id: told, guess, changed, ...rest } = v, made = (was) => { const p = { ...was, ...rest, changed: changed || nu() }; delete p.removed; delete p.guess; if (guess) p.guess = guess; return p; };
      let id = half[told]?.id || told, was = reg.plants[id];
      if (was && known && !known.has(told) && !half[told] && !alike(apart(was), apart(seen(made(was))))) { id = next(); was = undefined; }   // the same content: this list, saved although the answer was lost
      reg.plants[id] = made(was); rows[told] = { id, plant: half[told] ? half[told].plant : was };
      before[id] = { plant: rows[told].plant, saved: reg.plants[id] }; at[id] = positions[told];
    }
  });
  HALF.set(plants, rows);
  await others(hass, KEY_POS, (pos) => {
    for (const id in at) { before[id].at = pos[id]; if (at[id]) pos[id] = at[id]; else delete pos[id]; before[id].put = pos[id]; }
  });
  return before;
}

/** Puts back only the plants of the list. What another screen has changed in them since stays: gives back the ids of those. */
export async function undoList(hass, before) {
  const left = new Set(), all = Object.entries(before), seen = await asRead(); let kept;
  await others(hass, KEY_VAXTER, (reg) => {
    reg.plants ||= {}; kept = [];
    for (const [id, { plant, saved }] of all) if (!alike(reg.plants[id], seen(saved))) kept.push(id); else if (plant) reg.plants[id] = plant; else delete reg.plants[id];
  });
  kept.forEach((id) => left.add(id));
  await others(hass, KEY_POS, (pos) => {
    kept = [];
    for (const [id, { plant, at, put }] of all) if (!alike(pos[id], put) || (!plant && left.has(id))) kept.push(id); else if (at === undefined) delete pos[id]; else pos[id] = at;
  });
  return [...new Set([...left, ...kept])];
}

export async function taBortVaxt(hass, id, angra = false) {
  await others(hass, KEY_VAXTER, (reg) => {
    if (!reg.plants || !reg.plants[id]) throw new Error("Missing");
    if (angra) delete reg.plants[id].removed; else reg.plants[id].removed = nu();
  });
}

export async function sparaPos(hass, id, p) {
  return rensaPos(await others(hass, KEY_POS, (pos) => { if (p === undefined) delete pos[id]; else pos[id] = p; }));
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
  "svärmorstunga": "Snake plant", "svärmors tunga": "Snake plant", "sansevieria": "Snake plant", "garderobsblomma": "ZZ plant", "zamioculcas": "ZZ plant", "orkidé": "Moth orchid", "brudorkidé": "Moth orchid", "phalaenopsis": "Moth orchid", "orchid": "Moth orchid", "pelargon": "Pelargonium", "zonalpelargon": "Pelargonium", "fiolfikus": "Fiddle-leaf fig", "fredskalla": "Peace lily", "spathiphyllum": "Peace lily", "gullranka": "Golden pothos", "golden pothos, hanging": "Golden pothos", "epipremnum": "Golden pothos", "ampellilja": "Spider plant", "paraplyaralia": "Dwarf umbrella tree", "schefflera": "Dwarf umbrella tree", "elefantfot": "Ponytail palm", "beaucarnea": "Ponytail palm", "aloe": "Aloe vera", "kaktus": "Cactus", "column cactus": "Cactus", "pelarkaktus": "Cactus", "julstjärna": "Poinsettia", "hyacint": "Hyacinth", "hippeastrum": "Amaryllis", "kanariepalm": "Canary palm", "yucca": "Spineless yucca", "elefantöra": "Elephant ear", "spjutbräken": "Boston fern",
  "lupin": "Lupin", "lupiner": "Lupin", "lupine": "Lupin", "lupins": "Lupin", "trädgårdslupin": "Lupin", "blomsterlupin": "Lupin",
  "dahlia": "Dahlia", "dahlior": "Dahlia", "dahlias": "Dahlia",
  "astilbe": "Astilbe", "astilbes": "Astilbe", "trädgårdsastilbe": "Astilbe",
  "sunflower": "Sunflower", "solros": "Sunflower", "solrosor": "Sunflower", "sunflowers": "Sunflower",
  "petunia": "Petunia", "petunior": "Petunia", "petunias": "Petunia",
  "pot marigold": "Pot marigold", "ringblomma": "Pot marigold", "ringblommor": "Pot marigold", "calendula": "Pot marigold",
  "christmas rose": "Christmas rose", "julros": "Christmas rose", "julrosor": "Christmas rose",
  "crocuses": "Crocuses", "krokus": "Crocuses", "krokusar": "Crocuses", "crocus": "Crocuses", "vårkrokus": "Crocuses",
  "snowdrops": "Snowdrops", "snödroppe": "Snowdrops", "snödroppar": "Snowdrops", "snowdrop": "Snowdrops", "galanthus": "Snowdrops",
  "heather": "Heather", "ljung": "Heather", "calluna": "Heather", "höstljung": "Heather",
  "grapevine": "Grapevine", "vinranka": "Grapevine", "vinrankor": "Grapevine", "vindruva": "Grapevine", "vindruvor": "Grapevine", "vinstock": "Grapevine", "grape": "Grapevine", "grapes": "Grapevine",
  "honeysuckle": "Honeysuckle", "kaprifol": "Honeysuckle", "vildkaprifol": "Honeysuckle",
  "ivy": "Ivy", "murgröna": "Ivy", "english ivy": "Ivy",
  "magnolia": "Magnolia", "magnoliaträd": "Magnolia", "saucer magnolia": "Magnolia",
  "potato plant": "Potato plant", "potatis": "Potato plant", "potatisplanta": "Potato plant", "potato": "Potato plant", "potatoes": "Potato plant",
  "cucumber plant": "Cucumber plant", "gurka": "Cucumber plant", "gurkor": "Cucumber plant", "gurkplanta": "Cucumber plant", "cucumber": "Cucumber plant", "cucumbers": "Cucumber plant",
  "carrots": "Carrots", "morot": "Carrots", "morötter": "Carrots", "carrot": "Carrots",
  "lettuce": "Lettuce", "sallat": "Lettuce", "sallad": "Lettuce", "huvudsallat": "Lettuce",
  "pepper plant": "Pepper plant", "paprika": "Pepper plant", "paprikaplanta": "Pepper plant", "sweet pepper": "Pepper plant",
  "pea plants": "Pea plants", "ärtor": "Pea plants", "ärter": "Pea plants", "ärta": "Pea plants", "ärtplantor": "Pea plants", "pea": "Pea plants", "peas": "Pea plants", "sockerärter": "Pea plants",
  "onions": "Onions", "gul lök": "Onions", "rödlök": "Onions", "kepalök": "Onions", "onion": "Onions",
  "kale": "Kale", "grönkål": "Kale", "svartkål": "Kale",
  "basil": "Basil", "basilika": "Basil",
  "parsley": "Parsley", "persilja": "Parsley", "kruspersilja": "Parsley", "bladpersilja": "Parsley",
  "rosemary": "Rosemary", "rosmarin": "Rosemary",
  "thyme": "Thyme", "timjan": "Thyme", "kryddtimjan": "Thyme",
  "mint": "Mint", "mynta": "Mint", "grönmynta": "Mint", "spearmint": "Mint",
  "dill": "Dill", "dillkrona": "Dill", "krondill": "Dill",
  "dragon tree": "Dragon tree", "drakträd": "Dragon tree", "kantdracena": "Dragon tree",
  "rubber plant": "Rubber plant", "gummifikus": "Rubber plant", "gummiträd": "Rubber plant",
  "olive tree": "Olive tree", "oliv": "Olive tree", "oliver": "Olive tree", "olivträd": "Olive tree", "olive": "Olive tree", "olives": "Olive tree",
  "lemon tree": "Lemon tree", "citron": "Lemon tree", "citroner": "Lemon tree", "citronträd": "Lemon tree", "lemon": "Lemon tree", "lemons": "Lemon tree",
  "orange tree": "Orange tree", "apelsin": "Orange tree", "apelsiner": "Orange tree", "apelsinträd": "Orange tree", "sweet orange": "Orange tree",
  "fig tree": "Fig tree", "fikon": "Fig tree", "fikonträd": "Fig tree", "fikonbuske": "Fig tree", "fig": "Fig tree", "figs": "Fig tree", "common fig": "Fig tree",
  "pomegranate": "Pomegranate", "granatäpple": "Pomegranate", "granatäppelträd": "Pomegranate", "granatäppelbuske": "Pomegranate", "pomegranate tree": "Pomegranate",
  "almond tree": "Almond tree", "mandelträd": "Almond tree", "almond": "Almond tree", "sweet almond": "Almond tree",
  "bay laurel": "Bay laurel", "lagerträd": "Bay laurel", "lagerbuske": "Bay laurel", "bay tree": "Bay laurel", "sweet bay": "Bay laurel",
  "italian cypress": "Italian cypress", "äkta cypress": "Italian cypress", "italiensk cypress": "Italian cypress", "mediterranean cypress": "Italian cypress",
  "silver dollar gum": "Silver dollar gum", "silverdollareukalyptus": "Silver dollar gum", "silver dollar eucalyptus": "Silver dollar gum",
  "oleander": "Oleander", "nerium": "Oleander",
  "chinese hibiscus": "Chinese hibiscus", "kinesisk hibiskus": "Chinese hibiscus", "tropical hibiscus": "Chinese hibiscus",
  "crimson bottlebrush": "Crimson bottlebrush", "röd lampborstbuske": "Crimson bottlebrush",
  "bougainvillea": "Bougainvillea", "bougainvilla": "Bougainvillea",
  "common jasmine": "Common jasmine", "äkta jasmin": "Common jasmine", "poet's jasmine": "Common jasmine",
  "century plant": "Century plant", "amerikansk agave": "Century plant", "american agave": "Century plant",
  "agapanthus": "Agapanthus", "afrikas blå lilja": "Agapanthus", "african lily": "Agapanthus", "lily of the nile": "Agapanthus",
  "canary island date palm": "Canary Island date palm", "kanarisk dadelpalm": "Canary Island date palm",
  "mexican fan palm": "Mexican fan palm", "mexikansk solfjäderspalm": "Mexican fan palm", "washington palm": "Mexican fan palm", "washingtoniapalm": "Mexican fan palm",
  "windmill palm": "Windmill palm", "väderkvarnspalm": "Windmill palm", "chusan palm": "Windmill palm" };
const SPECIES = new Set([...Object.keys(SAME), ...Object.values(SAME).map((s) => s.toLowerCase())]);
const LATIN = new WeakMap();   // a care table → its rows by their Latin name
const simple = (text) => text.replace(/\s*(?:["“”„‘(,/]|(?<=\s)['’\p{Lu}]).*$/u, "").toLowerCase().replace(/ [x×] ?/, " ").trim();
/** The care of the plant: by its type, then its Latin name, then its name. */
export function skotsel(tabell, v) {
  if (!tabell || !v) return null;
  if (!LATIN.has(tabell)) LATIN.set(tabell, new Map(Object.values(tabell).filter((r) => r.latin).map((r) => [simple(r.latin), r])));
  const words = plantWords(), row = (name) => name && (tabell[name] || tabell[SAME[name.trim().toLowerCase()]]);
  const other = (text) => { const p = text && words?.plantIn(text); return text && LATIN.get(tabell).get(simple(text)) || (p?.sure ? row(p.name) : null) || (p && !p.group ? undefined : null); };
  const own = row(v.type) || other(v.type); if (own !== null) return own || null;
  return other(v.latin) || row(v.nameLabel) || other(v.nameLabel) || null;
}
