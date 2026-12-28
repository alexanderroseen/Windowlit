


import { tryAgain } from "./try-again.js";
import { esc, nameOn } from "../overview.js";
import { icon } from "./icons.js";
import { stateWord } from "./text.js";
import { t as tr, say } from "./lang.js";
import { only } from "./who-may.js";
import { foldRow } from "./fold-row.js";

const CSS = `
  .syslista .sysm{display:grid;gap:6px}
  .syslista summary svg{width:20px;height:20px;flex:none}
  .syslista summary .sysny{font-weight:600;color:var(--sg-text)}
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

/** The row of a system in two or three words. found: there is something to say yes or no to. */
const inShort = (modeKey, found, error) => (modeKey === "husfil" || modeKey === "ja" ? "Shown" : modeKey === "no" ? "Not here" : modeKey === "requiresHA" ? "Requires Home Assistant" : error ? "Not connected yet" : found ? "Found: check it" : "Nothing found");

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
    if (!this.L) {
      const read = async () => { await this.F.loadSystem(); if (!this.L) throw new Error("the systems"); }, had = el.innerHTML;
      try { await tryAgain("the systems", read, { forever: true, alive: () => el.isConnected, say: () => { el.innerHTML = `<p class="fnom">Could not read the systems. Trying again by itself.</p>`; } }); } catch (e) { return; }
      el.innerHTML = had;
    }
    const h = this.k._hass;
    this.findings = await this.L.propose(h, this.k);
    if (!el.isConnected) return;
    el.removeAttribute("aria-busy");
    this.draw();
    el.addEventListener("click", (e) => this.click(e));
  }


  choices(M) { return this.L.choices(this.k._hass, M, this.findings[M.id], this.F.sys && this.F.sys.modules[M.id]); }

  draw() {
    const h = this.k._hass, admin = this.F.admin;
    const html = this.L.MODULES.map((M) => {
      const modeKey = this.L.modeKey(this.k, this.F.sys, M.id), f = this.findings[M.id] || { parts: [] };
      let indoor = `<p class="fnom">${esc(M.desc)}</p><p class="syslage">${esc(MODE_TEXT[modeKey])}</p>`;
      if (modeKey === "husfil" || modeKey === "requiresHA") return this.field(M, indoor, inShort(modeKey));
      const { parts, sources } = this.choices(M), nothing = !parts.length && !sources.some((s) => s.on || s.why);
      const nameOfRoom = (e) => { const g = (this.k._data.roomGroups || []).find((x) => x.temp === e); return g ? g.nameLabel : null; };
      const rad = (p, i) => `<label class="sysent"><input type="checkbox" data-m="${M.id}" data-role="${esc(p.role)}" data-e="${esc(i.e)}"${i.on ? " checked" : ""}${admin ? "" : " disabled"}>
        <span><span class="fnn">${esc([p.role === "thermometers" && nameOfRoom(i.e), (i.more && i.more.n) || (i.e.includes(":") ? i.e : nameOn(h, i.e))].filter(Boolean).join(" – "))}</span><span class="fnb">${esc(i.e)}${i.e.includes(":") ? "" : ` · ${esc(varde(h, i.e))}`}</span></span></label>`;
      if (f.source === "search" && M.id === "energy" && parts.length) indoor += `<p class="fnom">${esc(tr(h, f.panel === "unreadable" ? "The Home Assistant energy panel could not be read, so the card has guessed at the names. Check them carefully." : "The Energy dashboard in Home Assistant is empty, so the card has guessed at the names. Check them carefully."))}</p>`;
      if (f.error) indoor += `<p class="fnom">The search failed. Try again later.</p>`;
      else if (nothing || f.empty) { const e = f.empty || { text: "Nothing found in your home.", todo: "" }; indoor += `<p class="fnom" data-empty="${M.id}"><b>${esc(e.text)}</b> <span>${esc(e.todo)}</span></p>`; }
      if (f.gone && f.gone.length) indoor += `<p class="fnom">${esc(tr(h, "In the Energy dashboard but no longer in Home Assistant: {l}", { l: f.gone.join(", ") }))}</p>`;
      if (!admin) indoor += only();   // above the boxes: they are gray, and whoever sees them wants to know why at once
      if (sources.length) indoor += `<div class="sysdel" role="group" aria-label="${esc(tr(h, "What heats the home"))}"><span class="fnn">${esc(tr(h, "What heats the home"))}</span>${admin ? `<span class="fnb">${esc(tr(h, "Tick everything that applies."))}</span>` : ""}${sources.map((s) =>
        `<label class="sysent"><input type="checkbox" data-m="${M.id}" data-source="${esc(s.id)}"${s.on ? " checked" : ""}${admin ? "" : " disabled"}><span><span class="fnn">${esc(s.nameLabel)}</span>${s.why ? `<span class="fnb">${esc(tr(h, "Suggested: {why}", { why: s.why }))}</span>` : ""}</span></label>`).join("")}</div>`;
      for (const p of parts) indoor += `<div class="sysdel" role="group" aria-label="${esc(p.nameLabel)}"><span class="fnn">${esc(p.nameLabel)}</span>
          <span class="fnb">${esc(tr(h, "Found via {why}", { why: p.why }))}</span>${p.items.map((i) => rad(p, i)).join("")}</div>`;
      const some = parts.length || sources.length;
      if (admin && modeKey === "ja") indoor += `<div class="fnval"><button type="button" data-sys="ja" data-m="${M.id}">Save changes</button><button type="button" data-sys="no" data-m="${M.id}">Disconnect</button></div>`;
      else if (admin) indoor += `<div class="fnval">${some ? `<button type="button" class="inpa" data-sys="ja" data-m="${M.id}">Correct – show in the card</button>` : ""}${modeKey !== "no" ? `<button type="button" data-sys="no" data-m="${M.id}">Not here</button>` : ""}</div>`;
      return this.field(M, indoor, inShort(modeKey, !nothing && !f.empty, f.error));
    }).join("");
    this.el.innerHTML = `<p class="fnom">The card looks in Home Assistant for systems in your home and suggests what it found. Nothing is shown in the card until you have said it is right.</p>${html}`;
  }
  field(M, indoor, now) {
    const ask = now === "Found: check it";
    return foldRow(this.o.isOpen, "sys-" + M.id, `${icon(M.icon)}<span>${esc(say(M.nameLabel))}</span>`, ask ? `<span class="sysny">${esc(say(now))}</span>` : esc(say(now)), `<div class="sysm">${indoor}</div>`, ` data-modul="${M.id}"`);
  }

  async click(e) {
    const b = e.target.closest("button[data-sys]"); if (!b || b.disabled) return;
    const M = this.L.module(b.dataset.m); if (!M) return;
    const h = this.k._hass, reply = b.dataset.sys; let answer = null;
    if (reply === "ja") {
      const list = this.choices(M), on = new Set([...this.el.querySelectorAll(`input[data-m="${M.id}"]:checked`)].map((c) => (c.dataset.source ? "source|" + c.dataset.source : c.dataset.role + "|" + c.dataset.e)));
      for (const p of list.parts) for (const i of p.items) i.on = on.has(p.role + "|" + i.e);
      for (const x of list.sources) x.on = on.has("source|" + x.id);
      answer = this.L.answer(h, list);
      if (this.L.isBlank(answer)) { this.status(say("Tick at least one thing for {a}, or choose Not here.", { a: say(M.nameLabel).toLocaleLowerCase() })); return; }
    }
    b.disabled = true; b.setAttribute("aria-busy", "true");
    try {
      this.F.sys = await (answer ? this.L.confirm(this.k, M.id, answer) : this.L.decline(this.k, M.id));
      await this.F.apply();
      this.draw();
      const f = this.el.querySelector(`[data-modul="${M.id}"] summary`); if (f) f.focus({ preventScroll: true });
      this.status(say(reply === "ja" ? "{a} is now shown in the card." : "{a} is not shown.", { a: say(M.nameLabel) }));
    } catch (err) {
      console.warn("sg-hus-3d: sg_system", err);
      this.status(/unauthor/i.test(String(err && (err.code || err.message))) ? "Only an administrator can change this." : "Could not save. Try again.");
      b.disabled = false; b.removeAttribute("aria-busy");
    }
  }
}
