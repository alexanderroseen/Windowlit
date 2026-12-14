// Hitta (GENOMGANG #8): sök rum, föremål, enheter och personer → kameran flyger dit och markerar.
// Kärnan (kandidater, sok, ga) och fältet HittaFalt delas med Barnvaktspanelen (fn/barnvakt.js) – en sökning i hela kortet.
// Bara visning: lås, kameror, larm, portar och personer som profilen spärrar (kort.profilTillater) visas inte.
import { esc } from "../oversikt.js";


export const HITTA_CSS = `.hittaf{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .hittaf input[type=search]{font:inherit;font-size:var(--sg-fs);min-height:44px;box-sizing:border-box;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);padding:0 10px;flex:1 1 200px;max-width:360px;min-width:0}
  .hittaf input[type=search]::placeholder{color:var(--sg-text-3)}
  .hittaf input:focus-visible,.hittaf button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .hittaf .hres{flex:1 1 100%;display:flex;flex-direction:column;gap:6px}
  .hittaf .hres:empty{display:none}
  .hittaf .hgrp{margin:4px 0 0;font-size:var(--sg-fs-s);font-weight:600;color:var(--sg-text-2)}
  .hittaf ul{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}
  .hittaf ul button{min-height:44px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);padding:0 12px;text-align:left}
  .hittaf ul button small{font-size:var(--sg-fs-s);color:var(--sg-text-2);margin-left:6px}
  .hittaf .hstat{flex:1 1 100%;margin:0;font-size:var(--sg-fs);color:var(--sg-text-2);min-height:0}
  .hittaf .hstat:empty{display:none}`;

// byggdelar och delar av föremål ("Kök frys handtag", "Utekök golv plattor") är inget man letar efter
const DEL = /(^|\s)(golv|plattor|tegel|staket|skiva|handtag|list|ben|karm|ram|sockel|vägg|vagg|tak|bank|kant|stolpe|regel|panel|fot|lock)(\s|\d|$)/i;
const TYP = { light: "lampa", switch: "brytare", fan: "fläkt", cover: "port/gardin", lock: "lås", binary_sensor: "givare", sensor: "givare",
  climate: "värme", media_player: "spelare", camera: "kamera", vacuum: "robot", lawn_mower: "robot", alarm_control_panel: "larm", person: "person" };
// sökning är bara visning: övriga givare och lampor får alla hitta, men var lås, kameror, larm, portar och personer finns följer profilen
const KANSLIG = new Set(["lock", "camera", "alarm_control_panel", "cover", "person"]);
const SENSOR_KLASS = ["temperature", "humidity", "carbon_dioxide", "power"];   // övriga sensorer (batteri, signal …) är brus i en sökning
const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const PERSON = { home: "hemma", not_home: "borta", unknown: "okänt", unavailable: "okänt" };

export function kandidater(k) {
  const h = k._hass, sig = `${Object.keys((h && h.states) || {}).length}|${!!k._entByggd}|${k.profilTillater("lock.x")}${k.profilTillater("person.x")}${k.profilTillater("switch.x")}|${k.arAdmin()}`;
  if (k._hittaKand && k._hittaKand.sig === sig) return k._hittaKand.lista;
  const lista = [...(k._data.rumgrupper || []).map((g) => ({ typ: "rum", id: g.id, nm: g.namn, etikett: "rum" }))];
  const per = new Map(), saker = new Set();
  for (const n of new Set([...Object.keys(k._meshPerNamn || {}), ...k._objBox().keys()])) {
    if (!k._arForemal(n)) continue;
    const sak = k._tomtsak(n);   // R6: hela förrådet, inte varje bräda
    if (sak) { if (!saker.has(sak)) { saker.add(sak); lista.push({ typ: "foremal", id: n, nm: k._foremalNamn(sak), etikett: "föremål" }); } continue; }
    const nm = k._foremalNamn(n); if (!nm) continue;
    const x = per.get(nm) || { nm, n, antal: 0 }; x.antal++; per.set(nm, x);
  }
  for (const x of per.values()) if (x.antal <= 2 && !DEL.test(x.nm) && ![...per.keys()].some((m) => m !== x.nm && x.nm.startsWith(m + " "))) lista.push({ typ: "foremal", id: x.n, nm: x.nm, etikett: "föremål" });
  if (h && h.states) {
    let ank = {}; try { ank = k._entAnkare(); } catch (e) { k._fel("hitta: ankare", e); }
    const finns = new Set(lista.map((x) => norm(x.nm)));
    for (const [id, st] of Object.entries(h.states)) {
      const dom = id.split(".")[0]; if (!TYP[dom] || (KANSLIG.has(dom) && !k.profilTillater(id))) continue;
      if (dom === "sensor" && !SENSOR_KLASS.includes(st.attributes.device_class)) continue;
      const nm = String(st.attributes.friendly_name || id).trim();
      if (dom === "person") { lista.push({ typ: "person", id, nm, etikett: "person" }); continue; }
      if (!(ank[id] || (k._entMesh && k._entMesh.has(id)) || k._entRum(id))) continue;   // ingen plats i huset
      if (finns.has(norm(nm))) continue;
      lista.push({ typ: "ent", id, nm, etikett: TYP[dom] });
    }
  }
  k._hittaKand = { sig, lista };
  return lista;
}

// rangordning: början av namnet > början av ett ord > någonstans; vid lika: exakt tecken (å/ä/ö) före, sedan rum före annat (NAV-N3b)
export function sok(k, q, max = 8) {
  const n = norm(q).trim(); if (n.length < 2) return [];
  const ex = String(q).toLowerCase().trim(), e = (x) => (String(x.nm || "").toLowerCase().includes(ex) ? 0 : 1);   // "kö" → Kök före Kontor
  const p = (x) => { const t = norm(x.nm); return t.startsWith(n) ? 0 : (" " + t).includes(" " + n) ? 1 : t.includes(n) ? 2 : 9; };
  return kandidater(k).map((x) => [p(x), x]).filter(([v]) => v < 9)
    .sort((a, b) => a[0] - b[0] || e(a[1]) - e(b[1]) || (a[1].typ === "rum" ? 0 : 1) - (b[1].typ === "rum" ? 0 : 1) || a[1].nm.localeCompare(b[1].nm, "sv"))
    .slice(0, max).map(([, x]) => x);
}

// flyger dit och markerar; returnerar texten till statusraden
export function ga(k, x) {
  const flyg = (c, dist) => { if (k._rumVid(c.x, c.z) && k._visning !== 1) k._sattVisning(1, !k._utanRorelse()); k._flygTill(c.x, c.z, dist); };
  const var_ = (c) => { const r = c && k._rumVid(c.x, c.z); return r && r.namn ? ` finns i ${r.namn.toLowerCase()}` : ""; };
  if (x.typ === "rum") { k._valjGrupp(x.id, true); return `Visar ${x.nm}.`; }
  if (x.typ === "person") {
    const st = k._hass && k._hass.states[x.id]; if (!st) return `${x.nm}: okänt.`;
    const d = st.last_changed ? new Date(st.last_changed) : null, idag = d && d.toDateString() === new Date().toDateString();
    const nar = !d ? "" : (idag ? "" : d.toLocaleDateString("sv-SE", { day: "numeric", month: "short" }) + " ") + d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
    return `${x.nm} är ${PERSON[st.state] || `i ${st.state}`}${nar ? ` (sedan ${nar})` : ""}.`;
  }
  if (x.typ === "foremal") {
    const bx = k._sakBox(x.id), c = bx && bx.getCenter(k._cam.position.clone()); if (!c) return `Hittar inte ${x.nm} i huset.`;
    flyg(c, 5); k._markera("vald", x.id, k._tomtsak(x.id) ? bx.clone().expandByScalar(0.05) : undefined); k._ritaNu();
    return `${x.nm}${var_(c)}. Markerad i 3D.`;
  }
  const c = k._entPunkt(x.id); if (!c) return `Hittar inte ${x.nm} i huset.`;
  flyg(c, 6);
  let mark = true;
  if (k._entMesh && k._entMesh.has(x.id) && k._entMesh.get(x.id).visible) k._visaEnt(x.id);
  else if (x.id.startsWith("light.")) k._markeraLampa(x.id);
  else mark = false;   // utan symbol på kartan finns inget att markera – kameran visar platsen
  k._ritaNu();
  return `${x.nm}${var_(c)}.${mark ? " Markerad i 3D." : " Kameran visar platsen."}`;
}

// sökfältet med träffar och statusrad; samma i Sök i bilden (fn/sok.js) och i Barnvaktspanelen.
// grupper: träffarna under rubriker (Rum, Saker, Lampor …) som i Google Maps; forslag: tom ruta visar rummen som förslag.
// Pil ned från rutan går till första träffen, pilarna flyttar mellan träffarna, pil upp från den första tillbaka till rutan.
const GRUPP = { rum: "Rum", "föremål": "Saker", lampa: "Lampor", givare: "Givare", brytare: "Brytare", person: "Personer", kamera: "Kameror", robot: "Robotar" };
export class HittaFalt {
  constructor(k, el, { id = "hitta-sok", etikett = "Hitta", exempel = "t.ex. kök, brandvarnare, frys", grupper = false, forslag = false } = {}) {
    this.k = k; this.el = el; this.traffar = []; this.q = ""; this.grupper = grupper; this.forslag = forslag;
    el.classList.add("hittaf");
    el.innerHTML = `<label for="${id}" class="dolt">${esc(etikett)}</label><input id="${id}" type="search" placeholder="${esc(exempel)}" autocomplete="off" enterkeyhint="search">
      <div class="hres"></div><p class="hstat" role="status" aria-live="polite"></p>`;
    this.inp = el.querySelector("input"); this.ul = el.querySelector(".hres"); this.stat = el.querySelector(".hstat");
    this.inp.addEventListener("input", () => { this.q = this.inp.value; this.rita(); });
    this.inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && this.traffar[0] && this.q.trim().length >= 2) { e.preventDefault(); this.valj(0); }
      else if (e.key === "Escape" && this.inp.value) { e.stopPropagation(); this.inp.value = this.q = ""; this.rita(); }
    });
    el.addEventListener("keydown", (e) => {
      const steg = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!steg) return;
      const alla = [...this.ul.querySelectorAll("button[data-i]")]; if (!alla.length) return;
      const i = e.target === this.inp ? -1 : alla.indexOf(e.target); if (i < 0 && e.target !== this.inp) return;
      e.preventDefault();
      const n = i + steg; (n < 0 ? this.inp : alla[Math.min(n, alla.length - 1)]).focus();
    });
    this.ul.addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (b) this.valj(Number(b.dataset.i)); });
    if (forslag) this.rita();
  }
  rita() {
    let t = []; const kort = this.q.trim().length < 2;
    try { t = kort ? (this.forslag ? kandidater(this.k).filter((x) => x.typ === "rum") : []) : sok(this.k, this.q, this.grupper ? 12 : 8); } catch (e) { this.k._fel("hitta", e); }
    this.traffar = t;
    const knapp = (x) => `<li><button type="button" data-i="${t.indexOf(x)}">${esc(x.nm)}${this.grupper ? "" : `<small>${esc(x.etikett)}</small>`}</button></li>`;
    if (!t.length) this.ul.innerHTML = "";
    else if (!this.grupper) this.ul.innerHTML = `<ul aria-label="Träffar">${t.map(knapp).join("")}</ul>`;
    else {
      const g = new Map(); for (const x of t) { const n = kort ? "Förslag: rum" : GRUPP[x.etikett] || x.etikett[0].toUpperCase() + x.etikett.slice(1); (g.get(n) || g.set(n, []).get(n)).push(x); }
      this.ul.innerHTML = [...g].map(([n, xs]) => `<h3 class="hgrp">${esc(n)}</h3><ul aria-label="${esc(n)}">${xs.map(knapp).join("")}</ul>`).join("");
    }
    this.stat.textContent = kort ? "" : t.length ? `${t.length} ${t.length === 1 ? "träff" : "träffar"}.` : "Inget hittades. Prova ett annat ord, till exempel ett rum.";
  }
  valj(i) {
    const x = this.traffar[i]; if (!x) return;
    let txt; try { txt = ga(this.k, x); } catch (e) { this.k._fel("hitta: gå dit", e); txt = `Kunde inte visa ${x.nm}.`; }
    this.stat.textContent = txt;
    this.k._meddelande(txt); clearTimeout(this.medT); this.medT = setTimeout(() => this.k._meddelande(""), 4000);
  }
  stopp() { clearTimeout(this.medT); }
}

// NAV N3: verktyget hitta har ingen egen rad längre – det är knappen Sök i bilden (fn/sok.js), som visas när verktyget är tillåtet
export default {
  start(ctx) { this.k = ctx.kort; if (this.k._sokPanel) this.k._sokPanel.synka(); },
  stopp() {
    if (this.k) { this.k._markera && this.k._markera("vald", null); if (this.k._sokPanel) this.k._sokPanel.synka(); }
  },
};
