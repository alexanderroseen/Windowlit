# Connect a router to Windowlit

1. Set up your router integration in Home Assistant. Windowlit checks for TP-Link Deco, UniFi Network, TP-Link Omada, FRITZ!Box and OpenWrt data.
2. For UniFi, Omada, FRITZ!Box or OpenWrt, check that Home Assistant lists a connected client as a `device_tracker` at home. OpenWrt detection requires the entity registry platform `luci`, `ubus` or `openwrt`.
3. Open the network view in Windowlit and check the detected network and clients. If only manual placement appears, check the integration and tracker platform first. Client details depend on the attributes the integration supplies. Compatibility with individual router models is unknown.

Network positions use `sg_nat_pos`. The browser remembers the selected network separately as `sg_nat_val`. See [storage by data source](MQTT.md#4-storage-by-data-source).
