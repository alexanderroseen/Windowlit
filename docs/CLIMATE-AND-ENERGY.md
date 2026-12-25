# Climate and energy

Windowlit reads the sensors and meters you already have in Home Assistant.

## Temperature and air

1. Give each thermometer the area of its room in Home Assistant.
2. Open **Settings → Your home → Heating and climate** in the 3D card. Tick what heats the home, and check that the right thermometer is chosen for each room.
3. Turn on **Indoor climate** if it is off (see [Features](../FEATURES.md)). The **Heat map** colours the floors by temperature and writes the figure in each room.

A room below its limit is listed under **Check**. Change the limits with **Limits…**. A garage or a cellar that should be cool can have [its own limit](../DASHBOARD.md#your-own-start-view-shortcuts-and-cameras).

On [the whole dashboard](../DASHBOARD.md#the-whole-dashboard-as-one-card), **Rooms** has **The air in the rooms** for rooms that measure humidity or carbon dioxide. Tap a room to see its day.

## Electricity, water and gas

Set up the **Energy dashboard** in Home Assistant first. Windowlit reads the same meters: electricity, solar panels, home battery, water and gas.

- **More → Electricity** on the whole dashboard shows the day hour by hour, the price, what uses the most right now and what it has cost.
- **Power right now** in the 3D card shows how much the house uses and where.
- The plan on the quick card can show the meter and lines to what uses the most. See [`also`](../DASHBOARD.md#only-the-house).

![What the house uses now, the car charger and the price of electricity hour by hour](../images/electricity-price.webp)

| What you see | What is missing |
|---|---|
| "No electricity meter found in Home Assistant." | The meter in the Energy dashboard |
| The cost is not shown | A price per kWh in the Energy dashboard |
| "No appliance measures its energy." | A plug or an appliance that measures kWh, added to the Energy dashboard |

## Machines, robots and the car

A washing machine, a dryer or a dishwasher that reports to Home Assistant shows its time left, and says when it is done. Link it to its furniture: choose **Plan → Add → Edit objects** and tap it. The vacuum, the mower and the car are chosen under **Settings → Devices & services → Windowlit → Configure**, step **Entities**. For a map of the robot, see [Robot maps](SETTINGS.md#robot-maps).
