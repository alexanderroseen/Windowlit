// R4b (PLAN-3D fas R): välj flera i Placera och Nät och flytta, vrid, lås eller dölj dem tillsammans.
// - Skift eller Ctrl + tryck lägger till och tar bort. Skift + dra i tomrum ritar en ruta. Knappen "Välj flera" ger samma sak med finger
//   och tangentbord: då lägger varje tryck till. Esc släpper gruppen först, sedan det valda.
// - Alla i gruppen är av samma sort (det läge som är öppet). Låsta saker och symboler som följer ett föremål kan inte vara med.
// - En gruppändring är ett ångersteg. Skrivningarna går en i taget genom _flerKo, via _redSatt (fn/redigera.js).
// Metoder på kortets klass (this = kortet).
import { esc, styleEl } from "../oversikt.js";
import { alternating } from "./redigera.js";
import { listCard } from "./sprak.js";   // HX-3d4: "A, B och N till" på HA-språket

const SORT = { lamp: "lamps", ent: "symboler", zb: "Zigbee-enheter", plantItem: "växter", network: "nätverksenheter" };
const CSS = `.flr{position:absolute;inset:0;overflow:hidden;pointer-events:none}.flr[hidden]{display:none}
  .flr i{position:absolute;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;box-sizing:border-box;border:3px solid var(--sg-aktiv);border-radius:50%;box-shadow:0 0 0 2px #111,inset 0 0 0 2px #111}
  .flr i::after{content:"✓";position:absolute;right:-8px;top:-8px;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;background:var(--sg-aktiv);color:var(--sg-aktiv-text);border:1.5px solid #111;font:700 13px/1 system-ui,sans-serif}
  .flr b{position:absolute;border:2px dashed #fff;outline:2px solid #111;background:rgba(255,210,122,.15)}`;
export function dependencies() {}

class Several {
  _multiIds() {
    const f = this._multi, v = f && this._pickedNow();
    if (f) for (const i of f.ids) if (this._isLast(f.type, i) || this._isHidden(f.type, i) || !this._finPlace(f.type, i)) f.ids.delete(i);   // låst, dold eller borta sedan den valdes
    return f && v && f.type === v.type && f.ids.has(v.id) && f.ids.size > 1 ? [...f.ids] : null;   // gruppen, eller null när bara en är vald
  }
  _multiName(type, id) {
    const d = type === "zb" ? (this._zbData || {})[id] : type === "plantItem" ? (this._plantData || {})[id] : type === "network" ? ((this._networkLayer.network || {}).noder || []).find((n) => n.id === id) : null;
    return type === "lamp" || type === "ent" ? this._name(id) || id : (d && d.nameLabel) || id;
  }
  _multiCan(type, id) {   // "" = kan vara med, annars varför inte
    if (id === "test") return "Provnoden flyttas för sig.";
    if (this._isLast(type, id)) return `${this._multiName(type, id)} är låst och kan inte vara med.`;
    const m = type === "ent" && this._redMesh("ent", id); if (m && m.userData.place === "linked") return `${this._multiName(type, id)} följer ett föremål och kan inte vara med.`;
    return "";
  }
  _multiShow(type, id) { if (type === "lamp") this._showLamp(id); else if (type === "ent") this._showEnt(id); else if (type === "zb") this._showZb(id); else if (type === "plantItem") this._showPlant(id); else this._networkLayer.show(id); }
  _multiRelease(said) { this._multiDone(); this._multi = null; const v = this._pickedNow(); if (v) this._multiShow(v.type, v.id); if (said) this._finSaid(said); this._drawNow(); }

  // ---------- välja ----------
  _multiVision(type, id) {   // panelen ritas för id: håll gruppen i fas med det valda
    if (this._multi && (this._multi.type !== type || (!this._multi.ids.has(id) && !this._multiOn))) { this._multiDone(); this._multi = null; }
    if (this._multiOn && !this._multiCan(type, id)) { const f = (this._multi ||= { type, ids: new Set() }); if (!f.ids.has(id)) { this._multiDone(); f.ids.add(id); } }
  }
  _multiPress(e, type, id) {   // tryck på en symbol: svarar om trycket bara ändrade gruppen
    const v = this._pickedNow(), add = e.shiftKey || e.ctrlKey || e.metaKey;
    if (v && v.type !== type && (add || this._multiOn) && this._multiIds()) { this._message(`En grupp kan bara ha en sort – gruppen med ${SORT[v.type]} släpps och ${this._multiName(type, id)} väljs.`); setTimeout(() => this._message(""), 4000); }   // NAV-N4d: Allt
    if (!v || v.type !== type || !(add || this._multiOn)) return false;
    if (v.id === id && !this._multiIds()) return false;
    const including = this._multi && this._multi.ids.has(id), no = !including && (this._multiCan(type, id) || this._multiCan(type, v.id)); if (no) { this._finSaid(no); return true; }
    if (!add) return false;   // "Välj flera": tas om hand när fingret släpps (dra ska flytta gruppen)
    this._multiToggle(type, id); return true;
  }
  _multiToggle(type, id) {
    const v = this._pickedNow(); this._multiDone();
    const f = (this._multi ||= { type, ids: new Set([v.id]) }); if (f.ids.has(id) && f.ids.size === 1) return this._multiShow(type, id);
    if (f.ids.has(id)) f.ids.delete(id); else f.ids.add(id);
    const remaining = f.ids.has(v.id) ? v.id : [...f.ids][0], turnedOn = this._multiOn; if (f.ids.size < 2 && !turnedOn) this._multi = null;
    if (remaining) this._multiShow(type, remaining); else this._closePanel(false);
    this._finSaid(f.ids.size > 1 ? `${f.ids.size} ${SORT[type]} valda.` : "En vald."); this._drawNow();
  }
  _multiInit(s) {
    s.addEventListener("change", (e) => {
      const i = e.target.dataset && e.target.dataset.flerId, v = i && this._pickedNow(); if (!v) return; e.stopPropagation();
      const rollSofa = () => this._panel.querySelector(".fllista div"), y = rollSofa().scrollTop, py = this._panel.scrollTop; this._multiToggle(v.type, i);
      const k = [...this._panel.querySelectorAll("[data-fler-id]")].find((x) => x.dataset.flerId === i); if (k) { rollSofa().scrollTop = y; this._panel.scrollTop = py; k.focus({ preventScroll: true }); }
    }, { capture: true });
    s.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("[data-fler]"); if (!b) return;
      e.stopPropagation(); const a = b.dataset.fler, v = this._pickedNow(); if (!v) return;
      if (a === "turnedOn") { this._multiOn = !this._multiOn; if (this._multiOn) this._multiShow(v.type, v.id); else if (!this._multiIds()) this._multiRelease(); else this._multiShow(v.type, v.id); this._finSaid(this._multiOn ? "Tryck på fler i bilden för att lägga till dem." : "Nu väljer ett tryck bara en."); }
      else if (a === "of") { this._multiOn = false; this._multiRelease("Bara en är vald."); }
      else if (a === "read") this._multiRead(); else if (a === "hide") this._multiHide();
      const k = this._panel.querySelector(`[data-fler="${a}"]`) || this._panel.querySelector('[data-fler="turnedOn"]'); if (k) k.focus({ preventScroll: true });
    }, { capture: true });
  }
  _multiAll(type) {   // [id] på det som syns i läget
    if (type === "lamp") return [...this._lampM.keys()].filter((i) => !this._isHidden("lamp", i));
    const M = type === "network" ? this._networkLayer.mesh : type === "zb" ? this._zbMesh : type === "ent" ? this._entMesh : this._plantMesh; return [...(M || new Map())].filter(([i, m]) => i !== "test" && m.visible !== false).map(([i]) => i);
  }
  _multiCell(e) {   // Skift + dra i tomrum: svarar om rutan började
    const N = this._networkLayer, type = this._lampMove ? "lamp" : this._entMove ? "ent" : this._zbMove ? "zb" : this._plantMove ? "plantItem" : N && N.move ? "network" : null;
    if (!type || !e.shiftKey || e.pointerType !== "mouse" || e.button || this._multiOf) return false;
    const c = this._canvas, r = c.getBoundingClientRect(), x0 = e.clientX - r.left, y0 = e.clientY - r.top, ac = new AbortController(), o = { signal: ac.signal, capture: true }, b = document.createElement("b");
    let l = null; this._multiEl().append(b); this._multiE.hidden = false; try { c.setPointerCapture(e.pointerId); } catch (x) {}
    const end = this._multiOf = () => { ac.abort(); b.remove(); this._multiOf = null; this._multiSync(); };
    c.addEventListener("pointermove", (ev) => {
      ev.stopImmediatePropagation(); const x = ev.clientX - r.left, y = ev.clientY - r.top; l = [Math.min(x, x0), Math.min(y, y0), Math.max(x, x0), Math.max(y, y0)];
      b.style.cssText = `left:${l[0]}px;top:${l[1]}px;width:${l[2] - l[0]}px;height:${l[3] - l[1]}px`;
    }, o);
    c.addEventListener("pointerup", (ev) => {
      ev.stopImmediatePropagation(); end(); if (!l || l[2] - l[0] + l[3] - l[1] < 8) return;
      const freshOnes = this._multiAll(type).filter((i) => { const p = this._finPlace(type, i), q = p && this._handDisplay(p); return q && q[0] >= l[0] && q[0] <= l[2] && q[1] >= l[1] && q[1] <= l[3]; }), including = freshOnes.filter((i) => !this._multiCan(type, i));
      const v = this._pickedNow(), ids = new Set([...(this._multiIds() || (v && v.type === type && !this._multiCan(type, v.id) ? [v.id] : [])), ...including]); if (!ids.size) return this._redSaid("Inget att välja i rutan.");
      this._multiDone(); this._multi = { type, ids }; this._multiShow(type, v && ids.has(v.id) ? v.id : [...ids][0]);
      const outdoor = freshOnes.length - including.length; this._finSaid(`${ids.size} ${SORT[type]} valda.${outdoor ? ` ${outdoor} är låsta eller följer ett föremål.` : ""}`); this._drawNow();
    }, o);
    for (const n of ["pointercancel", "lostpointercapture"]) c.addEventListener(n, end, o);
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); end(); } }, o);
    return true;
  }

  // ---------- ringarna i bilden ----------
  _multiEl() {
    if (this._multiE && this._multiE.isConnected) return this._multiE;
    const el = this._multiE = document.createElement("div"), st = styleEl(CSS); el.className = "flr"; el.setAttribute("aria-hidden", "true"); el.append(st); this._canvas.after(el); return el;
  }
  _multiSync() {   // efter varje bild
    if ((this._multiOn || this._multi) && !this._pickedNow()) { this._multiDone(); this._multiOn = false; this._multi = null; }   // inget valt längre: gruppen är släppt
    const ids = this._multiIds(); if (!ids) { if (this._multiE) { this._multiE.hidden = !this._multiOf; for (const i of this._multiE.querySelectorAll("i")) i.remove(); } return; }
    const el = this._multiEl(), R = [...el.querySelectorAll("i")]; el.hidden = false;
    while (R.length < ids.length) { const i = document.createElement("i"); el.append(i); R.push(i); } while (R.length > ids.length) R.pop().remove();
    ids.forEach((id, n) => { const p = this._finPlace(this._multi.type, id), q = p && this._handDisplay(p); R[n].style.display = q ? "" : "none"; if (q) R[n].style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`; });
  }

  // ---------- flytta och vrida ----------
  _multiBefore() { const ids = this._multiIds(); return ids && { type: this._multi.type, m: new Map(ids.map((i) => [i, this._undoPos(this._multi.type, i)]).filter(([, p]) => p)) }; }
  _multiAdd(type, id, x, z) {   // bara i bilden
    if (type === "lamp") return this._lampAssign(id, x, z); if (type === "network") return this._networkLayer.pull(id, { x, z });
    const m = this._redMesh(type, id); if (m) { m.position.x = x; m.position.z = z; }
  }
  _multiPull(d) {   // den man håller i har flyttats: de andra lika långt
    const a = d.multi.m.get(d.id), p = this._finPlace(d.type, d.id); if (!a || !p) return;
    for (const [i, f] of d.multi.m) if (i !== d.id) this._multiAdd(d.type, i, f.x + p.x - a.x, f.z + p.z - a.z);
  }
  _multiReturnTo(g) { for (const [i, f] of g.m) { this._multiAdd(g.type, i, f.x, f.z); if (g.type === "network") this._redMesh("network", i).userData.type = f.type; } if (g.type === "plantItem") this._alwaysUpdate(); if (this._multiSkr) this._multiWrite(g.type, [...g.m.keys()]); }   // en sparning pågick: den kan ha fått med det avbrutna läget
  _multiStep(direction) {
    if (this._multiSets) return this._finSaid("Vänta, sparar …");
    const g = (this._multiG ||= this._multiBefore()); if (!g) return;
    const r = this._finAimDir(direction), s = this._finStep();
    for (const i of g.m.keys()) { const p = this._finPlace(g.type, i); if (p) this._multiAdd(g.type, i, p.x + r.x * s, p.z + r.z * s); }
    if (g.type === "plantItem") this._alwaysUpdate(); this._drawNow();
    this._saverLater("multi", "multi", () => { this._multiG = null; this._multiSave(g, "Flyttade"); });
  }
  _multiDone() { this._saverForget([], ["multi"]); }   // väntande gruppsteg sparas nu
  _multiEnqueue(run) { return (this._multiKo = (this._multiKo || Promise.resolve()).then(run, run)); }
  _multiNote(g, e, text) { this._undoNote(g.type, "multi", alternating(text, () => this._multiAssign(g, `Ångrat: ${text.charAt(0).toLowerCase()}${text.slice(1)}.`), () => this._multiAssign(e, `${text}.`))); }
  _multiSave(g, performed) {   // bilden stämmer redan: g = lägena före. Bara lagringen skrivs, så man kan flytta vidare under tiden
    const e = { type: g.type, m: new Map([...g.m.keys()].map((i) => [i, { ...this._undoPos(g.type, i), std: false }])) }, text = `${performed} ${g.m.size} ${SORT[g.type]}`;
    this._multiNote(g, e, text); for (const i of g.m.keys()) this._redTouched.add(`${g.type}|${i}`);
    return this._multiWrite(g.type, [...g.m.keys()], `${text}. Sparat.`);
  }
  _multiWrite(type, ids, said) {   // det som syns nu till lagringen
    this._multiSkr = (this._multiSkr || 0) + 1;
    return this._multiEnqueue(async () => {
      const focus = this._redFocus(); let error = 0;
      for (const i of ids) {
        const m = this._redMesh(type, i); let ok = false;
        try { ok = type === "lamp" ? await this._lampSave(i) : type === "zb" ? await this._zbSave(i) : type === "plantItem" ? await this._plantSave(i, false) : type === "network" ? await this._networkLayer.save(i) : m && m.userData.p ? await this._entSaveMode(i) : await this._entSave(i, false); } catch (e) {}
        if (!ok) error++;
      }
      this._multiSkr--; focus(); if (said || error) this._finSaid(error ? `${error} av ${ids.length} gick inte att spara. Försök igen.` : said); return !error;
    });
  }
  _multiAssign(g, said) { return this._multiEnqueue(() => this._multiStand(g, said)); }
  async _multiStand(g, said) {   // Ångra, Gör om och vridning: ställ sakerna och spara dem. Steg och drag väntar (_flerStaller)
    this._multiSets = true; const focus = this._redFocus(); let error = 0, gone = 0;
    for (const [i, p] of g.m) {
      const m = this._redMesh(g.type, i); if (!this._finPlace(g.type, i) || (g.type === "ent" && m.userData.place === "linked")) { gone++; continue; }   // finns inte kvar eller följer ett föremål nu
      try { if (!(await this._redAssign(g.type, i, p))) error++; } catch (e) { error++; }
    }
    this._multiSets = false; focus();
    this._finSaid(error ? `${error} av ${g.m.size} gick inte att spara. Försök igen.` : `${said}${gone ? ` ${gone} hoppades över (borta eller knutna till ett föremål).` : ""}`); this._drawNow(); return !error;
  }
  _multiTurn(degrees) {   // runt gruppens mitt; det som har en egen riktning vrids med. Läget läses i kön: flera tryck i rad läggs ihop
    this._multiDone();
    return this._multiEnqueue(() => {
      const g = this._multiBefore(); if (!g) return false;
      const L = [...g.m.values()], cx = L.reduce((a, p) => a + p.x, 0) / L.length, cz = L.reduce((a, p) => a + p.z, 0) / L.length, v = ((g.type === "ent" ? degrees : -degrees) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v), turn = (r) => ((((r || 0) + degrees) % 360) + 360) % 360;
      const e = { type: g.type, m: new Map([...g.m].map(([i, p]) => {
        const n = { ...p, std: false, x: cx + (p.x - cx) * c - (p.z - cz) * s, z: cz + (p.x - cx) * s + (p.z - cz) * c }; if (g.type === "network") n.type = "saved";
        if (g.type === "ent" && p.p && Number.isFinite(p.p.aimDir)) n.p = { ...p.p, aimDir: turn(p.p.aimDir) };
        if (g.type !== "ent" && g.type !== "lamp" && this._turnable(g.type, i)) n.aimDir = turn(p.aimDir || 0);
        if (g.type === "lamp" && p.form && this._chooseIsTurned("lamp", i)) { n.form = { ...p.form, aimDir: turn(p.form.aimDir) }; if (!n.form.aimDir) delete n.form.aimDir; }
        return [i, n];
      })) }, text = `Vred ${g.m.size} ${SORT[g.type]}`;
      this._multiNote(g, e, text); return this._multiStand(e, `${text}. Sparat.`);
    });
  }

  // ---------- lås och dölj alla ----------
  async _multiRead() {
    const ids = this._multiIds(), type = ids && this._multi.type; if (!ids) return; this._multiDone();
    const L = ids.map((i) => [i, this._multiName(type, i)]), text = `Låste ${ids.length} ${SORT[type]}`, assign = (turnedOn) => this._readSeveral(type, L, turnedOn);
    if (!(await assign(true))) return this._finSaid("Kunde inte spara. Försök igen.");
    this._multiOn = false; this._multi = null; this._readDraw(); this._finSaid(`${text}.`); this._undoNote(type, "multi", alternating(text, () => assign(false), () => assign(true)));
  }
  async _multiHide() {
    const alla = this._multiIds(), type = alla && this._multi.type; if (!alla || type === "network") return; this._multiDone(); await this._multiKo;
    const ids = alla.filter((i) => (type === "plantItem" ? !this._plantLinked(i) : type === "zb" ? !(this._zbData[i] || {}).coord : type === "lamp" ? !this._lampM.get(i).spot && !this._lampM.get(i).follow : true)), N = ids.map((i) => this._multiName(type, i)); if (!ids.length) return this._finSaid("De här går inte att ta bort härifrån.");
    const P = this._plantPos || {}, before = ids.map((i) => (Object.prototype.hasOwnProperty.call(P, i) ? P[i] : undefined)), text = `${type === "plantItem" ? "Tog bort" : "Dolde"} ${ids.length} ${SORT[type]}`;
    const run = async (away) => { let ok = true; for (let n = 0; n < ids.length; n++) { try { if (type !== "plantItem") ok = (await this._hiddenAssign(type, ids[n], away, N[n], true)) && ok; else if (away) ok = (await this._plantAway(ids[n], N[n], true)) && ok; else await this._plantAssignPos(ids[n], before[n]); } catch (e) { ok = false; } } this._redSaid(ok ? (away ? `${text}. Visa dem igen under "Dolda i 3D".` : `${ids.length} ${SORT[type]} syns igen.`) : "Alla gick inte att spara. Försök igen."); return ok; };
    this._multiOn = false; this._multi = null; this._closePanel(true);
    this._undoNote(type, "multi", alternating(text, () => run(false), () => run(true))); return run(true);
  }

  // ---------- panelen ----------
  _multiButton(type, id) {   // med "Välj flera" på: även en lista att kryssa i (tangentbord och skärmläsare)
    let h = `<div class="finst"><button type="button" data-fler="turnedOn" data-key="flpa" aria-pressed="${!!this._multiOn}">Välj flera</button></div>`; if (!this._multiOn) return h;
    const ids = this._multi ? this._multi.ids : new Set([id]), L = this._multiAll(type).map((i) => [i, this._multiName(type, i), this._multiCan(type, i)]).sort((a, b) => a[1].localeCompare(b[1], "sv"));
    h += `<fieldset class="fllista"><legend>Tryck i bilden eller kryssa här</legend><div>${L.map(([i, n, no]) => `<label><input type="checkbox" data-fler-id="${esc(i)}" data-key="fl-${esc(i)}"${ids.has(i) ? " checked" : ""}${no ? " disabled" : ""}> ${esc(n)}${no ? " (låst eller knuten)" : ""}</label>`).join("")}</div></fieldset>`; return h;
  }
  _multiHtml(type, id) {   // i stället för fälten när flera är valda (pilarna ovanför flyttar alla)
    const ids = this._multiIds(), N = ids.map((i) => this._multiName(type, i)), hide = type === "network" || !this.isAdmin() ? "" : `<button type="button" data-fler="hide" data-key="fldo">${type === "plantItem" ? "Ta bort" : "Dölj"} alla ${ids.length}</button>`;
    return `<p class="flt"><strong>${ids.length} ${SORT[type]} valda.</strong> Pilarna, Vrid och drag i bilden gäller alla: ${esc(listCard(this._hass, N, 6))}.</p>
      <div class="finst" role="group" aria-label="Alla valda"><button type="button" data-valj="90" data-key="vr90" aria-keyshortcuts="R">Vrid 90°</button>${this.isAdmin() ? `<button type="button" data-fler="read" data-key="flla">Lås alla ${ids.length}</button>` : ""}${hide}<button type="button" data-fler="of" data-key="flav">Släpp gruppen</button></div>${this._multiButton(type, id)}`;
  }
}
export { Several as Methods };   // kortet lägger metoderna på sin klass
