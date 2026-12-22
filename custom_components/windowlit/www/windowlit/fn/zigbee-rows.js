export function registryProblem(home) {
  if (home?.connected === false || home?.connection?.connected === false)
    return "Connection lost. Reconnect to Home Assistant to refresh the device list.";
  if (!home?.devices || typeof home.devices !== "object" || Array.isArray(home.devices))
    return "Waiting for the device registry. Reload the dashboard if this continues.";
  return "";
}

export function deviceRows(home) {
  const rows = [];
  if (registryProblem(home)) return rows;
  const quality = new Map();
  for (const entity of Object.values(home.entities || {})) {
    if (!entity?.device_id || !/_(linkquality|lqi)$/.test(entity.entity_id)) continue;
    const value = home.states?.[entity.entity_id]?.state;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value)))
      quality.set(entity.device_id, value);
  }
  for (const device of Object.values(home.devices)) {
    if (!device?.id || device.disabled_by || !Array.isArray(device.identifiers)) continue;
    const matches = device.identifiers.some(pair => Array.isArray(pair) &&
      (pair[0] === "zha" || (pair[0] === "mqtt" && String(pair[1]).startsWith("zigbee2mqtt_"))));
    if (!matches) continue;
    rows.push([String(home.areas?.[device.area_id]?.name || "Unassigned"),
      String(device.name_by_user || device.name || device.id), device.id, quality.get(device.id) ?? "unknown"]);
  }
  return rows.sort(([a,b],[c,d]) => a.localeCompare(c) || b.localeCompare(d));
}

export function emptyMessage(home) {
  return registryProblem(home) || (home.user?.is_admin
    ? "No Zigbee devices found. Check your ZHA or Zigbee2MQTT devices in Home Assistant."
    : "No Zigbee devices are visible. Ask an administrator to check your access.");
}
