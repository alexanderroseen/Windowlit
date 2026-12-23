# Connect a router to Windowlit

1. Set up your router integration in Home Assistant. Windowlit checks for TP-Link Deco, UniFi Network, TP-Link Omada, FRITZ!Box, OpenWrt and ASUSWRT data.
2. For UniFi, Omada, FRITZ!Box or OpenWrt, check that Home Assistant lists a connected client as a `device_tracker` at home. OpenWrt detection requires the entity registry platform `luci`, `ubus` or `openwrt`.
3. Open the network view in Windowlit and check the detected network and clients. If only manual placement appears, check the integration and tracker platform first. Client details depend on the attributes the integration supplies. Compatibility with individual router models is unknown.

ASUSWRT: Home Assistant's tracker has the client's name, IP and MAC address only. Windowlit shows who is connected, but not which access point (AiMesh node), band or signal. The trackers are off by default: turn them on under the router's entities.

Client names come from the name you gave the device in Home Assistant, then the router, then another integration that knows the same address.

## Z-Wave, Matter and Thread

Buttons for these appear in the network view, for administrators, when Home Assistant has such devices.

- **Z-Wave** needs the Z-Wave integration (Z-Wave JS). The map shows the last route that worked for each device. Windowlit never reads the neighbour list, because that turns the radio off for a moment.
- **Matter and Thread** needs Home Assistant 2026.9 or later and a Matter server with network topology. It shows Matter devices on Thread and Wi-Fi, and border routers. Thread devices that are not Matter devices appear as unknown, if at all.

Give the devices an area to place them in the right room, or choose Move nodes. Both maps are snapshots: choose Read the network again for a new one.

Network positions use `sg_nat_pos`. The browser remembers the selected network separately as `sg_nat_val`. See [storage by data source](MQTT.md#3-where-settings-are-stored).
