import { KAMEROR } from "../fn/kamdata.js";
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
const HUS_URL = new URL("../hus.json" + V, import.meta.url).href;
const ENH_URL = new URL("./demo-enheter.json" + V, import.meta.url).href;
const LS = "sg_demo_";
const kopia = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
const pretty = (e) => e.split(".")[1].replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const lsMed = (LS) => ({
  P: LS,
  get(k) { try { const t = localStorage.getItem(LS + k); return t === null ? undefined : JSON.parse(t); } catch (e) { return undefined; } },
  set(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) {} },
  alla() { const ut = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(LS)) ut.push(k); } } catch (e) {} return ut; },
});
const hamtaJson = async (url) => { const r = await fetch(url, { cache: "no-cache" }); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); };

// Trafiklab-formade avgångar räknat från nu (lokal tid utan tidszon, som integrationen)
function bussAttr(omMin, o = {}) {
  const lok = (d) => { const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`; };
  const upcoming = [].concat(omMin).map((m, i) => {
    const sen = i === 0 ? +o.sen || 0 : 0, plan = new Date(Date.now() + (m - sen) * 60000), vant = new Date(plan.getTime() + sen * 60000);
    return { index: i, line: "15", destination: "Centrum", direction: "Centrum", scheduled_time: lok(plan), expected_time: lok(vant), time_formatted: lok(vant).slice(11, 16),
      minutes_until: m, transport_mode: "BUS", real_time: !!sen || !!o.realtid, delay: sen * 60, delay_minutes: sen, canceled: i === 0 && !!o.inst, platform: "B", agency: "Luleå Lokaltrafik" };
  });
  const f = upcoming[0];
  return { line: f.line, destination: f.destination, direction: f.direction, scheduled_time: f.scheduled_time, expected_time: f.expected_time, real_time: f.real_time,
    delay: f.delay, canceled: f.canceled, platform: "B", upcoming, attribution: "Demo (Trafiklab-format)" };
}

// HX-2a: ett påhittat hus (planritning, t.ex. demohus/lagenhet-2rok.json) i stället för originalhusets hus.json och enheter.
// Härlett ur ritningen, inget husspecifikt: varje rum blir ett område (area_id = rummets id om det saknas) med en taklampa,
// rum som inte är balkong får en termometer. Inga kameror, inget Wi-Fi, inget lås eller bil.
export function husUrPlan(planIn, sprak) {
  const plan = kopia(planIn), en = sprak && !/^sv/i.test(sprak);   // HX-3b: namn_en i ritningen när språket inte är svenska
  plan.anvand = true;
  if (en && plan.namn_en) plan.namn = plan.namn_en;
  for (const r of plan.rum || []) { if (!r.area_id) r.area_id = r.id; if (en && r.namn_en) r.namn = r.namn_en; }
  const rum = plan.rum || [], omraden = {}, enheter = [];
  const rumgrupper = rum.map((r) => {
    omraden[r.area_id] = r.namn || r.id;
    const ljus = "light." + r.id + "_taklampa";
    enheter.push([ljus, "demo_" + r.id + "_lampa", (r.namn || r.id) + (en ? " ceiling light" : " taklampa"), "Demo", r.area_id, "off", {}, "demo"]);
    return { id: r.id, namn: r.namn || r.id, ljus: [ljus], temp: r.typ === "balkong" ? null : "sensor." + r.id + "_temperatur" };
  });
  const hus = { entiteter: { garageport: {}, sol: "sun.sun" }, rumgrupper, utelampor: [], tv: [], oppningar: [], omraden: Object.fromEntries(rum.map((r) => [r.area_id, r.id])) };
  return { plan, hus, enheter: { zigbee: [], enheter, ovriga: [], omraden } };
}

export async function demoKalla(opt = {}) {
  const gast = !!opt.gast, hafel = !!opt.hafel, bestandig = opt.bestandig !== false;
  const P = opt.plan ? husUrPlan(opt.plan, opt.sprak) : null, EN = opt.sprak && !/^sv/i.test(opt.sprak);   // HX-2a
  const ls = lsMed(P ? "sg_demohus_" + String(opt.planNamn || "hus").replace(/[^\w-]/g, "") + "_" : LS);   // eget förråd per demohus
  const [hus, enh] = P ? [P.hus, P.enheter] : await Promise.all([opt.hus || hamtaJson(HUS_URL), opt.enheter || hamtaJson(ENH_URL)]);
  const E = hus.entiteter;
  const S = {};   // entity_id -> {entity_id, state, attributes}
  const T0 = new Date().toISOString();
  const satt = (id, state, attributes = {}) => { S[id] = { entity_id: id, state, attributes, last_changed: T0, last_updated: T0 }; };

  for (const g of hus.rumgrupper) {
    g.ljus.forEach((e) => satt(e, "off", { friendly_name: g.ljus.length > 1 ? pretty(e) : g.namn + (EN ? " light" : " lampa") }));
    if (g.temp) satt(g.temp, String(20 + (g.temp.length % 7) * 0.6 + 0.3), { friendly_name: EN ? "Temperature" : "Temperatur", unit_of_measurement: "°C", device_class: "temperature" });
  }
  for (const u of hus.utelampor) for (const e of u.ent) satt(e, "off", { friendly_name: pretty(e) });
  for (const t of hus.tv || []) if (t.spelare && t.spelare[0]) satt(t.spelare[0], "off", { friendly_name: t.namn, volume_level: 0.3 });   // TV:n (fas 6, barnvakt)
  for (const e of Object.keys(E.garageport)) satt(e, "closed", { friendly_name: "Garageport" });
  for (const o of hus.oppningar) satt(o.ent, "off", { friendly_name: pretty(o.ent) });
  if (E.las) satt(E.las, "locked", { friendly_name: "Ytterdörren" });
  if (E.bil_plats) satt(E.bil_plats, "home", { friendly_name: "Bilen" });
  if (E.bil_val) satt(E.bil_val, "Uppfarten", { friendly_name: "Bilens plats" });
  // kamerorna (Fas 4a): uppfarten ser en person just nu, entrén svarar inte (för att prova grått läge)
  for (const c of P ? [] : KAMEROR) {
    satt(c.bild, "idle", { friendly_name: c.namn });
    if (c.ptz) {   // KAM-1: PTZ-knapparna och zoomen som i originalhusets HA (Reolink)
      for (const e of [...Object.values(c.ptz.pilar), c.ptz.stopp, c.ptz.hem].filter(Boolean)) satt(e, "unknown", { friendly_name: `${c.namn} PTZ` });
      if (c.ptz.zoom) satt(c.ptz.zoom, "0", { friendly_name: `${c.namn} zoom`, min: 0, max: 28, step: 1 });
    }
    for (const [typ, e] of Object.entries(c.sensorer)) satt(e, c.id === "entren" ? "unavailable" : c.id === "uppfarten" && (typ === "person" || typ === "rorelse") ? "on" : "off", typ === "besokare" ? { friendly_name: `${c.namn} ${typ}` } : { friendly_name: `${c.namn} ${typ}`, device_class: "motion" });
  }

  const portar = Object.keys(E.garageport);
  const entId = (e) => (/^\$garageport(\d)$/.test(e) ? portar[+e.slice(-1)] : e);
  const ZB = enh.zigbee.map(([id, namn, area, model, ent]) => ({ id, namn, area, model, ent }));
  const ENT = enh.enheter.map((r) => [entId(r[0]), ...r.slice(1)]);
  for (const d of ZB) satt(d.ent, "on", { friendly_name: d.namn });
  for (const [ent, , namn, , , st, attr] of ENT) if (st !== null || !S[ent]) satt(ent, st === null ? "off" : st, Object.assign({ friendly_name: namn }, attr));

  // översikten (fas 1): personer, väder, bussen, batterier m.m. – [entitet, tillstånd, attribut, område, device_id, minuter sedan ändring]
  const OV = enh.ovriga || [];
  for (const [ent, st, attr, , , min] of OV) {
    const a = Object.assign({}, attr);
    if (a.$avgang_om_min) { Object.assign(a, bussAttr(a.$avgang_om_min)); delete a.$avgang_om_min; }
    satt(ent, st, a);
    if (min != null) S[ent].last_changed = S[ent].last_updated = new Date(Date.now() - min * 60000).toISOString();
  }

  const areas = Object.fromEntries(Object.entries(enh.omraden).map(([k, v]) => [k, { area_id: k, name: v }]));
  const devices = {}, entities = {};
  for (const d of ZB) { devices[d.id] = { id: d.id, name: d.namn, area_id: d.area, model_id: d.model, identifiers: [["mqtt", "zigbee2mqtt_0x" + d.id]] }; entities[d.ent] = { entity_id: d.ent, device_id: d.id }; }
  for (const [ent, dv, namn, model, area, , , platform] of ENT) {
    devices[dv] = { id: dv, name: namn, model, area_id: area, identifiers: [["demo", dv]] };
    entities[ent] = { entity_id: ent, device_id: dv, platform };
  }
  for (const [ent, , attr, area, dv] of OV) {
    if (dv && !devices[dv]) devices[dv] = { id: dv, name: dv === "volvo" ? "Volvo XC60" : String(attr.friendly_name || dv).replace(/ (batteri|luftfuktighet|effekt)$/i, ""), area_id: area, identifiers: [["demo", dv]] };
    entities[ent] = { entity_id: ent, device_id: dv || null, area_id: area || null, platform: dv === "volvo" ? "volvo" : "demo" };
  }

  { const tv = hus.rumgrupper.find((g) => g.id === "tv"); if (tv) tv.ljus.forEach((e, i) => { if (S[e]) S[e].attributes.supported_color_modes = i === 0 ? ["color_temp", "rgb"] : i === 1 ? ["color_temp"] : i === 2 ? ["onoff"] : ["brightness"]; }); }
  // U5 Styrning: sådant som står under "+N till i rummet" (brytare, fråga före frysen, port som bara visas)
  for (const [ent, st, namn] of P ? [] : [["switch.kaffebryggaren", "off", "Kaffebryggaren"], ["switch.frysen_uttag", "on", "Frysens uttag"], ["fan.koksflakten", "off", "Köksfläkten"], ["cover.koksrullgardin", "open", "Rullgardinen"], ["scene.koket_middag", "unknown", "Middag"]]) {
    satt(ent, st, { friendly_name: namn }); entities[ent] = { entity_id: ent, device_id: null, area_id: Object.keys(hus.omraden || {}).find((x) => hus.omraden[x] === "kok") || null, platform: "demo" };
  }

  // Wi-Fi-nätet (PLAN-WIFI): ett låtsat Deco-nät i samma form som integrationen tplink_deco (läst ur HA 2026-12-06).
  // Kontoret går via Elskåpet och Uteköket via Sovrummet (backhaul-BSSID), Garage har svag länk och inga klienter.
  // opt.wifi: "av" = ingen Deco (manuellt läge), "offline" = Garage svarar inte.
  if (opt.wifi !== "av" && !P) {
    const DECO = [   // id, namn, modell, mac, bssid 2,4/5, backhaul-bssid 2,4/5, band, nivå 2,4/5, antal klienter
      ["vardagsrummet_deco", "Vardagsrummet", "X60", "02-00-00-00-00-01", "02:00:00:00:00:02", "02:00:00:00:00:03", "", "", null, "0", "0", 22],
      ["deco", "Bedroom", "S7", "02-00-00-00-00-04", "", "", "02:00:00:00:00:02", "02:00:00:00:00:03", ["band2_4", "band5"], 3, 3, 10],
      ["elskapet_deco", "Elskåpet", "X60", "02-00-00-00-00-05", "02:00:00:00:00:06", "02:00:00:00:00:07", "02:00:00:00:00:02", "02:00:00:00:00:03", ["band2_4", "band5"], "2", "2", 7],
      ["kontoret_deco", "Kontoret", "X60", "02-00-00-00-00-08", "02:00:00:00:00:09", "02:00:00:00:00:0A", "02:00:00:00:00:06", "02:00:00:00:00:07", ["band2_4"], "2", "0", 15],
      ["deco_2", "Garage", "S7", "02-00-00-00-00-0B", "", "", "02:00:00:00:00:02", "02:00:00:00:00:03", ["band2_4", "band5"], 2, 1, 0],
      ["garden_deco", "garden", "X50-Outdoor", "02-00-00-00-00-0C", "02:00:00:00:00:0D", "02:00:00:00:00:0E", "02:00:00:00:00:0F", "02:00:00:00:00:10", ["band2_4", "band5"], "2", "2", 7]];
    const NAMN = ["iot_device_0000", "ägarens-iPad", "wlan0", "Apple TV vardagsrummet", "Siemens diskmaskin", "Google-Nest-Mini", "iot_device_0000", "Device_0000", "espressif", "HarmonyHub", "ESP_0000", "Watch", "Annas-iPhone", "Android", "Jobbdator", "phone_0000"];
    const hex = (n) => n.toString(16).padStart(2, "0").toUpperCase();
    // klienter som är HA-enheter (MAC i enhetens connections) – de får linjer i 3D: [namn, deco, band, enhets-id]
    const KOPPLADE = [["Dammsugare ekonomidelen", "kontoret_deco", "band2_4", "r1"], ["Chromecast-Ultra kontoret", "kontoret_deco", "band2_4", "m7"],
      ["Högtalare uteköket", "deco", "band2_4", "m6"], ["Uppfarten", "deco", "band5", "c2"], ["Dörrklocka Reolink", "vardagsrummet_deco", "band2_4", "c1"]];
    let nr = 0;
    const klient = (namn, d, band, dv) => {
      const mac = "02-5A-00-00-" + hex(nr >> 8) + "-" + hex(nr & 255); nr++;
      satt("device_tracker." + d[0] + "_klient_" + nr, "home", { source_type: "router", mac, host_name: namn, ui_device_name: namn, friendly_name: namn, connection_type: band, device_type: "client",
        down_kilobytes_per_s: (nr * 7) % 40, up_kilobytes_per_s: (nr * 3) % 9, deco_device: d[1], deco_mac: d[3] });
      if (dv && devices[dv]) devices[dv].connections = [["mac", mac.toLowerCase().replace(/-/g, ":")]];
    };
    for (const d of DECO) {
      const off = opt.wifi === "offline" && d[0] === "deco_2";
      satt("device_tracker." + d[0], off ? "not_home" : "home", { source_type: "router", ip: "192.0.2." + (240 + DECO.indexOf(d)), mac: d[3], bssid_band2_4: d[4], bssid_band5: d[5],
        backhaul_bssid_band2_4: d[6], backhaul_bssid_band5: d[7], connection_type: d[8], device_model: d[2], device_type: "deco", internet_online: !off, master: !d[6],
        signal_band2_4: d[9], signal_band5: d[10], sw_version: "1.6.12 Build 20260513 Rel. 20500", deco_device: d[6] ? "Vardagsrummet" : undefined, deco_mac: d[6] ? DECO[0][3] : undefined, friendly_name: d[1] });
      satt("sensor." + d[0] + "_connected_clients", off ? "unavailable" : String(d[11]), { friendly_name: d[1] + " klienter" });
      const egna = KOPPLADE.filter((k) => k[1] === d[0]);
      for (const k of egna) klient(k[0], d, k[2], k[3]);
      for (let i = egna.length; i < d[11]; i++) klient(NAMN[(nr * 5) % NAMN.length], d, i % 9 === 8 ? "wired" : i % 3 ? "band2_4" : "band5");
    }
    satt("binary_sensor.vardagsrummet_deco_guest_wifi", "off", { friendly_name: "Gästnät" });
    satt("binary_sensor.vardagsrummet_deco_iot_wifi", "on", { friendly_name: "IoT-nät" });
  }

  let sol = [42, 190], sno = false;
  const lagring = {};       // nyckel -> värde (i minnet)
  if (P) { const v = bestandig ? ls.get("sg_planritning") : undefined; lagring.sg_planritning = v !== undefined && v !== null ? v : P.plan; }   // HX-2a: ritningen är huset
  const foljare = new Map(); // nyckel -> Set(cb)
  const lyssnare = new Set(); // cb(hass) när tillståndet ändras
  const fel = (t) => { const e = new Error(t); e.code = t === "Unauthorized" ? "unauthorized" : "unavailable"; return e; };

  function lasa(nyckel) {
    if (hafel) return Promise.reject(fel("Källan svarar inte (låtsat HA nere)"));
    if (!(nyckel in lagring) && bestandig) { const v = ls.get(nyckel); if (v !== undefined) lagring[nyckel] = v; }
    return Promise.resolve(kopia(lagring[nyckel] ?? null));
  }
  function skriva(nyckel, varde) {
    if (hafel) return Promise.reject(fel("Källan svarar inte (låtsat HA nere)"));
    if (gast) return Promise.reject(fel("Unauthorized"));
    lagring[nyckel] = kopia(varde);
    if (bestandig) ls.set(nyckel, lagring[nyckel]);
    for (const cb of foljare.get(nyckel) || []) setTimeout(() => cb(kopia(lagring[nyckel])), 0);
    return Promise.resolve();
  }
  function folj(nyckel, cb) {
    if (hafel) return () => {};
    if (!foljare.has(nyckel)) foljare.set(nyckel, new Set());
    foljare.get(nyckel).add(cb);
    lasa(nyckel).then(cb, () => {});   // som HA: första beskedet är nuvarande värde
    return () => { const s = foljare.get(nyckel); if (s) s.delete(cb); };
  }

  function tjanst(dom, t, data) {
    const ids = [].concat((data && data.entity_id) || []);
    for (const id of ids) {
      const s = S[id]; if (!s) continue;
      const fore = s.state;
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
      if (s.state !== fore) s.last_changed = s.last_updated = new Date().toISOString();
    }
    andrad();
  }

  // påhittad historik (Tidsresa, fas 2) i HA:s komprimerade format { id: [{ s, a?, lu, lc? }] } (sekunder).
  // Samma dag ger alltid samma händelser (fröet = entitet + datum), så skärmbilder går att jämföra.
  function fro(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
  function perioder(id, dag0, dc) {   // [[från, till, tillstånd]] för ett dygn (ms), övrig tid = vilotillståndet
    const r = fro(id + "|" + new Date(dag0).toDateString()), h = (x) => dag0 + x * 3600e3, d = id.split(".")[0], ut = [];
    const g = hus.rumgrupper.find((q) => q.ljus.includes(id)), helg = [0, 6].includes(new Date(dag0).getDay());
    if (d === "light") {
      const n = g ? g.id : id, rg = fro(n + "|" + new Date(dag0).toDateString());
      if (g) { if (rg() < 0.7) ut.push([h(6.6 + rg() * 0.5), h(7.6 + rg() * 0.4), "on"]); ut.push([h(15.5 + rg() * 3), h(21 + rg() * 2.2), "on"]); }
      else if (hus.utelampor.some((u) => u.ent.includes(id))) ut.push([h(15 + r() * 0.3), h(23), "on"]);
    } else if (d === "binary_sensor" && ["motion", "occupancy", "presence"].includes(dc)) {
      for (let t = 6.8 + r(); t < 22.5; t += 0.4 + r() * 1.4) ut.push([h(t), h(t + 0.03 + r() * 0.1), "on"]);
    } else if (d === "binary_sensor" && ["door", "opening"].includes(dc)) {
      for (const t of [7.45, 12 + r() * 3, 16.9 + r() * 0.3]) ut.push([h(t), h(t + 0.02 + r() * 0.06), "on"]);
    } else if (d === "binary_sensor" && dc === "window") {
      if (r() < 0.25) { const t = 9 + r() * 8; ut.push([h(t), h(t + 0.3 + r()), "on"]); }
    } else if (d === "lock") {
      if (!helg) ut.push([h(7.4), h(7.48), "unlocked"]);
      ut.push([h(16.85 + r() * 0.2), h(17.1), "unlocked"]);
    } else if (d === "cover") {
      if (!helg) ut.push([h(7.45), h(7.52), "open"]);
      ut.push([h(16.9), h(17.0 + r() * 0.1), "open"]);
      if (id === portar[0] && new Date(dag0).getDate() % 3 === 0) ut.push([h(2.23), h(2.31), "open"]);   // nattlig öppning att hitta i tidslinjen
    } else if (d === "person") {
      if (!helg) ut.push([h(7.5 + r() * 0.2), h(16.4 + r() * 0.8), id.includes("anna") ? "Arbete" : "not_home"]);
      else if (r() < 0.6) { const t = 10 + r() * 4; ut.push([h(t), h(t + 1 + r() * 3), "not_home"]); }
    } else if (d === "vacuum") ut.push([h(10 + r()), h(11.2 + r() * 0.4), "cleaning"]);
    return ut;
  }
  const VILA = { light: "off", binary_sensor: "off", lock: "locked", cover: "closed", person: "home", vacuum: "docked" };
  const egenHistorik = new Map();
  function historik(m) {
    const fran = Date.parse(m.start_time), till = m.end_time ? Math.min(Date.parse(m.end_time), Date.now()) : Date.now(), attr = m.no_attributes === false, ut = {};
    const sek = (t) => t / 1000;
    for (const id of m.entity_ids || []) {
      if (egenHistorik.has(id)) { ut[id] = egenHistorik.get(id).filter((r) => r.lu * 1000 >= fran && r.lu * 1000 <= till); continue; }   // testsidan
      const s = S[id]; if (!s) continue;
      if (id === "sensor.bus_departures_demo") {   // en avgång var 20:e minut; sensorn byter när förra avgången gått
        const l = []; for (let t = Math.ceil(fran / 1200e3) * 1200e3; t <= till + 1200e3; t += 1200e3) {
          const a = bussAttr((t - Date.now()) / 60000); const u = Math.max(fran, t - 1200e3); if (u <= till) l.push({ s: "20", a, lu: sek(u) }); }
        ut[id] = l.length ? l : [{ s: s.state, a: s.attributes, lu: sek(fran) }]; continue;
      }
      if (id.startsWith("weather.")) {   // Fas 3c: väderhistorik per dygn (mulet natt, snöfall morgon, halvklart, regn eftermiddag)
        const l = [], DAG = [[0, "cloudy"], [5, "snowy"], [8, "partlycloudy"], [12, "rainy"], [15, "cloudy"], [20, "clear-night"]];
        for (let dag = new Date(fran); dag.getTime() < till + 86400e3; dag.setDate(dag.getDate() + 1)) {
          const d0 = new Date(dag); d0.setHours(0, 0, 0, 0);
          for (const [h, st] of DAG) { const t = d0.getTime() + h * 3600e3; if (t <= till) l.push({ s: st, a: attr ? { temperature: st === "snowy" ? -4 : 2, wind_speed: 12 } : undefined, lu: sek(Math.max(fran, t)) }); }
        }
        l.sort((x, y) => x.lu - y.lu); const u = l.filter((e, i) => i === l.length - 1 || l[i + 1].lu > e.lu);
        ut[id] = u.length ? u : [{ s: s.state, lu: sek(fran) }]; continue;
      }
      if (id.startsWith("device_tracker.")) {   // Wi-Fi-nätet (PLAN-WIFI v2): Garage slutar svara 03:00–03:40 och har svag länk 13–15; Chromecasten i kontoret går via Elskåpet 9–10:30
        const a = s.attributes, AVV = [];
        if (id === "device_tracker.deco_2") AVV.push([3, 3 + 40 / 60, { s: "not_home", a: { internet_online: false } }], [13, 15, { a: { signal_band2_4: 1, signal_band5: 1 } }]);
        if (a.host_name === "Chromecast-Ultra kontoret") AVV.push([9, 10.5, { a: { deco_device: "Elskåpet", deco_mac: "02-00-00-00-00-05" } }]);
        const gr = [fran];
        for (let dag = new Date(fran); dag.getTime() < till + 86400e3; dag.setDate(dag.getDate() + 1)) { const d0 = new Date(dag); d0.setHours(0, 0, 0, 0); for (const [h0, h1] of AVV) gr.push(d0.getTime() + h0 * 3600e3, d0.getTime() + h1 * 3600e3); }
        const lage = (t) => { const h = (t - new Date(t).setHours(0, 0, 0, 0)) / 3600e3, v = AVV.find(([h0, h1]) => h >= h0 && h < h1); return v ? v[2] : {}; };
        const l = [...new Set(gr)].filter((t) => t >= fran && t <= till).sort((x, y) => x - y).map((t) => { const v = lage(t); return Object.assign({ s: v.s || s.state, lu: sek(t) }, attr ? { a: Object.assign({}, a, v.a || {}) } : {}); });
        ut[id] = l.filter((e, i) => i === 0 || JSON.stringify([e.s, e.a]) !== JSON.stringify([l[i - 1].s, l[i - 1].a])); continue;
      }
      const d = id.split(".")[0], vila = VILA[d]; if (!vila) { ut[id] = [{ s: s.state, lu: sek(fran) }]; continue; }
      const p = [];
      for (let dag = new Date(fran); dag.getTime() < till; dag.setDate(dag.getDate() + 1)) { const d0 = new Date(dag); d0.setHours(0, 0, 0, 0); p.push(...perioder(id, d0.getTime(), s.attributes.device_class)); dag = d0; }
      p.sort((a, b) => a[0] - b[0]);
      const a0 = (st) => (attr && d === "light" ? { a: st === "on" ? { brightness: 150 + Math.round(fro(id)() * 100) } : {} } : {});
      const start = p.find(([a, b]) => a <= fran && b > fran);
      const l = [Object.assign({ s: start ? start[2] : vila, lu: sek(fran) }, a0(start ? start[2] : vila))];
      for (const [a, b, st] of p) {
        if (a > fran && a < till) l.push(Object.assign({ s: st, lu: sek(a) }, a0(st)));
        if (b > fran && b < till && b > a) l.push(Object.assign({ s: vila, lu: sek(b) }, a0(vila)));
      }
      ut[id] = l;
    }
    return ut;
  }

  // långtidsstatistik (Värmebalans, fas 3b): timmedel som liknar originalhusets 14 dygn 2026-12-06 (badrummet varmt, vardagsrummet kallt på natten)
  const STAT_BAS = [["badrum", 24.8, 0], ["tvatt", 24.0, 0], ["hallen", 23.2, 0], ["leons", 22.1, 0.2], ["koket", 22.0, 0.2], ["kontoret", 21.0, 0.3],
    ["relax", 20.8, 0.4], ["sovrum", 20.6, 0.3], ["vardagsrum", 20.3, 0.8], ["bastu", 22.5, 0], ["garaget", 8.5, 0]];
  function statistik(m) {
    const ut = {}, t0 = Math.floor(Date.parse(m.start_time) / 3600e3) * 3600e3, slut = Date.now() - 3600e3;
    for (const id of m.statistic_ids || []) {
      const sk = /luftfuktighet|humidity/.test(id) ? [46, 14] : /co2|koldioxid/.test(id) ? [640, 700] : null;   // D8-10: fukt % och CO₂ ppm (amplitud per enhet)
      const b = sk ? ["", sk[0], 0] : STAT_BAS.find(([k]) => id.includes(k)); if (!b) continue;
      const [, bas, natt] = b, l = [];
      let fro = 0; for (const c of id) fro = (fro * 31 + c.charCodeAt(0)) % 9973;
      for (let t = t0; t <= slut; t += 3600e3) {
        const h = new Date(t).getHours(), brus = Math.sin((t / 3600e3 + fro) * 1.7) * 0.15 + Math.sin(t / 86400e3 + fro) * 0.25;
        const mean = sk ? bas + sk[1] * (0.35 * Math.sin((h - 9) / 24 * 2 * Math.PI) + brus) : bas + 0.35 * Math.sin((h - 9) / 24 * 2 * Math.PI) - (h < 6 ? natt : 0) + brus;
        l.push({ start: t, end: t + 3600e3, mean: Math.round(mean * 100) / 100, min: Math.round((mean - 0.2) * 100) / 100, max: Math.round((mean + 0.2) * 100) / 100 });
      }
      ut[id] = l;
    }
    return ut;
  }

  const user = { id: gast ? "demo-gast" : "demo-admin", name: gast ? "Gäst (demo)" : "Demo", is_admin: !gast };
  const connection = {
    subscribeMessage(cb, msg) {
      if (msg && msg.type === "frontend/subscribe_system_data") {
        if (hafel) return Promise.reject(fel("Källan svarar inte"));
        const av = folj(msg.key, (v) => cb({ value: v }));
        return Promise.resolve(av);
      }
      return Promise.reject(new Error("ej i demo: " + (msg && msg.type)));
    },
  };
  const tjanstSvar = new Map([["roborock.get_vacuum_current_position", () => ({ "vacuum.saros_10r": { x: 26410, y: 25650 } })]]);   // Roffe i dockan
  async function callWS(m) {
    if (m.type === "frontend/get_system_data") return { value: await lasa(m.key) };
    if (m.type === "history/history_during_period") { if (hafel) throw fel("Källan svarar inte (låtsat HA nere)"); return historik(m); }
    if (m.type === "frontend/set_system_data") { await skriva(m.key, m.value); return null; }
    if (m.type === "recorder/statistics_during_period") { if (hafel) throw fel("Källan svarar inte (låtsat HA nere)"); return statistik(m); }
    // HA:s mediamapp (fas 7e Egna ytor): signerad sökväg = bilden som data-URL, borttagning
    if (m.type === "auth/sign_path") { const u = media.get(String(m.path).split("/").pop()); if (!u) throw fel("Filen finns inte"); return { path: u }; }
    if (m.type === "media_source/local_source/remove") { if (gast) throw fel("Bara admin"); const n = String(m.media_content_id).split("/").pop(); media.delete(n); try { localStorage.removeItem(LS + "media_" + n); } catch (e) {} return null; }
    // tjänster som svarar med data (roborock.get_vacuum_current_position): {context, response: {<entitet>: {…}}} som i HA
    if (m.type === "call_service" && m.return_response && tjanstSvar.has(m.domain + "." + m.service)) return { context: { id: "demo" }, response: tjanstSvar.get(m.domain + "." + m.service)(m) };
    throw new Error("ej i demo: " + m.type);
  }
  // låtsad uppladdning (POST /api/media_source/local_source/upload): bilden sparas som data-URL i minnet + localStorage
  const media = new Map();
  for (const k of ls.alla()) if (k.startsWith(ls.P + "media_")) { const n = k.slice((ls.P + "media_").length), v = ls.get("media_" + n); if (v) media.set(n, v); }
  async function fetchWithAuth(url, opt = {}) {
    const svar = (status, j) => new Response(JSON.stringify(j), { status, headers: { "Content-Type": "application/json" } });
    if (!/\/api\/media_source\/local_source\/upload$/.test(url) || opt.method !== "POST") return svar(404, { message: "ej i demo" });
    if (gast) return svar(401, { message: "Unauthorized" });
    const fil = opt.body && opt.body.get("file"), mapp = opt.body && opt.body.get("media_content_id");
    if (!fil || !mapp) return svar(400, { message: "saknar fil" });
    const u = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(fil); });
    media.set(fil.name, u); ls.set("media_" + fil.name, u);
    return svar(200, { media_content_id: mapp + "/" + fil.name });
  }

  function byggHass() {
    const states = kopia(S);
    const [el, az] = sol;
    states[E.sol] = { entity_id: E.sol, state: el > 0 ? "above_horizon" : "below_horizon", attributes: { elevation: el, azimuth: az } };
    if (E.sno) states[E.sno] = { entity_id: E.sno, state: sno ? "on" : "off", attributes: {} };
    return { states, user, areas, devices, entities, callWS, connection, fetchWithAuth, language: opt.sprak || "sv", demo: true,
      callService: (dom, t, data) => { tjanst(dom, t, data); return Promise.resolve(); } };
  }
  let hass = byggHass();
  function andrad() { hass = byggHass(); for (const cb of lyssnare) try { cb(hass); } catch (e) { console.error("demo-källan:", e); } }

  return {
    typ: "demo",
    get hass() { return hass; },
    lasa, skriva, folj,
    // Z2M:s nätverkskarta (fas 4c), samma råa form som zigbee2mqtt/bridge/response/networkmap. natkartaFordrojning för testsidan.
    natkartaFordrojning: 1200,
    natkarta() {
      if (hafel) return Promise.reject(fel("Källan svarar inte"));
      if (gast) return Promise.reject(fel("Bara admin"));
      const K = "0x00", typ = { a1: "Router", a5: "Router" };
      const nodes = [{ ieeeAddr: K, type: "Coordinator", friendlyName: "Coordinator" }, ...ZB.map((d) => ({ ieeeAddr: "0x" + d.id, type: typ[d.id] || "EndDevice", friendlyName: d.namn }))];
      // [källa (grannen), mål (den som rapporterade), lqi, relationship: 0 källan är förälder, 1 källan är barn, 2 syskon]
      const L = [[K, "0xa1", 200, 2], ["0xa1", K, 190, 2], [K, "0xa5", 140, 2], ["0xa5", K, 150, 2], ["0xa1", "0xa5", 90, 2], ["0xa5", "0xa1", 85, 2],
        ["0xa1", "0xa2", 110, 0], ["0xa2", "0xa1", 115, 1], [K, "0xa3", 38, 0], ["0xa5", "0xa4", 55, 0], ["0xa1", "0xa6", 130, 0], ["0xa6", "0xa1", 128, 1]];
      const links = L.map(([s, t, lqi, relationship]) => ({ source: { ieeeAddr: s }, target: { ieeeAddr: t }, lqi, linkquality: lqi, relationship }));
      return new Promise((klar) => setTimeout(() => klar({ nodes, links }), this.natkartaFordrojning));
    },
    kanSkriva: () => !gast && !hafel,
    // för testsidan: ändra låtsade tillstånd och säg till
    hus, S, portar, zigbee: ZB, enheter: ENT,
    satt(id, state, attributes) { if (S[id] && attributes === undefined) S[id].state = state; else satt(id, state, attributes || {}); },
    sattHistorik(id, rader) { egenHistorik.set(id, rader); },   // rader i HA:s form { s, a?, lu }
    sattTjanstSvar(namn, fn) { tjanstSvar.set(namn, fn); },
    sattSol(el, az) { sol = [el, az]; },
    sattSno(v) { sno = !!v; },
    // testsidan: bussens avgångar ({om: [min, …], inst, sen}) och vädret (tillstånd + attribut)
    sattBuss(o) { const b = S["sensor.bus_departures_demo"]; if (b) { Object.assign(b.attributes, bussAttr(o.om || [7], o)); b.state = String((o.om || [7])[0]); } },
    sattVader(state, attr) { const w = S["weather.smhi_home"]; if (w) { if (state) w.state = state; Object.assign(w.attributes, attr || {}); } },
    andrad,
    lyssna(cb) { lyssnare.add(cb); return () => lyssnare.delete(cb); },
    lagring,   // testsidan visar den som window.SYS
    rensaLagring() { for (const k of Object.keys(lagring)) delete lagring[k]; for (const k of ls.alla()) try { localStorage.removeItem(k); } catch (e) {} },
  };
}
