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

const GRAPHITE_UP = new THREE.Color(0x0c0b0a), GRAPHITE_DOWNWARD = new THREE.Color(0x2b2520);   // natt: nästan svart upptill, varm horisont
const HEMI_NIGHT = new THREE.Color(0x6a655d), HEMI_GROUND_NIGHT = new THREE.Color(0x211c17);
const GRAY = new THREE.Color(0x3a3631), LEG = new THREE.Color(0xd9c9ad), MOON = new THREE.Color(0xd2d4d6);   // ben = val/fokus i paletten (inte blått)
const CALC_UP = new THREE.Color(0xc3d2dc), CALC_DOWNWARD = new THREE.Color(0xf1ece3);   // ljust läge: blek himmel mot kalkvit horisont
const DAY_ELEV = 24, DAY_AZ = 215;   // ljust läge: lägsta solhöjd (°) och solens riktning när den riktiga är under horisonten (sydväst)
const DEPTH = 1.6;                 // m, snittets djup under gräset
const SHADOW = 0.42;
const KV_R = 50, KV_N = 32, KV_FAR = 0.75;   // VK-7a: kvarterets radie (m), antal hörn; målpunkt längre ut än 0,75 R → hela grannskapet
const KV_GRP = ["surroundings", "grannskapet", "trad_former"];              // kontaktskuggans täckning i mitten

// snittets lager uppifrån (andel av djupet, färg): gräsrötter, mylla, grus, sten
const LAYER = [[0, "#3d3a24"], [0.06, "#3b2d20"], [0.42, "#4a3a2a"], [0.5, "#6b6257"], [0.62, "#5d564d"], [0.66, "#45403a"], [1, "#2c2925"]];

export const designOn = (k) => k.getAttribute("data-design") === "2";

export class Scen {
  constructor(k) { this.k = k; this.parts = []; }

  // tomtens kontur ur hus.json (mark_tomt: första ringen på undersidan, cm) – annars mark.tomt som rektangel
  static outline(d) {
    const o = (d.object || []).find((x) => x.n === "ground_plot"), p = o && o.d && o.d[0] && o.d[0].p;
    if (p && p.length >= 9) {
      const y0 = p[1], out = [];
      for (let i = 0; i < p.length; i += 3) {
        if (p[i + 1] !== y0) break;
        out.push([p[i] / 100, p[i + 2] / 100]);
      }
      if (out.length >= 3) return out;
    }
    const t = d.mark && d.mark.plot;
    return t ? [[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]]] : null;
  }

  build(d) {
    const k = this.k, scen = k._scen;
    if (!scen) return;
    this.tidy();
    if (d.type === "apartment" || d.mark?.visible === false) return; // Lägenhetens koordinatram är ingen tomt.
    const groundY = (d.mark && d.mark.level) || 0, ring = Scen.outline(d);
    if (ring) this.parts.push(this.section(ring, groundY));
    const s = this.contactShadow(d, groundY); if (s) this.parts.push(s);
    this.kvBuild(ring, groundY);
    for (const m of this.parts) { scen.add(m); k._allMat && k._allMat.push(m.material); }
  }

  // snittet: en vägg runt tomtens kontur, nedåt DJUP m, med lagren som en lodrät textur (1 ritanrop)
  section(ring, y) {
    const c = document.createElement("canvas"); c.width = 2; c.height = 128;
    const g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 128);
    for (const [t, f] of LAYER) gr.addColorStop(t, f);
    g.fillStyle = gr; g.fillRect(0, 0, 2, 128);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    this.k._textures && this.k._textures.push(tex);
    const pos = [], uv = [], idx = [];
    const yt = y - 0.005, yb = y - DEPTH;   // strax under gräsets kant så att den inte flimrar mot marken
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
  contactShadow(d, y) {
    const b = (d.room || []).map((r) => r.box);
    if (!b.length) return null;
    const x1 = Math.min(...b.map((r) => r[0])), z1 = Math.min(...b.map((r) => r[1])), x2 = Math.max(...b.map((r) => r[2])), z2 = Math.max(...b.map((r) => r[3]));
    const edge = 1.6, w = x2 - x1 + 2 * edge, h = z2 - z1 + 2 * edge;
    const c = document.createElement("canvas"); c.width = 256; c.height = Math.max(32, Math.round(256 * h / w));
    const g = c.getContext("2d"), px = c.width / w;
    g.filter = `blur(${Math.round(edge * px * 0.45)}px)`;
    g.fillStyle = "#000"; g.fillRect(edge * px * 0.75, edge * px * 0.75, c.width - edge * px * 1.5, c.height - edge * px * 1.5);
    const tex = new THREE.CanvasTexture(c);
    this.k._textures && this.k._textures.push(tex);
    const geo = new THREE.PlaneGeometry(w, h); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: tex, transparent: true, opacity: SHADOW, depthWrite: false, toneMapped: false }));
    m.position.set((x1 + x2) / 2, y + 0.012, (z1 + z2) / 2);
    m.name = "scen_kontaktskugga"; m.renderOrder = 1;
    return m;
  }

  // snittet syns bara när tomten är en ö: med Grannskapet på fortsätter marken 160 m åt alla håll och kanten ligger dold under den
  edge() {
    const sn = this.parts.find((m) => m.name === "scen_snitt"); if (!sn) return;
    let about = this._about;
    if (!about || !about.parent) about = this._about = this.k._scen && this.k._scen.getObjectByName("omgivning_mark") || null;
    let isVisible = !!about; for (let o = about; isVisible && o; o = o.parent) if (!o.visible) isVisible = false;
    sn.visible = !isVisible;
    const kv = this.parts.find((m) => m.name === "scen_kvarter"); if (kv) kv.visible = isVisible && !this._kvFar;
  }

  // VK-7a: klipplanen (normalen inåt, avståndet R i mitten) och snittet längs 32-hörningen
  kvBuild(ring, y) {
    const c = ring ? ring.reduce((a, [x, z]) => [a[0] + x / ring.length, a[1] + z / ring.length], [0, 0]) : [0, 0], st = 2 * Math.PI / KV_N, kr = [];
    this.kvC = c; this.kvPlan = []; this.kvK = []; this._kvFar = undefined;
    for (let i = 0; i < KV_N; i++) {
      const a = i * st, x = Math.cos(a), z = Math.sin(a), b = a + st / 2, r = KV_R / Math.cos(st / 2);
      this.kvK.push(KV_R + x * c[0] + z * c[1]); this.kvPlan.push(new THREE.Plane(new THREE.Vector3(-x, 0, -z), this.kvK[i]));
      kr.push([c[0] + Math.cos(b) * r, c[1] + Math.sin(b) * r]);
    }
    const m = this.section(kr, y - 0.16); m.name = "scen_kvarter"; m.visible = false; this.parts.push(m);
  }
  // före varje bild: omgivningens lager (byggs lat) får klippningen en gång; målpunkten långt ut → planen flyttas bort
  block() {
    const k = this.k, t = k._controls && k._controls.target; if (!t || !this.kvPlan || !k._scen) return;
    if (k._renderer) k._renderer.localClippingEnabled = true;
    let fresh = false;
    for (const g of k._scen.children) {
      if (!KV_GRP.includes(g.name) || g.userData.kv === g.children.length) continue;   // lagren fylls på efter hand: gå igenom igen när de växer
      g.userData.kv = g.children.length; fresh = true;
      g.traverse((o) => { for (const m of [].concat(o.material || [])) if (!(o.isSprite && m.depthTest === false) && m.clippingPlanes !== this.kvPlan) {   // namnlappar som ritas ovanpå klipps inte (hållplatsens skylt)
         m.clippingPlanes = this.kvPlan; m.clipShadows = true; m.needsUpdate = true; } });
    }
    const far = Math.hypot(t.x - this.kvC[0], t.z - this.kvC[1]) > KV_FAR * KV_R;
    if (far !== this._kvFar) { this._kvFar = far; this.kvPlan.forEach((p, i) => { p.constant = this.kvK[i] + (far ? 1e6 : 0); }); fresh = true; }
    if (fresh) this.edge();
  }

  // PR-7 ljust läge = dagsljusscen, inte en inverterad natt (N6-1): himlen och solen som en ljus eftermiddag oavsett klockan.
  // Lamporna, fönstren och golven visar fortfarande vad som är tänt. Mörkt läge följer den riktiga solen som förut.
  bright() { return this.k.getAttribute("data-tema") === "bright"; }
  daylight(elev, az) {
    if (!this.bright() || elev >= DAY_ELEV) return [elev, az];
    return [DAY_ELEV, elev > 5 ? az : DAY_AZ];
  }

  // nattens himmel: grafit i stället för marinblått, skymningens färg behålls till hälften
  skyDome(up, downward, day, dusk) {
    this.edge();
    const n = (1 - day) * (1 - 0.5 * dusk);
    up.lerp(GRAPHITE_UP, 0.92 * n); downward.lerp(GRAPHITE_DOWNWARD, 0.85 * n);
    if (this.bright()) { up.lerp(CALC_UP, 0.5); downward.lerp(CALC_DOWNWARD, 0.6); }   // dagsljus på kalk: ljust och varmt, inte klarblått
  }
  hemi(h, day) {
    h.color.lerp(HEMI_NIGHT, 0.7 * (1 - day)); h.groundColor.lerp(HEMI_GROUND_NIGHT, 0.7 * (1 - day));
    if (this.k._moon) this.k._moon.color.setHex(0xbfcfff).lerp(MOON, 0.6);   // månen nästan neutral: värmen kommer från lamporna
  }

  // fokus (I28): övriga rums golv tonas mot grått och deras golvljus dämpas; det valda och hovrade lämnas som de är
  focus(g, selectedHas, selected, hov, c, i, dim, turnOn) {
    if (selected && !turnOn) return [LEG, Math.max(i, 0.45), dim];   // valt släckt rum: benvitt, inte det gamla ljusblå
    const f = this.focusGrad(selectedHas);
    if (f <= 0 || selected || hov || !g.group) return [c, i, dim];
    return [new THREE.Color(c).lerp(GRAY, 0.6 * f), i * (1 - 0.7 * f), dim * (1 - 0.45 * f)];
  }
  // R6-10: övriga golv tonas mot grått på 250 ms när ett rum väljs (och tillbaka när valet släpps), samtidigt som kameran glider.
  // Reducerad rörelse → direkt. Under övergången ritas golvfärgen om per bildruta.
  focusGrad(selectedHas) {
    const now = performance.now();
    if (this._fv === undefined) this._fv = selectedHas;
    if (selectedHas !== this._fv) {
      this._fv = selectedHas;
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      this._ft0 = reduced ? -1e9 : now;
      if (!reduced) {
        const k = this.k, drawing = () => k.isConnected && (k._floorColor(), k._drawNow()), step = () => { drawing(); performance.now() - this._ft0 < 250 && requestAnimationFrame(step); };
        requestAnimationFrame(step); setTimeout(drawing, 280);   // UX-G9 F2
      }
    }
    const p = Math.min(1, Math.max(0, (now - (this._ft0 || -1e9)) / 250)), e = 1 - Math.pow(1 - p, 3);
    return selectedHas ? e : 1 - e;
  }

  tidy() {
    for (const m of this.parts) { m.parent && m.parent.remove(m); m.geometry.dispose(); m.material.map && m.material.map.dispose(); m.material.alphaMap && m.material.alphaMap.dispose(); m.material.dispose(); }
    this.parts = [];
  }
}
