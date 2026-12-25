# Connect a router to Windowlit

1. Set up your router integration in Home Assistant. Windowlit checks for TP-Link Deco, UniFi Network, TP-Link Omada, FRITZ!Box, OpenWrt and ASUSWRT data.
2. Turn on the router's device trackers in Home Assistant: open the integration, then its entities. Home Assistant keeps those of the clients off until you do. OpenWrt needs the integration OpenWrt (luci) or OpenWrt (ubus), set up under Devices & services.
3. Open the network view in Windowlit and check the detected network and clients. If only manual placement appears, check the integration and its trackers first.

## What each router tells

This is read in Home Assistant's source code (25 December 2026). It has not been tried with a real UniFi, Omada, FRITZ!Box or OpenWrt router. Older or newer versions of Home Assistant may differ.

| Router | Access point of a client | Band | Signal | Clients on cable |
|---|---|---|---|---|
| UniFi Network | yes | yes | no | left out |
| FRITZ!Box | yes, when the box gives its mesh overview | no | no | left out, when the box gives its mesh overview |
| TP-Link Omada | no | no | no | have no tracker |
| OpenWrt (luci, ubus) | no | no | no | cannot be told apart |
| ASUSWRT | no | no | no | cannot be told apart |

When the access point is not told, Windowlit shows all clients at the router and says why.

ASUSWRT: Home Assistant's tracker has the client's name, IP and MAC address only. Windowlit shows who is connected, but not which access point (AiMesh node), band or signal. The trackers are off by default: turn them on under the router's entities.

Client names come from the name you gave the device in Home Assistant, then the router, then another integration that knows the same address.

## Z-Wave, Matter and Thread

Buttons for these appear in the network view, for administrators, when Home Assistant has such devices.

- **Z-Wave** needs the Z-Wave integration (Z-Wave JS). The map shows the last route that worked for each device. Windowlit never reads the neighbour list, because that turns the radio off for a moment.
- **Matter and Thread** needs Home Assistant 2026.9 or later and a Matter server with network topology. It shows Matter devices on Thread and Wi-Fi, and border routers. Thread devices that are not Matter devices appear as unknown, if at all.

Give the devices an area to place them in the right room, or choose Move nodes. Both maps are snapshots: choose Read the network again for a new one.

Network positions use `sg_nat_pos`. The browser remembers the selected network separately as `sg_nat_val`. See [storage by data source](MQTT.md#3-where-settings-are-stored).
