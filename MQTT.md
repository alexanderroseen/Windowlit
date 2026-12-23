# Using Windowlit with an MQTT broker

**Most homes do not need this.** Inside Home Assistant the card reads your devices directly. Use MQTT mode only for a screen that should read its devices from Zigbee2MQTT topics instead of from Home Assistant.

In this mode the card reads devices from MQTT discovery and Zigbee2MQTT topics, and keeps its shared settings as retained MQTT messages. History, cameras, scenes and scripts are not available.

The package has no ready page for a screen without Home Assistant. The simplest ways to use MQTT mode are the sidebar page and a dashboard card. To run it elsewhere you must build and host your own page that loads the card.

## 1. Set up a separate broker (recommended)

Do not connect screens to your main broker. Run a small second Mosquitto that holds only what the card may see, and let the main broker copy the allowed topics to it.

On the **second** broker, `/etc/mosquitto/conf.d/windowlit.conf`:

```
per_listener_settings false
allow_anonymous false
password_file /etc/mosquitto/windowlit.pw
acl_file /etc/mosquitto/windowlit.acl
persistence true

# The main broker connects here
listener 1883 <SECOND-BROKER>

# The card connects here
listener 9001 <SECOND-BROKER>
protocol websockets
```

`<SECOND-BROKER>` is the LAN address of the second broker. If both brokers run on the same machine, use `127.0.0.1` and a free port instead of 1883 for the first listener.

Create the two accounts. You are asked for the passwords:

```
mosquitto_passwd -c /etc/mosquitto/windowlit.pw bridge
mosquitto_passwd /etc/mosquitto/windowlit.pw windowlit-card
```

`/etc/mosquitto/windowlit.acl`. The card may read devices and write only its own settings:

```
user bridge
topic readwrite #

user windowlit-card
topic read zigbee2mqtt/#
topic read homeassistant/#
topic readwrite sg-hus/#
```

On the **main** broker, add a bridge that sends to the second one. `out` means from the main broker to the second broker, so nothing comes back:

```
connection windowlit
address <SECOND-BROKER>:1883
remote_username bridge
remote_password <BRIDGE-PASSWORD>
topic zigbee2mqtt/# out 0
topic homeassistant/# out 0
```

Restart both brokers.

Keep these rules:

- No anonymous access, and one account for each purpose.
- Keep the WebSocket listener on your LAN. Use TLS, and a VPN from outside. Never forward the port.
- The account above can read and write all of `sg-hus/#`, also for other houses on the same broker. It does not separate households.

## 2. Connect the card

```yaml
type: custom:windowlit-card
dataSource: mqtt
mqtt:
  url: wss://broker.example.org/mqtt
  user: windowlit-card
  password: CHANGE_ME
```

| Key | Default | Meaning |
|---|---|---|
| `url` | none | WebSocket address. Starts with `ws://` or `wss://`. |
| `user`, `password` | none | The account on the second broker. Anyone who can see the dashboard configuration can read them. |
| `house` | `house` | Name of the house in the storage topics |
| `base` | `zigbee2mqtt` | Zigbee2MQTT base topic |
| `discovery` | `homeassistant` | MQTT discovery prefix |
| `styr` | allowed | Set to `false` to remove the control switch |

If Home Assistant is opened with `https://`, the browser blocks `ws://`. Use `wss://`: put TLS on the listener or a proxy in front of it.

The row at the top of the card shows the connection. To place devices in rooms, an administrator opens **Plan → File and export** and chooses **Rooms for the devices…**.

### In the sidebar

Go to **Settings → Devices & services → Windowlit → Configure**. In the step **Sidebar**, set **Home or data source** to **MQTT** and enter a `wss://` address in **MQTT WebSocket**. Reload the page. This connection is view only.

The address is visible to all signed-in users, and an address with a user name or password is refused. The sidebar therefore works only with a broker address that needs no sign-in, for example behind your own proxy. With the broker in section 1, use a dashboard card. Choose **Automatic** to go back to Home Assistant.

### Control lights from the screen

A new screen is view only. Choose **Control from here** in the row at the top and confirm. The choice applies to that browser. Both brokers must also allow it. For each device:

- In the ACL on the second broker, under `user windowlit-card`: `topic write zigbee2mqtt/<name>/set`
- In the bridge on the main broker: `topic zigbee2mqtt/<name>/set in 0`

Never do this for locks, sirens or alarms.

## 3. Where settings are stored

| Mode | Where settings go |
| --- | --- |
| Home Assistant | In Home Assistant's own storage, under `windowlit`. You need no broker. Examples of keys: `sg_lampor_pos` for lights and `sg_nat_pos` for [network positions](NETWORK.md). |
| `dataSource: mqtt` | Retained messages on `sg-hus/<house>/storage/<key>`. The card also sends a short start message to `sg-hus/<house>/ready/<id>`, so its account needs write access to `sg-hus/#`. |
| `dataSource: demo` | In the browser, with keys that start with `sg_demo_` or `sg_demohus_`. |

Each MQTT message is JSON: `{ "value": <value>, "ver": <counter>, "of": <screen>, "t": <time in ms> }`. An empty message means that the key was deleted.

Earlier versions used the topic `sg-hus/<house>/lagring/<key>` and the field `varde`. The card still reads them, so nothing you have saved is lost. If a key exists on both topics, the message with the highest `ver` is used. New changes are only saved on `storage`, and a screen with an earlier version does not see them. Update and reload all screens that use the same broker.

## 4. Move settings to the broker

There is no ready tool for this. An administrator can read all keys with the WebSocket command `windowlit/export` and publish each key as a retained message in the format above. Keys that already exist on the broker are replaced. Never copy keys that hold passwords.
