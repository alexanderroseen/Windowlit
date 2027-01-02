import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL("http://localhost/");
const base = new URL("../custom_components/windowlit/www/windowlit/", import.meta.url);
const load = name => import(new URL("fn/" + name + ".js", base));
const { privateView } = await load("private-view");
const { canSe } = await load("camera-live");
const { clipsAllowed, Clips } = await load("clip");
const { default: cameras } = await load("cameras");
const { default: time } = await load("time");
const { discoveries } = await load("idle-camera");
const { hiddenHome } = await load("dashboard-state");
const { Features } = await import(new URL("functions.js",base));
const { guarded } = await load("send");
const c = { id: "eye", image: "camera.eye" };

function card(role) {
  const states = { [c.image]: { attributes: { entity_picture: "/frame" } } };
  const k = { _config: {}, _hassLive: { states }, isAdmin: () => role !== "user", profileAllows: () => true };
  if (role === "guest") states["input_boolean.guest_mode"] = { state: "on" };
  if (role === "child") k._fn = { profile: () => "barn" };
  if (role === "sitter") k._fn = { profile: () => "barnvakt" };
  if (role === "wall") k._config.panel = "wall";
  return k;
}

// Expectations are independent of the predicates. Controls still require HA permission.
const matrix = {
  live: "110000", still: "010000", clips: "010000", timeline: "110000",
  presence: "110000", alarmWarning: "111111", alarm_control_panel: "110000",
  lockState: "110010", lock: "110000", cover: "110000", calendar: "110000", parcels: "110000",
  history: "110000", names: "110000", excludedRoom: "000000"
};
for (const [i, role] of ["user","admin","guest","child","sitter","wall"].entries()) {
  test("private view policy for " + role, async () => {
    const k = card(role);
    const allowed = privateView(k);
    const h = { entities:{}, states:Object.fromEntries(["calendar.events","person.resident","binary_sensor.smoke","lock.entry"].map(id =>
      [id,{state:"on",attributes:{device_class:id.endsWith(".smoke")?"smoke":undefined}}])) };
    const mode = allowed ? "" : role === "sitter" ? "sitter" : "guest";
    const seen = hiddenHome(h, mode).states;
    const profile = Object.assign(Object.create(Features.prototype), {
      profile: () => "barn", kidGroups: () => [{light:["light.mine"]}]
    });
    const results = {
      live: canSe(k,c), still: Boolean(cameras.imageHtml.call({k}, c)), clips: clipsAllowed(k,c),
      timeline: allowed, alarmWarning: !!seen["binary_sensor.smoke"],
      excludedRoom: profile.isAllowed("light.other"), calendar: !!seen["calendar.events"],
      presence: !!seen["person.resident"], names: !!seen["person.resident"],
      history: allowed, parcels: allowed, lockState: !!seen["lock.entry"]
    };
    for (const id of ["lock", "alarm_control_panel", "cover"]) {
      assert.ok(guarded(k._hassLive, id + ".entry"));
      results[id] = allowed;
    }
    for (const [id, values] of Object.entries(matrix))
      assert.equal(results[id], values[i] === "1", id);
    assert.equal(!!Object.assign(Object.create(cameras), {k, admin:true}).mayLineUp(c), allowed);
    if (!allowed) {
      let asked = 0;
      k._hassLive.callWS = () => asked++;
      const m = Object.assign(Object.create(time), {k});
      await m.fetchAll();
      m.skip(0, c.image, null, c.id);
      const memory = new Map([["motion", {}]]);
      assert.deepEqual(discoveries(k, k._hassLive, k._config, memory), []);
      assert.equal(memory.size, 0);
      assert.equal(asked, 0);
    }
  });
}

test("an active sheet, video, still and markers disappear in the update, before the next timer", () => {
  const k = card("admin"), calls = [];
  const clips = k._clipSheet = new Clips(k, () => {}, () => {});
  clips.pending = c; clips.v = {id:c.id};
  clips.el = {tagName:"VIDEO", pause:()=>calls.push("pause"), remove:()=>calls.push("remove")};
  k._sheet = {v:{id:"clip"}, close:()=>calls.push("close")};
  const layer = Object.assign(Object.create(cameras), {k, image:c.id, custom:[c], indoor:{textContent:"frame"},
    statusEl:{textContent:"name"}, live:{close:()=>calls.push("live")}, takeAway3d:()=>calls.push("markers"), lining:{check:()=>{}, end:()=>calls.push("lining")}, laid:{check:()=>{}, end:()=>calls.push("laid")}});
  k._config.childGuard_entity = "input_boolean.care";
  k._hassLive.states["input_boolean.care"] = {state:"on"};
  layer.update(k._hassLive);
  assert.deepEqual(calls, ["pause","remove","close","lining","laid","live","markers"]);
  assert.deepEqual([layer.image,layer.indoor.textContent,layer.statusEl.textContent,clips.v],[null,"","",null]);
  assert.equal(k._clipSheet,null);
  globalThis.location.search = "?panel=vagg";
  try { assert.equal(canSe(card("admin"),c),false); } finally { globalThis.location.search = ""; }
});

// Inventory of sensitive entry points, including a second call in an existing module.
const patterns = {
  camera: /\b(?:canSe|cameraMode|customCameras|openClip|clipsAllowed|mowAt|camerasNow|discoveries|cameraForSensor)\s*\(|ha-camera-stream|camera_proxy|media_source\/resolve_media/g,
  history: /history\/history_during_period|history\/period|retrieveHistoryLog\s*\(|logbook\/get_events/g,
  control: /\b(?:callService|_moreInfo|_call|profileAllows|guarded|modeNo|mayNot)\s*\(|hass-more-info/g,
  presence: /\b(?:persons|hidesNow|guestOn|sitterOn|homeLine|guestLooks|hiddenHome)\s*\(|calendar\/list_events|\/calendars\/|["']person\./g,
  navigation: /new URLSearchParams\(|\.get\(["'](?:rum|flyg|panel)["']\)|addEventListener\(["']keydown/g
};
function scan(src) {
  return Object.fromEntries(Object.entries(patterns).map(([id,re])=>[id,(src.match(re)||[]).length]).filter(([,n])=>n));
}
test("a new route requires a review and an explicit inventory entry", () => {
  const found = {};
  for (const dir of ["","fn/"]) for (const file of readdirSync(new URL(dir,base))) {
    if (!file.endsWith(".js") || file.startsWith("lang-")) continue;
    const row = scan(readFileSync(new URL(dir+file,base),"utf8"));
    if (Object.keys(row).length) found[dir+file] = row;
  }
  assert.deepEqual(scan("panel.openClip(); k._moreInfo('camera.x')"), {camera:1,control:1});
  assert.deepEqual(found, reviewed);
});
const reviewed = {
  "OrbitControls.js": {"navigation": 2},
  "datasource.js": {"control": 1},
  "fn/adjust-card.js": {"control": 1},
  "fn/adjust.js": {"control": 3},
  "fn/all-ok.js": {"control": 2},
  "fn/area-map.js": {"navigation": 1},
  "fn/area-rain.js": {"navigation": 1},
  "fn/drawer-log.js": {"navigation": 1},
  "fn/automation-view.js": {"presence": 2, "navigation": 1},
  "fn/away-section.js": {"presence": 3},
  "fn/away.js": {"history": 1, "presence": 5},
  "fn/bath-cools.js": {"history": 1},
  "fn/bus-draw.js": {"navigation": 1},
  "fn/camera-coverage.js": {"camera": 4},
  "fn/camera-data.js": {"camera": 1},
  "fn/camera-live.js": {"camera": 15, "control": 7},
  "fn/camera-save.js": {"camera": 1},
  "fn/camera-picture.js": {"navigation": 1},   // Escape closes it. Opened and kept open only by mayLineUp in cameras.js
  "fn/cameras.js": {"camera": 12, "control": 2, "navigation": 1},
  "fn/car-drive.js": {"presence": 2},
  "fn/catalogue-drag.js": {"navigation": 1},
  "fn/climate.js": {"control": 1},
  "fn/clip.js": {"camera": 24, "history": 1, "control": 1},
  "fn/control.js": {"control": 11},
  "fn/dashboard-card.js": {"control": 3, "presence": 3, "navigation": 1},
  "fn/dashboard-care.js": {"history": 1},
  "fn/dashboard-doorbell.js": {"camera": 6, "navigation": 1},
  "fn/cheap-machines.js": {"history": 1},   // how long the programmes of a machine have taken: only the longest time is shown, never when it ran
  "fn/dashboard-energy.js": {"navigation": 2},
  "fn/dashboard-home.js": {"history": 1},
  "fn/dashboard-lighting.js": {"history": 1},
  "fn/dashboard-pages.js": {"presence": 1},
  "fn/dashboard-state.js": {"presence": 7},
  "fn/devices3d.js": {"control": 1},
  "fn/door-picture.js": {"camera": 4, "control": 1},
  "fn/door-type.js": {"history": 1},
  "fn/draw-wall.js": {"navigation": 1},
  "fn/draw3d.js": {"navigation": 1},
  "fn/drawer.js": {"navigation": 2},
  "fn/drawing-find.js": {"navigation": 1},
  "fn/drawing-names-view.js": {"navigation": 1},
  "fn/house-proposals-view.js": {"navigation": 1},
  "fn/drawing-paper.js": {"navigation": 1},
  "fn/edit.js": {"navigation": 1},
  "fn/energy-cost-view.js": {"navigation": 1},
  "fn/energy.js": {"control": 1},
  "fn/event-choice.js": {"camera": 1},
  "fn/event-view.js": {"camera": 1, "control": 1, "presence": 2},
  "fn/extension.js": {"navigation": 1},
  "fn/field-walk.js": {"navigation": 1},
  "fn/find.js": {"control": 4, "presence": 1, "navigation": 2},
  "fn/fine-tune.js": {"navigation": 1},
  "fn/flag-place.js": {"navigation": 1},
  "fn/floors.js": {"navigation": 1},
  "fn/furnish-catalogue.js": {"navigation": 1},
  "fn/furnish-module.js": {"navigation": 2},
  "fn/furnish.js": {"navigation": 3},
  "fn/goodnight.js": {"control": 2},
  "fn/ground-snow.js": {"history": 1},
  "fn/handles.js": {"navigation": 1},
  "fn/heat.js": {"navigation": 2},
  "fn/home-state.js": {"presence": 6},
  "fn/home-status.js": {"presence": 2},
  "fn/home.js": {"presence": 5},
  "fn/house-check.js": {"control": 1},
  "fn/idle-anywhere.js": {"control": 1, "navigation": 2},
  "fn/idle-camera.js": {"camera": 3},
  "fn/idle-card.js": {"navigation": 1},
  "fn/idle-info.js": {"presence": 1},
  "fn/idle-row.js": {"presence": 7},
  "fn/image-mode.js": {"control": 2},
  "fn/indoor-camera.js": {"navigation": 1},
  "fn/lamp-search.js": {"navigation": 1},
  "fn/lamp-why.js": {"history": 1, "navigation": 1},
  "fn/lamps-waiting.js": {"control": 1},
  "fn/lamps3d.js": {"navigation": 2},
  "fn/last-move.js": {"history": 1},
  "fn/layers.js": {"navigation": 1},
  "fn/mode-bar.js": {"control": 1, "navigation": 1},
  "fn/mode-sheet.js": {"presence": 2},
  "fn/motion-coverage.js": {"camera": 1},
  "fn/motion-trail.js": {"history": 1},
  "fn/move-mark.js": {"navigation": 1},
  "fn/move-mode.js": {"navigation": 3},
  "fn/mower-turn.js": {"history": 1},
  "fn/multi.js": {"navigation": 1},
  "fn/music-trails.js": {"control": 3},
  "fn/panel.js": {"navigation": 2},
  "fn/patterns.js": {"history": 1},
  "fn/person-picture.js": {"presence": 3},
  "fn/photo.js": {"navigation": 2},
  "fn/plan-paste.js": {"navigation": 1},
  "fn/planning.js": {"navigation": 2},
  "fn/plant-strings.js": {"control": 5},
  "fn/play-rooms.js": {"control": 1, "navigation": 1},
  "fn/player-panel.js": {"control": 10},
  "fn/point-automation.js": {"navigation": 1},
  "fn/private-find.js": {"control": 1, "presence": 1},
  "fn/private-view.js": {"presence": 2},
  "fn/quick-card.js": {"control": 3, "navigation": 1},
  "fn/quick-lamp-sheet.js": {"navigation": 1},
  "fn/quick-menu.js": {"control": 7},
  "fn/quiet-sensors.js": {"history": 1},
  "fn/ride-along.js": {"navigation": 1},
  "fn/ride-replay.js": {"history": 2},
  "fn/robots.js": {"control": 2},
  "fn/scene-preview.js": {"navigation": 2},
  "fn/screen-actions.js": {"navigation": 2},
  "fn/search.js": {"navigation": 2},
  "fn/seasonal-objects.js": {"navigation": 1},
  "fn/security.js": {"camera": 2, "history": 2, "control": 3, "presence": 1},
  "fn/select.js": {"navigation": 2},
  "fn/send.js": {"control": 13, "presence": 2},
  "fn/sensors.js": {"control": 1},
  "fn/settings.js": {"navigation": 1},
  "fn/silent-list.js": {"control": 2},
  "fn/sitter.js": {"control": 1},
  "fn/sk-plan.js": {"navigation": 1},
  "fn/string-lights.js": {"navigation": 1},
  "fn/style.js": {"navigation": 1},
  "fn/surfaces.js": {"navigation": 3},
  "fn/indoor-plant.js": {"history": 1},
  "fn/thing-details.js": {"history": 1},
  "fn/thing-card.js": {"presence": 1},
  "fn/time.js": {"camera": 14, "history": 2, "presence": 1},
  "fn/touch.js": {"navigation": 3},
  "fn/two-places-form.js": {"presence": 1},
  "fn/two-places.js": {"presence": 4},
  "fn/walk-map.js": {"control": 1},
  "fn/walk-panel.js": {"camera": 2, "control": 4, "navigation": 1},   // profileAllows, _hides and secret() for each thing, canSe() for a camera; asked again at the press
  "fn/walk.js": {"control": 6, "navigation": 5},
  "fn/wall-record-view.js": {"camera": 1},
  "fn/wall-view.js": {"navigation": 1},
  "fn/weather-layer.js": {"history": 1},
  "fn/weather.js": {"navigation": 1},
  "fn/who-may.js": {"presence": 1},
  "functions.js": {"presence": 1},
  "pdf.min.js": {"navigation": 11},
  "twin.js": {"navigation": 1},
  "windowlit-card.js": {"control": 7, "navigation": 7},
};

test("the picture beside a door follows the same rule as the cameras", async () => {
  const { Security } = await load("security").then((m) => ({ Security: m.Security || m.default })), { DoorPictures } = await load("door-picture");
  for (const [role, sees] of [["admin", true], ["user", false], ["guest", false], ["child", false], ["sitter", false], ["wall", false]]) {
    const k = Object.assign(card(role), { _childMode: () => role === "child" });
    assert.equal(!!new DoorPictures(k, () => true, () => []).allowed(), sees, role);
    if (Security?.prototype?.seesPictures) assert.equal(!!Security.prototype.seesPictures.call({ k }), sees, role + " in the overview");
  }
});
