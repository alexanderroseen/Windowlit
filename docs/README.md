# Explore your home with Windowlit

Start with a demo home. Open Windowlit from the Home Assistant sidebar and check that you can see the floor layout. Use a furnished example to learn how furniture, walls and lighting look from different angles. See [Demo homes](../DEMO.md) and [Sidebar](../SIDEBAR.md).

## Choose a view

| What you want to do | View | What to check |
|---|---|---|
| Recognize rooms and furniture | 3D card | Rotate the home and zoom in. Check that the selected floor is visible. |
| Check the whole floor on a phone | Quick card, plan | Look for the overhead image and compass. A plan needs matching plan assets. |
| See the interior from the side | Quick card, cutaway | Compare the room boundaries with your drawing. |
| Check the home from across a room | [Screensaver](../SCREENSAVER.md) | Choose a readable layout for your wall display and test waking it. |

Add a manual dashboard card with `type: custom:windowlit-card` for 3D or `type: custom:windowlit-quick-card` for a quick view. Follow [Drawing a home](../HOWTO-DRAWING.md) to replace the example. Keep a working copy of the demo until your own rooms appear.

## Connect rooms to devices

Follow [Draw your first room](../README.md#draw-your-first-room). Assign each light or sensor to an area in Home Assistant and select that same area under **Area in HA** in the drawing. Select **Show my drawing in 3D (on all screens)** and save. Check the sensor value and unit against the entity details. Try one light first. Select it, change its brightness if supported and check that the physical light responds. If the displayed state is stale, check the entity in Home Assistant before changing your layout.

For outdoor devices, follow [Plant map](../PLANTS.md). Check each plant against its position and confirm that the moisture reading belongs to the right sensor.

## Find a Zigbee device

Add a manual card with `type: custom:windowlit-zigbee-map`. The card groups ZHA and Zigbee2MQTT devices by area. Select a numbered button to read the link quality. Unknown means the card found no usable matching sensor. Check for an entity ending in `_lqi` or `_linkquality` on that device.

For a floor overlay, place a non-sensitive image in `windowlit/data/bild/` under your configuration directory. The image endpoint does not require authentication. Use percentages measured from the left and top edges. Replace the sample key with the device ID from Home Assistant.

```yaml
type: custom:windowlit-zigbee-map
image: floor.png
positions:
  example_device_id: [35, 60]
```

The list works without an image. Positions are configured manually. Numbers follow the sorted room and device names.

## Screenshot placeholders

Use the same furnished demo in every shot. Hide account names, addresses, camera feeds and device identifiers. Capture PNG files in the sizes below.

| File in docs/images | Size | Framing and alternative text |
|---|---|---|
| furnished.png | 1600 × 900 | Furnished living room and kitchen in daylight |
| sensor.png | 900 × 900 | Room temperature with unit and room name |
| light.png | 900 × 900 | Selected lamp with its brightness control |
| idle.png | 1280 × 800 | Wall display showing the night screensaver |
| plan.png | 750 × 1624 | Overhead floor plan with compass and device markers |
| cutaway.png | 750 × 1624 | Same rooms in cutaway view |
| model.png | 1600 × 900 | Rotated 3D home with one floor visible |
| sidebar.png | 1440 × 900 | Windowlit selected in the sidebar with the demo loaded |
| plants.png | 1280 × 800 | Garden map with a selected moisture sensor |
| zigbee.png | 1280 × 800 | Numbered floor plan and selected device link quality |
