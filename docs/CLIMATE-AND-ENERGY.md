# Climate and energy

Windowlit reads the sensors and meters you already have in Home Assistant.

**On this page:** [temperature and air](#temperature-and-air) · [electricity, water and gas](#electricity-water-and-gas) · [the price hour by hour](#the-price-hour-by-hour) · [the electric car](#the-electric-car) · [machines and robots](#machines-robots-and-the-car)

## Temperature and air

1. Give each thermometer the area of its room in Home Assistant.
2. Open **Settings → Your home → Heating and climate** in the 3D card. Tick what heats the home, and check that the right thermometer is chosen for each room.
3. Turn on **Indoor climate** if it is off (see [Features](../FEATURES.md)). The **Heat map** colours the floors by temperature and writes the figure in each room.

A room below its limit is listed under **Check**. Change the limits with **Limits…**. A garage or a cellar that should be cool can have [its own limit](../DASHBOARD.md#your-own-start-view-shortcuts-and-cameras).

On [the whole dashboard](../DASHBOARD.md#the-whole-dashboard-as-one-card), **Rooms** has **The air in the rooms** for rooms that measure humidity or carbon dioxide. Tap a room to see its day.

### Heat from the ground

A ground source heat pump can show where its heat comes from, and how it reaches the rooms.

1. Add a **Ground source heat pump** from [the catalogue](FURNISH.md#add-something), or [tap yours](FURNISH.md#move-copy-or-remove-it) in the 3D view.
2. Under **Heat from the ground → Comes from**, choose **Borehole** or **Loop in the ground**. Write the **Number of boreholes**, and the depth or the length of the pipe if you know it.
3. The place is suggested clear of pools, sheds and saunas. Move it with the arrows, or choose **Tap the place on the plot**. **Back to the suggested place** undoes that.
4. Save, and turn on the **Heat map**.

You see the borehole or the loop, and the way to the rooms with underfloor heating. The depth is shortened in the picture; the sign has the right figure. Until you choose, nothing is drawn. It needs [a plot](PLOT.md).

## Electricity, water and gas

Set up the **Energy dashboard** in Home Assistant first. Windowlit reads the same meters: electricity, solar panels, home battery, water and gas.

- **More → Electricity** on the whole dashboard shows the day hour by hour, the price, what uses the most right now and what it has cost.
- **Check** in the 3D card has a row with the electricity: how much the house uses, and where.
- **Where the power goes**, in the same row, draws lines in the house: from the electricity meter to what uses the most, and from the solar panels and the home battery. The dots run the way the electricity goes, faster when it is more. The meter says how much you buy or sell. Tap a line to see how much. The meter needs an area in Home Assistant, because the lines start there.
- A car that charges has blue lines of its own. See [the electric car](#the-electric-car).
- **Power per room** colours the floors by what the appliances in the room use.
- The plan on the quick card can show the meter and lines to what uses the most. See [`also`](../DASHBOARD.md#only-the-house).

![Where the power goes in the middle of the day: lines from the solar panels and the battery to the things that use power](../images/where-the-power-goes.webp)

![What the house uses now, the car charger and the price of electricity hour by hour](../images/electricity-price.webp)

Signs in the way? **Settings → Appearance → 3D labels** hides them, a whole sort or one at a time, such as the electricity meter, the solar panels or the home battery.

| What you see | What is missing |
|---|---|
| "No electricity meter found in Home Assistant." | The meter in the Energy dashboard |
| The cost is not shown | A price per kWh in the Energy dashboard |
| No lines in **Where the power goes** | An area for the electricity meter, or an appliance that measures its power |
| "No appliance measures its energy." | A plug or an appliance that measures kWh, added to the Energy dashboard |

### The price hour by hour

See when electricity is cheap today, and tomorrow when those prices are out.

**What you need:** a price sensor from an integration that knows the price of each hour. Windowlit reads these:

- Nord Pool, both the one in Home Assistant and the one in HACS
- Tibber, Octopus Energy, Zonneplan, EnergyZero, easyEnergy and Green Planet Energy
- ENTSO-e, EPEX Spot, Energi Data Service and OMIE

There is nothing to set. The bars are in the row with the electricity under **Check** in the 3D card, and under **More → Electricity** on the whole dashboard. **Today** and **Tomorrow** change day, and the line below says where the price comes from.

Several price sensors? The one that is chosen in the Energy dashboard goes first. Another sensor per kWh shows only the price now, without the bars.

What you pay depends on your contract. An administrator opens **More → Electricity** on the whole dashboard, unfolds the row **Electricity contract** and chooses **Hourly price**, **Monthly price** or **Fixed price**. Write the grid fee, the tax and other fees per kWh with VAT, in whole currency: 0.85 and not 85. Until then the price is the one the integration gives, and some give only the price of the exchange.

## The electric car

See the car charge in the house, and when it is cheapest to do it. Windowlit only looks and advises: **it never starts or stops the charging.**

### See it charge

A blue line runs from the electricity meter to the charger and on to the car. The sign at the car says how full it is, how fast it charges and, when the charger tells, how much it has got this time.

![The car is charging in the evening: a blue line from the meter to the charger and on to the car, with how full it is](../images/car-charging.webp)

**What you need:** a charger that measures its power in W or kW, and an electricity meter with an area in Home Assistant.

1. Open **Plan → Add**, search for **Car charger with cable** and place it where yours is. Under **Connect to Home Assistant (optional)**, choose its power sensor.
2. Add a car in the same way and connect it to its device tracker. The battery is found on the same device.
3. Under **Check**, in the row with the electricity, turn on **Where the power goes**.

The line is there while the charger draws at least 500 W and the car stands within 15 metres of it. A car that is away has no line. With several cars, connect each one: Windowlit does not guess which is which.

### When it is cheapest to charge

"Cheapest 01–05, about 32 kr. Ready by 07." The advice is in the row with the electricity in the 3D card, and under **More → Electricity** on the whole dashboard.

**What you need:** a charger that is found, [a price hour by hour](#the-price-hour-by-hour), and the contract set to **Hourly price**. Without the fees you still see the cheapest hours, but not what they cost.

An administrator chooses once, for the whole home:

1. Under **Charge the car**, unfold **Settings for the charging**.
2. Write the time under **Ready by**.
3. Choose how much: **To a level** (write the size of the battery and the lowest level), **Hours** or **kWh**. **To a level** is only there when the car says how full it is.
4. Write **Power of the charger, kW**. With **Hours** you can leave it empty, but then you do not see the cost.
5. Write a highest price if you want one, and choose **Save**.

| How it counts | |
|---|---|
| The hours are in a row | You start once and do not have to stop in between |
| The car comes before the price | If the time or your highest price is not enough, you still get the hours the car needs, and the text says so |
| Tomorrow's prices are never guessed | They usually come in the early afternoon. Until then you see the latest time to start |
| Not counted | Solar panels, the home battery, fees that change with the hour, and that a car charges more slowly when it is almost full |

### The charger is not found

Is **Charge the car** missing, or is there no line? Go through these in order:

1. **Does it measure power?** In Home Assistant the charger needs a sensor of the type power, in W or kW. An on/off switch is not enough.
2. **Is it in the Energy dashboard?** If you have added any individual devices there, Windowlit looks only among them. Add the charger too.
3. **Is it known as a charger?** Common brands are found by their integration, such as Easee, Zaptec, Wallbox, go-e, Tesla Wall Connector and OCPP. Others are found by name: call the device "EV charger" in Home Assistant. A charger behind an ordinary plug is found that way too.
4. **Or show it in the drawing.** Connect **Car charger with cable** to its power sensor. This counts in the 3D card. The dashboard knows it when the charging has been saved once in the 3D card.
5. **Is the contract right?** The advice is only for **Hourly price**.

| What you see | What it means |
|---|---|
| No line, but the advice is there | The charger draws less than 500 W, or it has no place: put it in the drawing or give it an area |
| The line stops at the charger | The car is not placed, stands more than 15 metres away, or is away |
| "The car does not say how full it is. Choose hours or kWh instead." | The battery of the car is not found or does not answer. The 12 V battery is not used |
| "There is no price per hour to go by." | The price sensor has no list of hours. See [the price hour by hour](#the-price-hour-by-hour) |

## Machines, robots and the car

A washing machine, a dryer or a dishwasher that reports to Home Assistant shows its time left, and says when it is done. [Connect it to its furniture](FURNISH.md#connect-it-to-a-device). The vacuum, the mower and the car are chosen under **Settings → Devices & services → Windowlit → Configure**, step **Entities**. For a map of the robot, see [Robot maps](SETTINGS.md#robot-maps).
