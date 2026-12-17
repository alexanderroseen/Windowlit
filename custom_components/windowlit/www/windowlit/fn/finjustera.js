// R2 (PLAN-3D fas R): finjustera det valda – samma ruta för lampor, sensorer, Zigbee, växter och nätverksenheter.
// - Steglängd 1, 10 eller 50 cm för pilknapparna och piltangenterna (gäller även möbler och föremål i Inred).
// - Pilarna går längs husets väggar: "bort från dig" är den väggriktning som ligger närmast dit kameran tittar.
// - Avståndet till närmaste vägg åt fyra håll, i cm. Fälten går att skriva i: det är så man mäter hemma.
// - Samma mått ritas i bilden medan man drar eller stegar (dolda för skärmläsare; fälten säger samma sak).
// - Ute (FLY-5): i stället husväggen och den närmaste saken/kanten, med namn (högst två mått, ägaren 2026-12-13 "rörigt").
// Metoder på kortets klass (this = kortet). Väggarna kommer ur modellen (fn/inred.js vaggYtor).
import { THREE, esc, styleEl } from "../oversikt.js";
import { wallSurfaces, axes } from "./inred.js";

const STEP = [0.01, 0.1, 0.5], MAX = 15;
const HOLD = [["forward", "↑", "Bort från dig"], ["rear", "↓", "Mot dig"], ["left", "←", "Vänster"], ["right", "→", "Höger"]];
const OPENING = /^(fonster|altandorr|dorr|ytterdorr|garageport)/;
const cm = (m) => Math.round(m * 100);
export function dependencies() {}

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

class FineTune {
  _finInit(s) {
    const st = styleEl(FIN_CSS); s.appendChild(st);
    s.addEventListener("click", (e) => {
      if (e.target.closest && e.target.closest("[data-fin-klar]")) return this._finDone();
      const b = e.target.closest && e.target.closest("[data-fin-steg]"); if (!b) return;
      this._finS = Number(b.dataset.finSteg);
      for (const x of s.querySelectorAll("[data-fin-steg]")) x.setAttribute("aria-pressed", String(Number(x.dataset.finSteg) === this._finS));
    });
    s.addEventListener("focusout", (e) => { const i = e.target; if (i.dataset && i.dataset.borjad && i.isConnected) { delete i.dataset.borjad; this._finWrite(i); } });   // påbörjat före omritningen: webbläsaren skickar då inte alltid change
    s.addEventListener("change", (e) => { if (e.target.dataset && e.target.dataset.finAvst) this._finWrite(e.target); });
    s.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset && e.target.dataset.finAvst) { e.preventDefault(); this._finWrite(e.target); } });
    for (const ev of ["click", "keyup", "pointerup"]) s.addEventListener(ev, () => { if (s.querySelector(".finav")) setTimeout(() => this._finField(), 0); });   // vyn kan ha vridits: hållen byts
  }
  _finStep() { return this._finS || 0.1; }

  // ---------- riktningar längs väggarna ----------
  _finAxisLine() {   // husets huvudriktning i planet (radianer 0–90°): den vinkel som flest väggmeter har
    const d = this._data; if (!d) return 0;
    if (this._finAx && this._finAx.d === d) return this._finAx.v;
    const n = new Map();
    for (const w of wallSurfaces(d)) { const g = ((Math.round((Math.atan2(w.n[1], w.n[0]) * 180) / Math.PI) % 90) + 90) % 90; n.set(g, (n.get(g) || 0) + Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1])); }
    const g = [...n].sort((a, b) => b[1] - a[1])[0];
    this._finAx = { d, v: g ? (g[0] * Math.PI) / 180 : 0 };
    return this._finAx.v;
  }
  _finAimDir(hold) {
    const f = this._direction("forward"), a = this._finAxisLine(), q = Math.PI / 2, v = Math.round((Math.atan2(f.z, f.x) - a) / q) * q + a;
    const c = Math.cos(v), s = Math.sin(v);
    return { forward: new THREE.Vector3(c, 0, s), rear: new THREE.Vector3(-c, 0, -s), right: new THREE.Vector3(-s, 0, c), left: new THREE.Vector3(s, 0, -c) }[hold];
  }

  // ---------- avstånd ----------
  _finPlace(type, id) {
    if (type === "fm") { const m = this._fmActive, u = m && m.draft; if (!u || !u.type || u.id !== id) return null; const q = m.furnish.measure(); return new THREE.Vector3(q.x, (q.y1 + q.y2) / 2, q.z); }
    if (type === "lamp") { const L = this._lampM && this._lampM.get(id), p = L && L.meshes[0].position; return L ? new THREE.Vector3(L.c0.x + p.x, L.c0.y + p.y, L.c0.z + p.z) : null; }
    const m = this._redMesh(type, id); return m ? m.position.clone() : null;
  }
  // Räknas på väggarnas trianglar, inte på snäppets väggytor: de kan sakna insidan när flera väggar är ett nät, och går över dörrhål.
  _finTri() {   // [{ p: [9 tal i meter], opp: fönster eller dörr }]
    const d = this._data; if (!d) return [];
    if (this._finTr && this._finTr.d === d) return this._finTr.l;
    const wall = new Set((d.groups && d.groups.wall) || []), l = [];
    for (const o of d.object || []) {
      const opening = OPENING.test(o.n); if (!wall.has(o.n) && !opening) continue;
      for (const part of o.d || []) {
        const q = part.p || [], ix = part.i || [];
        for (let i = 0; i + 2 < ix.length; i += 3) {
          const v = [0, 1, 2].flatMap((n) => [q[ix[i + n] * 3] / 100, q[ix[i + n] * 3 + 1] / 100, q[ix[i + n] * 3 + 2] / 100]);
          if (Math.max(v[1], v[4], v[7]) - Math.min(v[1], v[4], v[7]) > 0.01) l.push({ p: v, opening, y1: Math.min(v[1], v[4], v[7]), y2: Math.max(v[1], v[4], v[7]) });
        }
      }
    }
    this._finTr = { d, l };
    return l;
  }
  _finHit(x, y, z, r) {   // närmaste yta på höjden y åt hållet r -> { t, opp } eller null
    let b = null, adjacent = null;   // intill = en yta inom 2 cm, framför eller bakom
    for (const { p: q, opening, y1, y2 } of this._finTri()) {
      if (y < y1 || y > y2) continue;
      const s = [];   // triangelns skärning med höjden y: en sträcka i planet
      for (let i = 0; i < 9; i += 3) {
        const j = (i + 3) % 9, a = q[i + 1] - y, c = q[j + 1] - y; if ((a > 0) === (c > 0)) continue;
        const f = a / (a - c); s.push([q[i] + (q[j] - q[i]) * f - x, q[i + 2] + (q[j + 2] - q[i + 2]) * f - z]);
      }
      if (s.length < 2) continue;
      const a0 = s[0][0] * -r.z + s[0][1] * r.x, a1 = s[1][0] * -r.z + s[1][1] * r.x; if (Math.abs(a1 - a0) < 1e-6 || Math.min(a0, a1) > 0 || Math.max(a0, a1) < 0) continue;   // i sidled från strålen
      const f = a0 / (a0 - a1), t = (s[0][0] + (s[1][0] - s[0][0]) * f) * r.x + (s[0][1] + (s[1][1] - s[0][1]) * f) * r.z;
      if (Math.abs(t) < 0.02) { if (!adjacent || t < adjacent.t) adjacent = { t, opening }; } else if (t > 0 && t <= MAX && (!b || t < b.t)) b = { t, opening };
    }
    // tätt intill en yta: är det väggen framför oss kommer dess baksida strax (väggens tjocklek), annars ligger väggen bakom ryggen
    return adjacent && b && b.t < 0.35 ? { t: Math.max(adjacent.t, 0), opening: adjacent.opening } : b;
  }
  _finEdge(type, r) {   // möbler mäts från kanten, allt annat från mitten
    if (type !== "fm") return 0;
    const q = this._fmActive.furnish.measure(), { ax, az } = axes(q.aimDir);
    return (Math.abs(r.x * ax[0] + r.z * ax[1]) * q.b + Math.abs(r.x * az[0] + r.z * az[1]) * q.d) / 2;
  }
  _finFree(type, p, r) { const a = this._finDist(p, r); return a == null ? null : Math.max(a - this._finEdge(type, r), 0); }
  _finDist(p, r) {   // meter från p till närmaste vägg åt hållet r, null = ingen inom 15 m
    const m = this._finStraight(p, r), side = (s) => this._finStraight({ x: p.x - r.z * s, y: p.y, z: p.z + r.x * s }, r);
    if (m !== null && m < 0.3) return m;
    const a = side(0.65), c = a === null ? null : side(-0.65);   // en dörröppning (innerdörrar finns inte i modellen): väggen fortsätter på båda sidor
    return c !== null && Math.abs(a - c) < 0.05 && (m === null || Math.min(a, c) < m - 0.3) ? Math.min(a, c) : m;
  }
  _finStraight(p, r) {
    const y = Math.max(p.y, 0.3) + 0.0007, b = this._finHit(p.x, y, p.z, r); if (!b) return null;   // + lite: aldrig exakt i en triangelkant
    if (!b.opening) return b.t;
    for (const h of [0.3007, 2.2007]) { const v = this._finHit(p.x, h, p.z, r); if (v && !v.opening && v.t < b.t && b.t - v.t < 0.4) return v.t; }   // fönster och dörrar sitter inne i väggen: mät till väggens yta
    return b.t;
  }

  // ---------- rutan i panelen ----------
  _finStepHtml(done) {   // klar = med knappen Klar (Placera och Nät; möbler har Spara)
    return `<div class="finst" role="group" aria-label="Steglängd för pilarna${done ? " och Klar" : ""}">${STEP.map((v) => `<button type="button" data-fin-steg="${v}" data-key="fs${cm(v)}" aria-pressed="${v === this._finStep()}">${cm(v)} cm</button>`).join("")}${done ? `<button type="button" class="finklar" data-fin-klar data-key="fklar" aria-label="Klar med att flytta">Klar</button>` : ""}</div>`;
  }
  _finHtml(type, id, label, attr, text) {   // attr = pilarnas attribut (sortens egen klickhantering); text = förklaringen, även raden för kvitton (.sam). PNL-6: pilar, steg och Klar först i panelen
    this._multiVision(type, id); if (this._isLast(type, id)) return this._readHtml(type, id);
    const arrow = ([h, t, n]) => `<button type="button" ${attr} data-d="${h}" data-key="fp-${h}" aria-label="Flytta: ${n.toLowerCase()}">${t}</button>`, [f, b, v, o] = HOLD.map(arrow);
    return `<div class="vpil" role="group" aria-label="${esc(label)}"><span></span>${f}<span></span>${v}<span></span>${o}<span></span>${b}<span></span></div>${this._finStepHtml(id !== "test")}${text == null ? "" : `<p class="sam" aria-live="polite">${esc(text)}</p>`}${this._multiIds() ? this._multiHtml(type, id) : `${type === "ent" || type === "plantItem" ? this._chooseSnapHtml(type === "ent" ? "Fäst när jag drar" : "Fäst vid klipparens ringar") : ""}${this._chooseTurnHtml(type, id)}
      ${this._finFieldHtml(type, id)}${id === "test" ? "" : this._multiButton(type, id)}${this._origHtml(type, id)}${this._readHtml(type, id)}`}`;
  }
  _finDone() {   // samma som Klar med lamporna/växterna/…: panelen stängs och flyttläget slås av (✕ stänger bara panelen)
    const v = this._pickedNow(); this._closePanel(true); if (this._moveAll && this._move && this._move.finish) return this._move.finish(); if (!v) return;
    if (v.type === "lamp") this._lampMoveMode(false); else if (v.type === "ent") this._entMoveMode(false); else if (v.type === "zb") this._zbMoveMode(false); else if (v.type === "plantItem") this._plantMoveMode(false); else this._networkLayer.moveMode(false);
  }
  _finFieldHtml(type, id) {
    const current = this.shadowRoot.activeElement, isWritten = current && current.dataset.finAvst && (current.dataset.borjad || current.value !== current.defaultValue) && this._finSaving !== current && current.closest(".finav").dataset.id === id ? current : null;   // panelen ritas om medan man skriver i nästa fält
    const p = this._finPlace(type, id), a = p ? HOLD.map(([h]) => this._finFree(type, p, this._finAimDir(h))) : [];
    return `<fieldset class="finav" data-typ="${type}" data-id="${esc(id)}"><legend>Avstånd till väggen (cm)</legend><div>${HOLD.map(([h, t, n], i) =>
        `<label${a[i] == null ? " hidden" : ""}><span>${t} ${n}</span><input type="number" inputmode="numeric" min="0" max="${MAX * 100}" step="1" data-fin-avst="${h}" data-key="fa-${h}"${isWritten && isWritten.dataset.finAvst === h ? ` data-borjad="1" value="${esc(isWritten.value)}"` : ` value="${a[i] == null ? "" : cm(a[i])}"`}></label>`).join("")}</div>
      <p class="hj"${a.some((x) => x != null) ? " hidden" : ""}>Ingen vägg inom ${MAX} meter.</p></fieldset>`;
  }
  _finField(including) {   // med = true: alla fält, ett fält: även det   // fälten efter drag, steg, Ångra eller en vriden vy; det man skriver i just nu lämnas
    const fm = this._fmActive && this._fmActive.turnedOn && this._fmActive.panel, f = (fm && fm.querySelector("fieldset.finav")) || (this._panel && !this._panel.hidden && this._panel.querySelector("fieldset.finav")), p = f && this._finPlace(f.dataset.typ, f.dataset.id); if (!p) return;
    let someone = false;
    for (const i of f.querySelectorAll("input")) {
      const a = this._finFree(f.dataset.typ, p, this._finAimDir(i.dataset.finAvst)); if (a != null) someone = true;
      if (including !== true && including !== i && i === this.shadowRoot.activeElement) continue;
      i.closest("label").hidden = a == null; i.value = i.defaultValue = a == null ? "" : cm(a);
    }
    f.querySelector("p").hidden = someone;
  }
  _finSaid(t) { if (this._fmActive && this._fmActive.turnedOn && this._fmActive.draft) return this._fmActive.notify(t); const s = this._panel.querySelector(".sam, .natstatus"); if (s) s.textContent = t; else this._redSaid(t); }
  async _finWrite(inp) {
    const f = inp.closest(".finav"), { typ: type, id } = f.dataset, h = inp.dataset.finAvst, p = this._finPlace(type, id); if (!p) return;
    const r = this._finAimDir(h), now = this._finFree(type, p, r), v = Number(String(inp.value).replace(",", ".")) / 100; if (now == null) return;
    const against = this._finFree(type, p, r.clone().negate()), max = against == null ? MAX : now + against;
    if (inp.value === "" || !Number.isFinite(v) || v < 0 || v > max + 0.005) { inp.value = cm(now); return this._finSaid(`Skriv ett avstånd mellan 0 och ${cm(max)} cm.`); }
    if (cm(v) === cm(now)) return;
    this._finSaving = inp;
    if (type === "fm") {   // ett utkast: sparas med Spara, Avbryt lägger tillbaka
      const m = this._fmActive, u = m.draft; if (m.saving) return;
      u.x += r.x * (now - v); u.z += r.z * (now - v); m.land(true); m.showRatio(); m.draw(); this._finShow("fm", id); this._finField(true);
      return m.notify(`${cm(v)} cm till väggen. ${m.placeText()}`);
    }
    this._undoStepS = null; this._undoNote(type, id, this._undoPos(type, id));
    const x = p.x + r.x * (now - v), z = p.z + r.z * (now - v);
    if (type === "lamp") this._lampAssign(id, x, z);
    else if (type === "network") this._networkLayer.pull(id, { x, z });
    else { const m = this._redMesh(type, id); m.position.x = x; m.position.z = z; if (type === "plantItem") this._alwaysUpdate(); }
    this._finShow(type, id); this._drawNow();
    await (type === "lamp" ? this._lampSave(id) : type === "network" ? this._networkLayer.save(id) : type === "ent" ? this._entSave(id) : type === "zb" ? this._zbSave(id) : this._plantSave(id, false));
    this._finField(inp);   // en sensor kan ha fäst mot väggen: visa det verkliga måttet
  }

  // ---------- måtten i bilden ----------
  // Kontur runt det som musen står över i flyttläget (ägaren 2026-12-10), samma gula ram som annars. Lampor: glödlampans kontur.
  _moveHover(type, id) {
    const keyName = id ? type + ":" + id : null; if (keyName === (this._moveHov || null)) return; this._moveHov = keyName;
    if (id && type === "lamp") this._highlightLampItem(id);
    else { const m = id && this._redMesh(type, id); this._highlight("hover", null, m ? new THREE.Box3().setFromObject(m).expandByScalar(0.05) : null); }
    this._drawNow();
  }
  _finOutdoor(type, id, p) {   // FLY-5: ute husväggen + två närmaste saker/kanter åt alla håll [{ t, x, z, n }]
    const d = this._data, n = (x1, z1, x2, z2) => { const dx = x2 - x1, dz = z2 - z1, l = dx * dx + dz * dz, f = l ? Math.min(Math.max(((p.x - x1) * dx + (p.z - z1) * dz) / l, 0), 1) : 0, x = x1 + dx * f, z = z1 + dz * f; return { t: Math.hypot(x - p.x, z - p.z), x, z }; };
    const l = [], m = (a, nm) => l.push({ ...a.sort((a, b) => a.t - b.t)[0], n: nm }), box = (x1, z1, x2, z2, nm) => m([n(x1, z1, x2, z1), n(x2, z1, x2, z2), n(x2, z2, x1, z2), n(x1, z2, x1, z1)], nm), pt = (x, z, nm) => m([n(x, z, x, z)], nm);
    let house = null; for (const { p: q } of this._finTri()) for (const i of [0, 3, 6]) { const c = n(q[i], q[i + 2], q[(i + 3) % 9], q[(i + 5) % 9]); if (!house || c.t < house.t) house = c; }
    for (const o of this._handOthers(type, id)) if (!this._iRoom((o.x1 + o.x2) / 2, (o.z1 + o.z2) / 2)) box(o.x1, o.z1, o.x2, o.z2, this._itemsName(o.n));
    for (const u of d.patios || []) box(...u.box, u.nameLabel);
    if (d.mark && d.mark.plot) box(...d.mark.plot, "tomtgränsen");
    for (const t of d.tree || []) pt(t.x, t.z, t.nameLabel);
    for (let [v, { position: q }] of this._plantMesh || []) if (v !== id) pt(q.x, q.z, [(v = this._plantData[v]).type, v.nameLabel].join(" ").trim());
    const out = house ? [{ ...house, n: "husväggen" }] : [];
    for (const c of l.sort((a, b) => a.t - b.t)) if (c.t <= MAX && c.n && out.length < 2 && !out.some((u) => u.n === c.n)) out.push(c);
    return out;
  }
  _finShow(type, id, remaining = 2500) {   // under drag och en stund efter
    const p = this._finPlace(type, id); if (!p || !this._cam) return;
    let el = this._finEl;
    if (!el || !el.isConnected) {
      el = this._finEl = document.createElement("div"); el.className = "finl"; el.setAttribute("aria-hidden", "true");
      el.innerHTML = `<svg>${HOLD.map(() => '<line class="u"/><line class="o"/>').join("")}<path class="u" fill="none"/><path class="g" fill="none"/></svg>${HOLD.map(() => "<span></span>").join("")}`;
      this._canvas.after(el);   // direkt över bilden, under panelen och knapparna
    }
    const b = this._canvas.clientWidth, h = this._canvas.clientHeight, lin = el.querySelectorAll("line"), txt = el.querySelectorAll("span");
    this._cam.updateMatrixWorld();
    const sk = (q) => { const v = q.clone().project(this._cam); return v.z > 1 ? null : [((v.x + 1) / 2) * b, ((1 - v.y) / 2) * h]; }, A = sk(p);
    const alla = [], rad = (...x) => alla.push(x), draw = (i, a, q, n, always) => {
      const B = q && a > 0.02 && A ? sk(q) : null;
      for (const l of [lin[i * 2], lin[i * 2 + 1]]) { l.style.display = B ? "" : "none"; if (B) ["x1", "y1", "x2", "y2"].forEach((k, j) => l.setAttribute(k, [...A, ...B][j])); }
      const lang = B && (always || Math.hypot(B[0] - A[0], B[1] - A[1]) >= 90);   // korta streck: siffrorna skulle ligga på varandra (fälten i panelen visar alla)
      txt[i].hidden = !lang;
      if (lang) { txt[i].textContent = `${cm(a)} cm${n ? " till " + n.toLowerCase() : ""}`; txt[i].p = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; }
    };
    const outdoor = !this._iRoom(p.x, p.z) && this._finOutdoor(type, id, p);
    if (outdoor) for (let i = 0; i < 4; i++) { const u = outdoor[i], r = u && new THREE.Vector3(u.x - p.x, 0, u.z - p.z).normalize(); rad(i, u && u.t - this._finEdge(type, r), u && new THREE.Vector3(u.x, p.y, u.z), u && u.n, 1); }
    else HOLD.forEach(([hold], i) => {
      const r = this._finAimDir(hold), wall = this._finDist(p, r), thing = this._handThing(type, id, p, r), approach = thing && (wall == null || thing.t < wall - 0.02) ? thing : null, a = approach ? approach.t : wall;
      rad(i, a - this._finEdge(type, r), a != null && p.clone().addScaledVector(r, a), approach && this._itemsName(approach.n));
    });
    // FX-b: under drag bara det närmaste måttet, resten efter släpp
    const drags = !!(this._plantDrag || this._handDrag || this._fmActive?.furnish?.drag), min = drags ? alla.filter((x) => x[2] && x[1] > 0.02).sort((a, b) => a[1] - b[1])[0] : null;
    for (const x of alla) draw(x[0], x[1], drags && x !== min ? null : x[2], x[3], x[4]);
    // FLY-6 + FX-b: siffrorna hålls inom bilden, minst 60 px från saken och inte på varandra
    const laid = [], near = (x, y, w, t) => A && Math.hypot(Math.max(Math.abs(x - A[0]) - w, 0), Math.max(Math.abs(y - A[1]) - t / 2, 0)) < 60; for (const s of txt) if (!s.hidden) {
      const w = s.offsetWidth / 2 + 2, t = s.offsetHeight + 2, iX = (v) => Math.min(Math.max(v, w), b - w), iY = (v) => Math.min(Math.max(v, t / 2), h - t / 2);
      let x = iX(s.p[0]), y = iY(s.p[1]);
      if (near(x, y, w, t)) {   // ut längs måttets riktning tills etiketten går fri; går det inte (bildkanten) provas andra håll
        const a0 = Math.atan2(s.p[1] - A[1], s.p[0] - A[0] || 0.001);
        for (const da of [0, 0.8, -0.8, 1.6, -1.6, Math.PI]) {
          const c = Math.cos(a0 + da), sn = Math.sin(a0 + da), l = 61 + Math.abs(c) * w + Math.abs(sn) * t / 2;
          x = iX(A[0] + c * l); y = iY(A[1] + sn * l); if (!near(x, y, w, t)) break;
        }
      }
      for (let k = 0; k < 4; k++) for (const [X, Y, W] of laid) if (Math.abs(X - x) < W + w && Math.abs(Y - y) < t) {
        const down = Y + t, up = Y - t, first = A && Y < A[1] ? [up, down] : [down, up];
        y = first.find((v) => v >= t / 2 && v <= h - t / 2 && !near(x, v, w, t)) ?? iY(first[0]);
      }
      laid.push([x, y, w]); s.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
    }
    const track = (this._finLin || []).map(([x1, z1, x2, z2]) => [sk(new THREE.Vector3(x1, p.y, z1)), sk(new THREE.Vector3(x2, p.y, z2))]).filter(([m, n]) => m && n).map(([m, n]) => `M${m.join(" ")}L${n.join(" ")}`).join("");
    for (const x of el.querySelectorAll("path")) x.setAttribute("d", track);   // hjälplinjer när möbeln står i linje med en granne
    el.hidden = false; this._finField();
    clearTimeout(this._finT); this._finT = setTimeout(() => { if (this._finEl) this._finEl.hidden = true; }, remaining);
  }
}
export { FineTune as Methods };   // kortet lägger metoderna på sin klass
