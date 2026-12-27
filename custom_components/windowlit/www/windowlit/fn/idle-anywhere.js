// The house over whichever page is open, when nobody has touched this screen for a while. Off until somebody chooses it for the screen.
// loader.js fetches this file only on a screen that has chosen it, and the 3D code is not fetched before the first start.
// It lies above the page in a dialog of its own: the page stays where it is, and a press, a key or a click ends in the dialog and reaches nothing below.
//   start()       listen, or stop listening, as this screen has chosen
//   control(h)    the choice, the same in the settings of the 3D card and of the dashboard;  choose(n) keeps it
//   window.__windowlitSaver   { on, showing, show() } for those that must not start something of their own at the same time
import { t, lang } from "./lang.js";
import { esc } from "./text.js";

export const KEY = "windowlit-saver", MINUTES = [1, 2, 5, 10, 30], ID = "wl-saver";
const GHOST_MS = 350, TICK_MS = 1000;   // what is left of the press that closes it, and how often it looks while it is shown
const TOUCH = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"], VIEW = ["location-changed", "popstate", "hashchange"], ABOVE = ["show-dialog", "hass-more-info", "windowlit-sheet"];
const CSS = `
  dialog.windowlit-saver{position:fixed;inset:0;box-sizing:border-box;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;background:var(--sg-vila-bg,#020409);cursor:pointer;touch-action:none;overscroll-behavior:none;user-select:none;-webkit-user-select:none}
  html:has(>body>dialog.windowlit-saver[open]){overflow:hidden}dialog.windowlit-saver::backdrop{background:none}dialog.windowlit-saver.away{opacity:0}
  @media (prefers-reduced-motion:no-preference){dialog.windowlit-saver[open]{animation:windowlit-saver .6s ease-out}dialog.windowlit-saver.away{transition:opacity .25s ease-out}@keyframes windowlit-saver{from{opacity:0}}}`;

let held = null, heard = false, later = 0, timer = 0, starting = false, shown = null, receiver = null;   // held: what this browser could not save lasts as long as the page

/** After how many minutes this screen shows the house. 0: never. */
export const minutes = () => { let v = held; if (v === null) try { v = localStorage.getItem(KEY); } catch (e) { /* off */ } return MINUTES.includes(Number(v)) ? Number(v) : 0; };
/** Keeps the choice. False when this browser could not save it. */
export function choose(n) {
  held = null; try { if (Number(n)) localStorage.setItem(KEY, String(n)); else localStorage.removeItem(KEY); } catch (e) { held = String(n); }
  start(); return held === null;
}
/** The choice as it is drawn in the settings. */
export function control(h) {
  const now = minutes(), name = (n) => (!n ? t(h, "Never") : n === 1 ? t(h, "After a minute") : t(h, "After {n} minutes", { n }));
  return `<div class="fnval"><label for="wl-saver">${esc(t(h, "The house over the page that is open:"))}</label><select id="wl-saver">${[0, ...MINUTES].map((n) => `<option value="${n}"${n === now ? " selected" : ""}>${esc(name(n))}</option>`).join("")}</select></div>
    <p class="fnom">${esc(t(h, "For this screen, and for every page, also one without Windowlit. A press takes you back to where you were. It waits while something is open or not saved, while somebody writes and while a film plays."))}</p>${now && globalThis.__sgIdle ? `<p class="fnom">${esc(t(h, "Another script on this page is a screensaver already. This one does not start as long as that one is there."))}</p>` : ""}`;
}

const api = { get on() { return minutes() > 0 && !globalThis.__sgIdle; }, get showing() { return !!shown; }, show: () => begin(true) };
export function start() {
  globalThis.__windowlitSaver = api;
  const on = minutes() > 0;
  if (on !== heard) {
    heard = on; const go = on ? "addEventListener" : "removeEventListener";
    for (const n of TOUCH) window[go](n, touched, { capture: true, passive: true }); for (const n of VIEW) window[go](n, moved); document[go]("visibilitychange", seen);
  }
  later = Date.now(); arm();
}
let at = "";   // a mouse that lies still says that it moves when the page below it does
function touched(e) { if (e.type === "pointermove") { const p = e.screenX + "," + e.screenY; if (p === at) return; at = p; } later = Date.now(); }
function seen() { if (!document.hidden) later = Date.now(); }
const here = () => location.pathname + location.search + location.hash;
function moved() { if (!shown) later = Date.now(); else if (here() !== shown.at) finish(); }   // somebody, or an automation, wants to show another page
function arm() { clearTimeout(timer); timer = 0; if (minutes() && !shown) timer = setTimeout(due, Math.max(1000, later + minutes() * 60e3 - Date.now())); }
function due() { if (Date.now() - later < minutes() * 60e3) arm(); else begin(false); }

// ---------- may it start? ----------
function each(n, see, not) { for (const e of n.childNodes || []) if (e.nodeType === 1 && e !== not) { see(e); if (e.shadowRoot) each(e.shadowRoot, see, not); each(e, see, not); } }
const focused = () => { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; };
const BOX = /(^|-)(dialog|popup|sheet|menu|dropdown|picker|lightbox)(-|$)/, NO_TEXT = /^(button|checkbox|radio|range|color|file|image|reset|submit)$/;
const tag = (e) => (e.localName || e.tagName || "").toLowerCase();
const isBox = (e) => { const n = tag(e); return e.open === true && (n === "ha-drawer" ? e.type === "modal" : BOX.test(n)); };   // the menu of Home Assistant beside the page is a drawer that is always open
const writes = (e) => { const n = tag(e); return n === "textarea" || n === "select" || n === "iframe" || !!e.isContentEditable || (n === "input" && !NO_TEXT.test(e.type)); };   // what happens inside a frame is not heard here
/** A film is something somebody watches. A camera without sound, and a picture that goes round, may be covered. */
function isFilm(e) {
  if (tag(e) !== "video" || e.paused || e.ended || !(e.readyState > 2)) return false; if (!e.muted) return true;
  if (e.loop || e.srcObject || e.duration === Infinity) return false;
  for (let n = e; n; n = n.getRootNode?.().host) if (/camera|frigate/.test(tag(n))) return false; return true;
}
/** Why it may not start now, or "", and the 3D cards of the page. */
export async function look(asked) {
  const cards = [], out = (why) => ({ why, cards });
  if (globalThis.__sgIdle || [...(globalThis.__windowlitIdle || [])].some((p) => p.k.isConnected && !p.k.leaveSaver)) return out("another screensaver");
  let why = "";
  if (document.hidden) why = "hidden";
  else if (/[?&]edit=1/.test(location.search) || /^\/(config|developer-tools|hassio)(\/|$)/.test(location.pathname)) why = "editing";   // the pages where Home Assistant itself is changed
  const full = document.fullscreenElement; if (document.pictureInPictureElement || (full && full !== document.documentElement && full !== document.body)) why ||= "film";
  const a = focused(); if (a && writes(a)) why ||= "writing";
  each(document, (e) => { if (tag(e) === "windowlit-card") cards.push(e); if (why) return; if (isBox(e)) why = "open"; else if (e._dirty === true || e.dirty === true) why = "unsaved"; else if (isFilm(e)) why = "film"; });
  const own = cards.filter((k) => k._scen); if (own.length && !why && !asked) {
    const IDLE = (await import("./idle.js")).default;
    for (const k of own) try { if (k._setting?.open) why ||= "open"; else if (IDLE.unsaved.call({ k })) why ||= "unsaved"; } catch (e) { why ||= "unsaved"; }
  }
  return out(asked ? "" : why);
}
async function code() {
  if (window.customElements.get("windowlit-card")) return; await import("../windowlit-card.js");
  const l = window.customCards || [], own = l.filter((c) => c.type === "windowlit-card"); for (const c of own.slice(0, -1)) l.splice(l.indexOf(c), 1);   // one row in the card picker, as after loader.js
}
async function begin(asked) {
  if (shown || starting) return; starting = true; const from = Date.now();
  try {
    let now = await look(asked); if (!now.why) { await code(); now = await look(asked); }
    if (!now.why && (asked || (later < from && minutes()))) show(now.cards);
  } catch (e) { console.warn("Windowlit: the screensaver could not start", e); finish(); }
  starting = false; if (!shown) { later = Date.now(); arm(); }
}

// ---------- shown ----------
const main = () => document.querySelector("home-assistant");
function show(cards) {
  const h = main()?.hass, d = document.createElement("dialog"), k = document.createElement("windowlit-card");
  d.className = "windowlit-saver"; d.tabIndex = -1; d.setAttribute("aria-label", t(h, "Screensaver")); d.setAttribute("lang", lang(h)); d.innerHTML = `<style>${CSS}</style>`;
  // Two houses are not drawn at the same time: a 3D card in the page below stands still as if it was scrolled out of sight.
  const s = (shown = { d, k, n: 0, at: here(), behind: cards.filter((c) => c._visible === true) }); for (const c of s.behind) c._visible = false;
  k.leaveSaver = leave; k._flyFromLink = () => {};   // a link to a thing is for the card in the page
  d.addEventListener("click", (e) => { if (!inside(e)) leave(); });
  for (const n of ["pointerup", "pointercancel"]) d.addEventListener(n, (e) => { if (!inside(e)) leave(); });   // a finger that slides or rests gives no click
  d.addEventListener("contextmenu", (e) => { e.preventDefault(); leave(); });
  d.addEventListener("cancel", (e) => { e.preventDefault(); leave(); }); d.addEventListener("close", () => { if (shown === s) finish(); });
  d.addEventListener("keydown", (e) => {
    if (["Shift", "Control", "Alt", "Meta", "Tab"].includes(e.key) || (/^(Enter| )$/.test(e.key) && inside(e))) return;
    e.preventDefault(); e.stopPropagation(); leave(); untilUp();
  });
  for (const n of ABOVE) window.addEventListener(n, above);
  document.body.append(d); d.showModal(); d.focus({ preventScroll: true });
  k.setConfig({ type: "custom:windowlit-card", modeKey: "idle" }); if (h) k.hass = s.hass = h; d.append(k);
  if (!receiver && main()?.provideHass) { receiver = { set hass(x) { fresh(x); } }; main().provideHass(receiver); }   // one for as long as the page lives: Home Assistant never lets go of it
  s.tick = setInterval(tick, TICK_MS);
}
function fresh(x) { if (shown && x && x !== shown.hass) shown.k.hass = shown.hass = x; }
/** The buttons of the doorbell are pressed as usual. The picture itself is a button too, and that one leads back. */
function inside(e) { const b = (e.composedPath?.() || [e.target]).find((n) => n.nodeType === 1 && tag(n) === "button"); return !!b && !b.classList.contains("vk"); }
function tick() {
  fresh(main()?.hass); if (++shown.n % 5) return;
  let box = null; each(document, (e) => { if (!box && isBox(e)) box = e; }, shown.d); if (box) finish();
}
/** Something was opened, by the doorbell of the dashboard or an automation: that is what is to be seen. */
function above(e) { if (shown && !(e.composedPath?.() || []).includes(shown.d)) finish(); }
function leave() { const s = shown; if (!s || s.t) return; s.d.classList.add("away"); s.t = setTimeout(finish, GHOST_MS); }
/** The key that closed it is held down: its repeats are not for the page below. */
function untilUp() {
  const of = () => { window.removeEventListener("keydown", stop, true); window.removeEventListener("keyup", of, true); }, stop = (e) => { if (!e.repeat) return of(); e.preventDefault(); e.stopImmediatePropagation(); };
  window.addEventListener("keydown", stop, true); window.addEventListener("keyup", of, true);
}
function finish() {
  const s = shown; if (!s) return; shown = null; clearTimeout(s.t); clearInterval(s.tick); for (const n of ABOVE) window.removeEventListener(n, above);
  const a = focused(), other = a && a !== document.body && !s.d.contains(a) && !s.k.shadowRoot?.contains(a) ? a : null;
  if (s.d.open) s.d.close(); s.k.remove(); s.d.remove();   // the card gives its graphics card back when it is taken out of the page
  for (const c of s.behind) if (c.isConnected) { c._visible = !document.hidden; c._drawNow?.(); }
  other?.focus?.({ preventScroll: true });   // closing gave the focus back to the page, but something newer had it
  later = Date.now(); arm();
}
