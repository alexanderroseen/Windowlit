

import * as THREE from "../three.module.min.js";
import { esc } from "../overview.js";
import { partLight } from "./light-parts.js";
import { FM_ID, TYPES } from "./kit.js";
import { FAMILIES, formSource } from "./lamp-models.js";
import { LAMP_FIELD, MAX_LENGTH, MAX_SEG, LEVELS, validNr, standardHeight, standardMeasure } from "./lamp-build.js";
import { cornerLength, cornerNear, cornerWorld } from "./lamp-bend.js";
import { CORNER } from "./lamp-corner.js";
import { tryOut, tryOutHtml, tryOutText } from "./try-light.js";
import { entSearchHtml, entSearchConnect, formImage, findModelRef, sourceHtml, searchHtml, searchConnect, searchStyle } from "./lamp-search.js";

const number = (v) => String(Math.round(v * 100) / 100).replace(".", ","), readNumber = (el) => (String(el.value).trim() ? Number(String(el.value).replace(",", ".")) : NaN);
export const linking = (type) => { const t = TYPES[type]; return !t ? "" : t.linking || (t.lm || t.group === "Belysning" ? "light" : ""); };
export const isLampItem = (type) => !!linking(type);
const SORT = { light: ["lampItem", "Lights up in 3D when on"], media_player: ["mediaspelare", "The screen lights up when in use"], cover: ["curtain", "The curtain follows its position"], lock: ["lock", "The lid follows the lock"], device_tracker: ["tracker", "Shown when it is home"], calendar: ["calendar", "Highlighted before collection"], switch: ["switch", "The glow shows when on"], climate: ["termostat", "Covered when off"], lawn_mower: ["klippare", "Stripes show while the mower is mowing"] };

export const LAMP = {
  ...CORNER,

  lampChoiceHtml(u) {
    const alla = Object.entries(TYPES).filter(([, t]) => t.lm), outdoor = ([, t]) => t.outdoor;
    const rad = (rub, l) => `<fieldset><legend>${rub}</legend><div class="fmtyp">${l.map(([id, t]) => `<button type="button" class="lmbild" data-fm="type" data-v="${id}">${formImage(t.lm, null, 40)}${esc(t.nameLabel)}</button>`).join("")}</div></fieldset>`;
    return `<h3 tabindex="-1">${u.fresh ? "Add lamp" : `Change model: ${esc(u.nameLabel)}`}</h3>
      <p>Search Govee lamps and all lamps that Zigbee2MQTT supports. The lamp does not need to exist in Home Assistant.</p>${searchHtml(this.lampSokt || "")}
      <p>Can't find the model? Choose the basic shape that is most alike.</p>${rad("Basic shapes", alla.filter((x) => !outdoor(x)))}${rad("Basic shapes, outdoors", alla.filter(outdoor))}
      <div class="fmk"><button type="button" data-fm="cancel">Cancel</button></div>`;
  },
  lampSearchConnect() { searchStyle(this.k.shadowRoot); searchConnect(this.panel, (t) => { this.lampSokt = t; }); },
  lampAutoName(u) {
    const before = u.nr && findModelRef(u.nr);
    return u.nameLabel === u.autoName || !!(before && before.nameLabel.slice(0, 60) === u.nameLabel) || !!(u.previousType && TYPES[u.previousType].nameLabel === u.nameLabel);
  },
  lampFill(u) {
    const t = TYPES[u.type]; if (!t || !t.lm) return;
    if (t.count && !u.seg) u.seg = standardMeasure(u.type, u).seg;
    if (t.modeKey === "height" && !Number.isFinite(u.height)) u.height = Math.max(0, Math.round((u.y - this.floorUnder(u)) * 100));
  },
  chooseLampItem(nr) {
    const u = this.draft, p = validNr(nr) && findModelRef(nr); if (!u || !p) return false;
    const type = "lm_" + p.fam, s = standardMeasure(type, p), nameLabel = p.nameLabel.slice(0, 60);
    if (!u.nameLabel || this.lampAutoName(u)) u.nameLabel = nameLabel;
    if (u.previousType && !TYPES[u.previousType].lm) u.f = null;
    if (u.previousType !== type) u.height = null;
    Object.assign(u, { autoName: nameLabel, nr: p.nr, level: p.level, m: s.m, seg: s.seg });
    this.chooseType(type, true); return true;
  },
  lampType(u, t, keep) {
    if (!t.lm) { for (const f of LAMP_FIELD) if (f !== "ent") delete u[f]; if (!isLampItem(u.type)) delete u.ent; return; }
    if (!keep) Object.assign(u, standardMeasure(u.type), { nr: undefined, level: "selected", height: null });
    if (!t.count) u.seg = undefined; else if (!u.seg) u.seg = standardMeasure(u.type, u).seg;
    if (t.modeKey === "height" && !Number.isFinite(u.height)) u.height = standardHeight(u.type, u.m, !this.k._roomAt(u.x, u.z), (this.k._data && this.k._data.ceilHeight) || 2.5, u.nr);
    if (u.corner && !this.lampLong(u)) u.corner = undefined; else if (u.corner) u.m[0] = Math.round(cornerLength(u.corner) * 1000) / 10;
  },
  lampField(u, withoutEnt) {
    const out = {}, t = TYPES[u.type];
    for (const f of LAMP_FIELD) if (u[f] != null && u[f] !== "" && (f === "ent" ? !withoutEnt && isLampItem(u.type) : t && t.lm && (f !== "height" || t.modeKey === "height"))) out[f] = u[f];
    return out;
  },
  lampIImage() { if (this.lampLong(this.draft)) this.furnish.iImage(); },
  lampLong(u) { const t = u && TYPES[u.type]; return !!t && !!t.line && u.seg !== 1; },

  lampMeasureHtml(u) {
    const t = TYPES[u.type], lang = this.lampLong(u);
    return `<fieldset><legend>Modell</legend><p>${formImage(t.lm, u.nr, 72)}</p><p>${u.nr ? `Model number ${esc(u.nr)}. ` : ""}<strong>${esc(LEVELS[u.level] || LEVELS.selected)}.</strong>${u.nr && u.level !== "selected" ? ` ${sourceHtml(formSource(u.nr))}` : ""}${u.level === "series" || u.level === "guess" ? " If it is wrong: tap Change model and pick the basic shape that looks most like it." : ""}</p>
        ${lang && !u.corner ? `<label>Length (m)<input type="number" inputmode="decimal" min="0.1" max="${MAX_LENGTH}" step="any" data-f="len" value="${Math.round(u.m[0]) / 100}"></label>` : ""}
        ${t.count ? `<label>Number of lamps<input type="number" inputmode="numeric" min="1" max="${MAX_SEG}" step="1" data-f="seg" value="${u.seg}"></label>` : ""}
        ${t.modeKey === "height" ? `<label>Height above ${this.underlay(u)} (cm)<input type="number" inputmode="decimal" min="0" max="2000" step="any" data-f="height" value="${u.height}"></label>` : ""}
        <label>Rotation (°)<input type="number" inputmode="numeric" step="1" data-f="aimDir" value="${u.aimDir}"></label>
        ${lang ? this.cornerHtml(u) : ""}</fieldset>
      <fieldset><legend>${lang ? "Colour" : "Size and colour"}</legend>
        ${lang ? "" : `<label>Width (cm)<input type="number" inputmode="decimal" min="0.5" max="2000" step="any" data-f="m0" value="${u.m[0]}"></label>
        <label>Depth (cm)<input type="number" inputmode="decimal" min="0.5" max="2000" step="any" data-f="m1" value="${u.m[1]}"></label>
        <label>Light height (cm)<input type="number" inputmode="decimal" min="0.5" max="2000" step="any" data-f="m2" value="${u.m[2]}"></label>`}
        <label>Luminous part<input type="color" data-f="f0" value="${esc(u.f[0])}"></label>
        <label>Base, foot and cable<input type="color" data-f="f1" value="${esc(u.f[1] || u.f[0])}"></label></fieldset>`;
  },
  lampConnectHtml(u) {
    if (!isLampItem(u.type)) return "";
    const k = this.k, H = k._hass || {}, S = H.states || {}, without = new Set((k._newerList || []).map((n) => n.id)), nr = String(u.nr || "").toUpperCase();
    const modelRef = (e) => { const q = H.entities && H.entities[e], d = q && q.device_id && H.devices && H.devices[q.device_id]; return d ? [d.model_id, d.model].filter((x) => typeof x === "string").flatMap((x) => x.toUpperCase().split(/\s*\/\s*/)) : []; };
    const others = new Set(Object.entries(this.layer()).filter(([id, f]) => id !== u.id && f.ent).map(([, f]) => f.ent)), G = { same: [], without: [], finns: [] };
    for (const e of Object.keys(S)) if (e.startsWith(linking(u.type) + ".") && !partLight(H, e)) (nr && !others.has(e) && modelRef(e).includes(nr) ? G.same : without.has(e) ? G.without : G.finns).push([e, k._name(e)]);

    this.entEntries = [["Same model number", G.same], ["Lamp without its own shape in the house", G.without], ["Already in the house", G.finns]].flatMap(([group, l]) => l.sort((a, b) => a[1].localeCompare(b[1], "sv")).filter(([e]) => e !== u.ent).map(([e, nameLabel]) => ({ e, nameLabel, group })));
    const dom = linking(u.type), [word, isLit] = SORT[dom] || SORT.light, light = dom === "light";
    return `<fieldset><legend>Connect to Home Assistant (optional)</legend>
      <p>${u.ent ? `Connected to <strong>${esc(k._name(u.ent))}</strong>${S[u.ent] ? "" : " (not found now)"}. ${isLit}, and tapping it opens it.` : `Not connected. Without a connection, ${light ? "lamp off" : "the usual one"}. You can connect it any time: Edit item, tap the item.`}</p>
      ${u.ent ? `<div class="fmk"><button type="button" data-lment="">Remove the link</button></div>${light ? tryOutHtml(k, u.ent) : ""}` : ""}${entSearchHtml(this.entSokt || "", word)}</fieldset>`;
  },
  lampEntConnect() { searchStyle(this.k.shadowRoot); entSearchConnect(this.panel, this.entEntries || [], (t) => { this.entSokt = t; }); },
  lampEntChoose(e) {
    const u = this.draft; u.ent = e || undefined; this.entSokt = ""; this.draw();
    const f = this.panel.querySelector(e ? '[data-lment=""]' : '[data-lsok="e"]'); if (f) f.focus({ preventScroll: true });
    this.notify(e ? `Connected to ${this.k._name(e)}.` : "The link is removed.");
  },
  lampTryOut(v) {
    const u = this.draft; if (!u || !u.ent) return;
    const turnedOn = v === "" ? null : v === "1"; tryOut(this.k, u.ent, turnedOn); this.draw();
    const f = this.panel.querySelector(`[data-lmprova="${turnedOn == null ? (u.ent && "1") : v}"]`); if (f) f.focus({ preventScroll: true });
    this.notify(turnedOn == null ? "The preview has ended. The light is shown as it is." : tryOutText(turnedOn));
  },
  lampTryOutCheck() { const p = this.k._tryOut, u = this.draft; if (p && !(this.turnedOn && u && u.ent === p.e)) tryOut(this.k, null, null); },
  lampOthers(f, el, done) {
    const u = this.draft, t = TYPES[u.type]; if (!/^(len|seg|height)$/.test(f)) return false;
    const v = readNumber(el), ok = f === "len" ? v >= 0.1 && v <= MAX_LENGTH : f === "seg" ? Number.isInteger(v) && v >= 1 && v <= MAX_SEG : v >= 0 && v <= 2000;
    if (!ok) { if (done) { this.draw(); this.notify(f === "len" ? `Enter a length between 0.1 and ${MAX_LENGTH} meter.` : f === "seg" ? `Enter a number between 1 and ${MAX_SEG}.` : "Enter a height between 0 and 2000 cm."); } return true; }
    if (f === "len") u.m[0] = Math.round(v * 1000) / 10;
    else if (f === "height") { u.height = Math.round(v * 10) / 10; this.land(true); }
    else {
      if (!done) return true;
      const F = FAMILIES[t.lm], len = v === 1 ? undefined : u.seg === 1 ? Math.min(MAX_LENGTH, (F.len / Math.max(1, F.seg - 1)) * (v - 1)) : u.m[0] / 100;
      if (v !== u.seg) Object.assign(u, standardMeasure(u.type, { nr: u.nr, len, seg: v }));
      if (v === 1) u.corner = undefined;
    }
    this.showRatio(); if (done) { this.draw(); this.notify(`${f === "height" ? "" : `${this.lampText(u)}. `}${this.placeText()}`); }
    return true;
  },
  lampText(u) { const t = TYPES[u.type]; return [this.lampLong(u) ? `Length ${number(u.m[0] / 100)} m` : "", u.corner && u.corner.length > 2 ? `${u.corner.length - 2} corners` : "", t.count ? `${u.seg} ${u.seg === 1 ? "light" : "lights"}` : ""].filter(Boolean).join(", "); },

  lampListHtml(f) {
    if (f.ent) return ` <span class="fmkopp"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>Connected to ${esc(this.k._name(f.ent))}</span>`;
    return isLampItem(f.type) ? " (not connected)" : "";
  },
  lampNear(e) {
    const k = this.k, r = this.furnish.theTile(); this.furnish.rw = r.width; this.furnish.rh = r.height; const known = [];
    for (const [id, f] of Object.entries(this.layer())) {
      if (!FM_ID.test(id) || !TYPES[f.type] || !TYPES[f.type].lm || !(k._meshPerName[id] || []).length) continue;
      const h = f.m[2] / 200, P = this.lampLong(f) ? cornerWorld(f).map((p) => [p[0], p[1] + h, p[2]]) : [[f.x, f.y + h, f.z], [f.x, f.y + h, f.z]], n = cornerNear(P, (...p) => this.furnish.display(...p), e.clientX - r.left, e.clientY - r.top); if (n.a < 22) known.push({ id, a: n.a, v: new THREE.Vector3(...n.v) });
    }
    const goal = known.length && k._pickGoal.filter((m) => m.visible && m.parent && m.parent.visible !== false), ray = new THREE.Raycaster();
    for (const q of known.sort((p, r2) => p.a - r2.a)) {
      const dir = q.v.clone().sub(k._cam.position), l = dir.length(); ray.set(k._cam.position, dir.normalize());
      const h = ray.intersectObjects(goal, false)[0]; if (!h || h.object.name === q.id || h.distance > l - 0.35) return q.id;
    }
    return null;
  },
};
