# Windowlit

Your home in 3D in Home Assistant. Ask a light why it came on, go back to see the house as it was yesterday, and see at a glance which door is open and what needs you.

**[Try it in your browser](https://alexanderroseen.github.io/Windowlit/)** · [Install](#install) · [Draw your first room](docs/FIRST-ROOM.md) · [All guides](docs/README.md)

![A made-up two-storey house in Windowlit, from daylight on the left to night on the right, where the windows light up](images/house-day-to-night.webp)

- **See your home.** Lights, doors, warmth and weather, where they are in the house.
- **Understand your home.** Ask a light **Why?** and see what turned it on. Drag [Time travel](docs/3D-VIEW.md) back to see the house as it was at 14:15 yesterday.
- **Shape your home.** Draw the rooms, furnish them, and try a new sofa or another wall colour before you buy.

Free and open source. No account, no subscription, and [your home stays at home](#your-home-stays-at-home). You draw the house yourself or start from a made-up one: no CAD file is needed. Everything in the pictures is a made-up home that you can [try](DEMO.md) without touching a real light.

## The light falls as it does at home

Turn on a lamp and the room lights up around it. **Photo-like light** works out soft shadows from the sun, the sky and every lamp, for a picture of your home in up to 4K.

![The ground floor in the evening with photo-like light: the lamps of the kitchen and the living room light up the walls and the floor](images/evening-light.webp)

Tap a room for its lights and its warmth, or [walk around](docs/3D-VIEW.md#explore) in it at eye level.

![The living room in the evening: its lights, their brightness and the heat pump beside the house in 3D](images/room.webp)

## It tells you what needs you

**Check** says it in plain words: a door that is open, a room that is getting cold, a battery that is low. Tap a line and the house shows you where. Before you leave and before you sleep, it gathers what is left to lock and turn off.

![Check: the terrace door is open and the front door unlocked, and both are marked in the house](images/check.webp)

[Doors, cameras and guests](docs/SECURITY.md) · [See that all is well](docs/3D-VIEW.md#see-that-all-is-well)

## It is on every screen

The whole dashboard in one card, a small card for a dashboard you already have, or the house in 3D. And on the wall, a calm picture that says what you need to know.

![The same home on three phones: the whole dashboard in the morning, the quick card in the evening and the house in 3D](images/phones.webp)

![The screensaver: the house in the evening with a clock, the weather and when the washing is done](images/screensaver.webp)

[The whole dashboard as one card](DASHBOARD.md#the-whole-dashboard-as-one-card) · [Wall tablet and screensaver](SCREENSAVER.md) · [Only function, a calm screen](DASHBOARD.md#only-function)

## It sees further than the walls

Zoom out past the street, through the clouds, to a map of where you live. Rain on its way, lightning and how far off it is, and aircraft if you have a sensor for them. The satellite picture is light in the day and dark at night.

![The map of the area from above, from day on the left to night on the right: a town by the sea, with the home in the middle and a ring one kilometre away](images/map-day-to-night.webp)

And it looks closer, too: [where the power goes](docs/CLIMATE-AND-ENERGY.md#electricity-water-and-gas), from the solar panels to the car.

![Where the power goes in the middle of the day: lines from the solar panels and the battery to the things that use power](images/where-the-power-goes.webp)

[The map, rain and lightning](docs/3D-VIEW.md#rain-thunder-and-northern-lights) · [Climate and energy](docs/CLIMATE-AND-ENERGY.md) · [The electric car](docs/CLIMATE-AND-ENERGY.md#the-electric-car) · [The sun on a day](docs/3D-VIEW.md#the-sun-on-a-day)

## Your house, drawn your way

Draw walls, doors and windows, furnish the rooms and link things to your own devices. A wall can be glass, the front door can look like yours, and the garden has its deck, hedges and trees.

![The drawing tool with the ground floor of the example house, its rooms and their sizes](images/house-planner.webp)

**Have an AI in Home Assistant?** Write "make the kitchen 30 cm wider". You see before and after, and nothing is changed without your yes. It can also [read a picture of your floor plan](HOWTO-DRAWING.md#let-the-ai-in-your-home-assistant-read-a-picture) for a first drawing.

![A change that an AI suggests in the drawing tool: the wall of the kitchen moved 30 cm, before and after, and what follows](images/ask-the-ai.webp)

Choose between fourteen colour themes, or make one from a colour of your own.

![The same house in the six themes: Graphite, Focus, Neon, Birch, Terracotta and Sketch](images/colours.webp)

[Draw your home](HOWTO-DRAWING.md) · [Walls, doors, floors and roof](docs/WALLS-AND-ROOF.md) · [The plot](docs/PLOT.md) · [Furniture and things](docs/FURNISH.md) · [Colours and themes](docs/COLOURS.md)

## And more to discover

- **The garden.** Every plant on a map, with what to do this month and how many hours of sun it gets. [Plants and the garden map](PLANTS.md)
- **Ride along with the robot vacuum.** See your home from the floor while it cleans. [The robot vacuum and the mower](docs/3D-VIEW.md#the-robot-vacuum-and-the-mower)
- **What the cameras see.** A cone on the ground for each camera, and the places that none of them covers. [Cameras](docs/SECURITY.md#cameras)
- **The Wi-Fi and Zigbee in your house.** Weak links, and what would happen if you moved an access point. [Networks](NETWORK.md)
- **A more even temperature.** Which rooms are too warm or too cold, and what to turn. [The heat balance](docs/CLIMATE-AND-ENERGY.md#the-heat-balance)

[Every feature](FEATURES.md) · [What is new](CHANGELOG.md)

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

**Next: [draw your first room](docs/FIRST-ROOM.md)**, from an empty drawing to a real light in about five minutes. There is nothing else you must set. Is something not as it should be? See [Problems and answers](docs/PROBLEMS.md).

## Put it on a dashboard

The page in the sidebar works without a dashboard. To add a card, edit a dashboard, choose **Add card** and search for Windowlit, or choose **Manual** and paste its type:

```yaml
type: custom:windowlit-card
```

| Card type | Use it to |
|---|---|
| `custom:windowlit-card` | Draw your home, explore it in 3D or switch to the plan from above. |
| `custom:windowlit-quick-card` | Check rooms and lights at a glance on a small screen. |
| `custom:windowlit-dashboard-card` | Have home, rooms, lighting and everything else on one page. |
| `custom:windowlit-adjust-card` | Fine-tune the brightness of lights. |
| `custom:windowlit-plant-map` | Show your plants on a garden map. See [PLANTS.md](PLANTS.md). |
| `custom:windowlit-zigbee-map` | List Zigbee devices with link quality. See [NETWORK.md](NETWORK.md#find-a-zigbee-device). |

No card needs any settings to work. What you can set is in [The cards and their settings](DASHBOARD.md#the-cards-and-their-settings).

## Your home stays at home

Windowlit runs in your own Home Assistant. It has no account and no server of its own, and it sends no statistics. The map, the rain radar and the houses around you come from open services, and an administrator is asked before anything is fetched the first time. An AI is asked only when you press the button, and only the one you chose yourself in Home Assistant.

Only administrators can change the drawing and the shared settings. Removing Windowlit never deletes your home.

[What is sent and to whom, where your files are, and how to remove Windowlit](docs/PRIVACY.md)

## Help and licence

> Back up Home Assistant before upgrading. [Report an issue](https://github.com/alexanderroseen/Windowlit/issues) with your Home Assistant version, browser and steps to reproduce it. Remove private names, addresses and credentials first.

Windowlit is distributed under the [MIT license](LICENSE). See [third-party notices](THIRD-PARTY.md) for bundled libraries and where the map comes from.
