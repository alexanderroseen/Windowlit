// "Save what just happened" beside the live picture: Home Assistant records the camera to a file of its own. Fetched when the button is pressed.
// camera.record starts now. It has what was before only when the stream was already running, and at most about half a minute of it, so a whole last minute is never promised:
// the file is looked for afterwards, and the answer says how long it became, where it is, or why there is none (docs/CAMERA-RECORD.md).
import { canSe } from "./camera-live.js";
import { cameraStamp, link } from "./clip.js";
import { say, why } from "./lang.js";
import { isNo } from "./who-may.js";
import { stopMedia } from "./private-view.js";

export const DURATION = 30, LOOKBACK = 60, FOLDER = "windowlit";
const ROOT = "media-source://media_source", WAIT = 8000, busy = new Set();

/** Where Home Assistant may write, and nobody can fetch it without signing in: never the www folder. */
export function folderFor(config) {
  const base = String(config?.config_dir || "").replace(/[\\/]+$/, ""), dirs = (Array.isArray(config?.allowlist_external_dirs) ? config.allowlist_external_dirs : [])
    .filter((d) => typeof d === "string" && /^([a-z]:)?[\\/]./i.test(d) && !/[{}%#]/.test(d)).map((d) => d.replace(/[\\/]+$/, ""))   // the file name is a template in Home Assistant
    .filter((d) => d !== base && !/(^|[\\/])www([\\/]|$)/i.test(d));
  return dirs.find((d) => /[\\/]media$/i.test(d)) || dirs[0] || null;
}
export function fileFor(h, image, now = Date.now()) {
  const dir = folderFor(h.config); if (!dir) return null;
  const s = cameraStamp(h, now), name = `${image.slice(7)}-${s.slice(0, 8)}-${s.slice(8)}.mp4`, sep = dir.includes("\\") ? "\\" : "/";
  return { name, path: [dir, FOLDER, name].join(sep) };
}

const browse = (h, id) => h.callWS({ type: "media_source/browse_media", media_content_id: id }).then((r) => r?.children || []);
/** The file in the media list: { id }, null when it is not there, undefined when that cannot be known from here. */
export async function find(h, name) {
  const is = (l, w) => l.find((x) => x && x.title === w);
  try {
    const top = await browse(h, ROOT), rooms = [top];
    if (!is(top, FOLDER)) for (const d of top.filter((x) => x?.media_content_id && x.can_expand !== false).slice(0, 6)) rooms.push(await browse(h, d.media_content_id).catch(() => []));
    const dirs = rooms.map((l) => is(l, FOLDER)).filter(Boolean); if (!dirs.length) return undefined;
    for (const d of dirs) { const f = is(await browse(h, d.media_content_id), name); if (f) return { id: f.media_content_id }; }
    return null;
  } catch (e) { return undefined; }
}
/** How long it became, in seconds. 0 when the browser cannot tell. */
export async function seconds(h, id) {
  let v; try {
    const url = await link(h, id); v = document.createElement("video"); v.preload = "metadata"; v.muted = true;
    return await new Promise((ok) => { const end = setTimeout(() => ok(0), WAIT), done = (n) => { clearTimeout(end); ok(n); }; v.onloadedmetadata = () => done(Number.isFinite(v.duration) ? Math.round(v.duration) : 0); v.onerror = () => done(0); v.src = url; });
  } catch (e) { return 0; } finally { stopMedia(v); }
}

const NO = { path_not_allowed: "Home Assistant may not write to {a}. Add the folder under media_dirs or allowlist_external_dirs in configuration.yaml and restart.", already_recording: "The camera is already being recorded. Try again in a while.", record_not_supported: "{b} cannot be recorded: it gives Home Assistant no video stream." };
function reason(e, a, b) {
  if (isNo(e) || e?.code === "unauthorized") return say("Your account in Home Assistant may not record {b}.", { b });
  const key = Object.keys(NO).find((x) => e?.translation_key === x) || (/not support/i.test(e?.message || "") ? "record_not_supported" : /already/i.test(e?.message || "") ? "already_recording" : /allowed|allowlist|path/i.test(e?.message || "") ? "path_not_allowed" : "");
  return key ? say(NO[key], { a, b }) : say("Nothing was saved: {a}.", { a: why(e).replace(/\.$/, "") });
}

/** tell(text): while it is going on. Resolves with { ok, text }, or null when this screen may not see it any longer. */
export async function save(k, c, tell = () => {}) {
  const live = () => k._hassLive || k._hass, may = () => canSe(k, c) && k._timeT == null && !k._fn?.only?.(); if (!may()) return null;
  if (busy.has(c.image)) return { ok: false, text: say("Already saving from {a}.", { a: c.nameLabel }) };
  const f = fileFor(live(), c.image);
  if (!f) return { ok: false, text: say("Home Assistant has no private folder to save in. Add one under media_dirs in configuration.yaml and restart. The public folder www is never used.") };
  busy.add(c.image); tell(say("Saving from {a}. It takes half a minute.", { a: c.nameLabel }));
  try {
    let no = null; const ok = await k._control.service("camera", "record", c.image, { filename: f.path, duration: DURATION, lookback: LOOKBACK }, { silent: true, refused: (e) => { no = e || new Error(); } });
    if (!may() || (!ok && !no)) return null;   // the card has said why itself, or a guest has come meanwhile
    if (!ok) return { ok: false, text: reason(no, f.path, c.nameLabel) };
    const got = await find(live(), f.name); if (!may()) return null;
    if (got === null) return { ok: false, text: say("Nothing was saved: Home Assistant was ready, but there is no file. {b} probably gave no picture.", { b: c.nameLabel }) };
    if (!got) return { ok: true, text: say("Home Assistant says that it is saved in {a}. That could not be checked from here.", { a: f.path }) };
    const n = await seconds(live(), got.id); if (!may()) return null;
    const where = n ? say("Saved, {n} seconds: {a}.", { n, a: f.path }) : say("Saved: {a}.", { a: f.path });
    return { ok: true, text: n && n <= DURATION + 3 ? `${where} ${say("It starts when you pressed. To get what was before, turn on Preload stream for the camera in Home Assistant.")}` : where };
  } finally { busy.delete(c.image); }
}
