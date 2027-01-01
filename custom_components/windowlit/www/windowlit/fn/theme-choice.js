// Choosing the colour theme, and perhaps another one for the evening: a small picture of each, for the whole home (an administrator) or only for this screen. A part of Settings, Appearance.
import { esc } from "./text.js";
import { say } from "./lang.js";
import { foldRow } from "./fold-row.js";
import { ONLY, isNo, lockedRows, mark } from "./who-may.js";
import { LOOK_KEY, OWN, SCENE_LOOKS, THEMES, chosen, dayFor, eveningOf, hear, homeNow, isEvening, lookFor, measuresOn, modeOf, onlyMode, pictureOf, sameEvening, setHome, setMeasures, setScreen, showTheme, shownNow, sunAt, usesOwn } from "./themes.js";
import { keepSlowLook, slowLook } from "./weak-screen.js";
import { KINDS, NO_CAMERA, choose, forgetPhoto, hasCamera, hasPhoto, kind, problem, takePhoto } from "./glass-backdrop.js";

export const THEME_CSS = `
  .temaval{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px;margin:6px 0}
  .temaval label{position:relative;display:grid;gap:4px;min-height:44px;padding:6px;border:2px solid var(--sg-kant-svag);border-radius:var(--sg-r);cursor:pointer;font-size:var(--sg-fs-s);line-height:1.3;color:var(--sg-text)}
  .temaval label:has(:checked){border-color:var(--sg-aktiv);box-shadow:inset 0 0 0 1px var(--sg-aktiv)}
  .temaval label:has(:focus-visible){outline:3px solid var(--sg-fokus);outline-offset:2px}
  .temaval label:has(:disabled){cursor:not-allowed}
  .temaval input{position:absolute;opacity:0;width:100%;height:100%;inset:0;margin:0;cursor:inherit}
  .temaval b{font-weight:600}.temaval label:has(:checked) b::before{content:"✓ "}
  .temaval small{font-size:var(--sg-fs-s);color:var(--sg-text-3)}
  .fnval input[type=time]{min-height:44px;box-sizing:border-box;padding:0 10px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:transparent;color:inherit;font:inherit}
  .fnval input[type=time]:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .fnval input[type=color]{width:64px;height:44px;box-sizing:border-box;padding:4px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:transparent;cursor:pointer}
  .fnval input[type=color]:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .temabild{display:block;width:100%;height:auto;border-radius:var(--sg-r-data,6px)}
`;
const picture = (c) => `<svg class="temabild" viewBox="0 0 96 54" aria-hidden="true"><rect width="96" height="54" fill="${c.bg}"/><rect x="6" y="6" width="50" height="42" rx="5" fill="${c.card}"/><rect x="11" y="12" width="26" height="4" rx="2" fill="${c.text}"/><rect x="11" y="20" width="34" height="3" rx="1.5" fill="${c.dim}"/><rect x="11" y="31" width="24" height="11" rx="5.5" fill="${c.main}"/><rect x="61" y="6" width="29" height="19" rx="5" fill="${c.inset}"/><circle cx="75.5" cy="15.5" r="5" fill="${c.lit}"/><rect x="61" y="29" width="29" height="19" rx="5" fill="${c.chosen}"/></svg>`;

const WHEN = [["sun", "From sunset to sunrise"], ["clock", "Between two times"]], named = (id) => say(THEMES[id].name);
const NO_SUN = { "always up": "The sun does not set at home now. Until it does, these times are used.", "always down": "The sun does not rise at home now. Until it does, these times are used.", "": "Home Assistant does not say when the sun sets. Until it does, these times are used." };
/** The evening in words, for somebody who may not change it. */
const inWords = (e) => (e ? `${named(e.look)}: ${e.when === "clock" ? `${e.from}–${e.to}` : say(WHEN[0][1])}` : say("No"));
const options = (list, now) => list.map(([v, name]) => `<option value="${v}"${v === now ? " selected" : ""}>${esc(say(name))}</option>`).join("");
const undrawnHtml = (look) => `<p class="fnom">${esc(say("The pictures of the house on Home and in the quick card are not drawn in {a} yet: those of the day are shown. They come when the quick card picture is updated.", { a: named(look) }))} ${mark()}</p>`;
/** sun: sunAt(). far: so far north or south that the sun can stay up or down for days. now: is it evening. undrawn: the home has pictures of the house, but none in this theme. */
function eveningHtml(e, { sun = "up", far, now, undrawn }) {
  const off = e?.when === "sun" && NO_SUN[sun], times = e && (e.when === "clock" || off || far);
  return `<label class="fnrad"><input type="checkbox" role="switch" data-tema-kvall${e ? " checked" : ""}><span><span class="fnn">${esc(say("Another theme in the evening"))}</span></span></label>
    ${e ? `<div class="fnval"><label for="tema-kvall">${esc(say("Theme in the evening:"))}</label><select id="tema-kvall">${options(Object.entries(THEMES).map(([id, t]) => [id, t.name]), e.look)}</select></div>
    <div class="fnval"><label for="tema-nar">${esc(say("When it is shown:"))}</label><select id="tema-nar">${options(WHEN, e.when)}</select></div>
    ${off ? `<p class="fnom">${esc(say(off))}</p>` : times && e.when === "sun" ? `<p class="fnom">${esc(say("On days when the sun does not set or does not rise, these times are used."))}</p>` : ""}
    ${times ? `<div class="fnval"><label for="tema-fran">${esc(say("Evening from:"))}</label><input type="time" id="tema-fran" required value="${e.from}"><label for="tema-till">${esc(say("Evening until:"))}</label><input type="time" id="tema-till" required value="${e.to}"></div><p class="fnom">${esc(say("By the clock at home."))}</p>` : ""}
    <div data-ritas role="status">${undrawn ? undrawnHtml(e.look) : ""}</div>
    ${now ? `<p class="fnom">${esc(say("It is evening now: {a} is shown.", { a: named(e.look) }))}</p>` : ""}` : ""}`;
}

/** Own colour: the colour that the others are made from. */
const ownHtml = (colour) => `<div class="fnval"><label for="tema-egen">${esc(say("Your colour:"))}</label><input type="color" id="tema-egen" value="${colour}"></div><p class="fnom">${esc(say("The other colours are made from it. It is shown lighter or darker where it would be hard to see."))}</p>`;

/** Glass: what is seen behind it, on this screen. picking: "A photo" is chosen and there is none yet. The button is there then, since many browsers only open their files after a press on a button. */
const glassHtml = (picking) => { const now = picking ? "photo" : kind(), can = hasCamera(); return `<div class="fnval"><label for="tema-glas">${esc(say("Behind the glass, on this screen:"))}</label><select id="tema-glas">${KINDS.map(([v, name]) => `<option value="${v}"${v === now ? " selected" : ""}${v === "camera" && !can && now !== v ? " disabled" : ""}>${esc(say(name))}</option>`).join("")}</select></div>
    ${now === "photo" || hasPhoto() ? `<div class="fnval"><button type="button" data-glas-foto>${esc(say(hasPhoto() ? "Choose another photo …" : "Choose a photo …"))}</button>${hasPhoto() ? `<button type="button" data-glas-bort>${esc(say("Remove the photo"))}</button>` : ""}</div>` : ""}<input type="file" accept="image/*" data-glas-fil hidden>
    <p class="fnom">${esc(say(now === "camera" ? "What the camera sees is only shown here. Nothing is saved or sent, and it is off when the screen rests. It suits a tablet in the hand: on a wall it only sees the wall." : now === "photo" ? "The photo stays in this browser. A picture of the wall behind the screen makes it look like glass." : "A photo or the camera can be seen behind the house."))}</p>${can ? "" : `<p class="fnom">${esc(say(NO_CAMERA))}</p>`}`; };

/** mode: "dark" or "light", as the card is shown now. all: for the whole home. look: the theme of the day. evening: the one for the evening, as it holds here. shown: a theme from an automation. */
export function themeHtml({ look, mode, admin, all, locked, screen, home, measures, slow, evening = null, homeEvening = null, screenEvening, colour, homeColour, screenColour, shown = "", picking = false, isOpen, ...at }) {
  const one = ([id, t]) => { const only = onlyMode(t); return `<label><input type="radio" name="tema" value="${id}"${id === look ? " checked" : ""}${locked ? " disabled" : ""}>${picture(t[modeOf(id, mode)])}<b>${esc(say(t.name))}</b><small>${esc(say(!SCENE_LOOKS.includes(id) ? "Only the menus" : id === slow ? "Only the menus here: this screen is too slow" : "The house and the menus"))}</small>${only ? `<small>${esc(say(only))}</small>` : ""}</label>`; };
  const now = evening && !locked ? say("{a}, {b} in the evening", { a: named(look), b: named(evening.look) }) : named(look);
  return foldRow(isOpen, "colours", `<span>${esc(say("Colours"))}</span>`, esc(now), `<div class="temaval" role="radiogroup" aria-label="${esc(say("Colours"))}">${Object.entries(THEMES).map(one).join("")}</div>
    ${slow && slow === look ? `<p class="fnom">${esc(say("The house has its ordinary look: this screen is too slow for the theme."))}</p>` : ""}
    ${shown ? `<p class="fnom">${esc(say("An automation shows {a} here now.", { a: named(shown) }))}</p><button type="button" data-tema-valt>${esc(say("Show the chosen theme"))}</button>` : ""}
    ${locked ? `<p class="fnom">${esc(say("The colours are locked in the card settings (YAML)."))}</p>` : admin ? `<label class="fnrad"><input type="checkbox" role="switch" data-tema-alla${all ? " checked" : ""}><span><span class="fnn">${esc(say("For every screen in the home"))}</span> ${mark()}</span></label>` : ""}
    ${locked ? "" : eveningHtml(evening, { ...at, now: at.now && !shown })}
    ${!locked && usesOwn({ look, evening }) ? ownHtml(colour) : ""}
    ${look === "glass" ? glassHtml(picking) : ""}
    ${look === "sketch" ? `<label class="fnrad"><input type="checkbox" role="switch" data-tema-matt${measures ? " checked" : ""}><span><span class="fnn">${esc(say("Measurements on the house, on this screen"))}</span></span></label>` : ""}
    ${!locked && screen && screen !== home ? `<p class="fnom">${esc(say("Only this screen has {a}. The rest of the home has {b}.", { a: say(THEMES[screen].name), b: say(THEMES[home].name) }))}</p><button type="button" data-tema-folj>${esc(say("Use {a} here too", { a: say(THEMES[home].name) }))}</button>` : !locked && (screenEvening !== undefined || screenColour) ? `<p class="fnom">${esc(say(screenColour && screenEvening === undefined ? "Only this screen has this colour." : "Only this screen has this choice for the evening."))}</p><button type="button" data-tema-folj>${esc(say("As the rest of the home"))}</button>` : ""}`) + `${locked || admin ? "" : lockedRows("For every screen in the home", [["Colours", say(THEMES[home].name)], ...(homeEvening ? [["Another theme in the evening", inWords(homeEvening)]] : [])])}`;
}

const FAR_NORTH = 65;   // degrees: beyond them the sun can stay up or down for a whole day
/** Has the home saved pictures of the house, and none of them in this theme? A home without any has a drawing or the pictures of the example, and nothing to wait for. */
async function undrawnIn(look, h) {
  if (!SCENE_LOOKS.includes(look) || !h?.callWS) return false;
  const [{ read }, { setKey }] = await Promise.all([import("./ha-storage.js"), import("./quick-files.js")]), sets = (await Promise.all(["hus", "tomt"].map((s) => read(h, setKey(s, "landscape")).catch(() => null)))).filter((v) => v?.format === 1 && v.room);
  return sets.some((v) => !v.room.looks?.includes(pictureOf(look)));
}

/** setting: k (the card) and status(text). */
export function mount(setting, el) {
  const k = setting.k, admin = !!k.isAdmin?.(), locked = !!THEMES[k._config?.look], said = (s) => setting.status(say(s)); let all = admin && !chosen().screen && chosen().screenEvening === undefined, turn = 0, undrawn = "", asked = "", picking = false;
  const plan = () => ({ look: chosen().screen || chosen().home, evening: chosen().evening, colour: chosen().colour });
  const draw = (focus) => {
    const c = chosen(), h = homeNow(), e = c.evening, dark = k.getAttribute("data-tema") !== "bright";
    el.innerHTML = `<style>${THEME_CSS}</style>` + themeHtml({ look: dayFor(k._config), mode: dark ? "dark" : "light", admin, all, locked, slow: k.getAttribute("data-kvalitet") === "low" ? slowLook().replace("-dark", "") : "", measures: measuresOn(), ...c,
      isOpen: setting.isOpen, picking, shown: shownNow(), sun: sunAt(h), far: Math.abs(h?.config?.latitude) > FAR_NORTH, now: isEvening(e, h), undrawn: !!e && undrawn === e.look });
    if (focus) el.querySelector(focus)?.focus({ preventScroll: true });
    if (!locked && e && asked !== e.look) { asked = e.look; undrawnIn(e.look, h).then((yes) => { if (yes && asked === e.look) { undrawn = e.look; const at = el.querySelector("[data-ritas]"); if (at) at.innerHTML = undrawnHtml(e.look); } }).catch(() => {}); }
  };
  let mixing = false; const inside = () => { const a = el.getRootNode?.().activeElement; return !!a && el.contains(a); }, quietly = () => { if (!inside() && !mixing) draw(); };   // nothing is drawn anew under somebody's hands
  const forHome = async (p, focus, done) => {
    const mine = ++turn, before = chosen(); setScreen(""); setHome(p.look, p.evening, p.colour); showTheme(""); if (focus) draw(focus);
    try { await k._others(LOOK_KEY, (v) => { v.look = p.look; if (usesOwn(p)) v.colour = p.colour; if (p.evening) v.evening = p.evening; else delete v.evening; }); if (mine === turn) setting.status(done || say("Saved for every screen.")); }
    catch (e) { if (mine !== turn) return; setHome(before.home, before.homeEvening, before.homeColour); setScreen(before.screen, before.screenEvening, before.screenColour); draw(focus && `[value="${dayFor(k._config)}"]`); setting.status(isNo(e) ? say(ONLY) : say("Could not save. Try again.")); }
  };
  /** The same as the home has: then it follows the home. A theme of its own without an evening is kept as before there were evenings. */
  const forScreen = async (p, focus, done) => {
    const c = chosen(), other = usesOwn(p) && p.colour !== c.homeColour, look = p.look === c.home && !(other && p.look === OWN) ? "" : p.look, as = look ? null : c.homeEvening, kept = setScreen(look, sameEvening(p.evening, as) && !(other && !look) ? undefined : p.evening, other ? p.colour : "");
    if (focus) draw(focus); setting.status(kept ? done || say("Saved on this screen.") : say("Cannot be saved in this browser."));
  };
  const keep = (p, focus, done = "") => (all && admin ? forHome : forScreen)(p, focus, done);
  const day = (look, focus = `[value="${look}"]`) => keep({ ...plan(), look }, focus, say(all && admin ? "{a} on every screen in the home." : "{a} on this screen.", { a: named(look) }));
  const evening = (o, focus) => keep({ ...plan(), evening: o && eveningOf({ ...plan().evening, ...o }) }, focus);
  el.addEventListener("change", (e) => {
    const t = e.target; e.stopPropagation();
    if (t.id === "tema-glas") { const v = t.value; picking = v === "photo" && !hasPhoto(); if (picking) { draw("[data-glas-foto]"); el.querySelector("[data-glas-fil]").click(); setting.status(say("Press the button and choose a photo.")); return; } choose(v).then((kept) => { draw("#tema-glas"); setting.status(problem() ? say(problem()) : kept ? say("Saved on this screen.") : say("Cannot be saved in this browser.")); }); return; }
    if (t.matches("[data-glas-fil]")) { const f = t.files?.[0]; if (f) takePhoto(f).then((kept) => { picking = false; draw("[data-glas-foto]"); setting.status(kept ? say("Saved on this screen.") : say("Cannot be saved in this browser.")); }).catch(() => setting.status(say("The picture could not be opened."))); return; }
    if (t.id === "tema-egen") {   // not drawn anew: that would close the colours in some browsers, and some do not say that the field is in use
      mixing = true; const saved = keep({ ...plan(), colour: t.value }, ""); mixing = false; saved.then(() => { const v = el.querySelector(`[value="${OWN}"]`)?.parentNode.querySelector("svg"), row = THEMES[OWN]; if (v) v.outerHTML = picture(row[modeOf(OWN, k.getAttribute("data-tema") !== "bright" ? "dark" : "light")]); }); return;
    }
    if (t.matches("[data-tema-matt]")) { const kept = setMeasures(t.checked); setting.status(!kept ? say("Cannot be saved in this browser.") : t.checked ? say("Measurements are shown.") : say("Measurements are hidden.")); }
    else if (t.matches("[data-tema-alla]")) { all = t.checked; day(plan().look, "[data-tema-alla]"); }
    else if (t.matches("[data-tema-kvall]")) evening(t.checked ? { look: plan().look === "focus" ? "graphite" : "focus" } : null, "[data-tema-kvall]");
    else if (t.id === "tema-kvall") { keepSlowLook(""); evening({ look: t.value }, "#tema-kvall"); }
    else if (t.id === "tema-nar") evening({ when: t.value }, "#tema-nar");
    else if (t.id === "tema-fran" || t.id === "tema-till") {   // not drawn anew: somebody may be on the way from the hour to the minute
      const [from, to] = ["#tema-fran", "#tema-till"].map((s) => el.querySelector(s).value); if (!from || !to) return; if (from === to) said("Choose two different times."); else evening({ from, to });
    } else if (t.name === "tema") { keepSlowLook(""); day(t.value); }   // chosen again it is tried again
  });
  el.addEventListener("click", (e) => {
    if (e.target.closest("[data-glas-foto]")) { e.stopPropagation(); el.querySelector("[data-glas-fil]").click(); return; }
    if (e.target.closest("[data-glas-bort]")) { e.stopPropagation(); forgetPhoto().then(() => { draw("#tema-glas"); setting.status(say("The photo is removed.")); }); return; }
    if (e.target.closest("[data-tema-valt]")) { showTheme(""); draw(`[value="${dayFor(k._config)}"]`); setting.status(say("{a} on this screen.", { a: named(lookFor(k._config)) })); }
    else if (e.target.closest("[data-tema-folj]")) { all = admin; const c = chosen(); forScreen({ look: c.home, evening: c.homeEvening, colour: c.homeColour }, `[value="${c.home}"]`, say("{a} on this screen.", { a: named(c.home) })); }
  });
  el._lookChanged = quietly; hear(el); draw();
}
