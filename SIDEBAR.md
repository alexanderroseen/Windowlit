# Sidebar panel

After setup, Windowlit adds an entry called **Windowlit** to the Home Assistant sidebar. It opens the full 3D model of your home on its own page, so you can use Windowlit without building a dashboard first.

## Turn it on

There is nothing to configure. The entry appears when the integration is added under **Settings → Devices & services → Add integration → Windowlit**. If it does not show up, reload the browser page; after an update restart Home Assistant first.

## What it is

The panel is a thin wrapper around the same `custom:windowlit-card` used on dashboards, with `quality: auto`. It has the same settings, editor, 3D and 2D views and language as the card. Choices you save in the card (for example the house drawing) are shared with the dashboard cards.

It is equivalent to this card, filling the whole page:

```yaml
type: custom:windowlit-card
quality: auto
```

## Details

- Icon `mdi:home-city-outline`, title "Windowlit", URL path `/windowlit`.
- Visible to all users (not admin only). Only administrators can edit the house or change shared settings.
- While the card script loads you see "Loading Windowlit…". If loading fails there is a **Reload page** button.
- Until you draw your own home it shows a fictional flat; your Home Assistant lights are kept out of that example. Choose **Plan → Draw the house** as an administrator.

## Limits

- The panel always uses the default card settings. To change card options such as `modeKey`, use a dashboard card with your own YAML.
- To hide the entry for a user, use Home Assistant's own sidebar settings (edit sidebar, hide item).
- The panel is registered once when Home Assistant starts; it is removed only by removing the integration and restarting.
