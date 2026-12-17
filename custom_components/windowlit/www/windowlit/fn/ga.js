import { icon } from "./ikoner.js";   // PR3-14: ✕ som ikon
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
import { THREE, esc, number, styleEl } from "../oversikt.js";
import { Inside, occupied } from "./inifran.js";
import { t as tr } from "./sprak.js";   // HX-3c

const CELL = 0.1, ROW = 0.18, ROW_M = 0.1, KNEE_LOW = 0.3, KNEE_HIGH = 1.2, STEP = 0.5, GROUND = -0.45;   // STEG: förstukvistar och altaner saknar trappsteg i modellen
const NOT = /^(lampa_|kronan_|takarm_|armatur_|sno|trad_\d+_krona|tak_|altantak|veranda_tak|glas|ytterdorr|altandorr_|vagg_bastudorr_(glas|handtag)|dorr_ute_|garageport|bilg?_|mobel_vaxt_\w+_(blad|stam)$)/;   // krukväxter: bara krukan är i vägen, bladen går man förbi
const EYES = { adult: [1.6, "Vuxen (1,6 m)"], barn: [1.1, "Barn (1,1 m)"] };
const VISION = { narrowly: [55, "Smalt"], normal: [70, "Normalt"], widely: [85, "Brett"] };
const SPEED = 1.3, QUICK = 3;
const LAMP_M = 7, REPLY_MS = 6000;   // så långt bort (m) en lampa kan tändas; så länge väntar vi på att den svarar
const GA_ICON = `<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4M9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3A7.3 7.3 0 0 0 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6z"/></svg>`;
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
export function buildNetwork(d, gr) {
  const [gx0, gz0, gx1, gz1] = gr, W = Math.ceil((gx1 - gx0) / CELL), H = Math.ceil((gz1 - gz0) / CELL);
  const floor = new Float32Array(W * H).fill(GROUND), interlock = new Uint8Array(W * H);
  const not = new Set([...((d.groups && d.groups.roof) || [])]), wall = new Set((d.groups && d.groups.wall) || []);
  const parts = [];
  for (const o of d.object || []) {
    if (not.has(o.n) || NOT.test(o.n) || (d.drawn && /^dorr_/.test(o.n))) continue;   // ritat hus (fn/planbygge.js): dörrbladet står mitt i öppningen och ska gås igenom
    for (const part of o.d || []) {
      const p = part.p || []; if (p.length < 9) continue;
      let x1 = Infinity, y1 = Infinity, z1 = Infinity, x2 = -Infinity, y2 = -Infinity, z2 = -Infinity;
      for (let i = 0; i + 2 < p.length; i += 3) {
        const x = p[i] / 100, y = p[i + 1] / 100, z = p[i + 2] / 100;
        if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; if (z < z1) z1 = z; if (z > z2) z2 = z;
      }
      if (/^(fonster_|altandorr_)/.test(o.n) && y1 < 0.2) continue;   // glas som når golvet är en dörr (altandörren, duschens glasvägg)
      parts.push({ part, x1, y1, z1, x2, y2, z2, times: y2 < 0.35 && (y2 - y1 < 0.15 || (x2 - x1) * (z2 - z1) >= 2), rad: wall.has(o.n) && !/stolpe/.test(o.n) ? ROW : ROW_M });   // glasväggarnas stolpar: smala
    }
  }
  const ix = (x) => Math.floor((x - gx0) / CELL), iz = (z) => Math.floor((z - gz0) / CELL);
  // mid: bara rutor vars mitt ligger innanför (möbler). Annars lägger avrundningen upp till en ruta på varje sida och stänger smala passager (FB14-14).
  const rectangle = (x1, z1, x2, z2, f, mid) => {
    const h = mid ? CELL / 2 : 0;
    const a = Math.max(0, ix(x1 + h)), b = Math.min(W - 1, ix(x2 - h)), c = Math.max(0, iz(z1 + h)), e = Math.min(H - 1, iz(z2 - h));
    for (let j = c; j <= e; j++) for (let i = a; i <= b; i++) f(j * W + i);
  };
  for (const q of parts) if (q.times) rectangle(q.x1, q.z1, q.x2, q.z2, (k) => { if (q.y2 > floor[k]) floor[k] = q.y2; });
  const iBand = (k, y1, y2) => y1 < floor[k] + KNEE_HIGH && y2 > floor[k] + KNEE_LOW;
  const stampIt = (x, z, y1, y2, RD) => {
    const r = Math.ceil(RD / CELL);
    const ci = ix(x), cj = iz(z);
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || j < 0 || i >= W || j >= H) continue;
      const dx = (i + 0.5) * CELL + gx0 - x, dz = (j + 0.5) * CELL + gz0 - z;
      if (dx * dx + dz * dz > (RD + CELL * 0.71) ** 2) continue;
      const k = j * W + i; if (iBand(k, y1, y2)) interlock[k] = 1;
    }
  };
  for (const q of parts) {
    if (q.times) continue;
    const dx = q.x2 - q.x1, dz = q.z2 - q.z1;
    if (dx * dz <= 3 || Math.min(dx, dz) < 0.5) { rectangle(q.x1 - q.rad, q.z1 - q.rad, q.x2 + q.rad, q.z2 + q.rad, (k) => { if (iBand(k, q.y1, q.y2)) interlock[k] = 1; }, q.rad === ROW_M); continue; }
    const p = q.part.p, ind = q.part.i || [...Array(p.length / 3).keys()];
    for (let t = 0; t + 2 < ind.length; t += 3) {
      const v = [ind[t], ind[t + 1], ind[t + 2]].map((n) => [p[n * 3] / 100, p[n * 3 + 1] / 100, p[n * 3 + 2] / 100]);
      const ty1 = Math.min(v[0][1], v[1][1], v[2][1]), ty2 = Math.max(v[0][1], v[1][1], v[2][1]);
      const ux = v[1][0] - v[0][0], uy = v[1][1] - v[0][1], uz = v[1][2] - v[0][2], wx = v[2][0] - v[0][0], wy = v[2][1] - v[0][1], wz = v[2][2] - v[0][2];
      const nx = uy * wz - uz * wy, fresh = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      if (Math.abs(fresh) > 0.7 * Math.hypot(nx, fresh, nz)) continue;   // liggande yta (bordsskiva, däck): bara de lodräta sidorna spärrar
      for (let e = 0; e < 3; e++) {
        const A = v[e], B = v[(e + 1) % 3], L = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.max(1, Math.ceil(L / (CELL / 2)));
        for (let s = 0; s <= n; s++) stampIt(A[0] + (B[0] - A[0]) * s / n, A[2] + (B[2] - A[2]) * s / n, ty1, ty2, q.rad);
      }
    }
  }
  if (d.type === "apartment") for (let k = 0; k < W * H; k++) if (floor[k] === Math.fround(GROUND)) interlock[k] = 1;   // LG-8: utanför lägenhetens golv finns ingen mark att gå på (entrén mot trapphuset)
  return { W, H, gx0, gz0, floor, interlock, ix, iz };
}

const free = (N, k) => k >= 0 && k < N.W * N.H && !N.interlock[k];
const kAt = (N, x, z) => { const i = N.ix(x), j = N.iz(z); return i < 0 || j < 0 || i >= N.W || j >= N.H ? -1 : j * N.W + i; };
const middle = (N, k) => [(k % N.W + 0.5) * CELL + N.gx0, (Math.floor(k / N.W) + 0.5) * CELL + N.gz0];

// närmaste fria ruta (bredden först, högst ca 2,5 m bort), ev. inom en låda
export function nearestFree(N, x, z, box) {
  const s = kAt(N, x, z); if (s < 0) return -1;
  const within = (k) => { if (!box) return true; const [mx, mz] = middle(N, k); return mx >= box[0] && mx <= box[2] && mz >= box[1] && mz <= box[3]; };
  const sett = new Set([s]), ko = [s];
  for (let h = 0; h < ko.length && h < 3000; h++) {
    const k = ko[h]; if (free(N, k) && within(k)) return k;
    for (const d of [1, -1, N.W, -N.W]) { const n = k + d; if (n >= 0 && n < N.W * N.H && !sett.has(n)) { sett.add(n); ko.push(n); } }
  }
  return -1;
}

const canGa = (N, a, b) => free(N, b) && Math.abs(N.floor[a] - N.floor[b]) <= STEP;

// alla rutor som går att nå från start (4 grannar)
export function reachable(N, start) {
  const n = new Uint8Array(N.W * N.H); if (start < 0) return n;
  const ko = new Int32Array(N.W * N.H); let h = 0, t = 0; ko[t++] = start; n[start] = 1;
  while (h < t) {
    const c = ko[h++], x = c % N.W;
    for (const d of [1, -1, N.W, -N.W]) {
      const m = c + d; if (m < 0 || m >= n.length || n[m] || (d === 1 && x === N.W - 1) || (d === -1 && x === 0) || !canGa(N, c, m)) continue;
      n[m] = 1; ko[t++] = m;
    }
  }
  return n;
}
// den nåbara rutan närmast (x, z), inom lådan om en ges (annars högst maxM bort) → -1 om ingen
export function nearestReachable(N, reached, x, z, box, maxM = 1.5) {
  const [a, b, c, e] = box || [x - maxM, z - maxM, x + maxM, z + maxM];
  const i1 = Math.max(0, N.ix(a)), i2 = Math.min(N.W - 1, N.ix(c)), j1 = Math.max(0, N.iz(b)), j2 = Math.min(N.H - 1, N.iz(e));
  let bestOf = -1, bd = Infinity;
  for (let j = j1; j <= j2; j++) for (let i = i1; i <= i2; i++) {
    const k = j * N.W + i; if (!reached[k]) continue;
    const [mx, mz] = middle(N, k), dd = (mx - x) ** 2 + (mz - z) ** 2; if (dd < bd) { bd = dd; bestOf = k; }
  }
  return bestOf;
}

// A* (8 grannar) → lista med rutor
export function road(N, start, goal) {
  if (start < 0 || goal < 0) return null;
  if (start === goal) return [goal];
  const W = N.W, n = W * N.H, g = new Float32Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), closed = new Uint8Array(n);
  const mx = goal % W, mz = Math.floor(goal / W);
  const h = (k) => { const dx = Math.abs(k % W - mx), dz = Math.abs(Math.floor(k / W) - mz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
  const hp = [], f = [];   // binär hög
  const push = (k, v) => { hp.push(k); f.push(v); let i = hp.length - 1; while (i) { const p = (i - 1) >> 1; if (f[p] <= f[i]) break; [hp[p], hp[i]] = [hp[i], hp[p]]; [f[p], f[i]] = [f[i], f[p]]; i = p; } };
  const pop = () => { const k = hp[0], lk = hp.pop(), lf = f.pop(); if (hp.length) { hp[0] = lk; f[0] = lf; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < hp.length && f[a] < f[m]) m = a; if (b < hp.length && f[b] < f[m]) m = b; if (m === i) break; [hp[m], hp[i]] = [hp[i], hp[m]]; [f[m], f[i]] = [f[i], f[m]]; i = m; } } return k; };
  g[start] = 0; push(start, h(start));
  const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  let lap = 0;
  while (hp.length && lap++ < 400000) {
    const k = pop(); if (closed[k]) continue; closed[k] = 1;
    if (k === goal) { const l = [k]; let c = k; while (from[c] >= 0) { c = from[c]; l.push(c); } return l.reverse(); }
    const x = k % W, z = Math.floor(k / W);
    for (const [dx, dz, c] of D) {
      const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= N.H) continue;
      const m = nz * W + nx; if (closed[m] || !canGa(N, k, m)) continue;
      if (dx && dz && (!free(N, z * W + nx) || !free(N, nz * W + x))) continue;   // inte genom hörn
      const ng = g[k] + c; if (ng < g[m]) { g[m] = ng; from[m] = k; push(m, ng + h(m)); }
    }
  }
  return null;
}

// fri siktlinje mellan två punkter (inga spärrade rutor, inga för höga steg)
export function sight(N, a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / (CELL / 2)));
  let before = kAt(N, a[0], a[1]);
  for (let s = 1; s <= n; s++) {
    const k = kAt(N, a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n);
    if (k !== before) { if (!canGa(N, before, k)) return false; before = k; }
  }
  return true;
}

export function even(N, cells) {
  const p = cells.map((k) => middle(N, k)); if (p.length < 3) return p.slice(1);
  const out = []; let a = p[0], i = 1;
  while (i < p.length) {
    let j = i; while (j + 1 < p.length && sight(N, a, p[j + 1])) j++;
    out.push(p[j]); a = p[j]; i = j + 1;
  }
  return out;
}

// den största sammanhängande gångytan som nås från något rum (huset + tomten)
export function largestThePart(N, room) {
  let bestOf = new Uint8Array(N.W * N.H), most = 0; const seenOnes = [];
  for (const r of room) {
    if (!r.box) continue;
    const s = nearestFree(N, (r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2, r.box); if (s < 0 || seenOnes.some((q) => q[s])) continue;
    const n = reachable(N, s); let a = 0; for (let i = 0; i < n.length; i++) a += n[i];
    seenOnes.push(n); if (a > most) { most = a; bestOf = n; }
  }
  return bestOf;
}

// rutnätets gränser: tomten och rummen + 6 m, högst 60 m utanför rummen
export function limits(d) {
  const b = (d.room || []).map((r) => r.box).filter(Boolean), t = d.mark && d.mark.plot;
  const h = b.length ? [Math.min(...b.map((q) => q[0])), Math.min(...b.map((q) => q[1])), Math.max(...b.map((q) => q[2])), Math.max(...b.map((q) => q[3]))] : t || [-10, -10, 10, 10];
  const u = t && t.length === 4 ? [Math.min(h[0], t[0]), Math.min(h[1], t[1]), Math.max(h[2], t[2]), Math.max(h[3], t[3])] : h;
  return [Math.max(u[0] - 6, h[0] - 60), Math.max(u[1] - 6, h[1] - 60), Math.min(u[2] + 6, h[2] + 60), Math.min(u[3] + 6, h[3] + 60)];
}

// minikartans väggar: rumslådornas kanter där rutnätet är spärrat (dörröppningar och öppen planlösning blir luckor) → [[x1, z1, x2, z2], …]
export function mapWalls(N, room) {
  const out = [], sett = new Set();
  for (const r of room) {
    if (!r.box) continue;
    const [a, b, c, e] = r.box;
    for (const [x1, z1, x2, z2] of [[a, b, c, b], [a, e, c, e], [a, b, a, e], [c, b, c, e]]) {
      const n = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / CELL)); let from = null;
      for (let s = 0; s <= n; s++) {
        const x = x1 + (x2 - x1) * s / n, z = z1 + (z2 - z1) * s / n, k = kAt(N, x, z), v = s < n && k >= 0 && !!N.interlock[k];
        if (v && !from) from = [x, z];
        if (!v && from) { const l = [...from, x, z], id = l.map((q) => q.toFixed(1)).join(); if (!sett.has(id)) { sett.add(id); out.push(l); } from = null; }
      }
    }
  }
  return out;
}

export default {
  start(ctx) {
    this.ctx = ctx; this.k = ctx.card; this.turnedOn = false; this.stopped = false;
    let ins = {}; try { ins = JSON.parse(localStorage.getItem("sg_ga") || "{}"); } catch (e) { /* tom */ }
    if (ins.ogon || ins.syn) ins = { eyes: ins.ogon === "vuxen" ? "adult" : ins.ogon, vision: { "smalt": "narrowly", "normalt": "normal", "brett": "widely" }[ins.syn], tips: ins.tips, mapData: ins["karta"] };   // sparat före EN-e
    this.eyes = EYES[ins.eyes] ? ins.eyes : "adult"; this.vision = VISION[ins.vision] ? ins.vision : "normal"; this.settTips = !!ins.tips; this.mapOn = ins.mapData !== false;
    this.rad = this.k._ovRow("ga");
    this.rad.innerHTML = `${GA_ICON}<span class="ovt"><b>Gå runt</b> – stå i huset i ögonhöjd och gå mellan rummen.</span><div class="ovk"><button type="button">Gå runt</button><span class="gapagar" role="status" hidden>Pågår – avsluta uppe till vänster i bilden</span></div>`;
    this.ongoing = this.rad.querySelector(".gapagar");
    this.rowButton = this.rad.querySelector("button");
    this.rowButton.addEventListener("click", () => (this.turnedOn ? this.of() : this.onKind()));
    this.link();
  },
  // länken ?ga=<rum> (även i adressens #-del, som ?flyg=)
  link() {
    const l = window.location, q = new URLSearchParams((l.hash.split("?")[1] || "") + "&" + l.search.slice(1)).get("ga");
    if (q == null || this.linkDone === l.href) return;
    this.linkDone = l.href;
    const attempt = (n) => { this.linkT = 0; if (this.stopped) return; if (this.k._scen && this.k._data) this.onKind(q || null); else if (n < 40) this.linkT = setTimeout(() => attempt(n + 1), 250); };
    attempt(0);
  },
  save() { try { localStorage.setItem("sg_ga", JSON.stringify({ eyes: this.eyes, vision: this.vision, tips: this.settTips, mapData: this.mapOn })); } catch (e) { /* privat läge */ } },

  // ---------- in och ur ----------
  onKind(roomId) {
    const k = this.k; if (this.turnedOn || !k._scen || !k._controls || !k._data) return;
    if (k._gaOn) { occupied(this.rad); return; }   // Åk med roboten har kameran
    if (k._photoFov) { k._message("Avsluta fotoläget först."); setTimeout(() => k._message(""), 3000); return; }
    if (!this.network || this.networkData !== k._data) {
      const t0 = performance.now();
      this.network = buildNetwork(k._data, limits(k._data)); this.networkData = k._data; this.main = largestThePart(this.network, k._data.room || []); this.wallL = mapWalls(this.network, k._data.room || []);
      this.buildTime = Math.round(performance.now() - t0);
    }
    this.turnedOn = true; this.rowButton.hidden = true; this.ongoing.hidden = false;   // UD-DF1: bara en avsluta-knapp (uppe i bilden)
    this.inside = new Inside(k); this.before = this.inside.take({ whenMin: 0.08, fov: () => this.turnedOn && VISION[this.vision][0] });
    k._assignDisplayMode(0, false);
    this.inside.ceiling(true); this.roof = this.inside.roof; this.inside.depth(true);
    this.keypad = new Set();
    // startpunkt: rummet i länken, annars rummet kameran tittar på, annars entrén
    const room = k._room || [], t = this.before.t;
    const r = (roomId && (room.find((x) => x.id === roomId) || this.places().find((x) => x.id === roomId))) || k._roomAt(t.x, t.z) || room.find((x) => x.id === "entrance") || room[0];
    const box = r && r.box, cx = box ? (box[0] + box[2]) / 2 : t.x, cz = box ? (box[1] + box[3]) / 2 : t.z;
    let s = nearestReachable(this.network, this.main, cx, cz, box); if (s < 0) s = nearestFree(this.network, cx, cz, box);   // inte i en instängd ficka (inne i förrådet, bakom en säng)
    const [x, z] = s >= 0 ? middle(this.network, s) : [cx, cz];
    this.p = { x, z }; this.yaw = Math.atan2(-(x - this.before.p.x), -(z - this.before.p.z)); this.pitch = -0.05;
    this.y = this.floorAt(x, z) + EYES[this.eyes][0];
    this.roadL = null; this.latest = 0; this.roomId = undefined; this.waiting = null; this.sightlineE = null; this.mapF = null; this.lGoal = null; this.lampLater = null; this.placeId = null; this.varLater = null;
    this.buildUi();
    k._size(); this.camera(); this.roomCheck(true);
    if (!this.settTips) this.showTips(true); else this.surface.focus();
    k._drawNow();
  },
  of(silent) {
    const k = this.k; if (!this.turnedOn) return;
    this.turnedOn = false; this.roadL = null; this.rowButton.hidden = false; this.ongoing.hidden = true;
    clearTimeout(this.sightlineT); this.sightlineT = 0; clearTimeout(this.waitT); this.waiting = null; this.roof = null;
    this.teardownUi(); this.inside.release();
    if (!silent) this.rowButton.focus();
    k._drawNow();
  },
  stop() { this.stopped = true; clearTimeout(this.linkT); clearTimeout(this.sightlineT); clearTimeout(this.waitT); if (!this.k) return; this.of(true); this.k._ovTakeAway("ga"); },

  // ---------- gränssnittet ----------
  buildUi() {
    const k = this.k, el = k._frame_el;
    this.inside.hideTheCard(() => this.of());
    const style = styleEl(CSS);
    const room = []; const sett = new Set(), N = this.network, reached = reachable(N, nearestFree(N, this.p.x, this.p.z));   // bara rum som går att nå
    for (const r of k._room || []) { const n = rent(r.nameLabel); if (!r.box || sett.has(n) || nearestReachable(N, reached, 0, 0, r.box) < 0) continue; sett.add(n); room.push([r.id, n]); }
    room.sort((a, b) => a[1].localeCompare(b[1], "sv"));
    const outdoor = []; for (const u of this.places()) { const n = rent(u.nameLabel); if (sett.has(n) || nearestReachable(N, reached, 0, 0, u.box) < 0) continue; sett.add(n); outdoor.push([u.id, n]); }
    const choice = (l) => l.map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join("");
    const rad = document.createElement("div"); rad.className = "garad";
    rad.innerHTML = `<button type="button" data-g="of" aria-label="Avsluta Gå runt">${icon("x")} Avsluta</button>
      <p role="status" aria-live="polite"></p>
      <label>Gå till <select data-g="to"><option value="">${outdoor.length ? "Välj plats …" : "Välj rum …"}</option>${outdoor.length ? `<optgroup label="Inne">${choice(room)}</optgroup><optgroup label="Ute">${choice(outdoor)}</optgroup>` : choice(room)}</select></label>
      <button type="button" data-g="vv" aria-label="Vrid åt vänster">↶</button><button type="button" data-g="vh" aria-label="Vrid åt höger">↷</button>
      <button type="button" data-g="help" aria-expanded="false" aria-controls="gatips">Hjälp</button>`;
    const surface = document.createElement("div"); surface.className = "gayta"; surface.tabIndex = 0;
    surface.setAttribute("role", "application");
    surface.setAttribute("aria-label", "Gå runt i huset. W A S D eller pilarna går, Q och E vrider, Page Up och Page Down tittar upp och ner, Skift går fortare. L tittar på nästa lampa, F tänder eller släcker den. Esc avslutar.");
    const cross = document.createElement("div"); cross.className = "gakors";
    const tone = document.createElement("div"); tone.className = "gaton";
    const tips = document.createElement("section"); tips.className = "gatips"; tips.id = "gatips"; tips.hidden = true; tips.setAttribute("aria-labelledby", "gatipsr");
    tips.innerHTML = `<h3 id="gatipsr" tabindex="-1">Så går du runt</h3>
      <ul><li><b>Tryck där du vill gå</b> – på golvet eller mot en dörr.</li><li><b>Dra</b> för att titta åt ett annat håll.</li>
      <li class="gatb">Tangentbord: <b>W A S D</b> eller pilarna går, <b>Q/E</b> vrider, <b>Skift</b> går fortare.</li><li><b>Lampor:</b> titta på en och tryck på knappen som visas, eller tryck på lampan.<span class="gatb"> Tangentbord: <b>L</b> nästa lampa, <b>F</b> tänd/släck.</span></li>
      <li><b>Gå till</b> väljer ett rum eller en plats ute, eller tryck på <b>kartan</b>. <b>Esc</b> eller Avsluta tar dig tillbaka.</li></ul>
      <div class="gainst"><label>Ögonhöjd <select data-g="eyes">${Object.entries(EYES).map(([v, [, n]]) => `<option value="${v}"${v === this.eyes ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <label>Synfält <select data-g="vision">${Object.entries(VISION).map(([v, [, n]]) => `<option value="${v}"${v === this.vision ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <label><input type="checkbox" data-g="mapData"${this.mapOn ? " checked" : ""}> Visa kartan</label>
      <button type="button" data-g="ok">Jag förstår</button></div>`;
    const sightline = document.createElement("button"); sightline.type = "button"; sightline.className = "gasikte"; sightline.hidden = true;
    const mapData = document.createElement("canvas"); mapData.className = "gakarta"; mapData.hidden = !this.mapOn; mapData.setAttribute("role", "img"); mapData.setAttribute("aria-label", "Karta");
    el.append(style, surface, cross, tone, sightline, mapData, rad, tips);
    this.ui = [style, surface, cross, tone, sightline, mapData, rad, tips]; this.sightlineEl = sightline; this.mapEl = mapData;
    sightline.addEventListener("click", () => { if (this.sightlineE) this.toggle(this.sightlineE); });
    mapData.addEventListener("click", (e) => this.mapPress(e)); this.surface = surface; this.tone = tone; this.tipsEl = tips; this.status = rad.querySelector("p"); this.to = rad.querySelector("select");
    this.helpButton = rad.querySelector('[data-g="help"]');
    const click = (e) => { const b = e.target.closest("button[data-g]"); if (!b) return; const g = b.dataset.g;
      if (g === "vv" || g === "vh") { this.yaw += g === "vv" ? Math.PI / 6 : -Math.PI / 6; this.roadL = null; this.camera(); this.k._drawNow(); return; }
      if (g === "of") this.of(); else if (g === "help") this.showTips(this.tipsEl.hidden); else if (g === "ok") { this.settTips = true; this.save(); this.showTips(false); } };
    rad.addEventListener("click", click); tips.addEventListener("click", click);
    this.to.addEventListener("change", () => { const v = this.to.value; if (v) this.gaToRoom(v); });
    tips.addEventListener("change", (e) => {
      const s = e.target; if (s.dataset.g === "eyes") { this.eyes = s.value; this.save(); this.y = this.floorAt(this.p.x, this.p.z) + EYES[this.eyes][0]; this.camera(); }
      if (s.dataset.g === "mapData") { this.mapOn = s.checked; this.save(); this.mapEl.hidden = !s.checked; this.mapIsDrawn = true; k._drawNow(); }
      if (s.dataset.g === "vision") { this.vision = s.value; this.save(); k._size(); k._drawNow(); }
    });
    const esc_ = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (!this.tipsEl.hidden) this.showTips(false); else this.of(); } };
    rad.addEventListener("keydown", esc_); 
    sightline.addEventListener("keydown", (e) => {   // knappen har fokus efter ett klick: gångtangenterna, F och L ska ändå fungera
      if (e.key === "Enter" || e.key === " ") { if (e.repeat) e.preventDefault(); return; }
      if (e.key === "Tab" || e.key === "Shift" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") return esc_(e);
      this.surface.focus({ preventScroll: true }); this.tangentDownward(e);
    }); tips.addEventListener("keydown", esc_);
    surface.addEventListener("keydown", (e) => this.tangentDownward(e));
    surface.addEventListener("keyup", (e) => { this.keypad.delete(this.tangentName(e)); });
    surface.addEventListener("blur", () => this.keypad.clear());
    surface.addEventListener("pointerdown", (e) => this.downward(e));
    surface.addEventListener("pointermove", (e) => this.drag(e));
    surface.addEventListener("pointerup", (e) => this.up(e));
    surface.addEventListener("pointercancel", () => { this.ptr = null; surface.classList.remove("drar"); });
    surface.addEventListener("wheel", (e) => { e.preventDefault(); const n = performance.now(); if (n - (this.wheelT || 0) < 60) return; this.wheelT = n; this.relocate(0, -Math.sign(e.deltaY) * Math.min(0.4, Math.abs(e.deltaY) / 250)); }, { passive: false });
  },
  teardownUi() {
    for (const e of this.ui || []) e.remove();
    this.ui = null; this.sightlineEl = this.mapEl = null; this.surface = this.status = this.to = this.tipsEl = this.tone = null;
  },
  showTips(turnedOn) {
    if (!this.tipsEl) return;
    this.tipsEl.hidden = !turnedOn; this.helpButton.setAttribute("aria-expanded", String(turnedOn));
    if (turnedOn) this.tipsEl.querySelector("h3").focus(); else this.surface.focus();
  },

  // ---------- styrning ----------
  tangentName(e) { return ({ ArrowUp: "w", ArrowDown: "s", ArrowLeft: "q", ArrowRight: "e" })[e.key] || e.key.toLowerCase(); },
  tangentDownward(e) {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); this.of(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "PageUp" || e.key === "PageDown") { e.preventDefault(); this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch + (e.key === "PageUp" ? 0.15 : -0.15))); this.camera(); return; }
    const t = this.tangentName(e);
    if (t === "f" || t === "l") {
      e.preventDefault(); if (e.repeat) return;
      if (t === "l") return this.nextLampItem();
      this.aimAt(); if (this.sightlineE) this.toggle(this.sightlineE); else this.said("Ingen lampa i siktet. Tryck L för att titta på nästa lampa.");
      return;
    }
    if (!"wasdqe".includes(t) || t.length !== 1) return;
    e.preventDefault(); this.quick = e.shiftKey; this.roadL = null;
    if (!this.keypad.has(t)) { this.keypad.add(t); this.latest = 0; this.k._drawNow(); }
  },
  downward(e) {
    if (e.button > 0) return;
    this.surface.setPointerCapture(e.pointerId); this.surface.focus({ preventScroll: true });
    this.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), dragged: false };
  },
  drag(e) {
    const p = this.ptr; if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (!p.dragged && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) { p.dragged = true; this.surface.classList.add("drar"); }
    if (!p.dragged) return;
    const s = 2.2 / Math.max(300, this.surface.clientHeight);   // en skärmhöjd ≈ 125°
    this.yaw += dx * s; this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch + dy * s));
    this.camera(); this.k._drawNow();
  },
  up(e) {
    const p = this.ptr; this.ptr = null; this.surface.classList.remove("drar"); if (!p || p.id !== e.pointerId) return;
    if (!p.dragged && performance.now() - p.t < 700) this.press(e.clientX, e.clientY);
  },
  press(cx, cy) {   // tryck = gå dit (golvet, eller strax framför väggen man tryckte på)
    const k = this.k, r = this.surface.getBoundingClientRect();
    const lampItem = k._pickUpEntity({ clientX: cx, clientY: cy }, { light: true, max: LAMP_M, notSling: true });   // slingor i altankanten tänds bara via siktet: annars tänds de när man trycker på golvet för att gå
    if (lampItem) return this.toggle(lampItem);
    const ray = (this.ray ||= new THREE.Raycaster());
    ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), k._cam);
    const goal = k._pickGoal.filter((m) => m.visible && m.parent && m.parent.visible).concat(this.roof ? this.roof.children : []);
    const t = ray.intersectObjects(goal, false)[0];
    if (!t || t.object.parent === this.roof) return this.said("Tryck på golvet där du vill gå.");
    const p = t.point.clone().addScaledVector(ray.ray.direction, -0.3);
    this.gaTo(p.x, p.z, null);
  },
  gaToRoom(id) {
    const r = (this.k._room || []).find((x) => x.id === id) || this.places().find((x) => x.id === id); if (!r || !r.box) return;
    const b = r.box; this.gaTo((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, b, rent(r.nameLabel));
  },
  gaTo(x, z, box, nameLabel) {
    const N = this.network, start = nearestFree(N, this.p.x, this.p.z), goal = nearestReachable(N, reachable(N, start), x, z, box);
    const l = goal < 0 ? null : road(N, start, goal);
    if (this.to) this.to.value = "";
    if (!l) return this.said(nameLabel ? `Hittar ingen väg till ${nameLabel} härifrån.` : "Dit går det inte att gå härifrån.");
    const roadL = even(N, l);
    if (nameLabel) this.said(`Går till ${nameLabel} …`);
    if (this.k._withoutMotion() || !roadL.length) {   // reducerad rörelse: tona, hoppa, tona tillbaka
      const [mx, mz] = middle(N, goal), last = roadL.length > 1 ? roadL[roadL.length - 2] : [this.p.x, this.p.z];
      this.fade(() => { this.yaw = Math.atan2(-(mx - last[0]), -(mz - last[1])) || this.yaw; this.p = { x: mx, z: mz }; this.y = this.floorAt(mx, mz) + EYES[this.eyes][0]; this.camera(); this.roomCheck(true); });
      return;
    }
    this.roadL = roadL; this.latest = 0; this.k._drawNow();
  },
  fade(f) {
    const t = this.tone, k = this.k;
    if (!t) { f(); return; }
    t.style.opacity = "1";
    setTimeout(() => { if (!this.turnedOn) return; f(); k._drawNow(); requestAnimationFrame(() => { if (this.tone) this.tone.style.opacity = "0"; }); }, 190);
  },
  // ---------- platser ute ----------
  places() { return ((this.k._data && this.k._data.patios) || []).filter((u) => u && u.id && u.nameLabel && Array.isArray(u.box) && u.box.length === 4); },
  placeAt(x, z) { return this.places().find((u) => x >= u.box[0] && x <= u.box[2] && z >= u.box[1] && z <= u.box[3]) || null; },

  // ---------- lampor: siktet, tryck, F och L ----------
  // lampan som får styras: den själv, annars rummets grupp som den ingår i (barnprofilen tillåter rummets grupp, inte varje glödlampa) → null om ingen
  controllable(e) {
    const k = this.k; if (!e || k.profileAllows(e)) return e || null;
    for (const r of k._data.room || []) for (const g of r.light || []) {
      const a = k._stat(g), m = a && a.attributes && a.attributes.entity_id;
      if (k.profileAllows(g) && a && ((Array.isArray(m) && m.includes(e)) || e.replace(/_\d+$/, "") === g)) return g;
    }
    return null;
  },
  gaze() { return [this.p.x, this.p.z, this.yaw, this.pitch].map((q) => q.toFixed(3)).join(); },
  aimAtSoon() { if (!this.sightlineT) this.sightlineT = setTimeout(() => { this.sightlineT = 0; if (this.turnedOn) this.aimAt(); }, 200); },
  aimAt() {
    const k = this.k, b = this.sightlineEl; if (!b) return;
    const r = k._canvas.getBoundingClientRect();
    let e = k._pickUpEntity({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }, { light: true, max: LAMP_M, radius: 60 });
    if (this.lGoal && this.lGoal.v === this.gaze()) e = this.lGoal.e;   // L valde lampan och blicken är kvar: gäller även om en möbel skymmer den
    e = this.controllable(e); const s = e && k._stat(e);
    if (!s || s.state === "unavailable" || s.state === "unknown" || !k.profileAllows(e) || k._control.timeTravel()) e = null;   // visa inte en knapp som inte går att använda
    this.sightlineE = e;
    if (!e) { if (!b.hidden) { const f = b.matches(":focus"); b.hidden = true; if (f) this.surface.focus(); } return; }
    const n = k._name(e), t = `${k._on(e) ? "Släck" : "Tänd"} ${/lamp|ljus|led|spot|belys|lykt|strålk|light/i.test(n) ? "" : "lampan "}${n}`;   // "Tänd lampan Spabadet", inte "Tänd Spabadet"
    if (b.dataset.t !== t) { b.dataset.t = t; b.innerHTML = `${esc(t)}<kbd aria-hidden="true">F</kbd>`; }
    b.hidden = false;
  },
  toggle(e) {
    e = this.controllable(e) || e;
    const k = this.k, s = k._stat(e), n = k._name(e);
    if (k._control.timeTravel()) return this.said("Du tittar på en annan tid. Avsluta och tryck Nu för att styra lampor.");
    if ((k._fn && k._fn.only()) || !k.profileAllows(e)) return this.said(`${n} kan du inte styra här.`);
    if (!s || s.state === "unavailable" || s.state === "unknown") return this.said(`${n} svarar inte just nu.`);
    const now = performance.now();
    if ((this.waiting && this.waiting.e === e) || (this.toggled && this.toggled.e === e && now - this.toggled.t < 700)) return;   // dubbeltryck ska inte släcka igen
    this.toggled = { e, t: now };
    const turnedOn = !k._on(e);
    this.said(`${turnedOn ? "Tänder" : "Släcker"} ${n} …`);
    this.waiting = { e, turnedOn, n }; clearTimeout(this.waitT);
    this.waitT = setTimeout(() => { if (this.turnedOn && this.waiting) { this.said(`${this.waiting.n} svarade inte.`); this.waiting = null; } }, REPLY_MS);
    k._call("light", turnedOn ? "turn_on" : "turn_off", e);
    this.reply();
  },
  reply() {
    const v = this.waiting; if (!v || this.k._on(v.e) !== v.turnedOn) return;
    this.waiting = null; clearTimeout(this.waitT);
    this.said(`${v.n} är ${v.turnedOn ? "tänd" : "släckt"}.`); this.aimAtSoon();
  },
  // L: vänd blicken mot nästa lampa i rummet (ute: inom räckhåll), från vänster till höger
  nextLampItem() {
    const k = this.k, rn = (q) => (q ? rent(q.nameLabel) : null), hasKey = rn(k._roomAt(this.p.x, this.p.z)), l = []; k._lampInit();
    for (const [e0, L] of [...k._lampM, ...k._lampFm]) {
      const e = (L.spot && L.spot.ent) || L.base || this.controllable(e0) || e0, m = L.meshes[0], s = k._stat(e); if (l.some((q) => q.e === e)) continue;
      if (!m || (!m.visible && !L.outdoor) || !e.startsWith("light.") || !s || s.state === "unavailable" || s.state === "unknown" || !k.profileAllows(e)) continue;   // släckta utelampor är osynliga punkter
      let c = L.c0;
      if (L.outdoor) {   // en slinga: titta på den närmaste punkten, inte på slingans mitt
        const P = m.isPoints ? m.geometry.attributes.position : null, pts = P ? Array.from({ length: P.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(P, i)) : m.children.map((q) => q.position);
        const of = (q) => Math.hypot(q.x + m.position.x - this.p.x, q.z + m.position.z - this.p.z);
        if (pts.length) c = pts.reduce((a, q) => (of(q) < of(a) ? q : a));
      }
      const x = c.x + m.position.x, y = c.y + m.position.y, z = c.z + m.position.z, d = Math.hypot(x - this.p.x, y - this.y, z - this.p.z);
      if (d > LAMP_M || rn(k._roomAt(x, z)) !== hasKey) continue;
      l.push({ e, yaw: Math.atan2(-(x - this.p.x), -(z - this.p.z)), pitch: Math.atan2(y - this.y, Math.hypot(x - this.p.x, z - this.p.z)) });
    }
    if (!l.length) return this.said("Ingen lampa att styra här.");
    l.sort((a, b) => b.yaw - a.yaw);
    const i = l.findIndex((q) => q.e === this.lampLater), q = l[(i + 1) % l.length];
    this.lampLater = q.e; this.roadL = null; this.yaw = q.yaw; this.pitch = Math.max(-1.2, Math.min(1.2, q.pitch)); this.lGoal = { e: q.e, v: this.gaze() }; this.camera(); k._cam.updateMatrixWorld();
    this.said(`${k._name(q.e)}, ${k._on(q.e) ? "tänd" : "släckt"}. F ${k._on(q.e) ? "släcker" : "tänder"}.`);
  },

  // ---------- minikartan (norr uppåt) ----------
  // fönstret visar hela huset och flyttas bara när man går utanför det (3 m marginal)
  mapWindowPane() {
    const b = (this.k._data.room || []).map((r) => r.box).filter(Boolean);
    if (!this.mapF) {
      const [a, c, e, f] = b.length ? [Math.min(...b.map((q) => q[0])), Math.min(...b.map((q) => q[1])), Math.max(...b.map((q) => q[2])), Math.max(...b.map((q) => q[3]))] : [this.p.x - 10, this.p.z - 10, this.p.x + 10, this.p.z + 10];
      const s = Math.min(40, Math.max(e - a, f - c) + 2);
      this.mapHome = { x: (a + e) / 2, z: (c + f) / 2, s }; this.mapF = { ...this.mapHome };
    }
    const h = this.mapHome, m = h.s / 2 - 3, F = this.mapF;
    F.x = Math.max(this.p.x - m, Math.min(this.p.x + m, h.x)); F.z = Math.max(this.p.z - m, Math.min(this.p.z + m, h.z)); F.s = h.s;
    return F;
  },
  drawMap() {
    const el = this.mapEl, k = this.k; this.mapIsDrawn = false; if (!el || el.hidden) return;
    const b = el.clientWidth, dpr = Math.min(2, window.devicePixelRatio || 1), px = Math.round(b * dpr); if (!b) return;
    if (el.width !== px) { el.width = px; el.height = px; }
    const F = this.mapWindowPane(), s = b / F.s, g = el.getContext("2d"), X = (x) => (x - F.x) * s + b / 2, Z = (z) => (z - F.z) * s + b / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, b, b);
    const cell = (q, f) => { g.fillStyle = f; g.fillRect(X(q[0]), Z(q[1]), (q[2] - q[0]) * s, (q[3] - q[1]) * s); };
    for (const u of this.places()) cell(u.box, u.id === this.placeId ? "#4f7a5c" : "#2f4a3c");
    for (const r of k._data.room || []) if (r.box) cell(r.box, r.id === this.roomId ? "#6478b8" : (r.light || []).some((e) => k._on(e)) ? "#7a6430" : "#36406a");   // tänt rum = varmare ton
    g.strokeStyle = "#eef1fb"; g.lineWidth = 1.5; g.beginPath();
    for (const [a, c, e, f] of this.wallL || []) { g.moveTo(X(a), Z(c)); g.lineTo(X(e), Z(f)); }
    g.stroke();
    const x = X(this.p.x), z = Z(this.p.z), v = Math.atan2(-Math.cos(this.yaw), -Math.sin(this.yaw)), o = 0.6, R = Math.max(18, b * 0.16);
    g.fillStyle = "rgba(255,210,122,.45)"; g.beginPath(); g.moveTo(x, z); g.arc(x, z, R, v - o, v + o); g.closePath(); g.fill();
    g.fillStyle = "#ffd27a"; g.strokeStyle = "#0f1a33"; g.lineWidth = 2; g.beginPath(); g.arc(x, z, 5.5, 0, 7); g.fill(); g.stroke();
    g.fillStyle = "#fff"; g.font = "600 12px sans-serif"; g.textBaseline = "top"; g.fillText("N ↑", 7, 6);
    const what = ["norr", "nordost", "öster", "sydost", "söder", "sydväst", "väster", "nordväst"][Math.round(((v + Math.PI / 2 + 4 * Math.PI) % (2 * Math.PI)) / (Math.PI / 4)) % 8];
    const nameLabel = tr(k._hass, "Karta. {a}, du tittar åt {b}.", { a: this.varText(k._roomAt(this.p.x, this.p.z)), b: tr(k._hass, what) });
    if (el.getAttribute("aria-label") !== nameLabel) el.setAttribute("aria-label", nameLabel);
  },
  mapPress(e) {
    const r = this.mapEl.getBoundingClientRect(), F = this.mapWindowPane();
    const x = ((e.clientX - r.left) / r.width - 0.5) * F.s + F.x, z = ((e.clientY - r.top) / r.height - 0.5) * F.s + F.z;
    const q = this.k._roomAt(x, z) || this.placeAt(x, z);
    this.surface.focus({ preventScroll: true }); this.gaTo(x, z, q && q.box, q && rent(q.nameLabel));
  },

  said(t) { if (this.status) { this.status.textContent = t; this.statusTime = performance.now(); } },

  floorAt(x, z) { const k = kAt(this.network, x, z); return k < 0 ? GROUND : this.network.floor[k]; },
  // försök flytta (fram, sidled i m) relativt blicken; glider längs väggar
  relocate(sid, forward) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const dx = -s * forward + c * sid, dz = -c * forward - s * sid;
    return this.step(dx, dz);
  },
  step(dx, dz) {   // i delsteg om högst en halv ruta: ett långt steg (låg bildtakt, Skift) går inte igenom en tunn glasvägg
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (CELL / 2)));
    let gick = false;
    for (let i = 0; i < n; i++) if (this.substep(dx / n, dz / n)) gick = true; else break;
    if (gick) { this.camera(); this.roomCheck(); this.k._drawNow(); }
    return gick;
  },
  substep(dx, dz) {
    const N = this.network, a = kAt(N, this.p.x, this.p.z);
    const ok = (x, z) => { const b = kAt(N, x, z); return b >= 0 && (b === a || (free(N, b) && (a < 0 || Math.abs(N.floor[a] - N.floor[b]) <= STEP))); };
    let gick = false;
    if (ok(this.p.x + dx, this.p.z + dz)) { this.p.x += dx; this.p.z += dz; gick = true; }
    else if (dx && ok(this.p.x + dx, this.p.z)) { this.p.x += dx; gick = true; }
    else if (dz && ok(this.p.x, this.p.z + dz)) { this.p.z += dz; gick = true; }
    return gick;
  },

  // ---------- varje bild ----------
  instant(now) {
    if (!this.turnedOn) return;
    if (this.mapIsDrawn) this.drawMap();
    const dt = this.latest ? Math.min(0.1, (now - this.latest) / 1000) : 0; this.latest = now;
    let more = false;
    const T = this.keypad;
    if (T && T.size) {
      const v = (this.quick ? QUICK : SPEED) * dt;
      if (T.has("q")) this.yaw += 1.6 * dt; if (T.has("e")) this.yaw -= 1.6 * dt;
      const forward = (T.has("w") ? 1 : 0) - (T.has("s") ? 1 : 0), sid = (T.has("d") ? 1 : 0) - (T.has("a") ? 1 : 0);
      if (forward || sid) this.relocate(sid * v * 0.8, forward * v); else this.camera();
      more = true;
    } else if (this.roadL && this.roadL.length) {
      const [mx, mz] = this.roadL[0], dx = mx - this.p.x, dz = mz - this.p.z, L = Math.hypot(dx, dz), v = SPEED * 1.2 * dt;
      const goal = Math.atan2(-dx, -dz); let d = goal - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 5); this.pitch += (-0.05 - this.pitch) * Math.min(1, dt * 3);
      if (L <= v) { this.p.x = mx; this.p.z = mz; this.roadL.shift(); } else { this.p.x += dx / L * v; this.p.z += dz / L * v; }
      this.camera(); this.roomCheck();
      if (!this.roadL.length) { this.roadL = null; this.roomCheck(true); } else more = true;
    }
    const yGoal = this.floorAt(this.p.x, this.p.z) + EYES[this.eyes][0];   // trappsteg och trösklar: mjukt, ingen gungning
    if (Math.abs(yGoal - this.y) > 0.005) { this.y += (yGoal - this.y) * Math.min(1, dt ? dt * 8 : 1); this.camera(); more = true; }
    if (more) this.k._drawNow();
  },
  camera() {
    const k = this.k, cp = Math.cos(this.pitch);
    const f = new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
    k._cam.position.set(this.p.x, this.y, this.p.z);
    k._controls.target.copy(k._cam.position).add(f);
    k._cam.lookAt(k._controls.target);
    this.mapIsDrawn = true; this.aimAtSoon(); k._drawNow();
  },
  // rummet man står i: läses upp när det byts; de närmaste lamporna får de riktiga ljusen
  roomCheck(force) {
    const k = this.k, r = k._roomAt(this.p.x, this.p.z);
    this.inside.light(this.p.x, this.p.z, force);
    // i en dörröppning (mellan rumslådorna, inomhus) behålls rummet: ingen uppläsning fram och tillbaka
    const u = r ? null : this.placeAt(this.p.x, this.p.z);
    if (!r && !u && this.floorAt(this.p.x, this.p.z) > -0.05 && this.roomId) { if (force) this.said(this.roomText((k._room || []).find((q) => q.id === this.roomId))); return; }   // husets golv (altandäcket och uppfarten ligger lägre)
    const id = r ? r.id : null, pid = u ? u.id : null;
    if (id === this.roomId && pid === this.placeId && !force) return;
    const sameText = !force && this.varText(r) === this.varLater;   // t.ex. altanens två delar: läs inte upp igen
    this.roomId = id; this.placeId = pid; this.mapIsDrawn = true; this.varLater = this.varText(r);
    if (sameText) return;
    this.said(this.roomText(r));
  },
  varText(r) { const h = this.k._hass; if (r) return tr(h, "Du är i {a}", { a: tr(h, rent(r.nameLabel)) }); const u = this.placeAt(this.p.x, this.p.z); return u ? (u.var ? tr(h, "Du är {a}", { a: tr(h, u.var) }) : tr(h, "Du är vid {a}", { a: tr(h, rent(u.nameLabel)) })) : tr(h, "Du är ute"); },
  roomText(r) {
    const k = this.k;
    let t = this.varText(r);
    if (!r) {
      const v = k._data && k._data.surroundings && k._data.surroundings.weather, w = v && k._stat(v), g = w && w.attributes && w.attributes.temperature;
      return t + (g != null && Number.isFinite(+g) ? " · " + tr(k._hass, "{g} °C ute", { g: number(+g) }) : "") + ".";
    }
    const g = ((k._data && k._data.roomGroups) || []).find((q) => q.room.includes(r.id));
    const ts = g && g.temp && k._stat(g.temp);
    if (ts && ts.state !== "unavailable" && ts.state !== "unknown" && Number.isFinite(+ts.state)) t += ` · ${number(+ts.state)} °C`;
    const light = r.light || [];
    if (light.length) { const n = light.filter((e) => k._on(e)).length; t += " · " + (n ? tr(k._hass, light.length === 1 ? "{n} av 1 lampa tänd" : "{n} av {m} lampor tända", { n, m: light.length }) : tr(k._hass, "lamporna är släckta")); }
    return t + ".";
  },
  update() {
    if (!this.turnedOn || !this.status) return;
    this.reply();
    const k0 = this.k, s = (k0._data.room || []).map((r) => (r.light || []).some((e) => k0._on(e)) ? 1 : 0).join("") + (this.sightlineE ? (k0._stat(this.sightlineE) || {}).state : "");   // HA skickar ändringar hela tiden: rita bara om när en lampa ändrats
    if (s !== this.lightSig) { this.lightSig = s; this.aimAtSoon(); this.mapIsDrawn = true; k0._drawNow(); }
    if (this.roadL || this.waiting || performance.now() - (this.statusTime || 0) < 4000) return;   // stör inte "Går till …"
    const t = this.roomText(this.k._roomAt(this.p.x, this.p.z));
    if (t !== this.status.textContent) this.status.textContent = t;
  },
};
