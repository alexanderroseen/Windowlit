# Settings of the integration

You do not need this page to get started. It is for changing what Windowlit found by itself.

## Options

**Settings → Devices & services → Windowlit → Configure** has three steps. All of them are optional.

1. **Settings:** language and house model. English and Swedish are included. In Hebrew, Arabic, Persian and Urdu the words of Windowlit are English and its cards go from left to right, also when Home Assistant turns its page. The names of your rooms and lamps read as they should. Your own language file, `windowlit/data/lang/<code>.json` in the configuration folder (English text as the key, your text as the value), adds a language or replaces an included one. The language of the card follows Home Assistant; change it for one screen under **Settings → Appearance → Language**.
2. **Sidebar:** what the sidebar page shows. See [SIDEBAR.md](../SIDEBAR.md).
3. **Entities:** choose the weather, lock, car, garage door, vacuum, mower and so on. Leave a field empty to let Windowlit find the device. Settings in a card take priority.

## Use your own 3D model

This is optional and only for people who already have a Windowlit model file. Put it in your `www` folder and point the card at it:

```yaml
type: custom:windowlit-card
model: /local/my-home/hus.json
```

You can also enter the address once for all cards: **Settings → Devices & services → Windowlit → Configure → House model (address)**. Without an address, Windowlit uses `house.json` in `/config/windowlit/data`. If there is no such file, it shows the example flat. A drawing with **Show my drawing in 3D** ticked is shown instead of the model.

## Robot maps

Choose a vacuum or mower under **Entities** in the integration options.

- **Vacuum:** the vacuum or its map camera must have the attributes `rooms` (`name`, `x0`, `y0`, `x1`, `y1`) and `vacuum_position` or `charger_position` (`x`, `y` in millimetres). Give at least two rooms in your drawing the same names as in the vacuum map.
- **Mower:** the mower must have the attribute `mowing_zones` or `zones`: a list of polygons in house coordinates, in metres east and south. Example: `[[[0,0],[4,0],[4,3],[0,3]]]`.
- **Where the mower is:** read from the latitude and longitude it reports, and fitted at its charging station in the model. A mower whose tracker has `local_x` and `local_y` (metres from the station) is placed by those instead, once Windowlit has compared its track of the last three hours with the lawn map. This needs a lawn map and the station in the model.

The map follows the entity. Nothing is sent to the robot. Devices without these attributes need a template or your own map files.
