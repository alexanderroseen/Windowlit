import { translateData } from "../fn/sv2en.js";
import { CAMERAS } from "../fn/kamdata.js";
// Demo-källan för sg-hus-3d (PLAN-3D fas 0.5): originalhusets låtsade enheter, helt utan HA.
// Används av testsidan (test.html), den fristående sidan (fristaende.html) och kortet med konfig `datakalla: demo`.
// - Tillstånd: lampor, temperaturer, utelampor, portar, öppningar, låset, bilen, solen och snön ur hus.json;
//   Zigbee- och Visa:-enheter och områden ur demo-enheter.json.
// - Lagring (frontend system data): i minnet + localStorage "sg_demo_<nyckel>", så att flyttningar finns kvar efter omladdning.
// - gast: true  → inte admin, skrivning nekas ("Unauthorized") som i HA.
// - hafel: true → källan svarar inte (all lagring kastar), som när HA är nere.
// - callService växlar tillståndet lokalt. Demo-källan pratar aldrig med HA.
// - history/history_during_period: påhittad historik (Tidsresa, fas 2), samma för samma dag.
// - recorder/statistics_during_period: påhittade timmedel för termometrarna (Värmebalans, fas 3b).
const V = new URL(import.meta.url).search;
const HOUSE_URL = new URL("../hus.json" + V, import.meta.url).href;
const ENH_URL = new URL("./demo-enheter.json" + V, import.meta.url).href;
const LS = "sg_demo_";
const copyOf = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
const pretty = (e) => e.split(".")[1].replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const lsWith = (LS) => ({
  P: LS,
  get(k) { try { const t = localStorage.getItem(LS + k); return t === null ? undefined : JSON.parse(t); } catch (e) { return undefined; } },
  set(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) {} },
  setStrict(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { throw new Error("Lokal lagring nekade (full?) – inget sparades"); } },   // HX-SPAR: skrivfelet ska nå anroparen
  alla() { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(LS)) out.push(k); } } catch (e) {} return out; },
});
const retrieveJson = async (url) => { const r = await fetch(url, { cache: "no-cache" }); if (!r.ok) throw new Error(`${url}: ${r.status}`); return translateData(await r.json()); };

// Trafiklab-formade avgångar räknat från nu (lokal tid utan tidszon, som integrationen)
function busAttr(aboutMin, o = {}) {
  const lok = (d) => { const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`; };
  const upcoming = [].concat(aboutMin).map((m, i) => {
    const later = i === 0 ? +o.later || 0 : 0, plan = new Date(Date.now() + (m - later) * 60000), wait = new Date(plan.getTime() + later * 60000);
    return { index: i, line: "15", destination: "Centrum", direction: "Centrum", scheduled_time: lok(plan), expected_time: lok(wait), time_formatted: lok(wait).slice(11, 16),
      minutes_until: m, transport_mode: "BUS", real_time: !!later || !!o.realtime, delay: later * 60, delay_minutes: later, canceled: i === 0 && !!o.setting, platform: "B", agency: "Luleå Lokaltrafik" };
  });
  const f = upcoming[0];
  return { line: f.line, destination: f.destination, direction: f.direction, scheduled_time: f.scheduled_time, expected_time: f.expected_time, real_time: f.real_time,
    delay: f.delay, canceled: f.canceled, platform: "B", upcoming, attribution: "Demo (Trafiklab-format)" };
}

// HX-2a: ett påhittat hus (planritning, t.ex. demohus/lagenhet-2rok.json) i stället för originalhusets hus.json och enheter.
// Härlett ur ritningen, inget husspecifikt: varje rum blir ett område (area_id = rummets id om det saknas) med en taklampa,
// rum som inte är balkong får en termometer. Inga kameror, inget Wi-Fi, inget lås eller bil.
export function houseOutOfPlan(planIn, language) {
  const plan = copyOf(planIn), en = language && !/^sv/i.test(language);   // HX-3b: namn_en i ritningen när språket inte är svenska
  plan.use = true;
  if (en && plan.name_en) plan.nameLabel = plan.name_en;
  for (const r of plan.room || []) { if (!r.area_id) r.area_id = r.id; if (en && r.name_en) r.nameLabel = r.name_en; }
  const room = plan.room || [], regions = {}, deviceList = [];
  const roomGroups = room.map((r) => {
    regions[r.area_id] = r.nameLabel || r.id;
    const light = "light." + r.id + "_taklampa";
    deviceList.push([light, "demo_" + r.id + "_lampa", (r.nameLabel || r.id) + (en ? " ceiling light" : " taklampa"), "Demo", r.area_id, "off", {}, "demo"]);
    return { id: r.id, nameLabel: r.nameLabel || r.id, light: [light], temp: r.type === "balcony" ? null : "sensor." + r.id + "_temperatur" };
  });
  const house = { entityList: { garageDoor: {}, sun: "sun.sun" }, roomGroups, outdoorLamps: [], tv: [], openings: [], regions: Object.fromEntries(room.map((r) => [r.area_id, r.id])) };
  return { plan, house, deviceList: { zigbee: [], deviceList, rest: [], regions } };
}

export async function demoSource(opt = {}) {
  const guest = !!opt.guest, haError = !!opt.haError, permanent = opt.permanent !== false;
  const P = opt.plan ? houseOutOfPlan(opt.plan, opt.language) : null, EN = opt.language && !/^sv/i.test(opt.language);   // HX-2a
  const ls = lsWith(P ? "sg_demohus_" + String(opt.planName || "hus").replace(/[^\w-]/g, "") + "_" : LS);   // eget förråd per demohus
  const [house, enh] = P ? [P.house, P.deviceList] : await Promise.all([opt.house || retrieveJson(HOUSE_URL), opt.deviceList || retrieveJson(ENH_URL)]);
  const E = house.entityList;
  const S = {};   // entity_id -> {entity_id, state, attributes}
  const T0 = new Date().toISOString();
  const assign = (id, state, attributes = {}) => { S[id] = { entity_id: id, state, attributes, last_changed: T0, last_updated: T0 }; };

  for (const g of house.roomGroups) {
    g.light.forEach((e) => assign(e, "off", { friendly_name: g.light.length > 1 ? pretty(e) : g.nameLabel + (EN ? " light" : " lampa") }));
    if (g.temp) assign(g.temp, String(20 + (g.temp.length % 7) * 0.6 + 0.3), { friendly_name: EN ? "Temperature" : "Temperatur", unit_of_measurement: "°C", device_class: "temperature" });
  }
  for (const u of house.outdoorLamps) for (const e of u.ent) assign(e, "off", { friendly_name: pretty(e) });
  for (const t of house.tv || []) if (t.player && t.player[0]) assign(t.player[0], "off", { friendly_name: t.nameLabel, volume_level: 0.3 });   // TV:n (fas 6, barnvakt)
  for (const e of Object.keys(E.garageDoor)) assign(e, "closed", { friendly_name: "Garageport" });
  for (const o of house.openings) assign(o.ent, "off", { friendly_name: pretty(o.ent) });
  if (E.read) assign(E.read, "locked", { friendly_name: "Ytterdörren" });
  if (E.car_place) assign(E.car_place, "home", { friendly_name: "Bilen" });
  if (E.car_choice) assign(E.car_choice, "Uppfarten", { friendly_name: "Bilens plats" });
  // kamerorna (Fas 4a): uppfarten ser en person just nu, entrén svarar inte (för att prova grått läge)
  for (const c of P ? [] : CAMERAS) {
    assign(c.image, "idle", { friendly_name: c.nameLabel });
    if (c.ptz) {   // KAM-1: PTZ-knapparna och zoomen som i originalhusets HA (Reolink)
      for (const e of [...Object.values(c.ptz.arrows), c.ptz.stop, c.ptz.home].filter(Boolean)) assign(e, "unknown", { friendly_name: `${c.nameLabel} PTZ` });
      if (c.ptz.zoom) assign(c.ptz.zoom, "0", { friendly_name: `${c.nameLabel} zoom`, min: 0, max: 28, step: 1 });
    }
    for (const [type, e] of Object.entries(c.sensors)) assign(e, c.id === "entren" ? "unavailable" : c.id === "uppfarten" && (type === "person" || type === "motion") ? "on" : "off", type === "visitor" ? { friendly_name: `${c.nameLabel} ${type}` } : { friendly_name: `${c.nameLabel} ${type}`, device_class: "motion" });
  }

  const gates = Object.keys(E.garageDoor);
  const entId = (e) => (/^\$garageport(\d)$/.test(e) ? gates[+e.slice(-1)] : e);
  const ZB = enh.zigbee.map(([id, nameLabel, area, model, ent]) => ({ id, nameLabel, area, model, ent }));
  const ENT = enh.deviceList.map((r) => [entId(r[0]), ...r.slice(1)]);
  for (const d of ZB) assign(d.ent, "on", { friendly_name: d.nameLabel });
  for (const [ent, , nameLabel, , , st, attr] of ENT) if (st !== null || !S[ent]) assign(ent, st === null ? "off" : st, Object.assign({ friendly_name: nameLabel }, attr));

  // översikten (fas 1): personer, väder, bussen, batterier m.m. – [entitet, tillstånd, attribut, område, device_id, minuter sedan ändring]
  const OV = enh.rest || [];
  for (const [ent, st, attr, , , min] of OV) {
    const a = Object.assign({}, attr);
    if (a.$departure_about_min) { Object.assign(a, busAttr(a.$departure_about_min)); delete a.$departure_about_min; }
    assign(ent, st, a);
    if (min != null) S[ent].last_changed = S[ent].last_updated = new Date(Date.now() - min * 60000).toISOString();
  }

  const areas = Object.fromEntries(Object.entries(enh.regions).map(([k, v]) => [k, { area_id: k, name: v }]));
  const devices = {}, entities = {};
  for (const d of ZB) { devices[d.id] = { id: d.id, name: d.nameLabel, area_id: d.area, model_id: d.model, identifiers: [["mqtt", "zigbee2mqtt_0x" + d.id]] }; entities[d.ent] = { entity_id: d.ent, device_id: d.id }; }
  for (const [ent, dv, nameLabel, model, area, , , platform] of ENT) {
    devices[dv] = { id: dv, name: nameLabel, model, area_id: area, identifiers: [["demo", dv]] };
    entities[ent] = { entity_id: ent, device_id: dv, platform };
  }
  for (const [ent, , attr, area, dv] of OV) {
    if (dv && !devices[dv]) devices[dv] = { id: dv, name: dv === "volvo" ? "Volvo XC60" : String(attr.friendly_name || dv).replace(/ (batteri|luftfuktighet|effekt)$/i, ""), area_id: area, identifiers: [["demo", dv]] };
    entities[ent] = { entity_id: ent, device_id: dv || null, area_id: area || null, platform: dv === "volvo" ? "volvo" : "demo" };
  }

  { const tv = house.roomGroups.find((g) => g.id === "tv"); if (tv) tv.light.forEach((e, i) => { if (S[e]) S[e].attributes.supported_color_modes = i === 0 ? ["color_temp", "rgb"] : i === 1 ? ["color_temp"] : i === 2 ? ["onoff"] : ["brightness"]; }); }
  // U5 Styrning: sådant som står under "+N till i rummet" (brytare, fråga före frysen, port som bara visas)
  for (const [ent, st, nameLabel] of P ? [] : [["switch.kaffebryggaren", "off", "Kaffebryggaren"], ["switch.frysen_uttag", "on", "Frysens uttag"], ["fan.koksflakten", "off", "Köksfläkten"], ["cover.koksrullgardin", "open", "Rullgardinen"], ["scene.koket_middag", "unknown", "Middag"]]) {
    assign(ent, st, { friendly_name: nameLabel }); entities[ent] = { entity_id: ent, device_id: null, area_id: Object.keys(house.regions || {}).find((x) => house.regions[x] === "kitchen") || null, platform: "demo" };
  }

  // Wi-Fi-nätet (PLAN-WIFI): ett låtsat Deco-nät i samma form som integrationen tplink_deco (läst ur HA 2026-12-06).
  // Kontoret går via Elskåpet och Uteköket via Sovrummet (backhaul-BSSID), Garage har svag länk och inga klienter.
  // opt.wifi: "av" = ingen Deco (manuellt läge), "offline" = Garage svarar inte.
  if (opt.wifi !== "of" && !P) {
    const DECO = [   // id, namn, modell, mac, bssid 2,4/5, backhaul-bssid 2,4/5, band, nivå 2,4/5, antal klienter
      ["vardagsrummet_deco", "Vardagsrummet", "X60", "02-00-00-00-00-01", "02:00:00:00:00:02", "02:00:00:00:00:03", "", "", null, "0", "0", 22],
      ["deco", "Bedroom", "S7", "02-00-00-00-00-04", "", "", "02:00:00:00:00:02", "02:00:00:00:00:03", ["band2_4", "band5"], 3, 3, 10],
      ["elskapet_deco", "Elskåpet", "X60", "02-00-00-00-00-05", "02:00:00:00:00:06", "02:00:00:00:00:07", "02:00:00:00:00:02", "02:00:00:00:00:03", ["band2_4", "band5"], "2", "2", 7],
      ["kontoret_deco", "Kontoret", "X60", "02-00-00-00-00-08", "02:00:00:00:00:09", "02:00:00:00:00:0A", "02:00:00:00:00:06", "02:00:00:00:00:07", ["band2_4"], "2", "0", 15],
      ["deco_2", "Garage", "S7", "02-00-00-00-00-0B", "", "", "02:00:00:00:00:02", "02:00:00:00:00:03", ["band2_4", "band5"], 2, 1, 0],
      ["garden_deco", "garden", "X50-Outdoor", "02-00-00-00-00-0C", "02:00:00:00:00:0D", "02:00:00:00:00:0E", "02:00:00:00:00:0F", "02:00:00:00:00:10", ["band2_4", "band5"], "2", "2", 7]];
    const NAME = Array.from({length: 16}, (_, i) => "Client " + (i + 1));
    const hex = (n) => n.toString(16).padStart(2, "0").toUpperCase();
    // klienter som är HA-enheter (MAC i enhetens connections) – de får linjer i 3D: [namn, deco, band, enhets-id]
    const LINKED = [["Dammsugare ekonomidelen", "kontoret_deco", "band2_4", "r1"], ["Chromecast-Ultra kontoret", "kontoret_deco", "band2_4", "m7"],
      ["Högtalare uteköket", "deco", "band2_4", "m6"], ["Uppfarten", "deco", "band5", "c2"], ["Dörrklocka Reolink", "vardagsrummet_deco", "band2_4", "c1"]];
    let nr = 0;
    const client = (nameLabel, d, band, dv) => {
      const mac = "02-5A-00-00-" + hex(nr >> 8) + "-" + hex(nr & 255); nr++;
      assign("device_tracker." + d[0] + "_klient_" + nr, "home", { source_type: "router", mac, host_name: nameLabel, ui_device_name: nameLabel, friendly_name: nameLabel, connection_type: band, device_type: "client",
        down_kilobytes_per_s: (nr * 7) % 40, up_kilobytes_per_s: (nr * 3) % 9, deco_device: d[1], deco_mac: d[3] });
      if (dv && devices[dv]) devices[dv].connections = [["mac", mac.toLowerCase().replace(/-/g, ":")]];
    };
    for (const d of DECO) {
      const off = opt.wifi === "offline" && d[0] === "deco_2";
      assign("device_tracker." + d[0], off ? "not_home" : "home", { source_type: "router", ip: "192.0.2." + (240 + DECO.indexOf(d)), mac: d[3], bssid_band2_4: d[4], bssid_band5: d[5],
        backhaul_bssid_band2_4: d[6], backhaul_bssid_band5: d[7], connection_type: d[8], device_model: d[2], device_type: "deco", internet_online: !off, master: !d[6],
        signal_band2_4: d[9], signal_band5: d[10], sw_version: "1.6.12 Build 20260513 Rel. 20500", deco_device: d[6] ? "Vardagsrummet" : undefined, deco_mac: d[6] ? DECO[0][3] : undefined, friendly_name: d[1] });
      assign("sensor." + d[0] + "_connected_clients", off ? "unavailable" : String(d[11]), { friendly_name: d[1] + " klienter" });
      const custom = LINKED.filter((k) => k[1] === d[0]);
      for (const k of custom) client(k[0], d, k[2], k[3]);
      for (let i = custom.length; i < d[11]; i++) client(NAME[(nr * 5) % NAME.length], d, i % 9 === 8 ? "wired" : i % 3 ? "band2_4" : "band5");
    }
    assign("binary_sensor.vardagsrummet_deco_guest_wifi", "off", { friendly_name: "Gästnät" });
    assign("binary_sensor.vardagsrummet_deco_iot_wifi", "on", { friendly_name: "IoT-nät" });
  }

  let sun = [42, 190], snow = false;
  const storage = {};       // nyckel -> värde (i minnet)
  if (P) { const v = permanent ? ls.get("sg_planritning") : undefined; storage.sg_planritning = v !== undefined && v !== null ? v : P.plan; }   // HX-2a: ritningen är huset
  const follower = new Map(); // nyckel -> Set(cb)
  const listener = new Set(); // cb(hass) när tillståndet ändras
  const error = (t) => { const e = new Error(t); e.code = t === "Unauthorized" ? "unauthorized" : "unavailable"; return e; };

  function readOut(keyName) {
    if (haError) return Promise.reject(error("Källan svarar inte (låtsat HA nere)"));
    if (!(keyName in storage) && permanent) { const v = ls.get(keyName); if (v !== undefined) storage[keyName] = v; }
    return Promise.resolve(copyOf(storage[keyName] ?? null));
  }
  function writeTo(keyName, varde) {
    if (haError) return Promise.reject(error("Källan svarar inte (låtsat HA nere)"));
    if (guest) return Promise.reject(error("Unauthorized"));
    const ny = copyOf(varde);
    if (permanent) { try { ls.setStrict(keyName, ny); } catch (e) { return Promise.reject(e); } }   // HX-SPAR: minnet ändras först efter lyckad sparning
    storage[keyName] = ny;
    for (const cb of follower.get(keyName) || []) setTimeout(() => cb(copyOf(storage[keyName])), 0);
    return Promise.resolve();
  }
  function follow(keyName, cb) {
    if (haError) return () => {};
    if (!follower.has(keyName)) follower.set(keyName, new Set());
    follower.get(keyName).add(cb);
    readOut(keyName).then(cb, () => {});   // som HA: första beskedet är nuvarande värde
    return () => { const s = follower.get(keyName); if (s) s.delete(cb); };
  }

  function service(dom, t, data) {
    const ids = [].concat((data && data.entity_id) || []);
    for (const id of ids) {
      const s = S[id]; if (!s) continue;
      const before = s.state;
      if (t === "toggle") s.state = s.state === "on" ? "off" : s.state === "off" ? "on" : s.state === "open" ? "closed" : s.state === "closed" ? "open" : s.state;
      if (t === "turn_on") s.state = "on";
      if (t === "turn_off") s.state = "off";
      if (t === "set_value" && data && data.value != null) s.state = String(data.value);
      if (t === "press") s.state = new Date().toISOString();
      if (t === "lock") s.state = "locked";
      if (t === "unlock") s.state = "unlocked";
      if (t === "open_cover") s.state = "open";
      if (t === "close_cover") s.state = "closed";
      if (dom === "media_player") {   // N9b: låtsad uppspelning (demo pratar aldrig med HA)
        const a = s.attributes, x = data || {};
        if (t === "media_play") s.state = "playing"; if (t === "media_pause" || t === "media_stop") s.state = "paused";
        if (t === "media_next_track" || t === "media_previous_track") { a.media_title = (t === "media_next_track" ? "Nästa låt " : "Förra låten ") + new Date().toLocaleTimeString("sv-SE"); s.state = "playing"; }
        if (t === "volume_set" && x.volume_level != null) a.volume_level = x.volume_level;
        if (t === "volume_up" || t === "volume_down") a.volume_level = Math.max(0, Math.min(1, Math.round(((a.volume_level || 0) + (t === "volume_up" ? 0.05 : -0.05)) * 100) / 100));
        if (t === "volume_mute") a.is_volume_muted = !!x.is_volume_muted;
        s.last_updated = new Date().toISOString();
      }
      if (s.state === "on" && dom === "light") {
        const a = s.attributes, x = data || {}; a.brightness = x.brightness != null ? x.brightness : x.brightness_pct != null ? Math.round(x.brightness_pct * 2.55) : a.brightness || 200;
        if (x.color_temp_kelvin) { a.color_temp_kelvin = x.color_temp_kelvin; a.color_mode = "color_temp"; delete a.rgb_color; }
        if (x.rgb_color) { a.rgb_color = x.rgb_color; a.color_mode = "rgb"; }
        if (t === "turn_on") s.last_updated = new Date().toISOString();
      }
      if (s.state !== before) s.last_changed = s.last_updated = new Date().toISOString();
    }
    changed();
  }

  // påhittad historik (Tidsresa, fas 2) i HA:s komprimerade format { id: [{ s, a?, lu, lc? }] } (sekunder).
  // Samma dag ger alltid samma händelser (fröet = entitet + datum), så skärmbilder går att jämföra.
  function fro(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
  function periods(id, day0, dc) {   // [[från, till, tillstånd]] för ett dygn (ms), övrig tid = vilotillståndet
    const r = fro(id + "|" + new Date(day0).toDateString()), h = (x) => day0 + x * 3600e3, d = id.split(".")[0], out = [];
    const g = house.roomGroups.find((q) => q.light.includes(id)), weekend = [0, 6].includes(new Date(day0).getDay());
    if (d === "light") {
      const n = g ? g.id : id, rg = fro(n + "|" + new Date(day0).toDateString());
      if (g) { if (rg() < 0.7) out.push([h(6.6 + rg() * 0.5), h(7.6 + rg() * 0.4), "on"]); out.push([h(15.5 + rg() * 3), h(21 + rg() * 2.2), "on"]); }
      else if (house.outdoorLamps.some((u) => u.ent.includes(id))) out.push([h(15 + r() * 0.3), h(23), "on"]);
    } else if (d === "binary_sensor" && ["motion", "occupancy", "presence"].includes(dc)) {
      for (let t = 6.8 + r(); t < 22.5; t += 0.4 + r() * 1.4) out.push([h(t), h(t + 0.03 + r() * 0.1), "on"]);
    } else if (d === "binary_sensor" && ["door", "opening"].includes(dc)) {
      for (const t of [7.45, 12 + r() * 3, 16.9 + r() * 0.3]) out.push([h(t), h(t + 0.02 + r() * 0.06), "on"]);
    } else if (d === "binary_sensor" && dc === "window") {
      if (r() < 0.25) { const t = 9 + r() * 8; out.push([h(t), h(t + 0.3 + r()), "on"]); }
    } else if (d === "lock") {
      if (!weekend) out.push([h(7.4), h(7.48), "unlocked"]);
      out.push([h(16.85 + r() * 0.2), h(17.1), "unlocked"]);
    } else if (d === "cover") {
      if (!weekend) out.push([h(7.45), h(7.52), "open"]);
      out.push([h(16.9), h(17.0 + r() * 0.1), "open"]);
      if (id === gates[0] && new Date(day0).getDate() % 3 === 0) out.push([h(2.23), h(2.31), "open"]);   // nattlig öppning att hitta i tidslinjen
    } else if (d === "person") {
      if (!weekend) out.push([h(7.5 + r() * 0.2), h(16.4 + r() * 0.8), id.includes("anna") ? "Arbete" : "not_home"]);
      else if (r() < 0.6) { const t = 10 + r() * 4; out.push([h(t), h(t + 1 + r() * 3), "not_home"]); }
    } else if (d === "vacuum") out.push([h(10 + r()), h(11.2 + r() * 0.4), "cleaning"]);
    return out;
  }
  const IDLE = { light: "off", binary_sensor: "off", lock: "locked", cover: "closed", person: "home", vacuum: "docked" };
  const ownHistoryLog = new Map();
  function historyLog(m) {
    const from = Date.parse(m.start_time), to = m.end_time ? Math.min(Date.parse(m.end_time), Date.now()) : Date.now(), attr = m.no_attributes === false, out = {};
    const sek = (t) => t / 1000;
    for (const id of m.entity_ids || []) {
      if (ownHistoryLog.has(id)) { out[id] = ownHistoryLog.get(id).filter((r) => r.lu * 1000 >= from && r.lu * 1000 <= to); continue; }   // testsidan
      const s = S[id]; if (!s) continue;
      if (id === "sensor.bus_departures_demo") {   // en avgång var 20:e minut; sensorn byter när förra avgången gått
        const l = []; for (let t = Math.ceil(from / 1200e3) * 1200e3; t <= to + 1200e3; t += 1200e3) {
          const a = busAttr((t - Date.now()) / 60000); const u = Math.max(from, t - 1200e3); if (u <= to) l.push({ s: "20", a, lu: sek(u) }); }
        out[id] = l.length ? l : [{ s: s.state, a: s.attributes, lu: sek(from) }]; continue;
      }
      if (id.startsWith("weather.")) {   // Fas 3c: väderhistorik per dygn (mulet natt, snöfall morgon, halvklart, regn eftermiddag)
        const l = [], DAY = [[0, "cloudy"], [5, "snowy"], [8, "partlycloudy"], [12, "rainy"], [15, "cloudy"], [20, "clear-night"]];
        for (let day = new Date(from); day.getTime() < to + 86400e3; day.setDate(day.getDate() + 1)) {
          const d0 = new Date(day); d0.setHours(0, 0, 0, 0);
          for (const [h, st] of DAY) { const t = d0.getTime() + h * 3600e3; if (t <= to) l.push({ s: st, a: attr ? { temperature: st === "snowy" ? -4 : 2, wind_speed: 12 } : undefined, lu: sek(Math.max(from, t)) }); }
        }
        l.sort((x, y) => x.lu - y.lu); const u = l.filter((e, i) => i === l.length - 1 || l[i + 1].lu > e.lu);
        out[id] = u.length ? u : [{ s: s.state, lu: sek(from) }]; continue;
      }
      if (id.startsWith("device_tracker.")) {   // Wi-Fi-nätet (PLAN-WIFI v2): Garage slutar svara 03:00–03:40 och har svag länk 13–15; Chromecasten i kontoret går via Elskåpet 9–10:30
        const a = s.attributes, DEVIATION = [];
        if (id === "device_tracker.deco_2") DEVIATION.push([3, 3 + 40 / 60, { s: "not_home", a: { internet_online: false } }], [13, 15, { a: { signal_band2_4: 1, signal_band5: 1 } }]);
        if (a.host_name === "Chromecast-Ultra kontoret") DEVIATION.push([9, 10.5, { a: { deco_device: "Elskåpet", deco_mac: "02-00-00-00-00-05" } }]);
        const gr = [from];
        for (let day = new Date(from); day.getTime() < to + 86400e3; day.setDate(day.getDate() + 1)) { const d0 = new Date(day); d0.setHours(0, 0, 0, 0); for (const [h0, h1] of DEVIATION) gr.push(d0.getTime() + h0 * 3600e3, d0.getTime() + h1 * 3600e3); }
        const modeKey = (t) => { const h = (t - new Date(t).setHours(0, 0, 0, 0)) / 3600e3, v = DEVIATION.find(([h0, h1]) => h >= h0 && h < h1); return v ? v[2] : {}; };
        const l = [...new Set(gr)].filter((t) => t >= from && t <= to).sort((x, y) => x - y).map((t) => { const v = modeKey(t); return Object.assign({ s: v.s || s.state, lu: sek(t) }, attr ? { a: Object.assign({}, a, v.a || {}) } : {}); });
        out[id] = l.filter((e, i) => i === 0 || JSON.stringify([e.s, e.a]) !== JSON.stringify([l[i - 1].s, l[i - 1].a])); continue;
      }
      const d = id.split(".")[0], idle = IDLE[d]; if (!idle) { out[id] = [{ s: s.state, lu: sek(from) }]; continue; }
      const p = [];
      for (let day = new Date(from); day.getTime() < to; day.setDate(day.getDate() + 1)) { const d0 = new Date(day); d0.setHours(0, 0, 0, 0); p.push(...periods(id, d0.getTime(), s.attributes.device_class)); day = d0; }
      p.sort((a, b) => a[0] - b[0]);
      const a0 = (st) => (attr && d === "light" ? { a: st === "on" ? { brightness: 150 + Math.round(fro(id)() * 100) } : {} } : {});
      const start = p.find(([a, b]) => a <= from && b > from);
      const l = [Object.assign({ s: start ? start[2] : idle, lu: sek(from) }, a0(start ? start[2] : idle))];
      for (const [a, b, st] of p) {
        if (a > from && a < to) l.push(Object.assign({ s: st, lu: sek(a) }, a0(st)));
        if (b > from && b < to && b > a) l.push(Object.assign({ s: idle, lu: sek(b) }, a0(idle)));
      }
      out[id] = l;
    }
    return out;
  }

  // långtidsstatistik (Värmebalans, fas 3b): timmedel som liknar originalhusets 14 dygn 2026-12-06 (badrummet varmt, vardagsrummet kallt på natten)
  const STAT_BASE = [["badrum", 24.8, 0], ["laundry", 24.0, 0], ["hallen", 23.2, 0], ["kids", 22.1, 0.2], ["koket", 22.0, 0.2], ["kontoret", 21.0, 0.3],
    ["relax", 20.8, 0.4], ["sovrum", 20.6, 0.3], ["vardagsrum", 20.3, 0.8], ["sauna", 22.5, 0], ["garaget", 8.5, 0]];
  function statistics(m) {
    const out = {}, t0 = Math.floor(Date.parse(m.start_time) / 3600e3) * 3600e3, end = Date.now() - 3600e3;
    for (const id of m.statistic_ids || []) {
      const sk = /luftfuktighet|humidity/.test(id) ? [46, 14] : /co2|koldioxid/.test(id) ? [640, 700] : null;   // D8-10: fukt % och CO₂ ppm (amplitud per enhet)
      const b = sk ? ["", sk[0], 0] : STAT_BASE.find(([k]) => id.includes(k)); if (!b) continue;
      const [, base, night] = b, l = [];
      let fro = 0; for (const c of id) fro = (fro * 31 + c.charCodeAt(0)) % 9973;
      for (let t = t0; t <= end; t += 3600e3) {
        const h = new Date(t).getHours(), noise = Math.sin((t / 3600e3 + fro) * 1.7) * 0.15 + Math.sin(t / 86400e3 + fro) * 0.25;
        const mean = sk ? base + sk[1] * (0.35 * Math.sin((h - 9) / 24 * 2 * Math.PI) + noise) : base + 0.35 * Math.sin((h - 9) / 24 * 2 * Math.PI) - (h < 6 ? night : 0) + noise;
        l.push({ start: t, end: t + 3600e3, mean: Math.round(mean * 100) / 100, min: Math.round((mean - 0.2) * 100) / 100, max: Math.round((mean + 0.2) * 100) / 100 });
      }
      out[id] = l;
    }
    return out;
  }

  const user = { id: guest ? "demo-gast" : "demo-admin", name: guest ? "Gäst (demo)" : "Demo", is_admin: !guest };
  const connection = {
    subscribeMessage(cb, msg) {
      if (msg && msg.type === "frontend/subscribe_system_data") {
        if (haError) return Promise.reject(error("Källan svarar inte"));
        const of = follow(msg.key, (v) => cb({ value: v }));
        return Promise.resolve(of);
      }
      return Promise.reject(new Error("ej i demo: " + (msg && msg.type)));
    },
  };
  const serviceReply = new Map([["roborock.get_vacuum_current_position", () => ({ "vacuum.saros_10r": { x: 26410, y: 25650 } })]]);   // Robot i dockan
  async function callWS(m) {
    if (m.type === "frontend/get_system_data") return { value: await readOut(m.key) };
    if (m.type === "history/history_during_period") { if (haError) throw error("Källan svarar inte (låtsat HA nere)"); return historyLog(m); }
    if (m.type === "frontend/set_system_data") { await writeTo(m.key, m.value); return null; }
    if (m.type === "recorder/statistics_during_period") { if (haError) throw error("Källan svarar inte (låtsat HA nere)"); return statistics(m); }
    // HA:s mediamapp (fas 7e Egna ytor): signerad sökväg = bilden som data-URL, borttagning
    if (m.type === "auth/sign_path") { const u = media.get(String(m.path).split("/").pop()); if (!u) throw error("Filen finns inte"); return { path: u }; }
    if (m.type === "media_source/local_source/remove") { if (guest) throw error("Bara admin"); const n = String(m.media_content_id).split("/").pop(); media.delete(n); try { localStorage.removeItem(LS + "media_" + n); } catch (e) {} return null; }
    // tjänster som svarar med data (roborock.get_vacuum_current_position): {context, response: {<entitet>: {…}}} som i HA
    if (m.type === "call_service" && m.return_response && serviceReply.has(m.domain + "." + m.service)) return { context: { id: "demo" }, response: serviceReply.get(m.domain + "." + m.service)(m) };
    throw new Error("ej i demo: " + m.type);
  }
  // låtsad uppladdning (POST /api/media_source/local_source/upload): bilden sparas som data-URL i minnet + localStorage
  const media = new Map();
  for (const k of ls.alla()) if (k.startsWith(ls.P + "media_")) { const n = k.slice((ls.P + "media_").length), v = ls.get("media_" + n); if (v) media.set(n, v); }
  async function fetchWithAuth(url, opt = {}) {
    const reply = (status, j) => new Response(JSON.stringify(j), { status, headers: { "Content-Type": "application/json" } });
    if (!/\/api\/media_source\/local_source\/upload$/.test(url) || opt.method !== "POST") return reply(404, { message: "ej i demo" });
    if (guest) return reply(401, { message: "Unauthorized" });
    const fil = opt.body && opt.body.get("file"), folder = opt.body && opt.body.get("media_content_id");
    if (!fil || !folder) return reply(400, { message: "saknar fil" });
    const u = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(fil); });
    media.set(fil.name, u); ls.set("media_" + fil.name, u);
    return reply(200, { media_content_id: folder + "/" + fil.name });
  }

  function buildHass() {
    const states = copyOf(S);
    const [el, az] = sun;
    states[E.sun] = { entity_id: E.sun, state: el > 0 ? "above_horizon" : "below_horizon", attributes: { elevation: el, azimuth: az } };
    if (E.snow) states[E.snow] = { entity_id: E.snow, state: snow ? "on" : "off", attributes: {} };
    return { states, user, areas, devices, entities, callWS, connection, fetchWithAuth, language: opt.language || "sv", demo: true,
      callService: (dom, t, data) => { service(dom, t, data); return Promise.resolve(); } };
  }
  let hass = buildHass();
  function changed() { hass = buildHass(); for (const cb of listener) try { cb(hass); } catch (e) { console.error("demo-källan:", e); } }

  return {
    type: "demo",
    get hass() { return hass; },
    readOut, writeTo, follow,
    // Z2M:s nätverkskarta (fas 4c), samma råa form som zigbee2mqtt/bridge/response/networkmap. natkartaFordrojning för testsidan.
    networkMapDelay: 1200,
    networkMap() {
      if (haError) return Promise.reject(error("Källan svarar inte"));
      if (guest) return Promise.reject(error("Bara admin"));
      const K = "0x00", type = { a1: "Router", a5: "Router" };
      const nodes = [{ ieeeAddr: K, type: "Coordinator", friendlyName: "Coordinator" }, ...ZB.map((d) => ({ ieeeAddr: "0x" + d.id, type: type[d.id] || "EndDevice", friendlyName: d.nameLabel }))];
      // [källa (grannen), mål (den som rapporterade), lqi, relationship: 0 källan är förälder, 1 källan är barn, 2 syskon]
      const L = [[K, "0xa1", 200, 2], ["0xa1", K, 190, 2], [K, "0xa5", 140, 2], ["0xa5", K, 150, 2], ["0xa1", "0xa5", 90, 2], ["0xa5", "0xa1", 85, 2],
        ["0xa1", "0xa2", 110, 0], ["0xa2", "0xa1", 115, 1], [K, "0xa3", 38, 0], ["0xa5", "0xa4", 55, 0], ["0xa1", "0xa6", 130, 0], ["0xa6", "0xa1", 128, 1]];
      const links = L.map(([s, t, lqi, relationship]) => ({ source: { ieeeAddr: s }, target: { ieeeAddr: t }, lqi, linkquality: lqi, relationship }));
      return new Promise((done) => setTimeout(() => done({ nodes, links }), this.networkMapDelay));
    },
    canWriteTo: () => !guest && !haError,
    // för testsidan: ändra låtsade tillstånd och säg till
    house, S, gates, zigbee: ZB, deviceList: ENT,
    assign(id, state, attributes) { if (S[id] && attributes === undefined) S[id].state = state; else assign(id, state, attributes || {}); },
    assignHistoryLog(id, rows) { ownHistoryLog.set(id, rows); },   // rader i HA:s form { s, a?, lu }
    assignServiceReply(nameLabel, fn) { serviceReply.set(nameLabel, fn); },
    assignSun(el, az) { sun = [el, az]; },
    assignSnow(v) { snow = !!v; },
    // testsidan: bussens avgångar ({om: [min, …], inst, sen}) och vädret (tillstånd + attribut)
    assignBus(o) { const b = S["sensor.bus_departures_demo"]; if (b) { Object.assign(b.attributes, busAttr(o.about || [7], o)); b.state = String((o.about || [7])[0]); } },
    assignWeather(state, attr) { const w = S["weather.smhi_home"]; if (w) { if (state) w.state = state; Object.assign(w.attributes, attr || {}); } },
    changed,
    listen(cb) { listener.add(cb); return () => listener.delete(cb); },
    storage,   // testsidan visar den som window.SYS
    clearStorage() { for (const k of Object.keys(storage)) delete storage[k]; for (const k of ls.alla()) try { localStorage.removeItem(k); } catch (e) {} },
  };
}
