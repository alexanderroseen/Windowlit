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

A house with several floors has a button for each floor, one for **All floors apart** and one for the **Whole house**. On a phone they are a slim column with figures.

**Outside** is seen from low down, with the sky above the roof. The sky follows the weather: rain and clouds make it grey, and in fog the street disappears. The first time you open an example home on a screen, its lights come on room by room. Touch the picture to skip it.

Beside the picture, or below it on a phone, are the tabs **Control**, **Check**, **Explore** and **Plan**. The gear is **Settings**. **Hide the panel** gives the house the whole space.

### On a phone

The house fills the screen, with only **Outside / Inside** and the floors over it. **More** (⋯) holds **Search**, **Layers**, **Settings**, **2D plan** and **Buttons that move the view**. The compass and **Reset view** come over the picture once you have turned or moved it.

The panel starts folded away under its tabs. Tap **Control** or pull the tabs up to open it, and tap **Control** again to fold it away. The phone remembers what you chose. An alarm, and how many things need you, are shown all the same.

## Turn lights on and off

**Control** lists the rooms with something on, and all rooms below them.

1. Tap a room, in the list or in the picture. The view goes there and the panel shows what is in the room.
2. Use the switch beside a light, or **Turn off all**. With **−** and **+** you dim what is on.
3. The **⋯** button beside a light has more: **Add to My usuals**, **Move the light**, and **Ask first**, so that nobody turns it off by mistake.

Tap a light in the picture for the same choices. An administrator also finds **Why?** there, which says what turned it on, and **Change room …**.

Tap a garage door, a blind or a lock for **Open …**, **Close …**, **Lock …** and **Unlock …**. You are asked before anything moves.

![The show home on a summer afternoon with the garage door open: the car, the bicycle and the workbench inside](../images/garage-open.webp)

When you come home, **Control** begins with **While you were away**: at most five things that happened since you left, the most important first. It says so if a sensor did not answer the whole time.

**House check** goes through everything that is open, unlocked or on, one thing at a time.

Does a lamp look wrong? **Settings → Your home** lists the lights whose shape is a guess. Choose **Fix** and search for the model, or pick a shape that is alike.

## See that all is well

**Check** says in plain words what needs you: open, unlocked, cold, low batteries, or not responding. Tap a line to see where it is.

![Check: the terrace door is open and the front door unlocked, and both are marked in the house](../images/check.webp)

- **Limits…** is where you decide when a room counts as too cold.
- **Customise Check** hides parts you do not need and changes their order.
- **Robots** and **Cameras** have their own rows. See [Doors, cameras and guests](SECURITY.md).

## Explore

| Under **Explore** | What it does |
|---|---|
| **Walk around** | Stand in the house at eye level. Tap where you want to go, or choose a room under **Go to**. **Exit** takes you back |
| **Time travel** | See the lights, doors and the sun as they were, up to a day or a week back, or on a day you choose |
| **The sun on a day** | The shadows and the hours of sun on the plot on any day, see [below](#the-sun-on-a-day) |
| **Photo mode** | A picture without buttons, up to 4K, or a short film |
| **Plant map** | The garden from above. See [Plants](../PLANTS.md) |
| **Why did it turn on?** | What starts and controls a thing or a room, and which automations are broken. For administrators |
| **Things without a room** | Puts each thing in its room, see [below](#things-without-a-room). For administrators |

**Walk around** begins in the living room when you look at the house from afar, and in the room you are close to otherwise.

![Walking around at eye level: the living room in the evening](../images/walk-around.webp)

## The sun on a day

Will the deck have sun at dinner in August? Where does the snow lie longest? Choose a day and see where the sun reaches, on your own plot.

**What you need:** the home's location set in Home Assistant. For the hours of sun on the ground you also need [a plot](PLOT.md) with its boundary. In a flat you see the shadows, but no hours. Everybody can use it, and nothing in the home changes.

1. Open **Explore → The sun on a day**. It starts with today.
2. Choose a date under **Day**, or press **Longest day** or **Shortest day**. **Today** takes you back.
3. Drag the time, or press **Play the day** and see the shadows move from sunrise to sunset. The leaves are those of that month.
4. Look at the colours on the ground: from dark blue for the least sun to yellow for the most. The list below says how many hours your decks and named places get, and between which times. Untick **Hours of sun on the ground** to see only the shadows.
5. Choose **Back to now** when you are done. The clock, the weather and the season are then as before.

![The sun on a day: the shadows at six in the evening, the hours of sun on the plot in colours, and the hours on the deck in the list](../images/sun-on-a-day.webp)

| Counted | Not counted |
|---|---|
| The house, and sheds, fences and hedges that are higher than 1.2 m | What is not drawn. Is a large tree missing? [Add it](PLOT.md#what-you-can-draw) |
| Trees and plants, in the size they have in your home | Clouds. The day is always shown in clear weather |
| Neighbouring houses, when the neighbourhood is [fetched](PLOT.md#the-houses-around-you) | Bare branches. In winter a tree gives as much shade as in summer, and the text says so |

The hours are counted every quarter of an hour, half a metre above the ground or the deck. They are a good guide, not a measurement.

| What you see | What to do |
|---|---|
| "the home location is missing" | Set the location in Home Assistant under **Settings → System → General** |
| Shadows but no colours | Draw the plot boundary, and tick **Hours of sun on the ground** |
| A place is missing in the list | Only decks and places with a name are listed. The colours are there for the whole plot |
| It closed by itself | **Time travel** was opened. It uses the same clock |

## Things without a room

A light or a sensor is only shown in a room, in the menus and by voice when it has an area in Home Assistant. **Explore → Things without a room** lists everything that has none, with the room that its name or its place in the house suggests.

1. Choose **Put here** for one thing, or **Put all … in the suggested rooms**. Choose another room in the list if the suggestion is wrong.
2. If an automation is aimed at that room, you are told which one before anything moves, because it will include the thing from now on.
3. **Undo** takes a move back. **Needs no room** puts a thing aside.

To move one thing, tap it in the 3D view and choose **Change room …**.

### Make two rooms one

Do you have both "Livingroom" and "Living room"? At the end of the same page, under **Make two rooms one**:

1. Choose the room under **Empty this room** and the other under **Move everything to**. Choose **Move everything**.
2. The first room is left empty. **Remove the empty room …** takes it away for good, if you want that.

A room stays when an automation, a dashboard or your drawing uses it, and you are told which.

## Choose what is shown

**Layers** starts with three base views: **Only the house**, **With the garden** and **With the neighbourhood**. The neighbourhood is there when it has been [fetched](PLOT.md#the-houses-around-you), and in the two example houses. Below the base views you turn on what you want to see, for example:

- **Devices**: lights, locks, sensors and more as symbols. You choose which kinds.
- **Light level**: which floors and walls are too dark or too bright for what the room is used for. Tap a floor or a wall for its figure.
- **Heat map**: the floors coloured by temperature.
- **Real sun**, **Season** and **Weather**. In the row **Real sun**, **Choose a day** opens [the sun of another day](#the-sun-on-a-day).
- **Pets**: a dog or a cat, in the room or on the plot where its sensors say it is. It needs a flap, a room sensor or GPS. An administrator adds the pet and its sensors in the **Pets** row under **Check**.

Signs with values are chosen in another place: **Settings → Appearance → 3D labels**. Hide a whole sort, or open it and hide one thing. A leak or a fault is always shown.

**Start mode** at the bottom sets many layers at once: **Simple**, **Standard** or **Everything**. Every feature is listed in [Features](../FEATURES.md).

## Change the home

The tools are under **Plan** and need an administrator.

| Tool | Read more |
|---|---|
| **Draw the house** and **Add** | [Draw a home](../HOWTO-DRAWING.md) and [furniture and things](FURNISH.md) |
| **Move** | Furniture, lights, plants and sensors, in the picture |
| **Custom surfaces** | Tap a floor, a wall or a piece of furniture and give it a material, or a photo you take |
| **Plant string lights** | [Plants](../PLANTS.md#plant-string-lights) |
| **Try an extension** | A deck on the house, with its sizes and sun. The house is not changed |
| **Measure** | The distance between two points. **Rethink** tries a new layout without changing the home |
| **Network** and **Sensor plan** | [Networks](../NETWORK.md) |
| **Automation** | Habits from the last two weeks, ready to become automations. Nothing is saved before you save it in Home Assistant |
| **File and export** | The home as a 3D model (`.glb`), a [drawing with measures](../HOWTO-DRAWING.md#a-drawing-with-measures-on-paper) on paper, or a twin file (`.json`) that can be loaded again as a backup. **Undo changes** goes back to before a change, and shows first what moves |

## A screen for a child, a guest or a wall

**Settings → Screen** applies to this screen, or to every phone, tablet or computer.

- **Profile: Child** or **Babysitter** shows less and fewer buttons.
- **Babysitter mode for every tablet at once:** make a helper of the kind Toggle in Home Assistant and call it Babysitter mode, or the same in your language. While it is on, tablets without a profile of their own show the babysitter panel, and [Home](../DASHBOARD.md) hides cameras, calendars and people.
- **View only** shows everything but controls nothing.
- **Lock the angle** keeps the house from being turned.

These choices make a screen simpler. They are not protection: what an account may do is decided in Home Assistant.

If the picture is slow, see [Problems and answers](PROBLEMS.md#the-3d-view-is-slow).
