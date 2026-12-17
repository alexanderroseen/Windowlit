// originalhuset: ungefärliga 3D-modeller av trädgårdens växter för sg-hus-3d (lågpoly, egna former – inga nedladdade filer).
// Storleken följer åldern (planteringsåret i Excel; alla planterade träd är små, högst 4 år – ägaren 2026-12-04).
// Årstid: lövfällande växter är kala november–april, blommar juni–augusti. Varje mesh får userData.vaxt = växtens ID.
//
//   import { vaxtModell } from "./vaxt3d.js";
//   const g = vaxtModell(THREE, v, { ar: 2026, manad: 12, cache });   // -> THREE.Group (origo vid marken)

const COLOR = {
  trunk: "#5b4330", pale: "#b48a5a", protection: "#1d1f22", support: "#2a2c30",
  leaf: "#4e7d3a", leaf_dark: "#3a5f2c", leaf_blue: "#4f6f5a", leaf_rod: "#6b3b3b", leaf_light: "#7da64c",
  cal: "#6e5d4c", grass: "#8aa05a", grass_winter: "#b8a47a", flipSwitch: "#c9b27a",
  white: "#f2f0e6", pink: "#e7a3c0", blue: "#7d8fd6", purple: "#9a6fb8", yellow: "#e8c84a", rod: "#c0392b", black: "#22232a",
};

function mat(THREE, cache, nameLabel, opts = {}) {
  const k = nameLabel + JSON.stringify(opts);
  if (!cache[k]) cache[k] = new THREE.MeshLambertMaterial(Object.assign({ color: COLOR[nameLabel] || nameLabel }, opts));
  return cache[k];
}

function geo(THREE, cache, type) {
  const k = "g_" + type;
  if (!cache[k]) {
    cache[k] = { sphere: () => new THREE.IcosahedronGeometry(1, 1), cyl: () => new THREE.CylinderGeometry(1, 1, 1, 6),
      cone: () => new THREE.ConeGeometry(1, 1, 6), ring: () => new THREE.TorusGeometry(1, 0.06, 4, 12), drawer: () => new THREE.BoxGeometry(1, 1, 1) }[type]();
  }
  return cache[k];
}

// deterministisk slump per växt (samma form vid varje laddning)
function random(id) {
  let s = 0; for (const c of String(id)) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function plantType(v) {
  const t = `${v.category || ""} ${v.type || ""} ${v.nameLabel || ""}`.toLowerCase();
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
  if (/busk/.test(t)) return "shrub";
  return "ovrig";
}

export function plantModelRef(THREE, v, { isIt = new Date().getFullYear(), month = new Date().getMonth() + 1, cache = {} } = {}) {
  const g = new THREE.Group();
  const type = plantType(v), rnd = random(v.id);
  const plant = parseInt(v.planted, 10);
  const age = Math.max(0, Math.min(4, Number.isFinite(plant) ? isIt - plant : 2));   // högst 4 år
  const winter = month >= 11 || month <= 4, bloomed = month >= 6 && month <= 8;
  const m = (n, o) => mat(THREE, cache, n, o);
  const G = (t) => geo(THREE, cache, t);
  const add = (gg, mm, sx, sy, sz, x, y, z, rx = 0, rz = 0) => {
    const me = new THREE.Mesh(gg, mm); me.scale.set(sx, sy, sz); me.position.set(x, y, z); me.rotation.set(rx, 0, rz);
    me.userData.plantItem = v.id; g.add(me); return me;
  };
  const lov = (colour = "leaf") => (winter ? m("cal", { transparent: true, opacity: 0.55 }) : m(colour));
  // buske: några överlappande klot; kal på vintern (mindre, genomskinlig kvistfärg)
  const shrub = (h, r, colour, n = 4) => {
    const sk = winter ? 0.7 : 1;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = r * 0.45 * rnd();
      add(G("sphere"), lov(colour), r * 0.7 * sk, h * 0.45 * sk, r * 0.7 * sk, Math.cos(a) * d, h * (0.45 + 0.1 * rnd()) * sk, Math.sin(a) * d);
    }
  };
  const flowers = (n, h, r, colour, st = 0.12) => {
    if (!bloomed) return;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = r * (0.5 + 0.4 * rnd());
      add(G("sphere"), m(colour), st, st, st, Math.cos(a) * d, h * (0.6 + 0.35 * rnd()), Math.sin(a) * d);
    }
  };
  // ungt uppstagat träd (foton: två stödpålar, svart stamskydd)
  const youngTree = (crownColor) => {
    const h = 1.3 + 0.3 * age;                // ca 1,3–2,5 m
    const trunk = h * 0.55, kr = 0.25 + 0.1 * age;
    add(G("cyl"), m("trunk"), 0.025 + 0.006 * age, trunk, 0.025 + 0.006 * age, 0, trunk / 2, 0);
    add(G("cyl"), m("protection"), 0.045, 0.45, 0.045, 0, 0.22, 0);
    for (const s of [-1, 1]) add(G("cyl"), m("pale"), 0.03, 1.2, 0.03, s * 0.28, 0.6, 0);
    add(G("drawer"), m("pale"), 0.6, 0.04, 0.03, 0, 0.75, 0);
    if (winter) {   // kala grenar
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + rnd();
        add(G("cyl"), m("trunk"), 0.012, kr * 1.3, 0.012, Math.cos(a) * kr * 0.35, trunk + kr * 0.5, Math.sin(a) * kr * 0.35, Math.sin(a) * 0.6, -Math.cos(a) * 0.6);
      }
    } else {
      add(G("sphere"), m(crownColor), kr, kr * 1.1, kr, 0, trunk + kr * 0.8, 0);
      add(G("sphere"), m(crownColor), kr * 0.6, kr * 0.6, kr * 0.6, kr * 0.4, trunk + kr * 1.4, -kr * 0.2);
    }
  };
  switch (type) {
    case "frukttrad": youngTree(/plommon/i.test(v.type) ? "leaf_dark" : "leaf"); flowers(4, 2.0, 0.3, "rod", 0.05); break;
    case "prydnadsapel": youngTree("leaf_rod"); break;
    case "blabar": { const h = 0.45 + 0.15 * age; shrub(h, 0.35 + 0.05 * age, "leaf_blue", 3); flowers(5, h, 0.3, "blue", 0.04); break; }
    case "blabarstry": { const h = 0.6 + 0.15 * age; shrub(h, 0.4 + 0.06 * age, "leaf_light", 3); break; }
    case "vinbar": case "krusbar": {
      const h = 0.55 + 0.12 * age, r = 0.35 + 0.06 * age;
      shrub(h, r, "leaf", 4);
      add(G("ring"), m("black"), r * 0.75, r * 0.75, r * 0.75, 0, h * 0.55, 0, Math.PI / 2);   // ringstöd (Street View)
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; add(G("cyl"), m("black"), 0.012, h * 0.55, 0.012, Math.cos(a) * r * 0.75, h * 0.27, Math.sin(a) * r * 0.75); }
      flowers(6, h, r, type === "vinbar" ? "rod" : "leaf_light", 0.035);
      break;
    }
    case "hallon": case "bjornbar": {   // upprätta skott
      const h = 0.9 + 0.15 * age, n = 5 + age;
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, d = 0.15 * rnd(), tilt = 0.15 * (rnd() - 0.5);
        add(G("cyl"), m(winter ? "cal" : "trunk"), 0.012, h, 0.012, Math.cos(a) * d, h / 2, Math.sin(a) * d, tilt, tilt);
        if (!winter) add(G("sphere"), m("leaf"), 0.1, 0.16, 0.1, Math.cos(a) * d, h * (0.55 + 0.3 * rnd()), Math.sin(a) * d);
      }
      flowers(5, h, 0.15, "rod", 0.04);
      break;
    }
    case "korsbarsbuske": { const h = 0.8 + 0.2 * age; shrub(h, 0.35 + 0.07 * age, "leaf_dark", 4); flowers(6, h, 0.35, "rod", 0.04); break; }
    case "hortensia": case "syrenhortensia": {
      const h = 0.5 + 0.12 * age, r = 0.35 + 0.07 * age;
      shrub(h, r, "leaf", 3);
      const fb = /colour|cocktail/i.test(v.nameLabel || "") ? "pink" : "white";
      if (bloomed || (month >= 9 && month <= 10)) {   // blombollar (syrénhortensian: koner)
        for (let i = 0; i < 5; i++) {
          const a = rnd() * Math.PI * 2, d = r * 0.6;
          if (type === "syrenhortensia") add(G("cone"), m(fb), 0.1, 0.25, 0.1, Math.cos(a) * d, h * 0.95, Math.sin(a) * d);
          else add(G("sphere"), m(fb), 0.12, 0.11, 0.12, Math.cos(a) * d, h * 0.9, Math.sin(a) * d);
        }
      }
      break;
    }
    case "tuvror": {   // Karl Foerster: blad ca 0,6 m, vippor ca 1,5 m (står kvar på vintern, halmfärgade)
      for (let i = 0; i < 9; i++) {
        const a = rnd() * Math.PI * 2, d = 0.08 * rnd(), tilt = 0.12 * (rnd() - 0.5);
        add(G("cone"), m(winter ? "grass_winter" : "grass"), 0.03, 0.65, 0.03, Math.cos(a) * d, 0.32, Math.sin(a) * d, tilt, tilt);
      }
      if (month >= 7 || winter) for (let i = 0; i < 6; i++) {
        const a = rnd() * Math.PI * 2, d = 0.06 * rnd();
        add(G("cyl"), m("flipSwitch"), 0.008, 1.45, 0.008, Math.cos(a) * d, 0.72, Math.sin(a) * d);
        add(G("cone"), m("flipSwitch"), 0.025, 0.25, 0.025, Math.cos(a) * d, 1.4, Math.sin(a) * d);
      }
      break;
    }
    case "funkia": if (!winter) { for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; add(G("sphere"), m("leaf_light"), 0.14, 0.05, 0.22, Math.cos(a) * 0.18, 0.18, Math.sin(a) * 0.18, 0.5, 0); } } break;
    case "humle": {   // ranka på spaljén: lövklumpar uppför nätet (vissnar ner till marken på vintern)
      if (winter) { for (let i = 0; i < 4; i++) add(G("cyl"), m("cal"), 0.01, 0.5, 0.01, (rnd() - 0.5) * 0.3, 0.25, 0); break; }
      for (let i = 0; i < 9; i++) add(G("sphere"), m(i % 2 ? "leaf" : "leaf_light"), 0.22, 0.2, 0.09, (rnd() - 0.5) * 0.5, 0.25 + i * 0.25, 0);
      if (month >= 8) for (let i = 0; i < 6; i++) add(G("cone"), m("leaf_light"), 0.04, 0.08, 0.04, (rnd() - 0.5) * 0.5, 0.8 + rnd() * 1.4, 0.08);
      break;
    }
    case "snoboll": { const h = 0.9 + 0.2 * age; shrub(h, 0.45 + 0.07 * age, "leaf", 4); flowers(6, h, 0.45, "white", 0.09); break; }
    case "syren": { const h = 1.2 + 0.25 * age; shrub(h, 0.5 + 0.08 * age, "leaf_dark", 4); flowers(5, h, 0.5, "purple", 0.1); break; }
    case "shrub": { const h = 0.7 + 0.15 * age; shrub(h, 0.4 + 0.07 * age, "leaf", 4); flowers(4, h, 0.4, "white", 0.05); break; }
    default: { add(G("cone"), m("leaf_light"), 0.2, 0.5, 0.2, 0, 0.25, 0); }
  }
  // osynlig träffyta (lätt att trycka även på små plantor)
  const here = new THREE.Mesh(G("cyl"), m("#000000", { transparent: true, opacity: 0, depthWrite: false }));
  here.scale.set(0.45, 1.6, 0.45); here.position.y = 0.8; here.userData.plantItem = v.id; g.add(here);
  g.userData.type = type; g.userData.age = age;
  return g;
}
