# The house in 3D

This is what you see when you open **Windowlit** in the sidebar, and what `custom:windowlit-card` shows on a dashboard. To follow along without touching a real light, use [the demo villa](../DEMO.md#add-a-demo-card).

## Find your way

Drag to turn the house, and scroll or pinch to zoom. The buttons on the picture:

![Search: the lamps of the home in a list, with shortcuts to the rooms below](../images/find.webp)

| Button | What it does |
|---|---|
| **Outside** / **Inside** | Shows the house from outside, or without its roof so that you see the rooms. A new home opens inside, with a lit room in the picture. From outside each room is a dot, yellow when a light is on. The room you have chosen and rooms where something happens have their name, at most two |
| **Plan** | The same home from above, with the walls cut at one metre, like the plan of the quick card: a filled dot is a lamp that is on, a ring one that is off or not responding, and each room has a sign with its name and temperature. When the plan has a saved picture you see that, with your layers on top; close up it is drawn live. **Lamps as dots** and **Signs on the rooms** in the settings of the card turn them off |
| **Search** | Finds a room, a thing or a light and flies to it. It also takes a question: [Ask the house](#ask-the-house). Below the field are shortcuts to your rooms and places outdoors |
| **Layers** | What is shown in the picture. On a phone a number on the button says how many layers you have turned on yourself |
| **Map** | Through the clouds to a map of the area: the more cloudy it is outside, the more clouds you pass. Zooming out past the street does the same. Zoom in and you see your own block: the houses, the streets with their names, the trees, your plot and your home. Around it the streets and houses of about 2 km are drawn sharp over the satellite picture, when an administrator has said yes to fetching them. Move it with a finger or the mouse, and zoom out to the country and the continent. **Lighter map** shows the satellite picture as in the day also at night. **Satellite** and **Drawn map** change what lies under the roads and the names: the satellite picture is from 2016 and 2017, and follows day and night. In the Netherlands and France aerial photos take its place close to the home, when an administrator has said yes to fetching them. Who made the map is shown for a few seconds the first time, and then lies behind the ⓘ beside the scale. **The house**, or pinching in with the home in the middle, takes you back. A wall tablet goes back by itself after two minutes. An administrator is asked before the map is fetched the first time. It usually takes 5 to 30 seconds, which is shown, and the map opens by itself. Smaller roads and place names near the home come with a map fetched from 1.0.21 on: a home that has a map already is asked once, and keeps the old one if you say no. Tap an aircraft for its card, with where it comes from, where it goes and when it passes closest. In dry weather the list of times is folded: **Show details** opens it. With rain radar you drag along the list of times to see the rain move, and **Source** changes where it comes from |
| **Reset view** | Back to the start |
| The compass | Turns the view so that north is up |

### Rain, thunder and northern lights

The map shows **rain radar** once an administrator has said yes to the map. The sentence over the times says how long it stays dry, or when the rain ends. Drag along the times to see the rain move. They are always about your home, also when you have moved the map. The bars after half an hour are only outlined, because nobody knows that far ahead for certain. Stripes on the map show where no radar sees. Where SMHI's picture of Sweden has a hole, **Automatic** takes the European radar.

- **When rain is on its way**, the same sentence stands on Home and in **Check**, so you do not have to open the map. Thunder within 30 km is said there too. Home has one row for the sky, with the most important first. Press it to read the rest and to turn off the lamps outside.
- **Source** on the map says where the rain comes from. On a phone it is the button with two sliders in the box about the rain. An administrator can change it or turn it off. **RainViewer** covers most of the world, but only for private use, and it is told roughly where you live.
- **Lightning** shows as small yellow bolts that pale over half an hour, and the box says how far away the nearest one is, which way and how long ago. A dashed ring around your home, with its distance written on it, helps you judge the rest. It comes from the Blitzortung integration if you have it, otherwise from DMI in the Nordic countries. **Aircraft** show if you have a sensor that lists them, such as Flightradar24.
- **Northern lights possible** needs Home Assistant's own Aurora integration. It is said when it is dark and the sky is not covered. **Turn off outside for 30 min** turns off the lamps outside, and Home Assistant lights them again by itself.

A house with several floors has a button for each floor, one for **All floors apart** and one for the **Whole house**. On a phone they are a slim column with figures. The floors stand on each other as a small house, with a line for the ground: a basement is under it. A figure in the corner of a button says how many things on that floor need you, the same ones as in **Check**. A floor is called what it is called in Home Assistant, otherwise **Basement**, **Ground floor** or **Floor 2**, which is **Floor 1** where floors are counted from the ground floor, as in Britain and Germany. In a house with a basement, indoors starts on the ground floor, and with all floors apart the basement stands on the lawn with the other floors behind it.

A home with solar panels has the button **Roof** as well. It turns the view to the roof and says what the panels give right now: one line for each side of the roof when each has its own sensor, and one for all of them when they share one.

**Rooms apart** moves the rooms of the floor you look at away from each other, with a soft glow round each, so that you see into every one of them. Rooms, lamps and things are tapped as usual. Choose it again, or **Whole house**, to put the rooms together. It can be on at the same time as **All floors apart**: then every room of the home is seen, floor by floor. In a home on one floor the button is there when you look indoors.

**Outside** is seen from low down, with the sky above the roof. The sky follows the weather: rain and clouds make it grey, and in fog the street disappears. In a thunderstorm it lights up softly now and then, never with reduced motion. The first time you open an example home on a screen, its lights come on room by room. Touch the picture to skip it.

Beside the picture, or below it on a phone, are the tabs **Control**, **Check**, **Explore** and **Design**. The gear is **Settings**. **Hide the panel** gives the house the whole space.

### On a phone

The house fills the screen, with only **Outside / Inside** and the floors over it. **More** (⋯) holds **Search**, **Layers**, **Settings**, **Plan**, **Map of the area** and **Buttons that move the view**. The compass and **Reset view** come over the picture once you have turned or moved it.

![The 3D card on a phone: the house above, the rooms with lights on below](../images/phone.webp)

The panel starts folded away under its tabs. Tap **Control** or pull the tabs up to open it, and tap **Control** again to fold it away. The phone remembers what you chose. An alarm, and how many things need you, are shown all the same.

The line that says how to turn and zoom can be closed, or turned off under **Settings → Appearance → Help text**. The same help is always there under **How to control the view**.

### Ask the house

Enter a question or a wish in **Search**, as "Is a window open upstairs?" or "Turn off the lights in the kitchen", and choose the line under **Ask Home Assistant**. The answer stands under it, and the house turns to the room it is about when there is one.

- The assistant that answers is the one you have chosen under **Settings → Voice assistants** in Home Assistant. It knows and controls only what you have exposed to it there.
- Windowlit has no assistant of its own. If yours uses a service on the internet, your question goes there.
- On Home, **More → Ask Home Assistant** opens the box of Home Assistant itself. There you can also speak.
- A wish is sent once. If no answer comes, look at the house before you ask again.
- It cannot be used while there are guests, on a screen for a child or a babysitter, or when you look back in time.

## Turn lights on and off

**Control** lists the rooms with something on, and all rooms below them.

1. Tap a room, in the list or in the picture. The view goes there, a line on the floor shows where the room ends, and the panel shows what is in it. The card of a robot, a plant or a camera closes.
2. Use the switch beside a light, or **Turn off all**. With **−** and **+** you dim what is on.
3. The **⋯** button beside a light has more: **Add to My usuals**, **Move the light**, and **Ask first**, so that nobody turns it off by mistake.

Tap a light in the picture for the same choices. An administrator also finds **Why?** there, which says what turned it on, and **Change room …**.

Tap a garage door, a blind or a lock for **Open …**, **Close …**, **Lock …** and **Unlock …**. You are asked before anything moves.

![The show home on a summer evening with the garage door open: the car, the bicycle and the workbench inside](../images/garage-open.webp)

A window with a sensor swings open in the same way, with a red mark in its sash:

![The back of the show home in the evening with two windows open](../images/window-open.webp)

When you come home, **Control** begins with **While you were away**: at most five things that happened since you left, the most important first. It says so if a sensor did not answer the whole time. The line below tells how many locks, doors, windows and alarms it has checked. A lamp that has been on for a long time can be turned off there, or chosen as **Always on** by an administrator. Lamps at 10 % or less count as night lights and are left out.

A small round sign over a thing shows that it works: a note when a speaker plays, an arrow when a machine runs. Tap the sign to open the panel of the thing.

**House check** goes through everything that is open, unlocked or on, one thing at a time.

Does a lamp look wrong? **Settings → Your home** lists the lights whose shape is a guess. Choose **Fix** and search for the model, or pick a shape that is alike.

## See that all is well

**Check** says in plain words what needs you: open, unlocked, cold, low batteries, or not responding. Tap a line to see where it is. In **Control**, *6 sensors not responding* opens those six, with room and for how long. What is not set up, such as a bus or people, is not shown there. An administrator sees links to add it at the end.

![Check: the terrace door is open and the front door unlocked, and both are marked in the house](../images/check.webp)

- **Limits…** is where you decide when a room counts as too cold.
- **Customise Check** hides parts you do not need and changes their order.
- One row says who is home, and whether the car is. A room where somebody has moved glows faintly for half an hour. It does not say who.
- The cameras, the robots, the bus, the climate and the electricity have rows of their own. See [cameras](SECURITY.md#cameras), [robots](#the-robot-vacuum-and-the-mower), [the bus](#the-bus-on-the-street) and [climate and energy](CLIMATE-AND-ENERGY.md).

## The robot vacuum and the mower

The vacuum drives about in the house as it does at home. Ride along with it, and see the living room from the floor. Windowlit only shows the robots: it never starts, stops or steers them.

Open **Check** and the row about the robots, and tap the vacuum there or in the picture. You see what it is doing, in which room, and how much battery it has left. While it cleans, its room has a dashed edge and its path is drawn on the floor.

![The vacuum is cleaning the living room: the room is marked in the house, and Check says how it goes](../images/robot-vacuum.webp)

| Button | What it does |
|---|---|
| **Ride along** | You sit on the vacuum, close to the floor. Drag to look around. **Behind the robot** moves you back a little, and **Get off** ends the ride |
| **Follow** | The view of the house goes with the robot |
| **Show the cleaning trail** | Where it has been while you have had the card open |

**Ride along** is there while the vacuum cleans or is on its way back, and only when Home Assistant knows exactly where it is. That needs a map from the vacuum with the same room names as your drawing, see [Robot maps](SETTINGS.md#robot-maps). If only the room is known, the vacuum is half transparent and stands in the middle of it.

### The mower

**Layers → Mowing border** shows the lawn the mower covers, and what it drives around. The mower itself stands where it says it is, or at its charging station when it does not say. The border needs a map from the mower, see [Robot maps](SETTINGS.md#robot-maps). You cannot ride along with a mower.

This has been tried with made-up data only, not with a real mower in a home drawn in Windowlit. Does yours stand in the wrong place? [Tell us](../../../issues).

## The bus on the street

**Check** says when the next bus leaves. In the last minutes it also says when you have to leave home. When the road is drawn, the bus comes rolling along it in the picture. At the stop it opens its doors, and it closes them before it leaves.

![The next bus from the stop, in Check and on the street](../images/bus.webp)

**What you need:** a sensor with departures, from an integration for public transport. It is chosen under **Settings → Devices & services → Windowlit → Configure**, step **Entities**, in the field "Bus (departures towards town)". Windowlit reads the attributes `scheduled_time` and `expected_time`, and `line` and `destination` if they are there. A list of such departures in the attribute `upcoming` works too.

An administrator draws the road once:

1. Open **Check** and the row about the bus, and choose **Draw the bus route**.
2. Tap along the road in the direction the bus drives, and some way past the house at both ends.
3. Press **Stop here** at the stop, go on along the road, and choose **Save**.

**Show the stop** takes you there.

## Explore

| Under **Explore** | What it does |
|---|---|
| **Walk around** | Stand in the house at eye level. Tap where you want to go, or choose a room under **Go to**. The stairs show the light on both floors. **Exit**, Esc or Back in the browser takes you back |
| **Time travel** | See the lights, doors and the sun as they were, up to a day or a week back, or on a day you choose. The strip shows day, dusk and night, and **The sun on a day** has the same one. So have the day of a camera and a cleaning that is played again |
| **The sun on a day** | The shadows and the hours of sun on the plot on any day, see [below](#the-sun-on-a-day) |
| **Photo mode** | A picture without buttons, up to 4K, or a short film. **Photo-like light** works out soft shadows from the sun, the sky and every lamp while you hold the camera still. It ends when you leave its page |
| **Plant map** | The garden from above. See [Plants](../PLANTS.md) |
| **Why did it turn on?** | What starts and controls a thing or a room, and which automations are broken. For administrators |
| **Things without a room** | Puts each thing in its room, see [below](#things-without-a-room). For administrators |

**Walk around** begins in the living room when you look at the house from afar, and in the room you are close to otherwise. The stairs lead to the other floors, also to a basement, and a basement with a door on the low side of a slope leads out to the garden. The map in the corner shows the floor you are on, its stairs, where you stand and which way you look. Tap it to go there.

**Walk up to a thing and it tells how it is.** A small panel stands by the camera, the robot, the potted plant, the car, the garage door or the machine you are next to: its name, how it is now and up to three values, with one button for what you most likely want. A camera shows a still picture and **Show live**, a robot that stands in its station has **Start**, and a lock, a door or a gate has **Unlock …** or **Open …**, which always asks before anything moves. **F** on the keyboard presses the button when no lamp is in the middle of the view. Small sensors by doors and in ceilings have no panel. What is hidden from guests, children and babysitters is hidden here too. Turn the panels off under **Help**.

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

**Layers** starts with three base views: **House and plot**, **With the garden** and **With the neighbourhood**. The neighbourhood is there when it has been [fetched](PLOT.md#the-houses-around-you), and in the two example houses. **House and plot** shows your plot as you have drawn it, without the forest. The trees and bushes in their full shape are in the last two. Without the neighbourhood, a plot with a drawn boundary is shown as a piece cut out of the ground, with soil down the sides. The ground goes on as usual when streets are shown for a bus stop, or when a room or a surface on the ground lies more than a metre outside the boundary. A flat stands in a calm studio, light by day and dark at night, and not in the open sky. Below the base views you turn on what you want to see, for example:

**Layers → Roof** is a slider for how much of the roof is seen, from gone to whole. The walls keep their height, while **Inside** lowers them too. Snow on the roof fades with it, and when the roof is thin you can press the lamps and rooms under it. In a house with more floors you see the top one. **Reset view** brings the whole roof back, and so does **Inside** the next time you go out. A flat has no slider.

**Layers → What turned on the light** is off until an administrator chooses it. When an automation turns on a light, a trail of light runs once from the motion sensor, the door or the button that started it to the light. Tap the light and its box says the same in words, for example *Motion in the hall 15:33*. With reduced motion it is a still line with an arrow, and with low picture quality there are only the words. Nothing is guessed: a light that a clock or a hand on the switch turned on gets no trail, and neither does a sensor or a light that has no place in the house. A trail shows where somebody moves, so guests, children and babysitters never see it.

![A trail of light runs from the front door, the motion sensors and the terrace door to the lights they turned on](../images/light-trail.webp)

**Layers → Aircraft** shows the five nearest aircraft that fly past, in the direction and at the height above the horizon where they are seen from the home. It is off until somebody chooses it, and it needs a sensor in Home Assistant with a list of aircraft, such as *Current in area* from the integration [Flightradar24](https://github.com/AlexandrErohin/home-assistant-flightradar24). While that is missing, an administrator sees under **Layers** what is needed. The same goes for cameras, robots, the lawn and the bus. Windowlit fetches nothing itself and sends nothing about the home. A sign says the airline or the call sign, from and to, altitude and speed. Tap it for the rest. The same is read out by a screen reader, and shown in the screensaver. Between two reports the aircraft go on along their course, and fade when the sensor is silent. With reduced motion they only move when the sensor says something new, and with low picture quality there are none. The show home has two made-up ones.

![The same house in spring, summer, autumn and winter](../images/seasons.webp)

- **Devices**: lights, locks, sensors and more as symbols. You choose which kinds. **Alarms and sirens** has the alarms for smoke, carbon monoxide and gas, **Air quality** the carbon dioxide, the particles and the humidity, and **Climate** also humidifiers and water heaters. A device that says several things about the air shows one of them, carbon dioxide first.
- **Light level**: which floors and walls are too dark or too bright for what the room is used for. Tap a floor or a wall for its figure.
- **Heat map**: the floors coloured by temperature.
- **Room names**: the name, the number of lights that are on and the temperature, at most eight rooms at a time.
- **Open**: [doors and windows that are open](SECURITY.md#doors-windows-and-locks), in colour and with a sign.
- **See through walls**: close to a room, the walls between you and it fade away.
- **Compass**, and on the plot **Plot boundary** and **Mowing border**.
- **Real sun**, **Season** and **Weather**. In the row **Real sun**, **Choose a day** opens [the sun of another day](#the-sun-on-a-day).
- **Pets**: a dog or a cat, in the room or on the plot where its sensors say it is. It needs a flap, a room sensor or GPS. An administrator adds the pet and its sensors in the **Pets** row under **Check**.

Signs with values are chosen in another place: **Settings → Appearance → 3D labels**. Hide a whole sort, or open it and hide one thing. The symbols of the cameras are there too. A leak or a fault is always shown.

**Start mode** at the bottom sets many layers at once: **Simple**, **Standard** or **Everything**. Every feature is listed in [Features](../FEATURES.md).

### Music between the rooms

**Play in more rooms** in the player shows one row for each room. Tick a room, and it plays the same as the one that plays now. The button is also beside the music on Home and in the room sheet of the quick card.

![Play in more rooms: one row for each room with a tick and a volume, and one volume for all](../images/play-in-more-rooms.webp)

- **Everywhere:** ticks all rooms that can play along. The slider below it changes the volume in all of them and keeps the difference between them.
- **Grey rooms:** cannot play along, and the row says why. Speakers of different makes cannot be joined with each other.
- **The room that leads:** its row says what happens to the music in the others before you take it out.
- **Google Cast:** speakers play in time only in a group made in the Google Home app. Such a group is shown at the top as soon as Home Assistant knows it. Tick rooms without a group, and the sheet shows how to make one.
- **Music that starts over:** Music Assistant can move the music to a group. Without it the music starts from the beginning, or has to be sent there by the app that plays it.

**Layers → Music between the rooms** is off until somebody chooses it. A speaker or a TV that plays then has soft waves round it, where it stands. They reach further and are clearer when the volume is higher. A player that does not say its volume has small, faint waves.

![Soft waves round the speaker in the kitchen and the TV in the living room, and a trail between them because they play the same](../images/music-between-rooms.webp)

- **No waves**: it is paused, off or muted, or its volume is zero.
- **A trail between speakers**: they play the same in a group. It goes from the speaker that leads to each of the others.
- **No trail**: Home Assistant does not say which speakers are together, as with Google Cast groups, or two speakers say different things.
- **Not in the picture**: Home Assistant knows the room of a speaker but not where it stands. [Connect it to a thing in the drawing](FURNISH.md#connect-it-to-a-device), or show **Speakers** in the row **Show:** and move the symbol to its place. The panel says how many play without a place.

Tap a speaker in the panel to open its player. The picture shows the waves when you look indoors, with at most six trails, and the panel says the same in words. With low picture quality there are only the words. What is played is not shown, and the waves follow the volume, not the beat: Home Assistant does not know the beat.

### The way through the house

**Layers → The way through the house** shows in which order the motion sensors reacted, as a trail through the doors and the stairs. It helps you see whether the sensors sit in the right places, and what moved in the night. Choose the latest **5 min**, **15 min** or **60 min**. Older parts are paler and thinner, and the panel has the same list in words, with the time by the clock of the home.

![A trail through the doors of the house shows in which order the motion sensors reacted](../images/way-through-the-house.webp)

It shows how people move at home, so there are limits that cannot be changed:

- Only an administrator can turn it on. It is never there on a screen for a child, a babysitter or a guest, or on a fixed panel on the wall, and it goes off when the screensaver starts.
- It is off again the next time the page is opened, and no start mode or card setting turns it on.
- The history is read from Home Assistant when you turn it on. Nothing is saved.
- Sensors cannot tell people apart, and nobody is named. When sensors far apart react at almost the same time a new trail begins, and the panel says that it can be several people, or an animal.

- **No line between two points**: no way is known between them in the drawing, for example because a stair is missing.
- **A sensor is missing**: Home Assistant knows its room but not where it is. [Connect it to a thing in the drawing](FURNISH.md#connect-it-to-a-device), or show **Motion** in the row **Show:** and move the symbol to its place.
- **What does not count**: a restart of Home Assistant, a sensor that comes back after not responding, and one that has been on all the time.

With reduced motion the line is still and has an arrow. With low picture quality there is only the list.

## Change the home

The tools are under **Design** and need an administrator.

| Tool | Read more |
|---|---|
| **Draw the house** and **Add** | [Draw a home](../HOWTO-DRAWING.md) and [furniture and things](FURNISH.md) |
| **Move** | Furniture, lights, plants and sensors, in the picture. Choose what you want to move, then tap it and drag |
| **Custom surfaces** | Tap a floor, a wall or a piece of furniture and give it a material, or a photo you take |
| **Plant string lights** | [Plants](../PLANTS.md#plant-string-lights) |
| **Try an extension** | A deck on the house, with its sizes and sun. The house is not changed |
| **Measure** | The distance between two points, and how high it is |
| **Rethink** | Tries a new layout without changing the home |
| **Network** | [Wi-Fi, Zigbee, Z-Wave and Matter](../NETWORK.md) |
| **Sensor plan** | [Where a sensor is missing](SECURITY.md#where-a-sensor-is-missing) |
| **Automation** | Habits from the last two weeks, such as a hall light that is turned on at 06:40 on weekdays. The five surest come first, and a button shows the others. Working days and days off are those of your country. **Make automation** opens the editor in Home Assistant with it filled in. Nothing is saved before you save it there |
| **Automation → Choose a sensor and a light** | Tap a motion sensor, a door or a button in the house and then a light, or choose both in the lists. The editor in Home Assistant opens with it filled in, and nothing is saved before you save it there. Locks, alarms and garage doors cannot be chosen. Off from the start: turn on **Sensor and light → automation** under **Settings → Advanced** |
| **File and export** | The home as a 3D model (`.glb`), a [drawing with measures](../HOWTO-DRAWING.md#a-drawing-with-measures-on-paper) on paper, or a twin file (`.json`) that can be loaded again as a backup. **Undo changes** goes back to before a change, and shows first what moves. What shows the camera when something happens is there too |

![Automation: habits from the last two weeks, each with a button that makes an automation of it](../images/habits.webp)

![Automation: a motion sensor and a lamp are chosen, and the automation is ready to be opened in Home Assistant](../images/sensor-and-light.webp)

## A screen for a child, a guest or a wall

**Settings → Screen** applies to this screen, or to every phone, tablet or computer.

![The screen of the babysitter: big buttons for the lights and the rooms](../images/babysitter.webp)

- **Profile: Child** or **Babysitter** shows less and fewer buttons.
- **Babysitter mode for every tablet at once:** make a helper of the kind Toggle in Home Assistant and call it Babysitter mode, or the same in your language. While it is on, tablets without a profile of their own show the babysitter panel, and [Home](../DASHBOARD.md) hides cameras, calendars and people.
- **View only** shows everything but controls nothing.
- **Lock the angle** keeps the house from being turned.

These choices make a screen simpler. They are not protection: what an account may do is decided in Home Assistant.

If the picture is slow, see [Problems and answers](PROBLEMS.md#the-3d-view-is-slow).
