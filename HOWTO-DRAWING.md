# Draw and furnish a home

New here? First [draw one room and link a light](README.md#draw-your-first-room). This guide continues from there. You need an administrator account.

## The drawing tool

Open **Plan → Draw the house** and choose the **Draw the house** button. The tools are above the drawing:

| Tool | How to use it |
|---|---|
| **Wall** | Tap where the wall starts, then where it ends. The next wall continues from there. Esc finishes. |
| **Room** | Tap the corners one at a time. Tap the first corner to close the room. |
| **Door**, **Window** | Tap a wall. |
| **Select and move** | Tap a wall, room, door or window to change it under **Selected**. Drag a corner to move it. |
| **Undo**, **Redo** | Go back or forward one step. |
| **Floor** | Choose which floor you draw. |
| **3D side by side** | See the result while you draw. |

Keyboard: the arrow keys move the cursor 10 cm (1 m with Shift), Enter places a point, Delete removes what is selected and Ctrl+Z undoes. Page Up and Page Down change floor.

When walls enclose an area, the tool lists it under **Suggested rooms**. Choose **Make a room**.

## Draw a larger home

1. Under **What are you drawing?**, choose **House or townhouse** or **Apartment**. An apartment has no roof and no plot.
2. Draw the outside walls. End the last wall where the first one started. Then draw the inside walls.
3. Make each area a room. Give every room a name. If an area in Home Assistant has the same name, they are linked by themselves. Otherwise choose its **Area in HA**. An area called Garden or Outdoor is taken as the plot; choose another one under **The plot**.
4. Add doors and windows.
5. Under **The house**, check **Ceiling height (m)** and **North on the drawing**. North decides where the sun is.
6. For another floor, choose **New floor with the same walls** (in an apartment: **New level with the same walls**) and draw its rooms.
7. Tick **Show my drawing in 3D (on all screens)** and choose **Save the drawing**.

Before you make large changes, choose **Save as file** under **The house**. **Open file** loads the drawing again. In an apartment this group is called **The apartment**.

## Try the two-storey example

[studio-stairs.json](demo_homes/studio-stairs.json) is an invented two-storey home with stairs, kitchen and bath. It has no linked devices.

1. Save a copy of your own drawing with **Save as file**.
2. Download the example from this repository.
3. Choose **Open file** and select it. If you already have a drawing, you are asked to confirm.
4. Look at it, then use **Undo** or close without saving to keep your own drawing.

## Add furniture

1. Save the drawing and close the drawing tool. Open **Plan → Add** and choose **Add object**.
2. Choose a shape, or type in **Search objects**.
3. Drag the object to its place, or use the buttons. Enter **Width**, **Depth** and **Height** in centimetres.
4. Choose **Add**. Nothing is saved until you do.

To change something later, choose **Edit objects** and tap it in the 3D view. To add a lamp, choose **Add lamp**. To move things, you can also use **Plan → Move**.

| Group | Examples |
|---|---|
| Furniture | Sofas, tables, beds, wardrobes with one to three doors, sliding wardrobes, tall and wide chests |
| Kitchen | Base and wall cabinets, worktop, sink unit, cooker, fridge freezer, kitchen island |
| Bathroom | Toilet, washbasin, shower, glass shower screen, bathtub |
| Laundry | Washing machine, tumble dryer, laundry counter |
| Heating | Stove, radiator |
| Textiles | Curtain, open curtains |
| Lighting | Floor, table, wall and ceiling lamps |
| Fitness | Treadmill, weight bench, power rack |
| Outdoor | Decks, garden seating, grills, trees |
| Other | Stairs (straight, L-shaped, U-shaped), TV, indoor plants |

Tips:

- Put the worktop on the base cabinets and leave the space over the sink clear.
- Keep all of a staircase under one room on the floor above. Check the opening from above and the landing from below.
- Plants in this list are only decoration. Use the [plant map](PLANTS.md) for plant care.

You can use your own model with **Custom 3D model (.glb) …**. The file can be up to 8 MB. Check its width, depth and height afterwards. In demo mode the file stays in your browser.
