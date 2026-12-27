// The layer "Music between the rooms" (fn/music-trails.js): waves round what plays, a trail from the one that leads a group, and the same in words. What Home Assistant does not say is never told as known, and never what is played.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.self = globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
class El {
  constructor() { this.html = ""; this.kids = []; this.dataset = {}; this.style = {}; this.on = {}; }
  set innerHTML(v) { this.html = v; } get innerHTML() { return this.html; }
  setAttribute() {} append(...x) { this.kids.push(...x); } addEventListener(n, f) { this.on[n] = f; } contains() { return true; } querySelectorAll() { return []; } getContext() { return null; }
}
globalThis.document = { createElement: () => new El(), hidden: false };
const web = "../custom_components/windowlit/www/windowlit/", at = (f) => import(web + f), { THREE } = await at("overview.js"), { demoSource } = await at("datasource/demo.js"), { buildHouseEverything, readPlan } = await at("fn/planbuild.js");
const { default: MusicTrails, UNTOLD, musicNow, reachOf, sameText, speakersOf, volumeText } = await at("fn/music-trails.js"), { MOST } = await at("fn/trail-picture.js"), { FLOW_MS } = await at("fn/network-visual.js"), { Methods: Devices3d } = await at("fn/devices3d.js");
const raw = readFileSync(new URL(web + "demo_homes/show-home.json", import.meta.url), "utf8"), TITLE = "Secret song";

/** The show home with speakers of its own: { name: { at: [room, metres to the side of its middle, height] | null, state, group, volume, muted, dev, platform, ... } }. The name is also the id. A place is a thing in the drawing, or with saved a symbol that somebody has put there. */
async function home(speakers, { language = "en", more = {} } = {}) {
  const s = await demoSource({ plan: JSON.parse(raw), planName: "show-home", language: "en", permanent: false }), d = await buildHouseEverything(await readPlan(JSON.parse(raw)), {}), S = {}, entities = {}, devices = {}, items = {}, saved = {};
  for (const [id, e] of Object.entries(s.hass.states)) if (!id.startsWith("media_player.")) S[id] = e;
  for (const [n, x] of Object.entries(speakers)) {
    const ent = "media_player." + n, id = x.dev || n; if (x.state !== null) S[ent] = { entity_id: ent, state: x.state || "playing", attributes: { friendly_name: x.name || n[0].toUpperCase() + n.slice(1), media_title: TITLE, media_artist: TITLE, device_class: x.tv ? "tv" : "speaker", ...(x.volume === undefined ? { volume_level: 0.5 } : x.volume === null ? {} : { volume_level: x.volume }), ...(x.muted ? { is_volume_muted: true } : {}), ...(x.group ? { group_members: x.group.map((e) => "media_player." + e) } : {}), ...x.attributes } };
    if (x.registry !== false) entities[ent] = { entity_id: ent, device_id: "dev_" + id, platform: x.platform || "sonos", ...x.entry }; devices["dev_" + id] = { id: "dev_" + id, name: x.device || id, model: x.model || "One" };
    if (x.at) { const [room, off = 0, y = 1] = x.at, b = room === "out" ? [-6, 14, -6, 14] : d.room.find((q) => q.id === room).box, px = (b[0] + b[2]) / 2 + off, pz = (b[1] + b[3]) / 2; if (x.saved) saved[ent] = [px, pz, { h: y, modeKey: "own" }]; else items["fm_" + (x.thing || n)] = { type: x.tv ? "tvWall" : "tableSpeaker", x: px, z: pz, y, m: [12, 13, 18], entity: ent }; }
  }
  const h = { language, states: S, entities, devices, areas: {}, config: { unit_system: {} } };
  return { _data: d, _hass: h, _fmStorage: items, saved, profileAllows: () => true, ...more };
}
const now = (k) => musicNow(k, k._hass, k.saved), named = (x) => x.ent.slice(13), said = (k) => { const r = now(k); return { play: r.players.map(named), trails: r.trails.map((t) => t.key.replace(/thing\|fm_|name\|/g, "")), same: r.groups.map((g) => sameText(k._hass, g.members)), homeless: r.homeless }; };
const K = ["kitchen"], L = ["living_room"], H = ["hall"], U = ["bedroom", 0, 3.8], all = ["kitchen", "living", "hall"];   // the kitchen, the living room and the hall, and a bedroom upstairs
const three = (over = {}) => ({ kitchen: { at: K, group: all, ...over.kitchen }, living: { at: L, group: all, ...over.living }, hall: { at: H, group: all, ...over.hall } });

// ---------- what plays ----------
test("a speaker and a TV that play have waves where they stand, and nothing else has", async () => {
  const k = await home({ kitchen: { at: K }, screen: { at: L, tv: true }, paused: { at: H, state: "paused" }, off: { at: H, state: "off" }, idle: { at: H, state: "idle" }, on: { at: H, state: "on" }, buffering: { at: H, state: "buffering" }, gone: { at: H, state: "unavailable" }, strange: { at: H, state: "unknown" } });
  const r = now(k); assert.deepEqual(r.players.map(named), ["kitchen", "screen"]); assert.deepEqual(r.players.map((x) => [x.room.id, x.storey]), [["kitchen", 0], ["living_room", 0]]); const m = k._fmStorage.fm_kitchen; assert.deepEqual([r.players[0].at.x, r.players[0].at.z], [m.x, m.z]); assert.ok(r.players[0].at.y > 1 && r.players[0].at.y < 1.2);
});
test("the strength follows the volume; zero and muted are silent, and without a volume it is low and fixed", async () => {
  const strength = async (x) => now(await home({ kitchen: { at: K, ...x } })).players[0].strength;
  assert.deepEqual([await strength({ volume: 1 }), await strength({ volume: 0.3 }), await strength({ volume: 0 }), await strength({ volume: 0.8, muted: true }), await strength({ volume: null }), await strength({ volume: 7 })], [1, 0.3, 0, 0, UNTOLD, 1]);
  assert.ok(UNTOLD > 0 && UNTOLD < 0.35); assert.ok(reachOf(1) > reachOf(0.3) && reachOf(0.05) > 0.5);
  const text = async (x) => { const k = await home({ kitchen: { at: K, ...x } }); return volumeText(k._hass, now(k).players[0]); }; assert.deepEqual([await text({ volume: 0.254 }), await text({ volume: 0 }), await text({ muted: true }), await text({ volume: null })], ["volume 25 %", "volume 0 %", "sound off", "volume not known"]);
});
test("a player without a place is counted and never drawn; a symbol that somebody has placed is a place, and its room in Home Assistant is not", async () => {
  const k = await home({ kitchen: { at: K }, lost: { entry: { area_id: "hall" } } }); assert.deepEqual(said(k), { play: ["kitchen"], trails: [], same: [], homeless: 1 });
  const s = await home({ kitchen: { at: ["hall", 0, 1.4], saved: true } }), [x] = now(s).players; assert.deepEqual([x.at.toArray(), x.room.id], [[s.saved["media_player.kitchen"][0], 1.4, s.saved["media_player.kitchen"][1]], "hall"]);
  const hidden = await home({ kitchen: { at: K } }); hidden._fmStorage.fm_kitchen.hidden = true; assert.deepEqual([now(hidden).players.length, now(hidden).homeless], [0, 1]);
});
test("a speaker upstairs and one outdoors belong to the right floor", async () => { const k = await home({ up: { at: U }, terrace: { at: ["out", 0, 0.5] } }), r = now(k); assert.deepEqual(r.players.map((x) => [named(x), x.storey, x.room?.id]), [["terrace", 0, undefined], ["up", 1, "bedroom"]]); });

// ---------- one speaker is one ----------
test("two entities of one speaker are one: by the name of the device, by the thing in the drawing, and as in fn/devices3d.js", async () => {
  const k = await home({ kitchen: { at: K, volume: 0.6 }, ma_kitchen: { dev: "ma1", device: "Kitchen ", platform: "music_assistant", volume: 0.1 } }); assert.deepEqual(speakersOf(k, k._hass).map((x) => x.ents), [["media_player.kitchen", "media_player.ma_kitchen"]]); assert.deepEqual(now(k).players.map((x) => [named(x), x.volume]), [["kitchen", 0.6]]);
  const own = new Devices3d(); Object.assign(own, { _hass: k._hass, _data: k._data, _fmStorage: k._fmStorage, _config: {}, _isHidden: () => false, _seasonDate: () => new Date() }); assert.deepEqual(own._entSubset(new Set()).filter((x) => x.cat === "speaker").map((x) => x.id), ["media_player.kitchen"]);
  const only = await home({ kitchen: { at: K, state: "idle" }, ma_kitchen: { dev: "ma1", device: "Kitchen", platform: "music_assistant" } }); only._hass.devices.dev_kitchen.name = "Kitchen"; assert.deepEqual(said(only).play, ["ma_kitchen"]);   // the one that says it plays
  const tv = await home({ screen: { at: L, tv: true }, cast: { dev: "c", device: "Chromecast 7", platform: "cast" } }); tv._data.tv = [{ nameLabel: "TV", obj: ["fm_screen"], player: ["media_player.screen", "media_player.cast"] }]; assert.deepEqual([said(tv).play, now(tv).homeless], [["screen"], 0]);
  const twins = await home({ one: { at: K, device: "Speaker" }, two: { at: L, device: "Speaker" }, three: { device: "Speaker" } }); assert.deepEqual([said(twins).play, said(twins).homeless], [["one", "two"], 1]);   // each has a thing of its own
});
test("a group that is an entity of its own is not drawn beside its speakers, and stands alone only when none of them is", async () => {
  const cast = { platform: "cast", group: undefined }, group = { ...cast, model: "Google Cast Group", at: H }; assert.deepEqual(said(await home({ kitchen: { ...cast, at: K }, everywhere: group })), { play: ["kitchen"], trails: [], same: [], homeless: 0 });
  assert.deepEqual(said(await home({ kitchen: { ...cast }, everywhere: group })).play, ["everywhere"]); assert.deepEqual(said(await home({ kitchen: { ...cast, at: K }, everywhere: { ...group, at: null } })), { play: ["kitchen"], trails: [], same: [], homeless: 0 });
  const lone = { ...group, at: null }; assert.deepEqual([said(await home({ everywhere: lone })).homeless, said(await home({ kitchen: cast, everywhere: lone })).homeless], [1, 1]);   // it plays, and is told once
  const ma = { platform: "music_assistant" }, r = said(await home({ kitchen: { ...ma, at: K, group: ["kitchen", "living"] }, living: { ...ma, at: L, group: ["kitchen", "living"] }, house: { ...ma, at: H, group: ["kitchen", "living"] } })); assert.deepEqual([r.play, r.trails], [["kitchen", "living"], ["kitchen>living"]]);
  const helper = await home({ kitchen: { at: K }, all: { registry: false, at: H, attributes: { entity_id: ["media_player.kitchen"] } } }); assert.deepEqual(said(helper).play, ["kitchen"]);
});

// ---------- together ----------
test("three in a group: a trail from the first in the list to each of the others, and one sentence", async () => {
  const k = await home(three()), r = now(k); assert.deepEqual(said(k), { play: ["hall", "kitchen", "living"], trails: ["kitchen>hall", "kitchen>living"], same: ["Hall, Kitchen and Living room play the same"], homeless: 0 });
  for (const t of r.trails) assert.equal(t.from, r.players.find((x) => named(x) === "kitchen").at); const l = all.toReversed(), other = await home(three({ kitchen: { group: l }, living: { group: l }, hall: { group: l } })); assert.deepEqual(said(other).trails, ["hall>kitchen", "hall>living"]);
});
test("Squeezebox puts the one that leads last, and in Snapcast no speaker leads", async () => {
  const by = (platform) => three({ kitchen: { platform }, living: { platform }, hall: { platform } }); assert.deepEqual(said(await home(by("squeezebox"))).trails, ["hall>kitchen", "hall>living"]);
  const s = said(await home(by("snapcast"))); assert.deepEqual([s.trails, s.same.length], [[], 1]);
});
test("the one that leads is gone, or does not play: no trail, and the others are still told", async () => {
  for (const state of ["unavailable", null, "paused"]) { const s = said(await home(three({ kitchen: { state } }))); assert.deepEqual([s.play, s.trails, s.same], [["hall", "living"], [], ["Hall and Living room play the same"]], String(state)); }
  const lost = said(await home(three({ kitchen: { at: null } }))); assert.deepEqual([lost.trails, lost.same, lost.homeless], [[], ["Hall and Living room play the same"], 1]);
  assert.deepEqual(said(await home(three({ living: { at: null }, hall: { at: null } }))).same, []);   // one alone in the picture plays the same as nobody
});
test("one of the others is quiet: no trail to it", async () => { for (const state of ["paused", "unavailable", "off"]) assert.deepEqual(said(await home(three({ hall: { state } }))).trails, ["kitchen>living"], state); assert.deepEqual(said(await home(three({ hall: { muted: true } }))).trails.length, 2); });
test("two lists that say different things: no trail and no sentence", async () => {
  const none = (s, why) => assert.deepEqual([s.trails, s.same, s.play.length], [[], [], 3], why);
  none(said(await home(three({ living: { group: ["living"] } }))), "one says that it is alone"); none(said(await home(three({ living: { group: undefined } }))), "one says nothing"); none(said(await home(three({ hall: { group: ["living", "hall"] } }))), "one says fewer");
  const lead = said(await home(three({ hall: { group: ["hall", "kitchen", "living"] } }))); assert.deepEqual([lead.trails, lead.same.length], [[], 1]);   // the same speakers, but not who leads
  const two = await home({ kitchen: { at: K, group: ["kitchen", "living"] }, living: { at: L, group: ["kitchen", "living"] }, ma: { dev: "m", device: "kitchen", platform: "music_assistant", group: [] } }); assert.deepEqual(said(two).trails, []);   // its other entity says that it plays alone
  const idle = await home({ kitchen: { at: K, group: ["kitchen", "living"] }, living: { at: L, group: ["kitchen", "living"] }, ma: { dev: "m", device: "kitchen", platform: "music_assistant", state: "idle", group: [] } }); assert.deepEqual(said(idle).trails, ["kitchen>living"]);   // that one does not play, so it says nothing
  const cast = await home({ kitchen: { at: K, group: ["kitchen", "living"] }, living: { at: L, group: ["kitchen", "living"] }, c: { dev: "m", device: "kitchen", platform: "cast" } }); assert.deepEqual(said(cast).trails, ["kitchen>living"]);   // Google Cast has no list, so it says nothing
});
test("one alone in its list, an empty list and a list of nonsense are no group", async () => { for (const group of [["kitchen"], []]) assert.deepEqual(said(await home({ kitchen: { at: K, group }, living: { at: L, group: ["living"] } })).same, []); const odd = await home({ kitchen: { at: K, attributes: { group_members: "media_player.living" } }, living: { at: L, attributes: { group_members: [null, 4] } } }); assert.deepEqual(said(odd).same, []); });
test("two speakers in one room are told by their names, and one trail goes between floors in the upper one", async () => {
  const g = ["left", "right"], k = await home({ left: { at: ["living_room", -1], group: g }, right: { at: ["living_room", 1], group: g } }); assert.deepEqual(said(k).same, ["Left and Right play the same"]);
  const u = ["kitchen", "up"], s = await home({ kitchen: { at: K, group: u }, up: { at: U, group: u } }); assert.equal(now(s).trails[0].storey, 1);
});
test("back in time only the state is known: no group, and no volume", async () => { const k = await home(three()); k._hass.timeTravel = 1; const r = now(k); assert.deepEqual([r.trails.length, r.groups.length, r.players.map((x) => x.strength)], [0, 0, [UNTOLD, UNTOLD, UNTOLD]]); });
test("somebody who may not see a player does not hear of it either", async () => {
  const k = await home(three(), { more: { profileAllows: (e) => e !== "media_player.hall" } }); assert.deepEqual(said(k), { play: ["kitchen", "living"], trails: ["kitchen>living"], same: ["Kitchen and Living room play the same"], homeless: 0 });
  assert.deepEqual(said(await home(three(), { more: { profileAllows: () => false } })), { play: [], trails: [], same: [], homeless: 0 });
  assert.deepEqual(said(await home(three(), { more: { _isHidden: (kind, e) => kind === "ent" && e === "media_player.kitchen" } })).play, ["hall", "living"]); assert.deepEqual(said(await home(three({ hall: { entry: { hidden: true } } }))).play, ["kitchen", "living"]);
});

// ---------- the layer ----------
async function layer(speakers, more = {}, o = {}) {
  const k = await home(speakers, o), rows = new Map(), did = []; Object.assign(k, { _scen: new THREE.Scene(), _q: "high", _displayMode: 1, _storey: null, drawn: 0, did, _hassLive: k._hass, _withoutMotion: () => false, _drawNow() { this.drawn++; }, _ovRow: (id) => { const e = new El(); rows.set(id, e); return e; }, _ovTakeAway: (id) => rows.delete(id), show: (m) => did.push(m), _moreInfo: (e) => did.push("info " + e),
    shadowRoot: { activeElement: null }, getAttribute: () => "2", _control: { timeTravel: () => false }, _readOut: async () => k.saved }, more);
  const l = new MusicTrails(); l.start({ card: k }); await new Promise((r) => setTimeout(r, 5)); const get = (n) => k._scen.getObjectByName(n);
  return { k, l, rows, get, html: () => l.indoor.html, draws: () => { let n = 0; k._scen.traverseVisible((x) => { if (x.isMesh || x.isPoints) n++; }); return n; }, count: (n) => { const m = get(n); m.onBeforeRender({ getSize: (v) => v.set(800, 600), getPixelRatio: () => 1 }); return m.geometry.drawRange.count; }, turn(change) { const h = { ...k._hass, states: { ...k._hass.states } }; change(h.states); k._hass = k._hassLive = h; l.update(h, true); } };
}
const click = (x, act, i) => x.l.row.on.click({ target: { closest: () => ({ dataset: { act, i } }) } });
test("one draw call for all waves, one for all trails and one for the dots, which stop after half a minute", async () => {
  const x = await layer(three()); try {
    assert.equal(x.draws(), 3); assert.equal(x.count("music_waves"), 3 * 6); assert.ok(x.count("music_arrows") > 0); const u = x.get("music_waves").material.uniforms.time;
    x.l.arrows.since -= FLOW_MS; x.l.arrows.step(); assert.deepEqual([x.draws(), x.l.arrows.timer], [2, 0]); const still = u.value; x.count("music_waves"); assert.equal(u.value, still);
  } finally { x.l.stop(); }
});
test("waves alone move too, and a silent speaker has none", async () => {
  const x = await layer({ kitchen: { at: K }, living: { at: L, volume: 0 }, hall: { at: H, muted: true } }); try { assert.deepEqual([x.draws(), x.count("music_waves")], [1, 6]); const n = x.k.drawn; x.l.arrows.step(); assert.ok(x.k.drawn > n); assert.match(x.html(), /sound off/); assert.match(x.html(), /volume 0 %/); } finally { x.l.stop(); }
  const quiet = await layer({ kitchen: { at: K, volume: 0 } }); assert.equal(quiet.draws(), 0); quiet.l.stop();
});
test("reduced motion: still rings and still trails", async () => { const x = await layer(three(), { _withoutMotion: () => true }); assert.deepEqual([x.draws(), x.l.arrows.timer], [2, 0]); x.count("music_waves"); assert.equal(x.get("music_waves").material.uniforms.time.value, 0); x.l.stop(); });
test("low picture quality: only the words", async () => { const x = await layer(three(), { _q: "low" }); assert.deepEqual([x.draws(), x.l.arrows.timer], [0, 0]); assert.match(x.html(), /Hall, Kitchen and Living room play the same/); assert.match(x.html(), /only the words/); x.l.stop(); });
test("nothing is left when the layer is off, also when the places come after it", async () => {
  const x = await layer(three()); x.l.update(x.k._hass); assert.ok(x.l.tm); x.l.stop(); assert.deepEqual([x.k._scen.children.length, x.l.tm, x.l.arrows.timer, x.rows.size], [0, 0, 0, 0]); x.l.update(x.k._hass, true); x.l.displayMode(); assert.equal(x.k._scen.children.length, 0);
  const k = await home(three()); let give; Object.assign(k, { _scen: new THREE.Scene(), _displayMode: 1, _withoutMotion: () => false, _drawNow() {}, _ovRow: () => new El(), _ovTakeAway() {}, shadowRoot: {}, _readOut: () => new Promise((r) => (give = r)) }); const l = new MusicTrails(); l.start({ card: k }); l.stop(); give({}); await new Promise((r) => setTimeout(r, 2)); assert.equal(k._scen.children.length, 0);
});
test("each floor has its own waves and trails, not more than six trails, and the words tell of all", async () => {
  const names = ["a", "b", "c", "d", "e", "f", "g", "h", "i"], many = Object.fromEntries(names.map((n, i) => [n, { at: ["living_room", i * 0.5 - 2], group: names }])); const x = await layer({ ...many, up: { at: U } }); try {
    assert.equal(x.l.arrows.part().list.filter((t) => !t.wave).length, MOST); assert.equal(x.l.now.trails.length, 8); assert.match(x.html(), /at most 6 trails/); assert.equal(x.html().split('data-act="player"').length - 1, 10); assert.equal(x.count("music_waves"), 9 * 6);
    x.k._storey = 1; assert.equal(x.count("music_waves"), 6); assert.equal(x.get("music_waves").geometry.drawRange.start, 9 * 6); assert.equal(x.count("music_arrows"), 0);
  } finally { x.l.stop(); }
});
test("from the outside there is a button that opens the house", async () => { const x = await layer(three(), { _displayMode: 0 }); assert.equal(x.draws(), 0); assert.match(x.html(), /Show the waves indoors/); click(x, "open"); assert.deepEqual(x.k.did, ["inomhus"]); x.k._displayMode = 1; x.l.displayMode(); assert.equal(x.draws(), 3); assert.doesNotMatch(x.html(), /Show the waves/); x.l.stop(); });
test("a tap opens the box for the music that is there already, and only for what is in the list", async () => {
  const x = await layer(three(), { _player: { openUp: (e) => x.k.did.push("player " + e) } }); await click(x, "player", "media_player.hall"); await new Promise((r) => setTimeout(r, 50)); assert.deepEqual(x.k.did, ["player media_player.hall"]); await click(x, "player", "media_player.other"); await new Promise((r) => setTimeout(r, 50)); assert.equal(x.k.did.length, 1);
  x.k._control.timeTravel = () => true; click(x, "player", "media_player.hall"); assert.equal(x.k.did[1], "info media_player.hall"); x.l.stop();
});
test("the title is never told, the words are safe, and who leads is told", async () => {
  const x = await layer(three({ hall: { name: "<b>Hall" } })), h = x.html(); assert.doesNotMatch(h, new RegExp(TITLE)); assert.doesNotMatch(h, /<b>Hall</); assert.match(h, /&lt;b&gt;Hall/); assert.match(h, /leads the group/); assert.match(h, /follows Kitchen/); assert.match(h, /follow the volume, not the beat/); x.l.stop();
  const lead = await layer(three({ kitchen: { name: "<b>Kitchen" } })); assert.doesNotMatch(lead.html(), /<b>Kitchen/); assert.match(lead.html(), /follows &lt;b&gt;Kitchen/); lead.l.stop();
});
test("nothing plays, no place, no answer: the row says which", async () => {
  for (const [speakers, more, want] of [[{ kitchen: { at: K, state: "off" } }, {}, /No speaker or TV plays now/], [{ kitchen: {} }, {}, /What plays has no place in the house.*without a place in the house: 1/s], [{ kitchen: { at: K } }, { _hassLive: { connected: false } }, /Home Assistant is not responding/]]) { const x = await layer(speakers, more); assert.match(x.html(), want); assert.equal(x.draws(), 0); x.l.stop(); }
  const one = await layer({ kitchen: { at: K, volume: 0.25 } }); assert.match(one.html(), /<b>Kitchen plays<\/b> · volume 25 %/); one.l.stop(); const two = await layer({ kitchen: { at: K }, living: { at: L } }); assert.match(two.html(), /2 speakers play/); two.l.stop();
});
test("the same again builds nothing anew; a new volume does, without moving for longer; and something new that plays moves again", async () => {
  const x = await layer({ kitchen: { at: K, volume: 0.5 }, living: { at: L, state: "paused" } }); try {
    const m = x.get("music_waves"), set = (id, state, volume_level) => x.turn((S) => { S[id] = { ...S[id], state, attributes: { ...S[id].attributes, volume_level } }; }); set("media_player.kitchen", "playing", 0.5); assert.equal(x.get("music_waves"), m); x.l.arrows.since -= FLOW_MS; x.l.arrows.step();
    set("media_player.kitchen", "playing", 0.9); assert.notEqual(x.get("music_waves"), m); assert.equal(x.l.arrows.runs(), false); set("media_player.living", "playing", 0.5); assert.equal(x.l.arrows.runs(), true); assert.equal(x.count("music_waves"), 12); set("media_player.living", "paused", 0.5); assert.equal(x.count("music_waves"), 6);
  } finally { x.l.stop(); }
});
test("a drawing has one ink and no edges", async () => { const x = await layer({ kitchen: { at: K } }, { _lookIs: { paper: 1 } }), u = () => { x.count("music_waves"); const v = x.get("music_waves").material.uniforms; return [v.edged.value, v.color.value.x < 0.1]; }; assert.deepEqual(u(), [0, true]); x.k._lookIs = null; assert.deepEqual(u(), [1, false]); x.l.stop(); });
test("the example home is asked for two that play together while the layer is on, and no longer", async () => { const asked = [], x = await layer({ kitchen: { at: K } }, { _sourceObj: { music: (on) => asked.push(on) } }); assert.deepEqual(asked, [true]); x.l.stop(); x.l.stop(); assert.deepEqual(asked, [true, false]); });
