# Climate and energy

Windowlit reads the sensors and meters you already have in Home Assistant.

## Temperature and air

1. Give each thermometer the area of its room in Home Assistant.
2. Open **Settings → Your home → Heating and climate** in the 3D card. Tick what heats the home, and check that the right thermometer is chosen for each room.
3. Turn on **Indoor climate** if it is off (see [Features](../FEATURES.md)). The **Heat map** colours the floors by temperature and writes the figure in each room.

A room below its limit is listed under **Check**. Change the limits with **Limits…**. A garage or a cellar that should be cool can have [its own limit](../DASHBOARD.md#your-own-start-view-shortcuts-and-cameras).

On [the whole dashboard](../DASHBOARD.md#the-whole-dashboard-as-one-card), **Rooms** has **The air in the rooms** for rooms that measure humidity or carbon dioxide. Tap a room to see its day.

### Heat from the ground

A ground source heat pump can show where its heat comes from, and how it reaches the rooms.

1. Add a **Ground source heat pump** from [the catalogue](FURNISH.md#add-something), or tap yours under **Plan → Add → Edit objects**.
2. Under **Heat from the ground → Comes from**, choose **Borehole** or **Loop in the ground**. Write the **Number of boreholes**, and the depth or the length of the pipe if you know it.
3. The place is suggested clear of pools, sheds and saunas. Move it with the arrows, or choose **Press the place on the plot**. **Back to the suggested place** undoes that.
4. Save, and turn on the **Heat map**.

You see the borehole or the loop, and the way to the rooms with underfloor heating. The depth is shortened in the picture; the sign has the right figure. Until you choose, nothing is drawn. It needs [a plot](PLOT.md).

## Electricity, water and gas

Set up the **Energy dashboard** in Home Assistant first. Windowlit reads the same meters: electricity, solar panels, home battery, water and gas.

- **More → Electricity** on the whole dashboard shows the day hour by hour, the price, what uses the most right now and what it has cost.
- **Power right now** in the 3D card shows how much the house uses and where.
- **Where the power goes**, beside it, draws lines in the house: from the electricity meter to what uses the most, and from the solar panels and the home battery. The dots run the way the electricity goes, faster when it is more. The meter says how much you buy or sell. Tap a line to see how much. The meter needs an area in Home Assistant, because the lines start there.
- **Power per room** colours the floors by what the appliances in the room use.
- The plan on the quick card can show the meter and lines to what uses the most. See [`also`](../DASHBOARD.md#only-the-house).

![What the house uses now, the car charger and the price of electricity hour by hour](../images/electricity-price.webp)

Signs in the way? **Settings → Appearance → 3D labels** hides them, a whole sort or one at a time, such as the electricity meter, the solar panels or the home battery.

| What you see | What is missing |
|---|---|
| "No electricity meter found in Home Assistant." | The meter in the Energy dashboard |
| The cost is not shown | A price per kWh in the Energy dashboard |
| No lines in **Where the power goes** | An area for the electricity meter, or an appliance that measures its power |
| "No appliance measures its energy." | A plug or an appliance that measures kWh, added to the Energy dashboard |

## Machines, robots and the car

A washing machine, a dryer or a dishwasher that reports to Home Assistant shows its time left, and says when it is done. [Connect it to its furniture](FURNISH.md#connect-it-to-a-device). The vacuum, the mower and the car are chosen under **Settings → Devices & services → Windowlit → Configure**, step **Entities**. For a map of the robot, see [Robot maps](SETTINGS.md#robot-maps).
