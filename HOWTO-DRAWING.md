# Draw and furnish a home

New here? First [draw one room and link a light](docs/FIRST-ROOM.md). This guide continues from there. You need an administrator account.

**On this page:** [the drawing tool](#the-drawing-tool) · [start from your areas](#start-from-your-areas) · [start from the map](#start-from-the-map) · [start from a file](#start-from-something-you-have) · [a larger home](#draw-a-larger-home) · [several houses](#several-houses) · [a drawing on paper](#a-drawing-with-measures-on-paper) · [an AI assistant](#let-an-ai-assistant-draw-it)

**On pages of their own:** [walls, doors, floors and roof](docs/WALLS-AND-ROOF.md) · [the plot](docs/PLOT.md) · [furniture and things](docs/FURNISH.md) · [a finished 3D model](docs/3D-MODEL.md)

## The drawing tool

Open **Design → Draw the house**. The window **Drawing tool** has four steps: **House**, **Roof**, **The plot** and **Rooms**. The tools are beside the drawing, or below it on a phone:

![The drawing tool with the ground floor of the example house, its rooms and their sizes](images/house-planner.webp)

| Tool | How to use it |
|---|---|
| **Wall** | Drag from where the wall starts to where it ends, or tap the two points. The next wall continues from there. Esc finishes. |
| **Room** | Drag from one corner to the opposite one: the room gets its walls at once. For other shapes, tap the corners one at a time and then the first one again. |
| **Door**, **Window** | Tap a wall. Beside another door or window the new one moves aside or becomes narrower. They can stand edge to edge. |
| **Select and move** | Tap a wall, room, door or window to change it under **Selected**. Drag a wall and the rooms beside it follow. Drag a corner to move only the corner. |
| **Undo**, **Redo** | Go back or forward one step. The tool says what it took back, for example "Undone: wall 3 moved 30 cm." |
| **What you have changed** | A list of every change since you opened the drawing tool, with the time. Tap one to go back to how the drawing was just after it. The later changes are still in the list, and you can go forward to them until you change something else |
| **Floors** | Choose which floor you draw. |
| **3D side by side** | See the result while you draw. On a phone 3D takes the place of the drawing: tap **3D** to change between them. What you have selected stays selected, and a drawing tool takes you back to the drawing. |

Keyboard: the arrow keys move the cursor 10 cm (1 m with Shift), Enter places a point, Delete removes what is selected and Ctrl+Z undoes. Page Up and Page Down change floor.

While you drag on a phone, a magnifier above the finger shows the point the finger covers, and the measure. Move the view with two fingers, or with a mouse by dragging with the middle button or with Shift.

Do you know how long a wall is? Tap about where it ends, write **Length of the last wall (m)** and go on with the next one from there. A wall that ends near another wall is drawn up to it.

When walls enclose an area, the tool lists it under **Suggested rooms**. Choose **Make a room**.

**Do you want to start over?** Choose **Start from … → Clear the drawing**. Everything you have drawn goes away: also the floors, the roof and other buildings. The name, north and the picture under the ground floor stay, and you can undo until you close.

**Should a wall stand just beside the grid?** Hold **Alt** while you draw or drag, or press **Draw without snapping** beside the zoom. Then nothing pulls at the line.

**Did you measure the room with a tape?** Select the room and write **Width inside (m)** and **Depth inside (m)**: from wall to wall, to the centimetre. Choose under **The wall that moves** which side gives way. The rooms on the other side of the wall follow. It goes for rooms with four square corners. The area of a room is the floor between its walls.

**Do you want to know whether the room is square?** Select it and open **Check with a tape measure**. The corners have letters in the drawing. Measure both ways across: that tells whether the room is square. The measuring guide shows how much of your home is measured, and what to measure next.

A room that is made from your areas has ≈ before its area as long as its size is a guess. It goes away when you have measured the room or written its measures.

The doors, the windows and the ceiling height in such a drawing are guesses too, and their measures have ≈. Write the right measure, or press **It is right**.

Does a measure not agree with the drawing? You see what goes along with each wall, and then you choose which one to move. Is the drawing right as it is, choose **Keep the difference** and write why, if you like.

**Where is the door?** Select the door or window and write the measure from the corner of the room to its edge, for example **To the corner on the left (m)**. Both measures are shown in the drawing. With a room on both sides, measure in the one it opens into. Where the room ends without a wall, as in an open kitchen, the measure goes on to the next wall that stands there. The **Door** and **Window** tools stay on so that you can add several: choose **Done with doors** when you have the ones you want.

A wall can have any angle: select it, write the **Length (m)** and, under **More about the wall**, the **Angle (degrees)**. The length goes to the middle of the walls at its ends, and the line below says what a tape gives between them. A longer wall keeps its angle, and a wall that meets it squarely at its end moves along, so that the corner stays square.

**Are several walls to be changed?** Choose **Select several walls …** under **Selected**, tap the walls and drag one of them. **Copy** puts a copy beside them, and they can be mirrored or get another thickness. If something cannot be done, nothing is changed and you see why.

**Should one wall be two?** Select the wall, write the place and press **Split the wall**, or point at the place in the drawing and press S. Doors and windows stay where they are.

**Is a wall not to change?** Tick **Lock the length** for it. Nothing else you draw changes how long it is.

Does Home Assistant measure in miles? Then the drawing is in feet and inches: the fields, the lengths on the walls and the grid, which has half a foot between its points. Write `12' 6"`, `12-6`, `12.5` or `6 1/2"`. A number alone is feet, or inches where the field says **(in)**. `3.8 m` and `80 cm` work too. The house itself is saved in metres, to the nearest centimetre, so a length can differ by up to a quarter of an inch from what you wrote.

The length of each wall is written beside it when there is room. In a small room, the longest walls and the one you selected come first: zoom in to see the rest. With something selected, what is about the whole house is in the row **The whole house**.

Somebody else may change the furniture on another screen while you draw. The tool stays open and your drawing is kept.

Was the page loaded again before you saved? Open the tool in the same browser and choose **Go on with it**. An unsaved drawing is kept in that browser until you save it or throw it away. Press Escape to decide later.

## Start from your areas

Under **Start from … → Rooms from your areas**, choose **Draw rooms from my areas …**. Windowlit draws a room for each area in Home Assistant, on the floor the area has there, and puts its lights in it.

1. Check which floor each area is on. Choose **Not a room in the house** for an area that is no room, such as a garden or a server cabinet. The picture shows the result.
2. Choose **Draw the rooms**.
3. Drag the walls right. The rooms beside a wall follow, and doors and windows stay where they are. With a keyboard: choose the wall in **List of walls, rooms, doors and windows**, then use the two **10 cm** buttons under **Selected**.
4. Move the doors and windows, remove those that are not there, and choose **Save the drawing**.

The sizes, doors and windows are guesses from what the rooms are called. Does a name not say what kind of room it is? Then the icon of the area decides, such as a bed or a sofa. If your floors have a level in Home Assistant, a level below 0 is drawn as a basement. A floor is called what it is called in Home Assistant, otherwise **Basement**, **Ground floor** or **Floor 2**. In Britain, Germany, France, Spain and other countries that count from the ground floor, that is **Floor 1**. The country is the one in your Home Assistant. A new drawing starts with a usual ceiling height there.

In a house on a slope both floors can have a door to the ground. Draw a level area at the height of the lower floor, up to the wall by its door, and a deck can be built there too. A corner of a deck near a wall of the house goes to that wall. The deck is measured from the outside of the house, and under **Measures** you can write how long each edge is.

**Are you done?** Open **Check the drawing**. It lists what has to be put right, what is probably a mistake and what is perhaps meant, such as a gap between two walls or a door that is not in its wall. A tap shows the place. What has one answer is put right with a button, and **Undo** takes it back.

A yellow mark with an exclamation mark shows where a door hits something or where it is hard to get through. Tap it to see what is in the way. The same rows are in **Check the drawing**.

**How wide is the house on the outside?** A line below and a line beside each building show it, over the outside walls, as on the print. The number on another wall is what a tape measure gives between the walls at its ends. A wall you select shows its own length, to the middle of the walls at its ends.

**Is a name or a measure missing in the picture?** Where it is crowded, the texts that have no room are left out. Open **Not shown in the drawing** to see them, and tap a wall there to see its measure. They come back when you zoom in.

## Start from the map

Under **Start from … → From the map**, choose **Start from the map …**. The outline of your house on OpenStreetMap becomes its outside walls, with their size, their place and north. A flat cannot start this way: the map has the whole building.

1. Read what is sent, then choose **Yes, fetch from the map**. A square of about 300 m round your home, rounded to about 100 m, goes to overpass-api.de. Your name, address and drawing are not sent. Is the neighbourhood fetched already? Then nothing is sent.
2. Check that the right building is chosen. The dot is the place of your home in Home Assistant.
3. Do you live in a terraced or semi-detached house that the map has as one building? Open **The building has several homes, or a garage**, and enter how many homes there are and which is yours.
4. Have you measured a side on the outside? Choose the side and enter its length. All of the outline is corrected with it.
5. Choose **Draw the walls**. If something is drawn already the button says **Replace the drawing**, and **Undo** takes it back.

Every size is a guess and has ≈: the map is often some decimetres off, and can show the edge of the roof instead of the wall. If you measure inside later, enter it under **Check with a tape measure** and choose **Correct the whole outline**. That works until you have drawn more walls. The outline is © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright).

## Start from something you have

Under **Start from … → I already have …**, choose **Open what you have …**, or drop the file on the drawing. Windowlit looks at what is in the file and opens the right tool:

| You have | What happens |
|---|---|
| A picture or a photo of the floor plan | It is placed under the floor you see. Set the scale with two points and a distance you know, and press Enter. **Suggest walls from the image** then finds the walls with their doors and windows: untick what is not a wall, choose **Use all** and then **Make all rooms**. It works best on a clean, straight drawing; in a colour photo a deck can be taken for a wall. To be sure of the scale, press **Check with a second measure** and take one the other way. You can also draw your walls along the middle of the ones in the picture. A wall or a room you drag near a filled wall goes to its middle, and the tool says so. Drag on past it when you want another place. You are asked once how thick those are, and can also write how thick the walls in the picture are before you begin. |
| A PDF of the floor plan | You choose the page, if there are several. It becomes the picture under the floor you see, as above. |
| A drawing file, SVG or DXF | The lines become suggested walls. Check the width, then choose **Use … walls**. |
| A home from Sweet Home 3D, `.sh3d` | You see it before it is used: floors, walls, rooms, doors and windows, and the furniture that is in the catalogue. What did not come along is listed. The roof and the colours are chosen here afterwards. |
| A building from an architect's program, `.ifc` (IFC2X3 or IFC4) | Its floors, walls, rooms, doors, windows and stairs become a drawing, with the roof when its shape is a common one, a gable as two walls that meet at the ridge, and the furniture that is in the catalogue. You see it before it is used, and what did not come along is listed. |
| A room scan of one floor: `.glb` from Polycam or `.usdz` from RoomPlan | Its walls, rooms, doors and windows become a drawing. In a `.glb`, a gap through a wall without a name becomes a passage or a window. Check them, and one measure you know, before you use it. Furniture does not come along. |
| The whole house as a 3D model, `.glb` or `.obj` | It is [shown as it is](docs/3D-MODEL.md), and its walls and rooms become the drawing. |
| A drawing saved from Windowlit, `.json` | It is opened. |
| The answer of an AI assistant | It is [checked and shown](#let-an-ai-assistant-draw-it) before you use it. |

A file from Sweet Home 3D before version 5.3 has to be opened in a newer version and saved again. An `.obj` has its colours in another file, so the house is grey: export it as `.glb` to keep them. A PDF with a password has to be printed to a new PDF without one.

In an empty home the picture has **Use suggested names and furniture**. Tick it to see names for the rooms that have none, guessed from their size, and a few pieces of furniture in each. Only rooms with four square corners get them. Check them before you save: they are guesses.

Not read: DWG (export as DXF or SVG), packed or XML forms of IFC (export as plain `.ifc`) and other 3D formats, such as a `.usdz` that is not a room scan (export as `.glb` from Blender). Windowlit says so if you choose one.

What Windowlit does not know in a drawing is kept and saved again, but not drawn, and you are told which fields it is. What cannot be used is listed before you save, so keep a copy of the file. In a drawing that is saved as a file on the demo page, the furniture and the painted surfaces are in the file as well, but not photos on walls and floors.

Is a wall made so short that a door or a window no longer fits, you are told that it was removed. **Undo** brings it back.

A picture is saved in the media folder of Home Assistant when you save the drawing, without its location and at most 2000 pixels wide. The other files are only read in your browser, except a 3D model, which is saved with the house.

**Try a change without changing the house.** Choose **File → Proposals of the house …** and make a proposal of the house as it is now. The heading shows that you are drawing in a proposal. Save it, close it and go on another day. **Compare** shows two of them side by side with floor, wall, paint and sockets. Tap a table, and the rug and the room under it are buttons with their names under **In the same place**. **Make this the house** puts it in the home, and **Undo** takes it back.

In a proposal two rooms can change places: choose **Rooms** with the two arrows, then the two rooms. Walls, doors, furniture and lamps go along. It works for rectangular rooms of the same size that have no wall in common, and Undo takes it back.

## Draw a larger home

1. Under **What are you drawing?**, choose **House or townhouse** or **Apartment**. An apartment has no roof and no plot.
2. Draw the outside walls. End the last wall where the first one started. Then draw the inside walls.
3. Make each area a room. Give every room a name. If an area in Home Assistant has the same name, they are linked by themselves. Otherwise choose its **Area in HA**. The room keeps its area when you give it another name. An area called Garden or Outdoor, in any of 24 languages, is taken as the plot; choose another one under **The plot**.
4. Add doors and windows.
5. Under **Name, ceiling height and north**, check **Ceiling height (m)** and **North on the drawing**. North decides where the sun is, and **Angle (degrees)** takes any number. Below it you read where the sun is right now on the drawing, and a small sun shows it on the compass: if it comes from another side at your home, north is wrong.
6. For another floor, choose **New floor with the same walls** (in an apartment: **New level with the same walls**) and draw its rooms. A floor with a higher or lower ceiling than the others gets it under **Floors**, **Ceiling height on each floor (m)**. Beside a loft, or in a room of double height, a window can go on up through both floors: write its whole height in **Height (m)**.
7. Tick **Show my drawing in 3D (on all screens)** and choose **Save the drawing**. Once the drawing is shown, that choice is under **File**.

Before you make large changes, choose **Save as file** under **File**. **Open file** loads the drawing again.

**Drawings with a name …** keeps the drawing as it is now, up to 12 of them, for example before you rebuild. **Compare with now** shows what has been changed, and **Go back to this drawing** brings it back. Furniture, lamps and devices stay where they are. The button is under **File**.

**Room table and DXF** is beside it. The table has the area, ceiling height, perimeter, wall area, doors and windows of each room, in metres or feet, and the sum for each floor: copy it, or save it as CSV, for somebody who will paint or lay a floor. A DXF has one floor, with the metre as its unit: the middle of the walls, the openings, the names of the rooms, the lengths and the furniture as boxes. Your devices are never in it.

**Save as IFC** makes a file for other drawing programs, with walls, rooms, doors, windows and furniture as boxes. The floors have the names they have in your country. The button is beside **Save as file**. The names of your devices, the name of the home and its address are never in it.

A dotted line shows when the point you draw is in line with a corner that is there already. Zoom in to come closer to that corner without stopping there.

If your house came as a ready-made file with its drawing in it, that drawing is here from the start. Only what you change is built anew, and linked lamps, devices and plants stay where they are.

Next, make it look like your home:

| You want to | Guide |
|---|---|
| Choose doors, glass walls, facade, floors, wall colours and roof | [Walls, doors, floors and roof](docs/WALLS-AND-ROOF.md) |
| Draw the plot, a deck, a kerb, hedges and trees | [The plot](docs/PLOT.md) |
| Put in furniture and lamps, and connect them | [Furniture and things](docs/FURNISH.md) |

**Do you have the heights of the ground in a file?** Draw the boundary of the plot first. Open **Heights from a file** under **Height** in the step **The plot**, and choose a file in metres: .asc, .xyz, .csv or GeoTIFF. The heights are shown in green on the plot, and nothing is changed until you choose **Use these heights**. Leave the coordinates empty when the file is cut out round the plot. The file is read in your browser and is not sent anywhere.

## Several houses

A summer cottage can have a drawing of its own beside your home. You need Home Assistant for it: the demo and MQTT have one house.

1. Open **Draw the house → House → Other houses**.
2. Write a name under **New house (for example summer cottage)** and choose **Create house**. The page shows the new house, which is one room to start from. There is room for eight besides the main house.
3. Change house under **Showing**. The choice is remembered in this browser.

Each house has its own drawing, furniture, lamps, plants, surfaces and drafts. The neighbourhood is only drawn around the main house, because it is fetched for the place set in Home Assistant.

**Remove this house** takes away everything saved in it, also its pictures, and cannot be undone. First you see what goes. The main house cannot be removed. If a house is removed on another screen, yours says so and offers the main house.

## Try the two-storey example

[studio-stairs.json](demo_homes/studio-stairs.json) is an invented two-storey home with stairs, kitchen and bath. It has no linked devices.

1. Save a copy of your own drawing with **Save as file**.
2. Download the example from this repository.
3. Choose **Open file** and select it. If you already have a drawing, you are asked to confirm.
4. Look at it, then use **Undo** or close without saving to keep your own drawing.

## Add furniture

Save the drawing and close the drawing tool. Open **Design → Add**, and the catalogue opens. How to place a thing, choose its height, connect it to a device or use a model of your own is in [Furniture and things](docs/FURNISH.md).

A new bed, and a new door between two rooms, starts with a usual size for the country in your Home Assistant. In the US and Canada the cooker, fridge, washing machine, dryer, dishwasher and outer door do too. Change the size as usual. What is in your home already is never changed. A drawing you read or paste gets the same sizes where it has none for a door or the ceiling (in the US, Canada, Spain and Italy for a window too), and says that they are guesses.

### When you change a house that is furnished

Walls, furniture and lamps that you do not touch stay where they are, also when you pull an outside wall. What stood by the wall that you moved does not follow it: you find it in the list **Check the drawing**, with how far away the wall is now. Move it under **Furnish**.

**Things without a device**, under **List of walls, rooms, doors and windows**, has everything you have drawn or placed that no device is linked to. Link it there, or choose **Leave without a device**. The drawing keeps it when you save. Where the name and the room say what belongs together you get a **Suggestion** that is already ticked. Untick what is wrong, then choose **Link safe matches**. Two that fit equally well give no suggestion.

### Find in the drawing

Open **List of walls, rooms, doors and windows** and choose **Find**. Write a room, a thing, a door or a lamp, such as "kitchen window". Enter takes you to the first match, and the drawing changes floor by itself.

### Round walls and bays

Choose a wall and drag the round handle beside it, or open **Shape of the wall** and write how far it stands out. 0 makes it straight again. **Make a bay** puts three straight walls in the middle of the wall. Furniture and lamps stay where they are: what ends up outside the room is in the list **Check the drawing**.

### A slanting top and a hole in the floor

Is a wall higher at one end, and the roof flat? Select the wall and write **Height at each end**. The ceiling and the other walls follow.

Is a room upstairs open to the one below? Select the room upstairs. Open **Hole in the floor**, and draw the hole or write its width and depth. A railing goes round it by itself, and stairs can come up in it.

## A drawing with measures, on paper

For a joiner, an electrician or a furniture shop. Open **Design → File and export** and choose **Drawing with measures…**.

![The ground floor of the show home on paper: walls, doors and windows, each room with its area and measures, the scale and north](images/drawing-with-measures.webp)

1. Choose the floor and the paper: A4, A3 or Letter. The scale is the largest that fits.
2. **Save as a picture (SVG)** saves that floor. **Print or save as PDF** takes every floor, one sheet each. Print in full size (100 %), otherwise the scale is wrong. The ruler on the sheet is right in any size.

A door is drawn open, with the arc its leaf goes along. A sliding door has an arrow, and a garage door is a dashed line. They open as in your drawing: change **Opens to**, or the side of the handle, under **Selected**. In a home from a finished 3D model, only the doors you have drawn yourself are shown.

A room is measured between its walls and the building over its outer walls. Feet and inches are used if your Home Assistant measures in miles. The numbers come from your drawing, so measure on site before you order or build. The app cannot print: open Home Assistant in a browser.

**Is a paper old?** Every sheet has a code beside the date, such as K7F2-9QX3. Enter it under **Is a paper old?** in the same box or in the home binder, and you are told whether the drawing has been changed since. If that drawing was saved under a name, you also see what has been changed.

### Areas and paint for each room

Choose **Areas and paint** under **Show** in the same box. The table has the floor, the walls and the paint for each room, and a sum for the home.

1. Choose how many **coats of paint** you want.
2. Type how far the paint goes. It is on the tin. The table starts with 8 m² for a litre, or 350 ft² for a gallon.
3. Save or print it, as with the drawing.

The walls are counted without doors, windows and open passages, and under a sloping roof only as high as they are. The ceiling and the reveals of the windows are not in it. Bathrooms, laundries and saunas have a sum of their own, since they need tiles or paint made for wet rooms. Balconies and carports are left out. The paint is rounded up.

### Sockets, switches and LED strips

Add sockets, network sockets, light switches and dimmers under **Add object**, on the shelf **Sockets and light switches**. An LED strip is under **Search lamp model**: drag its ends, and give it corners with **Change the shape**.

A **Wall socket** gets the shape of the country in your Home Assistant: British, American, French, Italian, Swiss, Danish or Australian, and otherwise the one with two round holes. Choose another under **Shape of the socket**. It starts at a usual height for the country. What you have placed already never changes.

Then open the drawing with measures:

- The drawing has a sign for each thing, and what the signs mean is at the foot of the sheet. **Signs for sockets and switches** hides them.
- **Sockets and LED strips** under **Show** is a list for each room: how many of each, the length of the strips round every corner, and how many corners. Type the watts per metre, or per foot, from the packet, and the list tells the power and a power supply with 20 % to spare. The number stays on this screen.

The list counts everything that is drawn, also what you have already. It is a drawing, not advice: it does not say where cables go or what the rules are.

### The receipt of the home

Choose **Receipt of the home** under **Show** in the same box. It has the outer measures, every room, how much of the home is measured, what to measure next and what is linked to Home Assistant. Save or print it, as with the drawing.

### An emergency sheet

For a babysitter, or whoever looks after the home while you are away. Choose **Emergency sheet** under **Show** in the same box. It has numbered places for the main shut-off, the electrical panel and the fire extinguishers, and one page for each floor that has any. The choice is there once you have placed one of them in a room, from [the catalogue](docs/FURNISH.md#add-something). There are no phone numbers on it, so write them by hand.

![The emergency sheet: a drawing of the floor with numbered places for the main shut-off, the electrical panel and the fire extinguisher](images/emergency-sheet.webp)

## The home binder

What is the paint in the hall called, and when does the filter need changing? Open **Design → File and export** and choose **Home binder…**.

1. Choose a room or a thing and press **Read and fill in**.
2. Write what you know: paint code, filter, where the manual is kept, how long the warranty lasts, the latest service and how many months there are between services. Every field can be left empty.
3. Press **Save**. When a service is done, open the thing again and press **Serviced today**.

**Coming up** shows a service that is due within 30 days or was missed, and a warranty that ends within 60 days. It is shown in the binder only: nothing is sent and no automation is made.

What you write belongs to the room or the thing in the drawing, so it stays when the name is changed. If the thing is taken away, it is listed under **No longer in the drawing** until you empty its fields.

**Inside the walls** keeps what you cannot see: the layers of a wall, wires and pipes with their height above the floor and their distance from the corner, and photos from before the wall was closed. Nothing has to be filled in. It follows the wall when you move, split or bend it.

![The home binder: what is coming up, and the paint, the filter and the warranty of the rooms and the things](images/home-binder.webp)

**Undo** on the first page takes back the latest thing you saved or removed there. Older changes are under **Undo changes**, as for the rest of the home.

### Inside the walls

In a home you drew yourself you can also choose a wall. Nothing has to be filled in. Write what you know:

- **What the wall is made of**, layer by layer from one side to the other: panel, air gap, studs, insulation, board, plaster. The layers together are shown beside the thickness in the drawing. The drawing is never changed by them.
- **What is hidden in it:** a wire, a pipe, a junction box or a backing board. Tap the picture of the wall where it is, or write the measures from the corner and the floor. Say whether you measured it, saw it in a photo or guess.
- **Photos from before the wall was closed.** Put the photo in the media folder of Home Assistant and choose it. Windowlit only points at it. A picture in the folder `www` is open to everyone and cannot be chosen.
- The distance between the studs, the paint of each side, a date and a line of your own.

**A line in the picture does not mean that the rest of the wall is free to drill in.** Look for wires and pipes with a detector, and switch off the power, before you drill.

What you write follows its wall when you move it, bend it or split it, and the measures stay from the same corner. What does not fit any longer is pointed out, not removed. If a wall is removed, what was written about it is kept in the binder until you move it to another wall or remove it.

**Drawing with measures → Show → Inside the walls** gives one page for each wall that has something, with the date and the code of the drawing. Guest mode, child mode, babysitter mode and a panel on the wall show nothing of this, and a home that comes from a finished 3D model has no walls to choose.

The binder is kept in your Home Assistant, one for each house. Everyone who can log in there can read it, also a guest with an account, and only an administrator can change it. So do not write passwords or codes in it. It comes along in the twin file and in your backups, but the photos of the walls do not come along in the twin file. An example home and a home without the Windowlit integration have no binder.

## Let an AI assistant draw it

Can an assistant such as Claude or ChatGPT read your floor plan? Let it write the drawing, and let Windowlit check it:

1. Open **Draw the house → Start from … → A drawing from an assistant …** and choose **Copy the instructions**. The names of your areas come with them.
2. Paste them to the assistant together with a picture of the floor plan, or your measurements. Cover your name and address in the picture first. Under **What I know** in the instructions you can fill in what the floor plan does not say, such as the roof, the ceiling heights and north.
3. The assistant lists what it sees and asks about what is missing. Answer it there, and it writes the drawing.
4. Paste its answer into Windowlit, or open its file. You see the house, what Windowlit put right (centimetres, points written in another way) and what is not right yet, with the wall, the room or the piece of furniture.
5. Choose **Copy what is wrong** and give it to the assistant. Repeat until nothing is left, then use the drawing and save it.

Furniture that is in the floor plan, or that you tell the assistant about, comes with the house. It is placed when you save the drawing, as if you had added it under **Design → Add**, so you can move, change or remove it there. Clear **Place the furniture too** if you only want the house. Furniture you already have stays where it is, and a new piece that would stand in it is left out.

**To change a part of a home that is drawn**, choose **Copy my home for a change** in the same box. Give the text to the assistant and say what you want, such as a kitchen that is 30 cm wider. Paste the answer: you see the drawing before and after, what is changed and what follows. Before and after lie on each other, with a number at each change. **Make the change** does it, and Undo takes back all of it. The names of your rooms come with the text, but no lights, locks, sensors or addresses.

Compare the picture with your floor plan before you save: an assistant can read a measurement wrong. **Compare with the original** lays the drawing over your picture of the floor plan: choose the picture, mark where one wall starts and ends, and drag **Drawing opacity**. The picture stays on your device. Windowlit has no AI of its own and sends nothing.

### Ask the AI in your Home Assistant for a change

Have you set up an AI Task in Home Assistant? Then the same box has **What do you want to change?**, for an administrator with a drawing. Write it as you would say it, such as "make the kitchen 30 cm wider", and press **Ask the AI**. You see the drawing before and after, and nothing is changed until you choose **Make the change**. Is your wish unclear, the AI asks a question: add the answer to what you wrote, and ask again.

What you write and your drawing with the names of the rooms are sent, but no lights, locks, sensors or addresses. Home Assistant passes it on to the AI you chose, which can be a service on the internet that you pay for. An answer that cannot be used is asked about once more by itself.

### Let the AI in your Home Assistant read a picture

Have you set up an AI Task in Home Assistant that can read pictures? Then the same box also has **Read a picture …**, for an administrator. Choose a photo, a screenshot or a PDF of the floor plan, and who reads it. In a PDF with several pages you choose the page. Of a PDF, only the picture of that page is sent.

You see the picture and what is sent before you choose **Yes, send the picture**: the picture, the instructions and the names of your areas. Home Assistant passes it on to the AI you chose, which can be a service on the internet that you pay for. The picture is made smaller, the place and time that a phone writes in it are removed, and it is taken away from Home Assistant when it has been read. Cover your name and address first.

This AI cannot ask you anything. So every room, door, window and ceiling height has ≈ until you have measured it, see **Check with a tape measure**. Nothing is saved until you save the drawing.

<details>
<summary>The instructions, without your areas</summary>

```text
Draw my home for Windowlit (a 3D card for Home Assistant) from the floor plan or the measurements I give you.
Do it in this order, and do not guess the size of the house:
1. List what you see: the rooms on each floor with their measures, the doors and windows in each wall, and the stairs. Say which measures are written in the floor plan and which you have worked out.
2. Ask me, in one list, about everything that is missing or hard to read. Then wait for my answers. What I do not know you leave out, and you tell me so.
3. When I have answered, write one JSON file and nothing else.

What I know (I fill in what I can; ask me about the lines that are empty):
- a wall I have measured, and its length:
- ceiling height on each floor:
- how thick the outer and the inner walls are:
- the roof: its shape, which way the ridge goes and how steep it is:
- which way north is on the floor plan:
- how high the floor is above the ground outside:
- what the floor plan does not show, or what has been rebuilt:

How the file is written:

- All lengths are in metres. A point is [x, y]: x to the right, y DOWN the page, as on the floor plan.
- walls: a and b are the middle of each end, t is the thickness. Outer walls end where the next one starts.
- rooms: p holds the corners in order around the room. Every room has a name, and area_id when I have an area for it.
- openings: wall is the id of a wall, pos is the distance from a to the MIDDLE of the opening. sill is its height above the floor.
  type: door, window, sliding_door, garage_door, glazing. entity is the sensor on it, if I have one.
- floor: 0 is the ground floor, 1 the one above, -1 a basement. Walls, rooms, lights and furniture have one. bodies[0].floors is how many there are.
- bodies[0].ceiling is the ceiling height. When the floors are not equally high, ceilings lists them from the lowest floor and up, with null where the usual one counts: [2.1, 2.7, null].
- groundLevel: only when I have told you how high the house stands. How far the ground is below the floor, in metres, from 0 to -1.5. Left out it is -0.45.
- roof shape: flat, gable, hip, shed (one slope), gambrel (two slopes on two sides), mansard (two slopes on all four sides), half_hip (a gable with a small hip at the top), none.
  ridge: x or z (z is up and down the page). pitch in degrees.
  gambrel and mansard: pitch is the flat upper slope, lower_pitch the steep one below it, and break how many metres above the walls they meet. half_hip: hip_pitch is the slope at the ends, and break how high the gable goes. Leave out what you do not know.
  wall_height in a sloping roof is how high the walls of the top floor go before the roof begins, in metres, when that is lower than the ceiling (a house with one and a half floors).
- a loft: a room on floor 1 over a part of the room below, with outer walls on both floors. Leave out the room where it is open down; the railing is drawn by itself. Where the room below is open, a window may go on up through both floors: give it its whole height.
- tops on a wall: [height at a, height at b] in metres, when one end is higher than the other and the roof is flat. The ceiling and the other walls follow.
- holes on a room on floor 1 and up: where it is open down to the room below. A list, and each has p with its corners. The railing is drawn by itself.
- north: how many degrees clockwise from the top of the page north is.
- floor_material: parquet, tile, slate, concrete, paint, carpet. facade on outer walls: panel (standing boards), lap (lying boards), brick, plaster, stone.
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

Changing a part of a home that is drawn already:
- I can give you a text that begins with "This is my home as it is drawn in Windowlit now". Then follow that text: answer with the few changes it describes, never with the whole file.
- If I ask for a change and have not given you that text, ask me for it. I get it with "Copy my home for a change", beside these instructions.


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

</details>

## A house you already have as a 3D model

Open it as one `.glb` file: **Draw the house → Start from … → Open what you have …** The house is shown as it is, and its walls and rooms become the drawing. Doors, lamps and what is not included are in [A house you already have as a 3D model](docs/3D-MODEL.md).

### What to tell the assistant

The text to give an assistant that builds the model is [in the same guide](docs/3D-MODEL.md#what-to-tell-the-assistant).
