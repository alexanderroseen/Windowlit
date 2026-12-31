// The page around the card: which made-up home is shown and in which language, a home of your own to draw, a clean start, and one sentence where Home Assistant is needed.
// Everything else is the card itself, as in Home Assistant. Nothing is fetched from another site, and nothing leaves the browser.
const OWN = /^(sg[_-]|windowlit)/, DATABASES = ["sg-hus", "sg-hus-glb"], AGAIN = "windowlit_again", CARD_LANGUAGE = "sg_hus_sprak";
const EMPTY = "own", DRAFT = /^windowlit-drawing(?:-([\w-]+))?$/, STORED = /^sg_demohus_([\w-]+?)_sg_planritning(?:__([\w-]+))?$/;   // the empty home, a drawing that is not saved yet (fn/draw-draft.js), a saved one (datasource/demo.js)

/** What Windowlit has saved in this browser. Other pages at the same address keep theirs. */
export function forget(w) {
  for (const name of ["localStorage", "sessionStorage"]) try { const s = w[name]; for (const k of Object.keys(s)) if (OWN.test(k)) s.removeItem(k); } catch (e) { /* nothing can be saved in this browser */ }
}
/** The drawings and 3D files as well. Another tab can hold them open: then they go when it is closed, and nobody waits for that. */
const forgetFiles = (w) => Promise.all(DATABASES.map((name) => new Promise((done) => {
  try { const r = w.indexedDB.deleteDatabase(name); r.onsuccess = r.onerror = r.onblocked = done; } catch (e) { done(); }
  w.setTimeout(done, 3000);
})));

const listed = (w) => { try { return Object.keys(w.localStorage); } catch (e) { return []; } };
const read = (w, key) => { try { return JSON.parse(w.localStorage.getItem(key)); } catch (e) { return null; } };
/** The card has one place for a drawing that is not saved yet, whichever home is shown, and the tool throws away one that belongs to another home. So each home gets its own while it is not shown. */
export function draftsAway(w, home) { for (const k of listed(w)) if (DRAFT.test(k)) move(w, k, `${k}@${home}`); }
export function draftsBack(w, home) { for (const k of listed(w)) if (k.startsWith("windowlit-drawing") && k.endsWith("@" + home)) move(w, k, k.slice(0, -home.length - 1)); }
function move(w, from, to) { try { const s = w.localStorage, v = s.getItem(from); s.removeItem(from); try { s.setItem(to, v); } catch (e) { s.setItem(from, v); } } catch (e) { /* nothing can be saved in this browser */ } }

/** What somebody has drawn in this browser: [{ home, id, plan, unsaved }]. id: another house beside the first one. shown: the home on the page, whose drawing can be a newer one that is not saved. */
export function drawings(w, shown) {
  const all = new Map(), put = (home, id = "", plan, unsaved) => { if (Object.entries(plan || {}).some(([k, x]) => (Array.isArray(x) ? x.length && !/^(bodies|bodyList)$/.test(k) : x && (k === "plot" || k === "shell")))) all.set(home + " " + id, { home, id, plan, unsaved }); };
  for (const k of listed(w)) { const m = STORED.exec(k); if (m) put(m[1], m[2], read(w, k), false); }
  for (const k of listed(w)) { const [key, home = shown] = k.split("@"), m = DRAFT.exec(key); if (m && home) try { put(home, m[1], JSON.parse(read(w, k).plan), true); } catch (e) { /* not a drawing */ } }
  return [...all.values()];
}
/** The same file as File → Save as file in the drawing tool gives (fn/drawer-file.js). It is made here so that it can be had when the house cannot be shown too. */
export function fileOf(w, { home, id, plan }, planForm, packed = () => ({}), now = new Date()) {
  const { v, use, regions, brought, ...drawing } = planForm(plan), of = (key) => read(w, `sg_demohus_${home}_${key}${id ? "__" + id : ""}`), { photos = 0, ...more } = packed(drawing, of("sg_foremal"), of("sg_ytor")); let lost = photos;
  const underlay = (drawing.underlay || []).flatMap(({ media, ...u }) => { const data = read(w, `sg_demohus_${home}_media_${String(media).split("/").pop()}`); if (data) return [{ ...u, data }]; lost++; return []; });
  return { name: (String(drawing.nameLabel || "").replace(/[^\p{L}\p{N}_ -]/gu, "").trim().replace(/\s+/g, "-") || (home === EMPTY ? "my-home" : home)) + ".json", lost, text: JSON.stringify({ type: "sg-husritning", version: 1, created: now.toISOString(), ...drawing, underlay, ...more }, null, 1) };
}

/** The language: the one chosen in the card, the one in the address, or the first of the browser's that there are texts in. */
export function languageOf(w, there) {
  let saved = ""; try { saved = w.localStorage.getItem(CARD_LANGUAGE) || ""; } catch (e) { /* nothing is saved */ }
  const short = (l) => String(l || "").toLowerCase().split("-")[0];
  return [saved, new URL(w.location.href).searchParams.get("lang"), ...(w.navigator.languages || [])].map(short).find((l) => there.includes(l)) || "en";
}

/* What a home in each country is told in: its money, and how far north it lies. The languages of the page are not the country: a browser in English is found everywhere. */
const LAND = Object.fromEntries("SE SEK 59,NO NOK 60,DK DKK 56,FI EUR 60,IS ISK 64,GB GBP 52,IE EUR 53,NL EUR 52,BE EUR 51,LU EUR 50,DE EUR 51,AT EUR 48,CH CHF 47,FR EUR 47,ES EUR 40,PT EUR 39,IT EUR 43,GR EUR 38,PL PLN 52,CZ CZK 50,SK EUR 48,HU HUF 47,RO RON 45,BG EUR 43,HR EUR 46,SI EUR 46,EE EUR 59,LV EUR 57,LT EUR 55,UA UAH 50,TR EUR 40,IL ILS 32,US USD 40,CA CAD 46,MX EUR 20,BR BRL -20,AR EUR -35,CL EUR -33,ZA ZAR -29,AU AUD -34,NZ NZD -41,JP JPY 36,KR KRW 37,SG SGD 1,TH THB 14,IN INR 21".split(",").map((x) => { const [land, money, lat] = x.split(" "); return [land, [money, Number(lat)]]; }));
const MILES = { temperature: "°F", wind_speed: "mph", length: "mi", pressure: "psi", volume: "gal", mass: "lb" }, METRIC = { temperature: "°C", wind_speed: "m/s", length: "km", pressure: "Pa", volume: "L", mass: "g" };   // as Home Assistant gives them to a new home
const zonesOf = (land) => { try { const l = new Intl.Locale("und-" + land); return (l.getTimeZones ? l.getTimeZones() : l.timeZones) || []; } catch (e) { return []; } };
/** The country of the browser: the one in the address (?country=AU), the one its clock belongs to, or the one of its first language that names one. "" when none is known. */
export function countryOf(w, zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const asked = (new URL(w.location.href).searchParams.get("country") || "").toUpperCase(); if (Object.hasOwn(LAND, asked)) return asked;
  const said = (w.navigator.languages || []).map((l) => /[-_]([A-Za-z]{2})\b/.exec(l)?.[1].toUpperCase()).filter((l) => l && Object.hasOwn(LAND, l));
  return [...said, ...Object.keys(LAND)].find((l) => zonesOf(l).includes(zone)) || said[0] || "";
}
/** The home of the visitor, written as hass.config: units, money and about where the sun is. The time zone says how far east. null: the example as it is. Nothing of it is sent anywhere. */
export function homeOf(land, zone = Intl.DateTimeFormat().resolvedOptions().timeZone, now = new Date()) {
  if (!Object.hasOwn(LAND, land)) return null;
  const [currency, latitude] = LAND[land], ahead = (d) => -d.getTimezoneOffset(), normal = Math.min(ahead(new Date(now.getFullYear(), 0, 1)), ahead(new Date(now.getFullYear(), 6, 1)));   // without summer time
  return { country: land, currency, unit_system: land === "US" ? MILES : METRIC, latitude, longitude: normal / 4, time_zone: zone };
}

/** A house of your own has no lamps to light it: by day it stands in the daylight, and only after sunset at dusk, as the examples do. */
async function isDark(part, place, now = new Date()) { const { up, down } = (await part("fn/sun.js")).sunFullDay(now, place?.latitude ?? 58, place?.longitude ?? 15); return !!up && !!down && (now < up || now > down); }

export async function start(w, load = (address) => import(address)) {
  const d = w.document, $ = (id) => d.getElementById(id), home = $("home"), language = $("language"), note = $("note"), ha = $("ha"), main = d.querySelector("main");
  const root = new URL("./", w.location.href), here = new URL(w.location.href), values = (list) => [...list.options].map((o) => o.value);
  let texts = {}, quiet = 0;
  const t = (s) => (Object.hasOwn(texts, s) ? texts[s] : s);
  const needsHA = () => { ha.textContent = t("This opens in Home Assistant, and this page has none."); w.clearTimeout(quiet); quiet = w.setTimeout(() => { ha.textContent = ""; }, 6000); };

  try { if (w.sessionStorage.getItem(AGAIN)) { forget(w); await forgetFiles(w); } } catch (e) { /* nothing is saved */ }   // before the card opens them
  const part = (f) => load(new URL(`windowlit/${f}?v=%VERSION%`, root).href);
  home.value = values(home).includes(here.searchParams.get("home")) ? here.searchParams.get("home") : values(home)[0];
  const own = home.value === EMPTY; draftsBack(w, home.value); w.addEventListener("pagehide", () => draftsAway(w, home.value));
  $("own").hidden = !own; $("about").hidden = own;
  language.value = languageOf(w, values(language));
  // The address says what is shown, so it can be sent to somebody. "pack" is where the demo source looks for a language (datasource/demo.js).
  const pack = language.value !== "en" ? language.value : values(language).find((l) => l !== "en");
  here.searchParams.set("home", home.value); here.searchParams.set("lang", language.value); if (pack) here.searchParams.set("pack", pack);
  w.history.replaceState(null, "", here.href);
  d.documentElement.lang = language.value;
  if (language.selectedOptions[0].dataset.texts !== undefined) {
    try { const r = await w.fetch(new URL(`texts/${language.value}.json`, root)); if (r.ok) texts = await r.json(); } catch (e) { console.warn("Windowlit: the page's own texts", e); }
    for (const e of d.querySelectorAll("[data-t]")) e.textContent = t(e.textContent.trim());
  }

  const go = (name, value) => { const u = new URL(here); u.searchParams.set(name, value); w.location.assign(u.href); };
  home.addEventListener("change", () => go("home", home.value));
  language.addEventListener("change", () => { try { w.localStorage.removeItem(CARD_LANGUAGE); } catch (e) { /* nothing is saved */ } go("lang", language.value); });
  const menu = $("menu"), shut = () => { if (menu) menu.open = false; };
  const wipe = () => { forget(w); try { w.sessionStorage.setItem(AGAIN, "1"); } catch (e) { /* nothing is saved */ } w.location.reload(); };
  /** Hands the drawings to the browser as files, and says it in place. */
  const save = async (list, place) => {
    if (!list.length) { place.textContent = t("Nothing is drawn yet. Choose Draw, and save the drawing."); return; }
    try {
      const { planForm } = await part("fn/planbuild-format.js"), { packed } = await part("fn/plan-furniture.js"), names = []; let lost = 0;
      for (const x of list) {
        const f = fileOf(w, x, planForm, packed), url = w.URL.createObjectURL(new w.Blob([f.text], { type: "application/json" })), a = d.createElement("a");
        a.href = url; a.download = f.name; place.after(a); a.click(); a.remove(); w.setTimeout(() => w.URL.revokeObjectURL(url), 5000); names.push(f.name); lost += f.lost;
      }
      place.textContent = t("Sent to the browser, usually to Downloads:") + " " + names.join(", ") + (lost ? ". " + t("Some pictures could not come along and are not in the file.") : "");
    } catch (e) { console.error("Windowlit", e); place.textContent = t("The file could not be made. Reload the page and try again. Your drawing is still in this browser."); }
  };
  const box = $("ask");
  $("again").addEventListener("click", () => { if (!drawings(w, home.value).length) return wipe(); shut(); $("kept").textContent = ""; box.showModal(); });
  $("keep").addEventListener("click", () => save(drawings(w, home.value), $("kept")));
  $("wipe").addEventListener("click", wipe);
  $("cancel").addEventListener("click", () => box.close());
  box.addEventListener("close", () => menu?.firstElementChild.focus());
  $("save").addEventListener("click", () => save(drawings(w, home.value).filter((x) => x.home === home.value), $("saved")));
  w.addEventListener("pointerdown", (e) => { if (menu?.open && !menu.contains(e.target)) shut(); });
  w.addEventListener("keydown", (e) => { if (e.key === "Escape" && menu?.open) { shut(); menu.firstElementChild.focus(); } });
  w.addEventListener("pageshow", (e) => { if (e.persisted) w.location.reload(); });

  // The card leads to pages of Home Assistant (a device, an automation). Here they do not exist.
  const outside = (address) => { const u = new URL(address, w.location.href); return u.protocol === root.protocol && u.origin === root.origin && !u.pathname.startsWith(root.pathname); };
  main.addEventListener("hass-more-info", needsHA);
  main.addEventListener("click", (e) => { const a = e.composedPath().find((x) => x.localName === "a" && x.href); if (a && outside(a.href)) { e.preventDefault(); needsHA(); } });
  w.addEventListener("location-changed", () => { if (outside(w.location.href)) { w.history.replaceState(null, "", here.href); needsHA(); } });

  try {
    await load(new URL("windowlit/windowlit-card.js?v=%VERSION%", root).href);
    const card = d.createElement("windowlit-card"), place = homeOf(countryOf(w));
    card.setConfig({ type: "custom:windowlit-card", quality: "auto", dataSource: "demo", demo: { house: home.value, language: language.value, home: place, dusk: !own || await isDark(part, place) } });
    if (own) card._withoutHouse = 1;   // as in Home Assistant before anything is drawn: the furnished example stands there, and the drawing tool begins empty
    const tool = async (from) => { try { await (await part("fn/lamps-waiting.js")).openPlanner(card, "draw", from); } catch (e) { console.error("Windowlit", e); $("saved").textContent = t("The drawing tool could not be opened. Reload the page to try again."); } };
    card.addEventListener("sg-hus-klar", () => { note.textContent = ""; if (own && !drawings(w, EMPTY).some((x) => x.home === EMPTY && !x.unsaved)) tool(); }, { once: true });
    $("draw").addEventListener("click", () => { if (!note.textContent) tool($("draw")); });
    main.append(card);
  } catch (e) {
    console.error("Windowlit", e);
    note.textContent = t("The home could not be shown. It needs a browser from 2023 or later with 3D graphics turned on. Reload the page to try again.");
  }
}
if (globalThis.document) start(globalThis);
