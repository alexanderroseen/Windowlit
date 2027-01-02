import test from "node:test";
import assert from "node:assert/strict";
// Security overview: the picture beside a door, and who used a lock.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://ha.example:8123/"); globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.document ??= { createElement: () => ({ setAttribute() {}, style: {} }), addEventListener() {}, removeEventListener() {} };
const every = globalThis.setInterval; globalThis.setInterval = (...a) => { const t = every(...a); t.unref?.(); return t; };   // a picture left on by a failing test must not keep the whole run waiting
const base = process.env.CARD_FN || "../custom_components/windowlit/www/windowlit/fn/", load = (f) => import(base + f);
const [P, { Security, causeOf }, V, { THREE }, { roomAt }] = [await load("door-picture.js"), await load("security.js"), await load("camera-coverage.js"), await load("../overview.js"), await load("room-at.js")];

const T = Date.now() - 36e5, iso = (t) => new Date(t).toISOString(), wait = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const until = async (f) => { for (let i = 0; i < 200 && !f(); i++) await wait(10); };   // a busy computer answers later
let nr = 0;
/* A house of 10 × 7 m. The front door is in the south wall (z = 7) at x = 5. cams: { name: { at, to, ... } } */
function home({ cams = {}, admin = true, time = null, doors = 1, child = false, profile = () => true, room = {} } = {}) {
  const tag = "t" + ++nr, states = {}, entities = {}, saved = {}, box = (x, z) => new THREE.Box3(new THREE.Vector3(x - 0.5, 0, z - 0.1), new THREE.Vector3(x + 0.5, 2.1, z + 0.1)), B = new Map(), openings = [];
  for (let i = 0; i < doors; i++) { const e = `binary_sensor.${tag}_d${i}`; states[e] = { entity_id: e, state: "off", last_changed: iso(T), attributes: { friendly_name: "Door " + i, device_class: "door" } }; B.set("dorr_" + i, box(5 + i * 0.1, 7)); openings.push({ ent: e, object: ["dorr_" + i], door: true }); }
  for (const [name, c] of Object.entries(cams)) {
    const id = tag + name, e = "camera." + id; entities[e] = { entity_id: e, device_id: id, platform: c.platform || "generic" };
    states[e] = { entity_id: e, state: c.state || "idle", last_changed: iso(T), attributes: { friendly_name: name, entity_picture: `/api/camera_proxy/${e}?token=x` } };
    if (c.pan !== undefined) { const p = `sensor.${id}_pan`; entities[p] = { entity_id: p, device_id: id, translation_key: "ptz_pan_position" }; states[p] = { entity_id: p, state: String(c.pan), last_changed: iso(T), attributes: {} }; }
    if (c.at) saved[id] = { modeKey: c.at, goal: c.to, height: c.height || 2.4, fov: 90, range: 14, ...(c.heading ? { heading: c.heading } : {}) };
  }
  const h = { states, entities, devices: {}, language: "en", user: { is_admin: admin } }, rooms = [{ id: "hall", nameLabel: "Hall", box: [0, 0, 10, 7], ceilHeight: 2.4, ...room }];
  const k = { _hass: h, _hassLive: h, _config: {}, _timeT: time, _cctvMode: { cameras: saved, hiddenOnes: [] }, _data: { room: rooms, openings, object: [], material: {} }, _objBox: () => B, _roomAt: (x, z, y) => roomAt(rooms, x, z, { y }),
    isAdmin: () => admin, _childMode: () => child, profileAllows: profile, _name: (e) => (states[e] || { attributes: {} }).attributes.friendly_name || e, _sheet: { v: { id: "sakerhet" } } };
  return { k, h, tag, states, id: (n) => tag + n };
}
const SOUTH = { at: [5, 12], to: [5, 7] }, FAR = { at: [9, 17], to: [5, 7] }, AWAY = { at: [5, 12], to: [5, 20] }, INSIDE = { at: [5, 3], to: [5, 7] };
const picked = (x, names = ["dorr_0"]) => { const p = P.choose(x.k, names); return p && (p.why || p.c.id.replace(x.tag, "")); };

test("no camera sees the door: no picture and no guess", () => {
  assert.equal(picked(home()), null); assert.equal(picked(home({ cams: { a: AWAY } })), null, "looks the other way");
  assert.equal(picked(home({ cams: { a: {} } })), null, "never placed: where it hangs is a guess");
  assert.equal(picked(home({ cams: { a: { at: [5, 40], to: [5, 7] } } })), null, "too far away");
  const wall = home({ cams: { a: SOUTH } }); wall.k._data.object = [{ n: "vagg_x", d: [{ m: "wall", p: [0, 0, 1000, 1000, 0, 1000, 500, 900, 1000], i: [0, 1, 2] }] }]; assert.equal(picked(wall), null, "a wall is in between");
});
test("two cameras: the one that sees it best, and the other when that one does not answer", () => {
  assert.equal(picked(home({ cams: { far: FAR, near: SOUTH } })), "near");
  assert.equal(picked(home({ cams: { far: FAR, near: { ...SOUTH, state: "unavailable" } } })), "far");
  assert.equal(picked(home({ cams: { near: { ...SOUTH, state: "unavailable" } } })), "silent");
});
test("a camera indoors is never used for an outer door, not even through a window or when its height is a guess", () => {
  for (const height of [1.5, 2.4, 2.8]) assert.equal(picked(home({ cams: { a: { ...INSIDE, height } } })), null, String(height));
  const by = home({ cams: { a: { at: [5, 6.95], to: [5, 12] } } }); assert.equal(picked(by), null, "in the window, looking out");
  assert.equal(picked(home({ cams: { a: { at: [5, 3], to: [5, 7] } }, room: { outdoor: true } })), "a", "a drawn patio is not indoors");
});
test("a door between two rooms has no outside", () => { const x = home({ cams: { a: SOUTH } }); x.k._objBox().set("inner", new THREE.Box3(new THREE.Vector3(4, 0, 3), new THREE.Vector3(5, 2, 3.1))); assert.deepEqual(V.doorSpots(x.k, ["inner"]), []); assert.equal(picked(x, ["inner"]), null); assert.equal(picked(x, ["not there"]), null); });
test("a camera that turns: its real direction, and nothing when that is not known", () => {
  const heading = [{ pan: 0, dir: -90 }, { pan: 900, dir: 0 }];
  assert.equal(picked(home({ cams: { a: { ...AWAY, pan: 0, heading } } })), "a", "the saved aim is away, but it looks at the door now");
  assert.equal(picked(home({ cams: { a: { ...SOUTH, pan: 1800, heading } } })), null, "the saved aim is the door, but it looks away now");
  assert.equal(picked(home({ cams: { a: { ...SOUTH, pan: 0 } } })), "turned"); assert.equal(picked(home({ cams: { a: { ...SOUTH, pan: "unavailable", heading } } })), "turned");
  assert.equal(picked(home({ cams: { a: { ...SOUTH, pan: 0 }, b: FAR } })), "b", "one that is sure goes first");
});
test("cameras that answer with an old picture are left out, and what the profile hides", () => {
  assert.equal(picked(home({ cams: { a: { ...SOUTH, platform: "blink" } } })), null);
  assert.equal(picked(home({ cams: { a: SOUTH }, profile: (e) => !e.startsWith("camera.") })), null);
});

/* The rows of the panel, without a browser. */
function list(x, answer) {
  const spot = {}, asked = [], rows = x.k._data.openings.map((o) => ({ dataset: { door: o.ent }, querySelector: () => (spot[o.ent] ||= { innerHTML: "", querySelector: () => null }) })), root = { querySelectorAll: () => rows };
  let open = true, now = 0, most = 0;
  globalThis.fetch = async (url, o) => { asked.push({ url, signal: o.signal }); most = Math.max(most, ++now); try { return await answer(url, o); } finally { now--; } };
  const doors = () => x.k._data.openings.map((o) => ({ ent: o.ent, nameLabel: "Door", names: o.object, t: x.t ?? T, state: x.states[o.ent].state }));
  const pics = new P.DoorPictures(x.k, () => open, doors); x.h.fetchWithAuth = (url, o) => fetch(url, o);
  return { pics, asked, root, rows, html: (i = 0) => (spot[x.k._data.openings[i].ent] || { innerHTML: "" }).innerHTML, close: () => { open = false; pics.stop(); }, set open(v) { open = v; }, most: () => most };
}
const jpg = () => new Response(new Blob(["x"], { type: "image/jpeg" }), { status: 200, headers: { "content-type": "image/jpeg" } });

test("the picture says which camera and when it was fetched, and a press opens the live view", async () => {
  const x = home({ cams: { yard: SOUTH } }), l = list(x, async () => jpg()); l.pics.paint(l.root); assert.match(l.html(), /aria-busy.*Fetching a picture from yard/); await until(() => /<img/.test(l.html()));
  assert.equal(l.asked.length, 1); assert.match(l.asked[0].url, /camera_proxy\/camera\.\w+\?token=x&width=320&height=180$/);
  assert.match(l.html(), /data-act="live"/); assert.match(l.html(), /<span>yard<\/span><span>fetched \d\d:\d\d<\/span>/); assert.doesNotMatch(l.html(), /when it changed/); l.pics.tick(); await wait(); assert.equal(l.asked.length, 1, "once"); l.close(); assert.equal(l.html(), "");
});
test("a camera that does not answer: said, and not asked again at once", async () => {
  for (const answer of [async () => new Response("", { status: 500 }), async () => { throw new Error("gone"); }, async () => new Response("<html>", { status: 200, headers: { "content-type": "text/html" } })]) {
    const l = list(home({ cams: { yard: SOUTH } }), answer); l.pics.paint(l.root); await until(() => /gave no picture/.test(l.html())); assert.match(l.html(), /yard gave no picture/); assert.doesNotMatch(l.html(), /<img/); l.pics.tick(); await wait(); assert.equal(l.asked.length, 1); l.close();
  }
  const l = list(home({ cams: { yard: { ...SOUTH, state: "unavailable" } } }), async () => jpg()); l.pics.paint(l.root); await wait(); assert.match(l.html(), /yard has not responded since/); assert.equal(l.asked.length, 0); l.close();
});
test("at most two at a time, and only for rows in sight", async () => {
  const x = home({ cams: { yard: SOUTH }, doors: 5 }), l = list(x, async () => { await wait(10); return jpg(); }); l.pics.paint(l.root); await until(() => l.asked.length >= 5 && [0, 1, 2, 3, 4].every((i) => /<img/.test(l.html(i)))); assert.equal(l.asked.length, 5); assert.equal(l.most(), 2); l.close();
  let see; globalThis.IntersectionObserver = class { constructor(f) { see = f; } observe() {} disconnect() {} };
  try {
    const m = list(home({ cams: { yard: SOUTH }, doors: 3 }), async () => jpg()); m.pics.paint(m.root); await wait(); assert.equal(m.asked.length, 0, "nothing in sight yet");
    see([{ target: m.rows[1], isIntersecting: true }]); await until(() => /fetched/.test(m.html(1))); assert.equal(m.asked.length, 1); assert.match(m.html(1), /fetched/); m.close();
  } finally { delete globalThis.IntersectionObserver; }
});
test("a closed panel fetches nothing, stops what is under way and forgets the pictures", async () => {
  const x = home({ cams: { yard: SOUTH }, doors: 4 }); let gone = 0; const l = list(x, (u, o) => new Promise((_, no) => o.signal.addEventListener("abort", () => { gone++; no(new Error("aborted")); })));
  l.pics.paint(l.root); await until(() => l.asked.length >= 2); await wait(); assert.equal(l.asked.length, 2); l.close(); await until(() => gone >= 2); assert.equal(gone, 2); l.pics.tick(); await wait(); assert.equal(l.asked.length, 2); assert.equal(l.pics.on, false); assert.equal(l.pics.items.size, 0);
  l.pics.paint(l.root); await wait(); assert.equal(l.asked.length, 2, "painted after it was closed");
});
test("an ordinary user, a child and Time travel: no picture", async () => {
  for (const o of [{ admin: false }, { child: true }, { time: T }]) { const l = list(home({ cams: { yard: SOUTH }, ...o }), async () => jpg()); l.pics.paint(l.root); await wait(); assert.equal(l.asked.length, 0, JSON.stringify(o)); assert.equal(l.html(), ""); }
  const x = home({ cams: { yard: SOUTH } }); let answer; const l = list(x, () => new Promise((r) => { answer = r; })); l.pics.paint(l.root); await wait(); x.k._timeT = T; answer(jpg()); await wait(); assert.doesNotMatch(l.html(), /<img/, "travelled while it was on its way"); assert.equal(l.pics.on, false);
});
test("the door moves: the old picture goes away and a new one is fetched", async () => {
  const x = home({ cams: { yard: SOUTH } }), l = list(x, async () => jpg()); l.pics.paint(l.root); await until(() => /<img/.test(l.html())); assert.match(l.html(), /<img/); const e = x.k._data.openings[0].ent; x.states[e] = { ...x.states[e], state: "on" }; l.pics.tick(); assert.doesNotMatch(l.html(), /<img/); await until(() => /<img/.test(l.html())); assert.equal(l.asked.length, 2); assert.match(l.html(), /<img/); l.close();
});
test("from the recording when the door changed, only when there is one; never called fetched, and the other way round", async () => {
  const pad = (n) => String(n).padStart(2, "0"), id = (t) => { const d = new Date(t); return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`; }, noon = new Date(2026, 11, 10, 12); noon.setHours(12, 0, 0, 0); const at = noon.getTime() - 864e5;
  const run = async (from, to, cam = {}, status = 200) => {
    const x = home({ cams: { ["yard"]: { ...SOUTH, platform: "reolink", ...cam } } }); x.t = at;
    x.h.callWS = async (m) => ({ children: m.media_content_id === "media-source://reolink" ? [{ title: "yard", media_content_id: "media-source://reolink/CAM|E1|3" }] : [{ title: "12:00 0:20 Person", media_content_id: `media-source://reolink/FILE|E1|3|sub|f|${id(from)}|${id(to)}` }] });
    const l = list(x, async (u) => (u.includes("thumbnail") && status !== 200 ? new Response("", { status }) : jpg())); l.pics.paint(l.root); await until(() => /<img/.test(l.html())); const r = { html: l.html(), urls: l.asked.map((a) => a.url) }; l.close(); return r;
  };
  let r = await run(at - 5e3, at + 2e4); assert.equal(r.urls.length, 1); assert.equal(r.urls[0], `/api/reolink/thumbnail/E1/3/sub/${id(at)}`); assert.ok(r.html.includes(`recorded ${new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" })} 12:00, when it changed`), r.html); assert.doesNotMatch(r.html, /fetched/);
  r = await run(at + 3e3, at + 2e4); assert.match(r.urls[0], new RegExp(id(at + 3e3) + "$"), "the recording began just after");
  r = await run(at - 6e4, at - 1e4); assert.match(r.html, /fetched/); assert.doesNotMatch(r.html, /when it changed/, "ended before the door moved"); assert.ok(!r.urls.some((u) => u.includes("thumbnail")));
  for (const s of [404, 400]) { r = await run(at - 5e3, at + 2e4, {}, s); assert.match(r.html, /fetched/); assert.doesNotMatch(r.html, /when it changed/); }
  r = await run(at - 5e3, at + 2e4, { pan: 0, heading: [{ pan: 0, dir: -90 }, { pan: 900, dir: 0 }] }); assert.match(r.html, /fetched/, "where a turning camera looked then is not known");
});

test("the list: slots only for an administrator, one per door, and no windows", () => {
  const html = (x) => { const s = new Security(x.k); s.plan = () => ""; return s.html(); }, count = (h) => (h.match(/sgk-dorr"/g) || []).length;
  const x = home({ cams: { yard: SOUTH }, doors: 2 }); assert.equal(count(html(x)), 2);
  x.k._data.openings[1].door = false; assert.equal(count(html(x)), 1, "a window");
  const lock = "lock." + x.tag, d0 = x.k._data.openings[0].ent; x.states[lock] = { entity_id: lock, state: "locked", last_changed: iso(T), attributes: { friendly_name: "Lock" } }; assert.equal(count(html(x)), 1, "nobody knows which door the lock is on");
  x.h.entities[lock] = { device_id: "D" }; x.h.entities[d0] = { device_id: "D" }; assert.deepEqual(new Security(x.k).doorOf(lock), ["dorr_0"]); assert.equal(count(html(x)), 1, "the same door once");
  for (const o of [{ admin: false }, { time: T }, { child: true }]) assert.equal(count(html(home({ cams: { yard: SOUTH }, ...o }))), 0, JSON.stringify(o));
  assert.equal(count(html(home())), 0, "no cameras");
});

const L = "lock.front", at = 1e9, row = (state, s, o = {}) => ({ entity_id: L, state, when: at + s, ...o }), auto = { context_event_type: "automation_triggered", context_name: "Night" }, user = (service) => ({ context_user_id: "u1", context_event_type: "call_service", context_domain: "lock", context_service: service });
test("who: only what the logbook is sure of", () => {
  const c = (rows, state = "locked") => causeOf(rows, L, state, at * 1000);
  assert.deepEqual(c([row("locked", 0, auto)]), { type: "automation", name: "Night" }); assert.deepEqual(c([row("locked", 0, { ...auto, context_event_type: "script_started" })]), { type: "script", name: "Night" });
  assert.deepEqual(c([row("locked", 0, user("lock"))]), { type: "user", id: "u1" }); assert.equal(c([row("unlocked", 0, user("lock"))], "unlocked"), null, "locked from Home Assistant, unlocked by hand at once");
  assert.equal(c([row("locked", 0)]), null); assert.equal(c([]), null); assert.equal(c(undefined), null); assert.equal(c([row("locked", -30, auto)]), null, "an earlier change"); assert.equal(c([{ ...row("locked", 0, auto), entity_id: "lock.back" }]), null);
  assert.deepEqual(c([row("locking", -8, auto), row("locked", 0)]), { type: "automation", name: "Night" }); assert.deepEqual(c([row("unlocked", -90), row("locking", -2, auto), row("locked", 0, auto)]), { type: "automation", name: "Night" });
  assert.equal(c([row("locked", -3, auto), row("unlocked", 0, auto)], "unlocked"), null, "by hand just after the automation: the name is left from before");
  assert.equal(c([row("locked", 0, { context_entity_id: "sensor.x", context_state: "on" })]), null); assert.equal(c([row("locked", 0, { context_user_id: "u1" })]), null);
});
test("who, in the list: asked once, the lock's own word goes first, and nothing in Time travel", async () => {
  const x = home(), lock = "lock." + x.tag, asked = []; x.states[lock] = { entity_id: lock, state: "locked", last_changed: iso(T), attributes: { friendly_name: "Lock" } }; x.states["person.a"] = { entity_id: "person.a", state: "home", attributes: { user_id: "u1", friendly_name: "Anna" } };
  let rows = [{ entity_id: lock, state: "locked", when: T / 1000, ...user("lock") }]; x.h.callWS = async (m) => { if (m.type !== "logbook/get_events") return { [lock]: [{ s: "unlocked", lu: T / 1000 - 900 }, { s: "locked", lu: T / 1000 }] }; asked.push(m); return rows; };
  const s = new Security(x.k); s.plan = () => ""; s.update = () => {}; s.html(); await wait(); s.html(); await wait(); assert.match(s.html(), /changed from Home Assistant, signed in as Anna/); assert.equal(asked.length, 1); assert.deepEqual(asked[0].entity_ids, [lock]);
  delete x.states["person.a"]; assert.doesNotMatch(s.html(), /signed in/, "a user without a person"); x.states[lock].attributes.changed_by = "Key 1"; assert.match(s.html(), /last changed by Key 1/); assert.doesNotMatch(s.html(), /signed in/);
  delete x.states[lock].attributes.changed_by; x.k._timeT = T; assert.doesNotMatch(s.html(), /changed (by|from)/);
});
