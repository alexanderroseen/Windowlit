// Choosing the colour theme: a small picture of each, for the whole home (an administrator) or only for this screen. A part of Settings, Appearance.
import { esc } from "./text.js";
import { say } from "./lang.js";
import { LOOK_KEY, SCENE_LOOKS, THEMES, chosen, lookFor, measuresOn, modeOf, setHome, setMeasures, setScreen } from "./themes.js";

export const THEME_CSS = `
  .temaval{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px;margin:6px 0}
  .temaval label{position:relative;display:grid;gap:4px;min-height:44px;padding:6px;border:2px solid var(--sg-kant-svag);border-radius:var(--sg-r);cursor:pointer;font-size:var(--sg-fs-s);line-height:1.3;color:var(--sg-text)}
  .temaval label:has(:checked){border-color:var(--sg-aktiv);box-shadow:inset 0 0 0 1px var(--sg-aktiv)}
  .temaval label:has(:focus-visible){outline:3px solid var(--sg-fokus);outline-offset:2px}
  .temaval label:has(:disabled){cursor:not-allowed}
  .temaval input{position:absolute;opacity:0;width:100%;height:100%;inset:0;margin:0;cursor:inherit}
  .temaval b{font-weight:600}.temaval label:has(:checked) b::before{content:"✓ "}
  .temaval small{font-size:var(--sg-fs-s);color:var(--sg-text-3)}
  .temabild{display:block;width:100%;height:auto;border-radius:var(--sg-r-data,6px)}
`;
const picture = (c) => `<svg class="temabild" viewBox="0 0 96 54" aria-hidden="true"><rect width="96" height="54" fill="${c.bg}"/><rect x="6" y="6" width="50" height="42" rx="5" fill="${c.card}"/><rect x="11" y="12" width="26" height="4" rx="2" fill="${c.text}"/><rect x="11" y="20" width="34" height="3" rx="1.5" fill="${c.dim}"/><rect x="11" y="31" width="24" height="11" rx="5.5" fill="${c.main}"/><rect x="61" y="6" width="29" height="19" rx="5" fill="${c.inset}"/><circle cx="75.5" cy="15.5" r="5" fill="${c.lit}"/><rect x="61" y="29" width="29" height="19" rx="5" fill="${c.chosen}"/></svg>`;

/** mode: "dark" or "light", as the card is shown now. all: for the whole home. */
export function themeHtml({ look, mode, admin, all, locked, screen, home, measures, low }) {
  const one = ([id, t]) => { const only = !(t.dark && t.light); return `<label><input type="radio" name="tema" value="${id}"${id === look ? " checked" : ""}${locked ? " disabled" : ""}>${picture(t[modeOf(id, mode)])}<b>${esc(say(t.name))}</b><small>${esc(say(!SCENE_LOOKS.includes(id) ? "Only the menus" : low ? "Only the menus here: the picture quality is Low" : "The house and the menus"))}</small>${only ? `<small>${esc(say("Always dark"))}</small>` : ""}</label>`; };
  return `<fieldset><legend>${esc(say("Colours"))}</legend><div class="temaval" role="radiogroup" aria-label="${esc(say("Colours"))}">${Object.entries(THEMES).map(one).join("")}</div>
    ${low && SCENE_LOOKS.includes(look) ? `<p class="fnom">${esc(say("The house keeps its ordinary look, because the picture quality is Low on this screen."))}</p>` : ""}
    ${locked ? `<p class="fnom">${esc(say("The colours are locked in the card settings (YAML)."))}</p>` : admin ? `<label class="fnrad"><input type="checkbox" role="switch" data-tema-alla${all ? " checked" : ""}><span><span class="fnn">${esc(say("For every screen in the home"))}</span></span></label>` : ""}
    ${look === "sketch" ? `<label class="fnrad"><input type="checkbox" role="switch" data-tema-matt${measures ? " checked" : ""}><span><span class="fnn">${esc(say("Measurements on the house, on this screen"))}</span></span></label>` : ""}
    ${!locked && screen && screen !== home ? `<p class="fnom">${esc(say("Only this screen has {a}. The rest of the home has {b}.", { a: say(THEMES[screen].name), b: say(THEMES[home].name) }))}</p><button type="button" data-tema-folj>${esc(say("Use {a} here too", { a: say(THEMES[home].name) }))}</button>` : ""}</fieldset>`;
}

/** setting: k (the card) and status(text). */
export function mount(setting, el) {
  const k = setting.k, admin = !!k.isAdmin?.(), locked = !!THEMES[k._config?.look]; let all = admin && !chosen().screen, turn = 0;
  const draw = (focus) => {
    el.innerHTML = `<style>${THEME_CSS}</style>` + themeHtml({ look: lookFor(k._config), mode: k.getAttribute("data-tema") === "bright" ? "light" : "dark", admin, all, locked, low: k.getAttribute("data-kvalitet") === "low", measures: measuresOn(), ...chosen() });
    if (focus) el.querySelector(focus)?.focus({ preventScroll: true });
  };
  const forHome = async (id) => {
    const mine = ++turn, before = chosen(); setScreen(""); setHome(id); draw(`[value="${id}"]`);
    try { await k._others(LOOK_KEY, (v) => { v.look = id; }); if (mine === turn) setting.status(say("{a} on every screen in the home.", { a: say(THEMES[id].name) })); }
    catch { if (mine !== turn) return; setHome(before.home); setScreen(before.screen); draw(`[value="${lookFor(k._config)}"]`); setting.status(say("Could not save. Try again.")); }
  };
  const forScreen = (id) => { if (id === chosen().home) id = ""; const kept = setScreen(id);   // the same as the home has: then it follows the home
    draw(id ? `[value="${id}"]` : `[value="${lookFor(k._config)}"]`); setting.status(kept ? say("{a} on this screen.", { a: say(THEMES[lookFor(k._config)].name) }) : say("Cannot be saved in this browser.")); };
  el.addEventListener("change", (e) => {
    const t = e.target; e.stopPropagation();
    if (t.matches("[data-tema-matt]")) { const kept = setMeasures(t.checked); setting.status(!kept ? say("Cannot be saved in this browser.") : t.checked ? say("Measurements are shown.") : say("Measurements are hidden.")); }
    else if (t.matches("[data-tema-alla]")) { all = t.checked; const now = lookFor(k._config); if (all) forHome(now); else forScreen(now); el.querySelector("[data-tema-alla]")?.focus({ preventScroll: true }); }
    else if (t.name === "tema") (all && admin ? forHome : forScreen)(t.value);
  });
  el.addEventListener("click", (e) => { if (e.target.closest("[data-tema-folj]")) { all = admin; forScreen(""); } });
  draw();
}
