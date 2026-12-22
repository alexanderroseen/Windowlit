# Try Windowlit with demo data

Add a separate card to a test dashboard. Copy the YAML below, based on the `home` view in the [dashboard template](dashboards/windowlit.yaml). Change only the settings listed for each 3D example. Demo mode uses browser storage.

```yaml
type: custom:windowlit-card
quality: auto
aspect: "16/10"
dataSource: demo
demo:
  house: flat-2-rooms
```

The file column identifies the source plans in [demo_homes/](demo_homes/). Use the house ID without a file extension in YAML. **Demo mode applies only to the 3D card configured above.** Skip the Quick and Adjust views when practising with simulated devices.

| Feature | Demo source file | What to do | Expected result |
|---|---|---|---|
| Sensor and light | `flat-2-rooms.json` | Use the example above. Open the living room and kitchen and tap the ceiling light. | With fresh demo data the temperature is 21.5 °C and tapping the lit ceiling light turns it off. |
| 3D | `flat-two-levels.json` | Change the line under `demo` to `house: flat-two-levels` and rotate the model. | You see a split-level flat with stairs. |
| Quick card | No demo file | The `quick` view uses `type: custom:windowlit-quick-card` with `title`, `view3d` and `actions`. | Actions target real entities. Use the 3D example above for simulated lights. |
| Adjust light | No demo file | The `adjust` view uses `type: custom:windowlit-adjust-card` without other options. | This view adjusts real light groups. To target one real light, [configure the adjustment card](README.md#adjust-a-light). |
| Sidebar panel | `flat-2-rooms.json` | Open **Windowlit** in the sidebar on a fresh installation with no model or drawing of your own. No YAML is needed. | The example flat appears without your own lights. |
| Idle mode and screensaver | `villa-1-storey.json` | Set `house: villa-1-storey` under `demo` and add `modeKey: idle` at the same level as `type`, as in the `idle` view. Leave the editor. | The villa fills the screen with a clock and a tap reveals the controls. |
| Plant list and map | `villa-1-storey.json` for 3D, separate demo garden for the map | Choose `house: villa-1-storey`, open **Layers → Plants** and add a separate `type: custom:windowlit-plant-map` card as in the `plants` view, without plant data of your own. | You can select a plant in the villa garden and find it among the 16 demo plants on the map. |
| Draw your own home | No preset drawing exercise | As an administrator on a separate test installation, use the `home` view without `dataSource` or `demo`, choose **Plan → Draw the house**, draw and name a room and save. | Your saved drawing replaces the example home after a reload. |

The drawing is saved outside demo mode. Leave real lights unlinked for this exercise. See also [Plants](PLANTS.md) and [Screensaver](SCREENSAVER.md).
