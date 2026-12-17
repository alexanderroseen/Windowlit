// originalhuset: sol per växt. Solens bana (NOAA:s förenklade formler) + höjdkartan skugga.json (hus/skugga.py:
// 3D-modellen, modellens träd och grannhusen ur OSM). Riktningen mot verkligheten kommer från geo.json (hus/geo.py).
// Resultat = timmar direkt sol per dag, beräknat var 10:e minut på utvalda dagar. Träd räknas som helt täta.
const RAD = Math.PI / 180;

export function solpos(t, lat, lon) {   // t = Date; -> {hojd, az} i grader (az kompass, 0 = norr)
  const jd = t.getTime() / 86400000 + 2440587.5, n = jd - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * RAD;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, eps = (23.439 - 0.0000004 * n) * RAD;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dek = Math.asin(Math.sin(eps) * Math.sin(lam));
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24, lst = (gmst * 15 + lon) * RAD, ha = lst - ra;
  const fi = lat * RAD;
  const hojd = Math.asin(Math.sin(fi) * Math.sin(dek) + Math.cos(fi) * Math.cos(dek) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dek) * Math.cos(fi) - Math.sin(fi) * Math.cos(ha));
  return { hojd: hojd / RAD, az: ((az / RAD) + 360) % 360 };
}

export function hojdkarta(j) {
  const bin = atob(j.data), a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return { ...j, a };
}

function hojd(hk, x, y) {
  const i = Math.floor((x - hk.x0) / hk.steg), j = Math.floor((y - hk.y0) / hk.steg);
  if (i < 0 || j < 0 || i >= hk.w || j >= hk.h) return 0;
  return hk.a[j * hk.w + i] / 10;
}

// kompassriktning -> riktning i modellens meter (x höger, y nedåt), se hus/geo.py
function riktning(geo, az) {
  const c = Math.cos(geo.rot), s = Math.sin(geo.rot), de = Math.sin(az * RAD), dn = Math.cos(az * RAD);
  return [de * c + dn * s, -(-de * s + dn * c)];
}

function iSol(hk, geo, x, y, sol, start) {
  if (sol.hojd <= 0.5) return false;
  const [dx, dy] = riktning(geo, sol.az), tan = Math.tan(sol.hojd * RAD), max = Math.min(90, 26 / tan);
  for (let d = 0.75; d <= max; d += 0.5) {
    if (hojd(hk, x + dx * d, y + dy * d) > start + d * tan) return false;
  }
  return true;
}

const DAGAR = { maj: [5, 15], juni: [6, 21], juli: [7, 15], aug: [8, 15], sep: [9, 10] };

// {juni, sasong, perManad: {maj, juni, ...}} timmar direkt sol per dag; start = höjd över marken (m) som räknas
export function soltimmar(hk, geo, x, y, ar = new Date().getFullYear(), start = 0.5) {
  const ut = {};
  const egen = hojd(hk, x, y);
  if (egen > start + 1) start = egen;   // står i en krona eller på taket: räkna från toppen
  for (const [k, [m, d]] of Object.entries(DAGAR)) {
    let n = 0;
    for (let min = 0; min < 1440; min += 10) {
      const t = new Date(Date.UTC(ar, m - 1, d, 0, min));
      if (iSol(hk, geo, x, y, solpos(t, geo.lat0, geo.lon0), start)) n++;
    }
    ut[k] = Math.round((n * 10) / 6) / 10;
  }
  const v = Object.values(ut);
  return { juni: ut.juni, sasong: Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10, perManad: ut };
}

// Fri himmel (utan skugga) på samma dagar – för att visa hur mycket huset/träden tar
export function maxSol(geo, ar = new Date().getFullYear()) {
  const ut = {};
  for (const [k, [m, d]] of Object.entries(DAGAR)) {
    let n = 0;
    for (let min = 0; min < 1440; min += 10) if (solpos(new Date(Date.UTC(ar, m - 1, d, 0, min)), geo.lat0, geo.lon0).hojd > 0.5) n++;
    ut[k] = Math.round((n * 10) / 6) / 10;
  }
  return ut;
}
