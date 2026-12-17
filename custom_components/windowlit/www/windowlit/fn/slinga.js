import { phHtml } from "./ikoner.js";   // PR3-14: panelrubriken med ✕ (gemensam)
// L-2: sätt ut ljusslingor, lister och rader av lampor i bilden (Placera → Lampor → välj slingan → Ändra formen).
// - Runda handtag i varje hörn dras. En vald sträcka har längd (cm), vinkel (grader) och höjd i panelen.
// - Rita vidare: dra (eller tryck start och slut) i bilden. Lägg till 1 m gör samma sak utan att dra.
// - Fäst i: egen höjd, under tak (även altantaket), takkanten eller väggen. Håll Alt eller stäng av Fäst för att dra fritt.
// - Ångra, steg, lås och sparkön är fas R:s (redigera.js, finjustera.js, las.js, valj.js). Räknedelen och lagringen: slingform.js.
// Formen byggs om ur ljuspunkterna först när något ändras: en slinga som ingen rört ritas precis som modellen säger.
// Metoder på kortets klass (this = kortet).
import * as THREE from "../three.module.min.js";
import { esc, styleEl } from "../oversikt.js";
import { FAMILIES } from "./lampmodeller.js";
import { surfaceUnder, modeStyle } from "./placering.js";
import { FIXED, spacing, degrees, copyOf, lengthM, fromPoints, toPoints, slingError, readForm, writeForm, fixed } from "./slingform.js";

export function dependencies() {}
const cm = (m) => Math.round(m * 100), m1 = (m) => m.toFixed(1).replace(".", ",") + " m", vertical = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.02;
const CSS = `.slh{position:absolute;inset:0;overflow:hidden;pointer-events:none}.slh[hidden],.slh [hidden]{display:none}
  .slh i{position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;pointer-events:auto;touch-action:none;display:grid;place-items:center;cursor:grab}
  .slh i::before{content:"";box-sizing:border-box;width:18px;height:18px;border-radius:50%;background:#111;border:3px solid #fff;box-shadow:0 0 0 2px #111}
  .slh i.v::before{width:24px;height:24px;background:var(--sg-aktiv)}.slh i.tar{cursor:grabbing}.slh.ritar i{pointer-events:none}
  .slh span{position:absolute;left:0;top:0;padding:1px 6px;border-radius:6px;background:#111;color:#fff;border:1px solid #fff;font-size:var(--sg-fs-s);font-weight:700;white-space:nowrap}
  .slf{border:0;margin:12px 0 0;padding:0;min-width:0}.slf legend{padding:0;font-weight:600}`;

class LightString {
  _slingInit(s) {
    const st = styleEl(CSS); s.appendChild(st);
    s.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-sling]"); if (b) this._slingClick(b.dataset.sling, b.dataset.v); });
    s.addEventListener("change", (e) => { if (e.target.dataset && e.target.dataset.slf) this._slingWrite(e.target); });
    s.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset && e.target.dataset.slf) { e.preventDefault(); this._slingWrite(e.target); } });
  }

  // ---------- form <-> bild ----------
  _slingGoes(id) {   // flera ljuspunkter som hör ihop, eller en ny avlång utelampa som kortet ritat själv
    const L = this._lampM && this._lampM.get(id); if (!L || L.spot || L.follow) return false;
    return L.outdoor ? !L.simple && L.outdoor.pts.isPoints : !!(L.fresh && L.isOutdoor && L.modelRef && FAMILIES[L.modelRef.fam].line);
  }
  _slingNow(id) {   // formen där slingan står nu
    const L = this._lampM.get(id), o = L.meshes[0].position; let f;
    if (L.form) f = copyOf(L.form);
    else if (L.outdoor) f = fromPoints(L.outdoor.p);
    else {   // ny lampa: rak, med längden och vridningen från panelen
      const F = FAMILIES[L.modelRef.fam], l = L.modelRef.measure.len || F.len, v = (((this._lampModChoice || {})[id] || {}).aimDir || 0) * (Math.PI / 180), dx = (Math.cos(v) * l) / 2, dz = (-Math.sin(v) * l) / 2, { x, y, z } = L.c0;
      f = { d: [[[x - dx, y, z - dz], [x + dx, y, z + dz]]], cc: Math.max(0.05, F.seg ? l / Math.max(1, F.seg - 1) : 0.1), s: 0, f: "own" };
    }
    for (const l of f.d) for (const p of l) { p[0] += o.x; p[1] += o.y; p[2] += o.z; }
    return f;
  }
  _slingTheMode(id) { return this._slingGoes(id) ? { form: this._lampM.get(id).form ? this._slingNow(id) : null } : undefined; }   // till Ångra
  _slingValue(L) { const o = L.meshes[0].position, f = copyOf(L.form); for (const l of f.d) for (const p of l) { p[0] += o.x; p[1] += o.y; p[2] += o.z; } return writeForm(f, L.c0.x + o.x, L.c0.z + o.z); }

  _slingAssign(id, form) {   // ritar slingan efter formen; null = som i modellen. Sparar ingenting
    const L = this._lampM && this._lampM.get(id); if (!L) return;
    if (!form) {
      if (!L.form) return;
      if (L.newL) {
        const n = L.newL; this._outdoorAway(L.outdoor); if (L.mark) this._scen.remove(L.mark);
        n.slingL = null; n.meshes[0].visible = true; this._lampM.set(id, n); { const isVisible = !this._slingE && !!(this._lampMove || this._entOnCat("lamps")); if (isVisible) this._lampSelection(); if (n.mark) n.mark.visible = isVisible; }
      } else { this._slingSwap(L, L.p0); L.form = null; }
      return;
    }
    let M = L;
    if (!L.outdoor) {   // ny lampa blir en riktig slinga; den raka formen göms
      M = { nameLabel: "ute_" + id, meshes: [], c0: new THREE.Vector3(), mark: null, simple: false, newL: L, outdoor: null };
      L.slingL = M; L.meshes[0].visible = false; M.isVisible = !!(L.mark && L.mark.visible); if (L.mark) L.mark.visible = false;
    } else if (!L.p0) L.p0 = L.outdoor.p;
    M.form = copyOf(form); this._slingSwap(M, toPoints(form), id); M.outdoor.form = M.form;
    if (M !== L) { this._lampM.set(id, M); if (L.mark) { this._lampSelection(); M.mark.visible = M.isVisible; } this._apply(); }
  }
  _slingSwap(L, p, id) {   // nya ljuspunkter för samma lampa, med samma färg och styrka
    const g = L.outdoor, n = this._outdoorBuild({ ent: g ? g.ent : [id], style: g ? g.style : "lightString", body: g ? g.form0 : undefined, p });   // läggs sist i _ute
    if (g) {
      n.pts.visible = g.pts.visible; n.br = g.br;
      for (const k of ["pm", "vm"]) if (n[k] && g[k]) { n[k].color.copy(g[k].color); n[k].opacity = g[k].opacity; }
      n.mat[0].color.copy(g.mat[0].color); n.mat[0].opacity = g.mat[0].opacity; if (n.pole && g.pole) n.pole.visible = g.pole.visible;
      if (n.body) n.body.assign(g.mat[0].color.getHex(), g.br);
      this._outdoor.pop(); this._outdoor[this._outdoor.indexOf(g)] = n; this._outdoorAway(g);   // den gamla slängs sist: shadern kompileras inte om för varje steg i en dragning
    }
    const a = n.pts.geometry.attributes.position, c = L.c0.set(0, 0, 0); for (let i = 0; i < a.count; i++) { c.x += a.getX(i) / a.count; c.y += a.getY(i) / a.count; c.z += a.getZ(i) / a.count; }
    Object.assign(L, { outdoor: n, meshes: [n.pts], mo: null }); if (L.mark) this._lampGroundPlace(L);
  }
  _outdoorAway(u) {
    const i = this._outdoor.indexOf(u); if (i >= 0) this._outdoor.splice(i, 1);
    if (u.body) u.body.away();
    const mat = new Set([...u.mat, u.pm, u.vm].filter(Boolean)); this._allMat = this._allMat.filter((m) => !mat.has(m));
    this._scen.remove(u.pts); u.pts.traverse((o) => o.geometry && o.geometry.dispose()); if (u.pole) { this._scen.remove(u.pole); u.pole.dispose(); }
    for (const m of mat) m.dispose();   // texturen och pölens yta delas med de andra lamporna
  }
  _slingRead(id) { const f = readForm((this._lampPos || {})[id]); if (!f || !this._slingGoes(id)) return false; this._slingAssign(id, f); return true; }
  _slingNewer() { if (this._lampDone) for (const id of Object.keys(this._newerL || {})) this._slingRead(id); }   // nya lampor i HA ritas om: ta med deras form
  async _slingFollow() {   // en annan skärm ändrar en slinga: rita om den här, annars skriver nästa flytt över den
    if (this._slingFollows) return; const me = this._slingFollows = {};
    try {
      const k = await this._source(); if (!k.follow || this._slingFollows !== me) return;
      me.of = k.follow("sg_utelampor_pos", (v) => { if (this._slingFollows === me && this._lampDone && this._lampM) this._slingNewItem(v || {}); });
    } catch (e) { /* utan följning: andra skärmars ändringar syns vid nästa laddning */ }
  }
  _slingStop() { const f = this._slingFollows; this._slingFollows = null; if (f && f.of) f.of(); }
  _slingNewItem(v) {
    const P = this._lampPos ||= {}, E = this._slingE, waiting = this._later && this._later.get("lamp"), D = this._plantDrag;
    for (const [id, L0] of [...this._lampM]) {
      if (!this._slingGoes(id) || (!L0.outdoor && !v[id]) || JSON.stringify(v[id]) === JSON.stringify(L0.outdoor ? P[id] : undefined)) continue;
      if ((E && E.drag && E.ent === id) || (waiting && waiting.id === id) || (D && D.id === id) || (this._lampIsWritten && this._lampIsWritten.get(id))) continue;   // ändras här just nu: det sparas strax
      if (v[id]) P[id] = v[id]; else delete P[id];
      if (!this._slingRead(id)) { if (L0.form) this._slingAssign(id, null); const L = this._lampM.get(id), p = v[id]; if (L.outdoor) this._lampAssign(id, p ? p[0] : L.c0.x, p ? p[1] : L.c0.z); }
      if (this._lampSelected === id && !this._panel.hidden) this._showLamp(id);
    }
    this._drawNow();
  }
  _slingNewAway(L) { const M = L.slingL; if (!M) return; this._outdoorAway(M.outdoor); if (M.mark) this._scen.remove(M.mark); L.slingL = null; }

  // ---------- läget Ändra formen ----------
  _slingButton(id) { return this._slingGoes(id) && !this._isLast("lamp", id) && !this._multiIds() ? `<button type="button" class="alla" data-sling="openUp" data-key="slo">Ändra formen</button>` : ""; }
  _slingOpenUp(id) {
    if (!this._slingGoes(id) || this._isLast("lamp", id)) return;
    this._slingE = { ent: id, d: 0, i: 0, draw: false, fresh: null, start: null, indoor: this._displayMode === 1 };
    if (this._displayMode === 1) this._assignDisplayMode(0, !this._withoutMotion());   // med taket på syns takkanten och altantaket
    for (const L of this._lampM.values()) if (L.mark) L.mark.visible = false;   // bara slingans egna handtag
    this._message(""); this._slingPanel(); this._slingIsVisible(); this._drawNow();
  }
  _slingIsVisible() {   // ligger något hörn bakom panelen, utanför bilden eller för nära ett annat: flyg så att hela slingan får plats i den fria ytan
    const r = this._canvas.getBoundingClientRect(), p = this._panel.getBoundingClientRect(), wide = p.width > r.width * 0.6, v = wide ? 0 : p.right - r.left, down = wide ? p.top - r.top : r.height, peak = this._card.matches(".smal.inred") ? 16 : 64, m = 30;   // telefon i Inred: knappraden överst är gömd
    const P = this._slingNow(this._slingE.ent).d.flat().map((q) => new THREE.Vector3(...q)), c = new THREE.Box3().setFromPoints(P).getCenter(new THREE.Vector3()), cctv = this._cam.clone(), fb = r.width - v - 2 * m, fh = down - peak - 2 * m;
    if (fb < 60 || fh < 40) return;
    const frame = () => { cctv.updateMatrixWorld(); const b = new THREE.Box2(); for (const q of P) { const s = q.clone().project(cctv); if (s.z > 1) return null; b.expandByPoint(new THREE.Vector2((s.x + 1) / 2 * r.width, (1 - s.y) / 2 * r.height)); } return b; };
    const now = frame(), S = P.map((q) => this._handDisplay(q)), tatt = S.some((a, i) => a && S.some((o, j) => j > i && o && Math.hypot(a[0] - o[0], a[1] - o[1]) < 44));
    if (now && now.min.x >= v + m && now.max.x <= r.width - m && now.min.y >= peak + m && now.max.y <= down - m && !tatt) return;
    const u = this._cam.position.clone().sub(this._controls.target).normalize(); u.y = Math.max(u.y, 0.8); u.normalize();
    const goal = c.clone(), h = new THREE.Vector3(u.z, 0, -u.x).normalize(), forward = new THREE.Vector3(-u.x, 0, -u.z).normalize(); let L = 14;
    for (let i = 0; i < 8; i++) {
      cctv.position.copy(goal).addScaledVector(u, L); cctv.lookAt(goal); const b = frame(); if (!b) { L *= 2; continue; }
      const s = b.getSize(new THREE.Vector2()), o = b.getCenter(new THREE.Vector2()), mpx = 2 * Math.tan(cctv.fov * Math.PI / 360) * L / r.height;
      goal.addScaledVector(h, (o.x - (v + r.width) / 2) * mpx).addScaledVector(forward, -(o.y - (peak + down) / 2) * mpx / u.y);
      L = Math.min(60, Math.max(6, L * 1.25 * Math.max(s.x / fb, s.y / fh)));
    }
    this._fly(goal, goal.clone().addScaledVector(u, L));
  }
  _slingOf() {   // lämna läget utan att röra panelen
    const E = this._slingE; if (!E) return; if (E.drag) this._slingRelease(true);
    this._slingE = null; if (this._slingEl) this._slingEl.hidden = true; this._canvas.style.cursor = "";
    const isVisible = !!(this._lampMove || this._entOnCat("lamps")); for (const L of this._lampM ? this._lampM.values() : []) if (L.mark) L.mark.visible = isVisible;
    if (E.indoor && this._lampMove && this._displayMode !== 1) this._assignDisplayMode(1, !this._withoutMotion());
  }
  _slingDone() { const E = this._slingE; if (!E) return; this._slingOf(); this._showLamp(E.ent); const b = this._panel.querySelector('[data-sling="openUp"]'); if (b) b.focus({ preventScroll: true }); this._drawNow(); }
  _slingEsc() {   // svarar om Esc togs om hand: först draget, sedan ritandet, sedan läget
    const E = this._slingE; if (!E) return false;
    if (E.drag) { this._slingRelease(true); this._finSaid("Avbrutet."); } else if (E.draw) { this._slingDraw(null); this._finSaid("Slutade rita."); } else this._slingDone();
    return true;
  }
  _slingSelected(f) { const E = this._slingE; E.d = Math.min(E.d, f.d.length - 1); E.i = Math.max(0, Math.min(E.i, f.d[E.d].length - 2)); return [f.d[E.d][E.i], f.d[E.d][E.i + 1]]; }
  _slingUnder(p) {   // vad höjden räknas från
    const y = surfaceUnder(this, p[0], p[2], { floor: true, deck: true }), g0 = (this._data.mark && this._data.mark.level) || 0;
    return !y ? { y: g0, n: "marken" } : { y: y.y, n: /^golv_/.test(y.turnedOn) ? "golvet" : /^dack_/.test(y.turnedOn) ? (/veranda|entre/.test(y.turnedOn) ? "verandan" : "altanen") : /uppfart/.test(y.turnedOn) ? "uppfarten" : "marken" };
  }

  _slingMeasure(f) {   // värdena i fälten: { nyckel: [etikett, värde, min, max, steg] }
    const [a, b] = this._slingSelected(f), ha = this._slingUnder(a), hb = this._slingUnder(b);
    return { l: ["Längd (cm)", cm(spacing(a, b)), 5, 10000, 1], v: ["Vinkel (grader)", vertical(a, b) ? "" : degrees(a, b), -360, 360, 1], h1: [`Höjd i början, över ${ha.n} (cm)`, cm(a[1] - ha.y), -200, 1500, 1], h2: [`Höjd i slutet, över ${hb.n} (cm)`, cm(b[1] - hb.y), -200, 1500, 1],
      cc: ["Mellan lamporna (cm)", cm(f.cc), 5, 2000, 1], s: ["Sicksack åt varje håll (cm)", cm(f.s || 0), 0, 200, 1] };
  }
  _slingPanel(text) {
    const E = this._slingE, id = E.ent, f = this._slingNow(id), nameLabel = this._name(id), [a, b] = this._slingSelected(f), M = this._slingMeasure(f), current = this.shadowRoot.activeElement, keyName = current && this._panel.contains(current) ? current.dataset.key : null;
    this._lampSelected = id; modeStyle(this.shadowRoot);
    const field = (k) => `<label${k === "v" && vertical(a, b) ? " hidden" : ""}><span>${M[k][0]}</span><input type="number" inputmode="${/^h/.test(k) ? "text" : "numeric"}" min="${M[k][2]}" max="${M[k][3]}" step="${M[k][4]}" data-slf="${k}" data-key="sl-${k}" value="${M[k][1]}"></label>`;
    const kn = (act, t, extra = "") => `<button type="button" data-sling="${act}" data-key="sl${act}"${extra}>${t}</button>`;
    let nr = 0; const str = f.d.map((l, d) => l.slice(1).map((p, i) => { nr++; return `<button type="button" data-sling="choose" data-v="${d},${i}" data-key="slv${d},${i}" aria-pressed="${d === E.d && i === E.i}"></button>`; }).join("")).join("");
    this._panel.setAttribute("aria-label", `Formen på ${nameLabel}`);
    this._panel.innerHTML = `${phHtml(esc(nameLabel))}
      <p class="sam" aria-live="polite">${esc(text || "Dra i de runda handtagen, eller välj en sträcka och skriv måtten.")}</p>
      <div class="finst">${kn("draw", E.draw && E.fresh !== "part" && E.fresh !== "about" ? "Sluta rita" : "Rita vidare", ` aria-pressed="${E.draw && !E.fresh}"`)}${kn("meter", "Lägg till 1 m")}${kn("done", "Klar")}</div>
      <fieldset class="slf"><legend>Sträcka</legend><div class="lagen">${str}</div>
        <div class="finav"><div>${["l", "v", "h1", "h2"].map(field).join("")}</div></div>
        <div class="finst">${kn("share", "Dela på mitten")}${kn("away", "Ta bort sträckan", nr < 2 ? " disabled" : "")}</div></fieldset>
      <fieldset class="slf"><legend>Hela slingan</legend><p class="hj slsum">${this._slingSum(f)}</p>
        <p class="hj" id="slfast">Fäst i</p><div class="lagen" role="group" aria-labelledby="slfast">${Object.entries(FIXED).map(([k, n]) => `<button type="button" data-sling="fixed" data-v="${k}" data-key="slf${k}">${n}</button>`).join("")}</div>
        <div class="finav"><div>${["cc", "s"].map(field).join("")}</div></div>
        <div class="finst">${kn("level", "Samma höjd överallt")}${kn("part", "Rita en lös del till", ` aria-pressed="${E.draw && E.fresh === "part"}"`)}${kn("about", "Rita om från början", ` aria-pressed="${E.draw && E.fresh === "about"}"`)}</div>
        ${this._chooseSnapHtml("Fäst mot kanter och raka vinklar")}</fieldset>`;
    this._panel.hidden = false; this._slingField();
    const goal = (keyName && [...this._panel.querySelectorAll("[data-key]")].find((x) => x.dataset.key === keyName && !x.disabled)) || (current === this._canvas ? null : this._panel.querySelector('[data-sling="draw"]')); if (goal) goal.focus({ preventScroll: true });
  }
  _slingSum(f) { const n = toPoints(f).length; return `${m1(lengthM(f))} lång, ${n} lampor${f.d.length > 1 ? `, ${f.d.length} lösa delar` : ""}.`; }
  _slingField() {   // siffror och tillstånd på plats: fokus, markör och ett påbörjat klick står kvar
    const f = this._slingNow(this._slingE.ent), M = this._slingMeasure(f), current = this.shadowRoot.activeElement, [a, b] = this._slingSelected(f);
    for (const i of this._panel.querySelectorAll("[data-slf]")) { const k = i.dataset.slf; if (i !== current || !this._slingE.drag) i.value = M[k][1]; if (k === "v") i.closest("label").hidden = vertical(a, b); i.previousElementSibling.textContent = M[k][0]; }
    this._panel.querySelectorAll('[data-sling="choose"]').forEach((k, n) => { const [d, i] = k.dataset.v.split(",").map(Number), l = f.d[d]; if (!l || !l[i + 1]) return; const t = m1(spacing(l[i], l[i + 1])); k.textContent = `${n + 1}: ${t}`; k.setAttribute("aria-label", `Sträcka ${n + 1}, ${t}${f.d.length > 1 ? `, del ${d + 1}` : ""}`); });
    for (const k of this._panel.querySelectorAll('[data-sling="fixed"]')) k.setAttribute("aria-pressed", String((f.f || "own") === k.dataset.v));
    const s = this._panel.querySelector(".slsum"); if (s) s.textContent = this._slingSum(f);
  }

  // ---------- ändra ----------
  _slingOthers(f, performed, text, collect, field) {   // ett ångersteg, bilden, panelen och en sparning strax efteråt
    const id = this._slingE.ent, error = slingError(f); if (error) { this._slingField(); this._finSaid(error); return false; }
    if (collect) this._undoStep("lamp", id, performed); else this._undoNote("lamp", id, this._undoPos("lamp", id), performed);
    this._slingAssign(id, f); if (field) { this._slingField(); this._finSaid(text); } else this._slingPanel(text); this._drawNow();
    this._saverLater("lamp", id, () => this._lampSave(id)); return true;
  }
  _slingClick(act, v) {
    if (act === "openUp") return this._slingOpenUp(this._lampSelected);
    const E = this._slingE; if (!E || E.drag) return; if (act === "done") return this._slingDone();
    const f = this._slingNow(E.ent), [a, b] = this._slingSelected(f), l = f.d[E.d];
    if (act === "choose") { [E.d, E.i] = v.split(",").map(Number); this._slingPanel(); return this._drawNow(); }
    if (act === "draw") return this._slingDraw(E.draw && !E.fresh ? null : "vidare");
    if (act === "part" || act === "about") return this._slingDraw(E.draw && E.fresh === act ? null : act);
    if (act === "meter") {
      const p = l[l.length - 1], q = l[l.length - 2], h = Math.hypot(p[0] - q[0], p[2] - q[2]), u = h > 0.02 ? [(p[0] - q[0]) / h, (p[2] - q[2]) / h] : [1, 0];
      l.push([p[0] + u[0], p[1], p[2] + u[1]]); E.i = l.length - 2; return this._slingOthers(f, "Förlängde", "1 meter till. Dra i handtaget eller skriv längd och vinkel.");
    }
    if (act === "share") { l.splice(E.i + 1, 0, a.map((x, i) => (x + b[i]) / 2)); return this._slingOthers(f, "Ändrade formen på", "Sträckan är delad. Dra i det nya handtaget på mitten."); }
    if (act === "away") {   // ytterst: kortare slinga. Mitt i: grannarna binds ihop rakt
      if (f.d.reduce((s, x) => s + x.length - 1, 0) < 2) return;
      if (l.length === 2) f.d.splice(E.d, 1); else l.splice(E.i === 0 ? 0 : E.i + 1, 1);
      E.i = Math.max(0, E.i - 1); return this._slingOthers(f, "Tog bort en sträcka på", "Sträckan är borttagen.");
    }
    if (act === "level") { for (const x of f.d) for (const p of x) p[1] = a[1]; return this._slingOthers(f, "Ändrade höjden på", "Hela slingan sitter på samma höjd."); }
    if (act === "fixed") {
      let no = 0, alla = 0; for (const x of f.d) x.forEach((p, i) => { alla++; const q = fixed(this._data, v, p, 1.5); if (q) x[i] = q; else no++; });
      const what = { roof: "tak ovanför sig", edge: "takkant inom 1,5 meter", wall: "vägg inom 1,5 meter" }[v];
      if (no === alla) return this._finSaid(`Slingan har ${v === "roof" ? "inget" : "ingen"} ${what}. Dra den närmare först.`);
      if (f.d.some((x) => x.some((p, i) => i && spacing(p, x[i - 1]) < 0.02))) return this._finSaid("Två hörn skulle hamna på samma ställe. Dra isär dem först.");
      f.f = v; return this._slingOthers(f, "Ändrade fästet för", no ? `${no} av ${alla} hörn har ${v === "roof" ? "inget" : "ingen"} ${what} och står kvar.` : v === "own" ? "Höjden ändras bara när du skriver den." : `Fäst: ${FIXED[v].toLowerCase()}.`);
    }
  }
  _slingWrite(inp) {
    const E = this._slingE; if (!E || E.drag) return; const f = this._slingNow(E.ent), k = inp.dataset.slf, [n, now, min, max] = this._slingMeasure(f)[k], v = Number(String(inp.value).replace(",", "."));
    if (inp.value === "" || !Number.isFinite(v) || v < min || v > max) { inp.value = now; return this._finSaid(`${n}: skriv ett tal mellan ${min} och ${max}.`); }
    if (v === now || (k === "v" && (v - now) % 360 === 0)) { inp.value = now; return; }
    const l = f.d[E.d], [a, b] = this._slingSelected(f), b0 = [...b]; let performed = "Ändrade formen på";
    if (k === "l") { const q = v / 100 / spacing(a, b); b.forEach((x, i) => { b[i] = a[i] + (x - a[i]) * q; }); performed = "Ändrade längden på"; }
    else if (k === "v") { const h = Math.hypot(b[0] - a[0], b[2] - a[2]), w = (v * Math.PI) / 180; b[0] = a[0] + Math.cos(w) * h; b[2] = a[2] + Math.sin(w) * h; performed = "Ändrade vinkeln på"; }
    else if (k === "h1") { a[1] = this._slingUnder(a).y + v / 100; f.f = f.f === "wall" ? "wall" : "own"; performed = "Ändrade höjden på"; }
    else if (k === "h2") { b[1] = this._slingUnder(b).y + v / 100; f.f = f.f === "wall" ? "wall" : "own"; performed = "Ändrade höjden på"; }
    else if (k === "cc") f.cc = v / 100; else f.s = v / 100;
    if (k === "l" || k === "v") for (let i = E.i + 2; i < l.length; i++) for (const j of [0, 1, 2]) l[i][j] += b[j] - b0[j];   // resten följer med: de andra sträckorna behåller längd och vinkel
    if (spacing(a, b) < 0.02) { inp.value = now; return this._finSaid("Sträckan skulle bli för kort."); }
    this._slingOthers(f, performed, `${n.replace(/ \((cm|grader)\)/, "")}: ${Math.round(v)} ${k === "v" ? "grader" : "cm"}.`, false, true);
  }
  _slingStep(direction) {   // pilarna på tangentbordet flyttar sträckans slut
    const E = this._slingE; if (E.drag) return; const f = this._slingNow(E.ent), b = this._slingSelected(f)[1], r = this._finAimDir(direction), s = this._finStep(); b[0] += r.x * s; b[2] += r.z * s;
    this._slingOthers(f, "Ändrade formen på", `Sträckans slut flyttat ${cm(s)} cm.`, true);
  }

  // ---------- dra och rita ----------
  _slingSnap(p, from, f, e) {   // var punkten hamnar: fästet först, annars rak vinkel och jämna 5 cm från föregående hörn
    const snap = this._snapNow(e), q = f.f !== "own" && (f.f === "roof" || snap) ? fixed(this._data, f.f, p) : null;
    if (q && f.f !== "roof") return q; if (q) p = q;
    if (!snap || !from) return p;
    const dx = p[0] - from[0], dz = p[2] - from[2], l = Math.hypot(dx, dz); if (l < 0.05) return p;
    const ax = this._finAxisLine(), st = Math.PI / 12, v = Math.atan2(dz, dx) - ax, n = Math.round(v / st) * st, w = (Math.abs(v - n) < 0.07 ? n : v) + ax, L = Math.max(0.05, Math.round(l * 20) / 20);
    const out = [from[0] + Math.cos(w) * L, p[1], from[2] + Math.sin(w) * L]; return (f.f === "roof" && fixed(this._data, "roof", out)) || out;
  }
  _slingDragBegin(e, el, drag) {
    const E = this._slingE, id = E.ent, ac = new AbortController(), o = { signal: ac.signal, capture: true };
    E.drag = Object.assign(drag, { before: this._undoPos("lamp", id), f0: this._slingNow(id), wait: this._saverWait(id), sx: e.clientX, sy: e.clientY, pid: e.pointerId, ac, touched: false, choice: [E.d, E.i] });
    try { el.setPointerCapture(e.pointerId); } catch (x) {}
    const min = (fn) => (ev) => { ev.stopImmediatePropagation(); if (ev.pointerId === E.drag?.pid) fn(ev); };
    el.addEventListener("pointermove", min((ev) => this._slingPull(ev)), o);
    el.addEventListener("pointerup", min((ev) => { if (E.drag.draw && (E.drag.running || !E.drag.newStart)) this._slingPull(ev, true); this._slingRelease(false); }), o);
    for (const t of ["pointercancel", "lostpointercapture"]) el.addEventListener(t, min(() => this._slingRelease(true)), o);
  }
  _slingPoint(e, y) { const p = this._groundPoint(e, y), c = this._controls.target; return p && Math.hypot(p.x - c.x, p.z - c.z) < 80 ? [p.x, y, p.z] : null; }   // nära horisonten far punkten annars iväg
  _slingPull(e, end) {
    const E = this._slingE, D = E.drag; if (!D || !(this._chooseWasTouched(D, e) || end)) return;
    const f = copyOf(D.f0);
    if (D.draw) {
      const p = this._slingPoint(e, D.a[1]); if (!p) return; const b = this._slingSnap(p, D.a, f, e); if (spacing(D.a, b) < 0.1) { D.touched = false; return this._slingShow(D, D.f0); }
      if (E.fresh === "about") f.d = [[D.a, b]]; else if (E.fresh === "part") f.d.push([D.a, b]); else f.d[E.d].push(b);
      E.d = E.fresh === "about" ? 0 : E.fresh === "part" ? f.d.length - 1 : E.d; E.i = f.d[E.d].length - 2;
    } else {
      const l = f.d[D.d], n = l[D.n], p = this._slingPoint(e, n[1]); if (!p) return;
      const q = this._slingSnap([p[0] - D.g[0], n[1], p[2] - D.g[1]], l[D.n - 1] || l[D.n + 1], f, e); if ([l[D.n - 1], l[D.n + 1]].some((x) => x && spacing(x, q) < 0.02)) return;
      l[D.n] = q;
    }
    const error = slingError(f); if (error) return this._finSaid(error);
    D.touched = true; this._slingShow(D, f);
  }
  _slingShow(D, f) { if (f === D.f0) this._slingBack(D); else { this._slingAssign(this._slingE.ent, f); this._slingField(); } this._drawNow(); }
  _slingBack(D) { const id = this._slingE.ent; this._slingAssign(id, D.before.lightString.form); this._lampAssign(id, D.before.x, D.before.z); }   // som före draget, även en slinga som bara flyttats
  _slingRelease(cancel) {
    const E = this._slingE, D = E.drag; if (!D) return; E.drag = null; D.ac.abort(); if (D.i) D.i.classList.remove("tar"); if (!this._lampM.has(E.ent)) return;
    if (cancel || !D.touched) {
      if (D.touched) this._slingBack(D); [E.d, E.i] = D.choice; D.wait(); this._slingField(); this._drawNow();
      if (D.draw && !cancel && D.newStart) { E.start = D.a; this._finSaid("Slingan börjar här. Tryck där sträckan ska sluta."); }
      return;
    }
    this._undoNote("lamp", E.ent, D.before, D.draw ? (E.fresh === "about" ? "Ritade om" : "Förlängde") : "Ändrade formen på"); D.wait(["lamp"]);
    if (D.draw) { E.fresh = null; E.start = null; }
    const f = this._slingNow(E.ent), [a, b] = this._slingSelected(f); this._slingPanel(`Sträckan är ${cm(spacing(a, b))} cm.${D.draw ? " Fortsätt rita, eller tryck Sluta rita." : ""}`); this._drawNow(); this._lampSave(E.ent);
  }
  _slingDraw(kind) {   // "vidare" (från valda delens slut), "del" (lös del), "om" (från början), null = sluta
    const E = this._slingE; E.draw = !!kind; E.fresh = kind === "vidare" ? null : kind; E.start = null; this._canvas.style.cursor = kind ? "crosshair" : "";
    this._slingPanel(!kind ? "Dra i de runda handtagen, eller välj en sträcka och skriv måtten." : kind === "vidare" ? "Dra från slingans slut dit den ska gå, eller tryck där nästa hörn ska vara." : "Dra i bilden där slingan ska sitta, eller tryck först där den börjar och sedan där den slutar."); this._drawNow();
  }
  _slingPress(e) {   // ett tryck i bilden i läget Ändra formen; svarar om det togs om hand
    const E = this._slingE; if (E.drag) { e.stopImmediatePropagation(); return true; }
    if ((e.pointerType === "mouse" && e.button) || e.isPrimary === false) return false;
    const f = this._slingNow(E.ent);
    if (E.draw) {
      e.stopImmediatePropagation(); e.preventDefault();
      const l = f.d[Math.min(E.d, f.d.length - 1)]; let a = E.start || (E.fresh ? null : l[l.length - 1]), newStart = false;
      if (!a) { const p = this._slingPoint(e, f.d[0][0][1]); if (!p) return true; a = this._slingSnap(p, null, f, e); newStart = true; }
      this._slingDragBegin(e, this._canvas, { draw: true, a: [...a], newStart }); return true;
    }
    const r = this._canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, sk = (p) => this._handDisplay(new THREE.Vector3(...p)); let m = null;   // tryck på en sträcka väljer den
    f.d.forEach((l, d) => l.slice(1).forEach((q0, i) => {
      const p = sk(l[i]), q = sk(q0); if (!p || !q) return; const dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1))), s = Math.hypot(p[0] + dx * t - x, p[1] + dy * t - y);
      if (s <= 22 && (!m || s < m.s)) m = { s, d, i };
    }));
    if (!m) return false;
    e.stopImmediatePropagation(); e.preventDefault(); E.d = m.d; E.i = m.i; this._slingPanel(); this._drawNow(); return true;
  }

  // ---------- handtagen (dolda för skärmläsare: samma sak görs med fälten) ----------
  _slingSync() {   // före varje bild
    const E = this._slingE; if (!E) return;
    if (!this._lampMove || this._lampSelected !== E.ent || this._panel.hidden || !this._slingGoes(E.ent) || this._isLast("lamp", E.ent)) { this._slingOf(); if (this._lampMove && this._lampSelected === E.ent && !this._panel.hidden) this._showLamp(E.ent); return; }
    let el = this._slingEl; if (!el || !el.isConnected) { el = this._slingEl = document.createElement("div"); el.className = "slh"; el.setAttribute("aria-hidden", "true"); el.innerHTML = "<span></span>"; this._canvas.after(el); }
    const f = this._slingNow(E.ent), [a, b] = this._slingSelected(f), hand = [...el.querySelectorAll("i")], txt = el.querySelector("span"); let k = 0;
    el.hidden = false; el.classList.toggle("ritar", E.draw); this._cam.updateMatrixWorld();
    f.d.forEach((l, d) => l.forEach((p, n) => {
      let i = hand[k++]; if (!i) { i = document.createElement("i"); i.addEventListener("pointerdown", (ev) => this._slingTake(ev, i)); el.insertBefore(i, txt); }
      const q = this._handDisplay(new THREE.Vector3(...p)); i.hidden = !q; i.dataset.d = d; i.dataset.n = n; i.className = `${d === E.d && (n === E.i || n === E.i + 1) ? "v" : ""}${E.drag && E.drag.i === i ? " tar" : ""}`; if (q) i.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`;
    }));
    for (const i of hand.slice(k)) i.remove();
    const A = this._handDisplay(new THREE.Vector3(...a)), B = this._handDisplay(new THREE.Vector3(...b)); txt.hidden = !A || !B || Math.hypot(A[0] - B[0], A[1] - B[1]) < 90;
    if (!txt.hidden) { txt.textContent = `${cm(spacing(a, b))} cm${vertical(a, b) ? "" : ` · ${degrees(a, b)}°`}`; txt.style.transform = `translate(${(A[0] + B[0]) / 2}px,${(A[1] + B[1]) / 2 - 20}px) translate(-50%,-50%)`; }
  }
  _slingTake(e, i) {
    const E = this._slingE; if (!E || E.drag || E.draw || (e.pointerType === "mouse" && e.button)) return; e.preventDefault(); e.stopPropagation();
    const d = Number(i.dataset.d), n = Number(i.dataset.n), p = this._slingNow(E.ent).d[d][n], q = this._slingPoint(e, p[1]), swap = E.d !== d || (E.i !== n && E.i !== n - 1);
    if (swap) { E.d = d; E.i = Math.max(0, n - 1); this._slingPanel(); }
    this._slingDragBegin(e, i, { d, n, i, g: q ? [q[0] - p[0], q[2] - p[2]] : [0, 0] }); this._drawNow();
  }
  _slingLines() { const E = this._slingE, f = this._slingNow(E.ent); return { lines: f.d, points: [...(f.cc >= 0.25 ? toPoints(f) : []), ...(E.start ? [E.start] : [])], selected: this._slingSelected(f) }; }   // till fn/lampmark.js
}
export { LightString as Methods };   // kortet lägger metoderna på sin klass
