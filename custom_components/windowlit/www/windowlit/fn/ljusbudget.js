// N9 L3 (REGISTER LJN-5/7/8): riktiga ljus med vinkel, ljusbudget, övertoning och exponering – bara med designflaggan (data-design="2").
// Fast antal ljus per kvalitet så att ingen shader byggs om vid tänd/släck: Hög 6 punkt + 2 spot, Ultra 8 punkt + 4 spot (/arkitekt 2026-12-10).
// Utan flaggan skapas exakt dagens 8 punktljus och inget här används.
// Spotarna går till upp/ner-lampor (uppljus och nedljus som två spotar längs väggen) och strålkastare; resten blir punktljus.
// Tilldelningen har tröghet: en lampa behåller sin plats så länge den inte är 25 % svagare än den bästa som står utan.
// Byte tonas över 0,3 s (ut 0,15 s, flytt, in 0,15 s); vid reducerad rörelse direkt. Lampor utan riktigt ljus räknas av ljuskartan (fn/ljuskarta.js).
import * as THREE from "../three.module.min.js";
import { candela, REF_LM } from "./ljusdata.js";

export const BUDGET = { high: { punkt: 6, spot: 2 }, ultra: { punkt: 8, spot: 4 } };
const TROGHET = 0.75, TON_MS = 300, MAX_KONC = 4;
const minskad = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Skapar ljusen när scenen byggs. Returnerar { punkt, spot }. */
export function skapaPool(scen, q, design, maxGammal) {
  const b = design && BUDGET[q], punkt = [], spot = [];
  const np = b ? b.punkt : maxGammal;
  for (let i = 0; i < np; i++) { const p = new THREE.PointLight(0xffc070, 0, 6, 2); scen.add(p); punkt.push(p); }
  for (let i = 0; b && i < b.spot; i++) {
    const s = new THREE.SpotLight(0xffc070, 0, 7, 0.5, 0.6, 2);
    s.castShadow = false; scen.add(s, s.target); spot.push(s);
  }
  return { punkt, spot };
}

/** Koncentration för en spot mot ett runtstrålande ljus med samma flöde, dämpad (√) och begränsad, så att en smal kägla inte bränner ut väggen. */
export function koncentration(vinkel) {
  return Math.min(MAX_KONC, Math.sqrt(candela(REF_LM, vinkel) / candela(REF_LM, 360)));
}

const nyckel = (k) => (k.ent || "rum") + "|" + (k.spotRikt ? (k.spotRikt.y > 0 ? "u" : "n") : "") + "|" + k.pos.x.toFixed(1) + "," + k.pos.z.toFixed(1);
const vill = (k) => !!(k.spotRikt);   // lampan har en riktning och vill ha en spot

export class Ljusfordelning {
  constructor(kort) { this.k = kort; this.plats = new Map(); this.tid = 0; }   // plats: ljus → { key, nu, mal, vant }

  /** kand är sorterad efter vikt; mal(k) ger { I, dist, vinkel } för lampan. Returnerar mängden kand som fått ett riktigt ljus. */
  fordela(kand, vikt, mal) {
    const kort = this.k, spot = kort._spot || [], punkt = kort._punkt || [], med = new Set(), direkt = kort._utanRorelse ? kort._utanRorelse() : minskad();
    const sp = kand.filter(vill), ovr = kand.filter((k) => !vill(k));
    const tilldela = (ljus, lista, rest) => {
      const fria = new Map(lista.map((k) => [nyckel(k), k])), kvar = [];
      // tröghet: ljus som redan lyser en lampa som fortfarande är med och inte klart sämre får stå kvar
      const basta = lista.length > ljus.length ? vikt(lista[ljus.length]) : 0;
      for (const l of ljus) {
        const p = this.plats.get(l), k = p && fria.get(p.key);
        if (k && vikt(k) >= TROGHET * basta) { fria.delete(p.key); this._satt(l, k, mal(k, l.isSpotLight), direkt); med.add(k); }
        else kvar.push(l);
      }
      const ko = [...fria.values()];
      for (const l of kvar) {
        const k = ko.shift();
        if (!k) { this._slack(l, direkt); continue; }
        this._satt(l, k, mal(k, l.isSpotLight), direkt); med.add(k);
      }
      if (rest) rest.push(...ko);
    };
    const over = [];
    tilldela(spot, sp, over);
    tilldela(punkt, ovr.concat(over).sort((a, b) => vikt(b) - vikt(a)), null);
    if (!direkt) kort._ritaNu && kort._ritaNu();
    return med;
  }

  _satt(l, k, m, direkt) {
    const key = nyckel(k), p = this.plats.get(l) || { key: null, nu: 0, mal: 0, vant: null };
    const satt = () => {
      l.position.copy(l.isSpotLight && k.spotPos || k.pos); l.color.copy(k.farg); l.distance = m.dist;
      if (l.isSpotLight) {
        l.angle = Math.min(1.2, Math.max(0.12, (m.vinkel * Math.PI) / 360)); l.penumbra = 0.6;
        l.target.position.copy(l.position).add(k.spotRikt); l.target.updateMatrixWorld();
      }
    };
    if (direkt || p.key === key || p.nu <= 0.001) { satt(); p.key = key; p.vant = null; p.mal = m.I; if (direkt) p.nu = m.I; }
    else { p.vant = { key, satt, I: m.I }; p.mal = 0; }   // tona ut, flytta, tona in
    this.plats.set(l, p);
    if (direkt) l.intensity = p.nu;
  }

  _slack(l, direkt) {
    const p = this.plats.get(l); if (!p) { l.intensity = 0; return; }
    p.mal = 0; p.vant = null; p.key = direkt ? null : p.key;
    if (direkt) { p.nu = 0; l.intensity = 0; }
  }

  /** Per bildruta: true så länge något tonas. */
  steg(dt) {
    let igen = false;
    for (const [l, p] of this.plats) {
      const fart = Math.max(p.mal, p.nu, 0.001) * dt / (TON_MS / 2);
      if (p.nu !== p.mal) { p.nu = p.mal > p.nu ? Math.min(p.mal, p.nu + fart) : Math.max(p.mal, p.nu - fart); igen = true; }
      else if (p.vant) { p.vant.satt(); p.key = p.vant.key; p.mal = p.vant.I; p.vant = null; igen = true; }
      l.intensity = p.nu;
    }
    return igen;
  }
}

/** Exponering (LJN-8): som ögats anpassning, något högre när det är mörkt ute. Bara med flaggan; ak.js sätter sin egen medan den körs. */
export function exponering(natt) { return 1 + 0.1 * Math.max(0, Math.min(1, natt || 0)); }
