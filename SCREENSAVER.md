# Screensaver

The screensaver turns a Windowlit card into a calm wall display. The house fills the screen without buttons, with a clock and a line of status. It is meant for a wall tablet or a kiosk browser that is always on.

![The screensaver: the house in the evening with a clock, the weather and when the washing is done](images/screensaver.webp)

## Turn it on

Create a separate dashboard view for the tablet and add this card:

```yaml
type: custom:windowlit-card
modeKey: idle
```

You can also choose **Display → Screensaver** in the card editor.

The card covers the whole browser window. Tap the picture to show the normal controls. With a keyboard, move focus to the picture and press Enter or Space. The screensaver starts again after 2 minutes without input, unless you have unsaved changes. It stays off while you edit the dashboard (`?edit=1` in the address).

To try it without real devices, see [DEMO.md](DEMO.md).

## What it shows

The camera sways slowly around the start view. To protect the screen, the clock changes corner every 15 minutes and the bottom row moves a few pixels. With reduced motion, the camera moves in small steps every 10 minutes instead. On a weak tablet the card can lower the picture quality or show a still picture. In a drawn home the house fills the screen, and it moves aside for the clock and the texts. A flat is shown open from above. A flat on several floors shows one floor at a time and changes every 15 minutes, with the floor written below the clock.

A part is only visible when it has something to show.

| On from the start | Off from the start |
|---|---|
| Weather, warnings, snow and rain, sky, northern lights, frost | Wind, sun, moon |
| Alarms (smoke, gas, water, burglary), shown before everything else | Open and unlocked, low batteries |
| Bus, bins, post, to-do, own value, electricity price | Electricity price bars |
| Robots, laundry and dishes done, since you left, guests | Home (shows names on the wall), lawn mower in the picture |
| Lit windows, night dimming (22:00–06:00), quiet night (22:00–05:00) | Camera alerts (text only, for one minute) |
| Flag day, flag pole, Advent candles | Week number, garden side alternates, trees in front of the house |

**Open and unlocked** uses the same list as **Check**. If you hide an item there, it is hidden here too.

**Flag day** and **flag pole** follow the country that is set in Home Assistant.

| Country | Flag days |
|---|---|
| Sweden, Norway, Denmark, Finland, Iceland | The country's own list, also the days that move with Easter and the elections. Good Friday is at half-mast in Denmark and Iceland |
| Germany, Austria, Switzerland, Netherlands, Belgium, France, Italy, United States, Canada, Australia | The national day |
| Other countries | None. The settings say so |

Outside the five Nordic countries, the name of a holiday is shown after the date when you have the integration [Holiday](https://www.home-assistant.io/integrations/holiday/). The flag stays down on those days, because a public holiday is not always a day for the flag. Do you want the flag on every holiday? Choose the calendar as **Flag day** under **Where the information comes from**. A sensor or a calendar that you choose there always goes first.

The flag is drawn for the countries in the table and the United Kingdom. In other countries there is no flag pole.

**Advent candles**, with the week or the Sunday of Advent after the date, are on from the start where it is a common custom to light a candle at home every Sunday: Austria, Croatia, Czechia, Denmark, Estonia, Finland, Germany, Hungary, Iceland, Luxembourg, Norway, Poland, Slovakia, Slovenia, Sweden, Switzerland and Åland. In other countries you turn them on yourself. What you choose always applies.

**The bus in the picture** keeps to the left of the street in countries that drive on the left.

## Choose what is shown

An administrator opens **Settings → Screensaver** in the 3D card (the gear button). The choices are saved at once and apply to all wall panels in the home.

- **Show the screensaver now** shows the result. Tap the picture to come back.
- **Where the information comes from** is where you choose a sensor, if the automatic choice is wrong.
- **Screensaver angle** is the view of the house. Turn the house the way you want it and choose **Use current view**.
- **The flag on flag days**: choose **Choose a place on the plot**, press the plot and save. **Automatic place** puts it beside the house again.
- **Reset to default** removes your choices.

The card editor has the same choices under **Screensaver – what is shown** and **Screensaver – data sources**, for one card only. What you choose under **Settings → Screensaver** is used before what the card says.

In YAML each part has a key that starts with `vila_`. Set the part in the card editor and choose **Show code editor** to see its key. Example:

```yaml
type: custom:windowlit-card
modeKey: idle
vila_weather: false
vila_wind: true
```

## For a normal card on a wall tablet

These two features are for the normal card, without `modeKey: idle`. Find them under **Settings → Screensaver**.

- **Idle and doorbell** (on from the start on tablets): after 2 minutes without input the card returns to the start view. Between 22:00 and 06:00 the screen is dark and the first tap only wakes it. When a doorbell with a camera rings, its picture is shown for 30 seconds.
- **Rotate the house when idle** (off from the start): the house turns once every 8 minutes. It needs **Idle and doorbell**. It stands still at night, with reduced motion and when someone touches the screen. It is heavy for a weak tablet.

## Limits

- This is a mode of the card, not a system screensaver. Keep the browser open, and turn off sleep and screen lock on the device.
- Night times follow the clock of the device.
- A heavy 3D scene uses battery and makes a small tablet warm. If it struggles, turn off the sky and weather effects or use the quick card.
- If the screensaver cannot start, the card shows a message and tries again the next time it is idle.
