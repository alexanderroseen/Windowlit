import { phHtml } from "./ikoner.js";   // PR3-14: panelrubriken med ✕ (gemensam)
// L-2: sätt ut ljusslingor, lister och rader av lampor i bilden (Placera → Lampor → välj slingan → Ändra formen).
// - Runda handtag i varje hörn dras. En vald sträcka har längd (cm), vinkel (grader) och höjd i panelen.
// - Rita vidare: dra (eller tryck start och slut) i bilden. Lägg till 1 m gör samma sak utan att dra.
// - Fäst i: egen höjd, under tak (även altantaket), takkanten eller väggen. Håll Alt eller stäng av Fäst för att dra fritt.
// - Ångra, steg, lås och sparkön är fas R:s (redigera.js, finjustera.js, las.js, valj.js). Räknedelen och lagringen: slingform.js.
// Formen byggs om ur ljuspunkterna först när något ändras: en slinga som ingen rört ritas precis som modellen säger.
// Metoder på kortets klass (this = kortet).
import * as THREE from "../three.module.min.js";
import { esc, stilEl } from "../oversikt.js";
import { FAMILJER } from "./lampmodeller.js";
import { ytaUnder, lageStil } from "./placering.js";
import { FAST, avst, grader, kopia, langd, franPunkter, tillPunkter, slingFel, lasForm, skrivForm, fast } from "./slingform.js";

export function beroenden() {}
const cm = (m) => Math.round(m * 100), m1 = (m) => m.toFixed(1).replace(".", ",") + " m", lodrat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.02;
const CSS = `.slh{position:absolute;inset:0;overflow:hidden;pointer-events:none}.slh[hidden],.slh [hidden]{display:none}
  .slh i{position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;pointer-events:auto;touch-action:none;display:grid;place-items:center;cursor:grab}
  .slh i::before{content:"";box-sizing:border-box;width:18px;height:18px;border-radius:50%;background:#111;border:3px solid #fff;box-shadow:0 0 0 2px #111}
  .slh i.v::before{width:24px;height:24px;background:var(--sg-aktiv)}.slh i.tar{cursor:grabbing}.slh.ritar i{pointer-events:none}
  .slh span{position:absolute;left:0;top:0;padding:1px 6px;border-radius:6px;background:#111;color:#fff;border:1px solid #fff;font-size:var(--sg-fs-s);font-weight:700;white-space:nowrap}
  .slf{border:0;margin:12px 0 0;padding:0;min-width:0}.slf legend{padding:0;font-weight:600}`;

class Slinga {
  _slingInit(s) {
    const st = stilEl(CSS); s.appendChild(st);
    s.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-sling]"); if (b) this._slingKlick(b.dataset.sling, b.dataset.v); });
    s.addEventListener("change", (e) => { if (e.target.dataset && e.target.dataset.slf) this._slingSkriv(e.target); });
    s.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset && e.target.dataset.slf) { e.preventDefault(); this._slingSkriv(e.target); } });
  }

  // ---------- form <-> bild ----------
  _slingGar(id) {   // flera ljuspunkter som hör ihop, eller en ny avlång utelampa som kortet ritat själv
    const L = this._lampM && this._lampM.get(id); if (!L || L.spot) return false;
    return L.ute ? !L.enkel && L.ute.pts.isPoints : !!(L.ny && L.arUte && L.modell && FAMILJER[L.modell.fam].linje);
  }
  _slingNu(id) {   // formen där slingan står nu
    const L = this._lampM.get(id), o = L.meshes[0].position; let f;
    if (L.form) f = kopia(L.form);
    else if (L.ute) f = franPunkter(L.ute.p);
    else {   // ny lampa: rak, med längden och vridningen från panelen
      const F = FAMILJER[L.modell.fam], l = L.modell.matt.len || F.len, v = (((this._lampModVal || {})[id] || {}).rikt || 0) * (Math.PI / 180), dx = (Math.cos(v) * l) / 2, dz = (-Math.sin(v) * l) / 2, { x, y, z } = L.c0;
      f = { d: [[[x - dx, y, z - dz], [x + dx, y, z + dz]]], cc: Math.max(0.05, F.seg ? l / Math.max(1, F.seg - 1) : 0.1), s: 0, f: "egen" };
    }
    for (const l of f.d) for (const p of l) { p[0] += o.x; p[1] += o.y; p[2] += o.z; }
    return f;
  }
  _slingLaget(id) { return this._slingGar(id) ? { form: this._lampM.get(id).form ? this._slingNu(id) : null } : undefined; }   // till Ångra
  _slingVarde(L) { const o = L.meshes[0].position, f = kopia(L.form); for (const l of f.d) for (const p of l) { p[0] += o.x; p[1] += o.y; p[2] += o.z; } return skrivForm(f, L.c0.x + o.x, L.c0.z + o.z); }

  _slingSatt(id, form) {   // ritar slingan efter formen; null = som i modellen. Sparar ingenting
    const L = this._lampM && this._lampM.get(id); if (!L) return;
    if (!form) {
      if (!L.form) return;
      if (L.nyL) {
        const n = L.nyL; this._uteBort(L.ute); if (L.mark) this._scen.remove(L.mark);
        n.slingL = null; n.meshes[0].visible = true; this._lampM.set(id, n); { const syns = !this._slingE && !!(this._lampFlytt || this._entPaKat("lampor")); if (syns) this._lampMarkering(); if (n.mark) n.mark.visible = syns; }
      } else { this._slingByt(L, L.p0); L.form = null; }
      return;
    }
    let M = L;
    if (!L.ute) {   // ny lampa blir en riktig slinga; den raka formen göms
      M = { namn: "ute_" + id, meshes: [], c0: new THREE.Vector3(), mark: null, enkel: false, nyL: L, ute: null };
      L.slingL = M; L.meshes[0].visible = false; M.syns = !!(L.mark && L.mark.visible); if (L.mark) L.mark.visible = false;
    } else if (!L.p0) L.p0 = L.ute.p;
    M.form = kopia(form); this._slingByt(M, tillPunkter(form), id); M.ute.form = M.form;
    if (M !== L) { this._lampM.set(id, M); if (L.mark) { this._lampMarkering(); M.mark.visible = M.syns; } this._tillamp(); }
  }
  _slingByt(L, p, id) {   // nya ljuspunkter för samma lampa, med samma färg och styrka
    const g = L.ute, n = this._uteBygg({ ent: g ? g.ent : [id], stil: g ? g.stil : "slinga", kropp: g ? g.form0 : undefined, p });   // läggs sist i _ute
    if (g) {
      n.pts.visible = g.pts.visible; n.br = g.br;
      for (const k of ["pm", "vm"]) if (n[k] && g[k]) { n[k].color.copy(g[k].color); n[k].opacity = g[k].opacity; }
      n.mat[0].color.copy(g.mat[0].color); n.mat[0].opacity = g.mat[0].opacity; if (n.pol && g.pol) n.pol.visible = g.pol.visible;
      if (n.kropp) n.kropp.satt(g.mat[0].color.getHex(), g.br);
      this._ute.pop(); this._ute[this._ute.indexOf(g)] = n; this._uteBort(g);   // den gamla slängs sist: shadern kompileras inte om för varje steg i en dragning
    }
    const a = n.pts.geometry.attributes.position, c = L.c0.set(0, 0, 0); for (let i = 0; i < a.count; i++) { c.x += a.getX(i) / a.count; c.y += a.getY(i) / a.count; c.z += a.getZ(i) / a.count; }
    Object.assign(L, { ute: n, meshes: [n.pts], mo: null }); if (L.mark) this._lampMarkPlats(L);
  }
  _uteBort(u) {
    const i = this._ute.indexOf(u); if (i >= 0) this._ute.splice(i, 1);
    if (u.kropp) u.kropp.bort();
    const mat = new Set([...u.mat, u.pm, u.vm].filter(Boolean)); this._allaMat = this._allaMat.filter((m) => !mat.has(m));
    this._scen.remove(u.pts); u.pts.traverse((o) => o.geometry && o.geometry.dispose()); if (u.pol) { this._scen.remove(u.pol); u.pol.dispose(); }
    for (const m of mat) m.dispose();   // texturen och pölens yta delas med de andra lamporna
  }
  _slingLas(id) { const f = lasForm((this._lampPos || {})[id]); if (!f || !this._slingGar(id)) return false; this._slingSatt(id, f); return true; }
  _slingNya() { if (this._lampKlar) for (const id of Object.keys(this._nyaL || {})) this._slingLas(id); }   // nya lampor i HA ritas om: ta med deras form
  async _slingFolj() {   // en annan skärm ändrar en slinga: rita om den här, annars skriver nästa flytt över den
    if (this._slingFoljer) return; const jag = this._slingFoljer = {};
    try {
      const k = await this._kalla(); if (!k.folj || this._slingFoljer !== jag) return;
      jag.av = k.folj("sg_utelampor_pos", (v) => { if (this._slingFoljer === jag && this._lampKlar && this._lampM) this._slingNytt(v || {}); });
    } catch (e) { /* utan följning: andra skärmars ändringar syns vid nästa laddning */ }
  }
  _slingSluta() { const f = this._slingFoljer; this._slingFoljer = null; if (f && f.av) f.av(); }
  _slingNytt(v) {
    const P = this._lampPos ||= {}, E = this._slingE, vantar = this._senare && this._senare.get("lamp"), D = this._vaxtDrag;
    for (const [id, L0] of [...this._lampM]) {
      if (!this._slingGar(id) || (!L0.ute && !v[id]) || JSON.stringify(v[id]) === JSON.stringify(L0.ute ? P[id] : undefined)) continue;
      if ((E && E.drag && E.ent === id) || (vantar && vantar.id === id) || (D && D.id === id) || (this._lampSkrivs && this._lampSkrivs.get(id))) continue;   // ändras här just nu: det sparas strax
      if (v[id]) P[id] = v[id]; else delete P[id];
      if (!this._slingLas(id)) { if (L0.form) this._slingSatt(id, null); const L = this._lampM.get(id), p = v[id]; if (L.ute) this._lampSatt(id, p ? p[0] : L.c0.x, p ? p[1] : L.c0.z); }
      if (this._lampVald === id && !this._panel.hidden) this._visaLamp(id);
    }
    this._ritaNu();
  }
  _slingNyBort(L) { const M = L.slingL; if (!M) return; this._uteBort(M.ute); if (M.mark) this._scen.remove(M.mark); L.slingL = null; }

  // ---------- läget Ändra formen ----------
  _slingKnapp(id) { return this._slingGar(id) && !this._arLast("lamp", id) && !this._flerIds() ? `<button type="button" class="alla" data-sling="oppna" data-key="slo">Ändra formen</button>` : ""; }
  _slingOppna(id) {
    if (!this._slingGar(id) || this._arLast("lamp", id)) return;
    this._slingE = { ent: id, d: 0, i: 0, rita: false, ny: null, start: null, inne: this._visning === 1 };
    if (this._visning === 1) this._sattVisning(0, !this._utanRorelse());   // med taket på syns takkanten och altantaket
    for (const L of this._lampM.values()) if (L.mark) L.mark.visible = false;   // bara slingans egna handtag
    this._meddelande(""); this._slingPanel(); this._slingSyns(); this._ritaNu();
  }
  _slingSyns() {   // ligger något hörn bakom panelen, utanför bilden eller för nära ett annat: flyg så att hela slingan får plats i den fria ytan
    const r = this._canvas.getBoundingClientRect(), p = this._panel.getBoundingClientRect(), bred = p.width > r.width * 0.6, v = bred ? 0 : p.right - r.left, ned = bred ? p.top - r.top : r.height, topp = this._kort.matches(".smal.inred") ? 16 : 64, m = 30;   // telefon i Inred: knappraden överst är gömd
    const P = this._slingNu(this._slingE.ent).d.flat().map((q) => new THREE.Vector3(...q)), c = new THREE.Box3().setFromPoints(P).getCenter(new THREE.Vector3()), kam = this._cam.clone(), fb = r.width - v - 2 * m, fh = ned - topp - 2 * m;
    if (fb < 60 || fh < 40) return;
    const ram = () => { kam.updateMatrixWorld(); const b = new THREE.Box2(); for (const q of P) { const s = q.clone().project(kam); if (s.z > 1) return null; b.expandByPoint(new THREE.Vector2((s.x + 1) / 2 * r.width, (1 - s.y) / 2 * r.height)); } return b; };
    const nu = ram(), S = P.map((q) => this._handSkarm(q)), tatt = S.some((a, i) => a && S.some((o, j) => j > i && o && Math.hypot(a[0] - o[0], a[1] - o[1]) < 44));
    if (nu && nu.min.x >= v + m && nu.max.x <= r.width - m && nu.min.y >= topp + m && nu.max.y <= ned - m && !tatt) return;
    const u = this._cam.position.clone().sub(this._controls.target).normalize(); u.y = Math.max(u.y, 0.8); u.normalize();
    const mal = c.clone(), h = new THREE.Vector3(u.z, 0, -u.x).normalize(), fram = new THREE.Vector3(-u.x, 0, -u.z).normalize(); let L = 14;
    for (let i = 0; i < 8; i++) {
      kam.position.copy(mal).addScaledVector(u, L); kam.lookAt(mal); const b = ram(); if (!b) { L *= 2; continue; }
      const s = b.getSize(new THREE.Vector2()), o = b.getCenter(new THREE.Vector2()), mpx = 2 * Math.tan(kam.fov * Math.PI / 360) * L / r.height;
      mal.addScaledVector(h, (o.x - (v + r.width) / 2) * mpx).addScaledVector(fram, -(o.y - (topp + ned) / 2) * mpx / u.y);
      L = Math.min(60, Math.max(6, L * 1.25 * Math.max(s.x / fb, s.y / fh)));
    }
    this._flyg(mal, mal.clone().addScaledVector(u, L));
  }
  _slingAv() {   // lämna läget utan att röra panelen
    const E = this._slingE; if (!E) return; if (E.drag) this._slingSlapp(true);
    this._slingE = null; if (this._slingEl) this._slingEl.hidden = true; this._canvas.style.cursor = "";
    const syns = !!(this._lampFlytt || this._entPaKat("lampor")); for (const L of this._lampM ? this._lampM.values() : []) if (L.mark) L.mark.visible = syns;
    if (E.inne && this._lampFlytt && this._visning !== 1) this._sattVisning(1, !this._utanRorelse());
  }
  _slingKlar() { const E = this._slingE; if (!E) return; this._slingAv(); this._visaLamp(E.ent); const b = this._panel.querySelector('[data-sling="oppna"]'); if (b) b.focus({ preventScroll: true }); this._ritaNu(); }
  _slingEsc() {   // svarar om Esc togs om hand: först draget, sedan ritandet, sedan läget
    const E = this._slingE; if (!E) return false;
    if (E.drag) { this._slingSlapp(true); this._finSag("Avbrutet."); } else if (E.rita) { this._slingRita(null); this._finSag("Slutade rita."); } else this._slingKlar();
    return true;
  }
  _slingVald(f) { const E = this._slingE; E.d = Math.min(E.d, f.d.length - 1); E.i = Math.max(0, Math.min(E.i, f.d[E.d].length - 2)); return [f.d[E.d][E.i], f.d[E.d][E.i + 1]]; }
  _slingUnder(p) {   // vad höjden räknas från
    const y = ytaUnder(this, p[0], p[2], { golv: true, dack: true }), g0 = (this._data.mark && this._data.mark.niva) || 0;
    return !y ? { y: g0, n: "marken" } : { y: y.y, n: /^golv_/.test(y.pa) ? "golvet" : /^dack_/.test(y.pa) ? (/veranda|entre/.test(y.pa) ? "verandan" : "altanen") : /uppfart/.test(y.pa) ? "uppfarten" : "marken" };
  }

  _slingMatt(f) {   // värdena i fälten: { nyckel: [etikett, värde, min, max, steg] }
    const [a, b] = this._slingVald(f), ha = this._slingUnder(a), hb = this._slingUnder(b);
    return { l: ["Längd (cm)", cm(avst(a, b)), 5, 10000, 1], v: ["Vinkel (grader)", lodrat(a, b) ? "" : grader(a, b), -360, 360, 1], h1: [`Höjd i början, över ${ha.n} (cm)`, cm(a[1] - ha.y), -200, 1500, 1], h2: [`Höjd i slutet, över ${hb.n} (cm)`, cm(b[1] - hb.y), -200, 1500, 1],
      cc: ["Mellan lamporna (cm)", cm(f.cc), 5, 2000, 1], s: ["Sicksack åt varje håll (cm)", cm(f.s || 0), 0, 200, 1] };
  }
  _slingPanel(text) {
    const E = this._slingE, id = E.ent, f = this._slingNu(id), namn = this._namn(id), [a, b] = this._slingVald(f), M = this._slingMatt(f), akt = this.shadowRoot.activeElement, nyckel = akt && this._panel.contains(akt) ? akt.dataset.key : null;
    this._lampVald = id; lageStil(this.shadowRoot);
    const falt = (k) => `<label${k === "v" && lodrat(a, b) ? " hidden" : ""}><span>${M[k][0]}</span><input type="number" inputmode="${/^h/.test(k) ? "text" : "numeric"}" min="${M[k][2]}" max="${M[k][3]}" step="${M[k][4]}" data-slf="${k}" data-key="sl-${k}" value="${M[k][1]}"></label>`;
    const kn = (act, t, extra = "") => `<button type="button" data-sling="${act}" data-key="sl${act}"${extra}>${t}</button>`;
    let nr = 0; const str = f.d.map((l, d) => l.slice(1).map((p, i) => { nr++; return `<button type="button" data-sling="valj" data-v="${d},${i}" data-key="slv${d},${i}" aria-pressed="${d === E.d && i === E.i}"></button>`; }).join("")).join("");
    this._panel.setAttribute("aria-label", `Formen på ${namn}`);
    this._panel.innerHTML = `${phHtml(esc(namn))}
      <p class="sam" aria-live="polite">${esc(text || "Dra i de runda handtagen, eller välj en sträcka och skriv måtten.")}</p>
      <div class="finst">${kn("rita", E.rita && E.ny !== "del" && E.ny !== "om" ? "Sluta rita" : "Rita vidare", ` aria-pressed="${E.rita && !E.ny}"`)}${kn("meter", "Lägg till 1 m")}${kn("klar", "Klar")}</div>
      <fieldset class="slf"><legend>Sträcka</legend><div class="lagen">${str}</div>
        <div class="finav"><div>${["l", "v", "h1", "h2"].map(falt).join("")}</div></div>
        <div class="finst">${kn("dela", "Dela på mitten")}${kn("bort", "Ta bort sträckan", nr < 2 ? " disabled" : "")}</div></fieldset>
      <fieldset class="slf"><legend>Hela slingan</legend><p class="hj slsum">${this._slingSumma(f)}</p>
        <p class="hj" id="slfast">Fäst i</p><div class="lagen" role="group" aria-labelledby="slfast">${Object.entries(FAST).map(([k, n]) => `<button type="button" data-sling="fast" data-v="${k}" data-key="slf${k}">${n}</button>`).join("")}</div>
        <div class="finav"><div>${["cc", "s"].map(falt).join("")}</div></div>
        <div class="finst">${kn("niva", "Samma höjd överallt")}${kn("del", "Rita en lös del till", ` aria-pressed="${E.rita && E.ny === "del"}"`)}${kn("om", "Rita om från början", ` aria-pressed="${E.rita && E.ny === "om"}"`)}</div>
        ${this._valjSnappHtml("Fäst mot kanter och raka vinklar")}</fieldset>`;
    this._panel.hidden = false; this._slingFalt();
    const mal = (nyckel && [...this._panel.querySelectorAll("[data-key]")].find((x) => x.dataset.key === nyckel && !x.disabled)) || (akt === this._canvas ? null : this._panel.querySelector('[data-sling="rita"]')); if (mal) mal.focus({ preventScroll: true });
  }
  _slingSumma(f) { const n = tillPunkter(f).length; return `${m1(langd(f))} lång, ${n} lampor${f.d.length > 1 ? `, ${f.d.length} lösa delar` : ""}.`; }
  _slingFalt() {   // siffror och tillstånd på plats: fokus, markör och ett påbörjat klick står kvar
    const f = this._slingNu(this._slingE.ent), M = this._slingMatt(f), akt = this.shadowRoot.activeElement, [a, b] = this._slingVald(f);
    for (const i of this._panel.querySelectorAll("[data-slf]")) { const k = i.dataset.slf; if (i !== akt || !this._slingE.drag) i.value = M[k][1]; if (k === "v") i.closest("label").hidden = lodrat(a, b); i.previousElementSibling.textContent = M[k][0]; }
    this._panel.querySelectorAll('[data-sling="valj"]').forEach((k, n) => { const [d, i] = k.dataset.v.split(",").map(Number), l = f.d[d]; if (!l || !l[i + 1]) return; const t = m1(avst(l[i], l[i + 1])); k.textContent = `${n + 1}: ${t}`; k.setAttribute("aria-label", `Sträcka ${n + 1}, ${t}${f.d.length > 1 ? `, del ${d + 1}` : ""}`); });
    for (const k of this._panel.querySelectorAll('[data-sling="fast"]')) k.setAttribute("aria-pressed", String((f.f || "egen") === k.dataset.v));
    const s = this._panel.querySelector(".slsum"); if (s) s.textContent = this._slingSumma(f);
  }

  // ---------- ändra ----------
  _slingAndra(f, gjort, text, samla, falt) {   // ett ångersteg, bilden, panelen och en sparning strax efteråt
    const id = this._slingE.ent, fel = slingFel(f); if (fel) { this._slingFalt(); this._finSag(fel); return false; }
    if (samla) this._angraSteg("lamp", id, gjort); else this._angraNotera("lamp", id, this._angraPos("lamp", id), gjort);
    this._slingSatt(id, f); if (falt) { this._slingFalt(); this._finSag(text); } else this._slingPanel(text); this._ritaNu();
    this._sparSen("lamp", id, () => this._lampSpara(id)); return true;
  }
  _slingKlick(act, v) {
    if (act === "oppna") return this._slingOppna(this._lampVald);
    const E = this._slingE; if (!E || E.drag) return; if (act === "klar") return this._slingKlar();
    const f = this._slingNu(E.ent), [a, b] = this._slingVald(f), l = f.d[E.d];
    if (act === "valj") { [E.d, E.i] = v.split(",").map(Number); this._slingPanel(); return this._ritaNu(); }
    if (act === "rita") return this._slingRita(E.rita && !E.ny ? null : "vidare");
    if (act === "del" || act === "om") return this._slingRita(E.rita && E.ny === act ? null : act);
    if (act === "meter") {
      const p = l[l.length - 1], q = l[l.length - 2], h = Math.hypot(p[0] - q[0], p[2] - q[2]), u = h > 0.02 ? [(p[0] - q[0]) / h, (p[2] - q[2]) / h] : [1, 0];
      l.push([p[0] + u[0], p[1], p[2] + u[1]]); E.i = l.length - 2; return this._slingAndra(f, "Förlängde", "1 meter till. Dra i handtaget eller skriv längd och vinkel.");
    }
    if (act === "dela") { l.splice(E.i + 1, 0, a.map((x, i) => (x + b[i]) / 2)); return this._slingAndra(f, "Ändrade formen på", "Sträckan är delad. Dra i det nya handtaget på mitten."); }
    if (act === "bort") {   // ytterst: kortare slinga. Mitt i: grannarna binds ihop rakt
      if (f.d.reduce((s, x) => s + x.length - 1, 0) < 2) return;
      if (l.length === 2) f.d.splice(E.d, 1); else l.splice(E.i === 0 ? 0 : E.i + 1, 1);
      E.i = Math.max(0, E.i - 1); return this._slingAndra(f, "Tog bort en sträcka på", "Sträckan är borttagen.");
    }
    if (act === "niva") { for (const x of f.d) for (const p of x) p[1] = a[1]; return this._slingAndra(f, "Ändrade höjden på", "Hela slingan sitter på samma höjd."); }
    if (act === "fast") {
      let nej = 0, alla = 0; for (const x of f.d) x.forEach((p, i) => { alla++; const q = fast(this._data, v, p, 1.5); if (q) x[i] = q; else nej++; });
      const vad = { tak: "tak ovanför sig", kant: "takkant inom 1,5 meter", vagg: "vägg inom 1,5 meter" }[v];
      if (nej === alla) return this._finSag(`Slingan har ${v === "tak" ? "inget" : "ingen"} ${vad}. Dra den närmare först.`);
      if (f.d.some((x) => x.some((p, i) => i && avst(p, x[i - 1]) < 0.02))) return this._finSag("Två hörn skulle hamna på samma ställe. Dra isär dem först.");
      f.f = v; return this._slingAndra(f, "Ändrade fästet för", nej ? `${nej} av ${alla} hörn har ${v === "tak" ? "inget" : "ingen"} ${vad} och står kvar.` : v === "egen" ? "Höjden ändras bara när du skriver den." : `Fäst: ${FAST[v].toLowerCase()}.`);
    }
  }
  _slingSkriv(inp) {
    const E = this._slingE; if (!E || E.drag) return; const f = this._slingNu(E.ent), k = inp.dataset.slf, [n, nu, min, max] = this._slingMatt(f)[k], v = Number(String(inp.value).replace(",", "."));
    if (inp.value === "" || !Number.isFinite(v) || v < min || v > max) { inp.value = nu; return this._finSag(`${n}: skriv ett tal mellan ${min} och ${max}.`); }
    if (v === nu || (k === "v" && (v - nu) % 360 === 0)) { inp.value = nu; return; }
    const l = f.d[E.d], [a, b] = this._slingVald(f), b0 = [...b]; let gjort = "Ändrade formen på";
    if (k === "l") { const q = v / 100 / avst(a, b); b.forEach((x, i) => { b[i] = a[i] + (x - a[i]) * q; }); gjort = "Ändrade längden på"; }
    else if (k === "v") { const h = Math.hypot(b[0] - a[0], b[2] - a[2]), w = (v * Math.PI) / 180; b[0] = a[0] + Math.cos(w) * h; b[2] = a[2] + Math.sin(w) * h; gjort = "Ändrade vinkeln på"; }
    else if (k === "h1") { a[1] = this._slingUnder(a).y + v / 100; f.f = f.f === "vagg" ? "vagg" : "egen"; gjort = "Ändrade höjden på"; }
    else if (k === "h2") { b[1] = this._slingUnder(b).y + v / 100; f.f = f.f === "vagg" ? "vagg" : "egen"; gjort = "Ändrade höjden på"; }
    else if (k === "cc") f.cc = v / 100; else f.s = v / 100;
    if (k === "l" || k === "v") for (let i = E.i + 2; i < l.length; i++) for (const j of [0, 1, 2]) l[i][j] += b[j] - b0[j];   // resten följer med: de andra sträckorna behåller längd och vinkel
    if (avst(a, b) < 0.02) { inp.value = nu; return this._finSag("Sträckan skulle bli för kort."); }
    this._slingAndra(f, gjort, `${n.replace(/ \((cm|grader)\)/, "")}: ${Math.round(v)} ${k === "v" ? "grader" : "cm"}.`, false, true);
  }
  _slingSteg(riktning) {   // pilarna på tangentbordet flyttar sträckans slut
    const E = this._slingE; if (E.drag) return; const f = this._slingNu(E.ent), b = this._slingVald(f)[1], r = this._finRikt(riktning), s = this._finSteg(); b[0] += r.x * s; b[2] += r.z * s;
    this._slingAndra(f, "Ändrade formen på", `Sträckans slut flyttat ${cm(s)} cm.`, true);
  }

  // ---------- dra och rita ----------
  _slingSnapp(p, fran, f, e) {   // var punkten hamnar: fästet först, annars rak vinkel och jämna 5 cm från föregående hörn
    const snapp = this._snappNu(e), q = f.f !== "egen" && (f.f === "tak" || snapp) ? fast(this._data, f.f, p) : null;
    if (q && f.f !== "tak") return q; if (q) p = q;
    if (!snapp || !fran) return p;
    const dx = p[0] - fran[0], dz = p[2] - fran[2], l = Math.hypot(dx, dz); if (l < 0.05) return p;
    const ax = this._finAxel(), st = Math.PI / 12, v = Math.atan2(dz, dx) - ax, n = Math.round(v / st) * st, w = (Math.abs(v - n) < 0.07 ? n : v) + ax, L = Math.max(0.05, Math.round(l * 20) / 20);
    const ut = [fran[0] + Math.cos(w) * L, p[1], fran[2] + Math.sin(w) * L]; return (f.f === "tak" && fast(this._data, "tak", ut)) || ut;
  }
  _slingDragBorja(e, el, drag) {
    const E = this._slingE, id = E.ent, ac = new AbortController(), o = { signal: ac.signal, capture: true };
    E.drag = Object.assign(drag, { fore: this._angraPos("lamp", id), f0: this._slingNu(id), vant: this._sparVanta(id), sx: e.clientX, sy: e.clientY, pid: e.pointerId, ac, rord: false, val: [E.d, E.i] });
    try { el.setPointerCapture(e.pointerId); } catch (x) {}
    const min = (fn) => (ev) => { ev.stopImmediatePropagation(); if (ev.pointerId === E.drag?.pid) fn(ev); };
    el.addEventListener("pointermove", min((ev) => this._slingDra(ev)), o);
    el.addEventListener("pointerup", min((ev) => { if (E.drag.rita && (E.drag.igang || !E.drag.nyStart)) this._slingDra(ev, true); this._slingSlapp(false); }), o);
    for (const t of ["pointercancel", "lostpointercapture"]) el.addEventListener(t, min(() => this._slingSlapp(true)), o);
  }
  _slingPunkt(e, y) { const p = this._markPunkt(e, y), c = this._controls.target; return p && Math.hypot(p.x - c.x, p.z - c.z) < 80 ? [p.x, y, p.z] : null; }   // nära horisonten far punkten annars iväg
  _slingDra(e, slut) {
    const E = this._slingE, D = E.drag; if (!D || !(this._valjRort(D, e) || slut)) return;
    const f = kopia(D.f0);
    if (D.rita) {
      const p = this._slingPunkt(e, D.a[1]); if (!p) return; const b = this._slingSnapp(p, D.a, f, e); if (avst(D.a, b) < 0.1) { D.rord = false; return this._slingVisa(D, D.f0); }
      if (E.ny === "om") f.d = [[D.a, b]]; else if (E.ny === "del") f.d.push([D.a, b]); else f.d[E.d].push(b);
      E.d = E.ny === "om" ? 0 : E.ny === "del" ? f.d.length - 1 : E.d; E.i = f.d[E.d].length - 2;
    } else {
      const l = f.d[D.d], n = l[D.n], p = this._slingPunkt(e, n[1]); if (!p) return;
      const q = this._slingSnapp([p[0] - D.g[0], n[1], p[2] - D.g[1]], l[D.n - 1] || l[D.n + 1], f, e); if ([l[D.n - 1], l[D.n + 1]].some((x) => x && avst(x, q) < 0.02)) return;
      l[D.n] = q;
    }
    const fel = slingFel(f); if (fel) return this._finSag(fel);
    D.rord = true; this._slingVisa(D, f);
  }
  _slingVisa(D, f) { if (f === D.f0) this._slingAter(D); else { this._slingSatt(this._slingE.ent, f); this._slingFalt(); } this._ritaNu(); }
  _slingAter(D) { const id = this._slingE.ent; this._slingSatt(id, D.fore.slinga.form); this._lampSatt(id, D.fore.x, D.fore.z); }   // som före draget, även en slinga som bara flyttats
  _slingSlapp(avbryt) {
    const E = this._slingE, D = E.drag; if (!D) return; E.drag = null; D.ac.abort(); if (D.i) D.i.classList.remove("tar"); if (!this._lampM.has(E.ent)) return;
    if (avbryt || !D.rord) {
      if (D.rord) this._slingAter(D); [E.d, E.i] = D.val; D.vant(); this._slingFalt(); this._ritaNu();
      if (D.rita && !avbryt && D.nyStart) { E.start = D.a; this._finSag("Slingan börjar här. Tryck där sträckan ska sluta."); }
      return;
    }
    this._angraNotera("lamp", E.ent, D.fore, D.rita ? (E.ny === "om" ? "Ritade om" : "Förlängde") : "Ändrade formen på"); D.vant(["lamp"]);
    if (D.rita) { E.ny = null; E.start = null; }
    const f = this._slingNu(E.ent), [a, b] = this._slingVald(f); this._slingPanel(`Sträckan är ${cm(avst(a, b))} cm.${D.rita ? " Fortsätt rita, eller tryck Sluta rita." : ""}`); this._ritaNu(); this._lampSpara(E.ent);
  }
  _slingRita(slag) {   // "vidare" (från valda delens slut), "del" (lös del), "om" (från början), null = sluta
    const E = this._slingE; E.rita = !!slag; E.ny = slag === "vidare" ? null : slag; E.start = null; this._canvas.style.cursor = slag ? "crosshair" : "";
    this._slingPanel(!slag ? "Dra i de runda handtagen, eller välj en sträcka och skriv måtten." : slag === "vidare" ? "Dra från slingans slut dit den ska gå, eller tryck där nästa hörn ska vara." : "Dra i bilden där slingan ska sitta, eller tryck först där den börjar och sedan där den slutar."); this._ritaNu();
  }
  _slingTryck(e) {   // ett tryck i bilden i läget Ändra formen; svarar om det togs om hand
    const E = this._slingE; if (E.drag) { e.stopImmediatePropagation(); return true; }
    if ((e.pointerType === "mouse" && e.button) || e.isPrimary === false) return false;
    const f = this._slingNu(E.ent);
    if (E.rita) {
      e.stopImmediatePropagation(); e.preventDefault();
      const l = f.d[Math.min(E.d, f.d.length - 1)]; let a = E.start || (E.ny ? null : l[l.length - 1]), nyStart = false;
      if (!a) { const p = this._slingPunkt(e, f.d[0][0][1]); if (!p) return true; a = this._slingSnapp(p, null, f, e); nyStart = true; }
      this._slingDragBorja(e, this._canvas, { rita: true, a: [...a], nyStart }); return true;
    }
    const r = this._canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, sk = (p) => this._handSkarm(new THREE.Vector3(...p)); let m = null;   // tryck på en sträcka väljer den
    f.d.forEach((l, d) => l.slice(1).forEach((q0, i) => {
      const p = sk(l[i]), q = sk(q0); if (!p || !q) return; const dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1))), s = Math.hypot(p[0] + dx * t - x, p[1] + dy * t - y);
      if (s <= 22 && (!m || s < m.s)) m = { s, d, i };
    }));
    if (!m) return false;
    e.stopImmediatePropagation(); e.preventDefault(); E.d = m.d; E.i = m.i; this._slingPanel(); this._ritaNu(); return true;
  }

  // ---------- handtagen (dolda för skärmläsare: samma sak görs med fälten) ----------
  _slingSynk() {   // före varje bild
    const E = this._slingE; if (!E) return;
    if (!this._lampFlytt || this._lampVald !== E.ent || this._panel.hidden || !this._slingGar(E.ent) || this._arLast("lamp", E.ent)) { this._slingAv(); if (this._lampFlytt && this._lampVald === E.ent && !this._panel.hidden) this._visaLamp(E.ent); return; }
    let el = this._slingEl; if (!el || !el.isConnected) { el = this._slingEl = document.createElement("div"); el.className = "slh"; el.setAttribute("aria-hidden", "true"); el.innerHTML = "<span></span>"; this._canvas.after(el); }
    const f = this._slingNu(E.ent), [a, b] = this._slingVald(f), hand = [...el.querySelectorAll("i")], txt = el.querySelector("span"); let k = 0;
    el.hidden = false; el.classList.toggle("ritar", E.rita); this._cam.updateMatrixWorld();
    f.d.forEach((l, d) => l.forEach((p, n) => {
      let i = hand[k++]; if (!i) { i = document.createElement("i"); i.addEventListener("pointerdown", (ev) => this._slingTa(ev, i)); el.insertBefore(i, txt); }
      const q = this._handSkarm(new THREE.Vector3(...p)); i.hidden = !q; i.dataset.d = d; i.dataset.n = n; i.className = `${d === E.d && (n === E.i || n === E.i + 1) ? "v" : ""}${E.drag && E.drag.i === i ? " tar" : ""}`; if (q) i.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`;
    }));
    for (const i of hand.slice(k)) i.remove();
    const A = this._handSkarm(new THREE.Vector3(...a)), B = this._handSkarm(new THREE.Vector3(...b)); txt.hidden = !A || !B || Math.hypot(A[0] - B[0], A[1] - B[1]) < 90;
    if (!txt.hidden) { txt.textContent = `${cm(avst(a, b))} cm${lodrat(a, b) ? "" : ` · ${grader(a, b)}°`}`; txt.style.transform = `translate(${(A[0] + B[0]) / 2}px,${(A[1] + B[1]) / 2 - 20}px) translate(-50%,-50%)`; }
  }
  _slingTa(e, i) {
    const E = this._slingE; if (!E || E.drag || E.rita || (e.pointerType === "mouse" && e.button)) return; e.preventDefault(); e.stopPropagation();
    const d = Number(i.dataset.d), n = Number(i.dataset.n), p = this._slingNu(E.ent).d[d][n], q = this._slingPunkt(e, p[1]), byt = E.d !== d || (E.i !== n && E.i !== n - 1);
    if (byt) { E.d = d; E.i = Math.max(0, n - 1); this._slingPanel(); }
    this._slingDragBorja(e, i, { d, n, i, g: q ? [q[0] - p[0], q[2] - p[2]] : [0, 0] }); this._ritaNu();
  }
  _slingLinjer() { const E = this._slingE, f = this._slingNu(E.ent); return { linjer: f.d, punkter: [...(f.cc >= 0.25 ? tillPunkter(f) : []), ...(E.start ? [E.start] : [])], vald: this._slingVald(f) }; }   // till fn/lampmark.js
}
export { Slinga as Metoder };   // kortet lägger metoderna på sin klass
