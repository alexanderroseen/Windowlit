

import { connectTo, MqttError } from "./mqtt-ws.js";
import { say, why } from "../fn/lang.js";
export { plainTextAdress } from "./mqtt-ws.js";

export class ExistsWithHA extends Error { constructor(what) { super(say("{a} is only available with Home Assistant.", { a: what || say("This") })); this.code = "finns_med_ha"; } }
export class ControlError extends Error { constructor(t, code = "styr") { super(t); this.code = code; } }
const DOMAINS = new Set(["light", "switch", "sensor", "binary_sensor", "lock", "cover", "fan", "climate", "number", "select", "text", "valve"]);
const TD = new TextDecoder();
const clone = (v) => (v === undefined || v === null ? null : JSON.parse(JSON.stringify(v)));

export const slug = (s) => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "unknown";
const FIELD = /value_json(?:\.(\w+)|\["([^"]+)"\]|\['([^']+)'\])/;
const field = (template) => { const m = FIELD.exec(template || ""); return m ? m[1] || m[2] || m[3] : null; };

function xyToRgb(x, y) {
  const Y = 1, X = (x / y) * Y, Z = ((1 - x - y) / y) * Y;
  const g = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  let rgb = [X * 1.656492 - Y * 0.354851 - Z * 0.255038, -X * 0.707196 + Y * 1.655397 + Z * 0.036152, X * 0.051713 - Y * 0.121364 + Z * 1.01153].map((v) => Math.max(0, g(v)));
  const m = Math.max(1, ...rgb);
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
  // The words on the wire are English. Homes saved before 2026-12-23 have the Swedish ones: those topics and fields are still read, but no longer written.
  const LOW = `sg-hus/${house}/storage/`, LOW_OLD = `sg-hus/${house}/lagring/`, READY = `sg-hus/${house}/ready/`;
  const config = new Map();
  const values = new Map();
  const storage = new Map();   // per key the newest of the two topics
  const saved = { [LOW]: new Map(), [LOW_OLD]: new Map() };
  const follower = new Map(), listener = new Set();

  const CONTROL_OK = opt.styr !== false, PREFIX = String(opt.controlPrefix || base + "/").replace(/\/?$/, "/"), CONTROL_KEY = `sg_mqtt_styr_${house}`;
  const readControl = () => { try { return CONTROL_OK && localStorage.getItem(CONTROL_KEY) === "1"; } catch (e) { return false; } };
  const modeKey = { type: "mqtt", url: opt.url || "", contact: false, connecting: true, since: null, error: "", deviceList: 0, control: readControl(), canControl: CONTROL_OK };
  const controlInfo = new Map();
  const CONTROLLABLE = "sg-hus/controllable", CONTROLLABLE_OLD = "sg-hus/styrbara", lists = new Map(); let controllable = null;
  let client = null, ready = null, readyDone = null, closed = false, attempt = 0, aboutT = null, hass = null, drawT = null;

  const newReady = () => { ready = new Promise((ok) => { readyDone = ok; }); };
  newReady();
  const sk = () => String(typeof display === "function" ? display() : display).slice(0, 40);
  const notify = (keyName) => { const v = storage.has(keyName) ? clone(storage.get(keyName).value) : null; for (const cb of follower.get(keyName) || []) setTimeout(() => cb(clone(v)), 0); };

  /** One saved message with the old or the new field name; null when it is neither. */
  const envelope = (p) => (!p || typeof p !== "object" || Array.isArray(p) ? null : "value" in p ? p : "varde" in p ? { value: p.varde, ver: p.ver, of: p.of, t: p.t } : null);
  /** Chooses between the two topics of a key: most saves wins, then the latest, then the new topic. True when the choice changed. */
  function choose(keyName) {
    const a = saved[LOW].get(keyName), b = saved[LOW_OLD].get(keyName), n = (x) => Number(x) || 0, before = storage.get(keyName);
    const best = !a || !b ? a || b : (n(b.ver) - n(a.ver) || n(b.t) - n(a.t)) > 0 ? b : a;
    if (best) storage.set(keyName, best); else storage.delete(keyName);
    return best !== before;
  }

  function uniqueMap() {
    const u = storage.get("sg_unika"), out = new Map();
    for (const [e, v] of Object.entries((u && u.value) || {})) { const id = typeof v === "string" ? v : v && v.unique_id; if (id && /^[a-z_]+\.[a-z0-9_]+$/.test(e)) out.set(id, e); }
    return out;
  }
  function access(c) {
    if (!modeKey.contact) return false;
    const itemList = Array.isArray(c.availability) ? c.availability : c.availability_topic ? [{ topic: c.availability_topic }] : [];
    if (!itemList.length) return true;
    const ok = itemList.map((a) => { const v = values.get(a.topic); const s = v && typeof v === "object" ? v.state : v; return s === undefined ? true : equal(s, a.payload_available || "online"); });
    return c.availability_mode === "any" ? ok.some(Boolean) : ok.every(Boolean);
  }

  function lightAttr(c, p, attr) {
    const mired = (m) => (+m > 0 ? Math.round(1e6 / +m) : undefined);
    if (c.min_mireds) attr.max_color_temp_kelvin = mired(c.min_mireds);
    if (c.max_mireds) attr.min_color_temp_kelvin = mired(c.max_mireds);
    if (c.min_kelvin) attr.min_color_temp_kelvin = +c.min_kelvin;
    if (c.max_kelvin) attr.max_color_temp_kelvin = +c.max_kelvin;
    if (!p || typeof p !== "object" || !equal(p.state, "ON")) return;
    const f = p.color && typeof p.color === "object" ? p.color : null, modes = c.supported_color_modes || [];
    let mode = p.color_mode || (f && (f.x != null || f.hue != null) ? (f.x != null ? "xy" : "hs") : p.color_temp != null ? "color_temp" : modes.length === 1 ? modes[0] : null);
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
    const about = (storage.get("sg_omraden") || {}).value || {}, room = about.room && typeof about.room === "object" ? about.room : {}, enhRoom = about.deviceList && typeof about.deviceList === "object" ? about.deviceList : {};
    const areas = {};
    for (const [id, a] of Object.entries(room)) areas[id] = { area_id: id, name: String((a && a.nameLabel) || id).slice(0, 80) };
    for (const [topic, c] of config) {
      const dom = topic.split("/")[1];
      if (!DOMAINS.has(dom) || !c || !c.unique_id || c.enabled_by_default === false) continue;
      const d = c.device || {}, did = String((Array.isArray(d.identifiers) ? d.identifiers[0] : d.identifiers) || c.unique_id).slice(0, 120);
      if (!devices[did]) devices[did] = { id: did, name: String(d.name || did).slice(0, 120), name_by_user: null, model: d.model || "", manufacturer: d.manufacturer || "",
        area_id: enhRoom[did] && areas[enhRoom[did]] ? enhRoom[did] : null, identifiers: [["mqtt", did]], via_device_id: d.via_device || null };
      let eid = unique.get(c.unique_id) || `${dom}.${slug(c.object_id || c.default_entity_id && c.default_entity_id.split(".")[1] || (d.name || "") + "_" + (c.name || ""))}`;
      if (!eid.startsWith(dom + ".") || (states[eid] && states[eid]._uid !== c.unique_id)) eid = `${dom}.${slug(c.unique_id)}`;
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
    const user = { id: "mqtt", name: "MQTT", is_admin: true };
    const callWS = async (m) => {
      if (m.type === "frontend/get_system_data") return { value: await K.readOut(m.key) };
      if (m.type === "frontend/set_system_data") { await K.writeTo(m.key, m.value); return null; }
      if (/^history\//.test(m.type)) throw new ExistsWithHA("History");
      if (/^recorder\//.test(m.type)) throw new ExistsWithHA("Statistics");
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

  const RE_SET = new RegExp("^" + base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "/([^/#+]+)/set$");
  function interlockText(states, eid) {
    const info = controlInfo.get(eid), m = info && RE_SET.exec(info.c.command_topic || "");
    if (!controllable || !m || controllable.has(m[1])) return "";
    return say("{a} is only controlled from Home Assistant.", { a: (states[eid] && states[eid].attributes.friendly_name) || eid });
  }
  function command(states, eid, d, t, data) {
    const info = controlInfo.get(eid), nameLabel = (states[eid] && states[eid].attributes.friendly_name) || eid;
    if (!info) throw new ControlError(say("{a} cannot be controlled via MQTT.", { a: nameLabel }));
    const { dom, c } = info, m = RE_SET.exec(c.command_topic || "");
    if (!m || m[1] === "bridge") throw new ControlError(say("{a} cannot be controlled from here. Change it in Zigbee2MQTT or Home Assistant.", { a: nameLabel }));
    const sp = interlockText(states, eid); if (sp) throw new ControlError(sp, "sparrad");
    const topic = PREFIX + m[1] + "/set", s = states[eid] ? states[eid].state : "unknown";
    if (d !== dom && d !== "homeassistant") throw new ControlError(say("{a}: {b} does not fit the device.", { a: nameLabel, b: d + "." + t }));
    const vxl = (turnedOn) => (t === "toggle" ? s !== "on" : turnedOn);
    if (dom === "light") {
      if (c.schema !== "json") throw new ControlError(say("{a} cannot be controlled via MQTT.", { a: nameLabel }));
      if (t === "turn_off" || (t === "toggle" && s === "on")) return { topic, text: JSON.stringify(Object.assign({ state: "OFF" }, data.transition != null ? { transition: +data.transition } : {})) };
      if (t !== "turn_on" && t !== "toggle") throw new ControlError(say("{a}: {b} does not go via MQTT.", { a: nameLabel, b: t }));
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
      if (c.command_template) throw new ControlError(say("{a} cannot be controlled via MQTT.", { a: nameLabel }));
      if (!["turn_on", "turn_off", "toggle"].includes(t)) throw new ControlError(say("{a}: {b} does not go via MQTT.", { a: nameLabel, b: t }));
      const turnedOn = vxl(t === "turn_on");
      return { topic, text: String(turnedOn ? (c.payload_on != null ? c.payload_on : "ON") : (c.payload_off != null ? c.payload_off : "OFF")) };
    }
    if (dom === "lock") {
      const P = { lock: c.payload_lock || "LOCK", unlock: c.payload_unlock || "UNLOCK", open: c.payload_open || "OPEN" };
      if (!P[t]) throw new ControlError(say("{a}: {b} does not go via MQTT.", { a: nameLabel, b: t }));
      return { topic, text: P[t] };
    }
    if (dom === "cover") {
      const P = { open_cover: c.payload_open || "OPEN", close_cover: c.payload_close || "CLOSE", stop_cover: c.payload_stop || "STOP" };
      if (t === "toggle") return { topic, text: s === "open" || s === "opening" ? P.close_cover : P.open_cover };
      if (P[t]) return { topic, text: P[t] };
      if (t === "set_cover_position" && data.position != null) {
        const m2 = RE_SET.exec(c.set_position_topic || c.command_topic);
        if (!m2 || m2[1] !== m[1]) throw new ControlError(say("{a}: the mode cannot be set via MQTT.", { a: nameLabel }));
        return { topic, text: JSON.stringify({ position: Math.max(0, Math.min(100, Math.round(+data.position))) }) };
      }
      throw new ControlError(say("{a}: {b} does not go via MQTT.", { a: nameLabel, b: t }));
    }
    throw new ControlError(say("{a} cannot be controlled via MQTT yet.", { a: nameLabel }));
  }
  async function styr(states, d, t, data) {
    if (!modeKey.control) throw new ControlError(modeKey.canControl ? "View only: turn on control in the top row." : "View only: this screen controls nothing.", "bara_visa");
    if (!client || !modeKey.contact) throw new ControlError("No connection to the MQTT broker – nothing was sent.");
    if (["scene", "script", "automation", "notify", "media_player", "climate"].includes(d)) throw new ExistsWithHA(d === "scene" ? "Scenes" : d === "script" ? "Scripts" : "This");
    const itemList = [].concat(data.entity_id || []).map(String);
    if (!itemList.length) throw new ControlError("No device specified.");
    const extra = Object.assign({}, data); delete extra.entity_id;
    const out = itemList.map((e) => command(states, e, d, t, extra));
    for (const k of out) client.publish(k.topic, k.text);
  }
  function changed(now) {
    if (drawT && !now) return;
    const doIt = () => { drawT = null; hass = build(); for (const cb of listener) try { cb(hass); } catch (e) { console.error("the mqtt source:", e); } };
    if (now) { clearTimeout(drawT); doIt(); } else drawT = setTimeout(doIt, 150);
  }

  function message(topic, data) {
    if (topic === CONTROLLABLE || topic === CONTROLLABLE_OLD) {
      let p = null; try { p = data.length ? JSON.parse(TD.decode(data)) : null; } catch (e) {   }
      const names = p && p.prefix === PREFIX && [p.names, p.namn, p.nameLabel].find(Array.isArray);   // brokers set up earlier send "namn"
      if (names) lists.set(topic, new Set(names.map(String))); else lists.delete(topic);
      controllable = lists.get(CONTROLLABLE) || lists.get(CONTROLLABLE_OLD) || null;
      return;
    }
    const low = [LOW, LOW_OLD].find((x) => topic.startsWith(x));
    if (low) {
      const keyName = topic.slice(low.length);
      if (!/^(sg|fam)_[a-z0-9_]+$/.test(keyName)) return;
      if (!data.length) saved[low].delete(keyName);
      else try { const p = envelope(JSON.parse(TD.decode(data))); if (p) saved[low].set(keyName, p); else return; } catch (e) { return; }
      if (!choose(keyName)) return;
      notify(keyName);
      if (keyName === "sg_unika" || keyName === "sg_omraden") changed();
      return;
    }
    if (topic.startsWith(READY)) { readyDone(); return; }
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
      await client.subscribe([`${disc}/+/+/+/config`, `${disc}/+/+/config`, `${base}/+`, `${base}/+/availability`, `${base}/bridge/state`, LOW + "+", LOW_OLD + "+", CONTROLLABLE, CONTROLLABLE_OLD, READY + id]);
      client.publish(READY + id, "1");
      const rk = readyDone; setTimeout(() => rk(), 5000);
      await ready;
      modeKey.since = null; changed(true);
    } catch (e) {
      Object.assign(modeKey, { contact: false, connecting: false, error: e instanceof MqttError ? e.message : say("Could not connect to the broker: {a}", { a: why(e) }) });
      changed(true);
      modeKey.again = !(e && (e.code === "adress" || e.code === "inlogg"));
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
  function again() { clearTimeout(aboutT); attempt++; aboutT = setTimeout(connect, Math.min(30000, 2000 * 2 ** Math.min(attempt - 1, 4))); }

  const K = {
    type: "mqtt",
    get hass() { return hass; },
    can: Object.freeze({ historyLog: false, statistics: false, cameras: false, notices: false, services: false, get control() { return modeKey.control; }, storage: true, networkMap: false }),
    modeKey: () => Object.assign({}, modeKey),

    assignControl(turnedOn) {
      if (!CONTROL_OK) return false;
      modeKey.control = !!turnedOn;
      try { if (turnedOn) localStorage.setItem(CONTROL_KEY, "1"); else localStorage.removeItem(CONTROL_KEY); } catch (e) {   }
      changed(true); return modeKey.control;
    },
    async readOut(keyName) {
      await first;
      if (!modeKey.contact) throw new Error("No connection to the MQTT broker");
      await ready;
      const p = storage.get(keyName); return p ? clone(p.value) : null;
    },
    async writeTo(keyName, value) {
      if (!client || !modeKey.contact) throw new Error("No connection to the MQTT broker – nothing was saved");
      if (!/^(sg|fam)_[a-z0-9_]+$/.test(keyName) || /^sg_demo_/.test(keyName)) throw new Error("Invalid key");
      await ready;
      const g = storage.get(keyName), gone = value === null || value === undefined, p = { value: clone(value), ver: ((g && g.ver) || 0) + 1, of: sk(), t: Date.now() };
      if (gone && saved[LOW_OLD].has(keyName)) { client.publish(LOW_OLD + keyName, "", true); saved[LOW_OLD].delete(keyName); }   // first, or the old value would come back
      client.publish(LOW + keyName, gone ? "" : JSON.stringify(p), true);
      if (gone) saved[LOW].delete(keyName); else saved[LOW].set(keyName, p);
      choose(keyName);
      notify(keyName);
    },
    async version(keyName) { const g = storage.get(keyName); return g ? { "": g.ver || 0 } : {}; },
    async keys() { await ready; return [...storage.keys()]; },
    canWriteTo: () => modeKey.contact,
    follow(keyName, cb) {
      if (!follower.has(keyName)) follower.set(keyName, new Set());
      follower.get(keyName).add(cb);
      ready.then(() => cb(storage.has(keyName) ? clone(storage.get(keyName).value) : null));
      return () => { const s = follower.get(keyName); if (s) s.delete(cb); };
    },
    networkMap: () => Promise.reject(new ExistsWithHA("Zigbee network map")),
    listen(cb) { listener.add(cb); return () => listener.delete(cb); },
    close() { closed = true; clearTimeout(aboutT); if (client) client.close(); },

    tally: () => ({ config: config.size, values: values.size, storage: storage.size }),
  };
  hass = build();
  const first = connect();
  return K;
}
