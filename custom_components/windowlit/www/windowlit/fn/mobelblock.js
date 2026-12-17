// N15 / REGISTER PRODUKT-I48 (förebild bild 37, 39): möbelblock i Inred – en grupp möbler (R4c "Ta med fler") som en enhet.
// - Kopiera gruppen (Ctrl+D när fler följer med): alla kopieras i en skrivning, bredvid där det är ledigast, och blir ett ångersteg.
//   Kopian är vald som grupp direkt, så den kan dras dit den ska.
// - Spara som block: gruppen sparas med namn i sg_mobelblock (husets lagring, alla skärmar, tvillingfilen). Lägg in block = mitt i vyn,
//   samma vridning som när det sparades, valt som grupp. Varje del blir ett vanligt tillagt föremål (fm_…) – inget nytt att bygga i 3D.
// - Modellens möbler i en grupp blir kopior (kopia: <modellens namn>), egna föremål kopieras med form, mått och färger.
// Bara med nya designen (dataset.design = 2). Laddas av fn/inredmodul.js; this.m = Inred-modulen, this.k = kortet.
import { esc } from "./text.js";
import { FM_ID, newItemId, validItems, family } from "./byggsats.js";
import { surfaceUnder } from "./placering.js";
import { ask } from "./stil.js";

export const BLOCK_KEY = "sg_mobelblock";
const MAX = 40;
const number = (v, a, b) => typeof v === "number" && Number.isFinite(v) && v >= a && v <= b;
const r2 = (v) => Math.round(v * 100) / 100, gr = (v) => ((Math.round(v) % 360) + 360) % 360;

/** För tvillingfilen och läsningen: true eller orsak. */
export function validBlock(id, x) {
  if (!/^blk_\w{1,40}$/.test(id)) return "felaktigt block-id";
  if (!x || typeof x !== "object" || typeof x.nameLabel !== "string" || !x.nameLabel.trim() || x.nameLabel.length > 60) return "namnet saknas eller är för långt";
  if (!Array.isArray(x.parts) || !x.parts.length || x.parts.length > MAX) return `blocket ska ha 1–${MAX} delar`;
  for (const d of x.parts) {
    if (!d || !number(d.dx, -50, 50) || !number(d.dz, -50, 50) || !number(d.over, -5, 20) || !number(d.drikt, -3600, 3600)) return "en del har felaktigt läge";
    const ok = validItems("fm_kontroll", { ...d.entry, x: 0, z: 0, y: 0, aimDir: 0 }); if (ok !== true) return `en del: ${ok}`;
  }
  return true;
}

// N15-20: blocken som fil. Ogiltiga och redan inlästa hoppas över, befintliga skrivs aldrig över.
export const blockFile = (list) => ({ format: "sg-mobelblock", version: 1, blocks: list });
export function fromBlockFile(data, have) {
  if (!data || data.format !== "sg-mobelblock" || !data.blocks || typeof data.blocks !== "object") return null;
  const known = new Set(Object.values(have || {}).map((b) => JSON.stringify(b))), add = {}; let skipped = 0;
  for (const [id, b] of Object.entries(data.blocks)) {
    if (validBlock(id, b) !== true || known.has(JSON.stringify(b))) { skipped++; continue; }
    let free = id; for (let n = 2; (have && have[free]) || add[free]; n++) free = `${id.slice(0, 36)}_${n}`;
    add[free] = b; known.add(JSON.stringify(b));
  }
  return { add, skipped };
}

/** N15-20: blocket sett uppifrån (ritas bara ur blockets data; mått saknas för kopierade möbler → 60 × 60 cm) */
export function blockMiniature(b) {
  const boxes = (b.parts || []).map((d) => ({ x: d.dx * 100, z: d.dz * 100, w: Number(d.entry.m?.[0]) || 60, h: Number(d.entry.m?.[1]) || 60, a: -(d.drikt || 0) }));
  if (!boxes.length) return "";
  const reach = (q) => Math.hypot(q.w, q.h) / 2, n = (v) => Math.round(v);
  const x0 = Math.min(...boxes.map((q) => q.x - reach(q))), z0 = Math.min(...boxes.map((q) => q.z - reach(q)));
  const size = n(Math.max(Math.max(...boxes.map((q) => q.x + reach(q))) - x0, Math.max(...boxes.map((q) => q.z + reach(q))) - z0));
  return `<svg width="40" height="40" viewBox="${n(x0)} ${n(z0)} ${size} ${size}" aria-hidden="true" focusable="false" style="vertical-align:middle;margin-right:6px">${boxes.map((q) =>
    `<rect x="${n(q.x - q.w / 2)}" y="${n(q.z - q.h / 2)}" width="${n(q.w)}" height="${n(q.h)}" transform="rotate(${n(q.a)} ${n(q.x)} ${n(q.z)})" fill="none" stroke="currentColor" stroke-width="${n(size / 30) || 1}"/>`).join("")}</svg>`;
}
export class Block {
  constructor(m) { this.m = m; this.k = m.k; this.itemList = {}; this.read(); }
  async read() {
    try { const v = await this.k._readOut(BLOCK_KEY) || {}; this.itemList = Object.fromEntries(Object.entries(v).filter(([id, x]) => validBlock(id, x) === true)); }
    catch (e) { this.itemList = {}; }
    if (this.m.turnedOn && !this.m.draft) this.m.draw();
  }

  // ---------- gruppen som delar ----------
  parts() {   // [{ post, x, z, y, rikt, namn }] för det som är i handen + de som följer med; huvudmöbeln först
    const m = this.m, k = this.k, u = m.draft, L = m.layer(), out = [];
    const add = (id, p) => {
      const f = L[id], fm = FM_ID.test(id);
      if (fm && !f) return;
      const entry = fm ? JSON.parse(JSON.stringify(f)) : { copyOf: id, nameLabel: k._itemsName(id).slice(0, 60) };
      for (const n of ["x", "z", "y", "aimDir", "replaces"]) delete entry[n];
      out.push({ entry, x: p.x, z: p.z, y: p.y || 0, aimDir: p.aimDir || 0, nameLabel: entry.nameLabel });
    };
    add(u.type === "modelRef" && !u.copyOf ? u.modelRef : u.id, u);
    for (const q of m.including || []) add(q.id, m.withPlace(q.id));
    return out;
  }
  obstacle(D) {   // möblernas lådor utom gruppens egna (för att hitta en ledig plats)
    const k = this.k, custom = new Set(), u = this.m.draft;
    for (const id of [u.id, u.modelRef, ...this.m.withIds()]) if (id) { custom.add(id); for (const n of family(k._data, id) || []) custom.add(n); }
    for (const d of D) if (d.entry.copyOf) custom.add(d.entry.copyOf);
    return [...k._objBox()].filter(([n, b]) => !custom.has(n) && (/^(mobel_|fm_|dack_altan_mobel_)/.test(n) || k._plotItem(n)) && !/matta|golvskydd|utekok_golv/.test(n) && b.max.y - b.min.y >= 0.03);
  }
  vacant(D) {   // förskjutning {dx, dz} bredvid gruppen där det krockar minst, helst i samma rum
    const k = this.k, B = this.obstacle(D), h = 0.35;
    const x1 = Math.min(...D.map((d) => d.x)) - h, x2 = Math.max(...D.map((d) => d.x)) + h, z1 = Math.min(...D.map((d) => d.z)) - h, z2 = Math.max(...D.map((d) => d.z)) + h;
    const room = k._roomAt(D[0].x, D[0].z); let bestOf = null, ba = Infinity;
    for (const [dx, dz] of [[x2 - x1 + 0.1, 0], [-(x2 - x1 + 0.1), 0], [0, z2 - z1 + 0.1], [0, -(z2 - z1 + 0.1)]]) {
      let a = room && k._roomAt(D[0].x + dx, D[0].z + dz) !== room ? 5 : 0;
      for (const d of D) for (const [, b] of B) {
        const ox = Math.min(d.x + dx + h, b.max.x) - Math.max(d.x + dx - h, b.min.x), oz = Math.min(d.z + dz + h, b.max.z) - Math.max(d.z + dz - h, b.min.z);
        if (ox > 0 && oz > 0) a += ox * oz;
      }
      if (a < ba - 1e-4) { ba = a; bestOf = { dx, dz }; }
    }
    return bestOf;
  }
  async writeParts(D, text) {   // D med x, z, y, rikt i världen → nya föremål, ett ångersteg, och gruppen vald
    const m = this.m, poster = {}, before = {};
    for (const d of D) {
      const id = newItemId(), entry = { ...d.entry, x: r2(d.x), z: r2(d.z), y: Math.round(d.y * 1000) / 1000, aimDir: gr(d.aimDir) };
      const ok = validItems(id, entry); if (ok !== true) return m.notify(`Kan inte spara: ${d.nameLabel}: ${ok}.`);
      poster[id] = entry; before[id] = null;
    }
    m.withClear(); m.cancel(true); m.saveStart(); m.notify("Sparar och bygger om huset …");
    try { await m.write((v) => Object.assign(v, poster)); }
    catch (e) { m.saving = false; m.draw(); return m.notify("Kunde inte spara (" + (e && e.message || "error") + "). Inget har ändrats."); }
    m.saving = false; m.undoBars(text, before);
    await m.rebuild(`${text} – syns på alla skärmar. Gruppen är vald: dra den dit den ska stå och tryck Spara.`, true);
    this.choose(Object.keys(poster));
  }
  choose(ids) {   // efter ombyggnaden: första delen i handen, de andra följer med (R4c). Ombyggnaden kan ha startat en ny Inred-instans.
    const m = this.k._fmActive || this.m;
    try { m.openUp(ids[0]); for (const id of ids.slice(1)) if (!m.withCan(id)) m.withAdd(id); m.withShow(); m.draw(); this.k._drawNow(); } catch (e) { console.error(e); }
  }

  // ---------- åtgärder ----------
  copy() {
    const m = this.m; if (m.busy()) return;
    if (m.modified()) return m.notify("Spara eller avbryt det du har i handen först, sedan Kopiera gruppen.");
    const D = this.parts(); if (D.length < 2) return m.notify("Välj fler möbler med Ta med fler, sedan Kopiera gruppen.");
    const o = this.vacant(D);
    return this.writeParts(D.map((d) => ({ ...d, x: d.x + o.dx, z: d.z + o.dz })), `Kopierade gruppen (${D.length} möbler)`);
  }
  async save(nameLabel) {
    const m = this.m, k = this.k, D = this.parts(); nameLabel = String(nameLabel || "").trim().slice(0, 60);
    if (!nameLabel) { m.notify("Ge blocket ett namn."); const f = m.panel.querySelector("[data-blk=nameLabel]"); if (f) f.focus(); return; }
    const h = D[0], v = ((h.aimDir || 0) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v);
    const parts = D.map((d) => {
      const dx = d.x - h.x, dz = d.z - h.z, surface = surfaceUnder(k, d.x, d.z, { floor: true, deck: true });
      return { entry: d.entry, dx: r2(dx * c - dz * s), dz: r2(dx * s + dz * c), over: Math.round((d.y - (surface ? surface.y : 0)) * 1000) / 1000, drikt: gr(d.aimDir - h.aimDir) };
    });
    const id = newItemId("blk_").replace(/[^\w]/g, ""), blk = { nameLabel, aimDir: gr(h.aimDir), parts }, ok = validBlock(id, blk);
    if (ok !== true) return m.notify(`Kan inte spara blocket: ${ok}.`);
    try { await k._others(BLOCK_KEY, (x) => { x[id] = blk; }); } catch (e) { return m.notify("Kunde inte spara blocket. Inget har ändrats."); }
    this.itemList[id] = blk; this.nameOn = false; m.draw(); m.notify(`Blocket ${nameLabel} sparat (${parts.length} möbler). Lägg in det från Föremål-listan, i det här eller ett annat rum.`);
  }
  add(id) {
    const m = this.m, b = this.itemList[id]; if (!b || m.busy()) return;
    if (m.draft && m.modified()) return m.notify("Spara eller avbryt det du har i handen först, sedan Lägg in block.");
    const p = m.startPlace(), v = (b.aimDir * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v);
    const D = b.parts.map((d) => {
      const x = p.x + d.dx * c + d.dz * s, z = p.z - d.dx * s + d.dz * c, surface = surfaceUnder(this.k, x, z, { floor: true, deck: true });
      return { entry: d.entry, nameLabel: d.entry.nameLabel, x, z, y: (surface ? surface.y : 0) + d.over, aimDir: b.aimDir + d.drikt };
    });
    return this.writeParts(D, `La in blocket ${b.nameLabel} (${D.length} möbler)`);
  }
  async takeAway(id) {
    const b = this.itemList[id]; if (!b) return;
    if (!(await ask(this.k, { title: `Ta bort blocket ${b.nameLabel}?`, text: "Möblerna som redan lagts in står kvar.", ja: "Ta bort blocket", dangerous: true }))) return;
    try { await this.k._others(BLOCK_KEY, (x) => { delete x[id]; }); } catch (e) { return this.m.notify("Kunde inte ta bort blocket."); }
    delete this.itemList[id]; this.m.draw(); this.m.notify(`Blocket ${b.nameLabel} borttaget. Möblerna i huset står kvar.`);
  }

  exportFile() {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(blockFile(this.itemList), null, 2)], { type: "application/json" }));
    a.download = "sg-mobelblock.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    this.m.notify(`${Object.keys(this.itemList).length} block sparade som fil.`);
  }
  async importFile(file) {
    let r = null;
    try { r = file && file.size < 1e6 ? fromBlockFile(JSON.parse(await file.text()), this.itemList) : null; } catch (e) { r = null; }
    if (!r) return this.m.notify("Filen är inte en blockfil. Inget har ändrats.");
    const n = Object.keys(r.add).length;
    if (n) { try { await this.k._others(BLOCK_KEY, (x) => { Object.assign(x, r.add); }); } catch (e) { return this.m.notify("Kunde inte spara blocken. Inget har ändrats."); } Object.assign(this.itemList, r.add); }
    this.m.draw(); this.m.notify(`${n} block inlästa${r.skipped ? `, ${r.skipped} överhoppade (fanns redan eller är ogiltiga)` : ""}.`);
  }
  pickFile() {
    const f = document.createElement("input"); f.type = "file"; f.accept = ".json,application/json"; f.onchange = () => this.importFile(f.files && f.files[0]); f.click();
  }

  // ---------- panelen ----------
  toolsHtml() {   // under "Ta med fler" när en grupp är i handen
    const n = (this.m.including || []).length; if (!n) return "";
    return `<div class="fmk"><button type="button" data-fm="blkkop" aria-keyshortcuts="Control+D">Kopiera gruppen</button><button type="button" data-fm="blkny" aria-expanded="${!!this.nameOn}">Spara som block …</button></div>`
      + (this.nameOn ? `<div class="fmk"><label>Blockets namn <input data-blk="nameLabel" maxlength="60" placeholder="t.ex. Köket" autocomplete="off"></label><button type="button" data-fm="blkspara">Spara block</button></div>` : "");
  }
  listHtml(haze) {   // i Föremål-listan när inget är i handen
    const L = Object.entries(this.itemList);
    return `<fieldset><legend>Möbelblock (${L.length})</legend>${L.length ? `<ul class="fmlista">${L.map(([id, b]) => `<li><button type="button" data-fm="blklagg" data-v="${esc(id)}"${haze}>Lägg in</button> ${blockMiniature(b)}${esc(b.nameLabel)} (${b.parts.length} möbler) <button type="button" data-fm="blkbort" data-v="${esc(id)}" aria-label="Ta bort blocket ${esc(b.nameLabel)}"${haze}>Ta bort</button></li>`).join("")}</ul>`
      : "<p>Ett block är en grupp möbler, t.ex. ett kök, som läggs in på en gång. Välj en möbel, Ta med fler, sedan Spara som block.</p>"}<div class="fmk">${L.length ? `<button type="button" data-fm="blkut">Spara blocken som fil</button>` : ""}<button type="button" data-fm="blkin"${haze}>Läs in blockfil</button></div></fieldset>`;
  }
  click(a, b) {   // true = hanterad
    if (a === "blkkop") { this.copy(); return true; }
    if (a === "blkny") { this.nameOn = !this.nameOn; this.m.draw(); const f = this.nameOn && this.m.panel.querySelector("[data-blk=nameLabel]"); if (f) f.focus(); return true; }
    if (a === "blkspara") { const f = this.m.panel.querySelector("[data-blk=nameLabel]"); this.save(f && f.value); return true; }
    if (a === "blklagg") { this.add(b.dataset.v); return true; }
    if (a === "blkut") { this.exportFile(); return true; }
    if (a === "blkbort") { this.takeAway(b.dataset.v); return true; }
    if (a === "blkut") { this.exportFile(); return true; }
    if (a === "blkin") { this.pickFile(); return true; }
    return false;
  }
}
