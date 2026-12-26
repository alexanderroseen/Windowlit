// The picture of a person or a tracked device, the same everywhere. In this order: the picture chosen in Windowlit, the one in Home
// Assistant, initials on a colour (a person), an icon (a device). A picture that cannot be loaded gives way to the next.
// Pictures of people are private. A chosen one lies in Home Assistant's media folder, which asks for a login. It is fetched with an address
// that is valid for a minute and shown from memory, so no address to it stands in the page. The storage holds only the name of the file.
import { say } from "./lang.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { imageUrl, loadUp, takeAway } from "./media.js";
import { follow } from "./ha-storage.js";

export const KEY = "sg_person_pictures", FOLDER = "sgbild", MAX_BYTES = 400e3, TONES = 8;
export const MEDIA_RE = /^media-source:\/\/media_source\/local\/sgbild\/person_[a-z0-9]{8,40}\.(webp|png)$/;
const ID = /^(person|device_tracker)\.[a-z0-9_]+$/, USES = new Set(["own", "ha", "icon"]), AGAIN_MS = 5 * 60e3, SIGNED_S = 60;
export const isTracked = (id) => ID.test(id);

const PHONE = `<svg class="sg-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7.5 3h9v18h-9Z"/><path d="M11 18h2"/></svg>`;   // a tracked device is most often a phone

// White text on each of these is at least 5:1.
export const COLOURS = ["#1f5f99", "#7a3f9d", "#9c3a52", "#2c6b47", "#8a4b14", "#4a5568", "#0f6670", "#6b5a00"];
export const CSS = `
  .pp{width:var(--pp,36px);height:var(--pp,36px);flex:none;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;overflow:hidden;border-radius:50%;background:#4a5568;color:#fff;font-style:normal;font-weight:600;font-size:calc(var(--pp,36px)*.4);line-height:1;letter-spacing:0;vertical-align:middle}
  .pp[data-i]::before{content:attr(data-i)}.pp img{display:block;width:100%;height:100%;object-fit:cover;border-radius:50%}.pp svg.sg-i{width:60%;height:60%;margin:0;color:inherit}
  ${COLOURS.map((c, i) => `.pp[data-t="${i}"]{background:${c}}`).join("")}
  .pps{display:inline-flex;flex-wrap:wrap;gap:4px;vertical-align:middle}
  @media (forced-colors:active){.pp{border:1px solid CanvasText}}`;

/** Only what is understood is kept: { "person.x": { use, media } }. */
export function clean(v) {
  const out = {}; for (const [id, x] of Object.entries((v && v.entities) || {})) {
    if (!isTracked(id) || !x || typeof x !== "object") continue;
    const media = MEDIA_RE.test(x.media) ? x.media : null, use = USES.has(x.use) && (x.use !== "own" || media) ? x.use : "ha";
    if (media || use !== "ha") out[id] = media ? { use, media } : { use };
  }
  return out;
}

export function initials(name) {
  const w = String(name || "").trim().split(/[\s_-]+/).map((x) => [...x].find((c) => /[\p{L}\p{N}]/u.test(c))).filter(Boolean);
  return (w.length > 1 ? w[0] + w.at(-1) : w[0] || "").toLocaleUpperCase();
}
export const tone = (id) => { let n = 7; for (const c of String(id)) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n % TONES; };
/** Home Assistant names its icons its own way; a few of them have one of ours. */
export function iconFor(id, s) {
  if (id.startsWith("person.")) return "person";
  const a = (s && s.attributes) || {}, m = /^mdi:.*?(car|dog|cat|paw|robot|router|tablet|television)/.exec(a.icon || "");
  return m ? { car: "car", dog: "paw", cat: "paw", paw: "paw", robot: "robot", router: "router", tablet: "tv", television: "tv" }[m[1]] : a.source_type === "router" ? "wifi" : "phone";
}
const nameOf = (h, id) => String(((h.states[id] || {}).attributes || {}).friendly_name || id.split(".")[1].replace(/_/g, " ")).trim();

/** Everything that could be shown, best first. The last one can always be shown. */
export function steps(h, id, set, name = nameOf(h, id)) {
  const s = h.states[id], x = (set || {})[id] || {}, out = [], src = s && s.attributes && s.attributes.entity_picture;
  if (x.use !== "icon") {
    if (x.use === "own" && x.media) out.push({ type: "own", media: x.media });
    if (typeof src === "string" && src) out.push({ type: "ha", src: src.startsWith("/") && h.hassUrl ? h.hassUrl(src) : src });
    const i = id.startsWith("person.") ? initials(name) : ""; if (i) out.push({ type: "initials", text: i, tone: tone(id) });
  }
  return [...out, { type: "icon", icon: iconFor(id, s) }];
}

/* What each connection has chosen, and which pictures have turned out to work. */
const homes = new Map(), pictures = new Map(), roots = new Map();
const homeKey = (h) => (h && h.connection) || null;
export const chosen = (h) => (homes.get(homeKey(h)) || {}).set || {};

const works = (url) => new Promise((ok, no) => { const i = new Image(); i.referrerPolicy = "no-referrer"; i.onload = () => ok(url); i.onerror = () => no(new Error("the picture could not be loaded")); i.src = url; });
async function fetchOwn(h, media) {
  const r = await fetch(await imageUrl(h, FOLDER, media, SIGNED_S)); if (!r.ok) throw new Error(say("HA answered {n}", { n: r.status }));
  const url = URL.createObjectURL(await r.blob());
  try { return await works(url); } catch (e) { URL.revokeObjectURL(url); throw e; }
}
function ready(h, step) {
  const key = step.media || step.src, had = pictures.get(key);
  if (had && (had.state !== "bad" || Date.now() - had.at < AGAIN_MS)) return had;
  const x = { state: "wait" }; pictures.set(key, x);
  (step.type === "own" ? fetchOwn(h, step.media) : works(step.src)).then((url) => { x.state = "ok"; x.url = url; }, () => { x.state = "bad"; x.at = Date.now(); }).then(tell);
  return x;
}
/** What is shown now: the best step that works. While a picture is on its way the next one that needs no waiting stands in. */
export function shown(h, id, name) {
  for (const s of steps(h, id, chosen(h), name)) { if (s.type !== "own" && s.type !== "ha") return s; const p = ready(h, s); if (p.state === "ok") return { ...s, url: p.url }; }
  return null;
}

/** beside: the name stands next to the picture as text, so a screen reader hears it once. icon: always this icon (the car, which is no person). */
export function pictureHtml(h, id, { name, size = 36, beside = false, icon: fixed } = {}) {
  const n = name || nameOf(h, id), s = fixed ? { type: "icon", icon: fixed } : shown(h, id, n);
  return `<span class="pp" data-pp="${esc(id)}" data-n="${esc(n)}" data-s="${size}" style="--pp:${size}px"${fixed ? ` data-fixed="${esc(fixed)}"` : ""}${s.type === "initials" ? ` data-i="${esc(s.text)}" data-t="${s.tone}"` : ""} ${beside ? 'aria-hidden="true"' : `role="img" aria-label="${esc(n)}"`}>${s.url ? `<img alt="" referrerpolicy="no-referrer" src="${esc(s.url)}">` : s.type === "icon" ? s.icon === "phone" ? PHONE : icon(s.icon) : ""}</span>`;
}
export const picturesHtml = (h, ids, o) => (ids && ids.length ? `<span class="pps" aria-hidden="true">${ids.map((id) => pictureHtml(h, id, { ...o, beside: true })).join("")}</span>` : "");

function refresh(root, h) {
  for (const el of root.querySelectorAll(".pp[data-pp]")) {
    const d = el.dataset, html = pictureHtml(h, d.pp, { name: d.n, size: Number(d.s) || 36, beside: el.getAttribute("aria-hidden") === "true", icon: d.fixed });
    if (el.outerHTML !== html) { const t = document.createElement("template"); t.innerHTML = html; el.replaceWith(t.content.firstChild); }
  }
}
let due = false;
function tell() {
  if (due) return; due = true;
  Promise.resolve().then(() => { due = false; for (const [root, r] of [...roots]) { if (root.host && !root.host.isConnected) { unmount(root); continue; } const h = r.hass(); if (h && h.states) { refresh(root, h); r.told?.(); } } });
}
function join(h) {
  const c = homeKey(h); if (!c || homes.has(c)) return c;
  const x = { set: {}, off: null }; homes.set(c, x);
  x.off = follow(h, KEY, (v) => { x.set = clean(v); tell(); });
  return c;
}
/** Once for each shadow root that shows pictures: its styles, and new pictures without the rest being drawn again. Safe to call at every drawing. */
export function mount(root, hass, told) {
  const h = hass(); if (!root || !h) return;
  const c = join(h), r = roots.get(root);
  if (!root.querySelector("style[data-pp-css]")) { const s = document.createElement("style"); s.dataset.ppCss = ""; s.textContent = CSS; root.appendChild(s); }   // asked every time: a card that builds itself again throws it away
  if (r) { r.hass = hass; if (told) r.told = told; r.c = c; return; }
  // A picture that worked before can fail later, when the page asks for it again without contact.
  const failed = (e) => { const p = e.target && e.target.closest && e.target.closest(".pp"); if (!p) return; for (const x of pictures.values()) if (x.state === "ok" && x.url === e.target.getAttribute("src")) { x.state = "bad"; x.at = Date.now(); } tell(); };
  root.addEventListener("error", failed, true); roots.set(root, { hass, told, c, failed });
}
export function unmount(root) {
  const r = roots.get(root); if (!r) return; root.removeEventListener("error", r.failed, true); roots.delete(root);
  if (r.c && ![...roots.values()].some((x) => x.c === r.c)) { homes.get(r.c)?.off?.(); homes.delete(r.c); }
}

/* Changing. Home Assistant says no as well: only an administrator may upload a file or write this key. */
export const mayChange = (h) => !!(h && h.user && h.user.is_admin);
const admin = (h) => { if (!mayChange(h)) throw new Error("Only an administrator can change this."); };
async function change(h, id, fn) {
  admin(h); if (!isTracked(id)) throw new Error("not a person or a tracked device: " + id);
  const L = await import(new URL("../datasource.js" + new URL(import.meta.url).search, import.meta.url).href); let old;
  const saved = await L.readAndWrite(L.haSource(() => h), KEY, (v) => {   // no answer throws: nothing is written over
    const all = clean(v), next = fn(old = all[id] || {}); if (next) all[id] = next; else delete all[id];
    return { write: { format: 1, entities: clean({ entities: all }) } };
  });
  const c = homes.get(homeKey(h)); if (c) c.set = saved.entities; tell(); return old;
}
export async function savePicture(h, id, blob) {
  admin(h); if (!blob || !/^image\/(webp|png)$/.test(blob.type)) throw new Error("the image could not be encoded");
  if (blob.size > MAX_BYTES) throw new Error("the image is too large");
  const rnd = [...crypto.getRandomValues(new Uint8Array(12))].map((n) => (n % 36).toString(36)).join("");   // no name in it: a file name is seen in more places than a picture
  const media = await loadUp(h, FOLDER, blob, `person_${rnd}.${blob.type === "image/png" ? "png" : "webp"}`);
  if (!MEDIA_RE.test(media)) throw new Error("unexpected response from HA");
  let old; try { old = await change(h, id, () => ({ use: "own", media })); } catch (e) { await takeAway(h, media); throw e; }
  if (old.media) await takeAway(h, old.media);
}
export const setUse = (h, id, use) => change(h, id, (x) => ({ ...x, use }));
export async function removePicture(h, id) { const old = await change(h, id, (x) => (x.use === "icon" ? { use: "icon" } : null)); if (old.media) await takeAway(h, old.media); }
