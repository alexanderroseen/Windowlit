// Tomtgränsen (beställning 2026-12-06): fastighetsgränsen på marken, gränsrör i hörnen och ett streckat fält över allt som ligger
// utanför tomten. Föremål ur husmodellen (hus.json objekt) som helt eller delvis står utanför får en skylt och står i listan i översikten.
// Gränsen = Lantmäteriets registerkarta (Min karta, lager fastighetsindelning, SWEREF 99 TM), placerad i modellen genom att Lantmäteriets
// byggnadskontur passats stelt mot modellens hus (vinkeln), sedan flyttad 1,33 m norrut så att norra gränsen går genom tomtpinnen ca 0,3 m
// bakom spaljén vid förrådet (ägaren 2026-12-06, på plats) och 0,6 m västerut längs norra gränsen så att elskåpet vid asfalten
// står utanför (ägaren + mäklarbild + uppfartskameran, samma dag). Ytan 1 273,8 m² (fastighetsuppgiften 1 275). Avvikelse per hörn: se KALLOR.
// Inget läses från eller skickas till HA. Hörnen räknas fram i projekt/hus (se HANDOFF, avsnitt TOMTGRÄNSEN).
import { knapp, THREE, esc, tal, textSkylt, frigor, duk } from "../oversikt.js";

// modellens meter (x, z) – samma som hus.json/3D. Hörnordning: NÖ vid gatan, gatan, V, S (mot 2B), Ö.
const GRANS = [[25.64, 7.79], [18.97, 13.19], [-10.38, 12.58], [-15.63, -23.51], [30.02, -14.57]];   // tomt.py TOMTGRANS_LM (0,6 m västerut 2026-12-06: elskåpet utanför)
const JAMFOR = [
  { id: "eniro", namn: "Eniro (flygfoto, passat mot taket)", streck: [0.9, 0.5], farg: "#4fc3f7",
    p: [[26.63, 9.49], [19.76, 14.6], [-9.63, 12.52], [-13.0, -23.87], [31.91, -12.7]] },
  { id: "plan", namn: "Situationsplanen 1975 (passad mot huset)", streck: [0.15, 0.35], farg: "#f48fb1",
    p: [[25.64, 8.85], [18.91, 14.29], [-9.47, 13.7], [-14.98, -22.22], [29.85, -13.21]] },
];
export const KALLOR = [
  ["Lantmäteriet, registerkartan", "används (form och vinkel)", "ytan 1 273,8 m²; formen passar Eniro och situationsplanen på 0,3–0,5 m"],
  ["Tomtpinnen bakom spaljén (sedd på plats)", "används (läget)", "gränsen går genom pinnen, ca 0,3 m bakom spaljén – flyttade gränsen 1,33 m norrut"],
  ["Elskåpet vid asfaltkanten (mäklarbild, kvällsfoton)", "används (öst–väst)", "skåpet står vid gatan i gräsremsans hörn, utanför tomten – flyttade gränsen 0,6 m västerut längs norra gränsen (pinnen kvar på linjen)"],
  ["Lantmäteriet placerat via husets kontur", "1,46 m", "samma vinkel; Lantmäteriets hus och modellens trädgård skiljer lite mer än en meter"],
  ["Situationsplanen 1975 (bygglov, 1:400)", "1,1–1,4 m", "samma form och vinkel; placerad via huset som raden ovan"],
  ["Eniro (gränser på flygfoto)", "0,8–2,7 m", "går nära pinnen men är vriden ca 3,5° – störst fel i södra och östra hörnet"],
  ["OpenStreetMap (husets kontur som kartankare)", "ca 2–3 m", "OSM har inga fastighetsgränser"],
  ["Klippkartan (robotklipparen)", "upp till 5,1 m utanför", "gräsytorna går över gränsen på flera ställen – lånad mark, ingen gränskälla"],
];
const NAMN = { lekstuga: "Lekstugan", vedforrad: "Vedförrådet", studsmatta: "Studsmattan", forrad: "Förrådet", gunga: "Gungan", odlingslada: "Odlingslådan",
  spalje: "Spaljén", sandlada: "Sandlådan", utekok: "Uteköket", trad: "Träd", tuja: "Tujorna", spabad: "Spabadet", parasoll: "Parasollet",
  stigplatta: "Stigplattorna", brunnslock: "Brunnslocket", kabelskap: "Elskåpet", brevlada: "Brevlådan", navimow: "Klipparens station", bil: "Bilen" };
const TAKDEL = /_(tak|takfot|vindskiva|udd|gavel|nock)/;
const MIN_M = 0.15, MIN_ANDEL = 0.04;     // räknas som utanför: minst 15 cm och 4 % av ytan
const ingenTraff = () => {};
const IKON = `<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 5.5 9 3l6 2.5L21 3v15.5L15 21l-6-2.5L3 21zm2 1.3v11.1l3-1.2V5.6zm5-1.2v11.1l4 1.7V7.3zm6 1.7v11.1l3-1.2V5.6z"/></svg>`;

function inne(x, z, P = GRANS) {
  let s = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) s = !s;
  }
  return s;
}
function avstand(x, z, P = GRANS) {
  let b = Infinity;
  for (let i = 0; i < P.length; i++) {
    const [ax, az] = P[i], [cx, cz] = P[(i + 1) % P.length], dx = cx - ax, dz = cz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    b = Math.min(b, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return b;
}
export function yta(P = GRANS) { let s = 0; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length]; s += a * d - b * c; } return Math.abs(s) / 2; }

// föremålen ur hus.json: per namnprefix andel av ytan utanför, längsta avstånd utanför gränsen, mitten av det som är utanför och höjden
// Föremålen grupperas per namnprefix OCH läge (delar närmare än 3 m = samma föremål), så att varje träd blir eget och en felnamngiven
// del långt bort inte drar skylten. Delar som står i grannens byggnader (objekt "granne*") räknas inte – de är grannens.
function ramar(objekt) {
  const ut = [];
  for (const o of objekt || []) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y1 = -Infinity;
    for (const d of o.d || []) for (let i = 0; i < d.p.length; i += 3) {
      const x = d.p[i] / 100, y = d.p[i + 1] / 100, z = d.p[i + 2] / 100;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; if (y > y1) y1 = y;
    }
    if (Number.isFinite(x0)) ut.push({ n: String(o.n), pre: String(o.n).split("_")[0], x0, x1, z0, z1, y1 });
  }
  return ut;
}
export function utanfor(objekt) {
  const alla = ramar(objekt), grannen = alla.filter((r) => r.pre === "granne");
  const iGrannen = (r) => grannen.some((g) => (r.x0 + r.x1) / 2 > g.x0 && (r.x0 + r.x1) / 2 < g.x1 && (r.z0 + r.z1) / 2 > g.z0 && (r.z0 + r.z1) / 2 < g.z1);
  // bara det som står på marken: tak, takfötter, vindskivor och gavelspetsar skjuter ut (lekstugans tak går över vedförrådet)
  const delar = alla.filter((r) => NAMN[r.pre] && !iGrannen(r) && !TAKDEL.test(r.n)), grupper = [];
  const nara = (a, b) => a.pre === b.pre && Math.max(a.x0 - b.x1, b.x0 - a.x1, a.z0 - b.z1, b.z0 - a.z1) < 3;
  for (const r of delar) {
    const traff = grupper.filter((g) => g.some((q) => nara(q, r)));
    const ny = [r].concat(...traff); for (const t of traff) grupper.splice(grupper.indexOf(t), 1); grupper.push(ny);
  }
  const ut = [];
  for (const g of grupper) {
    let n = 0, u = 0, max = 0, sx = 0, sz = 0, top = -Infinity;
    for (const r of g) {
      const st = 0.2, nx = Math.max(1, Math.ceil((r.x1 - r.x0) / st)), nz = Math.max(1, Math.ceil((r.z1 - r.z0) / st));
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
        const x = r.x0 + (r.x1 - r.x0) * i / nx, z = r.z0 + (r.z1 - r.z0) * j / nz;
        n++; if (!inne(x, z)) { u++; sx += x; sz += z; max = Math.max(max, avstand(x, z)); }
      }
      top = Math.max(top, r.y1);
    }
    if (max >= MIN_M && u / n >= MIN_ANDEL) ut.push({ id: g[0].n, pre: g[0].pre, namn: NAMN[g[0].pre], andel: u / n, max, x: sx / u, z: sz / u, top });
  }
  ut.sort((a, b) => b.andel - a.andel || b.max - a.max);
  const nr = {}; for (const f of ut) if (ut.filter((x) => x.pre === f.pre).length > 1) f.namn = `${f.namn} ${nr[f.pre] = (nr[f.pre] || 0) + 1}`;
  return ut;
}
// "Vedförrådet, 3 träd, Förrådet (delvis)" – flera av samma sort räknas ihop
function sammanfatta(L) {
  const per = new Map();
  for (const f of L) { const p = per.get(f.pre) || { f, n: 0, helt: true }; p.n++; p.helt = p.helt && f.andel > 0.95; per.set(f.pre, p); }
  return [...per.values()].map(({ f, n, helt }) => (n > 1 ? `${n} ${({ trad: "träd", tuja: "tujor" })[f.pre] || NAMN[f.pre].toLowerCase()}` : NAMN[f.pre]) + (helt ? "" : " (delvis)"));
}

function rander() {   // diagonala ränder: "utanför" syns som mönster, inte bara som färg
  const c = duk(64);
  const x = c.getContext("2d");
  x.fillStyle = "rgba(24,20,30,0.30)"; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = "rgba(255,150,40,0.85)"; x.lineWidth = 9;
  for (let k = -64; k <= 128; k += 32) { x.beginPath(); x.moveTo(k, 64); x.lineTo(k + 64, 0); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export default {
  start(ctx) {
    this.k = ctx.kort; this.jamfor = false; this.oppen = { ut: false, kallor: false };
    this.lista = utanfor(this.k._data && this.k._data.objekt);
    this.rad = this.k._ovRad("tomtgrans");
    this.rad.addEventListener("click", (e) => this.klick(e));
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS") this.oppen[e.target.dataset.d] = e.target.open; }, true);
    this.bygg(); this.rita();
  },
  g0() { const m = this.k._data && this.k._data.mark; return (m && m.niva) || 0; },
  bygg() {
    const k = this.k; if (!k._scen) return;
    const g0 = this.g0(), grp = new THREE.Group(); grp.name = "tomtgrans";
    // 1) fältet utanför: rektangel runt tomten + 10 m med tomten som hål
    const xs = GRANS.map((p) => p[0]), zs = GRANS.map((p) => p[1]), M = 10;
    const x0 = Math.min(...xs) - M, x1 = Math.max(...xs) + M, z0 = Math.min(...zs) - M, z1 = Math.max(...zs) + M;
    const yttre = new THREE.Shape([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector2(x, -z)));
    yttre.holes.push(new THREE.Path(GRANS.map(([x, z]) => new THREE.Vector2(x, -z))));
    const fg = new THREE.ShapeGeometry(yttre); fg.rotateX(-Math.PI / 2);
    const uv = fg.attributes.uv, pos = fg.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 2.2, pos.getZ(i) / 2.2);
    this.tex = rander();
    const fm = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, toneMapped: false });
    const falt = new THREE.Mesh(fg, fm); falt.position.y = g0 + 0.03; falt.renderOrder = 3; falt.raycast = ingenTraff; falt.name = "tomtgrans_utanfor";
    grp.add(falt);
    // 2) gränslinjen: ljust band med mörk kant (syns på gräs, asfalt och snö), 3) gränsrör i hörnen (järnrör med röd topp)
    const band = (b, farg, h) => {
      const m = new THREE.MeshBasicMaterial({ color: farg, toneMapped: false });
      for (let i = 0; i < GRANS.length; i++) {
        const [ax, az] = GRANS[i], [cx, cz] = GRANS[(i + 1) % GRANS.length], L = Math.hypot(cx - ax, cz - az);
        const s = new THREE.Mesh(new THREE.BoxGeometry(L + b, h, b), m);
        s.position.set((ax + cx) / 2, g0 + h / 2, (az + cz) / 2); s.rotation.y = -Math.atan2(cz - az, cx - ax);
        s.raycast = ingenTraff; s.renderOrder = 4; grp.add(s);
      }
    };
    band(0.34, "#1b1f2a", 0.07); band(0.18, "#ffd54a", 0.1);
    const ror = new THREE.CylinderGeometry(0.05, 0.05, 0.7, 10), topp = new THREE.CylinderGeometry(0.075, 0.075, 0.12, 12);
    const rm = new THREE.MeshLambertMaterial({ color: "#3a3d42" }), tm = new THREE.MeshBasicMaterial({ color: "#e53935", toneMapped: false });
    for (const [x, z] of GRANS) {
      const r = new THREE.Mesh(ror, rm); r.position.set(x, g0 + 0.35, z); r.castShadow = !!(k._niva && k._niva.skuggor); r.raycast = ingenTraff; grp.add(r);
      const t = new THREE.Mesh(topp, tm); t.position.set(x, g0 + 0.76, z); t.raycast = ingenTraff; grp.add(t);
    }
    // 4) skyltar över föremålen som står utanför
    this.skyltar = [];
    for (const f of this.lista) {
      const helt = f.andel > 0.95;
      const sp = textSkylt([f.namn, `${helt ? "utanför tomten" : `${Math.round(f.andel * 100)} % utanför`} · ${tal(f.max)} m`], { ram: "#ffb74d", skala: 2.6 });
      sp.position.set(f.x, Math.min(Math.max(f.top, g0 + 0.5) + 0.9, g0 + 5), f.z); sp.name = "tomtgrans_skylt"; grp.add(sp); this.skyltar.push(sp);
    }
    // 5) jämförelsen (av från början): streckade linjer per källa
    this.jgrp = new THREE.Group(); this.jgrp.visible = this.jamfor;
    for (const J of JAMFOR) {
      const pts = J.p.concat([J.p[0]]).map(([x, z]) => new THREE.Vector3(x, g0 + 0.16, z));
      const lg = new THREE.BufferGeometry().setFromPoints(pts);
      const l = new THREE.Line(lg, new THREE.LineDashedMaterial({ color: J.farg, dashSize: J.streck[0], gapSize: J.streck[1], toneMapped: false, depthTest: false }));
      l.computeLineDistances(); l.renderOrder = 5; l.raycast = ingenTraff; this.jgrp.add(l);
    }
    grp.add(this.jgrp);
    k._scen.add(grp); this.grp = grp; k._ritaNu();
  },
  rita() {
    const L = this.lista;
    const sam = `<b>Tomtgränsen</b> · ${Math.round(yta()).toLocaleString("sv-SE")} m² · ` + (L.length ? `utanför: ${esc(sammanfatta(L).join(", "))}` : "allt i modellen står på tomten");
    const post = (f) => `<li><button type="button" class="ovpost" data-act="flyg" data-id="${esc(f.id)}">${esc(f.namn)}<span class="kat">${f.andel > 0.95 ? "helt utanför" : `${Math.round(f.andel * 100)} % utanför`} · upp till ${tal(f.max)} m från gränsen</span></button></li>`;
    const kalla = ([n, avv, txt]) => `<p style="margin:6px 0;line-height:1.4"><b>${esc(n)}</b>: ${esc(avv)} – ${esc(txt)}</p>`;
    const html = IKON + `<span class="ovt">${sam}</span>` +
      `<span class="ovk"><button type="button" data-act="jamfor" aria-pressed="${this.jamfor}">Jämför källor</button></span>` +
      (this.jamfor ? `<div class="ovskala"><span>Heldragen gul linje = Lantmäteriet (används). Långa blå streck = Eniro. Korta rosa streck = situationsplanen 1975.</span></div>` : "") +
      (L.length ? `<details class="ovlista" data-d="ut"${this.oppen.ut ? " open" : ""}><summary>Utanför tomten (${L.length})</summary><ul>${L.map(post).join("")}</ul><p class="ovs">Tryck för att flyga dit. Det randiga fältet är mark utanför tomten.</p></details>` : "") +
      `<details class="ovlista" data-d="kallor"${this.oppen.kallor ? " open" : ""}><summary>Källor och noggrannhet</summary>${KALLOR.map(kalla).join("")}` +
      `<p class="ovs">Avvikelsen är per hörn i meter mot gränsen som används. Lekstugan, studsmattan och träden är inmätta ungefär – ett föremål under ca 0,7 m från gränsen kan stå på vilken sida som helst. Fler tomtpinnar (t.ex. hörnet mot gatan) gör gränsen säkrare.</p></details>`;
    if (html === this.html) return;
    const akt = this.k.shadowRoot && this.k.shadowRoot.activeElement, fokus = akt && this.rad.contains(akt) ? (akt.dataset.act || akt.tagName) + "|" + (akt.dataset.id || akt.parentElement.dataset.d || "") : null;
    this.rad.innerHTML = html; this.html = html;
    if (fokus) { const el = [...this.rad.querySelectorAll("button,summary")].find((x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.id || (x.parentElement && x.parentElement.dataset.d) || "") === fokus); if (el) el.focus(); }
  },
  klick(e) {
    const b = knapp(e, this.rad); if (!b) return;
    if (b.dataset.act === "jamfor") { this.jamfor = !this.jamfor; if (this.jgrp) this.jgrp.visible = this.jamfor; this.rita(); this.k._ritaNu(); }
    else if (b.dataset.act === "flyg") { const f = this.lista.find((x) => x.id === b.dataset.id); if (f) this.k._flygTill(f.x, f.z, 12); }
  },
  stopp() {
    const k = this.k; if (!k) return;
    if (this.grp) { frigor(this.grp); this.grp = null; }
    if (this.tex) { this.tex.dispose(); this.tex = null; }
    k._ovTaBort("tomtgrans"); k._ritaNu();
  },
};
