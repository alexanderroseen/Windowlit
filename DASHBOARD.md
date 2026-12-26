# Dashboard template

`dashboards/windowlit.yaml` is a ready dashboard with five views: your home in 3D, the quick card, a wall-tablet screensaver, the plant map and the light adjuster. You do not need it to start: the **Windowlit** sidebar entry (see [SIDEBAR.md](SIDEBAR.md)) already shows the full 3D view.

## Use it

1. Create a dashboard: **Settings → Dashboards → Add dashboard**, open it, then **⋮ → Raw configuration editor**.
2. Paste the file and replace the active `CHANGE_ME` values on the quick card:
   - `title`: the heading on the quick card.
   - `view3d`: the path of the dashboard and view that holds the 3D card, for example `/my-dashboard/home`. Remove the line to open the sidebar page, `/windowlit`.
   - `actions`: replace all three `entity` values with your entity IDs or remove unused actions. Keep up to six actions. `show_3d` is optional: it is the light that the action's 3D button flies to. `false` hides that button. Edit or remove the optional `nameLabel: Goodnight` override.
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
- For the plant map and the screensaver, see [PLANTS.md](PLANTS.md) and [SCREENSAVER.md](SCREENSAVER.md).
- Wall tablets: use the `type: panel` views, so the card fills the screen.
- Compatibility with every Home Assistant version has not been verified.

## The whole dashboard as one card

`custom:windowlit-dashboard-card` fills the screen with four tabs: Home, Rooms, Lighting and More. It is made for a tablet on the wall and works on a phone.

![Home on a wall tablet in the evening: the house with its lit rooms, the lock, the doors, the lights and the laundry](images/home-tablet.webp)

1. Add a view of the type **Panel (single card)**.
2. Choose **Add card → Windowlit – Whole dashboard**.

It works without settings and shows the locks, doors, people, weather, lights and scenes of your home. The editor lets you choose something else, and an empty field always means "what the home has". Two things are only shown when you choose them, because guests can see a screen on the wall: a camera on Home and calendars.

```yaml
type: custom:windowlit-dashboard-card
locks: [lock.front_door]          # optional: also openings, persons, temperatures, media, calendars and scenes
camera: camera.driveway           # optional
doorbell: { entity: event.front_door_ring, camera: camera.front_door }   # optional: the camera is shown for a minute when someone rings
theme: dark                       # optional: light or dark; without it the card follows Home Assistant
view3d: /windowlit                # optional: where "Open in 3D" leads
```

The picture of the house is the same as on the quick card. On a phone held upright the plan is shown first if there is a picture of it, otherwise the house from above; the buttons **Section** and **Plan** change it. **Home** also helps with what needs a hand:

- **While you were away** gathers at most five things that happened since you left.
- A row such as an unlocked door has its button beside it. **Remind me later** puts it off for an hour, until the evening or until tomorrow morning.
- The box of a lamp, a cover or a lock has **Why?** for administrators, with the short answer to what turned it on.
- **Lighting** shows the scene that is on, with one slider for all its lamps.
- Every sheet can be pulled down with a finger, or closed with **Close**.

A home without a picture says so, and an administrator gets a button to the 3D view.

## Quick card: layout and sections

The quick card has a picture (`image`) and five sections you can show, hide, place and reorder: `status`, `weather`, `scenes`, `actions` and `footer`. Start from a `layout` and change only what you need:

```yaml
type: custom:windowlit-quick-card
title: Home
view3d: /windowlit   # optional: page with the 3D card; /windowlit (the sidebar page) is the default
layout: auto          # auto | below | right | left | band | image_only | status_only
size: normal          # compact | normal | large (touch targets 44 / 48 / 56 px)
order: [status, weather, scenes, actions, footer]
image: { fit: contain, aspect: auto, time_of_day: auto }
status: { items: [home, secure, needs] }
actions:
  entities:
    - light.living_room
    - entity: lock.front_door
      direct: true     # works at once instead of opening the device's dialog (lock, cover, alarm panel)
scenes: { entities: [scene.movie] }   # at most four; an empty list shows nothing
```

With `direct: true` the card asks before it locks, unlocks, opens or closes a door, gate or window, or changes an alarm panel, and the question says which. That question cannot be turned off. If the thing changes while you are asked, nothing is sent. Without `direct`, these actions open the Home Assistant dialog. For everything else, such as a lamp, a scene or a blind, `confirm: true` always asks and `confirm: false` never does.

The card measures its own width, so `auto` picks `below` when the card is narrower than 600 px and `right` when it is wider. A layout that does not fit falls back by itself (the editor says so). Old flat YAML keeps working; the visual editor writes only the new keys. Tapping a room opens a small sheet with its lights, dimming and buttons to the 3D view. Lamps that Home Assistant has as a group are one row there, and unfold one by one. An administrator chooses with **Choose lights**: **Groups together**, **Every light on its own** or **Choose which**, for that room or the rest of the home. With `image: { room_sheet: picture }` the sheet shows the room itself, with its lights as dots in the picture and as a list below. A card added from the card picker starts with this; `room_sheet: list` gives the plain list. The picture turns white when snow lies on the ground: the card works it out from the last ten days of your weather entity. If you have a sensor of your own, name it with `image: { snow: binary_sensor.snow_on_the_ground }`; a depth in cm or a share in % also works. `season: winter` or `summer` keeps one of them.

A home on two floors shows signs for the rooms in the picture, and a button below it for each of the others.

### Only the house

Everything on top of the picture can be turned off in the card editor under **Image**, one thing at a time, or all at once with **Only the house**. In YAML, list what to hide, or write `hide: all`:

```yaml
image:
  names: false          # room names
  weather: false        # weather, sun and moon
  weather_chip: false   # weather text
  hide: [open_3d, view_buttons, lamp_button, names_button, zoom_buttons, lamp_dots, motion_dots, temperatures, latest_event, people, climate, warnings]
```

The plan can also show values where the things stand. They are off until you choose them:

```yaml
image:
  also: [machines, meter, power_lines]
```

`machines` is the time a machine has left, `meter` what the electricity meter shows now, and `power_lines` lines from the meter to the five things that use the most. A thing is shown only when its place is known: link it to its furniture in the 3D view, or move its symbol into place there. Tap a value for the day hour by hour.

Tapping a room still opens its sheet. If you hide `warnings`, the card no longer says when something is unlocked or open.

### Moving from dashboard buttons

1. Save a copy of your dashboard: open **⋮ → Raw configuration editor** and copy the text to a file.
2. Add the quick card above your buttons. In the card editor, open **Actions** and choose **Import from dashboard**. It reads the buttons on the current dashboard (administrator only) and lets you pick up to six.
3. Use both for a while, then remove the buttons you no longer need. If you change your mind, use your copy.

## Only function

For a screen that should be calm and easy to read: dark colours, the house always as at night, and no weather or effects in the picture. Lamps, doors, alarms, the clock and the weather in words are as before.

1. Open the card editor.
2. **The quick card:** tick **Only function**, below **Colour theme**. **The whole dashboard:** open **Appearance** and tick **Only function**.
3. Save the card.

It is one choice for four settings: **Colour theme**, **Time of day**, **Weather, sun and moon** and **Effects**. Change one of them afterwards and the editor says "Partly on" and which one it is. Untick it and everything is as you had it.

It is for one card at a time, and not for the 3D card. There you choose a dark theme under [Colours and themes](docs/COLOURS.md), and what is shown under [Layers](docs/3D-VIEW.md#choose-what-is-shown).

On the whole dashboard, **Time of day** can also be set by itself, so that the house is always shown by day or in the evening.

## Your own start view, shortcuts and cameras

The start view, the shortcuts to places and the cameras come from your house and your Home Assistant. If you have your own model file `house.json` in `/config/windowlit/data`, you can add an `own` block to it. It also applies when the house is drawn in Windowlit. Positions are metres in the model, `[x, z]`. Every part is optional. Cameras you move in the card keep the position you gave them there.

```json
"own": {
  "startView": { "pos": [-12, 20, 28], "goal": [5, 1, 4] },
  "places": [{ "name": "Greenhouse", "x": 12, "z": -4, "distance": 18 }],
  "cameras": [{ "image": "camera.front_door", "name": "Front door", "position": [5, 8], "aim": [5, 14], "height": 1.3, "fov": 140, "range": 7 }],
  "items": { "binary_sensor.mailbox_lid": "mailbox" },
  "coolRooms": { "garage": 10 }
}
```

`items` ties a device to an object in the model. `coolRooms` lists rooms you keep cooler on purpose, with their lowest normal temperature in °C: they count as indoors, and "Is everything OK?" only reports them as cold below that limit. A camera can also list `sensors` (`motion`, `person`, `vehicle`, `animal`, `visitor`) and `ptz` (`arrows`, `stop`, `home`, `zoom`, `preset`) if they are not found by themselves.
