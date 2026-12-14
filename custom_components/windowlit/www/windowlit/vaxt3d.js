// originalhuset: ungefärliga 3D-modeller av trädgårdens växter för sg-hus-3d (lågpoly, egna former – inga nedladdade filer).
// Storleken följer åldern (planteringsåret i Excel; alla planterade träd är små, högst 4 år – ägaren 2026-12-04).
// Årstid: lövfällande växter är kala november–april, blommar juni–augusti. Varje mesh får userData.vaxt = växtens ID.
//
//   import { vaxtModell } from "./vaxt3d.js";
//   const g = vaxtModell(THREE, v, { ar: 2026, manad: 12, cache });   // -> THREE.Group (origo vid marken)

const FARG = {
  stam: "#5b4330", pale: "#b48a5a", skydd: "#1d1f22", stod: "#2a2c30",
  blad: "#4e7d3a", blad_mork: "#3a5f2c", blad_bla: "#4f6f5a", blad_rod: "#6b3b3b", blad_ljus: "#7da64c",
  kal: "#6e5d4c", gras: "#8aa05a", gras_vinter: "#b8a47a", vippa: "#c9b27a",
  vit: "#f2f0e6", rosa: "#e7a3c0", bla: "#7d8fd6", lila: "#9a6fb8", gul: "#e8c84a", rod: "#c0392b", svart: "#22232a",
};

function mat(THREE, cache, namn, opts = {}) {
  const k = namn + JSON.stringify(opts);
  if (!cache[k]) cache[k] = new THREE.MeshLambertMaterial(Object.assign({ color: FARG[namn] || namn }, opts));
  return cache[k];
}

function geo(THREE, cache, typ) {
  const k = "g_" + typ;
  if (!cache[k]) {
    cache[k] = { klot: () => new THREE.IcosahedronGeometry(1, 1), cyl: () => new THREE.CylinderGeometry(1, 1, 1, 6),
      kon: () => new THREE.ConeGeometry(1, 1, 6), ring: () => new THREE.TorusGeometry(1, 0.06, 4, 12), lada: () => new THREE.BoxGeometry(1, 1, 1) }[typ]();
  }
  return cache[k];
}

// deterministisk slump per växt (samma form vid varje laddning)
function slump(id) {
  let s = 0; for (const c of String(id)) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function vaxtTyp(v) {
  const t = `${v.kategori || ""} ${v.typ || ""} ${v.namn || ""}`.toLowerCase();
  if (/humle/.test(t)) return "humle";
  if (/björnbär/.test(t)) return "bjornbar";
  if (/hallon/.test(t)) return "hallon";
  if (/blåbärstry/.test(t)) return "blabarstry";
  if (/blåbär/.test(t)) return "blabar";
  if (/vinbär/.test(t)) return "vinbar";
  if (/krusbär/.test(t)) return "krusbar";
  if (/körsbärsbuske/.test(t)) return "korsbarsbuske";
  if (/syrénhortensia/.test(t)) return "syrenhortensia";
  if (/hortensia/.test(t)) return "hortensia";
  if (/tuvrör/.test(t)) return "tuvror";
  if (/funkia/.test(t)) return "funkia";
  if (/snöboll/.test(t)) return "snoboll";
  if (/syrén/.test(t)) return "syren";
  if (/apel/.test(t)) return "prydnadsapel";
  if (/träd/.test(t)) return "frukttrad";
  if (/busk/.test(t)) return "buske";
  return "ovrig";
}

export function vaxtModell(THREE, v, { ar = new Date().getFullYear(), manad = new Date().getMonth() + 1, cache = {} } = {}) {
  const g = new THREE.Group();
  const typ = vaxtTyp(v), rnd = slump(v.id);
  const plant = parseInt(v.planterad, 10);
  const alder = Math.max(0, Math.min(4, Number.isFinite(plant) ? ar - plant : 2));   // högst 4 år
  const vinter = manad >= 11 || manad <= 4, blom = manad >= 6 && manad <= 8;
  const m = (n, o) => mat(THREE, cache, n, o);
  const G = (t) => geo(THREE, cache, t);
  const lagg = (gg, mm, sx, sy, sz, x, y, z, rx = 0, rz = 0) => {
    const me = new THREE.Mesh(gg, mm); me.scale.set(sx, sy, sz); me.position.set(x, y, z); me.rotation.set(rx, 0, rz);
    me.userData.vaxt = v.id; g.add(me); return me;
  };
  const lov = (farg = "blad") => (vinter ? m("kal", { transparent: true, opacity: 0.55 }) : m(farg));
  // buske: några överlappande klot; kal på vintern (mindre, genomskinlig kvistfärg)
  const buske = (h, r, farg, n = 4) => {
    const sk = vinter ? 0.7 : 1;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = r * 0.45 * rnd();
      lagg(G("klot"), lov(farg), r * 0.7 * sk, h * 0.45 * sk, r * 0.7 * sk, Math.cos(a) * d, h * (0.45 + 0.1 * rnd()) * sk, Math.sin(a) * d);
    }
  };
  const blommor = (n, h, r, farg, st = 0.12) => {
    if (!blom) return;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = r * (0.5 + 0.4 * rnd());
      lagg(G("klot"), m(farg), st, st, st, Math.cos(a) * d, h * (0.6 + 0.35 * rnd()), Math.sin(a) * d);
    }
  };
  // ungt uppstagat träd (foton: två stödpålar, svart stamskydd)
  const ungtTrad = (kronfarg) => {
    const h = 1.3 + 0.3 * alder;                // ca 1,3–2,5 m
    const stam = h * 0.55, kr = 0.25 + 0.1 * alder;
    lagg(G("cyl"), m("stam"), 0.025 + 0.006 * alder, stam, 0.025 + 0.006 * alder, 0, stam / 2, 0);
    lagg(G("cyl"), m("skydd"), 0.045, 0.45, 0.045, 0, 0.22, 0);
    for (const s of [-1, 1]) lagg(G("cyl"), m("pale"), 0.03, 1.2, 0.03, s * 0.28, 0.6, 0);
    lagg(G("lada"), m("pale"), 0.6, 0.04, 0.03, 0, 0.75, 0);
    if (vinter) {   // kala grenar
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + rnd();
        lagg(G("cyl"), m("stam"), 0.012, kr * 1.3, 0.012, Math.cos(a) * kr * 0.35, stam + kr * 0.5, Math.sin(a) * kr * 0.35, Math.sin(a) * 0.6, -Math.cos(a) * 0.6);
      }
    } else {
      lagg(G("klot"), m(kronfarg), kr, kr * 1.1, kr, 0, stam + kr * 0.8, 0);
      lagg(G("klot"), m(kronfarg), kr * 0.6, kr * 0.6, kr * 0.6, kr * 0.4, stam + kr * 1.4, -kr * 0.2);
    }
  };
  switch (typ) {
    case "frukttrad": ungtTrad(/plommon/i.test(v.typ) ? "blad_mork" : "blad"); blommor(4, 2.0, 0.3, "rod", 0.05); break;
    case "prydnadsapel": ungtTrad("blad_rod"); break;
    case "blabar": { const h = 0.45 + 0.15 * alder; buske(h, 0.35 + 0.05 * alder, "blad_bla", 3); blommor(5, h, 0.3, "bla", 0.04); break; }
    case "blabarstry": { const h = 0.6 + 0.15 * alder; buske(h, 0.4 + 0.06 * alder, "blad_ljus", 3); break; }
    case "vinbar": case "krusbar": {
      const h = 0.55 + 0.12 * alder, r = 0.35 + 0.06 * alder;
      buske(h, r, "blad", 4);
      lagg(G("ring"), m("svart"), r * 0.75, r * 0.75, r * 0.75, 0, h * 0.55, 0, Math.PI / 2);   // ringstöd (Street View)
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; lagg(G("cyl"), m("svart"), 0.012, h * 0.55, 0.012, Math.cos(a) * r * 0.75, h * 0.27, Math.sin(a) * r * 0.75); }
      blommor(6, h, r, typ === "vinbar" ? "rod" : "blad_ljus", 0.035);
      break;
    }
    case "hallon": case "bjornbar": {   // upprätta skott
      const h = 0.9 + 0.15 * alder, n = 5 + alder;
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, d = 0.15 * rnd(), lut = 0.15 * (rnd() - 0.5);
        lagg(G("cyl"), m(vinter ? "kal" : "stam"), 0.012, h, 0.012, Math.cos(a) * d, h / 2, Math.sin(a) * d, lut, lut);
        if (!vinter) lagg(G("klot"), m("blad"), 0.1, 0.16, 0.1, Math.cos(a) * d, h * (0.55 + 0.3 * rnd()), Math.sin(a) * d);
      }
      blommor(5, h, 0.15, "rod", 0.04);
      break;
    }
    case "korsbarsbuske": { const h = 0.8 + 0.2 * alder; buske(h, 0.35 + 0.07 * alder, "blad_mork", 4); blommor(6, h, 0.35, "rod", 0.04); break; }
    case "hortensia": case "syrenhortensia": {
      const h = 0.5 + 0.12 * alder, r = 0.35 + 0.07 * alder;
      buske(h, r, "blad", 3);
      const fb = /colour|cocktail/i.test(v.namn || "") ? "rosa" : "vit";
      if (blom || (manad >= 9 && manad <= 10)) {   // blombollar (syrénhortensian: koner)
        for (let i = 0; i < 5; i++) {
          const a = rnd() * Math.PI * 2, d = r * 0.6;
          if (typ === "syrenhortensia") lagg(G("kon"), m(fb), 0.1, 0.25, 0.1, Math.cos(a) * d, h * 0.95, Math.sin(a) * d);
          else lagg(G("klot"), m(fb), 0.12, 0.11, 0.12, Math.cos(a) * d, h * 0.9, Math.sin(a) * d);
        }
      }
      break;
    }
    case "tuvror": {   // Karl Foerster: blad ca 0,6 m, vippor ca 1,5 m (står kvar på vintern, halmfärgade)
      for (let i = 0; i < 9; i++) {
        const a = rnd() * Math.PI * 2, d = 0.08 * rnd(), lut = 0.12 * (rnd() - 0.5);
        lagg(G("kon"), m(vinter ? "gras_vinter" : "gras"), 0.03, 0.65, 0.03, Math.cos(a) * d, 0.32, Math.sin(a) * d, lut, lut);
      }
      if (manad >= 7 || vinter) for (let i = 0; i < 6; i++) {
        const a = rnd() * Math.PI * 2, d = 0.06 * rnd();
        lagg(G("cyl"), m("vippa"), 0.008, 1.45, 0.008, Math.cos(a) * d, 0.72, Math.sin(a) * d);
        lagg(G("kon"), m("vippa"), 0.025, 0.25, 0.025, Math.cos(a) * d, 1.4, Math.sin(a) * d);
      }
      break;
    }
    case "funkia": if (!vinter) { for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; lagg(G("klot"), m("blad_ljus"), 0.14, 0.05, 0.22, Math.cos(a) * 0.18, 0.18, Math.sin(a) * 0.18, 0.5, 0); } } break;
    case "humle": {   // ranka på spaljén: lövklumpar uppför nätet (vissnar ner till marken på vintern)
      if (vinter) { for (let i = 0; i < 4; i++) lagg(G("cyl"), m("kal"), 0.01, 0.5, 0.01, (rnd() - 0.5) * 0.3, 0.25, 0); break; }
      for (let i = 0; i < 9; i++) lagg(G("klot"), m(i % 2 ? "blad" : "blad_ljus"), 0.22, 0.2, 0.09, (rnd() - 0.5) * 0.5, 0.25 + i * 0.25, 0);
      if (manad >= 8) for (let i = 0; i < 6; i++) lagg(G("kon"), m("blad_ljus"), 0.04, 0.08, 0.04, (rnd() - 0.5) * 0.5, 0.8 + rnd() * 1.4, 0.08);
      break;
    }
    case "snoboll": { const h = 0.9 + 0.2 * alder; buske(h, 0.45 + 0.07 * alder, "blad", 4); blommor(6, h, 0.45, "vit", 0.09); break; }
    case "syren": { const h = 1.2 + 0.25 * alder; buske(h, 0.5 + 0.08 * alder, "blad_mork", 4); blommor(5, h, 0.5, "lila", 0.1); break; }
    case "buske": { const h = 0.7 + 0.15 * alder; buske(h, 0.4 + 0.07 * alder, "blad", 4); blommor(4, h, 0.4, "vit", 0.05); break; }
    default: { lagg(G("kon"), m("blad_ljus"), 0.2, 0.5, 0.2, 0, 0.25, 0); }
  }
  // osynlig träffyta (lätt att trycka även på små plantor)
  const hit = new THREE.Mesh(G("cyl"), m("#000000", { transparent: true, opacity: 0, depthWrite: false }));
  hit.scale.set(0.45, 1.6, 0.45); hit.position.y = 0.8; hit.userData.vaxt = v.id; g.add(hit);
  g.userData.typ = typ; g.userData.alder = alder;
  return g;
}
