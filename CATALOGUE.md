# Add furniture to the catalogue

The catalogue is what you choose from under **Add object**. If something is missing in it, you can draw it and share it with everyone. A model is a few lines of code that draw a shape from a size, so one sofa can be both a two-seater and a four-seater.

## Before you draw

Search the catalogue first. If there is already a model that only has the wrong size or colour, no new model is needed: width, depth, height and two colours can be changed when it is placed.

A new model is needed when the shape is different, such as a corner sofa instead of a straight one.

- Draw it yourself, from measurements or your own photo. Everything in the catalogue is shared under the [MIT licence](LICENSE), so do not copy a 3D file that somebody else has made.
- Use a plain name, not a brand: *Cube shelf with boxes*.

## Step by step: a model with a source

You need a current version of [Node.js](https://nodejs.org) and a copy of this repository. The example is a bunk bed with the id `bunkBed`.

1. **Find the measurements.** Open a page or a data sheet that says width, depth and height, or measure the real thing. Copy the address. It must start with `https://`.
2. **Choose the size.** Write the three numbers in centimetres as `m`, within 5 % of what the page says. If the page gives inches, multiply by 2.54.
3. **Add the row** to `catalog.json`: copy the row of something similar, give it an id of its own and change the rest. Choose the shelf where most people would look. Write the address in `source`:

   ```json
   "m": [208, 98, 160],
   "source": ["https://example.com/bunk-bed-data-sheet.pdf"],
   ```

4. **Draw it** in the part of its group, here `home-templates-beds.js`, and add the id to the list of that part in `home-templates-parts.js`.
5. **Copy the row** to the part: `node tests/check-catalogue.mjs --write`
6. **Check it**: `node tests/check-catalogue.mjs bunkBed`. It says what is wrong and what to do, or `fine`. Correct one thing at a time and run it again.
7. **Check everything** with the commands under "Check it" below, and send a pull request.

To help without drawing, give a source to something that has none. `node tests/check-catalogue.mjs --sources` lists them. Do steps 1, 2, 5, 6 and 7.

## Three places to change

All paths start at `custom_components/windowlit/www/windowlit/fn/`.

1. **`catalog.json`**: one row under `types`, with an id of its own.
2. **`home-templates-<part>.js`**: the drawing, with the same id. The part has the same name as the group in the row: a model in the group Kitchen is drawn in `home-templates-kitchen.js`. The groups Furniture, Other and Outdoor are divided further, see below.
3. **`home-templates-parts.js`**: the id in the list of that part. Without it, the model is not drawn for people who only look at the home.

Then run this, which copies what the part needs from the row:

```
node tests/check-catalogue.mjs --write
```

## Why there are parts

An old tablet on the wall should not fetch a whole catalogue to show one cabinet. The card looks at what a home has and fetches only the parts with those models. The names, search words and sources in `catalog.json` are fetched when somebody opens the catalogue.

- `home-templates.js` gathers the drawings of all parts, for tools and tests. You change it only for a new part.
- `home-templates-base.js` has the drawing tools. A function that only one part uses stays in that part.
- The things in the groups Furniture, Other and Outdoor seldom all stand in the same home. These groups, and some everyday things from other groups, therefore have parts with names of their own:

  | Part | Group | What is in it |
  |---|---|---|
  | `furniture` | Furniture | tables, chairs, the kotatsu and the dressing table |
  | `beds` | Furniture | beds, bunk beds, headboard and bedside tables |
  | `seating` | Furniture | sofas, armchairs, footstools, pouffes, bean bag and the shaggy rug |
  | `storage` | Furniture | wardrobes, cabinets, shelves and what stands in a hall |
  | `office` | Furniture | desks, office chairs and drawer units |
  | `kids` | Furniture | cot, junior bed, high chair, play kitchen and toy storage |
  | `power` | Other | switches, sockets, smart plug, electrical panel, sensors, meters, clocks, exit sign, wall tablets, power strip, air quality monitor and other small technical things |
  | `sockets` | Other | the wall sockets of other countries, and the network socket |
  | `smart` | Other | smoke alarm, cameras, doorbell, lock, alarm panel, router, smart home hub, siren, door sensor, motion sensors, server, robot vacuum, irrigation controller and backup power |
  | `media` | Other | speakers, soundbar, record player, projector and its screen, streaming box, smart display and remote control |
  | `hobby` | Other | pets, terrarium, hamster cage, printers, sewing and the workshop |
  | `worktop` | Kitchen | kettle, toaster, air fryer, stand mixer, espresso machine, rice cooker, blender, ice maker, water cooler, teapot, bread bin, knife block, dish rack and recycling bins, and three larger things: the double wall oven, the tall housing for oven and microwave and the base cabinet with handles at the top |
  | `rooms` | Furniture | rocking chair, floor mirror, umbrella stand, suitcase, safe, longcase clock, bar cabinet, bar cart, writing bureau, folding screen, pedestal, magazine rack and key cabinet, and the wall bed, folded up and folded down |
  | `play` | Other | billiard and table tennis tables, guitar, rocking horse, doll's house, tepee, playpen, baby gym and keyboard |
  | `games` | Other | dartboard, football table, pinball and arcade machine, jukebox, chess, grand piano, drums, music stand and microphone |
  | `aids` | Other | wheelchair, rollator, ramp, stair lift, hospital bed, patient lift, home elevator, shower stool and grab rail |
  | `air` | Heating | what cleans, dries, moistens or moves the air: fans, air purifier, air conditioners, furnace and ventilation unit, and the heaters for one room |
  | `christmas` | Lighting | advent candlestick, advent star and Christmas tree, and from Outdoor the snowman and the maypole |
  | `other` | Other | doors, trim, wall panels, sauna and the rest of a house |
  | `vehicles` | Outdoor | the other cars and carport. A car is one line of measurements: see `car` at the top of the file |
  | `cycles` | Outdoor | bicycles, cargo bike, scooters, motorcycles, snowmobile, pram and bike rack |
  | `leisure` | Outdoor | caravan, motorhome, boat, trailer, roof box, quad bike and snow blower |
  | `parcels` | Outdoor | parcels and mailboxes |
  | `gardening` | Outdoor | gates, mower, wheelbarrow, pressure washer, sprinkler, fire, water, outdoor shower, hanging chair and ladder |
  | `tools` | Outdoor | log splitter, chainsaw, scaffold, moving boxes, hand pump, watering can, polytunnel, and for the garage a compressor, vise, trolley jack, gas bottle and racks for tyres and skis |
  | `terrace` | Outdoor | party tent, swing seat with a canopy, statue and garden gnome |
  | `animals` | Outdoor | homes, food and water for birds, dogs, hens, rabbits, bees and insects, a dog crate and a pet feeder |
  | `playground` | Outdoor | climbing frame, seesaw, basketball hoop and football goal |
  | `shore` | Outdoor | kayak, canoe, jetty, surfboard, personal watercraft, pool ladder, pool cleaner and pool pump |
  | `mast` | Outdoor | satellite dish, TV aerial, and for a home a wind turbine, a solar water heater and a portable generator |
  | `outdoor` | Outdoor | garden furniture, hammock, parasol and grills |
  | `energy` | Outdoor | car charger, solar panels, heat pump and meter cabinet |
  | `facade` | Outdoor | what is fixed to the house: awnings, porch, patio roof, cladding, chimney, roof hatch, gutter, downpipe, window shutter, roller shutter and garage door opener |
  | `sheds` | Outdoor | shed, playhouse, wood store, greenhouse and barrel sauna |
  | `grounds` | Outdoor | what stands about in the garden: planters, trellis, bin, flagpole, rotary dryer, slide, hose reel, water tank and retaining wall |
  | `suv` | Outdoor | the family SUV, which has a large drawing of its own |

  Choose the part by asking what else such a home has. When a part grows past 25 kB, divide it the same way: a new file, its list in `home-templates-parts.js`, and a line in `home-templates.js`.
- `home-templates-lane.js` has the drawing tool for things on wheels, which `cycles`, `leisure` and `shore` share.
- `garden`, `mixed`, `simple` and `yard` are parts for older models. New models go in the part of their group.
- Plants have two parts. A plant in a pot is drawn in `potted-plants.js` and its id goes in the part `potted`. Everything that grows outdoors is drawn in `garden-plants.js` and goes in the part `plants`. A home with one plant in the window then does not fetch the trees.
- The rows at the end of each part are copies. Change `catalog.json` and run the command again.

## The row in catalogue.json

```json
"loftBed": {
 "nameLabel": "Loft bed with desk",
 "group": "Furniture",
 "shelf": "beds",
 "m": [208, 98, 185],
 "f": ["#f2f0ea", "#c9a77c"],
 "modeKey": "floor",
 "template": "loftBed",
 "pal": { "linen": "#f4f3ef", "pillow": "#ffffff", "cover": "#8fb3b0" },
 "search": ["loftsäng", "barnsäng", "high sleeper", "kids bed"]
}
```

| Field | Needed | What it is |
|---|---|---|
| the id | yes | camelCase in English, at most 40 characters. Never change it later: saved homes point to it. |
| `nameLabel` | yes | The name people see, in English, 2 to 60 characters |
| `group` | yes | Furniture, Kitchen, Bathroom, Laundry, Heating, Textiles, Lighting, Other, Fitness or Outdoor. It decides which part the drawing is in and how the thing behaves, not where people find it. |
| `shelf` | yes | Where people find it under **Add object**: one of the ids under `shelves`, see below |
| `m` | yes | Width, depth and height in centimetres when it is added |
| `f` | yes | The two colours people can change, `#rrggbb` in small letters. The drawing calls them `a` and `b`. |
| `modeKey` | yes | Where it lands: `floor`, `surface` (on a table or worktop), `roof` (hangs from the ceiling) or `height` |
| `template` | yes | The name of the drawing in the part |
| `pal` | no | Fixed colours that the drawing uses by name, at most 12 |
| `search` | yes for new models | Other words for the same thing, in small letters, in Swedish and English. Leave out the name itself. |
| `source` | no, but please | Where the shape and the measurements come from, see below |
| `noSource` | for plants and fitted things | `"plant"` or `"fitted"`: why there is no source, see below |
| `mount` | for wall and roof things | `"wall"` for what hangs on a wall, `"ceiling"` for what sits under a ceiling, `"roof"` for what sits on the outer roof. Others can leave it out. |
| `up` | with `"mount": "wall"` | How many centimetres above the floor it starts when it is added, see below |
| `edge` | with `"mount": "wall"` | `"deck"` for a lamp made for the edge of a deck: dragged near an edge it goes into the boards there, turned outwards |
| `linking` | no | The kind of entity it can show, such as `light` or `cover`, or a list with the usual one first: `["lock", "binary_sensor"]`. What it shows is in `fn/item-state.js` |
| `upDrawn` | with `"modeKey": "roof"` | `0` for what hangs from the ceiling, see below |
| `carries` | for what has a roof | `"roof"` for a carport, a patio roof or a shed: solar panels and other things for a roof can lie on it. Its sides are even: a strip or a seam is at most 3 cm high. |
| `place`, `seasons` | for what gets snow | See "What gets snow" below. Others can leave them out. |
| `form`, `pfx`, `turn` | no | Used by older models. New models do not need them. |

### Where people find it

Under **Add object** the catalogue is closed groups, and in them shelves with at most 25 things. The shelves are under `shelves` in `catalog.json`:

```json
"beds": {
 "name": "Beds and bedside tables",
 "heading": "Furniture",
 "search": ["möbler", "furniture", "sovrum", "bedroom"]
}
```

- `name` is what people see on the shelf, `heading` is the group it lies in, and `search` has more words that find everything on the shelf.
- Choose the shelf where most people would look. `other` is only for what belongs nowhere else.
- If a shelf gets more than 25 things, divide it: add a new row under `shelves` and change `shelf` on the things that move. Homes that are already saved do not change, because they do not store the shelf.
- Do not change `group` to move something in the list. It also decides which file is fetched and what the thing can do.

The search understands endings, compound words, letters without dots and one wrong letter. Words in `search` are therefore only needed for other names: *frysskåp* for a freezer, not *frysen* or *frysar*. If people miss something, add what they wrote to the list in `tests/catalogue-search.test.mjs` and run it.

### Where it comes from

`source` is a list with one to four of these:

| Value | Means |
|---|---|
| `"photo"` | Drawn from your own photo |
| `"measurements"` | You have measured the real thing |
| `"own drawing"` | An older model that was drawn here from our own photo. New models use `"photo"`. |
| `"https://…"` | A page or data sheet with the measurements |

```json
"source": ["photo", "https://example.com/bunk-bed-data-sheet.pdf"]
```

Some things have no measurements to look up. Write why, instead of `source`:

| `noSource` | Means |
|---|---|
| `"plant"` | It grows |
| `"fitted"` | It is made to fit the house, the garden or a window, such as stairs, trim, a window sill, a curtain or paving |

What can be bought in a shop is neither of them. Leave both fields out if you do not know: then the model is on the list of what still needs a source. A missing source is better than a guess. The photo itself is not added, and the link is not shown in the card.

A link is for the measurements, not for the shape. Open the page first, and keep `m` within 5 % of what it says. If you change `m` on a model that is already in the catalogue, only new things get the new size: a thing in a home has its own size saved with it.

### What hangs on a wall

A picture, a wall cabinet, a socket or a car charger has `"modeKey": "floor"`, `"mount": "wall"` and `up`: how many centimetres above the floor its lowest point starts.

```json
"modeKey": "floor",
"mount": "wall",
"up": 120,
```

- **Draw it from 0**, as if it stood on the floor. `up` is added when it is placed. A drawing that starts higher would be raised twice.
- **Choose the height people use at home**: a picture 120, a wall cabinet 140, a socket 20. Indoors, `up` and the height together are at most 240, so that it fits under a normal ceiling.
- `up` is only where it starts. People change the height when they place it, and what is already in a home stays where it is.
- `mirror` and `towelRail` are older and have the height in the drawing. `upDrawn` says so. New models never need it.
- What reaches the floor does not hang, even if it is fixed to the wall: a radiator with feet, a door, a panel from floor to ceiling.

### What hangs from the ceiling

Gym rings, a smoke alarm or a cooker hood have `"modeKey": "roof"`, `"mount": "ceiling"` and `"upDrawn": 0`. **Draw them from 0**, as if they stood on the floor: they are lifted to the ceiling of the room when they are placed. Some older models have no `upDrawn` and draw themselves down from the height of the ceiling, the fifth argument of the drawing.

### What sits on the outer roof

Solar panels, a hatch, a pipe or a chimney has `"modeKey": "floor"` and `"mount": "roof"`. It lands on the roof under the pointer and is put away with the roof. Without a roof it stands on the ground.

- **What stands upright** and is narrow, such as a chimney, needs nothing more. Its lowest corner is on the roof and the rest goes into it, so draw it a little longer than what is seen. What is wide at the top, such as an aerial, sinks too deep on a steep roof: put it on the wall instead.
- **What lies on the slope** is drawn with the slope in its size: the low side is the front, and depth and height give the angle. It also needs a line under `LEANS` in `fn/roof-items.js`, with the height for an angle. At the lowest height it lies flat.

## The drawing

```js
sideTable: model((f, b, d, h) => {
  f.rings("a", [[b / 2, d / 2, b / 2, d / 2, h - 0.03], [b / 2, d / 2, b / 2, d / 2, h]], 24);
  f.box("b", b / 2 - 0.03, b / 2 + 0.03, d / 2 - 0.03, d / 2 + 0.03, 0, h - 0.03);
}),
```

`b`, `d` and `h` are the width, depth and height in **metres**. Stand in front of the furniture: `u` goes from the left edge to the right, `w` from the front and inwards, and `y` from the floor and up. The first argument is always the colour: `a`, `b`, `glass` or a name in `pal`.

| Tool | Draws |
|---|---|
| `f.box(colour, u1, u2, w1, w2, y1, y2)` | a box |
| `f.board(colour, a, b, w1, w2, y1, y2)` | a box whose ends may be cut askew: `a(w)` and `b(w)` give the left and the right end at the distance `w` inwards |
| `f.soft(…same…, radius)` | a box with bevelled edges, for cushions |
| `f.plump(…same…, radius)` | a box with round edges, for what is upholstered or moulded |
| `f.rings(colour, [[u, w, radiusU, radiusW, y], …], corners)` | something round or oval that stands up |
| `f.pipe(colour, [[u, w, y], …], radius, corners)` | a pipe through points |
| `f.loft(colour, [outline, outline])` | a solid between two outlines |
| `f.sheet(colour, [[[u, w, y], …], …])` | flat faces |

`const R = ref(f, b, d, h, W, D, H)` gives the same tools in the centimetres of one size, stretched to the size that is asked for: `R.B` is a box, and `R.ring`, `R.soft`, `R.pipe`, `R.loft` and `R.sheet` are as above. `R.drum(colour, u, w1, w2, y, radius, corners)` is a round disc that faces the front, and `R.roll(colour, u1, u2, w, y, radius, corners)` a wheel that rolls forwards.

### What opens or lights up

A door, a hatch or a lamp that can follow a sensor is a part of its own:

```js
f.part("left", () => { f.box("a", 0, b, 0, 0.018, 0.1, h); f.knob("metal", b - 0.05, h * 0.5); });
f.part("led", () => f.box("led", u, u + 0.02, 0, 0.004, y, y + 0.01));
```

The first word is the side the hinge is on, seen from the front: `left`, `right` or `down`. `back` is a lid that opens upwards from its back edge, `slide` goes to the left along the front, `up` is a blind that is pulled up under its case, and `led` is a lamp. A thing opens one door, also when it has more, and the door has at most two colours that the rest of the thing uses too: each of them is one more thing to draw. The shape is the same as without `f.part`. The type also needs a line in `fn/item-state.js`, which says what a state means.

A gate is a door of this kind. Give it the depth, the height, the boards and the colours of the fence it belongs to: in 3D it then stands in line with the fence, edge to edge. See `gardenGate` and `fence`. A garage door is not in the catalogue, because it is a part of the wall: it is drawn in the drawing tool.

In a lamp, the colour `l` shines when the lamp is on, and `a` and `b` stay dark. Without `l`, `a` shines. Do not use a colour from `pal` in a lamp: it would shine too. The Christmas tree has its lights in `l`, and its branches and baubles in `a` and `b`.

### What gets snow

A roof turns white when there is snow outside. There are three ways:

- **A roof you cannot see through**, such as on a shed, a barrel sauna or a motorhome: put its colour in `pal` as `roof`, draw the roof with `"roof"` and write `"place": "outdoor"`. Nothing more is needed. Give what stands up through the snow, such as a hatch, another colour.
- **A roof or a lid with the colour of the rest**, such as a wood store or a parcel box: add the type to `SNOW_ABOVE` in `fn/kit.js`, with the colour and from which part of the height. Only the faces of that colour that lie open to the sky turn white, and the drawing stays as it is.
- **A glass roof** cannot turn white. Write `"seasons": true`. The drawing is then drawn again when the season changes, and gets the season as its last argument: draw a thin cover over the roof when `season.snow` is true. See `greenhouse`. Plants use the same way.

### What works

A washing machine, a radiator or a home battery shows what it is doing as a small sign above it. The drawing needs nothing for that. Give the type a line under `WORK` in `fn/item-state.js`, and `linking` with kinds of entity from `WORK_LINKS`. A state that is not known shows nothing.

- A speaker or a record player shows a note while its `media_player` plays. A projector shines from its lens instead: the lens is `f.part("led", …)`.
- A printer shows a sheet while it prints and a warning when it needs somebody. Do not connect it to a switch, because one tap would cut the power. A 3D printer also says how long the print has left, read in `fn/time-left.js`.
- A fan, a ventilation unit or a cooker hood shows a sign while it runs. With a `fan` that has speeds, a tap also says how fast: "On · 40 %".
- A thermostat on the wall shows a sign while it heats. It only follows a `climate`: a tap says how it is and never changes the heat.
- A meter or a sensor on the wall has no sign. A tap says its value with the unit. Write under `MEASURES` in `fn/item-state.js` which classes it measures: nothing else can be chosen, and a value in a unit of another kind is not shown.
- What measures the air says in words if it is good, could be better or is poor. The limits and where they come from are in `AIR_LIMITS`.
- A Brother printer has a sensor for what it prints, one for how it is and one for each fault. Connect any of them: all are read, and the words for the faults are in `FAULTS`.
- A sauna says how warm it is and when it is warm, from a `climate` or a thermometer. Never give a sauna, or anything else that heats, a `switch`.
- A mailbox shows a sign when a sensor says that there is post. A sensor on the hatch only says that the hatch is open.
- What only has something to say, such as a bed, a cat flap or a desk, is `show` under `WORK` and has its words in `SAYS`.
- What drives away, such as a car or a motorhome, is `car` under `KIND` and has `"linking": "device_tracker"`. It is only seen when it is home.

### What is on or off

A smoke alarm, a doorbell, a router, a siren, a door sensor, a motion sensor or a coffee maker has a small lamp, `f.part("led", …)`, in a colour of its own called `led` in `pal`. It shines when the sensor says so. The kinds are under `KIND` in `fn/item-state.js`.

- **Never let one tap change something that matters.** A tap in 3D turns a `switch` on or off at once. So a lock, an alarm, a heater, a smoke alarm or a router never has `switch` in `linking`. A lock has `lock` and an alarm has `alarm_control_panel`: a tap then only tells how it is. Somebody who has a heater on a smart plug can choose the power sensor of the plug.
- A camera has `"linking": "camera"`. The model does not change, but the symbol and the field of view of the camera start at its lens and turn with it, also when the camera itself turns. Give a new camera a line in `LENS` in `fn/camera-data.js` with the height of the lens, and one under `KIND`.
- A robot has `vacuum` or `lawn_mower` in `linking`. The card draws the robot where it is, and the thing in the home is put away meanwhile. A tap tells how it is and never starts it.

## One family instead of many copies

Let the size decide the number of parts, and keep the measurements of the parts close to real ones. `n = max(1, round(b / 0.5))` gives a cabinet one more door for every half metre, while a door that is simply stretched looks wrong.

When the shape itself differs, write one function with a choice and use it for several rows. `familySofa("corner")` and `familySofa("chaise")` share arms, cushions and legs, so they match in the same room. `mirrored` turns a model over, so that left and right are only drawn once.

## Check it

You need a current version of [Node.js](https://nodejs.org). Run this in the folder of the repository:

```
node tests/check-catalogue.mjs loftBed
node --test tests/extended-catalog.test.mjs tests/catalogue-search.test.mjs tests/coplanar-faces.test.mjs tests/catalogue-sizes.test.mjs
```

The first command says what is wrong with the row and the drawing, or gives the size and the number of triangles. Without a name it checks the whole catalogue and says nothing when everything is fine. It checks that:

- every field in the row is known and has the right form
- the shelf exists, and no shelf is empty or has more than 25 things
- the drawing fills the size in `m`, within 5 % or 4 cm
- it stands on the floor, or starts at 0 and has `up` if it hangs on a wall
- it has at most 1500 triangles, because old wall tablets draw them all. Keep small things on a worktop or a shelf to 400: a kitchen has many of them
- the id is in one part, and the part has the drawing and the same row as `catalog.json`
- no id, shelf or field is written twice in `catalog.json`
- `source` and `noSource` have the right form, and are not both there. Nobody checks that the link still works, or that the page says the same as `m`: do that yourself.

Also add the id to the list `drawn` in `tests/extended-catalog.test.mjs`. Then the model is tried in three sizes and with other colours.

Send the change as a pull request, with a picture of the real thing or a drawing with measurements if you can.
