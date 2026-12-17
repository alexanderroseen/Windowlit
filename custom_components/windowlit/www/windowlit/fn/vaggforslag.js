// Väggförslag ur underlaget i husritaren (GENOMGANG #19 steg 1): hittar mörka raka vågräta och lodräta linjer
// i underlagsbilden (fn/underlag.js) och visar dem som streckade förslag. Inget skrivs förrän admin väljer
// Använd alla / Använd valda; då blir de vanliga väggar (laggVagg) och Förslag på rum räknas som vanligt.
// Metod: gråskala → Otsu-tröskel → mörka löpningar ≥ 0,4 m per rad/kolumn → band över rader (tjocklek) →
// dubbla tunna linjer (< 7 cm) 5–45 cm isär = en vägg → samma linje med glipa ≤ 1 m (dörr) slås ihop →
// ändar snäpps till vinkelräta väggar (L/T-hörn) → 10 cm-rutnät om bilden ligger rakt (0/90/180/270°).
import { number } from "../oversikt.js";
import { LIMIT } from "./planbygge.js";

const MAXF = 80;   // högst så många förslag åt gången
const m2 = (v) => number(v, 2);
const avr = (v) => Math.round(Math.round(v * 1e4) / 1e3) / 10;   // 10 cm-rutnät (förs genom 0,1 mm först mot flyttalsbrus)
const cm = (v) => Math.round(v * 100) / 100;

export const VF_CSS = `
  .rtvf .rtvfl{max-height:18rem;overflow:auto;border:1px solid rgba(141,155,196,.4);border-radius:var(--sg-r);padding:2px 8px}
  .rtvf .rtvfl label{display:flex;align-items:center;gap:8px;min-height:44px;cursor:pointer}
  .rtvf .rtvfl label.av{color:#aab4cf}
  .rtvf label.rtrad{flex-wrap:nowrap;min-height:44px}
  .rtvf label.rtrad span{min-width:0}
`;

function otsu(hist, n) {
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, bestOf = 0, T = 128;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; if (!wB) continue; const wF = n - wB; if (!wF) break;
    sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2;
    if (v > bestOf) { bestOf = v; T = (mB + mF) / 2; }   // mitt emellan klassernas medel (tål kantutjämnade linjer)
  }
  return T;
}

// Ren funktion: RGBA-pixlar (W × H), p = meter per pixel → segment i pixlar
// { o: "h"|"v", c: tvärs (mitt), s0, s1: längs, t: tjocklek (px), lin: tunn enkellinje (< 7 cm eller ≤ 2 px) }
export function findSegment(data, W, H, p, barrel) {
  const n = W * H, dark = new Uint8Array(n), hist = new Uint32Array(256), lum = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const l = data[4 * i + 3] < 128 ? 255 : (data[4 * i] * 77 + data[4 * i + 1] * 150 + data[4 * i + 2] * 29) >> 8;
    lum[i] = l; hist[l]++;
  }
  const T = Math.min(170, Math.max(50, otsu(hist, n)));
  for (let i = 0; i < n; i++) dark[i] = lum[i] < T ? 1 : 0;
  const minL = Math.max(8, Math.round(0.4 / p)), slit = Math.max(1, Math.round(0.02 / p)), maxT = 0.6 / p;
  const band = (o) => {
    const A = o === "h" ? H : W, B = o === "h" ? W : H, step = o === "h" ? 1 : W;
    let activeOnes = []; const completed = [];
    for (let a = 0; a < A; a++) {
      const lopn = [], base = o === "h" ? a * W : a; let s = -1, last = -99;
      for (let b = 0; b < B; b++) {
        if (!dark[base + b * step]) continue;
        if (s < 0 || b - last > slit + 1) { if (s >= 0 && last - s + 1 >= minL) lopn.push([s, last]); s = b; }
        last = b;
      }
      if (s >= 0 && last - s + 1 >= minL) lopn.push([s, last]);
      const freshOnes = [];
      for (const [s0, s1] of lopn) {
        const m = activeOnes.find((k) => !k.taken && Math.min(k.s1, s1) - Math.max(k.s0, s0) >= 0.5 * Math.min(k.s1 - k.s0, s1 - s0));
        if (m) { m.taken = true; m.a1 = a; m.n++; m.sum0 += s0; m.sum1 += s1; m.s0 = s0; m.s1 = s1; freshOnes.push(m); }
        else freshOnes.push({ a0: a, a1: a, n: 1, sum0: s0, sum1: s1, s0, s1, taken: true });
      }
      for (const k of activeOnes) if (!k.taken) completed.push(k);
      for (const k of freshOnes) k.taken = false;
      activeOnes = freshOnes;
      if (completed.length > 20000) return null;   // brus (foto, mörk bild)
    }
    completed.push(...activeOnes);
    return completed.filter((k) => k.a1 - k.a0 + 1 <= maxT).map((k) => {
      const t = k.a1 - k.a0 + 1;
      return { o, c: (k.a0 + k.a1 + 1) / 2, t, s0: k.sum0 / k.n, s1: k.sum1 / k.n + 1, lin: t * p < 0.07 || t <= 2 };   // tunn enkellinje (ritat streck), inte en vägg med tjocklek
    });
  };
  const out = [];
  for (const o of ["h", "v"]) {
    const S = band(o); if (!S) return null;
    // dubbla tunna linjer 5–45 cm isär → en vägg (en linje får paras flera gånger, t.ex. ytterlinje mot avbrutna innerlinjer)
    const lin = S.filter((s) => s.lin).sort((x, y) => x.c - y.c), wall = S.filter((s) => !s.lin), usr = new Set();
    for (let i = 0; i < lin.length; i++) for (let j = i + 1; j < lin.length; j++) {
      const a = lin[i], b = lin[j], d = b.c - a.c; if (d > 0.45 / p) break; if (d < 0.05 / p) continue;
      if (Math.min(a.s1, b.s1) - Math.max(a.s0, b.s0) < 0.6 * Math.min(a.s1 - a.s0, b.s1 - b.s0)) continue;
      wall.push({ o, c: (a.c + b.c) / 2, t: d + (a.t + b.t) / 2, s0: Math.min(a.s0, b.s0), s1: Math.max(a.s1, b.s1), lin: false }); usr.add(a); usr.add(b);
    }
    const rest = lin.filter((s) => !usr.has(s));
    // samma linje: överlapp eller glipa (dörr ≤ 1 m för väggar, 10 cm för linjer) → en
    const strikeTogether = (L, gap) => {
      L.sort((x, y) => x.c - y.c || x.s0 - y.s0);
      for (let swap = true; swap;) {
        swap = false;
        for (let i = 0; i < L.length && !swap; i++) for (let j = i + 1; j < L.length; j++) {
          const a = L[i], b = L[j]; if (b.c - a.c > Math.max(0.04 / p, Math.max(a.t, b.t) / 2)) break;
          if (Math.max(a.s0, b.s0) - Math.min(a.s1, b.s1) > gap) continue;
          const la = a.s1 - a.s0, lb = b.s1 - b.s0;
          L[i] = { o, c: (a.c * la + b.c * lb) / (la + lb), t: Math.max(a.t, b.t), s0: Math.min(a.s0, b.s0), s1: Math.max(a.s1, b.s1), lin: a.lin };
          L.splice(j, 1); swap = true; break;
        }
      }
      return L;
    };
    const V = strikeTogether(wall, 1.0 / p);
    // tunna linjer som ligger i en väggs band är kanter på den väggen
    const R = barrel ? strikeTogether(rest, 0.1 / p).filter((s) => s.s1 - s.s0 >= 1.0 / p && !V.some((w) => Math.abs(w.c - s.c) <= w.t / 2 + 0.03 / p && Math.min(w.s1, s.s1) - Math.max(w.s0, s.s0) > 0.5 * (s.s1 - s.s0))) : [];
    out.push(...V, ...R);
  }
  // ändar till vinkelräta väggar (L- och T-hörn): först vågräta mot lodräta, sedan lodräta mot vågräta
  const tol = 0.4 / p;
  for (const [o1, o2] of [["h", "v"], ["v", "h"]]) {
    const P = out.filter((s) => s.o === o2);
    for (const w of out) {
      if (w.o !== o1) continue;
      for (const k of ["s0", "s1"]) {
        let bestOf = null, bd = tol;
        for (const v of P) { const d = Math.abs(v.c - w[k]); if (d <= bd && w.c >= v.s0 - tol && w.c <= v.s1 + tol) { bd = d; bestOf = v; } }
        if (!bestOf) continue;
        w[k] = bestOf.c; if (w.c < bestOf.s0) bestOf.s0 = w.c; if (w.c > bestOf.s1) bestOf.s1 = w.c;
      }
    }
  }
  return out.filter((s) => (s.s1 - s.s0) * p >= 0.3);
}

export const vfMethods = {
  vfKey(u) { return u ? [u.media, u.x, u.z, u.mpp, u.rotation, u.b].join("|") : ""; },
  vfCurrent() { const v = this.vf, u = this.ul(); return v && v.storey === this.storey && v.keyName === this.vfKey(u) ? v : null; },
  async vfFind() {
    const u = this.ul(); if (!u) return;
    const img = this.ulImage(u);
    if (!img) return this.notify("Bilden är inte hämtad än. Vänta en stund och försök igen.", true);
    this.vfUp = true; this.drawVf(); this.notify("Letar efter väggar i bilden …");
    await new Promise((ok) => setTimeout(ok, 30));
    let S;
    try {
      const W = img.naturalWidth, H = img.naturalHeight, c = document.createElement("canvas"); c.width = W; c.height = H;
      const x = c.getContext("2d", { willReadFrequently: true }); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.drawImage(img, 0, 0);
      S = findSegment(x.getImageData(0, 0, W, H).data, W, H, u.mpp * u.b / W, !!this.vfBarrel);
      if (S) S = this.vfToWorld(u, S, u.b / W);
    } catch (e) { S = undefined; }
    this.vfUp = false;
    if (S === undefined) { this.vf = null; this.drawVf(); return this.notify("Bilden gick inte att läsa. Byt bild och försök igen.", true); }
    if (S === null) { this.vf = null; this.drawVf(); return this.notify("Bilden har för mycket mönster för att hitta väggar. Prova en skannad ritning eller rita av den.", true); }
    this.vf = { storey: this.storey, keyName: this.vfKey(u), itemList: S.itemList.map((f) => Object.assign(f, { choice: true })), barrel: !!this.vfBarrel, without: S.without, double: S.double };
    this.vfFocus = -1; this.drawVf(); this.draw();
    const n = this.vf.itemList.length;
    if (!n) return this.notify(`Hittade inga väggar i bilden${S.double ? " som inte redan är ritade" : ""}.${this.vfBarrel || S.double ? "" : " Prova att kryssa i Ta med tunna linjer."}`);
    this.notify(`${n === 1 ? "Ett väggförslag" : n + " väggförslag"} visas streckade och numrerade i ritningen. Kryssa ur de som inte är väggar och välj Använd valda.`);
    const f = this.dlg.querySelector(".rtvf [data-vf='0']"); if (f) f.focus();
  },
  // segment (bildpixlar) → väggar i världen { a, b, t, typ, L }; f = bildpixlar per canvaspixel
  vfToWorld(u, S, f) {
    const straight = Math.abs(((u.rotation % 90) + 90) % 90) < 0.05 || Math.abs(((u.rotation % 90) + 90) % 90 - 90) < 0.05;
    const q = (X, Y) => this.ulToV(u, [X * f - u.b / 2, Y * f - u.h / 2]), snap = (p) => straight ? [avr(p[0]), avr(p[1])] : [cm(p[0]), cm(p[1])];
    const finns = this.vg(), itemList = []; let double = 0;
    for (const s of S) {
      const a = snap(s.o === "h" ? q(s.s0, s.c) : q(s.c, s.s0)), b = snap(s.o === "h" ? q(s.s1, s.c) : q(s.c, s.s1));
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) continue;
      const t = s.lin ? this.thickness() : Math.min(0.5, Math.max(0.05, cm(s.t * f * u.mpp)));
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const lik = finns.some((w) => {   // redan ritad vägg på samma ställe
        const wl = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, wx = (w.b[0] - w.a[0]) / wl, wz = (w.b[1] - w.a[1]) / wl;
        if (Math.abs(ux * wz - uz * wx) > 0.1) return false;
        if (Math.abs((m[0] - w.a[0]) * -wz + (m[1] - w.a[1]) * wx) > Math.max(0.15, w.t)) return false;
        const p0 = (a[0] - w.a[0]) * wx + (a[1] - w.a[1]) * wz, p1 = (b[0] - w.a[0]) * wx + (b[1] - w.a[1]) * wz;
        return Math.min(wl, Math.max(p0, p1)) - Math.max(0, Math.min(p0, p1)) > 0.5 * L;
      });
      if (lik) { double++; continue; }
      if (itemList.some((g) => Math.hypot(g.a[0] - a[0], g.a[1] - a[1]) < 0.05 && Math.hypot(g.b[0] - b[0], g.b[1] - b[1]) < 0.05)) continue;
      itemList.push({ a, b, t, type: s.lin ? "line" : "wall", L });
    }
    itemList.sort((x, y) => y.L - x.L);
    return { itemList: itemList.slice(0, MAXF), without: Math.max(0, itemList.length - MAXF), double };
  },
  vfAimDir(f) { return Math.abs(f.a[1] - f.b[1]) < 0.01 ? "vågrät" : Math.abs(f.a[0] - f.b[0]) < 0.01 ? "lodrät" : "sned"; },
  drawVf() {
    const fs = this.dlg && this.dlg.querySelector(".rtvf"); if (!fs) return;
    const u = this.ul(); fs.hidden = !u; if (!u) { fs.innerHTML = "<legend>Väggar ur bilden</legend>"; return; }
    if (!fs.dataset.lyss) {   // fokus i listan markerar förslaget i ritningen
      fs.dataset.lyss = "1";
      fs.addEventListener("focusin", (e) => { const i = e.target.dataset && e.target.dataset.vf; const n = /^\d+$/.test(i || "") ? Number(i) : -1; if (n !== this.vfFocus) { this.vfFocus = n; this.draw(); } });
      fs.addEventListener("focusout", () => { if (this.vfFocus >= 0) { this.vfFocus = -1; this.draw(); } });
    }
    const v = this.vfCurrent(), up = this.vfUp ? ' disabled aria-busy="true"' : "";
    const barrel = `<label class="rtrad" for="rtvft"><input type="checkbox" id="rtvft" data-vf="barrel"${this.vfBarrel ? " checked" : ""}> <span>Ta med tunna linjer (enkla streck, till exempel en skiss)</span></label>`;
    if (!v || !v.itemList.length) {
      fs.innerHTML = `<legend>Väggar ur bilden</legend>
        <p class="rthj">Låt ritaren leta efter raka väggar i underlaget och föreslå dem. Sätt skalan först. Det fungerar bäst med en rak, skannad ritning; vrid bilden så att väggarna går rakt.</p>
        ${v ? `<p class="rthj">Inga nya väggar hittades${v.double ? ` (${v.double} finns redan ritade)` : ""}.</p>` : ""}
        ${barrel}<div class="rtrad"><button type="button" class="rtk" data-rt="vfhitta"${up}>${this.vfUp ? "Letar …" : "Föreslå väggar ur bilden"}</button></div>`;
      return;
    }
    const k = v.itemList.filter((f) => f.choice).length, n = v.itemList.length;
    fs.innerHTML = `<legend>Väggförslag ur bilden</legend>
      <p class="rthj">${n === 1 ? "Ett förslag" : n + " förslag"} streckade och numrerade i ritningen${v.without ? ` (de ${n} längsta; ${v.without} till visas när de här är klara)` : ""}. Kryssa ur det som inte är väggar, till exempel möbler eller måttlinjer. Dörröppningar blir hela väggar – lägg dörrarna efteråt.</p>
      <div class="rtvfl" role="group" aria-label="Väggförslag">${v.itemList.map((f, i) => `<label class="${f.choice ? "" : "av"}"><input type="checkbox" data-vf="${i}"${f.choice ? " checked" : ""}> Vägg ${i + 1}: ${m2(f.L)} m, ${number(f.t * 100, 0)} cm, ${this.vfAimDir(f)}${f.type === "line" ? " (tunn linje)" : ""}</label>`).join("")}</div>
      <div class="rtrad"><button type="button" class="rtk" data-rt="vfalla">Använd alla (${n})</button><button type="button" class="rtk" data-rt="vfvalda"${k ? "" : ' aria-disabled="true"'}>Använd valda (${k})</button><button type="button" class="rtk" data-rt="vfnej">Inte nu</button></div>
      ${barrel}<p class="rthj">Ändrar du tunna linjer, skala eller läge: välj Inte nu och leta igen.</p>`;
  },
  vfOthers(t) {   // change på fält med data-vf; true = hanterad
    const f = t.dataset && t.dataset.vf; if (f == null) return false;
    if (f === "barrel") { this.vfBarrel = t.checked; return true; }
    const v = this.vfCurrent(), g = v && v.itemList[Number(f)]; if (!g) return true;
    g.choice = t.checked; t.parentElement.classList.toggle("av", !g.choice);
    const k = v.itemList.filter((x) => x.choice).length, b = this.dlg.querySelector('[data-rt="vfvalda"]');
    if (b) { b.textContent = `Använd valda (${k})`; if (k) b.removeAttribute("aria-disabled"); else b.setAttribute("aria-disabled", "true"); }
    this.draw(); return true;
  },
  vfClick(a) {   // knappar med data-rt="vf…"; true = hanterad
    if (!a.startsWith("vf")) return false;
    if (a === "vfhitta") { if (!this.vfUp) this.vfFind(); return true; }
    const v = this.vfCurrent();
    if (a === "vfnej") {
      this.vf = null; this.vfFocus = -1; this.drawVf(); this.draw(); this.notify("Väggförslagen är dolda.");
      const b = this.dlg.querySelector('[data-rt="vfhitta"]'); if (b) b.focus(); return true;
    }
    if (!v) return true;
    const L = v.itemList.filter((f) => a === "vfalla" || f.choice);
    if (!L.length) { this.notify("Inga förslag är valda. Kryssa i de väggar du vill ha.", true); return true; }
    const place = LIMIT.wallList - this.plan.wallList.length;
    if (place <= 0) { this.notify(`Ritningen har redan ${LIMIT.wallList} väggar, som är högst.`, true); return true; }
    this.before(); let n = 0; for (const f of L.slice(0, place)) if (this.addWall(f.a, f.b, f.t)) n++;
    this.vf = null; this.vfFocus = -1; this.after("");
    const surfaces = (this.suggestion || []).length;
    this.notify(`${n === 1 ? "En vägg" : n + " väggar"} tillagda från bilden${L.length > n ? ` (${L.length - n} fick inte plats, högst ${LIMIT.wallList})` : ""}. ${surfaces ? `Väggarna sluter ${surfaces === 1 ? "en yta" : surfaces + " ytor"} – Gör till rum finns under Förslag på rum.` : "Ångra tar bort dem igen."}`);
    const fb = this.dlg.querySelector(surfaces ? ".rtforslag button" : '[data-rt="vfhitta"]'); if (fb) fb.focus();
    return true;
  },
  drawVfGround(x, label) {   // streckade förslag; valda gröna och tjocka, urkryssade tunna grå; fokuserat gult
    const v = this.vfCurrent(); if (!v) return;
    v.itemList.forEach((f, i) => {
      const [ax, ay] = this.toSk(f.a), [bx, by] = this.toSk(f.b), fok = i === this.vfFocus;
      x.lineCap = "butt"; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by);
      if (fok) { x.setLineDash([]); x.strokeStyle = "#ffd27a"; x.lineWidth = Math.max(6, f.t * this.view.s + 4); x.stroke(); }
      x.setLineDash(f.choice ? [10, 6] : [4, 6]); x.strokeStyle = f.choice ? "#7ee2a8" : "#8a93a8"; x.lineWidth = f.choice ? Math.max(3, f.t * this.view.s) : 2; x.stroke(); x.setLineDash([]);
      x.textAlign = "center"; label(String(i + 1), (ax + bx) / 2, (ay + by) / 2 - 8, fok ? "#ffd27a" : f.choice ? "#7ee2a8" : "#c9d2ea");
    });
  },
};
