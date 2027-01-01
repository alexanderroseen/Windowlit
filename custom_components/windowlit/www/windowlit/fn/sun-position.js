// Where the sun stands, by itself: the quick card and the time strip read it without bringing the 3D view (sun.js).
const ROW = Math.PI / 180;

export function sunMode(d, lat, lon) {
  const n = d.getTime() / 86400000 + 2440587.5 - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * ROW;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * ROW, eps = (23.439 - 0.0000004 * n) * ROW;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24, H = (gmst * 15 + lon) * ROW - ra, phi = lat * ROW;
  const el = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
  return { elev: el / ROW, az: ((az / ROW) % 360 + 360) % 360 };
}

export function sunGeo(data, hass) {
  const g = (data && data.surroundings && data.surroundings.geo) || {};
  if (Number.isFinite(g.lat) && Number.isFinite(g.lon)) return g;
  const c = (hass && hass.config) || {}, lat = c.latitude, lon = c.longitude;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { ...g, lat, lon };
}
