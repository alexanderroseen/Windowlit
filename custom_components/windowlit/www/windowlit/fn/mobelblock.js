// N15 / REGISTER PRODUKT-I48 (förebild bild 37, 39): möbelblock i Inred – en grupp möbler (R4c "Ta med fler") som en enhet.
// - Kopiera gruppen (Ctrl+D när fler följer med): alla kopieras i en skrivning, bredvid där det är ledigast, och blir ett ångersteg.
//   Kopian är vald som grupp direkt, så den kan dras dit den ska.
// - Spara som block: gruppen sparas med namn i sg_mobelblock (husets lagring, alla skärmar, tvillingfilen). Lägg in block = mitt i vyn,
//   samma vridning som när det sparades, valt som grupp. Varje del blir ett vanligt tillagt föremål (fm_…) – inget nytt att bygga i 3D.
// - Modellens möbler i en grupp blir kopior (kopia: <modellens namn>), egna föremål kopieras med form, mått och färger.
// Bara med nya designen (dataset.design = 2). Laddas av fn/inredmodul.js; this.m = Inred-modulen, this.k = kortet.
import { esc } from "./text.js";
import { FM_ID, nyttId, giltigForemal, familj } from "./byggsats.js";
import { ytaUnder } from "./placering.js";
import { fraga } from "./stil.js";

export const BLOCK_NYCKEL = "sg_mobelblock";
const MAX = 40;
const tal = (v, a, b) => typeof v === "number" && Number.isFinite(v) && v >= a && v <= b;
const r2 = (v) => Math.round(v * 100) / 100, gr = (v) => ((Math.round(v) % 360) + 360) % 360;

/** För tvillingfilen och läsningen: true eller orsak. */
export function giltigtBlock(id, x) {
  if (!/^blk_\w{1,40}$/.test(id)) return "felaktigt block-id";
  if (!x || typeof x !== "object" || typeof x.namn !== "string" || !x.namn.trim() || x.namn.length > 60) return "namnet saknas eller är för långt";
  if (!Array.isArray(x.delar) || !x.delar.length || x.delar.length > MAX) return `blocket ska ha 1–${MAX} delar`;
  for (const d of x.delar) {
    if (!d || !tal(d.dx, -50, 50) || !tal(d.dz, -50, 50) || !tal(d.over, -5, 20) || !tal(d.drikt, -3600, 3600)) return "en del har felaktigt läge";
    const ok = giltigForemal("fm_kontroll", { ...d.post, x: 0, z: 0, y: 0, rikt: 0 }); if (ok !== true) return `en del: ${ok}`;
  }
  return true;
}

export class Block {
  constructor(m) { this.m = m; this.k = m.k; this.lista = {}; this.las(); }
  async las() {
    try { const v = await this.k._lasa(BLOCK_NYCKEL) || {}; this.lista = Object.fromEntries(Object.entries(v).filter(([id, x]) => giltigtBlock(id, x) === true)); }
    catch (e) { this.lista = {}; }
    if (this.m.pa && !this.m.utkast) this.m.rita();
  }

  // ---------- gruppen som delar ----------
  delar() {   // [{ post, x, z, y, rikt, namn }] för det som är i handen + de som följer med; huvudmöbeln först
    const m = this.m, k = this.k, u = m.utkast, L = m.lager(), ut = [];
    const lagg = (id, p) => {
      const f = L[id], fm = FM_ID.test(id);
      if (fm && !f) return;
      const post = fm ? JSON.parse(JSON.stringify(f)) : { kopia: id, namn: k._foremalNamn(id).slice(0, 60) };
      for (const n of ["x", "z", "y", "rikt", "ersatter"]) delete post[n];
      ut.push({ post, x: p.x, z: p.z, y: p.y || 0, rikt: p.rikt || 0, namn: post.namn });
    };
    lagg(u.typ === "modell" && !u.kopia ? u.modell : u.id, u);
    for (const q of m.med || []) lagg(q.id, m.medPlats(q.id));
    return ut;
  }
  hinder(D) {   // möblernas lådor utom gruppens egna (för att hitta en ledig plats)
    const k = this.k, egna = new Set(), u = this.m.utkast;
    for (const id of [u.id, u.modell, ...this.m.medIds()]) if (id) { egna.add(id); for (const n of familj(k._data, id) || []) egna.add(n); }
    for (const d of D) if (d.post.kopia) egna.add(d.post.kopia);
    return [...k._objBox()].filter(([n, b]) => !egna.has(n) && (/^(mobel_|fm_|dack_altan_mobel_)/.test(n) || k._tomtsak(n)) && !/matta|golvskydd|utekok_golv/.test(n) && b.max.y - b.min.y >= 0.03);
  }
  ledigt(D) {   // förskjutning {dx, dz} bredvid gruppen där det krockar minst, helst i samma rum
    const k = this.k, B = this.hinder(D), h = 0.35;
    const x1 = Math.min(...D.map((d) => d.x)) - h, x2 = Math.max(...D.map((d) => d.x)) + h, z1 = Math.min(...D.map((d) => d.z)) - h, z2 = Math.max(...D.map((d) => d.z)) + h;
    const rum = k._rumVid(D[0].x, D[0].z); let bast = null, ba = Infinity;
    for (const [dx, dz] of [[x2 - x1 + 0.1, 0], [-(x2 - x1 + 0.1), 0], [0, z2 - z1 + 0.1], [0, -(z2 - z1 + 0.1)]]) {
      let a = rum && k._rumVid(D[0].x + dx, D[0].z + dz) !== rum ? 5 : 0;
      for (const d of D) for (const [, b] of B) {
        const ox = Math.min(d.x + dx + h, b.max.x) - Math.max(d.x + dx - h, b.min.x), oz = Math.min(d.z + dz + h, b.max.z) - Math.max(d.z + dz - h, b.min.z);
        if (ox > 0 && oz > 0) a += ox * oz;
      }
      if (a < ba - 1e-4) { ba = a; bast = { dx, dz }; }
    }
    return bast;
  }
  async skrivDelar(D, text) {   // D med x, z, y, rikt i världen → nya föremål, ett ångersteg, och gruppen vald
    const m = this.m, poster = {}, fore = {};
    for (const d of D) {
      const id = nyttId(), post = { ...d.post, x: r2(d.x), z: r2(d.z), y: Math.round(d.y * 1000) / 1000, rikt: gr(d.rikt) };
      const ok = giltigForemal(id, post); if (ok !== true) return m.meddela(`Kan inte spara: ${d.namn}: ${ok}.`);
      poster[id] = post; fore[id] = null;
    }
    m.medRensa(); m.avbryt(true); m.sparaStart(); m.meddela("Sparar och bygger om huset …");
    try { await m.skriv((v) => Object.assign(v, poster)); }
    catch (e) { m.sparar = false; m.rita(); return m.meddela("Kunde inte spara (" + (e && e.message || "fel") + "). Inget har ändrats."); }
    m.sparar = false; m.angraBar(text, fore);
    await m.ombygg(`${text} – syns på alla skärmar. Gruppen är vald: dra den dit den ska stå och tryck Spara.`, true);
    this.valj(Object.keys(poster));
  }
  valj(ids) {   // efter ombyggnaden: första delen i handen, de andra följer med (R4c). Ombyggnaden kan ha startat en ny Inred-instans.
    const m = this.k._fmAktiv || this.m;
    try { m.oppna(ids[0]); for (const id of ids.slice(1)) if (!m.medKan(id)) m.medLagg(id); m.medVisa(); m.rita(); this.k._ritaNu(); } catch (e) { console.error(e); }
  }

  // ---------- åtgärder ----------
  kopiera() {
    const m = this.m; if (m.upptagen()) return;
    if (m.andrat()) return m.meddela("Spara eller avbryt det du har i handen först, sedan Kopiera gruppen.");
    const D = this.delar(); if (D.length < 2) return m.meddela("Välj fler möbler med Ta med fler, sedan Kopiera gruppen.");
    const o = this.ledigt(D);
    return this.skrivDelar(D.map((d) => ({ ...d, x: d.x + o.dx, z: d.z + o.dz })), `Kopierade gruppen (${D.length} möbler)`);
  }
  async spara(namn) {
    const m = this.m, k = this.k, D = this.delar(); namn = String(namn || "").trim().slice(0, 60);
    if (!namn) { m.meddela("Ge blocket ett namn."); const f = m.panel.querySelector("[data-blk=namn]"); if (f) f.focus(); return; }
    const h = D[0], v = ((h.rikt || 0) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v);
    const delar = D.map((d) => {
      const dx = d.x - h.x, dz = d.z - h.z, yta = ytaUnder(k, d.x, d.z, { golv: true, dack: true });
      return { post: d.post, dx: r2(dx * c - dz * s), dz: r2(dx * s + dz * c), over: Math.round((d.y - (yta ? yta.y : 0)) * 1000) / 1000, drikt: gr(d.rikt - h.rikt) };
    });
    const id = nyttId("blk_").replace(/[^\w]/g, ""), blk = { namn, rikt: gr(h.rikt), delar }, ok = giltigtBlock(id, blk);
    if (ok !== true) return m.meddela(`Kan inte spara blocket: ${ok}.`);
    try { await k._andra(BLOCK_NYCKEL, (x) => { x[id] = blk; }); } catch (e) { return m.meddela("Kunde inte spara blocket. Inget har ändrats."); }
    this.lista[id] = blk; this.namnPa = false; m.rita(); m.meddela(`Blocket ${namn} sparat (${delar.length} möbler). Lägg in det från Föremål-listan, i det här eller ett annat rum.`);
  }
  lagg(id) {
    const m = this.m, b = this.lista[id]; if (!b || m.upptagen()) return;
    if (m.utkast && m.andrat()) return m.meddela("Spara eller avbryt det du har i handen först, sedan Lägg in block.");
    const p = m.startPlats(), v = (b.rikt * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v);
    const D = b.delar.map((d) => {
      const x = p.x + d.dx * c + d.dz * s, z = p.z - d.dx * s + d.dz * c, yta = ytaUnder(this.k, x, z, { golv: true, dack: true });
      return { post: d.post, namn: d.post.namn, x, z, y: (yta ? yta.y : 0) + d.over, rikt: b.rikt + d.drikt };
    });
    return this.skrivDelar(D, `La in blocket ${b.namn} (${D.length} möbler)`);
  }
  async taBort(id) {
    const b = this.lista[id]; if (!b) return;
    if (!(await fraga(this.k, { titel: `Ta bort blocket ${b.namn}?`, text: "Möblerna som redan lagts in står kvar.", ja: "Ta bort blocket", farlig: true }))) return;
    try { await this.k._andra(BLOCK_NYCKEL, (x) => { delete x[id]; }); } catch (e) { return this.m.meddela("Kunde inte ta bort blocket."); }
    delete this.lista[id]; this.m.rita(); this.m.meddela(`Blocket ${b.namn} borttaget. Möblerna i huset står kvar.`);
  }

  // ---------- panelen ----------
  verktygHtml() {   // under "Ta med fler" när en grupp är i handen
    const n = (this.m.med || []).length; if (!n) return "";
    return `<div class="fmk"><button type="button" data-fm="blkkop" aria-keyshortcuts="Control+D">Kopiera gruppen</button><button type="button" data-fm="blkny" aria-expanded="${!!this.namnPa}">Spara som block …</button></div>`
      + (this.namnPa ? `<div class="fmk"><label>Blockets namn <input data-blk="namn" maxlength="60" placeholder="t.ex. Köket" autocomplete="off"></label><button type="button" data-fm="blkspara">Spara block</button></div>` : "");
  }
  listHtml(dis) {   // i Föremål-listan när inget är i handen
    const L = Object.entries(this.lista);
    return `<fieldset><legend>Möbelblock (${L.length})</legend>${L.length ? `<ul class="fmlista">${L.map(([id, b]) => `<li><button type="button" data-fm="blklagg" data-v="${esc(id)}"${dis}>Lägg in</button> ${esc(b.namn)} (${b.delar.length} möbler) <button type="button" data-fm="blkbort" data-v="${esc(id)}" aria-label="Ta bort blocket ${esc(b.namn)}"${dis}>Ta bort</button></li>`).join("")}</ul>`
      : "<p>Ett block är en grupp möbler, t.ex. ett kök, som läggs in på en gång. Välj en möbel, Ta med fler, sedan Spara som block.</p>"}</fieldset>`;
  }
  klick(a, b) {   // true = hanterad
    if (a === "blkkop") { this.kopiera(); return true; }
    if (a === "blkny") { this.namnPa = !this.namnPa; this.m.rita(); const f = this.namnPa && this.m.panel.querySelector("[data-blk=namn]"); if (f) f.focus(); return true; }
    if (a === "blkspara") { const f = this.m.panel.querySelector("[data-blk=namn]"); this.spara(f && f.value); return true; }
    if (a === "blklagg") { this.lagg(b.dataset.v); return true; }
    if (a === "blkbort") { this.taBort(b.dataset.v); return true; }
    return false;
  }
}
