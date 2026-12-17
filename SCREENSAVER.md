# Screensaver

The screensaver turns a Windowlit card into a calm wall display: the house is shown full screen, without buttons, with a clock and one line of status. It is meant for a wall tablet or a kiosk browser that is left on.

## Turn it on

Add `modeKey: idle` to a card in YAML:

```yaml
type: custom:windowlit-card
modeKey: idle
```

The card covers the whole browser window. Any tap, scroll or key press wakes it and shows the normal controls. The card falls asleep again after 2 minutes without input, unless there are unsaved changes (nothing is discarded or saved automatically). While the card editor is open (`?edit=1` in the address) the screensaver stays off.

You can also choose **Display → Screensaver** in the card editor, and preview the result with **Settings → Screensaver → Show the screensaver now** (tap the picture to return).

## What it shows

The house is drawn as a picture and the camera sways slowly around the start view. To limit burn-in the clock moves between the top corners every 15 minutes and the bottom row shifts a few pixels. With reduced motion the camera jumps every 10 minutes instead of moving.

Each part can be turned on or off. Defaults are in the second column of the list; most parts only show something when the entity behind them has data.

| Part | Shows |
|---|---|
| Weather, wind | Temperature and conditions in the corner opposite the clock |
| Sky, sun, moon, northern lights, frost, snow and rain | Sky and weather effects around the house |
| Alarms | Smoke, gas, water and burglary come first, in their own band |
| Open and unlocked | The same list as the Check view; hide an item there and it is hidden here |
| Bus, bins, post, to-do, electricity price | The most relevant item on the right of the status row |
| Robots, laundry and dishes done, since you left, guests | Short messages when something happened |
| Lit windows, night dimming | Rooms with lights on glow; the screen is darker 22:00–06:00 |
| Camera alerts | Person, vehicle or animal at a camera for one minute after a new detection. No picture is shown |

The full list is in the card settings under **Settings → Screensaver**. Anything with no data is simply left out.

## Choose what is shown

Administrators change the choices in **Settings → Screensaver**. They are saved directly and apply to all wall tablets in the home. Sources (for example which sensor gives the bus time) are picked automatically; choose one yourself under **Where the data comes from** if the wrong one is used.

The same choices can be set in YAML with `idle_` keys, one per part, for example:

```yaml
type: custom:windowlit-card
modeKey: idle
idle_windowPane: true
idle_weather: false
```

Keys set in YAML are locked in the settings panel.

## Optional extras

- **Rotate the house when idle** (a separate function, off by default): the house turns once every 8 minutes. It stands still at night, with reduced motion and whenever someone touches the screen. Heavy on a weak tablet.
- **Idle and doorbell** (a separate function for wall tablets): returns to the start view after 2 minutes, dims the screen 22:00–06:00 so the first tap only wakes it, and shows a doorbell camera for 30 seconds when the bell rings.

See [FEATURES.md](FEATURES.md) for the cost of each function.

## Limits

- It is a mode of the card, not a system screensaver: the browser tab must stay open and the device must not sleep. Turn off the operating system's own screen lock for a kiosk.
- A heavy 3D scene costs battery and heat on a small tablet; use the quick card or turn off the sky and weather effects if the tablet struggles.
- Night dimming uses the clock of the device (22:00–06:00).
- If the screensaver cannot start the card shows a message and tries again after the next period of inactivity.
