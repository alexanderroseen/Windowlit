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
| `adjust` | `custom:windowlit-adjust-card` | All real light groups by default. [Choose a single light](#adjust-a-light) with `room`. |

## Notes

- All cards are registered by the integration. Do not add them as resources by hand.
- For the plant map and the screensaver, see [PLANTS.md](PLANTS.md) and [SCREENSAVER.md](SCREENSAVER.md).
- Wall tablets: use the `type: panel` views, so the card fills the screen.
- Compatibility with every Home Assistant version has not been verified.

## The cards and their settings

| Card | Use it for | Settings |
|---|---|---|
| 3D, `windowlit-card` | The house in 3D, or as a plan | [The 3D card](#the-3d-card) |
| Quick card, `windowlit-quick-card` | Rooms, status and actions on a small screen | [Layout and sections](#quick-card-layout-and-sections) |
| Whole dashboard, `windowlit-dashboard-card` | Everything on one page | [Settings of the whole dashboard](#settings-of-the-whole-dashboard) |
| Plant map, `windowlit-plant-map` | The garden from above, with care | [Your own plot](PLANTS.md#your-own-plot), in YAML |
| Zigbee, `windowlit-zigbee-map` | Zigbee devices with their link quality | [Find a Zigbee device](NETWORK.md#find-a-zigbee-device), in YAML |
| Adjust light, `windowlit-adjust-card` | A little more or less light | [Adjust a light](#adjust-a-light) |

No card needs any settings to work.

## The 3D card

Edit the dashboard and open the card. Leave a field empty and Windowlit chooses.

| Setting | What it does |
|---|---|
| **Display** | The usual card, a [screensaver](SCREENSAVER.md), or a wall panel with the weather, the time and the rooms |
| **Start view** | Whether the house is shown from outside or inside |
| **Colours of this card** | A [theme](docs/COLOURS.md) for this card only |
| **Picture quality** | Automatic, or a level you choose |
| **Proportions** | Width and height on a wide screen, for example 16/10 |
| **Room buttons below the picture** | Can be turned off |
| **Motion and transitions** | Off is calmer, and lighter for a weak tablet |
| **Weather** and **Bus departures** | Another source than the one that was found |

A feature can be locked on or off for one card in YAML, with its ID from the [list of features](FEATURES.md):

```yaml
type: custom:windowlit-card
quality: auto
look: birch
features: { weather: false, plotBoundary: true }
```

What is chosen in the card itself, under **Settings** and **Layers**, counts for the screen and not for the card.

## The whole dashboard as one card

`custom:windowlit-dashboard-card` fills the screen with four tabs: Home, Rooms, Lighting and More. It is made for a tablet on the wall and works on a phone.

![Home on a phone in the morning: an open bedroom window, the house from above with the temperature of each room, and the lights that are on](images/home-phone.webp)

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

The picture of the house is the same as on the quick card. On a phone held upright the plan is shown first if there is a picture of it, otherwise the house from above; the buttons **Section** and **Plan** change it. The dots and the signs on the rooms are turned off in the settings of the dashboard, under **Appearance**, with **Lamps as dots** and **Signs on the rooms**. **Home** also helps with what needs a hand:

- In the list of lights on the quick card, drag sideways on a lamp to dim it. Meanwhile the rest of the list goes away, so that you see the light in the picture.
- **No drawing yet?** Then Home draws the rooms out of your areas in Home Assistant, with their lamps. It is a guess, not to scale, and nothing is saved. **Draw your home** leads an administrator to where the home is drawn as it is.
- **Lights**, under the picture, turns the house into light switches: each room shows how many of its lamps are on. A room that is small on the screen shows only a bulb, filled when a lamp is lit, and says more as you zoom in. Zoomed in, each lamp is a button of its own. Press a room to turn its lamps on or off, and **Undo** to get them back as they were. Draw the finger sideways over a room to change the strength of the lamps that are lit, to the right for more. In a dark room it lights those that can be dimmed. Hold the room to open it, where each lamp has a slider, or press the menu key on a keyboard. **Home** brings the usual picture back, and so do two minutes without a touch. A home without lamps in its rooms does not have the button. A Home of your own has none of these buttons.
- **Machines**, beside Lights, shows the washing machine, the dryer, the dishwasher, the oven and the 3D printer in their rooms: how long each has left, or that it is done, paused, not running or not responding. Press the room to open it. A machine is shown when it can tell Home Assistant how long it has left and its device has an area that is a room in the house.
- **Clean**, beside them, sends the robot vacuum to the rooms you choose: press them in the picture, each gets a tick, and then press the button below. Rooms that share an area are cleaned together. While the robot is out you can pause it or send it home, and the room it is in says **Cleaning** when the robot tells. With two robots each gets its own rooms. The button is there when the robot can clean by area (Home Assistant 2026.3 or later) and you have connected its rooms to your areas: open the robot under Settings, Devices & services, Entities, and choose the areas in its settings.
- What needs somebody, the rows at the top of the list, also has a sign in its room in the picture, so that you see where to go. The eye on the row, **Show in the house**, zooms the picture in to that room. Press it again for the whole house, or wait two minutes. The sign is shown when the thing or its device has an area that is a room in the house. Lights, Machines and Clean show only their own signs.
- **While you were away** gathers at most five things that happened since you left.
- A row such as an unlocked door has its button beside it. **Remind me later** puts it off for an hour, until the evening or until tomorrow morning.
- The box of a lamp, a cover or a lock has **Why?** for administrators, with the short answer to what turned it on.
- **Lighting** shows the scene that is on, with one slider for all its lamps.
- Every sheet can be pulled down with a finger, or closed with **Close**.

A home without a picture says so, and an administrator gets a button to the 3D view.

## Settings of the whole dashboard

Edit the dashboard and open the card. These are the ones that are most often changed:

| Setting | What it does |
|---|---|
| **Camera on Home** and **Calendars** | Empty at first, because guests can see a screen on the wall |
| **Bins and parcels** | Empty at first. Bin collection takes a calendar with the days for collection, and Parcels a sensor with the number of parcels. The editor says which integration makes one, and whether your home has it |
| **Doorbell** | Shows the camera when [someone rings](docs/SECURITY.md#when-someone-rings) |
| **Guest mode** and **Babysitter mode** | The switches that [hide what is private](docs/SECURITY.md#guests-can-see-a-wall) |
| **Light scenes** | The two first get a button of their own |
| **Main fuse**, or **Main breaker** in the US and Canada | Shown when the meter tells the current of three phases, two legs or one phase. **Electricity** then says how near each phase is to the fuse. The sizes are those of your country |
| **Layout of Home** | [Overview or Full picture](#the-house-over-the-whole-page) |
| **When nobody is near** | Large text after a minute, to be read from three metres |
| **Choose the rows myself** | Your own names, order and pages under **More**. A group of more than eight rows is one line that opens |
| **Your own cards** | [Pages of your own](#cards-of-your-own) under **More**, with cards from Home Assistant or HACS |
| **Only function** | A [calm, dark screen](#only-function) |

A washing machine, a dishwasher, an oven or a 3D printer that runs is the first row on Home, with the time that is left and when it is done. The row is gone when the machine is. It needs a machine that tells Home Assistant when it is done. In a Home of your own, add **Machines running now**.

Press the row of the parcels on Home to see which they are: the sender, when each one comes, where to collect it and a button to track it. This needs a parcel integration that tells it, such as PostNord. With only a number you see the number.

### The house over the whole page

**Full picture** under **Layout of Home** lets the house fill Home, with the cards on top of it. **Hide cards** puts them away on that screen, and then one line at the top still says how the home is: press it to get the cards back. They come back by themselves when an alarm goes off or the connection is lost. The row below the house is then the only menu on Home. On a tablet or a computer the picture is there at once, and after a few seconds the 3D view takes its place, seen from the same spot. A screen that is too slow for 3D keeps the picture, and tries again after a week.

The temperatures on the rooms fade away eight seconds after the last touch, so that the house can be seen. Touch the screen, or move the pointer over it, and they are back. A room where something is wrong keeps its sign.

On a phone held upright the house goes from edge to edge, with the cards below it. A phone lying down keeps the overview, and so does a home without a picture and a Home of your own.

The setting is for every screen (`home_layout: picture`). Each screen can choose for itself under **More**, **Settings**.

### Cards of your own

Under **Your own cards** in the editor you can add pages with any card from Home Assistant or HACS. Each page has a name and an icon, and gets a row under **More**.

1. Choose **Add a page** and give it a name.
2. Choose a card in the list and then **Add the card**, or paste the YAML of one you already have. Home Assistant shows it in the code editor of the card.
3. Change the order with the arrows.

A card that is missing or breaks shows its name and what was wrong. The rest of the page works. The size of a card follows its `grid_options`, as in a section in Home Assistant.

The pages are not shown in guest mode or babysitter mode unless you turn that on for a page. Windowlit cannot know what a card from somebody else shows.

## The quick card in YAML

The quick card shows the rooms, the status of the home and up to six actions.

```yaml
type: custom:windowlit-quick-card
title: Home
view3d: /windowlit
actions:
  - light.living_room
```

The 3D buttons open the Windowlit page in the sidebar, `/windowlit`. Set `view3d` only if your 3D card is on another page.

Tap a room to see its lights, dim them, turn the room on or off, or open the room in 3D. Zoom in and the picture gets sharp where you look, when it has been drawn with version 1.0.19 or later. A card added from the card picker shows a picture of the room above its lights; in YAML, add `image: { room_sheet: picture }`. The picture is a plain plan of the lowest floor in your drawing. An administrator can create a picture from the 3D model under **Settings → Screen → Quick card picture → Update the quick card picture** in the 3D card. All settings are in [layout and sections](#quick-card-layout-and-sections).

![The quick card in the evening: the house from above with its lit rooms and lamps, the rooms upstairs as buttons, the status of the home and three actions](images/quick-card.webp)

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

In **Plan** every lamp has a dot: filled when it is on, a ring when it is off or not responding. A room has one sign with its name and its temperature. In a small room there is only one of them.

With **+**, or two fingers, you come closer to the rooms. On a computer, pinch on the touchpad, or hold Ctrl and turn the mouse wheel. Tap a room for its lights and what else is in it:

![The quick card zoomed in on the living room and the kitchen: every lamp has a dot to tap](images/quick-card-zoom.webp) ![A room on the quick card: the living room with its lights, each with a switch of its own](images/quick-card-room.webp)

### Only the house

Everything on top of the picture can be turned off in the card editor under **Image**, one thing at a time, or all at once with **Only the house**. In YAML, list what to hide, or write `hide: all`:

```yaml
image:
  names: false          # room names
  weather: false        # weather, sun and moon
  weather_chip: false   # weather text
  hide: [open_3d, view_buttons, lamp_button, names_button, zoom_buttons, lamp_dots, room_signs, motion_dots, temperatures, latest_event, people, climate, warnings]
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

## Adjust a light

The adjustment card controls **real Home Assistant lights**, even beside a simulated 3D card. Replace the example ID before saving.

```yaml
type: custom:windowlit-adjust-card
room: light.desk
```

Turn on a dimmable light first. Use **+** and **−** or the slider to change the brightness in steps of 10 %, up to 50 % brighter or dimmer than the starting level. **Reset to the scene** returns to that level.

`room` takes a light or a light group, not an area name. Without `room` the card adjusts all light groups. If you have no light groups, choose a single light.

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
