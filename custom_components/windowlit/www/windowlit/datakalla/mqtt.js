// MQTT-källan för sg-hus-3d (F2a, GRANSKNING-F FA-2/FA-5/FA-6, beslut F-B2/F-B3). Läser Zigbee2MQTT direkt från brokern, utan HA.
// Laddas bara i MQTT-läge (konfig `datakalla: mqtt`, `mqtt: { url, anvandare?, losen?, bas?, hus? }`).
// - Tillstånd: en hass-formad vy (som demo-källan), byggd ur HA-discovery (`homeassistant/<domän>/…/config`, behållna) och
//   enheternas ämnen (`zigbee2mqtt/<namn>`, `…/availability`, `bridge/state`). Samma entity_id som i HA: `sg_unika` (entity_id → unique_id,
//   från tvillingfilen v3 eller kopian) först, annars HA:s egen regel (object_id slugifierat), så att alla sparade lägen gäller (FA-5).
// - Lagring (F-B3): behållna meddelanden `sg-hus/<hus>/lagring/<nyckel>` = { varde, ver, av, t } – delas mellan skärmar, följ = prenumeration.
// - Förmågor (FA-6, GU6-F5): `kan` säger vad källan klarar. Det som bara HA har kastar FinnsMedHA ("Finns med Home Assistant"), aldrig tomt.
// - Styrning (F2b-1, GU6-F6): startar alltid i "bara visa". Styrning slås på uttryckligen per skärm (sattStyra, sparas i localStorage,
//   aldrig delat) och bara om konfigen inte säger `styr: false`. callService översätter HA:s tjänster till discovery-postens
//   command_topic, men bara ämnen av formen `<bas>/<namn>/set` (aldrig bridge/…, aldrig …/set/<fält>), skrivna om till styrprefixet
//   (`styrprefix`, hos originalhuset "sgstyr/": kortets broker på CT 102 släpper bara igenom sgstyr/+/set → zigbee2mqtt/+/set utom spärrade).
//   F2b-1a: `sg-hus/styrbara` = { prefix, namn } (kortbroker_acl.py): utanför listan säger kortet direkt "styrs bara från HA".
//   Lås och portar bekräftas i fn/styr.js som i HA-läget. Svar = enhetens nya tillstånd på `<bas>/<namn>` (Styr väntar SVAR_MS).
// - Tappad kontakt: alla entiteter "unavailable" och lägesraden säger "Ingen kontakt med MQTT sedan 14:02" (F-U2), inte "av".
import { connectTo, MqttError } from "./mqtt-ws.js";
export { plainTextAdress } from "./mqtt-ws.js";

export class ExistsWithHA extends Error { constructor(what) { super(`${what || "Det här"} finns med Home Assistant.`); this.code = "finns_med_ha"; } }
export class ControlError extends Error { constructor(t, code = "styr") { super(t); this.code = code; } }   // klartext som Styr visar i kvittot
const DOMAINS = new Set(["light", "switch", "sensor", "binary_sensor", "lock", "cover", "fan", "climate", "number", "select", "text", "valve"]);
const TD = new TextDecoder();
const clone = (v) => (v === undefined || v === null ? null : JSON.parse(JSON.stringify(v)));
// HA:s slugify (util/__init__.py slugify): diakritiska tecken bort, allt annat än a–z/0–9 blir "_"
export const slug = (s) => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "unknown";
const FIELD = /value_json(?:\.(\w+)|\["([^"]+)"\]|\['([^']+)'\])/;
const field = (template) => { const m = FIELD.exec(template || ""); return m ? m[1] || m[2] || m[3] : null; };
// Färgrymd som HA (color_xy_brightness_to_RGB / hs till rgb vid full ljusstyrka).
function xyToRgb(x, y) {
  const Y = 1, X = (x / y) * Y, Z = ((1 - x - y) / y) * Y;
  const g = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  let rgb = [X * 1.656492 - Y * 0.354851 - Z * 0.255038, -X * 0.707196 + Y * 1.655397 + Z * 0.036152, X * 0.051713 - Y * 0.121364 + Z * 1.01153].map((v) => Math.max(0, g(v)));
  const m = Math.max(1, ...rgb);   // som HA: skala bara ned
  return rgb.map((v) => Math.round((v / m) * 255));
}
function hsToRgb(h, s) {
  s = Math.max(0, Math.min(100, s)) / 100;
  const f = (n) => { const k = (n + h / 60) % 6; return 1 - s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)].map((v) => Math.round(v * 255));
}
const equal = (a, b) => a !== undefined && b !== undefined && String(a).toLowerCase() === String(b).toLowerCase();

export function mqttSource(opt = {}) {
  const base = opt.base || "zigbee2mqtt", disc = opt.discovery || "homeassistant", house = slug(opt.house || "house"), display = opt.display || (() => "");
  const LOW = `sg-hus/${house}/lagring/`;
  const config = new Map();      // discovery-ämne → config
  const values = new Map();      // ämne → senaste JSON (eller text)
  const storage = new Map();     // nyckel → { varde, ver, av, t }
  const follower = new Map(), listener = new Set();
  // F2b-1: styrprefix ("sgstyr/" hos originalhuset, annars Zigbee2MQTT direkt). Nyckeln per skärm och hus; bara "1" slår på.
  const CONTROL_OK = opt.styr !== false, PREFIX = String(opt.controlPrefix || base + "/").replace(/\/?$/, "/"), CONTROL_KEY = `sg_mqtt_styr_${house}`;
  const readControl = () => { try { return CONTROL_OK && localStorage.getItem(CONTROL_KEY) === "1"; } catch (e) { return false; } };
  const modeKey = { type: "mqtt", url: opt.url || "", contact: false, connecting: true, since: null, error: "", deviceList: 0, control: readControl(), canControl: CONTROL_OK };
  const controlInfo = new Map();    // entity_id → { dom, c } (discovery-posten) för callService
  const CONTROLLABLE = "sg-hus/styrbara"; let controllable = null;   // F2b-1a: Set eller null = okänt
  let client = null, ready = null, readyDone = null, closed = false, attempt = 0, aboutT = null, hass = null, drawT = null;

  const newReady = () => { ready = new Promise((ok) => { readyDone = ok; }); };
  newReady();
  const sk = () => String(typeof display === "function" ? display() : display).slice(0, 40);
  const notify = (keyName) => { const v = storage.has(keyName) ? clone(storage.get(keyName).varde) : null; for (const cb of follower.get(keyName) || []) setTimeout(() => cb(clone(v)), 0); };

  // ---------- hass-vyn ----------
  function uniqueMap() {   // unique_id → entity_id ur sg_unika (tvilling v3: { entity_id: { unique_id } } eller kopian: { entity_id: unique_id })
    const u = storage.get("sg_unika"), out = new Map();
    for (const [e, v] of Object.entries((u && u.varde) || {})) { const id = typeof v === "string" ? v : v && v.unique_id; if (id && /^[a-z_]+\.[a-z0-9_]+$/.test(e)) out.set(id, e); }
    return out;
  }
  function access(c) {
    if (!modeKey.contact) return false;
    const itemList = Array.isArray(c.availability) ? c.availability : c.availability_topic ? [{ topic: c.availability_topic }] : [];
    if (!itemList.length) return true;
    const ok = itemList.map((a) => { const v = values.get(a.topic); const s = v && typeof v === "object" ? v.state : v; return s === undefined ? true : equal(s, a.payload_available || "online"); });
    return c.availability_mode === "any" ? ok.some(Boolean) : ok.every(Boolean);
  }
  // F2a-4: lampans färg som HA visar den (kortets sken använder color_mode, color_temp_kelvin, rgb_color, min/max kelvin).
  function lightAttr(c, p, attr) {
    const mired = (m) => (+m > 0 ? Math.round(1e6 / +m) : undefined);
    if (c.min_mireds) attr.max_color_temp_kelvin = mired(c.min_mireds);
    if (c.max_mireds) attr.min_color_temp_kelvin = mired(c.max_mireds);
    if (c.min_kelvin) attr.min_color_temp_kelvin = +c.min_kelvin;
    if (c.max_kelvin) attr.max_color_temp_kelvin = +c.max_kelvin;
    if (!p || typeof p !== "object" || !equal(p.state, "ON")) return;   // som HA: släckt lampa har ingen färg
    const f = p.color && typeof p.color === "object" ? p.color : null, modes = c.supported_color_modes || [];
    let mode = p.color_mode || (f && (f.x != null || f.hue != null) ? (f.x != null ? "xy" : "hs") : p.color_temp != null ? "color_temp" : modes.length === 1 ? modes[0] : null);   // okänd färg: hellre inget läge än fel
    if (mode === "color_temp" && p.color_temp != null) attr.color_temp_kelvin = mired(p.color_temp);
    else if ((mode === "xy" || mode === "hs") && f) {
      if (f.x != null && f.y > 0) { attr.xy_color = [+f.x, +f.y]; attr.rgb_color = xyToRgb(+f.x, +f.y); }
      if (f.hue != null && f.saturation != null) { attr.hs_color = [+f.hue, +f.saturation]; if (!attr.rgb_color) attr.rgb_color = hsToRgb(+f.hue, +f.saturation); }
    }
    if (mode) attr.color_mode = mode;
  }
  function condition(dom, c, p) {
    if (p === undefined) return "unknown";
    if (dom === "light" && (c.schema === "json" || typeof p === "object")) return p && p.state !== undefined ? (equal(p.state, "ON") ? "on" : "off") : "unknown";
    const f = field(c.value_template), v = f ? (p && typeof p === "object" ? p[f] : undefined) : p;
    if (v === undefined || v === null || v === "") return "unknown";
    if (dom === "binary_sensor" || dom === "switch" || dom === "fan" || dom === "light") return equal(v, c.payload_on !== undefined ? c.payload_on : "ON") || v === true ? "on" : "off";
    if (dom === "lock") return equal(v, c.state_locked || "LOCKED") ? "locked" : equal(v, c.state_unlocked || "UNLOCKED") ? "unlocked" : String(v).toLowerCase();
    if (dom === "cover") return equal(v, c.state_open || "open") ? "open" : equal(v, c.state_closed || "closed") ? "closed" : String(v).toLowerCase();
    return typeof v === "object" ? JSON.stringify(v).slice(0, 255) : String(v);
  }
  function build() {
    const states = {}, entities = {}, devices = {}, unique = uniqueMap(), T = new Date().toISOString();
    controlInfo.clear();
    const about = (storage.get("sg_omraden") || {}).varde || {}, room = about.room && typeof about.room === "object" ? about.room : {}, enhRoom = about.deviceList && typeof about.deviceList === "object" ? about.deviceList : {};
    const areas = {};
    for (const [id, a] of Object.entries(room)) areas[id] = { area_id: id, name: String((a && a.nameLabel) || id).slice(0, 80) };
    for (const [topic, c] of config) {
      const dom = topic.split("/")[1];
      if (!DOMAINS.has(dom) || !c || !c.unique_id || c.enabled_by_default === false) continue;
      const d = c.device || {}, did = String((Array.isArray(d.identifiers) ? d.identifiers[0] : d.identifiers) || c.unique_id).slice(0, 120);
      if (!devices[did]) devices[did] = { id: did, name: String(d.name || did).slice(0, 120), name_by_user: null, model: d.model || "", manufacturer: d.manufacturer || "",
        area_id: enhRoom[did] && areas[enhRoom[did]] ? enhRoom[did] : null, identifiers: [["mqtt", did]], via_device_id: d.via_device || null };
      let eid = unique.get(c.unique_id) || `${dom}.${slug(c.object_id || c.default_entity_id && c.default_entity_id.split(".")[1] || (d.name || "") + "_" + (c.name || ""))}`;
      if (!eid.startsWith(dom + ".") || (states[eid] && states[eid]._uid !== c.unique_id)) eid = `${dom}.${slug(c.unique_id)}`;   // krock: ett unikt namn hellre än att skriva över
      const nameLabel = String([d.name, c.name].filter(Boolean).join(" ")).slice(0, 160);
      const p = c.state_topic ? values.get(c.state_topic) : undefined, attr = { friendly_name: nameLabel };
      for (const k of ["device_class", "unit_of_measurement", "state_class", "icon"]) if (c[k]) attr[k] = c[k];
      if (dom === "light" && p && typeof p === "object" && p.brightness !== undefined) attr.brightness = p.brightness;
      if (dom === "light" && Array.isArray(c.supported_color_modes)) attr.supported_color_modes = c.supported_color_modes;
      if (dom === "light") lightAttr(c, p, attr);
      states[eid] = { entity_id: eid, state: access(c) ? condition(dom, c, p) : "unavailable", attributes: attr, last_changed: T, last_updated: T };
      Object.defineProperty(states[eid], "_uid", { value: c.unique_id });
      if (c.command_topic) controlInfo.set(eid, { dom, c });
      entities[eid] = { entity_id: eid, unique_id: c.unique_id, platform: "mqtt", device_id: did, area_id: null, name: c.name || null, entity_category: c.entity_category || null, hidden_by: null, disabled_by: null };
    }
    modeKey.deviceList = Object.keys(devices).length;
    const user = { id: "mqtt", name: "MQTT", is_admin: true };   // ändra lägen = skriva till brokern (kanSkriva följer kontakten, så flikarna hoppar inte vid ett kort avbrott); styra är en annan sak (bara visa)
    const callWS = async (m) => {
      if (m.type === "frontend/get_system_data") return { value: await K.readOut(m.key) };
      if (m.type === "frontend/set_system_data") { await K.writeTo(m.key, m.value); return null; }
      if (/^history\//.test(m.type)) throw new ExistsWithHA("Historik");
      if (/^recorder\//.test(m.type)) throw new ExistsWithHA("Statistik");
      throw new ExistsWithHA();
    };
    const connection = {
      subscribeMessage(cb, msg) {
        if (msg && msg.type === "frontend/subscribe_system_data") return Promise.resolve(K.follow(msg.key, (v) => cb({ value: v })));
        return Promise.reject(new ExistsWithHA());
      },
    };
    return { states, entities, devices, areas, user, callWS, connection, language: "sv", mqtt: true, can: K.can, sourceMode: Object.assign({}, modeKey),
      callService: (d, t, data) => styr(states, d, t, data || {}), controlInterlock: (eid) => interlockText(states, eid) };
  }

  // ---------- F2b-1: styrning ----------
  // HA:s tjänst → { amne, text }. Kastar StyrFel med klartext när det inte går (Styr visar texten i kvittot).
  const RE_SET = new RegExp("^" + base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "/([^/#+]+)/set$");
  function interlockText(states, eid) {
    const info = controlInfo.get(eid), m = info && RE_SET.exec(info.c.command_topic || "");
    if (!controllable || !m || controllable.has(m[1])) return "";
    return `${(states[eid] && states[eid].attributes.friendly_name) || eid} styrs bara från Home Assistant.`;
  }
  function command(states, eid, d, t, data) {
    const info = controlInfo.get(eid), nameLabel = (states[eid] && states[eid].attributes.friendly_name) || eid;
    if (!info) throw new ControlError(`${nameLabel} går inte att styra via MQTT.`);
    const { dom, c } = info, m = RE_SET.exec(c.command_topic || "");
    if (!m || m[1] === "bridge") throw new ControlError(`${nameLabel} går inte att styra härifrån. Ändra det i Zigbee2MQTT eller Home Assistant.`);
    const sp = interlockText(states, eid); if (sp) throw new ControlError(sp, "sparrad");
    const topic = PREFIX + m[1] + "/set", s = states[eid] ? states[eid].state : "unknown";
    if (d !== dom && d !== "homeassistant") throw new ControlError(`${nameLabel}: ${d}.${t} passar inte enheten.`);
    const vxl = (turnedOn) => (t === "toggle" ? s !== "on" : turnedOn);
    if (dom === "light") {
      if (c.schema !== "json") throw new ControlError(`${nameLabel} går inte att styra via MQTT.`);
      if (t === "turn_off" || (t === "toggle" && s === "on")) return { topic, text: JSON.stringify(Object.assign({ state: "OFF" }, data.transition != null ? { transition: +data.transition } : {})) };
      if (t !== "turn_on" && t !== "toggle") throw new ControlError(`${nameLabel}: ${t} går inte via MQTT.`);
      const p = { state: "ON" }, scale = +c.brightness_scale || 255;
      if (data.brightness != null) p.brightness = Math.round(Math.max(0, Math.min(255, +data.brightness)) * scale / 255);
      if (data.brightness_pct != null) p.brightness = Math.round(Math.max(0, Math.min(100, +data.brightness_pct)) * scale / 100);
      if (data.color_temp_kelvin != null) p.color_temp = Math.round(1e6 / Math.max(1000, +data.color_temp_kelvin));
      else if (data.kelvin != null) p.color_temp = Math.round(1e6 / Math.max(1000, +data.kelvin));
      else if (data.color_temp != null) p.color_temp = Math.round(+data.color_temp);
      if (Array.isArray(data.rgb_color)) p.color = { r: +data.rgb_color[0], g: +data.rgb_color[1], b: +data.rgb_color[2] };
      else if (Array.isArray(data.hs_color)) p.color = { hue: +data.hs_color[0], saturation: +data.hs_color[1] };
      else if (Array.isArray(data.xy_color)) p.color = { x: +data.xy_color[0], y: +data.xy_color[1] };
      if (data.transition != null) p.transition = +data.transition;
      return { topic, text: JSON.stringify(p) };
    }
    if (dom === "switch" || dom === "fan") {
      if (c.command_template) throw new ControlError(`${nameLabel} går inte att styra via MQTT.`);
      if (!["turn_on", "turn_off", "toggle"].includes(t)) throw new ControlError(`${nameLabel}: ${t} går inte via MQTT.`);
      const turnedOn = vxl(t === "turn_on");
      return { topic, text: String(turnedOn ? (c.payload_on != null ? c.payload_on : "ON") : (c.payload_off != null ? c.payload_off : "OFF")) };
    }
    if (dom === "lock") {
      const P = { lock: c.payload_lock || "LOCK", unlock: c.payload_unlock || "UNLOCK", open: c.payload_open || "OPEN" };
      if (!P[t]) throw new ControlError(`${nameLabel}: ${t} går inte via MQTT.`);
      return { topic, text: P[t] };
    }
    if (dom === "cover") {
      const P = { open_cover: c.payload_open || "OPEN", close_cover: c.payload_close || "CLOSE", stop_cover: c.payload_stop || "STOP" };
      if (t === "toggle") return { topic, text: s === "open" || s === "opening" ? P.close_cover : P.open_cover };
      if (P[t]) return { topic, text: P[t] };
      if (t === "set_cover_position" && data.position != null) {
        const m2 = RE_SET.exec(c.set_position_topic || c.command_topic);
        if (!m2 || m2[1] !== m[1]) throw new ControlError(`${nameLabel}: läget går inte att ställa via MQTT.`);
        return { topic, text: JSON.stringify({ position: Math.max(0, Math.min(100, Math.round(+data.position))) }) };
      }
      throw new ControlError(`${nameLabel}: ${t} går inte via MQTT.`);
    }
    throw new ControlError(`${nameLabel} går inte att styra via MQTT än.`);
  }
  async function styr(states, d, t, data) {
    if (!modeKey.control) throw new ControlError(modeKey.canControl ? "Bara visa: slå på styrning i raden överst." : "Bara visa: den här skärmen styr ingenting.", "bara_visa");
    if (!client || !modeKey.contact) throw new ControlError("Ingen kontakt med MQTT-brokern – inget skickades.");
    if (["scene", "script", "automation", "notify", "media_player", "climate"].includes(d)) throw new ExistsWithHA(d === "scene" ? "Scener" : d === "script" ? "Skript" : "Det här");
    const itemList = [].concat(data.entity_id || []).map(String);
    if (!itemList.length) throw new ControlError("Ingen enhet angiven.");
    const extra = Object.assign({}, data); delete extra.entity_id;
    const out = itemList.map((e) => command(states, e, d, t, extra));   // alla eller ingen: fel i en stoppar innan något skickas
    for (const k of out) client.publish(k.topic, k.text);
  }
  function changed(now) {
    if (drawT && !now) return;
    const doIt = () => { drawT = null; hass = build(); for (const cb of listener) try { cb(hass); } catch (e) { console.error("mqtt-källan:", e); } };
    if (now) { clearTimeout(drawT); doIt(); } else drawT = setTimeout(doIt, 150);   // tusentals behållna meddelanden vid start: rita om högst ~7 ggr/s
  }

  // ---------- meddelanden ----------
  function message(topic, data) {
    if (topic === CONTROLLABLE) {
      let p = null; try { p = data.length ? JSON.parse(TD.decode(data)) : null; } catch (e) { /* okänt */ }
      controllable = p && p.prefix === PREFIX && Array.isArray(p.nameLabel) ? new Set(p.nameLabel.map(String)) : null;
      return;
    }
    if (topic.startsWith(LOW)) {
      const keyName = topic.slice(LOW.length);
      if (!/^sg_[a-z0-9_]+$/.test(keyName)) return;
      if (!data.length) storage.delete(keyName);
      else try { const p = JSON.parse(TD.decode(data)); if (p && typeof p === "object" && "varde" in p) storage.set(keyName, p); else return; } catch (e) { return; }
      notify(keyName);
      if (keyName === "sg_unika" || keyName === "sg_omraden") changed();
      return;
    }
    if (topic.startsWith(`sg-hus/${house}/redo/`)) { readyDone(); return; }
    if (topic.startsWith(disc + "/")) {
      if (!topic.endsWith("/config")) return;
      if (!data.length) config.delete(topic);
      else try { const c = JSON.parse(TD.decode(data)); if (c && typeof c === "object") config.set(topic, c); } catch (e) { return; }
      changed(); return;
    }
    let v; const t = TD.decode(data);
    try { v = t ? JSON.parse(t) : undefined; } catch (e) { v = t; }
    if (v === undefined) values.delete(topic); else values.set(topic, v);
    changed();
  }

  async function connect() {
    if (closed) return;
    modeKey.connecting = true; changed(true);
    try {
      client = await connectTo({ url: opt.url, user: opt.user, password: opt.password, clientId: "sg-hus-" + Math.random().toString(36).slice(2, 10),
        onMessage: message, onClose: () => lost() });
      attempt = 0; Object.assign(modeKey, { contact: true, connecting: false, error: "", again: false });
      const id = Math.random().toString(36).slice(2, 10);
      await client.subscribe([`${disc}/+/+/+/config`, `${disc}/+/+/config`, `${base}/+`, `${base}/+/availability`, `${base}/bridge/state`, LOW + "+", CONTROLLABLE, `sg-hus/${house}/redo/${id}`]);
      client.publish(`sg-hus/${house}/redo/${id}`, "1");   // kommer tillbaka efter alla behållna meddelanden (samma anslutning, i ordning)
      const rk = readyDone; setTimeout(() => rk(), 5000);   // en broker som inte ekar: vänta högst 5 s
      await ready;
      modeKey.since = null; changed(true);
    } catch (e) {
      Object.assign(modeKey, { contact: false, connecting: false, error: e instanceof MqttError ? e.message : "Kunde inte ansluta till brokern: " + (e && e.message) });
      changed(true);
      modeKey.again = !(e && (e.code === "adress" || e.code === "inlogg"));   // samma fel igen om vi försöker: vänta på ny inställning
      if (!modeKey.again) { changed(true); return; }
      changed(true);
      again();
    }
  }
  function lost() {
    if (closed) return;
    Object.assign(modeKey, { contact: false, connecting: false, since: modeKey.since || Date.now(), error: "" });
    newReady(); changed(true); again();
  }
  function again() { clearTimeout(aboutT); attempt++; aboutT = setTimeout(connect, Math.min(30000, 2000 * 2 ** Math.min(attempt - 1, 4))); }   // 2, 4, 8, 16, 30 s

  const K = {
    type: "mqtt",
    get hass() { return hass; },
    can: Object.freeze({ historyLog: false, statistics: false, cameras: false, notices: false, services: false, get control() { return modeKey.control; }, storage: true, networkMap: false }),
    modeKey: () => Object.assign({}, modeKey),
    // F2b-1: slå på/av styrning för den här skärmen (bara om konfigen tillåter). Sparas lokalt, delas aldrig.
    assignControl(turnedOn) {
      if (!CONTROL_OK) return false;
      modeKey.control = !!turnedOn;
      try { if (turnedOn) localStorage.setItem(CONTROL_KEY, "1"); else localStorage.removeItem(CONTROL_KEY); } catch (e) { /* privat läge: gäller tills sidan laddas om */ }
      changed(true); return modeKey.control;
    },
    async readOut(keyName) {
      await first;   // vid start: vänta på första anslutningsförsöket i stället för att kasta direkt
      if (!modeKey.contact) throw new Error("Ingen kontakt med MQTT-brokern");
      await ready;
      const p = storage.get(keyName); return p ? clone(p.varde) : null;
    },
    async writeTo(keyName, varde) {
      if (!client || !modeKey.contact) throw new Error("Ingen kontakt med MQTT-brokern – inget sparades");
      if (!/^sg_[a-z0-9_]+$/.test(keyName) || /^sg_demo_/.test(keyName)) throw new Error("Ogiltig nyckel");
      await ready;
      const g = storage.get(keyName), p = { varde: clone(varde), ver: ((g && g.ver) || 0) + 1, of: sk(), t: Date.now() };
      client.publish(LOW + keyName, varde === null || varde === undefined ? "" : JSON.stringify(p), true);
      if (varde === null || varde === undefined) storage.delete(keyName); else storage.set(keyName, p);
      notify(keyName);
    },
    async version(keyName) { const g = storage.get(keyName); return g ? { "": g.ver || 0 } : {}; },
    async keys() { await ready; return [...storage.keys()]; },
    canWriteTo: () => modeKey.contact,
    follow(keyName, cb) {
      if (!follower.has(keyName)) follower.set(keyName, new Set());
      follower.get(keyName).add(cb);
      ready.then(() => cb(storage.has(keyName) ? clone(storage.get(keyName).varde) : null));
      return () => { const s = follower.get(keyName); if (s) s.delete(cb); };
    },
    networkMap: () => Promise.reject(new ExistsWithHA("Zigbee-nätets karta")),
    listen(cb) { listener.add(cb); return () => listener.delete(cb); },
    close() { closed = true; clearTimeout(aboutT); if (client) client.close(); },
    // för provsidan: antal ämnen och discovery-poster
    tally: () => ({ config: config.size, values: values.size, storage: storage.size }),
  };
  hass = build();
  const first = connect();
  return K;
}
