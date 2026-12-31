# Windowlit

Your home in 3D in Home Assistant. Ask a light why it came on, go back to see the house as it was yesterday, and see at a glance which door is open and what needs you.

**[Try it in your browser](https://alexanderroseen.github.io/Windowlit/)**, without installing anything. It is best on a computer.

![A made-up two-storey house in Windowlit, from daylight on the left to night on the right, where the windows light up](images/house-day-to-night.webp)

You draw the house yourself, or start from a made-up one. No CAD file is needed. Everything in the pictures is a made-up home called `show-home`, and you can [try it](DEMO.md) without touching a real light.

- **See your home.** Lights, doors, warmth and weather, where they are in the house.
- **Understand your home.** Ask a light **Why?** and see what turned it on. Drag [Time travel](docs/3D-VIEW.md) back to see the house as it was at 14:15 yesterday.
- **Shape your home.** Draw the rooms, furnish them, and try a new sofa or another wall colour before you buy.

[Try it](https://alexanderroseen.github.io/Windowlit/) · [Install](#install) · [Draw your first room](#draw-your-first-room) · [All guides](docs/README.md)

## A day at home

### Morning

[Home on the phone](DASHBOARD.md#the-whole-dashboard-as-one-card) says what is open, what is on and what the weather does. **Before you go** gathers what is left to lock and turn off.

![Home on a phone in the morning: an open bedroom window, the house from above with the temperature of each room, and the lights that are on](images/home-phone.webp)

### Away

**Check** says in plain words what needs you: a door that is open, a room that is getting cold, a battery that is low. Tap a line and the house shows you where.

![Check: the terrace door is open and the front door unlocked, and both are marked in the house](images/check.webp)

[Doors, cameras and guests](docs/SECURITY.md) · [Climate and energy](docs/CLIMATE-AND-ENERGY.md) · [The electric car](docs/CLIMATE-AND-ENERGY.md#the-electric-car)

### Evening

Tap a room in the picture and turn on its lights. They light up in the house as they do at home.

![The living room in the evening: its lights, their brightness and the heat pump beside the house in 3D](images/room.webp)

You can also walk around in it at eye level, and see how the light falls.

![Walking around at eye level: the living room in the evening](images/walk-around.webp)

[The house in 3D](docs/3D-VIEW.md) · [The sun on a day](docs/3D-VIEW.md#the-sun-on-a-day)

### Night

**Good night** shows what is still open, unlocked or on, and turns off the rest when you say so. The tablet on the wall becomes a calm picture of the house, with the clock and the next bus.

![The screensaver: the house in the evening with a clock, the weather and when the washing is done](images/screensaver.webp)

[Wall tablet and screensaver](SCREENSAVER.md) · [Only function, a calm screen](DASHBOARD.md#only-function)

## Make it yours

Draw walls, doors and windows, furnish the rooms and link things to your own devices. A wall can be glass, the front door can look like yours, and the garden has its deck, hedges and trees. Or let an AI assistant draw from your floor plan.

![The drawing tool with the ground floor of the example house, its rooms and their sizes](images/house-planner.webp)

Choose between fourteen colour themes, or make one from a colour of your own. Five of the fourteen follow light and dark, one is always light and the others are always dark.

![The same house in the six themes: Graphite, Focus, Neon, Birch, Terracotta and Sketch](images/colours.webp)

[Draw your home](HOWTO-DRAWING.md) · [Walls, doors, floors and roof](docs/WALLS-AND-ROOF.md) · [The plot](docs/PLOT.md) · [Furniture and things](docs/FURNISH.md) · [Colours and themes](docs/COLOURS.md) · [Every feature](FEATURES.md)

## More to discover

- **The garden.** Every plant on a map, with what to do this month and how many hours of sun it gets. [Plants and the garden map](PLANTS.md)
- **Ride along with the robot vacuum.** See your home from the floor while it cleans. [The robot vacuum and the mower](docs/3D-VIEW.md#the-robot-vacuum-and-the-mower)
- **What the cameras see.** A cone on the ground for each camera, and the places that none of them covers. [Cameras](docs/SECURITY.md#cameras)
- **The Wi-Fi and Zigbee in your house.** Weak links, and what would happen if you moved an access point. [Networks](NETWORK.md)
- **A more even temperature.** Which rooms are too warm or too cold, and what to turn. [The heat balance](docs/CLIMATE-AND-ENERGY.md#the-heat-balance)

![The garden map: every plant of a made-up garden as a marker around the house](images/garden-map.webp)

> Back up Home Assistant before upgrading. [Report an issue](https://github.com/alexanderroseen/Windowlit/issues) with your Home Assistant version, browser and steps to reproduce it. Remove private names, addresses and credentials first.

## Install

You need Home Assistant 2025.1.0 or later and an administrator account.

**Home Assistant 2026.11 or later** has the [Marketplace](https://www.home-assistant.io/integrations/marketplace/) built in. It used to be called HACS.

1. Go to **Settings → Marketplace** and search for **Windowlit**.
2. If the search is empty, choose **Add from link** at the top, enter `https://github.com/alexanderroseen/Windowlit` and select **Add**. You may be asked to connect GitHub first.
3. Open Windowlit and select **Install**. Restart Home Assistant.

**An earlier Home Assistant** needs [HACS](https://www.hacs.xyz/). Open its three-dot menu → **Custom repositories**, add the same address with the type **Integration**, choose **Download** and restart Home Assistant.

Then, in both cases:

4. Go to **Settings → Devices & services → Add integration**. Select **Windowlit** and confirm. There is nothing to fill in.
5. Reload the browser page. **Windowlit** is now in the sidebar. Open it: you see a furnished example home until you draw your own. Its lights are made up: turn them on and off as you like, nothing in your home changes.

**By hand:** copy the folder `custom_components/windowlit` from this repository to `/config/custom_components/windowlit`, then restart Home Assistant and continue with step 4.

**After an update:** restart Home Assistant and reload the page.

## Draw your first room

Use a computer if you can. The drawing area is easier to use with a mouse. You must be signed in as an administrator.

1. **Prepare a light.** Pick one light that is safe to switch. In Home Assistant, check that it works and that it belongs to an area. It must be a `light.*` entity, not a switch and not a light group. Windowlit uses the area of the entity first and the area of its device second.
2. **Open the drawing tool.** Open **Windowlit** in the sidebar. Below the picture, choose **Design**, then **Draw the house** in the list. The window **Drawing tool** opens.
3. **Add a room.** Find **Start from …** (open it if it is closed). Under **Start with a rectangle**, enter **Width** and **Depth** in metres (the fields start at 10 and 8). Choose **Add the rectangle**. You get four walls and one room, and the room is selected.
4. **Link the room.** Under **Selected**, enter a **Name**. A room with the same name as an area in Home Assistant is linked to it by itself. Otherwise set **Area in HA** to the area of your light. An area can be linked to one room only.
5. **Save.** Tick **Show my drawing in 3D (on all screens)** at the bottom and choose **Save the drawing**. Your drawing now replaces the example home on all screens. You are asked if you want to furnish it now: choose **Later**.
6. **Turn on the light.** Choose **Control** below the picture and tap your room. Use the switch next to the light, or **Turn on all**. This controls the real light.
7. Reload the page. The room and its light should still be there.

Have you sorted your home into areas already? Then choose **Draw rooms from my areas …** in step 3 instead, and get [every room at once](HOWTO-DRAWING.md#start-from-your-areas).

Next: [draw more rooms](HOWTO-DRAWING.md) and [add furniture](docs/FURNISH.md).

### If something is missing

| What you see | What to do |
|---|---|
| "No lights in the room." | Check in Home Assistant that the light is in an area. Then open **Design → Draw the house → Rooms**, check **Area in HA** and choose **Save the rooms**. |
| A light is in no room, or in the wrong one | Open **Explore → [Things without a room](docs/3D-VIEW.md#things-without-a-room)**, or tap the light and choose **Change room …**. |
| The area is not in the list | Create the area in Home Assistant, give the light that area and reload the page. |
| No **Design** tools | You are not signed in as an administrator. Ask one to draw the home. |
| Still the example home | Open the drawing again, tick **Show my drawing in 3D (on all screens)** and save. |
| Still a demo home in the sidebar | Go to **Settings → Devices & services → Windowlit → Configure**. Continue to the step **Sidebar** and set **Home or data source** to **Automatic**. Complete all steps and reload the page. |
| Still a demo home on a dashboard | Remove `dataSource: demo` and `demo` from that card. |
| "Custom element doesn't exist" | Check that Windowlit is listed under Devices & services. Restart Home Assistant and reload the page. Do not add the scripts as resources by hand. |

![The same house as a plan from above, with the lit rooms marked](images/2d-plan.webp)

## Add a card to a dashboard

The sidebar page works without a dashboard. To add a card, edit a dashboard, choose **Add card → Manual**, paste the YAML and save. What you can set for each one is in [The cards and their settings](DASHBOARD.md#the-cards-and-their-settings).

```yaml
type: custom:windowlit-card
```

| Card type | Use it to |
|---|---|
| `custom:windowlit-card` | Draw your home, explore it in 3D or switch to the plan from above. |
| `custom:windowlit-quick-card` | Check rooms and lights at a glance on a small screen. See [below](#the-quick-card). |
| `custom:windowlit-dashboard-card` | Home, rooms, lighting and everything else on one page. See [DASHBOARD.md](DASHBOARD.md#the-whole-dashboard-as-one-card). |
| `custom:windowlit-adjust-card` | Fine-tune the brightness of lights. See [below](#adjust-a-light). |
| `custom:windowlit-plant-map` | Show your plants on a garden map. See [PLANTS.md](PLANTS.md). |
| `custom:windowlit-zigbee-map` | List Zigbee devices with link quality. See [NETWORK.md](NETWORK.md#find-a-zigbee-device). |

![The 3D card on a phone: the house above, the rooms with lights on below](images/phone.webp)

### The quick card

The quick card shows the rooms, the status of the home and up to six actions.

```yaml
type: custom:windowlit-quick-card
title: Home
view3d: /windowlit
actions:
  - light.living_room
```

The 3D buttons open the Windowlit page in the sidebar, `/windowlit`. Set `view3d` only if your 3D card is on another page.

Tap a room to see its lights, dim them, turn the room on or off, or open the room in 3D. Zoom in and the picture gets sharp where you look, when it has been drawn with version 1.0.19 or later. A card added from the card picker shows a picture of the room above its lights; in YAML, add `image: { room_sheet: picture }`. The picture is a plain plan of the lowest floor in your drawing. An administrator can create a picture from the 3D model under **Settings → Screen → Quick card picture → Update the quick card picture** in the 3D card. All settings are in [DASHBOARD.md](DASHBOARD.md#quick-card-layout-and-sections).

![The quick card in the evening: the house from above with its lit rooms and lamps, the rooms upstairs as buttons, the status of the home and three actions](images/quick-card.webp)

### Adjust a light

The adjustment card controls **real Home Assistant lights**, even beside a simulated 3D card. Replace the example ID before saving.

```yaml
type: custom:windowlit-adjust-card
room: light.desk
```

Turn on a dimmable light first. Use **+** and **−** or the slider to change the brightness in steps of 10 %, up to 50 % brighter or dimmer than the starting level. **Reset to the scene** returns to that level.

`room` takes a light or a light group, not an area name. Without `room` the card adjusts all light groups. If you have no light groups, choose a single light.

## Settings

There is nothing you must set. Language, the sidebar page, which weather or lock to use, robot maps and a 3D model of your own are in [Settings of the integration](docs/SETTINGS.md).

## Remove Windowlit

Removing Windowlit never deletes your home. Your drawing, 3D models, pictures and settings stay in Home Assistant, and your home is back as it was if you add Windowlit again.

1. Remove the Windowlit cards from your dashboards. A card that is left shows "Custom element doesn't exist".
2. Go to **Settings → Devices & services → Windowlit**, open the three-dot menu and choose **Delete**. The sidebar entry disappears at once. Pages that are already open keep the card until you reload them, but nothing more can be saved.
3. In the Marketplace, open Windowlit, choose **Uninstall** in the three-dot menu (**Remove** in HACS) and restart Home Assistant. The restart closes the addresses that Windowlit used.

To switch Windowlit off for a while, choose **Disable** in step 2 instead.

This is left in your Home Assistant configuration folder:

| Where | What |
|---|---|
| `/config/.storage/windowlit` | The drawing, furniture, object links and choices for all screens |
| `/config/.storage/windowlit.changes` | The latest changes, with **Save only what changed**. It belongs together with `windowlit` |
| `/config/.storage/windowlit.before_changes` | Your home as it was when that setting was first used |
| `/config/.storage/windowlit.lights_rest` | The lamps outside that are off for a while and come back by themselves. Empty most of the time |
| `/config/.storage/windowlit.area_map` | The map of the area, if you have fetched it. It can be fetched again |
| `/config/.storage/windowlit.settings` | The settings from Devices & services |
| `/config/windowlit/data` | Your own house files and pictures |
| `/config/windowlit/files` | Uploaded 3D models |
| `/config/windowlit/.data_key` | The private address of your files |

Each browser also remembers a few choices of its own until you clear its site data.

To delete your home for good, make a backup, follow the steps above, restart Home Assistant and then delete the files and the folder in the table. This cannot be undone without the backup. To keep your home but start with fresh settings, delete only `windowlit.settings`.

## Limits, privacy and security

- The 3D view needs browser graphics support. If it feels slow, try **Plan** or the quick card.
- Only administrators can change the drawing, objects and shared settings.
- **Map** over the house shows the area around it. An administrator is asked first, then Home Assistant fetches the map once from OpenFreeMap and keeps it. The map server is told roughly where the home is, within about 150 km. The screens never ask it themselves.
- **Rain radar** and lightning on the map are fetched by Home Assistant after the same yes, and only while somebody looks. SMHI, EUMETNET OPERA, NOAA and DMI are asked for a whole country or continent and not told where the home is. MET Norway is told it to about a kilometre, in the Nordic countries only. RainViewer is asked only if an administrator chooses it.
- **Fetch the neighbourhood** and **Start from the map** in the drawing tool are optional. They send a rounded map area around your Home Assistant location to an external OpenStreetMap service. Nothing is sent until an administrator confirms.
- Everything in `www` can be read without signing in. Keep personal files in `/config/windowlit/data` instead.
- Files in that folder have a secret address that every signed-in user can get. Anyone with the address can read the files without signing in, so keep it out of logs and screenshots. To change the address, delete `/config/windowlit/.data_key` and restart Home Assistant.
- MQTT passwords in dashboard YAML can be read by anyone who can see that dashboard. Use a separate account with few rights. See [MQTT.md](MQTT.md).
- Behind a proxy with a Content-Security-Policy, allow the Home Assistant WebSocket and your model and image addresses. Check that inline styles still work before you tighten `style-src`. Windowlit does not set this policy.

## License

Windowlit is distributed under the [MIT license](LICENSE). See [third-party notices](THIRD-PARTY.md) for bundled libraries.
