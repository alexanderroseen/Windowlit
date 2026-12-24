
import { say } from "./lang.js";

const R = [
  ["vecka", "Veckonummer", "Week number", "Efter datumet.", "After the date.", false, null],
  ["flaggdag", "Flaggdag", "Flag day", "The flag day's name after the date.", "The name of the flag day after the date.", true, "sensor"],
  ["tradgard", "The garden side switches in", "Garden side alternates", "Every 15 min the back of the house is shown when no custom view is saved.", "Every 15 min the back of the house is shown when no own view is saved.", false, null],
  ["dygn", "Lugn natt", "Quiet night", "At night only the clock, alarms and important things are shown.", "At night only the clock, alarms and important things are shown.", true, null],
  ["tradfram", "Trees in front of the house", "Trees in front of the house", "Also shows trees that block the house.", "Also shows trees that block the house.", false, null],
  ["flaggstang", "Flagpole", "Flag pole", "Flagpole on the plot on flag days.", "A flag pole on the plot on flag days.", true, null],
  ["advent", "Adventsljus", "Advent candles", "Ljusstake under advent.", "During Advent.", true, null],
  ["weather", "Weather", "Weather", "Temperature and weather in the corner opposite the clock.", "Temperature and weather in the corner opposite the clock.", true, null],
  ["wind", "Vind", "Wind", "Wind speed by the weather.", "Wind speed after the weather.", false, null],
  ["nederbord", "Snow and rain in the image", "Snow and rain in the picture", "Snowfall and rain around the house as it is outside right now. Not affected by the layers in the 3D model.", "Snowfall and rain around the house as outside right now. Not affected by the layers in the 3D model.", true, null],
  ["sun", "Solen", "Sun", "Sun arc, sunrise or sunset and the length of the day.", "Sunrise or sunset and day length.", false, null],
  ["moon", "The Moon", "Moon", "The moon phase as text when it is dark and not overcast.", "The moon phase as text when it is dark and not overcast.", false, null],
  ["skyDome", "Himlen", "Sky", "Sun, moon, clouds, stars and northern lights at the top of the view.", "Sun, moon, clouds, stars and northern lights at the top of the picture.", true, null],
  ["norrsken", "Norrsken", "Northern lights", "Green shimmer in the sky when the sensor is on.", "A green shimmer in the sky when the sensor is on.", true, "binary_sensor"],
  ["frost", "Frost", "Frost", "Ice crystals in the corners at −15 °C or colder.", "Ice in the corners at −15 °C or colder.", true, null],
  ["warning", "Varningar", "Warnings", "E.g. risk of slipperiness. Shown under the weather.", "E.g. risk of ice. Shown below the weather.", true, "binary_sensor"],
  ["behover", "Alarm", "Alarms", "Smoke, gas, water and burglary. Takes priority over everything else and gets its own band.", "Smoke, gas, water and burglary. Goes before everything else and gets its own band.", true, null],
  ["larmvad", "The alarm says what and where", "Alarm says what and where", "E.g. Water leak, laundry room. Break-in is always shown without details.", "E.g. Water leak, laundry room. Burglary is always shown without details.", true, null],
  ["battery", "Low batteries", "Low batteries", "When nothing more important is shown.", "When nothing more important is shown.", false, null],
  ["bus", "The bus", "Bus", "Next departure.", "Next departure.", true, null],
  ["bussbild", "Bussen i bilden", "Bus in the picture", "The bus shows on the street when it arrives.", "The bus is seen in the street when it arrives.", true, null],
  ["bussljus", "Clear bus in the dark", "Clear bus in the dark", "Light up the cabin and body that show at night, also in the 3D house.", "Lit cabin and a body that shows at night, also in the 3D house.", true, null],
  ["camera", "Cameras", "Camera alerts", "Person, vehicle or animal at the camera's location, one minute after a new detection. No image.", "Person, vehicle or animal at the camera, for a minute on a new detection. No picture.", false, "binary_sensor"],
  ["kameraljus", "Light up when a person is at the entrance", "Light up for a person at the door", "Night dimming is lifted for one minute (applies to Cameras).", "Night dimming lifts for a minute (needs Camera alerts).", true, null],
  ["isOpen", "Open and unlocked", "Open and unlocked", "Same list as Check. Hide something there and it will not show here either. Visible on the wall.", "Same list as Check. Hide an item there and it is hidden here too. Visible on the wall.", false, null],
  ["lugn", "Check mark when everything is closed", "Check mark when all is closed", "Everything is locked and closed. Applies when Open and unlocked is on.", "Everything is locked and closed. Applies when Open and unlocked is on.", true, null],
  ["press", "Tap shows where in the house", "Tap shows where in the house", "When something is open, the house flies there when you wake the screen.", "When something is open the house flies there when you wake the screen.", true, null],
  ["todo", "To do", "To-do", "To-do lists (count) or sensors shown by name when on. Empty = first list.", "To-do lists (count) or sensors shown by name when on. Empty = the first list.", true, ["todo", "binary_sensor", "input_boolean", "sensor"]],
  ["atHome", "Home", "Home", "Who is home. Shows names on the wall.", "Who is home. Shows names on the wall.", false, null],
  ["el", "Elpriset", "Electricity price", "The price now and the cheapest time remaining.", "Price now and the cheapest time left.", true, null],
  ["elgraf", "Elprisets staplar", "Electricity price bars", "The day's prices as bars after the text.", "The prices of the day as bars after the text.", false, null],
  ["own", "Egen uppgift", "Own value", "Optional sensors, e.g. pool temperature. Chosen under Where the data comes from. A switch or on/off sensor is shown only when it is on.", "Any sensors, e.g. pool temperature. Chosen under data sources. An on/off entity is only shown when on.", true, ["sensor", "binary_sensor", "input_boolean", "input_number", "input_select", "input_text", "input_datetime", "switch", "counter", "timer"]],
  ["entry", "Mail", "Post", "Shown when the entity says the mail arrives today.", "Shown when the entity says post arrives today.", true, ["sensor", "binary_sensor", "calendar"]],
  ["waste", "Bin collection", "Bin collection", "Shown the day before and on the day.", "Shown the day before and on the day.", true, ["sensor", "calendar", "binary_sensor"]],
  ["karl", "The trash bin glows", "Highlight the bin", "The bin to be emptied is highlighted from the day before.", "The bin to be emptied is marked from the day before.", true, null],
  ["robot", "Robots", "Robots", "Lawn mower and vacuum when they are running or have got stuck.", "Lawn mowers and vacuums while running or stuck.", true, ["lawn_mower", "vacuum"]],
  ["ring", "Ring in 3D at the item", "Ring in 3D", "Marks the door, lock or alarm sensor that the row is about.", "Marks the door, lock or alarm sensor the line is about.", true, []],
  ["done", "Laundry and dishwasher finished", "Laundry and dishes done", "Washing machine, dryer or dishwasher that finished in the last 12 hours.", "A washer, dryer or dishwasher that finished in the last 12 hours.", true, ["sensor", "binary_sensor", "input_boolean"]],
  ["since", "Since you left", "Since you left", "Door or lock that changed while nobody was home.", "A door or lock that changed while nobody was home.", true, ["binary_sensor", "lock"]],
  ["guest", "Guests", "Guests", "Shows ”+ guests” when guest mode is on.", "Shows “+ guests” when guest mode is on.", true, ["input_boolean", "binary_sensor"]],
  ["windowPane", "Lit windows", "Lit windows", "Rooms with lights on glow in the windows.", "Rooms with lights on glow in the windows.", true, null],
  ["night", "Night dimming", "Night dimming", "Darker at night. The hours are chosen under Text, picture and camera.", "Darker at night. The hours are chosen under Text, picture and camera.", true, null],
];
export const PARTS = R.map(([id, sv, en, hsv, hen, std, dom]) => ({ id, sv, en, hsv, hen, std, dom, surfaces: ["idle"] }));
const D = Object.fromEntries(PARTS.map((d) => [d.id, d]));

export function partOn(c, id) {
  const v = (c || {})["vila_" + id], d = D[id];
  return v === undefined || v === null || v === "" ? !!(d && d.std) : v !== false;
}

export function partEnt(c, id) {
  const v = (c || {})[id + "_ent"];
  return Array.isArray(v) ? (v.length ? v : null) : v || null;
}

export function partField() {
  const turnedOn = PARTS.map((d) => [`vila_${d.id}`, { boolean: {} }, d.sv, d.en, `${d.hsv} Standard: ${d.std ? "on" : "off"}.`.trim(), `${say(d.hen)} ${say(d.std ? "Default: on." : "Default: off.")}`.trim(), d.std]);
  const ent = PARTS.filter((d) => d.dom && d.dom.length).map((d) => [`${d.id}_ent`, { entity: { domain: d.dom, multiple: ["warning", "camera", "todo", "own"].includes(d.id) } }, d.sv, d.en, "Tomt = automatiskt.", "Empty = automatic."]);
  ent.push(["kamera_styr", { entity: { domain: ["automation", "input_boolean", "switch"] } }, "Cameras: show only when this is on", "Cameras: only when this is on", "For example the notification automation. Empty = always.", "E.g. the notification automation. Empty = always."]);
  ent.push(["bussfarg", { color_rgb: {} }, "Bus color", "Bus colour", "Empty = the model's color or blue.", "Empty = the colour from the model, or blue."]);
  ent.push(["busstext", { text: {} }, "Text on the side of the bus", "Text on the side of the bus", "For example the company's abbreviation.", "E.g. the operator's initials."]);
  return { turnedOn, ent };
}

// the hours the screensaver counts as night: dimmed picture and, with "Quiet night", only the most important
const hours = (first) => Array.from({ length: 24 }, (_, i) => (first + i) % 24).map((h) => { const t = String(h).padStart(2, "0") + ":00"; return [String(h), t, t]; });
export const CHOICE = [
  ["vila_nightFrom", "Night starts", "Night starts", "From this hour the screensaver is darker and quieter.", "From this hour the screensaver is darker and quieter.", hours(22)],
  ["vila_nightTo", "Night ends", "Night ends", "The same hour as the start means no night.", "The same hour as the start means no night.", hours(6)],
  ["vila_mangd", "How much is shown on the right", "How much is shown on the right", "The most relevant of bus, trash, to-do, custom task, mail and electricity price.", "The most relevant of bus, bins, to-do, own value, post and electricity.",
    [["1", "En sak", "One thing"], ["2", "Two things", "Two things"], ["3", "Tre saker", "Three things"]]],
  ["vila_forst", "Show first on the right", "Show first on the right", "Automatic picks whatever is most urgent.", "Automatic picks the most urgent.",
    [["auto", "Automatic", "Automatic"], ["bus", "The bus", "Bus"], ["robot", "Robots", "Robots"], ["done", "Laundry and dishwasher finished", "Appliances done"], ["since", "Since you left", "Since you left"], ["waste", "Bin collection", "Bin collection"], ["todo", "To do", "To-do"], ["own", "Egen uppgift", "Own value"], ["el", "Elpriset", "Electricity price"]]],
  ["vila_text", "Textstorlek", "Text size", "The row and the weather. The clock does not change.", "The row and the weather. The clock does not change.",
    [["normal", "Normal", "Normal"], ["large", "Large", "Large"], ["largest", "Largest", "Largest"]]],
  ["vila_grannskap", "The neighbourhood", "Neighbourhood", "Streets, neighboring houses and forest around the plot. Empty = faint.", "Streets, neighbouring houses and forest around the plot. Empty = faint.",
    [["svagt", "Svagt", "Faint"], ["dolt", "Dolt – bara den egna marken", "Hidden – only your own ground"], ["fullt", "Fullt synligt", "Fully visible"]]],
  ["vila_omrade", "Area shown", "Area shown", "What counts as your land. Without a mowing map the lot is shown. Empty = the yard.", "What counts as your ground. Without a mowing map the plot is shown. Empty = the yard.",
    [["gard", "The yard (the plot and the lawn that is mowed)", "The yard (plot and mowed grass)"], ["plot", "The plot (plot boundary)", "The plot (property line)"]]],
  ["vila_kvalitet", "Picture quality when resting", "Picture quality when resting", "The screensaver's own, never below Medium. High adds shadows and glow but asks more of the tablet. Empty = what the display can take.", "The screensaver's own, never below Medium. High adds shadows and glow but asks more of the tablet. Empty = what the display can take.",
    [["auto", "Automatic", "Automatic"], ["medium", "Medium", "Medium"], ["high", "High", "High"], ["ultra", "Ultra", "Ultra"]]],
  ["vila_bild", "Bilden i vila", "Picture when resting", "Still image saves power on older tablets. Automatic switches when the tablet cannot keep up. Empty = automatic.", "A still picture saves power on older tablets. Automatic switches when the tablet cannot keep up. Empty = automatic.",
    [["auto", "Automatic", "Automatic"], ["live", "Levande 3D", "Live 3D"], ["stillbild", "Stillbild", "Still picture"]]],
  ["vila_rorelse", "Camera movement", "Camera movement", "Small jumps still protect the screen against burn-in, Off does not. Empty = oscillates.", "Small jumps still protect the screen from burn-in, Off does not. Empty = swings.",
    [["pendant", "Swings calmly back and forth", "Swings gently back and forth"], ["varv", "Hela varv", "Full turns"], ["stilla", "Still, small jumps", "Still, small jumps"], ["of", "Av, helt stilla", "Off, completely still"]]],
];
