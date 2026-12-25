# The house in 3D

This is what you see when you open **Windowlit** in the sidebar, and what `custom:windowlit-card` shows on a dashboard. To follow along without touching a real light, use [the demo villa](../DEMO.md#add-a-demo-card).

## Find your way

Drag to turn the house, and scroll or pinch to zoom. The buttons on the picture:

| Button | What it does |
|---|---|
| **Outside** / **Inside** | Shows the house from outside, or without its roof so that you see the rooms |
| **2D** | The same home as a plan from above |
| **Search** | Finds a room, a thing or a light and flies to it |
| **Layers** | What is shown in the picture |
| **Reset view** | Back to the start |
| The compass | Turns the view so that north is up |

Beside the picture, or below it on a phone, are the tabs **Control**, **Check**, **Explore** and **Plan**. The gear is **Settings**. **Hide the panel** gives the house the whole space.

## Turn lights on and off

**Control** lists the rooms with something on, and all rooms below them.

1. Tap a room, in the list or in the picture. The view goes there and the panel shows what is in the room.
2. Use the switch beside a light, or **Turn off all**. With **−** and **+** you dim what is on.
3. The **⋯** button beside a light has more: **Add to My favourites**, **Move the light**, and **Ask first**, so that nobody turns it off by mistake.

**House check** goes through everything that is open, unlocked or on, one thing at a time.

Does a lamp look wrong? **Settings → Your home** lists the lights whose shape is a guess. Choose **Fix** and search for the model, or pick a shape that is alike.

## See that all is well

**Check** says in plain words what needs you: open, unlocked, cold, low batteries, or not responding. Tap a line to see where it is.

![Check: the terrace door is open and the front door unlocked, and both are marked in the house](../images/check.webp)

- **Limits…** is where you decide when a room counts as too cold.
- **Customize Check** hides parts you do not need and changes their order.
- **Robots** and **Cameras** have their own rows. See [Doors, cameras and guests](SECURITY.md).

## Explore

| Under **Explore** | What it does |
|---|---|
| **Walk around** | Stand in the house at eye level. Tap where you want to go, or choose a room under **Go to**. **Exit** takes you back |
| **Time travel** | See the lights, doors and the sun as they were, up to a day or a week back, or on a day you choose |
| **Photo mode** | A picture without buttons, up to 4K, or a short film |
| **Plant map** | The garden from above. See [Plants](../PLANTS.md) |

![Walking around at eye level: the living room in the evening](../images/walk-around.webp)

## Choose what is shown

**Layers** starts with three base views: **Only the house**, **With the garden** and **With the neighbourhood**. Below them you turn on what you want to see, for example:

- **Devices**: lights, locks, sensors and more as symbols. You choose which kinds.
- **Light level**: which rooms are too dark or too bright for what they are used for.
- **Real sun**, **Season** and **Weather**.
- **Pets**: a dog or a cat, in the room or on the plot where its sensors say it is. It needs a flap, a room sensor or GPS. An administrator adds the pet and its sensors in the **Pets** row under **Check**.

**Start mode** at the bottom sets many layers at once: **Simple**, **Standard** or **Everything**. Every feature is listed in [Features](../FEATURES.md).

## Change the home

The tools are under **Plan** and need an administrator.

| Tool | Read more |
|---|---|
| **Draw the house** and **Add** | [Draw and furnish a home](../HOWTO-DRAWING.md) |
| **Move** | Furniture, lights, plants and sensors, in the picture |
| **Custom surfaces** | Tap a floor, a wall or a piece of furniture and give it a material, or a photo you take |
| **Plant string lights** | [Plants](../PLANTS.md#plant-string-lights) |
| **Measure** | The distance between two points. **Rethink** tries a new layout without changing the home |
| **Network** and **Sensor plan** | [Networks](../NETWORK.md) |
| **Automation** | Habits from the last two weeks, ready to become automations. Nothing is saved before you save it in Home Assistant |
| **File and export** | The home as a 3D model (`.glb`), a [drawing with measures](../HOWTO-DRAWING.md#a-drawing-with-measures-on-paper) on paper, or a twin file (`.json`) that can be loaded again as a backup |

## A screen for a child, a guest or a wall

**Settings → Screen** applies to this screen, or to every phone, tablet or computer.

- **Profile: Child** or **Babysitter** shows less and fewer buttons.
- **View only** shows everything but controls nothing.
- **Lock the angle** keeps the house from being turned.

These choices make a screen simpler. They are not protection: what an account may do is decided in Home Assistant.

If the picture is slow, see [Problems and answers](PROBLEMS.md#the-3d-view-is-slow).
