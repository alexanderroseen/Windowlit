import { stilEl } from "../oversikt.js";
// R7 (PLAN-3D fas R, R-14): tre korta tips i bilden första gången något är valt för att flyttas. "Jag förstår" stänger dem för gott
// på den här enheten (localStorage). Smal bild: ett tips i taget på en låg rad. De tar aldrig fokus, göms medan man drar och täcker inte knapparna i bilden.
// Metoder på kortets klass (this = kortet).
const NYCKEL = "sg_redtips";
const CSS = `.redtips{position:absolute;z-index:5;left:10px;top:62px;width:min(330px,calc(100% - 20px));max-height:calc(100% - 72px);overflow:auto;box-sizing:border-box;padding:10px 12px;background:var(--sg-yta);color:var(--sg-text);border:1px solid var(--sg-kant);border-radius:var(--sg-r);font-size:var(--sg-fs);line-height:1.4}
  .redtips[hidden]{display:none}.redtips.rad{display:flex;gap:10px;align-items:center;padding:6px 6px 6px 12px;width:calc(100% - 20px)}.redtips.rad[hidden]{display:none}.redtips.rad ul{flex:1;margin:0;padding:0;list-style:none}.redtips.rad button{flex:none}.redtips ul{margin:0 0 8px;padding-left:18px}
  .redtips button{min-height:44px;padding:0 14px;font:inherit;color:inherit;background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r);cursor:pointer}
  .redtips button{position:sticky;bottom:0}.redtips.rad{flex-wrap:wrap}.redtips.rad ul{flex:1 1 11ch;min-width:0;overflow-wrap:anywhere}   /* PNL-7: knappen som stänger syns alltid, 200 % text: egen rad */
  .redtips button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}`;
export function beroenden() {}
const sedda = () => { try { return localStorage.getItem(NYCKEL) === "1"; } catch (e) { return false; } };

class Redtips {
  _tipsSynk() {   // efter varje bild (fn/handtag.js _handSynk)
    if (this._tipsKlara === undefined) this._tipsKlara = sedda();
    if (this._tipsKlara) return;
    const fm = this._fmAktiv, u = fm && fm.pa ? fm.utkast : null, v = fm && fm.pa ? (u && u.typ ? { typ: "fm", id: u.id } : null) : this._valtNu();
    const visa = !!v && !this._slingE && !(fm && fm.hornEd) && this.arAdmin() && !this._gaPa && !this._arLast(v.typ, v.id) && !this._dragPagar() && !(fm && fm.inred && fm.inred.drag && fm.inred.drag.igang) && !this._pekM;
    if (!visa) { if (this._tipsE) this._tipsE.hidden = true; return; }
    const mal = this._handMal(), vrid = !!(mal && mal.vrid), finger = matchMedia("(pointer: coarse)").matches, smal = this._canvas.clientWidth < 560, n = this._tipsN || 0, nyckel = `${vrid}${finger}${smal}${n}`;
    if (!this._tipsE || !this._tipsE.isConnected) {
      const el = this._tipsE = document.createElement("div"), st = stilEl(CSS);
      el.className = "redtips"; el.setAttribute("role", "region"); el.setAttribute("aria-label", "Tips");
      el.innerHTML = '<ul></ul><button type="button">Jag förstår</button>'; el.append(st); this._canvas.after(el);
      el.querySelector("button").addEventListener("click", () => { if (el.classList.contains("rad") && (this._tipsN || 0) < 2) { this._tipsN = (this._tipsN || 0) + 1; this._tipsSynk(); } else this._tipsStang(); });
    }
    const el = this._tipsE, x = this._tipsVanster(); el.hidden = x == null; if (x == null) return;
    el.style.left = `${x}px`; el.style.width = x > 10 ? `min(330px, calc(100% - ${x + 10}px))` : ""; if (el.dataset.v === nyckel) return; el.dataset.v = nyckel;
    el.classList.toggle("rad", smal); el.querySelector("button").textContent = smal && n < 2 ? `Nästa (${n + 1}/3)` : "Jag förstår";
    el.querySelector("ul").innerHTML = ["<b>Flytta:</b> dra det valda dit det ska.",
      vrid ? `<b>Vrid:</b> dra i ↻${finger ? ", eller vrid med två fingrar" : " eller tryck R"}.` : "<b>Exakt läge:</b> använd pilarna i panelen.",
      `<b>Blev det fel?</b> Tryck Ångra${finger ? "" : " eller Ctrl+Z"}.`].filter((t, i) => !smal || i === n).map((t) => `<li>${t}</li>`).join("");
  }
  _tipsVanster() {   // till höger om panelen när den ligger uppe till vänster; null = får inte plats utan att täcka den
    const p = this._panel; if (!p || p.hidden || !p.offsetHeight) return 10;
    const r = p.getBoundingClientRect(), c = this._canvas.getBoundingClientRect(); if (r.top - c.top > 150 || r.bottom < c.top + 50 || r.left > c.left + c.width / 2) return 10;
    const x = Math.round(r.right - c.left + 10); return c.width - x >= 250 ? x : null;
  }
  _tipsStang() {
    this._tipsKlara = true; try { localStorage.setItem(NYCKEL, "1"); } catch (e) { /* privat läge: gäller tills sidan laddas om */ }
    if (this._tipsE) { this._tipsE.remove(); this._tipsE = null; } this._canvas.focus({ preventScroll: true });
  }
}
export { Redtips as Metoder };
