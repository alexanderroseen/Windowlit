export function registryProblem(home) {
  if (home?.connected === false || home?.connection?.connected === false)
    return "Connection lost. Reconnect to Home Assistant to refresh the device list.";
  if (!home?.devices || typeof home.devices !== "object" || Array.isArray(home.devices))
    return "Waiting for the device registry. Reload the dashboard if this continues.";
  return "";
}

// The lists of the home are gone through only when one of them is another one. For every other change only the link qualities are read.
let kept = null;
function read(home) {
  const links = [], devices = [];
  for (const entity of Object.values(home.entities || {}))
    if (entity?.device_id && /_(linkquality|lqi)$/.test(entity.entity_id)) links.push([entity.entity_id, entity.device_id]);
  for (const device of Object.values(home.devices)) {
    if (!device?.id || device.disabled_by || !Array.isArray(device.identifiers)) continue;
    const matches = device.identifiers.some(pair => Array.isArray(pair) &&
      (pair[0] === "zha" || (pair[0] === "mqtt" && String(pair[1]).startsWith("zigbee2mqtt_"))));
    if (matches) devices.push([String(home.areas?.[device.area_id]?.name || "Unassigned"),
      String(device.name_by_user || device.name || device.id), device.id]);
  }
  const ours = new Set(devices.map(row => row[2]));
  return { entities: home.entities, devices: home.devices, areas: home.areas, links: links.filter(link => ours.has(link[1])),
    list: devices.sort(([a,b],[c,d]) => a.localeCompare(c) || b.localeCompare(d)), rows: null };
}

/** The same array as last time when nothing in it has changed. */
export function deviceRows(home) {
  if (registryProblem(home)) return [];
  if (!kept || kept.entities !== home.entities || kept.devices !== home.devices || kept.areas !== home.areas) kept = read(home);
  const values = kept.links.map(([entity]) => home.states?.[entity]?.state);
  if (kept.rows && values.every((value, i) => value === kept.values[i])) return kept.rows;
  const quality = new Map();
  values.forEach((value, i) => {
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) quality.set(kept.links[i][1], value);
  });
  kept.values = values;
  return (kept.rows = kept.list.map(row => [...row, quality.get(row[2]) ?? "unknown"]));
}

export function emptyMessage(home) {
  return registryProblem(home) || (home.user?.is_admin
    ? "No Zigbee devices found. Check your ZHA or Zigbee2MQTT devices in Home Assistant."
    : "No Zigbee devices are visible. Ask an administrator to check your access.");
}
