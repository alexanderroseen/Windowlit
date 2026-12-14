// PR-5 Scenen (PLAN-PRODUKT §6, REGISTER S5-1…S5-12, PRODUKT-I14/I28): regi av scenen, bara med designflaggan (data-design="2").
// - Himlen: natten blir varm grafit i stället för marinblå (§10 ändring 1); dagen och skymningen behålls.
// - Miniatyrön (I14): tomten får ett snitt i marken (gräskant, mylla, grus, sten) och en mjuk kontaktskugga under huset.
// - Fokus (I28): när ett rum är valt tonas övriga rums golv ned mot grått; det valda behåller sitt lampljus.
// Kostnad: två ritanrop extra (snittet + skuggan), inget per bildruta, inga nya ljus, ingen omkompilering. Samma på alla nivåer.
// - Kvarteret (VK-7a, S5-5): med Grannskapet på klipps omgivningen (mark, gator, grannar, träd) till en 32-hörning med radien 50 m runt tomten,
//   med samma jordsnitt i kanten – startvyn och väggplattan blir ett avskuret kvarter. Längre bort (t.ex. "Visa hållplatsen") syns allt.
//   Klipplanen flyttas bara långt bort, så bytet kräver ingen omkompilering.
// Metoder anropas från kortet: himmel() i _tillamp, hemi() efter himmelsljuset, fokus() i _golvFarg, bygg() efter _byggScen.
import { THREE } from "../oversikt.js";

const GRAFIT_UPP = new THREE.Color(0x0c0b0a), GRAFIT_NER = new THREE.Color(0x2b2520);   // natt: nästan svart upptill, varm horisont
const HEMI_NATT = new THREE.Color(0x6a655d), HEMI_MARK_NATT = new THREE.Color(0x211c17);
const GRA = new THREE.Color(0x3a3631), BEN = new THREE.Color(0xd9c9ad), MANE = new THREE.Color(0xd2d4d6);   // ben = val/fokus i paletten (inte blått)
const KALK_UPP = new THREE.Color(0xc3d2dc), KALK_NER = new THREE.Color(0xf1ece3);   // ljust läge: blek himmel mot kalkvit horisont
const DAG_ELEV = 24, DAG_AZ = 215;   // ljust läge: lägsta solhöjd (°) och solens riktning när den riktiga är under horisonten (sydväst)
const DJUP = 1.6;                 // m, snittets djup under gräset
const SKUGGA = 0.42;
const KV_R = 50, KV_N = 32, KV_LANGT = 0.75;   // VK-7a: kvarterets radie (m), antal hörn; målpunkt längre ut än 0,75 R → hela grannskapet
const KV_GRP = ["omgivning", "grannskapet", "trad_former"];              // kontaktskuggans täckning i mitten

// snittets lager uppifrån (andel av djupet, färg): gräsrötter, mylla, grus, sten
const LAGER = [[0, "#3d3a24"], [0.06, "#3b2d20"], [0.42, "#4a3a2a"], [0.5, "#6b6257"], [0.62, "#5d564d"], [0.66, "#45403a"], [1, "#2c2925"]];

export const designPa = (k) => k.getAttribute("data-design") === "2";

export class Scen {
  constructor(k) { this.k = k; this.delar = []; }

  // tomtens kontur ur hus.json (mark_tomt: första ringen på undersidan, cm) – annars mark.tomt som rektangel
  static kontur(d) {
    const o = (d.objekt || []).find((x) => x.n === "mark_tomt"), p = o && o.d && o.d[0] && o.d[0].p;
    if (p && p.length >= 9) {
      const y0 = p[1], ut = [];
      for (let i = 0; i < p.length; i += 3) {
        if (p[i + 1] !== y0) break;
        ut.push([p[i] / 100, p[i + 2] / 100]);
      }
      if (ut.length >= 3) return ut;
    }
    const t = d.mark && d.mark.tomt;
    return t ? [[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]]] : null;
  }

  bygg(d) {
    const k = this.k, scen = k._scen;
    if (!scen) return;
    this.stada();
    const marky = (d.mark && d.mark.niva) || 0, ring = Scen.kontur(d);
    if (ring) this.delar.push(this.snitt(ring, marky));
    const s = this.kontaktskugga(d, marky); if (s) this.delar.push(s);
    this.kvBygg(ring, marky);
    for (const m of this.delar) { scen.add(m); k._allaMat && k._allaMat.push(m.material); }
  }

  // snittet: en vägg runt tomtens kontur, nedåt DJUP m, med lagren som en lodrät textur (1 ritanrop)
  snitt(ring, y) {
    const c = document.createElement("canvas"); c.width = 2; c.height = 128;
    const g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 128);
    for (const [t, f] of LAGER) gr.addColorStop(t, f);
    g.fillStyle = gr; g.fillRect(0, 0, 2, 128);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    this.k._texturer && this.k._texturer.push(tex);
    const pos = [], uv = [], idx = [];
    const yt = y - 0.005, yb = y - DJUP;   // strax under gräsets kant så att den inte flimrar mot marken
    ring.forEach(([x1, z1], i) => {
      const [x2, z2] = ring[(i + 1) % ring.length], n = pos.length / 3;
      pos.push(x1, yt, z1, x2, yt, z2, x2, yb, z2, x1, yb, z1);
      uv.push(0, 1, 1, 1, 1, 0, 0, 0);
      idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0, side: THREE.DoubleSide }));
    m.name = "scen_snitt"; m.receiveShadow = false; m.castShadow = false;
    return m;
  }

  // kontaktskugga: mjuk rundad rektangel under huset (ersätter AO där marken möter huset, även på Låg)
  kontaktskugga(d, y) {
    const b = (d.rum || []).map((r) => r.box);
    if (!b.length) return null;
    const x1 = Math.min(...b.map((r) => r[0])), z1 = Math.min(...b.map((r) => r[1])), x2 = Math.max(...b.map((r) => r[2])), z2 = Math.max(...b.map((r) => r[3]));
    const kant = 1.6, w = x2 - x1 + 2 * kant, h = z2 - z1 + 2 * kant;
    const c = document.createElement("canvas"); c.width = 256; c.height = Math.max(32, Math.round(256 * h / w));
    const g = c.getContext("2d"), px = c.width / w;
    g.filter = `blur(${Math.round(kant * px * 0.45)}px)`;
    g.fillStyle = "#000"; g.fillRect(kant * px * 0.75, kant * px * 0.75, c.width - kant * px * 1.5, c.height - kant * px * 1.5);
    const tex = new THREE.CanvasTexture(c);
    this.k._texturer && this.k._texturer.push(tex);
    const geo = new THREE.PlaneGeometry(w, h); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: tex, transparent: true, opacity: SKUGGA, depthWrite: false, toneMapped: false }));
    m.position.set((x1 + x2) / 2, y + 0.012, (z1 + z2) / 2);
    m.name = "scen_kontaktskugga"; m.renderOrder = 1;
    return m;
  }

  // snittet syns bara när tomten är en ö: med Grannskapet på fortsätter marken 160 m åt alla håll och kanten ligger dold under den
  kant() {
    const sn = this.delar.find((m) => m.name === "scen_snitt"); if (!sn) return;
    let om = this._om;
    if (!om || !om.parent) om = this._om = this.k._scen && this.k._scen.getObjectByName("omgivning_mark") || null;
    let syns = !!om; for (let o = om; syns && o; o = o.parent) if (!o.visible) syns = false;
    sn.visible = !syns;
    const kv = this.delar.find((m) => m.name === "scen_kvarter"); if (kv) kv.visible = syns && !this._kvLangt;
  }

  // VK-7a: klipplanen (normalen inåt, avståndet R i mitten) och snittet längs 32-hörningen
  kvBygg(ring, y) {
    const c = ring ? ring.reduce((a, [x, z]) => [a[0] + x / ring.length, a[1] + z / ring.length], [0, 0]) : [0, 0], st = 2 * Math.PI / KV_N, kr = [];
    this.kvC = c; this.kvPlan = []; this.kvK = []; this._kvLangt = undefined;
    for (let i = 0; i < KV_N; i++) {
      const a = i * st, x = Math.cos(a), z = Math.sin(a), b = a + st / 2, r = KV_R / Math.cos(st / 2);
      this.kvK.push(KV_R + x * c[0] + z * c[1]); this.kvPlan.push(new THREE.Plane(new THREE.Vector3(-x, 0, -z), this.kvK[i]));
      kr.push([c[0] + Math.cos(b) * r, c[1] + Math.sin(b) * r]);
    }
    const m = this.snitt(kr, y - 0.16); m.name = "scen_kvarter"; m.visible = false; this.delar.push(m);
  }
  // före varje bild: omgivningens lager (byggs lat) får klippningen en gång; målpunkten långt ut → planen flyttas bort
  kvarter() {
    const k = this.k, t = k._controls && k._controls.target; if (!t || !this.kvPlan || !k._scen) return;
    if (k._renderer) k._renderer.localClippingEnabled = true;
    let ny = false;
    for (const g of k._scen.children) {
      if (!KV_GRP.includes(g.name) || g.userData.kv === g.children.length) continue;   // lagren fylls på efter hand: gå igenom igen när de växer
      g.userData.kv = g.children.length; ny = true;
      g.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.clippingPlanes !== this.kvPlan) { m.clippingPlanes = this.kvPlan; m.clipShadows = true; m.needsUpdate = true; } });
    }
    const langt = Math.hypot(t.x - this.kvC[0], t.z - this.kvC[1]) > KV_LANGT * KV_R;
    if (langt !== this._kvLangt) { this._kvLangt = langt; this.kvPlan.forEach((p, i) => { p.constant = this.kvK[i] + (langt ? 1e6 : 0); }); ny = true; }
    if (ny) this.kant();
  }

  // PR-7 ljust läge = dagsljusscen, inte en inverterad natt (N6-1): himlen och solen som en ljus eftermiddag oavsett klockan.
  // Lamporna, fönstren och golven visar fortfarande vad som är tänt. Mörkt läge följer den riktiga solen som förut.
  ljust() { return this.k.getAttribute("data-tema") === "ljust"; }
  dagsljus(elev, az) {
    if (!this.ljust() || elev >= DAG_ELEV) return [elev, az];
    return [DAG_ELEV, elev > 5 ? az : DAG_AZ];
  }

  // nattens himmel: grafit i stället för marinblått, skymningens färg behålls till hälften
  himmel(upp, ner, dag, skymn) {
    this.kant();
    const n = (1 - dag) * (1 - 0.5 * skymn);
    upp.lerp(GRAFIT_UPP, 0.92 * n); ner.lerp(GRAFIT_NER, 0.85 * n);
    if (this.ljust()) { upp.lerp(KALK_UPP, 0.5); ner.lerp(KALK_NER, 0.6); }   // dagsljus på kalk: ljust och varmt, inte klarblått
  }
  hemi(h, dag) {
    h.color.lerp(HEMI_NATT, 0.7 * (1 - dag)); h.groundColor.lerp(HEMI_MARK_NATT, 0.7 * (1 - dag));
    if (this.k._mane) this.k._mane.color.setHex(0xbfcfff).lerp(MANE, 0.6);   // månen nästan neutral: värmen kommer från lamporna
  }

  // fokus (I28): övriga rums golv tonas mot grått och deras golvljus dämpas; det valda och hovrade lämnas som de är
  fokus(g, valdHar, vald, hov, c, i, dampa, tand) {
    if (vald && !tand) return [BEN, Math.max(i, 0.45), dampa];   // valt släckt rum: benvitt, inte det gamla ljusblå
    const f = this.fokusGrad(valdHar);
    if (f <= 0 || vald || hov || !g.grupp) return [c, i, dampa];
    return [new THREE.Color(c).lerp(GRA, 0.6 * f), i * (1 - 0.7 * f), dampa * (1 - 0.45 * f)];
  }
  // R6-10: övriga golv tonas mot grått på 250 ms när ett rum väljs (och tillbaka när valet släpps), samtidigt som kameran glider.
  // Reducerad rörelse → direkt. Under övergången ritas golvfärgen om per bildruta.
  fokusGrad(valdHar) {
    const nu = performance.now();
    if (this._fv === undefined) this._fv = valdHar;
    if (valdHar !== this._fv) {
      this._fv = valdHar;
      const minskad = matchMedia("(prefers-reduced-motion: reduce)").matches;
      this._ft0 = minskad ? -1e9 : nu;
      if (!minskad) {
        const k = this.k, rit = () => k.isConnected && (k._golvFarg(), k._ritaNu()), steg = () => { rit(); performance.now() - this._ft0 < 250 && requestAnimationFrame(steg); };
        requestAnimationFrame(steg); setTimeout(rit, 280);   // UX-G9 F2
      }
    }
    const p = Math.min(1, Math.max(0, (nu - (this._ft0 || -1e9)) / 250)), e = 1 - Math.pow(1 - p, 3);
    return valdHar ? e : 1 - e;
  }

  stada() {
    for (const m of this.delar) { m.parent && m.parent.remove(m); m.geometry.dispose(); m.material.map && m.material.map.dispose(); m.material.alphaMap && m.material.alphaMap.dispose(); m.material.dispose(); }
    this.delar = [];
  }
}
