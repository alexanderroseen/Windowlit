// The quick card's pictures follow the home by themselves: one resting computer of an administrator draws them again after a change.
// Every picture is drawn and uploaded before the first one is exchanged, so a stopped job leaves the old set as it was.
import { setKey } from "./quick-files.js";
import { t, say } from "./lang.js";
import { seenRooms } from "./quick-areas.js";
import { looseThings, trackedCars } from "./movable.js";
import { LOOK_KEY, homeThemes, picturesOf } from "./themes.js";

export const JOB_KEY = "sg_snabbkort_jobb";
const LOOK = 6;                       // raise when the drawing rules change: every home gets new pictures once
export const TICK_MS = 30e3, REST_MS = 120e3, CALM_MS = 120e3;   // look this often · nobody has touched the screen · the home has stayed the same
const LEASE_MS = 10 * 60e3, SETTLE_MS = 3000;                    // a screen that disappears blocks the others this long · time for two claims to meet
const OLD_MS = 25 * 3600e3;                                      // an open quick card has links to the old files that last 24 hours
const DAY_MS = 24 * 3600e3, PER_DAY = 6, SLOW_MS = 4000, SLOW_DAYS = 30, SLOW_KEY = "sg_snabb_slow";
const TOUCH = ["pointerdown", "pointermove", "wheel", "keydown", "touchstart"];

// What is saved in Home Assistant and changes what the pictures show. States (lit, open, weather), cameras, Zigbee, the network and the car do not.
const SEEN = ["sg_planritning", "sg_foremal", "sg_katalog", "sg_mobelblock", "sg_regler", "sg_lampor_pos", "sg_utelampor_pos", "sg_lampmodell", "sg_lamp_ljus", "sg_lampfolj",
  "sg_plant_strings", "sg_vaxter", "sg_vaxt_pos", "sg_vrid", "sg_ytor", "sg_dolda", "sg_omraden", "sg_namn"];
const HOUSE_NOT = /^(_.*|nameLabel|name_en|desc|description|note|own|entityList|cameras|sensors|robots?|network|zigbee|places|views|exampleHouse)$/, STORED_NOT = /^(_.*|by|saved|changed|updated)$/;
const OTHER_DEVICE = /"(?!light\.)[a-z_]+\.[a-z0-9_]+"/, LIGHT = /"light\.[a-z0-9_]+"/;
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const pick = (v, ok) => Object.fromEntries(Object.entries(obj(v)).filter(([k]) => ok(k)));
const KEEP = {
  sg_namn: (v) => pick(v, (k) => /^rum(del)?:/.test(k)),            // the names of the rooms are written on the picture
  sg_dolda: (v) => pick(v, (k) => !/^(ent|zb):/.test(k)),
  sg_planritning: (v) => v && { ...v, names: (v.room || v.rooms || []).map((r) => r && [r.id, r.nameLabel, r.name_en]), devices: (v.devices || []).filter((d) => { const s = JSON.stringify(d); return LIGHT.test(s) || !OTHER_DEVICE.test(s); }) },
};

function canonical(v, not) {
  if (typeof v === "number") return String(Math.round(v * 1e4) / 1e4);
  if (Array.isArray(v)) return "[" + v.map((x) => canonical(x, not)).join() + "]";
  if (!v || typeof v !== "object") return JSON.stringify(v ?? null);
  return "{" + Object.keys(v).filter((k) => !not.test(k) && v[k] != null && typeof v[k] !== "function").sort().map((k) => k + ":" + canonical(v[k], not)).join() + "}";
}
function hash(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(16).padStart(8, "0") + (a >>> 0).toString(16).padStart(8, "0");
}
// A thing with two places is drawn where it is now, but the pictures have it in both: the house is the same when it has moved.
const unmoved = (d) => (d?.object?.some?.((o) => o && "at" in o) ? { ...d, object: d.object.map((o) => (o && "at" in o ? { ...o, d: o.first || o.d, at: undefined, first: undefined } : o)) } : d);
// One word for everything the pictures show. A key that cannot be read throws: an unknown home must never look like a changed one.
export async function signature(k) {
  const saved = await Promise.all(SEEN.map(async (n) => { const v = await k._readOut(n), x = v == null || !KEEP[n] ? v : KEEP[n](v); return x == null || (typeof x === "object" && !Object.keys(x).length) ? null : x; }));
  const rooms = (k._data || {}).room || [], cut = seenRooms(rooms).size < rooms.filter((r) => Array.isArray(r.box)).length ? "one storey " : "";   // drawn with every storey in one picture before: once more
  const lines = k._lampM || k._lampFm ? (await import("./quick-render.js")).hasLines(k) : false;   // saved before the pictures knew where a strip runs: once more, and only in a home that has one
  const { connectedOnWalls } = await import("./wall-items.js"), things = { ...(k._data || {}).planItems, ...k._fmStorage }, low = connectedOnWalls(k._data || {}, rooms, (n) => (things[n] || {}).type).length > 0;   // drawn before those were lowered with their walls: once more, and only in a home that has one
  const sharp = picturesOf(homeThemes(await k._readOut(LOOK_KEY))).join();   // the themes of the home are sharp when somebody zooms in: another theme, another drawing. The ordinary colours need none
  return hash(LOOK + cut + canonical(unmoved(k._data), HOUSE_NOT) + (lines ? "lines" : "") + (low ? "low" : "") + sharp + canonical(saved, STORED_NOT) + (trackedCars(k).length ? "cars" : "") + (looseThings(k).some((c) => c.thing || !c.own) ? "things" : ""));
}

const job = (v) => { const o = obj(v); return { ...o, pending: o.pending || [], trash: o.trash || [], runs: o.runs || [] }; };
export const readJob = async (k) => job(await k._readOut(JOB_KEY));
const change = (k, f) => k._others(JOB_KEY, (v) => { const j = job(v), r = f(j); return { write: r === false ? null : j }; });
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Two screens can write at the same moment and the last one wins: read again after a while and see whose claim it is.
async function claim(k, me, now, settle) {
  let free = false;
  await change(k, (j) => { free = !j.by || j.by === me || !(j.until > now()); if (!free) return false; j.by = me; j.until = now() + LEASE_MS; });
  if (!free) return false;
  await wait(settle);
  return (await readJob(k)).by === me;
}

async function inUse(k, sets) {
  const out = new Set();
  for (const [set, orient] of [...sets, ["rooms", "landscape"]]) for (const m of Object.values(obj(obj(await k._readOut(setKey(set, orient))).filer))) out.add(m);
  return out;
}
// Files of a job that never finished, and old pictures nobody can have open any longer. A file a picture set points at is never taken.
async function tidy(k, M, now, sets) {
  const j = await readJob(k), old = j.trash.filter((x) => now() - x.t > OLD_MS), files = [...j.pending, ...old.flatMap((x) => x.files)];
  if (!files.length) return;
  const used = await inUse(k, sets), h = k._hassLive || k._hass;
  for (const f of files) if (!used.has(f)) await M.takeAway(h, f);
  await change(k, (v) => { v.pending = v.pending.filter((f) => !files.includes(f)); v.trash = v.trash.filter((x) => now() - x.t <= OLD_MS); });
}

const FOLDER = "media-source://media_source/local/sgbild/";
const stopped = (signal) => { if (signal && signal.aborted) throw new DOMException("Cancelled", "AbortError"); };

// Uploads everything, then exchanges the sets one after another. If one cannot be written the earlier ones are put back.
async function saveAll(k, M, list, { me, now, signal, step }) {
  const h = k._hassLive || k._hass, stamp = newId(), sets = list.map((r) => ({ key: setKey(r.set, r.orient), room: r.room, filer: {}, files: [...r.filer].map(([n, blob]) => ({ n, blob, name: `${setKey(r.set, r.orient).replace("sg_", "")}-${r.room.modelRef || "x"}-${stamp}-${n}` })) }));
  const todo = sets.flatMap((s) => s.files.map((f) => ({ s, ...f }))), up = [], total = todo.length, old = [];
  await change(k, (j) => { j.pending = [...j.pending, ...todo.map((f) => FOLDER + f.name)]; j.until = now() + LEASE_MS; });
  try {
    const worker = async () => { for (let f; (f = todo.shift());) { stopped(signal); const id = await M.loadUp(h, "sgbild", f.blob, f.name); up.push(id); f.s.filer[f.n] = id; if (up.length % 10 === 0) step(say("Saving picture {a} of {b} …", { a: up.length, b: total })); } };
    const r = await Promise.allSettled([worker(), worker(), worker()]), bad = r.find((x) => x.status === "rejected"); if (bad) throw bad.reason;
    stopped(signal);
    if ((await readJob(k)).by !== me) throw new Error("another screen took over the pictures");
    for (const s of sets) {   // from here the job is finished whatever happens on the screen
      let before = null;
      await k._others(s.key, (v) => { before = JSON.parse(JSON.stringify(v || {})); old.push({ key: s.key, before }); return { write: { format: 1, modelRef: s.room.modelRef, created: s.room.created, room: s.room, filer: s.filer } }; });
    }
  } catch (e) {
    let back = true;
    for (const o of old) await k._others(o.key, () => ({ write: o.before })).catch(() => { back = false; });
    if (back) { for (const id of up) await M.takeAway(h, id); await change(k, (j) => { j.pending = []; }).catch(() => {}); }   // otherwise the next job tidies, file by file
    throw e;
  }
  return old.flatMap((o) => Object.values(o.before.filer || {}));
}

// One whole job: "done", or "busy" when another screen is already at it. Throws AbortError when it is stopped.
export async function runJob(k, o = {}) {
  const now = o.now || Date.now, me = (k._quickMe ||= newId()), step = o.step || (() => {}), R = o.render || await import("./quick-render.js"), M = o.media || await import("./media.js");
  if (!(await claim(k, me, now, o.settle ?? SETTLE_MS))) return "busy";
  let sign = null, kept = now(), keeping = null;
  // a large home on a slow computer draws for longer than the claim lasts: it is renewed for as long as pictures come
  const drawn = (text) => { step(text); if (now() - kept > LEASE_MS / 4) { kept = now(); keeping = change(k, (j) => { if (j.by !== me) return false; j.until = now() + LEASE_MS; }).catch(() => {}); } };
  try {
    stopped(o.signal);
    await tidy(k, M, now, R.SETS);
    sign = o.sign || await signature(k);
    const list = await R.renderAll(k, { signal: o.signal, step: drawn, wait: o.wait, close: o.close ?? (await import("./quick-close.js")).may() }); await keeping;
    const gone = await saveAll(k, M, list, { me, now, signal: o.signal, step });
    await change(k, (j) => { j.pending = []; j.done = { sign, t: now() }; j.failed = null; j.runs = [...j.runs.filter((x) => now() - x < DAY_MS), now()]; if (gone.length) j.trash.push({ t: now(), files: gone }); });
    return "done";
  } catch (e) {
    if (!(e && e.name === "AbortError") && sign) await change(k, (j) => { j.failed = { sign, t: now(), n: j.failed && j.failed.sign === sign ? j.failed.n + 1 : 1 }; }).catch(() => {});
    throw e;
  } finally { await keeping; await change(k, (j) => { if (j.by !== me) return false; j.by = null; j.until = 0; }).catch(() => {}); }
}

// Shall this change be drawn? "no", "yes", or "base": published pictures already show this home, so only the next change counts.
export function due(j, sign, now, hasPublished, hasSaved) {
  if (j.done && j.done.sign === sign) return "no";
  if (j.by && j.until > now) return "no";
  if (!j.done && hasPublished && !hasSaved) return "base";
  if (j.runs.filter((x) => now - x < DAY_MS).length >= PER_DAY) return "no";
  if (j.failed && j.failed.sign === sign && now - j.failed.t < Math.min(DAY_MS, 36e5 * 2 ** (j.failed.n - 1))) return "no";
  return "yes";
}

const ls = (n, v) => { try { return v === undefined ? localStorage.getItem(n) : localStorage.setItem(n, v); } catch (e) { return null; } };
// Phones and tablets never draw by themselves. Neither does a computer on Low, or one that has turned out to be slow.
export const strong = (k, now = Date.now()) => ((k._fn && k._fn.display) || {}).type === "computer" && ["medium", "high", "ultra"].includes(k._q) && !(Number(ls(SLOW_KEY)) > now);
// Only the home's own house, as every quick card shows it: no demo, no other source, no second house, no card with a model of its own.
export const ownHouse = (k) => !k._sourceObj && !(k._demohus && k._demohus()) && !!k._data && !k._data.exampleHouse && !(k._config || {}).model && (k._config || {}).storage !== "local" && !ls("sg_hus_id");

function atRest(k, unsaved) {
  if (!k.isConnected || !k._scen || !k._renderer || k._glIsLost || document.hidden || k.offsetParent === null) return false;
  if (k._rest || k._gaOn || k._timeT != null || k._timeFilter || k._tryOut || k._snitt || k._fnOpen || k._cctv || k._anim) return false;   // the screensaver, a walk, time travel, a scene shown first …
  try { return !unsaved.call({ k }); } catch (e) { return false; }
}

// The picture on the screen stands still while the scene behind it is lit room by room.
function cover(k) {
  const src = k._renderer.domElement, c = document.createElement("canvas"), el = document.createElement("div"), note = document.createElement("span");
  c.width = src.width; c.height = src.height;
  if (k._composer) k._composer.render(); else k._renderer.render(k._scen, k._cam);
  c.getContext("2d").drawImage(src, 0, 0);
  el.style.cssText = "position:absolute;inset:0;z-index:20;pointer-events:none;overflow:hidden"; c.style.cssText = "display:block;width:100%;height:100%";
  note.style.cssText = "position:absolute;left:12px;bottom:12px;max-width:calc(100% - 24px);box-sizing:border-box;padding:8px 14px;border-radius:10px;background:#14161a;color:#fff;font:600 .875rem/1.4 system-ui,sans-serif";
  note.setAttribute("role", "status"); el.append(c, note); (k._frame_el || src.parentNode).append(el);
  note.textContent = t(k._hassLive || k._hass, "Updating the quick card's pictures. Touch the screen to stop.");
  return () => el.remove();
}

export function watch(k, o = {}) {
  if (k._quickAuto) return k._quickAuto;
  const now = o.now || Date.now, me = (k._quickAuto = { touched: now(), next: 0, sign: null, scene: null, ctl: null, busy: false });
  const touch = () => { me.touched = now(); if (me.ctl) me.ctl.abort(); };
  const rest = o.atRest || (async () => atRest(k, (me.idle ||= (await import("./idle.js")).default).unsaved));
  const rebuild = o.rebuild || (async () => { await k._buildAbout(); await wait(5000); });
  const guard = () => { if (me.ctl && (!k.isConnected || document.hidden || k._scen !== me.scene || !k.isAdmin())) me.ctl.abort(); };

  me.tick = async () => {
    if (me.busy || now() - me.touched < REST_MS || now() < me.next || !k.isAdmin() || !(o.own || ownHouse)(k) || !strong(k, now())) return "wait";
    me.busy = true;
    try {
      if (!(await rest())) return "wait";
      me.next = now() + CALM_MS;
      const sign = await signature(k), j = await readJob(k), R = o.render || await import("./quick-render.js");
      const kept = !j.done && (await Promise.all(R.SETS.map(([s, r]) => k._readOut(setKey(s, r))))).some((v) => v && v.filer), what = due(j, sign, now(), !j.done && !kept && !!(await R.published(k)), kept);
      if (what === "base") { await change(k, (v) => { if (v.done) return false; v.done = { sign, t: now(), base: true }; }); return "base"; }
      if (what === "no") { me.sign = null; if (j.pending.length && !(j.by && j.until > now()) || j.trash.some((x) => now() - x.t > OLD_MS)) await tidy(k, o.media || await import("./media.js"), now, R.SETS); return "no"; }
      if (me.sign !== sign || me.scene !== k._scen) {
        // The change can come from another screen: build the house from what is saved, then wait until nothing more happens.
        const t0 = me.touched; await rebuild(); me.scene = k._scen; me.sign = await signature(k); me.next = now() + CALM_MS;
        return me.touched === t0 ? "calm" : "wait";
      }
      me.sign = null;
      return await draw(sign);
    } catch (e) { console.warn("windowlit: the quick card's pictures", e); return "error"; }
    finally { me.busy = false; }
  };

  const draw = async (sign) => {
    const ctl = (me.ctl = new AbortController()), timer = o.noGuard ? 0 : setInterval(guard, 250), uncover = o.cover === false ? () => {} : cover(k);
    let n = 0, t0 = 0, slow = false;
    const step = () => { n++; if (n === 2) t0 = performance.now(); if (n === 5 && (performance.now() - t0) / 3 > (o.slow || SLOW_MS)) { slow = true; ctl.abort(); } };   // the first picture also compiles the shaders
    try { return await runJob(k, { ...o, now, sign, signal: ctl.signal, step }); }
    catch (e) {
      if (slow) { ls(SLOW_KEY, String(now() + SLOW_DAYS * DAY_MS)); console.info("windowlit: this computer is too slow to draw the quick card's pictures by itself."); return "slow"; }
      if (e && e.name === "AbortError") return "stopped";
      throw e;
    } finally { clearInterval(timer); me.ctl = null; uncover(); }
  };

  if (!o.noTimer) {
    for (const n of TOUCH) window.addEventListener(n, touch, { capture: true, passive: true });
    me.timer = setInterval(() => {
      if (k.isConnected) { me.gone = 0; me.tick(); return; }
      if ((me.gone = (me.gone || 0) + 1) < 4) return;   // the dashboard was left: stop, and be found again if the card comes back
      clearInterval(me.timer); for (const n of TOUCH) window.removeEventListener(n, touch, { capture: true }); k._quickAuto = null;
    }, TICK_MS);
  }
  me.touch = touch;
  return me;
}
