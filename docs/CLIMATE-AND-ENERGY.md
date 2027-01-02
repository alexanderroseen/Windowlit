# Climate and energy

Windowlit reads the sensors and meters you already have in Home Assistant.

**On this page:** [temperature and air](#temperature-and-air) · [the heat balance](#the-heat-balance) · [electricity, water and gas](#electricity-water-and-gas) · [the price hour by hour](#the-price-hour-by-hour) · [the electric car](#the-electric-car) · [machines and robots](#machines-robots-and-the-car)

## Temperature and air

1. Give each thermometer the area of its room in Home Assistant.
2. Open **Settings → Your home → Heating and climate** in the 3D card. The row of each system says how it stands, and **Found: check it** means that it waits for your answer. Tick what heats the home, and check that the right thermometer is chosen for each room.
3. Turn on **Indoor climate** if it is off (see [Features](../FEATURES.md)). The **Heat map** colours the floors by temperature and writes the figure in each room.

![The heat map: the floor of each room is coloured by its temperature, and the choice is in Layers](../images/heat-map.webp)

A room below its limit is listed under **Check**. Change the limits with **Limits…**. A garage or a cellar that should be cool can have [its own limit](../DASHBOARD.md#your-own-start-view-shortcuts-and-cameras).

On [the whole dashboard](../DASHBOARD.md#the-whole-dashboard-as-one-card), **Rooms** has **The air in the rooms** for rooms that measure humidity or carbon dioxide. When more than three are good they share one line, **Good air**, which opens with a tap. Tap a room to see its day. When a room is damp and the air outside is drier, a line there says which window to open. It compares the water in the air, not only the percentage, and names the sensors it used. It says nothing in rain, in strong wind towards the window, or when a value is more than 30 minutes old.

### Warmth and air between the rooms

**Layers → Warmth and air** is off until somebody chooses it. An arrow then goes through the opening between two rooms, from the warmer to the cooler. It is wider the greater the difference is.

![Arrows between the rooms show which way warm air goes, from the warmer room to the cooler](../images/warmth-and-air.webp)

- **A whole arrow**: a sensor says that the door is open, or there is no door.
- **A dashed arrow**: the door has no sensor, or the sensor does not answer, so nobody knows if it is open.
- **No arrow**: the door is shut, one of the rooms has no thermometer that answers, or the difference is less than 1 °C. Two thermometers can differ that much in the same room.
- **Stairs**: the arrow goes up, and only when it is cooler upstairs.
- **An open window or outer door**: the arrow goes out when it is colder outside, and in when it is warmer. It needs a sensor on the window or the door, and a weather service in Home Assistant.
- **A fan, an air purifier or a heat pump** that runs shows where it blows, when it is [placed in the house and connected](FURNISH.md#connect-it-to-a-device). Turn it in the drawing if the arrow points the wrong way.

The picture has at most six arrows, and shows them when you look indoors. The panel says the same in words. With low picture quality there are only the words. It is an estimate from the thermometers, not a measurement.

### Heat from the ground

A ground source heat pump can show where its heat comes from, and how it reaches the rooms.

1. Add a **Ground source heat pump** from [the catalogue](FURNISH.md#add-something), or [tap yours](FURNISH.md#move-copy-or-remove-it) in the 3D view.
2. Under **Heat from the ground → Comes from**, choose **Borehole** or **Loop in the ground**. Write the **Number of boreholes**, and the depth or the length of the pipe if you know it.
3. The place is suggested clear of pools, sheds and saunas. Move it with the arrows, or choose **Tap the place on the plot**. **Back to the suggested place** undoes that.
4. Save, and turn on the **Heat map**.

You see the borehole or the loop, and the way to the rooms with underfloor heating. The depth is shortened in the picture; the sign has the right figure. Until you choose, nothing is drawn. It needs [a plot](PLOT.md).

### Steam in the bathroom

A bathroom in the 3D view has soft steam while its air is very damp, from 70 % humidity, as after a shower. The more humid, the more steam, and it is gone when the humidity is below 65 %. Turn it off under **Layers → Steam in the bathroom**.

- The room needs a humidity sensor that belongs to the same area in Home Assistant, or stands in the room in the drawing.
- Windowlit knows a bathroom by its name, by the icon of its area, or by a shower, a bathtub or a toilet in it.
- **Bathroom fan** in the catalogue shows a sign when the fan runs, once it is [connected](FURNISH.md#connect-it-to-a-device).
- The screensaver has no steam, so that an older tablet keeps up. With reduced motion the steam stands still.

### An open window while it rains or the heating is on

An open window is told before other things that are open when it matters right now:

- **It is raining, and a window is open.** A rain sensor of your own goes before the weather service. Doors are not counted, and neither is snow.
- **The heating is on, and a window or a door out is open in the same room.** It has to have been open for two minutes, and it has to be colder outside than in the room.

You see it at the top of **Control** in the 3D view, on Home and on the quick card. In the 3D view every part of the sentence is a button: one window takes you to it in the house, several take you to the list in **Check**.

You need a sensor on the window, and a weather service or a rain sensor. For the heating, the sensor and the thermostat have to be in the same area in Home Assistant. Nothing is turned off by itself.

## The heat balance

Is one bedroom always cold while the living room is too warm? The heat balance compares the rooms over a week or a month, and says what to turn and which way. It only gives advice. Nothing in your heating is changed.

**What you need:** an administrator account, and a thermometer with an area in each room that you want to compare. Home Assistant must have saved at least three days from it.

1. Open **Check**. In the row with the temperature, choose **Heat balance**, and then 7 or 30 days.
2. Look at the floors. Green is within half a degree of the target, blue is colder and yellow to red is warmer. The target is 22.5 °C.
3. Unfold the rooms, choose **Heat sources…** and say what heats each room: underfloor heating, a radiator, an electric heater or nothing. Choose **Save**. Without this there is no advice.
4. Each room now says what to do, for example "radiator: turn the thermostat down one step".
5. Change one room at a time. Write it under **What changed?**. Three days later you see the temperature before and after.

### One sensor for the whole house

Does one sensor indoors decide how much the house is heated? Then its place matters. Unfold the sensors, choose **Add sensor** and put it where yours hangs. You see whether it is warmer or colder than the rest of the house, and what that does to the other rooms.

**Best place** names the rooms that are most like the house as a whole. **Calculate the sun on the walls** finds the inner walls that get the least sun, away from windows, the stove and the cooker.

This is a suggestion. It does not replace an adjustment by a heating engineer.

## Electricity, water and gas

Set up the **Energy dashboard** in Home Assistant first. Windowlit reads the same meters: electricity, solar panels, home battery, water and gas. Without it, Windowlit looks for the meter, the panels and the battery by their names, in your language too, and marks what it finds as a guess.

With valves for watering in Home Assistant, Home shows **Irrigation** under Electricity: the zone that is running, for how long, and what is left. What is worked out or guessed from a name says so. Nothing is opened or closed from there.

- **More → Electricity** on the whole dashboard shows the day hour by hour, the price, what uses the most right now and what it has cost.
- **Check** in the 3D card has a row with the electricity: how much the house uses, and where.
- **Where the power goes**, in the same row, draws lines in the house: from the electricity meter to what uses the most, and from the solar panels and the home battery. The dots run the way the electricity goes, faster when it is more. The meter says how much you buy or sell, whether electricity is cheap or expensive now, and what it costs per hour. **Colour by price** gives the lines the colour of the price instead of the power. Tap a line to see how much. The meter needs an area in Home Assistant, because the lines start there.
- A car that charges has blue lines of its own. See [the electric car](#the-electric-car).
- **Power per room** colours the floors by what the appliances in the room use.
- The plan on the quick card can show the meter and lines to what uses the most. See [`also`](../DASHBOARD.md#only-the-house).

![Where the power goes in the middle of the day: lines from the solar panels and the battery to the things that use power](../images/where-the-power-goes.webp)

![What the house uses now, the car charger and the price of electricity hour by hour](../images/electricity-price.webp)

The days follow the time zone of the home. The night the clock is changed has 23 or 25 hours, and the button for the last day says so.

Signs in the way? **Settings → Appearance → 3D labels** hides them, a whole sort or one at a time, such as the electricity meter, the solar panels or the home battery.

| What you see | What is missing |
|---|---|
| "No electricity meter found in Home Assistant." | The meter in the Energy dashboard |
| The cost is not shown | A price per kWh in the Energy dashboard, or the electricity contract under **More → Electricity** |
| No lines in **Where the power goes** | An area for the electricity meter, or an appliance that measures its power |
| "No appliance measures its energy." | A plug or an appliance that measures kWh, added to the Energy dashboard |

### The price hour by hour

See when electricity is cheap today, and tomorrow when those prices are out.

**What you need:** a price sensor from an integration that knows the price of each hour. Windowlit reads these:

- Nord Pool, both the one in Home Assistant and the one in HACS
- Tibber, Octopus Energy, Zonneplan, EnergyZero, easyEnergy and Green Planet Energy
- ENTSO-e, EPEX Spot, Energi Data Service and OMIE
- PVPC in Spain, Amber Electric in Australia (from now on) and Frank Energie in the Netherlands
- aWATTar in Germany and Austria, when a sensor keeps the list from its site with `start_timestamp` and `marketprice` as an attribute. It is the price of the exchange, without fees and tax.

There is nothing to set. The bars are in the row with the electricity under **Check** in the 3D card, and under **More → Electricity** on the whole dashboard. **Today** and **Tomorrow** change day, and the line below says where the price comes from.

Several price sensors? The one that is chosen in the Energy dashboard goes first. Another sensor per kWh shows only the price now, without the bars. If it has a list that Windowlit cannot read, that is said.

What you pay depends on your contract. An administrator opens **More → Electricity** on the whole dashboard, unfolds the row **Electricity contract** and chooses **Hourly price**, **Monthly price** or **Fixed price**. Write the grid fee, the tax and other fees per kWh with VAT, in whole currency: 0.85 and not 85. Until then the price is the one the integration gives, and some give only the price of the exchange.

## The electric car

See the car charge in the house, and when it is cheapest to do it. Windowlit only looks and advises: **it never starts or stops the charging.**

### See it charge

A blue line runs from the electricity meter to the charger and on to the car. The sign at the car says how full it is, how fast it charges and, when the charger tells, how much it has got this time.

![The car is charging in the evening: a blue line from the meter to the charger and on to the car, with how full it is](../images/car-charging.webp)

**What you need:** a charger that measures its power in W or kW, and an electricity meter with an area in Home Assistant.

1. Open **Design → Add**, search for **Car charger with cable** and place it where yours is. Under **Connect to Home Assistant (optional)**, choose its power sensor.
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
3. **Is it known as a charger?** Common brands are found by their integration, such as Easee, Zaptec, Wallbox, go-e, Tesla Wall Connector and OCPP. Others are found by name: call the device "EV charger" in Home Assistant, or what a car charger is called in your language. A charger for a bicycle, a phone or a robot is not counted. A charger behind an ordinary plug is found that way too.
4. **Or show it in the drawing.** Connect **Car charger with cable** to its power sensor. This counts in the 3D card. The dashboard knows it when the charging has been saved once in the 3D card.
5. **Is the contract right?** The advice is only for **Hourly price**.

| What you see | What it means |
|---|---|
| No line, but the advice is there | The charger draws less than 500 W, or it has no place: put it in the drawing or give it an area |
| The line stops at the charger | The car is not placed, stands more than 15 metres away, or is away |
| "The car does not say how full it is. Choose hours or kWh instead." | The battery of the car is not found or does not answer. The 12 V battery is not used |
| "There is no price per hour to go by." | The price sensor has no list of hours. See [the price hour by hour](#the-price-hour-by-hour) |

### Machines that can wait

"Cheapest to start at 02:00, 41 % less than now. Done about 03:36." It is in the same places as the advice for the car, for washing machines, dryers and dishwashers that report to Home Assistant, and needs the contract set to **Hourly price**.

1. Write the time under **Ready by**. It is 07:00 until you change it, and is kept on each screen.
2. Load the machine, turn it on, choose the programme and close the door.
3. Tap the button with the start time. The machine waits by itself from then on, also when Home Assistant is off. **Cancel the start** takes it back.

| How it works | |
|---|---|
| Nothing starts by itself | One tap starts one programme, once. If the cheapest time has changed when you tap, nothing is sent and you see the new time |
| The button is for Home Connect | Bosch, Siemens, Neff and Gaggenau, with remote start turned on. For other machines you see how long to wait, and set the delay on the machine |
| How long the programme takes | What the machine says, or else the longest of its last five runs with the same programme in the last ten days. When neither is known you choose the hours |
| The percentage | Compared with starting now, counted with the same power all the time. It is shown when the fees are written in |

## Machines, robots and the car

A washing machine, a dryer or a dishwasher that reports to Home Assistant shows its time left, and says when it is done. [Connect it to its furniture](FURNISH.md#connect-it-to-a-device). The vacuum, the mower and the car are chosen under **Settings → Devices & services → Windowlit → Configure**, step **Entities**. For a map of the robot, see [Robot maps](SETTINGS.md#robot-maps).

- When a machine needs somebody, the thing, its card, Check, the quick card and Home say so. What it is about is said when the machine tells it: no water comes in, the door is open, the salt has run out. An oven is understood too.
- A machine that waits for its start says that, with the time when it is known. A programme that was stopped is never said to be done.
- A tap on the machine shows which programme it runs, when Home Assistant knows it. Nothing in Windowlit starts it by itself.
- A car charger that is connected to its status says whether it charges, is done, waits for the car or has a fault. With a fault the lamp on it is red.
