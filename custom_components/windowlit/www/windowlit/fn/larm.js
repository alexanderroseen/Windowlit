// U7 Larmbannern (UX-DJUP U7 p6–p7; REGISTER NP-10): brand, gas, vatten och utlöst inbrottslarm överst i kortet, i alla lägen och profiler.
// role=alert, och bara NYA larm läses upp. "Jag har sett det" gömmer bannern på den här skärmen tills larmet gått tillbaka och löst ut igen.
// Barnvakt och barn får veta vem de ska ringa (YAML `ring: ägaren eller Anna`), inga åtgärder. Läser alltid läget nu, även under Tidsresan.
import { esc, stilEl, kl } from "../oversikt.js";
const TYP = { smoke: "Rök", gas: "Gas", carbon_monoxide: "Kolmonoxid", moisture: "Vattenläcka" };
const LS = "sg_larm_sett";

const CSS = `
  .sglarm{box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:10px 12px;background:var(--sg-fara-yta);color:var(--sg-fara-text);border-bottom:3px solid var(--sg-fara-kant);font-size:var(--sg-fs-l)}
  .sglarm[hidden]{display:none}
  .kort.sgsida>.sglarm{grid-column:1/-1;grid-row:1}
  .kort.sgsida.sgharlarm>.sgark{grid-row:2}
  .sglarm svg{flex:0 0 auto;width:28px;height:28px;fill:currentColor}
  .sglarm .t{flex:1 1 16ch;min-width:0;overflow-wrap:anywhere}
  .sglarm .t p{margin:0}
  .sglarm button{min-height:48px;min-width:48px;padding:0 14px;font:inherit;font-size:var(--sg-fs);color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r);cursor:pointer}
  .sglarm button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
`;

export function larmLista(h) {
  const ut = [], R = (h && h.entities) || {};
  for (const [id, s] of Object.entries((h && h.states) || {})) {
    const r = R[id], a = s.attributes || {}; if (r && (r.hidden || r.hidden_by || r.disabled_by)) continue;
    if (id.startsWith("binary_sensor.") && s.state === "on" && TYP[a.device_class]) ut.push({ id, typ: TYP[a.device_class], t: s.last_changed });
    else if (id.startsWith("alarm_control_panel.") && s.state === "triggered") ut.push({ id, typ: "Inbrottslarm", t: s.last_changed });
  }
  return ut.sort((a, b) => (Date.parse(b.t) || 0) - (Date.parse(a.t) || 0));
}

export class Larm {
  constructor(k) { this.k = k; this.sig = ""; this.sett = {}; }
  montera(rot) {
    const st = stilEl(CSS); rot.appendChild(st);
    try { this.sett = JSON.parse(localStorage.getItem(LS) || "{}") || {}; } catch (e) { this.sett = {}; }
    // behållaren finns från början: skärmläsare läser upp det som läggs in i en befintlig role=alert
    const el = (this.el = document.createElement("div")); el.className = "sglarm"; el.hidden = true;
    el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 1 21h22L12 2m1 16h-2v-2h2v2m0-4h-2V9h2v5z"/></svg><div class="t" role="alert"></div><div class="kn"></div>`;
    this.k._kort.prepend(el);
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.a === "visa") this.k._flygTillEnt(b.dataset.e);
      else { for (const x of this.nu || []) this.sett[x.id] = x.t; this.spara(); this.sig = ""; this.uppdatera(); this.k._canvas.focus({ preventScroll: true }); }
    });
  }
  spara() { try { localStorage.setItem(LS, JSON.stringify(this.sett)); } catch (e) { /* privat läge */ } }
  uppdatera() {
    const k = this.k, h = k._hassLive; if (!this.el || !h || !h.states) return;
    const alla = larmLista(h), profil = k._fn ? k._fn.profil() : "alla";
    let rensat = false; for (const id of Object.keys(this.sett)) if (!alla.some((x) => x.id === id)) { const s = h.states[id]; if (s && !["unavailable", "unknown"].includes(s.state)) { delete this.sett[id]; rensat = true; } }
    if (rensat) this.spara();
    const nu = (this.nu = alla.filter((x) => this.sett[x.id] !== x.t)), sig = profil + nu.map((x) => x.id + x.t).join("|");
    if (sig === this.sig) return;
    this.sig = sig; this.el.hidden = !nu.length; k._kort.classList.toggle("sgharlarm", !!nu.length);
    const ring = (k._config && k._config.ring) || (profil === "barn" ? "en vuxen" : "den som bor här");
    this.el.querySelector(".t").innerHTML = nu.map((x) => `<p><b>${x.typ}:</b> ${esc(k._namn(x.id))} · sedan ${kl(x.t)}</p>`).join("") + (nu.length && profil !== "alla" ? `<p>Ring ${esc(ring)}. Vid fara: gå ut och ring 112.</p>` : "");
    this.el.querySelector(".kn").innerHTML = nu.length && profil === "alla" ? `<button type="button" data-a="visa" data-e="${esc(nu[0].id)}">Visa var</button> <button type="button" data-a="sett">Jag har sett det</button>` : "";
  }
}
