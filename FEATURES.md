# Features

Windowlit has 45 features. This list shows what each one does, where you turn it on or off, and whether it is on from the start on a phone, a tablet and a computer.

- **Layers** is the button on top of the 3D view. It changes what you see in the picture on this screen.
- **Settings** is the gear button on top of the 3D view.
- **Check** and **Tools** features are available on every screen, so their columns say "yes". You can hide a tool on one screen under **Settings → Advanced → Hide tools on this screen**.
- **Admin** means that only Home Assistant administrators get the feature.
- "Cost" is the load on a slow device such as a wall tablet.

To lock a feature on or off in one card, use its ID in the card's YAML, for example `features: { weather: false }`. The ID is in the last column.

Some features need something to show: a matching device, a garden, or data from your own house file. If they have nothing to show, they are hidden. With a house you drew yourself, **Plants – names and info** needs a `plants.json` in `/config/windowlit/data` (see [PLANTS.md](PLANTS.md)), and **Season** is not used for an apartment.

## Overview

| Feature | What it does | Where | Cost | Phone | Tablet | Computer | ID |
|---|---|---|---|---|---|---|---|
| Is everything OK? | Unlocked, open, lit without motion, batteries, devices not responding – in plain words below the house and in 3D. | Check | light | yes | yes | yes | `everythingOk` |
| Home/away | Who is home and whether the car is home. Rooms with motion glow faintly for a while (not who). | Check | light | yes | yes | yes | `atHome` |
| Find | Search for a room, a thing, a light or a sensor – the camera flies there and marks it. Shows only what the profile may see. | Tools | light | yes | yes | yes | `find` |
| Walk around | Stand in the house at eye level and walk between the rooms: tap where you want to go (or W A S D/arrows), drag to look, choose a room under Go to. Mini map in the corner, and look at a light to turn it on or off. Full walls and ceilings while you walk. | Tools | average | yes | yes | yes | `ga` |
| Bus on the street | The next bus from the stop, and the bus rolling onto the street at departure. Admins can draw the bus route and stop in 3D. | Check | average | yes | yes | yes | `bus` |
| Robots | The vacuum where it is right now, the room it is cleaning and the track from the run – and the mower's state (in winter storage, mowing, error). Nothing is controlled. | Check | light | yes | yes | yes | `robots` |
| Pets | Your dog or cat in the 3D view, in the room or on the plot where its sensors say it is: a flap, a room sensor or GPS. An administrator adds the pets in the Pets row. | Layers | light | off | off | off | `pets` |
| Devices on the map | The "Show:" row – lights, locks, sensors etc. as symbols and a list. | Layers | average | on | on | on | `show` |
| Shortcuts to places | Buttons that fly to your rooms and outdoor areas. | Tools | light | yes | yes | yes | `places` |
| Idle and doorbell | For the wall tablet: after 2 minutes without a tap it goes back to the start view. From 22 to 06 the screen is dimmed and the first tap only wakes it. When the doorbell rings the camera is shown for 30 seconds. | Settings → Screensaver | light | off | on | off | `idle` |
| Rotate the house when idle | The house rotates slowly while the screen is idle. Needs Idle and doorbell. Stands still at night and when reduced motion is chosen. | Settings → Screensaver | heavy on a tablet | off | off | off | `vilavrid` |
| Open doors and windows | An open door or window gets a coloured surface in the opening and the sign Open. Only in the new design. | Layers | light | on | on | on | `isOpen` |
| Good night | The Good night button: the rooms turn off one at a time and the camera follows. On a child's screen only the child's room. | Settings → Screensaver | light | off | off | off | `goodnight` |
| Babysitter panel | Big buttons for the rooms' lights, the TV and Find. Started by the Babysitter profile. | Settings → Screen → Profile | light | off | off | off | `barnvakt` |

## Time

| Feature | What it does | Where | Cost | Phone | Tablet | Computer | ID |
|---|---|---|---|---|---|---|---|
| Time travel | What happened? Drag back in time (24 h, 7 days or any day): lights, doors, locks and motion as they were, events in a list – and the sun and shadows on any day. | Tools | average | yes | yes | yes | `time` |
| Patterns → automation (admin) | Looks for habits in 14 days of history (e.g. the hall light turns on weekdays at 06:40) and opens HA's automation editor pre-filled. Nothing is saved until you save in HA. | Tools | light | yes | yes | yes | `pattern` |

## Climate

| Feature | What it does | Where | Cost | Phone | Tablet | Computer | ID |
|---|---|---|---|---|---|---|---|
| Weather | Rain and snowfall, trees moving in the wind, cloudiness and the outdoor temperature on the facade. | Layers | heavy on a tablet | off | on | on | `weather` |
| Indoor climate | Temperature and humidity in every room. The Heat map button colours the floors by temperature, with the figure in every room. | Check | light | yes | yes | yes | `climate` |
| Power right now | How much the house uses now, the electricity price and which appliances use power – with the power in 3D. | Check | light | yes | yes | yes | `energy` |

## Security

| Feature | What it does | Where | Cost | Phone | Tablet | Computer | ID |
|---|---|---|---|---|---|---|---|
| Cameras | Where the cameras are and what they see: a cone on the ground when you open the list, or when the camera sees a person, a vehicle or an animal. Follows Time travel. Picture and live for admins only. | Check | light | yes | yes | yes | `cameras` |

## Garden and plants

| Feature | What it does | Where | Cost | Phone | Tablet | Computer | ID |
|---|---|---|---|---|---|---|---|
| Plants – names and info | Plants on the map: trees, shrubs and beds with names, rings, info and moving. Turn off if the view gets slow. | Layers | heavy on a tablet | on | on | on | `plants` |
| Plot boundary | The property line from the land survey with boundary markers in the corners. The ground outside the plot becomes striped and what stands there gets a sign. | Layers | light | off | off | off | `plotBoundary` |
| The lawn | The robot mower's map: where the lawn actually is and the exclusions the mower drives around – the same map as in the garden map. | Layers | light | off | off | off | `lawn` |

## Planning and setup

| Feature | What it does | Where | Cost | Phone | Tablet | Computer | ID |
|---|---|---|---|---|---|---|---|
| Zigbee devices | The Zigbee button: where the devices are. | Layers | average | off | off | off | `zigbee` |
| Curtain and cover | The curtain and the hot-tub cover follow their entity. | Layers | light | on | on | on | `rorligt` |
| Move lights (admin) | The button for moving lights and fixtures. | Tools | light | yes | yes | yes | `relocateLamps` |
| The network (Wi-Fi, Zigbee, Z-Wave and Matter) (admin) | The Network button: the Wi-Fi access points in 3D, how they connect and how strong the link is, which devices go through which – and advice on what would improve. Where the router has sensors for it, the lines are thicker the more goes through them. The Zigbee, Z-Wave and Matter networks are reached from the same button when the home has them. Read only, nothing in the networks is changed. | Layers | light | off | off | on | `network` |
| Sensor planning (admin) | Where the house lacks sensors: water points without a leak sensor, openings without a door/window sensor and rooms without a thermometer – a shopping list and markers in 3D. Camera coverage: what the cameras see and don't see, and suggestions for new camera places. | Layers | light | off | off | on | `sensors` |
| Measure and rethink | Measure distance and height between two points in 3D. Admins can also make drafts (Rethink): move, rotate, remove and add furniture and things without changing the house. | Tools | light | yes | yes | yes | `planera` |
| Objects | Furniture and things as in reality: add from the kit (sofa, table, bed, shelf, lights …) with your own sizes and colours, replace or hide the model's furniture. Add lamp searches models from Govee and Zigbee2MQTT. Everyone sees the objects; only admins can change them (Add object, Edit objects). | Tools | light | yes | yes | yes | `items` |
| House drawer (admin) | Give the rooms your own names and link them to HA's areas – or draw your own house on a grid (walls and rooms in metres) that is shown in 3D instead of the model. | Tools | light | yes | yes | yes | `designer` |
| File and export | Save the house as a 3D file (.glb), a drawing with measures or a twin file (.json) under Plan → File and export. | Tools | light | yes | yes | yes | `export` |

## Appearance

| Feature | What it does | Where | Cost | Phone | Tablet | Computer | ID |
|---|---|---|---|---|---|---|---|
| Real sun | The sun where it is right now, in the right direction – light and shadows fall as in reality. | Layers | light | on | on | on | `sun` |
| Season | Choose now, spring, summer, autumn or winter: the grass, the leaves, the snow and the sun's path adapt. A sign says clearly when it is not the current state. | Layers | light | off | off | on | `season` |
| Help text | The line below the view about how to rotate and zoom. | Settings → Appearance | light | on | on | on | `tips` |
| Room names in the view | The rooms' names, how many lights are on and the temperature as text in the 3D view. Outdoors one line for the whole house. At most eight at a time. | Layers | light | on | on | on | `roomName` |
| Show only when … | Objects that show or come alive from an entity: the Christmas tree at Christmas, the fridge opening, the stove glowing. Rules in YAML: visa_nar, levande. | YAML | light | on | on | on | `visanar` |
| Compass | A small compass in the corner of the view that shows where north is and follows the camera. Tap it and the view turns so that north is up. | Layers | light | on | on | on | `compass` |
| See through walls | Indoors and close up, the walls between you and the room fade away so that the room shows. Not while you place or furnish. | Layers | average | on | off | on | `throughWall` |
| The neighbourhood | The neighbouring houses with facades, roofs and hedges as in reality, and street lights that turn on at dusk. | Layers | average | off | on | on | `surroundings` |
| Trees and bushes | The garden's trees and thujas with real shapes, and the pine and spruce forest around the plot as on the satellite image. The leaves follow the season and the conifers get snow on their branches. | Layers | average | off | on | on | `tree` |
| Photo mode | A view for sharing: free camera, focal length, depth of field, pictures up to 4K and a short film where the camera flies around the house or through your own views. The buttons do not show in the picture. | Tools | average | yes | yes | yes | `photo` |
| Custom surfaces | Floors, walls, facade, roof and furniture with your own material or a photo you take (Take a photo). Everyone sees the surfaces; only admins can change them with the Change surfaces button. | Tools | light | yes | yes | yes | `surfaces` |
| Picture mode | Pictures of the house (day, dusk and night, five views) with tappable lights and doors instead of 3D – for tablets that can't keep up. Turns on by itself when 3D is slow; Show 3D goes back. | Settings → Appearance | light | on | on | off | `bildlage` |
| Performance meter (admin) | Frames/s, draw calls and triangles in a corner – for measuring on the tablet. | Settings → Advanced | light | off | off | off | `prestanda` |
