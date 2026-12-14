// Väggförslag ur underlaget i husritaren (GENOMGANG #19 steg 1): hittar mörka raka vågräta och lodräta linjer
// i underlagsbilden (fn/underlag.js) och visar dem som streckade förslag. Inget skrivs förrän admin väljer
// Använd alla / Använd valda; då blir de vanliga väggar (laggVagg) och Förslag på rum räknas som vanligt.
// Metod: gråskala → Otsu-tröskel → mörka löpningar ≥ 0,4 m per rad/kolumn → band över rader (tjocklek) →
// dubbla tunna linjer (< 7 cm) 5–45 cm isär = en vägg → samma linje med glipa ≤ 1 m (dörr) slås ihop →
// ändar snäpps till vinkelräta väggar (L/T-hörn) → 10 cm-rutnät om bilden ligger rakt (0/90/180/270°).
import { tal } from "../oversikt.js";
import { GRANS } from "./planbygge.js";

const MAXF = 80;   // högst så många förslag åt gången
const m2 = (v) => tal(v, 2);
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
  let sB = 0, wB = 0, bast = 0, T = 128;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; if (!wB) continue; const wF = n - wB; if (!wF) break;
    sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2;
    if (v > bast) { bast = v; T = (mB + mF) / 2; }   // mitt emellan klassernas medel (tål kantutjämnade linjer)
  }
  return T;
}

// Ren funktion: RGBA-pixlar (W × H), p = meter per pixel → segment i pixlar
// { o: "h"|"v", c: tvärs (mitt), s0, s1: längs, t: tjocklek (px), lin: tunn enkellinje (< 7 cm eller ≤ 2 px) }
export function hittaSegment(data, W, H, p, tunna) {
  const n = W * H, mork = new Uint8Array(n), hist = new Uint32Array(256), lum = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const l = data[4 * i + 3] < 128 ? 255 : (data[4 * i] * 77 + data[4 * i + 1] * 150 + data[4 * i + 2] * 29) >> 8;
    lum[i] = l; hist[l]++;
  }
  const T = Math.min(170, Math.max(50, otsu(hist, n)));
  for (let i = 0; i < n; i++) mork[i] = lum[i] < T ? 1 : 0;
  const minL = Math.max(8, Math.round(0.4 / p)), glipa = Math.max(1, Math.round(0.02 / p)), maxT = 0.6 / p;
  const band = (o) => {
    const A = o === "h" ? H : W, B = o === "h" ? W : H, steg = o === "h" ? 1 : W;
    let aktiva = []; const klara = [];
    for (let a = 0; a < A; a++) {
      const lopn = [], bas = o === "h" ? a * W : a; let s = -1, sist = -99;
      for (let b = 0; b < B; b++) {
        if (!mork[bas + b * steg]) continue;
        if (s < 0 || b - sist > glipa + 1) { if (s >= 0 && sist - s + 1 >= minL) lopn.push([s, sist]); s = b; }
        sist = b;
      }
      if (s >= 0 && sist - s + 1 >= minL) lopn.push([s, sist]);
      const nya = [];
      for (const [s0, s1] of lopn) {
        const m = aktiva.find((k) => !k.tagen && Math.min(k.s1, s1) - Math.max(k.s0, s0) >= 0.5 * Math.min(k.s1 - k.s0, s1 - s0));
        if (m) { m.tagen = true; m.a1 = a; m.n++; m.sum0 += s0; m.sum1 += s1; m.s0 = s0; m.s1 = s1; nya.push(m); }
        else nya.push({ a0: a, a1: a, n: 1, sum0: s0, sum1: s1, s0, s1, tagen: true });
      }
      for (const k of aktiva) if (!k.tagen) klara.push(k);
      for (const k of nya) k.tagen = false;
      aktiva = nya;
      if (klara.length > 20000) return null;   // brus (foto, mörk bild)
    }
    klara.push(...aktiva);
    return klara.filter((k) => k.a1 - k.a0 + 1 <= maxT).map((k) => {
      const t = k.a1 - k.a0 + 1;
      return { o, c: (k.a0 + k.a1 + 1) / 2, t, s0: k.sum0 / k.n, s1: k.sum1 / k.n + 1, lin: t * p < 0.07 || t <= 2 };   // tunn enkellinje (ritat streck), inte en vägg med tjocklek
    });
  };
  const ut = [];
  for (const o of ["h", "v"]) {
    const S = band(o); if (!S) return null;
    // dubbla tunna linjer 5–45 cm isär → en vägg (en linje får paras flera gånger, t.ex. ytterlinje mot avbrutna innerlinjer)
    const lin = S.filter((s) => s.lin).sort((x, y) => x.c - y.c), vagg = S.filter((s) => !s.lin), anv = new Set();
    for (let i = 0; i < lin.length; i++) for (let j = i + 1; j < lin.length; j++) {
      const a = lin[i], b = lin[j], d = b.c - a.c; if (d > 0.45 / p) break; if (d < 0.05 / p) continue;
      if (Math.min(a.s1, b.s1) - Math.max(a.s0, b.s0) < 0.6 * Math.min(a.s1 - a.s0, b.s1 - b.s0)) continue;
      vagg.push({ o, c: (a.c + b.c) / 2, t: d + (a.t + b.t) / 2, s0: Math.min(a.s0, b.s0), s1: Math.max(a.s1, b.s1), lin: false }); anv.add(a); anv.add(b);
    }
    const rest = lin.filter((s) => !anv.has(s));
    // samma linje: överlapp eller glipa (dörr ≤ 1 m för väggar, 10 cm för linjer) → en
    const slaIhop = (L, gap) => {
      L.sort((x, y) => x.c - y.c || x.s0 - y.s0);
      for (let byt = true; byt;) {
        byt = false;
        for (let i = 0; i < L.length && !byt; i++) for (let j = i + 1; j < L.length; j++) {
          const a = L[i], b = L[j]; if (b.c - a.c > Math.max(0.04 / p, Math.max(a.t, b.t) / 2)) break;
          if (Math.max(a.s0, b.s0) - Math.min(a.s1, b.s1) > gap) continue;
          const la = a.s1 - a.s0, lb = b.s1 - b.s0;
          L[i] = { o, c: (a.c * la + b.c * lb) / (la + lb), t: Math.max(a.t, b.t), s0: Math.min(a.s0, b.s0), s1: Math.max(a.s1, b.s1), lin: a.lin };
          L.splice(j, 1); byt = true; break;
        }
      }
      return L;
    };
    const V = slaIhop(vagg, 1.0 / p);
    // tunna linjer som ligger i en väggs band är kanter på den väggen
    const R = tunna ? slaIhop(rest, 0.1 / p).filter((s) => s.s1 - s.s0 >= 1.0 / p && !V.some((w) => Math.abs(w.c - s.c) <= w.t / 2 + 0.03 / p && Math.min(w.s1, s.s1) - Math.max(w.s0, s.s0) > 0.5 * (s.s1 - s.s0))) : [];
    ut.push(...V, ...R);
  }
  // ändar till vinkelräta väggar (L- och T-hörn): först vågräta mot lodräta, sedan lodräta mot vågräta
  const tol = 0.4 / p;
  for (const [o1, o2] of [["h", "v"], ["v", "h"]]) {
    const P = ut.filter((s) => s.o === o2);
    for (const w of ut) {
      if (w.o !== o1) continue;
      for (const k of ["s0", "s1"]) {
        let bast = null, bd = tol;
        for (const v of P) { const d = Math.abs(v.c - w[k]); if (d <= bd && w.c >= v.s0 - tol && w.c <= v.s1 + tol) { bd = d; bast = v; } }
        if (!bast) continue;
        w[k] = bast.c; if (w.c < bast.s0) bast.s0 = w.c; if (w.c > bast.s1) bast.s1 = w.c;
      }
    }
  }
  return ut.filter((s) => (s.s1 - s.s0) * p >= 0.3);
}

export const vfMetoder = {
  vfNyckel(u) { return u ? [u.media, u.x, u.z, u.mpp, u.rot, u.b].join("|") : ""; },
  vfAktuell() { const v = this.vf, u = this.ul(); return v && v.van === this.van && v.nyckel === this.vfNyckel(u) ? v : null; },
  async vfHitta() {
    const u = this.ul(); if (!u) return;
    const img = this.ulBild(u);
    if (!img) return this.meddela("Bilden är inte hämtad än. Vänta en stund och försök igen.", true);
    this.vfUpp = true; this.ritaVf(); this.meddela("Letar efter väggar i bilden …");
    await new Promise((ok) => setTimeout(ok, 30));
    let S;
    try {
      const W = img.naturalWidth, H = img.naturalHeight, c = document.createElement("canvas"); c.width = W; c.height = H;
      const x = c.getContext("2d", { willReadFrequently: true }); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.drawImage(img, 0, 0);
      S = hittaSegment(x.getImageData(0, 0, W, H).data, W, H, u.mpp * u.b / W, !!this.vfTunna);
      if (S) S = this.vfTillVarld(u, S, u.b / W);
    } catch (e) { S = undefined; }
    this.vfUpp = false;
    if (S === undefined) { this.vf = null; this.ritaVf(); return this.meddela("Bilden gick inte att läsa. Byt bild och försök igen.", true); }
    if (S === null) { this.vf = null; this.ritaVf(); return this.meddela("Bilden har för mycket mönster för att hitta väggar. Prova en skannad ritning eller rita av den.", true); }
    this.vf = { van: this.van, nyckel: this.vfNyckel(u), lista: S.lista.map((f) => Object.assign(f, { val: true })), tunna: !!this.vfTunna, utan: S.utan, dubbl: S.dubbl };
    this.vfFokus = -1; this.ritaVf(); this.rita();
    const n = this.vf.lista.length;
    if (!n) return this.meddela(`Hittade inga väggar i bilden${S.dubbl ? " som inte redan är ritade" : ""}.${this.vfTunna || S.dubbl ? "" : " Prova att kryssa i Ta med tunna linjer."}`);
    this.meddela(`${n === 1 ? "Ett väggförslag" : n + " väggförslag"} visas streckade och numrerade i ritningen. Kryssa ur de som inte är väggar och välj Använd valda.`);
    const f = this.dlg.querySelector(".rtvf [data-vf='0']"); if (f) f.focus();
  },
  // segment (bildpixlar) → väggar i världen { a, b, t, typ, L }; f = bildpixlar per canvaspixel
  vfTillVarld(u, S, f) {
    const rak = Math.abs(((u.rot % 90) + 90) % 90) < 0.05 || Math.abs(((u.rot % 90) + 90) % 90 - 90) < 0.05;
    const q = (X, Y) => this.ulTillV(u, [X * f - u.b / 2, Y * f - u.h / 2]), snap = (p) => rak ? [avr(p[0]), avr(p[1])] : [cm(p[0]), cm(p[1])];
    const finns = this.vg(), lista = []; let dubbl = 0;
    for (const s of S) {
      const a = snap(s.o === "h" ? q(s.s0, s.c) : q(s.c, s.s0)), b = snap(s.o === "h" ? q(s.s1, s.c) : q(s.c, s.s1));
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) continue;
      const t = s.lin ? this.tjocklek() : Math.min(0.5, Math.max(0.05, cm(s.t * f * u.mpp)));
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const lik = finns.some((w) => {   // redan ritad vägg på samma ställe
        const wl = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, wx = (w.b[0] - w.a[0]) / wl, wz = (w.b[1] - w.a[1]) / wl;
        if (Math.abs(ux * wz - uz * wx) > 0.1) return false;
        if (Math.abs((m[0] - w.a[0]) * -wz + (m[1] - w.a[1]) * wx) > Math.max(0.15, w.t)) return false;
        const p0 = (a[0] - w.a[0]) * wx + (a[1] - w.a[1]) * wz, p1 = (b[0] - w.a[0]) * wx + (b[1] - w.a[1]) * wz;
        return Math.min(wl, Math.max(p0, p1)) - Math.max(0, Math.min(p0, p1)) > 0.5 * L;
      });
      if (lik) { dubbl++; continue; }
      if (lista.some((g) => Math.hypot(g.a[0] - a[0], g.a[1] - a[1]) < 0.05 && Math.hypot(g.b[0] - b[0], g.b[1] - b[1]) < 0.05)) continue;
      lista.push({ a, b, t, typ: s.lin ? "linje" : "vagg", L });
    }
    lista.sort((x, y) => y.L - x.L);
    return { lista: lista.slice(0, MAXF), utan: Math.max(0, lista.length - MAXF), dubbl };
  },
  vfRikt(f) { return Math.abs(f.a[1] - f.b[1]) < 0.01 ? "vågrät" : Math.abs(f.a[0] - f.b[0]) < 0.01 ? "lodrät" : "sned"; },
  ritaVf() {
    const fs = this.dlg && this.dlg.querySelector(".rtvf"); if (!fs) return;
    const u = this.ul(); fs.hidden = !u; if (!u) { fs.innerHTML = "<legend>Väggar ur bilden</legend>"; return; }
    if (!fs.dataset.lyss) {   // fokus i listan markerar förslaget i ritningen
      fs.dataset.lyss = "1";
      fs.addEventListener("focusin", (e) => { const i = e.target.dataset && e.target.dataset.vf; const n = /^\d+$/.test(i || "") ? Number(i) : -1; if (n !== this.vfFokus) { this.vfFokus = n; this.rita(); } });
      fs.addEventListener("focusout", () => { if (this.vfFokus >= 0) { this.vfFokus = -1; this.rita(); } });
    }
    const v = this.vfAktuell(), upp = this.vfUpp ? ' disabled aria-busy="true"' : "";
    const tunna = `<label class="rtrad" for="rtvft"><input type="checkbox" id="rtvft" data-vf="tunna"${this.vfTunna ? " checked" : ""}> <span>Ta med tunna linjer (enkla streck, till exempel en skiss)</span></label>`;
    if (!v || !v.lista.length) {
      fs.innerHTML = `<legend>Väggar ur bilden</legend>
        <p class="rthj">Låt ritaren leta efter raka väggar i underlaget och föreslå dem. Sätt skalan först. Det fungerar bäst med en rak, skannad ritning; vrid bilden så att väggarna går rakt.</p>
        ${v ? `<p class="rthj">Inga nya väggar hittades${v.dubbl ? ` (${v.dubbl} finns redan ritade)` : ""}.</p>` : ""}
        ${tunna}<div class="rtrad"><button type="button" class="rtk" data-rt="vfhitta"${upp}>${this.vfUpp ? "Letar …" : "Föreslå väggar ur bilden"}</button></div>`;
      return;
    }
    const k = v.lista.filter((f) => f.val).length, n = v.lista.length;
    fs.innerHTML = `<legend>Väggförslag ur bilden</legend>
      <p class="rthj">${n === 1 ? "Ett förslag" : n + " förslag"} streckade och numrerade i ritningen${v.utan ? ` (de ${n} längsta; ${v.utan} till visas när de här är klara)` : ""}. Kryssa ur det som inte är väggar, till exempel möbler eller måttlinjer. Dörröppningar blir hela väggar – lägg dörrarna efteråt.</p>
      <div class="rtvfl" role="group" aria-label="Väggförslag">${v.lista.map((f, i) => `<label class="${f.val ? "" : "av"}"><input type="checkbox" data-vf="${i}"${f.val ? " checked" : ""}> Vägg ${i + 1}: ${m2(f.L)} m, ${tal(f.t * 100, 0)} cm, ${this.vfRikt(f)}${f.typ === "linje" ? " (tunn linje)" : ""}</label>`).join("")}</div>
      <div class="rtrad"><button type="button" class="rtk" data-rt="vfalla">Använd alla (${n})</button><button type="button" class="rtk" data-rt="vfvalda"${k ? "" : ' aria-disabled="true"'}>Använd valda (${k})</button><button type="button" class="rtk" data-rt="vfnej">Inte nu</button></div>
      ${tunna}<p class="rthj">Ändrar du tunna linjer, skala eller läge: välj Inte nu och leta igen.</p>`;
  },
  vfAndra(t) {   // change på fält med data-vf; true = hanterad
    const f = t.dataset && t.dataset.vf; if (f == null) return false;
    if (f === "tunna") { this.vfTunna = t.checked; return true; }
    const v = this.vfAktuell(), g = v && v.lista[Number(f)]; if (!g) return true;
    g.val = t.checked; t.parentElement.classList.toggle("av", !g.val);
    const k = v.lista.filter((x) => x.val).length, b = this.dlg.querySelector('[data-rt="vfvalda"]');
    if (b) { b.textContent = `Använd valda (${k})`; if (k) b.removeAttribute("aria-disabled"); else b.setAttribute("aria-disabled", "true"); }
    this.rita(); return true;
  },
  vfKlick(a) {   // knappar med data-rt="vf…"; true = hanterad
    if (!a.startsWith("vf")) return false;
    if (a === "vfhitta") { if (!this.vfUpp) this.vfHitta(); return true; }
    const v = this.vfAktuell();
    if (a === "vfnej") {
      this.vf = null; this.vfFokus = -1; this.ritaVf(); this.rita(); this.meddela("Väggförslagen är dolda.");
      const b = this.dlg.querySelector('[data-rt="vfhitta"]'); if (b) b.focus(); return true;
    }
    if (!v) return true;
    const L = v.lista.filter((f) => a === "vfalla" || f.val);
    if (!L.length) { this.meddela("Inga förslag är valda. Kryssa i de väggar du vill ha.", true); return true; }
    const plats = GRANS.vaggar - this.plan.vaggar.length;
    if (plats <= 0) { this.meddela(`Ritningen har redan ${GRANS.vaggar} väggar, som är högst.`, true); return true; }
    this.fore(); let n = 0; for (const f of L.slice(0, plats)) if (this.laggVagg(f.a, f.b, f.t)) n++;
    this.vf = null; this.vfFokus = -1; this.efter("");
    const ytor = (this.forslag || []).length;
    this.meddela(`${n === 1 ? "En vägg" : n + " väggar"} tillagda från bilden${L.length > n ? ` (${L.length - n} fick inte plats, högst ${GRANS.vaggar})` : ""}. ${ytor ? `Väggarna sluter ${ytor === 1 ? "en yta" : ytor + " ytor"} – Gör till rum finns under Förslag på rum.` : "Ångra tar bort dem igen."}`);
    const fb = this.dlg.querySelector(ytor ? ".rtforslag button" : '[data-rt="vfhitta"]'); if (fb) fb.focus();
    return true;
  },
  ritaVfMark(x, etikett) {   // streckade förslag; valda gröna och tjocka, urkryssade tunna grå; fokuserat gult
    const v = this.vfAktuell(); if (!v) return;
    v.lista.forEach((f, i) => {
      const [ax, ay] = this.tillSk(f.a), [bx, by] = this.tillSk(f.b), fok = i === this.vfFokus;
      x.lineCap = "butt"; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by);
      if (fok) { x.setLineDash([]); x.strokeStyle = "#ffd27a"; x.lineWidth = Math.max(6, f.t * this.vy.s + 4); x.stroke(); }
      x.setLineDash(f.val ? [10, 6] : [4, 6]); x.strokeStyle = f.val ? "#7ee2a8" : "#8a93a8"; x.lineWidth = f.val ? Math.max(3, f.t * this.vy.s) : 2; x.stroke(); x.setLineDash([]);
      x.textAlign = "center"; etikett(String(i + 1), (ax + bx) / 2, (ay + by) / 2 - 8, fok ? "#ffd27a" : f.val ? "#7ee2a8" : "#c9d2ea");
    });
  },
};
