// What is seen behind the glass in the theme Glass, on this screen only: a photo of your own, or the camera of the device. It is shown dark and calm, so that everything on it can be read.
// The photo is kept in this browser and the camera is only shown: nothing is saved from it and nothing is sent. The camera is off when the page is hidden, in the screensaver and in every other theme.
import { THEMES } from "./themes.js";
import { say } from "./lang.js";

const KEY = "sg_glass", PHOTO = "sg_glass_photo", WIDEST = 1280;
export const KINDS = [["none", "Nothing"], ["photo", "A photo"], ["camera", "The camera of this device"]];
/** How much of its light is left. White becomes a grey that the dimmest text and the thinnest edge of the theme can still be seen on (tests/glass-backdrop.test.mjs). */
export const BRIGHT = 0.25;
const LOOK = `position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:blur(1.5px) saturate(.7) brightness(${BRIGHT})`;
const keep = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); return true; } catch { return false; } }, read = (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };
export const kind = () => { const v = read(KEY); return KINDS.some(([k]) => k === v) ? v : "none"; };
export const hasPhoto = () => read(PHOTO).startsWith("data:image/");
export const hasCamera = () => !!globalThis.navigator?.mediaDevices?.getUserMedia;   // a page without https has none

const C = THEMES.glass.dark, hosts = new Map();   // card -> its layer
export const NO_CAMERA = "The camera can only be used when the address of Home Assistant begins with https.";
let stream = null, asking = null, said = "", heard = false;
export const problem = () => said;
const idling = (el) => !!el._rest?.idling;
const wanted = () => kind() === "camera" && !document.hidden && [...hosts.keys()].some((el) => el.isConnected) && ![...hosts.keys()].some((el) => el.isConnected && idling(el));   // the screensaver lies over everything else on the page
function stopCamera() { for (const t of stream?.getTracks() || []) t.stop(); stream = null; }
/** Asks for the camera. press: somebody has just chosen it. Otherwise it is only started where it is already allowed, so that no page opens with a question. */
export async function startCamera(press = false) {
  if (stream || asking || !wanted()) return !!stream; if (!hasCamera()) { said = NO_CAMERA; return false; }
  if (!press) { const p = await navigator.permissions?.query?.({ name: "camera" }).catch(() => null); if (p?.state !== "granted" || stream || asking) return !!stream; }
  asking = navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 960 }, frameRate: { ideal: 15, max: 20 } } });
  try { const s = await asking; said = ""; if (!wanted()) for (const t of s.getTracks()) t.stop(); else { stream = s; s.getVideoTracks()[0]?.addEventListener("ended", () => { if (stream === s) { stream = null; all(); } }); } }
  catch (e) { said = e?.name === "NotAllowedError" ? "The camera is not allowed here. Allow it for this page in the browser or the app, and choose it again." : "The camera could not be started. Is something else using it?"; }
  asking = null; all(); return !!stream;
}
const all = () => { for (const el of hosts.keys()) sync(el); };
const asks = new WeakMap();
/** A browser that does not remember that the camera is allowed would ask on every page. There somebody starts it with a press instead. */
function ask(el, host, on, dash) {
  let b = asks.get(el); if (!on) { b?.remove(); return; }
  if (!b) { b = document.createElement("button"); b.type = "button"; b.addEventListener("click", (e) => { e.stopPropagation(); startCamera(true); }); asks.set(el, b);
    b.style.cssText = `position:absolute;z-index:5;left:50%;transform:translateX(-50%);bottom:${dash ? "calc(84px + var(--d-low,0px))" : "72px"};min-height:44px;padding:0 16px;border:1px solid ${C.edge};border-radius:22px;background:${C.card};color:${C.text};font:inherit;font-weight:600;cursor:pointer`; }
  b.textContent = say("Start the camera"); if (b.parentElement !== host) host.append(b);
}
/** Asked each time a card puts on its theme. */
export function sync(el) {
  const root = el.shadowRoot, dash = root?.querySelector(".dash"), canvas = dash ? null : root?.querySelector("canvas[role=application]"), host = dash || canvas?.parentElement, on = el.getAttribute("data-look") === "glass" && !!host, what = on ? kind() : "none";
  if (!heard) { heard = true; document.addEventListener("visibilitychange", () => { if (document.hidden) stopCamera(); all(); }); }
  if (on) { el._glass = true; hosts.set(el, hosts.get(el) || null); } else { hosts.get(el)?.remove(); hosts.delete(el); el._glass = false; }
  if (!wanted()) stopCamera(); else if (!stream) startCamera();
  const src = what === "photo" ? read(PHOTO) : "", live = what === "camera" && stream, shown = !!(src || live) && !idling(el);
  ask(el, host, on && what === "camera" && !stream && !asking && !idling(el) && hasCamera(), !!dash);
  el.toggleAttribute("data-glass", shown); if (canvas) canvas.style.mixBlendMode = shown ? "screen" : "";
  let layer = hosts.get(el); if (!shown) { layer?.remove(); if (on) hosts.set(el, null); return; }
  if (!layer || layer.parentElement !== host) { layer?.remove(); layer = document.createElement("div"); layer.setAttribute("aria-hidden", "true"); layer.style.cssText = `position:absolute;inset:0;z-index:-1;overflow:hidden;pointer-events:none;background:${THEMES.glass.dark.bg}`; host.style.isolation = "isolate"; host.prepend(layer); hosts.set(el, layer); }
  let m = layer.firstElementChild; const tag = live ? "VIDEO" : "IMG"; if (m?.tagName !== tag) { m?.remove(); m = document.createElement(tag); m.style.cssText = LOOK; if (live) { m.muted = m.playsInline = m.autoplay = true; } layer.append(m); }
  if (live) { if (m.srcObject !== stream) { m.srcObject = stream; m.play?.().catch(() => {}); } } else if (m.src !== src) m.src = src;
}
export async function choose(v) { said = ""; const kept = keep(KEY, v === "none" ? "" : v); if (v !== "camera") stopCamera(); all(); if (v === "camera") await startCamera(true); return kept; }
/** Made small before it is kept: a photo from a phone is far larger than a browser keeps. */
export async function takePhoto(file) {
  const url = URL.createObjectURL(file);
  try { const i = new Image(); i.src = url; await i.decode(); const s = Math.min(1, WIDEST / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(i.naturalWidth * s); c.height = Math.round(i.naturalHeight * s); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); return keep(PHOTO, c.toDataURL("image/jpeg", 0.72)) && (await choose("photo")); }
  finally { URL.revokeObjectURL(url); }
}
export function forgetPhoto() { keep(PHOTO, ""); return choose("none"); }
