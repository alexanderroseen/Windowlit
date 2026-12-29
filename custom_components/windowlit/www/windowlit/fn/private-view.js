// Shared by on-demand views. A display restriction also applies to an administrator.
import { guestOn, sitterOn } from "./home-state.js";

export function privateView(k, h = k._hassLive || k._hass) {
  const c = k._config || {}, F = k._fn;
  if (!h?.states || c.panel === "wall" || c.modeKey === "wall" ||
      /[?&]panel=(vagg|wall)(&|$)/.test(globalThis.location?.search || "")) return false;
  if ((F?.profile && F.profile() !== "alla") || k._childMode?.() || k._sitterMode?.()) return false;
  return !guestOn(h.states, c) && !sitterOn(h.states, c);
}

export function stopMedia(el) {
  if (!el) return;
  const video = el.tagName === "VIDEO" ? el : el.shadowRoot?.querySelector?.("video") || el.querySelector?.("video");
  video?.pause?.();
  video?.removeAttribute?.("src");
  video?.load?.();
  el.remove?.();
}
