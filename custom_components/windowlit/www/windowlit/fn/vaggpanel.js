// UX-G9b-2 Väggpanelsläge: kortinställning `panel: vagg` (eller ?panel=vagg för prov). Klocka, datum och ute-väder stort uppe till vänster,
// läsbart på 2-3 m. Laddas lat (bara med inställningen); utan den ändras ingenting. Bara läsning, inga knappar, ingen känslig data.
import { VILLKOR } from "./vader.js";

const CSS = `.vagg{position:absolute;left:16px;top:64px;z-index:4;pointer-events:none;box-sizing:border-box;max-width:calc(100% - 32px);padding:14px 22px;border-radius:var(--sg-r,10px);
  background:var(--sg-yta);color:var(--sg-text);line-height:1.15;overflow-wrap:anywhere}
.vagg .vt{display:block;font-size:clamp(3rem,10vw,7rem);font-weight:300;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.vagg .vd{display:block;margin-top:2px;font-size:clamp(1.1rem,2.6vw,1.8rem);color:var(--sg-text-2)}
.vagg .vu{display:block;margin-top:8px;font-size:clamp(1.4rem,4vw,2.8rem);font-weight:500}`;

export function vagg(k) {
  const ram = k._ram_el, rot = k.shadowRoot; if (!ram || !rot || k._vpanel) return;
  const st = document.createElement("style"); st.textContent = CSS; rot.append(st);
  const el = (k._vpanel = document.createElement("div")); el.className = "vagg"; el.setAttribute("role", "group"); el.setAttribute("aria-label", "Klocka och väder");
  el.innerHTML = '<span class="vt"></span><span class="vd"></span><span class="vu"></span>';
  ram.append(el);
  const q = (c) => el.querySelector(c), sv = { hour: "2-digit", minute: "2-digit" };
  const rita = () => {
    const nu = new Date(), s = (k._hass && k._hass.states) || {};
    q(".vt").textContent = nu.toLocaleTimeString("sv-SE", sv);
    q(".vd").textContent = nu.toLocaleDateString("sv-SE", { weekday: "long", day: "numeric", month: "long" });
    const id = (k._config.vader && s[k._config.vader] ? k._config.vader : null) || Object.keys(s).find((e) => e.startsWith("weather.")), v = id && s[id];
    const t = v && Number(v.attributes && v.attributes.temperature), ok = v && v.state !== "unavailable" && v.state !== "unknown" && Number.isFinite(t);
    q(".vu").hidden = !ok;
    if (ok) q(".vu").textContent = `Ute ${String(Math.round(t)).replace("-", "−")} °C${VILLKOR[v.state] ? " · " + VILLKOR[v.state] : ""}`;
  };
  rita(); k._vpanelT = setInterval(() => (k.isConnected ? rita() : clearInterval(k._vpanelT)), 10000);
}
