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

## Let an AI assistant draw it

Can an assistant such as Claude or ChatGPT read your floor plan? Let it write the drawing, and let Windowlit check it:

1. Open **Draw the house → File → A drawing from an assistant …** and choose **Copy the instructions**. The names of your areas come with them.
2. Paste them to the assistant together with a picture of the floor plan, or your measurements.
3. Paste its answer into Windowlit, or open its file. You see the house, what Windowlit put right (centimetres, points written in another way) and what is not right yet, with the wall or the room.
4. Choose **Copy what is wrong** and give it to the assistant. Repeat until nothing is left, then use the drawing and save it.

Compare the picture with your floor plan before you save: an assistant can read a measurement wrong. Windowlit has no AI of its own and sends nothing.

The instructions, without your areas:

```text
Draw my home for Windowlit (a 3D card for Home Assistant) from the floor plan or the measurements I give you.
Answer with one JSON file and nothing else. Ask me first if a measurement is missing; do not guess the size of the house.

- All lengths are in metres. A point is [x, y]: x to the right, y DOWN the page, as on the floor plan.
- walls: a and b are the middle of each end, t is the thickness. Outer walls end where the next one starts.
- rooms: p holds the corners in order around the room. Every room has a name, and area_id when I have an area for it.
- openings: wall is the id of a wall, pos is the distance from a to the MIDDLE of the opening. sill is its height above the floor.
  type: door, window, sliding_door, garage_door, glazing. entity is the sensor on it, if I have one.
- floor: 0 is the ground floor, 1 the one above. Walls, rooms and lights have one. bodies[0].floors is how many there are.
- roof shape: flat, gable, hip, shed (one slope), none. ridge: x or z (z is up and down the page). pitch in degrees.
- north: how many degrees clockwise from the top of the page north is.
- floor_material: parquet, tile, slate, concrete, carpet. facade on outer walls: panel (wood), brick, plaster, stone.
- lights: entity, x, y, floor, and height above that floor. Leave them out if you do not know where they are.
- At most 400 walls, 100 rooms and 4 floors. No furniture: it is added in Windowlit.

Example:
{
  "v": 2, "name": "Example", "north": 0,
  "bodies": [{ "id": "k1", "floors": 1, "ceiling": 2.4, "roof": { "shape": "gable", "pitch": 27, "ridge": "x" } }],
  "walls": [
    { "id": "north", "a": [0, 0], "b": [8, 0], "t": 0.3, "floor": 0, "facade": "panel" },
    { "id": "east", "a": [8, 0], "b": [8, 5], "t": 0.3, "floor": 0, "facade": "panel" },
    { "id": "south", "a": [8, 5], "b": [0, 5], "t": 0.3, "floor": 0, "facade": "panel" },
    { "id": "west", "a": [0, 5], "b": [0, 0], "t": 0.3, "floor": 0, "facade": "panel" },
    { "id": "inner", "a": [5, 0], "b": [5, 5], "t": 0.1, "floor": 0 }
  ],
  "rooms": [
    { "id": "living", "name": "Living room", "floor": 0, "p": [[0, 0], [5, 0], [5, 5], [0, 5]], "floor_material": "parquet" },
    { "id": "bath", "name": "Bathroom", "floor": 0, "p": [[5, 0], [8, 0], [8, 5], [5, 5]], "floor_material": "tile" }
  ],
  "openings": [
    { "id": "front", "wall": "south", "type": "door", "pos": 5, "width": 1 },
    { "id": "bathdoor", "wall": "inner", "type": "door", "pos": 3, "width": 0.8 },
    { "id": "view", "wall": "north", "type": "window", "pos": 2.5, "width": 1.6, "height": 1.2, "sill": 0.9 }
  ]
}
```

## A house you already have as a 3D model

Have you, or an AI assistant, built the whole house in Blender or another program? Open it as one `.glb` file: **Draw the house → File → Open a 3D model of the house …**

- The house is shown as it is. Windowlit finds the storeys, walls and rooms in its shape and makes the drawing from them, so lights, sensors, the quick card and the screensaver work as in a drawn home.
- Looking in, the roof is put away and the walls are cut. Furniture stays whole when it is an object of its own.
- The file is made lighter when it is read: parts of the same material become one, and pictures are at most 1024 pixels wide. Up to about 400,000 triangles suits most screens. More than 1.5 million are refused.
- Name the rooms like the areas in Home Assistant, or put the names in the file (below). Save, and the house is on all screens.
- **Use the drawn walls** takes the model away and leaves the rooms.

Not included: animations, normal maps and compressed files (Draco, Meshopt, KTX2). A lamp with the custom property `ha_entity` (for example `light.kitchen`) gets its place from the model when you save, if it has none already. Other lamps are placed under **Place the lights**. Snow is not drawn on the roof of the model.

Doors, windows, garage doors and blinds follow Home Assistant when they are objects of their own with `ha_entity`, a `binary_sensor`, a `cover` or a `lock`:

- A door or a window swings when its sensor says open. Its origin on the hinge edge says where it is hung, and `hinge` (`left` or `right`, seen from the side it opens towards) says which way. Without `hinge` it opens towards the front of the object (+Z in the file, −Y in Blender). With `hinge` and an origin somewhere else, the front counts too. `top` is a window hung at the top.
- When the file does not say how a door is hung it stands still, and shows open with colour and text. `hinge: "none"` asks for that, for example on a sliding door.
- A garage door and a blind go up as far as Home Assistant says. They need the right device class there, not a hinge.
- A sensor that does not answer, or is not in Home Assistant, makes the door grey with a sign that says so. It is never shown as closed.
- A tap opens the dialog of the entity. Nothing is unlocked from the model.

A house you opened before this works as it did. Open the file again to get its doors.

### What to tell the assistant

```text
Export my house as one .glb file for Windowlit:
- metres, Y up, origin near the house, one building
- walls from floor to ceiling, also over doors and windows; every room closed by walls
- a floor for every room as an object of its own, named "Room_<name>", with the custom property
  ha_area = the area id in Home Assistant (export custom properties / extras)
- every lamp as an object of its own, with the custom property ha_entity = its entity id (light.…)
- every door, window, garage door and blind that has a sensor as an object of its own, closed, without its
  frame, with the custom properties
  ha_entity = its entity id (binary_sensor.…, cover.… or lock.…)
  hinge = "left" or "right", seen from the side it opens towards ("top" when hung at the top, "none" when
  it slides); not needed for garage doors and blinds
  and its origin on the hinge edge. Example, in Blender:
    door["ha_entity"] = "binary_sensor.front_door"
    door["hinge"] = "left"
- roof, ceiling, walls and each piece of furniture as separate objects
- at most 400,000 triangles, JPEG or PNG pictures of at most 1024 pixels
- no Draco, Meshopt or KTX2 compression
```
