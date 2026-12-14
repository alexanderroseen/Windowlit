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
import { anslut, MqttFel } from "./mqtt-ws.js";
export { klartextAdress } from "./mqtt-ws.js";

export class FinnsMedHA extends Error { constructor(vad) { super(`${vad || "Det här"} finns med Home Assistant.`); this.kod = "finns_med_ha"; } }
export class StyrFel extends Error { constructor(t, kod = "styr") { super(t); this.kod = kod; } }   // klartext som Styr visar i kvittot
const DOMANER = new Set(["light", "switch", "sensor", "binary_sensor", "lock", "cover", "fan", "climate", "number", "select", "text", "valve"]);
const TD = new TextDecoder();
const klon = (v) => (v === undefined || v === null ? null : JSON.parse(JSON.stringify(v)));
// HA:s slugify (util/__init__.py slugify): diakritiska tecken bort, allt annat än a–z/0–9 blir "_"
export const slug = (s) => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "okand";
const FALT = /value_json(?:\.(\w+)|\["([^"]+)"\]|\['([^']+)'\])/;
const falt = (mall) => { const m = FALT.exec(mall || ""); return m ? m[1] || m[2] || m[3] : null; };
// Färgrymd som HA (color_xy_brightness_to_RGB / hs till rgb vid full ljusstyrka).
function xyTillRgb(x, y) {
  const Y = 1, X = (x / y) * Y, Z = ((1 - x - y) / y) * Y;
  const g = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  let rgb = [X * 1.656492 - Y * 0.354851 - Z * 0.255038, -X * 0.707196 + Y * 1.655397 + Z * 0.036152, X * 0.051713 - Y * 0.121364 + Z * 1.01153].map((v) => Math.max(0, g(v)));
  const m = Math.max(1, ...rgb);   // som HA: skala bara ned
  return rgb.map((v) => Math.round((v / m) * 255));
}
function hsTillRgb(h, s) {
  s = Math.max(0, Math.min(100, s)) / 100;
  const f = (n) => { const k = (n + h / 60) % 6; return 1 - s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)].map((v) => Math.round(v * 255));
}
const lika = (a, b) => a !== undefined && b !== undefined && String(a).toLowerCase() === String(b).toLowerCase();

export function mqttKalla(opt = {}) {
  const bas = opt.bas || "zigbee2mqtt", disc = opt.discovery || "homeassistant", hus = slug(opt.hus || "hus"), skarm = opt.skarm || (() => "");
  const LAG = `sg-hus/${hus}/lagring/`;
  const konfig = new Map();      // discovery-ämne → config
  const varden = new Map();      // ämne → senaste JSON (eller text)
  const lagring = new Map();     // nyckel → { varde, ver, av, t }
  const foljare = new Map(), lyssnare = new Set();
  // F2b-1: styrprefix ("sgstyr/" hos originalhuset, annars Zigbee2MQTT direkt). Nyckeln per skärm och hus; bara "1" slår på.
  const STYR_OK = opt.styr !== false, PREFIX = String(opt.styrprefix || bas + "/").replace(/\/?$/, "/"), STYR_NYCKEL = `sg_mqtt_styr_${hus}`;
  const lasStyr = () => { try { return STYR_OK && localStorage.getItem(STYR_NYCKEL) === "1"; } catch (e) { return false; } };
  const lage = { typ: "mqtt", url: opt.url || "", kontakt: false, ansluter: true, sedan: null, fel: "", enheter: 0, styra: lasStyr(), kanStyra: STYR_OK };
  const styrInfo = new Map();    // entity_id → { dom, c } (discovery-posten) för callService
  const STYRBARA = "sg-hus/styrbara"; let styrbara = null;   // F2b-1a: Set eller null = okänt
  let klient = null, redo = null, redoKlar = null, stangd = false, forsok = 0, omT = null, hass = null, ritaT = null;

  const nyRedo = () => { redo = new Promise((ok) => { redoKlar = ok; }); };
  nyRedo();
  const sk = () => String(typeof skarm === "function" ? skarm() : skarm).slice(0, 40);
  const meddela = (nyckel) => { const v = lagring.has(nyckel) ? klon(lagring.get(nyckel).varde) : null; for (const cb of foljare.get(nyckel) || []) setTimeout(() => cb(klon(v)), 0); };

  // ---------- hass-vyn ----------
  function unikaKarta() {   // unique_id → entity_id ur sg_unika (tvilling v3: { entity_id: { unique_id } } eller kopian: { entity_id: unique_id })
    const u = lagring.get("sg_unika"), ut = new Map();
    for (const [e, v] of Object.entries((u && u.varde) || {})) { const id = typeof v === "string" ? v : v && v.unique_id; if (id && /^[a-z_]+\.[a-z0-9_]+$/.test(e)) ut.set(id, e); }
    return ut;
  }
  function tillgang(c) {
    if (!lage.kontakt) return false;
    const lista = Array.isArray(c.availability) ? c.availability : c.availability_topic ? [{ topic: c.availability_topic }] : [];
    if (!lista.length) return true;
    const ok = lista.map((a) => { const v = varden.get(a.topic); const s = v && typeof v === "object" ? v.state : v; return s === undefined ? true : lika(s, a.payload_available || "online"); });
    return c.availability_mode === "any" ? ok.some(Boolean) : ok.every(Boolean);
  }
  // F2a-4: lampans färg som HA visar den (kortets sken använder color_mode, color_temp_kelvin, rgb_color, min/max kelvin).
  function ljusAttr(c, p, attr) {
    const mired = (m) => (+m > 0 ? Math.round(1e6 / +m) : undefined);
    if (c.min_mireds) attr.max_color_temp_kelvin = mired(c.min_mireds);
    if (c.max_mireds) attr.min_color_temp_kelvin = mired(c.max_mireds);
    if (c.min_kelvin) attr.min_color_temp_kelvin = +c.min_kelvin;
    if (c.max_kelvin) attr.max_color_temp_kelvin = +c.max_kelvin;
    if (!p || typeof p !== "object" || !lika(p.state, "ON")) return;   // som HA: släckt lampa har ingen färg
    const f = p.color && typeof p.color === "object" ? p.color : null, lagen = c.supported_color_modes || [];
    let mode = p.color_mode || (f && (f.x != null || f.hue != null) ? (f.x != null ? "xy" : "hs") : p.color_temp != null ? "color_temp" : lagen.length === 1 ? lagen[0] : null);   // okänd färg: hellre inget läge än fel
    if (mode === "color_temp" && p.color_temp != null) attr.color_temp_kelvin = mired(p.color_temp);
    else if ((mode === "xy" || mode === "hs") && f) {
      if (f.x != null && f.y > 0) { attr.xy_color = [+f.x, +f.y]; attr.rgb_color = xyTillRgb(+f.x, +f.y); }
      if (f.hue != null && f.saturation != null) { attr.hs_color = [+f.hue, +f.saturation]; if (!attr.rgb_color) attr.rgb_color = hsTillRgb(+f.hue, +f.saturation); }
    }
    if (mode) attr.color_mode = mode;
  }
  function tillstand(dom, c, p) {
    if (p === undefined) return "unknown";
    if (dom === "light" && (c.schema === "json" || typeof p === "object")) return p && p.state !== undefined ? (lika(p.state, "ON") ? "on" : "off") : "unknown";
    const f = falt(c.value_template), v = f ? (p && typeof p === "object" ? p[f] : undefined) : p;
    if (v === undefined || v === null || v === "") return "unknown";
    if (dom === "binary_sensor" || dom === "switch" || dom === "fan" || dom === "light") return lika(v, c.payload_on !== undefined ? c.payload_on : "ON") || v === true ? "on" : "off";
    if (dom === "lock") return lika(v, c.state_locked || "LOCKED") ? "locked" : lika(v, c.state_unlocked || "UNLOCKED") ? "unlocked" : String(v).toLowerCase();
    if (dom === "cover") return lika(v, c.state_open || "open") ? "open" : lika(v, c.state_closed || "closed") ? "closed" : String(v).toLowerCase();
    return typeof v === "object" ? JSON.stringify(v).slice(0, 255) : String(v);
  }
  function bygg() {
    const states = {}, entities = {}, devices = {}, unika = unikaKarta(), T = new Date().toISOString();
    styrInfo.clear();
    const om = (lagring.get("sg_omraden") || {}).varde || {}, rum = om.rum && typeof om.rum === "object" ? om.rum : {}, enhRum = om.enheter && typeof om.enheter === "object" ? om.enheter : {};
    const areas = {};
    for (const [id, a] of Object.entries(rum)) areas[id] = { area_id: id, name: String((a && a.namn) || id).slice(0, 80) };
    for (const [amne, c] of konfig) {
      const dom = amne.split("/")[1];
      if (!DOMANER.has(dom) || !c || !c.unique_id || c.enabled_by_default === false) continue;
      const d = c.device || {}, did = String((Array.isArray(d.identifiers) ? d.identifiers[0] : d.identifiers) || c.unique_id).slice(0, 120);
      if (!devices[did]) devices[did] = { id: did, name: String(d.name || did).slice(0, 120), name_by_user: null, model: d.model || "", manufacturer: d.manufacturer || "",
        area_id: enhRum[did] && areas[enhRum[did]] ? enhRum[did] : null, identifiers: [["mqtt", did]], via_device_id: d.via_device || null };
      let eid = unika.get(c.unique_id) || `${dom}.${slug(c.object_id || c.default_entity_id && c.default_entity_id.split(".")[1] || (d.name || "") + "_" + (c.name || ""))}`;
      if (!eid.startsWith(dom + ".") || (states[eid] && states[eid]._uid !== c.unique_id)) eid = `${dom}.${slug(c.unique_id)}`;   // krock: ett unikt namn hellre än att skriva över
      const namn = String([d.name, c.name].filter(Boolean).join(" ")).slice(0, 160);
      const p = c.state_topic ? varden.get(c.state_topic) : undefined, attr = { friendly_name: namn };
      for (const k of ["device_class", "unit_of_measurement", "state_class", "icon"]) if (c[k]) attr[k] = c[k];
      if (dom === "light" && p && typeof p === "object" && p.brightness !== undefined) attr.brightness = p.brightness;
      if (dom === "light" && Array.isArray(c.supported_color_modes)) attr.supported_color_modes = c.supported_color_modes;
      if (dom === "light") ljusAttr(c, p, attr);
      states[eid] = { entity_id: eid, state: tillgang(c) ? tillstand(dom, c, p) : "unavailable", attributes: attr, last_changed: T, last_updated: T };
      Object.defineProperty(states[eid], "_uid", { value: c.unique_id });
      if (c.command_topic) styrInfo.set(eid, { dom, c });
      entities[eid] = { entity_id: eid, unique_id: c.unique_id, platform: "mqtt", device_id: did, area_id: null, name: c.name || null, entity_category: c.entity_category || null, hidden_by: null, disabled_by: null };
    }
    lage.enheter = Object.keys(devices).length;
    const user = { id: "mqtt", name: "MQTT", is_admin: true };   // ändra lägen = skriva till brokern (kanSkriva följer kontakten, så flikarna hoppar inte vid ett kort avbrott); styra är en annan sak (bara visa)
    const callWS = async (m) => {
      if (m.type === "frontend/get_system_data") return { value: await K.lasa(m.key) };
      if (m.type === "frontend/set_system_data") { await K.skriva(m.key, m.value); return null; }
      if (/^history\//.test(m.type)) throw new FinnsMedHA("Historik");
      if (/^recorder\//.test(m.type)) throw new FinnsMedHA("Statistik");
      throw new FinnsMedHA();
    };
    const connection = {
      subscribeMessage(cb, msg) {
        if (msg && msg.type === "frontend/subscribe_system_data") return Promise.resolve(K.folj(msg.key, (v) => cb({ value: v })));
        return Promise.reject(new FinnsMedHA());
      },
    };
    return { states, entities, devices, areas, user, callWS, connection, language: "sv", mqtt: true, kan: K.kan, kallaLage: Object.assign({}, lage),
      callService: (d, t, data) => styr(states, d, t, data || {}), styrSparr: (eid) => sparrText(states, eid) };
  }

  // ---------- F2b-1: styrning ----------
  // HA:s tjänst → { amne, text }. Kastar StyrFel med klartext när det inte går (Styr visar texten i kvittot).
  const RE_SET = new RegExp("^" + bas.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "/([^/#+]+)/set$");
  function sparrText(states, eid) {
    const info = styrInfo.get(eid), m = info && RE_SET.exec(info.c.command_topic || "");
    if (!styrbara || !m || styrbara.has(m[1])) return "";
    return `${(states[eid] && states[eid].attributes.friendly_name) || eid} styrs bara från Home Assistant.`;
  }
  function kommando(states, eid, d, t, data) {
    const info = styrInfo.get(eid), namn = (states[eid] && states[eid].attributes.friendly_name) || eid;
    if (!info) throw new StyrFel(`${namn} går inte att styra via MQTT.`);
    const { dom, c } = info, m = RE_SET.exec(c.command_topic || "");
    if (!m || m[1] === "bridge") throw new StyrFel(`${namn} går inte att styra härifrån. Ändra det i Zigbee2MQTT eller Home Assistant.`);
    const sp = sparrText(states, eid); if (sp) throw new StyrFel(sp, "sparrad");
    const amne = PREFIX + m[1] + "/set", s = states[eid] ? states[eid].state : "unknown";
    if (d !== dom && d !== "homeassistant") throw new StyrFel(`${namn}: ${d}.${t} passar inte enheten.`);
    const vxl = (pa) => (t === "toggle" ? s !== "on" : pa);
    if (dom === "light") {
      if (c.schema !== "json") throw new StyrFel(`${namn} går inte att styra via MQTT.`);
      if (t === "turn_off" || (t === "toggle" && s === "on")) return { amne, text: JSON.stringify(Object.assign({ state: "OFF" }, data.transition != null ? { transition: +data.transition } : {})) };
      if (t !== "turn_on" && t !== "toggle") throw new StyrFel(`${namn}: ${t} går inte via MQTT.`);
      const p = { state: "ON" }, skala = +c.brightness_scale || 255;
      if (data.brightness != null) p.brightness = Math.round(Math.max(0, Math.min(255, +data.brightness)) * skala / 255);
      if (data.brightness_pct != null) p.brightness = Math.round(Math.max(0, Math.min(100, +data.brightness_pct)) * skala / 100);
      if (data.color_temp_kelvin != null) p.color_temp = Math.round(1e6 / Math.max(1000, +data.color_temp_kelvin));
      else if (data.kelvin != null) p.color_temp = Math.round(1e6 / Math.max(1000, +data.kelvin));
      else if (data.color_temp != null) p.color_temp = Math.round(+data.color_temp);
      if (Array.isArray(data.rgb_color)) p.color = { r: +data.rgb_color[0], g: +data.rgb_color[1], b: +data.rgb_color[2] };
      else if (Array.isArray(data.hs_color)) p.color = { hue: +data.hs_color[0], saturation: +data.hs_color[1] };
      else if (Array.isArray(data.xy_color)) p.color = { x: +data.xy_color[0], y: +data.xy_color[1] };
      if (data.transition != null) p.transition = +data.transition;
      return { amne, text: JSON.stringify(p) };
    }
    if (dom === "switch" || dom === "fan") {
      if (c.command_template) throw new StyrFel(`${namn} går inte att styra via MQTT.`);
      if (!["turn_on", "turn_off", "toggle"].includes(t)) throw new StyrFel(`${namn}: ${t} går inte via MQTT.`);
      const pa = vxl(t === "turn_on");
      return { amne, text: String(pa ? (c.payload_on != null ? c.payload_on : "ON") : (c.payload_off != null ? c.payload_off : "OFF")) };
    }
    if (dom === "lock") {
      const P = { lock: c.payload_lock || "LOCK", unlock: c.payload_unlock || "UNLOCK", open: c.payload_open || "OPEN" };
      if (!P[t]) throw new StyrFel(`${namn}: ${t} går inte via MQTT.`);
      return { amne, text: P[t] };
    }
    if (dom === "cover") {
      const P = { open_cover: c.payload_open || "OPEN", close_cover: c.payload_close || "CLOSE", stop_cover: c.payload_stop || "STOP" };
      if (t === "toggle") return { amne, text: s === "open" || s === "opening" ? P.close_cover : P.open_cover };
      if (P[t]) return { amne, text: P[t] };
      if (t === "set_cover_position" && data.position != null) {
        const m2 = RE_SET.exec(c.set_position_topic || c.command_topic);
        if (!m2 || m2[1] !== m[1]) throw new StyrFel(`${namn}: läget går inte att ställa via MQTT.`);
        return { amne, text: JSON.stringify({ position: Math.max(0, Math.min(100, Math.round(+data.position))) }) };
      }
      throw new StyrFel(`${namn}: ${t} går inte via MQTT.`);
    }
    throw new StyrFel(`${namn} går inte att styra via MQTT än.`);
  }
  async function styr(states, d, t, data) {
    if (!lage.styra) throw new StyrFel(lage.kanStyra ? "Bara visa: slå på styrning i raden överst." : "Bara visa: den här skärmen styr ingenting.", "bara_visa");
    if (!klient || !lage.kontakt) throw new StyrFel("Ingen kontakt med MQTT-brokern – inget skickades.");
    if (["scene", "script", "automation", "notify", "media_player", "climate"].includes(d)) throw new FinnsMedHA(d === "scene" ? "Scener" : d === "script" ? "Skript" : "Det här");
    const lista = [].concat(data.entity_id || []).map(String);
    if (!lista.length) throw new StyrFel("Ingen enhet angiven.");
    const extra = Object.assign({}, data); delete extra.entity_id;
    const ut = lista.map((e) => kommando(states, e, d, t, extra));   // alla eller ingen: fel i en stoppar innan något skickas
    for (const k of ut) klient.publicera(k.amne, k.text);
  }
  function andrad(nu) {
    if (ritaT && !nu) return;
    const gor = () => { ritaT = null; hass = bygg(); for (const cb of lyssnare) try { cb(hass); } catch (e) { console.error("mqtt-källan:", e); } };
    if (nu) { clearTimeout(ritaT); gor(); } else ritaT = setTimeout(gor, 150);   // tusentals behållna meddelanden vid start: rita om högst ~7 ggr/s
  }

  // ---------- meddelanden ----------
  function meddelande(amne, data) {
    if (amne === STYRBARA) {
      let p = null; try { p = data.length ? JSON.parse(TD.decode(data)) : null; } catch (e) { /* okänt */ }
      styrbara = p && p.prefix === PREFIX && Array.isArray(p.namn) ? new Set(p.namn.map(String)) : null;
      return;
    }
    if (amne.startsWith(LAG)) {
      const nyckel = amne.slice(LAG.length);
      if (!/^sg_[a-z0-9_]+$/.test(nyckel)) return;
      if (!data.length) lagring.delete(nyckel);
      else try { const p = JSON.parse(TD.decode(data)); if (p && typeof p === "object" && "varde" in p) lagring.set(nyckel, p); else return; } catch (e) { return; }
      meddela(nyckel);
      if (nyckel === "sg_unika" || nyckel === "sg_omraden") andrad();
      return;
    }
    if (amne.startsWith(`sg-hus/${hus}/redo/`)) { redoKlar(); return; }
    if (amne.startsWith(disc + "/")) {
      if (!amne.endsWith("/config")) return;
      if (!data.length) konfig.delete(amne);
      else try { const c = JSON.parse(TD.decode(data)); if (c && typeof c === "object") konfig.set(amne, c); } catch (e) { return; }
      andrad(); return;
    }
    let v; const t = TD.decode(data);
    try { v = t ? JSON.parse(t) : undefined; } catch (e) { v = t; }
    if (v === undefined) varden.delete(amne); else varden.set(amne, v);
    andrad();
  }

  async function koppla() {
    if (stangd) return;
    lage.ansluter = true; andrad(true);
    try {
      klient = await anslut({ url: opt.url, anvandare: opt.anvandare, losen: opt.losen, klientId: "sg-hus-" + Math.random().toString(36).slice(2, 10),
        onMeddelande: meddelande, onStang: () => tappad() });
      forsok = 0; Object.assign(lage, { kontakt: true, ansluter: false, fel: "", igen: false });
      const id = Math.random().toString(36).slice(2, 10);
      await klient.prenumerera([`${disc}/+/+/+/config`, `${disc}/+/+/config`, `${bas}/+`, `${bas}/+/availability`, `${bas}/bridge/state`, LAG + "+", STYRBARA, `sg-hus/${hus}/redo/${id}`]);
      klient.publicera(`sg-hus/${hus}/redo/${id}`, "1");   // kommer tillbaka efter alla behållna meddelanden (samma anslutning, i ordning)
      const rk = redoKlar; setTimeout(() => rk(), 5000);   // en broker som inte ekar: vänta högst 5 s
      await redo;
      lage.sedan = null; andrad(true);
    } catch (e) {
      Object.assign(lage, { kontakt: false, ansluter: false, fel: e instanceof MqttFel ? e.message : "Kunde inte ansluta till brokern: " + (e && e.message) });
      andrad(true);
      lage.igen = !(e && (e.kod === "adress" || e.kod === "inlogg"));   // samma fel igen om vi försöker: vänta på ny inställning
      if (!lage.igen) { andrad(true); return; }
      andrad(true);
      igen();
    }
  }
  function tappad() {
    if (stangd) return;
    Object.assign(lage, { kontakt: false, ansluter: false, sedan: lage.sedan || Date.now(), fel: "" });
    nyRedo(); andrad(true); igen();
  }
  function igen() { clearTimeout(omT); forsok++; omT = setTimeout(koppla, Math.min(30000, 2000 * 2 ** Math.min(forsok - 1, 4))); }   // 2, 4, 8, 16, 30 s

  const K = {
    typ: "mqtt",
    get hass() { return hass; },
    kan: Object.freeze({ historik: false, statistik: false, kameror: false, notiser: false, tjanster: false, get styra() { return lage.styra; }, lagring: true, natkarta: false }),
    lage: () => Object.assign({}, lage),
    // F2b-1: slå på/av styrning för den här skärmen (bara om konfigen tillåter). Sparas lokalt, delas aldrig.
    sattStyra(pa) {
      if (!STYR_OK) return false;
      lage.styra = !!pa;
      try { if (pa) localStorage.setItem(STYR_NYCKEL, "1"); else localStorage.removeItem(STYR_NYCKEL); } catch (e) { /* privat läge: gäller tills sidan laddas om */ }
      andrad(true); return lage.styra;
    },
    async lasa(nyckel) {
      await forsta;   // vid start: vänta på första anslutningsförsöket i stället för att kasta direkt
      if (!lage.kontakt) throw new Error("Ingen kontakt med MQTT-brokern");
      await redo;
      const p = lagring.get(nyckel); return p ? klon(p.varde) : null;
    },
    async skriva(nyckel, varde) {
      if (!klient || !lage.kontakt) throw new Error("Ingen kontakt med MQTT-brokern – inget sparades");
      if (!/^sg_[a-z0-9_]+$/.test(nyckel) || /^sg_demo_/.test(nyckel)) throw new Error("Ogiltig nyckel");
      await redo;
      const g = lagring.get(nyckel), p = { varde: klon(varde), ver: ((g && g.ver) || 0) + 1, av: sk(), t: Date.now() };
      klient.publicera(LAG + nyckel, varde === null || varde === undefined ? "" : JSON.stringify(p), true);
      if (varde === null || varde === undefined) lagring.delete(nyckel); else lagring.set(nyckel, p);
      meddela(nyckel);
    },
    async version(nyckel) { const g = lagring.get(nyckel); return g ? { "": g.ver || 0 } : {}; },
    async nycklar() { await redo; return [...lagring.keys()]; },
    kanSkriva: () => lage.kontakt,
    folj(nyckel, cb) {
      if (!foljare.has(nyckel)) foljare.set(nyckel, new Set());
      foljare.get(nyckel).add(cb);
      redo.then(() => cb(lagring.has(nyckel) ? klon(lagring.get(nyckel).varde) : null));
      return () => { const s = foljare.get(nyckel); if (s) s.delete(cb); };
    },
    natkarta: () => Promise.reject(new FinnsMedHA("Zigbee-nätets karta")),
    lyssna(cb) { lyssnare.add(cb); return () => lyssnare.delete(cb); },
    stang() { stangd = true; clearTimeout(omT); if (klient) klient.stang(); },
    // för provsidan: antal ämnen och discovery-poster
    rakna: () => ({ konfig: konfig.size, varden: varden.size, lagring: lagring.size }),
  };
  hass = bygg();
  const forsta = koppla();
  return K;
}
