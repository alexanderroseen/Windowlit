/* The house in 3D as at night, whatever the clock says, and "Only function" for the 3D card and the screensaver. Fetched when somebody has chosen the night, or opens Appearance.
   Only the light is locked. The clock, the temperatures, the lamps and everything else are from now, and nothing is asked of Home Assistant.
   Time travel and the sun on a day go first while they are open: they are there to show the light of another hour. */
import { esc } from "../overview.js";
import { say } from "./lang.js";
import { assignTheme, saveTheme, themeChoice, themeFrom } from "./style.js";

export const KEY = "sg_time_of_day", ONLY = "sg_only_function";   // on this screen, as the theme is. The card reads the first one when it starts, idle-choice.js the second one
const read = (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } };
const write = (key, v) => { if (v == null) localStorage.removeItem(key); else localStorage.setItem(key, v); };
export const chosen = () => (read(KEY) === "night" ? "night" : "auto");
/** What the four were before "Only function", or undefined when it is off. */
export const before = () => { const v = read(ONLY); if (!v) return undefined; try { const o = JSON.parse(v); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } };

// ---------- the light ----------
const tool = (k, id) => k._fn?.activeOnes?.get(id);
const inSight = (e) => !!e && !e.hidden && (!e.getClientRects || e.getClientRects().length > 0);
/** Is somebody looking at another hour, or at where the sun reaches? A row that was left open behind the screensaver does not count, a clock that has been moved does. */
export function otherHour(k) {
  if (k._sunTime != null || k._sunDay) return true; if (k._rest?.idling) return false;
  const sun = tool(k, "sun"); return !!tool(k, "time")?.isOpen?.() || !!(sun?.sunBeamOpen && inSight(sun.sunBeamBox));
}

// The rows are opened and closed without the card drawing itself again.
function watch(k) {
  const els = [tool(k, "time")?.el?.styr, tool(k, "sun")?.sunBeamBox].filter(Boolean), w = k._nightWatch;
  if (w && w.els.length === els.length && w.els.every((e, i) => e === els[i])) return;
  unwatch(k); const seen = () => { if (k._nightLock && otherHour(k) === !!k._nightOn) again(k); }, eyes = [];
  if (globalThis.MutationObserver) { const o = new MutationObserver(seen); for (const e of els) o.observe(e, { attributes: true, attributeFilter: ["hidden"] }); eyes.push(o); }
  if (globalThis.IntersectionObserver) { const o = new IntersectionObserver(seen); for (const e of els) o.observe(e); eyes.push(o); }
  k._nightWatch = { els, eyes };
}
function unwatch(k) { for (const o of k._nightWatch?.eyes || []) o.disconnect(); k._nightWatch = null; }

// The sun is a picture of its own in the sky (sky-bodies.js, sun.js) and is moved there by others: it is taken away right before each picture.
const suns = (k) => [k._skyBodies?.vader_sol, tool(k, "sun")?.sp].filter(Boolean);
function hideSun(k) {
  const s = k._scen; if (!s || k._nightScene === s) return; k._nightScene = s; const f = s.onBeforeRender;
  s.onBeforeRender = (...a) => { f?.apply(s, a); if (k._nightOn) for (const x of suns(k)) if (x.visible) { x.visible = false; (k._nightHid ||= new Set()).add(x); } };
}
function showSun(k) { for (const x of k._nightHid || []) if (x.parent) x.visible = true; k._nightHid = null; }

const never = () => false;
function lock(k) {
  const on = !otherHour(k), S = k._scen5; watch(k); hideSun(k);
  if (S) { if (on) S.bright = never; else delete S.bright; }   // the light theme has a sky that is never dark
  if (!on) showSun(k); return (k._nightOn = on);
}
const again = (k) => { if (!k._scen) return; k._apply(); tool(k, "bildlage")?.update?.(); k._drawNow(); };
/** The card asks _nightLock each time it works out the light. */
export function connect(k) { if (k._nightLock) return; k._nightLock = lock; again(k); }
export function release(k) { if (!k._nightLock) return; k._nightLock = null; k._nightOn = false; unwatch(k); if (k._scen5) delete k._scen5.bright; showSun(k); again(k); }
/** "night" or "auto", saved on this screen. */
export function assignTime(k, v) { write(KEY, v === "night" ? "night" : null); if (v === "night") connect(k); else release(k); }

// ---------- "Only function" ----------
// The same rules as in the quick card (quick-model.js): four settings that are there already, and what they were is kept until it is turned off.
// Effects are the sky, the northern lights, the frost, the rain and the snow of the screensaver: idle-choice.js leaves them out on this screen as long as something is kept.
const lockedTheme = (k) => { const v = String(k._config?.theme || "auto").toLowerCase(); return v !== "auto"; };
export const four = (k, was = before()) => ({ theme: lockedTheme(k) ? themeFrom(k._hass, k._config) : themeChoice(), time_of_day: chosen(), weather: !!k._fn?.varde("weather"), effects: was ? "off" : "full" });
const plainOf = (k, was) => ({ theme: "auto", time_of_day: "auto", weather: was ? true : !!k._fn?.varde("weather"), effects: "full" });
/** { state: "on" | "partly" | "off", rest }. Q: quick-model.js. When all that can be seen has been put back by hand, nothing is kept any more. */
export function state(k, Q) {
  let was = before(); const now = four(k, was);
  if (was && now.theme !== "isDark" && now.time_of_day !== "night" && now.weather) { write(ONLY, null); was = undefined; now.effects = "full"; }
  return { ...Q.onlyState(now, was, plainOf(k, was)), now, was };
}
export async function assignOnly(k, Q, on) {
  const { now, was } = state(k, Q), r = on ? Q.onlyOn(now, was, plainOf(k, was), "isDark") : { now: { theme: "auto", time_of_day: "auto", weather: now.weather, effects: "full", ...was } }, to = r.now, F = k._fn;
  if (F && !F.last("weather") && !!to.weather !== now.weather) await F.assign("weather", !!to.weather);   // the only one that can fail, so it goes first
  write(ONLY, on ? JSON.stringify(r.was || {}) : null);
  if (!lockedTheme(k)) { saveTheme(to.theme); assignTheme(k, k._hass, k._config); }
  assignTime(k, to.time_of_day);
}

// ---------- the two choices under Appearance ----------
export async function mount(setting, el) {
  const Q = await import("./quick-model.js"), k = setting.k; if (!el.isConnected) return;
  const draw = () => {
    const s = state(k, Q), held = el.contains(k.shadowRoot?.activeElement) ? k.shadowRoot.activeElement.id : "";
    el.innerHTML = `<style>#fnonly:indeterminate{background:var(--sg-linje)}#fnonly:indeterminate::after{transform:translateX(10px)}</style><label class="fnrad"><input type="checkbox" id="fnonly" aria-describedby="fnonly-help fnonly-now"${s.state === "on" ? " checked" : ""}><span><span class="fnn">Only function</span><span class="fnb" id="fnonly-help">Dark colours, the house always as at night, and no weather or effects in the picture. Lamps, doors, alarms, the clock and the weather in words are as before. Turned off, everything is as you had it.</span></span></label>
      <p class="fnom" id="fnonly-now"${s.state === "partly" ? "" : " hidden"}>${s.state === "partly" ? esc(say("Partly on. Set in another way: {a}.", { a: s.rest.map((x) => say(Q.ONLY_NAMES[x])).join(", ") })) : ""}</p>
      <div class="fnval"><label for="fntime">${esc(say("Time of day"))}:</label><select id="fntime" aria-describedby="fntime-help">${Q.TIMES.filter(([id]) => id === "auto" || id === "night").map(([id, n]) => `<option value="${id}"${id === s.now.time_of_day ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></div>
      <p class="fnom" id="fntime-help">The light of the house and the screensaver on this screen. The clock and all values are from now. Time travel and the sun on a day show their own time while they are open.</p>`;
    el.querySelector("#fnonly").indeterminate = s.state === "partly";
    if (held) el.querySelector("#" + held)?.focus({ preventScroll: true });
  };
  setting.nightAgain = () => { if (el.isConnected) draw(); };   // the theme is chosen in the same form
  el.addEventListener("change", async (e) => {
    e.stopPropagation(); const t = e.target;
    try {
      if (t.id === "fntime") { assignTime(k, t.value); draw(); setting.status(say("Time of day: {a}.", { a: say(t.value === "night" ? "Night" : "Follow the sun") })); return; }
      const on = t.checked; t.disabled = true; await assignOnly(k, Q, on);
      const theme = setting.q("#fntema"); if (theme && !theme.disabled) theme.value = themeChoice();
      t.disabled = false; t.focus?.({ preventScroll: true }); draw(); setting.status(say(on ? "{a} on." : "{a} off.", { a: say("Only function") }));
    } catch (x) { console.error("windowlit: night-mode.js", x); t.disabled = false; draw(); setting.status("Could not save. The choice is unchanged."); }
  });
  draw();
}
