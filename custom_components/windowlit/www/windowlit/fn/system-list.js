


import { esc, nameOn } from "../overview.js";
import { icon } from "./icons.js";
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
  husfil: "Set in the house file – shown in the card.",
  ja: "Linked – shown in the card.",
  no: "You have said it is not here – not shown.",
  requiresHA: "Requires Home Assistant. MQTT mode shows your Zigbee devices; energy, heating and car require Home Assistant.",
  fresh: "Not connected yet.",
};

function varde(h, e) {
  const s = h.states[e]; if (!s) return "not available right now";
  if (s.state === "unavailable" || s.state === "unknown") return "not responding";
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
    import("./lamp-review.js").then((m) => m.mount(this.k, el, this.o.close)).catch((e) => console.error("sg-hus-3d: lamp-review.js", e));
    if (!el.querySelector("style")) { const st = document.createElement("style"); st.textContent = CSS; el.before(st); }
    el.setAttribute("aria-busy", "true");
    if (!this.L) await this.F.loadSystem();
    if (!this.L) { el.removeAttribute("aria-busy"); el.innerHTML = `<p class="fnom">Could not read the systems. Reload the page.</p>`; return; }
    const h = this.k._hass;
    await Promise.all(this.L.MODULES.map(async (M) => {
      try { this.findings[M.id] = h ? await M.discover(h, this.k) : { parts: [] }; }
      catch (e) { console.warn(`sg-hus-3d: the detection ${M.id}`, e); this.findings[M.id] = { parts: [], error: true }; }
    }));
    if (!el.isConnected) return;
    el.removeAttribute("aria-busy");
    this.draw();
    el.addEventListener("click", (e) => this.click(e));
  }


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
      if (f.source === "search" && M.id === "energy" && out.length) indoor += `<p class="fnom">${f.energyPanel ? "The Energy dashboard in Home Assistant is empty" : "The Home Assistant energy panel could not be read"}, so the card has guessed at the names. Check before you confirm.</p>`;
      if (f.error) indoor += `<p class="fnom">The search failed. Try again later.</p>`;
      if (!out.length) indoor += `<p class="fnom">Inget hittat i ditt hem.${M.id === "energy" ? " Add the electricity meter to the Home Assistant energy panel and the card will find it." : ""}</p>`;
      for (const d of out) {
        const es = d.itemList || [d.e, d.alt].filter(Boolean);
        indoor += `<div class="sysdel" role="group" aria-label="${esc(d.nameLabel)}"><span class="fnn">${esc(d.nameLabel)}</span>
          <span class="fnb">Hittat via ${esc(d.why)} · ${d.isShown ? "shown in the card" : "saved now, shown when that panel exists"}</span>${es.map((e) => rad(d, e)).join("")}</div>`;
      }
      if (!admin) indoor += `<p class="fnom">Admin confirms what is in the home.</p>`;
      else if (modeKey === "ja") indoor += `<div class="fnval"><button type="button" data-sys="ja" data-m="${M.id}">Save changes</button><button type="button" data-sys="no" data-m="${M.id}">Koppla bort</button></div>`;
      else indoor += `<div class="fnval">${out.length ? `<button type="button" class="inpa" data-sys="ja" data-m="${M.id}">Correct – show in the card</button>` : ""}${modeKey !== "no" ? `<button type="button" data-sys="no" data-m="${M.id}">Not here</button>` : ""}</div>`;
      return this.field(M, indoor);
    }).join("");
    this.el.innerHTML = `<p class="fnom">The card looks in Home Assistant for systems in your home and suggests what it found. Nothing is shown in the card until you have said it is right.</p>${html}`;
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
      if (!Object.keys(bindings).length) { this.status(`Tick at least one thing for ${M.nameLabel.toLocaleLowerCase("sv")}, or choose Not here.`); return; }
    }
    b.disabled = true; b.setAttribute("aria-busy", "true");
    try {
      this.F.sys = await this.L.save(this.k, (v) => { v.modules[M.id] = { reply, when: new Date().toISOString(), of: this.k.displayName ? this.k.displayName() : null, bindings }; });
      await this.F.apply();
      this.draw();
      const f = this.el.querySelector(`[data-modul="${M.id}"] button, [data-modul="${M.id}"] input`); if (f) f.focus({ preventScroll: true });
      this.status(reply === "ja" ? `${M.nameLabel} is now shown in the card.` : `${M.nameLabel} is not shown.`);
    } catch (err) {
      console.warn("sg-hus-3d: sg_system", err);
      this.status(/unauthor/i.test(String(err && (err.code || err.message))) ? "Only an admin can change this." : "Could not save. Try again.");
      b.disabled = false; b.removeAttribute("aria-busy");
    }
  }
}
