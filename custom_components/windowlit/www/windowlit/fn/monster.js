// Mönster → automation (GENOMGANG #5, lärande schema): letar vanor i HA:s historik (samma hämtning som Tidsresan, fn/tid.js) –
// "Hallampan tänds vardagar 06:40 (9 av 9 vardagar)" – och öppnar HA:s automationsredigerare förifylld. Inget sparas förrän
// ägaren trycker Spara i HA. Bara admin (funktioner.js admin: true). Sanning: historiken. Härlett: förslagen (räknas om vid start/Leta igen).
// Dolda förslag sparas per webbläsare (localStorage, bekvämlighet – går att visa igen).
import { esc, namnPa } from "../oversikt.js";
import { hamtaHistorik, post, HISTORIK_DYGN } from "./tid.js";

const MIN = 60e3, DYGN = 24 * 60 * MIN;
const FONSTER = 20;            // minuter åt varje håll som räknas som "samma tid"
const ANDEL = 0.7;             // minst 70 % av dagarna i gruppen
const MINST = { alla: 5, vardag: 4, helg: 3 };
const MAX_FORSLAG = 12;
const DOLDA = "sg_monster_dolda";
// domän → [på-läge, av-läge, verb på, verb av, tjänst på, tjänst av]
const DOM = {
  light: ["on", "off", "tänds", "släcks", "turn_on", "turn_off"],
  switch: ["on", "off", "slås på", "stängs av", "turn_on", "turn_off"],
  fan: ["on", "off", "slås på", "stängs av", "turn_on", "turn_off"],
  cover: ["open", "closed", "öppnas", "stängs", "open_cover", "close_cover"],
};
const GRUPP = { alla: ["varje dag", "dagar"], vardag: ["vardagar", "vardagar"], helg: ["helger", "helgdagar"] };
const VECKA = { alla: null, vardag: ["mon", "tue", "wed", "thu", "fri"], helg: ["sat", "sun"] };
const IKON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16m-.5 3v5.4l4.3 2.6.8-1.3-3.6-2.1V7zM4 4l2 2-1.4 1.4-2-2z"/></svg>';
const avrunda = (m) => Math.min(1435, Math.max(0, Math.round(m / 5) * 5));   // 5 min, aldrig över midnatt (23:58 → 23:55, inte nästa dygn)
const avst = (a, b) => { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); };   // minuter, runt midnatt
// tid → { dag: lokal midnatt för datumet i HA:s tidszon (ms), m: minut på dygnet } – sommartid och HA:s tidszon (automationens "at" gäller där)
const fmtCache = {};
function delar(t, tz) {
  let f = tz && fmtCache[tz];
  if (tz && f === undefined) { try { f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }); } catch (e) { f = null; } fmtCache[tz] = f; }
  if (f) { const p = {}; for (const x of f.formatToParts(new Date(t))) p[x.type] = +x.value; return { dag: new Date(p.year, p.month - 1, p.day).getTime(), m: (p.hour % 24) * 60 + p.minute }; }
  const d = new Date(t); return { dag: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), m: d.getHours() * 60 + d.getMinutes() };
}
const kl = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const midnatt = (t) => new Date(t).setHours(0, 0, 0, 0);
const lasDolda = () => { try { return new Set(JSON.parse(localStorage.getItem(DOLDA) || "[]")); } catch (e) { return new Set(); } };
const sparaDolda = (s) => { try { localStorage.setItem(DOLDA, JSON.stringify([...s])); } catch (e) {} };

// händelser [{ dag (midnatt ms), m (minut på dygnet) }] → bästa tiden i gruppens dagar (null = ingen vana)
export function hittaVana(handelser, dagar, grupp) {
  const set = new Set(dagar), h = handelser.filter((e) => set.has(e.dag)), av = dagar.length;
  let bast = null;
  for (const c of h) {
    const per = new Map();   // dag → tiden uttryckt nära c (kan gå under 0 eller över 1440 runt midnatt)
    for (const e of h) {
      const d = avst(e.m, c.m); if (d > FONSTER) continue;
      const m = c.m + ((((e.m - c.m) % 1440) + 1440 + 720) % 1440 - 720);
      if (!per.has(e.dag) || d < Math.abs(per.get(e.dag) - c.m)) per.set(e.dag, m);
    }
    const v = [...per.values()].sort((a, b) => a - b), spann = v[v.length - 1] - v[0];
    if (!bast || v.length > bast.n || (v.length === bast.n && spann < bast.spann)) bast = { n: v.length, spann, v };
  }
  if (!bast || bast.n < MINST[grupp] || bast.n / av < ANDEL) return null;
  const median = bast.v[Math.floor(bast.v.length / 2)];
  const norm = (m) => ((m % 1440) + 1440) % 1440;
  return { grupp, n: bast.n, av, tid: avrunda(norm(median)), fran: norm(bast.v[0]), till: norm(bast.v[bast.v.length - 1]) };
}

// historiken (HA:s komprimerade svar) → förslag. nu = analysens slut; bara hela dygn räknas.
export function forslag(svar, states, nu = Date.now(), tz) {
  const ut = [], idag = delar(nu, tz).dag;
  for (const [id, rad] of Object.entries(svar || {})) {
    const D = DOM[id.split(".")[0]]; if (!D || !rad || rad.length < 2) continue;
    const arr = rad.map(post), forsta = midnatt(delar(arr[0].u, tz).dag + DYGN + 3600e3);   // första hela dygnet med historik
    const dagar = []; for (let d = forsta; d < idag; d = midnatt(d + DYGN + 3600e3)) dagar.push(d);   // +1 h: sommartid
    if (dagar.length < 5) continue;
    const helg = (d) => [0, 6].includes(new Date(d).getDay());
    const G = { alla: dagar, vardag: dagar.filter((d) => !helg(d)), helg: dagar.filter(helg) };
    for (const [typ, till, fran] of [["pa", D[0], D[1]], ["av", D[1], D[0]]]) {
      // byte från senaste STABILA läge (opening/closing hoppas över; unavailable/unknown nollställer)
      const hand = []; let forra = null;
      for (const p of arr) {
        if (p.s === till && forra === fran) { const x = delar(p.t, tz); if (x.dag < idag) hand.push(x); }
        if (p.s === D[0] || p.s === D[1]) forra = p.s; else if (p.s === "unavailable" || p.s === "unknown") forra = null;
      }
      if (hand.length < 3) continue;
      const alla = hittaVana(hand, G.alla, "alla");
      const vanor = alla ? [alla] : [hittaVana(hand, G.vardag, "vardag"), hittaVana(hand, G.helg, "helg")].filter(Boolean);
      for (const v of vanor) ut.push(Object.assign(v, { ent: id, ents: [id], typ, namn: namnPa({ states }, id) }));
    }
  }
  return slaIhop(ut).sort((a, b) => b.n / b.av - a.n / a.av || b.ents.length - a.ents.length || a.tid - b.tid);
}
// samma domän, händelse och dagar inom 10 min = ett förslag för alla (t.ex. utebelysningen släcks 23:00) – en automation, inte tjugo
const FLER = { light: ["lampa", "lampor"], switch: ["brytare", "brytare"], fan: ["fläkt", "fläktar"], cover: ["port/gardin", "portar/gardiner"] };
function slaIhop(lista) {
  const per = new Map();
  for (const f of lista) { const k = `${f.ent.split(".")[0]}|${f.typ}|${f.grupp}`; if (!per.has(k)) per.set(k, []); per.get(k).push(f); }
  const ut = [];
  for (const l of per.values()) {
    l.sort((a, b) => a.tid - b.tid);
    let klunga = [];
    const tom = () => {
      if (!klunga.length) return;
      const f0 = klunga[0], n = klunga.length, dom = f0.ent.split(".")[0], ents = klunga.map((f) => f.ent).sort();
      ut.push(Object.assign({}, f0, { ents, ent: ents[0], tid: avrunda(klunga[Math.floor(n / 2)].tid), n: Math.min(...klunga.map((f) => f.n)), av: Math.max(...klunga.map((f) => f.av)),
        fran: Math.min(...klunga.map((f) => f.fran)), till: Math.max(...klunga.map((f) => f.till)), namnLista: klunga.map((f) => f.namn),
        namn: n === 1 ? f0.namn : `${f0.namn} och ${n - 1} ${FLER[dom][n - 1 === 1 ? 0 : 1]} till`, nyckel: `${f0.typ}|${f0.grupp}|${ents.join(",")}` }));
      klunga = [];
    };
    for (const f of l) { if (klunga.length && f.tid - klunga[0].tid > 10) tom(); klunga.push(f); }
    tom();
  }
  return ut;
}

export const text = (f) => { const D = DOM[f.ent.split(".")[0]]; return `${f.namn} ${D[f.typ === "pa" ? 2 : 3]} ${GRUPP[f.grupp][0]} kl. ${kl(f.tid)}`; };
const detalj = (f) => `${f.ents.length > 1 ? "minst " : ""}${f.n} av ${f.av} ${GRUPP[f.grupp][1]}, ${f.fran === f.till ? `kl. ${kl(f.fran)}` : `mellan ${kl(f.fran)} och ${kl(f.till)}`}`;
const vilka = (f) => (f.ents.length > 1 ? `: ${f.namnLista.slice(0, 5).join(", ")}${f.ents.length > 5 ? " …" : ""}` : "");

// automationen i HA:s format (ny syntax från 2024.10: triggers/trigger/action, äldre: trigger/platform/service)
export function automation(f, version) {
  const [ar, man] = String(version || "2099.1").split(".").map(Number), ny = ar > 2024 || (ar === 2024 && man >= 10);
  const D = DOM[f.ent.split(".")[0]], dom = f.ent.split(".")[0], tjanst = `${dom}.${D[f.typ === "pa" ? 4 : 5]}`;
  const cfg = { alias: text(f), description: `Föreslagen av Huset 3D ur historiken: ${detalj(f)} (${HISTORIK_DYGN} dygn).` };
  cfg[ny ? "triggers" : "trigger"] = [ny ? { trigger: "time", at: kl(f.tid) + ":00" } : { platform: "time", at: kl(f.tid) + ":00" }];
  cfg[ny ? "conditions" : "condition"] = VECKA[f.grupp] ? [{ condition: "time", weekday: VECKA[f.grupp] }] : [];
  cfg[ny ? "actions" : "action"] = [Object.assign(ny ? { action: tjanst } : { service: tjanst }, { target: { entity_id: f.ents.length > 1 ? f.ents : f.ent } })];
  cfg.mode = "single";
  return cfg;
}
// enkel YAML för just den här formen (strängar som JSON = giltig YAML)
export function yaml(v, ind = "") {
  if (Array.isArray(v)) return v.length ? v.map((x) => (x && typeof x === "object" ? `${ind}- ${yaml(x, ind + "  ").trimStart()}` : `${ind}- ${JSON.stringify(x)}`)).join("\n") : "[]";
  return Object.entries(v).map(([k, x]) => {
    if (Array.isArray(x)) return x.length ? `${ind}${k}:\n${yaml(x, ind + "  ")}` : `${ind}${k}: []`;
    if (x && typeof x === "object") return `${ind}${k}:\n${yaml(x, ind + "  ")}`;
    return `${ind}${k}: ${typeof x === "string" ? JSON.stringify(x) : x}`;
  }).join("\n");
}

// HA:s redigerare: navigera till "ny automation" och lägg in konfigurationen i redigeraren (som klistra in). Inget sparas.
function djup(rot, tag, n = 0) {
  const s = rot.shadowRoot || rot, f = s.querySelector(tag); if (f || n > 14) return f;
  for (const el of s.querySelectorAll("*")) if (el.shadowRoot) { const r = djup(el, tag, n + 1); if (r) return r; }
  return null;
}
async function oppnaRedigerare(cfg) {
  const ha = document.querySelector("home-assistant"); if (!ha) return "ingen";
  const fran = location.pathname + location.search;
  history.pushState(null, "", "/config/automation/edit/new");
  window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 150));
    const ed = djup(ha, "ha-automation-editor");
    if (ed && !ed.automationId && ed._config) {
      ed._config = JSON.parse(JSON.stringify(cfg)); ed._dirty = true; if (ed.requestUpdate) ed.requestUpdate();
      await new Promise((r) => setTimeout(r, 50));
      const c = ed._config; if (c && (c.triggers || c.trigger)) return "ok";
      break;
    }
  }
  // tillbaka dit vi var – ingen kvarlämnad tom redigerare i historiken
  if (location.pathname.startsWith("/config/automation/edit/new")) { history.replaceState(null, "", fran); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: true } })); }
  return "fel";
}
function toast(meddelande) {
  const ha = document.querySelector("home-assistant");
  if (ha) ha.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: meddelande, duration: 10000 }, bubbles: true, composed: true }));
}

export default {
  start(ctx) {
    this.k = ctx.kort; this.lista = []; this.dolda = lasDolda(); this.status = ""; this.yamlFor = null;
    this.rad = this.k._ovRad("monster");
    this.rad.innerHTML = `${IKON}<span class="ovt" role="status"></span><button type="button" data-act="leta">Leta igen</button><div class="ovlista" data-vikt></div>`;
    this.el = { t: this.rad.querySelector(".ovt"), lista: this.rad.querySelector(".ovlista"), leta: this.rad.querySelector('[data-act="leta"]') };
    this.oppna = this.k._ovVik(this.rad, "Förslag", this.el.lista);
    this.rad.addEventListener("click", (e) => this.klick(e));
    this.leta();
  },
  async leta() {
    const k = this.k, live = k._hassLive || k._hass;
    if (!live || !live.callWS || !live.states) { clearTimeout(this.vt); this.vt = setTimeout(() => this.leta(), 1000); return; }
    const nr = (this.nr || 0) + 1; this.nr = nr;
    // ljusgrupper (attributet entity_id) räknas inte – medlemmarna finns redan med
    const ids = Object.keys(live.states).filter((id) => DOM[id.split(".")[0]] && !Array.isArray(live.states[id].attributes && live.states[id].attributes.entity_id)
      && !(live.entities && live.entities[id] && (live.entities[id].entity_category || live.entities[id].hidden)));
    this.status = "Letar vanor i historiken … (några sekunder)"; this.el.lista.setAttribute("aria-busy", "true"); this.el.leta.disabled = true; this.rita();
    try {
      const nu = Date.now(), svar = ids.length ? await hamtaHistorik(live, ids, midnatt(nu - HISTORIK_DYGN * DYGN), nu, false) : {};
      if (nr !== this.nr) return;
      this.lista = forslag(svar, live.states, nu, live.config && live.config.time_zone);
      await this.redanAutomation(live);
      if (nr !== this.nr) return;
      this.status = "";
    } catch (e) {
      if (nr !== this.nr) return;
      console.warn("sg-hus-3d: Mönster – historiken", e);
      this.lista = []; this.status = "Kunde inte hämta historiken ur HA. Försök igen med Leta igen.";
    } finally { if (nr === this.nr) { this.el.lista.removeAttribute("aria-busy"); this.el.leta.disabled = false; } }
    this.rita();
  },
  // finns entiteten redan i en automation? (HA:s search/related, bara admin) – visas som upplysning, förslaget finns kvar
  async redanAutomation(live) {
    const per = new Map(), L = this.lista.slice(0, 30);   // alla enheter i förslagen, varje enhet frågas en gång
    for (const f of L) for (const id of f.ents) if (!per.has(id)) per.set(id, null);
    await Promise.all([...per.keys()].map(async (id) => {
      try { const r = await live.callWS({ type: "search/related", item_type: "entity", item_id: id }); per.set(id, (r && r.automation) || []); } catch (e) { per.set(id, []); }
    }));
    for (const f of L) f.auto = [...new Set(f.ents.flatMap((id) => per.get(id) || []))];
  },
  synliga() { return this.lista.filter((f) => !this.dolda.has(f.nyckel)).slice(0, MAX_FORSLAG); },
  rita() {
    const L = this.synliga(), dolda = this.lista.length - this.lista.filter((f) => !this.dolda.has(f.nyckel)).length, live = this.k._hassLive || this.k._hass;
    this.el.t.innerHTML = this.status ? esc(this.status)
      : `<b>Mönster:</b> ${L.length ? `${L.length} ${L.length === 1 ? "vana" : "vanor"} som kan bli automationer` : "inga tydliga vanor de senaste två veckorna"}${dolda ? ` <span class="ovs">(${dolda} dolda)</span>` : ""}`;
    const rader = L.map((f) => {
      const auto = (f.auto || []).map((a) => namnPa(live, a));
      return `<li><button type="button" class="ovpost" data-act="visa" data-n="${esc(f.nyckel)}" aria-describedby="sgm-visa">${esc(text(f))}<span class="kat">${esc(detalj(f) + vilka(f))}${auto.length ? ` · finns redan i: ${esc(auto.slice(0, 2).join(", "))}${auto.length > 2 ? " …" : ""}` : ""}</span></button>`
        + `<button type="button" data-act="gor" data-n="${esc(f.nyckel)}" aria-label="Gör automation: ${esc(text(f))}">Gör automation</button>`
        + `<button type="button" data-act="dolj" data-n="${esc(f.nyckel)}" aria-label="Dölj förslaget ${esc(text(f))}">Dölj</button></li>`;
    }).join("");
    const y = this.yamlFor && this.lista.find((f) => f.nyckel === this.yamlFor);
    this.el.lista.innerHTML = (rader ? `<span id="sgm-visa" hidden>Visar enheten i 3D</span><ul>${rader}</ul>` : "")
      + (y ? `<div class="ovform" style="grid-template-columns:1fr"><label for="sgmyaml">YAML för "${esc(text(y))}" – klistra in i HA: Automationer → Skapa → ⋮ → Redigera i YAML</label><textarea id="sgmyaml" readonly rows="12" style="font:12px monospace;width:100%;box-sizing:border-box;background:var(--sg-kontroll);color:var(--sg-text-2);border:1px solid var(--sg-kant);border-radius:var(--sg-r)">${esc(yaml(automation(y, live && live.config && live.config.version)))}</textarea><button type="button" data-act="kopiera">Kopiera YAML</button></div>` : "")
      + (dolda ? `<button type="button" class="tidfler" data-act="visadolda">Visa dolda förslag igen (${dolda})</button>` : "")
      + `<p class="ovs" style="margin:6px 0 0">Räknat ur ${HISTORIK_DYGN} dygns historik: samma tid (±${FONSTER} min) minst ${Math.round(ANDEL * 100)} % av dagarna. Inget sparas förrän du sparar i HA.</p>`;
  },
  async klick(e) {
    const b = e.target.closest("button[data-act]"); if (!b || !this.rad.contains(b)) return;
    e.stopPropagation();
    const k = this.k, f = this.lista.find((x) => x.nyckel === b.dataset.n), live = k._hassLive || k._hass;
    if (b.dataset.act === "leta") return this.leta();
    if (b.dataset.act === "visa" && f) {   // som Hitta: första enheten med plats, taket av inne, lampan markerad
      const id = f.ents.find((x) => k._entPunkt(x)), p = id && k._entPunkt(id);
      if (!p) { this.el.t.textContent = `${f.ents.length > 1 ? "De här enheterna" : f.namn} har ingen plats i 3D än.`; return; }
      if (k._rumVid(p.x, p.z) && k._visning !== 1) k._sattVisning(1, !k._utanRorelse());
      k._flygTill(p.x, p.z, 9); if (id.startsWith("light.") && k._markeraLampa) k._markeraLampa(id);
      return;
    }
    if (b.dataset.act === "dolj" && f) { this.dolda.add(f.nyckel); sparaDolda(this.dolda); if (this.yamlFor === f.nyckel) this.yamlFor = null; this.rita(); this.fokus('[data-act="leta"]'); return; }
    if (b.dataset.act === "visadolda") { this.dolda.clear(); sparaDolda(this.dolda); this.rita(); this.fokus('[data-act="visa"]') || this.fokus('[data-act="leta"]'); return; }
    if (b.dataset.act === "kopiera") { const t = this.el.lista.querySelector("textarea"); try { await navigator.clipboard.writeText(t.value); b.textContent = "Kopierad ✓"; this.el.t.textContent = "YAML är kopierad till urklipp."; } catch (x) { t.focus(); t.select(); b.textContent = "Markerad – tryck Ctrl+C"; this.el.t.textContent = "YAML är markerad – tryck Ctrl+C för att kopiera."; } return; }
    if (b.dataset.act === "gor" && f) {
      const cfg = automation(f, live && live.config && live.config.version), y = yaml(cfg);
      if (live && live.demo || !document.querySelector("home-assistant")) { this.yamlFor = f.nyckel; this.rita(); this.fokus("textarea"); return; }   // utanför HA: visa YAML
      if (this.upptagen) return;
      this.upptagen = true; b.disabled = true; b.setAttribute("aria-busy", "true"); this.el.t.textContent = "Öppnar HA:s automationsredigerare …";
      try { await navigator.clipboard.writeText(y); } catch (x) {}
      let r = "fel"; try { r = await oppnaRedigerare(cfg); } finally { this.upptagen = false; if (b.isConnected) { b.disabled = false; b.removeAttribute("aria-busy"); } }
      if (r === "ok") toast(`Förslaget ligger i redigeraren – kontrollera och tryck Spara. (YAML är också kopierad.)`);
      else toast("Kunde inte fylla i redigeraren i den här HA-versionen. YAML är kopierad: ⋮ → Redigera i YAML → klistra in.");
    }
  },
  fokus(sel) { const el = this.rad.querySelector(sel); if (el) el.focus(); return !!el; },
  stopp() { clearTimeout(this.vt); this.nr = (this.nr || 0) + 1; if (this.k) this.k._ovTaBort("monster"); },
};
