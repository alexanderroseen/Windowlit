# Get started in 10 minutes

1. Install the integration (HACS → Custom repository), restart Home Assistant.
2. Settings → Devices & services → Add integration → *Windowlit*.
3. Open **Windowlit** in the sidebar. To try simulated lights, add a separate dashboard card using the example below.
4. The card shows an example house (a made-up 2-room flat) at once – no error, no empty box.
   To see it come alive without any devices: use the YAML below (made-up lights and thermometers, nothing is stored in HA).

   ```yaml
   type: custom:windowlit-card
   dataSource: demo
   demo:
     house: flat-2-rooms   # or flat-two-levels, villa-1-storey
   ```

   Remove `dataSource` and `demo` to leave the demo; your own drawn house is kept.
5. Draw your own house: **Plan → Draw the house** in the card (the card follows your Home Assistant language; the YAML keys such as `dataSource` stay as written). It replaces the example house.

Demohusen är påhittade; ingen riktig adress, ingen riktig planlösning. / The demo houses are fictional.
