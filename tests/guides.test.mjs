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
  "HOWTO-DRAWING.md": { "a small sun shows it on the compass": ["**See if north is right**"], "Open **List of walls, rooms, doors and windows** and choose **Find**": ["**Find in the drawing**"], "then choose **Link safe matches**": ["**Suggestions for what belongs to a door"], "In a proposal two rooms can change places": ["**Let two rooms change places in a proposal**"], "Tap a table, and the rug and the room under it": ["**A table on a rug in a proposal**"], "**Room table and DXF** is beside it": ["**A table of the rooms, and a drawing for the builder**"], "**Should a wall stand just beside the grid?**": ["**Draw without snapping**"], "| **What you have changed** |": ["**A list of what you have changed in the drawing**"], "Then the same box has **What do you want to change?**": ["**Ask the AI in your Home Assistant for a change"], "Then the same box also has **Read a picture": ["**The AI in your Home Assistant can read a picture"], "a gable as two walls that meet at the ridge": ["**A gable in an IFC file"], "in the US, Canada, Spain and Italy for a window too": ["**A window without a size in a drawing you read"], "**Inside the walls** keeps what you cannot see": ["**What is inside a wall can be written down**"], "A drawing you read or paste gets the same sizes where it has none": ["**A drawing without measures gets the usual ceiling and doors of your country**"], "that is **Floor 1**. The country is the one": ["**Floors are counted as in your country**"], "starts with a usual size for the country": ["**New things start with the usual size in your country**"], "starts with a usual ceiling height there": ["**A new drawing starts with the usual ceiling height of your country**"], "**Suggest walls from the image** then finds the walls with their doors and windows": ["**A picture of your floor plan becomes a house in a few taps.**", "**After the scale comes the next step**"], "The number on another wall is what a tape measure gives": ["**The number on a wall in the drawing is the one a tape measure gives**"], "**Sockets and LED strips** under **Show**": ["**A list of sockets and LED strips for each room**"], "**Try a change without changing the house.**": ["**Proposals of the house**"], "gets the shape of the country in your Home Assistant": ["**Wall sockets for eight countries, and a network socket**"], "Open **Hole in the floor**": ["**A room upstairs can have a hole in its floor**"], "write **Height at each end**": ["**A wall can be higher at one end than at the other**"], "**Is a paper old?** Every sheet has a code": ["**Every paper has a code.*"], "**Drawings with a name …** keeps the drawing": ["**Save the drawing under a name**,"], "Before and after lie on each other": ["**See what a change does before you say yes.**"], "Then the icon of the area decides": ["**The icon of an area tells what kind of room it is**"], "Press Escape to decide later": ["**A drawing that is not saved stays until you save it or throw it away**"], "Open **Heights from a file**": ["**The heights of the ground from a file**"], "**Save as IFC** makes a file for other drawing programs": ["**Save as IFC**"], "**Make a bay** puts three straight walls": ["**Walls can be round**"], "A line below and a line beside each building show it": ["**The drawing shows how wide and deep each building is on the outside**"], "stay where they are, also when you pull an outside wall": ["**Move an outside wall and the rest of the house stays where it is**"], "has everything you have drawn or placed that no device is linked to": ["**Things without a device**"], "drag near a filled wall goes to its middle": ["**A wall or a room that you drag on a picture goes to the middle"], "says what a tape gives between them": ["**A wall says both its measures**"], "On a phone 3D takes the place of the drawing": ["**On a phone the drawing and 3D share one place**"], "Where the room ends without a wall, as in an open kitchen": ["**The measure to a door goes to a wall that stands there**"], "A yellow mark with an exclamation mark shows": ["**The drawing shows where a door hits something**"], "The tool says what it took back": ["**Undo and Redo say what they changed**"], "The doors, the windows and the ceiling height in such a drawing are guesses too": ["**Doors, windows and the ceiling height that were guessed**"], "**Should one wall be two?**": ["**Split a wall** where you want"], "The deck is measured from the outside of the house": ["**A deck is measured from the outside of the house**"], "You are asked once how thick those are": ["**A room drawn on a picture gets its right size inside.**"], "Open **Not shown in the drawing**": ["**Texts in the drawing tool no longer lie on each other.**"], "### The receipt of the home": ["**The receipt of the home**"], "Open **Check the drawing**": ["**Check the drawing**"], "press **Check with a second measure**": ["**A second measure in the picture**"], "choose **Keep the difference**": ["**When a measure and the drawing differ you choose**"], "has ≈ before its area": ["**The drawing tool knows which sizes are guesses**"], "Tick **Lock the length**": ["**Lock the length of a wall**"], "Choose **Select several walls …**": ["**Several walls at once**"], "Measure both ways across": ["**Check a room with a tape measure**"], "the furniture and the painted surfaces are in the file": ["**A drawing saved as a file has the furniture too**"], "The room keeps its area when you give it another name": ["**A room keeps its area**"], "in any of 24 languages": ["**A garden in 24 languages**"], "Everything you have drawn goes away": ["**Clear the drawing**"], "Both measures are shown in the drawing": ["**The measure from the corner comes first**"], "choose **Done with doors** when": ["**A tool that is still on says so**"], "lists what it sees and asks about what is missing": ["**An AI assistant asks before it draws**"], "**Where is the door?** Select the door or window": ["**Put a door or window by its measure from the corner**"], "write how thick the walls in the picture are": ["**The thickness of the walls in a picture**"], "A picture is saved in the media folder of Home Assistant": ["**Pictures are saved in Home Assistant**"], "use the two **10 cm** buttons": ["**The two 10 cm buttons for a wall**"], "corner of a deck near a wall of the house goes to that wall": ["**A deck meets the house**"], "Drag from one corner to the opposite one: the room gets": ["**Drag to draw**"], "a magnifier above the finger shows the point": ["**A magnifier above the finger**"], "In an empty home the picture has **Use suggested names and furniture**": ["**A home you open from a file**", "**A suggested bedroom gets its bed**"], "is in line with a corner that is there already": ["**In line with a corner**"], "a ready-made file with its drawing in it": ["**A house that came as a ready-made file**"], "**Did you measure the room with a tape?**": ["**Write the measures of a room**"], "a wall that meets it squarely at its end moves along": ["**A wall that gets another length**"], "The area of a room is the floor between its walls": ["**The area of a room** in the drawing"], "**Length of the last wall (m)**": ["**The length of a wall while you draw**"], "An unsaved drawing is kept in that browser": ["**A drawing that is not saved** is there"], "A building from an architect's program": ["**IFC**: open a building"], "lays the drawing over your picture of the floor plan": ["**Compare with the original**"], "and choose **Home binder…**": ["New: the **Home binder**"],
    "Does Home Assistant measure in miles?": ["In a home that measures in miles, the drawing tool"], "A floor with a higher or lower ceiling than the others gets it under": ["Each floor can have its own ceiling height"], "a window can go on up through both floors": ["In a room that is open to the floor above, a window"],
    "A room scan of one floor": ["Read a room scan of one floor"],
    "Choose **Areas and paint** under **Show**": ["**Drawing with measures** can show"], "A door is drawn open, with the arc its leaf goes along": ["**Drawing with measures** shows how each door opens"],
    "In a house on a slope both floors can have a door": ["A house with a basement knows"], "A floor is called what it is called in Home Assistant": ["A floor has the same name everywhere"],
    "**Angle (degrees)**": ["A wall and north can have any angle"],
    "They can stand edge to edge": ["A door and a window can stand edge to edge"],
    "Drag a wall and the rooms beside it follow": ["Drag a wall and the rooms"],
    "Once the drawing is shown, that choice is under": ["**Draw the house** is calmer"],
    "The length of each wall is written beside it": ["The measures in the drawing no longer"],
    "The tool stays open and your drawing is kept": ["The drawing tool stays open when"],
    "A home from Sweet Home 3D, `.sh3d`": ["More files can become your drawing"],
    "What Windowlit does not know in a drawing is kept": ["A drawing from a file keeps", "A car or a locked thing"],
    "a door or a window no longer fits": ["You are told when a door"],
    "Windowlit looks at what is in the file and opens the right tool": ["One way in for what"],
    "## Several houses": ["With several houses, each one"],
    "**Draw rooms from my areas …**": ["A first home out of your areas"],
    "## A drawing with measures, on paper": ["A drawing with measures on paper"],
    "**Copy the instructions**": ["A drawing that an AI assistant writes"], "**To change a part of a home that is drawn**": ["**An AI assistant can change a part of your drawing**"], "## Start from the map": ["**Start a drawing from the map**"],
    "Furniture that is in the floor plan": ["A drawing from an AI assistant keeps"],
  },
  "docs/WALLS-AND-ROOF.md": {
    "under **Lock, seen from outside**": ["A garage door can have a lock"],
    "A lamp upstairs lights the floor below": ["**A lamp upstairs lights the floor below**"],
    "A roof from a file can have a shape of its own": ["A roof with a shape of its own"],
    "**The break is above the walls (cm)**": ["Three more roofs under"],
    "In **Walls under the roof (cm)**, write how high": ["A house with one and a half floors"],
    "A railing is drawn by itself along the open edge": ["A loft: where a room upstairs"],
    "The rest gets a flat roof": ["An upper floor over a part of a room"],
    "**Edge round the roof: height (cm), 0 for none**": ["A roof can have an edge"],
    "**Top of the roof above the ceiling (cm)**": ["A flat roof can lie higher"],
    "**Joints in the facade: distance (cm), 0 for none**": ["A facade can have lying joints"],
    "**Look of the door**": ["A door has a look"],
    "**Glass with posts**": ["A wall can be glass"],
    "a roof that falls away from it": ["A new shed, carport or patio roof"],
    "A narrow strip works too": ["Another floor in a part of a room can be a narrow"],
    "**Colour or boards towards …**": ["A room can have its own floor"],
    "**Choose several walls …**": ["Choose the facade in pictures"],
    "**Sheet metal with seams**": ["Choose what a roof is covered"],
    "**Custom-shape window**": ["Windows of six shapes"],
  },
  "docs/PLOT.md": { "You get the places that have room for the stairs": ["**Stairs where two levels meet on the plot**"], "The boards lie along the longest side": ["**A deck you have drawn has boards**"], "It goes along when you change the deck": ["**The steps of a deck go along**"], "When there is a plot boundary, dragging with that tool moves the view": ["**Draw the plot with one drag**"], "write the width and drag along its middle": ["**Draw a path as a line with a width**"], "then tap along the line or drag each part of it": ["**A hedge, a fence and a height along a line are dragged too**"], "A height shows how many metres above the house": ["**Select works on the heights of the ground**"], "to see the plot in 3D while you draw it": ["**3D in the drawing tool shows the plot you draw**"], "distance from what is selected to the plot boundary": ["**How far it is to the plot boundary and to the house**"], "puts all of it on your own plot": ["**A hedge can stand on your own side**"], "Two decks that lie against each other": ["**Two decks can be made one**"], "choose the valve under **Watered by**": ["**Choose the valve that waters a surface**"], "with their names under **In the same place**": ["**Where several things lie on each other in the drawing you choose which**"], "## Change what is drawn": ["**Change what is drawn on the plot by dragging it**", "**The plot is easier to draw**"], "each valve as a surface on the plot": ["**Watering zones**"], "**Hedge**, **Garden wall**": ["**A wall on the plot is called Garden wall**"], "from patches at 1 cm to all white at 5 cm": ["**Snow depth**"], "is set into it, with the water just under the boards": ["**A pool in a deck**"], "rows of windows, and some of them are lit": ["**Blocks of flats** in the neighbourhood"], "The rest of your building is a grey block": ["**The neighbourhood round a flat**"], "the lights sit in the edge and shine outwards": ["**Ground lights** and **Outdoor spotlights** that"],
    "the weather of the last ten days": ["Snow on the ground in 3D and in the screensaver"],
    "**Draw along an edge** shows every eaves": ["**Draw along an edge**"],
    "choose **Cleared** or **The snow stays**": ["Choose for each surface on the plot"],
    "**Along a line**": ["The ground can be drawn in several levels"],
    "**Floor above the ground (cm)**": ["Choose how far the floor of the house"],
    "are shown cleared": ["A driveway and a path that are cleared"],
    "lights the tree or shrub it stands by": ["A garden spotlight lights"],
    "**Name (optional)**": ["A tree has a name"],
    "the crown is as wide as is usual for the species": ["A tree is as wide and as high"],
    "**The plant, or a sensor in the soil**": ["A tree can be one of the plants"],
    "**Lamp at the tree**": ["A tree has its lamps"],
    "A deck has its own **Colour**": ["A deck has a colour"],
    "lays it along the eaves of the nearest roof": ["A string light is laid round"],
    "A smart plug can be chosen too": ["A light string in a smart plug"],
    "Let go of a lamp over a plant": ["Let go of a garden spotlight over"],
  },
  "docs/FURNISH.md": { "blind or awning also stops the sun": ["**The sun in the rooms knows your blinds**"], "what hangs on a wall keeps its back there": ["**Choose which side of a thing stays"], "in the room where it stands in the drawing, whatever area": ["**A machine is shown in the room where it stands"], "A hot tub has a lid": ["**A lid on every hot tub**"], "A dishwasher behind a cupboard door": ["**A dishwasher built into the kitchen counter**"], "| Stove, open fire, tiled stove, wood-burning cooker |": ["**Connect a stove, an open fire, a wind turbine and a pool cleaner**"], "A rocker switch or a dimmer on the wall can be connected": ["**Connect a switch on the wall**"], "A break in the line means that readings are missing": ["**A break in a curve means that readings"], "A drop appears when moisture falls below": ["**Link a potted plant to its sensors.**"], "A lamp in the ceiling is moved in the same way": ["**The ceiling lamps of the house can be moved**"], "A new thing starts in a room it belongs in": ["**A new piece of furniture goes to a room it belongs in**"], "## Several spotlights at once": ["**Several recessed spotlights at once**"], "To move a wall lamp to another wall": ["**Move a wall lamp** to another wall"], "For two bowls side by side": ["**Double inset sink** in the catalogue"], "says when a door hits a piece of furniture": ["**Room to move**"], "in the closed row **Draft** at the bottom": ["**Rethink**: what you have chosen"], "**Design → Rethink** makes a draft": ["**Rethink** has its own row"], "so they do with a trailer or anything else that has two places": ["A trailer, a kayak or anything else with two places"], "Two cars that drive at the same time wait for each other": ["Two cars that leave or come home at the same time"],
    "only its door opens": ["With **Reacts to**, only the door of a fridge"],
    "**Round the whole ceiling**": ["A light strip can follow the edges"],
    "A tap on a car, a charger, a heat pump, a hot tub or an appliance shows a card": ["Tap a car, a charger, a heat pump"],
    "it drives out along the driveway": ["A connected car drives out"],
    "**When it stands there**": ["A thing in the house or the garden can be there"],
    "**Add a second place**": ["A thing can have two places"],
    "It is read as one car with two places": ["A car that a drawing from a file has"],
    "Deck edge light": ["Lamps for the deck"],
    "drag a shape straight into the picture": ["Drag a thing straight out"],
    "follows the wall you point at, also up and down": ["What hangs on a wall follows"],
    "goes to the table you point at": ["A lamp or a vase that is dragged"],
    "on a smart wall switch or in a smart plug": ["A lamp on a smart wall switch"],
    "also understands the language of Home Assistant": ["Search for furniture in Dutch"],
    "German or Portuguese": ["The catalogue can be searched in Portuguese"],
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
  "docs/CAMERA-RECORD.md": { "expand **Camera day**": ["**Camera day** under the clips"] },
  "docs/3D-VIEW.md": { "Lamps at 10 % or less count as night lights": ["**A night light is not told as a light that was left on**", "**Since you last looked** says what has been checked"], "Tap the sign to open the panel of the thing": ["**Tap the sign of a thing that works**"], "Enter a question or a wish in **Search**": ["**Ask the house**"], "At the stop it opens its doors": ["**The bus is finer from close by**"], "In the Netherlands and France aerial photos take its place": ["**Aerial photos on the map near the home"], "It turns the view to the roof": ["**Roof, beside the buttons of the floors**"], "are drawn sharp over the satellite picture": ["**Sharp streets and houses on the map near your home**"], "a line on the floor shows where the room ends": ["**The room you choose has a line round it**"], "The card of a robot, a plant or a camera closes": ["**Tap a room and the card of a robot"], "shows the satellite picture as in the day also at night": ["**The satellite picture is lighter at night**"], "A small panel stands by the camera, the robot": ["**Walk up to a thing and it tells how it is**"], "A device that says several things about the air shows one of them": ["**More of your devices have a symbol in the 3D view**"], "Zoom in and you see your own block": ["**Your own block on the map**"], "So have the day of a camera and a cleaning": ["**The same strip for electricity, cameras"], "The strip shows day, dusk and night": ["**Time travel and The sun on a day have the same strip**"], "the box says how far away the nearest one is": ["**The map says how far away the lightning is**"], "the satellite picture is from 2016 and 2017": ["**The map of the area has a satellite picture**"], "What shows the camera when something happens is there too": ["**What shows the camera when something happens is in Undo changes**"], "Back in the browser takes you back": ["**Back in the browser ends the walk**"], "**Photo-like light** works out soft shadows": ["**Photo-like light in Photo mode.**"], "A picture without buttons, up to 4K": ["**Symbols of devices no longer come along"], "It ends when you leave its page": ["**Photo mode ends when you leave its page**"], "The stairs show the light on both floors": ["**On a walk both floors have light on them**"], "Smaller roads and place names near the home": ["**The map of the area has the smaller roads"], "Tap an aircraft for its card": ["**Tap an aircraft on the map**"], "In dry weather the list of times is folded": ["**The rain on the map has soft edges**"], "Working days and days off are those of your country": ["**A habit of the working days is suggested for the working days**"], "From outside each room is a dot": ["**Outside, the roof is no longer covered in names**"], "A new home opens inside, with a lit room": ["**A new home opens with a lit room in the picture**"], "The floors stand on each other as a small house": ["**The floors as a small house**"], "is a slider for how much of the roof is seen": ["**See through the roof**"], "The same goes for cameras, robots, the lawn and the bus": ["**What a feature needs from outside** is now also said"], "the more cloudy it is outside, the more clouds you pass": ["**Out through real clouds**"], "It usually takes 5 to 30 seconds": ["**Fetching the map of the area**"], "takes the European radar": ["**Rain radar in more of Sweden**"], "*6 sensors not responding* opens those six": ["**What does not respond is one press away**"], "an administrator sees under **Layers** what is needed": ["**What a feature needs from outside** is said"], "its stairs, where you stand and which way you look": ["**Walk around**: the map shows"], "is not shown there. An administrator sees links to add it": ["**Check** hides what is not set up"], "shows your plot as you have drawn it, without the forest": ["The first view in **Layers**, Only the house"], "is shown as a piece cut out of the ground": ["**Without the neighbourhood** a plot"], "A flat stands in a calm studio": ["**A flat** stands in a calm studio"], "### Rain, thunder and northern lights": ["**Rain radar** on the map"], "the same sentence stands on Home and in **Check**": ["**Rain on its way** is said"], "shows as small yellow bolts": ["**Lightning and aircraft** on the map"], "needs Home Assistant's own Aurora integration": ["**Northern lights possible** is said"], "Through the clouds to a map of the area": ["**Map**: zoom out past the street"], "how many layers you have turned on yourself": ["**Shown:** lists only the layers"], "**Play in more rooms** in the player": ["**Play in more rooms** in the player"], "The symbols of the cameras are there too": ["The symbols of the cameras can be hidden"], "When the plan has a saved picture": ["**Plan** in the 3D card shows the saved picture"], "like the plan of the quick card": ["**2D** in the 3D card is now called **Plan**"], "with the walls cut at one metre": ["**Plan** in the 3D card is seen like the plan"], "The five surest come first": ["**Automation** under **Plan** shows the five"],
    "**Layers → Music between the rooms** is off until": ["**Layers → Music between the rooms**: soft waves"],
    "**Rooms apart** moves the rooms": ["**Rooms apart**: the rooms of the floor"],
    "with all floors apart the basement stands on the lawn": ["**All floors apart** works in a house with a basement"],
    "a basement with a door on the low side of a slope leads out to the garden": ["**Walk around** works in a house with a basement"],
    "In a thunderstorm it lights up softly": ["In a thunderstorm the sky"],
    "**Layers → Aircraft** shows": ["See the aircraft that fly past"],
    "**Layers → What turned on the light** is off": ["See what turned on a light"],
    "**Automation → Choose a sensor and a light**": ["Tap a sensor and then a light"],
    "The house fills the screen, with only": ["On a phone the house in 3D has"],
    "The panel starts folded away under its tabs": ["On a phone the panel lets go of a room"],
    "Tap a garage door, a blind or a lock": ["Tap a garage door, a blind or a lock"],
   
    "## The sun on a day": ["Choose a day and see the sun"],
    "its lights come on room by room": ["The first time you open an example home", "The first time you open a house"],
    "**All floors apart**": ["On a phone the buttons for the floors"], "how many things on that floor need you": ["**The button of a floor says how many things on it need you**"],
    "can be on at the same time as **All floors apart**": ["**All floors apart and Rooms apart can be on at the same time**"],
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
  "docs/CLIMATE-AND-ENERGY.md": { "The night the clock is changed has 23 or 25 hours": ["**Days and prices follow the time zone of the home**"], "An open window is told before other things that are open": ["**An open window is told first when it matters**"], "A bathroom in the 3D view has soft steam": ["**Steam in the bathroom**"], "Nothing starts by itself | One tap starts one programme, once": ["**Machines that can wait**"], "by their names, in your language too": ["**Solar panels, a home battery, the electricity meter"], "A charger for a bicycle, a phone or a robot is not counted": ["**A charger for a bicycle, a phone or a robot"], "- aWATTar in Germany and Austria": ["**Prices hour by hour from aWATTar**"], "PVPC in Spain, Amber Electric in Australia": ["**Prices hour by hour from PVPC, Amber Electric and Frank Energie.**"], "Home shows **Irrigation** under Electricity": ["**Irrigation** under Electricity"], "a line there says which window to open": ["**Airing**"], "The row of each system says how it stands": ["**Settings** is shorter"], "share one line, **Good air**": ["**Rooms** on the dashboard is shorter"],
    "**Colour by price**": ["**Where the power goes** can show the price"],
    "### The price hour by hour": ["The price of electricity by the hour"],
    "### When it is cheapest to charge": ["When it is cheapest to charge"],
    "### See it charge": ["Where the power goes follows the electricity to the car"],
    "**Where the power goes**": ["Where the power goes shows"],
    "### Heat from the ground": ["A ground source heat pump shows"],
    "such as the electricity meter, the solar panels or the home battery": ["The signs of the electricity meter"],
    "water and gas": ["Water and gas by the hour"],
    "**The air in the rooms**": ["The air of each room"],
    "When a machine needs somebody, the thing": ["**A washing machine, a dryer, a dishwasher or an oven says"], "A machine that waits for its start says that": ["**A machine that waits for its start says so**"],
    "shows which programme it runs": ["**The programme is on the card of the machine**"], "A car charger that is connected to its status": ["**A car charger tells apart**"],
    "**Layers → Warmth and air** is off until": ["See which way warm air goes between the rooms"],
  },
  "docs/COLOURS.md": { "they go with their room": ["**In the theme Sketch the measures of a room go with it**"],
    "Press **Choose a photo …** and pick one": ["**A photo behind the theme Glass can be chosen"],
    "You choose a colour and the menus are made from it": ["**Own colour** among the themes"], "As on the bridge of a ship in space": ["Three new colour themes"], "gets a green line round it, and the others step back": ["**Focus** shows the room you choose as its lamps light it"], "Then that whole room is green and the others are grey": ["**Focus green** is a new theme"],
    "a thin line along the top of the walls between the rooms": ["**Graphite**: a thin line"], "with strokes in the shadows and lit lamps in crayon": ["**Sketch**: every shadow has pencil strokes"], "limewashed walls in a low evening sun": ["**Terracotta** and **Birch** now draw"], "The house painted on paper, with fine lines in ink": ["A new colour theme, **Watercolour**"], "A model in white card on a black table": ["A new colour theme, **Architect model**"], "drawn with thin gold lines": ["A new colour theme, **Gold thread**"], "green and violet northern lights": ["A new colour theme, **Aurora**"], "the line round it glows out over the floor and up the walls": ["**Focus** and **Neon**: go close to a room"],
    "**Another theme in the evening** changes": ["Another colour theme in the evening"],
    "A slow screen draws the house a little softer while you turn it": ["On a screen where the 3D view is slow"],
    "the shortest way to the plot boundary": ["**Sketch** also has measures outdoors"],
    "there are fewer lines, and if the screen is still too slow": ["Focus, Neon and Sketch now show the house"],
    "or open **More → Settings** on the dashboard": ["The dashboard has its own settings"],
    "One card can have colours of its own": ["Each card can have colours of its own"], "colours only the menus": ["**Colours** says which themes"],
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
  "docs/SECURITY.md": { "needs only the button: leave out the camera": ["**A doorbell with a camera of its own shows that camera**"], "lays a still image from the camera on the ground": ["**Line up a camera with its picture**"], "says which way leads out from each room": ["**The ways out at smoke or gas**"], "Nothing is shown until an administrator has chosen it": ["**When something happens**"], "The picture of a gate comes when it begins to open": ["**The camera picture comes when the garage door"], "asks Home Assistant to record the camera for half a minute": ["**Save what just happened**"], "the key F in the 3D view say nothing about people": ["**With guests, children or a babysitter in the house**"], "The pictures are hidden while guests, a child or a babysitter": ["**Pictures beside the doors** in Security overview are hidden"], "shows which rooms go dark, before you press": ["**Good night shows in the house what it turns off**"], "what is playing stops when the screen changes": ["**Guests and sitters** see no live picture"], "Home has a button that opens it": ["**Guest view** on Home shows its own menu"], "a dot means that two or more of them see it": ["**Camera coverage**: tick"], "A leak alert then says which way to go": ["A water leak alert shows the way"],
    "A lock or an alarm that wants a code": ["Locks and alarms that want a code"],
    "choose **Interior door** under **Kind of door**": ["Tap a door that has a sensor"],
    "**Look here**": ["Look here: a tap"],
    "An unlocked door can be locked from its sign": ["An unlocked door has Lock"],
    "asks about locking a door that is unlocked": ["Good night asks about"],
    "who used the lock": ["The security overview has a picture"],
  },
  "docs/SETTINGS.md": { "In Hebrew, Arabic, Persian and Urdu the words of Windowlit are English": ["**Windowlit stays in order in Hebrew"], "The names of your rooms and lamps read as they should": ["**The names of your rooms and lamps read right"], "English and Swedish are included": ["Swedish is included"], "metres from the station": ["A robot mower that tells its place"] },
  "docs/PROBLEMS.md": { "shows nothing old as if it were true": ["**When Home Assistant cannot be reached, every view says so**"], "Windowlit never sends it again by itself": ["**A lock, an alarm or a garage door is never sent again by itself**"], "The house comes first and **Layers** a moment later": ["**The house fetches less before it is shown**"], "**What the twin file has:**": ["**The twin file has the whole home**"], "**A damaged file:** what cannot be read is skipped and named": ["**A damaged twin file changes nothing else**"], "are understood in eleven more languages": ["**Windows and the babysitter are found by name in more languages**"],
    "**Settings → Advanced → Tools on this screen**": ["**Settings → Advanced** has the tools"],
    "If you use **Save only what changed**": ["Windowlit can save only what changed"],
    "outside Sweden also by the name you have given them": ["**A doorbell and the waste collection are found by their name**"],
    "**Settings → Advanced → Measure all screens for a day**": ["**Settings → Advanced → Measure all screens"],
    "draws a picture of every room": ["Every home can draw its own pictures"],
    "says that the pictures are better": ["The edge of a deck with a string", "The evening and night pictures"],
    "names in eleven languages": ["Lamps, heights and trees are understood", "Rooms and machines are understood"],
    "are understood in nine more": ["Rooms, lamps and machines with names in Portuguese"],
    '"Bin A" is the bin': ["The collection day is shown"],
  },
  "DASHBOARD.md": { "Zoom in and the picture gets sharp where you look": ["**The quick card is sharp when you zoom in.**"], "or **Main breaker** in the US and Canada": ["**In the US and Canada it says main breaker and leg**"], "Shown when the meter tells the current of three phases, two legs or one phase": ["**The current is shown in more homes**"], "The editor says which integration makes one": ["**Bins and parcels on Home**"], "shows only a bulb, filled when a lamp is lit": ["**The house as light switches follows the zoom**"], "the rest of the list goes away, so that you see the light": ["**See the light while you drag it**"], "Home draws the rooms out of your areas": ["**Home in a new home**"], "lets the house fill Home, with the cards on top of it": ["**The house over the whole page** on Home"], "says how near each phase is to the fuse": ["**Current per phase** under Electricity"], "zooms the picture in to that room": ["**To the room of what needs somebody**"], "also has a sign in its room in the picture": ["**What needs somebody is shown where it is**"], "sends the robot vacuum to the rooms you choose": ["**Clean under the picture of the house** on Home"], "shows the washing machine, the dryer, the dishwasher, the oven and the 3D printer in their rooms": ["**Machines under the picture of the house** on Home"], "turns the house into light switches": ["**Lights under the picture of the house** on Home"], "that runs is the first row on Home, with the time that is left": ["**What is running** goes first on Home"], "Press the row of the parcels on Home": ["**Parcels** on Home opens a list"], "On a computer, pinch on the touchpad": ["**Zoom in the quick card** with a pinch"], "A group of more than eight rows is one line that opens": ["A group of more than eight rows under"], "In **Plan** every lamp has a dot": ["The plan in the quick card and the dashboard has a dot"], 
    "you can add pages with any card from Home Assistant or HACS": ["Add your own pages under **More**"],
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
  "DEMO.md": { "A demo home follows the clock, the season and the place": ["The example homes follow the clock"],
    "stand in a street with neighbours": ["The two example houses stand"],
    "have names in your language": ["The things in an example home have names"],
    "| `show-home` |": ["A new demo home to try", "The show home has solar panels", "The show home has spotlights"],
    "Single-storey house with a deck": ["The example villa has a facade"],
  },
  "README.md": { "you see a furnished example home until you draw your own": ["Before you have drawn your home"] },
  "docs/PRIVACY.md": { "In Sweden they come from Lantmäteriet with your own login": ["**Sweden: enter the login to Lantmäteriet in the settings**"], "your home is back as it was if you add Windowlit again": ["Windowlit can be removed"] },
  "SCREENSAVER.md": { "says how much of it is shown and opens with a tap": ["**Settings → Screensaver** begins with"], "## Let an automation show something": ["Automations can show a room", "An automation can show a theme on a screen"], "## Over whichever page is open": ["The house in 3D can come up as a screensaver"], "**Flag day** and **flag pole** follow the country": ["Flag days for Norway"], "**Advent candles**, with the week": ["Advent candles are on from the start"], "**The bus in the picture** keeps to the left": ["The bus keeps to the left"], "**The flag on flag days**": ["Choose where the flag stands"], "A flat is shown open from above": ["In a drawn home the house fills"], "lawn mower in the picture": ["The robot mower can be shown"] },
  "PLANTS.md": { "### When to water": ["**The plants in the garden too**"],
    "A plant without a name has its kind on the sign": ["A plant without a name of its own"], "shows an aerial photo under the garden map": ["The garden map can show an aerial photo"], "the map shows it, with your house": ["The plant map shows the whole plot"], "The months follow where you live": ["The care advice of the plants"], "The hours of sun are counted for the summer where you live": ["The plant map counts the hours of sun"] },
  "NETWORK.md": { "The example home has a made-up Wi-Fi": ["The example homes have a Wi-Fi and a Zigbee"], "**Only the nodes**": ["The Wi-Fi layer can show"], "as thick as its traffic": ["Networks: signs do not"] },
};
const NO_GUIDE = {
  "only in the example homes, and seen at once there": ["**The example homes have a map**"],
  "a fault that is gone: it is as the reader already expects": ["**Sharp when you zoom in, also in your theme", "**A room with one weak lamp lit is easy to read", "**Snow falls on evenly when something changes at home**", "**The live house on a wide Home keeps up again**", "**A lamp by a wall no longer shines in the garden**", "**Field of view and Range of a camera show what is set**", "**Warm air between two halves of an open room is shown**", "**Charge the car** in the electricity view no longer has", "**A sensor on a window has the icon of a window**", "**Snow and rain fall evenly on the screensaver, and the house sways", "**The house on Home is sharper on a phone**", "**The menus in the theme Glass are black**", "**The buttons on the map are smaller**", "**Softer light on the floor**", "**A room that is drawn in several parts is marked as one**", "**In Glass a sloping ceiling is glass too**", "**The sign of a robot stays by the robot**", "**Trees, railings and the spa keep their detail**", "**The map has more room on a phone**", "**The snow in the screen saver falls evenly**", "**The outside walls are black again on paper**", "**The corner of the foundation no longer flickers**", "**Grass looks like grass, and a hedge like a hedge**", "**The light line under the 3D picture is gone**", "**Smoke detectors and other things under the ceiling", "**A measure that does not fit says what does.**", "**The clock of the screensaver is as bright as it should be", "**The picture of the house keeps its height when a page opens beside it**", "**Home says when a car charger, or a machine", "**The pages of a wall in the home binder are easy to fill in on a phone**", "**The small picture of a room on the quick card shows that room**", "**A light strip round the room shines along the walls**", "**Loading a file and Undo changes say what was done**", "**Walk around begins with a view into the room**", "**One appliance, one phase or a part of the house", "**A file with your home is seen at once**", "**The text stands beside every tick box**", "**The signs in the 3D view speak your language from the start.**", "**No lines hang in the air where a wall has opened**", "**The list of sockets and LED strips names every row**", "**On a walk the small map shows which rooms have a light on**", "**The signs of the house make room for the camera**", "**The signs of the watering zones can be read**", "**The name of a room stands beside a hole in its floor**", "**A speaker or a TV in the room sheet", "**Long dates are written as in your country**", "**Lamps outside are no longer said to be lit elsewhere**", "**A lamp looks the same everywhere**", "**Light no longer comes through a closed floor**", "**A lamp, a smoke alarm or a speaker under a high ceiling stays in its room**", "**Ready for Home Assistant 2027.1**", "**An account that may only look can no longer light", "**Steps along a deck are mitred", "**In snow there are no lines round paving, gravel or the plot**", "**No sign in 3D lies under a button**", "**The drawing with measures, the home binder and the rooms for the devices take the whole screen", "**Garden furniture that is put away for the winter is away in every picture", "**The drawing tool gets your language all at once**", "**Window or door is said right in nine more languages**", "**Outer walls of different thickness meet cleanly.**", "**With the walls lowered, the tablet on the wall stays on it", "**The entrance porch has a neater railing**", "**A tab or a button no longer looks chosen after a tap**", "**With the rooms apart, windows and outdoor lamps go with their room.**", "**A sink goes down into the worktop.**", "**Locks and turns hold for plants and network devices**", "**That all locks and doors answer is said only beside", "**A window stays where it is drawn**", "**A house with holes in its floors and leaning walls is the same after IFC**", "**A wall that leans in Sweet Home 3D leans here too.**", "**Roof and The plot have their tools again**", "**What does not answer is always said, and what it is**", "**The buttons under Needs you have room", "**Back lies in the row at the top of the 3D view**", "**The mark over the bins stays small", "**A tree you put on the plot has its whole crown.**", "**The step The plot has more room on a phone**", "**3D in the step Roof shows the roof**", "**A roof on a house with an angle**", "**Show full drawing leaves room for the measures**", "**Door, Window and Wall say what to do**", "**What is left of a wall in front of you is solid and lies still**", "**A lamp under a porch no longer lights the roof above it.**", "**A lit window on the resting screen glows in the glass only.**", "**Light in the garden has no sharp corners.**", "**The plot ends where the road begins.**", "**No thin line of light across a roof**", "**Light goes on into the rooms that are open to a lit one**", "**Seen from inside, a window in a lit room is dark and shows the evening**", "**No dotted line in the light on the ground**", "**The car is lit by the lamps that are lit**", "**A light strip all the way round a room**", "**What is more to do is said short**", "**Counts have a form of their own for one**", "**Save as file has the furniture and the things in the yard**", "**A curved wall from Sweet Home 3D is one round wall**", "**The clock follows your language**", "**Electricity prices in Norway and Denmark are said in øre**", "**Electricity begins with what is known**", "**One silent sensor is said as one**", "**Less work for the screen**", "**The house can be turned before everything is loaded**", "**The house is seen at once when you open the 3D view**", "**The door, window, wall or room you have chosen is easy to see**", "**The area of a room is always under its name**", "**The map of the area opens around your home**", "**The picture of the house takes far less memory**", "**Neighbours and streets stand where they should**", "**A measure that you write becomes exactly that**", "**3D beside the drawing shows the whole house**", "**Locked and closed rests on", "**Without contact no check mark", "**Turn all off is an ordinary button**", "**The line under the headline in Control", "**The drawing is calmer when something is chosen**", "**The step you are on has a line", "**The whole drawing stays in view**", "**A door has one name everywhere**", "**Home says that it is loading the status**", "**The hall is found in more languages**", "**A tap on a room from afar opens the room**", "**The map of the area opens nearer the home**", "**The scenes of a room**", "**The headline says what is missing**", "**A table you place in Furnish**", "**The plan of the house is no longer covered in yellow**", "**A tablet that runs out of memory**", "**The handle on a question** on the phone", "**The posts of a glass wall**", "**A lower ceiling lowers the doors at once**", "**The drawing tool says what goes away**", "**Two example homes**", "**A house is no longer split through a door.**", "**Tab and a tap go to the next field**", "**A curved wall from Sweet Home 3D**", "**The picture under a small drawing stays**", "**A lamp lights its own room**", "**The railing by the stairs**", "**A light strip round a room shines along its whole length.**", "**Rooms with more than four corners get furniture suggestions**", "**A building model (IFC) tells what it is unsure of**", "**A drawing in feet** gets its doors", "**A thermostat that goes down to 0°**", "**A curtain that is open**", "**A lamp over a table lights the table**", "**The wall before the camera opens with a clean edge**", "**A sign near the camera stays small**", "**Paste is in the row by the picture**", "**The example homes**: the coffee table", "**The pictures of the house at night** leave out", "**Light stays on its own floor.**", "**A new door or window** in the drawing tool shows", "**Corners of walls** no longer flicker", "**The plant map** is zoomed with two fingers", "**The drawing tool on a phone** no longer goes", "**Snow on the screensaver** no longer stands still", "**Whole room names** on the plan", "**A string of lights** shines evenly", "**A sharp patch of light** at the foot", "**A dark band** on the ground by a deck", "**A garage that lies lower than the house** has a foundation", "**A pale disc on the lawn** beside", "**The dark pictures** of the home no longer get pale", "**Snow at night** is seen", "**Control, Check, Home** and the other sheets have their rows", "**Focus**: the glow along the foot", "**Control** has a short heading", "The tab where you build and change the home is called **Design**", "**Room names on the plan** come first", "The weather on the map no longer shows an answer", "A washing machine or dryer from **LG**", "**A dishwasher** has a plain door", "**The bus**: late in the evening", "**A bath that heats** is said on Home", "**Two cars** never drive through", "**The foundation** reaches out", "**The light before a garage door** lies on the drive", "On a phone the view starts far enough away", "**A soft shadow** where a house meets", "**Lights** says where they are lit", "**Is everything OK?** and **Needs you** say the same", "**Rooms shown apart** no longer flicker", "A neighbouring house with a flat", "The light of a lamp stays inside the walls", "Every row that opens has the same arrow", "**Focus**: a deck is darker", "**Focus** follows the room", "**Northern lights**: the bands are weaker", "Lamps in the edge of a deck sit", "In drawn homes a garage door meets", "The check of the drawing warns about a stair", "The small signs in 3D", "Windowlit makes its folders for pictures", "The snow in the screensaver falls again", "**Are the lights right?** no longer asks", "A house opened as one `.glb` file keeps its upper", "**Emergency sheet**: the numbers under the drawing", "A thing you drag out of the catalogue with a finger stays", "After you have dragged a thing in the picture", "**More → Settings** on the dashboard: **Colours**", "Drawn live on High or Ultra", "Dim a lamp that is not the strongest", "A deck from the furniture catalogue counts", "The estimated light of a string", "A lamp that is drawn in a room but stands", "The light of the lamps outside goes out", "In the dark themes a surface close to a lamp", "**Drawing with measures**: the names", "Lamps outside light the ground", "A screen that had just drawn", "The pictures of the quick card light every room", "The pictures of the quick card are drawn with the ordinary white", "The compass on the plan of the quick card", "The small pictures in the list of rooms show", "The names in the closed row **Tools**", "**Quick card**: a room where a lamp is on faintly", "**Quick card**: a light strip, a string light or a long fitting", "Rain and snow in the screensaver are three moving layers", "The roof of a low part of the house ends", "With one boat or caravan connected", "When the tracker of a car goes silent", "**Walk around** goes where a car", "What is connected and hangs on a wall", "The advice about plants follows the units", "Search the furniture catalogue in Czech", "The handrail of a balcony has", "A house in the shape of an L with one gable", "The street and the ground round the plot turn white", "Lamps that are lit outdoors are counted", "Without a chosen sun entity", "When no lock, door or alarm sensor answers", "What is **Good to know** about a plant", "In **Sketch** the lines of the network maps", "**Save placement** under", "The performance meter no longer", "The sign of a room upstairs", "On a wall tablet the list on Home", "In the light **Sketch** theme a nearly black floor", "The buttons for the floors of the house are", "The screens for a child and a babysitter no longer", "A curtain, a door or a lid that is connected", "The sign **Open** at a door", "**Show full drawing** shows the whole plot", "The roof of the garage in the show home", "The list of rooms under **Search**", "The walls round the windows", "**Wi-Fi network** and **Zigbee network** under", "The advice about the Wi-Fi no longer", "A symbol, a sign or a glow near", "When the vacuum cleans **Living room**", "**Move** no longer shows two empty", "On a screen for a babysitter or a child", "**Custom surfaces** works again", "On a screen for a child or a babysitter, a house", "On a phone, **Outside** and **2D** no longer", "In the dark **Sketch** theme a room", "In **Sketch** and **Watercolour** the furniture is still drawn together", "Sketch comes up faster", "The dots of the rooms no longer", "An open window has a sash", "The light in a tree goes away", "The hours of sun in each room, and a season", "In the theme **Sketch**, string lights", "**Back**, which is there when", "The large text on a wall tablet", "**Grid** under **Plan → Measure**", "The colour themes can be chosen on every screen", "A garden spotlight that stands beside a spruce", "The **Family SUV** in the catalogue", "**Adjust light** shows the same on every screen", "A fridge, a shower or a lamp from a house", "A door or a window that is selected in the drawing tool", "The texts have one name for one thing", "The kitchen of the show home has no gaps",
    "When the weather source is silent", "The lock of the front door is found", "Restoring an earlier point can always", "A bus route drawn on another", "When Home Assistant is busy for a moment", "Security overview says when a camera", "The power of the house is right", "The dark screen wakes with Tab", "The next departure is right",
    "**On without motion** no longer warns", "On a phone you pull the menu", "A choice in the menus of the 3D view",
    "On a phone the plot goes on", "A tree lit by a spotlight", "A sign with a value that changed", "A dark floor in a drawn room", "The picture of the house has the same size", "The picture of the house keeps its size", "The Swedish texts say sensor", "Dark tiles stay", "The joints between the panels of a garage", "The mark of a room where", "A wall that meets an outer wall", "A room, and another floor in a part of it, is closed", "The sheds with eaves",
    "A bath that heats", "The screensaver shows no stars", "The day for the bins", "A sensor on a freezer", "Lights no longer glare", "Every small lamp along a deck", "Changing between the plan", "A dark floor keeps", "A warm lamp on an outside wall",
    "The house keeps its shape", "The neighbourhood is whole", "A drawn home with two floors", "Shadows on the walls", "In English a number", "The sheet of a room stays", "The Security overview shows", "Lists are sorted", "A room that found its area",
    "The plan of a home without pictures", "A phone shows the picture", "What is round the picture", "The example homes have no snow", "The box for drawing files", "Rugs lie on the floor", "Home: a door that is locked", "What is beside the picture",
    "Signs in the 3D view no longer", "On a phone the row of layers", "A failed save says so", "Rooms on the second floor", "On a phone the panel folds", "Light under kitchen units", "The evening pictures look", "Pinch to zoom works",
    "South of the equator", "Temperature, wind and limits", "The house is no longer grey", "On a phone the picture stops", "The weather in the quick card", "On a phone the search", "A long line wraps", "When the thermometer you chose", "A lamp that is drawn but",
  ],
  "it follows by itself: nothing to choose": ["**Every linked thing has the same kind of card**", "**You are asked before a freezer, a fridge or a router", "**A person called Gaston is shown at home**", "**A door between two rooms is named after both of them**", "**Going back is the same everywhere in the 3D view**", "**More is found by its name in more languages**", "The flag in the screensaver follows"],
  "faster or lighter by itself: nothing to choose": ["**The page no longer stands still while the pictures", "**The quick card holds less in memory when you zoom.**", "**The 3D view takes a finger sooner", 
    "The first view after an installation", "**Large homes** with a lot of furniture", "The card does less than half the work", "A thing is saved in about half", "Lighter for the tablet", "Broad-leaved trees", "Power, light level and signal", "About a third fewer", "While the house loads", "It has less than half", "The house is no longer loaded",
    "The house model and other large files", "The 3D card reads 76 kB", "**Home fetches less on a phone**",
  ],
  "seen in the picture by itself: nothing to choose or find": ["In the dark you see which rooms are lit", "A thermostat that is off", "Dates and clock times follow",
    "An example home is told in your units",
    "A sliding door in a drawn home", "Plants are drawn in the month", "Quick card: lit rooms show", "Snow clings", "With a room chosen", "A Zigbee device looks", "Lamps in a model or a drawing", "The rings around plants", "The light on a deck", "Snow on 26 more",
    "The picture of a room is larger", "Snow on sheds", "On a phone the house comes right",
  ],
  "the box or the tool says it where it is needed": ["Whoever may not change", "The box over the example home", "The drawing tool on a phone", "The example homes show what can be connected"],
  "only more to choose from in the catalogue, which has a search": ["**An electric crossover in the catalogue**", "18 more things", "42 everyday things"],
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

/* Every feature has a guide. Its name in FEATURES.md leads to the heading, and these words stand under that heading. Is this red for a feature you have made? Say in a guide how to
 * use it, let its name in FEATURES.md lead there, and add the words here. */
const SAID = {
  everythingOk: "in plain words what needs you", atHome: "who is home, and whether the car is", find: "| **Search** |", ga: "**Walk around**", bus: "**Draw the bus route**", robots: "**Ride along**", pets: "**Pets**",
  show: "**Devices**", places: "shortcuts to your rooms", idle: "**Idle and doorbell**", "event-view": "**Settings → Your home → When something happens**", vilavrid: "**Rotate the house when idle**", isOpen: "**Layers → Open**", goodnight: "**Good night** button", barnvakt: "**Babysitter**",
  time: "**Time travel**", pattern: "**Make automation**", "point-automation": "**Automation → Choose a sensor and a light**", weather: "**Weather**", climate: "**Indoor climate**", energy: "how much the house uses", cameras: "Cameras are found by themselves", plants: "**Plants – names and info**",
  plotBoundary: "**Plot boundary**", lawn: "**Layers → Mowing border**", watering: "**Layers → Watering zones**", zigbee: "**Layers → Zigbee devices**", rorligt: "Curtain, blind", relocateLamps: "**Move**", network: "**Wi-Fi network**", "lamp-trail": "**Layers → What turned on the light**", "motion-trail": "**Layers → The way through the house**", "air-trails": "**Layers → Warmth and air**", "music-trails": "**Layers → Music between the rooms**", "bath-steam": "**Layers → Steam in the bathroom**", aircraft: "**Layers → Aircraft**", sensors: "**Shopping list**",
  planera: "**Design → Rethink**", items: "**Add object**", designer: "drawing tool", export: "**File and export**", sun: "**Real sun**", season: "**Season**", tips: "**How to control the view**", roomName: "**Room names**",
  visanar: "**Show only when**", compass: "The compass", throughWall: "**See through walls**", surroundings: "**The neighbourhood → Fetch the neighbourhood**", tree: "trees and bushes", photo: "**Photo mode**",
  surfaces: "**Design → Custom surfaces**", bildlage: "**Show as images**", prestanda: "**Performance meter**",
};
/** What stands under a heading, to the next one that is as large or larger. null: there is no such heading. */
function under(s, hash) {
  let size = 0; const out = [];
  for (const l of plain(s).split("\n")) { const h = l.match(/^(#{1,6}) (.+)$/); if (h && size && h[1].length <= size) break; if (h && !size && anchor(h[2]) === hash) size = h[1].length; if (size) out.push(l); }
  return size ? out.join("\n") : null;
}
/** The features without a guide, in words that say what to do. */
function noGuide(features, list) {
  return features.flatMap(({ id, nameLabel }) => {
    const row = list.split("\n").find((l) => l.endsWith(`| \`${id}\` |`)), to = row?.match(/^\| \[([^\]]+)\]\(([^)#]+)#([^)]+)\) \|/), say = (what) => [`${id} (${nameLabel}): ${what}`];
    if (!to) return say("has no guide. Say in a guide how to use it, and let its name in FEATURES.md lead to the heading");
    if (to[1].replace(/ \(admin\)$/, "") !== nameLabel) return say(`is called "${to[1]}" in FEATURES.md`);
    const part = text.has(new URL(to[2], ROOT).href) ? under(text.get(new URL(to[2], ROOT).href), to[3]) : null;
    if (part == null) return say(`${to[2]}#${to[3]} is no heading in a guide`);
    return !SAID[id] ? say("write in SAID which words in the guide are about it") : part.includes(SAID[id]) ? [] : say(`${to[2]}, under #${to[3]}, no longer says ${SAID[id]}`);
  });
}

test("every feature is described in a guide", async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  const { FEATURES, LAYER_TEXT, BASE_VIEW } = await import(new URL("functions.js", WWW)), list = text.get(new URL("FEATURES.md", ROOT).href);
  assert.deepEqual(noGuide(FEATURES, list), []);
  assert.deepEqual(Object.keys(SAID).filter((id) => !FEATURES.some((f) => f.id === id)), [], "no such feature any more");
  // The column Where says the way to it, and Design and Explore are looked for in the test of the menus.
  const layers = [...Object.values(LAYER_TEXT).map((x) => x[0]), ...BASE_VIEW.map((x) => x.nameLabel)];
  assert.deepEqual([...list.matchAll(/ \| Layers → ([^|]+?) \| /g)].map((m) => m[1]).filter((x) => !layers.includes(x)), []);
  // A made-up feature is found, in all the ways it can be without a guide.
  const kite = { id: "kite", nameLabel: "Fly a kite" }, row = (name) => `| ${name} | It flies. | Layers | light | on | on | on | \`kite\` |`;
  assert.match(noGuide([kite], list).join(), /^kite \(Fly a kite\): has no guide/);
  assert.match(noGuide([kite], row("Fly a kite")).join(), /has no guide/, "a row in the list is no guide");
  assert.match(noGuide([kite], row("[Fly a kite](docs/PLOT.md#fly-a-kite)")).join(), /is no heading in a guide/);
  assert.match(noGuide([kite], row("[Fly a kite](docs/PLOT.md#a-deck)")).join(), /write in SAID/);
  assert.match(noGuide([{ id: "ga", nameLabel: "Walk around" }], "| [Walk around](docs/PLOT.md#a-deck) | x | x | x | x | x | x | `ga` |").join(), /no longer says \*\*Walk around\*\*/);
});

test("everything new is in a guide, or there is a reason why not", async () => {
  const lines = news(await readFile(new URL("CHANGELOG.md", ROOT), "utf8")); assert.ok(lines.length > 170, `${lines.length} lines`);
  assert.deepEqual(gaps(lines), []);
  const missing = rows.filter((r) => r.guide && !text.get(new URL(r.guide, ROOT).href)?.includes(r.word)); assert.deepEqual(missing.map((r) => `${r.guide} no longer says ${r.word} (${r.start})`), []);
  assert.match(gaps([...lines, { version: "9.9.9", line: "The house can fly." }]).join(), /^9\.9\.9 "The house can fly\.": no guide says it/, "a new line without a guide is found");
});

/* The buttons in the steps. A bold word under these headings is a text on the screen, and has to be a whole text of its own in one of the files that draw that part. "" is what
 * stands above the first heading. Red after you have given a button a new name? Write the new name in the guide. A new heading with steps? Say here which files draw it.
 * Not a button, and not looked for: a bold word that ends with a colon, a full stop or a question mark. */
const HOUSE = ["mode-bar.js", "planning-sheet.js", "drawer.js"], ELSEWHERE = ["Settings → System → General", "Energy dashboard", "Settings → Devices & services → Windowlit → Configure", "Entities"];   // Home Assistant's own
const STEPS = {
  "docs/WALLS-AND-ROOF.md": {
    "": HOUSE, "Glass walls": ["drawer-doors.js"], "How a door looks": ["drawer-doors.js", "drawer-openings.js"], "Facade": ["drawer-materials.js", "planbuild-materials.js", "drawer-edges.js", "drawer.js", "measure-guide.js"],
    "The wall towards a room": ["drawer-materials.js", "drawer-surfaces.js", "mode-bar.js", "planning-sheet.js"], "Floors": ["drawer-surfaces.js", "planbuild-materials.js"], "Roof": ["drawer.js", "drawer-roof.js", "drawer-edges.js", "../windowlit-card.js"],
  },
  "docs/PLOT.md": {
    "": [...HOUSE, "drawer-outdoor.js", "draw3d.js"], "What you can draw": ["drawer-outdoor.js", "layers.js", "../functions.js", "drawer-heights.js", "drawer-green.js", "drawer-edges.js", "drawer-borders.js", "drawer-path.js"], "How high the house stands": ["drawer.js", "drawer-body.js"], "Where the snow is cleared": ["drawer-outdoor.js", "weather-layer.js", "../../../strings.json"],
    "Watering zones": ["layers.js", "../functions.js", "watering.js", "drawer-outdoor.js"],
    "Change what is drawn": ["drawer-plot.js", "drawer-path.js", "drawer-heights.js", "drawer-outdoor.js", "drawer.js", "drawer-under.js"], "A deck": ["drawer-outdoor.js", "drawer-plot.js", "mode-bar.js", "planning-sheet.js"], "A kerb": ["drawer-outdoor.js", "drawer-green.js", "drawer-edges.js"], "A tree of your own": ["drawer-outdoor.js", "drawer-green.js"],
    "The houses around you": ["drawer-outdoor.js", "layers.js", "../functions.js"], "Outdoor lights": ["drawer-outdoor.js", "lamp-follow.js", "lamp-items.js", "lamp-models.js", "planning-sheet.js", "string-lights.js", "string-shape.js", "panel.js"],
  },
  "docs/FURNISH.md": {
    "": [], "Add something": ["mode-bar.js", "planning-sheet.js", "furnish-module.js", "furnish-catalogue.js", "catalog.json"], "Move, copy or remove it": ["mode-bar.js", "planning-sheet.js", "furnish-module.js", "move-mode.js"],
    "At the height you choose": ["wall-items.js", "furnish-module.js"], "Room to move": ["mode-bar.js", "planning-sheet.js", "drawer-clearance.js"], "Several spotlights at once": ["mode-bar.js", "../windowlit-card.js", "spot-group.js", "catalog.json"], "A strip of light along an edge": ["indoor-edges.js", "string-lights.js", "lamp-corner.js", "mode-bar.js", "planning-sheet.js", "lamps3d.js", "../windowlit-card.js"], "Only a part of the year": ["item-season.js"], "Two places": ["two-places-form.js"], "Connect it to a device": ["lamp-items.js", "rule-fields.js", "furnish-module.js"], "Try before you buy": ["mode-bar.js", "planning-sheet.js", "planning.js"], "Use a model of your own": ["furnish-module.js"],
    "Indoor plants": ["lamp-items.js", "indoor-plant.js"],
    "Tips": ["mode-bar.js", "planning-sheet.js", "restore.js"],
  },
  "docs/3D-VIEW.md": {
    "The sun on a day": ["mode-bar.js", "mode-sheet.js", "sun.js", "sun-day.js"], "The robot vacuum and the mower": ["mode-bar.js", "robots.js", "ride-along.js", "layers.js", "../functions.js"],
    "The bus on the street": ["mode-bar.js", "bus.js", "bus-draw.js"],
  },
  "docs/SECURITY.md": { "Cameras": ["mode-bar.js", "cameras.js", "planning-sheet.js", "sensors.js", "camera-live.js", "camera-picture.js"], "When something happens": ["event-choice.js", "settings.js", "../functions.js"], "Where a sensor is missing": ["mode-bar.js", "planning-sheet.js", "sensors.js"] },
  "NETWORK.md": {
    "The Wi-Fi map": ["mode-bar.js", "planning-sheet.js", "network.js", "../windowlit-card.js"], "Find one device": ["network-show.js", "network.js"],
    "The Zigbee map": ["mode-bar.js", "planning-sheet.js", "network.js", "layers.js", "../functions.js", "../windowlit-card.js"],
  },
  "docs/CLIMATE-AND-ENERGY.md": { "The heat balance": ["mode-bar.js", "climate.js", "heat.js"], "Electricity, water and gas": ["mode-bar.js", "energy.js", "dashboard-energy.js", "dashboard-more.js", "energy-cost-view.js", "ui/price-bars.js", "settings.js", "sign-choice.js"], "The electric car": ["cheap-machines.js", "mode-bar.js", "planning-sheet.js", "catalog.json", "lamp-items.js", "energy.js", "dashboard-energy.js", "energy-cost-view.js", "dashboard-more.js"] },
  "DASHBOARD.md": { "Only function": ["quick-model.js", "quick-editor.js", "dashboard-editor.js"], "The 3D card": ["editor.js", "settings.js", "layers.js"], "Settings of the whole dashboard": ["dashboard-editor.js", "dashboard-own.js", "home-layout.js", "dashboard-full.js", "dashboard-more.js"] },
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
    "": { "Design": 2, "Draw the house": 2, "Selected": 2, "3D side by side": 2, "Save the drawing": 2, "Roof": 3 },
    "How a door looks": { "On the left": 2, "On the right": 2, "None": 5, "Standard": 3, "Own colour": 2, "Casing": 2 },
    "Facade": { "Measuring guide": 2 },
    "The wall towards a room": { "Design": 2 },
    "Floors": { "Colour of the floor": 2, "The usual colour": 2 },
    "Roof": { "Roof": 2, "Outside": 2 },
  },
  "docs/PLOT.md": {
    "": { "Design": 2, "Draw the house": 2, "The plot": 3 },
    "What you can draw": { "Plot boundary": 3, "Flowerbed": 3 },
    "A deck": { "Colour": 2, "Design": 2 },
    "The houses around you": { "The neighbourhood": 3 },
  },
  "docs/FURNISH.md": {
    "Add something": { "Design": 2, "Add": 3, "Search objects": 2, "Add object": 2 },
    "Move, copy or remove it": { "Design": 2, "Add": 3, "Cancel": 4, "Copy": 3, "Remove": 3, "Save": 2, "Edit objects": 2, "Move": 2, "Rings in": 1, "Replace …": 4, "Hide": 2 },
    "Connect it to a device": { "Remove the link": 2 },
    "At the height you choose": { "Height above the floor (cm)": 2, "Height above the ground (cm)": 2, "Height above the deck (cm)": 2 },
    "Try before you buy": { "Design": 2, "Measure": 2 },
    "Use a model of your own": { "Custom 3D model (.glb) …": 2 },
    "Tips": { "Design": 2 },
  },
  "docs/3D-VIEW.md": {
    "The sun on a day": { "Explore": 2, "Play the day": 2 },
  },
  "docs/SECURITY.md": {
    "Cameras": { "Live": 2, "Design": 2, "Camera coverage": 2 },
    "Where a sensor is missing": { "Design": 2, "Camera coverage": 2, "Motion coverage": 2 },
  },
  "NETWORK.md": {
    "The Wi-Fi map": { "Design": 2, "Network": 2, "Wi-Fi network": 2, "Move nodes": 2, "Coverage": 2 },
    "The Zigbee map": { "Design": 3, "Network": 2, "Zigbee network": 2, "Layers": 3, "Zigbee devices": 3 },
  },
  "docs/CLIMATE-AND-ENERGY.md": {
    "The heat balance": { "Save": 2 },
    "Electricity, water and gas": { "More": 3, "Electricity": 3, "Settings": 5, "Today": 6 },
    "The electric car": { "Design": 2, "Electricity": 3, "kWh": 3, "Save": 2 },
  },
  "DASHBOARD.md": {
    "The 3D card": { "Start view": 2, "Colours of this card": 2, "Motion and transitions": 2, "Weather": 2, "Bus departures": 2, "Settings": 5 },
    "Settings of the whole dashboard": { "Calendars": 2, "Light scenes": 2, "More": 2 },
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

test("the ways through the menus are there: Design, Explore and what stands in them", async () => {
  const names = async (f, from) => { const s = await readFile(new URL("fn/" + f, WWW), "utf8"); return [...s.slice(s.indexOf(from)).matchAll(/\{ id: "\w+", ik: "[^"]+", g: "[^"]+", nameLabel: "([^"]+)"/g)].map((m) => m[1]); };
  for (const [href, s] of text) if (!href.endsWith("CHANGELOG.md")) assert.doesNotMatch(plain(s), /\bPlan → /, href);
  const menus = { Design: await names("planning-sheet.js", "const TABS"), Explore: await names("mode-sheet.js", "const U_TABS") }, bad = []; let n = 0;
  assert.ok(menus.Design.length > 8 && menus.Explore.length > 5);
  for (const [href, s] of text) for (const [, way] of href.endsWith("CHANGELOG.md") ? [] : plain(s).matchAll(/(?:\*\*|\| )((?:Design|Explore) → [^*|,\n]+?)(?=\*\*| \||, )/g)) {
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
