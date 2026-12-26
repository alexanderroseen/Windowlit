// The page around the card: which made-up home is shown and in which language, a clean start, and one sentence where Home Assistant is needed.
// Everything else is the card itself, as in Home Assistant. Nothing is fetched from another site, and nothing leaves the browser.
const OWN = /^(sg[_-]|windowlit)/, DATABASES = ["sg-hus", "sg-hus-glb"], AGAIN = "windowlit_again", CARD_LANGUAGE = "sg_hus_sprak";

/** What Windowlit has saved in this browser. Other pages at the same address keep theirs. */
export function forget(w) {
  for (const name of ["localStorage", "sessionStorage"]) try { const s = w[name]; for (const k of Object.keys(s)) if (OWN.test(k)) s.removeItem(k); } catch (e) { /* nothing can be saved in this browser */ }
}
/** The drawings and 3D files as well. Another tab can hold them open: then they go when it is closed, and nobody waits for that. */
const forgetFiles = (w) => Promise.all(DATABASES.map((name) => new Promise((done) => {
  try { const r = w.indexedDB.deleteDatabase(name); r.onsuccess = r.onerror = r.onblocked = done; } catch (e) { done(); }
  w.setTimeout(done, 3000);
})));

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

export async function start(w, load = (address) => import(address)) {
  const d = w.document, $ = (id) => d.getElementById(id), home = $("home"), language = $("language"), note = $("note"), ha = $("ha"), main = d.querySelector("main");
  const root = new URL("./", w.location.href), here = new URL(w.location.href), values = (list) => [...list.options].map((o) => o.value);
  let texts = {}, quiet = 0;
  const t = (s) => (Object.hasOwn(texts, s) ? texts[s] : s);
  const needsHA = () => { ha.textContent = t("This opens in Home Assistant, and this page has none."); w.clearTimeout(quiet); quiet = w.setTimeout(() => { ha.textContent = ""; }, 6000); };

  try { if (w.sessionStorage.getItem(AGAIN)) { forget(w); await forgetFiles(w); } } catch (e) { /* nothing is saved */ }   // before the card opens them
  home.value = values(home).includes(here.searchParams.get("home")) ? here.searchParams.get("home") : values(home)[0];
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
  $("again").addEventListener("click", () => { forget(w); try { w.sessionStorage.setItem(AGAIN, "1"); } catch (e) { /* nothing is saved */ } w.location.reload(); });
  const menu = $("menu"), shut = () => { if (menu) menu.open = false; };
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
    const card = d.createElement("windowlit-card");
    card.setConfig({ type: "custom:windowlit-card", quality: "auto", dataSource: "demo", demo: { house: home.value, language: language.value, home: homeOf(countryOf(w)), dusk: true } });
    card.addEventListener("sg-hus-klar", () => { note.textContent = ""; }, { once: true });
    main.append(card);
  } catch (e) {
    console.error("Windowlit", e);
    note.textContent = t("The home could not be shown. It needs a browser from 2023 or later with 3D graphics turned on. Reload the page to try again.");
  }
}
if (globalThis.document) start(globalThis);
