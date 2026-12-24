# Add furniture to the catalogue

The catalogue is what you choose from under **Add object**. If something is missing in it, you can draw it and share it with everyone. A model is a few lines of code that draw a shape from a size, so one sofa can be both a two-seater and a four-seater.

## Before you draw

Search the catalogue first. If there is already a model that only has the wrong size or colour, no new model is needed: width, depth, height and two colours can be changed when it is placed.

A new model is needed when the shape is different, such as a corner sofa instead of a straight one.

- Draw it yourself, from measurements or your own photo. Everything in the catalogue is shared under the [MIT licence](LICENSE), so do not copy a 3D file that somebody else has made.
- Use a plain name, not a brand: *Cube shelf with boxes*.

## Three places to change

All paths start at `custom_components/windowlit/www/windowlit/fn/`.

1. **`catalog.json`**: one row under `types`, with an id of its own.
2. **`home-templates-<part>.js`**: the drawing, with the same id. The part has the same name as the group in the row: a model in the group Kitchen is drawn in `home-templates-kitchen.js`. The groups Other and Outdoor are divided further, see below.
3. **`home-templates-parts.js`**: the id in the list of that part. Without it, the model is not drawn for people who only look at the home.

Then run this, which copies what the part needs from the row:

```
node tests/check-catalogue.mjs --write
```

## Why there are parts

An old tablet on the wall should not fetch a whole catalogue to show one cabinet. The card looks at what a home has and fetches only the parts with those models. The names, search words and sources in `catalog.json` are fetched when somebody opens the catalogue.

- `home-templates.js` gathers the drawings of all parts, for tools and tests. You change it only for a new part.
- `home-templates-base.js` has the drawing tools. A function that only one part uses stays in that part.
- The groups Other and Outdoor, and everyday things from other groups, seldom stand in the same home, so they have parts with names of their own:

  | Part | Group | What is in it |
  |---|---|---|
  | `power` | Other | switches, sockets, sensors, meters, wall tablets and other small technical things |
  | `smart` | Other | smoke alarm, cameras, doorbell, lock, alarm panel, router, server and robot vacuum |
  | `media` | Other | speakers, soundbar, record player, projector and its screen |
  | `hobby` | Other | pets, printers, sewing and the workshop |
  | `worktop` | Kitchen | kettle, toaster, air fryer, stand mixer, dish rack and recycling bins |
  | `rooms` | Furniture | rocking chair, floor mirror, umbrella stand, suitcase, safe and longcase clock |
  | `play` | Other | billiard and table tennis tables, guitar, rocking horse, doll's house, tepee and playpen |
  | `aids` | Other | wheelchair, rollator, ramp and stair lift |
  | `christmas` | Lighting | advent candlestick, advent star and Christmas tree |
  | `other` | Other | doors, trim, wall panels, sauna and the rest of a house |
  | `vehicles` | Outdoor | cars and carport. A car is one line of measurements: see `car` at the top of the file |
  | `cycles` | Outdoor | bicycles, cargo bike, scooters, motorcycles, pram and bike rack |
  | `leisure` | Outdoor | caravan, motorhome, boat, trailer, roof box, quad bike and snow blower |
  | `parcels` | Outdoor | parcels and mailboxes |
  | `gardening` | Outdoor | gates, mower, wheelbarrow, pressure washer, sprinkler, fire, water, outdoor shower, hanging chair and ladder |
  | `animals` | Outdoor | homes, food and water for birds, dogs, hens, rabbits, bees and insects |
  | `playground` | Outdoor | climbing frame, seesaw, basketball hoop and football goal |
  | `shore` | Outdoor | kayak, canoe and jetty |
  | `mast` | Outdoor | satellite dish, TV aerial and a wind turbine for a home |
  | `outdoor` | Outdoor | garden furniture, buildings and what is fixed to the house |

  Choose the part by asking what else such a home has. When a part grows past 25 kB, divide it the same way: a new file, its list in `home-templates-parts.js`, and a line in `home-templates.js`.
- `home-templates-lane.js` has the drawing tool for things on wheels, which `cycles` and `leisure` share.
- `garden`, `mixed`, `simple` and `yard` are parts for older models. New models go in the part of their group.
- Plants have two parts. A plant in a pot is drawn in `potted-plants.js` and its id goes in the part `potted`. Everything that grows outdoors is drawn in `garden-plants.js` and goes in the part `plants`. A home with one plant in the window then does not fetch the trees.
- The rows at the end of each part are copies. Change `catalog.json` and run the command again.

## The row in catalog.json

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
| `mount` | for wall and roof things | `"wall"` for what hangs on a wall, `"ceiling"` for what sits under a ceiling, `"roof"` for what sits on the outer roof. Others can leave it out. |
| `up` | with `"mount": "wall"` | How many centimetres above the floor it starts when it is added, see below |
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

Leave the field out if you do not know. A missing source is better than a guess. The photo itself is not added, and the link is not shown in the card.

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
| `f.soft(…same…, radius)` | a box with bevelled edges, for cushions |
| `f.plump(…same…, radius)` | a box with round edges, for what is upholstered or moulded |
| `f.rings(colour, [[u, w, radiusU, radiusW, y], …], corners)` | something round or oval that stands up |
| `f.pipe(colour, [[u, w, y], …], radius, corners)` | a pipe through points |
| `f.loft(colour, [outline, outline])` | a solid between two outlines |
| `f.sheet(colour, [[[u, w, y], …], …])` | flat faces |

### What opens or lights up

A door, a hatch or a lamp that can follow a sensor is a part of its own:

```js
f.part("left", () => { f.box("a", 0, b, 0, 0.018, 0.1, h); f.knob("metal", b - 0.05, h * 0.5); });
f.part("led", () => f.box("led", u, u + 0.02, 0, 0.004, y, y + 0.01));
```

The first word is the side the hinge is on, seen from the front: `left`, `right` or `down`. `back` is a lid that opens upwards from its back edge, `slide` goes to the left along the front, `up` is a blind that is pulled up under its case, and `led` is a lamp. A thing opens one door, also when it has more, and the door has at most two colours that the rest of the thing uses too: each of them is one more thing to draw. The shape is the same as without `f.part`. The type also needs a line in `fn/item-state.js`, which says what a state means.

A gate is a door of this kind. Give it the depth, the height, the boards and the colours of the fence it belongs to: in 3D it then stands in line with the fence, edge to edge. See `gardenGate` and `fence`. A garage door is not in the catalogue, because it is a part of the wall: it is drawn in the house planner.

In a lamp, the colour `l` shines when the lamp is on, and `a` and `b` stay dark. Without `l`, `a` shines. Do not use a colour from `pal` in a lamp: it would shine too. The Christmas tree has its lights in `l`, and its branches and baubles in `a` and `b`.

### What gets snow

A roof turns white when there is snow outside. There are two ways:

- **A roof you cannot see through**, such as on a shed, a barrel sauna or a motorhome: put its colour in `pal` as `roof`, draw the roof with `"roof"` and write `"place": "outdoor"`. Nothing more is needed. Give what stands up through the snow, such as a hatch, another colour.
- **A glass roof** cannot turn white. Write `"seasons": true`. The drawing is then drawn again when the season changes, and gets the season as its last argument: draw a thin cover over the roof when `season.snow` is true. See `greenhouse`. Plants use the same way.

### What works

A washing machine, a radiator or a home battery shows what it is doing as a small sign above it. The drawing needs nothing for that. Give the type a line under `WORK` in `fn/item-state.js`, and `linking` with kinds of entity from `WORK_LINKS`. A state that is not known shows nothing.

- A speaker or a record player shows a note while its `media_player` plays. A projector shines from its lens instead: the lens is `f.part("led", …)`.
- A printer shows a sheet while it prints and a warning when it needs somebody. Do not connect it to a switch, because one tap would cut the power.
- What drives away, such as a car or a motorhome, is `car` under `KIND` and has `"linking": "device_tracker"`. It is only seen when it is home.

### What is on or off

A smoke alarm, a doorbell, a router or a coffee maker has a small lamp, `f.part("led", …)`, in a colour of its own called `led` in `pal`. It shines when the sensor says so. The kinds are under `KIND` in `fn/item-state.js`.

- **Never let one tap change something that matters.** A tap in 3D turns a `switch` on or off at once. So a lock, an alarm, a heater, a smoke alarm or a router never has `switch` in `linking`. A lock has `lock` and an alarm has `alarm_control_panel`: a tap then only tells how it is. Somebody who has a heater on a smart plug can choose the power sensor of the plug.
- A camera has no `linking`: the card has its own symbol for a camera, with its field of view.
- A thing that moves about, such as a robot vacuum, has no `linking` either: the card draws the robot where it is.

## One family instead of many copies

Let the size decide the number of parts, and keep the measurements of the parts close to real ones. `n = max(1, round(b / 0.5))` gives a cabinet one more door for every half metre, while a door that is simply stretched looks wrong.

When the shape itself differs, write one function with a choice and use it for several rows. `familySofa("corner")` and `familySofa("chaise")` share arms, cushions and legs, so they match in the same room. `mirrored` turns a model over, so that left and right are only drawn once.

## Check it

You need a current version of [Node.js](https://nodejs.org). Run this in the folder of the repository:

```
node tests/check-catalogue.mjs loftBed
node --test tests/extended-catalog.test.mjs tests/catalogue-search.test.mjs
```

The first command says what is wrong with the row and the drawing, or gives the size and the number of triangles. Without a name it checks the whole catalogue and says nothing when everything is fine. It checks that:

- every field in the row is known and has the right form
- the shelf exists, and no shelf is empty or has more than 25 things
- the drawing fills the size in `m`, within 5 % or 4 cm
- it stands on the floor, or starts at 0 and has `up` if it hangs on a wall
- it has at most 1500 triangles, because old wall tablets draw them all. Keep small things on a worktop or a shelf to 400: a kitchen has many of them
- the id is in one part, and the part has the drawing and the same row as `catalog.json`
- `source` has the right form, if it is there. Nobody checks that the link still works.

Also add the id to the list `drawn` in `tests/extended-catalog.test.mjs`. Then the model is tried in three sizes and with other colours.

Send the change as a pull request, with a picture of the real thing or a drawing with measurements if you can.
