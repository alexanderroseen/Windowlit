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
2. **`home-templates-<part>.js`**: the drawing, with the same id. The part has the same name as the group in the row: a model in the group Kitchen is drawn in `home-templates-kitchen.js`. Vehicles have a part of their own.
3. **`home-templates-parts.js`**: the id in the list of that part. Without it, the model is not drawn for people who only look at the home.

Then run this, which copies what the part needs from the row:

```
node tests/check-catalogue.mjs --write
```

## Why there are parts

An old tablet on the wall should not fetch a whole catalogue to show one cabinet. The card looks at what a home has and fetches only the parts with those models. The names, search words and sources in `catalog.json` are fetched when somebody opens the catalogue.

- `home-templates.js` gathers the drawings of all parts, for tools and tests. You do not change it.
- `home-templates-base.js` has the drawing tools. A function that only one part uses stays in that part.
- `vehicles` is the one part with another name than its group: cars, bicycles, trailers and parcels in the group Outdoor are drawn in `home-templates-vehicles.js`, so that a home with garden furniture does not fetch them. A car is one line of measurements: see `car` at the top of that file.
- `garden`, `plants`, `mixed`, `simple` and `yard` are parts for older models. New models go in the part of their group.
- The rows at the end of each part are copies. Change `catalog.json` and run the command again.

## The row in catalog.json

```json
"loftBed": {
 "nameLabel": "Loft bed with desk",
 "group": "Furniture",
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
| `group` | yes | Furniture, Kitchen, Bathroom, Laundry, Heating, Textiles, Lighting, Other, Fitness or Outdoor |
| `m` | yes | Width, depth and height in centimetres when it is added |
| `f` | yes | The two colours people can change, `#rrggbb` in small letters. The drawing calls them `a` and `b`. |
| `modeKey` | yes | Where it lands: `floor`, `surface` (on a table or worktop), `roof` (hangs from the ceiling) or `height` |
| `template` | yes | The name of the drawing in the part |
| `pal` | no | Fixed colours that the drawing uses by name, at most 12 |
| `search` | yes for new models | Other words for the same thing, in small letters, in Swedish and English. Leave out the name itself. |
| `source` | no, but please | Where the shape and the measurements come from, see below |
| `linking` | no | The kind of entity it can show, such as `light` or `cover` |
| `form`, `pfx`, `place`, `turn`, `mount`, `seasons` | no | Used by older models. New models do not need them. |

### Where it comes from

`source` is a list with one to four of these:

| Value | Means |
|---|---|
| `"photo"` | Drawn from your own photo |
| `"measurements"` | You have measured the real thing |
| `"https://…"` | A page or data sheet with the measurements |

```json
"source": ["photo", "https://example.com/bunk-bed-data-sheet.pdf"]
```

Leave the field out if you do not know. A missing source is better than a guess. The photo itself is not added, and the link is not shown in the card.

Wall furniture uses `floor`: the height above the floor is set when it is placed.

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
| `f.rings(colour, [[u, w, radiusU, radiusW, y], …], corners)` | something round or oval that stands up |
| `f.pipe(colour, [[u, w, y], …], radius, corners)` | a pipe through points |
| `f.loft(colour, [outline, outline])` | a solid between two outlines |
| `f.sheet(colour, [[[u, w, y], …], …])` | flat faces |

## One family instead of many copies

Let the size decide the number of parts, and keep the measurements of the parts close to real ones. `n = max(1, round(b / 0.5))` gives a cabinet one more door for every half metre, while a door that is simply stretched looks wrong.

When the shape itself differs, write one function with a choice and use it for several rows. `familySofa("corner")` and `familySofa("chaise")` share arms, cushions and legs, so they match in the same room. `mirrored` turns a model over, so that left and right are only drawn once.

## Check it

You need a current version of [Node.js](https://nodejs.org). Run this in the folder of the repository:

```
node tests/check-catalogue.mjs loftBed
node --test tests/extended-catalog.test.mjs
```

The first command says what is wrong with the row and the drawing, or gives the size and the number of triangles. Without a name it checks the whole catalogue and says nothing when everything is fine. It checks that:

- every field in the row is known and has the right form
- the drawing fills the size in `m`, within 5 % or 4 cm
- it stands on the floor
- it has at most 1500 triangles, because old wall tablets draw them all
- the id is in one part, and the part has the drawing and the same row as `catalog.json`
- `source` has the right form, if it is there. Nobody checks that the link still works.

Also add the id to the list `drawn` in `tests/extended-catalog.test.mjs`. Then the model is tried in three sizes and with other colours.

Send the change as a pull request, with a picture of the real thing or a drawing with measurements if you can.
