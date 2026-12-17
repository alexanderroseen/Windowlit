// PR-2b Installationslistan "Det här hittade vi i ditt hem" (REGISTER SYS-2): Inställningar → fliken Ditt hem.
// Visar modulernas förslag (fn/system.js upptäck), låter admin bocka av, rätta och bekräfta. Bekräftat sparas i sg_system
// och slår på modulens funktion; "Finns inte här" döljer den. Ingen gissning visas i kortet innan någon sagt "Stämmer".
import { esc, nameOn } from "../oversikt.js";
import { icon } from "./ikoner.js";
import { stateWord } from "./text.js";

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
const MODE_TEXT = {
  husfil: "Inställt i husfilen – visas i kortet.",
  ja: "Kopplat – visas i kortet.",
  no: "Du har sagt att det inte finns här – visas inte.",
  requiresHA: "Kräver Home Assistant. MQTT-läget visar dina Zigbee-enheter; energi, värme och bil kräver Home Assistant.",
  fresh: "Inte kopplat än.",
};

function varde(h, e) {
  const s = h.states[e]; if (!s) return "finns inte just nu";
  if (s.state === "unavailable" || s.state === "unknown") return "svarar inte";
  const u = s.attributes.unit_of_measurement, n = Number(s.state);
  const v = s.state !== "" && Number.isFinite(n) ? n.toLocaleString(globalThis.sgLoc || "sv-SE", { maximumFractionDigits: Math.abs(n) < 1 ? 3 : 1 }) : stateWord(h, s);
  return `${v}${u ? " " + u : ""}`;
}

export class SystemList {
  constructor(card, o = {}) { this.k = card; this.o = o; this.findings = {}; }
  get F() { return this.k._fn; }
  get L() { return this.F && this.F.sysLib; }
  status(t) { if (this.o.status) this.o.status(t); }

  async mount(el) {
    this.el = el; el.classList.add("syslista");
    import("./lampgranska.js").then((m) => m.mount(this.k, el, this.o.close)).catch((e) => console.error("sg-hus-3d: lampgranska.js", e));   // BIB-1b
    if (!el.querySelector("style")) { const st = document.createElement("style"); st.textContent = CSS; el.before(st); }
    el.setAttribute("aria-busy", "true");
    if (!this.L) await this.F.loadSystem();
    if (!this.L) { el.removeAttribute("aria-busy"); el.innerHTML = `<p class="fnom">Kunde inte läsa systemen. Ladda om sidan.</p>`; return; }
    const h = this.k._hass;
    await Promise.all(this.L.MODULES.map(async (M) => {
      try { this.findings[M.id] = h ? await M.discover(h, this.k) : { parts: [] }; }
      catch (e) { console.warn(`sg-hus-3d: upptäckten ${M.id}`, e); this.findings[M.id] = { parts: [], error: true }; }
    }));
    if (!el.isConnected) return;
    el.removeAttribute("aria-busy");
    this.draw();
    el.addEventListener("click", (e) => this.click(e));
  }

  // förslaget och det som redan är sparat, sammanslaget (sparat som inte längre hittas står kvar så att det går att ta bort)
  parts(M) {
    const h = this.k._hass, x = this.F.sys && this.F.sys.modules[M.id], saver = (x && x.reply === "ja" && x.bindings) || {};
    const out = (this.findings[M.id].parts || []).map((d) => ({ ...d, itemList: d.itemList ? [...d.itemList] : null }));
    for (const [roll, k] of Object.entries(saver)) {
      const e = Array.isArray(k) ? k.map((y) => this.L.looseUp(h, y) || y.e) : [this.L.looseUp(h, k) || k.e];
      let d = out.find((y) => y.roll === roll);
      if (!d) { d = { roll, nameLabel: roll, itemList: Array.isArray(k) ? [] : null, e: null, isShown: false, why: "sparat tidigare" }; out.push(d); }
      if (d.itemList) { for (const y of e) if (!d.itemList.includes(y)) d.itemList.push(y); } else if (d.e !== e[0]) { d.alt = e[0]; }
    }
    return { out, saver, wasSaved: !!(x && x.reply === "ja") };
  }

  draw() {
    const h = this.k._hass, admin = this.F.admin;
    const html = this.L.MODULES.map((M) => {
      const modeKey = this.L.modeKey(this.k, this.F.sys, M.id), f = this.findings[M.id] || { parts: [] };
      let indoor = `<p class="fnom">${esc(M.desc)}</p><p class="syslage">${esc(MODE_TEXT[modeKey])}</p>`;
      if (modeKey === "husfil" || modeKey === "requiresHA") return this.field(M, indoor);
      const { out, saver, wasSaved } = this.parts(M);
      const inCross = (roll, e) => { if (!wasSaved) return true; const k = saver[roll]; return Array.isArray(k) ? k.some((y) => y.e === e || this.L.looseUp(h, y) === e) : !!k && (k.e === e || this.L.looseUp(h, k) === e); };
      const nameOfRoom = (e) => { const g = (this.k._data.roomGroups || []).find((x) => x.temp === e); return g ? g.nameLabel : null; };
      const rad = (d, e) => `<label class="sysent"><input type="checkbox" data-m="${M.id}" data-roll="${esc(d.roll)}" data-e="${esc(e)}"${inCross(d.roll, e) ? " checked" : ""}>
        <span><span class="fnn">${esc([d.roll === "termometrar" && nameOfRoom(e), nameOn(h, e)].filter(Boolean).join(" – "))}</span><span class="fnb">${esc(e)} · ${esc(varde(h, e))}</span></span></label>`;
      if (f.source === "sökning" && M.id === "energy" && out.length) indoor += `<p class="fnom">${f.energyPanel ? "Energipanelen i Home Assistant är tom" : "Energipanelen i Home Assistant gick inte att läsa"}, så kortet har gissat på namnen. Kontrollera innan du bekräftar.</p>`;
      if (f.error) indoor += `<p class="fnom">Sökningen misslyckades. Försök igen senare.</p>`;
      if (!out.length) indoor += `<p class="fnom">Inget hittat i ditt hem.${M.id === "energy" ? " Lägg till elmätaren i Home Assistants energipanel så hittar kortet den." : ""}</p>`;
      for (const d of out) {
        const es = d.itemList || [d.e, d.alt].filter(Boolean);
        indoor += `<div class="sysdel" role="group" aria-label="${esc(d.nameLabel)}"><span class="fnn">${esc(d.nameLabel)}</span>
          <span class="fnb">Hittat via ${esc(d.why)} · ${d.isShown ? "visas i kortet" : "sparas nu, visas när den panelen finns"}</span>${es.map((e) => rad(d, e)).join("")}</div>`;
      }
      if (!admin) indoor += `<p class="fnom">Admin bekräftar vad som finns i hemmet.</p>`;
      else if (modeKey === "ja") indoor += `<div class="fnval"><button type="button" data-sys="ja" data-m="${M.id}">Spara ändringar</button><button type="button" data-sys="no" data-m="${M.id}">Koppla bort</button></div>`;
      else indoor += `<div class="fnval">${out.length ? `<button type="button" class="inpa" data-sys="ja" data-m="${M.id}">Stämmer – visa i kortet</button>` : ""}${modeKey !== "no" ? `<button type="button" data-sys="no" data-m="${M.id}">Finns inte här</button>` : ""}</div>`;
      return this.field(M, indoor);
    }).join("");
    this.el.innerHTML = `<p class="fnom">Kortet letar i Home Assistant efter system i ditt hem och föreslår vad det hittat. Inget visas i kortet förrän du sagt att det stämmer.</p>${html}`;
  }
  field(M, indoor) { return `<fieldset class="sysm" data-modul="${M.id}"><legend>${icon(M.icon)}<span>${esc(M.nameLabel)}</span></legend>${indoor}</fieldset>`; }

  async click(e) {
    const b = e.target.closest("button[data-sys]"); if (!b || b.disabled) return;
    const M = this.L.module(b.dataset.m); if (!M) return;
    const h = this.k._hass, reply = b.dataset.sys, bindings = {};
    if (reply === "ja") {
      const { out } = this.parts(M);
      for (const c of this.el.querySelectorAll(`input[data-m="${M.id}"]:checked`)) {
        const d = out.find((y) => y.roll === c.dataset.roll), k = this.L.binding(h, c.dataset.e);
        if (d && d.itemList) (bindings[d.roll] ||= []).push(k); else bindings[c.dataset.roll] = k;
      }
      if (!Object.keys(bindings).length) { this.status(`Bocka i minst en sak för ${M.nameLabel.toLocaleLowerCase("sv")}, eller välj Finns inte här.`); return; }
    }
    b.disabled = true; b.setAttribute("aria-busy", "true");
    try {
      this.F.sys = await this.L.save(this.k, (v) => { v.modules[M.id] = { reply, when: new Date().toISOString(), of: this.k.displayName ? this.k.displayName() : null, bindings }; });
      await this.F.apply();
      this.draw();
      const f = this.el.querySelector(`[data-modul="${M.id}"] button, [data-modul="${M.id}"] input`); if (f) f.focus({ preventScroll: true });
      this.status(reply === "ja" ? `${M.nameLabel} visas nu i kortet.` : `${M.nameLabel} visas inte.`);
    } catch (err) {
      console.warn("sg-hus-3d: sg_system", err);
      this.status(/unauthor/i.test(String(err && (err.code || err.message))) ? "Bara admin kan ändra det här." : "Kunde inte spara. Försök igen.");
      b.disabled = false; b.removeAttribute("aria-busy");
    }
  }
}
