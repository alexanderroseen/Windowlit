
import { stripHtml, bindStrip, timeKey } from "./time-strip.js";
import { esc } from "./text.js";   // not from overview.js: the doorbell on Home uses these clips, and a phone must not fetch the 3D engine for them
import { camera } from "./camera-data.js";
import { canSe } from "./camera-live.js";
import { cycle, hhmm, shortDate, t as tr } from "./lang.js";
import { dateHere, isoDay } from "./home-date.js";
import { homeTime, hourIn, minutesIn, sameDay } from "./night-hours.js";

import { stopMedia } from "./private-view.js";

export function clipsAllowed(k,c) {
  return !!(c && k.isAdmin() && canSe(k, c));
}

async function dayFor(k,c,t,h) {
  const [{bounds,cameraDay},{retrieveHistoryLog,entry}]=await Promise.all([import("./camera-day.js"),import("./time.js")]);
  if(!clipsAllowed(k,c)) return null;
  const now=Date.now(), {start,end}=bounds(t,zone(h),now);
  if(end<=start) return null;
  const sensors=Object.entries(c.sensors||{}).filter(([,id])=>k.profileAllows(id));
  const history=await retrieveHistoryLog(h,[c.image,...sensors.map(([,id])=>id)],start,end,false).catch(()=>null);
  const rows=id=>(history?.[id]||[]).map(entry);
  return recordings=>cameraDay({at:t,zone:zone(h),now,recordings,availability:rows(c.image),
    sensors:Object.fromEntries(sensors.map(([type,id])=>[type,rows(id)]))});
}
// The time zone is only said on a day when the clocks change, where 02:30 can come twice.
function dayClock(h,day) {
  const o={timeZone:zone(h)||undefined,hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:cycle(h)};
  const named=new Intl.DateTimeFormat(h.language||"en",{...o,timeZoneName:"short"});
  const name=t=>named.formatToParts(t).find(q=>q.type==="timeZoneName")?.value;
  return name(day.start)===name(day.end) ? new Intl.DateTimeFormat(h.language||"en",o) : named;
}
export function cameraDayHtml(h,day) {
  if(!day) return "";
  const time=dayClock(h,day);
  const names={offline:"Camera not responding",unrecorded:"No recording",unknown:"Coverage unknown"};
  const rows=[...day.gaps,...day.events].sort((a,b)=>a.start-b.start);
  const items=rows.map(q=>{
    const label=q.reason?tr(h,names[q.reason]):[tr(h,"Event"),...q.types.map(s=>tr(h,s))].join(" · ");
    return `<li><b>${esc(label)}</b> ${esc(time.format(q.start))}–${esc(time.format(q.end))}</li>`;
  });
  const max = day.end - day.start;
  const slider = max > 0 ? stripHtml(h, esc(tr(h, "Camera day")), max, 0, esc(time.format(day.start)), day.start, day.end, day.events.map(q => q.start - day.start)) : "";
  return `${slider}<output></output><button type="button" class="dayplay" hidden style="min-width:44px;min-height:44px">${esc(tr(h,"Play"))}</button><p>${esc(tr(h,"Events and gaps can overlap. A sensor event does not guarantee a recording."))}</p>
    <ol style="overflow-wrap:anywhere;padding:0;list-style:none">${items.join("")}</ol>`;
}

export function eventKey(day, key, value) {
  const max = day.end - day.start, marks = day.events.map(q => q.start - day.start);
  if (key === "ArrowRight" || key === "ArrowUp") return marks.find(n => n > value) ?? max;
  if (key === "ArrowLeft" || key === "ArrowDown") return marks.reverse().find(n => n < value) ?? 0;
  return timeKey(key, value, max, 1, 3600000);
}

const ROTATION = "media-source://reolink";
const TYPES = { motion: "motion", person: "person", people: "person", vehicle: "vehicle", animal: "animal", pet: "animal", "dog cat": "animal", visitor: "visitor", doorbell: "visitor", package: "package" };
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
// A camera names its files by its own clock, and that is the clock at home, whatever the screen and the profile say: 20261226213005.
const zone = (h) => h?.config?.time_zone || "";
const number = (h, s) => homeTime(h, `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)} ${s.slice(8, 10)}:${s.slice(10, 12)}`) + s.slice(12, 14) * 1000;
/** The same backwards: how the camera would write a time. */
export function cameraStamp(h, t) { const m = minutesIn(t, zone(h)), two = (n) => String(n).padStart(2, "0"); return isoDay(t, zone(h)).replace(/-/g, "") + two(Math.floor(m / 60)) + two(m % 60) + two(new Date(t).getSeconds()); }
const leaf = (h, id) => h.callWS({ type: "media_source/browse_media", media_content_id: id }).then((r) => (r && r.children) || []);

const cctvCache = new WeakMap();
async function camerasIMedia(h) {
  const key=h.connection||h;
  if (!cctvCache.has(key)) cctvCache.set(key,leaf(h,ROTATION).then(c=>Object.fromEntries(c.map(x=>[norm(x.title),x.media_content_id]))).catch(e=>{cctvCache.delete(key);throw e;}));
  return cctvCache.get(key);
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

// Use the same tolerance for the event button and the day strip.
function clipAt(items, at) {
  return items?.find(x => x.start - 5000 <= at && at <= x.end + 30000) || null;
}

export async function mowAt(h, cctv, t, count = 4, includeDay = false) {
  const m = await camerasIMedia(h), cam = m[norm(cctv.nameLabel)] || m[norm(cctv.id)];
  if (!cam) return { missing: true };
  let itemList = await todaysMow(h, cam, t);
  if (hourIn(t, zone(h)) < 1) itemList = (await todaysMow(h, cam, t - 3600e3).catch(() => [])).concat(itemList);
  const covered = clipAt(itemList, t);
  const near = itemList.filter((x) => x !== covered).sort((a, b) => Math.abs(a.start - t) - Math.abs(b.start - t)).slice(0, count - (covered ? 1 : 0));
  return { covered, mow: (covered ? [covered] : []).concat(near).sort((a, b) => a.start - b.start), theDay: itemList.length, ...(includeDay ? {recordings:itemList} : {}) };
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
  clear() { clearInterval(this.guard); stopMedia(this.el); this.pending = this.sourceCamera = null; this.nr++; this.v = null; this.el = null; }
  check() {
    if (!this.pending || clipsAllowed(this.k, this.pending)) return;
    this.clear();
    if (this.k._clipSheet === this) {
      this.k._clipSheet = null;
      if (this.k._sheet?.v?.id === "clip") this.k._sheet.close({ silent: true });
    } else this.draw();
  }
  when(ms) { const d = new Date(ms); return (sameDay(d, Date.now()) ? "" : `${shortDate(null, +d)} `) + hhmm(null, d); }

  async find(c, t) {
    this.clear();
    if (!clipsAllowed(this.k,c)) return;
    this.pending = c;
    this.guard = setInterval(() => this.check(), 1000);
    this.guard.unref?.();
    const nr = this.nr, h = this.k._hassLive || this.k._hass, name = c.nameLabel;
    this.v = { id: c.id, t, loading: true }; this.draw();
    try {
      const r = await mowAt(h, c, t, 4, true); if (nr !== this.nr || !clipsAllowed(this.k,c)) return;
      this.v = { id: c.id, t, mow: [], ...r };
      this.say(r.missing ? tr(h, "{name} has no recordings in Home Assistant.", { name }) : r.mow.length === 1 ? tr(h, "One clip from {name}.", { name }) : r.mow.length ? tr(h, "{n} clips from {name}.", { n: r.mow.length, name }) : tr(h, "No clips from {name} that day.", { name }));
      if (r.covered) return this.play(c, r.mow.indexOf(r.covered));
    } catch (e) {
      if (nr !== this.nr || !clipsAllowed(this.k,c)) return;
      this.v = { id: c.id, t, error: h && h.demo ? tr(h, "No clips in test mode.") : tr(h, "Could not fetch the clips from Home Assistant. Try again.") }; this.say(this.v.error);
    }
    this.draw();
  }

  async play(c, i) {
    if(!clipsAllowed(this.k,c) || this.id!==c.id) return;
    const K = this.v, x = K && K.mow && K.mow[i], h = this.k._hassLive || this.k._hass; if (!x) return;
    const nr = ++this.nr; stopMedia(this.el); this.el = null;
    if (K.playing === i) { K.playing = null; this.draw(); return this.say(tr(h, "The clip is closed.")); }
    K.playing = i; this.draw();
    const v = { name: c.nameLabel, time: this.when(x.start) };
    try {
      const url = await link(h, x.id); if (nr !== this.nr || !clipsAllowed(this.k,c)) return;
      const el = await player(h, url, tr(h, "Clip from {name} {time}", v), c.image); if (nr !== this.nr || !clipsAllowed(this.k,c)) return stopMedia(el);
      this.el = el; this.from = x === K.covered ? (K.t - x.start) / 1000 - 3 : 0;
      this.say(tr(h, "Playing the clip from {name} {time}.", v));
    } catch (e) { if (nr !== this.nr || !clipsAllowed(this.k,c)) return; K.playing = null; this.say(tr(h, "Could not play the clip. Try again.")); }
    this.draw();
  }

  html(c) {
    if(!this.v || this.id!==c.id || !clipsAllowed(this.k,c)) return "";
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
    return `<div class="ovklipp" role="group" aria-label="${esc(tr(h, "Clips from {name}", { name }))}">${inner}${K.loading ? "" : this.dayPanel(c,h,K)}</div>`;
  }

  dayPanel(c,h,K) {
    this.sourceCamera=c;
    return `<details class="camera-day"${K.expanded?" open":""}><summary style="min-height:44px;cursor:pointer">${esc(tr(h,"Camera day"))}</summary><div role="status">${cameraDayHtml(h,K.day)}</div></details>`;
  }

  // Opening a clip should only browse and resolve media. Ask for state history on expansion.
  wireDay(panel) {
    const K=this.v,c=this.sourceCamera;
    if(!panel || !K || !c || K.id!==c.id) return;
    const wire = () => {
      const day = K.day, range = panel.querySelector?.(".daystrip");
      if (!range || !day || !clipsAllowed(this.k,c)) return;
      const h = this.k._hass;
      const time = dayClock(h,day);
      const select = n => {
        if (this.v !== K || !clipsAllowed(this.k,c)) return;
        const at = day.start + n, event = day.events.find(q => q.start <= at && at < q.end);
        const gap = day.gaps.find(q => q.start <= at && at < q.end);
        const label = [time.format(at), ...(event?.types || []).map(s => tr(h,s)),
          gap && tr(h, { offline:"Camera not responding", unknown:"Coverage unknown", unrecorded:"No recording" }[gap.reason])].filter(Boolean).join(" · ");
        K.cursor = n; range.value = n;
        range.setAttribute("aria-valuenow", n);
        range.setAttribute("aria-valuetext", label);
        panel.querySelector("output").textContent = label;
        const button = panel.querySelector(".dayplay");
        const recording = clipAt(K.recordings, at);
        button.hidden = !recording;
        button.onclick = () => {
          if (!recording || this.v !== K || !clipsAllowed(this.k,c)) return;
          if (!K.mow.includes(recording)) K.mow = [recording, ...K.mow.slice(0, 3)];
          K.covered = recording; K.t = at; K.playing = null;
          this.play(c, K.mow.indexOf(recording));
        };
      };
      bindStrip(range, select, (key, value) => eventKey(day, key, value));
      select(K.cursor ?? Math.max(0, Math.min(day.end - day.start, K.t - day.start)));
    };
    if (K.day) wire();
    const show=async()=>{
      if(this.v!==K || !clipsAllowed(this.k,c)) return;
      K.expanded=panel.open;
      if(!panel.open || K.day) return;
      const h=this.k._hassLive||this.k._hass, slot=panel.lastElementChild;
      slot.setAttribute("aria-busy","true");
      slot.textContent=tr(h,"Loading …");
      K.request??=dayFor(this.k,c,K.t,h).catch(()=>null);
      const make=await K.request;
      if(this.v!==K || !clipsAllowed(this.k,c)) return;
      K.day=make?.(K.recordings??null);
      slot.innerHTML=K.day ? cameraDayHtml(h,K.day) : esc(tr(h,"Coverage unknown"));
      slot.removeAttribute("aria-busy");
      wire();
    };
    panel.ontoggle=show;
    if(panel.open) show();
  }

  /** The player is moved into the freshly drawn list, so that a redraw does not start it again. */
  place(root) {
    this.wireDay(root?.querySelector(".camera-day"));
    const spot = root && root.querySelector(".ovklippspel"), el = this.el; if (!spot || !el) return;
    spot.append(el);
    const from = this.from; this.from = 0; if (!(from > 0)) return;
    if (el.tagName === "VIDEO") return jumpTo(el, from);
    Promise.resolve(el.updateComplete).then(() => jumpTo(el.shadowRoot && el.shadowRoot.querySelector("video"), from)).catch(() => {});
  }
}

/** Time travel: a press on a camera event opens the clip from that moment in the sheet. Administrators only, as in Cameras. */
export async function openClip(k, id, t) {
  const c = camera(k, id), sheet = k._sheet; if (!c || !sheet || !clipsAllowed(k,c)) return false;
  let el = null;
  const draw = () => {
    if (!el) return;
    const f = k.shadowRoot && k.shadowRoot.activeElement, nr = f && el.contains(f) ? f.dataset.nr : null;
    el.innerHTML = clips.html(c); clips.place(el);
    if (nr != null) { const b = el.querySelector(`[data-nr="${nr}"]`); if (b) b.focus({ preventScroll: true }); }
  };
  const clips = new Clips(k, draw, (text) => { if (el) sheet.status(text); });
  clips.pending = c;
  clips.v = { id, t, loading: true };
  const last = k._clipSheet; if (last) last.clear();
  k._clipSheet = clips;
  const open = await sheet.openUp({ id: "clip", title: c.nameLabel, close: () => { clips.clear(); el = null; if (k._clipSheet === clips) k._clipSheet = null; },
    draw: (inner) => { if (k._clipSheet !== clips || !clipsAllowed(k,c)) { if (sheet.v?.id === "clip") sheet.close({ silent: true }); return; } inner.innerHTML = `<div class="sgkam"></div>`; el = inner.firstElementChild; el.onclick = (e) => { const b = e.target.closest("button[data-nr]"); if (b) clips.play(c, Number(b.dataset.nr)); }; draw(); } });
  clips.check();
  if (!open || k._clipSheet !== clips || !clipsAllowed(k,c)) return false;
  await clips.find(c, t);
  return true;
}
