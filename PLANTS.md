# Plants

Windowlit draws your plants in 3D on the plot around the house. The layer **Plants – names and info** (see [FEATURES.md](FEATURES.md)) adds name tags, rings, info and moving. If you drew your home in Windowlit, the layer is only available when there is a `plants.json` in `/config/windowlit/data`. The plants themselves are drawn without it.

![The garden of an example home in 3D: the plants have their names on them, and the apple tree is chosen](images/plants-3d.webp)

## Try it with the demo garden

The package includes a fictional garden of 16 plants (fruit trees, berry bushes, perennials and a vegetable patch) shown on the garden map card. Add the card to a test dashboard:

```yaml
type: custom:windowlit-plant-map
```

![The garden map: every plant of the demo garden as a marker around the house](images/garden-map.webp)

Tap a plant to see its details. You see the demo garden only while you have no plants of your own. The example home with one floor shows the same garden in 3D.

![The garden of an example home in 3D: the plants have their names on them, and the apple tree is chosen](images/plants-3d.webp)

The sign of a plant has the name you gave it. A plant without a name has its kind on the sign.

## Use your own plants

Plants live in two storage keys: the list (`sg_vaxter`) and the positions in metres (`sg_vaxt_pos`). If either key exists in your Home Assistant storage, it is used instead of the demo list. Each plant has a category, type, name, optional Latin name, location, notes, planting year, and an optional height and width in centimetres. The 3D layer draws the plant in that size; without a height it is estimated from the planting year, and without a width it follows the height. Positions use the same axes as the house plan.

## Plant string lights

Open **Design → Plant string lights** in the 3D card.
![A light string in the maple of the garden: the tree and the light are chosen under Plant string lights](images/plant-string-lights.webp)

Pick a plant or tree, expand **Place or change a string**, choose a light entity
and select **Save placement**. You can also open a plant or tree directly in
the model. Enable **Plants** first for plants from your register.

You can also [let go of the string over the plant](docs/PLOT.md#outdoor-lights).

An administrator can place one string per plant. Multiple strings can share
a light. Moving the plant moves its string. Removing a string leaves the actual
light unchanged. The card saves links per house in `sg_plant_strings`.
An unavailable light stays dark. A missing plant keeps its link until you
remove it or restore the plant.

Use **On** or **Off** to toggle the light and **Light controls** to open its
Home Assistant controls. Brightness and colour depend on the light's capabilities.
For a dedicated dashboard control, add a native Light card to the Plants view
and choose that same entity. The example in `dashboards/windowlit.yaml` is optional.

The bulbs default to warm white. Snow picks up the light colour. Reduced motion
keeps the glow steady.

## The garden map card

`custom:windowlit-plant-map` shows the plot from above with every plant as a coloured marker. Search, add, edit and remove plants, drag a marker to move it (arrow keys move 10 cm), undo a change, export the list as CSV and save the map as a picture. Adding and editing need administrator access. It uses the same plant list and positions as the 3D layer.

```yaml
type: custom:windowlit-plant-map
```

Administrators can add and move plants. To place an unassigned plant with a keyboard, choose **Place at centre** next to its name. Use the arrow keys to move the focused marker in 10 cm steps. Wait for the save confirmation before leaving the map.

Without your own data it shows the fictional demo garden. Care tips come from a general list per species. The months follow where you live: spring comes earlier in the south and later up high, and the year is turned round south of the equator. The hours of sun are counted for the summer where you live, and in a home you have drawn the shade comes from your own house, trees and sheds. An administrator can move them one month with **Spring comes earlier here** or **Spring comes later here**. Check them against your plant nursery. The sun hours per plant are counted for the longest day and the growing season where you live, and near the equator over the whole year. Walls, roofs, sheds, hedges, trees and the neighbouring houses you have fetched give shade. In a flat, the house opposite and the balcony above are not known. The weather box reads the sensors from `packages/garden_weather.yaml`. If yours have other names, set `weather_sensors` in the card (`state`, `rain_7_days`, `rain_30_days`, `rain_next_3_days`, `lowest_48_h`).

The map is also under **Explore → Plant map** in the 3D card.

### When to water

Choose **Edit details** on a plant to give it a **Soil moisture sensor** and a limit, **Water below (%)**. Both are optional.

Tap the plant, on the map or in the 3D view, to see how dry the soil is and when it was watered. **Watered** saves the date for everybody, and **Undo** takes it back. If a rain gauge in Home Assistant counted rain during the night, it says so.

The screensaver can remind you with one line, **Thirsty plants**. It is off until you choose it in the settings of the screensaver.

### Your own plot

Have you [drawn your plot](docs/PLOT.md)? Then the map shows it, with your house, and there is nothing to set. A plot of another kind can be written in the card YAML:

```yaml
type: custom:windowlit-plant-map
plot:
  boundary: [[0, 0], [24, 0], [24, 15], [0, 15]]   # plot corners in metres: x to the right, y downwards
  extent: { x0: -3, y0: -3, x1: 27, y1: 18 }        # optional map area; default = the plot + 3 m on every side
  lat: 59.33                                        # optional: where the point (0, 0) is in the world,
  lon: 18.07                                        #   needed for "My position" and "Place where I stand"
  rotation: 0                                       # optional: degrees clockwise from "up on the map" to north
```

Use the same axes and origin as your house plan, so plant positions are shared with the 3D layer. `boundary` needs at least three points. Without `lat` and `lon` the position buttons are hidden. On a plot written here there is no aerial photo, mower layer or sun calculation (those need the drawing of the home); the plant list, search, care tips and weather work as before.

### A tree in the drawing

A tree on the plot can be one in your plant list: choose it under **The plant, or a sensor in the soil**. See [a tree of your own](docs/PLOT.md#a-tree-of-your-own).

## Import existing garden data

Three files in `/config/windowlit/data` describe a garden. All are optional:

| File | What it holds |
|---|---|
| `plants.json` | The plants, the plot boundary, the edges of the robot mower, the names of your weather sensors and where an aerial photo lies |
| `care.json` | Care per species. It replaces the list that comes with Windowlit, so copy that one first and add your own species |
| `shadow.json` | A height map of the plot, used for the hours of sun instead of the drawing. Only use one that is aligned to this garden |

Back up the folder, copy the files into it and reload the dashboard. To undo, remove the files and reload.

What is saved in Home Assistant always goes before the file. As soon as you have edited one plant, the whole list is read from Home Assistant, and a plant you have moved keeps its place. Keep the plant IDs, so that saved positions still match.

```json
{
  "plotBoundary": [[0, 0], [24, 0], [24, 15], [0, 15]],
  "mow_fixed": [[6.5, 4]],
  "weatherSensors": { "state": "", "rain_7_days": "sensor.my_rain_week", "rain_30_days": "", "rain_next_3_days": "", "lowest_48_h": "" },
  "photo": { "file": "bild/aerial.jpg", "box": [-3, -3, 27, 18] },
  "plants": [
    { "id": "V001", "category": "Fruit trees", "type": "Apple", "nameLabel": "By the gate", "planted": "2023", "heightCm": "250", "guess": [4, 5.5] }
  ]
}
```

- `id` is V and at least three digits. A plant needs a `nameLabel` or a `type`.
- `guess` is where the plant stands until you move it, in metres on the same axes as the house plan.
- `mow_fixed` are the middles of small things the mower goes around. A plant that is dropped close to one can be centred in it.
- `photo` shows an aerial photo under the garden map. Put a JPG, PNG or WebP of at most 3 MB in `/config/windowlit/data/bild`. `box` is the left, top, right and bottom edge of the photo, in metres on the same axes as the house plan. Turn the photo so that it lies the same way as the plan before you save it. **Aerial photo** on the map hides it. Use a photo that you may use.
- An empty weather sensor uses the name from `packages/garden_weather.yaml`.

The older names `vaxter.json`, `skotsel.json` and `skugga.json` also work. If both exist, the English name is used.

## The plant list as a CSV file

**List for Excel** on the garden map saves every plant in a CSV file. **Read a list from Excel** reads such a file back, or a list that you have written yourself. Before anything is saved you see how many plants it holds, which rows are left out and why. Plants with the same ID are replaced, the others stay, and you can undo. Only an administrator can read a list.

- The first row holds the headings. Only **Name** or **Type** is needed; the order does not matter.
- Leave **ID** empty for a new plant. It gets the next free number.
- **X (m)** and **Y (m)** say where the plant stands. Leave both empty if you want to place it on the map. Write *Guessed* under **Position** (or **Mode**) if you are not sure of the place.
- Heights and widths are whole centimetres.
- Commas, semicolons and tabs work as separators, and both 4.25 and 4,25 as numbers.

A row that cannot be read is left out, with the row number and what to change. The other rows are still read.
