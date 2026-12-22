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

Plants live in two storage keys: the list (`sg_vaxter`) and the positions in metres (`sg_vaxt_pos`). If either key exists in your Home Assistant storage, it is used instead of the demo list. Each plant has a category, type, name, optional Latin name, location, notes, planting year, and an optional height and width in centimetres. The 3D layer draws the plant in that size; without a height it is estimated from the planting year, and without a width it follows the height. Positions use the same axes as the house plan.

## Plant string lights

Open **Settings → Your home → Plant string lights** on the 3D dashboard.
Pick a plant or tree, expand **Place or change a string**, choose a light entity
and select **Save placement**. You can also open a plant or tree directly in
the model. Enable **Plants** first for plants from your register.

An administrator can place one string per plant. Multiple strings can share
a light. Moving the plant moves its string. Removing a string leaves the actual
light unchanged. The card saves links per house in `sg_plant_strings`.
An unavailable light stays dark. A missing plant keeps its link until you
remove it or restore the plant.

Use **On** or **Off** to toggle the light and **Light controls** to open its
Home Assistant controls. Brightness and color depend on the light's capabilities.
For a dedicated dashboard control, add a native Light card to the Plants view
and choose that same entity. The example in `dashboards/windowlit.yaml` is optional.

The bulbs default to warm white. Snow picks up the light color. Reduced motion
keeps the glow steady.

## The garden map card

`custom:windowlit-plant-map` shows the plot from above with every plant as a coloured marker. Search, add, edit and remove plants, drag a marker to move it (arrow keys move 10 cm), undo a change, export the list as CSV and save the map as a picture. Adding and editing need administrator access. It uses the same plant list and positions as the 3D layer.

```yaml
type: custom:windowlit-plant-map
```

Administrators can add and move plants. To place an unassigned plant with a keyboard, choose **Place at center** next to its name. Use the arrow keys to move the focused marker in 10 cm steps. Wait for the save confirmation before leaving the map.

Without your own data it shows the fictional demo garden. Care tips come from a general list per species tuned for northern Sweden (growing zone V–VI), so check them against your plant nursery. The sun hours per plant are calculated from a simple height map of the house. The weather box reads the sensors from `packages/garden_weather.yaml`. If yours have other names, set `weather_sensors` in the card (`state`, `rain_7_days`, `rain_30_days`, `rain_next_3_days`, `lowest_48_h`).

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

## Import existing garden data

Back up config/windowlit/data. Copy plants.json, care.json and shadow.json into that folder and reload the dashboard. Legacy vaxter.json, skotsel.json and skugga.json also work. English filenames win. Preserve plant IDs so saved edits and positions still match. Only use a shadow grid aligned to this garden. Explicit custom registry URLs override automatic selection. Remove the imported files and reload to undo. Saved HA edits remain.
