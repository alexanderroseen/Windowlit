

import { isSv as sv, say } from "./lang.js";
import { LOOKS } from "./themes.js";
import { partField, CHOICE } from "./parts.js";
const choice = (...v) => ({ select: { mode: "dropdown", options: v.map(([value, s, e]) => ({ value, label: say(sv() ? s : e) })) } });
const enh = (domain) => ({ entity: { multiple: true, domain } });

export function formEl(field, verification) {
  const t = {};

  const sch = (f) => f.map(([name, selector, ...x]) => { t[name] = x; return selector ? (x[4] === undefined ? { name, selector } : { name, selector, default: x[4] }) : { type: "expandable", name, flatten: true, schema: sch(x[4]) }; });
  const schema = sch(field);
  const g = (s, i) => (t[s.name] || [])[i + (sv() ? 0 : 1)];
  return {
    schema,
    computeLabel: (s) => (g(s, 0) ? say(g(s, 0)) : g(s, 0)),
    computeHelper: (s) => (g(s, 2) ? say(g(s, 2)) : g(s, 2)),
    assertConfig: (c) => { const f = verification && verification(c || {}); if (f) throw new Error(sv() ? f[0] : f[1]); },
  };
}

export const quickCardForm = () => formEl([
  ["title", { text: {} }, "Rubrik", "Title", "Shown at the top of the card.", "Shown at the top of the card."],
  ["actions", enh(), "Quick picks (at most six)", "Quick actions (up to six)",
    "What you use most, in the order your hand should find them. Lights switch on and off, scripts run, the rest open the Home Assistant dialog.",
    "What you use most, in the order your hand should find them. Lights toggle, scripts run, the rest open Home Assistant's dialog."],
  ["photo", choice(["auto", "Automatic", "Automatic"], ["photo", "Foto", "Photo"], ["plan", "Ritning", "Floor plan"], ["none", "No image", "No picture"]),
    "Image", "Picture", "Empty = automatic: the photo when it was made from the same model as the drawing, otherwise the drawing.",
    "Empty = automatic: the photo when it is made from the same model as the plan, otherwise the plan."],
  ["plot", choice(["without", "Only the house", "House only"], ["including", "With the plot and the outdoor lamps", "With the garden and outdoor lights"]),
    "The plot in the image", "Garden in the picture", "Empty = the house only.", "Empty = house only."],
  ["theme", choice(["auto", "Follow Home Assistant", "Follow Home Assistant"], ["bright", "Light", "Light"], ["isDark", "Dark", "Dark"]),
    "Colour theme", "Colour theme", "Empty = follow Home Assistant.", "Empty = follow Home Assistant."],
  ["view3d", { text: {} }, "Page for the 3D view", "3D view path", "Where Open in 3D leads. Empty = /windowlit.", "Where Open in 3D goes. Empty = /windowlit."],
  ["persons", enh("person"), "People counted", "People to count", "Empty = all people except tablets and similar.", "Empty = all people except tablets and similar."],
  ["read", enh("lock"), "Locks counted", "Locks to count", "Empty = all locks.", "Empty = all locks."],
  ["openings", enh(["binary_sensor", "cover"]), "Doors and windows counted", "Doors and windows to count",
    "Empty = all door, window and gate sensors.", "Empty = all door, window and garage door sensors."],
  ["battery", { number: { min: 5, max: 50, step: 5, mode: "box", unit_of_measurement: "%" } }, "Low battery limit", "Low battery limit",
    "Batteries below the limit are mentioned. Empty = 15 %.", "Batteries below the limit are mentioned. Empty = 15 %."],

  ["sn_visas", null, "What is shown", "What is shown", "Turn off if that card should not be shown.", "Turn off what the card should not show.", [
    ["heading", "Rubriken", "Title"], ["atHome", "Home", "Home"], ["sakert", "Locks and doors", "Locks and doors"], ["need", "Needs you", "Needs you"],
    ["source", "The legend at the bottom", "Footnote"]].map(([id, s, e]) => [id === "heading" || id === "source" ? `show_${id}` : `visa_${id}`, { boolean: {} }, s, e, "Default: on.", "Default: on.", true])],
], (c) => (c.actions || []).some((x) => typeof x != "string") ? ["Quick picks with custom options (e.g. show_3d) are edited in YAML.", "Quick actions with own options (e.g. show_3d) are edited in YAML."]
  : typeof c.image == "string" ? ["En egen bildadress redigeras i YAML.", "A custom picture address is edited in YAML."] : null);

export const adjustForm = () => formEl([
  ["room", { entity: { domain: "light" } }, "Room (light group)", "Light or light group",
    "The group whose lights are adjusted. If you choose a room the card only applies to it.", "Choose one light or group to limit the adjustment to it. Only lights that are on and support brightness will change."],
  ["whole_theHouse", { boolean: {} }, "Whole house", "Whole house", "Adjusts all light groups at once when no room is chosen.",
    "Adjusts all light groups at once when no room is chosen."],
  ["groups", enh("light"), "Groups counted in the whole house", "Groups counted for the whole house",
    "Empty = all light groups.", "Empty = all light groups."],
], (c) => !c.room && !c.whole_theHouse ? ["Choose a room or turn on Whole house.", "Choose a room or turn on Whole house."] : null);

export const house3dForm = () => formEl([
  ["modeKey", choice(["standard", "Standard", "Standard"], ["idle", "Screensaver", "Screensaver"], ["wall", "Wall panel", "Wall panel"]),
    "View", "Display", "Screensaver: the house rotates calmly without buttons. Wall panel: weather, time and the rooms for a fixed screen on the wall. Empty = default.",
    "Screensaver: the house turns slowly without buttons. Wall panel: weather, time and rooms for a fixed screen on the wall. Empty = standard."],

  ["sk_visas", null, "Screensaver – what is shown", "Screensaver – what is shown", "", "", [...partField().turnedOn,
    ...CHOICE.map(([n, sn, en, hs, he, itemList]) => [n, choice(...itemList), sn, en, hs, he])]],
  ["sk_kallor", null, "Screensaver – data sources", "Screensaver – data sources", "", "", partField().ent],
  ["start", choice(["utomhus", "From outside", "Outside"], ["inomhus", "From inside", "Inside"]), "Startvy", "Start view", "Empty = the rooms in a new home, otherwise from outside.", "Empty = the rooms in a new home, otherwise outside."],
  ["look", { select: { mode: "dropdown", options: LOOKS.filter(([v]) => v).map(([value, s]) => ({ value, label: say(s) })) } },
    "Colours of this card", "Colours of this card", "Empty = as the rest of the home.", "Empty = as the rest of the home."],
  ["quality", choice(["auto", "Automatic", "Automatic"], ["low", "Low", "Low"], ["medium", "Mellan", "Medium"], ["high", "High", "High"], ["ultra", "Highest", "Ultra"]),
    "Bildkvalitet", "Picture quality", "Automatic adapts to the screen and lowers one step if the picture stutters.", "Automatic adapts to the screen and steps down if the picture stutters."],
  ["aspect", { text: {} }, "Proportioner", "Proportions", "Width/height on a wide screen. Empty = 16/10.", "Width/height on a wide screen. Empty = 16/10."],
  ["chips", { boolean: {} }, "Rumsknappar under bilden", "Room buttons below the picture", "Default: on.", "Default: on.", true],
  ["lamp_dots", { boolean: {} }, "Lamps as dots", "Lamps as dots", "In the plan. A filled dot is a lamp that is on, a ring one that is off or not responding.", "In the plan. A filled dot is a lamp that is on, a ring one that is off or not responding.", true],
  ["room_signs", { boolean: {} }, "Signs on the rooms (name and temperature)", "Signs on the rooms (name and temperature)", "In the plan.", "In the plan.", true],
  ["animera", { boolean: {} }, "Motion and transitions", "Motion and transitions", "Default: on. Off does the same as reduced motion.", "Default: on. Off does the same as reduced motion.", true],
  ["weather", { entity: { domain: "weather" } }, "Weather", "Weather", "Empty = the first weather entity.", "Empty = the first weather entity."],
  ["bus", { entity: { domain: "sensor" } }, "Bus departures", "Bus departures", "Empty = no bus.", "Empty = no bus."],
  ["buss_mot", { entity: { domain: "sensor" } }, "Bus departures the other way", "Bus departures, other direction", "Only the bus in the image. Empty = the model's choice or none.", "Only the bus in the picture. Empty = the model's choice, or none."],
  ["persons_not", enh("person"), "People not counted", "People not counted", "E.g. tablets that have a personal account.", "E.g. tablets that have a person account."],
  ["ring", { text: {} }, "Vem larmet ber dig ringa", "Who the alarm asks you to call", "Empty = the one who lives here.", "Empty = whoever lives here."],
], (c) => c.panel === "wall" && c.modeKey !== "wall" ? ["The wall panel is set with panel: wall – edited in YAML.", "The wall panel is set with panel: wall – edit in YAML."] : null);
