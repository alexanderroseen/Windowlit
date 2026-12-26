// Where the flag stands on flag days. The screensaver finds a place by itself (place in idle-flag.js); here somebody chooses another one by pressing the plot.
// Loaded when Settings, Idle is open. Kept with the angle of the screensaver (sg_vila_vy, flag: [x, z] in metres), one for each house and the same on all screens.
import { esc, release, styleEl } from "../overview.js";
import { t as tr } from "./lang.js";
import { within } from "./ground-height.js";
import { close as pole, landOf } from "./idle-flag.js";

const CSS = `.flagbar{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:30;box-sizing:border-box;width:min(460px,calc(100% - 16px));display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 12px;border-radius:var(--sg-r-stor);background:var(--sg-bakgrund);border:1px solid var(--sg-kant-yta);color:var(--sg-text)}
  .flagbar p{flex:1 1 100%;margin:0}.flagbar button{min-height:44px;min-width:44px;flex:1 1 auto;border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text)}.flagbar button:disabled{opacity:.6}`;
const STEP = 0.25, ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const round = (v) => Math.round(v * 100) / 100;

/** What is wrong with a place, in words, or null. plot: the corners of the plot. */
export function wrongPlace(data, plot, x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return "Press the ground.";
  if (((data && data.room) || []).some((r) => (r.poly && r.poly.length > 2 ? within(x, z, r.poly) : r.box && x > r.box[0] && x < r.box[2] && z > r.box[1] && z < r.box[3]))) return "Press the ground outside the house.";
  return plot && plot.length > 2 && !within(x, z, plot) ? "Press a place on the plot." : null;
}

/** Puts a flag on the plot and moves it to where the ground is pressed. at: [x, z] to begin with. save([x, z]): a promise. Gives back what ends it. */
export function begin(k, { at, plot, save }) {
  k._flagPlace?.();
  const T = (s) => tr(k._hass, s), frame = k._frame_el, bar = document.createElement("div"), scene = k._scen; let now = at, obj = null, busy = false, over = false;
  const angle = () => { const c = k._cam.position, g = k._controls.target; return Math.atan2(c.x - g.x, c.z - g.z); };
  const draw = () => { if (obj) release(obj); obj = null; if (now) { obj = pole(k, now, angle(), landOf(k._hass)); scene.add(obj); } bar.querySelector('[data-f="save"]').disabled = !now || busy; k._drawNow(); };
  const say = (s) => { bar.querySelector("p").textContent = T(s); };
  const go = (x, z) => { const wrong = wrongPlace(k._data, plot, x, z); if (wrong) return say(wrong); now = [round(x), round(z)]; say("Press again to move it, or save."); draw(); };
  const hook = (e) => { if (over || k._scen !== scene) { end(); return false; } const p = k._groundPoint(e); if (p) go(p.x, p.z); else say("Press the ground."); return true; };
  const key = (e) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return end(); }
    const d = ARROWS[e.key]; if (!d || !now || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); e.stopPropagation(); const n = e.shiftKey ? 4 : 1; go(now[0] + d[0] * STEP * n, now[1] + d[1] * STEP * n);
  };
  function end() {
    if (over) return; over = true; if (k._pressHook === hook) k._pressHook = null; if (k._flagPlace === end) k._flagPlace = null;
    if (obj) release(obj); bar.remove(); k._drawNow();
  }
  bar.className = "flagbar"; bar.tabIndex = -1; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", T("The place of the flag"));
  bar.innerHTML = `<p role="status"></p><button type="button" data-f="save">${esc(T("Save"))}</button><button type="button" data-f="end">${esc(T("Cancel"))}</button>`; bar.append(styleEl(CSS));
  bar.addEventListener("keydown", key);
  bar.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b || busy) return; if (b.dataset.f === "end") return end();
    busy = true; b.disabled = true;
    try { await save(now); end(); } catch (x) { console.error("sg-hus-3d: the place of the flag", x); busy = false; b.disabled = false; say("Could not save. Try again."); }
  });
  frame.append(bar); k._pressHook = hook; k._flagPlace = end; draw();
  say("Press where the flag should stand."); bar.setAttribute("aria-description", T("The arrow keys move the flag, Escape cancels.")); bar.focus({ preventScroll: true });
  return end;
}
