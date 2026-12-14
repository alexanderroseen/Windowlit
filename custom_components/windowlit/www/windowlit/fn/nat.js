import { ikon, phHtml } from "./ikoner.js";   // PR3-14: ✕ som ikon
// Nätlagret (PLAN-WIFI): ett gemensamt lager för hemmets nät, med adaptrar. Bara admin, bara läsning – inget skrivs till routern.
// Adaptern lämnar en gemensam datamodell (nedan) och är det enda stället som känner till källans attribut. Ritning, klassning,
// paneler och råd är desamma för alla nät. Wi-Fi via Deco (tplink_deco) är första adaptern, `manuell` (accesspunkter lagda för hand)
// fungerar för alla. Zigbee-nätet (Z2M:s nätverkskarta, adapter zigbee2mqtt) använder samma klassning, länkritning, skalning och legend
// (PLAN-WIFI bygg-ordning 3); dess noder är Zigbee-enheternas egna symboler (kortets Zigbee-lager), platserna kvar i sg_zigbee_pos
// som delas med 2D-kartan. Båda näten nås från knappen "Nät".
//
//   nat = { typ: "wifi", kalla: "tplink_deco" | "manuell", last: ms, fakta: { gast, iot },
//     noder: [{ id: MAC (stabilt), roll: "huvud" | "nod", namn, rattNamn, modell, fw, online, ent, foralder: id | null,
//               lank: { kval: 0..1 | null, rad: råtext, kort: text i 3D, tradad, band: [...],
//                       matt: [{ band: 0 (2,4) | 1 (5), dbm }] – uppmätt länknivå i dBm, valfri; kalibrerar täckningen } | null, trafik: { ner, upp } }],
//     klienter: [{ namn, nod, band, mac, ner, upp }] }   // klientlistan sparas aldrig och exporteras aldrig
//
// Platser: frontend-lagringen sg_nat_pos = { "<id>": [x, y, z], _manuell: [{ id, namn }] } (i HUS_NYCKLAR → följer med tvillingfilen).
// Startplatser per hus: hus.json → nat.start (nyckel = MAC). Annars rummet enheten hör till, annars på rad framför huset.
import { esc, THREE, frigor, kl, textSkylt, tecken, sprite, duk, dekal } from "../oversikt.js";
import { vaxelvis } from "./redigera.js";
import * as WT from "./wifitack.js";
import { natScen } from "./natvisual.js";
const laddaPanel = (k) => import("./natpanel.js").then((m) => m.natPanel(k));   // NET-4: hämtas först när ett nät visas
import UNIFI from "./natadapter-unifi.js";
import OMADA from "./natadapter-omada.js";
import FRITZ from "./natadapter-fritz.js";
import OPENWRT from "./natadapter-openwrt.js";

// ---------- gemensamt för alla nät ----------
// samma tre klasser och färger som Zigbee-nätet: [gräns (0..1), id, namn, färg, tjocklek i m]
// skylten över en nod (N13-7e: fanns i två kopior)
const skyltPa = (skylt, del) => { skylt.renderOrder = 24; skylt.center.set(0.5, 1.15); skylt.userData.px = 150; skylt.userData.form = skylt.scale.y / skylt.scale.x; del.add(skylt); };
export const KLASS = [[0.99, "bra", "Bra", "#46d2ff", 0.014], [0.5, "medel", "Medel", "#ffd166", 0.02], [0, "svag", "Svag", "#ff5a4a", 0.018]];
export const klass = (q) => KLASS.find((k) => q >= k[0]);
const [PRICK, PRICKKANT] = ["#ffffff", "#14171f"];   // klientprickar
const KABEL = [0, "kabel", "Kabel", "#c9d2ea", 0.034];
const POS = "sg_nat_pos", GAMMAL = 5 * 60e3;
const VAL = "sg_nat_val";   // senast valda nätet på den här webbläsaren
const sparaVal = (v) => { try { localStorage.setItem(VAL, v); } catch (e) { /* privat läge */ } };
const senastVal = () => { try { return localStorage.getItem(VAL) === "wifi" ? "wifi" : "zigbee"; } catch (e) { return "zigbee"; } };
const macN = (m) => String(m || "").toLowerCase().replace(/-/g, ":");
const ren = (t) => String(t == null ? "" : t).replace(/[\u0000-\u001f\u007f]/g, "").trim();
const tal = (v) => (v == null || v === "" || isNaN(Number(v)) ? null : Number(v));
const GENERISK = /^(iot_device_|device_|wlan\d|espressif|esp_|android|phone_|xiaomi$)/i;
const BAND = { band2_4: "2,4 GHz", band5: "5 GHz", band6: "6 GHz", wired: "kabel" };

// NET-2: länkarna är bågar (höjden följer längden), så att de skiljs åt i 3D
export function bagPunkt(a, b, t) {
  const p = new THREE.Vector3().lerpVectors(a, b, t), h = Math.min(1.8, 0.18 * a.distanceTo(b) + 0.15);
  p.y += 4 * h * t * (1 - t); return p;
}
// en länk mellan a och b i klassen k: heldragen, eller streckad när svag (formen bär klassen, inte bara färgen)
export function lankMat() {
  const mat = {};
  for (const k of KLASS.concat([KABEL])) mat[k[1]] = new THREE.MeshBasicMaterial({ color: k[3], transparent: true, opacity: k[1] === "svag" ? 0.95 : 0.85, depthTest: false, depthWrite: false, toneMapped: false });
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); cyl.translate(0, 0.5, 0); cyl.rotateX(Math.PI / 2);   // längs +z, 0..1
  for (const k of KLASS.concat([KABEL])) mat["g-" + k[1]] = new THREE.MeshBasicMaterial({ color: k[3], transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false });
  return { mat, cyl };
}
export function ritaLank(g, M, a, b, k, ordning = 22.5) {
  const band = (p, q) => {
    const m = new THREE.Mesh(M.cyl, M.mat[k[1]]); m.renderOrder = ordning; m.position.copy(p); m.lookAt(q); m.scale.set(k[4], k[4], p.distanceTo(q));
    m.userData.px = k[1] === "bra" ? 2.2 : k[1] === "medel" ? 3.2 : 3; m.userData.mitt = new THREE.Vector3().lerpVectors(p, q, 0.5); m.userData.bas = k[4]; g.add(m);   // minsta bredd i bildpunkter
    const o = new THREE.Mesh(M.cyl, M.mat["g-" + k[1]]); o.renderOrder = ordning - 0.05; o.position.copy(p); o.quaternion.copy(m.quaternion); o.scale.set(k[4] * 3.5, k[4] * 3.5, m.scale.z);
    Object.assign(o.userData, { px: m.userData.px * 3.5, mitt: m.userData.mitt, bas: k[4] * 3.5 }); g.add(o);   // sken runt länken
  };
  const d = a.distanceTo(b), svag = k[1] === "svag", n = svag ? Math.max(5, Math.floor(d / 0.32) | 1) : Math.max(6, Math.min(16, Math.ceil(d / 0.5)));
  for (let i = 0; i < n; i += svag ? 2 : 1) band(bagPunkt(a, b, i / n), bagPunkt(a, b, Math.min(1, (i + 1) / n)));
}
// NET-1: välj nät direkt i nätpanelen (samma val i båda)
export function natValHtml(k, act, nu) {
  if (!k._natLager || !k._zbNat) return "";
  return `<div class="nband" role="group" aria-label="Vilket nät">${[["wifi", "Wi-Fi"], ["zigbee", "Zigbee"]].map(([id, t]) => `<button type="button" data-act="${act}" data-n="till-${id}" data-key="till-${id}" aria-pressed="${id === nu}">${t}</button>`).join("")}</div>`;
}
export async function bytNat(k, id) {
  sparaVal(id);
  if (id === "wifi") await k._natLager.vaxla(true);
  else await k._zbNat.vaxla(true, false, { utanHamtning: true });
  k._natLager.synka();
}
// före varje bild: allt med userData.px i fasta bildpunkter (läsbart och träffbart på alla avstånd)
export function skalaGrupp(grupp, kort) {
  if (!grupp || !kort._cam || !kort._ram_el) return 1;
  const cam = kort._cam, f = kort._ram_el.clientWidth < 600 ? 0.8 : 1, K = (kort._ram_el.clientHeight || 1) / (2 * Math.tan((cam.fov * Math.PI) / 360)), v = new THREE.Vector3();
  grupp.traverse((o) => {
    const u = o.userData; if (!u.px) return;
    o.getWorldPosition(v);
    const perM = K / (cam.position.distanceTo(u.mitt || v) || 1);
    if (o.isSprite) { const w = (u.px * f) / perM; o.scale.set(w, u.form ? w * u.form : w, 1); }
    else { const r = Math.max(u.bas, u.px / 2 / perM); o.scale.x = o.scale.y = r; }
  });
  return f;
}
// legenden, lika för alla nät; extra = text efter klassnamnet per klass (t.ex. LQI-gränser)
export function legend(extra = ["", "", ""], kabel, svagTill = "") {
  const lr = (k, txt) => `<li><span class="nl nl-${k}" aria-hidden="true"></span>${txt}</li>`;
  return `<ul class="nleg nfast">${lr("bra", `Bra${extra[0]}: blå, tunn`)}${lr("medel", `Medel${extra[1]}: gul, tjockare`)}${lr("svag", `Svag${extra[2]}: röd, streckad${svagTill}`)}${kabel ? lr("kabel", "Kabel: grå, heldragen") : ""}</ul>`;
}

// ---------- Zigbee: Z2M:s råa karta -> det som sparas (sg_zigbee_natt): { t, noder: { ieee: [typ, namn, felade] }, par: [[a, b, lqi, rel]] } ----------
// lqi = lägsta av de två hållen (svagaste riktningen avgör), rel: 1 = a är b:s förälder, 2 = b är a:s förälder, 0 = grannar
export function komprimera(v, t = Date.now()) {
  const noder = {}, par = new Map();
  for (const n of v.nodes || []) noder[n.ieeeAddr] = [n.type === "Coordinator" ? "K" : n.type === "Router" ? "R" : "E", n.friendlyName || n.ieeeAddr, (n.failed || []).length ? 1 : 0];
  for (const l of v.links || []) {
    const s = (l.source && l.source.ieeeAddr) || l.sourceIeeeAddr, m = (l.target && l.target.ieeeAddr) || l.targetIeeeAddr;   // m rapporterade s som granne
    if (!s || !m || s === m) continue;
    const [a, b] = s < m ? [s, m] : [m, s], k = a + b, lqi = Number(l.lqi != null ? l.lqi : l.linkquality) || 0;
    const r = l.relationship === 0 ? (s === a ? 1 : 2) : l.relationship === 1 ? (s === a ? 2 : 1) : 0;   // 0: s är m:s förälder, 1: s är m:s barn
    const g = par.get(k);
    if (!g) par.set(k, [a, b, lqi, r]); else { g[2] = Math.min(g[2], lqi); if (!g[3]) g[3] = r; }
  }
  return { t, noder, par: [...par.values()] };
}
// LQI (0–255) -> 0..1 med Zigbee-gränserna 120 (bra) och 60 (medel), så att den gemensamma klassningen ger samma klasser som förut
export const lqiKval = (lqi) => (lqi >= 120 ? 1 : lqi >= 60 ? 0.5 + ((lqi - 60) / 60) * 0.48 : (Math.max(0, lqi) / 60) * 0.49);
export const KOORD = "zb_koordinator";   // låtsad enhet för koordinatorn (har ingen HA-enhet); platsen sparas i sg_zigbee_pos som andra
const IEEE = /0x[0-9a-f]+/i;

// ---------- adaptrar: hass -> nat (eller null om källan inte finns) ----------
// Deco-nivå -> ungefärlig dBm (mitt i klassen, se fn/wifitack.js GRANS). Används bara för kalibreringen av täckningen.
const DECO_DBM = { 3: -55, 2: -67, 1: -77 };
export const ADAPTRAR = {
  // TP-Link Deco via HACS-integrationen tplink_deco. Föräldern läses ur backhaul-BSSID (deco_device säger alltid huvudenheten).
  // Deco-nivåer 0–3. Appen visar bästa bandet (bekräftat 2026-12-06: Garage nivå 2 / 1 = "Medel"): 3 bra, 2 medel, 1 svag, 0 ingen.
  // med (valfri): bara klienter vars entitet finns i mängden (Tidsresan: bara de som har historik hämtad)
  tplink_deco(h, med) {
    const st = Object.values((h && h.states) || {}).filter((s) => s.entity_id.startsWith("device_tracker."));
    const decos = st.filter((s) => s.attributes.device_type === "deco");
    if (!decos.length) return null;
    const byte = (m) => macN(m).split(":").map((x) => parseInt(x, 16));
    // samma enhet: oktett 2–5 lika och sista inom ±7 (BSSID:erna är MAC + 1..3, huvudenheten har lokal-biten satt)
    const nara = (a, b) => { const x = byte(a), y = byte(b); return x.length === 6 && y.length === 6 && [1, 2, 3, 4].every((i) => x[i] === y[i]) && Math.abs(x[5] - y[5]) <= 7 ? Math.abs(x[5] - y[5]) : -1; };
    const id = (s) => macN(s.attributes.mac) || s.entity_id;
    const foralder = (s) => {
      const a = s.attributes;
      if (a.master) return null;
      const bh = [a.backhaul_bssid_band2_4, a.backhaul_bssid_band5].filter(Boolean).map(macN);
      const andra = decos.filter((d) => d !== s);
      let f = andra.find((d) => bh.includes(macN(d.attributes.bssid_band2_4)) || bh.includes(macN(d.attributes.bssid_band5)));
      if (!f) { let bast = 99; for (const d of andra) for (const b of bh) { const n = nara(d.attributes.mac, b); if (n >= 0 && n < bast) { bast = n; f = d; } } }
      if (!f && a.deco_mac) f = andra.find((d) => macN(d.attributes.mac) === macN(a.deco_mac));
      return f ? id(f) : null;
    };
    let last = 0;
    const noder = decos.map((s) => {
      const a = s.attributes, ct = Array.isArray(a.connection_type) ? a.connection_type : a.connection_type ? [a.connection_type] : [];
      last = Math.max(last, Date.parse(s.last_updated) || 0);
      const n24 = tal(a.signal_band2_4), n5 = tal(a.signal_band5), tradad = ct.includes("wired");
      let lank = null;
      if (!a.master) {
        const anv = ct.filter((b) => b === "band2_4" || b === "band5"), niv = { band2_4: n24, band5: n5 };
        const kanda = anv.map((b) => niv[b]).filter((v) => v != null);
        const ord = (b, kort) => { const v = niv[b], i = anv.includes(b); return `${kort ? BAND[b].replace(" GHz", "") : BAND[b]}: ${i && v != null ? ["ingen signal", "svag", "medel", "bra"][Math.max(0, Math.min(3, v))] : kort ? "–" : "används inte"}`; };
        lank = { tradad, band: ct, kval: tradad ? 1 : kanda.length ? ([0, 0.25, 0.75, 1][Math.max(0, Math.min(3, Math.max(...kanda)))]) : null,
          matt: tradad ? [] : anv.filter((b) => DECO_DBM[niv[b]] != null).map((b) => ({ band: b === "band5" ? 1 : 0, dbm: DECO_DBM[niv[b]] })),
          rad: tradad ? "Kabel" : `${ord("band2_4")} · ${ord("band5")}`, kort: tradad ? "Kabel" : `${ord("band2_4", true)} · ${ord("band5", true)}`,
          bara24: !tradad && anv.length > 0 && !anv.includes("band5") };
      }
      const namnRa = String(a.friendly_name || s.entity_id);
      return { id: id(s), roll: a.master ? "huvud" : "nod", namn: ren(namnRa) || s.entity_id, rattNamn: /[\u0000-\u001f]/.test(namnRa), modell: a.device_model || null,
        fw: a.sw_version || null, online: s.state !== "unavailable" && s.state !== "not_home" && a.internet_online !== false, ent: s.entity_id, foralder: foralder(s), lank,
        trafik: { ner: 0, upp: 0 } };
    });
    const per = Object.fromEntries(noder.map((n) => [n.id, n]));
    const klienter = [];
    let utan = 0;
    for (const s of st) {
      const a = s.attributes;
      if (a.device_type !== "client" || s.state !== "home" || (med && !med.has(s.entity_id))) continue;
      const n = per[macN(a.deco_mac)];
      last = Math.max(last, Date.parse(s.last_updated) || 0);
      if (!n) { utan++; continue; }
      const ner = tal(a.down_kilobytes_per_s) || 0, upp = tal(a.up_kilobytes_per_s) || 0;
      n.trafik.ner += ner; n.trafik.upp += upp;
      klienter.push({ namn: ren(a.ui_device_name || a.host_name || a.friendly_name) || "Okänd", nod: n.id, ent: s.entity_id, band: a.connection_type || null, mac: macN(a.mac), ner, upp });
    }
    const bin = (slut) => { const s = Object.values(h.states).find((x) => x.entity_id.startsWith("binary_sensor.") && x.entity_id.endsWith(slut)); return s && s.state !== "unavailable" ? s.state === "on" : null; };
    return { typ: "wifi", kalla: "tplink_deco", last, noder, klienter, klienterUtanNod: utan, fakta: { gast: bin("_guest_wifi"), iot: bin("_iot_wifi") } };
  },
  // Zigbee2MQTT: sparad nätverkskarta + HA:s enheter -> gemensam form. Noderna är Zigbee-enheter (id = HA:s enhets-id, KOORD för
  // koordinatorn), länkarna är ett nät (inte bara föräldrar): lankar = [{ a, b, kval, rad, kort, lqi, rel }].
  zigbee2mqtt(K, h) {
    if (!K) return null;
    const ids = {};
    for (const d of Object.values((h && h.devices) || {})) for (const i of d.identifiers || []) { const m = String(i[1]).match(IEEE); if (m && String(i[1]).includes("zigbee2mqtt")) ids[m[0].toLowerCase()] = d.id; }
    for (const [ieee, n] of Object.entries(K.noder)) if (n[0] === "K") ids[ieee.toLowerCase()] = KOORD;
    const id = (ieee) => ids[String(ieee).toLowerCase()] || null;
    const noder = Object.entries(K.noder).map(([ieee, n]) => ({ id: id(ieee), ieee, roll: n[0] === "K" ? "huvud" : n[0] === "R" ? "router" : "slut", namn: n[1], online: n[2] ? false : null, foralder: null, lank: null }));
    const lankar = K.par.map((p) => ({ a: p[0], b: p[1], ka: id(p[0]), kb: id(p[1]), lqi: p[2], rel: p[3], kval: lqiKval(p[2]), rad: `LQI ${p[2]}`, kort: String(p[2]) }));
    return { typ: "zigbee", kalla: "zigbee2mqtt", last: K.t, noder, lankar, klienter: [], fakta: {} };
  },
  // accesspunkter lagda för hand: bara plats och namn, inga länkar. Gör lagret användbart med vilken router som helst.
  manuell(pos) {
    return ((pos && pos._manuell) || []).map((m) => ({ id: m.id, roll: "nod", namn: m.namn, modell: null, fw: null, online: null, ent: null, foralder: null, lank: null, manuell: true, trafik: null }));
  },
};

// routeradaptrar i den ordning de prövas: [kalla, namn för panelen, (hass, med) -> nat | null]. Nya adaptrar: fn/natadapter-*.js.
const ROUTRAR = [["tplink_deco", "TP-Link Deco", (h, med) => ADAPTRAR.tplink_deco(h, med)], ...[UNIFI, OMADA, FRITZ, OPENWRT].map((A) => [A.id, A.namn, (h, med) => A.bygg(h, med)])];

// ---------- råd: regler som data. Varje regel ger 0..n råd { text, atgard, bygger, nod, vikt }. Kan något inte avgöras visas inget. ----------
const RAD = [
  { id: "offline", vikt: 100, f: (N) => N.noder.filter((n) => n.online === false).map((n) => ({ nod: n.id, text: `${n.namn} svarar inte`, atgard: "Kontrollera ström och att den står inom räckhåll. Klienterna hamnar på andra noder så länge.", bygger: "nodens status" })) },
  { id: "ingenNytta", vikt: 90, klienter: true, f: (N, x) => N.noder.filter((n) => n.online && n.lank && !n.lank.tradad && n.lank.kval != null && klass(n.lank.kval)[1] !== "bra" && x.antal(n.id) === 0)
      .map((n) => ({ nod: n.id, text: `${n.namn} gör ingen nytta`, atgard: `Ingen enhet ansluter till den och länken är ${klass(n.lank.kval)[2].toLowerCase()}. Dra en nätverkskabel dit, flytta den närmare ${x.namn(n.foralder)} eller ta bort den.`, bygger: `${n.lank.rad}, 0 klienter` })) },
  { id: "bara24", vikt: 70, f: (N, x) => N.noder.filter((n) => n.online && n.lank && n.lank.bara24)
      .map((n) => ({ nod: n.id, vikt: 70 + Math.min(20, x.antal(n.id)), text: `${n.namn} har bara 2,4 GHz-länk till ${x.namn(n.foralder)}`, atgard: "Lyft den från metall och element (hylla 1–1,5 m) i fri sikt mot föräldern, eller dra kabel – då blir länken snabb för alla dess klienter.", bygger: `${n.lank.rad}, ${x.antal(n.id)} klienter` })) },
  { id: "kabel", vikt: 50, klienter: true, f: (N, x) => {
      const ej = N.noder.filter((n) => n.roll !== "huvud" && n.lank);
      if (ej.length <= 3 || ej.some((n) => n.lank.tradad)) return [];
      const topp = ej.slice().sort((a, b) => x.antal(b.id) - x.antal(a.id)).slice(0, 2);
      return [{ text: `Alla ${ej.length} noder går trådlöst`, atgard: `Kabel till de mest belastade (${topp.map((n) => `${n.namn}, ${x.antal(n.id)} klienter`).join(" och ")}) avlastar nätet och ger full fart.`, bygger: "länktypen för varje nod" }];
    } },
  { id: "narmare", vikt: 40, f: (N, x) => {
      const ut = [];
      for (const k of x.placerade()) {
        const egen = x.plats(k.nod); if (!egen) continue;
        const d0 = egen.distanceTo(k.p);
        let bast = null;
        for (const n of N.noder) { const p = n.id !== k.nod && n.online && x.plats(n.id); if (p && p.distanceTo(k.p) < d0 - 3 && (!bast || p.distanceTo(k.p) < bast.d)) bast = { n, d: p.distanceTo(k.p) }; }
        if (bast) ut.push({ nod: k.nod, text: `${k.namn} går via ${x.namn(k.nod)} fast ${bast.n.namn} står närmare`, atgard: `Kontrollera vad som skymmer mellan ${k.namn} och ${bast.n.namn} (väggar, metall, insynsskydd).`, bygger: `platserna i 3D: ${Math.round(d0)} m till ${x.namn(k.nod)}, ${Math.round(bast.d)} m till ${bast.n.namn}` });
      }
      return ut;
    } },
  { id: "namn", vikt: 20, klienter: true, f: (N) => {
      const noder = N.noder.filter((n) => n.rattNamn || /^(deco|bedroom|garage|garden|living room)$/i.test(n.namn)), kl = N.klienter.filter((k) => GENERISK.test(k.namn));
      if (!noder.length && kl.length < 3) return [];
      const delar = [noder.length ? `${noder.length} noder (${noder.map((n) => n.namn).join(", ")})` : "", kl.length ? `${kl.length} klienter (t.ex. ${[...new Set(kl.map((k) => k.namn))].slice(0, 3).join(", ")})` : ""].filter(Boolean);
      return [{ text: `${delar.join(" och ")} har namn som inte säger var de är`, atgard: "Byt namn i routerns app (t.ex. efter rummet). Då blir kartan och listorna begripliga.", bygger: "namnen i routern" }];
    } },
];

export default {
  start(ctx) {
    this.k = ctx.kort; this.rot = ctx.rot; this.pa = false; this.flytt = false; this.vald = null; this.oversikt = false;
    this.nat = null; this.tack = false; this.band = 1; this.prov = null; this.tackNr = 0; this.tackCache = new Map(); this.tackRes = null; this.tackGrp = null; this.pos = {}; this.posFel = false; this.grupp = null; this.lankar = null; this.mesh = new Map(); this.punkt = new Map();
    if (!this.admin()) return;
    this.k._natLager = this;
    if (!this.k._zbNat) this.k._zbNat = zigbeeNat(this.k, this.rot);   // nätet visar Zigbee även utan lagret Zigbee-enheter
    const knapp = this.rot.querySelector(".natk"), val = this.rot.querySelector(".natval");
    this.el = { knapp, val, wifi: val.querySelector('[data-nat="wifi"]'), zb: val.querySelector('[data-nat="zigbee"]'), flytt: val.querySelector('[data-nat="flytt"]'), tack: val.querySelector('[data-nat="tack"]') };
    knapp.hidden = false;
    this.oppna = () => this.meny(knapp.getAttribute("aria-expanded") !== "true");
    this.valKlick = (e) => {
      const b = e.target.closest("button[data-nat]"); if (!b) return;
      if (b.dataset.nat === "wifi") { if (!this.pa) sparaVal("wifi"); this.vaxla(!this.pa); }
      else if (b.dataset.nat === "flytt") this.flyttLage(!this.flytt);
      else if (b.dataset.nat === "tack") this.tackVaxla(!this.tack);
      else if (b.dataset.nat === "zigbee" && this.k._zbNat) { if (!this.k._zbNat.pa) sparaVal("zigbee"); this.k._zbNat.vaxla(!this.k._zbNat.pa).then(() => this.synka()); }
    };
    knapp.addEventListener("click", this.oppna); val.addEventListener("click", this.valKlick);
  },
  stopp() {
    if (!this.el) return;
    this.vaxla(false);
    if (this.k._zbNat && this.k._zbNat.pa) this.k._zbNat.vaxla(false);
    if (!this.k._fn || !this.k._fn.aktiv("zigbee")) this.k._zbNat = null;
    this.el.knapp.removeEventListener("click", this.oppna); this.el.val.removeEventListener("click", this.valKlick);
    this.meny(false); this.el.knapp.hidden = true;
    if (this.k._natLager === this) this.k._natLager = null;
  },
  admin() { return this.k.arAdmin(); },
  // lagret slogs på i Lager: visa senast valda nätet direkt (standard Zigbee-meshen ur den sparade kartan, ingen skanning)
  async visaDirekt() {
    if (!this.el) return;
    if (senastVal() === "wifi") await this.vaxla(true);
    else if (this.k._zbNat) await this.k._zbNat.vaxla(true, false, { utanHamtning: true });
    this.synka();
  },

  // MENY-5: valen ligger i sidopanelen (arket på telefon) som Lager och Inställningar, inte som utfällning i bilden
  meny(oppen) {
    if (!oppen) { const P = this.k._natpanel; if (P && P.visar()) this.k._ark.stang(); return; }
    laddaPanel(this.k).then((P) => P.oppna());
  },
  synka() {   // knapparnas lägen (Zigbee kan ha slagits på/av via sin egen knapp)
    const e = this.el; if (!e) return;
    e.wifi.setAttribute("aria-pressed", String(this.pa));
    e.zb.hidden = !this.k._zbNat || !this.admin(); e.zb.setAttribute("aria-pressed", String(!!(this.k._zbNat && this.k._zbNat.pa)));
    e.tack.hidden = !this.pa; e.tack.setAttribute("aria-pressed", String(this.tack));
    e.flytt.hidden = !this.pa; e.flytt.setAttribute("aria-pressed", String(this.flytt)); e.flytt.textContent = this.flytt ? "Klar med noderna" : "Flytta noder";
  },

  async vaxla(pa) {
    if (pa && this.k._lage) this.k._lage.oppnar("nat-wifi");   // U6a: ett verktyg i taget
    this.pa = !!pa && this.admin();
    if (!this.pa) {
      this.flytt = false; this.tack = false; this.prov = null; this.tackTaBort(); this.rensa();
      if ((this.vald || this.oversikt || this.klient) && this.k._panel && !this.k._panel.hidden) this.k._stangPanel(false);
      this.vald = null; this.oversikt = false; this.klient = null; this.synka(); this.k._ritaNu(); return;
    }
    this.synka();
    if (this.k._visning !== 1 && this.k._sattVisning) this.k._sattVisning(1, !this.k._utanRorelse());   // noderna står inne: lyft taket
    await laddaPanel(this.k);
    this.posFel = false;
    try { this.pos = (await this.k._lasa(POS)) || {}; } catch (e) { this.pos = {}; this.posFel = true; }
    if (!this.pa) return;
    this.bygg(); this.rita(); this.visaOversikt(true);
    const tm = this.tidModul(); if (tm && tm.hamta && tm.fran != null) tm.hamta();   // Tidsresan är på: hämta om med nätets historik (och dess spår)
  },
  tidModul() { return this.k._fn && this.k._fn.aktiva.get("tid"); },
  flyttLage(pa) {
    this.flytt = !!pa && this.pa; this.synka();
    if (this.vald) this.visa(this.vald);
    else if (this.flytt) { this.k._meddelande("Tryck på en nod och dra den, eller använd pilarna i panelen."); setTimeout(() => this.k._meddelande(""), 3500); }
  },

  // HA har ändrats: läs om (högst var 5:e sekund) och rita bara om något som syns har ändrats
  uppdatera() {
    if (!this.pa) return;
    const h = this.k._hass, tt = h && h.tidsresa != null ? h.tidsresa : null, nu = Date.now();
    const tidByte = tt !== this.senTid;   // in i/ut ur Tidsresan eller ny tid: direkt (dragning högst ~3 ggr/s), annars högst var 5:e sekund
    const vanta = (tidByte ? (tt != null && this.senTid != null ? 300 : 0) : 5000) - (nu - (this.senast || 0));
    if (vanta > 0) {   // ett tidsbyte som kom för tätt tappas inte: det körs när vänttiden gått (sista läget vinner)
      if (tidByte && !this.uppdTm) this.uppdTm = setTimeout(() => { this.uppdTm = 0; this.uppdatera(); }, vanta);
      return;
    }
    clearTimeout(this.uppdTm); this.uppdTm = 0;
    this.senast = nu; this.senTid = tt;
    const fore = this.signatur(); this.bygg();
    const panel = () => { if (this.vald) this.visa(this.vald, true); else if (this.klient) this.visaKlient(this.klient, true); else if (this.oversikt) this.visaOversikt(); };
    if (this.signatur() !== fore) { this.rita(); panel(); }
    else if (tidByte && (this.vald || this.klient || this.oversikt) && this.k._panel && !this.k._panel.hidden) panel();   // panelens "Visar …"-rad följer tiden
  },
  signatur() { const N = this.nat; return N ? JSON.stringify([N.noder.map((n) => [n.id, n.online, n.foralder, n.lank && n.lank.rad]), N.klienter.map((k) => k.mac + k.nod)]) : ""; },

  bygg() {
    const h = this.k._hass;
    let N = null;
    // Tidsresan: noderna och de placerade enheterna har historik (fn/tid.js hämtar dem via tidEntiteter); övriga klienter och trafiken
    // sparas inte på ett rimligt sätt (5 MB/dygn) och visas därför inte – hellre tomt än nuvarande läge märkt som då.
    const tm = h && h.tidsresa != null ? this.tidModul() : null, med = tm ? new Set(tm.attr ? tm.attr.keys() : []) : null;
    // routeradaptrarna i tur och ordning (rikast topologi först); den första källa som finns i HA vinner. Okänd form -> nästa,
    // och panelen säger vilken källa som inte kändes igen.
    this.formFel = null;
    for (const [kalla, namn, f] of ROUTRAR) {
      try { N = f(h, med); } catch (e) { console.warn("sg-hus-3d: nätlagret – okänd form från " + kalla, e); this.formFel = this.formFel || namn; N = null; }
      if (N) { N.kallaNamn = N.kallaNamn || namn; break; }
    }
    if (!N) N = { typ: "wifi", kalla: "manuell", last: 0, noder: [], klienter: [], fakta: {} };
    if (tm) { N.tid = h.tidsresa; N.tidUtan = !N.noder.some((n) => med.has(n.ent)); for (const n of N.noder) n.trafik = null; }
    N.noder = N.noder.concat(ADAPTRAR.manuell(this.pos));
    this.nat = N;
    this.harHass = !!(h && h.states);
  },

  // ---------- platser ----------
  start3d(n, i) {   // [x, y, z]: sparad > husets startplats > rummet enheten hör till > rad framför huset
    const p = this.pos[n.id] || (this.k._data.nat && this.k._data.nat.start && this.k._data.nat.start[n.id]);
    if (p) return { p: new THREE.Vector3(p[0], p[1], p[2]), typ: this.pos[n.id] ? "sparad" : "start" };
    const e = n.ent && this.k._entPunkt && this.k._entPunkt(n.ent);
    if (e) return { p: new THREE.Vector3(e.x, 1, e.z), typ: "rum" };
    const g0 = (this.k._data.mark && this.k._data.mark.niva) || 0;
    return { p: new THREE.Vector3(1 + i * 0.8, g0 + 0.6, 11.6), typ: "ej" };
  },
  plats(id) { const m = this.mesh.get(id); return m && m.userData.typ !== "ej" ? m.position : null; },
  hojd(id) { const m = this.mesh.get(id); return m ? m.position.y : 0; },

  // ---------- 3D ----------
  rensa() { if (this.grupp) { frigor(this.grupp); this.grupp = null; } this.lankar = null; this.mesh = new Map(); this.punkt = new Map(); },
  rita() {
    this.rensa();
    if (!this.pa || !this.nat || !this.k._scen) return;
    const g = new THREE.Group(); g.name = "natet";
    this.nat.noder.forEach((n, i) => {
      const { p, typ } = this.start3d(n, i), del = new THREE.Group(); del.position.copy(p);
      const ikon = sprite(this.ikon(n));
      ikon.renderOrder = 24; ikon.userData.px = n.roll === "huvud" ? 46 : 36; del.add(ikon);
      const rad2 = n.online === false ? "Offline" : n.roll === "huvud" ? "Huvud" : null;
      const skylt = textSkylt(rad2 ? [n.namn, rad2] : [n.namn], { bredd: 512, hojd: rad2 ? 150 : 92, ram: n.online === false ? "#ffb020" : "#ffffff" });
      skyltPa(skylt, del);
      del.userData = { nod: n.id, typ, ikon, radie: 22 };
      g.add(del); this.mesh.set(n.id, del);
    });
    if (this.prov) g.add(this.provMesh());
    this.grupp = g; this.k._scen.add(g); this.k._vridTillampa();
    this.ritaLankar(); this.k._ritaNu();
    if (this.tack) this.tackRakna();
  },
  // länkar till föräldern och klientlinjer (ritas om när en nod dras)
  ritaLankar() {
    if (this.lankar) { this.grupp.remove(this.lankar); frigor(this.lankar); }
    const g = new THREE.Group(); g.name = "natet_lankar";
    const M = lankMat();
    for (const n of this.nat.noder) {
      const A = this.mesh.get(n.id), B = n.foralder && this.mesh.get(n.foralder);
      if (!A || !B || !n.lank || n.online === false) continue;   // offline: ingen aktuell länk att visa
      const a = A.position, b = B.position; if (a.distanceTo(b) < 0.05) continue;
      const k = n.lank.tradad ? KABEL : n.lank.kval == null ? KLASS[1] : klass(n.lank.kval);
      ritaLank(g, M, a, b, k);
      // NET-6: text bara på svaga länkar och den valda nodens länkar (klassen syns annars i färg, bredd och streckning)
      if (k[1] !== "svag" && n.id !== this.vald && n.foralder !== this.vald) continue;
      const t = textSkylt([n.lank.kort], { bredd: 512, hojd: 84, ram: k[3] });   // texten bär klassen, inte bara färgen
      t.position.copy(bagPunkt(a, b, 0.5)); t.renderOrder = 23; t.userData.px = 150; t.userData.form = t.scale.y / t.scale.x; g.add(t);
    }
    // klienter som är placerade HA-enheter: tunn neutral linje till sin nod
    const pts = [];
    for (const k of this.placerade()) { const A = this.mesh.get(k.nod); if (A) pts.push(A.position.clone(), k.p.clone()); }
    if (pts.length) {
      const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: "#ffffff", dashSize: 0.12, gapSize: 0.08, transparent: true, opacity: 0.8, depthTest: false, toneMapped: false }));
      l.computeLineDistances(); l.renderOrder = 22; g.add(l);
      const prick = this.prick();
      for (let i = 1; i < pts.length; i += 2) { const s = new THREE.Sprite(prick); s.position.copy(pts[i]); s.renderOrder = 22.6; s.userData.px = 12; s.userData.delad = true; g.add(s); }
    }
    const noder = [], pulser = [];
    for (const n of this.nat.noder) {
      const A = this.mesh.get(n.id), B = n.foralder && this.mesh.get(n.foralder); if (!A) continue;
      noder.push({ p: A.position, stor: n.roll === "huvud" });
      if (B && n.lank && n.online !== false) pulser.push((t) => bagPunkt(A.position, B.position, t));
    }
    natScen(this.k, g, noder, pulser);
    this.ritaKlienter(g);
    this.lankar = g; this.grupp.add(g); this.markerat = this.markNyckel();
  },
  // NET-7: anslutna klienter utan plats i 3D ritas som prickar i ringar runt sin nod (fasta bildpunkter, flera ringar vid behov).
  // Vald klient: stor gul prick med mörk ring och namnet ovanför. Nodens namnskylt flyttas ned under ringen.
  ritaKlienter(g) {
    const placerade = new Map(this.placerade().map((p) => [p.mac, p])), per = new Map();
    for (const k of this.nat.klienter) if (!placerade.has(k.mac)) (per.get(k.nod) || per.set(k.nod, []).get(k.nod)).push(k);
    const namn = (p, txt, upp) => {
      const t = textSkylt([txt], { bredd: 512, hojd: 84, ram: KLASS[1][3] });
      t.position.copy(p); t.renderOrder = 25; t.userData.px = 170; t.userData.form = t.scale.y / t.scale.x;
      t.center.set(0.5, 0.5 - upp / (170 * t.userData.form)); g.add(t);
    };
    for (const n of this.nat.noder) {
      const del = this.mesh.get(n.id); if (!del) continue;
      del.userData.prickar = null;
      const lista = (per.get(n.id) || []).slice().sort((a, b) => a.namn.localeCompare(b.namn, "sv"));
      const skylt = del.children.find((o) => o.userData.px === 150);
      if (skylt) skylt.center.y = 1.15;
      if (!lista.length) continue;
      const lagen = [];
      for (let r = (n.roll === "huvud" ? 23 : 18) + 9, i = 0; i < lista.length; r += 10) {
        const antal = Math.min(lista.length - i, Math.floor((2 * Math.PI * r) / 10));
        for (let j = 0; j < antal; j++, i++) { const v = -Math.PI / 2 + (j / antal) * 2 * Math.PI; lagen.push({ x: r * Math.cos(v), y: r * Math.sin(v), r, mac: lista[i].mac, namn: lista[i].namn }); }
      }
      const ut = lagen[lagen.length - 1].r + 9, c = duk(ut * 4), x = c.getContext("2d");
      x.scale(2, 2); x.translate(ut, ut);
      for (const d of lagen) {
        const vald = d.mac === this.klient;
        x.beginPath(); x.arc(d.x, d.y, vald ? 6 : 3.5, 0, Math.PI * 2);
        x.fillStyle = vald ? KLASS[1][3] : PRICK; x.fill(); x.lineWidth = vald ? 3 : 1.5; x.strokeStyle = PRICKKANT; x.stroke();
        if (vald) { x.beginPath(); x.arc(d.x, d.y, 8.5, 0, Math.PI * 2); x.lineWidth = 2; x.strokeStyle = PRICK; x.stroke(); }
      }
      const sp = sprite(tecken(c)); sp.position.copy(del.position); sp.renderOrder = 23.5; sp.userData.px = ut * 2; sp.name = "klienter_" + n.id; g.add(sp);
      del.userData.prickar = { sp, lagen, ut };
      if (skylt) skylt.center.y = 1 + (ut + 2) / (skylt.userData.px * skylt.userData.form);
      const v = lagen.find((d) => d.mac === this.klient);
      if (v) namn(del.position, v.namn, ut + 16);
    }
    const p = this.klient && placerade.get(this.klient);
    if (p) namn(p.p, p.namn, 20);
  },
  markNyckel() { return `${this.vald}|${this.klient}`; },
  // valet har ändrats: länktexter och prickar ritas om
  markera() { if (this.pa && this.grupp && this.markerat !== this.markNyckel()) this.ritaLankar(); },
  // prick under pekaren (mus eller finger): namnet visas och klientens panel öppnas
  prickVid(x, y, r, v) {
    const f = this.k._ram_el && this.k._ram_el.clientWidth < 600 ? 0.8 : 1;
    let bast = null, avst = 9;
    for (const del of this.mesh.values()) {
      const P = del.userData.prickar; if (!P) continue;
      v.copy(del.position).project(this.k._cam); if (v.z > 1) continue;
      const cx = ((v.x + 1) / 2) * r.width, cy = ((1 - v.y) / 2) * r.height;
      for (const d of P.lagen) { const a = Math.hypot(cx + d.x * f - x, cy + d.y * f - y); if (a < avst) { avst = a; bast = d.mac; } }
    }
    return bast && "klient:" + bast;
  },
  // klienter med plats i 3D: klientens MAC -> HA-enhetens connections -> enhetens entiteter -> kortets _entPunkt
  placerade() {
    const h = this.k._hass; if (!h || !h.devices || !this.nat) return [];
    if (this._pl && this._pl.sig === this.signatur() && this._pl.ver === this.k._entMesh) return this._pl.ut;
    const plats = this.platsForMac(h), ut = [];
    for (const k of this.nat.klienter) { const x = plats(k.mac); if (x) ut.push(Object.assign(x, k)); }
    this._pl = { sig: this.signatur(), ver: this.k._entMesh, ut };
    return ut;
  },
  // mac -> { p, enhet } för klienter som är en HA-enhet med en placerad entitet i 3D (annars null)
  platsForMac(h) {
    const perMac = {}, ent = {};
    for (const d of Object.values(h.devices || {})) for (const c of d.connections || []) if (c[0] === "mac") perMac[macN(c[1])] = d;
    for (const e of Object.values(h.entities || {})) if (e.device_id) (ent[e.device_id] ||= []).push(e.entity_id);
    return (mac) => {
      const d = perMac[mac]; if (!d) return null;
      for (const e of (ent[d.id] || []).filter((x) => !x.startsWith("device_tracker."))) { const p = this.k._entPunkt(e); if (p) return { p, enhet: d.name_by_user || d.name }; }
      return null;
    };
  },

  // ---------- Tidsresan (fn/tid.js) ----------
  // vilka entiteter Tidsresan ska hämta med attribut: Deco-noderna (få poster) + klienter som är placerade enheter (oavsett om de är
  // hemma nu). Alla klienter skulle bli ~5 MB per dygn (trafiken ändras var 30:e s). Bara när lagret är på (admin).
  tidEntiteter(live) {
    if (!this.pa || !live || !live.states) return null;
    const plats = live.devices ? this.platsForMac(live) : () => null, noder = [], klienter = [];
    for (const s of Object.values(live.states)) {
      if (!s.entity_id.startsWith("device_tracker.")) continue;
      const a = s.attributes;
      if (a.device_type === "deco") noder.push(s.entity_id);
      else if (a.device_type === "client" && plats(macN(a.mac))) klienter.push(s.entity_id);
    }
    return noder.length ? { noder, klienter } : null;
  },
  // händelser för spåret Wi-Fi: nod slutar/börjar svara, länkens klass, ny förälder, placerad enhet byter nod. Bara ändringar som
  // höll i minst 5 min (Deco-nivåerna fladdrar). tm = tid-modulen (attr: id -> [{ t, s, a }]), live = riktiga HA.
  tidHandelser(tm, live, fran, slut) {
    if (!tm || !tm.attr || !live || !live.states) return [];
    const S = live.states, ids = [...tm.attr.keys()].filter((id) => S[id] && S[id].attributes);
    const noder = ids.filter((id) => S[id].attributes.device_type === "deco"), kl = ids.filter((id) => S[id].attributes.device_type === "client");
    if (!noder.length) return [];
    const STABIL = 5 * 60e3, ut = [];
    const sokT = (arr, t) => { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
    const bild = (t) => { const st = {}; for (const id of noder) { const a = tm.attr.get(id), i = Math.max(0, sokT(a, t)); st[id] = Object.assign({}, S[id], { state: a[i].s, attributes: a[i].a || S[id].attributes }); } return ADAPTRAR.tplink_deco({ states: st }); };
    const tider = [...new Set(noder.flatMap((id) => tm.attr.get(id).map((p) => p.t)))].filter((t) => t > fran && t <= slut).sort((a, b) => a - b);
    // värdet per nyckel över tiden -> bara byten som stod sig STABIL (eller till slutet)
    const serier = new Map(), lagg = (nyckel, t, v, text) => { let s = serier.get(nyckel); if (!s) serier.set(nyckel, (s = [])); if (!s.length || s[s.length - 1].v !== v) s.push({ t, v, text }); };
    const forsta = bild(fran), namnAv = (N, id) => { const n = N && N.noder.find((q) => q.id === id); return n ? n.namn : "huvudenheten"; };
    const notera = (N, t) => {
      for (const n of N.noder) {
        lagg(n.id + "|on", t, String(n.online), n.online ? `${n.namn} svarar igen` : `${n.namn} slutade svara`);
        if (n.lank && !n.lank.tradad && n.lank.kval != null) { const c = klass(n.lank.kval); lagg(n.id + "|kl", t, c[1], `${n.namn}: länken ${c[2].toLowerCase()} (${n.lank.kort})`); }
        if (n.roll !== "huvud") lagg(n.id + "|f", t, String(n.foralder), n.lank && n.lank.tradad ? `${n.namn} går nu via kabel` : `${n.namn} går nu via ${namnAv(N, n.foralder)}`);
      }
    };
    if (forsta) notera(forsta, fran);
    for (const t of tider) { const N = bild(t); if (N) notera(N, t); }
    const nodNamn = Object.fromEntries(((forsta && forsta.noder) || []).map((n) => [n.id, n.namn]));
    for (const id of kl) {
      const namn = ren(S[id].attributes.ui_device_name || S[id].attributes.host_name || S[id].attributes.friendly_name) || "En enhet";
      for (const p of tm.attr.get(id)) {
        if (p.t > slut) break;
        const a = p.a || {}, nod = p.s === "home" ? macN(a.deco_mac) : "borta";
        lagg(id + "|nod", Math.max(p.t, fran), nod, nod === "borta" ? `${namn} lämnade Wi-Fi` : `${namn} går via ${nodNamn[nod] || "en annan nod"}`);
      }
    }
    for (const s of serier.values()) {
      let stabil = s[0].v;   // index 0 = läget vid fönstrets början (ingen ändring); en kort avstickare som går tillbaka syns inte alls
      for (let i = 1; i < s.length; i++) {
        const e = s[i], nasta = s[i + 1];
        if ((nasta ? nasta.t : slut) - e.t < STABIL || e.v === stabil) continue;
        stabil = e.v; ut.push({ t: e.t, spar: "nat", text: e.text });
      }
    }
    return ut;
  },

  // router-ikon på mörk platta; huvudenheten med gul ring; offline grå och överkryssad (form + text, inte bara färg)
  ikon(n) {
    const c = duk();
    const x = c.getContext("2d"), off = n.online === false, ljus = off ? "#9aa0ab" : "#ffffff";
    x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.fillStyle = off ? "rgba(60,63,72,0.92)" : "rgba(20,26,46,0.9)"; x.fill();
    x.lineWidth = n.roll === "huvud" ? 9 : 5; x.strokeStyle = n.roll === "huvud" ? "#ffd27a" : ljus; x.stroke();
    x.fillStyle = ljus; x.strokeStyle = ljus; x.lineCap = "round";
    if (n.manuell) { x.fillRect(36, 74, 56, 18); }
    else { x.beginPath(); x.roundRect ? x.roundRect(34, 72, 60, 22, 6) : x.rect(34, 72, 60, 22); x.fill(); }
    x.lineWidth = 7;
    for (const r of [14, 26, 38]) { x.beginPath(); x.arc(64, 70, r, Math.PI * 1.22, Math.PI * 1.78); x.stroke(); }
    if (off) { x.strokeStyle = "#1b1b1b"; x.lineWidth = 16; x.beginPath(); x.moveTo(30, 30); x.lineTo(98, 98); x.moveTo(98, 30); x.lineTo(30, 98); x.stroke(); x.strokeStyle = "#ffb020"; x.lineWidth = 9; x.stroke(); }
    const t = tecken(c); return t;
  },
  prick() {
    const c = duk(32); const x = c.getContext("2d");
    x.beginPath(); x.arc(16, 16, 12, 0, Math.PI * 2); x.fillStyle = PRICK; x.fill(); x.lineWidth = 4; x.strokeStyle = PRICKKANT; x.stroke();
    const t = tecken(c);
    return new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  },

  // före varje bild: allt i fasta bildpunkter så att det går att läsa och träffa på alla avstånd (träffyta ≥ 44 × 44)
  skala() {
    if (!this.grupp) return;
    const f = skalaGrupp(this.grupp, this.k);
    for (const del of this.mesh.values()) del.userData.radie = Math.max(22, (del.userData.ikon.userData.px * f) / 2 + 4);
  },
  plocka(e, bara) {
    if (!this.pa || !this.mesh.size || !this.k._cam) return null;
    const r = this.k._canvas.getBoundingClientRect(), v = new THREE.Vector3(), x = e.clientX - r.left, y = e.clientY - r.top;
    let bast = null, avst = Infinity;
    if (!bara && !this.flytt && !this.prov) { const pr = this.prickVid(x, y, r, v); if (pr) return pr; }
    for (const [id, del] of this.mesh) {
      if (bara && id !== bara) continue;
      v.copy(del.position).project(this.k._cam); if (v.z > 1) continue;
      const a = Math.hypot(((v.x + 1) / 2) * r.width - x, ((1 - v.y) / 2) * r.height - y);
      if (a <= del.userData.radie && a < avst) { avst = a; bast = id; }
    }
    return bast;
  },

  // ---------- flytta ----------
  dra(id, p) { const m = this.mesh.get(id); if (!m) return; m.position.x = p.x; m.position.z = p.z; m.userData.typ = "sparad"; this.ritaLankar(); },
  steg(riktning) {
    const id = this.vald, m = this.mesh.get(id); if (m && this.k._flerIds()) return this.k._flerSteg(riktning); if (!m || this.k._lasStopp("nat", id)) return;
    if (this.k._angraSteg) this.k._angraSteg("nat", id);   // Ångra flytt (GENOMGANG #13)
    m.position.addScaledVector(this.k._finRikt(riktning), this.k._finSteg()); this.k._finVisa("nat", id); m.userData.typ = "sparad"; this.ritaLankar(); this.k._ritaNu();
    this.k._sparSen("nat", id, () => this.spara(id));
  },
  async glom(id) {   // Ångra av första placeringen: platsen blir ungefärlig igen (fn/redigera.js)
    try { this.pos = await this.k._andra(POS, (pos) => { delete pos[id]; }); if (this.tack) this.tackRakna(); return true; } catch (e) { return false; }
  },
  provRensa() { const k = this.k, prov = (a) => a.typ === "nat" && a.id === "prov"; if ([...(k._angraLista || []), ...(k._gorOmLista || [])].some(prov)) k._angraRensa((a) => !prov(a)); },   // provets steg hör bara till det provet
  async spara(id) {
    const m = this.mesh.get(id); if (!m) return;
    if (id === "prov") { this.prov.p.copy(m.position); return this.tackRakna(); }
    const r = (v) => Math.round(v * 100) / 100;
    let txt;
    try {
      const p = [r(m.position.x), r(m.position.y), r(m.position.z)];
      this.pos = await this.k._andra(POS, (pos) => { pos[id] = p; }); this.posFel = false; txt = "Sparat.";
      if (this.tack) this.tackRakna();
    } catch (e) { txt = "Kunde inte spara platsen. Försök igen."; }
    this.status(txt);
    return txt === "Sparat.";
  },
  status(txt) {
    const p = this.vald && this.k._panel.querySelector(".natstatus, .sam");
    this.senStatus = txt;
    if (p) p.textContent = txt; else { this.k._meddelande(txt); setTimeout(() => this.k._meddelande(""), 2500); }
  },
  async nyNod() {
    const t = this.k._controls.target, id = "manuell:" + Date.now().toString(36);
    try {
      const p = [Math.round(t.x * 100) / 100, 1, Math.round(t.z * 100) / 100];
      this.pos = await this.k._andra(POS, (pos) => { const lista = pos._manuell || []; lista.push({ id, namn: "Accesspunkt " + (lista.length + 1) }); pos._manuell = lista; pos[id] = p; });
    } catch (e) { return this.status("Kunde inte lägga till – källan svarar inte."); }
    this.bygg(); this.rita(); this.flytt = true; this.synka(); this.visa(id);
  },
  async taBort(id) {
    if (this.k._lasStopp("nat", id)) return;
    const k = this.k, post = ((this.pos || {})._manuell || []).find((m) => m.id === id), plats = (this.pos || {})[id];
    const satt = async (bort) => {   // svarar om det gick; bort = false lägger tillbaka (Ångra)
      const N = k._natLager; if (!N) return false;
      try { N.pos = await k._andra(POS, (pos) => { pos._manuell = (pos._manuell || []).filter((m) => m.id !== id); delete pos[id]; if (!bort && post) { pos._manuell.push(post); if (plats) pos[id] = plats; } }); } catch (e) { return false; }
      N.bygg(); N.rita(); k._redSag(`${post ? post.namn : "Accesspunkten"} är ${bort ? "borttagen" : "tillbaka"}.`); return true;
    };
    if (!(await satt(true))) return this.status("Kunde inte ta bort – källan svarar inte.");
    if (post) k._angraNotera("nat", id, vaxelvis(`Tog bort ${post.namn}`, () => satt(false), () => satt(true)));
    this.visaOversikt(true);
  },

  // ---------- paneler ----------
  hjalp() {
    const N = this.nat, per = {};
    for (const k of N.klienter) (per[k.nod] ||= []).push(k);
    return { antal: (id) => (per[id] || []).length, klienter: (id) => per[id] || [], namn: (id) => { const n = N.noder.find((q) => q.id === id); return n ? n.namn : "huvudenheten"; },
      plats: (id) => this.plats(id), placerade: () => this.placerade() };
  },
  rad() {
    const x = this.hjalp(), ut = [];
    // Tidsresan: klientlistan är inte komplett – regler som räknar klienter gissar inte
    for (const r of RAD) { if (r.klienter && this.nat.tid != null) continue; try { for (const a of r.f(this.nat, x)) ut.push(Object.assign({ vikt: r.vikt, regel: r.id }, a)); } catch (e) { console.warn("sg-hus-3d: nätråd", r.id, e); } }
    return ut.sort((a, b) => b.vikt - a.vikt);
  },
  last() { const t = this.nat && this.nat.last; return t ? kl(new Date(t)) : null; },
  kallaRad() {
    const N = this.nat, t = this.last();
    if (!this.harHass) return `<p class="varn" role="alert">Home Assistant svarar inte. Platserna visas, men inga data om nätet.</p>`;
    if (N.kalla === "manuell") return `<p class="sam">Ingen routerintegration hittades i Home Assistant (stöds nu: ${ROUTRAR.map((r) => r[1]).join(", ")}). Lägg till accesspunkter för hand för att se var de står.${this.formFel ? ` <strong>Okänd form:</strong> integrationen ${esc(this.formFel)} gav data i en form som inte känns igen.` : ""}</p>`;
    if (N.tid != null) {
      const nar = new Date(N.tid).toLocaleString("sv-SE", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      if (N.tidUtan) return `<p class="sam" aria-live="polite"><strong>Tidsresa ${esc(nar)}:</strong> hämtar nätets historik … Noderna visas som nu så länge.</p>`;
      return `<p class="sam"><strong>Tidsresa – visar nätet ${esc(nar)}</strong> · ${N.noder.filter((n) => !n.manuell).length} noder · ${N.klienter.length} placerade enheter anslutna. Övriga klienter, trafiken och gäst-/IoT-nätet sparas inte i historiken och visas bara för nu.</p>`;
    }
    const gammal = N.last && Date.now() - N.last > GAMMAL;
    return `<p class="sam">Läst ${esc(t || "–")} från ${esc(N.kallaNamn || N.kalla)}${gammal ? " – <strong>kan vara inaktuellt</strong>" : ""} · ${N.noder.filter((n) => !n.manuell).length} noder · ${N.klienter.length} klienter anslutna.${this.formFel ? ` (${esc(this.formFel)} gav data i okänd form och hoppades över.)` : ""}${N.utanLank ? ` ${esc(N.kallaNamn)} rapporterar inte länkarna mellan accesspunkterna, så inga länklinjer ritas.` : ""}</p>`;
  },
  forbered(etikett, provKvar) {
    const k = this.k;
    if (this.prov && !provKvar) { this.provRensa(); this.prov = null; this.k._sparGlom(["prov"], ["nat"]); this.rita(); }   // provet hör till provpanelen – golv och siffror ska inte visa olika lägen
    k._vald = null; k._vaxtVald = null; k._zbVald = null; k._lampVald = null; k._entVald = null; k._natPanel = false;
    if (k._golvFarg) k._golvFarg();
    k._panel.setAttribute("aria-label", etikett);
  },
  visaOversikt(fokus) {
    if (!this.pa || !this.nat) return;
    const N = this.nat, x = this.hjalp(), rad = this.rad(), t = this.last();
    const radHtml = (a) => `<li><button type="button" class="ovpost" data-act="nat" data-n="${a.nod ? "nod" : "-"}" data-id="${esc(a.nod || "")}">${esc(a.text)}<span class="kat">${esc(a.atgard)}</span><span class="kat">Bygger på: ${esc(a.bygger)}${t ? ` · läst ${esc(t)}` : ""}</span></button></li>`;
    let h = `${phHtml("Wi-Fi-nätet")}${natValHtml(this.k, "nat", "wifi")}${this.kallaRad()}`;
    if (this.tack) h += this.tackAvsnitt();
    if (this.posFel) h += `<p class="varn" role="alert">Sparade platser kunde inte läsas – startplatserna visas, och flyttar sparas inte förrän källan svarar.</p>`;
    if (rad.length) h += `<h3 class="nh">Att göra</h3><ul class="nlista">${rad.slice(0, 3).map(radHtml).join("")}</ul>${rad.length > 3 ? `<details><summary>Fler råd (${rad.length - 3})</summary><ul class="nlista">${rad.slice(3).map(radHtml).join("")}</ul></details>` : ""}`;
    else if (N.kalla !== "manuell") h += `<p class="sam">${N.tid != null ? "Inga råd för den tiden (råd som räknar klienter visas bara för nu)." : "Inga råd just nu – nätet ser bra ut."}</p>`;
    const f = N.tid != null ? {} : N.fakta || {};   // gäst-/IoT-nätet har ingen historik här – visas bara för nu
    if (f.gast != null || f.iot != null) h += `<p class="sam">${f.gast === false ? "Gästnätet är av" : f.gast ? "Gästnätet är på" : ""}${f.gast != null && f.iot != null ? " och " : ""}${f.iot ? "IoT-nätet är på" : f.iot === false ? "IoT-nätet är av" : ""}${f.gast === false && f.iot ? " – bra för säkerheten." : "."}</p>`;
    if (N.noder.some((n) => n.lank)) h += `${legend(undefined, true)}
      <p class="sam">Texten på svaga länkar och på den valda nodens länkar säger hur stark signalen är på varje band, enligt routern. Streckade vita linjer: enheter i huset och vilken nod de går via. Prickarna runt en nod: anslutna enheter utan plats i huset; tryck på en prick eller välj i listan för att se namnet.</p>`;
    const ejL = [...this.mesh.values()].filter((m) => m.userData.typ === "ej"), ej = ejL.length;
    if (N.noder.length) h += `<h3 class="nh">Noder</h3><ul class="nlista">${N.noder.map((n) => `<li><button type="button" class="ovpost" data-act="nat" data-n="nod" data-id="${esc(n.id)}">${esc(n.namn)}${n.roll === "huvud" ? " (huvud)" : ""}<span class="kat">${n.online === false ? "Offline · " : ""}${n.manuell ? "lagd för hand" : n.roll === "huvud" ? "internet" : n.lank ? `via ${esc(x.namn(n.foralder))} · ${esc(n.lank.rad)}` : ""}${n.manuell ? "" : ` · ${x.antal(n.id)} klienter`}</span></button></li>`).join("")}</ul>`;
    if (N.klienter.length) h += `<details><summary>${N.tid != null ? "Placerade enheter" : "Alla klienter"} (${N.klienter.length})</summary>${this.klientLista(N.klienter, new Set(this.placerade().map((p) => p.mac)), true)}</details>`;
    if (ej) h += `<p class="sam">${ej === 1 ? "En nod" : ej + " noder"}: ${this.k._ejText ? this.k._ejText(ejL.map((m) => { const n = N.noder.find((q) => q.id === m.userData.nod); return n && n.ent && this.k._entOmrade ? this.k._entOmrade(n.ent) : null; })) : "inget område i HA och ingen utsatt plats, så de står på rad framför huset"}: välj Flytta noder och dra dem dit de står.</p>`;
    h += `<button type="button" class="alla" data-act="nat" data-n="ny" data-key="natny">Lägg till accesspunkt för hand</button>`;
    this.forbered("Wi-Fi-nätet"); this.vald = null; this.oversikt = true; this.klient = null; this.markera();
    this.k._panel.innerHTML = h; this.k._panel.hidden = false;
    if (fokus) this.k._panel.querySelector(".x").focus({ preventScroll: true });
    this.k._ritaNu();
  },
  visa(id, tyst) {
    if (String(id).startsWith("klient:")) return this.visaKlient(id.slice(7), tyst);
    if (id === "prov") return tyst ? undefined : this.visaProv();   // provpanelen ritas inte om av HA-uppdateringar (fokus på pilarna)
    const N = this.nat, n = N && N.noder.find((q) => q.id === id); if (!n) return;
    const x = this.hjalp(), m = this.mesh.get(id), t = this.last(), kl2 = x.klienter(id), pl = new Set(this.placerade().filter((p) => p.nod === id).map((p) => p.mac));
    const dd = (k, v) => (v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "");
    const k = n.lank && (n.lank.tradad ? KABEL : n.lank.kval == null ? null : klass(n.lank.kval));
    const perBand = {}; for (const c of kl2) perBand[c.band] = (perBand[c.band] || 0) + 1;
    const bandTxt = Object.entries(perBand).map(([b, a]) => `${BAND[b] || "okänt band"} ${a}`).join(" · ");
    const platsTxt = { sparad: "Utsatt", start: "Startplats (ungefärlig)", rum: "Mitt i rummet (ungefärlig)", ej: "Saknar plats – står framför huset" }[m ? m.userData.typ : "ej"];
    const egnaRad = this.rad().filter((a) => a.nod === id);
    this.vald = id;
    let h = `${phHtml(esc(n.namn))}
      ${this.flytt ? this.k._finHtml("nat", id, "Flytta noden", 'data-act="nat" data-n="steg"', "Dra noden till rätt plats, eller använd pilarna och måtten.") : ""}
      <div class="vx"><dl>${dd("Roll", n.roll === "huvud" ? "Huvudenhet (internet)" : n.manuell ? "Accesspunkt (lagd för hand)" : "Nod")}${dd("Status", n.online === false ? "Offline" : n.online ? "Online" : "")}${dd("Modell", n.modell)}${dd("Programvara", n.fw)}
      ${n.lank ? dd("Länk till " + x.namn(n.foralder), n.online === false ? `senast känd: ${n.lank.rad}` : `${n.lank.rad}${k && !n.lank.tradad ? ` (${k[2].toLowerCase()})` : ""}`) : ""}${n.manuell ? "" : dd("Klienter", `${kl2.length}${bandTxt ? ` (${bandTxt})` : ""}`)}
      ${n.trafik ? dd("Trafik nu", `ner ${Math.round(n.trafik.ner)} kB/s · upp ${Math.round(n.trafik.upp)} kB/s`) : ""}${dd("Plats", platsTxt)}</dl></div>
      ${n.online === false ? `<p class="varn">Noden svarar inte.</p>` : ""}`;
    if (egnaRad.length) h += `<h3 class="nh">Råd</h3><ul class="nleg">${egnaRad.map((a) => `<li>${esc(a.text)}. ${esc(a.atgard)} <span class="kat">Bygger på: ${esc(a.bygger)}${t ? ` · läst ${esc(t)}` : ""}</span></li>`).join("")}</ul>`;
    if (kl2.length) h += `<details open><summary>Klienter (${kl2.length})</summary>${this.klientLista(kl2, pl)}</details>`;
    if (!this.flytt) h += `<p class="sam natstatus" aria-live="polite"></p>`;
    if (m && m.userData.typ !== "ej" && n.online !== false) h += `<button type="button" class="alla" data-act="nat" data-n="prov" data-id="${esc(id)}">Prova att flytta ${esc(n.namn)}</button>`;
    if (n.manuell && !this.k._arLast("nat", id) && !this.k._flerIds()) h += `<button type="button" class="alla" data-act="nat" data-n="bort" data-id="${esc(id)}">Ta bort ${esc(n.namn)}</button>`;
    h += `<button type="button" class="alla" data-act="nat" data-n="oversikt" data-key="natov">Hela Wi-Fi-nätet</button>`;
    this.forbered(n.namn); this.vald = id; this.oversikt = false; this.klient = null; this.markera();
    this.k._panel.innerHTML = h; this.k._panel.hidden = false;
    if (!tyst) this.k._panel.querySelector(".x").focus({ preventScroll: true });
    this.k._ritaNu();
  },
  // ---------- täckning (PLAN-WIFI steg 4): uppskattning ur nodernas platser och modellens väggar (fn/wifitack.js) ----------
  tackVaxla(pa) {
    this.tack = !!pa && this.pa;
    if (!this.tack) { this.prov = null; this.tackNr++; this.tackTaBort(); this.el.tack.removeAttribute("aria-busy"); this.raknar = null; this.rita(); }
    else this.tackRakna();
    this.synka();
    if (this.oversikt || this.vald === "prov" || (!this.vald && !this.klient)) this.visaOversikt();
  },
  tackTaBort() { if (this.tackGrp) { frigor(this.tackGrp); this.tackGrp = null; this.k._ritaNu(); } },
  async tackNod(id, p, nr, fr) {
    const key = `${id}@${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`, c = this.tackCache.get(id);
    if (c && c.key === key) return c;
    const t = await WT.nodTack(this.k, this.tackGrid, p, async (pr) => { fr(pr); await new Promise((r) => setTimeout(r, 0)); return nr === this.tackNr && this.tack; });
    if (!t) return null;
    const ut = Object.assign({ id, key }, t); this.tackCache.set(id, ut); return ut;
  },
  async tackRakna() {
    if (!this.tack || !this.nat) return;
    const k = this.k;
    if (!this.tackGrid || this.tackGrid.d !== k._data) { this.tackGrid = WT.rutnat(k); if (this.tackGrid) this.tackGrid.d = k._data; this.tackCache.clear(); this.tackRes = null; }
    if (!this.tackGrid) { this.tackNr++; this.tackRes = { fel: "Huset saknar tomtens mått – täckningen kan inte räknas." }; return this.tackVisa(); }
    const noder = this.nat.noder.filter((n) => n.online !== false && this.plats(n.id));
    const jobb = noder.map((n) => [n.id, this.mesh.get(n.id).position.clone()]);
    if (this.prov && this.mesh.get("prov")) jobb.push(["prov", this.mesh.get("prov").position.clone()]);
    // kalibrera väggdämpningen mot de uppmätta länkarna nod -> förälder (båda placerade, trådlöst, nivå 1–3 på ett använt band)
    const mat = [];
    for (const n of noder) {
      const l = n.lank, f = n.foralder && this.plats(n.foralder) && this.mesh.get(n.foralder);
      if (!l || l.tradad || !f || !Array.isArray(l.matt)) continue;
      for (const m of l.matt) if (Number.isFinite(m.dbm)) mat.push({ p: this.mesh.get(n.id).position.clone(), q: f.position.clone(), band: m.band ? 1 : 0, dbm: m.dbm });
    }
    const kal = () => [...WT.skala(), ...WT.gain()].map((v) => v.toFixed(3)).join(), fore = kal(); this.tackKal = WT.kalibrera(k, mat);
    if (kal() !== fore) this.tackCache.clear();
    const sig = JSON.stringify([kal(), ...jobb.map(([id, p]) => [id, p.x.toFixed(2), p.z.toFixed(2)])]);
    if (this.raknar != null && this.tackKor === sig) return;                 // samma räkning pågår redan (t.ex. klient bytte nod)
    if (this.tackRes && this.tackRes.sig === sig) return this.tackVisa();      // inget som påverkar täckningen har ändrats
    const nr = ++this.tackNr; this.tackKor = sig;
    if (!jobb.length) { this.raknar = null; this.el.tack.removeAttribute("aria-busy"); this.tackRes = { sig, fel: "Ingen Wi-Fi-nod har en plats i 3D ännu. Slå på Flytta och dra in noderna från raden framför huset, så kan täckningen räknas." }; return this.tackVisa(); }
    this.el.tack.setAttribute("aria-busy", "true"); this.raknar = 0; this.tackStatus();
    const per = new Map();
    for (let i = 0; i < jobb.length; i++) {
      const t = await this.tackNod(jobb[i][0], jobb[i][1], nr, (pr) => { this.raknar = (i + pr) / jobb.length; this.tackStatus(); });
      if (nr !== this.tackNr) return;
      if (!t) break;
      per.set(jobb[i][0], t);
    }
    this.el.tack.removeAttribute("aria-busy"); this.raknar = null;
    if (!this.tack) return;
    this.tackRes = { sig, per, noder: noder.map((n) => n.id), bort: this.nat.noder.filter((n) => !noder.includes(n)).map((n) => n.namn) };
    this.tackVisa();
  },
  // en mening om kalibreringen (väggfaktor per band och hur väl modellen träffar de uppmätta länkarna)
  kalText() {
    const K = this.tackKal; if (!K || !K.n) return ", inte kalibrerad (inga uppmätta trådlösa länkar mellan placerade noder)";
    const pc = (x) => `${Math.round(x * 100)} %`, db = (g) => (Math.round(g) === 0 ? "sändning som grundvärdet" : `sändning ${Math.abs(Math.round(g))} dB ${g > 0 ? "starkare" : "svagare"}`);
    return `, kalibrerad mot ${K.n} uppmätta länkar mellan noderna (2,4 GHz: väggar ${pc(K.skala[0])} av grundvärdet, ${db(K.gain[0])}; 5 GHz: väggar ${pc(K.skala[1])}, ${db(K.gain[1])}; modellen missar länkarna med i snitt ${Math.round(K.efter)} dB, ${Math.round(K.fore)} dB före kalibreringen)`;
  },
  tackStatus() {
    const el = this.k._panel && this.k._panel.querySelector(".tackpr");
    if (!el) return;
    if (this.raknar == null) { el.textContent = ""; return; }
    const sp = el.querySelector("span");   // bara texten "Räknar täckningen …" läses upp, procenten är för ögat
    if (sp) sp.textContent = `${Math.round(this.raknar * 100)} %`; else el.innerHTML = `Räknar täckningen … <span aria-hidden="true">${Math.round(this.raknar * 100)} %</span>`;
  },
  // golvskiktet (inne på golvet, ute på marken) + panelernas resultat
  tackVisa() {
    const R = this.tackRes; this.tackTaBort();
    if (this.tack && R && R.per && this.k._scen) {
      const G = this.tackGrid, av = this.prov && this.prov.av;
      const lista = (prov) => [...R.per].filter(([id]) => (prov ? id !== av : id !== "prov")).map(([, t]) => t);
      R.nu = WT.kombinera(G, lista(false), this.band);
      R.med = this.prov && R.per.has("prov") ? WT.kombinera(G, lista(true), this.band) : null;
      const v = R.med || R.nu, g = new THREE.Group(), farg = KLASS.map((x) => x[3]); g.name = "wifitackning";
      for (const inne of [true, false]) {
        const tex = tecken(WT.canvas(G, v, inne, farg)); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
        const geo = new THREE.PlaneGeometry(G.nx * G.steg, G.nz * G.steg); geo.rotateX(-Math.PI / 2);
        const m = dekal(geo, tex);
        m.position.set(G.x0 + (G.nx * G.steg) / 2, inne ? 0.06 : G.niva + 0.04, G.z0 + (G.nz * G.steg) / 2); m.renderOrder = 6; g.add(m);
      }
      this.tackGrp = g; this.k._scen.add(g); this.k._ritaNu();
    }
    const p = this.k._panel; if (!p || p.hidden) return;
    const akt = p.getRootNode().activeElement, a = p.querySelector(".tackav"), inne = a && akt && a.contains(akt) && akt.dataset && akt.dataset.n;
    const sel = inne ? `[data-n="${akt.dataset.n}"]` + (akt.dataset.b != null ? `[data-b="${akt.dataset.b}"]` : "") + (akt.dataset.id ? `[data-id="${CSS.escape(akt.dataset.id)}"]` : "") : null;
    if (a) a.outerHTML = this.tackAvsnitt();
    if (sel) { const nb = p.querySelector(".tackav " + sel) || p.querySelector(`.tackav [data-n="band"][data-b="${this.band}"]`); if (nb) nb.focus({ preventScroll: true }); }
    const b = p.querySelector(".provres"); if (b) { b.innerHTML = this.provResultat(); const st = p.querySelector(".natstatus, .sam"); if (st) st.textContent = this.provKort(); }
  },
  tackAvsnitt() {
    const R = this.tackRes, G = this.tackGrid, bandT = this.band ? "5 GHz" : "2,4 GHz";
    let h = `<section class="tackav" aria-label="Täckning"><h3 class="nh">Täckning – uppskattning, inte mätt</h3>
      <div class="nband" role="group" aria-label="Band">${["2,4 GHz", "5 GHz"].map((t, i) => `<button type="button" data-act="nat" data-n="band" data-b="${i}" aria-pressed="${this.band === i}">${this.band === i ? "✓ " : ""}${t}</button>`).join("")}</div>
      <p class="sam tackpr" aria-live="polite">${this.raknar != null ? "Räknar täckningen …" : ""}</p>`;
    if (R && R.fel) h += `<p class="varn">${esc(R.fel)}</p>`;
    else if (R && R.nu) {
      const S = WT.summera(G, R.nu), sv = S.rum.filter((r) => r.kl > 0).slice(0, 5);
      h += `<p class="sam"><strong>Huset på ${bandT}: ${S.inne[0]} % bra · ${S.inne[1]} % medel · ${S.inne[2]} % svag.</strong> Tomten: ${S.ute[0]} % bra · ${S.ute[1]} % medel · ${S.ute[2]} % svag.</p>`;
      h += sv.length ? `<p class="sam">Svagast inne:</p><ul class="nlista">${sv.map((r) => `<li><button type="button" class="ovpost" data-act="nat" data-n="rum" data-id="${esc(r.rum.id)}">${esc(r.rum.namn)}<span class="kat">${KLASS[r.kl][2]} – ungefär ${Math.round(r.med)} dBm</span></button></li>`).join("")}</ul>` : `<p class="sam">Alla rum har bra täckning på ${bandT}.</p>`;
      h += `<p class="sam">I golvet: prick = bra (minst ${WT.GRANS[0]} dBm), slät = medel, kryss = svag eller ingen (under ${WT.GRANS[1]} dBm). Räknat från ${R.noder.length} noders platser i 3D och väggarnas dämpning${this.kalText()}${R.bort.length ? `; räknas inte (offline eller utan plats): ${esc(R.bort.join(", "))}` : ""}. Möbler, människor, störningar och antennernas riktning räknas inte, så verkligheten kan skilja mycket. Råden under Att göra bygger bara på uppmätta data.</p>`;
    }
    return h + `<button type="button" class="alla" data-act="nat" data-n="prov">Prova en ny nod här</button></section>`;
  },

  // ---------- prova en flytt: en spöknod (id "prov") som dras; dess täckning ersätter den riktiga nodens ----------
  provMesh() {
    const n = this.prov.av && this.nat.noder.find((q) => q.id === this.prov.av), del = new THREE.Group(); del.position.copy(this.prov.p);
    const ikon = sprite(this.ikon(n || { roll: "nod" }), { opacity: 0.6 });
    ikon.renderOrder = 24; ikon.userData.px = 36; del.add(ikon);
    const skylt = textSkylt(["Prov: " + this.prov.namn], { bredd: 512, hojd: 92, ram: "#4fd1ff" });
    skyltPa(skylt, del);
    del.userData = { nod: "prov", typ: "sparad", ikon, radie: 22 }; this.mesh.set("prov", del);
    return del;
  },
  provStart(av) {
    const m = av && this.mesh.get(av), n = av && this.nat.noder.find((q) => q.id === av), t = this.k._controls.target;
    const p = m ? m.position.clone().add(new THREE.Vector3(1.5, 0, 0)) : new THREE.Vector3(t.x, 1, t.z);
    this.provRensa(); this.prov = { av: m ? av : null, namn: n ? n.namn : "Ny nod", p };
    this.tack = true; this.synka(); this.rita(); this.visaProv();
  },
  visaProv() {
    const P = this.prov; if (!P) return this.visaOversikt();
    let h = `${phHtml(`Prov: ${esc(P.namn)}`)}
      ${this.k._finHtml("nat", "prov", "Flytta provnoden", 'data-act="nat" data-n="steg"', "")}
      <div class="vx provres">${this.provResultat()}</div>
      <p class="sam">Dra den halvgenomskinliga noden märkt "Prov", eller använd pilarna. Täckningen räknas om när du släpper.${P.av ? " Den riktiga noden står kvar tills du sparar." : ""} Uppskattning, inte mätt.</p>`;
    if (P.av) h += `<button type="button" class="alla" data-act="nat" data-n="provspara">Jag har flyttat den hit – spara platsen</button>`;
    h += `<button type="button" class="alla" data-act="nat" data-n="provslut">Avsluta provet</button>`;
    this.forbered("Prov: " + P.namn, true); this.vald = "prov"; this.oversikt = false; this.klient = null;
    this.k._panel.innerHTML = h; this.k._panel.hidden = false;
    this.k._panel.querySelector(".x").focus({ preventScroll: true });
    this.k._ritaNu();
  },
  provResultat() {
    const R = this.tackRes, P = this.prov; if (!P) return "";
    if (!R || !R.med) return `<p class="sam">Räknar …</p>`;
    const G = this.tackGrid, A = WT.summera(G, R.nu), B = WT.summera(G, R.med), bandT = this.band ? "5 GHz" : "2,4 GHz";
    const nuRum = new Map(A.rum.map((r) => [r.rum.id, r])), andr = B.rum.map((r) => [nuRum.get(r.rum.id), r]).filter(([a, b]) => a && a.kl !== b.kl);
    const n = P.av && this.nat.noder.find((q) => q.id === P.av), far = n ? n.foralder : (this.nat.noder.find((q) => q.roll === "huvud") || {}).id;
    const fm = far && this.mesh.get(far), gm = this.mesh.get("prov"), L = fm && gm ? WT.lank(this.k, gm.position, fm.position) : null;
    const lk = (v) => `${KLASS[WT.klassDbm(v)][2].toLowerCase()} (ungefär ${Math.round(v)} dBm)`;
    let h = `<dl><dt>Huset bra (${bandT})</dt><dd>nu ${A.inne[0]} % → med provet ${B.inne[0]} %</dd><dt>Huset svag</dt><dd>nu ${A.inne[2]} % → med provet ${B.inne[2]} %</dd><dt>Tomten bra</dt><dd>nu ${A.ute[0]} % → med provet ${B.ute[0]} %</dd>`;
    if (fm) h += `<dt>Länk till ${esc(this.hjalp().namn(far))} (uppskattad)</dt><dd>${L ? `2,4 GHz ${lk(L[0])} · 5 GHz ${lk(L[1])}` : "utom räckvidd"}${n && n.lank ? ` · i dag uppmätt: ${esc(n.lank.rad)}` : ""}</dd>`;
    h += `</dl>`;
    h += andr.length ? `<ul class="nleg">${andr.map(([a, b]) => `<li>${esc(b.rum.namn)}: ${KLASS[a.kl][2].toLowerCase()} → ${KLASS[b.kl][2].toLowerCase()} (${b.kl < a.kl ? "bättre" : "sämre"})</li>`).join("")}</ul>` : `<p class="sam">Inget rum byter klass på ${bandT}.</p>`;
    return h;
  },
  provKort() { const R = this.tackRes; if (!R || !R.med) return ""; const A = WT.summera(this.tackGrid, R.nu), B = WT.summera(this.tackGrid, R.med); return `Räknat: huset ${B.inne[0]} % bra med provet, ${A.inne[0]} % nu.`; },
  async provSpara() {
    const P = this.prov, m = P && P.av && this.mesh.get(P.av), g = this.mesh.get("prov"); if (!m || !g) return; if (this.k._arLast("nat", P.av)) return this.status("Läget är låst. Lås upp för att ändra.");
    const av = P.av, forr = [m.position.x, m.position.z, m.userData.typ], fore = this.k._angraPos("nat", av); this.k._sparGlom(["prov", av], ["nat"]);
    m.position.x = g.position.x; m.position.z = g.position.z; m.userData.typ = "sparad";
    if (!(await this.spara(av))) { [m.position.x, m.position.z, m.userData.typ] = forr; this.ritaLankar(); this.k._ritaNu(); return; }   // provet ligger kvar, statusraden säger att det inte gick
    this.provRensa(); this.k._angraNotera("nat", av, fore);
    this.prov = null; this.rita(); this.visa(av); this.status("Sparat.");
  },
  provSlut() { this.provRensa(); const av = this.prov && this.prov.av; this.prov = null; this.k._sparGlom(["prov"], ["nat"]); this.rita(); if (av) this.visa(av); else this.visaOversikt(true); },

  panelKlick(b) {
    const n = b.dataset.n;
    if (n.startsWith("till-")) return bytNat(this.k, n.slice(5));
    if (n === "steg") return this.steg(b.dataset.d);
    if (n === "band") { this.band = +b.dataset.b; return this.tackVisa(); }
    if (n === "rum") { const r = (this.k._data.rum || []).find((q) => q.id === b.dataset.id); return r && this.k._flygTill && this.k._flygTill((r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2, 9); }
    if (n === "prov") return this.provStart(b.dataset.id || null);
    if (n === "provspara") return this.provSpara();
    if (n === "provslut") return this.provSlut();
    if (n === "ny") return this.nyNod();
    if (n === "bort") return this.taBort(b.dataset.id);
    if (n === "oversikt") return this.visaOversikt(true);
    if (n === "klient") { const c = this.nat && this.nat.klienter[+b.dataset.i]; return c && this.visaKlient(c.mac); }
    if (n === "flygk") { const c = this.placerade().find((p) => p.mac === this.klient); return c && this.k._flygTill && this.k._flygTill(c.p.x, c.p.z, 7); }
    if (n === "nod" && b.dataset.id) { const m = this.mesh.get(b.dataset.id); if (m && this.k._flygTill) this.k._flygTill(m.position.x, m.position.z, 9); return this.visa(b.dataset.id); }
  },
  stangd() { this.vald = null; this.oversikt = false; this.klient = null; if (this.prov) { this.provRensa(); this.prov = null; this.rita(); } else this.markera(); },
  // klienter som knappar (bara admin ser lagret). Index i nat.klienter, MAC syns aldrig i gränssnittet.
  klientLista(lista, pl, medNod) {
    const N = this.nat, x = this.hjalp();
    return `<ul class="nlista">${lista.slice().sort((a, b) => a.namn.localeCompare(b.namn, "sv")).map((c) => `<li><button type="button" class="ovpost" data-act="nat" data-n="klient" data-i="${N.klienter.indexOf(c)}">${esc(c.namn)}<span class="kat">${medNod ? `via ${esc(x.namn(c.nod))} · ` : ""}${esc(BAND[c.band] || "okänt band")}${pl.has(c.mac) ? " · syns i 3D" : ""}</span></button></li>`).join("")}</ul>`;
  },
  // en klients panel: nod, band, trafik, status och plats. tplink_deco ger ingen signalstyrka per klient.
  visaKlient(mac, tyst) {
    const N = this.nat, c = N && N.klienter.find((q) => q.mac === mac);
    if (!c) { if (!tyst) return; this.klient = null; return this.visaOversikt(); }
    const x = this.hjalp(), t = this.last(), p = this.placerade().find((q) => q.mac === mac), nod = N.noder.find((n) => n.id === c.nod);
    const dd = (k, v) => (v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "");
    let h = `${phHtml(esc(c.namn))}
      <div class="vx"><dl>${dd("Status", "Online – ansluten nu")}${dd("Går via", x.namn(c.nod) + (nod && nod.online === false ? " (noden svarar inte)" : ""))}${dd("Band", BAND[c.band] || "okänt band")}
      ${c.signal ? dd("Signal", `${c.signal}${c.kval != null ? " (" + klass(c.kval)[2].toLowerCase() + ")" : ""}`) : ""}
      ${c.ner != null ? dd("Trafik nu", `ner ${Math.round(c.ner)} kB/s · upp ${Math.round(c.upp)} kB/s`) : ""}${dd("Plats", p ? `Syns i 3D (${p.enhet})` : "Ingen – prick vid noden (inte kopplad till en placerad enhet i Home Assistant)")}</dl></div>
      <p class="sam">${c.signal ? "" : `Signalstyrka för den här klienten visas inte: ${esc(N.kallaNamn || N.kalla)} rapporterar ingen.`}${t ? ` Läst ${esc(t)}.` : ""}</p>`;
    if (p) h += `<button type="button" class="alla" data-act="nat" data-n="flygk">Visa i 3D</button>`;
    if (nod) h += `<button type="button" class="alla" data-act="nat" data-n="nod" data-id="${esc(nod.id)}">Visa ${esc(nod.namn)}</button>`;
    h += `<button type="button" class="alla" data-act="nat" data-n="oversikt" data-key="natov">Hela Wi-Fi-nätet</button>`;
    this.forbered(c.namn); this.vald = null; this.oversikt = false; this.klient = mac; this.markera();
    this.k._panel.innerHTML = h; this.k._panel.hidden = false;
    if (!tyst) this.k._panel.querySelector(".x").focus({ preventScroll: true });
    this.k._ritaNu();
  },
};

// ---------- Zigbee-nätet (PLAN-3D fas 4c, flyttat hit i PLAN-WIFI steg 3) ----------
// Länkarna ur Z2M:s nätverkskarta ritas mellan Zigbee-enheternas egna symboler (kortets _zbMesh). Kartan hämtas via datakällan
// (kalla.natkarta(): MQTT genom HA:s websocket, ~1 min skanning) bara när admin trycker, och sparas komprimerad i sg_zigbee_natt
// så att den visas direkt nästa gång. Aldrig i export eller tvillingfil. fn/zigbee.js skapar styrningen och kopplar den till kortet.
const ZB_KARTA = "sg_zigbee_natt";
export function zigbeeNat(kort, rot) {
  return {
    k: kort, rot, pa: false, karta: null, nat: null, grupp: null,
    admin() { return this.k.arAdmin(); },
    knapp() { return this.rot.querySelector('.natval [data-nat="zigbee"]'); },
    synka() { if (this.k._natLager) this.k._natLager.synka(); },
    stopp() { this.vaxla(false, true); },
    // kortet frågar: ska koordinatorn stå med bland enheterna (bara när nätet visas)
    extra() { return this.pa && this.admin() ? [{ id: KOORD, namn: "Koordinator (Zigbee-adaptern)", ent: null, area: null, av: false, modell: null, bat: null, koord: true }] : []; },
    // kortet säger till när Zigbee-lagret slås på/av: nätet följer med av
    zigbeeLage(pa) { if (!pa && this.pa) this.vaxla(false, true); else this.synka(); },

    async vaxla(pa, tyst, o = {}) {
      if (pa && !this.admin()) return;
      if (pa) await laddaPanel(this.k);
      if (pa && this.k._lage) this.k._lage.oppnar("nat-zigbee");   // U6a: ett verktyg i taget
      this.pa = !!pa; this.synka();
      if (!this.pa) {
        if (this.grupp) { frigor(this.grupp); this.grupp = null; }
        if (this.k._natPanel && this.k._panel) this.k._stangPanel(false);
        if (this.k._zbPa && this.k._fn && !this.k._fn.aktiv("zigbee")) await this.k._zigbee(false);   // enheterna visades bara för nätet
        else if (!tyst && this.k._zbPa) await this.k._zigbee(true);   // koordinatorn försvinner
        this.k._natPanel = false; this.k._ritaNu(); return;
      }
      if (this.k._visning !== 1 && this.k._sattVisning) this.k._sattVisning(1, !this.k._utanRorelse());   // meshen går inne i huset: lyft taket
      if (!this.k._zbPa) await this.k._zigbee(true);
      try { if (!this.karta) this.karta = await this.k._lasa(ZB_KARTA); this.felText = ""; } catch (e) { console.warn("sg-hus-3d: sparad nätverkskarta", e); this.felText = "Den sparade nätverkskartan kunde inte läsas."; }
      if (!this.pa) return;
      await this.k._zigbee(true);   // ritar om enheterna med koordinatorn
      this.rita(); this.visaPanel();
      if (!this.karta && !o.utanHamtning) this.hamta();
    },

    // ~1 minut: Z2M skannar nätet. En hämtning åt gången.
    async hamta() {
      if (this.hamtar || !this.admin()) return;
      const b = this.knapp();
      this.hamtar = true; this.felText = ""; if (b) b.setAttribute("aria-busy", "true"); this.visaPanel();
      try {
        const kalla = await this.k._kalla();
        if (!kalla.natkarta) throw new Error("Källan saknar nätverkskarta");
        this.karta = komprimera(await kalla.natkarta());
        try { await this.k._skriva(ZB_KARTA, this.karta); } catch (e) { console.warn("sg-hus-3d: kunde inte spara nätverkskartan", e); }
      } catch (e) {
        console.warn("sg-hus-3d: nätverkskartan", e);
        this.felText = /tid/i.test(e.message) ? "Zigbee2MQTT svarade inte inom 3 minuter." : "Kunde inte hämta kartan från Zigbee2MQTT (" + e.message + ").";
      }
      this.hamtar = false; if (b) b.setAttribute("aria-busy", "false");
      if (this.pa) { this.rita(); this.visaPanel(); }
    },

    bygg() { this.nat = ADAPTRAR.zigbee2mqtt(this.karta, this.k._hass); return this.nat; },
    namn(l, sida) { const id = sida ? l.kb : l.ka, d = id && this.k._zbData && this.k._zbData[id]; return d ? d.namn : ((this.karta.noder[sida ? l.b : l.a] || [, sida ? l.b : l.a])[1]); },

    // vilka länkar som ritas: slutenhetens förälder (annars starkaste), routerns/koordinatorns två starkaste routerlänkar
    urval() {
      const N = this.nat, mesh = this.k._zbMesh || new Map(), per = {}, typ = {};
      for (const n of N.noder) typ[n.ieee] = n.roll;
      for (const l of N.lankar) for (const [x, y] of [[l.a, l.b], [l.b, l.a]]) (per[x] ||= []).push({ l, granne: y });
      const valda = new Set(), router = (g) => typ[g] && typ[g] !== "slut";
      // NET-2: vald enhet → bara dess länkar; standard → varje enhets väg mot koordinatorn (starkaste vägen); "alla" = som förut
      const vald = this.fokusId && N.noder.find((n) => n.id === this.fokusId);
      if (vald) for (const x of per[vald.ieee] || []) valda.add(x.l);
      const rot = N.noder.find((n) => n.roll === "huvud"); this.riktning = new Map();   // länk -> ieee för den sida som pulsen går från
      if (!vald && !this.allaLankar && rot) {
        const bast = { [rot.ieee]: [Infinity, 0, null] }, klar = new Set();   // [svagaste länken på vägen, antal hopp, länken in]
        for (;;) {
          let u = null; for (const i in bast) if (!klar.has(i) && (u === null || bast[i][0] > bast[u][0] || (bast[i][0] === bast[u][0] && bast[i][1] < bast[u][1]))) u = i;
          if (u === null) break;
          klar.add(u); if (bast[u][2]) { const l = bast[u][2]; valda.add(l); this.riktning.set(l, l.a === u ? l.a : l.b); }
          if (typ[u] === "slut") continue;
          for (const x of per[u] || []) {
            if (klar.has(x.granne) || !typ[x.granne]) continue;
            const q = Math.min(bast[u][0], x.l.lqi), h = bast[u][1] + 1, g = bast[x.granne];
            if (!g || q > g[0] || (q === g[0] && h < g[1])) bast[x.granne] = [q, h, x.l];
          }
        }
        for (const [ieee, ls] of Object.entries(per)) if (typ[ieee] && !klar.has(ieee) && ls.length) valda.add(ls.slice().sort((a, b) => b.l.lqi - a.l.lqi)[0].l);
      } else if (!vald) for (const [ieee, ls] of Object.entries(per)) {
        if (!typ[ieee]) continue;
        let v;
        if (typ[ieee] === "slut") { const f = ls.find((x) => (x.l.rel === 1 && x.l.b === ieee) || (x.l.rel === 2 && x.l.a === ieee)); v = f ? [f] : ls.filter((x) => router(x.granne)).sort((a, b) => b.l.lqi - a.l.lqi).slice(0, 1); }
        else v = ls.filter((x) => router(x.granne)).sort((a, b) => b.l.lqi - a.l.lqi).slice(0, 2);
        for (const x of v) valda.add(x.l);
      }
      const ut = []; let utan = 0;
      for (const l of valda) { const a = mesh.get(l.ka), b = mesh.get(l.kb); if (a && b) ut.push({ l, a, b }); else utan++; }
      return { ut, utan };
    },

    rita() {
      if (this.grupp) { frigor(this.grupp); this.grupp = null; }
      this.fokusId = this.k._zbVald || null;
      if (!this.pa || !this.karta || !this.k._scen || !this.k._zbMesh) { this.k._ritaNu(); return; }
      this.bygg();
      const g = new THREE.Group(), M = lankMat(); g.name = "zigbee_natt";
      const { ut, utan } = this.urval();
      this.svaga = [];
      for (const x of ut) {
        const A = x.a.position, B = x.b.position, k = klass(x.l.kval);
        if (A.distanceTo(B) < 0.05) continue;
        ritaLank(g, M, A, B, k, 19.6);
        if (k[1] !== "svag") continue;
        const mitt = bagPunkt(A, B, 0.5), sp = this.siffra(x.l.kort); sp.position.copy(mitt); g.add(sp);
        this.svaga.push({ x, mitt });
      }
      const natNoder = [], pulser = [], sett = new Set();
      for (const x of ut) {
        for (const [m, id] of [[x.a, x.l.ka], [x.b, x.l.kb]]) if (!sett.has(id)) { sett.add(id); natNoder.push({ p: m.position, stor: id === KOORD }); }
        const [fran, till] = this.riktning.get(x.l) === x.l.b ? [x.b, x.a] : [x.a, x.b];
        if (pulser.length < 60 && this.riktning.has(x.l)) pulser.push((t) => bagPunkt(fran.position, till.position, t));
      }
      natScen(this.k, g, natNoder, pulser);
      this.antal = { ritade: ut.length, utan, svaga: this.svaga.length, alla: this.nat.lankar.length };
      this.grupp = g; this.k._scen.add(g); this.k._ritaNu();
    },
    // siffran på en svag länk: röd ruta med mörk kant och vit text (kontrast > 4,5:1), ~26 px hög
    siffra(txt) {
      const c = document.createElement("canvas"); c.width = 96; c.height = 56;
      const x = c.getContext("2d");
      x.fillStyle = "#1b1b1b"; x.fillRect(0, 0, 96, 56); x.fillStyle = "#b3261e"; x.fillRect(5, 5, 86, 46);
      x.fillStyle = "#fff"; x.font = "bold 34px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(txt, 48, 30);
      const t = tecken(c);
      const sp = sprite(t);
      sp.renderOrder = 22; sp.userData.px = 26 * 96 / 56; sp.userData.form = 56 / 96; return sp;
    },
    skala() { if (this.pa && this.grupp && this.fokusId !== (this.k._zbVald || null)) this.rita(); skalaGrupp(this.grupp, this.k); },   // från kortets _zbSkala
    omrita() { if (this.pa) this.rita(); },        // kortet har ritat om enheterna (ny plats, flytt): länkarna följer med
    tid() { const t = this.karta && new Date(this.karta.t); return t ? t.toLocaleString("sv-SE", { weekday: "short", hour: "2-digit", minute: "2-digit" }) : ""; },

    // översiktspanelen: summa, förklaring, svaga länkar (flyger dit) och knappen Hämta ny karta
    visaPanel() {
      const k = this.k;
      if (!this.pa || (k._zbVald && !k._natPanel)) return;
      const a = this.antal, svaga = (this.svaga || []).slice().sort((p, q) => p.x.l.lqi - q.x.l.lqi);
      let h = `${phHtml("Zigbee-nätet")}${natValHtml(k, "znat", "zigbee")}`;
      if (this.hamtar) h += `<p class="sam" role="status">Hämtar nätverkskartan från Zigbee2MQTT – det tar ungefär en minut.${this.karta ? " Den förra visas så länge." : ""}</p>`;
      if (this.felText) h += `<p class="varn" role="alert">${esc(this.felText)}</p>`;
      if (this.karta && a) {
        h += `<p class="sam">Karta från ${esc(this.tid())} · ${a.ritade} länkar visas · <strong>${a.svaga} svaga</strong>${a.utan ? ` · ${a.utan} till enheter utan plats visas inte` : ""}.</p>
        ${legend([" (LQI 120+)", " (60–119)", " (under 60)"], false, ", med siffra")}
        <p class="sam">${this.allaLankar ? "Varje enhet visar sin förälder, routrar sina två starkaste länkar." : "Varje enhet visar sin starkaste väg till koordinatorn."} Tryck på en enhet för att bara se dess länkar. LQI är en ögonblicksbild.</p>
        <button type="button" class="alla" data-act="znat" data-n="alla" data-key="znalla" aria-pressed="${!!this.allaLankar}">Visa fler länkar</button>`;
        if (svaga.length) h += `<h3 class="nh">Svaga länkar</h3><ul class="nlista">${svaga.slice(0, 12).map((s, i) => `<li><button type="button" class="ovpost" data-act="znat" data-n="${i}">${esc(this.namn(s.x.l, 0))} – ${esc(this.namn(s.x.l, 1))}<span class="kat">LQI ${s.x.l.lqi}</span></button></li>`).join("")}</ul>`;
        this.svagLista = svaga;
      } else if (!this.hamtar && !this.felText) h += `<p class="sam">Ingen nätverkskarta hämtad ännu.</p>`;
      h += `<button type="button" class="alla" data-act="znat" data-n="hamta" data-key="znh"${this.hamtar ? ' aria-busy="true" disabled' : ""}>${this.hamtar ? "Hämtar …" : "Hämta ny karta (≈ 1 min)"}</button>`;
      const fokus = k.shadowRoot.activeElement && k._panel.contains(k.shadowRoot.activeElement) ? k.shadowRoot.activeElement.dataset.key : null;
      k._vald = null; k._vaxtVald = null; k._zbVald = null; k._lampVald = null; k._natPanel = true;
      if (k._natLager) k._natLager.stangd();   // Wi-Fi-panelen ersätts
      k._panel.setAttribute("aria-label", "Zigbee-nätet"); k._panel.innerHTML = h; k._panel.hidden = false;
      const f = fokus && k._panel.querySelector(`[data-key="${fokus}"]`);
      if (f && !f.disabled) f.focus({ preventScroll: true });
      k._ritaNu();
    },
    panelKlick(b) {
      if (b.dataset.n === "hamta") return this.hamta();
      if (b.dataset.n === "alla") { this.allaLankar = !this.allaLankar; this.rita(); return this.visaPanel(); }
      if (b.dataset.n.startsWith("till-")) return bytNat(this.k, b.dataset.n.slice(5));
      const s = this.svagLista && this.svagLista[+b.dataset.n];
      if (s) this.k._flygTill(s.mitt.x, s.mitt.z, 9);
    },

    // rader i enhetens panel: alla grannar ur kartan, starkast först
    panelRader(id) {
      if (!this.pa || !this.karta) return "";
      const N = this.nat || this.bygg(), nod = N.noder.find((n) => n.id === id);
      if (!nod) return `<p class="sam">Enheten finns inte i nätverkskartan från ${esc(this.tid())}.</p>`;
      const l = N.lankar.filter((p) => p.a === nod.ieee || p.b === nod.ieee).sort((p, q) => q.lqi - p.lqi);
      if (!l.length) return `<p class="sam">Inga länkar i kartan från ${esc(this.tid())}${nod.online === false ? " – enheten svarade inte på skanningen" : ""}.</p>`;
      const ar = (p) => p.a === nod.ieee, roll = (p) => (p.rel === 1 && !ar(p)) || (p.rel === 2 && ar(p)) ? "förälder" : (p.rel === 1 && ar(p)) || (p.rel === 2 && !ar(p)) ? "barn" : "granne";
      const rader = l.slice(0, 8).map((p) => { const k = klass(p.kval); return `<li><span class="nl nl-${k[1]}" aria-hidden="true"></span>${esc(this.namn(p, ar(p) ? 1 : 0))} <span class="kat">${roll(p)} · LQI ${p.lqi} (${k[2].toLowerCase()})</span></li>`; }).join("");
      return `<h3 class="nh">Länkar (karta från ${esc(this.tid())})</h3><ul class="nleg">${rader}</ul>${l.length > 8 ? `<p class="sam">+ ${l.length - 8} till.</p>` : ""}`;
    },
  };
}
