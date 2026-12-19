# Windowlit

See which rooms are lit, switch a light on the floor plan and check which sensors need attention. Windowlit adds three dashboard cards to Home Assistant. Draw walls, doors and windows in the editor, then connect rooms and objects to your own entities. You can start without a CAD file or an existing floor plan.

> **Beta.** Back up your home before upgrading. [Report an issue](https://github.com/alexanderroseen/Windowlit/issues) with your Home Assistant version, browser and steps to reproduce it. Remove private names, addresses and credentials first.

![The Windowlit card in the evening: a fictional single-storey house in 3D with two lit rooms and the control panel](images/3d-evening.png)

## Install with HACS

You need HACS and administrator access to Home Assistant. The package declares Home Assistant 2025.1.0 as its minimum version.

1. Open HACS and search for **Windowlit** under integrations.
2. If the search is empty, open the three-dot menu in HACS → Custom repositories → `https://github.com/alexanderroseen/Windowlit`. Select **Integration**, choose **Add**, then search for Windowlit again. [Custom repository instructions](https://www.hacs.xyz/docs/faq/custom_repositories/).
3. Open Windowlit, choose **Download**, confirm the version and restart Home Assistant.
4. Go to **Settings → Devices & services → Add integration**. Select **Windowlit** and confirm the setup once.
5. A **Windowlit** entry now appears in the sidebar: the full 3D model of your home, no dashboard needed. For a dashboard use the cards below. A card can also run as a screensaver (choose Display → Screensaver in the card settings).
   Dashboard template: [DASHBOARD.md](DASHBOARD.md). Details: [sidebar panel](SIDEBAR.md) and [screensaver](SCREENSAVER.md).
6. To add the optional dashboard card, refresh the browser, edit a dashboard, choose **Add card → Manual**, paste the following YAML and save.

```yaml
type: custom:windowlit-card
```

Windowlit registers the card scripts when the integration starts. If the dashboard reports an unknown custom element, check that Windowlit is listed under Devices & services, restart Home Assistant if needed and reload the dashboard. Avoid adding a second copy of the script manually.

## Explore a demo home
[Try the demo examples](DEMO.md)

The sidebar and the basic card start with a fictional flat. Windowlit keeps your Home Assistant lights out of this example. To draw your own home, choose **Plan → Draw the house** as an administrator.

The pictures show a fictional villa. To try it with simulated devices, add a separate practice card to a test dashboard. The demo uses browser storage. Changes can disappear when you clear site data.

```yaml
type: custom:windowlit-card
dataSource: demo
demo:
  house: villa-1-storey
```

The pictures show `villa-1-storey`. Use `flat-2-rooms` for a flat or `flat-two-levels` for a two-level layout. Tap a simulated light and check that the room changes. If demo devices are missing, check that the installed release includes demo data. You can still try the basic card above.

## Draw your first room

1. Return to the basic card without the demo options. Use **Plan → Draw the house**.
2. Draw one room and give it a name. Add a door and a light.
3. Link the light to a Home Assistant light entity you can safely switch. Save, reload the dashboard and check that the room and link are still there.
4. Tap the light and check its state in Home Assistant. This controls the real device.

The exported interface is in English.

See [Draw and furnish a home](HOWTO-DRAWING.md) for a two-storey example. The indoor catalog includes base and wall cabinets, worktops, stoves, sinks, fridges, islands, toilets, washbasins, showers, screens, bathtubs, washers, dryers, laundry counters, one-, two- and three-door wardrobes, sliding wardrobes, tall and wide chests, fireplaces, straight, L-shaped and U-shaped stairs, and open and closed curtains.

![The same house as an overhead 2D plan, with the lit rooms marked](images/2d-plan.png)

## Choose a card

| Card type | Use it to |
|---|---|
| `custom:windowlit-card` | Draw your home, explore it in 3D or switch to the 2D plan. |
| `custom:windowlit-quick-card` | Check rooms and lights at a glance on a small screen. |
| `custom:windowlit-adjust-card` | Fine-tune a light. |
| `custom:windowlit-plant-map` | Show your plants on a garden map. See [PLANTS.md](PLANTS.md). |

![The quick card: the floor plan with room names and the home status below](images/quick-card.png)
![The 3D card on a 375 px wide phone](images/phone.png)

### The quick card

The quick card is built from sections you can show, hide and reorder: status, weather, scenes, actions and a footnote. Pick a layout with `layout`: `auto` (follows the width), `below`, `right`, `left`, `band` or `image_only` (just the house picture). Tap a room on the picture to open a room sheet with its name, a view of the room, an on/off switch, a dimmer and buttons to open the room or the whole house in 3D. Locking, unlocking and opening ask for confirmation. The picture follows the time of day and the weather. Settings can also be changed in the card editor, which shows a small preview of each layout.

### Use your own 3D model

If you already have a model file (`hus.json`) in your `www` folder, point the card at it. Without `model`, the card looks for `hus.json` next to its own files.

```yaml
type: custom:windowlit-card
model: /local/my-home/hus.json
```

### All features

The card has 44 switchable features, from the "Is everything OK?" summary to plants and the garden map. See [FEATURES.md](FEATURES.md) for each one, what it does and what it costs on a slow device.

### Use a wall tablet as a screensaver

Open a separate dashboard view and add a manual card with this configuration.

```yaml
type: custom:windowlit-card
modeKey: idle
```

The card starts in full-screen idle mode. Tap once to show the house controls. To try it with a demo home, add `modeKey: idle` alongside `dataSource` in the demo example above.

## Limits and privacy

- The 3D view depends on browser graphics support. If navigation feels slow, try the 2D plan or the quick card.
- Some changes require administrator access. The demo does not grant access to your Home Assistant devices.
- The optional neighbourhood import sends an approximate map area to an external OpenStreetMap query service. Skip it if you want to keep the location local.
- MQTT credentials in dashboard YAML can be read by anyone who can view that configuration. For monitoring, use a dedicated read-only account restricted to the required topics. Never use your broker administrator account.

## License

Windowlit is distributed under the [MIT license](LICENSE). See [third-party notices](THIRD-PARTY.md) for bundled libraries.
