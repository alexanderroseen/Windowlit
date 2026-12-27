// The only Windowlit file that Home Assistant loads on every page. It fetches a card's code the first time a page asks for the card.
//
// Home Assistant asks with customElements.whenDefined(tag) for every card it does not know yet: on dashboards, in the card editor and in
// pop-ups. It shows an error box after two seconds and swaps in the card when it arrives, so a page that needed Windowlit last time
// starts the download at once.
const CARDS = {
  "windowlit-card": "../windowlit-card.js",
  "windowlit-quick-card": "./quick-card.js",
  "windowlit-dashboard-card": "./dashboard-card.js",
  "windowlit-adjust-card": "./adjust-card.js",
  "windowlit-zigbee-map": "../windowlit-zigbee-map.js",
  "windowlit-plant-map": "../plants/windowlit-plant-map.js",
};
// Shown in Home Assistant's card picker before the code is loaded.
const PICKER = [
  { type: "windowlit-card", name: "Windowlit", description: "Miniature of the house with light, day/night, snow and room control." },
  { type: "windowlit-quick-card", name: "3D house – quick card", description: "The essentials: who is home, locks and doors, what needs you and six quick actions. Opens the 3D view.", preview: false },
  { type: "windowlit-dashboard-card", name: "Windowlit – Whole dashboard", description: "Home, rooms, lighting and everything else on one page, for a tablet on the wall or a phone. Shows what your home has without any settings.", preview: false },
  { type: "windowlit-adjust-card", name: "Windowlit – Adjust light", description: "Choose a dimmable light or group. Without a selection, the card adjusts lit members of all Home Assistant light groups.", preview: false },
  { type: "windowlit-plant-map", name: "Windowlit Plant Map", description: "Plants on the plot map: search, add, move and care notes." },
];
export const RETRY_MS = 5e3, SLOW_MS = 60e3, QUICK_TRIES = 60, KEEP_MS = 14 * 86400e3, MAX_PAGES = 30, IDLE_MS = 30e3;
const LS = "windowlit_pages", HOOKED = Symbol.for("windowlit.loader");
const HERE = new URL(import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Which cards each page of this display has asked for: { "/huset/0": { "windowlit-card": time } }. */
function pages(now = Date.now()) {
  const out = {};
  try {
    for (const [path, tags] of Object.entries(JSON.parse(localStorage.getItem(LS)) || {}))
      for (const [tag, t] of Object.entries(tags)) if (Object.hasOwn(CARDS, tag) && now - t < KEEP_MS) (out[path] ||= {})[tag] = t;
  } catch { /* no storage or unreadable: the page only starts a little later */ }
  return out;
}
function remember(tag) {
  const all = pages(), path = location.pathname, own = { ...all[path], [tag]: Date.now() };
  delete all[path];   // last = latest used
  try { localStorage.setItem(LS, JSON.stringify(Object.fromEntries([...Object.entries(all), [path, own]].slice(-MAX_PAGES)))); } catch { /* full or blocked */ }
}

// A card's own file adds itself to the picker too: keep one row per card, in the same list object that Home Assistant holds.
function picker(add) {
  const list = (window.customCards ||= []);
  for (const own of PICKER) {
    const at = list.indexOf(own), same = list.filter((c) => c.type === own.type).length;
    if (add && !same) list.push(own); else if (!add && at >= 0 && same > 1) list.splice(at, 1);
  }
}

const running = new Map();
/** Fetches the code for one card. While Home Assistant restarts it tries again every five seconds, after five minutes once a minute. */
export function load(tag, fetchCode = (url) => import(url)) {
  if (window.customElements.get(tag)) return Promise.resolve();
  if (!running.has(tag)) running.set(tag, (async () => {
    for (let n = 1; !window.customElements.get(tag); n++) {
      try { await fetchCode(new URL(CARDS[tag], HERE).href); picker(false); return; }
      catch (e) { if (n === 1) { watchTouch(); console.warn(`Windowlit: ${tag} could not be loaded, trying again`, e); } }
      await sleep(n < QUICK_TRIES ? RETRY_MS : SLOW_MS);
      if (n > 1) await reloadOnce();
    }
  })());
  return running.get(tag);
}
let touched = 0;
function watchTouch() {
  if (touched) return;
  touched = Date.now();
  for (const type of ["pointerdown", "keydown", "wheel"]) window.addEventListener(type, () => { touched = Date.now(); }, { capture: true, passive: true });
}
// Some browsers remember a failed module until the page is loaded again. Only when Home Assistant answers but the card still cannot run,
// when nobody has touched the page for a while, and once per version and tab, so that a broken installation never reloads in circles.
async function reloadOnce() {
  try {
    if (Date.now() - touched < IDLE_MS) return;
    if (sessionStorage.getItem(LS) === HERE.href || !(await fetch(HERE.href, { cache: "no-store" })).ok) return;
    sessionStorage.setItem(LS, HERE.href);
  } catch { return; }
  location.reload();
}

function hook() {
  const registry = window.customElements;
  if (registry[HOOKED]) return;
  const wait = registry.whenDefined;
  registry.whenDefined = function (tag) {
    if (Object.hasOwn(CARDS, tag)) { remember(tag); load(tag); }
    return wait.call(this, tag);
  };
  registry[HOOKED] = true;
}
const warm = () => { shown(); for (const tag of Object.keys(pages()[location.pathname] || {})) load(tag); house(); };
// The house over whichever page is open (idle-anywhere.js): only on a screen that has chosen it. Asked again on the next page if it could not be fetched.
const house = () => { try { if (localStorage.getItem("windowlit-saver")) import("./idle-anywhere.js").then((m) => m.start()).catch(() => {}); } catch { /* blocked */ } };
// What automations show on this screen (screen-actions.js): only on a screen that has a name, or is given one in the address.
const shown = () => { try { if (localStorage.getItem("windowlit-screen") || /[?&]windowlit_screen=/.test(location.search)) import("./screen-actions.js").then((m) => m.start()).catch(() => {}); } catch { /* blocked */ } };

picker(true);
hook();
// Home Assistant replaces the element registry when its own code starts, on some versions after this file. Cards must end up in the new one.
window.customElements.whenDefined("home-assistant").then(() => {
  hook(); warm();
  window.addEventListener("location-changed", warm);
});
