# Colours and themes

Open the 3D card and choose the gear, then **Appearance**, or open **More → Settings** on the dashboard. The colours apply to the 3D card, the quick card, the whole dashboard and the plant map.

| Theme | What it looks like |
|---|---|
| **Graphite** | Calm grey with a warm light. This is the default |
| **Focus** | Almost black. The house is dark with thin lines, so that what is lit stands out |
| **Neon** | Like Focus, with stronger colours |
| **Birch** | Cool and light, or deep green in the dark |
| **Terracotta** | Warm earth tones |
| **Sketch** | The house as a drawing by hand: pencil on paper, or a blueprint in the dark |

- An administrator can choose a theme **for every screen in the home**. Anyone can choose another one for their own screen.
- **One card can have colours of its own.** Open the settings of the card in Home Assistant and choose under **Colours of this card**. It is there for the 3D card, the quick card and the dashboard, where it includes the picture of the house. In YAML it is `look: birch`. That card then stays as it is when the theme of the home or the screen changes.
- **Light or dark** follows Home Assistant until you change it. The choice is for the screen you are at, and holds for the 3D card, the quick card and the dashboard. A card with a `theme` of its own keeps it. Focus and Neon are always dark.
- Sketch writes the measurements of the house over its walls, and those of a room when you come closer. Outdoors it also writes the size of each deck, the sides of the plot and the shortest way to the plot boundary. Those of the plot say *about* until you tick that the boundary is checked, in the measuring guide of the drawing tool. All measures can be turned off in the same place.
- Focus, Neon and Sketch draw the house in their own way. In **Low** picture quality there are fewer lines, and if the screen is still too slow the house gets its ordinary look back; the theme then says so. Graphite, Birch and Terracotta colour only the menus. Each theme says which it is.
- **Another theme in the evening** changes the theme by itself, from sunset to sunrise or between two times by the clock at home. An automation can [show a theme on a screen](../SCREENSAVER.md#let-an-automation-show-something) for a while.

The pictures on the quick card and the dashboard are drawn beforehand. After you have chosen Focus, Neon or Sketch, an administrator draws them again: **Settings → Screen → Quick card picture → Update the quick card picture**.

![The same house in the six themes: Graphite, Focus, Neon, Birch, Terracotta and Sketch](../images/colours.webp)

## Picture quality and night

**Picture quality** is **Auto** from the start and finds a level the screen can manage. It starts lighter on a tablet with little memory and goes down to **Low** if the picture is slow. **Undo** keeps the level you had, and a level you have chosen is never changed. A slow screen draws the house a little softer while you turn it, and sharp again when you let go. **Ultra** is for a computer: it shows weave, wood and plaster, and on a walk the nearest ceiling lamp casts real shadows. **Light at night** decides how dark the house is in the evening: **Clear**, **Extra clear** or **Realistic**.

**Time of day** follows the sun from the start. Choose **Night** to always see the house as at night on this screen, also in the screensaver. Only the light is changed: the clock and all values are from now, and **Time travel** and **The sun on a day** show their own time while they are open.

## Your own materials

To change the floors, walls, facade, roof or furniture, use **Plan → Custom surfaces**. The colour of a room's floor, a painted wall and the facade can also be part of [the drawing](WALLS-AND-ROOF.md). Making a colour theme of your own is not possible yet.

![Custom surfaces: the facade has become red panelling, and the materials to choose from are in a row](../images/custom-surfaces.webp)
