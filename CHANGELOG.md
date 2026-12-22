# Windowlit changelog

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
