// The guides on GitHub: every link and picture leads somewhere, every card and feature is described, every card in an example exists, and the buttons in the steps have the names they have in the code.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, access } from "node:fs/promises";

const ROOT = new URL("../", import.meta.url), WWW = new URL("custom_components/windowlit/www/windowlit/", ROOT);
const list = async (dir) => (await readdir(new URL(dir, ROOT))).filter((f) => f.endsWith(".md")).map((f) => dir + f);
const files = [...await list("./"), ...await list("docs/")];
const text = new Map(await Promise.all(files.map(async (f) => [new URL(f, ROOT).href, (await readFile(new URL(f, ROOT), "utf8")).replace(/\r/g, "")])));
const plain = (s) => s.replace(/^```[\s\S]*?^```/gm, "");
// GitHub's own rule for the address of a heading.
const anchor = (h) => h.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
const anchors = (s) => new Set([...plain(s).matchAll(/^#{1,6} (.+)$/gm)].map((m) => anchor(m[1])));
const loader = await readFile(new URL("fn/loader.js", WWW), "utf8");
const cards = [...loader.slice(loader.indexOf("const CARDS"), loader.indexOf("};")).matchAll(/"(windowlit-[a-z-]+)":/g)].map((m) => m[1]);

test("links and pictures in the guides lead somewhere", async () => {
  let n = 0; const bad = [];
  for (const [href, s] of text) for (const [, to] of plain(s).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^[a-z]+:/.test(to) || /^(\.\.\/)+issues$/.test(to)) continue;
    n++; const url = new URL(to, href), hash = decodeURIComponent(url.hash.slice(1)); url.hash = "";
    try { await access(url); } catch { bad.push(`${href.slice(ROOT.href.length)}: ${to}`); continue; }
    if (hash && text.has(url.href) && !anchors(text.get(url.href)).has(hash)) bad.push(`${href.slice(ROOT.href.length)}: ${to} (no such heading)`);
  }
  assert.deepEqual(bad, []); assert.ok(n > 60, `${n} links`);
});

test("every guide can be reached from the list of guides or the first page", () => {
  const from = ["README.md", "docs/README.md"].map((f) => new URL(f, ROOT).href);
  const seen = new Set(from.flatMap((h) => [...plain(text.get(h)).matchAll(/\]\(([^)\s#]+)/g)].map((m) => new URL(m[1], h).href)));
  assert.deepEqual([...text.keys()].filter((h) => !seen.has(h) && h !== from[0]).map((h) => h.slice(ROOT.href.length)), []);
});

test("every card is described, and the examples only use cards that exist", async () => {
  const all = [...text.values()].join("\n") + await readFile(new URL("dashboards/windowlit.yaml", ROOT), "utf8");
  assert.ok(cards.length >= 6);
  assert.deepEqual(cards.filter((c) => !text.get(new URL("README.md", ROOT).href).includes(`custom:${c}\``)), []);
  assert.deepEqual([...new Set([...all.matchAll(/custom:(windowlit-[a-z-]+)/g)].map((m) => m[1]))].filter((c) => !cards.includes(c)), []);
});

test("the list of features has every feature and the right number", async () => {
  const s = text.get(new URL("FEATURES.md", ROOT).href);
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  const { FEATURES } = await import(new URL("functions.js", WWW));
  const rows = [...s.matchAll(/^\| .*\| `([^`]+)` \|$/gm)].map((m) => m[1]);
  assert.deepEqual(FEATURES.map((f) => f.id).filter((id) => !rows.includes(id)), []);
  assert.deepEqual(rows.filter((id) => !FEATURES.some((f) => f.id === id)), []);
  assert.match(s, new RegExp(`Windowlit has ${FEATURES.length} features`));
});

/* What is new, and where a guide says it. Every line in CHANGELOG.md from 0.4.0 on stands here once, by its first words: under a guide, with words that are in that
 * guide, or under a reason why no guide needs it. Is this red for a line you have written? Say it in the guide where the reader looks, and add the line here. */
const NEWS = {
  "HOWTO-DRAWING.md": {
    "**Angle (degrees)**": ["A wall and north can have any angle"],
    "They can stand edge to edge": ["A door and a window can stand edge to edge"],
    "Drag a wall and the rooms beside it follow": ["Drag a wall and the rooms"],
    "The tool stays open and your drawing is kept": ["The drawing tool stays open when"],
    "A home from Sweet Home 3D, `.sh3d`": ["More files can become your drawing"],
    "Windowlit looks at what is in the file and opens the right tool": ["One way in for what"],
    "## Several houses": ["With several houses, each one"],
    "**Draw rooms from my areas …**": ["A first home out of your areas"],
    "## A drawing with measures, on paper": ["A drawing with measures on paper"],
    "**Copy the instructions**": ["A drawing that an AI assistant writes"],
    "Furniture that is in the floor plan": ["A drawing from an AI assistant keeps"],
  },
  "docs/WALLS-AND-ROOF.md": {
    "under **Lock, seen from outside**": ["A garage door can have a lock"],
    "**Edge round the roof: height (cm), 0 for none**": ["A roof can have an edge"],
    "**Top of the roof above the ceiling (cm)**": ["A flat roof can lie higher"],
    "**Joints in the facade: distance (cm), 0 for none**": ["A facade can have lying joints"],
    "**Look of the door**": ["A door has a look"],
    "**Glass with posts**": ["A wall can be glass"],
    "A narrow strip works too": ["Another floor in a part of a room can be a narrow"],
    "**Colour or boards towards …**": ["A room can have its own floor"],
    "**Choose several walls …**": ["Choose the facade in pictures"],
    "**Sheet metal with seams**": ["Choose what a roof is covered"],
    "**Custom-shape window**": ["Windows of six shapes"],
  },
  "docs/PLOT.md": {
    "choose **Cleared** or **The snow stays**": ["Choose for each surface on the plot"],
    "are shown cleared": ["A driveway and a path that are cleared"],
    "lights the tree or shrub it stands by": ["A garden spotlight lights"],
    "**Name (optional)**": ["A tree has a name"],
    "**The plant, or a sensor in the soil**": ["A tree can be one of the plants"],
    "**Lamp at the tree**": ["A tree has its lamps"],
    "A deck has its own **Colour**": ["A deck has a colour"],
  },
  "docs/FURNISH.md": {
    "Deck edge light": ["Lamps for the deck"],
    "also understands the language of Home Assistant": ["Search for furniture in Dutch"],
    "The tool stays open for the next thing": ["When you add one thing after"],
    "Motion sensor on a wall, in a corner or on the ceiling": ["Motion sensors for the wall"],
    "A chair under a table and a curtain behind a sofa are left alone": ["A chair under a table"],
    "**Height above the floor (cm)**": ["Things can be placed at the height"],
    "**Wall view**": ["Wall view: what hangs"],
    "What came with the house can be moved, replaced or hidden": ["The things a home was drawn with"],
    "search for its maker or model number": ["329 more lamps", "516 more lamps"],
    "Fan, ventilation unit, cooker hood": ["51 more things in the catalogue"],
    "Hot tub, pool": ["A hot tub or a pool"],
    "solar panels, electrical panel": ["Twelve things that are common"],
    "**Undo changes**": ["Before a restore or a twin file"],
    "**Belongs to a neighbour**": ["A thing outdoors can be marked Belongs to a neighbour"],
  },
  "docs/3D-MODEL.md": { "Windowlit finds the storeys, walls and rooms": ["A whole house as a finished 3D model"], "follow Home Assistant when they are objects of their own": ["Doors, windows, garage doors and blinds in your own"] },
  "docs/3D-VIEW.md": {
    "The house fills the screen, with only": ["On a phone the house in 3D has"],
    "The panel starts folded away under its tabs": ["On a phone the panel lets go of a room"],
    "Tap a garage door, a blind or a lock": ["Tap a garage door, a blind or a lock"],
   
    "## The sun on a day": ["Choose a day and see the sun"],
    "its lights come on room by room": ["The first time you open an example home", "The first time you open a house"],
    "**All floors apart**": ["On a phone the buttons for the floors"],
    "with the sky above the roof": ["The first picture of a drawn house"],
    "The sky follows the weather": ["The weather is seen in the sky"],
    "## Things without a room": ["Things without a room"],
    "**Change room …**": ["Change room from the box"],
    "### Make two rooms one": ["Make two rooms one"],
    "**Settings → Appearance → 3D labels**": ["Signs are chosen in one place"],
    "**Pets**": ["Pets: your dog"],
    "begins in the living room": ["Walk around begins"],
    "Tap a floor or a wall for its figure": ["Light level also rates"],
    "**Why did it turn on?**": ["For administrators: why did it turn on"],
  },
  "docs/CLIMATE-AND-ENERGY.md": {
    "### The price hour by hour": ["The price of electricity by the hour"],
    "### When it is cheapest to charge": ["When it is cheapest to charge"],
    "### See it charge": ["Where the power goes follows the electricity to the car"],
    "**Where the power goes**": ["Where the power goes shows"],
    "### Heat from the ground": ["A ground source heat pump shows"],
    "such as the electricity meter, the solar panels or the home battery": ["The signs of the electricity meter"],
    "water and gas": ["Water and gas by the hour"],
    "**The air in the rooms**": ["The air of each room"],
  },
  "docs/COLOURS.md": {
    "One card can have colours of its own": ["Each card can have colours of its own"], "colour only the menus": ["**Colours** says which themes"],
    "**Time of day** follows the sun": ["The house can always be shown as at night"],
    "| **Graphite** |": ["Choose the colours: Graphite"],
    "The house is dark with thin lines": ["Focus and Neon show"],
    "| **Sketch** |": ["Sketch shows the house"],
    "**Settings → Screen → Quick card picture → Update the quick card picture**": ["Home and the quick card have pictures"],
    "a level you have chosen is never changed": ["On a weak tablet Auto"],
    "It starts lighter on a tablet with little memory": ["Auto starts lighter"],
    "the nearest ceiling lamp casts real shadows": ["On a walk in Ultra"],
    "weave, wood and plaster": ["Linen, weave, walnut"],
  },
  "docs/SECURITY.md": {
    "A lock or an alarm that wants a code": ["Locks and alarms that want a code"],
    "choose **Interior door** under **Kind of door**": ["Tap a door that has a sensor"],
    "**Look here**": ["Look here: a tap"],
    "An unlocked door can be locked from its sign": ["An unlocked door has Lock"],
    "asks about locking a door that is unlocked": ["Good night asks about"],
    "who used the lock": ["The security overview has a picture"],
  },
  "docs/SETTINGS.md": { "English and Swedish are included": ["Swedish is included"], "metres from the station": ["A robot mower that tells its place"] },
  "docs/PROBLEMS.md": {
    "**Settings → Advanced → Measure all screens for a day**": ["**Settings → Advanced → Measure all screens"],
    "draws a picture of every room": ["Every home can draw its own pictures"],
    "says that the pictures are better": ["The edge of a deck with a string", "The evening and night pictures"],
    "names in eleven languages": ["Lamps, heights and trees are understood", "Rooms and machines are understood"],
    '"Bin A" is the bin': ["The collection day is shown"],
  },
  "DASHBOARD.md": {
    "That question cannot be turned off": ["A lock, a gate, a door, a window or an alarm on a direct"], "If the thing changes while you are asked": ["The question on a direct button"],
    "## Only function": ["**Only function**"],
    "unfold one by one": ["Lamps that Home Assistant has as a group"],
    "a button below it for each of the others": ["A home on two floors: only"],
    "one slider for all its lamps": ["Lighting shows the scene"],
    "**Remind me later**": ["Something that needs a hand"],
    "has **Why?** for administrators": ["For administrators: the box of a lamp"],
    "pulled down with a finger": ["Every sheet is pulled down", "A room sheet is pulled down"],
    "`room_sheet: list` gives the plain list": ["A quick card added from the picker"],
    "The picture turns white when snow lies on the ground": ["The picture of the house stays white", "The plan has pictures with snow"],
    "also: [machines, meter, power_lines]": ["The plan can show the time"],
  },
  "DEMO.md": {
    "stand in a street with neighbours": ["The two example houses stand"],
    "have names in your language": ["The things in an example home have names"],
    "| `show-home` |": ["A new demo home to try", "The show home has solar panels", "The show home has spotlights"],
    "Single-storey house with a deck": ["The example villa has a facade"],
  },
  "README.md": { "you see a furnished example home until you draw your own": ["Before you have drawn your home"], "your home is back as it was if you add Windowlit again": ["Windowlit can be removed"] },
  "SCREENSAVER.md": { "**Flag day** and **flag pole** follow the country": ["Flag days for Norway"], "**Advent candles**, with the week": ["Advent candles are on from the start"], "**The bus in the picture** keeps to the left": ["The bus keeps to the left"], "**The flag on flag days**": ["Choose where the flag stands"], "A flat is shown open from above": ["In a drawn home the house fills"], "lawn mower in the picture": ["The robot mower can be shown"] },
  "PLANTS.md": { "shows an aerial photo under the garden map": ["The garden map can show an aerial photo"], "the map shows it, with your house": ["The plant map shows the whole plot"], "The months follow where you live": ["The care advice of the plants"], "The hours of sun are counted for the summer where you live": ["The plant map counts the hours of sun"] },
  "NETWORK.md": { "**Only the nodes**": ["The Wi-Fi layer can show"], "as thick as its traffic": ["Networks: signs do not"] },
};
const NO_GUIDE = {
  "a fault that is gone: it is as the reader already expects": ["The dots of the rooms no longer", "In the theme **Sketch**, string lights", "**Back**, which is there when", "The large text on a wall tablet", "**Grid** under **Plan → Measure**", "The colour themes can be chosen on every screen", "A garden spotlight that stands beside a spruce", "The **Family SUV** in the catalogue", "**Adjust light** shows the same on every screen", "A fridge, a shower or a lamp from a house", "A door or a window that is selected in the drawing tool", "The texts have one name for one thing", "The kitchen of the show home has no gaps",
    "When the weather source is silent", "The lock of the front door is found", "Restoring an earlier point can always", "A bus route drawn on another", "When Home Assistant is busy for a moment", "Security overview says when a camera", "The power of the house is right", "The dark screen wakes with Tab", "The next departure is right",
    "**On without motion** no longer warns", "On a phone you pull the menu", "A choice in the menus of the 3D view",
    "On a phone the plot goes on", "A tree lit by a spotlight", "A sign with a value that changed", "A dark floor in a drawn room", "The picture of the house has the same size", "The picture of the house keeps its size", "The Swedish texts say sensor", "Dark tiles stay", "The joints between the panels of a garage", "The mark of a room where", "A wall that meets an outer wall", "A room, and another floor in a part of it, is closed", "The sheds with eaves",
    "A bath that heats", "The screensaver shows no stars", "The day for the bins", "A sensor on a freezer", "Lights no longer glare", "Every small lamp along a deck", "Changing between the plan", "A dark floor keeps", "A warm lamp on an outside wall",
    "The house keeps its shape", "The neighbourhood is whole", "A drawn home with two floors", "Shadows on the walls", "In English a number", "The sheet of a room stays", "The Security overview shows", "Lists are sorted", "A room that found its area",
    "The plan of a home without pictures", "A phone shows the picture", "What is round the picture", "The example homes have no snow", "The box for drawing files", "Rugs lie on the floor", "Home: a door that is locked", "What is beside the picture",
    "Signs in the 3D view no longer", "On a phone the row of layers", "A failed save says so", "Rooms on the second floor", "On a phone the panel folds", "Light under kitchen units", "The evening pictures look", "Pinch to zoom works",
    "South of the equator", "Temperature, wind and limits", "The house is no longer grey", "On a phone the picture stops", "The weather in the quick card", "On a phone the search", "A long line wraps", "When the thermometer you chose", "A lamp that is drawn but",
  ],
  "faster or lighter by itself: nothing to choose": [
    "The first view after an installation", "The card does less than half the work", "A thing is saved in about half", "Lighter for the tablet", "Broad-leaved trees", "Power, light level and signal", "About a third fewer", "While the house loads", "It has less than half", "The house is no longer loaded",
    "The house model and other large files", "The 3D card reads 76 kB",
  ],
  "seen in the picture by itself: nothing to choose or find": ["A thermostat that is off", "Dates and clock times follow",
    "An example home is told in your units",
    "A sliding door in a drawn home", "Plants are drawn in the month", "Quick card: lit rooms show", "Snow clings", "With a room chosen", "A Zigbee device looks", "Lamps in a model or a drawing", "The rings around plants", "The light on a deck", "Snow on 26 more",
    "The picture of a room is larger", "Snow on sheds", "On a phone the house comes right",
  ],
  "the box or the tool says it where it is needed": ["Whoever may not change", "The box over the example home", "The drawing tool on a phone", "The example homes show what can be connected"],
  "only more to choose from in the catalogue, which has a search": ["18 more things", "42 everyday things"],
  "its files are made outside Windowlit, and there is no tool for them to describe yet": ["Ultra can show a room in light"],
};
/** The lines of the change log from 0.4.0 on: [{ version, line }]. */
function news(log) {
  let version = null; const out = [];
  for (const l of log.replace(/\r/g, "").split("\n")) {
    const v = l.match(/^## (\d+)\.(\d+)\.(\d+)/); if (v) { version = +v[1] > 0 || +v[2] >= 4 ? v.slice(1).join(".") : null; continue; }
    if (version && l.startsWith("- ")) out.push({ version, line: l.slice(2) });
  }
  return out;
}
const rows = [...Object.entries(NEWS).flatMap(([guide, words]) => Object.entries(words).flatMap(([word, l]) => l.map((start) => ({ start, guide, word })))), ...Object.entries(NO_GUIDE).flatMap(([reason, l]) => l.map((start) => ({ start, reason })))];
/** What is wrong, in words that say what to do. */
function gaps(lines) {
  const bad = [];
  for (const { version, line } of lines) {
    const n = rows.filter((r) => line.startsWith(r.start)).length;
    if (n !== 1) bad.push(`${version} "${line.slice(0, 70)}": ${n ? "stands more than once in NEWS and NO_GUIDE" : "no guide says it. Write it in a guide and add it to NEWS, or to NO_GUIDE with a reason"}`);
  }
  for (const r of rows) if (!lines.some((x) => x.line.startsWith(r.start))) bad.push(`"${r.start}": no line in CHANGELOG.md begins like this any more`);
  return bad;
}

test("everything new is in a guide, or there is a reason why not", async () => {
  const lines = news(await readFile(new URL("CHANGELOG.md", ROOT), "utf8")); assert.ok(lines.length > 170, `${lines.length} lines`);
  assert.deepEqual(gaps(lines), []);
  const missing = rows.filter((r) => r.guide && !text.get(new URL(r.guide, ROOT).href)?.includes(r.word)); assert.deepEqual(missing.map((r) => `${r.guide} no longer says ${r.word} (${r.start})`), []);
  assert.match(gaps([...lines, { version: "9.9.9", line: "The house can fly." }]).join(), /^9\.9\.9 "The house can fly\.": no guide says it/, "a new line without a guide is found");
});

/* The buttons in the steps. A bold word under these headings is a text on the screen, and has to be a whole text of its own in one of the files that draw that part. "" is what
 * stands above the first heading. Red after you have given a button a new name? Write the new name in the guide. A new heading with steps? Say here which files draw it.
 * Not a button, and not looked for: a bold word that ends with a colon, a full stop or a question mark. */
const HOUSE = ["mode-bar.js", "planning-sheet.js", "drawer.js"], ELSEWHERE = ["Settings → System → General", "Energy dashboard"];   // Home Assistant's own
const STEPS = {
  "docs/WALLS-AND-ROOF.md": {
    "": HOUSE, "Glass walls": ["drawer-doors.js"], "How a door looks": ["drawer-doors.js", "drawer-openings.js"], "Facade": ["drawer-materials.js", "planbuild-materials.js", "drawer-edges.js", "drawer.js", "measure-guide.js"],
    "The wall towards a room": ["drawer-surfaces.js", "mode-bar.js", "planning-sheet.js"], "Floors": ["drawer-surfaces.js", "planbuild-materials.js"], "Roof": ["drawer.js", "drawer-roof.js", "drawer-edges.js", "../windowlit-card.js"],
  },
  "docs/PLOT.md": {
    "": [...HOUSE, "drawer-outdoor.js"], "What you can draw": ["drawer-outdoor.js", "drawer-green.js", "drawer-edges.js", "drawer-borders.js"], "Where the snow is cleared": ["drawer-outdoor.js", "weather-layer.js"],
    "A deck": ["drawer-outdoor.js", "mode-bar.js", "planning-sheet.js"], "A kerb": ["drawer-outdoor.js", "drawer-green.js", "drawer-edges.js"], "A tree of your own": ["drawer-outdoor.js", "drawer-green.js"],
    "The houses around you": ["drawer-outdoor.js", "layers.js", "../functions.js"], "Outdoor lights": ["drawer-outdoor.js", "lamp-models.js"],
  },
  "docs/FURNISH.md": {
    "": [], "Add something": ["mode-bar.js", "planning-sheet.js", "furnish-module.js", "furnish-catalogue.js", "catalog.json"], "Move, copy or remove it": ["mode-bar.js", "planning-sheet.js", "furnish-module.js"],
    "At the height you choose": ["wall-items.js", "furnish-module.js"], "Connect it to a device": ["lamp-items.js"], "Try before you buy": ["mode-bar.js", "planning-sheet.js", "planning.js"], "Use a model of your own": ["furnish-module.js"],
    "Tips": ["mode-bar.js", "planning-sheet.js", "restore.js"],
  },
  "docs/3D-VIEW.md": { "The sun on a day": ["mode-bar.js", "mode-sheet.js", "sun.js", "sun-day.js"] },
  "docs/CLIMATE-AND-ENERGY.md": { "Electricity, water and gas": ["mode-bar.js", "energy.js", "dashboard-energy.js", "dashboard-more.js", "energy-cost-view.js", "ui/price-bars.js", "settings.js", "sign-choice.js"], "The electric car": ["mode-bar.js", "planning-sheet.js", "catalog.json", "lamp-items.js", "energy.js", "dashboard-energy.js", "energy-cost-view.js", "dashboard-more.js"] },
  "DASHBOARD.md": { "Only function": ["quick-model.js", "quick-editor.js", "dashboard-editor.js"] },
};
/** A text without what changes in it: "Floor in part {n}" and "Floor in part 1" are the same, and so are "Hidden items ({n})" and "Hidden items". */
const same = (s) => (s.length > 120 ? "" : s.replaceAll("&amp;", "&").replace(/\{\w+\}/g, "…").replace(/(?<=\p{L}) \d+$/u, " …").replace(/ \(…\)$/, "").replace(/[\s…]+$/, "").trim());   // longer than that is no button
/** The whole texts of a file: what stands in quotes, and what stands between two tags. Comments are not texts. */
const READ = new Map();   // the same code is only read once
function textsOf(code) {
  if (READ.has(code)) return READ.get(code);
  const s = code.replace(/\r/g, "").replace(/(^|[\s;{}(),])\/\*[\s\S]*?\*\//g, "$1 ").replace(/(^|\s)\/\/.*$/gm, "$1"), out = [];
  for (const m of s.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)) out.push(m[1].replace(/\\(.)/g, "$1"));
  for (const m of s.matchAll(/>([^<>`$\n]+)(?=<|\$\{|`)/g)) out.push(m[1]);
  READ.set(code, out); return out;
}
const partsOf = (s) => { const out = new Map([["", ""]]); let at = ""; for (const l of plain(s).split("\n")) { const h = l.match(/^## (.+)$/); if (h) out.set(at = h[1], ""); else out.set(at, out.get(at) + l + "\n"); } return out; };
/** The buttons in a part of a guide, and what it says stands on the screen ("…" first in a row of a table). */
const buttonsIn = (s) => [...new Set([...s.matchAll(/\*\*([^*\n]+)\*\*/g)].map((m) => m[1]).filter((b) => !/[:.?]$/.test(b) && !ELSEWHERE.includes(b)).flatMap((b) => b.split(/\s*→\s*/)))];
const saidIn = (s) => [...s.matchAll(/^\| "([^"]+)"/gm)].map((m) => m[1]);
/* The same words can stand on two buttons, and then a new name on one of them would not be seen. So the number of places is written here, for the names that have more than one:
 * fewer than this is red. Was a place only taken away, and the guide is still right? Then write the new number. */
const PLACES = {
  "docs/WALLS-AND-ROOF.md": {
    "": { "Plan": 3, "Draw the house": 2, "Selected": 2, "3D side by side": 2, "Save the drawing": 2, "Roof": 3 },
    "How a door looks": { "On the left": 2, "On the right": 2, "None": 5, "Standard": 3, "Own colour": 2, "Casing": 2 },
    "Facade": { "Measuring guide": 2 },
    "The wall towards a room": { "Plan": 2 },
    "Floors": { "Colour of the floor": 2, "The usual colour": 2 },
    "Roof": { "Roof": 2, "Outside": 2 },
  },
  "docs/PLOT.md": {
    "": { "Plan": 3, "Draw the house": 2, "The plot": 3 },
    "What you can draw": { "Plot boundary": 3, "Flowerbed": 3 },
    "A deck": { "Colour": 2, "Plan": 2 },
    "The houses around you": { "The neighbourhood": 3 },
  },
  "docs/FURNISH.md": {
    "Add something": { "Plan": 2, "Add": 3, "Search objects": 2, "Add object": 2 },
    "Move, copy or remove it": { "Plan": 2, "Add": 3, "Cancel": 4, "Copy": 3, "Remove": 3, "Save": 2, "Edit objects": 2, "Move": 2, "Replace …": 4, "Hide": 2 },
    "At the height you choose": { "Height above the floor (cm)": 2, "Height above the ground (cm)": 2, "Height above the deck (cm)": 2 },
    "Try before you buy": { "Plan": 2, "Measure": 2 },
    "Use a model of your own": { "Custom 3D model (.glb) …": 2 },
    "Tips": { "Plan": 2 },
  },
  "docs/3D-VIEW.md": {
    "The sun on a day": { "Explore": 2, "Play the day": 2 },
  },
  "docs/CLIMATE-AND-ENERGY.md": {
    "Electricity, water and gas": { "More": 3, "Electricity": 3, "Settings": 5, "Today": 6 },
    "The electric car": { "Plan": 2, "Electricity": 3, "kWh": 3, "Save": 2 },
  },
  "DASHBOARD.md": {
    "Only function": { "Only function": 2, "Colour theme": 4, "Time of day": 4, "Weather, sun and moon": 2, "Effects": 2 },
  },
};
const code = new Map();
for (const f of new Set(Object.values(STEPS).flatMap((x) => Object.values(x).flat()))) code.set(f, await readFile(new URL("fn/" + f, WWW), "utf8"));
const SHAPED = new Map();
/** What a guide says that is not on the screen. change(code, file): the code as it would be after a change. */
function wrongNames(change = (s) => s) {
  const bad = [], kept = new Map(), texts = (f) => { if (!kept.has(f)) { const s = change(code.get(f), f), old = s === code.get(f) && SHAPED.get(f); if (old) return old; const l = textsOf(s), x = { whole: l.map(same), all: l.join("\n") }; kept.set(f, x); if (s === code.get(f)) SHAPED.set(f, x); } return kept.get(f); };
  for (const [guide, parts] of Object.entries(STEPS)) {
    const s = partsOf(text.get(new URL(guide, ROOT).href));
    for (const [head, files] of Object.entries(parts)) {
      const part = s.get(head); if (part == null) { bad.push(`${guide}: there is no heading "${head}" any more`); continue; }
      const where = `${guide}, ${head || "the beginning"}`;
      for (const b of buttonsIn(part)) {
        const name = same(b), n = files.reduce((sum, f) => sum + texts(f).whole.filter((x) => x === name).length, 0), was = PLACES[guide]?.[head]?.[b] || 1;
        if (!n) bad.push(`${where}: no button or field is called "${b}"`); else if (n < was) bad.push(`${where}: "${b}" stood in ${was} places and stands in ${n}. Has one of them a new name? See PLACES`);
      }
      for (const q of saidIn(part)) if (!files.some((f) => texts(f).all.includes(q))) bad.push(`${where}: nothing says "${q}"`);
    }
  }
  return bad;
}

test("the buttons in the steps are called what they are called on the screen", () => {
  assert.deepEqual(wrongNames(), []);
  for (const guide of ["docs/WALLS-AND-ROOF.md", "docs/PLOT.md", "docs/FURNISH.md"]) {   // these are steps from the first line to the last: no heading is left out
    const heads = [...partsOf(text.get(new URL(guide, ROOT).href))].filter(([, s]) => buttonsIn(s).length).map(([h]) => h);
    assert.deepEqual(heads.filter((h) => !STEPS[guide][h]?.length), [], `${guide}: say in STEPS which files draw this`);
  }
});

test("a button that gets a new name is found, and one that is only in a comment is not a button", () => {
  const renamed = (from, to) => wrongNames((s) => s.replaceAll(from, to)).join("\n");
  assert.match(renamed("Glass with posts", "Glazed wall"), /WALLS-AND-ROOF\.md, Glass walls: no button or field is called "Glass with posts"/);
  assert.match(renamed("Everything on the plot", "All of it"), /PLOT\.md, A deck: no button or field is called "Everything on the plot"/);
  assert.match(renamed("To the nearest wall", "Against the wall"), /FURNISH\.md, Move, copy or remove it: no button or field is called "To the nearest wall"/);
  assert.match(renamed("Handle, seen from {a}", "Handle from {a}"), /"Handle, seen from …"/, "a name with a room in it");
  assert.match(renamed("There is no price per hour to go by.", "No price."), /nothing says "There is no price per hour to go by\."/);
  assert.ok(!textsOf('/* "One" */ say("Two"); // "Three"\n`<b>Four</b>`').some((x) => /One|Three/.test(x)));
});

test("the ways through the menus are there: Plan, Explore and what stands in them", async () => {
  const names = async (f, from) => { const s = await readFile(new URL("fn/" + f, WWW), "utf8"); return [...s.slice(s.indexOf(from)).matchAll(/\{ id: "\w+", ik: "[^"]+", g: "[^"]+", nameLabel: "([^"]+)"/g)].map((m) => m[1]); };
  const menus = { Plan: await names("planning-sheet.js", "const TABS"), Explore: await names("mode-sheet.js", "const U_TABS") }, bad = []; let n = 0;
  assert.ok(menus.Plan.length > 8 && menus.Explore.length > 5);
  for (const [href, s] of text) for (const [, way] of href.endsWith("CHANGELOG.md") ? [] : plain(s).matchAll(/\*\*((?:Plan|Explore) → [^*\n]+)\*\*/g)) {
    n++; const [menu, row] = way.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").split(/\s*→\s*/); if (!menus[menu].includes(row)) bad.push(`${href.slice(ROOT.href.length)}: ${way}`);
  }
  // A row with start opens its tool at once, so there is no button of the same name to press after it.
  const starts = [...(await readFile(new URL("fn/planning-sheet.js", WWW), "utf8")).matchAll(/nameLabel: "([^"]+)"[^\n]* start: "/g)].map((m) => m[1]); assert.ok(starts.includes("Draw the house"));
  for (const [href, s] of text) for (const row of starts) if (s.includes(`**${row}** button`)) bad.push(`${href.slice(ROOT.href.length)}: ${row} opens at once, there is no button to press after it`);
  assert.deepEqual(bad, []); assert.ok(n > 25, `${n} ways`);
});

test("every guide is at most two taps from the first page", () => {
  const next = (h) => [...plain(text.get(h) || "").matchAll(/\]\(([^)\s]+)/g)].map((m) => new URL(m[1], h).href), first = new URL("README.md", ROOT).href, one = next(first), two = new Set([...one, ...one.flatMap((h) => next(h.split("#")[0]))]);
  assert.deepEqual([...text.keys()].filter((h) => ![...two].some((x) => x.split("#")[0] === h)).map((h) => h.slice(ROOT.href.length)), []);
  for (const to of ["docs/3D-VIEW.md#the-sun-on-a-day", "docs/CLIMATE-AND-ENERGY.md#the-electric-car", "docs/CLIMATE-AND-ENERGY.md#the-price-hour-by-hour", "DASHBOARD.md#only-function"]) assert.ok(two.has(new URL(to, ROOT).href), to);
});

test("old addresses in the drawing guide still lead somewhere", () => {
  const at = anchors(text.get(new URL("HOWTO-DRAWING.md", ROOT).href));
  const old = ["the-drawing-tool", "start-from-your-areas", "start-from-something-you-have", "draw-a-larger-home", "try-the-two-storey-example", "add-furniture", "a-drawing-with-measures-on-paper", "let-an-ai-assistant-draw-it", "a-house-you-already-have-as-a-3d-model", "what-to-tell-the-assistant"];
  assert.deepEqual(old.filter((x) => !at.has(x)), []);
});

test("the groups in the furniture guide are those of the catalogue, in its order", async () => {
  const { shelves } = JSON.parse(await readFile(new URL("fn/catalog.json", WWW), "utf8")), s = text.get(new URL("docs/FURNISH.md", ROOT).href);
  const table = s.slice(s.indexOf("| Group |")).split("\n\n")[0];
  assert.deepEqual([...table.matchAll(/^\| ([^|]+) \|/gm)].map((m) => m[1]).slice(1), ["---", ...new Set(Object.values(shelves).map((x) => x.heading))].slice(1));
});
