// Rum ur dammsugarkartan i husritaren (GENOMGANG #19 steg 2). Bara admin (ritaren), bara läsning i HA.
// - Dreame (dreame-vacuum): camera.<x>_map har rooms {namn, x0,y0,x1,y1 i mm}. Varje rum föreslås som en rektangel
//   (roboten ger bara en ruta runt rummet, så rum som inte är rektangulära överlappar – det sägs i texten).
//   Läget: finns minst två rum med samma namn redan ritade passas kartan in mot dem (fn/robotar.js passaIn, samma
//   inpassning som robotlagret i 3D); annars hamnar rummen mitt i vyn och admin vrider/speglar/flyttar dem.
// - Roborock m.fl. (bara bild): kartbilden hämtas och läggs in som underlag (fn/underlag.js), sedan Väggar ur bilden.
// Inget skrivs förrän admin väljer Använd valda/alla; då blir förslagen vanliga rum (laggRum) med ångra.
import { esc, tal } from "../oversikt.js";
import { GRANS, yta } from "./planbygge.js";
import { rumLista, rumNamn, passaIn } from "./robotar.js";

const m2 = (v) => tal(v, 2);
const cm = (v) => Math.round(v * 100) / 100;
const STEG = [0.1, 0.5, 1];

export const DK_CSS = `
  .rtdk .rtdkl{max-height:16rem;overflow:auto;border:1px solid rgba(141,155,196,.4);border-radius:var(--sg-r);padding:2px 8px}
  .rtdk .rtdkl label{display:flex;align-items:center;gap:8px;min-height:44px;cursor:pointer}
  .rtdk .rtdkl label.av{color:#aab4cf}
  .rtdk .rtdkpil{display:grid;grid-template-columns:repeat(3,44px);gap:4px;margin:6px 0}
  .rtdk .rtdkpil button{min-width:44px;min-height:44px;padding:0;font-size:var(--sg-fs-ikon)}
  .rtdk select{min-height:44px;max-width:100%}
`;

// Källor i HA: kartor som hör till en dammsugare (samma enhet som en vacuum.*), eller som har rum.
export function dkKallor(h) {
  const S = (h && h.states) || {}, E = (h && h.entities) || {}, dammEnh = new Set();
  for (const [id, e] of Object.entries(E)) if (id.startsWith("vacuum.") && e && e.device_id) dammEnh.add(e.device_id);
  const ut = [];
  for (const [id, s] of Object.entries(S)) {
    if (!/^(camera|image)\./.test(id) || !s || s.state === "unavailable") continue;
    const a = s.attributes || {}, rum = rumLista(a.rooms).filter((r) => [r.x0, r.y0, r.x1, r.y1].every((v) => Number.isFinite(Number(v))) && Number(r.x1) > Number(r.x0) && Number(r.y1) > Number(r.y0));
    const e = E[id], damm = !!(e && e.device_id && dammEnh.has(e.device_id));
    if (!rum.length && !damm && !/(_map|karta)/.test(id)) continue;
    ut.push({ id, namn: a.friendly_name || id, rum, bild: a.entity_picture || "" });
  }
  return ut.sort((x, y) => y.rum.length - x.rum.length || x.namn.localeCompare(y.namn, "sv"));
}

export const dkMetoder = {
  dkHass() { return this.k._hassLive || this.k._hass; },
  dkAktuell() { const d = this.dk; return d && d.van === this.van ? d : null; },
  dkMitt(d) {
    const P = d.lista.flatMap((f) => f.p), xs = P.map((q) => q[0]), zs = P.map((q) => q[1]);
    return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  },
  // överlapp och dubbletter (namn som redan finns ritat) räknas om efter varje ändring
  dkMarkera(d) {
    const finns = new Set(this.rm().map((r) => (r.namn || "").toLowerCase()));
    const box = (f) => [Math.min(f.p[0][0], f.p[2][0]), Math.min(f.p[0][1], f.p[2][1]), Math.max(f.p[0][0], f.p[2][0]), Math.max(f.p[0][1], f.p[2][1])];
    d.lista.forEach((f) => { f.finns = finns.has(f.namn.toLowerCase()); f.over = []; });
    d.lista.forEach((f, i) => d.lista.forEach((g, j) => {
      if (j <= i) return; const a = box(f), b = box(g);
      if (Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.05 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.05) { f.over.push(g.namn); g.over.push(f.namn); }
    }));
  },
  dkForesla() {
    const h = this.dkHass(), K = dkKallor(h), k = K.find((x) => x.id === this.dkKalla) || K[0];
    if (!k || !k.rum.length) return this.meddela("Kartan har inga rum att föreslå. Använd kartbilden som underlag i stället.", true);
    const husRum = this.rm().filter((r) => r.p && r.p.length >= 3).map((r) => {
      const xs = r.p.map((q) => q[0]), zs = r.p.map((q) => q[1]);
      return { namn: r.namn || "", box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
    });
    let kal = passaIn(k.rum, husRum), passad = !!kal;
    if (!kal) kal = { byt: false, sx: -1, sz: 1, cx: 0, cz: 0 };   // Dreame: spegelvänd x (som robotlagret)
    const tillV = (X, Y) => [kal.cx + kal.sx * (kal.byt ? Y : X), kal.cz + kal.sz * (kal.byt ? X : Y)];
    const lista = k.rum.map((r) => {
      const a = tillV(r.x0 / 1000, r.y0 / 1000), b = tillV(r.x1 / 1000, r.y1 / 1000);
      const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]);
      return { namn: String(rumNamn(r) || "Rum").slice(0, GRANS.namn), p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map((q) => [cm(q[0]), cm(q[1])]), val: true };
    });
    const d = { van: this.van, kalla: k.id, kallNamn: k.namn, lista, passad };
    if (!passad) {   // mitt över det som redan är ritat, annars mitt i vyn
      const hn = this.horn(false), c = this.dkMitt(d);
      let mx = this.vy.cx, mz = this.vy.cz;
      if (hn.length > 1) { const xs = hn.map((q) => q[0]), zs = hn.map((q) => q[1]); mx = (Math.min(...xs) + Math.max(...xs)) / 2; mz = (Math.min(...zs) + Math.max(...zs)) / 2; }
      const dx = Math.round((mx - c[0]) * 10) / 10, dz = Math.round((mz - c[1]) * 10) / 10;
      for (const f of lista) f.p = f.p.map((q) => [cm(q[0] + dx), cm(q[1] + dz)]);
    }
    this.dkMarkera(d);
    for (const f of lista) if (f.finns) f.val = false;
    this.dk = d; this.dkFokus = -1; this.ritaDk(); this.rita();
    const n = lista.length, o = lista.filter((f) => f.over.length).length;
    this.meddela(`${n === 1 ? "Ett rum" : n + " rum"} från ${k.namn} visas streckade i ritningen${passad ? `, inpassade mot ${kal.n} rum med samma namn` : ". Vrid, spegla och flytta dem tills de ligger rätt"}.${o ? ` ${o} överlappar, eftersom dammsugaren bara ger en ruta runt varje rum.` : ""}`);
    const f = this.dlg.querySelector(".rtdk [data-dk='0']"); if (f) f.focus();
  },
  dkFlytta(dx, dz) { const d = this.dkAktuell(); if (!d) return; for (const f of d.lista) f.p = f.p.map((q) => [cm(q[0] + dx), cm(q[1] + dz)]); this.dkMarkera(d); this.rita(); },
  dkVrid() {   // 90° medurs runt gruppens mitt
    const d = this.dkAktuell(); if (!d) return; const [cx, cz] = this.dkMitt(d);
    for (const f of d.lista) f.p = f.p.map((q) => [cm(cx - (q[1] - cz)), cm(cz + (q[0] - cx))]);
    this.dkMarkera(d); this.rita();
  },
  dkSpegla() {   // vänd höger–vänster runt gruppens mitt
    const d = this.dkAktuell(); if (!d) return; const [cx] = this.dkMitt(d);
    for (const f of d.lista) f.p = f.p.map((q) => [cm(2 * cx - q[0]), q[1]]);
    this.dkMarkera(d); this.rita();
  },
  async dkBild() {   // kartbilden som underlag (fn/underlag.js gör resten: kodning, uppladdning, skala)
    const h = this.dkHass(), k = dkKallor(h).find((x) => x.id === this.dkKalla) || dkKallor(h)[0];
    if (!k || !k.bild) return this.meddela("Kartan har ingen bild att hämta just nu.", true);
    this.dkUpp = true; this.ritaDk(); this.meddela("Hämtar kartbilden …");
    try {
      const url = h && h.hassUrl && !/^(data:|https?:)/.test(k.bild) ? h.hassUrl(k.bild) : k.bild;
      const r = await fetch(url, { credentials: "same-origin" }); if (!r.ok) throw new Error("svar " + r.status);
      const b = await r.blob(); if (!/^image\//.test(b.type || "image/")) throw new Error("svaret är ingen bild");
      this.dkUpp = false; this.ritaDk();
      await this.ulLaddaUpp({ files: [new File([b], "karta.png", { type: b.type || "image/png" })] });
    } catch (e) {
      this.dkUpp = false; this.ritaDk();
      this.meddela(`Kunde inte hämta kartbilden (${e && e.message ? e.message : "fel"}). Spara en skärmbild av kartan i appen och välj den under Underlag i stället.`, true);
    }
  },
  ritaDk() {
    const fs = this.dlg && this.dlg.querySelector(".rtdk"); if (!fs) return;
    const K = dkKallor(this.dkHass()); fs.hidden = !K.length; if (!K.length) return;
    if (!K.some((x) => x.id === this.dkKalla)) this.dkKalla = K[0].id;
    if (!fs.dataset.lyss) {   // fokus i listan markerar rummet i ritningen
      fs.dataset.lyss = "1";
      fs.addEventListener("focusin", (e) => { const i = e.target.dataset && e.target.dataset.dk; const n = /^\d+$/.test(i || "") ? Number(i) : -1; if (n !== this.dkFokus) { this.dkFokus = n; this.rita(); } });
      fs.addEventListener("focusout", () => { if (this.dkFokus >= 0) { this.dkFokus = -1; this.rita(); } });
    }
    const k = K.find((x) => x.id === this.dkKalla), d = this.dkAktuell(), upp = this.dkUpp ? ' disabled aria-busy="true"' : "";
    const val = K.length > 1 ? `<label class="rtrad" for="rtdkk">Karta <select id="rtdkk" data-dk="kalla">${K.map((x) => `<option value="${esc(x.id)}"${x.id === k.id ? " selected" : ""}>${esc(x.namn)}${x.rum.length ? ` (${x.rum.length} rum)` : " (bara bild)"}</option>`).join("")}</select></label>` : `<p class="rthj">Karta: ${esc(k.namn)}${k.rum.length ? ` (${k.rum.length} rum)` : " (bara bild)"}.</p>`;
    const knappar = `<div class="rtrad">${k.rum.length ? `<button type="button" class="rtk" data-rt="dkforesla">${d ? "Föreslå rummen igen" : "Föreslå rum ur kartan"}</button>` : ""}${k.bild ? `<button type="button" class="rtk" data-rt="dkbild"${upp}>${this.dkUpp ? "Hämtar …" : "Använd kartbilden som underlag"}</button>` : ""}</div>`;
    if (!d || !d.lista.length) {
      fs.innerHTML = `<legend>Rum ur dammsugarkartan</legend>
        <p class="rthj">${k.rum.length ? "Dammsugaren känner till rummens namn och ungefärliga storlek. Ritaren föreslår dem som rektanglar som du sedan justerar." : "Den här kartan har bara en bild. Lägg den som underlag och låt ritaren föreslå väggar ur den."}</p>
        ${val}${knappar}`;
      return;
    }
    const n = d.lista.length, kv = d.lista.filter((f) => f.val).length, st = STEG[this.dkSteg || 0];
    const pil = (dx, dz, t, txt) => `<button type="button" class="rtk" data-rt="dkpil" data-dx="${dx}" data-dz="${dz}" aria-label="Flytta rummen ${t} ${tal(st * 100, 0)} cm">${txt}</button>`;
    fs.innerHTML = `<legend>Rum ur dammsugarkartan</legend>
      <p class="rthj">${n === 1 ? "Ett rum" : n + " rum"} från ${esc(d.kallNamn)} streckade i ritningen${d.passad ? ", inpassade mot rum med samma namn" : ""}. Dammsugaren ger bara en ruta runt varje rum: rum som inte är rektangulära blir för stora och överlappar. Justera hörnen efteråt.</p>
      <div class="rtdkl" role="group" aria-label="Rum ur dammsugarkartan">${d.lista.map((f, i) => {
        const [x0, z0] = f.p[0], [x1, z1] = f.p[2], not = [f.finns ? "finns redan" : "", f.over.length ? "överlappar " + f.over.join(", ") : ""].filter(Boolean).join("; ");
        return `<label class="${f.val ? "" : "av"}"><input type="checkbox" data-dk="${i}"${f.val ? " checked" : ""}> ${esc(f.namn)}: ${m2(Math.abs(x1 - x0))} × ${m2(Math.abs(z1 - z0))} m${not ? ` (${esc(not)})` : ""}</label>`;
      }).join("")}</div>
      <p class="rthj">Ligger de fel? Vrid, spegla eller flytta alla rum på en gång.</p>
      <div class="rtrad"><button type="button" class="rtk" data-rt="dkvrid">Vrid 90°</button><button type="button" class="rtk" data-rt="dkspegla">Spegla höger–vänster</button>
        <label for="rtdks">Steg <select id="rtdks" data-dk="steg">${STEG.map((s, i) => `<option value="${i}"${i === (this.dkSteg || 0) ? " selected" : ""}>${tal(s * 100, 0)} cm</option>`).join("")}</select></label></div>
      <div class="rtdkpil" role="group" aria-label="Flytta rummen"><span></span>${pil(0, -1, "uppåt", "↑")}<span></span>${pil(-1, 0, "åt vänster", "←")}<span></span>${pil(1, 0, "åt höger", "→")}<span></span>${pil(0, 1, "nedåt", "↓")}<span></span></div>
      <div class="rtrad"><button type="button" class="rtk" data-rt="dkalla">Använd alla (${n})</button><button type="button" class="rtk" data-rt="dkvalda"${kv ? "" : ' aria-disabled="true"'}>Använd valda (${kv})</button><button type="button" class="rtk" data-rt="dknej">Inte nu</button></div>
      ${val}`;
  },
  dkAndra(t) {   // change på fält med data-dk; true = hanterad
    const f = t.dataset && t.dataset.dk; if (f == null) return false;
    if (f === "kalla") { this.dkKalla = t.value; this.dk = null; this.ritaDk(); this.rita(); const b = this.dlg.querySelector("#rtdkk"); if (b) b.focus(); return true; }
    if (f === "steg") { this.dkSteg = Math.max(0, Math.min(STEG.length - 1, Number(t.value) || 0)); this.dlg.querySelectorAll('.rtdk [data-rt="dkpil"]').forEach((b) => { b.setAttribute("aria-label", b.getAttribute("aria-label").replace(/\d+ cm$/, tal(STEG[this.dkSteg] * 100, 0) + " cm")); }); return true; }
    const d = this.dkAktuell(), g = d && d.lista[Number(f)]; if (!g) return true;
    g.val = t.checked; t.parentElement.classList.toggle("av", !g.val);
    const k = d.lista.filter((x) => x.val).length, b = this.dlg.querySelector('[data-rt="dkvalda"]');
    if (b) { b.textContent = `Använd valda (${k})`; if (k) b.removeAttribute("aria-disabled"); else b.setAttribute("aria-disabled", "true"); }
    this.rita(); return true;
  },
  dkKlick(a, el) {   // knappar med data-rt="dk…"; true = hanterad
    if (!a.startsWith("dk")) return false;
    if (a === "dkforesla") { this.dkForesla(); return true; }
    if (a === "dkbild") { if (!this.dkUpp) this.dkBild(); return true; }
    const d = this.dkAktuell();
    if (a === "dknej") {
      this.dk = null; this.dkFokus = -1; this.ritaDk(); this.rita(); this.meddela("Rummen från dammsugarkartan är dolda.");
      const b = this.dlg.querySelector('[data-rt="dkforesla"]'); if (b) b.focus(); return true;
    }
    if (!d) return true;
    const st = STEG[this.dkSteg || 0];
    if (a === "dkpil" && el) { this.dkFlytta(Number(el.dataset.dx) * st, Number(el.dataset.dz) * st); this.ritaDk(); this.dkAterFokus(el); return true; }
    if (a === "dkvrid") { this.dkVrid(); this.ritaDk(); this.dkAterFokus(el); this.meddela("Rummen vridna 90° medurs."); return true; }
    if (a === "dkspegla") { this.dkSpegla(); this.ritaDk(); this.dkAterFokus(el); this.meddela("Rummen speglade höger–vänster."); return true; }
    const L = d.lista.filter((f) => a === "dkalla" || f.val);
    if (!L.length) { this.meddela("Inga rum är valda. Kryssa i de rum du vill ha.", true); return true; }
    const plats = GRANS.rum - this.plan.rum.length;
    if (plats <= 0) { this.meddela(`Ritningen har redan ${GRANS.rum} rum, som är högst.`, true); return true; }
    this.fore(); let n = 0, ar = 0;
    for (const f of L.slice(0, plats)) { const r = this.laggRum(f.p, f.namn); if (r) { n++; ar += Math.abs(yta(r.p)); } }
    this.dk = null; this.dkFokus = -1; this.efter("");
    this.meddela(`${n === 1 ? "Ett rum" : n + " rum"} tillagda från dammsugarkartan (${m2(ar)} m² sammanlagt)${L.length > n ? `, ${L.length - n} fick inte plats (högst ${GRANS.rum})` : ""}. Rummen har inga väggar än: rita väggarna längs rummen eller använd Väggar ur bilden.`);
    const b = this.dlg.querySelector('[data-rt="dkforesla"]'); if (b) b.focus();
    return true;
  },
  dkAterFokus(el) {   // knappen ritas om; fokus tillbaka till samma knapp
    if (!el) return; const sel = el.dataset.rt === "dkpil" ? `.rtdk [data-rt="dkpil"][data-dx="${el.dataset.dx}"][data-dz="${el.dataset.dz}"]` : `.rtdk [data-rt="${el.dataset.rt}"]`;
    const b = this.dlg.querySelector(sel); if (b) b.focus();
  },
  ritaDkMark(x, etikett) {   // streckade rutor; valda lila, urkryssade grå, fokuserat gult
    const d = this.dkAktuell(); if (!d) return;
    d.lista.forEach((f, i) => {
      const fok = i === this.dkFokus; x.beginPath();
      f.p.forEach((q, j) => { const [a, b] = this.tillSk(q); j ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath();
      if (f.val) { x.fillStyle = "rgba(212,176,255,.12)"; x.fill(); }
      x.setLineDash(f.val ? [10, 6] : [4, 6]); x.strokeStyle = fok ? "#ffd27a" : f.val ? "#d4b0ff" : "#8a93a8"; x.lineWidth = fok ? 4 : f.val ? 2.5 : 1.5; x.stroke(); x.setLineDash([]);
      const P = f.p.map((q) => this.tillSk(q)), cx = P.reduce((s, q) => s + q[0], 0) / 4, cy = P.reduce((s, q) => s + q[1], 0) / 4;
      x.textAlign = "center"; etikett(f.namn, cx, cy + 22, fok ? "#ffd27a" : f.val ? "#d4b0ff" : "#c9d2ea");
    });
  },
};
