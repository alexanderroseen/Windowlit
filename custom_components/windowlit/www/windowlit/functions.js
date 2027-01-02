import { offline } from "./fn/control.js";
import { moduleFile } from "./fn/module-file.js";
import { adaptSource } from "./fn/new-source.js";
import { asNow, ready } from "./fn/old-words.js";

import { hasMowerMap } from "./fn/device-maps.js";
import { irrigation, valveAreas } from "./fn/water-day.js";
import { GUESTS, sitterOn } from "./fn/home-state.js";
import { listsOf } from "./fn/home-lists.js";

export const GROUPS = ["Overview", "Time", "Climate", "Security", "Garden", "Planning", "Appearance"];
export const TYPES = [["telefon", "Phone"], ["tile", "Tablet"], ["computer", "Computer"]];
const COST = { low: "light", average: "average", high: "heavy on the tablet" };

// A list of aircraft, known by what is in it: the same test as in the file of the layer, which is not fetched before it is chosen.
const AIRCRAFT = { kinds: { sensor: true, switch: true }, state: (s) => Object.entries(s.attributes || {}).some(([k, l]) => Array.isArray(l) && ((k === "flights" && !l.length) || l.some((f) => !!f && typeof f === "object" && [f.latitude, f.longitude].every((v) => v !== null && v !== "" && Number.isFinite(Number(v))) && "altitude" in f && ("heading" in f || "ground_speed" in f)))) };

export function supportsDrawing(id, model, files = {}) {
  switch (id) {
    case "cameras": case "robots": return true;
    case "tree": return !!model.tree?.length;
    case "places": return !!model.room?.some(r => r.box?.length === 4);
    case "plants": return !!files["plants.json"];
    case "lawn": return !!files["grasmatta.json"];
    case "surroundings": return !!(model.surroundings?.neighbours?.length || model.surroundings?.roads?.length);
    case "bildlage": return !!files["bild/index.json"];
    default: return false;
  }
}
// The plants that come with Windowlit stand on the plot of the example villa, and in no other home.
const plantsOfExample = (card) => (card._demohus?.() === "villa-1-storey" ? { "plants.json": 1 } : undefined);
export const FEATURES = [
  { id: "everythingOk", nameLabel: "Is everything OK?", group: "Overview", cost: "low", standard: [1, 1, 1], description: "Unlocked, open, lit without motion, batteries, devices not responding – in plain words below the house and in 3D." },
  { id: "atHome", nameLabel: "Home/away", group: "Overview", cost: "low", standard: [1, 1, 1], description: "Who is home and whether the car is home. Rooms with motion glow faintly for a while (not who)." },
  { id: "find", nameLabel: "Find", group: "Overview", cost: "low", standard: [1, 1, 1], description: "Search for a room, a thing, a light or a sensor – the camera flies there and marks it. Shows only what the profile may see." },
  { id: "ga", nameLabel: "Walk around", group: "Overview", cost: "average", standard: [1, 1, 1], description: "Stand in the house at eye level and walk between the rooms: tap where you want to go (or W A S D/arrows), drag to look, choose a room under Go to. Mini map in the corner, and look at a light to turn it on or off. Full walls and ceilings while you walk." },
  { id: "bus", nameLabel: "Bus on the street", group: "Overview", cost: "average", standard: [1, 1, 1], description: "The next bus from the stop, and the bus rolling onto the street at departure. Administrators can draw the bus route and stop in 3D." },
  { id: "sun", nameLabel: "Real sun", group: "Appearance", cost: "low", standard: [1, 1, 1], description: "The sun where it is right now, in the right direction – light and shadows fall as in reality." },
  { id: "season", requires: ["plot"], nameLabel: "Season", group: "Appearance", cost: "low", standard: [0, 0, 1], description: "Choose now, spring, summer, autumn or winter: the grass, the leaves, the snow and the sun's path adapt. A sign says clearly when it is not the current state." },
  { id: "weather", nameLabel: "Weather", group: "Climate", cost: "high", standard: [0, 1, 1], description: "Rain and snowfall, trees moving in the wind, cloudiness and the outdoor temperature on the facade." },
  { id: "aircraft", nameLabel: "Aircraft", group: "Time", cost: "average", standard: [0, 0, 0], own: true, description: "The five nearest aircraft that fly past, round the house in the direction and at the height above the horizon where they are seen from the home, with a thin line where they were. A sign says the airline, from and to, altitude and speed, and a tap tells the rest. Also in the screensaver. Needs a sensor in Home Assistant with a list of aircraft, such as the integration Flightradar24. Windowlit fetches nothing itself. Not with low picture quality." },   // own: the screensaver asks what is chosen
  { id: "climate", system: "heat", nameLabel: "Indoor climate", group: "Climate", cost: "low", standard: [0, 1, 1], description: "Temperature and humidity in every room. The Heat map button colours the floors by temperature, with the figure in every room." },
  { id: "bath-steam", nameLabel: "Steam in the bathroom", group: "Climate", cost: "low", standard: [1, 1, 1], description: "Soft steam in a bathroom while its humidity is 70 % or more, as after a shower. The more humid, the more steam. Needs a humidity sensor in the room." },
  { id: "air-trails", system: "heat", nameLabel: "Warmth and air", group: "Climate", cost: "low", standard: [0, 0, 0], description: "A calm arrow through an opening shows which way warm air goes: from the warmer room to the cooler, up an open stair, and out through a window that is open. It is wider when the difference is greater, and dashed when nobody knows if the door is open. A fan, an air purifier or a heat pump that runs shows where it blows. The panel says the same in words. An estimate from the thermometers, not a measurement." },
  { id: "energy", system: "energy", nameLabel: "Power right now", group: "Climate", cost: "low", standard: [0, 0, 1], description: "How much the house uses now, the electricity price and which appliances use power – with the power in 3D." },
  { id: "time", nameLabel: "Time travel", group: "Time", cost: "average", standard: [1, 0, 1], description: "What happened? Drag back in time (24 h, 7 days or any day): lights, doors, locks and motion as they were, events in a list – and the sun and shadows on any day. Off in babysitter mode." },
  { id: "pattern", nameLabel: "Patterns → automation", group: "Time", cost: "low", standard: [0, 0, 1], admin: true, description: "Looks for habits in 14 days of history (e.g. the hall light turns on weekdays at 06:40) and opens HA's automation editor pre-filled. Nothing is saved until you save in HA." },
  { id: "point-automation", nameLabel: "Sensor and light → automation", group: "Time", cost: "low", standard: [0, 0, 0], admin: true, description: "Tap a motion sensor, a door or a button in the house and then a light: the automation editor of Home Assistant opens, filled in. Also with two lists. Nothing is saved until you save there. Found under Design → Automation." },
  { id: "cameras", modelRef: true, nameLabel: "Cameras", group: "Security", cost: "low", standard: [0, 0, 1], description: "Where the cameras are and what they see: a cone on the ground when you open the list, or when the camera sees a person, a vehicle or an animal. Follows Time travel. Picture and live for administrators only." },
  { id: "robots", modelRef: true, nameLabel: "Robots", group: "Overview", cost: "low", standard: [1, 0, 1], description: "The vacuum where it is right now, the room it is cleaning and the track from the run – and the mower's state (in winter storage, mowing, error). Nothing is controlled." },
  { id: "pets", nameLabel: "Pets", group: "Overview", cost: "low", standard: [0, 0, 0], description: "Your dog or cat in the 3D view, in the room or on the plot where its sensors say it is: a flap, a room sensor or GPS. An administrator adds the pets in the Pets row." },
  { id: "music-trails", nameLabel: "Music between the rooms", group: "Overview", cost: "low", standard: [0, 0, 0], description: "Soft waves round a speaker or a TV that plays, where it stands. They are stronger when the volume is higher. Speakers that play the same in a group have a trail from the one that leads to the others. The panel says the same in words, and a tap there opens the player. The waves follow the volume, not the beat, and what is played is not shown." },
  { id: "show", nameLabel: "Devices on the map", group: "Overview", cost: "average", standard: [1, 1, 1], description: "The \"Show:\" row – lights, locks, sensors etc. as symbols and a list." },
  { id: "places", modelRef: true, nameLabel: "Shortcuts to places", group: "Overview", cost: "low", standard: [1, 1, 1], description: "Buttons that fly to your rooms and outdoor areas." },
  { id: "plants", modelRef: true, nameLabel: "Plants – names and info", group: "Garden", cost: "high", standard: [1, 1, 1], description: "Plants on the map: trees, shrubs and beds with names, rings, info and moving. Turn off if the view gets slow." },
  { id: "zigbee", nameLabel: "Zigbee devices", group: "Planning", cost: "average", standard: [0, 0, 0], description: "The Zigbee button: where the devices are." },
  { id: "rorligt", nameLabel: "Curtain and cover", group: "Planning", cost: "low", standard: [1, 1, 1], description: "Curtains and the hot-tub cover in the picture stand as they do for real, open or closed. Only shown here, nothing is moved." },
  { id: "relocateLamps", nameLabel: "Move lights", group: "Planning", cost: "low", standard: [0, 0, 1], admin: true, description: "The button for moving lights and fixtures." },
  { id: "network", nameLabel: "The network (Wi-Fi, Zigbee, Z-Wave and Matter)", group: "Planning", cost: "low", standard: [0, 0, 1], admin: true, description: "The Network button: the Wi-Fi access points in 3D, how they connect and how strong the link is, which devices go through which – and advice on what would improve. Where the router has sensors for it, the lines are thicker the more goes through them. The Zigbee, Z-Wave and Matter networks are reached from the same button when the home has them. Read only, nothing in the networks is changed." },
  { id: "lamp-trail", nameLabel: "What turned on the light", group: "Planning", cost: "low", standard: [0, 0, 0], admin: true, description: "When an automation turns on a light, a trail of light runs once from the motion sensor, the door or the button that started it to the light. The box of the light says the same in words. Only when Home Assistant says for certain what started it. It shows where somebody moves: only for administrators, never on a screen for a child, a babysitter or a guest." },
  { id: "motion-trail", nameLabel: "The way through the house", group: "Planning", cost: "low", standard: [0, 0, 0], admin: true, visit: true, description: "In which order the motion sensors reacted the latest 5, 15 or 60 minutes, as a trail through the doors and the stairs. Older parts fade, and the panel says the same in words. Sensors cannot tell people apart, so nobody is named. It shows how people move at home: only for administrators, never on a screen for a child, a babysitter or a guest and never in the screensaver. It is off again the next time the page is opened, and nothing is saved." },   // visit: chosen for this visit to the page only, never saved
  { id: "sensors", nameLabel: "Sensor planning", group: "Planning", cost: "low", standard: [0, 0, 1], admin: true, description: "Where the house lacks sensors: water points without a leak sensor, openings without a door/window sensor and rooms without a thermometer – a shopping list and markers in 3D. Camera coverage: what the cameras see and don't see, and suggestions for new camera places." },
  { id: "planera", nameLabel: "Measure and rethink", group: "Planning", cost: "low", standard: [0, 0, 1], description: "Measure distance and height between two points in 3D. Administrators can also make drafts (Rethink): move, rotate, remove and add furniture and things without changing the house." },
  { id: "items", nameLabel: "Objects", group: "Planning", cost: "low", standard: [1, 1, 1], description: "Furniture and things as in reality: add from the kit (sofa, table, bed, shelf, lights …) with your own sizes and colours, replace or hide the model's furniture. Add light searches models from Govee and Zigbee2MQTT. Everyone sees the objects; only administrators can change them (Add object, Change object)." },
  { id: "designer", nameLabel: "House drawer", group: "Planning", cost: "low", standard: [0, 0, 1], admin: true, description: "Give the rooms your own names and link them to HA's areas – or draw your own house on a grid (walls and rooms in metres) that is shown in 3D instead of the model." },
  { id: "export", nameLabel: "File and export", group: "Planning", cost: "low", standard: [0, 0, 1], description: "Save the house as a 3D file (.glb), a drawing with measures or a twin file (.json) under Design → File and export." },
  { id: "tips", nameLabel: "Help text", group: "Appearance", cost: "low", standard: [1, 1, 1], description: "The line below the view about how to rotate and zoom." },
  { id: "idle", nameLabel: "Idle and doorbell", group: "Overview", cost: "low", standard: [0, 1, 0], description: "For the wall tablet: after 2 minutes without a tap it goes back to the start view. From 22 to 06 the screen is dimmed and the first tap only wakes it. When the doorbell rings the camera is shown for 30 seconds." },
  { id: "event-view", nameLabel: "When something happens", group: "Overview", cost: "low", standard: [1, 1, 1], description: "The camera in the corner for 15 seconds when a gate opens, the car comes home or a parcel lies outside, and a line of text for as long as it is so. What is shown is chosen for the whole home under Your home." },
  { id: "vilavrid", nameLabel: "Rotate the house when idle", group: "Overview", cost: "high", standard: [0, 0, 0], description: "The usual 3D view turns slowly, one lap in 8 minutes, when nobody touches the screen. Needs Idle and doorbell. The screensaver has its own: Camera movement. Still at night and with reduced motion." },
  { id: "roomName", nameLabel: "Room names in the view", group: "Appearance", cost: "low", standard: [1, 1, 1], description: "The rooms' names, how many lights are on and the temperature as text in the 3D view. Outdoors one line for the whole house. At most eight at a time." },
  { id: "isOpen", nameLabel: "Open doors and windows", group: "Overview", cost: "low", standard: [1, 1, 1], description: "An open door or window gets a coloured surface in the opening and the sign Open. Only in the new design." },
  { id: "visanar", nameLabel: "Show only when …", group: "Appearance", cost: "low", standard: [1, 1, 1], description: "Objects that show or come alive from an entity: the Christmas tree at Christmas, the fridge opening, the stove glowing. Rules in YAML: show_when, live." },
  { id: "compass", nameLabel: "Compass", group: "Appearance", cost: "low", standard: [1, 1, 1], description: "A small compass in the corner of the view that shows where north is and follows the camera. Tap it and the view turns so that north is up." },
  { id: "throughWall", nameLabel: "See through walls", group: "Appearance", cost: "average", standard: [1, 0, 1], description: "Indoors and close up, the walls between you and the room fade away so that the room shows. Not while you place or furnish." },
  { id: "goodnight", nameLabel: "Good night", group: "Overview", cost: "low", standard: [0, 0, 0], description: "The Good night button: the rooms turn off one at a time and the camera follows. If a door is unlocked, it asks first whether to lock it. On a child's screen only the child's room." },
  { id: "barnvakt", nameLabel: "Babysitter panel", group: "Overview", cost: "low", standard: [0, 0, 0], profile: true, description: "Big buttons for the rooms' lights, the TV and Find. Started by the Babysitter profile." },
  { id: "plotBoundary", modelRef: true, nameLabel: "Plot boundary", group: "Garden", cost: "low", standard: [0, 0, 0], description: "The plot boundary with boundary markers in the corners. The ground outside the plot becomes striped and what stands there gets a sign." },
  { id: "lawn", modelRef: true, nameLabel: "The lawn", group: "Garden", cost: "low", standard: [0, 0, 0], description: "The robot mower's map: where the lawn actually is and the exclusions the mower drives around – the same map as in the garden map." },
  { id: "watering", requires: ["plot"], nameLabel: "Watering zones", group: "Garden", cost: "low", standard: [0, 0, 1], description: "Where your irrigation valves water, as surfaces on the plot, and which one runs. A place that is only guessed is dashed. Is there only when Home Assistant has such a valve." },
  { id: "surroundings", modelRef: true, nameLabel: "The neighbourhood", group: "Appearance", cost: "average", standard: [0, 1, 1], description: "The neighbouring houses with facades, roofs and hedges as in reality, and street lights that turn on at dusk." },
  { id: "tree", modelRef: true, nameLabel: "Trees and bushes", group: "Appearance", cost: "average", standard: [0, 1, 1], description: "The garden's trees and hedges with real shapes, and the forest around the plot. The leaves follow the season and the conifers get snow on their branches." },
  { id: "photo", nameLabel: "Photo mode", group: "Appearance", cost: "average", standard: [0, 0, 1], description: "A view for sharing: free camera, focal length, depth of field, photo-like light, pictures up to 4K and a short film where the camera flies around the house or through your own views. The buttons do not show in the picture." },
  { id: "surfaces", nameLabel: "Custom surfaces", group: "Appearance", cost: "low", standard: [1, 1, 1], description: "Floors, walls, facade, roof and furniture with your own material or a photo you take (Take a photo). Everyone sees the surfaces; only administrators can change them with the Change surfaces button." },
  { id: "bildlage", modelRef: true, nameLabel: "Picture mode", group: "Appearance", cost: "low", standard: [1, 1, 0], description: "Pictures of the house (day, dusk and night, five views) with tappable lights and doors instead of 3D – for tablets that can't keep up. Turns on by itself when 3D is slow; Show 3D goes back." },
  { id: "prestanda", nameLabel: "Performance meter", group: "Appearance", cost: "low", standard: [0, 0, 0], admin: true, description: "Frames/s, draw calls and triangles in a corner – for measuring on the tablet." },
];

const KIND = {
  koll: ["everythingOk", "atHome", "bus", "climate", "energy", "cameras", "robots"],
  tools: ["find", "ga", "time", "pattern", "places", "relocateLamps", "planera", "items", "designer", "export", "photo", "surfaces"],
  display: ["visanar", "tips", "idle", "event-view", "vilavrid", "goodnight", "barnvakt", "prestanda", "bildlage", "point-automation"],
};
const LAYER_GROUP = { show: "hemmet", pets: "hemmet", roomName: "hemmet", throughWall: "hemmet", compass: "hemmet", plotBoundary: "tomten", lawn: "tomten", watering: "tomten", plants: "tomten", tree: "tomten", surroundings: "tomten", sun: "time", season: "time", weather: "time", aircraft: "time", zigbee: "planera", network: "planera", "lamp-trail": "planera", "motion-trail": "planera", sensors: "planera" };
for (const f of FEATURES) { f.kind = Object.keys(KIND).find((s) => KIND[s].includes(f.id)) || "layer"; if (f.kind === "layer") f.layerGroup = LAYER_GROUP[f.id] || "hemmet"; }

export const BASE_VIEW = [
  { id: "huset", text: "The house and your plot as you have drawn it. No forest and no neighbourhood.", nameLabel: "House and plot", icon: "M4 11 12 4l8 7v9h-5v-6H9v6H4z", layer: { surroundings: false, tree: false } },
  { id: "tomten", text: "The house with the garden's trees, shrubs and ground. No neighbours.", nameLabel: "With the garden", icon: "M12 2 6 11h3l-4 6h6v5h2v-5h6l-4-6h3z", layer: { surroundings: false, tree: true } },
  { id: "neighbourhood", text: "As With the garden, plus neighbouring houses and surroundings.", nameLabel: "With the neighbourhood", icon: "M1 21V11l5-4 5 4v10zm12 0V8l5-4 5 4v13zM4 15h4v4H4zm12-4h4v4h-4z", layer: { surroundings: true, tree: true } },
];
export const LAYER_GROUPS = [{ id: "hemmet", nameLabel: "The home" }, { id: "tomten", nameLabel: "The plot" }, { id: "time", nameLabel: "Time and weather" }, { id: "planera", nameLabel: "Design", admin: true }];
export const LAYER_TEXT = {
  show: ["Devices", "Lights, locks and sensors as symbols in the view."],
  roomName: ["Room names", "Names, lit lights and temperature in the rooms."],
  pets: ["Pets", "Your dog or cat where its sensors say it is."],
  "music-trails": ["Music between the rooms", "Waves round what plays, and trails between speakers that play the same."],
  isOpen: ["Open", "Open doors and windows show as a coloured surface with a sign."],
  "bath-steam": ["Steam in the bathroom", "Steam while the air in a bathroom is very damp."],
  "air-trails": ["Warmth and air", "Which way warm air goes between the rooms, estimated from the thermometers, and where fans blow."],
  compass: ["Compass", "Shows where north is. Tap it to turn the view so that north is up."],
  throughWall: ["See through walls", "The walls in front of the room fade away when you are close."],
  plotBoundary: ["Plot boundary", "The plot boundary with boundary markers in the corners."],
  lawn: ["Mowing border", "The lawn the robot mower covers, with exclusions."],
  watering: ["Watering zones", "Where the irrigation valves water, and which one runs."],
  plants: ["Plants – names and info", "Plants on the map: trees, shrubs and beds with names, rings, info and moving."],
  sun: ["Real sun", "Light and shadows from where the sun is now."],
  season: ["Season", "Grass, leaves and snow for the chosen season."],
  weather: ["Weather", "Rain, snow, wind and clouds as outside right now."],
  aircraft: ["Aircraft", "The aircraft that fly past, in the direction and at the height where they are seen from the home. The five nearest."],
  zigbee: ["Zigbee devices", "Where the Zigbee devices are in the house."],
  network: ["The network", "Wi-Fi, Zigbee, Z-Wave and Matter: how the devices reach each other."],
  "lamp-trail": ["What turned on the light", "A trail of light from the sensor to the light it turned on. Only for administrators: it shows where somebody moves."],
  "motion-trail": ["The way through the house", "The order in which the motion sensors reacted. Only for administrators, and only until the page is closed: it shows how people move at home."],
  sensors: ["Sensor plan", "Where the house lacks sensors."],
};

export const TOOLS_TEXT = {
  find: "Search for a room, a thing or a light – the camera flies there.",
  ga: "Walk around the house at eye level.",
  time: "Drag back in time and see what happened.",
  pattern: "Finds habits in the history and suggests automations.",
  places: "Buttons that fly to your rooms and outdoor areas.",
  relocateLamps: "Move lights and fixtures.",
  planera: "Measure distances and make drafts with Rethink.",
  items: "Furniture and things: add, replace and hide.",
  designer: "Room names, HA areas and your own house drawings.",
  export: "Save the house as a 3D file or twin file.",
  photo: "Pictures and film of the house in high resolution.",
  surfaces: "Your own materials and photos on floors, walls and furniture.",
};
export const CHIP_LAYER = ["plotBoundary", "lawn", "plants", "weather", "zigbee"];
export const alwaysDar = (f) => !!f && (f.kind === "tools" || f.kind === "koll");

export const CHECK_PLOT = {

  everythingOk: "No locks, doors, windows or batteries were found in HA. Add them in HA under Settings → Devices & services.",
  atHome: "There are no people in HA. Add people in HA under Settings → People.",
  bus: "There is no bus stop in HA. Add an integration for public transport in HA under Settings → Devices & services.",
  cameras: "There are no cameras in HA. Add them in HA under Settings → Devices & services.",
  robots: "There is no robot vacuum or robot mower in HA. Add it in HA under Settings → Devices & services.",
  climate: "There are no room temperature sensors in HA. Add sensors and assign them to rooms in HA.",
  energy: "There is no electricity meter in HA. Add it in HA under Settings → Energy.",
  weather: "The weather outside shows when the Weather layer is on. Turn it on here or in the layer panel.",
};

export const PROFILER = {
  alla: { nameLabel: "All features" },
  barnvakt: { nameLabel: "Babysitter", turnedOn: ["barnvakt"], allow: ["sun", "weather", "bus", "places", "tips", "goodnight", "bildlage", "idle", "roomName", "throughWall", "visanar"],
    desc: "Rooms, lights, TV and Find. No locks, cameras, history or settings." },
  barn: { nameLabel: "Child", turnedOn: ["goodnight"], allow: ["sun", "weather", "bus", "tips", "bildlage", "idle", "visanar"],   // visanar: what is shown only at Christmas is away in July here too
    desc: "The child's room and Good night. Only the lights in the child's room can be controlled." },
};

const CHILD_GUARD_DOMAINS = ["light", "media_player", "fan"];
const KID_DOMAINS = ["light"];
const FULL_MS = 10 * 60e3;
const META = Object.fromEntries(FEATURES.map((f) => [f.id, f]));
export const costText = (k) => COST[k] || k;

const KEY = "sg_hus_skarmar";
const LS_VIEW = "sg_hus_skarm_vy", LS_ID = "sg_hus_skarm_id", LS_TYPE = "sg_hus_skarm_typ", LS_CUSTOM = "sg_hus_skarm_egna", LS_CACHE = "sg_hus_skarmar_cache";
const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const lsJson = (k, d) => { try { return asNow(JSON.parse(ls.get(k))) || d; } catch (e) { return d; } };

/** Before the first Features: what this display has saved can have the names of before. */
export const savedReady = () => ready([LS_TYPE, LS_CACHE, LS_CUSTOM, LS_VIEW].map((k) => { const x = ls.get(k); try { return JSON.parse(x); } catch (e) { return x; } }));

export function guessType() {
  const w = Math.min(screen.width || innerWidth, screen.height || innerHeight);
  if (w < 600) return "telefon";
  return matchMedia("(pointer: coarse)").matches ? "tile" : "computer";
}

export function denHasTheDisplay() {
  let id = ls.get(LS_ID);
  if (!id || !/^[a-z0-9]{6,20}$/.test(id)) { id = "s" + Math.random().toString(36).slice(2, 10); ls.set(LS_ID, id); }
  let type = asNow(ls.get(LS_TYPE));
  if (!TYPES.some(([t]) => t === type)) { type = guessType(); ls.set(LS_TYPE, type); }
  return { id, type };
}

const LOOK = new Set(["sun", "season", "weather", "surroundings", "surfaces", "tree", "isOpen", "rorligt", "visanar", "throughWall"]);

export class Features {
  constructor(card) {
    this.card = card;
    this.display = denHasTheDisplay();
    this.data = lsJson(LS_CACHE, { standard: {}, displays: {} });
    this.custom = lsJson(LS_CUSTOM, {});
    this.visit = new Set();   // what is chosen only until the page is closed
    this.activeOnes = new Map();
    this.loading = new Map();
    this.error = new Set(); this.failed = new Map(); this.toFetch = new Set();   // toFetch: files that are asked for again by themselves
    this.retrieved = false;
  }

  get hass() { return this.card._hass; }
  get admin() { return this.card.isAdmin(); }
  get loadUp() {
    const c = this.card._config || {};
    return Object.assign(c.zigbee ? { zigbee: true } : {}, c.features || {});
  }

  varde(id, displayId = this.display.id, type) {
    const f = META[id]; if (!f) return false;
    if (f.visit) return displayId === this.display.id && this.visit.has(id) && this.loadUp[id] !== false;   // the card settings can take it away and never turn it on
    if (displayId === this.display.id && id in this.loadUp) return !!this.loadUp[id];
    const s = displayId && this.data.displays && this.data.displays[displayId];
    type = type || (s && s.type) || this.display.type;
    if (s && s.features && id in s.features) return !!s.features[id];
    if (displayId === this.display.id && id in this.custom) return !!this.custom[id];
    const st = this.data.standard && this.data.standard[type];
    if (st && id in st) return !!st[id];
    return !!f.standard[TYPES.findIndex(([t]) => t === type)];
  }

  /** Whether this kind of display has it on when nobody has chosen on the display itself. */
  standardOn(id) { const type = this.type(), st = this.data.standard && this.data.standard[type]; return st && id in st ? !!st[id] : !!META[id]?.standard[TYPES.findIndex(([t]) => t === type)]; }

  type() { const s = this.data.displays && this.data.displays[this.display.id]; return (s && s.type) || this.display.type; }

  fits(f) {
    const d = this.card._data;

    if (f.id === "plotBoundary") return !!(d && d.plotBoundary);
    if (f.id === "event-view") return Array.isArray(this.data?.events) && this.data.events.length > 0;   // without a choice for the home nothing is there and no file is fetched
    if (f.id === "watering" && !irrigation(this.card._hass?.states, 0, valveAreas(this.card._plan)).length) return false;
    if (f.modelRef && d && d.drawn && !(f.id === "lawn" && hasMowerMap(this.card._hass, this.card._config?.mower)) && !supportsDrawing(f.id, d, this.card._drawingFiles?.files || plantsOfExample(this.card))) return false;
    if ((f.requires || []).includes("plot") && d && d.type === "apartment") return false;

    if (f.system && this.sysLib && !this.sysLib.shows(this.card, this.sys, f.system)) return false;
    return true;
  }

  active(id) {
    const f = META[id]; if (!f || this.error.has(id)) return false;
    if (!this.fits(f)) return false;
    if (this.lent && this.lent.has(id) && this.admin && !f.profile) return true;
    const P = PROFILER[this.profile()];
    const V = this.card._rest, turnedOn = alwaysDar(f) ? !this.concealed(id) : V && V.idling && f.kind === "layer" && !f.own && !(id in this.loadUp) ? V.layer(id) : this.varde(id);
    if (P.turnedOn || P.allow) return (P.turnedOn || []).includes(id) || ((P.allow || []).includes(id) && turnedOn);
    return !f.profile && turnedOn && (!f.admin || this.admin || !!this.held?.has(id));
  }

  finns(id) {
    const f = META[id]; if (!f || !this.fits(f) || f.profile) return false;
    if (id === "aircraft" && !this.varde(id) && !listsOf(this.hass).of(AIRCRAFT).length) return false;   // nothing to choose without a list, but a choice that is made can be taken back
    const P = PROFILER[this.profile()];
    if (P.turnedOn || P.allow) return (P.turnedOn || []).includes(id) || (P.allow || []).includes(id);
    return !f.admin || this.admin;
  }

  concealed(id) { return (id in this.loadUp && !this.loadUp[id]) || this.view().hide.includes(id); }

  view() {
    const s = this.data.displays && this.data.displays[this.display.id], v = (s && s.view) || lsJson(LS_VIEW, {});
    const itemList = (x) => (Array.isArray(x) ? x.filter((i) => typeof i === "string" && META[i]).slice(0, 60) : []);
    const k = v.koll || {};
    return { koll: { order: itemList(k.order), hiddenOnes: itemList(k.hiddenOnes) }, hide: itemList(v.hide) };
  }

  last(id) {
    if (META[id]?.visit) return this.loadUp[id] === false ? "yaml" : "";
    if (id in this.loadUp) return "yaml";
    if (this.admin) return "";
    const s = this.data.displays && this.data.displays[this.display.id];
    return s && s.features && id in s.features ? "admin" : "";
  }
  viewLast() { if (this.admin) return ""; const s = this.data.displays && this.data.displays[this.display.id]; return s && s.view ? "admin" : ""; }
  async assignView(others) {
    const v = this.view(); others(v); ls.set(LS_VIEW, JSON.stringify(v));
    if (this.admin && this.hass && this.hass.callWS) {
      try { await this.write((d) => { const s = d.displays[this.display.id] || (d.displays[this.display.id] = { type: this.display.type, nameLabel: this.nameLabel() }); s.view = v; }); }
      catch (e) { console.warn("sg-hus-3d: the view was saved only on this screen", e); }
    }
    await this.apply();
  }

  profileGround() {
    const c = this.card._config || {};
    if (c.profile && PROFILER[c.profile]) return c.profile;
    const s = this.data.displays && this.data.displays[this.display.id], own = s && PROFILER[s.profile] ? s.profile : "alla";
    if (own === "alla" && this.display.type === "tile" && this.hass && this.hass.states && sitterOn(this.hass.states, c, listsOf(this.hass).of(GUESTS))) return "barnvakt";
    return own;
  }
  profile() { return this.admin && this.fullTo > Date.now() ? "alla" : this.profileGround(); }
  limited() { return this.profile() !== "alla"; }
  profileVia() {
    const c = this.card._config || {}, s = this.data.displays && this.data.displays[this.display.id];
    if (c.profile && PROFILER[c.profile]) return "yaml";
    return s && PROFILER[s.profile] && s.profile !== "alla" ? "display" : this.profileGround() !== "alla" ? "hjalpare" : "";
  }
  kidRoom(displayId = this.display.id) {
    const c = this.card._config || {}; if (displayId === this.display.id && Array.isArray(c.room)) return c.room;
    const s = this.data.displays && this.data.displays[displayId]; return (s && Array.isArray(s.room)) ? s.room : [];
  }

  kidGroups() {
    const g = this.card._data ? this.card._data.roomGroups : [], v = this.kidRoom();
    return v.length ? g.filter((x) => v.includes(x.id)) : g.filter((x) => /s rum$/i.test(x.nameLabel));
  }

  isAllowed(ent) {
    const p = this.profile(); if (p === "alla" || !ent) return true;
    const dom = String(ent).split(".")[0];
    if (p === "barn") return KID_DOMAINS.includes(dom) && (dom === "x" || this.kidGroups().some((g) => g.light.includes(ent)));
    return CHILD_GUARD_DOMAINS.includes(dom);
  }

  displayRead(displayId = this.display.id) { const s = this.data.displays && this.data.displays[displayId], l = (s && s.read) || {}; return { only: !!l.only, angle: !!l.angle }; }
  read_(what) { return !(this.admin && this.fullTo > Date.now()) && this.displayRead()[what]; }
  only() { return this.read_("only"); }
  async assignRead(displayId, what, turnedOn) {
    await this.write((d) => { const s = d.displays[displayId] || (d.displays[displayId] = { type: this.display.type, nameLabel: this.nameLabel(displayId) }); s.read = Object.assign({}, s.read, { [what]: !!turnedOn }); });
    await this.apply();
  }
  async assignProfile(displayId, profile, room) {
    await this.write((d) => {
      const s = d.displays[displayId] || (d.displays[displayId] = { type: this.display.type, nameLabel: this.nameLabel(displayId) });
      if (PROFILER[profile]) s.profile = profile;
      if (Array.isArray(room)) s.room = room.map(String).slice(0, 20);
    });
    await this.apply();
  }
  fullMode(turnedOn) {
    if (!this.admin) return;
    clearTimeout(this._fullT);
    this.fullTo = turnedOn ? Date.now() + FULL_MS : 0;
    if (turnedOn) this._fullT = setTimeout(() => { this.fullTo = 0; this.apply(); }, FULL_MS + 50);
    return this.apply();
  }

  nameLabel(displayId = this.display.id) { const s = this.data.displays && this.data.displays[displayId]; return (s && s.nameLabel) || (displayId === this.display.id ? "This screen" : displayId); }

  async retrieve() {
    if (!this.hass || !this.hass.callWS) return;
    const system = this.loadSystem();   // another key: read at the same time, one wait less at the start
    try {
      this.data = Object.assign({ standard: {}, displays: {} }, (await (await import(new URL("./fn/ha-storage.js" + new URL(import.meta.url).search, import.meta.url).href)).read(this.hass, KEY)) || {});
      ls.set(LS_CACHE, JSON.stringify(this.data));
      this.retrieved = true;
      if (this.admin) await this._register();
    } catch (e) { console.warn("sg-hus-3d: could not read the feature choices from HA, using the latest copy", e); }
    await system;
    await this.apply();
  }

  async _register() {
    if (/Headless|Electron/.test(navigator.userAgent)) return;
    const s = this.data.displays[this.display.id];
    const now = Date.now();
    if (s && s.latest_seen && now - Date.parse(s.latest_seen) < 3600e3) return;
    await this.write((d) => {
      const x = d.displays[this.display.id] || {};
      if (!x.nameLabel) {
        const tn = TYPES.find(([t]) => t === this.display.type)[1];
        const n = Object.values(d.displays).filter((y) => y.type === this.display.type).length + 1;
        x.nameLabel = `${tn} ${n}`;
      }
      x.type = x.type || this.display.type;
      if (!x.features && Object.keys(this.custom).length) x.features = Object.assign({}, this.custom);
      x.latest_seen = new Date(now).toISOString();
      d.displays[this.display.id] = x;
      for (const [i, y] of Object.entries(d.displays)) if (/(Dator|Telefon|Platta) \d+$/.test(y.nameLabel) && !(y.features || y.view || y.read || y.profile || y.room) && now - Date.parse(y.latest_seen) > 6e8) delete d.displays[i];
    });
  }

  async write(others) {
    if (!this.admin || !this.hass || !this.hass.callWS) throw new Error("only an administrator can do this");
    const L = await import(new URL("./datasource.js" + new URL(import.meta.url).search, import.meta.url).href);
    const d = await L.readAndWrite(adaptSource(L.haSource(() => this.hass)), KEY, (v) => { others(v); }, (v) => Object.assign({ standard: {}, displays: {} }, v), { display: this.card.displayName?.() });   // the name is for Undo changes
    this.data = d; ls.set(LS_CACHE, JSON.stringify(d));
  }

  /** Never saved, and never for another screen. */
  assignVisit(id, turnedOn) { if (turnedOn && this.admin) this.visit.add(id); else this.visit.delete(id); }
  async assign(id, turnedOn, goal = { display: this.display.id }) {
    if (META[id]?.visit) { if (goal.display === this.display.id) this.assignVisit(id, turnedOn); await this.apply(); return "visit"; }
    if (this.lent && goal.display === this.display.id) this.lent.delete(id);
    if (goal.display === this.display.id && !this.admin) {
      this.custom[id] = !!turnedOn; ls.set(LS_CUSTOM, JSON.stringify(this.custom));
      await this.apply();
      return "lokalt";
    }
    await this.write((d) => {
      if (goal.type) { d.standard[goal.type] = Object.assign({}, d.standard[goal.type], { [id]: !!turnedOn }); return; }
      const s = d.displays[goal.display] || (d.displays[goal.display] = { type: this.display.type, nameLabel: this.nameLabel(goal.display) });
      s.features = Object.assign({}, s.features, { [id]: !!turnedOn });
    });
    if (goal.display === this.display.id) { this.custom[id] = !!turnedOn; ls.set(LS_CUSTOM, JSON.stringify(this.custom)); }
    await this.apply();
    return "ha";
  }

  /** Shows layers for a while without saving anything: what the person chose, here and in Home Assistant, is as it was when they are given back. */
  async lend(ids, on) {
    const lent = this.lent || (this.lent = new Set());
    for (const id of ids) if (META[id] && !META[id].visit) { if (on) lent.add(id); else lent.delete(id); }
    await this.apply();
  }

  async assignSeveral(map) {
    const all = Object.keys(map || {}).filter((id) => META[id]), ids = all.filter((id) => !META[id].visit); if (!all.length) return;
    for (const id of all) if (META[id].visit) this.assignVisit(id, map[id]);
    if (!ids.length) return this.apply();
    if (this.lent) for (const id of ids) this.lent.delete(id);   // the person's own choice goes first
    for (const id of ids) this.custom[id] = !!map[id];
    ls.set(LS_CUSTOM, JSON.stringify(this.custom));
    if (this.admin && this.hass && this.hass.callWS) {
      try { await this.write((d) => { const s = d.displays[this.display.id] || (d.displays[this.display.id] = { type: this.display.type, nameLabel: this.nameLabel() }); s.features = Object.assign({}, s.features, Object.fromEntries(ids.map((i) => [i, !!map[i]]))); }); }
      catch (e) { console.warn("sg-hus-3d: the layers were only saved on this screen", e); }
    }
    await this.apply();
  }

  startModeModule(nameLabel) {
    const i = { simple: 0, common: 1 }[nameLabel], tel = this.type() === "telefon", out = {};
    for (const f of FEATURES) if (f.kind === "layer" && this.finns(f.id) && !this.last(f.id) && !(f.visit && i === undefined)) out[f.id] = i === undefined ? !(tel && f.cost === "high") : !!f.standard[i];
    return out;
  }
  async dop(displayId, nameLabel, type) {
    nameLabel = String(nameLabel || "").trim().slice(0, 40);
    await this.write((d) => { const s = d.displays[displayId]; if (!s) return; if (nameLabel) s.nameLabel = nameLabel; if (type) s.type = type; });
    if (displayId === this.display.id && type) { this.display.type = type; ls.set(LS_TYPE, type); }
    await this.apply();
  }

  async forget(displayId) { await this.write((d) => { delete d.displays[displayId]; }); await this.apply(); }

  async clear(ids) { let n = 0; await this.write((d) => { n = 0; for (const id of ids) if (id !== this.display.id && d.displays[id]) { delete d.displays[id]; n++; } }); return n; }

  async loadSystem() {
    try {
      this.sysLib = this.sysLib || await import(new URL("./fn/system.js" + new URL(import.meta.url).search, import.meta.url).href + (this._sysTry ? "#" + this._sysTry : ""));
      this.sys = this.sysLib.normSystem(await this.card._readOut(this.sysLib.KEY));
    } catch (e) { if (!this.sysLib) this._sysTry = (this._sysTry || 0) + 1; console.warn("sg-hus-3d: the systems (sg_system) could not be read", e); }
  }
  /** Only what the house itself looks like, with the choices this browser remembers: the house is shown before the panels, layers and signs are fetched. */
  look() { return this.apply(LOOK); }

  async apply(only) {
    if (this.visit?.size && (!this.admin || this.limited() || this.card._rest?.idling)) this.visit.clear();   // somebody else can be at the screen: it has to be chosen again
    if (!this.card._scen) return;
    this.floors();
    if (!this.sysLib) await this.loadSystem();
    const job = [];
    for (const f of FEATURES) {
      if (only && !only.has(f.id)) continue;
      const should = this.active(f.id);
      if (should && !this.activeOnes.has(f.id)) job.push(this._startUp(f.id));
      if (!should && this.activeOnes.has(f.id)) this._halt(f.id);
    }
    await Promise.all(job);
    if (only) return;
    this.card._fnChanged && this.card._fnChanged();
  }

  /** The floors of a drawn house, one at a time or apart: no feature to choose, for without them the furniture upstairs hangs in the air. Every screen has them. A home on one floor has its rooms apart there, and one with a single room fetches nothing. */
  floors(h = this.hass) {
    const k = this.card, d = k && k._data; if (!h || !d || !k._scen || !(this.storeys || d.drawn && (d.room || []).length > 1 ||
      [d.planItems, k._fmStorage].some((items) => items && Object.values(items).some((item) => /^solar(Roof|Ground)Panels$/.test(item?.type)))) || !this.storeys && Date.now() < (this.floorsAt || 0)) return;
    const own = (this.storeys ||= this._floorFile(this.floorsNo || 0).then((m) => (this.storeys === own ? new m.default(k) : null)));
    own.then((s) => { if (s && this.storeys === own) s.update(h); }).catch((e) => {
      if (this.storeys !== own) return; console.error("sg-hus-3d: floors.js", e); if (k._storeys) return;
      const n = this.floorsNo || 0; this.storeys = null; this.floorsNo = n + 1; this.floorsAt = Date.now() + Math.min(300e3, 15e3 * 2 ** n);   // asked for again by a later update
    });
  }
  _floorFile(n) { return import("./fn/floors.js" + (n ? "#" + n : "")); }
  _floorsAway() { const own = this.storeys; this.storeys = null; if (own) own.then((s) => s && s.stop()).catch(() => {}); }

  // Some browsers remember a file that could not be fetched for as long as the page is open: "#1" is the same file asked for anew.
  _fetch(id) {
    const n = this.failed.get(id) || 0, url = new URL(`./fn/${moduleFile(id)}.js` + new URL(import.meta.url).search, import.meta.url).href;
    return import(url + (n ? "#" + n : "")).catch((e) => { this.failed.set(id, n + 1); throw e; });
  }
  async _startUp(id) {
    if (this.loading.has(id)) return this.loading.get(id);
    const p = (async () => {
      let fetched = false;
      try {
        const m = (await this._fetch(id)).default || {}; fetched = true;
        if (!this.active(id) || !this.card._scen) return;
        const setting = typeof m === "function" ? new m() : Object.create(m);
        this.activeOnes.set(id, setting);
        if (setting.start) await setting.start({ card: this.card, hass: this.hass, admin: this.admin, rotation: this.card.shadowRoot });
      } catch (e) {
        console.error(`sg-hus-3d: funktionen ${id} could not be loaded`, e);
        this.activeOnes.delete(id); this.error.add(id); if (!fetched) this._tryLater(id);
      } finally { this.loading.delete(id); }
    })();
    this.loading.set(id, p);
    return p;
  }

  // After 15 s, then more seldom, as for the house model.
  _tryLater(id) {
    this.toFetch.add(id); clearTimeout(this._againT);
    this._againT = setTimeout(() => this._tryNow(), Math.min(300e3, 15e3 * 2 ** ((this.failed.get(id) || 1) - 1)));
  }
  _tryNow() { clearTimeout(this._againT); for (const id of this.toFetch) this.error.delete(id); this.toFetch.clear(); return this.apply(); }

  _halt(id) {
    const m = this.activeOnes.get(id); this.activeOnes.delete(id);
    try { m && m.stop && m.stop(); } catch (e) { console.error(`sg-hus-3d: ${id}.stopp`, e); }
  }

  /** warm: the same visit goes on, and the house is only built again. */
  haltAll(warm) { if (!warm) this.visit?.clear(); clearTimeout(this._fullT); clearTimeout(this._againT); this.fullTo = 0; for (const id of [...this.activeOnes.keys()]) this._halt(id); this._floorsAway(); }
  // The administrator right was taken away while the card was open: move modes and planning close. A drawing that is not saved
  // stays open until it is closed, because closing it would throw the work away; Home Assistant refuses to save it anyway.
  adminGone() {
    const L = this.card._mode, open = L ? L.activeOnes() : [], held = open.filter((v) => L.unsaved(v));
    for (const v of open) if (!held.includes(v)) L.closeOne(v, { hose: true });
    if (held.length && !this.held) this.card._message("You are not signed in as an administrator.");
    this.held = held.length ? new Set(held.map((v) => v.id)) : null;
  }
  update(h) {
    const p = this.profile(), admin = this.admin, contact = !offline(h);
    let again = this._laterProfile !== undefined && p !== this._laterProfile;
    if (this._laterAdmin !== undefined && admin !== this._laterAdmin) again = true;
    if (admin) this.held = null;
    else if (this._laterAdmin || this.held) { this.adminGone(); if (!this.held) again = true; }
    if (contact && this._laterContact === false && this.error.size) { this.error.clear(); this.toFetch.clear(); clearTimeout(this._againT); again = true; }   // a file that could not be fetched during the break
    this._laterProfile = p; this._laterAdmin = admin; this._laterContact = contact;
    if (again) this.apply(); this.floors(h);
    for (const m of this.activeOnes.values()) if (m.update) try { m.update(h); } catch (e) { console.error(e); } }
  displayMode() { for (const m of this.activeOnes.values()) if (m.displayMode) try { m.displayMode(); } catch (e) { console.error(e); } }
  instant(t) { for (const m of this.activeOnes.values()) if (m.instant) try { m.instant(t); } catch (e) { console.error(e); } }
}
