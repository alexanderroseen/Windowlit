
import { esc, kl } from "../overview.js";
import { camera } from "./camera-data.js";
import { canSe } from "./camera-live.js";
import { shortDate, t as tr } from "./lang.js";
import { dateHere, isoDay } from "./home-date.js";
import { homeTime, hourIn, minutesIn, sameDay } from "./night-hours.js";

const ROTATION = "media-source://reolink";
const TYPES = { motion: "motion", person: "person", people: "person", vehicle: "vehicle", animal: "animal", pet: "animal", "dog cat": "animal", visitor: "visitor", doorbell: "visitor", package: "package" };
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
// A camera names its files by its own clock, and that is the clock at home, whatever the screen and the profile say: 20261226213005.
const zone = (h) => h?.config?.time_zone || "";
const number = (h, s) => homeTime(h, `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)} ${s.slice(8, 10)}:${s.slice(10, 12)}`) + s.slice(12, 14) * 1000;
/** The same backwards: how the camera would write a time. */
export function cameraStamp(h, t) { const m = minutesIn(t, zone(h)), two = (n) => String(n).padStart(2, "0"); return isoDay(t, zone(h)).replace(/-/g, "") + two(Math.floor(m / 60)) + two(m % 60) + two(new Date(t).getSeconds()); }
const leaf = (h, id) => h.callWS({ type: "media_source/browse_media", media_content_id: id }).then((r) => (r && r.children) || []);

let cctvCache = null;
async function camerasIMedia(h) {
  if (!cctvCache) cctvCache = leaf(h, ROTATION).then((c) => Object.fromEntries(c.map((x) => [norm(x.title), x.media_content_id]))).catch((e) => { cctvCache = null; throw e; });
  return cctvCache;
}

function types(title) {
  const t = String(title).replace(/^\S+\s+\S+\s*/, "").toLowerCase(), out = [];
  for (const [en, sv] of Object.entries(TYPES)) if (t.includes(en) && !out.includes(sv)) out.push(sv);
  const prec = out.filter((x) => x !== "motion");
  return prec.length ? prec : ["motion"];
}

async function todaysMow(h, cam, t) {
  const d = dateHere(t, zone(h)), res = cam.replace("/CAM|", "/RES|") + "|sub";
  const day = `${res.replace("/RES|", "/DAY|")}|${d.getFullYear()}|${d.getMonth() + 1}|${d.getDate()}`;
  const filer = (await leaf(h, day)).filter((x) => x.media_content_id.includes("/FILE|"));
  return filer.map((x) => { const p = x.media_content_id.split("|"); return { id: x.media_content_id, start: number(h, p[p.length - 2]), end: number(h, p[p.length - 1]), types: types(x.title) }; })
    .filter((x) => Number.isFinite(x.start)).sort((a, b) => a.start - b.start);
}

export async function mowAt(h, cctv, t, count = 4) {
  const m = await camerasIMedia(h), cam = m[norm(cctv.nameLabel)] || m[norm(cctv.id)];
  if (!cam) return { missing: true };
  let itemList = await todaysMow(h, cam, t);
  if (hourIn(t, zone(h)) < 1) itemList = (await todaysMow(h, cam, t - 3600e3).catch(() => [])).concat(itemList);
  const covered = itemList.find((x) => x.start - 5e3 <= t && t <= x.end + 30e3) || null;
  const near = itemList.filter((x) => x !== covered).sort((a, b) => Math.abs(a.start - t) - Math.abs(b.start - t)).slice(0, count - (covered ? 1 : 0));
  return { covered, mow: (covered ? [covered] : []).concat(near).sort((a, b) => a.start - b.start), theDay: itemList.length };
}
export const link = (h, id) => h.callWS({ type: "media_source/resolve_media", media_content_id: id, expires: 3600 }).then((r) => r.url);



async function hlsPlayer(cctvEnt) {
  if (customElements.get("ha-hls-player")) return true;
  try {
    const hj = window.loadCardHelpers && await window.loadCardHelpers();
    if (hj && cctvEnt) hj.createCardElement({ type: "picture-entity", entity: cctvEnt, camera_view: "live", show_name: false, show_state: false });
    await Promise.race([customElements.whenDefined("ha-hls-player"), new Promise((r) => setTimeout(r, 4000))]);
  } catch (e) {   }
  return !!customElements.get("ha-hls-player");
}
export async function player(h, url, label, cctvEnt) {
  const hls = /\.m3u8/.test(url);
  if (hls && await hlsPlayer(cctvEnt)) {
    const p = document.createElement("ha-hls-player");
    Object.assign(p, { hass: h, url, controls: true, muted: true, autoPlay: true, playsInline: true, allowExoPlayer: false });
    p.setAttribute("aria-label", label); p.className = "ovkamera";
    return p;
  }
  if (hls && !document.createElement("video").canPlayType("application/vnd.apple.mpegurl")) throw new Error("no HLS player");
  const v = document.createElement("video");
  Object.assign(v, { src: url, controls: true, muted: true, autoplay: true, playsInline: true, preload: "metadata" });
  v.setAttribute("aria-label", label); v.className = "ovkamera";
  return v;
}

// A long recording starts at the moment it is about. Only when the player can reach it; otherwise it plays from the beginning.
export function jumpTo(v, seconds) {
  if (!v || !(seconds > 10)) return;
  const on = ["loadedmetadata", "durationchange", "progress"], done = () => { for (const n of on) v.removeEventListener(n, go); };
  const go = () => { const r = v.seekable; if (v.currentTime > 5) return done(); if (r && r.length && r.end(r.length - 1) > seconds) { done(); v.currentTime = seconds; } };
  for (const n of on) v.addEventListener(n, go);
  go();
}

/** The clips of one camera around a moment, with the player. Cameras and Time travel show the same list. */
export class Clips {
  constructor(k, draw, say) { this.k = k; this.draw = draw; this.say = say; this.nr = 0; this.v = null; this.el = null; }
  get id() { return this.v && this.v.id; }
  clear() { this.nr++; this.v = null; this.el = null; }
  when(ms) { const d = new Date(ms); return (sameDay(d, Date.now()) ? "" : `${shortDate(null, +d)} `) + kl(d); }

  async find(c, t) {
    this.clear();
    const nr = this.nr, h = this.k._hassLive || this.k._hass, name = c.nameLabel;
    this.v = { id: c.id, t, loading: true }; this.draw();
    try {
      const r = await mowAt(h, c, t); if (nr !== this.nr) return;
      this.v = { id: c.id, t, mow: [], ...r };
      this.say(r.missing ? tr(h, "{name} has no recordings in Home Assistant.", { name }) : r.mow.length === 1 ? tr(h, "One clip from {name}.", { name }) : r.mow.length ? tr(h, "{n} clips from {name}.", { n: r.mow.length, name }) : tr(h, "No clips from {name} that day.", { name }));
      if (r.covered) return this.play(c, r.mow.indexOf(r.covered));
    } catch (e) {
      if (nr !== this.nr) return;
      this.v = { id: c.id, t, error: h && h.demo ? tr(h, "No clips in test mode.") : tr(h, "Could not fetch the clips from Home Assistant. Try again.") }; this.say(this.v.error);
    }
    this.draw();
  }

  async play(c, i) {
    const K = this.v, x = K && K.mow && K.mow[i], h = this.k._hassLive || this.k._hass; if (!x) return;
    const nr = ++this.nr; this.el = null;
    if (K.playing === i) { K.playing = null; this.draw(); return this.say(tr(h, "The clip is closed.")); }
    K.playing = i; this.draw();
    const v = { name: c.nameLabel, time: this.when(x.start) };
    try {
      const url = await link(h, x.id); if (nr !== this.nr) return;
      const el = await player(h, url, tr(h, "Clip from {name} {time}", v), c.image); if (nr !== this.nr) return;
      this.el = el; this.from = x === K.covered ? (K.t - x.start) / 1000 - 3 : 0;
      this.say(tr(h, "Playing the clip from {name} {time}.", v));
    } catch (e) { if (nr !== this.nr) return; K.playing = null; this.say(tr(h, "Could not play the clip. Try again.")); }
    this.draw();
  }

  html(c) {
    const K = this.v, h = this.k._hass, name = c.nameLabel, time = this.when(K.t), p = (s, v) => `<p class="ovs">${esc(tr(h, s, v))}</p>`;
    let inner;
    if (K.loading) inner = `<p class="ovs" aria-busy="true">${esc(tr(h, "Looking for clips from {name} around {time} …", { name, time }))}</p>`;
    else if (K.error) inner = `<p class="ovs">${esc(K.error)}</p>`;
    else if (K.missing) inner = p("{name} has no recordings in Home Assistant (the memory card does not appear in the media library).", { name });
    else if (!K.mow.length) inner = p("No clips from {name} that day.", { name });
    else {
      inner = (K.covered ? p("Clips around {time}. What was going on then plays:", { time }) : p("No clip at {time}. The nearest ones:", { time })) + `<span class="ovk-in">` + K.mow.map((x, i) => {
        const s = Math.max(1, Math.round((x.end - x.start) / 1000)), txt = `${this.when(x.start)} · ${s < 90 ? tr(h, "{n} s", { n: s }) : tr(h, "{n} min", { n: Math.round(s / 60) })} · ${x.types.map((y) => tr(h, y)).join(", ")}`;
        return `<button type="button" data-act="klippspela" data-id="${esc(c.id)}" data-nr="${i}" aria-pressed="${K.playing === i}">${esc(txt)}</button>`;
      }).join("") + `</span>` + (K.playing != null ? `<div class="ovklippspel"></div>` : "") + p("From the camera's memory card, in low resolution. Not saved anywhere else.");
    }
    return `<div class="ovklipp" role="group" aria-label="${esc(tr(h, "Clips from {name}", { name }))}">${inner}</div>`;
  }

  /** The player is moved into the freshly drawn list, so that a redraw does not start it again. */
  place(root) {
    const spot = root && root.querySelector(".ovklippspel"), el = this.el; if (!spot || !el) return;
    spot.append(el);
    const from = this.from; this.from = 0; if (!(from > 0)) return;
    if (el.tagName === "VIDEO") return jumpTo(el, from);
    Promise.resolve(el.updateComplete).then(() => jumpTo(el.shadowRoot && el.shadowRoot.querySelector("video"), from)).catch(() => {});
  }
}

/** Time travel: a press on a camera event opens the clip from that moment in the sheet. Administrators only, as in Cameras. */
export async function openClip(k, id, t) {
  const c = camera(k, id), sheet = k._sheet; if (!c || !sheet || !k.isAdmin() || !canSe(k, c)) return false;
  let el = null;
  const draw = () => {
    if (!el) return;
    const f = k.shadowRoot && k.shadowRoot.activeElement, nr = f && el.contains(f) ? f.dataset.nr : null;
    el.innerHTML = clips.html(c); clips.place(el);
    if (nr != null) { const b = el.querySelector(`[data-nr="${nr}"]`); if (b) b.focus({ preventScroll: true }); }
  };
  const clips = new Clips(k, draw, (text) => { if (el) sheet.status(text); });
  clips.v = { id, t, loading: true };
  const last = k._clipSheet; if (last) last.clear();
  k._clipSheet = clips;
  const open = await sheet.openUp({ id: "clip", title: c.nameLabel, close: () => { clips.clear(); el = null; if (k._clipSheet === clips) k._clipSheet = null; },
    draw: (inner) => { inner.innerHTML = `<div class="sgkam"></div>`; el = inner.firstElementChild; el.onclick = (e) => { const b = e.target.closest("button[data-nr]"); if (b) clips.play(c, Number(b.dataset.nr)); }; draw(); } });
  if (!open || k._clipSheet !== clips) return false;
  await clips.find(c, t);
  return true;
}
