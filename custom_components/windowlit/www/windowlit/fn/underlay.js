





import { esc, number } from "../overview.js";
import { num } from "./opening-type.js";
import { UL_MEDIA_RE } from "./planbuild.js";
import * as M from "./media.js";
import { say, why } from "./lang.js";
import { firstScale, moreScale, resized, widthScale } from "./picture-scale.js";
import { pictureHtml, pictureText } from "./drawer-known.js";

const MAXPX = 2000;
const m2 = (v) => number(v, 2);
const r2 = (v) => Math.round(v * 100) / 100;
const angle = (g) => (((g + 180) % 360) + 360) % 360 - 180;
const hass = (k) => k._hassLive || k._hass;

export const UL_CSS = `
  .rtdlg input[type=range]{padding:0;border:0;background:none;accent-color:var(--sg-aktiv);width:100%}
  .rtul output{font-weight:400;color:var(--sg-text-3)}
  .rtul .rtulfel{color:#ffd0d0}
`;


export async function toJpeg(fil) {
  if (fil.size > 40e6) throw new Error("the image is larger than 40 MB");
  let src;
  try { src = await createImageBitmap(fil, { imageOrientation: "from-image" }); }
  catch (e) {
    src = await new Promise((ok, error) => {
      const i = new Image(), u = URL.createObjectURL(fil);
      i.onload = () => { URL.revokeObjectURL(u); ok(i); };
      i.onerror = () => { URL.revokeObjectURL(u); error(new Error("the image format cannot be read here – try JPEG or PNG")); };
      i.src = u;
    });
  }
  const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight;
  if (!w0 || !h0) throw new Error("the image is empty");
  const s = Math.min(1, MAXPX / Math.max(w0, h0)), b = Math.max(1, Math.round(w0 * s)), h = Math.max(1, Math.round(h0 * s));
  const c = document.createElement("canvas"); c.width = b; c.height = h;
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, b, h); x.drawImage(src, 0, 0, b, h);
  if (src.close) src.close();
  const blob = await new Promise((ok, error) => c.toBlob((bl) => (bl ? ok(bl) : error(new Error("the image could not be encoded"))), "image/jpeg", 0.85));
  return { blob, b, h };
}
async function loadUp(k, blob) {
  const media = await M.loadUp(hass(k), "sgytor", blob, "underlag_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + ".jpg");
  if (!media || !UL_MEDIA_RE.test(media)) throw new Error("unexpected response from HA");
  return media;
}
const takeAwayMedia = (k, media) => M.takeAway(hass(k), media);
const imageUrl = (k, media) => M.imageUrl(hass(k), "sgytor", media);
const toDataUrl = (blob) => new Promise((ok, error) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => error(new Error("the image could not be read")); r.readAsDataURL(blob); });
function fromDataUrl(s) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(s); if (!m) return null;
  const bin = atob(m[2].replace(/\s/g, "")), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: m[1] });
}

export const underlayMethods = {
  ulStorey() { return this.krMode === "plot" ? -1 : this.storey; },
  ul() { return (this.plan.underlay || []).find((u) => u.storey === this.ulStorey()) || null; },
  ulToV(u, q) { const r = u.rotation * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), X = q[0] * u.mpp, Z = q[1] * u.mpp; return [u.x + X * c - Z * s, u.z + X * s + Z * c]; },
  ulToL(u, p) { const r = -u.rotation * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), X = (p[0] - u.x) / u.mpp, Z = (p[1] - u.z) / u.mpp; return [X * c - Z * s, X * s + Z * c]; },
  ulCorner(u) { return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => this.ulToV(u, [a * u.b / 2, b * u.h / 2])); },
  ulImage(u) {
    this.ulC ||= new Map();
    const c = this.ulC.get(u.media); if (c) return c.ok ? c.img : null;
    const e = { img: new Image(), ok: false }; this.ulC.set(u.media, e);
    imageUrl(this.k, u.media).then((url) => {
      e.img.onload = () => { e.ok = true; this.draw(); this.comparePicture?.(); };
      e.img.onerror = () => { e.error = true; this.drawUl(); };
      e.img.src = url;
    }).catch(() => { e.error = true; this.drawUl(); });
    return null;
  },


  drawUnderlay(x) {
    const u = this.ul(); if (!u || !u.isVisible) return;
    const img = this.ulImage(u); if (!img) return;
    const [sx, sy] = this.toSk([u.x, u.z]), k = u.mpp * this.view.s;
    x.save(); x.globalAlpha = u.op; x.translate(sx, sy); x.rotate(u.rotation * Math.PI / 180); x.scale(k, k);
    x.imageSmoothingQuality = "high"; x.drawImage(img, -u.b / 2, -u.h / 2, u.b, u.h); x.restore();
  },
  drawUlGround(x, label) {
    const u = this.ul(); if (!u || !this.ulMode) return;
    if (this.ulMode === "relocate") {
      x.setLineDash([8, 5]); x.strokeStyle = "#efe4d0"; x.lineWidth = 2; x.beginPath();
      this.ulCorner(u).forEach((q, i) => { const [a, b] = this.toSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); x.stroke(); x.setLineDash([]);
      return;
    }
    const P = (this.ulP || []).map((q) => this.toSk(this.ulToV(u, q)));
    if (P.length === 1) P.push(this.toSk(this.mark));
    if (P.length === 2) {
      x.strokeStyle = "#0f0d0b"; x.lineWidth = 5; x.beginPath(); x.moveTo(P[0][0], P[0][1]); x.lineTo(P[1][0], P[1][1]); x.stroke();
      x.strokeStyle = "#efe4d0"; x.lineWidth = 2; x.setLineDash([6, 4]); x.stroke(); x.setLineDash([]);
    }
    (this.ulP || []).forEach((_, i) => {
      const [a, b] = P[i]; x.fillStyle = "#171512"; x.strokeStyle = "#efe4d0"; x.lineWidth = 3; x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill(); x.stroke();
      x.textAlign = "center"; label(i ? "B" : "A", a, b - 20, "#efe4d0");
    });
  },


  drawUl() {
    const f = this.dlg && this.dlg.querySelector(".rtul"); if (!f) return;
    this.sameThickness?.(); const u = this.ul(); f.hidden = !u && this.krMode !== "plot";   // a first picture comes in under "I already have …"
    const vn = this.krMode === "plot" ? say("the plot") : this.storeyName(this.storey, true), up = this.ulUp ? ' disabled aria-busy="true"' : "";
    if (!u) {
      f.innerHTML = `<legend>Underlay to trace</legend>
        <p class="rthj">${esc(this.krMode === "plot" ? say("Take a photo of a plot map or a sketch, or select an image. It is placed under the drawing, so you can draw the boundary and the deck on top. Then you set the scale with two points and a dimension you know.") : say("Take a photo of a floor plan or sketch, or select an image. It is placed under the drawing surface on {a}, so you can draw the walls on top. Then you set the scale with two points and a dimension you know.", { a: vn }))}</p>
        <div class="rtrad"><button type="button" class="rtk" data-rt="ulkort"${up}>Take a photo</button><button type="button" class="rtk" data-rt="ulvalj"${up}>Choose an image</button></div>
        <p class="rthj">${esc(say(this.demo ? "The image is saved in this browser when you save the drawing (without location data, at most 2000 px) and is included in Save as file." : "The image is saved in HA's media folder when you save the drawing (without location data, at most 2000 px) and is included in Save as file."))}</p>`;
      return;
    }
    const c = this.ulC && this.ulC.get(u.media), op = Math.round(u.op * 100), sk = this.ulMode === "scale", fl = this.ulMode === "relocate";
    const two = sk && this.ulP && this.ulP.length === 2;
    f.innerHTML = `<legend>${esc(say("Underlay on {a}", { a: vn }))}</legend>
      ${c && c.error ? `<p class="rthj rtulfel">The image could not be fetched from HA. Change the image or remove the underlay.</p>` : ""}
      <label class="rtrad" for="rtuls"><input type="checkbox" id="rtuls" data-ul="isVisible"${u.isVisible ? " checked" : ""}> Show underlay</label>
      <label for="rtulo">Visibility <output for="rtulo">${op} %</output><input type="range" id="rtulo" data-ul="op" min="10" max="100" step="5" value="${op}" aria-valuetext="${op} %"></label>
      <div class="rtrad"><button type="button" class="rtk" data-rt="ulskala" aria-pressed="${sk && !this.ulCheck}">Set scale with two points</button><button type="button" class="rtk" data-rt="ulflytta" aria-pressed="${fl}">Move the image</button></div>
      ${sk ? `<p class="rthj">${two ? "Enter the real distance between A and B." : this.ulP && this.ulP.length ? "Tap point B." : "Tap point A in the image – one end of a distance you know, for example a dimensioned wall."}</p>` : ""}
      ${two ? `<div class="rtpar"><label for="rtulm">Distance A–B (m)<input id="rtulm" data-ul="mat" inputmode="decimal" autocomplete="off" placeholder="${esc(m2(this.ulDist(u)))}"></label></div>
        <button type="button" class="rtk sg-knapp primar" data-rt="ulsatt">${this.ulCheck ? "Compare" : "Use the scale"}</button>` : ""}
      ${!sk && u.measures && this.krMode !== "plot" && !this.vfCurrent?.() && !this.vg().length ? `<div class="rtrad"><button type="button" class="rtk sg-knapp primar" data-rt="vfhitta"${this.vfUp ? ' disabled aria-busy="true"' : ""}>Suggest walls from the image</button></div>` : ""}
      ${pictureHtml(u, sk && !!this.ulCheck, this.inFeet?.())}
      ${this.krMode === "plot" ? "" : `<label for="rtult">Thickness of the walls in the picture (cm)<input id="rtult" data-ul="thick" inputmode="decimal" value="${esc(number((this.laterT || 0.15) * 100, 0))}" autocomplete="off"></label>
      <p class="rthj">Give it before you draw: then a wall drawn along the middle of the one in the picture gives the room its right size.</p>`}
      <div class="rtpar"><label for="rtulb">Image width (m)<input id="rtulb" data-ul="width" inputmode="decimal" value="${esc(m2(u.b * u.mpp))}" autocomplete="off"></label>
      <label for="rtulr">Rotation (°)<input id="rtulr" data-ul="rotation" inputmode="decimal" value="${esc(number(u.rotation, 1))}" autocomplete="off"></label></div>
      <div class="rtrad"><button type="button" class="rtk" data-rt="ulvrid">Rotate 90°</button><button type="button" class="rtk" data-rt="ulkort"${up}>Change: take a photo</button><button type="button" class="rtk" data-rt="ulvalj"${up}>Replace: choose an image</button><button type="button" class="rtk" data-rt="ulbort">Remove the underlay</button></div>
      <p class="rthj">${m2(u.b * u.mpp)} × ${m2(u.h * u.mpp)} m. ${say("The underlay is only visible here in the drawing tool, not in 3D. Undo also works for the underlay.")}</p>`;
  },
  ulDist(u) { const [a, b] = this.ulP; return Math.hypot(b[0] - a[0], b[1] - a[1]) * u.mpp; },
  ulModeAssign(l) {
    this.ulMode = this.ulMode === l ? null : l; if (!this.ulMode || l !== "scale") this.ulCheck = false; this.ulP = this.ulMode === "scale" ? [] : null; this.chain = null; this.roomP = null;
    if (this.ulMode === "scale") this.ulGroundOnImage();
    this.drawUl(); this.draw(); if (this.cv) this.cv.focus({ preventScroll: true });
    this.modeKey(!this.ulMode ? "Back to the drawing tool." : this.ulMode === "scale"
      ? "Scale: tap two points in the image with a known distance between them. Keyboard: the arrow keys move the cursor, Enter sets a point. Esc cancels."
      : "Move the image: drag it with your finger or the mouse, or use the arrow keys (with Shift 1 m). Esc finishes.", true);
  },
  ulGroundOnImage() {
    const u = this.ul(); if (!u) return; const q = this.ulToL(u, this.mark);
    if (Math.abs(q[0]) > u.b / 2 || Math.abs(q[1]) > u.h / 2) this.mark = [Math.round(u.x * 10) / 10, Math.round(u.z * 10) / 10];
  },
  ulShellPoint(p) {
    const u = this.ul(); if (!u) return;
    if (!this.ulP || this.ulP.length >= 2) this.ulP = [];
    this.ulP.push(this.ulToL(u, p));
    this.drawUl(); this.draw();
    if (this.ulP.length === 1) { this.modeKey("Point A set. Tap point B, the other end of the measurement.", true); return; }
    this.modeKey(say("Point B set ({a} m apart at the current scale). Enter the real distance in the side panel.", { a: m2(this.ulDist(u)) }), true);
    const i = this.dlg.querySelector("#rtulm"); if (i) i.focus();
  },
  ulAssignScale() {
    const u = this.ul(), i = this.dlg.querySelector("#rtulm"); if (!u || !i || !this.ulP || this.ulP.length < 2) return;
    const L = num(i.value), [a, b] = this.ulP, px = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!(L >= 0.1 && L <= 200)) { i.setAttribute("aria-invalid", "true"); i.focus(); return this.notify("Enter the distance in metres, between 0.1 and 200.", true); }
    if (px < 5) { this.ulP = []; this.drawUl(); this.draw(); return this.notify("The points are too close together in the image. Place them further apart.", true); }
    const near = 3 / (this.view.s * u.mpp);   // a tap can be off by about 3 pixels on the screen
    if (this.ulCheck) {
      this.before(); u.measures = moreScale(u, a, b, L, near); this.ulCancel(); this.after(pictureText(u, this.inFeet?.()));
      return this.dlg.querySelector('[data-rt="ulprov"]')?.focus();
    }
    const mpp = Math.min(1, Math.max(1e-4, L / px)), A = this.ulToV(u, a), f = mpp / u.mpp;
    this.before(); u.x = r2(A[0] + (u.x - A[0]) * f); u.z = r2(A[1] + (u.z - A[1]) * f); u.mpp = mpp; u.measures = firstScale(a, b, L, near); this.unscaledPictures?.delete(u.media);
    this.ulMode = null; this.ulP = null; this.adapt?.();
    this.after(say(this.krMode === "plot" || this.vg().length ? "The scale is set: {a} m between A and B. The image is {b} × {c} m. Draw the walls on top." : "The scale is set: {a} m between A and B. The image is {b} × {c} m. Choose Suggest walls from the image, or draw the walls on top.", { a: m2(L), b: m2(u.b * u.mpp), c: m2(u.h * u.mpp) }));
    const next = this.dlg.querySelector('.rtul [data-rt="vfhitta"]') || this.cv; if (next) next.focus({ preventScroll: next === this.cv });
  },
  ulRelocate(dx, dz) { const u = this.ul(); if (!u) return; u.x = r2(u.x + dx); u.z = r2(u.z + dz); this.draw(); },
  ulInput(e) {
    const t = e.target; if (t.dataset.ul !== "op") return;
    const u = this.ul(); if (!u) return;
    u.op = Math.max(0.1, Math.min(1, Number(t.value) / 100));
    const o = t.parentElement.querySelector("output"); if (o) o.textContent = Math.round(u.op * 100) + " %";
    t.setAttribute("aria-valuetext", Math.round(u.op * 100) + " %"); this.draw();
  },
  ulOthers(t) {
    if (t.id === "rtulk" || t.id === "rtulv") { this.ulLoadUp(t); return true; }
    const f = t.dataset.ul, u = this.ul(); if (!f) return false; if (!u) return true;
    if (f === "op" || f === "mat") return true;
    if (f === "isVisible") { this.before(); u.isVisible = t.checked; this.after(u.isVisible ? "The underlay is shown." : "The underlay is hidden. Tick Show underlay to see it again."); return true; }
    if (f === "thick") {
      const v = num(t.value) / 100; if (!(v >= 0.05 && v <= 1)) { t.value = number((this.laterT || 0.15) * 100, 0); this.notify("The thickness must be between 5 and 100 cm.", true); return true; }
      this.thicknessWritten(v); const i = this.dlg.querySelector("#rtvt:not([data-vv])"); if (i) i.value = number(v * 100, 0);
      this.modeKey(say("New walls are {a} cm thick.", { a: number(v * 100, 0) }), true); return true;
    }
    if (f === "width") {
      const B = t.value.trim() ? num(t.value) : NaN;
      if (!(B >= 0.2 && B <= 400)) { t.value = m2(u.b * u.mpp); this.notify("The width must be between 0.2 and 400 metres.", true); return true; }
      this.before(); this.unscaledPictures?.delete(u.media); u.mpp = Math.min(1, Math.max(1e-4, B / u.b)); u.measures = widthScale(u, B); this.after(say("The image is {b} × {c} m.", { b: m2(u.b * u.mpp), c: m2(u.h * u.mpp) })); return true;
    }
    if (f === "rotation") {
      const g = t.value.trim() ? num(t.value) : NaN; if (!Number.isFinite(g)) { t.value = number(u.rotation, 1); this.notify("Enter the rotation in degrees, for example 2.5.", true); return true; }
      this.before(); u.rotation = Math.round(angle(g) * 10) / 10; this.after(say("The image is rotated {a}°.", { a: number(u.rotation, 1) })); return true;
    }
    return true;
  },
  ulClick(a) {
    if (!a.startsWith("ul")) return false;
    const u = this.ul();
    if (a === "ulkort" || a === "ulvalj") { const i = this.dlg.querySelector(a === "ulkort" ? "#rtulk" : "#rtulv"); if (i) { i.value = ""; i.click(); } return true; }
    if (!u) return true;
    if (a === "ulskala" || a === "ulprov") { const check = a === "ulprov"; if (this.ulMode === "scale" && !!this.ulCheck !== check) this.ulMode = null; this.ulCheck = check; this.ulModeAssign("scale"); }
    else if (a === "ulflytta") this.ulModeAssign("relocate");
    else if (a === "ulsatt") this.ulAssignScale();
    else if (a === "ulvrid") { this.before(); u.rotation = Math.round(angle(u.rotation + 90) * 10) / 10; this.after(say("The image is rotated {a}°.", { a: number(u.rotation, 1) })); }
    else if (a === "ulbort") {
      this.before(); this.plan.underlay = this.plan.underlay.filter((x) => x !== u); this.ulMode = null; this.ulP = null;
      this.after("The underlay has been removed. Undo restores it."); const b = this.dlg.querySelector('.rtul:not([hidden]) [data-rt="ulvalj"],[data-rt="have"]'); if (b) b.focus();
    }
    return true;
  },
  ulCancel() { this.ulMode = null; this.ulP = null; this.ulCheck = false; },
  async ulLoadUp(inp) {
    const fil = inp.files && inp.files[0]; if (!fil) return;
    const storey = this.ulStorey();
    this.ulUp = true; this.drawUl(); this.notify("Loading the image …");
    try {
      if (fil.type && !/^image\//.test(fil.type)) throw new Error("the file is not an image");
      const j = await toJpeg(fil);
      const media = await loadUp(this.k, j.blob);
      if (!this.dlg || !this.dlg.open || this.stopped) { await takeAwayMedia(this.k, media); return; }
      (this.ulNewer ||= new Set()).add(media);
      await this.ulCacha(media, j.blob);
      const pl = this.plan, old = (pl.underlay || []).find((u) => u.storey === storey), hn = this.corner(false);
      let width = 12, cx = this.view.cx, cz = this.view.cz;
      if (old) { width = old.b * old.mpp; cx = old.x; cz = old.z; }
      else if (hn.length > 1) {
        const xs = hn.map((q) => q[0]), zs = hn.map((q) => q[1]);
        width = Math.max(4, (Math.max(...xs) - Math.min(...xs)) * 1.1); cx = (Math.max(...xs) + Math.min(...xs)) / 2; cz = (Math.max(...zs) + Math.min(...zs)) / 2;
      }
      const u = { storey, media, b: j.b, h: j.h, x: r2(cx), z: r2(cz), mpp: Math.min(1, Math.max(1e-4, width / j.b)), rotation: 0, op: old ? old.op : 0.5, isVisible: true };
      this.before(); pl.underlay = (pl.underlay || []).filter((x) => x.storey !== storey).concat(u);
      if (storey >= 0 && this.storey !== storey) this.swapStorey(storey);
      if (!old && !hn.length) this.adapt();
      (this.unscaledPictures ||= new Set()).add(media);
      this.ulUp = false; this.ulMode = "scale"; this.ulP = []; this.chain = null; this.roomP = null; this.ulGroundOnImage();
      this.after(`The image is under the drawing area. Set the scale: tap two points in the image with a known measurement between them (or enter the image width in the side panel).`);
      if (this.cv) this.cv.focus({ preventScroll: true });
    } catch (e) {
      this.ulUp = false; this.drawUl();
      this.notify(say("Could not insert the image: {a}.", { a: why(e) }), true);
      const b = this.dlg && this.dlg.querySelector('.rtul:not([hidden]) [data-rt="ulvalj"],[data-rt="have"]'); if (b) b.focus();
    }
  },
  async ulCacha(media, blob) {
    const img = new Image(), url = URL.createObjectURL(blob);
    await new Promise((ok) => { img.onload = ok; img.onerror = ok; img.src = url; });
    (this.ulC ||= new Map()).set(media, { img, ok: img.naturalWidth > 0, blob });
  },

  ulTidy(candidates, keep, drafts = []) {
    const usr = new Set((keep || []).map((u) => u.media)), held = drafts.map((d) => d.plan).join();   // a drawing that is not saved yet still has its picture
    for (const m of new Set(candidates)) if (m && !usr.has(m) && !held.includes(m)) { this.ulAway(m).catch(() => {}); if (this.ulC) this.ulC.delete(m); }
  },
  async ulAway(m) { if (this.demo || !(await (await import("./multi-house.js")).pictureIsUsed(this.k, m))) await takeAwayMedia(this.k, m); },   // a restore point or another house can have it
  ulAfterSave(before, fresh) { this.ulTidy([...(before || []).map((u) => u.media), ...(this.ulNewer || [])], fresh, this.drafts?.beside()); this.ulNewer = new Set(); },
  ulAtClose() {
    let sp = []; try { sp = JSON.parse(this.saved || "{}").underlay || []; } catch (e) {}
    this.ulTidy([...(this.ulNewer || [])], sp, this.drafts?.all()); this.ulNewer = new Set(); this.ulCancel();
  },

  async ulExport() {
    const itemList = []; let error = 0;
    for (const u of this.plan.underlay || []) {
      try {
        const c = this.ulC && this.ulC.get(u.media); let blob = c && c.blob;
        if (!blob) { const r = await fetch(await imageUrl(this.k, u.media)); if (!r.ok) throw new Error(String(r.status)); blob = await r.blob(); }
        const { media, ...rest } = u; itemList.push(Object.assign(rest, { data: await toDataUrl(blob) }));
      } catch (e) { error++; }
    }
    return { itemList, error };
  },

  async ulImport(itemList) {
    const out = []; let error = 0;
    for (const u of Array.isArray(itemList) ? itemList.slice(0, 4) : []) {
      const blob = u && typeof u.data === "string" ? fromDataUrl(u.data) : null; if (!blob) { if (u) error++; continue; }
      try {
        const j = await toJpeg(blob), media = await loadUp(this.k, j.blob);
        (this.ulNewer ||= new Set()).add(media); await this.ulCacha(media, j.blob);
        const f = j.b / (Number(u.b) || j.b), { data, ...rest } = u;
        if (!(u.mpp > 0) || ![u.x,u.z,u.rotation].every(Number.isFinite)) (this.unscaledPictures ||= new Set()).add(media);
        out.push(Object.assign(rest, { media, b: j.b, h: j.h, mpp: (Number(u.mpp) || 0.01) / f, ...(u.measures ? { measures: resized(u, f) } : {}) }));
      } catch (e) { error++; }
    }
    return { out, error };
  },
};
