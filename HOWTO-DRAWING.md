# Draw and furnish a home

New here? First [draw one room and link a light](README.md#draw-your-first-room). This guide continues from there. You need an administrator account.

## The drawing tool

Open **Plan → Draw the house** and choose the **Draw the house** button. The tools are beside the drawing, or below it on a phone:

![The House planner with the ground floor of the example house, its rooms and their sizes](images/house-planner.webp)

| Tool | How to use it |
|---|---|
| **Wall** | Tap where the wall starts, then where it ends. The next wall continues from there. Esc finishes. |
| **Room** | Tap the corners one at a time. Tap the first corner to close the room. |
| **Door**, **Window** | Tap a wall. |
| **Select and move** | Tap a wall, room, door or window to change it under **Selected**. Drag a wall and the rooms beside it follow. Drag a corner to move only the corner. |
| **Undo**, **Redo** | Go back or forward one step. |
| **Floor** | Choose which floor you draw. |
| **3D side by side** | See the result while you draw. |

Keyboard: the arrow keys move the cursor 10 cm (1 m with Shift), Enter places a point, Delete removes what is selected and Ctrl+Z undoes. Page Up and Page Down change floor.

When walls enclose an area, the tool lists it under **Suggested rooms**. Choose **Make a room**.

## Start from your areas

Under **Start from … → Rooms from your areas**, choose **Draw rooms from my areas …**. Windowlit draws a room for each area in Home Assistant, on the floor the area has there, and puts its lights in it.

1. Check which floor each area is on. Choose **Not a room in the house** for an area that is no room, such as a garden or a server cabinet. The picture shows the result.
2. Choose **Draw the rooms**.
3. Drag the walls right. The rooms beside a wall follow, and doors and windows stay where they are. With a keyboard: choose the wall in **List of walls, rooms, doors and windows**, then use the two **10 cm** buttons under **Selected**.
4. Move the doors and windows, remove those that are not there, and choose **Save the drawing**.

The sizes, doors and windows are guesses from what the rooms are called. If your floors have a level in Home Assistant, a level below 0 is drawn as a basement.

## Start from something you have

Under **Start from … → I already have …**, choose **Open what you have …**, or drop the file on the drawing. Windowlit looks at what is in the file and opens the right tool:

| You have | What happens |
|---|---|
| A picture or a photo of the floor plan | It is placed under the floor you see. Set the scale with two points and a distance you know, then draw the walls on top. |
| A PDF of the floor plan | You choose the page, if there are several. It becomes the picture under the floor you see, as above. |
| A drawing file, SVG or DXF | The lines become suggested walls. Check the width, then choose **Use … walls**. |
| A home from Sweet Home 3D, `.sh3d` | You see it before it is used: floors, walls, rooms, doors and windows, and the furniture that is in the catalogue. What did not come along is listed. The roof and the colours are chosen here afterwards. |
| The whole house as a 3D model, `.glb` or `.obj` | It is [shown as it is](#a-house-you-already-have-as-a-3d-model), and its walls and rooms become the drawing. |
| A drawing saved from Windowlit, `.json` | It is opened. |
| The answer of an AI assistant | It is [checked and shown](#let-an-ai-assistant-draw-it) before you use it. |

A file from Sweet Home 3D before version 5.3 has to be opened in a newer version and saved again. An `.obj` has its colours in another file, so the house is grey: export it as `.glb` to keep them. A PDF with a password has to be printed to a new PDF without one.

Not read: DWG and IFC (export as DXF or SVG) and other 3D formats such as USDZ (export as `.glb` from Blender). Windowlit says so if you choose one.

A picture is saved in the media folder of Home Assistant when you save the drawing, without its location and at most 2000 pixels wide. The other files are only read in your browser, except a 3D model, which is saved with the house.

## Draw a larger home

1. Under **What are you drawing?**, choose **House or townhouse** or **Apartment**. An apartment has no roof and no plot.
2. Draw the outside walls. End the last wall where the first one started. Then draw the inside walls.
3. Make each area a room. Give every room a name. If an area in Home Assistant has the same name, they are linked by themselves. Otherwise choose its **Area in HA**. An area called Garden or Outdoor is taken as the plot; choose another one under **The plot**.
4. Add doors and windows.
5. Under **Name, ceiling height and north**, check **Ceiling height (m)** and **North on the drawing**. North decides where the sun is.
6. For another floor, choose **New floor with the same walls** (in an apartment: **New level with the same walls**) and draw its rooms.
7. Tick **Show my drawing in 3D (on all screens)** and choose **Save the drawing**.

Before you make large changes, choose **Save as file** under **File**. **Open file** loads the drawing again.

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

![Adding furniture: the catalogue beside the house](images/add-furniture.webp)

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

## A drawing with measures, on paper

For a joiner, an electrician or a furniture shop. Open **Plan → File and export** and choose **Drawing with measures…**.

![The ground floor of the show home on paper: walls, doors and windows, each room with its area and measures, the scale and north](images/drawing-with-measures.webp)

1. Choose the floor and the paper: A4, A3 or Letter. The scale is the largest that fits.
2. **Save as a picture (SVG)** saves that floor. **Print or save as PDF** takes every floor, one sheet each. Print in full size (100 %), otherwise the scale is wrong. The ruler on the sheet is right in any size.

A room is measured between its walls and the building over its outer walls. Feet and inches are used if your Home Assistant measures in miles. The numbers come from your drawing, so measure on site before you order or build. The app cannot print: open Home Assistant in a browser.

## Let an AI assistant draw it

Can an assistant such as Claude or ChatGPT read your floor plan? Let it write the drawing, and let Windowlit check it:

1. Open **Draw the house → Start from … → A drawing from an assistant …** and choose **Copy the instructions**. The names of your areas come with them.
2. Paste them to the assistant together with a picture of the floor plan, or your measurements.
3. Paste its answer into Windowlit, or open its file. You see the house, what Windowlit put right (centimetres, points written in another way) and what is not right yet, with the wall, the room or the piece of furniture.
4. Choose **Copy what is wrong** and give it to the assistant. Repeat until nothing is left, then use the drawing and save it.

Furniture that is in the floor plan, or that you tell the assistant about, comes with the house. It is placed when you save the drawing, as if you had added it under **Plan → Add**, so you can move, change or remove it there. Clear **Place the furniture too** if you only want the house. Furniture you already have stays where it is, and a new piece that would stand in it is left out.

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
- floor: 0 is the ground floor, 1 the one above. Walls, rooms, lights and furniture have one. bodies[0].floors is how many there are.
- roof shape: flat, gable, hip, shed (one slope), none. ridge: x or z (z is up and down the page). pitch in degrees.
- north: how many degrees clockwise from the top of the page north is.
- floor_material: parquet, tile, slate, concrete, carpet. facade on outer walls: panel (standing boards), lap (lying boards), brick, plaster, stone.
  floor_color on a room is the colour of its floor, "#rrggbb". inside on a wall is a list of its sides towards rooms, each with room (an id) and color.
  height in a flat roof is how far its top is above the ceiling, usually 0.2. edge in a roof is the board round it: h, out (how far it sticks out) and color. joints on an outer wall are lying lines: step (how far apart), from (metres above the floor), color.
  look on a door: flat, half (glass in the upper half), rim (glass with a rim), full (all glass), round (a round window) or panes (three small windows), with color. frame_color on a door or a window is its frame.
  handle on a door: start when it is at the end nearest a, none for no handle. glass on a wall makes it glass with posts: post (their width), posts (how many between the ends), header (metres of wall above the glass), color, header_color.
- lights: entity, x, y, floor, and height above that floor. Leave them out if you do not know where they are.
- furniture: only what you can see in the floor plan or what I have told you about. Never fill a room on your own. One row for each piece:
  type, x and y (its MIDDLE), floor, facing, and w, d and h if you know them. w goes along its back, d from the back to the front.
  facing: the way its front looks on the page: up, right, down or left. A sofa against the wall at the top looks down. Stairs look the way you come down.
  An outer wall takes half its thickness from the room, so a sofa 0.9 deep at a wall 0.3 thick has its middle 0.6 from the line of the wall.
  Left and Right in a type is the side that reaches out, seen from in front. type, with its usual w x d:
  sofa 2x0.9, cornerSofaLeft 2.75x2.03, cornerSofaRight 2.75x2.03, chaiseSofaLeft 2.5x1.6, chaiseSofaRight 2.5x1.6, armchair 0.85x0.85, pouffe 0.5x0.5, coffeeTable 1.1x0.6, sidetable 0.5x0.5, tvBench 1.8x0.4, tv 1.23x0.07, bookcase 0.8x0.3, sideboard 1.61x0.42, cabinet 0.9x0.4, rug 2x3, roundRug 2x2, fireplace 0.5x0.49, piano 1.5x0.6, plantItem 0.4x0.4, floorLamp 0.35x0.35,
  diningTable 1.8x0.9, roundPedestalTable 1.1x1.1, chair 0.45x0.5, barstool 0.4x0.42, desk 1.4x0.7, officechair 0.59x0.65, bed 1.6x2.1, nightstand 0.45x0.4, bunkbed 2.1x1, crib 0.66x1.24, wardrobe 1x0.6, slidingWardrobe 1.88x0.68, dresser 0.82x0.51,
  kitchenRow 1.8x0.61, baseCabinet 0.6x0.6, wallCabinet 0.6x0.39, sinkUnit 0.6x0.6, stove 0.6x0.6, fridge 0.6x0.65, dishwasher 0.6x0.56, tallPantryCabinet 0.6x0.63, kitchenIsland 1.26x0.79, freezerchest 1.12x0.7,
  toilet 0.36x0.66, washbasin 0.6x0.45, vanityUnit 1x0.5, shower 0.9x0.9, bathtub 1.7x0.75, mirror 0.6x0.03, washer 0.6x0.6, dryer 0.6x0.65, laundryCounter 1.4x0.65,
  hallBench 1.2x0.4, shoerack 0.8x0.3, hooks 1x0.16, stairs 0.9x2.6, returnStairs 2x3.1, treadmill 1.84x0.87, workbench 1.62x0.62
- At most 400 walls, 100 rooms, 4 floors and 300 pieces of furniture.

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
  ],
  "furniture": [
    { "type": "sofa", "x": 0.6, "y": 2.5, "floor": 0, "facing": "right", "w": 2.1, "d": 0.9 },
    { "type": "coffeeTable", "x": 1.7, "y": 2.5, "floor": 0, "facing": "right" },
    { "type": "toilet", "x": 7.5, "y": 1, "floor": 0, "facing": "left" }
  ]
}
```

## A house you already have as a 3D model

Have you, or an AI assistant, built the whole house in Blender or another program? Open it as one `.glb` file: **Draw the house → Start from … → Open what you have …**

- The house is shown as it is. Windowlit finds the storeys, walls and rooms in its shape and makes the drawing from them, so lights, sensors, the quick card and the screensaver work as in a drawn home.
- Looking in, the roof is put away and the walls are cut. Furniture stays whole when it is an object of its own.
- The file is made lighter when it is read: parts of the same material become one, and pictures are at most 1024 pixels wide. Up to about 400,000 triangles suits most screens. More than 1.5 million are refused.
- Name the rooms like the areas in Home Assistant, or put the names in the file (below). Save, and the house is on all screens.
- **Use the drawn walls** takes the model away and leaves the rooms.

Not included: animations, normal maps and compressed files (Draco, Meshopt, KTX2). A lamp with the custom property `ha_entity` (for example `light.kitchen`) gets its place from the model when you save, if it has none already. Other lamps are placed under **Plan → Move → Lights**. Snow is not drawn on the roof of the model.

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
