# Windowlit changelog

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
