# Home Assistant package templates

Optional building blocks used by the Windowlit card. Copy what you need to `/config/packages/`
(with `homeassistant: packages: !include_dir_named packages` in `configuration.yaml`),
replace every `CHANGE_ME`, check the configuration, restart.

| File | What it gives the card | Link it as |
|---|---|---|
| `packages/bus.yaml` | Next buses (sensor with an `upcoming` attribute) | `bus` / `bus_against` |
| `packages/vacuum_position.yaml` | Robot position log for clean-up replay | model data |
| `packages/snow.yaml` | Snow on the ground from a camera | `snow` (an `input_boolean`) |
| `packages/garden_weather.yaml` | Rain, frost and a garden status for the plant map | plant map card |
| `packages/model_build.yaml` | Button that calls your own model build server | - |

The links are set under Settings > Devices & services > Windowlit > Configure.
These templates contain no personal data; the endpoints, IDs and entities are placeholders.
They are examples written against specific providers (marked in each file) and are not tested against yours.
