// PR-2b Installationslistan "Det här hittade vi i ditt hem" (REGISTER SYS-2): Inställningar → fliken Ditt hem.
// Visar modulernas förslag (fn/system.js upptäck), låter admin bocka av, rätta och bekräfta. Bekräftat sparas i sg_system
// och slår på modulens funktion; "Finns inte här" döljer den. Ingen gissning visas i kortet innan någon sagt "Stämmer".
import { esc, namnPa } from "../oversikt.js";
import { ikon } from "./ikoner.js";

const CSS = `
  .syslista .sysm{display:grid;gap:6px}
  .syslista legend{display:flex;align-items:center;gap:6px}
  .syslista legend svg{width:20px;height:20px}
  .syslista .syslage{margin:4px 0 0;font-weight:600}
  .syslista .sysdel{margin:6px 0 0}
  .syslista .sysdel>.fnn{display:block;font-weight:600}
  .syslista .sysent{display:flex;align-items:flex-start;gap:10px;min-height:44px;padding:6px 0;border-top:1px solid var(--sg-linje)}
  .syslista .sysent input{width:22px;height:22px;margin:2px 0 0;flex:none}
  .syslista .sysent .fnb{display:block}
  .syslista .fnval{flex-wrap:wrap;gap:8px}
  .syslista button{min-height:44px}
`;
const LAGE_TEXT = {
  husfil: "Inställt i husfilen – visas i kortet.",
  ja: "Kopplat – visas i kortet.",
  nej: "Du har sagt att det inte finns här – visas inte.",
  kraverHA: "Kräver Home Assistant. MQTT-läget visar dina Zigbee-enheter; energi, värme och bil kräver Home Assistant.",
  ny: "Inte kopplat än.",
};

function varde(h, e) {
  const s = h.states[e]; if (!s) return "finns inte just nu";
  if (s.state === "unavailable" || s.state === "unknown") return "svarar inte";
  const u = s.attributes.unit_of_measurement, n = Number(s.state);
  const v = s.state !== "" && Number.isFinite(n) ? n.toLocaleString("sv-SE", { maximumFractionDigits: Math.abs(n) < 1 ? 3 : 1 }) : s.state;
  return `${v}${u ? " " + u : ""}`;
}

export class SystemLista {
  constructor(kort, o = {}) { this.k = kort; this.o = o; this.fynd = {}; }
  get F() { return this.k._fn; }
  get L() { return this.F && this.F.sysLib; }
  status(t) { if (this.o.status) this.o.status(t); }

  async montera(el) {
    this.el = el; el.classList.add("syslista");
    import("./lampgranska.js").then((m) => m.montera(this.k, el, this.o.stang)).catch((e) => console.error("sg-hus-3d: lampgranska.js", e));   // BIB-1b
    if (!el.querySelector("style")) { const st = document.createElement("style"); st.textContent = CSS; el.before(st); }
    el.setAttribute("aria-busy", "true");
    if (!this.L) await this.F.laddaSystem();
    if (!this.L) { el.removeAttribute("aria-busy"); el.innerHTML = `<p class="fnom">Kunde inte läsa systemen. Ladda om sidan.</p>`; return; }
    const h = this.k._hass;
    await Promise.all(this.L.MODULER.map(async (M) => {
      try { this.fynd[M.id] = h ? await M.upptack(h, this.k) : { delar: [] }; }
      catch (e) { console.warn(`sg-hus-3d: upptäckten ${M.id}`, e); this.fynd[M.id] = { delar: [], fel: true }; }
    }));
    if (!el.isConnected) return;
    el.removeAttribute("aria-busy");
    this.rita();
    el.addEventListener("click", (e) => this.klick(e));
  }

  // förslaget och det som redan är sparat, sammanslaget (sparat som inte längre hittas står kvar så att det går att ta bort)
  delar(M) {
    const h = this.k._hass, x = this.F.sys && this.F.sys.moduler[M.id], spar = (x && x.svar === "ja" && x.kopplingar) || {};
    const ut = (this.fynd[M.id].delar || []).map((d) => ({ ...d, lista: d.lista ? [...d.lista] : null }));
    for (const [roll, k] of Object.entries(spar)) {
      const e = Array.isArray(k) ? k.map((y) => this.L.losUpp(h, y) || y.e) : [this.L.losUpp(h, k) || k.e];
      let d = ut.find((y) => y.roll === roll);
      if (!d) { d = { roll, namn: roll, lista: Array.isArray(k) ? [] : null, e: null, visas: false, varfor: "sparat tidigare" }; ut.push(d); }
      if (d.lista) { for (const y of e) if (!d.lista.includes(y)) d.lista.push(y); } else if (d.e !== e[0]) { d.alt = e[0]; }
    }
    return { ut, spar, sparat: !!(x && x.svar === "ja") };
  }

  rita() {
    const h = this.k._hass, admin = this.F.admin;
    const html = this.L.MODULER.map((M) => {
      const lage = this.L.lage(this.k, this.F.sys, M.id), f = this.fynd[M.id] || { delar: [] };
      let inne = `<p class="fnom">${esc(M.beskr)}</p><p class="syslage">${esc(LAGE_TEXT[lage])}</p>`;
      if (lage === "husfil" || lage === "kraverHA") return this.falt(M, inne);
      const { ut, spar, sparat } = this.delar(M);
      const ikryss = (roll, e) => { if (!sparat) return true; const k = spar[roll]; return Array.isArray(k) ? k.some((y) => y.e === e || this.L.losUpp(h, y) === e) : !!k && (k.e === e || this.L.losUpp(h, k) === e); };
      const rumNamn = (e) => { const g = (this.k._data.rumgrupper || []).find((x) => x.temp === e); return g ? g.namn : null; };
      const rad = (d, e) => `<label class="sysent"><input type="checkbox" data-m="${M.id}" data-roll="${esc(d.roll)}" data-e="${esc(e)}"${ikryss(d.roll, e) ? " checked" : ""}>
        <span><span class="fnn">${esc([d.roll === "termometrar" && rumNamn(e), namnPa(h, e)].filter(Boolean).join(" – "))}</span><span class="fnb">${esc(e)} · ${esc(varde(h, e))}</span></span></label>`;
      if (f.kalla === "sökning" && M.id === "energi" && ut.length) inne += `<p class="fnom">${f.energipanel ? "Energipanelen i Home Assistant är tom" : "Energipanelen i Home Assistant gick inte att läsa"}, så kortet har gissat på namnen. Kontrollera innan du bekräftar.</p>`;
      if (f.fel) inne += `<p class="fnom">Sökningen misslyckades. Försök igen senare.</p>`;
      if (!ut.length) inne += `<p class="fnom">Inget hittat i ditt hem.${M.id === "energi" ? " Lägg till elmätaren i Home Assistants energipanel så hittar kortet den." : ""}</p>`;
      for (const d of ut) {
        const es = d.lista || [d.e, d.alt].filter(Boolean);
        inne += `<div class="sysdel" role="group" aria-label="${esc(d.namn)}"><span class="fnn">${esc(d.namn)}</span>
          <span class="fnb">Hittat via ${esc(d.varfor)} · ${d.visas ? "visas i kortet" : "sparas nu, visas när den panelen finns"}</span>${es.map((e) => rad(d, e)).join("")}</div>`;
      }
      if (!admin) inne += `<p class="fnom">Admin bekräftar vad som finns i hemmet.</p>`;
      else if (lage === "ja") inne += `<div class="fnval"><button type="button" data-sys="ja" data-m="${M.id}">Spara ändringar</button><button type="button" data-sys="nej" data-m="${M.id}">Koppla bort</button></div>`;
      else inne += `<div class="fnval">${ut.length ? `<button type="button" class="inpa" data-sys="ja" data-m="${M.id}">Stämmer – visa i kortet</button>` : ""}${lage !== "nej" ? `<button type="button" data-sys="nej" data-m="${M.id}">Finns inte här</button>` : ""}</div>`;
      return this.falt(M, inne);
    }).join("");
    this.el.innerHTML = `<p class="fnom">Kortet letar i Home Assistant efter system i ditt hem och föreslår vad det hittat. Inget visas i kortet förrän du sagt att det stämmer.</p>${html}`;
  }
  falt(M, inne) { return `<fieldset class="sysm" data-modul="${M.id}"><legend>${ikon(M.ikon)}<span>${esc(M.namn)}</span></legend>${inne}</fieldset>`; }

  async klick(e) {
    const b = e.target.closest("button[data-sys]"); if (!b || b.disabled) return;
    const M = this.L.modul(b.dataset.m); if (!M) return;
    const h = this.k._hass, svar = b.dataset.sys, kopplingar = {};
    if (svar === "ja") {
      const { ut } = this.delar(M);
      for (const c of this.el.querySelectorAll(`input[data-m="${M.id}"]:checked`)) {
        const d = ut.find((y) => y.roll === c.dataset.roll), k = this.L.koppling(h, c.dataset.e);
        if (d && d.lista) (kopplingar[d.roll] ||= []).push(k); else kopplingar[c.dataset.roll] = k;
      }
      if (!Object.keys(kopplingar).length) { this.status(`Bocka i minst en sak för ${M.namn.toLocaleLowerCase("sv")}, eller välj Finns inte här.`); return; }
    }
    b.disabled = true; b.setAttribute("aria-busy", "true");
    try {
      this.F.sys = await this.L.spara(this.k, (v) => { v.moduler[M.id] = { svar, nar: new Date().toISOString(), av: this.k.skarmNamn ? this.k.skarmNamn() : null, kopplingar }; });
      await this.F.tillampa();
      this.rita();
      const f = this.el.querySelector(`[data-modul="${M.id}"] button, [data-modul="${M.id}"] input`); if (f) f.focus({ preventScroll: true });
      this.status(svar === "ja" ? `${M.namn} visas nu i kortet.` : `${M.namn} visas inte.`);
    } catch (err) {
      console.warn("sg-hus-3d: sg_system", err);
      this.status(/unauthor/i.test(String(err && (err.code || err.message))) ? "Bara admin kan ändra det här." : "Kunde inte spara. Försök igen.");
      b.disabled = false; b.removeAttribute("aria-busy");
    }
  }
}
