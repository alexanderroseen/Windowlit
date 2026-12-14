// LM-4: lampor i Inred – sök modell, längd, antal, höjd och koppling till en lampa i Home Assistant. Metoder i fn/foremal.js (this = modulen).
// Data och form: fn/lampbygge.js. Sökrutan: fn/lampsok.js. Kopplingen är valfri: utan den visas lampan släckt.
import * as THREE from "../three.module.min.js";
import { esc } from "../oversikt.js";
import { FM_ID, TYPER } from "./byggsats.js";
import { FAMILJER, formKalla } from "./lampmodeller.js";
import { LAMPFALT, MAX_LANGD, MAX_SEG, NIVAER, giltigtNr, standardHojd, standardMatt } from "./lampbygge.js";
import { hornLangd, hornNara, hornVarld } from "./lampbojd.js";
import { HORN } from "./lamphorn.js";   // LM-12, LM-15
import { prova, provaHtml, provaText } from "./provaljus.js";   // N15-25b
import { entSokHtml, entSokKoppla, formBild, hittaModell, kallaHtml, sokHtml, sokKoppla, sokStil } from "./lampsok.js";

const tal = (v) => String(Math.round(v * 100) / 100).replace(".", ","), lasTal = (el) => (String(el.value).trim() ? Number(String(el.value).replace(",", ".")) : NaN);
export const arLampa = (typ) => { const t = TYPER[typ]; return !!t && (!!t.lm || t.grupp === "Belysning"); };

export const LAMP = {
  ...HORN,
  // ---------- välja ----------
  lampValHtml(u) {
    const alla = Object.entries(TYPER).filter(([, t]) => t.lm), ute = ([, t]) => t.ute;
    const rad = (rub, l) => `<fieldset><legend>${rub}</legend><div class="fmtyp">${l.map(([id, t]) => `<button type="button" class="lmbild" data-fm="typ" data-v="${id}">${formBild(t.lm, null, 40)}${esc(t.namn)}</button>`).join("")}</div></fieldset>`;
    return `<h3 tabindex="-1">${u.ny ? "Lägg till lampa" : `Byt modell: ${esc(u.namn)}`}</h3>
      <p>Sök bland lampor från Govee och alla lampor som Zigbee2MQTT stödjer. Lampan behöver inte finnas i Home Assistant.</p>${sokHtml(this.lampSokt || "")}
      <p>Hittar du inte modellen? Välj den grundform som liknar mest.</p>${rad("Grundformer", alla.filter((x) => !ute(x)))}${rad("Grundformer ute", alla.filter(ute))}
      <div class="fmk"><button type="button" data-fm="avbryt">Avbryt</button></div>`;
  },
  lampSokKoppla() { sokStil(this.k.shadowRoot); sokKoppla(this.panel, (t) => { this.lampSokt = t; }); },
  lampAutoNamn(u) {   // namnet är modellens eller formens, inte användarens eget
    const fore = u.nr && hittaModell(u.nr);
    return u.namn === u.autoNamn || !!(fore && fore.namn.slice(0, 60) === u.namn) || !!(u.forraTyp && TYPER[u.forraTyp].namn === u.namn);
  },
  lampFyll(u) {   // en inläst post kan sakna antal och höjd: ta det som ritas
    const t = TYPER[u.typ]; if (!t || !t.lm) return;
    if (t.antal && !u.seg) u.seg = standardMatt(u.typ, u).seg;
    if (t.lage === "hojd" && !Number.isFinite(u.hojd)) u.hojd = Math.max(0, Math.round((u.y - this.golvUnder(u)) * 100));
  },
  valjLampa(nr) {
    const u = this.utkast, p = giltigtNr(nr) && hittaModell(nr); if (!u || !p) return false;
    const typ = "lm_" + p.fam, s = standardMatt(typ, p), namn = p.namn.slice(0, 60);
    if (!u.namn || this.lampAutoNamn(u)) u.namn = namn;
    if (u.forraTyp && !TYPER[u.forraTyp].lm) u.f = null;   // möbelns färger hör inte till lampan
    if (u.forraTyp !== typ) u.hojd = null;   // en annan sorts lampa sitter på en annan höjd
    Object.assign(u, { autoNamn: namn, nr: p.nr, niva: p.niva, m: s.m, seg: s.seg });
    this.valjTyp(typ, true); return true;
  },
  lampTyp(u, t, behall) {   // körs av valjTyp: det som bara lampmodellerna har
    if (!t.lm) { for (const f of LAMPFALT) if (f !== "ent") delete u[f]; if (!arLampa(u.typ)) delete u.ent; return; }
    if (!behall) Object.assign(u, standardMatt(u.typ), { nr: undefined, niva: "vald", hojd: null });
    if (!t.antal) u.seg = undefined; else if (!u.seg) u.seg = standardMatt(u.typ, u).seg;
    if (t.lage === "hojd" && !Number.isFinite(u.hojd)) u.hojd = standardHojd(u.typ, u.m, !this.k._rumVid(u.x, u.z), (this.k._data && this.k._data.takhojd) || 2.5, u.nr);
    if (u.horn && !this.lampLang(u)) u.horn = undefined; else if (u.horn) u.m[0] = Math.round(hornLangd(u.horn) * 1000) / 10;   // en annan modell följer samma hörn
  },
  lampFalt(u, utanEnt) {   // lampans egna fält i en post eller ett utkast, i fast ordning
    const ut = {}, t = TYPER[u.typ];
    for (const f of LAMPFALT) if (u[f] != null && u[f] !== "" && (f === "ent" ? !utanEnt && arLampa(u.typ) : t && t.lm && (f !== "hojd" || t.lage === "hojd"))) ut[f] = u[f];
    return ut;
  },
  lampIBild() { if (this.lampLang(this.utkast)) this.inred.iBild(); },   // när raden i bilden fått sin text: ändarna ska synas ovanför den
  lampLang(u) { const t = u && TYPER[u.typ]; return !!t && !!t.linje && u.seg !== 1; },   // avlång: längden ändras, inte bredden och djupet

  // ---------- panelen ----------
  lampMattHtml(u) {
    const t = TYPER[u.typ], lang = this.lampLang(u);
    return `<fieldset><legend>Modell</legend><p>${formBild(t.lm, u.nr, 72)}</p><p>${u.nr ? `Modellnummer ${esc(u.nr)}. ` : ""}<strong>${esc(NIVAER[u.niva] || NIVAER.vald)}.</strong>${u.nr && u.niva !== "vald" ? ` ${kallaHtml(formKalla(u.nr))}` : ""}${u.niva === "serie" || u.niva === "gissning" ? " Stämmer den inte: tryck Byt modell och välj den grundform som liknar mest." : ""}</p>
        ${lang && !u.horn ? `<label>Längd (m)<input type="number" inputmode="decimal" min="0.1" max="${MAX_LANGD}" step="any" data-f="len" value="${Math.round(u.m[0]) / 100}"></label>` : ""}
        ${t.antal ? `<label>Antal lampor<input type="number" inputmode="numeric" min="1" max="${MAX_SEG}" step="1" data-f="seg" value="${u.seg}"></label>` : ""}
        ${t.lage === "hojd" ? `<label>Höjd över ${this.underlag(u)} (cm)<input type="number" inputmode="decimal" min="0" max="2000" step="any" data-f="hojd" value="${u.hojd}"></label>` : ""}
        <label>Vridning (°)<input type="number" inputmode="numeric" step="1" data-f="rikt" value="${u.rikt}"></label>
        ${lang ? this.hornHtml(u) : ""}</fieldset>
      <fieldset><legend>${lang ? "Färg" : "Mått och färg"}</legend>
        ${lang ? "" : `<label>Bredd (cm)<input type="number" inputmode="decimal" min="0.5" max="2000" step="any" data-f="m0" value="${u.m[0]}"></label>
        <label>Djup (cm)<input type="number" inputmode="decimal" min="0.5" max="2000" step="any" data-f="m1" value="${u.m[1]}"></label>
        <label>Lampans höjd (cm)<input type="number" inputmode="decimal" min="0.5" max="2000" step="any" data-f="m2" value="${u.m[2]}"></label>`}
        <label>Lysande del<input type="color" data-f="f0" value="${esc(u.f[0])}"></label>
        <label>Sockel, fot och kabel<input type="color" data-f="f1" value="${esc(u.f[1] || u.f[0])}"></label></fieldset>`;
  },
  lampKopplaHtml(u) {
    if (!arLampa(u.typ)) return "";
    const k = this.k, H = k._hass || {}, S = H.states || {}, utan = new Set((k._nyaLista || []).map((n) => n.id)), nr = String(u.nr || "").toUpperCase();
    const modell = (e) => { const q = H.entities && H.entities[e], d = q && q.device_id && H.devices && H.devices[q.device_id]; return d ? [d.model_id, d.model].filter((x) => typeof x === "string").flatMap((x) => x.toUpperCase().split(/\s*\/\s*/)) : []; };
    const andra = new Set(Object.entries(this.lager()).filter(([id, f]) => id !== u.id && f.ent).map(([, f]) => f.ent)), G = { samma: [], utan: [], finns: [] };
    for (const e of Object.keys(S)) if (e.startsWith("light.") && !/segment|status_led|_dnd|do_not_disturb/.test(e)) (nr && !andra.has(e) && modell(e).includes(nr) ? G.samma : utan.has(e) ? G.utan : G.finns).push([e, k._namn(e)]);
    // N15-25a2: sökrutan i fn/lampsok.js, gruppen i ord på raden
    this.entPoster = [["Samma modellnummer", G.samma], ["Lampa utan egen form i huset", G.utan], ["Finns redan i huset", G.finns]].flatMap(([grupp, l]) => l.sort((a, b) => a[1].localeCompare(b[1], "sv")).filter(([e]) => e !== u.ent).map(([e, namn]) => ({ e, namn, grupp })));
    return `<fieldset><legend>Koppla till Home Assistant (valfritt)</legend>
      <p>${u.ent ? `Kopplad till <strong>${esc(k._namn(u.ent))}</strong>${S[u.ent] ? "" : " (hittas inte nu)"}. Lampan lyser i 3D när den är tänd, och ett tryck på den öppnar den.` : "Inte kopplad. Utan koppling visas lampan släckt. Du kan koppla den när som helst: Ändra föremål, tryck på lampan."}</p>
      ${u.ent ? `<div class="fmk"><button type="button" data-lment="">Ta bort kopplingen</button></div>${provaHtml(k, u.ent)}` : ""}${entSokHtml(this.entSokt || "")}</fieldset>`;
  },
  lampEntKoppla() { sokStil(this.k.shadowRoot); entSokKoppla(this.panel, this.entPoster || [], (t) => { this.entSokt = t; }); },
  lampEntValj(e) {   // N15-25a2: tom = ta bort
    const u = this.utkast; u.ent = e || undefined; this.entSokt = ""; this.rita();
    const f = this.panel.querySelector(e ? '[data-lment=""]' : '[data-lsok="e"]'); if (f) f.focus({ preventScroll: true });
    this.meddela(e ? `Kopplad till ${this.k._namn(e)}.` : "Kopplingen är borttagen.");
  },
  lampProva(v) {   // N15-25b: "1" tänd, "0" släckt, "" sluta – bara i 3D, Home Assistant påverkas inte
    const u = this.utkast; if (!u || !u.ent) return;
    const pa = v === "" ? null : v === "1"; prova(this.k, u.ent, pa); this.rita();
    const f = this.panel.querySelector(`[data-lmprova="${pa == null ? (u.ent && "1") : v}"]`); if (f) f.focus({ preventScroll: true });
    this.meddela(pa == null ? "Provet är slut. Lampan visas som den är." : provaText(pa));
  },
  lampProvaKoll() { const p = this.k._prova, u = this.utkast; if (p && !(this.pa && u && u.ent === p.e)) prova(this.k, null, null); },
  lampAndra(f, el, klar) {   // -> true om fältet var lampans
    const u = this.utkast, t = TYPER[u.typ]; if (!/^(len|seg|hojd)$/.test(f)) return false;
    const v = lasTal(el), ok = f === "len" ? v >= 0.1 && v <= MAX_LANGD : f === "seg" ? Number.isInteger(v) && v >= 1 && v <= MAX_SEG : v >= 0 && v <= 2000;
    if (!ok) { if (klar) { this.rita(); this.meddela(f === "len" ? `Skriv en längd mellan 0,1 och ${MAX_LANGD} meter.` : f === "seg" ? `Skriv ett antal mellan 1 och ${MAX_SEG}.` : "Skriv en höjd mellan 0 och 2000 cm."); } return true; }
    if (f === "len") u.m[0] = Math.round(v * 1000) / 10;
    else if (f === "hojd") { u.hojd = Math.round(v * 10) / 10; this.landa(true); }
    else {
      if (!klar) return true;   // antalet ritas när det är färdigskrivet (30 skrivs via 3)
      const F = FAMILJER[t.lm], len = v === 1 ? undefined : u.seg === 1 ? Math.min(MAX_LANGD, (F.len / Math.max(1, F.seg - 1)) * (v - 1)) : u.m[0] / 100;
      if (v !== u.seg) Object.assign(u, standardMatt(u.typ, { nr: u.nr, len, seg: v }));
      if (v === 1) u.horn = undefined;
    }
    this.visaForh(); if (klar) { this.rita(); this.meddela(`${f === "hojd" ? "" : `${this.lampText(u)}. `}${this.platsText()}`); }
    return true;
  },
  lampText(u) { const t = TYPER[u.typ]; return [this.lampLang(u) ? `Längd ${tal(u.m[0] / 100)} m` : "", u.horn && u.horn.length > 2 ? `${u.horn.length - 2} hörn` : "", t.antal ? `${u.seg} ${u.seg === 1 ? "lampa" : "lampor"}` : ""].filter(Boolean).join(", "); },
  // N15-25a1: "Kopplad" med ikon + text (inte bara färg) för föremål med entitet i Inred-listorna. Returnerar HTML.
  lampListHtml(f) {
    if (f.ent) return ` <span class="fmkopp"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>Kopplad till ${esc(this.k._namn(f.ent))}</span>`;
    return arLampa(f.typ) ? " (inte kopplad)" : "";
  },
  lampNara(e) {   // en glödlampa är bara några bildpunkter stor: närmaste tillagda lampa inom 22 px från trycket som inte skyms
    const k = this.k, r = this.inred.rutan(); this.inred.rw = r.width; this.inred.rh = r.height; const kand = [];
    for (const [id, f] of Object.entries(this.lager())) {
      if (!FM_ID.test(id) || !TYPER[f.typ] || !TYPER[f.typ].lm || !(k._meshPerNamn[id] || []).length) continue;
      const h = f.m[2] / 200, P = this.lampLang(f) ? hornVarld(f).map((p) => [p[0], p[1] + h, p[2]]) : [[f.x, f.y + h, f.z], [f.x, f.y + h, f.z]], n = hornNara(P, (...p) => this.inred.skarm(...p), e.clientX - r.left, e.clientY - r.top); if (n.a < 22) kand.push({ id, a: n.a, v: new THREE.Vector3(...n.v) });   // LM-12: längs hela lampan, inte bara mitten
    }
    const mal = kand.length && k._pickMal.filter((m) => m.visible && m.parent && m.parent.visible !== false), ray = new THREE.Raycaster();
    for (const q of kand.sort((p, r2) => p.a - r2.a)) {
      const dir = q.v.clone().sub(k._cam.position), l = dir.length(); ray.set(k._cam.position, dir.normalize());
      const h = ray.intersectObjects(mal, false)[0]; if (!h || h.object.name === q.id || h.distance > l - 0.35) return q.id;
    }
    return null;
  },
};
