# Screensaver

The screensaver turns a Windowlit card into a calm wall display. The house fills the screen without buttons, with a clock and a line of status. It is meant for a wall tablet or a kiosk browser that is always on.

![The screensaver: the house in the evening with a clock, the weather and when the washing is done](images/screensaver.webp)

## Over whichever page is open

Do you want the house to come up wherever you are, also over a page with only the quick card or with other cards? Choose it for each screen:

1. Open **Settings → Screensaver** in the 3D card, or **More → Settings** on the dashboard.
2. Under **The house over the page that is open**, choose after how many minutes: 1, 2, 5, 10 or 30. From the start it is **Never**.

A press, a key or a click closes it, and nothing below is pressed. You are back where you were, and the page is not loaded again. The time begins again when you touch the screen or change page.

It does not start while a dialog or a menu is open, something is not saved, somebody writes, a film plays or the page is edited, and not on the pages under Home Assistant's own **Settings** and **Developer tools**. A camera without sound does not stop it. When a dialog opens or an automation changes page, it closes so that you see it.

It comes instead of the [large text on the dashboard](DASHBOARD.md) on that screen, and never on a page that has a card with `modeKey: idle`. The choice is kept in the browser.

## A page of its own

This is for a tablet that always shows the same page.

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

![The screensaver when the garage door is open: it is marked in the house and said in words](images/screensaver-garage.webp)

![The screensaver when the front door is open: it is marked in the house and said in words](images/screensaver-door.webp)

**Flag day** and **flag pole** follow the country that is set in Home Assistant. The flag goes up at sunrise and down at sunset. It points where the wind blows and hangs or stands out by its strength, from a wind sensor of your own or else the weather.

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
- Each row, like **Weather and sky**, says how much of it is shown and opens with a tap.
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

These two features are for the normal card, without `modeKey: idle`. Find them under **Settings → Screensaver → The 3D card on a wall tablet**.

- **Idle and doorbell** (on from the start on tablets): after 2 minutes without input the card returns to the start view. Between 22:00 and 06:00 the screen is dark and the first tap only wakes it. When a doorbell with a camera rings, its picture is shown for 30 seconds.

![Somebody rings: the picture of the camera at the entrance lies over the house](images/doorbell.webp)

- **Rotate the house when idle** (off from the start): the house turns once every 8 minutes. It needs **Idle and doorbell**. It stands still at night, with reduced motion and when someone touches the screen. It is heavy for a weak tablet.

## Limits

- This is a mode of the card, not a system screensaver. Keep the browser open, and turn off sleep and screen lock on the device.
- Night times follow the clock of the device.
- A heavy 3D scene uses battery and makes a small tablet warm. If it struggles, turn off the sky and weather effects or use the quick card.
- If the screensaver cannot start, the card shows a message and tries again the next time it is idle.

## Let an automation show something

An automation can show a room, a message, the screensaver or a theme on a screen. It only shows: nothing in the home is controlled. It is off from the start, and a screen without a name never shows anything.

1. On the screen: open **Settings → Screensaver** in the 3D card, or **More → Settings** on the dashboard, and write a name under **Shown by automations**, for example `Kitchen tablet`. For a kiosk browser you can put the name in its start address instead: `?windowlit_screen=Kitchen%20tablet`.
2. In the automation: add the action **Windowlit: Show a message**, **Show a room**, **Start the screensaver** or **Show a theme**. Leave **Screen** empty for every screen that has a name.

```yaml
action: windowlit.show_message
data:
  title: Laundry room
  message: The washing is done
  screen: Kitchen tablet
```

![A message from an automation lies over the house until somebody closes it](images/screen-message.webp)

| Action | What happens |
|---|---|
| `windowlit.show_room` | The drawn room that belongs to the area is shown in the 3D view or on the dashboard. On a page without Windowlit the 3D view is opened. |
| `windowlit.show_message` | The message lies over the page until somebody closes it, and is read aloud by a screen reader. With `duration` (10 to 3600 seconds) it goes away by itself, but never before there is time to read it. |
| `windowlit.start_screensaver` | The house comes up until somebody touches the screen. |
| `windowlit.set_theme` | Another colour theme is shown: `graphite`, `focus`, `neon`, `birch`, `terracotta` or `sketch`, or `chosen` to go back. With `duration` (`"01:00:00"`) it goes back by itself, else it stays until another one comes, somebody chooses a theme on the screen or the page is loaded again. It goes before every other choice, also `look:` in a card, and is not saved. |

A room and the screensaver wait for nobody: they are left out while a drawing is not saved, a dialog is open, somebody writes or a film plays. A message interrupts nothing, so it always comes.

A room or a screen that does not exist stops the automation with an error that says which ones there are. A screen that is only switched off does not. An account that may only read cannot use the actions, but its screen can show what they send. Everyone who sees the screen can read the message.
