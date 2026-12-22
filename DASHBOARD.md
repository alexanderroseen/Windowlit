# Dashboard template

`dashboards/windowlit.yaml` is a ready dashboard with five views: your home in 3D, the quick card, a wall-tablet screensaver, the plant map and the light adjuster. You do not need it to start: the **Windowlit** sidebar entry (see [SIDEBAR.md](SIDEBAR.md)) already shows the full 3D model.

## Use it

1. Create a dashboard: **Settings → Dashboards → Add dashboard**, open it, then **⋮ → Raw configuration editor**.
2. Paste the file and replace the active `CHANGE_ME` values on the quick card:
   - `title`: the heading on the quick card.
   - `view3d`: the path of the dashboard and view that holds the 3D card, for example `/my-dashboard/home`.
   - `actions`: replace all three `entity` values with your entity IDs or remove unused actions. Keep up to six actions. Set `show_3d` to the light ID to highlight or remove it. Edit or remove the optional `nameLabel: Goodnight` override.
3. If you have your own model, uncomment `model` in Home, Quick and Idle and replace each sample path with the same file URL. Otherwise leave those three lines commented. Delete any unwanted views.

| View path | Card type | Template settings |
| --- | --- | --- |
| `home` | `custom:windowlit-card` | Panel with `quality: auto` and `aspect: "16/10"` |
| `quick` | `custom:windowlit-quick-card` | Heading, 3D destination and actions |
| `idle` | `custom:windowlit-card` | Panel with `modeKey: idle` |
| `plants` | `custom:windowlit-plant-map` | No options in the template |
| `adjust` | `custom:windowlit-adjust-card` | All real light groups by default. [Choose a single light](README.md#adjust-a-light) with `room`. |

## Notes

- All cards are registered by the integration. Do not add them as resources by hand.
- The plant map and the screensaver need the same data as the card; see [PLANTS.md](PLANTS.md) and [SCREENSAVER.md](SCREENSAVER.md).
- Wall tablets: use the `type: panel` views, so the card fills the screen.
- Compatibility with every Home Assistant version has not been verified.

## Quick card: layout and sections

The quick card is built from sections you can show, hide, place and reorder: `image`, `status`, `weather`, `scenes`, `actions` and `footer`. Start from a `layout` and change only what you need:

```yaml
type: custom:windowlit-quick-card
title: Home
layout: auto          # auto | below | right | left | band | image_only | status_only
size: normal          # compact | normal | large (touch targets 44 / 48 / 56 px)
order: [status, weather, scenes, actions, footer]
image: { fit: contain, aspect: auto, time_of_day: auto }
status: { items: [home, secure, needs] }
actions:
  entities:
    - light.living_room
    - entity: lock.front_door
      direct: true     # asks "Unlock?" before it acts (lock, cover, alarm panel)
scenes: { entities: [scene.movie] }   # off by default: an empty list shows nothing
```

The card measures its own width, so `auto` picks `below` on a phone and `right` on a tablet. A layout that does not fit falls back by itself (the editor says so). Old flat YAML keeps working; the visual editor writes only the new keys. Tapping a room opens a small sheet (lights, dimmer, "Open in 3D"), not the 3D view.

### Only the house

Everything on top of the picture can be turned off under **Edit → Picture**, one thing at a time, or all at once with **Only the house**. In YAML, list what to hide, or write `hide: all`:

```yaml
image:
  names: false          # room names
  weather: false        # weather, sun and moon
  weather_chip: false   # weather text
  hide: [open_3d, view_buttons, lamp_button, names_button, zoom_buttons, lamp_dots, motion_dots, temperatures, latest_event, people, climate, warnings]
```

Tapping a room still opens its sheet. If you hide `warnings`, the card no longer says when something is unlocked or open.

### Moving from dashboard buttons

1. Add the quick card above your button section and open **Edit → Actions → Import from dashboard**. It reads the buttons on the current dashboard (administrator only) and lets you pick up to six.
2. Use both for a week, then remove the buttons you no longer need one by one. Removing the button section last is fully reversible: the rows are still in your dashboard history.

## Your own start view, shortcuts and cameras

The start view, the shortcuts to places and the cameras come from your house and your Home Assistant. If you keep your own `house.json` in `/config/windowlit/data`, you can add an `own` block to it. It also applies when the house is drawn in Windowlit. Positions are metres in the model, `[x, z]`. Every part is optional, and what you move in the card wins over the file.

```json
"own": {
  "startView": { "pos": [-12, 20, 28], "goal": [5, 1, 4] },
  "places": [{ "name": "Greenhouse", "x": 12, "z": -4, "distance": 18 }],
  "cameras": [{ "image": "camera.front_door", "name": "Front door", "position": [5, 8], "aim": [5, 14], "height": 1.3, "fov": 140, "range": 7 }],
  "items": { "binary_sensor.mailbox_lid": "mailbox" }
}
```

`items` ties a device to an object in the model. A camera can also list `sensors` (`motion`, `person`, `vehicle`, `animal`, `visitor`) and `ptz` (`arrows`, `stop`, `home`, `zoom`, `preset`) if they are not found by themselves.
