# The plot

Draw what is round the house: the lawn, the drive, a deck, a kerb, hedges and trees. Open **Design → Draw the house** and choose the step **The plot**. An apartment has no plot.

![The step The plot: the lawn, the drive, the deck and the trees round the house, and the list of everything on the plot](../images/plot.webp)

No drawing of the plot? Choose **Suggest a plot**. You get a plot boundary 8 m from the house and a lawn, and can change both.

Choose **3D side by side** (on a phone **Show in 3D**) to see the plot in 3D while you draw it. Tap a deck, a hedge or a tree there to select it. **Plot** under the picture turns the plot off and on.

## What you can draw

| Tool | How to use it |
|---|---|
| **Plot boundary** | Drag from one corner to the opposite one, or tap the corners and then the first one again. |
| **Ground surface** | Choose **Lawn**, **Gravel**, **Paving**, **Asphalt**, **Sand** or **Pool**, then drag from one corner to the opposite one, or tap the corners. For a path or a drive choose **A path with a width**, write the width and drag along its middle, one part at a time, or tap it point by point. Choose **Finish the line** at the end. |
| **Deck** | Drag from one corner to the opposite one, or tap the corners. Then tap an edge to put stairs there. |
| **Fence and hedge** | Choose **Fence**, **Hedge**, **Garden wall**, **Privacy screen**, **Kerb** or **Light string**, then tap along the line or drag each part of it. Choose **Finish the line** at the end. A light string is seen in 3D when you have chosen its lamp in the list. A smart plug can be chosen too: it stands last in the list, with (switch) after its name. |
| **Tree** | Choose the species, then tap where it stands. |
| **Height** | Write how many metres above the house the ground is, with a minus for lower, then tap the point. The ground slopes between the points. For a ridge or a ditch choose **Along a line**, and for a terrace, a hollow or a bed that lies low choose **A level area**. An area inside another one makes ground in several levels. Each height can be changed or removed in the list. |
| **Flowerbed** | Drag from one corner to the opposite one, or tap the corners, then add plants to it in the list. |
| **Select** | Tap what is drawn, then drag it. |

The measures are shown while you drag, for a deck from the outside of the house. A drag that begins or ends near a corner that is drawn already goes to that corner. Move the view with two fingers, or with a mouse by dragging with the middle button or with Shift. When there is a plot boundary, dragging with that tool moves the view, so that the boundary is not drawn over by mistake.

To see the boundary in the house, turn on **Layers → Plot boundary**. The ground outside it gets stripes.

![Layers with Plot boundary turned on: the line round the plot, and stripes on the ground outside it](../images/plot-boundary.webp)

Everything you have drawn is listed under **Everything on the plot**. Open it to change a height, a colour or a corner, or to take something away.

## Change what is drawn

Choose **Select** (**Select and move** on a large screen) and tap the plot boundary, a ground surface, a deck, a flowerbed, a line, a tree or a height. The step opens with it when something is drawn already.

Does a flowerbed lie on a lawn, with a tree over it? A tap takes the one on top. The others are buttons with their names under **In the same place**: choose the one you want.

- Drag a corner or a side. Its measures and the area are shown while you drag. A deck is measured from the outside of the house, and its stairs stay where they were.
- Drag the round handle to move all of it. A tree and a height point are dragged where they stand.
- The height, the railing, the stairs and the colour of a deck are in the panel while it is selected, and so are the colour and the height of a surface.
- A path is changed along its middle and keeps its width. The width is in the panel while it is selected.
- A height shows how many metres above the house the ground is there, and you can write another number.
- Write a length in the field for the length of the side, or move the side 10 cm at a time.
- **Add a corner** puts one on the side that is selected. **Remove the corner** takes one away.
- The distance from what is selected to the plot boundary and to the outside of the house is shown with dashed lines and in the panel, also while you drag. If something reaches outside the boundary, you see how far.
- A hedge, a fence or a garden wall drawn on the boundary stands half on the other side of it. **Move inside the boundary** puts all of it on your own plot.
- The plot boundary takes along what has the same corners, such as the lawn and a hedge.

By finger, tap first and then drag: beside what is selected the picture moves. With a mouse you can drag at once. By keyboard, Enter selects at the cursor, Alt and the arrow keys move, S adds a corner, Delete removes and Escape lets go. **Undo** takes back one drag at a time.

## How high the house stands

The floor of a house is drawn 45 cm above the ground. Is yours lower or higher? Under **Name, ceiling height and north**, in the step **House**, write the height in **Floor above the ground (cm)**, from 0 to 150. The house stays where it is and the ground moves:

- a deck by the house keeps its height to the door, and a step to it is adjusted. A deck by itself keeps its height to the grass
- stairs get as many steps as they need
- things, lights, symbols and cameras outdoors follow what they stand on, when you save. What hangs on the house stays there
- a garage or a shed with its floor on the ground follows the ground. One with its floor as high as the floor of the house stays, and you can change it under **More buildings**

You are told how many doors have no deck or steps outside.

## Where the snow is cleared

Windowlit works out whether snow lies on the ground from the weather of the last ten days, and the street and the ground round the plot turn white with the plot. If you have an entity that knows better, choose it as **Snow on the ground** in **Settings → Devices & services → Windowlit → Configure**: one that is on when there is snow, or a sensor with its depth or how much of the ground it covers. With a sensor for the depth in cm, mm, m or inches the ground turns white little by little, from patches at 1 cm to all white at 5 cm.

When snow lies on the ground, the driveway and the paths to the doors are shown cleared. To decide for yourself, open **Everything on the plot**, find the surface and choose **Cleared** or **The snow stays** under **Snow**. **Cleared surfaces** in the weather row turns it off for all of them.

## Watering zones

Does Home Assistant have an irrigation valve? Turn on **Layers → Watering zones** to see each valve as a surface on the plot, and which one runs. It only shows, and never opens or closes a valve. On a computer it is on from the start.

A dashed edge and **Guessed place** mean that nobody has said where the zone lies: the plot is only shared out between the valves. Draw the surface it waters as a ground surface, select it and choose the valve under **Watered by**: the zone gets the shape of the surface and a whole edge. One valve can water several surfaces. If you take the surface away, the place is a guess again, and Windowlit says so.

A valve that has the attribute `zone_polygon`, with the corners in metres in the drawing, gets its real shape and a whole edge.

## A deck

Two decks that lie against each other and are as high can be one, for example an L round the corner of the house: select one of them and choose **Join with** the other. The stairs stay where they are, and the colour and the railing are those of the deck you selected.

The boards lie along the longest side of the deck. When it snows the boards are white and the edge stays wood.

A step is a narrow, lower deck along the side. It goes along when you change the deck: out with its side, as long as the side when it reaches from corner to corner, and together with the next step round a corner. Type the corners as numbers, and the steps stay where they are.

Where a deck or a higher area meets lower ground, choose it and then the button **Stairs** with the word **Suggestion**. You get the places that have room for the stairs, with as many steps as the height needs. Doors, walls, trees and things in the way are left free. It is no building advice.

A deck has its own **Colour**, a height, a **Railing** and **Stairs**, all under **Everything on the plot**. The boards, the railing and the stairs follow the colour. A pool on a deck is set into it, with the water just under the boards and a rim all the way round. Not sure where to build one? **Design → Try an extension** shows a deck with its sizes and its hours of sun, and leaves the house as it is.

## A kerb

A kerb is a line that follows the ground, for example along a drive. Choose **Fence and hedge**, then **Kerb**. Its height, width and colour are under **Everything on the plot**, and so is the length of its stones: 0 is a whole kerb without joints.

## A tree of your own

Under **Everything on the plot**, each tree has:

- its height and **Crown width (m)**. Left empty, the crown is as wide as is usual for the species at that height. The light, the shade and the hours of sun follow the crown you see
- **Name (optional)**, which is what the tree is called in the 3D view
- **Lamp at the tree**, for a spotlight or a light string, also one in a smart plug. Choose **One more lamp at the tree** for the next one. The lamps are then in the box you get when you tap the tree in the 3D view
- **The plant, or a sensor in the soil**, which makes it one of the plants in [your plant list](../PLANTS.md), or shows how dry the soil is. Without a plant list it is called **Plant sensor**

## The houses around you

**The neighbourhood → Fetch the neighbourhood** draws the houses, roads and forest nearby, from OpenStreetMap. Your approximate location (±100 m) is sent there, and you are asked first. If a road lies wrong, set the distance under **Roads by the plot**. **Remove the neighbourhood** takes it all away.

In a flat **The neighbourhood** is in the list beside the drawing. How high up you live is the number of floors up, where you chose that you are drawing an apartment. The rest of your building is a grey block that ends at your floor, so nothing stands before the rooms.

Blocks of flats have the height of the map and rows of windows, and some of them are lit when it is dark. Close to a house they are drawn lower, so that they do not hide it.

![The houses, the road and the bus stop around the show home, with the choice With the neighbourhood](../images/neighbourhood.webp)

If the ground outside looks empty, see **Layers → With the neighbourhood** in [the house in 3D](3D-VIEW.md#choose-what-is-shown).

## Outdoor lights

A garden spotlight lights the tree or shrub it stands by. Place **Hue Lily outdoor spotlight** or another outdoor spotlight within three metres of it, and turn it towards the tree if there are several.

Let go of a lamp over a plant to do it in one go. It works for a tree, a bush, a plant in a bed and one in a pot, both in **Design → Move → Lights** and with a lamp from the catalogue.

- A spotlight on the ground stands beside the plant, turned to the middle of it. How far away and how much upwards comes from the size of the plant. It never ends up in a wall, and it follows when the plant is moved. Drag it once more to move it a little.
- A light string or a strip goes round the plant, as under [Plant string lights](../PLANTS.md#plant-string-lights). Drag its mark away to take it off again. One from the catalogue has to be connected to its lamp first.
- One **Undo** takes it back. Hold the Alt key while you let go to put the lamp exactly where it is.
- **Without dragging:** tap the lamp and choose **Follow a plant**, then **Put it beside the plant, turned to it**. For a lamp from the catalogue, choose the plant under **Light a plant** or **Wind it round a plant**.

A string light or a light strip can follow what is there. Open **Design → Move**, choose **Lights**, tap the lamp and choose **Change the shape**.

- **Round the whole roof** lays it along the eaves of the nearest roof, a shed or a patio roof too. **Round the whole deck** and **Round the nearest door or window** do the same there. One **Undo** takes it back.
- **Draw along an edge** shows every eaves, railing and edge of a deck as a line in the picture. Press on one of them and drag along it: the string goes round the corners by itself. You can also tap where it starts and then where it ends. Beside the lines you turn the picture as usual.
- Under **Attach to**, choose **Under roof**, **The eaves**, **Railing or screen**, **Edge of the deck** or **The wall**. Each corner moves to the nearest one within 1.5 metres.
- A lamp with the shape **Ground lights** becomes a row that stands on the ground. On **Edge of the deck** the lights sit in the edge and shine outwards.

Under **Area for the plot**, choose the area in Home Assistant that your outdoor lights belong to. You see it when the plot boundary is drawn. An area called Garden or Outdoor is found by itself.

Next: [plants and the garden map](../PLANTS.md), or [garden furniture, sheds and pools](FURNISH.md).
