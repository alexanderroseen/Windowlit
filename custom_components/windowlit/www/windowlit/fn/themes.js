// The colour themes of Windowlit, in one place: thirteen colours for each, in dark, in light or in both. Every card takes its colours from here.
// lit is only a lamp that is on or something worth seeing, alert has to be done, ok is fine, main is what is chosen or can be pressed. Contrast is tested in themes.test.mjs.
import { follow } from "./ha-storage.js";

const KEYS = "bg card inset chosen line edge text dim main main-text lit alert ok".split(" ");
const row = (s) => Object.fromEntries(s.split(" ").map((c, i) => [KEYS[i], "#" + c]));
export const THEMES = {
  graphite: { name: "Graphite", dark: row("121212 1c1c1e 26262a 3a3a3f 2f2f33 7c7c82 ecebe8 a8a6a1 e9e6df 151515 f5b545 ff8a75 7ccf93"), light: row("eae9e6 ffffff f0efec d9d7d2 dddbd6 74726d 1c1c1e 5a5853 232325 ffffff 9a5b00 b3361a 1e6e3c") },
  focus: { name: "Focus", dark: row("060707 131515 1f2222 234a3d 292d2c 7d8784 eef3f1 a7b0ad 86ecc8 06231a f7bd5c ff8d7a 86e0a6") },
  neon: { name: "Neon", dark: row("06060e 0f0f1c 191a2e 143d52 24264a 7f7ac0 f2f1ff b0aedb 56e1ff 04141b ffbe55 ff7391 5eeeb0") },
  birch: { name: "Birch", dark: row("0d1413 172120 202c2a 2b4641 2a3836 77908b e8f0ee a5b5b1 a9d8cf 0a211d f5b545 ff8f7c 84d3a0"), light: row("e8edec ffffff f0f4f3 cfdedb d9e1df 667472 15201e 4d5c59 1d4f48 ffffff 8f5200 ad2d1b 1a6641") },
  terracotta: { name: "Terracotta", dark: row("20130f 33201a 422b23 7a3d2b 4b3229 ab8674 fbeee4 d9bfb0 f3d5c3 2b150d ffc04f ff9b88 97d3a0"), light: row("f3e7de fffaf6 f7ece4 ecd0c0 e6d3c6 8a6656 2b150d 6a4a3c 7a3324 ffffff 8a4e00 ad2719 1f6539") },
  sketch: { name: "Sketch", dark: row("0f2438 16304a 1d3a57 2c5378 2a4a68 84a7c7 eef5fc b3c9de a5dcff 08182a ffd064 ffa598 8fe0ac"), light: row("ece5d6 fbf7ec f3eddd e3d8bd ddd3bc 7a6f58 26241f 5a5448 2b3f63 ffffff 804b00 a32a16 1b5f36") },
};
/** The looks the house in 3D has of its own: fn/scene-look.js. Sketch has two, on paper and on blue. */
export const SCENE_LOOKS = ["focus", "neon", "sketch", "sketch-dark"];
/** Which of them a card shows, "" for none. el: a card that wears a theme. */
export function sceneLookOf(el) { const look = el.getAttribute?.("data-look") || "", dark = (el.getAttribute?.("data-tema") || "isDark") !== "bright"; return look === "sketch" && dark ? "sketch-dark" : SCENE_LOOKS.includes(look) ? look : ""; }
export const DEFAULT = "graphite", LOOK_KEY = "sg_look";
const good = (v) => (typeof v === "string" && Object.hasOwn(THEMES, v) ? v : "");

/** The mode a theme is shown in: the wanted one, or the only one it has. */
export const modeOf = (look, mode) => { const t = THEMES[good(look) || DEFAULT]; return t[mode] ? mode : t.dark ? "dark" : "light"; };

// ---- which theme: written in the card, else chosen on this screen, else for the whole home ----
let home = "", screen = null, from = null, stop = null; const wearers = new Set();
const own = () => { if (screen === null) { try { screen = good(localStorage.getItem(LOOK_KEY)); } catch { screen = ""; } } return screen; };
export const lookFor = (config) => good(config?.look) || own() || home || DEFAULT;
/** What the settings of a card offer: "" is as the screen and the home have it. */
export const LOOKS = [["", "As the rest of the home"], ...Object.entries(THEMES).map(([id, t]) => [id, t.name])];
export const chosen = () => ({ screen: own(), home: home || DEFAULT });
const tell = () => { for (const r of wearers) { const el = r.deref(); if (el) el._lookChanged?.(); else wearers.delete(r); } };
/** The choice for this screen; "" follows the home. False when this browser cannot save it: then it lasts as long as the page. */
export function setScreen(v) { screen = good(v); let kept = true; try { if (screen) localStorage.setItem(LOOK_KEY, screen); else localStorage.removeItem(LOOK_KEY); } catch { kept = false; } tell(); return kept; }
/** Measures on the house in Sketch, chosen for each screen. Shown until somebody turns them off. */
const MEASURE_KEY = "sg_look_measures"; let measured = null;
export const measuresOn = () => { if (measured === null) { try { measured = localStorage.getItem(MEASURE_KEY) !== "off"; } catch { measured = true; } } return measured; };
export function setMeasures(on) { measured = !!on; let kept = true; try { if (measured) localStorage.removeItem(MEASURE_KEY); else localStorage.setItem(MEASURE_KEY, "off"); } catch { kept = false; } tell(); return kept; }
export function setHome(v) { home = good(v); tell(); }
function listen(hass) {
  const c = hass?.connection; if (!c?.subscribeMessage || c === from) return; from = c; stop?.();
  stop = follow(hass, LOOK_KEY, (v) => { const next = good(v?.look); if (next !== home) { home = next; tell(); } });
}
/** Puts the theme on a card and gives the mode to show it in ("dark" or "light"). The card is asked to draw again (_lookChanged) when somebody chooses another one. */
export function wear(el, hass, config, mode) {
  listen(hass); if (!el._wearsLook) { el._wearsLook = true; wearers.add(new WeakRef(el)); }
  const look = lookFor(config); if (el.getAttribute("data-look") !== look) el.setAttribute("data-look", look); return modeOf(look, mode);
}

// ---- the colours as style sheets ----
const css = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(";"), added = Object.entries(THEMES).filter(([id]) => id !== DEFAULT);
export const dashVars = (c) => css(Object.fromEntries(KEYS.map((k) => [`--d-${k}`, c[k]])));
/** For the dashboard: --d-*. */
export const DASH_THEMES = `:host{${dashVars(THEMES[DEFAULT].dark)};color-scheme:dark}:host([data-theme=light]){${dashVars(THEMES[DEFAULT].light)};color-scheme:light}`
  + added.map(([id, t]) => ["dark", "light"].filter((m) => t[m]).map((m) => `:host([data-look=${id}][data-theme=${m}]){${dashVars(t[m])}}`).join("")).join("");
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
export const CARD_THEMES = added.map(([id, t]) => [["dark", "isDark"], ["light", "bright"]].filter(([m]) => t[m]).map(([m, attr]) => `:host([data-design="2"][data-look=${id}][data-tema=${attr}]){${cardVars(t[m], m, t.dark)}}`).join("\n  ")).join("\n  ");

// ---- the cards that take their colours from Home Assistant: the plant map and the Zigbee map ----
/** Graphite leaves them in the colours of Home Assistant, as before. Another theme gives them a ground of their own, for the page around them may have another colour. */
export function wearHome(el, hass, config) {
  const v = String(config?.theme || "").toLowerCase(), light = /^(light|bright)$/.test(v) || (!/^(dark|isdark)$/.test(v) && hass?.themes?.darkMode === false);
  const m = wear(el, hass, config, light ? "light" : "dark"); if (el.getAttribute("data-mode") !== m) el.setAttribute("data-mode", m); return m;
}
export const HOME_THEMES = added.map(([id, t]) => ["dark", "light"].filter((m) => t[m]).map((m) => { const c = t[m];
  return `:host([data-look=${id}][data-mode=${m}]){${css({ "--primary-text-color": c.text, "--secondary-text-color": c.dim, "--card-background-color": c.card, "--primary-background-color": c.bg, "--divider-color": c.line, "--error-color": c.alert, "--kant": c.edge, "--gron": c.main, "--gron-text": c["main-text"], "--fk": c.main, "--paper": c.card, "--ink": c.text })};background:${c.bg};border-radius:20px;color-scheme:${m}}`; }).join("")).join("");
