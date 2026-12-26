// The guides on GitHub: every link and picture leads somewhere, every card and feature is described, and every card in an example exists.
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
    "**Where the power goes**": ["Where the power goes shows"],
    "### Heat from the ground": ["A ground source heat pump shows"],
    "such as the electricity meter, the solar panels or the home battery": ["The signs of the electricity meter"],
    "water and gas": ["Water and gas by the hour"],
    "**The air in the rooms**": ["The air of each room"],
  },
  "docs/COLOURS.md": {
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
    "**Look here**": ["Look here: a tap"],
    "An unlocked door can be locked from its sign": ["An unlocked door has Lock"],
    "asks about locking a door that is unlocked": ["Good night asks about"],
    "who used the lock": ["The security overview has a picture"],
  },
  "docs/SETTINGS.md": { "English and Swedish are included": ["Swedish is included"], "metres from the station": ["A robot mower that tells its place"] },
  "docs/PROBLEMS.md": {
    "draws a picture of every room": ["Every home can draw its own pictures"],
    "says that the pictures are better": ["The edge of a deck with a string", "The evening and night pictures"],
    "names in eleven languages": ["Lamps, heights and trees are understood", "Rooms and machines are understood"],
    '"Bin A" is the bin': ["The collection day is shown"],
  },
  "DASHBOARD.md": {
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
  "PLANTS.md": { "the map shows it, with your house": ["The plant map shows the whole plot"], "The months follow where you live": ["The care advice of the plants"], "The hours of sun are counted for the summer where you live": ["The plant map counts the hours of sun"] },
  "NETWORK.md": { "**Only the nodes**": ["The Wi-Fi layer can show"], "as thick as its traffic": ["Networks: signs do not"] },
};
const NO_GUIDE = {
  "a fault that is gone: it is as the reader already expects": [
    "A sign with a value that changed", "A dark floor in a drawn room", "The picture of the house has the same size", "The picture of the house keeps its size", "The Swedish texts say sensor", "Dark tiles stay", "The joints between the panels of a garage", "The mark of a room where", "A wall that meets an outer wall", "A room, and another floor in a part of it, is closed", "The sheds with eaves",
    "A bath that heats", "The screensaver shows no stars", "The day for the bins", "A sensor on a freezer", "Lights no longer glare", "Every small lamp along a deck", "Changing between the plan", "A dark floor keeps", "A warm lamp on an outside wall",
    "The house keeps its shape", "The neighbourhood is whole", "A drawn home with two floors", "Shadows on the walls", "In English a number", "The sheet of a room stays", "The Security overview shows", "Lists are sorted", "A room that found its area",
    "The plan of a home without pictures", "A phone shows the picture", "What is round the picture", "The example homes have no snow", "The box for drawing files", "Rugs lie on the floor", "Home: a door that is locked", "What is beside the picture",
    "Signs in the 3D view no longer", "On a phone the row of layers", "A failed save says so", "Rooms on the second floor", "On a phone the panel folds", "Light under kitchen units", "The evening pictures look", "Pinch to zoom works",
    "South of the equator", "Temperature, wind and limits", "The house is no longer grey", "On a phone the picture stops", "The weather in the quick card", "On a phone the search", "A long line wraps",
  ],
  "faster or lighter by itself: nothing to choose": [
    "The first view after an installation", "The card does less than half the work", "A thing is saved in about half", "Lighter for the tablet", "Broad-leaved trees", "Power, light level and signal", "About a third fewer", "While the house loads", "It has less than half", "The house is no longer loaded",
    "The house model and other large files", "The 3D card reads 76 kB",
  ],
  "seen in the picture by itself: nothing to choose or find": [
    "An example home is told in your units",
    "A sliding door in a drawn home", "Plants are drawn in the month", "Quick card: lit rooms show", "Snow clings", "With a room chosen", "A Zigbee device looks", "Lamps in a model or a drawing", "The rings around plants", "The light on a deck", "Snow on 26 more",
    "The picture of a room is larger", "Snow on sheds", "On a phone the house comes right",
  ],
  "the box or the tool says it where it is needed": ["The box over the example home", "The drawing tool on a phone", "The example homes show what can be connected"],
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
