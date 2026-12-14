# Kom igång på 10 minuter / Get started in 10 minutes

**Svenska**
1. Installera integrationen (HACS → Anpassat repo) och starta om Home Assistant.
2. Inställningar → Enheter och tjänster → Lägg till integration → *Windowlit*.
3. Lägg till kortet `custom:windowlit-card` i en dashboard.
4. Kortet visar direkt ett exempelhus (påhittad tvåa) – inget fel, ingen tom ruta.
   Vill du se det levande utan egna enheter: lägg `datakalla: demo` och `demo: { hus: lagenhet-2rok }` i kortets YAML (påhittade lampor och termometrar, inget sparas i HA).
5. Rita ditt eget hus: **Planera → Rita huset** i kortet. Det ersätter exempelhuset.

**English**
1. Install the integration (HACS → Custom repository), restart Home Assistant.
2. Settings → Devices & services → Add integration → *Windowlit*.
3. Add the card `custom:windowlit-card` to a dashboard.
4. The card shows an example house (a made-up 2-room flat) at once – no error, no empty box.
   To see it come alive without any devices: add `datakalla: demo` and `demo: { hus: lagenhet-2rok }` to the card YAML (made-up lights and thermometers, nothing is stored in HA).
5. Draw your own house: **Plan → Draw the house** in the card (the card follows your Home Assistant language; the YAML keys such as `datakalla` and `demohus` stay as written). It replaces the example house.

Demohusen är påhittade; ingen riktig adress, ingen riktig planlösning. / The demo houses are fictional.
