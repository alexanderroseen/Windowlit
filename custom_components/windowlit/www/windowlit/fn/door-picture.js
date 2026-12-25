// One small picture per outer door in Security overview, for administrators: from the camera that sees the space in front of the door best.
// Two kinds, never mixed up. "fetched 14:03" is what the camera answered when the panel asked. "recorded 13:20, when it changed" is from the
// camera's own recording; only Reolink offers it (Home Assistant 2026.12: /api/reolink/thumbnail, the first key frame within 10 seconds).
import { esc } from "./text.js";
import { say, hhmm } from "./lang.js";
import { obstacle } from "./rays.js";
import { readCameras } from "./camera-data.js";
import { canSe, deadText } from "./camera-live.js";
import { camerasNow, doorSpots, indoors, bestView } from "./camera-coverage.js";
import { heading, reading, directionTo, turn } from "./camera-aim.js";
import { mowAt } from "./clip.js";

const AT_ONCE = 2, TICK = 3000, OLD = 60e3, TIMEOUT = 15e3, SAVED_AFTER = 90e3, APART = 5, SIZE = "width=320&height=180";
// These answer with a picture they saved earlier and do not say from when, or with a drawing: no time can be given, so no picture is shown.
const SAVED = new Set(["abode", "august", "blink", "demo", "local_file", "nest", "prosegur", "push", "ring", "skybell", "verisure", "xthings_cloud", "yale", "yi"]);
const DEAD = ["unavailable", "unknown"];
const two = (n) => String(n).padStart(2, "0"), stamp = (d) => `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
const when = (h, ms) => { const d = new Date(ms); return (d.toDateString() === new Date().toDateString() ? "" : `${d.getDate()}/${d.getMonth() + 1} `) + hhmm(h, d); };

export const CSS = `
  .sgsak .sgk-dorr{flex:none;width:clamp(136px,calc(var(--sg-fs) * 8.5),50%)}
  .sgsak .sgk-dorr:empty,.sgsak:not(:has(.sgk-dorr button)) .sgk-dorrnot{display:none}
  .sgsak li[data-door]>span{flex:1 1 0;min-width:min-content}
  .sgsak .sgk-dorr>*{box-sizing:border-box;width:100%;margin:0;font-size:calc(var(--sg-fs) * .86);line-height:1.3;overflow-wrap:anywhere}
  .sgsak .sgk-dorr p{padding:6px 8px;border:1px dashed var(--sg-kant);border-radius:var(--sg-r);color:var(--sg-text-2)}
  .sgsak .sgk-dorr button{display:block;padding:0 0 6px;overflow:hidden;text-align:start}
  .sgsak .sgk-dorr img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;margin-bottom:4px}
  .sgsak .sgk-dorr button span{display:block;padding:0 8px}
`;

/** Can be turned, so the saved aim says nothing about where it looks now. */
export const turns = (c) => !!(c.position || (c.ptz && (Object.keys(c.ptz.arrows || {}).length || c.ptz.preset)));

/** The camera for a door: { c } · { c, why: "silent" | "turned" } when the only ones that would see it do not answer, or can be turned and do not say how · null. */
export function choose(k, names) {
  const h = k._hassLive || k._hass, spots = doorSpots(k, names); if (!spots.length) return null;
  const cams = camerasNow(k, false).filter((c) => canSe(k, c) && !(c.fresh && !c.moved) && !indoors(k, c) && !SAVED.has(((h.entities || {})[c.image] || {}).platform));
  if (!cams.length) return null;
  const occ = obstacle(k), best = (list) => bestView(occ, list, spots), unsure = (c) => turns(c) && heading(c.heading, reading(h, c)) == null;
  const silent = (c) => { const s = h.states[c.image]; return !s || DEAD.includes(s.state); }, sure = cams.filter((c) => !unsure(c));
  let c = best(sure.filter((x) => !silent(x))); if (c) return { c };
  c = best(sure.filter(silent)); if (c) return { c, why: "silent" };
  c = best(cams.filter(unsure)); return c ? { c, why: "turned" } : null;
}

export class DoorPictures {
  /** doors(): [{ ent, nameLabel, names, t, state }] */
  constructor(k, active, doors) { this.k = k; this.active = active; this.doors = doors; this.nr = 0; this.on = false; this.reset(); }
  reset() { this.items = new Map(); this.busy = new Map(); this.picks = new Map(); this.rows = new Map(); this.seen = new Set(); }
  get h() { return this.k._hassLive || this.k._hass; }
  allowed() { const k = this.k; return this.active() && k._timeT == null && k.isAdmin() && !k._childMode() && k.isConnected !== false; }

  /** The list has been drawn: fill it, and watch which rows are in sight. */
  paint(root) {
    if (!root || !this.allowed()) return this.stop();
    if (!this.on) { this.on = true; const nr = ++this.nr; this.timer = setInterval(() => this.tick(), TICK); if (!this.k._cctvMode) readCameras(this.k).then(() => nr === this.nr && this.tick()).catch(() => {}); }
    if (this.io) this.io.disconnect(); this.rows.clear();
    const watch = globalThis.IntersectionObserver; this.io = watch ? new watch((list) => this.sight(list)) : null;
    for (const row of root.querySelectorAll("[data-door]")) { this.rows.set(row.dataset.door, row); if (this.io) this.io.observe(row); else this.seen.add(row.dataset.door); }
    for (const e of this.seen) if (!this.rows.has(e)) this.seen.delete(e);
    this.tick();
  }
  sight(list) {
    for (const x of list) {
      const e = x.target.dataset.door; if (this.rows.get(e) !== x.target) continue;
      if (!x.isIntersecting) { this.seen.delete(e); continue; }
      if (!this.seen.has(e)) { this.seen.add(e); const it = this.items.get(e); if (it && !it.then && Date.now() - it.at > OLD) it.again = 1; }
    }
    this.tick();
  }
  stop() {
    this.nr++; this.on = false; clearInterval(this.timer); if (this.io) this.io.disconnect(); this.io = null;
    for (const x of this.busy.values()) x.abort();
    for (const e of [...this.items.keys()]) this.drop(e);
    for (const row of this.rows.values()) this.fill(row, "");
    this.reset();
  }
  drop(e) { const it = this.items.get(e); if (it && it.url) URL.revokeObjectURL(it.url); this.items.delete(e); }

  tick() {
    if (!this.on) return;
    if (!this.allowed()) return this.stop();
    const list = this.doors().filter((d) => this.rows.has(d.ent)); this.list = new Map(list.map((d) => [d.ent, d]));
    for (const d of list) {
      const p = this.picks_(d); this.picks.set(d.ent, p);
      const it = this.items.get(d.ent); if (it && (!p || p.why || it.key !== this.key(d, p.c))) this.drop(d.ent);   // another camera, or the door has moved: the old picture says nothing any more
    }
    this.pump(); for (const d of list) this.draw(d);
  }
  // Looking for the best camera is only needed when a camera has been moved or turned, or has gone silent.
  picks_(d) {
    const k = this.k, S = this.h.states, sig = JSON.stringify([camerasNow(k, false).map((c) => [c.id, c.modeKey, c.goal, c.height, c.fov, c.range, c.moved, k.profileAllows(c.image), DEAD.includes((S[c.image] || {}).state), turns(c) && heading(c.heading, reading(this.h, c)) == null]), d.names]);
    const m = (this.memo ||= new Map()), was = m.get(d.ent); if (was && was.sig === sig && was.d === k._data) return was.p;
    const p = choose(k, d.names); m.set(d.ent, { sig, d: k._data, p }); return p;
  }
  /** The camera's own recording can tell how it looked then, if the camera always looks the same way. */
  recorded(d, c) { const h = this.h; return !this.noView && d.t > 0 && !turns(c) && ((h.entities || {})[c.image] || {}).platform === "reolink" && !!h.callWS && !!h.fetchWithAuth; }
  key(d, c) { return [c.id, d.state, this.recorded(d, c) ? d.t : ""].join("|"); }
  /** On its way to another direction the camera shows something else. */
  still(c) { const dir = turns(c) ? heading(c.heading, reading(this.h, c)) : null; return !turns(c) || (dir != null && Math.abs(turn(dir - directionTo(c.modeKey, c.goal))) < APART); }

  pump() {
    if (globalThis.document && document.hidden) return;
    for (const [e, d] of this.list) {
      if (this.busy.size >= AT_ONCE) return;
      const p = this.picks.get(e), it = this.items.get(e);
      if (!p || p.why || !this.seen.has(e) || this.busy.has(e) || (it && !(it.again && Date.now() >= it.again)) || !this.still(p.c)) continue;
      this.fetch(d, p.c);
    }
  }
  async fetch(d, c) {
    const nr = this.nr, stopper = new AbortController(), key = this.key(d, c), late = setTimeout(() => stopper.abort(), TIMEOUT), start = Date.now(); this.busy.set(d.ent, stopper);
    let got = null;
    try { got = (this.recorded(d, c) && (await this.then(d, c, stopper.signal).catch(() => null))) || (await this.now(c, stopper.signal)); } catch (e) { }   // said in the row
    clearTimeout(late); if (nr !== this.nr) return;   // the panel was closed meanwhile
    this.busy.delete(d.ent);
    const p = this.picks.get(d.ent), fresh = this.list.get(d.ent), was = this.items.get(d.ent);
    if (this.allowed() && p && !p.why && p.c.id === c.id && fresh && this.key(fresh, p.c) === key && this.still(p.c)) {
      if (got) { this.drop(d.ent); this.items.set(d.ent, { key, at: got.at, then: got.then, url: URL.createObjectURL(got.blob), again: !got.then && this.recorded(d, c) && start - d.t < SAVED_AFTER ? d.t + SAVED_AFTER : 0 }); }   // the recording is not ready yet: asked once more
      else if (was && was.url) was.again = Date.now() + OLD;   // it says itself when it was fetched
      else this.items.set(d.ent, { key, at: Date.now(), again: Date.now() + OLD });
    }
    this.tick();
  }
  async now(c, signal) {
    const s = this.h.states[c.image], src = s && s.attributes && s.attributes.entity_picture; if (!src) return null;
    const r = await fetch(src + (src.includes("?") ? "&" : "?") + SIZE, { signal, cache: "no-store", referrerPolicy: "same-origin" });
    return this.image(r, { at: Date.now(), then: false });
  }
  async then(d, c, signal) {
    const h = this.h, x = (await mowAt(h, c, d.t, 1)).covered; if (!x || signal.aborted || d.t > x.end) return null;   // nothing was recorded just then
    const [, entry, channel] = x.id.slice(x.id.indexOf("FILE|")).split("|"), at = Math.max(d.t, x.start);
    const r = await h.fetchWithAuth(`/api/reolink/thumbnail/${encodeURIComponent(entry)}/${encodeURIComponent(channel)}/sub/${stamp(new Date(at))}`, { signal });
    if (r.status === 404) this.noView = true;   // an older Home Assistant
    return this.image(r, { at, then: true });
  }
  async image(r, v) { if (!r.ok) return null; const blob = await r.blob(); return blob.size && /^image\//.test(blob.type) ? { ...v, blob } : null; }

  draw(d) {
    const row = this.rows.get(d.ent), p = this.picks.get(d.ent), it = this.items.get(d.ent), h = this.h; if (!row) return;
    let html = "";
    if (p) {
      const a = p.c.nameLabel, note = (t, busy) => `<p${busy ? ' aria-busy="true"' : ""}>${esc(t)}</p>`;
      if (p.why === "silent") html = note(deadText(a, h.states[p.c.image], new Date(), h));
      else if (p.why === "turned") html = note(say("No picture: {a} can be turned, and its direction is not known.", { a }));
      else if (it && it.url) {
        const text = it.then ? say("recorded {k}, when it changed", { k: when(h, it.at) }) : say("fetched {k}", { k: when(h, it.at) });
        html = `<button type="button" data-act="live" data-id="${esc(p.c.id)}" data-key="door:${esc(d.ent)}" aria-label="${esc(`${d.nameLabel}: ${a}, ${text}. ${say("Live image from {a}", { a })}`)}"><img alt="" src="${it.url}"><span>${esc(a)}</span><span>${esc(text)}</span></button>`;
      } else if (it) html = note(say("{a} gave no picture.", { a }));
      else html = note(say("Fetching a picture from {a} …", { a }), true);
    }
    this.fill(row, html);
  }
  fill(row, html) {
    const spot = row.querySelector(".sgk-dorr"); if (!spot || (spot._html || "") === html) return;
    const root = spot.getRootNode && spot.getRootNode(), had = root && root.activeElement && spot.contains(root.activeElement);
    spot._html = html; spot.innerHTML = html;
    if (had) { const b = spot.querySelector("button"); if (b) b.focus({ preventScroll: true }); }
  }
}
