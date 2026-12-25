

import { CRITERION, weatherName } from "./weather-labels.js";
import { hhmm, t as tr } from "./lang.js";
import { tempHome, tempWords } from "./home-units.js";

const CSS = `.vagg{position:absolute;left:16px;top:64px;z-index:4;pointer-events:none;box-sizing:border-box;max-width:calc(100% - 32px);padding:14px 22px;border-radius:var(--sg-r,10px);
  background:var(--sg-yta);color:var(--sg-text);line-height:1.15;overflow-wrap:anywhere}
.vagg .vt{display:block;font-size:clamp(3rem,10vw,7rem);font-weight:300;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.vagg .vd{display:block;margin-top:2px;font-size:clamp(1.1rem,2.6vw,1.8rem);color:var(--sg-text-2)}
.vagg .vu{display:block;margin-top:8px;font-size:clamp(1.4rem,4vw,2.8rem);font-weight:500}`;

export function wall(k) {
  const frame = k._frame_el, rotation = k.shadowRoot; if (!frame || !rotation || !k.isConnected || k._vpanel) return;
  const st = document.createElement("style"); st.textContent = CSS; rotation.append(st);
  const el = (k._vpanel = document.createElement("div")); el.className = "vagg"; el.setAttribute("role", "group"); el.setAttribute("aria-label", "Clock and weather");
  el.innerHTML = '<span class="vt"></span><span class="vd"></span><span class="vu"></span>';
  frame.append(el);
  const q = (c) => el.querySelector(c);
  const draw = () => {
    const now = new Date(), s = (k._hass && k._hass.states) || {};
    q(".vt").textContent = hhmm(k._hass, now);
    q(".vd").textContent = now.toLocaleDateString(globalThis.sgLoc || "sv-SE", { weekday: "long", day: "numeric", month: "long" });
    const id = (k._config.weather && s[k._config.weather] ? k._config.weather : null) || Object.keys(s).find((e) => e.startsWith("weather.")), v = id && s[id];
    const t = v && tempHome(k._hass, v, v.attributes && v.attributes.temperature), ok = v && v.state !== "unavailable" && v.state !== "unknown" && Number.isFinite(t);
    q(".vu").hidden = !ok;
    if (ok) q(".vu").textContent = tempWords(k._hass, tr(k._hass, "Outside {a} °C", { a: String(Math.round(t)).replace("-", "−") })) + (CRITERION[v.state] ? " · " + weatherName(k._hass, v.state) : "");
  };
  k._stopWall = () => {
    clearInterval(k._vpanelT);
    k._vpanelT = null;
  };
  k._resumeWall = () => {
    if (k._vpanelT != null || !k.isConnected) return;
    draw();
    k._vpanelT = setInterval(draw, 10000);
  };
  k._removeWall = () => {
    k._stopWall();
    el.remove();
    st.remove();
    k._vpanel = k._removeWall = k._stopWall = k._resumeWall = null;
  };
  k._resumeWall();
}
