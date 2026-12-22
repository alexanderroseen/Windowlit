# Using Windowlit with an MQTT broker (no Home Assistant on the screen)

Inside Home Assistant the card needs none of this. MQTT mode is for a screen that runs **without** Home Assistant (a kiosk, a wall tablet on its own): the card reads device state from Zigbee2MQTT topics and keeps its shared settings in retained MQTT messages. Set `dataSource: mqtt` in the card configuration.

## 1. A separate broker for the card (recommended)

Do not point screens at your main broker. Run a small second Mosquitto that only holds what the card may see, and bridge the allowed topics into it from the main one.

`/etc/mosquitto/conf.d/windowlit.conf`:

```
per_listener_settings false
allow_anonymous false
password_file /etc/mosquitto/windowlit.pw
acl_file /etc/mosquitto/windowlit.acl
persistence true
listener 1883 127.0.0.1        # bridge and local tools only; use your LAN address if the bridge runs elsewhere
listener 9001 <LAN-ADDRESS>    # the card connects here
protocol websockets
```

Create the accounts (the password prompt keeps them out of shell history):

```
mosquitto_passwd -c /etc/mosquitto/windowlit.pw bridge
mosquitto_passwd /etc/mosquitto/windowlit.pw windowlit-card
```

`/etc/mosquitto/windowlit.acl` (the card may read device state and write only its own storage topics; add `topic write <prefix>/+/set` lines for devices you want it to control, never for locks, sirens or alarms):

```
user bridge
topic readwrite #

user windowlit-card
topic read zigbee2mqtt/#
topic read homeassistant/#
topic readwrite sg-hus/#
```

Bridge from the main broker (outbound only, so nothing flows back):

```
connection windowlit
address <MAIN-BROKER>:1883
remote_username <BRIDGE-USER>
remote_password <BRIDGE-PASSWORD>
topic zigbee2mqtt/# out 0
topic homeassistant/# out 0
```

Rules that matter: anonymous access off; one account per purpose; the card account is read-only except `sg-hus/#`; keep the websocket listener on your LAN (use TLS and a VPN, never a port-forward). Anyone who can read the dashboard configuration can see credentials entered in YAML.

## 2. What the card stores in the broker

Shared settings are retained messages on `sg-hus/<house>/lagring/<key>`; `<key>` is a storage key such as `sg_nat_pos`. Each message is JSON `{ "varde": <value>, "ver": <counter>, "of": <screen>, "t": <ms> }`. An empty message means the key was deleted. (The topic words and field names are the wire format today; they will only change together with a read-both migration.)

## 3. Moving settings between Home Assistant and the broker

There is no supported tool for this yet. Export the settings with the `windowlit/exportera` WebSocket command (administrators only), and publish each key as a retained message in the format above, keeping existing broker keys unless you mean to replace them. Never copy password keys.

## 4. Storage by data source

| Mode | Where settings go | What you need |
| --- | --- | --- |
| Home Assistant with the Windowlit integration | The integration uses Home Assistant Store under `windowlit`. The card reads and writes keys through `windowlit/las` and `windowlit/skriv`. | No broker or manually created keys. Examples include `sg_lampor_pos` for lights and `sg_nat_pos` for [network positions](NETWORK.md). Access depends on the key and user. |
| `dataSource: mqtt` | A real broker stores retained messages under the house topic above. | Configure `mqtt.url` for WebSockets. The client subscribes to discovery and device topics. Shared edits require write access to storage topics. The client also publishes a readiness message to `sg-hus/<house>/redo/<id>`. A strictly read-only account cannot publish it. |
| `dataSource: demo` | Simulated devices use memory and browser storage with the `sg_demo_` prefix. | No broker. Clearing site data can remove changes. |

The broker example grants access to the entire `sg-hus/#` tree, including other houses. It does not isolate households. The minimum set of keys for a particular layout is unknown.

## Sidebar

In Windowlit options, choose Sidebar → MQTT and enter a secure WebSocket URL such as wss://broker.example.org/mqtt. Reload the panel. This connection disables device control. The address is visible to signed-in users. Never embed credentials. Use the broker ACL above. Choose Automatic to restore HA.
