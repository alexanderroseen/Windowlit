// The colour themes of Windowlit, in one place: thirteen colours for each, in dark, in light or in both. Every card takes its colours from here.
// lit is only a lamp that is on or something worth seeing, alert has to be done, ok is fine, main is what is chosen or can be pressed. Contrast is tested in themes.test.mjs.
import { follow } from "./ha-storage.js";
import { midnight } from "./night-hours.js";
import { ownColour } from "./own-colour.js";

const KEYS = "bg card inset chosen line edge text dim main main-text lit alert ok".split(" ");
const row = (s) => Object.fromEntries(s.split(" ").map((c, i) => [KEYS[i], "#" + c]));
const FOCUS = row("060707 131515 1f2222 234a3d 292d2c 7d8784 eef3f1 a7b0ad 86ecc8 06231a f7bd5c ff8d7a a8d86c");   // both show a home without a chosen room in the same way
/** The theme made from a colour somebody has chosen, and the colour it has until then. */
export const OWN = "own", OWN_START = "#3f86c6";
const rowsOf = (colour) => { const { dark, light } = ownColour(colour); return { dark, light }; };
export const THEMES = {
  graphite: { name: "Graphite", dark: row("121212 1c1c1e 26262a 3a3a3f 2f2f33 7c7c82 ecebe8 a8a6a1 e9e6df 151515 f5b545 ff8a75 7ccf93"), light: row("eae9e6 ffffff f0efec d9d7d2 dddbd6 74726d 1c1c1e 5a5853 232325 ffffff 9a5b00 b3361a 1e6e3c") },
  focus: { name: "Focus", dark: FOCUS },
  "focus-green": { name: "Focus green", dark: FOCUS },
  neon: { name: "Neon", dark: row("06060e 0f0f1c 191a2e 143d52 24264a 7f7ac0 f2f1ff b0aedb 56e1ff 04141b ffbe55 ff7391 5eeeb0") },
  birch: { name: "Birch", dark: row("0d1413 172120 202c2a 2b4641 2a3836 77908b e8f0ee a5b5b1 a9d8cf 0a211d f5b545 ff8f7c 84d3a0"), light: row("e8edec ffffff f0f4f3 cfdedb d9e1df 667472 15201e 4d5c59 1d4f48 ffffff 8f5200 ad2d1b 1a6641") },
  terracotta: { name: "Terracotta", dark: row("20130f 33201a 422b23 7a3d2b 4b3229 ab8674 fbeee4 d9bfb0 f3d5c3 2b150d ffc04f ff9b88 97d3a0"), light: row("f3e7de fffaf6 f7ece4 ecd0c0 e6d3c6 8a6656 2b150d 6a4a3c 7a3324 ffffff 8a4e00 ad2719 1f6539") },
  sketch: { name: "Sketch", dark: row("0f2438 16304a 1d3a57 2c5378 2a4a68 84a7c7 eef5fc b3c9de a5dcff 08182a ffd064 ffa598 8fe0ac"), light: row("ece5d6 fbf7ec f3eddd e3d8bd ddd3bc 7a6f58 26241f 5a5448 2b3f63 ffffff 804b00 a32a16 1b5f36") },
  aurora: { name: "Aurora", dark: row("050b14 0d1826 142338 34305c 22364a 7890a8 eaf4f8 a6b9c9 c9b8ff 160c33 f7bd5c ff8d7a 7fe3a4") },
  gold: { name: "Gold thread", dark: row("080706 131110 1d1a16 3b3d3e 2e281e 8f7d56 f6eeda b9ac8e c6dbe4 0c1a20 ffd27a ff8d78 8fd3a0") },
  watercolour: { name: "Watercolour", light: row("f6f1e6 fffdf7 f2ecdf d5dfe6 e0d8c8 75705f 24262b 565860 27506e ffffff 8a4b00 a52a1b 1f5f3a") },
  cardmodel: { name: "Architect model", dark: row("15161a 1f2126 2a2c32 44474f 34373e 8b8e97 f3f1ec b3b2ae d3dff2 17181b f5b545 ff8a75 7ccf93") },
  glass: { name: "Glass", dark: row("0a0a0b 161617 212123 3a3a3f 2c2c30 919197 ecebe8 b4b2ad e9e6df 151515 f5b545 ff8a75 7ccf93") },
  cartoon: { name: "Cartoon", dark: row("0f1730 18224a 222f60 2f4a8c 2b386b 8794cf f4f6ff b9c3e8 9fc2ff 0c1a3a ffc93c ff9088 84dba0"), light: row("d9eefb ffffff eef6fc cfe0ff c4d9e6 4a6273 17202a 47535f 1f4fa8 ffffff 8a4b00 b3261e 17653a") },
  bridge: { name: "Bridge", dark: row("0a0710 17111f 231a2f 3f3560 33283f 9585b5 fff3da c9b9cf a9c8ff 0d1530 ffc04f ff8a80 8fdca0") },
  [OWN]: { name: "Own colour", ...rowsOf(OWN_START) },
};
/** The looks the house in 3D has of its own: fn/scene-look.js. Sketch, Terracotta and Birch have two, a light one and a dark one. */
export const SCENE_LOOKS = ["focus", "focus-green", "neon", "sketch", "sketch-dark", "aurora", "gold", "watercolour", "cardmodel", "terracotta", "terracotta-dark", "birch", "birch-dark", "glass", "cartoon", "cartoon-dark", "bridge"];
/** The look whose pictures of the home it uses: they show no chosen room, so Focus green has those of Focus. */
export const pictureOf = (look) => (look === "focus-green" ? "focus" : look);
export const PICTURE_LOOKS = SCENE_LOOKS.filter((l) => pictureOf(l) === l);
/** The pictures that these themes are shown with, light and dark: themes as they are named in THEMES. */
export const picturesOf = (themes) => PICTURE_LOOKS.filter((l) => themes.some((t) => t && [t, `${t}-dark`].some((x) => SCENE_LOOKS.includes(x) && pictureOf(x) === l)));
/** The themes that the home has chosen, for the day and for the evening. v: what is saved under LOOK_KEY. */
export const homeThemes = (v) => [good(v?.look), good(v?.evening?.look)].filter(Boolean);
/** Which of them a card shows, "" for none. el: a card that wears a theme. */
export const sceneLookOf = (el) => sceneName(el.getAttribute?.("data-look") || "", (el.getAttribute?.("data-tema") || "isDark") !== "bright");
const sceneName = (look, dark) => (dark && SCENE_LOOKS.includes(`${look}-dark`) ? `${look}-dark` : SCENE_LOOKS.includes(look) ? look : ""), days = new WeakMap();   // card -> the look of the day, while it shows another one
/** The looks its saved pictures may have, the best first: a theme for the evening that has no pictures yet is shown with those of the day. */
export function pictureLooks(el) { const now = sceneLookOf(el); return now ? [now, days.get(el)].filter(Boolean).map(pictureOf) : []; }
export const DEFAULT = "graphite", LOOK_KEY = "sg_look";
const good = (v) => (typeof v === "string" && Object.hasOwn(THEMES, v) ? v : "");
/** A colour as it can be used, "#rrggbb", or "". */
export const colourOf = (v) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : "");

/** What is said about a theme that is only dark or only light. */
export const onlyMode = (t) => (t.dark && t.light ? "" : t.dark ? "Always dark" : "Always light");
/** The mode a theme is shown in: the wanted one, or the only one it has. */
export const modeOf = (look, mode) => { const t = THEMES[good(look) || DEFAULT]; return t[mode] ? mode : t.dark ? "dark" : "light"; };

// ---- which theme: shown by an automation, else written in the card, else chosen on this screen, else for the whole home ----
// A choice is a theme, perhaps another one for the evening: { look, when: "sun" or "clock", from, to }, and the colour of Own colour. Both choices keep the theme where a screen with an older version reads it.
const EVENING_KEY = "sg_look_evening", COLOUR_KEY = "sg_look_colour", DAY = 864e5, LOOK_MS = 15e3;
const NOTHING = { look: "", evening: null, colour: "" }, clock = (v, std) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : std);
let home = NOTHING, screen = null, from = null, stop = null, shown = null, last = null; const wearers = new Set();   // shown: { look, until }, from an automation
/** An evening as it can be used, or null. The times are used with "sun" too, when the sun neither sets nor rises. */
export const eveningOf = (v) => (good(v?.look) ? { look: v.look, when: v.when === "clock" ? "clock" : "sun", from: clock(v.from, "21:00"), to: clock(v.to, "07:00") } : null);
export const sameEvening = (a, b) => JSON.stringify(eveningOf(a)) === JSON.stringify(eveningOf(b));
/** What is chosen on this screen. evening: null is none, undefined is nothing said. */
const own = () => {
  if (!screen) { screen = { look: "", evening: undefined, colour: "" }; try { screen.look = good(localStorage.getItem(LOOK_KEY)); screen.colour = colourOf(localStorage.getItem(COLOUR_KEY)); const e = localStorage.getItem(EVENING_KEY); if (e) screen.evening = e === "no" ? null : eveningOf(JSON.parse(e)) || undefined; } catch { /* nothing is chosen here */ } }
  return screen;
};
/** The choice that holds here, whatever the hour. A screen with a theme of its own and nothing said about the evening keeps that theme all day. */
const plan = () => { const s = own(); return { look: s.look || home.look || DEFAULT, evening: s.evening !== undefined ? s.evening : s.look ? null : home.evening }; };

/** Is Own colour a part of this choice? */
export const usesOwn = (p) => p?.look === OWN || p?.evening?.look === OWN;
/** The colour that holds here: that of the screen where it has chosen Own colour itself, else that of the home. */
const colourNow = () => { const s = own(); return (usesOwn(s) && s.colour) || home.colour || OWN_START; };

/** Home Assistant as it is now: a card may show an earlier hour, or only what it needs itself. */
export const homeNow = () => globalThis.document?.querySelector?.("home-assistant")?.hass || last;
/** Where the sun is: "up", "down", "always up" or "always down" when it does neither for a day, "" when Home Assistant does not say.
    By the next times and not by the state: a screen that has slept, or lost its contact, has an old state and goes on from there. */
export function sunAt(h = homeNow(), now = Date.now()) {
  const s = h?.states?.["sun.sun"], set = Date.parse(s?.attributes?.next_setting), rise = Date.parse(s?.attributes?.next_rising);
  if (!s || Number.isNaN(set + rise)) return s?.state === "above_horizon" ? "up" : s?.state === "below_horizon" ? "down" : "";
  const up = set < rise, first = Math.min(set, rise), then = Math.max(set, rise); if (first - now > DAY) return up ? "always up" : "always down";
  const t = now < first ? now : first + ((now - first) % DAY); return up !== (t >= first && t < then) ? "up" : "down";
}
/** Is it evening? The clock is that of the home, wherever the screen is and whatever its profile says. By the two moments and not by the hour, which a clock change can give twice. */
export function isEvening(e, h = homeNow(), now = Date.now()) {
  if (!e) return false; const sun = e.when === "sun" ? sunAt(h, now) : ""; if (sun === "up" || sun === "down") return sun === "down";
  const z = h?.config?.time_zone || "", at = (day, s) => midnight(now, day, z, ...s.split(":").map(Number)), over = e.to < e.from ? 1 : 0;
  return [-1, 0].some((d) => at(d, e.from) <= now && now < at(d + over, e.to));
}
const byHour = () => { const p = plan(); return isEvening(p.evening) ? p.evening.look : p.look; };
/** The theme an automation shows here now, or "". It goes before everything else, also a theme written in a card, and is kept nowhere. */
export const shownNow = () => { if (shown && Date.now() >= shown.until) shown = null; return shown ? shown.look : ""; };
/** "" goes back to what is chosen. seconds: left out, it lasts until somebody chooses here, the next one comes or the page is loaded again. */
export function showTheme(v, seconds) { shown = good(v) ? { look: v, until: seconds ? Date.now() + seconds * 1000 : Infinity } : null; tell(); }
export const lookFor = (config) => shownNow() || good(config?.look) || byHour();
/** The theme of the day: what the choice of colours shows, also in the evening. */
export const dayFor = (config) => good(config?.look) || plan().look;
/** What the settings of a card offer: "" is as the screen and the home have it. */
export const LOOKS = [["", "As the rest of the home"], ...Object.entries(THEMES).map(([id, t]) => [id, t.name])];
export const chosen = () => ({ screen: own().look, screenEvening: own().evening, home: home.look || DEFAULT, homeEvening: home.evening, evening: plan().evening, colour: colourNow(), homeColour: home.colour || OWN_START, screenColour: usesOwn(own()) ? own().colour : "" });
const phase = () => shownNow() + "|" + byHour(); let seen = "", timer = 0;
const tell = () => { seen = phase(); watch(); paintOwn(); for (const r of wearers) { const el = r.deref(); if (el) el._lookChanged?.(); else wearers.delete(r); } };
const hidden = () => globalThis.document?.hidden === true, look = () => { if (!hidden() && phase() !== seen) tell(); };
/** The clock goes only where a theme can change by itself. A screen that wakes up is looked at when it is seen again, and else at the next tick. */
function watch() {
  const wanted = !!(shown || plan().evening); if (wanted === !!timer) return;
  if (wanted) { seen = phase(); timer = setInterval(look, LOOK_MS); timer?.unref?.(); } else { clearInterval(timer); timer = 0; }
  globalThis.document?.[wanted ? "addEventListener" : "removeEventListener"]?.("visibilitychange", look);
}
/** The choice for this screen; "" follows the home. evening: null for none, left out nothing is said about it. False when this browser cannot save it: then it lasts as long as the page.
    Somebody who chooses is not left with what an automation shows. */
export function setScreen(v, evening, colour) {
  const was = own(); screen = { look: good(v), evening: evening === undefined ? undefined : eveningOf(evening), colour: colourOf(colour) }; if (was.look !== screen.look || was.colour !== screen.colour || was.evening === undefined !== (screen.evening === undefined) || !sameEvening(was.evening, screen.evening)) shown = null;
  let kept = true;
  try { if (screen.look) localStorage.setItem(LOOK_KEY, screen.look); else localStorage.removeItem(LOOK_KEY); if (screen.colour) localStorage.setItem(COLOUR_KEY, screen.colour); else localStorage.removeItem(COLOUR_KEY); if (screen.evening === undefined) localStorage.removeItem(EVENING_KEY); else localStorage.setItem(EVENING_KEY, screen.evening ? JSON.stringify(screen.evening) : "no"); } catch { kept = false; }
  tell(); return kept;
}
/** Measures on the house in Sketch, chosen for each screen. Shown until somebody turns them off. */
const MEASURE_KEY = "sg_look_measures"; let measured = null;
export const measuresOn = () => { if (measured === null) { try { measured = localStorage.getItem(MEASURE_KEY) !== "off"; } catch { measured = true; } } return measured; };
export function setMeasures(on) { measured = !!on; let kept = true; try { if (measured) localStorage.removeItem(MEASURE_KEY); else localStorage.setItem(MEASURE_KEY, "off"); } catch { kept = false; } tell(); return kept; }
export function setHome(v, evening, colour) { home = { look: good(v), evening: eveningOf(evening), colour: colourOf(colour) }; tell(); }
/** Light or dark on this screen, chosen in the settings of the 3D card or of the dashboard. "auto" follows Home Assistant. A card with a theme: of its own keeps it. */
export const MODES = [["auto", "Auto (follows Home Assistant)"], ["bright", "Light"], ["isDark", "Dark"]];
const MODE_KEY = "sg_hus_tema"; let unkept = "";   // what this browser could not save lasts as long as the page
export function screenMode() { let v = unkept; if (!v) try { v = localStorage.getItem(MODE_KEY); } catch { /* as Home Assistant has it */ } return v === "bright" || v === "ljust" ? "bright" : v === "isDark" || v === "morkt" ? "isDark" : "auto"; }
export function setMode(v) { v = v === "bright" || v === "isDark" ? v : "auto"; unkept = ""; try { if (v === "auto") localStorage.removeItem(MODE_KEY); else localStorage.setItem(MODE_KEY, v); } catch { unkept = v; } tell(); return !unkept; }
export const modeLocked = (config) => /^(light|bright|ljust|dark|isdark|morkt)$/i.test(config?.theme || "");
function listen(hass) {
  if (hass?.states) last = hass.liveHome || hass; const c = hass?.connection; if (!c?.subscribeMessage || c === from) return; from = c; stop?.();
  stop = follow(hass, LOOK_KEY, (v) => { if (good(v?.look) !== home.look || !sameEvening(v?.evening, home.evening) || colourOf(v?.colour) !== home.colour) setHome(v?.look, v?.evening, v?.colour); });
}
/** Puts the theme on a card and gives the mode to show it in ("dark" or "light"). The card is asked to draw again (_lookChanged) when somebody chooses another one. */
export function wear(el, hass, config, mode) {
  listen(hass); hear(el); watch();
  const own = modeLocked(config) || el._themeForce ? "auto" : screenMode(); if (own !== "auto") mode = own === "bright" ? "light" : "dark";
  const look = lookFor(config), day = dayFor(config); if (day === look) days.delete(el); else days.set(el, sceneName(day, modeOf(day, mode) === "dark"));
  if (el.getAttribute("data-look") !== look) el.setAttribute("data-look", look);
  if (look === OWN) wearOwn(el); else if (el._own) { el._own = ""; el.removeAttribute("data-own"); }
  if (look === "glass" || el._glass) import("./glass-backdrop.js").then((m) => m.sync(el)).catch(() => {});   // without the file there is nothing behind the glass
  return modeOf(look, mode);
}
/** el._lookChanged is called when another theme is shown or chosen. */
export function hear(el) { if (!el._wearsLook) { el._wearsLook = true; wearers.add(new WeakRef(el)); } }

// ---- the colours as style sheets ----
const css = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(";"), added = Object.entries(THEMES).filter(([id]) => id !== DEFAULT);
export const dashVars = (c) => css(Object.fromEntries(KEYS.map((k) => [`--d-${k}`, c[k]])));
const dashRules = (id, t) => ["dark", "light"].filter((m) => t[m]).map((m) => `:host([data-look=${id}][data-theme=${m}]){${dashVars(t[m])}}`).join("");
/** For the dashboard: --d-*. */
export const DASH_THEMES = `:host{${dashVars(THEMES[DEFAULT].dark)};color-scheme:dark}:host([data-theme=light]){${dashVars(THEMES[DEFAULT].light)};color-scheme:light}`
  + added.map(([id, t]) => dashRules(id, t)).join("");
/** A card in Glass with something behind it: the colour of the card, and how much of it (tests/glass-backdrop.test.mjs). */
export const SMOKE = 0.6, SMOKED = THEMES.glass.dark.card + Math.round(255 * SMOKE).toString(16);
/** What the cards of the dashboard look like in three themes. Bridge: a coloured field along the side and a large round corner, as on the panels of a ship; how the home is blue, music and numbers apricot, people pink. The words say the same, the colours only help to find it.
    Cartoon: an ink line round every card. Glass: calm and black, and only when a photo or the camera is chosen (glass-backdrop.js) the cards are smoked glass, so that it is seen through them. A dialog lies over other text and is never seen through. */
export const DASH_SHAPES = `:host([data-look=bridge]) :is(.card,.house){border-radius:30px 8px 8px 30px;border:0;border-inline-start:14px solid var(--d-main)}:host([data-look=bridge]) :is(.play,.tile,.agenda .card){border-inline-start-color:#f2c38b}:host([data-look=bridge]) :is(.pers,.visit .card){border-inline-start-color:#e6a3c8}
  :host([data-look=bridge]) nav{border-top:10px solid #e6a3c8;border-image:linear-gradient(90deg,#f2c38b 0 22%,var(--d-bg) 22% 22.6%,var(--d-main) 22.6% 64%,var(--d-bg) 64% 64.6%,#e6a3c8 64.6%) 1}
  :host([data-look=glass][data-glass]) :is(.card,.house):not(dialog,dialog *){background-color:${SMOKED}}
  :host([data-look=cartoon]) :is(.card,.house){border:2.5px solid var(--d-text);box-shadow:3px 3px 0 var(--d-text)}:host([data-look=cartoon][data-theme=dark]) :is(.card,.house){border-color:var(--d-edge);box-shadow:3px 3px 0 #0006}`;
/** The same colours under the names of the 3D card and the quick card. What is not here (shadows, the colours of danger) belongs to the mode.
    pic: the dark colours of the theme. What lies on a picture of the home is dark in every theme and mode, so what is chosen there has to be seen on dark. */
export function cardVars(c, mode, pic = c) {
  const a = (x, n) => x + n, v = { bakgrund: c.bg, yta: a(c.card, "eb"), "yta-panel": c.card, "yta-rad": c.inset, kontroll: c.inset, "yta-0": c.bg, "yta-1": c.card, "yta-2": c.card, "yta-3": c.inset,
    text: c.text, "text-2": c.text, "text-3": c.dim, "text-gra": c.dim, kant: c.edge, "kant-yta": c.edge, "kant-svag": c.line, linje: c.line, harlinje: c.line, "yta-svag": c.inset,
    aktiv: c.main, "aktiv-text": c["main-text"], handling: c.main, "handling-text": c["main-text"], fokus: c.main, "fokus-inre": c["main-text"], varning: c.alert, fara: c.alert, ok: c.ok, "ljus-text": c.lit, "p-ben": pic.main, "p-ben-ink": pic["main-text"],
    ...(mode === "dark" ? { rityta: c.bg } : {}) };
  return css(Object.fromEntries(Object.entries(v).map(([k, x]) => ["--sg-" + k, x])));
}
/** Dimmed for the night a screen keeps its amber light, whatever the theme. */
/** Bridge in the 3D card: the bands of the dashboard over its tabs, and a field before each heading. */
const CARD_SHAPES = `
  :host([data-look=bridge]) .sglr{border-top:8px solid #e6a3c8;border-image:linear-gradient(90deg,#f2c38b 0 22%,var(--sg-bakgrund) 22% 22.6%,var(--sg-aktiv) 22.6% 64%,var(--sg-bakgrund) 64% 64.6%,#e6a3c8 64.6%) 1}
  :host([data-look=bridge]) .sg-avsnitt>h3::before{content:"";display:inline-block;width:20px;height:.75em;margin-inline-end:8px;border-radius:.4em 0 0 .4em;background:var(--sg-aktiv)}:host([data-look=bridge]) .sg-avsnitt:nth-of-type(3n+2)>h3::before{background:#f2c38b}:host([data-look=bridge]) .sg-avsnitt:nth-of-type(3n+3)>h3::before{background:#e6a3c8}`;
/** The dark colours for what lies on a picture. A colour of one's own can be too deep to be read there: then it is that of Graphite. */
const light = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((a, x, i) => a + x * [0.2126, 0.7152, 0.0722][i], 0);
const onPicture = (id, t) => (id === OWN && (light(t.dark.main) + 0.05) / (light("#121212") + 0.05) < 4.5 ? THEMES[DEFAULT].dark : t.dark);
const cardRules = (id, t) => [["dark", "isDark"], ["light", "bright"]].filter(([m]) => t[m]).map(([m, attr]) => `:host([data-design="2"][data-look=${id}][data-tema=${attr}]){${cardVars(t[m], m, onPicture(id, t))}}`).join("\n  ");
export const CARD_THEMES = added.map(([id, t]) => cardRules(id, t)).join("\n  ") + CARD_SHAPES;

// ---- the cards that take their colours from Home Assistant: the plant map and the Zigbee map ----
/** Graphite leaves them in the colours of Home Assistant, as before. Another theme gives them a ground of their own, for the page around them may have another colour. */
export function wearHome(el, hass, config) {
  const v = String(config?.theme || "").toLowerCase(), light = /^(light|bright)$/.test(v) || (!/^(dark|isdark)$/.test(v) && hass?.themes?.darkMode === false);
  const m = wear(el, hass, config, light ? "light" : "dark"); if (el.getAttribute("data-mode") !== m) el.setAttribute("data-mode", m); return m;
}
const homeRules = (id, t) => ["dark", "light"].filter((m) => t[m]).map((m) => { const c = t[m];
  return `:host([data-look=${id}][data-mode=${m}]){${css({ "--primary-text-color": c.text, "--secondary-text-color": c.dim, "--card-background-color": c.card, "--primary-background-color": c.bg, "--divider-color": c.line, "--error-color": c.alert, "--kant": c.edge, "--gron": c.main, "--gron-text": c["main-text"], "--fk": c.main, "--paper": c.card, "--ink": c.text })};background:${c.bg};border-radius:20px;color-scheme:${m}}`; }).join("");
export const HOME_THEMES = added.map(([id, t]) => homeRules(id, t)).join("");

// ---- Own colour: the same rules once more for the colour that holds here, in one sheet that every card shares ----
let painted = OWN_START, sheet = null;
const ownRules = () => { const t = THEMES[OWN]; return dashRules(OWN, t) + cardRules(OWN, t) + homeRules(OWN, t); };
function paintOwn() { const c = colourNow(); if (c === painted) return; painted = c; Object.assign(THEMES[OWN], rowsOf(c)); sheet?.replaceSync(ownRules()); }
/** The colour is told in data-own too, for what is drawn on a canvas. A browser without shared sheets gets one in each card, put back when the card has been built anew. */
function wearOwn(el) {
  paintOwn(); const root = el.shadowRoot; if (root) {
    try { if (!sheet) { const s = new globalThis.CSSStyleSheet(); s.replaceSync(ownRules()); sheet = s; } if (!root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]; }
    catch { const s = el._ownSheet ||= document.createElement("style"); if (s.dataset.colour !== painted) { s.dataset.colour = painted; s.textContent = ownRules(); } if (s.parentNode !== root) root.append(s); }
  }
  if (el._own !== painted) { el._own = painted; el.setAttribute("data-own", painted); }
}
