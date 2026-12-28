import { number, roomFacts } from "./room-facts.js";
import { tempC, windMs } from "./home-units.js";
import { weatherSource, precipitation } from "./weather-state.js";
import { LIMITS } from "./system/day.js";

// Bolton (1980), The Computation of Equivalent Potential Temperature, Eq. 10,
// doi:10.1175/1520-0493(1980)108<1046:TCOEPT>2.0.CO;2. Saturation pressure
// over liquid water (hPa), then the ideal gas law with Rv = 461.5 J/(kg K).
export function waterContent(c, rh) {
  const saturated = 6.112 * Math.exp(17.67 * c / (c + 243.5));
  return 1000 * rh * saturated / (461.5 * (c + 273.15)); // g/m³, % cancels hPa → Pa
}

const fresh = (s, now) => {
  if (!s || !s.state || ["unavailable","unknown"].includes(s.state)) return false;
  const age = now - Date.parse(s.last_reported || s.last_updated);
  return age >= 0 && age <= 30 * 60000;
};
const percent = rh => rh > 0 && rh <= 100;
const temperature = (h,s,v) => {
  const u = s.attributes?.temperature_unit || s.attributes?.unit_of_measurement || h.config?.unit_system?.temperature;
  return number(v) != null && ["°C","°F","K"].includes(u) ? tempC(h,s,v) : NaN;
};

function exposed(h, weather, windows) {
  const a = weather.attributes;
  const speed = Math.max(windMs(h,a) || 0,windMs(h,a,a.wind_gust_speed ?? 0) || 0);
  if (speed < 5) return false;
  const from = number(a.wind_bearing);
  // No reliable facade direction? Do not recommend opening in strong wind.
  if (!windows.length || from == null || speed >= 12) return true;
  return windows.some(s => {
    const bearing = number(s.attributes.azimuth);
    return bearing == null || Math.cos((from-bearing)*Math.PI/180) >= Math.SQRT1_2;
  });
}

/** Read the same room sensors as the air page. No commands, notifications or history. */
export function airOut(h, rooms, now = Date.now()) {
  const id = weatherSource(h), w = h.states?.[id], a = w?.attributes;
  if (!a || !fresh(w,now) || precipitation(w.state) || ["exceptional","lightning"].includes(w.state) ||
      number(a.precipitation) > 0 || number(a.precipitation_intensity) > 0) return null;
  for (const [key,s] of Object.entries(h.states)) {
    const kind = s?.attributes?.device_class;
    if (kind === "precipitation" && key.startsWith("binary_sensor.") && s.state === "on") return null;
    if (kind === "precipitation_intensity" && fresh(s,now) && number(s.state) > 0) return null;
  }
  const outside = temperature(h,w,a.temperature), rh = number(a.humidity);
  if (!(outside > -15 && outside <= 50 && percent(rh))) return null;
  const water = waterContent(outside,rh);
  let best = null;
  for (const room of rooms) {
    const humidity = h.states[room.humidity], damp = number(humidity?.state);
    if (!fresh(humidity,now) || humidity.attributes?.unit_of_measurement !== "%" ||
        !percent(damp) || damp <= LIMITS.humidity.damp) continue;
    const facts = roomFacts(h,room.id), sensor = facts.temperature?.entity, s = h.states[sensor];
    if (!fresh(s,now)) continue;
    const inside = temperature(h,s,sensor.startsWith("climate.") ? s.attributes.current_temperature : s.state);
    if (!(inside >= 5 && inside <= 40)) continue;
    const windows = [...facts.openings,...facts.covers].map(x=>h.states[x.entity])
      .filter(x=>["window","opening"].includes(x.attributes?.device_class));
    if (windows.some(x=>!["off","closed"].includes(x.state)) || exposed(h,w,windows)) continue;
    const content = waterContent(inside,damp), gain = content-water;
    // Require a margin beyond small sensor fluctuations. Rank by water removed
    // per cubic metre of exchanged air, not by relative humidity alone.
    if (gain < 2 || (best && gain <= best.gain)) continue;
    best = { room, damp, gain, content, water, brief:outside <= 0, sensors:[room.humidity,sensor], weather:id };
  }
  return best;
}
