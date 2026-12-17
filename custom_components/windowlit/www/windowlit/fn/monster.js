// Mönster → automation (GENOMGANG #5, lärande schema): letar vanor i HA:s historik (samma hämtning som Tidsresan, fn/tid.js) –
// "Hallampan tänds vardagar 06:40 (9 av 9 vardagar)" – och öppnar HA:s automationsredigerare förifylld. Inget sparas förrän
// ägaren trycker Spara i HA. Bara admin (funktioner.js admin: true). Sanning: historiken. Härlett: förslagen (räknas om vid start/Leta igen).
// Dolda förslag sparas per webbläsare (localStorage, bekvämlighet – går att visa igen).
import { esc, nameOn } from "../oversikt.js";
import { retrieveHistoryLog, entry, HISTORY_LOG_FULL_DAY } from "./tid.js";

const MIN = 60e3, FULL_DAY = 24 * 60 * MIN;
const WINDOW_PANE = 20;            // minuter åt varje håll som räknas som "samma tid"
const SHARE = 0.7;             // minst 70 % av dagarna i gruppen
const LEAST = { alla: 5, weekday: 4, weekend: 3 };
const MAX_SUGGESTION = 12;
const HIDDEN_ONES = "sg_monster_dolda";
// domän → [på-läge, av-läge, verb på, verb av, tjänst på, tjänst av]
const DOM = {
  light: ["on", "off", "tänds", "släcks", "turn_on", "turn_off"],
  switch: ["on", "off", "slås på", "stängs av", "turn_on", "turn_off"],
  fan: ["on", "off", "slås på", "stängs av", "turn_on", "turn_off"],
  cover: ["open", "closed", "öppnas", "stängs", "open_cover", "close_cover"],
};
const GROUP = { alla: ["varje dag", "dagar"], weekday: ["vardagar", "vardagar"], weekend: ["helger", "helgdagar"] };
const WEEK = { alla: null, weekday: ["mon", "tue", "wed", "thu", "free"], weekend: ["sat", "sun"] };
const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16m-.5 3v5.4l4.3 2.6.8-1.3-3.6-2.1V7zM4 4l2 2-1.4 1.4-2-2z"/></svg>';
const roundTo = (m) => Math.min(1435, Math.max(0, Math.round(m / 5) * 5));   // 5 min, aldrig över midnatt (23:58 → 23:55, inte nästa dygn)
const spacing = (a, b) => { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); };   // minuter, runt midnatt
// tid → { dag: lokal midnatt för datumet i HA:s tidszon (ms), m: minut på dygnet } – sommartid och HA:s tidszon (automationens "at" gäller där)
const fmtCache = {};
function parts(t, tz) {
  let f = tz && fmtCache[tz];
  if (tz && f === undefined) { try { f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }); } catch (e) { f = null; } fmtCache[tz] = f; }
  if (f) { const p = {}; for (const x of f.formatToParts(new Date(t))) p[x.type] = +x.value; return { day: new Date(p.year, p.month - 1, p.day).getTime(), m: (p.hour % 24) * 60 + p.minute }; }
  const d = new Date(t); return { day: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), m: d.getHours() * 60 + d.getMinutes() };
}
const kl = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const midnight = (t) => new Date(t).setHours(0, 0, 0, 0);
const readHiddenOnes = () => { try { return new Set(JSON.parse(localStorage.getItem(HIDDEN_ONES) || "[]").map((k) => k.replace(/^pa\|/, "turnedOn|").replace(/^av\|/, "of|").replace("|vardag|", "|weekday|").replace("|helg|", "|weekend|"))); } catch (e) { return new Set(); } };
const saveHiddenOnes = (s) => { try { localStorage.setItem(HIDDEN_ONES, JSON.stringify([...s])); } catch (e) {} };

// händelser [{ dag (midnatt ms), m (minut på dygnet) }] → bästa tiden i gruppens dagar (null = ingen vana)
export function findHabit(events, days, group) {
  const set = new Set(days), h = events.filter((e) => set.has(e.day)), of = days.length;
  let bestOf = null;
  for (const c of h) {
    const per = new Map();   // dag → tiden uttryckt nära c (kan gå under 0 eller över 1440 runt midnatt)
    for (const e of h) {
      const d = spacing(e.m, c.m); if (d > WINDOW_PANE) continue;
      const m = c.m + ((((e.m - c.m) % 1440) + 1440 + 720) % 1440 - 720);
      if (!per.has(e.day) || d < Math.abs(per.get(e.day) - c.m)) per.set(e.day, m);
    }
    const v = [...per.values()].sort((a, b) => a - b), spanWidth = v[v.length - 1] - v[0];
    if (!bestOf || v.length > bestOf.n || (v.length === bestOf.n && spanWidth < bestOf.spanWidth)) bestOf = { n: v.length, spanWidth, v };
  }
  if (!bestOf || bestOf.n < LEAST[group] || bestOf.n / of < SHARE) return null;
  const median = bestOf.v[Math.floor(bestOf.v.length / 2)];
  const norm = (m) => ((m % 1440) + 1440) % 1440;
  return { group, n: bestOf.n, of, time: roundTo(norm(median)), from: norm(bestOf.v[0]), to: norm(bestOf.v[bestOf.v.length - 1]) };
}

// historiken (HA:s komprimerade svar) → förslag. nu = analysens slut; bara hela dygn räknas.
export function suggestion(reply, states, now = Date.now(), tz) {
  const out = [], today = parts(now, tz).day;
  for (const [id, rad] of Object.entries(reply || {})) {
    const D = DOM[id.split(".")[0]]; if (!D || !rad || rad.length < 2) continue;
    const arr = rad.map(entry), first = midnight(parts(arr[0].u, tz).day + FULL_DAY + 3600e3);   // första hela dygnet med historik
    const days = []; for (let d = first; d < today; d = midnight(d + FULL_DAY + 3600e3)) days.push(d);   // +1 h: sommartid
    if (days.length < 5) continue;
    const weekend = (d) => [0, 6].includes(new Date(d).getDay());
    const G = { alla: days, weekday: days.filter((d) => !weekend(d)), weekend: days.filter(weekend) };
    for (const [type, to, from] of [["turnedOn", D[0], D[1]], ["of", D[1], D[0]]]) {
      // byte från senaste STABILA läge (opening/closing hoppas över; unavailable/unknown nollställer)
      const hand = []; let previous = null;
      for (const p of arr) {
        if (p.s === to && previous === from) { const x = parts(p.t, tz); if (x.day < today) hand.push(x); }
        if (p.s === D[0] || p.s === D[1]) previous = p.s; else if (p.s === "unavailable" || p.s === "unknown") previous = null;
      }
      if (hand.length < 3) continue;
      const alla = findHabit(hand, G.alla, "alla");
      const habits = alla ? [alla] : [findHabit(hand, G.weekday, "weekday"), findHabit(hand, G.weekend, "weekend")].filter(Boolean);
      for (const v of habits) out.push(Object.assign(v, { ent: id, ents: [id], type, nameLabel: nameOn({ states }, id) }));
    }
  }
  return strikeTogether(out).sort((a, b) => b.n / b.of - a.n / a.of || b.ents.length - a.ents.length || a.time - b.time);
}
// samma domän, händelse och dagar inom 10 min = ett förslag för alla (t.ex. utebelysningen släcks 23:00) – en automation, inte tjugo
const MULTI = { light: ["lampItem", "lamps"], switch: ["breaker", "breaker"], fan: ["fläkt", "fläktar"], cover: ["port/gardin", "portar/gardiner"] };
function strikeTogether(itemList) {
  const per = new Map();
  for (const f of itemList) { const k = `${f.ent.split(".")[0]}|${f.type}|${f.group}`; if (!per.has(k)) per.set(k, []); per.get(k).push(f); }
  const out = [];
  for (const l of per.values()) {
    l.sort((a, b) => a.time - b.time);
    let cluster = [];
    const empty = () => {
      if (!cluster.length) return;
      const f0 = cluster[0], n = cluster.length, dom = f0.ent.split(".")[0], ents = cluster.map((f) => f.ent).sort();
      out.push(Object.assign({}, f0, { ents, ent: ents[0], time: roundTo(cluster[Math.floor(n / 2)].time), n: Math.min(...cluster.map((f) => f.n)), of: Math.max(...cluster.map((f) => f.of)),
        from: Math.min(...cluster.map((f) => f.from)), to: Math.max(...cluster.map((f) => f.to)), nameList: cluster.map((f) => f.nameLabel),
        nameLabel: n === 1 ? f0.nameLabel : `${f0.nameLabel} och ${n - 1} ${MULTI[dom][n - 1 === 1 ? 0 : 1]} till`, keyName: `${f0.type}|${f0.group}|${ents.join(",")}` }));
      cluster = [];
    };
    for (const f of l) { if (cluster.length && f.time - cluster[0].time > 10) empty(); cluster.push(f); }
    empty();
  }
  return out;
}

export const text = (f) => { const D = DOM[f.ent.split(".")[0]]; return `${f.nameLabel} ${D[f.type === "turnedOn" ? 2 : 3]} ${GROUP[f.group][0]} kl. ${kl(f.time)}`; };
const detail = (f) => `${f.ents.length > 1 ? "minst " : ""}${f.n} av ${f.of} ${GROUP[f.group][1]}, ${f.from === f.to ? `kl. ${kl(f.from)}` : `mellan ${kl(f.from)} och ${kl(f.to)}`}`;
const which = (f) => (f.ents.length > 1 ? `: ${f.nameList.slice(0, 5).join(", ")}${f.ents.length > 5 ? " …" : ""}` : "");

// automationen i HA:s format (ny syntax från 2024.10: triggers/trigger/action, äldre: trigger/platform/service)
export function automation(f, version) {
  const [isIt, man] = String(version || "2099.1").split(".").map(Number), fresh = isIt > 2024 || (isIt === 2024 && man >= 10);
  const D = DOM[f.ent.split(".")[0]], dom = f.ent.split(".")[0], service = `${dom}.${D[f.type === "turnedOn" ? 4 : 5]}`;
  const cfg = { alias: text(f), description: `Föreslagen av Huset 3D ur historiken: ${detail(f)} (${HISTORY_LOG_FULL_DAY} dygn).` };
  cfg[fresh ? "triggers" : "trigger"] = [fresh ? { trigger: "time", at: kl(f.time) + ":00" } : { platform: "time", at: kl(f.time) + ":00" }];
  cfg[fresh ? "conditions" : "condition"] = WEEK[f.group] ? [{ condition: "time", weekday: WEEK[f.group] }] : [];
  cfg[fresh ? "actions" : "action"] = [Object.assign(fresh ? { action: service } : { service: service }, { target: { entity_id: f.ents.length > 1 ? f.ents : f.ent } })];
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
function depth(rotation, tag, n = 0) {
  const s = rotation.shadowRoot || rotation, f = s.querySelector(tag); if (f || n > 14) return f;
  for (const el of s.querySelectorAll("*")) if (el.shadowRoot) { const r = depth(el, tag, n + 1); if (r) return r; }
  return null;
}
async function openUpEditor(cfg) {
  const ha = document.querySelector("home-assistant"); if (!ha) return "none";
  const from = location.pathname + location.search;
  history.pushState(null, "", "/config/automation/edit/new");
  window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 150));
    const ed = depth(ha, "ha-automation-editor");
    if (ed && !ed.automationId && ed._config) {
      ed._config = JSON.parse(JSON.stringify(cfg)); ed._dirty = true; if (ed.requestUpdate) ed.requestUpdate();
      await new Promise((r) => setTimeout(r, 50));
      const c = ed._config; if (c && (c.triggers || c.trigger)) return "ok";
      break;
    }
  }
  // tillbaka dit vi var – ingen kvarlämnad tom redigerare i historiken
  if (location.pathname.startsWith("/config/automation/edit/new")) { history.replaceState(null, "", from); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: true } })); }
  return "error";
}
function toast(message) {
  const ha = document.querySelector("home-assistant");
  if (ha) ha.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: message, duration: 10000 }, bubbles: true, composed: true }));
}

export default {
  start(ctx) {
    this.k = ctx.card; this.itemList = []; this.hiddenOnes = readHiddenOnes(); this.status = ""; this.yamlFor = null;
    this.rad = this.k._ovRow("pattern");
    this.rad.innerHTML = `${ICON}<span class="ovt" role="status"></span><button type="button" data-act="seek">Leta igen</button><div class="ovlista" data-vikt></div>`;
    this.el = { t: this.rad.querySelector(".ovt"), itemList: this.rad.querySelector(".ovlista"), seek: this.rad.querySelector('[data-act="seek"]') };
    this.openUp = this.k._ovFold(this.rad, "Förslag", this.el.itemList);
    this.rad.addEventListener("click", (e) => this.click(e));
    this.seek();
  },
  async seek() {
    const k = this.k, live = k._hassLive || k._hass;
    if (!live || !live.callWS || !live.states) { clearTimeout(this.vt); this.vt = setTimeout(() => this.seek(), 1000); return; }
    const nr = (this.nr || 0) + 1; this.nr = nr;
    // ljusgrupper (attributet entity_id) räknas inte – medlemmarna finns redan med
    const ids = Object.keys(live.states).filter((id) => DOM[id.split(".")[0]] && !Array.isArray(live.states[id].attributes && live.states[id].attributes.entity_id)
      && !(live.entities && live.entities[id] && (live.entities[id].entity_category || live.entities[id].hidden)));
    this.status = "Letar vanor i historiken … (några sekunder)"; this.el.itemList.setAttribute("aria-busy", "true"); this.el.seek.disabled = true; this.draw();
    try {
      const now = Date.now(), reply = ids.length ? await retrieveHistoryLog(live, ids, midnight(now - HISTORY_LOG_FULL_DAY * FULL_DAY), now, false) : {};
      if (nr !== this.nr) return;
      this.itemList = suggestion(reply, live.states, now, live.config && live.config.time_zone);
      await this.alreadyAutomation(live);
      if (nr !== this.nr) return;
      this.status = "";
    } catch (e) {
      if (nr !== this.nr) return;
      console.warn("sg-hus-3d: Mönster – historiken", e);
      this.itemList = []; this.status = "Kunde inte hämta historiken ur HA. Försök igen med Leta igen.";
    } finally { if (nr === this.nr) { this.el.itemList.removeAttribute("aria-busy"); this.el.seek.disabled = false; } }
    this.draw();
  },
  // finns entiteten redan i en automation? (HA:s search/related, bara admin) – visas som upplysning, förslaget finns kvar
  async alreadyAutomation(live) {
    const per = new Map(), L = this.itemList.slice(0, 30);   // alla enheter i förslagen, varje enhet frågas en gång
    for (const f of L) for (const id of f.ents) if (!per.has(id)) per.set(id, null);
    await Promise.all([...per.keys()].map(async (id) => {
      try { const r = await live.callWS({ type: "search/related", item_type: "entity", item_id: id }); per.set(id, (r && r.automation) || []); } catch (e) { per.set(id, []); }
    }));
    for (const f of L) f.auto = [...new Set(f.ents.flatMap((id) => per.get(id) || []))];
  },
  visibleOnes() { return this.itemList.filter((f) => !this.hiddenOnes.has(f.keyName)).slice(0, MAX_SUGGESTION); },
  draw() {
    const L = this.visibleOnes(), hiddenOnes = this.itemList.length - this.itemList.filter((f) => !this.hiddenOnes.has(f.keyName)).length, live = this.k._hassLive || this.k._hass;
    this.el.t.innerHTML = this.status ? esc(this.status)
      : `<b>Mönster:</b> ${L.length ? `${L.length} ${L.length === 1 ? "vana" : "vanor"} som kan bli automationer` : "inga tydliga vanor de senaste två veckorna"}${hiddenOnes ? ` <span class="ovs">(${hiddenOnes} dolda)</span>` : ""}`;
    const rows = L.map((f) => {
      const auto = (f.auto || []).map((a) => nameOn(live, a));
      return `<li><button type="button" class="ovpost" data-act="show" data-n="${esc(f.keyName)}" aria-describedby="sgm-visa">${esc(text(f))}<span class="kat">${esc(detail(f) + which(f))}${auto.length ? ` · finns redan i: ${esc(auto.slice(0, 2).join(", "))}${auto.length > 2 ? " …" : ""}` : ""}</span></button>`
        + `<button type="button" data-act="gor" data-n="${esc(f.keyName)}" aria-label="Gör automation: ${esc(text(f))}">Gör automation</button>`
        + `<button type="button" data-act="hide" data-n="${esc(f.keyName)}" aria-label="Dölj förslaget ${esc(text(f))}">Dölj</button></li>`;
    }).join("");
    const y = this.yamlFor && this.itemList.find((f) => f.keyName === this.yamlFor);
    this.el.itemList.innerHTML = (rows ? `<span id="sgm-visa" hidden>Visar enheten i 3D</span><ul>${rows}</ul>` : "")
      + (y ? `<div class="ovform" style="grid-template-columns:1fr"><label for="sgmyaml">YAML för "${esc(text(y))}" – klistra in i HA: Automationer → Skapa → ⋮ → Redigera i YAML</label><textarea id="sgmyaml" readonly rows="12" style="font:12px monospace;width:100%;box-sizing:border-box;background:var(--sg-kontroll);color:var(--sg-text-2);border:1px solid var(--sg-kant);border-radius:var(--sg-r)">${esc(yaml(automation(y, live && live.config && live.config.version)))}</textarea><button type="button" data-act="copy">Kopiera YAML</button></div>` : "")
      + (hiddenOnes ? `<button type="button" class="tidfler" data-act="visadolda">Visa dolda förslag igen (${hiddenOnes})</button>` : "")
      + `<p class="ovs" style="margin:6px 0 0">Räknat ur ${HISTORY_LOG_FULL_DAY} dygns historik: samma tid (±${WINDOW_PANE} min) minst ${Math.round(SHARE * 100)} % av dagarna. Inget sparas förrän du sparar i HA.</p>`;
  },
  async click(e) {
    const b = e.target.closest("button[data-act]"); if (!b || !this.rad.contains(b)) return;
    e.stopPropagation();
    const k = this.k, f = this.itemList.find((x) => x.keyName === b.dataset.n), live = k._hassLive || k._hass;
    if (b.dataset.act === "seek") return this.seek();
    if (b.dataset.act === "show" && f) {   // som Hitta: första enheten med plats, taket av inne, lampan markerad
      const id = f.ents.find((x) => k._entPoint(x)), p = id && k._entPoint(id);
      if (!p) { this.el.t.textContent = `${f.ents.length > 1 ? "De här enheterna" : f.nameLabel} har ingen plats i 3D än.`; return; }
      if (k._roomAt(p.x, p.z) && k._displayMode !== 1) k._assignDisplayMode(1, !k._withoutMotion());
      k._flyTo(p.x, p.z, 9); if (id.startsWith("light.") && k._highlightLampItem) k._highlightLampItem(id);
      return;
    }
    if (b.dataset.act === "hide" && f) { this.hiddenOnes.add(f.keyName); saveHiddenOnes(this.hiddenOnes); if (this.yamlFor === f.keyName) this.yamlFor = null; this.draw(); this.focus('[data-act="seek"]'); return; }
    if (b.dataset.act === "visadolda") { this.hiddenOnes.clear(); saveHiddenOnes(this.hiddenOnes); this.draw(); this.focus('[data-act="show"]') || this.focus('[data-act="seek"]'); return; }
    if (b.dataset.act === "copy") { const t = this.el.itemList.querySelector("textarea"); try { await navigator.clipboard.writeText(t.value); b.textContent = "Kopierad ✓"; this.el.t.textContent = "YAML är kopierad till urklipp."; } catch (x) { t.focus(); t.select(); b.textContent = "Markerad – tryck Ctrl+C"; this.el.t.textContent = "YAML är markerad – tryck Ctrl+C för att kopiera."; } return; }
    if (b.dataset.act === "gor" && f) {
      const cfg = automation(f, live && live.config && live.config.version), y = yaml(cfg);
      if (live && live.demo || !document.querySelector("home-assistant")) { this.yamlFor = f.keyName; this.draw(); this.focus("textarea"); return; }   // utanför HA: visa YAML
      if (this.busy) return;
      this.busy = true; b.disabled = true; b.setAttribute("aria-busy", "true"); this.el.t.textContent = "Öppnar HA:s automationsredigerare …";
      try { await navigator.clipboard.writeText(y); } catch (x) {}
      let r = "error"; try { r = await openUpEditor(cfg); } finally { this.busy = false; if (b.isConnected) { b.disabled = false; b.removeAttribute("aria-busy"); } }
      if (r === "ok") toast(`Förslaget ligger i redigeraren – kontrollera och tryck Spara. (YAML är också kopierad.)`);
      else toast("Kunde inte fylla i redigeraren i den här HA-versionen. YAML är kopierad: ⋮ → Redigera i YAML → klistra in.");
    }
  },
  focus(sel) { const el = this.rad.querySelector(sel); if (el) el.focus(); return !!el; },
  stop() { clearTimeout(this.vt); this.nr = (this.nr || 0) + 1; if (this.k) this.k._ovTakeAway("pattern"); },
};
