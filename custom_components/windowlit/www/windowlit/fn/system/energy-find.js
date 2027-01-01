// Suggests what measures energy in the home. Home Assistant's own Energy dashboard comes first: there somebody has already said
// what is what. Without it the card looks for sensors by class and name, and says that it guessed.
import { t } from "../lang.js";
import { classOf, deviceOf, isEntity, isStat, okS, visible } from "./contract.js";
import { isApart, loadEnergyWords, says, wholeHome } from "./energy-words.js";
import { canAsk, hasList, isSpot, notBought } from "./price-list.js";
import { isPower, name, num, plain, watt } from "./units.js";

const WAIT_MS = 10000;
export const METER = /(^|_)(ams|han|elmatare|elmätare|power_meter|energy_meter|import|total_power|huset)(_|$)/i;
export const OUTWARD = /\b(export\w*|return\w*|produc\w*|feed ?in|inject\w*|sold|teruglever\w*|einspeis\w*|inmatning|utmatning|surplus)\b/, PHASE = /\b(l[123]|phase|fas|fase) ?[123abc]?\b/;
export const SUN = /\b(solar|pv ?\d*|photovolt\w*|solcell\w*|solpanel\w*|solel|solstrom)\b/, NOT_SUN = /\b(lamp\w*|light\w*|garden|forecast|radiation|irradiance|prognos\w*)\b/;
export const STORE = /\b(home ?battery|house ?battery|battery ?storage|powerwall|hembatteri\w*|husbatteri\w*|hausbatterie|batteriespeicher|thuisbatterij|ess)\b/;
const PRICE_UNIT = /\/\s*kWh$/i, NOT_PRICE = /\b(export|sell|sold|compensation|fee|tax|avgift|skatt|natavgift|average|mean|median|min|max|lowest|highest|gas)\b/, NOT_NOW = /\b(next|previous|last)\b/, WEIGHT = /^(k?g|lbs?)(CO2\w*)?\s*\//;   // grams of carbon dioxide per kWh are no price

/** Solar panels or a home battery, by name. The lists above go first; what the home calls them in its own language (energy-words.js) counts only where they find nothing. */
const sunny = (n) => SUN.test(n) && !NOT_SUN.test(n) && !says("notSun", n), sunnyToo = (n) => says("sun", n) && !NOT_SUN.test(n) && !says("notSun", n) && !isApart(n);
export const isSun = (n) => sunny(n) || sunnyToo(n), isStore = (n) => STORE.test(n) || says("store", n);

/** The sensor with the price of electricity now. One whose prices are known hour by hour goes before one that only has a number. */
export function findPrice(h) {
  const S = h.states || {}, R = h.entities || {}, sensors = Object.keys(S).filter((e) => e.startsWith("sensor.") && visible(R[e])), said = (e) => plain(e, name(h, e));
  const l = sensors.filter((e) => { const u = S[e].attributes.unit_of_measurement || ""; return PRICE_UNIT.test(u) && !WEIGHT.test(u) && num(S[e]) != null && !NOT_PRICE.test(said(e)) && !notBought(h, e); }), now = l.filter((e) => !NOT_NOW.test(said(e)));
  const whole = (e) => !(/^(frank_energie|pvpc_hourly_pricing)$/.test((R[e] || {}).platform) && isSpot(h, S[e]));   // these have the price of the exchange and what is paid, with a list each
  return sensors.find((e) => S[e].attributes.current_price != null) || now.find((e) => (hasList(h, S[e]) || canAsk(h, e)) && whole(e)) || now.find((e) => hasList(h, S[e]) || canAsk(h, e)) || now[0] || l[0]
    || sensors.find((e) => Array.isArray(S[e].attributes.prices_today) && hasList(h, S[e])) || null;   // ENTSO-e, when only the sensor with the list is there
}

/** The Energy dashboard: { state: "ok" | "missing" | "unreadable" | "unsupported", prefs }. Reading it does not take an administrator. */
export async function readPrefs(h, wait = WAIT_MS) {
  if (!h || !h.callWS || h.mqtt) return { state: "unsupported", prefs: null };
  let timer;
  try {
    const prefs = await Promise.race([h.callWS({ type: "energy/get_prefs" }), new Promise((_, no) => { timer = setTimeout(() => no(new Error("timeout")), wait); })]);
    return prefs ? { state: "ok", prefs } : { state: "missing", prefs: null };
  } catch (e) { return { state: h.demo || (e && (e.code === "not_found" || e.code === "unknown_command")) ? "missing" : "unreadable", prefs: null }; }
  finally { clearTimeout(timer); }
}

const LEGACY = { electricity: { meter: "grid", production: "solar", storage: "battery", home: "home" }, gas: { meter: "gas" }, water: { meter: "water" }, heat: { meter: "heat" } };
const list = (...a) => a.flat().filter((x) => typeof x === "string" && x);
/** One form for the three ways Home Assistant has written a source: flow_from/flow_to (until 2025), type (2026) and resource + type (after that).
 *  rate is power sensors; inv counts with the opposite sign, so that they add up to: + in from the grid or out of the battery. */
export function panelSources(prefs) {
  const p = prefs || {}, raw = Array.isArray(p.energy_sources) ? p.energy_sources : (p.sources || []).map((k) => ({ ...k, type: (LEGACY[k.resource] || {})[k.type] }));
  return raw.filter((k) => k && k.type).map((k) => {
    const from = (k.flow_from || []).filter(Boolean), to = (k.flow_to || []).filter(Boolean), rate = [];
    for (const r of [k, ...(k.power || [])]) {
      const c = r.power_config || r.rate_config || {}, put = (inv, ...ids) => { for (const e of list(...ids)) rate.push(inv ? { e, inv: true } : { e }); };
      const before = rate.length;
      put(false, c.stat_rate_from, c.stat_rate_to_home, c.stat_rate_to_grid); put(true, c.stat_rate_inverted, c.stat_rate_to, c.stat_rate_from_grid, c.stat_rate_from_solar);
      if (rate.length === before) put(false, r.stat_rate || c.stat_rate);
    }
    const battery = k.type === "battery";
    return { kind: k.type, rate,
      from: list(k.stat_energy_from, from.map((x) => x.stat_energy_from), battery ? [k.stat_energy_to_home, k.stat_energy_to_grid] : []),
      to: list(k.stat_energy_to, to.map((x) => x.stat_energy_to), battery ? [k.stat_energy_from_grid, k.stat_energy_from_solar] : []),
      soc: list(k.stat_soc)[0] || null, price: list(k.entity_energy_price, from.map((x) => x.entity_energy_price))[0] || null };
  });
}
export const panelAppliances = (prefs) => (prefs && (prefs.device_consumption || (prefs.devices || []).filter((d) => d.resource === "electricity"))) || [];

/** The sensors of every device, read once for each search: with a hundred appliances the whole home would be read a hundred times. Forgotten at the next search, as a home can get more things in the same list. */
const perDevice = new WeakMap();
function sensorsOf(h, d) {
  let m = perDevice.get(h.entities);
  if (!m) { perDevice.set(h.entities, m = new Map()); for (const r of Object.values(h.entities)) if (r.device_id && r.entity_id.startsWith("sensor.")) { const l = m.get(r.device_id); if (l) l.push(r); else m.set(r.device_id, [r]); } }
  return m.get(d) || [];
}
/** The sensors of one class on the same device as a meter. */
function beside(h, e, cls, fits) {
  const d = isEntity(e) && deviceOf(h, e); if (!d) return [];
  return sensorsOf(h, d).filter((r) => visible(r) && h.states[r.entity_id] && classOf(h, r.entity_id) === cls && fits(plain(r.entity_id, name(h, r.entity_id)), h.states[r.entity_id])).map((r) => r.entity_id);
}
const first = (h, l) => l.find((e) => h.states[e].attributes.state_class === "measurement") || l[0] || null;
/** The meter's own power sensor. A meter that also sends electricity out usually has one for each way; one phase is never the whole house. */
const powerIn = (h, e) => first(h, beside(h, e, "power", (n, s) => isPower(s) && !OUTWARD.test(n) && !PHASE.test(n)));
const powerOut = (h, e) => first(h, beside(h, e, "power", (n, s) => isPower(s) && OUTWARD.test(n) && !PHASE.test(n)));
const powerAny = (h, e) => first(h, beside(h, e, "power", (n, s) => isPower(s) && !PHASE.test(n)));

export async function findEnergy(h) {
  if (h.entities) perDevice.delete(h.entities);
  const [{ state, prefs }] = await Promise.all([readPrefs(h), loadEnergyWords(h)]), S = h.states || {}, R = h.entities || {}, at = {}, parts = [], gone = [];
  const there = (e) => { if (isStat(e) || (isEntity(e) && S[e])) return true; if (e && !gone.includes(e)) gone.push(e); return false; };
  const add = (role, nameLabel, items, why) => {
    const p = at[role] || (at[role] = { role, nameLabel, itemList: [], more: {}, unsure: [], why }); if (!parts.includes(p)) parts.push(p);
    for (const x of items) { const { e, ...more } = x; if (p.itemList.includes(e)) continue; p.itemList.push(e); if (Object.keys(more).length) p.more[e] = more; }
  };
  const put = (role, nameLabel, items, why) => { const l = items.filter((x) => x && x.e && there(x.e)); if (l.length) add(role, nameLabel, l, why); return l.length; };
  const ids = (l) => l.map((e) => ({ e }));
  const PANEL = t(h, "the Energy dashboard"), NEAR = t(h, "the same device as the meter in the Energy dashboard"), GUESS = t(h, "its name – check that it is right");

  for (const k of panelSources(prefs)) {
    const rate = k.rate.filter((x) => isEntity(x.e));
    if (k.kind === "grid") {
      if (!put("total", t(h, "Power from the grid"), rate, PANEL)) {
        const i = k.from.map((e) => powerIn(h, e)).filter(Boolean), o = k.to.map((e) => powerOut(h, e)).filter(Boolean);
        if (i.length) put("total", t(h, "Power from the grid"), [...new Set(i)].map((e) => ({ e })).concat([...new Set(o)].filter((e) => !i.includes(e)).map((e) => ({ e, inv: true }))), NEAR);
      }
      put("gridIn", t(h, "Bought electricity"), ids(k.from), PANEL);
      put("gridOut", t(h, "Sold electricity"), ids(k.to), PANEL);
      if (k.price && !at.price) put("price", t(h, "Electricity price"), ids([k.price]), PANEL);
    } else if (k.kind === "solar") {
      if (!put("sun", t(h, "Solar panels"), rate, PANEL)) put("sun", t(h, "Solar panels"), ids(k.from.map((e) => powerAny(h, e)).filter(Boolean)), NEAR);
      put("sunEnergy", t(h, "Solar panels, energy"), ids(k.from), PANEL);
    } else if (k.kind === "battery") {
      if (!put("battery", t(h, "Home battery, charge"), ids(list(k.soc)), PANEL)) put("battery", t(h, "Home battery, charge"), ids(list(first(h, k.from.flatMap((e) => beside(h, e, "battery", () => true))))), NEAR);
      put("batteryPower", t(h, "Home battery, power"), rate, PANEL);
      put("batteryOut", t(h, "Out of the home battery"), ids(k.from), PANEL);
      put("batteryIn", t(h, "Into the home battery"), ids(k.to), PANEL);
    } else if (k.kind === "home") {
      put("house", t(h, "The whole house"), rate, PANEL);
      put("houseEnergy", t(h, "The whole house, energy"), ids(k.to), PANEL);
    } else if (k.kind === "gas") put("gas", t(h, "Gas"), ids(k.from), PANEL);
    else if (k.kind === "water") put("water", t(h, "Water"), ids(k.from), PANEL);
  }
  const apps = panelAppliances(prefs), inside = new Set(apps.map((x) => x.stat_consumption));
  put("appliances", t(h, "Appliances"), apps.map((x) => {
    const e = isEntity(x.stat_rate) && S[x.stat_rate] ? x.stat_rate : powerAny(h, x.stat_consumption) || x.stat_consumption, out = { e };
    if (x.name) out.n = String(x.name).slice(0, 60);
    if (x.stat_consumption && x.stat_consumption !== e) out.s = x.stat_consumption;
    if (x.included_in_stat && inside.has(x.included_in_stat)) out.sub = true;
    return out;
  }), t(h, "individual devices in the Energy dashboard"));
  const fromPanel = parts.length > 0;

  // Without the dashboard: look by class and name. Everything here is a guess and is said to be one.
  const power = Object.keys(S).filter((e) => e.startsWith("sensor.") && classOf(h, e) === "power" && isPower(S[e]) && visible(R[e]) && okS(S[e]));
  if (!at.total && !at.house) {
    const most = (l) => l.sort((a, b) => watt(S[b]) - watt(S[a]))[0], of = (e) => { const d = h.devices && h.devices[deviceOf(h, e)]; return plain(e, name(h, e), d && (d.name_by_user || d.name)); };
    const meter = (e) => METER.test(e.slice(7)) && !OUTWARD.test(plain(e)) && !PHASE.test(plain(e)) && !isApart(of(e)), m = most(power.filter((e) => S[e].attributes.state_class === "measurement" && meter(e)));
    if (m) put("total", t(h, "Power from the grid"), [{ e: m }], GUESS);
    else if (!Object.keys(S).some((e) => e.startsWith("sensor.") && classOf(h, e) === "power" && visible(R[e]) && !okS(S[e]) && meter(e))) {   // a meter that is silent now is still the meter
      const said = new Map(power.filter((e) => S[e].attributes.state_class === "measurement" && !isApart(of(e))).map((e) => [e, wholeHome(h, e)])), grid = most([...said.keys()].filter((e) => said.get(e) === "grid")), house = most([...said.keys()].filter((e) => said.get(e) === "house"));
      if (grid) put("total", t(h, "Power from the grid"), [{ e: grid }], GUESS); else if (house) put("house", t(h, "The whole house"), [{ e: house }], GUESS);
    }
  }
  if (!fromPanel) {
    const per = new Map(), home = [at.total, at.house].flatMap((p) => (p ? p.itemList : []));
    for (const is of [sunny, sunnyToo]) for (const e of per.size && is !== sunny ? [] : power) { if (is(plain(e, name(h, e))) && !home.includes(e)) { const d = deviceOf(h, e) || "-"; per.set(d, [...(per.get(d) || []), e]); } }
    for (const l of per.values()) { const whole = l.filter((e) => !/\d/.test(e)); put("sun", t(h, "Solar panels"), ids(whole.length ? whole.sort((a, b) => a.length - b.length).slice(0, 1) : l), GUESS); }
    const called = (e) => { const d = h.devices && h.devices[deviceOf(h, e)]; return plain(e, name(h, e), d && d.name, d && d.model); }, levels = Object.keys(S).filter((e) => e.startsWith("sensor.") && classOf(h, e) === "battery" && visible(R[e]) && num(S[e]) != null);
    put("battery", t(h, "Home battery, charge"), ids(list(levels.find((e) => STORE.test(called(e))) || levels.find((e) => says("store", called(e))))), GUESS);
  }
  if (!at.price) {
    const p = findPrice(h);
    if (p) put("price", t(h, "Electricity price"), [{ e: p }], t(h, "a sensor with an electricity price"));
  }
  const usable = parts.some((p) => p.role !== "price");
  return { source: fromPanel ? "panel" : "search", panel: state === "ok" && !fromPanel ? "empty" : state, parts, sources: [], gone, empty: usable ? null : noEnergy(h, state) };
}
/** Nothing that measures energy: what is missing and what to do about it. */
export function noEnergy(h, state) {
  if (h && h.mqtt) return { text: t(h, "Energy requires Home Assistant."), todo: t(h, "MQTT mode shows your Zigbee devices.") };
  if (state === "unreadable") return { text: t(h, "The Energy dashboard could not be read."), todo: t(h, "Try again in a while.") };
  return { text: t(h, "No electricity meter found in Home Assistant."), todo: t(h, "Add the meter to the Energy dashboard in Home Assistant and the card finds it.") };
}
