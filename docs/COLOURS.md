# Colours and themes

Open the 3D card and choose the gear, then **Appearance**, or open **More → Settings** on the dashboard. The colours apply to the 3D card, the quick card, the whole dashboard and the plant map.

| Theme | What it looks like |
|---|---|
| **Graphite** | Calm grey with a warm light, and a thin line along the top of the walls between the rooms. This is the default |
| **Focus** | Almost black. The house is dark with thin lines, so that what is lit stands out. Go close to a room and the line round it glows out over the floor and up the walls. A room you choose keeps the light of its lamps and gets a green line round it, and the others step back |
| **Focus green** | As Focus until you choose a room. Then that whole room is green and the others are grey, and the dots of the lamps show which of them are lit |
| **Neon** | Like Focus, with stronger colours |
| **Birch** | Light: a pale house with a wooden roof in cool daylight. Dark: a deep green dusk with warm windows |
| **Terracotta** | Light: limewashed walls in a low evening sun, with long shadows. Dark: clay, with the glow of a fire |
| **Sketch** | The house as a drawing by hand: pencil on paper, with strokes in the shadows and lit lamps in crayon, or a blueprint in the dark |
| **Aurora** | A cold blue night with green and violet northern lights over the roofs and the ground. The light of the lamps is warm against it |
| **Gold thread** | A black house drawn with thin gold lines. Where a lamp is on, the room turns to gold |
| **Watercolour** | The house painted on paper, with fine lines in ink. The light of a lamp is paint that has run out over the floor |
| **Architect model** | A model in white card on a black table. Only lamps, lit windows and what needs you have a colour |
| **Glass** | A house of glass with thin lines of light, so that the rooms are seen through the walls and the roof. The menus are black and calm. A photo or the camera can be shown behind it |
| **Cartoon** | Clear colours in a few steps with ink lines round everything. Lit rooms are yellow. Light: a summer day. Dark: a blue night |
| **Bridge** | As on the bridge of a ship in space: fields in blue, plum and apricot on black, and cards with round frames. How the home is has a blue frame, music and numbers an apricot one and people a pink one |
| **Own colour** | You choose a colour and the menus are made from it, light and dark. The house looks as in Graphite |

- **Own colour**: choose it, then press the field at **Your colour**. The colour is shown lighter or darker where it would be hard to see. A lamp that is on, a warning and what is fine keep their own colours. Each screen can have its own.
- An administrator can choose a theme **for every screen in the home**. Anyone can choose another one for their own screen.
- **One card can have colours of its own.** Open the settings of the card in Home Assistant and choose under **Colours of this card**. It is there for the 3D card, the quick card and the dashboard, where it includes the picture of the house. In YAML it is `look: birch`. That card then stays as it is when the theme of the home or the screen changes.
- **Light or dark** follows Home Assistant until you change it. The choice is for the screen you are at, and holds for the 3D card, the quick card and the dashboard. A card with a `theme` of its own keeps it. Focus, Focus green, Neon, Aurora, Gold thread, Architect model, Glass and Bridge are always dark, and Watercolour is always light.
- Sketch writes the measurements of the house over its walls, and those of a room when you come closer. With **Rooms apart** they go with their room. Outdoors it also writes the size of each deck, the sides of the plot and the shortest way to the plot boundary. Those of the plot say *about* until you tick that the boundary is checked, in the measuring guide of the drawing tool. All measures can be turned off in the same place.
- Focus, Focus green, Neon, Sketch, Aurora, Gold thread, Watercolour, Architect model, Terracotta, Birch, Glass, Cartoon and Bridge draw the house in their own way. In **Low** picture quality there are fewer lines, and if the screen is still too slow the house gets its ordinary look back; the theme then says so. Apart from the line along the walls, Graphite colours only the menus. Each theme says which it is.
- **Another theme in the evening** changes the theme by itself, from sunset to sunrise or between two times by the clock at home. An automation can [show a theme on a screen](../SCREENSAVER.md#let-an-automation-show-something) for a while.

The pictures on the quick card and the dashboard are drawn beforehand. After you have chosen Focus, Neon, Sketch, Aurora, Gold thread, Watercolour, Architect model, Terracotta, Birch, Glass, Cartoon or Bridge, an administrator draws them again: **Settings → Screen → Quick card picture → Update the quick card picture**. Focus green uses the pictures of Focus.

![The same house in the six themes: Graphite, Focus, Neon, Birch, Terracotta and Sketch](../images/colours.webp)

## Something behind the glass

In **Glass** each screen can show something behind the house: under the colours, choose **A photo** or **The camera of this device** at **Behind the glass, on this screen**. The cards on the dashboard are then smoked glass, so that it is seen through them.

- **A photo** of the wall behind the screen makes a wall tablet look like a pane of glass. Press **Choose a photo …** and pick one. The photo stays in this browser and is not sent anywhere. **Remove the photo** takes it away.
- **The camera** suits a tablet or a phone in the hand, since on a wall it only sees the wall. What it sees is only shown on the screen: nothing is saved or sent. It is off when the screensaver is on, when the page is hidden and in every other theme. The browser asks if the camera may be used. If it does not remember the answer, press **Start the camera** in the picture. The camera can only be used when the address of Home Assistant begins with https, and it uses more battery.

Both are shown dark, so that what is written on them can be read.

## Picture quality and night

**Picture quality** is **Auto** from the start and finds a level the screen can manage. It starts lighter on a tablet with little memory and goes down to **Low** if the picture is slow. **Undo** keeps the level you had, and a level you have chosen is never changed. A slow screen draws the house a little softer while you turn it, and sharp again when you let go. **Ultra** is for a computer: it shows weave, wood and plaster, and on a walk the nearest ceiling lamp casts real shadows. **Light at night** decides how dark the house is in the evening: **Clear**, **Extra clear** or **Realistic**.

**Time of day** follows the sun from the start. Choose **Night** to always see the house as at night on this screen, also in the screensaver. Only the light is changed: the clock and all values are from now, and **Time travel** and **The sun on a day** show their own time while they are open.

## Your own materials

To change the floors, walls, facade, roof or furniture, use **Design → Custom surfaces**. The colour of a room's floor, a painted wall and the facade can also be part of [the drawing](WALLS-AND-ROOF.md). Making a colour theme of your own is not possible yet.

![Custom surfaces: the facade has become red panelling, and the materials to choose from are in a row](../images/custom-surfaces.webp)
