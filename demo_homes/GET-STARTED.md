# Get started in 10 minutes

1. Install the integration (HACS → Custom repository), restart Home Assistant.
2. Settings → Devices & services → Add integration → *Windowlit*.
3. Open **Windowlit** in the sidebar. To try simulated lights, add a separate dashboard card using the example below.
4. The card shows an example house (a made-up 2-room flat) at once – no error, no empty box.
   To see it come alive without any devices: use the YAML below (made-up lights and thermometers, changes stay in this browser).

   ```yaml
   type: custom:windowlit-card
   dataSource: demo
   demo:
     house: flat-2-rooms   # or flat-two-levels, villa-1-storey, show-home
   ```

   Remove `dataSource` and `demo` to leave the demo; your own drawn house is kept.
5. Draw your own house: **Design → Draw the house** in the card as an administrator. It replaces the example house. Step by step: [Draw your first room](../README.md#draw-your-first-room).

The demo houses are fictional: no real address, no real floor plan.
