





import { alternating } from "./edit.js";
let esc, CSS_escape, plantModule;
export function dependencies(d) { ({ esc, CSS_escape, plantModule } = d); }

export const HIDDEN_ONES_KEY = "sg_dolda";
export const KIND = { lamp: "Lampa", ent: "Symbol", zb: "Zigbee-enhet", plantItem: "Växt" };
const ID_RE = /^(lamp|ent|zb):[\w.:-]{1,190}$/;


export function validHidden(id, x) {
  if (!ID_RE.test(id)) return "okänt slag eller felaktigt id";
  if (!x || typeof x !== "object" || Array.isArray(x)) return "posten är inte ett objekt";
  if (x.nameLabel !== undefined && (typeof x.nameLabel !== "string" || x.nameLabel.length > 80)) return "namnet är inte en text (högst 80 tecken)";
  return true;
}

const clear = (v) => { const out = {}; if (v && typeof v === "object" && !Array.isArray(v)) for (const [n, x] of Object.entries(v)) if (validHidden(n, x) === true) out[n] = x; return out; };

class HiddenOnes {
  _isHidden(kind, id) { return !!(this._hiddenOnes && this._hiddenOnes[kind + ":" + id]); }

  async _hiddenOnesStart() {
    if (this._hiddenOnesOf !== undefined) return;
    this._hiddenOnesOf = null;
    try { this._hiddenOnes = clear(await this._readOut(HIDDEN_ONES_KEY)); } catch (e) { this._hiddenOnes = {}; }
    this._hiddenOnesApply(Object.keys(this._hiddenOnes));
    try {
      const k = await this._source();
      if (!this.isConnected || this._hiddenOnesOf !== null) return;
      if (k.follow) this._hiddenOnesOf = k.follow(HIDDEN_ONES_KEY, (v) => {
        if (this._hiddenOnesWrites) return;
        const fresh = clear(v), before = this._hiddenOnes || {};
        const edited = [...new Set([...Object.keys(before), ...Object.keys(fresh)])].filter((n) => !before[n] !== !fresh[n]);
        this._hiddenOnes = fresh;
        if (edited.length) this._hiddenOnesApply(edited);
      });
    } catch (e) {   }
  }

  _lampVisibleOnesCount() { let n = 0; for (const e of this._lampM ? this._lampM.keys() : []) if (!this._isHidden("lamp", e)) n++; return n; }


  _lampParts(L) { return [...this._lampCustom(L), L.mark, L.outline, ...(L.sheen || []), L.outdoor && L.outdoor.pole].filter(Boolean); }


  _hiddenOnesBefore() {
    const now = Date.now();
    if (now - (this._hiddenOnesListT || 0) > 700) { this._hiddenOnesListT = now; this._hiddenOnesListDraw(); }
    const D = this._hiddenOnes;
    if (!D || !this._lampM) return;
    for (const n in D) {
      if (n.charCodeAt(0) !== 108 || !n.startsWith("lamp:")) continue;
      const L = this._lampM.get(n.slice(5));
      if (L) for (const o of this._lampParts(L)) o.visible = false;
    }
  }


  _hiddenOnesApply(keys) {
    this._hiddenOnesKo = (this._hiddenOnesKo || Promise.resolve()).then(() => this._hiddenOnesApply0(keys)).catch((e) => console.error("sg-hus-3d: dolda", e));
    return this._hiddenOnesKo;
  }

  async _hiddenOnesApply0(keys) {
    if (!this._scen) return;
    const kind = new Set(keys.map((n) => n.split(":")[0]));
    if (kind.has("lamp") && this._lampM) {
      let groundIsVisible = !!this._lampMove || (this._entOnCat && this._entOnCat("lamps"));
      for (const [e2, L2] of this._lampM) if (L2.mark && !this._isHidden("lamp", e2)) { groundIsVisible = L2.mark.visible; break; }
      for (const n of keys) {
        if (!n.startsWith("lamp:")) continue;
        const id = n.slice(5), L = this._lampM.get(id);
        if (!L) continue;
        if (this._isHidden("lamp", id)) { if (this._lampSelected === id) this._closePanel(false); continue; }
        for (const o of this._lampCustom(L)) o.visible = true;
        if (L.mark) L.mark.visible = groundIsVisible;
        if (L.outline) L.outline.visible = groundIsVisible;
      }
      this._entList = null;
      if (this._entListDraw && this._entChoice) this._entListDraw(true);
      this._apply(); if (this._poleVision) this._poleVision();
    }
    if (kind.has("ent")) {
      if (this._entSelected && this._isHidden("ent", this._entSelected)) this._closePanel(false);
      if (this._entBuilt && this._entChoice && [...this._entChoice].some((k) => k !== "lamps")) { this._entBuilt = false; await this._entBuild(); await this._entShow(null); }
    }
    if (kind.has("zb")) {
      if (this._zbSelected && this._isHidden("zb", this._zbSelected)) this._closePanel(false);
      if (this._zbOn) await this._zigbee(true, true);
    }
    this._hiddenOnesListDraw();
    this._drawNow();
  }


  _hideButton(kind, id, nameLabel) {
    if (!this.isAdmin() || this._isLast(kind, id) || this._multiIds()) return "";
    const what = { lamp: "Lampan styrs fortfarande med sitt rum.", ent: "Enheten finns kvar i Home Assistant.", zb: "Enheten finns kvar i Home Assistant." }[kind];
    return `<button type="button" class="alla" data-act="hide" data-slag="${kind}" data-id="${esc(id)}" data-namn="${esc(nameLabel)}" data-key="hide" aria-describedby="doljtxt">Dölj i 3D</button>
      <p class="sam" id="doljtxt">Dölj tar bara bort den ur bilden. ${what} Visa den igen under "Dolda i 3D" nedanför kartan.</p>`;
  }


  async _hiddenAssign(kind, id, hidden, nameLabel, withoutUndo) {
    const sr = this.shadowRoot.querySelector(".nav-sr");
    if (!this.isAdmin()) { this._message("Bara en administratör kan dölja i 3D."); setTimeout(() => this._message(""), 3000); return false; }
    const n = kind + ":" + id;
    this._hiddenOnesWrites = (this._hiddenOnesWrites || 0) + 1;
    try {
      this._hiddenOnes = await this._others(HIDDEN_ONES_KEY, (v) => { if (hidden) v[n] = { nameLabel: String(nameLabel || id).slice(0, 80), t: Date.now() }; else delete v[n]; }, clear);
    } catch (e) {
      this._hiddenOnesWrites--;
      this._message("Kunde inte spara. Försök igen."); setTimeout(() => this._message(""), 3000);
      return false;
    }
    setTimeout(() => { this._hiddenOnesWrites--; }, 1500);
    await this._hiddenOnesApply([n]);
    const txt = hidden ? `${nameLabel} är dold i 3D. Visa den igen under "Dolda i 3D".` : `${nameLabel} syns i 3D igen.`;
    this._message(txt); setTimeout(() => this._message(""), 3500);
    if (sr) sr.textContent = txt;
    if (!withoutUndo) this._undoNote(kind, id, alternating(hidden ? `Dolde ${nameLabel}` : `Visade ${nameLabel} igen`, () => this._hiddenAssign(kind, id, !hidden, nameLabel, true), () => this._hiddenAssign(kind, id, hidden, nameLabel, true)));
    return true;
  }

  _hiddenClick(b) { if (!this._readStop(b.dataset.slag, b.dataset.id)) this._hiddenAssign(b.dataset.slag, b.dataset.id, true, b.dataset.namn || b.dataset.id); }


  _plantLinked(id) { const d = this._data || {}; return !!((d.always && d.always[id]) || (d.tree || []).some((t) => t.plantItem === id)); }

  _plantAwayButton(id, nameLabel) {
    if (!this.isAdmin() || this._isLast("plantItem", id) || this._multiIds()) return "";
    if (this._plantLinked(id)) return `<p class="sam">Trädet hör till husmodellen och kan flyttas men inte tas bort härifrån.</p>`;
    return `<button type="button" class="alla" data-act="vbort" data-id="${esc(id)}" data-namn="${esc(nameLabel)}" data-key="vbort">Ta bort från kartan</button>`;
  }

  _plantWritePos(id, p) {
    const run = async () => { this._D = this._D || await import(plantModule); return this._D.savePos(this._hass, id, p); };
    const r = (this._plantKo || Promise.resolve()).then(run); this._plantKo = r.catch(() => {}); return r;
  }

  async _plantAssignPos(id, p) {
    this._plantPos = await this._plantWritePos(id, p);
    if (this._plantOn && this._plantFil && this._scen) this._buildPlants(this._plantFil, this._plantPos);
    this._alwaysUpdate(); this._label(); this._drawNow();
    this._hiddenOnesListDraw();
  }

  async _plantAway(id, nameLabel, withoutUndo) {
    if (!this.isAdmin() || this._plantLinked(id) || (!withoutUndo && this._readStop("plantItem", id))) return false;
    const pos = this._plantPos || {}, before = Object.prototype.hasOwnProperty.call(pos, id) ? pos[id] : undefined;
    try { await this._plantAssignPos(id, null); }
    catch (e) { this._message("Kunde inte spara. Försök igen."); setTimeout(() => this._message(""), 3000); return false; }
    if (this._plantSelected === id) this._closePanel(false);
    const txt = `${nameLabel} är borttagen från kartan. Sätt tillbaka den under "Dolda i 3D".`;
    this._message(txt); setTimeout(() => this._message(""), 3500);
    const sr = this.shadowRoot.querySelector(".nav-sr"); if (sr) sr.textContent = txt;
    if (!withoutUndo) this._undoNote("plantItem", id, alternating(`Tog bort ${nameLabel} från kartan`, async () => {
      try { await this._plantAssignPos(id, before); this._message(`${nameLabel} är tillbaka på kartan.`); setTimeout(() => this._message(""), 3000); return true; } catch (e) { return false; }
    }, () => this._plantAway(id, nameLabel, true)));
    return true;
  }

  async _plantReturnTo(id, nameLabel) {
    const v = this._plantFil && (this._plantFil.plants || []).find((q) => q.id === id);
    const t = this._controls && this._controls.target, p = v && v.guess ? undefined : [Math.round((t ? t.x : 0) * 100) / 100, Math.round((t ? t.z : 0) * 100) / 100];
    try { await this._plantAssignPos(id, p); }
    catch (e) { this._message("Kunde inte spara. Försök igen."); setTimeout(() => this._message(""), 3000); return; }
    const txt = p ? `${nameLabel} är tillbaka mitt i vyn. Slå på Flytta växter och dra den dit den står.` : `${nameLabel} är tillbaka på sin gissade plats.`;
    this._message(txt); setTimeout(() => this._message(""), 4000);
    const sr = this.shadowRoot.querySelector(".nav-sr"); if (sr) sr.textContent = txt;
    this._undoNote("plantItem", id, alternating(`Satte tillbaka ${nameLabel}`, () => this._plantAway(id, nameLabel, true), async () => { try { await this._plantAssignPos(id, p); return true; } catch (e) { return false; } }));
  }


  _hiddenOnesRows() {
    const rows = Object.entries(this._hiddenOnes || {}).map(([n, x]) => {
      const i = n.indexOf(":");
      return { n, kind: n.slice(0, i), id: n.slice(i + 1), nameLabel: (x && x.nameLabel) || n.slice(i + 1) };
    });
    if (this._plantOn && this._plantFil && this._plantPos) for (const v of this._plantFil.plants || []) {
      if (this._plantPos[v.id] === null) rows.push({ n: "vaxt:" + v.id, kind: "plantItem", id: v.id, nameLabel: [v.type, v.nameLabel].filter(Boolean).join(" ") || v.id });
    }
    return rows.sort((a, b) => a.kind.localeCompare(b.kind) || a.nameLabel.localeCompare(b.nameLabel, "sv"));
  }

  _hiddenOnesListDraw() {
    const s = this.shadowRoot;
    if (!s) return;
    let det = s.querySelector(".dolda");
    if (!det) {
      const before = s.querySelector(".entlista");
      if (!before) return;
      before.insertAdjacentHTML("afterend", `<details class="entlista dolda" hidden><summary>Dolda i 3D</summary><p class="dhj">Tryck för att visa igen.</p><ul></ul></details>`);
      det = s.querySelector(".dolda");
      det.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-dold]");
        if (!b) return;
        const { slag: kind, id, namn: nameLabel } = b.dataset;
        const sum = det.querySelector("summary");
        const done = () => { if (!det.hidden) sum.focus({ preventScroll: true }); else if (this._canvas) this._canvas.focus({ preventScroll: true }); };
        (kind === "plantItem" ? this._plantReturnTo(id, nameLabel) : this._hiddenAssign(kind, id, false, nameLabel)).then(done);
      });
    }
    const rows = this.isAdmin() ? this._hiddenOnesRows() : [];
    det.hidden = !rows.length;
    const sig = rows.map((r) => r.n).join("|");
    if (sig === this._hiddenOnesSig) return;
    this._hiddenOnesSig = sig;
    det.querySelector("summary").textContent = `Dolda i 3D (${rows.length})`;
    det.querySelector("ul").innerHTML = rows.map((r) => `<li><button type="button" data-dold="${esc(r.n)}" data-slag="${esc(r.kind)}" data-id="${esc(r.id)}" data-namn="${esc(r.nameLabel)}" aria-label="${esc(r.nameLabel)}, ${KIND[r.kind] || ""}. ${r.kind === "plantItem" ? "Sätt tillbaka på kartan" : "Visa i 3D igen"}">${esc(r.nameLabel)}<span class="kat">${esc(KIND[r.kind] || r.kind)} · ${r.kind === "plantItem" ? "Sätt tillbaka" : "Visa igen"}</span></button></li>`).join("");
  }
}

export { HiddenOnes as Methods };
