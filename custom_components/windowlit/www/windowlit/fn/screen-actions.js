// What an automation shows on this screen: a room, a message, the screensaver or a theme (screens.py: windowlit.show_room, show_message, start_screensaver, set_theme).
// Off until somebody gives the screen a name in its settings, or opens a page once with ?windowlit_screen=Kitchen in the address. loader.js fetches this
// file only then. It shows and never controls: no action of Home Assistant is called from here.
//   start()       listen, or stop listening, as this screen has chosen. May be called again at any time
//   control(h)    the name as it is asked for in the settings;  choose(name) keeps it
import { homeNow, t, lang } from "./lang.js";
import { esc, keepNames } from "./text.js";
import { patiently } from "./commands.js";

export const KEY = "windowlit-screen", ID = "wl-screen", NAME_MAX = 40;
export const LEAST_MS = 10e3, WORD_MS = 600, KEPT = 20;   // a message with a time of its own is never shorter than it takes to read, and slowly at that
const TICK_MS = 1000, AGAIN_MS = 60e3, WAIT_MS = 30e3, LOOK_MS = 250, SAID_MS = 10e3, PANEL = "/windowlit";
const main = () => document.querySelector("home-assistant"), home = () => main()?.hass, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tag = (e) => (e.localName || e.tagName || "").toLowerCase();

// ---------- the name of the screen ----------
let held = null, asked = false, now = null, timer = 0;   // held: what this browser could not save lasts as long as the page. now: { name, conn, off }
const tidy = (s) => String(s || "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX).trim();
export const name = () => { if (held !== null) return held; try { return tidy(localStorage.getItem(KEY)); } catch (e) { return ""; } };
function keep(s) { held = null; try { if (s) localStorage.setItem(KEY, s); else localStorage.removeItem(KEY); } catch (e) { held = s; } return held === null; }
/** Keeps the name; an empty one turns it off. False when this browser could not save it. */
export function choose(s) { const kept = keep(tidy(s)); start(); return kept; }
export function control(h) {
  return `<div class="fnval"><label for="wl-screen">${esc(t(h, "The name of this screen:"))}</label><input type="text" id="wl-screen" maxlength="${NAME_MAX}" autocomplete="off" value="${esc(name())}" aria-describedby="wl-screen-om"></div>
    <p class="fnom" id="wl-screen-om">${esc(t(h, "With a name, automations can show a room, a message or the screensaver here. They never control anything. Without a name nothing is shown."))}</p>`;
}

export function start() {
  if (!asked) { asked = true; const s = tidy(new URLSearchParams(location.search).get("windowlit_screen")); if (s) keep(s); }   // once for each page that is loaded: a name that is taken away later stays away
  clearTimeout(timer); const own = name(), conn = home()?.connection;
  if (now && (now.name !== own || (conn && now.conn !== conn))) { const old = now; now = null; old.off?.(); }
  if (!own || now) return;
  if (!conn) { timer = setTimeout(start, TICK_MS); return; }
  const mine = (now = { name: own, conn, off: null });
  // The connection asks again by itself after a restart of Home Assistant.
  patiently(home(), () => conn.subscribeMessage((m) => { if (now === mine) act(m); }, { type: "windowlit/screen", name: own })).then((off) => {
    const stop = () => Promise.resolve(off()).catch(() => {}); if (now === mine) mine.off = stop; else stop();
  }, (e) => {   // an update has been put in place and Home Assistant has not restarted yet
    if (now !== mine) return; now = null; console.warn("Windowlit: automations cannot show anything on this screen yet, trying again", e); timer = setTimeout(start, AGAIN_MS);
  });
}
function act(m) {
  if (m.action === "show_message") return tell(m);
  const go = m.action === "show_room" ? room : m.action === "start_screensaver" ? rest : m.action === "set_theme" ? theme : null;
  if (go) go(m).catch((e) => console.error("Windowlit: " + m.action, e));
}

// ---------- may the page be changed? ----------
function each(n, see) { for (const e of n.childNodes || []) if (e.nodeType === 1) { see(e); if (e.shadowRoot) each(e.shadowRoot, see); each(e, see); } }
function all(...names) { const out = []; each(document, (e) => { if (names.includes(tag(e))) out.push(e); }); return out; }
const focused = () => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return a; };
const isDialog = (e) => e.open === true && /(^|-)dialog(-|$)/.test(tag(e));
const writes = (e) => !!e && (["textarea", "select", "iframe"].includes(tag(e)) || !!e.isContentEditable || (tag(e) === "input" && !/^(button|checkbox|radio|range|color|file|image|reset|submit)$/.test(e.type)));
/** Something is drawn or changed in a 3D card and not saved, or a tool for it is open. One that cannot say counts as one that has. */
async function drawing() {
  const cards = all("windowlit-card"); if (!cards.length) return false;
  const IDLE = (await import("./idle.js")).default;
  return cards.some((k) => { if (!k._mode) return false; try { return !!k._setting?.open || (k._mode.modeKey === "planera" && k._mode.activeOnes().length > 0) || IDLE.unsaved.call({ k }); } catch (e) { return true; } });
}
/** Why the page must be left as it is, or "". The rules of the screensaver (idle-anywhere.js), which says nothing about a page that has a screensaver of its own. */
async function busy() {
  if (await drawing()) return "unsaved";
  const { look } = await import("./idle-anywhere.js"); if (box) box.open = false;   // our own message is in nobody's way
  const asks = look(false); if (box) box.open = true;
  const { why } = await asks; if (why !== "another screensaver") return why;
  let own = document.hidden ? "hidden" : /[?&]edit=1/.test(location.search) ? "editing" : writes(focused()) ? "writing" : "";
  each(document, (e) => { own ||= isDialog(e) ? "open" : e._dirty === true || e.dirty === true ? "unsaved" : ""; }); return own;
}
/** What only rests gives way: the house over the page, and the large text of the dashboard. */
function rouse() {
  if (globalThis.__windowlitSaver?.showing) window.dispatchEvent(new CustomEvent("windowlit-sheet"));
  for (const d of all("windowlit-dashboard-card")) if (d.asleep) d.wake();
}
const left = (what, why) => console.info(`Windowlit: ${what} was not shown on this screen (${why})`);
async function until(see, still, ms = WAIT_MS) { for (const end = Date.now() + ms; still() && Date.now() < end; await sleep(LOOK_MS)) { const x = see(); if (x) return x; } return null; }

// ---------- a room ----------
let turn = 0;
const plain = (s) => String(s || "").trim().toLowerCase();
/** The room of a 3D card that belongs to the area: linked, or with the same name. */
const inHouse = (k, m) => { const d = k._data, id = (d.regions || {})[m.area]; return d.roomGroups.find((g) => id && g.room.includes(id)) || d.roomGroups.find((g) => plain(g.nameLabel) === plain(m.name)); };
async function inPicture(q, m) {
  const { areaOfRoom } = await import("./room-facts.js"), h = home(), l = q.rooms || [];
  return l.find((r) => areaOfRoom(h, { area_id: r.area_id, light: r.lights || [] }) === m.area) || l.find((r) => plain(r.nameLabel) === plain(m.name));
}
async function room(m) {
  const mine = ++turn, still = () => mine === turn && !!name(), h = home(); rouse();
  const why = await busy(); if (!still()) return; if (why) return left(m.name, why);
  if (!all("windowlit-card", "windowlit-dashboard-card", "windowlit-quick-card").length) { history.pushState(null, "", PANEL); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); }
  const at = location.pathname, here = () => still() && location.pathname === at;   // somebody has gone on to another page: it is theirs
  const card = await until(() => { const l = all("windowlit-card", "windowlit-dashboard-card", "windowlit-quick-card"); return l.find((k) => tag(k) === "windowlit-card") || l[0]; }, here); if (!card) return;
  let found = null;
  if (tag(card) === "windowlit-card") {
    if (!(await until(() => card._scen && card._data?.roomGroups, () => here() && card.isConnected))) return;
    if (await drawing()) return left(m.name, "unsaved");   // begun while the house was fetched
    found = inHouse(card, m);
    if (found) { if (card._rest?.idling) card._rest.wakeUp(); const idle = card._fn?.activeOnes?.get("idle"); if (idle?.night && !idle.night.hidden) idle.wake(); card.scrollIntoView?.({ block: "nearest" }); card._chooseGroup(found.id, true);   // as a press on the room: a child still sees only what is for children
      if (!(await until(() => card._selected === found.id, here, 3e3))) return left(m.name, "not on this screen"); }
  } else {
    let q = card; if (tag(card) === "windowlit-dashboard-card") { card.go("rooms"); q = await until(() => { const v = card.tab === "rooms" && card._views?.rooms?.house; return v && v.rooms?.length ? v : null; }, () => here() && card.isConnected); }
    else await until(() => q.rooms?.length, () => here() && q.isConnected);
    if (!here()) return; found = q && (await inPicture(q, m)); if (found && here()) q.openRoom(found.id);
  }
  if (!here()) return;
  if (found) say(t(h, "Showing {a}.", { a: found.nameLabel || m.name })); else tell({ message: t(h, "An automation wanted to show {a}, but this screen has no such room.", { a: m.name }), duration: LEAST_MS / 1000 });
}

// ---------- a theme ----------
/** Only shown, in this page: themes.js keeps what is chosen. Nobody is interrupted by other colours, so it waits for nothing. "" is back to what is chosen. */
async function theme(m) { (await import("./themes.js")).showTheme(m.theme, m.duration); }

// ---------- the screensaver ----------
async function rest() {
  if (globalThis.__windowlitSaver?.showing || all("windowlit-dashboard-card").some((d) => d.asleep)) return;
  const why = await busy(); if (why || !name()) return left("the screensaver", why);
  const own = [...(globalThis.__windowlitIdle || [])].filter((p) => p.k.isConnected && !p.k.leaveSaver);
  if (own.length) { for (const p of own) if (!p.idling) p.fallAsleep(false); return; }   // a page that is a screensaver itself
  if (globalThis.__sgIdle) return left("the screensaver", "another script is the screensaver here");
  const A = await import("./idle-anywhere.js"); if (!globalThis.__windowlitSaver) A.start(); globalThis.__windowlitSaver.show();
}

// ---------- messages ----------
// They lie above the page and take neither the focus nor a press beside them, so whoever draws or writes goes on. A dialog that is open makes everything
// outside it dead to a press and to a screen reader: then they lie in that dialog, and move out when it closes.
const CSS = `
  :host{display:block;direction:ltr;box-sizing:border-box;position:fixed;inset:calc(12px + env(safe-area-inset-top,0px)) 0 auto 0;z-index:2147483647;width:min(36rem,calc(100vw - 24px));max-width:none;height:auto;max-height:calc(100vh - 24px);margin:0 auto;padding:0;border:0;overflow:visible;background:none;color:var(--primary-text-color,#1b1b1b);font:400 1.125rem/1.4 var(--ha-font-family-body,Roboto,system-ui,sans-serif);text-align:start}
  ul{box-sizing:border-box;list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px;max-height:70vh;overflow:auto;overscroll-behavior:contain}
  li{box-sizing:border-box;flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;padding:14px 16px;border:2px solid currentColor;border-radius:16px;background:var(--ha-card-background,var(--card-background-color,#fff));background-clip:padding-box}
  li>div{flex:1 1 12rem;min-width:0;overflow-wrap:anywhere;white-space:pre-line}h2,p{margin:0;font-size:inherit}h2{font-weight:700;font-size:1.25rem}
  button{flex:none;min-width:48px;min-height:48px;margin-inline-start:auto;padding:8px 18px;border:2px solid currentColor;border-radius:12px;background:none;color:inherit;font:inherit;font-weight:600;cursor:pointer}
  button:focus-visible{outline:3px solid currentColor;outline-offset:3px}
  .said{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  @media (prefers-reduced-motion:no-preference){li{animation:come .25s ease-out}@keyframes come{from{opacity:0}}}`;
let box = null, list = null, said = null, clock = 0, last = 0, over = false, before = null, nr = 0;
const rows = [], waiting = [];
const el = (n, o = {}, ...inside) => { const e = Object.assign(document.createElement(n), o); e.append(...inside); return e; };

function build() {
  box = document.createElement("windowlit-message-popup"); box.open = true;   // the screensaver waits for whatever is called a popup and is open
  box.setAttribute("popover", "manual"); const sr = box.attachShadow({ mode: "open" });
  list = el("ul"); said = el("div", { className: "said" }); said.setAttribute("role", "log"); said.setAttribute("aria-live", "polite"); sr.append(el("style", { textContent: CSS }), list, said); keepNames(homeNow(), sr);
  for (const n of ["click", "pointerdown", "pointerup"]) box.addEventListener(n, (e) => e.stopPropagation());   // not for the page or the dialog it lies in
  box.addEventListener("keydown", (e) => { const r = rows.find((x) => x.button === sr.activeElement); if (e.key !== "Escape" || !r) return; e.preventDefault(); e.stopPropagation(); close(r); });
  box.addEventListener("pointerenter", (e) => { over = e.pointerType === "mouse"; }); box.addEventListener("pointerleave", () => { over = false; });
  box.addEventListener("focusin", (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) before = e.relatedTarget; });
}
/** The dialog that is on top, if one is open over the page: where the focus is, else the last one. */
function top() {
  const modal = (e) => { if (tag(e) !== "dialog" || !e.open) return false; try { return e.matches(":modal"); } catch (x) { return true; } };
  for (let n = focused(); n; n = n.parentNode || n.host) if (n.nodeType === 1 && modal(n)) return n;
  let found = null; each(document, (e) => { if (modal(e)) found = e; }); return found;
}
function place() {
  const to = top() || document.body; if (box.parentNode === to && box.isConnected) return;
  const had = rows.find((r) => r.button === box.shadowRoot.activeElement); to.append(box); try { box.showPopover?.(); } catch (e) { /* it lies above the page without it */ }
  had?.button.focus({ preventScroll: true });
}
const words = (r) => (r.title + " " + r.message).trim().split(/\s+/).length;
function tell(m) {
  const h = home(), r = { nr: ++nr, title: m.title || "", message: String(m.message), left: 0 }; if (m.duration) r.left = Math.max(LEAST_MS, m.duration * 1000, 5e3 + words(r) * WORD_MS);
  if (!box) build(); box.setAttribute("lang", lang(h));
  const same = rows.find((x) => x.title === r.title && x.message === r.message); if (same) drop(same);   // said again: one row, and the time begins again
  r.button = el("button", { type: "button", textContent: t(h, "Close") }); r.button.setAttribute("aria-label", `${t(h, "Close")}: ${r.title || r.message.slice(0, 60)}`); r.button.addEventListener("click", () => close(r));
  r.li = el("li", {}, el("div", {}, ...(r.title ? [el("h2", { textContent: r.title })] : []), el("p", { textContent: r.message })), r.button);
  rows.unshift(r); list.prepend(r.li); while (rows.length > KEPT) drop(rows.at(-1));
  place(); say([r.title, r.message].filter(Boolean).join(". "));
}
/** Read aloud by a screen reader, once. The region has to be there before its text, and a hidden page is not read. */
function say(text) { if (!box) build(); waiting.push(text); place(); if (!clock) { last = Date.now(); clock = setInterval(tick, TICK_MS); } }
function tick() {
  const went = Date.now() - last; last = Date.now(); place(); if (document.hidden) return;   // nobody sees it: the time stands still
  for (const text of waiting.splice(0)) { const p = el("p", { textContent: text }); p.till = last + SAID_MS; said.append(p); }
  for (const p of [...said.childNodes]) if (p.till <= last) p.remove();
  if (!over && !box.shadowRoot.activeElement) for (const r of [...rows]) if (r.left && (r.left -= went) <= 0) drop(r);   // somebody is at it: it waits
  if (!rows.length) { box.open = false; if (!said.childNodes.length) end(); } else box.open = true;
}
function drop(r) { rows.splice(rows.indexOf(r), 1); r.li.remove(); }
function close(r) {
  const i = rows.indexOf(r); if (i < 0) return; const had = box.shadowRoot.activeElement === r.button; drop(r);
  const next = rows[Math.min(i, rows.length - 1)]; if (next) { if (had) next.button.focus({ preventScroll: true }); return; }
  end(); if (had && before?.isConnected) before.focus?.({ preventScroll: true }); before = null;
}
function end() { clearInterval(clock); clock = 0; over = false; waiting.length = 0; box.remove(); box = list = said = null; }
