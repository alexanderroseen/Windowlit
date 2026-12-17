// LM-4: lampor i Inred – sök modell, längd, antal, höjd och koppling till en lampa i Home Assistant. Metoder i fn/foremal.js (this = modulen).
// Data och form: fn/lampbygge.js. Sökrutan: fn/lampsok.js. Kopplingen är valfri: utan den visas lampan släckt.
import * as THREE from "../three.module.min.js";
import { esc } from "../oversikt.js";
import { FM_ID, TYPES } from "./byggsats.js";
import { FAMILIES, formSource } from "./lampmodeller.js";
import { LAMP_FIELD, MAX_LENGTH, MAX_SEG, LEVELS, validNr, standardHeight, standardMeasure } from "./lampbygge.js";
import { cornerLength, cornerNear, cornerWorld } from "./lampbojd.js";
import { CORNER } from "./lamphorn.js";   // LM-12, LM-15
import { tryOut, tryOutHtml, tryOutText } from "./provaljus.js";   // N15-25b
import { entSearchHtml, entSearchConnect, formImage, findModelRef, sourceHtml, searchHtml, searchConnect, searchStyle } from "./lampsok.js";

const number = (v) => String(Math.round(v * 100) / 100).replace(".", ","), readNumber = (el) => (String(el.value).trim() ? Number(String(el.value).replace(",", ".")) : NaN);
export const linking = (type) => { const t = TYPES[type]; return !t ? "" : t.linking || (t.lm || t.group === "Belysning" ? "light" : ""); };   // vilken sorts HA-entitet föremålet kan kopplas till
export const isLampItem = (type) => !!linking(type);
const SORT = { light: ["lampItem", "Lyser i 3D när den är tänd"], media_player: ["mediaspelare", "Skärmen lyser när den används"], cover: ["curtain", "Gardinen följer läget"], lock: ["lås", "Locket följer låset"], device_tracker: ["spårare", "Syns när den är hemma"], calendar: ["calendar", "Markeras före tömning"], switch: ["strömbrytare", "Glöden syns när den är på"], climate: ["termostat", "Täckt när den är av"] };

export const LAMP = {
  ...CORNER,
  // ---------- välja ----------
  lampChoiceHtml(u) {
    const alla = Object.entries(TYPES).filter(([, t]) => t.lm), outdoor = ([, t]) => t.outdoor;
    const rad = (rub, l) => `<fieldset><legend>${rub}</legend><div class="fmtyp">${l.map(([id, t]) => `<button type="button" class="lmbild" data-fm="type" data-v="${id}">${formImage(t.lm, null, 40)}${esc(t.nameLabel)}</button>`).join("")}</div></fieldset>`;
    return `<h3 tabindex="-1">${u.fresh ? "Lägg till lampa" : `Byt modell: ${esc(u.nameLabel)}`}</h3>
      <p>Sök bland lampor från Govee och alla lampor som Zigbee2MQTT stödjer. Lampan behöver inte finnas i Home Assistant.</p>${searchHtml(this.lampSokt || "")}
      <p>Hittar du inte modellen? Välj den grundform som liknar mest.</p>${rad("Grundformer", alla.filter((x) => !outdoor(x)))}${rad("Grundformer ute", alla.filter(outdoor))}
      <div class="fmk"><button type="button" data-fm="cancel">Avbryt</button></div>`;
  },
  lampSearchConnect() { searchStyle(this.k.shadowRoot); searchConnect(this.panel, (t) => { this.lampSokt = t; }); },
  lampAutoName(u) {   // namnet är modellens eller formens, inte användarens eget
    const before = u.nr && findModelRef(u.nr);
    return u.nameLabel === u.autoName || !!(before && before.nameLabel.slice(0, 60) === u.nameLabel) || !!(u.previousType && TYPES[u.previousType].nameLabel === u.nameLabel);
  },
  lampFill(u) {   // en inläst post kan sakna antal och höjd: ta det som ritas
    const t = TYPES[u.type]; if (!t || !t.lm) return;
    if (t.count && !u.seg) u.seg = standardMeasure(u.type, u).seg;
    if (t.modeKey === "height" && !Number.isFinite(u.height)) u.height = Math.max(0, Math.round((u.y - this.floorUnder(u)) * 100));
  },
  chooseLampItem(nr) {
    const u = this.draft, p = validNr(nr) && findModelRef(nr); if (!u || !p) return false;
    const type = "lm_" + p.fam, s = standardMeasure(type, p), nameLabel = p.nameLabel.slice(0, 60);
    if (!u.nameLabel || this.lampAutoName(u)) u.nameLabel = nameLabel;
    if (u.previousType && !TYPES[u.previousType].lm) u.f = null;   // möbelns färger hör inte till lampan
    if (u.previousType !== type) u.height = null;   // en annan sorts lampa sitter på en annan höjd
    Object.assign(u, { autoName: nameLabel, nr: p.nr, level: p.level, m: s.m, seg: s.seg });
    this.chooseType(type, true); return true;
  },
  lampType(u, t, keep) {   // körs av valjTyp: det som bara lampmodellerna har
    if (!t.lm) { for (const f of LAMP_FIELD) if (f !== "ent") delete u[f]; if (!isLampItem(u.type)) delete u.ent; return; }
    if (!keep) Object.assign(u, standardMeasure(u.type), { nr: undefined, level: "selected", height: null });
    if (!t.count) u.seg = undefined; else if (!u.seg) u.seg = standardMeasure(u.type, u).seg;
    if (t.modeKey === "height" && !Number.isFinite(u.height)) u.height = standardHeight(u.type, u.m, !this.k._roomAt(u.x, u.z), (this.k._data && this.k._data.ceilHeight) || 2.5, u.nr);
    if (u.corner && !this.lampLong(u)) u.corner = undefined; else if (u.corner) u.m[0] = Math.round(cornerLength(u.corner) * 1000) / 10;   // en annan modell följer samma hörn
  },
  lampField(u, withoutEnt) {   // lampans egna fält i en post eller ett utkast, i fast ordning
    const out = {}, t = TYPES[u.type];
    for (const f of LAMP_FIELD) if (u[f] != null && u[f] !== "" && (f === "ent" ? !withoutEnt && isLampItem(u.type) : t && t.lm && (f !== "height" || t.modeKey === "height"))) out[f] = u[f];
    return out;
  },
  lampIImage() { if (this.lampLong(this.draft)) this.furnish.iImage(); },   // när raden i bilden fått sin text: ändarna ska synas ovanför den
  lampLong(u) { const t = u && TYPES[u.type]; return !!t && !!t.line && u.seg !== 1; },   // avlång: längden ändras, inte bredden och djupet

  // ---------- panelen ----------
  lampMeasureHtml(u) {
    const t = TYPES[u.type], lang = this.lampLong(u);
    return `<fieldset><legend>Modell</legend><p>${formImage(t.lm, u.nr, 72)}</p><p>${u.nr ? `Modellnummer ${esc(u.nr)}. ` : ""}<strong>${esc(LEVELS[u.level] || LEVELS.selected)}.</strong>${u.nr && u.level !== "selected" ? ` ${sourceHtml(formSource(u.nr))}` : ""}${u.level === "series" || u.level === "guess" ? " Stämmer den inte: tryck Byt modell och välj den grundform som liknar mest." : ""}</p>
        ${lang && !u.corner ? `<label>Längd (m)<input type="number" inputmode="decimal" min="0.1" max="${MAX_LENGTH}" step="any" data-f="len" value="${Math.round(u.m[0]) / 100}"></label>` : ""}
        ${t.count ? `<label>Antal lampor<input type="number" inputmode="numeric" min="1" max="${MAX_SEG}" step="1" data-f="seg" value="${u.seg}"></label>` : ""}
        ${t.modeKey === "height" ? `<label>Höjd över ${this.underlay(u)} (cm)<input type="number" inputmode="decimal" min="0" max="2000" step="any" data-f="height" value="${u.height}"></label>` : ""}
        <label>Vridning (°)<input type="number" inputmode="numeric" step="1" data-f="aimDir" value="${u.aimDir}"></label>
        ${lang ? this.cornerHtml(u) : ""}</fieldset>
      <fieldset><legend>${lang ? "Färg" : "Mått och färg"}</legend>
        ${lang ? "" : `<label>Bredd (cm)<input type="number" inputmode="decimal" min="0.5" max="2000" step="any" data-f="m0" value="${u.m[0]}"></label>
        <label>Djup (cm)<input type="number" inputmode="decimal" min="0.5" max="2000" step="any" data-f="m1" value="${u.m[1]}"></label>
        <label>Lampans höjd (cm)<input type="number" inputmode="decimal" min="0.5" max="2000" step="any" data-f="m2" value="${u.m[2]}"></label>`}
        <label>Lysande del<input type="color" data-f="f0" value="${esc(u.f[0])}"></label>
        <label>Sockel, fot och kabel<input type="color" data-f="f1" value="${esc(u.f[1] || u.f[0])}"></label></fieldset>`;
  },
  lampConnectHtml(u) {
    if (!isLampItem(u.type)) return "";
    const k = this.k, H = k._hass || {}, S = H.states || {}, without = new Set((k._newerList || []).map((n) => n.id)), nr = String(u.nr || "").toUpperCase();
    const modelRef = (e) => { const q = H.entities && H.entities[e], d = q && q.device_id && H.devices && H.devices[q.device_id]; return d ? [d.model_id, d.model].filter((x) => typeof x === "string").flatMap((x) => x.toUpperCase().split(/\s*\/\s*/)) : []; };
    const others = new Set(Object.entries(this.layer()).filter(([id, f]) => id !== u.id && f.ent).map(([, f]) => f.ent)), G = { same: [], without: [], finns: [] };
    for (const e of Object.keys(S)) if (e.startsWith(linking(u.type) + ".") && !/segment|status_led|_dnd|do_not_disturb/.test(e)) (nr && !others.has(e) && modelRef(e).includes(nr) ? G.same : without.has(e) ? G.without : G.finns).push([e, k._name(e)]);
    // N15-25a2: sökrutan i fn/lampsok.js, gruppen i ord på raden
    this.entEntries = [["Samma modellnummer", G.same], ["Lampa utan egen form i huset", G.without], ["Finns redan i huset", G.finns]].flatMap(([group, l]) => l.sort((a, b) => a[1].localeCompare(b[1], "sv")).filter(([e]) => e !== u.ent).map(([e, nameLabel]) => ({ e, nameLabel, group })));
    const dom = linking(u.type), [word, isLit] = SORT[dom] || SORT.light, light = dom === "light";
    return `<fieldset><legend>Koppla till Home Assistant (valfritt)</legend>
      <p>${u.ent ? `Kopplad till <strong>${esc(k._name(u.ent))}</strong>${S[u.ent] ? "" : " (hittas inte nu)"}. ${isLit}, och ett tryck på den öppnar den.` : `Inte kopplad. Utan koppling visas ${light ? "lampan släckt" : "den som vanligt"}. Du kan koppla den när som helst: Ändra föremål, tryck på föremålet.`}</p>
      ${u.ent ? `<div class="fmk"><button type="button" data-lment="">Ta bort kopplingen</button></div>${light ? tryOutHtml(k, u.ent) : ""}` : ""}${entSearchHtml(this.entSokt || "", word)}</fieldset>`;
  },
  lampEntConnect() { searchStyle(this.k.shadowRoot); entSearchConnect(this.panel, this.entEntries || [], (t) => { this.entSokt = t; }); },
  lampEntChoose(e) {   // N15-25a2: tom = ta bort
    const u = this.draft; u.ent = e || undefined; this.entSokt = ""; this.draw();
    const f = this.panel.querySelector(e ? '[data-lment=""]' : '[data-lsok="e"]'); if (f) f.focus({ preventScroll: true });
    this.notify(e ? `Kopplad till ${this.k._name(e)}.` : "Kopplingen är borttagen.");
  },
  lampTryOut(v) {   // N15-25b: "1" tänd, "0" släckt, "" sluta – bara i 3D, Home Assistant påverkas inte
    const u = this.draft; if (!u || !u.ent) return;
    const turnedOn = v === "" ? null : v === "1"; tryOut(this.k, u.ent, turnedOn); this.draw();
    const f = this.panel.querySelector(`[data-lmprova="${turnedOn == null ? (u.ent && "1") : v}"]`); if (f) f.focus({ preventScroll: true });
    this.notify(turnedOn == null ? "Provet är slut. Lampan visas som den är." : tryOutText(turnedOn));
  },
  lampTryOutCheck() { const p = this.k._tryOut, u = this.draft; if (p && !(this.turnedOn && u && u.ent === p.e)) tryOut(this.k, null, null); },
  lampOthers(f, el, done) {   // -> true om fältet var lampans
    const u = this.draft, t = TYPES[u.type]; if (!/^(len|seg|height)$/.test(f)) return false;
    const v = readNumber(el), ok = f === "len" ? v >= 0.1 && v <= MAX_LENGTH : f === "seg" ? Number.isInteger(v) && v >= 1 && v <= MAX_SEG : v >= 0 && v <= 2000;
    if (!ok) { if (done) { this.draw(); this.notify(f === "len" ? `Skriv en längd mellan 0,1 och ${MAX_LENGTH} meter.` : f === "seg" ? `Skriv ett antal mellan 1 och ${MAX_SEG}.` : "Skriv en höjd mellan 0 och 2000 cm."); } return true; }
    if (f === "len") u.m[0] = Math.round(v * 1000) / 10;
    else if (f === "height") { u.height = Math.round(v * 10) / 10; this.land(true); }
    else {
      if (!done) return true;   // antalet ritas när det är färdigskrivet (30 skrivs via 3)
      const F = FAMILIES[t.lm], len = v === 1 ? undefined : u.seg === 1 ? Math.min(MAX_LENGTH, (F.len / Math.max(1, F.seg - 1)) * (v - 1)) : u.m[0] / 100;
      if (v !== u.seg) Object.assign(u, standardMeasure(u.type, { nr: u.nr, len, seg: v }));
      if (v === 1) u.corner = undefined;
    }
    this.showRatio(); if (done) { this.draw(); this.notify(`${f === "height" ? "" : `${this.lampText(u)}. `}${this.placeText()}`); }
    return true;
  },
  lampText(u) { const t = TYPES[u.type]; return [this.lampLong(u) ? `Längd ${number(u.m[0] / 100)} m` : "", u.corner && u.corner.length > 2 ? `${u.corner.length - 2} hörn` : "", t.count ? `${u.seg} ${u.seg === 1 ? "lampa" : "lampor"}` : ""].filter(Boolean).join(", "); },
  // N15-25a1: "Kopplad" med ikon + text (inte bara färg) för föremål med entitet i Inred-listorna. Returnerar HTML.
  lampListHtml(f) {
    if (f.ent) return ` <span class="fmkopp"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>Kopplad till ${esc(this.k._name(f.ent))}</span>`;
    return isLampItem(f.type) ? " (inte kopplad)" : "";
  },
  lampNear(e) {   // en glödlampa är bara några bildpunkter stor: närmaste tillagda lampa inom 22 px från trycket som inte skyms
    const k = this.k, r = this.furnish.theTile(); this.furnish.rw = r.width; this.furnish.rh = r.height; const known = [];
    for (const [id, f] of Object.entries(this.layer())) {
      if (!FM_ID.test(id) || !TYPES[f.type] || !TYPES[f.type].lm || !(k._meshPerName[id] || []).length) continue;
      const h = f.m[2] / 200, P = this.lampLong(f) ? cornerWorld(f).map((p) => [p[0], p[1] + h, p[2]]) : [[f.x, f.y + h, f.z], [f.x, f.y + h, f.z]], n = cornerNear(P, (...p) => this.furnish.display(...p), e.clientX - r.left, e.clientY - r.top); if (n.a < 22) known.push({ id, a: n.a, v: new THREE.Vector3(...n.v) });   // LM-12: längs hela lampan, inte bara mitten
    }
    const goal = known.length && k._pickGoal.filter((m) => m.visible && m.parent && m.parent.visible !== false), ray = new THREE.Raycaster();
    for (const q of known.sort((p, r2) => p.a - r2.a)) {
      const dir = q.v.clone().sub(k._cam.position), l = dir.length(); ray.set(k._cam.position, dir.normalize());
      const h = ray.intersectObjects(goal, false)[0]; if (!h || h.object.name === q.id || h.distance > l - 0.35) return q.id;
    }
    return null;
  },
};
