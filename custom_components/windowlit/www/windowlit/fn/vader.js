// Väder (PLAN-3D fas 1): regn/snöfall, träd som rör sig i vinden, molnighet som dämpar solen och utetemperaturen på fasaden.
// Källa: weather.* (kortets konfig `vader:`, annars hus.json omgivning.vader, annars första weather.* i HA).
// Animation bara när det regnar/snöar eller blåser > 4 m/s, och aldrig vid reducerad rörelse (då bara text och temperatur).
import { THREE, esc, tal, IKON, data, textSkylt, nastaRuta, riktning, frigor, kallRuta } from "../oversikt.js";

export const VILLKOR = { "clear-night": "klart", cloudy: "mulet", exceptional: "ovanligt väder", fog: "dimma", hail: "hagel", lightning: "åska", "lightning-rainy": "åska och regn",
  partlycloudy: "halvklart", pouring: "skyfall", rainy: "regn", snowy: "snöfall", "snowy-rainy": "snöblandat regn", sunny: "sol", windy: "blåsigt", "windy-variant": "blåsigt och molnigt" };
const NEDERBORD = { rainy: "regn", pouring: "regn", "lightning-rainy": "regn", hail: "regn", snowy: "sno", "snowy-rainy": "sno" };
const MOLN = { cloudy: 0.9, fog: 0.9, rainy: 0.85, pouring: 0.95, snowy: 0.85, "snowy-rainy": 0.9, "lightning-rainy": 0.95, partlycloudy: 0.45, "windy-variant": 0.6 };
const STRECK = ["norr", "nordost", "öster", "sydost", "söder", "sydväst", "väster", "nordväst"];
const ANTAL = { low: 1200, medium: 2500, high: 5000 };
const lasProv = () => { try { return new URLSearchParams(location.search).get("sg_vader") || sessionStorage.getItem("sg_vader"); } catch (e) { return null; } };
export const BOX = { x0: -30, x1: 48, z0: -36, z1: 30, y0: -0.6, y1: 20 };

// takens höjd per ruta (0,25 m): snö och regn stannar på taket i stället för att falla genom huset (ägaren 2026-12-07, syntes i gåläget).
// Ur modellens takgrupp och allt som heter *tak* (förråd, lekstuga); rummen har minst sin takhöjd även om taket saknas.
const TR = 0.25, TW = Math.ceil((BOX.x1 - BOX.x0) / TR), TD = Math.ceil((BOX.z1 - BOX.z0) / TR);
export function takKarta(d) {
  const h = new Float32Array(TW * TD).fill(-Infinity), tak = new Set((d && d.grupper && d.grupper.tak) || []);
  const rutor = (x1, z1, x2, z2, f) => {
    const a = Math.max(0, Math.floor((x1 - BOX.x0) / TR)), b = Math.min(TW - 1, Math.floor((x2 - BOX.x0) / TR)), c = Math.max(0, Math.floor((z1 - BOX.z0) / TR)), e = Math.min(TD - 1, Math.floor((z2 - BOX.z0) / TR));
    for (let j = c; j <= e; j++) for (let i = a; i <= b; i++) { const y = f((i + 0.5) * TR + BOX.x0, (j + 0.5) * TR + BOX.z0), k = j * TW + i; if (y > h[k]) h[k] = y; }
  };
  for (const r of (d && d.rum) || []) if (r.box) rutor(r.box[0], r.box[1], r.box[2], r.box[3], () => d.takhojd || 2.4);
  for (const o of (d && d.objekt) || []) {
    if (!tak.has(o.n) && !/(^|_)tak(_|$)/.test(o.n)) continue;
    for (const { p, i: ind } of o.d || []) {
      const n = ind ? ind.length : p.length / 3, V = (t) => { const q = (ind ? ind[t] : t) * 3; return [p[q] / 100, p[q + 1] / 100, p[q + 2] / 100]; };
      for (let t = 0; t + 2 < n; t += 3) {
        const A = V(t), B = V(t + 1), C = V(t + 2), D = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]);
        if (Math.abs(D) < 1e-6) continue;   // lodrät yta
        rutor(Math.min(A[0], B[0], C[0]), Math.min(A[2], B[2], C[2]), Math.max(A[0], B[0], C[0]), Math.max(A[2], B[2], C[2]), (x, z) => {
          const u = ((B[2] - C[2]) * (x - C[0]) + (C[0] - B[0]) * (z - C[2])) / D, v = ((C[2] - A[2]) * (x - C[0]) + (A[0] - C[0]) * (z - C[2])) / D;
          return u < -0.01 || v < -0.01 || u + v > 1.01 ? -Infinity : u * A[1] + v * B[1] + (1 - u - v) * C[1];
        });
      }
    }
  }
  return h;
}
export const takVid = (h, x, z) => { const i = Math.floor((x - BOX.x0) / TR), j = Math.floor((z - BOX.z0) / TR); return i < 0 || j < 0 || i >= TW || j >= TD ? -Infinity : h[j * TW + i]; };

function msVind(v, enhet) {
  v = Number(v); if (!Number.isFinite(v)) return null;
  return /km/.test(enhet || "km/h") ? v / 3.6 : /mph/.test(enhet) ? v * 0.447 : v;
}

export default {
  start(ctx) {
    this.k = ctx.kort; this.rad = this.k._ovRad("vader");
    this.trad = this.samlaTrad();
    this.inne = document.createElement("span"); this.inne.className = "ovinne"; this.inne.style.display = "contents";
    this.kalla = kallRuta(); this.rad.append(this.inne, this.kalla);
    this.prova = document.createElement("span"); this.prova.className = "ovk"; this.prova.setAttribute("role", "group"); this.prova.setAttribute("aria-label", "Prova väder");
    this.rad.append(this.prova); this.oppnaProv = this.k._ovVik(this.rad, "Prova väder", this.prova);
    this.rad.addEventListener("click", (e) => { const b = e.target.closest("[data-vprov]"); if (b) this.prov(b.dataset.vprov); });
    this.provId = lasProv(); if (this.provId) this.lager().then(() => this.uppdatera(this.k._hass));   // N14 testläget: knapparna fylls i av fn/vaderlager.js
    this.uppdatera(this.k._hass);
  },
  entitet(h) {
    const c = this.k._config.vader || data(this.k).vader;
    if (c && h.states[c]) return c;
    return Object.keys(h.states).find((e) => e.startsWith("weather.")) || null;
  },
  uppdatera(h) {
    if (!h || !h.states || !this.k._scen) return;
    const id = this.entitet(h); let s = id && h.states[id];
    if (this.provId && this.vl) s = this.vl.provStat(this.provId, s);
    this.senS = s;
    if (!s || s.state === "unavailable" || s.state === "unknown") {
      this.inne.innerHTML = IKON.moln + '<span class="ovt">Väder: ingen väderinformation just nu.</span>'; this.html = null;
      this.kalla.satt(h, [{ vad: "Väder", id }]);
      this.satt(null); return;
    }
    const a = s.attributes, temp = Number(a.temperature), vind = msVind(a.wind_speed, a.wind_speed_unit), by = msVind(a.wind_gust_speed, a.wind_speed_unit);
    const fran = Number.isFinite(Number(a.wind_bearing)) ? STRECK[Math.round(((Number(a.wind_bearing) % 360) + 360) % 360 / 45) % 8] : "";
    const delar = [Number.isFinite(temp) ? `<b>Ute ${tal(temp)}°</b>` : "<b>Ute</b>", esc(VILLKOR[s.state] || s.state)];
    if (vind != null) delar.push(`vind ${tal(vind, 0)} m/s${fran ? " från " + fran : ""}${by != null && by > vind + 2 ? ` <span class="ovs">(byar ${tal(by, 0)})</span>` : ""}`);
    const html = IKON.moln + `<span class="ovt">${delar.join(" · ")}</span>`;
    if (html !== this.html) { this.inne.innerHTML = html; this.html = html; }
    this.kalla.satt(h, [{ vad: "Ute, väder och vind", id }]);
    this.satt({ villkor: s.state, temp, vind: vind || 0, bearing: Number(a.wind_bearing) || 0, moln: a.cloud_coverage != null ? Number(a.cloud_coverage) / 100 : MOLN[s.state] || 0 });
    if (this.vl) this.vl.uppdatera(h, id, s);
    else if (!this.vlT) this.vlT = setTimeout(() => this.lager().then(() => this.uppdatera(this.k._hass)), 2500);   // månen, frost, drivor och minnet efter starten
  },
  lager() { return (this.vlP ||= import("./vaderlager.js" + new URL(import.meta.url).search).then((m) => (this.vl = this.k ? m.lager(this, { BOX, takKarta, takVid }) : null))); },
  prov(id) {
    this.provId = id === "nu" ? null : id;
    try { if (this.provId) sessionStorage.setItem("sg_vader", this.provId); else sessionStorage.removeItem("sg_vader"); } catch (e) { /* privat läge */ }
    this.lager().then(() => this.uppdatera(this.k._hass));
  },
  satt(v) {
    const k = this.k, sig = v ? [v.villkor, Math.round(v.temp * 10), Math.round(v.vind), Math.round(v.bearing / 10), Math.round(v.moln * 20)].join("|") : "";
    if (sig === this.sig) return;
    this.sig = sig; this.v = v;
    const moln = v ? Math.min(1, Math.max(0, v.moln)) : 0;
    const vill = v ? v.villkor : null;   // N9 L6: ljuskäglor från strålkastare i snö/dimma (fn/ultraljus.js)
    if (moln !== (k._moln || 0) || vill !== (k._vaderVillkor || null)) { k._moln = moln; k._vaderVillkor = vill; k._tillamp(); }
    this.temperatur(v && Number.isFinite(v.temp) ? v.temp : null);
    const typ = v && !k._utanRorelse() ? NEDERBORD[v.villkor] || null : null;
    if (typ !== this.typ) { this.byggNederbord(typ); this.typ = typ; }
    if (v) { const r = riktning(k, (v.bearing + 180) % 360); this.drift = [r[0] * v.vind, r[1] * v.vind]; }
    this.svaj = !!(v && v.vind > 4 && !k._utanRorelse() && this.trad.length);
    if (!this.svaj) this.vila();
    this.senast = 0;
    k._ritaNu();
  },
  // utetemperaturen som skylt ovanför ytterdörren
  temperatur(t) {
    const k = this.k;
    if (t == null) { if (this.skylt) this.skylt.visible = false; return; }
    if (!this.skylt) {
      this.skylt = textSkylt([""], { bredd: 256, hojd: 110, skala: 1.5 });
      this.skylt.name = "vader_utetemperatur";
      const b = k._foremalBox("ytterdorr"), c = b ? b.getCenter(new THREE.Vector3()) : new THREE.Vector3(6, 1, 8);
      this.skylt.position.set(c.x, (b ? b.max.y : 2.1) + 0.9, c.z + 0.3);
      k._scen.add(this.skylt);
    }
    this.skylt.userData.rita([`${tal(t)}°`]);
    this.skylt.visible = true;
  },
  byggNederbord(typ) {
    const k = this.k;
    if (this.pts) { frigor(this.pts); this.pts = null; }
    if (!typ) return;
    const n = ANTAL[k._q] || 2500, sno = typ === "sno";
    this.tak = takKarta(k._data);
    const pos = new Float32Array(n * (sno ? 3 : 6)), fas = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = BOX.x0 + Math.random() * (BOX.x1 - BOX.x0), z = BOX.z0 + Math.random() * (BOX.z1 - BOX.z0), y0 = Math.max(BOX.y0, takVid(this.tak, x, z)), y = y0 + Math.random() * (BOX.y1 - y0);
      if (sno) pos.set([x, y, z], i * 3); else pos.set([x, y, z, x, y + 0.45, z], i * 6);
      fas[i] = Math.random() * 6.28;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const m = sno ? new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.9, depthWrite: false })
      : new THREE.LineBasicMaterial({ color: 0xb4c6e6, transparent: true, opacity: 0.45, depthWrite: false });
    this.pts = sno ? new THREE.Points(g, m) : new THREE.LineSegments(g, m);
    this.pts.name = sno ? "vader_sno" : "vader_regn"; this.pts.frustumCulled = false; this.pts.renderOrder = 7;
    this.pts.userData = { sno, fas };
    k._scen.add(this.pts);
  },
  // träden: alla nät för trad_<n>_*, med stammens fot som vridpunkt (skjuvning – ingen ny geometri)
  samlaTrad() {
    const per = new Map();
    for (const [n, ms] of Object.entries(this.k._meshPerNamn || {})) {
      const m = /^trad_(\d+)_/.exec(n); if (!m) continue;
      const t = per.get(m[1]) || { ms: [], y0: Infinity, h: 0 };
      for (const x of ms) { t.ms.push(x); const b = new THREE.Box3().setFromObject(x); t.y0 = Math.min(t.y0, b.min.y); t.h = Math.max(t.h, b.max.y); }
      per.set(m[1], t);
    }
    return [...per.values()].map((t, i) => Object.assign(t, { fas: i * 1.7, h: Math.max(1, t.h - t.y0) }));
  },
  vila() {
    for (const t of this.trad) for (const m of t.ms) if (!m.matrixAutoUpdate) { m.matrixAutoUpdate = true; m.updateMatrix(); }
  },
  tidpunkt(nu) {
    const k = this.k, yr = this.vl && this.vl.yr; if (!k._scen || (!this.pts && !this.svaj && !yr)) return;
    const dt = this.senast ? Math.min(0.1, (nu - this.senast) / 1000) : 0; this.senast = nu;
    const [dx, dz] = this.drift || [0, 0];
    if (this.pts && dt) {
      const p = this.pts.geometry.attributes.position, a = p.array, { sno, fas } = this.pts.userData, n = fas.length, W = BOX.x1 - BOX.x0, D = BOX.z1 - BOX.z0;
      const fall = sno ? 1.1 : 9, drift = sno ? 0.5 : 0.25, t = nu / 1000;
      for (let i = 0; i < n; i++) {
        const j = i * (sno ? 3 : 6);
        let x = a[j] + (dx * drift + (sno ? Math.sin(t * 1.3 + fas[i]) * 0.25 : 0)) * dt, y = a[j + 1] - fall * dt, z = a[j + 2] + (dz * drift + (sno ? Math.cos(t * 1.1 + fas[i]) * 0.25 : 0)) * dt;
        if (y < BOX.y0) y += BOX.y1 - BOX.y0;
        if (x < BOX.x0) x += W; else if (x > BOX.x1) x -= W;
        if (z < BOX.z0) z += D; else if (z > BOX.z1) z -= D;
        if (y < takVid(this.tak, x, z)) y = BOX.y1 - Math.random() * 2;   // landade på taket (eller blåste in under det): börja om uppifrån
        a[j] = x; a[j + 1] = y; a[j + 2] = z;
        if (!sno) { a[j + 3] = x - dx * 0.025; a[j + 4] = y + 0.45; a[j + 5] = z - dz * 0.025; }
      }
      p.needsUpdate = true;
    }
    if (this.svaj) {
      const v = this.v.vind, len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len, t = nu / 1000;
      for (const tr of this.trad) {
        const s = Math.min(0.05, v * 0.0028) * (0.55 + 0.45 * Math.sin(t * 1.6 + tr.fas)) * (4 / Math.max(4, tr.h)) * 2.2;
        const kx = ux * s, kz = uz * s;
        for (const m of tr.ms) {
          m.matrixAutoUpdate = false;
          m.matrix.set(1, kx, 0, -kx * tr.y0 + m.position.x, 0, 1, 0, m.position.y, 0, kz, 1, -kz * tr.y0 + m.position.z, 0, 0, 0, 1);   // + läget: kopplade träd kan vara flyttade (_alltidUppdatera)
          m.matrixWorldNeedsUpdate = true;
        }
      }
    }
    if (yr) this.vl.tidpunkt(nu, dt, dx, dz);
    nastaRuta(k);
  },
  stopp() {
    const k = this.k; if (!k) return;
    clearTimeout(this.vlT); if (this.vl) this.vl.stopp(); this.vl = null;
    if (this.pts) frigor(this.pts); this.pts = null;
    if (this.skylt) frigor(this.skylt); this.skylt = null;
    this.vila();
    k._ovTaBort("vader");
    if (k._moln || k._vaderVillkor) { k._moln = 0; k._vaderVillkor = null; if (k._scen) k._tillamp(); }
    k._ritaNu();
  },
};
