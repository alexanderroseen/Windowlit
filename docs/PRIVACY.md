# Privacy, files and removing Windowlit

Windowlit runs in your own Home Assistant. It has no account and no server of its own, and it sends no statistics. What is fetched from outside is listed here, with who is asked and what they are told.

## What is sent, and what to think of

- The 3D view needs browser graphics support. If it feels slow, try **Plan** or the quick card.
- Only administrators can change the drawing, objects and shared settings.
- **Map** over the house shows the area around it. An administrator is asked first, then Home Assistant fetches the map once from OpenFreeMap and a satellite picture once from EOX, and keeps them. The server of the satellite picture can infer the neighbourhood from a tile about 3 to 10 km wide at most latitudes, and the map server from one of about 1 to 2 km, if the streets and houses near the home are fetched. A map you already have is kept as it is until an administrator says yes to them. The screens never ask it themselves. In the Netherlands and France an administrator is also asked about aerial photos of the streets near the home: they come once from PDOK (Beeldmateriaal.nl) or from IGN (Géoplateforme), whose server can infer the neighbourhood from a tile of about 1 to 2 km. In Sweden they come from Lantmäteriet with your own login, which you enter under **Settings > Devices & services > Windowlit > Configure**. The login is tried at a place in Uppsala before it is saved, and Lantmäteriet can connect the neighbourhood with your account.
- **Rain radar** and lightning on the map are fetched by Home Assistant after the same yes, and only while somebody looks. SMHI, EUMETNET OPERA, NOAA and DMI are asked for a whole country or continent and not told where the home is. MET Norway is told it to about a kilometre, in the Nordic countries only. RainViewer is asked only if an administrator chooses it.
- **Fetch the neighbourhood** and **Start from the map** in the drawing tool are optional. They send a rounded map area around your Home Assistant location to an external OpenStreetMap service. Nothing is sent until an administrator confirms.
- **Read a picture** in the drawing tool is optional, and only there when your Home Assistant has an AI Task that reads pictures. After a yes, the picture of your floor plan and the names of your areas go to the AI you chose in Home Assistant.
- **Ask the AI** in the drawing tool is optional too, and only there for an administrator with an AI Task. What you write and the drawing with the names of its rooms go to the AI you chose. No lights, locks, sensors or addresses.
- Everything in `www` can be read without signing in. Keep personal files in `/config/windowlit/data` instead.
- Files in that folder have a secret address that every signed-in user can get. Anyone with the address can read the files without signing in, so keep it out of logs and screenshots. To change the address, delete `/config/windowlit/.data_key` and restart Home Assistant.
- MQTT passwords in dashboard YAML can be read by anyone who can see that dashboard. Use a separate account with few rights. See [MQTT.md](../MQTT.md).
- Behind a proxy with a Content-Security-Policy, allow the Home Assistant WebSocket and your model and image addresses. Check that inline styles still work before you tighten `style-src`. Windowlit does not set this policy.

## Remove Windowlit

Removing Windowlit never deletes your home. Your drawing, 3D models, pictures and settings stay in Home Assistant, and your home is back as it was if you add Windowlit again.

1. Remove the Windowlit cards from your dashboards. A card that is left shows "Custom element doesn't exist".
2. Go to **Settings → Devices & services → Windowlit**, open the three-dot menu and choose **Delete**. The sidebar entry disappears at once. Pages that are already open keep the card until you reload them, but nothing more can be saved.
3. In the Marketplace, open Windowlit, choose **Uninstall** in the three-dot menu (**Remove** in HACS) and restart Home Assistant. The restart closes the addresses that Windowlit used.

To switch Windowlit off for a while, choose **Disable** in step 2 instead.

This is left in your Home Assistant configuration folder:

| Where | What |
|---|---|
| `/config/.storage/windowlit` | The drawing, furniture, object links and choices for all screens |
| `/config/.storage/windowlit.changes` | The latest changes, with **Save only what changed**. It belongs together with `windowlit` |
| `/config/.storage/windowlit.before_changes` | Your home as it was when that setting was first used |
| `/config/.storage/windowlit.lights_rest` | The lamps outside that are off for a while and come back by themselves. Empty most of the time |
| `/config/.storage/windowlit.area_map` | The map of the area, if you have fetched it. It can be fetched again |
| `/config/windowlit/area_photo` and `/config/.storage/windowlit.area_photo` | The satellite picture under that map, 2 to 4 MB, and 10 to 20 MB more with aerial photos. It can be fetched again |
| `/config/.windowlit-lantmateriet.json` | Your login to Lantmäteriet, unencrypted, if you have entered one for aerial photos or ground heights in Sweden. Clear the username in the settings to take it away |
| `/config/.storage/windowlit.settings` | The settings from Devices & services |
| `/config/windowlit/data` | Your own house files and pictures |
| `/config/windowlit/files` | Uploaded 3D models |
| `/config/windowlit/.data_key` | The private address of your files |

Each browser also remembers a few choices of its own until you clear its site data.

To delete your home for good, make a backup, follow the steps above, restart Home Assistant and then delete the files and the folder in the table. This cannot be undone without the backup. To keep your home but start with fresh settings, delete only `windowlit.settings`.
