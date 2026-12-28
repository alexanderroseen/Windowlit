# A house you already have as a 3D model

Have you, or an AI assistant, built the whole house in Blender or another program? Open it as one `.glb` file: **Draw the house → Start from … → Open what you have …**

- The house is shown as it is. Windowlit finds the storeys, walls and rooms in its shape and makes the drawing from them, so lights, sensors, the quick card and the screensaver work as in a drawn home.
- Looking in, the roof is put away and the walls are cut. Furniture stays whole when it is an object of its own.
- The file is made lighter when it is read: parts of the same material become one, and pictures are at most 1024 pixels wide. Up to about 400,000 triangles suits most screens. More than 1.5 million are refused.
- Name the rooms like the areas in Home Assistant, or put the names in the file (below). Save, and the house is on all screens.
- **Use the drawn walls** takes the model away and leaves the rooms.

Not included: animations, normal maps and compressed files (Draco, Meshopt, KTX2). A lamp with the custom property `ha_entity` (for example `light.kitchen`) gets its place from the model when you save, if it has none already. Other lamps are placed under **Design → Move → Lights**. Snow is not drawn on the roof of the model.

Doors, windows, garage doors and blinds follow Home Assistant when they are objects of their own with `ha_entity`, a `binary_sensor`, a `cover` or a `lock`:

- A door or a window swings when its sensor says open. Its origin on the hinge edge says where it is hung, and `hinge` (`left` or `right`, seen from the side it opens towards) says which way. Without `hinge` it opens towards the front of the object (+Z in the file, −Y in Blender). With `hinge` and an origin somewhere else, the front counts too. `top` is a window hung at the top.
- When the file does not say how a door is hung it stands still, and shows open with colour and text. `hinge: "none"` asks for that, for example on a sliding door.
- A garage door and a blind go up as far as Home Assistant says. They need the right device class there, not a hinge.
- A sensor that does not answer, or is not in Home Assistant, makes the door grey with a sign that says so. It is never shown as closed.
- A tap opens the dialog of the entity. Nothing is unlocked from the model.

A house you opened before this works as it did. Open the file again to get its doors.

## What to tell the assistant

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


To draw the house by hand instead, see [Draw a home](../HOWTO-DRAWING.md).
