# Furniture and things

Furnish the rooms and the garden from a catalogue of more than 800 shapes, and connect things to your own devices so that they show what is happening. You need an administrator account.

## Add something

1. Save the drawing and close the drawing tool. Open **Plan → Add**. The catalogue opens.
2. Choose a shape, or type in **Search objects**. The search also understands the language of Home Assistant, for example Spanish or German.
3. Drag the object to its place, or use the buttons. Enter **Width (cm)**, **Depth (cm)** and **Height (cm)**, and choose the colours.
4. Choose **Add**. Nothing is saved until you do. The tool stays open for the next thing: choose **Add object**.

![Adding furniture: the catalogue beside the house](../images/add-furniture.webp)

To add a lamp, choose **Add lamp** at the top and search for its maker or model number, or pick the shape that is most alike.

For a deck there are two: **Deck light** lies in the boards and shines up, and **Deck edge light** shines out over the grass. Drag the second one near the edge of the deck, or choose **To the nearest wall**, and it goes into place. For the rest of the garden there are **Step light**, **Ground spotlight** and **Bollard light**.

![The deck in the evening, with lamps in the boards and along the edge](../images/deck-lights.webp)

| Group | Examples |
|---|---|
| Furniture | Sofas, tables, beds, wardrobes, shelves, a home office, a children's room, a workshop |
| Kitchen | Base and wall cabinets, worktop, sink unit, cooker, fridge freezer, kitchen island |
| Bathroom | Toilet, washbasin, shower, glass shower screen, bathtub, sauna |
| Laundry | Washing machine, tumble dryer, laundry counter |
| Heating | Stove, radiator, fan, ventilation unit, ground source heat pump, water heater |
| Textiles | Curtain, open curtains, rugs, tatami mat |
| Lighting | Ceiling, floor, table and wall lamps, outdoor lamps |
| Electronics | TV, cameras, locks, smoke alarm, motion sensors, robot vacuum, solar panels, electrical panel |
| Fitness | Treadmill, weight bench, power rack |
| Building parts | Stairs (straight, L-shaped, U-shaped), awning, roller shutter, gutter |
| Plants | Potted plants, trees, shrubs, flowers, vegetables, herbs |
| Outdoor | Garden seating, parasols, grills, hot tub, playground, sheds, robot mower, wheelie bin |
| Vehicles | Cars, trailers, bicycles, prams |
| Other | Things for pets, a piano, mobility aids, a Christmas tree, wall art |

Is something missing? You can [draw it for everyone](../CATALOGUE.md).

## Move, copy or remove it

Open **Plan → Add** and choose **Cancel** below the catalogue. Now tap the thing in the 3D view. Drag it, turn it, or choose **To the nearest wall**, **Copy**, **Change shape** or **Remove**. Choose **Save**, and **Done with objects** when you are finished. After that, the same button says **Edit objects** and starts it again.

**Plan → Move** also moves lights, plants and sensors.

What came with the house can be moved, replaced or hidden in the same way: **Replace …** and **Hide**. **Hidden items** is where you show it again.

Is a shed or a car next door in your drawing? Tap it in the same way and tick **Belongs to a neighbour**. The [screensaver](../SCREENSAVER.md) then tones it down like the other houses nearby. The choice is there for things that stand on the ground outdoors, not on a deck.

You are told when two things stand in each other. A chair under a table and a curtain behind a sofa are left alone.

## At the height you choose

An oven in a tall cabinet, a light strip behind the television, a ceiling lamp that hangs lower:

1. Add the thing, or [tap one that is there](#move-copy-or-remove-it).
2. Write the height above the floor in **Height above the floor (cm)**. It is measured to the lowest point. Outdoors the field is called **Height above the ground (cm)** or **Height above the deck (cm)**.

It keeps that height when you move it. **Set it down** puts it back where it would stand by itself, and **Up to the ceiling** does the same for what hangs there. Lamps, herbs and lanterns stand on the table when there is one.

**Wall view**, in the same panel, shows a wall straight from the front, for what hangs on it. Drag a thing up or down, or choose another wall.

## Connect it to a device

Under **Connect to Home Assistant (optional)**, choose the device. The thing then shows what the device says, and a tap opens it:

| Thing | What you see |
|---|---|
| Lamp, TV | Lit when it is on |
| Washing machine, dryer, dishwasher, 3D printer | The time left, and when it is done |
| Curtain, blind, roller shutter | As far open as the device says |
| Garage door | Open or closed |
| Hot tub, pool | How warm the water is when you are near, and 37 → 39° while it heats |
| Fridge, freezer | How cold it is, or that the door is open |
| Motion sensor on a wall, in a corner or on the ceiling | A light when something moves |
| Robot vacuum, robot mower | The thing is put away while the robot is shown where it is |
| Wheeled bin, letter box | That it is time for collection, or that something has come |
| Fan, ventilation unit, cooker hood | Off, on and its speed |

Without a connection the thing is only furniture. You can connect it at any time.

A ground source heat pump can also show [where its heat comes from](CLIMATE-AND-ENERGY.md#heat-from-the-ground).

## Try before you buy

**Plan → Measure → Rethink** makes a draft: move, add and remove things without changing the home. With [several houses](../HOWTO-DRAWING.md#several-houses), each has its own drafts.

## Use a model of your own

Choose **Custom 3D model (.glb) …** when you add or edit an object. The file can be up to 8 MB. Check its width, depth and height afterwards. In demo mode the file stays in your browser.

## Tips

- Put the worktop on the base cabinets and leave the space over the sink clear.
- Keep all of a staircase under one room on the floor above. Check the opening from above and the landing from below.
- Potted plants in this list are only decoration. Use the [plant map](../PLANTS.md) for plant care.
- Moved the wrong thing? **Undo changes** under **Plan → File and export** lists the latest changes. Before you restore one, the house shows what moves.
