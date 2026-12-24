// Map coordinates must already use the house frame (metres, x east and z south).
function surface(points) {
  if (!Array.isArray(points) || points.length < 3 || points.length > 2000 ||
      !points.every(p => Array.isArray(p) && p.length === 2 &&
        p.every(n => Number.isFinite(n) && Math.abs(n) <= 10000))) return 0;
  let sum = 0, prev = points.at(-1);
  for (const p of points) {
    sum += prev[0] * p[1] - p[0] * prev[1];
    prev = p;
  }
  return Math.abs(sum) / 2;
}

export function mowerMap(hass, selected) {
  const states = hass?.states || {};
  for (const id of selected ? [selected] : Object.keys(states)) {
    if (!id.startsWith("lawn_mower.")) continue;
    const a = states[id]?.attributes;
    const zones = a?.mowing_zones ?? a?.zones;
    if (!Array.isArray(zones) || !zones.length || zones.length > 64) continue;
    const areas = zones.map(surface);
    if (areas.every(n => n > 0)) return {
      zones, obstacle: [], surface_m2: areas.reduce((a,b) => a+b), source: id, live: true
    };
  }
  return null;
}

// the same question for a mower that keeps its map as GeoJSON on another entity of its device: is there one to draw?
export function hasMowerMap(hass, selected) {
  if (mowerMap(hass, selected)) return true;
  const S = hass?.states || {}, E = hass?.entities || {};
  return (selected ? [selected] : Object.keys(S)).some(id => {
    const dev = id.startsWith("lawn_mower.") && S[id] && E[id]?.device_id;
    return !!dev && Object.keys(E).some(e => E[e].device_id === dev && S[e]?.attributes?.geojson?.features?.some?.(f => f?.properties?.type === "zone"));
  });
}

export function vacuumMap(state, camera) {
  const a = state?.attributes;
  if (!a?.rooms || !(a.vacuum_position || a.charger_position)) return camera;
  return {...state, attributes: {...camera?.attributes, ...a}};
}
