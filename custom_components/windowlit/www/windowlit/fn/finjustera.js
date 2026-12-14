// R2 (PLAN-3D fas R): finjustera det valda – samma ruta för lampor, sensorer, Zigbee, växter och nätverksenheter.
// - Steglängd 1, 10 eller 50 cm för pilknapparna och piltangenterna (gäller även möbler och föremål i Inred).
// - Pilarna går längs husets väggar: "bort från dig" är den väggriktning som ligger närmast dit kameran tittar.
// - Avståndet till närmaste vägg åt fyra håll, i cm. Fälten går att skriva i: det är så man mäter hemma.
// - Samma mått ritas i bilden medan man drar eller stegar (dolda för skärmläsare; fälten säger samma sak).
// - Ute (FLY-5): i stället husväggen och den närmaste saken/kanten, med namn (högst två mått, ägaren 2026-12-13 "rörigt").
// Metoder på kortets klass (this = kortet). Väggarna kommer ur modellen (fn/inred.js vaggYtor).
import { THREE, esc, stilEl } from "../oversikt.js";
import { vaggYtor, axlar } from "./inred.js";

const STEG = [0.01, 0.1, 0.5], MAX = 15;
const HALL = [["fram", "↑", "Bort från dig"], ["bak", "↓", "Mot dig"], ["vanster", "←", "Vänster"], ["hoger", "→", "Höger"]];
const OPPNING = /^(fonster|altandorr|dorr|ytterdorr|garageport)/;
const cm = (m) => Math.round(m * 100);
export function beroenden() {}

export const FIN_CSS = `.finst{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px 0 0}
  .finst button{min-height:44px;min-width:60px;padding:0 10px;font:inherit;color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r);cursor:pointer}
  .finst .finklar{font-weight:700;border-width:2px}
  .finst button[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv);font-weight:700}
  .flt{margin:8px 0 0}.fllista{margin:8px 0 0;border:1px solid var(--sg-kant);border-radius:var(--sg-r)}.fllista div{max-height:240px;overflow:auto}.fllista label{display:flex;align-items:center;gap:10px;min-height:44px}.fllista input{width:22px;height:22px;flex:none}.fllista input:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}.finst button:focus-visible,.finav input:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .finav{border:0;margin:10px 0 0;padding:0;min-width:0}.finav legend{padding:0;margin:0 0 4px}
  .finav>div{display:grid;grid-template-columns:repeat(auto-fit,minmax(8em,1fr));gap:8px}
  .finav label{display:flex;flex-direction:column;gap:2px;min-width:0}.finav label[hidden],.finav p[hidden]{display:none}
  .finav input{box-sizing:border-box;width:100%;min-height:44px;padding:0 8px;font:inherit;color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r)}
  .finl{position:absolute;inset:0;overflow:hidden;pointer-events:none}.finl[hidden],.finl span[hidden]{display:none}
  .finl svg{position:absolute;inset:0;width:100%;height:100%}.finl .u{stroke:#000;stroke-width:5}.finl .o{stroke:#fff;stroke-width:2;stroke-dasharray:6 4}
  .finl .g{stroke:var(--sg-aktiv);stroke-width:3}
  .finl span{position:absolute;left:0;top:0;padding:1px 6px;border-radius:6px;background:#111;color:#fff;border:1px solid #fff;font-size:var(--sg-fs-s);font-weight:700;white-space:nowrap}`;

class Finjustera {
  _finInit(s) {
    const st = stilEl(FIN_CSS); s.appendChild(st);
    s.addEventListener("click", (e) => {
      if (e.target.closest && e.target.closest("[data-fin-klar]")) return this._finKlar();
      const b = e.target.closest && e.target.closest("[data-fin-steg]"); if (!b) return;
      this._finS = Number(b.dataset.finSteg);
      for (const x of s.querySelectorAll("[data-fin-steg]")) x.setAttribute("aria-pressed", String(Number(x.dataset.finSteg) === this._finS));
    });
    s.addEventListener("focusout", (e) => { const i = e.target; if (i.dataset && i.dataset.borjad && i.isConnected) { delete i.dataset.borjad; this._finSkriv(i); } });   // påbörjat före omritningen: webbläsaren skickar då inte alltid change
    s.addEventListener("change", (e) => { if (e.target.dataset && e.target.dataset.finAvst) this._finSkriv(e.target); });
    s.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset && e.target.dataset.finAvst) { e.preventDefault(); this._finSkriv(e.target); } });
    for (const ev of ["click", "keyup", "pointerup"]) s.addEventListener(ev, () => { if (s.querySelector(".finav")) setTimeout(() => this._finFalt(), 0); });   // vyn kan ha vridits: hållen byts
  }
  _finSteg() { return this._finS || 0.1; }

  // ---------- riktningar längs väggarna ----------
  _finAxel() {   // husets huvudriktning i planet (radianer 0–90°): den vinkel som flest väggmeter har
    const d = this._data; if (!d) return 0;
    if (this._finAx && this._finAx.d === d) return this._finAx.v;
    const n = new Map();
    for (const w of vaggYtor(d)) { const g = ((Math.round((Math.atan2(w.n[1], w.n[0]) * 180) / Math.PI) % 90) + 90) % 90; n.set(g, (n.get(g) || 0) + Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1])); }
    const g = [...n].sort((a, b) => b[1] - a[1])[0];
    this._finAx = { d, v: g ? (g[0] * Math.PI) / 180 : 0 };
    return this._finAx.v;
  }
  _finRikt(hall) {
    const f = this._riktning("fram"), a = this._finAxel(), q = Math.PI / 2, v = Math.round((Math.atan2(f.z, f.x) - a) / q) * q + a;
    const c = Math.cos(v), s = Math.sin(v);
    return { fram: new THREE.Vector3(c, 0, s), bak: new THREE.Vector3(-c, 0, -s), hoger: new THREE.Vector3(-s, 0, c), vanster: new THREE.Vector3(s, 0, -c) }[hall];
  }

  // ---------- avstånd ----------
  _finPlats(typ, id) {
    if (typ === "fm") { const m = this._fmAktiv, u = m && m.utkast; if (!u || !u.typ || u.id !== id) return null; const q = m.inred.matt(); return new THREE.Vector3(q.x, (q.y1 + q.y2) / 2, q.z); }
    if (typ === "lamp") { const L = this._lampM && this._lampM.get(id), p = L && L.meshes[0].position; return L ? new THREE.Vector3(L.c0.x + p.x, L.c0.y + p.y, L.c0.z + p.z) : null; }
    const m = this._redMesh(typ, id); return m ? m.position.clone() : null;
  }
  // Räknas på väggarnas trianglar, inte på snäppets väggytor: de kan sakna insidan när flera väggar är ett nät, och går över dörrhål.
  _finTri() {   // [{ p: [9 tal i meter], opp: fönster eller dörr }]
    const d = this._data; if (!d) return [];
    if (this._finTr && this._finTr.d === d) return this._finTr.l;
    const vagg = new Set((d.grupper && d.grupper.vagg) || []), l = [];
    for (const o of d.objekt || []) {
      const opp = OPPNING.test(o.n); if (!vagg.has(o.n) && !opp) continue;
      for (const del of o.d || []) {
        const q = del.p || [], ix = del.i || [];
        for (let i = 0; i + 2 < ix.length; i += 3) {
          const v = [0, 1, 2].flatMap((n) => [q[ix[i + n] * 3] / 100, q[ix[i + n] * 3 + 1] / 100, q[ix[i + n] * 3 + 2] / 100]);
          if (Math.max(v[1], v[4], v[7]) - Math.min(v[1], v[4], v[7]) > 0.01) l.push({ p: v, opp, y1: Math.min(v[1], v[4], v[7]), y2: Math.max(v[1], v[4], v[7]) });
        }
      }
    }
    this._finTr = { d, l };
    return l;
  }
  _finTraff(x, y, z, r) {   // närmaste yta på höjden y åt hållet r -> { t, opp } eller null
    let b = null, intill = null;   // intill = en yta inom 2 cm, framför eller bakom
    for (const { p: q, opp, y1, y2 } of this._finTri()) {
      if (y < y1 || y > y2) continue;
      const s = [];   // triangelns skärning med höjden y: en sträcka i planet
      for (let i = 0; i < 9; i += 3) {
        const j = (i + 3) % 9, a = q[i + 1] - y, c = q[j + 1] - y; if ((a > 0) === (c > 0)) continue;
        const f = a / (a - c); s.push([q[i] + (q[j] - q[i]) * f - x, q[i + 2] + (q[j + 2] - q[i + 2]) * f - z]);
      }
      if (s.length < 2) continue;
      const a0 = s[0][0] * -r.z + s[0][1] * r.x, a1 = s[1][0] * -r.z + s[1][1] * r.x; if (Math.abs(a1 - a0) < 1e-6 || Math.min(a0, a1) > 0 || Math.max(a0, a1) < 0) continue;   // i sidled från strålen
      const f = a0 / (a0 - a1), t = (s[0][0] + (s[1][0] - s[0][0]) * f) * r.x + (s[0][1] + (s[1][1] - s[0][1]) * f) * r.z;
      if (Math.abs(t) < 0.02) { if (!intill || t < intill.t) intill = { t, opp }; } else if (t > 0 && t <= MAX && (!b || t < b.t)) b = { t, opp };
    }
    // tätt intill en yta: är det väggen framför oss kommer dess baksida strax (väggens tjocklek), annars ligger väggen bakom ryggen
    return intill && b && b.t < 0.35 ? { t: Math.max(intill.t, 0), opp: intill.opp } : b;
  }
  _finKant(typ, r) {   // möbler mäts från kanten, allt annat från mitten
    if (typ !== "fm") return 0;
    const q = this._fmAktiv.inred.matt(), { ax, az } = axlar(q.rikt);
    return (Math.abs(r.x * ax[0] + r.z * ax[1]) * q.b + Math.abs(r.x * az[0] + r.z * az[1]) * q.d) / 2;
  }
  _finFri(typ, p, r) { const a = this._finAvst(p, r); return a == null ? null : Math.max(a - this._finKant(typ, r), 0); }
  _finAvst(p, r) {   // meter från p till närmaste vägg åt hållet r, null = ingen inom 15 m
    const m = this._finRak(p, r), sida = (s) => this._finRak({ x: p.x - r.z * s, y: p.y, z: p.z + r.x * s }, r);
    if (m !== null && m < 0.3) return m;
    const a = sida(0.65), c = a === null ? null : sida(-0.65);   // en dörröppning (innerdörrar finns inte i modellen): väggen fortsätter på båda sidor
    return c !== null && Math.abs(a - c) < 0.05 && (m === null || Math.min(a, c) < m - 0.3) ? Math.min(a, c) : m;
  }
  _finRak(p, r) {
    const y = Math.max(p.y, 0.3) + 0.0007, b = this._finTraff(p.x, y, p.z, r); if (!b) return null;   // + lite: aldrig exakt i en triangelkant
    if (!b.opp) return b.t;
    for (const h of [0.3007, 2.2007]) { const v = this._finTraff(p.x, h, p.z, r); if (v && !v.opp && v.t < b.t && b.t - v.t < 0.4) return v.t; }   // fönster och dörrar sitter inne i väggen: mät till väggens yta
    return b.t;
  }

  // ---------- rutan i panelen ----------
  _finStegHtml(klar) {   // klar = med knappen Klar (Placera och Nät; möbler har Spara)
    return `<div class="finst" role="group" aria-label="Steglängd för pilarna${klar ? " och Klar" : ""}">${STEG.map((v) => `<button type="button" data-fin-steg="${v}" data-key="fs${cm(v)}" aria-pressed="${v === this._finSteg()}">${cm(v)} cm</button>`).join("")}${klar ? `<button type="button" class="finklar" data-fin-klar data-key="fklar" aria-label="Klar med att flytta">Klar</button>` : ""}</div>`;
  }
  _finHtml(typ, id, etikett, attr, text) {   // attr = pilarnas attribut (sortens egen klickhantering); text = förklaringen, även raden för kvitton (.sam). PNL-6: pilar, steg och Klar först i panelen
    this._flerSyn(typ, id); if (this._arLast(typ, id)) return this._lasHtml(typ, id);
    const pil = ([h, t, n]) => `<button type="button" ${attr} data-d="${h}" data-key="fp-${h}" aria-label="Flytta: ${n.toLowerCase()}">${t}</button>`, [f, b, v, o] = HALL.map(pil);
    return `<div class="vpil" role="group" aria-label="${esc(etikett)}"><span></span>${f}<span></span>${v}<span></span>${o}<span></span>${b}<span></span></div>${this._finStegHtml(id !== "prov")}${text == null ? "" : `<p class="sam" aria-live="polite">${esc(text)}</p>`}${this._flerIds() ? this._flerHtml(typ, id) : `${typ === "ent" || typ === "vaxt" ? this._valjSnappHtml(typ === "ent" ? "Fäst när jag drar" : "Fäst vid klipparens ringar") : ""}${this._valjVridHtml(typ, id)}
      ${this._finFaltHtml(typ, id)}${id === "prov" ? "" : this._flerKnapp(typ, id)}${this._urspHtml(typ, id)}${this._lasHtml(typ, id)}`}`;
  }
  _finKlar() {   // samma som Klar med lamporna/växterna/…: panelen stängs och flyttläget slås av (✕ stänger bara panelen)
    const v = this._valtNu(); this._stangPanel(true); if (this._flyttAlla && this._flytt && this._flytt.avsluta) return this._flytt.avsluta(); if (!v) return;
    if (v.typ === "lamp") this._lampFlyttLage(false); else if (v.typ === "ent") this._entFlyttLage(false); else if (v.typ === "zb") this._zbFlyttLage(false); else if (v.typ === "vaxt") this._vaxtFlyttLage(false); else this._natLager.flyttLage(false);
  }
  _finFaltHtml(typ, id) {
    const akt = this.shadowRoot.activeElement, skrivs = akt && akt.dataset.finAvst && (akt.dataset.borjad || akt.value !== akt.defaultValue) && this._finSparar !== akt && akt.closest(".finav").dataset.id === id ? akt : null;   // panelen ritas om medan man skriver i nästa fält
    const p = this._finPlats(typ, id), a = p ? HALL.map(([h]) => this._finFri(typ, p, this._finRikt(h))) : [];
    return `<fieldset class="finav" data-typ="${typ}" data-id="${esc(id)}"><legend>Avstånd till väggen (cm)</legend><div>${HALL.map(([h, t, n], i) =>
        `<label${a[i] == null ? " hidden" : ""}><span>${t} ${n}</span><input type="number" inputmode="numeric" min="0" max="${MAX * 100}" step="1" data-fin-avst="${h}" data-key="fa-${h}"${skrivs && skrivs.dataset.finAvst === h ? ` data-borjad="1" value="${esc(skrivs.value)}"` : ` value="${a[i] == null ? "" : cm(a[i])}"`}></label>`).join("")}</div>
      <p class="hj"${a.some((x) => x != null) ? " hidden" : ""}>Ingen vägg inom ${MAX} meter.</p></fieldset>`;
  }
  _finFalt(med) {   // med = true: alla fält, ett fält: även det   // fälten efter drag, steg, Ångra eller en vriden vy; det man skriver i just nu lämnas
    const fm = this._fmAktiv && this._fmAktiv.pa && this._fmAktiv.panel, f = (fm && fm.querySelector("fieldset.finav")) || (this._panel && !this._panel.hidden && this._panel.querySelector("fieldset.finav")), p = f && this._finPlats(f.dataset.typ, f.dataset.id); if (!p) return;
    let nagon = false;
    for (const i of f.querySelectorAll("input")) {
      const a = this._finFri(f.dataset.typ, p, this._finRikt(i.dataset.finAvst)); if (a != null) nagon = true;
      if (med !== true && med !== i && i === this.shadowRoot.activeElement) continue;
      i.closest("label").hidden = a == null; i.value = i.defaultValue = a == null ? "" : cm(a);
    }
    f.querySelector("p").hidden = nagon;
  }
  _finSag(t) { if (this._fmAktiv && this._fmAktiv.pa && this._fmAktiv.utkast) return this._fmAktiv.meddela(t); const s = this._panel.querySelector(".sam, .natstatus"); if (s) s.textContent = t; else this._redSag(t); }
  async _finSkriv(inp) {
    const f = inp.closest(".finav"), { typ, id } = f.dataset, h = inp.dataset.finAvst, p = this._finPlats(typ, id); if (!p) return;
    const r = this._finRikt(h), nu = this._finFri(typ, p, r), v = Number(String(inp.value).replace(",", ".")) / 100; if (nu == null) return;
    const mot = this._finFri(typ, p, r.clone().negate()), max = mot == null ? MAX : nu + mot;
    if (inp.value === "" || !Number.isFinite(v) || v < 0 || v > max + 0.005) { inp.value = cm(nu); return this._finSag(`Skriv ett avstånd mellan 0 och ${cm(max)} cm.`); }
    if (cm(v) === cm(nu)) return;
    this._finSparar = inp;
    if (typ === "fm") {   // ett utkast: sparas med Spara, Avbryt lägger tillbaka
      const m = this._fmAktiv, u = m.utkast; if (m.sparar) return;
      u.x += r.x * (nu - v); u.z += r.z * (nu - v); m.landa(true); m.visaForh(); m.rita(); this._finVisa("fm", id); this._finFalt(true);
      return m.meddela(`${cm(v)} cm till väggen. ${m.platsText()}`);
    }
    this._angraStegS = null; this._angraNotera(typ, id, this._angraPos(typ, id));
    const x = p.x + r.x * (nu - v), z = p.z + r.z * (nu - v);
    if (typ === "lamp") this._lampSatt(id, x, z);
    else if (typ === "nat") this._natLager.dra(id, { x, z });
    else { const m = this._redMesh(typ, id); m.position.x = x; m.position.z = z; if (typ === "vaxt") this._alltidUppdatera(); }
    this._finVisa(typ, id); this._ritaNu();
    await (typ === "lamp" ? this._lampSpara(id) : typ === "nat" ? this._natLager.spara(id) : typ === "ent" ? this._entSpara(id) : typ === "zb" ? this._zbSpara(id) : this._vaxtSpara(id, false));
    this._finFalt(inp);   // en sensor kan ha fäst mot väggen: visa det verkliga måttet
  }

  // ---------- måtten i bilden ----------
  // Kontur runt det som musen står över i flyttläget (ägaren 2026-12-10), samma gula ram som annars. Lampor: glödlampans kontur.
  _flyttHover(typ, id) {
    const nyckel = id ? typ + ":" + id : null; if (nyckel === (this._flyttHov || null)) return; this._flyttHov = nyckel;
    if (id && typ === "lamp") this._markeraLampa(id);
    else { const m = id && this._redMesh(typ, id); this._markera("hover", null, m ? new THREE.Box3().setFromObject(m).expandByScalar(0.05) : null); }
    this._ritaNu();
  }
  _finUte(typ, id, p) {   // FLY-5: ute husväggen + två närmaste saker/kanter åt alla håll [{ t, x, z, n }]
    const d = this._data, n = (x1, z1, x2, z2) => { const dx = x2 - x1, dz = z2 - z1, l = dx * dx + dz * dz, f = l ? Math.min(Math.max(((p.x - x1) * dx + (p.z - z1) * dz) / l, 0), 1) : 0, x = x1 + dx * f, z = z1 + dz * f; return { t: Math.hypot(x - p.x, z - p.z), x, z }; };
    const l = [], m = (a, nm) => l.push({ ...a.sort((a, b) => a.t - b.t)[0], n: nm }), box = (x1, z1, x2, z2, nm) => m([n(x1, z1, x2, z1), n(x2, z1, x2, z2), n(x2, z2, x1, z2), n(x1, z2, x1, z1)], nm), pt = (x, z, nm) => m([n(x, z, x, z)], nm);
    let hus = null; for (const { p: q } of this._finTri()) for (const i of [0, 3, 6]) { const c = n(q[i], q[i + 2], q[(i + 3) % 9], q[(i + 5) % 9]); if (!hus || c.t < hus.t) hus = c; }
    for (const o of this._handAndra(typ, id)) if (!this._iRum((o.x1 + o.x2) / 2, (o.z1 + o.z2) / 2)) box(o.x1, o.z1, o.x2, o.z2, this._foremalNamn(o.n));
    for (const u of d.uteplatser || []) box(...u.box, u.namn);
    if (d.mark && d.mark.tomt) box(...d.mark.tomt, "tomtgränsen");
    for (const t of d.trad || []) pt(t.x, t.z, t.namn);
    for (let [v, { position: q }] of this._vaxtMesh || []) if (v !== id) pt(q.x, q.z, [(v = this._vaxtData[v]).typ, v.namn].join(" ").trim());
    const ut = hus ? [{ ...hus, n: "husväggen" }] : [];
    for (const c of l.sort((a, b) => a.t - b.t)) if (c.t <= MAX && c.n && ut.length < 2 && !ut.some((u) => u.n === c.n)) ut.push(c);
    return ut;
  }
  _finVisa(typ, id, kvar = 2500) {   // under drag och en stund efter
    const p = this._finPlats(typ, id); if (!p || !this._cam) return;
    let el = this._finEl;
    if (!el || !el.isConnected) {
      el = this._finEl = document.createElement("div"); el.className = "finl"; el.setAttribute("aria-hidden", "true");
      el.innerHTML = `<svg>${HALL.map(() => '<line class="u"/><line class="o"/>').join("")}<path class="u" fill="none"/><path class="g" fill="none"/></svg>${HALL.map(() => "<span></span>").join("")}`;
      this._canvas.after(el);   // direkt över bilden, under panelen och knapparna
    }
    const b = this._canvas.clientWidth, h = this._canvas.clientHeight, lin = el.querySelectorAll("line"), txt = el.querySelectorAll("span");
    this._cam.updateMatrixWorld();
    const sk = (q) => { const v = q.clone().project(this._cam); return v.z > 1 ? null : [((v.x + 1) / 2) * b, ((1 - v.y) / 2) * h]; }, A = sk(p);
    const alla = [], rad = (...x) => alla.push(x), rita = (i, a, q, n, alltid) => {
      const B = q && a > 0.02 && A ? sk(q) : null;
      for (const l of [lin[i * 2], lin[i * 2 + 1]]) { l.style.display = B ? "" : "none"; if (B) ["x1", "y1", "x2", "y2"].forEach((k, j) => l.setAttribute(k, [...A, ...B][j])); }
      const lang = B && (alltid || Math.hypot(B[0] - A[0], B[1] - A[1]) >= 90);   // korta streck: siffrorna skulle ligga på varandra (fälten i panelen visar alla)
      txt[i].hidden = !lang;
      if (lang) { txt[i].textContent = `${cm(a)} cm${n ? " till " + n.toLowerCase() : ""}`; txt[i].p = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; }
    };
    const ute = !this._iRum(p.x, p.z) && this._finUte(typ, id, p);
    if (ute) for (let i = 0; i < 4; i++) { const u = ute[i], r = u && new THREE.Vector3(u.x - p.x, 0, u.z - p.z).normalize(); rad(i, u && u.t - this._finKant(typ, r), u && new THREE.Vector3(u.x, p.y, u.z), u && u.n, 1); }
    else HALL.forEach(([hall], i) => {
      const r = this._finRikt(hall), vagg = this._finAvst(p, r), sak = this._handSak(typ, id, p, r), narm = sak && (vagg == null || sak.t < vagg - 0.02) ? sak : null, a = narm ? narm.t : vagg;
      rad(i, a - this._finKant(typ, r), a != null && p.clone().addScaledVector(r, a), narm && this._foremalNamn(narm.n));
    });
    // FX-b: under drag bara det närmaste måttet, resten efter släpp
    const drar = !!(this._vaxtDrag || this._handDrag || this._fmAktiv?.inred?.drag), min = drar ? alla.filter((x) => x[2] && x[1] > 0.02).sort((a, b) => a[1] - b[1])[0] : null;
    for (const x of alla) rita(x[0], x[1], drar && x !== min ? null : x[2], x[3], x[4]);
    // FLY-6 + FX-b: siffrorna hålls inom bilden, minst 60 px från saken och inte på varandra
    const lagd = [], nara = (x, y, w, t) => A && Math.hypot(Math.max(Math.abs(x - A[0]) - w, 0), Math.max(Math.abs(y - A[1]) - t / 2, 0)) < 60; for (const s of txt) if (!s.hidden) {
      const w = s.offsetWidth / 2 + 2, t = s.offsetHeight + 2, iX = (v) => Math.min(Math.max(v, w), b - w), iY = (v) => Math.min(Math.max(v, t / 2), h - t / 2);
      let x = iX(s.p[0]), y = iY(s.p[1]);
      if (nara(x, y, w, t)) {   // ut längs måttets riktning tills etiketten går fri; går det inte (bildkanten) provas andra håll
        const a0 = Math.atan2(s.p[1] - A[1], s.p[0] - A[0] || 0.001);
        for (const da of [0, 0.8, -0.8, 1.6, -1.6, Math.PI]) {
          const c = Math.cos(a0 + da), sn = Math.sin(a0 + da), l = 61 + Math.abs(c) * w + Math.abs(sn) * t / 2;
          x = iX(A[0] + c * l); y = iY(A[1] + sn * l); if (!nara(x, y, w, t)) break;
        }
      }
      for (let k = 0; k < 4; k++) for (const [X, Y, W] of lagd) if (Math.abs(X - x) < W + w && Math.abs(Y - y) < t) {
        const ned = Y + t, upp = Y - t, forst = A && Y < A[1] ? [upp, ned] : [ned, upp];
        y = forst.find((v) => v >= t / 2 && v <= h - t / 2 && !nara(x, v, w, t)) ?? iY(forst[0]);
      }
      lagd.push([x, y, w]); s.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
    }
    const bana = (this._finLin || []).map(([x1, z1, x2, z2]) => [sk(new THREE.Vector3(x1, p.y, z1)), sk(new THREE.Vector3(x2, p.y, z2))]).filter(([m, n]) => m && n).map(([m, n]) => `M${m.join(" ")}L${n.join(" ")}`).join("");
    for (const x of el.querySelectorAll("path")) x.setAttribute("d", bana);   // hjälplinjer när möbeln står i linje med en granne
    el.hidden = false; this._finFalt();
    clearTimeout(this._finT); this._finT = setTimeout(() => { if (this._finEl) this._finEl.hidden = true; }, kvar);
  }
}
export { Finjustera as Metoder };   // kortet lägger metoderna på sin klass
