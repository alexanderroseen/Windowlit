// PR-2 (PLAN-PRODUKT §4e, REGISTER PRODUKT-I7/PRODUKT-23): en ikonfamilj för hela kortet, ingen emoji.
// Rutnät 24 px, streck 1,75, rundade ändar, färg = currentColor (stilen .sg-i i fn/design2.js).
// Inline-SVG i stället för <use href="#…">: kortet har flera skuggrötter och dialoger, en sprite skulle behöva finnas i varje.
// Ikoner bär aldrig betydelse ensamma: ikon(namn) är dold för skärmläsare; ikon(namn, {etikett}) får role=img + aria-label.

const P = (d, x = "") => `<path d="${d}"${x}/>`;
const C = (cx, cy, r, x = "") => `<circle cx="${cx}" cy="${cy}" r="${r}"${x}/>`;
const PRICK = ' fill="currentColor" stroke="none"';

export const IKONER = {
  person: C(12, 7, 3.5) + P("M5 20.5c0-4.2 3-7 7-7s7 2.8 7 7"),
  tass: C(6.5, 11, 2) + C(10, 6.5, 2) + C(14.5, 6.5, 2) + C(18, 11, 2) + P("M12.2 12c-2.6 0-5.2 3.4-5.2 5.6 0 1.6 1.3 2.4 2.8 2.4 1 0 1.6-.6 2.4-.6s1.4.6 2.4.6c1.5 0 2.8-.8 2.8-2.4 0-2.2-2.6-5.6-5.2-5.6Z"),
  /* --- allmänna --- */
  x: P("M6.5 6.5l11 11M17.5 6.5l-11 11"),
  plus: P("M12 5v14M5 12h14"),
  minus: P("M5 12h14"),
  bock: P("m5 12.5 4.5 4.5L19 7.5"),
  "pil-v": P("M14.5 6 8.5 12l6 6"),
  "pil-h": P("M9.5 6l6 6-6 6"),
  "pil-upp": P("M6 14.5l6-6 6 6"),
  "pil-ned": P("M6 9.5l6 6 6-6"),
  tillbaka: P("M10 5 3.5 11.5 10 18") + P("M4 11.5h9a7 7 0 0 1 7 7"),
  meny: P("M4 7h16M4 12h16M4 17h16"),
  mer: C(5.5, 12, 1.3, PRICK) + C(12, 12, 1.3, PRICK) + C(18.5, 12, 1.3, PRICK),
  sok: C(11, 11, 6.5) + P("m16 16 4 4"),
  reglage: P("M4 7h9M17 7h3M4 17h3M11 17h9") + C(15, 7, 2.2) + C(9, 17, 2.2),
  installningar: C(12, 12, 3) + P("M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"),
  info: C(12, 12, 8.5) + P("M12 11v5.5") + C(12, 7.8, 1, PRICK),
  fraga: C(12, 12, 8.5) + P("M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4") + C(12, 16.8, 1, PRICK),
  varning: P("M12 3.5a6 6 0 0 1 6 6c0 4.5-6 11-6 11s-6-6.5-6-11a6 6 0 0 1 6-6Z") + P("M12 6.8v3.6") + C(12, 12.9, 1, PRICK),   // nål med "!" (PRODUKT-23)
  klocka: C(12, 12, 8.5) + P("M12 7.5V12l3 2"),
  kalender: P("M4.5 6.5h15v13h-15Z") + P("M4.5 10.5h15M8.5 4v4M15.5 4v4"),
  historik: P("M3.5 12a8.5 8.5 0 1 0 2.5-6") + P("M3.5 4.5V8H7") + P("M12 8v4l2.5 1.5"),
  penna: P("M4 20h4.5L19 9.5 14.5 5 4 15.5Z") + P("m12.5 7 4.5 4.5"),
  flytta: P("M12 3v18M3 12h18") + P("m9 6 3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"),
  lager: P("m12 4 8.5 4.5L12 13 3.5 8.5Z") + P("m3.5 12.5 8.5 4.5 8.5-4.5") + P("m3.5 16.5 8.5 4.5 8.5-4.5", ' opacity=".55"'),
  oga: P("M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z") + C(12, 12, 2.8),
  "oga-av": P("M4 4l16 16") + P("M9.9 5.8A9.5 9.5 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.4M6.2 7.4A15.6 15.6 0 0 0 2.5 12s3.5 6.5 9.5 6.5a9 9 0 0 0 4.1-1"),
  spela: P("M7.5 5v14l11-7Z"),
  paus: P("M8.5 5.5v13M15.5 5.5v13"),
  stang: P("M12 3.5v8") + P("M7 6.2a7.5 7.5 0 1 0 10 0"),   // på/av
  papperskorg: P("M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5") + P("M10 10.5v6M14 10.5v6"),
  ladda: P("M12 4v11M7 10l5 5 5-5") + P("M5 19.5h14"),
  dela: P("M12 15V4M7.5 8.5 12 4l4.5 4.5") + P("M5 12.5v7h14v-7"),
  kamera: P("M4 7.5h3l1.5-2h7l1.5 2h3v11.5H4Z") + C(12, 13, 3.5),
  notis: P("M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14Z") + P("M10 20.5a2 2 0 0 0 4 0"),
  ljud: P("M4 9.5h3.5L12 5.5v13l-4.5-4H4Z") + P("M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"),
  hem: P("M4 11 12 4l8 7") + P("M6 9.5v10.5h12V9.5") + P("M10 20v-5h4v5"),
  karta: P("M3.5 6.5 9 4.5l6 2 5.5-2v13l-5.5 2-6-2-5.5 2Z") + P("M9 4.5v13M15 6.5v13"),
  mane: P("M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z"),
  sol: C(12, 12, 4) + P("M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"),
  moln: P("M7 18.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.3A3.4 3.4 0 0 1 17 18.5Z"),
  regn: P("M7 15a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.3A3.4 3.4 0 0 1 17 15Z") + P("M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5"),
  sno: P("M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9") + P("m9.5 4.5 2.5 2 2.5-2M9.5 19.5l2.5-2 2.5 2"),
  vind: P("M3.5 9h11a2.5 2.5 0 1 0-2.5-2.5M3.5 13h15a2.5 2.5 0 1 1-2.5 2.5M3.5 17h7"),
  blixt: P("M13 3 5.5 13.5H12L11 21l7.5-10.5H12Z"),   // ström/effekt

  /* --- husets saker (egenritade, PRODUKT-23) --- */
  lampa: P("M12 2.5v3.5") + P("M5.5 13a6.5 6.5 0 0 1 13 0Z") + P("M10 16.5a2 2 0 0 0 4 0"),
  "lampa-pa": P("M12 2.5v3.5") + P("M5.5 13a6.5 6.5 0 0 1 13 0Z") + P("M10 16.5a2 2 0 0 0 4 0") + P("M4.5 19.5 6 18M19.5 19.5 18 18M12 20.5v1"),
  glodlampa: P("M9 17.5h6M10 20.5h4") + P("M9 17.5c0-2.5-3-3.8-3-7.5a6 6 0 0 1 12 0c0 3.7-3 5-3 7.5"),
  slinga: P("M3.5 8c2 3 4 3 6 0s4-3 6 0 4 3 5 1.5") + C(6.5, 10.2, 1, PRICK) + C(12.5, 8.6, 1, PRICK) + C(18.5, 10.2, 1, PRICK) + P("M3.5 15c2 3 4 3 6 0s4-3 6 0 4 3 5 1.5", ' opacity=".55"'),
  spot: P("M8 4h8l-1.5 5h-5Z") + P("M9.5 9 7 15.5M14.5 9l2.5 6.5") + P("M6 19h12", ' opacity=".55"'),
  golvlampa: P("M8 3.5h8l1.5 6h-11Z") + P("M12 9.5v10M8.5 20.5h7"),
  dorr: P("M4 21h16") + P("M6 21V4.5A1.5 1.5 0 0 1 7.5 3H15v18") + P("M15 3l4 2v13.5L15 21") + C(12.5, 12.5, 0.9, PRICK),
  "dorr-oppen": P("M4 21h16") + P("M6 21V4.5A1.5 1.5 0 0 1 7.5 3H17v18") + P("M6 4.5 13 7v14.5L6 21") + C(11, 13, 0.9, PRICK),
  fonster: P("M5 3.5h14v17H5Z") + P("M12 3.5v17M5 12h14"),
  "fonster-oppet": P("M5 3.5h14v17H5Z") + P("M5 3.5l6 3v15M12 12h7"),
  las: P("M6 10.5h12v10H6Z") + P("M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3") + C(12, 15.5, 1, PRICK),
  "las-oppet": P("M6 10.5h12v10H6Z") + P("M8.5 10.5V7.5a3.5 3.5 0 0 1 6.8-1.2") + C(12, 15.5, 1, PRICK),
  robot: C(12, 12, 8.5) + C(12, 8.5, 2) + P("M6.5 16.5c3.5 1.6 7.5 1.6 11 0"),
  klippare: P("M4 15.5h13l2.5-4H8Z") + C(7, 18, 1.8) + C(16, 18, 1.8) + P("M17 11.5 20.5 5"),
  buss: P("M5 17V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v11Z") + P("M5 11h14M9 6h6") + C(8.5, 14, 0.9, PRICK) + C(15.5, 14, 0.9, PRICK) + P("M7 17v3M17 17v3"),
  bil: P("M4 16.5V12l2-5h12l2 5v4.5Z") + P("M4 12h16") + C(8, 16.5, 1.8) + C(16, 16.5, 1.8),
  laddbox: P("M6 3.5h8v17H6Z") + P("M10.5 7.5 8.5 11h3l-2 3.5") + P("M14 9h2.5a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8"),
  bastu: P("M4 20.5h16") + P("M5.5 20.5v-6h13v6") + P("M9 11c-1-1.5 1-2.5 0-4M12 11c-1-1.5 1-2.5 0-4M15 11c-1-1.5 1-2.5 0-4"),
  spa: P("M3.5 13h17v3a4 4 0 0 1-4 4h-9a4 4 0 0 1-4-4Z") + P("M8 10c-1-1.5 1-2.5 0-4M12 10c-1-1.5 1-2.5 0-4M16 10c-1-1.5 1-2.5 0-4"),
  termometer: P("M10 14.2V5a2 2 0 0 1 4 0v9.2a4 4 0 1 1-4 0Z") + P("M12 9v7"),
  fukt: P("M12 3.5s6 6.5 6 10.5a6 6 0 0 1-12 0c0-4 6-10.5 6-10.5Z"),
  radiator: P("M4 6.5h16v11H4Z") + P("M8 6.5v11M12 6.5v11M16 6.5v11") + P("M6 17.5v2M18 17.5v2"),
  zigbee: P("M5 5.5h14L5 18.5h14"),
  wifi: P("M3 9.5a13 13 0 0 1 18 0M6 13a8 8 0 0 1 12 0M9 16.5a3.5 3.5 0 0 1 6 0") + C(12, 19.5, 1, PRICK),
  router: P("M3.5 13.5h17v5h-17Z") + P("M7 16h.01M10 16h.01") + P("M16.5 13.5 18 6M8.5 9a5 5 0 0 1 7 0"),
  rorelse: C(13, 4.5, 1.8) + P("M9 21l2.5-6 2.5 2.5V21M7 11l3-3 4 1 2.5 3.5M11.5 15l1-6"),
  batteri: P("M2.5 7h16.5v10H2.5Z") + P("M21.5 10.5v3") + P("M5.5 10v4", ' stroke-width="2.4"'),
  "batteri-fullt": P("M2.5 7h16.5v10H2.5Z") + P("M21.5 10.5v3") + P("M5.5 10v4M9 10v4M12.5 10v4M16 10v4", ' stroke-width="2.4"'),
  folk: C(9, 8, 3.2) + P("M3 20c.6-3.4 3-5.5 6-5.5s5.4 2.1 6 5.5") + C(17, 9, 2.5) + P("M16.5 14.6c2.4.2 4 2 4.5 4.6"),
  overvakning: P("M4 9h11a4 4 0 0 1 0 8H4Z") + C(13, 13, 1.6) + P("M8 9V5h8"),
  tv: P("M3.5 5.5h17v11h-17Z") + P("M8.5 20h7M12 16.5V20"),
  vaxt: P("M12 20.5V11") + P("M12 13c-4 0-6.5-2.5-6.5-6.5 4 0 6.5 2.5 6.5 6.5ZM12 11c0-3.5 2.2-5.5 6-5.5 0 3.5-2.2 5.5-6 5.5Z") + P("M8 20.5h8"),
  elmatare: P("M5 3.5h14v17H5Z") + P("M8 7h8v4H8Z") + P("M12.5 13.5l-2 3h3l-2 3"),
  solpanel: P("M3 17.5 6 6.5h12l3 11Z") + P("M4.5 12h15M10 6.5l-1.2 11M14 6.5l1.2 11"),
  varmepump: P("M3.5 6h17v12h-17Z") + C(10, 12, 3.8) + P("M10 8.2v7.6M6.2 12h7.6") + P("M16.5 9h2M16.5 12h2M16.5 15h2"),
  godnatt: P("M16.5 13.5A6 6 0 0 1 9 6a6 6 0 1 0 7.5 7.5Z") + P("M15.5 4.5h3l-3 3.5h3"),
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** SVG-sträng för en ikon. Utan etikett är den dekor (aria-hidden); med etikett blir den en bild med namn. */
export function ikon(namn, o = {}) {
  const d = Object.prototype.hasOwnProperty.call(IKONER, namn) ? IKONER[namn] : IKONER.fraga;
  const kl = "sg-i" + (o.klass ? " " + esc(o.klass) : "");
  const a = o.etikett ? ` role="img" aria-label="${esc(o.etikett)}"` : ' aria-hidden="true" focusable="false"';
  return `<svg class="${kl}" viewBox="0 0 24 24"${a}>${d}</svg>`;
}

/** Panelens rubrik med stängknapp (titel är färdig html). Alla paneler i k._panel (fn/panelhuvud.js) använder den. */
export const phHtml = (titel) => `<div class="ph"><h2>${titel}</h2><button type="button" class="x" data-act="stang" data-key="x" aria-label="Stäng">${ikon("x")}</button></div>`;
