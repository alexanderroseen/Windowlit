# Plants

Windowlit draws your plants in 3D on the plot around the house. Turn on the feature **Plants – names and info** (see [FEATURES.md](FEATURES.md)) to add name tags, rings, info and moving plants.

## Try it with the demo garden

The package includes a fictional garden of 16 plants (fruit trees, berry bushes, perennials and a vegetable patch) laid out around the demo villa `villa-1-storey`. Add a practice card to a test dashboard:

```yaml
type: custom:windowlit-card
dataSource: demo
demo:
  house: villa-1-storey
```

Open the card settings, choose **Layers → Plants**, then tap a plant to see its name, category, location and planting year. The list is read from `plants/plants.json` in the package.

## Use your own plants

Plants live in two storage keys: the list (`sg_vaxter`) and the positions in metres (`sg_vaxt_pos`). If either key exists in your Home Assistant storage, it is used instead of the demo list. Each plant has a category, type, name, optional Latin name, location, notes and planting year. Positions use the same axes as the house plan.

## The garden map card

`custom:windowlit-plant-map` shows the plot from above with every plant as a coloured marker. Search, add, edit and remove plants, drag a marker to move it (arrow keys move 10 cm), undo a change, export the list as CSV and save the map as a picture. Adding and editing need administrator access. It uses the same plant list and positions as the 3D layer.

```yaml
type: custom:windowlit-plant-map
```

Without your own data it shows the fictional demo garden. Care tips come from a general list per species tuned for northern Sweden (growing zone V–VI), so check them against your plant nursery. The sun hours per plant are calculated from a simple height map of the house. Weather boxes appear only if you have matching sensors.

The card follows the Home Assistant language (English or Swedish; other languages show English).

### Your own plot

Without settings the card shows the fictional demo plot. Give it your own plot in the card YAML – no extra files needed:

```yaml
type: custom:windowlit-plant-map
plot:
  boundary: [[0, 0], [24, 0], [24, 15], [0, 15]]   # plot corners in metres: x to the right, y downwards
  extent: { x0: -3, y0: -3, x1: 27, y1: 18 }        # optional map area; default = the plot + 3 m on every side
  lat: 59.33                                        # optional: where the point (0, 0) is in the world,
  lon: 18.07                                        #   needed for "My position" and "Place where I stand"
  rotation: 0                                       # optional: degrees clockwise from "up on the map" to north
```

Use the same axes and origin as your house plan, so plant positions are shared with the 3D layer. `boundary` needs at least three points. Without `lat` and `lon` the position buttons are hidden. On your own plot there is no aerial photo, mower layer or sun calculation (those need height data for the plot); the plant list, search, care tips and weather work as before.

**Limits:** without the `plot` setting the plot outline, plan and height map are the fictional demo ones. A plot drawn in the app (instead of typed coordinates) is not included yet.
