// Underlag i husritaren (GENOMGANG #23): en bild (planritning, skiss, foto) under ritytan, en per våning, att rita av.
// Metoderna blandas in i husritaren (fn/ritare.js) och använder dess tillstånd (plan, van, vy, cv, fore/efter …).
// Bilden kodas om i en canvas (EXIF och plats försvinner, ≤ 2000 px, JPEG) och laddas upp till HA:s mediamapp
// (local/sgytor/underlag_*.jpg, samma mapp som Egna ytor 7e). Planen (sg_planritning.underlag) har bara läge, skala,
// vridning, synlighet och om den visas. "Spara som fil" bäddar in bilden i filen; "Öppna fil" laddar upp den igen.
// Bildens koordinater: q = [px, py] från bildens mitt; världen (m) = mitt + vridning(q · mpp).
import { esc, number } from "../oversikt.js";
import { num } from "./opp-typ.js";
import { UL_MEDIA_RE } from "./planbygge.js";
import * as M from "./media.js";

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

// fil eller blob → { blob (JPEG utan EXIF), b, h }
export async function toJpeg(fil) {
  if (fil.size > 40e6) throw new Error("bilden är större än 40 MB");
  let src;
  try { src = await createImageBitmap(fil, { imageOrientation: "from-image" }); }
  catch (e) {
    src = await new Promise((ok, error) => {
      const i = new Image(), u = URL.createObjectURL(fil);
      i.onload = () => { URL.revokeObjectURL(u); ok(i); };
      i.onerror = () => { URL.revokeObjectURL(u); error(new Error("bildformatet går inte att läsa här – prova JPEG eller PNG")); };
      i.src = u;
    });
  }
  const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight;
  if (!w0 || !h0) throw new Error("bilden är tom");
  const s = Math.min(1, MAXPX / Math.max(w0, h0)), b = Math.max(1, Math.round(w0 * s)), h = Math.max(1, Math.round(h0 * s));
  const c = document.createElement("canvas"); c.width = b; c.height = h;
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, b, h); x.drawImage(src, 0, 0, b, h);
  if (src.close) src.close();
  const blob = await new Promise((ok, error) => c.toBlob((bl) => (bl ? ok(bl) : error(new Error("bilden kunde inte kodas"))), "image/jpeg", 0.85));
  return { blob, b, h };
}
async function loadUp(k, blob) {
  const media = await M.loadUp(hass(k), "sgytor", blob, "underlag_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + ".jpg");
  if (!media || !UL_MEDIA_RE.test(media)) throw new Error("oväntat svar från HA");
  return media;
}
const takeAwayMedia = (k, media) => M.takeAway(hass(k), media);
const imageUrl = (k, media) => M.imageUrl(hass(k), "sgytor", media);
const toDataUrl = (blob) => new Promise((ok, error) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => error(new Error("bilden kunde inte läsas")); r.readAsDataURL(blob); });
function fromDataUrl(s) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(s); if (!m) return null;
  const bin = atob(m[2].replace(/\s/g, "")), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: m[1] });
}

export const underlayMethods = {
  ulStorey() { return this.krMode === "plot" ? -1 : this.storey; },   // tomtens underlag ligger på "våning" -1
  ul() { return (this.plan.underlay || []).find((u) => u.storey === this.ulStorey()) || null; },
  ulToV(u, q) { const r = u.rotation * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), X = q[0] * u.mpp, Z = q[1] * u.mpp; return [u.x + X * c - Z * s, u.z + X * s + Z * c]; },
  ulToL(u, p) { const r = -u.rotation * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), X = (p[0] - u.x) / u.mpp, Z = (p[1] - u.z) / u.mpp; return [X * c - Z * s, X * s + Z * c]; },
  ulCorner(u) { return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => this.ulToV(u, [a * u.b / 2, b * u.h / 2])); },
  ulImage(u) {   // laddad bild eller null (hämtas i bakgrunden; ritytan ritas om när den kommit)
    this.ulC ||= new Map();
    const c = this.ulC.get(u.media); if (c) return c.ok ? c.img : null;
    const e = { img: new Image(), ok: false }; this.ulC.set(u.media, e);
    imageUrl(this.k, u.media).then((url) => {
      e.img.onload = () => { e.ok = true; this.draw(); };
      e.img.onerror = () => { e.error = true; this.drawUl(); };
      e.img.src = url;
    }).catch(() => { e.error = true; this.drawUl(); });
    return null;
  },

  // ---------- ritytan ----------
  drawUnderlay(x) {   // under rutnätet
    const u = this.ul(); if (!u || !u.isVisible) return;
    const img = this.ulImage(u); if (!img) return;
    const [sx, sy] = this.toSk([u.x, u.z]), k = u.mpp * this.view.s;
    x.save(); x.globalAlpha = u.op; x.translate(sx, sy); x.rotate(u.rotation * Math.PI / 180); x.scale(k, k);
    x.imageSmoothingQuality = "high"; x.drawImage(img, -u.b / 2, -u.h / 2, u.b, u.h); x.restore();
  },
  drawUlGround(x, label) {   // ovanpå allt: ramen när bilden flyttas, punkterna A och B när skalan sätts
    const u = this.ul(); if (!u || !this.ulMode) return;
    if (this.ulMode === "relocate") {
      x.setLineDash([8, 5]); x.strokeStyle = "#ffb020"; x.lineWidth = 2; x.beginPath();
      this.ulCorner(u).forEach((q, i) => { const [a, b] = this.toSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); x.stroke(); x.setLineDash([]);
      return;
    }
    const P = (this.ulP || []).map((q) => this.toSk(this.ulToV(u, q)));
    if (P.length === 1) P.push(this.toSk(this.mark));
    if (P.length === 2) {
      x.strokeStyle = "#0b0f1c"; x.lineWidth = 5; x.beginPath(); x.moveTo(P[0][0], P[0][1]); x.lineTo(P[1][0], P[1][1]); x.stroke();
      x.strokeStyle = "#ffb020"; x.lineWidth = 2; x.setLineDash([6, 4]); x.stroke(); x.setLineDash([]);
    }
    (this.ulP || []).forEach((_, i) => {
      const [a, b] = P[i]; x.fillStyle = "#14171f"; x.strokeStyle = "#ffb020"; x.lineWidth = 3; x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill(); x.stroke();
      x.textAlign = "center"; label(i ? "B" : "A", a, b - 20, "#ffd27a");
    });
  },

  // ---------- sidopanelen ----------
  drawUl() {
    const f = this.dlg && this.dlg.querySelector(".rtul"); if (!f) return;
    const u = this.ul(), vn = this.krMode === "plot" ? "tomten" : this.storeyName(this.storey).toLowerCase(), up = this.ulUp ? ' disabled aria-busy="true"' : "";
    if (!u) {
      f.innerHTML = `<legend>Underlag att rita av</legend>
        <p class="rthj">Fotografera en planritning eller skiss, eller välj en bild. Den läggs under ritytan på ${esc(vn)}, så att du kan rita väggarna ovanpå. Sedan sätter du skalan med två punkter och ett mått du vet.</p>
        <div class="rtrad"><button type="button" class="rtk" data-rt="ulkort"${up}>Ta ett kort</button><button type="button" class="rtk" data-rt="ulvalj"${up}>Välj en bild</button></div>
        <p class="rthj">Bilden sparas i HA:s mediamapp när du sparar ritningen (utan platsuppgifter, högst 2000 px) och följer med i Spara som fil.</p>`;
      return;
    }
    const c = this.ulC && this.ulC.get(u.media), op = Math.round(u.op * 100), sk = this.ulMode === "scale", fl = this.ulMode === "relocate";
    const two = sk && this.ulP && this.ulP.length === 2;
    f.innerHTML = `<legend>Underlag på ${esc(vn)}</legend>
      ${c && c.error ? `<p class="rthj rtulfel">Bilden kunde inte hämtas från HA. Byt bild eller ta bort underlaget.</p>` : ""}
      <label class="rtrad" for="rtuls"><input type="checkbox" id="rtuls" data-ul="isVisible"${u.isVisible ? " checked" : ""}> Visa underlaget</label>
      <label for="rtulo">Synlighet <output for="rtulo">${op} %</output><input type="range" id="rtulo" data-ul="op" min="10" max="100" step="5" value="${op}" aria-valuetext="${op} %"></label>
      <div class="rtrad"><button type="button" class="rtk" data-rt="ulskala" aria-pressed="${sk}">Sätt skala med två punkter</button><button type="button" class="rtk" data-rt="ulflytta" aria-pressed="${fl}">Flytta bilden</button></div>
      ${sk ? `<p class="rthj">${two ? "Skriv hur långt det är mellan A och B i verkligheten." : this.ulP && this.ulP.length ? "Tryck på punkt B." : "Tryck på punkt A i bilden – ena änden av ett mått du vet, till exempel en måttsatt vägg."}</p>` : ""}
      ${two ? `<div class="rtpar"><label for="rtulm">Avstånd A–B (m)<input id="rtulm" data-ul="mat" inputmode="decimal" autocomplete="off" placeholder="${esc(m2(this.ulDist(u)))}"></label></div>
        <button type="button" class="rtk" data-rt="ulsatt">Använd skalan</button>` : ""}
      <div class="rtpar"><label for="rtulb">Bildens bredd (m)<input id="rtulb" data-ul="width" inputmode="decimal" value="${esc(m2(u.b * u.mpp))}" autocomplete="off"></label>
      <label for="rtulr">Vridning (°)<input id="rtulr" data-ul="rotation" inputmode="decimal" value="${esc(number(u.rotation, 1))}" autocomplete="off"></label></div>
      <div class="rtrad"><button type="button" class="rtk" data-rt="ulvrid">Vrid 90°</button><button type="button" class="rtk" data-rt="ulkort"${up}>Byt: ta ett kort</button><button type="button" class="rtk" data-rt="ulvalj"${up}>Byt: välj en bild</button><button type="button" class="rtk" data-rt="ulbort">Ta bort underlaget</button></div>
      <p class="rthj">${m2(u.b * u.mpp)} × ${m2(u.h * u.mpp)} m. Underlaget syns bara här i ritaren, inte i 3D. Ångra fungerar även för underlaget.</p>`;
  },
  ulDist(u) { const [a, b] = this.ulP; return Math.hypot(b[0] - a[0], b[1] - a[1]) * u.mpp; },
  ulModeAssign(l) {
    this.ulMode = this.ulMode === l ? null : l; this.ulP = this.ulMode === "scale" ? [] : null; this.chain = null; this.roomP = null;
    if (this.ulMode === "scale") this.ulGroundOnImage();
    this.drawUl(); this.draw(); if (this.cv) this.cv.focus({ preventScroll: true });
    this.modeKey(!this.ulMode ? "Tillbaka till ritverktyget." : this.ulMode === "scale"
      ? "Skala: tryck på två punkter i bilden med ett känt avstånd mellan. Tangentbord: piltangenterna flyttar markören, Enter sätter en punkt. Esc avbryter."
      : "Flytta bilden: dra den med fingret eller musen, eller använd piltangenterna (med Skift 1 m). Esc avslutar.", true);
  },
  ulGroundOnImage() {   // tangentbordets markör till bildens mitt om den står utanför bilden
    const u = this.ul(); if (!u) return; const q = this.ulToL(u, this.mark);
    if (Math.abs(q[0]) > u.b / 2 || Math.abs(q[1]) > u.h / 2) this.mark = [Math.round(u.x * 10) / 10, Math.round(u.z * 10) / 10];
  },
  ulShellPoint(p) {
    const u = this.ul(); if (!u) return;
    if (!this.ulP || this.ulP.length >= 2) this.ulP = [];
    this.ulP.push(this.ulToL(u, p));
    this.drawUl(); this.draw();
    if (this.ulP.length === 1) { this.modeKey("Punkt A satt. Tryck på punkt B, den andra änden av måttet.", true); return; }
    this.modeKey(`Punkt B satt (${m2(this.ulDist(u))} m isär med nuvarande skala). Skriv det verkliga avståndet i sidopanelen.`, true);
    const i = this.dlg.querySelector("#rtulm"); if (i) i.focus();
  },
  ulAssignScale() {
    const u = this.ul(), i = this.dlg.querySelector("#rtulm"); if (!u || !i || !this.ulP || this.ulP.length < 2) return;
    const L = num(i.value), [a, b] = this.ulP, px = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!(L >= 0.1 && L <= 200)) { i.setAttribute("aria-invalid", "true"); i.focus(); return this.notify("Skriv avståndet i meter, mellan 0,1 och 200.", true); }
    if (px < 5) { this.ulP = []; this.drawUl(); this.draw(); return this.notify("Punkterna ligger för nära varandra i bilden. Sätt dem längre isär.", true); }
    const mpp = Math.min(1, Math.max(1e-4, L / px)), A = this.ulToV(u, a), f = mpp / u.mpp;
    this.before(); u.x = r2(A[0] + (u.x - A[0]) * f); u.z = r2(A[1] + (u.z - A[1]) * f); u.mpp = mpp;   // punkt A står kvar
    this.ulMode = null; this.ulP = null;
    this.after(`Skalan är satt: ${m2(L)} m mellan A och B. Bilden är ${m2(u.b * u.mpp)} × ${m2(u.h * u.mpp)} m. Rita väggarna ovanpå.`);
    if (this.cv) this.cv.focus({ preventScroll: true });
  },
  ulRelocate(dx, dz) { const u = this.ul(); if (!u) return; u.x = r2(u.x + dx); u.z = r2(u.z + dz); this.draw(); },
  ulInput(e) {   // synligheten ändras direkt medan reglaget dras (utan ångra-steg för varje läge)
    const t = e.target; if (t.dataset.ul !== "op") return;
    const u = this.ul(); if (!u) return;
    u.op = Math.max(0.1, Math.min(1, Number(t.value) / 100));
    const o = t.parentElement.querySelector("output"); if (o) o.textContent = Math.round(u.op * 100) + " %";
    t.setAttribute("aria-valuetext", Math.round(u.op * 100) + " %"); this.draw();
  },
  ulOthers(t) {   // change-händelser för fälten med data-ul; true = hanterad
    if (t.id === "rtulk" || t.id === "rtulv") { this.ulLoadUp(t); return true; }
    const f = t.dataset.ul, u = this.ul(); if (!f) return false; if (!u) return true;
    if (f === "op" || f === "mat") return true;
    if (f === "isVisible") { this.before(); u.isVisible = t.checked; this.after(u.isVisible ? "Underlaget visas." : "Underlaget är dolt. Kryssa i Visa underlaget för att se det igen."); return true; }
    if (f === "width") {
      const B = t.value.trim() ? num(t.value) : NaN;
      if (!(B >= 0.2 && B <= 400)) { t.value = m2(u.b * u.mpp); this.notify("Bredden ska vara mellan 0,2 och 400 meter.", true); return true; }
      this.before(); u.mpp = Math.min(1, Math.max(1e-4, B / u.b)); this.after(`Bilden är ${m2(u.b * u.mpp)} × ${m2(u.h * u.mpp)} m.`); return true;
    }
    if (f === "rotation") {
      const g = t.value.trim() ? num(t.value) : NaN; if (!Number.isFinite(g)) { t.value = number(u.rotation, 1); this.notify("Skriv vridningen i grader, till exempel 2,5.", true); return true; }
      this.before(); u.rotation = Math.round(angle(g) * 10) / 10; this.after(`Bilden är vriden ${number(u.rotation, 1)}°.`); return true;
    }
    return true;
  },
  ulClick(a) {   // knappar med data-rt="ul…"; true = hanterad
    if (!a.startsWith("ul")) return false;
    const u = this.ul();
    if (a === "ulkort" || a === "ulvalj") { const i = this.dlg.querySelector(a === "ulkort" ? "#rtulk" : "#rtulv"); if (i) { i.value = ""; i.click(); } return true; }
    if (!u) return true;
    if (a === "ulskala") this.ulModeAssign("scale");
    else if (a === "ulflytta") this.ulModeAssign("relocate");
    else if (a === "ulsatt") this.ulAssignScale();
    else if (a === "ulvrid") { this.before(); u.rotation = Math.round(angle(u.rotation + 90) * 10) / 10; this.after(`Bilden är vriden ${number(u.rotation, 1)}°.`); }
    else if (a === "ulbort") {
      this.before(); this.plan.underlay = this.plan.underlay.filter((x) => x !== u); this.ulMode = null; this.ulP = null;
      this.after("Underlaget är borttaget. Ångra tar tillbaka det."); const b = this.dlg.querySelector('[data-rt="ulvalj"]'); if (b) b.focus();
    }
    return true;
  },
  ulCancel() { this.ulMode = null; this.ulP = null; },
  async ulLoadUp(inp) {
    const fil = inp.files && inp.files[0]; if (!fil) return;
    const storey = this.ulStorey();
    this.ulUp = true; this.drawUl(); this.notify("Läser in bilden …");
    try {
      if (fil.type && !/^image\//.test(fil.type)) throw new Error("filen är ingen bild");
      const j = await toJpeg(fil);
      const media = await loadUp(this.k, j.blob);
      if (!this.dlg || !this.dlg.open || this.stopped) { await takeAwayMedia(this.k, media); return; }
      (this.ulNewer ||= new Set()).add(media);
      await this.ulCacha(media, j.blob);
      const pl = this.plan, old = (pl.underlay || []).find((u) => u.storey === storey), hn = this.corner(false);
      let width = 12, cx = this.view.cx, cz = this.view.cz;   // ny bild: över det som redan är ritat, annars 12 m bred mitt i vyn
      if (old) { width = old.b * old.mpp; cx = old.x; cz = old.z; }
      else if (hn.length > 1) {
        const xs = hn.map((q) => q[0]), zs = hn.map((q) => q[1]);
        width = Math.max(4, (Math.max(...xs) - Math.min(...xs)) * 1.1); cx = (Math.max(...xs) + Math.min(...xs)) / 2; cz = (Math.max(...zs) + Math.min(...zs)) / 2;
      }
      const u = { storey, media, b: j.b, h: j.h, x: r2(cx), z: r2(cz), mpp: Math.min(1, Math.max(1e-4, width / j.b)), rotation: 0, op: old ? old.op : 0.5, isVisible: true };
      this.before(); pl.underlay = (pl.underlay || []).filter((x) => x.storey !== storey).concat(u);
      if (storey >= 0 && this.storey !== storey) this.swapStorey(storey);
      if (!old && !hn.length) this.adapt();
      this.ulUp = false; this.ulMode = "scale"; this.ulP = []; this.chain = null; this.roomP = null; this.ulGroundOnImage();
      this.after(`Bilden ligger under ritytan. Sätt skalan: tryck på två punkter i bilden med ett känt mått mellan (eller skriv bildens bredd i sidopanelen).`);
      if (this.cv) this.cv.focus({ preventScroll: true });
    } catch (e) {
      this.ulUp = false; this.drawUl();
      this.notify(`Kunde inte lägga in bilden: ${e && e.message ? e.message : "fel"}.`, true);
      const b = this.dlg && this.dlg.querySelector('[data-rt="ulvalj"]'); if (b) b.focus();
    }
  },
  async ulCacha(media, blob) {
    const img = new Image(), url = URL.createObjectURL(blob);
    await new Promise((ok) => { img.onload = ok; img.onerror = ok; img.src = url; });
    (this.ulC ||= new Map()).set(media, { img, ok: img.naturalWidth > 0, blob });
  },
  // bilder som laddats upp eller bytts ut men inte används i 'behall' tas bort ur mediamappen
  ulTidy(candidates, keep) {
    const usr = new Set((keep || []).map((u) => u.media));
    for (const m of new Set(candidates)) if (m && !usr.has(m)) { takeAwayMedia(this.k, m); if (this.ulC) this.ulC.delete(m); }
  },
  ulAfterSave(before, fresh) { this.ulTidy([...(before || []).map((u) => u.media), ...(this.ulNewer || [])], fresh); this.ulNewer = new Set(); },
  ulAtClose() {   // stängd utan att spara: nyss uppladdade bilder som inte finns i den sparade ritningen tas bort
    let sp = []; try { sp = JSON.parse(this.saved || "{}").underlay || []; } catch (e) {}
    this.ulTidy([...(this.ulNewer || [])], sp); this.ulNewer = new Set(); this.ulCancel();
  },
  // Spara som fil: bilderna inbäddade som data-URL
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
  // Öppna fil: inbäddade bilder kodas om och laddas upp; ger underlag med media (bilder som inte går att läsa hoppas över)
  async ulImport(itemList) {
    const out = []; let error = 0;
    for (const u of Array.isArray(itemList) ? itemList.slice(0, 4) : []) {
      const blob = u && typeof u.data === "string" ? fromDataUrl(u.data) : null; if (!blob) { if (u) error++; continue; }
      try {
        const j = await toJpeg(blob), media = await loadUp(this.k, j.blob);
        (this.ulNewer ||= new Set()).add(media); await this.ulCacha(media, j.blob);
        const f = j.b / (Number(u.b) || j.b), { data, ...rest } = u;
        out.push(Object.assign(rest, { media, b: j.b, h: j.h, mpp: (Number(u.mpp) || 0.01) / f }));
      } catch (e) { error++; }
    }
    return { out, error };
  },
};
