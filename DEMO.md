# Try Windowlit with demo data

The demo homes are invented. Their lights and sensors are simulated, so nothing in your home changes. Changes you make in the demo are kept in this browser and disappear when you clear its site data.

**Without installing anything:** open [the demo page](https://alexanderroseen.github.io/Windowlit/) in your browser.

**In Home Assistant:** open **Windowlit** in the sidebar on a new installation. You see the show home, and its lights can be turned on and off. To have a demo home on a dashboard as well, or after you have drawn your own, use the card below.

## Add a demo card

Edit a test dashboard, choose **Add card → Manual**, paste this and save:

```yaml
type: custom:windowlit-card
dataSource: demo
demo:
  house: show-home
```

| `house` | What it is |
|---|---|
| `flat-2-rooms` | Flat with a living room and kitchen, bedroom, bathroom, hall and balcony |
| `flat-two-levels` | Split-level flat with stairs |
| `villa-1-storey` | Single-storey house with a deck, a garden, a garage and a shed |
| `show-home` | The house in the pictures of these guides: two storeys, with a garage, a deck and a garden, furnished in every room and with the most devices |

A demo home follows the clock, the season and the place of your Home Assistant: it is dark in the evening and winter in January, or in July south of the equator. The weather, the thermometer outside and the solar panels say the same. The weather is made up, and not the forecast where you live.

The things in a demo home have names in your language. `villa-1-storey` and `show-home` stand in a street with neighbours: choose **Layers → With the neighbourhood**.

You can also show a demo home in the sidebar: **Settings → Devices & services → Windowlit → Configure**, step **Sidebar**, **Home or data source**. Choose **Automatic** to go back.

## Things to try

| Try | Do this | You should see |
|---|---|---|
| Light and sensor | Use `flat-2-rooms`. Choose **Control**, tap **Living room and kitchen** and switch off **Living room ceiling light**. | The room shows 21.5 °C. The light goes off in the list and in 3D. |
| 3D | Use `flat-two-levels` and turn the model. | A flat on two levels with stairs. |
| Screensaver | Use `villa-1-storey` and add `modeKey: idle` on the same level as `type`. Leave the editor. | The house fills the screen with a clock. Tap to show the controls. |
| Garden map | Add a card with `type: custom:windowlit-plant-map`. | A garden with 16 plants, if you have no plants of your own. |

The values above are the starting values. If you have changed something, clear the site data to start again.

## What is not a demo

- `dataSource: demo` works only on `custom:windowlit-card`.
- The quick card and the adjustment card always use your **real** devices.
- The plant map shows the demo garden only until you save plants of your own. The 3D demo homes do not show these plants.
- A drawing you save on a card without `dataSource: demo` is real and is shown on all screens.

The plans are in [demo_homes/](demo_homes/). Next: [draw your own home](README.md#draw-your-first-room).
