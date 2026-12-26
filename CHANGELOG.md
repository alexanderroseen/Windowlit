# Windowlit changelog

## 1.0.1

- On a phone the house in 3D has the screen almost to itself. Search, layers, settings and the 2D plan are under **More** (⋯), the compass and **Reset view** come when you have turned or moved the view, and the panel is folded away until you tap **Control** or pull it up. An alarm and what needs you are always shown. A computer and a wall tablet are as before.
- On a phone the panel lets go of a room when you have moved the picture away from it.
- The dots of the rooms no longer lie on top of the buttons for the floors.

## 1.0.0

The first full version. What you have drawn, chosen and saved in 0.4 is kept.

- The house can always be shown as at night: **Settings → Appearance → Time of day**. It follows the sun until you choose, and it counts for this screen only. **Only function** uses it too.
- The colour themes can be chosen on every screen. The choice **Previous look**, where they were missing, is gone: all screens have the same look. When a screen has a theme of its own, Settings says which one the rest of the home has. In **Low** picture quality it is said on each theme that the house keeps its look.
- In the theme **Sketch**, string lights, street lamps and garden spotlights no longer leave a white patch on the ground.
- A garden spotlight that stands beside a spruce, or in among its branches, lights the lowest branches the most and the top the least, wherever you look at it from. It was the other way round, and a lamp near a wood could light the whole of it.
- **Grid** under **Plan → Measure** is seen: blue squares of a metre on the ground around what you look at, and on the floors.
- **Back**, which is there when you come to the house from another card, no longer covers the buttons that move the view.
- The large text on a wall tablet is made smaller when a long word has no room, instead of breaking the word.

## 0.4.9

- Each card can have colours of its own: choose them under **Colours of this card** in the settings of the 3D card, the quick card and the dashboard. Without a choice a card looks as the rest of the home.
- Tap a garage door, a blind or a lock in the house and choose **Open …**, **Close …**, **Lock …** or **Unlock …**. You are asked before anything moves. Before, this was only there when you held your finger on it.
- The **Family SUV** in the catalogue and in the show home is drawn anew after photographs of a real car: a proper front, doors, handles and tall rear lamps.
- A garden spotlight lights a tree from below. A spruce is lit at its lowest branches, a crown with leaves underneath, and a bare tree softly all through. All of it is dimmer than before.
- **Adjust light** shows the same on every screen, and is still there when the page is loaded again. No helper is needed.
- A fridge, a shower or a lamp from a house that was saved with an early version is no longer left out.
- A door or a window that is selected in the drawing tool is framed in the 3D preview. Before, a filled box covered it, so its look, its colour and its handle could not be seen while you chose them.
- The texts have one name for one thing: British spelling, **Turn off** for everything, **My usuals**, and no menu that is not there. Text of your own is not touched.
- The kitchen of the show home has no gaps between the fridge, the counters, the cooker and the larder.

## 0.4.8

Found by an outside review before 1.0.

Locks, gates and alarms
- The question on a direct button in the quick card says what will happen: unlock or lock, open or close, arm or disarm. If the lock, the gate or the alarm changes while you are asked, nothing is sent.
- A lock, a gate, a door, a window or an alarm on a direct button is always asked about, also with `confirm: false`. It takes one more tap than before to lock.

Your data
- Restoring an earlier point can always be undone: the way back is saved before anything is changed. If something fails halfway it is put back, or you are told exactly what was changed.
- A bus route drawn on another screen is not written over when it could not be read first.
- When Home Assistant is busy for a moment, what you save no longer ends up in another place.

Views
- Security overview says when a camera does not answer, instead of that all is quiet.
- The power of the house is right for meters that report in mW or GW, and a meter that was silent when the page opened is found when it answers.
- The dark screen wakes with Tab, so that you see where you are. Pictures from the doorbell stop being fetched when nobody moves.
- The next departure is right the nights the clocks change.
- When the weather source is silent and you have not chosen one, another that answers is used, in every view at once.
- The lock of the front door is found in every home, by the door it sits on. The locks of a car or a freezer do not count.

## 0.4.7

Home and the quick card
- When the thermometer you chose for Home stops answering, another thermometer in the same room answers instead of a dash.
- Locks and alarms that want a code open Home Assistant's own box for it, and the button says so. Good night names the door that wants a code.
- A thermostat that is off says Off instead of 0 degrees, and one with two goals shows both.
- **Only function**: one choice for a dark theme, the house as at night and no weather in the picture, for a screen that should be as calm as possible.
- A lamp that is drawn but belongs to no room, such as a string of lights in a bush, no longer shines in every picture of the house. Draw the pictures again to see it.
- On a phone the plot goes on all the way to the edge beside the house, instead of a blurred strip. Draw the pictures again to see it.

3D view
- On a phone you pull the menu in the 3D view up and down by the row of tabs. It follows your finger, stays where you let go, and works the same in **Control**, **Check**, **Explore** and **Plan**.
- A choice in the menus of the 3D view stays under your finger: the list no longer moves when you change a setting.
- **On without motion** no longer warns about a lamp that is on for the mood in a room where motion lights another lamp, also when the automation is made from a blueprint.
- Tap a door that has a sensor and choose what it is: a front door, an interior door or a window. An interior door never warns.
- Where the power goes follows the electricity to the car: a blue line from the meter to the charger and on to the car, with how full the car is and how fast it charges.
- When it is cheapest to charge the car, for a contract with a price by the hour. It is advice only: nothing starts or stops the charging.
- The price of electricity by the hour is read from more integrations, among them Nord Pool, Tibber, Octopus Energy, ENTSO-e and EnergyZero.
- Choose a day and see the sun of that day: the shadows at any time, the day played from sunrise to sunset, and the hours of sun on every part of the plot.
- **Settings → Advanced → Measure all screens for a day** says how well each screen in your home manages the house, also a tablet on the wall: how smoothly it turns, how fast it opens and how busy the screen is.
- **Colours** says which themes change the house and which change only the menus.
- A tree lit by a spotlight keeps its branches and the colour of the lamp, also in snow, instead of turning white.
- The garden map can show an aerial photo of your plot: name it in `plants.json`. See the garden guide.

Furniture
- Lamps for the deck: one that lies in the boards and shines up, and one for the edge that shines out. Drag the second one near the edge and it goes into place, turned outwards. Both light the boards and the grass around them.
- Search for furniture in Dutch, French, Spanish, Italian, Polish, Danish, Norwegian, Finnish or German, also when Windowlit itself is in English. It follows the language of Home Assistant.

Everywhere
- Dates and clock times follow the date format, the clock and the country chosen in Home Assistant.
- Whoever may not change something is told that only an administrator can, instead of "Could not save".

## 0.4.6

Home and the quick card
- The picture of the house keeps its size on Lighting also when a scene is on.

3D view
- An example home is told in your units and your money, with the sun and the seasons where you live. A tap on a thing in it tells how it is.
- The card does less than half the work when something changes in a home with thousands of entities.

Drawing the house
- A garage door can have a lock, on the left or on the right.
- Choose for each surface on the plot whether its snow is cleared.
- A driveway and a path that are cleared keep their own colour when snow lies on the ground. They were white like the lawn.
- A dark floor in a drawn room stays dark when its lamps are on in the evening. Slate looked brown.

Plants
- The plant map counts the hours of sun for the summer where you live, and a home you have drawn gets shade from its own house, trees, sheds and neighbours.

Screensaver
- Flag days for Norway, Denmark, Finland and Iceland, and the national day for ten more countries, each with its own flag. The settings say so when your country has none.
- Advent candles are on from the start only in countries where it is a common custom to light them at home. Turn them on or off under Settings, Screensaver.
- The bus keeps to the left of the street in countries that drive on the left.

## 0.4.5

Installation
- The first view after an installation or an update opens in about half the time over a mobile connection: the code comes in about 20 files instead of 300. HACS downloads it as windowlit.zip, and the readable code stays in the repository.

Home and the quick card
- The edge of a deck with a string of small lamps is as sharp as the rooms when you go close, and its boards have no pattern of squares. Draw the pictures again to get it.
- A sign with a value that changed while the pictures were drawn, such as 44 W, no longer stays in them.
- The picture of the house has the same size on Home, Rooms and Lighting. It was taller on Lighting on some wall tablets.
- A thing outdoors can be marked Belongs to a neighbour. The screensaver then tones it down like the other houses nearby, wherever the plot line runs.

3D view
- The two example houses stand in a street with neighbours: Layers, With the neighbourhood.
- The things in an example home have names in your language. They were in English in every language.
- Dark tiles stay dark grey under a warm lamp in the evening. They looked brown.
- The joints between the panels of a garage door are seen from above too.
- On a phone the buttons for the floors are one slim column with 2, 1 and a sign for all floors apart. They covered the side of the house.
- A garden spotlight lights the tree or shrub it stands by, up into the crown, in every season. Only a spot on the grass was seen.
- The Swedish texts say sensor everywhere, as Home Assistant does.
- The show home has spotlights by three trees and a shrub, a string of lights above the deck and one in the cherry tree.

## 0.4.4

3D view
- The first time you open an example home on a screen, its lights come on one room at a time, in under two seconds. Touch the picture and they are all on. A home you have drawn never waits for it, and neither does somebody who has asked for less motion.
- The box over the example home says what Windowlit is for: see, understand and shape your home. Close it once and it stays short.
- The example villa has a facade, a tiled roof, a deck, lamps by the door and along the path, and plants round it.
- Before you have drawn your home you see the furnished show home, and its made-up lights can be turned on and off. Nothing in your own home changes. It was an empty flat where no light answered.
- Things without a room: under Explore you see every device in Home Assistant that has no area, with the room its name or its place in the house suggests. Put it there with one press, or all of them at once. Windowlit first tells you which automations are aimed at that room and will include the thing. Every move can be undone, and what needs no room is put aside.
- Change room from the box of a lamp or another thing in the 3D view.
- Make two rooms one: everything in the first moves to the second. An empty room is only removed when you say so, and never while an automation, a dashboard or your drawing uses it.
- The mark of a room where something moved is faint at night. It made a dark floor almost white.
- Where the power goes shows where it comes from too: lines from the solar panels and the home battery, with dots that run the way the electricity goes, faster when it is more. The meter says how much you buy or sell.
- The weather is seen in the sky: rain and clouds make it grey, and in fog the street behind the home disappears.
- The show home has solar panels, an inverter, a home battery, an electric panel, a sauna, an exercise bike and an alarm panel, and its sensors sit where they would in a real home. Sun and battery follow the time of day and of the year.
- Choose where the flag stands on flag days: Settings, Screensaver, The flag on flag days. Press the plot, and save.
- A wall that meets an outer wall at a window stops at its face. Its end stood in the glass and flickered. Build a drawn home again by saving it to get it.
- A ground source heat pump shows where its heat comes from: choose boreholes or a loop in the box of the pump, and turn on the heat map. The place is suggested clear of pools, sheds and saunas, and can be moved. The way to the rooms with underfloor heating is shown too.
- The signs of the electricity meter, the solar panels and the home battery no longer cover each other, and can be hidden one by one.
- A wall and north can have any angle, not only steps of 15 degrees. The length of a slanted wall can be changed without turning it.
- A door and a window can stand edge to edge. A new one beside another moves aside or becomes narrower instead of being refused.
- A tree has a name of its own: Draw the house, Plot, Everything on the plot.
- A tree can be one of the plants in your plant list: choose it in the same place. Only a sensor could be chosen before.
- A tree has its lamps: choose them in the same place, and they are in the box of the tree in the 3D view.
- A room, and another floor in a part of it, is closed by a tap on its first corner wherever that corner is. Off the grid the tap landed beside it and added one more corner.
- Another floor in a part of a room can be a narrow strip, such as in a doorway.
- A deck has a colour of its own: Draw the house, Plot, Everything on the plot. The boards, the railing and the stairs follow it.
- When you add one thing after another, the tool stays open. It went back to the list of tools each time a thing was saved.
- A thing is saved in about half the time, and the house stays in the picture while it is built again.
- Motion sensors for the wall, a corner and the ceiling, and robot vacuums and mowers, can be connected to your own. Lamps, herbs and lanterns stand on the table when there is one.
- Lighter for the tablet in a home where much is measured: the 3D view and the quick card take in the changes a few times a second instead of every one. An alarm, the doorbell and what you press yourself never wait.
- A roof can have an edge round it, with its height, how far it sticks out and its colour: Draw the house, Roof. A flat roof gets a board all the way round, a gable roof its bargeboards.
- A flat roof can lie higher above the ceiling, and the walls go up to it: Draw the house, Roof.
- The drawing tool stays open when somebody changes the furniture on another screen. It closed, and what was not saved was lost. It also opens when you press it while the home is still loading.
- A facade can have lying joints, with the distance between them: Draw the house, Materials. A kerb is drawn as a line on the plot and follows the ground: Draw the house, Plot.
- A door has a look: flat, half glass, glass with a rim, all glass, a round window or three small ones, with its colour, its thickness and the side of its handle. Doors and windows can have a frame of their own colour: Draw the house, press the door or the window.
- A wall can be glass with posts, at any angle. Two that meet share the post in the corner: Draw the house, press the wall, The wall is made of.
- The sheds with eaves have lying boards on the walls.
- A bath that heats and is almost there says 39°, not 39 → 39°.
- The screensaver shows no stars while it snows or rains.
- More files can become your drawing: a PDF (choose the page, and it is the picture you draw on), a home from Sweet Home 3D (`.sh3d`: walls, rooms, doors, windows and the furniture that is in the catalogue) and a house as `.obj`. You see a home before it is used, with a list of what did not come along.
- A chair under a table and a curtain behind a sofa no longer give "Collides with". Lamps, screens and real collisions still do.
- The day for the bins is right west of Greenwich, and when the screen has another time zone than the home. "Morgen", "demain", "27.12.2026" and the like are understood in eleven languages.
- A sensor on a freezer or a letter box, and a light strip under a bed, start at the right height in eleven languages. What you have placed stays where it is.
- The first picture of a drawn house is from lower down, with the sky above the roof. Choose Inside, and the camera rises so that you see into the rooms.
- The first time you open a house on a screen, its lights come on room by room. Touch the picture to skip it. It does not happen if your device asks for less motion.
- Lights no longer glare over the front of the house in the middle of the day, the lawn goes on outside the plot in the same green, and the ground fades into the sky.
- With several houses, each one has its own drafts in Plan, and neighbours are only drawn around the main house. Removing a house also removes its pictures. A house that is removed on another screen says so.

Home and the quick card
- The evening and night pictures of the house have quiet grey surroundings instead of a large blue field. Draw the pictures again to get them.
- Every small lamp along a deck is seen by itself also when it is dimmed, instead of one blurred band, and the boards show in the light. A lamp outside no longer brings the light of the lamps beside it. Pictures are saved with a little more detail.
- Changing between the plan and the section on a phone no longer shows the wide picture, cut off and stretched, for a moment.
- A room can have its own floor colour and another floor in a part of it, with a strip between them. A wall can be painted or have standing boards towards a room. All of it is chosen in the drawing tool.
- A dark floor keeps its colour by day when a lamp is on, instead of turning brown.
- A warm lamp on an outside wall is warm in Focus, Neon and Sketch too. It was pink, with a hard edge.
- Things can be placed at the height you choose: an oven in a tall cabinet, a light strip behind the television, a ceiling lamp that hangs lower. Write the height above the floor when you add or edit something. It keeps that height when you move it, and Set it down puts it back.

Screensaver
- The house keeps its shape when it moves aside for the clock and the texts. It was drawn too wide, and part of it could be outside the picture.

## 0.4.3

3D view
- A new demo home to try, the show home: two floors, a garage, a deck and a garden, furnished in every room, with people, weather, heating, an electricity meter and the price hour by hour. Choose it under Configure, or write `house: show-home`.
- The neighbourhood is whole from every angle. It was cut to a round island when the camera looked at the house, and jumped back when you moved on.
- The Wi-Fi layer can show only the nodes, and a device you choose, such as your phone, keeps its name in the picture until you take it away.
- One way in for what you already have: a picture, an SVG or DXF drawing, a whole house as `.glb` or a drawing saved from Windowlit. Choose the file, or drop it on the drawing, and the right tool opens. A PDF, DWG, Sweet Home 3D or OBJ file is told what to do instead.
- A drawn home with two floors has one whole facade: the edge of the floor no longer shows as a band between them.
- Shadows on the walls are right: the eaves shade the wall below them, also upstairs, and the dark band over the windows is gone.
- Pets: your dog or cat walks in the 3D view where its sensors say it is, by a flap, a room sensor or GPS. Off until you turn on the layer Pets.
- Lamps, heights and trees are understood from their names in German, Dutch, Danish, Norwegian, Finnish, French, Spanish, Italian and Polish.
- Rooms and machines are understood in the same languages: an open fridge is not an open door of the house, a washing machine that is done is told, and a kitchen gets the light of a kitchen.
- A sliding door in a drawn home shines in the evening and lets the sun into the room, as a window does, and doors are called by their rooms: Door between Hall and Kitchen.
- Broad-leaved trees are lighter to draw, with the same outline, height and colours.
- Walk around begins in the living room when you look at the house from afar, not in whatever room is in its middle. Go close to a room first and you begin there.
- Plants are drawn in the month of the place: spring comes early in a mild climate and late in a cold one. Three palms for the garden.
- In English a number has a decimal point, 5.4 kW, and a name is left as it is: a Front door lock was called a "locket" and a Carport "Carporten".
- The sheet of a room stays where you have scrolled when you choose Humidity or another curve, and an open table stays open.
- The drawing tool on a phone: help for fingers instead of mouse and keyboard, and the 3D preview no longer covers the tools.

Appearance
- Choose the colours: Graphite, Focus, Neon, Birch, Terracotta or Sketch, for every screen in the home or only for this one. Under Settings, Appearance. The 3D card, the quick card, the dashboard and the plant map follow.
- Focus and Neon show the house in 3D in dark tones with thin lines, in evening light the whole day, so that what is lit stands out. Not on Low quality. Go close to a room and its floor and furniture get fine lines in the colour of the theme.
- Sketch shows the house as a drawing by hand, with pencil lines on paper in the light mode and as a blueprint in the dark. What is lit is coloured in, and the house has its measurements: over the outer walls, and between the walls of a room when you go closer. They can be turned off under Settings, Appearance. Not on Low quality.
- Home and the quick card have pictures of their own in Focus, Neon and Sketch. They are drawn with the other pictures the next time those are updated.
- The Security overview shows the rooms of its plan in every theme, not only their outlines.

Language
- Swedish is included. A home in Swedish reads Swedish from the start, and nobody else downloads it. A language file of your own goes first.
- Lists are sorted as in the language of the home.

Quick card
- A room that found its area by its name has its lights here and in Home too. They were only in the 3D view, so a home drawn by the guide looked dark.
- The plan of a home without pictures shows its rooms with walls around them, and Home writes their names. It was a white box.
- A phone shows the picture of your drawn home at once. It began with an empty plan.
- What is round the picture melts into the colours of the garden instead of showing streaks.
- A home on two floors: only the rooms in the picture have a sign in it, and the others have a button each below.
- The example homes have no snow in summer.
- Lamps that Home Assistant has as a group are one row in the room, and unfold one by one. Choose lights in the room shows groups, every lamp or a list of your own, for the room or the whole home.

Drawing and furnishing
- A first home out of your areas: Windowlit draws a room for each area in Home Assistant, on the right floor, with doors, windows and its lights. Under Start from … in the drawing tool. The sizes are guesses.
- Drag a wall and the rooms beside it follow, with the walls that meet it. Doors and windows stay where they are. Two buttons under Selected do the same, 10 cm at a time.
- A drawing from an AI assistant keeps its lights and furniture also in a home that showed the example until then.
- Twelve things that are common in other countries: electrical panel, furnace, window air conditioner, water softener, solar water heater, water tank, roller shutter, pool pump, portable generator, mosquito net, squat toilet and tatami mat. Eight of them show what Home Assistant says.
- A drawing with measures on paper: every floor in a true scale with walls, doors, windows, areas and measures, to print, save as PDF or save as a picture. Under Plan, File and export.
- Choose the facade in pictures: vertical or horizontal boards, brick, render or stone, and its colour, for one wall, several you mark, or the whole house. It is seen outdoors only, and the gable follows.
- The box for drawing files no longer says that it takes a PDF. Save the PDF as an image and trace it.

## 0.4.2

Drawing and furnishing
- Choose what a roof is covered with, tiles, sheet metal with seams or roofing felt, and its colour, under Roof in the drawing tool.
- Every home can draw its own pictures of the rooms, with the same button as the pictures of the quick card.
- 18 more things in the catalogue, among them a sofa bed, a school desk, a sailing dinghy and a snow guard that follows the slope of the roof.
- Rugs lie on the floor instead of inside it.
- The plant map shows the whole plot, has the search first, and opens from Explore in the 3D card.
- The example homes show what can be connected: washing with time left, curtains, heat, air, a car that charges and coffee.

Quick card
- Quick card: lit rooms show in the picture by day too, in a warm tone against a slightly cooler home.
- Home: a door that is locked but stands open gets no green tick, a paused player says Paused, and the headline is not repeated in the row below it.
- A quick card added from the picker opens a room with its picture. Cards that are there keep their list.
- The picture of the house stays white until the snow has melted, not only the day it fell. A sensor of your own can say so (`image: { snow: … }`), and `season: winter` or `summer` works again.
- The plan has pictures with snow too, as the house already had. Update the pictures once to get them.
- What is beside the picture goes on in its own colours, without a seam.
- The plan can show the time a machine has left, what the electricity meter shows now, and lines to what uses the most, where the things stand. A tap shows the day hour by hour. Off until chosen under Image.

3D view
- Signs in the 3D view no longer lie on top of each other. They move apart, and a value without room is shown when you come nearer.
- A Zigbee device looks like what it is and sits where such a thing sits, also when its model is not a known one. What somebody has placed stays put.
- The collection day is shown at every kind of wheeled bin from the catalogue. "Bin A" in its name says which one is emptied.
- Snow clings to the walls that faced the wind.
- On a phone the row of layers says how many are on instead of cutting the first one off.
- Light level also rates the walls: a wall that is too dark has the same blue-grey lines as the floor, and a tap on it gives its figure. In a home on several storeys each one is measured on its own floor.
- On a walk in Ultra the ceiling lamp nearest you casts real shadows, room by room.
- With a room chosen its walls stand out too, not only its floor.
- On a weak tablet Auto can now go all the way down to Low when Medium still runs slowly. It says so, Undo keeps Medium, and it does not go back and forth. A quality you have chosen is never changed.
- Auto starts lighter on Fire tablets and on screens with 4 GB of memory or less, where the browser tells it.
- Power, light level and signal strength reach the 3D view at most every other second. Lamps, locks, doors and alarms still show at once.
- Doors, windows, garage doors and blinds in your own 3D model follow their sensors when they have `ha_entity`. Open the file again to get them.
- A robot mower that tells its place in metres from the charging station, on a map of its own, is shown where it is. The card finds out how that map is turned by comparing where the mower has driven with the lawn map.
- A hot tub or a pool from the catalogue can be connected to its thermostat. A sign says 37 → 39° while it heats, and how warm the water is when you are near. When the bubbles are on, the water moves and steams.
- The care advice of the plants follows where you live: spring comes earlier in the south and later up high, and the months are turned around south of the equator. An administrator can move them one month either way.

Dashboard
- For administrators: the box of a lamp, a cover or a lock has a Why? button with the short answer to why it turned on. Names of automations and scripts that are gone no longer count as missing.
- The security overview has a picture beside each outer door, from the camera that sees it best, and says who used a lock.

Screensaver
- In a drawn home the house fills the screen. A flat is shown open from above, and one on several floors shows one floor at a time.

Storage
- Before a restore or a twin file, the house shows what moves, from where and to where.
- A failed save says so. A start that fails says why, in your language.
- Windowlit can be removed and added again with the home as it was.

## 0.4.1

Drawing and furnishing
- A whole house as a finished 3D model (.glb), from Blender or an AI assistant: it is shown as it is, and its storeys, walls and rooms are found, so lights and sensors work as in a drawn home. The model is made lighter when it is read. The guide has a text to give the assistant.
- A drawing that an AI assistant writes from your floor plan: copy the instructions, paste the answer, and see the house before it is used. Centimetres, rectangles and other ways to write it are put right and told; what is wrong is told with its wall or room, ready to copy back.
- Lamps in a model or a drawing get their place when the drawing is saved, if they have none.
- Rooms on the second floor stay there when the drawing is saved. A drawing that was saved wrong is mended when it is read.
- 329 more lamps, found by number, from Calex, Cync, Airam, Deltaco, SwitchBot, Malmbergs, Hombli, SONOFF, Feit, eufy, Wyze and Smartwares.
- 51 more things in the catalogue, among them a ventilation unit. It, the bathroom fan and the cooker hoods link to a fan and say off, on and speed.
- On a phone the panel folds down while something is moved, and Back no longer covers Save.

3D view
- The rings around plants show up close, where their names do, and all of them while plants are moved. From afar they no longer cover the garden.
- The light on a deck is as sharp as the light in a room, and small lamps on its edge are single points of light.
- About a third fewer things to draw, so it runs lighter on a phone and a wall panel, and the start is quicker.
- While the house loads it no longer stands still for long: the first picture is prepared beside the rest, and pictures and updates come with pauses until everything is in place. Whoever turns the house gets every picture.
- An unlocked door has Lock and an open gate has Close. Both ask first, and tell when there is no answer.
- Light under kitchen units follows the strip round corners, and a porch lamp no longer shines through the roof above it.
- Networks: signs do not lie over each other, the chosen and failing links are always seen, and a line is as thick as its traffic where the router measures it.
- Snow on 26 more roofs and lids, and the sign of a heater, a heat pump or a fan high on the wall hangs below it.

Quick card
- The evening pictures look the same whatever hour they are drawn: the moon and the clouds of that hour no longer decide how dark the walls are.
- Pinch to zoom works also when a finger lands on a lamp or a room sign.
- South of the equator the summer and winter pictures are drawn in the right season.

Dashboard
- Lighting shows the scene that is on, with one slider for all its lamps.
- Good night asks about locking a door that is unlocked, before the lights go out.
- Something that needs a hand can be put off for an hour, until the evening or until tomorrow morning.
- For administrators: why did it turn on? Who changed a thing last, how sure that is, and which automations start, read and control it.
- The picture of a room is larger on a phone and shows a small lamp that shines alone. Also in the room names each thing once.

Screensaver
- It has less than half as many things to draw, and draws ten times a second instead of up to twenty-four, so a wall panel works less.
- The house is no longer loaded a second time on a slower screen. What the screen could not keep up with is remembered for a day, in the 3D card too.

Everywhere
- Every sheet is pulled down with a finger, with a handle that shows it: rooms, the panel in 3D, questions and the boxes on the dashboard. Close is still there.
- Temperature, wind and limits are told in the unit of the home, and saved limits keep their meaning.
- The house model and other large files are sent packed: a drawn house of 3.6 MB is 0.8 MB on the way to the screen.

## 0.4.0

3D view
- Ultra can show a room in light that was worked out beforehand: soft shadows and light that has bounced off walls and floor, with one part per lamp so that it follows what is lit. The files for a home are made outside Windowlit; without them a home looks as before.
- Linen, weave, walnut, oak and plaster in Ultra, darker corners where surfaces meet, and shower glass you can see through.
- Look here: a tap in the house turns a camera to the saved position that sees that spot best, and says which.
- The things a home was drawn with can be moved, turned, copied, hidden and replaced like the furniture, and the list says what a thing is.
- Signs are chosen in one place: a whole sort, or one single thing. A leak or a fault is always shown.
- Snow on sheds and playhouses, frost on the lawn, and lee behind a tent.
- The house is no longer grey in the distance on a phone, and no black patches on walls seen at a low angle.

Dashboard and quick card
- A room sheet is pulled down with a finger, in every view. Close is still there.
- On a phone the house comes right after what has to be done, and the rest below it.
- On a phone the picture stops below the whole header of Home Assistant.
- Water and gas by the hour and the month, from the Energy dashboard, with sun, battery and hot water beside the electricity.
- The air of each room over the day.
- The weather in the quick card is in the language of the home.

Drawing and furnishing
- Wall view: what hangs on a wall goes up and down, and any wall can be chosen.
- Windows of six shapes, also with the point down or a sloping underside, and a deck round the corner of the house.
- 516 more lamps, found by maker, number and socket under Add object.
- 42 everyday things and more fittings outdoors in the catalogue, and sizes with a source for most of it. What already stands in a home keeps its size.
- On a phone the search and its hits come into view.

Screensaver
- The robot mower can be shown: the mowed lawn, what it drives around and where it is. Off until you choose it.
- A long line wraps instead of being cut off.

Speed
- The 3D card reads 76 kB less at the start and the quick card 23 kB less, and the catalogue is fetched in parts: a home with one bed fetches 19 kB of drawings instead of 87.

## 0.3.5

Screensaver
- A tree that stands in front of the house, or that you have turned off, stays away. It blinked in and out as the view moved.
- "Open" stands at every open door and window, not as an arrow at one of them, and an open window is a sentence of its own.
- One clock while it loads, not two.

Quick card and dashboard
- The car is in the picture of the house while it is at home, in the garage or on the drive, with the light of the hour. It can be turned off in the editor and is left out in guest mode.
- The plan lies the same way as the section and the 3D view: the entrance downwards. A picture held upright only turns a house that is long.
- Both show when the pictures have been drawn again (Settings, Update the quick card picture).
- "Open since" is when the door was opened, by the history in Home Assistant, not when its sensor came back after a gap or a restart. When nobody knows, no time is said.
- Zoomed in, the picture tells more: signs with temperature, open and TV. Two taps go to a room.
- A television that is on shines in the picture, and the plan has the dots of the lamps outside.
- The same colours in every tab of the dashboard: amber for what is on or worth seeing, coral for what has to be done, a green tick for what is fine.
- A room has one temperature in every view.
- A room with every lamp off is dark in its computed picture, not black.
- The lock of a car and the door of a freezer are not what the house needs, on the dashboard and the screensaver too.

3D view
- All floors apart: every floor of a home at once, with its name, lamps, doors and alarms.
- The garden can slope: lamps, plants, trees, cameras and furniture stand on the ground they are on.
- Thermostats, meters and sensors for the air say how they are doing in words, and a roller blind indoors follows its cover.
- "All on at max" counts wall lamps, floodlights and rooms as when they are lit.

Drawing and furnishing
- Drawing the house is easier the first time: a room gets its walls, Undo is there in every step, and a button finishes what is half drawn.
- Eleven more garden plants, a play kitchen, wicker furniture and an exercise ball.
- A lamp with a Swedish name gets its right shape.

Language
- A language chosen on the screen is followed at once in every card.
- The reason something failed is told in the language of the home, and so are the states.

## 0.3.4

New card: the whole dashboard
- Home, Rooms, Lighting and More on one page, for a tablet on the wall or a phone. Add it from the card picker: it shows what your home has without any settings, and an editor changes the rest.
- When someone rings the doorbell, the camera at the door is shown for a minute. A visit nobody saw stays on Home with its time.
- A home without a picture says so, and leads to where it is made.
- Electricity hour by hour with the price of the same hours, and the month so far against last month to the same day.
- While you were away: at most five things that happened since you left.
- A Home of one's own on the phone, and a guest and babysitter mode that hides locks, cameras, calendars and people but never an alarm.

Quick card
- A room can have a computed picture of its own (room_pictures): one per lamp, added in the browser, so that it follows the colour and strength of every lamp.
- A lit lamp shows much faster: only the room that changed is drawn again.
- The climate shown is the thermostat of a room, never a hot tub or a freezer. You can choose another one in the editor.
- Lamps outside shine in the picture of the house and the plan when they are lit, on the deck too. Shows when the pictures have been drawn again (Settings, Update the quick card picture).
- A saved picture no longer has the snow and the car of the day it was drawn.
- A washing machine, dryer, dishwasher or oven says how long it has left: "25 min left, done 18:40". Also on Home, on the screensaver and when you tap the machine.

Safety and status
- "Untouched since" is when a lock or a door was last used, not when its sensor came back after a gap in the wifi or a restart.
- Security overview says when a garage door is open and when a lock or a door does not answer. The lock of a car no longer counts as the house.
- An alarm that does not answer is told before a flat battery, on the warning line of the quick card and on the screensaver. Neither hides the other.
- The sentence at the top of the 3D view is about the house: the lock of a car or the door of a freezer is listed, but no longer makes the home unlocked or open.
- Sensors only asks where a door sensor sits when it matters: not for a car, a dishwasher or a letter box, and not when the name says it is a window.
- A group or a helper such as "Any door open" is not counted as one more open door.
- The bins on the screensaver are for the right day after midnight: a sensor that still says "tomorrow" from last night means today.
- A whole day in a calendar says "tomorrow" in the 3D view, not "tomorrow 00:00".
- Screen readers hear when a door is opened, when the last lamp goes out and each step of the house check, not every lamp.
- The light from lamps on the ground has no coloured specks on an iPhone.
- On a phone the tab row stays under the picture while the page scrolls, and the house no longer moves when you change tab.
- The panel on a phone is pulled up or down by its title row. The arrow makes it larger or smaller.
- Light strings in plants are found under Plan, Move and add, and on the plant itself. They were in Settings, Your home.
- Dropdowns look the same everywhere, and a choice in Settings leaves you where you were in the list.
- On a phone a panel opens at its top, also from far down a list, and going back takes you to where you were.
- A scene that does not respond says so, and one with a group of lamps counts the lamps in it. A refused scene gives one message, not two.
- The house check shows its step also beside the picture, where the panel scrolls by itself. What has passed leaves Coming up.

Drawing and furnishing
- Windows and doors in a drawn home are glass again. They had turned solid grey.
- Things that belong on a wall start at the right height, and lowered walls no longer hide what hangs on them.
- Doors, hatches, lids, fridges, freezers and an outside blind can follow a sensor and stand open in 3D.
- Things on a roof follow its slope.
- A lamp that is placed with a model number has its own shape from the start.
- The catalogue has 38 shelves, and its search understands endings, compound words and a wrong letter.
- Machines, heating, a home battery and a water leak sensor from the catalogue say how they are doing on a sign.
- Light frames, hanging lanterns and tracks with spots hang from the ceiling.
- Lamps from the catalogue shine from the part that is lit, and wall lamps shine up, down or both, as they do in real life.
- Furniture in a room no longer stops the sun from reaching the floor.
- Light strips indoors can have corners.
- Solar panels and other things lie on every shape of roof, also on a carport, and you are told when a changed roof leaves something behind.
- The first tap on Add object works while the catalogue is still being read, and the catalogue loads in parts.
- More than a hundred new things in the catalogue: for the kitchen, play, Christmas, the garden and the shore, and smart things that show how they are.
- Things placed on the lawn stand on the grass, and plants can stand inside a greenhouse.
- Lamps and trees with English names get the right shape. Birch, maple, rowan, spruce and pine in the plant list are drawn as their species.
- Try an extension: draw a deck or a room by an outer door and see it with sun, before and after. Your home is not changed.
- A plant list can be read from a CSV file.
- In a home with two floors, lamps, furniture and sensors belong to the room on their own floor.

3D view
- After a lost connection the house keeps its last picture and view until the new one is ready. It used to be empty for seconds.
- The light from lamps outside falls on the deck and is warm all the way out.
- Walk around works in the garden too, starts looking into the room and gets into every room.
- Trees in front step aside when you look into the house.
- Menus are one list with clear groups, in the same style everywhere, and a row starts its tool. In a room the lights come first.
- Sensors and devices can be moved without choosing them under Layers first. The button was there but did nothing.
- Layers that are shown while you move things are put away afterwards, also when you leave before they have loaded, and are never saved as your choice.
- The help row for moving furniture no longer covers the compass, and Add object can be read on its button.
- The symbol of a camera no longer grows over the wall when you look into a room near it.
- Undo in Layers works again, and words are no longer split at 200 % text.
- Curtains are drawn as far as their cover says, not only open or shut.
- In winter there is snow on small roofs, sheds, sandpits and well lids too.
- In a home with many lamps the room you look at is always lit: the light follows the view when it has come to rest.
- Seen from outside, the lights go to the lamps outdoors before those under the roof, and a lamp close to a wall, a railing or the ground no longer burns a white spot.
- The picture no longer stops for a moment each time something changes in Home Assistant. In a large home on a wall tablet it could stand still for seconds.
- Dark floors no longer glow orange at night.
- A white wall under warm lamps is white and not orange, and several ceiling lamps in one room no longer burn it out. Colours you have chosen are kept.
- Buttons that did nothing work again: the heat log, the lawn's list, Customize Check, your own cameras and Move several.
- A home in another language than English shows one language: sentences, clock times and sunset follow Home Assistant.
- The choice between Wi-Fi and Zigbee is shown once, in every language.
- An outdoor lamp beside a door no longer leaves a bright spot on the wall.
- Lamps inside no longer light the outside of the roof: a gable above a lower roof keeps its own colour.
- Plants with older or translated names get their care advice.
- An automation made from a weekday habit works on Fridays too.
- Coming up leaves out the next backup.

## 0.3.3

3D view
- Fingers move the view the way they do on a map: pinch to zoom, turn and drag at the same time, and two fingers side by side to tilt. The same can be done with buttons.
- On a wall panel the view switch is whole again, and tab names no longer break inside words.
- Streets are drawn with the neighbourhood, also without a bus route.
- Walk out through every door of your home, and no further than the plot. The robot mower and the plant map follow your own boundary.
- Facade lamps can be tapped, and signs are as wide as their text.
- The 3D view starts with less to fetch: the furniture catalogue and the light strings are read when they are needed.

Quick card
- Each lamp lights its own place, also when it is part of a group.
- The room sheet can show a picture of the room with a dot on every lamp (`image.room_sheet: picture`). The list is still the default.
- On a phone the buttons are under the house.
- Winter days are no longer brown, and there is no moon over the compass of the plan.
- With the language set to automatic, the card follows the language of Home Assistant. A language chosen in the settings is used from the start.
- Warnings take one line, with what matters most first and the rest behind "+ 2 more". Fog and snow no longer cover it.
- The doors of a car, a fridge, a dishwasher or a letter box are not counted as doors of the house, unless you choose them.
- The space beside the picture has the colour of the picture instead of a dark bar.

Safety and status
- A smoke alarm that does not answer is never shown as calm.
- A door or window sensor that stops answering waits a quarter of an hour before it is reported, is called by its name and can be silenced until it answers.
- When something cannot be loaded, the card tries again by itself.
- Babysitter mode only shows controls that can be used, and still tells whether the doors are locked.

Catalogue
- Vehicles: cars, two-wheelers, a pram, trailers, a roof box, a bicycle rack and a carport, and parcels with their boxes.
- Fifteen common house plants with care advice.
- 35 more Govee model numbers can be found.
- Stairs, the TV and twenty other older models fill the size you give them. The search also finds Swedish words.

Good to know
- A new home is told once what the card found, with the way to the list.
- The words used over MQTT are now English. What was saved with the earlier words is still read.

## 0.3.2

Quick card
- The pictures follow your home. When the house, a lamp or a plant has changed, a computer that shows the 3D view and is left alone draws them again, and every quick card changes picture without a reload. Phones and tablets never draw. Real lights are not touched.
- Your own pictures now include the plan, upright phones, dusk, night and snow.
- Tap a room on its real floor. Light stays inside the walls of its room, and rooms without lights can be opened too.
- Walls in the cutaway and the plan are filled, with one clean outline.
- Low batteries are shown in a calm strip instead of a red row.
- Zoomed in, a tap on a lamp's dot turns that lamp on or off. Near a tiny room you can choose which room you meant.

Catalogue
- About 280 new models, each with its own size and colours: beds, sofas, chairs and tables, wardrobes and shelves, kitchen and bathroom, sauna, gym and workshop, lamps, switches and radiators, garden furniture, trees, shrubs and berries.
- Plants follow the month: leaves, flowers and berries come and go, and snow lies on them in winter.
- The car is a real mid-size SUV with windows, lamps, mirrors and wheels, and it can follow a device tracker.
- Solar panels, home battery, car charger, heat pumps and meters are available as models.
- Many Govee lamps get their right shape.

House and garden
- The street outside a drawn plot stays visible, and the plot fades softly into its surroundings. The white line around the garden at night is gone.
- Streets from the map stay outside your plot, and you can set how far from the boundary each one runs.
- Slate is available as a floor.
- A room and an area in Home Assistant with the same name are linked by themselves, so lights and sensors end up in the right room from the start. Choose "No area" if you do not want that.
- An area that is called Garden, Outdoor or the like is taken as the plot, so its lights are shown as outdoor lighting. Another area can be chosen in the house planner, under The plot.
- Lights that belong to no drawn room no longer appear in a wall. The panel says how many there are, and they are shown while you place lamps.
- Light strings in plants glow more calmly.
- Rooms you keep cool on purpose are no longer reported as cold (`coolRooms`, see DASHBOARD.md).
- Only lights are counted as lights. A bin, grill, car or lock that is linked to a thing in the house is no longer counted as a lamp in the room.
- The example homes are furnished the way people live, with lamps, curtains, plants and sensors.

Heating, energy and network
- Heating and energy have views of their own. Windowlit suggests which sensors belong there, and you confirm.
- The network layer can show Zigbee, Z-Wave and Matter or Thread, and routers from ASUS. Wi-Fi devices are shown by the name your home knows.
- A room can show its day: visits, light, temperature, openings, and where data is missing.
- Cameras are shown with the name of the device instead of the name of the stream. The cone follows a camera that turns, and a camera event in Time travel plays its clip.

Screensaver
- The house stays clear of the clock, the weather and the rows of text, on wide tablets and upright phones. A view you have saved keeps its angle and distance.
- Choose when the night starts and ends. Dimming and Quiet night follow the same hours.
- The bin has a small dark tag with the date instead of a large sign.

When something goes wrong
- Without contact with Home Assistant, or without a sensor that answers, nothing is said to be locked, closed, lit or calm.
- A house, a feature or a file that could not be loaded is tried again by itself, also after Home Assistant has restarted.
- If the browser takes the 3D graphics away, they are started again instead of leaving a black picture.
- Long running screens use less memory: cards that have left the page are no longer kept.

Easier to use
- Colours mean the same thing in every view: amber is a lit light, coral needs you, and bone or dark is what you have chosen. Contrast is better in both themes.
- A furnished home is drawn with far fewer steps, which helps older tablets.
- "Undo changes" lists what moves, and how far, before you confirm.
- More of the Swedish interface is translated, and the catalogue can be searched in Swedish and English.
- Keyboard focus stays in an open sheet and returns to where you were. Screen readers read the dimmed level and the name of each room.
- A drawing with unsaved changes is never closed without asking.
- The house check keeps its step and the Next button in view.
- Card code is loaded only on pages that use it.
- The key that protects your data area can be replaced in the settings of the integration.
- The guides are checked against the program, from installation to the first lit lamp.

After updating, restart Home Assistant and reload the page. If your quick card uses pictures of your own home, open the 3D view on a computer as an administrator and leave it alone for a few minutes, or press "Update the quick card picture" in its settings.

## 0.3.1

- Your own home is shown again when the settings hold a house file address from before 0.3.0. Version 0.3.0 showed the example home instead.
- If the address in the settings leads nowhere, the house file in the data area is used before the example home.
- The house is much larger in the picture layout of the quick card. Buttons and texts move to where they leave the house the most room.
- Plan shows the whole house. Before, only the upper rooms were visible in a wide card.
- The overhead picture is found again. If it was made from an earlier version of the house, a drawn plan is shown until the picture is updated.
- The View buttons no longer cover the temperature text.
- Everything on top of the house can be turned off, one thing at a time or all at once with "Only the house" (`hide` under `image`).

After updating, restart Home Assistant and reload the page.

## 0.3.0

Garden
- Plants are drawn after their species and the season: leaves, flowers, fruit, autumn colours, and bare branches with snow in winter.
- Every plant and tree can have a height and a width in centimetres.
- A light string in a bush or tree follows its branches and lights them up.

Quick card and rooms
- Switch between a cutaway and an overhead plan.
- A room called Hall is linked to its lights.
- The room sheet lists lamps, not LED strip segments and status lights.
- Room names stay clear of the buttons at 200 % text size.

3D view
- See a scene in 3D before it is turned on.
- Show Zigbee devices on a map with link quality.
- Snow drifts are visible again beside the house.
- Sun and moon, winter daylight, snow and the surroundings are closer to reality.

Screensaver
- Choices apply at once, and each setting is shown in one place.

Stability and privacy
- Cards recover from lost connections and incomplete data without losing unsaved changes.
- Who came and went in Time travel is shown to administrators only.
- The integration's commands have English names. The names used up to 0.2.5 still work.

After updating, restart Home Assistant and reload the page.
