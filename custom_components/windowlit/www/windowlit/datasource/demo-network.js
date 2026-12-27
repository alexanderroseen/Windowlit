/**
 * A made-up network for an example home, worked out from its drawing: access points where a household would put them,
 * the things that use Wi-Fi on the nearest one, and the sensors and plugs as a Zigbee mesh. Nothing here is read from a real home.
 */
const SMALL = /balcony|bath|wc|toilet|laundry|closet|dressing|storage|hall|stair|landing|garage/i;
const hex = (n) => n.toString(16).padStart(2, "0"), mac = (kind, n) => `02:00:5e:${hex(kind)}:00:${hex(n * 16)}`;
const middle = (p) => { let a = 0, x = 0, z = 0; p.forEach(([ax, az], i) => { const [bx, bz] = p[(i + 1) % p.length], c = ax * bz - bx * az; a += c; x += (ax + bx) * c; z += (az + bz) * c; }); return { at: a ? [x / (3 * a), z / (3 * a)] : p[0], area: Math.abs(a / 2) }; };

/** Where each area lies: [x, z, storey], for the rooms that are drawn. */
const placesOf = (plan) => new Map((plan.room || []).filter((r) => (r.p || []).length > 2).map((r) => { const m = middle(r.p); return [r.area_id || r.id, { id: r.id, type: r.type || "", x: m.at[0], z: m.at[1], storey: r.storey || 0, size: m.area }]; }));
const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) + 5 * Math.abs(a.storey - b.storey);

/** [{ area, parent (index), level (0-3 on 2.4 and 5 GHz) }]: the largest room of each storey, and the garage. The first is the router. */
export function accessPoints(plan) {
  const places = placesOf(plan), all = [...places], out = [], storeys = [...new Set(all.map(([, p]) => p.storey))].sort((a, b) => Math.abs(a) - Math.abs(b) || b - a);
  for (const s of storeys) { const best = all.filter(([, p]) => p.storey === s && !SMALL.test(p.id + " " + p.type)).sort((a, b) => b[1].size - a[1].size)[0]; if (best) out.push(best[0]); }
  const garage = all.find(([, p]) => /garage/i.test(p.id + " " + p.type)); if (garage && out.length) out.push(garage[0]);
  return out.map((area, i) => { const d = i ? away(places.get(area), places.get(out[0])) : 0; return { area, parent: i ? 0 : null, level: !i ? [0, 0] : d < 8 ? [3, 3] : d < 11 ? [3, 2] : [1, 1] }; });
}

const WIFI = /^(media_player|vacuum|lawn_mower|camera|climate)\.|^sensor\..*charger_power$/, ZIGBEE = /^(binary_sensor|switch)\.|^cover\.(?!.*garage)/, PLUG = /^switch\./;
const nearest = (places, area, list) => { const p = places.get(area); return p ? list.map((x) => [away(p, places.get(x.area)), x]).sort((a, b) => a[0] - b[0])[0] : null; };

/** states and devices of the Wi-Fi, in the shape of the TP-Link Deco integration. names: area -> its name. */
export function wifiOf(plan, things, names) {
  const places = placesOf(plan), points = accessPoints(plan).map((p, i) => ({ ...p, i, mac: mac(1, i + 1) })), states = [], devices = [], links = [];
  if (!points.length) return { states, devices, links };
  const users = things.filter(([ent]) => WIFI.test(ent)).map(([ent, dv, name, , area]) => ({ dv, name, on: (nearest(places, area, points) || [0, points[0]])[1] }));
  for (const [name, i] of [["Phone", 0], ["Tablet", 0], ["Laptop", points.length > 1 ? 1 : 0]]) users.push({ name, on: points[i] });
  const kept = users.filter((u, i) => !u.dv || users.findIndex((x) => x.dv === u.dv) === i);
  points.forEach((p) => {
    const up = p.parent === null ? null : points[p.parent], id = "demo_access_point_" + (p.i + 1), name = names[p.area] || p.area;
    devices.push({ id, name, model: "Access point", area: p.area, mac: p.mac });
    states.push(["device_tracker." + id, "home", { source_type: "router", ip: "192.0.2." + (10 + p.i), mac: p.mac, bssid_band2_4: mac(1, p.i + 1).slice(0, -1) + "1", bssid_band5: mac(1, p.i + 1).slice(0, -1) + "2",
      backhaul_bssid_band2_4: up ? up.mac.slice(0, -1) + "1" : "", backhaul_bssid_band5: up ? up.mac.slice(0, -1) + "2" : "", connection_type: up ? ["band2_4", "band5"] : null, device_model: "Example", device_type: "deco",
      internet_online: true, master: !up, signal_band2_4: p.level[0], signal_band5: p.level[1], deco_device: up ? names[up.area] || up.area : undefined, deco_mac: up ? up.mac : undefined, friendly_name: name }, id]);
  });
  kept.forEach((u, n) => {
    const m = mac(2, n + 1); if (u.dv) links.push([u.dv, m]);
    states.push(["device_tracker.demo_wifi_" + (n + 1), "home", { source_type: "router", mac: m, host_name: u.name, ui_device_name: u.name, friendly_name: u.name, connection_type: n % 3 ? "band5" : "band2_4", device_type: "client",
      down_kilobytes_per_s: (n * 7) % 40, up_kilobytes_per_s: (n * 3) % 9, deco_device: names[u.on.area] || u.on.area, deco_mac: u.on.mac }, null]);
  });
  return { states, devices, links };
}

/** The Zigbee mesh: { ids: Map(device -> address), map: the raw answer of Zigbee2MQTT }. The plugs pass the messages on, the sensors go to the nearest of them. */
export function zigbeeOf(plan, things) {
  const places = placesOf(plan), ids = new Map(), nodes = [], links = [], root = accessPoints(plan)[0];
  if (!root) return { ids, map: { nodes, links } };
  const members = things.filter(([ent, , , , area]) => ZIGBEE.test(ent) && places.has(area)).map(([ent, dv, name, , area]) => ({ ent, dv, name, area, plug: PLUG.test(ent) })).filter((m, i, a) => a.findIndex((x) => x.dv === m.dv) === i);
  const hub = { ieee: "0x00", area: root.area }; nodes.push({ ieeeAddr: hub.ieee, type: "Coordinator", friendlyName: "Coordinator" });
  members.forEach((m, i) => { m.ieee = "0xa1" + hex(i + 1); ids.set(m.dv, m.ieee); nodes.push({ ieeeAddr: m.ieee, type: m.plug ? "Router" : "EndDevice", friendlyName: m.name }); });
  const plugs = members.filter((m) => m.plug), join = (from, to, d, relationship) => { const lqi = Math.max(28, Math.min(220, Math.round(225 - 17 * d))); links.push({ source: { ieeeAddr: from.ieee }, target: { ieeeAddr: to.ieee }, lqi, linkquality: lqi, relationship }); };
  plugs.forEach((p, i) => { join(hub, p, away(places.get(hub.area), places.get(p.area)), 2); for (const q of plugs.slice(i + 1)) join(p, q, away(places.get(p.area), places.get(q.area)), 2); });
  for (const m of members) if (!m.plug) { const [d, to] = nearest(places, m.area, [hub, ...plugs]); join(to, m, d, 0); }
  return { ids, area: root.area, map: { nodes, links } };
}
