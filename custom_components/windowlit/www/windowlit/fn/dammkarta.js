// Rum ur dammsugarkartan i husritaren (GENOMGANG #19 steg 2). Bara admin (ritaren), bara läsning i HA.
// - Dreame (dreame-vacuum): camera.<x>_map har rooms {namn, x0,y0,x1,y1 i mm}. Varje rum föreslås som en rektangel
//   (roboten ger bara en ruta runt rummet, så rum som inte är rektangulära överlappar – det sägs i texten).
//   Läget: finns minst två rum med samma namn redan ritade passas kartan in mot dem (fn/robotar.js passaIn, samma
//   inpassning som robotlagret i 3D); annars hamnar rummen mitt i vyn och admin vrider/speglar/flyttar dem.
// - Roborock m.fl. (bara bild): kartbilden hämtas och läggs in som underlag (fn/underlag.js), sedan Väggar ur bilden.
// Inget skrivs förrän admin väljer Använd valda/alla; då blir förslagen vanliga rum (laggRum) med ångra.
import { esc, number } from "../oversikt.js";
import { LIMIT, surface } from "./planbygge.js";
import { roomList, nameOfRoom, fitIn } from "./robotar.js";

const m2 = (v) => number(v, 2);
const cm = (v) => Math.round(v * 100) / 100;
const STEP = [0.1, 0.5, 1];

export const DK_CSS = `
  .rtdk .rtdkl{max-height:16rem;overflow:auto;border:1px solid rgba(141,155,196,.4);border-radius:var(--sg-r);padding:2px 8px}
  .rtdk .rtdkl label{display:flex;align-items:center;gap:8px;min-height:44px;cursor:pointer}
  .rtdk .rtdkl label.av{color:#aab4cf}
  .rtdk .rtdkpil{display:grid;grid-template-columns:repeat(3,44px);gap:4px;margin:6px 0}
  .rtdk .rtdkpil button{min-width:44px;min-height:44px;padding:0;font-size:var(--sg-fs-ikon)}
  .rtdk select{min-height:44px;max-width:100%}
`;

// Källor i HA: kartor som hör till en dammsugare (samma enhet som en vacuum.*), eller som har rum.
export function dkSources(h) {
  const S = (h && h.states) || {}, E = (h && h.entities) || {}, dustEnh = new Set();
  for (const [id, e] of Object.entries(E)) if (id.startsWith("vacuum.") && e && e.device_id) dustEnh.add(e.device_id);
  const out = [];
  for (const [id, s] of Object.entries(S)) {
    if (!/^(camera|image)\./.test(id) || !s || s.state === "unavailable") continue;
    const a = s.attributes || {}, room = roomList(a.rooms).filter((r) => [r.x0, r.y0, r.x1, r.y1].every((v) => Number.isFinite(Number(v))) && Number(r.x1) > Number(r.x0) && Number(r.y1) > Number(r.y0));
    const e = E[id], dust = !!(e && e.device_id && dustEnh.has(e.device_id));
    if (!room.length && !dust && !/(_map|karta)/.test(id)) continue;
    out.push({ id, nameLabel: a.friendly_name || id, room, image: a.entity_picture || "" });
  }
  return out.sort((x, y) => y.room.length - x.room.length || x.nameLabel.localeCompare(y.nameLabel, "sv"));
}

export const dkMethods = {
  dkHass() { return this.k._hassLive || this.k._hass; },
  dkCurrent() { const d = this.dk; return d && d.storey === this.storey ? d : null; },
  dkMiddle(d) {
    const P = d.itemList.flatMap((f) => f.p), xs = P.map((q) => q[0]), zs = P.map((q) => q[1]);
    return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  },
  // överlapp och dubbletter (namn som redan finns ritat) räknas om efter varje ändring
  dkHighlight(d) {
    const finns = new Set(this.rm().map((r) => (r.nameLabel || "").toLowerCase()));
    const box = (f) => [Math.min(f.p[0][0], f.p[2][0]), Math.min(f.p[0][1], f.p[2][1]), Math.max(f.p[0][0], f.p[2][0]), Math.max(f.p[0][1], f.p[2][1])];
    d.itemList.forEach((f) => { f.finns = finns.has(f.nameLabel.toLowerCase()); f.over = []; });
    d.itemList.forEach((f, i) => d.itemList.forEach((g, j) => {
      if (j <= i) return; const a = box(f), b = box(g);
      if (Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.05 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.05) { f.over.push(g.nameLabel); g.over.push(f.nameLabel); }
    }));
  },
  dkSuggest() {
    const h = this.dkHass(), K = dkSources(h), k = K.find((x) => x.id === this.dkSource) || K[0];
    if (!k || !k.room.length) return this.notify("Kartan har inga rum att föreslå. Använd kartbilden som underlag i stället.", true);
    const houseRoom = this.rm().filter((r) => r.p && r.p.length >= 3).map((r) => {
      const xs = r.p.map((q) => q[0]), zs = r.p.map((q) => q[1]);
      return { nameLabel: r.nameLabel || "", box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
    });
    let cal = fitIn(k.room, houseRoom), fitted = !!cal;
    if (!cal) cal = { swap: false, sx: -1, sz: 1, cx: 0, cz: 0 };   // Dreame: spegelvänd x (som robotlagret)
    const toV = (X, Y) => [cal.cx + cal.sx * (cal.swap ? Y : X), cal.cz + cal.sz * (cal.swap ? X : Y)];
    const itemList = k.room.map((r) => {
      const a = toV(r.x0 / 1000, r.y0 / 1000), b = toV(r.x1 / 1000, r.y1 / 1000);
      const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]);
      return { nameLabel: String(nameOfRoom(r) || "Rum").slice(0, LIMIT.nameLabel), p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map((q) => [cm(q[0]), cm(q[1])]), choice: true };
    });
    const d = { storey: this.storey, source: k.id, coldName: k.nameLabel, itemList, fitted };
    if (!fitted) {   // mitt över det som redan är ritat, annars mitt i vyn
      const hn = this.corner(false), c = this.dkMiddle(d);
      let mx = this.view.cx, mz = this.view.cz;
      if (hn.length > 1) { const xs = hn.map((q) => q[0]), zs = hn.map((q) => q[1]); mx = (Math.min(...xs) + Math.max(...xs)) / 2; mz = (Math.min(...zs) + Math.max(...zs)) / 2; }
      const dx = Math.round((mx - c[0]) * 10) / 10, dz = Math.round((mz - c[1]) * 10) / 10;
      for (const f of itemList) f.p = f.p.map((q) => [cm(q[0] + dx), cm(q[1] + dz)]);
    }
    this.dkHighlight(d);
    for (const f of itemList) if (f.finns) f.choice = false;
    this.dk = d; this.dkFocus = -1; this.drawDk(); this.draw();
    const n = itemList.length, o = itemList.filter((f) => f.over.length).length;
    this.notify(`${n === 1 ? "Ett rum" : n + " rum"} från ${k.nameLabel} visas streckade i ritningen${fitted ? `, inpassade mot ${cal.n} rum med samma namn` : ". Vrid, spegla och flytta dem tills de ligger rätt"}.${o ? ` ${o} överlappar, eftersom dammsugaren bara ger en ruta runt varje rum.` : ""}`);
    const f = this.dlg.querySelector(".rtdk [data-dk='0']"); if (f) f.focus();
  },
  dkRelocate(dx, dz) { const d = this.dkCurrent(); if (!d) return; for (const f of d.itemList) f.p = f.p.map((q) => [cm(q[0] + dx), cm(q[1] + dz)]); this.dkHighlight(d); this.draw(); },
  dkTurn() {   // 90° medurs runt gruppens mitt
    const d = this.dkCurrent(); if (!d) return; const [cx, cz] = this.dkMiddle(d);
    for (const f of d.itemList) f.p = f.p.map((q) => [cm(cx - (q[1] - cz)), cm(cz + (q[0] - cx))]);
    this.dkHighlight(d); this.draw();
  },
  dkMirror() {   // vänd höger–vänster runt gruppens mitt
    const d = this.dkCurrent(); if (!d) return; const [cx] = this.dkMiddle(d);
    for (const f of d.itemList) f.p = f.p.map((q) => [cm(2 * cx - q[0]), q[1]]);
    this.dkHighlight(d); this.draw();
  },
  async dkImage() {   // kartbilden som underlag (fn/underlag.js gör resten: kodning, uppladdning, skala)
    const h = this.dkHass(), k = dkSources(h).find((x) => x.id === this.dkSource) || dkSources(h)[0];
    if (!k || !k.image) return this.notify("Kartan har ingen bild att hämta just nu.", true);
    this.dkUp = true; this.drawDk(); this.notify("Hämtar kartbilden …");
    try {
      const url = h && h.hassUrl && !/^(data:|https?:)/.test(k.image) ? h.hassUrl(k.image) : k.image;
      const r = await fetch(url, { credentials: "same-origin" }); if (!r.ok) throw new Error("svar " + r.status);
      const b = await r.blob(); if (!/^image\//.test(b.type || "image/")) throw new Error("svaret är ingen bild");
      this.dkUp = false; this.drawDk();
      await this.ulLoadUp({ files: [new File([b], "karta.png", { type: b.type || "image/png" })] });
    } catch (e) {
      this.dkUp = false; this.drawDk();
      this.notify(`Kunde inte hämta kartbilden (${e && e.message ? e.message : "fel"}). Spara en skärmbild av kartan i appen och välj den under Underlag i stället.`, true);
    }
  },
  drawDk() {
    const fs = this.dlg && this.dlg.querySelector(".rtdk"); if (!fs) return;
    const K = dkSources(this.dkHass()); fs.hidden = !K.length; if (!K.length) return;
    if (!K.some((x) => x.id === this.dkSource)) this.dkSource = K[0].id;
    if (!fs.dataset.lyss) {   // fokus i listan markerar rummet i ritningen
      fs.dataset.lyss = "1";
      fs.addEventListener("focusin", (e) => { const i = e.target.dataset && e.target.dataset.dk; const n = /^\d+$/.test(i || "") ? Number(i) : -1; if (n !== this.dkFocus) { this.dkFocus = n; this.draw(); } });
      fs.addEventListener("focusout", () => { if (this.dkFocus >= 0) { this.dkFocus = -1; this.draw(); } });
    }
    const k = K.find((x) => x.id === this.dkSource), d = this.dkCurrent(), up = this.dkUp ? ' disabled aria-busy="true"' : "";
    const choice = K.length > 1 ? `<label class="rtrad" for="rtdkk">Karta <select id="rtdkk" data-dk="source">${K.map((x) => `<option value="${esc(x.id)}"${x.id === k.id ? " selected" : ""}>${esc(x.nameLabel)}${x.room.length ? ` (${x.room.length} rum)` : " (bara bild)"}</option>`).join("")}</select></label>` : `<p class="rthj">Karta: ${esc(k.nameLabel)}${k.room.length ? ` (${k.room.length} rum)` : " (bara bild)"}.</p>`;
    const buttons = `<div class="rtrad">${k.room.length ? `<button type="button" class="rtk" data-rt="dkforesla">${d ? "Föreslå rummen igen" : "Föreslå rum ur kartan"}</button>` : ""}${k.image ? `<button type="button" class="rtk" data-rt="dkbild"${up}>${this.dkUp ? "Hämtar …" : "Använd kartbilden som underlag"}</button>` : ""}</div>`;
    if (!d || !d.itemList.length) {
      fs.innerHTML = `<legend>Rum ur dammsugarkartan</legend>
        <p class="rthj">${k.room.length ? "Dammsugaren känner till rummens namn och ungefärliga storlek. Ritaren föreslår dem som rektanglar som du sedan justerar." : "Den här kartan har bara en bild. Lägg den som underlag och låt ritaren föreslå väggar ur den."}</p>
        ${choice}${buttons}`;
      return;
    }
    const n = d.itemList.length, kv = d.itemList.filter((f) => f.choice).length, st = STEP[this.dkStep || 0];
    const arrow = (dx, dz, t, txt) => `<button type="button" class="rtk" data-rt="dkpil" data-dx="${dx}" data-dz="${dz}" aria-label="Flytta rummen ${t} ${number(st * 100, 0)} cm">${txt}</button>`;
    fs.innerHTML = `<legend>Rum ur dammsugarkartan</legend>
      <p class="rthj">${n === 1 ? "Ett rum" : n + " rum"} från ${esc(d.coldName)} streckade i ritningen${d.fitted ? ", inpassade mot rum med samma namn" : ""}. Dammsugaren ger bara en ruta runt varje rum: rum som inte är rektangulära blir för stora och överlappar. Justera hörnen efteråt.</p>
      <div class="rtdkl" role="group" aria-label="Rum ur dammsugarkartan">${d.itemList.map((f, i) => {
        const [x0, z0] = f.p[0], [x1, z1] = f.p[2], not = [f.finns ? "finns redan" : "", f.over.length ? "överlappar " + f.over.join(", ") : ""].filter(Boolean).join("; ");
        return `<label class="${f.choice ? "" : "av"}"><input type="checkbox" data-dk="${i}"${f.choice ? " checked" : ""}> ${esc(f.nameLabel)}: ${m2(Math.abs(x1 - x0))} × ${m2(Math.abs(z1 - z0))} m${not ? ` (${esc(not)})` : ""}</label>`;
      }).join("")}</div>
      <p class="rthj">Ligger de fel? Vrid, spegla eller flytta alla rum på en gång.</p>
      <div class="rtrad"><button type="button" class="rtk" data-rt="dkvrid">Vrid 90°</button><button type="button" class="rtk" data-rt="dkspegla">Spegla höger–vänster</button>
        <label for="rtdks">Steg <select id="rtdks" data-dk="step">${STEP.map((s, i) => `<option value="${i}"${i === (this.dkStep || 0) ? " selected" : ""}>${number(s * 100, 0)} cm</option>`).join("")}</select></label></div>
      <div class="rtdkpil" role="group" aria-label="Flytta rummen"><span></span>${arrow(0, -1, "uppåt", "↑")}<span></span>${arrow(-1, 0, "åt vänster", "←")}<span></span>${arrow(1, 0, "åt höger", "→")}<span></span>${arrow(0, 1, "nedåt", "↓")}<span></span></div>
      <div class="rtrad"><button type="button" class="rtk" data-rt="dkalla">Använd alla (${n})</button><button type="button" class="rtk" data-rt="dkvalda"${kv ? "" : ' aria-disabled="true"'}>Använd valda (${kv})</button><button type="button" class="rtk" data-rt="dknej">Inte nu</button></div>
      ${choice}`;
  },
  dkOthers(t) {   // change på fält med data-dk; true = hanterad
    const f = t.dataset && t.dataset.dk; if (f == null) return false;
    if (f === "source") { this.dkSource = t.value; this.dk = null; this.drawDk(); this.draw(); const b = this.dlg.querySelector("#rtdkk"); if (b) b.focus(); return true; }
    if (f === "step") { this.dkStep = Math.max(0, Math.min(STEP.length - 1, Number(t.value) || 0)); this.dlg.querySelectorAll('.rtdk [data-rt="dkpil"]').forEach((b) => { b.setAttribute("aria-label", b.getAttribute("aria-label").replace(/\d+ cm$/, number(STEP[this.dkStep] * 100, 0) + " cm")); }); return true; }
    const d = this.dkCurrent(), g = d && d.itemList[Number(f)]; if (!g) return true;
    g.choice = t.checked; t.parentElement.classList.toggle("av", !g.choice);
    const k = d.itemList.filter((x) => x.choice).length, b = this.dlg.querySelector('[data-rt="dkvalda"]');
    if (b) { b.textContent = `Använd valda (${k})`; if (k) b.removeAttribute("aria-disabled"); else b.setAttribute("aria-disabled", "true"); }
    this.draw(); return true;
  },
  dkClick(a, el) {   // knappar med data-rt="dk…"; true = hanterad
    if (!a.startsWith("dk")) return false;
    if (a === "dkforesla") { this.dkSuggest(); return true; }
    if (a === "dkbild") { if (!this.dkUp) this.dkImage(); return true; }
    const d = this.dkCurrent();
    if (a === "dknej") {
      this.dk = null; this.dkFocus = -1; this.drawDk(); this.draw(); this.notify("Rummen från dammsugarkartan är dolda.");
      const b = this.dlg.querySelector('[data-rt="dkforesla"]'); if (b) b.focus(); return true;
    }
    if (!d) return true;
    const st = STEP[this.dkStep || 0];
    if (a === "dkpil" && el) { this.dkRelocate(Number(el.dataset.dx) * st, Number(el.dataset.dz) * st); this.drawDk(); this.dkBackFocus(el); return true; }
    if (a === "dkvrid") { this.dkTurn(); this.drawDk(); this.dkBackFocus(el); this.notify("Rummen vridna 90° medurs."); return true; }
    if (a === "dkspegla") { this.dkMirror(); this.drawDk(); this.dkBackFocus(el); this.notify("Rummen speglade höger–vänster."); return true; }
    const L = d.itemList.filter((f) => a === "dkalla" || f.choice);
    if (!L.length) { this.notify("Inga rum är valda. Kryssa i de rum du vill ha.", true); return true; }
    const place = LIMIT.room - this.plan.room.length;
    if (place <= 0) { this.notify(`Ritningen har redan ${LIMIT.room} rum, som är högst.`, true); return true; }
    this.before(); let n = 0, isIt = 0;
    for (const f of L.slice(0, place)) { const r = this.addRoom(f.p, f.nameLabel); if (r) { n++; isIt += Math.abs(surface(r.p)); } }
    this.dk = null; this.dkFocus = -1; this.after("");
    this.notify(`${n === 1 ? "Ett rum" : n + " rum"} tillagda från dammsugarkartan (${m2(isIt)} m² sammanlagt)${L.length > n ? `, ${L.length - n} fick inte plats (högst ${LIMIT.room})` : ""}. Rummen har inga väggar än: rita väggarna längs rummen eller använd Väggar ur bilden.`);
    const b = this.dlg.querySelector('[data-rt="dkforesla"]'); if (b) b.focus();
    return true;
  },
  dkBackFocus(el) {   // knappen ritas om; fokus tillbaka till samma knapp
    if (!el) return; const sel = el.dataset.rt === "dkpil" ? `.rtdk [data-rt="dkpil"][data-dx="${el.dataset.dx}"][data-dz="${el.dataset.dz}"]` : `.rtdk [data-rt="${el.dataset.rt}"]`;
    const b = this.dlg.querySelector(sel); if (b) b.focus();
  },
  drawDkGround(x, label) {   // streckade rutor; valda lila, urkryssade grå, fokuserat gult
    const d = this.dkCurrent(); if (!d) return;
    d.itemList.forEach((f, i) => {
      const fok = i === this.dkFocus; x.beginPath();
      f.p.forEach((q, j) => { const [a, b] = this.toSk(q); j ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath();
      if (f.choice) { x.fillStyle = "rgba(212,176,255,.12)"; x.fill(); }
      x.setLineDash(f.choice ? [10, 6] : [4, 6]); x.strokeStyle = fok ? "#ffd27a" : f.choice ? "#d4b0ff" : "#8a93a8"; x.lineWidth = fok ? 4 : f.choice ? 2.5 : 1.5; x.stroke(); x.setLineDash([]);
      const P = f.p.map((q) => this.toSk(q)), cx = P.reduce((s, q) => s + q[0], 0) / 4, cy = P.reduce((s, q) => s + q[1], 0) / 4;
      x.textAlign = "center"; label(f.nameLabel, cx, cy + 22, fok ? "#ffd27a" : f.choice ? "#d4b0ff" : "#c9d2ea");
    });
  },
};
