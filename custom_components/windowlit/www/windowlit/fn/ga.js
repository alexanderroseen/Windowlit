import { ikon } from "./ikoner.js";   // PR3-14: ✕ som ikon
// Gå runt (PLAN-3D #28a, GENOMGANG "#26–#28 granskning" arkitekt 6 + UX 3): stå i huset i ögonhöjd och gå mellan rummen.
// - Ingen fysikmotor: ett rutnät (0,1 m) byggs ur husets geometri (hus.json-delarna). Varje ruta har en golvhöjd (tunna, låga
//   ytor: golv, mark, däck, mattor) och är spärrad om något står i knähöjd (0,3–1,2 m över golvet) inom 0,18 m (väggar)
//   eller 0,1 m (möbler och annat – man kan gå tätt förbi en möbel; modellens dörrar mynnar ibland nära en hylla). Dörröppningar är
//   luckor i väggarna och går därför att gå igenom; ytterdörrarnas blad räknas inte. Små delar spärras med sin låda, stora
//   (staket, sneda väggar) med kanterna på sina lodräta trianglar – så att en diagonal inte spärrar en hel rektangel.
//   Stora låga plattor (altandäcket, ≥ 2 m² och under 0,35 m) är gångytor även om de är tjocka.
// - Gå till = A* i rutnätet + utjämnad väg (siktlinje). Tryck på golvet = gå dit. W A S D/pilar går, Q/E vrider, Skift = fortare.
// - Medan man går: taket på (utomhusläget), hela väggar och innertak (en platta per rum i takhöjd), bredare synfält, de närmaste
//   lamporna ger riktigt ljus (fn/lampor3d.js läser _gaNara). Allt återställs när man avslutar.
// - Tillgänglighet: allt med tangentbord, rummet läses upp (aria-live), reducerad rörelse = hopp med tonad övergång, ingen gungning,
//   synfält och ögonhöjd (vuxen/barn) som inställning.
// - #28b: minikarta (rum, väggar med dörröppningar ur rutnätet, prick + blickriktning; tryck = gå dit), platser ute ur hus.json
//   "uteplatser" (saknas de: "Du är ute"), och lampor: titta på en (knappen under siktet, F) eller tryck på den = tänd/släck.
//   Bara lampor styrs, genom kortets _anrop (profilens spärr gäller). L tittar på nästa lampa i rummet (tangentbord).
import { THREE, esc, tal, stilEl } from "../oversikt.js";
import { Inifran, upptaget } from "./inifran.js";
import { t as tr } from "./sprak.js";   // HX-3c

const CELL = 0.1, RAD = 0.18, RAD_M = 0.1, KNA_LAG = 0.3, KNA_HOG = 1.2, STEG = 0.5, MARK = -0.45;   // STEG: förstukvistar och altaner saknar trappsteg i modellen
const EJ = /^(lampa_|kronan_|takarm_|armatur_|sno|trad_\d+_krona|tak_|altantak|veranda_tak|glas|ytterdorr|altandorr_|dorr_ute_|garageport|bilg?_|mobel_vaxt_\w+_(blad|stam)$)/;   // krukväxter: bara krukan är i vägen, bladen går man förbi
const OGON = { vuxen: [1.6, "Vuxen (1,6 m)"], barn: [1.1, "Barn (1,1 m)"] };
const SYN = { smalt: [55, "Smalt"], normalt: [70, "Normalt"], brett: [85, "Brett"] };
const FART = 1.3, FORT = 3;
const LAMP_M = 7, SVAR_MS = 6000;   // så långt bort (m) en lampa kan tändas; så länge väntar vi på att den svarar
const GA_IKON = `<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4M9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3A7.3 7.3 0 0 0 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6z"/></svg>`;
const CSS = `.garad{position:absolute;top:8px;left:8px;right:8px;z-index:7;display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;
    padding:6px 8px;border-radius:var(--sg-r-stor);background:rgba(15,26,51,.9);color:var(--sg-text);font-size:var(--sg-fs);box-shadow:0 2px 10px rgba(0,0,0,.35)}
  .garad p{margin:0;flex:1 1 180px;min-width:0;line-height:1.3}
  .garad button,.gatips button{min-height:44px;min-width:44px;padding:0 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .garad label,.gatips label{display:flex;align-items:center;gap:6px;min-height:44px}
  .garad select,.gatips select{min-height:44px;max-width:62vw;border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);border:1px solid var(--sg-kant);font:inherit;padding:0 8px}
  .garad :focus-visible,.gatips :focus-visible,.gayta:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .gayta{position:absolute;inset:0;z-index:6;touch-action:none;cursor:grab;background:transparent}
  .gayta.drar{cursor:grabbing}
  .gakors{position:absolute;left:50%;top:50%;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;border:2px solid rgba(255,255,255,.85);box-shadow:0 0 0 1px rgba(0,0,0,.6);z-index:6;pointer-events:none}
  .gatips{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:8;width:min(460px,calc(100% - 20px));box-sizing:border-box;
    padding:10px 14px 12px;border-radius:var(--sg-r-stor);background:rgba(15,26,51,.95);color:var(--sg-text);font-size:var(--sg-fs);line-height:1.4;box-shadow:0 2px 14px rgba(0,0,0,.45)}
  .gatips{max-height:calc(100% - 128px);overflow:auto}
  .kort.smal .garad{top:4px;left:4px;right:4px;padding:4px 6px;gap:4px 8px;font-size:var(--sg-fs)}
  .kort.smal .garad p{order:5;flex-basis:100%}
  .kort.smal .gatips{bottom:4px;font-size:var(--sg-fs);padding:8px 10px}
  .gasikte{position:absolute;left:50%;top:calc(50% + 18px);transform:translateX(-50%);z-index:7;min-height:44px;max-width:calc(100% - 24px);padding:0 14px;
    border:1px solid var(--sg-aktiv);border-radius:22px;background:rgba(15,26,51,.92);color:var(--sg-text);font:inherit;font-size:var(--sg-fs);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .gasikte kbd{margin-left:6px;padding:1px 6px;border:1px solid var(--sg-kant);border-radius:5px;font:inherit;font-size:var(--sg-fs-s)}
  .kort.smal .gasikte kbd,.kort.smal .gatb{display:none}
  .gasikte:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .gakarta{position:absolute;inset:auto 8px 8px auto;z-index:7;width:180px;height:180px;border-radius:var(--sg-r-stor);border:1px solid var(--sg-kant);background:rgba(15,26,51,.9);cursor:pointer;touch-action:manipulation}
  .kort.smal .gakarta{width:116px;height:116px;inset:auto 4px 4px auto}
  .gatips input[type=checkbox]{width:22px;height:22px;accent-color:var(--sg-aktiv)}
  .gatips[hidden],.garad [hidden],.gasikte[hidden],.gakarta[hidden]{display:none}
  .gatips h3{margin:0 0 4px;font-size:var(--sg-fs)}
  .gatips ul{margin:0 0 6px;padding-left:20px}
  .gatips .gainst{display:flex;flex-wrap:wrap;gap:4px 14px}
  .gaton{position:absolute;inset:0;z-index:6;background:#000;opacity:0;pointer-events:none;transition:opacity .18s}
  @media (prefers-reduced-motion:reduce){.gaton{transition:none}}`;

const rent = (n) => String(n || "").replace(/\s*\(.*\)$/, "");

// ---------- rutnätet ----------
export function byggNat(d, gr) {
  const [gx0, gz0, gx1, gz1] = gr, W = Math.ceil((gx1 - gx0) / CELL), H = Math.ceil((gz1 - gz0) / CELL);
  const golv = new Float32Array(W * H).fill(MARK), sparr = new Uint8Array(W * H);
  const ej = new Set([...((d.grupper && d.grupper.tak) || [])]), vagg = new Set((d.grupper && d.grupper.vagg) || []);
  const delar = [];
  for (const o of d.objekt || []) {
    if (ej.has(o.n) || EJ.test(o.n) || (d.ritad && /^dorr_/.test(o.n))) continue;   // ritat hus (fn/planbygge.js): dörrbladet står mitt i öppningen och ska gås igenom
    for (const del of o.d || []) {
      const p = del.p || []; if (p.length < 9) continue;
      let x1 = Infinity, y1 = Infinity, z1 = Infinity, x2 = -Infinity, y2 = -Infinity, z2 = -Infinity;
      for (let i = 0; i + 2 < p.length; i += 3) {
        const x = p[i] / 100, y = p[i + 1] / 100, z = p[i + 2] / 100;
        if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; if (z < z1) z1 = z; if (z > z2) z2 = z;
      }
      if (/^(fonster_|altandorr_)/.test(o.n) && y1 < 0.2) continue;   // glas som når golvet är en dörr (altandörren, duschens glasvägg)
      delar.push({ del, x1, y1, z1, x2, y2, z2, gang: y2 < 0.35 && (y2 - y1 < 0.15 || (x2 - x1) * (z2 - z1) >= 2), rad: vagg.has(o.n) && !/stolpe/.test(o.n) ? RAD : RAD_M });   // glasväggarnas stolpar: smala
    }
  }
  const ix = (x) => Math.floor((x - gx0) / CELL), iz = (z) => Math.floor((z - gz0) / CELL);
  const rekt = (x1, z1, x2, z2, f) => {
    const a = Math.max(0, ix(x1)), b = Math.min(W - 1, ix(x2)), c = Math.max(0, iz(z1)), e = Math.min(H - 1, iz(z2));
    for (let j = c; j <= e; j++) for (let i = a; i <= b; i++) f(j * W + i);
  };
  for (const q of delar) if (q.gang) rekt(q.x1, q.z1, q.x2, q.z2, (k) => { if (q.y2 > golv[k]) golv[k] = q.y2; });
  const iBand = (k, y1, y2) => y1 < golv[k] + KNA_HOG && y2 > golv[k] + KNA_LAG;
  const stampla = (x, z, y1, y2, RD) => {
    const r = Math.ceil(RD / CELL);
    const ci = ix(x), cj = iz(z);
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || j < 0 || i >= W || j >= H) continue;
      const dx = (i + 0.5) * CELL + gx0 - x, dz = (j + 0.5) * CELL + gz0 - z;
      if (dx * dx + dz * dz > (RD + CELL * 0.71) ** 2) continue;
      const k = j * W + i; if (iBand(k, y1, y2)) sparr[k] = 1;
    }
  };
  for (const q of delar) {
    if (q.gang) continue;
    const dx = q.x2 - q.x1, dz = q.z2 - q.z1;
    if (dx * dz <= 3 || Math.min(dx, dz) < 0.5) { rekt(q.x1 - q.rad, q.z1 - q.rad, q.x2 + q.rad, q.z2 + q.rad, (k) => { if (iBand(k, q.y1, q.y2)) sparr[k] = 1; }); continue; }
    const p = q.del.p, ind = q.del.i || [...Array(p.length / 3).keys()];
    for (let t = 0; t + 2 < ind.length; t += 3) {
      const v = [ind[t], ind[t + 1], ind[t + 2]].map((n) => [p[n * 3] / 100, p[n * 3 + 1] / 100, p[n * 3 + 2] / 100]);
      const ty1 = Math.min(v[0][1], v[1][1], v[2][1]), ty2 = Math.max(v[0][1], v[1][1], v[2][1]);
      const ux = v[1][0] - v[0][0], uy = v[1][1] - v[0][1], uz = v[1][2] - v[0][2], wx = v[2][0] - v[0][0], wy = v[2][1] - v[0][1], wz = v[2][2] - v[0][2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      if (Math.abs(ny) > 0.7 * Math.hypot(nx, ny, nz)) continue;   // liggande yta (bordsskiva, däck): bara de lodräta sidorna spärrar
      for (let e = 0; e < 3; e++) {
        const A = v[e], B = v[(e + 1) % 3], L = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.max(1, Math.ceil(L / (CELL / 2)));
        for (let s = 0; s <= n; s++) stampla(A[0] + (B[0] - A[0]) * s / n, A[2] + (B[2] - A[2]) * s / n, ty1, ty2, q.rad);
      }
    }
  }
  if (d.typ === "lagenhet") for (let k = 0; k < W * H; k++) if (golv[k] === Math.fround(MARK)) sparr[k] = 1;   // LG-8: utanför lägenhetens golv finns ingen mark att gå på (entrén mot trapphuset)
  return { W, H, gx0, gz0, golv, sparr, ix, iz };
}

const fri = (N, k) => k >= 0 && k < N.W * N.H && !N.sparr[k];
const kVid = (N, x, z) => { const i = N.ix(x), j = N.iz(z); return i < 0 || j < 0 || i >= N.W || j >= N.H ? -1 : j * N.W + i; };
const mitt = (N, k) => [(k % N.W + 0.5) * CELL + N.gx0, (Math.floor(k / N.W) + 0.5) * CELL + N.gz0];

// närmaste fria ruta (bredden först, högst ca 2,5 m bort), ev. inom en låda
export function narmastFri(N, x, z, box) {
  const s = kVid(N, x, z); if (s < 0) return -1;
  const inom = (k) => { if (!box) return true; const [mx, mz] = mitt(N, k); return mx >= box[0] && mx <= box[2] && mz >= box[1] && mz <= box[3]; };
  const sett = new Set([s]), ko = [s];
  for (let h = 0; h < ko.length && h < 3000; h++) {
    const k = ko[h]; if (fri(N, k) && inom(k)) return k;
    for (const d of [1, -1, N.W, -N.W]) { const n = k + d; if (n >= 0 && n < N.W * N.H && !sett.has(n)) { sett.add(n); ko.push(n); } }
  }
  return -1;
}

const kanGa = (N, a, b) => fri(N, b) && Math.abs(N.golv[a] - N.golv[b]) <= STEG;

// alla rutor som går att nå från start (4 grannar)
export function nadbara(N, start) {
  const n = new Uint8Array(N.W * N.H); if (start < 0) return n;
  const ko = new Int32Array(N.W * N.H); let h = 0, t = 0; ko[t++] = start; n[start] = 1;
  while (h < t) {
    const c = ko[h++], x = c % N.W;
    for (const d of [1, -1, N.W, -N.W]) {
      const m = c + d; if (m < 0 || m >= n.length || n[m] || (d === 1 && x === N.W - 1) || (d === -1 && x === 0) || !kanGa(N, c, m)) continue;
      n[m] = 1; ko[t++] = m;
    }
  }
  return n;
}
// den nåbara rutan närmast (x, z), inom lådan om en ges (annars högst maxM bort) → -1 om ingen
export function narmastNadbar(N, nad, x, z, box, maxM = 1.5) {
  const [a, b, c, e] = box || [x - maxM, z - maxM, x + maxM, z + maxM];
  const i1 = Math.max(0, N.ix(a)), i2 = Math.min(N.W - 1, N.ix(c)), j1 = Math.max(0, N.iz(b)), j2 = Math.min(N.H - 1, N.iz(e));
  let bast = -1, bd = Infinity;
  for (let j = j1; j <= j2; j++) for (let i = i1; i <= i2; i++) {
    const k = j * N.W + i; if (!nad[k]) continue;
    const [mx, mz] = mitt(N, k), dd = (mx - x) ** 2 + (mz - z) ** 2; if (dd < bd) { bd = dd; bast = k; }
  }
  return bast;
}

// A* (8 grannar) → lista med rutor
export function vag(N, start, mal) {
  if (start < 0 || mal < 0) return null;
  if (start === mal) return [mal];
  const W = N.W, n = W * N.H, g = new Float32Array(n).fill(Infinity), fran = new Int32Array(n).fill(-1), stangd = new Uint8Array(n);
  const mx = mal % W, mz = Math.floor(mal / W);
  const h = (k) => { const dx = Math.abs(k % W - mx), dz = Math.abs(Math.floor(k / W) - mz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
  const hp = [], f = [];   // binär hög
  const push = (k, v) => { hp.push(k); f.push(v); let i = hp.length - 1; while (i) { const p = (i - 1) >> 1; if (f[p] <= f[i]) break; [hp[p], hp[i]] = [hp[i], hp[p]]; [f[p], f[i]] = [f[i], f[p]]; i = p; } };
  const pop = () => { const k = hp[0], lk = hp.pop(), lf = f.pop(); if (hp.length) { hp[0] = lk; f[0] = lf; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < hp.length && f[a] < f[m]) m = a; if (b < hp.length && f[b] < f[m]) m = b; if (m === i) break; [hp[m], hp[i]] = [hp[i], hp[m]]; [f[m], f[i]] = [f[i], f[m]]; i = m; } } return k; };
  g[start] = 0; push(start, h(start));
  const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  let varv = 0;
  while (hp.length && varv++ < 400000) {
    const k = pop(); if (stangd[k]) continue; stangd[k] = 1;
    if (k === mal) { const l = [k]; let c = k; while (fran[c] >= 0) { c = fran[c]; l.push(c); } return l.reverse(); }
    const x = k % W, z = Math.floor(k / W);
    for (const [dx, dz, c] of D) {
      const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= N.H) continue;
      const m = nz * W + nx; if (stangd[m] || !kanGa(N, k, m)) continue;
      if (dx && dz && (!fri(N, z * W + nx) || !fri(N, nz * W + x))) continue;   // inte genom hörn
      const ng = g[k] + c; if (ng < g[m]) { g[m] = ng; fran[m] = k; push(m, ng + h(m)); }
    }
  }
  return null;
}

// fri siktlinje mellan två punkter (inga spärrade rutor, inga för höga steg)
export function sikt(N, a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / (CELL / 2)));
  let fore = kVid(N, a[0], a[1]);
  for (let s = 1; s <= n; s++) {
    const k = kVid(N, a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n);
    if (k !== fore) { if (!kanGa(N, fore, k)) return false; fore = k; }
  }
  return true;
}

export function jamna(N, rutor) {
  const p = rutor.map((k) => mitt(N, k)); if (p.length < 3) return p.slice(1);
  const ut = []; let a = p[0], i = 1;
  while (i < p.length) {
    let j = i; while (j + 1 < p.length && sikt(N, a, p[j + 1])) j++;
    ut.push(p[j]); a = p[j]; i = j + 1;
  }
  return ut;
}

// den största sammanhängande gångytan som nås från något rum (huset + tomten)
export function storstaDelen(N, rum) {
  let bast = new Uint8Array(N.W * N.H), mest = 0; const sedda = [];
  for (const r of rum) {
    if (!r.box) continue;
    const s = narmastFri(N, (r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2, r.box); if (s < 0 || sedda.some((q) => q[s])) continue;
    const n = nadbara(N, s); let a = 0; for (let i = 0; i < n.length; i++) a += n[i];
    sedda.push(n); if (a > mest) { mest = a; bast = n; }
  }
  return bast;
}

// rutnätets gränser: tomten och rummen + 6 m, högst 60 m utanför rummen
export function granser(d) {
  const b = (d.rum || []).map((r) => r.box).filter(Boolean), t = d.mark && d.mark.tomt;
  const h = b.length ? [Math.min(...b.map((q) => q[0])), Math.min(...b.map((q) => q[1])), Math.max(...b.map((q) => q[2])), Math.max(...b.map((q) => q[3]))] : t || [-10, -10, 10, 10];
  const u = t && t.length === 4 ? [Math.min(h[0], t[0]), Math.min(h[1], t[1]), Math.max(h[2], t[2]), Math.max(h[3], t[3])] : h;
  return [Math.max(u[0] - 6, h[0] - 60), Math.max(u[1] - 6, h[1] - 60), Math.min(u[2] + 6, h[2] + 60), Math.min(u[3] + 6, h[3] + 60)];
}

// minikartans väggar: rumslådornas kanter där rutnätet är spärrat (dörröppningar och öppen planlösning blir luckor) → [[x1, z1, x2, z2], …]
export function kartVaggar(N, rum) {
  const ut = [], sett = new Set();
  for (const r of rum) {
    if (!r.box) continue;
    const [a, b, c, e] = r.box;
    for (const [x1, z1, x2, z2] of [[a, b, c, b], [a, e, c, e], [a, b, a, e], [c, b, c, e]]) {
      const n = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / CELL)); let fran = null;
      for (let s = 0; s <= n; s++) {
        const x = x1 + (x2 - x1) * s / n, z = z1 + (z2 - z1) * s / n, k = kVid(N, x, z), v = s < n && k >= 0 && !!N.sparr[k];
        if (v && !fran) fran = [x, z];
        if (!v && fran) { const l = [...fran, x, z], id = l.map((q) => q.toFixed(1)).join(); if (!sett.has(id)) { sett.add(id); ut.push(l); } fran = null; }
      }
    }
  }
  return ut;
}

export default {
  start(ctx) {
    this.ctx = ctx; this.k = ctx.kort; this.pa = false; this.stoppad = false;
    let ins = {}; try { ins = JSON.parse(localStorage.getItem("sg_ga") || "{}"); } catch (e) { /* tom */ }
    this.ogon = OGON[ins.ogon] ? ins.ogon : "vuxen"; this.syn = SYN[ins.syn] ? ins.syn : "normalt"; this.settTips = !!ins.tips; this.kartaPa = ins.karta !== false;
    this.rad = this.k._ovRad("ga");
    this.rad.innerHTML = `${GA_IKON}<span class="ovt"><b>Gå runt</b> – stå i huset i ögonhöjd och gå mellan rummen.</span><div class="ovk"><button type="button">Gå runt</button><span class="gapagar" role="status" hidden>Pågår – avsluta uppe till vänster i bilden</span></div>`;
    this.pagar = this.rad.querySelector(".gapagar");
    this.radKnapp = this.rad.querySelector("button");
    this.radKnapp.addEventListener("click", () => (this.pa ? this.av() : this.paSlag()));
    this.lank();
  },
  // länken ?ga=<rum> (även i adressens #-del, som ?flyg=)
  lank() {
    const l = window.location, q = new URLSearchParams((l.hash.split("?")[1] || "") + "&" + l.search.slice(1)).get("ga");
    if (q == null || this.lankKlar === l.href) return;
    this.lankKlar = l.href;
    const forsok = (n) => { this.lankT = 0; if (this.stoppad) return; if (this.k._scen && this.k._data) this.paSlag(q || null); else if (n < 40) this.lankT = setTimeout(() => forsok(n + 1), 250); };
    forsok(0);
  },
  spara() { try { localStorage.setItem("sg_ga", JSON.stringify({ ogon: this.ogon, syn: this.syn, tips: this.settTips, karta: this.kartaPa })); } catch (e) { /* privat läge */ } },

  // ---------- in och ur ----------
  paSlag(rumId) {
    const k = this.k; if (this.pa || !k._scen || !k._controls || !k._data) return;
    if (k._gaPa) { upptaget(this.rad); return; }   // Åk med roboten har kameran
    if (k._fotoFov) { k._meddelande("Avsluta fotoläget först."); setTimeout(() => k._meddelande(""), 3000); return; }
    if (!this.nat || this.natData !== k._data) {
      const t0 = performance.now();
      this.nat = byggNat(k._data, granser(k._data)); this.natData = k._data; this.huvud = storstaDelen(this.nat, k._data.rum || []); this.vaggL = kartVaggar(this.nat, k._data.rum || []);
      this.byggTid = Math.round(performance.now() - t0);
    }
    this.pa = true; this.radKnapp.hidden = true; this.pagar.hidden = false;   // UD-DF1: bara en avsluta-knapp (uppe i bilden)
    this.inifran = new Inifran(k); this.fore = this.inifran.ta({ narMin: 0.08, fov: () => this.pa && SYN[this.syn][0] });
    k._sattVisning(0, false);
    this.inifran.innertak(true); this.tak = this.inifran.tak; this.inifran.djup(true);
    this.tangenter = new Set();
    // startpunkt: rummet i länken, annars rummet kameran tittar på, annars entrén
    const rum = k._rum || [], t = this.fore.t;
    const r = (rumId && (rum.find((x) => x.id === rumId) || this.platser().find((x) => x.id === rumId))) || k._rumVid(t.x, t.z) || rum.find((x) => x.id === "entre") || rum[0];
    const box = r && r.box, cx = box ? (box[0] + box[2]) / 2 : t.x, cz = box ? (box[1] + box[3]) / 2 : t.z;
    let s = narmastNadbar(this.nat, this.huvud, cx, cz, box); if (s < 0) s = narmastFri(this.nat, cx, cz, box);   // inte i en instängd ficka (inne i förrådet, bakom en säng)
    const [x, z] = s >= 0 ? mitt(this.nat, s) : [cx, cz];
    this.p = { x, z }; this.yaw = Math.atan2(-(x - this.fore.p.x), -(z - this.fore.p.z)); this.pitch = -0.05;
    this.y = this.golvVid(x, z) + OGON[this.ogon][0];
    this.vagL = null; this.senast = 0; this.rumId = undefined; this.vantar = null; this.sikteE = null; this.kartF = null; this.lMal = null; this.lampSen = null; this.platsId = null; this.varSen = null;
    this.byggUi();
    k._storlek(); this.kamera(); this.rumKoll(true);
    if (!this.settTips) this.visaTips(true); else this.yta.focus();
    k._ritaNu();
  },
  av(tyst) {
    const k = this.k; if (!this.pa) return;
    this.pa = false; this.vagL = null; this.radKnapp.hidden = false; this.pagar.hidden = true;
    clearTimeout(this.sikteT); this.sikteT = 0; clearTimeout(this.vantaT); this.vantar = null; this.tak = null;
    this.rivUi(); this.inifran.slapp();
    if (!tyst) this.radKnapp.focus();
    k._ritaNu();
  },
  stopp() { this.stoppad = true; clearTimeout(this.lankT); clearTimeout(this.sikteT); clearTimeout(this.vantaT); if (!this.k) return; this.av(true); this.k._ovTaBort("ga"); },

  // ---------- gränssnittet ----------
  byggUi() {
    const k = this.k, el = k._ram_el;
    this.inifran.doljKortet(() => this.av());
    const stil = stilEl(CSS);
    const rum = []; const sett = new Set(), N = this.nat, nad = nadbara(N, narmastFri(N, this.p.x, this.p.z));   // bara rum som går att nå
    for (const r of k._rum || []) { const n = rent(r.namn); if (!r.box || sett.has(n) || narmastNadbar(N, nad, 0, 0, r.box) < 0) continue; sett.add(n); rum.push([r.id, n]); }
    rum.sort((a, b) => a[1].localeCompare(b[1], "sv"));
    const ute = []; for (const u of this.platser()) { const n = rent(u.namn); if (sett.has(n) || narmastNadbar(N, nad, 0, 0, u.box) < 0) continue; sett.add(n); ute.push([u.id, n]); }
    const val = (l) => l.map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join("");
    const rad = document.createElement("div"); rad.className = "garad";
    rad.innerHTML = `<button type="button" data-g="av" aria-label="Avsluta Gå runt">${ikon("x")} Avsluta</button>
      <p role="status" aria-live="polite"></p>
      <label>Gå till <select data-g="till"><option value="">${ute.length ? "Välj plats …" : "Välj rum …"}</option>${ute.length ? `<optgroup label="Inne">${val(rum)}</optgroup><optgroup label="Ute">${val(ute)}</optgroup>` : val(rum)}</select></label>
      <button type="button" data-g="vv" aria-label="Vrid åt vänster">↶</button><button type="button" data-g="vh" aria-label="Vrid åt höger">↷</button>
      <button type="button" data-g="hjalp" aria-expanded="false" aria-controls="gatips">Hjälp</button>`;
    const yta = document.createElement("div"); yta.className = "gayta"; yta.tabIndex = 0;
    yta.setAttribute("role", "application");
    yta.setAttribute("aria-label", "Gå runt i huset. W A S D eller pilarna går, Q och E vrider, Page Up och Page Down tittar upp och ner, Skift går fortare. L tittar på nästa lampa, F tänder eller släcker den. Esc avslutar.");
    const kors = document.createElement("div"); kors.className = "gakors";
    const ton = document.createElement("div"); ton.className = "gaton";
    const tips = document.createElement("section"); tips.className = "gatips"; tips.id = "gatips"; tips.hidden = true; tips.setAttribute("aria-labelledby", "gatipsr");
    tips.innerHTML = `<h3 id="gatipsr" tabindex="-1">Så går du runt</h3>
      <ul><li><b>Tryck där du vill gå</b> – på golvet eller mot en dörr.</li><li><b>Dra</b> för att titta åt ett annat håll.</li>
      <li class="gatb">Tangentbord: <b>W A S D</b> eller pilarna går, <b>Q/E</b> vrider, <b>Skift</b> går fortare.</li><li><b>Lampor:</b> titta på en och tryck på knappen som visas, eller tryck på lampan.<span class="gatb"> Tangentbord: <b>L</b> nästa lampa, <b>F</b> tänd/släck.</span></li>
      <li><b>Gå till</b> väljer ett rum eller en plats ute, eller tryck på <b>kartan</b>. <b>Esc</b> eller Avsluta tar dig tillbaka.</li></ul>
      <div class="gainst"><label>Ögonhöjd <select data-g="ogon">${Object.entries(OGON).map(([v, [, n]]) => `<option value="${v}"${v === this.ogon ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <label>Synfält <select data-g="syn">${Object.entries(SYN).map(([v, [, n]]) => `<option value="${v}"${v === this.syn ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <label><input type="checkbox" data-g="karta"${this.kartaPa ? " checked" : ""}> Visa kartan</label>
      <button type="button" data-g="ok">Jag förstår</button></div>`;
    const sikte = document.createElement("button"); sikte.type = "button"; sikte.className = "gasikte"; sikte.hidden = true;
    const karta = document.createElement("canvas"); karta.className = "gakarta"; karta.hidden = !this.kartaPa; karta.setAttribute("role", "img"); karta.setAttribute("aria-label", "Karta");
    el.append(stil, yta, kors, ton, sikte, karta, rad, tips);
    this.ui = [stil, yta, kors, ton, sikte, karta, rad, tips]; this.sikteEl = sikte; this.kartaEl = karta;
    sikte.addEventListener("click", () => { if (this.sikteE) this.vaxla(this.sikteE); });
    karta.addEventListener("click", (e) => this.kartTryck(e)); this.yta = yta; this.ton = ton; this.tipsEl = tips; this.status = rad.querySelector("p"); this.till = rad.querySelector("select");
    this.hjalpKnapp = rad.querySelector('[data-g="hjalp"]');
    const klick = (e) => { const b = e.target.closest("button[data-g]"); if (!b) return; const g = b.dataset.g;
      if (g === "vv" || g === "vh") { this.yaw += g === "vv" ? Math.PI / 6 : -Math.PI / 6; this.vagL = null; this.kamera(); this.k._ritaNu(); return; }
      if (g === "av") this.av(); else if (g === "hjalp") this.visaTips(this.tipsEl.hidden); else if (g === "ok") { this.settTips = true; this.spara(); this.visaTips(false); } };
    rad.addEventListener("click", klick); tips.addEventListener("click", klick);
    this.till.addEventListener("change", () => { const v = this.till.value; if (v) this.gaTillRum(v); });
    tips.addEventListener("change", (e) => {
      const s = e.target; if (s.dataset.g === "ogon") { this.ogon = s.value; this.spara(); this.y = this.golvVid(this.p.x, this.p.z) + OGON[this.ogon][0]; this.kamera(); }
      if (s.dataset.g === "karta") { this.kartaPa = s.checked; this.spara(); this.kartaEl.hidden = !s.checked; this.kartaRitas = true; k._ritaNu(); }
      if (s.dataset.g === "syn") { this.syn = s.value; this.spara(); k._storlek(); k._ritaNu(); }
    });
    const esc_ = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (!this.tipsEl.hidden) this.visaTips(false); else this.av(); } };
    rad.addEventListener("keydown", esc_); 
    sikte.addEventListener("keydown", (e) => {   // knappen har fokus efter ett klick: gångtangenterna, F och L ska ändå fungera
      if (e.key === "Enter" || e.key === " ") { if (e.repeat) e.preventDefault(); return; }
      if (e.key === "Tab" || e.key === "Shift" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") return esc_(e);
      this.yta.focus({ preventScroll: true }); this.tangentNer(e);
    }); tips.addEventListener("keydown", esc_);
    yta.addEventListener("keydown", (e) => this.tangentNer(e));
    yta.addEventListener("keyup", (e) => { this.tangenter.delete(this.tangentNamn(e)); });
    yta.addEventListener("blur", () => this.tangenter.clear());
    yta.addEventListener("pointerdown", (e) => this.ner(e));
    yta.addEventListener("pointermove", (e) => this.drag(e));
    yta.addEventListener("pointerup", (e) => this.upp(e));
    yta.addEventListener("pointercancel", () => { this.ptr = null; yta.classList.remove("drar"); });
    yta.addEventListener("wheel", (e) => { e.preventDefault(); const n = performance.now(); if (n - (this.hjulT || 0) < 60) return; this.hjulT = n; this.flytta(0, -Math.sign(e.deltaY) * Math.min(0.4, Math.abs(e.deltaY) / 250)); }, { passive: false });
  },
  rivUi() {
    for (const e of this.ui || []) e.remove();
    this.ui = null; this.sikteEl = this.kartaEl = null; this.yta = this.status = this.till = this.tipsEl = this.ton = null;
  },
  visaTips(pa) {
    if (!this.tipsEl) return;
    this.tipsEl.hidden = !pa; this.hjalpKnapp.setAttribute("aria-expanded", String(pa));
    if (pa) this.tipsEl.querySelector("h3").focus(); else this.yta.focus();
  },

  // ---------- styrning ----------
  tangentNamn(e) { return ({ ArrowUp: "w", ArrowDown: "s", ArrowLeft: "q", ArrowRight: "e" })[e.key] || e.key.toLowerCase(); },
  tangentNer(e) {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); this.av(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "PageUp" || e.key === "PageDown") { e.preventDefault(); this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch + (e.key === "PageUp" ? 0.15 : -0.15))); this.kamera(); return; }
    const t = this.tangentNamn(e);
    if (t === "f" || t === "l") {
      e.preventDefault(); if (e.repeat) return;
      if (t === "l") return this.nastaLampa();
      this.sikta(); if (this.sikteE) this.vaxla(this.sikteE); else this.sag("Ingen lampa i siktet. Tryck L för att titta på nästa lampa.");
      return;
    }
    if (!"wasdqe".includes(t) || t.length !== 1) return;
    e.preventDefault(); this.fort = e.shiftKey; this.vagL = null;
    if (!this.tangenter.has(t)) { this.tangenter.add(t); this.senast = 0; this.k._ritaNu(); }
  },
  ner(e) {
    if (e.button > 0) return;
    this.yta.setPointerCapture(e.pointerId); this.yta.focus({ preventScroll: true });
    this.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), drog: false };
  },
  drag(e) {
    const p = this.ptr; if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (!p.drog && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) { p.drog = true; this.yta.classList.add("drar"); }
    if (!p.drog) return;
    const s = 2.2 / Math.max(300, this.yta.clientHeight);   // en skärmhöjd ≈ 125°
    this.yaw += dx * s; this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch + dy * s));
    this.kamera(); this.k._ritaNu();
  },
  upp(e) {
    const p = this.ptr; this.ptr = null; this.yta.classList.remove("drar"); if (!p || p.id !== e.pointerId) return;
    if (!p.drog && performance.now() - p.t < 700) this.tryck(e.clientX, e.clientY);
  },
  tryck(cx, cy) {   // tryck = gå dit (golvet, eller strax framför väggen man tryckte på)
    const k = this.k, r = this.yta.getBoundingClientRect();
    const lampa = k._plockaEntitet({ clientX: cx, clientY: cy }, { ljus: true, max: LAMP_M, ejSling: true });   // slingor i altankanten tänds bara via siktet: annars tänds de när man trycker på golvet för att gå
    if (lampa) return this.vaxla(lampa);
    const ray = (this.ray ||= new THREE.Raycaster());
    ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), k._cam);
    const mal = k._pickMal.filter((m) => m.visible && m.parent && m.parent.visible).concat(this.tak ? this.tak.children : []);
    const t = ray.intersectObjects(mal, false)[0];
    if (!t || t.object.parent === this.tak) return this.sag("Tryck på golvet där du vill gå.");
    const p = t.point.clone().addScaledVector(ray.ray.direction, -0.3);
    this.gaTill(p.x, p.z, null);
  },
  gaTillRum(id) {
    const r = (this.k._rum || []).find((x) => x.id === id) || this.platser().find((x) => x.id === id); if (!r || !r.box) return;
    const b = r.box; this.gaTill((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, b, rent(r.namn));
  },
  gaTill(x, z, box, namn) {
    const N = this.nat, start = narmastFri(N, this.p.x, this.p.z), mal = narmastNadbar(N, nadbara(N, start), x, z, box);
    const l = mal < 0 ? null : vag(N, start, mal);
    if (this.till) this.till.value = "";
    if (!l) return this.sag(namn ? `Hittar ingen väg till ${namn} härifrån.` : "Dit går det inte att gå härifrån.");
    const vagL = jamna(N, l);
    if (namn) this.sag(`Går till ${namn} …`);
    if (this.k._utanRorelse() || !vagL.length) {   // reducerad rörelse: tona, hoppa, tona tillbaka
      const [mx, mz] = mitt(N, mal), sista = vagL.length > 1 ? vagL[vagL.length - 2] : [this.p.x, this.p.z];
      this.tona(() => { this.yaw = Math.atan2(-(mx - sista[0]), -(mz - sista[1])) || this.yaw; this.p = { x: mx, z: mz }; this.y = this.golvVid(mx, mz) + OGON[this.ogon][0]; this.kamera(); this.rumKoll(true); });
      return;
    }
    this.vagL = vagL; this.senast = 0; this.k._ritaNu();
  },
  tona(f) {
    const t = this.ton, k = this.k;
    if (!t) { f(); return; }
    t.style.opacity = "1";
    setTimeout(() => { if (!this.pa) return; f(); k._ritaNu(); requestAnimationFrame(() => { if (this.ton) this.ton.style.opacity = "0"; }); }, 190);
  },
  // ---------- platser ute ----------
  platser() { return ((this.k._data && this.k._data.uteplatser) || []).filter((u) => u && u.id && u.namn && Array.isArray(u.box) && u.box.length === 4); },
  platsVid(x, z) { return this.platser().find((u) => x >= u.box[0] && x <= u.box[2] && z >= u.box[1] && z <= u.box[3]) || null; },

  // ---------- lampor: siktet, tryck, F och L ----------
  // lampan som får styras: den själv, annars rummets grupp som den ingår i (barnprofilen tillåter rummets grupp, inte varje glödlampa) → null om ingen
  styrbar(e) {
    const k = this.k; if (!e || k.profilTillater(e)) return e || null;
    for (const r of k._data.rum || []) for (const g of r.ljus || []) {
      const a = k._stat(g), m = a && a.attributes && a.attributes.entity_id;
      if (k.profilTillater(g) && a && ((Array.isArray(m) && m.includes(e)) || e.replace(/_\d+$/, "") === g)) return g;
    }
    return null;
  },
  blick() { return [this.p.x, this.p.z, this.yaw, this.pitch].map((q) => q.toFixed(3)).join(); },
  siktaSnart() { if (!this.sikteT) this.sikteT = setTimeout(() => { this.sikteT = 0; if (this.pa) this.sikta(); }, 200); },
  sikta() {
    const k = this.k, b = this.sikteEl; if (!b) return;
    const r = k._canvas.getBoundingClientRect();
    let e = k._plockaEntitet({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }, { ljus: true, max: LAMP_M, radie: 60 });
    if (this.lMal && this.lMal.v === this.blick()) e = this.lMal.e;   // L valde lampan och blicken är kvar: gäller även om en möbel skymmer den
    e = this.styrbar(e); const s = e && k._stat(e);
    if (!s || s.state === "unavailable" || s.state === "unknown" || !k.profilTillater(e) || k._styr.tidsresa()) e = null;   // visa inte en knapp som inte går att använda
    this.sikteE = e;
    if (!e) { if (!b.hidden) { const f = b.matches(":focus"); b.hidden = true; if (f) this.yta.focus(); } return; }
    const n = k._namn(e), t = `${k._pa(e) ? "Släck" : "Tänd"} ${/lamp|ljus|led|spot|belys|lykt|strålk|light/i.test(n) ? "" : "lampan "}${n}`;   // "Tänd lampan Spabadet", inte "Tänd Spabadet"
    if (b.dataset.t !== t) { b.dataset.t = t; b.innerHTML = `${esc(t)}<kbd aria-hidden="true">F</kbd>`; }
    b.hidden = false;
  },
  vaxla(e) {
    e = this.styrbar(e) || e;
    const k = this.k, s = k._stat(e), n = k._namn(e);
    if (k._styr.tidsresa()) return this.sag("Du tittar på en annan tid. Avsluta och tryck Nu för att styra lampor.");
    if ((k._fn && k._fn.bara()) || !k.profilTillater(e)) return this.sag(`${n} kan du inte styra här.`);
    if (!s || s.state === "unavailable" || s.state === "unknown") return this.sag(`${n} svarar inte just nu.`);
    const nu = performance.now();
    if ((this.vantar && this.vantar.e === e) || (this.vaxlat && this.vaxlat.e === e && nu - this.vaxlat.t < 700)) return;   // dubbeltryck ska inte släcka igen
    this.vaxlat = { e, t: nu };
    const pa = !k._pa(e);
    this.sag(`${pa ? "Tänder" : "Släcker"} ${n} …`);
    this.vantar = { e, pa, n }; clearTimeout(this.vantaT);
    this.vantaT = setTimeout(() => { if (this.pa && this.vantar) { this.sag(`${this.vantar.n} svarade inte.`); this.vantar = null; } }, SVAR_MS);
    k._anrop("light", pa ? "turn_on" : "turn_off", e);
    this.svar();
  },
  svar() {
    const v = this.vantar; if (!v || this.k._pa(v.e) !== v.pa) return;
    this.vantar = null; clearTimeout(this.vantaT);
    this.sag(`${v.n} är ${v.pa ? "tänd" : "släckt"}.`); this.siktaSnart();
  },
  // L: vänd blicken mot nästa lampa i rummet (ute: inom räckhåll), från vänster till höger
  nastaLampa() {
    const k = this.k, rn = (q) => (q ? rent(q.namn) : null), har = rn(k._rumVid(this.p.x, this.p.z)), l = []; k._lampInit();
    for (const [e0, L] of [...k._lampM, ...k._lampFm]) {
      const e = (L.spot && L.spot.ent) || this.styrbar(e0) || e0, m = L.meshes[0], s = k._stat(e); if (l.some((q) => q.e === e)) continue;
      if (!m || (!m.visible && !L.ute) || !e.startsWith("light.") || !s || s.state === "unavailable" || s.state === "unknown" || !k.profilTillater(e)) continue;   // släckta utelampor är osynliga punkter
      let c = L.c0;
      if (L.ute) {   // en slinga: titta på den närmaste punkten, inte på slingans mitt
        const P = m.isPoints ? m.geometry.attributes.position : null, pts = P ? Array.from({ length: P.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(P, i)) : m.children.map((q) => q.position);
        const av = (q) => Math.hypot(q.x + m.position.x - this.p.x, q.z + m.position.z - this.p.z);
        if (pts.length) c = pts.reduce((a, q) => (av(q) < av(a) ? q : a));
      }
      const x = c.x + m.position.x, y = c.y + m.position.y, z = c.z + m.position.z, d = Math.hypot(x - this.p.x, y - this.y, z - this.p.z);
      if (d > LAMP_M || rn(k._rumVid(x, z)) !== har) continue;
      l.push({ e, yaw: Math.atan2(-(x - this.p.x), -(z - this.p.z)), pitch: Math.atan2(y - this.y, Math.hypot(x - this.p.x, z - this.p.z)) });
    }
    if (!l.length) return this.sag("Ingen lampa att styra här.");
    l.sort((a, b) => b.yaw - a.yaw);
    const i = l.findIndex((q) => q.e === this.lampSen), q = l[(i + 1) % l.length];
    this.lampSen = q.e; this.vagL = null; this.yaw = q.yaw; this.pitch = Math.max(-1.2, Math.min(1.2, q.pitch)); this.lMal = { e: q.e, v: this.blick() }; this.kamera(); k._cam.updateMatrixWorld();
    this.sag(`${k._namn(q.e)}, ${k._pa(q.e) ? "tänd" : "släckt"}. F ${k._pa(q.e) ? "släcker" : "tänder"}.`);
  },

  // ---------- minikartan (norr uppåt) ----------
  // fönstret visar hela huset och flyttas bara när man går utanför det (3 m marginal)
  kartFonster() {
    const b = (this.k._data.rum || []).map((r) => r.box).filter(Boolean);
    if (!this.kartF) {
      const [a, c, e, f] = b.length ? [Math.min(...b.map((q) => q[0])), Math.min(...b.map((q) => q[1])), Math.max(...b.map((q) => q[2])), Math.max(...b.map((q) => q[3]))] : [this.p.x - 10, this.p.z - 10, this.p.x + 10, this.p.z + 10];
      const s = Math.min(40, Math.max(e - a, f - c) + 2);
      this.kartHem = { x: (a + e) / 2, z: (c + f) / 2, s }; this.kartF = { ...this.kartHem };
    }
    const h = this.kartHem, m = h.s / 2 - 3, F = this.kartF;
    F.x = Math.max(this.p.x - m, Math.min(this.p.x + m, h.x)); F.z = Math.max(this.p.z - m, Math.min(this.p.z + m, h.z)); F.s = h.s;
    return F;
  },
  ritaKarta() {
    const el = this.kartaEl, k = this.k; this.kartaRitas = false; if (!el || el.hidden) return;
    const b = el.clientWidth, dpr = Math.min(2, window.devicePixelRatio || 1), px = Math.round(b * dpr); if (!b) return;
    if (el.width !== px) { el.width = px; el.height = px; }
    const F = this.kartFonster(), s = b / F.s, g = el.getContext("2d"), X = (x) => (x - F.x) * s + b / 2, Z = (z) => (z - F.z) * s + b / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, b, b);
    const ruta = (q, f) => { g.fillStyle = f; g.fillRect(X(q[0]), Z(q[1]), (q[2] - q[0]) * s, (q[3] - q[1]) * s); };
    for (const u of this.platser()) ruta(u.box, u.id === this.platsId ? "#4f7a5c" : "#2f4a3c");
    for (const r of k._data.rum || []) if (r.box) ruta(r.box, r.id === this.rumId ? "#6478b8" : (r.ljus || []).some((e) => k._pa(e)) ? "#7a6430" : "#36406a");   // tänt rum = varmare ton
    g.strokeStyle = "#eef1fb"; g.lineWidth = 1.5; g.beginPath();
    for (const [a, c, e, f] of this.vaggL || []) { g.moveTo(X(a), Z(c)); g.lineTo(X(e), Z(f)); }
    g.stroke();
    const x = X(this.p.x), z = Z(this.p.z), v = Math.atan2(-Math.cos(this.yaw), -Math.sin(this.yaw)), o = 0.6, R = Math.max(18, b * 0.16);
    g.fillStyle = "rgba(255,210,122,.45)"; g.beginPath(); g.moveTo(x, z); g.arc(x, z, R, v - o, v + o); g.closePath(); g.fill();
    g.fillStyle = "#ffd27a"; g.strokeStyle = "#0f1a33"; g.lineWidth = 2; g.beginPath(); g.arc(x, z, 5.5, 0, 7); g.fill(); g.stroke();
    g.fillStyle = "#fff"; g.font = "600 12px sans-serif"; g.textBaseline = "top"; g.fillText("N ↑", 7, 6);
    const vad = ["norr", "nordost", "öster", "sydost", "söder", "sydväst", "väster", "nordväst"][Math.round(((v + Math.PI / 2 + 4 * Math.PI) % (2 * Math.PI)) / (Math.PI / 4)) % 8];
    const namn = tr(k._hass, "Karta. {a}, du tittar åt {b}.", { a: this.varText(k._rumVid(this.p.x, this.p.z)), b: tr(k._hass, vad) });
    if (el.getAttribute("aria-label") !== namn) el.setAttribute("aria-label", namn);
  },
  kartTryck(e) {
    const r = this.kartaEl.getBoundingClientRect(), F = this.kartFonster();
    const x = ((e.clientX - r.left) / r.width - 0.5) * F.s + F.x, z = ((e.clientY - r.top) / r.height - 0.5) * F.s + F.z;
    const q = this.k._rumVid(x, z) || this.platsVid(x, z);
    this.yta.focus({ preventScroll: true }); this.gaTill(x, z, q && q.box, q && rent(q.namn));
  },

  sag(t) { if (this.status) { this.status.textContent = t; this.statusTid = performance.now(); } },

  golvVid(x, z) { const k = kVid(this.nat, x, z); return k < 0 ? MARK : this.nat.golv[k]; },
  // försök flytta (fram, sidled i m) relativt blicken; glider längs väggar
  flytta(sid, fram) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const dx = -s * fram + c * sid, dz = -c * fram - s * sid;
    return this.steg(dx, dz);
  },
  steg(dx, dz) {   // i delsteg om högst en halv ruta: ett långt steg (låg bildtakt, Skift) går inte igenom en tunn glasvägg
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (CELL / 2)));
    let gick = false;
    for (let i = 0; i < n; i++) if (this.delsteg(dx / n, dz / n)) gick = true; else break;
    if (gick) { this.kamera(); this.rumKoll(); this.k._ritaNu(); }
    return gick;
  },
  delsteg(dx, dz) {
    const N = this.nat, a = kVid(N, this.p.x, this.p.z);
    const ok = (x, z) => { const b = kVid(N, x, z); return b >= 0 && (b === a || (fri(N, b) && (a < 0 || Math.abs(N.golv[a] - N.golv[b]) <= STEG))); };
    let gick = false;
    if (ok(this.p.x + dx, this.p.z + dz)) { this.p.x += dx; this.p.z += dz; gick = true; }
    else if (dx && ok(this.p.x + dx, this.p.z)) { this.p.x += dx; gick = true; }
    else if (dz && ok(this.p.x, this.p.z + dz)) { this.p.z += dz; gick = true; }
    return gick;
  },

  // ---------- varje bild ----------
  tidpunkt(nu) {
    if (!this.pa) return;
    if (this.kartaRitas) this.ritaKarta();
    const dt = this.senast ? Math.min(0.1, (nu - this.senast) / 1000) : 0; this.senast = nu;
    let mer = false;
    const T = this.tangenter;
    if (T && T.size) {
      const v = (this.fort ? FORT : FART) * dt;
      if (T.has("q")) this.yaw += 1.6 * dt; if (T.has("e")) this.yaw -= 1.6 * dt;
      const fram = (T.has("w") ? 1 : 0) - (T.has("s") ? 1 : 0), sid = (T.has("d") ? 1 : 0) - (T.has("a") ? 1 : 0);
      if (fram || sid) this.flytta(sid * v * 0.8, fram * v); else this.kamera();
      mer = true;
    } else if (this.vagL && this.vagL.length) {
      const [mx, mz] = this.vagL[0], dx = mx - this.p.x, dz = mz - this.p.z, L = Math.hypot(dx, dz), v = FART * 1.2 * dt;
      const mal = Math.atan2(-dx, -dz); let d = mal - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 5); this.pitch += (-0.05 - this.pitch) * Math.min(1, dt * 3);
      if (L <= v) { this.p.x = mx; this.p.z = mz; this.vagL.shift(); } else { this.p.x += dx / L * v; this.p.z += dz / L * v; }
      this.kamera(); this.rumKoll();
      if (!this.vagL.length) { this.vagL = null; this.rumKoll(true); } else mer = true;
    }
    const yMal = this.golvVid(this.p.x, this.p.z) + OGON[this.ogon][0];   // trappsteg och trösklar: mjukt, ingen gungning
    if (Math.abs(yMal - this.y) > 0.005) { this.y += (yMal - this.y) * Math.min(1, dt ? dt * 8 : 1); this.kamera(); mer = true; }
    if (mer) this.k._ritaNu();
  },
  kamera() {
    const k = this.k, cp = Math.cos(this.pitch);
    const f = new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
    k._cam.position.set(this.p.x, this.y, this.p.z);
    k._controls.target.copy(k._cam.position).add(f);
    k._cam.lookAt(k._controls.target);
    this.kartaRitas = true; this.siktaSnart(); k._ritaNu();
  },
  // rummet man står i: läses upp när det byts; de närmaste lamporna får de riktiga ljusen
  rumKoll(tvinga) {
    const k = this.k, r = k._rumVid(this.p.x, this.p.z);
    this.inifran.ljus(this.p.x, this.p.z, tvinga);
    // i en dörröppning (mellan rumslådorna, inomhus) behålls rummet: ingen uppläsning fram och tillbaka
    const u = r ? null : this.platsVid(this.p.x, this.p.z);
    if (!r && !u && this.golvVid(this.p.x, this.p.z) > -0.05 && this.rumId) { if (tvinga) this.sag(this.rumText((k._rum || []).find((q) => q.id === this.rumId))); return; }   // husets golv (altandäcket och uppfarten ligger lägre)
    const id = r ? r.id : null, pid = u ? u.id : null;
    if (id === this.rumId && pid === this.platsId && !tvinga) return;
    const sammaText = !tvinga && this.varText(r) === this.varSen;   // t.ex. altanens två delar: läs inte upp igen
    this.rumId = id; this.platsId = pid; this.kartaRitas = true; this.varSen = this.varText(r);
    if (sammaText) return;
    this.sag(this.rumText(r));
  },
  varText(r) { const h = this.k._hass; if (r) return tr(h, "Du är i {a}", { a: tr(h, rent(r.namn)) }); const u = this.platsVid(this.p.x, this.p.z); return u ? (u.var ? tr(h, "Du är {a}", { a: tr(h, u.var) }) : tr(h, "Du är vid {a}", { a: tr(h, rent(u.namn)) })) : tr(h, "Du är ute"); },
  rumText(r) {
    const k = this.k;
    let t = this.varText(r);
    if (!r) {
      const v = k._data && k._data.omgivning && k._data.omgivning.vader, w = v && k._stat(v), g = w && w.attributes && w.attributes.temperature;
      return t + (g != null && Number.isFinite(+g) ? " · " + tr(k._hass, "{g} °C ute", { g: tal(+g) }) : "") + ".";
    }
    const g = ((k._data && k._data.rumgrupper) || []).find((q) => q.rum.includes(r.id));
    const ts = g && g.temp && k._stat(g.temp);
    if (ts && ts.state !== "unavailable" && ts.state !== "unknown" && Number.isFinite(+ts.state)) t += ` · ${tal(+ts.state)} °C`;
    const ljus = r.ljus || [];
    if (ljus.length) { const n = ljus.filter((e) => k._pa(e)).length; t += " · " + (n ? tr(k._hass, ljus.length === 1 ? "{n} av 1 lampa tänd" : "{n} av {m} lampor tända", { n, m: ljus.length }) : tr(k._hass, "lamporna är släckta")); }
    return t + ".";
  },
  uppdatera() {
    if (!this.pa || !this.status) return;
    this.svar();
    const k0 = this.k, s = (k0._data.rum || []).map((r) => (r.ljus || []).some((e) => k0._pa(e)) ? 1 : 0).join("") + (this.sikteE ? (k0._stat(this.sikteE) || {}).state : "");   // HA skickar ändringar hela tiden: rita bara om när en lampa ändrats
    if (s !== this.ljusSig) { this.ljusSig = s; this.siktaSnart(); this.kartaRitas = true; k0._ritaNu(); }
    if (this.vagL || this.vantar || performance.now() - (this.statusTid || 0) < 4000) return;   // stör inte "Går till …"
    const t = this.rumText(this.k._rumVid(this.p.x, this.p.z));
    if (t !== this.status.textContent) this.status.textContent = t;
  },
};
