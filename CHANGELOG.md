# Windowlit changelog

## 1.0.28

- **Sharp when you zoom in, also in your theme and in the garden**: the picture of the house on Home and in the quick card was sharp close up only in the ordinary colours and only over the rooms. The walls in the theme Glass are clear glass, without dots or a pattern of squares. It comes the next time the pictures are drawn.
- **A room with one weak lamp lit is easy to read in the evening**: the furniture is seen in the light of the room, where a flat tone lay over all of it. In the theme Glass the furniture stands out more from the floor in the dark.
- **Snow falls on evenly when something changes at home**: a lamp that is turned on comes with the next picture of the house, and no longer stops the flakes for a moment.
- **The live house on a wide Home keeps up again**: since 1.0.27 it could stop at its first picture, so a lamp you turned on did not show.
- **A lamp by a wall no longer shines in the garden**: in the picture of the house on Home and in the quick card, the light on the wall behind a lamp hung in the air above the cut wall, as a round spot outdoors. The picture is right when it is drawn again.
- **Find in the drawing**: open **List of walls, rooms, doors and windows** and choose **Find**. Enter takes you to the first match, on any floor. [Drawing guide](HOWTO-DRAWING.md#find-in-the-drawing).
- **Suggestions for what belongs to a door, a window, a blind or a room** under **Things without a device**: untick the ones you do not want and link the rest together. A sensor that is already used somewhere says so wherever you choose one. [Drawing guide](HOWTO-DRAWING.md).
- **The sun in the rooms knows your blinds**: a curtain, blind or awning that you have drawn and linked stops the sun as far as it is closed right now. [Furnishing](docs/FURNISH.md).
- **Let two rooms change places in a proposal**, with their furniture and lamps: **Rooms ↔**, for rooms of the same size. [Drawing guide](HOWTO-DRAWING.md).
- **Stairs where two levels meet on the plot**: choose the deck or the higher area and take one of the suggestions. Only places with room for the stairs are offered. [The plot](docs/PLOT.md).
- **See if north is right**: in the drawing tool a small sun on the compass shows where the sun stands right now, and a line under **North on the drawing** says it in words. The letter N also stood on the wrong side of the arrow when north was to the left or right, and the arrow did not turn until something else was drawn. [Drawing guide](HOWTO-DRAWING.md).
- **In the theme Sketch the measures of a room go with it** when the rooms are drawn apart, and the width of the whole house is left out for as long.
- **A doorbell with a camera of its own shows that camera** when someone rings, also when you have only chosen the button. The settings of the dashboard say which camera it is. [When someone rings](docs/SECURITY.md#when-someone-rings).

## 1.0.27

- **An open window is told first when it matters**: when it rains, or when the heating is on in the same room. The sentence at the top of **Control** in the 3D view, Home and the quick card say it in the same words, and a tap on the sentence takes you there. [An open window](docs/CLIMATE-AND-ENERGY.md#an-open-window-while-it-rains-or-the-heating-is-on).
- **Ask the house**: enter a question or a wish in **Search** in the 3D view, as "Is a window open upstairs?" or "Turn off the kitchen". The assistant you have chosen in Home Assistant answers, and the house turns to the room it is about. On Home, **More → Ask Home Assistant** opens its own box, where you can also speak. [Ask the house](docs/3D-VIEW.md#ask-the-house).
- **The ways out at smoke or gas**: the alarm in the 3D view says which door to leave by from each room, through the doors and stairs you have drawn and never through the room where the alarm sounds. If it is not known in which room an alarm sounds, no way is shown. It follows the drawing and is no promise. Guests and children see it too. [The ways out](docs/SECURITY.md#the-ways-out-at-smoke-or-gas).
- **Line up a camera with its picture**: a still image from the camera lies on the ground in the 3D view while you change its direction, tilt, field of view and height, until the picture fits the drawing. Or tap the same four to eight spots in the picture and in the drawing, and Windowlit works the values out. It says so when the spots are not enough, and which one does not fit. After that, **On the ground** keeps the picture where it belongs in the 3D view, with a new one every ten seconds. The cone then shows what the camera really sees. [Line up a camera](docs/SECURITY.md#line-up-a-camera-with-its-picture).
- **Sweden: enter the login to Lantmäteriet in the settings**, instead of writing a file by hand. Windowlit tries it before it is saved, and no restart is needed. It is for aerial photos on the map and ground heights in the drawing tool. [Map](docs/PRIVACY.md).
- **Tap the sign of a thing that works**, as the note over a speaker that plays or the sign of a washing machine, and its panel opens. Until now the tap went to the room.
- **A night light is not told as a light that was left on**: lamps at 10 % or less are left out of **While you were away**, **Since you last looked** and **Check**. A lamp that has been on for a long time has the buttons **Turn off** and **Always on**, and its name is said. [3D view](docs/3D-VIEW.md).
- **Since you last looked** says what has been checked: how many locks, doors, windows and alarms, instead of a number of sensors.
- **Field of view and Range of a camera show what is set**, also before you have chosen anything.
- **Warm air between two halves of an open room is shown** also when an outer door stands close to the opening.

## 1.0.26

- **The bus is finer from close by**: windows to see through, with seats and light inside, wheels that roll, lamps and a windscreen in two panes. At the stop the doors open, and close again before it leaves. [The bus on the street](docs/3D-VIEW.md#the-bus-on-the-street).
- **Steam in the bathroom**: the bathroom in the 3D view fills with soft steam while the air is very damp, as after a shower. It needs a humidity sensor in the room. [Steam in the bathroom](docs/CLIMATE-AND-ENERGY.md#steam-in-the-bathroom).
- **Machines that can wait**: with a contract by the hour, the electricity view says when it is cheapest to start the washing machine, the dryer or the dishwasher and still have it done in time. A machine from Home Connect is set to start with one tap. Nothing starts by itself. [How it works](docs/CLIMATE-AND-ENERGY.md#machines-that-can-wait).
- **When Home Assistant cannot be reached, every view says so**: the house, the cards of things, Home, the quick card, the screensaver and **Check** no longer show that everything is locked, or that the washing is done, from before the contact was lost. A door that is missing after a restart is told as not responding. [When the contact is lost](docs/PROBLEMS.md#when-the-contact-is-lost).
- **A lock, an alarm or a garage door is never sent again by itself**: if the contact is lost, or no answer comes within 15 seconds, you are told. Look at the door before you try again.
- **Days and prices follow the time zone of the home**, also the night the clock is changed: "yesterday" is yesterday, a price by the quarter stands on the right day, and the cost of a day says 23 or 25 hours when that is what it was.
- **The house fetches less before it is shown**: **Layers** comes a moment later, and tries again if it could not be fetched.
- **Charge the car** in the electricity view no longer has one line written on top of the next.
- **The menus in the theme Glass are black**, as in Graphite, and no longer blue glass. With a photo or the camera behind the house, the cards on the dashboard are smoked glass. The house is as before.
- **A sensor on a window has the icon of a window**, also when Home Assistant calls it a door: on Home, in Check, on the screensaver and in what happened while you were away. What you have chosen goes first, then the drawing, then its name.
- **The buttons on the map are smaller**: **Lighter map** and **Drawn map** are icons beside the zoom, and no longer cover the map.
- **Choose which side of a thing stays when you type its size**: a bookcase in a corner grows out from the corner instead of into the wall. What hangs on a wall keeps its back there by itself.
- **Snow and rain fall evenly on the screensaver, and the house sways all the same**: it is drawn a little at a time between the flakes. Before, every picture of the house made the snow stop for a moment on a wall tablet.
- **The house on Home is sharper on a phone**: the large picture is used where the small one was stretched to twice its size. Pictures that are drawn from now on are sharper still: the standing ones have more than twice as many points, for phones that can show them.
- **A machine is shown in the room where it stands in the drawing**, also when its device has another area in Home Assistant: a dishwasher in the kitchen is no longer in the laundry. Connect it to the thing in the drawing. It shows when the pictures of the house have been drawn again.
- **Home fetches less on a phone**: the tabs of Home took the whole 3D engine with them, which a phone never shows there. The state of the home is seen without scrolling on a small phone, and the names of the rooms stay in one piece with large text.

## 1.0.25

- **Aerial photos on the map near the home, in the Netherlands and France**: zoom in, and the satellite picture turns softly into a photo where you can see the houses and the gardens. An administrator is asked first, and the photos are kept in Home Assistant. Everywhere else the map is as before. More countries follow, one at a time.
- **A table on a rug in a proposal**: tap the table, and the rug, the room and everything else in the same place are buttons under **Selected**, as they already are for walls, doors and rooms.
- **A photo behind the theme Glass can be chosen in every browser**: in some of them nothing happened. There is a button for it now, and where the camera cannot be used it says why.
- **A room that is drawn in several parts is marked as one** when you go close to it in a theme such as Glass, Neon or Focus: a hall in two halves no longer has a line down the middle.
- **In Glass a sloping ceiling is glass too**, like the roof over it, and the floor of a shower no longer flickers under the light round the room.
- **The sign of a robot stays by the robot** while you turn the house. It used to make room for buttons that nobody sees.
- **A lid on every hot tub**: choose **Never**, **Always** or **When there is snow** under **When it is on**, and the snow lies on top of it. A lock or a sensor on the lid still decides when it is connected. The show home has one in winter, and snow on its driveway.

## 1.0.24

- **Sharp streets and houses on the map near your home**: zoom in, and every street, path and house around you is drawn over the satellite picture, with the names of the streets. An administrator is asked first, since the map server learns where you live a little more closely than before.
- **An electric crossover in the catalogue**: a low closed nose, a roof of glass and one long slope down to the tail. Connect it like the other cars, and it comes and goes with your own.
- **Roof, beside the buttons of the floors**: a home with solar panels turns to its roof with one tap, and sees what the panels give right now, side by side when each side of the roof has its own sensor.
- **A table of the rooms, and a drawing for the builder**: **File → Room table and DXF** in the drawing tool has the area, ceiling height, walls, doors and windows of every room. Copy it, save it as CSV, or save a floor as DXF for a drawing program.
- **Draw without snapping**: hold Alt, or press the button beside the zoom, when a wall or a door should stand just beside the grid.
- **A dishwasher built into the kitchen counter** is connected to the counter, with its sign on the right door. The list of sensors says what each one shows, with the best one first.

## 1.0.23

- **The button of a floor says how many things on it need you**, the same as in **Check**: an open garage door downstairs, a leak in the cellar, a lamp left on upstairs.
- **More of your devices have a symbol in the 3D view**: alarms for carbon monoxide and gas, sirens, carbon dioxide, particles and humidity, valves, humidifiers and water heaters. Turn them on under **Layers**: **Air quality**, **Valves**, **Alarms and sirens** and **Climate**. An alarm that has not said anything no longer says that there is no smoke.
- **Connect a switch on the wall**: a rocker switch or a dimmer from the catalogue can be connected to a lamp or a switch in Home Assistant, and a tap on it in 3D turns that on or off.
- **Connect a stove, an open fire, a wind turbine and a pool cleaner** from the catalogue. A thermometer on the stove or in the flue says how warm it is, and a sign stands above it from 40 °C. The wind turbine says what it gives, and the pool cleaner when it is cleaning. The robot of the pool is no longer shown as a robot in the house.
- **The satellite picture is lighter at night**, so that roads and houses can be told apart, and **Lighter map** shows it as in the day. The choice is kept on each screen.
- **The room you choose has a line round it** on the floor, and its floor is no longer painted bright: what shines is the light of the lamps.
- **Tap a room and the card of a robot, a plant or a camera closes.** To turn or zoom keeps it open, so that you can follow the robot.
- **Softer light on the floor**: the shadows of furniture and doorways fade out instead of ending in a jagged edge, and a strip under the kitchen units shines for its whole length.
- **Walk up to a thing and it tells how it is**: under **Walk around** a small panel stands by the camera, the robot, the plant, the car or the machine you are next to, with one button for what you most likely want. A lock, a door or a gate asks before anything moves. Turn it off under **Help**.
- **Trees, railings and the spa keep their detail** while you turn the house on a phone: the picture is made only a little coarser while your finger moves, and no longer so coarse that twigs and bars disappear.
- **The map has more room on a phone**: the box about the rain is a third lower, and the card of an aircraft no longer lies on top of it. The names of aircraft stay inside the picture, nothing is covered when the phone lies down, and the times can be read with large text.

## 1.0.22

- **Link a potted plant to its sensors.** Tap the plant to see how moist the soil is, how the day has been and when it was watered. A plant that needs water has a drop in the room and a line in **Check**.
- **The plants in the garden too**: choose a soil moisture sensor and when to water, mark the plant as watered on the map or in 3D, and undo it. It says if it rained in the night. The screen saver can say **Thirsty plants**, if you choose it.
- **A break in a curve means that readings are missing**, and it says so.
- **The snow in the screen saver falls evenly** also on a slow tablet: it no longer waits for the picture of the house.
- **Every linked thing has the same kind of card**: what it is, its readings, the last 24 hours and its buttons. The card of a car says if it is locked, the pressure of its tyres and when it was last heard from.
- **Time travel and The sun on a day have the same strip**: day, dusk and night as a band, with the clock of your home, also on the days when the clocks change.
- **The same strip for electricity, cameras and a cleaning that is played again**: drag to an hour, a quarter with its own price, an event of the camera or a moment of the tour. The strip of a cleaning fills as it is played.
- **A deck you have drawn has boards**, along its longest side, and when it snows its edge stays wood.
- **The steps of a deck go along** when you change the deck: out with its side, as long as the side, and together round a corner.
- **Your own block on the map**: zoom in to see the houses with their roofs, the streets with their width and names, the trees, your plot and your home. It is what the 3D view already has, and nothing more is fetched. The scale is in metres or feet close up.
- **The example homes have a map**: a made-up coast with rain, lightning and two aircraft. Nothing is fetched.
- **You are asked before a freezer, a fridge or a router is turned off in eleven more languages**, and before a deep freeze, a furnace or an immersion heater.
- **A person called Gaston is shown at home**: a name that only has the word for a guest in it is no guest.

## 1.0.21

- **A list of what you have changed in the drawing**, with the time of each change. Tap one to go back to how it was then, and go forward again if you want.
- **Ask the AI in your Home Assistant for a change of the drawing**: "make the kitchen 30 cm wider". You see before and after, and nothing is changed without your yes.
- **The map of the area has a satellite picture** under the roads and the names, light in the day and dark at night. **Drawn map** takes the old one back. In a home that has a map already, an administrator presses **Satellite** and is asked first. Home Assistant fetches 2 to 4 MB once and keeps it. Who made the map lies behind the ⓘ beside the scale.
- **The map of the area has the smaller roads and places near your home.** An administrator is asked first, also in a home that has a map already, for the map server can then infer the neighbourhood: a tile is about 3 to 10 km wide. If you say no, the map stays as it is.
- **The map says how far away the lightning is**, which way and how long ago, and a ring around your home shows the distance.
- **The corner of the foundation no longer flickers** in the 3D view.
- **The outside walls are black again on paper**: in the drawing with measures and on the emergency sheet they were hollow.
- **Tap an aircraft on the map** for where it comes from, where it goes and when it passes closest.
- **The rain on the map has soft edges**, near your home you see the streets through it, and in dry weather the list of times is folded.
- **Windowlit stays in order in Hebrew, Arabic, Persian and Urdu.** Home Assistant turns its page in these languages. The cards of Windowlit have English words there, so they go from left to right, and buttons, sliders, measures and the map are where they should be.
- **The names of your rooms and lamps read right in those languages**, also with a number in them: the 2 in the name of a room no longer changes places with its 40 %.
- **Long dates are written as in your country**: Tuesday, February 3 in the US, like the short ones. The clock too: 3:05 PM in the US, 3:05 p.m. in Canada and 3:05 pm in Britain.
- **A window without a size in a drawing you read gets the usual one** in the US, Canada, Spain and Italy, marked as a guess.
- **Prices hour by hour from aWATTar** in Germany and Austria, when a sensor keeps the list from its site.
- **Lamps outside are no longer said to be lit elsewhere** on Home after a slow start.
- **A file with your home is seen at once**: the light of your lamps, the kind of each door, the lamps of a motion sensor and the bus route no longer wait until the page is loaded again.
- **What shows the camera when something happens is in Undo changes** and in the recycle bin. What you have chosen for each screen is left as it is.
- **The camera picture comes when the garage door or the gate begins to open**, and not only when it is all the way up. A gate that turns or gets stuck gives one picture, not two.
- **Photo-like light in Photo mode.** Hold the camera still and the light is worked out: soft shadows from the sun, the sky and every lamp, real depth of field and smooth edges. Save image gives the same picture in up to 4K. It takes some seconds on a computer and longer on a phone.
- **Symbols of devices no longer come along in a picture** from Photo mode when symbols are hidden.
- **Photo mode ends when you leave its page**, with the arrow, Esc or another tab, and the buttons in the picture of the house come back.
- **The clock of the screensaver is as bright as it should be on a phone and a tablet held upright.** The shade behind the weather lay over it, and the forecast reached the clock. The icon at the bottom stands beside its words.
- **The light line under the 3D picture is gone** on a phone. It was the edge of a ring for the keyboard, which now lies inside the picture and is not shown after a tap.
- **In the US and Canada it says main breaker and leg**, not main fuse and phase, under Electricity and in the settings of the dashboard.
- **A measure that does not fit says what does.** Write a room or a wall larger or smaller than there is room for in the drawing tool, and it says the largest or smallest that fits.
- **Smoke detectors and other things under the ceiling are at the ceiling** when they come with a drawing you read or are added to a proposal. They ended up on the floor, also in the show home.
- **Back in the browser ends the walk** before it leaves the page, like the arrow and Esc.
- **A lamp, a smoke alarm or a speaker under a high ceiling stays in its room** when you move it, and no longer jumps up a floor.
- **On a walk both floors have light on them**, so the stairs show the light at the other end too, also in a home with many lamps.
- **A gable in an IFC file from another program becomes two walls that meet at the ridge**, as high as in the file and with its windows and doors in place. It was drawn with a level top before.
- **The signs in the 3D view speak your language from the start.** The sign on an open window could stay in English, and the temperature outdoors have a decimal point, after a slow start. In Swedish and German an open window is also bent as a window, not as a door.
- **No lines hang in the air where a wall has opened** for you in the 3D view, in any theme.
- **The text stands beside every tick box** in the measuring guide, in the list of furniture that is moved together and under the drawing on a phone.
- **Solar panels, a home battery, the electricity meter, what heats the home and a car charger are found by their names in 29 more languages**, in a home that has not filled in the Energy dashboard. "Placas solares", "Compteur Linky", "Kocioł gazowy" and "Auton lataus" are found, and so are "Grid power", "Gas furnace" and "Tesla charger" in English. What is found by name is still a guess and says so.
- **One appliance, one phase or a part of the house is never taken for the whole house**, also when it has a meter of its own.
- **A charger for a bicycle, a phone or a robot is not a car charger**, in every one of the languages.
- **A speaker or a TV in the room sheet has its name and state on one line on a phone**, with "Play in more rooms" below.
- **The list of sockets and LED strips names every row** at once. The names were missing until somebody had opened the catalogue.
- **The name of a room stands beside a hole in its floor** in the drawing, and no longer over it.
- **On a walk the small map shows which rooms have a light on** in a home you have drawn too, and the line at the top says how many.
- **The signs of the house make room for the camera** in the corner and its lines of text when a gate opens or the car comes home.
- **The signs of the watering zones can be read**, and stand on the ground beside the house instead of on its wall.
- **Walk around begins with a view into the room**, not close to a shut door, also when you go to another room.
- **Loading a file and Undo changes say what was done**, and call your furniture by its name. The box closed by itself when the house was built again.
- **A light strip round the room shines along the walls** in the quick card, also when a mirror or a picture on the same wall has a lamp that is off.
- **The pages of a wall in the home binder are easy to fill in on a phone**: each field is as high as a finger, with its name above.
- **The small picture of a room on the quick card shows that room**, also a room that is higher than it is wide. It could show what lies above it.
- **Home says when a car charger, or a machine that does not tell its time left, needs help.** Check said it before, while Home said that everything was calm.
- **The picture of the house keeps its height when a page opens beside it**, on a tablet and in a window of medium size. It became so low that the buttons for the floors lay over the others. In a low or narrow picture the buttons are slim, as on a phone.
- **Grass looks like grass, and a hedge like a hedge**, in 3D on Medium and above. Asphalt, gravel and paving have a surface too. They were flat colours.
- **The AI in your Home Assistant can read a picture or a PDF of your floor plan** and make a first drawing, if you have an AI Task that reads pictures. You see what is sent and say yes first. Every measure is a guess until you have measured.

## 1.0.20

- **A lamp looks the same everywhere**: its name, how bright it is, and a switch, in Control, in the room, on Home and on the quick card. A light scene has a heading of its own.
- **Light no longer comes through a closed floor** when many lamps are lit upstairs. Through an opening in the floor it still does.
- **The ceiling lamps of the house can be moved** under Move, Lights, like those from the catalogue. The connection follows, and the move stays when the house file is changed.
- **Ready for Home Assistant 2027.1**: when the disk is full you are told that nothing was saved, as before.
- **An account that may only look can no longer light the lamps that rest**, and a full disk does not keep them dark.
- **The current is shown in more homes**: with phases called A, B, C or R, S, T, with two legs as in North America, and with one phase. The main fuse has the sizes of your country. An inverter, a battery or a charger is never taken for the meter.
- **Prices hour by hour from PVPC, Amber Electric and Frank Energie.** A price list that cannot be read is said.
- **A habit of the working days is suggested for the working days**, and no longer for every day. The days off are those of your country.
- **A drawing without measures gets the usual ceiling and doors of your country**, marked as guesses. A file saved as IFC has the floor names used there.
- **What is inside a wall can be written down**: its layers, hidden wires and pipes, and photos from before it was closed. It is in the home binder and follows the wall when you change the drawing. The binder has Undo.
- **Outer walls of different thickness meet cleanly.** The thicker one stood out at the corner like a plank, or left a notch.
- **With the walls lowered, the tablet on the wall stays on it, and flat spotlights go away with the ceiling.** The light on a wall no longer hangs in the air before a door.
- **The page no longer stands still while the pictures of the quick card are drawn**, or when the plan is drawn live in a home with many lit lamps. The surfaces are prepared beside the page. In one home it stood still for 46 seconds before; now it does not, and the first picture comes in half the time. The pictures of the themes are also made faster.
- **No sign in 3D lies under a button**, such as the name of a pet under Inside, and two cameras at the same place are both seen.
- **The drawing with measures, the home binder and the rooms for the devices take the whole screen on a phone.**
- **Garden furniture that is put away for the winter is away in every picture of the quick card.** It could be there in some of them and not in others.
- **The quick card holds less in memory when you zoom.** A piece that is still in view is not read again, and a card you leave lets go of its pieces.
- **The 3D view takes a finger sooner while the house is being built.** Its walls and rooms come in parts.
- **A door between two rooms is named after both of them** in the drawing tool, such as "Door between Hall and Kitchen".
- **Window or door is said right in nine more languages** when the sensor only says "opening". If it cannot be known, it says opening.
- **The drawing tool gets your language all at once** when you open it right after the page has loaded.
- **A washing machine, a dryer, a dishwasher or an oven says when it needs somebody**, and what it is about when the machine tells: on the thing, in its card, under Check, on the quick card and on Home. Before, it said Unknown. Miele, Home Connect, Electrolux, LG, SmartThings, Whirlpool and HomeWhiz.
- **A machine that waits for its start says so**, with the time when it is known. One that was stopped is never said to be done.
- **The programme is on the card of the machine** when Home Assistant knows it.
- **A car charger tells apart** charging, done, waiting for the car and a fault, in thirteen integrations. The lamp on the charger is red when something is wrong.
- **In snow there are no lines round paving, gravel or the plot**, and edging stones in gravel no longer go away when you look from a distance.
- **Steps along a deck are mitred where they meet at a corner**, so that the lines between their boards meet, and two outer walls in one line have no thin line where they join.
- **The entrance porch has a neater railing**, and ornamental grass has stalks up to its plumes.

## 1.0.19

- **The quick card is sharp when you zoom in.** The house is drawn once more in larger pieces, and only those you look at are fetched. It takes effect the next time the pictures are drawn: **Update the quick card picture** in the settings of the 3D card.
- **A sink goes down into the worktop.** Sinks in the catalogue have depth, and furniture no longer blinks when the view turns.
- **With the rooms apart, windows and outdoor lamps go with their room.** Some were left in the air when another room met a part of the same wall.
- **A tab or a button no longer looks chosen after a tap** on a phone or a tablet, when it is not.
- **Roof and The plot have their tools again** in the drawing tool. The side was empty in the last versions.
- **No dotted line in the light on the ground** beside a deck or steps: the finer light there goes over into the light of the garden.
- **The car is lit by the lamps that are lit** in the quick card. With only a light strip on, there is no longer a bright spot over it.
- **A light strip all the way round a room** lights the whole room a little, and as far in from every side.
- **What is more to do is said short** on the resting screen, such as "The bin goes out · 1 more to take care of".
- **The clock follows your language** when nothing else is chosen in Home Assistant: 2:05 pm in American English, 14:05 in British English, German and Swedish.
- **Electricity prices in Norway and Denmark are said in øre**, and a price in kr is counted in the currency of your home.
- **Electricity begins with what is known**: in a home without a meter, what is used right now comes first, and then what is missing.
- **One silent sensor is said as one** in Swedish.
- **Change what is drawn on the plot by dragging it**: a corner, a side or all of a deck, the plot boundary, a surface, a flowerbed, a hedge, a fence or a tree. The measures are shown while you drag.
- **Seen from inside, a window in a lit room is dark and shows the evening**, also from above. From outside it glows as before.
- **Light goes on into the rooms that are open to a lit one**, on the floor and on the walls. It fades over two and a half metres and goes round walls. Before, it ended in a straight line where the next room began. On the walls it now reaches into the corners.
- **A lamp under a porch no longer lights the roof above it.** The same goes under a carport, a patio roof or a party tent from the catalogue. A ceiling light you put there hangs from that roof and no longer sticks up through it, and its glow ends at the roof.
- **A lit window on the resting screen glows in the glass only.** Before, the light lay on the wall and the frame around it.
- **Light in the garden has no sharp corners.** Beside a deck, steps or a porch a triangle of light stood on the ground and the foundation.
- **The plot ends where the road begins.** Its edge no longer fades out over the street.
- **No thin line of light across a roof** when a lamp on the wall below it is lit.
- **What is left of a wall in front of you is solid and lies still**: near a room the wall is cut low, and what was left was hollow and flickered when the view turned.
- **Draw the plot with one drag**: the boundary, a surface, a deck or a flowerbed from one corner to the opposite one, with its measures while you drag. Corner by corner works as before.
- **3D in the drawing tool shows the plot you draw**: the boundary, surfaces, decks with railing and steps, hedges, fences, trees and slopes. Tap a thing there to select it.
- **A picture of your floor plan becomes a house in a few taps.** The search for walls now finds the doors and windows too, and which way a door opens. The walls are whole past a window, so every room is closed, and the measures are in centimetres, not tenths of a metre.
- **After the scale comes the next step**: **Suggest walls from the image** is offered at once, Enter uses the distance you wrote, and what uses the suggestions is over the list. **Make all rooms** is first too.
- **The number on a wall in the drawing is the one a tape measure gives** between the walls at its ends. A wall you select says the length in its field, to the middle of the walls.
- **That all locks and doors answer is said only beside a sentence about them**, no longer beside a battery to replace. One that is silent is always said.
- **Draw a path as a line with a width**: drag along its middle, piece by piece, or tap it. Afterwards you can bend it, move it and make it wider, and it keeps its width.
- **A hedge, a fence and a height along a line are dragged too**, piece by piece. Tapping works as before, and on a touch screen you move the view with two fingers there.
- **3D in the step Roof shows the roof** you choose, at once. Before, **Roof** under the picture had to be turned on first.
- **A roof on a house with an angle** can be split in two right under the shapes of the roof, where **Split it for me** is seen.
- **Show full drawing leaves room for the measures** round the house, and the whole house is seen in the 3D picture.
- **Door, Window and Wall say what to do** when they are chosen, also while a room is selected.
- **Select works on the heights of the ground**: tap a point, a line or a level area and drag it, or change how high it is right there.
- **How far it is to the plot boundary and to the house** is shown for what you select on the plot, also while you drag it, and so is how far it reaches outside the boundary.
- **A hedge can stand on your own side**: a hedge, a fence or a garden wall on the boundary is moved inside it with one button.
- **Two decks can be made one**, such as an L round the corner of the house.
- **The step The plot has more room on a phone**: how to begin folds away when something is drawn, and nothing lies over the corner of the drawing.
- **A tree you put on the plot has its whole crown.** Its crown was 40 cm wide unless you had written a width yourself.
- **The plot is easier to draw**: the lawn is no longer painted over the house, and a deck you select has its height, railing, stairs and colour right there.
- **Walls can be round**: choose a wall and drag its round handle, or write how far it stands out. A bay of three straight walls is one button. Doors, windows, rooms and 3D follow.
- **A curved wall from Sweet Home 3D is one round wall**, not many short ones.
- **With guests, children or a babysitter in the house**, search, links and the key F say nothing about people, locks or cameras. Smoke and leaks are always shown.
- **Save as IFC** in the drawing tool, for other drawing programs. Names of devices and addresses are never in the file.
- **The heights of the ground from a file** (.asc, .xyz, .csv or GeoTIFF). You see them before they are used, and the file is not sent anywhere.
- **Watering zones** on the plot, when Home Assistant has an irrigation valve. A place that is guessed is dashed.
- **A drawing that is not saved stays until you save it or throw it away**: Escape, another tab, a full browser, a restart of Home Assistant or somebody else who saves no longer takes it away. The picture under it stays too.
- **Save as file has the furniture and the things in the yard**, also for a drawing in Home Assistant.
- **The icon of an area tells what kind of room it is** when its name does not, in every language. The name still goes first.
- **Windows and the babysitter are found by name in more languages**, and washing machines, doorbells and the waste collection in eleven new ones.
- **Counts have a form of their own for one**, such as "1 room".
- **See what a change does before you say yes.** Before and after lie on each other, with a number at each change, and small changes are also shown closer up.
- **Save the drawing under a name**, such as Before the renovation. Compare it with the drawing of now, or go back to it. Undo takes you back again.
- **Every paper has a code.** Enter it in the drawing with measures or in the home binder, and you are told whether the paper is old.
- **A window stays where it is drawn** in a gable or a high wall.
- **A wall can be higher at one end than at the other** under a flat roof, and the ceiling follows.
- **A room upstairs can have a hole in its floor**, with a railing.
- **Wall sockets for eight countries, and a network socket**: the British, American, French, Italian, Swiss, Danish and Australian ones are new. A new socket gets the shape and the usual height of your country.
- **A list of sockets and LED strips for each room** in the drawing with measures, with length, power and power supply, and signs for them on the plan.
- **The twin file has the whole home**: the plant list, the home binder, string lights on plants, how bright the lamps are, the bus route, the screensaver and the rest come back when it is loaded. What is left out of the file is said when you download it.
- **A damaged twin file changes nothing else**: one part that cannot be read is skipped and named, and what your home has there stays.
- **Locks and turns hold for plants and network devices**, and a bus route can be taken back under Undo changes.
- **Floors are counted as in your country**: without a name in Home Assistant, the floor above the ground floor is Floor 1 in Britain, Germany, France, Spain and many more, and Floor 2 in the US and Sweden.
- **New things start with the usual size in your country**: a bed, a door between two rooms, and in North America the cooker, fridge, washing machine, dryer and dishwasher. What is in your home already keeps its size.
- **A new drawing starts with the usual ceiling height of your country**, such as 2.70 m in Italy.
- **A doorbell and the waste collection are found by their name** in homes outside Sweden, also when the id says nothing.
- **Proposals of the house**: draw a new kitchen beside the house, with its cabinets and lamps, compare two proposals and make one of them the house. Nothing in the home changes until then, and Undo takes it back.
- **A house with holes in its floors and leaning walls is the same after IFC**, and rooms and holes from other programs are read.
- **A wall that leans in Sweet Home 3D leans here too.**
- **Choose the valve that waters a surface** on the plot. Its watering zone gets the shape of the surface.
- **A lamp upstairs lights the floor below** through an opening in the floor, and beside a loft.
- **Where several things lie on each other in the drawing you choose which**, by name.
- **When something happens**: a gate opens, the car comes home or a camera sees a parcel, and the 3D view shows the camera you chose in the corner for 15 seconds, with a line of text for as long as it is so. Off until an administrator chooses it under **Settings → Your home**.
- **Save what just happened** under the live picture of a camera records half a minute in Home Assistant, and says where the film is and how long it became, or why nothing was saved.
- **What does not answer is always said, and what it is**: by its name when it is one, and otherwise as locks, doors, alarms or other sensors, in Home, Control, Check and the quick card.
- **The buttons under Needs you have room and look like the other buttons.** The heading is there when something is under it, and a wait of more than a few seconds says what is missing.
- **Back lies in the row at the top of the 3D view**, in every view, and no longer in the middle of the picture.
- **The mark over the bins stays small when you come close**, and its line goes round all the bins that stand together. The camera on the resting screen, the sign of the mower and the note where music plays stay small too.
- **Going back is the same everywhere in the 3D view**: the arrow in a panel, Esc and Back in the browser or on the phone each take one step, and you are back on the row or the button you came from.

## 1.0.18

- **The house is seen at once when you open the 3D view**: the picture from your last visit is there while the house is loaded, by day and by night, in the same place. It is kept in your browser only, without signs and values.
- **The house can be turned before everything is loaded**: the house itself comes first, and the panels, layers and signs a few seconds later.
- **Less work for the screen**: the quick card loads less before it is seen, rain and snow rest when nobody sees them, a hedge is drawn as one, and a card that is closed leaves nothing running.

## 1.0.17

- **3D beside the drawing shows the whole house** also when a door or a window is chosen. Before, most of it went away.
- **The measure to a door goes to a wall that stands there**, also in an open kitchen and living room where the room ends without a wall.
- **The drawing is calmer when something is chosen**: the other measures and the grid step back, the help makes room for the measures, and on a phone all five tools are in one row with the first measure in view.
- **On a phone the drawing and 3D share one place**: tap **3D** to change between them. The same door stays selected, plus and minus zoom what you see, and a drawing tool takes you back to the drawing. With the phone on its side the tools no longer lie on top of the drawing.
- **A new home opens with a lit room in the picture**: the roof is off and the house is seen from the side where the walls hide the least. Homes you already have open as before.
- **A wall says both its measures**: to the middle of the walls at its ends, and between them as a tape gives it.
- **The step you are on has a line, the tool that is on has a frame**, and only Save is filled.
- **The whole drawing stays in view** when you turn the tablet or open 3D beside it. If you have zoomed in yourself, your view is kept.
- **A door has one name everywhere**, after the room it opens into, and the names of the demo homes are in your language.
- **Home says that it is loading the status** until the locks and the doors have been read, instead of that they are not measured.
- **A new piece of furniture goes to a room it belongs in** when you have not chosen one, and the catalogue says which room its suggestions are for. Its pictures have a light background, so that dark furniture is seen.
- **Locked and closed rests on the locks, doors and windows only**, and every view counts the same ones. A thermometer that does not answer no longer takes the message away. A door that does not answer still does.
- **Without contact no check mark is left** in More, Care, Lights, the quick card and Security overview. They say when the status was last known.
- **The line under the headline in Control is shorter**: since when, and how many sensors it rests on. What is coming up and the temperature are further down.
- **Turn all off is an ordinary button** in Control and in Lights. Undo is there as before.
- **Move an outside wall and the rest of the house stays where it is**, with the furniture, the lamps and everything else you have placed. What stood by the wall that moved is in the list Check the drawing.
- **Neighbours and streets stand where they should** around a house that was drawn by hand. They could be 10 m off.
- **Things without a device** is a list in the drawing tool, where you link them or say that they are meant to be so. Both are saved, are in the file and can be undone.
- **A wall or a room that you drag on a picture goes to the middle of the wall in the picture**, and you see which one. Drag on past it when you want another place.
- **A measure that you write becomes exactly that**, also with walls of 15 or 25 cm.
- **Outside, the roof is no longer covered in names**: only the room you have chosen and rooms where something happens, such as music or a warning, have a name, and at most two. The other rooms are dots that say their name when you point at them.
- **More is found by its name in more languages**: the filter, brush and mop of a robot, the doorbell, parcels, the waste collection, guest mode, the time a washing machine has left, and the question before a pump or an alarm is switched off.
- **A wall on the plot is called Garden wall** in the drawing tool.
- **The map of the area opens around your home**, 30 km wide. It opened on the whole continent, far from home. On the way out the first clouds come at once and the map is fetched in time, so that the zoom no longer stops against a wall.
- **The picture of the house takes far less memory** when many lamps are lit, in the evening and by day: their light is one layer and not one for each room and lamp.
- **The door, window, wall or room you have chosen is easy to see**: a door and a window have a whole frame and a light swing, and the panel has their name in larger letters.
- **The drawing shows how wide and deep each building is on the outside**, on a line beside it, with the same numbers as the print. Each measure is there once: outside walls and walls of the same length opposite each other no longer repeat it.
- **The area of a room is always under its name**, or in the list below the drawing, so it is never read as the area of the room above.

## 1.0.16

- **The drawing shows where a door hits something** and where a passage is too narrow, with a yellow mark. Tap it for advice and to turn or hang the door the other way, and tap again to go back to where you were.
- **Undo and Redo say what they changed**, for example "Undone: wall 5 moved 30 cm.", and select it.
- **Doors, windows and the ceiling height that were guessed** from your areas have ≈ before them until you write the measure or say that it is right.
- **A tap on a room from afar opens the room**, also when a lamp is in the way. In the chosen room, and when you have zoomed in, the lamps are the buttons.
- **The map of the area opens nearer the home**, and you can zoom in four times as far. Aircraft are white badges with a trail, and the map says how many aircraft there are nearby, also when there are none.
- **The scenes of a room** are even buttons without the name of the room in front, and the one that is on has a tick.
- **The headline says what is missing** instead of that the state is unknown.
- **The hall is found in more languages**, so the front door is the right one, and the search no longer hides a solar panel or a shopping list because of its name.
- **A table you place in Furnish** gets light on its top and a shadow on the floor, as one in the drawing does.
- **An AI assistant can change a part of your drawing**: copy your home for it, paste its answer, and see before and after. Nothing is changed until you say yes, and it is one step back with Undo.
- **Start a drawing from the map**: the outline of your house on OpenStreetMap becomes its outside walls, with size, place and north. You see what is sent before anything is fetched, and one measure corrects all of it.
- **The plan of the house is no longer covered in yellow** on some tablets when a room is lit.
- **A tablet that runs out of memory** with the living 3D house in the full picture keeps the finished picture instead, after the page has been loaded again twice. An iPad from 2018 or before always does, and going between the plan and the section no longer builds a new house every time.

## 1.0.15

- **The picture under a small drawing stays** when the drawing is saved. Before, it was removed.
- **A drawing saved as a file has the furniture too**, with the painted surfaces and the marks of the measuring guide.
- **A curved wall from Sweet Home 3D** stands out to the right side, and a door in it keeps its width.
- **Check a room with a tape measure**: write the width, the depth or a measure from corner to corner, and the drawing tool says "Drawn 4 cm too wide", whether the room is crooked or a measure is wrong, and what to measure next.
- **Tab and a tap go to the next field** in the panel of the drawing tool, also after a measure is changed. Before, you stayed in the field you had just written.
- **Several walls at once** in the drawing tool: tap them, or press Ctrl and click, and move, copy or mirror them or give them another thickness in one step. Rooms, doors and windows follow.
- **Lock the length of a wall**, and nothing else in the drawing changes it.
- **The drawing tool knows which sizes are guesses**: a room made from your areas has ≈ before its area until you have measured it or written its measures.
- **When a measure and the drawing differ you choose**: move one wall, move the other or keep the difference with a note, and you see what goes along first.
- **A second measure in the picture** tells whether it is stretched or slanted.
- **Check the drawing** is a new list in the drawing tool. It finds gaps, walls and rooms on top of each other, doors outside their wall and devices that are missing, and puts right what has one answer. It says what goes along, and leaves a wall alone when its length is locked.
- **A house is no longer split through a door.** You are told which door is in the way and how far to move it.
- **Two example homes** are linked to the right garage door and window sensor.
- **The drawing tool says what goes away** when corners meet: a wall, a room or a door, and when a sensor ends up in another room.
- **A lower ceiling lowers the doors at once**, and Undo gives them back the height they had.
- **The posts of a glass wall** keep the width you chose.
- **Several recessed spotlights at once**: choose how many, in the whole room, along a wall or along a worktop, and they are spread evenly. Move, turn or change the number of the whole row in one step, or take one out. One lamp for all, or one for each.
- **The receipt of the home**: outer measures, every room, how much is measured, what to measure next and what is linked, to look at, save or print.
- **A deck is measured from the outside of the house**, and a side of it can be written: "2.00 m" is 2 metres of deck. Before, half the wall was counted in.
- **A room drawn on a picture gets its right size inside.** The drawing tool asks once how thick the walls in the picture are, and suggests it when the picture shows it.
- **Split a wall** where you want: write the place or press S.
- **The handle on a question** on the phone no longer lies on its title.
- **Texts in the drawing tool no longer lie on each other.** What has no room is in a list, and a tap on a wall there shows its measure.

## 1.0.14

- **A lamp lights its own room**, and no longer the floor and the walls of the room behind the wall. Through a doorway the light goes on over the floor, and rooms with no wall between them share their light.
- **A light strip round a room shines along its whole length.** Before, it lit the room as one lamp in the middle, with a white spot on what stood there.
- **A lamp over a table lights the table**: the pool of light lies on the top of a table, a desk or a kitchen island in the drawing, and the floor under it is in shade.
- **All floors apart and Rooms apart can be on at the same time**, and the floors lie nearer each other: the picture is laid out for the shape of the screen, so that all of it is seen and nothing covers anything else.
- **The wall before the camera opens with a clean edge**. Before, its edge was made of dots, and walls, windows and the light behind them flickered when the camera turned.
- **A sign near the camera stays small** in the 3D view. Before, one could cover a corner of the picture, most of all with the floors apart.
- **Paste is in the row by the picture** as soon as you have copied a piece of furniture, also on a phone.
- **Pictures beside the doors** in Security overview are hidden while guests, a child or a babysitter use the home, as the cameras already are.
- **The example homes**: the coffee table can be reached from the sofa, and there is room before the fridge and the wardrobe.
- **Rooms with more than four corners get furniture suggestions** too, and a room where nothing fits says why.
- **A building model (IFC) tells what it is unsure of**: rooms with the same name, things it does not know and heights that are missing are listed, and nothing is chosen in silence.
- **A drawing in feet** gets its doors and windows in the right size and place when their measurements are in feet as well.
- **A thermostat that goes down to 0°** can be set all the way down.
- **A curtain that is open** no longer shows its drawn cloth as well until the first news from Home Assistant.
- **The railing by the stairs** and on a deck no longer flickers at its posts when the camera turns.

## 1.0.13

- **Home in a new home**: before anybody has drawn the house, the rooms are drawn out of your areas in Home Assistant, with their lamps to see and press. A line below says that it is not to scale, and an administrator gets a button to draw the home as it is.
- **What a feature needs from outside** is now also said for cameras, robots, the lawn, the bus and the network. Under Layers those your home has nothing for are gathered in one row to open.
- **Bins and parcels on Home** can be chosen in the settings of the dashboard. There and in the settings of the screensaver it is said what is needed for them, for northern lights, the bus and more, and whether your home has it.
- **See the light while you drag it**: the list of lights on the quick card goes away while a finger drags the brightness of a lamp, and only that lamp is left. It comes back when you let go.
- **Pictures are saved in Home Assistant**: the picture of a floor plan under the drawing, your own surfaces, the picture of a person and the pictures of the quick card. Before, the address was wrong and nothing was saved.
- **A room keeps its area** in Home Assistant when it is renamed in the drawing tool, and when another room gets the same name. It is said which lights follow.
- **A garden in 24 languages** is recognised by its name, and is no longer drawn as a room when the house is drawn from the areas.
- **Clear the drawing** takes away everything that is drawn, also the floors, the roof with its chimney and other buildings. Before, a new floor in the empty drawing could end up in the air. The name, north and the picture under the ground floor stay.
- **The measure from the corner comes first** when you select a door or a window, and both measures are shown in the drawing. It is called Door to Hall instead of Door 6 in wall 5.
- **A tool that is still on says so**: when you have set a door or a window, Done with doors takes you back to Select in one press.
- **The house as light switches follows the zoom**: with Lights under the picture of the house, a small room shows a bulb, a larger one also how many lamps are on, and then its name. Zoom in and each lamp is a button with a bulb, filled when it is lit.
- **See through the roof**: a slider under Layers in the 3D view sets how much of the roof is seen, from gone to whole. The walls keep their height. Reset view brings the roof back.
- **The floors as a small house**: the buttons for the floors in the 3D view stand on each other under a roof, with a line for the ground, so that the basement is under it.
- **The pictures of the house at night** leave out the light of the street lamps on the road, which was a large disc below the house on a phone. Draw the pictures again to see it.
- **An AI assistant asks before it draws**: the instructions now tell it to list what it sees and ask about the rest, and have lines for what you know, such as the roof and north.

## 1.0.12

- **Drag to draw** in the drawing tool: put the finger where the wall starts and lift it where the wall ends. With Room, drag from one corner to the opposite one and the room has its walls at once, with the width and depth inside shown while you drag. Tapping the points works as before. Move the view with two fingers, or with a mouse with the middle button or Shift.
- **A magnifier above the finger** shows the point that the finger covers, and the measure, when you drag a wall, a room or a corner in the drawing tool.
- **A suggested bedroom gets its bed** when you open a home from a file, also when there is a window across from it.
- **Put a door or window by its measure from the corner** in the drawing tool: write the distance from the corner of the room to the edge of the opening, on the side where you measured.
- **The two 10 cm buttons for a wall** move it exactly 10 cm, also when the room has a measure to the centimetre. Before, such a wall moved 5 to 15 cm.
- **A deck meets the house**: a corner near a wall goes to the wall, also between its corners. Before, it could end 5 cm off.
- **The thickness of the walls in a picture** can be given where you set the scale, so that a room you trace gets its right size.
- **Good night shows in the house what it turns off**: with Full picture on a wide screen the sheet stands beside the house, and the rooms that go dark say "Will turn off" before you press. The same goes for Before you go.
- **Out through real clouds** on the way to the map of the area: single clouds that slide past, more of them the more cloudy it is outside. Under a clear sky there is only a light haze.
- **Fetching the map of the area** is shown at once, wherever you are, with how long it usually takes. The map then opens by itself.
- **Rain radar in more of Sweden**: where SMHI's picture has a hole, Automatic takes the European radar instead of saying that no radar sees your home.
- **What a feature needs from outside** is said where you choose it, and whether your home has it: Flightradar24 for aircraft, for example. Aircraft is now also named under Layers when that is missing.
- **What does not respond is one press away**: "6 sensors not responding" opens those six, with room and for how long. Before, it only opened Check. The signs for what is open or unlocked go straight to Security overview.

## 1.0.11

- **Write the measures of a room** in the drawing tool: width and depth inside, from wall to wall to the centimetre, and which wall moves. The rooms beside it follow.
- **A wall that gets another length** takes the wall at its end with it, so that the room stays square. Before, the room became crooked.
- **The length of a wall while you draw**: write it under Length of the last wall and go on from there. A wall that ends at another wall now meets it, also when that wall has a measure of its own.
- **The area of a room** in the drawing tool is the floor between its walls, as on paper. Before, it was counted to the middle of the walls and was too large.
- **A drawing that is not saved** is there when you open the tool again in the same browser, also if the page was loaded again.
- **In line with a corner**: a wall or a room you draw, and a corner you drag, stops in line with corners that are there already, however far away. A dotted line shows which one. A corner you drag now follows your finger all the way; before, it moved in jumps when the drawing was small.
- **A house that came as a ready-made file** can be opened and changed in the drawing tool, when the file has its drawing with it. Only what you change is built anew: linked lamps, devices and plants stay where they are. Untick Show my drawing in 3D to see the house of the file again.
- **A home you open from a file** (Sweet Home 3D, IFC or a room scan) can get suggested room names and furniture. Tick Use suggested names and furniture to see them in the picture before you say yes. It is offered in an empty home, and only for rooms with four square corners.
- **A new door or window** in the drawing tool shows its measures at once, above the rooms that are suggested, and the names of rooms are no longer written over.

## 1.0.10

- **Double inset sink** in the catalogue: two bowls of the same size and the tap between them.
- **Zoom in the quick card** with a pinch on a touchpad, or with Ctrl and the mouse wheel. Before it only worked with fingers on a screen and with the buttons.
- **Parcels** on Home opens a list: who sent each one, when it comes, where to collect it and a button to track it. It needs a parcel integration that tells this, such as PostNord. Otherwise you see the number, as before.
- **Move a wall lamp** to another wall: under Move, Lights you can now tap it or choose it in the list. It follows the wall under your finger, round the corner too, turns the right way by itself and takes its light with it. Undo puts it back. It also goes for the wall lamps the house was drawn with.
- **A string of lights** shines evenly along its whole length: a faint light on the ground along the facade it hangs on, and not only where its end comes down.
- **A sharp patch of light** at the foot of the house beside a lamp outside is gone. The light on the ground climbed the foundation as if it were a deck.
- **A dark band** on the ground by a deck or a front step, with crooked edges, is gone. Two sheets of light met there at different heights, and it was mostly seen on a phone.
- **A garage that lies lower than the house** has a foundation under the wall between them. There was a gap below the wall. In the show home the garage floor is level with the drive, with steps up to the house, and the front door has a landing and wide steps.
- **Light stays on its own floor.** A lamp upstairs no longer lights the floor below when you look into one floor at a time, nor the other way round. From outside, with all floors apart and on a walk every lamp still counts.
- **What is running** goes first on Home: "Dishes, 47 min left, done 19:17". The row is gone when the machine is done. In a Home of your own you add it as Machines running now.
- **Lights under the picture of the house** on Home: each room then shows how many of its lamps are on. Press a room to turn its lamps on or off. Undo gives each lamp back its strength and colour. Draw the finger sideways over a room to change the strength of its lamps. Hold the room to open it, and press twice to zoom. After two minutes without a touch the picture is as usual again.
- **Machines under the picture of the house** on Home: the washing machine, the dryer, the dishwasher and the oven are shown in their rooms, with the time they have left. One that is done, is paused or does not answer says so. Press the room to open it: the room now lists its machines too, with the same words.
- **Clean under the picture of the house** on Home: press the rooms to be cleaned, they get a tick, and one button sends the robot vacuum to them. While it is out you see which rooms it was sent to, with Pause, Continue and Send home. It needs a robot that can clean by area in Home Assistant 2026.3 or later, with its rooms connected to your areas.
- **What needs somebody is shown where it is**: a smoke alarm that does not answer, an unlocked door or a low battery has a sign in its room in the picture on Home, besides its row in the list.
- **The house over the whole page** on Home: choose Full picture under Layout of Home, for every screen in the settings of the dashboard or for one screen under More, Settings. The cards lie on top of the house and can be hidden, and one line still says how the home is. The temperatures on the rooms fade away when nobody has touched the screen for a while, and a room where something is wrong keeps its sign. On a tablet or a computer the house then comes alive in the same place: the lamps have their own colours and the light follows the sun. A screen that is too slow for it goes on showing the picture.
- **To the room of what needs somebody**: the eye on the row at the top of Home shows that room in the picture of the house, and a second press shows the whole house again.
- **Current per phase** under Electricity, when the meter tells the three phases apart. Choose the size of the main fuse in the settings of the dashboard to see how near each phase is to it, with a warning when one is close.
- **Snow on the screensaver** no longer stands still on an iPad. It is drawn in another way now, and flakes that hung in the picture of the house when it began to snow are gone.
- **Corners of walls** no longer flicker when you turn the view: where an inner wall meets the facade, where the house meets the garage and towards a neighbour in a flat.
- **The drawing tool on a phone** no longer goes under the clock at the top, where the button that closes it could not be pressed.
- **The plant map** is zoomed with two fingers, or with Ctrl and the mouse wheel. Before there were only the buttons.
- **Walk around**: the map shows the stairs as well, and things you stand in front of can be used from where you are, not only lamps. Locks, the alarm and the garage door ask first, as before.
- **Irrigation** under Electricity, when there are valves for it: which zone is running, for how long, and what is left. Water today is compared with a usual day when there are enough days to go by.
- **Camera day** under the clips of a camera, for administrators: events and gaps side by side, so that time when the camera did not answer is not mistaken for a quiet day.
- **Guests and sitters** see no live picture, clips or camera list in the 3D card, and what is playing stops when the screen changes to them.
- **Whole room names** on the plan of a phone: a name takes two lines, or reaches a little over the wall, before it is cut short. The button Outside keeps its word beside the arrows.

## 1.0.9

- **A pale disc on the lawn** beside a lamp outside, cut off at the edge of the drive, is gone. The light on the ground is only drawn once, which is less to draw too.
- **Focus**: the glow along the foot of the house stays where it is when you turn the view, also on a phone.
- **The dark pictures** of the home no longer get pale fields on the ground. They were the snow drifts that lay outside at that moment, and they came and went from one picture to the next. Drifts, rain, falling snow and frost are never part of a saved picture. Make new pictures to get rid of the old fields.
- **Snow at night** is seen in the pictures of the home. The ground was almost as dark as without it.
- **Large homes** with a lot of furniture are built faster when the page opens.
- **Control, Check, Home** and the other sheets have their rows and arrows in line, and the tiles on a tablet are as high as what they show.

## 1.0.8

- **The light before a garage door** lies on the drive. It used to climb to the floor of the garage, or to the underside of a parked car, and looked like a high slab under the door.
- **The foundation** reaches out to the outside of the walls. There was a gap under the wall in the corners and between two garage doors. A garage door that goes down to the drive no longer gets a ramp in front of it. A home you have already drawn gets this the next time you save the drawing.
- **Control** has a short heading: it says what is locked and what needs you. The lights are under **On now**.
- The tab where you build and change the home is called **Design**. **Plan** is still the home seen from above.
- **Room names on the plan** come first, and the temperature is added when there is space. The same in 3D, on Home and on the quick card.
- **A dishwasher** has a plain door with a bar, as a built-in one has, instead of the window of an oven.
- A washing machine or dryer from **LG** shows its sign in 3D while it runs.
- **A bath that heats** is said on Home and in Check too, such as 37 → 39°, and when it is ready if that can be worked out.
- **Two cars** never drive through each other or a closed garage door, and Check says the same as the picture.
- **The bus**: late in the evening Check says that there are no more departures, and no longer that the bus is not responding.
- The weather on the map no longer shows an answer from a source you have just left, and says when the radar has no pictures.

## 1.0.7

- **Map**: zoom out past the street and you go through the clouds to a map of the area. Move it with a finger, zoom out to the country and the continent, and pinch in on the home to come back. The Map button does the same. An administrator is asked the first time, and the map is then kept in Home Assistant.
- **Rain radar** on the map, with a list of times you drag along: half an hour back and an hour ahead, always for the home. SMHI in Sweden, EUMETNET OPERA in the rest of Europe, NOAA MRMS in the United States. **Source** on the map changes it, turns it off, or takes RainViewer for the rest of the world. Stripes show where no radar sees.
- **Rain on its way** is said on Home and in Check, such as "Dry at home until about 14:45". So is thunder within 30 km. Home has one row for all of it, the most important first; press it to read the rest. More than half an hour ahead it only says "perhaps".
- **Lightning and aircraft** on the map: lightning from Blitzortung when you have that integration, otherwise from DMI in the Nordic countries, and aircraft from a sensor such as Flightradar24.
- **Northern lights possible** is said on Home and in Check when Home Assistant's Aurora integration says so, it is dark and the sky is not covered. From there you can turn off the lamps outside for 30 minutes. They are lit again by themselves.
- **Rooms shown apart** no longer flicker along the walls and the foundation when you turn the view.
- **Without the neighbourhood** a plot with a drawn boundary is shown as a piece cut out of the ground, with turf and soil down the sides.
- **A flat** stands in a calm studio with a soft shadow under it instead of in the open sky. It is light by day and dark at night.
- **The neighbourhood round a flat**: houses, streets and trees lie as far below as the flat is up, and the rest of your own building is a grey block that ends at your floor. Fetch it in the drawing tool, under **The neighbourhood**. If you have fetched it before, fetch it again to get your own building. Without it the flat stands in the studio.
- Three new colour themes. **Glass**: the rooms are seen through walls of glass, with a photo or the camera of the device behind the house if you like. **Cartoon**: clear colours and ink lines, by day and by night. **Bridge**: coloured fields and round frames, as on a ship in space. Update the quick card picture after you have chosen one.
- **Own colour** among the themes: choose a colour, and the menus are made from it in light and in dark. It is made lighter or darker where it would be hard to see.
- **Check** hides what is not set up, such as a bus or people, and says when something that is set up does not answer. Laundry and vehicles have rows of their own. An administrator has a way to add what is hidden.
- The first view in **Layers**, Only the house, is now called **House and plot**. It shows the house and your plot as you have drawn it.
- **Guest view** on Home shows its own menu button only when the menu of Home Assistant cannot be reached.
- The small signs in 3D, such as the power and the temperature, can be read in every theme. They were nearly as dark as the walls in Focus, Neon, Aurora and the dark Birch and Terracotta.
- **Blocks of flats** in the neighbourhood have rows of windows, and some are lit when it is dark. Round a house they now have the height of the map, but are drawn lower close by, so that they do not hide the house.
- **Focus** shows the room you choose as its lamps light it, with a green line round it. Its floor is no longer pale. The other rooms step back but keep a little of the colour of their light.
- **Focus green** is a new theme: the room you choose is green and the others are grey. The dots of the lamps still show which rooms are lit.
- **Room to move**: the drawing tool and Add say when a door hits a piece of furniture or a way through is narrower than 80 cm. Press the advice to see where, with the measure. Hide it if you want it like that.
- **Compare with the original**: when a file or an AI has read a floor plan, lay the drawing over the picture before you save, and see which wall or room a remark is about.
- **Airing**: Rooms says when it helps to open a window in a damp room. It counts the water in the air inside and outside, not only the percentage, and shows which sensors it used.
- **A soft shadow** where a house meets the ground, day and night.
- On a phone the view starts far enough away for the whole of that piece.
- **Lights** says where they are lit when some of them are outside: "3 indoors, 2 outside".
- **Is everything OK?** and **Needs you** say the same: what needs you, and how much can wait. The warning triangle is only there when something needs you.
- A neighbouring house with a flat or sloping roof has walls that go all the way up to it.
- **Camera coverage**: tick one or more cameras to see what they cover together and where they overlap. The squares follow sloping ground.
- **A pool in a deck** sits in it, with the water just under the boards and a rim all the way round.
- **Snow depth**: with a sensor for it, the ground turns white little by little, from patches at 1 cm to all white at 5 cm.
- The light of a lamp stays inside the walls of its room in the quick card and in the plan.

## 1.0.6

- Every row that opens has the same arrow, large and to the right, on the card, the dashboard and in the editors. In **Check** all icons stand on one line, and who is home is a headline with the facts under it.
- **Shown:** lists only the layers you have turned on yourself, not those a screen always has. On a phone the number is on the button for the layers instead.
- **Focus**: a deck is darker than an unlit room but its floor, its edge and the furniture on it are seen. Before, they were as black as the plot. Draw the pictures again to see it on Home and in the quick card.
- **Focus** follows the room in the middle of the picture, also when rooms or floors are shown apart.
- **Northern lights**: the bands are weaker on roofs and walls, so that the shape of the house is seen.
- Lamps in the edge of a deck sit in the middle of the side that is seen, and shine outwards.
- In drawn homes a garage door meets the driveway with a ramp, and the plinth ends at the sides of the door.
- **IFC**: open a building from an architect's program, as an `.ifc` file, in the drawing tool. Floors, walls, rooms, doors, windows, stairs and common roofs become a drawing that you see before you use it.
- The check of the drawing warns about a stair that goes through a wall above, and small models have a readable file size.

## 1.0.5

- A house opened as one `.glb` file keeps its upper floors when the file has a large plot of land in it too. Before, they could be missing. The steps of a stair in it are no longer drawn as walls.
- **Play in more rooms** in the player, on Home and in the quick card shows every room with a tick and a volume of its own, and a volume for all that keeps the difference between them. Google Cast speakers play together in the groups you have made in the Google Home app, and the sheet shows how one is made.
- Dim a lamp that is not the strongest one lit in its room, and the picture in the quick card follows at once. Before, it could keep the old light until something else changed.
- A lamp that is drawn in a room but stands in no list, like the light behind a television, has its own place in the pictures. Before, it lit the whole room when it was on. Draw the pictures again to see it.
- The light of the lamps outside goes out softly where the picture of the home ends. Before, it could stop at a straight line.
- **Drawing with measures**: the names of the rooms are in your language on paper too, as on the screen.
- In the dark themes a surface close to a lamp is light where the light is strongest. Before, it could have a grey spot there, like the roof of a car in a lit garage. Draw the pictures again to see it.
- **Ground lights** and **Outdoor spotlights** that are given a shape of their own stand one by one. Before, they turned into bulbs on a cord. Attached to the edge of a deck, ground lights sit in the edge and shine outwards.
- A deck from the furniture catalogue counts as a deck for lamps: a string can be attached to its edge, drawn along it and go round it. Before, only a deck from the drawing did, unless it came with the house file.
- The estimated light of a string, a strip or a row of ground lights says what kind of lamp it is, and no longer "wall lantern".
- **Rooms** on the dashboard is shorter: under **The air in the rooms** those that need fresh air, or whose sensor does not respond, are shown, and the good ones are one line that opens.
- A group of more than eight rows under **More** on the dashboard is one line that opens. A row in it that needs you is always shown.
- **Settings → Screensaver** begins with the screensaver itself, and its rows say how much is shown. What the 3D card does on a wall tablet and the name used by automations are rows of their own below it.
- **Settings → Advanced** has the tools you can hide in one row that says how many are shown.
- A thing you drag out of the catalogue with a finger stays where it is when a second finger touches the screen. Before, it jumped back to the middle of the home. It also stops a little beyond the plot, and no longer far away at the horizon.
- After you have dragged a thing in the picture, the arrow keys move it at once. Before, the panel took the keyboard.
- **More → Settings** on the dashboard: **Colours** looks like a row that opens and stays open while you choose, and the name of the screen has a field that is easy to press.
- New: the **Home binder** under **Plan → File and export**. Write down the paint of a room, the filter of a heat pump, where a manual is kept, how long a warranty lasts and when a service is due, and see what is coming up. It is kept in your Home Assistant.
- **Emergency sheet**: the numbers under the drawing stand in order, the rooms have their names in your language, also in the alert about a water leak, and a number no longer covers the name of a room or stands in the room beside its own when there is a place for it.
- The symbols of the cameras can be hidden under **Settings → Appearance → 3D labels**, all of them or one at a time.
- The example homes follow the clock, the season and the place: it is dark in the evening and cold in January, and the weather, the thermometer outside, the forecast and the solar panels say the same. Before, the sun stood high at midnight in December.
- In a home that measures in miles, the drawing tool, the furniture catalogue, the lamps and the measures in the 3D card are in feet and inches. Write 12' 6", 12.5 or 3.8 m, as you like. The grid of the drawing goes in half feet there.
- Each floor can have its own ceiling height: **Ceiling height on each floor (m)** under **Floors** in the drawing tool. The floors above, the stairs, the roof and what you have furnished go with it.
- In a room that is open to the floor above, a window can go on up to the ceiling there.
- **On without motion** no longer warns about a room where no motion lights the lamps, in a home where motion does so in other rooms.
- **Are the lights right?** no longer asks for the shape of a group of lamps, like one made for a dimmer.
- The snow in the screensaver falls again. Since 1.0.3 it could stand still on a tablet.
- Windowlit makes its folders for pictures in the media folder of Home Assistant by itself. Before, a new home on an older version of Home Assistant could not save the pictures of the quick card, of a person or of a drawing.

## 1.0.4

- The plan in the quick card and the dashboard has a dot for every lamp: filled when it is on, a ring when it is off or not responding. The line round lit rooms is gone where the dots say it. The name and the temperature of a room are one sign, which never lies on a dot. **Lamps as dots** and **Signs on the rooms** turn them off, in the settings of the card and of the dashboard.
- **2D** in the 3D card is now called **Plan**, as in the quick card. The house is laid beside the buttons, and the dots of the rooms are gone there: every lamp has its dot, and only a room where something is wrong has a pin. **Lamps as dots** and **Signs on the rooms** are in the settings of the 3D card too. What a robot does is told when you tap it.
- **Plan** in the 3D card shows the saved picture of the plan, with the same light, dots and signs as the quick card and the layers of the 3D card on top. It is drawn live when there is no picture, when the home has changed since, and close up.
- Drawn live on High or Ultra, the plan in the 3D card lights every lit lamp, also in a home with more lamps than the 3D view has lights for: a garage could look dark with its lamp on. The glow of a lamp is in the saved picture of the plan too.
- Lamps outside light the ground in the saved picture of the plan as far out as they reach. Before, their light could end a short way from the house. Draw the pictures again to see it.
- A screen that had just drawn the pictures of a home with plants from the catalogue could take the home for a changed one and not show them.
- A water leak alert shows the way to the main shut-off you have placed in the drawing. **Drawing with measures** can print an **Emergency sheet** with shut-offs, electrical panels and fire extinguishers, one page for each floor.
- Read a room scan of one floor into the drawing: a .glb from Polycam or a .usdz from RoomPlan. You check the walls, rooms and doors before your drawing is replaced.
- The advice about plants follows the units of your home, in °F and inches too.
- Search the furniture catalogue in Czech, Slovak, Hungarian, Romanian, Turkish, Russian, Ukrainian and Greek.
- **Rethink** has its own row under **Plan**. Before, it was hidden under **Add**.
- **Automation** under **Plan** shows the five surest habits first, and the others when you ask for them.
- The small pictures in the list of rooms show the light that is on in that room, as strong as it is. Before, the rooms beside it looked lit too.
- **Settings** is shorter: each system under **Your home**, and the colours and the 3D labels under **Appearance**, is a row that says what is chosen and opens with a tap. A system that was found and waits for your answer says so.
- **Rethink**: what you have chosen is at the top, and the name of the draft and the buttons for it are folded away at the bottom.
- A trailer, a kayak or anything else with two places and a sensor is shown where it stands in the pictures of the home too, as a car and a boat on its trailer are. At most four things, the cars first.
- With one boat or caravan connected, Home says its name and not **The car**.
- **Plan** in the 3D card is seen like the plan of the quick card: from straight above, the same way up, with the walls cut at one metre and the garage doors just in sight. With several floors you can change floor and stay in the plan.
- When the tracker of a car goes silent while another car drives, that one no longer goes through it: it fades where it is.
- **Walk around** goes where a car that is away usually stands.
- The pictures of the quick card light every room of a large home. Before, some rooms stayed dark in the picture with all lamps on. Draw the pictures again to see it.
- The pictures of the quick card are drawn with the ordinary white of the lamps, not the colour they happen to have, and a light group without contact no longer leaves its room dark.
- The compass on the plan of the quick card points north in homes with older pictures too.
- What is connected and hangs on a wall, like a television, a heat pump or a charger, is lowered with the wall when you look indoors, and tapped where you see it. Before, it was left in the air.

## 1.0.3

- A new colour theme, **Aurora**: a cold blue night with green and violet northern lights over the roofs and the ground, and warm light where a lamp is on. The light stands still. Always dark.
- A new colour theme, **Gold thread**: a black house drawn with thin gold lines, where a room turns to gold when a lamp is on. Always dark.
- A new colour theme, **Watercolour**: the house painted on paper with fine lines in ink, where the light of a lamp is paint that has run. Always light.
- A new colour theme, **Architect model**: a model in white card on a black table, where only lamps, lit windows and what needs you have a colour. Always dark.
- **Terracotta** and **Birch** now draw the house in their own way too, light and dark. Terracotta: limewashed walls in a low evening sun with long shadows, and in the dark clay with the glow of a fire. Birch: a pale house with a wooden roof in cool daylight, and in the dark a deep green dusk. An administrator draws the pictures of the home again.
- **Graphite**: a thin line along the top of the walls tells the rooms apart, dark by day and pale in the evening. Not with low picture quality.
- **Sketch**: every shadow has pencil strokes, more the darker it is, and a lit lamp is coloured in with the grain of a crayon.
- In **Sketch** and **Watercolour** the furniture is still drawn together after a lamp has been switched or something has moved. Before, every piece was drawn by itself from then on, which made the picture slower.
- In the dark you see which rooms are lit from far away: the light of the lamps lies on the lower part of the walls too, in their own colour. Not with low picture quality.
- **Focus** and **Neon**: go close to a room and the line round it glows out over the floor and up the walls, and from far away a faint light on the ground shows the shape of the house. In Neon the line is a tube with a white core, and the furniture is violet. In Focus, what is fine has a green of its own, not the mint of what you chose.
- **Layers → Music between the rooms**: soft waves where music plays, and a trail from the speaker that leads a group to the others. Off until you choose it.
- **Drawing with measures** can show **Areas and paint**: floor, walls and litres of paint for each room, on the screen and on paper.
- **Drawing with measures** shows how each door opens, with an arrow for a sliding door and a dashed line for a garage door.
- **Quick card**: a room where a lamp is on faintly is seen to be lit, by day too.
- **Quick card**: a light strip, a string light or a long fitting shines along its whole shape, also round a corner. The pictures of the home are drawn again once for this.
- Rain and snow in the screensaver are three moving layers each instead of up to 90, so that a wall tablet has less to do.
- The names in the closed row **Tools** are in the language of the home.
- Two cars that leave or come home at the same time no longer drive through each other: the second one waits until the way is clear.

## 1.0.2

- A house with a basement knows which floor is at the ground: a deck can be built at its doors, indoors shows that floor first, and a house on a slope can have doors out from two floors. Before, the basement was taken for the ground floor.
- **Rooms apart**: the rooms of the floor you look at glide away from each other, each with its walls, furniture and lamps and a soft glow round it, so that you see into every one of them. Tap a lamp or a room as usual. It is with the buttons for the floors, and in a home on one floor it is there when you look indoors.
- See which way warm air goes between the rooms: an arrow from the warmer to the cooler, through doors, stairs and open windows. It is an estimate from your thermometers. Off until you choose it under **Layers → Warmth and air**.
- Another colour theme in the evening, from sunset to sunrise or between two times, for one screen or the whole home.
- An automation can show a theme on a screen for a while, with the action `windowlit.set_theme`.
- **All floors apart** works in a house with a basement too. The floors stand over the lawn with the basement first, and the garden stays where it is.
- **Draw the house** is calmer: a wall, a room, a door or a window shows what is changed most first, and the rest lies in rows that open: **Facade**, **The wall towards the rooms**, **Doors and windows in the wall**, **Appearance** and **More about the wall**. The step **Roof** has rows too, and with something selected, what is about the whole house is in the row **The whole house**. Once your drawing is shown in 3D, that choice is under **File**, and there is more room to work on a phone.
- The measures in the drawing no longer lie on top of each other or on the names of the rooms. In a small room, the longest walls and the one you selected are shown first. Zoom in to see the rest.
- **Walk around** works in a house with a basement: up and down its stairs, out through the front door, and straight out to the garden from a basement on a slope. The lawn no longer lies across the rooms down there.
- A house with one and a half floors: **Walls under the roof (cm)** in the step **Roof** sets how low the roof begins on the top floor, for all roofs that slope.
- A loft: where a room upstairs is open to the room below, a railing is drawn by itself, and stairs that end at its edge get an opening in it. The windows in the walls beside a loft are seen; before, a high room below covered them.
- An upper floor over a part of a room no longer leaves the rest of that room without a roof.
- The roof of a low part of the house ends at the wall of a higher part beside it. Before, its eaves went on into the room there.
- The handrail of a balcony has its own colour again.
- A floor has the same name everywhere: the one it has in Home Assistant, otherwise **Basement**, **Ground floor** or **Floor 2**.
- Drag a thing straight out of the catalogue into the house. With a finger, hold it a moment first. A tap on it works as before.
- The ground can be drawn in several levels: a height along a line, for a ridge or a ditch, and a level area for a terrace, a hollow or a bed that lies low. Before, there were only single points.
- A thing in the house or the garden can be there for a part of the year: in summer, in winter or in months you choose.
- A drawing from a file keeps what Windowlit does not know, and you are told what is kept without being drawn and what could not be used. Before, it disappeared without a word when you saved.
- A car or a locked thing in a drawing from a file is drawn. Before, a thing with a field the catalogue does not know was left out.
- Three more roofs under **Draw the house → Roof**: **Gambrel**, **Mansard** and **Half-hip**. Both slopes and the height where they meet can be changed. An assistant can use them too. A drawing with a shape of roof that Windowlit does not know says so: before, the roof was flat without a word.
- A house in the shape of an L with one gable, hip or shed roof has walls all the way up to it in the inner corner, and no piece of a gable hangs in the air there.
- A roof with a shape of its own, from a file, says so in the drawing tool and can be replaced with a new one. Before, a new shape or slope did nothing.
- A thing can have two places and a sensor that says which: the car in the garage or on the driveway. Choose home, away, open, closed, a zone or a choice in a list. It is only ever seen in one of them, and guests see the first. A car with a tracker drives out from the place where it stands, and the pictures in Home and on the quick card show it there too.
- A car that a drawing from a file has once in the garage and once on the driveway is one car with two places.
- Choose how far the floor of the house is above the ground, from 0 to 150 cm. Decks by the house, stairs, lights and everything on the plot follow, and a deck more than 50 cm high stands on posts. A house that nobody changes looks as before.
- You are told when a door or a window is removed because its wall became too short.
- What hangs on a wall follows the wall you point at when you drag it, turns its back to it, and goes up and down with the pointer. Before, its height could only be written or changed in **Wall view**. Hold **Alt** to move it freely.
- A lamp or a vase that is dragged out of the catalogue goes to the table you point at.
- An open window has a sash that swings with the glass, and the red mark lies inside it. Two windows with the same sensor are both marked. In the evening its glass no longer glows like a lit window that is shut.
- The light in a tree goes away with the tree when it steps aside or the screensaver hides it. A garden spotlight beside a plant from the catalogue lights that plant again, and not another tree further away.
- A lamp on a smart wall switch or in a smart plug can be connected to a drawn lamp. It is then a lamp everywhere: in the room, in the quick card and in **All off**.
- The hours of sun in each room, and a season chosen in the menu, follow the clock at home when Home Assistant is set to show the time of the server.
- A string light is laid round the whole roof, the whole deck or the nearest door or window with one button, under **Change the shape**. It finds the eaves of every roof, also in a house with a 3D model of its own, and can follow a railing, a screen or the edge of a deck.
- **Draw along an edge**, also under **Change the shape**: press on the eaves, a railing or the edge of a deck and drag, and the string light follows it round the corners for as long as you drag.
- A light strip can follow the edges in a room: round the ceiling, under the cupboards, along the worktop and its plinth, behind a low bench or a headboard, and on the steps of a stair. One button lays it along the whole edge, or drag along a part of it.
- The walls round the windows of a house with a facade are straight on the inside. Before, they leaned outwards above and below each window.
- A light string in a smart plug can be chosen for a drawn line, a tree and a plant.
- Let go of a garden spotlight over a tree, a bush, a flower bed or a pot, and it stands beside the plant, turned to it, and follows when the plant is moved. It never ends up in a wall. A light string or a strip goes round the plant instead. **Undo** takes it back, **Alt** lets go of it freely, and the same can be chosen from a list.
- On a phone, **Outside** and **2D** no longer lie on top of each other when **Undo** is shown, and the view moves so that the whole string is seen while you change its shape.
- The dashboard has its own settings under **More**: the colours, light or dark, and what the screen shows when nobody is near, for the screen you are on. Light or dark chosen on a screen now holds for the dashboard, the quick card and the plant map too.
- The house in 3D can come up as a screensaver over whichever page is open, also one with other cards. Choose it for each screen, after 1 to 30 minutes without a touch. It is off from the start, never covers something you are in the middle of, and a press shows the page again as it was.
- Tap a car, a charger, a heat pump, a hot tub or an appliance in 3D and see its most important values in one card. A tap on it in the list of devices opens the same card. A tap no longer turns on a fan, a plug, a coffee maker or a grill: the card has a switch for that. In guest mode nothing is said about the car.
- In the dark **Sketch** theme a room that is dimly lit is coloured in all the way to its walls, and not only right under the lamp, also on a nearly black floor.
- In the light **Sketch** theme a nearly black floor is coloured in by the lamps that are on. Before, a lit kitchen with a black floor looked unlit.
- The buttons for the floors of the house are there also when **Show only when** is turned off. Before, the furniture upstairs hung in the air.
- The screens for a child and a babysitter no longer have an empty ring under the picture.
- A plant without a name of its own has its kind on the sign in 3D, such as *Birch*. Before, a number stood there.
- What is **Good to know** about a plant is shown when you tap it in 3D. Before, that line was always missing.
- **Save placement** under **Plant string lights**, and the devices that are on in the list of what is shown on the map, can be read. Before, the text was nearly as dark as the button.
- The performance meter no longer lies on the button that moves the view.
- The sign of a room upstairs is no longer shown on the floor below. Seen from inside, *Bedroom* could stand in the living room.
- See what turned on a light: a trail of light runs from the sensor, the door or the button to the light. Turn it on under **Layers → What turned on the light**. For administrators only.
- **Sketch** also has measures outdoors: the decks, the sides of the plot and the shortest way from the house to the plot boundary. They say *about* until the plot is ticked as measured in the measuring guide.
- Add your own pages under **More**, with any card from Home Assistant or HACS. Open the settings of the dashboard and choose **Your own cards**. The pages are not shown in guest mode or babysitter mode unless you turn that on for a page.
- Focus, Neon and Sketch now show the house in their own way also in **Low** picture quality, with fewer lines. A screen that is too slow for it gets the ordinary look back, and the theme says so.
- The list of rooms under **Search** is called **Shortcuts to places**, and no longer Places outdoors.
- On a screen for a babysitter or a child, **Move** and **Edit** are no longer shown when an administrator is signed in on it.
- **Custom surfaces** works again for the floors, the walls and the furniture, and for the facade and the roof of a drawn house. A colour chosen for the facade or the roof is still there after a reload.
- On a screen for a child or a babysitter, a house with two floors shows one floor at a time as on the other screens, and has the buttons for the floors.
- Sketch comes up faster: its lines are worked out in a quarter of the time.
- Rooms, lamps and machines with names in Portuguese, Czech, Slovak, Hungarian, Romanian, Turkish, Russian, Ukrainian and Greek are understood: a lamp gets its shape, and a room its advice about light and heat.
- The catalogue can be searched in Portuguese.
- **Wi-Fi network** and **Zigbee network** under **Plan → Network** open at the first press. Before, the first press closed the network again at once.
- The advice about the Wi-Fi no longer calls an access point named Living room or Bedroom unclear when Home Assistant is in English.
- A symbol, a sign or a glow near the ceiling is no longer cut in half when you look at one floor.
- When the vacuum cleans **Living room**, only that room is marked. Before, every room with *room* in its name was marked, and the map of the robot could be fitted wrongly to the house.
- **Move** no longer shows two empty lists before you have chosen what to move.
- The example homes have a Wi-Fi and a Zigbee network, so that the network maps can be tried without a home of your own.
- Automations can show a room, a message or the screensaver on a screen that has a name. They control nothing. Off until you give the screen a name in its settings.
- Tap a sensor and then a light in 3D, and the automation editor of Home Assistant opens, filled in. Turn it on under **Settings → Advanced**. For administrators.
- Windowlit can save only what changed, which is faster in a large home and wears less on a memory card. Off from the start: choose it under **Devices & services → Windowlit → Configure**.
- The sign **Open** at a door or a window is no longer covered by the temperature outdoors or another sign.
- **Show full drawing** shows the whole plot on the step **The plot**, out to the boundary. Before, only the house.
- A tree is as wide and as high as its measures say. Broad-leaved trees were drawn about twice as wide, and a maple also taller, so the hours of sun did not match the crown you saw. The usual widths follow real trees.
- A new shed, carport or patio roof against another building begins with a roof that falls away from it. Buildings you have drawn stay as they are.
- The roof of the garage in the show home falls away from the house.
- A curtain, a door or a lid that is connected looks as it is at home also while you move the thing. Before, a curtain that was open was shown shut.
- With **Reacts to**, only the door of a fridge or a cupboard from the catalogue opens, and a cooker glows on its hob and its door. Before, the whole thing turned out from the wall, or shone all over.
- In **Sketch** the lines of the network maps can be seen: they are drawn in ink, on the light paper with a dark edge. Before, most of them vanished into the paper.
- A connected car drives out along the driveway when it leaves and in when it comes home, while you look at the house in 3D. The pictures of the house in Home and on the quick card show it only while it is at home.
- On a wall tablet the list on Home sits a little closer when it is long, instead of having to be scrolled.
- See the aircraft that fly past, round the house in the direction where they are, with airline, route, altitude and speed. Turn it on under **Layers → Aircraft**. It needs a sensor with a list of aircraft, such as Flightradar24. An arrow at the edge of the picture points to the nearest ones outside it.
- On a screen where the 3D view is slow, such as an old wall tablet, the house is drawn with fewer pixels while you turn it and is sharp again when you let go. It is only done on a screen where it makes the movement smoother.
- **Where the power goes** can show the price: **Colour by price** makes the lines and the sign of the meter green, yellow or red, and the sign says what the power costs per hour.
- In a thunderstorm the sky lights up softly now and then. Never with reduced motion, on **Low** or at night in the screensaver.
- The flag in the screensaver follows the wind at the home, and is up from sunrise to sunset.
- Lamps that are lit outdoors are counted beside the ones in the rooms everywhere: under **Control**, in **Whole house**, in the screensaver and after **Good night**. Before, a home could say that everything was off while the garden was lit.
- Without a chosen sun entity the light in 3D follows the sun in Home Assistant, also when **Real sun** is off. Before, it was always day.
- When no lock, door or alarm sensor answers, **Control** says that the state is unknown, and no longer that all is calm.
- Snow on the ground in 3D and in the screensaver follows the weather of the last ten days when no entity is chosen for it, as the quick card already did, also when you go back in time. A sensor with the depth of the snow, or how much of the ground it covers, can be chosen too, under **Configure**.
- The street and the ground round the plot turn white together with the plot. Before, they stayed brown on a phone in a home with a bus until the next departure came in.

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
