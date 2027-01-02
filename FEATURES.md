# Features

Windowlit has 54 features. This list shows what each one does, where you find it, and whether it is on from the start on a phone, a tablet and a computer. **Tap a name to read how to use it.**

- **Layers** is the button on top of the 3D view. It changes what you see in the picture on this screen.
- **Settings** is the gear button on top of the 3D view.
- **Check**, **Explore** and **Design** are the tabs beside the picture, and **Search** is the button on top of it. What is there is available on every screen, so the columns say "yes". You can hide a tool on one screen under **Settings → Advanced → Tools on this screen**.
- **Admin** means that only Home Assistant administrators get the feature.
- "Cost" is the load on a slow device such as a wall tablet.

To lock a feature on or off in one card, use its ID in the card's YAML, for example `features: { weather: false }`. The ID is in the last column.

Some features need something to show: a matching device, a garden, or data from your own house file. If they have nothing to show, they are hidden. With a house you drew yourself, **Plants – names and info** needs a `plants.json` in `/config/windowlit/data` (see [PLANTS.md](PLANTS.md)), and **Season** is not used for an apartment.

## Overview

| Feature | What it does | Where | Cost | Phone | Tablet | Computer | ID |
|---|---|---|---|---|---|---|---|
| [Is everything OK?](docs/3D-VIEW.md#see-that-all-is-well) | Unlocked, open, lit without motion, batteries, devices not responding – in plain words below the house and in 3D. | Check | light | yes | yes | yes | `everythingOk` |
| [Home/away](docs/3D-VIEW.md#see-that-all-is-well) | Who is home and whether the car is home. Rooms with motion glow faintly for a while (not who). | Check | light | yes | yes | yes | `atHome` |
| [Find](docs/3D-VIEW.md#find-your-way) | Search for a room, a thing, a light or a sensor – the camera flies there and marks it. Shows only what the profile may see. | Search | light | yes | yes | yes | `find` |
| [Walk around](docs/3D-VIEW.md#explore) | Stand in the house at eye level and walk between the rooms: tap where you want to go (or W A S D/arrows), drag to look, choose a room under Go to. Mini map in the corner, and look at a light to turn it on or off. Full walls and ceilings while you walk. | Explore → Walk around | average | yes | yes | yes | `ga` |
| [Bus on the street](docs/3D-VIEW.md#the-bus-on-the-street) | The next bus from the stop, and the bus rolling onto the street at departure. Administrators can draw the bus route and stop in 3D. | Check | average | yes | yes | yes | `bus` |
| [Robots](docs/3D-VIEW.md#the-robot-vacuum-and-the-mower) | The vacuum where it is right now, the room it is cleaning and the track from the run – and the mower's state (in winter storage, mowing, error). Nothing is controlled. | Check | light | yes | yes | yes | `robots` |
| [Pets](docs/3D-VIEW.md#choose-what-is-shown) | Your dog or cat in the 3D view, in the room or on the plot where its sensors say it is: a flap, a room sensor or GPS. An administrator adds the pets in the Pets row. | Layers → Pets | light | off | off | off | `pets` |
| [Music between the rooms](docs/3D-VIEW.md#music-between-the-rooms) | Soft waves round a speaker or a TV that plays, where it stands. They are stronger when the volume is higher. Speakers that play the same in a group have a trail from the one that leads to the others. The panel says the same in words, and a tap there opens the player. The waves follow the volume, not the beat, and what is played is not shown. | Layers → Music between the rooms | light | off | off | off | `music-trails` |
| [Devices on the map](docs/3D-VIEW.md#choose-what-is-shown) | The "Show:" row – lights, locks, sensors etc. as symbols and a list. | Layers → Devices | average | on | on | on | `show` |
| [Shortcuts to places](docs/3D-VIEW.md#find-your-way) | Buttons that fly to your rooms and outdoor areas. | Search | light | yes | yes | yes | `places` |
| [Idle and doorbell](SCREENSAVER.md#for-a-normal-card-on-a-wall-tablet) | For the wall tablet: after 2 minutes without a tap it goes back to the start view. From 22 to 06 the screen is dimmed and the first tap only wakes it. When the doorbell rings the camera is shown for 30 seconds. | Settings → Screensaver | light | off | on | off | `idle` |
| [When something happens](docs/SECURITY.md#when-something-happens) | The camera in the corner for 15 seconds when a gate opens, the car comes home or a parcel lies outside, and a line of text for as long as it is so. What is shown is chosen for the whole home under Your home. | Settings → Your home | light | on | on | on | `event-view` |
| [Rotate the house when idle](SCREENSAVER.md#for-a-normal-card-on-a-wall-tablet) | The house rotates slowly while the screen is idle. Needs Idle and doorbell. Stands still at night and when reduced motion is chosen. | Settings → Screensaver | heavy on a tablet | off | off | off | `vilavrid` |
| [Open doors and windows](docs/SECURITY.md#doors-windows-and-locks) | An open door or window gets a coloured surface in the opening and the sign Open. Only in the new design. | Layers → Open | light | on | on | on | `isOpen` |
| [Good night](docs/SECURITY.md#good-night-and-before-you-go) | The Good night button: the rooms turn off one at a time and the camera follows. On a child's screen only the child's room. | Settings → Screensaver | light | off | off | off | `goodnight` |
| [Babysitter panel](docs/3D-VIEW.md#a-screen-for-a-child-a-guest-or-a-wall) | Big buttons for the rooms' lights, the TV and Find. Started by the Babysitter profile. | Settings → Screen → Profile | light | off | off | off | `barnvakt` |

## Time

| Feature | What it does | Where | Cost | Phone | Tablet | Computer | ID |
|---|---|---|---|---|---|---|---|
| [Time travel](docs/3D-VIEW.md#explore) | What happened? Drag back in time (24 h, 7 days or any day): lights, doors, locks and motion as they were, events in a list – and the sun and shadows on any day. | Explore → Time travel | average | yes | yes | yes | `time` |
| [Patterns → automation (admin)](docs/3D-VIEW.md#change-the-home) | Looks for habits in 14 days of history (e.g. the hall light turns on weekdays at 06:40) and opens HA's automation editor pre-filled. Nothing is saved until you save in HA. | Design → Automation | light | yes | yes | yes | `pattern` |
| [Sensor and light → automation (admin)](docs/3D-VIEW.md#change-the-home) | Tap a motion sensor, a door or a button in the house and then a light: the automation editor of Home Assistant opens, filled in. Also with two lists. Nothing is saved until you save there. | Settings → Advanced, then Design → Automation | light | off | off | off | `point-automation` |

## Climate

| Feature | What it does | Where | Cost | Phone | Tablet | Computer | ID |
|---|---|---|---|---|---|---|---|
| [Weather](docs/3D-VIEW.md#choose-what-is-shown) | Rain and snowfall, trees moving in the wind, cloudiness and the outdoor temperature on the facade. | Layers → Weather | heavy on a tablet | off | on | on | `weather` |
| [Aircraft](docs/3D-VIEW.md#choose-what-is-shown) | The five nearest aircraft that fly past, round the house in the direction and at the height above the horizon where they are seen from the home, with a thin line where they were. A sign says the airline, from and to, altitude and speed, and a tap tells the rest. Also in the screensaver. Needs a sensor in Home Assistant with a list of aircraft, such as the integration Flightradar24. Windowlit fetches nothing itself. Not with low picture quality. | Layers → Aircraft | average | off | off | off | `aircraft` |
| [Indoor climate](docs/CLIMATE-AND-ENERGY.md#temperature-and-air) | Temperature and humidity in every room. The Heat map button colours the floors by temperature, with the figure in every room. | Check | light | yes | yes | yes | `climate` |
| [Steam in the bathroom](docs/CLIMATE-AND-ENERGY.md#steam-in-the-bathroom) | Soft steam in a bathroom while its humidity is 70 % or more, as after a shower. The more humid, the more steam. Needs a humidity sensor in the room. | Layers → Steam in the bathroom | light | on | on | on | `bath-steam` |
| [Warmth and air](docs/CLIMATE-AND-ENERGY.md#warmth-and-air-between-the-rooms) | A calm arrow through an opening shows which way warm air goes: from the warmer room to the cooler, up an open stair, and out through a window that is open. It is wider when the difference is greater, and dashed when nobody knows if the door is open. A fan, an air purifier or a heat pump that runs shows where it blows. The panel says the same in words. An estimate from the thermometers, not a measurement. | Layers → Warmth and air | light | off | off | off | `air-trails` |
| [Power right now](docs/CLIMATE-AND-ENERGY.md#electricity-water-and-gas) | How much the house uses now, the electricity price and which appliances use power – with the power in 3D. | Check | light | yes | yes | yes | `energy` |

## Security

| Feature | What it does | Where | Cost | Phone | Tablet | Computer | ID |
|---|---|---|---|---|---|---|---|
| [Cameras](docs/SECURITY.md#cameras) | Where the cameras are and what they see: a cone on the ground when you open the list, or when the camera sees a person, a vehicle or an animal. Follows Time travel. Picture and live for administrators only. | Check | light | yes | yes | yes | `cameras` |

## Garden and plants

| Feature | What it does | Where | Cost | Phone | Tablet | Computer | ID |
|---|---|---|---|---|---|---|---|
| [Plants – names and info](PLANTS.md#plants) | Plants on the map: trees, shrubs and beds with names, rings, info and moving. Turn off if the view gets slow. | Layers → Plants – names and info | heavy on a tablet | on | on | on | `plants` |
| [Plot boundary](docs/PLOT.md#what-you-can-draw) | The plot boundary with boundary markers in the corners. The ground outside the plot becomes striped and what stands there gets a sign. | Layers → Plot boundary | light | off | off | off | `plotBoundary` |
| [The lawn](docs/3D-VIEW.md#the-robot-vacuum-and-the-mower) | The robot mower's map: where the lawn actually is and the exclusions the mower drives around – the same map as in the garden map. | Layers → Mowing border | light | off | off | off | `lawn` |
| [Watering zones](docs/PLOT.md#watering-zones) | Where your irrigation valves water, as surfaces on the plot, and which one runs. A place that is only guessed is dashed. Is there only when Home Assistant has such a valve. | Layers → Watering zones | light | off | off | on | `watering` |

## Planning and setup

| Feature | What it does | Where | Cost | Phone | Tablet | Computer | ID |
|---|---|---|---|---|---|---|---|
| [Zigbee devices](NETWORK.md#the-zigbee-map) | Where the Zigbee devices are. | Layers → Zigbee devices | average | off | off | off | `zigbee` |
| [Curtain and cover](docs/FURNISH.md#connect-it-to-a-device) | The curtain and the hot-tub cover follow their entity. | By itself | light | on | on | on | `rorligt` |
| [Move lights (admin)](docs/3D-VIEW.md#change-the-home) | The button for moving lights and fixtures. | Design → Move | light | yes | yes | yes | `relocateLamps` |
| [The network (Wi-Fi, Zigbee, Z-Wave and Matter) (admin)](NETWORK.md#the-wi-fi-map) | The Wi-Fi access points in 3D, how they connect and how strong the link is, which devices go through which – and advice on what would improve. Where the router has sensors for it, the lines are thicker the more goes through them. The Zigbee, Z-Wave and Matter networks are reached from the same button when the home has them. Read only, nothing in the networks is changed. | Design → Network | light | off | off | on | `network` |
| [What turned on the light (admin)](docs/3D-VIEW.md#choose-what-is-shown) | When an automation turns on a light, a trail of light runs once from the motion sensor, the door or the button that started it to the light. The box of the light says the same in words. Only when Home Assistant says for certain what started it. It shows where somebody moves: only for administrators, never on a screen for a child, a babysitter or a guest. | Layers → What turned on the light | light | off | off | off | `lamp-trail` |
| [The way through the house (admin)](docs/3D-VIEW.md#the-way-through-the-house) | In which order the motion sensors reacted the latest 5, 15 or 60 minutes, as a trail through the doors and the stairs. Older parts fade, and the panel says the same in words. Sensors cannot tell people apart, so nobody is named. It shows how people move at home: only for administrators, never on a screen for a child, a babysitter or a guest and never in the screensaver. It is off again the next time the page is opened, and nothing is saved. | Layers → The way through the house | light | off | off | off | `motion-trail` |
| [Sensor planning (admin)](docs/SECURITY.md#where-a-sensor-is-missing) | Where the house lacks sensors: water points without a leak sensor, openings without a door/window sensor and rooms without a thermometer – a shopping list and markers in 3D. Camera coverage: what the cameras see and don't see, and suggestions for new camera places. | Design → Sensor plan | light | off | off | on | `sensors` |
| [Measure and rethink](docs/FURNISH.md#try-before-you-buy) | Measure distance and height between two points in 3D. Administrators can also make drafts (Rethink): move, rotate, remove and add furniture and things without changing the house. | Design → Measure, Design → Rethink | light | yes | yes | yes | `planera` |
| [Objects](docs/FURNISH.md#add-something) | Furniture and things as in reality: add from the kit (sofa, table, bed, shelf, lights …) with your own sizes and colours, replace or hide the model's furniture. Add lamp searches models from Govee and Zigbee2MQTT. Everyone sees the objects; only administrators can change them (Add object, Edit objects). | Design → Add | light | yes | yes | yes | `items` |
| [House drawer (admin)](HOWTO-DRAWING.md#the-drawing-tool) | Give the rooms your own names and link them to HA's areas – or draw your own house on a grid (walls and rooms in metres) that is shown in 3D instead of the model. | Design → Draw the house | light | yes | yes | yes | `designer` |
| [File and export](docs/3D-VIEW.md#change-the-home) | Save the house as a 3D file (.glb), a drawing with measures or a twin file (.json) under Design → File and export. The [home binder](HOWTO-DRAWING.md#the-home-binder) with paint, filters, manuals, warranty, service and what is [inside the walls](HOWTO-DRAWING.md#inside-the-walls) is there too. | Design → File and export | light | yes | yes | yes | `export` |

## Appearance

| Feature | What it does | Where | Cost | Phone | Tablet | Computer | ID |
|---|---|---|---|---|---|---|---|
| [Real sun](docs/3D-VIEW.md#choose-what-is-shown) | The sun where it is right now, in the right direction – light and shadows fall as in reality. | Layers → Real sun | light | on | on | on | `sun` |
| [Season](docs/3D-VIEW.md#choose-what-is-shown) | Choose now, spring, summer, autumn or winter: the grass, the leaves, the snow and the sun's path adapt. A sign says clearly when it is not the current state. | Layers → Season | light | off | off | on | `season` |
| [Help text](docs/3D-VIEW.md#find-your-way) | The line below the view about how to rotate and zoom. | Settings → Appearance | light | on | on | on | `tips` |
| [Room names in the view](docs/3D-VIEW.md#choose-what-is-shown) | The rooms' names, how many lights are on and the temperature as text in the 3D view. Outdoors one line for the whole house. At most eight at a time. | Layers → Room names | light | on | on | on | `roomName` |
| [Show only when …](docs/FURNISH.md#connect-it-to-a-device) | Objects that show or come alive from an entity: the Christmas tree at Christmas, the fridge opening, the stove glowing. Set under Connect to Home Assistant when you edit the thing, or in YAML: show_when, live. | Design → Add, or YAML | light | on | on | on | `visanar` |
| [Compass](docs/3D-VIEW.md#find-your-way) | A small compass in the corner of the view that shows where north is and follows the camera. Tap it and the view turns so that north is up. | Layers → Compass | light | on | on | on | `compass` |
| [See through walls](docs/3D-VIEW.md#choose-what-is-shown) | Indoors and close up, the walls between you and the room fade away so that the room shows. Not while you place or furnish. | Layers → See through walls | average | on | off | on | `throughWall` |
| [The neighbourhood](docs/PLOT.md#the-houses-around-you) | The neighbouring houses with facades, roofs and hedges as in reality, and street lights that turn on at dusk. | Layers → With the neighbourhood | average | off | on | on | `surroundings` |
| [Trees and bushes](docs/3D-VIEW.md#choose-what-is-shown) | The garden's trees and hedges with real shapes, and the forest around the plot. The leaves follow the season and the conifers get snow on their branches. | Layers → With the garden | average | off | on | on | `tree` |
| [Photo mode](docs/3D-VIEW.md#explore) | A view for sharing: free camera, focal length, depth of field, photo-like light, pictures up to 4K and a short film where the camera flies around the house or through your own views. The buttons do not show in the picture. | Explore → Photo mode | average | yes | yes | yes | `photo` |
| [Custom surfaces](docs/COLOURS.md#your-own-materials) | Floors, walls, facade, roof and furniture with your own material or a photo you take (Take a photo). Everyone sees the surfaces; only administrators can change them with the Change surfaces button. | Design → Custom surfaces | light | yes | yes | yes | `surfaces` |
| [Picture mode](docs/PROBLEMS.md#the-3d-view-is-slow) | Pictures of the house (day, dusk and night, five views) with tappable lights and doors instead of 3D – for tablets that can't keep up. Turns on by itself when 3D is slow; Show 3D goes back. | Settings → Appearance | light | on | on | off | `bildlage` |
| [Performance meter (admin)](docs/PROBLEMS.md#the-3d-view-is-slow) | Frames/s, draw calls and triangles in a corner – for measuring on the tablet. | Settings → Advanced | light | off | off | off | `prestanda` |
